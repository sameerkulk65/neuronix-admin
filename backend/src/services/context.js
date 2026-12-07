const QRCode = require('qrcode');
const env = require('../config/env');
const storage = require('./storage');
const { CompanySettings } = require('../models');
const { compute } = require('./calc');
const { formatDate, formatDateShort, money, todayISO } = require('../utils/format');

async function getCompany() {
  let c = await CompanySettings.findOne({ singleton: 'main' });
  if (!c) c = await CompanySettings.create({ singleton: 'main' });
  return c;
}

function companyContext(c) {
  const o = c.toObject ? c.toObject() : c;
  return {
    ...o,
    logo: storage.assetDataUri(o.logo, 'logo.png'),
    signature: storage.assetDataUri(o.signature, null),
    stamp: storage.assetDataUri(o.stamp, 'stamp.png'),
    authorizedStamp: storage.assetDataUri(null, 'stamp_authorized.png'),
    watermark: storage.assetDataUri(o.watermark, 'watermark.png'),
  };
}

/**
 * Everything a template can reference: the form data at the root, computed values at the root
 * and under `computed`, the company profile + images under `company`, and formatted dates.
 */
async function buildContext(def, data, { company } = {}) {
  const comp = company || (await getCompany());
  const computed = compute(def.key, data);
  const ctx = { ...data, ...computed, computed, company: companyContext(comp), today: formatDate(todayISO()) };
  for (const f of def.fields) {
    if (f.type === 'date') {
      ctx[`${f.key}Fmt`] = formatDate(data[f.key]);
      ctx[`${f.key}Short`] = formatDateShort(data[f.key]);
    }
  }
  if (def.key === 'quotation') {
    ctx.advanceAmountFmt = money(computed.advanceAmount);
    ctx.balanceAmountFmt = money(computed.balanceAmount);
    ctx.grandTotalFmt = money(computed.grandTotal);
  }
  if (data.verificationId) {
    ctx.verifyUrl = `${env.publicUrl}/verify/${encodeURIComponent(data.verificationId)}`;
    ctx.qr = await QRCode.toDataURL(ctx.verifyUrl, { margin: 0, width: 220, errorCorrectionLevel: 'M' });
  }
  return ctx;
}

module.exports = { buildContext, getCompany, companyContext };
