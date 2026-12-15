const test = require('node:test');
const assert = require('node:assert/strict');
const ejs = require('ejs');
const path = require('node:path');

test('error and 404 pages render even when request locals are missing', async () => {
  for (const [view, expectedTitle] of [
    ['error.ejs', 'Lỗi - PhimHay'],
    ['404.ejs', '404 - PhimHay'],
  ]) {
    const html = await ejs.renderFile(path.join(__dirname, '..', 'views', view), {});
    assert.match(html, new RegExp(`<title>${expectedTitle}</title>`));
    assert.match(html, /Về Trang Chủ/);
  }
});

test('error page safely renders a normal error message', async () => {
  const html = await ejs.renderFile(path.join(__dirname, '..', 'views', 'error.ejs'), {
    message: 'Nguồn dữ liệu tạm thời không khả dụng',
    title: 'Lỗi - PhimHay',
    categories: [],
    countries: [],
    currentPage: 'error',
  });
  assert.match(html, /Nguồn dữ liệu tạm thời không khả dụng/);
});
