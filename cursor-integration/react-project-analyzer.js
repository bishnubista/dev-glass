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
    }

    async fetchLogs() {
        try {
            const fetch = (await import('node-fetch')).default;
            const response = await fetch(`${DEVGLASS_SERVER}/logs?limit=100`);
            const data = await response.json();

            // Filter for React project logs (localhost:3000)
            return data.logs.filter(log =>
                log.url && log.url.includes('localhost:3000')
            );
        } catch (error) {
            console.error('❌ Failed to fetch logs from DevGlass server');
            console.error('Make sure DevGlass log server is running: npm run log-server');
            return [];
        }
    }

    async fetchScreenshots() {
        try {
            const fetch = (await import('node-fetch')).default;
            const response = await fetch(`${DEVGLASS_SERVER}/screenshots`);
            const screenshots = await response.json();
            return screenshots;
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

    generateCursorFriendlyReport(analysis, screenshots) {
        const report = `# 🔍 DevGlass Analysis - ${this.projectName}

## 📊 Summary
- **Project:** ${this.projectName}
- **Path:** ${this.projectPath}
- **Generated:** ${new Date().toLocaleString()}
- **Total Logs:** ${analysis.all.length}
- **Recent (1hr):** ${analysis.recent.length}
- **Errors:** ${analysis.errors.length}
- **Warnings:** ${analysis.warnings.length}
- **Screenshots:** ${screenshots.length}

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
DevGlass captured ${screenshots.length} screenshots when errors occurred:
${screenshots.slice(0, 3).map(screenshot => `
- **${screenshot.filename}** (${new Date(screenshot.timestamp).toLocaleString()})
  - View: \`open ${path.join(__dirname, '..', 'screenshots', screenshot.filename)}\`
`).join('')}

**🤖 Ask Cursor AI:**
"I have screenshots of my React app when errors occurred. Should I share them with you to help debug the visual issues?"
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

## 🤖 AI Prompts for Cursor

### General Debugging:
"Based on this DevGlass report, what are the main issues in my React app and how should I prioritize fixing them?"

### Error-Specific:
"I'm getting these JavaScript errors in my React app. Can you help me trace through the stack traces and identify the root cause?"

### Performance:
"Looking at the HMR and build logs, are there any performance improvements I should make to my React development setup?"

---
*Generated by DevGlass - Connect browser logs to your code editor*
*Log Server: ${DEVGLASS_SERVER} | Screenshots: ${path.join(__dirname, '..', 'screenshots')}*
`;

        return report;
    }

    async run() {
        console.log('🚀 DevGlass React Project Analyzer');
        console.log(`📁 Analyzing: ${this.projectName}`);
        console.log(`📍 Path: ${this.projectPath}`);
        console.log('🔍 Fetching logs from DevGlass...\n');

        const logs = await this.fetchLogs();
        const screenshots = await this.fetchScreenshots();

        if (logs.length === 0) {
            console.log('⚠️  No logs found for localhost:3000');
            console.log('Make sure:');
            console.log('1. Your React app is running on localhost:3000');
            console.log('2. DevGlass browser extension is installed and active');
            console.log('3. DevGlass log server is running on port 3001');
            return;
        }

        const analysis = this.analyzeReactLogs(logs);
        const report = this.generateCursorFriendlyReport(analysis, screenshots);

        console.log('='.repeat(60));
        console.log(report);
        console.log('='.repeat(60));

        console.log(`\n✅ Analysis complete!`);
        console.log(`📊 Found ${analysis.errors.length} errors, ${analysis.warnings.length} warnings`);
        console.log(`📸 ${screenshots.length} screenshots available`);
        console.log(`\n💡 Copy the report above and paste it into Cursor to get AI assistance!`);
    }
}

// CLI usage
const projectPath = process.argv[2];
const analyzer = new ReactProjectAnalyzer(projectPath);
analyzer.run().catch(console.error); 