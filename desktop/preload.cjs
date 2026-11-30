// Runs in an isolated, sandboxed context before the game loads.
// Exposes only the handful of native actions the game needs (see
// src/platform/desktop/bridge.d.ts) — never Node.js or Electron itself.
const { contextBridge, ipcRenderer } = require('electron');

let fullscreen = ipcRenderer.sendSync('window:is-fullscreen');
const listeners = new Set();

ipcRenderer.on('window:fullscreen-changed', (_event, active) => {
  fullscreen = active;
  listeners.forEach((listener) => listener(active));
});

contextBridge.exposeInMainWorld('prismfallDesktop', {
  isFullscreen: () => fullscreen,
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  onFullscreenChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  quit: () => ipcRenderer.send('app:quit'),
});
