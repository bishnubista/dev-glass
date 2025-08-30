#!/usr/bin/env node

/**
 * DevGlass React Project Analyzer
 * Analyzes logs from any React project running on localhost:3000
 * Run this from Cursor when working on React projects
 * 
 * Usage:
 * node cursor-integration/react-project-analyzer.js [project-path]
 */

const fs = require('fs');
const path = require('path');

const DEVGLASS_SERVER = 'http://localhost:3001';

class ReactProjectAnalyzer {
    constructor(projectPath = null) {
        this.projectPath = projectPath || process.cwd();
        this.projectName = path.basename(this.projectPath);
        this.notificationPath = path.join(this.projectPath, '.devglass');
    }

    // Check for DevGlass notifications in the project
    checkNotifications() {
        if (!fs.existsSync(this.notificationPath)) {
            return { hasNotifications: false, latest: null, count: 0 };
        }

        try {
            const latestPath = path.join(this.notificationPath, 'latest.json');
            const notificationFiles = fs.readdirSync(this.notificationPath)
                .filter(file => file.startsWith('alert-') && file.endsWith('.json'));

            let latest = null;
            if (fs.existsSync(latestPath)) {
                latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
            }

            return {
                hasNotifications: notificationFiles.length > 0,
                latest,
                count: notificationFiles.length
            };
        } catch (error) {
            console.error('Error reading notifications:', error);
            return { hasNotifications: false, latest: null, count: 0 };
        }
    }

    // Get project name from package.json
    getProjectNameFromPackageJson() {
        try {
            const packageJsonPath = path.join(this.projectPath, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                const packageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                return packageData.name || this.projectName;
            }
        } catch (error) {
            console.log('Could not read package.json, using directory name');
        }
        return this.projectName;
    }

    async fetchLogs() {
        try {
            const fetch = (await import('node-fetch')).default;
            const projectName = this.getProjectNameFromPackageJson();

            // Fetch logs filtered by project
            const response = await fetch(`${DEVGLASS_SERVER}/logs?limit=100&project=${encodeURIComponent(projectName)}`);
            const data = await response.json();

            return data.logs;
        } catch (error) {
            console.error('❌ Failed to fetch logs from DevGlass server');
            console.error('Make sure DevGlass log server is running: npm run log-server');
            return [];
        }
    }

    async fetchScreenshots() {
        try {
            const fetch = (await import('node-fetch')).default;
            const projectName = this.getProjectNameFromPackageJson();

            // Fetch screenshots for this specific project
            const response = await fetch(`${DEVGLASS_SERVER}/screenshots/${encodeURIComponent(projectName)}`);
            const data = await response.json();

            return data.screenshots || [];
        } catch (error) {
            console.error('❌ Failed to fetch screenshots');
            return [];
        }
    }

    analyzeReactLogs(logs) {
        const now = new Date();
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

        const recentLogs = logs.filter(log => new Date(log.timestamp) > oneHourAgo);

        const analysis = {
            all: logs,
            recent: recentLogs,
            errors: logs.filter(log => log.level === 'error'),
            warnings: logs.filter(log => log.level === 'warn'),
            reactErrors: logs.filter(log =>
                log.level === 'error' &&
                (log.stackTrace?.includes('React') ||
                    log.stackTrace?.includes('webpack://') ||
                    log.message.includes('React') ||
                    log.message.includes('runtime error'))
            ),
            buildErrors: logs.filter(log =>
                log.message.includes('webpack') ||
                log.message.includes('Module not found') ||
                log.message.includes('Failed to compile')
            ),
            hmrLogs: logs.filter(log =>
                log.message.includes('HMR') ||
                log.message.includes('Hot Module Replacement') ||
                log.message.includes('webpack-dev-server')
            ),
            consoleErrors: logs.filter(log =>
                log.level === 'error' &&
                log.stackTrace &&
                !log.message.includes('webpack')
            )
        };

        return analysis;
    }

    generateCursorFriendlyReport(analysis, screenshots, notifications) {
        const projectName = this.getProjectNameFromPackageJson();

        const report = `# 🔍 DevGlass Analysis - ${projectName}

## 📊 Summary
- **Project:** ${projectName}
- **Path:** ${this.projectPath}
- **Generated:** ${new Date().toLocaleString()}
- **Total Logs:** ${analysis.all.length}
- **Recent (1hr):** ${analysis.recent.length}
- **Errors:** ${analysis.errors.length}
- **Warnings:** ${analysis.warnings.length}
- **Screenshots:** ${screenshots.length}
- **DevGlass Notifications:** ${notifications.count}

${notifications.hasNotifications ? `
## 🔔 DevGlass Notifications
✅ **Live notifications active** - DevGlass is monitoring this project
📝 **Latest Alert:** ${new Date(notifications.latest?.timestamp).toLocaleString()}
📁 **Alert Type:** ${notifications.latest?.type}
${notifications.latest?.screenshot ? `📸 **Screenshot:** ${notifications.latest.screenshot.filename}` : ''}
` : `
## ⚠️ No DevGlass Notifications
DevGlass notifications not detected. Make sure:
1. DevGlass log server is running
2. You've triggered some errors to test the system
3. The .devglass folder should be created automatically
`}

## 🚨 Critical Issues Found

${analysis.reactErrors.length > 0 ? `
### React/JavaScript Errors (${analysis.reactErrors.length})
${analysis.reactErrors.slice(0, 3).map((error, index) => `
#### Error ${index + 1}: ${error.message}
- **Timestamp:** ${new Date(error.timestamp).toLocaleString()}
- **File Context:** ${error.stackTrace ? error.stackTrace.split('\n')[1] || 'No file info' : 'No stack trace'}
\`\`\`javascript
${error.stackTrace ? error.stackTrace.split('\n').slice(0, 5).join('\n') : 'No stack trace available'}
\`\`\`
`).join('\n')}

**🤖 Ask Cursor AI:**
"I have these React errors in my project. Can you help me understand what's causing them and how to fix them? Look at the stack traces above and suggest solutions."
` : '✅ No React errors detected in recent logs'}

${analysis.consoleErrors.length > 0 ? `
### Console Errors (${analysis.consoleErrors.length})
${analysis.consoleErrors.slice(0, 2).map((error, index) => `
- **${error.message}**
  - Time: ${new Date(error.timestamp).toLocaleString()}
  - Context: ${error.context?.url || 'localhost:3000'}
`).join('\n')}
` : '✅ No console errors detected'}

## 📋 Development Environment Status

### Hot Module Replacement
${analysis.hmrLogs.length > 0 ? `
✅ **HMR Active** - ${analysis.hmrLogs.length} HMR-related logs
Recent: ${analysis.hmrLogs.slice(-1)[0]?.message || 'No recent HMR logs'}
` : '⚠️ No HMR logs detected'}

### Build Status
${analysis.buildErrors.length > 0 ? `
⚠️ **Build Issues Detected** - ${analysis.buildErrors.length} build-related errors
${analysis.buildErrors.slice(0, 2).map(error => `- ${error.message}`).join('\n')}
` : '✅ No build errors detected'}

## 📸 Screenshots Captured

${screenshots.length > 0 ? `
DevGlass captured ${screenshots.length} screenshots for ${projectName}:
${screenshots.slice(0, 5).map(screenshot => `
- **${screenshot.filename}** (${new Date(screenshot.timestamp).toLocaleString()})
  - Size: ${Math.round(screenshot.size / 1024)}KB
  - View: \`open /Users/bishnubista/Projects/dev-glass/screenshots/${projectName}/${screenshot.filename}\`
  - URL: \`${DEVGLASS_SERVER}/screenshot/${projectName}/${screenshot.filename}\`
`).join('')}

**🤖 Ask Cursor AI:**
"I have screenshots of my React app when errors occurred. These show the exact visual state when errors happened. Should I share them with you to help debug the visual issues?"
` : 'No screenshots captured yet'}

## 📝 Recent Activity (Last 10 Logs)

${analysis.recent.slice(0, 10).map((log, index) => `
${index + 1}. **[${log.level.toUpperCase()}]** ${log.message.substring(0, 100)}${log.message.length > 100 ? '...' : ''}
   - ${new Date(log.timestamp).toLocaleString()}
`).join('')}

## 🔧 Recommended Actions

${analysis.reactErrors.length > 0 ? `
### Fix React Errors
1. Review the error stack traces above
2. Check the mentioned files and line numbers
3. Test fixes in development environment
4. Monitor DevGlass logs for resolution
` : ''}

${analysis.warnings.length > 0 ? `
### Address Warnings
- ${analysis.warnings.length} warnings detected
- Review console output for optimization opportunities
` : ''}

### DevGlass Integration
${notifications.hasNotifications ? `
✅ **DevGlass is actively monitoring this project**
- Check \`.devglass/latest.json\` for real-time updates
- Notifications appear automatically when errors occur
` : `
⚠️ **Set up DevGlass notifications:**
1. Make sure DevGlass log server is running
2. Trigger an error in your React app
3. Check if \`.devglass\` folder gets created
`}

## 🤖 AI Prompts for Cursor

### General Debugging:
"Based on this DevGlass report, what are the main issues in my React app and how should I prioritize fixing them?"

### Error-Specific:
"I'm getting these JavaScript errors in my React app. Can you help me trace through the stack traces and identify the root cause?"

### Performance:
"Looking at the HMR and build logs, are there any performance improvements I should make to my React development setup?"

### Screenshot Analysis:
"I have ${screenshots.length} screenshots captured when errors occurred in my React app. How can I use these visual clues to debug the issues more effectively?"

---
*Generated by DevGlass - Connect browser logs to your code editor*
*Log Server: ${DEVGLASS_SERVER} | Screenshots: ${DEVGLASS_SERVER}/screenshots/${projectName}*
*Project folder: screenshots/${projectName}/ | Notifications: ${this.projectPath}/.devglass/latest.json*
`;

        return report;
    }

    async generateReport() {
        console.log('🔍 Fetching logs from DevGlass...');
        const logs = await this.fetchLogs();
        const screenshots = await this.fetchScreenshots();
        const notifications = this.checkNotifications();

        if (logs.length === 0 && !notifications.hasNotifications) {
            return this.generateNoLogsReport();
        }

        const analysis = this.analyzeReactLogs(logs);
        const report = this.generateCursorFriendlyReport(analysis, screenshots, notifications);

        return report;
    }

    generateNoLogsReport() {
        const projectName = this.getProjectNameFromPackageJson();
        const notifications = this.checkNotifications();

        return `# DevGlass Report - No Logs Found

## 📊 Status
- **Project:** ${projectName}
- **Generated:** ${new Date().toLocaleString()}
- **Status:** No logs found for localhost:3000
- **Notifications:** ${notifications.count} DevGlass alerts

${notifications.hasNotifications ? `
## 🔔 Recent DevGlass Notifications
✅ **DevGlass is working** - Found ${notifications.count} notification(s)
📝 **Latest:** ${new Date(notifications.latest?.timestamp).toLocaleString()}
📁 **Type:** ${notifications.latest?.type}
` : ''}

## 🔧 Troubleshooting

1. **Make sure your React app is running:**
   \`\`\`bash
   cd ${this.projectPath}
   npm start
   \`\`\`

2. **Verify DevGlass browser extension is installed and active**

3. **Check DevGlass log server is running:**
   \`\`\`bash
   curl http://localhost:3001/logs?project=${encodeURIComponent(projectName)}
   \`\`\`

4. **Open your React app in browser:** http://localhost:3000

5. **Trigger some errors to test the system**

## 🤖 Next Steps
Once logs are being captured, run this script again to get debugging insights.

---
*DevGlass Project: ${projectName} | Notifications: ${this.projectPath}/.devglass/*
`;
    }

    async saveReport(report) {
        const filename = `devglass-report-${Date.now()}.md`;
        const filepath = path.join(this.projectPath, filename);

        try {
            fs.writeFileSync(filepath, report);
            console.log(`📝 Report saved to: ${filepath}`);
            return filepath;
        } catch (error) {
            console.error('❌ Failed to save report:', error.message);
            return null;
        }
    }

    async run() {
        const projectName = this.getProjectNameFromPackageJson();
        console.log('🚀 DevGlass React Project Analyzer');
        console.log(`📁 Analyzing: ${projectName}`);
        console.log(`📍 Path: ${this.projectPath}`);

        // Check for notifications first
        const notifications = this.checkNotifications();
        if (notifications.hasNotifications) {
            console.log(`🔔 Found ${notifications.count} DevGlass notification(s)`);
            console.log(`📝 Latest: ${notifications.latest?.type} at ${new Date(notifications.latest?.timestamp).toLocaleString()}`);
        }

        console.log('🔍 Fetching logs from DevGlass...\n');

        const report = await this.generateReport();
        const savedPath = await this.saveReport(report);

        console.log('\n' + '='.repeat(60));
        console.log(report);
        console.log('='.repeat(60));

        if (savedPath) {
            console.log(`\n💡 Tip: Open ${path.basename(savedPath)} in Cursor and ask AI to analyze the report!`);
        }

        // Show notification status
        if (notifications.hasNotifications) {
            console.log(`\n🔔 DevGlass Notifications: Check ${this.projectPath}/.devglass/latest.json for real-time updates`);
        } else {
            console.log(`\n⚠️  No DevGlass notifications found. Make sure to trigger some errors to test the system.`);
        }
    }
}

// CLI usage
const projectPath = process.argv[2];
const analyzer = new ReactProjectAnalyzer(projectPath);
analyzer.run().catch(console.error); 