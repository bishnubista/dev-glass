/**
 * DevGlass Cursor Integration
 * Helper functions to access DevGlass debugging data in Cursor
 */

const fs = require('fs').promises;
const path = require('path');

class DevGlassCursor {
    constructor(options = {}) {
        this.logServerUrl = options.logServerUrl || 'http://localhost:3001';
        this.screenshotDir = options.screenshotDir || './screenshots';
    }

    /**
     * Get recent logs for AI analysis
     * @param {Object} options - Query options
     * @returns {Promise<Object>} Formatted logs for Cursor
     */
    async getLogsForAnalysis(options = {}) {
        try {
            const { level, limit = 20 } = options;

            // Fetch logs from DevGlass server
            const params = new URLSearchParams({ limit });
            if (level) params.append('level', level);

            const response = await fetch(`${this.logServerUrl}/logs?${params}`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();

            // Format for Cursor AI analysis
            const analysis = {
                summary: {
                    total_logs: data.total,
                    recent_logs: data.logs.length,
                    error_count: data.logs.filter(log => log.level === 'error').length,
                    warning_count: data.logs.filter(log => log.level === 'warn').length,
                    timestamp: new Date().toISOString()
                },
                logs: data.logs.map(log => ({
                    id: log.id,
                    level: log.level,
                    message: log.message,
                    timestamp: log.timestamp,
                    url: log.url,
                    stack_trace: log.stackTrace,
                    context: log.context,
                    user_agent: log.userAgent
                })),
                screenshots_available: await this.getAvailableScreenshots()
            };

            return analysis;
        } catch (error) {
            throw new Error(`Failed to fetch logs: ${error.message}`);
        }
    }

    /**
     * Get error context for debugging
     * @param {number} timeWindowMinutes - Time window to analyze
     * @returns {Promise<Object>} Error analysis data
     */
    async getErrorAnalysis(timeWindowMinutes = 30) {
        try {
            const response = await fetch(`${this.logServerUrl}/logs?level=error&limit=50`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const errorData = await response.json();
            const errors = errorData.logs;

            // Get contextual logs around errors
            const allLogsResponse = await fetch(`${this.logServerUrl}/logs?limit=100`);
            const allLogsData = await allLogsResponse.json();
            const allLogs = allLogsData.logs;

            const errorAnalysis = {
                error_summary: {
                    total_errors: errors.length,
                    time_window: `${timeWindowMinutes} minutes`,
                    analysis_timestamp: new Date().toISOString()
                },
                errors: errors.map(error => ({
                    error: error,
                    related_logs: this.findRelatedLogs(error, allLogs, timeWindowMinutes),
                    screenshots: this.findRelatedScreenshots(error)
                })),
                patterns: this.analyzeErrorPatterns(errors)
            };

            return errorAnalysis;
        } catch (error) {
            throw new Error(`Failed to analyze errors: ${error.message}`);
        }
    }

    /**
     * Get screenshot analysis data
     * @returns {Promise<Array>} Screenshot metadata
     */
    async getScreenshotAnalysis() {
        try {
            const screenshots = await this.getAvailableScreenshots();
            const analysis = [];

            for (const screenshot of screenshots) {
                const stats = await fs.stat(path.join(this.screenshotDir, screenshot));
                analysis.push({
                    filename: screenshot,
                    size: stats.size,
                    created: stats.birthtime,
                    url: `${this.logServerUrl}/screenshot/${screenshot}`,
                    log_id: this.extractLogIdFromFilename(screenshot)
                });
            }

            return analysis.sort((a, b) => new Date(b.created) - new Date(a.created));
        } catch (error) {
            throw new Error(`Failed to analyze screenshots: ${error.message}`);
        }
    }

    /**
     * Generate a comprehensive debugging report for Cursor
     * @returns {Promise<Object>} Complete debugging analysis
     */
    async generateDebuggingReport() {
        try {
            const [logs, errorAnalysis, screenshots] = await Promise.all([
                this.getLogsForAnalysis({ limit: 50 }),
                this.getErrorAnalysis(60), // 1 hour window
                this.getScreenshotAnalysis()
            ]);

            const report = {
                report_metadata: {
                    generated_at: new Date().toISOString(),
                    devglass_version: '1.0.0',
                    report_type: 'comprehensive_debugging_analysis'
                },
                executive_summary: {
                    total_logs: logs.summary.total_logs,
                    total_errors: errorAnalysis.error_summary.total_errors,
                    screenshots_captured: screenshots.length,
                    time_range: 'Last 60 minutes',
                    status: errorAnalysis.error_summary.total_errors > 0 ? 'issues_detected' : 'healthy'
                },
                detailed_analysis: {
                    recent_logs: logs,
                    error_analysis: errorAnalysis,
                    screenshot_data: screenshots
                },
                ai_analysis_prompts: {
                    error_debugging: "Analyze the error logs and stack traces to identify root causes and suggest fixes.",
                    performance_review: "Review the timing and frequency of logs to identify performance issues.",
                    screenshot_analysis: "Examine the screenshots to understand the visual state when errors occurred.",
                    pattern_detection: "Look for patterns in the errors that might indicate systemic issues."
                }
            };

            return report;
        } catch (error) {
            throw new Error(`Failed to generate debugging report: ${error.message}`);
        }
    }

    // Helper methods
    async getAvailableScreenshots() {
        try {
            const files = await fs.readdir(this.screenshotDir);
            return files.filter(file => file.endsWith('.png'));
        } catch (error) {
            return [];
        }
    }

    findRelatedLogs(targetError, allLogs, timeWindowMinutes) {
        const errorTime = new Date(targetError.timestamp);
        const windowStart = new Date(errorTime.getTime() - timeWindowMinutes * 60 * 1000);
        const windowEnd = new Date(errorTime.getTime() + timeWindowMinutes * 60 * 1000);

        return allLogs.filter(log => {
            const logTime = new Date(log.timestamp);
            return logTime >= windowStart &&
                logTime <= windowEnd &&
                log.id !== targetError.id &&
                (log.url === targetError.url || log.level !== 'log');
        }).slice(0, 5);
    }

    findRelatedScreenshots(error) {
        // Extract potential screenshot filenames based on error ID or timing
        return [`auto-${error.id}*.png`]; // Placeholder - would need actual screenshot matching
    }

    analyzeErrorPatterns(errors) {
        const patterns = {};

        errors.forEach(error => {
            const key = error.message.substring(0, 50); // Group by message prefix
            if (!patterns[key]) {
                patterns[key] = { count: 0, messages: [], urls: new Set() };
            }
            patterns[key].count++;
            patterns[key].messages.push(error.message);
            if (error.url) patterns[key].urls.add(error.url);
        });

        return Object.entries(patterns)
            .filter(([_, pattern]) => pattern.count > 1)
            .map(([key, pattern]) => ({
                pattern: key,
                occurrences: pattern.count,
                affected_urls: Array.from(pattern.urls),
                sample_messages: pattern.messages.slice(0, 3)
            }));
    }

    extractLogIdFromFilename(filename) {
        const match = filename.match(/auto-([a-f0-9-]+)-/);
        return match ? match[1] : null;
    }
}

// Export for use in Cursor
module.exports = DevGlassCursor;

// CLI usage example
if (require.main === module) {
    const devglass = new DevGlassCursor();

    const command = process.argv[2];

    switch (command) {
        case 'logs':
            devglass.getLogsForAnalysis()
                .then(data => console.log(JSON.stringify(data, null, 2)))
                .catch(console.error);
            break;

        case 'errors':
            devglass.getErrorAnalysis()
                .then(data => console.log(JSON.stringify(data, null, 2)))
                .catch(console.error);
            break;

        case 'screenshots':
            devglass.getScreenshotAnalysis()
                .then(data => console.log(JSON.stringify(data, null, 2)))
                .catch(console.error);
            break;

        case 'report':
            devglass.generateDebuggingReport()
                .then(data => console.log(JSON.stringify(data, null, 2)))
                .catch(console.error);
            break;

        default:
            console.log('Usage: node devglass-cursor.js [logs|errors|screenshots|report]');
    }
} 