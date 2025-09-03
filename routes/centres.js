const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireRole, requireOrganizationAccess } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Get all centres (admin only)
router.get('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    let centres = db.getCentres();

    // Apply filters
    if (status) {
      centres = centres.filter(c => c.status === status);
    }
    if (search) {
      centres = centres.filter(c => 
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.contactEmail.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedCentres = centres.slice(startIndex, endIndex);

    res.json({
      centres: paginatedCentres,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: centres.length,
        pages: Math.ceil(centres.length / limit)
      }
    });
  } catch (error) {
    console.error('Get centres error:', error);
    res.status(500).json({ error: 'Failed to get centres' });
  }
});

// Get centre by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const centre = db.getCentres().find(c => c.id === id);

    if (!centre) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && centre.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ centre });
  } catch (error) {
    console.error('Get centre error:', error);
    res.status(500).json({ error: 'Failed to get centre' });
  }
});

// Create new centre
router.post('/', authenticateToken, requireRole(['admin', 'awarding-body']), [
  body('name').trim().isLength({ min: 2, max: 100 }),
  body('contactEmail').isEmail().normalizeEmail(),
  body('address').trim().isLength({ min: 10, max: 500 }),
  body('phone').optional().trim().isMobilePhone(),
  body('qualifications').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { name, contactEmail, address, phone, qualifications = [] } = req.body;
    const userId = req.user.userId;

    // Create centre
    const centreId = uuidv4();
    const centre = {
      id: centreId,
      name,
      contactEmail,
      address,
      phone,
      organizationId: req.user.organizationId,
      status: 'pending',
      qualifications,
      complianceStatus: 'pending',
      inspectionHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: userId,
      metadata: {
        senSpecializations: [],
        capacity: null,
        facilities: [],
        staffCount: null
      }
    };

    const success = db.createCentre(centre);

    if (success) {
      await logActivity({
        userId,
        action: 'centre_created',
        details: { centreId, name },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        message: 'Centre created successfully',
        centre
      });
    } else {
      res.status(500).json({ error: 'Failed to create centre' });
    }
  } catch (error) {
    console.error('Create centre error:', error);
    res.status(500).json({ error: 'Failed to create centre' });
  }
});

// Update centre
router.put('/:id', authenticateToken, requireOrganizationAccess(), [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('contactEmail').optional().isEmail().normalizeEmail(),
  body('address').optional().trim().isLength({ min: 10, max: 500 }),
  body('phone').optional().trim().isMobilePhone()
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

    // Get existing centre
    const centres = db.getCentres();
    const centreIndex = centres.findIndex(c => c.id === id);

    if (centreIndex === -1) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    const centre = centres[centreIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && centre.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update centre
    centres[centreIndex] = {
      ...centre,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    const dbData = require('../config/database').getDatabase();
    dbData.centres = centres;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'centre_updated',
        details: { centreId: id, fields: Object.keys(updates) },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Centre updated successfully',
        centre: centres[centreIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update centre' });
    }
  } catch (error) {
    console.error('Update centre error:', error);
    res.status(500).json({ error: 'Failed to update centre' });
  }
});

// Update centre status (admin only)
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

    // Get existing centre
    const centres = db.getCentres();
    const centreIndex = centres.findIndex(c => c.id === id);

    if (centreIndex === -1) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    // Update status
    centres[centreIndex].status = status;
    centres[centreIndex].statusReason = reason;
    centres[centreIndex].statusUpdatedAt = new Date().toISOString();
    centres[centreIndex].statusUpdatedBy = userId;
    centres[centreIndex].updatedAt = new Date().toISOString();

    const dbData = require('../config/database').getDatabase();
    dbData.centres = centres;
    const success = require('../config/database').saveDatabase(dbData);

    if (success) {
      await logActivity({
        userId,
        action: 'centre_status_updated',
        details: { centreId: id, status, reason },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        message: 'Centre status updated successfully',
        centre: centres[centreIndex]
      });
    } else {
      res.status(500).json({ error: 'Failed to update centre status' });
    }
  } catch (error) {
    console.error('Update centre status error:', error);
    res.status(500).json({ error: 'Failed to update centre status' });
  }
});

// Get centre compliance records
router.get('/:id/compliance', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const centre = db.getCentres().find(c => c.id === id);

    if (!centre) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && centre.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const complianceRecords = db.getComplianceRecords({ organizationId: centre.organizationId });

    res.json({ complianceRecords });
  } catch (error) {
    console.error('Get centre compliance error:', error);
    res.status(500).json({ error: 'Failed to get compliance records' });
  }
});

// Get centre inspection history
router.get('/:id/inspections', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const centre = db.getCentres().find(c => c.id === id);

    if (!centre) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && centre.organizationId !== req.user.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ inspections: centre.inspectionHistory || [] });
  } catch (error) {
    console.error('Get centre inspections error:', error);
    res.status(500).json({ error: 'Failed to get inspection history' });
  }
});

module.exports = router;
