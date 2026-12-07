const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { docModels, GeneratedDocument, DocumentTemplate } = require('../models');
const { getType } = require('../config/docTypes');
const numbering = require('./numbering');
const storage = require('./storage');
const engine = require('./templateEngine');
const pdf = require('./pdf');
const { buildContext, getCompany } = require('./context');
const { sanitize, validate, isBlank } = require('../utils/validate');
const { durationBetween, todayISO } = require('../utils/format');
const { compute } = require('./calc');

const httpError = (status, message, fields) => Object.assign(new Error(message), { status, fields });

function typeOrThrow(category) {
  const def = getType(category);
  if (!def) throw httpError(404, `Unknown document type "${category}"`);
  return def;
}

/** Fill blanks from company settings and derive simple values. Never overrides user input. */
async function autofill(def, data) {
  const company = await getCompany();
  const out = { ...data };
  for (const f of def.fields) {
    if (f.fromCompany && isBlank(out[f.key])) out[f.key] = company[f.fromCompany] || '';
  }
  if (def.fields.some((f) => f.key === 'duration') && isBlank(out.duration)) {
    out.duration = durationBetween(out.startDate, out.endDate);
  }
  return { data: out, company };
}

async function pickTemplate(category, templateId) {
  let tpl = null;
  if (templateId) tpl = await DocumentTemplate.findById(templateId);
  if (tpl && tpl.category !== category) throw httpError(400, 'Template belongs to a different document type');
  if (!tpl) tpl = (await DocumentTemplate.findOne({ category, isDefault: true })) || (await DocumentTemplate.findOne({ category }));
  if (!tpl) throw httpError(400, 'No template is configured for this document type');
  return tpl;
}

/** Render a document (without saving) to HTML for the live preview. */
async function preview(category, input, templateId) {
  const def = typeOrThrow(category);
  const clean = sanitize(def, input);
  const filled = await autofill(def, clean);
  const errors = validate(def, filled.data);
  const tpl = await pickTemplate(category, templateId);
  if (tpl.engine === 'docx') throw httpError(422, 'Preview is not available for DOCX templates. Generate the document to download it.');

  const data = { ...filled.data };
  if (isBlank(data.documentNumber)) data.documentNumber = await numbering.peek(def, data[def.dateField]);
  if (def.key === 'internshipCertificate' && isBlank(data.verificationId)) data.verificationId = 'NT-PREVIEW-0000-0000';
  const ctx = await buildContext(def, data, { company: filled.company });
  return { html: engine.renderHtml(tpl, ctx, { preview: true }), orientation: tpl.orientation, errors, template: tpl._id };
}

const newVerificationId = () => `NT-${crypto.randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g).join('-')}`;

async function register(def, doc, { userId, tpl }) {
  return GeneratedDocument.create({
    category: def.key, refId: doc._id, documentNumber: doc.documentNumber,
    title: doc[def.titleField] || '', documentDate: doc[def.dateField] || '',
    template: tpl._id, templateName: tpl.name, status: 'Draft', createdBy: userId,
    verificationId: doc.verificationId || undefined,
  });
}

async function create(category, input, { userId, templateId }) {
  const def = typeOrThrow(category);
  const clean = sanitize(def, input);
  const { data } = await autofill(def, clean);
  const errors = validate(def, data);
  if (Object.keys(errors).length) throw httpError(422, 'Please correct the highlighted fields', errors);
  const tpl = await pickTemplate(category, templateId);

  if (isBlank(data.documentNumber)) data.documentNumber = await numbering.next(def, data[def.dateField]);
  else await numbering.observe(def, data.documentNumber);
  if (def.key === 'internshipCertificate' && isBlank(data.verificationId)) data.verificationId = newVerificationId();

  const Model = docModels[category];
  let doc;
  try {
    doc = await Model.create({ ...data, computed: compute(category, data), template: tpl._id, createdBy: userId, updatedBy: userId });
  } catch (e) {
    if (e.code === 11000) throw httpError(409, 'That document number already exists', { documentNumber: 'Already in use' });
    if (e.name === 'ValidationError') throw httpError(422, e.message);
    throw e;
  }
  const reg = await register(def, doc, { userId, tpl });
  return { doc, reg };
}

async function update(regId, input, { userId, templateId }) {
  const reg = await GeneratedDocument.findById(regId);
  if (!reg) throw httpError(404, 'Document not found');
  const def = typeOrThrow(reg.category);
  const Model = docModels[reg.category];
  const doc = await Model.findById(reg.refId);
  if (!doc) throw httpError(404, 'Document data not found');

  const clean = sanitize(def, input);
  const { data } = await autofill(def, clean);
  if (isBlank(data.documentNumber)) data.documentNumber = doc.documentNumber; // number is stable once issued
  if (def.key === 'internshipCertificate' && isBlank(data.verificationId)) data.verificationId = doc.verificationId;
  const errors = validate(def, data);
  if (Object.keys(errors).length) throw httpError(422, 'Please correct the highlighted fields', errors);

  if (templateId && String(templateId) !== String(reg.template)) {
    const tpl = await pickTemplate(reg.category, templateId);
    doc.template = tpl._id; reg.template = tpl._id; reg.templateName = tpl.name;
  }
  if (data.documentNumber !== doc.documentNumber) await numbering.observe(def, data.documentNumber);
  doc.set({ ...data, computed: compute(reg.category, data), updatedBy: userId });
  try { await doc.save(); } catch (e) {
    if (e.code === 11000) throw httpError(409, 'That document number already exists', { documentNumber: 'Already in use' });
    throw e;
  }
  Object.assign(reg, {
    documentNumber: doc.documentNumber, title: doc[def.titleField] || '', documentDate: doc[def.dateField] || '',
    verificationId: doc.verificationId || undefined,
  });
  await reg.save();
  return { doc, reg };
}

const fileBase = (reg) => storage.slug(reg.documentNumber);

/** Render with the document's template and write the PDF (+ DOCX) to storage. */
async function generate(regId, { userId } = {}) {
  const reg = await GeneratedDocument.findById(regId);
  if (!reg) throw httpError(404, 'Document not found');
  const def = typeOrThrow(reg.category);
  const doc = await docModels[reg.category].findById(reg.refId);
  const tpl = await pickTemplate(reg.category, reg.template);
  const ctx = await buildContext(def, doc.toObject({ flattenMaps: true }));
  const version = reg.version + 1;
  const dir = path.join(storage.dirs.generated, reg.category);
  fs.mkdirSync(dir, { recursive: true });
  const base = `${fileBase(reg)}_v${version}`;
  let pdfBuf = null;
  let docxBuf = null;

  if (tpl.engine === 'html') {
    const html = engine.renderHtml(tpl, ctx);
    pdfBuf = await pdf.htmlToPdf(html);
    try { docxBuf = await pdf.htmlToDocxBuffer(html, tpl.orientation); } catch (e) {
      console.warn('[docx] conversion skipped:', e.message);
    }
  } else {
    docxBuf = engine.renderDocx(tpl, ctx);
    try { pdfBuf = await pdf.docxToPdf(docxBuf); } catch { /* DOCX-only unless LibreOffice is configured */ }
  }

  // remove previous version's files
  for (const old of [reg.pdfFile, reg.docxFile]) if (old) storage.remove(path.join(storage.dirs.generated, old));
  reg.pdfFile = ''; reg.docxFile = '';
  if (pdfBuf) { reg.pdfFile = `${reg.category}/${base}.pdf`; fs.writeFileSync(path.join(dir, `${base}.pdf`), pdfBuf); }
  if (docxBuf) { reg.docxFile = `${reg.category}/${base}.docx`; fs.writeFileSync(path.join(dir, `${base}.docx`), docxBuf); }
  reg.fileSize = pdfBuf ? pdfBuf.length : docxBuf.length;
  reg.version = version;
  reg.generatedAt = new Date();
  reg.template = tpl._id; reg.templateName = tpl.name;
  if (reg.status === 'Draft') reg.status = 'Generated';
  await reg.save();
  require('./backup').mirrorGenerated(reg).catch((e) => console.warn('[backup] mirror failed:', e.message));
  return reg;
}

function removeFiles(reg) {
  for (const f of [reg.pdfFile, reg.docxFile]) if (f) storage.remove(path.join(storage.dirs.generated, f));
}

async function remove(regId) {
  const reg = await GeneratedDocument.findById(regId);
  if (!reg) throw httpError(404, 'Document not found');
  removeFiles(reg);
  await docModels[reg.category].deleteOne({ _id: reg.refId });
  await reg.deleteOne();
  return reg;
}

async function load(regId) {
  const reg = await GeneratedDocument.findById(regId).populate('template', 'name engine orientation');
  if (!reg) throw httpError(404, 'Document not found');
  const doc = await docModels[reg.category].findById(reg.refId).lean();
  return { reg, doc };
}

module.exports = { preview, create, update, generate, remove, load, pickTemplate, autofill, httpError, typeOrThrow, todayISO };
