'use strict';

const DEFAULT_SETTINGS = {
    enabled: true,
    phoneUrlKeyword: '10.62.169.187:8080',
    d365UrlKeyword: 'dynamics.com',
    ongoingCallD365Status: 'In a Call/Remote',
    logEnabled: false,
    logUrl: 'http://127.0.0.1:8765',
    phoneToD365: {
        'Ready':                      'Available',
        'Not Ready':                  'Break',
        'Not Ready - Admin':          'Admin',
        'Not Ready - Break':          'Break',
        'Not Ready - Coaching':       'Meeting',
        'Not Ready - Chat':           'Busy',
        'Not Ready - C-SAT':          'Break',
        'Not Ready - Email':          'Admin',
        'Not Ready - Lunch':          'Break',
        'Not Ready - Meeting':        'Meeting',
        'Not Ready - Outbound':       'In a Call/Remote',
        'Not Ready - Rest Room':      'Break',
        'Not Ready - System Problem': 'Break',
        'Not Ready - Training':       'Meeting',
        'Not Ready - NBHAdmin':       'Break',
        'After Call Work':            'Do not disturb',
        'Do Not Disturb':             'Do not disturb',
        'Logged Off':                 'Offline',
        'Log Off':                    'Offline'
    },
    d365ToPhone: {
        'Available':        'Ready',
        'Break':            'Not Ready - Break',
        'Busy':             'Not Ready - Chat',
        'Do not disturb':   'Do Not Disturb',
        'Meeting':          'Not Ready - Meeting',
        'Admin':            'Not Ready - Admin',
        'In a Call/Remote': 'Not Ready - Outbound',
        'Offline':          'Log Off'
    }
};

function createMapRow(sourceVal = '', targetVal = '', sourcePlaceholder = 'Source', targetPlaceholder = 'Target') {
    const row = document.createElement('div');
    row.className = 'map-row';

    const srcInput = document.createElement('input');
    srcInput.type = 'text';
    srcInput.className = 'map-src';
    srcInput.value = sourceVal;
    srcInput.placeholder = sourcePlaceholder;

    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '\u2192';

    const tgtInput = document.createElement('input');
    tgtInput.type = 'text';
    tgtInput.className = 'map-tgt';
    tgtInput.value = targetVal;
    tgtInput.placeholder = targetPlaceholder;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-del';
    delBtn.textContent = '\u00d7';
    delBtn.title = 'Remove mapping';
    delBtn.addEventListener('click', () => row.remove());

    row.append(srcInput, arrow, tgtInput, delBtn);
    return row;
}

function renderMappings(containerId, mappingObj, srcPh, tgtPh) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    Object.entries(mappingObj || {}).forEach(([src, tgt]) => {
        container.appendChild(createMapRow(src, tgt, srcPh, tgtPh));
    });
}

function readMappings(containerId) {
    const result = {};
    document.querySelectorAll(`#${containerId} .map-row`).forEach(row => {
        const src = row.querySelector('.map-src').value.trim();
        const tgt = row.querySelector('.map-tgt').value.trim();
        if (src && tgt) result[src] = tgt;
    });
    return result;
}
function populateUI(settings) {
    const enabledEl = document.getElementById('syncEnabled');
    enabledEl.checked = settings.enabled !== false;
    document.getElementById('statusText').textContent = enabledEl.checked ? 'Sync ON' : 'Sync PAUSED';

    document.getElementById('phoneUrl').value = settings.phoneUrlKeyword || '';
    document.getElementById('d365Url').value = settings.d365UrlKeyword || '';
    document.getElementById('ongoingCallStatus').value = settings.ongoingCallD365Status || '';
    document.getElementById('logEnabled').checked = Boolean(settings.logEnabled);
    document.getElementById('logUrl').value = settings.logUrl || 'http://127.0.0.1:8765';

    renderMappings('phoneToD365List', settings.phoneToD365, 'Genesys Status', 'D365 Status');
    renderMappings('d365ToPhoneList', settings.d365ToPhone, 'D365 Status', 'Genesys Status');
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 1800);
}

document.getElementById('syncEnabled').addEventListener('change', (e) => {
    document.getElementById('statusText').textContent = e.target.checked ? 'Sync ON' : 'Sync PAUSED';
});

document.getElementById('addPhoneRow').addEventListener('click', () => {
    const list = document.getElementById('phoneToD365List');
    list.appendChild(createMapRow('', '', 'Genesys Status', 'D365 Status'));
    list.scrollTop = list.scrollHeight;
});

document.getElementById('addD365Row').addEventListener('click', () => {
    const list = document.getElementById('d365ToPhoneList');
    list.appendChild(createMapRow('', '', 'D365 Status', 'Genesys Status'));
    list.scrollTop = list.scrollHeight;
});

document.getElementById('saveBtn').addEventListener('click', () => {
    const updatedSettings = {
        enabled: document.getElementById('syncEnabled').checked,
        phoneUrlKeyword: document.getElementById('phoneUrl').value.trim(),
        d365UrlKeyword: document.getElementById('d365Url').value.trim(),
        ongoingCallD365Status: document.getElementById('ongoingCallStatus').value.trim(),
        logEnabled: document.getElementById('logEnabled').checked,
        logUrl: document.getElementById('logUrl').value.trim() || 'http://127.0.0.1:8765',
        phoneToD365: readMappings('phoneToD365List'),
        d365ToPhone: readMappings('d365ToPhoneList')
    };

    chrome.storage.local.set({ sync_settings: updatedSettings }, () => {
        showToast('Saved!');
    });
});

document.getElementById('resetBtn').addEventListener('click', () => {
    const defaults = structuredClone(DEFAULT_SETTINGS);
    chrome.storage.local.set({ sync_settings: defaults }, () => {
        populateUI(defaults);
        showToast('Defaults restored!');
    });
});

chrome.storage.local.get(['sync_settings'], (res) => {
    const current = res.sync_settings
        ? { ...structuredClone(DEFAULT_SETTINGS), ...res.sync_settings }
        : structuredClone(DEFAULT_SETTINGS);
    populateUI(current);
});
