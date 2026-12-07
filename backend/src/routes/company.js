const router = require('express').Router();
const fs = require('fs');
const { mem, saveImage } = require('../middleware/upload');
const { wrap } = require('../middleware/error');
const { getCompany, companyContext } = require('../services/context');
const storage = require('../services/storage');
const { audit } = require('../services/audit');

const TEXT = ['name', 'tagline', 'address', 'phone', 'email', 'website', 'gstin', 'cin', 'signatoryName', 'signatoryDesignation', 'bankAccountName', 'bankName', 'bankAccountNo', 'bankIfsc', 'upi'];
const ASSETS = ['logo', 'signature', 'stamp', 'watermark'];

const view = (c) => {
  const o = c.toObject();
  const ctx = companyContext(c);
  return { ...Object.fromEntries(TEXT.map((k) => [k, o[k]])), images: Object.fromEntries(ASSETS.map((k) => [k, ctx[k]])), custom: Object.fromEntries(ASSETS.map((k) => [k, !!o[k]])) };
};

router.get('/', wrap(async (req, res) => res.json(view(await getCompany()))));

router.put('/', wrap(async (req, res) => {
  const c = await getCompany();
  for (const k of TEXT) if (typeof req.body[k] === 'string') c[k] = req.body[k].slice(0, 500);
  if (!c.name.trim()) return res.status(400).json({ message: 'Company name is required' });
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return res.status(400).json({ message: 'Email is not valid' });
  await c.save();
  await audit(req, 'company.update', 'CompanySettings', c._id, 'Updated company settings');
  res.json(view(c));
}));

router.post('/assets/:kind', mem.single('file'), wrap(async (req, res) => {
  const { kind } = req.params;
  if (!ASSETS.includes(kind)) return res.status(400).json({ message: 'Unknown asset' });
  const name = saveImage(req.file);
  const c = await getCompany();
  if (c[kind]) storage.remove(storage.safePath('assets', c[kind]));
  c[kind] = name;
  await c.save();
  await audit(req, 'company.asset', 'CompanySettings', c._id, `Replaced ${kind}`);
  res.json(view(c));
}));

router.delete('/assets/:kind', wrap(async (req, res) => {
  const { kind } = req.params;
  if (!ASSETS.includes(kind)) return res.status(400).json({ message: 'Unknown asset' });
  const c = await getCompany();
  if (c[kind]) storage.remove(storage.safePath('assets', c[kind]));
  c[kind] = '';
  await c.save();
  await audit(req, 'company.asset', 'CompanySettings', c._id, `Removed ${kind}`);
  res.json(view(c));
}));

module.exports = router;
