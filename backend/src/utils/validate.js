const { DATE_RE } = require('./format');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

function coerce(field, raw) {
  if (field.type === 'number') {
    if (isBlank(raw)) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : NaN;
  }
  if (field.type === 'bool') return raw === true || raw === 'true' || raw === 1;
  if (field.type === 'items' || field.type === 'people') {
    return Array.isArray(raw) ? raw.map((row) => sanitizeRow(field.itemFields, row)) : [];
  }
  if (field.type === 'clauses') {
    return Array.isArray(raw)
      ? raw.map((c) => ({ title: String(c?.title ?? '').trim(), body: String(c?.body ?? '').trim() })).filter((c) => c.body || c.title)
      : [];
  }
  return isBlank(raw) ? '' : String(raw).trim();
}

function sanitizeRow(fields, row) {
  const out = {};
  for (const f of fields) {
    const v = coerce(f, row?.[f.key]);
    if (v !== undefined) out[f.key] = v;
  }
  return out;
}

/** Keep only fields defined for the type, coerced to their types. Unknown keys are dropped. */
function sanitize(def, raw) {
  const out = {};
  for (const f of def.fields) {
    const v = coerce(f, raw?.[f.key]);
    if (v !== undefined) out[f.key] = v;
  }
  return out;
}

function checkValue(f, v, errors, prefix = '') {
  const key = prefix + f.key;
  if (f.required && f.key !== 'documentNumber' && (isBlank(v) || (Array.isArray(v) && v.length === 0))) {
    errors[key] = `${f.label} is required`;
    return;
  }
  if (isBlank(v)) return;
  if (f.type === 'number' && !Number.isFinite(v)) errors[key] = `${f.label} must be a number`;
  else if (f.type === 'number' && v < 0) errors[key] = `${f.label} cannot be negative`;
  if (f.type === 'email' && !EMAIL_RE.test(v)) errors[key] = `${f.label} is not a valid email`;
  if (f.type === 'date' && !DATE_RE.test(v)) errors[key] = `${f.label} must be a valid date`;
  if (f.type === 'select' && !f.options.includes(v)) errors[key] = `${f.label} has an invalid value`;
  if (f.type === 'tel' && !/^[0-9+()\-\s]{6,20}$/.test(v)) errors[key] = `${f.label} is not a valid phone number`;
}

function validate(def, data) {
  const errors = {};
  for (const f of def.fields) {
    const v = data[f.key];
    checkValue(f, v, errors);
    if ((f.type === 'items' || f.type === 'people') && Array.isArray(v)) {
      v.forEach((row, i) => f.itemFields.forEach((sf) => checkValue(sf, row[sf.key], errors, `${f.key}.${i}.`)));
    }
    if (f.type === 'clauses' && Array.isArray(v)) {
      v.forEach((c, i) => { if (!c.body) errors[`${f.key}.${i}.body`] = 'Clause text is required'; });
    }
  }
  // Cross-field rules
  const pairs = [['startDate', 'endDate'], ['effectiveDate', 'expiryDate'], ['quotationDate', 'validUntil']];
  for (const [a, b] of pairs) {
    if (data[a] && data[b] && !errors[a] && !errors[b] && data[b] < data[a]) errors[b] = `${b === 'validUntil' ? 'Valid until' : 'End date'} cannot be before the start date`;
  }
  if (def.key === 'quotation' && Number(data.gstPercent) > 100) errors.gstPercent = 'GST % cannot exceed 100';
  return errors;
}

module.exports = { sanitize, validate, isBlank };
