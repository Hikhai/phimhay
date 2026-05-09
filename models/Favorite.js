const mongoose = require('mongoose');

const favoriteSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', required: true,
  },
  movieSlug:    { type: String, required: true },
  movieName:    { type: String },
  movieThumb:   { type: String },
  movieYear:    { type: Number },
  movieQuality: { type: String },
  createdAt:    { type: Date, default: Date.now },
});

// Unique: 1 user chỉ yêu thích 1 phim 1 lần
favoriteSchema.index({ user: 1, movieSlug: 1 }, { unique: true });

module.exports = mongoose.model('Favorite', favoriteSchema);