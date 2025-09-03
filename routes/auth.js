const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');
const { sendEmail } = require('../services/emailService');
const { logActivity } = require('../services/auditService');

const router = express.Router();

// JWT Secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'luna-sen-regulator-secret-key-2024';

// Validation middleware
const validateRegistration = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/),
  body('firstName').trim().isLength({ min: 2, max: 50 }),
  body('lastName').trim().isLength({ min: 2, max: 50 }),
  body('role').isIn(['centre', 'awarding-body', 'admin', 'learner']),
  body('organizationName').optional().trim().isLength({ min: 2, max: 100 })
];

const validateLogin = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
];

// Register new user
router.post('/register', validateRegistration, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, password, firstName, lastName, role, organizationName } = req.body;
    const db = getDatabase();

    // Check if user already exists
    const existingUser = db.users.find(user => user.email === email);
    if (existingUser) {
      return res.status(409).json({
        error: 'User already exists with this email address'
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user object
    const userId = uuidv4();
    const newUser = {
      id: userId,
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role,
      organizationName: organizationName || null,
      organizationId: null,
      status: 'pending', // pending, active, suspended, rejected
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastLogin: null,
      profile: {
        phone: null,
        address: null,
        preferences: {
          notifications: true,
          emailUpdates: true
        }
      },
      permissions: getDefaultPermissions(role)
    };

    // Add to database
    db.users.push(newUser);

    // Create organization if needed
    if (role === 'centre' || role === 'awarding-body') {
      const orgId = uuidv4();
      const organization = {
        id: orgId,
        name: organizationName,
        type: role,
        status: 'pending',
        createdAt: new Date().toISOString(),
        contactEmail: email,
        address: null,
        registrationNumber: null,
        complianceStatus: 'pending'
      };
      
      db.organizations.push(organization);
      newUser.organizationId = orgId;
    }

    // Generate email verification token
    const verificationToken = uuidv4();
    db.emailVerifications.push({
      userId,
      token: verificationToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
      createdAt: new Date().toISOString()
    });

    // Send verification email
    await sendEmail({
      to: email,
      subject: 'Verify your LUNA SEN Regulator account',
      template: 'email-verification',
      data: {
        firstName,
        verificationLink: `${process.env.BASE_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`
      }
    });

    // Log activity
    await logActivity({
      userId,
      action: 'user_registered',
      details: { role, organizationName },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(201).json({
      message: 'Registration successful. Please check your email to verify your account.',
      userId,
      requiresVerification: true
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      error: 'Registration failed. Please try again.'
    });
  }
});

// Login user
router.post('/login', validateLogin, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, password } = req.body;
    const db = getDatabase();

    // Find user
    const user = db.users.find(u => u.email === email);
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    // Check account status
    if (user.status === 'suspended') {
      return res.status(403).json({
        error: 'Account suspended. Please contact support.'
      });
    }

    if (user.status === 'pending') {
      return res.status(403).json({
        error: 'Account pending approval. Please wait for admin approval.'
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        error: 'Email not verified. Please check your email and verify your account.'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role,
        organizationId: user.organizationId
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Update last login
    user.lastLogin = new Date().toISOString();
    user.updatedAt = new Date().toISOString();

    // Create session
    const sessionId = uuidv4();
    db.sessions.push({
      id: sessionId,
      userId: user.id,
      token,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      active: true
    });

    // Log activity
    await logActivity({
      userId: user.id,
      action: 'user_login',
      details: { ip: req.ip },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    // Remove password from response
    const { password: _, ...userResponse } = user;

    res.json({
      message: 'Login successful',
      token,
      sessionId,
      user: userResponse,
      expiresIn: '24h'
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Login failed. Please try again.'
    });
  }
});

// Verify email
router.post('/verify-email', async (req, res) => {
  try {
    const { token } = req.body;
    const db = getDatabase();

    const verification = db.emailVerifications.find(v => v.token === token);
    if (!verification) {
      return res.status(400).json({
        error: 'Invalid verification token'
      });
    }

    if (new Date(verification.expiresAt) < new Date()) {
      return res.status(400).json({
        error: 'Verification token expired'
      });
    }

    // Update user
    const user = db.users.find(u => u.id === verification.userId);
    if (user) {
      user.emailVerified = true;
      user.updatedAt = new Date().toISOString();
    }

    // Remove verification record
    db.emailVerifications = db.emailVerifications.filter(v => v.token !== token);

    res.json({
      message: 'Email verified successfully'
    });

  } catch (error) {
    console.error('Email verification error:', error);
    res.status(500).json({
      error: 'Email verification failed'
    });
  }
});

// Logout
router.post('/logout', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const db = getDatabase();

    if (sessionId) {
      const session = db.sessions.find(s => s.id === sessionId);
      if (session) {
        session.active = false;
        session.updatedAt = new Date().toISOString();
      }
    }

    res.json({
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed'
    });
  }
});

// Get default permissions based on role
function getDefaultPermissions(role) {
  const permissions = {
    admin: [
      'read:all', 'write:all', 'delete:all',
      'manage:users', 'manage:organizations', 'manage:qualifications',
      'manage:compliance', 'manage:payments', 'view:audit'
    ],
    'awarding-body': [
      'read:own', 'write:own', 'manage:qualifications',
      'view:compliance', 'manage:centres'
    ],
    centre: [
      'read:own', 'write:own', 'manage:learners',
      'view:qualifications', 'submit:evidence'
    ],
    learner: [
      'read:own', 'view:qualifications', 'view:certificates'
    ]
  };

  return permissions[role] || [];
}

module.exports = router;
