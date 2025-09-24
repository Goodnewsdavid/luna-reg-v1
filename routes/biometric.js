const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { logActivity } = require('../services/auditService');
const modernBiometricAuth = require('../services/modernBiometricAuth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Check biometric registration status
router.post('/check-registration', authenticateToken, async (req, res) => {
    try {
        const { biometricType } = req.body;
        const userId = req.user.userId;

        if (!biometricType) {
            return res.status(400).json({
                error: 'Biometric type is required'
            });
        }

        // Check if user has registered this biometric type
        const userTemplates = modernBiometricAuth.getUserBiometricTemplates(userId);
        const hasRegistered = userTemplates.some(template => 
            template.type === biometricType && template.isActive
        );

        // Log check
        await logActivity({
            userId,
            action: 'biometric_check_registration',
            details: { biometricType, registered: hasRegistered },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            registered: hasRegistered,
            biometricType,
            userId
        });

    } catch (error) {
        console.error('Error checking biometric registration:', error);
        res.status(500).json({
            error: 'Failed to check biometric registration'
        });
    }
});

// Register biometric template
router.post('/register', authenticateToken, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { biometricType, biometricData } = req.body;
        const userId = req.user.userId;

        if (!biometricType || !biometricData) {
            return res.status(400).json({
                error: 'Biometric type and data are required'
            });
        }

        // Register biometric template
        const template = await modernBiometricAuth.registerBiometricTemplate(
            userId, 
            biometricType, 
            biometricData
        );

        // Log registration
        await logActivity({
            userId,
            action: 'biometric_registration',
            details: { 
                biometricType, 
                templateId: template.id,
                quality: template.quality,
                confidence: template.confidence
            },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            templateId: template.id,
            biometricType,
            quality: template.quality,
            confidence: template.confidence,
            message: 'Biometric template registered successfully'
        });

    } catch (error) {
        console.error('Error registering biometric:', error);
        
        // Log error
        await logActivity({
            userId: req.user?.userId,
            action: 'biometric_registration_error',
            details: { error: error.message },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.status(500).json({
            error: 'Failed to register biometric template',
            details: error.message
        });
    }
});

// Authenticate with biometric
router.post('/authenticate', async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { biometricType, biometricData, userId } = req.body;

        if (!biometricType || !biometricData) {
            return res.status(400).json({
                error: 'Biometric type and data are required'
            });
        }

        // Authenticate with biometric
        const result = await modernBiometricAuth.authenticateBiometric(
            userId, 
            biometricType, 
            biometricData
        );

        // Log authentication
        await logActivity({
            userId,
            action: 'biometric_authentication',
            details: { 
                biometricType, 
                success: result.success,
                confidence: result.confidence,
                templateId: result.templateId
            },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            result,
            message: 'Biometric authentication successful'
        });

    } catch (error) {
        console.error('Error authenticating with biometric:', error);
        
        // Log error
        await logActivity({
            userId: req.body?.userId,
            action: 'biometric_authentication_error',
            details: { error: error.message },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.status(401).json({
            error: 'Biometric authentication failed',
            details: error.message
        });
    }
});

// Get supported biometrics
router.get('/supported', (req, res) => {
    try {
        const supported = modernBiometricAuth.getSupportedBiometrics();
        
        res.json({
            supported,
            message: 'Supported biometric types retrieved'
        });

    } catch (error) {
        console.error('Error getting supported biometrics:', error);
        res.status(500).json({
            error: 'Failed to get supported biometrics'
        });
    }
});

// Get user's biometric templates
router.get('/templates', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const templates = modernBiometricAuth.getUserBiometricTemplates(userId);

        // Remove sensitive data
        const safeTemplates = templates.map(template => ({
            id: template.id,
            type: template.type,
            quality: template.quality,
            confidence: template.confidence,
            registeredAt: template.registeredAt,
            lastUsed: template.lastUsed,
            usageCount: template.usageCount,
            isActive: template.isActive
        }));

        // Log access
        await logActivity({
            userId,
            action: 'biometric_templates_access',
            details: { templateCount: templates.length },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            templates: safeTemplates,
            count: templates.length
        });

    } catch (error) {
        console.error('Error getting biometric templates:', error);
        res.status(500).json({
            error: 'Failed to get biometric templates'
        });
    }
});

// Deactivate biometric template
router.delete('/templates/:templateId', authenticateToken, async (req, res) => {
    try {
        const { templateId } = req.params;
        const userId = req.user.userId;

        // Check if template belongs to user
        const userTemplates = modernBiometricAuth.getUserBiometricTemplates(userId);
        const template = userTemplates.find(t => t.id === templateId);

        if (!template) {
            return res.status(404).json({
                error: 'Biometric template not found'
            });
        }

        // Deactivate template
        await modernBiometricAuth.deactivateBiometricTemplate(templateId);

        // Log deactivation
        await logActivity({
            userId,
            action: 'biometric_template_deactivated',
            details: { templateId, biometricType: template.type },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: 'Biometric template deactivated successfully'
        });

    } catch (error) {
        console.error('Error deactivating biometric template:', error);
        res.status(500).json({
            error: 'Failed to deactivate biometric template'
        });
    }
});

// Get biometric security status
router.get('/security-status', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const userTemplates = modernBiometricAuth.getUserBiometricTemplates(userId);
        
        const securityStatus = {
            userId,
            totalTemplates: userTemplates.length,
            activeTemplates: userTemplates.filter(t => t.isActive).length,
            biometricTypes: [...new Set(userTemplates.map(t => t.type))],
            lastUsed: userTemplates.reduce((latest, template) => {
                if (!latest || !template.lastUsed) return latest;
                if (!latest.lastUsed) return template;
                return new Date(template.lastUsed) > new Date(latest.lastUsed) ? template : latest;
            }, null)?.lastUsed,
            securityLevel: 'MAXIMUM',
            supportedBiometrics: modernBiometricAuth.getSupportedBiometrics()
        };

        // Log access
        await logActivity({
            userId,
            action: 'biometric_security_status_access',
            details: { templateCount: userTemplates.length },
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json(securityStatus);

    } catch (error) {
        console.error('Error getting biometric security status:', error);
        res.status(500).json({
            error: 'Failed to get biometric security status'
        });
    }
});

// Validate biometric data
router.post('/validate', async (req, res) => {
    try {
        const { biometricType, biometricData } = req.body;

        if (!biometricType || !biometricData) {
            return res.status(400).json({
                error: 'Biometric type and data are required'
            });
        }

        // Validate biometric data
        const validation = await modernBiometricAuth.validateBiometricData(
            biometricType, 
            biometricData
        );

        res.json({
            valid: validation.valid,
            quality: validation.quality,
            confidence: validation.confidence,
            error: validation.error
        });

    } catch (error) {
        console.error('Error validating biometric data:', error);
        res.status(500).json({
            error: 'Failed to validate biometric data'
        });
    }
});

// Check for spoofing
router.post('/spoof-check', async (req, res) => {
    try {
        const { biometricType, biometricData } = req.body;

        if (!biometricType || !biometricData) {
            return res.status(400).json({
                error: 'Biometric type and data are required'
            });
        }

        // Check for spoofing
        const spoofCheck = await modernBiometricAuth.checkForSpoofing(
            biometricType, 
            biometricData
        );

        res.json(spoofCheck);

    } catch (error) {
        console.error('Error checking for spoofing:', error);
        res.status(500).json({
            error: 'Failed to check for spoofing'
        });
    }
});

// Check liveness
router.post('/liveness-check', async (req, res) => {
    try {
        const { biometricType, biometricData } = req.body;

        if (!biometricType || !biometricData) {
            return res.status(400).json({
                error: 'Biometric type and data are required'
            });
        }

        // Check liveness
        const livenessCheck = await modernBiometricAuth.checkLiveness(
            biometricType, 
            biometricData
        );

        res.json(livenessCheck);

    } catch (error) {
        console.error('Error checking liveness:', error);
        res.status(500).json({
            error: 'Failed to check liveness'
        });
    }
});

module.exports = router;
