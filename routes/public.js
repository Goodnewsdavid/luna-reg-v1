const express = require('express');
const { db } = require('../config/database');

const router = express.Router();

// Get public qualification framework
router.get('/qualifications', async (req, res) => {
  try {
    const { level, search, limit = 20 } = req.query;
    let qualifications = db.getQualifications({ status: 'approved' });

    // Apply filters
    if (level) {
      qualifications = qualifications.filter(q => q.level === level);
    }
    if (search) {
      qualifications = qualifications.filter(q => 
        q.title.toLowerCase().includes(search.toLowerCase()) ||
        q.description.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Limit results
    const limitedQualifications = qualifications.slice(0, parseInt(limit));

    res.json({
      qualifications: limitedQualifications,
      total: qualifications.length,
      filters: { level, search }
    });
  } catch (error) {
    console.error('Get public qualifications error:', error);
    res.status(500).json({ error: 'Failed to get qualifications' });
  }
});

// Get public qualification by ID
router.get('/qualifications/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const qualifications = db.getQualifications({ status: 'approved' });
    const qualification = qualifications.find(q => q.id === id);

    if (!qualification) {
      return res.status(404).json({ error: 'Qualification not found' });
    }

    res.json({ qualification });
  } catch (error) {
    console.error('Get public qualification error:', error);
    res.status(500).json({ error: 'Failed to get qualification' });
  }
});

// Get public centres
router.get('/centres', async (req, res) => {
  try {
    const { status = 'approved', search, limit = 20 } = req.query;
    let centres = db.getCentres({ status });

    // Apply search filter
    if (search) {
      centres = centres.filter(c => 
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.address.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Limit results
    const limitedCentres = centres.slice(0, parseInt(limit));

    res.json({
      centres: limitedCentres,
      total: centres.length,
      filters: { status, search }
    });
  } catch (error) {
    console.error('Get public centres error:', error);
    res.status(500).json({ error: 'Failed to get centres' });
  }
});

// Get public centre by ID
router.get('/centres/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const centres = db.getCentres({ status: 'approved' });
    const centre = centres.find(c => c.id === id);

    if (!centre) {
      return res.status(404).json({ error: 'Centre not found' });
    }

    // Remove sensitive information
    const publicCentre = {
      id: centre.id,
      name: centre.name,
      address: centre.address,
      contactEmail: centre.contactEmail,
      phone: centre.phone,
      qualifications: centre.qualifications,
      metadata: {
        senSpecializations: centre.metadata?.senSpecializations || [],
        facilities: centre.metadata?.facilities || []
      }
    };

    res.json({ centre: publicCentre });
  } catch (error) {
    console.error('Get public centre error:', error);
    res.status(500).json({ error: 'Failed to get centre' });
  }
});

// Get qualification framework overview
router.get('/framework', async (req, res) => {
  try {
    const qualifications = db.getQualifications({ status: 'approved' });
    const organizations = db.getDatabase().organizations;
    
    const framework = {
      overview: {
        totalQualifications: qualifications.length,
        totalAwardingBodies: organizations.filter(org => org.type === 'awarding-body' && org.status === 'approved').length,
        totalCentres: db.getCentres({ status: 'approved' }).length
      },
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
      const awardingBody = organizations.find(org => org.id === qual.awardingBodyId);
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

// Verify certificate (public endpoint)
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
      message: isValid ? 'Certificate verified successfully' : 'Certificate not found or invalid',
      // In a real implementation, this would include actual certificate details
      certificate: isValid ? {
        learnerName: learnerName || 'Verified Learner',
        qualification: 'SEN Qualification',
        level: 'Level 2',
        awardedDate: '2024-01-15',
        awardingBody: 'LUNA SEN Regulator'
      } : null
    });
  } catch (error) {
    console.error('Verify certificate error:', error);
    res.status(500).json({ error: 'Failed to verify certificate' });
  }
});

// Get regulatory information
router.get('/regulatory-info', async (req, res) => {
  try {
    const regulatoryInfo = {
      regulator: {
        name: 'LUNA SEN Regulator',
        description: 'UK\'s Premier SEN/Neurodiverse Qualification Regulator',
        established: '2024',
        jurisdiction: 'United Kingdom',
        website: 'https://lunaregulator.org',
        contact: {
          email: 'info@lunaregulator.org',
          phone: '+44 20 7946 0958',
          address: 'LUNA SEN Regulator, London, UK'
        }
      },
      framework: {
        name: 'SEN RQF (Special Educational Needs Regulated Qualifications Framework)',
        description: 'Specialized framework for SEN and neurodiverse learners aged 14-16',
        levels: ['Entry', 'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'],
        targetAge: '14-16',
        focus: 'SEN and neurodiverse learners'
      },
      standards: {
        accessibility: 'Full accessibility compliance for neurodiverse learners',
        assessment: 'Adaptive assessment methods for SEN learners',
        support: 'Comprehensive support systems and materials',
        quality: 'Rigorous quality assurance and monitoring'
      },
      compliance: {
        inspectionFrequency: 'Annual inspections for all approved centres',
        reportingRequirements: 'Regular compliance reporting and evidence submission',
        qualityAssurance: 'Continuous quality monitoring and improvement',
        sanctions: 'Progressive sanctions for non-compliance'
      }
    };

    res.json({ regulatoryInfo });
  } catch (error) {
    console.error('Get regulatory info error:', error);
    res.status(500).json({ error: 'Failed to get regulatory information' });
  }
});

// Get statistics
router.get('/statistics', async (req, res) => {
  try {
    const qualifications = db.getQualifications({ status: 'approved' });
    const centres = db.getCentres({ status: 'approved' });
    const organizations = db.getDatabase().organizations.filter(org => org.status === 'approved');

    const statistics = {
      qualifications: {
        total: qualifications.length,
        byLevel: {},
        bySpecialization: {}
      },
      centres: {
        total: centres.length,
        byRegion: {},
        bySpecialization: {}
      },
      awardingBodies: {
        total: organizations.filter(org => org.type === 'awarding-body').length,
        approved: organizations.filter(org => org.type === 'awarding-body' && org.status === 'approved').length
      },
      framework: {
        totalCredits: qualifications.reduce((sum, qual) => sum + qual.credits, 0),
        averageCredits: qualifications.length > 0 ? Math.round(qualifications.reduce((sum, qual) => sum + qual.credits, 0) / qualifications.length) : 0
      }
    };

    // Calculate breakdowns
    qualifications.forEach(qual => {
      statistics.qualifications.byLevel[qual.level] = (statistics.qualifications.byLevel[qual.level] || 0) + 1;
      qual.senSpecializations.forEach(spec => {
        statistics.qualifications.bySpecialization[spec] = (statistics.qualifications.bySpecialization[spec] || 0) + 1;
      });
    });

    centres.forEach(centre => {
      // Simple region mapping based on address (in real implementation, use proper geocoding)
      const region = centre.address.includes('London') ? 'London' : 
                    centre.address.includes('Manchester') ? 'North West' :
                    centre.address.includes('Birmingham') ? 'West Midlands' : 'Other';
      statistics.centres.byRegion[region] = (statistics.centres.byRegion[region] || 0) + 1;
      
      centre.metadata?.senSpecializations?.forEach(spec => {
        statistics.centres.bySpecialization[spec] = (statistics.centres.bySpecialization[spec] || 0) + 1;
      });
    });

    res.json({ statistics });
  } catch (error) {
    console.error('Get statistics error:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'LUNA SEN Regulator Public API',
      version: '1.0.0',
      database: 'connected',
      uptime: process.uptime()
    };

    res.json(health);
  } catch (error) {
    console.error('Health check error:', error);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed'
    });
  }
});

module.exports = router;
