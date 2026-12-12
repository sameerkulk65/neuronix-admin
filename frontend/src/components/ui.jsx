import { createContext, useCallback, useContext, useState } from 'react';
import { X, CheckCircle2, AlertCircle, FileText, Mail, Award, Briefcase, Handshake, ScrollText } from 'lucide-react';

const Icons = { FileText, Mail, Award, Briefcase, Handshake, ScrollText };

export const DocIcon = ({ name, ...p }) => { const I = Icons[name] || Icons.FileText; return <I {...p} />; };

const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, kind = 'ok') => {
    const id = Math.random();
    setItems((s) => [...s, { id, message, kind }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed right-4 top-4 z-[100] space-y-2">
        {items.map((t) => (
          <div key={t.id} className={`flex max-w-sm items-start gap-2 rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.kind === 'ok' ? 'bg-emerald-600' : 'bg-red-600'}`}>
            {t.kind === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}<span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`card max-h-[90vh] w-full overflow-auto ${wide ? 'max-w-5xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-navy-100 px-5 py-3">
          <h3 className="font-semibold text-navy-900">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-navy-50"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ title, message, confirmText = 'Delete', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm text-navy-700">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-danger" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{confirmText}</button>
      </div>
    </Modal>
  );
}

const STATUS = { Draft: 'bg-slate-100 text-slate-700', Generated: 'bg-blue-100 text-blue-800', Issued: 'bg-emerald-100 text-emerald-800', Cancelled: 'bg-red-100 text-red-700' };
export const StatusBadge = ({ status }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[status] || ''}`}>{status}</span>;

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-serif text-2xl font-bold text-navy-900">{title}</h1>{subtitle && <p className="mt-1 text-sm text-navy-700/80">{subtitle}</p>}<div className="mt-2 h-0.5 w-12 bg-gold-500" /></div>
    <div className="flex gap-2">{children}</div>
  </div>
);

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-navy-100 px-4 py-3 text-sm">
      <span className="text-navy-700">Page {page} of {pages}</span>
      <div className="flex gap-2"><button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button></div>
    </div>
  );
}

/** Renders server-produced HTML inside a sandboxed, script-less iframe, scaled to fit. */
export function PagePreview({ html, landscape }) {
  return (
    <iframe title="preview" sandbox="" srcDoc={html} className="w-full rounded-lg border border-navy-100 bg-gray-200" style={{ height: landscape ? '70vh' : '80vh' }} />
  );
}

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PAY = { Unpaid: 'bg-red-100 text-red-700', 'Partially paid': 'bg-amber-100 text-amber-800', Paid: 'bg-emerald-100 text-emerald-800' };
export const PayBadge = ({ status }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${PAY[status] || ''}`}>{status}</span>;
export const ProgressBar = ({ pct }) => <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-gold-500" style={{ width: `${pct}%` }} /></div>;
