require('dotenv').config();

const config = {
  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
    baseUrl: process.env.BASE_URL || 'http://localhost:3000'
  },

  // Database Configuration
  database: {
    path: process.env.DB_PATH || './db.json',
    backupInterval: parseInt(process.env.DB_BACKUP_INTERVAL) || 24, // hours
    maxBackups: parseInt(process.env.DB_MAX_BACKUPS) || 7
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'luna-sen-regulator-secret-key-2024',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },

  // Encryption Configuration
  encryption: {
    key: process.env.ENCRYPTION_KEY || 'luna-sen-regulator-encryption-key-2024',
    algorithm: 'aes-256-gcm'
  },

  // Email Configuration
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true',
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || '',
    from: process.env.EMAIL_FROM || 'noreply@lunaregulator.org'
  },

  // Stripe Configuration
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_mock_key',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_mock_key',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_mock_secret'
  },

  // Security Configuration
  security: {
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    sessionSecret: process.env.SESSION_SECRET || 'luna-session-secret-2024',
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    authRateLimitMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 5,
    uploadRateLimitMax: parseInt(process.env.UPLOAD_RATE_LIMIT_MAX) || 10
  },

  // File Upload Configuration
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760, // 10MB
    allowedTypes: process.env.ALLOWED_FILE_TYPES ? 
      process.env.ALLOWED_FILE_TYPES.split(',') : 
      ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'application/msword', 'text/plain'],
    uploadPath: process.env.UPLOAD_PATH || './uploads'
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    logFile: process.env.LOG_FILE || './logs/app.log',
    auditLogFile: process.env.AUDIT_LOG_FILE || './logs/audit.log'
  },

  // GDPR Configuration
  gdpr: {
    dataRetentionDays: parseInt(process.env.DATA_RETENTION_DAYS) || 2555, // 7 years
    privacyPolicyUrl: process.env.PRIVACY_POLICY_URL || 'https://lunaregulator.org/privacy-policy',
    termsOfServiceUrl: process.env.TERMS_OF_SERVICE_URL || 'https://lunaregulator.org/terms-of-service'
  },

  // AI Agent Configuration
  aiAgents: {
    poolSize: parseInt(process.env.AI_AGENT_POOL_SIZE) || 1000,
    maxConcurrent: parseInt(process.env.AI_AGENT_MAX_CONCURRENT) || 100,
    responseTimeout: parseInt(process.env.AI_AGENT_RESPONSE_TIMEOUT) || 30000,
    fallbackEnabled: process.env.AI_AGENT_FALLBACK_ENABLED !== 'false'
  },

  // Monitoring Configuration
  monitoring: {
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
    performanceMonitoring: process.env.PERFORMANCE_MONITORING !== 'false',
    errorReporting: process.env.ERROR_REPORTING !== 'false'
  },

  // Development Configuration
  development: {
    debugMode: process.env.DEBUG_MODE === 'true',
    mockEmails: process.env.MOCK_EMAILS !== 'false',
    mockPayments: process.env.MOCK_PAYMENTS !== 'false',
    mockAiAgents: process.env.MOCK_AI_AGENTS !== 'false'
  }
};

// Validation
const validateConfig = () => {
  const errors = [];

  // Required fields for production
  if (config.server.env === 'production') {
    if (config.jwt.secret === 'luna-sen-regulator-secret-key-2024') {
      errors.push('JWT_SECRET must be changed in production');
    }
    if (config.encryption.key === 'luna-sen-regulator-encryption-key-2024') {
      errors.push('ENCRYPTION_KEY must be changed in production');
    }
    if (config.security.sessionSecret === 'luna-session-secret-2024') {
      errors.push('SESSION_SECRET must be changed in production');
    }
    if (config.email.user === '') {
      errors.push('EMAIL_USER is required in production');
    }
    if (config.email.pass === '') {
      errors.push('EMAIL_PASS is required in production');
    }
  }

  if (errors.length > 0) {
    console.error('Configuration validation errors:');
    errors.forEach(error => console.error(`  - ${error}`));
    if (config.server.env === 'production') {
      process.exit(1);
    }
  }
};

// Run validation
validateConfig();

module.exports = config;
