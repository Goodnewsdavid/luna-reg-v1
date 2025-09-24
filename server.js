const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const helmet = require('helmet');
require('dotenv').config();

// Import security middleware
const { 
  securityHeaders, 
  authLimiter, 
  apiLimiter, 
  uploadLimiter,
  requestLogger,
  sanitizeInput,
  gdprCompliance,
  deviceFingerprint
} = require('./middleware/security');

// Import error handling middleware
const { errorHandler, notFound, gracefulShutdown } = require('./middleware/errorHandler');

// Import route modules
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const centreRoutes = require('./routes/centres');
const qualificationRoutes = require('./routes/qualifications');
const complianceRoutes = require('./routes/compliance');
const paymentRoutes = require('./routes/payments');
const uploadRoutes = require('./routes/upload');
const aiRoutes = require('./routes/ai-agents');
const adminRoutes = require('./routes/admin');
const publicRoutes = require('./routes/public');
const lunaLearningRecordRoutes = require('./routes/luna-learning-record');
const learnerRoutes = require('./routes/learners');
const reportRoutes = require('./routes/reports');
const biometricRoutes = require('./routes/biometric');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  }
}));

// Enhanced Security Middleware
app.use(securityHeaders);
app.use(gdprCompliance);
app.use(deviceFingerprint);
app.use(sanitizeInput);
app.use(requestLogger);

// Rate limiting
app.use('/api/', apiLimiter);
app.use('/api/auth/', authLimiter);
app.use('/api/upload/', uploadLimiter);

// Middleware
app.use(compression());
app.use(morgan('combined'));
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://lunaregulator.org', 'https://www.lunaregulator.org']
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/centres', centreRoutes);
app.use('/api/qualifications', qualificationRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/llr', lunaLearningRecordRoutes);
app.use('/api/learners', learnerRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/biometric', biometricRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'LUNA SEN Regulator API',
    version: '1.0.0'
  });
});

// Serve main application
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware (must be last)
app.use(notFound);
app.use(errorHandler);

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 LUNA SEN Regulator Backend running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔒 Security: Enhanced with GDPR compliance and audit logging`);
  console.log(`📝 Logging: Comprehensive request/response logging enabled`);
  console.log(`🛡️  Rate Limiting: Active with role-based access control`);
  console.log(`📁 Static files served from: ${path.join(__dirname, 'public')}`);
});

// Graceful shutdown handlers
process.on('SIGTERM', gracefulShutdown(server));
process.on('SIGINT', gracefulShutdown(server));

module.exports = app;
