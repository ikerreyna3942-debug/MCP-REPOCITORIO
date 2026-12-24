import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const APP_CREATA_JS = fs.readFileSync(path.join(REPO_ROOT, 'app-creata.js'), 'utf8');
const APP_CREATA_SW = fs.readFileSync(path.join(REPO_ROOT, 'app-creata-sw.js'), 'utf8');
const CREATA_IMG_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-img.js'), 'utf8');
const INVENTARIO_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INVENTARIO_APP_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const CREAR_CATALOGO_JS = fs.readFileSync(path.join(REPO_ROOT, 'crear-catalogo-app.js'), 'utf8');
const FOTOS_APP_JS = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');
const HISTORIAL_APP_JS = fs.readFileSync(path.join(REPO_ROOT, 'historial-app.js'), 'utf8');
const CATALOGO_CLIENTE_HTML = fs.readFileSync(path.join(REPO_ROOT, 'catalogo-cliente.html'), 'utf8');
const DESCARGAR_HTML = fs.readFileSync(path.join(REPO_ROOT, 'descargar.html'), 'utf8');
const WORKFLOW_YML = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/build-creata-app.yml'), 'utf8');
const NATIVE_PKG = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'native-app/package.json'), 'utf8'));
const VERSION_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'version.json'), 'utf8'));

test('Ronda 11 (C1) — controllerchange NEVER calls location.reload() in app-creata.js or inventario-app.js', () => {
  const shellIdx = APP_CREATA_JS.indexOf("addEventListener('controllerchange'");
  assert.ok(shellIdx > 0, 'app-creata.js must still register controllerchange listener');
  const shellSnippet = APP_CREATA_JS.slice(shellIdx, shellIdx + 300);
  assert.ok(!shellSnippet.includes('location.reload'), 'app-creata.js controllerchange must NOT call location.reload()');

  const invIdx = INVENTARIO_APP_JS.indexOf("addEventListener('controllerchange'");
  assert.ok(invIdx > 0, 'inventario-app.js must still register controllerchange listener');
  const invSnippet = INVENTARIO_APP_JS.slice(invIdx, invIdx + 350);
  assert.ok(!invSnippet.includes('location.reload'), 'inventario-app.js controllerchange must NOT call location.reload()');
  assert.ok(!INVENTARIO_APP_JS.includes('pendingInvSwReload'), 'inventario-app.js must NOT contain orphaned pendingInvSwReload reference');
  assert.ok(!INVENTARIO_APP_JS.includes('triggerSafeSwReload'), 'inventario-app.js must NOT contain orphaned triggerSafeSwReload reference');
  assert.ok(!APP_CREATA_JS.includes('pendingInvSwReload'), 'app-creata.js must NOT contain orphaned pendingInvSwReload reference');
});

test('Ronda 11 (A3 + M2) — inventario.html loads inventario-data-1/2/3.js and crear-catalogo-app.js lazily, and boots local cache BEFORE embedded unpack', () => {
  assert.ok(!/<script[^>]+inventario-data-[123]\.js/i.test(INVENTARIO_HTML), 'inventario-data-*.js must NOT block startup as synchronous <script>');
  assert.ok(/<link\s+rel="creata-lazy-data"\s+href="\.\/inventario-data-1\.js\?v=[0-9a-f]{8}">/i.test(INVENTARIO_HTML));
  assert.ok(/<link\s+rel="creata-lazy-data"\s+href="\.\/inventario-data-2\.js\?v=[0-9a-f]{8}">/i.test(INVENTARIO_HTML));
  assert.ok(/<link\s+rel="creata-lazy-data"\s+href="\.\/inventario-data-3\.js\?v=[0-9a-f]{8}">/i.test(INVENTARIO_HTML));
  assert.ok(!/<script[^>]+crear-catalogo-app\.js/i.test(INVENTARIO_HTML), 'crear-catalogo-app.js must NOT load eagerly via <script>');
  assert.ok(/<link\s+rel="creata-lazy-module"\s+data-mod="crear_catalogo"\s+href="\.\/crear-catalogo-app\.js\?v=[0-9a-f]{8}">/i.test(INVENTARIO_HTML));

  // Verify boot order in DOMContentLoaded: restoreLiveInventoryCacheIfAny runs BEFORE unpackInitialInventoryIfNeeded
  const bootStart = INVENTARIO_APP_JS.indexOf("document.addEventListener('DOMContentLoaded', async function () {");
  assert.ok(bootStart > 0);
  const bootBlock = INVENTARIO_APP_JS.slice(bootStart, bootStart + 700);
  const idxCache = bootBlock.indexOf('restoreLiveInventoryCacheIfAny()');
  const idxLoadData = bootBlock.indexOf('loadEmbeddedInventoryDataScriptsIfNeeded()');
  const idxUnpack = bootBlock.indexOf('unpackInitialInventoryIfNeeded()');
  assert.ok(idxCache > 0 && idxLoadData > idxCache && idxUnpack > idxLoadData, 'Cache restore must run strictly before lazy data load & embedded unpack');

  // Historial awaits lazy Crear Catálogo loader before opening PDF or Link viewer
  assert.ok(HISTORIAL_APP_JS.includes("ensureCreataLazyModule('crear_catalogo', 'CreataCrearCatalogoModule'"), 'Historial must await lazy Crear Catálogo module');
});

test('Ronda 11 (A4 + M6 + B5) — Unified CreataImg free-zoom & silent video across Cotizador, Fotos, and Crear Catálogo; zero +/-/100% buttons or dead zoom code', () => {
  const sandbox = { window: null, Math, Date, Number, String, Boolean, Array, Object, Promise, encodeURIComponent };
  sandbox.window = sandbox;
  vm.runInNewContext(CREATA_IMG_JS, sandbox, { filename: 'creata-img.js' });

  assert.equal(typeof sandbox.CreataImg.createFreeZoomController, 'function');
  assert.equal(typeof sandbox.CreataImg.mountSilentVideoInStage, 'function');
  assert.equal(typeof sandbox.CreataImg.buildPlayableVideoSpec, 'function');
  assert.equal(typeof sandbox.CreataImg.extractDrivePhotoRev, 'function');
  assert.equal(sandbox.CreataImg.extractDrivePhotoRev('https://lh3.googleusercontent.com/d/abc12345678901234=w800?v=r9'), 'r9');

  // All 3 modules delegate to CreataImg
  assert.ok(INVENTARIO_APP_JS.includes('CreataImg.createFreeZoomController'));
  assert.ok(FOTOS_APP_JS.includes('CreataImg.createFreeZoomController'));
  assert.ok(CREAR_CATALOGO_JS.includes('CreataImg.createFreeZoomController'));
  assert.ok(INVENTARIO_APP_JS.includes('CreataImg.mountSilentVideoInStage'));
  assert.ok(FOTOS_APP_JS.includes('CreataImg.mountSilentVideoInStage'));

  // Crear Catálogo has NO zoom-in / zoom-out / zoom-reset buttons or dead set-stock-scope
  assert.ok(!CREAR_CATALOGO_JS.includes('data-ccat-action="zoom-in"'));
  assert.ok(!CREAR_CATALOGO_JS.includes('data-ccat-action="zoom-out"'));
  assert.ok(!CREAR_CATALOGO_JS.includes('data-ccat-action="zoom-reset"'));
  assert.ok(!CREAR_CATALOGO_JS.includes("act === 'set-stock-scope'"));

  // fotos-productos.html loads creata-img.js BEFORE fotos-productos-app.js
  const fotosHtml = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos.html'), 'utf8');
  const idxFotosCreataImg = fotosHtml.search(/<script\s+src="\.\/creata-img\.js\?v=[0-9a-f]{8}"><\/script>/);
  const idxFotosApp = fotosHtml.search(/<script\s+src="\.\/fotos-productos-app\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.ok(idxFotosCreataImg > 0 && idxFotosApp > idxFotosCreataImg, 'fotos-productos.html must load ./creata-img.js before ./fotos-productos-app.js');

  // catalogo-cliente.html removed dead zoom_modal / zStep
  assert.ok(!CATALOGO_CLIENTE_HTML.includes("id: 'zoom_modal'"));
  assert.ok(!CATALOGO_CLIENTE_HTML.includes('zStep:'));
});

test('Ronda 11 (A5 + M7) — Apps Script register enforces unique catalogId inside LockService; get uses single-row lookup + CacheService invalidated on reply', () => {
  const SS_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const env = createMockGasEnvironment({ activeSpreadsheetId: SS_ID });
  env.makeSpreadsheet(SS_ID, 'CREATA_R11');
  env.loadScript(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'));
  const { context, cacheStore } = env;

  context.Utilities.formatDate = (date, _tz, fmt) => (fmt === 'yyyyMMdd' ? '20261215' : '2026-12-15 12:00');
  context.readErpAdvisorsFromPlantilla_ = () => ({ advisors: [] });
  context.resolveAuthenticatedAdvisor_ = () => ({
    ok: true,
    advisor: { correo: 'kevin.reyna@grupoanipa.com', nombre: 'Kevin Reyna', isAdmin: true },
    userMatches: []
  });
  context.resolveAuthorizedUserStoreForLog_ = () => 'CEDIS';

  const catalogRes1 = context.handleInvCatalogAction_({
    subAction: 'register',
    catalogId: 'CAT-20261215-4242',
    tipo: 'URL',
    docName: 'Catálogo Cliente A',
    clientTitle: 'Cliente A',
    count: 2,
    url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html?id=CAT-20261215-4242',
    payloadJson: JSON.stringify({ id: 'CAT-20261215-4242', c: 'Cliente A' }),
    updateExisting: false
  }, false);

  assert.equal(catalogRes1.ok, true);
  assert.equal(catalogRes1.catalogId, 'CAT-20261215-4242');

  // Second NEW register attempting to reuse the same CAT-20261215-4242 must get a DIFFERENT unique ID!
  const catalogRes2 = context.handleInvCatalogAction_({
    subAction: 'register',
    catalogId: 'CAT-20261215-4242',
    tipo: 'URL',
    docName: 'Catálogo Cliente B',
    clientTitle: 'Cliente B',
    count: 3,
    url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html?id=CAT-20261215-4242',
    payloadJson: JSON.stringify({ id: 'CAT-20261215-4242', c: 'Cliente B' }),
    updateExisting: false
  }, false);

  assert.equal(catalogRes2.ok, true);
  assert.match(catalogRes2.catalogId, /^CAT-\d{8}-\d{4}$/);
  assert.notEqual(catalogRes2.catalogId, 'CAT-20261215-4242', 'Duplicate new catalogId MUST be reassigned to a free unique ID');

  // get returns exact client payload and caches it in ScriptCache
  const getA = context.handleInvCatalogAction_({ subAction: 'get', catalogId: 'CAT-20261215-4242' }, true);
  assert.equal(getA.ok, true);
  assert.equal(getA.meta.cliente, 'Cliente A');
  assert.ok(cacheStore.has('inv_cat_get_v1_CAT-20261215-4242'), 'get must cache catalog response in CacheService');

  const getB = context.handleInvCatalogAction_({ subAction: 'get', catalogId: catalogRes2.catalogId }, true);
  assert.equal(getB.ok, true);
  assert.equal(getB.meta.cliente, 'Cliente B');
  assert.equal(getB.payload.id, catalogRes2.catalogId, 'Reassigned payload.id must match the unique catalogId');

  // reply updates matching row and invalidates cache
  const repA = context.handleInvCatalogAction_({
    subAction: 'reply',
    catalogId: 'CAT-20261215-4242',
    clientName: 'Cliente A',
    detail: 'Me interesa el sofá'
  }, true);
  assert.equal(repA.ok, true);
  assert.ok(!cacheStore.has('inv_cat_get_v1_CAT-20261215-4242'), 'reply must invalidate cached catalog entry');

  const getAAfter = context.handleInvCatalogAction_({ subAction: 'get', catalogId: 'CAT-20261215-4242' }, true);
  assert.equal(getAAfter.meta.estatus, 'RESPONDIÓ');
});

test('Ronda 11 (M1 + M5 + A5/M9 frontend) — Crear Catálogo in-place toggle avoids innerHTML replacement, pure CEDIS+LPPT for Admin, and URL waits for register', async () => {
  const lsMap = new Map();
  const ssMap = new Map();
  let innerHtmlSetCount = 0;
  let lastHtml = '';
  const listenersByAction = new Map();

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      contains: (c) => set.has(c),
      toggle: (c, force) => (force === undefined ? (set.has(c) ? set.delete(c) : set.add(c)) : (force ? set.add(c) : set.delete(c)))
    };
  }

  const secTitleNode = {
    textContent: '',
    getAttribute: (k) => (k === 'data-matched' ? '2' : '0'),
    setAttribute() {}
  };
  const bottomCntNode = { textContent: '' };
  const genBtnNode = { textContent: '' };
  const mockCardEl = {
    classList: makeClassList(['ccat-photo-card', 'is-excluded']),
    getAttribute: (k) => (k === 'data-ccat-action' ? 'toggle-item' : (k === 'data-id' ? 'CEDIS-1' : null)),
    querySelector: () => ({ textContent: '+' }),
    addEventListener(ev, fn) { if (ev === 'click') listenersByAction.set('toggle-item', fn); }
  };
  const mockGenActionEl = {
    getAttribute: (k) => (k === 'data-ccat-action' ? 'go-step2' : null),
    addEventListener(ev, fn) { if (ev === 'click') listenersByAction.set('go-step2', fn); }
  };
  const mockScopeToggleEl = {
    getAttribute: (k) => (k === 'data-ccat-action' ? 'toggle-stock-scope' : null),
    addEventListener(ev, fn) { if (ev === 'click') listenersByAction.set('toggle-stock-scope', fn); }
  };

  const root = {
    get innerHTML() { return lastHtml; },
    set innerHTML(v) { innerHtmlSetCount++; lastHtml = String(v); },
    querySelector(sel) {
      if (sel === '#ccatSec1Title') return secTitleNode;
      if (sel === '#ccatBottomSummaryCount') return bottomCntNode;
      if (sel === '#ccatGenerateCatalogBtn') return genBtnNode;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[data-ccat-action]') return [mockCardEl, mockGenActionEl, mockScopeToggleEl];
      return [];
    }
  };

  const sandbox = {
    console, Date, Math, Number, String, Boolean, Array, Object, Set, Map, Promise, RegExp, JSON,
    encodeURIComponent, decodeURIComponent,
    setTimeout: () => 1, clearTimeout: () => {},
    localStorage: { getItem: (k) => lsMap.get(k) || null, setItem: (k, v) => lsMap.set(k, String(v)), removeItem: (k) => lsMap.delete(k) },
    sessionStorage: { getItem: (k) => ssMap.get(k) || null, setItem: (k, v) => ssMap.set(k, String(v)), removeItem: (k) => ssMap.delete(k) },
    document: {
      head: { appendChild() {} },
      body: { appendChild() {} },
      createElement: () => ({ id: '', textContent: '', style: {} }),
      getElementById: () => null
    },
    navigator: { userAgent: 'Mozilla/5.0', onLine: true },
    location: { origin: 'https://ikerreyna3942-debug.github.io', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', pathname: '/MCP-REPOCITORIO/inventario.html' },
    window: null
  };
  sandbox.window = sandbox;
  vm.runInNewContext(CREAR_CATALOGO_JS, sandbox, { filename: 'crear-catalogo-app.js' });

  let resolveRegister;
  const registerPromise = new Promise((r) => { resolveRegister = r; });

  const mod = sandbox.CreataCrearCatalogoModule;
  mod.mount(root, {
    getAdvisorStoreScopeInfo: () => null, // Admin without preview
    getCotizadorStoreScope: () => 'ALL',
    catalogApi: (sub) => (sub === 'register' ? registerPromise : Promise.resolve({ ok: true, items: [] })),
    getCatalogBuilderItems: () => [
      { id: 'CEDIS-1', sku: 'CEDIS-1', name: 'Sofá CEDIS', mainCategory: 'SALAS', subCategory: 'SOFÁS', priceNum: 10000, qty: 2, cedisQty: 2, bodegaQty: 2, lpptQty: 0, scopeQty: 0, image: 'https://lh3.googleusercontent.com/d/1aaaaaaaaaaaaaaaaaaaaaaaaaaa=w400' },
      { id: 'PTC-BOD-2', sku: 'PTC-BOD-2', name: 'Mesa Bodega PTC', mainCategory: 'COMEDORES', subCategory: 'MESAS', priceNum: 8000, qty: 3, cedisQty: 0, bodegaQty: 3, lpptQty: 0, scopeQty: 0, image: 'https://lh3.googleusercontent.com/d/1bbbbbbbbbbbbbbbbbbbbbbbbbbb=w400' }
    ]
  });

  // M5: Switch Admin to green mode -> ONLY CEDIS-1 matches (PTC-BOD-2 with cedisQty=0 & bodegaQty=3 is EXCLUDED!)
  listenersByAction.get('toggle-stock-scope')({ stopPropagation() {} });
  let snap = mod.getStateSnapshot();
  assert.equal(snap.availabilityFilter, 'mine');
  assert.equal(snap.matchedCount, 1, 'M5: Admin green mode (CEDIS + LPPT) must NOT leak bodegaQty of other stores');

  // M1: Clicking toggle-item patches card & counters in place WITHOUT bumping innerHtmlSetCount
  const rendersBeforeToggle = innerHtmlSetCount;
  listenersByAction.get('toggle-item')({ stopPropagation() {} });
  assert.equal(innerHtmlSetCount, rendersBeforeToggle, 'M1: toggling a card must NOT replace _mountedRoot.innerHTML');
  assert.equal(mockCardEl.classList.contains('is-included'), true);
  assert.ok(bottomCntNode.textContent.includes('1 seleccionados'));

  // A5/M9: Generating URL catalog shows saving state BEFORE register resolves, then updates to server-returned unique ID
  listenersByAction.get('go-step2')({ stopPropagation() {} });
  assert.ok(lastHtml.includes('Registrando enlace en la nube'), 'Result modal must wait for register before exposing share URL');
  assert.ok(!lastHtml.includes('data-ccat-action="result-copy-url"'), 'Copy URL button must NOT appear before register confirms');

  resolveRegister({ ok: true, catalogId: 'CAT-20261215-9876' });
  await new Promise((r) => setImmediate(r));
  assert.ok(lastHtml.includes('CAT-20261215-9876'), 'Result modal must adopt server-returned unique catalogId');
  assert.ok(lastHtml.includes('data-ccat-action="result-copy-url"'), 'Copy URL button must appear once register succeeds');
});

test('Ronda 11 (M3 + M4) — Single content-hash ?v= per asset across all non-locked HTMLs, zero hardcoded ?v= lists in src, and Cache-First ?v= in app-creata-sw.js', () => {
  const htmlFiles = ['app-creata.html', 'inventario.html', 'fotos-productos.html', 'catalogo-cliente.html', 'descargar.html'];
  const versionsByAsset = new Map();
  const attrRe = /<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi;

  for (const hf of htmlFiles) {
    const txt = fs.readFileSync(path.join(REPO_ROOT, hf), 'utf8');
    let m;
    while ((m = attrRe.exec(txt)) !== null) {
      const raw = m[1].trim();
      if (/^(?:https?:|data:|blob:|mailto:|#)/i.test(raw)) continue;
      const qIdx = raw.indexOf('?');
      const filePart = (qIdx >= 0 ? raw.slice(0, qIdx) : raw).replace(/^\.\//, '');
      if (!/\.(?:js|css)$/i.test(filePart)) continue;
      const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
      assert.match(queryPart, /^v=[0-9a-f]{8}$/, `${hf}: ${raw} must carry an 8-char content hash ?v=`);
      if (versionsByAsset.has(filePart)) {
        assert.equal(versionsByAsset.get(filePart), queryPart, `${filePart} must use ONE identical ?v= across all HTMLs`);
      } else {
        versionsByAsset.set(filePart, queryPart);
      }
    }
  }

  // Zero hardcoded ?v= asset lists in app-creata.js or src/inventario/07 or 11
  assert.ok(!/\.\/inventario-app\.js\?v=\d+/.test(APP_CREATA_JS), 'app-creata.js must not hardcode ?v= asset lists');
  assert.ok(!/\.\/inventario-app\.js\?v=\d+/.test(fs.readFileSync(path.join(REPO_ROOT, 'src/inventario/11-settings-visual-picker-demand-and-suggestions.js'), 'utf8')));
  assert.ok(!/\.\/seguimiento-app\.js\?v=\d+/.test(fs.readFileSync(path.join(REPO_ROOT, 'src/inventario/07-auth-presence-fab-and-modules.js'), 'utf8')));

  // app-creata-sw.js serves ?v= JS/CSS Cache-First and version.json Network-First
  assert.ok(APP_CREATA_SW.includes("url.pathname.endsWith('/version.json')"));
  assert.ok(APP_CREATA_SW.includes('isVersionedCodeAsset'));
  assert.equal(VERSION_JSON.invVersion, 'inv-2026-12-24.9');
  assert.equal(VERSION_JSON.forceUpdate, true);
  assert.equal(VERSION_JSON.minApkCode, 164);
});

test('Ronda 11 Fase B — Electron main.js (A1, A6, A7, B1, B6), Electron upgrade (A8), Android CI (A2, B3, M10, M11), and macOS 15 text (B4)', async () => {
  // 1) Simulate Electron main.js on darwin (macOS M3)
  let clearCacheCalls = 0;
  let permHandlerCalls = 0;
  let appMenuTemplate = null;
  let templateImageSet = false;
  let contentProtectionCalled = false;
  let mainLoadFileCalls = 0;
  let mainLoadUrlCalls = 0;
  const webContentsHandlers = new Map();

  class MockBrowserWindow {
    constructor() {
      this._destroyed = false;
      this._visible = true;
      this.webContents = {
        on: (ev, fn) => { webContentsHandlers.set(ev, fn); },
        setWindowOpenHandler: (fn) => { this._openHandler = fn; },
        send() {},
        canGoBack: () => false,
        canGoForward: () => false
      };
    }
    on() {}
    setContentProtection() { contentProtectionCalled = true; }
    isDestroyed() { return this._destroyed; }
    isVisible() { return this._visible; }
    show() {}
    focus() {}
    hide() {}
    loadURL() { mainLoadUrlCalls++; return Promise.resolve(); }
    loadFile() { mainLoadFileCalls++; return Promise.resolve(); }
  }

  let readyResolver;
  const readyPromise = new Promise((r) => { readyResolver = r; });
  const mockElectron = {
    app: {
      name: 'CREATA Muebles',
      getPath: () => '/tmp/creata-electron-r11-test',
      setPath() {},
      getVersion: () => '1.0.3',
      requestSingleInstanceLock: () => true,
      isReady: () => true,
      whenReady: () => readyPromise,
      on() {},
      quit() {}
    },
    BrowserWindow: MockBrowserWindow,
    shell: { openExternal() {} },
    session: {
      fromPartition: () => ({
        clearCache: () => { clearCacheCalls++; return Promise.resolve(); },
        clearStorageData: () => Promise.resolve(),
        setPermissionRequestHandler: () => { permHandlerCalls++; }
      })
    },
    Menu: {
      buildFromTemplate: (tpl) => tpl,
      setApplicationMenu: (m) => { appMenuTemplate = m; }
    },
    Tray: class {
      setToolTip() {}
      setContextMenu() {}
      on() {}
    },
    nativeImage: {
      createFromPath: () => ({
        isEmpty: () => false,
        resize: () => ({
          setTemplateImage: (flag) => { templateImageSet = Boolean(flag); }
        })
      })
    },
    ipcMain: { handle() {}, on() {} }
  };

  const origPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
  try {
    const mainCode = fs.readFileSync(path.join(REPO_ROOT, 'native-app/electron/main.js'), 'utf8');
    const localRequire = createRequire(import.meta.url);
    const fn = new Function('require', '__dirname', '__filename', 'process', mainCode);
    fn(
      (id) => (id === 'electron' ? mockElectron : localRequire(id)),
      path.join(REPO_ROOT, 'native-app/electron'),
      path.join(REPO_ROOT, 'native-app/electron/main.js'),
      process
    );
    readyResolver();
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    assert.equal(clearCacheCalls, 0, 'A1: startup createWindow MUST NOT call clearCache()');
    assert.equal(mainLoadUrlCalls, 1, 'createWindow must load APP_URL directly');
    assert.equal(permHandlerCalls, 1, 'B1: setPermissionRequestHandler must be registered once');
    assert.equal(templateImageSet, true, 'B6: macOS tray icon must call setTemplateImage(true)');

    // A7: macOS menu has NO toggleDevTools or reload
    const menuStr = JSON.stringify(appMenuTemplate || []);
    assert.ok(appMenuTemplate && appMenuTemplate.length === 3, 'A7: macOS must use minimal 3-item menu');
    assert.ok(!/toggleDevTools|forceReload|"reload"/i.test(menuStr), 'A7: macOS menu must NOT expose DevTools or Reload');

    // A6: did-fail-load on sub-iframe (isMainFrame=false) must NOT trigger loadFile
    const failHandler = webContentsHandlers.get('did-fail-load');
    assert.equal(typeof failHandler, 'function');
    failHandler({}, -106, 'ERR_INTERNET_DISCONNECTED', 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/fotos-productos.html', false);
    assert.equal(mainLoadFileCalls, 0, 'A6: iframe did-fail-load must NOT kick whole window to offline page');

    // Screenshots allowed: Electron must NOT call setContentProtection or register child protection hook
    assert.equal(contentProtectionCalled, false, 'Electron must NOT call setContentProtection(true)');
    assert.equal(webContentsHandlers.has('did-create-window'), false, 'Electron must not register did-create-window setContentProtection hook');
  } finally {
    if (origPlatform) Object.defineProperty(process, 'platform', origPlatform);
  }

  // 2) Electron upgrade (A8)
  const electronMaj = parseInt(String(NATIVE_PKG.devDependencies.electron || '').replace(/^[^0-9]*/, ''), 10);
  assert.ok(electronMaj >= 44, `A8: Electron must be upgraded to supported version (got ${NATIVE_PKG.devDependencies.electron})`);

  // 3) Android CI checks (A2, B3, M10, M11)
  assert.ok(!WORKFLOW_YML.includes("- 'app-creata*'"), 'B3: workflow push.paths must not include app-creata*');
  const onCreateIdx = WORKFLOW_YML.indexOf('public void onCreate(Bundle savedInstanceState)');
  const onCreateSnippet = WORKFLOW_YML.slice(onCreateIdx, onCreateIdx + 900);
  assert.ok(!onCreateSnippet.includes('clearCache(true)'), 'A2: MainActivity.onCreate must NOT call clearCache(true)');
  assert.ok(onCreateSnippet.includes('cleanupOldCachePdfs()'), 'M11: MainActivity.onCreate must clean PDFs older than 24h');
  assert.ok(WORKFLOW_YML.includes('beginPdfChunk') && WORKFLOW_YML.includes('appendPdfChunk') && WORKFLOW_YML.includes('finishPdfChunk'), 'M11: AndroidPdfBridge must support chunked PDF streaming');
  assert.ok(!WORKFLOW_YML.includes('TASK="assembleDebug"'), 'M10: Android CI must fail instead of publishing debug APK when keystore is missing');

  // 4) descargar.html macOS 15 text (B4) without unrequested B7 buttons
  assert.ok(DESCARGAR_HTML.includes('Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente'), 'B4: descargar.html must reflect macOS 15 Sequoia flow');
  const macCardIdx = DESCARGAR_HTML.indexOf('data-os="macos"');
  const macCardSnippet = DESCARGAR_HTML.slice(macCardIdx, macCardIdx + 900);
  assert.ok(!macCardSnippet.includes('Abrir App Web'), 'B7 was NOT requested by user — must not add unrequested button to Mac card');
});
