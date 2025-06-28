// DevGlass Popup JavaScript
document.addEventListener('DOMContentLoaded', async () => {
    await initializePopup();
    setupEventListeners();
    loadRecentLogs();
    startStatusCheck();
});

let config = {
    logServerUrl: 'http://localhost:3001',
    enabled: true,
    captureScreenshots: true,
    logLevels: ['log', 'info', 'warn', 'error', 'debug']
};

async function initializePopup() {
    // Load configuration from storage
    try {
        const result = await chrome.storage.sync.get(['devglassConfig']);
        if (result.devglassConfig) {
            config = { ...config, ...result.devglassConfig };
        }
    } catch (error) {
        console.error('Failed to load config:', error);
    }

    // Update UI with current config
    document.getElementById('enableLogging').checked = config.enabled;
    document.getElementById('enableScreenshots').checked = config.captureScreenshots;
}

function setupEventListeners() {
    // Toggle switches
    document.getElementById('enableLogging').addEventListener('change', async (e) => {
        config.enabled = e.target.checked;
        await saveConfig();
        updateContentScripts();
    });

    document.getElementById('enableScreenshots').addEventListener('change', async (e) => {
        config.captureScreenshots = e.target.checked;
        await saveConfig();
        updateContentScripts();
    });

    // Buttons
    document.getElementById('captureScreenshot').addEventListener('click', captureScreenshot);
    document.getElementById('clearLogs').addEventListener('click', clearLogs);
    document.getElementById('openDashboard').addEventListener('click', openDashboard);
    document.getElementById('openOptions').addEventListener('click', openOptions);
}

async function saveConfig() {
    try {
        await chrome.storage.sync.set({ devglassConfig: config });
    } catch (error) {
        console.error('Failed to save config:', error);
    }
}

async function updateContentScripts() {
    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
                action: 'updateConfig',
                config: config
            });
        }
    } catch (error) {
        console.error('Failed to update content scripts:', error);
    }
}

async function captureScreenshot() {
    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]) {
            chrome.runtime.sendMessage({
                action: 'captureScreenshot',
                logId: `manual-${Date.now()}`,
                url: tabs[0].url
            });

            showToast('📸 Screenshot captured!');
        }
    } catch (error) {
        console.error('Failed to capture screenshot:', error);
        showToast('❌ Screenshot failed');
    }
}

async function clearLogs() {
    try {
        const response = await fetch(`${config.logServerUrl}/logs`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('🗑️ Logs cleared');
            updateStats();
            loadRecentLogs();
        } else {
            throw new Error('Failed to clear logs');
        }
    } catch (error) {
        console.error('Failed to clear logs:', error);
        showToast('❌ Failed to clear logs');
    }
}

function openDashboard() {
    chrome.tabs.create({
        url: `${config.logServerUrl}/logs`
    });
}

function openOptions() {
    chrome.runtime.openOptionsPage();
}

async function checkServerStatus() {
    try {
        const response = await fetch(`${config.logServerUrl}/health`, {
            signal: AbortSignal.timeout(5000)
        });

        if (response.ok) {
            setStatus('connected', 'Connected');
            return true;
        } else {
            setStatus('disconnected', 'Server error');
            return false;
        }
    } catch (error) {
        setStatus('disconnected', 'Disconnected');
        return false;
    }
}

function setStatus(status, text) {
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');

    statusDot.className = status === 'connected' ? 'status-dot' : 'status-dot disconnected';
    statusText.textContent = text;
}

async function loadRecentLogs() {
    try {
        const response = await fetch(`${config.logServerUrl}/logs?limit=5`);
        if (!response.ok) return;

        const data = await response.json();
        displayRecentLogs(data.logs);
    } catch (error) {
        console.error('Failed to load recent logs:', error);
    }
}

function displayRecentLogs(logs) {
    const container = document.getElementById('recentLogs');

    if (!logs || logs.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; opacity: 0.6; font-size: 11px;">No logs captured yet</div>';
        return;
    }

    container.innerHTML = logs.map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        const message = log.message.length > 60 ? log.message.substring(0, 60) + '...' : log.message;

        return `
      <div class="log-entry ${log.level}">
        <div>[${log.level.toUpperCase()}] ${message}</div>
        <div class="log-time">${time}</div>
      </div>
    `;
    }).join('');
}

async function updateStats() {
    try {
        const [logsResponse, errorsResponse] = await Promise.all([
            fetch(`${config.logServerUrl}/logs?limit=1000`),
            fetch(`${config.logServerUrl}/logs?level=error&limit=1000`)
        ]);

        if (logsResponse.ok && errorsResponse.ok) {
            const logsData = await logsResponse.json();
            const errorsData = await errorsResponse.json();

            document.getElementById('logCount').textContent = logsData.total || 0;
            document.getElementById('errorCount').textContent = errorsData.total || 0;

            // Count screenshots (placeholder - would need server endpoint)
            document.getElementById('screenshotCount').textContent = '-';
        }
    } catch (error) {
        console.error('Failed to update stats:', error);
    }
}

function startStatusCheck() {
    checkServerStatus();
    updateStats();

    // Check every 10 seconds
    setInterval(() => {
        checkServerStatus();
        updateStats();
    }, 10000);

    // Reload logs every 30 seconds
    setInterval(loadRecentLogs, 30000);
}

function showToast(message) {
    // Simple toast notification
    const toast = document.createElement('div');
    toast.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0,0,0,0.8);
    color: white;
    padding: 8px 16px;
    border-radius: 20px;
    font-size: 12px;
    z-index: 10000;
    animation: fadeInOut 3s ease-in-out forwards;
  `;

    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 3000);
}

// Add CSS for toast animation
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeInOut {
    0% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
    20%, 80% { opacity: 1; transform: translateX(-50%) translateY(0); }
    100% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
  }
`;
document.head.appendChild(style); 