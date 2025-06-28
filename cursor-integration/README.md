# DevGlass + Cursor Integration 🧠🔍

**AI-powered debugging analysis directly in your editor**

This integration allows you to analyze DevGlass logs, errors, and screenshots using Cursor's AI capabilities for intelligent debugging assistance.

## 🚀 Quick Start

### For React Projects

1. **Make sure DevGlass is running:**
   ```bash
   # In the dev-glass directory
   npm run log-server
   ```

2. **Open your React project in Cursor:**
   ```bash
   cd /path/to/your/react-project
   cursor .
   ```

3. **Run the React analyzer from Cursor terminal:**
   ```bash
   # Option 1: Analyze current directory
   node /path/to/dev-glass/cursor-integration/react-project-analyzer.js
   
   # Option 2: Specify React project path
   node /path/to/dev-glass/cursor-integration/react-project-analyzer.js /Users/bishnubista/Projects/react-project
   ```

4. **Get AI assistance:**
   - Copy the generated report
   - Paste it into Cursor chat
   - Ask AI to analyze the errors and suggest fixes

### 1. Generate Live Debugging Report
```bash
node cursor-integration/generate-report.js
```

### 2. Open the Report in Cursor
The generated file `live-debugging-report.md` contains:
- ✅ **Executive Summary** - Current system health
- 📋 **Recent Logs** - Latest console activity  
- 🚨 **Error Analysis** - Detailed error breakdown
- 📸 **Screenshot Context** - Visual state during errors
- 🤖 **AI Prompts** - Ready-to-use analysis questions

### 3. Ask Cursor AI to Analyze
Use these example prompts in Cursor:

```
Analyze the errors in this DevGlass report and suggest fixes
```

```
What patterns do you see in these debugging logs?
```

```
Review the screenshot context and explain what might be causing these errors
```

## 🔧 Available Commands

### Generate Full Report
```bash
node cursor-integration/generate-report.js
```

### Get Specific Data
```bash
# Get recent logs only
node cursor-integration/devglass-cursor.js logs

# Get error analysis
node cursor-integration/devglass-cursor.js errors

# Get screenshot data
node cursor-integration/devglass-cursor.js screenshots

# Get comprehensive report
node cursor-integration/devglass-cursor.js report
```

## 📊 What You Get

### Live Data Analysis
- **Real-time log capture** from your browser
- **Error context** with stack traces and timing
- **Screenshot correlation** with error events
- **Pattern detection** across multiple errors
- **Performance insights** from log timing

### AI-Ready Format
- **Structured markdown** optimized for AI analysis
- **Pre-written prompts** for common debugging scenarios
- **Contextual grouping** of related errors and logs
- **Visual references** with screenshot links

## 💡 Cursor AI Use Cases

### 1. Error Root Cause Analysis
```markdown
**Prompt:** "Analyze these JavaScript errors and identify the root cause:"

[Error data automatically populated in report]
```

### 2. Performance Debugging
```markdown
**Prompt:** "Review these console logs and identify performance bottlenecks:"

[Log timing data automatically populated]
```

### 3. User Experience Issues
```markdown
**Prompt:** "Based on these screenshots and errors, what user experience issues do you see?"

[Screenshots and context automatically included]
```

### 4. Pattern Recognition
```markdown
**Prompt:** "What patterns do you notice in these recurring errors?"

[Error patterns automatically detected and listed]
```

## 🔄 Workflow Integration

### Option 1: Manual Updates
```bash
# When you notice issues in your app:
node cursor-integration/generate-report.js

# Open the generated report in Cursor
# Ask AI to analyze the debugging data
```

### Option 2: Automated Monitoring
```bash
# Set up a watch script (optional)
watch -n 30 'node cursor-integration/generate-report.js'
```

## 📁 File Structure

```
cursor-integration/
├── devglass-cursor.js          # Core integration library
├── generate-report.js          # Report generator script
├── debugging-report.md         # Static template
├── live-debugging-report.md    # Generated live data
└── README.md                   # This file
```

## 🎯 Example Cursor Prompts

Copy these into Cursor for instant debugging analysis:

### Quick Analysis
```
Analyze this DevGlass debugging report and give me the top 3 issues to fix first.
```

### Deep Dive
```
Looking at these errors and screenshots, walk me through what's happening in the user's browser and why these errors are occurring.
```

### Pattern Detection
```
What patterns do you see in these errors? Are there any common causes or environmental factors I should investigate?
```

### Fix Suggestions
```
Based on this error analysis, provide specific code fixes and prevention strategies.
```

## 🔗 Links

- **Live Logs:** [http://localhost:3001/logs](http://localhost:3001/logs)
- **Error Logs:** [http://localhost:3001/logs?level=error](http://localhost:3001/logs?level=error)
- **Screenshots:** [http://localhost:3001/screenshot/](http://localhost:3001/screenshot/)
- **Health Check:** [http://localhost:3001/health](http://localhost:3001/health)

## 🤖 Advanced Usage

### Custom Analysis Scripts
```javascript
const DevGlassCursor = require('./devglass-cursor.js');

const devglass = new DevGlassCursor();

// Custom analysis
const analysis = await devglass.getErrorAnalysis(120); // 2 hour window
console.log(JSON.stringify(analysis, null, 2));
```

### Integration with Other Tools
The DevGlass Cursor integration outputs standard JSON and Markdown, making it easy to integrate with:
- CI/CD pipelines
- Slack notifications  
- Custom monitoring dashboards
- Automated testing reports

---

**Ready to debug with AI! 🚀**

Run `node cursor-integration/generate-report.js` and open the generated report in Cursor to get started. 

## 📋 What DevGlass Captures

### Automatic Capture (Chrome Extension)
- ✅ **Console logs** from localhost:3000
- ✅ **JavaScript errors** with full stack traces
- ✅ **React errors** and warnings
- ✅ **Webpack/HMR** build information
- ✅ **Screenshots** when errors occur
- ✅ **Performance data** and context

### No Code Changes Required
- ✅ Works with any React project
- ✅ Non-invasive - no files added to your project
- ✅ Browser extension captures everything automatically
- ✅ View logs and screenshots from Cursor

## 🔍 Analysis Features

### React-Specific Analysis
- **Runtime Errors**: JavaScript errors with React stack traces
- **Build Issues**: Webpack compilation problems
- **HMR Status**: Hot Module Replacement health
- **Performance**: Load times and React DevTools messages

### AI-Ready Reports
- **Structured markdown** for easy AI consumption
- **Stack traces** with file and line information
- **Error context** and timestamps
- **Screenshot references** for visual debugging
- **Suggested AI prompts** for specific issues

## 🛠️ Usage Examples

### Basic Analysis
```bash
# From your React project in Cursor
node /path/to/dev-glass/cursor-integration/react-project-analyzer.js

# Output: Detailed report with errors, warnings, and screenshots
```

### Sample AI Interaction
1. Run the analyzer
2. Copy the generated report
3. In Cursor, ask:
   > "I have these React errors in my project. Can you help me understand what's causing them and how to fix them?"

### Screenshot Analysis
When errors occur, DevGlass captures screenshots. You can:
```bash
# View screenshots
open /path/to/dev-glass/screenshots/
```

## 🔧 Setup Requirements

### DevGlass Components
1. **Log Server** (port 3001) - captures and stores logs
2. **Browser Extension** - injects logging into web pages
3. **React Analyzer** - generates Cursor-friendly reports

### React Project Requirements
- Running on `localhost:3000` (standard React dev server)
- Chrome browser with DevGlass extension installed
- No modifications to your React code needed

## 📊 Report Structure

```markdown
# DevGlass Analysis - YourProject

## Summary
- Total Logs: X
- Errors: X
- Warnings: X
- Screenshots: X

## Critical Issues Found
### React/JavaScript Errors
- Full stack traces
- File and line references
- Error context

## Development Environment Status
- HMR status
- Build health
- Performance data

## AI Prompts
- Pre-written prompts for common issues
- Context-aware suggestions
```

## 🤖 AI Integration

### Recommended Prompts

**For Error Analysis:**
> "Based on this DevGlass report, what are the main issues in my React app and how should I prioritize fixing them?"

**For Stack Trace Analysis:**
> "I'm getting these JavaScript errors in my React app. Can you help me trace through the stack traces and identify the root cause?"

**For Performance:**
> "Looking at the HMR and build logs, are there any performance improvements I should make to my React development setup?"

## 📸 Screenshot Integration

DevGlass automatically captures screenshots when:
- JavaScript errors occur
- React errors are thrown
- Console.error is called
- Runtime exceptions happen

Screenshots are saved with timestamps and can be:
- Referenced in reports
- Shared with AI for visual debugging
- Used to correlate errors with UI state

## 🚀 Advanced Usage

### Live Report Generation
```bash
# Generate a live report while developing
cd /path/to/dev-glass
node cursor-integration/generate-report.js
```

### Custom Analysis
```bash
# Analyze specific error patterns
node cursor-integration/react-project-analyzer.js /path/to/react-project
```

## 🔧 Troubleshooting

### No Logs Found
1. Ensure React app is running on localhost:3000
2. Check DevGlass browser extension is active
3. Verify log server is running on port 3001
4. Test with: `curl http://localhost:3001/logs`

### Missing Screenshots
1. Check browser extension permissions
2. Verify screenshot directory exists
3. Ensure errors are actually occurring

### Cursor Integration Issues
1. Make sure you're in the React project directory
2. Use full path to the analyzer script
3. Check that node-fetch is installed in dev-glass 