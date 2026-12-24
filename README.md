# YouTube Desktop for Windows 11 (v1.2.0)

**Only for Windows 11 (64-bit, Build 22000 or newer)** — Fast, smooth native Windows 11 **Electron** app with optimized **YouTube Focus & Usage Tracker v3.6.0** built in!

> **Compatibility:** Yeh app **sirf Windows 11** par install aur run hoga (`Build 22000+`). Windows 10 ya purane versions par installer ([installer.nsh](build/installer.nsh)) aur runtime check ([windows-check.js](src/windows-check.js)) dono clear error message dikhakar exit kar dete hain.

## What's New in v1.2.0 — Speed, Smooth Video & Focus Optimization

- **Faster Startup & Zero Flash:** YouTube DNS/TLS `preconnect` (`youtube.com`, `i.ytimg.com`, `gstatic.com`), flicker-free window reveal on titlebar paint (120ms cap), aur deferred tray/shortcut setup
- **Smoother Hardware Video Playback:** Chromium GPU rasterization & hardware media decoding flags (`PlatformHEVCDecoderSupport`, `CanvasOopRasterization`, `enable-gpu-rasterization`)
- **Optimized Focus Extension Bundle:** Preload **168 KB → 115 KB (−31%)**, YouTube CSS **53 KB → 31 KB (−41%)**, Spotify dead code/CSS stripped, unused base64 icons removed, single CSS injection per navigation (duplicate race fixed)
- **Zero Video Micro-Stutters:** Async debounced disk persistence (`fs.promises`), targeted IPC (giant `yt_focus_history` never spams `youtubeView` while playing), idle-deduplicated titlebar updates, rAF-throttled Pure Video hover, aur 15s watch-tracker flush (instant flush on pause/video change/hide/quit)

## Built-in YouTube Focus & Usage Tracker

Aapke Chrome extension ke **saare features** ab app ke andar natively built-in hain (kisi extension install ki zaroorat nahi):

- **🎯 Focus Controls Popup (`Alt+F` ya Titlebar `Focus` pill button)** — Live countdown badge ke sath quick controls
- **📊 Watch History & Dashboard (`Alt+H` ya Titlebar chart icon)** —
  - Channel Name + kitna time video play hua (`⏱️ Play Hua`) + exact video titles
  - **Clickable "Pichle Din Ka Watch History"** date-wise view
  - Daily session logs (opened/closed/duration)
- **🎬 Animated Pure Video Mode ("Keval Video Mode")** — Video play hote hi smooth CSS animation ke sath sidebar, comments, aur clutter gayab; pause/hover par wapas aa jate hain
- **🍅 Pomodoro Timer** — Study/Break cycles auto-switch aur titlebar me live timer
- **⏳ Countdown Usage Timer + Strict Mode + Typing Challenge** — Time khatam hone par `blocked.html` screen aur unlock karne ke liye typing challenge
- **🚫 Shorts Blocker** — `/shorts/ID` automatically `/watch?v=ID` me redirect hota hai
- **🎨 Distraction Controls & Thumbnail Blur** — Hide Comments, Hide Recommended, Hide End Screens, Hide Live Chat, Hide Home Feed, Blur Thumbnails/Avatars/Intensity/Grayscale, Default Playback Speed, Hide Mic/Create/Notification buttons
- **🪄 Auto-PiP on Minimize** — Window minimize karne par automatic Picture-in-Picture trigger

## Windows 11 Features

- **Native Mica Material & Rounded Corners** — Windows 11 native window backdrop
- **Custom 36px Fluent Titlebar + Snap Layouts** — Back, Forward, Reload, Home, Focus (`Alt+F`), History (`Alt+H`), PiP, Mini Player, Pin, Settings + native Windows 11 Snap Layouts overlay
- **Always-on-Top Mini Player (`Ctrl+Shift+M`)** — Corner me floating 16:9 player with draggable top bar
- **System Tray Support & Global Media Keys** — Play/Pause, Next, Previous background me bhi kaam karte hain
- **Offline Fallback Page** — Internet jaane par auto-retry screen
- **Installer & Runtime Windows 11 Guard** — NSIS installer aur app startup dono `Build >= 22000` check karte hain

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Focus Controls Popup | `Alt+F` |
| Watch History & Dashboard | `Alt+H` |
| Mini Player (Always on Top) | `Ctrl+Shift+M` |
| Toggle Always on Top | `Ctrl+Shift+T` |
| YouTube Home | `Ctrl+H` |
| Back / Forward | `Alt+Left` / `Alt+Right` |
| Reload | `Ctrl+R` or `F5` |
| Zoom In / Out / Reset | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |
| App Settings | `Ctrl+,` |
| Developer Tools | `F12` |

## Direct Windows 11 Download

Latest `.exe` builds (Installer + Portable) are published automatically on **GitHub Releases** whenever a `v*` tag is pushed.

## Local Development & Build

```bash
npm install
npm run bundle:focus
npm run check
npm test
npm run build:win11
```
