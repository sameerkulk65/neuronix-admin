const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { GeneratedDocument, docModels } = require('../models');
const { docTypes, ALL_KEYS } = require('../config/docTypes');
const svc = require('../services/documentService');
const storage = require('../services/storage');
const { wrap } = require('../middleware/error');
const { audit } = require('../services/audit');

const STATUSES = ['Draft', 'Generated', 'Issued', 'Cancelled'];
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', wrap(async (req, res) => {
  const { q, category, status, from, to } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 15));
  const filter = {};
  if (ALL_KEYS.includes(category)) filter.category = category;
  if (STATUSES.includes(status)) filter.status = status;
  if (q) { const r = new RegExp(esc(String(q).slice(0, 80)), 'i'); filter.$or = [{ title: r }, { documentNumber: r }]; }
  if (from || to) { filter.documentDate = {}; if (from) filter.documentDate.$gte = String(from); if (to) filter.documentDate.$lte = String(to); }
  const sort = req.query.sort === 'modified' ? { updatedAt: -1 } : { createdAt: -1 };
  const [items, total] = await Promise.all([
    GeneratedDocument.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    GeneratedDocument.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

router.post('/preview', wrap(async (req, res) => {
  const { category, data, templateId } = req.body;
  res.json(await svc.preview(category, data || {}, templateId));
}));

router.post('/', wrap(async (req, res) => {
  const { category, data, templateId, generate } = req.body;
  const { reg } = await svc.create(category, data || {}, { userId: req.user._id, templateId });
  await audit(req, 'document.create', category, reg._id, `Created ${reg.documentNumber}`);
  let out = reg;
  if (generate) { out = await svc.generate(reg._id, { userId: req.user._id }); await audit(req, 'document.generate', category, reg._id, `Generated ${reg.documentNumber}`); }
  res.status(201).json(out);
}));

router.get('/:id', wrap(async (req, res) => {
  const { reg, doc } = await svc.load(req.params.id);
  res.json({ reg, doc });
}));

router.put('/:id', wrap(async (req, res) => {
  const { reg } = await svc.update(req.params.id, req.body.data || {}, { userId: req.user._id, templateId: req.body.templateId });
  await audit(req, 'document.update', reg.category, reg._id, `Edited ${reg.documentNumber}`);
  let out = reg;
  if (req.body.generate) { out = await svc.generate(reg._id, { userId: req.user._id }); await audit(req, 'document.generate', reg.category, reg._id, `Regenerated ${reg.documentNumber}`); }
  res.json(out);
}));

router.post('/:id/generate', wrap(async (req, res) => {
  const reg = await svc.generate(req.params.id, { userId: req.user._id });
  await audit(req, 'document.generate', reg.category, reg._id, `Generated ${reg.documentNumber} (v${reg.version})`);
  res.json(reg);
}));

router.patch('/:id/status', wrap(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const reg = await GeneratedDocument.findById(req.params.id);
  if (!reg) return res.status(404).json({ message: 'Document not found' });
  if (['Generated', 'Issued'].includes(status) && !reg.version) return res.status(400).json({ message: 'Generate the document before marking it ' + status });
  reg.status = status;
  await reg.save();
  await audit(req, 'document.status', reg.category, reg._id, `${reg.documentNumber} marked ${status}`);
  res.json(reg);
}));

router.get('/:id/download', wrap(async (req, res) => {
  const reg = await GeneratedDocument.findById(req.params.id);
  if (!reg) return res.status(404).json({ message: 'Document not found' });
  const format = req.query.format === 'docx' ? 'docx' : 'pdf';
  const rel = format === 'docx' ? reg.docxFile : reg.pdfFile;
  if (!rel) return res.status(404).json({ message: `No ${format.toUpperCase()} available. Generate the document first.` });
  const file = storage.safePath('generated', rel);
  if (!fs.existsSync(file)) return res.status(404).json({ message: 'File missing on disk. Regenerate the document.' });
  const type = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${storage.slug(reg.documentNumber)}.${format}"`);
  res.sendFile(file);
}));

router.delete('/:id', wrap(async (req, res) => {
  const reg = await svc.remove(req.params.id);
  await audit(req, 'document.delete', reg.category, reg._id, `Deleted ${reg.documentNumber}`);
  res.json({ ok: true });
}));

module.exports = router;
