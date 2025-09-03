const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, authorize } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const lunaLearningRecordService = require('../services/lunaLearningRecordService');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

/**
 * Learner Management Routes
 * 
 * Comprehensive learner registration and management system
 * integrated with LUNA Learning Record (LLR) system
 */

// All learner routes require authentication
router.use(authenticateToken);

// Get all learners (admin and centre access)
router.get('/', authorize(['admin', 'centre']), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search, primaryNeed, centreId } = req.query;
    let learners = db.getDatabase().learners || [];

    // Apply filters
    if (status) {
      learners = learners.filter(l => l.status === status);
    }
    if (search) {
      learners = learners.filter(l => 
        l.firstName.toLowerCase().includes(search.toLowerCase()) ||
        l.lastName.toLowerCase().includes(search.toLowerCase()) ||
        l.email.toLowerCase().includes(search.toLowerCase())
      );
    }
    if (primaryNeed) {
      learners = learners.filter(l => l.primaryNeed === primaryNeed);
    }
    if (centreId) {
      learners = learners.filter(l => l.centreId === centreId);
    }

    // Centre users can only see their own learners
    if (req.user.role === 'centre') {
      learners = learners.filter(l => l.centreId === req.user.organizationId);
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedLearners = learners.slice(startIndex, endIndex);

    res.json({
      success: true,
      learners: paginatedLearners,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: learners.length,
        pages: Math.ceil(learners.length / limit)
      }
    });
  } catch (error) {
    console.error('Get learners error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get learners'
    });
  }
});

// Get learner by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const learner = db.getDatabase().learners?.find(l => l.id === id);

    if (!learner) {
      return res.status(404).json({
        success: false,
        error: 'Learner not found'
      });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && learner.centreId !== req.user.organizationId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Get LLR summary if available
    let llrSummary = null;
    if (learner.uln) {
      const llrResult = await lunaLearningRecordService.getLLRSummary(learner.uln);
      if (llrResult.success) {
        llrSummary = llrResult.summary;
      }
    }

    res.json({
      success: true,
      learner: {
        ...learner,
        llrSummary
      }
    });
  } catch (error) {
    console.error('Get learner error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get learner'
    });
  }
});

// Register new learner
router.post('/register', [
  body('firstName').trim().isLength({ min: 1, max: 50 }).withMessage('First name is required'),
  body('lastName').trim().isLength({ min: 1, max: 50 }).withMessage('Last name is required'),
  body('dateOfBirth').isISO8601().withMessage('Valid date of birth is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').optional().trim().isMobilePhone(),
  body('address').trim().isLength({ min: 10, max: 500 }).withMessage('Address is required'),
  body('primaryNeed').trim().isLength({ min: 1, max: 100 }).withMessage('Primary SEN need is required'),
  body('secondaryNeeds').optional().isArray(),
  body('supportRequirements').optional().isArray(),
  body('accessibilityNeeds').optional().isArray(),
  body('communicationPreferences').optional().isArray(),
  body('learningStyle').optional().isIn(['visual', 'auditory', 'kinesthetic', 'mixed']),
  body('emergencyContact').isObject().withMessage('Emergency contact is required'),
  body('dataSharing').optional().isIn(['open', 'restricted', 'closed']).withMessage('Invalid data sharing preference')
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

    const learnerData = req.body;
    const userId = req.user.userId;

    // Create learner record
    const learnerId = uuidv4();
    const learner = {
      id: learnerId,
      firstName: learnerData.firstName,
      lastName: learnerData.lastName,
      dateOfBirth: learnerData.dateOfBirth,
      email: learnerData.email,
      phone: learnerData.phone,
      address: learnerData.address,
      primaryNeed: learnerData.primaryNeed,
      secondaryNeeds: learnerData.secondaryNeeds || [],
      supportRequirements: learnerData.supportRequirements || [],
      accessibilityNeeds: learnerData.accessibilityNeeds || [],
      communicationPreferences: learnerData.communicationPreferences || [],
      learningStyle: learnerData.learningStyle || 'mixed',
      emergencyContact: learnerData.emergencyContact,
      centreId: req.user.organizationId,
      status: 'pending',
      uln: null, // Will be generated when LLR is created
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: userId,
      metadata: {
        registrationSource: 'centre',
        dataSharing: learnerData.dataSharing || 'restricted',
        marketingConsent: learnerData.marketingConsent || false,
        researchConsent: learnerData.researchConsent || false
      }
    };

    // Save learner to database
    const dbData = db.getDatabase();
    if (!dbData.learners) {
      dbData.learners = [];
    }
    dbData.learners.push(learner);
    const success = db.saveDatabase(dbData);

    if (success) {
      // Create LUNA Learning Record
      const llrData = {
        learnerId: learnerId,
        firstName: learnerData.firstName,
        lastName: learnerData.lastName,
        dateOfBirth: learnerData.dateOfBirth,
        primaryNeed: learnerData.primaryNeed,
        secondaryNeeds: learnerData.secondaryNeeds || [],
        supportRequirements: learnerData.supportRequirements || [],
        accessibilityNeeds: learnerData.accessibilityNeeds || [],
        communicationPreferences: learnerData.communicationPreferences || [],
        learningStyle: learnerData.learningStyle || 'mixed',
        contactEmail: learnerData.email,
        contactPhone: learnerData.phone,
        address: learnerData.address,
        dataSharing: learnerData.dataSharing || 'restricted',
        marketingConsent: learnerData.marketingConsent || false,
        researchConsent: learnerData.researchConsent || false,
        emergencyContact: learnerData.emergencyContact
      };

      const llrResult = await lunaLearningRecordService.createLLR(llrData);

      if (llrResult.success) {
        // Update learner with ULN
        learner.uln = llrResult.llr.uln;
        learner.updatedAt = new Date().toISOString();
        
        const updatedDbData = db.getDatabase();
        const learnerIndex = updatedDbData.learners.findIndex(l => l.id === learnerId);
        if (learnerIndex !== -1) {
          updatedDbData.learners[learnerIndex] = learner;
          db.saveDatabase(updatedDbData);
        }

        // Log learner registration
        await logActivity({
          userId,
          action: 'learner_registered',
          details: { 
            learnerId, 
            uln: llrResult.llr.uln,
            primaryNeed: learnerData.primaryNeed,
            centreId: req.user.organizationId
          },
          ip: req.ip,
          userAgent: req.get('User-Agent')
        });

        res.status(201).json({
          success: true,
          message: 'Learner registered successfully',
          learner: {
            ...learner,
            uln: llrResult.llr.uln
          },
          llr: llrResult.llr
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to create LUNA Learning Record'
        });
      }
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to register learner'
      });
    }
  } catch (error) {
    console.error('Register learner error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to register learner'
    });
  }
});

// Update learner details
router.put('/:id', [
  body('firstName').optional().trim().isLength({ min: 1, max: 50 }),
  body('lastName').optional().trim().isLength({ min: 1, max: 50 }),
  body('email').optional().isEmail(),
  body('phone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ min: 10, max: 500 }),
  body('secondaryNeeds').optional().isArray(),
  body('supportRequirements').optional().isArray(),
  body('accessibilityNeeds').optional().isArray(),
  body('communicationPreferences').optional().isArray(),
  body('learningStyle').optional().isIn(['visual', 'auditory', 'kinesthetic', 'mixed'])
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

    const { id } = req.params;
    const updates = req.body;
    const userId = req.user.userId;

    // Get existing learner
    const dbData = db.getDatabase();
    const learnerIndex = dbData.learners?.findIndex(l => l.id === id);

    if (learnerIndex === -1 || !dbData.learners) {
      return res.status(404).json({
        success: false,
        error: 'Learner not found'
      });
    }

    const learner = dbData.learners[learnerIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && learner.centreId !== req.user.organizationId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Update learner
    dbData.learners[learnerIndex] = {
      ...learner,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    const success = db.saveDatabase(dbData);

    if (success) {
      // Update LLR if ULN exists
      if (learner.uln) {
        const llrUpdates = {};
        if (updates.firstName) llrUpdates.firstName = updates.firstName;
        if (updates.lastName) llrUpdates.lastName = updates.lastName;
        if (updates.email) llrUpdates.contactEmail = updates.email;
        if (updates.phone) llrUpdates.contactPhone = updates.phone;
        if (updates.address) llrUpdates.address = updates.address;

        if (Object.keys(llrUpdates).length > 0) {
          await lunaLearningRecordService.updatePersonalDetails(learner.uln, llrUpdates);
        }

        // Update SEN details
        const senUpdates = {};
        if (updates.secondaryNeeds) senUpdates.secondaryNeeds = updates.secondaryNeeds;
        if (updates.supportRequirements) senUpdates.supportRequirements = updates.supportRequirements;
        if (updates.accessibilityNeeds) senUpdates.accessibilityNeeds = updates.accessibilityNeeds;
        if (updates.communicationPreferences) senUpdates.communicationPreferences = updates.communicationPreferences;
        if (updates.learningStyle) senUpdates.learningStyle = updates.learningStyle;

        if (Object.keys(senUpdates).length > 0) {
          await lunaLearningRecordService.updateSENDetails(learner.uln, senUpdates);
        }
      }

      // Log learner update
      await logActivity({
        userId,
        action: 'learner_updated',
        details: { 
          learnerId: id, 
          uln: learner.uln,
          updatedFields: Object.keys(updates)
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'Learner updated successfully',
        learner: dbData.learners[learnerIndex]
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to update learner'
      });
    }
  } catch (error) {
    console.error('Update learner error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update learner'
    });
  }
});

// Update learner status (admin and centre access)
router.put('/:id/status', authorize(['admin', 'centre']), [
  body('status').isIn(['pending', 'active', 'inactive', 'suspended', 'graduated']).withMessage('Invalid status'),
  body('reason').optional().trim().isLength({ max: 500 })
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

    const { id } = req.params;
    const { status, reason } = req.body;
    const userId = req.user.userId;

    // Get existing learner
    const dbData = db.getDatabase();
    const learnerIndex = dbData.learners?.findIndex(l => l.id === id);

    if (learnerIndex === -1 || !dbData.learners) {
      return res.status(404).json({
        success: false,
        error: 'Learner not found'
      });
    }

    const learner = dbData.learners[learnerIndex];

    // Check access permissions
    if (req.user.role !== 'admin' && learner.centreId !== req.user.organizationId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Update status
    dbData.learners[learnerIndex].status = status;
    dbData.learners[learnerIndex].statusReason = reason;
    dbData.learners[learnerIndex].statusUpdatedAt = new Date().toISOString();
    dbData.learners[learnerIndex].statusUpdatedBy = userId;
    dbData.learners[learnerIndex].updatedAt = new Date().toISOString();

    const success = db.saveDatabase(dbData);

    if (success) {
      // Log status update
      await logActivity({
        userId,
        action: 'learner_status_updated',
        details: { 
          learnerId: id, 
          uln: learner.uln,
          status, 
          reason
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'Learner status updated successfully',
        learner: dbData.learners[learnerIndex]
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to update learner status'
      });
    }
  } catch (error) {
    console.error('Update learner status error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update learner status'
    });
  }
});

// Get learner's LLR
router.get('/:id/llr', async (req, res) => {
  try {
    const { id } = req.params;
    const learner = db.getDatabase().learners?.find(l => l.id === id);

    if (!learner) {
      return res.status(404).json({
        success: false,
        error: 'Learner not found'
      });
    }

    // Check access permissions
    if (req.user.role !== 'admin' && learner.centreId !== req.user.organizationId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    if (!learner.uln) {
      return res.status(404).json({
        success: false,
        error: 'LUNA Learning Record not found for this learner'
      });
    }

    const llrResult = await lunaLearningRecordService.getLLRByULN(learner.uln);

    if (llrResult.success) {
      res.json({
        success: true,
        llr: llrResult.llr
      });
    } else {
      res.status(404).json({
        success: false,
        error: llrResult.error
      });
    }
  } catch (error) {
    console.error('Get learner LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get learner LLR'
    });
  }
});

// Get learner statistics
router.get('/statistics/overview', authorize(['admin', 'centre']), async (req, res) => {
  try {
    const learners = db.getDatabase().learners || [];
    let filteredLearners = learners;

    // Centre users can only see their own learners
    if (req.user.role === 'centre') {
      filteredLearners = learners.filter(l => l.centreId === req.user.organizationId);
    }

    const statistics = {
      total: filteredLearners.length,
      byStatus: {},
      byPrimaryNeed: {},
      byCentre: {},
      recentRegistrations: 0,
      withLLR: 0
    };

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    filteredLearners.forEach(learner => {
      // Count by status
      statistics.byStatus[learner.status] = (statistics.byStatus[learner.status] || 0) + 1;
      
      // Count by primary need
      statistics.byPrimaryNeed[learner.primaryNeed] = (statistics.byPrimaryNeed[learner.primaryNeed] || 0) + 1;
      
      // Count by centre
      const centre = db.getOrganizationById(learner.centreId);
      const centreName = centre ? centre.name : 'Unknown Centre';
      statistics.byCentre[centreName] = (statistics.byCentre[centreName] || 0) + 1;
      
      // Count recent registrations
      if (new Date(learner.createdAt) > thirtyDaysAgo) {
        statistics.recentRegistrations++;
      }
      
      // Count with LLR
      if (learner.uln) {
        statistics.withLLR++;
      }
    });

    res.json({
      success: true,
      statistics
    });
  } catch (error) {
    console.error('Get learner statistics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get learner statistics'
    });
  }
});

// Search learners
router.get('/search/advanced', authorize(['admin', 'centre']), async (req, res) => {
  try {
    const { 
      query, 
      primaryNeed, 
      status, 
      centreId, 
      hasLLR, 
      dateFrom, 
      dateTo,
      page = 1, 
      limit = 20 
    } = req.query;

    let learners = db.getDatabase().learners || [];

    // Centre users can only see their own learners
    if (req.user.role === 'centre') {
      learners = learners.filter(l => l.centreId === req.user.organizationId);
    }

    // Apply filters
    if (query) {
      learners = learners.filter(l => 
        l.firstName.toLowerCase().includes(query.toLowerCase()) ||
        l.lastName.toLowerCase().includes(query.toLowerCase()) ||
        l.email.toLowerCase().includes(query.toLowerCase())
      );
    }
    if (primaryNeed) {
      learners = learners.filter(l => l.primaryNeed === primaryNeed);
    }
    if (status) {
      learners = learners.filter(l => l.status === status);
    }
    if (centreId) {
      learners = learners.filter(l => l.centreId === centreId);
    }
    if (hasLLR === 'true') {
      learners = learners.filter(l => l.uln);
    } else if (hasLLR === 'false') {
      learners = learners.filter(l => !l.uln);
    }
    if (dateFrom) {
      learners = learners.filter(l => new Date(l.createdAt) >= new Date(dateFrom));
    }
    if (dateTo) {
      learners = learners.filter(l => new Date(l.createdAt) <= new Date(dateTo));
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedLearners = learners.slice(startIndex, endIndex);

    res.json({
      success: true,
      learners: paginatedLearners,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: learners.length,
        pages: Math.ceil(learners.length / limit)
      }
    });
  } catch (error) {
    console.error('Advanced learner search error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search learners'
    });
  }
});

module.exports = router;
