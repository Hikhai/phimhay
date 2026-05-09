const express   = require('express');
const router    = express.Router();
const userCtrl  = require('../controllers/userController');
const { requireLogin } = require('../middleware/auth');

// Trang profile
router.get('/profile', requireLogin, userCtrl.getProfile);

// Yêu thích
router.post  ('/favorites/add',    requireLogin, userCtrl.addFavorite);
router.post  ('/favorites/remove', requireLogin, userCtrl.removeFavorite);
router.get   ('/favorites',        requireLogin, userCtrl.getFavorites);

// Lịch sử xem
router.post('/history/add',   requireLogin, userCtrl.addHistory);
router.get ('/history',       requireLogin, userCtrl.getHistory);
router.post('/history/clear', requireLogin, userCtrl.clearHistory);

// Comment
router.post  ('/comments/add',    requireLogin, userCtrl.addComment);
router.delete('/comments/:id',    requireLogin, userCtrl.deleteComment);
router.post  ('/comments/:id/like', requireLogin, userCtrl.likeComment);

// API check favorite
router.get('/favorites/check', requireLogin, userCtrl.checkFavorite);

module.exports = router;