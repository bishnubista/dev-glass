const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const puppeteer = require('puppeteer');
require('dotenv').config();

const app = express();
const PORT = process.env.LOG_SERVER_PORT || 3001;
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || './screenshots';

// Ensure screenshots directory exists
if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

// Project mappings (URL to project info)
const projectMappings = new Map();

// Function to get or create project info
async function getProjectInfo(url) {
    try {
        if (!url) return { name: 'unknown-project', path: null };

        // Extract port from URL
        const urlObj = new URL(url);
        const port = urlObj.port || (urlObj.protocol === 'https:' ? '443' : '80');

        // Check if we already have this project cached
        const cacheKey = `${urlObj.hostname}:${port}`;
        if (projectMappings.has(cacheKey)) {
            return projectMappings.get(cacheKey);
        }

        // Default project info
        let projectInfo = {
            name: `localhost-${port}`,
            path: null,
            notificationPath: null
        };

        // For localhost:3000, try to find React project
        if (urlObj.hostname === 'localhost' && port === '3000') {
            // Try common React project locations
            const possiblePaths = [
                '/Users/bishnubista/Projects/react-project',
                '/Users/bishnubista/Projects/error-test-react-app',
                process.cwd() + '/../react-project'
            ];

            for (const projectPath of possiblePaths) {
                const packageJsonPath = path.join(projectPath, 'package.json');
                if (fs.existsSync(packageJsonPath)) {
                    try {
                        const packageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                        projectInfo = {
                            name: packageData.name || path.basename(projectPath),
                            path: projectPath,
                            notificationPath: path.join(projectPath, '.devglass')
                        };

                        // Create notification directory
                        if (!fs.existsSync(projectInfo.notificationPath)) {
                            fs.mkdirSync(projectInfo.notificationPath, { recursive: true });

                            // Create .gitignore for .devglass folder
                            const gitignorePath = path.join(projectInfo.notificationPath, '.gitignore');
                            fs.writeFileSync(gitignorePath, '*\n!.gitignore\n');
                        }

                        break;
                    } catch (error) {
                        console.log(`⚠️  Could not read package.json from ${projectPath}`);
                    }
                }
            }
        }

        // Cache the project info
        projectMappings.set(cacheKey, projectInfo);
        console.log(`📋 Project mapped: ${url} -> ${projectInfo.name} (${projectInfo.path || 'no path'})`);

        return projectInfo;
    } catch (error) {
        console.error('Error getting project info:', error);
        return { name: 'unknown-project', path: null, notificationPath: null };
    }
}

// Function to create project-specific screenshot directory
function ensureProjectScreenshotDir(projectName) {
    const projectScreenshotDir = path.join(SCREENSHOT_DIR, projectName);
    if (!fs.existsSync(projectScreenshotDir)) {
        fs.mkdirSync(projectScreenshotDir, { recursive: true });
    }
    return projectScreenshotDir;
}

// Function to notify React project about new logs/screenshots
async function notifyProject(projectInfo, logEntry, screenshotInfo = null) {
    if (!projectInfo.notificationPath) return;

    try {
        const notification = {
            timestamp: new Date().toISOString(),
            type: screenshotInfo ? 'screenshot_and_log' : 'log',
            project: projectInfo.name,
            projectPath: projectInfo.path,
            log: {
                id: logEntry.id,
                level: logEntry.level,
                message: logEntry.message,
                timestamp: logEntry.timestamp,
                stackTrace: logEntry.stackTrace
            },
            screenshot: screenshotInfo,
            devglassServer: `http://localhost:${PORT}`
        };

        // Write notification file
        const notificationFile = path.join(
            projectInfo.notificationPath,
            `alert-${Date.now()}.json`
        );
        fs.writeFileSync(notificationFile, JSON.stringify(notification, null, 2));

        // Create latest.json for easy access
        const latestFile = path.join(projectInfo.notificationPath, 'latest.json');
        fs.writeFileSync(latestFile, JSON.stringify(notification, null, 2));

        // If it's an error, update agent-diagnostics.md
        if (logEntry.level === 'error') {
            await updateAgentDiagnostics(projectInfo, logEntry, screenshotInfo);
        }

        console.log(`🔔 Notified ${projectInfo.name}: ${screenshotInfo ? 'Screenshot + Log' : 'Log'}`);

        // Cleanup old notification files (keep only last 10)
        const notificationFiles = fs.readdirSync(projectInfo.notificationPath)
            .filter(file => file.startsWith('alert-') && file.endsWith('.json'))
            .sort();

        if (notificationFiles.length > 10) {
            for (let i = 0; i < notificationFiles.length - 10; i++) {
                fs.unlinkSync(path.join(projectInfo.notificationPath, notificationFiles[i]));
            }
        }

    } catch (error) {
        console.error('Error notifying project:', error);
    }
}

// Function to update agent-diagnostics.md in the React project
async function updateAgentDiagnostics(projectInfo, logEntry, screenshotInfo = null) {
    if (!projectInfo.path) return;

    try {
        // Get recent error logs for this project
        const recentErrorLogs = logStore
            .filter(log => log.projectName === projectInfo.name && log.level === 'error')
            .slice(-5) // Last 5 errors
            .reverse(); // Most recent first

        // Get screenshots for this project
        let projectScreenshots = [];
        const projectScreenshotDir = path.join(SCREENSHOT_DIR, projectInfo.name);
        if (fs.existsSync(projectScreenshotDir)) {
            projectScreenshots = fs.readdirSync(projectScreenshotDir)
                .filter(file => file.endsWith('.png'))
                .map(filename => {
                    const filepath = path.join(projectScreenshotDir, filename);
                    const stats = fs.statSync(filepath);
                    return {
                        filename,
                        timestamp: stats.mtime.toISOString(),
                        size: stats.size
                    };
                })
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, 5); // Latest 5 screenshots
        }

        // Generate diagnostics content
        const diagnosticsContent = `# 🔍 DevGlass Agent Diagnostics

> **Auto-generated diagnostic report for Cursor AI**  
> Last updated: ${new Date().toLocaleString()}  
> Project: ${projectInfo.name}

## 🚨 Current Error Status

${recentErrorLogs.length > 0 ? `
**${recentErrorLogs.length} recent error(s) detected**

${recentErrorLogs.map((error, index) => `
### Error ${index + 1}: ${error.message}
- **Time:** ${new Date(error.timestamp).toLocaleString()}
- **Level:** ${error.level.toUpperCase()}
- **URL:** ${error.url}

${error.stackTrace ? `
**Stack Trace:**
\`\`\`
${error.stackTrace}
\`\`\`
` : ''}

${error.context ? `
**Context:**
- Viewport: ${error.context.viewport?.width}x${error.context.viewport?.height}
- User Agent: ${error.context.userAgent?.split(' ')[0]}
` : ''}
`).join('\n')}
` : `
✅ **No recent errors detected**
`}

## 📸 Error Screenshots

${projectScreenshots.length > 0 ? `
**${projectScreenshots.length} screenshot(s) captured when errors occurred:**

${projectScreenshots.map((screenshot, index) => `
### Screenshot ${index + 1}: ${screenshot.filename}
- **Captured:** ${new Date(screenshot.timestamp).toLocaleString()}
- **Size:** ${Math.round(screenshot.size / 1024)}KB
- **Path:** \`/Users/bishnubista/Projects/dev-glass/screenshots/${projectInfo.name}/${screenshot.filename}\`
- **View:** \`open /Users/bishnubista/Projects/dev-glass/screenshots/${projectInfo.name}/${screenshot.filename}\`

`).join('')}

**💡 Tip:** These screenshots show the exact visual state when errors occurred. Use them to correlate errors with UI issues.
` : `
📭 **No screenshots available**
`}

## 🤖 AI Analysis Prompts

### For React Error Debugging:
\`\`\`
I have React errors in my application. Based on the stack traces above:

1. What is the root cause of these errors?
2. Which files need to be fixed?
3. What's the best approach to prevent these errors?
4. Are there any patterns in the error occurrences?
\`\`\`

### For Screenshot Analysis:
\`\`\`
I have screenshots captured when errors occurred. The screenshots show:
- The visual state when errors happened
- User interface elements that might be related to the errors
- Potential UI/UX issues that need addressing

How can I use these visual clues to debug more effectively?
\`\`\`

### For Error Patterns:
\`\`\`
Looking at the error timestamps and stack traces, are there any patterns?
- Do errors occur in specific components?
- Are there timing-related issues?
- What preventive measures should I implement?
\`\`\`

## 📋 DevGlass Integration Status

- **Log Server:** http://localhost:3001
- **Screenshots:** http://localhost:3001/screenshots/${projectInfo.name}
- **Project Monitoring:** ✅ Active
- **Last Error:** ${recentErrorLogs.length > 0 ? new Date(recentErrorLogs[0].timestamp).toLocaleString() : 'None'}

---
*This file is automatically updated by DevGlass when errors occur.*  
*It provides context for Cursor AI to help with debugging.*

## 🔧 Quick Actions

### View Screenshots Folder:
\`\`\`bash
open /Users/bishnubista/Projects/dev-glass/screenshots/${projectInfo.name}/
\`\`\`

### Get Detailed Analysis:
\`\`\`bash
node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${projectInfo.path}"
\`\`\`

### Check Live Status:
\`\`\`bash
node /Users/bishnubista/Projects/dev-glass/cursor-integration/check-notifications.js "${projectInfo.path}"
\`\`\`
`;

        // Write diagnostics file to project root
        const diagnosticsPath = path.join(projectInfo.path, 'agent-diagnostics.md');
        fs.writeFileSync(diagnosticsPath, diagnosticsContent);

        console.log(`📝 Updated agent-diagnostics.md for ${projectInfo.name}`);

        // Also create a .gitignore entry for agent-diagnostics.md (optional)
        const gitignorePath = path.join(projectInfo.path, '.gitignore');
        if (fs.existsSync(gitignorePath)) {
            const gitignoreContent = fs.readFileSync(gitignorePath, 'utf8');
            if (!gitignoreContent.includes('agent-diagnostics.md')) {
                fs.appendFileSync(gitignorePath, '\n# DevGlass auto-generated diagnostics\nagent-diagnostics.md\n');
            }
        }

    } catch (error) {
        console.error('Error updating agent diagnostics:', error);
    }
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Storage for logs and screenshots
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            const url = req.body.url;
            const projectInfo = await getProjectInfo(url);
            const projectScreenshotDir = ensureProjectScreenshotDir(projectInfo.name);
            cb(null, projectScreenshotDir);
        } catch (error) {
            cb(null, SCREENSHOT_DIR); // Fallback to main directory
        }
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${uuidv4()}.png`;
        cb(null, uniqueName);
    }
});

const upload = multer({ storage });

// In-memory storage for logs (you might want to use a database in production)
let logStore = [];

// API Routes

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get project mappings
app.get('/projects', (req, res) => {
    const projects = Array.from(projectMappings.entries()).map(([key, info]) => ({
        url: key,
        ...info
    }));
    res.json({ projects });
});

// Capture console logs
app.post('/logs', async (req, res) => {
    try {
        const { level, message, timestamp, url, userAgent, stackTrace, context } = req.body;

        const logEntry = {
            id: uuidv4(),
            level,
            message,
            timestamp: timestamp || new Date().toISOString(),
            url,
            userAgent,
            stackTrace,
            context,
            receivedAt: new Date().toISOString()
        };

        logStore.push(logEntry);

        // Keep only last 1000 logs to prevent memory issues
        if (logStore.length > 1000) {
            logStore = logStore.slice(-1000);
        }

        // Get project info
        const projectInfo = await getProjectInfo(url);
        logEntry.projectName = projectInfo.name;

        console.log(`📋 [${logEntry.level.toUpperCase()}] ${logEntry.message}`);

        // If it's an error, trigger screenshot capture
        let screenshotInfo = null;
        if (level === 'error' && url) {
            screenshotInfo = await captureScreenshot(url, logEntry.id, projectInfo);
        }

        // Notify project about new log/screenshot
        await notifyProject(projectInfo, logEntry, screenshotInfo);

        // Broadcast to WebSocket clients
        broadcastLog(logEntry);

        res.json({ success: true, logId: logEntry.id, project: projectInfo.name });
    } catch (error) {
        console.error('Error capturing log:', error);
        res.status(500).json({ error: 'Failed to capture log' });
    }
});

// Upload screenshot
app.post('/screenshot', upload.single('screenshot'), async (req, res) => {
    try {
        const { logId, url, timestamp } = req.body;

        if (!req.file) {
            return res.status(400).json({ error: 'No screenshot provided' });
        }

        const projectInfo = await getProjectInfo(url);

        const screenshotData = {
            id: uuidv4(),
            logId,
            filename: req.file.filename,
            path: req.file.path,
            projectName: projectInfo.name,
            url,
            timestamp: timestamp || new Date().toISOString(),
            size: req.file.size
        };

        console.log(`🖼️ Screenshot captured: ${projectInfo.name}/${screenshotData.filename}`);

        res.json({ success: true, screenshot: screenshotData });
    } catch (error) {
        console.error('Error uploading screenshot:', error);
        res.status(500).json({ error: 'Failed to upload screenshot' });
    }
});

// Get logs
app.get('/logs', (req, res) => {
    const { level, limit = 100, offset = 0, project } = req.query;

    let filteredLogs = logStore;

    if (level) {
        filteredLogs = filteredLogs.filter(log => log.level === level);
    }

    if (project) {
        filteredLogs = filteredLogs.filter(log => log.projectName === project);
    }

    const paginatedLogs = filteredLogs
        .slice(parseInt(offset), parseInt(offset) + parseInt(limit))
        .reverse(); // Most recent first

    res.json({
        logs: paginatedLogs,
        total: filteredLogs.length,
        hasMore: parseInt(offset) + parseInt(limit) < filteredLogs.length
    });
});

// Get specific log by ID
app.get('/logs/:id', (req, res) => {
    const log = logStore.find(l => l.id === req.params.id);

    if (!log) {
        return res.status(404).json({ error: 'Log not found' });
    }

    res.json(log);
});

// Get screenshots for a project
app.get('/screenshots/:projectName?', (req, res) => {
    try {
        const projectName = req.params.projectName;

        if (projectName) {
            // Get screenshots for specific project
            const projectScreenshotDir = path.join(SCREENSHOT_DIR, projectName);
            if (!fs.existsSync(projectScreenshotDir)) {
                return res.json({ screenshots: [], project: projectName });
            }

            const files = fs.readdirSync(projectScreenshotDir)
                .filter(file => file.endsWith('.png'))
                .map(filename => {
                    const filepath = path.join(projectScreenshotDir, filename);
                    const stats = fs.statSync(filepath);
                    return {
                        filename,
                        projectName,
                        timestamp: stats.mtime.toISOString(),
                        size: stats.size,
                        path: `/screenshot/${projectName}/${filename}`
                    };
                })
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

            res.json({ screenshots: files, project: projectName });
        } else {
            // Get all screenshots from all projects
            const allScreenshots = [];

            // Check main screenshot directory
            if (fs.existsSync(SCREENSHOT_DIR)) {
                const mainFiles = fs.readdirSync(SCREENSHOT_DIR);

                for (const item of mainFiles) {
                    const itemPath = path.join(SCREENSHOT_DIR, item);
                    const stats = fs.statSync(itemPath);

                    if (stats.isDirectory()) {
                        // This is a project folder
                        const projectFiles = fs.readdirSync(itemPath)
                            .filter(file => file.endsWith('.png'))
                            .map(filename => {
                                const filepath = path.join(itemPath, filename);
                                const fileStats = fs.statSync(filepath);
                                return {
                                    filename,
                                    projectName: item,
                                    timestamp: fileStats.mtime.toISOString(),
                                    size: fileStats.size,
                                    path: `/screenshot/${item}/${filename}`
                                };
                            });
                        allScreenshots.push(...projectFiles);
                    } else if (item.endsWith('.png')) {
                        // Legacy screenshot in main directory
                        allScreenshots.push({
                            filename: item,
                            projectName: 'legacy',
                            timestamp: stats.mtime.toISOString(),
                            size: stats.size,
                            path: `/screenshot/legacy/${item}`
                        });
                    }
                }
            }

            allScreenshots.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            res.json({ screenshots: allScreenshots });
        }
    } catch (error) {
        console.error('Error getting screenshots:', error);
        res.status(500).json({ error: 'Failed to get screenshots' });
    }
});

// Get screenshot file
app.get('/screenshot/:projectName/:filename', (req, res) => {
    const { projectName, filename } = req.params;

    let filepath;
    if (projectName === 'legacy') {
        filepath = path.join(SCREENSHOT_DIR, filename);
    } else {
        filepath = path.join(SCREENSHOT_DIR, projectName, filename);
    }

    if (!fs.existsSync(filepath)) {
        return res.status(404).json({ error: 'Screenshot not found' });
    }

    res.sendFile(path.resolve(filepath));
});

// Legacy route for backward compatibility
app.get('/screenshot/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(SCREENSHOT_DIR, filename);

    if (!fs.existsSync(filepath)) {
        return res.status(404).json({ error: 'Screenshot not found' });
    }

    res.sendFile(path.resolve(filepath));
});

// Clear all logs
app.delete('/logs', (req, res) => {
    logStore = [];
    res.json({ success: true, message: 'All logs cleared' });
});

// Automated screenshot capture using Puppeteer
async function captureScreenshot(url, logId, projectInfo) {
    try {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720 });

        // Navigate to the URL
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 10000 });

        // Create project-specific screenshot directory
        const projectScreenshotDir = ensureProjectScreenshotDir(projectInfo.name);

        // Take screenshot
        const filename = `auto-${logId}-${Date.now()}.png`;
        const filepath = path.join(projectScreenshotDir, filename);

        await page.screenshot({
            path: filepath,
            fullPage: false // Capture visible viewport only
        });

        await browser.close();

        console.log(`🖼️ Auto-screenshot captured: ${projectInfo.name}/${filename}`);

        return {
            filename,
            filepath,
            projectName: projectInfo.name,
            url,
            timestamp: new Date().toISOString()
        };
    } catch (error) {
        console.error('Error capturing auto-screenshot:', error);
        return null;
    }
}

// WebSocket server for real-time updates
const http = require('http');
const WebSocket = require('ws');

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
    console.log('🔗 WebSocket client connected');

    ws.on('message', (message) => {
        console.log('📨 Received WebSocket message:', message.toString());
    });

    ws.on('close', () => {
        console.log('❌ WebSocket client disconnected');
    });
});

// Broadcast log updates to connected WebSocket clients
function broadcastLog(logEntry) {
    const message = JSON.stringify({ type: 'new_log', data: logEntry });

    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Start server
server.listen(PORT, () => {
    console.log(`🚀 DevGlass Log Server running on port ${PORT}`);
    console.log(`📋 Logs endpoint: http://localhost:${PORT}/logs`);
    console.log(`🖼️ Screenshots directory: ${path.resolve(SCREENSHOT_DIR)}`);
    console.log(`💫 WebSocket server: ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down DevGlass Log Server...');
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
}); 