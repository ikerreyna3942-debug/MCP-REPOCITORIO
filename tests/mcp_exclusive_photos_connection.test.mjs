import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';
import { BUNDLES } from '../scripts/build-bundles.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const CREATA_GS = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const PARCHE_GS = path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs');
const INV_JS = path.join(REPO_ROOT, 'inventario-app.js');
const FOTOS_JS = path.join(REPO_ROOT, 'fotos-productos-app.js');

const IDS = {
  SHEET_CONTROL: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8',
  PARENT_FOTOS: '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi',
  SUBIR_PREN: '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p',
  SUBIR_PROPT_FORBIDDEN: '1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX',
  CATEGORIAS_ROOT: '1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN',
  FOTOS_SALAS: '1U6c00y6L-53eR1h-Y8O8m9762S-0-8_C',
  CUSTOM_MCP_DEST: '1McpCustomDestFolderProjectA2026xyz'
};

const KEVIN_AUTH = {
  advisorEmail: 'kevin.reyna@grupoanipa.com',
  accessKey: 'KEVIN2026'
};

test('MCP-01: Offline inventory bundles have 0 embedded photo links while preserving all SKUs and stocks', () => {
  const parts = ['inventario-data-1.js', 'inventario-data-2.js', 'inventario-data-3.js'];
  const dataSb = { window: {} };
  for (const fn of parts) {
    const src = fs.readFileSync(path.join(REPO_ROOT, fn), 'utf8');
    vm.runInNewContext(src, dataSb, { filename: fn });
  }
  assert.equal(typeof dataSb.window.CREATA_INV_GZ, 'string');
  assert.ok(dataSb.window.CREATA_INV_GZ.length > 1000, 'Expected non-empty CREATA_INV_GZ');
  const cols = JSON.parse(zlib.gunzipSync(Buffer.from(dataSb.window.CREATA_INV_GZ, 'base64')).toString('utf8'));
  assert.ok(Array.isArray(cols) && cols.length >= 16, 'Decompressed inventory columns must be valid');
  assert.ok(cols[0].length >= 4500, 'All inventory SKUs must remain intact');
  const nonEmptyPhotos = cols[5].filter((v) => String(v || '').trim() !== '');
  assert.equal(nonEmptyPhotos.length, 0, 'Offline inventory bundles must have 0 embedded photo links');
});

test('MCP-02: Frontend bundles connect exclusively to Cloud MCP and purge legacy live item photo cache', () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const fotosSrc = fs.readFileSync(FOTOS_JS, 'utf8');

  assert.match(invSrc, /https:\/\/fotos-anipa\.kevin-reyna\.workers\.dev/);
  assert.match(invSrc, /async function syncMcpCatalogPhotosLive\(/);
  assert.match(invSrc, /mcpOnly:\s*true/);
  assert.match(invSrc, /if \(!isMcpAuthoritativeCache\) it\.f = '';/);
  assert.doesNotMatch(invSrc, /syncHoja1PhotoFallbackLive/, 'Direct Hoja 1 photo scraping must be removed from Cotizador');
  assert.doesNotMatch(invSrc, /sheet=1&range=A1:D9500/, 'Direct GViz sheet=1 photo CSV scraping must be removed from Cotizador');

  assert.match(fotosSrc, /window\.configureMcpFotosConnection\s*=/);
  assert.match(fotosSrc, /window\.fetchMcpCatalogBatchInFotos\s*=/);
  assert.match(fotosSrc, /https:\/\/fotos-anipa\.kevin-reyna\.workers\.dev/);
});

test('MCP-03: Cotizador VM populates and unlinks item photos exclusively from MCP catalog feed', async () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  let feedCsvBody = 'SKU,URL_FOTO,URL_DRIVE\nARMMAR3PKECO,https://lh3.googleusercontent.com/d/1McpArmonyFileId123456=w900,https://drive.google.com/file/d/1McpArmonyFileId123456/view?usp=sharing\n';
  const sb = {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} }
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: async () => ({
      ok: true,
      status: 200,
      text: async () => feedCsvBody,
      json: async () => ({ ok: true })
    }),
    URL,
    URLSearchParams,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.CREATA_MCP_DIRECT_CONFIG = {
    baseUrl: 'https://web-production-16e99775.up.railway.app',
    apiKey: 'mcp_test_key_123'
  };
  sb.window.CREATA_INV_DATA = [
    { s: 'ARMMAR3PKECO', tp: 'SOFA', mo: 'MARENO', n: 'MARENO SOFA KELSI COTTON', vr: 'KELSI COTTON', f: '', c: 'SALAS & SOFÁS', p: 'ARMONY', pr: '$37,893.08', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'SIN-FOTO-01', tp: 'MESA', mo: 'NOVA', n: 'MESA NOVA', vr: 'NOGAL', f: 'https://drive.google.com/file/d/1StalePoisonedPhotoId999/view', c: 'COMEDORES', p: 'ARTEX', pr: '$12,000.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__MCP_TEST__ = { allItems: () => allItems, indexItemsAndGroups }; window.__CREATA_INV_AUDIT__ = {'
  );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });
  sb.window.__MCP_TEST__.indexItemsAndGroups();

  const changed = await sb.window.syncMcpCatalogPhotosLive(true);
  assert.equal(changed, true);

  const itemsBySku = new Map(sb.window.__MCP_TEST__.allItems().map((x) => [x.s, x]));
  assert.equal(
    itemsBySku.get('ARMMAR3PKECO').f,
    'https://drive.google.com/file/d/1McpArmonyFileId123456/view?usp=sharing',
    'MCP photo must be assigned to ARMMAR3PKECO'
  );
  assert.equal(
    itemsBySku.get('SIN-FOTO-01').f,
    '',
    'Any SKU not present in MCP feed must have stale photo unlinked to empty string'
  );
});

function setupMcpBackendEnv(scriptPaths = [CREATA_GS]) {
  const env = createMockGasEnvironment({
    activeSpreadsheetId: IDS.SHEET_CONTROL
  });

  env.makeFolder(IDS.PARENT_FOTOS, 'Fotos de del proyeto');
  env.makeFolder(IDS.SUBIR_PREN, 'SUBIR PREN', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.SUBIR_PROPT_FORBIDDEN, 'SUBIR PROPT', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.CATEGORIAS_ROOT, 'CATEGORIAS MUEBLES Y ACCESORIOS', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.FOTOS_SALAS, 'FOTOS SALAS', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.CUSTOM_MCP_DEST, 'BASE FOTOS MCP NUEVA', { parentId: IDS.CATEGORIAS_ROOT });

  const invHeader = ['SKU', 'TIPO DE PRODUCTO', 'MODELO', 'NOMBRE', 'VARIANTE', 'FOTO', 'CATEGORIA', 'TELA', 'COLOR DE TELA', 'MADERA', 'COLOR DE MADERA', 'MATERIALES', 'MEDIDAS', 'PROVEEDOR'];
  const invRow = ['ARMMAR3PKECO', 'SOFA', 'MARENO', 'MARENO SOFA KELSI COTTON', 'KELSI COTTON', '', 'SALAS & SOFÁS', 'KELSI COTTON', 'COTTON', 'PINO', '', 'TELA', '245X106X90 CM', 'ARMONY'];

  env.makeSpreadsheet(IDS.SHEET_CONTROL, 'Control de Productos', {
    '1': [
      ['SKU', 'NOMBRE', 'FOTO APP', 'LINK FOTO APP', 'A COLOCAR', 'FOTO'],
      ['', '=ARRAYFORMULA()', '=MAP()', '', '=ARRAYFORMULA()', '=MAP()'],
      ['ARMMAR3PKECO', 'MARENO SOFA KELSI COTTON', '', '', '', '']
    ],
    INVENTARIO_EN_VIVO: [
      ['CREATA'],
      invHeader,
      invRow
    ],
    'CUENTAS ADMINISTRATIVAS': [
      [''],
      ['', 'ADMINISTRACIÓN GENERAL', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña', '', 'Descuento'],
      ['', 'ADMINISTRACIÓN GENERAL', 'Kevin Reyna', 'ADMINISTRADOR', 'kevin.reyna@grupoanipa.com', '', 'KEVIN2026', '', '100%'],
      ['', 'SUCURSAL PLAYA', 'Asesor Demo', 'ASESOR DE VENTAS', 'asesor.demo@grupoanipa.com', '', 'ASESOR2026', '', '24%']
    ],
    HISTORIAL: [['CENTRO DE ANALISIS'], ['KPI'], ['KPI'], ['KPI']]
  });

  const httpLog = [];
  env.context.UrlFetchApp = {
    fetch: (url, opts = {}) => {
      httpLog.push({ url, method: String(opts.method || 'get').toLowerCase(), headers: opts.headers || {}, payload: opts.payload || '' });
      if (url.includes('/api/v1/catalog/refresh')) {
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, refreshed: true }) };
      }
      if (url.includes('/api/v1/catalog/sheet-feed.csv')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => 'SKU,URL_FOTO,URL_DRIVE\nARMMAR3PKECO,https://lh3.googleusercontent.com/d/1McpFile999=w900,https://drive.google.com/file/d/1McpFile999/view?usp=sharing\n'
        };
      }
      if (url.includes('/api/v1/catalog/batch')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({
            ok: true,
            source: 'google_sheets_gviz_readonly',
            found_with_photo: 1,
            items: [{ sku: 'ARMMAR3PKECO', file_id: '1McpFile999', estado: 'disponible', drive_view_url: 'https://drive.google.com/file/d/1McpFile999/view?usp=sharing' }],
            by_sku: {
              ARMMAR3PKECO: { sku: 'ARMMAR3PKECO', file_id: '1McpFile999', estado: 'disponible', drive_view_url: 'https://drive.google.com/file/d/1McpFile999/view?usp=sharing' }
            }
          })
        };
      }
      if (url.includes('/api/v1/catalog/sku/')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({
            ok: true,
            sku: 'ARMMAR3PKECO',
            primary_photo: { file_id: '1McpFile999', estado: 'disponible' }
          })
        };
      }
      if (url.includes('/api/v1/catalog/assets')) {
        return {
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({
            ok: true,
            rev: 'rev-6f-1',
            category: 'materiales',
            total: 1,
            page: 1,
            page_size: 200,
            has_more: false,
            items: [{
              file_id: '1MatTravertino01',
              file_name: 'MARMOL TRAVERTINO.jpg',
              label: 'MARMOL TRAVERTINO',
              category: 'materiales',
              drive_view_url: 'https://drive.google.com/file/d/1MatTravertino01/view?usp=sharing'
            }]
          })
        };
      }
      return { getResponseCode: () => 404, getContentText: () => '{}' };
    }
  };
  env.httpLog = httpLog;

  for (const sp of scriptPaths) {
    env.loadScript(sp);
  }
  return env;
}

function callPost(env, payload) {
  const out = env.context.doPost({
    postData: { contents: JSON.stringify(payload) },
    parameter: {}
  });
  return JSON.parse(out.getContent());
}

for (const [label, scripts] of [
  ['Creata', [CREATA_GS]],
  ['Creata + Parche', [CREATA_GS, PARCHE_GS]]
]) {
  test(`MCP-04 (${label}): Exclusive MCP configuration, batch/SKU queries, configurable destination folder upload, and creata-videos disablement`, () => {
    const env = setupMcpBackendEnv(scripts);

    const loginOwner = callPost(env, {
      action: 'inv_login',
      email: 'kevin.reyna@grupoanipa.com',
      accessKey: 'KEVIN2026'
    });
    assert.equal(loginOwner.ok, true, `Expected owner login ok: ${JSON.stringify(loginOwner)}`);
    const ownerTok = loginOwner.authToken || (loginOwner.user && loginOwner.user.authToken);

    const loginAdvisor = callPost(env, {
      action: 'inv_login',
      email: 'asesor.demo@grupoanipa.com',
      accessKey: 'ASESOR2026'
    });
    assert.equal(loginAdvisor.ok, true, `Expected advisor login ok: ${JSON.stringify(loginAdvisor)}`);
    const advisorTok = loginAdvisor.authToken || (loginAdvisor.user && loginAdvisor.user.authToken);

    // 1) Before configuring MCP API Key, batch returns clean empty map (no errors)
    const preBatch = callPost(env, {
      action: 'mcp_catalog_batch',
      authToken: advisorTok,
      allWithPhotos: true
    });
    assert.equal(preBatch.ok, true);
    assert.equal(preBatch.mcpConnected, false);
    assert.equal(preBatch.apiKeyRequired, true);
    assert.deepEqual(preBatch.bySku, {});

    // 2) Non-owner cannot configure MCP connection
    const blockedAdvisorCfg = callPost(env, {
      action: 'mcp_configure_connection',
      authToken: advisorTok,
      destFolderId: IDS.CUSTOM_MCP_DEST
    });
    assert.equal(blockedAdvisorCfg.ok, false);

    // 3) Forbidden Project B folder is rejected even for owner
    const blockedProjB = callPost(env, {
      action: 'mcp_configure_connection',
      authToken: ownerTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      destFolderId: `https://drive.google.com/drive/folders/${IDS.SUBIR_PROPT_FORBIDDEN}`
    });
    assert.equal(blockedProjB.ok, false);
    assert.equal(blockedProjB.forbiddenFolder, true);

    // 4) Owner configures Cloud MCP API Key + custom destination folder URL + provider subfolder grouping
    const cfgOk = callPost(env, {
      action: 'mcp_configure_connection',
      authToken: ownerTok,
      advisorEmail: 'kevin.reyna@grupoanipa.com',
      mcpApiKey: 'mcp_secret_live_key_2026',
      destFolderId: `https://drive.google.com/drive/folders/${IDS.CUSTOM_MCP_DEST}?usp=sharing`,
      organizeByProvider: true
    });
    assert.equal(cfgOk.ok, true, `Expected mcp_configure_connection ok: ${JSON.stringify(cfgOk)}`);
    assert.equal(cfgOk.apiKeyConfigured, true);
    assert.equal(cfgOk.destFolderId, IDS.CUSTOM_MCP_DEST);
    assert.equal(cfgOk.destFolderName, 'BASE FOTOS MCP NUEVA');
    assert.equal(cfgOk.organizeByProvider, true);
    assert.equal(JSON.stringify(cfgOk).includes('mcp_secret_live_key_2026'), false, 'Secret API key must never be echoed back');

    // 5) mcp_catalog_batch (allWithPhotos + explicit skus) and mcp_catalog_sku work via Cloud MCP
    const feedRes = callPost(env, {
      action: 'mcp_catalog_batch',
      authToken: advisorTok,
      allWithPhotos: true
    });
    assert.equal(feedRes.ok, true);
    assert.equal(feedRes.mcpConnected, true);
    assert.equal(feedRes.bySku.ARMMAR3PKECO, 'https://drive.google.com/file/d/1McpFile999/view?usp=sharing');

    const batchRes = callPost(env, {
      action: 'mcp_catalog_batch',
      authToken: advisorTok,
      skus: ['ARMMAR3PKECO']
    });
    assert.equal(batchRes.ok, true);
    assert.equal(batchRes.mcpConnected, true);
    assert.equal(batchRes.bySku.ARMMAR3PKECO.file_id, '1McpFile999');

    const skuRes = callPost(env, {
      action: 'mcp_catalog_sku',
      authToken: advisorTok,
      sku: 'ARMMAR3PKECO'
    });
    assert.equal(skuRes.ok, true);
    assert.equal(skuRes.data.primary_photo.file_id, '1McpFile999');

    // 6) Direct photo upload drops into configured MCP destination folder (<BASE FOTOS MCP NUEVA>/<ARMONY>) and triggers MCP refresh
    const httpCountBeforeUpload = env.httpLog.length;
    const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0ioAAAAASUVORK5CYII=';
    const upRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken: ownerTok,
      action: 'fotos_direct_upload_assign',
      sku: 'ARMMAR3PKECO',
      fileName: 'mareno-sofa-kelsi-cotton.png',
      dataUrl: 'data:image/png;base64,' + tinyPngB64
    });
    assert.equal(upRes.ok, true, `Expected direct upload ok: ${JSON.stringify(upRes)}`);
    assert.equal(upRes.destFolderKey, 'MCP_PROVIDER_DEST');
    assert.equal(upRes.destFolderName, 'ARMONY');
    assert.notEqual(upRes.destFolderId, IDS.CUSTOM_MCP_DEST, 'Should create/use ARMONY subfolder inside custom MCP destination folder');

    const refreshCalls = env.httpLog.slice(httpCountBeforeUpload).filter((h) => h.url.includes('/api/v1/catalog/refresh'));
    assert.ok(refreshCalls.length >= 1, 'Uploading a photo must automatically notify Cloud MCP /api/v1/catalog/refresh');

    // 7) Legacy creata-videos repo push is disabled by default even if GITHUB_VIDEOS_TOKEN were present
    env.scriptProps.set('GITHUB_VIDEOS_TOKEN', 'ghp_legacy_unused');
    const ghSkip = env.context.uploadVideoToGitHubPagesRepo_('ARMMAR3PKECO', { ext: 'mp4', base64: 'AAAA' }, 'kevin.reyna@grupoanipa.com');
    assert.equal(ghSkip.ok, false);
    assert.equal(ghSkip.skipped, true);
  });

  test(`MCP-05 (${label}): 6-folder Cotizacipón routing (products, 5 visual categories, 1.1 Archivadas), mcp_catalog_assets proxy, and MCP_CATALOG_FEED_GEN invalidation`, () => {
    const env = setupMcpBackendEnv(scripts);
    const COTIZ_ROOT = '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg';
    const F_APP_COTIZ = '14xl1L1utUvp5P7U8vIThIOKx3ZzGcVAw';
    const F_ARCHIVADAS = '1c2ImFcJqml1PoR2KHkQw6Wb7okpkgr_m';
    const F_PORTADAS = '1JxNounlG6nKfcMuHvw2WubDq7TZYfacx';
    const F_PRODUCTOS = '1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt';
    const F_TELA_MADERA = '1mVwMy7RGdhgCzNlR5GG17X02_so2bk9B';
    const F_TELAS = '1vLR4sGmcA7igH6n3PCP0JoeOvniw8nlV';
    const F_MADERAS = '1FXpy_ghii3rkRu_dNfPzq4jfGj0i7rBk';
    const F_MATERIALES = '1xEkbq99wU1z8VCYyrp3NA2iyfoTY-xpr';

    env.makeFolder(COTIZ_ROOT, 'Cotizacipón');
    env.makeFolder(F_APP_COTIZ, '1. APP COTIZACIÓN', { parentId: COTIZ_ROOT });
    env.makeFolder(F_ARCHIVADAS, '1.1 Archivadas', { parentId: F_APP_COTIZ });
    env.makeFolder(F_PORTADAS, '1.2 PORTADAS', { parentId: F_APP_COTIZ });
    env.makeFolder(F_PRODUCTOS, '2. Productos generales', { parentId: COTIZ_ROOT });
    env.makeFolder(F_TELA_MADERA, '3. TELA - MADERA', { parentId: COTIZ_ROOT });
    env.makeFolder(F_TELAS, '4. TELAS', { parentId: COTIZ_ROOT });
    env.makeFolder(F_MADERAS, '5. MADERAS', { parentId: COTIZ_ROOT });
    env.makeFolder(F_MATERIALES, '6. MATERIALES', { parentId: COTIZ_ROOT });

    const loginOwner = callPost(env, {
      action: 'inv_login',
      email: 'kevin.reyna@grupoanipa.com',
      accessKey: 'KEVIN2026'
    });
    const ownerTok = loginOwner.authToken || (loginOwner.user && loginOwner.user.authToken);
    env.scriptProps.set('FOTOS_MCP_API_KEY', 'mcp_secret_6folder_key');
    // Even if legacy prop mistakenly pointed to Cotizacipón root, uploads MUST route into 2. Productos generales/<PROVEEDOR>
    env.scriptProps.set('MCP_FOTOS_DEST_FOLDER_ID', COTIZ_ROOT);

    const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0ioAAAAASUVORK5CYII=';

    // 1) Product upload -> 2. Productos generales/<ARMONY> (NEVER Cotizacipón root)
    const upProd = callPost(env, {
      ...KEVIN_AUTH,
      authToken: ownerTok,
      action: 'fotos_direct_upload_assign',
      sku: 'ARMMAR3PKECO',
      fileName: 'ARMMAR3PKECO_main.png',
      dataUrl: 'data:image/png;base64,' + tinyPngB64
    });
    assert.equal(upProd.ok, true, `Product upload failed: ${JSON.stringify(upProd)}`);
    assert.equal(upProd.destFolderName, 'ARMONY');
    const armonyFld = env.foldersById.get(upProd.destFolderId);
    assert.ok(armonyFld, 'ARMONY folder must exist');
    assert.ok(armonyFld._state.parentIds.has(F_PRODUCTOS), 'ARMONY must be created inside 2. Productos generales, NOT Cotizacipón root');

    // 2) Visual uploads route to exact 5 folders: 1.2 PORTADAS, 3. TELA - MADERA, 4. TELAS, 5. MADERAS, 6. MATERIALES
    const visualCases = [
      { key: 'VCOV:SALA_NOVA', kind: 'cover', expectedFolder: F_PORTADAS },
      { key: 'VTMD:LINO_PAROTA', kind: 'fabric_wood', expectedFolder: F_TELA_MADERA },
      { key: 'VFAB:LINO_ARENA', kind: 'fabric', expectedFolder: F_TELAS },
      { key: 'VWOD:PAROTA_NAT', kind: 'wood', expectedFolder: F_MADERAS },
      { key: 'VMAT:MARMOL_TRAV', kind: 'material', expectedFolder: F_MATERIALES }
    ];
    for (const vc of visualCases) {
      const vRes = callPost(env, {
        ...KEVIN_AUTH,
        authToken: ownerTok,
        action: 'fotos_upload_visual_override',
        overrideKey: vc.key,
        kind: vc.kind,
        label: vc.key.slice(5),
        fileName: `${vc.kind}_test.png`,
        dataUrl: 'data:image/png;base64,' + tinyPngB64
      });
      assert.equal(vRes.ok, true, `Visual upload ${vc.key} failed: ${JSON.stringify(vRes)}`);
      assert.ok(
        env.foldersById.get(vc.expectedFolder)._state.fileIds.has(vRes.fileId),
        `Visual upload ${vc.key} must land in official folder ${vc.expectedFolder}`
      );
    }

    // 3) Archiving a photo moves it into 1.1 Archivadas without renaming
    const archRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken: ownerTok,
      action: 'fotos_photo_action',
      op: 'archive',
      sku: 'ARMMAR3PKECO',
      driveFileId: upProd.fileId,
      source: 'LOADED'
    });
    assert.equal(archRes.ok, true, `Archive action failed: ${JSON.stringify(archRes)}`);
    assert.ok(env.foldersById.get(F_ARCHIVADAS)._state.fileIds.has(upProd.fileId), 'Archived photo must land in 1.1 Archivadas');

    // 4) mcp_catalog_assets proxies active taxonomy categories and blocks archivadas
    const matAssets = callPost(env, {
      action: 'mcp_catalog_assets',
      authToken: ownerTok,
      category: 'materiales'
    });
    assert.equal(matAssets.ok, true);
    assert.equal(matAssets.items.length, 1);
    assert.equal(matAssets.items[0].file_id, '1MatTravertino01');

    const blockedArchAssets = callPost(env, {
      action: 'mcp_catalog_assets',
      authToken: ownerTok,
      category: 'archivadas'
    });
    assert.equal(blockedArchAssets.ok, false);

    // 5) Bug #D fix: MCP_CATALOG_FEED_GEN increments on override save & invalidates stale batch cache
    const genBefore = Number(env.scriptProps.get('MCP_CATALOG_FEED_GEN') || '1');
    const firstFeed = callPost(env, { action: 'mcp_catalog_batch', authToken: ownerTok, allWithPhotos: true });
    assert.equal(firstFeed.ok, true);
    assert.equal(firstFeed.cached, false);
    const secondFeed = callPost(env, { action: 'mcp_catalog_batch', authToken: ownerTok, allWithPhotos: true });
    assert.equal(secondFeed.cached, true, 'Second call before mutation should hit V2 chunked cache');

    const saveOv = callPost(env, {
      ...KEVIN_AUTH,
      authToken: ownerTok,
      action: 'inv_product_override_save',
      sku: 'VMAT:MARMOL_TRAV',
      op: 'SAVE',
      name: 'MARMOL TRAVERTINO',
      category: 'MATERIAL_SWATCH',
      note: 'https://drive.google.com/file/d/1MatTravertino01/view?usp=sharing'
    });
    assert.equal(saveOv.ok, true);
    const genAfter = Number(env.scriptProps.get('MCP_CATALOG_FEED_GEN') || '1');
    assert.ok(genAfter > genBefore, 'MCP_CATALOG_FEED_GEN must bump on override save');
    const thirdFeed = callPost(env, { action: 'mcp_catalog_batch', authToken: ownerTok, allWithPhotos: true });
    assert.equal(thirdFeed.cached, false, 'Feed after override save must bypass previous generation cache');

    // 6) parseSimpleCsvLinesForMcp_ skips ARCHIVADO/ELIMINADO rows
    const parsedCsv = env.context.parseSimpleCsvLinesForMcp_(
      'SKU,URL_FOTO,URL_DRIVE,ESTADO,REV\n' +
      'SKU_OK,https://fotos-anipa.kevin-reyna.workers.dev/img/SKU_OK.jpg,https://drive.google.com/file/d/1OkFile000000001/view,ACTIVO,r1\n' +
      'SKU_ARC,https://fotos-anipa.kevin-reyna.workers.dev/img/SKU_ARC.jpg,https://drive.google.com/file/d/1ArcFile00000001/view,ARCHIVADO,r2\n'
    );
    assert.ok(parsedCsv.SKU_OK, 'ACTIVO SKU must be included');
    assert.equal(parsedCsv.SKU_ARC, undefined, 'ARCHIVADO SKU must be excluded');
  });
}

test('MCP-06: Cotizador VM triggers syncMcpTaxonomyAssetsLive on refreshLiveSheetNow (already logged in) and resolves Portadas, Telas, Maderas, Tela-Madera & Materiales with empty overrides', async () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const fetchedUrls = [];
  const assetsByCat = {
    portadas: [
      { file_id: '1PortadaDylan00001', display_name: 'DYLAN SALA', file_name: 'DYLAN SALA.jpg', drive_view_url: 'https://drive.google.com/file/d/1PortadaDylan00001/view?usp=sharing' },
      { file_id: '1PortadaAmareto001', display_name: 'SALA EN L AMARETO', file_name: 'SALA EN L AMARETO.jpg', drive_view_url: 'https://drive.google.com/file/d/1PortadaAmareto001/view?usp=sharing' }
    ],
    telas: [
      { file_id: '1TelaAlanisBeige01', display_name: 'ALANIS BEIGE', file_name: 'ALANIS BEIGE.jpg', drive_view_url: 'https://drive.google.com/file/d/1TelaAlanisBeige01/view?usp=sharing' },
      { file_id: '1TelaKleinSilver01', display_name: 'KLEIN SILVER', file_name: 'KLEIN SILVER.jpg', drive_view_url: 'https://drive.google.com/file/d/1TelaKleinSilver01/view?usp=sharing' }
    ],
    maderas: [
      { file_id: '1MadParotaSkanor01', display_name: 'PAROTA SKANOR', file_name: 'PAROTA SKANOR.jpg', drive_view_url: 'https://drive.google.com/file/d/1MadParotaSkanor01/view?usp=sharing' }
    ],
    tela_madera: [
      { file_id: '1ComboLullabyTeca1', display_name: 'LULLABY OLIVE - TECA ENTINTADO', file_name: 'LULLABY OLIVE - TECA ENTINTADO.jpg', drive_view_url: 'https://drive.google.com/file/d/1ComboLullabyTeca1/view?usp=sharing' }
    ],
    materiales: [
      { file_id: '1MatTravertino0001', display_name: 'MARMOL TRAVERTINO', file_name: 'MARMOL TRAVERTINO.jpg', drive_view_url: 'https://drive.google.com/file/d/1MatTravertino0001/view?usp=sharing' }
    ]
  };

  const sb = {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} }
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: async (url) => {
      const u = String(url || '');
      fetchedUrls.push(u);
      const mCat = u.match(/category=([a-z_]+)/i);
      if (u.includes('/api/v1/catalog/assets') && mCat) {
        const cat = mCat[1].toLowerCase();
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, category: cat, items: assetsByCat[cat] || [] }),
          text: async () => JSON.stringify({ ok: true, category: cat, items: assetsByCat[cat] || [] })
        };
      }
      if (u.includes('/api/v1/catalog/sheet-feed.csv')) {
        return { ok: true, status: 200, text: async () => 'SKU,URL_FOTO,URL_DRIVE,ESTADO,REV\n', json: async () => ({ ok: true }) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    },
    URL,
    URLSearchParams,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.CREATA_MCP_DIRECT_CONFIG = {
    baseUrl: 'https://fotos-anipa.kevin-reyna.workers.dev',
    apiKey: 'mcp_test_key_taxonomy'
  };
  sb.window.CREATA_INV_DATA = [
    { s: 'DYLAN-01', tp: 'SALA', mo: 'DYLAN', n: 'SALA DYLAN ALANIS BEIGE', tl: 'ALANIS BEIGE', ct: 'BEIGE', f: '', c: 'SALAS', p: 'ARMONY', pr: '$25,000.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__CREATA_INV_AUDIT__ = {'
  );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });

  // Trigger refreshLiveSheetNow (simulating already-logged-in user startup/refresh, NOT saveAdvisorSession)
  sb.window.refreshLiveSheetNow(true);
  // Wait for async fetch microtasks of syncMcpTaxonomyAssetsLive triggered inside refreshLiveSheetNow
  await new Promise((r) => globalThis.setTimeout(r, 40));

  const assetFetches = fetchedUrls.filter((u) => u.includes('/api/v1/catalog/assets'));
  assert.ok(assetFetches.some((u) => u.includes('category=portadas')), 'refreshLiveSheetNow must trigger portadas fetch');
  assert.ok(assetFetches.some((u) => u.includes('category=telas')), 'refreshLiveSheetNow must trigger telas fetch');
  assert.ok(assetFetches.some((u) => u.includes('category=maderas')), 'refreshLiveSheetNow must trigger maderas fetch');
  assert.ok(assetFetches.some((u) => u.includes('category=tela_madera')), 'refreshLiveSheetNow must trigger tela_madera fetch');
  assert.ok(assetFetches.some((u) => u.includes('category=materiales')), 'refreshLiveSheetNow must trigger materiales fetch');

  const audit = sb.window.__CREATA_INV_AUDIT__;
  // Empty _INV_PRODUCT_OVERRIDES: Telas must resolve directly from MCP 4. TELAS
  const alanis = audit.matchFabricTextAgainstUploadedSwatches('ALANIS BEIGE');
  assert.ok(alanis && alanis.url.includes('1TelaAlanisBeige01'), `Expected ALANIS BEIGE from MCP 4. TELAS, got ${JSON.stringify(alanis)}`);
  const klein = audit.matchFabricTextAgainstUploadedSwatches('KLEIN SILVER');
  assert.ok(klein && klein.url.includes('1TelaKleinSilver01'), `Expected KLEIN SILVER from MCP 4. TELAS, got ${JSON.stringify(klein)}`);

  // Portadas: normalized token matching against 1.2 PORTADAS
  assert.ok(audit.getGroupVisualCoverPhotoUrl('SALA::DYLAN').includes('1PortadaDylan00001'), 'SALA::DYLAN must match DYLAN SALA.jpg');
  assert.ok(audit.getGroupVisualCoverPhotoUrl('type_sala__mo_dylan').includes('1PortadaDylan00001'), 'type_sala__mo_dylan must match DYLAN SALA.jpg');
  assert.ok(audit.getGroupVisualCoverPhotoUrl('DYLAN').includes('1PortadaDylan00001'), 'DYLAN must match DYLAN SALA.jpg');
  assert.ok(audit.getGroupVisualCoverPhotoUrl('SALAS EN L::AMARETO').includes('1PortadaAmareto001'), 'SALAS EN L::AMARETO must match SALA EN L AMARETO.jpg');
  assert.ok(audit.getGroupVisualCoverPhotoUrl('type_sala en l__mo_amareto').includes('1PortadaAmareto001'), 'type_sala en l__mo_amareto must match SALA EN L AMARETO.jpg');
  assert.equal(audit.getGroupVisualCoverPhotoUrl('SALA::MILAN'), '', 'Unrelated model SALA::MILAN must NOT false-match');

  // Maderas, Materiales & Tela-Madera
  const wood = audit.matchWoodTextAgainstUploadedSwatches('PAROTA', 'SKANOR');
  assert.ok(wood && wood.url, 'Wood swatch must resolve');
  const mat = audit.matchMaterialTextAgainstUploadedSwatches('CUBIERTA DE MARMOL TRAVERTINO');
  assert.ok(mat && mat.url.includes('1MatTravertino0001'), `Expected MARMOL TRAVERTINO from 6. MATERIALES, got ${JSON.stringify(mat)}`);
  const combo = audit.matchFabricWoodComboAgainstUploadedSwatches('LULLABY OLIVE', 'TECA ENTINTADO');
  assert.ok(combo && combo.url.includes('1ComboLullabyTeca1'), `Expected LULLABY OLIVE - TECA ENTINTADO from 3. TELA - MADERA, got ${JSON.stringify(combo)}`);
});

test('MCP-07: Claude audit fixes (C1 UI wiring, C2 multi-page pagination, C3 Fotos auth renewal, C4 prefix strip, R1 combo supplier strip, R3 MCP>default wood, R4 blank VISIBLE fallback, R10 plurals)', async () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const fotosSrc = fs.readFileSync(FOTOS_JS, 'utf8');

  // C1 & C3 static wiring contracts
  assert.match(invSrc, /findMatchingFabricWoodComboForItem\(/, 'inventario-app.js must wire 3. TELA - MADERA combo swatch into UI');
  assert.match(invSrc, /findMatchingMaterialSwatchForItem\(/, 'inventario-app.js must wire 6. MATERIALES swatch into UI');
  assert.match(fotosSrc, /action === 'mcp_catalog_assets'/, 'fotos-productos-app.js must protect mcp_catalog_assets in isOwnerFotosProtectedAction');
  assert.match(fotosSrc, /hydrateAllMcpTaxonomyCategoriesInFotos\(true\)/, 'fotos-productos-app.js must re-hydrate taxonomy on unlockFotosPortal');

  const fetchedPages = [];
  const storage = new Map();
  const sb = {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} }
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: async (url) => {
      const u = String(url || '');
      const mCat = u.match(/category=([a-z_]+)/i);
      const mPage = u.match(/page=(\d+)/i);
      const cat = mCat ? mCat[1].toLowerCase() : '';
      const page = mPage ? Number(mPage[1]) : 1;
      if (u.includes('/api/v1/catalog/assets')) {
        fetchedPages.push(`${cat}:p${page}`);
        if (cat === 'telas' && page === 1) {
          return {
            ok: true, status: 200,
            json: async () => ({
              ok: true, category: 'telas', has_more: true,
              items: [{ file_id: '1TelaAlanisLive001', display_name: 'ALANIS BEIGE', drive_view_url: 'https://drive.google.com/file/d/1TelaAlanisLive001/view?usp=sharing' }]
            })
          };
        }
        if (cat === 'telas' && page === 2) {
          return {
            ok: true, status: 200,
            json: async () => ({
              ok: true, category: 'telas', has_more: false,
              items: [{ file_id: '1TelaZurichPage201', display_name: 'ZURICH PERLA', drive_view_url: 'https://drive.google.com/file/d/1TelaZurichPage201/view?usp=sharing' }]
            })
          };
        }
        if (cat === 'maderas' && page === 1) {
          return {
            ok: true, status: 200,
            json: async () => ({
              ok: true, category: 'maderas', has_more: false,
              items: [{ file_id: '1LiveParotaSkanor2026', display_name: 'PAROTA SKANOR', drive_view_url: 'https://drive.google.com/file/d/1LiveParotaSkanor2026/view?usp=sharing' }]
            })
          };
        }
        if (cat === 'tela_madera' && page === 1) {
          return {
            ok: true, status: 200,
            json: async () => ({
              ok: true, category: 'tela_madera', has_more: false,
              items: [{ file_id: '1ComboOsloParota01', display_name: 'OSLO AVENA - PAROTA', drive_view_url: 'https://drive.google.com/file/d/1ComboOsloParota01/view?usp=sharing' }]
            })
          };
        }
        if (cat === 'portadas' && page === 1) {
          return {
            ok: true, status: 200,
            json: async () => ({
              ok: true, category: 'portadas', has_more: false,
              items: [
                { file_id: '1CovRecTulum000001', display_name: 'RECAMARA TULUM', drive_view_url: 'https://drive.google.com/file/d/1CovRecTulum000001/view?usp=sharing' },
                { file_id: '1CovLoveDylan00001', display_name: 'LOVESEAT DYLAN', drive_view_url: 'https://drive.google.com/file/d/1CovLoveDylan00001/view?usp=sharing' }
              ]
            })
          };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true, category: cat, has_more: false, items: [] }) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    },
    URL,
    URLSearchParams,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.CREATA_MCP_DIRECT_CONFIG = {
    baseUrl: 'https://fotos-anipa.kevin-reyna.workers.dev',
    apiKey: 'mcp_test_key_claude'
  };
  sb.window.CREATA_INV_DATA = [];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  vm.runInNewContext(invSrc, sb, { filename: 'inventario-app.js' });
  const audit = sb.window.__CREATA_INV_AUDIT__;

  await audit.syncMcpTaxonomyAssetsLive(true);

  // C2: Must paginate page 1 -> page 2 when has_more: true
  assert.ok(fetchedPages.includes('telas:p1') && fetchedPages.includes('telas:p2'), `Expected telas p1+p2, got ${JSON.stringify(fetchedPages)}`);
  const zurich = audit.matchFabricTextAgainstUploadedSwatches('ZURICH PERLA');
  assert.ok(zurich && zurich.url.includes('1TelaZurichPage201'), 'Page-2 fabric ZURICH PERLA must resolve');

  // R1: Supplier tokens & hyphenated names strip cleanly for 3. TELA - MADERA
  const combo = audit.matchFabricWoodComboAgainstUploadedSwatches('OSLO AVENA', 'PAROTA BARSA');
  assert.ok(combo && combo.url.includes('1ComboOsloParota01'), `Expected OSLO AVENA + PAROTA BARSA to match OSLO AVENA - PAROTA, got ${JSON.stringify(combo)}`);

  // R3: Live MCP 5. MADERAS takes precedence over hardcoded DEFAULT_WOOD_SWATCHES_CATALOG
  const parotaUrl = audit.getVisualOverridePhotoUrl('VWOD:PAROTA SKANOR');
  assert.ok(parotaUrl.includes('1LiveParotaSkanor2026'), `Expected live MCP wood URL to beat hardcoded default, got ${parotaUrl}`);

  // R4: Blank VISIBLE override note falls through to live MCP (while ELIMINADO stays blocked)
  audit.saveLocalProductOverridesMap({
    'VFAB:ALANIS BEIGE': { sku: 'VFAB:ALANIS BEIGE', status: 'VISIBLE', name: 'ALANIS BEIGE', category: 'FABRIC_SWATCH', note: '' },
    'VFAB:ZURICH PERLA': { sku: 'VFAB:ZURICH PERLA', status: 'ELIMINADO', name: 'ZURICH PERLA', category: 'FABRIC_SWATCH', note: '' }
  });
  assert.ok(audit.getVisualOverridePhotoUrl('VFAB:ALANIS BEIGE').includes('1TelaAlanisLive001'), 'Blank VISIBLE override must fall through to live MCP');
  assert.equal(audit.getVisualOverridePhotoUrl('VFAB:ZURICH PERLA'), '', 'ELIMINADO override must stay hidden');

  // R10: Plurals RECAMARAS & LOVESEATS match singular cover filenames
  assert.ok(audit.getGroupVisualCoverPhotoUrl('RECAMARAS::TULUM').includes('1CovRecTulum000001'));
  assert.ok(audit.getGroupVisualCoverPhotoUrl('LOVESEATS::DYLAN').includes('1CovLoveDylan00001'));

  // C4: Client-side prefix + timestamp sanitizer
  assert.equal(audit.cleanMcpTaxonomyAssetLabel('VCOVTYPE_SALA__MO_DYLAN_1766512345678.jpg'), 'SALA DYLAN');

  // R7: localStorage cache persisted
  assert.ok(storage.has('creata_mcp_taxonomy_cache_v1'), 'Expected taxonomy cache in localStorage');
});

test('MCP-08: All-versions resilience (24h photos cache & GViz non-wipe, authRequired auto-renewal, sibling authToken borrow, Electron debounce fallthrough, Crear Catálogo live event)', async () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const appCreataSrc = fs.readFileSync(path.join(REPO_ROOT, 'app-creata.js'), 'utf8');
  const crearCatSrc = fs.readFileSync(path.join(REPO_ROOT, 'crear-catalogo-app.js'), 'utf8');

  // 1) Static contracts for Electron debounce fallthrough, cache purge & Crear Catálogo event listener
  assert.match(appCreataSrc, /'creata_mcp_taxonomy_cache_v1'/);
  assert.match(appCreataSrc, /'creata_mcp_photos_cache_v1'/);
  assert.match(appCreataSrc, /if\s*\(elecRes\s*&&\s*elecRes\.ok\s*===\s*true\s*&&\s*!elecRes\.debounced\)/);
  assert.match(crearCatSrc, /addEventListener\('creata-mcp-assets-updated'/);

  // 2) Pre-seed localStorage with:
  //    - 24h MCP photos cache (creata_mcp_photos_cache_v1)
  //    - primary session WITHOUT authToken + sibling pilot session WITH expired authToken (tests borrow + renewal!)
  //    - saved creds so renewInvAuthTokenIfPossible can mint a fresh token via inv_login
  const storage = new Map();
  storage.set('creata_mcp_photos_cache_v1', JSON.stringify({
    ts: Date.now(),
    bySku: {
      ARMMAR3PKECO: 'https://drive.google.com/file/d/1CachedPhoto24h001/view?usp=sharing'
    }
  }));
  storage.set('creata_inv_advisor_session_v1', JSON.stringify({
    correo: 'asesor.demo@grupoanipa.com',
    nombre: 'Asesor Demo',
    branchKey: 'PLAYA',
    sheetTab: 'PLAYA'
  }));
  storage.set('creata_app4_pilot_session_v1', JSON.stringify({
    correo: 'asesor.demo@grupoanipa.com',
    authToken: 'EXPIRED_TOK_001'
  }));
  storage.set('creata_app4_saved_creds_v1', JSON.stringify({
    e: 'asesor.demo@grupoanipa.com',
    p: Buffer.from('ASESOR2026', 'utf8').toString('base64')
  }));

  const postCalls = [];
  const dispatchedEvents = [];
  const sb = {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} },
      cookie: ''
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    atob: (s) => Buffer.from(String(s || ''), 'base64').toString('binary'),
    btoa: (s) => Buffer.from(String(s || ''), 'binary').toString('base64'),
    fetch: async (_url, opts = {}) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      postCalls.push({ action: body.action, authToken: body.authToken, category: body.category || '' });
      if (body.action === 'inv_login') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, authToken: 'FRESH_RENEWED_TOK_2026' })
        };
      }
      if (body.action === 'mcp_catalog_batch') {
        if (body.authToken === 'EXPIRED_TOK_001') {
          return { ok: true, status: 200, json: async () => ({ ok: false, authRequired: true }) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            mcpConnected: true,
            bySku: {
              ARMMAR3PKECO: 'https://drive.google.com/file/d/1LiveFreshMcp002/view?usp=sharing'
            }
          })
        };
      }
      if (body.action === 'mcp_catalog_assets') {
        if (body.authToken === 'EXPIRED_TOK_001') {
          return { ok: true, status: 200, json: async () => ({ ok: false, authRequired: true }) };
        }
        const items = body.category === 'portadas'
          ? [{ file_id: '1LivePortada001', display_name: 'SALA MARENO', drive_view_url: 'https://drive.google.com/file/d/1LivePortada001/view?usp=sharing' }]
          : [];
        return { ok: true, status: 200, json: async () => ({ ok: true, has_more: false, items }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
    URL,
    URLSearchParams,
    AbortController,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.dispatchEvent = (ev) => { dispatchedEvents.push(ev); return true; };
  sb.window.CREATA_INV_DATA = [
    { s: 'ARMMAR3PKECO', tp: 'SOFA', mo: 'MARENO', n: 'MARENO SOFA KELSI COTTON', vr: 'KELSI COTTON', f: '', c: 'SALAS', p: 'ARMONY', pr: '$37,893.08', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__MCP08__ = { applyLiveGvizTable, activeAdvisorSession: () => activeAdvisorSession, allItems: () => allItems }; window.__CREATA_INV_AUDIT__ = {'
  );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });

  // A) Sibling authToken was borrowed into activeAdvisorSession & persisted to primary session key
  assert.equal(sb.window.__MCP08__.activeAdvisorSession().authToken, 'EXPIRED_TOK_001', 'loadAdvisorSession must borrow valid authToken from sibling pilot session');
  const savedPrimary = JSON.parse(storage.get('creata_inv_advisor_session_v1'));
  assert.equal(savedPrimary.authToken, 'EXPIRED_TOK_001');

  // B) 24h MCP photos cache hydrated ARMMAR3PKECO immediately on boot
  const bootItem = sb.window.__MCP08__.allItems().find((x) => x.s === 'ARMMAR3PKECO');
  assert.ok(bootItem && bootItem.f.includes('1CachedPhoto24h001'), `Expected cached MCP photo on boot, got ${bootItem && bootItem.f}`);

  // C) Live GViz table arriving BEFORE MCP sync MUST NOT wipe cached photo to ''
  const gvizOk = sb.window.__MCP08__.applyLiveGvizTable({
    cols: [
      { label: 'SKU' }, { label: 'TIPO DE PRODUCTO' }, { label: 'MODELO' },
      { label: 'NOMBRE' }, { label: 'VARIANTE' }, { label: 'FOTO' },
      { label: 'CATEGORIA' }, { label: 'PROVEEDOR' }, { label: 'PRECIO' },
      { label: 'CEDIS' }, { label: 'CASA CREATA' }
    ],
    rows: [{
      c: [
        { v: 'ARMMAR3PKECO' }, { v: 'SOFA' }, { v: 'MARENO' },
        { v: 'MARENO SOFA KELSI COTTON' }, { v: 'KELSI COTTON' }, { v: '' },
        { v: 'SALAS' }, { v: 'ARMONY' }, { v: 37893.08 },
        { v: 3 }, { v: 1 }
      ]
    }]
  });
  assert.equal(gvizOk, true);
  const afterGvizItem = sb.window.__MCP08__.allItems().find((x) => x.s === 'ARMMAR3PKECO');
  assert.ok(
    afterGvizItem && afterGvizItem.f.includes('1CachedPhoto24h001'),
    `GViz live sync before MCP must preserve cached MCP photo instead of wiping to empty, got: "${afterGvizItem && afterGvizItem.f}"`
  );

  // D) syncMcpCatalogPhotosLive hits authRequired on EXPIRED_TOK_001, renews via inv_login, retries once, updates photo & 24h cache, emits event
  const photoChanged = await sb.window.syncMcpCatalogPhotosLive(true);
  assert.equal(photoChanged, true);
  assert.ok(postCalls.some((c) => c.action === 'inv_login'), 'Must call inv_login to renew expired authToken');
  assert.ok(postCalls.some((c) => c.action === 'mcp_catalog_batch' && c.authToken === 'FRESH_RENEWED_TOK_2026'), 'Must retry mcp_catalog_batch with renewed token');
  const afterLiveMcp = sb.window.__MCP08__.allItems().find((x) => x.s === 'ARMMAR3PKECO');
  assert.ok(afterLiveMcp && afterLiveMcp.f.includes('1LiveFreshMcp002'));
  const updatedPhotoCache = JSON.parse(storage.get('creata_mcp_photos_cache_v1'));
  assert.ok(updatedPhotoCache.bySku.ARMMAR3PKECO.includes('1LiveFreshMcp002'));

  // E) syncMcpTaxonomyAssetsLive uses renewed token (and also emits creata-mcp-assets-updated)
  const taxChanged = await sb.window.syncMcpTaxonomyAssetsLive(true);
  assert.equal(taxChanged, true);
  assert.ok(dispatchedEvents.some((e) => e && e.type === 'creata-mcp-assets-updated' && e.detail && e.detail.kind === 'photos'));
  assert.ok(dispatchedEvents.some((e) => e && e.type === 'creata-mcp-assets-updated' && e.detail && e.detail.kind === 'taxonomy'));
});

test('MCP-09: Task 1 (Tela-Madera exclusivity vs Tela+Madera fallback + Opus suppressFabricPill fix) & Task 5 (ALL Cotizador uploads route to SUBIDA DE FOTOS 1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ)', async () => {
  // Assemble live src/inventario modules in memory (works before AND after build-bundles.mjs)
  const invBundleDef = BUNDLES.find((b) => b.id === 'inventario');
  assert.ok(invBundleDef, 'Expected inventario bundle definition');
  const liveInvSrc = invBundleDef.header +
    invBundleDef.modules.map((m) => fs.readFileSync(path.join(REPO_ROOT, invBundleDef.srcDir, m), 'utf8')).join(invBundleDef.separator) +
    invBundleDef.footer;

  // Static check: 06-photo-upload-and-related-items.js must NEVER send legacy trashed forceTargetFolderId or targetCategoryFolderId
  const uploadModSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/inventario/06-photo-upload-and-related-items.js'), 'utf8');
  assert.doesNotMatch(uploadModSrc, /forceTargetFolderId\s*:\s*true/, '06 must NOT send legacy forceTargetFolderId: true');
  assert.doesNotMatch(uploadModSrc, /targetCategoryFolderId\s*:/, '06 must omit legacy targetCategoryFolderId');
  assert.match(uploadModSrc, /targetFolderId:\s*SUBIDA_DE_FOTOS_FOLDER_ID/);
  assert.match(uploadModSrc, /skipCategoryCopy:\s*true/);

  // Build minimal DOM element registry to inspect rendered variant cards & detail modal specsGrid
  const domById = new Map();
  function makeEl(id) {
    const cls = new Set();
    return {
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      src: '',
      disabled: false,
      style: { removeProperty() {}, setProperty() {} },
      dataset: {},
      classList: {
        add(...xs) { xs.forEach((x) => cls.add(x)); },
        remove(...xs) { xs.forEach((x) => cls.delete(x)); },
        toggle(x, force) { if (force === undefined) { if (cls.has(x)) cls.delete(x); else cls.add(x); } else if (force) cls.add(x); else cls.delete(x); },
        contains(x) { return cls.has(x); }
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      setAttribute() {},
      removeAttribute() {},
      getAttribute: () => '',
      appendChild() {},
      focus() {},
      addEventListener() {}
    };
  }
  for (const id of [
    'detGroupCrumb', 'detSku', 'detName', 'detPriceWrap', 'detPrice', 'detHeaderActionsRow',
    'detAddPillWrap', 'detAddCartBtn', 'detSubCartBtn', 'detRemoveAllCartBtn', 'detOutOfStockRequestBtn',
    'detVariantsStep', 'detSingleStep', 'detVariantsList', 'detGroupCoverBar', 'detCatalogPickBtn',
    'detPhotoWrap', 'detPhotoImg', 'detPhotoEmpty', 'detTotalStock', 'detWarehousesGrid',
    'detSpecsWrap', 'detSpecsGrid', 'detLeadTimeBadge', 'detDeliveryBadge', 'detProviderBadge',
    'detMainCatBadge', 'detSubCatBadge', 'detCartQtyBadge', 'detPhotoGalleryBar', 'detPhotoStage',
    'uploadPhotoModelInput', 'uploadPhotoSelectedSku', 'uploadPhotoCategorySelect', 'uploadPhotoProgressWrap',
    'uploadPhotoProgressBar', 'uploadPhotoSubmitBtn', 'uploadPhotoStatus', 'detUploadPhotoStatus'
  ]) {
    domById.set(id, makeEl(id));
  }

  const storage = new Map();
  storage.set('creata_inv_advisor_session_v1', JSON.stringify({
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'Kevin Reyna',
    isAdmin: true,
    branchKey: 'ADMIN',
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    authToken: 'KEVIN_TOK_TEST'
  }));
  storage.set('creata_inv_product_overrides_v1', JSON.stringify({
    'VTMD:ALANIS BEIGE - PAROTA SKANOR': {
      sku: 'VTMD:ALANIS BEIGE - PAROTA SKANOR', status: 'VISIBLE', name: 'ALANIS BEIGE - PAROTA SKANOR', category: 'FABRIC_WOOD_SWATCH',
      note: 'https://drive.google.com/file/d/1ComboAlanisParota01/view?usp=sharing'
    },
    'VFAB:ALANIS BEIGE': {
      sku: 'VFAB:ALANIS BEIGE', status: 'VISIBLE', name: 'ALANIS BEIGE', category: 'FABRIC_SWATCH',
      note: 'https://drive.google.com/file/d/1FabAlanisBeige0001/view?usp=sharing'
    },
    'VFAB:KLEIN SILVER': {
      sku: 'VFAB:KLEIN SILVER', status: 'VISIBLE', name: 'KLEIN SILVER', category: 'FABRIC_SWATCH',
      note: 'https://drive.google.com/file/d/1FabKleinSilver0001/view?usp=sharing'
    },
    'VWOD:PAROTA SKANOR': {
      sku: 'VWOD:PAROTA SKANOR', status: 'VISIBLE', name: 'PAROTA SKANOR', category: 'WOOD_SWATCH',
      note: 'https://drive.google.com/file/d/1WoodParotaSkanor01/view?usp=sharing'
    },
    'VMAT:MARMOL TRAVERTINO': {
      sku: 'VMAT:MARMOL TRAVERTINO', status: 'VISIBLE', name: 'MARMOL TRAVERTINO', category: 'MATERIAL_SWATCH',
      note: 'https://drive.google.com/file/d/1MatTravertino00001/view?usp=sharing'
    }
  }));

  const postCalls = [];
  const sb = {
    document: {
      getElementById: (id) => domById.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => makeEl('dyn'),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} },
      cookie: ''
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: async (_url, opts = {}) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      postCalls.push(body);
      if (body.action === 'fotos_subir_upload_inbox') {
        return { ok: true, status: 200, json: async () => ({ ok: true, file: { id: '1InboxUploadedFile01' } }) };
      }
      if (body.action === 'fotos_subir_assign') {
        return { ok: true, status: 200, json: async () => ({ ok: true, fileId: '1AssignedMainProd01', destFolderName: 'SKANOR', newUrl: 'https://drive.google.com/file/d/1AssignedMainProd01/view?usp=sharing' }) };
      }
      if (body.action === 'fotos_product_views') {
        return { ok: true, status: 200, json: async () => ({ ok: true, fileId: '1ExtraViewProd00002' }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
    URL,
    URLSearchParams,
    AbortController,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.CREATA_INV_DATA = [
    {
      s: 'COMBO-01', tp: 'SILLA', mo: 'TULUM', n: 'SILLA TULUM ALANIS BEIGE PAROTA SKANOR MARMOL TRAVERTINO',
      vr: 'ALANIS BEIGE / PAROTA', tl: 'ALANIS BEIGE', ct: 'BEIGE', md: 'PAROTA SKANOR', mt: 'MARMOL TRAVERTINO',
      f: '', c: 'COMEDORES', p: 'SKANOR', pr: '$8,500.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    {
      s: 'BOTH-02', tp: 'SILLA', mo: 'TULUM', n: 'SILLA TULUM KLEIN SILVER PAROTA SKANOR MARMOL TRAVERTINO',
      vr: 'KLEIN SILVER / PAROTA', tl: 'KLEIN SILVER', ct: 'SILVER', md: 'PAROTA SKANOR', mt: 'MARMOL TRAVERTINO',
      f: '', c: 'COMEDORES', p: 'SKANOR', pr: '$8,500.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    {
      s: 'MAT-03', tp: 'MESA DE CENTRO', mo: 'ROMA', n: 'MESA DE CENTRO ROMA MARMOL TRAVERTINO',
      vr: 'TRAVERTINO', tl: '', ct: '', md: '', mt: 'MARMOL TRAVERTINO',
      f: '', c: 'COMPLEMENTOS', p: 'SKANOR', pr: '$14,000.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = liveInvSrc
    .replace(
      'function normalizePhotoToSquare1x1DataUrl(',
      'function normalizePhotoToSquare1x1DataUrl() { return Promise.resolve("data:image/jpeg;base64,AAAA"); } function __origNormalizePhotoToSquare1x1DataUrl('
    )
    .replace(
      'window.__CREATA_INV_AUDIT__ = {',
      'window.__MCP09__ = { resolveSwatchDisplaySet, renderDetailModal, renderGroupVariantsStep, indexItemsAndGroups, setPendingFiles: (arr) => { uploadPhotoPendingFiles = arr; }, setActiveSession: (s) => { activeAdvisorSession = s; }, bySkuMap, allGroups: () => allGroups }; window.__CREATA_INV_AUDIT__ = {'
    );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-src-assembled.js' });

  const h = sb.window.__MCP09__;
  h.indexItemsAndGroups();
  const itemCombo = h.bySkuMap.get('COMBO-01');
  const itemBoth = h.bySkuMap.get('BOTH-02');
  const itemMat = h.bySkuMap.get('MAT-03');
  const tulumGrp = h.allGroups().find((g) => g.items.some((x) => x.s === 'COMBO-01'));
  assert.ok(tulumGrp, 'Expected TULUM group containing COMBO-01 and BOTH-02');

  // 1) Task 1: Combo exists -> ONLY Combo returned (even when suppressFabricPill: true — Opus fix!)
  const swCombo = h.resolveSwatchDisplaySet(itemCombo, tulumGrp, { suppressFabricPill: false });
  assert.ok(swCombo.combo && swCombo.combo.url.includes('1ComboAlanisParota01'), 'Must match Tela-Madera combo');
  assert.equal(swCombo.fabric, null, 'Must hide separate fabric when combo exists');
  assert.equal(swCombo.wood, null, 'Must hide separate wood when combo exists');
  assert.equal(swCombo.material, null, 'Must hide material when combo exists');

  const swComboSuppressed = h.resolveSwatchDisplaySet(itemCombo, tulumGrp, { suppressFabricPill: true });
  assert.ok(swComboSuppressed.combo && swComboSuppressed.combo.url.includes('1ComboAlanisParota01'), 'Opus fix: suppressFabricPill: true must still compute & return Tela-Madera combo');

  // Detail modal with Combo -> ONLY 🎨 Tela - Madera
  h.renderDetailModal(itemCombo, false);
  const comboDetHtml = domById.get('detSpecsGrid').innerHTML;
  assert.match(comboDetHtml, /🎨 Tela - Madera/);
  assert.doesNotMatch(comboDetHtml, /🧵 Tela/);
  assert.doesNotMatch(comboDetHtml, /🪵 Madera/);
  assert.doesNotMatch(comboDetHtml, /🪨 Material/);

  // 2) Task 1: No Combo, BOTH Fabric & Wood exist -> return BOTH (and hide Material)
  const swBoth = h.resolveSwatchDisplaySet(itemBoth, tulumGrp, { suppressFabricPill: false });
  assert.equal(swBoth.combo, null);
  assert.ok(swBoth.fabric && swBoth.fabric.url.includes('1FabKleinSilver0001'));
  assert.ok(swBoth.wood && swBoth.wood.url.includes('1WoodParotaSkanor01'));
  assert.equal(swBoth.material, null);

  // Detail modal with Fabric+Wood -> renders BOTH 🧵 Tela AND 🪵 Madera (NOT Material)
  h.renderDetailModal(itemBoth, false);
  const bothDetHtml = domById.get('detSpecsGrid').innerHTML;
  assert.match(bothDetHtml, /🧵 Tela/);
  assert.match(bothDetHtml, /🪵 Madera/);
  assert.doesNotMatch(bothDetHtml, /🎨 Tela - Madera/);
  assert.doesNotMatch(bothDetHtml, /🪨 Material/);

  // Variant cards -> COMBO-01 renders ONLY combo; BOTH-02 renders BOTH fabric + wood pills in flex-wrap row
  h.renderGroupVariantsStep(tulumGrp, '', '');
  const varHtml = domById.get('detVariantsList').innerHTML;
  assert.match(varHtml, /inv-var-swatches-row/, 'Variant card with both Fabric & Wood must wrap both pills in .inv-var-swatches-row');
  assert.match(varHtml, /1ComboAlanisParota01/);
  assert.match(varHtml, /1FabKleinSilver0001/);
  assert.match(varHtml, /1WoodParotaSkanor01/);
  // Ensure COMBO-01 card itself does NOT include 1FabAlanisBeige0001
  assert.doesNotMatch(varHtml, /1FabAlanisBeige0001/, 'COMBO-01 variant card must NOT render separate ALANIS BEIGE fabric pill');

  // 3) Task 1: Neither Combo, Fabric, nor Wood -> Material fallback renders
  const swMat = h.resolveSwatchDisplaySet(itemMat, null, { suppressFabricPill: false });
  assert.equal(swMat.combo, null);
  assert.equal(swMat.fabric, null);
  assert.equal(swMat.wood, null);
  assert.ok(swMat.material && swMat.material.url.includes('1MatTravertino00001'));
  h.renderDetailModal(itemMat, false);
  assert.match(domById.get('detSpecsGrid').innerHTML, /🪨 Material/);

  // 4) Task 5 (#89): Kevin multi-file upload from Cotizador routes ALL files via inv_upload_product_photo -> SUBIDA DE FOTOS (1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ) with zero trashed category folder IDs
  domById.get('uploadPhotoSelectedSku').value = 'COMBO-01';
  domById.get('uploadPhotoModelInput').value = 'COMBO-01';
  h.setPendingFiles([{ name: 'main.jpg' }, { name: 'angle2.jpg' }]);
  await sb.window.submitMultiProductPhotos();

  const kevinInvCalls = postCalls.filter((c) => c.action === 'inv_upload_product_photo');
  assert.equal(kevinInvCalls.length, 2, 'Both Kevin files from Cotizador must route via inv_upload_product_photo -> SUBIDA DE FOTOS');
  for (const call of kevinInvCalls) {
    assert.equal(call.targetFolderId, '1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ', 'targetFolderId must be SUBIDA DE FOTOS');
    assert.equal(call.targetCategoryFolderId, undefined, 'targetCategoryFolderId must be omitted (never trashed 1KZh-Az...)');
    assert.equal(call.skipCategoryCopy, true, 'skipCategoryCopy must be true so backend never copies into trashed category folders');
    assert.equal(call.sku, 'COMBO-01');
    assert.equal(call.proveedor, 'SKANOR');
  }
  assert.equal(postCalls.some((c) => c.action === 'fotos_subir_assign' || c.action === 'fotos_product_views'), false, 'Cotizador PC/camera upload must NOT bypass SUBIDA DE FOTOS into fotos_subir_assign');

  // 5) Non-Kevin advisor upload ALSO routes cleanly through inv_upload_product_photo -> SUBIDA DE FOTOS
  postCalls.length = 0;
  h.setActiveSession({
    correo: 'asesor.demo@grupoanipa.com',
    nombre: 'Asesor Demo',
    isAdmin: false,
    branchKey: 'PLAYA',
    sheetTab: 'PLAYA',
    authToken: 'ADV_TOK_TEST'
  });
  h.setPendingFiles([{ name: 'advisor_photo.jpg' }]);
  await sb.window.submitMultiProductPhotos();
  const advCalls = postCalls.filter((c) => c.action === 'inv_upload_product_photo');
  assert.equal(advCalls.length, 1, 'Non-Kevin advisor must route through inv_upload_product_photo');
  assert.equal(advCalls[0].targetFolderId, '1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ');
  assert.equal(advCalls[0].targetCategoryFolderId, undefined);
  assert.equal(advCalls[0].skipCategoryCopy, true);

  // 6) Backend P0 guard (#91/#93): handleInvUploadProductPhoto_ in src/apps-script/06 & Parche V2 skips trashed category folders AND honors skipCategoryCopy:true
  const gs06Src = fs.readFileSync(path.join(REPO_ROOT, 'src/apps-script/06-erp-inventory-sync-autocomplete-and-clients.gs'), 'utf8');
  const parcheSrc = fs.readFileSync(PARCHE_GS, 'utf8');
  assert.match(gs06Src, /catFolder\.isTrashed\(\)/, 'src/apps-script/06 must guard against trashed legacy category folders');
  assert.match(parcheSrc, /catFolder\.isTrashed\(\)/, 'AppsScript_Parche_Fotos_V2.gs must keep parity on trashed folder guard');
});

test('MCP-10: Task 8 — 6 commercial main categories (TEXTILES Y TAPETES, FLOREROS Y JARRONES, PLANTAS Y MACETAS) & CATEGORY_ALIASES saved-filter migration', () => {
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const sb = {
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} }
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    URL,
    URLSearchParams,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.CREATA_INV_DATA = [
    { s: 'TAP001', tp: 'TAPETE', mo: 'ALBA', n: 'TAPETE ALBA BEIGE 200X300', f: '', c: '', p: 'FIB', pr: '$6,500.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'FUN001', tp: 'FUNDA', mo: 'NORDIC', n: 'FUNDA DECORATIVA NORDIC BEIGE 45X45', f: '', c: '', p: 'FIB', pr: '$850.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'FLO001', tp: 'FLORERO', mo: 'ORION', n: 'FLORERO CERAMICA ORION BLANCO', f: '', c: '', p: 'FIB', pr: '$1,200.00', st: [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'JAR001', tp: 'JARRON', mo: 'SOL', n: 'JARRON SOL TERRACOTA', f: '', c: '', p: 'FIB', pr: '$1,450.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'PLA001', tp: 'PLANTA', mo: 'OLIVO', n: 'PLANTA OLIVO ARTIFICIAL 180 CM', f: '', c: '', p: 'FIB', pr: '$3,900.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'MAC001', tp: 'MACETA', mo: 'TRENTO', n: 'MACETA JARRON TRENTO CH COLOR BEIGE', f: '', c: 'ACCESORIOS DECORATIVOS', p: 'FIB', pr: '$2,100.00', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'ESC001', tp: 'ESCULTURA', mo: 'AURA', n: 'ESCULTURA AURA RESINA NEGRA', f: '', c: '', p: 'FIB', pr: '$1,800.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__MCP10__ = { MAIN_CATEGORY_ORDER, SUBCATEGORIES_BY_MAIN, indexItemsAndGroups, bySkuMap, normalizeSavedCategoryFilter }; window.__CREATA_INV_AUDIT__ = {'
  );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });

  const t = sb.window.__MCP10__;
  assert.deepEqual(Array.from(t.MAIN_CATEGORY_ORDER), [
    'SALAS',
    'COMEDORES',
    'RECÁMARAS',
    'COMPLEMENTOS Y OFICINA',
    'EXTERIOR',
    'TEXTILES Y TAPETES',
    'DECORACIÓN Y ACCESORIOS'
  ]);
  assert.deepEqual(Array.from(t.SUBCATEGORIES_BY_MAIN['TEXTILES Y TAPETES']), [
    'COJINES Y FUNDAS',
    'TAPETES',
    'BLANCOS Y ROPA DE CAMA',
    'CORTINAS Y PERSIANAS',
    'TELAS Y TAPICERÍA'
  ]);
  assert.deepEqual(Array.from(t.SUBCATEGORIES_BY_MAIN['DECORACIÓN Y ACCESORIOS']), [
    'ESPEJOS',
    'CUADROS Y PARED',
    'LÁMPARAS',
    'FLOREROS Y JARRONES',
    'PLANTAS Y MACETAS',
    'MESA Y COCINA',
    'REVESTIMIENTOS',
    'ACCESORIOS DECORATIVOS'
  ]);

  t.indexItemsAndGroups();
  assert.equal(t.bySkuMap.get('TAP001')._cat, 'TAPETES');
  assert.equal(t.bySkuMap.get('TAP001')._main, 'TEXTILES Y TAPETES');
  assert.equal(t.bySkuMap.get('FUN001')._cat, 'COJINES Y FUNDAS');
  assert.equal(t.bySkuMap.get('FUN001')._main, 'TEXTILES Y TAPETES');
  assert.equal(t.bySkuMap.get('FLO001')._cat, 'FLOREROS Y JARRONES');
  assert.equal(t.bySkuMap.get('FLO001')._main, 'DECORACIÓN Y ACCESORIOS');
  assert.equal(t.bySkuMap.get('JAR001')._cat, 'FLOREROS Y JARRONES');
  assert.equal(t.bySkuMap.get('PLA001')._cat, 'PLANTAS Y MACETAS');
  assert.equal(t.bySkuMap.get('PLA001')._main, 'DECORACIÓN Y ACCESORIOS');
  assert.equal(t.bySkuMap.get('MAC001')._cat, 'PLANTAS Y MACETAS');
  assert.equal(t.bySkuMap.get('ESC001')._cat, 'ACCESORIOS DECORATIVOS');
  assert.equal(t.bySkuMap.get('ESC001')._main, 'DECORACIÓN Y ACCESORIOS');

  // DATOS GENERAL Q+R priority classification check
  const dgCheck = sb.window.__CREATA_INV_AUDIT__.classifyItemSubcategory;
  assert.equal(dgCheck({ s: 'DG1', _dgR: 'TELAS', _dgQ: 'TELA' }), 'TELAS Y TAPICERÍA');
  assert.equal(dgCheck({ s: 'DG2', _dgR: 'REBESTIMIENTOS DE PARED', _dgQ: 'LAMINA DE PVC' }), 'REVESTIMIENTOS');
  assert.equal(dgCheck({ s: 'DG3', _dgR: 'PLANTAS ARTIFICALES', _dgQ: 'FOLLAJE' }), 'PLANTAS Y MACETAS');
  assert.equal(dgCheck({ s: 'DG4', _dgR: 'EXTERIOR', _dgQ: 'MESA DE COMEDOR EXTERIOR' }), 'COMEDORES DE EXTERIOR');
  assert.equal(dgCheck({ s: 'DG5', _dgR: 'UTENSILIOS COMEDOR', _dgQ: 'VAJILLA' }), 'MESA Y COCINA');
  assert.equal(dgCheck({ s: 'DG6', _dgR: 'SERVICIOS', _dgQ: 'RETAPIZADO' }), 'OTROS');

  // Legacy saved filters remap cleanly without landing on empty states
  assert.deepEqual(
    Object.assign({}, t.normalizeSavedCategoryFilter('ESPEJOS Y ACCESORIOS', 'COJINES & TEXTILES')),
    { category: 'TEXTILES Y TAPETES', subCategory: 'COJINES Y FUNDAS' }
  );
  assert.deepEqual(
    Object.assign({}, t.normalizeSavedCategoryFilter('TEXTILES', 'ALFOMBRAS')),
    { category: 'TEXTILES Y TAPETES', subCategory: 'TAPETES' }
  );
  assert.deepEqual(
    Object.assign({}, t.normalizeSavedCategoryFilter('ESPEJOS Y ACCESORIOS', 'FLOREROS')),
    { category: 'DECORACIÓN Y ACCESORIOS', subCategory: 'FLOREROS Y JARRONES' }
  );
});

test('MCP-11: Strict Portada furniture-family matching (BURÓ/CÓMODA TORINO never get SALA MODULAR TORINO), single-SKU own-photo priority, and tokenless public read-only fallback (mcp_public_photos & mcp_public_assets)', async () => {
  // 1) GAS doGet public endpoints: mcp_public_photos returns photos cleanly without token; mcp_public_assets blocks archivadas
  const env = setupMcpBackendEnv([CREATA_GS]);
  const cfgOk = callPost(env, {
    action: 'mcp_configure_connection',
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    accessKey: 'KEVIN2026',
    mcpApiKey: 'mcp_secret_pub_key_2026'
  });
  assert.equal(cfgOk.ok, true, `Expected owner MCP config ok: ${JSON.stringify(cfgOk)}`);

  const pubPhotosOut = JSON.parse(env.context.doGet({ parameter: { action: 'mcp_public_photos', w: '900' } }).getContent());
  assert.equal(pubPhotosOut.ok, true);
  assert.equal(pubPhotosOut.mcpConnected, true);
  assert.equal(pubPhotosOut.bySku.ARMMAR3PKECO, 'https://drive.google.com/file/d/1McpFile999/view?usp=sharing');
  assert.equal(JSON.stringify(pubPhotosOut).includes('mcp_secret_pub_key_2026'), false, 'Public endpoint must never leak API key');

  const pubPortadasOut = JSON.parse(env.context.doGet({ parameter: { action: 'mcp_public_assets', category: 'portadas', page: '1', pageSize: '200' } }).getContent());
  assert.equal(pubPortadasOut.ok, true);
  assert.equal(pubPortadasOut.category, 'portadas');

  const pubBlockedOut = JSON.parse(env.context.doGet({ parameter: { action: 'mcp_public_assets', category: 'archivadas' } }).getContent());
  assert.equal(pubBlockedOut.ok, false, 'mcp_public_assets must reject archivadas');

  // 2) Frontend: legacy session WITHOUT authToken falls back to GET ?action=mcp_public_photos & ?action=mcp_public_assets,
  //    AND Portada family matching prevents SALA MODULAR TORINO from hijacking BURÓ TORINO / CÓMODA TORINO
  const invSrc = fs.readFileSync(INV_JS, 'utf8');
  const storage = new Map();
  storage.set('creata_inv_advisor_session_v1', JSON.stringify({
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'Irvin Kevin Reyna',
    branchKey: 'CEDIS',
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    isAdmin: true
    // Intentionally NO authToken (reproduces legacy Electron Vault / pre-token session!)
  }));

  const docAttrs = {};
  const fetchUrls = [];
  const sb = {
    document: {
      documentElement: { setAttribute: (k, v) => { docAttrs[k] = String(v); } },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} }),
      addEventListener: () => {},
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} },
      cookie: ''
    },
    navigator: { userAgent: 'node-test', onLine: true },
    location: { href: 'http://localhost/inventario.html', search: '', hostname: 'localhost' },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    atob: (s) => Buffer.from(String(s || ''), 'base64').toString('binary'),
    btoa: (s) => Buffer.from(String(s || ''), 'binary').toString('base64'),
    fetch: async (url, opts = {}) => {
      const u = String(url || '');
      fetchUrls.push({ url: u, method: (opts && opts.method) || 'GET' });
      if (u.includes('action=mcp_public_photos')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            mcpConnected: true,
            count: 2,
            bySku: {
              ATXTOCTORLB: 'https://drive.google.com/file/d/1xDYpgh7Ck9pqdIRNxfDgVkulHAxwZ0Wp/view?usp=sharing',
              SKSOFCORDINA: 'https://drive.google.com/file/d/1ROg2Phrk-jYFeklDMzxGW9AZI7UA3gqa/view?usp=sharing'
            }
          })
        };
      }
      if (u.includes('action=mcp_public_assets')) {
        const isPortadas = u.includes('category=portadas');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            mcpConnected: true,
            has_more: false,
            items: isPortadas
              ? [
                  { file_id: '1jxE6MjUzqKHVpkwk72CK1eTMIAQ1PLSH', display_name: 'SALA MODULAR TORINO', drive_view_url: 'https://drive.google.com/file/d/1jxE6MjUzqKHVpkwk72CK1eTMIAQ1PLSH/view?usp=sharing' },
                  { file_id: '1CorvinoPortada00001', display_name: 'SOFA CAMA CORVINO', drive_view_url: 'https://drive.google.com/file/d/1CorvinoPortada00001/view?usp=sharing' }
                ]
              : []
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: false, authRequired: true }) };
    },
    URL,
    URLSearchParams,
    AbortController,
    setTimeout: (fn, ms) => (Number(ms) > 100 ? 1 : globalThis.setTimeout(fn, 0)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.dispatchEvent = () => true;
  sb.window.CREATA_INV_DATA = [
    { s: 'ATXTOCTORLB', tp: 'COMODA', mo: 'TORINO', n: 'COMODA TORINO ENCINO BELLOTA', vr: 'ENCINO BELLOTA', f: '', c: 'RECAMARAS', p: 'ALTEX', pr: '$41,259.30', st: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
    { s: 'ATXTORBUR01', tp: 'BURO', mo: 'TORINO', n: 'BURO TORINO ENCINO BELLOTA', vr: 'ENCINO BELLOTA', f: '', c: 'RECAMARAS', p: 'ALTEX', pr: '$17,379.80', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'ATXTORBUR02', tp: 'BURO', mo: 'TORINO', n: 'BURO TORINO NOGAL', vr: 'NOGAL', f: '', c: 'RECAMARAS', p: 'ALTEX', pr: '$17,379.80', st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'SKSOFCORDINA', tp: 'SOFA CAMA', mo: 'CORVINO', n: 'SOFA CAMA CORVINO DISTRACTION NATURAL', vr: 'DISTRACTION NATURAL', f: '', c: 'SALAS', p: 'SK', pr: '$46,808.74', st: [0, 10, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
    { s: 'TORMOD01', tp: 'SALA MODULAR', mo: 'TORINO', n: 'SALA MODULAR TORINO BRAZO DER', vr: 'BLANCO', f: '', c: 'SALAS', p: 'ARMONY', pr: '$50,000.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { s: 'TORMOD02', tp: 'SALA MODULAR', mo: 'TORINO', n: 'SALA MODULAR TORINO BRAZO IZQ', vr: 'BLANCO', f: '', c: 'SALAS', p: 'ARMONY', pr: '$50,000.00', st: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__MCP11__ = { indexItemsAndGroups, bySkuMap, matchPortadaAssetForGroupKey, resolveGroupThumbItem, allItems: () => allItems, allGroups: () => allGroups, applyMcpPhotosCacheToAllItems }; window.__CREATA_INV_AUDIT__ = {'
  );
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });

  // Run both syncs WITHOUT authToken -> public GET fallback must hydrate photos AND portadas
  const phChanged = await sb.window.syncMcpCatalogPhotosLive(true);
  const taxChanged = await sb.window.syncMcpTaxonomyAssetsLive(true);
  assert.equal(phChanged, true, 'Public GET fallback must hydrate product photos without authToken');
  assert.equal(taxChanged, true, 'Public GET fallback must hydrate taxonomy assets without authToken');
  assert.ok(fetchUrls.some((r) => r.method === 'GET' && r.url.includes('action=mcp_public_photos')));
  assert.ok(fetchUrls.some((r) => r.method === 'GET' && r.url.includes('action=mcp_public_assets')));
  assert.equal(docAttrs['data-mcp-photos'], '2');
  assert.equal(docAttrs['data-mcp-portadas'], '2');

  const h = sb.window.__MCP11__;
  h.indexItemsAndGroups();

  // Verify BURÓ TORINO, CÓMODA TORINO, MESA DE CENTRO TORINO, and bare untyped 'TORINO' NEVER match SALA MODULAR TORINO portada
  assert.equal(h.matchPortadaAssetForGroupKey('type_BURO__mo_TORINO'), '', 'BURÓ TORINO must never match SALA MODULAR TORINO');
  assert.equal(h.matchPortadaAssetForGroupKey('type_COMODA__mo_TORINO'), '', 'CÓMODA TORINO must never match SALA MODULAR TORINO');
  assert.equal(h.matchPortadaAssetForGroupKey('type_MESA DE CENTRO__mo_TORINO'), '', 'MESA DE CENTRO TORINO must never match SALA MODULAR TORINO');
  assert.ok(
    h.matchPortadaAssetForGroupKey('type_SALA MODULAR__mo_TORINO').includes('1jxE6MjUzqKHVpkwk72CK1eTMIAQ1PLSH'),
    'SALA MODULAR TORINO must still match its own SALA MODULAR TORINO portada'
  );

  // Verify single-SKU cards prefer their own real photo over generic portadas
  const comodaItem = h.bySkuMap.get('ATXTOCTORLB');
  assert.ok(comodaItem && comodaItem.f.includes('1xDYpgh7Ck9pqdIRNxfDgVkulHAxwZ0Wp'));
  const comodaGrp = h.allGroups().find((g) => g.items.some((x) => x.s === 'ATXTOCTORLB'));
  assert.ok(comodaGrp, 'Expected CÓMODA TORINO group');
  const comodaThumb = h.resolveGroupThumbItem(comodaGrp);
  assert.ok(comodaThumb && comodaThumb.f.includes('1xDYpgh7Ck9pqdIRNxfDgVkulHAxwZ0Wp'), 'CÓMODA TORINO must use its own photo');

  const corvinoItem = h.bySkuMap.get('SKSOFCORDINA');
  assert.ok(corvinoItem && corvinoItem.f.includes('1ROg2Phrk-jYFeklDMzxGW9AZI7UA3gqa'));
  const corvinoGrp = h.allGroups().find((g) => g.items.some((x) => x.s === 'SKSOFCORDINA'));
  assert.ok(corvinoGrp, 'Expected SOFÁ CAMA CORVINO single-SKU group');
  const corvinoThumb = h.resolveGroupThumbItem(corvinoGrp);
  assert.ok(corvinoThumb && corvinoThumb.f.includes('1ROg2Phrk-jYFeklDMzxGW9AZI7UA3gqa'), 'Single-SKU SOFÁ CAMA CORVINO card must prefer its own exact SKU photo');
});

test('12. Single-stock SKU explicitly assigned via VCOVP: still displays its matching portada photo (e.g. LUGANO)', () => {
  const invSrc = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
  const sb = {
    document: {
      documentElement: { setAttribute() {}, getAttribute() { return ''; } },
      body: { classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {} },
      head: { appendChild() {} },
      getElementById() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() {
        return {
          style: {}, dataset: {}, className: '', innerHTML: '', textContent: '',
          classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
          setAttribute() {}, getAttribute() { return ''; }, appendChild() {}, addEventListener() {},
          querySelector() { return null; }, querySelectorAll() { return []; }
        };
      },
      addEventListener() {},
      removeEventListener() {}
    },
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { onLine: true, userAgent: 'node-test' },
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', search: '', hash: '', pathname: '/MCP-REPOCITORIO/inventario.html', origin: 'https://ikerreyna3942-debug.github.io', protocol: 'https:' },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: false }) }),
    URL,
    URLSearchParams,
    AbortController,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: (fn) => fn(),
    console
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.dispatchEvent = () => true;
  sb.window.CREATA_INV_DATA = [
    {
      s: 'ARMLUG1PMODNL',
      tp: 'SILLON',
      mo: 'LUGANO',
      n: 'LUGANO SILLON SIN BRAZOS NATURE LINEN COORD NATURE FLAX',
      vr: 'NATURE LINEN',
      f: 'https://drive.google.com/file/d/1dlAkjTjK-h9iouzN397gwY9ALcVXywQg/view?usp=sharing',
      c: 'SALAS & SOFÁS',
      p: 'ARMONY',
      pr: '$17,041.76',
      st: [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  ];
  sb.window.CREATA_INV_META = { sheetId: IDS.SHEET_CONTROL };

  const instrumented = invSrc.replace(
    'window.__CREATA_INV_AUDIT__ = {',
    'window.__LUG__ = { indexItemsAndGroups, resolveGroupThumbItem, getGroupVisualCoverPhotoUrl, setOv(m){ invProductOverridesMap = m; }, setPortadas(arr){ mcpTaxonomyAssetsByCategory.portadas = arr; }, allGroups: () => allGroups() }; window.__CREATA_INV_AUDIT__ = {'
  ).replace('allGroups: () => allGroups()', 'allGroups: () => allGroups');
  vm.runInNewContext(instrumented, sb, { filename: 'inventario-app.js' });

  const h = sb.window.__LUG__;
  h.setOv({
    'VCOVP:TYPE_SALA MODULAR__MO_LUGANO': {
      sku: 'VCOVP:TYPE_SALA MODULAR__MO_LUGANO',
      status: 'VISIBLE',
      name: 'SALA MODULAR LUGANO',
      category: 'VISUAL_COVER_PIECES',
      note: '{"a":["ARMLUG1PMODNL","ARMLUGCHDERNL","ARMLUGCHIZQNL"]}'
    },
    'VCOV:SALA MODULAR LUGANO 2': {
      sku: 'VCOV:SALA MODULAR LUGANO 2',
      status: 'VISIBLE',
      name: 'SALA MODULAR LUGANO',
      category: 'VISUAL_COVER',
      note: 'https://drive.google.com/file/d/1ZABBc_7RXRfv1Fa5sM4AltdBwPaz3hFr/view?usp=sharing'
    }
  });
  h.setPortadas([
    {
      file_id: '1ZABBc_7RXRfv1Fa5sM4AltdBwPaz3hFr',
      category: 'portadas',
      display_name: 'SALA MODULAR LUGANO 2',
      drive_view_url: 'https://drive.google.com/file/d/1ZABBc_7RXRfv1Fa5sM4AltdBwPaz3hFr/view?usp=sharing'
    }
  ]);
  h.indexItemsAndGroups();

  const lugGrp = h.allGroups().find((g) => g.items.some((x) => x.s === 'ARMLUG1PMODNL'));
  assert.ok(lugGrp, 'Expected LUGANO group with 1 alive SKU');
  assert.equal(lugGrp._hasExplicitCoverPieces, true, 'Group must carry _hasExplicitCoverPieces = true');
  assert.equal(lugGrp.items.length, 1);
  const coverUrl = h.getGroupVisualCoverPhotoUrl(lugGrp.key);
  assert.ok(coverUrl.includes('1ZABBc_7RXRfv1Fa5sM4AltdBwPaz3hFr'), 'Single-stock VCOVP group must match SALA MODULAR LUGANO 2 portada: ' + coverUrl);
  const thumb = h.resolveGroupThumbItem(lugGrp);
  assert.ok(thumb && thumb.f.includes('1ZABBc_7RXRfv1Fa5sM4AltdBwPaz3hFr'), 'Thumb must use portada instead of individual SKU photo');
});

test('13. VMAT generic color swatch (BLANCO) never attaches to BLANCO PERLA, while compound material (MARMOL TRAVERTINO) still matches; generic MATERIALES fillers are hidden', () => {
  const catSrc = fs.readFileSync('src/inventario/03-categories-visual-swatches-and-ranking.js', 'utf8');
  const modSrc = fs.readFileSync('src/inventario/05-scanner-variants-and-detail-modal.js', 'utf8');
  assert.ok(catSrc.includes('isGenericSingleFabricToken(e.tokens[0])'), 'VMAT matcher must skip generic single color tokens');
  assert.ok(catSrc.includes('allowSingleExact: false'), 'VMAT fallback on vr/md/cm/n must require 2+ word compound materials');
  assert.ok(modSrc.includes('GENERIC_MATERIAL_FILLERS'), 'buildCleanProductSpecRows must omit mass-template MATERIALES fillers');
  assert.ok(modSrc.includes('if (normTl && nSeg === normTl) return false;'), 'buildCleanProductSpecRows must not duplicate VARIANTE identical to TELA');

  // Behavioral check against real compiled inventario-app.js helper via isolated vm
  const sb = {
    invProductOverridesMap: {
      'VMAT:BLANCO': {
        sku: 'VMAT:BLANCO', status: 'VISIBLE', name: 'BLANCO', category: 'MATERIAL_SWATCH',
        note: 'https://drive.google.com/file/d/1FakeBlancoMat00001/view?usp=sharing'
      },
      'VMAT:MARMOL TRAVERTINO': {
        sku: 'VMAT:MARMOL TRAVERTINO', status: 'VISIBLE', name: 'MARMOL TRAVERTINO', category: 'MATERIAL_SWATCH',
        note: 'https://drive.google.com/file/d/1MatTravertino00001/view?usp=sharing'
      }
    },
    mcpTaxonomyRevision: 1,
    mcpTaxonomyAssetsByCategory: { materiales: [] },
    _vmatIndexMapRef: null,
    _vmatIndexTaxRev: -1,
    _vmatIndexEntries: [],
    cleanStr: (s) => String(s || '').trim(),
    sanitizeVisualOverrideUrl: (u) => String(u || '').trim(),
    compactVisualOverrideKey: (p, k) => p + String(k || '').toUpperCase().trim(),
    cleanTaxonomyMatchTokens: (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').split(/\s+/).filter(Boolean),
    VFAB_GENERIC_SINGLE_TOKENS: new Set(['TELA', 'COLOR', 'NATURAL', 'LINO', 'PIEL']),
    VFAB_GENERIC_SINGLE_COLOR_TOKENS: new Set(['BLANCO', 'NEGRO', 'GRIS', 'BEIGE', 'PERLA', 'ARENA']),
    isGenericSingleFabricToken: (t) => sb.VFAB_GENERIC_SINGLE_TOKENS.has(t) || sb.VFAB_GENERIC_SINGLE_COLOR_TOKENS.has(t),
    getVisualOverridePhotoUrl: () => '',
  };
  vm.createContext(sb);
  const fnStart = catSrc.indexOf('function getUploadedMaterialSwatchEntries()');
  const fnEnd = catSrc.indexOf('function getUploadedComboSwatchEntries()');
  assert.ok(fnStart > 0 && fnEnd > fnStart);
  vm.runInContext(catSrc.slice(fnStart, fnEnd), sb);

  const gmm = {
    s: 'GMMBANGIOPER',
    n: 'GIORGIO BANCA BLANCO PERLA',
    vr: 'BLANCO PERLA',
    tl: 'BLANCO PERLA',
    mt: 'ESTRUCTURA DE MADERA, ESPUMA DE ALTA DENSIDAD Y TAPIZ TEXTIL',
    md: '', cm: ''
  };
  assert.equal(sb.findMatchingMaterialSwatchForItem(gmm), null, 'VMAT:BLANCO must NEVER attach to GMMBANGIOPER');

  const trav = {
    s: 'MESATRAV01',
    n: 'MESA DE CENTRO MARMOL TRAVERTINO',
    vr: 'MARMOL TRAVERTINO',
    mt: 'CUBIERTA EN MARMOL TRAVERTINO',
    md: '', cm: ''
  };
  const m = sb.findMatchingMaterialSwatchForItem(trav);
  assert.ok(m && m.label === 'MARMOL TRAVERTINO', 'Compound real material MARMOL TRAVERTINO must still match');
});


