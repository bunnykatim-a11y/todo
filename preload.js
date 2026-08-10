const { contextBridge } = require('electron');

// Secure context bridge for safe renderer communication
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true
});
