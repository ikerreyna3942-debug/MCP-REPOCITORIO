const { app, BrowserWindow, shell, session, Menu, Tray, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_URL = 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html';
const ALLOWED_HOSTS = new Set([
  'ikerreyna3942-debug.github.io',
  'script.google.com',
  'script.googleusercontent.com',
  'docs.google.com',
  'drive.google.com',
  'lh3.googleusercontent.com',
  'accounts.google.com',
  'ntfy.sh'
]);

// Todos los .exe (instalado, portable, actualizado) comparten la misma carpeta de datos y por tanto la misma sesión.
try { app.setPath('userData', path.join(app.getPath('appData'), 'CREATA Muebles')); } catch (_) {}

const appWindows = new Set();
let mainWindow = null;
let appTray = null;
let isQuitting = false;

async function clearSessionCacheAndReload(targetUrl) {
  const appSession = session.fromPartition('persist:creata_app');
  try { await appSession.clearCache(); } catch (_) {}
  try {
    await appSession.clearStorageData({
      storages: ['serviceworkers', 'cachestorage']
    });
  } catch (_) {}
  let safeUrl = APP_URL + '?r=' + Date.now();
  try {
    if (typeof targetUrl === 'string' && targetUrl.startsWith('https://ikerreyna3942-debug.github.io/')) {
      safeUrl = targetUrl;
    }
  } catch (_) {}
  const wins = Array.from(appWindows).filter((w) => w && !w.isDestroyed());
  if (!wins.length) { createWindow(); return true; }
  for (const w of wins) {
    // Solo la ventana que pidió la actualización cambia de URL; las demás recargan sin caché.
    if (w === mainWindow) {
      await w.loadURL(safeUrl).catch(() => { try { w.webContents.reloadIgnoringCache(); } catch (_) {} });
      w.show();
      w.focus();
    } else {
      try { w.webContents.reloadIgnoringCache(); } catch (_) {}
    }
  }
  return true;
}

const RELOAD_IPC_DEBOUNCE_MS = 90000;
let lastIpcReloadAtMs = 0;

const APP_ORIGIN = 'https://ikerreyna3942-debug.github.io';
const ALLOWED_VAULT_KEYS = new Set([
  'creata_app4_pilot_session_v1',
  'creata_inv_advisor_session_v1',
  'creata_private_kevin_fotos_v1',
  'creata_private_kevin_hist_v1',
  'creata_inv_presence_dev_v1'
]);
const MAX_VAULT_VALUE_BYTES = 16384;

function isTrustedAppUrl(rawUrl) {
  try {
    const s = String(rawUrl || '').trim();
    if (!s) return false;
    if (typeof URL === 'function') {
      const u = new URL(s);
      return u.origin === APP_ORIGIN || u.protocol === 'file:';
    }
    return s === APP_ORIGIN || s.startsWith(APP_ORIGIN + '/') || s.startsWith('file://');
  } catch (_) {
    return false;
  }
}

function isTrustedIpcEvent(ev) {
  try {
    const url = (ev && ev.senderFrame && ev.senderFrame.url) || (ev && ev.sender && typeof ev.sender.getURL === 'function' ? ev.sender.getURL() : '');
    return isTrustedAppUrl(url);
  } catch (_) {
    return false;
  }
}

ipcMain.handle('creata:clear-cache-and-reload', async (ev, targetUrl) => {
  if (!isTrustedIpcEvent(ev)) return { ok: false, error: 'untrusted_origin' };
  const now = Date.now();
  if (lastIpcReloadAtMs > 0 && (now - lastIpcReloadAtMs) < RELOAD_IPC_DEBOUNCE_MS) {
    return { ok: false, debounced: true };
  }
  lastIpcReloadAtMs = now;
  try {
    const w = BrowserWindow.fromWebContents(ev.sender);
    if (w && !w.isDestroyed()) mainWindow = w;
  } catch (_) {}
  return clearSessionCacheAndReload(targetUrl);
});

// ── Bóveda de sesión compartida en disco: iniciar sesión 1 vez sirve para todas las ventanas y programas ──
function vaultPath() {
  return path.join(app.getPath('userData'), 'creata-shared-auth-v1.json');
}
function sanitizeVaultItems(rawItems) {
  const clean = {};
  if (rawItems && typeof rawItems === 'object') {
    Object.keys(rawItems).forEach((k) => {
      if (!ALLOWED_VAULT_KEYS.has(k)) return;
      const val = rawItems[k];
      if (typeof val === 'string' && Buffer.byteLength(val, 'utf8') <= MAX_VAULT_VALUE_BYTES) {
        clean[k] = val;
      }
    });
  }
  return clean;
}
function readVault() {
  try {
    const j = JSON.parse(fs.readFileSync(vaultPath(), 'utf8'));
    if (j && typeof j === 'object') {
      return {
        items: sanitizeVaultItems(j.items),
        explicitLogout: Boolean(j.explicitLogout),
        revision: Number(j.revision || 0)
      };
    }
  } catch (_) {}
  return { items: {}, explicitLogout: false, revision: 0 };
}
function writeVault(v) {
  try {
    const p = vaultPath();
    const tmp = p + '.tmp';
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(v), 'utf8');
    fs.renameSync(tmp, p);
    return true;
  } catch (_) {
    return false;
  }
}
function broadcastVault(channel, sender) {
  appWindows.forEach((w) => {
    try {
      if (w && !w.isDestroyed() && (!sender || w.webContents !== sender)) w.webContents.send(channel, readVault());
    } catch (_) {}
  });
}
ipcMain.on('creata:read-shared-auth-sync', (ev) => {
  ev.returnValue = isTrustedIpcEvent(ev) ? readVault() : { items: {}, explicitLogout: false, revision: 0 };
});
ipcMain.handle('creata:read-shared-auth', (ev) => {
  return isTrustedIpcEvent(ev) ? readVault() : { items: {}, explicitLogout: false, revision: 0 };
});
ipcMain.handle('creata:write-shared-auth', (ev, items) => {
  if (!isTrustedIpcEvent(ev)) return false;
  const cur = readVault();
  const clean = sanitizeVaultItems(items);
  if (!Object.keys(clean).length) return false;
  const hasExplicitSession = Boolean(clean.creata_app4_pilot_session_v1 || clean.creata_inv_advisor_session_v1);
  if (cur.explicitLogout && !hasExplicitSession) return false;
  const nextItems = Object.assign({}, cur.items, clean);
  if (items && typeof items === 'object') {
    Object.keys(items).forEach((k) => {
      if (ALLOWED_VAULT_KEYS.has(k) && (items[k] === null || items[k] === '')) {
        delete nextItems[k];
      }
    });
  }
  const ok = writeVault({ items: nextItems, explicitLogout: false, revision: (cur.revision || 0) + 1 });
  if (ok) broadcastVault('creata:shared-auth-changed', ev.sender);
  return ok;
});
ipcMain.handle('creata:clear-shared-auth', (ev) => {
  if (!isTrustedIpcEvent(ev)) return false;
  const cur = readVault();
  const ok = writeVault({ items: {}, explicitLogout: true, revision: (cur.revision || 0) + 1 });
  if (ok) broadcastVault('creata:shared-auth-changed', ev.sender);
  return ok;
});
ipcMain.handle('creata:open-new-window', (ev) => {
  if (!isTrustedIpcEvent(ev)) return false;
  createWindow();
  return true;
});
ipcMain.on('creata:get-app-version', (ev) => {
  ev.returnValue = isTrustedIpcEvent(ev) ? String(app.getVersion() || '') : '';
});

const gotLock = app.requestSingleInstanceLock ? app.requestSingleInstanceLock() : true;
if (!gotLock) {
  app.quit();
} else {
  // Abrir el programa otra vez (otro .exe o acceso directo) crea una ventana nueva ya con sesión.
  app.on('second-instance', () => {
    if (app.isReady()) createWindow();
  });
}

function setupMacMinimalMenu() {
  if (process.platform !== 'darwin') return;
  try {
    const template = [
      {
        label: app.name || 'CREATA Muebles',
        submenu: [
          { role: 'about', label: 'Acerca de CREATA Muebles' },
          { type: 'separator' },
          { role: 'hide', label: 'Ocultar' },
          { role: 'hideOthers', label: 'Ocultar otros' },
          { role: 'unhide', label: 'Mostrar todo' },
          { type: 'separator' },
          {
            label: 'Salir por completo',
            accelerator: 'Command+Q',
            click: () => {
              isQuitting = true;
              app.quit();
            }
          }
        ]
      },
      {
        label: 'Editar',
        submenu: [
          { role: 'undo', label: 'Deshacer' },
          { role: 'redo', label: 'Rehacer' },
          { type: 'separator' },
          { role: 'cut', label: 'Cortar' },
          { role: 'copy', label: 'Copiar' },
          { role: 'paste', label: 'Pegar' },
          { role: 'selectAll', label: 'Seleccionar todo' }
        ]
      },
      {
        label: 'Ventana',
        submenu: [
          {
            label: 'Nueva ventana',
            accelerator: 'Command+N',
            click: () => { createWindow(); }
          },
          { role: 'minimize', label: 'Minimizar' },
          { role: 'close', label: 'Cerrar ventana' }
        ]
      }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  } catch (_) {}
}

function setupTray(iconPath) {
  if (appTray) return;
  try {
    const img = nativeImage.createFromPath(iconPath);
    const resized = img.isEmpty() ? iconPath : img.resize({ width: 16, height: 16 });
    if (process.platform === 'darwin' && resized && typeof resized.setTemplateImage === 'function') {
      try { resized.setTemplateImage(true); } catch (_) {}
    }
    appTray = new Tray(resized);
    appTray.setToolTip('CREATA Muebles — Notificaciones activas en segundo plano');
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Abrir CREATA Muebles',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            createWindow();
          }
        }
      },
      {
        label: 'Abrir nueva ventana',
        click: () => { createWindow(); }
      },
      {
        label: 'Actualizar',
        click: () => {
          clearSessionCacheAndReload('').catch(() => {});
        }
      },
      { type: 'separator' },
      {
        label: 'Salir por completo',
        click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);
    appTray.setContextMenu(contextMenu);
    appTray.on('click', () => {
      if (!mainWindow) {
        createWindow();
        return;
      }
      if (mainWindow.isVisible()) mainWindow.focus();
      else {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (_) {}
}

let sessionPermissionsConfigured = false;
function configureAppSessionOnce() {
  if (sessionPermissionsConfigured) return;
  sessionPermissionsConfigured = true;
  try {
    const appSession = session.fromPartition('persist:creata_app');
    appSession.setPermissionRequestHandler((webContents, permission, callback) => {
      const reqUrl = webContents && typeof webContents.getURL === 'function' ? webContents.getURL() : '';
      if (!isTrustedAppUrl(reqUrl)) {
        callback(false);
        return;
      }
      const allowed = ['media', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen'];
      callback(allowed.includes(permission));
    });
  } catch (_) {}
}

function clearCacheIfBinaryVersionChanged() {
  try {
    const curVer = typeof app.getVersion === 'function' ? String(app.getVersion() || '') : '';
    if (!curVer) return Promise.resolve();
    const verFile = path.join(app.getPath('userData'), 'creata-app-bin-ver.txt');
    let prevVer = '';
    try { prevVer = fs.readFileSync(verFile, 'utf8').trim(); } catch (_) {}
    if (prevVer === curVer) return Promise.resolve();
    try {
      fs.mkdirSync(path.dirname(verFile), { recursive: true });
      fs.writeFileSync(verFile, curVer, 'utf8');
    } catch (_) {}
    if (!prevVer) return Promise.resolve();
    const appSession = session.fromPartition('persist:creata_app');
    return appSession.clearCache().catch(() => {});
  } catch (_) {
    return Promise.resolve();
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build-assets', 'icon.png');
  setupTray(iconPath);
  configureAppSessionOnce();

  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 390,
    minHeight: 660,
    title: 'CREATA Muebles',
    backgroundColor: '#11161D',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:creata_app',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  appWindows.add(win);
  mainWindow = win;
  win.on('focus', () => { mainWindow = win; });
  win.on('closed', () => {
    appWindows.delete(win);
    if (mainWindow === win) mainWindow = Array.from(appWindows)[0] || null;
  });

  if (process.platform === 'darwin') {
    setupMacMinimalMenu();
  } else {
    Menu.setApplicationMenu(null);
  }

  win.webContents.on('context-menu', (_ev, params) => {
    try {
      const p = params || {};
      const hasSel = Boolean(p.selectionText && String(p.selectionText).trim());
      if (p.isEditable) {
        const flags = p.editFlags || {};
        Menu.buildFromTemplate([
          { role: 'undo', label: 'Deshacer', enabled: flags.canUndo !== false },
          { role: 'redo', label: 'Rehacer', enabled: flags.canRedo !== false },
          { type: 'separator' },
          { role: 'cut', label: 'Cortar', enabled: flags.canCut !== false },
          { role: 'copy', label: 'Copiar', enabled: flags.canCopy !== false },
          { role: 'paste', label: 'Pegar', enabled: flags.canPaste !== false },
          { type: 'separator' },
          { role: 'selectAll', label: 'Seleccionar todo', enabled: flags.canSelectAll !== false }
        ]).popup({ window: win });
      } else if (hasSel) {
        Menu.buildFromTemplate([
          { role: 'copy', label: 'Copiar' }
        ]).popup({ window: win });
      }
    } catch (_) {}
  });

  const emitWindowVisibility = (visible, reason) => {
    try {
      if (win && !win.isDestroyed() && win.webContents) {
        win.webContents.send('creata:window-visibility', { visible: Boolean(visible), reason: String(reason || '') });
      }
    } catch (_) {}
  };
  win.on('hide', () => emitWindowVisibility(false, 'hide'));
  win.on('minimize', () => emitWindowVisibility(false, 'minimize'));
  win.on('show', () => emitWindowVisibility(true, 'show'));
  win.on('restore', () => emitWindowVisibility(true, 'restore'));

  // Al cerrar la ventana, ocultar en la bandeja del sistema para seguir recibiendo notificaciones 24/7
  win.on('close', (ev) => {
    // Solo la última ventana abierta se esconde en la bandeja; las extra se cierran normal.
    const visibleCount = Array.from(appWindows).filter((w) => w && !w.isDestroyed() && w.isVisible()).length;
    if (!isQuitting && appTray && visibleCount <= 1) {
      ev.preventDefault();
      mainWindow = win;
      mainWindow.hide();
    }
  });

  // Restringir navegación del marco principal al origen oficial de CREATA; abrir externos en navegador del sistema
  win.webContents.on('will-navigate', (ev, targetUrl) => {
    if (isTrustedAppUrl(targetUrl)) return;
    ev.preventDefault();
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
        shell.openExternal(targetUrl);
      }
    } catch (_) {}
  });

  // Abrir enlaces externos (WhatsApp, Google Drive, PDFs externos) en el navegador predeterminado sin exponer preload
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'blob:' || parsed.origin === APP_ORIGIN) {
        return { action: 'allow' };
      }
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    } catch (_) {}
    return { action: 'deny' };
  });

  function triggerDesktopBack() {
    if (!win || win.isDestroyed() || !win.webContents) return;
    const js = '(function(){try{return typeof window.__creataHandleNativeBack==="function"?String(window.__creataHandleNativeBack("desktop_back")||""):"";}catch(e){return "";}})()';
    win.webContents.executeJavaScript(js, true).then((res) => {
      if (res === 'handled' || res === 'armed' || res === 'blocked' || res === 'root') return;
      if (win && !win.isDestroyed() && win.webContents && win.webContents.canGoBack()) {
        win.webContents.goBack();
      }
    }).catch(() => {
      if (win && !win.isDestroyed() && win.webContents && win.webContents.canGoBack()) {
        win.webContents.goBack();
      }
    });
  }

  // Botones laterales del ratón / teclas multimedia en Windows y Linux
  win.on('app-command', (_ev, cmd) => {
    if (cmd === 'browser-backward') {
      triggerDesktopBack();
    } else if (cmd === 'browser-forward' && win && !win.isDestroyed() && win.webContents.canGoForward()) {
      win.webContents.goForward();
    }
  });

  // Gestos de trackpad de 2 dedos en macOS
  win.on('swipe', (_ev, direction) => {
    if (direction === 'left') {
      triggerDesktopBack();
    } else if (direction === 'right' && win && !win.isDestroyed() && win.webContents.canGoForward()) {
      win.webContents.goForward();
    }
  });

  // Atajos nativos de retroceso en escritorio + bloqueo silencioso de DevTools y recarga forzada (A7)
  win.webContents.on('before-input-event', (event, input) => {
    if (!input || input.type !== 'keyDown') return;
    const isMac = process.platform === 'darwin';
    const keyLow = String(input.key || '').toLowerCase();
    const isDevToolsShortcut =
      input.key === 'F12' ||
      (isMac && input.meta && input.alt && keyLow === 'i') ||
      (!isMac && input.control && input.shift && keyLow === 'i');
    const isReloadShortcut =
      (isMac && input.meta && keyLow === 'r') ||
      (!isMac && input.control && keyLow === 'r') ||
      input.key === 'F5';
    if (isDevToolsShortcut || isReloadShortcut) {
      event.preventDefault();
      return;
    }
    const isBackShortcut =
      input.key === 'BrowserBack' ||
      input.key === 'GoBack' ||
      (!isMac && input.alt && !input.control && !input.meta && input.key === 'ArrowLeft') ||
      (isMac && input.meta && !input.control && !input.alt && input.key === '[');
    const isNewWin = (isMac ? input.meta : input.control) && !input.alt && !input.shift && keyLow === 'n';
    if (isNewWin) {
      event.preventDefault();
      createWindow();
      return;
    }
    if (isBackShortcut) {
      event.preventDefault();
      triggerDesktopBack();
    }
  });

  // Ronda 11 (A6): ignorar fallos transitorios de iframes secundarios (isMainFrame === false)
  win.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL, isMainFrame) => {
    if (errorCode === -3) return; // ERR_ABORTED
    if (isMainFrame === false) return;
    if (validatedURL && validatedURL.startsWith('http')) {
      win.loadFile(path.join(__dirname, '..', 'www', 'index.html'));
    }
  });

  // Ronda 11 (A1): cargar APP_URL directo aprovechando el caché HTTP (clearCache solo al presionar Actualizar o al cambiar versión del binario)
  if (win && !win.isDestroyed()) {
    win.loadURL(APP_URL);
  }
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.whenReady().then(() => {
  configureAppSessionOnce();
  if (process.platform === 'darwin') setupMacMinimalMenu();
  clearCacheIfBinaryVersionChanged().finally(() => {
    createWindow();
  });

  app.on('activate', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (isQuitting && process.platform !== 'darwin') app.quit();
});
