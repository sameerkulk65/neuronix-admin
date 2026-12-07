const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const storage = require('./storage');
const { formatDate, formatDateShort, money } = require('../utils/format');

const hbs = Handlebars.create();
const BUILTIN_DIR = path.join(__dirname, '../templates/builtin');
const PARTIAL_DIR = path.join(__dirname, '../templates/partials');

// ---------- helpers available to every HTML template ----------
hbs.registerHelper({
  fdate: (v) => formatDate(v),
  sdate: (v) => formatDateShort(v),
  money: (v) => money(v),
  money0: (v) => money(v, 0),
  upper: (v) => String(v ?? '').toUpperCase(),
  lower: (v) => String(v ?? '').toLowerCase(),
  inc: (v) => Number(v) + 1,
  subtract100: (v) => Math.round((100 - (Number(v) || 0)) * 100) / 100,
  eq: (a, b) => a === b,
  ne: (a, b) => a !== b,
  or: (...a) => a.slice(0, -1).some(Boolean),
  and: (...a) => a.slice(0, -1).every(Boolean),
  nl2br: (v) => new hbs.SafeString(hbs.escapeExpression(v ?? '').replace(/\r?\n/g, '<br>')),
  lines: (v) => String(v ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
  default: (v, d) => (v === undefined || v === null || v === '' ? d : v),
});

for (const f of fs.existsSync(PARTIAL_DIR) ? fs.readdirSync(PARTIAL_DIR) : []) {
  hbs.registerPartial(path.basename(f, '.html'), fs.readFileSync(path.join(PARTIAL_DIR, f), 'utf8'));
}

// Screen-only styling so previews look like pages. Print output is left to the template.
const PREVIEW_CSS = `<style data-preview>@media screen{html{background:#e5e7eb!important}body{margin:0}
body>.sheet,body>.page{box-shadow:0 2px 14px rgba(0,0,0,.25);margin:14px auto!important}}</style>`;

// ---------- locating template source ----------
function sourcePath(tpl) {
  if (tpl.builtinFile) return path.join(BUILTIN_DIR, tpl.builtinFile);
  return storage.safePath('templates', tpl.storedFile);
}

function readSource(tpl) {
  return fs.readFileSync(sourcePath(tpl), tpl.engine === 'docx' ? null : 'utf8');
}

function detectOrientation(html) {
  return /@page[^}]*size\s*:[^;}]*landscape/i.test(html) ? 'landscape' : 'portrait';
}

// ---------- placeholder detection ----------
const HELPERS = new Set(Object.keys(hbs.helpers));
const KEYWORDS = new Set(['this', 'else', 'if', 'each', 'unless', 'with']);

function walk(node, out, scope) {
  if (!node) return;
  const addPath = (p) => {
    if (!p || p.type !== 'PathExpression' || p.data) return;
    const name = p.original;
    if (KEYWORDS.has(name) || name.startsWith('this') || name.startsWith('@')) return;
    if (HELPERS.has(name) && p.parts.length === 1) return;
    out.add(scope ? `${scope}[].${name}` : name);
  };
  switch (node.type) {
    case 'Program': node.body.forEach((n) => walk(n, out, scope)); break;
    case 'MustacheStatement': case 'SubExpression':
      if (node.params.length === 0 && node.hash == null) addPath(node.path);
      else if (!HELPERS.has(node.path.original)) addPath(node.path);
      node.params.forEach((p) => (p.type === 'SubExpression' ? walk(p, out, scope) : addPath(p)));
      break;
    case 'BlockStatement': {
      const isEach = node.path.original === 'each';
      node.params.forEach((p) => (p.type === 'SubExpression' ? walk(p, out, scope) : addPath(p)));
      const inner = isEach && node.params[0]?.type === 'PathExpression' ? node.params[0].original : scope;
      walk(node.program, out, isEach ? inner : scope);
      walk(node.inverse, out, scope);
      break;
    }
    case 'PartialStatement': break;
    default: break;
  }
}

function detectHtmlPlaceholders(source) {
  const out = new Set();
  try { walk(hbs.parse(source), out, null); } catch (e) {
    throw Object.assign(new Error(`Template syntax error: ${e.message}`), { status: 400 });
  }
  return [...out].sort();
}

function docxZip(buf) { return new PizZip(buf); }

function detectDocxPlaceholders(buf) {
  const zip = docxZip(buf);
  const doc = new Docxtemplater(zip, { delimiters: { start: '{{', end: '}}' }, paragraphLoop: true, linebreaks: true });
  const text = doc.getFullText();
  const out = new Set();
  const re = /\{\{\s*([#/^]?)\s*([\w.]+)\s*\}\}/g;
  let m;
  let loop = null;
  while ((m = re.exec(text))) {
    if (m[1] === '#') { loop = m[2]; out.add(m[2]); continue; }
    if (m[1] === '/') { loop = null; continue; }
    out.add(loop ? `${loop}[].${m[2]}` : m[2]);
  }
  return [...out].sort();
}

// ---------- mapping + rendering ----------
const getPath = (obj, p) => String(p).split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

/** Apply the template's saved placeholder->source mapping on top of the render context. */
function applyMapping(ctx, mapping) {
  if (!mapping) return ctx;
  const entries = mapping instanceof Map ? [...mapping.entries()] : Object.entries(mapping);
  const out = { ...ctx };
  for (const [ph, src] of entries) {
    if (!src || ph.includes('[]')) continue;
    const v = getPath(ctx, src);
    if (v !== undefined) out[ph] = v;
  }
  return out;
}

function renderHtml(tpl, ctx, { preview = false } = {}) {
  const source = readSource(tpl);
  const html = hbs.compile(source, { strict: false })(applyMapping(ctx, tpl.mapping));
  if (!preview) return html;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${PREVIEW_CSS}</head>`) : PREVIEW_CSS + html;
}

function renderDocx(tpl, ctx) {
  const zip = docxZip(readSource(tpl));
  const doc = new Docxtemplater(zip, {
    delimiters: { start: '{{', end: '}}' }, paragraphLoop: true, linebreaks: true,
    nullGetter: () => '',
  });
  doc.render(applyMapping(ctx, tpl.mapping));
  return doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

module.exports = {
  BUILTIN_DIR, readSource, sourcePath, detectOrientation,
  detectHtmlPlaceholders, detectDocxPlaceholders, renderHtml, renderDocx, applyMapping,
};
