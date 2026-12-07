import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Eye, Pencil, FileCheck2, Download, Plus, Trash2, ArrowLeft, Loader2 } from 'lucide-react';
import { api, download, openBlob } from '../api.js';
import { PageHeader, PagePreview, useToast, StatusBadge } from '../components/ui.jsx';

const emptyRow = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.default ?? '']));

function initialData(def) {
  const d = {};
  for (const f of def.fields) {
    if (f.type === 'items') d[f.key] = [emptyRow(f.itemFields)];
    else if (f.type === 'people') d[f.key] = [];
    else if (f.type === 'clauses') d[f.key] = (f.default || []).map((c) => ({ ...c }));
    else if (f.type === 'bool') d[f.key] = !!f.default;
    else d[f.key] = f.default ?? '';
  }
  return d;
}

export default function DocumentForm() {
  const { category: routeCat, id } = useParams();
  const { types } = useOutletContext();
  const nav = useNavigate();
  const toast = useToast();
  const [cat, setCat] = useState(routeCat);
  const [data, setData] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState('form'); // form | preview | done
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [reg, setReg] = useState(null);

  const def = types[cat];

  // load existing document when editing
  useEffect(() => {
    if (!id || !Object.keys(types).length) return;
    api.get(`/documents/${id}`).then(({ reg: r, doc }) => {
      setCat(r.category); setReg(r); setTemplateId(r.template?._id || '');
      const d = { ...doc }; ['_id', '__v', 'createdAt', 'updatedAt', 'computed', 'template', 'createdBy', 'updatedBy'].forEach((k) => delete d[k]);
      setData(d);
    }).catch((e) => { toast(e.message, 'err'); nav('/documents'); });
  }, [id, types]); // eslint-disable-line

  // fresh form when creating
  useEffect(() => {
    if (id || !def) return;
    setCat(routeCat); setData(initialData(def)); setStep('form'); setErrors({}); setReg(null); setPreview(null);
  }, [routeCat, def, id]);

  useEffect(() => {
    if (!cat) return;
    api.get(`/templates?category=${cat}`).then((t) => { setTemplates(t); if (!id) setTemplateId((t.find((x) => x.isDefault) || t[0])?._id || ''); }).catch(() => {});
  }, [cat, id]);

  const sections = useMemo(() => {
    if (!def) return [];
    const map = new Map();
    for (const f of def.fields) { if (!map.has(f.section)) map.set(f.section, []); map.get(f.section).push(f); }
    return [...map.entries()];
  }, [def]);

  if (!def || !data) return <div className="text-navy-700">Loading…</div>;
  const set = (k, v) => { setData((d) => ({ ...d, [k]: v })); if (errors[k]) setErrors((e) => { const n = { ...e }; delete n[k]; return n; }); };

  const handleErr = (e) => {
    setErrors(e.fields || {});
    toast(e.message, 'err');
    setStep('form');
    if (e.fields) setTimeout(() => document.querySelector('[data-err="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  const doPreview = async () => {
    setBusy('preview'); setErrors({});
    try {
      const r = await api.post('/documents/preview', { category: cat, data, templateId });
      if (Object.keys(r.errors || {}).length) { setErrors(r.errors); toast('Please complete the highlighted fields before generating', 'err'); }
      setPreview(r); setStep('preview');
    } catch (e) { toast(e.message, 'err'); } finally { setBusy(''); }
  };

  const doGenerate = async () => {
    setBusy('generate');
    try {
      const out = id
        ? await api.put(`/documents/${id}`, { data, templateId, generate: true })
        : await api.post('/documents', { category: cat, data, templateId, generate: true });
      setReg(out); setStep('done'); toast(`${out.documentNumber} generated`);
    } catch (e) { handleErr(e); } finally { setBusy(''); }
  };

  const saveDraft = async () => {
    setBusy('save');
    try {
      const out = id ? await api.put(`/documents/${id}`, { data, templateId }) : await api.post('/documents', { category: cat, data, templateId });
      toast('Draft saved'); nav(`/documents/${out._id}/edit`, { replace: true });
    } catch (e) { handleErr(e); } finally { setBusy(''); }
  };

  const docxTpl = templates.find((t) => t._id === templateId)?.engine === 'docx';

  if (step === 'done') {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-8 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700"><FileCheck2 size={28} /></div>
          <h2 className="font-serif text-2xl font-bold">Document generated</h2>
          <p className="mt-1 text-navy-700">{def.label} <b>{reg.documentNumber}</b> was saved to your document register.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {reg.pdfFile && <button className="btn-primary" onClick={() => download(`/documents/${reg._id}/download?format=pdf`, `${reg.documentNumber.replace(/\//g, '-')}.pdf`)}><Download size={16} />Download PDF</button>}
            {reg.docxFile && <button className="btn-ghost" onClick={() => download(`/documents/${reg._id}/download?format=docx`, `${reg.documentNumber.replace(/\//g, '-')}.docx`)}><Download size={16} />Download DOCX</button>}
            {reg.pdfFile && <button className="btn-ghost" onClick={() => openBlob(`/documents/${reg._id}/download?format=pdf&inline=1`)}><Eye size={16} />Open PDF</button>}
          </div>
          <div className="mt-6 flex justify-center gap-4 text-sm">
            <button className="text-navy-700 underline" onClick={() => nav(`/documents/${reg._id}/edit`)}>Edit this document</button>
            <button className="text-navy-700 underline" onClick={() => nav('/documents')}>Go to document history</button>
            <button className="text-navy-700 underline" onClick={() => nav(`/create/${cat}`)}>Create another</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={id ? `Edit ${def.label}` : `Create ${def.label}`} subtitle={id ? `${reg?.documentNumber || ''}` : 'Select a template, fill in the details, preview and generate'}>
        {reg && <StatusBadge status={reg.status} />}
      </PageHeader>

      <Stepper step={step} />

      {step === 'preview' && preview && (
        <div className="mb-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <button className="btn-ghost" onClick={() => setStep('form')}><Pencil size={16} />Back to edit</button>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={saveDraft} disabled={!!busy}>Save as draft</button>
              <button className="btn-gold" onClick={doGenerate} disabled={!!busy}>{busy === 'generate' ? <Loader2 className="animate-spin" size={16} /> : <FileCheck2 size={16} />}Generate document</button>
            </div>
          </div>
          {Object.keys(errors).length > 0 && <div className="mb-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">Some required fields are incomplete: {Object.keys(errors).join(', ')}. Go back to edit to complete them.</div>}
          <PagePreview html={preview.html} landscape={preview.orientation === 'landscape'} />
        </div>
      )}

      {step === 'form' && (
        <div className="space-y-5">
          <div className="card p-5">
            <label className="label">Template</label>
            {templates.length === 0 ? <p className="text-sm text-red-600">No template is configured for this document type. Add one under Templates.</p> : (
              <select className="input max-w-md" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {templates.map((t) => <option key={t._id} value={t._id}>{t.name}{t.isDefault ? ' (default)' : ''} · {t.engine.toUpperCase()}</option>)}
              </select>
            )}
            {docxTpl && <p className="mt-2 text-xs text-amber-700">DOCX templates cannot be previewed. Generate the document to download it.</p>}
          </div>

          {sections.map(([name, fields]) => (
            <div key={name} className="card p-5">
              <h2 className="mb-4 border-b border-navy-100 pb-2 font-serif text-lg font-semibold">{name}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {fields.map((f) => <Field key={f.key} f={f} value={data[f.key]} error={errors[f.key]} errors={errors} onChange={(v) => set(f.key, v)} />)}
              </div>
            </div>
          ))}

          <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t border-navy-100 bg-white/95 px-4 py-3 backdrop-blur lg:-mx-8 lg:px-8">
            <button className="btn-ghost" onClick={() => nav(-1)}><ArrowLeft size={16} />Cancel</button>
            <button className="btn-ghost" onClick={saveDraft} disabled={!!busy}>Save as draft</button>
            {docxTpl
              ? <button className="btn-gold" onClick={doGenerate} disabled={!!busy}>{busy === 'generate' ? <Loader2 className="animate-spin" size={16} /> : <FileCheck2 size={16} />}Generate</button>
              : <button className="btn-primary" onClick={doPreview} disabled={!!busy || !templateId}>{busy === 'preview' ? <Loader2 className="animate-spin" size={16} /> : <Eye size={16} />}Preview</button>}
          </div>
        </div>
      )}
    </>
  );
}

function Stepper({ step }) {
  const steps = [['form', '1. Details'], ['preview', '2. Preview'], ['done', '3. Generate']];
  return (
    <div className="mb-5 flex gap-2 text-xs font-semibold">
      {steps.map(([k, l]) => <span key={k} className={`rounded-full px-3 py-1 ${step === k ? 'bg-navy-900 text-white' : 'bg-white text-navy-700 border border-navy-100'}`}>{l}</span>)}
    </div>
  );
}

function Field({ f, value, error, errors, onChange }) {
  const wide = ['textarea', 'items', 'clauses', 'people'].includes(f.type);
  const cls = `input ${error ? 'input-err' : ''}`;
  let control;
  switch (f.type) {
    case 'textarea': control = <textarea className={cls} rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'select': control = <select className={cls} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>; break;
    case 'bool': control = <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />Yes</label>; break;
    case 'items': case 'people': control = <RowsEditor f={f} rows={value || []} onChange={onChange} errors={errors} />; break;
    case 'clauses': control = <ClausesEditor rows={value || []} onChange={onChange} />; break;
    default: control = <input className={cls} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'} step={f.type === 'number' ? 'any' : undefined} value={value ?? ''} onChange={(e) => onChange(f.type === 'number' ? e.target.value : e.target.value)} />;
  }
  return (
    <div className={wide ? 'md:col-span-2' : ''} data-err={error ? '1' : undefined}>
      <label className="label">{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
      {control}
      {error && <p className="mt-1 text-xs text-red-600">{typeof error === 'string' ? error : 'Check this field'}</p>}
      {f.help && !error && <p className="mt-1 text-xs text-navy-700/60">{f.help}</p>}
    </div>
  );
}

function RowsEditor({ f, rows, onChange, errors }) {
  const upd = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="rounded-lg border border-navy-100 bg-navy-50/50 p-3">
          <div className="grid gap-3 md:grid-cols-6">
            {f.itemFields.map((sf) => {
              const err = errors[`${f.key}[${i}].${sf.key}`] || errors[`${f.key}.${i}.${sf.key}`];
              return (
                <div key={sf.key} className={sf.type === 'textarea' || sf.key === 'description' || sf.key === 'name' ? 'md:col-span-3' : 'md:col-span-1'}>
                  <label className="label">{sf.label}</label>
                  {sf.type === 'textarea' ? <textarea rows={2} className={`input ${err ? 'input-err' : ''}`} value={r[sf.key] ?? ''} onChange={(e) => upd(i, sf.key, e.target.value)} />
                    : <input className={`input ${err ? 'input-err' : ''}`} type={sf.type === 'number' ? 'number' : 'text'} step="any" value={r[sf.key] ?? ''} onChange={(e) => upd(i, sf.key, e.target.value)} />}
                  {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
                </div>
              );
            })}
          </div>
          <button className="mt-2 text-xs text-red-600 hover:underline" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={12} className="mr-1 inline" />Remove</button>
        </div>
      ))}
      <button className="btn-ghost btn-sm" onClick={() => onChange([...rows, emptyRow(f.itemFields)])}><Plus size={14} />Add {f.type === 'items' ? 'line item' : 'person'}</button>
    </div>
  );
}

function ClausesEditor({ rows, onChange }) {
  const upd = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="rounded-lg border border-navy-100 bg-navy-50/50 p-3">
          <div className="mb-2 flex items-center gap-2"><span className="text-xs font-bold text-gold-600">{i + 1}</span><input className="input" placeholder="Clause title" value={r.title || ''} onChange={(e) => upd(i, 'title', e.target.value)} /></div>
          <textarea className="input" rows={3} placeholder="Clause text" value={r.body || ''} onChange={(e) => upd(i, 'body', e.target.value)} />
          <button className="mt-1 text-xs text-red-600 hover:underline" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={12} className="mr-1 inline" />Remove clause</button>
        </div>
      ))}
      <button className="btn-ghost btn-sm" onClick={() => onChange([...rows, { title: '', body: '' }])}><Plus size={14} />Add clause</button>
    </div>
  );
}
