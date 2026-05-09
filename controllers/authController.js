const User       = require('../models/User');
const movieApi   = require('../services/movieApiService');

const getNavData = async () => {
  const [categories, countries] = await Promise.all([
    movieApi.getCategoryList(),
    movieApi.getCountryList(),
  ]);
  return { categories: categories || [], countries: countries || [] };
};

// GET /auth/register
exports.getRegister = async (req, res) => {
  const nav = await getNavData();
  res.render('auth/register', {
    title:       'Đăng Ký - PhimHay',
    ...nav,
    currentPage: 'register',
    error:       req.query.error || null,
  });
};

// POST /auth/register
exports.postRegister = async (req, res) => {
  try {
    const { username, email, password, confirmPassword } = req.body;

    // Validate
    if (!username || !email || !password) {
      return res.redirect('/auth/register?error=Vui lòng điền đầy đủ thông tin!');
    }

    if (password !== confirmPassword) {
      return res.redirect('/auth/register?error=Mật khẩu xác nhận không khớp!');
    }

    if (password.length < 6) {
      return res.redirect('/auth/register?error=Mật khẩu phải ít nhất 6 ký tự!');
    }

    // Kiểm tra trùng
    const existUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existUser) {
      const msg = existUser.email === email
        ? 'Email đã được sử dụng!'
        : 'Username đã được sử dụng!';
      return res.redirect(`/auth/register?error=${encodeURIComponent(msg)}`);
    }

    // Tạo user
    const user = await User.create({ username, email, password });

    // Tự đăng nhập sau khi register
    req.session.user = {
      id:       user._id,
      username: user.username,
      email:    user.email,
      role:     user.role,
      avatar:   user.avatar,
    };

    res.redirect('/');

  } catch (err) {
    console.error('Register Error:', err.message);
    res.redirect('/auth/register?error=Đã có lỗi xảy ra, thử lại!');
  }
};

// GET /auth/login
exports.getLogin = async (req, res) => {
  const nav = await getNavData();
  res.render('auth/login', {
    title:       'Đăng Nhập - PhimHay',
    ...nav,
    currentPage: 'login',
    error:       req.query.error || null,
    msg:         req.query.msg   || null,
  });
};

// POST /auth/login
exports.postLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.redirect('/auth/login?error=Vui lòng điền đầy đủ!');
    }

    // Tìm user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.redirect('/auth/login?error=Email hoặc mật khẩu không đúng!');
    }

    // Kiểm tra password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.redirect('/auth/login?error=Email hoặc mật khẩu không đúng!');
    }

    // Lưu session
    req.session.user = {
      id:       user._id,
      username: user.username,
      email:    user.email,
      role:     user.role,
      avatar:   user.avatar,
    };

    // Redirect về trang trước đó (nếu có)
    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;
    res.redirect(returnTo);

  } catch (err) {
    console.error('Login Error:', err.message);
    res.redirect('/auth/login?error=Đã có lỗi xảy ra!');
  }
};

// GET /auth/logout
exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
};