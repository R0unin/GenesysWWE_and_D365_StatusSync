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
