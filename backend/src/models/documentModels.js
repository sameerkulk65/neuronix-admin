const mongoose = require('mongoose');
const { docTypes } = require('../config/docTypes');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function fieldToPath(f) {
  const base = {};
  if (f.required && f.key !== 'documentNumber') base.required = [true, `${f.label} is required`];
  switch (f.type) {
    case 'number': return { ...base, type: Number };
    case 'bool': return { ...base, type: Boolean };
    case 'date': return { ...base, type: String, match: [DATE_RE, `${f.label} must be YYYY-MM-DD`], trim: true };
    case 'select': return { ...base, type: String, enum: { values: f.options, message: `${f.label} is invalid` } };
    case 'email': return { ...base, type: String, trim: true, lowercase: true, maxlength: 200 };
    case 'textarea': return { ...base, type: String, maxlength: 20000 };
    default: return { ...base, type: String, trim: true, maxlength: 500 };
  }
}

function buildSchema(def) {
  const shape = {};
  for (const f of def.fields) {
    if (f.type === 'items' || f.type === 'people') {
      const sub = {};
      for (const sf of f.itemFields) sub[sf.key] = fieldToPath(sf);
      shape[f.key] = [new mongoose.Schema(sub, { _id: false })];
    } else if (f.type === 'clauses') {
      shape[f.key] = [new mongoose.Schema({
        title: { type: String, trim: true, maxlength: 300 },
        body: { type: String, maxlength: 10000, required: true },
      }, { _id: false })];
    } else if (f.key === 'documentNumber') {
      shape.documentNumber = { type: String, required: true, unique: true, trim: true };
    } else {
      shape[f.key] = fieldToPath(f);
    }
  }
  shape.computed = { type: mongoose.Schema.Types.Mixed, default: {} };
  shape.template = { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentTemplate' };
  shape.createdBy = { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' };
  shape.updatedBy = { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' };
  const schema = new mongoose.Schema(shape, { timestamps: true });
  return schema;
}

const models = {};
for (const def of Object.values(docTypes)) {
  models[def.key] = mongoose.models[def.model] || mongoose.model(def.model, buildSchema(def));
}

module.exports = models;
