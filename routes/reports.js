const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, authorize } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const lunaLearningRecordService = require('../services/lunaLearningRecordService');
const router = express.Router();

/**
 * Comprehensive Reporting and Analytics System
 * 
 * Provides detailed reports and analytics for the LUNA SEN Regulator
 * including system performance, compliance metrics, and SEN-specific insights
 */

// All report routes require authentication
router.use(authenticateToken);

// Get system overview dashboard
router.get('/dashboard/overview', authorize(['admin']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    
    const overview = {
      system: {
        totalUsers: dbData.users.length,
        activeUsers: dbData.users.filter(u => u.status === 'active').length,
        totalOrganizations: dbData.organizations.length,
        approvedOrganizations: dbData.organizations.filter(o => o.status === 'approved').length
      },
      learners: {
        total: dbData.learners?.length || 0,
        active: dbData.learners?.filter(l => l.status === 'active').length || 0,
        withLLR: dbData.learners?.filter(l => l.uln).length || 0,
        byPrimaryNeed: {}
      },
      qualifications: {
        total: dbData.qualifications.length,
        approved: dbData.qualifications.filter(q => q.status === 'approved').length,
        pending: dbData.qualifications.filter(q => q.status === 'pending').length,
        byLevel: {}
      },
      centres: {
        total: dbData.centres.length,
        approved: dbData.centres.filter(c => c.status === 'approved').length,
        pending: dbData.centres.filter(c => c.status === 'pending').length
      },
      compliance: {
        totalRecords: dbData.compliance.length,
        compliant: dbData.compliance.filter(c => c.status === 'compliant').length,
        nonCompliant: dbData.compliance.filter(c => c.status === 'non-compliant').length
      },
      payments: {
        totalRevenue: dbData.payments.filter(p => p.status === 'succeeded').reduce((sum, p) => sum + p.amount, 0) / 100,
        pendingPayments: dbData.payments.filter(p => p.status === 'pending').length,
        totalTransactions: dbData.payments.length
      },
      audit: {
        totalLogs: dbData.auditLogs.length,
        last24Hours: dbData.auditLogs.filter(log => 
          new Date(log.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).length,
        securityEvents: dbData.auditLogs.filter(log => log.action.startsWith('security_')).length
      }
    };

    // Group learners by primary need
    if (dbData.learners) {
      dbData.learners.forEach(learner => {
        overview.learners.byPrimaryNeed[learner.primaryNeed] = 
          (overview.learners.byPrimaryNeed[learner.primaryNeed] || 0) + 1;
      });
    }

    // Group qualifications by level
    dbData.qualifications.forEach(qual => {
      overview.qualifications.byLevel[qual.level] = 
        (overview.qualifications.byLevel[qual.level] || 0) + 1;
    });

    res.json({
      success: true,
      overview,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get dashboard overview error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate dashboard overview'
    });
  }
});

// Get SEN-specific analytics
router.get('/analytics/sen', authorize(['admin', 'centre']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const learners = dbData.learners || [];
    
    let filteredLearners = learners;
    if (req.user.role === 'centre') {
      filteredLearners = learners.filter(l => l.centreId === req.user.organizationId);
    }

    const senAnalytics = {
      primaryNeeds: {},
      secondaryNeeds: {},
      supportRequirements: {},
      accessibilityNeeds: {},
      communicationPreferences: {},
      learningStyles: {},
      effectiveness: {
        supportTypes: {},
        accommodationUsage: {}
      },
      trends: {
        registrationByMonth: {},
        needsDistribution: {}
      }
    };

    // Analyze primary needs
    filteredLearners.forEach(learner => {
      senAnalytics.primaryNeeds[learner.primaryNeed] = 
        (senAnalytics.primaryNeeds[learner.primaryNeed] || 0) + 1;

      // Analyze secondary needs
      learner.secondaryNeeds?.forEach(need => {
        senAnalytics.secondaryNeeds[need] = (senAnalytics.secondaryNeeds[need] || 0) + 1;
      });

      // Analyze support requirements
      learner.supportRequirements?.forEach(req => {
        senAnalytics.supportRequirements[req] = (senAnalytics.supportRequirements[req] || 0) + 1;
      });

      // Analyze accessibility needs
      learner.accessibilityNeeds?.forEach(need => {
        senAnalytics.accessibilityNeeds[need] = (senAnalytics.accessibilityNeeds[need] || 0) + 1;
      });

      // Analyze communication preferences
      learner.communicationPreferences?.forEach(pref => {
        senAnalytics.communicationPreferences[pref] = (senAnalytics.communicationPreferences[pref] || 0) + 1;
      });

      // Analyze learning styles
      senAnalytics.learningStyles[learner.learningStyle] = 
        (senAnalytics.learningStyles[learner.learningStyle] || 0) + 1;

      // Analyze trends by month
      const month = new Date(learner.createdAt).toISOString().substring(0, 7);
      senAnalytics.trends.registrationByMonth[month] = 
        (senAnalytics.trends.registrationByMonth[month] || 0) + 1;
    });

    // Get LLR statistics for effectiveness analysis
    const llrStats = await lunaLearningRecordService.getLLRStatistics();
    if (llrStats.success) {
      senAnalytics.effectiveness = {
        ...senAnalytics.effectiveness,
        totalLLRs: llrStats.statistics.total,
        activeLLRs: llrStats.statistics.active,
        byPrimaryNeed: llrStats.statistics.byPrimaryNeed
      };
    }

    res.json({
      success: true,
      analytics: senAnalytics,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get SEN analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate SEN analytics'
    });
  }
});

// Get compliance reports
router.get('/compliance/summary', authorize(['admin', 'centre']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const complianceRecords = dbData.compliance || [];
    
    let filteredRecords = complianceRecords;
    if (req.user.role === 'centre') {
      filteredRecords = complianceRecords.filter(c => c.organizationId === req.user.organizationId);
    }

    const complianceSummary = {
      overall: {
        total: filteredRecords.length,
        compliant: filteredRecords.filter(c => c.status === 'compliant').length,
        nonCompliant: filteredRecords.filter(c => c.status === 'non-compliant').length,
        pending: filteredRecords.filter(c => c.status === 'pending').length,
        complianceRate: 0
      },
      byType: {},
      byOrganization: {},
      byMonth: {},
      issues: {
        common: {},
        critical: 0,
        resolved: 0
      },
      trends: {
        improvement: 0,
        decline: 0
      }
    };

    // Calculate compliance rate
    if (filteredRecords.length > 0) {
      complianceSummary.overall.complianceRate = 
        (complianceSummary.overall.compliant / filteredRecords.length * 100).toFixed(2);
    }

    // Analyze by type and organization
    filteredRecords.forEach(record => {
      // By type
      complianceSummary.byType[record.type] = complianceSummary.byType[record.type] || {
        total: 0,
        compliant: 0,
        nonCompliant: 0
      };
      complianceSummary.byType[record.type].total++;
      if (record.status === 'compliant') complianceSummary.byType[record.type].compliant++;
      if (record.status === 'non-compliant') complianceSummary.byType[record.type].nonCompliant++;

      // By organization
      const org = db.getOrganizationById(record.organizationId);
      const orgName = org ? org.name : 'Unknown';
      complianceSummary.byOrganization[orgName] = complianceSummary.byOrganization[orgName] || {
        total: 0,
        compliant: 0,
        nonCompliant: 0
      };
      complianceSummary.byOrganization[orgName].total++;
      if (record.status === 'compliant') complianceSummary.byOrganization[orgName].compliant++;
      if (record.status === 'non-compliant') complianceSummary.byOrganization[orgName].nonCompliant++;

      // By month
      const month = new Date(record.createdAt).toISOString().substring(0, 7);
      complianceSummary.byMonth[month] = complianceSummary.byMonth[month] || {
        total: 0,
        compliant: 0,
        nonCompliant: 0
      };
      complianceSummary.byMonth[month].total++;
      if (record.status === 'compliant') complianceSummary.byMonth[month].compliant++;
      if (record.status === 'non-compliant') complianceSummary.byMonth[month].nonCompliant++;

      // Count issues
      if (record.issues && record.issues.length > 0) {
        record.issues.forEach(issue => {
          complianceSummary.issues.common[issue.type] = 
            (complianceSummary.issues.common[issue.type] || 0) + 1;
          if (issue.severity === 'critical') complianceSummary.issues.critical++;
        });
      }

      if (record.status === 'resolved') complianceSummary.issues.resolved++;
    });

    res.json({
      success: true,
      compliance: complianceSummary,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get compliance summary error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate compliance summary'
    });
  }
});

// Get financial reports
router.get('/financial/summary', authorize(['admin']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const payments = dbData.payments || [];

    const financialSummary = {
      revenue: {
        total: 0,
        thisMonth: 0,
        lastMonth: 0,
        byService: {},
        byMonth: {},
        growth: 0
      },
      transactions: {
        total: payments.length,
        successful: payments.filter(p => p.status === 'succeeded').length,
        failed: payments.filter(p => p.status === 'failed').length,
        pending: payments.filter(p => p.status === 'pending').length,
        successRate: 0
      },
      fees: {
        average: 0,
        highest: 0,
        lowest: 0,
        byCategory: {}
      },
      refunds: {
        total: 0,
        count: 0,
        average: 0
      }
    };

    const currentMonth = new Date().toISOString().substring(0, 7);
    const lastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 7);

    let totalRevenue = 0;
    let thisMonthRevenue = 0;
    let lastMonthRevenue = 0;
    let refundTotal = 0;
    let refundCount = 0;

    payments.forEach(payment => {
      const amount = payment.amount / 100; // Convert from pence
      const month = new Date(payment.createdAt).toISOString().substring(0, 7);

      if (payment.status === 'succeeded') {
        totalRevenue += amount;
        
        if (month === currentMonth) thisMonthRevenue += amount;
        if (month === lastMonth) lastMonthRevenue += amount;

        // By service
        financialSummary.revenue.byService[payment.serviceType] = 
          (financialSummary.revenue.byService[payment.serviceType] || 0) + amount;

        // By month
        financialSummary.revenue.byMonth[month] = 
          (financialSummary.revenue.byMonth[month] || 0) + amount;
      }

      if (payment.status === 'refunded') {
        refundTotal += amount;
        refundCount++;
      }
    });

    financialSummary.revenue.total = totalRevenue;
    financialSummary.revenue.thisMonth = thisMonthRevenue;
    financialSummary.revenue.lastMonth = lastMonthRevenue;
    
    if (lastMonthRevenue > 0) {
      financialSummary.revenue.growth = 
        ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue * 100).toFixed(2);
    }

    if (payments.length > 0) {
      financialSummary.transactions.successRate = 
        (financialSummary.transactions.successful / payments.length * 100).toFixed(2);
    }

    if (payments.length > 0) {
      const amounts = payments.filter(p => p.status === 'succeeded').map(p => p.amount / 100);
      financialSummary.fees.average = (amounts.reduce((sum, a) => sum + a, 0) / amounts.length).toFixed(2);
      financialSummary.fees.highest = Math.max(...amounts);
      financialSummary.fees.lowest = Math.min(...amounts);
    }

    financialSummary.refunds.total = refundTotal;
    financialSummary.refunds.count = refundCount;
    financialSummary.refunds.average = refundCount > 0 ? (refundTotal / refundCount).toFixed(2) : 0;

    res.json({
      success: true,
      financial: financialSummary,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get financial summary error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate financial summary'
    });
  }
});

// Get system performance metrics
router.get('/performance/metrics', authorize(['admin']), async (req, res) => {
  try {
    const dbData = db.getDatabase();
    const auditLogs = dbData.auditLogs || [];

    const performanceMetrics = {
      system: {
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
        cpuUsage: process.cpuUsage(),
        nodeVersion: process.version,
        platform: process.platform
      },
      activity: {
        totalLogs: auditLogs.length,
        last24Hours: auditLogs.filter(log => 
          new Date(log.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).length,
        last7Days: auditLogs.filter(log => 
          new Date(log.timestamp) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        ).length,
        byHour: {},
        byDay: {}
      },
      errors: {
        total: auditLogs.filter(log => log.severity === 'error').length,
        last24Hours: auditLogs.filter(log => 
          log.severity === 'error' && 
          new Date(log.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).length,
        byType: {}
      },
      security: {
        totalEvents: auditLogs.filter(log => log.action.startsWith('security_')).length,
        last24Hours: auditLogs.filter(log => 
          log.action.startsWith('security_') && 
          new Date(log.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).length,
        byType: {}
      },
      users: {
        activeToday: auditLogs.filter(log => 
          log.userId && 
          new Date(log.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        ).map(log => log.userId).filter((id, index, arr) => arr.indexOf(id) === index).length,
        totalActive: dbData.users.filter(u => u.status === 'active').length
      }
    };

    // Analyze activity by hour and day
    auditLogs.forEach(log => {
      const date = new Date(log.timestamp);
      const hour = date.getHours();
      const day = date.toISOString().substring(0, 10);

      performanceMetrics.activity.byHour[hour] = 
        (performanceMetrics.activity.byHour[hour] || 0) + 1;
      performanceMetrics.activity.byDay[day] = 
        (performanceMetrics.activity.byDay[day] || 0) + 1;

      // Analyze errors
      if (log.severity === 'error') {
        const errorType = log.action.split('_')[0];
        performanceMetrics.errors.byType[errorType] = 
          (performanceMetrics.errors.byType[errorType] || 0) + 1;
      }

      // Analyze security events
      if (log.action.startsWith('security_')) {
        const securityType = log.action.replace('security_', '');
        performanceMetrics.security.byType[securityType] = 
          (performanceMetrics.security.byType[securityType] || 0) + 1;
      }
    });

    res.json({
      success: true,
      performance: performanceMetrics,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get performance metrics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate performance metrics'
    });
  }
});

// Generate custom report
router.post('/custom/generate', authorize(['admin']), [
  body('reportType').isIn(['learners', 'qualifications', 'centres', 'compliance', 'financial', 'audit']).withMessage('Invalid report type'),
  body('filters').optional().isObject(),
  body('dateRange').optional().isObject(),
  body('groupBy').optional().isString(),
  body('format').optional().isIn(['json', 'csv', 'pdf'])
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

    const { reportType, filters = {}, dateRange = {}, groupBy, format = 'json' } = req.body;
    const userId = req.user.userId;

    // Log report generation
    await logActivity({
      userId,
      action: 'custom_report_generated',
      details: { reportType, filters, dateRange, groupBy, format },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    // Generate report based on type
    let reportData = {};

    switch (reportType) {
      case 'learners':
        reportData = await generateLearnerReport(filters, dateRange, groupBy);
        break;
      case 'qualifications':
        reportData = await generateQualificationReport(filters, dateRange, groupBy);
        break;
      case 'centres':
        reportData = await generateCentreReport(filters, dateRange, groupBy);
        break;
      case 'compliance':
        reportData = await generateComplianceReport(filters, dateRange, groupBy);
        break;
      case 'financial':
        reportData = await generateFinancialReport(filters, dateRange, groupBy);
        break;
      case 'audit':
        reportData = await generateAuditReport(filters, dateRange, groupBy);
        break;
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid report type'
        });
    }

    res.json({
      success: true,
      report: {
        type: reportType,
        data: reportData,
        filters,
        dateRange,
        groupBy,
        format,
        generatedAt: new Date().toISOString(),
        generatedBy: userId
      }
    });
  } catch (error) {
    console.error('Generate custom report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate custom report'
    });
  }
});

// Helper functions for custom reports
async function generateLearnerReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let learners = dbData.learners || [];

  // Apply filters
  if (filters.status) {
    learners = learners.filter(l => l.status === filters.status);
  }
  if (filters.primaryNeed) {
    learners = learners.filter(l => l.primaryNeed === filters.primaryNeed);
  }
  if (filters.centreId) {
    learners = learners.filter(l => l.centreId === filters.centreId);
  }
  if (dateRange.start) {
    learners = learners.filter(l => new Date(l.createdAt) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    learners = learners.filter(l => new Date(l.createdAt) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    learners.forEach(learner => {
      const key = learner[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(learner);
    });
    return grouped;
  }

  return learners;
}

async function generateQualificationReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let qualifications = dbData.qualifications || [];

  // Apply filters
  if (filters.status) {
    qualifications = qualifications.filter(q => q.status === filters.status);
  }
  if (filters.level) {
    qualifications = qualifications.filter(q => q.level === filters.level);
  }
  if (filters.awardingBodyId) {
    qualifications = qualifications.filter(q => q.awardingBodyId === filters.awardingBodyId);
  }
  if (dateRange.start) {
    qualifications = qualifications.filter(q => new Date(q.createdAt) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    qualifications = qualifications.filter(q => new Date(q.createdAt) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    qualifications.forEach(qual => {
      const key = qual[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(qual);
    });
    return grouped;
  }

  return qualifications;
}

async function generateCentreReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let centres = dbData.centres || [];

  // Apply filters
  if (filters.status) {
    centres = centres.filter(c => c.status === filters.status);
  }
  if (filters.organizationId) {
    centres = centres.filter(c => c.organizationId === filters.organizationId);
  }
  if (dateRange.start) {
    centres = centres.filter(c => new Date(c.createdAt) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    centres = centres.filter(c => new Date(c.createdAt) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    centres.forEach(centre => {
      const key = centre[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(centre);
    });
    return grouped;
  }

  return centres;
}

async function generateComplianceReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let compliance = dbData.compliance || [];

  // Apply filters
  if (filters.status) {
    compliance = compliance.filter(c => c.status === filters.status);
  }
  if (filters.type) {
    compliance = compliance.filter(c => c.type === filters.type);
  }
  if (filters.organizationId) {
    compliance = compliance.filter(c => c.organizationId === filters.organizationId);
  }
  if (dateRange.start) {
    compliance = compliance.filter(c => new Date(c.createdAt) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    compliance = compliance.filter(c => new Date(c.createdAt) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    compliance.forEach(record => {
      const key = record[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(record);
    });
    return grouped;
  }

  return compliance;
}

async function generateFinancialReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let payments = dbData.payments || [];

  // Apply filters
  if (filters.status) {
    payments = payments.filter(p => p.status === filters.status);
  }
  if (filters.serviceType) {
    payments = payments.filter(p => p.serviceType === filters.serviceType);
  }
  if (dateRange.start) {
    payments = payments.filter(p => new Date(p.createdAt) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    payments = payments.filter(p => new Date(p.createdAt) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    payments.forEach(payment => {
      const key = payment[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(payment);
    });
    return grouped;
  }

  return payments;
}

async function generateAuditReport(filters, dateRange, groupBy) {
  const dbData = db.getDatabase();
  let auditLogs = dbData.auditLogs || [];

  // Apply filters
  if (filters.action) {
    auditLogs = auditLogs.filter(log => log.action === filters.action);
  }
  if (filters.severity) {
    auditLogs = auditLogs.filter(log => log.severity === filters.severity);
  }
  if (filters.userId) {
    auditLogs = auditLogs.filter(log => log.userId === filters.userId);
  }
  if (dateRange.start) {
    auditLogs = auditLogs.filter(log => new Date(log.timestamp) >= new Date(dateRange.start));
  }
  if (dateRange.end) {
    auditLogs = auditLogs.filter(log => new Date(log.timestamp) <= new Date(dateRange.end));
  }

  // Group by specified field
  if (groupBy) {
    const grouped = {};
    auditLogs.forEach(log => {
      const key = log[groupBy] || 'Unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(log);
    });
    return grouped;
  }

  return auditLogs;
}

module.exports = router;
