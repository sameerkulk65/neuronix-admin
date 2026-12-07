const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../config/env');
const storage = require('./storage');

const { EJSON } = mongoose.mongo.BSON;
const FILES = path.join(env.backupDir, 'files');
const DB = path.join(env.backupDir, 'database');
const state = { running: false, lastRun: null, lastError: null, lastFiles: 0, lastRecords: 0 };

function copyTree(src, dest) {
  let n = 0;
  if (!fs.existsSync(src)) return n;
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name); const d = path.join(dest, e.name);
    if (e.isDirectory()) n += copyTree(s, d);
    else {
      const st = fs.statSync(s);
      const dt = fs.existsSync(d) ? fs.statSync(d) : null;
      if (!dt || dt.size !== st.size || dt.mtimeMs < st.mtimeMs) { fs.copyFileSync(s, d); n += 1; }
    }
  }
  return n;
}

/** Copy one generated document's files right after generation. */
async function mirrorGenerated(reg) {
  if (!env.backupEnabled) return;
  for (const rel of [reg.pdfFile, reg.docxFile]) {
    if (!rel) continue;
    const src = storage.safePath('generated', rel);
    const dest = path.join(FILES, 'generated', rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

async function dumpDatabase(dir) {
  fs.mkdirSync(dir, { recursive: true });
  let count = 0;
  for (const c of await mongoose.connection.db.listCollections().toArray()) {
    const docs = await mongoose.connection.db.collection(c.name).find({}).toArray();
    // never export password hashes in plain backup files? They are needed to restore logins, so keep the folder private.
    fs.writeFileSync(path.join(dir, `${c.name}.json`), EJSON.stringify(docs, { relaxed: false }, 2));
    count += docs.length;
  }
  return count;
}

function prune() {
  const snaps = path.join(DB, 'snapshots');
  if (!fs.existsSync(snaps)) return;
  const dirs = fs.readdirSync(snaps).sort();
  for (const d of dirs.slice(0, Math.max(0, dirs.length - env.backupKeep))) fs.rmSync(path.join(snaps, d), { recursive: true, force: true });
}

async function runBackup() {
  if (state.running) throw Object.assign(new Error('A backup is already running'), { status: 409 });
  state.running = true;
  try {
    fs.mkdirSync(env.backupDir, { recursive: true });
    let files = 0;
    for (const k of ['generated', 'templates', 'assets']) files += copyTree(storage.dirs[k], path.join(FILES, k));
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const records = await dumpDatabase(path.join(DB, 'snapshots', stamp));
    await dumpDatabase(path.join(DB, 'latest'));
    prune();
    Object.assign(state, { lastRun: new Date(), lastError: null, lastFiles: files, lastRecords: records });
  } catch (e) {
    state.lastError = e.message; throw e;
  } finally { state.running = false; }
  return status();
}

function status() {
  return { enabled: env.backupEnabled, dir: env.backupDir, keep: env.backupKeep, ...state };
}

function schedule() {
  if (!env.backupEnabled) return;
  const run = () => runBackup().then(() => console.log('[backup] done')).catch((e) => console.warn('[backup] failed:', e.message));
  setTimeout(run, 30 * 1000).unref();
  setInterval(run, 24 * 60 * 60 * 1000).unref();
  console.log(`[backup] enabled -> ${env.backupDir}`);
}

/** Restore database records and files from the backup folder. Existing records with the same _id are replaced. */
async function restore() {
  const dir = path.join(DB, 'latest');
  if (!fs.existsSync(dir)) throw new Error(`No database backup found in ${dir}`);
  let count = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const docs = EJSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const col = mongoose.connection.db.collection(path.basename(f, '.json'));
    for (const d of docs) { await col.replaceOne({ _id: d._id }, d, { upsert: true }); count += 1; }
  }
  let files = 0;
  for (const k of ['generated', 'templates', 'assets']) files += copyTree(path.join(FILES, k), storage.dirs[k]);
  return { records: count, files };
}

module.exports = { runBackup, status, schedule, mirrorGenerated, restore };
