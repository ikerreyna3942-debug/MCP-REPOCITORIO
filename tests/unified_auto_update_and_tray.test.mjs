import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const APP_CREATA_JS = fs.readFileSync(path.join(REPO_ROOT, 'app-creata.js'), 'utf8');
const ELECTRON_MAIN_JS = fs.readFileSync(path.join(REPO_ROOT, 'native-app/electron/main.js'), 'utf8');
const VERSION_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'version.json'), 'utf8'));

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
    _dump() { return Object.fromEntries(store.entries()); }
  };
}

function bootShellInstance({ sharedLocalStorage, versionPayload, nowRef, fotosFrame = null, cotizacionFrame = null, onForceRefresh, onNativeNotify }) {
  const listeners = new Map();
  const docListeners = new Map();
  const sessionStorage = createMemoryStorage();
  const localStorage = sharedLocalStorage || createMemoryStorage();
  const nativeNotifs = [];

  class MockNotification {
    constructor(title, opts) {
      nativeNotifs.push({ title, body: (opts && opts.body) || '' });
      if (onNativeNotify) onNativeNotify(title, opts);
    }
  }
  MockNotification.permission = 'granted';

  const DateProxy = function (...args) {
    if (args.length === 0) return new Date(nowRef.value);
    return new Date(...args);
  };
  DateProxy.now = () => nowRef.value;
  DateProxy.UTC = Date.UTC;
  DateProxy.parse = Date.parse;
  DateProxy.prototype = Date.prototype;

  const sandbox = {
    Date: DateProxy,
    Notification: MockNotification,
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    URL,
    URLSearchParams,
    JSON,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Promise,
    RegExp,
    btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
    atob: (s) => Buffer.from(String(s), 'base64').toString('binary'),
    encodeURIComponent,
    decodeURIComponent,
    localStorage,
    sessionStorage,
    navigator: { onLine: true },
    fetch: async (url) => {
      if (String(url).includes('version.json')) {
        return { ok: true, text: async () => JSON.stringify(versionPayload) };
      }
      return { ok: true, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
    },
    document: {
      visibilityState: 'visible',
      getElementById: () => null,
      querySelectorAll: () => [],
      addEventListener: (ev, fn) => {
        if (!docListeners.has(ev)) docListeners.set(ev, []);
        docListeners.get(ev).push(fn);
      }
    },
    window: null
  };
  sandbox.window = sandbox;
  sandbox.__CREATA_TEST_MODE__ = true;
  sandbox.location = {
    protocol: 'https:',
    origin: 'https://ikerreyna3942-debug.github.io',
    href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html',
    pathname: '/MCP-REPOCITORIO/app-creata.html',
    search: '',
    replace: () => {},
    reload: () => {}
  };
  sandbox.addEventListener = (ev, fn) => {
    if (!listeners.has(ev)) listeners.set(ev, []);
    listeners.get(ev).push(fn);
  };

  const ctx = vm.createContext(sandbox);
  vm.runInContext(APP_CREATA_JS, ctx, { filename: 'app-creata.js' });

  let refreshCount = 0;
  sandbox.forceRefreshCreataApp = async () => {
    refreshCount += 1;
    if (onForceRefresh) onForceRefresh();
  };
  if (fotosFrame && sandbox.__CREATA_SHELL_AUTO_UPDATE__) {
    sandbox.__CREATA_SHELL_AUTO_UPDATE__.setFotosFrameForTest(fotosFrame);
  }
  if (cotizacionFrame && sandbox.__CREATA_SHELL_AUTO_UPDATE__) {
    sandbox.__CREATA_SHELL_AUTO_UPDATE__.setCotizacionFrameForTest(cotizacionFrame);
  }

  return {
    sandbox,
    api: sandbox.__CREATA_SHELL_AUTO_UPDATE__,
    getRefreshCount: () => refreshCount,
    getNativeNotifs: () => nativeNotifs,
    sessionStorage,
    localStorage
  };
}

test('Ronda 8 — version.json includes fotosVersion and dynamic assets[] for Cotizador, Shell, and Alta de Fotos', () => {
  assert.ok(VERSION_JSON.invVersion && VERSION_JSON.invVersion.startsWith('inv-'));
  assert.ok(VERSION_JSON.shellVersion && VERSION_JSON.shellVersion.startsWith('shell-'));
  assert.ok(VERSION_JSON.fotosVersion && VERSION_JSON.fotosVersion.startsWith('fotos-'));
  assert.ok(Array.isArray(VERSION_JSON.assets) && VERSION_JSON.assets.length >= 15);
  assert.ok(VERSION_JSON.assets.some((a) => a.includes('fotos-productos-app.js?v=')));
  assert.ok(VERSION_JSON.assets.some((a) => a.includes('fotos-productos-styles.css?v=')));
  assert.ok(VERSION_JSON.assets.some((a) => a.includes('inventario-app.js?v=')));
  assert.ok(VERSION_JSON.assets.some((a) => a.includes('app-creata.js?v=')));
  assert.ok(!VERSION_JSON.assets.some((a) => /inventario-data-\d+\.js/i.test(a)));
});

test('Visible update alert — Never silently reloads; triggers Cotizador red badges + EXACTLY 1 native notification per published version across restarts and multiple PC windows', async () => {
  const sharedLS = createMemoryStorage();
  const nowRef = { value: 1_700_000_000_000 };
  let totalReloads = 0;
  let totalNativeNotifs = 0;
  let cotizCheckCalls = 0;
  const staleVersionPayload = {
    invVersion: 'inv-2099-01-01.1',
    shellVersion: 'shell-2099-01-01.1',
    fotosVersion: 'fotos-2099-01-01.1',
    backNavBuild: VERSION_JSON.backNavBuild
  };
  const mockCotizFrame = {
    contentWindow: {
      __CREATA_INV_VERSION__: VERSION_JSON.invVersion,
      checkInventarioUpdate: () => { cotizCheckCalls += 1; }
    }
  };

  // Window A boots against newer published version
  const winA = bootShellInstance({
    sharedLocalStorage: sharedLS,
    versionPayload: staleVersionPayload,
    nowRef,
    cotizacionFrame: mockCotizFrame,
    onForceRefresh: () => { totalReloads += 1; },
    onNativeNotify: () => { totalNativeNotifs += 1; }
  });

  // 1) First check emits 1 native notification, pings Cotizador to paint red badges, and performs ZERO silent reloads
  assert.equal(await winA.api.check(true), true);
  assert.equal(totalReloads, 0);
  assert.equal(totalNativeNotifs, 1);
  assert.equal(cotizCheckCalls, 1);
  assert.equal(sharedLS.getItem('creata_inv_update_notified_ver_v1'), 'inv-2099-01-01.1|web');

  // 2) Immediate repeat check in same window does NOT re-notify or reload
  assert.equal(await winA.api.check(true), false);
  assert.equal(totalReloads, 0);
  assert.equal(totalNativeNotifs, 1);

  // 3) Simulated APK/iOS restart: fresh instance with EMPTY sessionStorage, same localStorage -> still 1 native notification & 0 silent reloads
  nowRef.value += 30_000;
  const restartedWin = bootShellInstance({
    sharedLocalStorage: sharedLS,
    versionPayload: staleVersionPayload,
    nowRef,
    cotizacionFrame: mockCotizFrame,
    onForceRefresh: () => { totalReloads += 1; },
    onNativeNotify: () => { totalNativeNotifs += 1; }
  });
  assert.equal(await restartedWin.api.check(true), false);
  assert.equal(totalReloads, 0);
  assert.equal(totalNativeNotifs, 1);

  // 4) Second PC Electron window B sharing localStorage -> still 1 native notification & 0 silent reloads
  nowRef.value += 15_000;
  const winB = bootShellInstance({
    sharedLocalStorage: sharedLS,
    versionPayload: staleVersionPayload,
    nowRef,
    cotizacionFrame: mockCotizFrame,
    onForceRefresh: () => { totalReloads += 1; },
    onNativeNotify: () => { totalNativeNotifs += 1; }
  });
  assert.equal(await winB.api.check(true), false);
  assert.equal(totalReloads, 0);
  assert.equal(totalNativeNotifs, 1);

  // 5) When a BRAND-NEW version is published, emits 1 new native notification (total becomes 2), still 0 silent reloads
  const winC = bootShellInstance({
    sharedLocalStorage: sharedLS,
    versionPayload: { ...staleVersionPayload, invVersion: 'inv-2099-01-01.2', shellVersion: 'shell-2099-01-01.2' },
    nowRef,
    cotizacionFrame: mockCotizFrame,
    onForceRefresh: () => { totalReloads += 1; },
    onNativeNotify: () => { totalNativeNotifs += 1; }
  });
  assert.equal(await winC.api.check(true), true);
  assert.equal(totalReloads, 0);
  assert.equal(totalNativeNotifs, 2);
});

test('Ronda 8 — fotosVersion triggers visible alert ONLY when live Fotos iframe is loaded and outdated (zero false alerts when Fotos never opened)', async () => {
  const nowRef = { value: 1_700_000_000_000 };
  const payloadWithNewerFotos = {
    invVersion: VERSION_JSON.invVersion,
    shellVersion: VERSION_JSON.shellVersion,
    fotosVersion: 'fotos-2099-99-99.9',
    backNavBuild: VERSION_JSON.backNavBuild
  };

  // Case 1: Fotos iframe NEVER opened -> NO alert, NO reload!
  let reloadsNoFrame = 0;
  let notifsNoFrame = 0;
  const noFotosWin = bootShellInstance({
    sharedLocalStorage: createMemoryStorage(),
    versionPayload: payloadWithNewerFotos,
    nowRef,
    fotosFrame: null,
    onForceRefresh: () => { reloadsNoFrame += 1; },
    onNativeNotify: () => { notifsNoFrame += 1; }
  });
  assert.equal(await noFotosWin.api.check(true), false);
  assert.equal(reloadsNoFrame, 0);
  assert.equal(notifsNoFrame, 0);

  // Case 2: Fotos iframe IS open with older version -> emits 1 visible alert/notification and 0 silent reloads!
  let reloadsWithFrame = 0;
  let notifsWithFrame = 0;
  const openFotosWin = bootShellInstance({
    sharedLocalStorage: createMemoryStorage(),
    versionPayload: payloadWithNewerFotos,
    nowRef,
    fotosFrame: { contentWindow: { __CREATA_FOTOS_VERSION__: 'fotos-2026-01-01.1' } },
    onForceRefresh: () => { reloadsWithFrame += 1; },
    onNativeNotify: () => { notifsWithFrame += 1; }
  });
  assert.equal(await openFotosWin.api.check(true), true);
  assert.equal(reloadsWithFrame, 0);
  assert.equal(notifsWithFrame, 1);
});

test('Ronda 8 — Electron main.js enforces 90s IPC debounce on creata:clear-cache-and-reload and emits tray visibility events', async () => {
  const ipcHandlers = new Map();
  let clearCacheCalls = 0;
  let loadUrlCalls = 0;
  const sentMessages = [];
  const winEventHandlers = new Map();

  const nowRef = { value: 1_700_000_000_000 };
  const DateProxy = function (...args) {
    if (args.length === 0) return new Date(nowRef.value);
    return new Date(...args);
  };
  DateProxy.now = () => nowRef.value;

  class MockBrowserWindow {
    constructor() {
      this._destroyed = false;
      this._visible = true;
      this.webContents = {
        send: (ch, payload) => sentMessages.push({ ch, payload }),
        setWindowOpenHandler: () => {},
        on: () => {},
        reloadIgnoringCache: () => { loadUrlCalls += 1; },
        canGoBack: () => false,
        canGoForward: () => false
      };
    }
    static fromWebContents() { return null; }
    isDestroyed() { return this._destroyed; }
    isVisible() { return this._visible; }
    on(ev, fn) {
      if (!winEventHandlers.has(ev)) winEventHandlers.set(ev, []);
      winEventHandlers.get(ev).push(fn);
    }
    show() { this._visible = true; }
    hide() { this._visible = false; }
    focus() {}
    loadURL() { loadUrlCalls += 1; return Promise.resolve(); }
    setContentProtection() {}
  }

  let readyCb = null;
  const mockElectron = {
    app: {
      setPath: () => {},
      getPath: () => '/tmp/creata-test',
      requestSingleInstanceLock: () => true,
      on: () => {},
      whenReady: () => ({ then: (cb) => { readyCb = cb; } }),
      isReady: () => true,
      quit: () => {}
    },
    BrowserWindow: MockBrowserWindow,
    shell: { openExternal: () => {} },
    session: {
      fromPartition: () => ({
        clearCache: async () => { clearCacheCalls += 1; },
        clearStorageData: async () => {},
        setPermissionRequestHandler: () => {}
      })
    },
    Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
    Tray: function () { this.setToolTip = () => {}; this.setContextMenu = () => {}; this.on = () => {}; },
    nativeImage: { createFromPath: () => ({ isEmpty: () => true }) },
    ipcMain: {
      handle: (ch, fn) => ipcHandlers.set(ch, fn),
      on: () => {}
    }
  };

  const sandbox = {
    Date: DateProxy,
    URL,
    Buffer,
    console,
    process: { platform: 'win32' },
    __dirname: path.join(REPO_ROOT, 'native-app/electron'),
    require: (mod) => {
      if (mod === 'electron') return mockElectron;
      if (mod === 'path') return path;
      if (mod === 'fs') return { readFileSync: () => '{}', writeFileSync: () => {}, mkdirSync: () => {}, renameSync: () => {} };
      throw new Error('Unexpected require: ' + mod);
    }
  };
  vm.runInNewContext(ELECTRON_MAIN_JS, sandbox, { filename: 'native-app/electron/main.js' });
  assert.ok(readyCb, 'app.whenReady callback registered');
  readyCb();
  await Promise.resolve();
  await Promise.resolve();

  const reloadHandler = ipcHandlers.get('creata:clear-cache-and-reload');
  assert.ok(reloadHandler, 'IPC handler creata:clear-cache-and-reload must exist');

  const baseLoadCount = loadUrlCalls;
  const baseClearCount = clearCacheCalls;

  const trustedEv = { sender: {}, senderFrame: { url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html' } };

  // 0) Untrusted IPC origin is rejected
  const rUntrusted = await reloadHandler({ sender: {}, senderFrame: { url: 'https://evil.example/app' } }, 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html?r=0');
  assert.equal(rUntrusted.ok, false);
  assert.equal(rUntrusted.error, 'untrusted_origin');

  // 1) First IPC reload runs cleanly
  const r1 = await reloadHandler(trustedEv, 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html?r=1');
  assert.equal(r1, true);
  assert.equal(clearCacheCalls, baseClearCount + 1);
  assert.equal(loadUrlCalls, baseLoadCount + 1);

  // 2) Second IPC reload 20s later is DEBOUNCED
  nowRef.value += 20_000;
  const r2 = await reloadHandler(trustedEv, 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html?r=2');
  assert.equal(r2.ok, false);
  assert.equal(r2.debounced, true);
  assert.equal(clearCacheCalls, baseClearCount + 1);
  assert.equal(loadUrlCalls, baseLoadCount + 1);

  // 3) After 90s (+1s), IPC reload is allowed again
  nowRef.value += 71_000;
  const r3 = await reloadHandler(trustedEv, 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html?r=3');
  assert.equal(r3, true);
  assert.equal(clearCacheCalls, baseClearCount + 2);

  // 4) Tray hide/minimize/show/restore events emit creata:window-visibility
  (winEventHandlers.get('hide') || []).forEach((fn) => fn());
  (winEventHandlers.get('minimize') || []).forEach((fn) => fn());
  (winEventHandlers.get('show') || []).forEach((fn) => fn());
  (winEventHandlers.get('restore') || []).forEach((fn) => fn());

  const visEvents = JSON.parse(JSON.stringify(sentMessages.filter((m) => m.ch === 'creata:window-visibility').map((m) => m.payload)));
  assert.deepEqual(visEvents, [
    { visible: false, reason: 'hide' },
    { visible: false, reason: 'minimize' },
    { visible: true, reason: 'show' },
    { visible: true, reason: 'restore' }
  ]);
});

test('Mandatory installer update — Enforces minDesktopVersion (PC) and minApkCode (Android) without false positives on legacy binaries', async () => {
  const nowRef = { value: 1_700_000_000_000 };
  assert.ok(typeof VERSION_JSON.minDesktopVersion === 'string');

  const oldDesktop = bootShellInstance({
    sharedLocalStorage: createMemoryStorage(),
    versionPayload: { ...VERSION_JSON, minDesktopVersion: '2.0.0' },
    nowRef
  });
  oldDesktop.sandbox.creataNative = { isDesktopApp: true, appVersion: '1.0.5' };
  assert.equal(await oldDesktop.api.check(true), true);
  assert.equal(oldDesktop.api.getMandatoryUpdateState().mode, 'installer');
  assert.ok(oldDesktop.api.getMandatoryUpdateState().downloadUrl.includes('descargar.html'));

  const oldApk = bootShellInstance({
    sharedLocalStorage: createMemoryStorage(),
    versionPayload: { ...VERSION_JSON, minApkCode: 200 },
    nowRef
  });
  oldApk.sandbox.AndroidPdfBridge = { getAppVersionCode: () => 164 };
  assert.equal(await oldApk.api.check(true), true);
  assert.equal(oldApk.api.getMandatoryUpdateState().mode, 'installer');
  assert.ok(oldApk.api.getMandatoryUpdateState().downloadUrl.includes('descargar.html'));

  const legacyDesktop = bootShellInstance({
    sharedLocalStorage: createMemoryStorage(),
    versionPayload: { ...VERSION_JSON, minDesktopVersion: '2.0.0' },
    nowRef
  });
  legacyDesktop.sandbox.creataNative = { isDesktopApp: true };
  assert.equal(await legacyDesktop.api.check(true), false);
  assert.equal(legacyDesktop.api.getMandatoryUpdateState(), null);
});
