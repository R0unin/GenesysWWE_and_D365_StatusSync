// ==UserScript==
// @name         Genesys WWE & Dynamics 365 Auto Status Sync
// @namespace    http://tampermonkey.net
// @version      1.7
// @description  Automatically syncs mapped presence statuses between Genesys WWE (Phone) and Dynamics 365 Omnichannel across browser tabs
// @match        https://*://*
// @match        https://YOUR_PHONE_SYSTEM_DOMAIN/*
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // [STATUS MAP] Map statuses between Genesys WWE (Phone) and D365 Chat
    //
    // Valid Genesys WWE options:
    //   "Ready", "Not Ready", "Not Ready - Admin", "Not Ready - Break",
    //   "Not Ready - Coaching", "Not Ready - Chat", "Not Ready - C-SAT",
    //   "Not Ready - Email", "Not Ready - Lunch", "Not Ready - Meeting",
    //   "Not Ready - Outbound", "Not Ready - Rest Room", "Not Ready - System Problem",
    //   "Not Ready - Training", "Not Ready - NBHAdmin", "After Call Work",
    //   "Do Not Disturb", "Log Off" (displays as "Logged Off" once active)
    //
    // Valid D365 options:
    //   "Available", "Break", "Busy", "Do not disturb",
    //   "Meeting", "Admin", "In a Call/Remote", "Offline"
    // ==========================================
    const STATUS_MAP = {
        // When Genesys Phone changes to [Key] -> set D365 Chat to [Value]
        phoneToD365: {
            'Ready':                 'Available',
            'After Call Work':       'Do not disturb',
            'Do Not Disturb':        'Do not disturb',
            'Not Ready - Admin':     'Admin',
            'Not Ready - Email':     'Admin',
            'Not Ready':             'Break',
            'Not Ready - Break':     'Break',
            'Not Ready - Lunch':     'Break',
            'Not Ready - Rest Room': 'Break',
            'Not Ready - Meeting':   'Meeting',
            'Not Ready - Coaching':  'Meeting',
            'Not Ready - Training':  'Meeting',
            'Not Ready - Outbound':  'In a Call/Remote',
            'Logged Off':            'Offline',
            'Log Off':               'Offline'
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
        // 1. Substring included in the Genesys WWE phone system URL
        phoneUrlKeyword: 'YOUR_PHONE_SYSTEM_DOMAIN_OR_PATH',
        // 2. Substring included in the Dynamics 365 URL
        d365UrlKeyword: 'dynamics.com',

        // 3. CSS selectors for the elements displaying the current status
        phoneStatusSelector: '#wweAgentSwitchStateTooltip .state-name',
        d365StatusSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]',

        // 4. CSS selectors for the buttons that open the status dropdown menu
        phoneMenuBtnSelector: '#wweAgentSwitchStateButton',
        d365MenuBtnSelector: '[data-id="Microsoft.Dyanmics.Service.CIFramework.Presence.NewPresenceControlButton"]'
    };

    const isPhoneTab = window.location.href.includes(CONFIG.phoneUrlKeyword);
    const isD365Tab = window.location.href.includes(CONFIG.d365UrlKeyword);

    // Flag to prevent infinite loops (ignore changes triggered by remote tab sync)
    let isSyncingFromRemote = false;

    // ------------------------------------------
    // Helper to extract status text or title/aria-label
    // ------------------------------------------
    function readStatusFromElement(el) {
        if (!el) return '';
        const text = el.textContent.trim();
        if (text) return text;
        return (el.getAttribute('title') || el.getAttribute('aria-label') || '').trim();
    }

    // ------------------------------------------
    // Common function to change status on the current screen
    // ------------------------------------------
    function changeLocalStatus(menuBtnSelector, targetStatusText, isD365) {
        const menuBtn = document.querySelector(menuBtnSelector);
        if (!menuBtn || !targetStatusText) return;

        isSyncingFromRemote = true;
        menuBtn.click(); // Open the status dropdown menu first

        // Wait briefly for the menu to render, then click the matching status item
        setTimeout(() => {
            if (isD365) {
                const d365DataId = `presencestatus-${targetStatusText.toLowerCase()}`;
                const d365Btn = document.querySelector(`button[data-id="${d365DataId}"]`);
                if (d365Btn) {
                    d365Btn.click();
                }
            } else {
                // Target Genesys WWE menu items directly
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

            // Release lock after 1 second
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

        const currentStatus = readStatusFromElement(statusEl);
        if (currentStatus && currentStatus !== lastKnownStatus) {
            lastKnownStatus = currentStatus;

            // Broadcast status change only if it wasn't triggered by a remote tab
            if (!isSyncingFromRemote) {
                const source = isPhoneTab ? 'PHONE' : 'D365';
                const activeMap = isPhoneTab ? STATUS_MAP.phoneToD365 : STATUS_MAP.d365ToPhone;

                // Only sync if the current status exists as a key in the active map
                if (Object.prototype.hasOwnProperty.call(activeMap, currentStatus)) {
                    GM_setValue('call_center_sync_state', {
                        source: source,
                        status: currentStatus,
                        timestamp: Date.now()
                    });
                }
            }
        }
    }

    // ------------------------------------------
    // Listen for status updates from the other tab and update local UI
    // ------------------------------------------
    GM_addValueChangeListener('call_center_sync_state', (name, oldVal, newVal, remote) => {
        if (!remote || !newVal) return; // Ignore updates written by this own tab

        // When the phone tab updates, look up the mapped D365 status and apply it
        if (isD365Tab && newVal.source === 'PHONE') {
            const targetD365Status = STATUS_MAP.phoneToD365[newVal.status];
            if (targetD365Status) {
                changeLocalStatus(CONFIG.d365MenuBtnSelector, targetD365Status, true);
            }
        }

        // When the D365 tab updates, look up the mapped Phone status and apply it
        if (isPhoneTab && newVal.source === 'D365') {
            const targetPhoneStatus = STATUS_MAP.d365ToPhone[newVal.status];
            if (targetPhoneStatus) {
                changeLocalStatus(CONFIG.phoneMenuBtnSelector, targetPhoneStatus, false);
            }
        }
    });

    // Check local status every 1 second
    setInterval(watchLocalStatus, 1000);
})();
