const router = require('express').Router();
const { Project } = require('../models');
const { wrap } = require('../middleware/error');
const { audit } = require('../services/audit');
const { round2, money, todayISO, DATE_RE } = require('../utils/format');

const bad = (message, fields) => Object.assign(new Error(message), { status: 400, fields });
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Money figures are always derived from the payment list, never stored. */
function view(p) {
  const o = p.toObject ? p.toObject() : p;
  const paid = round2((o.payments || []).reduce((s, x) => s + x.amount, 0));
  const advancePaid = round2((o.payments || []).filter((x) => x.type === 'Advance').reduce((s, x) => s + x.amount, 0));
  const balance = round2(o.totalAmount - paid);
  const paymentStatus = paid <= 0 ? 'Unpaid' : balance <= 0 ? 'Paid' : 'Partially paid';
  const advanceRemaining = Math.max(0, round2((o.advanceAmount || 0) - paid));
  const overdue = o.status === 'Active' && balance > 0 && o.dueDate && o.dueDate < todayISO();
  return {
    ...o,
    payments: [...(o.payments || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    paid, balance, advancePaid, advanceRemaining, paymentStatus, overdue: !!overdue,
    percentPaid: o.totalAmount > 0 ? Math.min(100, Math.round((paid / o.totalAmount) * 100)) : 0,
  };
}

function clean(body, partial) {
  const out = {};
  const errs = {};
  const str = (k, max, required) => {
    if (body[k] === undefined && partial) return;
    const v = String(body[k] ?? '').trim().slice(0, max);
    if (required && !v) errs[k] = 'Required';
    out[k] = v;
  };
  str('name', 200, true); str('clientName', 200, true); str('contactPerson', 200); str('phone', 40);
  str('email', 200); str('description', 5000); str('quotationNumber', 80); str('notes', 5000);
  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) errs.email = 'Email is not valid';
  for (const k of ['startDate', 'dueDate']) {
    if (body[k] === undefined && partial) continue;
    const v = String(body[k] ?? '').trim();
    if (v && !DATE_RE.test(v)) errs[k] = 'Use YYYY-MM-DD';
    out[k] = v;
  }
  for (const k of ['totalAmount', 'advanceAmount']) {
    if (body[k] === undefined && partial) continue;
    const n = Number(body[k] === '' || body[k] == null ? (k === 'advanceAmount' ? 0 : NaN) : body[k]);
    if (!Number.isFinite(n) || n < 0 || (k === 'totalAmount' && n <= 0)) errs[k] = k === 'totalAmount' ? 'Enter an amount above 0' : 'Enter 0 or more';
    else out[k] = round2(n);
  }
  if (body.status !== undefined) {
    if (!['Active', 'Completed', 'On hold', 'Cancelled'].includes(body.status)) errs.status = 'Invalid status';
    else out.status = body.status;
  }
  if (!errs.totalAmount && !errs.advanceAmount && out.totalAmount !== undefined && out.advanceAmount > out.totalAmount) errs.advanceAmount = 'Advance cannot exceed the project total';
  if (Object.keys(errs).length) throw bad('Please correct the highlighted fields', errs);
  return out;
}

router.get('/summary', wrap(async (req, res) => {
  const all = (await Project.find({ status: { $ne: 'Cancelled' } }).lean()).map(view);
  const sum = (k) => round2(all.reduce((s, p) => s + p[k], 0));
  res.json({
    projects: all.length, billed: sum('totalAmount'), received: sum('paid'), outstanding: sum('balance'),
    overdue: all.filter((p) => p.overdue).length, unpaid: all.filter((p) => p.paymentStatus === 'Unpaid').length,
  });
}));

router.get('/', wrap(async (req, res) => {
  const { q, status, paymentStatus } = req.query;
  const filter = {};
  if (status) filter.status = String(status);
  if (q) { const r = new RegExp(esc(q), 'i'); filter.$or = [{ name: r }, { clientName: r }, { quotationNumber: r }]; }
  let items = (await Project.find(filter).sort({ createdAt: -1 }).lean()).map(view);
  if (paymentStatus) items = items.filter((p) => p.paymentStatus === paymentStatus);
  items.forEach((p) => { p.paymentCount = p.payments.length; delete p.payments; });
  res.json({ items, total: items.length });
}));

router.post('/', wrap(async (req, res) => {
  const data = clean(req.body, false);
  const p = await Project.create({ ...data, createdBy: req.user?._id });
  await audit(req, 'project.create', 'Project', p._id, `Created project "${p.name}" for ${p.clientName} (${money(p.totalAmount)})`);
  res.status(201).json(view(p));
}));

const load = async (id) => {
  const p = await Project.findById(id);
  if (!p) throw Object.assign(new Error('Project not found'), { status: 404 });
  return p;
};

router.get('/:id', wrap(async (req, res) => res.json(view(await load(req.params.id)))));

router.put('/:id', wrap(async (req, res) => {
  const p = await load(req.params.id);
  const data = clean({ ...p.toObject(), ...req.body }, false);
  const paid = round2(p.payments.reduce((s, x) => s + x.amount, 0));
  if (data.totalAmount < paid) throw bad('The total cannot be less than the amount already received', { totalAmount: `Already received ${money(paid)}` });
  Object.assign(p, data);
  await p.save();
  await audit(req, 'project.update', 'Project', p._id, `Updated project "${p.name}"`);
  res.json(view(p));
}));

router.delete('/:id', wrap(async (req, res) => {
  const p = await load(req.params.id);
  await p.deleteOne();
  await audit(req, 'project.delete', 'Project', p._id, `Deleted project "${p.name}" with ${p.payments.length} payment(s)`);
  res.json({ ok: true });
}));

router.post('/:id/payments', wrap(async (req, res) => {
  const p = await load(req.params.id);
  if (p.status === 'Cancelled') throw bad('This project is cancelled');
  const b = req.body || {};
  const errs = {};
  const amount = round2(Number(b.amount));
  const balance = round2(p.totalAmount - p.payments.reduce((s, x) => s + x.amount, 0));
  if (!Number.isFinite(amount) || amount <= 0) errs.amount = 'Enter an amount above 0';
  else if (amount > balance) errs.amount = `Cannot exceed the remaining balance of ${money(balance)}`;
  const date = String(b.date || todayISO());
  if (!DATE_RE.test(date)) errs.date = 'Use YYYY-MM-DD';
  const type = b.type || (p.payments.length === 0 ? 'Advance' : 'Installment');
  if (!['Advance', 'Installment', 'Final', 'Other'].includes(type)) errs.type = 'Invalid type';
  const mode = b.mode || 'UPI';
  if (!['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'].includes(mode)) errs.mode = 'Invalid mode';
  if (Object.keys(errs).length) throw bad('Please correct the highlighted fields', errs);
  p.payments.push({ amount, date, type, mode, reference: String(b.reference || '').slice(0, 120), note: String(b.note || '').slice(0, 500), recordedBy: req.user?.email });
  await p.save();
  await audit(req, 'payment.add', 'Project', p._id, `${type} of ${money(amount)} received for "${p.name}" (${mode})`);
  res.status(201).json(view(p));
}));

router.delete('/:id/payments/:pid', wrap(async (req, res) => {
  const p = await load(req.params.id);
  const pay = p.payments.id(req.params.pid);
  if (!pay) throw Object.assign(new Error('Payment not found'), { status: 404 });
  const amt = pay.amount;
  pay.deleteOne();
  await p.save();
  await audit(req, 'payment.delete', 'Project', p._id, `Removed payment of ${money(amt)} from "${p.name}"`);
  res.json(view(p));
}));

module.exports = router;
