const Favorite    = require('../models/Favorite');
const WatchHistory= require('../models/WatchHistory');
const Comment     = require('../models/Comment');
const movieApi    = require('../services/movieApiService');

const getNavData = async () => {
  const [categories, countries] = await Promise.all([
    movieApi.getCategoryList(),
    movieApi.getCountryList(),
  ]);
  return { categories: categories || [], countries: countries || [] };
};

// ===== PROFILE =====
exports.getProfile = async (req, res) => {
  try {
    const nav = await getNavData();
    const userId = req.session.user.id;

    const [favorites, history] = await Promise.all([
      Favorite.find({ user: userId }).sort({ createdAt: -1 }).limit(12),
      WatchHistory.find({ user: userId }).sort({ watchedAt: -1 }).limit(12),
    ]);

    res.render('user/profile', {
      title:       `${req.session.user.username} - PhimHay`,
      ...nav,
      currentPage: 'profile',
      favorites,
      history,
    });
  } catch (err) {
    res.status(500).render('error', { message: 'Lỗi server!' });
  }
};

// ===== FAVORITES =====
exports.addFavorite = async (req, res) => {
  try {
    const { movieSlug, movieName, movieThumb, movieYear, movieQuality } = req.body;

    await Favorite.findOneAndUpdate(
      { user: req.session.user.id, movieSlug },
      { user: req.session.user.id, movieSlug, movieName, movieThumb, movieYear, movieQuality },
      { upsert: true, returnDocument: 'after' }  // ✅ thay new:true
    );

    res.json({ success: true, message: 'Đã thêm vào yêu thích!' });
  } catch (err) {
    res.json({ success: false, message: 'Lỗi!' });
  }
};

exports.removeFavorite = async (req, res) => {
  try {
    const { movieSlug } = req.body;
    await Favorite.findOneAndDelete({ user: req.session.user.id, movieSlug });
    res.json({ success: true, message: 'Đã xóa khỏi yêu thích!' });
  } catch (err) {
    res.json({ success: false, message: 'Lỗi!' });
  }
};

exports.getFavorites = async (req, res) => {
  try {
    const nav      = await getNavData();
    const page     = parseInt(req.query.page) || 1;
    const limit    = 24;
    const skip     = (page - 1) * limit;
    const total    = await Favorite.countDocuments({ user: req.session.user.id });
    const favorites= await Favorite.find({ user: req.session.user.id })
      .sort({ createdAt: -1 }).skip(skip).limit(limit);

    res.render('user/favorites', {
      title:       'Phim Yêu Thích - PhimHay',
      ...nav,
      currentPage: 'favorites',
      favorites,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    res.status(500).render('error', { message: 'Lỗi server!' });
  }
};

exports.checkFavorite = async (req, res) => {
  try {
    const { movieSlug } = req.query;
    const fav = await Favorite.findOne({ user: req.session.user.id, movieSlug });
    res.json({ isFavorite: !!fav });
  } catch (err) {
    res.json({ isFavorite: false });
  }
};

// ===== WATCH HISTORY =====
exports.addHistory = async (req, res) => {
  try {
    const {
      movieSlug, movieName, movieThumb,
      movieYear, movieQuality,
      episodeName, episodeSlug
    } = req.body;

    await WatchHistory.findOneAndUpdate(
      { user: req.session.user.id, movieSlug },
      {
        user: req.session.user.id,
        movieSlug, movieName, movieThumb,
        movieYear, movieQuality,
        episodeName, episodeSlug,
        watchedAt: new Date(),
      },
      { upsert: true, returnDocument: 'after' }  // ✅ thay new:true
    );

    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const nav   = await getNavData();
    const page  = parseInt(req.query.page) || 1;
    const limit = 24;
    const skip  = (page - 1) * limit;
    const total = await WatchHistory.countDocuments({ user: req.session.user.id });
    const history = await WatchHistory.find({ user: req.session.user.id })
      .sort({ watchedAt: -1 }).skip(skip).limit(limit);

    res.render('user/history', {
      title:       'Lịch Sử Xem - PhimHay',
      ...nav,
      currentPage: 'history',
      history,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    res.status(500).render('error', { message: 'Lỗi server!' });
  }
};

exports.clearHistory = async (req, res) => {
  try {
    await WatchHistory.deleteMany({ user: req.session.user.id });
    res.json({ success: true, message: 'Đã xóa lịch sử xem!' });
  } catch (err) {
    res.json({ success: false });
  }
};

// ===== COMMENTS =====
exports.addComment = async (req, res) => {
  try {
    const { movieSlug, movieName, content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.json({ success: false, message: 'Nội dung không được trống!' });
    }

    const comment = await Comment.create({
      movieSlug,
      movieName,
      user:    req.session.user.id,
      content: content.trim(),
    });

    // Populate user info để trả về
    await comment.populate('user', 'username avatar');

    res.json({
      success: true,
      comment: {
        _id:       comment._id,
        content:   comment.content,
        createdAt: comment.createdAt,
        likes:     [],
        user: {
          username: comment.user.username,
          avatar:   comment.user.avatar,
        }
      }
    });
  } catch (err) {
    res.json({ success: false, message: 'Lỗi!' });
  }
};

exports.deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.json({ success: false, message: 'Không tìm thấy!' });

    // Chỉ chủ comment hoặc admin mới xóa được
    const isOwner = comment.user.toString() === req.session.user.id.toString();
    const isAdmin = req.session.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.json({ success: false, message: 'Không có quyền!' });
    }

    await comment.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
};

exports.likeComment = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.json({ success: false });

    const userId   = req.session.user.id;
    const liked    = comment.likes.includes(userId);

    if (liked) {
      comment.likes.pull(userId);
    } else {
      comment.likes.push(userId);
    }

    await comment.save();
    res.json({ success: true, liked: !liked, count: comment.likes.length });
  } catch (err) {
    res.json({ success: false });
  }
};