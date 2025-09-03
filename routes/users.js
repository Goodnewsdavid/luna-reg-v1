const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');

const router = express.Router();

// Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = db.getUserById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Remove sensitive data
    const { password, ...userProfile } = user;
    
    res.json({
      user: userProfile
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, [
  body('firstName').optional().trim().isLength({ min: 2, max: 50 }),
  body('lastName').optional().trim().isLength({ min: 2, max: 50 }),
  body('phone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const updates = req.body;
    const success = db.updateUser(req.user.userId, updates);

    if (success) {
      await logActivity({
        userId: req.user.userId,
        action: 'profile_updated',
        details: { fields: Object.keys(updates) },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({ message: 'Profile updated successfully' });
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change password
router.put('/change-password', authenticateToken, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;
    const user = db.getUserById(req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const bcrypt = require('bcryptjs');
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    const success = db.updateUser(req.user.userId, { password: hashedPassword });

    if (success) {
      await logActivity({
        userId: req.user.userId,
        action: 'password_changed',
        details: {},
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({ message: 'Password changed successfully' });
    } else {
      res.status(500).json({ error: 'Failed to update password' });
    }
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Get user notifications
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = db.getNotifications(req.user.userId);
    res.json({ notifications });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Failed to get notifications' });
  }
});

// Mark notification as read
router.put('/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const success = db.markNotificationAsRead(id);

    if (success) {
      res.json({ message: 'Notification marked as read' });
    } else {
      res.status(404).json({ error: 'Notification not found' });
    }
  } catch (error) {
    console.error('Mark notification error:', error);
    res.status(500).json({ error: 'Failed to mark notification' });
  }
});

// Get user activity log
router.get('/activity', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const logs = db.getAuditLogs({ userId: req.user.userId });

    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedLogs = logs.slice(startIndex, endIndex);

    res.json({
      logs: paginatedLogs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: logs.length,
        pages: Math.ceil(logs.length / limit)
      }
    });
  } catch (error) {
    console.error('Get activity error:', error);
    res.status(500).json({ error: 'Failed to get activity log' });
  }
});

// Get user dashboard
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const dashboard = {
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        status: user.status,
        lastLogin: user.lastLogin
      },
      stats: {},
      recentActivity: [],
      notifications: [],
      quickActions: []
    };

    // Get role-specific dashboard data
    switch (user.role) {
      case 'admin':
        dashboard.stats = {
          totalUsers: db.getDatabase().users.length,
          totalOrganizations: db.getDatabase().organizations.length,
          pendingApprovals: db.getDatabase().users.filter(u => u.status === 'pending').length
        };
        dashboard.quickActions = [
          { name: 'Approve Users', url: '/admin/users', icon: 'users' },
          { name: 'System Settings', url: '/admin/settings', icon: 'settings' },
          { name: 'View Reports', url: '/admin/reports', icon: 'chart' }
        ];
        break;

      case 'centre':
        const centres = db.getCentres().filter(c => c.organizationId === user.organizationId);
        dashboard.stats = {
          totalCentres: centres.length,
          approvedCentres: centres.filter(c => c.status === 'approved').length,
          pendingInspections: db.getComplianceRecords().filter(c => c.organizationId === user.organizationId && c.status === 'pending').length
        };
        dashboard.quickActions = [
          { name: 'Manage Centres', url: '/centre/centres', icon: 'building' },
          { name: 'Compliance', url: '/centre/compliance', icon: 'shield' },
          { name: 'Reports', url: '/centre/reports', icon: 'file-text' }
        ];
        break;

      case 'awarding-body':
        const qualifications = db.getQualifications().filter(q => q.awardingBodyId === user.organizationId);
        dashboard.stats = {
          totalQualifications: qualifications.length,
          approvedQualifications: qualifications.filter(q => q.status === 'approved').length,
          pendingApprovals: qualifications.filter(q => q.status === 'pending').length
        };
        dashboard.quickActions = [
          { name: 'Manage Qualifications', url: '/awarding-body/qualifications', icon: 'award' },
          { name: 'Create New', url: '/awarding-body/qualifications/new', icon: 'plus' },
          { name: 'Reports', url: '/awarding-body/reports', icon: 'bar-chart' }
        ];
        break;

      default:
        dashboard.quickActions = [
          { name: 'View Profile', url: '/profile', icon: 'user' },
          { name: 'Settings', url: '/settings', icon: 'settings' }
        ];
    }

    // Get recent activity (last 10 actions)
    const recentLogs = db.getAuditLogs({ userId }).slice(0, 10);
    dashboard.recentActivity = recentLogs.map(log => ({
      action: log.action,
      timestamp: log.timestamp,
      details: log.details
    }));

    // Get unread notifications
    const notifications = db.getDatabase().notifications.filter(n => 
      n.recipients.some(r => r.userId === userId && !r.read)
    );
    dashboard.notifications = notifications.slice(0, 5);

    res.json({ dashboard });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ error: 'Failed to get dashboard' });
  }
});

// Update user preferences
router.put('/preferences', authenticateToken, [
  body('preferences').isObject().withMessage('Preferences must be an object'),
  body('preferences.notifications').optional().isBoolean(),
  body('preferences.emailUpdates').optional().isBoolean(),
  body('preferences.accessibility').optional().isIn(['standard', 'enhanced', 'high-contrast'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { preferences } = req.body;
    const userId = req.user.userId;

    const user = db.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update preferences
    const updatedPreferences = {
      ...user.profile.preferences,
      ...preferences
    };

    const success = db.updateUser(userId, {
      'profile.preferences': updatedPreferences,
      updatedAt: new Date().toISOString()
    });

    if (!success) {
      return res.status(500).json({ error: 'Failed to update preferences' });
    }

    // Log preferences update
    await logActivity({
      userId,
      action: 'preferences_updated',
      details: { preferences: Object.keys(preferences) },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Preferences updated successfully',
      preferences: updatedPreferences
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({ error: 'Failed to update preferences' });
  }
});

// Delete user account (self-deletion)
router.delete('/account', authenticateToken, [
  body('password').notEmpty().withMessage('Password is required for account deletion')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { password } = req.body;
    const userId = req.user.userId;

    const user = db.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify password
    const bcrypt = require('bcryptjs');
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ error: 'Password is incorrect' });
    }

    // Soft delete - mark as deleted instead of removing
    const success = db.updateUser(userId, {
      status: 'deleted',
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (!success) {
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    // Log account deletion
    await logActivity({
      userId,
      action: 'account_deleted',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// Get user organizations
router.get('/organizations', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get organizations based on user role
    let organizations = [];
    if (user.organizationId) {
      const org = db.getOrganizationById(user.organizationId);
      if (org) {
        organizations = [org];
      }
    } else if (user.role === 'admin') {
      // Admin can see all organizations
      organizations = db.getDatabase().organizations;
    }

    res.json({ organizations });
  } catch (error) {
    console.error('Get organizations error:', error);
    res.status(500).json({ error: 'Failed to get organizations' });
  }
});

// Create organization (for centres and awarding bodies)
router.post('/organizations', authenticateToken, [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Organization name must be 2-100 characters'),
  body('type').isIn(['centre', 'awarding-body']).withMessage('Organization type must be centre or awarding-body'),
  body('contactEmail').isEmail().withMessage('Valid contact email is required'),
  body('phone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if user can create organizations
    if (!['centre', 'awarding-body', 'admin'].includes(user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const { name, type, contactEmail, phone, address } = req.body;

    // Create organization
    const organizationId = require('uuid').v4();
    const organization = {
      id: organizationId,
      name,
      type,
      contactEmail,
      phone,
      address,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const success = db.createOrganization(organization);

    if (success) {
      // Update user's organization ID
      db.updateUser(userId, { organizationId });

      // Log organization creation
      await logActivity({
        userId,
        action: 'organization_created',
        details: { organizationId, name, type },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        message: 'Organization created successfully',
        organization
      });
    } else {
      res.status(500).json({ error: 'Failed to create organization' });
    }
  } catch (error) {
    console.error('Create organization error:', error);
    res.status(500).json({ error: 'Failed to create organization' });
  }
});

// Update organization
router.put('/organizations/:id', authenticateToken, [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('contactEmail').optional().isEmail(),
  body('phone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check permissions
    if (user.role !== 'admin' && user.organizationId !== id) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const updates = req.body;
    const success = db.updateOrganization(id, updates);

    if (success) {
      // Log organization update
      await logActivity({
        userId,
        action: 'organization_updated',
        details: { organizationId: id, fields: Object.keys(updates) },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({ message: 'Organization updated successfully' });
    } else {
      res.status(404).json({ error: 'Organization not found' });
    }
  } catch (error) {
    console.error('Update organization error:', error);
    res.status(500).json({ error: 'Failed to update organization' });
  }
});

// Delete organization (admin only)
router.delete('/organizations/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Only admin can delete organizations
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Check if organization exists
    const organization = db.getOrganizationById(id);
    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    // Soft delete - mark as deleted
    const success = db.updateOrganization(id, {
      status: 'deleted',
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (success) {
      // Log organization deletion
      await logActivity({
        userId,
        action: 'organization_deleted',
        details: { organizationId: id, name: organization.name },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({ message: 'Organization deleted successfully' });
    } else {
      res.status(500).json({ error: 'Failed to delete organization' });
    }
  } catch (error) {
    console.error('Delete organization error:', error);
    res.status(500).json({ error: 'Failed to delete organization' });
  }
});

module.exports = router;
