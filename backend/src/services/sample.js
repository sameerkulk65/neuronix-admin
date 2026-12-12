// Clearly fake data used only for template previews and development seeding.
const { addDaysISO, todayISO } = require('../utils/format');

const SAMPLES = {
  quotation: { clientName: 'Sample Enterprise Pvt Ltd', contactPerson: 'A. Sample', address: '12 Sample Road, Bijapur, Karnataka', email: 'client@example.com', phone: '+91 90000 00000', projectName: 'Website and mobile app', description: 'Design and development of a business website and app.',
    items: [{ description: 'Website design and development', sac: '998314', quantity: 1, unitPrice: 25000 }, { description: 'Mobile app design and development', sac: '998314', quantity: 1, unitPrice: 20000 }], renewalFee: 10000 },
  internshipLetter: { studentName: 'Sample Student', usn: '2XX24CS000', collegeName: 'Sample College of Engineering', department: 'Computer Science', email: 'student@example.com', phone: '+91 90000 00000', domain: 'Web Development', role: 'Intern', startDate: todayISO(), endDate: addDaysISO(todayISO(), 90) },
  internshipCertificate: { studentName: 'Sample Student', usn: '2XX24CS000', collegeName: 'Sample College of Engineering', domain: 'Web Development', projectTitle: 'Sample Project Title', startDate: addDaysISO(todayISO(), -90), endDate: todayISO(), verificationId: 'NT-SAMPLE-0000-0000' },
  offerLetter: { candidateName: 'Sample Candidate', email: 'candidate@example.com', phone: '+91 90000 00000', address: '1 Sample Street, Bijapur', designation: 'Software Engineer', department: 'Engineering', joiningDate: addDaysISO(todayISO(), 15), salary: '₹3,60,000 per annum' },
  proposal: { recipientName: 'Prof. Sample Name', recipientDesignation: 'Principal', recipientOrganization: 'Sample College' },
  mou: { secondPartyName: 'Sample College', secondPartyAddress: 'Sample Road, Karnataka', secondPartyRep: 'Dr. Sample', secondPartyDesignation: 'Principal', purpose: 'To collaborate on student training and internships.', scope: 'Industry training\nInternships\nProject guidance', firstPartyRoles: 'Provide mentors\nIssue certificates', secondPartyRoles: 'Nominate students\nProvide facilities' },
};

/** Defaults from the field definitions, overlaid with the category sample. */
function sampleData(def) {
  const out = {};
  for (const f of def.fields) {
    if (f.default === 'today') out[f.key] = todayISO();
    else if (typeof f.default === 'string' && /^\+\d+d$/.test(f.default)) out[f.key] = addDaysISO(todayISO(), parseInt(f.default, 10));
    else if (f.default !== undefined) out[f.key] = f.default;
    else if (f.type === 'items' || f.type === 'people' || f.type === 'clauses') out[f.key] = [];
  }
  Object.assign(out, SAMPLES[def.key] || {});
  out.documentNumber = `${def.numberPrefix}/SAMPLE/000`;
  const known = { signatoryName: 'Rahul J', signatoryDesignation: 'Authorized Signatory', name: 'Neuronix Technology', address: 'Bijapur, Karnataka' };
  for (const f of def.fields) if (f.fromCompany && !out[f.key]) out[f.key] = known[f.fromCompany] || '';
  return out;
}

module.exports = { sampleData };
