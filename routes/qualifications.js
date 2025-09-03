const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireRole, requireOrganizationAccess } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Get all qualifications (public read)
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, status, level, awardingBodyId, search } = req.query;
    let qualifications = db.getQualifications();

    // Apply filters
    if (status) {
      qualifications = qualifications.filter(q => q.status === status);
    }
    if (level) {
      qualifications = qualifications.filter(q => q.level === level);
    }
    if (awardingBodyId) {
      qualifications = qualifications.filter(q => q.awardingBodyId === awardingBodyId);
    }
    if (search) {
      qualifications = qualifications.filter(q => 
        q.title.toLowerCase().includes(search.toLowerCase()) ||
        q.description.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedQualifications = qualifications.slice(startIndex, endIndex);

    res.json({
      qualifications: paginatedQualifications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: qualifications.length,
        pages: Math.ceil(qualifications.length / limit)
      }
    });
  } catch (error) {
    console.error('Get qualifications error:', error);
    res.status(500).json({ error: 'Failed to get qualifications' });
  }
});

// Get qualification by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const qualifications = db.getQualifications();
    const qualification = qualifications.find(q => q.id === id);

    if (!qualification) {
      return res.status(404).json({ error: 'Qualification not found' });
    }

    res.json({ qualification });
  } catch (error) {
    console.error('Get qualification error:', error);
    res.status(500).json({ error: 'Failed to get qualification' });
  }
});

// Create new qualification
router.post('/', authenticateToken, requireRole(['admin', 'awarding-body']), [
  body('title').trim().isLength({ min: 5, max: 100 }),
  body('description').trim().isLength({ min: 20, max: 1000 }),
  body('level').isIn(['Entry', 'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']),
  body('credits').isInt({ min: 1, max: 120 }),
  body('duration').trim().isLength({ min: 1, max: 50 }),
  body('senSpecializations').optional().isArray(),
  body('assessmentMethods').optional().isArray()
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
      title, 
      description, 
      level, 
      credits, 
      duration, 
      senSpecializations = [], 
      assessmentMethods = [] 
    } = req.body;
    const userId = req.user.userId;

    // Create qualification
    const qualificationId = uuidv4();
    const qualification = {
      id: qualificationId,
      title,
      description,
      level,
      credits: parseInt(credits),
      duration,
      awardingBodyId: req.user.organizationId,
      status: 'pending',
      senSpecializations,
      assessmentMethods,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: userId,
      metadata: {
        regulatoryFramework: 'SEN RQF',
        targetAge: '14-16',
        neurodiverseFriendly: true,
        accessibilityFeatures: [],
        supportMaterials: []
      }
    };

    const success = db.createQualification(qualification);

    if (success) {
      await logActivity({
        userId,
        action: 'qualification_created',
        details: { qualificationId, title, level },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        message: 'Qualification created successfully',
        qualification
      });
    } else {
      res.status(500).json({ error: 'Failed to create qualification' });
    }
  } catch (error) {
    console.error('Create qualification error:', error);
    res.status(500).json({ error: 'Failed to create qualification' });
  }
});

// Update qualification
router.put('/:id', authenticateToken, requireRole(['admin', 'awarding-body']), [
  body('title').optional().trim().isLength({ min: 5, max: 100 }),
  body('description').optional().trim().isLength({ min: 20, max: 1000 }),
  body('credits').optional().isInt({ min: 1, max: 120 }),
  body('duration').optional().trim().isLength({ min: 1, max: 50 })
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

    // Get existing qualification
    const qualifications = db.getQualifications();
    const qualificationIndex = qualifications.findIndex(q => q.id === id);

    if (qualificationIndex === -1) {
      return res.status(404).json({ error: 'Qualification not found' });
    }

    const qualification = qualifications[qualificationIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && qualification.awardingBodyId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update qualification
    qualifications[qualificationIndex] = {
      ...qualification,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    const dbData = require('../config/database').getDatabase();
    dbData.qualifications = qualifications;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'qualification_updated',
        details: { qualificationId: id, fields: Object.keys(updates) },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Qualification updated successfully',
        qualification: qualifications[qualificationIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update qualification' });
    }
  } catch (error) {
    console.error('Update qualification error:', error);
    res.status(500).json({ error: 'Failed to update qualification' });
  }
});

// Update qualification status (admin only)
router.put('/:id/status', authenticateToken, requireRole(['admin']), [
  body('status').isIn(['pending', 'approved', 'suspended', 'rejected']),
  body('reason').optional().trim().isLength({ max: 500 })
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
    const { status, reason } = req.body;
    const userId = req.user.userId;

    // Get existing qualification
    const qualifications = db.getQualifications();
    const qualificationIndex = qualifications.findIndex(q => q.id === id);

    if (qualificationIndex === -1) {
      return res.status(404).json({ error: 'Qualification not found' });
    }

    // Update status
    qualifications[qualificationIndex].status = status;
    qualifications[qualificationIndex].statusReason = reason;
    qualifications[qualificationIndex].statusUpdatedAt = new Date().toISOString();
    qualifications[qualificationIndex].statusUpdatedBy = userId;
    qualifications[qualificationIndex].updatedAt = new Date().toISOString();

    const dbData = require('../config/database').getDatabase();
    dbData.qualifications = qualifications;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'qualification_status_updated',
        details: { qualificationId: id, status, reason },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Qualification status updated successfully',
        qualification: qualifications[qualificationIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update qualification status' });
    }
  } catch (error) {
    console.error('Update qualification status error:', error);
    res.status(500).json({ error: 'Failed to update qualification status' });
  }
});

// Get qualification framework
router.get('/framework/overview', async (req, res) => {
  try {
    const qualifications = db.getQualifications({ status: 'approved' });
    
    const framework = {
      totalQualifications: qualifications.length,
      levels: {},
      senSpecializations: {},
      awardingBodies: {}
    };

    // Group by level
    qualifications.forEach(qual => {
      if (!framework.levels[qual.level]) {
        framework.levels[qual.level] = 0;
      }
      framework.levels[qual.level]++;

      // Group by SEN specializations
      qual.senSpecializations.forEach(spec => {
        if (!framework.senSpecializations[spec]) {
          framework.senSpecializations[spec] = 0;
        }
        framework.senSpecializations[spec]++;
      });

      // Group by awarding body
      const awardingBody = db.getOrganizationById(qual.awardingBodyId);
      if (awardingBody) {
        if (!framework.awardingBodies[awardingBody.name]) {
          framework.awardingBodies[awardingBody.name] = 0;
        }
        framework.awardingBodies[awardingBody.name]++;
      }
    });

    res.json({ framework });
  } catch (error) {
    console.error('Get qualification framework error:', error);
    res.status(500).json({ error: 'Failed to get qualification framework' });
  }
});

// Verify certificate
router.post('/verify-certificate', async (req, res) => {
  try {
    const { certificateNumber, learnerName } = req.body;

    if (!certificateNumber) {
      return res.status(400).json({ error: 'Certificate number is required' });
    }

    // In a real implementation, this would query the certificate database
    // For now, we'll simulate a verification
    const isValid = certificateNumber.length >= 10 && certificateNumber.match(/^[A-Z0-9]+$/);

    res.json({
      valid: isValid,
      certificateNumber,
      verificationDate: new Date().toISOString(),
      message: isValid ? 'Certificate verified successfully' : 'Certificate not found or invalid'
    });
  } catch (error) {
    console.error('Verify certificate error:', error);
    res.status(500).json({ error: 'Failed to verify certificate' });
  }
});

module.exports = router;
