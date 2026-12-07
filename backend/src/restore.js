// Usage: npm run restore   (restores the latest backup from BACKUP_DIR into the configured database)
const { connectDB, disconnectDB } = require('./config/db');
const { restore } = require('./services/backup');

(async () => {
  await connectDB();
  const r = await restore();
  console.log(`Restored ${r.records} records and copied ${r.files} files.`);
  await disconnectDB();
})().catch((e) => { console.error(e.message); process.exit(1); });
