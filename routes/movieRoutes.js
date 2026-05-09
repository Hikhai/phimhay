const express = require('express');
const router = express.Router();
const movieController = require('../controllers/movieController');

// Trang chủ
router.get('/', movieController.getHome);

// Tìm kiếm
router.get('/tim-kiem', movieController.searchMovies);

// 👇 THÊM: API live search gợi ý
router.get('/api/search-suggest', movieController.searchSuggest);

// Danh sách theo loại
router.get('/danh-sach/:type', movieController.getMoviesByType);

// Thể loại
router.get('/the-loai/:slug', movieController.getMoviesByCategory);

// Quốc gia
router.get('/quoc-gia/:slug', movieController.getMoviesByCountry);

// Chi tiết phim
router.get('/phim/:slug', movieController.getMovieDetail);

// Xem phim
router.get('/xem/:slug', movieController.watchMovie);
router.get('/xem/:slug/:episode', movieController.watchMovie);

// API comments
router.get('/api/comments/:slug',  movieController.getComments);

module.exports = router;