const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String, required: true, unique: true,
    trim: true, minlength: 3, maxlength: 30,
  },
  email: {
    type: String, required: true, unique: true,
    trim: true, lowercase: true,
  },
  password: {
    type: String, required: true, minlength: 6,
  },
  avatar: {
    type: String,
    default: '',
  },
  role: {
    type: String, enum: ['user', 'admin'],
    default: 'user',
  },
  createdAt: { type: Date, default: Date.now },
});

// ✅ Mongoose 7+: async middleware KHÔNG dùng next()
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// So sánh password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);