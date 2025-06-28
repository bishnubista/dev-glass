// DevGlass Background Service Worker
// Global error handler for unhandled errors
self.addEventListener('error', (event) => {
    console.error('DevGlass: Unhandled error in service worker:', event.error);
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    try {
        if (request.action === 'captureScreenshot') {
            handleScreenshotCapture(request, sender.tab);
        }
    } catch (error) {
        console.error('DevGlass: Error handling message:', error);
    }
});

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
    console.log('DevGlass extension installed:', details);

    // Set default configuration
    chrome.storage.sync.set({
        devglassConfig: {
            logServerUrl: 'http://localhost:3001',
            enabled: true,
            captureScreenshots: true,
            logLevels: ['log', 'info', 'warn', 'error', 'debug']
        }
    });

    // Create context menu
    try {
        if (chrome.contextMenus && chrome.contextMenus.create) {
            chrome.contextMenus.create({
                id: 'devglass-capture',
                title: 'Capture Screenshot for DevGlass',
                contexts: ['page'],
                documentUrlPatterns: ['http://localhost/*', 'https://localhost/*', 'http://127.0.0.1/*', 'https://127.0.0.1/*']
            });
        }
    } catch (error) {
        console.warn('DevGlass: Context menu creation failed:', error);
    }
});

async function handleScreenshotCapture(request, tab) {
    try {
        if (!tab || !tab.id) {
            console.warn('DevGlass: No valid tab for screenshot capture');
            return;
        }

        // Capture screenshot of the active tab
        const screenshotDataUrl = await chrome.tabs.captureVisibleTab(
            tab.windowId,
            { format: 'png', quality: 90 }
        );

        // Convert data URL to blob
        const response = await fetch(screenshotDataUrl);
        const blob = await response.blob();

        // Send screenshot to server
        await uploadScreenshot(blob, request.logId, request.url);

        console.log('DevGlass: Screenshot captured and uploaded successfully');
    } catch (error) {
        console.error('DevGlass: Failed to capture screenshot:', error);
    }
}

async function uploadScreenshot(blob, logId, url) {
    try {
        // Get server URL from storage
        const configResult = await chrome.storage.sync.get(['devglassConfig']);
        const config = configResult.devglassConfig || { logServerUrl: 'http://localhost:3001' };

        // Create FormData for upload
        const formData = new FormData();
        formData.append('screenshot', blob, `screenshot-${logId}.png`);
        formData.append('logId', logId);
        formData.append('url', url);
        formData.append('timestamp', new Date().toISOString());

        // Upload to server
        const response = await fetch(`${config.logServerUrl}/screenshot`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
        }

        const uploadResult = await response.json();
        console.log('DevGlass: Screenshot uploaded:', uploadResult);

        return uploadResult;
    } catch (error) {
        console.error('DevGlass: Failed to upload screenshot:', error);
        throw error;
    }
}

// Handle tab updates to inject content script if needed
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
        // Check if it's a localhost URL
        const isLocalhost = tab.url.includes('localhost') || tab.url.includes('127.0.0.1');

        try {
            if (isLocalhost) {
                // Update badge to show DevGlass is active
                if (chrome.action && chrome.action.setBadge) {
                    chrome.action.setBadge({
                        tabId: tabId,
                        text: 'ON'
                    });

                    chrome.action.setBadgeBackgroundColor({
                        tabId: tabId,
                        color: '#667eea'
                    });
                }
            } else {
                // Clear badge for non-localhost tabs
                if (chrome.action && chrome.action.setBadge) {
                    chrome.action.setBadge({
                        tabId: tabId,
                        text: ''
                    });
                }
            }
        } catch (error) {
            console.warn('DevGlass: Badge update failed:', error);
        }
    }
});

// Context menu click handler
if (chrome.contextMenus && chrome.contextMenus.onClicked) {
    chrome.contextMenus.onClicked.addListener((info, tab) => {
        if (info.menuItemId === 'devglass-capture') {
            handleScreenshotCapture({
                logId: `manual-${Date.now()}`,
                url: tab.url
            }, tab);
        }
    });
}

// Service worker will automatically stay alive when needed in Manifest V3 