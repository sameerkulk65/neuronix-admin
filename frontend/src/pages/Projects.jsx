import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { api } from '../api.js';
import { Modal, PageHeader, PayBadge, ProgressBar, fmtDate, inr, useToast } from '../components/ui.jsx';

export const PROJECT_STATUSES = ['Active', 'Completed', 'On hold', 'Cancelled'];

export function ProjectForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [v, setV] = useState({ name: '', clientName: '', contactPerson: '', phone: '', email: '', quotationNumber: '', totalAmount: '', advanceAmount: '', startDate: '', dueDate: '', status: 'Active', description: '', notes: '', ...initial });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const field = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      {props.area ? <textarea rows={2} className={`input ${errs[k] ? 'input-err' : ''}`} value={v[k] ?? ''} onChange={set(k)} /> : <input type={props.type || 'text'} step={props.type === 'number' ? '0.01' : undefined} min={props.type === 'number' ? '0' : undefined} className={`input ${errs[k] ? 'input-err' : ''}`} value={v[k] ?? ''} onChange={set(k)} />}
      {errs[k] && <p className="mt-1 text-xs text-red-600">{errs[k]}</p>}
    </div>
  );
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    try {
      const body = { ...v, totalAmount: v.totalAmount, advanceAmount: v.advanceAmount === '' ? 0 : v.advanceAmount };
      const saved = initial?._id ? await api.put(`/projects/${initial._id}`, body) : await api.post('/projects', body);
      toast('Project saved'); onSaved(saved);
    } catch (er) { setErrs(er.fields || {}); toast(er.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?._id ? 'Edit project' : 'New project'} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {field('name', 'Project name *')}{field('clientName', 'Client *')}
        {field('contactPerson', 'Contact person')}{field('phone', 'Phone')}
        {field('email', 'Email')}{field('quotationNumber', 'Quotation number (optional)')}
        {field('totalAmount', 'Total project amount (₹) *', { type: 'number' })}{field('advanceAmount', 'Agreed advance (₹)', { type: 'number' })}
        {field('startDate', 'Start date', { type: 'date' })}{field('dueDate', 'Final payment due date', { type: 'date' })}
        <div><label className="label">Status</label><select className="input" value={v.status} onChange={set('status')}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div />
        {field('description', 'Description', { area: true, wide: true })}{field('notes', 'Internal notes', { area: true, wide: true })}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save project'}</button></div>
      </form>
    </Modal>
  );
}

export default function Projects() {
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ status: '', paymentStatus: '' });
  const [res, setRes] = useState({ items: [] });
  const [sum, setSum] = useState(null);
  const [show, setShow] = useState(false);

  const load = useCallback(() => {
    const p = new URLSearchParams({ ...(q && { q }), ...Object.fromEntries(Object.entries(f).filter(([, x]) => x)) });
    api.get(`/projects?${p}`).then(setRes).catch((e) => toast(e.message, 'err'));
    api.get('/projects/summary').then(setSum).catch(() => {});
  }, [q, f]); // eslint-disable-line
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const card = (label, value, cls = '') => <div className="card p-5"><div className="text-xs font-semibold uppercase tracking-wide text-navy-700">{label}</div><div className={`mt-2 font-serif text-2xl font-bold ${cls}`}>{value}</div></div>;
  return (
    <>
      <PageHeader title="Projects & billing" subtitle="Project value, advance and instalments received, and the balance still to collect">
        <button className="btn-gold" onClick={() => setShow(true)}><Plus size={16} />New project</button>
      </PageHeader>
      {sum && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {card('Total billed', inr(sum.billed))}{card('Received', inr(sum.received), 'text-emerald-700')}{card('Outstanding', inr(sum.outstanding), 'text-red-600')}{card('Overdue projects', sum.overdue, sum.overdue ? 'text-red-600' : '')}
        </div>
      )}
      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2"><Search size={16} className="absolute left-3 top-3 text-navy-200" /><input className="input pl-9" placeholder="Search project, client or quotation" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All project statuses</option>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="input" value={f.paymentStatus} onChange={(e) => setF({ ...f, paymentStatus: e.target.value })}><option value="">All payment states</option><option>Unpaid</option><option>Partially paid</option><option>Paid</option></select>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full"><thead className="border-b border-navy-100 bg-navy-50"><tr><th className="th">Project</th><th className="th">Total</th><th className="th">Received</th><th className="th">Balance</th><th className="th w-40">Progress</th><th className="th">Payment</th><th className="th">Due</th></tr></thead>
          <tbody className="divide-y divide-navy-50">
            {res.items.length === 0 && <tr><td className="td text-navy-700/70" colSpan={7}>No projects yet. Click “New project” to add one.</td></tr>}
            {res.items.map((p) => (
              <tr key={p._id} className="cursor-pointer hover:bg-navy-50/60" onClick={() => nav(`/projects/${p._id}`)}>
                <td className="td"><div className="font-semibold text-navy-900">{p.name}</div><div className="text-xs text-navy-700/70">{p.clientName}{p.status !== 'Active' && ` · ${p.status}`}</div></td>
                <td className="td whitespace-nowrap">{inr(p.totalAmount)}</td>
                <td className="td whitespace-nowrap text-emerald-700">{inr(p.paid)}</td>
                <td className="td whitespace-nowrap font-semibold text-red-600">{inr(p.balance)}</td>
                <td className="td"><ProgressBar pct={p.percentPaid} /><div className="mt-1 text-xs text-navy-700/70">{p.percentPaid}%</div></td>
                <td className="td"><PayBadge status={p.paymentStatus} /></td>
                <td className={`td whitespace-nowrap ${p.overdue ? 'font-semibold text-red-600' : ''}`}>{fmtDate(p.dueDate)}{p.overdue && ' (overdue)'}</td>
              </tr>
            ))}
          </tbody></table>
      </div>
      {show && <ProjectForm onClose={() => setShow(false)} onSaved={(p) => nav(`/projects/${p._id}`)} />}
    </>
  );
}
