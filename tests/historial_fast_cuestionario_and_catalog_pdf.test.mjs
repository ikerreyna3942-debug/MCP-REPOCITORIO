import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const GAS_PATH = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const HIST_JS_PATH = path.join(REPO_ROOT, 'historial-app.js');
const CREAR_CAT_PATH = path.join(REPO_ROOT, 'crear-catalogo-app.js');

function readRepo(rel) {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

function makeFakeSheet(name, initialRows = []) {
  const rows = initialRows.map((r) => r.slice());
  return {
    _name: name,
    _rows: rows,
    getName: () => name,
    getLastRow: () => rows.length,
    getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
    getMaxRows: () => Math.max(rows.length, 50),
    getMaxColumns: () => Math.max(35, rows.reduce((m, r) => Math.max(m, r.length), 0)),
    insertRowAfter() {},
    insertColumnsAfter() {},
    deleteRow(rowIdx) {
      if (rowIdx >= 1 && rowIdx <= rows.length) rows.splice(rowIdx - 1, 1);
    },
    getRange(r, c, nr = 1, nc = 1) {
      return {
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = rows[r - 1 + i] || [];
            const slice = [];
            for (let j = 0; j < nc; j++) slice.push(row[c - 1 + j] ?? '');
            out.push(slice);
          }
          return out;
        },
        getDisplayValues() {
          return this.getValues().map((row) => row.map((v) => String(v ?? '')));
        },
        getValue() {
          const row = rows[r - 1] || [];
          return row[c - 1] ?? '';
        },
        getDisplayValue() {
          return String(this.getValue() ?? '');
        },
        setValue(val) {
          while (rows.length < r) rows.push([]);
          while (rows[r - 1].length < c) rows[r - 1].push('');
          rows[r - 1][c - 1] = val;
          return this;
        },
        setValues(vals) {
          for (let i = 0; i < vals.length; i++) {
            while (rows.length < r + i) rows.push([]);
            for (let j = 0; j < vals[i].length; j++) {
              while (rows[r - 1 + i].length < c + j) rows[r - 1 + i].push('');
              rows[r - 1 + i][c - 1 + j] = vals[i][j];
            }
          }
          return this;
        },
        setNumberFormat() { return this; },
        setFontWeight() { return this; },
        setBackground() { return this; },
        setFontColor() { return this; },
        setFontSize() { return this; },
        setHorizontalAlignment() { return this; },
        setVerticalAlignment() { return this; },
        setWrap() { return this; },
        merge() { return this; }
      };
    }
  };
}

function makeFakeSpreadsheet(sheetsMap) {
  return {
    _sheets: sheetsMap,
    getSheets() {
      return Object.values(sheetsMap);
    },
    getSheetByName(name) {
      return sheetsMap[name] || null;
    },
    insertSheet(name) {
      sheetsMap[name] = makeFakeSheet(name, []);
      return sheetsMap[name];
    }
  };
}

function buildGasHarness() {
  const gasSrc = fs.readFileSync(GAS_PATH, 'utf8');
  const scriptProps = new Map();
  const scriptCache = new Map();

  const histRows = [
    ['TITULO'], [], [], [], [],
    ['FECHA Y HORA', 'CLASIFICACIÓN', 'MÓDULO / ARCHIVO', 'EVENTO / MOVIMIENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE', 'ANÁLISIS'],
    ['13/12/2026 10:00', 'MOVIMIENTO', 'AppsScript · Gestor Fotos', 'VIDEO GUARDADO', '✅ OK', 'kevin.reyna@grupoanipa.com', 'FOTOS', 'VVID:SKU-100', 'Video MP4', 'OK']
  ];
  const quotesRows = [
    ['ORDEN_SUCURSAL', 'FOLIO_SMUEBLERIA', 'ID_COTIZACION_ERP', 'FECHA_HORA', 'MODALIDAD_ORIGEN', 'HOJA_UBICACION', 'TIENDA_ERP', 'CORREO_ASESOR', 'NOMBRE_ASESOR', 'USUARIO_ERP', 'ID_USUARIO_ERP', 'CLIENTE_PROYECTO', 'TELEFONO', 'MODALIDAD_CLIENTE', 'CATEGORIA_ERP', 'ENTREGA_TENTATIVA', 'PARTIDAS_CANT', 'RESUMEN_SKUS', 'SUBTOTAL_SIN_IVA', 'IVA', 'DESCUENTO_EXTRA', 'TOTAL_CON_IVA', 'ESTADO_ERP', 'NOTAS'],
    ['1', 'PL-100', '5001', '13/12/2026 09:00', 'APP', 'PLAYA', 'PLAYA', 'ana@creatamuebles.com', 'ANA LOPEZ', 'ANA', '12', 'Cliente Playa', '9841234567', 'CONTADO', 'INTERIOR', '', '1', 'SKU-1 x1', '10000', '1600', '0', '11600', 'Registrada', ''],
    ['2', 'PTC-200', '5002', '13/12/2026 09:10', 'APP', 'PTC', 'PUERTO CANCUN', 'pedro@creatamuebles.com', 'PEDRO RUIZ', 'PEDRO', '13', 'Cliente PTC', '9987654321', 'CONTADO', 'INTERIOR', '', '1', 'SKU-2 x1', '20000', '3200', '0', '23200', 'Registrada', '']
  ];
  const pregRows = [
    ['TITULO PREGUNTA'],
    ['FECHA_HORA', 'ID_REGISTRO', 'OPCION_CLAVE', 'COMO_SE_ENTERO', 'TIENDA_SUCURSAL', 'ASESOR_USUARIO', 'CORREO_ASESOR', 'PUESTO_ROL', 'DISPOSITIVO'],
    ['13/12/2026 09:15', 'PI-1', 'INSTAGRAM', 'Instagram', 'PLAYA', 'ANA LOPEZ', 'ana@creatamuebles.com', 'ASESOR', 'iOS'],
    ['13/12/2026 09:20', 'PI-2', 'GOOGLE', 'Google / Maps', 'PUERTO CANCUN', 'PEDRO RUIZ', 'pedro@creatamuebles.com', 'ASESOR', 'Android']
  ];
  const payloadObj = { v: 4, dn: 'Catalogo_Sala', ct: 'Cliente Playa', tp: 'recuadro', f: ['precio', 'medidas'], d: [['SKU-1', 'Sofá Aria', 'Salas', 'Sofás', 'Aria', '220x90', 'Lino', 'Beige', 'Parota', 'Natural', 15000, 3, 2, 1, 0, '', '', 1, '', '', '', 'Lino Beige', '']] };
  const catRows = [
    ['TITULO CATALOGOS'],
    ['FECHA', 'ID', 'TIPO', 'NOMBRE', 'CLIENTE', 'ASESOR', 'CORREO', 'SUCURSAL', 'WHATSAPP', 'PRODUCTOS', 'ESTATUS', 'FECHA_RESPUESTA', 'RESPUESTA', 'URL', 'PAYLOAD_JSON'],
    ['13/12/2026 09:30', 'CAT-20261213-1001', 'PDF', 'Catalogo_Sala', 'Cliente Playa', 'ANA LOPEZ', 'ana@creatamuebles.com', 'PLAYA', '9841234567', 1, 'SIN RESPUESTA', '', '', '', JSON.stringify(payloadObj)],
    ['13/12/2026 09:35', 'CAT-20261213-1002', 'URL', 'Propuesta_PTC', 'Cliente PTC', 'PEDRO RUIZ', 'pedro@creatamuebles.com', 'PUERTO CANCUN', '9987654321', 2, 'RESPONDIÓ', '13/12/2026 10:00', 'Cliente: Cliente PTC · • 1x Sofá Aria (SKU: SKU-1)', 'https://is.gd/creata1', JSON.stringify(payloadObj)]
  ];
  const demandaRows = [
    ['TITULO DEMANDA'],
    ['FECHA', 'ID_REGISTRO', 'SKU', 'MODELO', 'PIEZAS', 'COMENTARIOS', 'ASESOR', 'PUESTO', 'SUCURSAL', 'C10', 'C11', 'C12', 'ESTATUS'],
    ['13/12/2026 09:40', 'DEM-1', 'SKU-99', 'Mesa Roble', 2, 'Urge', 'ANA LOPEZ', 'ASESOR', 'PLAYA', '', '', '', 'PENDIENTE']
  ];
  const sugRows = [
    ['TITULO SUG'],
    ['FECHA', 'ID_SUGERENCIA', 'AMBIENTE', 'TIPO_DE_PRODUCTO', 'COMENTARIOS', 'ASESOR', 'PUESTO', 'SUCURSAL', 'ESTATUS'],
    ['13/12/2026 09:45', 'SUG-1', 'Exterior', 'Camastro', 'Tejido beige', 'ANA LOPEZ', 'ASESOR', 'PLAYA', 'PENDIENTE']
  ];
  const cuentasHeader = [
    'NO', 'AREA', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE_TEMPORAL', 'CONTRASENA', 'ASESOR_ERP', 'DESCUENTO',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP', 'COL14', 'COL15',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA', 'VER_CATALOGO_DISENO',
    'COLOCIO', 'PLAYA', 'PTC', 'CASA CREATA', 'PROYECTOS', 'VER_CREAR_CATALOGO', 'VER_PREGUNTA_INICIAL',
    'PLATAFORMA_WEB', 'PLATAFORMA_APP_WEB', 'PLATAFORMA_APP_MOVIL', 'PLATAFORMA_PROGRAMA'
  ];
  const cuentasRows = [
    ['TITULO CUENTAS'],
    cuentasHeader,
    [1, 'ADMINISTRADOR', 'KEVIN REYNA', 'Administrador General', 'kevin.reyna@grupoanipa.com', '', 'KevinPass123!', 'KEVIN', '100%', 'SI', 'SI', 'SI', 'SI', '', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI'],
    [2, 'PLAYA', 'ANA LOPEZ', 'ASESOR', 'ana@creatamuebles.com', '', 'AnaPass123!', 'ANA', '24%', 'SI', 'SI', 'SI', 'NO', '', '', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'SI', 'NO', 'NO', 'NO', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI']
  ];

  const ssInv = makeFakeSpreadsheet({
    HISTORIAL: makeFakeSheet('HISTORIAL', histRows),
    COTIZACIONES_EN_VIVO: makeFakeSheet('COTIZACIONES_EN_VIVO', quotesRows),
    PREGUNTA_INICIAL: makeFakeSheet('PREGUNTA_INICIAL', pregRows),
    CATALOGOS_CREADOS: makeFakeSheet('CATALOGOS_CREADOS', catRows),
    DEMANDA_SIN_STOCK: makeFakeSheet('DEMANDA_SIN_STOCK', demandaRows),
    SUGERENCIAS_DE_COMPRA: makeFakeSheet('SUGERENCIAS_DE_COMPRA', sugRows),
    'FOTOS NUEVAS': makeFakeSheet('FOTOS NUEVAS', [['SKU', 'NOMBRE', 'URL']]),
    'CUENTAS ADMINISTRATIVAS': makeFakeSheet('CUENTAS ADMINISTRATIVAS', cuentasRows),
    plantilla: makeFakeSheet('plantilla', [[''], [''], ['']])
  });

  const ssSeg = makeFakeSpreadsheet({
    COTIZACIONES_CREATA: makeFakeSheet('COTIZACIONES_CREATA', [['ID', 'FOLIO', 'FECHA', 'SUCURSAL', 'ASESOR', 'CORREO']]),
    COTIZACIONES_ARCHIVADAS: makeFakeSheet('COTIZACIONES_ARCHIVADAS', [['ID', 'FOLIO', 'FECHA', 'SUCURSAL', 'ASESOR', 'CORREO']]),
    CIERRES_COTIZACIONES: makeFakeSheet('CIERRES_COTIZACIONES', [['FECHA', 'FOLIO', 'SUCURSAL', 'ASESOR', 'CORREO', 'ESTATUS']]),
    HISTORIAL_MOVIMIENTOS: makeFakeSheet('HISTORIAL_MOVIMIENTOS', [['FECHA', 'ACCION', 'ASESOR', 'CORREO', 'SUCURSAL']])
  });

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Logger: { log() {} },
    SpreadsheetApp: {
      openById(id) {
        return String(id) === '1_XBmM6WPJ2kI89RvzPO7JchHu_xL1zSnssUfUHRQ-cg' ? ssSeg : ssInv;
      },
      getActiveSpreadsheet: () => ssInv,
      flush() {}
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (scriptProps.has(k) ? scriptProps.get(k) : null),
        setProperty: (k, v) => { scriptProps.set(k, String(v)); },
        deleteProperty: (k) => { scriptProps.delete(k); }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (scriptCache.has(k) ? scriptCache.get(k) : null),
        put: (k, v) => { scriptCache.set(k, String(v)); },
        remove: (k) => { scriptCache.delete(k); }
      })
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        releaseLock() {}
      })
    },
    Utilities: {
      formatDate: (_d, _tz, fmt) => (fmt === 'yyyyMMdd' ? '20261213' : '2026-12-13 10:00'),
      getUuid: () => '11111111-2222-3333-4444-555555555555',
      computeDigest: (_alg, str) => Array.from(Buffer.from(String(str || ''))),
      computeHmacSha256Signature: (msg, key) => Array.from(Buffer.from(String(msg || '') + ':' + String(key || ''))),
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes).toString('base64url'),
      base64DecodeWebSafe: (str) => Array.from(Buffer.from(String(str), 'base64url')),
      newBlob: (data) => {
        const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
        return {
          getDataAsString: () => buf.toString('utf8'),
          getBytes: () => Array.from(buf)
        };
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({
        _text: txt,
        setMimeType() { return this; },
        getContent() { return txt; }
      })
    },
    Session: { getScriptTimeZone: () => 'America/Cancun' }
  };

  vm.runInNewContext(gasSrc, sandbox, { filename: 'AppsScript_Creata_Drive_Sheets.gs' });
  // Stub auth helpers cleanly to focus on snapshot, catalog list, and audit logging
  sandbox.getAuthSpreadsheet_ = () => ssInv;
  return { sandbox, ssInv, ssSeg };
}

test('GAS Backend: hist_get_fast_snapshot returns role-scoped sheets, noop on matching sinceRev, invalidates on registrarEventoHistorial_, and handleInvCatalogAction_ merges Notifications + Historial contracts', () => {
  const { sandbox, ssInv } = buildGasHarness();

  const kevinTok = sandbox.issueInvAuthToken_('kevin.reyna@grupoanipa.com', 'CUENTAS ADMINISTRATIVAS');
  const anaTok = sandbox.issueInvAuthToken_('ana@creatamuebles.com', 'CUENTAS ADMINISTRATIVAS');

  // 1) Admin fast snapshot returns full scoped sheets + lightweight catalogItems with hasPayload (no raw PAYLOAD_JSON leaked)
  const adminSnap1 = sandbox.handleHistGetFastSnapshot_({ authToken: kevinTok, advisorEmail: 'kevin.reyna@grupoanipa.com' });
  assert.equal(adminSnap1.ok, true);
  assert.equal(adminSnap1.mode, 'full');
  assert.equal(adminSnap1.isAdmin, true);
  assert.ok(adminSnap1.rev, 'Snapshot must return rev');
  assert.equal(adminSnap1.sheets.PREGUNTA_INICIAL.length, 3, 'Admin sees header + 2 PREGUNTA_INICIAL rows');
  assert.equal(adminSnap1.sheets.HISTORIAL.length, 2, 'Admin sees HISTORIAL header + row');
  assert.equal(adminSnap1.catalogItems.length, 2, 'Admin sees both catalog entries');
  assert.equal(adminSnap1.catalogItems[0].hasPayload, true);
  assert.equal(adminSnap1.catalogItems[0].payloadJson, undefined, 'List snapshot must not ship heavy payloadJson');
  assert.ok(adminSnap1.catalogItems[0].correo && adminSnap1.catalogItems[0].advisorEmail && adminSnap1.catalogItems[0].correoAsesor);

  // 2) Calling again with same sinceRev returns instant noop
  const adminNoop = sandbox.handleHistGetFastSnapshot_({ authToken: kevinTok, advisorEmail: 'kevin.reyna@grupoanipa.com', sinceRev: adminSnap1.rev });
  assert.equal(adminNoop.ok, true);
  assert.equal(adminNoop.mode, 'noop');
  assert.equal(adminNoop.rev, adminSnap1.rev);

  // 3) Writing a HISTORIAL event bumps rev so next call returns full again
  sandbox.registrarEventoHistorial_(ssInv, {
    clasificacion: 'MOVIMIENTO',
    modulo: 'Test',
    evento: 'EVENTO_NUEVO',
    usuario: 'kevin.reyna@grupoanipa.com',
    sucursal: 'ADMIN',
    referencia: 'REF-1',
    detalle: 'Bump check'
  });
  const adminSnap2 = sandbox.handleHistGetFastSnapshot_({ authToken: kevinTok, advisorEmail: 'kevin.reyna@grupoanipa.com', sinceRev: adminSnap1.rev });
  assert.equal(adminSnap2.ok, true);
  assert.equal(adminSnap2.mode, 'full');

  // 4) Advisor fast snapshot is strictly scoped (no HISTORIAL/DEMANDA/SUGERENCIAS, only own PREGUNTA_INICIAL & catalogItems)
  const anaSnap = sandbox.handleHistGetFastSnapshot_({ authToken: anaTok, advisorEmail: 'ana@creatamuebles.com' });
  assert.equal(anaSnap.ok, true);
  assert.equal(anaSnap.isAdmin, false);
  assert.equal(anaSnap.sheets.HISTORIAL, undefined, 'Non-admin must never receive HISTORIAL sheet');
  assert.equal(anaSnap.sheets.PREGUNTA_INICIAL.length, 2, 'Advisor sees only header + own PREGUNTA_INICIAL row');
  assert.equal(anaSnap.catalogItems.length, 1, 'Advisor sees only own catalog');
  assert.equal(anaSnap.catalogItems[0].id, 'CAT-20261213-1001');

  // 5) Unified handleInvCatalogAction_ (list) supports limit up to 500, hasPayload, correo/advisorEmail/correoAsesor, items & catalogs
  const catListRes = sandbox.handleInvCatalogAction_({ subAction: 'list', authToken: kevinTok, advisorEmail: 'kevin.reyna@grupoanipa.com', limit: 300 }, false);
  assert.equal(catListRes.ok, true);
  assert.equal(catListRes.items.length, 2);
  assert.equal(catListRes.catalogs.length, 2);
  assert.equal(catListRes.items[0].hasPayload, true);
  assert.ok(catListRes.items[0].correoAsesor);
  assert.ok(catListRes.items[0].advisorEmail);

  // 6) Audit logging for admin user save (NEVER leaks password) & stock/sug status update
  const secretPw = 'SuperSecretClave999!';
  const saveUsrRes = sandbox.handleHistAdminUserSave_({
    authToken: kevinTok,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    user: {
      nombre: 'NUEVO ASESOR',
      correo: 'nuevo@creatamuebles.com',
      area: 'PLAYA',
      puesto: 'ASESOR',
      claveTemp: secretPw,
      claveDefinitiva: '',
      descuento: '24%',
      stores: { PLAYA: true },
      perms: { cotizador: true }
    }
  });
  assert.equal(saveUsrRes.ok, true);
  const histAfterSave = ssInv.getSheetByName('HISTORIAL')._rows;
  const saveLogRow = histAfterSave[histAfterSave.length - 1].join(' | ');
  assert.match(saveLogRow, /ALTA DE USUARIO ADMINISTRATIVO/);
  assert.match(saveLogRow, /clave temporal actualizada/);
  assert.ok(!saveLogRow.includes(secretPw), 'HISTORIAL audit MUST NEVER log plaintext passwords');

  const stRes = sandbox.handleHistUpdateStockSugStatus_({
    authToken: kevinTok,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    kind: 'DEMANDA',
    recordId: 'DEM-1',
    status: 'ATENDIDO'
  });
  assert.equal(stRes.ok, true);
  assert.equal(stRes.prevStatus, 'PENDIENTE');
  const stLogRow = ssInv.getSheetByName('HISTORIAL')._rows[ssInv.getSheetByName('HISTORIAL')._rows.length - 1].join(' | ');
  assert.match(stLogRow, /PENDIENTE → ATENDIDO/);

  const pushRes = sandbox.handleHistAdminPushConfig_({
    authToken: kevinTok,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    subAction: 'save',
    topic: 'creata_canal_privado_01',
    enabled: true
  });
  assert.equal(pushRes.ok, true);
  const pushLogRow = ssInv.getSheetByName('HISTORIAL')._rows[ssInv.getSheetByName('HISTORIAL')._rows.length - 1].join(' | ');
  assert.match(pushLogRow, /PUSH 24\/7/);
});

test('Frontend Historial + Crear Catálogo: SWR instant hydration, lazy viewport render, Cuestionario breakdown/CSV, VVID video categorization & saved Catalog PDF without mutating active draft', async () => {
  const histCode = fs.readFileSync(HIST_JS_PATH, 'utf8');
  const crearCatCode = fs.readFileSync(CREAR_CAT_PATH, 'utf8');

  const byId = new Map();
  function parseIds(html) {
    const tagRe = /<([a-zA-Z0-9]+)([^>]*?\bid="([^"]+)"[^>]*)>/g;
    let m;
    while ((m = tagRe.exec(html)) !== null) {
      const [, tag, attrStr, id] = m;
      let el = byId.get(id);
      if (!el) { el = makeEl(tag, id); byId.set(id, el); }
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
    return {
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
        if (this.tagName === 'SELECT') {
          const opts = [];
          const optRe = /<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi;
          let om;
          while ((om = optRe.exec(_html)) !== null) opts.push({ value: om[1], textContent: om[2] });
          this.options = opts;
        }
      },
      get textContent() { return _text; },
      set textContent(v) { _text = String(v ?? ''); },
      classList: {
        add(...cs) { cs.forEach((c) => classes.add(c)); },
        remove(...cs) { cs.forEach((c) => classes.delete(c)); },
        toggle(c, force) {
          if (force === undefined) { if (classes.has(c)) { classes.delete(c); return false; } classes.add(c); return true; }
          if (force) classes.add(c); else classes.delete(c);
          return !!force;
        },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      addEventListener(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
      removeEventListener() {},
      dispatch(ev, targetEl) { for (const fn of listeners.get(ev) || []) fn({ target: targetEl }); },
      querySelector(sel) { return (sel && sel.startsWith('#')) ? (byId.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; }
    };
  }

  const rootEl = makeEl('DIV', 'inAppHistorialRoot');
  const storage = new Map();
  const session = {
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'KEVIN REYNA',
    puesto: 'Administrador General',
    isAdmin: true,
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    authToken: 'tok_kevin_fast_test'
  };
  storage.set('creata_inv_advisor_session_v1', JSON.stringify(session));

  const savedPayload = {
    v: 4,
    dn: 'Catalogo_Test_PDF',
    ct: 'Cliente Demo',
    tp: 'recuadro',
    f: ['precio', 'medidas'],
    d: [['SKU-DEMO', 'Sillón Demo', 'Salas', 'Sillones', 'Demo', '90x85', 'Lino', 'Arena', 'Parota', 'Natural', 12000, 4, 2, 2, 0, '', '', 1, '', '', '', 'Lino Arena', '']]
  };

  let capturedCsv = '';
  let lastSnapshotPostBody = null;
  const win = {
    innerWidth: 1280,
    document: {
      visibilityState: 'visible',
      head: { appendChild(s) { if (s && typeof s.onerror === 'function') setTimeout(() => s.onerror(), 0); }, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      createElement(tag) { const el = makeEl(tag); el.click = () => {}; el.remove = () => {}; return el; },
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
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', protocol: 'https:' },
    fetch: async (_url, opts) => {
      if (opts && opts.method === 'POST') {
        const body = JSON.parse(opts.body || '{}');
        if (body.action === 'hist_get_fast_snapshot') {
          lastSnapshotPostBody = body;
          return {
            ok: true,
            json: async () => ({
              ok: true,
              mode: 'full',
              rev: '1765650000:1',
              role: 'admin',
              isAdmin: true,
              sheets: {
                COTIZACIONES_EN_VIVO: [
                  ['ORDEN_SUCURSAL', 'FOLIO_SMUEBLERIA', 'ID_COTIZACION_ERP', 'FECHA_HORA', 'MODALIDAD_ORIGEN', 'HOJA_UBICACION', 'TIENDA_ERP', 'CORREO_ASESOR', 'NOMBRE_ASESOR', 'USUARIO_ERP', 'ID_USUARIO_ERP', 'CLIENTE_PROYECTO', 'TELEFONO', 'MODALIDAD_CLIENTE', 'CATEGORIA_ERP', 'ENTREGA_TENTATIVA', 'PARTIDAS_CANT', 'RESUMEN_SKUS', 'SUBTOTAL_SIN_IVA', 'IVA', 'DESCUENTO_EXTRA', 'TOTAL_CON_IVA', 'ESTADO_ERP', 'NOTAS'],
                  ['1', 'PL-777', '777', '13/12/2026 10:00', 'APP', 'PLAYA', 'PLAYA', 'ana@creatamuebles.com', 'ANA LOPEZ', 'ANA', '12', 'Cliente Demo', '9840001122', 'CONTADO', 'INTERIOR', '', '1', 'SKU-DEMO x1', '10000', '1600', '0', '11600', 'Registrada', '']
                ],
                PREGUNTA_INICIAL: [
                  ['FECHA_HORA', 'ID_REGISTRO', 'OPCION_CLAVE', 'COMO_SE_ENTERO', 'TIENDA_SUCURSAL', 'ASESOR_USUARIO', 'CORREO_ASESOR', 'PUESTO_ROL', 'DISPOSITIVO'],
                  ['13/12/2026 09:00', 'PI-1', 'INSTAGRAM', 'Instagram', 'PLAYA', 'ANA LOPEZ', 'ana@creatamuebles.com', 'ASESOR', 'iOS'],
                  ['13/12/2026 09:05', 'PI-2', 'INSTAGRAM', 'Instagram', 'PLAYA', 'ANA LOPEZ', 'ana@creatamuebles.com', 'ASESOR', 'iOS'],
                  ['13/12/2026 09:10', 'PI-3', 'GOOGLE', 'Google / Maps', 'PUERTO CANCUN', 'PEDRO', 'pedro@creatamuebles.com', 'ASESOR', 'PC']
                ],
                HISTORIAL: [
                  ['FECHA Y HORA', 'CLASIFICACIÓN', 'MÓDULO / ARCHIVO', 'EVENTO / MOVIMIENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE', 'ANÁLISIS'],
                  ['13/12/2026 10:05', 'MOVIMIENTO', 'Configuración · Productos Cotizador', 'PRODUCTO RESTORE (ACTIVO)', '✅ OK', 'kevin.reyna@grupoanipa.com', 'ADMINISTRADOR', 'VVID:SKU-DEMO', 'Video asignado', 'OK'],
                  ['13/12/2026 10:06', 'MOVIMIENTO', 'CREAR_CATALOGO', 'CATALOGO_CREADO', '✅ OK', 'ANA LOPEZ', 'PLAYA', 'CAT-20261213-5555', 'Catálogo PDF creado', 'OK']
                ]
              },
              catalogItems: [
                { id: 'CAT-20261213-5555', fecha: '2026-12-13 10:00', tipo: 'PDF', nombre: 'Catalogo_Test_PDF', cliente: 'Cliente Demo', asesor: 'ANA LOPEZ', sucursal: 'PLAYA', productos: 1, estatus: 'SIN RESPUESTA', hasPayload: true }
              ],
              presence: { ok: true, users: [], guests: [], onlineCount: 0, offlineCount: 0 }
            })
          };
        }
        return { ok: true, json: async () => ({ ok: true }) };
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
    URL: { createObjectURL: () => 'blob:mock-pdf-or-csv', revokeObjectURL: () => {} },
    Blob: class FakeBlob { constructor(parts) { capturedCsv = (parts || []).join(''); } },
    AbortController,
    console
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(crearCatCode, win, { filename: 'crear-catalogo-app.js' });
  vm.runInNewContext(histCode, win, { filename: 'historial-app.js' });

  win.CreataHistorialModule.mount(rootEl, {
    session,
    catalogApi: async (sub, payload) => {
      if (sub === 'get' && payload && payload.catalogId === 'CAT-20261213-5555') {
        return { ok: true, catalogId: payload.catalogId, payload: savedPayload };
      }
      return { ok: true, items: [] };
    }
  });
  await new Promise((r) => setTimeout(r, 40));

  // 1) Fast snapshot was called and SWR cache persisted
  assert.ok(lastSnapshotPostBody, 'Must call hist_get_fast_snapshot');
  const cacheKey = 'creata_hist_fast_snap_v1:kevin.reyna@grupoanipa.com:admin';
  assert.ok(storage.has(cacheKey), 'SWR fast cache must be saved to localStorage');

  // 2) Lazy rendering with real viewport: hidden Cuestionario tab is not populated until switched to
  assert.equal(byId.get('hist_cuestionarioTableBody').innerHTML, '', 'Hidden tab must stay lazy before switching');
  win.CreataHistorialModule.selectTab('cuestionario');
  assert.match(byId.get('hist_cuestionarioBreakdown').innerHTML, /Instagram/);
  assert.match(byId.get('hist_cuestionarioBreakdown').innerHTML, /67%/);
  assert.match(byId.get('hist_cuestionarioTableBody').innerHTML, /Google \/ Maps/);

  // 3) Cuestionario CSV export
  const csvBtn = { getAttribute: (k) => (k === 'data-hist-action' ? 'export-csv' : null) };
  csvBtn.closest = (sel) => (sel === '[data-hist-action]' ? csvBtn : null);
  rootEl.dispatch('click', csvBtn);
  assert.match(capturedCsv, /COMO_SE_ENTERO/);
  assert.match(capturedCsv, /Instagram/);

  // 4) Bitácora keeps app-created 4 categories (Catálogos shown) and excludes FOTOS/VVID noise by default
  win.CreataHistorialModule.selectTab('historial');
  assert.match(byId.get('hist_historialEntriesContainer').innerHTML, /CATALOGO_CREADO/);
  assert.doesNotMatch(byId.get('hist_historialEntriesContainer').innerHTML, /VVID:SKU-DEMO/);

  // 5) Catalog PDF viewer/generator works via openSavedCatalogPdf without mutating builder state
  win.CreataHistorialModule.selectTab('catalogs');
  const pdfFilterBtn = { getAttribute: (k) => (k === 'data-hist-catalog-type' ? 'PDF' : null) };
  pdfFilterBtn.closest = (sel) => (sel === '[data-hist-catalog-type]' ? pdfFilterBtn : null);
  rootEl.dispatch('click', pdfFilterBtn);
  assert.match(byId.get('hist_catalogsContainer').innerHTML, /Ver PDF/);
  assert.match(byId.get('hist_catalogsContainer').innerHTML, /Descargar PDF/);

  const beforeSnap = win.CreataCrearCatalogoModule.getStateSnapshot();
  const pdfRes = await win.CreataCrearCatalogoModule.openSavedCatalogPdf(savedPayload, { id: 'CAT-20261213-5555', nombre: 'Catalogo_Test_PDF' }, { mode: 'view' });
  assert.equal(pdfRes.ok, true);
  assert.ok(pdfRes.method === 'blob' || pdfRes.method === 'html_fallback', 'Must produce PDF blob or printable HTML fallback');
  const afterSnap = win.CreataCrearCatalogoModule.getStateSnapshot();
  assert.equal(afterSnap.templateId, beforeSnap.templateId, 'Builder templateId must remain untouched after generating saved PDF');
  assert.equal(afterSnap.deliveryMode, beforeSnap.deliveryMode, 'Builder deliveryMode must remain untouched');
});

test('Client Creation Connections (C1-C3): Cotizador recovers token with 45s timeout, Crear Catálogo retries retryable & handles authRequired, and GAS doPost/Parche normalize authToken with try/catch', () => {
  const inv08b = readRepo('src/inventario/08b-clients-cart-pdf-and-submit.js');
  const cat02 = readRepo('src/crear-catalogo/02-payload-history-clients-and-replies.js');
  const gas02 = readRepo('src/apps-script/02-web-entrypoints-and-catalog-crud.gs');
  const parche = readRepo('AppsScript_Parche_Fotos_V2.gs');

  // C1: Cotizador recovers authToken & uses 45s timeout with skipOfflineQueue=true
  assert.match(inv08b, /recoverStoredInvAuthToken\(sess\)[\s\S]{0,900}callInvWebAppPost\('inv_create_erp_client',\s*createClientPayload,\s*45000,\s*true\)/);

  // C2: Crear Catálogo retries on retryable and checks authRequired & needsRedeploy
  assert.match(cat02, /_ctx\.clientApi\('inv_create_erp_client',\s*cliPayload\)[\s\S]{0,700}res\.retryable === true[\s\S]{0,700}res\.authRequired[\s\S]{0,400}res\.needsRedeploy/);

  // C3: Both GAS 02-web and Parche normalize body.authToken and wrap client handlers in try/catch
  for (const [label, src] of [['02-web', gas02], ['Parche', parche]]) {
    const mSearch = src.match(/if \(action === 'inv_search_erp_clients'\)[\s\S]{0,900}handleInvSearchErpClients_\(body\)/);
    assert.ok(mSearch && /extractAuthTokenFromRequest_\(e, body\)[\s\S]{0,200}handleInvSearchErpClients_/.test(mSearch[0]), `${label} inv_search_erp_clients must normalize authToken`);
    const mCreate = src.match(/if \(action === 'inv_create_erp_client'\)[\s\S]{0,900}handleInvCreateErpClient_\(body\)/);
    assert.ok(mCreate && /extractAuthTokenFromRequest_\(e, body\)[\s\S]{0,200}handleInvCreateErpClient_/.test(mCreate[0]), `${label} inv_create_erp_client must normalize authToken`);
  }
});

