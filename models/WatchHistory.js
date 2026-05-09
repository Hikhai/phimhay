const mongoose = require('mongoose');

const watchHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', required: true,
  },
  movieSlug:    { type: String, required: true },
  movieName:    { type: String },
  movieThumb:   { type: String },
  movieYear:    { type: Number },
  movieQuality: { type: String },
  episodeName:  { type: String }, // tập đang xem
  episodeSlug:  { type: String },
  watchedAt:    { type: Date, default: Date.now },
});

// Unique: 1 user + 1 phim (update lại khi xem lại)
watchHistorySchema.index({ user: 1, movieSlug: 1 }, { unique: true });

module.exports = mongoose.model('WatchHistory', watchHistorySchema);