const fs = require('fs');
const path = require('path');

// Database file path
const DB_PATH = path.join(__dirname, '..', 'data', 'database.json');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize database structure - Enhanced for Ofqual-equivalent SEN regulation
const initializeDatabase = () => {
  const defaultData = {
    users: [],
    organizations: [],
    qualifications: [],
    centres: [],
    learners: [],
    certificates: [],
    compliance: [],
    inspections: [],
    payments: [],
    sessions: [],
    emailVerifications: [],
    passwordResets: [],
    notifications: [],
    auditLogs: [],
    aiAgents: [],
    aiConversations: [],
    lunaLearningRecords: [],
    // Enhanced Ofqual-equivalent data structures
    awardingBodies: [],
    qualificationFrameworks: [],
    assessmentStandards: [],
    regulatoryCases: [],
    complianceViolations: [],
    crisisEvents: [],
    ministerialReports: [],
    systemSettings: {
      version: '2.0.0',
      lastBackup: null,
      maintenanceMode: false,
      features: {
        aiSupport: true,
        payments: true,
        emailNotifications: true,
        fileUploads: true,
        ofqualCompliance: true,
        senSpecialization: true,
        multiLanguage: true,
        crisisManagement: true,
        automatedCompliance: true
      },
      // Ofqual-equivalent settings
      regulatorySettings: {
        qualificationLevels: [1, 2, 3, 4, 5, 6, 7, 8],
        creditSystem: 'RQF',
        assessmentMethods: ['Portfolio', 'Observation', 'Written', 'Practical', 'Reasonable Adjustments'],
        supportArrangements: ['Accessibility', 'Reasonable Adjustments', 'Personal Support', 'Technology Support'],
        complianceThresholds: {
          critical: 0,
          high: 3,
          medium: 10,
          low: 25
        }
      }
    }
  };

  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2));
    console.log('📁 Database initialized at:', DB_PATH);
  }
};

// Get database instance
const getDatabase = () => {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Database read error:', error);
    initializeDatabase();
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  }
};

// Save database
const saveDatabase = (data) => {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Database save error:', error);
    return false;
  }
};

// Database operations
const db = {
  // Users
  createUser: (userData) => {
    const db = getDatabase();
    db.users.push(userData);
    return saveDatabase(db);
  },

  getUserById: (id) => {
    const db = getDatabase();
    return db.users.find(user => user.id === id);
  },

  getUserByEmail: (email) => {
    const db = getDatabase();
    return db.users.find(user => user.email === email);
  },

  updateUser: (id, updates) => {
    const db = getDatabase();
    const userIndex = db.users.findIndex(user => user.id === id);
    if (userIndex !== -1) {
      db.users[userIndex] = { ...db.users[userIndex], ...updates, updatedAt: new Date().toISOString() };
      return saveDatabase(db);
    }
    return false;
  },

  // Organizations
  createOrganization: (orgData) => {
    const db = getDatabase();
    db.organizations.push(orgData);
    return saveDatabase(db);
  },

  getOrganizationById: (id) => {
    const db = getDatabase();
    return db.organizations.find(org => org.id === id);
  },

  updateOrganization: (id, updates) => {
    const db = getDatabase();
    const orgIndex = db.organizations.findIndex(org => org.id === id);
    if (orgIndex !== -1) {
      db.organizations[orgIndex] = { ...db.organizations[orgIndex], ...updates, updatedAt: new Date().toISOString() };
      return saveDatabase(db);
    }
    return false;
  },

  // Qualifications
  createQualification: (qualData) => {
    const db = getDatabase();
    db.qualifications.push(qualData);
    return saveDatabase(db);
  },

  getQualifications: (filters = {}) => {
    const db = getDatabase();
    let qualifications = db.qualifications;

    if (filters.status) {
      qualifications = qualifications.filter(q => q.status === filters.status);
    }
    if (filters.awardingBodyId) {
      qualifications = qualifications.filter(q => q.awardingBodyId === filters.awardingBodyId);
    }
    if (filters.level) {
      qualifications = qualifications.filter(q => q.level === filters.level);
    }

    return qualifications;
  },

  // Centres
  createCentre: (centreData) => {
    const db = getDatabase();
    db.centres.push(centreData);
    return saveDatabase(db);
  },

  getCentres: (filters = {}) => {
    const db = getDatabase();
    let centres = db.centres;

    if (filters.status) {
      centres = centres.filter(c => c.status === filters.status);
    }
    if (filters.organizationId) {
      centres = centres.filter(c => c.organizationId === filters.organizationId);
    }

    return centres;
  },

  // Compliance
  createComplianceRecord: (recordData) => {
    const db = getDatabase();
    db.compliance.push(recordData);
    return saveDatabase(db);
  },

  getComplianceRecords: (filters = {}) => {
    const db = getDatabase();
    let records = db.compliance;

    if (filters.organizationId) {
      records = records.filter(r => r.organizationId === filters.organizationId);
    }
    if (filters.status) {
      records = records.filter(r => r.status === filters.status);
    }

    return records;
  },

  // Payments
  createPayment: (paymentData) => {
    const db = getDatabase();
    db.payments.push(paymentData);
    return saveDatabase(db);
  },

  getPayments: (filters = {}) => {
    const db = getDatabase();
    let payments = db.payments;

    if (filters.organizationId) {
      payments = payments.filter(p => p.organizationId === filters.organizationId);
    }
    if (filters.status) {
      payments = payments.filter(p => p.status === filters.status);
    }

    return payments;
  },

  // Sessions
  createSession: (sessionData) => {
    const db = getDatabase();
    db.sessions.push(sessionData);
    return saveDatabase(db);
  },

  getSession: (sessionId) => {
    const db = getDatabase();
    return db.sessions.find(s => s.id === sessionId && s.active);
  },

  invalidateSession: (sessionId) => {
    const db = getDatabase();
    const session = db.sessions.find(s => s.id === sessionId);
    if (session) {
      session.active = false;
      session.updatedAt = new Date().toISOString();
      return saveDatabase(db);
    }
    return false;
  },

  // Audit logs
  createAuditLog: (logData) => {
    const db = getDatabase();
    db.auditLogs.push({
      ...logData,
      id: require('uuid').v4(),
      timestamp: new Date().toISOString()
    });
    return saveDatabase(db);
  },

  getAuditLogs: (filters = {}) => {
    const db = getDatabase();
    let logs = db.auditLogs;

    if (filters.userId) {
      logs = logs.filter(l => l.userId === filters.userId);
    }
    if (filters.action) {
      logs = logs.filter(l => l.action === filters.action);
    }
    if (filters.startDate) {
      logs = logs.filter(l => new Date(l.timestamp) >= new Date(filters.startDate));
    }
    if (filters.endDate) {
      logs = logs.filter(l => new Date(l.timestamp) <= new Date(filters.endDate));
    }

    return logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  // AI Agents
  createAIConversation: (conversationData) => {
    const db = getDatabase();
    db.aiConversations.push(conversationData);
    return saveDatabase(db);
  },

  getAIConversations: (filters = {}) => {
    const db = getDatabase();
    let conversations = db.aiConversations;

    if (filters.userId) {
      conversations = conversations.filter(c => c.userId === filters.userId);
    }
    if (filters.sessionId) {
      conversations = conversations.filter(c => c.sessionId === filters.sessionId);
    }

    return conversations;
  },

                // Notifications
              createNotification: (notificationData) => {
                const db = getDatabase();
                db.notifications.push(notificationData);
                return saveDatabase(db);
              },

              getNotifications: (userId) => {
                const db = getDatabase();
                return db.notifications.filter(n => n.userId === userId && !n.read);
              },

              markNotificationAsRead: (notificationId) => {
                const db = getDatabase();
                const notification = db.notifications.find(n => n.id === notificationId);
                if (notification) {
                  notification.read = true;
                  notification.readAt = new Date().toISOString();
                  return saveDatabase(db);
                }
                return false;
              },

              // LUNA Learning Records (LLR)
              createLLR: (llrData) => {
                const db = getDatabase();
                db.lunaLearningRecords.push(llrData);
                return saveDatabase(db);
              },

              getLLRByULN: (uln) => {
                const db = getDatabase();
                return db.lunaLearningRecords.find(llr => llr.uln === uln && llr.status !== 'archived');
              },

              getLLRById: (id) => {
                const db = getDatabase();
                return db.lunaLearningRecords.find(llr => llr.id === id);
              },

              updateLLR: (id, updates) => {
                const db = getDatabase();
                const llrIndex = db.lunaLearningRecords.findIndex(llr => llr.id === id);
                if (llrIndex !== -1) {
                  db.lunaLearningRecords[llrIndex] = { ...db.lunaLearningRecords[llrIndex], ...updates, updatedAt: new Date().toISOString() };
                  return saveDatabase(db);
                }
                return false;
              },

              searchLLRs: (criteria) => {
                const db = getDatabase();
                let llrs = db.lunaLearningRecords.filter(llr => llr.status !== 'archived');

                if (criteria.primaryNeed) {
                  llrs = llrs.filter(llr => llr.senDetails.primaryNeed === criteria.primaryNeed);
                }
                if (criteria.status) {
                  llrs = llrs.filter(llr => llr.status === criteria.status);
                }
                if (criteria.dateFrom) {
                  llrs = llrs.filter(llr => new Date(llr.createdAt) >= new Date(criteria.dateFrom));
                }
                if (criteria.dateTo) {
                  llrs = llrs.filter(llr => new Date(llr.createdAt) <= new Date(criteria.dateTo));
                }
                if (criteria.name) {
                  const searchName = criteria.name.toLowerCase();
                  llrs = llrs.filter(llr => 
                    llr.personalDetails.firstName.toLowerCase().includes(searchName) ||
                    llr.personalDetails.lastName.toLowerCase().includes(searchName)
                  );
                }

                return llrs;
              },

              getLLRStatistics: () => {
                const db = getDatabase();
                const llrs = db.lunaLearningRecords;
                
                const stats = {
                  total: llrs.length,
                  active: llrs.filter(llr => llr.status === 'active').length,
                  archived: llrs.filter(llr => llr.status === 'archived').length,
                  byPrimaryNeed: {},
                  byYear: {},
                  totalQualifications: llrs.reduce((sum, llr) => sum + llr.qualifications.length, 0),
                  totalAchievements: llrs.reduce((sum, llr) => sum + llr.achievements.length, 0),
                  totalAssessments: llrs.reduce((sum, llr) => sum + llr.assessments.length, 0)
                };

                // Group by primary need
                llrs.forEach(llr => {
                  const need = llr.senDetails.primaryNeed;
                  stats.byPrimaryNeed[need] = (stats.byPrimaryNeed[need] || 0) + 1;
                });

                // Group by year
                llrs.forEach(llr => {
                  const year = new Date(llr.createdAt).getFullYear();
                  stats.byYear[year] = (stats.byYear[year] || 0) + 1;
                });

                return stats;
              }
};

// Initialize database on module load
initializeDatabase();

module.exports = {
  getDatabase,
  saveDatabase,
  db
};
