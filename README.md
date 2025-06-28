# DevGlass 🧠🔍

**AI-powered debugging for frontend developers.**  
Capture console logs and screenshots from your local browser, send them to your AI agent (like Anthropic's Claude via MCP), and get instant feedback on bugs — with full runtime context.

---

## 🚀 Features

- 📋 Real-time capture of `console.log`, `console.error`, etc.
- 🖼️ Screenshot of the visible browser tab when an error occurs
- 📦 Local log + screenshot server (no cloud)
- 🤖 MCP-compatible agent runner to debug with AI
- 🧑‍💻 Works with any tech stack running on `localhost`

---

## 📦 Installation

1. Clone this repo
2. Quick setup (recommended):
   ```bash
   chmod +x start.sh
   ./start.sh
   ```
3. Or manual setup:
   ```bash
   npm install
   npm run dev
   ```
4. Install the browser extension (Chrome/Firefox)
5. Configure your MCP client to use DevGlass

---

## 🏗️ Architecture

```
devglass/
├── log-server/           # Local server for capturing logs & screenshots
├── browser-extension/    # Browser extension for log capture
├── mcp-server/          # MCP server for AI integration
├── client-sdk/          # JavaScript SDK for manual integration
└── examples/            # Example implementations
```

---

## 🚀 Quick Start

1. **Start the log server:**
   ```bash
   npm run start:server
   ```

2. **Install browser extension:**
   - Load `browser-extension/` as unpacked extension
   - Or install from Chrome Web Store (coming soon)

3. **Configure MCP:**
   ```bash
   npm run start:mcp
   ```

4. **Start debugging:**
   - Open your localhost app
   - Trigger bugs/errors
   - Get AI-powered insights instantly!

---

## 🔧 Configuration

### Environment Variables

```bash
# Log Server
LOG_SERVER_PORT=3001
SCREENSHOT_DIR=./screenshots

# MCP Server
MCP_SERVER_PORT=3002
ANTHROPIC_API_KEY=your_key_here
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

## 📄 License

MIT License - see LICENSE file for details. 