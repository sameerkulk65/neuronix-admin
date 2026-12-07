const { AuditLog } = require('../models');

async function audit(req, action, entity, entityId, summary, meta) {
  try {
    await AuditLog.create({
      user: req.user?._id, userEmail: req.user?.email,
      action, entity, entityId: entityId ? String(entityId) : undefined, summary, meta,
      ip: req.ip,
    });
  } catch (e) {
    console.error('[audit] failed to write', e.message);
  }
}

module.exports = { audit };
