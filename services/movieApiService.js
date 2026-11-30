const axios = require('axios');
const NodeCache = require('node-cache');

// ===== CONFIG =====
const BASE_URL = 'https://phimapi.com';
const IMAGE_BASE_URL = 'https://phimimg.com/';
const CACHE_DURATION = 30 * 60;        // 30 phút (giây)
const CACHE_DURATION_LONG = 60 * 60;   // 60 phút

// Khởi tạo cache (thay thế CacheDAO của Java)
const cache = new NodeCache({ stdTTL: CACHE_DURATION });

// ===== HELPER FUNCTIONS =====

// Fix image URL (y hệt Java)
const fixImageUrl = (imageUrl) => {
  if (!imageUrl || imageUrl === '') return null;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
  if (imageUrl.startsWith('//')) return 'https:' + imageUrl;
  if (imageUrl.startsWith('upload/') || imageUrl.startsWith('/upload/')) {
    const path = imageUrl.startsWith('/') ? imageUrl.substring(1) : imageUrl;
    return IMAGE_BASE_URL + path;
  }
  return IMAGE_BASE_URL + imageUrl;
};

// HTTP Request helper (thay thế makeHttpRequest của Java)
const makeHttpRequest = async (url) => {
  try {
    console.log('📡 HTTP Request:', url);
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    console.log('✅ HTTP Response:', response.status);
    return response.data;
  } catch (err) {
    console.error('❌ HTTP Request Error:', err.message);
    return null;
  }
};

// PhimAPI can return lists directly or wrapped in { data: { items } }.
const normalizeListResponse = (response) => {
  if (Array.isArray(response)) return response;
  const items = response?.data?.items || response?.items;
  return Array.isArray(items) ? items : [];
};

// ===== MAIN SERVICE =====

// 🎬 Lấy phim mới cập nhật
const getLatestMovies = async (page = 1) => {
  const cacheKey = `latest_movies_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log('🗃️ Cache hit:', cacheKey);
    return cached;
  }

  const url = `${BASE_URL}/danh-sach/phim-moi-cap-nhat?page=${page}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data);
  return data;
};

// 🔍 Lấy chi tiết phim theo slug
const getMovieDetail = async (slug) => {
  const cacheKey = `movie_detail_${slug}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log('🗃️ Cache hit:', cacheKey);
    return cached;
  }

  const url = `${BASE_URL}/phim/${slug}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data, CACHE_DURATION * 2); // cache lâu hơn
  return data;
};

// 🔍 Lấy chi tiết phim đã parse sẵn (thay thế getMovieDetailParsed của Java)
const getMovieDetailParsed = async (slug) => {
  console.log('getMovieDetailParsed - slug:', slug);

  const response = await getMovieDetail(slug);
  if (!response) {
    console.log('getMovieDetailParsed - response is NULL');
    return null;
  }

  let movieJson = null;
  let episodesJson = null;

  // API trả về "movie" hoặc "data.item" (y hệt Java check)
  if (response.movie) {
    movieJson = response.movie;
    episodesJson = response.episodes || null;
  } else if (response.data?.item) {
    movieJson = response.data.item;
  }

  if (!movieJson) {
    console.log('getMovieDetailParsed - movieJson is NULL');
    return null;
  }

  console.log('getMovieDetailParsed - parsing movie:', movieJson.name);

  // Parse movie object
  const movie = {
    id:             movieJson._id || null,
    name:           movieJson.name || null,
    slug:           movieJson.slug || null,
    originName:     movieJson.origin_name || null,
    posterUrl:      fixImageUrl(movieJson.poster_url),
    thumbUrl:       fixImageUrl(movieJson.thumb_url),
    year:           movieJson.year || 0,
    status:         movieJson.status || null,
    episodeCurrent: movieJson.episode_current || null,
    quality:        movieJson.quality || null,
    lang:           movieJson.lang || null,
    time:           movieJson.time || null,
    content:        movieJson.content || null,
    type:           movieJson.type || null,
    trailerUrl:     movieJson.trailer_url || null,

    // Categories
    categories: Array.isArray(movieJson.category)
      ? movieJson.category.map(cat => ({
          id:   cat.id   || null,
          name: cat.name || null,
          slug: cat.slug || null
        }))
      : [],

    // Countries
    countries: Array.isArray(movieJson.country)
      ? movieJson.country.map(c => ({
          id:   c.id   || null,
          name: c.name || null,
          slug: c.slug || null
        }))
      : [],

    // Actors
    actors: Array.isArray(movieJson.actor)
      ? movieJson.actor.filter(a => a !== null)
      : [],

    // Directors
    directors: Array.isArray(movieJson.director)
      ? movieJson.director.filter(d => d !== null)
      : [],
  };

  // Episodes
  const rawEpisodes = episodesJson || movieJson.episodes || [];
  movie.episodes = Array.isArray(rawEpisodes)
    ? rawEpisodes.map(server => ({
        serverName: server.server_name || null,
        episodes: Array.isArray(server.server_data)
          ? server.server_data.map(ep => ({
              name:      ep.name       || null,
              slug:      ep.slug       || null,
              filename:  ep.filename   || null,
              linkEmbed: ep.link_embed || null,
              linkM3u8:  ep.link_m3u8  || null
            }))
          : []
      }))
    : [];

  console.log('getMovieDetailParsed - episodes count:', movie.episodes.length);
  return movie;
};

// 🔎 Tìm kiếm phim
const searchMovies = async (keyword, page = 1) => {
  const encodedKeyword = encodeURIComponent(keyword);
  const cacheKey = `search_${encodedKeyword}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `${BASE_URL}/v1/api/tim-kiem?keyword=${encodedKeyword}&page=${page}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data);
  return data;
};

// 📂 Lấy phim theo loại (phim-le, phim-bo, hoat-hinh, tv-shows)
const getMoviesByType = async (type, page = 1) => {
  const cacheKey = `type_${type}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `${BASE_URL}/v1/api/danh-sach/${type}?page=${page}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data);
  return data;
};

// 🎭 Lấy phim theo thể loại
const getMoviesByCategory = async (category, page = 1) => {
  const cacheKey = `category_${category}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `${BASE_URL}/v1/api/the-loai/${category}?page=${page}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data);
  return data;
};

// 🌍 Lấy phim theo quốc gia
const getMoviesByCountry = async (country, page = 1) => {
  const cacheKey = `country_${country}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `${BASE_URL}/v1/api/quoc-gia/${country}?page=${page}`;
  const data = await makeHttpRequest(url);

  if (data) cache.set(cacheKey, data);
  return data;
};

// 🎭 Lấy danh sách thể loại
const getCategoryList = async () => {
  const cacheKey = 'all_categories';
  const cached = cache.get(cacheKey);
  if (cached) return normalizeListResponse(cached);

  const data = await makeHttpRequest(`${BASE_URL}/the-loai`);
  const categories = normalizeListResponse(data);

  if (data) cache.set(cacheKey, categories, CACHE_DURATION_LONG);
  return categories;
};

// 🌍 Lấy danh sách quốc gia
const getCountryList = async () => {
  const cacheKey = 'all_countries';
  const cached = cache.get(cacheKey);
  if (cached) return normalizeListResponse(cached);

  const data = await makeHttpRequest(`${BASE_URL}/quoc-gia`);
  const countries = normalizeListResponse(data);

  if (data) cache.set(cacheKey, countries, CACHE_DURATION_LONG);
  return countries;
};

// 📋 Parse danh sách phim từ items array
const parseMovieList = (items) => {
  if (!Array.isArray(items)) return [];
  return items.map(obj => ({
    id:             obj._id          || null,
    name:           obj.name         || null,
    slug:           obj.slug         || null,
    originName:     obj.origin_name  || null,
    posterUrl:      fixImageUrl(obj.poster_url),
    thumbUrl:       fixImageUrl(obj.thumb_url),
    year:           obj.year         || 0,
    status:         obj.status       || null,
    episodeCurrent: obj.episode_current || null,
    quality:        obj.quality      || null,
    lang:           obj.lang         || null,
  }));
};

// Export tất cả (thay thế public methods trong Java class)
module.exports = {
  getLatestMovies,
  getMovieDetail,
  getMovieDetailParsed,
  searchMovies,
  getMoviesByType,
  getMoviesByCategory,
  getMoviesByCountry,
  getCategoryList,
  getCountryList,
  parseMovieList,
};