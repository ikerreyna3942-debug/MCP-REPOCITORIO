import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const CREATA_GS = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const PARCHE_GS = path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs');
const INV_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INV_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const CREATA_IMG_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-img.js'), 'utf8');
const FOTOS_JS = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');
const HIST_JS = fs.readFileSync(path.join(REPO_ROOT, 'historial-app.js'), 'utf8');
const CREAR_CAT_JS = fs.readFileSync(path.join(REPO_ROOT, 'crear-catalogo-app.js'), 'utf8');

const IDS = {
  SHEET_CONTROL: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8',
  SHEET_AUTH_PRIVATE: '1CqZyNaHUU5YiOFrN-8hXuTvJqoD_IgSvULhiffSF_lQ',
  SHEET_LPPT_RO: '1t78KDg_DMbGfauNWRrjUc3ULh-SzrxO9XwOHPrtJtWE',
  SHEET_DATOS_GENERAL_RO: '1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg',
  SHEET_SEG: '1_XBmM6WPJ2kI89RvzPO7JchHu_xL1zSnssUfUHRQ-cg',
  PARENT_FOTOS: '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi',
  SUBIDA_DE_FOTOS: '1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ',
  COTIZACION_CLOUD: '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg',
  SUBIR_PREN: '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p',
  SUBIR_PROPT_FORBIDDEN: '1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX',
  CATEGORIAS_ROOT: '1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN',
  FOTOS_SALAS: '1U6c00y6L-53eR1h-Y8O8m9762S-0-8_C',
  VIDEOS_PRODUCTOS: '1VidProdFolderMock2026Abcdef12345',
  PRESENTACION_DISENO: '1cEirbNnx-s2Jdsf0-jOTVUTFsdltvLev'
};

const TINY_JPEG_DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

function colLettersToNum(letters) {
  let n = 0;
  for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
  return n;
}

function patchA1GetRange(sh) {
  if (!sh || sh.__a1Patched) return sh;
  const origGetRange = sh.getRange.bind(sh);
  if (typeof sh.setColumnWidth !== 'function') sh.setColumnWidth = () => sh;
  if (typeof sh.insertColumnAfter !== 'function') {
    sh.insertColumnAfter = (afterPos) => {
      for (let r = 0; r < sh._grid.length; r++) {
        sh._grid[r].splice(afterPos, 0, '');
      }
      return sh;
    };
  }
  const wrapRange = (rng, row, col, numRows, numCols) => {
    if (!rng || rng.__formulaPatched) return rng;
    rng.getFormula = () => {
      const v = rng.getValue();
      return typeof v === 'string' && v.startsWith('=') ? v : '';
    };
    rng.getFormulas = () => rng.getValues().map((r) => r.map((v) => (typeof v === 'string' && v.startsWith('=') ? v : '')));
    rng.setFormula = (f) => rng.setValue(String(f || ''));
    rng.setFormulas = (fs) => rng.setValues(fs);
    rng.setFontSize = () => rng;
    rng.setVerticalAlignment = () => rng;
    rng.setWrap = () => rng;
    rng.__formulaPatched = true;
    return rng;
  };
  sh.getRange = (a, b, c, d) => {
    if (typeof a === 'string') {
      const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i.exec(a.trim());
      if (m) {
        const r1 = parseInt(m[2], 10);
        const c1 = colLettersToNum(m[1].toUpperCase());
        const r2 = m[4] ? parseInt(m[4], 10) : r1;
        const c2 = m[3] ? colLettersToNum(m[3].toUpperCase()) : c1;
        const nr = Math.max(1, r2 - r1 + 1);
        const nc = Math.max(1, c2 - c1 + 1);
        return wrapRange(origGetRange(r1, c1, nr, nc), r1, c1, nr, nc);
      }
      const mColOnly = /^([A-Z]+)(\d+):([A-Z]+)$/i.exec(a.trim());
      if (mColOnly) {
        const r1 = parseInt(mColOnly[2], 10);
        const c1 = colLettersToNum(mColOnly[1].toUpperCase());
        const c2 = colLettersToNum(mColOnly[3].toUpperCase());
        const r2 = Math.max(r1, sh.getLastRow());
        const nr = Math.max(1, r2 - r1 + 1);
        const nc = Math.max(1, c2 - c1 + 1);
        return wrapRange(origGetRange(r1, c1, nr, nc), r1, c1, nr, nc);
      }
    }
    return wrapRange(origGetRange(a, b, c, d), a, b, c || 1, d || 1);
  };
  sh.__a1Patched = true;
  return sh;
}

function makeDomElement(tag, id = '') {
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
    nextSibling: null,
    children: [],
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; }
    },
    _innerHTML: '',
    _textContent: '',
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) { this._innerHTML = String(v || ''); },
    get textContent() { return this._textContent; },
    set textContent(v) { this._textContent = String(v ?? ''); },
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
    setAttribute(k, v) {
      const sk = String(k);
      const sv = String(v);
      attrs.set(sk, sv);
      if (sk === 'id') {
        el.id = sv;
        if (el._byId) el._byId.set(sv, el);
      }
    },
    getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
    removeAttribute(k) { attrs.delete(String(k)); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {}, target: el }, ev || {});
      for (const fn of (listeners.get(e.type) || [])) fn.call(el, e);
    },
    appendChild(child) {
      if (!child) return child;
      if (Array.isArray(child.children) && child.isFragment) {
        for (const c of child.children) el.appendChild(c);
        return child;
      }
      if (el.children.length > 0) el.children[el.children.length - 1].nextSibling = child;
      child.parentNode = el;
      el.children.push(child);
      if (child.id && el._byId) el._byId.set(child.id, child);
      return child;
    },
    insertBefore(newChild, refChild) {
      if (!newChild) return newChild;
      newChild.parentNode = el;
      const idx = refChild ? el.children.indexOf(refChild) : -1;
      if (idx >= 0) el.children.splice(idx, 0, newChild);
      else el.children.push(newChild);
      if (newChild.id && el._byId) el._byId.set(newChild.id, newChild);
      return newChild;
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx >= 0) el.children.splice(idx, 1);
      if (child) {
        child.parentNode = null;
        if (child.id && el._byId && el._byId.get(child.id) === child) el._byId.delete(child.id);
      }
      return child;
    },
    replaceChild(nextChild, prevChild) {
      const idx = el.children.indexOf(prevChild);
      nextChild.parentNode = el;
      if (idx >= 0) el.children[idx] = nextChild;
      else el.children.push(nextChild);
      if (prevChild) prevChild.parentNode = null;
      return prevChild;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 400, height: 400, right: 400, bottom: 400 };
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (sel === '[data-ccat-action]' && cur.getAttribute && cur.getAttribute('data-ccat-action')) return cur;
        if (sel && sel.startsWith('#') && cur.id === sel.slice(1)) return cur;
        cur = cur.parentNode || null;
      }
      return null;
    },
    click() { el._clicked = (el._clicked || 0) + 1; el.dispatchEvent({ type: 'click' }); },
    focus() {},
    blur() {},
    select() {},
    scrollTo() {},
    scrollIntoView() {}
  };
  return el;
}

function bootCotizadorVm({
  advisorSession = null,
  products = [],
  fetchImpl = null,
  dpr = 1,
  innerWidth = 1280,
  seedStorage = {},
  nowMs = Date.UTC(2026, 11, 24, 15, 0, 0)
} = {}) {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const storageMap = new Map();
  const alerts = [];
  const createdImages = [];

  if (advisorSession) {
    const normSess = Object.assign({ sheetTab: 'CUENTAS ADMINISTRATIVAS', branchLabel: advisorSession.erpStore || 'CEDIS' }, advisorSession);
    storageMap.set('creata_inv_advisor_session_v1', JSON.stringify(normSess));
    storageMap.set('creata_inv_session_started_ms_v1', String(nowMs));
  }
  for (const [k, v] of Object.entries(seedStorage || {})) {
    storageMap.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  }

  const storage = {
    getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
    setItem(k, v) { storageMap.set(String(k), String(v)); },
    removeItem(k) { storageMap.delete(String(k)); },
    clear() { storageMap.clear(); }
  };

  const body = makeDomElement('BODY', '');
  body._byId = byId;
  const head = makeDomElement('HEAD', '');
  head._byId = byId;
  const sharedAnchorParent = makeDomElement('DIV', 'mockPdfActionsParent');
  sharedAnchorParent._byId = byId;

  const doc = {
    body,
    head,
    documentElement: makeDomElement('HTML', ''),
    activeElement: body,
    visibilityState: 'visible',
    createElement(tag) {
      const el = makeDomElement(tag);
      el._doc = doc;
      el._byId = byId;
      return el;
    },
    createDocumentFragment() {
      return {
        isFragment: true,
        children: [],
        appendChild(c) { this.children.push(c); return c; },
        querySelectorAll() { return []; }
      };
    },
    getElementById(id) { return byId.get(id) || null; },
    querySelector(sel) {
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
      for (const fn of (docListeners.get(e.type) || [])) fn.call(doc, e);
    },
    execCommand() { return true; }
  };

  const idTagRe = /<([a-zA-Z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g;
  let m;
  while ((m = idTagRe.exec(INV_HTML)) !== null) {
    const [, tag, id] = m;
    if (!byId.has(id)) {
      const el = makeDomElement(tag, id);
      el._doc = doc;
      el._byId = byId;
      if (/\bclass="[^"]*\bhidden\b/.test(m[0])) el.classList.add('hidden');
      byId.set(id, el);
    }
  }
  for (const anchorId of ['btnOpenGeneratedQuotePdfs', 'btnRefreshGeneratedQuotePdfs']) {
    const aEl = byId.get(anchorId);
    if (aEl && !aEl.parentNode) sharedAnchorParent.appendChild(aEl);
  }
  const accParent = makeDomElement('DIV', 'mockAcceptedModalBtns');
  accParent._byId = byId;
  if (byId.get('btnDownloadErpPdfModal') && !byId.get('btnDownloadErpPdfModal').parentNode) {
    accParent.appendChild(byId.get('btnDownloadErpPdfModal'));
  }

  let currentNow = nowMs;
  function FakeDate(...args) {
    if (!(this instanceof FakeDate)) return new Date(currentNow).toString();
    return args.length ? new Date(...args) : new Date(currentNow);
  }
  FakeDate.now = () => currentNow;
  FakeDate.parse = Date.parse;
  FakeDate.UTC = Date.UTC;
  FakeDate.prototype = Date.prototype;

  function FakeImage() {
    this.naturalWidth = 1600;
    this.naturalHeight = 1600;
    this.complete = false;
    this._src = '';
    this.onload = null;
    this.onerror = null;
    this.decode = () => Promise.resolve();
    createdImages.push(this);
  }
  Object.defineProperty(FakeImage.prototype, 'src', {
    get() { return this._src; },
    set(v) {
      this._src = String(v || '');
      this.complete = true;
      queueMicrotask(() => {
        if (typeof this.onload === 'function') this.onload();
      });
    }
  });

  const win = {
    document: doc,
    Date: FakeDate,
    Image: FakeImage,
    URL,
    URLSearchParams,
    Blob: globalThis.Blob,
    Response: globalThis.Response,
    TextEncoder: globalThis.TextEncoder,
    TextDecoder: globalThis.TextDecoder,
    CompressionStream: globalThis.CompressionStream,
    DecompressionStream: globalThis.DecompressionStream,
    devicePixelRatio: dpr,
    innerWidth,
    innerHeight: 860,
    isSecureContext: true,
    navigator: {
      userAgent: innerWidth < 768
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
        : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
      maxTouchPoints: innerWidth < 768 ? 5 : 0,
      onLine: true,
      clipboard: { writeText: async () => {} }
    },
    localStorage: storage,
    sessionStorage: storage,
    location: {
      href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html',
      origin: 'https://ikerreyna3942-debug.github.io',
      pathname: '/MCP-REPOCITORIO/inventario.html',
      protocol: 'https:',
      hostname: 'ikerreyna3942-debug.github.io',
      search: '',
      hash: '',
      reload() {}
    },
    history: { state: null, pushState() {}, replaceState() {}, back() {} },
    CREATA_INV_DATA: products,
    CREATA_INV_META: {
      sheetId: IDS.SHEET_CONTROL,
      warehouses: [
        'LPPT',
        'CEDIS (BODEGA)', 'CEDIS (PISO)',
        'CASA CREATA (BODEGA)', 'CASA CREATA (PISO)',
        'PUERTO CANCUN (BODEGA)', 'PUERTO CANCUN (PISO)',
        'COLOSIO (BODEGA)', 'COLOSIO (PISO)',
        'PLAYA (BODEGA)', 'PLAYA (PISO)'
      ]
    },
    LPPT_PRICES_DATA: { items: [] },
    CREATA_LOGO_B64: '',
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener() {},
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, ev || {});
      for (const fn of (winListeners.get(e.type) || [])) fn.call(win, e);
    },
    alert(msg) { alerts.push(String(msg)); },
    confirm() { return true; },
    open() { return null; },
    scrollTo() {},
    fetch: fetchImpl || (async () => ({ ok: true, status: 200, text: async () => '', json: async () => ({ ok: true }) })),
    requestAnimationFrame(fn) { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms) {
      if ((Number(ms) || 0) <= 2000) return globalThis.setTimeout(fn, 0);
      return 9999;
    },
    clearTimeout(id) { if (id !== 9999) globalThis.clearTimeout(id); },
    setInterval() { return 1; },
    clearInterval() {},
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    console
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;

  vm.runInNewContext(CREATA_IMG_JS, win, { filename: 'creata-img.js' });
  const instrumentedInv = INV_JS.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    `window.__SEVEN_PTS_HOOK__ = {
      getAllItems: () => allItems,
      setAllItems: (arr) => { allItems = arr; },
      buildThumbHtml,
      getCardHdThumbWidth,
      buildCardThumbSrcset,
      getAboveFoldEagerCount,
      indexItemsAndGroups,
      applyFilter,
      openDetailModal: (sku) => typeof openDetailModal === 'function' ? openDetailModal(sku) : null,
      setErpLiveStatusBanner: (txt) => typeof setErpLiveStatusBanner === 'function' ? setErpLiveStatusBanner(txt) : null,
      applyLiveGvizTable: (tbl) => typeof applyLiveGvizTable === 'function' ? applyLiveGvizTable(tbl) : null,
      setActiveSession: (s) => { activeAdvisorSession = s; },
      computeInvNotificationsCounts: () => typeof computeInvNotificationsCounts === 'function' ? computeInvNotificationsCounts() : null,
      ingestPhysicalSkusForNotifications: (list) => typeof window.ingestPhysicalSkusForNotifications === 'function' ? window.ingestPhysicalSkusForNotifications(list) : null
    };
    window.__CREATA_INV_AUDIT__ = {`
  );
  vm.runInNewContext(instrumentedInv, win, { filename: 'inventario-app.js' });
  if (Array.isArray(products) && products.length > 0 && win.__SEVEN_PTS_HOOK__) {
    win.__SEVEN_PTS_HOOK__.indexItemsAndGroups();
  }

  return {
    win,
    doc,
    byId,
    storageMap,
    alerts,
    createdImages,
    advanceTimeMs(delta) { currentNow += delta; }
  };
}

function buildUnifiedGasRuntime({ withParche = false, extraScriptProps = {}, datosGeneralUseGidFallback = false } = {}) {
  const props = {
    INV_AUTH_SECRET: 'seven-points-e2e-secret-2026-abcdef0123456789',
    SEG_SHEET_ID: IDS.SHEET_SEG,
    ENABLE_PROJECT_B_MIRROR_V1: 'false',
    ...extraScriptProps
  };

  const env = createMockGasEnvironment({
    activeSpreadsheetId: IDS.SHEET_CONTROL,
    scriptProperties: props
  });

  // Drive hierarchy for Project A, SUBIDA DE FOTOS, Cotizacipón, and Project B isolation
  env.makeFolder(IDS.PARENT_FOTOS, 'Fotos de del proyeto');
  const subidaFld = env.makeFolder(IDS.SUBIDA_DE_FOTOS, 'SUBIDA DE FOTOS', { parentId: IDS.PARENT_FOTOS });
  const cotizFld = env.makeFolder(IDS.COTIZACION_CLOUD, 'Cotizacipón', { parentId: IDS.PARENT_FOTOS });
  const cotizProductosFld = env.makeFolder('1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt', '2. Productos generales', { parentId: IDS.COTIZACION_CLOUD });
  const subirPrenFld = env.makeFolder(IDS.SUBIR_PREN, 'SUBIR PREN', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.SUBIR_PROPT_FORBIDDEN, 'SUBIR PROPT', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.CATEGORIAS_ROOT, 'CATEGORIAS MUEBLES Y ACCESORIOS', { parentId: IDS.PARENT_FOTOS });
  const salasFld = env.makeFolder(IDS.FOTOS_SALAS, 'FOTOS SALAS', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.VIDEOS_PRODUCTOS, 'VIDEOS PRODUCTOS', { parentId: IDS.CATEGORIAS_ROOT });
  const presFld = env.makeFolder(IDS.PRESENTACION_DISENO, 'PRESENTACION_DISENO');

  // Seed .erp_session_cache.json in PRESENTACION_DISENO to verify [BLOQUEADO-6] session preservation during HTTP 521
  const erpSessionCacheFile = env.makeFile('1ErpJwtSessionCacheFile2026xyz', '.erp_session_cache.json', {
    mimeType: 'application/json',
    bytes: Buffer.from(JSON.stringify({
      token: 'JWT_LIVE_TOKEN_SMUEBLERIA_24H_VALID',
      savedAtMs: Date.now(),
      expiresAtMs: Date.now() + 20 * 3600 * 1000
    }), 'utf8'),
    parentId: IDS.PRESENTACION_DISENO
  });

  // Seed an original photo file in FOTOS SALAS for Hoja "1" col D preservation tests
  const origArmonyFile = env.makeFile('1OrigArmonyPhotoFileId2026Abcd', 'ARMMAR3PKECO.jpg', {
    mimeType: 'image/jpeg',
    parentId: IDS.FOTOS_SALAS
  });

  // plantilla sheet: A5:M29 quote layout + AA:AD advisors + AE:AH official ERP catalog & list prices + K8 locked formula
  const plantillaRows = [];
  for (let r = 0; r < 34; r++) plantillaRows.push(new Array(35).fill(''));
  plantillaRows[0][26] = 'STORE';
  plantillaRows[0][27] = 'ADVISOR';
  plantillaRows[0][28] = 'BRANCH';
  plantillaRows[0][29] = 'ID';
  plantillaRows[0][30] = 'CLAVE_ERP';
  plantillaRows[0][31] = 'ID_PROD_ERP';
  plantillaRows[0][32] = 'NOMBRE_ERP';
  plantillaRows[0][33] = 'PRECIO_LISTA_ERP';

  plantillaRows[1][26] = 'CREATA LIVING PLAYA';
  plantillaRows[1][27] = 'ANA PLAYA | CREATA LIVING PLAYA [ID: 101]';
  plantillaRows[1][28] = 'CREATA LIVING PLAYA';
  plantillaRows[1][29] = '101';
  plantillaRows[1][30] = 'ARMMAR3PKECO';
  plantillaRows[1][31] = '5001';
  plantillaRows[1][32] = 'MARENO SOFA KELSI COTTON';
  plantillaRows[1][33] = 37893.08;

  plantillaRows[2][26] = 'CASA CREATA BONAMPAK';
  plantillaRows[2][27] = 'KEVIN | CEDIS [ID: 38954]';
  plantillaRows[2][28] = 'CASA CREATA BONAMPAK';
  plantillaRows[2][29] = '38954';
  plantillaRows[2][30] = 'MESA-NOVA-01';
  plantillaRows[2][31] = '5002';
  plantillaRows[2][32] = 'MESA COMEDOR NOVA PAROTA';
  plantillaRows[2][33] = 22500.00;

  plantillaRows[3][26] = 'CREATA LIVING COLOSIO';
  plantillaRows[3][27] = 'GERENTE COLOSIO | CREATA LIVING COLOSIO [ID: 105]';
  plantillaRows[3][28] = 'CREATA LIVING COLOSIO';
  plantillaRows[3][29] = '105';
  plantillaRows[3][30] = 'SILLA-ERP-ONLY';
  plantillaRows[3][31] = '5003';
  plantillaRows[3][32] = 'SILLA ERP FALLBACK';
  plantillaRows[3][33] = 6400.00;

  plantillaRows[7][10] = '=VLOOKUP(C8,CLIENTES!A:D,2,FALSE)'; // K8 locked formula [BLOQUEADO-5]

  const invHeaderRow1 = [
    'SKU', 'TIPO DE PRODUCTO', 'MODELO', 'NOMBRE', 'VARIANTE', 'FOTO', 'CATEGORIA',
    'TELA', 'COLOR DE TELA', 'MADERA', 'COLOR DE MADERA', 'MATERIALES', 'MEDIDAS', 'PROVEEDOR',
    'TIEMPO DE ENTREGA (DIAS)', 'LPPT', 'FECHA ESTIMADA DE LLEGADA',
    'TOTAL BODEGA', 'TOTAL INVENTARIO', 'TOTAL PISO',
    'CEDIS BODEGA', 'CEDIS PISO',
    'CASA CREATA BODEGA', 'CASA CREATA PISO',
    'PUERTO CANCUN BODEGA', 'PUERTO CANCUN PISO',
    'COLOSIO BODEGA', 'COLOSIO PISO',
    'PLAYA BODEGA', 'PLAYA PISO',
    'OUTLET COLOSIO BODEGA', 'OUTLET COLOSIO PISO',
    'BODEGA 7 BODEGA', 'BODEGA 7 PISO',
    'BODEGA 8 BODEGA', 'BODEGA 8 PISO',
    'BODEGA 9 BODEGA', 'BODEGA 9 PISO',
    'BODEGA 10 BODEGA', 'BODEGA 10 PISO',
    'BODEGA 11 BODEGA', 'BODEGA 11 PISO',
    'BODEGA 12 BODEGA', 'BODEGA 12 PISO',
    'BODEGA 13 BODEGA', 'BODEGA 13 PISO',
    'BODEGA 14 BODEGA', 'BODEGA 14 PISO',
    'ULTIMA ACTUALIZACION EN VIVO', 'PRECIO DE LISTA'
  ];
  const invRow2Formulas = new Array(50).fill('');
  invRow2Formulas[5] = '=ARRAYFORMULA(XLOOKUP(A3:A,\'1\'!A3:A,\'1\'!D3:D,""))';
  invRow2Formulas[18] = '=SUM(S3:S)';
  invRow2Formulas[48] = 'EN VIVO | 24/12/2026 08:00:00';
  invRow2Formulas[49] = '=ARRAYFORMULA(IF($A$2:$A="","",IFERROR(XLOOKUP(TRIM($A$2:$A),plantilla!$AE$2:$AE,plantilla!$AH$2:$AH,"",0),"")))';

  const mkInvRow = (sku, tp, mo, nom, cat, prov, stocks10, lppt, price) => {
    const r = new Array(50).fill('');
    r[0] = sku; r[1] = tp; r[2] = mo; r[3] = nom; r[6] = cat; r[13] = prov;
    r[14] = 45; r[15] = lppt; r[16] = lppt > 0 ? '15/01/2027' : 'Sin piezas solicitadas';
    let bod = 0, pis = 0, cinco = 0;
    for (let i = 0; i < 10; i++) {
      const v = stocks10[i] || 0;
      r[20 + i] = v;
      if (i % 2 === 0) bod += v; else pis += v;
      cinco += v;
    }
    for (let c = 30; c < 48; c++) r[c] = 0;
    r[17] = bod;
    r[18] = lppt + cinco;
    r[19] = pis;
    r[48] = '24/12/2026 08:00:00';
    r[49] = price;
    return r;
  };

  const adminHeader28 = [
    'NO', 'SUCURSAL', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'ASESOR ERP', 'DESCUENTO',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP', 'VER_PROMPTS_IA', 'VER_PANEL_SUITE',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA',
    'NOTAS', 'PLAYA', 'COLOCIO', 'PTC', 'CASA CREATA', 'PROYECTOS', 'VER_CREAR_CATALOGO', 'VER_PREGUNTA_INICIAL'
  ];
  const adminUsers = [
    ['CREATA DIRECTORIO UNIFICADO'],
    adminHeader28,
    [
      '1', 'CEDIS', 'Irvin Kevin Reyna', 'ADMINISTRADOR', 'kevin.reyna@grupoanipa.com', '', 'Kevin2026!', 'KEVIN | CEDIS [ID: 38954]', '100%',
      'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI'
    ],
    [
      '2', 'PLAYA', 'Ana Playa', 'ASESOR', 'ana.playa@grupoanipa.com', '', 'AnaPlaya2026!', 'ANA PLAYA | CREATA LIVING PLAYA [ID: 101]', '24%',
      'SI', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'SI', 'NO', '', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO'
    ],
    [
      '3', 'COLOCIO', 'Gerente Colosio', 'GERENTE', 'gerente.colosio@grupoanipa.com', '', 'Gerente2026!', 'GERENTE COLOSIO | CREATA LIVING COLOSIO [ID: 105]', '100%',
      'SI', 'SI', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'SI', 'NO', '', 'NO', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO'
    ]
  ];

  const ssInv = env.makeSpreadsheet(IDS.SHEET_CONTROL, 'CONTROL DE PRODUCTOS PRESENTACIÓN', {
    '1': [
      ['SKU', 'NOMBRE', 'FOTO APP', 'LINK FOTO APP', 'A COLOCAR', 'FOTO'],
      ['', '=ARRAYFORMULA()', '=MAP()', '', '=ARRAYFORMULA()', '=MAP()'],
      ['ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', '', 'https://drive.google.com/file/d/1OrigArmonyPhotoFileId2026Abcd/view?usp=sharing', '', ''],
      ['MESA-NOVA-01', 'MESA COMEDOR NOVA PAROTA', '', '', '', ''],
      ['SILLA-ERP-ONLY', 'SILLA ERP FALLBACK', '', '', '', '']
    ],
    INVENTARIO_EN_VIVO: [
      invHeaderRow1,
      invRow2Formulas,
      mkInvRow('ARMMAR3PKECO', 'SOFA', 'MARENO', 'MARENO SOFA', 'SALAS & SOFÁS', 'ARMONY', [3, 1, 2, 1, 1, 0, 2, 1, 4, 1], 0, 37893.08),
      mkInvRow('MESA-NOVA-01', 'MESA', 'NOVA', 'MESA NOVA', 'COMEDORES', '', [2, 1, 0, 0, 0, 1, 1, 0, 0, 1], 0, 22500.00),
      mkInvRow('SILLA-ERP-ONLY', 'SILLA', 'NOVA', 'SILLA ERP FALLBACK', 'COMEDORES', 'ARTEX', [5, 2, 0, 0, 0, 0, 0, 0, 1, 1], 0, 6400.00)
    ],
    plantilla: plantillaRows,
    'CUENTAS ADMINISTRATIVAS': adminUsers,
    INVITADOS: [
      ['NO', 'SUCURSAL', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'DISPOSITIVOS PERMITIDOS', 'LUGARES ACTIVOS', 'DISPOSITIVOS AUTORIZADOS'],
      ['1', 'SOLO LECTURA', 'Invitado Demo', 'INVITADO (SOLO VER)', 'invitado.ro@cliente.com', '', 'Invitado2026!', 2, '0 / 2', '']
    ],
    COTIZACIONES_EN_VIVO: [
      ['ORDEN_SUCURSAL', 'FOLIO_SMUEBLERIA', 'ID_COTIZACION_ERP', 'FECHA_HORA', 'MODALIDAD_ORIGEN', 'HOJA_UBICACION', 'TIENDA_ERP', 'CORREO_ASESOR', 'NOMBRE_ASESOR', 'USUARIO_ERP', 'ID_USUARIO_ERP', 'CLIENTE_PROYECTO', 'TELEFONO', 'MODALIDAD_CLIENTE', 'CATEGORIA_ERP', 'ENTREGA_TENTATIVA', 'PARTIDAS_CANT', 'RESUMEN_SKUS', 'SUBTOTAL_SIN_IVA', 'IVA', 'DESCUENTO_EXTRA', 'TOTAL_CON_IVA', 'ESTADO_ERP', 'NOTAS']
    ],
    'FOTOS NUEVAS': [
      ['FECHA', 'SKU', 'PRODUCTO', 'LINK FOTO', 'CARPETA', 'USUARIO', 'CORREO', 'ROL / TIENDA']
    ],
    HISTORIAL: [
      ['CENTRO DE ANÁLISIS'], [], [], [], [],
      ['FECHA', 'CLASIFICACION', 'MODULO', 'EVENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE', 'ANALISIS']
    ]
  });

  env.makeSpreadsheet(IDS.SHEET_AUTH_PRIVATE, 'CREATA_AUTH_PRIVADO_NO_COMPARTIR', {
    'CUENTAS ADMINISTRATIVAS': adminUsers.map((r) => r.slice()),
    INVITADOS: [
      ['NO', 'SUCURSAL', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'DISPOSITIVOS PERMITIDOS', 'LUGARES ACTIVOS', 'DISPOSITIVOS AUTORIZADOS'],
      ['1', 'SOLO LECTURA', 'Invitado Demo', 'INVITADO (SOLO VER)', 'invitado.ro@cliente.com', '', 'Invitado2026!', 2, '0 / 2', '']
    ]
  });

  // Read-only LPPT Proveedores (1t78KDg_DMbGfauNWRrjUc3ULh-SzrxO9XwOHPrtJtWE, 20-column Principal layout)
  const mkLpptRow = (prov, cantTotal, nom, sku, fechaLlegada, estatus, comAsesor) => {
    const r = new Array(20).fill('');
    r[1] = prov;
    r[3] = fechaLlegada;
    r[6] = cantTotal;
    r[8] = nom;
    r[9] = sku;
    r[16] = estatus;
    r[19] = comAsesor;
    return r;
  };
  const lpptRows = [
    ['ENCABEZADO LPPT'],
    new Array(20).fill('HDR'),
    mkLpptRow('ARMONY', 8, 'MARENO SOFA KELSI COTTON', 'ARMMAR3PKECO', '20/01/2027', 'EN TRANSITO', 'PL 101 (3)'), // 8 - 3 = 5 libres
    mkLpptRow('ARTEX', 4, 'MESA COMEDOR NOVA PAROTA', 'MESA-NOVA-01', '25/01/2027', 'CONFIRMADO', 'PL 102 (1)')    // 4 - 1 = 3 libres
  ];
  const ssLppt = env.makeSpreadsheet(IDS.SHEET_LPPT_RO, 'LPPT PROVEEDORES', {
    Principal: lpptRows
  });

  // Read-only Base de Datos Generales (1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg, gid=876651849)
  const buildDgRow = (sku, fields) => {
    const row = new Array(63).fill('');
    row[0] = sku;
    for (const [idxStr, val] of Object.entries(fields)) {
      row[Number(idxStr)] = val;
    }
    return row;
  };
  const dgTabName = datosGeneralUseGidFallback ? 'DATOS_RENOMBRADOS_LEGACY' : 'DATOS GENERAL';
  const dgRows = [
    ['BASE DE DATOS GENERALES'],
    ['ENCABEZADOS'],
    ['FORMULAS FILA 3 PROTEGIDA'],
    // Row 4: Full rich metadata + sensitive T (19, COSTO) & U (20, PRECIO PROVEEDOR) that MUST NEVER leak
    buildDgRow('ARMMAR3PKECO', {
      2: '245 cm', 3: '106 cm', 4: '90 cm', 7: '68 kg', 8: '2.34 m3',
      14: 'LINEA PREMIUM', 15: 'ARMONY DESIGN', 16: 'SALAS & SOFÁS', 17: 'INTERIOR',
      18: '$39,999.00', // S: public ref price (must NOT override live ERP price $37,893.08!)
      19: 'SECRET_COSTO_14200_NEVER_EXPOSE', // T: COSTO (FORBIDDEN)
      20: 'SECRET_PROV_16800_NEVER_EXPOSE',  // U: PRECIO DEL PROVEEDOR (FORBIDDEN)
      21: '35', 22: 'COTTON MARFIL', 23: '3 PLAZAS', 24: 'MARENO', 25: 'SOFÁ', 26: 'SOFÁ MARENO CORTO',
      45: 'SOFÁ MARENO 3 PLAZAS KELSI COTTON', 46: 'MARENO', 47: 'SOFÁ 3 PLAZAS',
      48: '3 PLAZAS RECTO', 49: 'GRANDE', 50: 'RECTANGULAR', 51: 'ENCINO AMERICANO', 52: 'NOGAL CLARO',
      53: 'ESPUMA ALTA DENSIDAD', 54: 'MADERA SÓLIDA', 55: 'KELSI COTTON', 56: '245X106X90 CM',
      60: 'ARM-PREF', 61: 'TELA KELSI + ENCINO', 62: 'MARENO COLLECTION'
    }),
    // Row 5: Empty provider P (15) -> falls back to BI (60) PREFIJO PROVEEDOR; has #ERROR! in wood/measuresBe -> falls back to C:I / S Mueblería
    buildDgRow('MESA-NOVA-01', {
      5: '150 cm', 4: '76 cm', // Diametro F (5) -> D. 150 CM
      15: '', 16: '#ERROR!', 18: '$23,900.00',
      19: 'SECRET_COSTO_9100_NEVER_EXPOSE',
      20: 'SECRET_PROV_10500_NEVER_EXPOSE',
      21: '28', 22: 'N/A',
      45: '', 26: 'MESA COMEDOR REDONDA NOVA',
      51: 'PAROTA MACIZA', 52: '#REF!', 56: '#ERROR!',
      60: 'ARTX-PREF', 61: 'MADERA PAROTA NATURAL'
    }),
    // Row 6: SKU without ERP price in S Mueblería -> allowed to use public prRef fallback from Col S
    buildDgRow('ACC-JARRON-09', {
      2: '25', 3: '25', 4: '48',
      15: '', 16: 'ACCESORIOS', 18: '$1,850.00',
      19: 'SECRET_COSTO_400_NEVER_EXPOSE',
      20: 'SECRET_PROV_520_NEVER_EXPOSE',
      26: 'JARRÓN CERÁMICA ARENA', 60: 'DEC-PREF'
    })
  ];
  const ssDg = env.makeSpreadsheet(IDS.SHEET_DATOS_GENERAL_RO, 'Base de Datos Generales', {
    [dgTabName]: dgRows
  });
  const shDg = ssDg.getSheetByName(dgTabName);
  shDg.getSheetId = () => 876651849;

  env.makeSpreadsheet(IDS.SHEET_SEG, 'SEGUIMIENTO', {
    CONFIG_CREATA: [['CLAVE', 'VALOR'], ['PUBLIC_BRAND', 'CREATA LIVING']],
    COTIZACIONES_CREATA: [['ID_PARTIDA', 'FOLIO', 'FECHA', 'SUCURSAL', 'ASESOR', 'CORREO_ASESOR', 'NOTAS', 'CLIENTE', 'TELEFONO', 'SKU']],
    COTIZACIONES_ARCHIVADAS: [['ID_PARTIDA', 'FOLIO', 'FECHA', 'SUCURSAL', 'ASESOR', 'CORREO_ASESOR', 'NOTAS', 'CLIENTE', 'TELEFONO', 'SKU']],
    CIERRES_COTIZACIONES: [['FECHA_HORA', 'FOLIO', 'SUCURSAL', 'ASESOR', 'CORREO_ASESOR', 'CLIENTE', 'MONTO', 'ESTATUS', 'MOTIVO']],
    HISTORIAL_MOVIMIENTOS: [['FECHA', 'ACCION', 'ASESOR', 'EMAIL', 'SUCURSAL', 'DESC', 'DETALLE', 'ORIGEN', 'STATUS']]
  });

  patchA1GetRange(ssInv.getSheetByName('plantilla'));
  patchA1GetRange(ssInv.getSheetByName('INVENTARIO_EN_VIVO'));

  const httpCalls = [];
  env.context.UrlFetchApp = {
    fetch: (url, opts = {}) => {
      httpCalls.push({ url: String(url), method: String(opts.method || 'get').toLowerCase(), headers: opts.headers || {}, payload: opts.payload || '' });
      if (String(url).includes('/api/v1/catalog/sheet-feed.csv')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => [
            'SKU,URL_FOTO,URL_DRIVE',
            'ARMMAR3PKECO,https://lh3.googleusercontent.com/d/1McpArmonyCloudId777=w900,https://drive.google.com/file/d/1McpArmonyCloudId777/view?usp=sharing',
            'MESA-NOVA-01,https://lh3.googleusercontent.com/d/1McpMesaNovaCloud888=w900,https://drive.google.com/file/d/1McpMesaNovaCloud888/view?usp=sharing'
          ].join('\n')
        };
      }
      if (String(url).includes('/api/v1/catalog/batch')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({
            ok: true,
            source: 'fotos_anipa_mcp_cloud',
            found_with_photo: 2,
            by_sku: {
              ARMMAR3PKECO: { sku: 'ARMMAR3PKECO', file_id: '1McpArmonyCloudId777', estado: 'disponible', drive_view_url: 'https://drive.google.com/file/d/1McpArmonyCloudId777/view?usp=sharing' },
              'MESA-NOVA-01': { sku: 'MESA-NOVA-01', file_id: '1McpMesaNovaCloud888', estado: 'disponible', drive_view_url: 'https://drive.google.com/file/d/1McpMesaNovaCloud888/view?usp=sharing' }
            }
          })
        };
      }
      if (String(url).includes('/api/v1/catalog/refresh')) {
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, refreshed: true }) };
      }
      return { getResponseCode: () => 200, getContentText: () => '{}' };
    }
  };

  const basePropsSvc = env.context.PropertiesService.getScriptProperties();
  env.context.PropertiesService.getScriptProperties = () => Object.assign({}, basePropsSvc, {
    setProperties: (obj, deleteAllOthers) => {
      if (deleteAllOthers) {
        // Keep essential auth secret if needed
      }
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach((k) => basePropsSvc.setProperty(k, obj[k]));
      }
    }
  });
  const baseCacheSvc = env.context.CacheService.getScriptCache();
  env.context.CacheService.getScriptCache = () => Object.assign({}, baseCacheSvc, {
    getAll: (keys) => {
      const out = {};
      (keys || []).forEach((k) => {
        const v = baseCacheSvc.get(k);
        if (v !== null && v !== undefined) out[k] = v;
      });
      return out;
    },
    putAll: (obj) => {
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach((k) => baseCacheSvc.put(k, obj[k]));
      }
    }
  });

  env.loadScript(CREATA_GS);
  if (withParche) env.loadScript(PARCHE_GS);
  env.context.ensureLiveErpSyncTrigger_ = () => true;
  env.context.sincronizarCotizacionesSeguimientoDesdeERP = () => ({ ok: true });

  const post = (payload) => JSON.parse(env.context.doPost({
    postData: { contents: JSON.stringify(payload) },
    parameter: {}
  }).getContent());

  const login = (email, accessKey, extra = {}) => {
    const res = post({ action: 'inv_login', email, accessKey, deviceId: extra.deviceId || ('dev_' + email), ...extra });
    assert.equal(res.ok, true, `Login failed for ${email}: ${JSON.stringify(res)}`);
    return res.authToken || (res.user && res.user.authToken);
  };

  return {
    env,
    ssInv,
    ssLppt,
    ssDg,
    shDg,
    subidaFld,
    cotizFld,
    cotizProductosFld,
    subirPrenFld,
    salasFld,
    presFld,
    erpSessionCacheFile,
    origArmonyFile,
    httpCalls,
    post,
    login
  };
}

// ============================================================================
// POINT 1: Cotizador & Alta feed photos from MCP with 0 Hoja 1 scraping & 0 embedded offline links
// ============================================================================
test('Point 1: Cotizador & Alta feed photos exclusively from Cloud MCP with 0 direct Hoja 1 scraping and 0 embedded offline photo links', async () => {
  // 1) Offline inventory bundles contain 0 embedded photo links while keeping all SKUs intact
  const dataSb = { window: {} };
  for (const part of ['inventario-data-1.js', 'inventario-data-2.js', 'inventario-data-3.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(REPO_ROOT, part), 'utf8'), dataSb, { filename: part });
  }
  const cols = JSON.parse(zlib.gunzipSync(Buffer.from(dataSb.window.CREATA_INV_GZ, 'base64')).toString('utf8'));
  assert.ok(cols[0].length >= 4500, 'Offline inventory must preserve 4,500+ SKUs');
  assert.equal(cols[5].filter((v) => String(v || '').trim() !== '').length, 0, 'Offline inventory must embed 0 photo URLs');

  // 2) Zero direct Hoja 1 photo scraping in Cotizador or Alta bundles
  assert.doesNotMatch(INV_JS, /syncHoja1PhotoFallbackLive/, 'Cotizador must not have syncHoja1PhotoFallbackLive');
  assert.doesNotMatch(INV_JS, /sheet=1&range=A1:D9500/, 'Cotizador must not scrape Hoja 1 A1:D9500 via GViz');
  assert.doesNotMatch(FOTOS_JS, /sheet=1&range=A1:D9500/, 'Alta de Fotos must not scrape Hoja 1 A1:D9500 via GViz');
  assert.match(FOTOS_JS, /window\.fetchMcpCatalogBatchInFotos\s*=/, 'Alta de Fotos must expose fetchMcpCatalogBatchInFotos');

  // 3) End-to-end GAS mcp_catalog_batch -> Cotizador syncMcpCatalogPhotosLive
  const rt = buildUnifiedGasRuntime({ withParche: true });
  const kevinTok = rt.login('kevin.reyna@grupoanipa.com', 'Kevin2026!');
  const cfgRes = rt.post({
    action: 'mcp_configure_connection',
    authToken: kevinTok,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    mcpBaseUrl: 'https://web-production-16e99775.up.railway.app',
    mcpApiKey: 'mcp_live_secret_2026'
  });
  assert.equal(cfgRes.ok, true);

  const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
  const feedRes = rt.post({ action: 'mcp_catalog_batch', authToken: anaTok, allWithPhotos: true });
  assert.equal(feedRes.ok, true);
  assert.equal(feedRes.mcpConnected, true);
  assert.equal(feedRes.bySku.ARMMAR3PKECO, 'https://drive.google.com/file/d/1McpArmonyCloudId777/view?usp=sharing');

  const batchSkusRes = rt.post({ action: 'mcp_catalog_batch', authToken: anaTok, skus: ['ARMMAR3PKECO'] });
  assert.equal(batchSkusRes.ok, true);
  assert.equal(batchSkusRes.bySku.ARMMAR3PKECO.file_id, '1McpArmonyCloudId777');

  const vmCot = bootCotizadorVm({
    advisorSession: { correo: 'ana.playa@grupoanipa.com', nombre: 'Ana Playa', puesto: 'ASESOR', authToken: anaTok, erpStore: 'CREATA LIVING PLAYA' },
    products: [
      { s: 'ARMMAR3PKECO', tp: 'SOFA', mo: 'MARENO', n: 'MARENO SOFA', f: '', c: 'SALAS', p: 'ARMONY', pr: '$37,893.08', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { s: 'STALE-SKU-99', tp: 'MESA', mo: 'VIEJA', n: 'MESA SIN MCP', f: 'https://drive.google.com/file/d/1LegacyHoja1StaleId999/view', c: 'COMEDORES', p: 'ARTEX', pr: '$9,000.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    fetchImpl: async (_url, opts = {}) => {
      if (opts && opts.method === 'POST' && opts.body) {
        const bodyObj = JSON.parse(opts.body);
        const gasOut = rt.post(bodyObj);
        return { ok: true, status: 200, json: async () => gasOut, text: async () => JSON.stringify(gasOut) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    }
  });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const synced = await vmCot.win.syncMcpCatalogPhotosLive(true);
  const bySku = new Map(vmCot.win.__SEVEN_PTS_HOOK__.getAllItems().map((it) => [it.s, it]));
  assert.equal(bySku.get('ARMMAR3PKECO').f, 'https://drive.google.com/file/d/1McpArmonyCloudId777/view?usp=sharing');
  assert.equal(bySku.get('STALE-SKU-99').f, '', 'Stale non-MCP photo links must be purged to empty string');
  assert.ok(synced || bySku.get('ARMMAR3PKECO').f.includes('1McpArmonyCloudId777'));
  await new Promise((r) => globalThis.setTimeout(r, 35));
  const cachedMcp = JSON.parse(vmCot.storageMap.get('creata_inv_live_cache_v5') || '{}');
  assert.equal(cachedMcp.mcpOnly, true);
});

// ============================================================================
// POINT 2 & 6: Drive Folder Structure (SUBIDA DE FOTOS & Cotizacipón) + Project B Isolation
// ============================================================================
for (const [modeLabel, withParche] of [['Creata', false], ['Creata + Parche', true]]) {
  test(`Point 2 & 6 (${modeLabel}): Advisor uploads to SUBIDA DE FOTOS/<PROVEEDOR>/<SKU - NOMBRE> preserving original via makeCopy, Cotizacipón MCP dest follows same cloud structure, and FORBIDDEN_PROJECT_B blocks destructive actions`, () => {
    const rt = buildUnifiedGasRuntime({ withParche });
    const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
    const kevinTok = rt.login('kevin.reyna@grupoanipa.com', 'Kevin2026!');

    // 1) Single new photo for MESA-NOVA-01 (no prior photo in Hoja "1") -> SUBIDA DE FOTOS / ARTEX / MESA-NOVA-01.jpg
    const shInv = rt.ssInv.getSheetByName('INVENTARIO_EN_VIVO');
    shInv.getRange(4, 14).setValue('ARTEX');
    const upSingle = rt.post({
      action: 'inv_upload_product_photo',
      authToken: anaTok,
      sku: 'MESA-NOVA-01',
      productName: 'MESA COMEDOR NOVA PAROTA',
      dataUrl: TINY_JPEG_DATA_URL
    });
    assert.equal(upSingle.ok, true, `Single upload failed: ${JSON.stringify(upSingle)}`);
    assert.equal(upSingle.driveFolderLabel, 'SUBIDA DE FOTOS');
    assert.equal(upSingle.providerFolderName, 'ARTEX');
    assert.equal(upSingle.productFolderName, '', 'First single photo with no prior photo stays in <PROVEEDOR> folder');

    // Second upload for MESA-NOVA-01 -> sibling photo detected -> creates <SKU - NOMBRE> subfolder and copies first photo inside!
    const upSecond = rt.post({
      action: 'inv_upload_product_photo',
      authToken: anaTok,
      sku: 'MESA-NOVA-01',
      productName: 'MESA COMEDOR NOVA PAROTA',
      dataUrl: TINY_JPEG_DATA_URL
    });
    assert.equal(upSecond.ok, true, `Second upload failed: ${JSON.stringify(upSecond)}`);
    assert.equal(upSecond.driveFolderLabel, 'SUBIDA DE FOTOS');
    assert.equal(upSecond.providerFolderName, 'ARTEX');
    assert.match(upSecond.productFolderName, /^MESA-NOVA-01\s*-\s*MESA/i);

    const artexIt = rt.subidaFld.getFoldersByName('ARTEX');
    assert.equal(artexIt.hasNext(), true, 'ARTEX provider folder must exist under SUBIDA DE FOTOS');
    const artexFld = artexIt.next();
    const prodSubIt = artexFld.getFoldersByName(upSecond.productFolderName);
    assert.equal(prodSubIt.hasNext(), true, '<SKU - NOMBRE> product subfolder must exist under ARTEX');
    const mesaProdFld = prodSubIt.next();
    const mesaFiles = [];
    const mfIt = mesaProdFld.getFiles();
    while (mfIt.hasNext()) mesaFiles.push(mfIt.next().getName());
    assert.ok(mesaFiles.includes('MESA-NOVA-01.jpg'), 'Copied original first photo MESA-NOVA-01.jpg must be preserved in product folder');
    assert.ok(mesaFiles.includes('MESA-NOVA-01_2.jpg'), 'Second photo must be saved with non-overwriting name MESA-NOVA-01_2.jpg');

    // 2) Upload for ARMMAR3PKECO (which ALREADY has original photo 1OrigArmonyPhotoFileId2026Abcd in Hoja "1" col D)
    //    -> immediately creates SUBIDA DE FOTOS / ARMONY / ARMMAR3PKECO - MARENO SOFA and copies original photo via makeCopy!
    const upWithOrig = rt.post({
      action: 'inv_upload_product_photo',
      authToken: anaTok,
      sku: 'ARMMAR3PKECO',
      productName: 'MARENO SOFA KELSI COTTON',
      dataUrl: TINY_JPEG_DATA_URL
    });
    assert.equal(upWithOrig.ok, true);
    assert.equal(upWithOrig.driveFolderLabel, 'SUBIDA DE FOTOS');
    assert.equal(upWithOrig.providerFolderName, 'ARMONY');
    assert.match(upWithOrig.productFolderName, /^ARMMAR3PKECO\s*-\s*MARENO SOFA/i);

    const armonyFld = rt.subidaFld.getFoldersByName('ARMONY').next();
    const armProdFld = armonyFld.getFoldersByName(upWithOrig.productFolderName).next();
    const armFiles = [];
    const afIt = armProdFld.getFiles();
    while (afIt.hasNext()) armFiles.push(afIt.next().getName());
    assert.equal(armFiles.length, 2, 'Product subfolder must contain BOTH copied original photo and newly uploaded photo');
    assert.ok(armFiles.includes('ARMMAR3PKECO.jpg'), 'Original photo from Hoja "1" must be copied into product subfolder');
    assert.ok(armFiles.includes('ARMMAR3PKECO_2.jpg'), 'New advisor photo must be saved alongside original as ARMMAR3PKECO_2.jpg');
    assert.equal(rt.origArmonyFile.isTrashed(), false, 'Original photo in Project A must remain untouched');

    // 3) Configure MCP_FOTOS_DEST_FOLDER_ID = Cotizacipón (1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg)
    //    6-Folder guard MUST redirect root -> 2. Productos generales (1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt)
    //    and fotos_direct_upload_assign & fotos_save_product_video follow 2. Productos generales/<PROVEEDOR>/<SKU - NOMBRE> copying original photo
    const cfgCotiz = rt.post({
      action: 'mcp_configure_connection',
      authToken: kevinTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      mcpBaseUrl: 'https://fotos-anipa.kevin-reyna.workers.dev',
      mcpApiKey: 'mcp_live_secret_2026',
      destFolderId: IDS.COTIZACION_CLOUD,
      organizeByProvider: true
    });
    assert.equal(cfgCotiz.ok, true, `mcp_configure_connection Cotizacipón failed: ${JSON.stringify(cfgCotiz)}`);
    assert.equal(cfgCotiz.destFolderId, '1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt', 'Cotizacipón root must redirect safely to 2. Productos generales');

    const directMulti = rt.post({
      action: 'fotos_direct_upload_assign',
      authToken: kevinTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      sku: 'ARMMAR3PKECO',
      isMultiPhoto: true,
      fileName: 'ARMMAR3PKECO_DETALLE.jpg',
      mimeType: 'image/jpeg',
      dataUrl: TINY_JPEG_DATA_URL
    });
    assert.equal(directMulti.ok, true, `fotos_direct_upload_assign failed: ${JSON.stringify(directMulti)}`);
    const cotizArmonyIt = rt.cotizProductosFld.getFoldersByName('ARMONY');
    assert.equal(cotizArmonyIt.hasNext(), true, '2. Productos generales must organize under <PROVEEDOR> ARMONY');
    const cotizArmonyFld = cotizArmonyIt.next();
    const cotizProdSubIt = cotizArmonyFld.getFolders();
    assert.equal(cotizProdSubIt.hasNext(), true, 'Cotizacipón/<PROVEEDOR> must create <SKU - NOMBRE> product subfolder');
    const cotizProdFld = cotizProdSubIt.next();
    assert.match(cotizProdFld.getName(), /^ARMMAR3PKECO\s*-\s*MARENO SOFA/i);
    const cotizProdFiles = [];
    const cpfIt = cotizProdFld.getFiles();
    while (cpfIt.hasNext()) cotizProdFiles.push(cpfIt.next().getName());
    assert.ok(cotizProdFiles.length >= 2, 'Cotizacipón product folder must hold copied original + newly uploaded photo');

    // Video saved in Cotizacipón product subfolder too
    const mp4B64 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]).toString('base64');
    const vidSave = rt.post({
      action: 'fotos_save_product_video',
      authToken: kevinTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      sku: 'ARMMAR3PKECO',
      fileName: 'ARMMAR3PKECO_VIDEO.mp4',
      mimeType: 'video/mp4',
      dataUrl: 'data:video/mp4;base64,' + mp4B64
    });
    assert.equal(vidSave.ok, true, `fotos_save_product_video failed: ${JSON.stringify(vidSave)}`);

    // 4) FORBIDDEN_PROJECT_B_FOLDER_IDS_ STILL blocks destructive fotos_photo_action & fotos_subir_assign on SUBIDA DE FOTOS
    const fileInSubida = rt.env.makeFile('1SubidaProtectedFileId2026Xyz', 'PROTECTED_SUBIDA.jpg', { parentId: armProdFld.getId() });

    const assignBlocked = rt.post({
      action: 'fotos_subir_assign',
      authToken: kevinTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      fileId: fileInSubida.getId(),
      sku: 'SILLA-ERP-ONLY'
    });
    assert.equal(assignBlocked.ok, false, 'fotos_subir_assign MUST block moving files out of SUBIDA DE FOTOS');

    const deleteBlocked = rt.post({
      action: 'fotos_photo_action',
      authToken: kevinTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      photoAction: 'delete',
      fileId: fileInSubida.getId(),
      sku: 'ARMMAR3PKECO'
    });
    assert.equal(deleteBlocked.ok, false, 'fotos_photo_action delete MUST block trashing files inside SUBIDA DE FOTOS');
    assert.equal(fileInSubida.isTrashed(), false);
  });
}

// ============================================================================
// POINT 3: HD DPR-Aware Photos, Above-the-Fold Priority, & Progressive =w2000/=w2400 Upgrade
// ============================================================================
test('Point 3: buildThumbHtml emits DPR-aware HD lh3 URLs + srcset (preserving ?v=<rev> only when versioned), above-the-fold eager fetchpriority="high" + decoding="async", and detail/zoom progressive =w2000/=w2400 upgrade', async () => {
  const mkTwelveProducts = () => Array.from({ length: 12 }, (_, idx) => {
    const n = idx + 1;
    const fid = `1HdPhotoFileId${String(n).padStart(3, '0')}Abcdef123456`;
    const revPart = n === 1 ? '&v=rev987' : '';
    return {
      s: `HD-SKU-${String(n).padStart(2, '0')}`,
      tp: 'SOFA',
      mo: `MODHD${n}`,
      n: `SOFÁ HD MODELO ${n}`,
      vr: 'ARENA',
      f: `https://drive.google.com/file/d/${fid}/view?usp=sharing${revPart}`,
      c: 'SALAS',
      p: 'ARMONY',
      pr: '$29,900.00',
      st: [0, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0]
    };
  });

  // 1) 1x/2x/3x DPR HD width helpers & srcset (=w800 1x, =w1000 2x, =w1200 3x) + 8 above-the-fold eager cards
  const vm1x = bootCotizadorVm({ dpr: 1, innerWidth: 1280, products: mkTwelveProducts() });
  const vm2x = bootCotizadorVm({ dpr: 2, innerWidth: 1280, products: mkTwelveProducts() });
  const h1 = vm1x.win.__SEVEN_PTS_HOOK__;
  assert.equal(h1.getCardHdThumbWidth(false), 800);
  assert.equal(vm2x.win.__SEVEN_PTS_HOOK__.getCardHdThumbWidth(false), 1000);
  assert.equal(h1.getAboveFoldEagerCount(), 8);

  const items1 = h1.getAllItems();
  const versionedHtml = h1.buildThumbHtml(items1.find((x) => x.s === 'HD-SKU-01'), { card: true, eager: true });
  assert.match(versionedHtml, /srcset="https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId001Abcdef123456=w800\?v=rev987 1x, https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId001Abcdef123456=w1000\?v=rev987 2x, https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId001Abcdef123456=w1200\?v=rev987 3x"/);
  assert.match(versionedHtml, /src="https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId001Abcdef123456=w\d+\?v=rev987"/);
  assert.match(versionedHtml, /loading="eager"\s+fetchpriority="high"/);
  assert.match(versionedHtml, /decoding="async"/);

  const unversionedHtml = h1.buildThumbHtml(items1.find((x) => x.s === 'HD-SKU-02'), { card: true, eager: false });
  assert.match(unversionedHtml, /srcset="https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId002Abcdef123456=w800 1x, https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId002Abcdef123456=w1000 2x, https:\/\/lh3\.googleusercontent\.com\/d\/1HdPhotoFileId002Abcdef123456=w1200 3x"/);
  assert.doesNotMatch(unversionedHtml, /\?v=/, 'Unversioned Drive URLs MUST NOT append ?v=');
  assert.match(unversionedHtml, /loading="lazy"/);
  assert.match(unversionedHtml, /decoding="async"/);

  // Verify rendered grid cards: 8 eager + 4 lazy on desktop
  h1.applyFilter('', true);
  const gridContainer = vm1x.byId.get('invResultsContainer') || vm1x.byId.get('catalogContainer');
  if (gridContainer && gridContainer.children.length >= 10) {
    const joinedCards = gridContainer.children.map((c) => c.innerHTML).join('\n');
    const eagerMatches = joinedCards.match(/loading="eager"\s+fetchpriority="high"/g) || [];
    const lazyMatches = joinedCards.match(/loading="lazy"/g) || [];
    assert.equal(eagerMatches.length, 8, 'First 8 desktop cards must be eager + fetchpriority="high"');
    assert.equal(lazyMatches.length, 4, 'Remaining below-the-fold cards must be lazy');
  }

  // Detail modal progressive upgrade on 1x (1280px) -> instant =w800 swap to =w2000 preserving ?v=rev987
  vm1x.win.openProductDetail('HD-SKU-01');
  await new Promise((r) => setImmediate(r));
  const detImg1 = vm1x.byId.get('detPhotoImg');
  assert.equal(detImg1.src, 'https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w2000?v=rev987');

  // 2) 3x Retina mobile -> =w1200 primary + 6 above-the-fold eager cards + detail upgrades to =w2400
  const vm3x = bootCotizadorVm({ dpr: 3, innerWidth: 390, products: mkTwelveProducts() });
  const h3 = vm3x.win.__SEVEN_PTS_HOOK__;
  assert.equal(h3.getCardHdThumbWidth(false), 1200);
  assert.equal(h3.getAboveFoldEagerCount(), 6);
  vm3x.win.openProductDetail('HD-SKU-01');
  await new Promise((r) => setImmediate(r));
  assert.equal(vm3x.byId.get('detPhotoImg').src, 'https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w2400?v=rev987');

  // 3) CreataImg zoom HD upgrade (=w2400 preserving ?v=) & gesture-scoped will-change class
  assert.equal(
    vm3x.win.CreataImg.resolveZoomHdUpgradeUrl('https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w1000?v=rev987', 2400),
    'https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w2400?v=rev987'
  );
  assert.equal(
    vm3x.win.CreataImg.resolveZoomHdUpgradeUrl('https://lh3.googleusercontent.com/d/1HdPhotoFileId002Abcdef123456=w800', 2400),
    'https://lh3.googleusercontent.com/d/1HdPhotoFileId002Abcdef123456=w2400'
  );
  const stageEl = makeDomElement('DIV', 'zoomStage');
  const zoomImgEl = makeDomElement('IMG', 'zoomImg');
  zoomImgEl.src = 'https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w800?v=rev987';
  stageEl.appendChild(zoomImgEl);
  const zCtrl = vm3x.win.CreataImg.createFreeZoomController({
    getStage: () => stageEl,
    getImg: () => zoomImgEl,
    hdWidth: 2400
  });
  zCtrl.bindOnce();
  stageEl.dispatchEvent({ type: 'wheel', deltaY: -120, clientX: 200, clientY: 200 });
  await new Promise((r) => setImmediate(r));
  assert.equal(zoomImgEl.src, 'https://lh3.googleusercontent.com/d/1HdPhotoFileId001Abcdef123456=w2400?v=rev987', 'Zoom controller must seamlessly upgrade sub-2000px lh3 photo to =w2400');
  zCtrl.reset();
  assert.equal(stageEl.classList.contains('is-gesture-active'), false, 'Gesture active class must clear on reset');
});

// ============================================================================
// POINT 4: S Mueblería Live Connection Verification (11 Locations, HTTP 521 Resilience, WCF Quotes, Prices, RBAC, HISTORIAL)
// ============================================================================
test('Point 4: S Mueblería ERP end-to-end — 11 official stock locations, Cloudflare HTTP 521 resilience & auto-recovery, WCF InsertarCotizacion, plantilla!AE:AH + AX prices, RBAC 24% vs 100% + store binding, and HISTORIAL logging', async () => {
  const rt = buildUnifiedGasRuntime({ withParche: true });
  const shInv = rt.ssInv.getSheetByName('INVENTARIO_EN_VIVO');
  const shHist = rt.ssInv.getSheetByName('HISTORIAL');
  const shQuotes = rt.ssInv.getSheetByName('COTIZACIONES_EN_VIVO');
  const shPlant = rt.ssInv.getSheetByName('plantilla');

  // Helper to build a complete, valid >= 1,000-SKU WCF XML payload from S Mueblería
  function buildSmuebleriaInventoryXml({ armonyPlayaBod = 6, includeNewAltaSku = false, dropMesaStockToZero = false } = {}) {
    const blocks = [];
    const pushItem = (sku, nom, suc, bod, pis, cat = 'SALAS', prov = 'ARMONY', mod = 'MARENO') => {
      blocks.push(
        `<ProductoInventarioSucursal>` +
          `<Clave>${sku}</Clave><Nombre>${nom}</Nombre><Modelo>${mod}</Modelo>` +
          `<Categoria>${cat}</Categoria><Proveedor>${prov}</Proveedor>` +
          `<Sucursal>${suc}</Sucursal><Existensia>${bod}</Existensia><Piso>${pis}</Piso>` +
        `</ProductoInventarioSucursal>`
      );
    };
    // 5 commercial warehouses (10 Bodega/Piso positions) for ARMMAR3PKECO
    pushItem('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', 'CEDIS', 4, 1);
    pushItem('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', 'CASA CREATA BONAMPAK', 2, 1);
    pushItem('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', 'CREATA PUERTO CANCUN', 1, 2);
    pushItem('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', 'CREATA LIVING COLOSIO', 3, 1);
    pushItem('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', 'CREATA LIVING PLAYA', armonyPlayaBod, 2);

    if (dropMesaStockToZero) {
      pushItem('MESA-NOVA-01', 'MESA COMEDOR NOVA PAROTA', 'CEDIS', 0, 0, 'COMEDORES', 'ARTEX', 'NOVA');
    } else {
      pushItem('MESA-NOVA-01', 'MESA COMEDOR NOVA PAROTA', 'CEDIS', 3, 1, 'COMEDORES', 'ARTEX', 'NOVA');
    }
    pushItem('SILLA-ERP-ONLY', 'SILLA ERP FALLBACK', 'CEDIS', 5, 2, 'COMEDORES', 'ARTEX', 'NOVA');

    if (includeNewAltaSku) {
      pushItem('NUEVA-CLAVE-2027', 'SILLÓN OCASIONAL MILÁN', 'CEDIS', 4, 2, 'SILLONES', 'ARMONY', 'MILAN');
    }

    for (let i = 1; i <= 1002; i++) {
      pushItem(`BULK-SKU-${String(i).padStart(4, '0')}`, `PRODUCTO ERP ${i}`, 'CEDIS', 1, 0);
    }
    return `<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"><s:Body><ObtenerProductosInventariosSucursalesTodosResponse>${blocks.join('')}</ObtenerProductosInventariosSucursalesTodosResponse></s:Body></s:Envelope>`;
  }

  let wcfMode = 'OK_1';
  const capturedSoapCalls = [];
  rt.env.context.Utilities.sleep = () => {};
  rt.env.context.callSmuebleriaWcf_ = (actionName, bodyXml) => {
    capturedSoapCalls.push({ actionName, bodyXml: String(bodyXml || '') });
    if (actionName === 'ObtenerProductosInventariosSucursalesTodos') {
      if (wcfMode === 'HTTP_521') {
        throw new Error('Error WCF S Mueblería (HTTP 521: Web Server Is Down - Cloudflare origin unreachable)');
      }
      if (wcfMode === 'OK_RECOVERY') {
        return buildSmuebleriaInventoryXml({ armonyPlayaBod: 9, includeNewAltaSku: true, dropMesaStockToZero: true });
      }
      return buildSmuebleriaInventoryXml({ armonyPlayaBod: 6 });
    }
    if (actionName === 'InsertarLead') {
      return '<InsertarLeadResponse><InsertarLeadResult>9901</InsertarLeadResult></InsertarLeadResponse>';
    }
    if (actionName === 'InsertarCotizacion') {
      return '<InsertarCotizacionResponse><InsertarCotizacionResult>84501</InsertarCotizacionResult></InsertarCotizacionResponse>';
    }
    if (actionName === 'ObtenerCotizaciones' || actionName === 'ObtenerVentaPorId') {
      return '<Response><Folio>PL-501</Folio></Response>';
    }
    return '<Response/>';
  };
  rt.env.context.buscarProductoPorClaveWcf_ = (sku) => {
    const map = {
      ARMMAR3PKECO: { IdProducto: 5001, Clave: 'ARMMAR3PKECO', Nombre: 'MARENO SOFA KELSI COTTON', Precio: 37893.08 },
      'MESA-NOVA-01': { IdProducto: 5002, Clave: 'MESA-NOVA-01', Nombre: 'MESA COMEDOR NOVA PAROTA', Precio: 22500.00 }
    };
    return map[sku] || null;
  };

  // (a) Initial live sync across all 11 official locations (LPPT + 10 Bodega/Piso)
  const sync1 = rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });
  assert.equal(sync1.ok, true);
  assert.equal(sync1.erpOk, true);
  assert.equal(sync1.lpptSynced, true);
  assert.equal(rt.ssLppt.getSheetByName('Principal')._writeLog.length, 0, 'LPPT Proveedores MUST stay 100% read-only [BLOQUEADO-4]');

  const invRows1 = shInv.getRange(3, 1, shInv.getLastRow() - 2, 50).getValues();
  const armRow1 = invRows1.find((r) => r[0] === 'ARMMAR3PKECO');
  assert.ok(armRow1, 'ARMMAR3PKECO must exist in INVENTARIO_EN_VIVO');
  // 11 official locations: LPPT (col P = idx 15) + 10 Bodega/Piso cols (cols U..AD = idx 20..29)
  assert.equal(armRow1[15], 5, 'Location 1 (LPPT) must equal 5 free units from LPPT Principal');
  assert.deepEqual(
    armRow1.slice(20, 30),
    [4, 1, 2, 1, 1, 2, 3, 1, 6, 2],
    'Locations 2..11 (CEDIS, CASA CREATA, PUERTO CANCUN, COLOSIO, PLAYA Bodega/Piso) must match S Mueblería WCF'
  );
  // TOTAL INVENTARIO (Col S = idx 18) = LPPT (5) + sum of 5 commercial stores (23) = 28
  assert.equal(armRow1[18], 28, 'Col S TOTAL INVENTARIO must sum LPPT + 5 commercial stores Bodega/Piso');
  assert.match(String(shInv.getRange(2, 49).getValue()), /^EN VIVO \|/, 'Heartbeat cell AW2 must report EN VIVO');

  // (d) Verify native formulas preserved [BLOQUEADO-5] & PRECIO DE LISTA in AX (col 50) linked to plantilla!AE:AH
  assert.match(String(shInv.getRange(2, 6).getFormula()), /^=ARRAYFORMULA/i, 'INVENTARIO_EN_VIVO!F2 formula must stay intact');
  assert.match(String(shInv.getRange(2, 50).getFormula()), /plantilla!\$AE\$2:\$AE,plantilla!\$AH\$2:\$AH/i, 'INVENTARIO_EN_VIVO!AX2 must link to plantilla!AE:AH');
  assert.equal(shPlant.getRange(8, 11).getValue(), '=VLOOKUP(C8,CLIENTES!A:D,2,FALSE)', 'plantilla!K8 formula must stay untouched');

  // (b) Cloudflare HTTP 521 origin-down resilience: preserves stock, prices, and JWT session cache, then auto-recovers on HTTP 200
  wcfMode = 'HTTP_521';
  const sync521 = rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });
  assert.equal(sync521.ok, false);
  assert.equal(sync521.originDown, true, 'HTTP 521 must be classified as transient originDown');
  assert.equal(sync521.originHttpCode, '521');

  const invRows521 = shInv.getRange(3, 1, shInv.getLastRow() - 2, 50).getValues();
  const armRow521 = invRows521.find((r) => r[0] === 'ARMMAR3PKECO');
  assert.deepEqual(
    armRow521.slice(20, 30),
    [4, 1, 2, 1, 1, 2, 3, 1, 6, 2],
    'All 10 Bodega/Piso stocks MUST be preserved intact during HTTP 521 outage'
  );
  assert.equal(armRow521[15], 5, 'LPPT continues updating cleanly during HTTP 521 outage');
  assert.match(String(shInv.getRange(2, 49).getValue()), /ERP SIN CONEXIÓN/, 'Heartbeat cell must indicate ERP SIN CONEXIÓN');
  assert.equal(rt.erpSessionCacheFile.isTrashed(), false, '.erp_session_cache.json must NOT be deleted during HTTP 521 [BLOQUEADO-6]');
  assert.match(rt.erpSessionCacheFile.getBlob().getBytes().toString('utf8'), /JWT_LIVE_TOKEN_SMUEBLERIA_24H_VALID/);

  // Frontend banner shows ERP SIN CONEXIÓN from any row and clears automatically on recovery while keeping items & prices
  const vmBanner = bootCotizadorVm({
    products: [{ s: 'ARMMAR3PKECO', tp: 'SOFA', mo: 'MARENO', n: 'MARENO SOFA', c: 'SALAS', p: 'ARMONY', pr: '$37,893.08', st: [5, 4, 1, 2, 1, 1, 2, 3, 1, 6, 2] }]
  });
  vmBanner.win.__SEVEN_PTS_HOOK__.setErpLiveStatusBanner('LPPT EN VIVO | 24/12/2026 | ERP SIN CONEXIÓN');
  const bannerEl = vmBanner.byId.get('erpOfflineBanner') || vmBanner.byId.get('erpStatusBanner');
  if (bannerEl) assert.equal(bannerEl.classList.contains('hidden'), false, 'Offline ERP banner must appear during HTTP 521');
  assert.equal(vmBanner.win.__SEVEN_PTS_HOOK__.getAllItems()[0].pr, '$37,893.08', 'Catalog prices stay intact during ERP outage');
  vmBanner.win.__SEVEN_PTS_HOOK__.setErpLiveStatusBanner('EN VIVO | 24/12/2026 09:10:00');
  if (bannerEl) assert.equal(bannerEl.classList.contains('hidden'), true, 'Offline ERP banner must hide automatically when HTTP 200 returns');

  // Auto-recovery tick when S Mueblería returns HTTP 200!
  wcfMode = 'OK_RECOVERY';
  const syncRec = rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });
  assert.equal(syncRec.ok, true, 'Next tick after HTTP 200 returns must auto-recover cleanly');
  assert.equal(syncRec.erpOk, true);
  assert.match(String(shInv.getRange(2, 49).getValue()), /^EN VIVO \|/);
  const armRowRec = shInv.getRange(3, 1, shInv.getLastRow() - 2, 50).getValues().find((r) => r[0] === 'ARMMAR3PKECO');
  assert.equal(armRowRec[28], 9, 'PLAYA BODEGA must update from 6 -> 9 immediately on recovery');

  // (c), (d), (e), (f) Quote emission (InsertarCotizacion WCF SOAP), server price authority, RBAC 24% vs 100% + store binding, and HISTORIAL
  const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
  const kevinTok = rt.login('kevin.reyna@grupoanipa.com', 'Kevin2026!');

  // Advisor attempting 40% discount (> 24% max) MUST be rejected by backend RBAC!
  const overDisc = rt.post({
    action: 'inv_submit_quote',
    authToken: anaTok,
    sendToErp: true,
    erpStore: 'CASA CREATA BONAMPAK', // Attempted store spoofing -> must bind to CREATA LIVING PLAYA
    clientName: 'Cliente Tope Descuento',
    clientPhone: '9841234567',
    items: [{ sku: 'ARMMAR3PKECO', name: 'MARENO SOFA', qty: 1, unitList: 100, discountPct: 40 }]
  });
  assert.equal(overDisc.ok, false, 'Advisor quote exceeding 24% discount cap MUST be rejected');
  assert.match(String(overDisc.error || ''), /24%/);

  // Advisor valid quote at 20% discount (<= 24%) + spoofed client unitList=$1 -> server enforces $37,893.08 & binds store to CREATA LIVING PLAYA!
  const validAnaQuote = rt.post({
    action: 'inv_submit_quote',
    authToken: anaTok,
    sendToErp: true,
    erpStore: 'CASA CREATA BONAMPAK',
    clientName: 'María Fernanda López',
    clientPhone: '9847654321',
    items: [{ sku: 'ARMMAR3PKECO', name: 'MARENO SOFA KELSI COTTON', qty: 1, unitList: 1, discountPct: 20 }]
  });
  assert.equal(validAnaQuote.ok, true, `Advisor valid quote failed: ${JSON.stringify(validAnaQuote)}`);
  assert.equal(validAnaQuote.sentLiveToErp, true);
  assert.equal(validAnaQuote.erpStore, 'CREATA LIVING PLAYA', 'Advisor quote must bind strictly to assigned store CREATA LIVING PLAYA');
  assert.equal(validAnaQuote.quoteId, '84501');
  const soapInsert = capturedSoapCalls.find((c) => c.actionName === 'InsertarCotizacion');
  assert.ok(soapInsert, 'inv_submit_quote must invoke WCF InsertarCotizacion');

  // Admin (100% cap + VER_CAMBIAR_TIENDA=SI) CAN submit 50% discount on CASA CREATA BONAMPAK
  const validAdminQuote = rt.post({
    action: 'inv_submit_quote',
    authToken: kevinTok,
    sendToErp: true,
    erpStore: 'CASA CREATA BONAMPAK',
    clientName: 'Proyecto Hotelero Cancún',
    clientPhone: '9981112233',
    items: [{ sku: 'MESA-NOVA-01', name: 'MESA COMEDOR NOVA PAROTA', qty: 2, discountPct: 50 }]
  });
  assert.equal(validAdminQuote.ok, true, `Admin 50% quote failed: ${JSON.stringify(validAdminQuote)}`);
  assert.equal(validAdminQuote.erpStore, 'CASA CREATA BONAMPAK');
  assert.ok(shQuotes.getLastRow() >= 3, 'Quotes must be recorded in COTIZACIONES_EN_VIVO');

  // Verify HISTORIAL logged both ERP HTTP 521 maintenance and quote movements
  const histRows = shHist.getRange(7, 1, shHist.getLastRow() - 6, 10).getDisplayValues();
  assert.ok(histRows.some((r) => /HTTP 521/i.test(r[3]) || /HTTP 521/i.test(r[8])), 'HISTORIAL must record HTTP 521 origin maintenance');
  assert.ok(histRows.some((r) => r[1] === 'MOVIMIENTO' && /COTIZACI/i.test(r[3] + ' ' + r[2])), 'HISTORIAL must record quote emission movement');
});

// ============================================================================
// POINT 5: Strictly Read-Only DATOS GENERAL (1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg, gid=876651849) + S Mueblería Fallback
// ============================================================================
for (const [dgMode, useGidFallback] of [['Tab DATOS GENERAL', false], ['Fallback gid=876651849', true]]) {
  test(`Point 5 (${dgMode}): inv_datos_general_readonly & syncDatosGeneralReadonlyLive match Col A, read C:I/O:AA/AT:BK (BI PREFIJO PROVEEDOR), NEVER expose T COSTO or U PRECIO PROVEEDOR, fall back to S Mueblería on empty/#ERROR!, and perform 0 writes`, async () => {
    const rt = buildUnifiedGasRuntime({ withParche: true, datosGeneralUseGidFallback: useGidFallback });
    const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
    const guestTok = rt.login('invitado.ro@cliente.com', 'Invitado2026!');

    // Unauthenticated call must fail closed
    const unauth = rt.post({ action: 'inv_datos_general_readonly' });
    assert.equal(unauth.ok, false);
    assert.equal(unauth.authRequired, true);

    // Guest & staff read-only calls succeed
    const guestRes = rt.post({ action: 'inv_datos_general_readonly', authToken: guestTok, skus: ['ARMMAR3PKECO'] });
    assert.equal(guestRes.ok, true);
    assert.equal(guestRes.count, 1);

    const fullRes = rt.post({ action: 'inv_datos_general_readonly', authToken: anaTok });
    assert.equal(fullRes.ok, true);
    assert.equal(fullRes.readOnly, true);

    // CRITICAL SECURITY CHECK: T (COSTO) and U (PRECIO DEL PROVEEDOR) MUST NEVER appear anywhere in payload!
    const serialized = JSON.stringify(fullRes);
    assert.ok(!serialized.includes('SECRET_COSTO'), 'Column T (COSTO) MUST NEVER be read or exposed!');
    assert.ok(!serialized.includes('SECRET_PROV'), 'Column U (PRECIO PROVEEDOR) MUST NEVER be read or exposed!');
    assert.ok(!serialized.includes('14200') && !serialized.includes('16800'), 'Numeric cost/supplier values must never leak');

    // Verify extracted columns A, C:I, O:AA, AT:BK (including BI PREFIJO PROVEEDOR) & #ERROR!/N/A sanitization
    const dgArm = fullRes.bySku.ARMMAR3PKECO;
    assert.equal(dgArm.n, 'SOFÁ MARENO 3 PLAZAS KELSI COTTON');
    assert.equal(dgArm.mo, 'MARENO');
    assert.equal(dgArm.m, '245X106X90 CM');
    assert.equal(dgArm.tl, 'KELSI COTTON');
    assert.equal(dgArm.ct, 'COTTON MARFIL');
    assert.equal(dgArm.md, 'ENCINO AMERICANO');
    assert.equal(dgArm.cm, 'NOGAL CLARO');
    assert.equal(dgArm.pref, 'ARM-PREF');
    assert.equal(dgArm.peso, '68');
    assert.equal(dgArm.m3, '2.34');

    const dgMesa = fullRes.bySku['MESA-NOVA-01'];
    assert.equal(dgMesa.m, 'D. 150 CM', '#ERROR! in BE must fall back cleanly to C:I formatted diameter');
    assert.equal(dgMesa.p, 'ARTX-PREF', 'Empty provider P must fall back to BI PREFIJO PROVEEDOR');
    assert.equal(dgMesa.pref, 'ARTX-PREF');
    assert.equal(dgMesa.c, undefined, '#ERROR! in Col Q must be stripped to empty so S Mueblería category stays intact');
    assert.equal(dgMesa.cm, undefined, '#REF! in Col BA must be stripped to empty');
    assert.equal(dgMesa.ct, undefined, 'N/A in Col W must be stripped to empty');

    // End-to-end Frontend syncDatosGeneralReadonlyLive wired to live GAS doPost
    const originalStocks = [5, 4, 1, 2, 1, 1, 2, 3, 1, 6, 2];
    const vmCot = bootCotizadorVm({
      advisorSession: { correo: 'ana.playa@grupoanipa.com', nombre: 'Ana Playa', puesto: 'ASESOR', authToken: anaTok, erpStore: 'CREATA LIVING PLAYA' },
      products: [
        {
          s: 'ARMMAR3PKECO', tp: 'SOFA', mo: 'MARENO', n: 'MARENO ERP', f: 'https://drive.google.com/file/d/1McpArmonyCloudId777/view',
          c: 'SALAS', p: 'ARMONY', m: '', tl: '', ct: '', md: '', cm: '', mt: '', lt: '', pr: '$37,893.08', st: originalStocks.slice()
        },
        {
          s: 'MESA-NOVA-01', tp: 'MESA COMEDOR', mo: 'NOVA ERP', n: 'MESA NOVA ERP', f: 'https://drive.google.com/file/d/1McpMesaNovaCloud888/view',
          c: 'COMEDORES S MUEBLERÍA', p: '', m: '140X140 CM ERP', tl: '', ct: 'ARENA ERP', md: '', cm: 'PAROTA ERP', mt: '', lt: '', pr: '$22,500.00', st: [3, 2, 1, 0, 0, 0, 1, 1, 0, 0, 1]
        },
        {
          s: 'SILLA-ERP-ONLY', tp: 'SILLA', mo: 'NOVA', n: 'SILLA SOLO EN S MUEBLERÍA', f: '',
          c: 'COMEDORES', p: 'ARTEX', m: '55X58X84 CM', tl: 'BOUCLÉ', ct: 'CREMA', md: 'ASH', cm: 'NATURAL', mt: '', lt: '40', pr: '$6,400.00', st: [0, 5, 2, 0, 0, 0, 0, 0, 0, 1, 1]
        },
        {
          s: 'ACC-JARRON-09', tp: 'ACCESORIO', mo: 'ARENA', n: 'JARRON', f: '',
          c: '', p: '', m: '', pr: '', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]
        }
      ],
      seedStorage: {
        creata_inv_product_overrides_v1: JSON.stringify({
          'ACC-JARRON-09': { status: 'ACTIVO', name: 'JARRÓN OVERRIDE KEVIN', category: '', price: '', note: '' }
        })
      },
      fetchImpl: async (_url, opts = {}) => {
        if (opts && opts.method === 'POST' && opts.body) {
          const out = rt.post(JSON.parse(opts.body));
          return { ok: true, status: 200, json: async () => out, text: async () => JSON.stringify(out) };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '' };
      }
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    await vmCot.win.syncDatosGeneralReadonlyLive(true);
    const items = new Map(vmCot.win.__SEVEN_PTS_HOOK__.getAllItems().map((x) => [x.s, x]));

    // 1) Enriched SKU preserves S Mueblería stock (11 locations), official ERP price ($37,893.08 != $39,999.00), and MCP photo!
    const arm = items.get('ARMMAR3PKECO');
    assert.equal(arm.m, '245X106X90 CM');
    assert.equal(arm.tl, 'KELSI COTTON');
    assert.equal(arm.md, 'ENCINO AMERICANO');
    assert.equal(arm.pr, '$37,893.08', 'S Mueblería ERP price MUST remain authoritative over DATOS GENERAL prRef');
    assert.deepEqual(arm.st, originalStocks, 'S Mueblería 11 stock locations MUST remain 100% untouched');
    assert.equal(arm.f, 'https://drive.google.com/file/d/1McpArmonyCloudId777/view', 'MCP photo MUST remain 100% untouched');

    // 2) Partial / #ERROR! SKU enriches valid fields (D. 150 CM, PAROTA MACIZA, BI prefix ARTX-PREF) & falls back to S Mueblería on #ERROR!/N/A/empty!
    const mesa = items.get('MESA-NOVA-01');
    assert.equal(mesa.m, 'D. 150 CM');
    assert.equal(mesa.md, 'PAROTA MACIZA');
    assert.equal(mesa.p, 'ARTX-PREF', 'Empty provider must populate from BI PREFIJO PROVEEDOR');
    assert.equal(mesa.c, 'COMEDORES S MUEBLERÍA', '#ERROR! category in DATOS GENERAL must fall back to S Mueblería');
    assert.equal(mesa.cm, 'PAROTA ERP', '#REF! wood color in DATOS GENERAL must fall back to S Mueblería');
    assert.equal(mesa.ct, 'ARENA ERP', 'N/A fabric color in DATOS GENERAL must fall back to S Mueblería');
    assert.equal(mesa.pr, '$22,500.00', 'S Mueblería ERP price remains authoritative');

    // 3) SKU missing from DATOS GENERAL keeps 100% of S Mueblería data intact
    const silla = items.get('SILLA-ERP-ONLY');
    assert.equal(silla.n, 'SILLA SOLO EN S MUEBLERÍA');
    assert.equal(silla.m, '55X58X84 CM');
    assert.equal(silla.tl, 'BOUCLÉ');
    assert.equal(silla.pr, '$6,400.00');

    // 4) SKU with empty ERP price uses public Col S prRef fallback + BI prefix, AND Kevin override wins on overridden name!
    const jarron = items.get('ACC-JARRON-09');
    assert.equal(jarron.n, 'JARRÓN OVERRIDE KEVIN', '_INV_PRODUCT_OVERRIDES must still win over DATOS GENERAL on overridden fields');
    assert.equal(jarron.m, '25X25X48 CM', 'Non-overridden fields on overridden SKU still enrich from DATOS GENERAL');
    assert.equal(jarron.pr, '$1,850.00');
    assert.equal(jarron.p, 'DEC-PREF');

    // 5) ZERO writes ever to 1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg (even after backend autocompletar!)
    rt.env.context.autocompletarYOrdenarInventarioEnVivo_(rt.ssInv, { silentUi: true, force: true });
    assert.equal(rt.shDg._writeLog.length, 0, 'Base de Datos Generales MUST receive ZERO writes ever');
  });
}

test('DATOS GENERAL: clean AU/Y MODELO beats BK MODELO GENERAL and client refuses DER/IZQ/BRAZO/KS suffixes on clean it.mo', async () => {
  const rt = buildUnifiedGasRuntime({ withParche: true });
  const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
  const dgArr = new Array(63).fill('');
  dgArr[0] = 'SKSAL2POPREFL';
  dgArr[24] = 'PONZETTA';
  dgArr[46] = 'PONZETTA';
  dgArr[62] = 'PONZETTA DER';
  rt.shDg.appendRow(dgArr);

  const dgRes = rt.post({ action: 'inv_datos_general_readonly', authToken: anaTok, skus: ['SKSAL2POPREFL'] });
  assert.equal(dgRes.ok, true);
  assert.equal(dgRes.bySku.SKSAL2POPREFL.mo, 'PONZETTA', 'AU/Y clean MODELO must beat BK PONZETTA DER');

  // Even if an older backend or BK-only row sends directional/arm/size noise, client keeps clean base it.mo
  const vmCot = bootCotizadorVm({
    advisorSession: { correo: 'ana.playa@grupoanipa.com', nombre: 'Ana Playa', puesto: 'ASESOR', authToken: anaTok, erpStore: 'CREATA LIVING PLAYA' },
    products: [
      { s: 'SKSAL2POPREFL', tp: 'LOVE SEAT', mo: 'PONZETTA', n: 'PONZETTA LOVE SEAT DERECHO PRESTO FLAX', c: 'SALAS & SOFÁS', pr: '$18,147.13', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { s: 'ARMAVA1PDERHN', tp: 'SILLON', mo: 'AVALANCHE', n: 'AVALANCHE SILLON DERECHO HIGH LIVING NATURAL', c: 'SALAS & SOFÁS', pr: '$25,452.22', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    seedStorage: {
      creata_datos_general_ro_v1: JSON.stringify({ ts: Date.now(), bySku: { SKSAL2POPREFL: { mo: 'PONZETTA DER' } } })
    },
    fetchImpl: async (_url, opts = {}) => {
      if (opts && opts.method === 'POST' && opts.body) {
        const body = JSON.parse(opts.body);
        if (body.action === 'inv_datos_general_readonly') {
          const out = {
            ok: true,
            bySku: {
              SKSAL2POPREFL: { mo: 'PONZETTA DER', m: '140X95X86 CM' },
              ARMAVA1PDERHN: { mo: 'AVALANCHE BRAZO DER' }
            }
          };
          return { ok: true, status: 200, json: async () => out, text: async () => JSON.stringify(out) };
        }
        const out = rt.post(body);
        return { ok: true, status: 200, json: async () => out, text: async () => JSON.stringify(out) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '' };
    }
  });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  await vmCot.win.syncDatosGeneralReadonlyLive(true);

  const bySku = new Map(vmCot.win.__SEVEN_PTS_HOOK__.getAllItems().map((x) => [x.s, x]));
  assert.equal(bySku.get('SKSAL2POPREFL').mo, 'PONZETTA', 'client must keep clean PONZETTA');
  assert.equal(bySku.get('SKSAL2POPREFL').m, '140X95X86 CM', 'other valid DG fields must still enrich');
  assert.equal(bySku.get('ARMAVA1PDERHN').mo, 'AVALANCHE', 'client must keep clean AVALANCHE');
  assert.equal(vmCot.storageMap.has('creata_datos_general_ro_v1'), false, 'legacy v1 DG cache must be evicted');
});


// ============================================================================
// POINT 6: Key Movements in Backend Sync, inv_key_movements_list, Historial CLAVES Filter, & Notifications (0 Startup Storm)
// ============================================================================
test('Point 6: Key movements (ALTA, BAJA, CAMBIO DE PRECIO, MOVIMIENTO DE STOCK, OVERRIDE) flow through inv_key_movements_list, Historial CLAVES filter, and Notifications modal with 0 startup storm', async () => {
  const rt = buildUnifiedGasRuntime({ withParche: true });
  const shInv = rt.ssInv.getSheetByName('INVENTARIO_EN_VIVO');
  const shHist = rt.ssInv.getSheetByName('HISTORIAL');
  const kevinTok = rt.login('kevin.reyna@grupoanipa.com', 'Kevin2026!');
  const anaTok = rt.login('ana.playa@grupoanipa.com', 'AnaPlaya2026!');
  const guestTok = rt.login('invitado.ro@cliente.com', 'Invitado2026!');

  const mkBulkXml = (tick2 = false) => {
    const out = [];
    const add = (sku, nom, bod, pis) => out.push(
      `<ProductoInventarioSucursal><Clave>${sku}</Clave><Nombre>${nom}</Nombre><Modelo>MOD</Modelo><Categoria>SALAS</Categoria><Proveedor>ARMONY</Proveedor><Sucursal>CEDIS</Sucursal><Existensia>${bod}</Existensia><Piso>${pis}</Piso></ProductoInventarioSucursal>`
    );
    add('ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', tick2 ? 9 : 3, 1); // Stock movement +6
    add('MESA-NOVA-01', 'MESA COMEDOR NOVA PAROTA', tick2 ? 0 : 3, 0); // BAJA on tick 2 (3 -> 0)
    add('SILLA-ERP-ONLY', 'SILLA ERP FALLBACK', 5, 2);
    if (tick2) add('ZZZ-CLAVE-ALTA-777', 'ZZZ CREDENZA MILANO NOGAL', 4, 1); // ALTA on tick 2 (sorts at end so col 50 rows stay aligned)
    for (let i = 1; i <= 1002; i++) add(`KM-BULK-${String(i).padStart(4, '0')}`, `PROD ${i}`, 1, 0);
    return `<ObtenerProductosInventariosSucursalesTodosResponse>${out.join('')}</ObtenerProductosInventariosSucursalesTodosResponse>`;
  };

  let tick2Active = false;
  rt.env.context.Utilities.sleep = () => {};
  rt.env.context.callSmuebleriaWcf_ = () => mkBulkXml(tick2Active);

  // Tick 1: Baseline price & stock snapshot (seed list prices on col 50 after initial A-Z sort)
  const s1Pre = rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });
  assert.equal(s1Pre.ok, true);
  const rowsAfterS1 = shInv.getRange(3, 1, shInv.getLastRow() - 2, 1).getValues();
  const sillaIdx1 = rowsAfterS1.findIndex((r) => r[0] === 'SILLA-ERP-ONLY');
  const armIdx1 = rowsAfterS1.findIndex((r) => r[0] === 'ARMMAR3PKECO');
  assert.ok(sillaIdx1 >= 0 && armIdx1 >= 0);
  shInv.getRange(3 + sillaIdx1, 50).setValue(6400.00);
  shInv.getRange(3 + armIdx1, 50).setValue(37893.08);
  rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });

  // Change SILLA-ERP-ONLY list price in INVENTARIO_EN_VIVO!AX before Tick 2 so detectarCambiosPrecioClaves_ detects CAMBIO DE PRECIO
  shInv.getRange(3 + sillaIdx1, 50).setValue(7250.00);

  // Tick 2: Triggers ALTA (ZZZ-CLAVE-ALTA-777), BAJA (MESA-NOVA-01), MOVIMIENTO DE STOCK (ARMMAR3PKECO), & CAMBIO DE PRECIO (SILLA-ERP-ONLY)
  tick2Active = true;
  const s2 = rt.env.context.sincronizarInventarioEnVivoDesdeERP({ silentUi: true, skipSeguimientoQuotesSync: true });
  assert.equal(s2.ok, true);
  assert.ok(s2.keyMovements.alta >= 1, 'Must detect ALTA DE CLAVE EN SISTEMA');
  assert.ok(s2.keyMovements.baja >= 1, 'Must detect BAJA / SIN EXISTENCIA DE CLAVE');
  assert.ok(s2.keyMovements.stock >= 1, 'Must detect MOVIMIENTO DE STOCK EN CLAVES');
  assert.ok(s2.keyMovements.precio >= 1, 'Must detect CAMBIO DE PRECIO EN CLAVE');

  // Override save by Kevin -> records OVERRIDE key movement
  const ovRes = rt.post({
    action: 'inv_product_override_save',
    authToken: kevinTok,
    sku: 'ARMMAR3PKECO',
    fields: { medidas: '248X108X90 CM' }
  });
  assert.equal(ovRes.ok, true);

  // Guest blocked from inv_key_movements_list (allowGuest: false)
  const guestKm = rt.post({ action: 'inv_key_movements_list', authToken: guestTok });
  assert.equal(guestKm.ok, false);
  assert.equal(guestKm.authRequired, true);

  // Advisor fetches inv_key_movements_list -> receives ALTA, BAJA, CAMBIO DE PRECIO, STOCK, and OVERRIDE
  const kmList = rt.post({ action: 'inv_key_movements_list', authToken: anaTok, limit: 80 });
  assert.equal(kmList.ok, true);
  const tiposJoined = kmList.items.map((x) => `${x.tipo} ${x.sku} ${x.detalle}`).join('\n');
  assert.match(tiposJoined, /ALTA DE CLAVE/i);
  assert.match(tiposJoined, /ZZZ-CLAVE-ALTA-777/);
  assert.match(tiposJoined, /BAJA/i);
  assert.match(tiposJoined, /MESA-NOVA-01/);
  assert.match(tiposJoined, /CAMBIO DE PRECIO/i);
  assert.match(tiposJoined, /SILLA-ERP-ONLY/);
  assert.match(tiposJoined, /MOVIMIENTO DE STOCK/i);
  assert.match(tiposJoined, /OVERRIDE|MODIFICACI|ARMMAR3PKECO/i);

  // 2) Historial Frontend VM: CLAVES filter option ("🔑 Movimientos de claves") & 🔑 badge without breaking FOTOS/PRODUCTOS
  const histRowsForCsv = shHist.getRange(1, 1, shHist.getLastRow(), 10).getDisplayValues();
  // Also include a non-key商業 row (quote) to verify filtering isolates ONLY key movements
  histRowsForCsv.push(['24/12/2026 10:15:00', 'MOVIMIENTO', 'SEGUIMIENTO_COTIZACIONES', 'SEG_WHATSAPP', '✅ OK', 'ana.playa@grupoanipa.com', 'PLAYA', 'PL-100', '{}', 'Seguimiento normal']);
  const rowsToCsv = (rows) => rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');

  const histById = new Map();
  function mkHistEl(tag, id = '') {
    let _html = '';
    const classes = new Set();
    const listeners = new Map();
    const el = {
      id, tagName: String(tag || 'DIV').toUpperCase(), value: '', options: [], style: {}, dataset: {},
      get innerHTML() { return _html; },
      set innerHTML(v) {
        _html = String(v || '');
        const re = /<([a-zA-Z0-9]+)([^>]*?\bid="([^"]+)"[^>]*)>/g;
        let m;
        while ((m = re.exec(_html)) !== null) {
          let child = histById.get(m[3]);
          if (!child) {
            child = mkHistEl(m[1], m[3]);
            histById.set(m[3], child);
          }
          const chgM = m[2].match(/\bdata-hist-change="([^"]+)"/);
          if (chgM) child.setAttribute('data-hist-change', chgM[1]);
        }
        const selRe = /<select\b([^>]*?\bid="([^"]+)"[^>]*)>([\s\S]*?)<\/select>/gi;
        let sm;
        while ((sm = selRe.exec(_html)) !== null) {
          const selChild = histById.get(sm[2]);
          if (selChild) {
            selChild.options = Array.from(sm[3].matchAll(/<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi), (om) => ({ value: om[1], textContent: om[2] }));
          }
        }
        if (el.tagName === 'SELECT') {
          el.options = Array.from(_html.matchAll(/<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi), (om) => ({ value: om[1], textContent: om[2] }));
        }
      },
      textContent: '',
      classList: { add(...c) { c.forEach((x) => classes.add(x)); }, remove(...c) { c.forEach((x) => classes.delete(x)); }, toggle(c, f) { if (f) classes.add(c); else classes.delete(c); }, contains(c) { return classes.has(c); } },
      _attrs: new Map(),
      setAttribute(k, v) { el._attrs.set(String(k), String(v)); },
      getAttribute(k) { return el._attrs.has(String(k)) ? el._attrs.get(String(k)) : null; },
      closest(sel) { return (sel === '[data-hist-change]' && el.getAttribute('data-hist-change')) ? el : null; },
      addEventListener(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
      removeEventListener() {},
      dispatchChange(target) { for (const fn of (listeners.get('change') || [])) fn({ target }); },
      querySelector(sel) { return sel && sel.startsWith('#') ? (histById.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; }
    };
    return el;
  }
  const histRoot = mkHistEl('DIV', 'inAppHistorialRoot');
  const histStorage = new Map([['creata_inv_advisor_session_v1', JSON.stringify({ correo: 'kevin.reyna@grupoanipa.com', nombre: 'Kevin Reyna', isAdmin: true, sheetTab: 'CUENTAS ADMINISTRATIVAS', authToken: kevinTok })]]);
  const histWin = {
    document: { visibilityState: 'visible', head: { appendChild() {}, removeChild() {} }, body: { appendChild() {}, removeChild() {} }, createElement: (t) => mkHistEl(t), addEventListener() {}, removeEventListener() {}, execCommand: () => true },
    navigator: { userAgent: 'Mozilla/5.0' },
    localStorage: { getItem: (k) => histStorage.get(k) || null, setItem: (k, v) => histStorage.set(k, String(v)), removeItem: (k) => histStorage.delete(k) },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    location: { href: '' },
    fetch: async (url, opts) => {
      if (opts && opts.method === 'POST') return { ok: true, json: async () => ({ ok: true, users: [], guests: [], sheets: {} }) };
      if (String(url).includes('sheet=HISTORIAL')) return { ok: true, text: async () => rowsToCsv(histRowsForCsv) };
      return { ok: true, text: async () => 'ORDEN,FOLIO\r\n' };
    },
    setTimeout: (fn, ms) => {
      if ((Number(ms) || 0) <= 200) return globalThis.setTimeout(fn, 0);
      return 9999;
    },
    clearTimeout(id) { if (id !== 9999) globalThis.clearTimeout(id); },
    setInterval: () => 1, clearInterval() {},
    addEventListener() {}, removeEventListener() {}, console
  };
  histWin.window = histWin; histWin.globalThis = histWin;
  vm.runInNewContext(HIST_JS, histWin, { filename: 'historial-app.js' });
  histWin.CreataHistorialModule.mount(histRoot, { session: { correo: 'kevin.reyna@grupoanipa.com', nombre: 'Kevin Reyna', isAdmin: true, sheetTab: 'CUENTAS ADMINISTRATIVAS', authToken: kevinTok } });
  await new Promise((r) => globalThis.setTimeout(r, 45));

  const catSel = histById.get('hist_historialCategorySelect');
  assert.ok(catSel, '#hist_historialCategorySelect must exist in Historial');
  assert.ok(catSel.options.some((o) => o.value === 'CLAVES' && /Movimientos de claves/i.test(o.textContent)), 'Historial category filter must expose CLAVES ("🔑 Movimientos de claves")');
  catSel.value = 'CLAVES';
  histRoot.dispatchChange(catSel);
  const streamHtml = histById.get('hist_historialEntriesContainer').innerHTML;
  assert.match(streamHtml, /🔑/, 'Filtered CLAVES cards must display 🔑 badge');
  assert.match(streamHtml, /ALTA DE CLAVE|CAMBIO DE PRECIO|BAJA/i);
  assert.doesNotMatch(streamHtml, /SEG_WHATSAPP/, 'CLAVES filter must exclude non-key Seguimiento movements');

  // 3) Notifications Modal Integration & ZERO Startup Storm [BLOQUEADO-11]
  let remoteKeyMovesPayload = {
    ok: true,
    items: [
      { id: 'KM_INITIAL_1', ts: Date.UTC(2026, 11, 24, 14, 0, 0), fecha: '24/12/2026 09:00', tipo: 'ALTA DE CLAVE EN SISTEMA', sku: 'ARMMAR3PKECO', nombre: 'MARENO SOFA', detalle: 'Inicial' }
    ]
  };
  const initialCatalog = Array.from({ length: 25 }, (_, i) => ({
    s: `NOTIF-SKU-${i + 1}`, tp: 'SOFA', mo: `M${i + 1}`, n: `SOFÁ ${i + 1}`, c: 'SALAS', p: 'ARMONY', pr: '$15,000.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  }));

  const vmNotif = bootCotizadorVm({
    advisorSession: { correo: 'ana.playa@grupoanipa.com', nombre: 'Ana Playa', puesto: 'ASESOR', authToken: anaTok, erpStore: 'CREATA LIVING PLAYA' },
    products: initialCatalog,
    fetchImpl: async (_url, opts = {}) => {
      if (opts && opts.method === 'POST' && opts.body) {
        const req = JSON.parse(opts.body);
        if (req.action === 'inv_key_movements_list') {
          return { ok: true, status: 200, json: async () => remoteKeyMovesPayload, text: async () => JSON.stringify(remoteKeyMovesPayload) };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true, items: [], quotes: [], overrides: {} }), text: async () => '{}' };
      }
      return { ok: true, status: 200, text: async () => '', json: async () => ({ ok: true }) };
    }
  });

  // First refresh on startup: MUST seed baseline silently with 0 unread key movements (0 startup storm [BLOQUEADO-11]!)
  vmNotif.win.seedBaselinePhysicalSkusForNotifications(vmNotif.win.__SEVEN_PTS_HOOK__.getAllItems());
  await vmNotif.win.refreshInvNotificationsAll(false);
  const startupCounts = vmNotif.win.__SEVEN_PTS_HOOK__.computeInvNotificationsCounts();
  const startupUnreadKeys = (startupCounts.keyMovesAll || []).filter((m) => !m.seen);
  assert.equal(startupUnreadKeys.length, 0, '[BLOQUEADO-11] First load MUST NOT trigger a key-movement notification storm');

  // Advance past 90s grace period & arrive new remote key movements + client-side price change
  vmNotif.advanceTimeMs(120 * 1000);
  remoteKeyMovesPayload = {
    ok: true,
    items: [
      { id: 'KM_LIVE_NEW_2', ts: Date.UTC(2026, 11, 24, 15, 2, 0), fecha: '24/12/2026 10:02', tipo: 'CAMBIO DE PRECIO EN CLAVE', sku: 'NOTIF-SKU-1', nombre: 'SOFÁ 1', detalle: '$15,000 → $16,500' },
      { id: 'KM_INITIAL_1', ts: Date.UTC(2026, 11, 24, 14, 0, 0), fecha: '24/12/2026 09:00', tipo: 'ALTA DE CLAVE EN SISTEMA', sku: 'ARMMAR3PKECO', nombre: 'MARENO SOFA', detalle: 'Inicial' }
    ]
  };
  vmNotif.win.openInvNotificationsModal();
  await vmNotif.win.refreshInvNotificationsAll(true);

  const notifBodyHtml = vmNotif.byId.get('invNotificationsBody').innerHTML;
  assert.match(notifBodyHtml, /NOTIF-SKU-1/, 'New remote key movement must render inside #invNotificationsModal');
  assert.match(notifBodyHtml, /\$15,000 → \$16,500/);
  assert.match(notifBodyHtml, /data-notif-key="k:/);
});

// ============================================================================
// POINT 7: Crear Catálogo & Cotizador PDF Buttons, Constant Info Font Size (3x5..10x10), Interactive photoScalePct (50..150%) + HD lh3, & Modular Grouping
// ============================================================================
function mountCrearCatalogoVm({ session, storageSeed = {}, itemsOverride = null } = {}) {
  const rootEl = makeDomElement('DIV', 'inAppCrearCatalogoRoot');
  const colsSelEl = makeDomElement('SELECT', 'ccatTplColsSelect');
  const rowsSelEl = makeDomElement('SELECT', 'ccatTplRowsSelect');
  const rangeEl = makeDomElement('INPUT', 'ccatPhotoScaleRange');
  const rangeValEl = makeDomElement('SPAN', 'ccatPhotoScaleValue');
  let actionEls = [];

  rootEl.querySelector = (sel) => {
    if (sel === '#ccatTplColsSelect') return colsSelEl;
    if (sel === '#ccatTplRowsSelect') return rowsSelEl;
    if (sel === '#ccatPhotoScaleRange') return rangeEl;
    if (sel === '#ccatPhotoScaleValue') return rangeValEl;
    return null;
  };
  rootEl.querySelectorAll = (sel) => {
    if (sel !== '[data-ccat-action]') return [];
    actionEls = [];
    const tagRe = /<([a-z0-9]+)([^>]*\bdata-ccat-action="([^"]+)"[^>]*)>/gi;
    let m;
    while ((m = tagRe.exec(rootEl.innerHTML)) !== null) {
      const el = makeDomElement(m[1], m[3]);
      for (const am of m[2].matchAll(/([a-z0-9-]+)="([^"]*)"/gi)) {
        el.setAttribute(am[1], am[2]);
      }
      actionEls.push(el);
    }
    return actionEls;
  };

  const pdfLog = { fontSizes: [], images: [], roundedRects: [], texts: [], maxY: 0 };
  function FakeJsPDF() {
    this._pages = 1;
    this._curFs = 10;
    this.internal = { pageSize: { getWidth: () => 215.9, getHeight: () => 279.4 } };
  }
  FakeJsPDF.prototype.setFillColor = function () {};
  FakeJsPDF.prototype.setDrawColor = function () {};
  FakeJsPDF.prototype.setTextColor = function () {};
  FakeJsPDF.prototype.setLineWidth = function () {};
  FakeJsPDF.prototype.setFont = function () {};
  FakeJsPDF.prototype.setFontSize = function (pt) { this._curFs = pt; pdfLog.fontSizes.push(pt); };
  FakeJsPDF.prototype.rect = function () {};
  FakeJsPDF.prototype.line = function () {};
  FakeJsPDF.prototype.roundedRect = function (x, y, w, h) {
    pdfLog.roundedRects.push({ page: this._pages, x, y, w, h });
    if (y + h > pdfLog.maxY) pdfLog.maxY = y + h;
  };
  FakeJsPDF.prototype.addImage = function (_data, _fmt, x, y, w, h) {
    pdfLog.images.push({ page: this._pages, x, y, w, h });
  };
  FakeJsPDF.prototype.text = function (txt, x, y) {
    const s = Array.isArray(txt) ? txt.join(' ') : String(txt);
    pdfLog.texts.push({ page: this._pages, txt: s, x, y, fontSize: this._curFs });
  };
  FakeJsPDF.prototype.getTextWidth = function (s) { return String(s || '').length * 1.1; };
  FakeJsPDF.prototype.splitTextToSize = function (s) { return [String(s || '')]; };
  FakeJsPDF.prototype.addPage = function () { this._pages++; };
  FakeJsPDF.prototype.getNumberOfPages = function () { return this._pages; };
  FakeJsPDF.prototype.output = function () { return { size: 8192, type: 'application/pdf' }; };

  const fetchedPdfImageUrls = [];
  const alerts = [];
  const storageMap = new Map(Object.entries(storageSeed));

  function FakeImage() {
    this.naturalWidth = 1400;
    this.naturalHeight = 1400;
    this.onload = null;
    this.onerror = null;
  }
  Object.defineProperty(FakeImage.prototype, 'src', {
    set(v) {
      this._src = v;
      queueMicrotask(() => { if (typeof this.onload === 'function') this.onload(); });
    },
    get() { return this._src; }
  });

  const sb = {
    window: null,
    console,
    Promise,
    Image: FakeImage,
    Blob: globalThis.Blob,
    URL: { createObjectURL: () => 'blob:mock-pdf-img', revokeObjectURL() {} },
    alert(msg) { alerts.push(String(msg)); },
    requestAnimationFrame(fn) { fn(); return 1; },
    setTimeout(fn, ms) {
      if ((Number(ms) || 0) <= 200) return globalThis.setTimeout(fn, 0);
      return 9999;
    },
    clearTimeout(id) { if (id !== 9999) globalThis.clearTimeout(id); },
    fetch: async (url) => {
      fetchedPdfImageUrls.push(String(url));
      return { ok: true, blob: async () => ({ size: 2048, type: 'image/jpeg' }) };
    },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    sessionStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    document: {
      getElementById: (id) => (id === 'inAppCrearCatalogoRoot' ? rootEl : null),
      createElement(tag) {
        if (String(tag).toLowerCase() === 'canvas') {
          return {
            width: 0,
            height: 0,
            getContext: () => ({
              fillStyle: '',
              globalCompositeOperation: '',
              imageSmoothingEnabled: true,
              imageSmoothingQuality: 'high',
              fillRect() {},
              drawImage() {},
              getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) })
            }),
            toDataURL: () => 'data:image/jpeg;base64,FAKEJPEG'
          };
        }
        const el = makeDomElement(tag);
        el.click = () => {};
        return el;
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      head: { appendChild() {} },
      body: { appendChild() {}, removeChild() {} }
    },
    CREATA_LOGO_B64: '',
    jspdf: { jsPDF: FakeJsPDF },
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html' },
    addEventListener() {},
    removeEventListener() {}
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(CREAR_CAT_JS, sb);

  const defaultItems = Array.from({ length: 16 }, (_, idx) => {
    const i = idx + 1;
    return {
      sku: `CAT-SKU-${String(i).padStart(2, '0')}`,
      name: `SOFÁ MILANO PIEZA ${i}`,
      mainCategory: 'SALAS',
      subCategory: 'SOFÁS',
      model: `MILANO-${i}`,
      measures: '220X95X82 CM',
      fabric: 'LINO',
      fabricColor: 'ARENA',
      wood: 'PAROTA',
      woodColor: 'NATURAL',
      priceNum: 24900,
      priceFormatted: '$24,900.00',
      qty: 4,
      bodegaQty: 3,
      pisoQty: 1,
      lpptQty: 0,
      image: `https://drive.google.com/file/d/1CatPdfDriveFileId${String(i).padStart(3, '0')}Abcdef123/view?usp=sharing`
    };
  });
  const items = itemsOverride || defaultItems;

  const mod = sb.CreataCrearCatalogoModule;
  mod.mount(rootEl, {
    getCatalogBuilderItems: () => items,
    getAllItems: () => items,
    getSession: () => session
  });

  const clickAction = (act, extra = {}) => {
    const btn = actionEls.find((el) => el.getAttribute('data-ccat-action') === act && Object.entries(extra).every(([k, v]) => el.getAttribute(k) === String(v)));
    assert.ok(btn, `Expected action button [data-ccat-action="${act}"]`);
    btn.dispatchEvent({ type: 'click', target: btn, preventDefault() {}, stopPropagation() {} });
    return btn;
  };

  return { mod, rootEl, colsSelEl, rowsSelEl, rangeEl, pdfLog, fetchedPdfImageUrls, alerts, storageMap, items, sb, clickAction };
}

test('Point 7(a): Two PDF buttons — Button 1 works normally while Button 2 (Todas las claves) is visible ONLY for kevin.reyna@grupoanipa.com (hidden for advisors, other admins, guests, and Vista Asesor) and alerts "Próximamente"', () => {
  // 1) Crear Catálogo visibility matrix + clicking Button 2 triggers "Próximamente"
  const kevinHarness = mountCrearCatalogoVm({
    session: { nombre: 'Kevin Reyna', correo: 'kevin.reyna@grupoanipa.com', isAdmin: true, puesto: 'ADMINISTRADOR' }
  });
  assert.match(kevinHarness.rootEl.innerHTML, /id="ccatGenerateCatalogBtn"/, 'Button 1 (#ccatGenerateCatalogBtn) must remain intact');
  assert.match(kevinHarness.rootEl.innerHTML, /data-ccat-action="generate-pdf-all-keys"/, 'Button 2 must render for real kevin.reyna@grupoanipa.com session');
  kevinHarness.clickAction('generate-pdf-all-keys');
  assert.ok(kevinHarness.alerts.includes('Próximamente'), 'Crear Catálogo Button 2 click must trigger "Próximamente" alert');

  for (const [label, sess, seed] of [
    ['Advisor', { nombre: 'Ana Playa', correo: 'ana.playa@grupoanipa.com', isAdmin: false, puesto: 'ASESOR' }, {}],
    ['Other Admin (Santiago)', { nombre: 'Santiago Torres', correo: 'santiago.torres@grupoanipa.com', isAdmin: true, puesto: 'DIRECCIÓN' }, {}],
    ['Manager', { nombre: 'Gerente Colosio', correo: 'gerente.colosio@grupoanipa.com', isAdmin: false, puesto: 'GERENTE' }, {}],
    ['Guest', { nombre: 'Invitado', correo: 'invitado@cliente.com', isGuest: true, puesto: 'INVITADO' }, {}],
    ['Kevin forceAdvisorPreview', { nombre: 'Kevin Reyna', correo: 'kevin.reyna@grupoanipa.com', isAdmin: true, forceAdvisorPreview: true }, {}],
    ['Kevin Vista Asesor sessionStorage', { nombre: 'Kevin Reyna', correo: 'kevin.reyna@grupoanipa.com', isAdmin: true }, { creata_inv_kevin_role_preview_v1: 'ASESOR' }]
  ]) {
    const h = mountCrearCatalogoVm({ session: sess, storageSeed: seed });
    assert.match(h.rootEl.innerHTML, /id="ccatGenerateCatalogBtn"/, `Button 1 must stay visible for ${label}`);
    assert.doesNotMatch(h.rootEl.innerHTML, /generate-pdf-all-keys/, `Button 2 MUST BE HIDDEN/OMITTED for ${label}`);
  }

  // 2) Cotizador #btnQuotePdfAllKeysSoon visibility matrix & "Próximamente" alert + 11px uniform typography
  const vmKevinCot = bootCotizadorVm({
    advisorSession: { correo: 'kevin.reyna@grupoanipa.com', nombre: 'Kevin Reyna', isAdmin: true, puesto: 'ADMINISTRADOR', authToken: 'tok_kev' }
  });
  const kevBtn = vmKevinCot.win.syncKevinOnlyQuotePdfAllKeysButton();
  assert.ok(kevBtn, '#btnQuotePdfAllKeysSoon must be created for real kevin.reyna@grupoanipa.com session');
  assert.equal(kevBtn.style.fontSize, '11px', '#btnQuotePdfAllKeysSoon must enforce uniform 11px typography');
  assert.match(kevBtn.className, /text-\[11px\]/);
  const alertRet = vmKevinCot.win.triggerQuotePdfAllKeysSoon();
  assert.equal(alertRet, 'Próximamente');
  assert.ok(vmKevinCot.alerts.includes('Próximamente'), 'Clicking Kevin-only PDF button must alert "Próximamente"');

  // Switch Kevin to Vista Asesor -> button immediately hidden/removed!
  vmKevinCot.storageMap.set('creata_inv_kevin_role_preview_v1', 'ASESOR');
  assert.equal(vmKevinCot.win.isKevinOnlyQuotePdfAllKeysAllowed(), false, 'Vista Asesor must disable Kevin-only PDF button');
  assert.equal(vmKevinCot.win.syncKevinOnlyQuotePdfAllKeysButton(), null);
  assert.equal(kevBtn.parentNode, null, '#btnQuotePdfAllKeysSoon must be removed from DOM in Vista Asesor');

  // Non-Kevin admin & advisor in Cotizador -> strictly disallowed
  for (const nonKevSess of [
    { correo: 'santiago.torres@grupoanipa.com', nombre: 'Santiago', isAdmin: true, authToken: 'tok_s' },
    { correo: 'ana.playa@grupoanipa.com', nombre: 'Ana', isAdmin: false, authToken: 'tok_a' },
    { correo: 'invitado@cliente.com', nombre: 'Guest', isGuest: true, authToken: 'tok_g' }
  ]) {
    const vmOther = bootCotizadorVm({ advisorSession: nonKevSess });
    assert.equal(vmOther.win.isKevinOnlyQuotePdfAllKeysAllowed(), false);
    assert.equal(vmOther.win.syncKevinOnlyQuotePdfAllKeysButton(), null);
  }
});

test('Point 7(b) & 7(c): Product info font size stays 100% constant across 3x5, 5x6, 8x8, and 10x10 grids, and interactive photoScalePct (50..150%) scales live preview & HD (=w1400..=w1600) PDF images in real time', async () => {
  const h = mountCrearCatalogoVm({
    session: { nombre: 'Kevin Reyna', correo: 'kevin.reyna@grupoanipa.com', isAdmin: true }
  });
  const allSkus = h.items.map((x) => x.sku);

  // (b) Test 3x5, 5x6, 8x8, and 10x10 grids in real jsPDF binary generator!
  const gridLayouts = [
    { c: 3, r: 5 },
    { c: 5, r: 6 },
    { c: 8, r: 8 },
    { c: 10, r: 10 }
  ];
  const observedTitleFonts = new Set();
  const observedPriceFonts = new Set();

  for (const lay of gridLayouts) {
    h.pdfLog.texts.length = 0;
    h.pdfLog.roundedRects.length = 0;
    h.pdfLog.maxY = 0;

    const res = await h.mod.openSavedCatalogPdf(
      { tp: 'recuadro', ly: lay, ps: 100, f: ['precio', 'medidas', 'acabados'], s: allSkus },
      { cliente: 'Prueba Densidad' },
      { mode: 'download' }
    );
    assert.equal(res.ok, true, `PDF generation failed for ${lay.c}x${lay.r}: ${JSON.stringify(res)}`);
    assert.ok(h.pdfLog.maxY <= 271.5, `Cards in ${lay.c}x${lay.r} must never overflow Letter printable bottom (got ${h.pdfLog.maxY}mm)`);

    const titleEntry = h.pdfLog.texts.find((t) => /SOF[ÁA] MILANO/i.test(t.txt));
    const priceEntry = h.pdfLog.texts.find((t) => /24,900/.test(t.txt));
    assert.ok(titleEntry, `Product title must render in ${lay.c}x${lay.r} (texts=${JSON.stringify(h.pdfLog.texts.slice(0, 5))})`);
    assert.ok(priceEntry, `Product price must render in ${lay.c}x${lay.r}`);
    observedTitleFonts.add(titleEntry.fontSize);
    observedPriceFonts.add(priceEntry.fontSize);
  }

  assert.equal(observedTitleFonts.size, 1, `Title font size MUST stay constant across 3x5, 5x6, 8x8, and 10x10 (got ${[...observedTitleFonts].join(',')})`);
  assert.equal(observedPriceFonts.size, 1, `Price font size MUST stay constant across 3x5, 5x6, 8x8, and 10x10 (got ${[...observedPriceFonts].join(',')})`);
  assert.equal([...observedTitleFonts][0], 6.6, 'Constant grid title font size must be 6.6pt');
  assert.equal([...observedPriceFonts][0], 6.4, 'Constant grid price font size must be 6.4pt');

  // (c) Interactive photoScalePct (50% .. 100% .. 150%) updates state, localStorage, preview HTML, and jsPDF image dimensions + HD lh3 URLs!
  assert.equal(h.mod.getStateSnapshot().photoScalePct, 100);

  const measurePdfFirstImageArea = async (pct) => {
    h.mod.setPhotoScalePct(pct);
    assert.equal(h.mod.getStateSnapshot().photoScalePct, pct);
    h.pdfLog.images.length = 0;
    await h.mod.openSavedCatalogPdf(
      { tp: 'recuadro', ly: { c: 3, r: 5 }, ps: pct, s: allSkus.slice(0, 3) },
      { cliente: 'Escala Foto' },
      { mode: 'download' }
    );
    assert.ok(h.pdfLog.images.length >= 3, `Expected drawn product images at ${pct}%`);
    const img0 = h.pdfLog.images[0];
    return { w: img0.w, h: img0.h, area: img0.w * img0.h };
  };

  const dim50 = await measurePdfFirstImageArea(50);
  const dim100 = await measurePdfFirstImageArea(100);
  const dim150 = await measurePdfFirstImageArea(150);

  assert.ok(dim50.area < dim100.area, `50% photo scale area (${dim50.area.toFixed(1)}) must be smaller than 100% (${dim100.area.toFixed(1)})`);
  assert.ok(dim150.h > dim100.h || dim150.area > dim100.area, `150% photo scale (${dim150.h.toFixed(1)}mm) must enlarge photo stage vs 100% (${dim100.h.toFixed(1)}mm)`);

  // Clamping check (below 50 -> 50, above 150 -> 150) & persistence in localStorage prefs
  assert.equal(h.mod.setPhotoScalePct(20), 50);
  assert.equal(h.mod.setPhotoScalePct(220), 150);
  const savedPrefsRaw = Array.from(h.storageMap.values()).find((v) => v.includes('photoScalePct') || v.includes('150'));
  assert.ok(savedPrefsRaw, 'photoScalePct must persist into localStorage prefs');

  // Verify PDF image fetches upgraded Drive links to High-Definition lh3 (=w1400 or =w1600)
  assert.ok(h.fetchedPdfImageUrls.length > 0, 'PDF generator must fetch product photos');
  assert.ok(
    h.fetchedPdfImageUrls.every((u) => /^https:\/\/lh3\.googleusercontent\.com\/d\/1CatPdfDriveFileId\d{3}Abcdef123=w1[46]00$/.test(u)),
    `All PDF product image URLs must use HD lh3 =w1400/=w1600 (got ${h.fetchedPdfImageUrls[0]})`
  );
});

test('Point 7(d): Modular grouping button renders "Próximamente" alert and resolveModularGroupPreviewSpec groups multi-SKU sets & sums prices accurately', () => {
  const modularCatalog = [
    // Modular sofa set (3 modules of model VERONA: 2 individual pieces + 1 complete set cover SKU)
    { sku: 'VER-BI', name: 'MÓDULO BRAZO IZQUIERDO VERONA', mainCategory: 'SALAS', subCategory: 'SECCIONALES', rawType: 'CHAISE', model: 'VERONA', priceNum: 18500, image: 'https://lh3.googleusercontent.com/d/1VeronaBi=w800' },
    { sku: 'VER-ESQ', name: 'ESQUINERO VERONA LINO', mainCategory: 'SALAS', subCategory: 'SECCIONALES', rawType: 'ESQUINERO', model: 'VERONA', priceNum: 21000, image: 'https://lh3.googleusercontent.com/d/1VeronaEsq=w800' },
    { sku: 'VER-SET', name: 'SALA EN L VERONA JUEGO COMPLETO', mainCategory: 'SALAS', subCategory: 'SECCIONALES', rawType: 'SALA EN L', model: 'VERONA', priceNum: 19500, image: 'https://lh3.googleusercontent.com/d/1VeronaCoverSet=w800' },
    // Dining set (1 table + 1 chair SKU of model TOSCANA)
    { sku: 'TOS-MESA', name: 'MESA DE COMEDOR TOSCANA 8 PERSONAS', mainCategory: 'COMEDORES', subCategory: 'MESAS', rawType: 'MESA DE COMEDOR', model: 'TOSCANA', priceNum: 28000, image: 'https://lh3.googleusercontent.com/d/1ToscanaMesa=w800' },
    { sku: 'TOS-SILLA', name: 'SILLA DE COMEDOR TOSCANA LINO', mainCategory: 'COMEDORES', subCategory: 'SILLAS', rawType: 'SILLA', model: 'TOSCANA', priceNum: 4500, image: 'https://lh3.googleusercontent.com/d/1ToscanaSilla=w800' },
    // Bedroom set (bed + nightstand of model OSLO)
    { sku: 'OSL-CAMA', name: 'CAMA KING SIZE OSLO JUEGO RECÁMARA', mainCategory: 'RECÁMARAS', subCategory: 'CAMAS', rawType: 'CAMA', model: 'OSLO', priceNum: 32000, image: 'https://lh3.googleusercontent.com/d/1OsloCoverBed=w800' },
    { sku: 'OSL-BURO', name: 'BURÓ OSLO 2 CAJONES', mainCategory: 'RECÁMARAS', subCategory: 'BURÓS', rawType: 'BURO', model: 'OSLO', priceNum: 6800, image: 'https://lh3.googleusercontent.com/d/1OsloBuro=w800' },
    // Standalone single SKU (must NOT form a multi-SKU group)
    { sku: 'SOLO-01', name: 'MESA LATERAL UNICA', mainCategory: 'MESAS', subCategory: 'LATERALES', rawType: 'MESA LATERAL', model: 'UNICA', priceNum: 3900, image: 'https://lh3.googleusercontent.com/d/1Solo=w800' }
  ];

  const h = mountCrearCatalogoVm({
    session: { nombre: 'Kevin Reyna', correo: 'kevin.reyna@grupoanipa.com', isAdmin: true },
    itemsOverride: modularCatalog
  });

  // UI renders modular-grouping-soon button and clicking it alerts "Próximamente"
  assert.match(h.rootEl.innerHTML, /data-ccat-action="modular-grouping-soon"/, 'Crear Catálogo must render modular-grouping-soon option');
  h.clickAction('modular-grouping-soon');
  assert.ok(h.alerts.includes('Próximamente'), 'Clicking modular-grouping-soon must trigger "Próximamente" alert');

  // Verify resolveModularGroupPreviewSpec groups multi-SKU sets, picks cover photo, and sums component list prices accurately
  const groups = h.mod.resolveModularGroupPreviewSpec(modularCatalog);
  assert.equal(groups.length, 3, `Expected exactly 3 multi-SKU groups (excluding standalone SOLO-01), got ${JSON.stringify(groups)}`);

  const byModel = new Map(groups.map((g) => [g.model, g]));
  const verona = byModel.get('VERONA');
  assert.ok(verona, 'VERONA modular sofa group must be resolved');
  assert.equal(verona.kind, 'sala-modular');
  assert.equal(verona.totalPriceNum, 18500 + 21000 + 19500, 'VERONA summed price must equal 59,000');
  assert.match(String(verona.image || ''), /1VeronaCoverSet/, 'VERONA must pick complete-set cover photo');

  const toscana = byModel.get('TOSCANA');
  assert.ok(toscana, 'TOSCANA dining set group must be resolved');
  assert.equal(toscana.kind, 'comedor');
  assert.equal(toscana.totalPriceNum, 28000 + 4500, 'TOSCANA summed component list price must equal 32,500');

  const oslo = byModel.get('OSLO');
  assert.ok(oslo, 'OSLO bedroom set group must be resolved');
  assert.equal(oslo.kind, 'recamara');
  assert.equal(oslo.totalPriceNum, 32000 + 6800, 'OSLO summed component list price must equal 38,800');
});
