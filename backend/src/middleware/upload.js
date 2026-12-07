const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const env = require('../config/env');
const storage = require('../services/storage');

const rand = () => crypto.randomBytes(8).toString('hex');

// Magic-number checks: never trust the client's MIME type or extension alone.
function sniff(buf) {
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  if (buf.length > 4 && buf.slice(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return 'zip';
  return null;
}

const mem = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 } });

/** Validate + save an uploaded image to storage/assets; returns the stored file name. */
function saveImage(file) {
  if (!file) throw Object.assign(new Error('No file uploaded'), { status: 400 });
  const kind = sniff(file.buffer);
  if (!['png', 'jpg', 'webp'].includes(kind)) throw Object.assign(new Error('Only PNG, JPG or WEBP images are allowed'), { status: 400 });
  const name = `${rand()}.${kind}`;
  fs.writeFileSync(path.join(storage.dirs.assets, name), file.buffer);
  return name;
}

/** Validate + save an uploaded template (.html or .docx); returns { name, engine, buffer }. */
function saveTemplate(file) {
  if (!file) throw Object.assign(new Error('No file uploaded'), { status: 400 });
  const ext = path.extname(file.originalname).toLowerCase();
  let engine;
  if (ext === '.docx') {
    if (sniff(file.buffer) !== 'zip') throw Object.assign(new Error('That file is not a valid .docx'), { status: 400 });
    engine = 'docx';
  } else if (ext === '.html' || ext === '.htm') {
    if (file.buffer.includes(0)) throw Object.assign(new Error('That file is not valid HTML text'), { status: 400 });
    engine = 'html';
  } else {
    throw Object.assign(new Error('Templates must be .html or .docx files'), { status: 400 });
  }
  const name = `${rand()}${engine === 'docx' ? '.docx' : '.html'}`;
  fs.writeFileSync(path.join(storage.dirs.templates, name), file.buffer);
  return { name, engine, buffer: file.buffer };
}

module.exports = { mem, saveImage, saveTemplate };
