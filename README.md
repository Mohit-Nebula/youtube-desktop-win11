# YouTube Desktop for Windows 11

**Only for Windows 11 (64-bit, Build 22000 or newer)** — Windows 11 ke native design aur features ke sath banaya gaya **Electron** YouTube desktop app.

> **Compatibility:** Yeh app **sirf Windows 11** par install aur run hoga (`Build 22000+`). Windows 10 ya usse purane versions par installer ([installer.nsh](build/installer.nsh)) aur runtime check ([windows-check.js](src/windows-check.js)) dono clear error message dikhakar exit kar dete hain.

## Windows 11 Exclusive Features

- **Native Mica Material & Rounded Corners** — Windows 11 ke native rounded corners aur dark Mica window backdrop
- **Custom Fluent Titlebar + Snap Layouts** — Compact 36px dark header jisme Back, Forward, Reload, Home, PiP, Mini Player, Pin, aur Settings buttons ke sath native Windows 11 Snap Layouts (Minimize / Maximize / Close) overlay hai
- **Isolated `BaseWindow` + `WebContentsView` Architecture** — Titlebar aur YouTube completely separate views me chalte hain (YouTube ke UI par koi CSS hack nahi)
- **Always-on-Top Mini Player** (`Ctrl+Shift+M`) — Corner me floating 16:9 player with draggable top bar; wapas toggle karne par original size restore ho jata hai
- **System Tray Support** — Close (`X`) dabane par background me chale (Settings me toggle kar sakte ho)
- **Global Media Keys** — Keyboard ke Play/Pause, Next, aur Previous buttons kisi bhi app me kaam karte hain
- **Picture-in-Picture (PiP)** — Titlebar button ya Playback menu se instant PiP mode
- **Settings Window** (`Ctrl+,`) — Windows 11 build info, launch on startup, start minimized, restore last page, hardware acceleration toggle, clear cache
- **Offline Fallback Page** — Internet band hone par dark retry screen jo connection wapas aane par auto-reconnect karti hai
- **Installer & Runtime Windows 11 Guard** — NSIS installer aur app startup dono `Build >= 22000` verify karte hain

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Mini Player (Always on Top) | `Ctrl+Shift+M` |
| Toggle Always on Top | `Ctrl+Shift+T` |
| YouTube Home | `Ctrl+H` |
| Back / Forward | `Alt+Left` / `Alt+Right` |
| Reload | `Ctrl+R` or `F5` |
| Zoom In / Out / Reset | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |
| Settings | `Ctrl+,` |
| Developer Tools | `F12` |

## Windows 11 `.exe` Kaise Banayein?

### Option 1: Apne Windows 11 PC par (One-Click Script)
1. [Node.js LTS](https://nodejs.org/) install karein.
2. Is `youtube-windows-app` folder ko apne Windows 11 PC par copy karein.
3. **`scripts\build-windows.bat`** par double-click karein.
4. Build complete hone par **`dist\`** folder me ye dono files mil jayengi:
   - `YouTube Desktop-Win11-Setup-1.0.0-x64.exe` (Windows 11 Installer — Desktop & Start Menu shortcut ke sath)
   - `YouTube Desktop-Win11-Portable-1.0.0-x64.exe` (Portable, bina install ke chalne wala)

### Option 2: Terminal Commands se
```bash
npm install
npm run check
npm test
npm run build:win11
```

App ko dev mode me chalane ke liye (Windows 11 par):
```bash
npm start
```

### Option 3: GitHub Actions (Automatic Cloud Build)
Is project me `.github/workflows/build-windows.yml` already included hai.
Repo ko GitHub par push karein → **Actions → Artifacts (`YouTube-Desktop-Win11-EXE`)** me built Windows 11 `.exe` files download ke liye ready mil jayengi.

## Project Structure

```text
youtube-windows-app/
├── .github/workflows/build-windows.yml  # Cloud Windows 11 EXE build workflow
├── assets/
│   ├── icon.ico                         # Multi-size Windows icon (16..256px)
│   ├── icon.png                         # 512x512 app icon
│   ├── icon.svg                         # Source vector icon
│   └── tray-icon.png                    # System tray icon
├── build/
│   └── installer.nsh                    # NSIS check: Windows 11 (Build 22000+) only
├── scripts/
│   ├── build-windows.bat                # One-click Windows 11 builder
│   └── generate_icons.py                # Icon generator (Pillow)
├── src/
│   ├── config-store.js                  # Persistent JSON config + bounds guard
│   ├── main.js                          # Main Electron process (BaseWindow + WebContentsView)
│   ├── offline.html                     # Dark offline fallback page
│   ├── settings-preload.js              # Isolated bridge for Settings UI
│   ├── settings.html                    # Windows 11 Mica Settings window
│   ├── titlebar-preload.js              # Isolated bridge for Fluent titlebar
│   ├── titlebar.html                    # Windows 11 Fluent 36px titlebar
│   ├── url-policy.js                    # URL allowlist & UA helper
│   └── windows-check.js                 # Windows 11 Build 22000+ check
├── tests/
│   └── app-helpers.test.js              # Unit tests (Node built-in test runner)
└── package.json
```
