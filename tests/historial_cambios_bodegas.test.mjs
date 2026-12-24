import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const HIST_JS_PATH = path.join(REPO_ROOT, 'historial-app.js');
const GAS_JS_PATH = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');

function makeWarehouseRow(totBod, totPis, slotsObj = {}) {
  const row = new Array(35).fill(0);
  row[0] = 15;
  row[1] = 0;
  row[2] = 'Sin piezas solicitadas';
  row[3] = totBod;
  row[4] = totBod + totPis;
  row[5] = totPis;
  for (const [idxStr, val] of Object.entries(slotsObj)) {
    row[Number(idxStr)] = val;
  }
  row[34] = '24/12/2026 10:00:00';
  return row;
}

test('Backend registrarCambiosBodegasDeSync_ logs ENTRADA, SALIDA, TRASPASO, AGOTADO, NUEVO_STOCK with Hoja 1 photo URL and handles ERP glitch guard', () => {
  const env = createMockGasEnvironment({
    activeSpreadsheetId: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8'
  });
  const ss = env.makeSpreadsheet('1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8', 'CONTROL DE PRODUCTOS PRESENTACIÓN', {
    '1': [
      ['SKU', 'NOMBRE', 'FOTO APP', 'LINK FOTO APP', 'A COLOCAR', 'FOTO'],
      [],
      ['SKU-ENT', 'SILLA ENTRADA', '', 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view', '', ''],
      ['SKU-TRS', 'MESA TRASPASO', '', 'https://fotos-anipa.kevin-reyna.workers.dev/img/SKU-TRS.webp', '', '']
    ]
  });
  env.loadScript(GAS_JS_PATH);

  const catRange = [
    ['SKU-ENT', '', '', 'SILLA ENTRADA', '', '', '', '', '', '', '', '', '', 'PROV A'],
    ['SKU-SAL', '', '', 'BURO SALIDA', '', 'https://example.com/buro.webp', '', '', '', '', '', '', '', 'PROV B'],
    ['SKU-TRS', '', '', 'MESA TRASPASO', '', '', '', '', '', '', '', '', '', 'PROV C'],
    ['SKU-AGO', '', '', 'LAMPARA AGOTADA', '', '', '', '', '', '', '', '', '', 'PROV D'],
    ['SKU-NEW', '', '', 'SOFA NUEVO STOCK', '', '', '', '', '', '', '', '', '', 'PROV E']
  ];
  // w=0 CEDIS (6=Bodega, 7=Piso), w=4 PLAYA (14=Bodega, 15=Piso)
  const prevOAw = [
    makeWarehouseRow(2, 0, { 6: 2 }),
    makeWarehouseRow(0, 4, { 15: 4 }),
    makeWarehouseRow(3, 0, { 6: 3, 15: 0 }),
    makeWarehouseRow(1, 0, { 6: 1 }),
    makeWarehouseRow(0, 0, {})
  ];
  const outMatrix = [
    makeWarehouseRow(5, 0, { 6: 5 }),           // ENTRADA +3 CEDIS BODEGA
    makeWarehouseRow(0, 2, { 15: 2 }),          // SALIDA -2 PLAYA PISO
    makeWarehouseRow(2, 1, { 6: 2, 15: 1 }),    // TRASPASO 1 CEDIS BODEGA -> PLAYA PISO
    makeWarehouseRow(0, 0, { 6: 0 }),           // AGOTADO CEDIS BODEGA
    makeWarehouseRow(2, 0, { 14: 2 })           // NUEVO_STOCK +2 PLAYA BODEGA
  ];

  const inserted = env.context.registrarCambiosBodegasDeSync_(ss, {
    erpOk: true,
    catRange,
    prevOAw,
    outMatrix
  });
  assert.equal(inserted, 5, 'Should append 5 warehouse change rows');

  const shCb = ss.getSheetByName('CAMBIOS_BODEGAS');
  assert.ok(shCb, 'CAMBIOS_BODEGAS sheet must be auto-created');
  const rows = shCb.getRange(1, 1, shCb.getLastRow(), 11).getValues();
  assert.deepEqual(rows[0], [
    'FECHA_HORA', 'SKU', 'NOMBRE', 'PROVEEDOR', 'TIPO_CAMBIO',
    'BODEGA_UBICACION', 'ANTES', 'DESPUES', 'DELTA', 'TOTAL_ANTES_DESPUES', 'FOTO_URL'
  ]);

  const bySku = new Map(rows.slice(1).map((r) => [r[1], r]));
  const stripApos = (v) => String(v ?? '').replace(/^'/, '');
  assert.equal(bySku.get('SKU-ENT')[4], 'ENTRADA');
  assert.equal(bySku.get('SKU-ENT')[5], 'CEDIS BODEGA');
  assert.equal(stripApos(bySku.get('SKU-ENT')[8]), '+3');
  assert.match(bySku.get('SKU-ENT')[10], /1AbCdEfGhIjKlMnOpQrStUvWxYz123456/);

  assert.equal(bySku.get('SKU-SAL')[4], 'SALIDA');
  assert.equal(bySku.get('SKU-SAL')[5], 'PLAYA PISO');
  assert.equal(stripApos(bySku.get('SKU-SAL')[8]), '-2');
  assert.equal(bySku.get('SKU-SAL')[10], 'https://example.com/buro.webp');

  assert.equal(bySku.get('SKU-TRS')[4], 'TRASPASO');
  assert.equal(bySku.get('SKU-TRS')[5], 'CEDIS BODEGA → PLAYA PISO');
  assert.equal(bySku.get('SKU-TRS')[8], '⇄ 1');
  assert.match(bySku.get('SKU-TRS')[10], /SKU-TRS\.webp/);

  assert.equal(bySku.get('SKU-AGO')[4], 'AGOTADO');
  assert.equal(bySku.get('SKU-AGO')[9], '1 → 0');

  assert.equal(bySku.get('SKU-NEW')[4], 'NUEVO_STOCK');
  assert.equal(bySku.get('SKU-NEW')[5], 'PLAYA BODEGA');
  assert.equal(bySku.get('SKU-NEW')[9], '0 → 2');

  // ERP glitch safety guard: >30% of >=50 stocked SKUs dropping to 0 at once is skipped
  const glitchCat = Array.from({ length: 60 }, (_, idx) => [`GL-${idx}`, '', '', `Prod ${idx}`, '', '', '', '', '', '', '', '', '', 'PROV']);
  const glitchPrev = Array.from({ length: 60 }, () => makeWarehouseRow(2, 0, { 6: 2 }));
  const glitchOut = Array.from({ length: 60 }, (_, idx) => idx < 30 ? makeWarehouseRow(0, 0, { 6: 0 }) : makeWarehouseRow(2, 0, { 6: 2 }));
  const glitchInserted = env.context.registrarCambiosBodegasDeSync_(ss, {
    erpOk: true,
    catRange: glitchCat,
    prevOAw: glitchPrev,
    outMatrix: glitchOut
  });
  assert.equal(glitchInserted, 0, 'Glitch safety guard must skip mass-zero drop');
});

test('Frontend Cambios en bodegas tab resolves photos (row.fotoUrl -> CREATA_INV_DATA -> placeholder), filters, opens lightbox, and exports CSV', async () => {
  const histCode = fs.readFileSync(HIST_JS_PATH, 'utf8');
  const byId = new Map();

  function parseIdsIntoMap(html) {
    const tagRe = /<([a-zA-Z0-9]+)([^>]*?\bid="([^"]+)"[^>]*)>/g;
    let m;
    while ((m = tagRe.exec(html)) !== null) {
      const [, tag, attrStr, id] = m;
      let el = byId.get(id);
      if (!el) {
        el = makeEl(tag, id);
        byId.set(id, el);
      }
      if (/\bcm-hidden\b/.test(attrStr)) el.classList.add('cm-hidden');
      else el.classList.remove('cm-hidden');
    }
  }

  function makeEl(tag, id = '') {
    let _html = '';
    let _text = '';
    const classes = new Set();
    const attrs = new Map();
    const elListeners = new Map();
    const el = {
      id,
      tagName: String(tag || 'DIV').toUpperCase(),
      value: '',
      disabled: false,
      style: {},
      dataset: {},
      options: [],
      get innerHTML() { return _html; },
      set innerHTML(v) {
        _html = String(v || '');
        parseIdsIntoMap(_html);
        if (el.tagName === 'SELECT') {
          const opts = [];
          const optRe = /<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi;
          let om;
          while ((om = optRe.exec(_html)) !== null) opts.push({ value: om[1], textContent: om[2] });
          el.options = opts;
        }
      },
      get textContent() { return _text; },
      set textContent(v) { _text = String(v ?? ''); },
      classList: {
        add(...cs) { cs.forEach((c) => classes.add(c)); },
        remove(...cs) { cs.forEach((c) => classes.delete(c)); },
        toggle(c, force) {
          if (force === undefined) return classes.has(c) ? (classes.delete(c), false) : (classes.add(c), true);
          if (force) classes.add(c); else classes.delete(c);
          return !!force;
        },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      addEventListener(ev, fn) {
        if (!elListeners.has(ev)) elListeners.set(ev, []);
        elListeners.get(ev).push(fn);
      },
      removeEventListener() {},
      dispatchClick(targetEl) { for (const fn of elListeners.get('click') || []) fn({ target: targetEl }); },
      dispatchChange(targetEl) { for (const fn of elListeners.get('change') || []) fn({ target: targetEl }); },
      querySelector(sel) { return sel && sel.startsWith('#') ? (byId.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; }
    };
    return el;
  }

  const rootEl = makeEl('DIV', 'inAppHistorialRoot');
  const storage = new Map();
  const session = {
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'IRVIN KEVIN REYNA VALDEZ',
    puesto: 'Administrador General',
    isAdmin: true,
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    authToken: 'tok_kevin_bodegas'
  };
  storage.set('creata_inv_advisor_session_v1', JSON.stringify(session));

  let capturedCsv = '';
  const snapCambios = [
    {
      fechaHora: '24/12/2026 11:00:00',
      sku: 'SKU-DIRECT',
      nombre: 'SILLA CON FOTO DIRECTA',
      proveedor: 'PROVEEDOR 1',
      tipoCambio: 'ENTRADA',
      bodegaUbicacion: 'CEDIS BODEGA',
      antes: '2',
      despues: '5',
      delta: '+3',
      totalAntesDespues: '2 → 5',
      fotoUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz999999/view'
    },
    {
      fechaHora: '24/12/2026 10:55:00',
      sku: 'SKU-INV',
      nombre: 'MESA CON FOTO EN INVENTARIO',
      proveedor: 'PROVEEDOR 2',
      tipoCambio: 'TRASPASO',
      bodegaUbicacion: 'CEDIS BODEGA → PLAYA PISO',
      antes: '3 / 0',
      despues: '2 / 1',
      delta: '⇄ 1',
      totalAntesDespues: '3 → 3',
      fotoUrl: ''
    },
    {
      fechaHora: '24/12/2026 10:50:00',
      sku: 'SKU-NO-PHOTO',
      nombre: 'PRODUCTO SIN FOTO',
      proveedor: 'PROVEEDOR 3',
      tipoCambio: 'AGOTADO',
      bodegaUbicacion: 'PLAYA PISO',
      antes: '1',
      despues: '0',
      delta: '-1',
      totalAntesDespues: '1 → 0',
      fotoUrl: ''
    }
  ];

  const win = {
    CREATA_INV_DATA: [
      { s: 'SKU-INV', f: 'https://fotos-anipa.kevin-reyna.workers.dev/img/SKU-INV.webp' }
    ],
    document: {
      visibilityState: 'visible',
      head: { appendChild() {}, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      createElement(tag) { const el = makeEl(tag); el.click = () => {}; return el; },
      addEventListener() {},
      removeEventListener() {},
      execCommand() { return true; }
    },
    navigator: { userAgent: 'Mozilla/5.0' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    location: { href: '' },
    fetch: async (_url, opts) => {
      if (opts && opts.method === 'POST') {
        const body = JSON.parse(opts.body || '{}');
        if (body.action === 'hist_get_fast_snapshot') {
          return {
            ok: true,
            json: async () => ({
              ok: true,
              mode: 'full',
              rev: 'rev1',
              isAdmin: true,
              sheets: {
                COTIZACIONES_EN_VIVO: [],
                HISTORIAL: [],
                CAMBIOS_BODEGAS: []
              },
              cambiosBodegas: snapCambios,
              catalogItems: []
            })
          };
        }
        return { ok: true, json: async () => ({ ok: true, users: [], guests: [] }) };
      }
      return { ok: false, text: async () => '' };
    },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (fn) => { const t = setTimeout(fn, 0); if (t && t.unref) t.unref(); return t; },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t && t.unref) t.unref(); return t; },
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    URL: { createObjectURL: () => 'blob:csv', revokeObjectURL: () => {} },
    Blob: class FakeBlob { constructor(parts) { capturedCsv = (parts || []).join(''); } },
    AbortController,
    console
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(histCode, win, { filename: 'historial-app.js' });
  win.CreataHistorialModule.mount(rootEl, { session });
  await new Promise((r) => setTimeout(r, 40));

  assert.equal(byId.get('hist_tabCountBodegas').textContent, '3');

  const html = byId.get('hist_bodegasEntriesContainer').innerHTML;
  assert.match(html, /lh3\.googleusercontent\.com\/d\/1AbCdEfGhIjKlMnOpQrStUvWxYz999999=w900/, 'Direct Drive fotoUrl resolved to preview');
  assert.match(html, /fotos-anipa\.kevin-reyna\.workers\.dev\/img\/SKU-INV\.webp/, 'SKU photo resolved from CREATA_INV_DATA');
  assert.match(html, /Sin foto/, 'Placeholder shown when product has no photo');
  assert.match(html, /CEDIS BODEGA → PLAYA PISO/);
  assert.match(html, /⛔ Agotado/);

  // Click thumbnail -> opens existing protected photo lightbox
  const thumbBtn = {
    getAttribute: (k) => (k === 'data-hist-open-bodega-photo' ? '0' : null),
    closest(sel) { return sel === '[data-hist-open-bodega-photo]' ? this : null; }
  };
  rootEl.dispatchClick(thumbBtn);
  assert.equal(byId.get('hist_photoPreviewModal').classList.contains('cm-hidden'), false, 'Lightbox opens on thumbnail click');
  assert.match(byId.get('hist_photoPreviewTitle').textContent, /SKU-DIRECT/);

  // Filter by warehouse
  const whSel = byId.get('hist_bodegasWarehouseSelect');
  whSel.setAttribute('data-hist-change', 'bodegas-warehouse');
  whSel.value = 'PLAYA PISO';
  rootEl.dispatchChange(whSel);
  const filteredHtml = byId.get('hist_bodegasEntriesContainer').innerHTML;
  assert.match(filteredHtml, /SKU-NO-PHOTO/);
  assert.doesNotMatch(filteredHtml, /SKU-DIRECT/);

  // Switch to bodegas tab & export CSV
  whSel.value = 'ALL';
  rootEl.dispatchChange(whSel);
  const tabBtn = byId.get('hist_tabBtn_bodegas');
  tabBtn.setAttribute('data-hist-tab', 'bodegas');
  tabBtn.closest = (sel) => (sel === '[data-hist-tab]' ? tabBtn : null);
  rootEl.dispatchClick(tabBtn);

  const csvBtn = {
    getAttribute: (k) => (k === 'data-hist-action' ? 'export-csv' : null),
    closest(sel) { return sel === '[data-hist-action]' ? this : null; }
  };
  rootEl.dispatchClick(csvBtn);
  assert.match(capturedCsv, /FECHA_HORA,SKU,NOMBRE,PROVEEDOR,TIPO_CAMBIO,BODEGA_UBICACION/);
  assert.match(capturedCsv, /SKU-DIRECT/);
  assert.match(capturedCsv, /SKU-INV/);
  assert.match(capturedCsv, /SKU-NO-PHOTO/);
});
