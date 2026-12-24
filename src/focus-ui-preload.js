'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const storageListeners = new Set();
const runtimeMessageListeners = new Set();

const ASSET_URLS = ipcRenderer.sendSync('focus:get-file-urls') || {};

ipcRenderer.on('focus:storage-changed', (_event, changes) => {
  for (const fn of storageListeners) {
    try {
      fn(changes, 'local');
    } catch {
      // Ignore individual listener errors
    }
  }
});

ipcRenderer.on('focus:runtime-message', (_event, msg) => {
  for (const fn of runtimeMessageListeners) {
    try {
      fn(msg, { id: 'youtube-focus-win11' }, () => {});
    } catch {
      // Ignore individual listener errors
    }
  }
});

function resolveUrl(relPath = '') {
  const clean = String(relPath || '').replace(/^\/+/, '');
  if (ASSET_URLS[clean]) return ASSET_URLS[clean];
  return ASSET_URLS.__base ? `${ASSET_URLS.__base}${clean}` : clean;
}

const chromeShim = {
  runtime: {
    id: 'youtube-focus-win11',
    lastError: null,
    getURL: (p) => resolveUrl(p),
    sendMessage: (msg, cb) => {
      const p = ipcRenderer.invoke('focus:runtime-message', msg);
      if (typeof cb === 'function') {
        p.then((res) => cb(res)).catch(() => cb(undefined));
        return undefined;
      }
      return p;
    },
    onMessage: {
      addListener: (fn) => {
        if (typeof fn === 'function') runtimeMessageListeners.add(fn);
      },
      removeListener: (fn) => {
        runtimeMessageListeners.delete(fn);
      },
    },
    connect: (info) => {
      const name = info?.name || 'default';
      ipcRenderer.send('focus:port-connect', name);
      return {
        name,
        postMessage: () => {},
        disconnect: () => ipcRenderer.send('focus:port-disconnect', name),
        onMessage: { addListener: () => {}, removeListener: () => {} },
        onDisconnect: { addListener: () => {}, removeListener: () => {} },
      };
    },
  },
  storage: {
    local: {
      get: (keys, cb) => {
        const p = ipcRenderer.invoke('focus:storage-get', keys);
        if (typeof cb === 'function') {
          p.then((res) => cb(res || {})).catch(() => cb({}));
          return undefined;
        }
        return p;
      },
      set: (items, cb) => {
        const p = ipcRenderer.invoke('focus:storage-set', items);
        if (typeof cb === 'function') {
          p.then(() => cb()).catch(() => cb());
          return undefined;
        }
        return p;
      },
      remove: (keys, cb) => {
        const p = ipcRenderer.invoke('focus:storage-remove', keys);
        if (typeof cb === 'function') {
          p.then(() => cb()).catch(() => cb());
          return undefined;
        }
        return p;
      },
    },
    onChanged: {
      addListener: (fn) => {
        if (typeof fn === 'function') storageListeners.add(fn);
      },
      removeListener: (fn) => {
        storageListeners.delete(fn);
      },
    },
  },
  tabs: {
    query: (queryInfo, cb) => {
      const p = ipcRenderer.invoke('focus:tabs-query', queryInfo || {});
      if (typeof cb === 'function') {
        p.then((tabs) => cb(tabs || [])).catch(() => cb([]));
        return undefined;
      }
      return p;
    },
    create: (opts, cb) => {
      const p = ipcRenderer.invoke('focus:tabs-create', opts || {});
      if (typeof cb === 'function') {
        p.then((tab) => cb(tab || {})).catch(() => cb({}));
        return undefined;
      }
      return p;
    },
    update: (tabId, props, cb) => {
      const id = typeof tabId === 'number' ? tabId : null;
      const updateProps = typeof tabId === 'number' ? (props || {}) : (tabId || {});
      const callback = typeof tabId === 'number' ? cb : props;
      const p = ipcRenderer.invoke('focus:tabs-update', { tabId: id, props: updateProps });
      if (typeof callback === 'function') {
        p.then((tab) => callback(tab || {})).catch(() => callback({}));
        return undefined;
      }
      return p;
    },
    getCurrent: (cb) => {
      const p = ipcRenderer.invoke('focus:tabs-get-current');
      if (typeof cb === 'function') {
        p.then((tab) => cb(tab)).catch(() => cb(undefined));
        return undefined;
      }
      return p;
    },
    remove: (tabIds, cb) => {
      const p = ipcRenderer.invoke('focus:tabs-remove', tabIds);
      if (typeof cb === 'function') {
        p.then(() => cb()).catch(() => cb());
        return undefined;
      }
      return p;
    },
  },
  windows: {
    update: (windowId, info, cb) => {
      const p = ipcRenderer.invoke('focus:windows-update', { windowId, info: info || {} });
      if (typeof cb === 'function') {
        p.then((win) => cb(win || {})).catch(() => cb({}));
        return undefined;
      }
      return p;
    },
  },
};

contextBridge.exposeInMainWorld('chrome', chromeShim);
