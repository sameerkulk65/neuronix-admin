const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  userEmail: String,
  action: { type: String, required: true, index: true }, // e.g. document.create
  entity: String,
  entityId: String,
  summary: String,
  meta: mongoose.Schema.Types.Mixed,
  ip: String,
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', schema);
