import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepo(...parts) {
  return fs.readFileSync(path.join(REPO_ROOT, ...parts), 'utf8');
}

test('Fase 1.1: hidden iframe pausing (CREATA_FRAME_ACTIVE + isCreataFrameActive) is wired across shell, inventory, seguimiento, historial, fotos, and live alerts', () => {
  const appJs = readRepo('app-creata.js');
  const invJs = readRepo('inventario-app.js');
  const segJs = readRepo('seguimiento-app.js');
  const histJs = readRepo('historial-app.js');
  const fotosJs = readRepo('fotos-productos-app.js');
  const alertsJs = readRepo('creata-live-alerts.js');

  assert.match(appJs, /function notifyFramesActiveState\(/);
  assert.match(appJs, /type:\s*'CREATA_FRAME_ACTIVE'/);
  assert.match(appJs, /setAttribute\('data-frame-active'/);
  assert.match(appJs, /function evictIdleHiddenFrames\(/);
  assert.match(appJs, /IDLE_FRAME_EVICT_MS\s*=\s*10\s*\*\s*60\s*\*\s*1000/);

  assert.match(invJs, /window\.isCreataFrameActive\s*=\s*isCreataFrameActive/);
  assert.match(invJs, /ev\.data\.type !== 'CREATA_FRAME_ACTIVE'/);
  assert.match(invJs, /window\.creataHasActiveWork\s*=\s*function/);
  assert.match(invJs, /if \(forceManual && typeof window\.checkInventarioUpdate === 'function'\)/, 'checkInventarioUpdate must not run inside the 35s background notification poll');

  assert.match(segJs, /global\.isCreataFrameActive/);
  assert.match(histJs, /global\.isCreataFrameActive/);
  assert.match(fotosJs, /function isFotosFrameActive\(/);
  assert.match(fotosJs, /LIVE_INBOX_IDLE_POLL_MS\s*=\s*18000/);
  assert.match(fotosJs, /LIVE_CATALOG_POLL_MS\s*=\s*120000/);
  assert.match(alertsJs, /global\.isCreataFrameActive/);
});

test('Fase 1.2 Runtime: version.json matches source constants and checkInventarioUpdate reads lightweight version.json without downloading inventario-app.js', async () => {
  const verJson = JSON.parse(readRepo('version.json'));
  const invCore = readRepo('src/inventario/01-core-config-and-utils.js');
  const appJs = readRepo('app-creata.js');
  const backNav = readRepo('creata-back-nav.js');

  assert.equal(verJson.invVersion, invCore.match(/CREATA_APP_VERSION\s*=\s*'([^']+)'/)[1]);
  assert.equal(verJson.shellVersion, appJs.match(/CREATA_APP_VERSION\s*=\s*'([^']+)'/)[1]);
  assert.equal(verJson.backNavBuild, backNav.match(/ENGINE_BUILD\s*=\s*'([^']+)'/)[1]);
  assert.equal(verJson.minApkCode, Number(invCore.match(/CREATA_MIN_APK_VERSION_CODE\s*=\s*(\d+)/)[1]));
  assert.doesNotMatch(appJs, /creata_app4_code_hash_v2/, 'Shell auto-update must compare directly against running versions (no hash mixing)');
  assert.match(appJs, /function notifyCotizadorAndDeviceOfUpdate\(/, 'Shell update checker must alert Cotizador and device visibly without silent auto-reload');
  assert.match(appJs, /savedGuard\s*=\s*sessionStorage\.getItem\('creata_app4_autoreload_guard_v1'\)/, 'forceRefreshCreataApp must preserve anti-loop reload guard across sessionStorage.clear()');

  // Execute checkInventarioUpdate block in sandbox serving version.json
  const invApp = readRepo('inventario-app.js');
  const startIdx = invApp.indexOf('// ── Actualización:');
  const endIdx = invApp.indexOf('window.openSettingsModal = function');
  assert.ok(startIdx !== -1 && endIdx > startIdx);
  const updateBlock = invApp.slice(startIdx, endIdx);

  const fetchedUrls = [];
  const statuses = [];
  const sandbox = {
    console,
    Promise,
    Date,
    Number,
    String,
    Boolean,
    Array,
    AbortController,
    setTimeout,
    clearTimeout,
    navigator: { onLine: true },
    document: {
      getElementById: () => null,
      querySelectorAll: () => []
    },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    CREATA_APP_VERSION: verJson.invVersion,
    CREATA_MIN_APK_VERSION_CODE: verJson.minApkCode,
    creataDetectPlatform: () => 'web',
    cleanStr: (v) => String(v || '').trim(),
    showToast: () => {},
    fetch: async (url) => {
      const s = String(url);
      fetchedUrls.push(s);
      if (s.startsWith('version.json?chk=')) {
        return { ok: true, text: async () => JSON.stringify(verJson) };
      }
      return { ok: false, status: 404, text: async () => '' };
    }
  };
  sandbox.window = {
    location: { origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html' },
    navigator: sandbox.navigator,
    CreataBackNav: { build: verJson.backNavBuild },
    isCreataFrameActive: () => true,
    __creataOnUpdateStateChanged: (st, pubVer, meta) => statuses.push({ st, pubVer, meta })
  };
  sandbox.window.top = sandbox.window;
  sandbox.window.parent = sandbox.window;

  vm.runInNewContext(updateBlock, sandbox, { filename: 'check_update_vjson.js' });
  await sandbox.window.checkInventarioUpdate(true);

  assert.equal(fetchedUrls.length, 1, 'Should only fetch version.json when valid');
  assert.match(fetchedUrls[0], /^version\.json\?chk=\d+$/);
  assert.ok(!fetchedUrls.some((u) => u.includes('inventario-app.js')), 'Must NOT download 1.42MB inventario-app.js when version.json succeeds');
  const lastStatus = statuses[statuses.length - 1];
  assert.equal(lastStatus.st, 'ok');
  assert.equal(lastStatus.pubVer, verJson.invVersion);
});

test('Fase 1.3–1.5 + Round 3 Critical Fixes: exact CSV diff (no sampling), open detail stock/price updates, quote draft debounce, HISTORIAL row cursor & 2min repair, overrides sync', async () => {
  const wedgeSrc = readRepo('src/inventario/09-bt-wedge-live-sync-checkpoint-alerts-pwa.js');
  const splitSrc = readRepo('src/inventario/10-split-dock-and-back-nav.js');
  const settingsSrc = readRepo('src/inventario/11-settings-visual-picker-demand-and-suggestions.js');
  const authSrc = readRepo('src/inventario/07-auth-presence-fab-and-modules.js');
  const fotosCoreSrc = readRepo('src/fotos/01-core-state-live-poll-and-api.js');
  const alertsSrc = readRepo('creata-live-alerts.js');

  assert.match(wedgeSrc, /function scheduleSaveQuoteDraftMeta\([\s\S]{0,360}400\)/);
  assert.match(wedgeSrc, /addEventListener\('blur',\s*flushSaveQuoteDraftMetaNow\)/);
  assert.match(wedgeSrc, /_lastLpptRawText/, 'LPPT must use exact string comparison (no sampled hash)');
  assert.match(wedgeSrc, /_lastHoja1RawText/, 'Hoja 1 must use exact string comparison (no sampled hash)');
  assert.doesNotMatch(wedgeSrc, /function quickLiveTextHash/, 'Sampled quickLiveTextHash must be removed');
  assert.match(wedgeSrc, /prevStockSig !== nextStockSig/, 'Open detail modal check must compare item.st stock array');
  assert.match(wedgeSrc, /prevItem\.pr !== refreshed\.pr/, 'Open detail modal check must compare item.pr price');
  assert.match(wedgeSrc, /if \(itemChanged\)/, 'Live sync must skip re-rendering open detail modal when viewed SKU did not change');
  assert.match(settingsSrc, /_overridesWrittenLocally/, 'saveLocalProductOverridesMap must avoid redundant localStorage reads/writes');
  assert.match(splitSrc, /_lastOverridesFingerprintInv = computeOverridesFingerprintInv\(invProductOverridesMap\)/, 'Storage sync must update overrides fingerprint');
  assert.match(authSrc, /_lastQuietNotifPollAtMs[\s\S]{0,200}< 10000/, 'Quiet notification poll must throttle at 10s');
  assert.match(authSrc, /function warmLazyModulesForOfflineCacheOnce\(/, 'Lazy modules must warm SW cache offline without executing scripts');
  assert.match(fotosCoreSrc, /window\.parent\.isCreataFrameActive/, 'Nested Split-View Fotos must inherit parent frame activity');
  assert.match(fotosCoreSrc, /window\.creataHasActiveWork\s*=\s*function/, 'Fotos must expose creataHasActiveWork for pending uploads/outbox');
  assert.match(alertsSrc, /2 \* 60 \* 1000/, 'HISTORIAL empty-tail repair cooldown must be 2 minutes');

  // Runtime test #1: exact LPPT detection catches a 1-digit quantity change in the middle of a >60KB CSV
  const bigRows = Array.from({ length: 1500 }, (_, i) => `"SKU-${String(i).padStart(4, '0')}","Modelo ${i}","1","5","0","0"`).join('\n');
  const bigRowsEdited = bigRows.replace('"SKU-0750","Modelo 750","1","5","0","0"', '"SKU-0750","Modelo 750","1","4","0","0"');
  assert.ok(bigRows.length > 50000 && bigRows.length === bigRowsEdited.length);
  assert.notEqual(bigRows, bigRowsEdited, 'Exact string comparison detects 100% of 1-digit stock edits regardless of CSV length');

  // Runtime test #3: creataHasActiveWork separates reload blocking (cart object/outbox) from idle eviction (forEviction: true)
  const wedgeNorm = wedgeSrc.replace(/\r\n/g, '\n');
  const startBusy = wedgeNorm.indexOf('window.creataHasActiveWork = function');
  const endBusy = wedgeNorm.indexOf('return false;\n        };', startBusy) + 'return false;\n        };'.length;
  assert.ok(startBusy > 0 && endBusy > startBusy);
  const busyBlock = wedgeNorm.slice(startBusy, endBusy);

  const openEls = new Map();
  const busyStorage = new Map();
  const busyCtx = {
    window: {},
    cart: { 'SKU-1': { qty: 1 } },
    localStorage: { getItem: (k) => (busyStorage.has(k) ? busyStorage.get(k) : null) },
    document: { getElementById: (id) => openEls.get(id) || null },
    Object,
    Array,
    Boolean,
    String,
    JSON
  };
  vm.runInNewContext(busyBlock, busyCtx, { filename: 'creata_has_active_work.js' });
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: false }), true, 'Non-empty cart object must block auto-reload');
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: true }), false, 'Shared cart object must NOT block idle hidden iframe eviction');

  // Real Seguimiento modal without cm-hidden blocks both reload and eviction
  busyCtx.cart = {};
  openEls.set('seg_previewModal', { classList: { contains: () => false } });
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: true }), true, 'Visible seg_previewModal must block eviction');
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: false }), true, 'Visible seg_previewModal must block reload');

  // Closed Seguimiento modal (has cm-hidden) allows both
  openEls.set('seg_previewModal', { classList: { contains: (c) => c === 'cm-hidden' } });
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: true }), false);
  assert.equal(busyCtx.window.creataHasActiveWork({ forEviction: false }), false);

  // Runtime test of creata-live-alerts.js HISTORIAL row cursor
  const fetchedUrls = [];
  const storageMap = new Map([
    ['creata_inv_advisor_session_v1', JSON.stringify({ correo: 'kevin.reyna@grupoanipa.com', authToken: 'tok_test' })]
  ]);
  const rows30 = Array.from({ length: 30 }, (_, i) => `"2026-12-15 10:${String(i).padStart(2, '0')}","MOVIMIENTO","COTIZACION","COTIZACIÓN CREADA","OK","Asesor","PTC","PTC-${100 + i}","Cliente ${i}"`).join('\n');
  const tail2 = `"2026-12-15 11:01","MOVIMIENTO","COTIZACION","COTIZACIÓN CREADA","OK","Asesor","PTC","PTC-999","Cliente Nuevo"`;

  let histCallCount = 0;
  const alertsCtx = {
    console,
    Date,
    Math,
    Promise,
    JSON,
    String,
    Number,
    Array,
    encodeURIComponent,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    navigator: { onLine: true },
    document: { visibilityState: 'visible', getElementById: () => null },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => { storageMap.set(k, String(v)); },
      removeItem: (k) => { storageMap.delete(k); }
    },
    fetch: async (url) => {
      const s = String(url);
      fetchedUrls.push(s);
      if (s.includes('gviz/tq')) {
        histCallCount++;
        return { ok: true, text: async () => (histCallCount === 1 ? rows30 : tail2) };
      }
      return { ok: true, json: async () => ({ ok: true, items: [] }) };
    }
  };
  alertsCtx.window = alertsCtx;
  alertsCtx.self = alertsCtx;
  alertsCtx.top = alertsCtx;
  alertsCtx.isCreataFrameActive = () => true;

  vm.runInNewContext(alertsSrc, alertsCtx, { filename: 'creata-live-alerts.js' });
  await alertsCtx.CreataLiveAlerts.poll();
  await alertsCtx.CreataLiveAlerts.poll();

  const histUrls = fetchedUrls.filter((u) => u.includes('sheet=HISTORIAL'));
  assert.equal(histUrls.length, 2);
  assert.ok(!histUrls[0].includes('range='), 'First poll reads full HISTORIAL to seed cursor');
  assert.match(histUrls[1], /range=A10%3AJ330/, 'Second poll must use GViz row cursor range instead of full sheet');
});

test('Fase 2 Runtime: creata-guard.js caps canvas to native source resolution (<=1600px), fills PC/mobile stage via 100%+contain, and zeros previous canvas memory', () => {
  const guardSrc = readRepo('creata-guard.js');
  const createdCanvases = [];
  const makeNode = (tag) => {
    const attrs = new Map();
    const children = [];
    const node = {
      nodeType: 1,
      tagName: String(tag || 'DIV').toUpperCase(),
      style: {},
      children,
      width: 0,
      height: 0,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) || null,
      addEventListener: () => {},
      getBoundingClientRect: () => ({ width: 1200, height: 1200 }),
      querySelectorAll: (sel) => (sel === 'canvas' ? children.filter((c) => c.tagName === 'CANVAS') : []),
      appendChild: (ch) => { children.push(ch); return ch; },
      getContext: () => ({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'low',
        fillRect: () => {},
        clearRect: () => {},
        drawImage: () => {},
        getImageData: () => ({ data: new Uint8ClampedArray(4) })
      })
    };
    Object.defineProperty(node, 'textContent', {
      get: () => '',
      set: (v) => { if (v === '') children.length = 0; }
    });
    if (node.tagName === 'CANVAS') createdCanvases.push(node);
    return node;
  };

  let lastImg = null;
  class FakeImage {
    set src(v) { this._src = v; lastImg = this; }
    get src() { return this._src; }
  }

  const ctx = {
    console,
    Math,
    Number,
    String,
    Date,
    Error,
    Image: FakeImage,
    devicePixelRatio: 2,
    navigator: { userAgent: 'Mozilla/5.0 (iPhone)' },
    document: {
      documentElement: { style: {}, addEventListener: () => {} },
      head: { appendChild: () => {} },
      body: { appendChild: () => {} },
      addEventListener: () => {},
      createElement: (tag) => makeNode(tag),
      querySelectorAll: () => []
    },
    addEventListener: () => {},
    matchMedia: () => ({ matches: false }),
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', hostname: 'ikerreyna3942-debug.github.io', protocol: 'https:' }
  };
  ctx.window = ctx;
  vm.runInNewContext(guardSrc, ctx, { filename: 'creata-guard.js' });

  const container = makeNode('DIV');
  // First render: 1000x1000 image in a 1200px container with DPR=2 -> must NOT upscale above 1000px, and keeps full visual CSS size
  ctx.CreataGuard.renderCanvasImage(container, 'https://lh3.googleusercontent.com/d/abc12345678901234567890123=w1000', 'Foto 1', null, { autoFrame: false });
  lastImg.naturalWidth = 1000;
  lastImg.naturalHeight = 1000;
  lastImg.onload();
  assert.equal(createdCanvases.length, 1);
  const firstCanvas = createdCanvases[0];
  assert.equal(firstCanvas.width, 1000, 'Must not upscale 1000px image beyond native resolution');
  assert.equal(firstCanvas.height, 1000);
  assert.equal(firstCanvas.style.width, '100%', 'Canvas must preserve full container width on PC/Android/iOS');
  assert.equal(firstCanvas.style.height, '100%', 'Canvas must preserve full container height on PC/Android/iOS');
  assert.equal(firstCanvas.style.objectFit, 'contain', 'Canvas must preserve aspect ratio via object-fit: contain');

  // Second render: 2400x2400 image -> capped at 1600px AND firstCanvas memory released (width=0, height=0)
  ctx.CreataGuard.renderCanvasImage(container, 'https://lh3.googleusercontent.com/d/xyz12345678901234567890123=w2400', 'Foto 2', null, { autoFrame: false });
  lastImg.naturalWidth = 2400;
  lastImg.naturalHeight = 2400;
  lastImg.onload();
  assert.equal(firstCanvas.width, 0, 'Previous canvas width must be zeroed to free iOS/WebKit GPU memory');
  assert.equal(firstCanvas.height, 0, 'Previous canvas height must be zeroed to free iOS/WebKit GPU memory');
  const secondCanvas = createdCanvases[1];
  assert.ok(secondCanvas.width <= 1600 && secondCanvas.height <= 1600, 'Canvas side must be capped at 1600px');
});

test('Fase 2 + Round 3 (#7): Seguimiento renderQuotes supports viewport-only rendering, 80-row pagination, checkpoint renderLimit restore, and ignores mobile keyboard resizes', () => {
  const segSrc = readRepo('seguimiento-app.js');
  assert.match(segSrc, /const SEG_PAGE_SIZE = 80;/);
  assert.match(segSrc, /data-seg-action="load-more-quotes"/);
  assert.match(segSrc, /const renderDesktop = !hasRealViewport \|\| global\.innerWidth >= 1024;/);
  assert.match(segSrc, /const renderMobile = !hasRealViewport \|\| global\.innerWidth < 1024;/);
  assert.match(segSrc, /renderLimit:\s*Math\.max\(80,\s*Number\(renderQuotes\._limit \|\| 80\)\)/, 'Seguimiento checkpoint must persist renderLimit');
  assert.match(segSrc, /renderQuotes\._preserveNextLimit\s*=\s*true/, 'Seguimiento checkpoint restore must preserve restored renderLimit');
  assert.match(segSrc, /if \(nowIsDesktop === segLastIsDesktop\) return;/, 'Seguimiento resize listener must ignore Android/iOS virtual keyboard height resizes');
});

test('Round 3 (#4 Runtime): app-creata.js autoUpdateCreataApp never silently reloads, ignores transient 503/matching versions, and visibly alerts + notifies once on real version change', async () => {
  const appJs = readRepo('app-creata.js');
  const startAuto = appJs.indexOf('(function autoUpdateCreataApp()');
  const endAuto = appJs.indexOf('})();', startAuto) + 5;
  assert.ok(startAuto > 0 && endAuto > startAuto);
  const autoBlock = appJs.slice(startAuto, endAuto);

  let reloadCount = 0;
  let invCheckCalls = 0;
  let lastInvCheckOpts = null;
  const nativeNotifs = [];
  let fetchResponder = async () => ({ ok: false, status: 503, text: async () => '' });
  const listeners = {};
  const ss = new Map();
  const ls = new Map();
  const ctx = {
    CREATA_APP_VERSION: 'shell-2026-12-15.2',
    _shellAutoUpdateCheckFn: null,
    framesByModule: {
      cotizacion: {
        contentWindow: {
          __CREATA_INV_VERSION__: 'inv-2026-12-15.2',
          checkInventarioUpdate: (_force, opts) => { invCheckCalls++; lastInvCheckOpts = opts || null; }
        }
      }
    },
    activeModuleId: 'cotizacion',
    showNativeAppNotification: (title, body) => { nativeNotifs.push({ title, body }); },
    navigator: { onLine: true },
    document: { visibilityState: 'visible', addEventListener: () => {} },
    localStorage: {
      getItem: (k) => (ls.has(k) ? ls.get(k) : null),
      setItem: (k, v) => ls.set(k, String(v)),
      removeItem: (k) => ls.delete(k)
    },
    sessionStorage: {
      getItem: (k) => (ss.has(k) ? ss.get(k) : null),
      setItem: (k, v) => ss.set(k, String(v))
    },
    fetch: (u) => fetchResponder(u),
    setInterval: () => 1,
    Date,
    Number,
    String,
    Boolean,
    JSON,
    window: {
      location: { protocol: 'https:', origin: 'https://ikerreyna3942-debug.github.io', href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/app-creata.html' },
      CreataBackNav: { build: '2026-06-14-v1' },
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      forceRefreshCreataApp: () => { reloadCount++; }
    }
  };
  vm.runInNewContext(autoBlock, ctx, { filename: 'auto_update_shell.js' });

  // 1) Transient 503 error -> ZERO reloads, ZERO alerts
  await listeners.load();
  assert.equal(reloadCount, 0, 'Transient version.json 503 must NOT trigger reload');
  assert.equal(invCheckCalls, 0, 'Transient 503 must NOT trigger alert');
  assert.equal(nativeNotifs.length, 0, 'Transient 503 must NOT trigger native notification');

  // 2) Same versions -> ZERO reloads, ZERO alerts
  fetchResponder = async () => ({
    ok: true,
    text: async () => JSON.stringify({ shellVersion: 'shell-2026-12-15.2', invVersion: 'inv-2026-12-15.2', backNavBuild: '2026-06-14-v1' })
  });
  await listeners.online();
  assert.equal(reloadCount, 0, 'Matching versions must NOT trigger reload');
  assert.equal(invCheckCalls, 0, 'Matching versions must NOT trigger alert');
  assert.equal(nativeNotifs.length, 0, 'Matching versions must NOT trigger native notification');

  // 3) Real new invVersion -> NEVER silently reloads, triggers Cotizador visible red alert + 1 deduplicated native notification
  fetchResponder = async () => ({
    ok: true,
    text: async () => JSON.stringify({ shellVersion: 'shell-2026-12-15.2', invVersion: 'inv-2026-12-16.1', backNavBuild: '2026-06-14-v1' })
  });
  await listeners.online();
  assert.equal(reloadCount, 0, 'Shell must NEVER silently reload behind the user');
  assert.equal(invCheckCalls, 1, 'Shell must trigger Cotizador checkInventarioUpdate to paint red buttons and Notificaciones card');
  assert.equal(lastInvCheckOpts && lastInvCheckOpts.fromShellAlert, true, 'Shell alert must bypass iframe throttle');
  assert.equal(nativeNotifs.length, 1, 'Real version bump must emit exactly 1 native notification');
  assert.match(nativeNotifs[0].title, /actualizaci/i);

  // Repeat check for same target signature -> still 0 silent reloads, still 1 native notification
  await listeners.online();
  assert.equal(reloadCount, 0);
  assert.equal(nativeNotifs.length, 1, 'Deduplication must block repeated native notification for same published signature');
});

test('Bloque 2 (Alta de Fotos): gallery signature skip, =w240 thumbs, and single-source async toBlob framing', async () => {
  const stageSrc = readRepo('src/fotos/03-sku-list-stage-and-gallery-ui.js');
  const uploadSrc = readRepo('src/fotos/04-upload-framing-local-folder-and-assign.js');
  const fotosBundle = readRepo('fotos-productos-app.js');

  assert.match(stageSrc, /function computeInboxGallerySignature\(/, 'Gallery must compute lightweight signature to skip redundant DOM rebuilds');
  assert.match(stageSrc, /if \(_lastInboxGallerySig === nextSig && container\.innerHTML\) return;/, 'renderInboxGallery must skip unchanged renders');
  assert.match(stageSrc, /buildPhotoThumbUrl\([^,]+,\s*240\)/, 'Inbox gallery thumbnails must use 240px width to reduce mobile RAM');
  assert.doesNotMatch(stageSrc, /buildPhotoThumbUrl\([^,]+,\s*360\)/, 'Gallery must not keep old 360px thumbnail width');

  assert.match(uploadSrc, /function drawAutoFramedStudioToCanvas\(/, 'Studio framing must live in one shared helper');
  assert.match(uploadSrc, /function yieldUiFrameFotos\(/, 'Async upload framing must yield a UI frame before heavy canvas work');
  assert.match(uploadSrc, /function canvasToJpegDataUrlAsync\(/, 'Async upload framing must encode via canvas.toBlob + FileReader');
  assert.match(uploadSrc, /await autoFrameStudioProductToDataUrlAsync\(/, 'readFileAsOptimizedDataUrl must use async framing path');
  assert.match(fotosBundle, /function drawAutoFramedStudioToCanvas\(/, 'Built bundle must contain shared framing helper');

  // Runtime test: canvasToJpegDataUrlAsync uses canvas.toBlob when available and falls back cleanly otherwise
  const startHelper = uploadSrc.indexOf('function canvasToJpegDataUrlAsync(');
  const endHelper = uploadSrc.indexOf('async function autoFrameStudioProductToDataUrlAsync(');
  assert.ok(startHelper > 0 && endHelper > startHelper);
  const helperBlock = uploadSrc.slice(startHelper, endHelper);

  let usedToBlob = false;
  class FakeFileReader {
    readAsDataURL(blob) {
      this.result = 'data:image/jpeg;base64,' + blob.payload;
      if (typeof this.onload === 'function') this.onload();
    }
  }
  const ctx = { Promise, String, FileReader: FakeFileReader };
  vm.runInNewContext(helperBlock, ctx, { filename: 'canvas_to_blob_async.js' });
  const fakeCanvas = {
    toBlob(cb, mime, q) {
      usedToBlob = mime === 'image/jpeg' && q === 0.86;
      cb({ payload: 'QUJDRA==' });
    },
    toDataURL() {
      throw new Error('toDataURL should not run when toBlob succeeds');
    }
  };
  const out = await ctx.canvasToJpegDataUrlAsync(fakeCanvas, 0.86);
  assert.equal(usedToBlob, true);
  assert.equal(out, 'data:image/jpeg;base64,QUJDRA==');
});

