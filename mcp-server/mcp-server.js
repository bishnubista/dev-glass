const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const {
    CallToolRequestSchema,
    ErrorCode,
    ListToolsRequestSchema,
    McpError,
} = require('@modelcontextprotocol/sdk/types.js');
// Use built-in fetch instead of axios for better compatibility
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

class DevGlassMCPServer {
    constructor() {
        this.server = new Server(
            {
                name: 'devglass-mcp-server',
                version: '1.0.0',
            },
            {
                capabilities: {
                    tools: {},
                },
            }
        );

        this.logServerUrl = process.env.LOG_SERVER_URL || 'http://localhost:3001';
        this.screenshotDir = process.env.SCREENSHOT_DIR || './log-server/screenshots';

        this.setupToolHandlers();
    }

    setupToolHandlers() {
        // List available tools
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            return {
                tools: [
                    {
                        name: 'get_recent_logs',
                        description: 'Get recent console logs from the browser with filtering options',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                level: {
                                    type: 'string',
                                    enum: ['log', 'info', 'warn', 'error', 'debug'],
                                    description: 'Filter logs by level'
                                },
                                limit: {
                                    type: 'number',
                                    description: 'Maximum number of logs to return (default: 50)',
                                    default: 50
                                },
                                offset: {
                                    type: 'number',
                                    description: 'Number of logs to skip (for pagination)',
                                    default: 0
                                }
                            }
                        }
                    },
                    {
                        name: 'get_log_details',
                        description: 'Get detailed information about a specific log entry',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                logId: {
                                    type: 'string',
                                    description: 'The ID of the log entry to retrieve'
                                }
                            },
                            required: ['logId']
                        }
                    },
                    {
                        name: 'get_error_context',
                        description: 'Get comprehensive context for debugging errors including logs, stack traces, and screenshots',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                timeWindow: {
                                    type: 'number',
                                    description: 'Time window in minutes to look for related logs (default: 5)',
                                    default: 5
                                },
                                includeScreenshots: {
                                    type: 'boolean',
                                    description: 'Whether to include screenshot analysis (default: true)',
                                    default: true
                                }
                            }
                        }
                    },
                    {
                        name: 'analyze_error_pattern',
                        description: 'Analyze patterns in error logs to identify common issues',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                hours: {
                                    type: 'number',
                                    description: 'Number of hours to analyze (default: 24)',
                                    default: 24
                                }
                            }
                        }
                    },
                    {
                        name: 'get_screenshot',
                        description: 'Get screenshot data and analysis for a specific log entry',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                filename: {
                                    type: 'string',
                                    description: 'Screenshot filename to retrieve'
                                }
                            },
                            required: ['filename']
                        }
                    },
                    {
                        name: 'clear_logs',
                        description: 'Clear all stored logs (use with caution)',
                        inputSchema: {
                            type: 'object',
                            properties: {}
                        }
                    }
                ]
            };
        });

        // Handle tool calls
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;

            try {
                switch (name) {
                    case 'get_recent_logs':
                        return await this.getRecentLogs(args);
                    case 'get_log_details':
                        return await this.getLogDetails(args.logId);
                    case 'get_error_context':
                        return await this.getErrorContext(args);
                    case 'analyze_error_pattern':
                        return await this.analyzeErrorPattern(args.hours);
                    case 'get_screenshot':
                        return await this.getScreenshot(args.filename);
                    case 'clear_logs':
                        return await this.clearLogs();
                    default:
                        throw new McpError(
                            ErrorCode.MethodNotFound,
                            `Unknown tool: ${name}`
                        );
                }
            } catch (error) {
                throw new McpError(
                    ErrorCode.InternalError,
                    `Error executing tool ${name}: ${error.message}`
                );
            }
        });
    }

    async getRecentLogs(args = {}) {
        const { level, limit = 50, offset = 0 } = args;

        try {
            const params = new URLSearchParams({ limit, offset });
            if (level) params.append('level', level);

            const response = await fetch(`${this.logServerUrl}/logs?${params}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const { logs, total, hasMore } = await response.json();

            return {
                content: [
                    {
                        type: 'text',
                        text: `📋 Recent Console Logs (${logs.length}/${total} total)\n\n` +
                            logs.map(log => this.formatLogEntry(log)).join('\n\n') +
                            (hasMore ? '\n\n... more logs available (use offset parameter)' : '')
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to fetch logs: ${error.message}`);
        }
    }

    async getLogDetails(logId) {
        try {
            const response = await fetch(`${this.logServerUrl}/logs/${logId}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const log = await response.json();

            return {
                content: [
                    {
                        type: 'text',
                        text: `📋 Log Details\n\n${this.formatLogEntry(log, true)}`
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to fetch log details: ${error.message}`);
        }
    }

    async getErrorContext(args = {}) {
        const { timeWindow = 5, includeScreenshots = true } = args;

        try {
            // Get recent error logs
            const errorResponse = await fetch(`${this.logServerUrl}/logs?level=error&limit=20`);

            if (!errorResponse.ok) {
                throw new Error(`HTTP ${errorResponse.status}: ${errorResponse.statusText}`);
            }

            const errorData = await errorResponse.json();
            const errorLogs = errorData.logs;

            if (errorLogs.length === 0) {
                return {
                    content: [
                        {
                            type: 'text',
                            text: '✅ No recent errors found!'
                        }
                    ]
                };
            }

            // Get contextual logs around errors
            const allLogsResponse = await fetch(`${this.logServerUrl}/logs?limit=100`);

            if (!allLogsResponse.ok) {
                throw new Error(`HTTP ${allLogsResponse.status}: ${allLogsResponse.statusText}`);
            }

            const allLogsData = await allLogsResponse.json();
            const allLogs = allLogsData.logs;
            const errorContext = this.buildErrorContext(errorLogs, allLogs, timeWindow);

            let contextText = `🚨 Error Context Analysis\n\n`;
            contextText += `Found ${errorLogs.length} recent errors\n\n`;

            for (const error of errorLogs.slice(0, 5)) { // Limit to top 5 errors
                contextText += `## Error: ${error.message}\n`;
                contextText += `🕒 Time: ${error.timestamp}\n`;
                contextText += `🌐 URL: ${error.url}\n`;

                if (error.stackTrace) {
                    contextText += `📚 Stack Trace:\n\`\`\`\n${error.stackTrace}\n\`\`\`\n`;
                }

                // Add related logs
                const relatedLogs = this.findRelatedLogs(error, allLogs, timeWindow);
                if (relatedLogs.length > 0) {
                    contextText += `\n🔍 Related logs:\n`;
                    relatedLogs.forEach(log => {
                        contextText += `- [${log.level.toUpperCase()}] ${log.message}\n`;
                    });
                }

                contextText += '\n---\n\n';
            }

            return {
                content: [
                    {
                        type: 'text',
                        text: contextText
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to get error context: ${error.message}`);
        }
    }

    async analyzeErrorPattern(hours = 24) {
        try {
            const response = await fetch(`${this.logServerUrl}/logs?level=error&limit=1000`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            const errorLogs = data.logs;
            const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);

            const recentErrors = errorLogs.filter(log =>
                new Date(log.timestamp) > cutoffTime
            );

            const patterns = this.identifyErrorPatterns(recentErrors);

            let analysisText = `🔍 Error Pattern Analysis (Last ${hours} hours)\n\n`;
            analysisText += `Total errors: ${recentErrors.length}\n\n`;

            if (patterns.length === 0) {
                analysisText += '✅ No significant error patterns detected.';
            } else {
                analysisText += '🚨 Detected Error Patterns:\n\n';
                patterns.forEach((pattern, index) => {
                    analysisText += `${index + 1}. **${pattern.type}** (${pattern.count} occurrences)\n`;
                    analysisText += `   Message: ${pattern.sample}\n`;
                    analysisText += `   URLs affected: ${pattern.urls.join(', ')}\n\n`;
                });
            }

            return {
                content: [
                    {
                        type: 'text',
                        text: analysisText
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to analyze error patterns: ${error.message}`);
        }
    }

    async getScreenshot(filename) {
        try {
            const screenshotPath = path.join(this.screenshotDir, filename);
            const screenshotExists = await fs.access(screenshotPath).then(() => true).catch(() => false);

            if (!screenshotExists) {
                throw new Error(`Screenshot ${filename} not found`);
            }

            const screenshotUrl = `${this.logServerUrl}/screenshot/${filename}`;

            return {
                content: [
                    {
                        type: 'text',
                        text: `🖼️ Screenshot: ${filename}\n\nURL: ${screenshotUrl}\n\nThis screenshot was captured when an error occurred. Analyze the visual state of the application to help identify the issue.`
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to get screenshot: ${error.message}`);
        }
    }

    async clearLogs() {
        try {
            const response = await fetch(`${this.logServerUrl}/logs`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            return {
                content: [
                    {
                        type: 'text',
                        text: '🗑️ All logs have been cleared successfully.'
                    }
                ]
            };
        } catch (error) {
            throw new Error(`Failed to clear logs: ${error.message}`);
        }
    }

    formatLogEntry(log, detailed = false) {
        let formatted = `[${log.level.toUpperCase()}] ${log.message}`;
        formatted += `\n🕒 ${log.timestamp}`;

        if (log.url) {
            formatted += `\n🌐 ${log.url}`;
        }

        if (detailed) {
            if (log.userAgent) {
                formatted += `\n🔧 ${log.userAgent}`;
            }

            if (log.stackTrace) {
                formatted += `\n📚 Stack Trace:\n\`\`\`\n${log.stackTrace}\n\`\`\``;
            }

            if (log.context) {
                formatted += `\n🔍 Context: ${JSON.stringify(log.context, null, 2)}`;
            }
        }

        return formatted;
    }

    buildErrorContext(errorLogs, allLogs, timeWindow) {
        // Implementation for building error context
        return errorLogs.map(error => ({
            error,
            relatedLogs: this.findRelatedLogs(error, allLogs, timeWindow)
        }));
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
        }).slice(0, 10); // Limit related logs
    }

    identifyErrorPatterns(errorLogs) {
        const patterns = {};

        errorLogs.forEach(error => {
            // Group by error message similarity
            const key = error.message.substring(0, 100); // First 100 chars

            if (!patterns[key]) {
                patterns[key] = {
                    type: 'Similar Message',
                    count: 0,
                    sample: error.message,
                    urls: new Set()
                };
            }

            patterns[key].count++;
            if (error.url) {
                patterns[key].urls.add(error.url);
            }
        });

        // Convert to array and filter significant patterns
        return Object.values(patterns)
            .filter(pattern => pattern.count > 1)
            .map(pattern => ({
                ...pattern,
                urls: Array.from(pattern.urls)
            }))
            .sort((a, b) => b.count - a.count);
    }

    async run() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error('🤖 DevGlass MCP Server started');
    }
}

// Start the server
if (require.main === module) {
    const server = new DevGlassMCPServer();
    server.run().catch(console.error);
}

module.exports = DevGlassMCPServer; 