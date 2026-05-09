const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  movieSlug: { type: String, required: true, index: true },
  movieName: { type: String },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', required: true,
  },
  content: {
    type: String, required: true,
    trim: true, maxlength: 1000,
  },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Comment', commentSchema);