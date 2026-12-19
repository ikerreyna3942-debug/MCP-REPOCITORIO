import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(...parts) {
  return fs.readFileSync(path.join(REPO_ROOT, ...parts), 'utf8');
}

test('F1 Runtime: CreataGuard.renderCanvasImage preserves ?v=<rev> across Drive fallbacks and notifies fallback_rendered on load', () => {
  const guardSrc = readRepoFile('creata-guard.js');
  const createdImgs = [];
  const makeNode = (tag) => {
    const attrs = new Map();
    const children = [];
    const node = {
      nodeType: 1,
      tagName: String(tag || 'DIV').toUpperCase(),
      style: {},
      children,
      _src: '',
      get src() { return this._src; },
      set src(v) { this._src = String(v || ''); },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { children.push(c); return c; },
      addEventListener() {},
      querySelectorAll() { return []; },
      get textContent() { return ''; },
      set textContent(v) { if (v === '') children.length = 0; }
    };
    if (node.tagName === 'IMG') createdImgs.push(node);
    return node;
  };

  const loadedImages = [];
  class MockImage {
    constructor() {
      this._src = '';
      this.crossOrigin = '';
      this.referrerPolicy = '';
      loadedImages.push(this);
    }
    set src(v) { this._src = String(v || ''); }
    get src() { return this._src; }
  }

  const sandbox = {
    window: null,
    self: null,
    document: {
      head: makeNode('head'),
      body: makeNode('body'),
      documentElement: makeNode('html'),
      getElementById: () => null,
      createElement: (tag) => makeNode(tag),
      addEventListener: () => {},
      querySelectorAll: () => []
    },
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', hostname: 'ikerreyna3942-debug.github.io', protocol: 'https:' },
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' },
    Image: MockImage,
    Error, String, Number, Boolean, Math, Object, Array, RegExp, Date, encodeURIComponent, decodeURIComponent, console
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(guardSrc, sandbox, { filename: 'creata-guard.js' });

  const stage = makeNode('div');
  const notifications = [];
  const sampleId = '1AbCdEfGhIjKlMnOpQrStUvWxYz';
  const sampleUrl = `https://lh3.googleusercontent.com/d/${sampleId}=w1000?v=rev42`;

  sandbox.CreataGuard.renderCanvasImage(stage, sampleUrl, 'Sofá Milano', (reason) => {
    notifications.push(reason);
  });

  assert.equal(loadedImages.length, 1, 'Initial CORS Image must be created');
  // Simulate CORS / load failure on initial canvas image
  loadedImages[0].onerror();

  assert.equal(stage.children.length, 1, 'Fallback img must be appended inside stage');
  const fbImg = stage.children[0];
  assert.equal(fbImg.getAttribute('data-creata-fallback-img'), '1');
  assert.equal(fbImg.style.opacity, '0', 'Fallback img must stay transparent until onload to prevent visual flash');
  assert.equal(
    fbImg.src,
    `https://lh3.googleusercontent.com/d/${sampleId}=w1000?v=rev42`,
    'Retry step 0 must preserve ?v=rev42'
  );

  // Trigger retry step 1 (thumbnail) and step 2 (uc?export=view)
  fbImg.onerror();
  assert.equal(
    fbImg.src,
    `https://drive.google.com/thumbnail?id=${sampleId}&sz=w1000&v=rev42`,
    'Retry step 1 must preserve &v=rev42'
  );
  fbImg.onerror();
  assert.equal(
    fbImg.src,
    `https://drive.google.com/uc?export=view&id=${sampleId}&v=rev42`,
    'Retry step 2 must preserve &v=rev42'
  );

  // Now simulate successful load on step 2
  fbImg.onload();
  assert.equal(fbImg.style.opacity, '1', 'Fallback img becomes visible upon onload');
  assert.equal(fbImg.getAttribute('data-creata-loaded'), '1');
  assert.equal(notifications.length, 1, 'onFallback must be notified once fallback img loads');
  assert.equal(notifications[0].rendered, true);
  assert.equal(notifications[0].message, 'fallback_rendered');
});

test('F1 & F2 & F3 Contracts: detail modal prevents double-image/0x0/CORS mismatch, grid patches .inv-thumb in-place, and online reconnect retries photos', () => {
  const detailSrc = readRepoFile('src', 'inventario', '05-scanner-variants-and-detail-modal.js');
  const gridSrc = readRepoFile('src', 'inventario', '04-optfit-indexing-and-catalog-grid.js');
  const splitSrc = readRepoFile('src', 'inventario', '10-split-dock-and-back-nav.js');
  const bootSrc = readRepoFile('src', 'inventario', '09-bt-wedge-live-sync-checkpoint-alerts-pwa.js');
  const settingsSrc = readRepoFile('src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js');

  // F1: openProductDetail opens modal BEFORE calling renderDetailModal
  const openIdx = detailSrc.indexOf('window.openProductDetail = function');
  assert.ok(openIdx > 0);
  const openBlock = detailSrc.slice(openIdx, openIdx + 1200);
  const idxAddOpen = openBlock.indexOf("modal.classList.add('open')");
  const idxRenderDet = openBlock.indexOf('renderDetailModal(it, !!fromGroupList)');
  assert.ok(idxAddOpen > 0 && idxRenderDet > idxAddOpen, 'openProductDetail must reveal modal before renderDetailModal so canvas measures real box');

  // F1: fastPreviewOnly prevents duplicate retries & false empty state, observer hides preview on canvas OR loaded fallback img, hiImg aligns crossOrigin
  assert.match(detailSrc, /attachResilientDetailImg\(0,\s*fastPreviewUrl,\s*true\)/);
  assert.match(detailSrc, /if\s*\(fastPreviewOnly\)\s*\{[\s\S]*?imgEl\.classList\.add\('hidden'\);\s*return;/);
  assert.match(detailSrc, /stageEl\.querySelector\('canvas,\s*img\[data-creata-loaded="1"\]'\)/);
  assert.match(detailSrc, /attributeFilter:\s*\['data-creata-loaded'\]/);
  assert.match(detailSrc, /hiImg\.crossOrigin\s*=\s*'anonymous'/);

  // F2: applyFilter sameKeys loop updates .inv-thumb in-place + realtime photo update invalidates optFit cache
  assert.match(gridSrc, /const thumbEl = cardEl\.querySelector\('\.inv-thumb'\)/);
  assert.match(gridSrc, /function resolveGroupThumbItem\(grp\)/);
  assert.match(gridSrc, /function invalidateOptFitCacheForPhoto\(fid,\s*rev\)/);
  assert.match(gridSrc, /function retryVisibleFailedPhotosNow\(\)/);
  assert.match(splitSrc, /invalidateOptFitCacheForPhoto\(prevFid,\s*prevRev\)/);
  assert.match(splitSrc, /invalidateOptFitCacheForPhoto\(newFid,\s*newRev\)/);

  // F3: lightbox sets data-rev & data-fallback-w="2400" + =s0 HD upgrade, online listener retries failed photos & checks updates
  assert.match(settingsSrc, /img\.setAttribute\('data-fallback-w',\s*'2400'\)/);
  assert.match(settingsSrc, /img\.setAttribute\('data-rev',\s*rev\)/);
  assert.match(settingsSrc, /encodeURIComponent\(fid\) \+ '=s0'/);
  assert.match(bootSrc, /window\.addEventListener\('online'[\s\S]*?retryVisibleFailedPhotosNow\(\)[\s\S]*?checkInventarioUpdate\(false\)/);
});

test('F3 Runtime: __invHandleCardImgError preserves .inv-bed-size-pill and __invHandleSwatchImgError keeps 1200px + ?v=<rev> in lightbox', () => {
  const invBundle = readRepoFile('inventario-app.js');
  const elStub = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    style: { setProperty() {}, removeProperty() {} },
    addEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    getAttribute: () => '',
    querySelector: () => null,
    querySelectorAll: () => [],
    innerHTML: '',
    textContent: '',
    value: ''
  });
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, RegExp, JSON, Uint8Array,
    parseInt, parseFloat, isNaN, isFinite, URLSearchParams, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0, innerWidth: 390,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { userAgent: 'Mozilla/5.0 (iPhone)' },
    location: { href: 'https://example.test/inventario.html', search: '', pathname: '/inventario.html', origin: 'https://example.test' },
    addEventListener() {}, removeEventListener() {},
    document: {
      readyState: 'complete',
      body: elStub(),
      documentElement: elStub(),
      getElementById: () => elStub(),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => ({ tagName: tag, className: '', innerHTML: '', style: {}, setAttribute() {} }),
      addEventListener() {}
    },
    window: null, self: null
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(invBundle, sandbox, { filename: 'inventario-app.js' });

  // 1) Bed size card stage keeps its .inv-bed-size-pill when image exhausts all retries
  const fid = '1XyZaBcDeFgHiJkLmNoPqRsTuVw';
  const attrs = new Map([['data-fid', fid], ['data-rev', 'r7'], ['data-fb-step', '0']]);
  let imgRemoved = false;
  const pillChild = { className: 'inv-bed-size-pill', textContent: 'King Size' };
  const stageChildren = [pillChild];
  const stageClasses = new Set(['inv-bed-size-stage']);
  const bedStage = {
    classList: { contains: (c) => stageClasses.has(c), add: (c) => stageClasses.add(c) },
    children: stageChildren,
    querySelector: (sel) => sel === '.inv-thumb-placeholder' ? stageChildren.find((c) => c.className === 'inv-thumb-placeholder') || null : null,
    appendChild: (c) => { stageChildren.push(c); return c; },
    set innerHTML(_) { throw new Error('Must NOT wipe .inv-bed-size-stage innerHTML (would erase King Size pill)'); }
  };
  const bedImg = {
    parentElement: bedStage,
    src: '',
    crossOrigin: 'anonymous',
    referrerPolicy: '',
    style: {},
    getAttribute: (k) => attrs.get(k) || '',
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
    remove: () => { imgRemoved = true; }
  };

  // On mobile (innerWidth=390), step 0 retries =w400 first (preserving ?v=r7)
  sandbox.__invHandleCardImgError(bedImg);
  assert.equal(bedImg.src, `https://lh3.googleusercontent.com/d/${fid}=w400?v=r7`, 'Mobile step 0 should retry =w400 first with ?v=r7');
  // Exhaust remaining steps 1..5
  for (let i = 0; i < 5; i++) sandbox.__invHandleCardImgError(bedImg);
  assert.equal(imgRemoved, true, 'Broken bed img must be removed individually');
  assert.equal(stageChildren[0], pillChild, 'Bed size pill must survive intact');
  assert.ok(stageChildren.some((c) => c.className === 'inv-thumb-placeholder'), 'Placeholder must be appended alongside pill');

  // 2) Lightbox swatch error keeps 1200px width + ?v=rev99 across all 3 retry steps
  const lbAttrs = new Map([['data-fid', fid], ['data-rev', 'rev99'], ['data-fb-step', '0'], ['data-fallback-w', '1200']]);
  const lbImg = {
    src: '',
    crossOrigin: 'anonymous',
    referrerPolicy: '',
    style: {},
    parentElement: null,
    getAttribute: (k) => lbAttrs.get(k) || '',
    setAttribute: (k, v) => lbAttrs.set(k, String(v)),
    removeAttribute: (k) => lbAttrs.delete(k)
  };
  sandbox.__invHandleSwatchImgError(lbImg);
  assert.equal(lbImg.src, `https://lh3.googleusercontent.com/d/${fid}=w1200?v=rev99`);
  sandbox.__invHandleSwatchImgError(lbImg);
  assert.equal(lbImg.src, `https://drive.google.com/thumbnail?id=${fid}&sz=w1200&v=rev99`);
  sandbox.__invHandleSwatchImgError(lbImg);
  assert.equal(lbImg.src, `https://drive.google.com/uc?export=view&id=${fid}&v=rev99`);
});

test('F5 & F6: Fotos App preserves ?v=<rev> in buildPhotoThumbUrl and catalogo-cliente.html implements progressive Drive fallback with referrerpolicy', () => {
  const fotosStage = readRepoFile('src', 'fotos', '03-sku-list-stage-and-gallery-ui.js');
  assert.match(fotosStage, /buildPhotoThumbUrl\(p\.photoUrl \|\| safeDriveFid,\s*160\)/);
  assert.match(fotosStage, /buildPhotoThumbUrl\(leftUrl \|\| fid,\s*900\)/);
  assert.match(fotosStage, /buildPhotoThumbUrl\(selPhoto\.viewUrl \|\| safeSelFid,\s*900\)/);
  assert.match(fotosStage, /buildPhotoThumbUrl\(savedSession\.newUrl \|\| safeSavedFid,\s*900\)/);

  const ccHtml = readRepoFile('catalogo-cliente.html');
  assert.match(ccHtml, /window\.__ccHandleImgError\s*=\s*function/);
  assert.doesNotMatch(ccHtml, /onerror="this\.onerror=null;this\.src='/, 'All product images in catalogo-cliente.html must use progressive Drive fallback');
  assert.match(ccHtml, /referrerpolicy="no-referrer"/);

  // Execute resolveImg and __ccHandleImgError from catalogo-cliente.html
  const start = ccHtml.indexOf('var OPTIMAL_IMG_SZ =');
  const end = ccHtml.indexOf('function extractShortCatalogIdFromUrl()');
  assert.ok(start > 0 && end > start);
  const PLACEHOLDER = 'data:image/svg+xml;placeholder';
  const ccSandbox = {
    window: { innerWidth: 1024 },
    PLACEHOLDER,
    String, RegExp, parseInt, encodeURIComponent, decodeURIComponent
  };
  vm.createContext(ccSandbox);
  vm.runInContext(ccHtml.slice(start, end), ccSandbox, { filename: 'catalogo-cliente-img.js' });

  const fid = '1MnOpQrStUvWxYzAbCdEfGhIjKl';
  const resolved = ccSandbox.resolveImg(`https://drive.google.com/file/d/${fid}/view?v=v88`);
  assert.equal(resolved, `https://lh3.googleusercontent.com/d/${fid}=w800?v=v88`, 'resolveImg must preserve ?v=v88');

  const ccAttrs = new Map([['data-orig-src', resolved]]);
  const ccImg = {
    src: resolved,
    referrerPolicy: '',
    onerror: () => {},
    getAttribute: (k) => ccAttrs.get(k) || '',
    setAttribute: (k, v) => ccAttrs.set(k, String(v))
  };
  ccSandbox.window.__ccHandleImgError(ccImg);
  assert.equal(ccImg.src, `https://drive.google.com/thumbnail?id=${fid}&sz=w800&v=v88`);
  ccSandbox.window.__ccHandleImgError(ccImg);
  assert.equal(ccImg.src, `https://drive.google.com/uc?export=view&id=${fid}&v=v88`);
  ccSandbox.window.__ccHandleImgError(ccImg);
  assert.equal(ccImg.src, PLACEHOLDER);
  assert.equal(ccImg.onerror, null);
});

test('U1-U4 Runtime: Update watcher starts at boot, checkInventarioUpdate prunes ?chk= & uses AbortController, and applyInventarioUpdate guards offline + consumes full body + syncs notification buttons', async () => {
  const bootSrc = readRepoFile('src', 'inventario', '09-bt-wedge-live-sync-checkpoint-alerts-pwa.js');
  const coreSrc = readRepoFile('src', 'inventario', '01-core-config-and-utils.js');
  const updSrc = readRepoFile('src', 'inventario', '11-settings-visual-picker-demand-and-suggestions.js');
  const appCreataJs = readRepoFile('app-creata.js');
  const appSwJs = readRepoFile('app-creata-sw.js');

  // U1 & U2: Version bumped and startInvUpdateWatcher invoked on app startup (not only inside openSettingsModal)
  assert.match(coreSrc, /CREATA_APP_VERSION = 'inv-2026-12-15\.15'/);
  assert.match(appCreataJs, /CREATA_APP_VERSION = 'shell-2026-12-15\.15'/);
  assert.match(bootSrc, /startInvUpdateWatcher\(\)/);
  assert.match(appSwJs, /req\.cache === 'reload' \|\|\s*req\.cache === 'no-store'/);
  assert.match(appCreataJs, /navigator\.onLine === false/);
  assert.match(appCreataJs, /res\.arrayBuffer/);
  assert.match(appCreataJs, /collectAssetsFromDoc|version\.json\?chk=/);

  // Extract update engine block from module 11 and test runtime behavior
  const startIdx = updSrc.indexOf('// ── Actualización:');
  const endIdx = updSrc.indexOf('window.openSettingsModal = function');
  assert.ok(startIdx > 0 && endIdx > startIdx);
  const updateBlock = updSrc.slice(startIdx, endIdx);

  function buildRuntime({ online = true } = {}) {
    const els = {};
    const notifBtn = {
      textContent: 'Actualizar',
      disabled: false,
      getAttribute: (a) => (a === 'data-inv-act' ? 'notif-apply-update' : '')
    };
    ['settingsUpdateSection', 'settingsUpdateBadge', 'settingsUpdateMsg', 'settingsUpdateVer', 'settingsUpdateBtn', 'fabSettingsBtn'].forEach((id) => {
      const cls = new Set();
      els[id] = {
        id, className: '', textContent: '', disabled: false, style: {},
        classList: { toggle(c, f) { if (f) cls.add(c); else cls.delete(c); }, contains: (c) => cls.has(c) }
      };
    });

    const deletedCacheKeys = [];
    const deletedChkEntries = [];
    let swUnregistered = 0;
    const consumedUrls = [];
    const reloadFetchedUrls = [];
    const checkSignals = [];
    const toasts = [];
    let replacedUrl = '';

    const chkCacheEntries = [
      { url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario-app.js?chk=111' },
      { url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario-app.js?v=130' }
    ];
    const mockCaches = {
      async keys() { return ['creata-inventario-offline-v36']; },
      async delete(k) { deletedCacheKeys.push(k); return true; },
      async open() {
        return {
          async keys() { return chkCacheEntries.slice(); },
          async delete(rq) { deletedChkEntries.push(rq.url); return true; }
        };
      }
    };
    const mockSw = {
      async getRegistrations() {
        return [{ async unregister() { swUnregistered++; return true; } }];
      }
    };
    const assets = ['./inventario-app.js?v=130', './inventario-data-1.js?v=1', './inventario-ui.css?v=40'];
    const doc = {
      hidden: false,
      getElementById: (id) => els[id] || null,
      addEventListener() {},
      querySelectorAll(sel) {
        if (sel === '[data-inv-act="notif-apply-update"]') return [notifBtn];
        return assets.map((a) => ({ getAttribute: (attr) => (attr === 'src' || attr === 'href') ? a : '' }));
      }
    };
    const loc = {
      origin: 'https://ikerreyna3942-debug.github.io',
      pathname: '/MCP-REPOCITORIO/inventario.html',
      search: '',
      href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html',
      replace(u) { replacedUrl = u; }
    };
    const localMap = new Map();
    const sandbox = {
      window: null,
      document: doc,
      location: loc,
      navigator: { onLine: online, userAgent: 'Mozilla/5.0', serviceWorker: mockSw },
      caches: mockCaches,
      localStorage: {
        getItem: (k) => (localMap.has(k) ? localMap.get(k) : null),
        setItem: (k, v) => localMap.set(k, String(v)),
        removeItem: (k) => localMap.delete(k)
      },
      sessionStorage: { clear() {} },
      CREATA_APP_VERSION: 'inv-2026-12-13.1',
      creataDetectPlatform: () => 'web',
      showToast: (msg) => toasts.push(msg),
      fetch: async (url, init) => {
        const u = String(url);
        if (init && init.cache === 'reload') {
          reloadFetchedUrls.push(u);
          return {
            ok: true,
            status: 200,
            async arrayBuffer() {
              consumedUrls.push(u);
              return new ArrayBuffer(8);
            }
          };
        }
        if (init && init.signal) checkSignals.push(init.signal);
        if (u.includes('inventario-app.js')) return { ok: true, status: 200, text: async () => "const CREATA_APP_VERSION = 'inv-2026-12-13.1';" };
        if (u.includes('creata-back-nav.js')) return { ok: true, status: 200, text: async () => "const ENGINE_BUILD = '2026-12-10.8';" };
        return { ok: false, status: 404, text: async () => '' };
      },
      AbortController, URL, Set, Promise, Array, Object, String, Number, Boolean, Date, JSON, setTimeout, clearTimeout, setInterval, clearInterval, console
    };
    sandbox.window = {
      location: loc,
      top: null,
      parent: null,
      caches: mockCaches,
      navigator: sandbox.navigator,
      CreataBackNav: { build: '2026-12-10.8' }
    };
    sandbox.window.top = sandbox.window;
    sandbox.window.parent = sandbox.window;
    vm.runInNewContext(updateBlock, sandbox, { filename: 'update_button_runtime.js' });
    return {
      win: sandbox.window,
      els,
      notifBtn,
      deletedCacheKeys,
      deletedChkEntries,
      getSwUnregistered: () => swUnregistered,
      consumedUrls,
      reloadFetchedUrls,
      checkSignals,
      toasts,
      getReplacedUrl: () => replacedUrl
    };
  }

  // Case A: Offline -> applyInventarioUpdate MUST abort before wiping CacheStorage or unregistering SW
  const rOff = buildRuntime({ online: false });
  await rOff.win.applyInventarioUpdate();
  assert.equal(rOff.deletedCacheKeys.length, 0, 'Offline update press must NOT wipe offline CacheStorage');
  assert.equal(rOff.getSwUnregistered(), 0, 'Offline update press must NOT unregister Service Worker');
  assert.equal(rOff.getReplacedUrl(), '', 'Offline update press must NOT reload page');
  assert.ok(rOff.toasts.some((t) => /Sin conexi/i.test(t)), 'Offline update press must inform user');

  // Case B: Online checkInventarioUpdate uses AbortController signal and prunes ?chk= entries from CacheStorage
  const rOn = buildRuntime({ online: true });
  await rOn.win.checkInventarioUpdate(true);
  await new Promise((res) => setTimeout(res, 15));
  assert.ok(rOn.checkSignals.length >= 1, 'checkInventarioUpdate must pass AbortController signal (<9s) to avoid stale SW fallback');
  assert.deepEqual(
    rOn.deletedChkEntries,
    ['https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario-app.js?chk=111'],
    'Must prune ?chk= entries while preserving normal versioned cache entries'
  );

  // Case C: Online applyInventarioUpdate consumes full arrayBuffer bodies, skips static inventario-data-1.js, and updates notification button label
  await rOn.win.applyInventarioUpdate();
  assert.ok(rOn.consumedUrls.some((u) => u.includes('inventario-app.js?v=130')), 'Must consume full response body via arrayBuffer() for inventario-app.js');
  assert.ok(!rOn.reloadFetchedUrls.some((u) => u.includes('inventario-data-1.js')), 'Must skip static inventario-data-*.js seed files during Paso 2');
  assert.equal(rOn.notifBtn.disabled, true, 'Notification modal Actualizar button must be disabled while updating');
  assert.match(rOn.notifBtn.textContent, /4\/4 Reiniciando/, 'Notification modal Actualizar button must mirror step progress');
  assert.match(rOn.getReplacedUrl(), /inventario\.html\?r=\d+/);
});

test('Reset link actualizar.html: wipes SW/CacheStorage/IndexedDB/storage, preloads fresh server assets dynamically, and protects offline state', async () => {
  const html = readRepoFile('actualizar.html');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length >= 1, 'actualizar.html must contain inline reset script');
  const inlineScript = scriptMatches[scriptMatches.length - 1][1];

  function createStorage(seed = {}) {
    const map = new Map(Object.entries(seed));
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { map.set(String(k), String(v)); },
      removeItem: (k) => { map.delete(k); },
      clear: () => { map.clear(); },
      get size() { return map.size; }
    };
  }

  function runResetHarness({ online, androidBridge = null }) {
    const classSet = new Set();
    const els = {
      resetLogoImg: { src: '' },
      resetStatus: { textContent: '' },
      resetBar: { style: { width: '' } },
      resetActions: {
        classList: {
          add: (c) => classSet.add(c),
          remove: (c) => classSet.delete(c),
          contains: (c) => classSet.has(c)
        }
      }
    };
    const localStore = createStorage({ creata_inv_session_v1: 'old-token', creata_old_cache: '1' });
    const sessionStore = createStorage({ old_session_key: 'stale' });
    const deletedCaches = [];
    const deletedDbs = [];
    let swUnregistered = 0;
    const fetchedReloadUrls = [];
    const consumedAssetUrls = [];
    let replacedUrl = '';
    const scheduledTimeouts = [];

    const mockCaches = {
      keys: async () => ['creata-app4-shell-v25', 'creata-inventario-offline-v22'],
      delete: async (k) => { deletedCaches.push(k); return true; }
    };
    const mockIndexedDB = {
      databases: async () => [{ name: 'creata_custom_db' }],
      deleteDatabase: (name) => {
        deletedDbs.push(name);
        const req = {};
        queueMicrotask(() => { if (typeof req.onsuccess === 'function') req.onsuccess(); });
        return req;
      }
    };
    const loc = {
      origin: 'https://ikerreyna3942-debug.github.io',
      href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/actualizar.html',
      replace: (u) => { replacedUrl = String(u); }
    };
    const mockFetch = async (url, opts = {}) => {
      const s = String(url);
      if (opts && opts.cache === 'reload') fetchedReloadUrls.push(s);
      if (s.endsWith('/app-creata.html')) {
        return {
          ok: true,
          text: async () => '<script src="./app-creata.js?v=99"></script>',
          arrayBuffer: async () => { consumedAssetUrls.push(s); return new ArrayBuffer(8); }
        };
      }
      if (s.endsWith('/inventario.html')) {
        return {
          ok: true,
          text: async () => '<link rel="stylesheet" href="./inventario-ui.css?v=99"><script src="./inventario-app.js?v=199"></script><script src="./inventario-data-1.js"></script><script src="https://external.example.com/skip.js"></script>',
          arrayBuffer: async () => { consumedAssetUrls.push(s); return new ArrayBuffer(8); }
        };
      }
      return {
        ok: true,
        arrayBuffer: async () => { consumedAssetUrls.push(s); return new ArrayBuffer(8); }
      };
    };

    const sandbox = {
      console,
      URL,
      Set,
      Promise,
      AbortController,
      Date,
      Math,
      String,
      Array,
      setTimeout: (fn, ms) => {
        if (ms === 350) {
          scheduledTimeouts.push(fn);
          return 1;
        }
        return setTimeout(fn, ms);
      },
      clearTimeout,
      localStorage: localStore,
      sessionStorage: sessionStore,
      caches: mockCaches,
      indexedDB: mockIndexedDB,
      fetch: mockFetch,
      navigator: {
        onLine: online,
        serviceWorker: {
          getRegistrations: async () => [{ unregister: async () => { swUnregistered++; return true; } }]
        }
      },
      document: {
        getElementById: (id) => els[id] || null
      }
    };
    sandbox.window = {
      CREATA_LOGO_B64: 'data:image/png;base64,AAA',
      location: loc,
      caches: mockCaches,
      navigator: sandbox.navigator,
      AndroidPdfBridge: androidBridge,
      parent: null,
      top: null
    };
    sandbox.window.parent = sandbox.window;
    sandbox.window.top = sandbox.window;

    vm.runInNewContext(inlineScript, sandbox, { filename: 'actualizar_inline.js' });
    return {
      els,
      localStore,
      sessionStore,
      deletedCaches,
      deletedDbs,
      getSwUnregistered: () => swUnregistered,
      fetchedReloadUrls,
      consumedAssetUrls,
      getReplacedUrl: () => replacedUrl,
      flushRedirect: () => scheduledTimeouts.forEach((fn) => fn())
    };
  }

  // Case A: Offline -> must NOT delete caches, SW, IndexedDB, or localStorage
  const off = runResetHarness({ online: false });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(off.deletedCaches.length, 0, 'Offline reset must NOT wipe CacheStorage');
  assert.equal(off.getSwUnregistered(), 0, 'Offline reset must NOT unregister Service Workers');
  assert.equal(off.deletedDbs.length, 0, 'Offline reset must NOT delete IndexedDB');
  assert.equal(off.localStore.getItem('creata_inv_session_v1'), 'old-token', 'Offline reset must NOT wipe localStorage');
  assert.ok(off.els.resetActions.classList.contains('show'), 'Offline reset must show Reintentar button');

  // Case B: Online web/PWA -> wipes everything, preloads fresh same-origin assets dynamically, skips external & inventario-data-1.js, redirects to app-creata.html?_r=...
  const web = runResetHarness({ online: true });
  await new Promise((r) => setTimeout(r, 40));
  web.flushRedirect();
  assert.ok(web.getSwUnregistered() >= 2, 'Online reset must unregister Service Workers (initial + final sweep)');
  assert.ok(web.deletedCaches.includes('creata-app4-shell-v25') && web.deletedCaches.includes('creata-inventario-offline-v22'), 'Online reset must wipe all CacheStorage entries');
  assert.ok(web.deletedDbs.includes('creata_custom_db') && web.deletedDbs.includes('creata_fotos_offline_v1'), 'Online reset must wipe known + discovered IndexedDB databases');
  assert.equal(web.localStore.size, 0, 'Online reset must clear localStorage completely');
  assert.equal(web.sessionStore.getItem('old_session_key'), null, 'Online reset must clear previous sessionStorage keys');
  assert.ok(web.sessionStore.getItem('creata_just_updated_ts'), 'Online reset must mark creata_just_updated_ts');
  assert.ok(web.consumedAssetUrls.some((u) => u.includes('app-creata.js?v=99')), 'Must dynamically download fresh app-creata.js');
  assert.ok(web.consumedAssetUrls.some((u) => u.includes('inventario-app.js?v=199')), 'Must dynamically download fresh inventario-app.js');
  assert.ok(web.consumedAssetUrls.some((u) => u.includes('inventario-ui.css?v=99')), 'Must dynamically download fresh inventario-ui.css');
  assert.ok(!web.fetchedReloadUrls.some((u) => u.includes('inventario-data-1.js')), 'Must skip heavy legacy inventario-data-*.js seed files');
  assert.ok(!web.fetchedReloadUrls.some((u) => u.includes('external.example.com')), 'Must only preload same-origin assets');
  assert.match(web.getReplacedUrl(), /^https:\/\/ikerreyna3942-debug\.github\.io\/MCP-REPOCITORIO\/app-creata\.html\?_r=\d+$/);

  // Case C: Inside Android APK -> invokes native bridge clearAllDownloadsCacheAndRestart with fresh URL
  let androidRestartUrl = '';
  const apk = runResetHarness({
    online: true,
    androidBridge: {
      clearAllDownloadsCacheAndRestart: (u) => { androidRestartUrl = String(u); }
    }
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.match(androidRestartUrl, /^https:\/\/ikerreyna3942-debug\.github\.io\/MCP-REPOCITORIO\/app-creata\.html\?_r=\d+$/);
  assert.equal(apk.getReplacedUrl(), '', 'Android bridge restart should handle reload instead of window.location.replace');
});

