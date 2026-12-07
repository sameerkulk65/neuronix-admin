// Optional: load clearly-marked SAMPLE documents for development. Never run against production data.
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { bootstrap } = require('./bootstrap');
const { AdminUser } = require('./models');
const svc = require('./services/documentService');
const { sampleData } = require('./services/sample');
const { docTypes } = require('./config/docTypes');

(async () => {
  if (env.isProd) throw new Error('Refusing to seed sample data in production');
  await connectDB(); await bootstrap();
  const admin = await AdminUser.findOne({});
  for (const def of Object.values(docTypes)) {
    const data = sampleData(def); delete data.documentNumber;
    const { reg } = await svc.create(def.key, data, { userId: admin._id });
    console.log('created sample', reg.documentNumber);
  }
  await disconnectDB();
})().catch((e) => { console.error(e); process.exit(1); });
