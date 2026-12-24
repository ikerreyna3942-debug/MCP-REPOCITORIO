import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function assembleHistorialFromSrc() {
  const srcDir = path.join(REPO_ROOT, 'src', 'historial');
  const files = [
    '01-config-utils-auth-and-sheets.js',
    '02-parsers-and-live-sync.js',
    '03-shell-markup-filters-and-renderers.js',
    '04-quote-pdf-and-photo-modals.js',
    '05-kevin-archive-and-sales-analysis.js',
    '06-tabs-csv-checkpoint-events-and-api.js'
  ];
  const body = files.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
  return `(function (global) {\n  'use strict';\n${body}\n})(window);\n`;
}

function createStrictHistorialHarness(snapshotSheets, { localAudits = [] } = {}) {
  const histCode = assembleHistorialFromSrc();
  const byId = new Map();

  function parseIds(html) {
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
    const listeners = new Map();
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
        parseIds(_html);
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
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeEventListener() {},
      querySelector(sel) { return sel && sel.startsWith('#') ? (byId.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; }
    };
    return el;
  }

  const rootEl = makeEl('DIV', 'inAppHistorialRoot');
  const storage = new Map();
  const session = {
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'KEVIN REYNA',
    puesto: 'Administrador General',
    isAdmin: true,
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    authToken: 'tok_kevin_strict_test'
  };
  storage.set('creata_inv_advisor_session_v1', JSON.stringify(session));
  if (localAudits.length) {
    storage.set('creata_seg_audit_v1', JSON.stringify(localAudits));
  }

  const win = {
    document: {
      visibilityState: 'visible',
      head: { appendChild() {}, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      createElement(tag) { const el = makeEl(tag); el.click = () => {}; return el; },
      addEventListener() {},
      removeEventListener() {},
      execCommand: () => true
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
              rev: 'rev-strict-1',
              role: 'admin',
              isAdmin: true,
              sheets: snapshotSheets,
              catalogItems: [],
              cambiosBodegas: []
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
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
    Blob: class { constructor() {} },
    AbortController,
    console
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(histCode, win, { filename: 'historial-src-assembled.js' });
  win.CreataHistorialModule.mount(rootEl, { session });
  return { win, rootEl, byId };
}

test('Task 2 (Historial -> Cotizaciones): keeps ONLY app-created quotes >= 23/12/2026 starting with anchor DTC35051, excluding pre-cutoff & ERP quotes', async () => {
  const quotesHeader = [
    'ORDEN_SUCURSAL', 'FOLIO_SMUEBLERIA', 'ID_COTIZACION_ERP', 'FECHA_HORA', 'MODALIDAD_ORIGEN',
    'HOJA_UBICACION', 'TIENDA_ERP', 'CORREO_ASESOR', 'NOMBRE_ASESOR', 'USUARIO_ERP',
    'ID_USUARIO_ERP', 'CLIENTE_PROYECTO', 'TELEFONO', 'MODALIDAD_CLIENTE', 'CATEGORIA_ERP',
    'ENTREGA_TENTATIVA', 'PARTIDAS_CANT', 'RESUMEN_SKUS', 'SUBTOTAL_SIN_IVA', 'IVA',
    'DESCUENTO_EXTRA', 'TOTAL_CON_IVA', 'ESTADO_ERP', 'NOTAS', 'ORIGEN_CREACION'
  ];
  const creataHeader = new Array(27).fill('');
  creataHeader[0] = 'ID';
  creataHeader[1] = 'FOLIO';
  creataHeader[2] = 'FECHA';
  creataHeader[3] = 'SUCURSAL';
  creataHeader[4] = 'ASESOR';
  creataHeader[5] = 'CORREO';
  creataHeader[24] = 'ESTATUS_ERP';
  creataHeader[25] = 'AVISO';
  creataHeader[26] = 'ORIGEN_CREACION';

  const makeCreataRow = (id, folio, fecha, origen, estatus = '', aviso = '') => {
    const r = new Array(27).fill('');
    r[0] = id; r[1] = folio; r[2] = fecha; r[3] = 'COLOSIO'; r[4] = 'JUAN CARLOS';
    r[5] = 'jc@creatamuebles.com'; r[7] = 'Cliente ' + folio; r[9] = 'SKU-1'; r[12] = '15000'; r[13] = '1';
    r[24] = estatus; r[25] = aviso; r[26] = origen;
    return r;
  };

  const h = createStrictHistorialHarness({
    COTIZACIONES_EN_VIVO: [
      quotesHeader,
      // Anchor quote #1 (Juan Carlos 23/12/2026, blank ORIGEN_CREACION in COTIZACIONES_EN_VIVO -> allowed)
      ['1', 'DTC35051', '2584772', '23/12/2026 11:00:41', 'SUCURSAL', 'COLOCIO', 'CREATA LIVING COLOSIO', 'jc@creatamuebles.com', 'JUAN CARLOS', 'JC', '10', 'Cliente JC', '9981112233', 'CONTADO', 'INTERIOR', '', '1', 'SALA-1 x1', '20000', '3200', '0', '23200', 'Registrada', '', ''],
      // Future app quote (24/12/2026) -> allowed
      ['2', 'PLY9001', '2584999', '24/12/2026 14:20:00', 'SUCURSAL', 'PLAYA', 'CREATA LIVING PLAYA', 'ana@creatamuebles.com', 'ANA LOPEZ', 'ANA', '11', 'Cliente Nuevo', '9842223344', 'CONTADO', 'INTERIOR', '', '1', 'MESA-1 x1', '10000', '1600', '0', '11600', 'Registrada', '', 'APP_COTIZACION'],
      // Pre-cutoff quote in COTIZACIONES_EN_VIVO (22/12/2026) -> EXCLUDED
      ['3', 'OLD-LIVE-1', '2584000', '22/12/2026 18:00:00', 'SUCURSAL', 'PLAYA', 'CREATA LIVING PLAYA', 'ana@creatamuebles.com', 'ANA LOPEZ', 'ANA', '11', 'Cliente Viejo', '9840000000', 'CONTADO', 'INTERIOR', '', '1', 'SILLA-1 x1', '5000', '800', '0', '5800', 'Registrada', '', 'APP_COTIZACION'],
      // Desktop ERP quote on 24/12/2026 -> EXCLUDED
      ['4', 'ERP-DESK-99', '2585000', '24/12/2026 15:00:00', 'SUCURSAL', 'PLAYA', 'CREATA LIVING PLAYA', 'ana@creatamuebles.com', 'ANA LOPEZ', 'ANA', '11', 'Cliente ERP', '9840000001', 'CONTADO', 'INTERIOR', '', '1', 'SILLA-2 x1', '5000', '800', '0', '5800', 'Registrada', '', 'ERP_SMUEBLERIA']
    ],
    COTIZACIONES_CREATA: [
      creataHeader,
      // Enrichment row for DTC35051 (contacted) -> enriches DTC35051 without duplicating
      makeCreataRow('C0', 'DTC35051', '23/12/2026 11:00', 'APP_COTIZACION', '', '23/12/2026 12:00'),
      // Legacy pre-23/12/2026 APP_COTIZACION in COTIZACIONES_CREATA -> EXCLUDED
      makeCreataRow('C1', 'DTC34956', '24/11/2026 10:00', 'APP_COTIZACION'),
      // Blank origin in COTIZACIONES_CREATA even after cutoff -> treated as DESCONOCIDO -> EXCLUDED
      makeCreataRow('C2', 'BLANK-ORIG-24', '24/12/2026 11:00', ''),
      // ERP origin after cutoff -> EXCLUDED
      makeCreataRow('C3', 'ERP-CREATA-24', '24/12/2026 12:00', 'ERP_SMUEBLERIA'),
      // Valid future APP_COTIZACION in COTIZACIONES_CREATA -> INCLUDED
      makeCreataRow('C4', 'CCB-APP-25', '25/12/2026 09:30', 'APP_COTIZACION')
    ],
    COTIZACIONES_ARCHIVADAS: [
      creataHeader,
      makeCreataRow('A1', 'ARCH-OLD-1', '10/12/2026 10:00', 'APP_COTIZACION', 'VENDIDA')
    ],
    CIERRES_COTIZACIONES: [],
    HISTORIAL_MOVIMIENTOS: [],
    HISTORIAL: []
  });

  await new Promise((r) => setTimeout(r, 40));

  assert.equal(h.byId.get('hist_tabCountQuotes').textContent, '3', 'Only DTC35051, PLY9001, and CCB-APP-25 must appear');
  const quotesHtml = h.byId.get('hist_quotesTableBody').innerHTML;
  assert.match(quotesHtml, /DTC35051/, 'Anchor quote DTC35051 must appear');
  assert.match(quotesHtml, /PLY9001/, 'Future app quote PLY9001 (24/12/2026) must appear');
  assert.match(quotesHtml, /CCB-APP-25/, 'Future APP_COTIZACION quote in COTIZACIONES_CREATA must appear');
  assert.match(quotesHtml, /Contactada/, 'DTC35051 must still be enriched with contact status from COTIZACIONES_CREATA');

  assert.doesNotMatch(quotesHtml, /OLD-LIVE-1/, 'Pre-23/12/2026 quote in COTIZACIONES_EN_VIVO must be excluded');
  assert.doesNotMatch(quotesHtml, /DTC34956/, 'Legacy pre-23/12/2026 quote in COTIZACIONES_CREATA must be excluded');
  assert.doesNotMatch(quotesHtml, /ARCH-OLD-1/, 'Legacy archived quote must be excluded');
  assert.doesNotMatch(quotesHtml, /ERP-DESK-99/, 'ERP_SMUEBLERIA quote must be excluded');
  assert.doesNotMatch(quotesHtml, /ERP-CREATA-24/, 'ERP quote in COTIZACIONES_CREATA must be excluded');
  assert.doesNotMatch(quotesHtml, /BLANK-ORIG-24/, 'Blank origin in COTIZACIONES_CREATA must be excluded');
});

test('Task 3 (Historial -> Seguimiento): keeps ONLY human Seguimiento app actions and excludes COTIZADOR_MODAL_ENVIAR, SYNC, and ERP auto-closures', async () => {
  const h = createStrictHistorialHarness(
    {
      COTIZACIONES_EN_VIVO: [],
      COTIZACIONES_CREATA: [],
      COTIZACIONES_ARCHIVADAS: [],
      CIERRES_COTIZACIONES: [
        ['FECHA', 'FOLIO', 'SUCURSAL', 'ASESOR', 'CORREO', 'CLIENTE', 'TEL', 'ESTATUS', 'MOTIVO', 'COMENTARIOS'],
        // Real human closure from Seguimiento app -> INCLUDED
        ['24/12/2026 10:00', 'DTC35051', 'COLOSIO', 'JUAN CARLOS', 'jc@creatamuebles.com', 'Cliente JC', '', 'GANADA', 'Cliente confirmó', 'Cerrada desde app Seguimiento'],
        // Auto ERP closure -> EXCLUDED
        ['24/12/2026 10:05', 'DTC35052', 'COLOSIO', 'AppsScript Cloud 24/7', 'bot@creatamuebles.com', 'Cliente Bot', '', 'GANADA', 'Venta concretada en S Mueblería', 'Archivado automáticamente'],
        // Cotizador modal send -> EXCLUDED
        ['24/12/2026 10:06', 'DTC35053', 'COLOSIO', 'JUAN CARLOS', 'jc@creatamuebles.com', 'Cliente Mod', '', 'CONTACTADA', 'COTIZADOR_MODAL_ENVIAR', 'Enviado desde modal cotizador']
      ],
      HISTORIAL_MOVIMIENTOS: [
        ['FECHA', 'TIPO', 'USUARIO', 'CORREO', 'SUCURSAL', 'ACCION', 'DETALLE'],
        // Real Seguimiento WhatsApp -> INCLUDED
        ['24/12/2026 10:10', 'WHATSAPP', 'JUAN CARLOS', 'jc@creatamuebles.com', 'COLOSIO', 'WhatsApp Folio DTC35051', 'Seguimiento enviado'],
        // Real Seguimiento Email -> INCLUDED
        ['24/12/2026 10:12', 'EMAIL', 'JUAN CARLOS', 'jc@creatamuebles.com', 'COLOSIO', 'Correo Folio DTC35051', 'Propuesta enviada'],
        // Real Seguimiento Telefono -> INCLUDED
        ['24/12/2026 10:14', 'TELEFONO', 'JUAN CARLOS', 'jc@creatamuebles.com', 'COLOSIO', 'Teléfono Folio DTC35051', '9981112233'],
        // COTIZADOR_MODAL_ENVIAR noise -> EXCLUDED
        ['24/12/2026 10:15', 'WHATSAPP', 'JUAN CARLOS', 'jc@creatamuebles.com', 'COLOSIO', 'Envío rápido Folio DTC35051', 'Origen: COTIZADOR_MODAL_ENVIAR'],
        // SYNC noise -> EXCLUDED
        ['24/12/2026 10:16', 'SYNC', 'Sincronizador Automático', 'bot@creatamuebles.com', 'TODAS', 'SYNC ERP', 'Actualización automática'],
        // Bot user with WHATSAPP type -> EXCLUDED
        ['24/12/2026 10:17', 'WHATSAPP', 'AppsScript Cloud 24/7', 'bot@creatamuebles.com', 'TODAS', 'Auto aviso Folio DTC35051', 'SYNC_ERP']
      ],
      HISTORIAL: [
        ['TITULO'], [], [], [], [],
        ['FECHA Y HORA', 'CLASIFICACIÓN', 'MÓDULO / ARCHIVO', 'EVENTO / MOVIMIENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE', 'ANÁLISIS'],
        // Real Seguimiento app event in HISTORIAL -> INCLUDED
        ['24/12/2026 10:20', 'MOVIMIENTO', 'SEGUIMIENTO_COTIZACIONES', 'SEG_WHATSAPP', '✅ OK', 'ANA LOPEZ', 'PLAYA', 'PLY9001', '{"folio":"PLY9001","phone":"9842223344"}', 'OK'],
        // COTIZADOR_MODAL_ENVIAR in HISTORIAL -> EXCLUDED
        ['24/12/2026 10:21', 'MOVIMIENTO', 'SEGUIMIENTO_COTIZACIONES', 'SEG_WHATSAPP', '✅ OK', 'ANA LOPEZ', 'PLAYA', 'PLY9002', '{"folio":"PLY9002","origen":"COTIZADOR_MODAL_ENVIAR"}', 'OK']
      ]
    },
    {
      localAudits: [
        { tipo: 'WHATSAPP', fecha_hora: '24/12/2026 10:30', sucursal: 'PLAYA', usuario: 'ANA LOPEZ', email: 'ana@creatamuebles.com', accion: 'WhatsApp Folio PLY9003', detalle: 'COTIZADOR_MODAL_ENVIAR' }
      ]
    }
  );

  await new Promise((r) => setTimeout(r, 40));

  assert.equal(h.byId.get('hist_tabCountSeg').textContent, '5', 'Exactly 5 real Seguimiento app entries (CIERRE + WHATSAPP + EMAIL + TELEFONO + SEG_WHATSAPP PLY9001) must appear');
  const segHtml = h.byId.get('hist_segTableBody').innerHTML;
  assert.match(segHtml, /DTC35051/);
  assert.match(segHtml, /PLY9001/);
  assert.match(segHtml, /Cliente confirmó/);
  assert.match(segHtml, /Propuesta enviada/);
  assert.match(segHtml, /9981112233/);

  assert.doesNotMatch(segHtml, /COTIZADOR_MODAL_ENVIAR/, 'COTIZADOR_MODAL_ENVIAR must be excluded from Seguimiento');
  assert.doesNotMatch(segHtml, /DTC35052/, 'Auto ERP closure must be excluded from Seguimiento');
  assert.doesNotMatch(segHtml, /DTC35053/, 'Cotizador modal closure must be excluded from Seguimiento');
  assert.doesNotMatch(segHtml, /PLY9002/, 'COTIZADOR_MODAL_ENVIAR event in HISTORIAL must be excluded');
  assert.doesNotMatch(segHtml, /PLY9003/, 'COTIZADOR_MODAL_ENVIAR audit in localStorage must be excluded');
  assert.doesNotMatch(segHtml, /AppsScript Cloud/, 'AppsScript Cloud bot entries must be excluded');
});

test('Security sandbox compatibility: extracted buildUnifiedSeguimientoData runs standalone with zero external helper ReferenceErrors', () => {
  const src02 = fs.readFileSync(path.join(REPO_ROOT, 'src', 'historial', '02-parsers-and-live-sync.js'), 'utf8');
  assert.ok(
    src02.includes("if (!h || h.normKind !== 'MOVIMIENTO' || h.modulo !== 'SEGUIMIENTO_COTIZACIONES') continue;"),
    'Must preserve exact normKind guard asserted by security_rbac_hardening.test.mjs'
  );
  const fnStart = src02.indexOf('function buildUnifiedSeguimientoData(');
  const hEnd = src02.indexOf('\n  function parsePhotosSheetRows(', fnStart);
  assert.ok(fnStart > 0 && hEnd > fnStart);
  const ctx = {
    SEG_CLOSURES_CACHE_KEY: 'k_c',
    SEG_AUDIT_CACHE_KEY: 'k_a',
    readJsonStorage: (_k, def) => def,
    cleanStr: (v) => String(v === null || v === undefined ? '' : v).trim(),
    normalizeEmail: (v) => String(v || '').trim().toLowerCase(),
    normalizeSearchText: (v) => String(v || '').trim().toLowerCase(),
    parseMxDateTime: () => 1700000000000,
    Object, Array, JSON, Set, String
  };
  vm.runInNewContext(`${src02.slice(fnStart, hEnd)}\nthis.buildUnifiedSeguimientoData = buildUnifiedSeguimientoData;`, ctx);
  const quotes = [{ folioErp: 'PL-200', segStatus: 'ABIERTA', segMotivo: '', segComentarios: '', segLastContact: '', _search: 'pl-200' }];
  const tl = ctx.buildUnifiedSeguimientoData(quotes, [], [], [
    {
      normKind: 'MOVIMIENTO',
      modulo: 'SEGUIMIENTO_COTIZACIONES',
      evento: 'SEG_CIERRE',
      fecha: '24/12/2026 11:00',
      referencia: 'PL-200',
      sucursal: 'PLAYA',
      usuario: 'Kevin Reyna',
      detalle: JSON.stringify({ folio: 'PL-200', estatus: 'GANADA', motivo: 'VALID_CLOSURE' })
    }
  ]);
  assert.equal(tl.length, 1);
  assert.equal(quotes[0].segStatus, 'GANADA');
});
