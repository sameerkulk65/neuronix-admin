/**
 * Single source of truth for every document category.
 * Drives: Mongoose schemas, server-side validation, the form UI (served via /api/doc-types),
 * numbering, and template-mapping source fields.
 *
 * Field types: text | textarea | date | number | email | tel | select | bool | items | clauses | people
 */
const { quotationTerms, offerTerms, mouClauses } = require('./defaultTerms');

const SIGNATORY = [
  { key: 'signatoryName', label: 'Authorized signatory', type: 'text', required: true, fromCompany: 'signatoryName', section: 'Signatory' },
  { key: 'signatoryDesignation', label: 'Signatory designation', type: 'text', required: true, fromCompany: 'signatoryDesignation', section: 'Signatory' },
];

const NUMBER_FIELD = (label, hint) => ({
  key: 'documentNumber', label, type: 'text', required: false, auto: true,
  help: hint || 'Leave blank to auto-generate', section: 'Reference',
});

const docTypes = {
  quotation: {
    key: 'quotation',
    label: 'Quotation',
    plural: 'Quotations',
    model: 'Quotation',
    icon: 'FileText',
    numberFormat: 'FY',               // NTX/QT/2026-27/001
    numberPrefix: 'NTX/QT',
    numberPad: 3,
    dateField: 'quotationDate',
    titleField: 'clientName',
    fields: [
      NUMBER_FIELD('Quotation number'),
      { key: 'quotationDate', label: 'Quotation date', type: 'date', required: true, default: 'today', section: 'Reference' },
      { key: 'validUntil', label: 'Valid until', type: 'date', required: true, default: '+15d', section: 'Reference' },
      { key: 'optionLabel', label: 'Option label', type: 'text', default: 'Option A - With GST', section: 'Reference' },
      { key: 'clientName', label: 'Client / company name', type: 'text', required: true, section: 'Client' },
      { key: 'contactPerson', label: 'Contact person', type: 'text', section: 'Client' },
      { key: 'address', label: 'Address', type: 'textarea', section: 'Client' },
      { key: 'email', label: 'Email', type: 'email', section: 'Client' },
      { key: 'phone', label: 'Phone number', type: 'tel', section: 'Client' },
      { key: 'clientGstin', label: 'Client GSTIN', type: 'text', section: 'Client' },
      { key: 'projectName', label: 'Project / service name', type: 'text', required: true, section: 'Project' },
      { key: 'description', label: 'Description', type: 'textarea', section: 'Project' },
      {
        key: 'items', label: 'Line items', type: 'items', required: true, section: 'Items',
        itemFields: [
          { key: 'description', label: 'Description', type: 'textarea', required: true },
          { key: 'sac', label: 'SAC', type: 'text', default: '998314' },
          { key: 'quantity', label: 'Qty', type: 'number', required: true, default: 1 },
          { key: 'unitPrice', label: 'Unit price (₹)', type: 'number', required: true, default: 0 },
        ],
      },
      { key: 'discount', label: 'Discount (₹)', type: 'number', default: 0, section: 'Tax and totals' },
      { key: 'gstPercent', label: 'GST %', type: 'number', default: 18, section: 'Tax and totals' },
      { key: 'taxType', label: 'Tax type', type: 'select', options: ['CGST + SGST (intra-state)', 'IGST (inter-state)'], default: 'CGST + SGST (intra-state)', section: 'Tax and totals' },
      { key: 'pricesIncludeGst', label: 'Entered prices already include GST', type: 'bool', default: false, section: 'Tax and totals' },
      { key: 'placeOfSupply', label: 'Place of supply', type: 'text', default: 'Karnataka (29)', section: 'Tax and totals' },
      { key: 'advancePercent', label: 'Advance %', type: 'number', default: 30, section: 'Payment' },
      { key: 'advanceNote', label: 'Advance note', type: 'text', default: 'non-refundable if cancelled', section: 'Payment' },
      { key: 'renewalFee', label: 'Annual renewal fee (₹, excl. GST)', type: 'number', default: 0, help: 'Leave 0 if there is no renewal', section: 'Payment' },
      { key: 'paymentTerms', label: 'Payment terms', type: 'textarea', default: 'Balance payable within 7 days of delivery.', section: 'Payment' },
      { key: 'terms', label: 'Terms and conditions', type: 'clauses', default: quotationTerms, section: 'Terms' },
      ...SIGNATORY,
    ],
  },

  internshipLetter: {
    key: 'internshipLetter',
    label: 'Internship Letter',
    plural: 'Internship Letters',
    model: 'InternshipLetter',
    icon: 'Mail',
    numberFormat: 'YEAR',
    numberPrefix: 'NT/IL',
    numberPad: 4,
    dateField: 'issueDate',
    titleField: 'studentName',
    fields: [
      NUMBER_FIELD('Letter number'),
      { key: 'issueDate', label: 'Issue date', type: 'date', required: true, default: 'today', section: 'Reference' },
      { key: 'letterType', label: 'Letter type', type: 'select', options: ['Offer', 'Confirmation'], default: 'Offer', required: true, section: 'Reference' },
      { key: 'studentName', label: 'Student name', type: 'text', required: true, section: 'Student' },
      { key: 'usn', label: 'USN / Reg. no.', type: 'text', section: 'Student' },
      { key: 'collegeName', label: 'College name', type: 'text', required: true, section: 'Student' },
      { key: 'department', label: 'Department', type: 'text', section: 'Student' },
      { key: 'email', label: 'Email', type: 'email', required: true, section: 'Student' },
      { key: 'phone', label: 'Contact number', type: 'tel', section: 'Student' },
      { key: 'domain', label: 'Internship domain', type: 'text', required: true, section: 'Internship' },
      { key: 'role', label: 'Internship role', type: 'text', required: true, section: 'Internship' },
      { key: 'projectTitle', label: 'Project title (optional)', type: 'text', section: 'Internship' },
      { key: 'startDate', label: 'Start date', type: 'date', required: true, section: 'Internship' },
      { key: 'endDate', label: 'End date', type: 'date', required: true, section: 'Internship' },
      { key: 'duration', label: 'Duration', type: 'text', help: 'Auto-filled from dates if blank', section: 'Internship' },
      { key: 'mode', label: 'Internship mode', type: 'select', options: ['Online', 'Offline', 'Hybrid'], default: 'Offline', required: true, section: 'Internship' },
      { key: 'stipend', label: 'Stipend (if applicable)', type: 'text', default: 'Unpaid', section: 'Internship' },
      ...SIGNATORY,
    ],
  },

  internshipCertificate: {
    key: 'internshipCertificate',
    label: 'Certificate',
    plural: 'Certificates',
    model: 'InternshipCertificate',
    icon: 'Award',
    numberFormat: 'YEAR',
    numberPrefix: 'NT/CERT',
    numberPad: 4,
    dateField: 'issueDate',
    titleField: 'studentName',
    fields: [
      NUMBER_FIELD('Certificate number'),
      { key: 'issueDate', label: 'Issue date', type: 'date', required: true, default: 'today', section: 'Reference' },
      { key: 'salutation', label: 'Salutation', type: 'select', options: ['Mr.', 'Ms.', 'Mx.'], default: 'Mr.', section: 'Recipient' },
      { key: 'studentName', label: 'Student / participant name', type: 'text', required: true, section: 'Recipient' },
      { key: 'usn', label: 'USN / Reg. no.', type: 'text', section: 'Recipient' },
      { key: 'collegeName', label: 'College name', type: 'text', required: true, section: 'Recipient' },
      { key: 'department', label: 'Department', type: 'text', section: 'Recipient' },
      { key: 'domain', label: 'Internship domain / workshop title', type: 'text', required: true, section: 'Programme' },
      { key: 'projectTitle', label: 'Project title', type: 'text', section: 'Programme' },
      { key: 'startDate', label: 'Start date', type: 'date', required: true, section: 'Programme' },
      { key: 'endDate', label: 'Completion date', type: 'date', required: true, section: 'Programme' },
      { key: 'duration', label: 'Duration', type: 'text', help: 'Auto-filled from dates if blank', section: 'Programme' },
      { key: 'venue', label: 'Venue (workshops)', type: 'text', section: 'Programme' },
      { key: 'remarks', label: 'Performance remarks / topics covered', type: 'textarea', section: 'Programme' },
      { key: 'verificationId', label: 'Verification ID', type: 'text', auto: true, help: 'Leave blank to auto-generate (used in the QR code)', section: 'Reference' },
      ...SIGNATORY,
      {
        key: 'coSigners', label: 'Additional signatories (optional)', type: 'people', section: 'Signatory',
        itemFields: [
          { key: 'name', label: 'Name', type: 'text', required: true },
          { key: 'designation', label: 'Designation', type: 'text' },
          { key: 'organisation', label: 'Organisation', type: 'text' },
        ],
      },
    ],
  },

  offerLetter: {
    key: 'offerLetter',
    label: 'Offer Letter',
    plural: 'Offer Letters',
    model: 'OfferLetter',
    icon: 'Briefcase',
    numberFormat: 'YEAR',
    numberPrefix: 'NT/OL',
    numberPad: 4,
    dateField: 'issueDate',
    titleField: 'candidateName',
    fields: [
      NUMBER_FIELD('Offer letter number'),
      { key: 'issueDate', label: 'Issue date', type: 'date', required: true, default: 'today', section: 'Reference' },
      { key: 'candidateName', label: 'Candidate name', type: 'text', required: true, section: 'Candidate' },
      { key: 'email', label: 'Email', type: 'email', required: true, section: 'Candidate' },
      { key: 'phone', label: 'Contact number', type: 'tel', section: 'Candidate' },
      { key: 'address', label: 'Address', type: 'textarea', section: 'Candidate' },
      { key: 'designation', label: 'Designation', type: 'text', required: true, section: 'Position' },
      { key: 'department', label: 'Department', type: 'text', section: 'Position' },
      { key: 'employmentType', label: 'Employment type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Internship'], default: 'Full-time', required: true, section: 'Position' },
      { key: 'joiningDate', label: 'Joining date', type: 'date', required: true, section: 'Position' },
      { key: 'workLocation', label: 'Work location', type: 'text', default: 'Bijapur, Karnataka', required: true, section: 'Position' },
      { key: 'salary', label: 'Salary / CTC', type: 'text', required: true, help: 'e.g. ₹3,60,000 per annum', section: 'Compensation' },
      { key: 'probation', label: 'Probation period', type: 'text', default: '3 months', section: 'Compensation' },
      { key: 'workingHours', label: 'Working hours', type: 'text', default: 'Monday to Saturday, 10 am to 6 pm', section: 'Compensation' },
      { key: 'leavePolicy', label: 'Leave policy', type: 'textarea', default: 'As per the Company\'s leave policy in force from time to time.', section: 'Compensation' },
      { key: 'acceptBy', label: 'Accept by (date)', type: 'date', section: 'Reference' },
      { key: 'terms', label: 'Terms and conditions', type: 'clauses', default: offerTerms, section: 'Terms' },
      ...SIGNATORY,
    ],
  },

  mou: {
    key: 'mou',
    label: 'MOU',
    plural: 'MOUs',
    model: 'Mou',
    icon: 'Handshake',
    numberFormat: 'YEAR',
    numberPrefix: 'NT/MOU',
    numberPad: 3,
    dateField: 'agreementDate',
    titleField: 'secondPartyName',
    fields: [
      NUMBER_FIELD('MOU reference number'),
      { key: 'agreementDate', label: 'Agreement date', type: 'date', required: true, default: 'today', section: 'Reference' },
      { key: 'agreementPlace', label: 'Place of signing', type: 'text', section: 'Reference' },
      { key: 'firstPartyName', label: 'First party organization', type: 'text', required: true, fromCompany: 'name', section: 'First party' },
      { key: 'firstPartyAddress', label: 'First party address', type: 'textarea', required: true, fromCompany: 'address', section: 'First party' },
      { key: 'firstPartyRep', label: 'First party representative', type: 'text', required: true, fromCompany: 'signatoryName', section: 'First party' },
      { key: 'firstPartyDesignation', label: 'Representative designation', type: 'text', fromCompany: 'signatoryDesignation', section: 'First party' },
      { key: 'secondPartyName', label: 'Second party organization', type: 'text', required: true, section: 'Second party' },
      { key: 'secondPartyAddress', label: 'Second party address', type: 'textarea', required: true, section: 'Second party' },
      { key: 'secondPartyRep', label: 'Second party representative', type: 'text', required: true, section: 'Second party' },
      { key: 'secondPartyDesignation', label: 'Representative designation', type: 'text', section: 'Second party' },
      { key: 'purpose', label: 'Purpose of MOU', type: 'textarea', required: true, section: 'Agreement' },
      { key: 'scope', label: 'Scope of collaboration (one item per line)', type: 'textarea', required: true, section: 'Agreement' },
      { key: 'firstPartyRoles', label: 'First party roles & responsibilities (one per line)', type: 'textarea', section: 'Agreement' },
      { key: 'secondPartyRoles', label: 'Second party roles & responsibilities (one per line)', type: 'textarea', section: 'Agreement' },
      { key: 'duration', label: 'Duration', type: 'text', required: true, default: '3 years', section: 'Term' },
      { key: 'effectiveDate', label: 'Effective date', type: 'date', required: true, default: 'today', section: 'Term' },
      { key: 'expiryDate', label: 'Expiry date', type: 'date', section: 'Term' },
      { key: 'clauses', label: 'Terms and conditions (editable clauses)', type: 'clauses', default: mouClauses, section: 'Clauses' },
      { key: 'termination', label: 'Termination conditions', type: 'textarea', required: true, default: 'Either Party may end this MOU by giving the other 60 days\' written notice. A Party may end it immediately by written notice if the other Party materially breaches it and does not remedy the breach within 15 days.', section: 'Clauses' },
      { key: 'witness1', label: 'Witness 1 name', type: 'text', section: 'Witnesses' },
      { key: 'witness2', label: 'Witness 2 name', type: 'text', section: 'Witnesses' },
    ],
  },
};

const ALL_KEYS = Object.keys(docTypes);

function getType(key) {
  return docTypes[key] || null;
}

module.exports = { docTypes, getType, ALL_KEYS };
