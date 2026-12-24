'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytTitlebar', {
  action: (name) => ipcRenderer.send('titlebar:action', name),
  onState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('titlebar:state', handler);
    return () => ipcRenderer.removeListener('titlebar:state', handler);
  },
  requestState: () => ipcRenderer.invoke('titlebar:get-state'),
});
