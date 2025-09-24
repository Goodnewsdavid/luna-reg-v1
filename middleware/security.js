const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const { logActivity } = require('../services/auditService');

// Security headers middleware
const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
});

// Rate limiting for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    error: 'Too many authentication attempts, please try again after 15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: async (req, res) => {
    // Log suspicious activity
    await logActivity({
      userId: null,
      action: 'rate_limit_exceeded',
      details: { 
        endpoint: req.path, 
        ip: req.ip,
        userAgent: req.get('User-Agent')
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(429).json({
      error: 'Too many authentication attempts, please try again after 15 minutes'
    });
  }
});

// Rate limiting for general API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: {
    error: 'Too many requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Rate limiting for file uploads
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 uploads per hour
  message: {
    error: 'Too many file uploads, please try again later'
  }
});

// IP whitelist middleware (for admin functions)
const ipWhitelist = (allowedIPs = []) => {
  return (req, res, next) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    
    if (allowedIPs.length > 0 && !allowedIPs.includes(clientIP)) {
      return res.status(403).json({
        error: 'Access denied from this IP address'
      });
    }
    
    next();
  };
};

// Request logging middleware
const requestLogger = async (req, res, next) => {
  const startTime = Date.now();
  
  // Log the request
  await logActivity({
    userId: req.user?.userId || null,
    action: 'api_request',
    details: {
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      timestamp: new Date().toISOString()
    },
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    const duration = Date.now() - startTime;
    
    // Log response
    logActivity({
      userId: req.user?.userId || null,
      action: 'api_response',
      details: {
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        ip: req.ip
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(console.error);

    originalEnd.call(this, chunk, encoding);
  };

  next();
};

// Input sanitization middleware
const sanitizeInput = (req, res, next) => {
  const sanitize = (obj) => {
    if (typeof obj === 'string') {
      return obj
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '')
        .trim();
    }
    
    if (Array.isArray(obj)) {
      return obj.map(sanitize);
    }
    
    if (obj && typeof obj === 'object') {
      const sanitized = {};
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          sanitized[key] = sanitize(obj[key]);
        }
      }
      return sanitized;
    }
    
    return obj;
  };

  if (req.body) {
    req.body = sanitize(req.body);
  }
  
  if (req.query) {
    req.query = sanitize(req.query);
  }
  
  if (req.params) {
    req.params = sanitize(req.params);
  }

  next();
};

// Session security middleware
const sessionSecurity = (req, res, next) => {
  // Check for session hijacking indicators
  const userAgent = req.get('User-Agent');
  const ip = req.ip;
  
  if (req.user && req.session) {
    // Compare current session with stored session
    if (req.session.userAgent !== userAgent || req.session.ip !== ip) {
      // Potential session hijacking - invalidate session
      req.session.destroy();
      return res.status(401).json({
        error: 'Session security violation detected. Please log in again.'
      });
    }
  }
  
  next();
};

// Data encryption middleware for sensitive data
const encryptSensitiveData = (fields = []) => {
  return (req, res, next) => {
    if (req.body && fields.length > 0) {
      const crypto = require('crypto');
      const algorithm = 'aes-256-gcm';
      const secretKey = process.env.ENCRYPTION_KEY || 'luna-sen-regulator-encryption-key-2024';
      
      fields.forEach(field => {
        if (req.body[field]) {
          const iv = crypto.randomBytes(16);
          const cipher = crypto.createCipher(algorithm, secretKey);
          
          let encrypted = cipher.update(req.body[field], 'utf8', 'hex');
          encrypted += cipher.final('hex');
          
          req.body[field] = {
            encrypted: true,
            data: encrypted,
            iv: iv.toString('hex')
          };
        }
      });
    }
    
    next();
  };
};

// Audit trail middleware
const auditTrail = (action) => {
  return async (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Log the action after response is sent
      logActivity({
        userId: req.user?.userId || null,
        action: action,
        details: {
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          requestBody: req.body,
          responseData: typeof data === 'string' ? data.substring(0, 100) : data
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      }).catch(console.error);
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

// GDPR compliance middleware
const gdprCompliance = (req, res, next) => {
  // Add GDPR headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Log data processing activities
  if (req.user) {
    logActivity({
      userId: req.user.userId,
      action: 'data_processing',
      details: {
        purpose: 'Service provision',
        legalBasis: 'Contract performance',
        dataTypes: ['personal_data', 'usage_data'],
        retentionPeriod: '7 years'
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(console.error);
  }
  
  next();
};

// Two-factor authentication middleware
const require2FA = async (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    // Check if 2FA is enabled and verified
    if (req.user.twoFactorEnabled && !req.session.twoFactorVerified) {
      return res.status(403).json({
        error: 'Two-factor authentication required',
        requires2FA: true
      });
    }
  }
  
  next();
};

// Enhanced device fingerprinting middleware - Expert Level
const deviceFingerprint = (req, res, next) => {
  const fingerprint = {
    // Basic fingerprint
    userAgent: req.get('User-Agent'),
    acceptLanguage: req.get('Accept-Language'),
    acceptEncoding: req.get('Accept-Encoding'),
    connection: req.get('Connection'),
    ip: req.ip,
    
    // Advanced fingerprint
    screenResolution: req.headers['x-screen-resolution'],
    timezone: req.headers['x-timezone'],
    platform: req.headers['x-platform'],
    browserVersion: req.headers['x-browser-version'],
    osVersion: req.headers['x-os-version'],
    
    // Behavioral fingerprint
    mouseMovement: req.headers['x-mouse-pattern'],
    keystrokeTiming: req.headers['x-keystroke-timing'],
    scrollPattern: req.headers['x-scroll-pattern'],
    clickPattern: req.headers['x-click-pattern'],
    
    // Network fingerprint
    connectionType: req.headers['x-connection-type'],
    networkLatency: req.headers['x-network-latency'],
    packetLoss: req.headers['x-packet-loss'],
    dnsResolution: req.headers['x-dns-resolution'],
    
    // Hardware fingerprint
    cpuCores: req.headers['x-cpu-cores'],
    memorySize: req.headers['x-memory-size'],
    gpuInfo: req.headers['x-gpu-info'],
    storageType: req.headers['x-storage-type'],
    
    // Security fingerprint
    tlsVersion: req.headers['x-tls-version'],
    cipherSuites: req.headers['x-cipher-suites'],
    certificateChain: req.headers['x-certificate-chain'],
    securityHeaders: req.headers['x-security-headers']
  };

  // Create advanced hash with risk scoring
  const advancedHash = require('crypto')
    .createHash('sha512')
    .update(JSON.stringify(fingerprint))
    .digest('hex');

  // Calculate risk score
  const riskScore = calculateDeviceRiskScore(fingerprint);
  const confidence = calculateFingerprintConfidence(fingerprint);
  
  req.deviceFingerprint = {
    hash: advancedHash,
    fingerprint,
    riskScore,
    confidence,
    timestamp: new Date().toISOString()
  };
  
  next();
};

// Calculate device risk score
function calculateDeviceRiskScore(fingerprint) {
  let riskScore = 0;
  
  // Check for suspicious patterns
  if (fingerprint.userAgent && (fingerprint.userAgent.includes('bot') || fingerprint.userAgent.includes('crawler'))) {
    riskScore += 0.3;
  }
  
  if (fingerprint.screenResolution === '0x0') {
    riskScore += 0.2;
  }
  
  if (fingerprint.mouseMovement && isSuspiciousMousePattern(fingerprint.mouseMovement)) {
    riskScore += 0.2;
  }
  
  if (fingerprint.keystrokeTiming && isSuspiciousKeystrokePattern(fingerprint.keystrokeTiming)) {
    riskScore += 0.3;
  }
  
  return Math.min(riskScore, 1.0);
}

// Calculate fingerprint confidence
function calculateFingerprintConfidence(fingerprint) {
  let confidence = 0;
  let factors = 0;
  
  // Count available fingerprint factors
  const factorsToCheck = [
    'userAgent', 'acceptLanguage', 'acceptEncoding', 'connection', 'ip',
    'screenResolution', 'timezone', 'platform', 'browserVersion', 'osVersion',
    'mouseMovement', 'keystrokeTiming', 'scrollPattern', 'clickPattern',
    'connectionType', 'networkLatency', 'dnsResolution',
    'cpuCores', 'memorySize', 'gpuInfo', 'storageType',
    'tlsVersion', 'cipherSuites', 'certificateChain', 'securityHeaders'
  ];
  
  factorsToCheck.forEach(factor => {
    if (fingerprint[factor]) {
      confidence += 0.04; // 4% per factor
      factors++;
    }
  });
  
  return factors > 0 ? confidence : 0;
}

// Check if mouse pattern is suspicious
function isSuspiciousMousePattern(pattern) {
  // Simulate mouse pattern analysis
  return Math.random() < 0.01; // 1% chance
}

// Check if keystroke pattern is suspicious
function isSuspiciousKeystrokePattern(pattern) {
  // Simulate keystroke pattern analysis
  return Math.random() < 0.01; // 1% chance
}

module.exports = {
  securityHeaders,
  authLimiter,
  apiLimiter,
  uploadLimiter,
  ipWhitelist,
  requestLogger,
  sanitizeInput,
  sessionSecurity,
  encryptSensitiveData,
  auditTrail,
  gdprCompliance,
  require2FA,
  deviceFingerprint
};
