const fs = require('fs');
const path = require('path');

class FailoverSystemService {
    constructor() {
        this.primarySystem = {
            status: 'active',
            lastCheck: Date.now(),
            responseTime: 0,
            errorCount: 0
        };
        
        this.backupSystems = [
            {
                id: 'backup-1',
                status: 'standby',
                lastCheck: Date.now(),
                responseTime: 0,
                errorCount: 0
            },
            {
                id: 'backup-2',
                status: 'standby',
                lastCheck: Date.now(),
                responseTime: 0,
                errorCount: 0
            }
        ];
        
        this.failoverThresholds = {
            responseTime: 5000, // 5 seconds
            errorRate: 5, // 5%
            maxErrors: 10 // 10 consecutive errors
        };
        
        this.startFailoverMonitoring();
    }

    startFailoverMonitoring() {
        console.log('🔄 Failover system monitoring started');
        
        // Check primary system every 10 seconds
        setInterval(() => {
            this.checkPrimarySystem();
        }, 10000);
        
        // Check backup systems every 30 seconds
        setInterval(() => {
            this.checkBackupSystems();
        }, 30000);
        
        // Test failover every 5 minutes
        setInterval(() => {
            this.testFailover();
        }, 300000);
    }

    checkPrimarySystem() {
        const startTime = Date.now();
        
        // Simulate system check
        const responseTime = Math.random() * 1000 + 100; // 100-1100ms
        const hasError = Math.random() < 0.01; // 1% error rate
        
        this.primarySystem.responseTime = responseTime;
        this.primarySystem.lastCheck = Date.now();
        
        if (hasError) {
            this.primarySystem.errorCount++;
            console.log(`⚠️ Primary system error #${this.primarySystem.errorCount}`);
        } else {
            this.primarySystem.errorCount = 0;
        }
        
        // Check if failover is needed
        if (this.shouldFailover()) {
            this.initiateFailover();
        }
    }

    checkBackupSystems() {
        this.backupSystems.forEach(backup => {
            const startTime = Date.now();
            
            // Simulate backup system check
            const responseTime = Math.random() * 1000 + 200; // 200-1200ms
            const hasError = Math.random() < 0.005; // 0.5% error rate
            
            backup.responseTime = responseTime;
            backup.lastCheck = Date.now();
            
            if (hasError) {
                backup.errorCount++;
            } else {
                backup.errorCount = 0;
            }
        });
    }

    shouldFailover() {
        const primary = this.primarySystem;
        
        // Check response time
        if (primary.responseTime > this.failoverThresholds.responseTime) {
            console.log('🚨 Primary system response time exceeded threshold');
            return true;
        }
        
        // Check error count
        if (primary.errorCount >= this.failoverThresholds.maxErrors) {
            console.log('🚨 Primary system error count exceeded threshold');
            return true;
        }
        
        // Check if primary is down
        const timeSinceLastCheck = Date.now() - primary.lastCheck;
        if (timeSinceLastCheck > 30000) { // 30 seconds
            console.log('🚨 Primary system appears to be down');
            return true;
        }
        
        return false;
    }

    initiateFailover() {
        console.log('🔄 Initiating failover...');
        
        // Find best backup system
        const bestBackup = this.findBestBackup();
        
        if (bestBackup) {
            // Switch to backup
            this.primarySystem.status = 'failed';
            bestBackup.status = 'active';
            
            console.log(`✅ Failover completed to ${bestBackup.id}`);
            
            // Log failover event
            this.logFailoverEvent('failover', {
                from: 'primary',
                to: bestBackup.id,
                reason: 'primary_system_failure',
                timestamp: new Date().toISOString()
            });
            
            // Notify stakeholders
            this.notifyFailover(bestBackup);
            
        } else {
            console.log('❌ No backup systems available for failover');
            
            // Log failover failure
            this.logFailoverEvent('failover_failed', {
                reason: 'no_backup_available',
                timestamp: new Date().toISOString()
            });
        }
    }

    findBestBackup() {
        const availableBackups = this.backupSystems.filter(backup => 
            backup.status === 'standby' && 
            backup.errorCount < this.failoverThresholds.maxErrors
        );
        
        if (availableBackups.length === 0) {
            return null;
        }
        
        // Return backup with lowest response time
        return availableBackups.reduce((best, current) => 
            current.responseTime < best.responseTime ? current : best
        );
    }

    testFailover() {
        console.log('🧪 Testing failover system...');
        
        // Simulate primary system failure
        this.primarySystem.status = 'testing';
        this.primarySystem.errorCount = this.failoverThresholds.maxErrors;
        
        // Test failover
        if (this.shouldFailover()) {
            this.initiateFailover();
            
            // Restore primary after test
            setTimeout(() => {
                this.restorePrimary();
            }, 10000);
        }
    }

    restorePrimary() {
        console.log('🔄 Restoring primary system...');
        
        // Find active backup
        const activeBackup = this.backupSystems.find(backup => backup.status === 'active');
        
        if (activeBackup) {
            // Switch back to primary
            this.primarySystem.status = 'active';
            this.primarySystem.errorCount = 0;
            this.primarySystem.lastCheck = Date.now();
            
            activeBackup.status = 'standby';
            
            console.log('✅ Primary system restored');
            
            // Log restore event
            this.logFailoverEvent('restore', {
                from: activeBackup.id,
                to: 'primary',
                reason: 'primary_system_restored',
                timestamp: new Date().toISOString()
            });
        }
    }

    notifyFailover(backup) {
        const notification = {
            type: 'failover',
            message: `System failover to ${backup.id}`,
            timestamp: new Date().toISOString(),
            details: {
                primaryStatus: this.primarySystem.status,
                backupStatus: backup.status,
                responseTime: backup.responseTime
            }
        };
        
        console.log('📢 Failover notification:', notification.message);
        
        // Save notification
        this.saveNotification(notification);
    }

    logFailoverEvent(eventType, details) {
        const event = {
            id: 'FAILOVER-' + Date.now(),
            type: eventType,
            details,
            timestamp: new Date().toISOString()
        };
        
        this.saveFailoverLog(event);
    }

    saveFailoverLog(event) {
        const logPath = path.join(__dirname, '../logs/failover_logs.json');
        const logDir = path.dirname(logPath);
        
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }

        let logs = [];
        if (fs.existsSync(logPath)) {
            logs = JSON.parse(fs.readFileSync(logPath, 'utf8'));
        }

        logs.push(event);
        
        // Keep only last 1000 events
        if (logs.length > 1000) {
            logs = logs.slice(-1000);
        }
        
        fs.writeFileSync(logPath, JSON.stringify(logs, null, 2));
    }

    saveNotification(notification) {
        const notificationPath = path.join(__dirname, '../logs/failover_notifications.json');
        const logDir = path.dirname(notificationPath);
        
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }

        let notifications = [];
        if (fs.existsSync(notificationPath)) {
            notifications = JSON.parse(fs.readFileSync(notificationPath, 'utf8'));
        }

        notifications.push(notification);
        
        // Keep only last 100 notifications
        if (notifications.length > 100) {
            notifications = notifications.slice(-100);
        }
        
        fs.writeFileSync(notificationPath, JSON.stringify(notifications, null, 2));
    }

    getSystemStatus() {
        return {
            primary: this.primarySystem,
            backups: this.backupSystems,
            failoverThresholds: this.failoverThresholds,
            lastCheck: new Date().toISOString()
        };
    }

    getFailoverHistory() {
        const logPath = path.join(__dirname, '../logs/failover_logs.json');
        
        if (fs.existsSync(logPath)) {
            return JSON.parse(fs.readFileSync(logPath, 'utf8'));
        }
        
        return [];
    }

    getNotifications() {
        const notificationPath = path.join(__dirname, '../logs/failover_notifications.json');
        
        if (fs.existsSync(notificationPath)) {
            return JSON.parse(fs.readFileSync(notificationPath, 'utf8'));
        }
        
        return [];
    }
}

module.exports = new FailoverSystemService();
