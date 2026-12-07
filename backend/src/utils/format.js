const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** 2026-11-12 -> "12 November 2026" ; invalid input is returned unchanged. */
function formatDate(iso) {
  const m = DATE_RE.exec(String(iso || ''));
  if (!m) return iso || '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** 2026-11-12 -> "12/11/2026" */
function formatDateShort(iso) {
  const m = DATE_RE.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
}

/** Indian financial year label for a date: 2026-12-02 -> "2026-27" */
function financialYear(iso) {
  const m = DATE_RE.exec(iso || '') || DATE_RE.exec(todayISO());
  const y = Number(m[1]);
  const start = Number(m[2]) >= 4 ? y : y - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

/** Indian digit grouping with 2 decimals: 1234567.5 -> "12,34,567.50" */
function money(n, decimals = 2) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '';
  const neg = num < 0;
  const [intPart, frac] = Math.abs(num).toFixed(decimals).split('.');
  let out = intPart;
  if (intPart.length > 3) {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    out = `${rest},${last3}`;
  }
  return `${neg ? '-' : ''}${out}${decimals ? '.' + frac : ''}`;
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below1000(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '')); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}

function integerToWordsIN(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${integerToWordsIN(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  return parts.join(' ');
}

/** 55000 -> "Rupees Fifty-Five Thousand Only" */
function amountInWords(amount) {
  const num = round2(Math.abs(Number(amount) || 0));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  let out = `Rupees ${integerToWordsIN(rupees)}`;
  if (paise) out += ` and ${integerToWordsIN(paise)} Paise`;
  return `${out} Only`;
}

/** Human duration between two ISO dates, inclusive of neither bound ambiguity: "3 months", "6 weeks", "10 days". */
function durationBetween(startISO, endISO) {
  const a = DATE_RE.exec(startISO || '');
  const b = DATE_RE.exec(endISO || '');
  if (!a || !b) return '';
  const s = Date.UTC(+a[1], +a[2] - 1, +a[3]);
  const e = Date.UTC(+b[1], +b[2] - 1, +b[3]);
  if (e < s) return '';
  let months = (+b[1] - +a[1]) * 12 + (+b[2] - +a[2]);
  if (+b[3] < +a[3]) months -= 1;
  const days = Math.round((e - s) / 86400000);
  if (months >= 1 && Math.abs(days - months * 30.4) < 8) return `${months} month${months > 1 ? 's' : ''}`;
  if (days >= 14 && days % 7 === 0) return `${days / 7} weeks`;
  if (days >= 28) return `${Math.round(days / 30.4)} months`;
  return `${days + 1} day${days ? 's' : ''}`;
}

module.exports = {
  todayISO, addDaysISO, formatDate, formatDateShort, financialYear, money, round2,
  amountInWords, durationBetween, DATE_RE,
};
