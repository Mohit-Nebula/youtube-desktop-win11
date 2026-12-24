'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_FOCUS_SETTINGS = Object.freeze({
  blockShorts: true,
  blockInfiniteScroll: true,
  showHud: true,
  showSessionPrompt: true,
  timeLimitMinutes: 0,
  blurThumbnails: false,
  blurIntensity: 14,
  blurGrayscale: 70,
  blurHomeThumbnails: true,
  blurSidebarThumbnails: true,
  blurEndScreens: true,
  blurAvatars: false,
  blurSpotifyCovers: false,
  blurHoverReveal: false,
  blurUiOverlays: false,
  hideRecommended: true,
  hideComments: true,
  onlyVideoOnPlay: true,
  showPureVideoToast: true,
  hideEndScreens: true,
  hideLiveChat: false,
  hideHomeFeed: false,
  hideNotifications: false,
  hideMicButton: true,
  hideCreateButton: true,
  hideNotificationButton: true,
  showHeaderQuickTools: true,
  autoPauseOnTabSwitch: false,
  autoPipOnTabSwitch: false,
  pipWidth: 480,
  pipHeight: 270,
  pipMode: 'auto',
  animationScale: 1,
  applyAnimScaleToPage: false,
  defaultPlaybackSpeed: 1,
  strictMode: false,
});

function getTodayDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getFormattedTime(date = new Date()) {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    ...DEFAULT_FOCUS_SETTINGS,
    ...s,
    onlyVideoOnPlay: s.onlyVideoOnPlay !== undefined ? Boolean(s.onlyVideoOnPlay) : true,
    showSessionPrompt: s.showSessionPrompt !== undefined ? Boolean(s.showSessionPrompt) : true,
    blurIntensity: Number.isFinite(Number(s.blurIntensity)) ? Number(s.blurIntensity) : 14,
    blurGrayscale: Number.isFinite(Number(s.blurGrayscale)) ? Number(s.blurGrayscale) : 70,
    blurHomeThumbnails: s.blurHomeThumbnails !== undefined ? Boolean(s.blurHomeThumbnails) : true,
    blurSidebarThumbnails: s.blurSidebarThumbnails !== undefined ? Boolean(s.blurSidebarThumbnails) : true,
    blurEndScreens: s.blurEndScreens !== undefined ? Boolean(s.blurEndScreens) : true,
    blurAvatars: Boolean(s.blurAvatars),
    blurSpotifyCovers: Boolean(s.blurSpotifyCovers),
    blurHoverReveal: Boolean(s.blurHoverReveal),
    blurUiOverlays: Boolean(s.blurUiOverlays),
    showPureVideoToast: s.showPureVideoToast !== undefined ? Boolean(s.showPureVideoToast) : true,
    hideEndScreens: s.hideEndScreens !== undefined ? Boolean(s.hideEndScreens) : true,
    hideLiveChat: Boolean(s.hideLiveChat),
    hideHomeFeed: Boolean(s.hideHomeFeed),
    hideNotifications: Boolean(s.hideNotifications),
    hideMicButton: s.hideMicButton !== undefined ? Boolean(s.hideMicButton) : true,
    hideCreateButton: s.hideCreateButton !== undefined ? Boolean(s.hideCreateButton) : true,
    hideNotificationButton: s.hideNotificationButton !== undefined ? Boolean(s.hideNotificationButton) : true,
    showHeaderQuickTools: s.showHeaderQuickTools !== undefined ? Boolean(s.showHeaderQuickTools) : true,
    autoPauseOnTabSwitch: Boolean(s.autoPauseOnTabSwitch),
    autoPipOnTabSwitch: Boolean(s.autoPipOnTabSwitch),
    pipWidth: Number.isFinite(Number(s.pipWidth))
      ? Math.max(240, Math.min(960, Number(s.pipWidth)))
      : 480,
    pipHeight: Number.isFinite(Number(s.pipHeight))
      ? Math.max(135, Math.min(540, Number(s.pipHeight)))
      : 270,
    pipMode: s.pipMode === 'native' ? 'native' : 'auto',
    animationScale: Number.isFinite(Number(s.animationScale))
      ? Math.max(0, Math.min(2.5, Number(s.animationScale)))
      : 1,
    applyAnimScaleToPage: Boolean(s.applyAnimScaleToPage),
    defaultPlaybackSpeed: Number(s.defaultPlaybackSpeed) || 1,
    strictMode: Boolean(s.strictMode),
  };
}

function mergeChannels(existing = {}, incoming = {}) {
  const merged = { ...existing };
  for (const [chName, chData] of Object.entries(incoming || {})) {
    if (!chData) continue;
    if (!merged[chName]) {
      merged[chName] = {
        watchSeconds: chData.watchSeconds || 0,
        videosCount: chData.videosCount || (chData.videoIds?.length || 0),
        videoIds: Array.isArray(chData.videoIds) ? [...chData.videoIds] : [],
        videos: chData.videos ? { ...chData.videos } : {},
      };
    } else {
      const prevIds = Array.isArray(merged[chName].videoIds) ? merged[chName].videoIds : [];
      const nextIds = Array.isArray(chData.videoIds) ? chData.videoIds : [];
      const unionIds = Array.from(new Set([...prevIds, ...nextIds]));

      const prevVids = merged[chName].videos || {};
      const nextVids = chData.videos || {};
      const mergedVids = { ...prevVids };
      for (const [vidId, vObj] of Object.entries(nextVids)) {
        if (!mergedVids[vidId]) {
          mergedVids[vidId] = { ...vObj };
        } else {
          mergedVids[vidId] = {
            title: vObj.title || mergedVids[vidId].title || 'Video',
            watchSeconds: Math.max(
              mergedVids[vidId].watchSeconds || 0,
              vObj.watchSeconds || 0
            ),
          };
        }
      }

      merged[chName] = {
        watchSeconds: Math.max(merged[chName].watchSeconds || 0, chData.watchSeconds || 0),
        videosCount: Math.max(
          merged[chName].videosCount || 0,
          chData.videosCount || 0,
          unionIds.length
        ),
        videoIds: unionIds,
        videos: mergedVids,
      };
    }
  }
  if (merged['YouTube Video'] && (merged['YouTube Video'].watchSeconds || 0) <= 0) {
    delete merged['YouTube Video'];
  }
  return merged;
}

function defaultStats(today = getTodayDateString()) {
  return {
    todayDate: today,
    watchTimeSeconds: 0,
    totalOpenTimeSeconds: 0,
    playedVideoIds: [],
    channels: {},
  };
}

function defaultTimer(today = getTodayDateString()) {
  return {
    running: false,
    paused: false,
    remainingSeconds: 0,
    totalDurationSeconds: 0,
    endTime: null,
    blocked: false,
    sessionDate: today,
  };
}

function defaultPomodoro() {
  return {
    active: false,
    phase: 'study',
    remainingSeconds: 0,
    endTime: null,
    studyMinutes: 25,
    breakMinutes: 5,
    cycleCount: 0,
  };
}

function rewriteShortsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.includes('youtube.com/shorts/')) return null;
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'shorts' && segments[1]) {
      return `https://www.youtube.com/watch?v=${encodeURIComponent(segments[1])}`;
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

class FocusEngine {
  constructor(storagePath, hooks = {}) {
    this.storagePath = storagePath;
    this.hooks = hooks;
    this.data = {};
    this.activeDay = getTodayDateString();
    this.ytActive = false;
    this.tickTimer = null;
    this.persistTimer = null;
    this.writeInFlight = false;
    this.writeQueued = false;
    this.lastPersistAt = 0;
    this.dirty = false;
    this._lastEmittedSummaryKey = '';
    this._load();
    this._ensureDefaults();
    this._cleanupStaleHistory();
    this._syncByTimestamp();
  }

  _load() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.data = parsed;
        }
      }
    } catch {
      this.data = {};
    }
  }

  _cleanupStaleHistory() {
    const history = this.data.yt_focus_history;
    if (!history || typeof history !== 'object') return;
    let mutated = false;

    for (const day of Object.values(history)) {
      if (!day || typeof day !== 'object') continue;
      if (Array.isArray(day.sessions)) {
        for (const sess of day.sessions) {
          if (sess && sess.active) {
            sess.active = false;
            if (!sess.closedAt) sess.closedAt = sess.lastSeenAt || sess.openedAt || '';
            mutated = true;
          }
        }
      }
      if (day.channels && day.channels['YouTube Video'] && (day.channels['YouTube Video'].watchSeconds || 0) <= 0) {
        delete day.channels['YouTube Video'];
        mutated = true;
      }
    }

    if (mutated) {
      this.dirty = true;
      this._schedulePersist(1000);
    }
  }

  _schedulePersist(delayMs = 2000) {
    this.dirty = true;
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this._flushAsync();
    }, delayMs);
    if (typeof this.persistTimer.unref === 'function') {
      this.persistTimer.unref();
    }
  }

  async _flushAsync() {
    if (!this.dirty && !this.writeQueued) return;
    if (this.writeInFlight) {
      this.writeQueued = true;
      return;
    }

    this.writeInFlight = true;
    this.dirty = false;
    this.writeQueued = false;

    let payload;
    try {
      payload = JSON.stringify(this.data);
    } catch {
      this.writeInFlight = false;
      return;
    }

    try {
      const dir = path.dirname(this.storagePath);
      await fs.promises.mkdir(dir, { recursive: true });
      const tmp = `${this.storagePath}.tmp`;
      await fs.promises.writeFile(tmp, payload, 'utf8');
      await fs.promises.rename(tmp, this.storagePath);
      this.lastPersistAt = Date.now();
    } catch {
      this.dirty = true;
    } finally {
      this.writeInFlight = false;
      if (this.writeQueued || this.dirty) {
        this._schedulePersist(1000);
      }
    }
  }

  flushSync() {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.dirty) return;
    try {
      const dir = path.dirname(this.storagePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.storagePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmp, this.storagePath);
      this.dirty = false;
      this.lastPersistAt = Date.now();
    } catch {
      // Avoid crashing shutdown if disk is transiently locked
    }
  }

  _ensureDefaults() {
    const today = getTodayDateString();
    this.activeDay = today;
    let changed = false;

    if (!this.data.yt_focus_settings) {
      this.data.yt_focus_settings = { ...DEFAULT_FOCUS_SETTINGS };
      changed = true;
    } else {
      this.data.yt_focus_settings = normalizeSettings(this.data.yt_focus_settings);
    }

    if (!this.data.yt_focus_stats || this.data.yt_focus_stats.todayDate !== today) {
      this.data.yt_focus_stats = defaultStats(today);
      changed = true;
    }

    if (!this.data.yt_focus_timer) {
      this.data.yt_focus_timer = defaultTimer(today);
      changed = true;
    }

    if (!this.data.yt_focus_history || typeof this.data.yt_focus_history !== 'object') {
      this.data.yt_focus_history = {};
      changed = true;
    }

    if (!this.data.yt_focus_pomodoro) {
      this.data.yt_focus_pomodoro = defaultPomodoro();
      changed = true;
    }

    if (changed) {
      this.dirty = true;
      this.flushSync();
    }
  }

  _emitChanges(changes) {
    if (!changes || Object.keys(changes).length === 0) return;
    if (typeof this.hooks.onStorageChanged === 'function') {
      this.hooks.onStorageChanged(changes);
    }
  }

  _emitState(force = false) {
    if (typeof this.hooks.onStateChanged !== 'function') return;
    const summary = this.getSummary();
    const key = `${summary.strictMode}|${summary.timerRunning}|${summary.timerBlocked}|${summary.timerRemainingSeconds}|${summary.pomodoroActive}|${summary.pomodoroPhase}|${summary.pomodoroRemainingSeconds}`;
    if (!force && key === this._lastEmittedSummaryKey) return;
    this._lastEmittedSummaryKey = key;
    this.hooks.onStateChanged(summary);
  }

  getSummary() {
    const now = Date.now();
    const timer = this.data.yt_focus_timer || defaultTimer();
    const pomodoro = this.data.yt_focus_pomodoro || defaultPomodoro();
    const timerRem = timer.running && !timer.paused && timer.endTime
      ? Math.max(0, Math.ceil((timer.endTime - now) / 1000))
      : timer.remainingSeconds || 0;
    const pomoRem = pomodoro.active && pomodoro.endTime
      ? Math.max(0, Math.ceil((pomodoro.endTime - now) / 1000))
      : pomodoro.remainingSeconds || 0;
    return {
      strictMode: Boolean(this.data.yt_focus_settings?.strictMode),
      timerRunning: Boolean(timer.running && !timer.paused && !timer.blocked),
      timerBlocked: Boolean(timer.blocked),
      timerRemainingSeconds: timerRem,
      pomodoroActive: Boolean(pomodoro.active),
      pomodoroPhase: pomodoro.phase || 'study',
      pomodoroRemainingSeconds: pomoRem,
      isStrictlyLocked: this.isStrictlyLocked(),
    };
  }

  isStrictlyLocked() {
    const strict = Boolean(this.data.yt_focus_settings?.strictMode);
    const t = this.data.yt_focus_timer;
    const p = this.data.yt_focus_pomodoro;
    return strict && Boolean(
      t?.blocked ||
      (t?.running && !t?.paused) ||
      (p?.active && p?.phase === 'study')
    );
  }

  shouldBlockShortsUrl(rawUrl) {
    if (!this.data.yt_focus_settings?.blockShorts) return null;
    return rewriteShortsUrl(rawUrl);
  }

  storageGet(keys) {
    if (keys === null || keys === undefined) {
      return structuredClone(this.data);
    }
    const result = {};
    if (typeof keys === 'string') {
      if (Object.prototype.hasOwnProperty.call(this.data, keys)) {
        result[keys] = structuredClone(this.data[keys]);
      }
      return result;
    }
    if (Array.isArray(keys)) {
      for (const k of keys) {
        if (Object.prototype.hasOwnProperty.call(this.data, k)) {
          result[k] = structuredClone(this.data[k]);
        }
      }
      return result;
    }
    if (typeof keys === 'object') {
      for (const [k, fallback] of Object.entries(keys)) {
        result[k] = Object.prototype.hasOwnProperty.call(this.data, k)
          ? structuredClone(this.data[k])
          : structuredClone(fallback);
      }
    }
    return result;
  }

  storageSet(items) {
    if (!items || typeof items !== 'object') return;
    const changes = {};
    const today = getTodayDateString();
    let immediate = false;

    for (const [key, rawVal] of Object.entries(items)) {
      let newValue = structuredClone(rawVal);

      if (key === 'yt_focus_settings') {
        newValue = normalizeSettings(newValue);
        immediate = true;
      } else if (key === 'yt_focus_timer' || key === 'yt_focus_pomodoro') {
        immediate = true;
      } else if (key === 'yt_focus_stats' && newValue && newValue.todayDate === today) {
        const prev = this.data.yt_focus_stats;
        if (prev && prev.todayDate === today) {
          newValue.watchTimeSeconds = Math.max(prev.watchTimeSeconds || 0, newValue.watchTimeSeconds || 0);
          newValue.totalOpenTimeSeconds = Math.max(prev.totalOpenTimeSeconds || 0, newValue.totalOpenTimeSeconds || 0);
          newValue.channels = mergeChannels(prev.channels || {}, newValue.channels || {});
        }
      } else if (key === 'yt_focus_history' && newValue && typeof newValue === 'object') {
        const prevHist = this.data.yt_focus_history || {};
        if (newValue[today] && prevHist[today]) {
          newValue[today].channels = mergeChannels(prevHist[today].channels || {}, newValue[today].channels || {});
        }
      }

      this.data[key] = newValue;
      changes[key] = { newValue };
    }

    this._schedulePersist(immediate ? 50 : 2000);
    this._emitChanges(changes);
    this._emitState();
  }

  storageRemove(keys) {
    const list = Array.isArray(keys) ? keys : [keys];
    const changes = {};
    for (const k of list) {
      if (Object.prototype.hasOwnProperty.call(this.data, k)) {
        changes[k] = { newValue: undefined };
        delete this.data[k];
      }
    }
    if (Object.keys(changes).length > 0) {
      this._schedulePersist(50);
      this._emitChanges(changes);
      this._emitState();
    }
  }

  setYouTubeActive(active) {
    const next = Boolean(active);
    if (this.ytActive === next) return;
    this.ytActive = next;
    const today = getTodayDateString();
    const nowTime = getFormattedTime();

    if (!this.data.yt_focus_history[today]) {
      this.data.yt_focus_history[today] = {
        watchTimeSeconds: this.data.yt_focus_stats?.watchTimeSeconds || 0,
        totalOpenTimeSeconds: this.data.yt_focus_stats?.totalOpenTimeSeconds || 0,
        videosWatched: this.data.yt_focus_stats?.playedVideoIds?.length || 0,
        channels: this.data.yt_focus_stats?.channels || {},
        sessions: [],
      };
    }

    const dayHist = this.data.yt_focus_history[today];
    if (!Array.isArray(dayHist.sessions)) dayHist.sessions = [];
    const last = dayHist.sessions[dayHist.sessions.length - 1];

    if (next) {
      if (!last || !last.active) {
        dayHist.sessions.push({
          id: `sess_${Date.now()}`,
          openedAt: nowTime,
          closedAt: null,
          durationSeconds: 1,
          active: true,
        });
      }
      const t = this.data.yt_focus_timer;
      if (t && t.running && t.paused && !t.blocked && t.remainingSeconds > 0) {
        this.storageSet({
          yt_focus_timer: {
            ...t,
            paused: false,
            endTime: Date.now() + t.remainingSeconds * 1000,
          },
        });
      }
    } else {
      if (last && last.active) {
        last.closedAt = nowTime;
        last.active = false;
      }
      this._schedulePersist(250);
      this._emitChanges({ yt_focus_history: { newValue: this.data.yt_focus_history } });
    }
    this._emitState();
  }

  _handleDayRollover(today) {
    const prevDate = this.activeDay;
    const prevStats = this.data.yt_focus_stats;
    const prevHist = this.data.yt_focus_history[prevDate] || {};
    this.data.yt_focus_history[prevDate] = {
      ...prevHist,
      watchTimeSeconds: Math.max(prevHist.watchTimeSeconds || 0, prevStats?.watchTimeSeconds || 0),
      totalOpenTimeSeconds: Math.max(prevHist.totalOpenTimeSeconds || 0, prevStats?.totalOpenTimeSeconds || 0),
      videosWatched: Math.max(prevHist.videosWatched || 0, prevStats?.playedVideoIds?.length || 0),
      channels: mergeChannels(prevHist.channels || {}, prevStats?.channels || {}),
      sessions: Array.isArray(prevHist.sessions)
        ? prevHist.sessions.map((s) => ({ ...s, active: false, closedAt: s.closedAt || '11:59:59 PM' }))
        : [],
    };
    this.activeDay = today;
    this.data.yt_focus_stats = defaultStats(today);
    this.data.yt_focus_history[today] = {
      watchTimeSeconds: 0,
      totalOpenTimeSeconds: 0,
      videosWatched: 0,
      channels: {},
      sessions: [],
    };
    this._schedulePersist(50);
    this._emitChanges({
      yt_focus_stats: { newValue: this.data.yt_focus_stats },
      yt_focus_history: { newValue: this.data.yt_focus_history },
    });
  }

  _syncByTimestamp(now = Date.now()) {
    const t = this.data.yt_focus_timer;
    if (t && t.running && !t.paused && !t.blocked && t.endTime) {
      const rem = Math.max(0, Math.ceil((t.endTime - now) / 1000));
      if (rem <= 0) {
        const updated = { ...t, remainingSeconds: 0, running: false, blocked: true, endTime: null };
        this.storageSet({ yt_focus_timer: updated });
      }
    }

    const p = this.data.yt_focus_pomodoro;
    if (p && p.active) {
      let phase = p.phase || 'study';
      let cycleCount = p.cycleCount || 0;
      let endTime = p.endTime || (now + Math.max(0, p.remainingSeconds || 0) * 1000);
      let switched = false;
      while (endTime <= now) {
        switched = true;
        if (phase === 'study') {
          phase = 'break';
          endTime += (p.breakMinutes || 5) * 60 * 1000;
        } else {
          phase = 'study';
          cycleCount += 1;
          endTime += (p.studyMinutes || 25) * 60 * 1000;
        }
      }
      if (switched || !p.endTime) {
        const remainingSeconds = Math.max(0, Math.ceil((endTime - now) / 1000));
        this.storageSet({
          yt_focus_pomodoro: { ...p, phase, cycleCount, endTime, remainingSeconds },
        });
      }
    }
  }

  tick(now = Date.now()) {
    const today = getTodayDateString(new Date(now));
    if (this.activeDay && this.activeDay !== today) {
      this._handleDayRollover(today);
    }

    if (this.ytActive) {
      if (!this.data.yt_focus_stats || this.data.yt_focus_stats.todayDate !== today) {
        this.data.yt_focus_stats = defaultStats(today);
      }
      if (!this.data.yt_focus_history[today]) {
        this.data.yt_focus_history[today] = {
          watchTimeSeconds: this.data.yt_focus_stats.watchTimeSeconds || 0,
          totalOpenTimeSeconds: this.data.yt_focus_stats.totalOpenTimeSeconds || 0,
          videosWatched: this.data.yt_focus_stats.playedVideoIds?.length || 0,
          channels: this.data.yt_focus_stats.channels || {},
          sessions: [],
        };
      }

      const stats = this.data.yt_focus_stats;
      const dayHist = this.data.yt_focus_history[today];
      stats.totalOpenTimeSeconds = (stats.totalOpenTimeSeconds || 0) + 1;
      dayHist.totalOpenTimeSeconds = stats.totalOpenTimeSeconds;
      dayHist.watchTimeSeconds = Math.max(dayHist.watchTimeSeconds || 0, stats.watchTimeSeconds || 0);

      if (!Array.isArray(dayHist.sessions)) dayHist.sessions = [];
      const last = dayHist.sessions[dayHist.sessions.length - 1];
      const nowTime = getFormattedTime(new Date(now));
      if (!last || !last.active) {
        dayHist.sessions.push({
          id: `sess_${now}`,
          openedAt: nowTime,
          closedAt: null,
          durationSeconds: 1,
          active: true,
        });
      } else {
        last.durationSeconds = (last.durationSeconds || 0) + 1;
        last.lastSeenAt = nowTime;
      }

      this.dirty = true;
      if (now - this.lastPersistAt >= 15000) {
        this._schedulePersist(200);
        this._emitChanges({
          yt_focus_stats: { newValue: stats },
          yt_focus_history: { newValue: this.data.yt_focus_history },
        });
      }
    }

    this._syncByTimestamp(now);
    this._emitState();
  }

  start() {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => this.tick(), 1000);
  }

  stop() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.setYouTubeActive(false);
    this.flushSync();
  }

  handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return { status: 'ignored' };
    const today = getTodayDateString();

    switch (msg.action) {
      case 'OPEN_HISTORY_WINDOW':
        if (typeof this.hooks.onOpenHistory === 'function') {
          this.hooks.onOpenHistory(msg.view || 'today');
        }
        return { status: 'ok' };

      case 'TRIGGER_PIP_ON_YT':
        if (typeof this.hooks.onTriggerPip === 'function') {
          return this.hooks.onTriggerPip();
        }
        return { status: 'no_tab' };

      case 'START_TIMER': {
        const rawMin = Number.parseInt(msg.minutes, 10);
        const mins = Math.max(1, Math.min(480, Number.isFinite(rawMin) ? rawMin : 15));
        const sec = mins * 60;
        this.storageSet({
          yt_focus_timer: {
            running: true,
            paused: false,
            remainingSeconds: sec,
            totalDurationSeconds: sec,
            endTime: Date.now() + sec * 1000,
            blocked: false,
            sessionDate: today,
          },
        });
        return { status: 'ok' };
      }

      case 'STOP_TIMER':
        this.storageSet({ yt_focus_timer: defaultTimer(today) });
        return { status: 'ok' };

      case 'START_POMODORO': {
        const rawStudy = Number.parseInt(msg.studyMinutes, 10);
        const rawBreak = Number.parseInt(msg.breakMinutes, 10);
        const studyMin = Math.max(5, Math.min(180, Number.isFinite(rawStudy) ? rawStudy : 25));
        const breakMin = Math.max(1, Math.min(60, Number.isFinite(rawBreak) ? rawBreak : 5));
        this.storageSet({
          yt_focus_pomodoro: {
            active: true,
            phase: 'study',
            remainingSeconds: studyMin * 60,
            endTime: Date.now() + studyMin * 60 * 1000,
            studyMinutes: studyMin,
            breakMinutes: breakMin,
            cycleCount: 0,
          },
        });
        return { status: 'ok' };
      }

      case 'STOP_POMODORO': {
        const prev = this.data.yt_focus_pomodoro || {};
        this.storageSet({
          yt_focus_pomodoro: {
            ...prev,
            active: false,
            phase: 'study',
            remainingSeconds: 0,
            endTime: null,
            cycleCount: 0,
          },
        });
        return { status: 'ok' };
      }

      case 'TYPING_CHALLENGE_PASSED': {
        if (msg.target === 'settings') {
          const s = this.data.yt_focus_settings || DEFAULT_FOCUS_SETTINGS;
          this.storageSet({ yt_focus_settings: { ...s, strictMode: false } });
          return { status: 'ok' };
        }
        if (msg.target === 'timer' || msg.target === 'all') {
          this.storageSet({ yt_focus_timer: defaultTimer(today) });
        }
        if (msg.target === 'pomodoro' || msg.target === 'all') {
          const prev = this.data.yt_focus_pomodoro || {};
          this.storageSet({
            yt_focus_pomodoro: {
              ...prev,
              active: false,
              phase: 'study',
              remainingSeconds: 0,
              endTime: null,
              cycleCount: 0,
            },
          });
        }
        return { status: 'ok' };
      }

      default:
        return { status: 'ok' };
    }
  }
}

module.exports = {
  FocusEngine,
  DEFAULT_FOCUS_SETTINGS,
  getTodayDateString,
  mergeChannels,
  normalizeSettings,
  rewriteShortsUrl,
};
