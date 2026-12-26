const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('creataNative', {
  platform: process.platform,
  isDesktopApp: true,
  appVersion: (() => { try { return String(ipcRenderer.sendSync('creata:get-app-version') || ''); } catch (_) { return ''; } })(),
  clearCacheAndReload: (targetUrl) => ipcRenderer.invoke('creata:clear-cache-and-reload', String(targetUrl || '')),
  openNewWindow: () => ipcRenderer.invoke('creata:open-new-window'),
  // Bóveda de sesión compartida: iniciar sesión una vez vale para todas las ventanas
  readSharedAuthSync: () => { try { return ipcRenderer.sendSync('creata:read-shared-auth-sync'); } catch (_) { return null; } },
  readSharedAuth: () => ipcRenderer.invoke('creata:read-shared-auth'),
  writeSharedAuth: (items) => ipcRenderer.invoke('creata:write-shared-auth', items || {}),
  clearSharedAuth: () => ipcRenderer.invoke('creata:clear-shared-auth'),
  onSharedAuthChange: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('creata:shared-auth-changed', (_ev, vault) => { try { cb(vault); } catch (_) {} });
  },
  onWindowVisibilityChange: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('creata:window-visibility', (_ev, payload) => { try { cb(payload || {}); } catch (_) {} });
  }
});
