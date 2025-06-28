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

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Storage for logs and screenshots
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, SCREENSHOT_DIR);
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

// Capture console logs
app.post('/logs', (req, res) => {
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

        console.log(`📋 [${logEntry.level.toUpperCase()}] ${logEntry.message}`);

        // If it's an error, trigger screenshot capture
        if (level === 'error' && url) {
            captureScreenshot(url, logEntry.id);
        }

        res.json({ success: true, logId: logEntry.id });
    } catch (error) {
        console.error('Error capturing log:', error);
        res.status(500).json({ error: 'Failed to capture log' });
    }
});

// Upload screenshot
app.post('/screenshot', upload.single('screenshot'), (req, res) => {
    try {
        const { logId, url, timestamp } = req.body;

        if (!req.file) {
            return res.status(400).json({ error: 'No screenshot provided' });
        }

        const screenshotData = {
            id: uuidv4(),
            logId,
            filename: req.file.filename,
            path: req.file.path,
            url,
            timestamp: timestamp || new Date().toISOString(),
            size: req.file.size
        };

        console.log(`🖼️ Screenshot captured: ${screenshotData.filename}`);

        res.json({ success: true, screenshot: screenshotData });
    } catch (error) {
        console.error('Error uploading screenshot:', error);
        res.status(500).json({ error: 'Failed to upload screenshot' });
    }
});

// Get logs
app.get('/logs', (req, res) => {
    const { level, limit = 100, offset = 0 } = req.query;

    let filteredLogs = logStore;

    if (level) {
        filteredLogs = logStore.filter(log => log.level === level);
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

// Get screenshot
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
async function captureScreenshot(url, logId) {
    try {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720 });

        // Navigate to the URL
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 10000 });

        // Take screenshot
        const filename = `auto-${logId}-${Date.now()}.png`;
        const filepath = path.join(SCREENSHOT_DIR, filename);

        await page.screenshot({
            path: filepath,
            fullPage: false // Capture visible viewport only
        });

        await browser.close();

        console.log(`🖼️ Auto-screenshot captured: ${filename}`);

        return { filename, filepath };
    } catch (error) {
        console.error('Error capturing auto-screenshot:', error);
        return null;
    }
}

// WebSocket server for real-time updates (optional)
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