// DevGlass Injected Script - Console Log Interceptor
(function () {
    'use strict';

    // Store original console methods
    const originalConsole = {
        log: console.log,
        info: console.info,
        warn: console.warn,
        error: console.error,
        debug: console.debug
    };

    // DevGlass log interceptor
    const DevGlass = {
        enabled: true,
        logLevels: ['log', 'info', 'warn', 'error', 'debug'],

        init() {
            this.interceptConsole();
            this.interceptErrors();
            this.addStatusIndicator();
        },

        interceptConsole() {
            const self = this;

            this.logLevels.forEach(level => {
                console[level] = function (...args) {
                    // Call original method first
                    originalConsole[level].apply(console, arguments);

                    // Capture and send log
                    if (self.enabled) {
                        self.captureLog(level, args);
                    }
                };
            });
        },

        interceptErrors() {
            const self = this;

            // Global error handler
            window.addEventListener('error', (event) => {
                if (self.enabled) {
                    self.captureError({
                        message: event.message,
                        filename: event.filename,
                        lineno: event.lineno,
                        colno: event.colno,
                        error: event.error
                    });
                }
            });

            // Unhandled promise rejection handler
            window.addEventListener('unhandledrejection', (event) => {
                if (self.enabled) {
                    self.captureError({
                        message: `Unhandled Promise Rejection: ${event.reason}`,
                        error: event.reason
                    });
                }
            });
        },

        captureLog(level, args) {
            try {
                const message = this.formatLogMessage(args);
                const timestamp = new Date().toISOString();

                const logData = {
                    level,
                    message,
                    timestamp,
                    args: this.serializeArgs(args),
                    context: this.getContext()
                };

                this.sendEvent('devglass-log', logData);
            } catch (error) {
                originalConsole.warn('DevGlass: Failed to capture log', error);
            }
        },

        captureError(errorInfo) {
            try {
                const message = errorInfo.message || 'Unknown error';
                const timestamp = new Date().toISOString();

                let stackTrace = null;
                if (errorInfo.error && errorInfo.error.stack) {
                    stackTrace = errorInfo.error.stack;
                }

                const errorData = {
                    level: 'error',
                    message,
                    timestamp,
                    stackTrace,
                    filename: errorInfo.filename,
                    lineno: errorInfo.lineno,
                    colno: errorInfo.colno,
                    context: this.getContext()
                };

                this.sendEvent('devglass-error', errorData);
            } catch (error) {
                originalConsole.warn('DevGlass: Failed to capture error', error);
            }
        },

        formatLogMessage(args) {
            return args.map(arg => {
                if (typeof arg === 'string') {
                    return arg;
                } else if (typeof arg === 'object') {
                    try {
                        return JSON.stringify(arg, this.circularReplacer(), 2);
                    } catch (e) {
                        return '[Object - serialization failed]';
                    }
                } else {
                    return String(arg);
                }
            }).join(' ');
        },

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
        },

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
        },

        getContext() {
            return {
                url: window.location.href,
                timestamp: Date.now(),
                userAgent: navigator.userAgent,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight
                },
                scroll: {
                    x: window.scrollX,
                    y: window.scrollY
                },
                performance: {
                    navigationStart: performance.timeOrigin,
                    loadEventEnd: performance.timing?.loadEventEnd || null,
                    domContentLoaded: performance.timing?.domContentLoadedEventEnd || null
                }
            };
        },

        sendEvent(eventType, data) {
            const event = new CustomEvent(eventType, {
                detail: data,
                bubbles: false,
                cancelable: false
            });
            window.dispatchEvent(event);
        },

        addStatusIndicator() {
            // Add a small visual indicator that DevGlass is active
            const indicator = document.createElement('div');
            indicator.id = 'devglass-indicator';
            indicator.innerHTML = '🧠';
            indicator.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        width: 30px;
        height: 30px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        z-index: 999999;
        box-shadow: 0 2px 10px rgba(0,0,0,0.3);
        cursor: pointer;
        transition: all 0.3s ease;
        opacity: 0.7;
      `;

            indicator.onmouseover = () => {
                indicator.style.opacity = '1';
                indicator.style.transform = 'scale(1.1)';
                indicator.title = 'DevGlass is active - capturing logs for AI debugging';
            };

            indicator.onmouseout = () => {
                indicator.style.opacity = '0.7';
                indicator.style.transform = 'scale(1)';
            };

            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => {
                    document.body.appendChild(indicator);
                });
            } else {
                document.body.appendChild(indicator);
            }
        },

        disable() {
            this.enabled = false;
            const indicator = document.getElementById('devglass-indicator');
            if (indicator) {
                indicator.style.opacity = '0.3';
                indicator.title = 'DevGlass is disabled';
            }
        },

        enable() {
            this.enabled = true;
            const indicator = document.getElementById('devglass-indicator');
            if (indicator) {
                indicator.style.opacity = '0.7';
                indicator.title = 'DevGlass is active - capturing logs for AI debugging';
            }
        }
    };

    // Initialize DevGlass
    DevGlass.init();

    // Make DevGlass globally accessible for debugging
    window.DevGlass = DevGlass;

    // Log successful initialization
    originalConsole.info('🧠 DevGlass initialized - AI debugging active');

})(); 