const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const movieApi = require('../services/movieApiService');

const originalAxiosGet = axios.get;
test.afterEach(() => {
  axios.get = originalAxiosGet;
});

test('search retries a simplified query and can return VSMOV-only matches', async () => {
  const requests = [];
  axios.get = async (url) => {
    const parsed = new URL(url);
    const query = parsed.searchParams.get('keyword');
    requests.push(`${parsed.hostname}:${query}`);

    if (query !== 'thần ai cập') {
      return { status: 200, data: { status: true, items: [] } };
    }

    if (parsed.hostname === 'vsmov.com') {
      return {
        status: 200,
        data: {
          status: true,
          items: [{
            _id: 4157,
            name: 'Các Vị Thần Ai Cập',
            origin_name: 'Gods of Egypt',
            slug: 'cac-vi-than-ai-cap-test',
            year: 2016,
            tmdb: { id: '205584', season: null },
          }],
          pagination: { totalPages: 1 },
        },
      };
    }

    return { status: 200, data: { status: true, data: { items: [] } } };
  };

  const result = await movieApi.searchMovies('những vị thần ai cập', 1);
  assert.equal(result.matchedQuery, 'thần ai cập');
  assert.equal(result.data.items[0].name, 'Các Vị Thần Ai Cập');
  assert.equal(result.data.items[0].source, 'vsmov');
  assert.ok(requests.some(request => request.endsWith(':thần ai cập')));
});

test('type lists merge both providers and deduplicate shared TMDB IDs', async () => {
  axios.get = async (url) => {
    const parsed = new URL(url);
    if (parsed.hostname === 'phimapi.com') {
      return {
        status: 200,
        data: {
          data: {
            items: [{ name: 'A', slug: 'a', year: 2020, tmdb: { id: 'same', season: 1 } }],
            params: { pagination: { totalPages: 1 } },
          },
        },
      };
    }
    return {
      status: 200,
      data: {
        items: [
          { name: 'A alternate title', slug: 'a-vsmov', year: 2020, tmdb: { id: 'same', season: 1 } },
          { name: 'A', slug: 'a-second-copy', year: 2020, tmdb: { id: 'different', season: 1 } },
          { name: 'B', slug: 'b', year: 2021, tmdb: { id: 'unique', season: null } },
        ],
        pagination: { totalPages: 3 },
      },
    };
  };

  const result = await movieApi.getMoviesByType('phim-bo', 91);
  assert.deepEqual(result.data.items.map(item => item.slug), ['a', 'b']);
  assert.deepEqual(result.data.items.map(item => item.source), ['phimapi', 'vsmov']);
  assert.equal(result.data.params.pagination.totalPages, 3);
});

test('VSMOV detail response is normalized for the existing detail/watch pages', async () => {
  axios.get = async (url) => {
    assert.equal(new URL(url).hostname, 'vsmov.com');
    return {
      status: 200,
      data: {
        status: true,
        movie: {
          _id: 10,
          name: 'Test Film',
          slug: 'test-film',
          origin_name: 'Test Original',
          year: 2024,
          type: 'single',
          category: [{ name: 'Drama', slug: 'drama' }],
          country: [{ name: 'Vietnam', slug: 'vietnam' }],
        },
        episodes: [{
          server_name: 'Vietsub',
          server_data: [{ name: 'Full', slug: 'tap-full', link_embed: 'https://stream.example/embed' }],
        }],
      },
    };
  };

  const movie = await movieApi.getMovieDetailParsed('test-film', 'vsmov');
  assert.equal(movie.source, 'vsmov');
  assert.equal(movie.name, 'Test Film');
  assert.equal(movie.categories[0].slug, 'drama');
  assert.equal(movie.episodes[0].episodes[0].linkEmbed, 'https://stream.example/embed');
});
