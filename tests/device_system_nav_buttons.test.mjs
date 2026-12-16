import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const BACK_NAV_SRC = fs.readFileSync(path.join(REPO_ROOT, 'creata-back-nav.js'), 'utf8');
const APP_CREATA_JS = fs.readFileSync(path.join(REPO_ROOT, 'app-creata.js'), 'utf8');
const APP_CREATA_CSS = fs.readFileSync(path.join(REPO_ROOT, 'app-creata-styles.css'), 'utf8');
const CATALOGO_HTML = fs.readFileSync(path.join(REPO_ROOT, 'catalogo-cliente.html'), 'utf8');
const DESCARGAR_HTML = fs.readFileSync(path.join(REPO_ROOT, 'descargar.html'), 'utf8');
const ELECTRON_MAIN = fs.readFileSync(path.join(REPO_ROOT, 'native-app', 'electron', 'main.js'), 'utf8');
const WORKFLOW_YML = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'build-creata-app.yml'), 'utf8');

function createHarness(opts = {}) {
  let nowMs = 10000;
  let nextTimerId = 1;
  const timers = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const cssProps = new Map();
  const elsById = new Map();

  const makeEl = (tag, id = '') => {
    const classes = new Set();
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      id,
      textContent: '',
      children: [],
      style: { setProperty(k, v) { cssProps.set(k, v); } },
      classList: {
        add(...cs) { cs.forEach((c) => classes.add(c)); },
        remove(...cs) { cs.forEach((c) => classes.delete(c)); },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { if (k === 'id') { el.id = v; elsById.set(v, el); } },
      getAttribute() { return ''; },
      appendChild(child) {
        el.children.push(child);
        if (child && child.id) elsById.set(child.id, child);
        return child;
      }
    };
    if (id) elsById.set(id, el);
    return el;
  };

  const head = makeEl('HEAD');
  const body = makeEl('BODY');
  const docEl = makeEl('HTML');

  const doc = {
    head,
    body,
    documentElement: docEl,
    activeElement: body,
    getElementById(id) { return elsById.get(id) || null; },
    querySelector() { return null; },
    createElement(tag) { return makeEl(tag); },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    dispatch(type, ev = {}) {
      const event = Object.assign({ type, preventDefault() { event.defaultPrevented = true; } }, ev);
      for (const fn of (docListeners.get(type) || []).slice()) fn(event);
      return event;
    }
  };

  const historyCalls = { replace: 0, push: 0, back: 0, go: 0 };
  const history = {
    replaceState() { historyCalls.replace++; },
    pushState() { historyCalls.push++; },
    back() { historyCalls.back++; },
    go() { historyCalls.go++; }
  };

  const parentSyncCalls = [];
  const parentBackCalls = [];
  const win = {
    document: doc,
    history,
    location: { pathname: '/app-creata.html', search: opts.search || '', hash: '', origin: 'https://ikerreyna3942-debug.github.io' },
    navigator: { platform: opts.platform || 'Win32', userAgent: opts.userAgent || 'Mozilla/5.0' },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, { fn, at: nowMs + ms });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  win.window = win;
  win.parent = opts.embedded
    ? {
        __creataSyncEmbeddedBackDepth(reason) { parentSyncCalls.push(reason); },
        __creataHandleNativeBack(source) { parentBackCalls.push(source); return 'handled'; }
      }
    : win;

  const sandbox = {
    window: win,
    document: doc,
    navigator: win.navigator,
    history,
    location: win.location,
    setTimeout: win.setTimeout,
    clearTimeout: win.clearTimeout,
    Date: { now: () => nowMs },
    Math, Number, String, Boolean, Object, Array, Map, Set, RegExp, Error, console
  };
  vm.runInNewContext(BACK_NAV_SRC, sandbox, { filename: 'creata-back-nav.js' });

  return {
    win,
    doc,
    cssProps,
    elsById,
    historyCalls,
    parentSyncCalls,
    parentBackCalls,
    now: () => nowMs,
    advance(ms) {
      nowMs += ms;
      for (const [id, t] of Array.from(timers.entries())) {
        if (t.at <= nowMs) {
          timers.delete(id);
          t.fn();
        }
      }
    }
  };
}

test('Android native back (3-button & gesture): unwinds steps, arms 2.5s double-back toast, and exits on 2nd press', () => {
  const h = createHarness();
  let modalOpen = true;
  let filterOn = true;

  const ctrl = h.win.CreataBackNav.createController({
    appId: 'android_test',
    now: h.now,
    setTimer: h.win.setTimeout,
    clearTimer: h.win.clearTimeout,
    steps: [
      { id: 'modal', isActive: () => modalOpen, undo: () => { modalOpen = false; }, toast: 'Modal cerrado' },
      { id: 'filter', isActive: () => filterOn, undo: () => { filterOn = false; }, toast: 'Filtro limpiado' }
    ]
  });
  ctrl.init();

  assert.equal(typeof h.win.__creataHandleNativeBack, 'function');
  assert.equal(h.win.__creataHandleNativeBack('android_back'), 'handled');
  assert.equal(modalOpen, false);
  assert.equal(filterOn, true);

  assert.equal(h.win.__creataHandleNativeBack('android_back'), 'handled');
  assert.equal(filterOn, false);

  // Clean root: 1st Android Back arms 2.5s exit guard
  assert.equal(h.win.__creataHandleNativeBack('android_back'), 'armed');
  assert.match(h.elsById.get('creataBackNavToast').textContent, /Presiona Atrás otra vez para salir/);

  // 2nd Android Back within 2.5s returns 'exit' for MainActivity native exit
  h.advance(600);
  assert.equal(h.win.__creataHandleNativeBack('android_back'), 'exit');
});

test('Desktop back (Windows Alt+Left / Mouse Back & macOS Cmd+[): unwinds layers and never exits window at root', () => {
  const hWin = createHarness({ platform: 'Win32' });
  let layer = true;
  const ctrlWin = hWin.win.CreataBackNav.createController({
    appId: 'win_test',
    now: hWin.now,
    steps: [{ id: 'layer', isActive: () => layer, undo: () => { layer = false; } }]
  });
  ctrlWin.init();

  const ev = hWin.doc.dispatch('keydown', { key: 'ArrowLeft', altKey: true });
  assert.equal(ev.defaultPrevented, true);
  assert.equal(layer, false);
  assert.equal(hWin.win.__creataHandleNativeBack('desktop_back'), 'root');

  const hMac = createHarness({ platform: 'MacIntel' });
  let macLayer = true;
  const ctrlMac = hMac.win.CreataBackNav.createController({
    appId: 'mac_test',
    now: hMac.now,
    steps: [{ id: 'layer', isActive: () => macLayer, undo: () => { macLayer = false; } }]
  });
  ctrlMac.init();

  const macEv = hMac.doc.dispatch('keydown', { key: '[', metaKey: true });
  assert.equal(macEv.defaultPrevented, true);
  assert.equal(macLayer, false);
});

test('Embedded iframe (?embed=1) forwards clicks & hardware back shortcuts to parent shell with ZERO history mutations', () => {
  const h = createHarness({ embedded: true, search: '?embed=1' });
  const ctrl = h.win.CreataBackNav.createController({
    appId: 'emb_module',
    now: h.now,
    steps: [{ id: 'm', isActive: () => true, undo: () => {} }]
  });
  ctrl.init();

  h.doc.dispatch('click');
  assert.ok(h.parentSyncCalls.length >= 1, 'Embedded clicks must arm parent shell back depth');
  assert.equal(h.historyCalls.push, 0);
  assert.equal(h.historyCalls.replace, 0);

  const backKeyEv = h.doc.dispatch('keydown', { key: 'BrowserBack' });
  assert.equal(backKeyEv.defaultPrevented, true);
  assert.deepEqual(h.parentBackCalls, ['shortcut']);

  assert.equal(h.win.__creataSetSafeAreaInsets(28, 0, 48, 0), true);
  assert.equal(h.cssProps.get('--creata-safe-top'), '28px');
  assert.equal(h.cssProps.get('--creata-safe-bottom'), '48px');
});

test('Android Chrome/PWA CloseWatcher catches Back without closing app, unwinds modal, arms 2.5s guard, and skips pushState when userActivation is inactive', () => {
  const h = createHarness({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/136.0.0.0 Mobile Safari/537.36' });
  const watchers = [];
  h.win.CloseWatcher = class FakeCloseWatcher {
    constructor() {
      this.destroyed = false;
      watchers.push(this);
    }
    destroy() { this.destroyed = true; }
  };
  h.win.navigator.userActivation = { isActive: false };

  let modal = true;
  const ctrl = h.win.CreataBackNav.createController({
    appId: 'android_pwa_cw',
    now: h.now,
    setTimer: h.win.setTimeout,
    clearTimer: h.win.clearTimeout,
    steps: [{ id: 'settings', isActive: () => modal, undo: () => { modal = false; }, toast: 'Cerrando configuración' }]
  });
  ctrl.init();

  // Inactive userActivation must NOT push skippable history entries
  h.doc.dispatch('click');
  assert.equal(h.historyCalls.push, 0, 'Must never pushState without active Chrome UserActivation');

  // Active userActivation DOES push non-skippable entry
  h.win.navigator.userActivation.isActive = true;
  h.doc.dispatch('click');
  assert.equal(h.historyCalls.push, 1);

  // Free CloseWatcher was armed on init()
  assert.equal(watchers.length, 1);

  // 1st Android Back fires CloseWatcher.onclose -> closes modal and re-arms fresh CloseWatcher
  watchers[0].onclose();
  assert.equal(modal, false);
  h.advance(10);
  assert.equal(watchers.length, 2, 'Fresh CloseWatcher must be armed after closing modal');

  // 2nd Android Back at clean root -> arms 2.5s exit toast and leaves CloseWatcher unarmed so next Back exits natively
  watchers[1].onclose();
  assert.match(h.elsById.get('creataBackNavToast').textContent, /Presiona Atrás otra vez para salir/);
  assert.equal(watchers.length, 2, 'No CloseWatcher while exit guard is armed so 2nd Back exits');

  // If user does NOT press Back again within 2.5s, timer re-arms CloseWatcher
  h.advance(2600);
  assert.equal(watchers.length, 3, 'CloseWatcher must re-arm after 2.5s exit guard expires');
});

test('Embedded iframe (?embed=1) on Android PWA arms its own CloseWatcher with ZERO history mutations and coordinates 2-step exit with host shell', () => {
  const h = createHarness({
    embedded: true,
    search: '?embed=1',
    userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/136.0.0.0 Mobile Safari/537.36'
  });
  let prepareExitCalls = 0;
  let nextParentAction = 'handled';
  h.win.parent.__creataHandleNativeBack = (src) => {
    h.parentBackCalls.push(src);
    return nextParentAction;
  };
  h.win.parent.__creataPrepareNativeExit = () => {
    prepareExitCalls++;
    if (typeof h.win.__creataDisarmEmbeddedCloseWatcher === 'function') {
      h.win.__creataDisarmEmbeddedCloseWatcher();
    }
  };

  const watchers = [];
  h.win.CloseWatcher = class FakeEmbeddedCloseWatcher {
    constructor() {
      this.destroyed = false;
      watchers.push(this);
    }
    destroy() { this.destroyed = true; }
  };

  const ctrl = h.win.CreataBackNav.createController({
    appId: 'inventario_embedded_cw',
    now: h.now,
    setTimer: h.win.setTimeout,
    clearTimer: h.win.clearTimeout,
    steps: [{ id: 'modal', isActive: () => true, undo: () => {} }]
  });
  ctrl.init();

  assert.equal(h.historyCalls.replace, 0, 'Embedded iframe must never mutate history.replaceState');
  assert.equal(h.historyCalls.push, 0, 'Embedded iframe must never mutate history.pushState');
  assert.equal(watchers.length, 1, 'Embedded iframe must arm its own Android CloseWatcher on init');

  // 1st Back inside focused iframe unwinds modal via parent and re-arms iframe CloseWatcher
  watchers[0].onclose();
  assert.deepEqual(h.parentBackCalls, ['android_back']);
  h.advance(10);
  assert.equal(watchers.length, 2, 'Embedded CloseWatcher must re-arm after handled back');

  // Back at clean root returns armed -> disarms host shell and leaves iframe unarmed for 2.5s
  nextParentAction = 'armed';
  watchers[1].onclose();
  assert.equal(prepareExitCalls, 1, 'Embedded armed state must tell host shell to prepare native exit');
  assert.equal(watchers.length, 2, 'Iframe CloseWatcher must remain unarmed during 2.5s exit window');

  // Waiting past 2.5s re-arms iframe CloseWatcher automatically
  h.advance(2600);
  assert.equal(watchers.length, 3, 'Iframe CloseWatcher must re-arm after 2.5s exit guard expires');
});

test('UserActivation is NOT consumed by CloseWatcher before history.pushState, Android Desktop-site mode enables CloseWatcher, and native APK bridge disables it', () => {
  const h = createHarness({
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
  });
  h.win.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
  h.win.navigator.userActivation = { isActive: true };
  let cwCount = 0;
  h.win.CloseWatcher = class ConsumingCloseWatcher {
    constructor() {
      cwCount++;
      // Simulate real Chromium WHATWG HTML 6.10.2 behavior: new CloseWatcher() consumes transient userActivation
      h.win.navigator.userActivation.isActive = false;
    }
    destroy() {}
  };

  let modal = true;
  const ctrl = h.win.CreataBackNav.createController({
    appId: 'ua_order_test',
    now: h.now,
    setTimer: h.win.setTimeout,
    clearTimer: h.win.clearTimeout,
    steps: [{ id: 'modal', isActive: () => modal, undo: () => { modal = false; } }]
  });
  ctrl.init();
  assert.equal(cwCount, 1, 'Android Desktop-site mode (Linux + coarse pointer) must arm CloseWatcher');

  // Simulate watcher cleared (e.g. after exit guard) followed by fresh user tap with active UserActivation
  h.win.__creataPrepareNativeExit();
  h.win.navigator.userActivation.isActive = true;
  h.doc.dispatch('click');
  assert.equal(h.historyCalls.push, 1, 'history.pushState must run BEFORE new CloseWatcher consumes UserActivation');
  assert.equal(cwCount, 2, 'CloseWatcher must still re-arm right after history.pushState');

  // Native Android APK with AndroidPdfBridge.hasNativeBackNav() === true must NOT create CloseWatcher
  const hApk = createHarness({
    embedded: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/136.0.0.0 Mobile Safari/537.36'
  });
  hApk.win.parent.AndroidPdfBridge = { hasNativeBackNav: () => true };
  let apkCw = 0;
  hApk.win.CloseWatcher = class ApkCloseWatcher { constructor() { apkCw++; } destroy() {} };
  const ctrlApk = hApk.win.CreataBackNav.createController({ appId: 'apk_skip_cw', now: hApk.now, steps: [] });
  ctrlApk.init();
  assert.equal(apkCw, 0, 'Native Android APK with OnBackPressedCallback bridge must not register CloseWatcher');
});

test('Cross-platform wiring check: App Web shell, Catalogo Cliente, Descargar, Electron PC, and Android APK workflow', () => {
  assert.match(APP_CREATA_JS, /gate_branch_step/);
  assert.match(APP_CREATA_JS, /replaceIframeUrl/);
  assert.match(APP_CREATA_CSS, /safe-area-inset-bottom/);
  assert.match(APP_CREATA_CSS, /--creata-safe-bottom/);

  assert.match(CATALOGO_HTML, /appId:\s*'catalogo_cliente'/);
  assert.doesNotMatch(CATALOGO_HTML, /zoom_modal/, 'Dead zoom_modal step removed in Ronda 11 (B5)');
  assert.match(CATALOGO_HTML, /order_modal/);
  assert.match(DESCARGAR_HTML, /creata-back-nav\.js/);

  assert.match(ELECTRON_MAIN, /'app-command'/);
  assert.match(ELECTRON_MAIN, /browser-backward/);
  assert.match(ELECTRON_MAIN, /'swipe'/);
  assert.match(ELECTRON_MAIN, /before-input-event/);
  assert.match(ELECTRON_MAIN, /__creataHandleNativeBack/);

  assert.match(WORKFLOW_YML, /OnBackPressedCallback/);
  assert.match(WORKFLOW_YML, /ViewCompat\.setOnApplyWindowInsetsListener/);
  assert.match(WORKFLOW_YML, /WindowInsetsCompat\.Type\.systemBars\(\)/);
  assert.match(WORKFLOW_YML, /setNavigationBarContrastEnforced\(true\)/);
  assert.match(WORKFLOW_YML, /__creataHandleNativeBack/);
});

test('Full Update Engine: version alignment across inventario-app.js, creata-back-nav.js, app-creata.js, app-creata-sw.js, and Electron/Android bridges', () => {
  const INV_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
  const INV_APP = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '01-core-config-and-utils.js'), 'utf8');
  const INV_UPD = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js'), 'utf8');
  const APP_SW = fs.readFileSync(path.join(REPO_ROOT, 'app-creata-sw.js'), 'utf8');
  const ELECTRON_PRELOAD = fs.readFileSync(path.join(REPO_ROOT, 'native-app', 'electron', 'preload.js'), 'utf8');

  // Every component exposes a matching build/version tag so checkInventarioUpdate never lies "Al día"
  assert.match(BACK_NAV_SRC, /const ENGINE_BUILD = '\d{4}-\d{2}-\d{2}\.\d+'/);
  assert.match(BACK_NAV_SRC, /build:\s*ENGINE_BUILD/);
  assert.match(APP_CREATA_JS, /window\.__CREATA_SHELL_VERSION__\s*=\s*CREATA_APP_VERSION/);
  assert.match(APP_CREATA_JS, /function withShellBust\(/);
  assert.match(APP_CREATA_JS, /iframe\.src\s*=\s*withShellBust\(mod\.url\)/);
  assert.match(APP_CREATA_JS, /version\.json\?chk=/);
  assert.match(APP_CREATA_JS, /vObj\.backNavBuild/);
  assert.match(INV_APP, /CREATA_APP_VERSION\s*=\s*'inv-\d{4}-\d{2}-\d{2}\.\d+'/);

  // Settings UI has ONE single "Actualizar" button (no Buscar / Probar versión vieja / APK link)
  assert.match(INV_HTML, /id="settingsUpdateBtn"[^>]*onclick="applyInventarioUpdate\(\)"[^>]*>Actualizar<\/button>/);
  assert.doesNotMatch(INV_HTML, /id="settingsCheckUpdateBtn"/);
  assert.doesNotMatch(INV_HTML, /id="settingsSimOldVerBtn"/);
  assert.doesNotMatch(INV_HTML, /id="settingsApkUpdateLink"/);
  assert.match(ELECTRON_MAIN, /second-instance[\s\S]*createWindow\(\)/);
  assert.match(ELECTRON_MAIN, /app\.setPath\('userData'/);
  assert.match(ELECTRON_MAIN, /creata:write-shared-auth/);
  assert.match(ELECTRON_MAIN, /creata:read-shared-auth-sync/);
  assert.match(ELECTRON_PRELOAD, /readSharedAuthSync/);
  assert.match(ELECTRON_PRELOAD, /clearSharedAuth/);
  assert.match(APP_CREATA_JS, /hydrateFromDesktopVault\(\);\s*fillRememberedCredentials\(\)/);

  // checkInventarioUpdate checks all 3 published artifacts and applyInventarioUpdate runs 2-pass cache wipe + dynamic asset refresh + native bridges
  assert.match(INV_UPD, /fetch\('creata-back-nav\.js\?chk='\s*\+\s*ts/);
  assert.match(INV_UPD, /fetch\('app-creata\.js\?chk='\s*\+\s*ts/);
  assert.match(INV_UPD, /staleParts\.push\('Motor Atrás'\)/);
  assert.match(INV_UPD, /staleParts\.push\('App Web'\)/);
  assert.match(INV_UPD, /collectFromDoc\(document\)/);
  assert.match(INV_UPD, /creata_just_updated_ts/);
  assert.match(INV_UPD, /getElectronNativeBridge\(\)/);

  // SW bypasses cache on update-check / cache-bust URLs and Electron exposes clearCacheAndReload IPC
  assert.match(APP_SW, /url\.searchParams\.has\('r'\)[\s\S]*url\.searchParams\.has\('_r'\)[\s\S]*url\.searchParams\.has\('chk'\)/);
  assert.match(ELECTRON_PRELOAD, /clearCacheAndReload/);
  assert.match(ELECTRON_MAIN, /creata:clear-cache-and-reload/);
  assert.match(ELECTRON_MAIN, /clearStorageData\(\{\s*storages:\s*\['serviceworkers',\s*'cachestorage'\]/);
});

test('Runtime execution: checkInventarioUpdate detects stale Motor Atrás / App Web and applyInventarioUpdate executes 2-pass cache wipe + SW unregister + native/shell reload preserving login', async () => {
  const INV_UPD = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js'), 'utf8');
  const startIdx = INV_UPD.indexOf('// ── Actualización:');
  const endIdx = INV_UPD.indexOf('window.openSettingsModal = function');
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Must locate update engine block in module 11');
  const updateBlock = INV_UPD.slice(startIdx, endIdx);

  function buildUpdateRuntime(opts = {}) {
    const els = {};
    const makeDomEl = (id) => {
      const classes = new Set();
      const el = {
        id,
        className: '',
        textContent: '',
        disabled: false,
        style: {},
        classList: {
          toggle(c, force) { if (force) classes.add(c); else classes.delete(c); },
          contains(c) { return classes.has(c); }
        }
      };
      els[id] = el;
      return el;
    };
    ['settingsUpdateSection', 'settingsUpdateBadge', 'settingsUpdateMsg', 'settingsUpdateVer', 'settingsUpdateBtn', 'settingsCheckUpdateBtn', 'settingsApkUpdateLink', 'fabSettingsBtn', 'invFabToggleBtn'].forEach(makeDomEl);

    const events = [];
    const localMap = new Map([['creata_inv_advisor_session_v1', '{"correo":"test@casacreata.com"}']]);
    const sessionMap = new Map([['tmp_key', '1']]);
    let topReplacedUrl = '';
    let selfReplacedUrl = '';
    let androidReloadUrl = '';
    let electronReloadUrl = '';

    const mockCaches = {
      async keys() { events.push('caches.keys'); return ['creata-app4-shell-v19', 'creata-inventario-offline-v36']; },
      async delete(k) { events.push('caches.delete:' + k); return true; }
    };
    const mockSw = {
      async getRegistrations() {
        events.push('sw.getRegistrations');
        return [{ async unregister() { events.push('sw.unregister'); return true; } }];
      }
    };
    const makeDoc = (assets) => ({
      hidden: false,
      getElementById: (id) => els[id] || null,
      addEventListener() {},
      querySelectorAll() {
        return assets.map((a) => ({ getAttribute: (attr) => (attr === 'src' || attr === 'href') ? a : '' }));
      }
    });

    const topWin = {
      location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/app-creata.html', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html', replace(u) { topReplacedUrl = u; } },
      CreataBackNav: { build: opts.topBackBuild || '2026-12-10.5' },
      __CREATA_SHELL_VERSION__: opts.topShellVer || 'shell-2026-12-10.5',
      document: makeDoc(['./app-creata.js?v=16', './creata-back-nav.js?v=8']),
      caches: mockCaches,
      navigator: { serviceWorker: mockSw },
      sessionStorage: { clear() { events.push('top.sessionStorage.clear'); } },
      AndroidPdfBridge: opts.withAndroidBridge ? { hasNativeBackNav: () => true, clearCacheAndReload(u) { androidReloadUrl = u; } } : undefined,
      creataNative: opts.withElectronBridge ? { isDesktopApp: true, async clearCacheAndReload(u) { electronReloadUrl = u; } } : undefined
    };

    const win = {
      location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html', search: '?embed=1', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html?embed=1', replace(u) { selfReplacedUrl = u; } },
      top: topWin,
      parent: topWin,
      caches: mockCaches,
      CreataBackNav: { build: opts.localBackBuild || '2026-12-10.5' },
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15)', serviceWorker: mockSw }
    };

    const fetchedReloads = [];
    const sandbox = {
      window: win,
      document: makeDoc(['./inventario-ui.css?v=40', './creata-back-nav.js?v=2', './inventario-app.js?v=130']),
      location: win.location,
      navigator: win.navigator,
      caches: mockCaches,
      localStorage: {
        getItem: (k) => localMap.has(k) ? localMap.get(k) : null,
        setItem: (k, v) => localMap.set(k, String(v)),
        removeItem: (k) => localMap.delete(k)
      },
      sessionStorage: {
        clear() { sessionMap.clear(); events.push('sessionStorage.clear'); }
      },
      CREATA_APP_VERSION: opts.runningInvVer || 'inv-2026-12-10.5',
      creataDetectPlatform: () => opts.platform || 'app_web',
      showToast: () => {},
      fetch: async (url, init) => {
        const u = String(url);
        if (init && init.cache === 'reload') {
          events.push('fetch.reload');
          fetchedReloads.push(u);
          return { ok: true, status: 200, text: async () => '' };
        }
        if (u.includes('inventario-app.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'inv-2026-12-10.5';" };
        if (u.includes('creata-back-nav.js')) return { ok: true, status: 200, text: async () => "const ENGINE_BUILD = '2026-12-10.5';" };
        if (u.includes('app-creata.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'shell-2026-12-10.5';" };
        return { ok: false, status: 404, text: async () => '' };
      },
      URL, Set, Promise, Array, Object, String, Number, Boolean, Date, JSON, setTimeout, clearTimeout, setInterval, clearInterval, console
    };
    vm.runInNewContext(updateBlock, sandbox, { filename: 'update_engine_runtime.js' });
    return {
      win, els, events, localMap, sessionMap, fetchedReloads,
      getTopReplacedUrl: () => topReplacedUrl,
      getSelfReplacedUrl: () => selfReplacedUrl,
      getAndroidReloadUrl: () => androidReloadUrl,
      getElectronReloadUrl: () => electronReloadUrl
    };
  }

  // Case 1: Cotizador matches, BUT Motor Atrás in iframe is stale -> MUST report Desactualizada (Motor Atrás), NEVER Al día
  const rStale = buildUpdateRuntime({ localBackBuild: '2026-12-10.4' });
  await rStale.win.checkInventarioUpdate(true);
  assert.equal(rStale.els.settingsUpdateBadge.textContent, 'Desactualizada');
  assert.match(rStale.els.settingsUpdateMsg.textContent, /Motor Atrás/);
  assert.equal(rStale.els.fabSettingsBtn.classList.contains('inv-has-update'), true);
  assert.equal(rStale.els.invFabToggleBtn.classList.contains('inv-has-update'), true);

  // Case 2: All 3 components match -> reports Al día + platform label
  const rOk = buildUpdateRuntime();
  await rOk.win.checkInventarioUpdate(true);
  assert.equal(rOk.els.settingsUpdateBadge.textContent, 'Al día');
  assert.equal(rOk.els.fabSettingsBtn.classList.contains('inv-has-update'), false);
  assert.equal(rOk.els.invFabToggleBtn.classList.contains('inv-has-update'), false);
  assert.match(rOk.els.settingsUpdateVer.textContent, /inv-2026-12-10\.5/);
  assert.match(rOk.els.settingsUpdateVer.textContent, /App Web/);

  // Case 3: applyInventarioUpdate runs 2-pass cache wipe (before AND after fetch.reload), unregisters SW, preserves login, reloads top shell with ?r=
  await rOk.win.applyInventarioUpdate();
  const firstDel = rOk.events.indexOf('caches.delete:creata-app4-shell-v19');
  const firstFetch = rOk.events.indexOf('fetch.reload');
  const lastDel = rOk.events.lastIndexOf('caches.delete:creata-app4-shell-v19');
  const firstUnreg = rOk.events.indexOf('sw.unregister');
  assert.ok(firstDel >= 0 && firstDel < firstFetch, 'Pass 1 cache wipe must happen BEFORE fetch cache:reload');
  assert.ok(lastDel > firstFetch && lastDel < firstUnreg, 'Pass 2 cache wipe must happen AFTER fetch cache:reload and BEFORE SW unregister');
  assert.ok(rOk.fetchedReloads.some((u) => u.includes('inventario.html?embed=1')), 'Must refresh exact ?embed=1 cache key');
  assert.ok(rOk.fetchedReloads.some((u) => u.includes('inventario-ui.css?v=40')), 'Must dynamically refresh loaded CSS query URL');
  assert.equal(rOk.localMap.get('creata_inv_advisor_session_v1'), '{"correo":"test@casacreata.com"}', 'Must preserve user login in localStorage');
  assert.ok(rOk.localMap.has('creata_just_updated_ts'), 'Must record post-update confirmation toast flag');
  assert.equal(rOk.sessionMap.size, 0, 'Must clear transient sessionStorage');
  assert.match(rOk.getTopReplacedUrl(), /app-creata\.html\?r=\d+/);

  // Case 4: Electron PC calls creataNative.clearCacheAndReload
  const rElec = buildUpdateRuntime({ platform: 'programa_pc', withElectronBridge: true });
  await rElec.win.applyInventarioUpdate();
  assert.match(rElec.getElectronReloadUrl(), /app-creata\.html\?r=\d+/);

  // Case 5: Android APK calls AndroidPdfBridge.clearCacheAndReload
  const rApk = buildUpdateRuntime({ platform: 'app_movil', withAndroidBridge: true });
  await rApk.win.applyInventarioUpdate();
  assert.match(rApk.getAndroidReloadUrl(), /app-creata\.html\?r=\d+/);
});

test('Android in-app 1-button APK updater & persistent release signing: workflow, descargar.html, and Settings runtime', async () => {
  assert.match(WORKFLOW_YML, /REQUEST_INSTALL_PACKAGES/);
  assert.match(WORKFLOW_YML, /CREATA_ANDROID_KEYSTORE_B64/);
  assert.match(WORKFLOW_YML, /signingConfigs/);
  assert.match(WORKFLOW_YML, /assembleRelease/);
  assert.match(WORKFLOW_YML, /canInstallApkInApp/);
  assert.match(WORKFLOW_YML, /getAppVersionCode/);
  assert.match(WORKFLOW_YML, /downloadAndInstallApk/);
  assert.match(WORKFLOW_YML, /ACTION_MANAGE_UNKNOWN_APP_SOURCES/);
  assert.match(WORKFLOW_YML, /__creataOnApkUpdateProgress/);

  assert.match(DESCARGAR_HTML, /shareCreataDownloadLink/);
  assert.match(DESCARGAR_HTML, /Abrir App Web/);
  assert.match(APP_CREATA_JS, /__creataOnApkUpdateProgress/);

  const INV_UPD = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js'), 'utf8');
  const startIdx = INV_UPD.indexOf('// ── Actualización:');
  const endIdx = INV_UPD.indexOf('window.openSettingsModal = function');
  const updateBlock = INV_UPD.slice(startIdx, endIdx);

  const els = {};
  ['settingsUpdateSection', 'settingsUpdateBadge', 'settingsUpdateMsg', 'settingsUpdateVer', 'settingsUpdateBtn', 'settingsCheckUpdateBtn', 'settingsApkUpdateLink', 'fabSettingsBtn'].forEach((id) => {
    els[id] = { id, className: '', textContent: '', disabled: false, style: {}, classList: { toggle() {}, contains() { return false; } } };
  });
  let downloadedUrl = '';
  const br = {
    hasNativeBackNav: () => true,
    canInstallApkInApp: () => true,
    getAppVersionCode: () => 134,
    getAppVersionName: () => '1.0.34',
    downloadAndInstallApk: (u) => { downloadedUrl = u; }
  };
  const win = {
    location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html', search: '?embed=1', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html?embed=1' },
    top: null,
    parent: null,
    AndroidPdfBridge: br,
    CreataBackNav: { build: '2026-12-10.5' },
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15)' }
  };
  win.top = win;
  win.parent = win;
  const sandbox = {
    window: win,
    document: { hidden: false, getElementById: (id) => els[id] || null, addEventListener() {}, querySelectorAll: () => [] },
    location: win.location,
    navigator: win.navigator,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { clear() {} },
    cleanStr: (v) => (v == null ? '' : String(v).trim()),
    CREATA_APP_VERSION: 'inv-2026-12-10.7',
    CREATA_MIN_APK_VERSION_CODE: 134,
    creataDetectPlatform: () => 'app_movil',
    showToast: () => {},
    fetch: async (u) => {
      const s = String(u);
      if (s.includes('inventario-app.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'inv-2026-12-10.7'; const CREATA_MIN_APK_VERSION_CODE = 140;" };
      if (s.includes('creata-back-nav.js')) return { ok: true, status: 200, text: async () => "const ENGINE_BUILD = '2026-12-10.5';" };
      return { ok: false, status: 404, text: async () => '' };
    },
    URL, Set, Promise, Array, Object, String, Number, Boolean, Date, JSON, setTimeout, clearTimeout, setInterval, clearInterval, console
  };
  vm.runInNewContext(updateBlock, sandbox, { filename: 'inapp_apk_updater_test.js' });

  // Running v134 when published min APK is 140 -> triggers in-app 1-button APK update mode
  await win.checkInventarioUpdate(true);
  assert.equal(els.settingsUpdateBadge.textContent, 'Nueva app Android');
  assert.equal(els.settingsUpdateBtn.textContent, 'Actualizar');
  assert.match(els.settingsUpdateVer.textContent, /App Android v1\.0\.34/);

  // Tapping the button calls AndroidPdfBridge.downloadAndInstallApk directly without navigating away
  let prevented = false;
  const ret = win.openCreataApkDownload({ preventDefault() { prevented = true; } });
  assert.equal(ret, false);
  assert.equal(prevented, true);
  assert.match(downloadedUrl, /CREATA-App-Android\.apk$/);

  // Progress callback updates live button text
  win.__creataOnApkUpdateProgress(65, 'downloading', 'Descargando APK 65%');
  assert.match(els.settingsUpdateBtn.textContent, /65%/);
});

test('Legacy existing team APK: shows green Al día without uninstall nag, clears stale download/update keys on Reiniciar y actualizar, and arms legacy WebView back guard', async () => {
  // 1) Legacy Android APK WebView arms depth=1 on init/armLegacyWebViewGuard so webView.canGoBack() works without uninstalling
  const hLeg = createHarness({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'
  });
  hLeg.win.Capacitor = { isNativePlatform: () => true };
  let enabled = false;
  const ctrlLeg = hLeg.win.CreataBackNav.createController({
    appId: 'legacy_apk_shell',
    now: hLeg.now,
    isEnabled: () => enabled,
    steps: [{ id: 'm', isActive: () => false, undo: () => {} }]
  });
  ctrlLeg.init();
  assert.equal(hLeg.historyCalls.push, 0, 'Do not push while session not active yet');
  enabled = true;
  assert.equal(ctrlLeg.armLegacyWebViewGuard(), true, 'Must arm depth=1 as soon as app shell opens on legacy APK');
  assert.equal(hLeg.historyCalls.push, 1);

  // 2) Settings update card on existing old APK (no canInstallApkInApp) MUST show green Al día when web is current, and clear stale download keys on click
  const INV_UPD = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js'), 'utf8');
  const startIdx = INV_UPD.indexOf('// ── Actualización:');
  const endIdx = INV_UPD.indexOf('window.openSettingsModal = function');
  const updateBlock = INV_UPD.slice(startIdx, endIdx);

  const els = {};
  ['settingsUpdateSection', 'settingsUpdateBadge', 'settingsUpdateMsg', 'settingsUpdateVer', 'settingsUpdateBtn', 'settingsCheckUpdateBtn', 'settingsApkUpdateLink', 'fabSettingsBtn'].forEach((id) => {
    els[id] = { id, className: '', textContent: '', disabled: false, style: {}, classList: { toggle() {}, contains() { return false; } } };
  });
  const localMap = new Map([
    ['creata_inv_advisor_session_v1', '{"correo":"asesor@casacreata.com"}'],
    ['creata_app4_code_hash_v1', 'stale_hash'],
    ['creata_app4_release_tag_v1', 'old_tag']
  ]);
  let nativeClearAllUrl = '';
  const win = {
    location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html', search: '?embed=1', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html?embed=1', replace() {} },
    top: null,
    parent: null,
    AndroidPdfBridge: { savePdf() {}, viewPdf() {} }, // Old APK without hasNativeBackNav/canInstallApkInApp
    CreataBackNav: { build: '2026-12-10.8' },
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', serviceWorker: { getRegistrations: async () => [] } },
    caches: { keys: async () => [], delete: async () => true }
  };
  win.top = win;
  win.parent = win;
  const sandbox = {
    window: win,
    document: { hidden: false, getElementById: (id) => els[id] || null, addEventListener() {}, querySelectorAll: () => [] },
    location: win.location,
    navigator: win.navigator,
    caches: win.caches,
    localStorage: {
      getItem: (k) => localMap.has(k) ? localMap.get(k) : null,
      setItem: (k, v) => localMap.set(k, String(v)),
      removeItem: (k) => localMap.delete(k)
    },
    sessionStorage: { clear() {} },
    cleanStr: (v) => (v == null ? '' : String(v).trim()),
    CREATA_APP_VERSION: 'inv-2026-12-10.8',
    CREATA_MIN_APK_VERSION_CODE: 134,
    creataDetectPlatform: () => 'app_movil',
    showToast: () => {},
    fetch: async (u) => {
      const s = String(u);
      if (s.includes('inventario-app.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'inv-2026-12-10.8'; const CREATA_MIN_APK_VERSION_CODE = 134;" };
      if (s.includes('creata-back-nav.js')) return { ok: true, status: 200, text: async () => "const ENGINE_BUILD = '2026-12-10.8';" };
      return { ok: true, status: 200, text: async () => '' };
    },
    URL, Set, Promise, Array, Object, String, Number, Boolean, Date, JSON, setTimeout, clearTimeout, setInterval, clearInterval, console
  };
  vm.runInNewContext(updateBlock, sandbox, { filename: 'legacy_apk_ok_test.js' });

  await win.checkInventarioUpdate(true);
  assert.equal(els.settingsUpdateBadge.textContent, 'Al día', 'Existing old APK must show green Al día when web code is current');
  assert.equal(els.settingsUpdateBtn.textContent, 'Actualizar', 'Single button always reads Actualizar');

  // Clicking Reiniciar y actualizar wipes stale download/hash keys while keeping user login
  win.AndroidPdfBridge.clearAllDownloadsCacheAndRestart = (u) => { nativeClearAllUrl = u; };
  await win.applyInventarioUpdate();
  assert.equal(localMap.has('creata_app4_code_hash_v1'), false, 'Must wipe stale update hash');
  assert.equal(localMap.has('creata_app4_release_tag_v1'), false, 'Must wipe stale release tag');
  assert.equal(localMap.get('creata_inv_advisor_session_v1'), '{"correo":"asesor@casacreata.com"}', 'Must preserve advisor login');
  assert.match(nativeClearAllUrl, /inventario\.html\?embed=1&r=\d+/);
  assert.match(WORKFLOW_YML, /clearAllDownloadsCacheAndRestart/);
});

test('Kevin-only old-version test simulation: hidden from advisors, switches Kevin to red Desactualizada, and clears cleanly via applyInventarioUpdate', async () => {
  const INV_UPD = fs.readFileSync(path.join(REPO_ROOT, 'src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js'), 'utf8');
  const startIdx = INV_UPD.indexOf('// ── Actualización:');
  const endIdx = INV_UPD.indexOf('window.openSettingsModal = function');
  const updateBlock = INV_UPD.slice(startIdx, endIdx);

  function runSimCase(isKevin) {
    const els = {};
    ['settingsUpdateSection', 'settingsUpdateBadge', 'settingsUpdateMsg', 'settingsUpdateVer', 'settingsUpdateBtn', 'settingsCheckUpdateBtn', 'settingsSimOldVerBtn', 'settingsApkUpdateLink', 'fabSettingsBtn'].forEach((id) => {
      const classes = new Set(id === 'settingsSimOldVerBtn' ? ['hidden'] : []);
      els[id] = {
        id, className: '', textContent: '', disabled: false, style: {},
        classList: {
          toggle(c, force) { if (force) classes.add(c); else classes.delete(c); },
          contains(c) { return classes.has(c); }
        }
      };
    });
    const localMap = new Map();
    const win = {
      location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html', search: '?embed=1', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html?embed=1', replace() {} },
      top: null, parent: null,
      CreataBackNav: { build: '2026-12-10.8' },
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15)', serviceWorker: { getRegistrations: async () => [] } },
      caches: { keys: async () => [], delete: async () => true }
    };
    win.top = win;
    win.parent = win;
    const sandbox = {
      window: win,
      document: { hidden: false, getElementById: (id) => els[id] || null, addEventListener() {}, querySelectorAll: () => [] },
      location: win.location,
      navigator: win.navigator,
      caches: win.caches,
      localStorage: {
        getItem: (k) => localMap.has(k) ? localMap.get(k) : null,
        setItem: (k, v) => localMap.set(k, String(v)),
        removeItem: (k) => localMap.delete(k)
      },
      sessionStorage: { clear() {} },
      cleanStr: (v) => (v == null ? '' : String(v).trim()),
      isRealKevinOwner: () => isKevin,
      isKevinAdvisorPreviewActive: () => false,
      CREATA_APP_VERSION: 'inv-2026-12-10.9',
      CREATA_MIN_APK_VERSION_CODE: 134,
      creataDetectPlatform: () => 'app_movil',
      showToast: () => {},
      fetch: async (u) => {
        const s = String(u);
        if (s.includes('inventario-app.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'inv-2026-12-10.9';" };
        if (s.includes('creata-back-nav.js')) return { ok: true, status: 200, text: async () => "const ENGINE_BUILD = '2026-12-10.8';" };
        return { ok: true, status: 200, text: async () => '' };
      },
      URL, Set, Promise, Array, Object, String, Number, Boolean, Date, JSON, setTimeout, clearTimeout, setInterval, clearInterval, console
    };
    vm.runInNewContext(updateBlock, sandbox, { filename: 'kevin_sim_test.js' });
    return { win, els, localMap };
  }

  // Non-Kevin advisor: simulate is blocked
  const adv = runSimCase(false);
  await adv.win.checkInventarioUpdate(true);
  assert.equal(adv.win.simulateOldVersionForKevinTest(), false);
  assert.equal(adv.localMap.has('creata_kevin_sim_old_ver_v1'), false);

  // Kevin owner: button visible, simulates inv-2026-12-01.0 -> red Desactualizada -> applyInventarioUpdate clears it -> green Al día
  const kev = runSimCase(true);
  await kev.win.checkInventarioUpdate(true);
  assert.equal(kev.els.settingsUpdateBadge.textContent, 'Al día');

  assert.equal(kev.win.simulateOldVersionForKevinTest(), true);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(kev.els.settingsUpdateBadge.textContent, 'Desactualizada');
  assert.match(kev.els.settingsUpdateVer.textContent, /inv-2026-12-01\.0 \(prueba\)/);

  await kev.win.applyInventarioUpdate();
  assert.equal(kev.localMap.has('creata_kevin_sim_old_ver_v1'), false);
  await kev.win.checkInventarioUpdate(true);
  assert.equal(kev.els.settingsUpdateBadge.textContent, 'Al día');
});





