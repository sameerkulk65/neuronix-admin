import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '../api.js';
import { DocIcon, PageHeader, StatusBadge, fmtDate, fmtDateTime, inr } from '../components/ui.jsx';

export default function Dashboard() {
  const { types } = useOutletContext();
  const [range, setRange] = useState({ from: '', to: '' });
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [bill, setBill] = useState(null);
  useEffect(() => { api.get('/projects/summary').then(setBill).catch(() => {}); }, []);

  useEffect(() => {
    const q = new URLSearchParams(Object.entries(range).filter(([, v]) => v)).toString();
    api.get(`/dashboard${q ? `?${q}` : ''}`).then(setD).catch((e) => setErr(e.message));
  }, [range]);

  if (err) return <div className="text-red-600">{err}</div>;
  if (!d) return <div className="text-navy-700">Loading…</div>;
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const hit = d.monthly.find((m) => m._id.y === dt.getFullYear() && m._id.m === dt.getMonth() + 1);
    months.push({ label: dt.toLocaleString('en-IN', { month: 'short' }), count: hit?.count || 0 });
  }
  const max = Math.max(1, ...months.map((m) => m.count));

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live statistics from your document register">
        <input type="date" className="input !w-auto" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} title="From" />
        <input type="date" className="input !w-auto" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} title="To" />
        {(range.from || range.to) && <button className="btn-ghost" onClick={() => setRange({ from: '', to: '' })}>Clear</button>}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <div className="card border-l-4 border-l-gold-500 p-5"><div className="text-xs font-semibold uppercase tracking-wide text-navy-700">Total documents</div><div className="mt-2 font-serif text-3xl font-bold">{d.total}</div></div>
        {Object.values(types).map((t) => (
          <Link to={`/documents?category=${t.key}`} key={t.key} className="card p-5 transition hover:shadow-md">
            <div className="flex items-center justify-between text-navy-700"><span className="text-xs font-semibold uppercase tracking-wide">{t.plural}</span><DocIcon name={t.icon} size={18} className="text-gold-600" /></div>
            <div className="mt-2 font-serif text-3xl font-bold">{d.counts[t.key] || 0}</div>
          </Link>
        ))}
      </div>

      {bill && (
        <Link to="/projects" className="card mt-4 grid gap-4 p-5 transition hover:shadow-md sm:grid-cols-4">
          <div><div className="text-xs font-semibold uppercase tracking-wide text-navy-700">Project billing</div><div className="mt-2 text-sm text-navy-700">{bill.projects} active project{bill.projects === 1 ? '' : 's'}</div></div>
          <div><div className="text-xs text-navy-700">Total billed</div><div className="font-serif text-xl font-bold">{inr(bill.billed)}</div></div>
          <div><div className="text-xs text-navy-700">Received</div><div className="font-serif text-xl font-bold text-emerald-700">{inr(bill.received)}</div></div>
          <div><div className="text-xs text-navy-700">Outstanding</div><div className="font-serif text-xl font-bold text-red-600">{inr(bill.outstanding)}</div></div>
        </Link>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Documents created, last 6 months</h2>
          <div className="flex h-40 items-end gap-3">
            {months.map((m) => (
              <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs text-navy-700">{m.count}</span>
                <div className="w-full rounded-t bg-navy-800" style={{ height: `${(m.count / max) * 100}%`, minHeight: m.count ? 4 : 2, opacity: m.count ? 1 : 0.2 }} />
                <span className="text-xs text-navy-700/70">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="mb-4 font-semibold">Quick create</h2>
          <div className="space-y-2">
            {Object.values(types).map((t) => <Link key={t.key} to={`/create/${t.key}`} className="btn-ghost w-full justify-start"><Plus size={14} />{t.label}</Link>)}
          </div>
          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-navy-700">By status</h3>
          <div className="flex flex-wrap gap-2">{['Draft', 'Generated', 'Issued', 'Cancelled'].map((s) => <span key={s} className="flex items-center gap-1 text-sm"><StatusBadge status={s} />{d.byStatus[s] || 0}</span>)}</div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DocList title="Recent documents" rows={d.recent} types={types} date="createdAt" />
        <DocList title="Recently modified" rows={d.modified} types={types} date="updatedAt" />
      </div>
    </>
  );
}

function DocList({ title, rows, types, date }) {
  return (
    <div className="card">
      <div className="border-b border-navy-100 px-5 py-3 font-semibold">{title}</div>
      {rows.length === 0 && <div className="p-5 text-sm text-navy-700/70">Nothing here yet. Create your first document.</div>}
      <ul className="divide-y divide-navy-50">
        {rows.map((r) => (
          <li key={r._id}><Link to={`/documents/${r._id}/edit`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-navy-50">
            <div className="min-w-0"><div className="truncate text-sm font-medium">{r.title || r.documentNumber}</div><div className="text-xs text-navy-700/70">{types[r.category]?.label} · {r.documentNumber} · {fmtDateTime(r[date])}</div></div>
            <StatusBadge status={r.status} />
          </Link></li>
        ))}
      </ul>
    </div>
  );
}
