const { app, BrowserWindow, shell, session, Menu, Tray, nativeImage, ipcMain } = require('electron');
const path = require('path');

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
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(safeUrl).catch(() => {
      try { mainWindow.webContents.reloadIgnoringCache(); } catch (_) {}
    });
    mainWindow.show();
    mainWindow.focus();
  }
  return true;
}

ipcMain.handle('creata:clear-cache-and-reload', async (_ev, targetUrl) => {
  return clearSessionCacheAndReload(targetUrl);
});

const gotLock = app.requestSingleInstanceLock ? app.requestSingleInstanceLock() : true;
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function setupTray(iconPath) {
  if (appTray) return;
  try {
    const img = nativeImage.createFromPath(iconPath);
    appTray = new Tray(img.isEmpty() ? iconPath : img.resize({ width: 16, height: 16 }));
    appTray.setToolTip('CREATA Muebles — Notificaciones activas en segundo plano');
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Abrir CREATA Muebles',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            createWindow();
          }
        }
      },
      {
        label: '↻ Actualizar última versión',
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

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build-assets', 'icon.png');
  setupTray(iconPath);

  mainWindow = new BrowserWindow({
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

  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
  }

  // Permitir cámara, portapapeles y notificaciones dentro de la app (sesión persistente)
  const appSession = session.fromPartition('persist:creata_app');
  appSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen'];
    callback(allowed.includes(permission));
  });

  // Al cerrar la ventana, ocultar en la bandeja del sistema para seguir recibiendo notificaciones 24/7
  mainWindow.on('close', (ev) => {
    if (!isQuitting && appTray) {
      ev.preventDefault();
      mainWindow.hide();
    }
  });

  // Abrir enlaces externos (WhatsApp, Google Drive, PDFs externos) en el navegador predeterminado
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
        if (!ALLOWED_HOSTS.has(parsed.hostname)) {
          shell.openExternal(url);
          return { action: 'deny' };
        }
      }
    } catch (_) {}
    return { action: 'allow' };
  });

  function triggerDesktopBack() {
    if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.webContents) return;
    const js = '(function(){try{return typeof window.__creataHandleNativeBack==="function"?String(window.__creataHandleNativeBack("desktop_back")||""):"";}catch(e){return "";}})()';
    mainWindow.webContents.executeJavaScript(js, true).then((res) => {
      if (res === 'handled' || res === 'armed' || res === 'blocked' || res === 'root') return;
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && mainWindow.webContents.canGoBack()) {
        mainWindow.webContents.goBack();
      }
    }).catch(() => {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && mainWindow.webContents.canGoBack()) {
        mainWindow.webContents.goBack();
      }
    });
  }

  // Botones laterales del ratón / teclas multimedia en Windows y Linux
  mainWindow.on('app-command', (_ev, cmd) => {
    if (cmd === 'browser-backward') {
      triggerDesktopBack();
    } else if (cmd === 'browser-forward' && mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.canGoForward()) {
      mainWindow.webContents.goForward();
    }
  });

  // Gestos de trackpad de 2 dedos en macOS
  mainWindow.on('swipe', (_ev, direction) => {
    if (direction === 'left') {
      triggerDesktopBack();
    } else if (direction === 'right' && mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.canGoForward()) {
      mainWindow.webContents.goForward();
    }
  });

  // Atajos nativos de retroceso en escritorio (Alt+Izquierda en Windows/Linux, Cmd+[ en macOS, BrowserBack)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (!input || input.type !== 'keyDown') return;
    const isMac = process.platform === 'darwin';
    const isBackShortcut =
      input.key === 'BrowserBack' ||
      input.key === 'GoBack' ||
      (!isMac && input.alt && !input.control && !input.meta && input.key === 'ArrowLeft') ||
      (isMac && input.meta && !input.control && !input.alt && input.key === '[');
    if (isBackShortcut) {
      event.preventDefault();
      triggerDesktopBack();
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL) => {
    if (errorCode === -3) return; // ERR_ABORTED
    if (validatedURL && validatedURL.startsWith('http')) {
      mainWindow.loadFile(path.join(__dirname, '..', 'www', 'index.html'));
    }
  });

  appSession.clearCache().catch(() => {}).finally(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL(APP_URL);
    }
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.whenReady().then(() => {
  createWindow();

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
