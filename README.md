# Genesys WWE & Dynamics 365 Auto Status Sync

A Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge** that automatically synchronizes agent presence statuses and live call states between **Genesys Workspace Web Edition (WWE)** and **Microsoft Dynamics 365 Omnichannel**, with an optional local HTTP `POST` state logger.

---

> **IMPORTANT — Verify Your Genesys Workspace URL:**
> By default, the extension looks for `10.62.169.187:8080` to identify your Genesys Workspace tab. **If your Workspace Web Edition URL is different**, click the extension icon in your browser toolbar, update the **Phone URL** field to match your Workspace domain or IP address, and click **Save Changes** before using the extension.

> **CAUTION — Same Browser & Same Profile Required:**
> Both the **Genesys WWE (Phone)** tab and the **Dynamics 365 (Chat)** tab **must be open in the same browser and under the same browser profile** (e.g., both inside Chrome Profile 1, or both inside Edge Profile 1).
> - Cross-tab synchronization relies on `chrome.storage.local`, which is isolated per browser and per user profile.
> - Syncing **will not work** if Genesys WWE is open in Edge while Dynamics 365 is open in Chrome, or if one tab is in an Incognito/InPrivate window or a separate browser profile.

---

## Features

- **Bidirectional Presence Sync:** Changing your status in Genesys WWE automatically updates Dynamics 365 Omnichannel, and vice versa.
- **Live Voice Call Detection:** Automatically switches Dynamics 365 to `In a Call/Remote` while an active voice interaction (`Connected`, `On Hold`, `Dialing`, or `Ringing`) is present in Genesys WWE, then restores your post-call status (`After Call Work` -> `Do not disturb`, `Ready` -> `Available`, etc.) when the call ends.
- **Visual Toolbar State:** Displays a **colored icon** when auto-sync is **ON** and switches to a **grayscale icon** when auto-sync is **OFF**.
- **Configurable Settings Popup:** Click the toolbar icon to toggle syncing ON/OFF, edit the Phone/Chat URL keywords, customize `phoneToD365` and `d365ToPhone` mappings, or reset to defaults.
- **Optional Phone State HTTP POST Log (Off by Default):** When enabled in the popup, sends a JSON `POST` request to a configurable endpoint (default: `http://127.0.0.1:8765`) every time your Genesys phone state changes.

---

## Project Structure

```text
genesys-d365-status-sync/
├── manifest.json     # Manifest V3 extension configuration
├── background.js     # Service worker for toolbar icon state & HTTP POST logging
├── content.js        # DOM observer & cross-tab sync engine for Genesys WWE and D365
├── popup.html        # Toolbar popup UI
├── popup.js          # Popup settings & mapping editor logic
├── icon16.png        # Colored toolbar icon (16x16)
├── icon48.png        # Colored extension icon (48x48)
├── icon128.png       # Colored store/details icon (128x128)
├── icon16_off.png    # Grayscale paused icon (16x16)
├── icon48_off.png    # Grayscale paused icon (48x48)
├── icon128_off.png   # Grayscale paused icon (128x128)
└── README.md         # Documentation & installation guide
```

---

## Installation Instructions

### Google Chrome
1. Extract `genesys-d365-status-sync.zip` to a permanent folder on your computer.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the extracted `genesys-d365-status-sync` folder.
5. *(Recommended)* Click the **Extensions (puzzle piece)** icon in the Chrome toolbar and **Pin** **Genesys WWE & Dynamics 365 Auto Status Sync** for quick access.

### Microsoft Edge
1. Extract `genesys-d365-status-sync.zip` to a permanent folder on your computer.
2. Open Edge and navigate to `edge://extensions`.
3. Enable **Developer mode** using the toggle in the left sidebar (or bottom-left).
4. Click **Load unpacked** and select the extracted `genesys-d365-status-sync` folder.
5. *(Recommended)* Click the **Extensions** icon in the Edge toolbar and click the **eye/pin icon** next to **Genesys WWE & Dynamics 365 Auto Status Sync** so its colored/grayscale icon stays visible.

*(Note: If you previously used a Tampermonkey userscript for status sync, disable or remove it so it does not conflict with the extension.)*

---

## Default Status Mappings

*(Ordered to match the dropdown menus on Genesys WWE and Dynamics 365 Omnichannel)*

### Phone -> Chat (`phoneToD365`)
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

### Chat -> Phone (`d365ToPhone`)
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

## Optional Phone State HTTP POST Log

By default, HTTP logging is **OFF**. To enable it:
1. Open the extension popup and toggle **Phone State Log (HTTP POST)** to **ON**.
2. Adjust **Log POST URL** if needed (default: `http://127.0.0.1:8765`) and click **Save Changes**.

Whenever your Genesys WWE phone status changes, the background service worker sends an HTTP `POST` (`Content-Type: application/json`) with the following payload:

```json
{
  "state": "Ready",
  "previousState": "Not Ready - Break",
  "trigger": "phone_state_changed",
  "source": "genesys-wwe",
  "timestamp": "2026-12-02T00:00:00.000Z"
}
```
