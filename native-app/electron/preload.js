const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('creataNative', {
  platform: process.platform,
  isDesktopApp: true
});
