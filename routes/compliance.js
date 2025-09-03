const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireRole, requireOrganizationAccess } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Get compliance records
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, organizationId } = req.query;
    let records = db.getComplianceRecords();

    // Apply filters
    if (status) {
      records = records.filter(r => r.status === status);
    }
    if (organizationId) {
      records = records.filter(r => r.organizationId === organizationId);
    }

    // Check access permissions
    if (req.user.role !== 'admin') {
      records = records.filter(r => r.organizationId === req.user.organizationId);
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedRecords = records.slice(startIndex, endIndex);

    res.json({
      records: paginatedRecords,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: records.length,
        pages: Math.ceil(records.length / limit)
      }
    });
  } catch (error) {
    console.error('Get compliance records error:', error);
    res.status(500).json({ error: 'Failed to get compliance records' });
  }
});

// Get compliance record by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const records = db.getComplianceRecords();
    const record = records.find(r => r.id === id);

    if (!record) {
      return res.status(404).json({ error: 'Compliance record not found' });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && record.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ record });
  } catch (error) {
    console.error('Get compliance record error:', error);
    res.status(500).json({ error: 'Failed to get compliance record' });
  }
});

// Create compliance record (admin only)
router.post('/', authenticateToken, requireRole(['admin']), [
  body('organizationId').notEmpty(),
  body('type').isIn(['inspection', 'audit', 'review', 'assessment']),
  body('title').trim().isLength({ min: 5, max: 100 }),
  body('description').trim().isLength({ min: 20, max: 1000 }),
  body('priority').isIn(['low', 'medium', 'high', 'critical']),
  body('dueDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { 
      organizationId, 
      type, 
      title, 
      description, 
      priority, 
      dueDate,
      requirements = [],
      evidence = []
    } = req.body;
    const userId = req.user.userId;

    // Create compliance record
    const recordId = uuidv4();
    const record = {
      id: recordId,
      organizationId,
      type,
      title,
      description,
      priority,
      status: 'pending',
      dueDate,
      requirements,
      evidence,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: userId,
      metadata: {
        senSpecific: true,
        regulatoryFramework: 'SEN RQF',
        complianceLevel: 'full',
        riskAssessment: null,
        correctiveActions: []
      }
    };

    const success = db.createComplianceRecord(record);

    if (success) {
      await logActivity({
        userId,
        action: 'compliance_record_created',
        details: { recordId, type, title, organizationId },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        message: 'Compliance record created successfully',
        record
      });
    } else {
      res.status(500).json({ error: 'Failed to create compliance record' });
    }
  } catch (error) {
    console.error('Create compliance record error:', error);
    res.status(500).json({ error: 'Failed to create compliance record' });
  }
});

// Update compliance record
router.put('/:id', authenticateToken, [
  body('title').optional().trim().isLength({ min: 5, max: 100 }),
  body('description').optional().trim().isLength({ min: 20, max: 1000 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('dueDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const updates = req.body;
    const userId = req.user.userId;

    // Get existing record
    const records = db.getComplianceRecords();
    const recordIndex = records.findIndex(r => r.id === id);

    if (recordIndex === -1) {
      return res.status(404).json({ error: 'Compliance record not found' });
    }

    const record = records[recordIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && record.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update record
    records[recordIndex] = {
      ...record,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    const dbData = require('../config/database').getDatabase();
    dbData.compliance = records;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'compliance_record_updated',
        details: { recordId: id, fields: Object.keys(updates) },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Compliance record updated successfully',
        record: records[recordIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update compliance record' });
    }
  } catch (error) {
    console.error('Update compliance record error:', error);
    res.status(500).json({ error: 'Failed to update compliance record' });
  }
});

// Update compliance record status
router.put('/:id/status', authenticateToken, [
  body('status').isIn(['pending', 'in-progress', 'completed', 'overdue', 'cancelled']),
  body('notes').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { status, notes } = req.body;
    const userId = req.user.userId;

    // Get existing record
    const records = db.getComplianceRecords();
    const recordIndex = records.findIndex(r => r.id === id);

    if (recordIndex === -1) {
      return res.status(404).json({ error: 'Compliance record not found' });
    }

    const record = records[recordIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && record.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update status
    records[recordIndex].status = status;
    records[recordIndex].statusNotes = notes;
    records[recordIndex].statusUpdatedAt = new Date().toISOString();
    records[recordIndex].statusUpdatedBy = userId;
    records[recordIndex].updatedAt = new Date().toISOString();

    const dbData = require('../config/database').getDatabase();
    dbData.compliance = records;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'compliance_status_updated',
        details: { recordId: id, status, notes },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Compliance status updated successfully',
        record: records[recordIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update compliance status' });
    }
  } catch (error) {
    console.error('Update compliance status error:', error);
    res.status(500).json({ error: 'Failed to update compliance status' });
  }
});

// Submit evidence for compliance record
router.post('/:id/evidence', authenticateToken, [
  body('evidenceType').isIn(['document', 'photo', 'video', 'testimony', 'report']),
  body('description').trim().isLength({ min: 5, max: 500 }),
  body('fileUrl').optional().isURL()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { evidenceType, description, fileUrl } = req.body;
    const userId = req.user.userId;

    // Get existing record
    const records = db.getComplianceRecords();
    const recordIndex = records.findIndex(r => r.id === id);

    if (recordIndex === -1) {
      return res.status(404).json({ error: 'Compliance record not found' });
    }

    const record = records[recordIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && record.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Add evidence
    const evidence = {
      id: uuidv4(),
      type: evidenceType,
      description,
      fileUrl,
      submittedBy: userId,
      submittedAt: new Date().toISOString()
    };

    records[recordIndex].evidence.push(evidence);
    records[recordIndex].updatedAt = new Date().toISOString();

    const dbData = require('../config/database').getDatabase();
    dbData.compliance = records;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'compliance_evidence_submitted',
        details: { recordId: id, evidenceType, evidenceId: evidence.id },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Evidence submitted successfully',
        evidence
      });
    } else {
      res.status(500).json({ error: 'Failed to submit evidence' });
    }
  } catch (error) {
    console.error('Submit evidence error:', error);
    res.status(500).json({ error: 'Failed to submit evidence' });
  }
});

// Get compliance dashboard
router.get('/dashboard/overview', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = db.getUserById(userId);
    
    let records = db.getComplianceRecords();
    
    // Filter by organization if not admin
    if (user.role !== 'admin') {
      records = records.filter(r => r.organizationId === user.organizationId);
    }

    const dashboard = {
      totalRecords: records.length,
      statusBreakdown: {},
      priorityBreakdown: {},
      overdueCount: 0,
      upcomingDue: [],
      recentActivity: []
    };

    // Calculate breakdowns
    records.forEach(record => {
      // Status breakdown
      dashboard.statusBreakdown[record.status] = (dashboard.statusBreakdown[record.status] || 0) + 1;
      
      // Priority breakdown
      dashboard.priorityBreakdown[record.priority] = (dashboard.priorityBreakdown[record.priority] || 0) + 1;
      
      // Overdue count
      if (new Date(record.dueDate) < new Date() && record.status !== 'completed') {
        dashboard.overdueCount++;
      }
      
      // Upcoming due (next 30 days)
      const dueDate = new Date(record.dueDate);
      const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      if (dueDate <= thirtyDaysFromNow && dueDate >= new Date() && record.status !== 'completed') {
        dashboard.upcomingDue.push({
          id: record.id,
          title: record.title,
          dueDate: record.dueDate,
          priority: record.priority
        });
      }
    });

    // Sort upcoming due by date
    dashboard.upcomingDue.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

    res.json({ dashboard });
  } catch (error) {
    console.error('Get compliance dashboard error:', error);
    res.status(500).json({ error: 'Failed to get compliance dashboard' });
  }
});

module.exports = router;
