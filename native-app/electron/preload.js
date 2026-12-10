const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('creataNative', {
  platform: process.platform,
  isDesktopApp: true,
  clearCacheAndReload: (targetUrl) => ipcRenderer.invoke('creata:clear-cache-and-reload', String(targetUrl || ''))
});
