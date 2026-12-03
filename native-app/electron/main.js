const { app, BrowserWindow, shell, session, Menu } = require('electron');
const path = require('path');

const APP_URL = 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html';
const ALLOWED_HOSTS = new Set([
  'ikerreyna3942-debug.github.io',
  'script.google.com',
  'script.googleusercontent.com',
  'docs.google.com',
  'drive.google.com',
  'lh3.googleusercontent.com',
  'accounts.google.com'
]);

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build-assets', 'icon.png');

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
      sandbox: true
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

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL) => {
    if (errorCode === -3) return; // ERR_ABORTED
    if (validatedURL && validatedURL.startsWith('http')) {
      mainWindow.loadFile(path.join(__dirname, '..', 'www', 'index.html'));
    }
  });

  mainWindow.loadURL(APP_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
