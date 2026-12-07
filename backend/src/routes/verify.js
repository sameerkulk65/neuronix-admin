const router = require('express').Router();
const { GeneratedDocument, docModels } = require('../models');
const { wrap } = require('../middleware/error');
const { formatDate } = require('../utils/format');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function find(id) {
  const reg = await GeneratedDocument.findOne({ category: 'internshipCertificate', verificationId: String(id).slice(0, 40) });
  if (!reg || reg.status === 'Cancelled' || !reg.version) return null;
  const doc = await docModels.internshipCertificate.findById(reg.refId).lean();
  return doc ? { reg, doc } : null;
}

router.get('/api/verify/:id', wrap(async (req, res) => {
  const r = await find(req.params.id);
  if (!r) return res.status(404).json({ valid: false });
  const { reg, doc } = r;
  res.json({ valid: true, certificateNo: doc.documentNumber, name: doc.studentName, college: doc.collegeName, programme: doc.domain, from: doc.startDate, to: doc.endDate, issued: doc.issueDate, status: reg.status });
}));

// Public landing page for the QR code. Only non-sensitive certificate facts are shown.
router.get('/verify/:id', wrap(async (req, res) => {
  const r = await find(req.params.id);
  const body = r
    ? `<h1 style="color:#15803d">&#10003; Certificate verified</h1><table>
       <tr><td>Certificate No.</td><td>${esc(r.doc.documentNumber)}</td></tr><tr><td>Issued to</td><td>${esc(r.doc.studentName)}</td></tr>
       <tr><td>College</td><td>${esc(r.doc.collegeName)}</td></tr><tr><td>Programme</td><td>${esc(r.doc.domain)}</td></tr>
       <tr><td>Period</td><td>${esc(formatDate(r.doc.startDate))} to ${esc(formatDate(r.doc.endDate))}</td></tr><tr><td>Issue date</td><td>${esc(formatDate(r.doc.issueDate))}</td></tr></table>`
    : '<h1 style="color:#b91c1c">Certificate not found</h1><p>No valid certificate matches this ID. It may be cancelled or mistyped.</p>';
  res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  res.type('html').send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Certificate verification</title>
  <style>body{font-family:Arial,sans-serif;background:#f3f6fa;margin:0;padding:24px}.c{max-width:520px;margin:6vh auto;background:#fff;border-top:5px solid #f47c20;border-radius:8px;padding:28px;box-shadow:0 4px 18px rgba(0,0,0,.08)}td{padding:7px 10px 7px 0;font-size:14px;vertical-align:top}td:first-child{color:#667;width:38%}h1{font-size:20px;margin-top:0}</style></head><body><div class="c">${body}</div></body></html>`);
}));

module.exports = router;
