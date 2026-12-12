import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const INV_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INV_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const BACK_NAV_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-back-nav.js'), 'utf8');
const GAS_MAIN = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');
const GAS_PARCHE = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs'), 'utf8');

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
      for (const fn of (listeners.get(e.type) || [])) fn.call(el, e);
    },
    appendChild(child) { child.parentNode = el; el.children.push(child); return child; },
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
    focus() { if (el._doc) el._doc.activeElement = el; },
    blur() {},
    select() {},
    scrollTo() {},
    scrollIntoView() {}
  };
  return el;
}

async function bootFrontend({ advisorSession, products, fetchImpl }) {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const storageMap = new Map();
  const nowMs = Date.UTC(2026, 11, 11, 20, 0, 0);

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
  const doc = {
    body,
    head,
    documentElement: makeFakeElement('HTML', ''),
    activeElement: body,
    visibilityState: 'visible',
    createElement(tag) {
      const el = makeFakeElement(tag);
      el._doc = doc;
      return el;
    },
    createDocumentFragment() {
      return { children: [], appendChild(c) { this.children.push(c); return c; } };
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

  let copiedText = '';
  const win = {
    document: doc,
    navigator: {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
      maxTouchPoints: 0,
      onLine: true,
      standalone: false,
      clipboard: { writeText: async (t) => { copiedText = String(t || ''); } }
    },
    localStorage: storage,
    sessionStorage: storage,
    location: {
      href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html',
      origin: 'https://ikerreyna3942-debug.github.io',
      pathname: '/MCP-REPOCITORIO/inventario.html',
      protocol: 'https:',
      search: '',
      hash: '',
      reload() {}
    },
    history: { state: null, pushState() {}, replaceState() {}, back() {} },
    innerWidth: 1280,
    innerHeight: 800,
    isSecureContext: true,
    CREATA_INV_DATA: products,
    CREATA_INV_META: {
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
    __CREATA_QUOTE_RETRY_DELAYS_MS: [0, 0],
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, ev || {});
      for (const fn of (winListeners.get(e.type) || [])) fn.call(win, e);
    },
    open() { return null; },
    scrollTo() {},
    alert() {},
    confirm() { return true; },
    fetch: fetchImpl,
    requestAnimationFrame(fn) { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms) {
      const n = Number(ms) || 0;
      // Avoid hanging tests on long timeouts (e.g. 65000ms AbortController timers), while letting retry delays run fast
      if (n <= 5000) return globalThis.setTimeout(fn, Math.min(n, 2));
      return 9999;
    },
    clearTimeout(id) { if (id !== 9999) globalThis.clearTimeout(id); },
    setInterval() { return 1; },
    clearInterval() {},
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    Blob,
    File,
    URL: Object.assign(function (u, b) { return new URL(u, b); }, {
      createObjectURL: () => 'blob:mock-url',
      revokeObjectURL: () => {}
    }),
    URLSearchParams,
    Date,
    AbortController,
    CSS: { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
    console
  };
  win.window = win;
  win.self = win;
  win.top = win;
  win.globalThis = win;

  const ctx = vm.createContext(win);
  vm.runInContext(BACK_NAV_JS, ctx, { filename: 'creata-back-nav.js' });
  vm.runInContext(INV_JS, ctx, { filename: 'inventario-app.js' });
  doc.dispatchEvent({ type: 'DOMContentLoaded' });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  return { win, byId, getCopiedText: () => copiedText };
}

function a1ToRowCol(a1) {
  const m = String(a1).match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i);
  if (!m) return { r: 1, c: 1, nr: 1, nc: 1 };
  const colNum = (letters) => letters.toUpperCase().split('').reduce((a, ch) => a * 26 + (ch.charCodeAt(0) - 64), 0);
  const c1 = colNum(m[1]);
  const r1 = parseInt(m[2], 10);
  const c2 = m[3] ? colNum(m[3]) : c1;
  const r2 = m[4] ? parseInt(m[4], 10) : r1;
  return { r: r1, c: c1, nr: Math.max(1, r2 - r1 + 1), nc: Math.max(1, c2 - c1 + 1) };
}

function wrapSheetA1Support(sh) {
  const orig = sh.getRange.bind(sh);
  sh.getRange = (a, b, c, d) => {
    if (typeof a === 'string') {
      const { r, c: col, nr, nc } = a1ToRowCol(a);
      return orig(r, col, nr, nc);
    }
    return orig(a, b, c, d);
  };
  return sh;
}

function buildGasQuoteRuntime({ loadParche = false } = {}) {
  const env = createMockGasEnvironment({
    scriptProperties: {
      INV_AUTH_SECRET: 'test-quote-connections-secret-2026-abcdef123456',
      ERP_USER: 'test@grupoanipa.com',
      ERP_PASS: 'testpass',
      ERP_LOGIN_URL: 'https://sistema.smuebleria.com/Login.aspx',
      ERP_WCF_URL: 'https://sistema.smuebleria.com/smuebleriaservice.svc',
      ERP_ID_USUARIO_MAESTRO: '38954'
    }
  });

  const plantillaGrid = Array.from({ length: 35 }, () => new Array(34).fill(''));
  plantillaGrid[1][26] = 'CREATA LIVING PLAYA';
  plantillaGrid[1][27] = 'ANA PLAYA | CREATA LIVING PLAYA [ID: 42700]';
  plantillaGrid[1][28] = 'CREATA LIVING PLAYA';
  plantillaGrid[1][29] = '42700';
  plantillaGrid[1][30] = 'SK1500KCCCHR';
  plantillaGrid[1][31] = '3983547';
  plantillaGrid[1][32] = 'KARVELLI CRISTAL RECTANGULAR';
  plantillaGrid[1][33] = 13060.97;
  // Preserve native formula K8 (row 8 col 11 -> index [7][10])
  plantillaGrid[7][10] = '=NATIVE_K8_FORMULA()';
  plantillaGrid[5][10] = '⏳ EN COLA AUTOMÁTICA PARA S MUEBLERÍA (11/12/2026 18:28:56)';

  const ssMain = env.makeSpreadsheet('1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8', 'CONTROL DE PRODUCTOS PRESENTACIÓN', {
    plantilla: plantillaGrid,
    COTIZACIONES_EN_VIVO: [
      [
        'ORDEN_SUCURSAL', 'FOLIO_SMUEBLERIA', 'ID_COTIZACION_ERP', 'FECHA_HORA',
        'MODALIDAD_ORIGEN', 'HOJA_UBICACION', 'TIENDA_ERP', 'CORREO_ASESOR',
        'NOMBRE_ASESOR', 'USUARIO_ERP', 'ID_USUARIO_ERP', 'CLIENTE_PROYECTO',
        'TELEFONO', 'MODALIDAD_CLIENTE', 'CATEGORIA_ERP', 'ENTREGA_TENTATIVA',
        'PARTIDAS_CANT', 'RESUMEN_SKUS', 'SUBTOTAL_SIN_IVA', 'IVA',
        'DESCUENTO_EXTRA', 'TOTAL_CON_IVA', 'ESTADO_ERP', 'NOTAS', 'ORIGEN_CREACION'
      ],
      [
        'PL17130', 'PL17130', '2577121', '10/12/2026 10:30:51',
        'SUCURSAL', 'PLAYA', 'CREATA LIVING PLAYA', 'ana.playa@creatamuebles.com',
        'ANA PLAYA', 'ANA PLAYA | CREATA LIVING PLAYA [ID: 42700]', '42700', 'ALEJANDRO GONZALEZ',
        '5570128812', 'ALEJANDRO GONZALEZ [ID CLIENTE: 4244275]', 'COTIZACIONES [ID: 2]', '07/01/2027',
        1, 'SK1500KCCCHR x1', 11259.46, 1801.51, 0, 13060.97, 'COTIZACIÓN REGISTRADA', '', 'APP_COTIZACION'
      ]
    ],
    HISTORIAL: [
      ['CENTRO DE ANÁLISIS'],
      [], [], [], [],
      ['FECHA Y HORA', 'CLASIFICACIÓN', 'MÓDULO / ARCHIVO', 'EVENTO / MOVIMIENTO', 'ESTADO', 'USUARIO / QUIÉN FUE', 'SUCURSAL / ÁREA', 'PRODUCTO / FOLIO / REF.', 'DETALLE DEL MOVIMIENTO O FALLO', 'ANÁLISIS TÉCNICO DEL CÓDIGO / CAUSA Y SOLUCIÓN']
    ],
    INVENTARIO_EN_VIVO: [
      ['SKU', 'TIPO', 'MODELO', 'NOMBRE'],
      ['', '', '', ''],
      ['SK1500KCCCHR', 'MESAS', 'KARVELLI', 'KARVELLI CRISTAL RECTANGULAR']
    ]
  });

  const ssAuth = env.makeSpreadsheet('1CqZyNaHUU5YiOFrN-8hXuTvJqoD_IgSvULhiffSF_lQ', 'CREATA_AUTH_PRIVADO_NO_COMPARTIR', {
    'CUENTAS ADMINISTRATIVAS': [
      ['DIRECTORIO UNIFICADO CREATA'],
      [
        '', 'SUCURSAL', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña',
        'Usuario / ID Asesor', 'Descuento', 'VER_CATALOGO', 'VER_COTIZADOR', 'VER_SEGUIMIENTO',
        'VER_HISTORIAL', 'PERMITIR_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA', 'VER_ALTA_FOTOS',
        'VER_CREAR_CATALOGO', 'VER_CALCULADORA', 'VER_SUGERENCIAS', 'VER_ESTADISTICAS',
        'PLATAFORMAS', 'PLAYA', 'COLOCIO', 'PTC', 'CASA CREATA', 'PROYECTOS'
      ],
      [
        '', 'CREATA LIVING PLAYA', 'ANA PLAYA', 'Asesor Interiorista', 'ana.playa@creatamuebles.com',
        '', 'AnaPlaya2026!', 'ANA PLAYA | CREATA LIVING PLAYA [ID: 42700]', '24%',
        'SI', 'SI', 'SI', 'NO', 'NO', 'NO', 'NO', 'SI', 'SI', 'SI', 'NO',
        'TODAS', 'SI', 'NO', 'NO', 'NO', 'NO'
      ]
    ],
    INVITADOS: [
      ['INVITADOS'],
      ['', 'INVITADOS', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña', 'Dispositivos'],
      ['', 'INVITADOS', 'Invitado Demo', 'Invitado (Solo Ver)', 'invitado@cliente.com', '', 'GuestPass26!', '']
    ]
  });

  const ssSeg = env.makeSpreadsheet('1_XBmM6WPJ2kI89RvzPO7JchHu_xL1zSnssUfUHRQ-cg', 'COTIZACIONES BASE DE DATOS', {
    COTIZACIONES_CREATA: [
      [
        'ID_PARTIDA', 'FOLIO', 'FECHA', 'SUCURSAL', 'ASESOR', 'CORREO_ASESOR', 'ESTATUS',
        'CLIENTE', 'TELEFONO', 'SKU', 'PRODUCTO', 'MODELO', 'PRECIO_UNITARIO', 'CANTIDAD',
        'TOTAL_PARTIDA', 'CEDIS_BOD', 'CEDIS_PIS', 'CASA_BOD', 'CASA_PIS', 'COL_BOD',
        'COL_PIS', 'PLAYA_BOD', 'PLAYA_PIS', 'PTC_BOD', 'PTC_PIS', 'ULTIMA_ACT', 'ORIGEN_CREACION'
      ]
    ]
  });

  const shPlantilla = wrapSheetA1Support(ssMain.getSheetByName('plantilla'));
  const shQuotesLive = wrapSheetA1Support(ssMain.getSheetByName('COTIZACIONES_EN_VIVO'));
  wrapSheetA1Support(ssMain.getSheetByName('HISTORIAL'));
  const shInv = ssMain.getSheetByName('INVENTARIO_EN_VIVO');
  let invSheetReads = 0;
  const origGetRangeInv = shInv.getRange.bind(shInv);
  shInv.getRange = (...args) => {
    invSheetReads++;
    return origGetRangeInv(...args);
  };
  const shUsers = ssAuth.getSheetByName('CUENTAS ADMINISTRATIVAS');

  env.loadScript(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'));
  if (loadParche) {
    env.loadScript(path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs'));
  }

  const post = (payload) => JSON.parse(env.context.doPost({
    postData: { contents: JSON.stringify(payload) }
  }).getContent());

  const anaTok = env.context.issueInvAuthToken_('ana.playa@creatamuebles.com', 'PLAYA');
  const guestTok = env.context.issueInvAuthToken_('invitado@cliente.com', 'INVITADOS');
  const removedTok = env.context.issueInvAuthToken_('ex.usuario@creatamuebles.com', 'PLAYA');

  return {
    env,
    ssMain,
    ssAuth,
    ssSeg,
    shPlantilla,
    shQuotesLive,
    shUsers,
    post,
    anaTok,
    guestTok,
    removedTok,
    getInvSheetReads: () => invSheetReads,
    resetInvSheetReads: () => { invSheetReads = 0; }
  };
}

test('Fix 1 (GAS + Parche parity): doPost returns explicit forbidden + error (never empty {ok:false}) for unauthorized/guest/removed tokens on all 5 quote/client actions', () => {
  for (const loadParche of [false, true]) {
    const rt = buildGasQuoteRuntime({ loadParche });
    const modeLabel = loadParche ? 'Creata+Parche' : 'Creata';

    const guestBlockedActions = [
      { action: 'inv_submit_quote', authToken: rt.guestTok, items: [{ sku: 'SK1500KCCCHR', qty: 1 }] },
      { action: 'inv_download_erp_quote_pdf', authToken: rt.guestTok, quoteId: 2577121 },
      { action: 'inv_search_erp_clients', authToken: rt.guestTok, query: 'Alejandro' },
      { action: 'inv_create_erp_client', authToken: rt.guestTok, nombre: 'Juan' }
    ];
    for (const req of guestBlockedActions) {
      const res = rt.post(req);
      assert.equal(res.ok, false, `[${modeLabel}] guest must be rejected on ${req.action}`);
      assert.equal(res.forbidden, true, `[${modeLabel}] guest rejection on ${req.action} must include forbidden:true`);
      assert.ok(String(res.error || '').length > 10, `[${modeLabel}] guest rejection on ${req.action} must include clear error text`);
    }

    // Removed user with syntactically valid token on all 5 actions including inv_my_quotes
    for (const action of ['inv_submit_quote', 'inv_my_quotes', 'inv_download_erp_quote_pdf', 'inv_search_erp_clients', 'inv_create_erp_client']) {
      const res = rt.post({ action, authToken: rt.removedTok, items: [], query: 'Test', nombre: 'Test', quoteId: 1 });
      assert.equal(res.ok, false, `[${modeLabel}] removed user must be rejected on ${action}`);
      assert.equal(res.forbidden, true, `[${modeLabel}] removed user on ${action} must include forbidden:true`);
      assert.ok(String(res.error || '').length > 10, `[${modeLabel}] removed user on ${action} must include clear error`);
    }

    // Expired/corrupted token must still return authRequired:true
    const expRes = rt.post({ action: 'inv_submit_quote', authToken: 'INVALID.TOKEN', items: [] });
    assert.equal(expRes.ok, false);
    assert.equal(expRes.authRequired, true);
  }
});

test('Fix 2 & Fix 3 (Frontend): retries retryable:true without duplicating, handles silent auth/forbidden/timeout without fake redeploy warning, and sends model + stockBreakdown', async () => {
  const sampleProducts = [
    {
      s: 'SK1500KCCCHR',
      n: 'KARVELLI CRISTAL RECTANGULAR',
      mo: 'KARVELLI',
      tp: 'COMEDORES',
      pr: '$13,060.97',
      st: [2, 5, 1, 3, 2, 4, 0, 1, 1, 2, 0]
    }
  ];
  const advisorSession = {
    correo: 'ana.playa@creatamuebles.com',
    nombre: 'ANA PLAYA',
    puesto: 'ASESOR INTERIORISTA',
    sheetTab: 'PLAYA',
    erpStore: 'CREATA LIVING PLAYA',
    erpAdvisorId: '42700',
    authToken: 'tok-ana',
    descuentoMaxPct: 24
  };

  // A) retryable:true succeeds on 3rd attempt + payload carries model & all 10 stockBreakdown fields
  let submitAttempts = 0;
  let capturedSubmitBody = null;
  const envRetry = await bootFrontend({
    advisorSession,
    products: sampleProducts,
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        submitAttempts++;
        capturedSubmitBody = body;
        if (submitAttempts <= 2) {
          return {
            ok: true,
            json: async () => ({
              ok: false,
              retryable: true,
              error: 'El servidor está procesando otra operación en este momento.'
            })
          };
        }
        return {
          ok: true,
          json: async () => ({
            ok: true,
            sentLiveToErp: true,
            folio: 'PL17131',
            quoteId: '2579001',
            erpUserId: '42700',
            lastSync: '11/12/2026 22:20:00'
          })
        };
      }
      if (body.action === 'inv_download_erp_quote_pdf') {
        return { ok: true, json: async () => ({ ok: false, error: 'skip' }) };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    }
  });

  envRetry.win.addToCart('SK1500KCCCHR', 1);
  envRetry.byId.get('quoteClientNameInput').value = 'CLIENTE RETRY';
  await envRetry.win.submitQuoteToSystem(true);

  assert.equal(submitAttempts, 3, 'submitQuoteToSystem must retry twice on retryable:true and succeed on 3rd attempt');
  assert.ok(capturedSubmitBody && capturedSubmitBody.items && capturedSubmitBody.items.length === 1);
  assert.equal(capturedSubmitBody.items[0].model, 'KARVELLI', 'Item payload must include model from bySkuMap');
  assert.deepEqual(capturedSubmitBody.items[0].stockBreakdown, {
    modelo: 'KARVELLI',
    cedis_bodega: 5,
    cedis_piso: 1,
    casa_bodega: 3,
    casa_piso: 2,
    ptc_bodega: 4,
    ptc_piso: 0,
    colosio_bodega: 1,
    colosio_piso: 1,
    playa_bodega: 2,
    playa_piso: 0
  }, 'Item payload must include complete 10-location Bodega/Piso stockBreakdown');
  assert.equal(envRetry.byId.get('quoteAcceptedModal').classList.contains('open'), true, 'Accepted modal must open after retry success');

  // B) Timeout / AbortError (unavailable:true, needsRedeploy:false) MUST NOT show fake Apps Script redeploy banner
  const envTimeout = await bootFrontend({
    advisorSession,
    products: sampleProducts,
    fetchImpl: async (url, opts) => {
      if (String(url).includes('/gviz/tq')) {
        return { ok: false, text: async () => '' };
      }
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        const err = new Error('The operation was aborted.');
        err.name = 'AbortError';
        throw err;
      }
      return { ok: true, json: async () => ({ ok: true }) };
    }
  });
  envTimeout.win.addToCart('SK1500KCCCHR', 1);
  envTimeout.byId.get('quoteClientNameInput').value = 'CLIENTE TIMEOUT';
  await envTimeout.win.submitQuoteToSystem(true);
  const timeoutBanner = envTimeout.byId.get('quoteSystemStatusBox').innerHTML;
  assert.ok(!/Actualiza la versi[oó]n publicada de/i.test(timeoutBanner), 'Timeout must NEVER show fake Apps Script redeploy message');
  assert.match(timeoutBanner, /65 segundos|Sin respuesta de S Muebler[ií]a/i, 'Timeout banner must explain ERP timeout clearly');
  assert.match(timeoutBanner, /Reintentar/i, 'Timeout banner must provide Reintentar action');

  // C) Silent { ok: false } triggers session reauth modal instead of redeploy banner
  const envSilent = await bootFrontend({
    advisorSession,
    products: sampleProducts,
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        return { ok: true, json: async () => ({ ok: false }) };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    }
  });
  envSilent.win.addToCart('SK1500KCCCHR', 1);
  envSilent.byId.get('quoteClientNameInput').value = 'CLIENTE SILENT';
  await envSilent.win.submitQuoteToSystem(true);
  assert.equal(envSilent.byId.get('authModal').classList.contains('open'), true, 'Silent {ok:false} must prompt session reauth');
  assert.ok(!/Actualiza la versi[oó]n publicada/i.test(envSilent.byId.get('quoteSystemStatusBox').innerHTML));

  // D) needsRedeploy:true still shows Apps Script redeploy banner
  const envRedeploy = await bootFrontend({
    advisorSession,
    products: sampleProducts,
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_submit_quote') {
        return { ok: true, json: async () => ({ ok: false, error: 'Acción no reconocida' }) };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    }
  });
  envRedeploy.win.addToCart('SK1500KCCCHR', 1);
  envRedeploy.byId.get('quoteClientNameInput').value = 'CLIENTE REDEPLOY';
  await envRedeploy.win.submitQuoteToSystem(true);
  assert.match(envRedeploy.byId.get('quoteSystemStatusBox').innerHTML, /Actualiza la versi[oó]n publicada de/i, 'Only needsRedeploy:true should display redeploy instructions');

  // E) submitNewErpClientLive retries once on retryable:true and succeeds
  let cliAttempts = 0;
  const envCli = await bootFrontend({
    advisorSession,
    products: sampleProducts,
    fetchImpl: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'inv_create_erp_client') {
        cliAttempts++;
        if (cliAttempts === 1) {
          return { ok: true, json: async () => ({ ok: false, retryable: true, error: 'Ocupado' }) };
        }
        return {
          ok: true,
          json: async () => ({
            ok: true,
            client: { type: 'CLIENTE', idCliente: 9991, noCliente: 'CL9991', nombre: 'MARIA LOPEZ', telefono: '9981112233' }
          })
        };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    }
  });
  envCli.byId.get('newCliNombre').value = 'MARIA LOPEZ';
  envCli.byId.get('newCliTelefono').value = '9981112233';
  await envCli.win.submitNewErpClientLive();
  assert.equal(cliAttempts, 2, 'submitNewErpClientLive must retry once on retryable:true');
  assert.equal(envCli.byId.get('quoteClientNameInput').value, 'MARIA LOPEZ');
});

test('Fix 3 (Backend): handleInvSubmitQuote_ uses client stockBreakdown in Seguimiento without scanning INVENTARIO_EN_VIVO', () => {
  const rt = buildGasQuoteRuntime();
  rt.env.context.insertarCotizacionDirectoWcf_ = () => ({
    idCotizacion: 2579999,
    folio: 'PL17132',
    subtotal: 11259.46,
    iva: 1801.51,
    total: 13060.97
  });
  rt.resetInvSheetReads();

  const res = rt.post({
    action: 'inv_submit_quote',
    authToken: rt.anaTok,
    sendToErp: true,
    erpClientId: 4244275,
    clientName: 'ALEJANDRO GONZALEZ',
    clientPhone: '5570128812',
    deliveryDate: '07/01/2027',
    items: [
      {
        sku: 'SK1500KCCCHR',
        name: 'KARVELLI CRISTAL RECTANGULAR',
        model: 'KARVELLI',
        qty: 1,
        discountPct: 0,
        unitList: 13060.97,
        stockBreakdown: {
          modelo: 'KARVELLI',
          cedis_bodega: 5,
          cedis_piso: 1,
          casa_bodega: 3,
          casa_piso: 2,
          ptc_bodega: 4,
          ptc_piso: 0,
          colosio_bodega: 1,
          colosio_piso: 1,
          playa_bodega: 2,
          playa_piso: 0
        }
      }
    ]
  });

  assert.equal(res.ok, true);
  assert.equal(res.sentLiveToErp, true);
  assert.equal(res.serverLoggedSeguimiento, true);
  assert.equal(rt.getInvSheetReads(), 0, 'INVENTARIO_EN_VIVO must NOT be scanned when items include stockBreakdown');
  const shSeg = rt.ssSeg.getSheetByName('COTIZACIONES_CREATA');
  assert.equal(shSeg.getLastRow(), 2, 'Partida must be appended to COTIZACIONES_CREATA');
  const segRow2 = shSeg.getRange(2, 1, 1, 27).getValues()[0];
  assert.equal(segRow2[11], 'KARVELLI');
  assert.equal(Number(segRow2[15]), 5); // CEDIS bodega
  assert.equal(Number(segRow2[16]), 1); // CEDIS piso
  assert.equal(Number(segRow2[17]), 2); // Playa bodega (sucursal activa)
  assert.equal(Number(segRow2[18]), 0); // Playa piso
  assert.equal(Number(segRow2[19]), 8); // Total disponible (5+1+2+0)
  assert.equal(segRow2[21], '4_NORMAL');
  assert.equal(segRow2[26], 'APP_COTIZACION');
  assert.equal(rt.shPlantilla.getRange('K8').getValue(), '=NATIVE_K8_FORMULA()', 'plantilla!K8 formula MUST stay intact [BLOQUEADO-5]');
});

test('Fix 4, 5 & 6 (Backend WCF HTTP 524): clear 524 error, plantilla!K6/K9 updated (K8 intact), client creation short-circuits InsertarLead on 524, and HISTORIAL diagnoses 524 accurately', () => {
  const rt = buildGasQuoteRuntime();

  // Fix 4A: callSmuebleriaWcf_ formats HTTP 524 clearly
  rt.env.context.getValidErpSession_ = () => ({ token: 'mock.jwt.tok', cookieHeader: 'a=1' });
  rt.env.context.UrlFetchApp = {
    fetch: () => ({
      getResponseCode: () => 524,
      getContentText: () => 'error code: 524'
    })
  };
  assert.throws(
    () => rt.env.context.callSmuebleriaWcf_('InsertarCotizacion', '<ClaveServicio>{TOKEN}</ClaveServicio>'),
    /Tiempo de espera agotado.*S Muebler[ií]a.*HTTP 524/i
  );

  // Fix 4B: handleInvSubmitQuote_ edit mode failing with HTTP 524 updates plantilla!K5:K6 & K9 without touching K8
  rt.env.context.insertarCotizacionDirectoWcf_ = () => {
    throw new Error('Tiempo de espera agotado o indisponibilidad temporal en el servidor externo S Mueblería (InsertarCotizacion): HTTP 524 - error code: 524');
  };
  const editFailRes = rt.post({
    action: 'inv_submit_quote',
    authToken: rt.anaTok,
    sendToErp: true,
    editingQuoteId: '2577121',
    editingFolio: 'PL17130',
    erpClientId: 4244275,
    clientName: 'ALEJANDRO GONZALEZ',
    items: [{ sku: 'SK1500KCCCHR', qty: 2, discountPct: 0 }]
  });
  assert.equal(editFailRes.ok, false);
  assert.equal(editFailRes.erpUnavailable, true);
  assert.match(String(rt.shPlantilla.getRange('K6').getValue()), /ERROR CONEXI[ÓO]N S MUEBLER[ÍI]A/i, 'plantilla!K6 must overwrite stale queue banner');
  assert.equal(rt.shPlantilla.getRange('K8').getValue(), '=NATIVE_K8_FORMULA()', 'plantilla!K8 formula MUST stay intact [BLOQUEADO-5]');

  // Fix 5A: handleInvCreateErpClient_ on HTTP 524 short-circuits and does NOT call InsertarLead
  const wcfMethodsCalled = [];
  rt.env.context.callSmuebleriaWcf_ = (method) => {
    wcfMethodsCalled.push(method);
    if (method === 'ObtenerNoClienteAutomatico') return '<ObtenerNoClienteAutomaticoResult>CL888</ObtenerNoClienteAutomaticoResult>';
    if (method === 'InsertarCliente') {
      throw new Error('Tiempo de espera agotado o indisponibilidad temporal en el servidor externo S Mueblería (InsertarCliente): HTTP 524 - error code: 524');
    }
    throw new Error('Should not have been called: ' + method);
  };
  const cli524Res = rt.post({
    action: 'inv_create_erp_client',
    authToken: rt.anaTok,
    nombre: 'CARLOS PRUEBA',
    telefono: '9980001122'
  });
  assert.equal(cli524Res.ok, false);
  assert.equal(cli524Res.erpUnavailable, true);
  assert.ok(!wcfMethodsCalled.includes('InsertarLead'), 'InsertarLead must NOT be called when InsertarCliente hits HTTP 524 outage');

  // Fix 5B: Business rejection on InsertarCliente (returns 0) STILL falls back to InsertarLead
  const wcfFallbackMethods = [];
  rt.env.context.callSmuebleriaWcf_ = (method) => {
    wcfFallbackMethods.push(method);
    if (method === 'ObtenerNoClienteAutomatico') return '<ObtenerNoClienteAutomaticoResult>CL889</ObtenerNoClienteAutomaticoResult>';
    if (method === 'InsertarCliente') return '<InsertarClienteResult>0</InsertarClienteResult>';
    if (method === 'InsertarLead') return '<InsertarLeadResult>654321</InsertarLeadResult>';
    return '';
  };
  const cliLeadRes = rt.post({
    action: 'inv_create_erp_client',
    authToken: rt.anaTok,
    nombre: 'SOFIA LEAD',
    telefono: '9980003344'
  });
  assert.equal(cliLeadRes.ok, true);
  assert.equal(cliLeadRes.client.type, 'LEAD');
  assert.equal(cliLeadRes.client.idLead, 654321);
  assert.ok(wcfFallbackMethods.includes('InsertarLead'), 'InsertarLead fallback must remain active for non-outage rejections');

  // Fix 6: analizarCausaFalloCodigo_ must diagnose HTTP 524 in buscarProductoPorClaveWcf_ as ERP timeout, NEVER missing SKU
  const fakeErr = new Error('Error WCF S Mueblería (ObtenerProductos): HTTP 524 - error code: 524');
  fakeErr.stack = 'Error: Error WCF S Mueblería (ObtenerProductos): HTTP 524 - error code: 524\n    at buscarProductoPorClaveWcf_ (Code:633)';
  const diagnosis = rt.env.context.analizarCausaFalloCodigo_(fakeErr, 'AppsScript WCF · InsertarCotizacion', 'inv_submit_quote');
  assert.match(diagnosis, /HTTP 524\/5xx|sistema\.smuebleria\.com/i);
  assert.ok(!/IdProducto activo|dar de alta primero/i.test(diagnosis), 'HTTP 524 in buscarProductoPorClaveWcf_ must NEVER be diagnosed as missing SKU');
});
