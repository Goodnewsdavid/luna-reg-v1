const os = require('os');
const fs = require('fs');
const path = require('path');

class PerformanceMonitoringService {
    constructor() {
        this.metrics = {
            responseTime: [],
            memoryUsage: [],
            cpuUsage: [],
            activeConnections: 0,
            errorRate: 0,
            uptime: Date.now()
        };
        
        this.thresholds = {
            responseTime: 2000, // 2 seconds
            memoryUsage: 80, // 80%
            cpuUsage: 80, // 80%
            errorRate: 1 // 1%
        };
        
        this.alerts = [];
        this.startMonitoring();
    }

    startMonitoring() {
        console.log('📊 Performance monitoring started');
        
        // Monitor every 5 seconds
        setInterval(() => {
            this.collectMetrics();
            this.checkThresholds();
            this.generateAlerts();
        }, 5000);
        
        // Generate reports every minute
        setInterval(() => {
            this.generatePerformanceReport();
        }, 60000);
    }

    collectMetrics() {
        const metrics = {
            timestamp: new Date().toISOString(),
            responseTime: this.getAverageResponseTime(),
            memoryUsage: this.getMemoryUsage(),
            cpuUsage: this.getCpuUsage(),
            activeConnections: this.getActiveConnections(),
            errorRate: this.getErrorRate(),
            uptime: Date.now() - this.metrics.uptime
        };
        
        this.metrics = { ...this.metrics, ...metrics };
    }

    getAverageResponseTime() {
        // Simulate response time measurement
        const responseTime = Math.random() * 1000 + 500; // 500-1500ms
        this.metrics.responseTime.push(responseTime);
        
        // Keep only last 100 measurements
        if (this.metrics.responseTime.length > 100) {
            this.metrics.responseTime = this.metrics.responseTime.slice(-100);
        }
        
        return this.metrics.responseTime.reduce((a, b) => a + b, 0) / this.metrics.responseTime.length;
    }

    getMemoryUsage() {
        const totalMemory = os.totalmem();
        const freeMemory = os.freemem();
        const usedMemory = totalMemory - freeMemory;
        return (usedMemory / totalMemory) * 100;
    }

    getCpuUsage() {
        // Simulate CPU usage measurement
        return Math.random() * 100;
    }

    getActiveConnections() {
        // Simulate active connections
        return Math.floor(Math.random() * 1000) + 100;
    }

    getErrorRate() {
        // Simulate error rate calculation
        return Math.random() * 2; // 0-2%
    }

    checkThresholds() {
        const alerts = [];
        
        if (this.metrics.responseTime > this.thresholds.responseTime) {
            alerts.push({
                type: 'response_time',
                severity: 'high',
                message: `Response time ${this.metrics.responseTime}ms exceeds threshold ${this.thresholds.responseTime}ms`,
                timestamp: new Date().toISOString()
            });
        }
        
        if (this.metrics.memoryUsage > this.thresholds.memoryUsage) {
            alerts.push({
                type: 'memory_usage',
                severity: 'high',
                message: `Memory usage ${this.metrics.memoryUsage.toFixed(2)}% exceeds threshold ${this.thresholds.memoryUsage}%`,
                timestamp: new Date().toISOString()
            });
        }
        
        if (this.metrics.cpuUsage > this.thresholds.cpuUsage) {
            alerts.push({
                type: 'cpu_usage',
                severity: 'high',
                message: `CPU usage ${this.metrics.cpuUsage.toFixed(2)}% exceeds threshold ${this.thresholds.cpuUsage}%`,
                timestamp: new Date().toISOString()
            });
        }
        
        if (this.metrics.errorRate > this.thresholds.errorRate) {
            alerts.push({
                type: 'error_rate',
                severity: 'critical',
                message: `Error rate ${this.metrics.errorRate.toFixed(2)}% exceeds threshold ${this.thresholds.errorRate}%`,
                timestamp: new Date().toISOString()
            });
        }
        
        this.alerts.push(...alerts);
        
        // Keep only last 1000 alerts
        if (this.alerts.length > 1000) {
            this.alerts = this.alerts.slice(-1000);
        }
    }

    generateAlerts() {
        const recentAlerts = this.alerts.filter(alert => 
            new Date(alert.timestamp) > new Date(Date.now() - 60000) // Last minute
        );
        
        if (recentAlerts.length > 0) {
            console.log('🚨 Performance alerts:');
            recentAlerts.forEach(alert => {
                console.log(`   ${alert.severity.toUpperCase()}: ${alert.message}`);
            });
        }
    }

    generatePerformanceReport() {
        const report = {
            timestamp: new Date().toISOString(),
            metrics: {
                responseTime: {
                    current: this.metrics.responseTime,
                    average: this.getAverageResponseTime(),
                    threshold: this.thresholds.responseTime,
                    status: this.metrics.responseTime <= this.thresholds.responseTime ? 'OK' : 'WARNING'
                },
                memoryUsage: {
                    current: this.metrics.memoryUsage,
                    threshold: this.thresholds.memoryUsage,
                    status: this.metrics.memoryUsage <= this.thresholds.memoryUsage ? 'OK' : 'WARNING'
                },
                cpuUsage: {
                    current: this.metrics.cpuUsage,
                    threshold: this.thresholds.cpuUsage,
                    status: this.metrics.cpuUsage <= this.thresholds.cpuUsage ? 'OK' : 'WARNING'
                },
                activeConnections: {
                    current: this.metrics.activeConnections,
                    status: 'OK'
                },
                errorRate: {
                    current: this.metrics.errorRate,
                    threshold: this.thresholds.errorRate,
                    status: this.metrics.errorRate <= this.thresholds.errorRate ? 'OK' : 'WARNING'
                },
                uptime: {
                    current: this.metrics.uptime,
                    status: 'OK'
                }
            },
            alerts: this.alerts.slice(-10), // Last 10 alerts
            overallStatus: this.getOverallStatus()
        };
        
        this.savePerformanceReport(report);
        
        if (report.overallStatus !== 'OK') {
            console.log('⚠️ Performance report:', report.overallStatus);
        }
    }

    getOverallStatus() {
        const statuses = [
            this.metrics.responseTime <= this.thresholds.responseTime ? 'OK' : 'WARNING',
            this.metrics.memoryUsage <= this.thresholds.memoryUsage ? 'OK' : 'WARNING',
            this.metrics.cpuUsage <= this.thresholds.cpuUsage ? 'OK' : 'WARNING',
            this.metrics.errorRate <= this.thresholds.errorRate ? 'OK' : 'WARNING'
        ];
        
        if (statuses.includes('WARNING')) {
            return 'WARNING';
        }
        
        return 'OK';
    }

    savePerformanceReport(report) {
        const reportPath = path.join(__dirname, '../logs/performance_reports.json');
        const logDir = path.dirname(reportPath);
        
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }

        let reports = [];
        if (fs.existsSync(reportPath)) {
            reports = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
        }

        reports.push(report);
        
        // Keep only last 100 reports
        if (reports.length > 100) {
            reports = reports.slice(-100);
        }
        
        fs.writeFileSync(reportPath, JSON.stringify(reports, null, 2));
    }

    getCurrentMetrics() {
        return {
            responseTime: this.metrics.responseTime,
            memoryUsage: this.metrics.memoryUsage,
            cpuUsage: this.metrics.cpuUsage,
            activeConnections: this.metrics.activeConnections,
            errorRate: this.metrics.errorRate,
            uptime: this.metrics.uptime,
            overallStatus: this.getOverallStatus()
        };
    }

    getAlerts() {
        return this.alerts.slice(-50); // Last 50 alerts
    }

    getPerformanceHistory() {
        const reportPath = path.join(__dirname, '../logs/performance_reports.json');
        
        if (fs.existsSync(reportPath)) {
            return JSON.parse(fs.readFileSync(reportPath, 'utf8'));
        }
        
        return [];
    }
}

module.exports = new PerformanceMonitoringService();
