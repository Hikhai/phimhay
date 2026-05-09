// Kiểm tra đã đăng nhập chưa
exports.requireLogin = (req, res, next) => {
  if (req.session.user) return next();
  req.session.returnTo = req.originalUrl; // nhớ trang để redirect sau khi login
  res.redirect('/auth/login?msg=Bạn cần đăng nhập!');
};

// Kiểm tra chưa đăng nhập (dùng cho trang login/register)
exports.requireGuest = (req, res, next) => {
  if (!req.session.user) return next();
  res.redirect('/');
};

// Kiểm tra quyền admin
exports.requireAdmin = (req, res, next) => {
  if (req.session.user && req.session.user.role === 'admin') return next();
  res.status(403).render('error', {
    message:     'Bạn không có quyền truy cập!',
    title:       '403 - PhimHay',
    categories:  [],
    countries:   [],
    currentPage: 'error',
  });
};