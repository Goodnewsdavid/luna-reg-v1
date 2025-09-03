const express = require('express');
const { body, validationResult } = require('express-validator');
const lunaLearningRecordService = require('../services/lunaLearningRecordService');
const { authenticateToken, authorize } = require('../middleware/auth');
const { logActivity } = require('../services/auditService');
const { db } = require('../config/database');
const router = express.Router();

/**
 * LUNA Learning Record (LLR) Routes
 * 
 * Provides comprehensive API endpoints for managing LUNA Learning Records,
 * mirroring the government's Personal Learning Record (PLR) structure
 * but designed specifically for SEN/neurodiverse learners.
 */

// All LLR routes require authentication
router.use(authenticateToken);

// Create new LUNA Learning Record
router.post('/create', [
  body('learnerId').isUUID().withMessage('Valid learner ID is required'),
  body('firstName').trim().isLength({ min: 1, max: 50 }).withMessage('First name is required'),
  body('lastName').trim().isLength({ min: 1, max: 50 }).withMessage('Last name is required'),
  body('dateOfBirth').isISO8601().withMessage('Valid date of birth is required'),
  body('primaryNeed').trim().isLength({ min: 1, max: 100 }).withMessage('Primary SEN need is required'),
  body('contactEmail').isEmail().withMessage('Valid contact email is required'),
  body('contactPhone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ max: 500 }),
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

    const result = await lunaLearningRecordService.createLLR(req.body);

    if (result.success) {
      // Log LLR creation
      await logActivity({
        userId: req.user.userId,
        action: 'llr_created',
        details: { 
          uln: result.llr.uln, 
          learnerId: req.body.learnerId,
          primaryNeed: req.body.primaryNeed 
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'LUNA Learning Record created successfully',
        uln: result.llr.uln,
        llr: result.llr
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Create LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create LUNA Learning Record'
    });
  }
});

// Get LUNA Learning Record by ULN
router.get('/uln/:uln', async (req, res) => {
  try {
    const { uln } = req.params;
    const result = await lunaLearningRecordService.getLLRByULN(uln);

    if (result.success) {
      // Log LLR access
      await logActivity({
        userId: req.user.userId,
        action: 'llr_accessed',
        details: { uln: uln },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        llr: result.llr
      });
    } else {
      res.status(404).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Get LLR by ULN error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve LUNA Learning Record'
    });
  }
});

// Get LLR summary
router.get('/uln/:uln/summary', async (req, res) => {
  try {
    const { uln } = req.params;
    const result = await lunaLearningRecordService.getLLRSummary(uln);

    if (result.success) {
      res.json({
        success: true,
        summary: result.summary
      });
    } else {
      res.status(404).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Get LLR summary error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve LLR summary'
    });
  }
});

// Add qualification to LLR
router.post('/uln/:uln/qualifications', [
  body('qualificationId').isUUID().withMessage('Valid qualification ID is required'),
  body('awardingBodyId').isUUID().withMessage('Valid awarding body ID is required'),
  body('centreId').isUUID().withMessage('Valid centre ID is required'),
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Qualification title is required'),
  body('level').trim().isLength({ min: 1, max: 50 }).withMessage('Qualification level is required'),
  body('type').trim().isLength({ min: 1, max: 50 }).withMessage('Qualification type is required'),
  body('grade').optional().trim().isLength({ max: 20 }),
  body('dateAwarded').isISO8601().withMessage('Valid award date is required'),
  body('addedBy').isUUID().withMessage('Valid user ID is required')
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.addQualification(uln, req.body);

    if (result.success) {
      // Log qualification addition
      await logActivity({
        userId: req.user.userId,
        action: 'qualification_added_to_llr',
        details: { 
          uln: uln, 
          qualificationId: req.body.qualificationId,
          title: req.body.title,
          grade: req.body.grade
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'Qualification added to LUNA Learning Record',
        qualification: result.qualification
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Add qualification to LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add qualification to LLR'
    });
  }
});

// Add achievement to LLR
router.post('/uln/:uln/achievements', [
  body('type').isIn(['certificate', 'badge', 'milestone', 'recognition']).withMessage('Valid achievement type is required'),
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Achievement title is required'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('category').isIn(['academic', 'personal', 'social', 'vocational']).withMessage('Valid category is required'),
  body('level').optional().trim().isLength({ max: 50 }),
  body('dateAchieved').isISO8601().withMessage('Valid achievement date is required'),
  body('awardedBy').trim().isLength({ min: 1, max: 200 }).withMessage('Awarding body is required'),
  body('addedBy').isUUID().withMessage('Valid user ID is required')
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.addAchievement(uln, req.body);

    if (result.success) {
      // Log achievement addition
      await logActivity({
        userId: req.user.userId,
        action: 'achievement_added_to_llr',
        details: { 
          uln: uln, 
          achievementType: req.body.type,
          title: req.body.title,
          category: req.body.category
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'Achievement added to LUNA Learning Record',
        achievement: result.achievement
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Add achievement to LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add achievement to LLR'
    });
  }
});

// Add assessment to LLR
router.post('/uln/:uln/assessments', [
  body('assessmentId').isUUID().withMessage('Valid assessment ID is required'),
  body('type').isIn(['formative', 'summative', 'diagnostic', 'adaptive']).withMessage('Valid assessment type is required'),
  body('subject').trim().isLength({ min: 1, max: 100 }).withMessage('Subject is required'),
  body('level').trim().isLength({ min: 1, max: 50 }).withMessage('Assessment level is required'),
  body('dateTaken').isISO8601().withMessage('Valid assessment date is required'),
  body('score').isNumeric().withMessage('Valid score is required'),
  body('maxScore').isNumeric().withMessage('Valid maximum score is required'),
  body('centreId').isUUID().withMessage('Valid centre ID is required'),
  body('assessorId').isUUID().withMessage('Valid assessor ID is required'),
  body('addedBy').isUUID().withMessage('Valid user ID is required')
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.addAssessment(uln, req.body);

    if (result.success) {
      // Log assessment addition
      await logActivity({
        userId: req.user.userId,
        action: 'assessment_added_to_llr',
        details: { 
          uln: uln, 
          assessmentId: req.body.assessmentId,
          subject: req.body.subject,
          score: req.body.score,
          maxScore: req.body.maxScore
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'Assessment added to LUNA Learning Record',
        assessment: result.assessment
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Add assessment to LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add assessment to LLR'
    });
  }
});

// Add support history entry
router.post('/uln/:uln/support-history', [
  body('type').isIn(['learning', 'emotional', 'social', 'physical', 'communication']).withMessage('Valid support type is required'),
  body('provider').trim().isLength({ min: 1, max: 200 }).withMessage('Provider name is required'),
  body('providerType').isIn(['centre', 'external', 'specialist', 'peer']).withMessage('Valid provider type is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  body('description').trim().isLength({ min: 1, max: 1000 }).withMessage('Description is required'),
  body('addedBy').isUUID().withMessage('Valid user ID is required')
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.addSupportHistory(uln, req.body);

    if (result.success) {
      // Log support history addition
      await logActivity({
        userId: req.user.userId,
        action: 'support_history_added_to_llr',
        details: { 
          uln: uln, 
          supportType: req.body.type,
          provider: req.body.provider,
          providerType: req.body.providerType
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'Support history added to LUNA Learning Record',
        supportEntry: result.supportEntry
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Add support history to LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add support history to LLR'
    });
  }
});

// Update personal details
router.put('/uln/:uln/personal-details', [
  body('firstName').optional().trim().isLength({ min: 1, max: 50 }),
  body('lastName').optional().trim().isLength({ min: 1, max: 50 }),
  body('contactEmail').optional().isEmail(),
  body('contactPhone').optional().trim().isMobilePhone(),
  body('address').optional().trim().isLength({ max: 500 })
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.updatePersonalDetails(uln, req.body);

    if (result.success) {
      // Log personal details update
      await logActivity({
        userId: req.user.userId,
        action: 'llr_personal_details_updated',
        details: { 
          uln: uln, 
          updatedFields: Object.keys(req.body)
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'Personal details updated successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Update personal details error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update personal details'
    });
  }
});

// Update SEN details
router.put('/uln/:uln/sen-details', [
  body('primaryNeed').optional().trim().isLength({ min: 1, max: 100 }),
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

    const { uln } = req.params;
    const result = await lunaLearningRecordService.updateSENDetails(uln, req.body);

    if (result.success) {
      // Log SEN details update
      await logActivity({
        userId: req.user.userId,
        action: 'llr_sen_details_updated',
        details: { 
          uln: uln, 
          updatedFields: Object.keys(req.body)
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'SEN details updated successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Update SEN details error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update SEN details'
    });
  }
});

// Search LLRs
router.get('/search', async (req, res) => {
  try {
    const searchCriteria = {
      primaryNeed: req.query.primaryNeed,
      status: req.query.status,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      name: req.query.name
    };

    const result = await lunaLearningRecordService.searchLLRs(searchCriteria);

    res.json({
      success: true,
      llrs: result.llrs,
      count: result.count
    });
  } catch (error) {
    console.error('Search LLRs error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search LLRs'
    });
  }
});

// Export LLR data (GDPR compliant)
router.get('/uln/:uln/export', async (req, res) => {
  try {
    const { uln } = req.params;
    const format = req.query.format || 'json';
    
    const result = await lunaLearningRecordService.exportLLRData(uln, format);

    if (result.success) {
      // Log data export
      await logActivity({
        userId: req.user.userId,
        action: 'llr_data_exported',
        details: { 
          uln: uln, 
          format: format
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: result.data,
        format: result.format
      });
    } else {
      res.status(404).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Export LLR data error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export LLR data'
    });
  }
});

// Archive LLR (admin only)
router.put('/uln/:uln/archive', authorize(['admin']), [
  body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Archive reason is required')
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

    const { uln } = req.params;
    const { reason } = req.body;
    
    const result = await lunaLearningRecordService.archiveLLR(uln, reason);

    if (result.success) {
      // Log LLR archive
      await logActivity({
        userId: req.user.userId,
        action: 'llr_archived',
        details: { 
          uln: uln, 
          reason: reason
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'LUNA Learning Record archived successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Archive LLR error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to archive LLR'
    });
  }
});

// Get LLR statistics (admin only)
router.get('/statistics', authorize(['admin']), async (req, res) => {
  try {
    const result = await lunaLearningRecordService.getLLRStatistics();

    if (result.success) {
      res.json({
        success: true,
        statistics: result.statistics
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('Get LLR statistics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get LLR statistics'
    });
  }
});

// Validate ULN format
router.get('/validate-uln/:uln', async (req, res) => {
  try {
    const { uln } = req.params;
    const isValid = lunaLearningRecordService.validateULN(uln);
    
    res.json({
      success: true,
      uln: uln,
      valid: isValid
    });
  } catch (error) {
    console.error('Validate ULN error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate ULN'
    });
  }
});

module.exports = router;
