const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('jarvis', {
  text: (t) => ipcRenderer.send('text', t),
  toggle: () => ipcRenderer.send('toggle'),
  file: (f) => ipcRenderer.send('file', webUtils.getPathForFile(f)),
  audio: (samples) => ipcRenderer.invoke('audio', samples),
  onMessage: (fn) => ipcRenderer.on('message', (_e, m) => fn(m)),
  onPaused: (fn) => ipcRenderer.on('paused', (_e, p) => fn(p)),
  onPaused: (fn) => ipcRenderer.on('paused', (_e, p) => fn(p)),
  onStatus: (fn) => ipcRenderer.on('status', (_e, s) => fn(s)),
});
