const { Counter } = require('../models');
const { financialYear, todayISO } = require('../utils/format');

function periodFor(def, dateISO) {
  const d = dateISO || todayISO();
  return def.numberFormat === 'FY' ? financialYear(d) : d.slice(0, 4);
}

const format = (def, period, seq) => `${def.numberPrefix}/${period}/${String(seq).padStart(def.numberPad, '0')}`;
const key = (def, period) => `${def.key}:${period}`;

/** Reserve and return the next number. */
async function next(def, dateISO) {
  const period = periodFor(def, dateISO);
  const c = await Counter.findOneAndUpdate({ _id: key(def, period) }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return format(def, period, c.seq);
}

/** What next() would return, without reserving it (used by previews). */
async function peek(def, dateISO) {
  const period = periodFor(def, dateISO);
  const c = await Counter.findById(key(def, period)).lean();
  return format(def, period, (c ? c.seq : 0) + 1);
}

/**
 * Make sure the counter is at least the sequence of a manually entered number, so
 * auto-numbers never collide with it.
 */
async function observe(def, number) {
  const re = new RegExp(`^${def.numberPrefix.replace(/[/]/g, '\\/')}/([^/]+)/(\\d+)$`);
  const m = re.exec(number || '');
  if (!m) return;
  await Counter.findOneAndUpdate({ _id: key(def, m[1]) }, { $max: { seq: Number(m[2]) } }, { upsert: true });
}

module.exports = { next, peek, observe };
