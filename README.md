# Genesys WWE & Dynamics 365 Auto Status Sync (v3.4)

A lightweight Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge** that automatically synchronizes agent presence statuses and active voice calls between **Genesys Workspace Web Edition (WWE)** and **Microsoft Dynamics 365 Omnichannel**, with an optional local HTTP `POST` state and call logger.

> ⚠️ **Important — Same Browser & Same Profile Required**
> Both the **Genesys WWE** tab and the **Dynamics 365** tab **must be open in the same browser and the same browser profile** (for example, two tabs in the same Edge window or two windows using the same Edge profile).
> Synchronization uses `chrome.storage.local`, which is isolated per browser and per profile—it will **not** sync across different browsers (e.g., Genesys in Edge and D365 in Chrome), separate browser profiles, or an Incognito/InPrivate window paired with a regular window.

> 🔔 **Reminder — Verify Your Genesys Workspace URL**
> By default, the **Phone URL** keyword is set to `10.62.169.187:8080`. If your Genesys Workspace Web Edition uses a different hostname, IP address, or port, click the extension icon in your toolbar, update **Phone URL** to match a unique part of your Workspace URL, and click **Save Changes**.

---

## Features

- **Bidirectional Presence Sync:** Changing your status in Genesys WWE automatically updates Dynamics 365, and changing your status in Dynamics 365 automatically updates Genesys WWE.
- **Live Voice Call Override:** Detects active standard, outbound dialing, incoming ringing toast, conference, and held/suspended voice calls on Genesys WWE and automatically sets Dynamics 365 to **`In a Call/Remote`** until the call finishes.
- **Toolbar Icon State Indicator:** Displays the full-color icon when sync is **ON** and switches to a grayscale icon when sync is **OFF**.
- **Configurable Popup Settings:** Toggle sync on/off, customize URL keywords, edit or add status mappings, and reset to defaults anytime.
- **Optional HTTP POST State & Call Log (Disabled by Default):** Optionally sends JSON `POST` events with phone state changes and call details (`party`, `direction`, `origin`, `callState`, `duration`, `disposition`, and `caseData`) to a local endpoint (default: `http://127.0.0.1:8765`).

---

## Folder Contents

- `manifest.json` — Extension manifest (Manifest V3)
- `background.js` — Service worker for icon state updates & HTTP POST logging
- `content.js` — DOM watcher & status automation for Genesys WWE and D365
- `popup.html` — Toolbar settings popup layout
- `popup.js` — Toolbar settings logic & storage persistence
- `icon16.png` / `icon48.png` / `icon128.png` — Colored toolbar & extension icons (when sync is ON)
- `icon16_off.png` / `icon48_off.png` / `icon128_off.png` — Grayscale toolbar & extension icons (when sync is OFF)
- `README.md` — Documentation & setup guide

---

## Installation (Chrome & Edge)

1. **Extract or Save the Folder**
   - Place the `genesys-d365-status-sync` folder in a permanent location on your computer (for example, `C:\Extensions\genesys-d365-status-sync`). Do not delete or move this folder after loading it.

2. **Open the Extensions Management Page**
   - **Google Chrome:** Open a new tab and go to `chrome://extensions`
   - **Microsoft Edge:** Open a new tab and go to `edge://extensions`

3. **Enable Developer Mode**
   - **Chrome:** Toggle **Developer mode** ON in the top-right corner.
   - **Edge:** Toggle **Developer mode** ON in the left sidebar (or bottom-left).

4. **Load the Extension**
   - Click **Load unpacked**.
   - Select the `genesys-d365-status-sync` folder containing `manifest.json`.

5. **Pin to Toolbar & Verify URLs**
   - Click the **Extensions** (puzzle piece) icon in your browser toolbar and pin **Genesys WWE & Dynamics 365 Auto Status Sync** for quick access.
   - Open the popup and confirm **Phone URL** matches your Genesys Workspace URL and **Chat URL** matches your Dynamics 365 URL.
---

## Default Status Mappings

Mappings are ordered to match the dropdown menus in Genesys WWE and Dynamics 365 Omnichannel.

### Phone → Chat (`phoneToD365`)

| Genesys WWE Status | Dynamics 365 Status |
| :--- | :--- |
| `Ready` | `Available` |
| `Not Ready` | `Break` |
| `Not Ready - Admin` | `Admin` |
| `Not Ready - Break` | `Break` |
| `Not Ready - Coaching` | `Meeting` |
| `Not Ready - Chat` | `Busy` |
| `Not Ready - C-SAT` | `Break` |
| `Not Ready - Email` | `Admin` |
| `Not Ready - Lunch` | `Break` |
| `Not Ready - Meeting` | `Meeting` |
| `Not Ready - Outbound` | `In a Call/Remote` |
| `Not Ready - Rest Room` | `Break` |
| `Not Ready - System Problem` | `Break` |
| `Not Ready - Training` | `Meeting` |
| `Not Ready - NBHAdmin` | `Break` |
| `After Call Work` | `Do not disturb` |
| `Do Not Disturb` | `Do not disturb` |
| `Logged Off` / `Log Off` | `Offline` |

### Chat → Phone (`d365ToPhone`)

| Dynamics 365 Status | Genesys WWE Status |
| :--- | :--- |
| `Available` | `Ready` |
| `Break` | `Not Ready - Break` |
| `Busy` | `Not Ready - Chat` |
| `Do not disturb` | `Do Not Disturb` |
| `Meeting` | `Not Ready - Meeting` |
| `Admin` | `Not Ready - Admin` |
| `In a Call/Remote` | `Not Ready - Outbound` |
| `Offline` | `Log Off` |

---

## Optional HTTP POST Log

The **Phone State Log (HTTP POST)** option at the bottom of the popup is **OFF by default**. When enabled, every phone state change or call event sends an `application/json` `POST` request to your configured URL (default `http://127.0.0.1:8765`):

```json
{
  "state": "In a Call/Remote",
  "previousState": "Ready",
  "trigger": "call_started",
  "source": "genesys-wwe",
  "timestamp": "2026-12-04T13:20:00.000Z",
  "callDetails": {
    "party": "Hajime Ikeda (JP EN)",
    "direction": "internal",
    "origin": "Internal call to Akira Matsuo (JP, EN)",
    "callState": "Connected",
    "duration": "00:32",
    "disposition": "Technical Support Call"
  }
}
```

- **`trigger` values:** `phone_state_changed`, `synced_from_chat`, `call_started`, `call_ended`
- **`direction` values:** `inbound`, `outbound`, `internal`, `unknown`
- **`disposition`:** Captured if selected during the call or during `After Call Work` wrap-up before returning to `Ready`.

---

## Troubleshooting

- **Statuses are not syncing between tabs:**
  - Verify both tabs are in the **same browser and same profile**.
  - Check that **Phone URL** and **Chat URL** in the popup match substrings of your open tab URLs.
  - Refresh both the Genesys WWE and Dynamics 365 tabs after installing or reloading the extension.
- **After updating the extension, new defaults do not appear:**
  - Open the extension popup and click **Reset Defaults** once so `chrome.storage.local` updates to the latest defaults.
