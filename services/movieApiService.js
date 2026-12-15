const axios = require('axios');
const NodeCache = require('node-cache');

// ===== CONFIG =====
const BASE_URL = process.env.PHIMAPI_BASE_URL || 'https://phimapi.com';
const VSMOV_BASE_URL = process.env.VSMOV_API_URL || 'https://vsmov.com/api';
const IMAGE_BASE_URL = 'https://phimimg.com/';
const CACHE_DURATION = 30 * 60;        // 30 phút (giây)
const CACHE_DURATION_LONG = 60 * 60;   // 60 phút
const REQUEST_TIMEOUT = 7000;

// Khởi tạo cache (thay thế CacheDAO của Java)
const cache = new NodeCache({ stdTTL: CACHE_DURATION });
const pendingRequests = new Map();

// ===== HELPER FUNCTIONS =====

// Fix image URL (y hệt Java)
const fixImageUrl = (imageUrl) => {
  if (typeof imageUrl !== 'string' || imageUrl === '') return null;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
  if (imageUrl.startsWith('//')) return 'https:' + imageUrl;
  if (imageUrl.startsWith('upload/') || imageUrl.startsWith('/upload/')) {
    const path = imageUrl.startsWith('/') ? imageUrl.substring(1) : imageUrl;
    return IMAGE_BASE_URL + path;
  }
  return IMAGE_BASE_URL + imageUrl;
};

// HTTP Request helper (thay thế makeHttpRequest của Java)
const makeHttpRequest = async (url, timeout = REQUEST_TIMEOUT) => {
  try {
    const response = await axios.get(url, {
      timeout,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    return response.data;
  } catch (err) {
    console.error(`❌ API request failed (${new URL(url).hostname}):`, err.message);
    return null;
  }
};

// PhimAPI can return lists directly or wrapped in { data: { items } }.
const normalizeListResponse = (response) => {
  if (Array.isArray(response)) return response;
  const items = response?.data?.items || response?.items;
  return Array.isArray(items) ? items : [];
};

const getTotalPages = (response) => {
  const pages = Number(response?.data?.params?.pagination?.totalPages || response?.pagination?.totalPages || 1);
  return Number.isFinite(pages) && pages > 0 ? pages : 1;
};

const withSource = (items, source) => normalizeListResponse(items).map(item => ({ ...item, source }));

const normalizeTitle = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/gi, 'd')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const movieDedupeKeys = (movie) => {
  const keys = [];
  if (movie.tmdb?.id) keys.push(`tmdb:${movie.tmdb.id}:${movie.tmdb.season ?? ''}`);
  const year = movie.year || '';
  const name = normalizeTitle(movie.name);
  const originName = normalizeTitle(movie.origin_name);
  if (name) keys.push(`name:${name}:${year}`);
  if (originName) keys.push(`origin:${originName}:${year}`);
  return keys;
};

const mergeProviderItems = (...responses) => {
  const seen = new Set();
  const merged = [];
  for (const { response, source } of responses) {
    for (const item of withSource(response, source)) {
      const keys = movieDedupeKeys(item);
      if (!keys.length || keys.some(key => seen.has(key))) continue;
      keys.forEach(key => seen.add(key));
      merged.push(item);
    }
  }
  return merged;
};

const getCachedJson = async (key, url, timeout = REQUEST_TIMEOUT, ttl = CACHE_DURATION) => {
  if (cache.has(key)) {
    const cached = cache.get(key);
    return cached?.__apiFailure ? null : cached;
  }
  if (pendingRequests.has(key)) return pendingRequests.get(key);

  const request = (async () => {
    const data = await makeHttpRequest(url, timeout);
    cache.set(key, data || { __apiFailure: true }, data ? ttl : 60);
    return data;
  })();
  pendingRequests.set(key, request);
  try {
    return await request;
  } finally {
    pendingRequests.delete(key);
  }
};

const makeSearchVariants = (keyword) => {
  const original = String(keyword || '').trim().replace(/\s+/g, ' ');
  if (!original) return [];
  const variants = [original];
  const stopWords = new Set(['nhung', 'cac', 'mot', 'vi', 'phim', 'bo', 'movie', 'film', 'the', 'a', 'an']);
  const simplified = original.split(' ').filter(word => !stopWords.has(normalizeTitle(word))).join(' ');
  if (simplified && normalizeTitle(simplified) !== normalizeTitle(original)) variants.push(simplified);
  const tokens = simplified.split(' ').filter(Boolean);
  if (tokens.length > 3) variants.push(tokens.slice(-3).join(' '));
  return [...new Set(variants)].slice(0, 2);
};

const buildListEnvelope = (primary, secondary, items) => {
  const pagination = primary?.data?.params?.pagination || {};
  return {
    ...(primary || {}),
    data: {
      ...(primary?.data || {}),
      items,
      params: {
        ...(primary?.data?.params || {}),
        pagination: { ...pagination, totalPages: Math.max(getTotalPages(primary), getTotalPages(secondary)) },
      },
    },
  };
};

// ===== MAIN SERVICE =====

// 🎬 Merge latest titles from KKPhim and VSMOV, keeping the source for playback.
const getLatestMovies = async (page = 1) => {
  const cacheKey = `latest_movies_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const [primary, vsmovSeries, vsmovMovies] = await Promise.all([
    getCachedJson(cacheKey + ':phimapi', `${BASE_URL}/danh-sach/phim-moi-cap-nhat?page=${page}`),
    getCachedJson(`type_phim-bo_page_${page}:vsmov`, `${VSMOV_BASE_URL}/danh-sach/phim-bo?page=${page}&limit=24`),
    getCachedJson(`type_phim-le_page_${page}:vsmov`, `${VSMOV_BASE_URL}/danh-sach/phim-le?page=${page}&limit=24`),
  ]);

  const items = mergeProviderItems(
    { response: primary, source: 'phimapi' },
    { response: vsmovSeries, source: 'vsmov' },
    { response: vsmovMovies, source: 'vsmov' },
  ).sort((a, b) => new Date(b.modified?.time || 0) - new Date(a.modified?.time || 0));

  const result = { ...(primary || {}), items: items.slice(0, 36) };
  if (primary || vsmovSeries || vsmovMovies) {
    cache.set(cacheKey, result, primary && vsmovSeries && vsmovMovies ? CACHE_DURATION : 60);
  }
  return result;
};

// 🔍 Movie details and episodes remain tied to the source that returned the card.
const getMovieDetail = async (slug, source = 'phimapi') => {
  const provider = source === 'vsmov' ? 'vsmov' : 'phimapi';
  const cacheKey = `movie_detail_${provider}_${slug}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const safeSlug = encodeURIComponent(slug);
  const url = provider === 'vsmov'
    ? `${VSMOV_BASE_URL}/phim/${safeSlug}`
    : `${BASE_URL}/phim/${safeSlug}`;
  return getCachedJson(cacheKey, url, REQUEST_TIMEOUT, CACHE_DURATION * 2);
};

// 🔍 Lấy chi tiết phim đã parse sẵn (thay thế getMovieDetailParsed của Java)
const getMovieDetailParsed = async (slug, source = 'phimapi') => {
  const response = await getMovieDetail(slug, source);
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
      ? movieJson.category.filter(Boolean).map(cat => ({
          id:   cat.id   || null,
          name: cat.name || null,
          slug: cat.slug || null
        }))
      : [],

    // Countries
    countries: Array.isArray(movieJson.country)
      ? movieJson.country.filter(Boolean).map(country => ({
          id:   country.id   || null,
          name: country.name || null,
          slug: country.slug || null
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
    source: source === 'vsmov' ? 'vsmov' : 'phimapi',
  };

  // Episodes
  const rawEpisodes = episodesJson || movieJson.episodes || [];
  movie.episodes = Array.isArray(rawEpisodes)
    ? rawEpisodes.filter(Boolean).map(server => ({
        serverName: server.server_name || null,
        episodes: Array.isArray(server.server_data)
          ? server.server_data.filter(Boolean).map(ep => ({
              name:      ep.name       || null,
              slug:      ep.slug       || null,
              filename:  ep.filename   || null,
              linkEmbed: ep.link_embed || null,
              linkM3u8:  ep.link_m3u8  || null
            }))
          : []
      }))
    : [];

  return movie;
};

// 🔎 Search both providers; retry with a concise phrase when the exact phrase has no hits.
const searchMovies = async (keyword, page = 1) => {
  const query = String(keyword || '').trim().replace(/\s+/g, ' ').slice(0, 100);
  if (!query) return { data: { items: [], params: { pagination: { totalPages: 1 } } } };

  const cacheKey = `search_${encodeURIComponent(query.toLowerCase())}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  let hadProviderFailure = false;
  for (const searchTerm of makeSearchVariants(query)) {
    const encoded = encodeURIComponent(searchTerm);
    const [primary, secondary] = await Promise.all([
      getCachedJson(`search:phimapi:${encoded}:${page}`, `${BASE_URL}/v1/api/tim-kiem?keyword=${encoded}&page=${page}`, 5000),
      getCachedJson(`search:vsmov:${encoded}:${page}`, `${VSMOV_BASE_URL}/tim-kiem?keyword=${encoded}&page=${page}&limit=24`, 5000),
    ]);
    if (!primary || !secondary) hadProviderFailure = true;
    const items = mergeProviderItems(
      { response: primary, source: 'phimapi' },
      { response: secondary, source: 'vsmov' },
    );

    if (items.length) {
      const result = buildListEnvelope(primary, secondary, items);
      result.matchedQuery = searchTerm;
      cache.set(cacheKey, result, primary && secondary ? CACHE_DURATION : 60);
      return result;
    }
  }

  const emptyResult = { data: { items: [], params: { pagination: { totalPages: 1 } } }, matchedQuery: query };
  cache.set(cacheKey, emptyResult, hadProviderFailure ? 60 : 300);
  return emptyResult;
};

const getMoviesByType = async (type, page = 1) => {
  const allowedTypes = new Set(['phim-bo', 'phim-le', 'hoat-hinh', 'tv-shows']);
  if (!allowedTypes.has(type)) return buildListEnvelope(null, null, []);

  const cacheKey = `type_${type}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const primaryUrl = `${BASE_URL}/v1/api/danh-sach/${encodeURIComponent(type)}?page=${page}`;
  const secondaryUrl = `${VSMOV_BASE_URL}/danh-sach/${encodeURIComponent(type)}?page=${page}&limit=24`;
  const [primary, secondary] = await Promise.all([
    getCachedJson(`${cacheKey}:phimapi`, primaryUrl),
    ['phim-bo', 'phim-le'].includes(type)
      ? getCachedJson(`${cacheKey}:vsmov`, secondaryUrl)
      : Promise.resolve(null),
  ]);
  const result = buildListEnvelope(primary, secondary, mergeProviderItems(
    { response: primary, source: 'phimapi' },
    { response: secondary, source: 'vsmov' },
  ));
  if (primary || secondary) cache.set(cacheKey, result, primary && secondary ? CACHE_DURATION : 60);
  return result;
};

const getMoviesByCategory = async (category, page = 1) => {
  const cacheKey = `category_${category}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const safeSlug = encodeURIComponent(category);
  const [primary, secondary] = await Promise.all([
    getCachedJson(`${cacheKey}:phimapi`, `${BASE_URL}/v1/api/the-loai/${safeSlug}?page=${page}`),
    getCachedJson(`${cacheKey}:vsmov`, `${VSMOV_BASE_URL}/the-loai/${safeSlug}?page=${page}&limit=24`),
  ]);
  const result = buildListEnvelope(primary, secondary, mergeProviderItems(
    { response: primary, source: 'phimapi' },
    { response: secondary, source: 'vsmov' },
  ));
  if (primary || secondary) cache.set(cacheKey, result, primary && secondary ? CACHE_DURATION : 60);
  return result;
};

const getMoviesByCountry = async (country, page = 1) => {
  const cacheKey = `country_${country}_page_${page}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const safeSlug = encodeURIComponent(country);
  const [primary, secondary] = await Promise.all([
    getCachedJson(`${cacheKey}:phimapi`, `${BASE_URL}/v1/api/quoc-gia/${safeSlug}?page=${page}`),
    getCachedJson(`${cacheKey}:vsmov`, `${VSMOV_BASE_URL}/quoc-gia/${safeSlug}?page=${page}&limit=24`),
  ]);
  const result = buildListEnvelope(primary, secondary, mergeProviderItems(
    { response: primary, source: 'phimapi' },
    { response: secondary, source: 'vsmov' },
  ));
  if (primary || secondary) cache.set(cacheKey, result, primary && secondary ? CACHE_DURATION : 60);
  return result;
};

// 🎭 Lấy danh sách thể loại
const getCategoryList = async () => {
  const cacheKey = 'all_categories';
  const cached = cache.get(cacheKey);
  if (cached) return normalizeListResponse(cached);

  const data = await getCachedJson(`${cacheKey}:raw`, `${BASE_URL}/the-loai`, REQUEST_TIMEOUT, CACHE_DURATION_LONG);
  const categories = normalizeListResponse(data);

  if (data) cache.set(cacheKey, categories, CACHE_DURATION_LONG);
  return categories;
};

// 🌍 Lấy danh sách quốc gia
const getCountryList = async () => {
  const cacheKey = 'all_countries';
  const cached = cache.get(cacheKey);
  if (cached) return normalizeListResponse(cached);

  const data = await getCachedJson(`${cacheKey}:raw`, `${BASE_URL}/quoc-gia`, REQUEST_TIMEOUT, CACHE_DURATION_LONG);
  const countries = normalizeListResponse(data);

  if (data) cache.set(cacheKey, countries, CACHE_DURATION_LONG);
  return countries;
};

// 📋 Parse danh sách phim từ items array
const parseMovieList = (items) => {
  if (!Array.isArray(items)) return [];
  return items.filter(obj => obj && typeof obj === 'object').map(obj => ({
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
    source:         obj.source === 'vsmov' ? 'vsmov' : 'phimapi',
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