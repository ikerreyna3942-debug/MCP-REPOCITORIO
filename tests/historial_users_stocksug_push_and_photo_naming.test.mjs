import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PROJ_A_GS = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const INV_JS = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const HIST_JS = fs.readFileSync(path.join(REPO_ROOT, 'historial-app.js'), 'utf8');
const ELECTRON_MAIN = fs.readFileSync(path.join(REPO_ROOT, 'native-app', 'electron', 'main.js'), 'utf8');
const SHEET_CONTROL = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';

function createBaseControlEnv() {
  const env = createMockGasEnvironment({
    activeSpreadsheetId: SHEET_CONTROL,
    scriptProperties: {
      INV_AUTH_SECRET: 'TEST_SECRET_HIST_USERS_PUSH_999'
    }
  });

  const folderSubida = env.makeFolder('1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ', 'SUBIDA DE FOTOS');
  env.makeFolder('1rPFbjvovC5fSDPHS29yYpbLwM90c-5L9', 'FOTOS NUEVAS CARGADO');

  // Exact CUENTAS ADMINISTRATIVAS layout matching ADMIN_PERM_COLUMNS_ (9..12, 15..19) & UNIFIED_STORE_COLUMNS_ (21..25)
  const headerRow = [
    '', 'TIPO / ÁREA', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña',
    'Usuario / ID Asesor', 'Descuento',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP',
    '', '',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA',
    '',
    'COLOCIO', 'PLAYA', 'PTC', 'CASA_CREATA', 'PROYECTOS'
  ];

  env.makeSpreadsheet(SHEET_CONTROL, 'Control de Productos', {
    HISTORIAL: [
      ['TÍTULO BITÁCORA'], [], [], [], [],
      ['FECHA', 'CLASIFICACIÓN', 'MÓDULO', 'EVENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE', 'ANÁLISIS']
    ],
    DEMANDA_SIN_STOCK: [
      ['CREATA · REGISTRO DE DEMANDA Y PIEZAS SOLICITADAS SIN STOCK'],
      ['FECHA_HORA', 'ID_SOLICITUD', 'SKU', 'NOMBRE_MODELO', 'CATEGORIA', 'COLOR_TELA_TAMANO', 'PIEZAS_SOLICITADAS', 'COMENTARIOS', 'STOCK_SISTEMA_ACTUAL', 'TIENDA_SUCURSAL', 'ASESOR', 'CORREO_ASESOR', 'ESTATUS'],
      ['26/11/2026 10:15', 'DEM-20261126-1001', 'MESA-ROMA', 'MESA DE COMEDOR ROMA', 'COMEDORES', 'NOGAL', 2, 'Cliente la necesita urgente para entrega viernes', '0 pzas', 'CREATA LIVING PLAYA', 'JULIO DE LA CRUZ RAMON', 'juliocruz@creatamuebles.com', 'PENDIENTE']
    ],
    SUGERENCIAS_DE_COMPRA: [
      ['CREATA · SUGERENCIAS DE COMPRA DE PRODUCTOS'],
      ['FECHA_HORA', 'ID_SUGERENCIA', 'INTERIOR_EXTERIOR', 'TIPO_DE_PRODUCTO', 'COMENTARIOS', 'ASESOR_USUARIO', 'PUESTO_ROL', 'TIENDA_SUCURSAL', 'ESTATUS'],
      ['26/11/2026 11:00', 'SUG-20261126-2001', 'EXTERIOR', 'SALA DE CUERDA NÁUTICA', 'Varios clientes pidieron sala exterior en tono arena', 'JULIO DE LA CRUZ RAMON', 'Asesor Interiorista', 'CREATA LIVING PLAYA', 'PENDIENTE']
    ],
    'CUENTAS ADMINISTRATIVAS': [
      headerRow,
      [
        '', 'TODAS LAS TIENDAS / CEDIS', 'IRVIN KEVIN REYNA VALDEZ', 'Administrador General', 'kevin.reyna@grupoanipa.com', '', 'KevinPass#1',
        'IRVIN KEVIN REYNA VALDEZ | CEDIS [ID: 38954]', '100%',
        'SI', 'SI', 'SI', 'SI', '', '', 'SI', 'SI', 'SI', 'SI', 'SI', '',
        'SI', 'SI', 'SI', 'SI', 'SI'
      ],
      [
        '', 'TODAS LAS TIENDAS / CEDIS', 'SANTIAGO TORRES', 'Administrador General', 'santiago.torres@grupoanipa.com', '', 'SantiPass#1',
        'SANTIAGO TORRES | ADMINISTRACION [ID: 24599]', '100%',
        'SI', 'SI', 'SI', 'SI', '', '', 'SI', 'SI', 'SI', 'SI', 'SI', '',
        'SI', 'SI', 'SI', 'SI', 'SI'
      ],
      [
        '', 'SUC. PLAYA', 'JULIO DE LA CRUZ RAMON', 'Asesor Interiorista', 'juliocruz@creatamuebles.com', '', 'JulioPass#1',
        'JULIO DE LA CRUZ RAMON | CREATA LIVING PLAYA [ID: 39822]', '24%',
        'SI', 'SI', 'NO', 'NO', '', '', 'NO', 'NO', 'NO', 'SI', 'NO', '',
        '', 'SI', '', '', ''
      ],
      [
        '', 'SUC. PLAYA', 'PAULA ASESORA DEMO', 'Asesor Interiorista', 'paula.demo@creatamuebles.com', 'TEMP-123', '',
        'PAULA DEMO | CREATA LIVING PLAYA [ID: 39899]', '20%',
        'SI', 'NO', 'NO', 'NO', '', '', 'NO', 'NO', 'NO', 'SI', 'NO', '',
        '', 'SI', '', '', ''
      ]
    ]
  });

  env.loadScript(PROJ_A_GS);
  return { env, ctx: env.context, folderSubida };
}

function loginAs(ctx, email, accessKey) {
  const raw = ctx.doPost({
    postData: { contents: JSON.stringify({ action: 'inv_login', email, accessKey }) }
  }).getContent();
  const parsed = JSON.parse(raw);
  assert.equal(parsed.ok, true, `Login failed for ${email}: ${raw}`);
  return parsed.authToken || parsed.user.authToken;
}

test('Advisor photo upload always saves as "<SKU> - <NOMBRE DEL PRODUCTO>.<ext>" and preserves visual assets', () => {
  const { ctx, folderSubida } = createBaseControlEnv();
  const julioToken = loginAs(ctx, 'juliocruz@creatamuebles.com', 'JulioPass#1');
  const jpegB64 = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]), Buffer.alloc(64, 0x11)]).toString('base64');
  const pngB64 = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]), Buffer.alloc(64, 0x22)]).toString('base64');

  // 1) Normal advisor upload with random phone filename -> saved as "<SKU> - <PRODUCTO>.jpg"
  const r1 = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'inv_upload_product_photo',
        authToken: julioToken,
        advisorEmail: 'juliocruz@creatamuebles.com',
        sku: 'ARIA-BI',
        productName: 'SALA MODULAR ARIA / GRIS',
        fileName: 'IMG_20261126_123456.jpg',
        dataUrl: 'data:image/jpeg;base64,' + jpegB64
      })
    }
  }).getContent());
  assert.equal(r1.ok, true, `Photo upload failed: ${JSON.stringify(r1)}`);
  assert.equal(r1.fileName, 'ARIA-BI - SALA MODULAR ARIA GRIS.jpg');

  // 2) Product name already prefixed with SKU -> deduplicated cleanly
  const r2 = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'inv_upload_product_photo',
        authToken: julioToken,
        advisorEmail: 'juliocruz@creatamuebles.com',
        sku: 'MESA-ROMA',
        productName: 'MESA-ROMA - MESA DE COMEDOR ROMA',
        fileName: 'WhatsApp Image 2026.png',
        dataUrl: 'data:image/png;base64,' + pngB64
      })
    }
  }).getContent());
  assert.equal(r2.ok, true);
  assert.equal(r2.fileName, 'MESA-ROMA - MESA DE COMEDOR ROMA.png');

  // 3) Visual cover asset (VCOV:) keeps original filename convention
  const r3 = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'inv_upload_product_photo',
        authToken: julioToken,
        advisorEmail: 'juliocruz@creatamuebles.com',
        sku: 'VCOV:SALA-ARIA',
        productName: 'Portada Sala Aria',
        fileName: 'portada_sala_aria.jpg',
        dataUrl: 'data:image/jpeg;base64,' + jpegB64
      })
    }
  }).getContent());
  assert.equal(r3.ok, true);
  assert.equal(r3.fileName, 'portada_sala_aria.jpg');

  // Client payload builder in inventario-app.js also sends "<SKU> - <NOMBRE>.jpg"
  assert.match(INV_JS, /cleanNameRaw\.toUpperCase\(\)\.indexOf\(cleanSkuPart\) === 0/);
  assert.match(INV_JS, /canonicalName = cleanSkuPart\s*\?\s*\(cleanSkuPart \+ \(cleanNamePart \? \(' - ' \+ cleanNamePart\.slice\(0, 80\)\) : ''\) \+ '\.jpg'\)/);
  assert.ok(folderSubida, 'SUBIDA DE FOTOS folder mock exists');
});

test('Kevin exclusive CUENTAS ADMINISTRATIVAS CRUD: lists plaintext saved/changed passwords, edits permissions J:T & stores V:Z without shifting cols 15..25, creates & deletes users', () => {
  const { ctx } = createBaseControlEnv();
  const kevinToken = loginAs(ctx, 'kevin.reyna@grupoanipa.com', 'KevinPass#1');
  const santiToken = loginAs(ctx, 'santiago.torres@grupoanipa.com', 'SantiPass#1');
  const julioToken = loginAs(ctx, 'juliocruz@creatamuebles.com', 'JulioPass#1');
  const paulaToken = loginAs(ctx, 'paula.demo@creatamuebles.com', 'TEMP-123');

  // 1) Advisor updates their password -> saved in Col G plaintext and cleared from Col F
  const updKey = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'inv_update_key',
        authToken: paulaToken,
        email: 'paula.demo@creatamuebles.com',
        currentKey: 'TEMP-123',
        newKey: 'MiClaveSegura2026'
      })
    }
  }).getContent());
  assert.equal(updKey.ok, true, `inv_update_key failed: ${JSON.stringify(updKey)}`);

  // 2) Non-Kevin admin & advisor are strictly blocked from hist_admin_users_list
  for (const [who, tok, em] of [
    ['Other Admin', santiToken, 'santiago.torres@grupoanipa.com'],
    ['Advisor', julioToken, 'juliocruz@creatamuebles.com']
  ]) {
    const denied = JSON.parse(ctx.doPost({
      postData: { contents: JSON.stringify({ action: 'hist_admin_users_list', authToken: tok, advisorEmail: em }) }
    }).getContent());
    assert.equal(denied.ok, false, `${who} must be forbidden from users list`);
    assert.equal(Boolean(denied.forbidden || denied.authRequired), true, `${who} must be rejected with forbidden/authRequired`);
  }

  // 3) Kevin lists users and immediately sees Paula's newly saved password!
  const listRes = JSON.parse(ctx.doPost({
    postData: { contents: JSON.stringify({ action: 'hist_admin_users_list', authToken: kevinToken, advisorEmail: 'kevin.reyna@grupoanipa.com' }) }
  }).getContent());
  assert.equal(listRes.ok, true);
  assert.equal(listRes.users.length, 4);
  const paulaRow = listRes.users.find((u) => u.correo === 'paula.demo@creatamuebles.com');
  assert.ok(paulaRow, 'Paula must appear in users list');
  assert.equal(paulaRow.claveTemp, '', 'Temp key must be empty after advisor set personal password');
  assert.equal(paulaRow.claveDefinitiva, 'MiClaveSegura2026', 'Kevin must see the exact saved password');
  assert.equal(paulaRow.perms.cotizador, true);
  assert.equal(paulaRow.perms.seguimiento, false);
  assert.equal(paulaRow.stores.PLAYA, true);
  assert.equal(paulaRow.stores.COLOCIO, false);

  // 4) Kevin edits Paula's permissions and stores via hist_admin_user_save (columns 13..14 reserved, 15..25 intact!)
  const saveEditRes = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_user_save',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        user: {
          rowNum: paulaRow.rowNum,
          area: 'SUC. PLAYA',
          nombre: 'PAULA ASESORA DEMO',
          puesto: 'Asesor Senior',
          correo: 'paula.demo@creatamuebles.com',
          claveTemp: '',
          claveDefinitiva: 'MiClaveSegura2026',
          asesorErp: paulaRow.asesorErp,
          descuento: '30%',
          perms: Object.assign({}, paulaRow.perms, { seguimiento: true, equipoInvitados: true }),
          stores: Object.assign({}, paulaRow.stores, { COLOCIO: true })
        }
      })
    }
  }).getContent());
  assert.equal(saveEditRes.ok, true, `Edit save failed: ${JSON.stringify(saveEditRes)}`);

  const ss = ctx.SpreadsheetApp.openById(SHEET_CONTROL);
  const sh = ss.getSheetByName('CUENTAS ADMINISTRATIVAS');
  const rawEdited = sh.getRange(paulaRow.rowNum, 1, 1, 26).getValues()[0];
  assert.equal(rawEdited[6], 'MiClaveSegura2026', 'Col G password intact');
  assert.equal(rawEdited[8], '30%', 'Col I discount updated');
  assert.equal(rawEdited[10], 'SI', 'Col K seguimiento updated to SI');
  assert.equal(rawEdited[13], '', 'Reserved col N (index 13) untouched');
  assert.equal(rawEdited[14], '', 'Reserved col O (index 14) untouched');
  assert.equal(rawEdited[15], 'SI', 'Col P equipoInvitados updated at exact index 15');
  assert.equal(rawEdited[21], 'SI', 'Col V COLOCIO enabled at exact index 21');
  assert.equal(rawEdited[22], 'SI', 'Col W PLAYA intact at exact index 22');

  // 4b) Kevin edits a permission on his OWN row (no password change) -> his authToken must remain valid!
  const kevinRow = listRes.users.find((u) => u.correo === 'kevin.reyna@grupoanipa.com');
  assert.ok(kevinRow, 'Kevin row must exist');
  const kevinSelfSave = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_user_save',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        user: {
          ...kevinRow,
          perms: { ...kevinRow.perms, fotosApp: false }
        }
      })
    }
  }).getContent());
  assert.equal(kevinSelfSave.ok, true, 'Self-row permission save must succeed');
  const postSelfCheck = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_users_list',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com'
      })
    }
  }).getContent());
  assert.equal(postSelfCheck.ok, true, 'Kevin authToken must stay valid after toggling permission on his own row');

  // 5) Kevin creates a brand new user
  const createRes = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_user_save',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        user: {
          rowNum: 0,
          area: 'SUC. PTC',
          nombre: 'NUEVO ASESOR PRUEBA',
          puesto: 'Asesor Interiorista',
          correo: 'nuevo.asesor@creatamuebles.com',
          claveTemp: 'INIT-999',
          claveDefinitiva: '',
          asesorErp: 'NUEVO | PTC [ID: 50001]',
          descuento: '20%',
          perms: { cotizador: true, seguimiento: false, historial: false, fotosApp: false, equipoInvitados: false, cambiarRol: false, gestionProductos: false, subirFoto: true, cambiarTienda: false },
          stores: { COLOCIO: false, PLAYA: false, PTC: true, 'CASA CREATA': false, PROYECTOS: false }
        }
      })
    }
  }).getContent());
  assert.equal(createRes.ok, true);
  assert.equal(createRes.created, true);

  // 6) Deleting master Kevin account MUST be rejected; deleting new user MUST succeed
  const delKevin = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_user_delete',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        correo: 'kevin.reyna@grupoanipa.com'
      })
    }
  }).getContent());
  assert.equal(delKevin.ok, false);

  const delNew = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_user_delete',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        correo: 'nuevo.asesor@creatamuebles.com'
      })
    }
  }).getContent());
  assert.equal(delNew.ok, true);
});

test('Sin Stock & Sugerencias status toggle + 24/7 Background Push via ntfy.sh on commercial Historial events', () => {
  const { ctx } = createBaseControlEnv();
  const kevinToken = loginAs(ctx, 'kevin.reyna@grupoanipa.com', 'KevinPass#1');

  // 1) Update Sin Stock and Sugerencia status to ATENDIDO
  const rDem = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_update_stock_sug_status',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        kind: 'DEMANDA',
        recordId: 'DEM-20261126-1001',
        status: 'ATENDIDO'
      })
    }
  }).getContent());
  assert.equal(rDem.ok, true);
  assert.equal(rDem.status, 'ATENDIDO');

  const rSug = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_update_stock_sug_status',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        kind: 'SUGERENCIA',
        recordId: 'SUG-20261126-2001',
        status: 'ATENDIDO'
      })
    }
  }).getContent());
  assert.equal(rSug.ok, true);
  assert.equal(rSug.status, 'ATENDIDO');

  const ss = ctx.SpreadsheetApp.openById(SHEET_CONTROL);
  assert.equal(ss.getSheetByName('DEMANDA_SIN_STOCK').getRange(3, 13, 1, 1).getValues()[0][0], 'ATENDIDO');
  assert.equal(ss.getSheetByName('SUGERENCIAS_DE_COMPRA').getRange(3, 9, 1, 1).getValues()[0][0], 'ATENDIDO');

  // 2) Configure Push 24/7 channel and intercept UrlFetchApp.fetch calls
  const pushCalls = [];
  ctx.UrlFetchApp = {
    fetch: (url, opts) => {
      pushCalls.push({ url, opts });
      return { getResponseCode: () => 200, getContentText: () => '{"id":"ok"}' };
    }
  };

  const cfgSave = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_push_config',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        subAction: 'save',
        topic: 'creata-kevin-privado-test',
        enabled: true
      })
    }
  }).getContent());
  assert.equal(cfgSave.ok, true);
  assert.equal(cfgSave.enabled, true);
  assert.equal(cfgSave.topic, 'creata-kevin-privado-test');

  // 3) Send test push
  const cfgTest = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'hist_admin_push_config',
        authToken: kevinToken,
        advisorEmail: 'kevin.reyna@grupoanipa.com',
        subAction: 'test'
      })
    }
  }).getContent());
  assert.equal(cfgTest.ok, true);
  assert.equal(pushCalls.length, 1);
  assert.equal(pushCalls[0].url, 'https://ntfy.sh/creata-kevin-privado-test');

  // 4) Commercial event in registrarEventoHistorial_ fires background push; routine login does NOT!
  ctx.registrarEventoHistorial_(ss, {
    clasificacion: 'MOVIMIENTO',
    modulo: 'AppsScript · handleInvLogin_',
    evento: 'INICIO DE SESIÓN EN INVENTARIO',
    estado: '✅ OK',
    usuario: 'Julio',
    sucursal: 'PLAYA',
    referencia: 'LOGIN',
    detalle: 'Entró a la app'
  });
  assert.equal(pushCalls.length, 1, 'Routine login must NOT spam Kevin push channel');

  ctx.registrarEventoHistorial_(ss, {
    clasificacion: 'MOVIMIENTO',
    modulo: 'AppsScript WCF · InsertarCotizacion',
    evento: 'COTIZACIÓN CREADA EN S MUEBLERÍA',
    estado: '✅ OK',
    usuario: 'Julio',
    sucursal: 'PLAYA',
    referencia: 'PLY-555',
    detalle: 'Cliente Hotel Riviera · $45,000'
  });
  assert.equal(pushCalls.length, 2, 'New quote MUST immediately push to Kevin even when app is closed');
  assert.match(String(pushCalls[1].opts.payload || ''), /PLY-555/);

  ctx.registrarEventoHistorial_(ss, {
    clasificacion: 'MOVIMIENTO',
    modulo: 'Demanda sin stock',
    evento: 'SOLICITUD SIN STOCK',
    estado: '✅ OK',
    usuario: 'Julio',
    sucursal: 'PLAYA',
    referencia: 'MESA-ROMA',
    detalle: 'Cliente pidió 2 piezas'
  });
  assert.equal(pushCalls.length, 3, 'Sin Stock comment MUST immediately push to Kevin');
});

test('historial-app.js & Electron PC main.js expose Sin Stock/Sugerencias, Usuarios tab, Push 24/7 modal, and System Tray background persistence', () => {
  // Historial UI markers
  assert.match(HIST_JS, /id="hist_tabBtn_stocksug"/);
  assert.match(HIST_JS, /id="hist_tabBtn_users"/);
  assert.match(HIST_JS, /id="hist_btnPush247"/);
  assert.match(HIST_JS, /id="hist_userEditModal"/);
  assert.match(HIST_JS, /id="hist_push247Modal"/);
  assert.match(HIST_JS, /data-hist-action="toggle-user-pw-vis"/);
  assert.match(HIST_JS, /data-hist-action="copy-user-pw"/);
  assert.match(HIST_JS, /data-hist-action="toggle-stocksug-status"/);
  assert.match(HIST_JS, /loadAdminUsersFromServer\(false\)/);

  // Historial Cotizaciones strictly filters out ERP desktop-only quotes (ORIGEN_CREACION != APP)
  assert.match(HIST_JS, /function isAppCreatedQuoteOrigin\(/);
  assert.match(HIST_JS, /if \(!isAppCreatedQuoteOrigin\(origenRow\)\) continue;/);

  // Electron PC tray & background notifications when window is closed
  assert.match(ELECTRON_MAIN, /Tray/);
  assert.match(ELECTRON_MAIN, /backgroundThrottling:\s*false/);
  assert.match(ELECTRON_MAIN, /ev\.preventDefault\(\)[\s\S]*mainWindow\.hide\(\)/);
  assert.match(ELECTRON_MAIN, /ntfy\.sh/);
});

test('historial-app.js VM Runtime: Usuarios tab renders full CUENTAS ADMINISTRATIVAS table, reveals passwords, opens edit & Push 24/7 modals with ZERO ReferenceErrors', async () => {
  const vm = await import('node:vm');
  const byId = new Map();
  function makeEl(tag, id = '') {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    let _html = '';
    let _text = '';
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id,
      value: '',
      checked: false,
      disabled: false,
      dataset: {},
      style: {},
      options: [],
      get innerHTML() { return _html; },
      set innerHTML(val) {
        _html = String(val || '');
        for (const m of _html.matchAll(/<([a-z0-9-]+)\b[^>]*?\bid="([^"]+)"/gi)) {
          const cid = m[2];
          if (!byId.has(cid)) byId.set(cid, makeEl(m[1], cid));
        }
      },
      get textContent() { return _text; },
      set textContent(v) { _text = String(v ?? ''); },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, f) { if (f === undefined) { if (classes.has(c)) { classes.delete(c); return false; } classes.add(c); return true; } if (f) classes.add(c); else classes.delete(c); return !!f; },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      addEventListener(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
      removeEventListener() {},
      dispatchClick(targetEl) { for (const fn of listeners.get('click') || []) fn({ target: targetEl }); },
      dispatchChange(targetEl) { for (const fn of listeners.get('change') || []) fn({ target: targetEl }); },
      dispatchKeyDown(targetEl, key) { for (const fn of listeners.get('keydown') || []) fn({ target: targetEl, key, preventDefault() {} }); },
      querySelector(sel) { return sel && sel.startsWith('#') ? (byId.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; }
    };
    if (id) byId.set(id, el);
    return el;
  }

  const rootEl = makeEl('DIV', 'inAppHistorialRoot');
  const storage = new Map();
  const session = {
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'IRVIN KEVIN REYNA VALDEZ',
    puesto: 'Administrador General',
    isAdmin: true,
    isExclusiveKevin: true,
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    authToken: 'tok_kevin_runtime_test'
  };
  storage.set('creata_inv_advisor_session_v1', JSON.stringify(session));

  const mockUsers = [
    {
      rowNum: 3, area: 'ADMINISTRACIÓN GENERAL', nombre: 'Irvin Kevin Reyna', puesto: 'ADMINISTRADOR GENERAL',
      correo: 'kevin.reyna@grupoanipa.com', claveTemp: '', claveDefinitiva: 'KevinSecret1', asesorErp: '', descuento: '100%',
      perms: { cotizador: true, seguimiento: true, historial: true, fotosApp: true, equipoInvitados: true, cambiarRol: true, gestionProductos: true, subirFoto: true, cambiarTienda: true },
      stores: { COLOCIO: true, PLAYA: true, PTC: true, 'CASA CREATA': true, PROYECTOS: true }
    },
    {
      rowNum: 4, area: 'SUC. PLAYA', nombre: 'JULIO CRUZ', puesto: 'Asesor',
      correo: 'juliocruz@creatamuebles.com', claveTemp: '', claveDefinitiva: 'JulioPass2026', asesorErp: 'JULIO', descuento: '24%',
      perms: { cotizador: true, seguimiento: true, historial: false, fotosApp: false, equipoInvitados: false, cambiarRol: false, gestionProductos: false, subirFoto: true, cambiarTienda: false },
      stores: { COLOCIO: false, PLAYA: true, PTC: false, 'CASA CREATA': false, PROYECTOS: false }
    }
  ];

  const savedPayloads = [];
  const win = {
    document: {
      visibilityState: 'visible',
      head: { appendChild() {}, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      createElement(tag) { return makeEl(tag); },
      addEventListener() {},
      removeEventListener() {}
    },
    navigator: { userAgent: 'Mozilla/5.0' },
    localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    location: { href: '' },
    fetch: async (_url, opts) => {
      if (opts && opts.method === 'POST') {
        const parsed = JSON.parse(opts.body || '{}');
        if (parsed.action === 'hist_admin_users_list') {
          return { ok: true, json: async () => ({ ok: true, users: mockUsers }) };
        }
        if (parsed.action === 'hist_admin_user_save') {
          savedPayloads.push(parsed.user);
          return { ok: true, json: async () => ({ ok: true, rowNum: parsed.user.rowNum || 4 }) };
        }
        if (parsed.action === 'hist_admin_push_config') {
          return { ok: true, json: async () => ({ ok: true, topic: 'creata-kevin-ok', enabled: true }) };
        }
        return { ok: true, json: async () => ({ ok: true, users: [], guests: [], sheets: {} }) };
      }
      return { ok: false, text: async () => '' };
    },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (fn) => { const t = setTimeout(fn, 0); if (t.unref) t.unref(); return t; },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t; },
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    AbortController,
    console
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(HIST_JS, win, { filename: 'historial-app.js' });
  win.CreataHistorialModule.mount(rootEl, { session });

  // 1) Click Usuarios tab -> must load & render full table without ANY ReferenceError
  const tabUsers = byId.get('hist_tabBtn_users');
  tabUsers.setAttribute('data-hist-tab', 'users');
  tabUsers.closest = (s) => (s === '[data-hist-tab]' ? tabUsers : null);
  rootEl.dispatchClick(tabUsers);
  await new Promise((r) => setTimeout(r, 30));

  const usersHtml = byId.get('hist_adminUsersContainer').innerHTML;
  assert.match(usersHtml, /<table class="cm-hist-table cm-users-compact-table"/, 'Must render the compact sticky Usuarios table');
  assert.match(usersHtml, /Irvin Kevin Reyna/, 'Must display Kevin row');
  assert.match(usersHtml, /JULIO CRUZ/, 'Must display Julio row');

  // Verify column 1 is "Nombre y Puesto" (sticky 1) and column 2 is "Área / Sucursal" (sticky 2), with full header names
  const col1Idx = usersHtml.indexOf('<th class="cm-ucol-sticky-1">Nombre y Puesto</th>');
  const col2Idx = usersHtml.indexOf('<th class="cm-ucol-sticky-2">Área / Sucursal</th>');
  assert.ok(col1Idx > 0, 'First header column must be sticky Nombre y Puesto');
  assert.ok(col2Idx > col1Idx, 'Second header column must be sticky Área / Sucursal');
  for (const hdr of [
    'Correo Electrónico', 'Clave Temporal', 'Contraseña', 'Descuento',
    'Cotización', 'Seguimiento', 'Historial', 'Alta de Fotos', 'Equipo e Invitados',
    'Cambiar Rol', 'Gestión Productos', 'Subir Foto', 'Cambiar Tienda', 'Crear Catálogo',
    'Colosio', 'Playa', 'Puerto Cancún', 'Casa Creata', 'Proyectos', 'Acciones'
  ]) {
    assert.ok(usersHtml.includes(hdr), `Usuarios table header must include full name "${hdr}"`);
  }

  // Verify SI/NO cells are read-only visual badges with ZERO interactive <select> dropdowns
  assert.doesNotMatch(usersHtml, /data-hist-change="user-perm"/, 'SI/NO permission cells must NOT be interactive select dropdowns');
  assert.doesNotMatch(usersHtml, /data-hist-change="user-store"/, 'SI/NO store cells must NOT be interactive select dropdowns');
  assert.match(usersHtml, /class="cm-users-flag is-yes">SI<\/span>/, 'Must render visual SI badge');
  assert.match(usersHtml, /class="cm-users-flag is-no">NO<\/span>/, 'Must render visual NO badge');

  assert.match(usersHtml, /id="hist_tmpPw_1"/, 'Must render inline editable Clave Temp input');
  assert.match(usersHtml, /••••••/, 'Password must be masked before reveal');
  assert.doesNotMatch(usersHtml, /⚠️/, 'Must NOT show any error message');
  assert.equal(byId.get('hist_tabCountUsers').textContent, '2', 'Users badge count must show 2');

  // 2) Edit Julio's inline Clave Temp input and click save button -> POSTs new claveTemp & updates DOM
  const tmpInput = byId.get('hist_tmpPw_1');
  tmpInput.value = 'TMP-777';
  const saveTmpBtn = { getAttribute: (k) => ({ 'data-hist-action': 'save-user-temp-pw', 'data-user-idx': '1' }[k] || null) };
  saveTmpBtn.closest = (s) => (s === '[data-hist-action]' ? saveTmpBtn : null);
  rootEl.dispatchClick(saveTmpBtn);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(savedPayloads.length, 1, 'Inline temp password save button must POST hist_admin_user_save');
  assert.equal(savedPayloads[0].claveTemp, 'TMP-777', 'Saved claveTemp must match typed value');
  assert.match(byId.get('hist_adminUsersContainer').innerHTML, /value="TMP-777"/, 'Updated claveTemp must render in input');

  // 2b) Pressing Enter inside inline Clave Temp input also saves immediately
  byId.get('hist_tmpPw_1').value = 'TMP-888';
  const enterTarget = { getAttribute: (k) => (k === 'data-hist-temp-pw-idx' ? '1' : null) };
  rootEl.dispatchKeyDown(enterTarget, 'Enter');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(savedPayloads.length, 2, 'Enter key on temp password input must POST hist_admin_user_save');
  assert.equal(savedPayloads[1].claveTemp, 'TMP-888', 'Enter save must persist TMP-888');

  // 3) Click eye icon to reveal Julio's password
  const eyeBtn = { getAttribute: (k) => (k === 'data-hist-action' ? 'toggle-user-pw-vis' : (k === 'data-user-email' ? 'juliocruz@creatamuebles.com' : null)) };
  eyeBtn.closest = (s) => (s === '[data-hist-action]' ? eyeBtn : null);
  rootEl.dispatchClick(eyeBtn);
  assert.match(byId.get('hist_adminUsersContainer').innerHTML, /JulioPass2026/, 'Must reveal advisor password cleanly');

  // 4) Click edit button -> opens user edit modal with Julio's fields & clean permission labels
  const editBtn = { getAttribute: (k) => (k === 'data-hist-action' ? 'edit-admin-user' : (k === 'data-user-idx' ? '1' : null)) };
  editBtn.closest = (s) => (s === '[data-hist-action]' ? editBtn : null);
  rootEl.dispatchClick(editBtn);
  assert.match(byId.get('hist_userEditBody').innerHTML, /JulioPass2026/, 'Edit modal must populate password field');
  assert.match(byId.get('hist_userEditBody').innerHTML, /Crear Catálogo/, 'Edit modal must show clean Crear Catálogo checkbox');

  // 5) Click Push 24/7 button -> opens modal with saved topic
  const pushBtn = { getAttribute: (k) => (k === 'data-hist-action' ? 'open-push247' : null) };
  pushBtn.closest = (s) => (s === '[data-hist-action]' ? pushBtn : null);
  rootEl.dispatchClick(pushBtn);
  await new Promise((r) => setTimeout(r, 30));
  assert.match(byId.get('hist_push247Body').innerHTML, /creata-kevin-ok/, 'Push 24/7 modal must render channel');
});
