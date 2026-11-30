const test = require('node:test');
const assert = require('node:assert/strict');
const movieApi = require('../services/movieApiService');
const movieController = require('../controllers/movieController');

const originals = {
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
