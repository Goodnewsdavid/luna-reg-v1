const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { sendEmail } = require('../services/emailService');
const { v4: uuidv4 } = require('uuid');

// Generate JWT token
const generateToken = (userId, role, organizationId) => {
  return jwt.sign(
    { userId, role, organizationId },
    process.env.JWT_SECRET || 'luna-sen-regulator-secret-key-2024',
    { expiresIn: '24h' }
  );
};

// Register new user
const registerUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const {
      firstName,
      lastName,
      email,
      password,
      role,
      organizationName,
      organizationType,
      phone,
      address
    } = req.body;

    // Check if user already exists
    const existingUser = db.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create organization if needed
    let organizationId = null;
    if (organizationName && organizationType) {
      organizationId = uuidv4();
      const organization = {
        id: organizationId,
        name: organizationName,
        type: organizationType,
        contactEmail: email,
        phone,
        address,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.createOrganization(organization);
    }

    // Create user
    const userId = uuidv4();
    const user = {
      id: userId,
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role,
      organizationId,
      status: 'pending',
      phone,
      address,
      lastLogin: null,
      loginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: {
        senSpecializations: [],
        preferences: {
          notifications: true,
          emailUpdates: true,
          accessibility: 'standard'
        }
      }
    };

    const success = db.createUser(user);
    if (!success) {
      return res.status(500).json({
        success: false,
        error: 'Failed to create user account'
      });
    }

    // Log registration
    await logActivity({
      userId,
      action: 'user_registered',
      details: { role, organizationId },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    // Send welcome email
    try {
      await sendEmail({
        to: email,
        subject: 'Welcome to LUNA SEN Regulator - Account Created',
        template: 'welcome',
        data: {
          firstName,
          role,
          status: 'pending'
        }
      });
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
    }

    res.status(201).json({
      success: true,
      message: 'Account created successfully. Please wait for admin approval.',
      user: {
        id: userId,
        firstName,
        lastName,
        email,
        role,
        status: 'pending'
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during registration'
    });
  }
};

// Login user
const loginUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, password } = req.body;

    // Get user
    const user = db.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Check if account is locked
    if (user.lockedUntil && new Date() < new Date(user.lockedUntil)) {
      return res.status(423).json({
        success: false,
        error: 'Account temporarily locked due to too many failed login attempts'
      });
    }

    // Check if account is active
    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        error: `Account is ${user.status}. Please contact administrator.`
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      // Increment login attempts
      const attempts = (user.loginAttempts || 0) + 1;
      const updateData = { loginAttempts: attempts };

      // Lock account after 5 failed attempts
      if (attempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 minutes
      }

      db.updateUser(user.id, updateData);

      await logActivity({
        userId: user.id,
        action: 'login_failed',
        details: { attempts, ip: req.ip },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Reset login attempts on successful login
    db.updateUser(user.id, {
      loginAttempts: 0,
      lockedUntil: null,
      lastLogin: new Date().toISOString()
    });

    // Generate token
    const token = generateToken(user.id, user.role, user.organizationId);

    // Log successful login
    await logActivity({
      userId: user.id,
      action: 'login_success',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        status: user.status,
        lastLogin: user.lastLogin
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during login'
    });
  }
};

// Logout user
const logoutUser = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Log logout
    await logActivity({
      userId,
      action: 'logout',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during logout'
    });
  }
};

// Forgot password
const forgotPassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email } = req.body;

    const user = db.getUserByEmail(email);
    if (!user) {
      // Don't reveal if email exists
      return res.json({
        success: true,
        message: 'If the email exists, a password reset link has been sent'
      });
    }

    // Generate reset token
    const resetToken = uuidv4();
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    // Update user with reset token
    db.updateUser(user.id, {
      resetToken,
      resetExpires
    });

    // Send reset email
    try {
      await sendEmail({
        to: email,
        subject: 'LUNA SEN Regulator - Password Reset Request',
        template: 'password-reset',
        data: {
          firstName: user.firstName,
          resetToken,
          resetUrl: `${process.env.BASE_URL || 'http://localhost:3000'}/auth/reset-password?token=${resetToken}`
        }
      });
    } catch (emailError) {
      console.error('Password reset email failed:', emailError);
    }

    // Log password reset request
    await logActivity({
      userId: user.id,
      action: 'password_reset_requested',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'If the email exists, a password reset link has been sent'
    });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during password reset request'
    });
  }
};

// Reset password
const resetPassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { token, newPassword } = req.body;

    // Find user by reset token
    const users = db.getDatabase().users;
    const user = users.find(u => u.resetToken === token && u.resetExpires > new Date().toISOString());

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token'
      });
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update user password and clear reset token
    db.updateUser(user.id, {
      password: hashedPassword,
      resetToken: null,
      resetExpires: null,
      loginAttempts: 0,
      lockedUntil: null
    });

    // Log password reset
    await logActivity({
      userId: user.id,
      action: 'password_reset_completed',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Password reset successfully'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during password reset'
    });
  }
};

// Change password (authenticated user)
const changePassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    const user = db.getUserById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        error: 'Current password is incorrect'
      });
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    db.updateUser(userId, {
      password: hashedPassword,
      updatedAt: new Date().toISOString()
    });

    // Log password change
    await logActivity({
      userId,
      action: 'password_changed',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during password change'
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  forgotPassword,
  resetPassword,
  changePassword
};
