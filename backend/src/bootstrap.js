const fs = require('fs');
const path = require('path');
const env = require('./config/env');
const { AdminUser, DocumentTemplate } = require('./models');
const engine = require('./services/templateEngine');
const { getCompany } = require('./services/context');

const BUILTINS = [
  { category: 'quotation', name: 'Neuronix Quotation (GST)', file: 'quotation.html', description: 'Reference quotation layout with GST breakup, payment schedule and terms.' },
  { category: 'internshipLetter', name: 'Neuronix Internship Letter', file: 'internship-letter.html', description: 'Letterhead internship offer / confirmation letter.' },
  { category: 'internshipCertificate', name: 'Neuronix Internship Certificate', file: 'certificate.html', description: 'Bordered completion certificate with seal and verification QR.' },
  { category: 'offerLetter', name: 'Neuronix Offer Letter', file: 'offer-letter.html', description: 'Letterhead employment offer letter.' },
  { category: 'proposal', name: 'Neuronix Proposal', file: 'proposal.html', description: 'Branded proposal with header band, training tracks table and signature block.' },
  { category: 'mou', name: 'Neuronix MOU', file: 'mou.html', description: 'Structured MOU with clauses and signature blocks.' },
];

/** Create the first admin (if none) and register the built-in templates. Safe to run on every start. */
async function bootstrap() {
  await getCompany();
  if (!(await AdminUser.exists({}))) {
    let pw = env.adminPassword;
    if (!pw) {
      if (env.isProd) throw new Error('Set ADMIN_PASSWORD in .env to create the first admin account');
      pw = 'ChangeMe@12345';
    }
    await AdminUser.create({ name: env.adminName, email: env.adminEmail, passwordHash: await AdminUser.hash(pw) });
    console.log(`[bootstrap] created admin ${env.adminEmail}${env.adminPassword ? '' : ' (default dev password: ChangeMe@12345)'}`);
  }
  for (const b of BUILTINS) {
    const src = fs.readFileSync(path.join(engine.BUILTIN_DIR, b.file), 'utf8');
    const existing = await DocumentTemplate.findOne({ builtinFile: b.file });
    const info = { placeholders: engine.detectHtmlPlaceholders(src), orientation: engine.detectOrientation(src) };
    if (existing) { Object.assign(existing, info); await existing.save(); continue; }
    const first = !(await DocumentTemplate.exists({ category: b.category }));
    await DocumentTemplate.create({ name: b.name, description: b.description, category: b.category, engine: 'html', builtinFile: b.file, isBuiltin: true, isDefault: first, ...info });
  }
}

module.exports = { bootstrap };
