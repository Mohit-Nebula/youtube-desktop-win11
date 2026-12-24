'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  app,
  BaseWindow,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  screen,
  session,
  shell,
  Tray,
  WebContentsView,
} = require('electron');

const {
  ConfigStore,
  ensureVisibleBounds,
  isAllowedYouTubeUrl,
} = require('./config-store');
const { FocusEngine } = require('./focus-engine');
const {
  buildCleanUserAgent,
  extractYouTubeUrlFromArgs,
  isAllowedInternalUrl,
  isAllowedOAuthPopupUrl,
  isSafeExternalUrl,
} = require('./url-policy');
const {
  getWindows11SupportMessage,
  isWindows11,
  parseWindowsBuild,
} = require('./windows-check');

const HOME_URL = 'https://www.youtube.com/';
const SUBSCRIPTIONS_URL = 'https://www.youtube.com/feed/subscriptions';
const HISTORY_URL = 'https://www.youtube.com/feed/history';
const WATCH_LATER_URL = 'https://www.youtube.com/playlist?list=WL';
const PARTITION = 'persist:youtube';
const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const FOCUS_DIR = path.join(__dirname, '..', 'focus');
const ICON_PATH = path.join(ASSETS_DIR, 'icon.ico');
const ICON_PNG_PATH = path.join(ASSETS_DIR, 'icon.png');
const TRAY_ICON_PATH = path.join(ASSETS_DIR, 'tray-icon.png');
const OFFLINE_PAGE = path.join(__dirname, 'offline.html');
const SETTINGS_PAGE = path.join(__dirname, 'settings.html');
const SETTINGS_PRELOAD = path.join(__dirname, 'settings-preload.js');
const TITLEBAR_PAGE = path.join(__dirname, 'titlebar.html');
const TITLEBAR_PRELOAD = path.join(__dirname, 'titlebar-preload.js');
const FOCUS_UI_PRELOAD = path.join(__dirname, 'focus-ui-preload.js');
const FOCUS_YT_PRELOAD = path.join(__dirname, 'focus-yt-preload.js');
const FOCUS_POPUP_PAGE = path.join(FOCUS_DIR, 'popup.html');
const FOCUS_HISTORY_PAGE = path.join(FOCUS_DIR, 'history.html');
const FOCUS_BLOCKED_PAGE = path.join(FOCUS_DIR, 'blocked.html');
const FOCUS_CONTENT_CSS_PATH = path.join(__dirname, 'focus-yt.css');

const TITLEBAR_HEIGHT = 36;
const MINI_PLAYER_WIDTH = 480;
const MINI_PLAYER_HEIGHT = 270 + TITLEBAR_HEIGHT;
const MINI_PLAYER_MARGIN = 20;

const YT_TAB_ID = 1;
const HISTORY_TAB_ID = 2;
const MAIN_WINDOW_ID = 1;
const HISTORY_WINDOW_ID = 2;

let focusContentCss = '';
try {
  focusContentCss = fs.readFileSync(FOCUS_CONTENT_CSS_PATH, 'utf8');
} catch {
  focusContentCss = '';
}

let configStore;
let focusEngine;
let mainWindow = null;
let titlebarView = null;
let youtubeView = null;
let settingsWindow = null;
let focusPopupWindow = null;
let focusHistoryWindow = null;
let tray = null;
let isQuitting = false;
let isMiniPlayer = false;
let isHtmlFullscreen = false;
let savedNormalState = null;
let saveBoundsTimer = null;
let injectedCssKey = null;
let cssInjectGeneration = 0;
let cssInFlight = false;
let lastInjectedUrl = '';
let lastTitlebarKey = '';

if (process.platform === 'win32') {
  app.setAppUserModelId('com.ytdesktop.win11');
}

function getConfigStore() {
  if (!configStore) {
    configStore = new ConfigStore(path.join(app.getPath('userData'), 'config.json'));
  }
  return configStore;
}

function getFocusEngine() {
  if (!focusEngine) {
    focusEngine = new FocusEngine(path.join(app.getPath('userData'), 'focus-storage.json'), {
      onStorageChanged: (changes) => broadcastFocusStorageChanges(changes),
      onStateChanged: () => pushTitlebarState(),
      onOpenHistory: (view) => openFocusHistoryWindow(view),
      onTriggerPip: () => triggerPipOnYouTube(),
    });
  }
  return focusEngine;
}

// Tune GPU rasterization & HW video decoding before app ready.
try {
  if (!getConfigStore().get('hardwareAcceleration')) {
    app.disableHardwareAcceleration();
  } else {
    app.commandLine.appendSwitch('enable-gpu-rasterization');
    app.commandLine.appendSwitch(
      'enable-features',
      'HardwareMediaKeyHandling,PlatformHEVCDecoderSupport,CanvasOopRasterization'
    );
  }
} catch {
  // Proceed with Electron defaults if userData isn't writable yet.
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', (_event, commandLine) => {
  const incomingUrl = extractYouTubeUrlFromArgs(commandLine);
  showMainWindow();
  if (incomingUrl && youtubeView && !youtubeView.webContents.isDestroyed()) {
    const redirected = getFocusEngine().shouldBlockShortsUrl(incomingUrl);
    youtubeView.webContents.loadURL(redirected || incomingUrl);
  }
});

function getYoutubeSession() {
  return session.fromPartition(PARTITION);
}

function getYoutubeWebContents() {
  if (!youtubeView || youtubeView.webContents.isDestroyed()) return null;
  return youtubeView.webContents;
}

function getAllFocusWebContents() {
  const targets = [];
  const ytWC = getYoutubeWebContents();
  if (ytWC) targets.push(ytWC);
  if (focusPopupWindow && !focusPopupWindow.isDestroyed()) {
    targets.push(focusPopupWindow.webContents);
  }
  if (focusHistoryWindow && !focusHistoryWindow.isDestroyed()) {
    targets.push(focusHistoryWindow.webContents);
  }
  return targets;
}

function broadcastFocusStorageChanges(changes) {
  if (!changes || typeof changes !== 'object') return;
  const ytWC = getYoutubeWebContents();
  const uiTargets = [];
  if (focusPopupWindow && !focusPopupWindow.isDestroyed()) {
    uiTargets.push(focusPopupWindow.webContents);
  }
  if (focusHistoryWindow && !focusHistoryWindow.isDestroyed()) {
    uiTargets.push(focusHistoryWindow.webContents);
  }

  for (const wc of uiTargets) {
    try {
      wc.send('focus:storage-changed', changes);
    } catch {
      // Ignore destroyed webContents
    }
  }

  if (ytWC) {
    // Skip broadcasting large history trees back into YouTube while videos play.
    const ytKeys = Object.keys(changes).filter((k) => k !== 'yt_focus_history');
    if (ytKeys.length > 0) {
      const filtered = {};
      for (const k of ytKeys) filtered[k] = changes[k];
      try {
        ytWC.send('focus:storage-changed', filtered);
      } catch {
        // Ignore destroyed webContents
      }
    }
  }
}

function sendFocusMessageToYouTube(msg) {
  const ytWC = getYoutubeWebContents();
  if (!ytWC) return false;
  try {
    ytWC.send('focus:runtime-message', msg);
    return true;
  } catch {
    return false;
  }
}

function triggerPipOnYouTube() {
  const ytWC = getYoutubeWebContents();
  if (!ytWC) return { status: 'no_tab' };
  const sent = sendFocusMessageToYouTube({ action: 'ENTER_PIP_NOW' });
  if (!sent) {
    runPlaybackCommand('pip');
  }
  return { status: 'ok' };
}

function buildFocusFileUrlMap() {
  const base = pathToFileURL(FOCUS_DIR).toString().replace(/\/?$/, '/');
  return {
    __base: base,
    'history.html': pathToFileURL(FOCUS_HISTORY_PAGE).toString(),
    'popup.html': pathToFileURL(FOCUS_POPUP_PAGE).toString(),
    'blocked.html': pathToFileURL(FOCUS_BLOCKED_PAGE).toString(),
    'icons/icon16.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'icon16.png')).toString(),
    'icons/icon48.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'icon48.png')).toString(),
    'icons/icon128.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'icon128.png')).toString(),
    'icons/focus16.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'focus16.png')).toString(),
    'icons/focus48.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'focus48.png')).toString(),
    'icons/focus128.png': pathToFileURL(path.join(FOCUS_DIR, 'icons', 'focus128.png')).toString(),
  };
}

function getStartUrl(argv) {
  const cliUrl = extractYouTubeUrlFromArgs(argv);
  if (cliUrl) return cliUrl;
  const store = getConfigStore();
  if (store.get('restoreLastUrl')) {
    const last = store.get('lastUrl');
    if (isAllowedYouTubeUrl(last)) return last;
  }
  return HOME_URL;
}

function createWindowIcon() {
  const primary = nativeImage.createFromPath(
    process.platform === 'win32' ? ICON_PATH : ICON_PNG_PATH
  );
  return primary.isEmpty() ? undefined : primary;
}

function createTrayIcon() {
  const icon = nativeImage.createFromPath(TRAY_ICON_PATH);
  if (!icon.isEmpty()) return icon;
  return nativeImage.createFromPath(ICON_PNG_PATH);
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const { width, height } = mainWindow.getContentBounds();
  const barHeight = isHtmlFullscreen ? 0 : TITLEBAR_HEIGHT;

  if (titlebarView && !titlebarView.webContents.isDestroyed()) {
    titlebarView.setBounds({ x: 0, y: 0, width, height: barHeight });
  }
  if (youtubeView && !youtubeView.webContents.isDestroyed()) {
    youtubeView.setBounds({
      x: 0,
      y: barHeight,
      width,
      height: Math.max(0, height - barHeight),
    });
  }
}

function pushTitlebarState(force = false) {
  if (!titlebarView || titlebarView.webContents.isDestroyed()) return;
  const wc = getYoutubeWebContents();
  const title = wc ? wc.getTitle() || 'YouTube' : 'YouTube';
  const navHistory = wc ? wc.navigationHistory : null;
  const canGoBack = navHistory ? navHistory.canGoBack() : Boolean(wc?.canGoBack());
  const canGoForward = navHistory ? navHistory.canGoForward() : Boolean(wc?.canGoForward());
  const alwaysOnTop = isMiniPlayer ? true : Boolean(getConfigStore().get('alwaysOnTop'));
  const focus = getFocusEngine().getSummary();
  const key = `${title}|${canGoBack}|${canGoForward}|${isMiniPlayer}|${alwaysOnTop}|${focus.strictMode}|${focus.timerRunning}|${focus.timerBlocked}|${focus.timerRemainingSeconds}|${focus.pomodoroActive}|${focus.pomodoroPhase}|${focus.pomodoroRemainingSeconds}`;
  if (!force && key === lastTitlebarKey) return;
  lastTitlebarKey = key;

  try {
    titlebarView.webContents.send('titlebar:state', {
      title,
      canGoBack,
      canGoForward,
      isMiniPlayer,
      alwaysOnTop,
      focus,
    });
  } catch {
    // Ignore transient teardown
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  getFocusEngine().setYouTubeActive(true);
}

function toggleMainWindowVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
    getFocusEngine().setYouTubeActive(false);
  } else {
    showMainWindow();
  }
}

function navigateTo(url) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }
  showMainWindow();
  const wc = getYoutubeWebContents();
  if (wc) {
    const redirected = getFocusEngine().shouldBlockShortsUrl(url);
    wc.loadURL(redirected || url);
  }
}

function runPlaybackCommand(action) {
  const wc = getYoutubeWebContents();
  if (!wc) return;
  const scripts = {
    togglePlay: `(() => {
      const video = document.querySelector('video');
      if (!video) return false;
      if (video.paused) { video.play().catch(() => {}); } else { video.pause(); }
      return true;
    })()`,
    next: `(() => {
      const btn = document.querySelector('.ytp-next-button');
      if (btn) { btn.click(); return true; }
      return false;
    })()`,
    prev: `(() => {
      const video = document.querySelector('video');
      if (video && video.currentTime > 4) { video.currentTime = 0; return true; }
      const btn = document.querySelector('.ytp-prev-button');
      if (btn) { btn.click(); return true; }
      window.history.back();
      return true;
    })()`,
    mute: `(() => {
      const btn = document.querySelector('.ytp-mute-button');
      if (btn) { btn.click(); return true; }
      const video = document.querySelector('video');
      if (video) { video.muted = !video.muted; return true; }
      return false;
    })()`,
    pip: `(() => {
      const video = document.querySelector('video');
      if (!video || !document.pictureInPictureEnabled) return false;
      if (document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
      } else {
        video.requestPictureInPicture().catch(() => {});
      }
      return true;
    })()`,
  };
  const code = scripts[action];
  if (code) {
    wc.executeJavaScript(code, true).catch(() => {});
  }
}

function scheduleSaveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed() || isMiniPlayer) return;
  clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed() || isMiniPlayer) return;
    if (mainWindow.isMinimized()) return;
    const isMaximized = mainWindow.isMaximized();
    const bounds = isMaximized ? mainWindow.getNormalBounds() : mainWindow.getBounds();
    getConfigStore().update({ windowBounds: bounds, isMaximized });
  }, 400);
}

function setAlwaysOnTop(enabled) {
  const value = Boolean(enabled);
  getConfigStore().set('alwaysOnTop', value);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(value, 'floating');
  }
  refreshMenus();
  pushTitlebarState();
}

function toggleMiniPlayer() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const store = getConfigStore();

  if (!isMiniPlayer) {
    savedNormalState = {
      bounds: mainWindow.isMaximized() ? mainWindow.getNormalBounds() : mainWindow.getBounds(),
      isMaximized: mainWindow.isMaximized(),
      alwaysOnTop: store.get('alwaysOnTop'),
    };
    isMiniPlayer = true;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);

    const display = screen.getDisplayMatching(savedNormalState.bounds);
    const area = display.workArea;
    mainWindow.setMinimumSize(320, 180 + TITLEBAR_HEIGHT);
    mainWindow.setBounds({
      x: Math.round(area.x + area.width - MINI_PLAYER_WIDTH - MINI_PLAYER_MARGIN),
      y: Math.round(area.y + area.height - MINI_PLAYER_HEIGHT - MINI_PLAYER_MARGIN),
      width: MINI_PLAYER_WIDTH,
      height: MINI_PLAYER_HEIGHT,
    });
    mainWindow.setAlwaysOnTop(true, 'floating');
    showMainWindow();
  } else {
    isMiniPlayer = false;
    mainWindow.setMinimumSize(460, 320);
    const restore = savedNormalState;
    savedNormalState = null;

    if (restore) {
      const safeBounds = ensureVisibleBounds(restore.bounds, screen.getAllDisplays());
      mainWindow.setBounds(safeBounds);
      mainWindow.setAlwaysOnTop(Boolean(restore.alwaysOnTop), 'floating');
      if (restore.isMaximized) mainWindow.maximize();
    } else {
      mainWindow.setAlwaysOnTop(store.get('alwaysOnTop'), 'floating');
    }
  }

  layoutViews();
  refreshMenus();
  pushTitlebarState();
}

function adjustZoom(delta) {
  const wc = getYoutubeWebContents();
  if (!wc) return;
  const current = wc.getZoomFactor();
  const next = delta === 0 ? 1.0 : Math.min(Math.max(Number((current + delta).toFixed(2)), 0.5), 2.5);
  wc.setZoomFactor(next);
  getConfigStore().set('zoomFactor', next);
}

function registerGlobalMediaKeys() {
  globalShortcut.unregisterAll();
  if (!getConfigStore().get('mediaKeysEnabled')) return;

  const mappings = [
    ['MediaPlayPause', () => runPlaybackCommand('togglePlay')],
    ['MediaNextTrack', () => runPlaybackCommand('next')],
    ['MediaPreviousTrack', () => runPlaybackCommand('prev')],
  ];
  for (const [accelerator, handler] of mappings) {
    try {
      globalShortcut.register(accelerator, handler);
    } catch {
      // Another app may hold the key
    }
  }
}

function applyLoginItemSettings(openAtLogin) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(openAtLogin),
      args: getConfigStore().get('startMinimized') ? ['--minimized'] : [],
    });
  } catch {
    // Restricted or non-packaged environment
  }
}

function openFocusPopup() {
  if (focusPopupWindow && !focusPopupWindow.isDestroyed()) {
    focusPopupWindow.show();
    focusPopupWindow.focus();
    return;
  }

  let x;
  let y;
  if (mainWindow && !mainWindow.isDestroyed()) {
    const mb = mainWindow.getBounds();
    x = Math.round(mb.x + mb.width - 440);
    y = Math.round(mb.y + TITLEBAR_HEIGHT + 8);
  }

  focusPopupWindow = new BrowserWindow({
    width: 426,
    height: 700,
    minWidth: 416,
    minHeight: 520,
    x,
    y,
    resizable: true,
    minimizable: false,
    maximizable: false,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
    title: 'YouTube Focus & Tracker',
    backgroundColor: '#000000',
    backgroundMaterial: 'mica',
    roundedCorners: true,
    icon: createWindowIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: FOCUS_UI_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  focusPopupWindow.setMenu(null);
  focusPopupWindow.loadFile(FOCUS_POPUP_PAGE);
  focusPopupWindow.on('closed', () => {
    focusPopupWindow = null;
  });
}

function openFocusHistoryWindow(view = 'today') {
  const hashMap = { past: 'past-days', settings: 'settings' };
  const hash = hashMap[view] || '';

  if (focusHistoryWindow && !focusHistoryWindow.isDestroyed()) {
    if (hash) {
      focusHistoryWindow.loadFile(FOCUS_HISTORY_PAGE, { hash });
    } else {
      focusHistoryWindow.loadFile(FOCUS_HISTORY_PAGE);
    }
    focusHistoryWindow.show();
    focusHistoryWindow.focus();
    return;
  }

  focusHistoryWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 720,
    minHeight: 520,
    title: 'Focus Dashboard, Watch History & Settings',
    backgroundColor: '#0a0a0a',
    backgroundMaterial: 'mica',
    roundedCorners: true,
    icon: createWindowIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: FOCUS_UI_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  focusHistoryWindow.setMenu(null);
  if (hash) {
    focusHistoryWindow.loadFile(FOCUS_HISTORY_PAGE, { hash });
  } else {
    focusHistoryWindow.loadFile(FOCUS_HISTORY_PAGE);
  }
  focusHistoryWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedYouTubeUrl(url)) {
      navigateTo(url);
      return { action: 'deny' };
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  focusHistoryWindow.on('closed', () => {
    focusHistoryWindow = null;
  });
}

function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 540,
    height: 660,
    minWidth: 440,
    minHeight: 500,
    resizable: true,
    minimizable: false,
    maximizable: false,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
    modal: false,
    title: 'Settings — YouTube Desktop (Windows 11)',
    backgroundColor: '#0f0f11',
    backgroundMaterial: 'mica',
    roundedCorners: true,
    icon: createWindowIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: SETTINGS_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  settingsWindow.setMenu(null);
  settingsWindow.loadFile(SETTINGS_PAGE);
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function buildAppMenuTemplate() {
  const store = getConfigStore();
  return [
    {
      label: 'File',
      submenu: [
        { label: 'Home', accelerator: 'CmdOrCtrl+H', click: () => navigateTo(HOME_URL) },
        { label: 'Subscriptions', click: () => navigateTo(SUBSCRIPTIONS_URL) },
        { label: 'History', click: () => navigateTo(HISTORY_URL) },
        { label: 'Watch Later', click: () => navigateTo(WATCH_LATER_URL) },
        { type: 'separator' },
        { label: 'App Settings…', accelerator: 'CmdOrCtrl+,', click: openSettingsWindow },
        { type: 'separator' },
        {
          label: 'Quit YouTube Desktop',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: 'Focus',
      submenu: [
        { label: 'Focus Controls Popup', accelerator: 'Alt+F', click: openFocusPopup },
        { label: 'Watch History & Dashboard', accelerator: 'Alt+H', click: () => openFocusHistoryWindow('today') },
        { label: 'Past Days Watch History', click: () => openFocusHistoryWindow('past') },
        { label: 'Focus Settings', click: () => openFocusHistoryWindow('settings') },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Back',
          accelerator: 'Alt+Left',
          click: () => {
            const wc = getYoutubeWebContents();
            if (wc?.canGoBack()) wc.goBack();
          },
        },
        {
          label: 'Forward',
          accelerator: 'Alt+Right',
          click: () => {
            const wc = getYoutubeWebContents();
            if (wc?.canGoForward()) wc.goForward();
          },
        },
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => getYoutubeWebContents()?.reload() },
        {
          label: 'Force Reload',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => getYoutubeWebContents()?.reloadIgnoringCache(),
        },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: () => adjustZoom(0.1) },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => adjustZoom(-0.1) },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', click: () => adjustZoom(0) },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        {
          label: 'Copy Current URL',
          accelerator: 'CmdOrCtrl+Shift+C',
          click: () => {
            const url = getYoutubeWebContents()?.getURL();
            if (url) clipboard.writeText(url);
          },
        },
        {
          label: 'Open in Default Browser',
          click: () => {
            const url = getYoutubeWebContents()?.getURL();
            if (isSafeExternalUrl(url)) shell.openExternal(url);
          },
        },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        { label: 'Play / Pause', click: () => runPlaybackCommand('togglePlay') },
        { label: 'Next Video', click: () => runPlaybackCommand('next') },
        { label: 'Previous / Restart', click: () => runPlaybackCommand('prev') },
        { label: 'Mute / Unmute', click: () => runPlaybackCommand('mute') },
        { label: 'Picture in Picture', click: () => runPlaybackCommand('pip') },
      ],
    },
    {
      label: 'Window',
      submenu: [
        {
          label: 'Mini Player (Always on Top)',
          type: 'checkbox',
          checked: isMiniPlayer,
          accelerator: 'CmdOrCtrl+Shift+M',
          click: toggleMiniPlayer,
        },
        {
          label: 'Always on Top',
          type: 'checkbox',
          checked: isMiniPlayer ? true : store.get('alwaysOnTop'),
          accelerator: 'CmdOrCtrl+Shift+T',
          click: (item) => {
            if (isMiniPlayer) {
              toggleMiniPlayer();
              return;
            }
            setAlwaysOnTop(item.checked);
          },
        },
        { type: 'separator' },
        {
          label: 'Hide to Tray',
          click: () => {
            mainWindow?.hide();
            getFocusEngine().setYouTubeActive(false);
          },
        },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'App Settings', click: openSettingsWindow },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'F12',
          click: () => getYoutubeWebContents()?.toggleDevTools(),
        },
        { type: 'separator' },
        { label: 'Open YouTube Help', click: () => shell.openExternal('https://support.google.com/youtube') },
      ],
    },
  ];
}

function buildTrayMenuTemplate() {
  const store = getConfigStore();
  const visible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
  return [
    { label: visible ? 'Hide YouTube' : 'Show YouTube', click: toggleMainWindowVisibility },
    { type: 'separator' },
    { label: 'Focus Controls (Alt+F)', click: openFocusPopup },
    { label: 'Watch History & Dashboard (Alt+H)', click: () => openFocusHistoryWindow('today') },
    { type: 'separator' },
    { label: 'Play / Pause', click: () => runPlaybackCommand('togglePlay') },
    { label: 'Next Video', click: () => runPlaybackCommand('next') },
    { label: 'Previous / Restart', click: () => runPlaybackCommand('prev') },
    { type: 'separator' },
    {
      label: 'Mini Player (Always on Top)',
      type: 'checkbox',
      checked: isMiniPlayer,
      click: toggleMiniPlayer,
    },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: isMiniPlayer ? true : store.get('alwaysOnTop'),
      click: (item) => {
        if (isMiniPlayer) {
          toggleMiniPlayer();
          return;
        }
        setAlwaysOnTop(item.checked);
      },
    },
    { type: 'separator' },
    { label: 'Home', click: () => navigateTo(HOME_URL) },
    { label: 'Subscriptions', click: () => navigateTo(SUBSCRIPTIONS_URL) },
    { label: 'App Settings…', click: openSettingsWindow },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ];
}

function refreshMenus() {
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenuTemplate()));
  if (tray) {
    tray.setContextMenu(Menu.buildFromTemplate(buildTrayMenuTemplate()));
  }
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('YouTube Desktop — Focus & Tracker (Windows 11)');
  tray.setContextMenu(Menu.buildFromTemplate(buildTrayMenuTemplate()));
  tray.on('click', toggleMainWindowVisibility);
  tray.on('double-click', showMainWindow);
}

function setupSessionPermissions() {
  const ytSession = getYoutubeSession();
  const allowedPermissions = new Set([
    'fullscreen',
    'media',
    'mediaKeySystem',
    'notifications',
    'clipboard-sanitized-write',
  ]);
  ytSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });
}

async function injectFocusCssIfYouTube(ytWC) {
  if (!focusContentCss || ytWC.isDestroyed()) return;
  const currentUrl = ytWC.getURL() || '';
  if (!isAllowedYouTubeUrl(currentUrl)) {
    cssInjectGeneration += 1;
    injectedCssKey = null;
    cssInFlight = false;
    lastInjectedUrl = currentUrl;
    return;
  }
  if (cssInFlight) return;
  if (injectedCssKey && lastInjectedUrl === currentUrl) return;
  if (injectedCssKey && currentUrl.startsWith('https://www.youtube.com') && lastInjectedUrl.startsWith('https://www.youtube.com')) {
    return;
  }

  const gen = ++cssInjectGeneration;
  cssInFlight = true;
  try {
    const key = await ytWC.insertCSS(focusContentCss, { cssOrigin: 'user' });
    if (gen === cssInjectGeneration) {
      injectedCssKey = key;
      lastInjectedUrl = currentUrl;
    }
  } catch {
    // Ignore transient navigation errors
  } finally {
    if (gen === cssInjectGeneration) {
      cssInFlight = false;
    }
  }
}

function createMainWindow() {
  const store = getConfigStore();
  const safeBounds = ensureVisibleBounds(store.get('windowBounds'), screen.getAllDisplays());
  const startMinimized =
    store.get('startMinimized') || process.argv.includes('--minimized');
  const startUrl = getStartUrl(process.argv);

  mainWindow = new BaseWindow({
    ...safeBounds,
    minWidth: 520,
    minHeight: 340,
    show: false,
    title: 'YouTube',
    backgroundColor: '#0f0f11',
    backgroundMaterial: 'mica',
    roundedCorners: true,
    icon: createWindowIcon(),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#141417',
      symbolColor: '#f3f3f6',
      height: TITLEBAR_HEIGHT,
    },
    autoHideMenuBar: true,
    alwaysOnTop: store.get('alwaysOnTop'),
  });

  // 1) Isolated local Windows 11 Fluent titlebar view.
  titlebarView = new WebContentsView({
    webPreferences: {
      preload: TITLEBAR_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  titlebarView.setBackgroundColor('#141417');
  titlebarView.webContents.loadFile(TITLEBAR_PAGE);

  // 2) Isolated YouTube view running Focus content script cleanly in isolated world.
  youtubeView = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      preload: FOCUS_YT_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });
  youtubeView.setBackgroundColor('#0f0f11');

  const ytWC = youtubeView.webContents;
  ytWC.setUserAgent(buildCleanUserAgent(ytWC.getUserAgent()));

  mainWindow.contentView.addChildView(titlebarView);
  mainWindow.contentView.addChildView(youtubeView);
  layoutViews();

  mainWindow.on('resize', () => {
    layoutViews();
    scheduleSaveWindowState();
  });
  mainWindow.on('move', scheduleSaveWindowState);
  mainWindow.on('maximize', layoutViews);
  mainWindow.on('unmaximize', layoutViews);
  mainWindow.on('show', () => {
    getFocusEngine().setYouTubeActive(true);
    refreshMenus();
  });
  mainWindow.on('hide', () => {
    getFocusEngine().setYouTubeActive(false);
    refreshMenus();
  });
  mainWindow.on('minimize', () => {
    const settings = getFocusEngine().storageGet('yt_focus_settings').yt_focus_settings;
    if (settings?.autoPipOnTabSwitch) {
      sendFocusMessageToYouTube({ action: 'AUTO_PIP_TRIGGER', reason: 'minimize' });
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && getConfigStore().get('closeToTray')) {
      event.preventDefault();
      mainWindow.hide();
      getFocusEngine().setYouTubeActive(false);
      refreshMenus();
      return;
    }
    scheduleSaveWindowState();
  });

  mainWindow.on('closed', () => {
    getFocusEngine().setYouTubeActive(false);
    mainWindow = null;
    titlebarView = null;
    youtubeView = null;
  });

  ytWC.on('dom-ready', () => {
    injectFocusCssIfYouTube(ytWC);
  });

  ytWC.on('page-title-updated', (_event, title) => {
    const cleanTitle = title || 'YouTube';
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(cleanTitle);
    }
    pushTitlebarState();
  });

  ytWC.on('did-navigate', (_event, url) => {
    cssInjectGeneration += 1;
    cssInFlight = false;
    injectedCssKey = null;
    lastInjectedUrl = '';
    injectFocusCssIfYouTube(ytWC);
    if (isAllowedYouTubeUrl(url)) {
      getConfigStore().set('lastUrl', url);
    }
    pushTitlebarState();
  });

  ytWC.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (!isMainFrame) return;
    const redirected = getFocusEngine().shouldBlockShortsUrl(url);
    if (redirected) {
      ytWC.loadURL(redirected);
      return;
    }
    if (isAllowedYouTubeUrl(url)) {
      getConfigStore().set('lastUrl', url);
    }
    pushTitlebarState();
  });

  ytWC.on('did-finish-load', () => {
    ytWC.setZoomFactor(getConfigStore().get('zoomFactor'));
    injectFocusCssIfYouTube(ytWC);
    pushTitlebarState();
  });

  ytWC.on('enter-html-full-screen', () => {
    isHtmlFullscreen = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(true);
    }
    layoutViews();
  });

  ytWC.on('leave-html-full-screen', () => {
    isHtmlFullscreen = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(false);
    }
    layoutViews();
  });

  ytWC.on('will-navigate', (event, url) => {
    if (url.startsWith(pathToFileURL(OFFLINE_PAGE).toString())) return;
    if (url.startsWith(pathToFileURL(FOCUS_BLOCKED_PAGE).toString())) return;
    const redirected = getFocusEngine().shouldBlockShortsUrl(url);
    if (redirected) {
      event.preventDefault();
      ytWC.loadURL(redirected);
      return;
    }
    if (isAllowedInternalUrl(url)) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
  });

  ytWC.setWindowOpenHandler(({ url }) => {
    if (isAllowedOAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#0f0f11',
          roundedCorners: true,
          icon: createWindowIcon(),
          webPreferences: {
            partition: PARTITION,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (isAllowedYouTubeUrl(url)) {
      const redirected = getFocusEngine().shouldBlockShortsUrl(url);
      ytWC.loadURL(redirected || url);
      return { action: 'deny' };
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  ytWC.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith('file://')) return;
    const retryTarget = isAllowedYouTubeUrl(validatedURL) ? validatedURL : HOME_URL;
    ytWC.loadFile(OFFLINE_PAGE, {
      query: {
        url: retryTarget,
        code: errorDescription || String(errorCode),
      },
    });
  });

  ytWC.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' && !input.control && !input.alt) {
      event.preventDefault();
      ytWC.reload();
    } else if (input.key === 'F12') {
      event.preventDefault();
      ytWC.toggleDevTools();
    } else if (input.alt && input.key === 'ArrowLeft') {
      event.preventDefault();
      if (ytWC.canGoBack()) ytWC.goBack();
    } else if (input.alt && input.key === 'ArrowRight') {
      event.preventDefault();
      if (ytWC.canGoForward()) ytWC.goForward();
    } else if (input.alt && input.key.toLowerCase() === 'f' && !input.control) {
      event.preventDefault();
      openFocusPopup();
    } else if (input.alt && input.key.toLowerCase() === 'h' && !input.control) {
      event.preventDefault();
      openFocusHistoryWindow('today');
    } else if (input.control && input.shift && input.key.toLowerCase() === 'm') {
      event.preventDefault();
      toggleMiniPlayer();
    } else if (input.control && input.shift && input.key.toLowerCase() === 't') {
      event.preventDefault();
      if (isMiniPlayer) {
        toggleMiniPlayer();
      } else {
        setAlwaysOnTop(!getConfigStore().get('alwaysOnTop'));
      }
    } else if (input.control && input.key === ',') {
      event.preventDefault();
      openSettingsWindow();
    } else if (input.control && input.key.toLowerCase() === 'h' && !input.shift) {
      event.preventDefault();
      navigateTo(HOME_URL);
    }
  });

  const redirectedStart = getFocusEngine().shouldBlockShortsUrl(startUrl);
  ytWC.loadURL(redirectedStart || startUrl);

  if (store.get('isMaximized') && !startMinimized) {
    mainWindow.maximize();
  }
  if (!startMinimized) {
    let shown = false;
    const reveal = () => {
      if (shown || !mainWindow || mainWindow.isDestroyed()) return;
      shown = true;
      mainWindow.show();
      getFocusEngine().setYouTubeActive(true);
      pushTitlebarState(true);
    };
    titlebarView.webContents.once('did-finish-load', reveal);
    setTimeout(reveal, 120);
  }
  refreshMenus();
  pushTitlebarState(true);
}

function registerIpcHandlers() {
  const assertTitlebarSender = (event) => {
    if (!titlebarView || titlebarView.webContents.isDestroyed()) {
      throw new Error('Unauthorized IPC sender');
    }
    if (event.sender !== titlebarView.webContents) {
      throw new Error('Unauthorized IPC sender');
    }
  };

  const assertSettingsSender = (event) => {
    if (!settingsWindow || settingsWindow.isDestroyed()) {
      throw new Error('Unauthorized IPC sender');
    }
    if (event.sender !== settingsWindow.webContents) {
      throw new Error('Unauthorized IPC sender');
    }
  };

  const assertFocusSender = (event) => {
    const allowed = getAllFocusWebContents();
    if (!allowed.includes(event.sender)) {
      throw new Error('Unauthorized Focus IPC sender');
    }
  };

  ipcMain.handle('titlebar:get-state', (event) => {
    assertTitlebarSender(event);
    const wc = getYoutubeWebContents();
    return {
      title: wc ? wc.getTitle() || 'YouTube' : 'YouTube',
      canGoBack: Boolean(wc?.canGoBack()),
      canGoForward: Boolean(wc?.canGoForward()),
      isMiniPlayer,
      alwaysOnTop: isMiniPlayer ? true : Boolean(getConfigStore().get('alwaysOnTop')),
      focus: getFocusEngine().getSummary(),
    };
  });

  ipcMain.on('titlebar:action', (event, action) => {
    assertTitlebarSender(event);
    const wc = getYoutubeWebContents();
    switch (action) {
      case 'back':
        if (wc?.canGoBack()) wc.goBack();
        break;
      case 'forward':
        if (wc?.canGoForward()) wc.goForward();
        break;
      case 'reload':
        wc?.reload();
        break;
      case 'home':
        navigateTo(HOME_URL);
        break;
      case 'focus':
        openFocusPopup();
        break;
      case 'history':
        openFocusHistoryWindow('today');
        break;
      case 'pip':
        runPlaybackCommand('pip');
        break;
      case 'mini':
        toggleMiniPlayer();
        break;
      case 'pin':
        if (isMiniPlayer) {
          toggleMiniPlayer();
        } else {
          setAlwaysOnTop(!getConfigStore().get('alwaysOnTop'));
        }
        break;
      case 'settings':
        openSettingsWindow();
        break;
      default:
        break;
    }
  });

  // Focus extension IPC handlers
  ipcMain.on('focus:get-file-urls', (event) => {
    if (
      focusPopupWindow && !focusPopupWindow.isDestroyed() && event.sender === focusPopupWindow.webContents ||
      focusHistoryWindow && !focusHistoryWindow.isDestroyed() && event.sender === focusHistoryWindow.webContents
    ) {
      event.returnValue = buildFocusFileUrlMap();
      return;
    }
    event.returnValue = {};
  });

  ipcMain.handle('focus:storage-get', (event, keys) => {
    assertFocusSender(event);
    return getFocusEngine().storageGet(keys);
  });

  ipcMain.handle('focus:storage-set', (event, items) => {
    assertFocusSender(event);
    getFocusEngine().storageSet(items);
    return true;
  });

  ipcMain.handle('focus:storage-remove', (event, keys) => {
    assertFocusSender(event);
    getFocusEngine().storageRemove(keys);
    return true;
  });

  ipcMain.handle('focus:runtime-message', (event, msg) => {
    assertFocusSender(event);
    return getFocusEngine().handleMessage(msg);
  });

  ipcMain.on('focus:port-connect', (event, name) => {
    if (!getAllFocusWebContents().includes(event.sender)) return;
    if (name === 'yt_focus_heartbeat') {
      getFocusEngine().setYouTubeActive(true);
    }
  });

  ipcMain.on('focus:port-disconnect', (event, name) => {
    if (!getAllFocusWebContents().includes(event.sender)) return;
    if (name === 'yt_focus_heartbeat' && (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible())) {
      getFocusEngine().setYouTubeActive(false);
    }
  });

  ipcMain.handle('focus:tabs-query', (event, queryInfo) => {
    assertFocusSender(event);
    const tabs = [];
    const ytWC = getYoutubeWebContents();
    const ytUrl = ytWC ? ytWC.getURL() : HOME_URL;
    const ytTab = {
      id: YT_TAB_ID,
      windowId: MAIN_WINDOW_ID,
      active: true,
      audible: Boolean(ytWC?.isCurrentlyAudible()),
      url: ytUrl,
      title: ytWC ? ytWC.getTitle() : 'YouTube',
      index: 0,
    };

    const histTab = focusHistoryWindow && !focusHistoryWindow.isDestroyed()
      ? {
          id: HISTORY_TAB_ID,
          windowId: HISTORY_WINDOW_ID,
          active: true,
          url: focusHistoryWindow.webContents.getURL(),
          title: 'Focus Dashboard',
          index: 0,
        }
      : null;

    const urlFilter = queryInfo?.url;
    const matchUrl = (url, pattern) => {
      if (!pattern) return true;
      const list = Array.isArray(pattern) ? pattern : [pattern];
      return list.some((p) => {
        if (typeof p !== 'string') return false;
        if (p.includes('youtube.com/watch')) return url.includes('youtube.com/watch');
        if (p.includes('youtube.com')) return url.includes('youtube.com');
        if (p.includes('open.spotify.com')) return url.includes('open.spotify.com');
        return url.startsWith(p.replace(/\*+$/, ''));
      });
    };

    if (matchUrl(ytTab.url, urlFilter)) tabs.push(ytTab);
    if (histTab && matchUrl(histTab.url, urlFilter)) tabs.push(histTab);
    return tabs;
  });

  ipcMain.handle('focus:tabs-create', (event, opts) => {
    assertFocusSender(event);
    const url = opts?.url || '';
    if (url.includes('history.html')) {
      const view = url.includes('#past-days')
        ? 'past'
        : url.includes('#settings')
          ? 'settings'
          : 'today';
      openFocusHistoryWindow(view);
      return { id: HISTORY_TAB_ID, windowId: HISTORY_WINDOW_ID, url };
    }
    if (url.includes('blocked.html')) {
      getYoutubeWebContents()?.loadFile(FOCUS_BLOCKED_PAGE);
      showMainWindow();
      return { id: YT_TAB_ID, windowId: MAIN_WINDOW_ID, url };
    }
    if (isAllowedYouTubeUrl(url)) {
      navigateTo(url);
      return { id: YT_TAB_ID, windowId: MAIN_WINDOW_ID, url };
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { id: -1, url };
  });

  ipcMain.handle('focus:tabs-update', (event, { tabId, props }) => {
    assertFocusSender(event);
    const url = props?.url || '';
    if (tabId === HISTORY_TAB_ID || url.includes('history.html')) {
      const view = url.includes('#past-days')
        ? 'past'
        : url.includes('#settings')
          ? 'settings'
          : 'today';
      openFocusHistoryWindow(view);
      return { id: HISTORY_TAB_ID, windowId: HISTORY_WINDOW_ID };
    }
    if (url.includes('blocked.html')) {
      getYoutubeWebContents()?.loadFile(FOCUS_BLOCKED_PAGE);
      showMainWindow();
      return { id: YT_TAB_ID, windowId: MAIN_WINDOW_ID };
    }
    if (url && isAllowedYouTubeUrl(url)) {
      navigateTo(url);
    } else if (props?.active) {
      showMainWindow();
    }
    return { id: YT_TAB_ID, windowId: MAIN_WINDOW_ID };
  });

  ipcMain.handle('focus:tabs-get-current', (event) => {
    assertFocusSender(event);
    if (focusHistoryWindow && !focusHistoryWindow.isDestroyed() && event.sender === focusHistoryWindow.webContents) {
      return { id: HISTORY_TAB_ID, windowId: HISTORY_WINDOW_ID };
    }
    return { id: YT_TAB_ID, windowId: MAIN_WINDOW_ID };
  });

  ipcMain.handle('focus:tabs-remove', (event, tabIds) => {
    assertFocusSender(event);
    const ids = Array.isArray(tabIds) ? tabIds : [tabIds];
    if (ids.includes(HISTORY_TAB_ID) && focusHistoryWindow && !focusHistoryWindow.isDestroyed()) {
      focusHistoryWindow.close();
      return true;
    }
    // Returning from blocked.html back to YouTube home (or hide window if still blocked)
    const ytWC = getYoutubeWebContents();
    if (ytWC) {
      const locked = getFocusEngine().isStrictlyLocked();
      if (locked && !getFocusEngine().getSummary().timerBlocked) {
        ytWC.loadURL(HOME_URL);
      } else if (getFocusEngine().getSummary().timerBlocked) {
        mainWindow?.hide();
        getFocusEngine().setYouTubeActive(false);
      } else {
        ytWC.loadURL(HOME_URL);
      }
    }
    return true;
  });

  ipcMain.handle('focus:windows-update', (event, { windowId, info }) => {
    assertFocusSender(event);
    const target = windowId === HISTORY_WINDOW_ID ? focusHistoryWindow : mainWindow;
    if (target && !target.isDestroyed() && info?.focused) {
      if (target.isMinimized()) target.restore();
      target.show();
      target.focus();
    }
    return { id: windowId };
  });

  // App Settings IPC handlers
  ipcMain.handle('settings:get', (event) => {
    assertSettingsSender(event);
    return getConfigStore().getAll();
  });

  ipcMain.handle('settings:save', (event, patch) => {
    assertSettingsSender(event);
    const updated = getConfigStore().update(patch);
    if (mainWindow && !mainWindow.isDestroyed() && !isMiniPlayer) {
      mainWindow.setAlwaysOnTop(updated.alwaysOnTop, 'floating');
    }
    registerGlobalMediaKeys();
    applyLoginItemSettings(updated.openAtLogin);
    refreshMenus();
    pushTitlebarState();
    return updated;
  });

  ipcMain.handle('settings:reset', (event) => {
    assertSettingsSender(event);
    const defaults = getConfigStore().reset();
    if (mainWindow && !mainWindow.isDestroyed() && !isMiniPlayer) {
      mainWindow.setAlwaysOnTop(defaults.alwaysOnTop, 'floating');
    }
    registerGlobalMediaKeys();
    applyLoginItemSettings(defaults.openAtLogin);
    refreshMenus();
    pushTitlebarState();
    return defaults;
  });

  ipcMain.handle('settings:app-info', (event) => {
    assertSettingsSender(event);
    const parsed = parseWindowsBuild(os.release());
    return {
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      platform: process.platform,
      osLabel: parsed ? `Windows 11 (Build ${parsed.build})` : os.release(),
    };
  });

  ipcMain.handle('settings:clear-cache', async (event) => {
    assertSettingsSender(event);
    await getYoutubeSession().clearCache();
    return { ok: true };
  });

  ipcMain.on('settings:close', (event) => {
    assertSettingsSender(event);
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
  });
}

app.whenReady().then(() => {
  if (!isWindows11(process.platform, os.release())) {
    dialog.showErrorBox(
      'Windows 11 Required',
      getWindows11SupportMessage(process.platform, os.release())
    );
    isQuitting = true;
    app.quit();
    return;
  }

  nativeTheme.themeSource = 'dark';
  setupSessionPermissions();

  // Warm DNS + TLS sockets immediately so YouTube starts painting faster.
  const ytSession = getYoutubeSession();
  try {
    ytSession.preconnect({ url: 'https://www.youtube.com', numSockets: 4 });
    ytSession.preconnect({ url: 'https://i.ytimg.com', numSockets: 4 });
    ytSession.preconnect({ url: 'https://www.gstatic.com', numSockets: 2 });
    ytSession.preconnect({ url: 'https://fonts.gstatic.com', numSockets: 2 });
  } catch {
    // Ignore preconnect failures on restricted networks
  }

  registerIpcHandlers();
  getFocusEngine().start();
  createMainWindow();

  // Defer non-critical desktop integration until after initial navigation kicks off.
  setImmediate(() => {
    createTray();
    refreshMenus();
    registerGlobalMediaKeys();
    applyLoginItemSettings(getConfigStore().get('openAtLogin'));
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  clearTimeout(saveBoundsTimer);
  if (focusEngine) focusEngine.stop();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (!getConfigStore().get('closeToTray')) {
    app.quit();
  }
});
