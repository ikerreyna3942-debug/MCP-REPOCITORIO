import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const CREAR_CATALOGO_JS = fs.readFileSync(path.join(REPO_ROOT, 'crear-catalogo-app.js'), 'utf8');
const CATALOGO_CLIENTE_HTML = fs.readFileSync(path.join(REPO_ROOT, 'catalogo-cliente.html'), 'utf8');
const INVENTARIO_APP_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const HISTORIAL_APP_JS = fs.readFileSync(path.join(REPO_ROOT, 'historial-app.js'), 'utf8');

function createStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k)),
    clear: () => map.clear(),
    _map: map
  };
}

function createFakeDom() {
  const elementsById = new Map();
  const bodyChildren = [];
  const headChildren = [];

  function makeNode(tag) {
    const attrs = new Map();
    const children = [];
    const node = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      style: { cssText: '' },
      src: '',
      srcdoc: '',
      title: '',
      type: '',
      parentNode: null,
      children,
      contentWindow: { __isMockIframeWin: true },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') {
          this.id = String(v);
          elementsById.set(this.id, this);
        }
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      appendChild(child) {
        if (!child) return child;
        child.parentNode = this;
        children.push(child);
        if (child.id) elementsById.set(child.id, child);
        return child;
      },
      removeChild(child) {
        const idx = children.indexOf(child);
        if (idx >= 0) children.splice(idx, 1);
        if (child) {
          child.parentNode = null;
          if (child.id && elementsById.get(child.id) === child) elementsById.delete(child.id);
        }
        return child;
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    Object.defineProperty(node, 'id', {
      get() { return attrs.get('id') || ''; },
      set(v) {
        const prev = attrs.get('id');
        if (prev && elementsById.get(prev) === node) elementsById.delete(prev);
        attrs.set('id', String(v || ''));
        if (v) elementsById.set(String(v), node);
      }
    });
    return node;
  }

  const body = makeNode('BODY');
  body.children = bodyChildren;
  const head = makeNode('HEAD');
  head.children = headChildren;

  return {
    body,
    head,
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => elementsById.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    _elementsById: elementsById
  };
}

function loadCrearCatalogoModule({ userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', revokedUrls = [], pushedStates = [] } = {}) {
  const ls = createStorage();
  const ss = createStorage();
  const doc = createFakeDom();
  const winListeners = new Map();
  let blobSeq = 0;

  const sandbox = {
    console,
    Date,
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
    JSON,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: ls,
    sessionStorage: ss,
    document: doc,
    navigator: { userAgent, onLine: true },
    URL: {
      createObjectURL: () => `blob:https://ikerreyna3942-debug.github.io/mock-${++blobSeq}`,
      revokeObjectURL: (u) => { revokedUrls.push(String(u)); }
    },
    window: null
  };
  sandbox.window = sandbox;
  sandbox.location = {
    origin: 'https://ikerreyna3942-debug.github.io',
    href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html',
    pathname: '/MCP-REPOCITORIO/inventario.html',
    search: ''
  };
  sandbox.addEventListener = (ev, fn) => {
    if (!winListeners.has(ev)) winListeners.set(ev, []);
    winListeners.get(ev).push(fn);
  };
  sandbox.notifyInvBackStatePush = (tag) => { pushedStates.push(tag); };

  vm.runInNewContext(CREAR_CATALOGO_JS, sandbox, { filename: 'crear-catalogo-app.js' });
  return { mod: sandbox.CreataCrearCatalogoModule, sandbox, doc, ls, ss, winListeners };
}

test('Ronda 10 — Crear Catálogo 2 buttons: Playa+CEDIS default, Admin hides Button 1, light-red Todas las bodegas, preserves pickedSkus/selectedIds, live scopeSig refresh', () => {
  const { mod, doc } = loadCrearCatalogoModule();
  const root = doc.createElement('div');
  let activeScope = { key: 'PLAYA', displayLabel: 'Playa + CEDIS', shortLabel: 'PLAYA', sig: 'PLAYA+CEDIS' };
  let cotScope = 'MINE';

  const makeItems = () => [
    {
      sku: 'PLAYA-01', name: 'Sofá Playa', mainCategory: 'SALAS', subCategory: 'SOFÁS',
      priceNum: 15000, qty: 4, scopeQty: activeScope && activeScope.key === 'PLAYA' ? 2 : 0,
      image: 'https://lh3.googleusercontent.com/d/1aaaaaaaaaaaaaaaaaaaaaaaaaaa=w400'
    },
    {
      sku: 'CEDIS-02', name: 'Mesa CEDIS', mainCategory: 'COMEDORES', subCategory: 'MESAS',
      priceNum: 9000, qty: 3, scopeQty: activeScope ? 3 : 0,
      image: 'https://lh3.googleusercontent.com/d/1bbbbbbbbbbbbbbbbbbbbbbbbbbb=w400'
    },
    {
      sku: 'PTC-ONLY-03', name: 'Silla Solo PTC', mainCategory: 'COMEDORES', subCategory: 'SILLAS',
      priceNum: 4500, qty: 5, scopeQty: activeScope && activeScope.key === 'PUERTO CANCUN' ? 5 : 0,
      image: 'https://lh3.googleusercontent.com/d/1ccccccccccccccccccccccccccc=w400'
    }
  ];

  // 1) Advisor (Playa) boots -> defaults to 'mine' (Playa + CEDIS = 2 items), both buttons rendered, Todas las bodegas has light-red class
  mod.mount(root, {
    getAdvisorStoreScopeInfo: () => activeScope,
    getCotizadorStoreScope: () => cotScope,
    getCatalogBuilderItems: makeItems
  });

  let snap = mod.getStateSnapshot();
  assert.equal(snap.availabilityFilter, 'mine');
  assert.equal(snap.matchedCount, 2, 'Playa advisor must see only Playa + CEDIS items (2/3)');
  assert.ok(root.innerHTML.includes('id="ccatScopeMineBtn"'), 'Button 1 (Mi tienda + CEDIS) must render for advisor/manager');
  assert.ok(root.innerHTML.includes('Playa + CEDIS'), 'Button 1 must show active store + CEDIS label');
  assert.ok(root.innerHTML.includes('id="ccatScopeAllBtn"'), 'Button 2 (Todas las bodegas) must render');
  assert.ok(root.innerHTML.includes('ccat-scope-btn-all'), 'Button 2 must carry light-red class');
  assert.ok(root.innerHTML.includes('Stock: 2'), 'Editor card must display scoped stock (2) when Mi tienda + CEDIS is active');

  // 2) Manager switches active branch to Puerto Cancún -> scopeSig changes -> refresh updates items automatically!
  activeScope = { key: 'PUERTO CANCUN', displayLabel: 'Puerto Cancún + CEDIS', shortLabel: 'PTC', sig: 'PUERTO CANCUN+CEDIS' };
  mod.refresh();
  snap = mod.getStateSnapshot();
  assert.equal(snap.scopeSig, 'PUERTO CANCUN+CEDIS');
  assert.equal(snap.matchedCount, 2, 'Puerto Cancún + CEDIS must match CEDIS-02 and PTC-ONLY-03');
  assert.ok(root.innerHTML.includes('Puerto Cancún + CEDIS'));

  // 3) Admin without preview (scopeInfo === null) -> Button 1 hidden, defaults to 'all' (3/3 items)
  activeScope = null;
  mod.unmount();
  mod.mount(root, {
    getAdvisorStoreScopeInfo: () => null,
    getCotizadorStoreScope: () => 'ALL',
    getCatalogBuilderItems: makeItems
  });
  snap = mod.getStateSnapshot();
  assert.equal(snap.availabilityFilter, 'all');
  assert.equal(snap.matchedCount, 3, 'Admin must see all 3 items');
  assert.ok(!root.innerHTML.includes('id="ccatScopeMineBtn"'), 'Admin without preview must NOT see Button 1');
  assert.ok(root.innerHTML.includes('id="ccatScopeAllBtn"'), 'Admin still sees Todas las bodegas button');

  // 4) Coming from Cotizador with pickedSkus + activeStoreScope === 'ALL' -> inherits 'all', AND picked item with 0 local stock is NEVER dropped!
  activeScope = { key: 'PLAYA', displayLabel: 'Playa + CEDIS', shortLabel: 'PLAYA', sig: 'PLAYA+CEDIS' };
  cotScope = 'ALL';
  mod.unmount();
  mod.mount(root, {
    getAdvisorStoreScopeInfo: () => activeScope,
    getCotizadorStoreScope: () => cotScope,
    consumeCatalogPicks: () => ['PTC-ONLY-03'],
    getCatalogBuilderItems: makeItems
  });
  snap = mod.getStateSnapshot();
  assert.equal(snap.availabilityFilter, 'all', 'Picks with Cotizador scope ALL must inherit ALL');
  assert.equal(snap.includedCount, 1, 'Picked SKU from Cotizador must remain included');

  // 5) Coming with picks when Cotizador scope === 'MINE' -> inherits 'mine', still preserves picked PTC-ONLY-03 in included & matched!
  cotScope = 'MINE';
  mod.unmount();
  mod.mount(root, {
    getAdvisorStoreScopeInfo: () => activeScope,
    getCotizadorStoreScope: () => cotScope,
    consumeCatalogPicks: () => ['PTC-ONLY-03'],
    getCatalogBuilderItems: makeItems
  });
  snap = mod.getStateSnapshot();
  assert.equal(snap.availabilityFilter, 'mine', 'Picks with Cotizador scope MINE must inherit MINE');
  assert.equal(snap.includedCount, 1, 'Picked SKU must NEVER be unselected under Mi tienda + CEDIS');
  assert.equal(snap.matchedCount, 3, 'Picked SKU remains visible alongside Playa + CEDIS items');
});

test('Ronda 10 — Shared in-app catalog viewer builds URL strictly from validated CAT ID, uses position:relative iframe, handles Escape postMessage and revokes blob URLs', () => {
  const revokedUrls = [];
  const pushedStates = [];
  const { mod, doc, ss, winListeners } = loadCrearCatalogoModule({ revokedUrls, pushedStates });

  // 1) buildSafeCatalogPreviewUrl strictly validates CAT-YYYYMMDD-NNNN and rejects is.gd / arbitrary URLs
  assert.equal(
    mod.buildSafeCatalogPreviewUrl('CAT-20261215-1234', 'https://is.gd/badlink'),
    './catalogo-cliente.html?id=CAT-20261215-1234&preview=1'
  );
  assert.equal(
    mod.buildSafeCatalogPreviewUrl('', 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html?n=Test&id=CAT-20261215-5678'),
    './catalogo-cliente.html?id=CAT-20261215-5678&preview=1'
  );
  assert.equal(mod.buildSafeCatalogPreviewUrl('', 'https://is.gd/abc123'), '');
  assert.equal(mod.buildSafeCatalogPreviewUrl('javascript:alert(1)', 'https://evil.example/'), '');

  // 2) Open link viewer: seeds sessionStorage for instant load, iframe uses position:relative (NOT fixed!), pushes BackNav state
  const openRes = mod.openCatalogViewer({
    kind: 'link',
    catalogId: 'CAT-20261215-9999',
    url: 'https://is.gd/ignored',
    title: 'Catálogo Sala Demo',
    payloadObj: { cid: 'CAT-20261215-9999', d: [] }
  });
  assert.equal(openRes.ok, true);
  assert.equal(openRes.src, './catalogo-cliente.html?id=CAT-20261215-9999&preview=1');
  assert.equal(mod.isCatalogViewerOpen(), true);
  assert.ok(pushedStates.includes('catalog_viewer_modal'));
  assert.ok(ss.getItem('cc_payload_v1_CAT-20261215-9999'), 'Viewer must seed sessionStorage payload for instant load');

  const iframeEl = doc.getElementById('ccatSharedViewerIframe');
  assert.ok(iframeEl, 'Viewer iframe must exist');
  assert.match(iframeEl.style.cssText, /position:relative/i, 'Iframe MUST use position:relative so getDeepestEmbeddedBackController detects offsetParent !== null');
  assert.doesNotMatch(iframeEl.style.cssText, /position:fixed/i);
  const backBtn = doc.getElementById('ccatSharedViewerBackBtn');
  assert.ok(backBtn && backBtn.textContent.includes('Regresar a la app'));

  // 3) Unhandled Escape postMessage from DIFFERENT source/origin is ignored; from viewer iframe same-origin closes viewer!
  const msgListeners = winListeners.get('message') || [];
  assert.ok(msgListeners.length >= 1);
  msgListeners.forEach((fn) => fn({ origin: 'https://evil.example', source: iframeEl.contentWindow, data: { type: 'creata:catalog-viewer-close' } }));
  assert.equal(mod.isCatalogViewerOpen(), true, 'Cross-origin close message must be ignored');
  msgListeners.forEach((fn) => fn({ origin: 'https://ikerreyna3942-debug.github.io', source: {}, data: { type: 'creata:catalog-viewer-close' } }));
  assert.equal(mod.isCatalogViewerOpen(), true, 'Wrong source window must be ignored');
  msgListeners.forEach((fn) => fn({ origin: 'https://ikerreyna3942-debug.github.io', source: iframeEl.contentWindow, data: { type: 'creata:catalog-viewer-close' } }));
  assert.equal(mod.isCatalogViewerOpen(), false, 'Same-origin viewer iframe Escape message must close viewer');

  // 4) Open PDF viewer on desktop -> creates blobUrl -> BackNav handleBackAction closes viewer and revokes blobUrl
  const pdfRes = mod.openCatalogViewer({
    kind: 'pdf',
    blob: { size: 1234 },
    html: '<html><body>PDF</body></html>',
    title: 'PDF Demo'
  });
  assert.equal(pdfRes.ok, true);
  assert.equal(mod.isCatalogViewerOpen(), true);
  assert.equal(mod.getBackDepthWeight(), 1);
  const backRes = mod.handleBackAction();
  assert.equal(backRes.handled, true);
  assert.equal(mod.isCatalogViewerOpen(), false);
  assert.equal(revokedUrls.length, 1, 'Closing PDF viewer must revoke created blobUrl');

  // 5) iOS Safari / PWA prefers srcdoc HTML fallback over blob: PDF inside iframe
  const ios = loadCrearCatalogoModule({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' });
  const iosPdfRes = ios.mod.openCatalogViewer({
    kind: 'pdf',
    blob: { size: 1234 },
    html: '<html><body>HTML Fallback</body></html>',
    title: 'PDF iPhone'
  });
  assert.equal(iosPdfRes.ok, true);
  assert.equal(iosPdfRes.usesSrcdoc, true, 'iOS must use HTML srcdoc fallback instead of unreliable WebKit blob PDF iframe');
});

test('Ronda 10 — catalogo-cliente.html preview=1 blocks reportReply/fetch/cc_sent_ writes and forwards Escape; without preview sends normally', () => {
  // Extract inline script block from catalogo-cliente.html and check both preview=1 and normal contracts
  assert.match(CATALOGO_CLIENTE_HTML, /spPrev\.get\('preview'\)\s*===\s*'1'/);
  assert.match(CATALOGO_CLIENTE_HTML, /function reportReply\(detail\)\s*\{\s*if \(IS_PREVIEW_MODE\) return;/);
  assert.match(CATALOGO_CLIENTE_HTML, /sendOrder:\s*function \(\)\s*\{\s*if \(IS_PREVIEW_MODE\)\s*\{\s*toast\('Vista previa: el cliente envía desde su link'\);\s*return;\s*\}/);
  assert.match(CATALOGO_CLIENTE_HTML, /if \(!IS_PREVIEW_MODE\)\s*\{\s*try\s*\{\s*var sv = JSON\.parse\(localStorage\.getItem\('cc_sent_'/);
  assert.match(CATALOGO_CLIENTE_HTML, /creata:catalog-viewer-close/);
  assert.doesNotMatch(CATALOGO_CLIENTE_HTML, /fromApp/, 'catalogo-cliente.html must NOT add fromApp parameter that could leak internal app links');

  // Verify no target="_blank" remains on catalog links in Crear Catálogo or Historial
  assert.doesNotMatch(CREAR_CATALOGO_JS, /<a href="\$\{escapeHtml\(shortUrl\)\}" target="_blank"/);
  assert.doesNotMatch(CREAR_CATALOGO_JS, /<a href="\$\{escapeHtml\(h\.url\)\}" target="_blank"/);
  assert.match(HISTORIAL_APP_JS, /data-hist-action="catalog-open-link"/);
  assert.match(INVENTARIO_APP_JS, /id:\s*'shared_catalog_viewer_modal'/);
  assert.match(INVENTARIO_APP_JS, /getAdvisorStoreScopeInfo:\s*function/);
  assert.match(INVENTARIO_APP_JS, /getCotizadorStoreScope:\s*function/);
});
