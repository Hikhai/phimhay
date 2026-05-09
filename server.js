const express      = require('express');
const mongoose     = require('mongoose');
const dotenv       = require('dotenv');
const cookieParser = require('cookie-parser');
const session      = require('express-session');
const MongoStore   = require('connect-mongo');

dotenv.config();

const app = express();

// ===== MIDDLEWARE =====
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(cookieParser());

// ===== VIEW ENGINE =====
app.set('view engine', 'ejs');
app.set('views', './views');

// ===== START APP =====
const startApp = async () => {
  try {
    // 1. Kết nối MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Kết nối MongoDB Atlas thành công!');

    // 2. Session (sau khi MongoDB connect)
    app.use(session({
      secret:            process.env.SESSION_SECRET || 'fallback_secret',
      resave:            false,
      saveUninitialized: false,
      store: MongoStore.create({
        mongoUrl:   process.env.MONGO_URI,
        touchAfter: 24 * 3600,
      }),
      cookie: {
        maxAge:   7 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure:   false,
        secure:   process.env.NODE_ENV === 'production', // ✅ tự động https khi deploy
      }
    }));

    // 3. Global vars cho tất cả views
    app.use((req, res, next) => {
      res.locals.user = req.session.user || null;
      next();
    });

    // 4. Routes
    app.use('/',     require('./routes/movieRoutes'));
    app.use('/auth', require('./routes/authRoutes'));
    app.use('/user', require('./routes/userRoutes'));

    // 5. 404
    app.use((req, res) => {
      res.status(404).render('404', {
        title:       '404 - PhimHay',
        categories:  [],
        countries:   [],
        currentPage: '404',
      });
    });

    // 6. Start server — SAU KHI mọi thứ đã sẵn sàng
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`🚀 Server đang chạy tại http://localhost:${PORT}`);
    });

  } catch (err) {
    // Hiện lỗi rõ ràng
    console.error('❌ Khởi động thất bại:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
};

startApp();