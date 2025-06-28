/**
 * DevGlass Client SDK
 * AI-powered debugging for frontend developers
 * 
 * Usage:
 * import DevGlass from './devglass.js';
 * const devGlass = new DevGlass();
 * devGlass.log('Debug message', { context: 'user login' });
 */

class DevGlass {
    constructor(options = {}) {
        this.config = {
            serverUrl: options.serverUrl || 'http://localhost:3001',
            enabled: options.enabled !== false,
            autoCapture: options.autoCapture !== false,
            captureScreenshots: options.captureScreenshots !== false,
            apiKey: options.apiKey || null,
            ...options
        };

        this.originalConsole = {
            log: console.log,
            info: console.info,
            warn: console.warn,
            error: console.error,
            debug: console.debug
        };

        if (this.config.autoCapture) {
            this.interceptConsole();
            this.interceptErrors();
        }

        this.sendQueue = [];
        this.isOnline = true;
        this.checkConnection();
    }

    /**
     * Log a message with DevGlass
     */
    log(message, context = {}, level = 'log') {
        if (!this.config.enabled) return;

        const logEntry = {
            level,
            message: this.formatMessage(message),
            timestamp: new Date().toISOString(),
            context: {
                ...this.getEnvironmentContext(),
                ...context
            }
        };

        this.sendLog(logEntry);
    }

    /**
     * Log an info message
     */
    info(message, context = {}) {
        this.log(message, context, 'info');
    }

    /**
     * Log a warning
     */
    warn(message, context = {}) {
        this.log(message, context, 'warn');
    }

    /**
     * Log an error
     */
    error(message, context = {}) {
        this.log(message, context, 'error');

        if (this.config.captureScreenshots) {
            this.captureScreenshot(`error-${Date.now()}`);
        }
    }

    /**
     * Log a debug message
     */
    debug(message, context = {}) {
        this.log(message, context, 'debug');
    }

    /**
     * Capture a screenshot manually
     */
    async captureScreenshot(logId = null) {
        if (!this.config.captureScreenshots) return;

        try {
            // Use html2canvas if available, otherwise fallback
            if (typeof html2canvas !== 'undefined') {
                const canvas = await html2canvas(document.body);
                const blob = await this.canvasToBlob(canvas);
                return this.uploadScreenshot(blob, logId || `manual-${Date.now()}`);
            } else {
                console.warn('DevGlass: html2canvas not available for screenshot capture');
            }
        } catch (error) {
            console.error('DevGlass: Screenshot capture failed:', error);
        }
    }

    /**
     * Send custom telemetry data
     */
    track(event, properties = {}) {
        this.log(`Event: ${event}`, {
            type: 'telemetry',
            event,
            properties,
            ...this.getPerformanceContext()
        }, 'info');
    }

    /**
     * Start a performance timer
     */
    startTimer(name) {
        if (!this.timers) this.timers = {};
        this.timers[name] = performance.now();
    }

    /**
     * End a performance timer and log the result
     */
    endTimer(name, context = {}) {
        if (!this.timers || !this.timers[name]) {
            this.warn(`Timer '${name}' was never started`);
            return;
        }

        const duration = performance.now() - this.timers[name];
        delete this.timers[name];

        this.info(`Timer: ${name} completed in ${duration.toFixed(2)}ms`, {
            type: 'performance',
            timer: name,
            duration,
            ...context
        });

        return duration;
    }

    /**
     * Clear all logs on the server
     */
    async clearLogs() {
        try {
            const response = await fetch(`${this.config.serverUrl}/logs`, {
                method: 'DELETE',
                headers: this.getHeaders()
            });

            if (response.ok) {
                console.log('DevGlass: All logs cleared');
                return true;
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.error('DevGlass: Failed to clear logs:', error);
            return false;
        }
    }

    /**
     * Get recent logs from the server
     */
    async getLogs(options = {}) {
        try {
            const params = new URLSearchParams({
                limit: options.limit || 100,
                offset: options.offset || 0,
                ...(options.level && { level: options.level })
            });

            const response = await fetch(`${this.config.serverUrl}/logs?${params}`, {
                headers: this.getHeaders()
            });

            if (response.ok) {
                return await response.json();
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.error('DevGlass: Failed to get logs:', error);
            return null;
        }
    }

    /**
     * Enable or disable DevGlass
     */
    setEnabled(enabled) {
        this.config.enabled = enabled;

        if (enabled) {
            this.log('DevGlass enabled', { type: 'system' });
        }
    }

    /**
     * Update configuration
     */
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
    }

    // Private methods

    interceptConsole() {
        const self = this;

        ['log', 'info', 'warn', 'error', 'debug'].forEach(level => {
            console[level] = function (...args) {
                // Call original console method
                self.originalConsole[level].apply(console, args);

                // Send to DevGlass
                if (self.config.enabled) {
                    const message = args.map(arg => self.formatMessage(arg)).join(' ');
                    self.log(message, { type: 'console', args: self.serializeArgs(args) }, level);
                }
            };
        });
    }

    interceptErrors() {
        const self = this;

        // Global error handler
        window.addEventListener('error', (event) => {
            if (self.config.enabled) {
                self.error(`${event.message} at ${event.filename}:${event.lineno}:${event.colno}`, {
                    type: 'error',
                    filename: event.filename,
                    lineno: event.lineno,
                    colno: event.colno,
                    stack: event.error?.stack
                });
            }
        });

        // Unhandled promise rejection
        window.addEventListener('unhandledrejection', (event) => {
            if (self.config.enabled) {
                self.error(`Unhandled Promise Rejection: ${event.reason}`, {
                    type: 'promise_rejection',
                    reason: event.reason
                });
            }
        });
    }

    formatMessage(message) {
        if (typeof message === 'string') {
            return message;
        } else if (typeof message === 'object') {
            try {
                return JSON.stringify(message, this.circularReplacer(), 2);
            } catch (e) {
                return '[Object - serialization failed]';
            }
        } else {
            return String(message);
        }
    }

    serializeArgs(args) {
        return args.map(arg => {
            try {
                if (typeof arg === 'function') {
                    return `[Function: ${arg.name || 'anonymous'}]`;
                } else if (typeof arg === 'object' && arg !== null) {
                    return JSON.parse(JSON.stringify(arg, this.circularReplacer()));
                } else {
                    return arg;
                }
            } catch (e) {
                return `[${typeof arg} - serialization failed]`;
            }
        });
    }

    circularReplacer() {
        const seen = new WeakSet();
        return (key, value) => {
            if (typeof value === 'object' && value !== null) {
                if (seen.has(value)) {
                    return '[Circular Reference]';
                }
                seen.add(value);
            }
            return value;
        };
    }

    getEnvironmentContext() {
        return {
            url: window.location.href,
            userAgent: navigator.userAgent,
            timestamp: Date.now(),
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            },
            scroll: {
                x: window.scrollX,
                y: window.scrollY
            }
        };
    }

    getPerformanceContext() {
        const timing = performance.timing;
        return {
            loadTime: timing.loadEventEnd - timing.navigationStart,
            domReady: timing.domContentLoadedEventEnd - timing.navigationStart,
            firstPaint: performance.getEntriesByType('paint')[0]?.startTime || null
        };
    }

    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };

        if (this.config.apiKey) {
            headers['Authorization'] = `Bearer ${this.config.apiKey}`;
        }

        return headers;
    }

    async sendLog(logEntry) {
        if (!this.isOnline) {
            this.sendQueue.push(logEntry);
            return;
        }

        try {
            const response = await fetch(`${this.config.serverUrl}/logs`, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(logEntry)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // Process queued logs if connection is restored
            if (this.sendQueue.length > 0) {
                this.processQueue();
            }

        } catch (error) {
            console.warn('DevGlass: Failed to send log:', error);
            this.sendQueue.push(logEntry);
            this.isOnline = false;
        }
    }

    async processQueue() {
        const queue = [...this.sendQueue];
        this.sendQueue = [];

        for (const logEntry of queue) {
            await this.sendLog(logEntry);
        }
    }

    async checkConnection() {
        try {
            const response = await fetch(`${this.config.serverUrl}/health`, {
                signal: AbortSignal.timeout(5000)
            });

            this.isOnline = response.ok;
        } catch (error) {
            this.isOnline = false;
        }

        // Check every 30 seconds
        setTimeout(() => this.checkConnection(), 30000);
    }

    async canvasToBlob(canvas) {
        return new Promise(resolve => {
            canvas.toBlob(resolve, 'image/png', 0.9);
        });
    }

    async uploadScreenshot(blob, logId) {
        try {
            const formData = new FormData();
            formData.append('screenshot', blob, `screenshot-${logId}.png`);
            formData.append('logId', logId);
            formData.append('url', window.location.href);
            formData.append('timestamp', new Date().toISOString());

            const response = await fetch(`${this.config.serverUrl}/screenshot`, {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                const result = await response.json();
                console.log('DevGlass: Screenshot uploaded:', result);
                return result;
            } else {
                throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
            }
        } catch (error) {
            console.error('DevGlass: Failed to upload screenshot:', error);
            throw error;
        }
    }
}

// Export for different module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DevGlass;
} else if (typeof define === 'function' && define.amd) {
    define([], () => DevGlass);
} else {
    window.DevGlass = DevGlass;
}

// Auto-initialize if not in a module environment
if (typeof window !== 'undefined' && !window.DevGlass._initialized) {
    window.DevGlass._initialized = true;

    // Optional: Auto-start with default config
    // window.devGlass = new DevGlass();
} 