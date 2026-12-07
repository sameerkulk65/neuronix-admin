const mongoose = require('mongoose');
const { ALL_KEYS } = require('../config/docTypes');

// The document register: one row per document (draft or generated).
const schema = new mongoose.Schema({
  category: { type: String, enum: ALL_KEYS, required: true, index: true },
  refId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  documentNumber: { type: String, required: true, index: true },
  title: { type: String, default: '' },          // e.g. client / student name
  documentDate: { type: String, default: '' },    // YYYY-MM-DD from the document itself
  status: { type: String, enum: ['Draft', 'Generated', 'Issued', 'Cancelled'], default: 'Draft', index: true },
  template: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentTemplate' },
  templateName: { type: String, default: '' },
  pdfFile: { type: String, default: '' },
  docxFile: { type: String, default: '' },
  fileSize: { type: Number, default: 0 },
  version: { type: Number, default: 0 },
  generatedAt: { type: Date },
  verificationId: { type: String, index: true, sparse: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
}, { timestamps: true });

schema.index({ category: 1, documentNumber: 1 }, { unique: true });

module.exports = mongoose.models.GeneratedDocument || mongoose.model('GeneratedDocument', schema);
