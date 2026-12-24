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
