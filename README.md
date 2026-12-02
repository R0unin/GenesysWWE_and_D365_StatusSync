# Genesys WWE & Dynamics 365 Auto Status Sync (v3.3)

A lightweight Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge** that automatically synchronizes your agent presence status and live voice call states between **Genesys Workspace Web Edition (WWE)** and **Dynamics 365 Omnichannel** across open browser tabs.

---

> **⚠️ IMPORTANT REQUIREMENTS BEFORE USE**
> 1. **Update the Phone URL if needed:** By default, the extension looks for `10.62.169.187:8080` as the Genesys Workspace URL. **If your Workspace Web Edition URL is different, click the extension icon in your toolbar and update the `Phone URL` field** (e.g., to your Genesys domain or IP/port) and click **Save Changes**.
> 2. **Same Browser & Same Profile Required:** Both the **Genesys WWE (Phone)** tab and the **Dynamics 365 (Chat)** tab **must be open in the same web browser and under the same browser profile** (for example, both in Chrome, or both in Edge). Cross-tab synchronization uses `chrome.storage.local`, which is isolated per browser and per user profile—tabs opened in separate browsers (e.g., phone in Chrome and chat in Edge) or separate profiles cannot communicate with each other.

---

## Features

- **Bidirectional Presence Sync:** Changing your status in Genesys WWE updates Dynamics 365, and changing your status in Dynamics 365 updates Genesys WWE.
- **Live Voice, Conference & Held Call Detection:** Automatically detects active Genesys voice interactions—including standard calls (`.wwe-sprite-voice`), conference calls (`.wwe-sprite-iw-active-circle-phone-conf`), and suspended/held calls (`.wwe-sprite-iw-active-circle-phone-susp`)—and sets Dynamics 365 to **`In a Call/Remote`**. Once the call ends, Dynamics 365 automatically follows your Genesys presence (such as `After Call Work` → `Do not disturb`, then `Ready` → `Available`).
- **One-Click Toolbar Toggle & Icon Indicator:** Pause or resume syncing anytime from the extension popup. The toolbar icon displays in **full color when ON** and switches to **grayscale when OFF**.
- **Customizable URLs & Status Mappings:** Edit the target URL keywords, live call status, `phoneToD365` mappings, and `d365ToPhone` mappings directly from the popup UI.
- **Optional Phone State HTTP POST Log:** Disabled by default. When enabled in the popup, sends a JSON `POST` payload to a configurable local endpoint (default: `http://127.0.0.1:8765`) whenever the Genesys phone state changes or an ongoing call starts/ends.

---

## Installation Instructions (Chrome & Edge)

1. **Extract the ZIP file:** Unzip `genesys-d365-status-sync.zip` to a permanent folder on your computer (do not delete this folder after loading, as the browser reads the extension directly from it).
2. **Open the Extensions page:**
   - **Google Chrome:** Navigate to `chrome://extensions`
   - **Microsoft Edge:** Navigate to `edge://extensions`
3. **Enable Developer Mode:**
   - **Chrome:** Toggle **Developer mode** ON in the top-right corner.
   - **Edge:** Toggle **Developer mode** ON in the left sidebar (or top-right).
4. **Load the extension:**
   - Click **Load unpacked**.
   - Select the extracted `genesys-d365-status-sync` folder containing `manifest.json`.
5. **Pin & Configure:**
   - Click the puzzle-piece Extensions icon in your browser toolbar and **pin** **Genesys WWE & Dynamics 365 Auto Status Sync** for quick access.
   - Click the extension icon to verify that **Phone URL** matches your Genesys WWE URL and **Chat URL** matches your Dynamics 365 URL. *(If upgrading from an older version, click **Reset Defaults** once to load the latest default mappings.)*
6. **Refresh open tabs:** Reload any already-open Genesys WWE and Dynamics 365 tabs so the content script attaches cleanly.

---

## Default Status Mappings

### Phone → Chat (`phoneToD365`)
Ordered to match the Genesys WWE state dropdown menu:

| Genesys WWE (Phone) | Dynamics 365 (Chat) |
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
| *(Active Voice / Conference / Held Call)* | `In a Call/Remote` |

### Chat → Phone (`d365ToPhone`)
Ordered to match the Dynamics 365 presence dropdown menu:

| Dynamics 365 (Chat) | Genesys WWE (Phone) |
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

At the bottom of the extension popup under **Phone State Log (HTTP POST)**:
- Toggle the switch **ON** (it is **OFF** by default) and set your target endpoint (default: `http://127.0.0.1:8765`).
- Whenever the Genesys phone state changes or an ongoing call begins/ends, the background service worker sends an HTTP `POST` (`Content-Type: application/json`) with the following payload:

```json
{
  "state": "In a Call/Remote",
  "previousState": "Ready",
  "trigger": "call_started",
  "source": "genesys-wwe",
  "timestamp": "2026-12-02T11:21:00.000Z"
}
```

Possible `trigger` values:
- `"phone_state_changed"` — Manual or automatic Genesys presence change (e.g., `Ready` → `After Call Work`).
- `"synced_from_chat"` — Phone state changed automatically because Dynamics 365 changed.
- `"call_started"` — Active voice, conference, or suspended/held call detected (`state` reports your configured `On-Call Chat` value).
- `"call_ended"` — Active call ended (`state` reports your current Genesys presence).

---

## Project Files

- `manifest.json` — Extension manifest (Manifest V3) and permissions.
- `background.js` — Service worker managing colored/grayscale icon state and outgoing HTTP `POST` logs.
- `content.js` — Detects status changes and active voice/conference/held calls on Genesys WWE and Dynamics 365 tabs.
- `popup.html` & `popup.js` — Toolbar popup UI for toggling sync, editing URLs/mappings, and configuring HTTP logging.
- `icon16.png`, `icon48.png`, `icon128.png` — Toolbar icons (active / colored).
- `icon16_off.png`, `icon48_off.png`, `icon128_off.png` — Toolbar icons (paused / grayscale).
- `README.md` — Setup guide and documentation.
