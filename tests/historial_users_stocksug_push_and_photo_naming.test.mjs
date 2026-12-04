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
