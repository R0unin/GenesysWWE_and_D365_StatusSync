(function() {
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

    const DOM_CONFIG = {
        phoneStatusSelector: '#wweAgentSwitchStateTooltip .state-name',
        d365StatusSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',
        phoneMenuBtnSelector: '#wweAgentSwitchStateButton',
        d365MenuBtnSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',
        activeCallStates: ['connected', 'established', 'on hold', 'held', 'dialing', 'ringing']
    };

    let settings = structuredClone(DEFAULT_SETTINGS);
    let isSyncingFromRemote = false;
    let lastKnownStatus = '';
    let wasOnCall = false;
    let lastBroadcastTimestamp = 0;

    function getTabRole() {
        const href = window.location.href.toLowerCase();
        const phoneKw = (settings.phoneUrlKeyword || '').trim().toLowerCase();
        const d365Kw = (settings.d365UrlKeyword || '').trim().toLowerCase();
        return {
            isPhoneTab: Boolean(phoneKw && href.includes(phoneKw)),
            isD365Tab: Boolean(d365Kw && href.includes(d365Kw))
        };
    }

    function broadcastState(payload) {
        const data = { ...payload, timestamp: Date.now() };
        lastBroadcastTimestamp = data.timestamp;
        chrome.storage.local.set({ call_center_sync_state: data });
    }

    function sendPhoneStateLog(state, previousState, trigger) {
        if (!settings.logEnabled || !settings.logUrl) return;
        chrome.runtime.sendMessage({
            type: 'LOG_PHONE_STATE',
            url: settings.logUrl,
            payload: {
                state: state,
                previousState: previousState || null,
                trigger: trigger,
                source: 'genesys-wwe',
                timestamp: new Date().toISOString()
            }
        });
    }

    function readStatusFromElement(el, isD365 = false) {
        if (!el) return '';
        if (isD365) {
            const raw = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim();
            if (!raw) return '';
            const d365Keys = Object.keys(settings.d365ToPhone || {});
            const exact = d365Keys.find(k => k.toLowerCase() === raw.toLowerCase());
            if (exact) return exact;
            const partial = d365Keys.find(k => raw.toLowerCase().includes(k.toLowerCase()));
            return partial || raw;
        }
        const text = el.textContent.trim();
        if (text) return text;
        return (el.getAttribute('title') || el.getAttribute('aria-label') || '').trim();
    }

    function hasOngoingGenesysCall() {
        const voiceIcons = document.querySelectorAll(
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-voice, ' +
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-iw-active-circle-phone-conf, ' +
            '.wwe-interaction-bar-label .wwe-sprite-iw-active-circle-phone-conf, ' +
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-iw-active-circle-phone-susp, ' +
            '.wwe-interaction-bar-label .wwe-sprite-iw-active-circle-phone-susp'
        );
        for (const icon of voiceIcons) {
            const label = (icon.getAttribute('title') || icon.getAttribute('aria-label') || '').toLowerCase();
            if (DOM_CONFIG.activeCallStates.some(state => label.includes(`state: ${state}`))) {
                return true;
            }
        }
        return false;
    }

    function changeLocalStatus(menuBtnSelector, targetStatusText, isD365) {
        const menuBtn = document.querySelector(menuBtnSelector);
        if (!menuBtn || !targetStatusText) return;

        const prevStatus = lastKnownStatus;
        lastKnownStatus = targetStatusText === 'Log Off' ? 'Logged Off' : targetStatusText;
        isSyncingFromRemote = true;
        menuBtn.click();

        setTimeout(() => {
            if (isD365) {
                const d365Btn = document.querySelector(`button[data-id="presencestatus-${targetStatusText.toLowerCase()}"]`);
                if (d365Btn) d365Btn.click();
            } else {
                const wweItems = document.querySelectorAll('#wweAgentStateListMenu a.stateChoice');
                for (const el of wweItems) {
                    if (el.classList.contains('disabled')) continue;
                    const labelEl = el.querySelector('.presence-text');
                    const itemText = readStatusFromElement(labelEl) || readStatusFromElement(el);
                    if (itemText === targetStatusText) {
                        el.click();
                        sendPhoneStateLog(lastKnownStatus, prevStatus, 'synced_from_chat');
                        break;
                    }
                }
            }
            setTimeout(() => { isSyncingFromRemote = false; }, 3000);
        }, 400);
    }

    function watchLocalStatus() {
        if (!settings.enabled) return;

        const { isPhoneTab, isD365Tab } = getTabRole();
        if (!isPhoneTab && !isD365Tab) return;

        const selector = isPhoneTab ? DOM_CONFIG.phoneStatusSelector : DOM_CONFIG.d365StatusSelector;
        const statusEl = document.querySelector(selector);
        if (!statusEl) return;

        const currentStatus = readStatusFromElement(statusEl, isD365Tab);

        if (isPhoneTab) {
            const onCallNow = hasOngoingGenesysCall();

            if (onCallNow && !wasOnCall) {
                wasOnCall = true;
                const prevStatus = lastKnownStatus || currentStatus;
                lastKnownStatus = currentStatus;
                const callStateLabel = settings.ongoingCallD365Status || 'In a Call/Remote';
                sendPhoneStateLog(callStateLabel, prevStatus, 'call_started');
                broadcastState({ source: 'PHONE_CALL', status: 'ON_CALL' });
                return;
            }

            if (!onCallNow && wasOnCall) {
                wasOnCall = false;
                const callStateLabel = settings.ongoingCallD365Status || 'In a Call/Remote';
                lastKnownStatus = currentStatus;
                sendPhoneStateLog(currentStatus, callStateLabel, 'call_ended');
                if (Object.prototype.hasOwnProperty.call(settings.phoneToD365, currentStatus)) {
                    broadcastState({ source: 'PHONE', status: currentStatus });
                }
                return;
            }

            if (onCallNow) {
                lastKnownStatus = currentStatus;
                return;
            }
        }

        if (currentStatus && currentStatus !== lastKnownStatus) {
            const prevStatus = lastKnownStatus;
            lastKnownStatus = currentStatus;
            if (!isSyncingFromRemote) {
                const source = isPhoneTab ? 'PHONE' : 'D365';
                const activeMap = isPhoneTab ? settings.phoneToD365 : settings.d365ToPhone;
                if (isPhoneTab) {
                    sendPhoneStateLog(currentStatus, prevStatus, 'phone_state_changed');
                }
                if (Object.prototype.hasOwnProperty.call(activeMap, currentStatus)) {
                    broadcastState({ source: source, status: currentStatus });
                }
            }
        }
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;

        if (changes.sync_settings && changes.sync_settings.newValue) {
            settings = { ...structuredClone(DEFAULT_SETTINGS), ...changes.sync_settings.newValue };
        }

        if (!settings.enabled || !changes.call_center_sync_state) return;

        const newVal = changes.call_center_sync_state.newValue;
        if (!newVal || newVal.timestamp === lastBroadcastTimestamp) return;

        const { isPhoneTab, isD365Tab } = getTabRole();

        if (isD365Tab) {
            if (newVal.source === 'PHONE_CALL' && newVal.status === 'ON_CALL') {
                changeLocalStatus(DOM_CONFIG.d365MenuBtnSelector, settings.ongoingCallD365Status, true);
            } else if (newVal.source === 'PHONE') {
                const targetD365Status = settings.phoneToD365[newVal.status];
                if (targetD365Status) changeLocalStatus(DOM_CONFIG.d365MenuBtnSelector, targetD365Status, true);
            }
        }

        if (isPhoneTab && newVal.source === 'D365') {
            const targetPhoneStatus = settings.d365ToPhone[newVal.status];
            if (targetPhoneStatus) changeLocalStatus(DOM_CONFIG.phoneMenuBtnSelector, targetPhoneStatus, false);
        }
    });

    chrome.storage.local.get(['sync_settings'], (res) => {
        if (res.sync_settings) {
            settings = { ...structuredClone(DEFAULT_SETTINGS), ...res.sync_settings };
        } else {
            chrome.storage.local.set({ sync_settings: settings });
        }
        setInterval(watchLocalStatus, 1000);
    });
})();
