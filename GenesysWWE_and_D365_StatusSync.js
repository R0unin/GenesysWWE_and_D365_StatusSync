// ==UserScript==
// @name         Genesys WWE & Dynamics 365 Auto Status Sync
// @namespace    http://tampermonkey.net
// @version      2.3
// @description  Automatically syncs presence statuses and live ongoing calls between Genesys WWE (Phone) and Dynamics 365 Omnichannel across browser tabs
// @match        https://*://*
// @match        https://*.dynamics.com/*
// @match        http://10.62.169.187:8080/*
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// ==/UserScript==

(function() {
    'use strict';

    const STATUS_MAP = {
        ongoingCallD365Status: 'In a Call/Remote',

        phoneToD365: {
            'Ready':                      'Available',
            'After Call Work':            'Do not disturb',
            'Do Not Disturb':             'Do not disturb',
            'Not Ready - Admin':          'Admin',
            'Not Ready - Email':          'Admin',
            'Not Ready':                  'Break',
            'Not Ready - Break':          'Break',
            'Not Ready - Lunch':          'Break',
            'Not Ready - Rest Room':      'Break',
            'Not Ready - C-SAT':          'Break',
            'Not Ready - System Problem': 'Break',
            'Not Ready - NBHAdmin':       'Break',
            'Not Ready - Meeting':        'Meeting',
            'Not Ready - Coaching':       'Meeting',
            'Not Ready - Training':       'Meeting',
            'Not Ready - Outbound':       'In a Call/Remote',
            'Logged Off':                 'Offline',
            'Log Off':                    'Offline'
        },

        d365ToPhone: {
            'Available':        'Ready',
            'Busy':             'Not Ready - Chat',
            'In a Call/Remote': 'Not Ready - Chat',
            'Break':            'Not Ready - Break',
            'Meeting':          'Not Ready - Meeting',
            'Admin':            'Not Ready - Admin',
            'Do not disturb':   'Do Not Disturb',
            'Offline':          'Log Off'
        }
    };

    const CONFIG = {
        phoneUrlKeyword: '10.62.169.187:8080',
        d365UrlKeyword: 'dynamics.com',
        phoneStatusSelector: '#wweAgentSwitchStateTooltip .state-name',
        d365StatusSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',
        phoneMenuBtnSelector: '#wweAgentSwitchStateButton',
        d365MenuBtnSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',
        activeCallKeywords: ['Connected', 'On Hold', 'Dialing', 'Ringing']
    };

    const isPhoneTab = window.location.href.includes(CONFIG.phoneUrlKeyword);
    const isD365Tab = window.location.href.includes(CONFIG.d365UrlKeyword);

    let isSyncingFromRemote = false;
    let lastKnownStatus = '';
    let wasOnCall = false;

    function readStatusFromElement(el, isD365 = false) {
        if (!el) return '';
        if (isD365) {
            const raw = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim();
            if (!raw) return '';
            const d365Keys = Object.keys(STATUS_MAP.d365ToPhone);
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
        const allLeafs = document.querySelectorAll('span, div, p');
        let callCardContainer = null;

        for (const el of allLeafs) {
            if (el.children.length === 0 && el.offsetParent !== null && el.textContent.trim() === 'Call Duration') {
                callCardContainer = el.closest('[class*="interaction"], [class*="call"], [class*="party"]') || el.parentElement?.parentElement?.parentElement;
                break;
            }
        }
        if (!callCardContainer) return false;

        const cardLeafs = callCardContainer.querySelectorAll('span, div, p');
        for (const el of cardLeafs) {
            if (el.children.length === 0 && el.offsetParent !== null) {
                if (CONFIG.activeCallKeywords.includes(el.textContent.trim())) {
                    return true;
                }
            }
        }
        return false;
    }

    function changeLocalStatus(menuBtnSelector, targetStatusText, isD365) {
        const menuBtn = document.querySelector(menuBtnSelector);
        if (!menuBtn || !targetStatusText) return;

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
                        break;
                    }
                }
            }
            setTimeout(() => { isSyncingFromRemote = false; }, 3000);
        }, 400);
    }

    function watchLocalStatus() {
        const selector = isPhoneTab ? CONFIG.phoneStatusSelector : CONFIG.d365StatusSelector;
        const statusEl = document.querySelector(selector);
        if (!statusEl) return;

        const currentStatus = readStatusFromElement(statusEl, isD365Tab);

        if (isPhoneTab) {
            const onCallNow = hasOngoingGenesysCall();

            if (onCallNow && !wasOnCall) {
                wasOnCall = true;
                lastKnownStatus = currentStatus;
                console.log('[StatusSync] Ongoing call started -> setting D365 to:', STATUS_MAP.ongoingCallD365Status);
                GM_setValue('call_center_sync_state', { source: 'PHONE_CALL', status: 'ON_CALL', timestamp: Date.now() });
                return;
            }

            if (!onCallNow && wasOnCall) {
                wasOnCall = false;
                lastKnownStatus = currentStatus;
                console.log('[StatusSync] Ongoing call ended -> restoring D365 from phone status:', currentStatus);
                if (Object.prototype.hasOwnProperty.call(STATUS_MAP.phoneToD365, currentStatus)) {
                    GM_setValue('call_center_sync_state', { source: 'PHONE', status: currentStatus, timestamp: Date.now() });
                }
                return;
            }

            if (onCallNow) {
                lastKnownStatus = currentStatus;
                return;
            }
        }

        if (currentStatus && currentStatus !== lastKnownStatus) {
            lastKnownStatus = currentStatus;
            if (!isSyncingFromRemote) {
                const source = isPhoneTab ? 'PHONE' : 'D365';
                const activeMap = isPhoneTab ? STATUS_MAP.phoneToD365 : STATUS_MAP.d365ToPhone;
                if (Object.prototype.hasOwnProperty.call(activeMap, currentStatus)) {
                    GM_setValue('call_center_sync_state', { source: source, status: currentStatus, timestamp: Date.now() });
                }
            }
        }
    }

    GM_addValueChangeListener('call_center_sync_state', (name, oldVal, newVal, remote) => {
        if (!remote || !newVal) return;

        if (isD365Tab) {
            if (newVal.source === 'PHONE_CALL' && newVal.status === 'ON_CALL') {
                changeLocalStatus(CONFIG.d365MenuBtnSelector, STATUS_MAP.ongoingCallD365Status, true);
            } else if (newVal.source === 'PHONE') {
                const targetD365Status = STATUS_MAP.phoneToD365[newVal.status];
                if (targetD365Status) changeLocalStatus(CONFIG.d365MenuBtnSelector, targetD365Status, true);
            }
        }

        if (isPhoneTab && newVal.source === 'D365') {
            const targetPhoneStatus = STATUS_MAP.d365ToPhone[newVal.status];
            if (targetPhoneStatus) changeLocalStatus(CONFIG.phoneMenuBtnSelector, targetPhoneStatus, false);
        }
    });

    setInterval(watchLocalStatus, 1000);
})();
