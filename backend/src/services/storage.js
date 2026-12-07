const fs = require('fs');
const path = require('path');
const env = require('../config/env');

const dirs = {
  templates: path.join(env.storageDir, 'templates'),
  assets: path.join(env.storageDir, 'assets'),
  generated: path.join(env.storageDir, 'generated'),
};
Object.values(dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));

const BUNDLED_ASSETS = path.join(__dirname, '../../assets');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

/** Resolve a stored relative name inside a storage dir; refuses path traversal. */
function safePath(dir, name) {
  const full = path.resolve(dirs[dir], name);
  if (!full.startsWith(dirs[dir] + path.sep)) throw Object.assign(new Error('Invalid file path'), { status: 400 });
  return full;
}

function toDataUri(file) {
  if (!file || !fs.existsSync(file)) return '';
  const mime = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

/** Data URI for a company asset; falls back to the bundled Neuronix default where one exists. */
function assetDataUri(stored, bundledName) {
  if (stored) {
    const p = safePath('assets', stored);
    if (fs.existsSync(p)) return toDataUri(p);
  }
  return bundledName ? toDataUri(path.join(BUNDLED_ASSETS, bundledName)) : '';
}

const slug = (s) => String(s).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
const remove = (file) => { try { fs.unlinkSync(file); } catch { /* already gone */ } };

module.exports = { dirs, safePath, toDataUri, assetDataUri, slug, remove, BUNDLED_ASSETS };
