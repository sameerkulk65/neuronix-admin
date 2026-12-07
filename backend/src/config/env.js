require('dotenv').config();
const path = require('path');

const isProd = process.env.NODE_ENV === 'production';

const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpires: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  publicUrl: (process.env.PUBLIC_URL || 'http://localhost:5000').replace(/\/$/, ''),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@neuronix.local').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Administrator',
  chromePath: process.env.CHROME_PATH || '',
  sofficePath: process.env.SOFFICE_PATH || '',
  storageDir: path.resolve(process.env.STORAGE_DIR || path.join(__dirname, '../../storage')),
  backupDir: path.resolve(process.env.BACKUP_DIR || path.join(__dirname, '../../../backups')),
  backupKeep: Number(process.env.BACKUP_KEEP) || 14,
  backupEnabled: process.env.BACKUP_ENABLED !== 'false',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 8,
};

if (!env.jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET must be set in production');
  env.jwtSecret = 'dev-only-secret-change-me';
  console.warn('[env] JWT_SECRET not set, using an insecure development secret.');
}

module.exports = env;
