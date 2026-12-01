# Genesys WWE & Dynamics 365 Auto Status Sync

A Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge** that automatically synchronizes agent presence statuses and live call states between **Genesys Workspace Web Edition (WWE)** and **Microsoft Dynamics 365 Omnichannel** across browser tabs.

---

## ⚠️ Important Requirement

**Both the Genesys WWE (Phone) tab and the Dynamics 365 (Chat) tab MUST be open in the same browser application and browser profile.**

- Because the extension uses `chrome.storage.local` to pass status updates between tabs, it cannot sync across different browsers (for example, Genesys in Chrome and Dynamics 365 in Edge) or between separate browser user profiles.
- Separate windows of the **same** browser profile *are* supported.

---

## Features

- **Bidirectional Presence Sync:** Automatically updates Dynamics 365 when you change your Genesys WWE status, and updates Genesys WWE when you change your Dynamics 365 presence.
- **Live Ongoing Call Detection:** Detects when an active voice call is `Connected` (or `Dialing`, `Ringing`, `On Hold`) in Genesys WWE and automatically switches Dynamics 365 to `In a Call/Remote`. Once the call ends, Dynamics 365 automatically follows Genesys WWE's After Call Work / cool-off status.
- **One-Click Master Toggle:** Enable or pause auto-syncing anytime from the toolbar popup (`ON` / `OFF` badge indicator).
- **Customizable URLs & Status Mappings:** Edit the target URL keywords and add, modify, or remove `Phone → Chat` and `Chat → Phone` status mappings directly inside the extension popup without editing code.

---

## Project Structure

```text
genesys-d365-status-sync/
├── manifest.json    # Manifest V3 extension configuration
├── content.js       # DOM observer & automated status switcher
├── popup.html       # Settings & toggle popup UI
├── popup.js         # Settings storage & UI logic
├── icon16.png       # Toolbar icon (16x16)
├── icon48.png       # Extensions page icon (48x48)
├── icon128.png      # Extension store/details icon (128x128)
└── README.md        # Documentation
```

---

## Installation Instructions (Chrome & Edge)

1. **Extract the ZIP file** to a permanent folder on your computer (do not delete this folder after installing, as the browser loads the extension directly from it).
2. Open your browser's Extensions management page:
   - **Google Chrome:** Go to `chrome://extensions`
   - **Microsoft Edge:** Go to `edge://extensions`
3. Enable **Developer mode**:
   - **Chrome:** Toggle **Developer mode** ON in the top-right corner.
   - **Edge:** Toggle **Developer mode** ON in the left-hand sidebar (or top-right depending on version).
4. Click **Load unpacked**.
5. Select the extracted folder containing `manifest.json`.
6. *(Optional)* Click the **Extensions** puzzle-piece icon in your browser toolbar and **Pin** **Genesys WWE & Dynamics 365 Auto Status Sync** for quick access to the ON/OFF toggle and settings.
7. Refresh any already-open Genesys WWE and Dynamics 365 tabs.

---

## Configuration & Default Mappings

Click the extension icon in the toolbar to view or customize your settings. Changes take effect immediately upon clicking **Save Changes**.

### Default URL Keywords & Live Call Setting
- **Phone URL Keyword:** `10.62.169.187:8080`
- **Chat URL Keyword:** `dynamics.com`
- **On-Call Chat Status:** `In a Call/Remote`

### Default `Phone → Chat` (`phoneToD365`)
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

### Default `Chat → Phone` (`d365ToPhone`)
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

## Troubleshooting

- **Statuses are not syncing:** Confirm both tabs are open in the **same browser and profile**, check that the toolbar toggle is set to **ON**, and verify that your URLs match the keywords configured in the popup.
- **After updating extension files:** Go back to `chrome://extensions` or `edge://extensions` and click the **Reload** (`↻`) button on the extension card, then refresh your Genesys and Dynamics 365 tabs.
