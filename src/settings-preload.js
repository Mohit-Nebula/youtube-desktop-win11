'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (patch) => ipcRenderer.invoke('settings:save', patch),
  reset: () => ipcRenderer.invoke('settings:reset'),
  getAppInfo: () => ipcRenderer.invoke('settings:app-info'),
  clearCache: () => ipcRenderer.invoke('settings:clear-cache'),
  close: () => ipcRenderer.send('settings:close'),
});
