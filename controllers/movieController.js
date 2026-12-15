const movieApi = require('../services/movieApiService');

const parsePage = (value) => {
  const page = Number.parseInt(value, 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 500) : 1;
};

const parseSource = (value) => value === 'vsmov' ? 'vsmov' : 'phimapi';

const renderServerError = (res, label, err) => {
  console.error(`❌ ${label}:`, err?.stack || err?.message || err);
  return res.status(500).render('error', {
    title: 'Lỗi - PhimHay',
    message: 'Dữ liệu phim đang tạm thời không tải được. Vui lòng thử lại sau.',
    categories: [],
    countries: [],
    currentPage: 'error',
  });
};

// ===== TRANG CHỦ =====
exports.getHome = async (req, res) => {
  try {
    // Keep the homepage alive when one provider or one catalog endpoint fails.
    const results = await Promise.allSettled([
      movieApi.getLatestMovies(1),
      movieApi.getMoviesByType('phim-bo', 1),
      movieApi.getMoviesByType('phim-le', 1),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);
    const values = results.map((result, index) => {
      if (result.status === 'fulfilled') return result.value;
      console.error(`❌ Homepage data request ${index + 1} failed:`, result.reason?.stack || result.reason);
      return null;
    });
    const [latestData, phimBoData, phimLeData, categories, countries] = values;

    const phimMoi = movieApi.parseMovieList(Array.isArray(latestData?.items) ? latestData.items : []);
    const phimBo  = movieApi.parseMovieList(Array.isArray(phimBoData?.data?.items) ? phimBoData.data.items : []).slice(0, 12);
    const phimLe  = movieApi.parseMovieList(Array.isArray(phimLeData?.data?.items) ? phimLeData.data.items : []).slice(0, 12);
    const dataWarning = !phimMoi.length && !phimBo.length && !phimLe.length;

    res.render('index', {
      title: 'Trang Chủ - PhimHay',
      phimMoi,
      phimBo,
      phimLe,
      dataWarning,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      currentPage: 'home',
    });
  } catch (err) {
    renderServerError(res, 'getHome Error', err);
  }
};

// ===== TÌM KIẾM =====
exports.searchMovies = async (req, res) => {
  try {
    const keyword = String(req.query.q || '').trim().slice(0, 100);
    const page    = parsePage(req.query.page);
    if (!keyword) return res.redirect('/');

    const [searchData, categories, countries] = await Promise.all([
      movieApi.searchMovies(keyword, page),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    const movies       = movieApi.parseMovieList(searchData?.data?.items || []);
    const totalPages   = Math.max(1, Number(searchData?.data?.params?.pagination?.totalPages) || 1);
    const matchedQuery = searchData?.matchedQuery || keyword;

    res.render('search', {
      title:       `Tìm kiếm: ${keyword} - PhimHay`,
      movies,
      keyword,
      matchedQuery,
      page,
      totalPages,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      currentPage: 'search',
    });
  } catch (err) {
    renderServerError(res, 'searchMovies Error', err);
  }
};

// ===== LIVE SEARCH SUGGEST (API) =====
exports.searchSuggest = async (req, res) => {
  try {
    const keyword = String(req.query.q || '').trim().slice(0, 100);
    if (!keyword || keyword.length < 2) return res.json({ items: [] });

    const data = await movieApi.searchMovies(keyword, 1);
    const raw  = data?.data?.items || [];

    const items = raw.slice(0, 8).map(m => ({
      name:       m.name        || '',
      slug:       m.slug        || '',
      originName: m.origin_name || '',
      thumbUrl:   m.thumb_url?.startsWith('http') ? m.thumb_url :
                  m.thumb_url ? 'https://phimimg.com/' + m.thumb_url : '',
      year:       m.year        || '',
      quality:    m.quality     || '',
      type:       m.type        || '',
      source:     m.source === 'vsmov' ? 'vsmov' : 'phimapi',
    }));

    res.json({ items });
  } catch (err) {
    res.json({ items: [] });
  }
};

// ===== PHIM THEO LOẠI =====
exports.getMoviesByType = async (req, res) => {
  try {
    const type = req.params.type;
    const page = parsePage(req.query.page);

    const typeNames = {
      'phim-bo':   'Phim Bộ',
      'phim-le':   'Phim Lẻ',
      'hoat-hinh': 'Hoạt Hình',
      'tv-shows':  'TV Shows',
    };

    const [data, categories, countries] = await Promise.all([
      movieApi.getMoviesByType(type, page),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    const movies     = movieApi.parseMovieList(data?.data?.items || []);
    const totalPages = data?.data?.params?.pagination?.totalPages || 1;
    const typeName   = typeNames[type] || type;

    res.render('movie-list', {
      title:       `${typeName} - PhimHay`,
      movies,
      page,
      totalPages,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      filterTitle: typeName,
      filterType:  'type',
      filterSlug:  type,
      currentPage: type,
    });
  } catch (err) {
    renderServerError(res, 'getMoviesByType Error', err);
  }
};

// ===== PHIM THEO THỂ LOẠI =====
exports.getMoviesByCategory = async (req, res) => {
  try {
    const slug = req.params.slug;
    const page = parsePage(req.query.page);

    const [data, categories, countries] = await Promise.all([
      movieApi.getMoviesByCategory(slug, page),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    const movies      = movieApi.parseMovieList(data?.data?.items || []);
    const totalPages  = data?.data?.params?.pagination?.totalPages || 1;
    const filterTitle = data?.data?.titlePage || slug;

    res.render('movie-list', {
      title:       `${filterTitle} - PhimHay`,
      movies,
      page,
      totalPages,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      filterTitle,
      filterType:  'the-loai',
      filterSlug:  slug,
      currentPage: 'category',
    });
  } catch (err) {
    renderServerError(res, 'getMoviesByCategory Error', err);
  }
};

// ===== PHIM THEO QUỐC GIA =====
exports.getMoviesByCountry = async (req, res) => {
  try {
    const slug = req.params.slug;
    const page = parsePage(req.query.page);

    const [data, categories, countries] = await Promise.all([
      movieApi.getMoviesByCountry(slug, page),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    const movies      = movieApi.parseMovieList(data?.data?.items || []);
    const totalPages  = data?.data?.params?.pagination?.totalPages || 1;
    const filterTitle = data?.data?.titlePage || slug;

    res.render('movie-list', {
      title:       `${filterTitle} - PhimHay`,
      movies,
      page,
      totalPages,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      filterTitle,
      filterType:  'quoc-gia',
      filterSlug:  slug,
      currentPage: 'country',
    });
  } catch (err) {
    renderServerError(res, 'getMoviesByCountry Error', err);
  }
};

// ===== CHI TIẾT PHIM =====
exports.getMovieDetail = async (req, res) => {
  try {
    const slug = req.params.slug;
    const source = parseSource(req.query.source);

    const [movie, categories, countries] = await Promise.all([
      movieApi.getMovieDetailParsed(slug, source),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    if (!movie) return res.status(404).render('404', { title: '404 - PhimHay', categories: [], countries: [], currentPage: '404' });

    res.render('movie-detail', {
      title:       `${movie.name} - PhimHay`,
      movie,
      categories:  Array.isArray(categories) ? categories : [],
      countries:   Array.isArray(countries) ? countries : [],
      currentPage: 'detail',
    });
  } catch (err) {
    renderServerError(res, 'getMovieDetail Error', err);
  }
};

// ===== XEM PHIM =====
exports.watchMovie = async (req, res) => {
  try {
    const { slug, episode } = req.params;
    const source = parseSource(req.query.source);

    // Đọc audio preference từ query (?audio=vietsub hoặc ?audio=longteng)
    const audioPrefer = req.query.audio || 'vietsub';

    const [movie, categories, countries] = await Promise.all([
      movieApi.getMovieDetailParsed(slug, source),
      movieApi.getCategoryList(),
      movieApi.getCountryList(),
    ]);

    if (!movie) return res.status(404).render('404', { title: '404 - PhimHay', categories: [], countries: [], currentPage: '404' });

    // Helper kiểm tra server type
    const isVS = (s) => s.serverName && s.serverName.toLowerCase().includes('vietsub');
    const isLT = (s) => s.serverName && (
      s.serverName.toLowerCase().includes('lồng tiếng') ||
      s.serverName.toLowerCase().includes('long tieng') ||
      s.serverName.toLowerCase().includes('thuyết minh') ||
      s.serverName.toLowerCase().includes('thuyet minh')
    );

    const hasVS = movie.episodes.some(isVS);
    const hasLT = movie.episodes.some(isLT);

    // Tính defaultAudioType dựa theo query
    let defaultAudioType = 'other';
    if (audioPrefer === 'longteng') {
      defaultAudioType = hasLT ? 'lồng tiếng' : (hasVS ? 'vietsub' : 'other');
    } else {
      // mặc định vietsub
      defaultAudioType = hasVS ? 'vietsub' : (hasLT ? 'lồng tiếng' : 'other');
    }

    // Lấy tập đang xem
    let currentEpisode = null;
    let serverIndex    = 0;
    let episodeIndex   = 0;

    if (movie.episodes && movie.episodes.length > 0) {

      if (episode) {
        // Tìm đúng tập slug được chọn
        outer:
        for (let si = 0; si < movie.episodes.length; si++) {
          for (let ei = 0; ei < movie.episodes[si].episodes.length; ei++) {
            if (movie.episodes[si].episodes[ei].slug === episode) {
              serverIndex    = si;
              episodeIndex   = ei;
              currentEpisode = movie.episodes[si].episodes[ei];
              break outer;
            }
          }
        }
      }

      // Không tìm thấy tập cụ thể → lấy tập đầu của đúng audio type
      if (!currentEpisode) {
        // Tìm server đúng với defaultAudioType
        let targetServerIndex = 0;

        if (defaultAudioType === 'lồng tiếng') {
          const idx = movie.episodes.findIndex(isLT);
          if (idx !== -1) targetServerIndex = idx;
        } else if (defaultAudioType === 'vietsub') {
          const idx = movie.episodes.findIndex(isVS);
          if (idx !== -1) targetServerIndex = idx;
        }

        serverIndex = targetServerIndex;
        const targetServer = movie.episodes[targetServerIndex];
        if (targetServer && targetServer.episodes.length > 0) {
          currentEpisode = targetServer.episodes[0];
          episodeIndex   = 0;
        }
      }
    }

    res.render('watch', {
      title:            `Xem ${movie.name} - PhimHay`,
      movie,
      currentEpisode,
      serverIndex,
      episodeIndex,
      defaultAudioType, // truyền sang view để JS set active tab
      categories:       categories || [],
      countries:        countries  || [],
      currentPage:      'watch',
    });

  } catch (err) {
    renderServerError(res, 'watchMovie Error', err);
  }
};
