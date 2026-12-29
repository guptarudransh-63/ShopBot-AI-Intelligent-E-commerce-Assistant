const { AuditLog } = require('../models');

async function logAudit({ req, actor, actorRole, action, resourceType, resourceId = '', details = {} }) {
  try {
    await AuditLog.create({
      actor: actor || req?.user?._id || null,
      actorRole: actorRole || req?.user?.role || 'system',
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      details,
      ipAddress: req?.ip || '',
      userAgent: req?.get ? req.get('user-agent') || '' : '',
    });
  } catch {
    // Audit logging must never crash primary request flow
  }
}

module.exports = { logAudit };
