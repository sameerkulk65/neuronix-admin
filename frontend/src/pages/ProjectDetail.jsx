import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Confirm, Modal, PageHeader, PayBadge, ProgressBar, fmtDate, inr, useToast } from '../components/ui.jsx';
import { ProjectForm } from './Projects.jsx';

const TYPES = ['Advance', 'Installment', 'Final', 'Other'];
const MODES = ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'];
const today = () => new Date().toISOString().slice(0, 10);

function PaymentForm({ project, onSaved, onClose }) {
  const toast = useToast();
  const first = project.payments.length === 0;
  const suggest = first && project.advanceAmount > 0 ? project.advanceAmount : project.balance;
  const [v, setV] = useState({ amount: suggest || '', date: today(), type: first ? 'Advance' : project.balance === suggest ? 'Final' : 'Installment', mode: 'UPI', reference: '', note: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    try { const p = await api.post(`/projects/${project._id}/payments`, v); toast('Payment recorded'); onSaved(p); } catch (er) { setErrs(er.fields || {}); toast(er.message, 'err'); } finally { setBusy(false); }
  };
  const err = (k) => errs[k] && <p className="mt-1 text-xs text-red-600">{errs[k]}</p>;
  return (
    <Modal title="Record a payment" onClose={onClose}>
      <p className="mb-4 text-sm text-navy-700">Remaining balance: <b className="text-red-600">{inr(project.balance)}</b></p>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">Amount received (₹) *</label><input type="number" step="0.01" min="0" className={`input ${errs.amount ? 'input-err' : ''}`} value={v.amount} onChange={set('amount')} autoFocus />{err('amount')}</div>
        <div><label className="label">Date received *</label><input type="date" className={`input ${errs.date ? 'input-err' : ''}`} value={v.date} onChange={set('date')} />{err('date')}</div>
        <div><label className="label">Type</label><select className="input" value={v.type} onChange={set('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="label">Mode</label><select className="input" value={v.mode} onChange={set('mode')}>{MODES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label">Reference (UTR / cheque no.)</label><input className="input" value={v.reference} onChange={set('reference')} /></div>
        <div className="sm:col-span-2"><label className="label">Note</label><input className="input" value={v.note} onChange={set('note')} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Record payment'}</button></div>
      </form>
    </Modal>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [modal, setModal] = useState('');
  const [delPay, setDelPay] = useState(null);
  const load = useCallback(() => api.get(`/projects/${id}`).then(setP).catch((e) => toast(e.message, 'err')), [id]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  if (!p) return <div className="text-navy-700">Loading…</div>;

  const stat = (label, value, cls = '') => <div className="card p-5"><div className="text-xs font-semibold uppercase tracking-wide text-navy-700">{label}</div><div className={`mt-2 font-serif text-2xl font-bold ${cls}`}>{value}</div></div>;
  return (
    <>
      <Link to="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-navy-700 hover:text-navy-900"><ArrowLeft size={14} />All projects</Link>
      <PageHeader title={p.name} subtitle={`${p.clientName}${p.quotationNumber ? ` · Quotation ${p.quotationNumber}` : ''} · ${p.status}`}>
        <button className="btn-ghost" onClick={() => setModal('edit')}><Pencil size={14} />Edit</button>
        <button className="btn-danger" onClick={() => setModal('delete')}><Trash2 size={14} />Delete</button>
        {p.status !== 'Cancelled' && p.balance > 0 && <button className="btn-gold" onClick={() => setModal('pay')}><Plus size={16} />Record payment</button>}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stat('Project total', inr(p.totalAmount))}
        {stat('Received', inr(p.paid), 'text-emerald-700')}
        {stat('Remaining', inr(p.balance), p.balance > 0 ? 'text-red-600' : 'text-emerald-700')}
        {stat('Advance', p.advanceAmount > 0 ? `${inr(Math.min(p.paid, p.advanceAmount))} / ${inr(p.advanceAmount)}` : 'None agreed')}
      </div>
      <div className="card mt-4 p-5">
        <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Payment progress</span><span className="flex items-center gap-2"><PayBadge status={p.paymentStatus} /><span className="text-sm text-navy-700">{p.percentPaid}%</span></span></div>
        <ProgressBar pct={p.percentPaid} />
        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm text-navy-700">
          {p.advanceAmount > 0 && <span>Advance still to receive: <b>{inr(p.advanceRemaining)}</b></span>}
          {p.startDate && <span>Start: <b>{fmtDate(p.startDate)}</b></span>}
          {p.dueDate && <span>Final payment due: <b className={p.overdue ? 'text-red-600' : ''}>{fmtDate(p.dueDate)}{p.overdue && ' (overdue)'}</b></span>}
          {p.phone && <span>Phone: <b>{p.phone}</b></span>}{p.email && <span>Email: <b>{p.email}</b></span>}
        </div>
        {p.description && <p className="mt-3 text-sm">{p.description}</p>}
        {p.notes && <p className="mt-2 rounded bg-navy-50 p-2 text-xs text-navy-700">{p.notes}</p>}
      </div>

      <div className="card mt-4 overflow-x-auto">
        <div className="border-b border-navy-100 px-5 py-3 font-semibold">Payments received</div>
        <table className="w-full"><thead className="bg-navy-50"><tr><th className="th">Date</th><th className="th">Type</th><th className="th">Mode</th><th className="th">Reference</th><th className="th">Note</th><th className="th text-right">Amount</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-navy-50">
            {p.payments.length === 0 && <tr><td className="td text-navy-700/70" colSpan={7}>No payments recorded yet.</td></tr>}
            {p.payments.map((x) => (
              <tr key={x._id}><td className="td whitespace-nowrap">{fmtDate(x.date)}</td><td className="td">{x.type}</td><td className="td">{x.mode}</td><td className="td">{x.reference}</td><td className="td">{x.note}</td>
                <td className="td whitespace-nowrap text-right font-semibold text-emerald-700">{inr(x.amount)}</td>
                <td className="td text-right"><button className="rounded p-1 text-red-600 hover:bg-red-50" title="Remove payment" onClick={() => setDelPay(x)}><Trash2 size={15} /></button></td></tr>
            ))}
          </tbody>
          {p.payments.length > 0 && <tfoot className="border-t border-navy-100 bg-navy-50 font-semibold"><tr><td className="td" colSpan={5}>Total received</td><td className="td text-right">{inr(p.paid)}</td><td /></tr><tr><td className="td" colSpan={5}>Balance remaining</td><td className="td text-right text-red-600">{inr(p.balance)}</td><td /></tr></tfoot>}
        </table>
      </div>

      {modal === 'pay' && <PaymentForm project={p} onClose={() => setModal('')} onSaved={(x) => { setP(x); setModal(''); }} />}
      {modal === 'edit' && <ProjectForm initial={p} onClose={() => setModal('')} onSaved={(x) => { setP(x); setModal(''); }} />}
      {modal === 'delete' && <Confirm title="Delete project" message={`Delete “${p.name}” and its ${p.payments.length} payment record(s)? This cannot be undone.`} onClose={() => setModal('')} onConfirm={async () => { await api.del(`/projects/${p._id}`); toast('Project deleted'); nav('/projects'); }} />}
      {delPay && <Confirm title="Remove payment" message={`Remove the payment of ${inr(delPay.amount)} on ${fmtDate(delPay.date)}? The balance will increase.`} confirmText="Remove" onClose={() => setDelPay(null)} onConfirm={async () => { setP(await api.del(`/projects/${p._id}/payments/${delPay._id}`)); setDelPay(null); toast('Payment removed'); }} />}
    </>
  );
}
