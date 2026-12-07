import { useEffect, useRef, useState } from 'react';
import { Upload, Trash2, Save, HardDriveDownload } from 'lucide-react';
import { api } from '../api.js';
import { PageHeader, useToast, fmtDateTime } from '../components/ui.jsx';

const TEXT = [
  ['Company', [['name', 'Company name'], ['tagline', 'Tagline'], ['address', 'Address', 'area'], ['phone', 'Contact number'], ['email', 'Email'], ['website', 'Website'], ['gstin', 'GSTIN'], ['cin', 'CIN (if applicable)']]],
  ['Authorized signatory', [['signatoryName', 'Signatory name'], ['signatoryDesignation', 'Signatory designation']]],
  ['Bank details (shown on quotations)', [['bankAccountName', 'Account name'], ['bankName', 'Bank & branch'], ['bankAccountNo', 'Account number'], ['bankIfsc', 'IFSC'], ['upi', 'UPI ID']]],
];
const ASSETS = [['logo', 'Company logo'], ['signature', 'Signature image'], ['stamp', 'Company stamp / seal'], ['watermark', 'Watermark']];

export default function Settings() {
  const toast = useToast();
  const [c, setC] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/company').then(setC); }, []);
  if (!c) return <div className="text-navy-700">Loading…</div>;

  const save = async () => {
    setBusy(true);
    try { setC(await api.put('/company', c)); toast('Company settings saved'); } catch (e) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const upload = async (kind, file) => {
    const fd = new FormData(); fd.append('file', file);
    try { setC(await api.upload('POST', `/company/assets/${kind}`, fd)); toast('Image updated'); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (kind) => { try { setC(await api.del(`/company/assets/${kind}`)); toast('Image removed'); } catch (e) { toast(e.message, 'err'); } };

  return (
    <>
      <PageHeader title="Company settings" subtitle="These details populate every document template automatically">
        <button className="btn-gold" onClick={save} disabled={busy}><Save size={16} />Save changes</button>
      </PageHeader>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {TEXT.map(([title, fields]) => (
            <div key={title} className="card p-5">
              <h2 className="mb-4 border-b border-navy-100 pb-2 font-serif text-lg font-semibold">{title}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {fields.map(([k, label, kind]) => (
                  <div key={k} className={kind === 'area' ? 'md:col-span-2' : ''}>
                    <label className="label">{label}</label>
                    {kind === 'area' ? <textarea className="input" rows={2} value={c[k] || ''} onChange={(e) => setC({ ...c, [k]: e.target.value })} /> : <input className="input" value={c[k] || ''} onChange={(e) => setC({ ...c, [k]: e.target.value })} />}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Backup />
          <Password />
        </div>
        <div className="card h-fit p-5">
          <h2 className="mb-4 border-b border-navy-100 pb-2 font-serif text-lg font-semibold">Branding images</h2>
          <div className="space-y-5">
            {ASSETS.map(([k, label]) => <AssetBox key={k} label={label} src={c.images[k]} custom={c.custom[k]} onUpload={(f) => upload(k, f)} onRemove={() => remove(k)} />)}
          </div>
          <p className="mt-4 text-xs text-navy-700/60">PNG, JPG or WEBP up to 8 MB. Transparent PNGs work best for signature and stamp.</p>
        </div>
      </div>
    </>
  );
}

function AssetBox({ label, src, custom, onUpload, onRemove }) {
  const ref = useRef();
  return (
    <div>
      <div className="label">{label}</div>
      <div className="grid h-28 place-items-center rounded-lg border border-dashed border-navy-200 bg-[repeating-conic-gradient(#f1f4f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
        {src ? <img src={src} alt={label} className="max-h-24 max-w-full object-contain" /> : <span className="text-xs text-navy-700/60">None</span>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { if (e.target.files[0]) onUpload(e.target.files[0]); e.target.value = ''; }} />
        <button className="btn-ghost btn-sm" onClick={() => ref.current.click()}><Upload size={14} />{custom ? 'Replace' : 'Upload'}</button>
        {custom && <button className="btn-ghost btn-sm text-red-600" onClick={onRemove}><Trash2 size={14} />Remove</button>}
        {!custom && src && <span className="text-xs text-navy-700/60">Default</span>}
      </div>
    </div>
  );
}

function Password() {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/change-password', f); toast('Password changed'); setF({ currentPassword: '', newPassword: '' }); } catch (err) { toast(err.message, 'err'); }
  };
  return (
    <form onSubmit={submit} className="card p-5">
      <h2 className="mb-4 border-b border-navy-100 pb-2 font-serif text-lg font-semibold">Change password</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label className="label">Current password</label><input className="input" type="password" required value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></div>
        <div><label className="label">New password (min 10 characters)</label><input className="input" type="password" required minLength={10} value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></div>
      </div>
      <button className="btn-primary mt-4">Update password</button>
    </form>
  );
}

function Backup() {
  const toast = useToast();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/backup').then(setS).catch(() => {}); }, []);
  const run = async () => {
    setBusy(true);
    try { setS(await api.post('/backup')); toast('Backup completed'); } catch (e) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  if (!s) return null;
  return (
    <div className="card p-5">
      <h2 className="mb-4 border-b border-navy-100 pb-2 font-serif text-lg font-semibold">Backup</h2>
      <p className="text-sm text-navy-700">{s.enabled ? 'Automatic backup is on: after every generated document and once a day.' : 'Automatic backup is turned off (BACKUP_ENABLED=false).'}</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline font-semibold">Folder: </dt><dd className="inline break-all"><code>{s.dir}</code></dd></div>
        <div><dt className="inline font-semibold">Last backup: </dt><dd className="inline">{s.lastRun ? fmtDateTime(s.lastRun) : 'Not yet since the server started'}</dd></div>
        {s.lastError && <div className="text-red-600">Last error: {s.lastError}</div>}
      </dl>
      <button className="btn-primary mt-4" onClick={run} disabled={busy}><HardDriveDownload size={16} />{busy ? 'Backing up…' : 'Back up now'}</button>
    </div>
  );
}
