#!/bin/bash

# DevGlass Quick Start Script
# This script sets up and starts DevGlass for AI-powered debugging

echo "🧠 DevGlass - AI-Powered Debugging Setup"
echo "========================================"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version must be 18 or higher. Current: $(node -v)"
    echo "   Please update Node.js: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Install dependencies if not already installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
else
    echo "✅ Dependencies already installed"
fi

# Create .env file if it doesn't exist
if [ ! -f ".env" ]; then
    echo "⚙️ Creating .env configuration file..."
    cat > .env << EOL
# DevGlass Configuration
LOG_SERVER_PORT=3001
LOG_SERVER_URL=http://localhost:3001
SCREENSHOT_DIR=./log-server/screenshots

# MCP Server Configuration
MCP_SERVER_PORT=3002
MCP_SERVER_URL=http://localhost:3002

# Development settings
NODE_ENV=development
DEBUG=true
CORS_ORIGIN=*
MAX_FILE_SIZE=50mb
MAX_LOGS_IN_MEMORY=1000
SCREENSHOT_QUALITY=90
AUTO_SCREENSHOT_ON_ERROR=true
EOL
    echo "✅ .env file created"
else
    echo "✅ .env file already exists"
fi

# Create screenshots directory
mkdir -p log-server/screenshots
echo "✅ Screenshots directory ready"

# Function to cleanup processes on exit
cleanup() {
    echo ""
    echo "🛑 Shutting down DevGlass..."
    jobs -p | xargs -r kill
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup SIGINT SIGTERM

echo ""
echo "🚀 Starting DevGlass servers..."
echo ""

# Start log server in background
echo "📋 Starting Log Server on port 3001..."
node log-server/log-server.js &
LOG_SERVER_PID=$!

# Wait a moment for log server to start
sleep 2

# Start MCP server in background
echo "🤖 Starting MCP Server on port 3002..."
node mcp-server/mcp-server.js &
MCP_SERVER_PID=$!

# Wait a moment for servers to start
sleep 3

echo ""
echo "✅ DevGlass is now running!"
echo ""
echo "🌐 Services:"
echo "   📋 Log Server:  http://localhost:3001"
echo "   🤖 MCP Server:  http://localhost:3002"
echo "   📊 Health Check: http://localhost:3001/health"
echo ""
echo "🧪 Quick Test:"
echo "   Demo App: file://$(pwd)/examples/demo-app/index.html"
echo "   (Open this file in your browser to test DevGlass)"
echo ""
echo "🔧 Browser Extension:"
echo "   1. Open Chrome/Firefox extensions page"
echo "   2. Enable Developer mode"
echo "   3. Load unpacked extension from: $(pwd)/browser-extension/"
echo ""
echo "🤖 MCP Integration:"
echo "   Add this to your Claude Desktop config:"
echo '   {
     "mcpServers": {
       "devglass": {
         "command": "node",
         "args": ["'$(pwd)'/mcp-server/mcp-server.js"]
       }
     }
   }'
echo ""
echo "💡 Tips:"
echo "   - Open localhost apps in your browser to capture logs"
echo "   - Trigger errors to see screenshot capture in action"
echo "   - Use the browser extension popup to control DevGlass"
echo "   - Ask your AI agent to analyze logs using MCP tools"
echo ""
echo "📖 Documentation: See SETUP.md for detailed instructions"
echo ""
echo "🛑 Press Ctrl+C to stop all services"
echo ""

# Keep script running and wait for user to stop
wait 