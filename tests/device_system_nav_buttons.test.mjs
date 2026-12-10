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
  assert.match(CATALOGO_HTML, /zoom_modal/);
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
