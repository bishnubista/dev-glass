#!/usr/bin/env node

/**
 * DevGlass Status Checker
 * Quick check for React project errors and screenshots
 * 
 * Usage:
 * node /path/to/dev-glass/cursor-integration/check-status.js
 */

const DEVGLASS_SERVER = 'http://localhost:3001';

async function checkStatus(projectPath = null) {
    const currentPath = projectPath || process.cwd();
    const projectName = require('path').basename(currentPath);

    console.log(`🔍 DevGlass Status Check - ${projectName}`);
    console.log(`📍 ${currentPath}\n`);

    try {
        const fetch = (await import('node-fetch')).default;

        // Fetch logs
        console.log('🔄 Fetching logs from DevGlass server...');
        const logsResponse = await fetch(`${DEVGLASS_SERVER}/logs?limit=20`);

        if (!logsResponse.ok) {
            throw new Error(`HTTP ${logsResponse.status}: ${logsResponse.statusText}`);
        }

        const logsData = await logsResponse.json();

        // Filter for React project logs (localhost:3000)
        const reactLogs = logsData.logs.filter(log =>
            log.url && log.url.includes('localhost:3000')
        );

        // Fetch screenshots
        console.log('📸 Fetching screenshots...');
        const screenshotsResponse = await fetch(`${DEVGLASS_SERVER}/screenshots`);

        if (!screenshotsResponse.ok) {
            console.log('⚠️  Screenshots endpoint not available, continuing without screenshots');
            var screenshots = [];
        } else {
            var screenshots = await screenshotsResponse.json();
        }

        // Analyze logs
        const errors = reactLogs.filter(log => log.level === 'error');
        const warnings = reactLogs.filter(log => log.level === 'warn');
        const recentErrors = errors.filter(log => {
            const logTime = new Date(log.timestamp);
            const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
            return logTime > oneHourAgo;
        });

        // Display status
        console.log('📊 STATUS SUMMARY');
        console.log('================');
        console.log(`🔴 Total Errors: ${errors.length}`);
        console.log(`🟡 Warnings: ${warnings.length}`);
        console.log(`🕐 Recent (1hr): ${recentErrors.length} errors`);
        console.log(`📸 Screenshots: ${screenshots.length}`);
        console.log(`📋 Total Logs: ${reactLogs.length}\n`);

        if (recentErrors.length > 0) {
            console.log('🚨 RECENT ERRORS:');
            recentErrors.slice(0, 3).forEach((error, index) => {
                console.log(`${index + 1}. ${error.message}`);
                console.log(`   ⏰ ${new Date(error.timestamp).toLocaleString()}`);
                if (error.stackTrace) {
                    const fileLine = error.stackTrace.split('\n')[1];
                    if (fileLine && fileLine.includes('webpack://')) {
                        console.log(`   📁 ${fileLine.trim()}`);
                    }
                }
                console.log('');
            });
        } else if (errors.length > 0) {
            console.log('✅ No recent errors (but some exist in history)');
        } else {
            console.log('✅ No errors detected');
        }

        if (screenshots.length > 0) {
            console.log(`📸 RECENT SCREENSHOTS:`);
            screenshots.slice(0, 2).forEach((screenshot, index) => {
                console.log(`${index + 1}. ${screenshot.filename}`);
                console.log(`   📅 ${new Date(screenshot.timestamp).toLocaleString()}`);
            });
            console.log('');
        }

        // Recommendations
        console.log('🤖 NEXT STEPS:');
        if (recentErrors.length > 0) {
            console.log('❗ Issues detected! Get detailed analysis:');
            console.log(`   node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${currentPath}"`);
        } else {
            console.log('✅ No immediate issues. Keep monitoring with:');
            console.log(`   node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-watcher.js "${currentPath}"`);
        }

        if (screenshots.length > 0) {
            console.log(`📸 View screenshots:`);
            console.log(`   open /Users/bishnubista/Projects/dev-glass/screenshots/`);
        }

    } catch (error) {
        console.error('❌ Failed to check DevGlass status');
        console.error('Make sure DevGlass log server is running:');
        console.error('   cd /Users/bishnubista/Projects/dev-glass && npm run log-server');
    }
}

// Run the status check
const projectPath = process.argv[2];
checkStatus(projectPath); 