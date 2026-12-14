import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const INV_HTML = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INV_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const BACK_NAV_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-back-nav.js'), 'utf8');
const LIVE_ALERTS_JS = fs.readFileSync(path.join(REPO_ROOT, 'creata-live-alerts.js'), 'utf8');
const CREAR_CAT_JS = fs.readFileSync(path.join(REPO_ROOT, 'crear-catalogo-app.js'), 'utf8');
const CAT_CLIENTE_HTML = fs.readFileSync(path.join(REPO_ROOT, 'catalogo-cliente.html'), 'utf8');
const GAS_MAIN = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');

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
    focus() {},
    blur() {},
    select() {},
    scrollTo() {},
    scrollIntoView() {}
  };
  return el;
}

async function bootInventarioRuntime({
  advisorSession = null,
  products = [],
  fetchImpl = null,
  seedStorage = {},
  nowMs = Date.UTC(2026, 11, 12, 18, 0, 0)
} = {}) {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const storageMap = new Map();

  if (advisorSession) {
    storageMap.set('creata_inv_advisor_session_v1', JSON.stringify(advisorSession));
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

  const body = makeFakeElement('BODY', '');
  const head = makeFakeElement('HEAD', '');
  const viewportMeta = makeFakeElement('META', '');
  viewportMeta.setAttribute('name', 'viewport');
  viewportMeta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');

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

  const win = {
    document: doc,
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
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
      search: '',
      hash: '',
      reload() {}
    },
    history: { state: null, pushState() {}, replaceState() {}, back() {} },
    innerWidth: 390,
    innerHeight: 844,
    isSecureContext: true,
    CREATA_INV_DATA: products,
    CREATA_INV_META: {
      sheetId: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8',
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
    CSS: { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, ev || {});
      const list = winListeners.get(e.type) || [];
      for (const fn of list) fn.call(win, e);
    },
    open() { return { closed: false, location: { href: '', replace() {} }, close() {} }; },
    scrollTo() {},
    alert() {},
    confirm() { return true; },
    prompt: null,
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

  return { win, doc, byId, storage };
}

test('1) Notifications Panel: renders client catalog replies from flat CATALOGOS_CREADOS rows, marks read without deleting, and caps total visible notifications strictly to 10', async () => {
  // Verify Apps Script backend list payload returns correo/advisorEmail + both items and catalogs
  assert.match(GAS_MAIN, /advisorEmail:\s*rowEmail[\s\S]*?items:\s*out,\s*catalogs:\s*out/, 'handleInvCatalogAction_ list must expose advisorEmail and both items & catalogs arrays');

  // Seed 8 unread SKU alerts + 6 unread catalog replies + 4 new quotes = 18 total notifications
  const seededSkus = Array.from({ length: 8 }, (_, idx) => ({
    sku: `SKU-NEW-${idx + 1}`,
    name: `SILLON NUEVO ${idx + 1}`,
    total: idx + 2,
    breakdownText: 'CEDIS BODEGA: 2',
    fecha: `12/12/2026 10:0${idx}`,
    ts: Date.UTC(2026, 11, 12, 10, idx, 0),
    seen: false
  }));

  const remoteCatalogRows = Array.from({ length: 6 }, (_, idx) => ({
    id: `CAT-20261212-960${idx}`,
    nombre: `Catálogo Sala ${idx + 1}`,
    cliente: `MARIANA CLIENTE ${idx + 1}`,
    correo: 'asesor@creatamuebles.com',
    asesor: 'Asesor Prueba',
    sucursal: 'CREATA LIVING PLAYA',
    fecha: `12/12/2026 13:0${idx}`,
    estatus: 'RESPONDIÓ',
    respuesta: `Cliente: Mariana ${idx + 1}\n• 1 x SOFÁ LINO (SKU: SOFA-0${idx + 1})\n[Solicita similares: MESA-01]\nMensaje: Me encantó el sofá ${idx + 1}`,
    fechaRespuesta: `12/12/2026 14:1${idx}`
  }));

  const remoteQuotes = Array.from({ length: 4 }, (_, idx) => ({
    quoteId: `990${idx}`,
    folio: `PL-50${idx}`,
    clientName: `PROSPECTO ${idx + 1}`,
    erpStore: 'CREATA LIVING PLAYA',
    erpUserId: '101',
    advisorEmail: 'asesor@creatamuebles.com',
    createdAt: `12/12/2026 12:0${idx}`,
    total: '$15,000.00'
  }));

  const { win, byId } = await bootInventarioRuntime({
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
    seedStorage: {
      creata_inv_notif_new_skus_log_v1: seededSkus,
      creata_notif_seen_v2: {
        baselined: true,
        photos: [],
        quotes: [],
        readPhotos: [],
        readQuotes: [],
        readReplies: []
      }
    },
    products: [
      { s: 'SOFA-01', n: 'SOFÁ LINO', tp: 'SALAS', pr: '$18,000.00', st: [0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    fetchImpl: async (url, opts) => {
      const bodyStr = String((opts && opts.body) || '');
      if (bodyStr.includes('"inv_catalog_action"')) {
        return {
          ok: true,
          json: async () => ({ ok: true, items: remoteCatalogRows }),
          text: async () => JSON.stringify({ ok: true, items: remoteCatalogRows })
        };
      }
      if (bodyStr.includes('"inv_my_quotes"')) {
        return {
          ok: true,
          json: async () => ({ ok: true, recentQuotes: remoteQuotes }),
          text: async () => JSON.stringify({ ok: true, quotes: remoteQuotes })
        };
      }
      return { ok: true, json: async () => ({ ok: true }), text: async () => '{"ok":true}' };
    }
  });

  win.openInvNotificationsModal();
  await win.refreshInvNotificationsAll(true);

  const notifBodyHtml = byId.get('invNotificationsBody').innerHTML;
  const renderedItems = notifBodyHtml.match(/class="inv-notif-item\b/g) || [];
  assert.equal(renderedItems.length, 10, 'Notifications modal must display 10 notifications initially');
  assert.match(notifBodyHtml, /data-inv-act="notif-show-more"[^>]*>Ver más \(8\)</, 'Must show "Ver más (8)" button below initial 10 notifications');

  // Badge must show the REAL total unread count (18) without capping at 10
  assert.equal(byId.get('headerNotificationsBadge').textContent, '18', 'Header notifications badge must reflect real total unread count without 10 cap');
  assert.equal(byId.get('headerNotificationsBadge').classList.contains('hidden'), false);

  // Clicking "Ver más" reveals the remaining 8 notifications (total 18) and hides the Ver más button
  win.showMoreInvNotifications();
  const expandedHtml = byId.get('invNotificationsBody').innerHTML;
  const expandedItems = expandedHtml.match(/class="inv-notif-item\b/g) || [];
  assert.equal(expandedItems.length, 18, 'Clicking Ver más must expand to all 18 notifications');
  assert.doesNotMatch(expandedHtml, /data-inv-act="notif-show-more"/, 'Ver más button disappears once all notifications are visible');

  // Re-opening modal resets back to 10 items + Ver más
  win.openInvNotificationsModal();
  const resetHtml = byId.get('invNotificationsBody').innerHTML;
  assert.equal((resetHtml.match(/class="inv-notif-item\b/g) || []).length, 10, 'Re-opening notifications resets visible limit to 10');

  // Client catalog replies must be prioritized with short 1-line title "Respuesta: <Cliente>"
  assert.match(notifBodyHtml, /Respuesta: MARIANA CLIENTE 6/, 'Short client catalog reply title must appear in notifications');
  assert.doesNotMatch(notifBodyHtml, /contestó su catálogo/, 'Long client reply wording must be replaced with short Respuesta: format');
  assert.match(notifBodyHtml, /data-inv-act="notif-open-client-pdf" data-client-key="CAT-20261212-9605"/, 'Client reply item must pass replied catalog ID as tracking hint');

  // Extract data-notif-key for Mariana Cliente 6 and mark it read: must dim (opacity:.6) and decrement real unread badge (18 -> 17)
  const keyMatch = notifBodyHtml.match(/data-notif-key="(r:[^"]+)"[^>]*data-client-key="CAT-20261212-9605"/);
  assert.ok(keyMatch, 'Catalog reply notification must carry data-notif-key="r:..."');
  win.markNotifItemRead(keyMatch[1]);
  assert.equal(byId.get('headerNotificationsBadge').textContent, '17', 'Marking 1 notification read decrements real unread count from 18 to 17');

  const afterReadHtml = byId.get('invNotificationsBody').innerHTML;
  const afterItems = afterReadHtml.match(/class="inv-notif-item\b/g) || [];
  assert.equal(afterItems.length, 10, 'After marking 1 item read, modal still shows 10 items initially');

  // Now mark all remaining SKU, quote, and reply items read so the read catalog reply remains within top 10 and verify it is dimmed, not deleted
  win.markNewPhysicalSkusSeen();
  remoteQuotes.forEach((q) => win.markNotifItemRead('q:' + q.quoteId));
  for (let idx = 0; idx < 5; idx++) {
    const m2 = byId.get('invNotificationsBody').innerHTML.match(new RegExp(`data-notif-key="(r:[^"]+)"[^>]*data-client-key="CAT-20261212-960${idx}"`));
    if (m2) win.markNotifItemRead(m2[1]);
  }

  const allReadHtml = byId.get('invNotificationsBody').innerHTML;
  assert.match(allReadHtml, /Respuesta: MARIANA CLIENTE 6/, 'Read catalog reply notification must remain visible (dimmed) and not be deleted');
  assert.match(allReadHtml, /style="opacity:\.6;"[^>]*data-inv-act="notif-open-client-pdf"/, 'Read catalog reply notification must render dimmed with opacity:.6');
  assert.equal(byId.get('headerNotificationsBadge').textContent, '0');
  assert.equal(byId.get('headerNotificationsBadge').classList.contains('hidden'), true);

  // Update notice inside Notificaciones: shows when outdated, unmarks when clicked, and updates badge
  win.__creataOnUpdateStateChanged('outdated', 'inv-2026-12-14.0', { installedVer: 'inv-2026-12-13.3' });
  const withUpdateHtml = byId.get('invNotificationsBody').innerHTML;
  assert.match(withUpdateHtml, /Nueva actualización disponible/, 'Outdated app must render update notice inside Notificaciones');
  assert.match(withUpdateHtml, /data-notif-key="u:app_update"[^>]*data-notif-unread="1"/, 'Unread update notice must be marked unread');
  assert.equal(byId.get('headerNotificationsBadge').textContent, '1', 'Unread update notice increments badge to 1');
  win.markNotifItemRead('u:app_update');
  const afterUpdateReadHtml = byId.get('invNotificationsBody').innerHTML;
  assert.match(afterUpdateReadHtml, /Nueva actualización disponible/, 'Unmarked update notice remains visible at top');
  assert.doesNotMatch(afterUpdateReadHtml, /data-notif-key="u:app_update"[^>]*data-notif-unread="1"/, 'Selecting update notice unmarks it');
  assert.equal(byId.get('headerNotificationsBadge').textContent, '0', 'Unmarking update notice clears badge back to 0');

  // Manual refresh button removed from inventario.html & red update styles defined for + and Configuración
  const invCssSrc = fs.readFileSync(path.join(REPO_ROOT, 'inventario-ui.css'), 'utf8');
  assert.doesNotMatch(INV_HTML, /inv-notif-refresh-btn/, 'Manual refresh button must be removed from notifications modal header');
  assert.match(invCssSrc, /#invFabRoot #invFabToggleBtn\.inv-fab-btn\.inv-has-update\{background-color:#D32F2F/, 'FAB + button must turn red when update is available');
  assert.match(invCssSrc, /\.inv-fab-item\.inv-has-update\{background-color:#D32F2F/, 'Configuración button must turn red when update is available');
});

test('2) Live Alerts (creata-live-alerts.js): seeds baseline CATALOGO_RESPUESTA_CLIENTE silently and alerts Kevin on new client catalog replies', async () => {
  const storageMap = new Map([
    ['creata_inv_advisor_session_v1', JSON.stringify({
      correo: 'kevin.reyna@grupoanipa.com',
      nombre: 'Kevin Reyna',
      isAdmin: true,
      authToken: 'tok-kevin'
    })]
  ]);
  const toasts = [];
  let refreshedNotifsCount = 0;

  let histCsvPayload = [
    'FECHA,CLASIFICACION,MODULO,EVENTO,ESTATUS,USUARIO,SUCURSAL,REFERENCIA,DETALLE',
    '"12/12/2026 11:00:00","MOVIMIENTO","CREAR_CATALOGO","CATALOGO_RESPUESTA_CLIENTE","OK","LAURA GOMEZ","PLAYA","CAT-20261212-1001","1 selección · Mensaje: Hola"'
  ].join('\n');

  const sandbox = {
    document: {
      visibilityState: 'visible',
      body: makeFakeElement('BODY'),
      getElementById() { return null; },
      createElement(t) { return makeFakeElement(t); }
    },
    navigator: { onLine: true },
    localStorage: {
      getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
      setItem(k, v) { storageMap.set(String(k), String(v)); },
      removeItem(k) { storageMap.delete(String(k)); }
    },
    sessionStorage: {
      getItem() { return null; },
      setItem() {}
    },
    __CREATA_LIVE_ALERTS_TEST_HOOK__(t) { toasts.push(t); },
    refreshInvNotificationsAll() { refreshedNotifsCount++; },
    fetch: async (url) => {
      if (String(url).includes('/gviz/tq')) {
        return { ok: true, text: async () => histCsvPayload };
      }
      return { ok: true, json: async () => ({ ok: true, users: [], guests: [] }) };
    },
    setTimeout() { return 1; },
    setInterval() { return 1; },
    clearTimeout() {},
    clearInterval() {},
    Date,
    console
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(LIVE_ALERTS_JS, ctx, { filename: 'creata-live-alerts.js' });

  assert.equal(typeof sandbox.CreataLiveAlerts.notifyCatalogReply, 'function', 'CreataLiveAlerts must export notifyCatalogReply');

  // First poll: baseline seed must NOT emit any startup burst toast
  await sandbox.CreataLiveAlerts.pollNow();
  assert.equal(toasts.length, 0, 'Initial baseline poll must not emit startup burst alerts');

  // Append a new CATALOGO_RESPUESTA_CLIENTE row and poll again
  histCsvPayload += '\n"12/12/2026 14:35:00","MOVIMIENTO","CREAR_CATALOGO","CATALOGO_RESPUESTA_CLIENTE","OK","CARLOS RUIZ","COLOSIO","CAT-20261212-2044","2 selecciones · Mensaje: Quiero cotizar"';
  await sandbox.CreataLiveAlerts.pollNow();

  assert.equal(toasts.length, 1, 'New CATALOGO_RESPUESTA_CLIENTE row must trigger 1 live toast for Kevin');
  assert.equal(toasts[0].kind, 'catalog');
  assert.match(toasts[0].title, /CARLOS RUIZ[\s\S]*contestó su catálogo/i);
  assert.match(toasts[0].body, /Quiero cotizar/);
  assert.equal(refreshedNotifsCount, 1, 'Live catalog reply must trigger background refreshInvNotificationsAll(false)');
});

test('3) Quote Modification & Cart Fluidity: prewarmRecentQuotesForEdit caches quote for 0-extra-fetch edit and cart rows support in-place DOM patching', async () => {
  let getQuoteForEditCalls = 0;

  const { win, byId } = await bootInventarioRuntime({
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
      { s: 'MESA-100', n: 'MESA PAROTA', tp: 'COMEDORES', pr: '$20,000.00', st: [0, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    fetchImpl: async (url, opts) => {
      const bodyStr = String((opts && opts.body) || '');
      if (bodyStr.includes('"get_quote_for_edit"')) {
        getQuoteForEditCalls++;
        return {
          ok: true,
          json: async () => ({
            ok: true,
            quote: {
              quoteId: '7788',
              folio: 'PL-7788',
              erpStore: 'CREATA LIVING PLAYA',
              erpUserId: '101',
              clientName: 'SOFIA MENDEZ',
              clientPhone: '9981234567',
              deliveryDate: '2026-12-30',
              extraDiscount: 0,
              notes: 'Entrega planta baja',
              items: [
                { sku: 'MESA-100', name: 'MESA PAROTA', qty: 2, unitList: 20000, discountPct: 10 }
              ]
            }
          })
        };
      }
      if (bodyStr.includes('"inv_my_quotes"')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            recentQuotes: [
              {
                quoteId: '7788',
                folio: 'PL-7788',
                erpStore: 'CREATA LIVING PLAYA',
                erpUserId: '101',
                advisorEmail: 'asesor@creatamuebles.com',
                clientName: 'SOFIA MENDEZ',
                clientPhone: '9981234567'
              }
            ]
          })
        };
      }
      return { ok: true, json: async () => ({ ok: true }), text: async () => '{"ok":true}' };
    }
  });

  // Verify cart row renders data-cart-sku for in-place DOM patching without full innerHTML rebuild
  win.addToCart('MESA-100', 1);
  await win.openCartModal();
  assert.match(byId.get('cartItemsContainer').innerHTML, /data-cart-sku="MESA-100"/, 'Cart item card must render data-cart-sku attribute for in-place qty/discount patching');

  // Load recent quotes list, prewarm, and verify editing hits memory cache with ZERO additional network calls
  await win.refreshInvNotificationsAll(true);
  win.prewarmRecentQuotesForEdit(2);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(getQuoteForEditCalls, 1, 'prewarmRecentQuotesForEdit must prefetch the recent quote once');

  const okEdit = await win.editGeneratedQuoteFromPdfList({
    quoteId: '7788',
    folio: 'PL-7788',
    clientName: 'SOFIA MENDEZ',
    erpStore: 'CREATA LIVING PLAYA'
  });
  assert.equal(okEdit, true, 'editGeneratedQuoteFromPdfList must succeed from prewarmed cache');
  assert.equal(getQuoteForEditCalls, 1, 'editGeneratedQuoteFromPdfList must hit prewarmed cache without making a second get_quote_for_edit request');
  assert.equal(byId.get('quoteClientNameInput').value, 'SOFIA MENDEZ');
});

test('4) Catalogo Cliente & Crear Catalogo Speed Contracts: lazy legacy DB load, image cache, preconnect, content-visibility, and persistent OptFit cache', () => {
  // catalogo-cliente.html must NOT block initial render with static inventario-data-1/2/3.js tags
  assert.doesNotMatch(CAT_CLIENTE_HTML, /<script\s+src="\.\/inventario-data-[123]\.js/i, 'catalogo-cliente.html must not block initial render with static inventario-data-<N>.js script tags');
  assert.match(CAT_CLIENTE_HTML, /function\s+ensureLegacyStaticInventoryLoaded\s*\(/, 'catalogo-cliente.html must lazy-load inventario-data-<N>.js only when legacy payloads require it');
  assert.match(CAT_CLIENTE_HTML, /rel="preconnect"\s+href="https:\/\/lh3\.googleusercontent\.com"/, 'catalogo-cliente.html must preconnect to lh3.googleusercontent.com');
  assert.match(CAT_CLIENTE_HTML, /content-visibility:\s*auto;/, 'catalogo-cliente.html must apply content-visibility: auto to off-screen cards in screen media');
  assert.match(CAT_CLIENTE_HTML, /fetchpriority="high"/, 'catalogo-cliente.html must prioritize above-the-fold product images');

  // crear-catalogo-app.js must include decoded PDF image cache, O(1) SKU lookup Map, client search cache, and in-flight shortener dedup
  assert.match(CREAR_CAT_JS, /_pdfDecodedImgCache\s*=\s*new\s+Map\(\)/, 'crear-catalogo-app.js must cache decoded PDF images across re-exports');
  assert.match(CREAR_CAT_JS, /_allItemsBySkuMap\s*=\s*new\s+Map\(\)/, 'crear-catalogo-app.js must use O(1) Map lookup for SKUs');
  assert.match(CREAR_CAT_JS, /_ccatClientSearchCache\s*=\s*new\s+Map\(\)/, 'crear-catalogo-app.js must cache ERP client searches');
  assert.match(CREAR_CAT_JS, /_shortUrlInFlight\s*=\s*\{\}/, 'crear-catalogo-app.js must deduplicate in-flight WhatsApp shortener requests');

  // inventario-app.js must persist OptFit bounding boxes in localStorage (creata_optfit_bbox_v2) and defer live refresh on detail modal open
  assert.match(INV_JS, /creata_optfit_bbox_v2/, 'inventario-app.js must persist OptFit bounding-box cache across sessions in localStorage');
  assert.match(INV_JS, /function\s+scheduleDeferredDetailLiveRefresh\s*\(/, 'inventario-app.js must defer live sheet refresh when opening product detail modals');
});

test('5) Notifications for ALL users: renders concise "Nueva foto: <Modelo y Nombre>" and "Nuevo video: <Modelo y Nombre>" and unmarks video on click', async () => {
  const { win, byId } = await bootInventarioRuntime({
    advisorSession: {
      correo: 'asesor.playa@grupoanipa.com',
      nombre: 'Asesor Playa',
      puesto: 'ASESOR',
      sheetTab: 'PLAYA',
      erpStore: 'CREATA LIVING PLAYA',
      erpAdvisorId: '105',
      isAdmin: false,
      authToken: 'tok-asesor-1'
    },
    seedStorage: {
      creata_notif_seen_v2: {
        baselined: true,
        videosBaselined: true,
        photos: [],
        videos: [],
        quotes: [],
        readPhotos: [],
        readVideos: [],
        readQuotes: [],
        readReplies: []
      },
      creata_inv_product_overrides_v1: {
        'VVID:DYF1PCHESFMPN': {
          status: 'VISIBLE',
          note: 'https://drive.google.com/file/d/1ycUPeBlrNNQcn5n8F4LGF_DtjxEQ67aU/view',
          updatedAt: '2026-12-14T10:15:00Z'
        }
      }
    },
    products: [
      { s: 'DYF1PCHESFMPN', n: 'CHESTER SILLON FOREVER MOSS PATA NEGRA', tp: 'SALAS', pr: '$15,900.00', st: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    fetchImpl: async (url) => {
      const u = String(url || '');
      if (u.includes('sheet=HISTORIAL')) {
        const gvizJson = {
          table: {
            rows: [
              {
                c: [
                  { v: '14/12/2026 10:10:00', f: '14/12/2026 10:10:00' },
                  { v: 'FOTO_ASIGNADA' },
                  { v: 'Kevin Reyna (kevin.reyna@grupoanipa.com)' },
                  { v: 'SALAS' },
                  { v: 'DYF1PCHESFMPN · CHESTER SILLON FOREVER MOSS PATA NEGRA' },
                  { v: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view' }
                ]
              }
            ]
          }
        };
        return {
          ok: true,
          text: async () => 'google.visualization.Query.setResponse(' + JSON.stringify(gvizJson) + ');'
        };
      }
      if (u.includes('gid=645650207') || u.includes('_INV_PRODUCT_OVERRIDES')) {
        return {
          ok: true,
          text: async () => [
            '"SKU","ESTATUS","NOMBRE","CATEGORIA","PRECIO","NOTA","USUARIO","ACTUALIZADO"',
            '"VVID:DYF1PCHESFMPN","VISIBLE","CHESTER SILLON FOREVER MOSS PATA NEGRA","SALAS","","https://drive.google.com/file/d/1ycUPeBlrNNQcn5n8F4LGF_DtjxEQ67aU/view","kevin.reyna@grupoanipa.com","2026-12-14T10:15:00Z"'
          ].join('\n')
        };
      }
      return { ok: true, json: async () => ({ ok: true, items: [], quotes: [] }), text: async () => '{"ok":true}' };
    }
  });

  win.openInvNotificationsModal();
  await win.refreshInvNotificationsAll(true);

  const html = byId.get('invNotificationsBody').innerHTML;
  assert.match(html, /Nueva foto: CHESTER SILLON FOREVER MOSS PATA NEGRA/, 'Non-admin advisors must see concise Nueva foto notification');
  assert.match(html, /Nuevo video: CHESTER SILLON FOREVER MOSS PATA NEGRA/, 'Non-admin advisors must see concise Nuevo video notification');
  assert.doesNotMatch(html, /📷 Foto|🎬 Video/, 'Photo and video notifications must not show extra pill tags');

  const vidKeyMatch = html.match(/data-notif-key="(v:[^"]+)"/);
  assert.ok(vidKeyMatch, 'Video notification must carry data-notif-key="v:..."');
  const beforeBadge = Number(byId.get('headerNotificationsBadge').textContent || 0);
  assert.ok(beforeBadge >= 2, 'Both photo and video notifications should count as unread');
  win.markNotifItemRead(vidKeyMatch[1]);
  assert.equal(Number(byId.get('headerNotificationsBadge').textContent || 0), beforeBadge - 1, 'Clicking video notification must unmark it and decrement badge');
});

