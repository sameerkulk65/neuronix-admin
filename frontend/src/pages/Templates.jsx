import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Upload, Eye, Star, Trash2, Settings2, RefreshCw, FileCode2, FileText, Download } from 'lucide-react';
import { api, download } from '../api.js';
import { Confirm, Modal, PageHeader, PagePreview, useToast, DocIcon, fmtDate } from '../components/ui.jsx';

export default function Templates() {
  const { types } = useOutletContext();
  const toast = useToast();
  const [list, setList] = useState([]);
  const [upload, setUpload] = useState(false);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState(null);
  const [del, setDel] = useState(null);
  const replaceRef = useRef();
  const [replaceFor, setReplaceFor] = useState(null);

  const load = () => api.get('/templates').then(setList).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []); // eslint-disable-line

  const showPreview = async (t) => {
    try { const r = await api.get(`/templates/${t._id}/preview`); setPreview({ t, ...r }); } catch (e) { toast(e.message, 'err'); }
  };
  const makeDefault = async (t) => { try { await api.put(`/templates/${t._id}`, { isDefault: true }); load(); } catch (e) { toast(e.message, 'err'); } };
  const doReplace = async (file) => {
    const fd = new FormData(); fd.append('file', file);
    try { await api.upload('PUT', `/templates/${replaceFor._id}/file`, fd); toast('Template file replaced'); load(); } catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <PageHeader title="Templates" subtitle="Reference layouts used to generate documents">
        <button className="btn-gold" onClick={() => setUpload(true)}><Upload size={16} />Upload template</button>
      </PageHeader>
      <input ref={replaceRef} hidden type="file" accept=".html,.htm,.docx" onChange={(e) => { if (e.target.files[0]) doReplace(e.target.files[0]); e.target.value = ''; }} />

      <div className="mb-6 rounded-lg border border-gold-300 bg-gold-300/10 p-4 text-sm text-navy-800">
        <b>How templates work.</b> Upload an <b>.html</b> file (full preview and PDF + DOCX output) or a <b>.docx</b> file (DOCX output; PDF if LibreOffice is configured).
        Mark dynamic parts with placeholders such as <code>{'{{studentName}}'}</code>. After uploading, open <b>Map fields</b> to connect each placeholder to a form field or company detail.
      </div>

      {Object.values(types).map((ty) => {
        const rows = list.filter((t) => t.category === ty.key);
        return (
          <div key={ty.key} className="card mb-5">
            <div className="flex items-center gap-2 border-b border-navy-100 px-5 py-3 font-semibold"><DocIcon name={ty.icon} size={18} className="text-gold-600" />{ty.label} templates</div>
            {rows.length === 0 && <div className="p-5 text-sm text-red-600">No template yet. Upload one so {ty.plural.toLowerCase()} can be generated.</div>}
            <ul className="divide-y divide-navy-50">
              {rows.map((t) => (
                <li key={t._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {t.engine === 'docx' ? <FileText className="text-blue-600" /> : <FileCode2 className="text-emerald-600" />}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{t.name} {t.isDefault && <span className="ml-1 rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-bold text-navy-950">DEFAULT</span>} {t.isBuiltin && <span className="ml-1 rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-bold text-navy-700">BUILT-IN</span>}</div>
                      <div className="text-xs text-navy-700/70">{t.engine.toUpperCase()} · v{t.version} · {t.placeholders.length} placeholders · updated {fmtDate(t.updatedAt)}{t.description ? ` · ${t.description}` : ''}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.engine === 'html' && <button className="btn-ghost btn-sm" onClick={() => showPreview(t)}><Eye size={14} />Preview</button>}
                    <button className="btn-ghost btn-sm" onClick={() => api.get(`/templates/${t._id}`).then(setMapping)}><Settings2 size={14} />Map fields</button>
                    {!t.isDefault && <button className="btn-ghost btn-sm" onClick={() => makeDefault(t)}><Star size={14} />Make default</button>}
                    <button className="btn-ghost btn-sm" onClick={() => download(`/templates/${t._id}/source`, t.originalName || `${t.name}.${t.engine}`)}><Download size={14} />Source</button>
                    {!t.isBuiltin && <button className="btn-ghost btn-sm" onClick={() => { setReplaceFor(t); replaceRef.current.click(); }}><RefreshCw size={14} />Replace file</button>}
                    <button className="btn-ghost btn-sm text-red-600" onClick={() => setDel(t)}><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {upload && <UploadModal types={types} onClose={() => setUpload(false)} onDone={(t) => { setUpload(false); load(); setMapping(t); }} />}
      {preview && <Modal wide title={`Preview: ${preview.t.name} (sample data)`} onClose={() => setPreview(null)}><PagePreview html={preview.html} /></Modal>}
      {mapping && <MappingModal t={mapping} onClose={() => setMapping(null)} onSaved={() => { setMapping(null); load(); }} />}
      {del && <Confirm title="Delete template" message={`Delete "${del.name}"? Templates used by existing documents cannot be deleted.`} onClose={() => setDel(null)}
        onConfirm={async () => { try { await api.del(`/templates/${del._id}`); toast('Template deleted'); setDel(null); load(); } catch (e) { toast(e.message, 'err'); setDel(null); } }} />}
    </>
  );
}

function UploadModal({ types, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', category: Object.keys(types)[0], description: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); if (!file) return toast('Choose a file', 'err');
    const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); fd.append('file', file);
    setBusy(true);
    try { const t = await api.upload('POST', '/templates', fd); toast('Template uploaded'); onDone(t); } catch (err) { toast(err.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title="Upload template" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Template name</label><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label">Document type</label><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.values(types).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></div>
        <div><label className="label">Description (optional)</label><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div><label className="label">Template file (.html or .docx)</label><input type="file" accept=".html,.htm,.docx" className="input" onChange={(e) => setFile(e.target.files[0])} /></div>
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button></div>
      </form>
    </Modal>
  );
}

function MappingModal({ t, onClose, onSaved }) {
  const toast = useToast();
  const [m, setM] = useState(t.mapping || {});
  const [name, setName] = useState(t.name);
  const [busy, setBusy] = useState(false);
  const groups = {};
  for (const s of t.sources) (groups[s.group] ||= []).push(s);
  const auto = new Set(t.sources.map((s) => s.path));
  const save = async () => {
    setBusy(true);
    try { await api.put(`/templates/${t._id}`, { name, mapping: m }); toast('Template saved'); onSaved(); } catch (e) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal wide title="Template field mapping" onClose={onClose}>
      <div className="mb-4 max-w-md"><label className="label">Template name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <p className="mb-3 text-sm text-navy-700">Placeholders found in the file. Those whose name already matches a form field are filled automatically; use the dropdown to override or map any other placeholder.</p>
      {t.placeholders.length === 0 && <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">No placeholders were found. Add markers like <code>{'{{studentName}}'}</code> to your file and use “Replace file”.</p>}
      <div className="max-h-[50vh] overflow-auto rounded-lg border border-navy-100">
        <table className="w-full"><thead className="sticky top-0 bg-navy-50"><tr><th className="th">Placeholder</th><th className="th">Filled from</th></tr></thead>
          <tbody className="divide-y divide-navy-50">
            {t.placeholders.map((ph) => {
              const loop = ph.includes('[]');
              const direct = auto.has(ph) || ph.startsWith('company.') || ph.startsWith('computed.');
              return (
                <tr key={ph}><td className="td"><code className="text-xs">{`{{${ph.replace('[]', '')}}}`}</code></td>
                  <td className="td">{loop ? <span className="text-xs text-navy-700/70">Repeating row field (filled from the matching item field)</span> : (
                    <select className="input !py-1.5" value={m[ph] || ''} onChange={(e) => setM({ ...m, [ph]: e.target.value })}>
                      <option value="">{direct ? 'Automatic (same name)' : '— Not mapped (left blank) —'}</option>
                      {Object.entries(groups).map(([g, items]) => <optgroup key={g} label={g}>{items.map((s) => <option key={s.path} value={s.path}>{s.label} ({s.path})</option>)}</optgroup>)}
                    </select>)}</td></tr>
              );
            })}
          </tbody></table>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Close</button><button className="btn-primary" onClick={save} disabled={busy}>Save mapping</button></div>
    </Modal>
  );
}
