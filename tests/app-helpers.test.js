'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  ConfigStore,
  DEFAULT_CONFIG,
  sanitizeConfig,
  ensureVisibleBounds,
  isAllowedYouTubeUrl,
} = require('../src/config-store');

const {
  isAllowedInternalUrl,
  isAllowedOAuthPopupUrl,
  isSafeExternalUrl,
  extractYouTubeUrlFromArgs,
  buildCleanUserAgent,
} = require('../src/url-policy');

const {
  parseWindowsBuild,
  isWindows11,
  getWindows11SupportMessage,
} = require('../src/windows-check');

test('ConfigStore persists, updates, and resets settings safely', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-desktop-test-'));
  const file = path.join(dir, 'config.json');

  try {
    const store = new ConfigStore(file);
    assert.equal(store.get('closeToTray'), true);
    assert.equal(store.get('windowBounds').width, DEFAULT_CONFIG.windowBounds.width);

    store.update({
      alwaysOnTop: true,
      zoomFactor: 1.2,
      windowBounds: { width: 1400, height: 900, x: 50, y: 60 },
      lastUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });

    const reloaded = new ConfigStore(file);
    assert.equal(reloaded.get('alwaysOnTop'), true);
    assert.equal(reloaded.get('zoomFactor'), 1.2);
    assert.deepEqual(reloaded.get('windowBounds'), { width: 1400, height: 900, x: 50, y: 60 });
    assert.equal(reloaded.get('lastUrl'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    reloaded.reset();
    assert.equal(reloaded.get('alwaysOnTop'), false);
    assert.equal(reloaded.get('lastUrl'), DEFAULT_CONFIG.lastUrl);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ConfigStore falls back to defaults on corrupt JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-desktop-corrupt-'));
  const file = path.join(dir, 'config.json');
  fs.writeFileSync(file, '{ not valid json', 'utf8');

  try {
    const store = new ConfigStore(file);
    assert.deepEqual(store.getAll(), DEFAULT_CONFIG);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sanitizeConfig clamps numeric values and rejects non-YouTube URLs', () => {
  const sanitized = sanitizeConfig({
    windowBounds: { width: 50, height: 99999, x: 'bad', y: 120.7 },
    zoomFactor: 99,
    lastUrl: 'https://evil.example.com/phish',
    closeToTray: 'yes',
  });

  assert.equal(sanitized.windowBounds.width, 400);
  assert.equal(sanitized.windowBounds.height, 4320);
  assert.equal(sanitized.windowBounds.x, undefined);
  assert.equal(sanitized.windowBounds.y, 121);
  assert.equal(sanitized.zoomFactor, 2.5);
  assert.equal(sanitized.lastUrl, DEFAULT_CONFIG.lastUrl);
  assert.equal(sanitized.closeToTray, DEFAULT_CONFIG.closeToTray);
});

test('ensureVisibleBounds drops off-screen positions', () => {
  const displays = [{ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }];

  assert.deepEqual(
    ensureVisibleBounds({ width: 1280, height: 780, x: 100, y: 80 }, displays),
    { width: 1280, height: 780, x: 100, y: 80 }
  );

  assert.deepEqual(
    ensureVisibleBounds({ width: 1280, height: 780, x: 4000, y: 2000 }, displays),
    { width: 1280, height: 780 }
  );
});

test('URL policy helpers correctly classify internal, OAuth, and external URLs', () => {
  assert.equal(isAllowedYouTubeUrl('https://www.youtube.com/watch?v=abc'), true);
  assert.equal(isAllowedYouTubeUrl('https://youtu.be/abc'), true);
  assert.equal(isAllowedYouTubeUrl('https://youtube.com.evil.com/'), false);
  assert.equal(isAllowedYouTubeUrl('javascript:alert(1)'), false);

  assert.equal(isAllowedInternalUrl('https://accounts.google.com/signin'), true);
  assert.equal(isAllowedInternalUrl('https://music.youtube.com/'), true);
  assert.equal(isAllowedInternalUrl('https://github.com/'), false);

  assert.equal(isAllowedOAuthPopupUrl('https://accounts.google.com/o/oauth2/auth'), true);
  assert.equal(isAllowedOAuthPopupUrl('http://accounts.google.com/o/oauth2/auth'), false);
  assert.equal(isAllowedOAuthPopupUrl('https://example.com/'), false);

  assert.equal(isSafeExternalUrl('https://example.com'), true);
  assert.equal(isSafeExternalUrl('file:///C:/Windows/System32/cmd.exe'), false);
});

test('extractYouTubeUrlFromArgs finds YouTube links only', () => {
  assert.equal(
    extractYouTubeUrlFromArgs(['app.exe', '--flag', 'https://youtu.be/xyz123']),
    'https://youtu.be/xyz123'
  );
  assert.equal(
    extractYouTubeUrlFromArgs(['app.exe', 'https://example.com/not-youtube']),
    null
  );
});

test('buildCleanUserAgent removes Electron tokens cleanly', () => {
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Electron/35.0.0 Safari/537.36 youtube-desktop/1.0.0';
  const cleaned = buildCleanUserAgent(ua);
  assert.equal(cleaned.includes('Electron/'), false);
  assert.equal(cleaned.includes('youtube-desktop/'), false);
  assert.equal(cleaned.includes('Chrome/131.0.0.0'), true);
});

test('Windows 11 build check allows Build 22000+ and rejects Windows 10 or other OSes', () => {
  assert.deepEqual(parseWindowsBuild('10.0.22000'), { major: 10, build: 22000 });
  assert.deepEqual(parseWindowsBuild('10.0.26100'), { major: 10, build: 26100 });
  assert.equal(parseWindowsBuild('invalid'), null);

  assert.equal(isWindows11('win32', '10.0.22000'), true);
  assert.equal(isWindows11('win32', '10.0.22631'), true);
  assert.equal(isWindows11('win32', '10.0.26100'), true);

  assert.equal(isWindows11('win32', '10.0.19045'), false);
  assert.equal(isWindows11('win32', '10.0.19041'), false);
  assert.equal(isWindows11('win32', '6.3.9600'), false);
  assert.equal(isWindows11('linux', '6.8.0'), false);
  assert.equal(isWindows11('darwin', '24.0.0'), false);

  assert.match(getWindows11SupportMessage('win32', '10.0.19045'), /19045/);
  assert.match(getWindows11SupportMessage('linux', '6.8.0'), /Windows 11/);
});
