'use strict';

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
const ICON_PATH = path.join(ASSETS_DIR, 'icon.ico');
const ICON_PNG_PATH = path.join(ASSETS_DIR, 'icon.png');
const TRAY_ICON_PATH = path.join(ASSETS_DIR, 'tray-icon.png');
const OFFLINE_PAGE = path.join(__dirname, 'offline.html');
const SETTINGS_PAGE = path.join(__dirname, 'settings.html');
const SETTINGS_PRELOAD = path.join(__dirname, 'settings-preload.js');
const TITLEBAR_PAGE = path.join(__dirname, 'titlebar.html');
const TITLEBAR_PRELOAD = path.join(__dirname, 'titlebar-preload.js');

const TITLEBAR_HEIGHT = 36;
const MINI_PLAYER_WIDTH = 480;
const MINI_PLAYER_HEIGHT = 270 + TITLEBAR_HEIGHT;
const MINI_PLAYER_MARGIN = 20;

let configStore;
let mainWindow = null;
let titlebarView = null;
let youtubeView = null;
let settingsWindow = null;
let tray = null;
let isQuitting = false;
let isMiniPlayer = false;
let isHtmlFullscreen = false;
let savedNormalState = null;
let saveBoundsTimer = null;

if (process.platform === 'win32') {
  app.setAppUserModelId('com.ytdesktop.win11');
}

function getConfigStore() {
  if (!configStore) {
    configStore = new ConfigStore(path.join(app.getPath('userData'), 'config.json'));
  }
  return configStore;
}

// Disable GPU acceleration before app ready when user opts out.
try {
  if (!getConfigStore().get('hardwareAcceleration')) {
    app.disableHardwareAcceleration();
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
    youtubeView.webContents.loadURL(incomingUrl);
  }
});

function getYoutubeSession() {
  return session.fromPartition(PARTITION);
}

function getYoutubeWebContents() {
  if (!youtubeView || youtubeView.webContents.isDestroyed()) return null;
  return youtubeView.webContents;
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
    titlebarView.setBounds({
      x: 0,
      y: 0,
      width,
      height: barHeight,
    });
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

function pushTitlebarState() {
  if (!titlebarView || titlebarView.webContents.isDestroyed()) return;
  const wc = getYoutubeWebContents();
  const title = wc ? wc.getTitle() || 'YouTube' : 'YouTube';
  const navHistory = wc ? wc.navigationHistory : null;
  const state = {
    title,
    canGoBack: navHistory ? navHistory.canGoBack() : Boolean(wc?.canGoBack()),
    canGoForward: navHistory ? navHistory.canGoForward() : Boolean(wc?.canGoForward()),
    isMiniPlayer,
    alwaysOnTop: isMiniPlayer ? true : Boolean(getConfigStore().get('alwaysOnTop')),
  };
  titlebarView.webContents.send('titlebar:state', state);
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function toggleMainWindowVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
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
  if (wc) wc.loadURL(url);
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
    getConfigStore().update({
      windowBounds: bounds,
      isMaximized,
    });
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
      if (restore.isMaximized) {
        mainWindow.maximize();
      }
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
      // Another app may hold the key; ignore gracefully.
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
    // Restricted or non-packaged environment.
  }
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
        { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: openSettingsWindow },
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
        { label: 'Hide to Tray', click: () => mainWindow?.hide() },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Settings', click: openSettingsWindow },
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
    { label: 'Settings…', click: openSettingsWindow },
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
  tray.setToolTip('YouTube Desktop (Windows 11)');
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

function createMainWindow() {
  const store = getConfigStore();
  const safeBounds = ensureVisibleBounds(store.get('windowBounds'), screen.getAllDisplays());
  const startMinimized =
    store.get('startMinimized') || process.argv.includes('--minimized');
  const startUrl = getStartUrl(process.argv);

  // Windows 11 native window: Mica material, rounded corners, Snap Layouts overlay.
  mainWindow = new BaseWindow({
    ...safeBounds,
    minWidth: 460,
    minHeight: 320,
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

  // 2) Isolated remote YouTube view (no preload bridge exposed to web content).
  youtubeView = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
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
  mainWindow.on('show', refreshMenus);
  mainWindow.on('hide', refreshMenus);

  mainWindow.on('close', (event) => {
    if (!isQuitting && getConfigStore().get('closeToTray')) {
      event.preventDefault();
      mainWindow.hide();
      refreshMenus();
      return;
    }
    scheduleSaveWindowState();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    titlebarView = null;
    youtubeView = null;
  });

  ytWC.on('page-title-updated', (_event, title) => {
    const cleanTitle = title || 'YouTube';
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(cleanTitle);
    }
    pushTitlebarState();
  });

  ytWC.on('did-navigate', (_event, url) => {
    if (isAllowedYouTubeUrl(url)) {
      getConfigStore().set('lastUrl', url);
    }
    pushTitlebarState();
  });

  ytWC.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (isMainFrame && isAllowedYouTubeUrl(url)) {
      getConfigStore().set('lastUrl', url);
    }
    pushTitlebarState();
  });

  ytWC.on('did-finish-load', () => {
    ytWC.setZoomFactor(getConfigStore().get('zoomFactor'));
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
      ytWC.loadURL(url);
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

  // Keyboard shortcuts directly inside the YouTube view (F5, Alt+Left/Right, Ctrl+H, etc.)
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

  ytWC.loadURL(startUrl);

  if (store.get('isMaximized') && !startMinimized) {
    mainWindow.maximize();
  }
  if (!startMinimized) {
    mainWindow.show();
  }
  refreshMenus();
  pushTitlebarState();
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

  ipcMain.handle('titlebar:get-state', (event) => {
    assertTitlebarSender(event);
    const wc = getYoutubeWebContents();
    return {
      title: wc ? wc.getTitle() || 'YouTube' : 'YouTube',
      canGoBack: Boolean(wc?.canGoBack()),
      canGoForward: Boolean(wc?.canGoForward()),
      isMiniPlayer,
      alwaysOnTop: isMiniPlayer ? true : Boolean(getConfigStore().get('alwaysOnTop')),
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
  // Enforce Windows 11 (Build 22000+) exclusivity at runtime.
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
  registerIpcHandlers();
  createTray();
  createMainWindow();
  refreshMenus();
  registerGlobalMediaKeys();
  applyLoginItemSettings(getConfigStore().get('openAtLogin'));
});

app.on('before-quit', () => {
  isQuitting = true;
  clearTimeout(saveBoundsTimer);
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (!getConfigStore().get('closeToTray')) {
    app.quit();
  }
});
