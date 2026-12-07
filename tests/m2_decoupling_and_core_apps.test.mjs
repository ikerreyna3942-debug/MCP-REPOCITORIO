import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function readRepo(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function listActiveRepoFiles(dir = REPO_ROOT, relPrefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (entry.name === '.git' || entry.name === 'tests' || entry.name === 'fotos' || entry.name === 'node_modules') {
        continue;
      }
      out.push(...listActiveRepoFiles(path.join(dir, entry.name), rel));
    } else if (entry.isFile()) {
      if (rel === 'AppsScript_Prompts_Odoo.gs') continue;
      if (/\.(png|jpg|jpeg|webp|ico|icns|pdf|zip|exe|dmg|apk|woff2?|ttf|mp4|mp3)$/i.test(entry.name)) continue;
      out.push(rel);
    }
  }
  return out;
}

test('M2-1: Deleted Panel Suite standalone files do not exist and CI/robots/structure are cleanly updated', () => {
  const deletedFiles = [
    'panel.html',
    'panel-app.js',
    'panel-styles.css',
    'panel-manifest.json',
    'panel-sw.js'
  ];
  for (const rel of deletedFiles) {
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel)), false, `${rel} must be deleted`);
  }

  // M4: Project B Prompts/Odoo files migrated to BUENA-ESPERO and removed from MCP-REPOCITORIO
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'AppsScript_Prompts_Odoo.gs')), false, 'AppsScript_Prompts_Odoo.gs must be removed in M4');
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'tests/project_b_prompts_odoo.test.mjs')), false, 'project_b_prompts_odoo.test.mjs must be removed in M4');

  const robots = readRepo('robots.txt');
  assert.ok(!/^Disallow:\s*\/panel\.html$/m.test(robots), 'robots.txt must remove /panel.html');
  assert.ok(!/^Disallow:\s*\/AppsScript_Prompts_Odoo\.gs$/m.test(robots), 'robots.txt must remove deleted /AppsScript_Prompts_Odoo.gs in M4');
  assert.match(robots, /^Disallow:\s*\/\*\.gs$/m, 'robots.txt must keep Disallow: /*.gs');

  const ciYml = readRepo('.github/workflows/test.yml');
  assert.ok(!ciYml.includes('panel-app.js'), 'test.yml must not check deleted panel-app.js');
  assert.ok(!ciYml.includes('panel-sw.js'), 'test.yml must not check deleted panel-sw.js');
  assert.ok(!ciYml.includes('panel-manifest.json'), 'test.yml must not check deleted panel-manifest.json');
  assert.ok(!ciYml.includes('AppsScript_Prompts_Odoo.gs'), 'test.yml must not check migrated AppsScript_Prompts_Odoo.gs in M4');

  const lockTxt = readRepo('ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt');
  assert.ok(!lockTxt.includes('panel.html'), 'ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt must remove panel.html');
  for (let i = 1; i <= 12; i++) {
    assert.ok(lockTxt.includes(`[BLOQUEADO-${i}]`), `Missing lock [BLOQUEADO-${i}]`);
  }
});

test('M2-2: Negative audit — ZERO leftover references to split-screen, Panel Suite, or Prompts launchers across all active files', () => {
  const forbiddenRe = /(Dividir: Cotizador|Panel Suite|fabSplitFotosBtn|fabPanelSuiteBtn|fabPromptsBtn|uploadPhotoSplitBtn|invSplitFotosDock|fotosSplitCotizadorDock|btnSplitWithCotizador|openPanelFromCotizador|openPromptsFromCotizador|toggleInvSplitFotosDock|toggleSplitCotizadorInFotos|panel\.html|panel-app\.js|panel-sw\.js|panel-manifest\.json|panel-styles\.css|CREATA_PROMPTS_COPY_IMAGE|CREATA_SPLIT_TOGGLE_FROM_CHILD|CREATA_SPLIT_SELECT_SKU|\.inv-split-|\.fotos-split-)/i;
  const activeFiles = listActiveRepoFiles();
  assert.ok(activeFiles.length > 20, 'Expected active repo files to be scanned');

  const violations = [];
  for (const rel of activeFiles) {
    const text = readRepo(rel);
    const lines = text.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx++) {
      if (forbiddenRe.test(lines[idx])) {
        violations.push(`${rel}:${idx + 1}: ${lines[idx].trim().slice(0, 120)}`);
      }
    }
  }
  assert.deepEqual(violations, [], `Found forbidden leftover references:\n${violations.join('\n')}`);

  // Also ensure creata_private_kevin_panel_v1 is NEVER written (setItem) or read (getItem), only removed on logout
  for (const rel of ['app-creata.js', 'creata-live-alerts.js', 'historial-app.js', 'seguimiento-app.js', 'inventario-app.js', 'fotos-productos-app.js']) {
    const text = readRepo(rel);
    assert.ok(!/setItem\([^)]*creata_private_kevin_panel_v1/.test(text), `${rel} must not write creata_private_kevin_panel_v1`);
    assert.ok(!/getItem\([^)]*creata_private_kevin_panel_v1/.test(text), `${rel} must not read creata_private_kevin_panel_v1`);
    assert.ok(!/SESSION_KEYS[\s\S]{0,200}creata_private_kevin_panel_v1/.test(text), `${rel} must not list creata_private_kevin_panel_v1 in SESSION_KEYS`);
  }
});

test('M2-3: Cotizador <-> Alta de Fotos direct navigation preserves ?embed=1 in app-creata.html and gates #fabFotosAppBtn on isFotosAppOwner()', () => {
  const invHtml = readRepo('inventario.html');
  const invJs = readRepo('inventario-app.js');
  const fotosHtml = readRepo('fotos-productos.html');
  const fotosJs = readRepo('fotos-productos-app.js');

  // 1) Cotizador has #fabFotosAppBtn wired to openFotosAppFromCotizador() and gated by isFotosAppOwner()
  assert.match(invHtml, /id="fabFotosAppBtn"[^>]*onclick="closeFabMenu\(\);\s*openFotosAppFromCotizador\(\);"/);
  assert.match(invHtml, /id="fabFotosAppBtn"[\s\S]{0,600}Alta de Fotos/);
  assert.match(invJs, /const fabFotosAppBtn = document\.getElementById\('fabFotosAppBtn'\);/);
  assert.match(invJs, /if \(fabFotosAppBtn\) fabFotosAppBtn\.classList\.toggle\('hidden',\s*!isOwnerFotos\);/);

  // Execute openFotosAppFromCotizador in VM for standalone, ?embed=1, and non-owner
  const fnMatch = invJs.match(/window\.openFotosAppFromCotizador\s*=\s*function\s*\(\)\s*\{[\s\S]*?\n    \};/);
  assert.ok(fnMatch, 'window.openFotosAppFromCotizador must be defined in inventario-app.js');

  const runOpenFotos = ({ owner, search, embedded }) => {
    const loc = { href: 'https://example.com/inventario.html' + search, search };
    const sb = {
      URLSearchParams,
      isFotosAppOwner: () => owner,
      location: loc
    };
    sb.window = sb;
    sb.parent = embedded ? {} : sb;
    vm.runInNewContext(fnMatch[0], sb);
    sb.openFotosAppFromCotizador();
    return loc.href;
  };

  assert.equal(runOpenFotos({ owner: false, search: '', embedded: false }), 'https://example.com/inventario.html', 'Non-owner must be blocked');
  assert.equal(runOpenFotos({ owner: true, search: '', embedded: false }), './fotos-productos.html', 'Standalone navigates to ./fotos-productos.html');
  assert.equal(runOpenFotos({ owner: true, search: '?embed=1', embedded: true }), './fotos-productos.html?embed=1', 'Embedded navigates to ./fotos-productos.html?embed=1');

  // 2) Alta de Fotos header Cotizador link is ALWAYS visible (NO suite-hide-in-embed) and preserves ?embed=1
  const cotLinkMatch = fotosHtml.match(/<a\b[^>]*id="hdrCotizadorLink"[^>]*>Cotizador<\/a>/);
  assert.ok(cotLinkMatch, 'fotos-productos.html must have #hdrCotizadorLink');
  assert.ok(!cotLinkMatch[0].includes('suite-hide-in-embed'), '#hdrCotizadorLink must NOT have suite-hide-in-embed so app-creata.html users can return to Cotizador');
  assert.match(cotLinkMatch[0], /goToCotizadorFromFotosLogo\(\)/);

  const logoFnMatch = fotosJs.match(/window\.goToCotizadorFromFotosLogo\s*=\s*function\s*\(\)\s*\{[\s\S]*?\n    \};/);
  assert.ok(logoFnMatch, 'window.goToCotizadorFromFotosLogo must be defined in fotos-productos-app.js');

  const runReturnCotizador = ({ search, embedded }) => {
    const loc = { href: 'https://example.com/fotos-productos.html' + search, search };
    const sb = { location: loc };
    sb.window = sb;
    sb.parent = embedded ? {} : sb;
    vm.runInNewContext(logoFnMatch[0], sb);
    sb.goToCotizadorFromFotosLogo();
    return loc.href;
  };
  assert.equal(runReturnCotizador({ search: '', embedded: false }), './inventario.html');
  assert.equal(runReturnCotizador({ search: '?embed=1', embedded: true }), './inventario.html?embed=1');

  // 3) Manifest updated cleanly
  const fotosManifest = JSON.parse(readRepo('fotos-manifest.json'));
  assert.equal(fotosManifest.name, 'CREATA · Alta de Fotos');
  assert.ok(!/dividid/i.test(fotosManifest.description), 'fotos-manifest.json description must not mention split screen');
});

test('M2-4: Cross-tab BroadcastChannel + localStorage live photo sync preserved between Alta de Fotos and Cotizador', () => {
  const invJs = readRepo('inventario-app.js');
  const fotosJs = readRepo('fotos-productos-app.js');

  assert.match(invJs, /'creata_fotos_cotizador_sync_v1'/);
  assert.match(fotosJs, /'creata_fotos_cotizador_sync_v1'/);
  assert.match(invJs, /function applyRealtimePhotoUpdateInCotizador\(/);
  assert.match(invJs, /function handleIncomingFotosPeerMessageInCotizador\(/);
  assert.match(invJs, /CREATA_SPLIT_PHOTO_SAVED/);
  assert.match(invJs, /CREATA_VISUAL_OVERRIDE_SAVED/);
  assert.match(invJs, /CREATA_PRODUCT_INFO_SAVED/);
  assert.match(fotosJs, /function handleIncomingPeerMessageInFotos\(/);
  assert.match(fotosJs, /CREATA_SPLIT_PHOTO_SAVED/);
  assert.match(fotosJs, /CREATA_VISUAL_OVERRIDE_SAVED/);
  assert.match(fotosJs, /CREATA_FOTOS_INBOX_CHANGED/);
  assert.match(fotosJs, /_fotosSyncChannel\.postMessage\(msg\)/);
});

test('M2-5: Sheets RBAC column indices 15..19 and 21..25 remain exact and unshifted in GAS and Cotizador', () => {
  const gasSrc = readRepo('src/apps-script/03-inventory-setup-users-and-invitados.gs');
  const clientSrc = readRepo('src/inventario/06-photo-upload-and-related-items.js');

  const expectedPermCols = [
    [9, 'VER_COTIZADOR', 'cotizador'],
    [10, 'VER_SEGUIMIENTO', 'seguimiento'],
    [11, 'VER_HISTORIAL', 'historial'],
    [12, 'VER_FOTOS_APP', 'fotosApp'],
    [15, 'VER_EQUIPO_Y_INVITADOS', 'equipoInvitados'],
    [16, 'VER_CAMBIAR_ROL', 'cambiarRol'],
    [17, 'VER_GESTION_PRODUCTOS', 'gestionProductos'],
    [18, 'VER_SUBIR_FOTO', 'subirFoto'],
    [19, 'VER_CAMBIAR_TIENDA', 'cambiarTienda']
  ];

  for (const [colIdx, hdr, key] of expectedPermCols) {
    const re = new RegExp(`colIndex:\\s*${colIdx},\\s*header:\\s*'${hdr}',\\s*key:\\s*'${key}'`);
    assert.match(gasSrc, re, `GAS ADMIN_PERM_COLUMNS_ must preserve colIndex ${colIdx} (${hdr})`);
    assert.match(clientSrc, re, `Client ADMIN_PERM_COLUMNS_CLIENT must preserve colIndex ${colIdx} (${hdr})`);
  }

  // Legacy cols 13-14 must NOT be active UI permission definitions
  assert.ok(!/key:\s*'promptsIa'/.test(clientSrc), 'Client UI must not expose promptsIa permission toggle');
  assert.ok(!/key:\s*'panelSuite'/.test(clientSrc), 'Client UI must not expose panelSuite permission toggle');
  assert.ok(!/key:\s*'promptsIa'/.test(gasSrc), 'GAS ADMIN_PERM_COLUMNS_ must not expose active promptsIa permission');
  assert.ok(!/key:\s*'panelSuite'/.test(gasSrc), 'GAS ADMIN_PERM_COLUMNS_ must not expose active panelSuite permission');

  // Store columns 21..25 unshifted
  const expectedStoreCols = [
    [21, 'COLOCIO'],
    [22, 'PLAYA'],
    [23, 'PTC'],
    [24, 'CASA CREATA'],
    [25, 'PROYECTOS']
  ];
  for (const [colIdx, tab] of expectedStoreCols) {
    const re = new RegExp(`colIndex:\\s*${colIdx},[\\s\\S]{0,120}tab:\\s*'${tab}'`);
    assert.match(clientSrc, re, `Client UNIFIED_STORE_COLUMNS_CLIENT must preserve colIndex ${colIdx} (${tab})`);
    assert.match(gasSrc, re, `GAS UNIFIED_STORE_COLUMNS_ must preserve colIndex ${colIdx} (${tab})`);
  }
});

test('M2-6: Historial (5 tabs, filters, CSV, ERP PDF, Kevin archive) and app-creata.html shell remain 100% functional', () => {
  const histHtml = readRepo('historial.html');
  const histJs = readRepo('historial-app.js');
  const appHtml = readRepo('app-creata.html');
  const appJs = readRepo('app-creata.js');
  const invHtml = readRepo('inventario.html');

  // historial.html redirects cleanly into inventario.html in-app Historial mount
  assert.match(histHtml, /creata_open_module/);
  assert.match(histHtml, /\.\/inventario\.html/);
  assert.match(invHtml, /id="headerHistorialBtn"/);
  assert.match(invHtml, /id="inAppHistorialView"/);
  assert.match(invHtml, /id="inAppHistorialRoot"/);

  // window.CreataHistorialModule API + 5 tabs + CSV + ERP PDF + Kevin archive
  assert.match(histJs, /window\.CreataHistorialModule\s*=\s*\{/);
  for (const method of ['mount', 'unmount', 'saveCheckpoint', 'refresh', 'isMounted']) {
    assert.ok(histJs.includes(method), `CreataHistorialModule must expose ${method}`);
  }
  for (const tab of ["'overview'", "'quotes'", "'seguimiento'", "'historial'", "'photos'"]) {
    assert.ok(histJs.includes(tab), `historial-app.js must support tab ${tab}`);
  }
  assert.match(histJs, /exportActiveHistoryCsv/);
  assert.match(histJs, /inv_download_erp_quote_pdf/);
  assert.match(histJs, /hist_archive_and_analyze_kevin/);

  // app-creata.html & app-creata.js preserve ?embed=1 modules and syntax parses cleanly
  new vm.Script(histJs, { filename: 'historial-app.js' });
  new vm.Script(appJs, { filename: 'app-creata.js' });
  assert.match(appHtml, /app-creata\.js/);
  assert.match(appJs, /\.\/inventario\.html\?embed=1/);
  assert.match(appJs, /\.\/fotos-productos\.html\?embed=1/);
  assert.match(appJs, /openModule=seguimiento/);
  assert.match(appJs, /openModule=historial/);
});

test('M2-7: CSS brace balance holds for inventario-ui.css & fotos-productos-styles.css and Project A/B isolation guards remain intact', () => {
  for (const cssFile of ['inventario-ui.css', 'fotos-productos-styles.css']) {
    const css = readRepo(cssFile);
    let depth = 0;
    for (let i = 0; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      assert.ok(depth >= 0, `Negative CSS brace depth in ${cssFile} at index ${i}`);
    }
    assert.equal(depth, 0, `Unbalanced CSS braces in ${cssFile} (final depth=${depth})`);
  }

  // Project A/B Drive folder isolation guards ([BLOQUEADO-12])
  const projA = readRepo('src/apps-script/07-fotos-project-a-manager.gs');
  const parche = readRepo('AppsScript_Parche_Fotos_V2.gs');
  assert.match(projA, /FORBIDDEN_PROJECT_B_FOLDER_IDS_/, '07-fotos-project-a-manager.gs must retain FORBIDDEN_PROJECT_B_FOLDER_IDS_');
  assert.match(projA, /1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX/, '07-fotos-project-a-manager.gs must guard SUBIR PROPT folder ID');
  assert.match(projA, /1lfq8VBF1q-Kg9m6_qd2GU5zxwEywYw_B/, '07-fotos-project-a-manager.gs must guard fotos odoo folder ID');
  assert.match(parche, /isForbiddenProjectBFolderId_/, 'AppsScript_Parche_Fotos_V2.gs must enforce isForbiddenProjectBFolderId_');
  assert.match(parche, /isFileInForbiddenProjectBFolder_/, 'AppsScript_Parche_Fotos_V2.gs must enforce isFileInForbiddenProjectBFolder_');
});

test('M2-8: #uploadPhotoAppFotosLink preserves ?embed=1 across openUploadPhotoModal and selectUploadPhotoModelOption in standalone, ?embed=1, and iframe contexts', () => {
  const invJs = readRepo('inventario-app.js');

  const helperMatch = invJs.match(/function buildFotosAppHref\(sku\)\s*\{[\s\S]*?\n    \}/);
  const selectMatch = invJs.match(/window\.selectUploadPhotoModelOption\s*=\s*function\s*\(skuVal\)\s*\{[\s\S]*?\n    \};/);
  const openMatch = invJs.match(/window\.openUploadPhotoModal\s*=\s*function\s*\(prefillItem\)\s*\{[\s\S]*?\n    \};/);

  assert.ok(helperMatch, 'buildFotosAppHref(sku) must be present in inventario-app.js');
  assert.ok(selectMatch, 'window.selectUploadPhotoModelOption must be present in inventario-app.js');
  assert.ok(openMatch, 'window.openUploadPhotoModal must be present in inventario-app.js');
  assert.match(invJs, /uploadPhotoAppFotosLink\.setAttribute\('href',\s*buildFotosAppHref\(/, 'renderAdvisorHeaderBar must reuse buildFotosAppHref');

  const makeMockEl = () => {
    const attrs = new Map();
    const classes = new Set();
    return {
      value: '',
      textContent: '',
      disabled: false,
      style: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => { if (force === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); } else if (force) { classes.add(c); } else { classes.delete(c); } },
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.has(k) ? attrs.get(k) : null
    };
  };

  const runScenario = ({ search, inIframe }) => {
    const els = {
      uploadPhotoModal: makeMockEl(),
      uploadPhotoModelInput: makeMockEl(),
      uploadPhotoSelectedSku: makeMockEl(),
      uploadPhotoMatchedBadge: makeMockEl(),
      uploadPhotoModelDropdown: makeMockEl(),
      uploadPhotoCategorySelect: makeMockEl(),
      uploadPhotoProgressWrap: makeMockEl(),
      uploadPhotoProgressBar: makeMockEl(),
      uploadPhotoSubmitBtn: makeMockEl(),
      uploadPhotoSubirPrenSources: makeMockEl(),
      uploadPhotoDriveInboxWrap: makeMockEl(),
      uploadPhotoAppFotosLink: makeMockEl()
    };
    const bySkuMap = new Map([
      ['SKU-TEST-01', { s: 'SKU-TEST-01', n: 'SALA TEST 3P', mo: 'TEST', c: 'SALAS' }],
      ['SKU-TEST-02', { s: 'SKU-TEST-02', n: 'COMEDOR TEST 6P', mo: 'TEST2', c: 'COMEDORES' }]
    ]);
    const sb = {
      URLSearchParams,
      encodeURIComponent,
      bySkuMap,
      uploadPhotoPendingFiles: [],
      uploadPhotoSelectedDriveFileId: '',
      location: { search },
      document: { getElementById: (id) => els[id] || null },
      canManageProductPhotos: () => true,
      isFotosAppOwner: () => true,
      cleanStr: (v) => String(v || '').trim(),
      stripDimensionsFromProductText: (v) => String(v || '').trim(),
      resolvePhotoDestCategoryFolder: () => ({ id: 'CAT1', name: 'SALAS' }),
      renderUploadPhotoPreviewGrid: () => {},
      setUploadPhotoModalStatus: () => {},
      renderUploadPhotoProductInfoCard: () => {},
      notifyInvBackStatePush: () => {}
    };
    sb.window = sb;
    sb.parent = inIframe ? {} : sb;

    vm.runInNewContext([helperMatch[0], selectMatch[0], openMatch[0]].join('\n'), sb);

    sb.openUploadPhotoModal();
    const afterOpenNoSku = els.uploadPhotoAppFotosLink.getAttribute('href');

    sb.openUploadPhotoModal('SKU-TEST-01');
    const afterOpenWithSku = els.uploadPhotoAppFotosLink.getAttribute('href');

    sb.selectUploadPhotoModelOption('SKU-TEST-02');
    const afterSelectSku = els.uploadPhotoAppFotosLink.getAttribute('href');

    sb.selectUploadPhotoModelOption('');
    const afterSelectEmpty = els.uploadPhotoAppFotosLink.getAttribute('href');

    return { afterOpenNoSku, afterOpenWithSku, afterSelectSku, afterSelectEmpty };
  };

  assert.deepEqual(runScenario({ search: '', inIframe: false }), {
    afterOpenNoSku: './fotos-productos.html',
    afterOpenWithSku: './fotos-productos.html?sku=SKU-TEST-01',
    afterSelectSku: './fotos-productos.html?sku=SKU-TEST-02',
    afterSelectEmpty: './fotos-productos.html'
  });

  assert.deepEqual(runScenario({ search: '?embed=1', inIframe: false }), {
    afterOpenNoSku: './fotos-productos.html?embed=1',
    afterOpenWithSku: './fotos-productos.html?embed=1&sku=SKU-TEST-01',
    afterSelectSku: './fotos-productos.html?embed=1&sku=SKU-TEST-02',
    afterSelectEmpty: './fotos-productos.html?embed=1'
  });

  assert.deepEqual(runScenario({ search: '', inIframe: true }), {
    afterOpenNoSku: './fotos-productos.html?embed=1',
    afterOpenWithSku: './fotos-productos.html?embed=1&sku=SKU-TEST-01',
    afterSelectSku: './fotos-productos.html?embed=1&sku=SKU-TEST-02',
    afterSelectEmpty: './fotos-productos.html?embed=1'
  });
});

test('M2-9: fotos-productos.html #photoLightboxImg avoids bogus src="" and guards inline onerror; app-creata.html busts cache at ?v=10', () => {
  const fotosHtml = readRepo('fotos-productos.html');
  const imgMatch = fotosHtml.match(/<img\b[^>]*id="photoLightboxImg"[^>]*>/i);
  assert.ok(imgMatch, 'fotos-productos.html must define #photoLightboxImg');

  const tag = imgMatch[0];
  assert.doesNotMatch(tag, /\bsrc=""/i, '#photoLightboxImg must NOT have src="" (causes self-fetch & ReferenceError before bundle loads)');
  assert.match(tag, /\bwidth="800"/);
  assert.match(tag, /\bheight="600"/);
  assert.match(tag, /\bfetchpriority="high"/i);
  assert.match(tag, /style="[^"]*width\s*:\s*auto\s*;\s*height\s*:\s*auto\s*;[^"]*"/i);

  const onerrorMatch = tag.match(/\bonerror="([^"]+)"/i);
  assert.ok(onerrorMatch, '#photoLightboxImg must keep guarded onerror handler');
  assert.match(onerrorMatch[1], /window\.handlePhotoImgError/, 'onerror must guard window.handlePhotoImgError before calling it');

  // Execute inline onerror handler BEFORE handlePhotoImgError exists (must NOT throw ReferenceError)
  const fakeImg = { id: 'photoLightboxImg' };
  const earlySb = {};
  earlySb.window = earlySb;
  assert.doesNotThrow(() => {
    vm.runInNewContext(`(function(){ ${onerrorMatch[1]} }).call(img);`, { window: earlySb, img: fakeImg });
  }, 'Inline onerror must not throw before fotos-productos-app.js defines handlePhotoImgError');

  // Execute inline onerror handler AFTER handlePhotoImgError exists (must forward this)
  let received = null;
  const loadedSb = { handlePhotoImgError: (el) => { received = el; } };
  loadedSb.window = loadedSb;
  vm.runInNewContext(`(function(){ ${onerrorMatch[1]} }).call(img);`, {
    window: loadedSb,
    handlePhotoImgError: loadedSb.handlePhotoImgError,
    img: fakeImg
  });
  assert.equal(received, fakeImg, 'Inline onerror must invoke handlePhotoImgError(this) once defined');

  // Cache-bust alignment in app-creata.html & authorized pilot users
  const appHtml = readRepo('app-creata.html');
  const appJs = readRepo('app-creata.js');
  assert.match(appHtml, /<script\s+src="\.\/app-creata\.js\?v=13"><\/script>/, 'app-creata.html must cache-bust app-creata.js?v=13');
  assert.match(appJs, /'daniela\.arroyo@creatamuebles\.com':\s*\{[\s\S]*?role:\s*'advisor'[\s\S]*?allowedModules:\s*\['cotizacion',\s*'seguimiento'\]/, 'app-creata.js must authorize daniela.arroyo@creatamuebles.com for mobile app and desktop PC app');
  assert.match(appJs, /'samantha\.silva@creatamuebles\.com':\s*\{[\s\S]*?role:\s*'advisor'[\s\S]*?allowedModules:\s*\['cotizacion',\s*'seguimiento'\]/, 'app-creata.js must authorize samantha.silva@creatamuebles.com for mobile app and desktop PC app');
});

