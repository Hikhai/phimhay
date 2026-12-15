const test = require('node:test');
const assert = require('node:assert/strict');
const movieApi = require('../services/movieApiService');
const movieController = require('../controllers/movieController');

const originals = {
  getLatestMovies: movieApi.getLatestMovies,
  getMoviesByType: movieApi.getMoviesByType,
  searchMovies: movieApi.searchMovies,
  getCategoryList: movieApi.getCategoryList,
  getCountryList: movieApi.getCountryList,
  parseMovieList: movieApi.parseMovieList,
};

test.afterEach(() => {
  Object.assign(movieApi, originals);
});

test('search controller renders broadened results and provider source', async () => {
  movieApi.searchMovies = async (query, page) => {
    assert.equal(query, 'những vị thần ai cập');
    assert.equal(page, 1);
    return {
      matchedQuery: 'thần ai cập',
      data: {
        items: [{ name: 'Các Vị Thần Ai Cập', slug: 'cac-vi-than-ai-cap', source: 'vsmov' }],
        params: { pagination: { totalPages: 1 } },
      },
    };
  };
  movieApi.getCategoryList = async () => [];
  movieApi.getCountryList = async () => [];

  const res = {
    render(view, locals) {
      this.view = view;
      this.locals = locals;
    },
  };
  await movieController.searchMovies({ query: { q: 'những vị thần ai cập', page: '0' } }, res);

  assert.equal(res.view, 'search');
  assert.equal(res.locals.matchedQuery, 'thần ai cập');
  assert.equal(res.locals.movies[0].source, 'vsmov');
});

test('home errors render a complete safe error page instead of throwing another view error', async () => {
  movieApi.getLatestMovies = async () => ({ items: [] });
  movieApi.getMoviesByType = async () => ({ data: { items: [] } });
  movieApi.getCategoryList = async () => [];
  movieApi.getCountryList = async () => [];
  movieApi.parseMovieList = () => { throw new Error('malformed movie payload'); };
  const oldError = console.error;
  console.error = () => {};

  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    render(view, locals) { this.view = view; this.locals = locals; },
  };
  try {
    await movieController.getHome({ query: {} }, res);
  } finally {
    console.error = oldError;
  }

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, 'error');
  assert.equal(res.locals.title, 'Lỗi - PhimHay');
  assert.ok(Array.isArray(res.locals.categories));
  assert.ok(Array.isArray(res.locals.countries));
});

test('homepage still renders available catalog when another upstream request rejects', async () => {
  movieApi.getLatestMovies = async () => { throw new Error('latest provider unavailable'); };
  movieApi.getMoviesByType = async (type) => {
    if (type === 'phim-le') throw new Error('single-film provider unavailable');
    return { data: { items: [{ name: 'Available Movie', slug: 'available-movie' }] } };
  };
  movieApi.getCategoryList = async () => { throw new Error('taxonomy provider unavailable'); };
  movieApi.getCountryList = async () => [];
  const oldError = console.error;
  console.error = () => {};

  const res = { render(view, locals) { this.view = view; this.locals = locals; } };
  try {
    await movieController.getHome({ query: {} }, res);
  } finally {
    console.error = oldError;
  }

  assert.equal(res.view, 'index');
  assert.equal(res.locals.phimBo[0].name, 'Available Movie');
  assert.equal(res.locals.dataWarning, false);
});
