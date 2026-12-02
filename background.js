function applyIconState(enabled) {
    const isEnabled = enabled !== false;
    chrome.action.setBadgeText({ text: '' });
    chrome.action.setIcon({
        path: isEnabled
            ? { 16: 'icon16.png', 48: 'icon48.png', 128: 'icon128.png' }
            : { 16: 'icon16_off.png', 48: 'icon48_off.png', 128: 'icon128_off.png' }
    });
}

function syncIconFromStorage() {
    chrome.storage.local.get(['sync_settings'], (res) => {
        const enabled = res.sync_settings ? res.sync_settings.enabled : true;
        applyIconState(enabled);
    });
}

chrome.runtime.onInstalled.addListener(syncIconFromStorage);
chrome.runtime.onStartup.addListener(syncIconFromStorage);

chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.sync_settings) {
        const enabled = changes.sync_settings.newValue ? changes.sync_settings.newValue.enabled : true;
        applyIconState(enabled);
    }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === 'LOG_PHONE_STATE' && message.url) {
        fetch(message.url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(message.payload)
        })
        .then(() => sendResponse({ ok: true }))
        .catch((err) => {
            console.warn('[StatusSync] Failed to POST phone state log:', err);
            sendResponse({ ok: false, error: String(err) });
        });
        return true;
    }
});
