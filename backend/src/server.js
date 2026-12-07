const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const { bootstrap } = require('./bootstrap');
const pdf = require('./services/pdf');

(async () => {
  await connectDB();
  await bootstrap();
  const server = createApp().listen(env.port, () => console.log(`[server] http://localhost:${env.port}`));
  require('./services/backup').schedule();
  const stop = async () => { server.close(); await pdf.closeBrowser(); await disconnectDB(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch((e) => { console.error(e); process.exit(1); });
