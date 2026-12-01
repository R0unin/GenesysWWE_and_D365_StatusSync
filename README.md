# Genesys WWE & Dynamics 365 Auto Status Sync

A Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge** that automatically synchronizes agent presence statuses and live ongoing call states between **Genesys Workspace Web Edition (WWE)** and **Dynamics 365 Omnichannel**.

---

## Important Caution: Same Browser & Same Profile Required

> **Both the Phone (Genesys WWE) tab and the Chat (Dynamics 365) tab MUST be open inside the same browser and the same user profile.**
>
> * **Do not** open Genesys WWE in Edge and Dynamics 365 in Chrome (or vice versa).
> * **Do not** open one tab in an Incognito/InPrivate window or a secondary browser profile while the other is in your main profile.
>
> **Why?** The extension communicates across tabs using `chrome.storage.local`. Separate browsers, separate user profiles, and Incognito/InPrivate sessions have isolated storage sandboxes and cannot see each other's status updates. (Two separate windows of the *same* browser profile work fine.)

---

## Features

* **Bidirectional Status Sync:** Changing your status in Genesys WWE automatically updates Dynamics 365 Omnichannel, and vice versa.
* **Live Ongoing Call Detection:** Automatically sets Dynamics 365 to `In a Call/Remote` while an active voice interaction (`Connected`, `On Hold`, `Dialing`, or `Ringing`) is present in Genesys WWE, then restores your mapped Genesys status (such as `After Call Work` -> `Do not disturb` -> `Available`) once the call ends.
* **Visual Toolbar Icon State:** Displays a **full-color** toolbar icon when auto-sync is **ON** and switches to a **grayscale** icon when paused (**OFF**).
* **Configurable UI Popup:** Click the extension icon in your toolbar to toggle syncing ON/OFF, edit URL keywords, or add, edit, and delete status mappings without touching code.

---

## Project Structure

```text
genesys-d365-status-sync/
├── manifest.json       # Extension manifest (Manifest V3)
├── background.js       # Service worker keeping toolbar icon color synced with ON/OFF state
├── content.js          # DOM observer & cross-tab sync engine for Genesys WWE and D365
├── popup.html          # Toolbar popup settings UI
├── popup.js            # Popup state management & storage persistence
├── icon16.png          # Toolbar icon (16x16, ON / colored)
├── icon48.png          # Extensions page icon (48x48, ON / colored)
├── icon128.png         # Store/details icon (128x128, ON / colored)
├── icon16_off.png      # Toolbar icon (16x16, OFF / grayscale)
├── icon48_off.png      # Extensions page icon (48x48, OFF / grayscale)
├── icon128_off.png     # Store/details icon (128x128, OFF / grayscale)
└── README.md           # Documentation & setup guide
```

---

## Installation Instructions

### 1. Extract the Extension Folder
1. Download and unzip `genesys-d365-status-sync.zip` to a permanent location on your computer (for example, `Documents/genesys-d365-status-sync`).
2. **Do not delete or move this folder** after installing—Chrome and Edge load the extension directly from this directory.

### 2. Install in Google Chrome
1. Open Google Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked** in the top-left toolbar.
4. Select the extracted `genesys-d365-status-sync` folder.
5. Click the **Extensions (puzzle piece)** icon in Chrome's toolbar and click the **Pin** icon next to **Genesys WWE & Dynamics 365 Auto Status Sync** for easy access.

### 3. Install in Microsoft Edge
1. Open Microsoft Edge and navigate to `edge://extensions`.
2. Enable **Developer mode** using the toggle in the left sidebar (or bottom-left).
3. Click **Load unpacked**.
4. Select the extracted `genesys-d365-status-sync` folder.
5. Click the **Extensions (puzzle piece)** icon in Edge's toolbar and click the **eye/pin** icon next to **Genesys WWE & Dynamics 365 Auto Status Sync** to keep it visible on the toolbar.

### 4. Final Setup
1. If you previously used a Tampermonkey/userscript version of this tool, **disable or remove the userscript** so the two do not conflict.
2. Refresh any already-open **Genesys WWE** and **Dynamics 365** tabs so the extension attaches to both pages.

---

## Default Status Mappings

Mappings are ordered to match the dropdown menus in Genesys WWE and Dynamics 365 Omnichannel. You can customize them anytime via the extension popup (click **Reset Defaults** after upgrading to apply new default mappings).

### Phone -> Chat (`phoneToD365`)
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

### Chat -> Phone (`d365ToPhone`)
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

* **Statuses aren't syncing:** Verify the extension icon in your toolbar is **colored (ON)** rather than **grayscale (OFF)**, check that both tabs are in the **same browser profile**, and confirm the URL keywords in the popup match your Genesys (`10.62.169.187:8080`) and Dynamics (`dynamics.com`) URLs.
* **Updated default mappings aren't showing:** Open the extension popup and click **Reset Defaults** to overwrite previously saved browser storage.
* **Extension stops working after moving files:** Re-open `chrome://extensions` or `edge://extensions`, remove the old entry, and click **Load unpacked** on the new folder path.
