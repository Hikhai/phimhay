const test = require('node:test');
const assert = require('node:assert/strict');
const ejs = require('ejs');
const path = require('node:path');

const render = (file, locals) => new Promise((resolve, reject) => {
  ejs.renderFile(path.join(__dirname, '..', file), locals, (error, html) => {
    if (error) reject(error);
    else resolve(html);
  });
});

test('navigation and footer tolerate API taxonomy envelopes', async () => {
  const locals = {
    title: 'Test',
    categories: { data: { items: [{ slug: 'hanh-dong', name: 'Hành Động' }] } },
    countries: { data: { items: [{ slug: 'viet-nam', name: 'Việt Nam' }] } },
    currentPage: 'home',
    user: null,
  };

  const header = await render('views/partials/header.ejs', locals);
  const footer = await render('views/partials/footer.ejs', locals);
  assert.match(header, /\/the-loai\/hanh-dong/);
  assert.match(footer, /\/quoc-gia\/viet-nam/);
  assert.match(header, /maximum-scale=1/);
  assert.match(header, /user-scalable=no/);
  assert.match(header, /viewport-fit=cover/);
});

test('movie cards preserve VSMOV as the detail source', async () => {
  const html = await render('views/partials/movie-card.ejs', {
    movie: {
      slug: 'cac-vi-than-ai-cap',
      name: 'Các Vị Thần Ai Cập',
      source: 'vsmov',
      year: 2016,
      thumbUrl: 'https://vsmov.com/storage/poster.jpg',
    },
  });
  assert.match(html, /\/phim\/cac-vi-than-ai-cap\?source=vsmov/);
});
