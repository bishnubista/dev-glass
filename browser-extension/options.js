// DevGlass Options Page JavaScript
document.addEventListener('DOMContentLoaded', async () => {
    await loadSettings();
    setupEventListeners();
});

const defaultConfig = {
    logServerUrl: 'http://localhost:3001',
    enabled: true,
    captureScreenshots: true,
    autoCapture: true,
    logLevels: ['log', 'info', 'warn', 'error', 'debug']
};

async function loadSettings() {
    try {
        const result = await chrome.storage.sync.get(['devglassConfig']);
        const config = result.devglassConfig || defaultConfig;

        // Load server settings
        document.getElementById('logServerUrl').value = config.logServerUrl || defaultConfig.logServerUrl;

        // Load capture settings
        document.getElementById('enableLogging').checked = config.enabled !== false;
        document.getElementById('enableScreenshots').checked = config.captureScreenshots !== false;
        document.getElementById('enableAutoCapture').checked = config.autoCapture !== false;

        // Load log level settings
        const logLevels = config.logLevels || defaultConfig.logLevels;
        document.getElementById('captureLog').checked = logLevels.includes('log');
        document.getElementById('captureInfo').checked = logLevels.includes('info');
        document.getElementById('captureWarn').checked = logLevels.includes('warn');
        document.getElementById('captureError').checked = logLevels.includes('error');
        document.getElementById('captureDebug').checked = logLevels.includes('debug');

    } catch (error) {
        console.error('Failed to load settings:', error);
        showStatus('Failed to load settings', 'error');
    }
}

function setupEventListeners() {
    document.getElementById('saveSettings').addEventListener('click', saveSettings);
    document.getElementById('resetSettings').addEventListener('click', resetSettings);
    document.getElementById('testConnection').addEventListener('click', testConnection);
}

async function saveSettings() {
    try {
        // Gather log levels
        const logLevels = [];
        if (document.getElementById('captureLog').checked) logLevels.push('log');
        if (document.getElementById('captureInfo').checked) logLevels.push('info');
        if (document.getElementById('captureWarn').checked) logLevels.push('warn');
        if (document.getElementById('captureError').checked) logLevels.push('error');
        if (document.getElementById('captureDebug').checked) logLevels.push('debug');

        const config = {
            logServerUrl: document.getElementById('logServerUrl').value,
            enabled: document.getElementById('enableLogging').checked,
            captureScreenshots: document.getElementById('enableScreenshots').checked,
            autoCapture: document.getElementById('enableAutoCapture').checked,
            logLevels: logLevels
        };

        await chrome.storage.sync.set({ devglassConfig: config });

        // Notify all content scripts about the config update
        const tabs = await chrome.tabs.query({});
        tabs.forEach(tab => {
            if (tab.url.includes('localhost') || tab.url.includes('127.0.0.1')) {
                chrome.tabs.sendMessage(tab.id, {
                    action: 'updateConfig',
                    config: config
                }).catch(() => {
                    // Ignore errors for tabs without content script
                });
            }
        });

        showStatus('Settings saved successfully!', 'success');
    } catch (error) {
        console.error('Failed to save settings:', error);
        showStatus('Failed to save settings', 'error');
    }
}

async function resetSettings() {
    try {
        await chrome.storage.sync.set({ devglassConfig: defaultConfig });
        await loadSettings();
        showStatus('Settings reset to defaults', 'success');
    } catch (error) {
        console.error('Failed to reset settings:', error);
        showStatus('Failed to reset settings', 'error');
    }
}

async function testConnection() {
    const serverUrl = document.getElementById('logServerUrl').value;

    try {
        showStatus('Testing connection...', 'info');

        const response = await fetch(`${serverUrl}/health`, {
            signal: AbortSignal.timeout(5000)
        });

        if (response.ok) {
            const data = await response.json();
            showStatus(`✅ Connection successful! Server status: ${data.status}`, 'success');
        } else {
            showStatus(`❌ Server returned error: ${response.status} ${response.statusText}`, 'error');
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            showStatus('❌ Connection timeout - check if DevGlass server is running', 'error');
        } else {
            showStatus(`❌ Connection failed: ${error.message}`, 'error');
        }
    }
}

function showStatus(message, type) {
    const statusEl = document.getElementById('status');
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;
    statusEl.style.display = 'block';

    // Hide status after 5 seconds for success messages
    if (type === 'success') {
        setTimeout(() => {
            statusEl.style.display = 'none';
        }, 5000);
    }
} 