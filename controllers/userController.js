const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { sendEmail } = require('../services/emailService');

// Get user profile
const getUserProfile = async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Remove sensitive information
    const { password, resetToken, resetExpires, ...userProfile } = user;

    // Get organization info if applicable
    let organization = null;
    if (user.organizationId) {
      organization = db.getOrganizationById(user.organizationId);
    }

    res.json({
      success: true,
      user: {
        ...userProfile,
        organization
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user profile'
    });
  }
};

// Update user profile
const updateUserProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const userId = req.user.userId;
    const updates = req.body;

    // Remove fields that shouldn't be updated directly
    delete updates.password;
    delete updates.role;
    delete updates.status;
    delete updates.id;
    delete updates.createdAt;

    // Add update timestamp
    updates.updatedAt = new Date().toISOString();

    const success = db.updateUser(userId, updates);

    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Log profile update
    await logActivity({
      userId,
      action: 'profile_updated',
      details: { fields: Object.keys(updates) },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    // Get updated user
    const updatedUser = db.getUserById(userId);
    const { password, resetToken, resetExpires, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: userProfile
    });

  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update user profile'
    });
  }
};

// Update user preferences
const updateUserPreferences = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const userId = req.user.userId;
    const { preferences } = req.body;

    const user = db.getUserById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Update preferences
    const updatedPreferences = {
      ...user.metadata.preferences,
      ...preferences
    };

    const success = db.updateUser(userId, {
      'metadata.preferences': updatedPreferences,
      updatedAt: new Date().toISOString()
    });

    if (!success) {
      return res.status(500).json({
        success: false,
        error: 'Failed to update preferences'
      });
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
      success: true,
      message: 'Preferences updated successfully',
      preferences: updatedPreferences
    });

  } catch (error) {
    console.error('Update user preferences error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update user preferences'
    });
  }
};

// Get user activity log
const getUserActivity = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20, action, startDate, endDate } = req.query;

    // Get user's activity logs
    const logs = db.getAuditLogs({
      userId,
      action,
      startDate,
      endDate
    });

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
    console.error('Get user activity error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user activity'
    });
  }
};

// Get user notifications
const getUserNotifications = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20, unreadOnly = false } = req.query;

    // Get user's notifications
    let notifications = db.getDatabase().notifications.filter(n => 
      n.recipients.some(r => r.userId === userId)
    );

    if (unreadOnly === 'true') {
      notifications = notifications.filter(n => !n.read);
    }

    // Sort by date (newest first)
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedNotifications = notifications.slice(startIndex, endIndex);

    res.json({
      success: true,
      notifications: paginatedNotifications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: notifications.length,
        pages: Math.ceil(notifications.length / limit)
      }
    });

  } catch (error) {
    console.error('Get user notifications error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user notifications'
    });
  }
};

// Mark notification as read
const markNotificationRead = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { notificationId } = req.params;

    const dbData = db.getDatabase();
    const notification = dbData.notifications.find(n => n.id === notificationId);

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: 'Notification not found'
      });
    }

    // Check if user is recipient
    const recipient = notification.recipients.find(r => r.userId === userId);
    if (!recipient) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Mark as read
    recipient.read = true;
    recipient.readAt = new Date().toISOString();

    db.saveDatabase(dbData);

    res.json({
      success: true,
      message: 'Notification marked as read'
    });

  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to mark notification as read'
    });
  }
};

// Delete user account (self-deletion)
const deleteUser = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { password } = req.body;

    const user = db.getUserById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        error: 'Password is incorrect'
      });
    }

    // Soft delete - mark as deleted instead of removing
    const success = db.updateUser(userId, {
      status: 'deleted',
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (!success) {
      return res.status(500).json({
        success: false,
        error: 'Failed to delete account'
      });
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
      success: true,
      message: 'Account deleted successfully'
    });

  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete account'
    });
  }
};

// Get user dashboard data
const getUserDashboard = async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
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

    res.json({
      success: true,
      dashboard
    });

  } catch (error) {
    console.error('Get user dashboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user dashboard'
    });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
  updateUserPreferences,
  getUserActivity,
  getUserNotifications,
  markNotificationRead,
  deleteUser,
  getUserDashboard
};
