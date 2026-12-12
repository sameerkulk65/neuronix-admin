const { round2, amountInWords, durationBetween } = require('../utils/format');

function quotation(data) {
  const gst = Number(data.gstPercent) || 0;
  const inclusive = !!data.pricesIncludeGst;
  const factor = inclusive ? 1 / (1 + gst / 100) : 1;
  const intra = !/igst/i.test(data.taxType || '');

  const lines = (data.items || []).map((it, i) => {
    const qty = Number(it.quantity) || 0;
    const unit = Number(it.unitPrice) || 0;
    return {
      no: i + 1,
      description: it.description,
      sac: it.sac,
      quantity: qty,
      unitPrice: unit,
      amount: round2(qty * unit * factor),
    };
  });
  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const discount = round2((Number(data.discount) || 0) * factor);
  const taxable = round2(subtotal - discount);
  const gstAmount = round2((taxable * gst) / 100);
  const half = round2(gstAmount / 2);
  const cgst = intra ? half : 0;
  const sgst = intra ? round2(gstAmount - half) : 0;
  const igst = intra ? 0 : gstAmount;
  const exact = round2(taxable + gstAmount);
  const grandTotal = Math.round(exact);
  const roundOff = round2(grandTotal - exact);
  const advancePct = Number(data.advancePercent) || 0;
  const advanceAmount = round2((grandTotal * advancePct) / 100);
  return {
    lines, subtotal, discountApplied: discount, taxable, gstPercent: gst,
    halfGstPercent: gst / 2, intraState: intra, cgst, sgst, igst, gstAmount,
    roundOff, grandTotal, amountInWords: amountInWords(grandTotal),
    advanceAmount, balanceAmount: round2(grandTotal - advanceAmount),
    hasDiscount: discount > 0,
    hasRenewal: (Number(data.renewalFee) || 0) > 0,
  };
}

function pronouns(salutation) {
  if (salutation === 'Mr.') return { subject: 'he', object: 'him', possessive: 'his', Subject: 'He', Possessive: 'His' };
  if (salutation === 'Ms.') return { subject: 'she', object: 'her', possessive: 'her', Subject: 'She', Possessive: 'Her' };
  return { subject: 'they', object: 'them', possessive: 'their', Subject: 'They', Possessive: 'Their' };
}

function certificate(data) {
  const dur = data.duration || durationBetween(data.startDate, data.endDate);
  return { durationText: dur, pronoun: pronouns(data.salutation), displayName: [data.salutation, data.studentName].filter(Boolean).join(' ') };
}

function internshipLetter(data) {
  return { durationText: data.duration || durationBetween(data.startDate, data.endDate) };
}

function offerLetter() { return {}; }

function mou(data) {
  const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  return {
    scopeItems: lines(data.scope),
    firstPartyRoleItems: lines(data.firstPartyRoles),
    secondPartyRoleItems: lines(data.secondPartyRoles),
  };
}

function proposal(data) {
  const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const hasTracks = Array.isArray(data.tracks) && data.tracks.length > 0;
  const hasSteps = Array.isArray(data.steps) && data.steps.length > 0;
  const tracksNo = 2;
  const stepsNo = hasTracks ? 3 : 2;
  const sectionsStart = stepsNo + (hasSteps ? 1 : 0);
  return {
    offerItems: lines(data.offerings), hasTracks, hasSteps, tracksNo, stepsNo,
    sectionList: (data.sections || []).map((s, i) => ({ no: sectionsStart + i, title: s.title, paras: lines(s.body) })),
  };
}

const byType = { quotation, internshipLetter, internshipCertificate: certificate, offerLetter, mou, proposal };

function compute(category, data) {
  return (byType[category] || (() => ({})))(data);
}

module.exports = { compute, durationBetween };
