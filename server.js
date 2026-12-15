const path = require('path');
const express = require('express');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Phim được lấy trực tiếp từ PhimAPI; tài khoản/bình luận cá nhân đã tắt,
// nên website không cần session hay kết nối cơ sở dữ liệu.
app.use((req, res, next) => {
  res.locals.user = null;
  res.locals.title = 'PhimHay';
  res.locals.categories = [];
  res.locals.countries = [];
  res.locals.currentPage = '';
  next();
});

app.use('/', require('./routes/movieRoutes'));

app.use((req, res) => {
  res.status(404).render('404', {
    title: '404 - PhimHay',
    categories: [],
    countries: [],
    currentPage: '404',
  });
});

// Catch template/route errors and render a complete fallback instead of exposing
// Express's stack trace or failing again because view locals are missing.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('❌ Unhandled request error:', err.stack || err.message || err);
  res.status(500).render('error', {
    title: 'Lỗi - PhimHay',
    message: 'Trang đang gặp sự cố tạm thời. Vui lòng thử lại sau.',
    categories: [],
    countries: [],
    currentPage: 'error',
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 PhimHay đang chạy trên cổng ${PORT} (chế độ không database)`);
});
