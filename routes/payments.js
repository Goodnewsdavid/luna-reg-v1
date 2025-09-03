const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, authorize } = require('../middleware/auth');
const stripeService = require('../services/stripeService');
const { logActivity } = require('../services/auditService');
const { db } = require('../config/database');

const router = express.Router();

// LUNA SEN Regulator fee structure - 50% premium for specialized SEN/neurodiverse services (in pence)
const LUNA_SEN_FEES = {
  RECOGNITION_APPLICATION: 3750,    // £25.00 base + 50% = £37.50
  QUALIFICATION_SUBMISSION: 720,    // £4.80 base + 50% = £7.20
  ASSESSMENT_REVIEW: 1440,          // £9.60 base + 50% = £14.40
  CENTRE_APPROVAL: 1800,            // £12.00 base + 50% = £18.00
  INSPECTION_FEE: 3600,             // £24.00 base + 50% = £36.00
  COMPLAINT_PROCESSING: 900,        // £6.00 base + 50% = £9.00
  CERTIFICATE_VERIFICATION: 180,    // £1.20 base + 50% = £1.80
  APPEAL_PROCESSING: 2700,          // £18.00 base + 50% = £27.00
  DATA_EXPORT: 360,                 // £2.40 base + 50% = £3.60
  EXPEDITED_PROCESSING: 1800,       // £12.00 base + 50% = £18.00
  ANNUAL_SUBSCRIPTION: 15000,       // £100.00 base + 50% = £150.00
  MONTHLY_SUBSCRIPTION: 1500,       // £10.00 base + 50% = £15.00
  LATE_PAYMENT_FEE: 750,            // £5.00 base + 50% = £7.50
  REFUND_PROCESSING: 300,           // £2.00 base + 50% = £3.00
  
  // SEN-Specific Premium Services
  SEN_ACCESSIBILITY_AUDIT: 4500,    // £30.00 - Specialized SEN accessibility assessment
  NEURODIVERSE_TRAINING: 6000,      // £40.00 - Neurodiverse-friendly training certification
  SEN_COMPLIANCE_CONSULTATION: 3000, // £20.00 - SEN-specific compliance guidance
  ACCESSIBILITY_CERTIFICATION: 2250, // £15.00 - WCAG 2.1 AA compliance certification
  SEN_SUPPORT_PACKAGE: 9000,        // £60.00 - Comprehensive SEN support package
  NEURODIVERSE_ASSESSMENT: 3750,    // £25.00 - Specialized neurodiverse assessment tools
  SEN_POLICY_REVIEW: 1800,          // £12.00 - SEN policy compliance review
  ACCESSIBILITY_TRAINING: 4500,     // £30.00 - Staff accessibility training
  SEN_TECHNOLOGY_AUDIT: 3000,       // £20.00 - Technology accessibility audit
  NEURODIVERSE_DESIGN_REVIEW: 2250  // £15.00 - Design accessibility review
};

// Payment statuses
const PAYMENT_STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded'
};

// All payment routes require authentication
router.use(authenticateToken);

// Get fee structure
router.get('/fees', (req, res) => {
  try {
    const fees = Object.entries(LUNA_SEN_FEES).map(([key, value]) => ({
      service: key,
      amount: value,
      amountInPounds: (value / 100).toFixed(2),
      description: getServiceDescription(key),
      category: getServiceCategory(key)
    }));

    res.json({
      success: true,
      fees,
      currency: 'GBP',
      note: 'LUNA SEN Regulator - UK\'s first and only dedicated SEN/neurodiverse regulator. Premium pricing reflects specialized expertise, accessibility features, and comprehensive SEN support services.',
      premiumJustification: [
        'Specialized SEN/neurodiverse expertise and design',
        'Comprehensive accessibility features (WCAG 2.1 AA)',
        'AI-powered support with 93 specialized agents',
        'Dedicated SEN compliance and consultation services',
        'Neurodiverse-friendly assessment tools and processes',
        '24/7 specialized support for SEN users',
        'Advanced security and data protection for vulnerable users',
        'Customizable interface for individual accessibility needs'
      ]
    });
  } catch (error) {
    console.error('Get fees error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve fee structure'
    });
  }
});

// Create payment intent for specific service
router.post('/create-intent', [
  body('serviceType').isIn(Object.keys(LUNA_SEN_FEES)).withMessage('Invalid service type'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long'),
  body('organizationId').optional().isUUID().withMessage('Invalid organization ID')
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

    const { serviceType, description, organizationId } = req.body;
    const userId = req.user.userId;
    const amount = LUNA_SEN_FEES[serviceType];

    if (!amount) {
      return res.status(400).json({
        success: false,
        error: 'Invalid service type'
      });
    }

    // Create payment intent
    const result = await stripeService.createPaymentIntent(
      amount / 100, // Convert pence to pounds
      'gbp',
      {
        serviceType,
        description: description || getServiceDescription(serviceType),
        organizationId,
        userId
      }
    );

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error
      });
    }

    // Create payment record in database
    const paymentRecord = {
      id: result.paymentIntent.id,
      userId: userId,
      amount: amount,
      currency: 'gbp',
      status: PAYMENT_STATUS.PENDING,
      serviceType: serviceType,
      description: description || getServiceDescription(serviceType),
      organizationId: organizationId || null,
      stripePaymentIntentId: result.paymentIntent.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save to database
    const dbData = db.getDatabase();
    if (!dbData.payments) {
      dbData.payments = [];
    }
    dbData.payments.push(paymentRecord);
    db.saveDatabase(dbData);

    // Log payment creation
    await logActivity({
      userId: userId,
      action: 'payment_created',
      details: {
        paymentId: result.paymentIntent.id,
        serviceType: serviceType,
        amount: amount
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(201).json({
      success: true,
      paymentIntent: {
        id: result.paymentIntent.id,
        clientSecret: result.clientSecret,
        amount: amount,
        currency: 'gbp',
        serviceType: serviceType,
        description: paymentRecord.description
      }
    });

  } catch (error) {
    console.error('Create payment intent error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create payment intent'
    });
  }
});

// Create custom payment intent
router.post('/create-custom', [
  body('amount').isFloat({ min: 0.50, max: 10000 }).withMessage('Amount must be between £0.50 and £10,000'),
  body('description').trim().isLength({ min: 1, max: 500 }).withMessage('Description is required and must be less than 500 characters'),
  body('organizationId').optional().isUUID().withMessage('Invalid organization ID')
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

    const { amount, description, organizationId } = req.body;
    const userId = req.user.userId;
    const amountInPence = Math.round(amount * 100);

    // Create payment intent
    const result = await stripeService.createPaymentIntent(
      amount,
      'gbp',
      {
        serviceType: 'custom',
        description,
        organizationId,
        userId
      }
    );

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error
      });
    }

    // Create payment record in database
    const paymentRecord = {
      id: result.paymentIntent.id,
      userId: userId,
      amount: amountInPence,
      currency: 'gbp',
      status: PAYMENT_STATUS.PENDING,
      serviceType: 'custom',
      description: description,
      organizationId: organizationId || null,
      stripePaymentIntentId: result.paymentIntent.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save to database
    const dbData = db.getDatabase();
    if (!dbData.payments) {
      dbData.payments = [];
    }
    dbData.payments.push(paymentRecord);
    db.saveDatabase(dbData);

    // Log payment creation
    await logActivity({
      userId: userId,
      action: 'custom_payment_created',
      details: {
        paymentId: result.paymentIntent.id,
        amount: amountInPence,
        description: description
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(201).json({
      success: true,
      paymentIntent: {
        id: result.paymentIntent.id,
        clientSecret: result.clientSecret,
        amount: amountInPence,
        currency: 'gbp',
        serviceType: 'custom',
        description: description
      }
    });

  } catch (error) {
    console.error('Create custom payment error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create custom payment'
    });
  }
});

// Get payment status
router.get('/status/:paymentId', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const userId = req.user.userId;

    // Get payment from database
    const dbData = db.getDatabase();
    const payment = (dbData.payments || []).find(p => p.id === paymentId && p.userId === userId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found'
      });
    }

    // Get latest status from Stripe
    const stripeResult = await stripeService.getPaymentIntentStatus(payment.stripePaymentIntentId);
    
    if (stripeResult.success) {
      // Update local status if different
      if (payment.status !== stripeResult.status) {
        payment.status = stripeResult.status;
        payment.updatedAt = new Date().toISOString();
        db.saveDatabase(dbData);
      }
    }

    res.json({
      success: true,
      payment: {
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        serviceType: payment.serviceType,
        description: payment.description,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt
      }
    });

  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get payment status'
    });
  }
});

// Get user payments
router.get('/history', async (req, res) => {
  try {
    const { status, serviceType, page = 1, limit = 20 } = req.query;
    const userId = req.user.userId;

    const dbData = db.getDatabase();
    let payments = (dbData.payments || []).filter(p => p.userId === userId);

    // Apply filters
    if (status) {
      payments = payments.filter(p => p.status === status);
    }
    if (serviceType) {
      payments = payments.filter(p => p.serviceType === serviceType);
    }

    // Sort by creation date (newest first)
    payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedPayments = payments.slice(startIndex, endIndex);

    res.json({
      success: true,
      payments: paginatedPayments.map(p => ({
        id: p.id,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        serviceType: p.serviceType,
        description: p.description,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: payments.length,
        pages: Math.ceil(payments.length / limit)
      }
    });

  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve payment history'
    });
  }
});

// Create refund
router.post('/refund/:paymentId', [
  body('amount').optional().isFloat({ min: 0.01 }).withMessage('Invalid refund amount'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason too long')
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

    const { paymentId } = req.params;
    const { amount, reason = 'requested_by_customer' } = req.body;
    const userId = req.user.userId;

    // Get payment from database
    const dbData = db.getDatabase();
    const payment = (dbData.payments || []).find(p => p.id === paymentId && p.userId === userId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found'
      });
    }

    if (payment.status !== PAYMENT_STATUS.SUCCEEDED) {
      return res.status(400).json({
        success: false,
        error: 'Payment must be successful to refund'
      });
    }

    // Create refund
    const refundResult = await stripeService.createRefund(
      payment.stripePaymentIntentId,
      amount ? amount * 100 : null, // Convert to pence
      reason
    );

    if (!refundResult.success) {
      return res.status(400).json({
        success: false,
        error: refundResult.error
      });
    }

    // Update payment record
    const paymentIndex = dbData.payments.findIndex(p => p.id === paymentId);
    if (paymentIndex !== -1) {
      const paymentRecord = dbData.payments[paymentIndex];
      paymentRecord.status = amount && amount < (payment.amount / 100) ? PAYMENT_STATUS.PARTIALLY_REFUNDED : PAYMENT_STATUS.REFUNDED;
      paymentRecord.refundedAt = new Date().toISOString();
      paymentRecord.refundAmount = refundResult.refund.amount;
      paymentRecord.refundId = refundResult.refund.id;
      paymentRecord.updatedAt = new Date().toISOString();
      
      db.saveDatabase(dbData);
    }

    // Log refund
    await logActivity({
      userId: userId,
      action: 'payment_refunded',
      details: {
        paymentId: paymentId,
        refundId: refundResult.refund.id,
        refundAmount: refundResult.refund.amount,
        reason: reason
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'Refund processed successfully',
      refund: {
        id: refundResult.refund.id,
        amount: refundResult.refund.amount,
        status: refundResult.refund.status,
        reason: refundResult.refund.reason
      }
    });

  } catch (error) {
    console.error('Create refund error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process refund'
    });
  }
});

// Stripe webhook handler
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const signature = req.headers['stripe-signature'];
    const payload = req.body;

    // Verify webhook signature
    const webhookResult = await stripeService.handleWebhook(payload, signature);
    
    if (!webhookResult.success) {
      return res.status(400).json({
        success: false,
        error: webhookResult.error
      });
    }

    const event = webhookResult.event;
    const paymentIntent = event.data.object;

    // Update payment record in database
    const dbData = db.getDatabase();
    const paymentIndex = (dbData.payments || []).findIndex(p => p.stripePaymentIntentId === paymentIntent.id);

    if (paymentIndex !== -1) {
      const payment = dbData.payments[paymentIndex];
      let updateData = {};

      switch (event.type) {
        case 'payment_intent.succeeded':
          updateData = {
            status: PAYMENT_STATUS.SUCCEEDED,
            paidAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          break;

        case 'payment_intent.payment_failed':
          updateData = {
            status: PAYMENT_STATUS.FAILED,
            failedAt: new Date().toISOString(),
            failureReason: paymentIntent.last_payment_error?.message || 'Payment failed',
            updatedAt: new Date().toISOString()
          };
          break;

        case 'payment_intent.canceled':
          updateData = {
            status: PAYMENT_STATUS.CANCELLED,
            cancelledAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          break;

        default:
          console.log(`Unhandled event type ${event.type}`);
          return res.json({ received: true });
      }

      // Update payment record
      Object.assign(payment, updateData);
      db.saveDatabase(dbData);

      // Log payment status change
      if (payment.userId) {
        await logActivity({
          userId: payment.userId,
          action: 'payment_status_changed',
          details: {
            paymentId: payment.id,
            newStatus: updateData.status,
            eventType: event.type
          },
          ip: 'system',
          userAgent: 'system'
        });
      }
    }

    res.json({ received: true });

  } catch (error) {
    console.error('Webhook handling error:', error);
    res.status(400).json({
      success: false,
      error: 'Webhook handling failed'
    });
  }
});

// Admin: Get all payments
router.get('/admin/all', authorize(['admin']), async (req, res) => {
  try {
    const { userId, status, serviceType, page = 1, limit = 50 } = req.query;

    const dbData = db.getDatabase();
    let payments = dbData.payments || [];

    // Apply filters
    if (userId) {
      payments = payments.filter(p => p.userId === userId);
    }
    if (status) {
      payments = payments.filter(p => p.status === status);
    }
    if (serviceType) {
      payments = payments.filter(p => p.serviceType === serviceType);
    }

    // Sort by creation date (newest first)
    payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedPayments = payments.slice(startIndex, endIndex);

    res.json({
      success: true,
      payments: paginatedPayments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: payments.length,
        pages: Math.ceil(payments.length / limit)
      }
    });

  } catch (error) {
    console.error('Admin get payments error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve payments'
    });
  }
});

// Admin: Get payment statistics
router.get('/admin/stats', authorize(['admin']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const payments = dbData.payments || [];

    const stats = {
      total: payments.length,
      totalAmount: payments.reduce((sum, p) => sum + p.amount, 0),
      successful: payments.filter(p => p.status === PAYMENT_STATUS.SUCCEEDED).length,
      failed: payments.filter(p => p.status === PAYMENT_STATUS.FAILED).length,
      pending: payments.filter(p => p.status === PAYMENT_STATUS.PENDING).length,
      refunded: payments.filter(p => p.status === PAYMENT_STATUS.REFUNDED).length,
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
      const month = new Date(payment.createdAt).toISOString().substring(0, 7); // YYYY-MM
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

// Helper function to get service description
function getServiceDescription(serviceType) {
  const descriptions = {
    // Standard Regulatory Services (50% premium)
    RECOGNITION_APPLICATION: 'Awarding Body Recognition Application - SEN Specialized',
    QUALIFICATION_SUBMISSION: 'Qualification Submission Fee - Neurodiverse Assessment',
    ASSESSMENT_REVIEW: 'Assessment Review Fee - SEN Accessibility Focused',
    CENTRE_APPROVAL: 'Centre Approval Fee - SEN Compliance Verified',
    INSPECTION_FEE: 'Centre Inspection Fee - Accessibility & SEN Standards',
    COMPLAINT_PROCESSING: 'Complaint Processing Fee - SEN-Sensitive Resolution',
    CERTIFICATE_VERIFICATION: 'Certificate Verification Fee - Blockchain Secured',
    APPEAL_PROCESSING: 'Appeal Processing Fee - SEN-Friendly Process',
    DATA_EXPORT: 'Data Export Fee - GDPR Compliant',
    EXPEDITED_PROCESSING: 'Expedited Processing Fee - Priority SEN Support',
    ANNUAL_SUBSCRIPTION: 'Annual Subscription Fee - Full SEN Platform Access',
    MONTHLY_SUBSCRIPTION: 'Monthly Subscription Fee - SEN Platform Access',
    LATE_PAYMENT_FEE: 'Late Payment Fee - Flexible SEN Payment Options',
    REFUND_PROCESSING: 'Refund Processing Fee - Quick SEN Refund Service',
    
    // SEN-Specific Premium Services
    SEN_ACCESSIBILITY_AUDIT: 'SEN Accessibility Audit - Comprehensive WCAG 2.1 AA Assessment',
    NEURODIVERSE_TRAINING: 'Neurodiverse Training Certification - Staff Development Program',
    SEN_COMPLIANCE_CONSULTATION: 'SEN Compliance Consultation - Expert Guidance Service',
    ACCESSIBILITY_CERTIFICATION: 'Accessibility Certification - WCAG 2.1 AA Compliance',
    SEN_SUPPORT_PACKAGE: 'SEN Support Package - Comprehensive Support & Training',
    NEURODIVERSE_ASSESSMENT: 'Neurodiverse Assessment Tools - Specialized Testing Suite',
    SEN_POLICY_REVIEW: 'SEN Policy Review - Compliance & Best Practice Analysis',
    ACCESSIBILITY_TRAINING: 'Accessibility Training - Staff Development Program',
    SEN_TECHNOLOGY_AUDIT: 'SEN Technology Audit - Digital Accessibility Assessment',
    NEURODIVERSE_DESIGN_REVIEW: 'Neurodiverse Design Review - UX/UI Accessibility Analysis'
  };
  return descriptions[serviceType] || 'LUNA SEN Regulator Premium Service';
}

// Helper function to get service category
function getServiceCategory(serviceType) {
  const categories = {
    // Standard Regulatory Services
    RECOGNITION_APPLICATION: 'Regulatory Services',
    QUALIFICATION_SUBMISSION: 'Regulatory Services',
    ASSESSMENT_REVIEW: 'Regulatory Services',
    CENTRE_APPROVAL: 'Regulatory Services',
    INSPECTION_FEE: 'Regulatory Services',
    COMPLAINT_PROCESSING: 'Regulatory Services',
    CERTIFICATE_VERIFICATION: 'Regulatory Services',
    APPEAL_PROCESSING: 'Regulatory Services',
    DATA_EXPORT: 'Regulatory Services',
    EXPEDITED_PROCESSING: 'Regulatory Services',
    ANNUAL_SUBSCRIPTION: 'Subscription Services',
    MONTHLY_SUBSCRIPTION: 'Subscription Services',
    LATE_PAYMENT_FEE: 'Administrative Services',
    REFUND_PROCESSING: 'Administrative Services',
    
    // SEN-Specific Premium Services
    SEN_ACCESSIBILITY_AUDIT: 'SEN Premium Services',
    NEURODIVERSE_TRAINING: 'SEN Premium Services',
    SEN_COMPLIANCE_CONSULTATION: 'SEN Premium Services',
    ACCESSIBILITY_CERTIFICATION: 'SEN Premium Services',
    SEN_SUPPORT_PACKAGE: 'SEN Premium Services',
    NEURODIVERSE_ASSESSMENT: 'SEN Premium Services',
    SEN_POLICY_REVIEW: 'SEN Premium Services',
    ACCESSIBILITY_TRAINING: 'SEN Premium Services',
    SEN_TECHNOLOGY_AUDIT: 'SEN Premium Services',
    NEURODIVERSE_DESIGN_REVIEW: 'SEN Premium Services'
  };
  return categories[serviceType] || 'Premium Services';
}

module.exports = router;