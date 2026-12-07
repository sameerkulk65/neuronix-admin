const fs = require('fs');
const puppeteer = require('puppeteer-core');
const htmlToDocx = require('html-to-docx');
const { execFile } = require('child_process');
const os = require('os');
const path = require('path');
const env = require('../config/env');

const CANDIDATES = {
  win32: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'],
};

function findChrome() {
  if (env.chromePath) return env.chromePath;
  const found = (CANDIDATES[process.platform] || []).find((p) => fs.existsSync(p));
  if (!found) {
    throw Object.assign(new Error('Chrome/Chromium/Edge was not found. Install one or set CHROME_PATH in backend/.env.'), { status: 500 });
  }
  return found;
}

let browserPromise = null;
function getBrowser() {
  if (!browserPromise) {
    const args = ['--disable-gpu', '--font-render-hinting=none'];
    if (process.platform === 'linux') args.push('--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage');
    browserPromise = puppeteer.launch({ executablePath: findChrome(), headless: true, args }).catch((e) => {
      browserPromise = null;
      throw e;
    });
  }
  return browserPromise;
}

async function newPage() {
  const browser = await getBrowser();
  const page = await browser.newPage();
  // Templates are untrusted input: no scripts, no network. Images are inlined as data URIs.
  await page.setJavaScriptEnabled(false);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/^(data:|about:)/.test(r.url()) ? r.continue() : r.abort()));
  return page;
}

async function htmlToPdf(html) {
  const page = await newPage();
  try {
    await page.setContent(html, { waitUntil: 'load', timeout: 30000 });
    return Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
  } finally {
    await page.close();
  }
}

/** PNG of the first page; used by tests and for quick visual checks. */
async function htmlToPng(html, { width = 794, height = 1123 } = {}) {
  const page = await newPage();
  try {
    await page.setViewport({ width, height });
    await page.setContent(html, { waitUntil: 'load', timeout: 30000 });
    return Buffer.from(await page.screenshot({ fullPage: true }));
  } finally {
    await page.close();
  }
}

async function htmlToDocxBuffer(html, orientation = 'portrait') {
  const out = await htmlToDocx(html, null, {
    orientation, margins: { top: 720, right: 720, bottom: 720, left: 720 }, table: { row: { cantSplit: true } },
  });
  return Buffer.isBuffer(out) ? out : Buffer.from(await out.arrayBuffer());
}

/** Optional: DOCX -> PDF through LibreOffice when SOFFICE_PATH is configured. */
function docxToPdf(docxBuffer) {
  return new Promise((resolve, reject) => {
    if (!env.sofficePath) return reject(Object.assign(new Error('PDF output for DOCX templates needs LibreOffice (set SOFFICE_PATH).'), { status: 422 }));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-'));
    const src = path.join(dir, 'in.docx');
    fs.writeFileSync(src, docxBuffer);
    execFile(env.sofficePath, ['--headless', '--convert-to', 'pdf', '--outdir', dir, src], { timeout: 60000 }, (err) => {
      try {
        if (err) return reject(err);
        resolve(fs.readFileSync(path.join(dir, 'in.pdf')));
      } catch (e) { reject(e); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
  });
}

async function closeBrowser() {
  if (browserPromise) { try { (await browserPromise).close(); } catch { /* ignore */ } browserPromise = null; }
}

module.exports = { htmlToPdf, htmlToPng, htmlToDocxBuffer, docxToPdf, closeBrowser, findChrome };
