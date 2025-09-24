const { db } = require('../config/database');
const { logActivity } = require('./auditService');

class PredictiveComplianceService {
  constructor() {
    this.riskThresholds = {
      low: 0.3,
      medium: 0.6,
      high: 0.8,
      critical: 0.9
    };
    
    this.complianceFactors = {
      centre: {
        registration: 0.2,
        policies: 0.15,
        staff: 0.15,
        facilities: 0.1,
        assessments: 0.2,
        reporting: 0.2
      },
      awardingBody: {
        qualifications: 0.3,
        centreApproval: 0.25,
        monitoring: 0.2,
        reporting: 0.15,
        payments: 0.1
      },
      learner: {
        progress: 0.4,
        assessments: 0.3,
        support: 0.2,
        outcomes: 0.1
      }
    };
  }

  // Analyze centre compliance risk
  async analyzeCentreRisk(centreId) {
    try {
      const centre = await this.getCentreData(centreId);
      if (!centre) return null;

      const riskScore = await this.calculateRiskScore(centre, 'centre');
      const riskLevel = this.determineRiskLevel(riskScore);
      const recommendations = await this.generateRecommendations(centre, riskScore, 'centre');
      
      const analysis = {
        centreId,
        riskScore,
        riskLevel,
        recommendations,
        timestamp: new Date().toISOString(),
        factors: this.analyzeFactors(centre, 'centre')
      };

      // Log analysis
      await logActivity('predictive_compliance', 'centre_analysis', {
        centreId,
        riskScore,
        riskLevel
      });

      return analysis;
    } catch (error) {
      console.error('Error analyzing centre risk:', error);
      throw error;
    }
  }

  // Analyze awarding body compliance risk
  async analyzeAwardingBodyRisk(awardingBodyId) {
    try {
      const awardingBody = await this.getAwardingBodyData(awardingBodyId);
      if (!awardingBody) return null;

      const riskScore = await this.calculateRiskScore(awardingBody, 'awardingBody');
      const riskLevel = this.determineRiskLevel(riskScore);
      const recommendations = await this.generateRecommendations(awardingBody, riskScore, 'awardingBody');
      
      const analysis = {
        awardingBodyId,
        riskScore,
        riskLevel,
        recommendations,
        timestamp: new Date().toISOString(),
        factors: this.analyzeFactors(awardingBody, 'awardingBody')
      };

      // Log analysis
      await logActivity('predictive_compliance', 'awarding_body_analysis', {
        awardingBodyId,
        riskScore,
        riskLevel
      });

      return analysis;
    } catch (error) {
      console.error('Error analyzing awarding body risk:', error);
      throw error;
    }
  }

  // Calculate risk score based on multiple factors
  async calculateRiskScore(entity, type) {
    const factors = this.complianceFactors[type];
    let totalScore = 0;
    let totalWeight = 0;

    for (const [factor, weight] of Object.entries(factors)) {
      const factorScore = await this.evaluateFactor(entity, factor, type);
      totalScore += factorScore * weight;
      totalWeight += weight;
    }

    return totalWeight > 0 ? totalScore / totalWeight : 0;
  }

  // Evaluate specific compliance factor
  async evaluateFactor(entity, factor, type) {
    switch (factor) {
      case 'registration':
        return this.evaluateRegistration(entity);
      case 'policies':
        return this.evaluatePolicies(entity);
      case 'staff':
        return this.evaluateStaff(entity);
      case 'facilities':
        return this.evaluateFacilities(entity);
      case 'assessments':
        return this.evaluateAssessments(entity);
      case 'reporting':
        return this.evaluateReporting(entity);
      case 'qualifications':
        return this.evaluateQualifications(entity);
      case 'centreApproval':
        return this.evaluateCentreApproval(entity);
      case 'monitoring':
        return this.evaluateMonitoring(entity);
      case 'payments':
        return this.evaluatePayments(entity);
      case 'progress':
        return this.evaluateProgress(entity);
      case 'support':
        return this.evaluateSupport(entity);
      case 'outcomes':
        return this.evaluateOutcomes(entity);
      default:
        return 0.5; // Default neutral score
    }
  }

  // Evaluate registration compliance
  evaluateRegistration(centre) {
    let score = 0;
    
    if (centre.registrationStatus === 'approved') score += 0.4;
    if (centre.registrationDate && this.isRecent(centre.registrationDate, 365)) score += 0.3;
    if (centre.registrationDocuments && centre.registrationDocuments.length > 0) score += 0.3;
    
    return Math.min(score, 1);
  }

  // Evaluate policy compliance
  evaluatePolicies(centre) {
    let score = 0;
    const requiredPolicies = ['safeguarding', 'equality', 'assessment', 'complaints'];
    const existingPolicies = centre.policies || [];
    
    const policyCount = requiredPolicies.filter(policy => 
      existingPolicies.some(p => p.type === policy && p.status === 'approved')
    ).length;
    
    score = policyCount / requiredPolicies.length;
    return score;
  }

  // Evaluate staff compliance
  evaluateStaff(centre) {
    let score = 0;
    const staff = centre.staff || [];
    
    if (staff.length > 0) {
      const dbsChecked = staff.filter(s => s.dbsStatus === 'approved').length;
      const qualified = staff.filter(s => s.qualifications && s.qualifications.length > 0).length;
      
      score = (dbsChecked + qualified) / (staff.length * 2);
    }
    
    return Math.min(score, 1);
  }

  // Evaluate facilities compliance
  evaluateFacilities(centre) {
    let score = 0;
    const facilities = centre.facilities || {};
    
    if (facilities.accessibility) score += 0.4;
    if (facilities.assessment) score += 0.3;
    if (facilities.support) score += 0.3;
    
    return Math.min(score, 1);
  }

  // Evaluate assessment compliance
  evaluateAssessments(centre) {
    let score = 0;
    const assessments = centre.assessments || [];
    
    if (assessments.length > 0) {
      const completed = assessments.filter(a => a.status === 'completed').length;
      const onTime = assessments.filter(a => this.isOnTime(a)).length;
      
      score = (completed + onTime) / (assessments.length * 2);
    }
    
    return Math.min(score, 1);
  }

  // Evaluate reporting compliance
  evaluateReporting(entity) {
    let score = 0;
    const reports = entity.reports || [];
    
    if (reports.length > 0) {
      const recent = reports.filter(r => this.isRecent(r.date, 90)).length;
      const complete = reports.filter(r => r.status === 'complete').length;
      
      score = (recent + complete) / (reports.length * 2);
    }
    
    return Math.min(score, 1);
  }

  // Determine risk level based on score
  determineRiskLevel(score) {
    if (score >= this.riskThresholds.critical) return 'critical';
    if (score >= this.riskThresholds.high) return 'high';
    if (score >= this.riskThresholds.medium) return 'medium';
    return 'low';
  }

  // Generate recommendations based on risk analysis
  async generateRecommendations(entity, riskScore, type) {
    const recommendations = [];
    
    if (riskScore >= this.riskThresholds.high) {
      recommendations.push({
        priority: 'high',
        category: 'immediate_action',
        title: 'Immediate Compliance Review Required',
        description: 'High risk detected. Immediate review and corrective action needed.',
        actions: [
          'Schedule compliance review meeting',
          'Implement corrective action plan',
          'Increase monitoring frequency'
        ]
      });
    }
    
    if (riskScore >= this.riskThresholds.medium) {
      recommendations.push({
        priority: 'medium',
        category: 'improvement',
        title: 'Compliance Improvement Plan',
        description: 'Medium risk detected. Implement improvement measures.',
        actions: [
          'Review and update policies',
          'Enhance staff training',
          'Improve reporting processes'
        ]
      });
    }
    
    // Add specific recommendations based on factors
    const factors = this.analyzeFactors(entity, type);
    for (const [factor, score] of Object.entries(factors)) {
      if (score < 0.5) {
        recommendations.push({
          priority: 'medium',
          category: factor,
          title: `Improve ${factor} compliance`,
          description: `${factor} compliance is below standard.`,
          actions: this.getFactorRecommendations(factor)
        });
      }
    }
    
    return recommendations;
  }

  // Analyze individual factors
  analyzeFactors(entity, type) {
    const factors = {};
    const factorTypes = this.complianceFactors[type];
    
    for (const factor of Object.keys(factorTypes)) {
      factors[factor] = this.evaluateFactor(entity, factor, type);
    }
    
    return factors;
  }

  // Get specific recommendations for factor
  getFactorRecommendations(factor) {
    const recommendations = {
      registration: ['Update registration documents', 'Renew registration if expired'],
      policies: ['Review and update policies', 'Ensure all required policies are in place'],
      staff: ['Conduct DBS checks', 'Provide staff training', 'Verify qualifications'],
      facilities: ['Improve accessibility', 'Update assessment facilities', 'Enhance support areas'],
      assessments: ['Improve assessment processes', 'Ensure timely completion', 'Enhance quality'],
      reporting: ['Improve reporting frequency', 'Enhance report quality', 'Ensure completeness']
    };
    
    return recommendations[factor] || ['Review and improve compliance'];
  }

  // Helper methods
  isRecent(date, days) {
    const now = new Date();
    const targetDate = new Date(date);
    const diffTime = Math.abs(now - targetDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= days;
  }

  isOnTime(assessment) {
    if (!assessment.dueDate) return true;
    const now = new Date();
    const dueDate = new Date(assessment.dueDate);
    return now <= dueDate;
  }

  async getCentreData(centreId) {
    const db = require('../config/database').getDatabase();
    return db.centres.find(c => c.id === centreId);
  }

  async getAwardingBodyData(awardingBodyId) {
    const db = require('../config/database').getDatabase();
    return db.awardingBodies.find(ab => ab.id === awardingBodyId);
  }
}

module.exports = new PredictiveComplianceService();
