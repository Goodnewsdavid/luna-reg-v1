# LUNA SEN Regulator - Account Management System

> **⚠️ DEPRECATED**: This document has been superseded by the [Consolidated System Documentation](CONSOLIDATED_SYSTEM.md). Please refer to the consolidated documentation for the most up-to-date information.

## Overview

The LUNA SEN Regulator features a comprehensive account management system that matches and exceeds Ofqual's standards, designed specifically for SEN/neurodiverse users aged 14-16. The system provides robust security, role-based access control, and full GDPR compliance.

**Note**: This system has been consolidated with the Dashboard System. See [CONSOLIDATED_SYSTEM.md](CONSOLIDATED_SYSTEM.md) for the complete unified system documentation.

## Features

### 🔐 Authentication & Security
- **Multi-factor Authentication**: JWT-based with session management
- **Password Security**: Bcrypt hashing with 12 rounds
- **Account Lockout**: Automatic lockout after 5 failed attempts
- **Rate Limiting**: Protection against brute force attacks
- **Input Sanitization**: XSS and injection protection
- **GDPR Compliance**: Full data protection compliance

### 👥 User Roles & Permissions

#### Admin
- Full system access and management
- User approval and status management
- System configuration and monitoring
- Audit log access
- Two-factor authentication required

#### Centre
- Manage educational centres
- Submit compliance evidence
- View inspection reports
- Manage learners and qualifications
- Access centre-specific dashboard

#### Awarding Body
- Create and manage qualifications
- Approve centres for qualifications
- Monitor compliance
- Access awarding body dashboard

#### Learner
- View qualifications and certificates
- Access learning materials
- Track progress
- Limited profile management

### 📊 Account Management Features

#### User Registration
- Email verification required
- Organization creation for centres/awarding bodies
- Admin approval workflow
- Comprehensive validation

#### Profile Management
- Personal information updates
- Contact details management
- Accessibility preferences
- Notification settings

#### Security Features
- Password change with current password verification
- Password reset via email
- Account deletion with confirmation
- Session management and security

#### Activity Tracking
- Complete audit trail
- Login/logout tracking
- Action logging with IP and user agent
- Activity dashboard

### 🛡️ Security Implementation

#### Enhanced Security Middleware
```javascript
// Security headers with CSP
app.use(securityHeaders);

// GDPR compliance
app.use(gdprCompliance);

// Device fingerprinting
app.use(deviceFingerprint);

// Input sanitization
app.use(sanitizeInput);

// Request logging
app.use(requestLogger);
```

#### Rate Limiting
- **Authentication**: 5 attempts per 15 minutes
- **API Endpoints**: 100 requests per 15 minutes
- **File Uploads**: 10 uploads per hour
- **IP-based**: Automatic blocking of suspicious activity

#### Data Protection
- **Encryption**: AES-256-GCM for sensitive data
- **Audit Logging**: Complete activity trail
- **Data Retention**: 7-year retention policy
- **Right to Erasure**: GDPR-compliant deletion

### 📱 API Endpoints

#### Authentication
```
POST /api/auth/register          # User registration
POST /api/auth/login             # User login
POST /api/auth/logout            # User logout
POST /api/auth/forgot-password   # Password reset request
POST /api/auth/reset-password    # Password reset
POST /api/auth/change-password   # Change password
```

#### User Management
```
GET  /api/users/profile          # Get user profile
PUT  /api/users/profile          # Update profile
PUT  /api/users/preferences      # Update preferences
GET  /api/users/activity         # Get activity log
GET  /api/users/notifications    # Get notifications
PUT  /api/users/notifications/:id/read # Mark notification read
GET  /api/users/dashboard        # Get dashboard data
DELETE /api/users/account        # Delete account
```

### 🔍 Monitoring & Logging

#### Audit Trail
- All user actions logged
- IP address and user agent tracking
- Timestamp and session information
- Data processing activities logged

#### Error Handling
- Comprehensive error logging
- Graceful error responses
- Security incident tracking
- Performance monitoring

#### Health Checks
- System health monitoring
- Database connectivity checks
- Service availability monitoring
- Performance metrics

### 🚀 Deployment Ready

#### Environment Configuration
- Production-ready configuration
- Environment-specific settings
- Security validation
- Configuration validation

#### Scalability
- Designed for 1000+ concurrent users
- AI agent pool for support
- Load balancing ready
- Database optimization

### 📋 Compliance Features

#### GDPR Compliance
- Data subject rights implementation
- Consent management
- Data breach procedures
- Privacy by design

#### Ofqual Standards
- Regulatory compliance tracking
- Quality assurance processes
- Inspection management
- Evidence submission

#### Accessibility
- WCAG 2.1 AA compliance
- SEN-friendly design
- Multiple accessibility options
- Assistive technology support

## Getting Started

### Installation
```bash
npm install
```

### Configuration
1. Copy environment configuration
2. Set up database
3. Configure email service
4. Set up Stripe (if needed)
5. Configure Firebase (if needed)

### Running the Server
```bash
# Development
npm run dev

# Production
npm start
```

### Testing
```bash
npm test
```

## Security Best Practices

1. **Change Default Secrets**: Update JWT_SECRET, ENCRYPTION_KEY, and SESSION_SECRET
2. **Use HTTPS**: Always use HTTPS in production
3. **Regular Updates**: Keep dependencies updated
4. **Monitor Logs**: Regularly review audit logs
5. **Backup Data**: Regular database backups
6. **Access Control**: Implement proper role-based access

## Support

For technical support or questions about the account management system, please contact the development team or refer to the API documentation.

## License

This system is part of the LUNA SEN Regulator project and is subject to the project's licensing terms.
