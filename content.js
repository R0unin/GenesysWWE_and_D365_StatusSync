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
        activeCallStates: ['connected', 'established', 'on hold', 'held', 'dialing', 'ringing'],
        voiceIconSelectors: [
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-voice',
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-voice-dialing',
            '.wwe-interaction-bar-label .wwe-sprite-voice-dialing',
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-voice-ringing',
            '.wwe-interaction-bar-label .wwe-sprite-voice-ringing',
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-iw-active-circle-phone-conf',
            '.wwe-interaction-bar-label .wwe-sprite-iw-active-circle-phone-conf',
            '.wwe-interaction-bar-label .wwe-media.wwe-sprite-iw-active-circle-phone-susp',
            '.wwe-interaction-bar-label .wwe-sprite-iw-active-circle-phone-susp',
            '.wwe-interaction-toast .wwe-media.wwe-sprite-voice-ringing',
            '.wwe-interaction-toast .wwe-sprite-voice-ringing'
        ].join(', ')
    };

    let settings = structuredClone(DEFAULT_SETTINGS);
    let isSyncingFromRemote = false;
    let lastKnownStatus = '';
    let wasOnCall = false;
    let lastActiveCallDetails = null;
    let postCallWrapDetails = null;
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

    function sendPhoneStateLog(state, previousState, trigger, callDetails = null) {
        if (!settings.logEnabled || !settings.logUrl) return;
        const payload = {
            state: state,
            previousState: previousState || null,
            trigger: trigger,
            source: 'genesys-wwe',
            timestamp: new Date().toISOString()
        };
        if (callDetails) {
            payload.callDetails = callDetails;
        }
        chrome.runtime.sendMessage({
            type: 'LOG_PHONE_STATE',
            url: settings.logUrl,
            payload: payload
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
    function extractDisposition(container) {
        if (!container) return null;

        const selectedInput = container.querySelector('.disposition-selected-input');
        if (selectedInput && selectedInput.value && selectedInput.value.trim()) {
            return selectedInput.value.trim();
        }

        const selectedNode = container.querySelector('.full-disposition-tree [role="treeitem"][aria-selected="true"]');
        if (selectedNode) {
            const text = selectedNode.getAttribute('data-text') || selectedNode.textContent || '';
            if (text.trim()) return text.trim();
        }

        return null;
    }

    function extractCallDetailsFromContainer(container, mediaIcon = null) {
        if (!container) return null;

        const partyEl = container.querySelector('.wwe-party, .wwe-parties');
        const party = partyEl
            ? (partyEl.getAttribute('title') || partyEl.textContent || '').trim()
            : '';

        const timeEl = container.querySelector('.wwe-interaction-bar-label .wwe-time');
        const duration = timeEl ? timeEl.textContent.trim() : '';

        const originEl = container.querySelector('.origin-data-value');
        const origin = originEl
            ? (originEl.getAttribute('title') || originEl.textContent || '').trim()
            : '';

        let callState = '';
        const iconEl = mediaIcon || container.querySelector(DOM_CONFIG.voiceIconSelectors);
        if (iconEl) {
            const rawLabel = (iconEl.getAttribute('title') || iconEl.getAttribute('aria-label') || '').trim();
            const stateMatch = rawLabel.match(/state:\s*([^,]+)/i);
            if (stateMatch) {
                callState = stateMatch[1].trim();
            } else if (iconEl.classList.contains('wwe-sprite-voice-ringing')) {
                callState = 'Ringing';
            } else if (iconEl.classList.contains('wwe-sprite-voice-dialing')) {
                callState = 'Dialing';
            } else {
                callState = rawLabel;
            }
        }

        let direction = 'unknown';
        const originLower = origin.toLowerCase();
        const stateLower = callState.toLowerCase();
        if (originLower.startsWith('internal')) {
            direction = 'internal';
        } else if (
            originLower.startsWith('outbound') ||
            stateLower === 'dialing' ||
            (iconEl && iconEl.classList.contains('wwe-sprite-voice-dialing'))
        ) {
            direction = 'outbound';
        } else if (
            originLower.startsWith('inbound') ||
            stateLower === 'ringing' ||
            (iconEl && iconEl.classList.contains('wwe-sprite-voice-ringing'))
        ) {
            direction = 'inbound';
        }

        const disposition = extractDisposition(container);

        const caseData = {};
        const dataRows = container.querySelectorAll('.wwe-data-content tr');
        dataRows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length >= 2) {
                const key = cells[0].textContent.replace(/:$/, '').trim();
                const val = cells[1].textContent.trim();
                if (key) caseData[key] = val;
            }
        });

        const details = {
            party: party || null,
            direction: direction,
            origin: origin || null,
            callState: callState || null,
            duration: duration || null,
            disposition: disposition || null
        };

        if (Object.keys(caseData).length > 0) {
            details.caseData = caseData;
        }

        return details;
    }

    function getActiveGenesysCall() {
        const voiceIcons = document.querySelectorAll(DOM_CONFIG.voiceIconSelectors);
        for (const icon of voiceIcons) {
            const label = (icon.getAttribute('title') || icon.getAttribute('aria-label') || '').toLowerCase();
            const isRingingOrDialingIcon =
                icon.classList.contains('wwe-sprite-voice-ringing') ||
                icon.classList.contains('wwe-sprite-voice-dialing');

            if (isRingingOrDialingIcon || DOM_CONFIG.activeCallStates.some(state => label.includes(`state: ${state}`))) {
                const container =
                    icon.closest('.wwe-bar-frame') ||
                    icon.closest('.wwe-interaction-toast') ||
                    document.querySelector('.wwe-bar-frame.wwe-bar-active') ||
                    document.querySelector('.wwe-interaction-toast');
                return {
                    active: true,
                    details: extractCallDetailsFromContainer(container, icon)
                };
            }
        }
        return { active: false, details: null };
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
            const callStatus = getActiveGenesysCall();
            const onCallNow = callStatus.active;

            if (onCallNow && !wasOnCall) {
                wasOnCall = true;
                postCallWrapDetails = null;
                lastActiveCallDetails = callStatus.details;
                const prevStatus = lastKnownStatus || currentStatus;
                lastKnownStatus = currentStatus;
                const callStateLabel = settings.ongoingCallD365Status || 'In a Call/Remote';
                sendPhoneStateLog(callStateLabel, prevStatus, 'call_started', callStatus.details);
                broadcastState({ source: 'PHONE_CALL', status: 'ON_CALL' });
                return;
            }

            if (!onCallNow && wasOnCall) {
                wasOnCall = false;
                const callStateLabel = settings.ongoingCallD365Status || 'In a Call/Remote';
                lastKnownStatus = currentStatus;

                const activeFrame = document.querySelector('.wwe-bar-frame.wwe-bar-active') || document.querySelector('.wwe-bar-frame');
                const endedDetails = extractCallDetailsFromContainer(activeFrame) || lastActiveCallDetails;
                if (endedDetails && (!endedDetails.callState || endedDetails.callState === 'Ringing' || endedDetails.callState === 'Connected')) {
                    endedDetails.callState = 'Ended';
                }
                lastActiveCallDetails = null;
                postCallWrapDetails = endedDetails;

                sendPhoneStateLog(currentStatus, callStateLabel, 'call_ended', endedDetails);
                if (Object.prototype.hasOwnProperty.call(settings.phoneToD365, currentStatus)) {
                    broadcastState({ source: 'PHONE', status: currentStatus });
                }
                return;
            }

            if (onCallNow) {
                if (callStatus.details) {
                    lastActiveCallDetails = callStatus.details;
                }
                lastKnownStatus = currentStatus;
                return;
            }

            if (postCallWrapDetails) {
                const wrapFrame = document.querySelector('.wwe-bar-frame.wwe-bar-active') || document.querySelector('.wwe-bar-frame');
                if (wrapFrame) {
                    const updatedWrap = extractCallDetailsFromContainer(wrapFrame);
                    if (updatedWrap) {
                        postCallWrapDetails = {
                            ...postCallWrapDetails,
                            ...updatedWrap,
                            disposition: updatedWrap.disposition || postCallWrapDetails.disposition
                        };
                    }
                }
            }
        }

        if (currentStatus && currentStatus !== lastKnownStatus) {
            const prevStatus = lastKnownStatus;
            lastKnownStatus = currentStatus;
            if (!isSyncingFromRemote) {
                const source = isPhoneTab ? 'PHONE' : 'D365';
                const activeMap = isPhoneTab ? settings.phoneToD365 : settings.d365ToPhone;
                if (isPhoneTab) {
                    const wrapDetails = prevStatus === 'After Call Work' ? postCallWrapDetails : null;
                    if (prevStatus === 'After Call Work') {
                        postCallWrapDetails = null;
                    }
                    sendPhoneStateLog(currentStatus, prevStatus, 'phone_state_changed', wrapDetails);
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
