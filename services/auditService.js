const { db } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

// Log user activity for audit trail
const logActivity = async (activityData) => {
  try {
    const {
      userId,
      action,
      details = {},
      ip,
      userAgent,
      resourceId = null,
      resourceType = null,
      severity = 'info'
    } = activityData;

    const auditLog = {
      id: uuidv4(),
      userId,
      action,
      details,
      ip,
      userAgent,
      resourceId,
      resourceType,
      severity,
      timestamp: new Date().toISOString(),
      sessionId: null // Will be populated if available
    };

    // Add to audit logs
    db.createAuditLog(auditLog);

    // Log to console in development
    if (process.env.NODE_ENV !== 'production') {
      console.log(`📝 Audit Log: ${action} by user ${userId}`, {
        details,
        ip,
        timestamp: auditLog.timestamp
      });
    }

    return auditLog;
  } catch (error) {
    console.error('Audit logging error:', error);
    // Don't throw error to avoid breaking the main flow
  }
};

// Log system events
const logSystemEvent = async (eventData) => {
  try {
    const {
      event,
      details = {},
      severity = 'info',
      component = 'system'
    } = eventData;

    const systemLog = {
      id: uuidv4(),
      userId: null,
      action: `system_${event}`,
      details,
      ip: null,
      userAgent: null,
      resourceId: null,
      resourceType: component,
      severity,
      timestamp: new Date().toISOString(),
      sessionId: null
    };

    db.createAuditLog(systemLog);

    if (process.env.NODE_ENV !== 'production') {
      console.log(`🔧 System Event: ${event}`, {
        details,
        severity,
        timestamp: systemLog.timestamp
      });
    }

    return systemLog;
  } catch (error) {
    console.error('System event logging error:', error);
  }
};

// Log security events
const logSecurityEvent = async (securityData) => {
  try {
    const {
      event,
      details = {},
      ip,
      userAgent,
      userId = null,
      severity = 'warning'
    } = securityData;

    const securityLog = {
      id: uuidv4(),
      userId,
      action: `security_${event}`,
      details,
      ip,
      userAgent,
      resourceId: null,
      resourceType: 'security',
      severity,
      timestamp: new Date().toISOString(),
      sessionId: null
    };

    db.createAuditLog(securityLog);

    // Always log security events
    console.warn(`🚨 Security Event: ${event}`, {
      details,
      ip,
      userId,
      severity,
      timestamp: securityLog.timestamp
    });

    return securityLog;
  } catch (error) {
    console.error('Security event logging error:', error);
  }
};

// Get audit logs with filtering
const getAuditLogs = (filters = {}) => {
  return db.getAuditLogs(filters);
};

// Get user activity summary
const getUserActivitySummary = (userId, days = 30) => {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const logs = db.getAuditLogs({
    userId,
    startDate: startDate.toISOString()
  });

  const summary = {
    totalActivities: logs.length,
    activitiesByType: {},
    activitiesByDay: {},
    lastActivity: logs.length > 0 ? logs[0].timestamp : null,
    securityEvents: logs.filter(log => log.action.startsWith('security_')).length
  };

  // Group by activity type
  logs.forEach(log => {
    const action = log.action;
    summary.activitiesByType[action] = (summary.activitiesByType[action] || 0) + 1;
  });

  // Group by day
  logs.forEach(log => {
    const day = log.timestamp.split('T')[0];
    summary.activitiesByDay[day] = (summary.activitiesByDay[day] || 0) + 1;
  });

  return summary;
};

// Get system health metrics
const getSystemHealthMetrics = () => {
  const logs = db.getAuditLogs({
    startDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // Last 24 hours
  });

  const metrics = {
    totalEvents: logs.length,
    eventsBySeverity: {},
    eventsByType: {},
    errorRate: 0,
    securityEvents: 0,
    userActivities: 0
  };

  logs.forEach(log => {
    // Count by severity
    metrics.eventsBySeverity[log.severity] = (metrics.eventsBySeverity[log.severity] || 0) + 1;
    
    // Count by type
    const type = log.action.split('_')[0];
    metrics.eventsByType[type] = (metrics.eventsByType[type] || 0) + 1;
    
    // Count specific types
    if (log.action.startsWith('security_')) {
      metrics.securityEvents++;
    }
    if (log.userId) {
      metrics.userActivities++;
    }
  });

  // Calculate error rate
  const errorCount = metrics.eventsBySeverity.error || 0;
  metrics.errorRate = logs.length > 0 ? (errorCount / logs.length * 100).toFixed(2) : 0;

  return metrics;
};

// Clean up old audit logs (retention policy)
const cleanupAuditLogs = (retentionDays = 365) => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const dbData = require('../config/database').getDatabase();
    const originalCount = dbData.auditLogs.length;
    
    dbData.auditLogs = dbData.auditLogs.filter(log => 
      new Date(log.timestamp) > cutoffDate
    );

    const removedCount = originalCount - dbData.auditLogs.length;
    
    if (removedCount > 0) {
      require('../config/database').saveDatabase(dbData);
      console.log(`🧹 Cleaned up ${removedCount} old audit logs (older than ${retentionDays} days)`);
    }

    return removedCount;
  } catch (error) {
    console.error('Audit log cleanup error:', error);
    return 0;
  }
};

module.exports = {
  logActivity,
  logSystemEvent,
  logSecurityEvent,
  getAuditLogs,
  getUserActivitySummary,
  getSystemHealthMetrics,
  cleanupAuditLogs
};
