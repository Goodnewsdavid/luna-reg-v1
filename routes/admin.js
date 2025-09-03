const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, authorize } = require('../middleware/auth');
const { logActivity } = require('../services/auditService');
const { db } = require('../config/database');
const emailService = require('../services/emailService');

const router = express.Router();

// All admin routes require admin authentication
router.use(authenticateToken);
router.use(authorize(['admin']));

// Get system overview dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const dbData = db.getDatabase();
    
    // Calculate system statistics
    const stats = {
      users: {
        total: dbData.users?.length || 0,
        pending: dbData.users?.filter(u => u.status === 'pending').length || 0,
        active: dbData.users?.filter(u => u.status === 'active').length || 0,
        suspended: dbData.users?.filter(u => u.status === 'suspended').length || 0,
        byRole: {}
      },
      organizations: {
        total: dbData.organizations?.length || 0,
        centres: dbData.organizations?.filter(o => o.type === 'centre').length || 0,
        awardingBodies: dbData.organizations?.filter(o => o.type === 'awarding-body').length || 0,
        pending: dbData.organizations?.filter(o => o.status === 'pending').length || 0
      },
      payments: {
        total: dbData.payments?.length || 0,
        totalRevenue: dbData.payments?.reduce((sum, p) => sum + p.amount, 0) || 0,
        successful: dbData.payments?.filter(p => p.status === 'succeeded').length || 0,
        pending: dbData.payments?.filter(p => p.status === 'pending').length || 0,
        failed: dbData.payments?.filter(p => p.status === 'failed').length || 0
      },
      files: {
        total: dbData.files?.length || 0,
        totalSize: dbData.files?.reduce((sum, f) => sum + f.size, 0) || 0,
        byPurpose: {}
      },
      compliance: {
        total: dbData.compliance?.length || 0,
        pending: dbData.compliance?.filter(c => c.status === 'pending').length || 0,
        approved: dbData.compliance?.filter(c => c.status === 'approved').length || 0,
        flagged: dbData.compliance?.filter(c => c.status === 'flagged').length || 0
      }
    };

    // Calculate user statistics by role
    if (dbData.users) {
      dbData.users.forEach(user => {
        if (!stats.users.byRole[user.role]) {
          stats.users.byRole[user.role] = 0;
        }
        stats.users.byRole[user.role]++;
      });
    }

    // Calculate file statistics by purpose
    if (dbData.files) {
      dbData.files.forEach(file => {
        if (!stats.files.byPurpose[file.purpose]) {
          stats.files.byPurpose[file.purpose] = 0;
        }
        stats.files.byPurpose[file.purpose]++;
      });
    }

    // Get recent activity
    const recentActivity = dbData.auditLogs?.slice(-20).reverse() || [];

    // Get pending approvals
    const pendingApprovals = {
      users: dbData.users?.filter(u => u.status === 'pending').slice(0, 10) || [],
      organizations: dbData.organizations?.filter(o => o.status === 'pending').slice(0, 10) || []
    };

    res.json({
      success: true,
      dashboard: {
        stats,
        recentActivity,
        pendingApprovals,
        lastUpdated: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to load admin dashboard'
    });
  }
});

// Get all users with filtering and pagination
router.get('/users', async (req, res) => {
  try {
    const { 
      status, 
      role, 
      search, 
      page = 1, 
      limit = 20, 
      sortBy = 'createdAt', 
      sortOrder = 'desc' 
    } = req.query;

    const dbData = db.getDatabase();
    let users = dbData.users || [];

    // Apply filters
    if (status) {
      users = users.filter(u => u.status === status);
    }
    if (role) {
      users = users.filter(u => u.role === role);
    }
    if (search) {
      const searchLower = search.toLowerCase();
      users = users.filter(u => 
        u.firstName?.toLowerCase().includes(searchLower) ||
        u.lastName?.toLowerCase().includes(searchLower) ||
        u.email?.toLowerCase().includes(searchLower)
      );
    }

    // Sort users
    users.sort((a, b) => {
      const aValue = a[sortBy] || '';
      const bValue = b[sortBy] || '';
      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedUsers = users.slice(startIndex, endIndex);

    // Remove sensitive data
    const safeUsers = paginatedUsers.map(user => {
      const { password, resetToken, resetExpires, ...safeUser } = user;
      return safeUser;
    });

    res.json({
      success: true,
      users: safeUsers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: users.length,
        pages: Math.ceil(users.length / limit)
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve users'
    });
  }
});

// Approve user
router.post('/users/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const dbData = db.getDatabase();
    const userIndex = dbData.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = dbData.users[userIndex];
    
    if (user.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: 'User is not pending approval'
      });
    }

    // Update user status
    user.status = 'active';
    user.approvedAt = new Date().toISOString();
    user.approvedBy = req.user.userId;
    user.approvalNotes = notes || '';
    user.updatedAt = new Date().toISOString();

    db.saveDatabase(dbData);

    // Send approval email
    try {
      await emailService.sendAccountApprovalEmail(
        user.email,
        `${user.firstName} ${user.lastName}`,
        user.role,
        user.id
      );
    } catch (emailError) {
      console.error('Approval email error:', emailError);
    }

    // Log approval
    await logActivity({
      userId: req.user.userId,
      action: 'user_approved',
      details: {
        approvedUserId: id,
        userRole: user.role,
        notes: notes || ''
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'User approved successfully',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        approvedAt: user.approvedAt
      }
    });

  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to approve user'
    });
  }
});

// Reject user
router.post('/users/:id/reject', [
  body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Rejection reason is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { reason } = req.body;

    const dbData = db.getDatabase();
    const userIndex = dbData.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = dbData.users[userIndex];
    
    if (user.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: 'User is not pending approval'
      });
    }

    // Update user status
    user.status = 'rejected';
    user.rejectedAt = new Date().toISOString();
    user.rejectedBy = req.user.userId;
    user.rejectionReason = reason;
    user.updatedAt = new Date().toISOString();

    db.saveDatabase(dbData);

    // Send rejection email
    try {
      await emailService.sendNotificationEmail(
        user.email,
        `${user.firstName} ${user.lastName}`,
        'Account Application Rejected',
        `Your account application has been rejected. Reason: ${reason}. Please contact support if you have questions.`,
        null,
        user.id
      );
    } catch (emailError) {
      console.error('Rejection email error:', emailError);
    }

    // Log rejection
    await logActivity({
      userId: req.user.userId,
      action: 'user_rejected',
      details: {
        rejectedUserId: id,
        userRole: user.role,
        reason: reason
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'User rejected successfully'
    });

  } catch (error) {
    console.error('Reject user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reject user'
    });
  }
});

// Suspend user
router.post('/users/:id/suspend', [
  body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Suspension reason is required'),
  body('duration').optional().isInt({ min: 1, max: 365 }).withMessage('Duration must be between 1 and 365 days')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { reason, duration = 30 } = req.body;

    const dbData = db.getDatabase();
    const userIndex = dbData.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = dbData.users[userIndex];
    
    if (user.status === 'suspended') {
      return res.status(400).json({
        success: false,
        error: 'User is already suspended'
      });
    }

    // Calculate suspension end date
    const suspensionEndDate = new Date();
    suspensionEndDate.setDate(suspensionEndDate.getDate() + parseInt(duration));

    // Update user status
    user.status = 'suspended';
    user.suspendedAt = new Date().toISOString();
    user.suspendedBy = req.user.userId;
    user.suspensionReason = reason;
    user.suspensionDuration = parseInt(duration);
    user.suspensionEndDate = suspensionEndDate.toISOString();
    user.updatedAt = new Date().toISOString();

    db.saveDatabase(dbData);

    // Send suspension email
    try {
      await emailService.sendNotificationEmail(
        user.email,
        `${user.firstName} ${user.lastName}`,
        'Account Suspended',
        `Your account has been suspended for ${duration} days. Reason: ${reason}. Your account will be automatically reactivated on ${suspensionEndDate.toLocaleDateString()}.`,
        null,
        user.id
      );
    } catch (emailError) {
      console.error('Suspension email error:', emailError);
    }

    // Log suspension
    await logActivity({
      userId: req.user.userId,
      action: 'user_suspended',
      details: {
        suspendedUserId: id,
        userRole: user.role,
        reason: reason,
        duration: duration
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'User suspended successfully',
      suspensionEndDate: suspensionEndDate.toISOString()
    });

  } catch (error) {
    console.error('Suspend user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to suspend user'
    });
  }
});

// Reactivate user
router.post('/users/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;

    const dbData = db.getDatabase();
    const userIndex = dbData.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = dbData.users[userIndex];
    
    if (user.status !== 'suspended') {
      return res.status(400).json({
        success: false,
        error: 'User is not suspended'
      });
    }

    // Update user status
    user.status = 'active';
    user.reactivatedAt = new Date().toISOString();
    user.reactivatedBy = req.user.userId;
    user.updatedAt = new Date().toISOString();

    // Clear suspension data
    delete user.suspendedAt;
    delete user.suspendedBy;
    delete user.suspensionReason;
    delete user.suspensionDuration;
    delete user.suspensionEndDate;

    db.saveDatabase(dbData);

    // Send reactivation email
    try {
      await emailService.sendNotificationEmail(
        user.email,
        `${user.firstName} ${user.lastName}`,
        'Account Reactivated',
        'Your account has been reactivated and you can now access the platform again.',
        null,
        user.id
      );
    } catch (emailError) {
      console.error('Reactivation email error:', emailError);
    }

    // Log reactivation
    await logActivity({
      userId: req.user.userId,
      action: 'user_reactivated',
      details: {
        reactivatedUserId: id,
        userRole: user.role
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'User reactivated successfully'
    });

  } catch (error) {
    console.error('Reactivate user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reactivate user'
    });
  }
});

// Get system audit logs
router.get('/audit-logs', async (req, res) => {
  try {
    const { 
      userId, 
      action, 
      startDate, 
      endDate, 
      page = 1, 
      limit = 50 
    } = req.query;

    const dbData = db.getDatabase();
    let logs = dbData.auditLogs || [];

    // Apply filters
    if (userId) {
      logs = logs.filter(l => l.userId === userId);
    }
    if (action) {
      logs = logs.filter(l => l.action === action);
    }
    if (startDate) {
      logs = logs.filter(l => new Date(l.timestamp) >= new Date(startDate));
    }
    if (endDate) {
      logs = logs.filter(l => new Date(l.timestamp) <= new Date(endDate));
    }

    // Sort by timestamp (newest first)
    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedLogs = logs.slice(startIndex, endIndex);

    res.json({
      success: true,
      logs: paginatedLogs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: logs.length,
        pages: Math.ceil(logs.length / limit)
      }
    });

  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve audit logs'
    });
  }
});

// Get system settings
router.get('/settings', async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const settings = dbData.systemSettings || {};

    res.json({
      success: true,
      settings
    });

  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve system settings'
    });
  }
});

// Update system settings
router.put('/settings', [
  body('maintenanceMode').optional().isBoolean(),
  body('features').optional().isObject(),
  body('emailNotifications').optional().isBoolean(),
  body('aiSupport').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const updates = req.body;
    const dbData = db.getDatabase();

    if (!dbData.systemSettings) {
      dbData.systemSettings = {};
    }

    // Update settings
    Object.assign(dbData.systemSettings, updates, {
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.userId
    });

    db.saveDatabase(dbData);

    // Log settings update
    await logActivity({
      userId: req.user.userId,
      action: 'system_settings_updated',
      details: {
        updates: Object.keys(updates)
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'System settings updated successfully',
      settings: dbData.systemSettings
    });

  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update system settings'
    });
  }
});

// Get payment statistics
router.get('/payments/stats', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dbData = db.getDatabase();
    let payments = dbData.payments || [];

    // Apply date filters
    if (startDate) {
      payments = payments.filter(p => new Date(p.createdAt) >= new Date(startDate));
    }
    if (endDate) {
      payments = payments.filter(p => new Date(p.createdAt) <= new Date(endDate));
    }

    const stats = {
      total: payments.length,
      totalRevenue: payments.reduce((sum, p) => sum + p.amount, 0),
      successful: payments.filter(p => p.status === 'succeeded').length,
      failed: payments.filter(p => p.status === 'failed').length,
      pending: payments.filter(p => p.status === 'pending').length,
      refunded: payments.filter(p => p.status === 'refunded').length,
      byServiceType: {},
      byMonth: {}
    };

    // Group by service type
    payments.forEach(payment => {
      const serviceType = payment.serviceType || 'unknown';
      if (!stats.byServiceType[serviceType]) {
        stats.byServiceType[serviceType] = { count: 0, amount: 0 };
      }
      stats.byServiceType[serviceType].count++;
      stats.byServiceType[serviceType].amount += payment.amount;
    });

    // Group by month
    payments.forEach(payment => {
      const month = new Date(payment.createdAt).toISOString().substring(0, 7);
      if (!stats.byMonth[month]) {
        stats.byMonth[month] = { count: 0, amount: 0 };
      }
      stats.byMonth[month].count++;
      stats.byMonth[month].amount += payment.amount;
    });

    res.json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('Get payment stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve payment statistics'
    });
  }
});

// Send system-wide notification
router.post('/notifications/broadcast', [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Title is required'),
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message is required'),
  body('targetRoles').optional().isArray().withMessage('Target roles must be an array'),
  body('targetUsers').optional().isArray().withMessage('Target users must be an array')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { title, message, targetRoles, targetUsers } = req.body;
    const dbData = db.getDatabase();
    let recipients = [];

    if (targetUsers && targetUsers.length > 0) {
      // Send to specific users
      recipients = dbData.users.filter(u => targetUsers.includes(u.id));
    } else if (targetRoles && targetRoles.length > 0) {
      // Send to users with specific roles
      recipients = dbData.users.filter(u => targetRoles.includes(u.role));
    } else {
      // Send to all active users
      recipients = dbData.users.filter(u => u.status === 'active');
    }

    let sentCount = 0;
    let failedCount = 0;

    // Send emails to recipients
    for (const user of recipients) {
      try {
        await emailService.sendNotificationEmail(
          user.email,
          `${user.firstName} ${user.lastName}`,
          title,
          message,
          null,
          user.id
        );
        sentCount++;
      } catch (emailError) {
        console.error(`Failed to send notification to ${user.email}:`, emailError);
        failedCount++;
      }
    }

    // Log broadcast
    await logActivity({
      userId: req.user.userId,
      action: 'notification_broadcast',
      details: {
        title,
        message,
        targetRoles,
        targetUsers,
        sentCount,
        failedCount,
        totalRecipients: recipients.length
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Notification broadcast completed',
      stats: {
        totalRecipients: recipients.length,
        sentCount,
        failedCount
      }
    });

  } catch (error) {
    console.error('Broadcast notification error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to broadcast notification'
    });
  }
});

module.exports = router;