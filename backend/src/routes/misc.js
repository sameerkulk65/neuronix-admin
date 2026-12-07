const router = require('express').Router();
const { docTypes, ALL_KEYS } = require('../config/docTypes');
const { GeneratedDocument, AuditLog } = require('../models');
const { wrap } = require('../middleware/error');
const { addDaysISO, todayISO } = require('../utils/format');

router.get('/doc-types', (req, res) => {
  const out = {};
  for (const [k, d] of Object.entries(docTypes)) {
    out[k] = { ...d, fields: d.fields.map((f) => {
      let def = f.default;
      if (def === 'today') def = todayISO();
      else if (typeof def === 'string' && /^\+\d+d$/.test(def)) def = addDaysISO(todayISO(), parseInt(def, 10));
      return { ...f, default: def };
    }) };
  }
  res.json(out);
});

router.get('/dashboard', wrap(async (req, res) => {
  const { from, to } = req.query;
  const match = {};
  if (from || to) { match.documentDate = {}; if (from) match.documentDate.$gte = String(from); if (to) match.documentDate.$lte = String(to); }
  const byCat = await GeneratedDocument.aggregate([{ $match: match }, { $group: { _id: '$category', count: { $sum: 1 }, generated: { $sum: { $cond: [{ $gt: ['$version', 0] }, 1, 0] } } } }]);
  const byStatus = await GeneratedDocument.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  // monthly counts for the last 6 months, by creation date
  const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1); since.setHours(0, 0, 0, 0);
  const monthly = await GeneratedDocument.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(ALL_KEYS.map((k) => [k, 0]));
  let total = 0;
  for (const r of byCat) { counts[r._id] = r.count; total += r.count; }
  const recent = await GeneratedDocument.find(match).sort({ createdAt: -1 }).limit(6).lean();
  const modified = await GeneratedDocument.find(match).sort({ updatedAt: -1 }).limit(6).lean();
  res.json({ counts, total, byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])), monthly, recent, modified });
}));

router.get('/audit', wrap(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 25;
  const [items, total] = await Promise.all([
    AuditLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

module.exports = router;
