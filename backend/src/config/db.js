const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  let uri = env.mongoUri;
  if (!uri) {
    if (env.isProd) throw new Error('MONGODB_URI must be set in production');
    // Development convenience: spin up a throw-away in-memory MongoDB.
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = require('path').join(env.storageDir, 'devdb');
    require('fs').mkdirSync(dbPath, { recursive: true });
    // Persistent local dev database (stored in storage/devdb); first start may download MongoDB.
    memoryServer = await MongoMemoryServer.create({ instance: { dbName: 'neuronix_admin', dbPath, storageEngine: 'wiredTiger', port: 27018, launchTimeout: 120000 } });
    uri = memoryServer.getUri();
    console.warn('[db] MONGODB_URI not set: using a local development database in storage/devdb.');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('[db] connected');
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDB, disconnectDB };
