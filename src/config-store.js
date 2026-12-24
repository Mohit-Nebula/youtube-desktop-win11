'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_CONFIG = Object.freeze({
  windowBounds: {
    width: 1280,
    height: 780,
    x: undefined,
    y: undefined,
  },
  isMaximized: false,
  alwaysOnTop: false,
  closeToTray: true,
  startMinimized: false,
  openAtLogin: false,
  autoHideMenuBar: true,
  restoreLastUrl: false,
  hardwareAcceleration: true,
  mediaKeysEnabled: true,
  lastUrl: 'https://www.youtube.com/',
  zoomFactor: 1.0,
});

function clampNumber(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function isAllowedYouTubeUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    );
  } catch {
    return false;
  }
}

function sanitizeConfig(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const boundsIn = input.windowBounds && typeof input.windowBounds === 'object'
    ? input.windowBounds
    : {};

  const width = clampNumber(boundsIn.width, 400, 7680, DEFAULT_CONFIG.windowBounds.width);
  const height = clampNumber(boundsIn.height, 240, 4320, DEFAULT_CONFIG.windowBounds.height);
  const x = typeof boundsIn.x === 'number' && Number.isFinite(boundsIn.x) ? Math.round(boundsIn.x) : undefined;
  const y = typeof boundsIn.y === 'number' && Number.isFinite(boundsIn.y) ? Math.round(boundsIn.y) : undefined;

  return {
    windowBounds: {
      width: Math.round(width),
      height: Math.round(height),
      x,
      y,
    },
    isMaximized: Boolean(input.isMaximized),
    alwaysOnTop: Boolean(input.alwaysOnTop),
    closeToTray: typeof input.closeToTray === 'boolean' ? input.closeToTray : DEFAULT_CONFIG.closeToTray,
    startMinimized: Boolean(input.startMinimized),
    openAtLogin: Boolean(input.openAtLogin),
    autoHideMenuBar: typeof input.autoHideMenuBar === 'boolean' ? input.autoHideMenuBar : DEFAULT_CONFIG.autoHideMenuBar,
    restoreLastUrl: Boolean(input.restoreLastUrl),
    hardwareAcceleration: typeof input.hardwareAcceleration === 'boolean'
      ? input.hardwareAcceleration
      : DEFAULT_CONFIG.hardwareAcceleration,
    mediaKeysEnabled: typeof input.mediaKeysEnabled === 'boolean'
      ? input.mediaKeysEnabled
      : DEFAULT_CONFIG.mediaKeysEnabled,
    lastUrl: isAllowedYouTubeUrl(input.lastUrl) ? input.lastUrl : DEFAULT_CONFIG.lastUrl,
    zoomFactor: clampNumber(input.zoomFactor, 0.5, 2.5, DEFAULT_CONFIG.zoomFactor),
  };
}

function ensureVisibleBounds(bounds, displays) {
  const safe = {
    width: clampNumber(bounds?.width, 400, 7680, DEFAULT_CONFIG.windowBounds.width),
    height: clampNumber(bounds?.height, 240, 4320, DEFAULT_CONFIG.windowBounds.height),
    x: typeof bounds?.x === 'number' && Number.isFinite(bounds.x) ? Math.round(bounds.x) : undefined,
    y: typeof bounds?.y === 'number' && Number.isFinite(bounds.y) ? Math.round(bounds.y) : undefined,
  };

  if (safe.x === undefined || safe.y === undefined || !Array.isArray(displays) || displays.length === 0) {
    return { width: Math.round(safe.width), height: Math.round(safe.height) };
  }

  const intersects = displays.some((display) => {
    const area = display?.workArea;
    if (!area) return false;
    const right = safe.x + safe.width;
    const bottom = safe.y + safe.height;
    const areaRight = area.x + area.width;
    const areaBottom = area.y + area.height;
    const overlapW = Math.min(right, areaRight) - Math.max(safe.x, area.x);
    const overlapH = Math.min(bottom, areaBottom) - Math.max(safe.y, area.y);
    return overlapW >= 100 && overlapH >= 60;
  });

  if (!intersects) {
    return { width: Math.round(safe.width), height: Math.round(safe.height) };
  }

  return safe;
}

class ConfigStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) {
        return sanitizeConfig(DEFAULT_CONFIG);
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      return sanitizeConfig(JSON.parse(raw));
    } catch {
      return sanitizeConfig(DEFAULT_CONFIG);
    }
  }

  _save() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getAll() {
    return structuredClone(this.data);
  }

  get(key) {
    return structuredClone(this.data[key]);
  }

  set(key, value) {
    const updated = sanitizeConfig({ ...this.data, [key]: value });
    this.data = updated;
    this._save();
    return this.get(key);
  }

  update(patch) {
    if (!patch || typeof patch !== 'object') return this.getAll();
    const merged = {
      ...this.data,
      ...patch,
      windowBounds: patch.windowBounds
        ? { ...this.data.windowBounds, ...patch.windowBounds }
        : this.data.windowBounds,
    };
    this.data = sanitizeConfig(merged);
    this._save();
    return this.getAll();
  }

  reset() {
    this.data = sanitizeConfig(DEFAULT_CONFIG);
    this._save();
    return this.getAll();
  }
}

module.exports = {
  ConfigStore,
  DEFAULT_CONFIG,
  sanitizeConfig,
  ensureVisibleBounds,
  isAllowedYouTubeUrl,
};
