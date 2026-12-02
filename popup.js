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

function updateToolbarIcon(enabled) {
    chrome.action.setBadgeText({ text: '' });
    chrome.action.setIcon({
        path: enabled
            ? { 16: 'icon16.png', 48: 'icon48.png', 128: 'icon128.png' }
            : { 16: 'icon16_off.png', 48: 'icon48_off.png', 128: 'icon128_off.png' }
    });
}

function createMapRow(container, key = '', value = '', keyPlaceholder = 'From', valPlaceholder = 'To') {
    const row = document.createElement('div');
    row.className = 'map-row';

    const keyInput = document.createElement('input');
    keyInput.type = 'text';
    keyInput.className = 'map-key';
    keyInput.value = key;
    keyInput.placeholder = keyPlaceholder;

    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '→';

    const valInput = document.createElement('input');
    valInput.type = 'text';
    valInput.className = 'map-val';
    valInput.value = value;
    valInput.placeholder = valPlaceholder;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-del';
    delBtn.textContent = '×';
    delBtn.title = 'Remove row';
    delBtn.addEventListener('click', () => row.remove());

    row.append(keyInput, arrow, valInput, delBtn);
    container.appendChild(row);
}

function renderSettings(settings) {
    const enabledToggle = document.getElementById('enabledToggle');
    const toggleLabel = document.getElementById('toggleLabel');
    enabledToggle.checked = Boolean(settings.enabled);
    toggleLabel.textContent = settings.enabled ? 'ON' : 'OFF';
    updateToolbarIcon(Boolean(settings.enabled));

    document.getElementById('phoneUrl').value = settings.phoneUrlKeyword || '';
    document.getElementById('d365Url').value = settings.d365UrlKeyword || '';
    document.getElementById('onCallStatus').value = settings.ongoingCallD365Status || '';

    const logEnabledToggle = document.getElementById('logEnabledToggle');
    const logToggleLabel = document.getElementById('logToggleLabel');
    logEnabledToggle.checked = Boolean(settings.logEnabled);
    logToggleLabel.textContent = settings.logEnabled ? 'ON' : 'OFF';
    document.getElementById('logUrl').value = settings.logUrl || 'http://127.0.0.1:8765';

    const p2dList = document.getElementById('phoneToD365List');
    p2dList.innerHTML = '';
    Object.entries(settings.phoneToD365 || {}).forEach(([k, v]) => {
        createMapRow(p2dList, k, v, 'Phone status', 'Chat status');
    });

    const d2pList = document.getElementById('d365ToPhoneList');
    d2pList.innerHTML = '';
    Object.entries(settings.d365ToPhone || {}).forEach(([k, v]) => {
        createMapRow(d2pList, k, v, 'Chat status', 'Phone status');
    });
}

function readMapFromContainer(containerId) {
    const map = {};
    const rows = document.querySelectorAll(`#${containerId} .map-row`);
    rows.forEach(row => {
        const k = row.querySelector('.map-key').value.trim();
        const v = row.querySelector('.map-val').value.trim();
        if (k && v) map[k] = v;
    });
    return map;
}

function collectCurrentForm() {
    return {
        enabled: document.getElementById('enabledToggle').checked,
        phoneUrlKeyword: document.getElementById('phoneUrl').value.trim(),
        d365UrlKeyword: document.getElementById('d365Url').value.trim(),
        ongoingCallD365Status: document.getElementById('onCallStatus').value.trim(),
        logEnabled: document.getElementById('logEnabledToggle').checked,
        logUrl: document.getElementById('logUrl').value.trim(),
        phoneToD365: readMapFromContainer('phoneToD365List'),
        d365ToPhone: readMapFromContainer('d365ToPhoneList')
    };
}

function showToast(text = 'Saved!') {
    const toast = document.getElementById('toast');
    toast.textContent = text;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 1600);
}

document.addEventListener('DOMContentLoaded', () => {
    chrome.storage.local.get(['sync_settings'], (res) => {
        const current = res.sync_settings
            ? { ...structuredClone(DEFAULT_SETTINGS), ...res.sync_settings }
            : structuredClone(DEFAULT_SETTINGS);
        renderSettings(current);
    });

    document.getElementById('enabledToggle').addEventListener('change', (e) => {
        const enabled = e.target.checked;
        document.getElementById('toggleLabel').textContent = enabled ? 'ON' : 'OFF';
        updateToolbarIcon(enabled);
        const updated = collectCurrentForm();
        chrome.storage.local.set({ sync_settings: updated }, () => showToast(enabled ? 'Sync Enabled' : 'Sync Paused'));
    });

    document.getElementById('logEnabledToggle').addEventListener('change', (e) => {
        const logEnabled = e.target.checked;
        document.getElementById('logToggleLabel').textContent = logEnabled ? 'ON' : 'OFF';
        const updated = collectCurrentForm();
        chrome.storage.local.set({ sync_settings: updated }, () => showToast(logEnabled ? 'State Log Enabled' : 'State Log Disabled'));
    });

    document.getElementById('addPhoneToD365').addEventListener('click', () => {
        const list = document.getElementById('phoneToD365List');
        createMapRow(list, '', '', 'Phone status', 'Chat status');
        list.scrollTop = list.scrollHeight;
    });

    document.getElementById('addD365ToPhone').addEventListener('click', () => {
        const list = document.getElementById('d365ToPhoneList');
        createMapRow(list, '', '', 'Chat status', 'Phone status');
        list.scrollTop = list.scrollHeight;
    });

    document.getElementById('saveBtn').addEventListener('click', () => {
        const updated = collectCurrentForm();
        chrome.storage.local.set({ sync_settings: updated }, () => showToast('Saved!'));
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        const fresh = structuredClone(DEFAULT_SETTINGS);
        chrome.storage.local.set({ sync_settings: fresh }, () => {
            renderSettings(fresh);
            showToast('Reset to defaults');
        });
    });
});
