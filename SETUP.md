# DevGlass Setup Guide 🚀

This guide will help you get DevGlass up and running for AI-powered debugging.

## 📋 Prerequisites

- Node.js 18+ installed
- A modern web browser (Chrome/Firefox)
- Your AI agent setup (Claude Desktop with MCP support recommended)

## 🛠️ Installation Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
# DevGlass Configuration
LOG_SERVER_PORT=3001
LOG_SERVER_URL=http://localhost:3001
SCREENSHOT_DIR=./log-server/screenshots

# MCP Server Configuration
MCP_SERVER_PORT=3002
MCP_SERVER_URL=http://localhost:3002

# Optional: AI/Anthropic Configuration
# ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Development settings
NODE_ENV=development
DEBUG=true
CORS_ORIGIN=*
MAX_FILE_SIZE=50mb
MAX_LOGS_IN_MEMORY=1000
SCREENSHOT_QUALITY=90
AUTO_SCREENSHOT_ON_ERROR=true
```

### 3. Start the DevGlass Servers

#### Option A: Start All Services
```bash
npm run dev
```

#### Option B: Start Services Individually
```bash
# Terminal 1: Log Server
npm run start:server

# Terminal 2: MCP Server
npm run start:mcp
```

### 4. Install Browser Extension

1. Open Chrome/Firefox
2. Go to Extensions page (`chrome://extensions/` or `about:addons`)
3. Enable "Developer mode"
4. Click "Load unpacked" and select the `browser-extension/` folder
5. The DevGlass extension should now be installed

### 5. Test the Setup

1. Open the demo app: `http://localhost:8080/examples/demo-app/index.html`
2. Click various buttons to generate logs and errors
3. Check that logs appear in the DevGlass extension popup
4. Verify screenshots are captured on errors

## 🔧 Configuration

### Log Server Configuration

The log server accepts these environment variables:

- `LOG_SERVER_PORT`: Port for the log server (default: 3001)
- `SCREENSHOT_DIR`: Directory to store screenshots (default: ./screenshots)
- `MAX_LOGS_IN_MEMORY`: Maximum logs to keep in memory (default: 1000)
- `CORS_ORIGIN`: CORS origin setting (default: *)

### MCP Server Configuration

For AI integration:

- `MCP_SERVER_PORT`: Port for MCP server (default: 3002)
- `ANTHROPIC_API_KEY`: Your Anthropic API key (optional)

### Browser Extension Configuration

The extension can be configured through:
1. Extension popup (click the 🧠 icon)
2. Extension options page
3. Right-click context menu on localhost pages

## 🧪 Testing DevGlass

### 1. Using the Demo App

Navigate to `examples/demo-app/index.html` and try:

- **Console Logging**: Test different log levels
- **Error Simulation**: Trigger various error types
- **Screenshot Capture**: Manual and automatic screenshots
- **Performance Tracking**: Timer and performance monitoring
- **Custom Context**: Add metadata to logs

### 2. Using the Client SDK

Include the SDK in your project:

```html
<script src="path/to/devglass.js"></script>
<script>
  const devGlass = new DevGlass({
    serverUrl: 'http://localhost:3001',
    enabled: true,
    autoCapture: true,
    captureScreenshots: true
  });

  // Manual logging
  devGlass.log('User clicked button', { userId: 123, action: 'click' });
  devGlass.error('Payment failed', { errorCode: 'PAYMENT_001' });

  // Performance tracking
  devGlass.startTimer('checkout');
  // ... do something
  devGlass.endTimer('checkout');

  // Custom events
  devGlass.track('conversion', { value: 99.99, product: 'premium' });
</script>
```

### 3. Using the Browser Extension

The extension automatically captures:
- All console.log/info/warn/error/debug messages
- Unhandled JavaScript errors
- Promise rejections
- Screenshots when errors occur (optional)

## 🤖 AI Integration with MCP

### Claude Desktop Integration

1. Install Claude Desktop
2. Configure MCP in your Claude Desktop config:

```json
{
  "mcpServers": {
    "devglass": {
      "command": "node",
      "args": ["path/to/devglass/mcp-server/mcp-server.js"]
    }
  }
}
```

3. Restart Claude Desktop
4. Use DevGlass tools in your conversation:
   - `get_recent_logs`: Get recent console logs
   - `get_error_context`: Analyze errors with context
   - `analyze_error_pattern`: Find error patterns
   - `get_screenshot`: View error screenshots

### Example AI Debugging Session

```
You: I'm having issues with my React app, can you help debug?

Claude: I'll help you debug! Let me check your recent logs first.

[Uses get_recent_logs tool]

I can see several errors in your logs. Let me get more context around these errors.

[Uses get_error_context tool]

Based on the logs and screenshots, it looks like you have:
1. A null reference error in your user component
2. Network timeout issues with your API calls
3. State management problems causing re-renders

Here's how to fix each issue...
```

## 📊 API Endpoints

### Log Server (`http://localhost:3001`)

- `GET /health` - Health check
- `POST /logs` - Submit a log entry
- `GET /logs` - Retrieve logs (supports pagination and filtering)
- `GET /logs/:id` - Get specific log entry
- `DELETE /logs` - Clear all logs
- `POST /screenshot` - Upload a screenshot
- `GET /screenshot/:filename` - Retrieve a screenshot

### MCP Server (`http://localhost:3002`)

MCP tools available for AI agents:
- `get_recent_logs`
- `get_log_details`
- `get_error_context`
- `analyze_error_pattern`
- `get_screenshot`
- `clear_logs`

## 🚨 Troubleshooting

### Common Issues

#### 1. "DevGlass Status: Disconnected"
- Check if log server is running on port 3001
- Verify no firewall blocking localhost connections
- Check browser console for CORS errors

#### 2. Screenshots Not Capturing
- Ensure browser extension has necessary permissions
- Check if the active tab is a localhost URL
- Verify screenshot directory exists and is writable

#### 3. Extension Not Loading
- Check if manifest.json is valid
- Ensure all extension files are present
- Try reloading the extension in browser settings

#### 4. MCP Server Connection Issues
- Verify Node.js version is 18+
- Check MCP server logs for errors
- Ensure proper configuration in Claude Desktop

### Debug Mode

Enable debug mode by setting `DEBUG=true` in your `.env` file. This will:
- Show detailed console logs
- Display network requests
- Show timing information
- Include stack traces

## 🔒 Security Considerations

### Local Development
- DevGlass is designed for localhost development only
- Screenshots and logs are stored locally
- No data is sent to external services (except optionally to your AI agent)

### Production Use
- **DO NOT** deploy DevGlass to production
- Remove DevGlass code before deploying
- Consider implementing similar logging with proper security controls

## 📈 Performance Tips

### Optimize Log Volume
```javascript
// Use log levels appropriately
devGlass.debug('Detailed debug info'); // Only in development
devGlass.info('User action performed'); // Important events
devGlass.warn('Deprecated API used'); // Warnings
devGlass.error('Payment failed'); // Critical errors

// Use context effectively
devGlass.error('API Error', {
  endpoint: '/api/users',
  status: 500,
  userId: user.id,
  timestamp: Date.now()
});
```

### Manage Screenshots
- Disable automatic screenshots for non-critical errors
- Manually capture screenshots only when needed
- Clean up old screenshots periodically

## 🎯 Best Practices

### 1. Structured Logging
```javascript
devGlass.log('User action', {
  action: 'button_click',
  component: 'checkout',
  userId: user.id,
  metadata: {
    experimentGroup: 'A',
    feature: 'new_checkout'
  }
});
```

### 2. Error Context
```javascript
try {
  await processPayment(paymentData);
} catch (error) {
  devGlass.error('Payment processing failed', {
    error: error.message,
    paymentMethod: paymentData.method,
    amount: paymentData.amount,
    userId: user.id,
    stack: error.stack
  });
}
```

### 3. Performance Monitoring
```javascript
devGlass.startTimer('api_call');
const result = await fetch('/api/data');
const duration = devGlass.endTimer('api_call', {
  endpoint: '/api/data',
  status: result.status,
  cached: result.headers.get('x-cache') === 'HIT'
});
```

## 🎉 You're Ready!

DevGlass is now set up and ready to help you debug with AI assistance. Open your localhost application, trigger some logs and errors, then ask your AI agent to help analyze them!

For questions or issues, check the troubleshooting section above or create an issue in the repository. 