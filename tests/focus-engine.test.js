'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  FocusEngine,
  DEFAULT_FOCUS_SETTINGS,
  getTodayDateString,
  mergeChannels,
  rewriteShortsUrl,
} = require('../src/focus-engine');

function withTempStorage(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-focus-engine-'));
  const file = path.join(dir, 'focus-storage.json');
  try {
    fn(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('FocusEngine initializes defaults and persists settings across reloads', () => {
  withTempStorage((file) => {
    const events = [];
    const engine = new FocusEngine(file, {
      onStorageChanged: (changes) => events.push(changes),
    });

    const settings = engine.storageGet('yt_focus_settings').yt_focus_settings;
    assert.equal(settings.blockShorts, DEFAULT_FOCUS_SETTINGS.blockShorts);
    assert.equal(settings.onlyVideoOnPlay, true);

    engine.storageSet({
      yt_focus_settings: { ...settings, strictMode: true, blurIntensity: 20 },
    });
    assert.equal(events.length, 1);

    engine.flushSync();
    const reloaded = new FocusEngine(file);
    const saved = reloaded.storageGet('yt_focus_settings').yt_focus_settings;
    assert.equal(saved.strictMode, true);
    assert.equal(saved.blurIntensity, 20);
  });
});

test('FocusEngine handles START_TIMER, expiration blocking, and TYPING_CHALLENGE_PASSED', () => {
  withTempStorage((file) => {
    const engine = new FocusEngine(file);
    engine.handleMessage({ action: 'START_TIMER', minutes: 1 });

    let timer = engine.storageGet('yt_focus_timer').yt_focus_timer;
    assert.equal(timer.running, true);
    assert.equal(timer.remainingSeconds, 60);

    // Simulate expiration via timestamp sync
    engine.tick(timer.endTime + 500);
    timer = engine.storageGet('yt_focus_timer').yt_focus_timer;
    assert.equal(timer.blocked, true);
    assert.equal(timer.running, false);

    // Enable strictMode and verify locked check
    const settings = engine.storageGet('yt_focus_settings').yt_focus_settings;
    engine.storageSet({ yt_focus_settings: { ...settings, strictMode: true } });
    assert.equal(engine.isStrictlyLocked(), true);

    engine.handleMessage({ action: 'TYPING_CHALLENGE_PASSED', target: 'all' });
    timer = engine.storageGet('yt_focus_timer').yt_focus_timer;
    assert.equal(timer.blocked, false);
    assert.equal(engine.isStrictlyLocked(), false);
  });
});

test('FocusEngine handles Pomodoro study/break phase transitions', () => {
  withTempStorage((file) => {
    const engine = new FocusEngine(file);
    engine.handleMessage({ action: 'START_POMODORO', studyMinutes: 25, breakMinutes: 5 });

    let pomo = engine.storageGet('yt_focus_pomodoro').yt_focus_pomodoro;
    assert.equal(pomo.active, true);
    assert.equal(pomo.phase, 'study');

    // Advance past study endTime
    engine.tick(pomo.endTime + 1000);
    pomo = engine.storageGet('yt_focus_pomodoro').yt_focus_pomodoro;
    assert.equal(pomo.phase, 'break');

    // Stop Pomodoro
    engine.handleMessage({ action: 'STOP_POMODORO' });
    pomo = engine.storageGet('yt_focus_pomodoro').yt_focus_pomodoro;
    assert.equal(pomo.active, false);
  });
});

test('mergeChannels combines watch time, video IDs, and per-video titles accurately', () => {
  const merged = mergeChannels(
    {
      'Fireship': {
        watchSeconds: 120,
        videosCount: 1,
        videoIds: ['v1'],
        videos: { v1: { title: 'JS in 100s', watchSeconds: 120 } },
      },
      'YouTube Video': { watchSeconds: 0, videosCount: 0, videoIds: [], videos: {} },
    },
    {
      'Fireship': {
        watchSeconds: 300,
        videosCount: 2,
        videoIds: ['v1', 'v2'],
        videos: {
          v1: { title: 'JS in 100s', watchSeconds: 150 },
          v2: { title: 'Rust in 100s', watchSeconds: 150 },
        },
      },
    }
  );

  assert.equal(merged['YouTube Video'], undefined);
  assert.equal(merged['Fireship'].watchSeconds, 300);
  assert.equal(merged['Fireship'].videosCount, 2);
  assert.deepEqual(merged['Fireship'].videoIds, ['v1', 'v2']);
  assert.equal(merged['Fireship'].videos.v1.watchSeconds, 150);
  assert.equal(merged['Fireship'].videos.v2.title, 'Rust in 100s');
});

test('rewriteShortsUrl converts YouTube Shorts links to standard watch URLs', () => {
  assert.equal(
    rewriteShortsUrl('https://www.youtube.com/shorts/abc123XYZ'),
    'https://www.youtube.com/watch?v=abc123XYZ'
  );
  assert.equal(rewriteShortsUrl('https://www.youtube.com/watch?v=abc123XYZ'), null);
  assert.equal(rewriteShortsUrl('https://example.com/shorts/nope'), null);
});

test('FocusEngine tracks active open time and session logs', () => {
  withTempStorage((file) => {
    const engine = new FocusEngine(file);
    engine.setYouTubeActive(true);
    engine.tick();
    engine.tick();
    engine.setYouTubeActive(false);

    const today = getTodayDateString();
    const stats = engine.storageGet('yt_focus_stats').yt_focus_stats;
    const history = engine.storageGet('yt_focus_history').yt_focus_history;
    assert.equal(stats.totalOpenTimeSeconds, 2);
    assert.equal(history[today].sessions.length, 1);
    assert.equal(history[today].sessions[0].active, false);
  });
});

test('FocusEngine deduplicates idle state emissions and flushes cleanly via flushSync', () => {
  withTempStorage((file) => {
    let emissions = 0;
    const engine = new FocusEngine(file, {
      onStateChanged: () => { emissions += 1; },
    });

    // First idle tick emits initial snapshot once; subsequent idle ticks must NOT emit
    engine.tick();
    const countAfterFirst = emissions;
    engine.tick();
    engine.tick();
    engine.tick();
    assert.equal(emissions, countAfterFirst);

    // Setting change updates state and emits again
    const s = engine.storageGet('yt_focus_settings').yt_focus_settings;
    engine.storageSet({ yt_focus_settings: { ...s, strictMode: true } });
    assert.equal(emissions, countAfterFirst + 1);

    engine.flushSync();
    const reloaded = new FocusEngine(file);
    assert.equal(reloaded.storageGet('yt_focus_settings').yt_focus_settings.strictMode, true);
  });
});

test('FocusEngine cleans stale active sessions and empty placeholder channels on load', () => {
  withTempStorage((file) => {
    const today = getTodayDateString();
    fs.writeFileSync(
      file,
      JSON.stringify({
        yt_focus_history: {
          [today]: {
            sessions: [{ id: 's1', openedAt: '10:00:00 AM', closedAt: null, durationSeconds: 12, active: true }],
            channels: { 'YouTube Video': { watchSeconds: 0, videosCount: 0, videoIds: [], videos: {} } },
          },
        },
      }),
      'utf8'
    );

    const engine = new FocusEngine(file);
    const history = engine.storageGet('yt_focus_history').yt_focus_history;
    assert.equal(history[today].sessions[0].active, false);
    assert.equal(history[today].channels['YouTube Video'], undefined);
    engine.flushSync();
  });
});

test('Optimized Focus preload and CSS bundles strip Spotify bloat cleanly', () => {
  const preloadPath = path.join(__dirname, '..', 'src', 'focus-yt-preload.js');
  const cssPath = path.join(__dirname, '..', 'src', 'focus-yt.css');
  assert.equal(fs.existsSync(preloadPath), true);
  assert.equal(fs.existsSync(cssPath), true);

  const preloadSize = fs.statSync(preloadPath).size;
  const cssText = fs.readFileSync(cssPath, 'utf8');
  assert.ok(preloadSize < 135000, `Expected slim preload <135KB, got ${preloadSize}`);
  assert.ok(cssText.length < 38000, `Expected slim CSS <38KB, got ${cssText.length}`);
  assert.equal(/spotify/i.test(cssText), false);
});
