#!/usr/bin/env node

/**
 * DevGlass Diagnostics Generator
 * Manually generate agent-diagnostics.md for a React project
 * 
 * Usage:
 * node cursor-integration/generate-diagnostics.js [project-path]
 */

const fs = require('fs');
const path = require('path');

const DEVGLASS_SERVER = 'http://localhost:3001';

async function generateDiagnostics(projectPath = null) {
    const currentPath = projectPath || process.cwd();
    const packageJsonPath = path.join(currentPath, 'package.json');

    // Get project name from package.json
    let projectName = path.basename(currentPath);
    if (fs.existsSync(packageJsonPath)) {
        try {
            const packageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
            projectName = packageData.name || projectName;
        } catch (error) {
            console.log('Could not read package.json, using directory name');
        }
    }

    console.log(`🔍 Generating diagnostics for: ${projectName}`);
    console.log(`📍 Path: ${currentPath}`);

    try {
        // Fetch recent error logs
        const fetch = (await import('node-fetch')).default;
        const logsResponse = await fetch(`${DEVGLASS_SERVER}/logs?limit=50&project=${encodeURIComponent(projectName)}`);
        const logsData = await logsResponse.json();

        const recentErrorLogs = logsData.logs
            .filter(log => log.level === 'error')
            .slice(0, 5); // Last 5 errors

        // Fetch screenshots
        const screenshotsResponse = await fetch(`${DEVGLASS_SERVER}/screenshots/${encodeURIComponent(projectName)}`);
        const screenshotsData = await screenshotsResponse.json();
        const projectScreenshots = (screenshotsData.screenshots || []).slice(0, 5);

        console.log(`📊 Found ${recentErrorLogs.length} errors and ${projectScreenshots.length} screenshots`);

        // Generate diagnostics content
        const diagnosticsContent = `# 🔍 DevGlass Agent Diagnostics

> **Auto-generated diagnostic report for Cursor AI**  
> Last updated: ${new Date().toLocaleString()}  
> Project: ${projectName}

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
- **Path:** \`/Users/bishnubista/Projects/dev-glass/screenshots/${projectName}/${screenshot.filename}\`
- **View:** \`open /Users/bishnubista/Projects/dev-glass/screenshots/${projectName}/${screenshot.filename}\`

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

- **Log Server:** ${DEVGLASS_SERVER}
- **Screenshots:** ${DEVGLASS_SERVER}/screenshots/${projectName}
- **Project Monitoring:** ✅ Active
- **Last Error:** ${recentErrorLogs.length > 0 ? new Date(recentErrorLogs[0].timestamp).toLocaleString() : 'None'}

---
*This file is automatically updated by DevGlass when errors occur.*  
*It provides context for Cursor AI to help with debugging.*

## 🔧 Quick Actions

### View Screenshots Folder:
\`\`\`bash
open /Users/bishnubista/Projects/dev-glass/screenshots/${projectName}/
\`\`\`

### Get Detailed Analysis:
\`\`\`bash
node /Users/bishnubista/Projects/dev-glass/cursor-integration/react-project-analyzer.js "${currentPath}"
\`\`\`

### Check Live Status:
\`\`\`bash
node /Users/bishnubista/Projects/dev-glass/cursor-integration/check-notifications.js "${currentPath}"
\`\`\`
`;

        // Write diagnostics file to project root
        const diagnosticsPath = path.join(currentPath, 'agent-diagnostics.md');
        fs.writeFileSync(diagnosticsPath, diagnosticsContent);

        console.log(`✅ Generated: ${diagnosticsPath}`);
        console.log(`📋 Contains ${recentErrorLogs.length} errors and ${projectScreenshots.length} screenshots`);

        // Show a preview of what was generated
        if (recentErrorLogs.length > 0) {
            console.log(`\n🚨 Recent errors included:`);
            recentErrorLogs.slice(0, 2).forEach((error, index) => {
                console.log(`${index + 1}. ${error.message} (${new Date(error.timestamp).toLocaleString()})`);
            });
        }

        if (projectScreenshots.length > 0) {
            console.log(`\n📸 Screenshots included:`);
            projectScreenshots.slice(0, 2).forEach((screenshot, index) => {
                console.log(`${index + 1}. ${screenshot.filename} (${new Date(screenshot.timestamp).toLocaleString()})`);
            });
        }

        console.log(`\n💡 Open the project in Cursor and the AI will automatically see agent-diagnostics.md in context!`);

    } catch (error) {
        console.error('❌ Failed to generate diagnostics:', error.message);
        console.error('Make sure DevGlass log server is running: npm run log-server');
    }
}

// CLI usage
const projectPath = process.argv[2];
generateDiagnostics(projectPath); 