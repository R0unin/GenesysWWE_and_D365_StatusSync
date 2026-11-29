// ==UserScript==
// @name         Genesys WWE & Dynamics 365 Auto Status Sync
// @namespace    http://tampermonkey.net
// @version      2.0
// @description  Automatically syncs mapped presence statuses between Genesys WWE (Phone) and Dynamics 365 Omnichannel across browser tabs
// @match        https://*://*
// @match        http://10.62.169*
// @match        https://10.62.169*
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // [STATUS MAP] Map statuses between Genesys WWE (Phone) and D365 Chat
    // ==========================================
    const STATUS_MAP = {
        // When Genesys Phone changes to [Key] -> set D365 Chat to [Value]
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

        // When D365 Chat changes to [Key] -> set Genesys Phone to [Value]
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

    // ==========================================
    // [CONFIG] Customize to match your work environment
    // ==========================================
    const CONFIG = {
        phoneUrlKeyword: '10.62.169.187:8080',
        d365UrlKeyword: 'dynamics.com',

        phoneStatusSelector: '#wweAgentSwitchStateTooltip .state-name',
        d365StatusSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',

        phoneMenuBtnSelector: '#wweAgentSwitchStateButton',
        d365MenuBtnSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]'
    };

    const isPhoneTab = window.location.href.includes(CONFIG.phoneUrlKeyword);
    const isD365Tab = window.location.href.includes(CONFIG.d365UrlKeyword);

    let isSyncingFromRemote = false;

    // ------------------------------------------
    // Helper to extract status text or aria-label/title
    // ------------------------------------------
    function readStatusFromElement(el, isD365 = false) {
        if (!el) return '';

        if (isD365) {
            // Check aria-label first (D365 updates aria-label dynamically), then title, then text
            const raw = (
                el.getAttribute('aria-label') ||
                el.getAttribute('title') ||
                el.textContent ||
                ''
            ).trim();

            if (!raw) return '';

            // Match exact key first, then check if raw contains a known D365 status (e.g., "Presence: Available")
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

    // ------------------------------------------
    // Common function to change status on the current screen
    // ------------------------------------------
    function changeLocalStatus(menuBtnSelector, targetStatusText, isD365) {
        const menuBtn = document.querySelector(menuBtnSelector);
        if (!menuBtn || !targetStatusText) {
            console.log('[StatusSync] Menu button not found:', menuBtnSelector);
            return;
        }

        console.log(`[StatusSync] Switching local status to "${targetStatusText}"`);
        isSyncingFromRemote = true;
        menuBtn.click();

        setTimeout(() => {
            if (isD365) {
                const d365DataId = `presencestatus-${targetStatusText.toLowerCase()}`;
                const d365Btn = document.querySelector(`button[data-id="${d365DataId}"]`);
                if (d365Btn) {
                    d365Btn.click();
                } else {
                    console.log('[StatusSync] D365 option not found:', d365DataId);
                }
            } else {
                const wweItems = document.querySelectorAll('#wweAgentStateListMenu a.stateChoice');
                let clicked = false;
                for (const el of wweItems) {
                    if (el.classList.contains('disabled')) continue;
                    const labelEl = el.querySelector('.presence-text');
                    const itemText = readStatusFromElement(labelEl) || readStatusFromElement(el);
                    if (itemText === targetStatusText) {
                        el.click();
                        clicked = true;
                        break;
                    }
                }
                if (!clicked) {
                    console.log('[StatusSync] Genesys option not found or disabled:', targetStatusText);
                }
            }

            setTimeout(() => { isSyncingFromRemote = false; }, 1000);
        }, 400);
    }

    // ------------------------------------------
    // Monitor local tab status changes and notify other tabs
    // ------------------------------------------
    let lastKnownStatus = '';

    function watchLocalStatus() {
        const selector = isPhoneTab ? CONFIG.phoneStatusSelector : CONFIG.d365StatusSelector;
        const statusEl = document.querySelector(selector);
        if (!statusEl) return;

        const currentStatus = readStatusFromElement(statusEl, isD365Tab);
        if (currentStatus && currentStatus !== lastKnownStatus) {
            console.log(`[StatusSync] (${isPhoneTab ? 'PHONE' : 'D365'}) Detected status change: "${lastKnownStatus}" -> "${currentStatus}"`);
            lastKnownStatus = currentStatus;

            if (!isSyncingFromRemote) {
                const source = isPhoneTab ? 'PHONE' : 'D365';
                const activeMap = isPhoneTab ? STATUS_MAP.phoneToD365 : STATUS_MAP.d365ToPhone;

                if (Object.prototype.hasOwnProperty.call(activeMap, currentStatus)) {
                    console.log(`[StatusSync] Broadcasting ${source} status: "${currentStatus}"`);
                    GM_setValue('call_center_sync_state', {
                        source: source,
                        status: currentStatus,
                        timestamp: Date.now()
                    });
                } else {
                    console.log(`[StatusSync] "${currentStatus}" is not mapped in ${source}, skipping broadcast.`);
                }
            }
        }
    }

    // ------------------------------------------
    // Listen for status updates from the other tab and update local UI
    // ------------------------------------------
    GM_addValueChangeListener('call_center_sync_state', (name, oldVal, newVal, remote) => {
        if (!remote || !newVal) return;
        console.log('[StatusSync] Received remote update:', newVal);

        if (isD365Tab && newVal.source === 'PHONE') {
            const targetD365Status = STATUS_MAP.phoneToD365[newVal.status];
            if (targetD365Status) {
                changeLocalStatus(CONFIG.d365MenuBtnSelector, targetD365Status, true);
            }
        }

        if (isPhoneTab && newVal.source === 'D365') {
            const targetPhoneStatus = STATUS_MAP.d365ToPhone[newVal.status];
            if (targetPhoneStatus) {
                changeLocalStatus(CONFIG.phoneMenuBtnSelector, targetPhoneStatus, false);
            }
        }
    });

    setInterval(watchLocalStatus, 1000);
})();
