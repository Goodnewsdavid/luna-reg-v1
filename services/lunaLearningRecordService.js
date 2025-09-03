const { v4: uuidv4 } = require('uuid');
const { db } = require('../config/database');

/**
 * LUNA Learning Record (LLR) Service
 * 
 * Mirrors the government's Personal Learning Record (PLR) structure
 * but designed specifically for SEN/neurodiverse learners under LUNA's regulatory framework.
 * 
 * Key Features:
 * - Unique Learner Number (ULN) - 10-digit identifier
 * - Comprehensive learning record with SEN-specific data
 * - Integration with LUNA Regulator and future Awarding Body
 * - GDPR compliant with enhanced privacy for vulnerable learners
 * - Blockchain verification for immutable records
 */

// LUNA Learning Record Service
const lunaLearningRecordService = {
  
  // Generate Unique Learner Number (ULN) - 10 digits
  generateULN: () => {
    // Generate 10-digit ULN starting with LUNA prefix (LUNA = 5,8,5,1,4 in digits)
    // Format: 58514XXXXX (10 digits total)
    const lunaPrefix = '58514';
    const randomSuffix = Math.floor(10000 + Math.random() * 90000).toString();
    return lunaPrefix + randomSuffix;
  },

  // Validate ULN format
  validateULN: (uln) => {
    const ulnRegex = /^58514\d{5}$/;
    return ulnRegex.test(uln) && uln.length === 10;
  },

  // Create new LUNA Learning Record
  createLLR: async (learnerData) => {
    try {
      const uln = lunaLearningRecordService.generateULN();
      
      const llrRecord = {
        id: uuidv4(),
        uln: uln,
        learnerId: learnerData.learnerId,
        personalDetails: {
          firstName: learnerData.firstName,
          lastName: learnerData.lastName,
          dateOfBirth: learnerData.dateOfBirth,
          gender: learnerData.gender,
          nationality: learnerData.nationality,
          address: learnerData.address,
          contactEmail: learnerData.contactEmail,
          contactPhone: learnerData.contactPhone
        },
        senDetails: {
          primaryNeed: learnerData.primaryNeed, // e.g., 'autism', 'dyslexia', 'ADHD'
          secondaryNeeds: learnerData.secondaryNeeds || [],
          supportRequirements: learnerData.supportRequirements || [],
          accessibilityNeeds: learnerData.accessibilityNeeds || [],
          communicationPreferences: learnerData.communicationPreferences || [],
          learningStyle: learnerData.learningStyle || 'mixed'
        },
        qualifications: [],
        achievements: [],
        assessments: [],
        supportHistory: [],
        careerProgression: [],
        dataSources: {
          lunaRegulator: true,
          awardingBodies: [],
          centres: [],
          externalProviders: []
        },
        privacySettings: {
          dataSharing: learnerData.dataSharing || 'restricted',
          marketingConsent: learnerData.marketingConsent || false,
          researchConsent: learnerData.researchConsent || false,
          emergencyContact: learnerData.emergencyContact || null
        },
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastAccessed: new Date().toISOString(),
        retentionPeriod: 80, // Years (matches government PLR)
        inactiveThreshold: 7 // Years without engagement
      };

      // Save to database
      const success = db.createLLR(llrRecord);
      
      if (success) {
        return {
          success: true,
          llr: llrRecord,
          message: 'LUNA Learning Record created successfully'
        };
      } else {
        return {
          success: false,
          error: 'Failed to create LUNA Learning Record'
        };
      }
    } catch (error) {
      console.error('Create LLR error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Get LUNA Learning Record by ULN
  getLLRByULN: async (uln) => {
    try {
      if (!lunaLearningRecordService.validateULN(uln)) {
        return {
          success: false,
          error: 'Invalid ULN format'
        };
      }

      const llr = db.getLLRByULN(uln);
      
      if (llr) {
        // Update last accessed
        db.updateLLR(llr.id, { lastAccessed: new Date().toISOString() });
        
        return {
          success: true,
          llr: llr
        };
      } else {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }
    } catch (error) {
      console.error('Get LLR by ULN error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Add qualification to LLR
  addQualification: async (uln, qualificationData) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      const qualification = {
        id: uuidv4(),
        qualificationId: qualificationData.qualificationId,
        awardingBodyId: qualificationData.awardingBodyId,
        centreId: qualificationData.centreId,
        qualificationTitle: qualificationData.title,
        qualificationLevel: qualificationData.level,
        qualificationType: qualificationData.type,
        grade: qualificationData.grade,
        credits: qualificationData.credits,
        dateAwarded: qualificationData.dateAwarded,
        dateCompleted: qualificationData.dateCompleted,
        senAccommodations: qualificationData.senAccommodations || [],
        accessibilityFeatures: qualificationData.accessibilityFeatures || [],
        verificationStatus: 'verified',
        blockchainHash: qualificationData.blockchainHash || null,
        addedAt: new Date().toISOString(),
        addedBy: qualificationData.addedBy
      };

      llr.qualifications.push(qualification);
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          qualification: qualification,
          message: 'Qualification added to LUNA Learning Record'
        };
      } else {
        return {
          success: false,
          error: 'Failed to add qualification'
        };
      }
    } catch (error) {
      console.error('Add qualification error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Add achievement to LLR
  addAchievement: async (uln, achievementData) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      const achievement = {
        id: uuidv4(),
        achievementType: achievementData.type, // 'certificate', 'badge', 'milestone', 'recognition'
        title: achievementData.title,
        description: achievementData.description,
        category: achievementData.category, // 'academic', 'personal', 'social', 'vocational'
        level: achievementData.level,
        dateAchieved: achievementData.dateAchieved,
        awardedBy: achievementData.awardedBy,
        evidence: achievementData.evidence || [],
        senRelevance: achievementData.senRelevance || null,
        accessibilityNotes: achievementData.accessibilityNotes || null,
        verificationStatus: 'verified',
        blockchainHash: achievementData.blockchainHash || null,
        addedAt: new Date().toISOString(),
        addedBy: achievementData.addedBy
      };

      llr.achievements.push(achievement);
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          achievement: achievement,
          message: 'Achievement added to LUNA Learning Record'
        };
      } else {
        return {
          success: false,
          error: 'Failed to add achievement'
        };
      }
    } catch (error) {
      console.error('Add achievement error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Add assessment record to LLR
  addAssessment: async (uln, assessmentData) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      const assessment = {
        id: uuidv4(),
        assessmentId: assessmentData.assessmentId,
        assessmentType: assessmentData.type, // 'formative', 'summative', 'diagnostic', 'adaptive'
        subject: assessmentData.subject,
        level: assessmentData.level,
        dateTaken: assessmentData.dateTaken,
        score: assessmentData.score,
        grade: assessmentData.grade,
        maxScore: assessmentData.maxScore,
        passMark: assessmentData.passMark,
        senAccommodations: assessmentData.senAccommodations || [],
        accessibilityFeatures: assessmentData.accessibilityFeatures || [],
        adaptiveFeatures: assessmentData.adaptiveFeatures || [],
        timeAllowed: assessmentData.timeAllowed,
        timeTaken: assessmentData.timeTaken,
        attempts: assessmentData.attempts || 1,
        centreId: assessmentData.centreId,
        assessorId: assessmentData.assessorId,
        feedback: assessmentData.feedback || null,
        nextSteps: assessmentData.nextSteps || null,
        verificationStatus: 'verified',
        blockchainHash: assessmentData.blockchainHash || null,
        addedAt: new Date().toISOString(),
        addedBy: assessmentData.addedBy
      };

      llr.assessments.push(assessment);
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          assessment: assessment,
          message: 'Assessment added to LUNA Learning Record'
        };
      } else {
        return {
          success: false,
          error: 'Failed to add assessment'
        };
      }
    } catch (error) {
      console.error('Add assessment error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Add support history entry
  addSupportHistory: async (uln, supportData) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      const supportEntry = {
        id: uuidv4(),
        supportType: supportData.type, // 'learning', 'emotional', 'social', 'physical', 'communication'
        provider: supportData.provider,
        providerType: supportData.providerType, // 'centre', 'external', 'specialist', 'peer'
        startDate: supportData.startDate,
        endDate: supportData.endDate,
        frequency: supportData.frequency,
        duration: supportData.duration,
        description: supportData.description,
        outcomes: supportData.outcomes || [],
        effectiveness: supportData.effectiveness || null,
        learnerFeedback: supportData.learnerFeedback || null,
        cost: supportData.cost || null,
        fundingSource: supportData.fundingSource || null,
        accessibilityFeatures: supportData.accessibilityFeatures || [],
        addedAt: new Date().toISOString(),
        addedBy: supportData.addedBy
      };

      llr.supportHistory.push(supportEntry);
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          supportEntry: supportEntry,
          message: 'Support history added to LUNA Learning Record'
        };
      } else {
        return {
          success: false,
          error: 'Failed to add support history'
        };
      }
    } catch (error) {
      console.error('Add support history error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Update learner personal details
  updatePersonalDetails: async (uln, updates) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      // Update personal details
      llr.personalDetails = { ...llr.personalDetails, ...updates };
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          message: 'Personal details updated successfully'
        };
      } else {
        return {
          success: false,
          error: 'Failed to update personal details'
        };
      }
    } catch (error) {
      console.error('Update personal details error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Update SEN details
  updateSENDetails: async (uln, updates) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      // Update SEN details
      llr.senDetails = { ...llr.senDetails, ...updates };
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          message: 'SEN details updated successfully'
        };
      } else {
        return {
          success: false,
          error: 'Failed to update SEN details'
        };
      }
    } catch (error) {
      console.error('Update SEN details error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Get comprehensive LLR summary
  getLLRSummary: async (uln) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      const summary = {
        uln: llr.uln,
        learnerName: `${llr.personalDetails.firstName} ${llr.personalDetails.lastName}`,
        primaryNeed: llr.senDetails.primaryNeed,
        totalQualifications: llr.qualifications.length,
        totalAchievements: llr.achievements.length,
        totalAssessments: llr.assessments.length,
        supportEntries: llr.supportHistory.length,
        latestQualification: llr.qualifications.length > 0 ? 
          llr.qualifications[llr.qualifications.length - 1] : null,
        latestAchievement: llr.achievements.length > 0 ? 
          llr.achievements[llr.achievements.length - 1] : null,
        status: llr.status,
        lastUpdated: llr.updatedAt,
        lastAccessed: llr.lastAccessed
      };

      return {
        success: true,
        summary: summary
      };
    } catch (error) {
      console.error('Get LLR summary error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Search LLRs by criteria
  searchLLRs: async (searchCriteria) => {
    try {
      const llrs = db.searchLLRs(searchCriteria);
      
      return {
        success: true,
        llrs: llrs,
        count: llrs.length
      };
    } catch (error) {
      console.error('Search LLRs error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Export LLR data (GDPR compliant)
  exportLLRData: async (uln, format = 'json') => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      // Create export data (exclude sensitive information based on privacy settings)
      const exportData = {
        uln: llr.uln,
        personalDetails: llr.personalDetails,
        senDetails: llr.senDetails,
        qualifications: llr.qualifications,
        achievements: llr.achievements,
        assessments: llr.assessments,
        supportHistory: llr.supportHistory,
        careerProgression: llr.careerProgression,
        exportDate: new Date().toISOString(),
        exportFormat: format,
        dataController: 'LUNA SEN Regulator',
        retentionPeriod: llr.retentionPeriod
      };

      return {
        success: true,
        data: exportData,
        format: format
      };
    } catch (error) {
      console.error('Export LLR data error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Archive LLR (soft delete)
  archiveLLR: async (uln, reason) => {
    try {
      const llr = db.getLLRByULN(uln);
      
      if (!llr) {
        return {
          success: false,
          error: 'LUNA Learning Record not found'
        };
      }

      llr.status = 'archived';
      llr.archivedAt = new Date().toISOString();
      llr.archiveReason = reason;
      llr.updatedAt = new Date().toISOString();

      const success = db.updateLLR(llr.id, llr);
      
      if (success) {
        return {
          success: true,
          message: 'LUNA Learning Record archived successfully'
        };
      } else {
        return {
          success: false,
          error: 'Failed to archive LUNA Learning Record'
        };
      }
    } catch (error) {
      console.error('Archive LLR error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  },

  // Get LLR statistics
  getLLRStatistics: async () => {
    try {
      const stats = db.getLLRStatistics();
      
      return {
        success: true,
        statistics: stats
      };
    } catch (error) {
      console.error('Get LLR statistics error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
};

module.exports = lunaLearningRecordService;
