const router = require('express').Router();
const fs = require('fs');
const { DocumentTemplate, GeneratedDocument } = require('../models');
const { getType, ALL_KEYS } = require('../config/docTypes');
const engine = require('../services/templateEngine');
const storage = require('../services/storage');
const { buildContext } = require('../services/context');
const { sampleData } = require('../services/sample');
const { mem, saveTemplate } = require('../middleware/upload');
const { wrap } = require('../middleware/error');
const { audit } = require('../services/audit');

const bad = (message, status = 400) => Object.assign(new Error(message), { status });

/** Fields a placeholder can be mapped to for a category. */
function sources(def) {
  const out = def.fields.map((f) => ({ path: f.key, label: f.label, group: 'Form field' }));
  for (const k of ['name', 'address', 'phone', 'email', 'website', 'gstin', 'cin', 'signatoryName', 'signatoryDesignation', 'logo', 'signature', 'stamp'])
    out.push({ path: `company.${k}`, label: `Company ${k}`, group: 'Company' });
  const extra = { quotation: ['subtotal', 'taxable', 'gstAmount', 'cgst', 'sgst', 'igst', 'grandTotal', 'amountInWords', 'advanceAmount', 'balanceAmount'], internshipCertificate: ['durationText', 'displayName', 'qr', 'verifyUrl'], internshipLetter: ['durationText'], mou: ['scopeItems'], proposal: ['offerItems', 'sectionList'] };
  for (const k of extra[def.key] || []) out.push({ path: `computed.${k}`, label: k, group: 'Calculated' });
  out.push({ path: 'today', label: 'Today (formatted)', group: 'Calculated' });
  return out;
}

const view = (t, withSources) => {
  const o = t.toObject ? t.toObject({ flattenMaps: true }) : t;
  delete o.storedFile;
  return withSources ? { ...o, sources: sources(getType(o.category)) } : o;
};

async function inspect(engineName, buf) {
  const text = buf.toString('utf8');
  if (engineName === 'html') return { placeholders: engine.detectHtmlPlaceholders(text), orientation: engine.detectOrientation(text) };
  try { return { placeholders: engine.detectDocxPlaceholders(buf), orientation: 'portrait' }; } catch (e) {
    throw bad(`Could not read placeholders from that DOCX: ${e.message}`);
  }
}

async function setDefaultFlag(t) {
  await DocumentTemplate.updateMany({ category: t.category, _id: { $ne: t._id } }, { isDefault: false });
  t.isDefault = true;
}

router.get('/', wrap(async (req, res) => {
  const filter = ALL_KEYS.includes(req.query.category) ? { category: req.query.category } : {};
  const items = await DocumentTemplate.find(filter).sort({ category: 1, isDefault: -1, name: 1 });
  res.json(items.map((t) => view(t)));
}));

router.post('/', mem.single('file'), wrap(async (req, res) => {
  const { name, category, description } = req.body;
  if (!name || !String(name).trim()) throw bad('Template name is required');
  if (!ALL_KEYS.includes(category)) throw bad('Choose a document type');
  const saved = saveTemplate(req.file);
  let info;
  try { info = await inspect(saved.engine, saved.buffer); } catch (e) { storage.remove(storage.safePath('templates', saved.name)); throw e; }
  const t = await DocumentTemplate.create({
    name: String(name).trim(), description: description || '', category, engine: saved.engine, storedFile: saved.name,
    originalName: req.file.originalname, orientation: info.orientation, placeholders: info.placeholders, createdBy: req.user._id,
  });
  if (!(await DocumentTemplate.exists({ category, isDefault: true }))) { t.isDefault = true; await t.save(); }
  await audit(req, 'template.create', 'DocumentTemplate', t._id, `Uploaded template ${t.name}`);
  res.status(201).json(view(t, true));
}));

router.get('/:id', wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  res.json(view(t, true));
}));

router.put('/:id', wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  const { name, description, mapping, isDefault } = req.body;
  if (name !== undefined) { if (!String(name).trim()) throw bad('Template name is required'); t.name = String(name).trim(); }
  if (description !== undefined) t.description = String(description);
  if (mapping && typeof mapping === 'object') {
    const valid = new Set(sources(getType(t.category)).map((s) => s.path));
    const clean = {};
    for (const [ph, src] of Object.entries(mapping)) {
      if (!src) continue;
      if (!t.placeholders.includes(ph)) throw bad(`"${ph}" is not a placeholder in this template`);
      if (!valid.has(src)) throw bad(`"${src}" is not a valid source`);
      clean[ph] = src;
    }
    t.mapping = clean;
  }
  if (isDefault) await setDefaultFlag(t);
  await t.save();
  await audit(req, 'template.update', 'DocumentTemplate', t._id, `Updated template ${t.name}`);
  res.json(view(t, true));
}));

// Replace the file of an existing template; existing mapping entries that still apply are kept.
router.put('/:id/file', mem.single('file'), wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  if (t.isBuiltin) throw bad('Built-in templates cannot be replaced. Upload a new template instead.');
  const saved = saveTemplate(req.file);
  let info;
  try { info = await inspect(saved.engine, saved.buffer); } catch (e) { storage.remove(storage.safePath('templates', saved.name)); throw e; }
  if (t.storedFile) storage.remove(storage.safePath('templates', t.storedFile));
  const old = t.mapping instanceof Map ? Object.fromEntries(t.mapping) : t.mapping || {};
  t.mapping = Object.fromEntries(Object.entries(old).filter(([k]) => info.placeholders.includes(k)));
  Object.assign(t, { storedFile: saved.name, engine: saved.engine, originalName: req.file.originalname, orientation: info.orientation, placeholders: info.placeholders, version: t.version + 1 });
  await t.save();
  await audit(req, 'template.replace', 'DocumentTemplate', t._id, `Replaced file of ${t.name} (v${t.version})`);
  res.json(view(t, true));
}));

router.get('/:id/preview', wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  if (t.engine === 'docx') throw bad('Preview is not available for DOCX templates', 422);
  const def = getType(t.category);
  const ctx = await buildContext(def, { ...sampleData(def), computed: undefined });
  res.json({ html: engine.renderHtml(t, ctx, { preview: true }), orientation: t.orientation });
}));

router.get('/:id/source', wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  const file = engine.sourcePath(t);
  res.download(file, t.originalName || `${t.name}.${t.engine}`);
}));

router.delete('/:id', wrap(async (req, res) => {
  const t = await DocumentTemplate.findById(req.params.id);
  if (!t) throw bad('Template not found', 404);
  if (await GeneratedDocument.exists({ template: t._id })) throw bad('This template is used by existing documents and cannot be deleted. Upload a replacement version instead.', 409);
  if (t.storedFile) storage.remove(storage.safePath('templates', t.storedFile));
  await t.deleteOne();
  if (t.isDefault) { const next = await DocumentTemplate.findOne({ category: t.category }); if (next) { next.isDefault = true; await next.save(); } }
  await audit(req, 'template.delete', 'DocumentTemplate', t._id, `Deleted template ${t.name}`);
  res.json({ ok: true });
}));

module.exports = router;
