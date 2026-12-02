import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const INV_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INV_CSS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-ui.css'), 'utf8');
const MOD_CSS = fs.readFileSync(path.join(REPO_ROOT, 'creata-modules.css'), 'utf8');
const INV_MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'inventario-manifest.json'), 'utf8'));
const INV_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const BACK_NAV_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-back-nav.js'), 'utf8');
const GAS_MAIN = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');
const GAS_PARCHE_FOTOS = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs'), 'utf8');

function makeFakeElement(tag, id = '') {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag || 'DIV').toUpperCase(),
    id,
    value: '',
    checked: false,
    disabled: false,
    files: [],
    options: [],
    selectedIndex: 0,
    parentNode: null,
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; }
    },
    children: [],
    _innerHTML: '',
    _textContent: '',
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) { this._innerHTML = String(v || ''); },
    get textContent() { return this._textContent; },
    set textContent(v) { this._textContent = String(v || ''); },
    classList: {
      add(...cs) { cs.forEach((c) => c && classes.add(c)); },
      remove(...cs) { cs.forEach((c) => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (force) classes.add(c); else classes.delete(c);
        return !!force;
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs.set(String(k), String(v)); },
    getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
    removeAttribute(k) { attrs.delete(String(k)); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {}, target: el }, ev || {});
      const list = listeners.get(e.type) || [];
      for (const fn of list) fn.call(el, e);
    },
    appendChild(child) {
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx >= 0) el.children.splice(idx, 1);
      child.parentNode = null;
      return child;
    },
    replaceChild(nextChild, prevChild) {
      const idx = el.children.indexOf(prevChild);
      nextChild.parentNode = el;
      if (idx >= 0) el.children[idx] = nextChild;
      else el.children.push(nextChild);
      prevChild.parentNode = null;
      return prevChild;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    click() { el._clicked = (el._clicked || 0) + 1; el.dispatchEvent({ type: 'click' }); },
    focus() { if (el._doc) el._doc.activeElement = el; el._focused = true; },
    blur() { if (el._doc && el._doc.activeElement === el) el._doc.activeElement = el._doc.body; },
    select() {},
    scrollTo() {},
    scrollIntoView() {}
  };
  return el;
}

async function bootCotizacionFrontend({
  userAgent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  innerWidth = 390,
  maxTouchPoints = 5,
  standalone = false,
  inIframe = false,
  omitCssGlobal = false,
  installedRelatedApps = [],
  advisorSession = null,
  products = [],
  fetchImpl = null,
  navigatorShareImpl = null,
  canShareImpl = null,
  nowMs = Date.UTC(2026, 11, 2, 16, 0, 0) // Dec 2, 2026 (24% base advisor cap active)
} = {}) {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const openedUrls = [];
  const anchorClicks = [];
  const storageMap = new Map();

  if (advisorSession) {
    storageMap.set('creata_inv_advisor_session_v1', JSON.stringify(advisorSession));
    storageMap.set('creata_inv_session_started_ms_v1', String(nowMs));
  }

  const storage = {
    getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
    setItem(k, v) { storageMap.set(String(k), String(v)); },
    removeItem(k) { storageMap.delete(String(k)); },
    clear() { storageMap.clear(); }
  };

  const body = makeFakeElement('BODY', '');
  const head = makeFakeElement('HEAD', '');
  const viewportMeta = makeFakeElement('META', '');
  viewportMeta.setAttribute('name', 'viewport');
  viewportMeta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover');

  const doc = {
    body,
    head,
    documentElement: makeFakeElement('HTML', ''),
    activeElement: body,
    visibilityState: 'visible',
    createElement(tag) {
      const el = makeFakeElement(tag);
      el._doc = doc;
      if (String(tag).toUpperCase() === 'A') {
        el.click = function () {
          anchorClicks.push({ href: el.href || el.getAttribute('href') || '', download: el.download || '', target: el.target || '' });
        };
      }
      return el;
    },
    createDocumentFragment() {
      return { children: [], appendChild(c) { this.children.push(c); return c; } };
    },
    getElementById(id) { return byId.get(id) || null; },
    querySelector(sel) {
      if (sel === 'meta[name="viewport"]') return viewportMeta;
      if (sel && sel.startsWith('#')) return byId.get(sel.slice(1).split(' ')[0]) || null;
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, ev || {});
      const list = docListeners.get(e.type) || [];
      for (const fn of list) fn.call(doc, e);
    },
    execCommand() { return true; }
  };
  body._doc = doc;

  const idTagRe = /<([a-zA-Z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g;
  let m;
  while ((m = idTagRe.exec(INV_HTML)) !== null) {
    const [, tag, id] = m;
    if (!byId.has(id)) {
      const el = makeFakeElement(tag, id);
      el._doc = doc;
      if (/\bclass="[^"]*\bhidden\b/.test(m[0])) el.classList.add('hidden');
      byId.set(id, el);
    }
  }

  function FakeDate(...args) {
    if (!(this instanceof FakeDate)) return new Date(nowMs).toString();
    return args.length ? new Date(...args) : new Date(nowMs);
  }
  FakeDate.now = () => nowMs;
  FakeDate.parse = Date.parse;
  FakeDate.UTC = Date.UTC;
  FakeDate.prototype = Date.prototype;

  const nav = {
    userAgent,
    maxTouchPoints,
    onLine: true,
    standalone: !!standalone,
    clipboard: { writeText: async () => {} }
  };
  if (installedRelatedApps) {
    nav.getInstalledRelatedApps = async () => installedRelatedApps;
  }
  if (navigatorShareImpl) {
    nav.share = navigatorShareImpl;
    nav.canShare = canShareImpl || (() => true);
  }

  const locationObj = {
    href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html',
    origin: 'https://ikerreyna3942-debug.github.io',
    pathname: '/MCP-REPOCITORIO/inventario.html',
    protocol: 'https:',
    search: '',
    hash: '',
    reload() {}
  };
  const topLocationObj = {
    href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/panel.html'
  };

  const win = {
    document: doc,
    navigator: nav,
    localStorage: storage,
    sessionStorage: storage,
    location: locationObj,
    history: { state: null, pushState() {}, replaceState() {}, back() {} },
    innerWidth,
    innerHeight: 844,
    isSecureContext: true,
    ontouchstart: maxTouchPoints > 0 ? null : undefined,
    CREATA_INV_DATA: products,
    CREATA_INV_META: {
      warehouses: [
        'LPPT',
        'CEDIS BODEGA', 'CEDIS PISO',
        'CASA CREATA BODEGA', 'CASA CREATA PISO',
        'PUERTO CANCUN BODEGA', 'PUERTO CANCUN PISO',
        'COLOSIO BODEGA', 'COLOSIO PISO',
        'PLAYA BODEGA', 'PLAYA PISO'
      ]
    },
    LPPT_PRICES_DATA: { items: [] },
    CREATA_LOGO_B64: '',
    matchMedia(q) {
      const isStandaloneQuery = /display-mode:\s*(standalone|fullscreen|minimal-ui|window-controls-overlay)/i.test(String(q || ''));
      return {
        matches: isStandaloneQuery ? !!standalone : false,
        addEventListener() {},
        addListener() {}
      };
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, ev || {});
      const list = winListeners.get(e.type) || [];
      for (const fn of list) fn.call(win, e);
    },
    open(url, target) {
      openedUrls.push({ url: String(url || ''), target: String(target || '') });
      return { closed: false };
    },
    scrollTo() {},
    alert() {},
    confirm() { return true; },
    prompt: null, // ensure inline input is used instead of window.prompt!
    fetch: fetchImpl || (async () => ({ ok: true, text: async () => JSON.stringify({ ok: true }), json: async () => ({ ok: true }) })),
    requestAnimationFrame(fn) { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms) { if (!ms || Number(ms) <= 0) fn(); return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    clearInterval() {},
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    Blob,
    File,
    URL: Object.assign(function (u, b) { return new URL(u, b); }, {
      createObjectURL: () => 'blob:mock-pdf-url',
      revokeObjectURL: () => {}
    }),
    URLSearchParams,
    Date: FakeDate,
    AbortController,
    console
  };
  if (!omitCssGlobal) {
    win.CSS = { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&') };
  }
  win.window = win;
  win.self = win;
  win.top = inIframe ? { location: topLocationObj } : win;
  win.globalThis = win;

  const ctx = vm.createContext(win);
  vm.runInContext(BACK_NAV_JS, ctx, { filename: 'creata-back-nav.js' });
  vm.runInContext(INV_JS, ctx, { filename: 'inventario-app.js' });
  doc.dispatchEvent({ type: 'DOMContentLoaded' });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  return { win, doc, byId, storage, openedUrls, anchorClicks, locationObj, topLocationObj };
}

test('1) Cross-browser & cross-device compatibility: CSS fallbacks, manifest icon separation, CSS.escape fallback, and global promptSessionReauth', async () => {
  assert.match(INV_CSS, /overflow-x:\s*hidden;\s*\n\s*overflow-x:\s*clip;/, 'inventario-ui.css must declare overflow-x: hidden fallback before overflow-x: clip');
  assert.match(INV_CSS, /min-height:\s*100vh;\s*\n\s*min-height:\s*100dvh;/, 'inventario-ui.css must declare 100vh fallback before 100dvh');
  assert.match(MOD_CSS, /min-height:\s*100vh;\s*\n\s*min-height:\s*100dvh;/, 'creata-modules.css must declare min-height: 100vh fallback before 100dvh');

  const purposes = (INV_MANIFEST.icons || []).map((ic) => ic.purpose);
  assert.ok(purposes.includes('any') && purposes.includes('maskable') && !purposes.includes('any maskable'), 'Manifest must separate purpose:any and purpose:maskable icons for installability across Chrome/Edge/Samsung');

  // Boot without window.CSS (legacy WebView) and verify global promptSessionReauth + cart controls do not throw
  const { win, byId } = await bootCotizacionFrontend({
    omitCssGlobal: true,
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor Prueba',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '101',
      authToken: 'tok-valid',
      descuentoMaxPct: 24
    },
    products: [
      { s: 'SKU-01"SPECIAL', n: 'SILLÓN ESPECIAL', tp: 'SALAS', pr: '$10,000.00', st: [0, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0] }
    ]
  });

  assert.equal(typeof win.promptSessionReauth, 'function', 'window.promptSessionReauth must be globally callable from inline onclick');
  let reauthCallbackRan = false;
  win.promptSessionReauth('Sesión expirada', () => { reauthCallbackRan = true; });
  assert.equal(byId.get('authModal').classList.contains('open'), true, 'promptSessionReauth must open #authModal');
  assert.equal(reauthCallbackRan, false);

  // Adding SKU with quote character without window.CSS must not throw
  assert.doesNotThrow(() => {
    win.addToCart('SKU-01"SPECIAL', 1);
  });
});

test('2) "Instalar App" button: triggers 1-tap native install when available, hides completely when already installed, and guides in-app WebViews', async () => {
  assert.match(INV_HTML, /id="fabInstallAppBtn"[^>]*onclick="closeFabMenu\(\);\s*handleInstallAppClick\(\);"/);

  // Case A: Native beforeinstallprompt -> 1-tap OS prompt -> accepted -> button disappears immediately
  const envA = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      authToken: 'tok-1'
    }
  });
  const installBtnA = envA.byId.get('fabInstallAppBtn');
  let promptCalled = 0;
  envA.win.dispatchEvent({
    type: 'beforeinstallprompt',
    prompt() { promptCalled++; return Promise.resolve(); },
    userChoice: Promise.resolve({ outcome: 'accepted' })
  });
  assert.equal(installBtnA.classList.contains('hidden'), false, 'Install button must be visible when native install prompt is available and app is not installed');

  const resInstall = await envA.win.handleInstallAppClick();
  assert.equal(promptCalled, 1, 'Clicking Instalar App must invoke deferredPwaInstallPrompt.prompt() directly in 1 tap');
  assert.equal(resInstall, true);
  assert.equal(installBtnA.classList.contains('hidden'), true, 'Install button must disappear immediately once installed');
  assert.equal(installBtnA.getAttribute('aria-hidden'), 'true');

  // Case B: Subsequent visit on a device where PWA is already installed (getInstalledRelatedApps or standalone) -> stays hidden
  const envB = await bootCotizacionFrontend({
    standalone: true,
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      authToken: 'tok-1'
    }
  });
  assert.equal(envB.byId.get('fabInstallAppBtn').classList.contains('hidden'), true, 'Install button must remain hidden when running as installed standalone app');

  // Case C: Opened inside WhatsApp in-app WebView -> shows #installInAppBrowserCard guidance
  const envC = await bootCotizacionFrontend({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.16.78',
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      authToken: 'tok-1'
    }
  });
  await envC.win.handleInstallAppClick();
  assert.equal(envC.byId.get('installAppModal').classList.contains('open'), true);
  assert.equal(envC.byId.get('installInAppBrowserCard').classList.contains('hidden'), false);
});

test('3 & 4) "Crear cotización" in Calculadora + Unlimited (>20) partidas: enforces 0% / 24% Advisor / 100% Admin discount caps and submits 25+ items end-to-end', async () => {
  assert.match(INV_HTML, /id="priceCalculatorModal"[\s\S]*?id="btnCalcCreateQuote"[^>]*onclick="createQuoteFromPriceCalculator\(\)"[^>]*>Crear cotización<\/button>/);

  const manyProducts = Array.from({ length: 26 }, (_, idx) => {
    const n = String(idx + 1).padStart(2, '0');
    return {
      s: `SOFA-MOD-${n}`,
      n: `SOFÁ MODULAR PIEZA ${n}`,
      tp: 'SALAS',
      pr: '$5,000.00',
      st: [0, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0]
    };
  });

  // 4A. User WITHOUT discount availability (descuentoMaxPct: 0) -> 30% in calculator clamped to 0%
  const envNoDisc = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'nuevo@creatamuebles.com',
      nombre: 'Asesor Sin Descuento',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '101',
      authToken: 'tok-nodisc',
      descuentoMaxPct: 0
    },
    products: manyProducts
  });
  envNoDisc.win.openPriceCalculatorModal();
  envNoDisc.win.addPriceCalcItem('SOFA-MOD-01', 2);
  envNoDisc.win.applyPriceCalcGlobalDiscount(30, true);
  assert.equal(envNoDisc.win.createQuoteFromPriceCalculator(), true);
  assert.equal(envNoDisc.byId.get('cartModal').classList.contains('open'), true);
  const noDiscSnap = JSON.parse(envNoDisc.storage.getItem('creata_inv_open_cart_v1'));
  assert.equal(noDiscSnap['SOFA-MOD-01'].discountPct, 0, 'User with 0% discount availability must get 0% in created quote');

  // 4B. Advisor with 24% cap + 25 scanned items in Calculator -> creates 25-item quote capped at 24% and submits all 25 items without 15-item block
  let submittedQuoteBody = null;
  const envAdvisor = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'asesor24@creatamuebles.com',
      nombre: 'Asesor Playa',
      puesto: 'ASESOR DE VENTAS',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '101',
      authToken: 'tok-adv24',
      descuentoMaxPct: 24
    },
    products: manyProducts,
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        submittedQuoteBody = body;
        return {
          ok: true,
          text: async () => JSON.stringify({
            ok: true,
            sentLiveToErp: true,
            folio: 'PL-9001',
            quoteId: '77001',
            erpUserId: '101',
            lastSync: '01/12/2026 14:30'
          })
        };
      }
      if (body.action === 'inv_download_erp_quote_pdf') {
        return {
          ok: true,
          text: async () => JSON.stringify({
            ok: true,
            pdfBase64: Buffer.from('%PDF-1.4 mock official pdf').toString('base64'),
            pdfDriveUrl: 'https://drive.google.com/file/d/mockPdfId9001/view?usp=sharing',
            pdfDownloadUrl: 'https://drive.google.com/uc?export=download&id=mockPdfId9001'
          })
        };
      }
      return { ok: true, text: async () => JSON.stringify({ ok: true }) };
    }
  });

  envAdvisor.win.openPriceCalculatorModal();
  assert.equal(envAdvisor.byId.get('btnCalcCreateQuote').disabled, true, 'Crear cotización must be disabled when calculator is empty');
  for (let i = 0; i < 25; i++) {
    envAdvisor.win.addPriceCalcItem(manyProducts[i].s, 1);
  }
  envAdvisor.win.applyPriceCalcGlobalDiscount(30, true);
  envAdvisor.win.setPriceCalcItemDiscount('SOFA-MOD-02', 10);
  assert.equal(envAdvisor.byId.get('btnCalcCreateQuote').disabled, false);

  assert.equal(envAdvisor.win.createQuoteFromPriceCalculator(), true);
  assert.equal(envAdvisor.byId.get('priceCalculatorModal').classList.contains('open'), false, 'Calculator modal must close on Crear cotización');
  assert.equal(envAdvisor.byId.get('cartModal').classList.contains('open'), true, 'Quote cartModal must open on Crear cotización');
  assert.equal(envAdvisor.byId.get('quoteItemsCountLabel').textContent, '25 partidas', 'Cart count label must show 25 partidas without 15-item warning');

  const advCartSnap = JSON.parse(envAdvisor.storage.getItem('creata_inv_open_cart_v1'));
  assert.equal(Object.keys(advCartSnap).length, 25, 'All 25 scanned items must transfer into the quote');
  assert.equal(advCartSnap['SOFA-MOD-01'].discountPct, 24, '30% calculator discount must clamp to Advisor 24% max');
  assert.equal(advCartSnap['SOFA-MOD-02'].discountPct, 10, '10% calculator discount below cap must stay 10%');

  envAdvisor.byId.get('quoteClientNameInput').value = 'CLIENTE PROYECTO 25 PARTIDAS';
  envAdvisor.byId.get('quoteClientPhoneInput').value = '9981234567';
  await envAdvisor.win.submitQuoteToSystem(true);

  assert.ok(submittedQuoteBody, 'submitQuoteToSystem must POST inv_submit_quote for 25 items');
  assert.equal(submittedQuoteBody.items.length, 25, 'All 25 items must be sent to backend');

  // 4C. Manager / General Admin (100% cap) -> keeps 40% discount intact
  const envAdmin = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'kevin@creatamuebles.com',
      nombre: 'Kevin',
      puesto: 'ADMINISTRADOR GENERAL',
      isAdmin: true,
      sheetTab: 'CUENTAS ADMINISTRATIVAS',
      erpStore: 'CEDIS',
      erpAdvisorId: '101',
      authToken: 'tok-admin',
      descuentoMaxPct: 100
    },
    products: manyProducts
  });
  envAdmin.win.openPriceCalculatorModal();
  envAdmin.win.addPriceCalcItem('SOFA-MOD-01', 1);
  envAdmin.win.applyPriceCalcGlobalDiscount(40, true);
  assert.equal(envAdmin.win.createQuoteFromPriceCalculator(), true);
  const adminCartSnap = JSON.parse(envAdmin.storage.getItem('creata_inv_open_cart_v1'));
  assert.equal(adminCartSnap['SOFA-MOD-01'].discountPct, 40, 'Admin/Manager must preserve 40% discount');
});

test('3B) Backend GAS handleInvSubmitQuote_: submits 25 partidas to WCF without reading/writing past row 29 or touching plantilla!K8', () => {
  const plantillaCells = new Map();
  plantillaCells.set('K8', '=NATIVE_FORMULA_DO_NOT_TOUCH()');
  const rangeCalls = [];
  const appendedQuotes = [];
  let capturedSoapEnvelope = '';

  function a1ToRowCol(a1) {
    const m = String(a1).match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i);
    if (!m) return { r: 1, c: 1, nr: 1, nc: 1 };
    const colNum = (letters) => letters.toUpperCase().split('').reduce((a, ch) => a * 26 + (ch.charCodeAt(0) - 64), 0);
    const c1 = colNum(m[1]);
    const r1 = parseInt(m[2], 10);
    const c2 = m[3] ? colNum(m[3]) : c1;
    const r2 = m[4] ? parseInt(m[4], 10) : r1;
    return { r: r1, c: c1, nr: r2 - r1 + 1, nc: c2 - c1 + 1 };
  }

  // Populate catalog rows AE..AH (cols 31..34) for first 20 SKUs, leaving SKUs 21..25 to be resolved via WCF!
  const catalogRows = [];
  for (let i = 1; i <= 20; i++) {
    const n = String(i).padStart(2, '0');
    catalogRows.push([`SOFA-MOD-${n}`, String(5000 + i), `SOFÁ MODULAR PIEZA ${n}`, 5000]);
  }

  const fakePlantilla = {
    getName: () => 'plantilla',
    getLastColumn: () => 34,
    getLastRow: () => 29,
    getRange(rOrA1, c, nr = 1, nc = 1) {
      const coords = typeof rOrA1 === 'string' ? a1ToRowCol(rOrA1) : { r: rOrA1, c, nr, nc };
      rangeCalls.push({ arg1: rOrA1, ...coords });
      if (coords.c === 31 && coords.nc === 4) {
        return { getValues: () => catalogRows };
      }
      return {
        getValues: () => Array.from({ length: coords.nr }, () => Array.from({ length: coords.nc }, () => '')),
        getDisplayValues: () => Array.from({ length: coords.nr }, () => Array.from({ length: coords.nc }, () => '')),
        getDisplayValue: () => '',
        setValue(v) {
          if (typeof rOrA1 === 'string') plantillaCells.set(rOrA1.toUpperCase(), v);
          return this;
        },
        setValues(vals) {
          if (typeof rOrA1 === 'string' && String(rOrA1).toUpperCase() === 'K5:K7') {
            plantillaCells.set('K5', vals[0][0]);
            plantillaCells.set('K6', vals[1][0]);
            plantillaCells.set('K7', vals[2][0]);
          }
          return this;
        },
        clearContent() { return this; },
        setNumberFormat() { return this; }
      };
    }
  };

  const ledgerHeaders = Array.from({ length: 25 }, (_, idx) => (idx === 24 ? 'ORIGEN_CREACION' : `COL_${idx + 1}`));
  const fakeQuotesLedger = {
    getName: () => 'COTIZACIONES_EN_VIVO',
    getLastRow: () => appendedQuotes.length + 1,
    getLastColumn: () => 25,
    getMaxColumns: () => 25,
    insertColumnsAfter() {},
    setFrozenRows() {},
    getRange: () => ({
      getValues: () => [ledgerHeaders],
      getDisplayValues: () => [ledgerHeaders],
      getDisplayValue: () => 'ORIGEN_CREACION',
      setValue() { return this; },
      setValues() { return this; },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setFontColor() { return this; },
      setNumberFormat() { return this; }
    }),
    appendRow(row) { appendedQuotes.push(row); }
  };

  const adminRows = [
    ['NO', 'SUCURSAL', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'ID ERP', 'DESCUENTO', 'CUMBRES'],
    ['1', 'CUMBRES', 'Asesor Veinticinco', 'ASESOR', 'asesor25@creatamuebles.com', '', 'ClaveSegura9', '101', '24%', 'SI']
  ];
  const fakeAdminSheet = {
    getName: () => 'CUENTAS ADMINISTRATIVAS',
    getLastRow: () => adminRows.length,
    getLastColumn: () => adminRows[0].length,
    getMaxColumns: () => 30,
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => adminRows.slice(r - 1, r - 1 + nr).map((row) => row.slice(c - 1, c - 1 + nc)),
      getDisplayValues: () => adminRows.slice(r - 1, r - 1 + nr).map((row) => row.slice(c - 1, c - 1 + nc).map(String)),
      setValue() { return this; },
      setValues() { return this; }
    })
  };

  const fakeSs = {
    getSheetByName(name) {
      if (name === 'plantilla') return fakePlantilla;
      if (name === 'COTIZACIONES_EN_VIVO') return fakeQuotesLedger;
      if (name === 'CUENTAS ADMINISTRATIVAS') return fakeAdminSheet;
      return null;
    },
    getSheets: () => [fakePlantilla, fakeQuotesLedger, fakeAdminSheet],
    insertSheet: () => fakeQuotesLedger
  };

  const jwtPayload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const mockJwt = `eyJhbGciOiJIUzI1NiJ9.${jwtPayload}.sig`;
  const scriptProps = new Map([
    ['INV_AUTH_SECRET', 'test-secret-unlimited-quotes-123456'],
    ['ERP_SESSION_CACHE_JSON', JSON.stringify({ token: mockJwt, cookies: { ASPXAUTH: '1' } })]
  ]);

  const sandbox = {
    console,
    Logger: { log() {} },
    SpreadsheetApp: {
      openById: () => fakeSs,
      getActiveSpreadsheet: () => fakeSs,
      flush() {}
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => scriptProps.get(k) || null,
        setProperty: (k, v) => scriptProps.set(k, String(v))
      })
    },
    CacheService: {
      getScriptCache: () => ({ get: () => null, put() {}, remove() {} })
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} })
    },
    Utilities: {
      computeHmacSha256Signature: (val, key) => Array.from(crypto.createHmac('sha256', key).update(val).digest()),
      computeDigest: (_alg, val) => Array.from(crypto.createHash('sha256').update(String(val)).digest()),
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      base64EncodeWebSafe: (bytes) => Buffer.from(Uint8Array.from(bytes)).toString('base64url'),
      base64DecodeWebSafe: (str) => Array.from(Buffer.from(str, 'base64url')),
      base64Encode: (bytes) => Buffer.from(Array.isArray(bytes) ? Uint8Array.from(bytes) : String(bytes)).toString('base64'),
      base64Decode: (str) => Array.from(Buffer.from(str, 'base64')),
      newBlob: (data, contentType, name) => ({
        getBytes: () => Array.from(Buffer.isBuffer(data) ? data : Buffer.from(String(data))),
        getContentType: () => contentType,
        getName: () => name
      }),
      formatDate: () => '2026-12-01 14:30:00',
      sleep() {}
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({ setMimeType() { return this; }, getContent: () => txt })
    },
    DriveApp: {
      getFolderById: () => ({ getFilesByName: () => ({ hasNext: () => false }) })
    },
    UrlFetchApp: {
      fetch(_url, opts) {
        const payloadBytes = opts && opts.payload ? Buffer.from(Uint8Array.from(opts.payload)).toString('utf8') : '';
        if (payloadBytes.includes('<InsertarLead ')) {
          return { getResponseCode: () => 200, getContentText: () => '<InsertarLeadResponse><InsertarLeadResult>4455</InsertarLeadResult></InsertarLeadResponse>' };
        }
        if (payloadBytes.includes('<ObtenerProductos ')) {
          const skuMatch = payloadBytes.match(/<Filtro>([^<]+)<\/Filtro>/);
          const sku = skuMatch ? skuMatch[1] : 'SOFA-MOD-21';
          const num = parseInt(sku.slice(-2), 10) || 21;
          return {
            getResponseCode: () => 200,
            getContentText: () => `<ObtenerProductosResponse><Producto><IdProducto>${5000 + num}</IdProducto><Clave>${sku}</Clave><Nombre>SOFÁ WCF ${num}</Nombre><Precio>5000</Precio></Producto></ObtenerProductosResponse>`
          };
        }
        if (payloadBytes.includes('<InsertarCotizacion ')) {
          capturedSoapEnvelope = payloadBytes;
          return { getResponseCode: () => 200, getContentText: () => '<InsertarCotizacionResponse><InsertarCotizacionResult>99887</InsertarCotizacionResult></InsertarCotizacionResponse>' };
        }
        if (payloadBytes.includes('<ObtenerCotizacionesTodas ')) {
          return { getResponseCode: () => 200, getContentText: () => '<Cotizacion><IdVenta>99887</IdVenta><Folio>CUM-9988</Folio></Cotizacion>' };
        }
        return { getResponseCode: () => 200, getContentText: () => '<ok/>' };
      }
    }
  };

  const ctx = vm.createContext(sandbox);
  vm.runInContext(GAS_MAIN, ctx, { filename: 'AppsScript_Creata_Drive_Sheets.gs' });
  // Ensure openAuthSpreadsheet_ also uses our in-memory sheet
  ctx.openAuthSpreadsheet_ = () => fakeSs;
  ctx.getErpRuntimeConfig_ = () => ({
    wcfUrl: 'https://sistema.smuebleria.com/Service.svc',
    masterUserId: 101,
    email: 'sistema@creatamuebles.com',
    pass: 'mock-pass'
  });
  ctx.getValidErpSession_ = () => ({ token: mockJwt, cookieHeader: 'ASPXAUTH=1' });
  ctx.readErpAdvisorsFromPlantilla_ = () => ({
    advisors: [{ id: '101', name: 'Asesor Veinticinco', store: 'CUMBRES', label: 'Asesor Veinticinco | CUMBRES [ID: 101]' }],
    stores: ['CUMBRES [ID: 1]']
  });
  ctx.resolveAuthenticatedAdvisor_ = () => ({
    ok: true,
    advisor: {
      correo: 'asesor25@creatamuebles.com',
      nombre: 'Asesor Veinticinco',
      puesto: 'ASESOR',
      isAdmin: false,
      isGuest: false,
      sheetTab: 'CUMBRES',
      erpStore: 'CUMBRES [ID: 1]',
      erpAdvisorId: '101',
      erpAdvisorLabel: 'Asesor Veinticinco | CUMBRES [ID: 101]',
      descuentoMaxPct: 24,
      quoteType: 'SUCURSAL',
      serieLabel: 'SERIE CUMBRES'
    },
    allUsers: []
  });
  ctx.readAllowedGeneratedQuotesForUser_ = () => ({ quotes: [], roleScope: 'ADVISOR', activeStore: 'CUMBRES [ID: 1]', allowedAdvisorEmails: ['asesor25@creatamuebles.com'] });
  ctx.registrarCotizacionAppEnSeguimiento_ = () => true;
  ctx.registrarEventoHistorial_ = () => true;

  const token = ctx.issueInvAuthToken_('asesor25@creatamuebles.com', 'CUMBRES', false);
  const items25 = Array.from({ length: 25 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { sku: `SOFA-MOD-${n}`, qty: 1, discountPct: 20, unitList: 5000 };
  });

  const res = ctx.handleInvSubmitQuote_({
    authToken: token,
    advisorEmail: 'asesor25@creatamuebles.com',
    sheetTab: 'CUMBRES',
    erpStore: 'CUMBRES [ID: 1]',
    clientName: 'ARQUITECTO 25 PARTIDAS',
    clientPhone: '9987654321',
    sendToErp: true,
    items: items25
  });

  assert.equal(res.ok, true, `Expected 25-item quote to succeed, got: ${JSON.stringify(res)}`);
  assert.equal(res.sentLiveToErp, true);
  assert.equal(res.folio, 'CUM-9988');
  assert.equal(res.items.length, 25, 'Response must contain all 25 ERP partidas');
  const soapItemMatches = capturedSoapEnvelope.match(/<b:ProductosVentas>/g) || [];
  assert.equal(soapItemMatches.length, 25, 'WCF InsertarCotizacion SOAP payload must include all 25 ProductosVentas');
  assert.equal(appendedQuotes.length, 1);
  assert.equal(appendedQuotes[0][16], 25, 'COTIZACIONES_EN_VIVO must record 25 partidas');

  // Verify [BLOQUEADO-5]: plantilla!K8 untouched and zero row reads/writes >=30 in columns B..M
  assert.equal(plantillaCells.get('K8'), '=NATIVE_FORMULA_DO_NOT_TOUCH()', 'plantilla!K8 formula must NEVER be modified');
  const illegalItemRowTouch = rangeCalls.find((rc) => typeof rc.arg1 === 'number' && rc.r === 15 && rc.nr > 15);
  assert.equal(illegalItemRowTouch, undefined, 'plantilla item range starting at row 15 must NEVER exceed 15 visual rows');
});

test('5) Photo uploads: detail upload button enabled for authorized users, expired token returns authRequired (while guest stays forbidden), and targetCategoryFolderId works in both GAS bundles', async () => {
  // 5A. Frontend detail modal shows #detManagerPhotoWrap for authorized advisor, hides for Solo Ver guest
  const prod = { s: 'MESA-ROBLE-01', n: 'MESA ROBLE', tp: 'MESAS', pr: '$12,000.00', st: [0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0] };
  const envAuth = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      authToken: 'tok-ok'
    },
    products: [prod]
  });
  envAuth.win.openProductDetail('MESA-ROBLE-01');
  assert.equal(envAuth.byId.get('detManagerPhotoWrap').classList.contains('hidden'), false, '#detManagerPhotoWrap must be visible for authorized users in Cotización');

  const envGuest = await bootCotizacionFrontend({
    advisorSession: {
      correo: 'invitado@cliente.com',
      nombre: 'Invitado',
      puesto: 'INVITADO (SOLO VER)',
      isGuest: true,
      readOnly: true,
      sheetTab: 'INVITADOS',
      authToken: 'tok-guest'
    },
    products: [prod]
  });
  envGuest.win.openProductDetail('MESA-ROBLE-01');
  assert.equal(envGuest.byId.get('detManagerPhotoWrap').classList.contains('hidden'), true, '#detManagerPhotoWrap must remain hidden for Solo Ver guests');

  // 5B. Backend parity check across AppsScript_Creata_Drive_Sheets.gs and AppsScript_Parche_Fotos_V2.gs
  for (const [bundleName, bundleCode] of [
    ['AppsScript_Creata_Drive_Sheets.gs', GAS_MAIN],
    ['AppsScript_Parche_Fotos_V2.gs', GAS_PARCHE_FOTOS]
  ]) {
    const copiedToFolders = [];
    const scriptProps = new Map([['INV_AUTH_SECRET', 'photo-test-secret-99887766']]);
    const sandbox = {
      console,
      Logger: { log() {} },
      SpreadsheetApp: { openById: () => ({}), getActiveSpreadsheet: () => ({}), flush() {} },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (k) => scriptProps.get(k) || null,
          setProperty: (k, v) => scriptProps.set(k, String(v))
        })
      },
      CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
      LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
      Utilities: {
        computeHmacSha256Signature: (val, key) => Array.from(crypto.createHmac('sha256', key).update(val).digest()),
        base64EncodeWebSafe: (bytes) => Buffer.from(Uint8Array.from(bytes)).toString('base64url'),
        base64DecodeWebSafe: (str) => Array.from(Buffer.from(str, 'base64url')),
        base64Decode: (str) => Array.from(Buffer.from(str, 'base64')),
        newBlob: (bytes, mime, name) => ({
          bytes,
          mime,
          name,
          getBytes: () => (Array.isArray(bytes) ? bytes : Array.from(Buffer.from(String(bytes)))),
          getDataAsString: () => (Array.isArray(bytes) ? Buffer.from(Uint8Array.from(bytes)).toString('utf8') : String(bytes))
        }),
        formatDate: () => '01/12/2026 14:35'
      },
      ContentService: {
        MimeType: { JSON: 'application/json' },
        createTextOutput: (txt) => ({ setMimeType() { return this; }, getContent: () => txt })
      },
      DriveApp: {
        getFolderById: (fid) => ({
          getId: () => fid,
          setSharing() {},
          createFile: (blob) => ({
            getId: () => 'drvFile_123',
            getName: () => blob.name,
            setDescription() {},
            setSharing() {},
            makeCopy: (copyName, destFolder) => {
              copiedToFolders.push({ copyName, folderId: destFolder.getId() });
              return { getId: () => 'drvCopy_456', setSharing() {} };
            }
          })
        })
      },
      Sharing: { ANYONE_WITH_LINK: 'ANYONE', VIEW: 'VIEW' }
    };
    sandbox.DriveApp.Access = { ANYONE_WITH_LINK: 'ANYONE' };
    sandbox.DriveApp.Permission = { VIEW: 'VIEW' };

    const ctx = vm.createContext(sandbox);
    if (bundleName === 'AppsScript_Parche_Fotos_V2.gs') {
      vm.runInContext(GAS_MAIN, ctx, { filename: 'AppsScript_Creata_Drive_Sheets.gs' });
    }
    vm.runInContext(bundleCode, ctx, { filename: bundleName });

    // Missing/expired token -> authRequired: true
    const expiredRes = JSON.parse(ctx.doPost({
      parameter: {},
      postData: { contents: JSON.stringify({ action: 'inv_upload_product_photo', authToken: 'expired.bad.token', sku: 'MESA-01' }) }
    }).getContent());
    assert.equal(expiredRes.ok, false, `${bundleName}: expired token must fail`);
    assert.equal(expiredRes.authRequired, true, `${bundleName}: expired token must signal authRequired: true`);

    // Valid guest token -> forbidden: true (NOT authRequired)
    const guestTok = ctx.issueInvAuthToken_('invitado@cliente.com', 'INVITADOS', true);
    ctx.authorizePrivateTokenOrPin_ = () => ({ ok: false, forbidden: true });
    const guestRes = JSON.parse(ctx.doPost({
      parameter: {},
      postData: { contents: JSON.stringify({ action: 'inv_upload_product_photo', authToken: guestTok, sku: 'MESA-01' }) }
    }).getContent());
    assert.equal(guestRes.forbidden, true, `${bundleName}: guest token must return forbidden: true`);
    assert.equal(guestRes.authRequired, undefined, `${bundleName}: guest token must not return authRequired`);

    // Direct handleInvUploadProductPhoto_ with multiline base64 + explicit targetCategoryFolderId
    ctx.getSpreadsheet_ = () => ({});
    ctx.readErpAdvisorsFromPlantilla_ = () => ({ advisors: [] });
    ctx.resolveAuthenticatedAdvisor_ = () => ({
      ok: true,
      advisor: { correo: 'asesor@creatamuebles.com', nombre: 'Asesor', puesto: 'ASESOR', erpStore: 'CUMBRES', sheetTab: 'CUMBRES' }
    });
    ctx.registrarEventoHistorial_ = () => true;

    const targetFolderMeta = vm.runInContext('CATEGORIAS_DEST_FOLDERS_[0]', ctx);
    const uploadRes = ctx.handleInvUploadProductPhoto_({
      sku: 'MESA-ROBLE-01',
      productName: 'MESA ROBLE',
      targetCategoryFolderId: targetFolderMeta.id,
      dataUrl: 'data:image/jpeg;base64, /9j/4AAQSkZJRgABAQ\nAAAQABAAD/2w== '
    });
    assert.equal(uploadRes.ok, true, `${bundleName}: multiline base64 photo upload must succeed`);
    assert.equal(uploadRes.categoryFolderId, targetFolderMeta.id, `${bundleName}: must copy into requested targetCategoryFolderId`);
    assert.equal(copiedToFolders.length, 1);
    assert.equal(copiedToFolders[0].folderId, targetFolderMeta.id);
  }
});

test('6) Quote Creation -> PDF Verification & WhatsApp Handoff: waits for PDF if still generating, attaches PDF file or share link, and opens WhatsApp even on NotAllowedError or inside panel.html iframe', async () => {
  const samplePdfB64 = Buffer.from('%PDF-1.4 official S Muebleria quote document').toString('base64');
  const makeJsonResp = (obj) => ({
    ok: true,
    json: async () => obj,
    text: async () => JSON.stringify(obj)
  });

  // 6A. Mobile where navigator.share rejects with NotAllowedError after async PDF verification -> MUST STILL open WhatsApp with PDF link attached!
  let pdfFetchCount = 0;
  const envMobileFallback = await bootCotizacionFrontend({
    innerWidth: 390,
    maxTouchPoints: 5,
    inIframe: true, // simulate running inside panel.html Suite iframe!
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor Playa',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '101',
      authToken: 'tok-wa'
    },
    products: [{ s: 'SILLA-01', n: 'SILLA NÓRDICA', tp: 'SILLAS', pr: '$3,500.00', st: [0, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0] }],
    navigatorShareImpl: async () => {
      const err = new Error('User activation expired');
      err.name = 'NotAllowedError';
      throw err;
    },
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        return makeJsonResp({
          ok: true,
          sentLiveToErp: true,
          folio: 'PL-5500',
          quoteId: '88001',
          erpUserId: '101',
          lastSync: '01/12/2026 14:40'
        });
      }
      if (body.action === 'inv_download_erp_quote_pdf') {
        pdfFetchCount++;
        assert.equal(body.createShareLink, true, 'PDF fetch on quote creation/send must request createShareLink: true');
        await new Promise((r) => setTimeout(r, 10));
        return makeJsonResp({
          ok: true,
          pdfBase64: samplePdfB64,
          pdfDriveUrl: 'https://drive.google.com/file/d/pdfDrive5500/view?usp=sharing',
          pdfDownloadUrl: 'https://drive.google.com/uc?export=download&id=pdfDrive5500'
        });
      }
      return makeJsonResp({ ok: true });
    }
  });

  envMobileFallback.win.addToCart('SILLA-01', 2);
  envMobileFallback.byId.get('quoteClientNameInput').value = 'MARIANA GÓMEZ';
  // Leave client phone blank initially to verify inline #quoteAcceptedPhoneInput flow (zero window.prompt!)
  await envMobileFallback.win.submitQuoteToSystem(true);

  assert.equal(envMobileFallback.byId.get('quoteAcceptedModal').classList.contains('open'), true);

  // Tapping Enviar without phone focuses inline #quoteAcceptedPhoneInput without calling window.prompt
  const missingPhoneRes = await envMobileFallback.win.sendAcceptedQuoteToClientWhatsApp();
  assert.equal(missingPhoneRes, false);
  assert.equal(envMobileFallback.byId.get('quoteAcceptedPhoneInput')._focused, true);

  //Advisor types 10 digits into inline input and taps Enviar
  envMobileFallback.byId.get('quoteAcceptedPhoneInput').value = '998 445 6677';
  envMobileFallback.win.syncAcceptedQuotePhoneInput('998 445 6677');
  const sentOk = await envMobileFallback.win.sendAcceptedQuoteToClientWhatsApp();
  assert.equal(sentOk, true);
  assert.ok(pdfFetchCount >= 1, 'Must verify/fetch official PDF before opening WhatsApp');
  assert.equal(envMobileFallback.openedUrls.length, 1, 'Must open WhatsApp in _blank tab even when navigator.share throws NotAllowedError inside iframe');
  assert.match(envMobileFallback.openedUrls[0].url, /^https:\/\/wa\.me\/529984456677\?text=/, 'WhatsApp URL must target +52 client number with message');
  assert.ok(
    decodeURIComponent(envMobileFallback.openedUrls[0].url).includes('https://drive.google.com/file/d/pdfDrive5500/view?usp=sharing'),
    'WhatsApp message must attach the official Drive PDF link'
  );

  // 6B. Mobile where PDF is ready and navigator.share succeeds -> attaches physical File([pdfBlob], ..., { type: 'application/pdf' })
  let sharedPayload = null;
  const envMobileNative = await bootCotizacionFrontend({
    innerWidth: 390,
    maxTouchPoints: 5,
    advisorSession: {
      correo: 'asesor@creatamuebles.com',
      nombre: 'Asesor Playa',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '101',
      authToken: 'tok-wa2'
    },
    products: [{ s: 'SILLA-01', n: 'SILLA NÓRDICA', tp: 'SILLAS', pr: '$3,500.00', st: [0, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0] }],
    navigatorShareImpl: async (data) => { sharedPayload = data; },
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        return makeJsonResp({
          ok: true,
          sentLiveToErp: true,
          folio: 'PL-5501',
          quoteId: '88002',
          erpUserId: '101',
          lastSync: '01/12/2026 14:41'
        });
      }
      if (body.action === 'inv_download_erp_quote_pdf') {
        return makeJsonResp({
          ok: true,
          pdfBase64: samplePdfB64,
          pdfDriveUrl: 'https://drive.google.com/file/d/pdfDrive5501/view?usp=sharing'
        });
      }
      return makeJsonResp({ ok: true });
    }
  });

  envMobileNative.win.addToCart('SILLA-01', 1);
  envMobileNative.byId.get('quoteClientNameInput').value = 'CARLOS RUIZ';
  envMobileNative.byId.get('quoteClientPhoneInput').value = '9981112233';
  await envMobileNative.win.submitQuoteToSystem(true);
  // Wait microtask for background PDF preload to finish
  await new Promise((r) => setTimeout(r, 20));
  const nativeRes = await envMobileNative.win.sendAcceptedQuoteToClientWhatsApp();
  assert.equal(nativeRes, true);
  assert.ok(sharedPayload && Array.isArray(sharedPayload.files) && sharedPayload.files.length === 1, 'Mobile Web Share must attach physical PDF File');
  assert.equal(sharedPayload.files[0].type, 'application/pdf');
  assert.equal(envMobileNative.openedUrls.length, 0, 'When native OS share sheet succeeds, do not double-navigate away');
});
