#!/usr/bin/env node

/**
 * DevGlass Notification Checker
 * Quick check for DevGlass notifications in a React project
 * 
 * Usage:
 * node /path/to/dev-glass/cursor-integration/check-notifications.js [project-path]
 */

const fs = require('fs');
const path = require('path');

function checkNotifications(projectPath = null) {
    const currentPath = projectPath || process.cwd();
    const projectName = path.basename(currentPath);
    const notificationPath = path.join(currentPath, '.devglass');

    console.log(`🔔 DevGlass Notification Check - ${projectName}`);
    console.log(`📍 ${currentPath}\n`);

    if (!fs.existsSync(notificationPath)) {
        console.log('📭 No DevGlass notifications found');
        console.log('');
        console.log('This means either:');
        console.log('1. 🚀 DevGlass log server is not running');
        console.log('2. 🌐 No errors have occurred yet');
        console.log('3. 🔧 DevGlass extension is not active');
        console.log('');
        console.log('🔧 To set up notifications:');
        console.log('1. Start DevGlass: npm run log-server');
        console.log('2. Open your React app: http://localhost:3000');
        console.log('3. Trigger an error to test the system');
        return;
    }

    try {
        // Read latest notification
        const latestPath = path.join(notificationPath, 'latest.json');
        const notificationFiles = fs.readdirSync(notificationPath)
            .filter(file => file.startsWith('alert-') && file.endsWith('.json'))
            .sort();

        console.log(`✅ DevGlass notifications found!`);
        console.log(`📊 Total alerts: ${notificationFiles.length}`);

        if (fs.existsSync(latestPath)) {
            const latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'));

            console.log('\n🔔 LATEST NOTIFICATION:');
            console.log(`📅 Time: ${new Date(latest.timestamp).toLocaleString()}`);
            console.log(`📝 Type: ${latest.type}`);
            console.log(`🏗️  Project: ${latest.project}`);

            if (latest.log) {
                console.log(`🚨 Error Level: ${latest.log.level.toUpperCase()}`);
                console.log(`💬 Message: ${latest.log.message}`);

                if (latest.log.stackTrace) {
                    const firstLine = latest.log.stackTrace.split('\n')[1];
                    if (firstLine && firstLine.includes('webpack://')) {
                        console.log(`📁 File: ${firstLine.trim()}`);
                    }
                }
            }

            if (latest.screenshot) {
                console.log(`📸 Screenshot: ${latest.screenshot.filename}`);
                console.log(`🖼️  View: open /Users/bishnubista/Projects/dev-glass/screenshots/${latest.project}/${latest.screenshot.filename}`);
            }
        }

        // Show recent notifications
        if (notificationFiles.length > 1) {
            console.log(`\n📋 RECENT ALERTS (${Math.min(3, notificationFiles.length - 1)} most recent):`);

            notificationFiles.slice(-4, -1).reverse().forEach((file, index) => {
                try {
                    const filePath = path.join(notificationPath, file);
                    const notification = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                    const time = new Date(notification.timestamp).toLocaleString();
                    const type = notification.type === 'screenshot_and_log' ? '📸 Error + Screenshot' : '📋 Log';

                    console.log(`${index + 1}. ${type} - ${time}`);
                    if (notification.log) {
                        console.log(`   ${notification.log.level.toUpperCase()}: ${notification.log.message.substring(0, 60)}...`);
                    }
                } catch (error) {
                    // Skip invalid files
                }
            });
        }

        console.log('\n🤖 NEXT STEPS:');
        console.log('✅ DevGlass is working! To get detailed analysis:');
        console.log(`   node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${currentPath}"`);

        if (latest && latest.screenshot) {
            console.log('\n📸 To view screenshots:');
            console.log(`   open /Users/bishnubista/Projects/dev-glass/screenshots/${latest.project}/`);
        }

        console.log('\n📁 Notification files location:');
        console.log(`   ${notificationPath}/`);

    } catch (error) {
        console.error('❌ Error reading notifications:', error.message);
    }
}

// CLI usage
const projectPath = process.argv[2];
checkNotifications(projectPath); 