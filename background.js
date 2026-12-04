'use strict';

function updateToolbarIcon(enabled) {
    const suffix = enabled ? '' : '_off';
    chrome.action.setIcon({
        path: {
            16: `icon16${suffix}.png`,
            48: `icon48${suffix}.png`,
            128: `icon128${suffix}.png`
        }
    });
    chrome.action.setTitle({
        title: enabled
            ? 'Genesys & D365 Status Sync (ON)'
            : 'Genesys & D365 Status Sync (PAUSED)'
    });
}

function syncIconFromStorage() {
    chrome.storage.local.get(['sync_settings'], (res) => {
        const enabled = res.sync_settings ? res.sync_settings.enabled !== false : true;
        updateToolbarIcon(enabled);
    });
}

chrome.runtime.onInstalled.addListener(syncIconFromStorage);
chrome.runtime.onStartup.addListener(syncIconFromStorage);

chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.sync_settings && changes.sync_settings.newValue) {
        updateToolbarIcon(changes.sync_settings.newValue.enabled !== false);
    }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== 'LOG_PHONE_STATE') return false;

    const targetUrl = (message.url || '').trim();
    if (!targetUrl) {
        sendResponse({ ok: false, error: 'Missing log URL' });
        return false;
    }

    fetch(targetUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(message.payload)
    })
        .then((res) => sendResponse({ ok: res.ok, status: res.status }))
        .catch((err) => sendResponse({ ok: false, error: err.message }));

    return true;
});
