const { db } = require('../config/database');
const { logActivity } = require('./auditService');

class CrisisManagementService {
  constructor() {
    this.crisisLevels = {
      minor: { threshold: 0.6, responseTime: 30, escalation: 'supervisor' },
      major: { threshold: 0.8, responseTime: 15, escalation: 'manager' },
      critical: { threshold: 0.9, responseTime: 5, escalation: 'director' },
      emergency: { threshold: 0.95, responseTime: 1, escalation: 'minister' }
    };
    
    this.crisisTypes = {
      compliance_breach: 'Compliance Breach',
      data_security: 'Data Security Incident',
      system_failure: 'System Failure',
      regulatory_violation: 'Regulatory Violation',
      learner_safety: 'Learner Safety Concern',
      financial_irregularity: 'Financial Irregularity'
    };
  }

  // Detect and respond to crisis situations
  async detectCrisis(incident) {
    try {
      const crisisLevel = this.assessCrisisLevel(incident);
      const crisisId = this.generateCrisisId();
      
      const crisis = {
        id: crisisId,
        type: incident.type,
        level: crisisLevel,
        description: incident.description,
        timestamp: new Date().toISOString(),
        status: 'detected',
        assignedTo: null,
        responseTime: this.crisisLevels[crisisLevel].responseTime,
        escalation: this.crisisLevels[crisisLevel].escalation
      };

      // Log crisis detection
      await logActivity('crisis_management', 'crisis_detected', {
        crisisId,
        type: incident.type,
        level: crisisLevel
      });

      // Initiate response
      await this.initiateResponse(crisis);
      
      return crisis;
    } catch (error) {
      console.error('Error detecting crisis:', error);
      throw error;
    }
  }

  // Assess crisis level based on severity
  assessCrisisLevel(incident) {
    const severity = incident.severity || 0.5;
    const impact = incident.impact || 0.5;
    const urgency = incident.urgency || 0.5;
    
    const crisisScore = (severity + impact + urgency) / 3;
    
    if (crisisScore >= this.crisisLevels.emergency.threshold) return 'emergency';
    if (crisisScore >= this.crisisLevels.critical.threshold) return 'critical';
    if (crisisScore >= this.crisisLevels.major.threshold) return 'major';
    return 'minor';
  }

  // Initiate crisis response
  async initiateResponse(crisis) {
    try {
      // Assign crisis handler
      const handler = await this.assignHandler(crisis);
      crisis.assignedTo = handler;
      crisis.status = 'assigned';
      
      // Send notifications
      await this.sendNotifications(crisis);
      
      // Create response plan
      const responsePlan = await this.createResponsePlan(crisis);
      crisis.responsePlan = responsePlan;
      
      // Update crisis in database
      await this.updateCrisis(crisis);
      
      // Log response initiation
      await logActivity('crisis_management', 'response_initiated', {
        crisisId: crisis.id,
        handler: handler.id,
        level: crisis.level
      });
      
      return crisis;
    } catch (error) {
      console.error('Error initiating crisis response:', error);
      throw error;
    }
  }

  // Assign appropriate handler based on crisis level
  async assignHandler(crisis) {
    const handlers = await this.getAvailableHandlers();
    
    switch (crisis.level) {
      case 'emergency':
        return handlers.find(h => h.role === 'director' && h.available) || 
               handlers.find(h => h.role === 'manager' && h.available);
      case 'critical':
        return handlers.find(h => h.role === 'manager' && h.available) || 
               handlers.find(h => h.role === 'supervisor' && h.available);
      case 'major':
        return handlers.find(h => h.role === 'supervisor' && h.available) || 
               handlers.find(h => h.role === 'agent' && h.available);
      default:
        return handlers.find(h => h.role === 'agent' && h.available);
    }
  }

  // Send notifications to relevant stakeholders
  async sendNotifications(crisis) {
    const notifications = [];
    
    // Internal notifications
    notifications.push({
      type: 'internal',
      recipient: crisis.assignedTo,
      message: `Crisis detected: ${crisis.type} - Level: ${crisis.level}`,
      priority: crisis.level
    });
    
    // Escalation notifications
    if (crisis.level === 'critical' || crisis.level === 'emergency') {
      notifications.push({
        type: 'escalation',
        recipient: 'management',
        message: `Critical crisis requires immediate attention: ${crisis.type}`,
        priority: 'high'
      });
    }
    
    // Ministerial notifications for emergency level
    if (crisis.level === 'emergency') {
      notifications.push({
        type: 'ministerial',
        recipient: 'minister',
        message: `Emergency crisis detected: ${crisis.type}. Immediate action required.`,
        priority: 'critical'
      });
    }
    
    // Send notifications
    for (const notification of notifications) {
      await this.sendNotification(notification);
    }
  }

  // Create response plan based on crisis type and level
  async createResponsePlan(crisis) {
    const basePlan = {
      immediate: [],
      shortTerm: [],
      longTerm: [],
      stakeholders: [],
      resources: [],
      timeline: {}
    };
    
    switch (crisis.type) {
      case 'compliance_breach':
        return this.createComplianceBreachPlan(crisis, basePlan);
      case 'data_security':
        return this.createDataSecurityPlan(crisis, basePlan);
      case 'system_failure':
        return this.createSystemFailurePlan(crisis, basePlan);
      case 'regulatory_violation':
        return this.createRegulatoryViolationPlan(crisis, basePlan);
      case 'learner_safety':
        return this.createLearnerSafetyPlan(crisis, basePlan);
      case 'financial_irregularity':
        return this.createFinancialIrregularityPlan(crisis, basePlan);
      default:
        return this.createGenericPlan(crisis, basePlan);
    }
  }

  // Create compliance breach response plan
  createComplianceBreachPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Assess scope of breach',
      'Notify affected parties',
      'Implement containment measures',
      'Document all evidence'
    ];
    
    basePlan.shortTerm = [
      'Conduct detailed investigation',
      'Implement corrective measures',
      'Update compliance procedures',
      'Provide staff training'
    ];
    
    basePlan.longTerm = [
      'Review and update policies',
      'Implement monitoring systems',
      'Conduct regular audits',
      'Establish prevention measures'
    ];
    
    basePlan.stakeholders = ['compliance_team', 'legal_team', 'management'];
    basePlan.resources = ['compliance_experts', 'legal_advisors', 'audit_team'];
    
    return basePlan;
  }

  // Create data security response plan
  createDataSecurityPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Isolate affected systems',
      'Assess data exposure',
      'Notify data protection officer',
      'Implement security measures'
    ];
    
    basePlan.shortTerm = [
      'Conduct security audit',
      'Update security protocols',
      'Notify relevant authorities',
      'Implement enhanced monitoring'
    ];
    
    basePlan.longTerm = [
      'Review security architecture',
      'Implement advanced security measures',
      'Conduct staff security training',
      'Establish incident response procedures'
    ];
    
    basePlan.stakeholders = ['security_team', 'data_protection_officer', 'IT_team'];
    basePlan.resources = ['security_experts', 'forensic_analysts', 'legal_team'];
    
    return basePlan;
  }

  // Create system failure response plan
  createSystemFailurePlan(crisis, basePlan) {
    basePlan.immediate = [
      'Assess system impact',
      'Activate backup systems',
      'Notify users of disruption',
      'Implement workaround procedures'
    ];
    
    basePlan.shortTerm = [
      'Restore primary systems',
      'Investigate root cause',
      'Implement fixes',
      'Test system stability'
    ];
    
    basePlan.longTerm = [
      'Review system architecture',
      'Implement redundancy measures',
      'Update disaster recovery procedures',
      'Conduct system testing'
    ];
    
    basePlan.stakeholders = ['IT_team', 'technical_support', 'management'];
    basePlan.resources = ['system_engineers', 'backup_systems', 'technical_experts'];
    
    return basePlan;
  }

  // Create regulatory violation response plan
  createRegulatoryViolationPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Assess regulatory impact',
      'Notify regulatory authorities',
      'Implement corrective measures',
      'Document violation details'
    ];
    
    basePlan.shortTerm = [
      'Conduct regulatory review',
      'Implement compliance measures',
      'Update regulatory procedures',
      'Provide regulatory training'
    ];
    
    basePlan.longTerm = [
      'Establish compliance monitoring',
      'Regular regulatory audits',
      'Staff compliance training',
      'Regulatory relationship management'
    ];
    
    basePlan.stakeholders = ['regulatory_team', 'legal_team', 'compliance_team'];
    basePlan.resources = ['regulatory_experts', 'legal_advisors', 'compliance_specialists'];
    
    return basePlan;
  }

  // Create learner safety response plan
  createLearnerSafetyPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Ensure learner safety',
      'Notify safeguarding team',
      'Implement protective measures',
      'Document safety concerns'
    ];
    
    basePlan.shortTerm = [
      'Conduct safety investigation',
      'Implement safety measures',
      'Provide learner support',
      'Update safety procedures'
    ];
    
    basePlan.longTerm = [
      'Review safety policies',
      'Implement safety training',
      'Establish safety monitoring',
      'Create safety culture'
    ];
    
    basePlan.stakeholders = ['safeguarding_team', 'learner_support', 'management'];
    basePlan.resources = ['safeguarding_experts', 'learner_support_team', 'safety_specialists'];
    
    return basePlan;
  }

  // Create financial irregularity response plan
  createFinancialIrregularityPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Assess financial impact',
      'Notify finance team',
      'Implement financial controls',
      'Document irregularity details'
    ];
    
    basePlan.shortTerm = [
      'Conduct financial audit',
      'Implement financial controls',
      'Update financial procedures',
      'Provide financial training'
    ];
    
    basePlan.longTerm = [
      'Review financial systems',
      'Implement financial monitoring',
      'Establish financial controls',
      'Conduct regular audits'
    ];
    
    basePlan.stakeholders = ['finance_team', 'audit_team', 'management'];
    basePlan.resources = ['financial_experts', 'audit_specialists', 'legal_team'];
    
    return basePlan;
  }

  // Create generic response plan
  createGenericPlan(crisis, basePlan) {
    basePlan.immediate = [
      'Assess situation',
      'Notify relevant parties',
      'Implement containment measures',
      'Document incident details'
    ];
    
    basePlan.shortTerm = [
      'Conduct investigation',
      'Implement corrective measures',
      'Update procedures',
      'Provide training'
    ];
    
    basePlan.longTerm = [
      'Review systems and processes',
      'Implement monitoring',
      'Establish prevention measures',
      'Conduct regular reviews'
    ];
    
    basePlan.stakeholders = ['management', 'relevant_teams'];
    basePlan.resources = ['experts', 'specialists', 'support_teams'];
    
    return basePlan;
  }

  // Send notification to recipient
  async sendNotification(notification) {
    // Implementation would integrate with notification system
    console.log(`Notification sent: ${notification.type} to ${notification.recipient}`);
    
    // Log notification
    await logActivity('crisis_management', 'notification_sent', {
      type: notification.type,
      recipient: notification.recipient,
      priority: notification.priority
    });
  }

  // Update crisis in database
  async updateCrisis(crisis) {
    const db = require('../config/database').getDatabase();
    const crisisIndex = db.crises.findIndex(c => c.id === crisis.id);
    
    if (crisisIndex !== -1) {
      db.crises[crisisIndex] = crisis;
    } else {
      db.crises.push(crisis);
    }
    
    require('../config/database').saveDatabase(db);
  }

  // Get available handlers
  async getAvailableHandlers() {
    const db = require('../config/database').getDatabase();
    return db.handlers.filter(h => h.available && h.status === 'active');
  }

  // Generate unique crisis ID
  generateCrisisId() {
    return `crisis-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Monitor crisis resolution
  async monitorCrisis(crisisId) {
    const crisis = await this.getCrisis(crisisId);
    if (!crisis) return null;
    
    const resolution = await this.assessResolution(crisis);
    if (resolution.resolved) {
      crisis.status = 'resolved';
      crisis.resolution = resolution;
      crisis.resolvedAt = new Date().toISOString();
      
      await this.updateCrisis(crisis);
      await this.notifyResolution(crisis);
    }
    
    return crisis;
  }

  // Assess if crisis is resolved
  async assessResolution(crisis) {
    // Implementation would check if all response plan items are completed
    const resolution = {
      resolved: false,
      completionRate: 0,
      remainingTasks: [],
      lessonsLearned: []
    };
    
    // Check completion of response plan
    if (crisis.responsePlan) {
      const totalTasks = [
        ...crisis.responsePlan.immediate,
        ...crisis.responsePlan.shortTerm,
        ...crisis.responsePlan.longTerm
      ].length;
      
      const completedTasks = crisis.completedTasks || 0;
      resolution.completionRate = completedTasks / totalTasks;
      resolution.resolved = resolution.completionRate >= 0.9;
    }
    
    return resolution;
  }

  // Notify stakeholders of crisis resolution
  async notifyResolution(crisis) {
    const notification = {
      type: 'resolution',
      recipient: 'all_stakeholders',
      message: `Crisis resolved: ${crisis.type} - Level: ${crisis.level}`,
      priority: 'normal'
    };
    
    await this.sendNotification(notification);
  }

  // Get crisis by ID
  async getCrisis(crisisId) {
    const db = require('../config/database').getDatabase();
    return db.crises.find(c => c.id === crisisId);
  }
}

module.exports = new CrisisManagementService();
