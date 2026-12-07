const mongoose = require('mongoose');
const { ALL_KEYS } = require('../config/docTypes');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  category: { type: String, required: true, enum: ALL_KEYS, index: true },
  engine: { type: String, enum: ['html', 'docx'], required: true },
  // Built-in templates are read from src/templates/builtin; uploaded ones from storage/templates.
  builtinFile: { type: String, default: '' },
  storedFile: { type: String, default: '' },
  originalName: { type: String, default: '' },
  orientation: { type: String, enum: ['portrait', 'landscape'], default: 'portrait' },
  placeholders: [{ type: String }],
  // placeholder name -> source path (a form field key, "company.name", "computed.grandTotal", ...)
  mapping: { type: Map, of: String, default: {} },
  isDefault: { type: Boolean, default: false },
  isBuiltin: { type: Boolean, default: false },
  version: { type: Number, default: 1 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
}, { timestamps: true });

module.exports = mongoose.models.DocumentTemplate || mongoose.model('DocumentTemplate', schema);
