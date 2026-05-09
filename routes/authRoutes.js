const express    = require('express');
const router     = express.Router();
const authCtrl   = require('../controllers/authController');
const { requireGuest, requireLogin } = require('../middleware/auth');

// Đăng ký
router.get ('/register', requireGuest, authCtrl.getRegister);
router.post('/register', requireGuest, authCtrl.postRegister);

// Đăng nhập
router.get ('/login',  requireGuest, authCtrl.getLogin);
router.post('/login',  requireGuest, authCtrl.postLogin);

// Đăng xuất
router.get('/logout', requireLogin, authCtrl.logout);

module.exports = router;