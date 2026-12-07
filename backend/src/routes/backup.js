const router = require('express').Router();
const backup = require('../services/backup');
const { wrap } = require('../middleware/error');
const { audit } = require('../services/audit');

router.get('/', (req, res) => res.json(backup.status()));
router.post('/', wrap(async (req, res) => {
  const s = await backup.runBackup();
  await audit(req, 'backup.run', 'Backup', null, `Backup completed (${s.lastRecords} records, ${s.lastFiles} files copied)`);
  res.json(s);
}));

module.exports = router;
