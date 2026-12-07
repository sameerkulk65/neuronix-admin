import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { Search, Pencil, Download, RefreshCw, Trash2, FileText, Eye } from 'lucide-react';
import { api, download, openBlob } from '../api.js';
import { Confirm, PageHeader, Pager, StatusBadge, fmtDate, useToast, DocIcon } from '../components/ui.jsx';

const STATUSES = ['Draft', 'Generated', 'Issued', 'Cancelled'];

export default function Documents() {
  const { types } = useOutletContext();
  const nav = useNavigate();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ category: sp.get('category') || '', status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [del, setDel] = useState(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    const p = new URLSearchParams({ page, ...(q && { q }), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
    setLoading(true);
    api.get(`/documents?${p}`).then(setRes).catch((e) => toast(e.message, 'err')).finally(() => setLoading(false));
  }, [q, f, page]); // eslint-disable-line

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => setPage(1), [q, f]);

  const regenerate = async (d) => {
    setBusyId(d._id);
    try { await api.post(`/documents/${d._id}/generate`); toast(`${d.documentNumber} regenerated`); load(); } catch (e) { toast(e.message, 'err'); } finally { setBusyId(''); }
  };
  const setStatus = async (d, status) => {
    try { await api.patch(`/documents/${d._id}/status`, { status }); load(); } catch (e) { toast(e.message, 'err'); load(); }
  };
  const file = (d) => d.documentNumber.replace(/\//g, '-');

  return (
    <>
      <PageHeader title="Documents" subtitle={`${res.total} document${res.total === 1 ? '' : 's'} in the register`} />
      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-6">
        <div className="relative md:col-span-2"><Search size={16} className="absolute left-3 top-3 text-navy-200" /><input className="input pl-9" placeholder="Search name or document number" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input" value={f.category} onChange={(e) => { setF({ ...f, category: e.target.value }); setSp(e.target.value ? { category: e.target.value } : {}); }}><option value="">All types</option>{Object.values(types).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
        <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} title="Document date from" />
        <input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} title="Document date to" />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-navy-100 bg-navy-50"><tr><th className="th">Document</th><th className="th">Type</th><th className="th">Template</th><th className="th">Date</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-navy-50">
            {loading && <tr><td className="td text-navy-700" colSpan={6}>Loading…</td></tr>}
            {!loading && res.items.length === 0 && <tr><td className="td py-10 text-center text-navy-700/70" colSpan={6}><FileText className="mx-auto mb-2" />No documents match your filters.</td></tr>}
            {res.items.map((d) => (
              <tr key={d._id} className="hover:bg-navy-50/50">
                <td className="td"><div className="font-medium">{d.title || '—'}</div><div className="text-xs text-navy-700/70">{d.documentNumber}{d.version ? ` · v${d.version}` : ''}</div></td>
                <td className="td"><span className="inline-flex items-center gap-1.5"><DocIcon name={types[d.category]?.icon} size={14} className="text-gold-600" />{types[d.category]?.label}</span></td>
                <td className="td text-xs text-navy-700">{d.templateName}</td>
                <td className="td whitespace-nowrap">{fmtDate(d.documentDate)}</td>
                <td className="td"><select className="rounded-full border-0 bg-transparent text-xs font-semibold" value={d.status} onChange={(e) => setStatus(d, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select><div className="mt-0.5"><StatusBadge status={d.status} /></div></td>
                <td className="td"><div className="flex justify-end gap-1">
                  {d.pdfFile && <IconBtn title="View PDF" onClick={() => openBlob(`/documents/${d._id}/download?format=pdf&inline=1`)}><Eye size={15} /></IconBtn>}
                  {d.pdfFile && <IconBtn title="Download PDF" onClick={() => download(`/documents/${d._id}/download?format=pdf`, `${file(d)}.pdf`)}><Download size={15} /></IconBtn>}
                  {d.docxFile && <IconBtn title="Download DOCX" onClick={() => download(`/documents/${d._id}/download?format=docx`, `${file(d)}.docx`)}><span className="text-[10px] font-bold">DOC</span></IconBtn>}
                  <IconBtn title="Edit" onClick={() => nav(`/documents/${d._id}/edit`)}><Pencil size={15} /></IconBtn>
                  <IconBtn title="Regenerate" disabled={busyId === d._id} onClick={() => regenerate(d)}><RefreshCw size={15} className={busyId === d._id ? 'animate-spin' : ''} /></IconBtn>
                  <IconBtn title="Delete" danger onClick={() => setDel(d)}><Trash2 size={15} /></IconBtn>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager page={page} pages={res.pages} onPage={setPage} />
      </div>

      {del && <Confirm title="Delete document" message={`Permanently delete ${del.documentNumber} (${del.title || 'untitled'}) and its generated files? This cannot be undone.`} onClose={() => setDel(null)}
        onConfirm={async () => { try { await api.del(`/documents/${del._id}`); toast('Document deleted'); setDel(null); load(); } catch (e) { toast(e.message, 'err'); } }} />}
    </>
  );
}

const IconBtn = ({ children, danger, ...p }) => <button {...p} className={`grid h-8 min-w-8 place-items-center rounded-lg border border-navy-100 px-1.5 hover:bg-navy-50 disabled:opacity-50 ${danger ? 'text-red-600 hover:bg-red-50' : 'text-navy-800'}`}>{children}</button>;
