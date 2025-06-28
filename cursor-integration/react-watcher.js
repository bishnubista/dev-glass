#!/usr/bin/env node

/**
 * DevGlass React Project Watcher
 * Real-time monitoring of React project errors and screenshots
 * 
 * Usage:
 * node cursor-integration/react-watcher.js [project-path]
 */

const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const DEVGLASS_SERVER = 'http://localhost:3001';
const WEBSOCKET_URL = 'ws://localhost:3001';

class ReactProjectWatcher {
    constructor(projectPath = null) {
        this.projectPath = projectPath || process.cwd();
        this.projectName = path.basename(this.projectPath);
        this.lastErrorCount = 0;
        this.lastScreenshotCount = 0;
        this.ws = null;
        this.isRunning = false;
    }

    async fetchCurrentState() {
        try {
            const fetch = (await import('node-fetch')).default;
            const logsResponse = await fetch(`${DEVGLASS_SERVER}/logs?limit=50`);
            const logsData = await logsResponse.json();

            // Filter for React project logs (localhost:3000)
            const reactLogs = logsData.logs.filter(log =>
                log.url && log.url.includes('localhost:3000')
            );

            const screenshotsResponse = await fetch(`${DEVGLASS_SERVER}/screenshots`);
            const screenshots = await screenshotsResponse.json();

            return {
                logs: reactLogs,
                errors: reactLogs.filter(log => log.level === 'error'),
                screenshots: screenshots
            };
        } catch (error) {
            console.error('❌ Failed to fetch current state:', error.message);
            return { logs: [], errors: [], screenshots: [] };
        }
    }

    async checkForNewIssues() {
        const state = await this.fetchCurrentState();
        const currentErrorCount = state.errors.length;
        const currentScreenshotCount = state.screenshots.length;

        // Check for new errors
        if (currentErrorCount > this.lastErrorCount) {
            const newErrors = currentErrorCount - this.lastErrorCount;
            this.notifyNewErrors(newErrors, state.errors.slice(0, newErrors));
            this.lastErrorCount = currentErrorCount;
        }

        // Check for new screenshots
        if (currentScreenshotCount > this.lastScreenshotCount) {
            const newScreenshots = currentScreenshotCount - this.lastScreenshotCount;
            this.notifyNewScreenshots(newScreenshots, state.screenshots.slice(0, newScreenshots));
            this.lastScreenshotCount = currentScreenshotCount;
        }
    }

    notifyNewErrors(count, errors) {
        console.log('\n🚨 NEW REACT ERRORS DETECTED! 🚨');
        console.log(`📊 ${count} new error(s) in ${this.projectName}`);
        console.log(`📍 Project: ${this.projectPath}`);
        console.log(`⏰ Time: ${new Date().toLocaleString()}\n`);

        errors.slice(0, 3).forEach((error, index) => {
            console.log(`❌ Error ${index + 1}: ${error.message}`);
            if (error.stackTrace) {
                const firstLine = error.stackTrace.split('\n')[1];
                if (firstLine && firstLine.includes('webpack://')) {
                    console.log(`📁 File: ${firstLine.trim()}`);
                }
            }
            console.log(`🕐 Time: ${new Date(error.timestamp).toLocaleString()}\n`);
        });

        console.log('🤖 Cursor AI Commands:');
        console.log(`   Run analysis: node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${this.projectPath}"`);
        console.log('   Then copy the report to Cursor AI for debugging help\n');

        // Create a notification file in the React project
        this.createNotificationFile('error', { count, errors });

        // System notification (macOS)
        if (process.platform === 'darwin') {
            exec(`osascript -e 'display notification "${count} new React errors detected in ${this.projectName}" with title "DevGlass Alert"'`);
        }
    }

    notifyNewScreenshots(count, screenshots) {
        console.log('\n📸 NEW SCREENSHOTS CAPTURED! 📸');
        console.log(`📊 ${count} new screenshot(s) for ${this.projectName}`);
        console.log(`📍 Project: ${this.projectPath}`);
        console.log(`⏰ Time: ${new Date().toLocaleString()}\n`);

        screenshots.slice(0, 3).forEach((screenshot, index) => {
            console.log(`🖼️  Screenshot ${index + 1}: ${screenshot.filename}`);
            console.log(`🕐 Captured: ${new Date(screenshot.timestamp).toLocaleString()}`);
            console.log(`📁 View: open /Users/bishnubista/Projects/dev-glass/screenshots/${screenshot.filename}\n`);
        });

        this.createNotificationFile('screenshot', { count, screenshots });
    }

    createNotificationFile(type, data) {
        const notificationDir = path.join(this.projectPath, '.devglass');
        const notificationFile = path.join(notificationDir, `${type}-alert.json`);

        try {
            // Create .devglass directory if it doesn't exist
            if (!fs.existsSync(notificationDir)) {
                fs.mkdirSync(notificationDir, { recursive: true });
            }

            const notification = {
                type,
                timestamp: new Date().toISOString(),
                project: this.projectName,
                projectPath: this.projectPath,
                data
            };

            fs.writeFileSync(notificationFile, JSON.stringify(notification, null, 2));
            console.log(`📝 Notification saved: ${notificationFile}`);

            // Create a .gitignore for .devglass directory
            const gitignoreFile = path.join(notificationDir, '.gitignore');
            if (!fs.existsSync(gitignoreFile)) {
                fs.writeFileSync(gitignoreFile, '*\n!.gitignore\n');
            }
        } catch (error) {
            console.log('⚠️  Could not create notification file:', error.message);
        }
    }

    connectWebSocket() {
        try {
            this.ws = new WebSocket(WEBSOCKET_URL);

            this.ws.on('open', () => {
                console.log('🔗 Connected to DevGlass WebSocket');
                console.log(`👀 Watching for React errors in: ${this.projectName}`);
                console.log('📡 Real-time monitoring active...\n');
            });

            this.ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data);
                    if (message.type === 'new-log' && message.log) {
                        const log = message.log;
                        // Check if this log is from our React project
                        if (log.url && log.url.includes('localhost:3000')) {
                            this.handleRealtimeLog(log);
                        }
                    }
                } catch (error) {
                    // Ignore invalid messages
                }
            });

            this.ws.on('error', (error) => {
                console.log('⚠️  WebSocket error:', error.message);
                console.log('🔄 Will retry connection in 5 seconds...');
                setTimeout(() => this.connectWebSocket(), 5000);
            });

            this.ws.on('close', () => {
                console.log('🔌 WebSocket connection closed');
                if (this.isRunning) {
                    console.log('🔄 Reconnecting in 3 seconds...');
                    setTimeout(() => this.connectWebSocket(), 3000);
                }
            });
        } catch (error) {
            console.log('❌ Failed to connect to WebSocket:', error.message);
            console.log('📊 Falling back to polling mode...');
            this.startPolling();
        }
    }

    handleRealtimeLog(log) {
        if (log.level === 'error') {
            console.log(`\n🚨 LIVE ERROR: ${log.message}`);
            console.log(`🕐 ${new Date(log.timestamp).toLocaleString()}`);
            if (log.stackTrace) {
                const firstLine = log.stackTrace.split('\n')[1];
                if (firstLine) {
                    console.log(`📁 ${firstLine.trim()}`);
                }
            }
            console.log('');
        }
    }

    startPolling() {
        console.log('🔄 Starting polling mode (checking every 10 seconds)...');
        setInterval(() => {
            this.checkForNewIssues();
        }, 10000);
    }

    async start() {
        this.isRunning = true;
        console.log('🚀 DevGlass React Project Watcher');
        console.log(`📁 Watching: ${this.projectName}`);
        console.log(`📍 Path: ${this.projectPath}`);
        console.log('🔍 Checking current state...\n');

        // Get initial state
        const initialState = await this.fetchCurrentState();
        this.lastErrorCount = initialState.errors.length;
        this.lastScreenshotCount = initialState.screenshots.length;

        console.log(`📊 Current state: ${initialState.errors.length} errors, ${initialState.screenshots.length} screenshots`);

        if (initialState.errors.length > 0) {
            console.log('⚠️  Existing errors detected. Run analyzer for details:');
            console.log(`   node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${this.projectPath}"`);
        }

        // Try WebSocket first, fall back to polling
        this.connectWebSocket();

        // Handle graceful shutdown
        process.on('SIGINT', () => {
            console.log('\n👋 Stopping DevGlass watcher...');
            this.isRunning = false;
            if (this.ws) {
                this.ws.close();
            }
            process.exit(0);
        });
    }
}

// CLI usage
const projectPath = process.argv[2];
const watcher = new ReactProjectWatcher(projectPath);

console.log('DevGlass React Project Watcher');
console.log('Press Ctrl+C to stop\n');

watcher.start().catch(console.error); 