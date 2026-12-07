const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin'], default: 'admin' },
  active: { type: Boolean, default: true },
  failedLogins: { type: Number, default: 0 },
  lockedUntil: { type: Date },
  lastLoginAt: { type: Date },
}, { timestamps: true });

schema.statics.hash = (plain) => bcrypt.hash(plain, 12);
schema.methods.verify = function (plain) { return bcrypt.compare(plain, this.passwordHash); };

module.exports = mongoose.models.AdminUser || mongoose.model('AdminUser', schema);
