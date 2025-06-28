// DevGlass Content Script - Captures console logs and errors
(function () {
    'use strict';

    // Configuration
    const CONFIG = {
        logServerUrl: 'http://localhost:3001',
        enabled: true,
        captureScreenshots: true,
        logLevels: ['log', 'info', 'warn', 'error', 'debug']
    };

    // Load configuration from extension storage
    loadConfiguration();

    // Inject the log capture script into the page
    injectLogCapture();

    // Listen for messages from the injected script
    window.addEventListener('devglass-log', handleLogEvent);
    window.addEventListener('devglass-error', handleErrorEvent);

    async function loadConfiguration() {
        try {
            const result = await chrome.storage.sync.get(['devglassConfig']);
            if (result.devglassConfig) {
                Object.assign(CONFIG, result.devglassConfig);
            }
        } catch (error) {
            console.warn('DevGlass: Could not load configuration', error);
        }
    }

    function injectLogCapture() {
        // Create and inject the script that will capture console logs
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('injected.js');
        script.onload = function () {
            this.remove();
        };
        (document.head || document.documentElement).appendChild(script);
    }

    async function handleLogEvent(event) {
        if (!CONFIG.enabled) return;

        const logData = event.detail;

        // Send log to server
        try {
            await sendLogToServer(logData);
        } catch (error) {
            console.warn('DevGlass: Failed to send log to server', error);
        }
    }

    async function handleErrorEvent(event) {
        if (!CONFIG.enabled) return;

        const errorData = event.detail;

        try {
            // Send error log
            const response = await sendLogToServer(errorData);

            // Capture screenshot if enabled
            if (CONFIG.captureScreenshots && response.logId) {
                setTimeout(() => captureScreenshot(response.logId), 100);
            }
        } catch (error) {
            console.warn('DevGlass: Failed to handle error event', error);
        }
    }

    async function sendLogToServer(logData) {
        const payload = {
            level: logData.level,
            message: logData.message,
            timestamp: logData.timestamp,
            url: window.location.href,
            userAgent: navigator.userAgent,
            stackTrace: logData.stackTrace || null,
            context: {
                userAgent: navigator.userAgent,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight
                },
                scroll: {
                    x: window.scrollX,
                    y: window.scrollY
                },
                ...logData.context
            }
        };

        const response = await fetch(`${CONFIG.logServerUrl}/logs`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    async function captureScreenshot(logId) {
        try {
            // Request screenshot from background script
            chrome.runtime.sendMessage(
                {
                    action: 'captureScreenshot',
                    logId: logId,
                    url: window.location.href
                },
                (response) => {
                    if (chrome.runtime.lastError) {
                        console.warn('DevGlass: Screenshot capture failed', chrome.runtime.lastError);
                    }
                }
            );
        } catch (error) {
            console.warn('DevGlass: Failed to request screenshot', error);
        }
    }

    // Listen for configuration updates
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'updateConfig') {
            Object.assign(CONFIG, request.config);
            sendResponse({ success: true });
        }
    });

    // Periodically check if DevGlass server is available
    let serverHealthCheck = setInterval(async () => {
        try {
            const response = await fetch(`${CONFIG.logServerUrl}/health`);
            if (response.ok) {
                document.documentElement.setAttribute('data-devglass-status', 'connected');
            } else {
                document.documentElement.setAttribute('data-devglass-status', 'disconnected');
            }
        } catch (error) {
            document.documentElement.setAttribute('data-devglass-status', 'disconnected');
        }
    }, 10000); // Check every 10 seconds

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        clearInterval(serverHealthCheck);
    });

    // Initial status check
    setTimeout(() => {
        serverHealthCheck = serverHealthCheck || setInterval(() => { }, 10000);
    }, 1000);
})(); 