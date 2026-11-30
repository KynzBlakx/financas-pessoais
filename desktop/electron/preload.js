// Preload script - minimal for alpha
// Exposes a flag so the web app knows it's running in Electron
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('ElectronApp', {
  isDesktop: true,
  platform: process.platform
});
