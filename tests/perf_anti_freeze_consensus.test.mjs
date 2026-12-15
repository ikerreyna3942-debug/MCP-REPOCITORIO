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
  assert.match(appJs, /const HASH_KEY = 'creata_app4_code_hash_v2';/, 'Shell auto-update hash key must migrate to v2');
  assert.match(appJs, /if \(hasAnyActiveWorkInFrames\(\)\)/, 'Shell auto-update must defer reload when work is active');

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

test('Fase 1.3–1.5: quote draft debounce (400ms), HISTORIAL row cursor & poll lease, and unchanged overrides skip', async () => {
  const wedgeSrc = readRepo('src/inventario/09-bt-wedge-live-sync-checkpoint-alerts-pwa.js');
  const settingsSrc = readRepo('src/inventario/11-settings-visual-picker-demand-and-suggestions.js');
  const alertsSrc = readRepo('creata-live-alerts.js');

  assert.match(wedgeSrc, /function scheduleSaveQuoteDraftMeta\([\s\S]{0,360}400\)/);
  assert.match(wedgeSrc, /addEventListener\('blur',\s*flushSaveQuoteDraftMetaNow\)/);
  assert.match(wedgeSrc, /_lastLpptRawHash/);
  assert.match(wedgeSrc, /_lastHoja1RawHash/);
  assert.match(wedgeSrc, /if \(itemChanged\)/, 'Live sync must skip re-rendering open detail modal when viewed SKU did not change');
  assert.match(settingsSrc, /if \(unchanged\)[\s\S]{0,120}return;/, 'saveLocalProductOverridesMap must skip redundant localStorage writes');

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

test('Fase 2 Runtime: creata-guard.js caps canvas to native source resolution (<=1600px), keeps high smoothing, and zeros previous canvas memory', () => {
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
  // First render: 1000x1000 image in a 1200px container with DPR=2 -> must NOT upscale above 1000px!
  ctx.CreataGuard.renderCanvasImage(container, 'https://lh3.googleusercontent.com/d/abc12345678901234567890123=w1000', 'Foto 1', null, { autoFrame: false });
  lastImg.naturalWidth = 1000;
  lastImg.naturalHeight = 1000;
  lastImg.onload();
  assert.equal(createdCanvases.length, 1);
  const firstCanvas = createdCanvases[0];
  assert.equal(firstCanvas.width, 1000, 'Must not upscale 1000px image beyond native resolution');
  assert.equal(firstCanvas.height, 1000);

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

test('Fase 2: Seguimiento renderQuotes supports viewport-only rendering and 80-row batch pagination', () => {
  const segSrc = readRepo('seguimiento-app.js');
  assert.match(segSrc, /const SEG_PAGE_SIZE = 80;/);
  assert.match(segSrc, /data-seg-action="load-more-quotes"/);
  assert.match(segSrc, /const renderDesktop = !hasRealViewport \|\| global\.innerWidth >= 1024;/);
  assert.match(segSrc, /const renderMobile = !hasRealViewport \|\| global\.innerWidth < 1024;/);
});
