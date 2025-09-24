const jwt = require('jsonwebtoken');
const { db } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'luna-sen-regulator-secret-key-2024';

// Authenticate JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    // Verify session is still active
    const session = db.getSession(req.body.sessionId || req.query.sessionId);
    if (!session || !session.active) {
      return res.status(403).json({ error: 'Session expired' });
    }

    req.user = user;
    next();
  });
};

// Check user role
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};

// Alias for requireRole (for backward compatibility)
const authorize = requireRole;

// Check user permissions
const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const user = db.getUserById(req.user.userId);
    if (!user || !user.permissions.includes(permission)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};

// Check if user owns resource or is admin
const requireOwnershipOrAdmin = (resourceUserIdField = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      return next();
    }

    // Check ownership
    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    if (resourceUserId !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  };
};

// Check organization membership
const requireOrganizationAccess = (organizationIdField = 'organizationId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      return next();
    }

    const user = db.getUserById(req.user.userId);
    const resourceOrgId = req.params[organizationIdField] || req.body[organizationIdField];

    if (user.organizationId !== resourceOrgId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  authorize,
  requirePermission,
  requireOwnershipOrAdmin,
  requireOrganizationAccess
};
