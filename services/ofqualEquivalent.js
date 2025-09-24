const fs = require('fs');
const path = require('path');

class OfqualEquivalentSystem {
    constructor() {
        this.qualifications = new Map();
        this.awardingBodies = new Map();
        this.centres = new Map();
        this.learners = new Map();
        this.assessments = new Map();
        this.results = new Map();
        
        this.initializeSystem();
    }

    // QUALIFICATION REGULATION (Ofqual equivalent)
    async registerQualification(qualificationData) {
        const qualification = {
            id: this.generateId('QUAL'),
            title: qualificationData.title,
            level: qualificationData.level,
            creditValue: qualificationData.creditValue,
            awardingBody: qualificationData.awardingBody,
            type: 'SEN/Neurodiverse RQF',
            status: 'pending_approval',
            registeredAt: new Date().toISOString(),
            specification: qualificationData.specification,
            assessmentMethods: qualificationData.assessmentMethods,
            learningOutcomes: qualificationData.learningOutcomes,
            supportArrangements: qualificationData.supportArrangements
        };

        // AI validation
        const validation = await this.validateQualification(qualification);
        if (!validation.valid) {
            throw new Error(`Qualification validation failed: ${validation.errors.join(', ')}`);
        }

        this.qualifications.set(qualification.id, qualification);
        
        // Auto-approve if meets criteria
        if (validation.autoApprove) {
            qualification.status = 'approved';
            qualification.approvedAt = new Date().toISOString();
            console.log(`✅ Qualification auto-approved: ${qualification.title}`);
        }

        return qualification;
    }

    async validateQualification(qualification) {
        const errors = [];
        let autoApprove = true;

        // Check required fields
        if (!qualification.title) errors.push('Title required');
        if (!qualification.level) errors.push('Level required');
        if (!qualification.creditValue) errors.push('Credit value required');
        if (!qualification.specification) errors.push('Specification required');
        if (!qualification.assessmentMethods) errors.push('Assessment methods required');
        if (!qualification.learningOutcomes) errors.push('Learning outcomes required');
        if (!qualification.supportArrangements) errors.push('Support arrangements required');

        // Check SEN/neurodiverse specific requirements
        if (!qualification.supportArrangements.includes('accessibility')) {
            errors.push('Accessibility support arrangements required');
            autoApprove = false;
        }

        if (!qualification.assessmentMethods.includes('reasonable_adjustments')) {
            errors.push('Reasonable adjustments for assessment required');
            autoApprove = false;
        }

        return {
            valid: errors.length === 0,
            errors,
            autoApprove
        };
    }

    // AWARDING BODY REGULATION (Ofqual equivalent)
    async registerAwardingBody(awardingBodyData) {
        const awardingBody = {
            id: this.generateId('AB'),
            name: awardingBodyData.name,
            address: awardingBodyData.address,
            contact: awardingBodyData.contact,
            qualifications: [],
            status: 'pending_approval',
            registeredAt: new Date().toISOString(),
            complianceScore: 0,
            lastAudit: null
        };

        // AI validation
        const validation = await this.validateAwardingBody(awardingBody);
        if (!validation.valid) {
            throw new Error(`Awarding body validation failed: ${validation.errors.join(', ')}`);
        }

        this.awardingBodies.set(awardingBody.id, awardingBody);
        
        // Auto-approve if meets criteria
        if (validation.autoApprove) {
            awardingBody.status = 'approved';
            awardingBody.approvedAt = new Date().toISOString();
            console.log(`✅ Awarding body auto-approved: ${awardingBody.name}`);
        }

        return awardingBody;
    }

    async validateAwardingBody(awardingBody) {
        const errors = [];
        let autoApprove = true;

        // Check required fields
        if (!awardingBody.name) errors.push('Name required');
        if (!awardingBody.address) errors.push('Address required');
        if (!awardingBody.contact) errors.push('Contact required');

        // Check SEN/neurodiverse expertise
        if (!awardingBody.contact.includes('sen') && !awardingBody.contact.includes('neurodiverse')) {
            errors.push('SEN/neurodiverse expertise required');
            autoApprove = false;
        }

        return {
            valid: errors.length === 0,
            errors,
            autoApprove
        };
    }

    // CENTRE APPROVAL (Ofqual equivalent)
    async approveCentre(centreData) {
        const centre = {
            id: this.generateId('CENTRE'),
            name: centreData.name,
            address: centreData.address,
            contact: centreData.contact,
            qualifications: centreData.qualifications,
            status: 'pending_approval',
            appliedAt: new Date().toISOString(),
            facilities: centreData.facilities,
            staff: centreData.staff,
            procedures: centreData.procedures,
            accessibility: centreData.accessibility,
            supportArrangements: centreData.supportArrangements
        };

        // AI validation
        const validation = await this.validateCentre(centre);
        if (!validation.valid) {
            throw new Error(`Centre validation failed: ${validation.errors.join(', ')}`);
        }

        this.centres.set(centre.id, centre);
        
        // Auto-approve if meets criteria
        if (validation.autoApprove) {
            centre.status = 'approved';
            centre.approvedAt = new Date().toISOString();
            console.log(`✅ Centre auto-approved: ${centre.name}`);
        }

        return centre;
    }

    async validateCentre(centre) {
        const errors = [];
        let autoApprove = true;

        // Check required fields
        if (!centre.name) errors.push('Name required');
        if (!centre.address) errors.push('Address required');
        if (!centre.contact) errors.push('Contact required');
        if (!centre.facilities) errors.push('Facilities required');
        if (!centre.staff) errors.push('Staff required');
        if (!centre.procedures) errors.push('Procedures required');

        // Check SEN/neurodiverse specific requirements
        if (!centre.accessibility) {
            errors.push('Accessibility arrangements required');
            autoApprove = false;
        }

        if (!centre.supportArrangements) {
            errors.push('Support arrangements required');
            autoApprove = false;
        }

        return {
            valid: errors.length === 0,
            errors,
            autoApprove
        };
    }

    // LEARNER REGISTRATION (Ofqual equivalent)
    async registerLearner(learnerData) {
        const learner = {
            id: this.generateId('LEARNER'),
            name: learnerData.name,
            dob: learnerData.dob,
            qualification: learnerData.qualification,
            centre: learnerData.centre,
            status: 'registered',
            registeredAt: new Date().toISOString(),
            supportNeeds: learnerData.supportNeeds,
            assessmentArrangements: learnerData.assessmentArrangements,
            reasonableAdjustments: learnerData.reasonableAdjustments
        };

        // AI validation
        const validation = await this.validateLearner(learner);
        if (!validation.valid) {
            throw new Error(`Learner validation failed: ${validation.errors.join(', ')}`);
        }

        this.learners.set(learner.id, learner);
        console.log(`✅ Learner registered: ${learner.name}`);
        
        return learner;
    }

    async validateLearner(learner) {
        const errors = [];

        // Check required fields
        if (!learner.name) errors.push('Name required');
        if (!learner.dob) errors.push('Date of birth required');
        if (!learner.qualification) errors.push('Qualification required');
        if (!learner.centre) errors.push('Centre required');

        // Check SEN/neurodiverse specific requirements
        if (!learner.supportNeeds) {
            errors.push('Support needs assessment required');
        }

        if (!learner.assessmentArrangements) {
            errors.push('Assessment arrangements required');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // ASSESSMENT MANAGEMENT (Ofqual equivalent)
    async createAssessment(assessmentData) {
        const assessment = {
            id: this.generateId('ASSESS'),
            qualification: assessmentData.qualification,
            centre: assessmentData.centre,
            learners: assessmentData.learners,
            type: assessmentData.type,
            status: 'scheduled',
            scheduledAt: assessmentData.scheduledAt,
            createdAt: new Date().toISOString(),
            reasonableAdjustments: assessmentData.reasonableAdjustments,
            supportArrangements: assessmentData.supportArrangements
        };

        this.assessments.set(assessment.id, assessment);
        console.log(`✅ Assessment created: ${assessment.id}`);
        
        return assessment;
    }

    // RESULTS MANAGEMENT (Ofqual equivalent)
    async recordResults(assessmentId, results) {
        const assessment = this.assessments.get(assessmentId);
        if (!assessment) {
            throw new Error('Assessment not found');
        }

        for (const result of results) {
            const resultRecord = {
                id: this.generateId('RESULT'),
                assessmentId,
                learnerId: result.learnerId,
                qualification: assessment.qualification,
                grade: result.grade,
                score: result.score,
                recordedAt: new Date().toISOString(),
                reasonableAdjustments: result.reasonableAdjustments,
                supportUsed: result.supportUsed
            };

            this.results.set(resultRecord.id, resultRecord);
        }

        assessment.status = 'completed';
        assessment.completedAt = new Date().toISOString();
        
        console.log(`✅ Results recorded for assessment: ${assessmentId}`);
        return results.length;
    }

    // COMPLIANCE MONITORING (Ofqual equivalent)
    async monitorCompliance() {
        const complianceReport = {
            timestamp: new Date().toISOString(),
            qualifications: {
                total: this.qualifications.size,
                approved: Array.from(this.qualifications.values()).filter(q => q.status === 'approved').length,
                pending: Array.from(this.qualifications.values()).filter(q => q.status === 'pending_approval').length
            },
            awardingBodies: {
                total: this.awardingBodies.size,
                approved: Array.from(this.awardingBodies.values()).filter(ab => ab.status === 'approved').length,
                pending: Array.from(this.awardingBodies.values()).filter(ab => ab.status === 'pending_approval').length
            },
            centres: {
                total: this.centres.size,
                approved: Array.from(this.centres.values()).filter(c => c.status === 'approved').length,
                pending: Array.from(this.centres.values()).filter(c => c.status === 'pending_approval').length
            },
            learners: {
                total: this.learners.size,
                registered: Array.from(this.learners.values()).filter(l => l.status === 'registered').length
            },
            assessments: {
                total: this.assessments.size,
                completed: Array.from(this.assessments.values()).filter(a => a.status === 'completed').length,
                scheduled: Array.from(this.assessments.values()).filter(a => a.status === 'scheduled').length
            }
        };

        console.log('📊 Compliance monitoring report generated');
        return complianceReport;
    }

    // AUDIT TRAIL (Ofqual equivalent)
    async createAuditTrail(action, entityType, entityId, details) {
        const auditEntry = {
            id: this.generateId('AUDIT'),
            action,
            entityType,
            entityId,
            details,
            timestamp: new Date().toISOString(),
            system: 'LUNA_SEN_Regulator'
        };

        await this.saveAuditEntry(auditEntry);
        return auditEntry;
    }

    async saveAuditEntry(auditEntry) {
        const auditPath = path.join(__dirname, '../logs/audit_trail.json');
        const logDir = path.dirname(auditPath);
        
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }

        let auditTrail = [];
        if (fs.existsSync(auditPath)) {
            auditTrail = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
        }

        auditTrail.push(auditEntry);
        fs.writeFileSync(auditPath, JSON.stringify(auditTrail, null, 2));
    }

    // UTILITY METHODS
    generateId(prefix) {
        return prefix + '-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }

    async initializeSystem() {
        console.log('🚀 LUNA SEN Regulator System Initialized');
        console.log('📋 Ofqual-equivalent functionality enabled');
        console.log('🤖 Fully AI-run, no staff required');
        console.log('♿ SEN/Neurodiverse RQF specialist');
    }

    // PUBLIC API METHODS
    async getQualification(qualificationId) {
        return this.qualifications.get(qualificationId);
    }

    async getAwardingBody(awardingBodyId) {
        return this.awardingBodies.get(awardingBodyId);
    }

    async getCentre(centreId) {
        return this.centres.get(centreId);
    }

    async getLearner(learnerId) {
        return this.learners.get(learnerId);
    }

    async getAssessment(assessmentId) {
        return this.assessments.get(assessmentId);
    }

    async getResult(resultId) {
        return this.results.get(resultId);
    }

    async getAllQualifications() {
        return Array.from(this.qualifications.values());
    }

    async getAllAwardingBodies() {
        return Array.from(this.awardingBodies.values());
    }

    async getAllCentres() {
        return Array.from(this.centres.values());
    }

    async getAllLearners() {
        return Array.from(this.learners.values());
    }

    async getAllAssessments() {
        return Array.from(this.assessments.values());
    }

    async getAllResults() {
        return Array.from(this.results.values());
    }
}

module.exports = OfqualEquivalentSystem;
