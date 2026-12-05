import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const readRepo = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

test('FAB Menu & Pregunta Inicial Markup: "Crear catálogo" (#fabCreateCatalogBtn) sits below "Cotización" (#fabQuoteBtn), and #initialQuestionModal + #fabInitialQuestionBtn are wired cleanly', () => {
  const invHtml = readRepo('inventario.html');
  const invJs = readRepo('inventario-app.js');

  const fabMenuIdx = invHtml.indexOf('id="invFabMenu"');
  const quoteIdx = invHtml.indexOf('id="fabQuoteBtn"', fabMenuIdx);
  const createCatIdx = invHtml.indexOf('id="fabCreateCatalogBtn"', fabMenuIdx);
  const calcIdx = invHtml.indexOf('id="fabCalculatorBtn"', fabMenuIdx);
  const initQFabIdx = invHtml.indexOf('id="fabInitialQuestionBtn"', fabMenuIdx);

  assert.ok(fabMenuIdx > 0, '#invFabMenu must exist');
  assert.ok(quoteIdx > fabMenuIdx, '#fabQuoteBtn must be inside #invFabMenu');
  assert.ok(createCatIdx > quoteIdx, '#fabCreateCatalogBtn must appear right below #fabQuoteBtn');
  assert.ok(calcIdx > createCatIdx, '#fabCreateCatalogBtn must appear above #fabCalculatorBtn');
  assert.ok(initQFabIdx > calcIdx, '#fabInitialQuestionBtn must exist inside #invFabMenu');

  const btnSnippet = invHtml.slice(createCatIdx - 40, calcIdx);
  assert.match(btnSnippet, /Crear catálogo/, 'Button label must be "Crear catálogo"');
  assert.ok(!/class="[^"]*\bhidden\b/.test(btnSnippet.split('</button>')[0]), '#fabCreateCatalogBtn must not be hidden by default');
  assert.match(btnSnippet, /handleCreateCatalogFabClick\(\)/, '#fabCreateCatalogBtn must invoke handleCreateCatalogFabClick()');

  assert.match(invHtml, /id="inAppCrearCatalogoView"/, '#inAppCrearCatalogoView must exist in inventario.html');
  assert.match(invHtml, /id="inAppCrearCatalogoRoot"/, '#inAppCrearCatalogoRoot must exist in inventario.html');
  assert.match(invHtml, /id="comingSoonCatalogModal"/, '#comingSoonCatalogModal must exist in inventario.html');
  assert.match(invHtml, /Próximamente/, '#comingSoonCatalogModal must show "Próximamente"');
  assert.match(invHtml, /<script src="\.\/crear-catalogo-app\.js\?v=22"><\/script>/, 'crear-catalogo-app.js?v=22 must be loaded in inventario.html');

  // Pregunta Inicial modal & 10 options + Kevin permission shortcut button
  assert.match(invHtml, /id="initialQuestionModal"/, '#initialQuestionModal must exist in inventario.html');
  assert.match(invHtml, /¿Cómo te enteraste de CREATA\?/, 'Initial Question title must match prototype');
  assert.match(invHtml, /id="btnInitialQuestionManagePerms"/, 'Initial Question must include Kevin permission configuration button');
  assert.match(invHtml, /Redes sociales \(Instagram, Facebook, TikTok, Pinterest\)/);
  assert.match(invHtml, /Ya era cliente de CREATA/);

  // Visibility rules
  assert.match(invJs, /if \(fabCreateCatalogBtn\) fabCreateCatalogBtn\.classList\.toggle\('hidden', !isAuthed\);/);
  assert.match(invJs, /if \(fabInitialQuestionBtn\) fabInitialQuestionBtn\.classList\.toggle\('hidden', !canOpenPreguntaInicial\);/);
  assert.match(invJs, /if \(!canAccessCrearCatalogo\(\)\)\s*\{\s*window\.openComingSoonCatalogModal\(\);\s*return;\s*\}/);
});

test('RBAC & PREGUNTA_INICIAL Cloud Sheet: VER_CREAR_CATALOGO (AA/26) and VER_PREGUNTA_INICIAL (AB/27) default SI ONLY for Kevin Reyna and inv_register_initial_question records answers in PREGUNTA_INICIAL', () => {
  const PUBLIC_INV_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const PRIVATE_AUTH_ID = '1CqZyNaHUU5YiOFrN-8hXuTvJqoD_IgSvULhiffSF_lQ';

  const env = createMockGasEnvironment({
    activeSpreadsheetId: PUBLIC_INV_ID,
    scriptProperties: { INV_AUTH_SECRET: 'test-crear-catalogo-secret-2026' }
  });

  const publicSs = env.makeSpreadsheet(PUBLIC_INV_ID, 'CONTROL DE PRODUCTOS', {
    HISTORIAL: [['FECHA', 'CLAS', 'MOD', 'EV', 'EST', 'USR', 'SUC', 'REF', 'DET', 'ANA']]
  });

  const header28 = [
    'NO', 'TIPO / ÁREA', 'Nombre', 'Puesto', 'Correo', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'Asesor ERP', 'Descuento',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP', 'VER_PROMPTS_IA', 'VER_PANEL_SUITE',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA',
    'NOTAS', 'COLOCIO', 'PLAYA', 'PTC', 'CASA CREATA', 'PROYECTOS', 'VER_CREAR_CATALOGO', 'VER_PREGUNTA_INICIAL'
  ];

  env.makeSpreadsheet(PRIVATE_AUTH_ID, 'CREATA_AUTH_PRIVADO_NO_COMPARTIR', {
    'CUENTAS ADMINISTRATIVAS': [
      ['USUARIOS Y CUENTAS ADMINISTRATIVAS'],
      header28,
      [
        '1', 'ADMINISTRACIÓN GENERAL', 'Irvin Kevin Reyna', 'ADMINISTRADOR GENERAL', 'kevin.reyna@grupoanipa.com', '', 'Kevin2026!', '', '100%',
        'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI'
      ],
      [
        '2', 'ADMINISTRACIÓN GENERAL', 'SANTIAGO TORRES', 'Dirección', 'santiago.torres@grupoanipa.com', '', 'Santi2026!', '', '100%',
        'SI', 'SI', 'SI', 'NO', 'NO', 'NO', 'SI', 'SI', 'NO', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'NO', 'NO'
      ],
      [
        '3', 'SUC. PLAYA', 'JULIO CRUZ', 'Asesor Interiorista', 'juliocruz@creatamuebles.com', '', 'Julio2026!', '', '30%',
        'SI', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'SI', 'NO', '', 'NO', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO'
      ]
    ],
    INVITADOS: [
      ['INVITADOS'],
      ['NO', 'INVITADOS', 'Nombre', 'Puesto', 'Correo', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'LUGARES', 'ACTIVOS', 'DISP']
    ]
  });

  env.loadScript('AppsScript_Creata_Drive_Sheets.gs');
  env.context.readErpAdvisorsFromPlantilla_ = () => ({ advisors: [], stores: ['CREATA LIVING PLAYA', 'CEDIS'] });
  env.context.ensureLiveErpSyncTrigger_ = () => {};

  const post = (payload) => JSON.parse(env.context.doPost({ postData: { contents: JSON.stringify(payload) } }).getContent());

  const kevLogin = post({ action: 'inv_login', email: 'kevin.reyna@grupoanipa.com', accessKey: 'Kevin2026!', deviceId: 'd1' });
  assert.equal(kevLogin.ok, true);
  assert.equal(kevLogin.user.adminPermissions.crearCatalogo, true, 'Kevin must have crearCatalogo=true');
  assert.equal(kevLogin.user.adminPermissions.preguntaInicial, true, 'Kevin must have preguntaInicial=true');

  const santiLogin = post({ action: 'inv_login', email: 'santiago.torres@grupoanipa.com', accessKey: 'Santi2026!', deviceId: 'd2' });
  assert.equal(santiLogin.ok, true);
  assert.equal(santiLogin.user.adminPermissions.crearCatalogo, false, 'Santiago must have crearCatalogo=false');
  assert.equal(santiLogin.user.adminPermissions.preguntaInicial, false, 'Santiago must have preguntaInicial=false');

  const julioLogin = post({ action: 'inv_login', email: 'juliocruz@creatamuebles.com', accessKey: 'Julio2026!', deviceId: 'd3' });
  assert.equal(julioLogin.ok, true);
  assert.equal(julioLogin.user.userPermissions.crearCatalogo, false, 'Advisor with NO must have crearCatalogo=false');
  assert.equal(julioLogin.user.userPermissions.preguntaInicial, false, 'Advisor with NO must have preguntaInicial=false');

  // Register Initial Question response -> creates/writes to PREGUNTA_INICIAL tab
  const regRes = post({
    action: 'inv_register_initial_question',
    authToken: kevLogin.authToken || kevLogin.user.authToken,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    sheetTab: 'CUENTAS ADMINISTRATIVAS',
    erpStore: 'CEDIS',
    optionKey: 'redes_sociales',
    optionLabel: 'Redes sociales (Instagram, Facebook, TikTok, Pinterest)',
    deviceLabel: 'iPhone iOS 18'
  });
  assert.equal(regRes.ok, true, 'inv_register_initial_question must succeed: ' + JSON.stringify(regRes));
  assert.match(regRes.recordId, /^INI-/, 'Record ID must use INI- prefix');
  assert.equal(regRes.sheetName, 'PREGUNTA_INICIAL');

  const pregSheet = publicSs.getSheetByName('PREGUNTA_INICIAL');
  assert.ok(pregSheet, 'PREGUNTA_INICIAL sheet must be created inside CONTROL DE PRODUCTOS');
  const rows = pregSheet.getRange(1, 1, pregSheet.getLastRow(), 9).getValues();
  assert.ok(rows.length >= 3, 'PREGUNTA_INICIAL must contain banner, headers, and registered row');
  const savedRow = rows[rows.length - 1];
  assert.equal(savedRow[2], 'redes_sociales');
  assert.equal(savedRow[3], 'Redes sociales (Instagram, Facebook, TikTok, Pinterest)');
  assert.equal(savedRow[6], 'kevin.reyna@grupoanipa.com');
  assert.equal(savedRow[8], 'iPhone iOS 18');
});

test('CreataCrearCatalogoModule V2: verifies all 7 upgraded catalog points, 3 CREATA logo PDF intro pages + Page 4 start, select/deselect all photos, and catalogo-cliente.html shareable link', () => {
  const catSrc = readRepo('crear-catalogo-app.js');
  const clientHtml = readRepo('catalogo-cliente.html');
  assert.match(clientHtml, /Raleway/, 'catalogo-cliente.html must use uniform Raleway font');
  assert.match(clientHtml, /--cc-fs:\s*11px;/, 'catalogo-cliente.html must enforce uniform 11px body/button scale');
  assert.match(clientHtml, /Productos iguales/, 'catalogo-cliente.html must support requesting similar products');

  function makeInteractiveMiniDom() {
    const clickables = [];
    function mkEl(tag) {
      const el = {
        tagName: String(tag || 'div').toUpperCase(),
        id: '',
        className: '',
        style: { cssText: '' },
        textContent: '',
        _innerHTML: '',
        checked: true,
        value: '',
        attributes: {},
        listeners: {},
        children: [],
        parentNode: null,
        setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'id') this.id = String(v); },
        getAttribute(k) { return this.attributes[k] !== undefined ? this.attributes[k] : null; },
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
        removeChild(child) { this.children = this.children.filter(c => c !== child); },
        addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
        querySelector() { return null; },
        querySelectorAll(sel) {
          if (sel === '[data-ccat-action]') return clickables;
          return [];
        }
      };
      Object.defineProperty(el, 'innerHTML', {
        get() { return this._innerHTML; },
        set(v) {
          this._innerHTML = String(v || '');
          clickables.length = 0;
          const tagRe = /<([a-z0-9]+)\b([^>]*data-ccat-action="[^"]+"[^>]*)>/gi;
          let m;
          while ((m = tagRe.exec(this._innerHTML)) !== null) {
            const btn = mkEl(m[1]);
            const attrRe = /\b(data-[a-z0-9-]+)="([^"]*)"/gi;
            let am;
            while ((am = attrRe.exec(m[2])) !== null) {
              btn.setAttribute(am[1], am[2]);
            }
            clickables.push(btn);
          }
        }
      });
      return el;
    }
    return { mkEl, clickables };
  }

  const dom = makeInteractiveMiniDom();
  const headEl = dom.mkEl('head');
  const bodyEl = dom.mkEl('body');
  const rootEl = dom.mkEl('div');
  const storage = new Map();

  const fakeLogoB64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const sandbox = {
    window: null,
    CREATA_LOGO_B64: fakeLogoB64,
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', protocol: 'https:' },
    document: {
      head: headEl,
      body: bodyEl,
      getElementById(id) {
        return headEl.children.find(c => c.id === id) || bodyEl.children.find(c => c.id === id) || null;
      },
      createElement: dom.mkEl
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    URL,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    scrollTo: () => {},
    setTimeout,
    clearTimeout
  };
  sandbox.window = sandbox;
  vm.runInNewContext(catSrc, sandbox);

  const mod = sandbox.window.CreataCrearCatalogoModule;
  assert.ok(mod && typeof mod.mount === 'function', 'CreataCrearCatalogoModule must register on window');

  const sampleItems = [
    {
      sku: 'ARIA-DER-01',
      name: 'SALA MODULAR ARIA SALA DER MARFIL',
      mainCategory: 'SALAS',
      subCategory: 'SALAS MODULARES',
      categoryLabel: 'SALAS MODULARES',
      model: 'ARIA',
      measures: '285 x 210 x 82 CM',
      fabric: 'LINO MARFIL',
      rawFabric: 'LINO MARFIL',
      fabricColor: 'MARFIL',
      rawFabricColor: 'MARFIL',
      wood: 'PAROTA',
      rawWood: 'PAROTA',
      priceNum: 42724.03,
      bodegaQty: 4,
      pisoQty: 2,
      lpptQty: 0,
      qty: 6,
      image: 'https://lh3.googleusercontent.com/d/fake_aria'
    },
    {
      sku: 'MILANO-RED-02',
      name: 'MESA REDONDA CRISTAL 4 PATAS SET DE 2',
      mainCategory: 'COMEDORES',
      subCategory: 'MESAS',
      categoryLabel: 'COMEDORES',
      model: 'MILANO',
      measures: '150 x 150 x 76 CM',
      fabric: 'TERCIOPELO ARENA',
      rawFabric: 'TERCIOPELO ARENA',
      fabricColor: 'ARENA',
      rawFabricColor: 'ARENA',
      wood: 'NOGAL',
      rawWood: 'NOGAL',
      priceNum: 28450,
      bodegaQty: 10,
      pisoQty: 2,
      lpptQty: 0,
      qty: 12,
      image: 'https://lh3.googleusercontent.com/d/fake_milano'
    }
  ];

  storage.set('creata_crear_catalogo_prefs_v2', JSON.stringify({
    templateId: 'recuadro',
    deliveryMode: 'pdf',
    includeIntroLogoPages: true,
    docName: 'Catálogo Residencial Cancún',
    qtyMode: 'cap3'
  }));

  let closed = false;
  mod.mount(rootEl, {
    getCatalogBuilderItems: () => sampleItems,
    onClose: () => { closed = true; },
    onBackStatePush: () => {}
  });

  // 1) Duplicate logo removed from topbar & Inicio button present
  const topbarMatch = rootEl.innerHTML.match(/<header class="ccat-topbar[\s\S]*?<\/header>/);
  assert.ok(topbarMatch, 'Topbar must render');
  assert.ok(!/CREATA MUEBLES|<img[^>]*logo/i.test(topbarMatch[0]), 'Topbar must NOT repeat the CREATA logo');
  assert.match(topbarMatch[0], /Inicio/, 'Topbar must include Inicio button');

  // 2) Unified filters bar (single search + dropdowns + collapsible Características drawer)
  assert.match(rootEl.innerHTML, /Filtros unificados y selección de productos/);
  assert.match(rootEl.innerHTML, /id="ccatMainCatSelect"/);
  assert.match(rootEl.innerHTML, /id="ccatSubCatSelect"/);
  assert.match(rootEl.innerHTML, /id="ccatFabricSelect"/);
  assert.match(rootEl.innerHTML, /id="ccatWoodSelect"/);
  assert.doesNotMatch(rootEl.innerHTML, /id="ccatStockLocSelect"/, 'Todas las bodegas filter must be removed from Crear catálogo');
  assert.match(rootEl.innerHTML, /id="ccatMinStockSelect"/);
  assert.match(rootEl.innerHTML, /EXTERIOR Y DECORACIÓN/);
  assert.match(rootEl.innerHTML, /TAPETES &amp; ALFOMBRAS/);

  // Expand Características drawer -> mined traits appear
  const drawerBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'toggle-filters-drawer');
  assert.ok(drawerBtn, 'Características toggle button must exist');
  drawerBtn.listeners.click[0]();
  assert.match(rootEl.innerHTML, /Redonda \/ Circular/);
  assert.match(rootEl.innerHTML, /Cristal \/ Vidrio/);
  assert.match(rootEl.innerHTML, /4 Patas/);
  assert.match(rootEl.innerHTML, /Set de 2/);
  assert.match(rootEl.innerHTML, /Sala Der \/ Derecha/);
  assert.match(rootEl.innerHTML, /Marfil \/ Ivory/);

  // 3) Partidas (like Cotización) + optional client section
  assert.match(rootEl.innerHTML, /Partidas del catálogo/);
  assert.match(rootEl.innerHTML, /opcional — no obligatorio/);
  const incBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'partida-inc');
  assert.ok(incBtn, 'Partida quantity + button must exist');
  incBtn.listeners.click[0]();

  // 4) "3. Configuración del catálogo" + 4 templates with visual reference images
  assert.match(rootEl.innerHTML, /3\. Configuración del catálogo/);
  assert.doesNotMatch(rootEl.innerHTML, /id="ccatDocNameInput"/, 'Inline document name input must be moved to + -> Configuración');
  assert.match(rootEl.innerHTML, /1\. Recuadro \(3 columnas\)/);
  assert.match(rootEl.innerHTML, /2\. Lista Ejecutiva \(Dossier\)/);
  assert.match(rootEl.innerHTML, /3\. Lookbook Editorial/);
  assert.match(rootEl.innerHTML, /4\. Tabla Comparativa/);
  assert.match(rootEl.innerHTML, /ccat-tpl-ref-stage/, 'Each template must display a visual reference preview');

  // 5) Select all / Deselect all partidas work
  const excludeAllBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'exclude-all');
  assert.ok(excludeAllBtn, 'Deselect all button must exist');
  excludeAllBtn.listeners.click[0]();
  assert.equal(mod.getStateSnapshot().includedCount, 0, 'exclude-all must clear all partidas');

  const includeAllBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'include-all');
  assert.ok(includeAllBtn, 'Select all button must exist');
  includeAllBtn.listeners.click[0]();
  assert.equal(mod.getStateSnapshot().includedCount, 2, 'include-all must re-select all matching partidas');

  // 6) Generate Catalog (PDF mode -> ONLY PDF options: Descargar PDF, Enviar PDF, Ir al inicio; NO Copiar link)
  const genBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'go-step2');
  assert.ok(genBtn, 'Bottom Generar Catálogo button must exist');
  genBtn.listeners.click[0]();
  assert.equal(mod.getStateSnapshot().resultModalOpen, true, 'Generar must open result modal');
  assert.ok(rootEl.innerHTML.includes('Descargar PDF'), 'PDF result modal must include Descargar PDF');
  assert.ok(rootEl.innerHTML.includes('Enviar PDF'), 'PDF result modal must include Enviar PDF');
  assert.ok(rootEl.innerHTML.includes('Regresar al inicio'), 'Result modal must include Regresar al inicio button');
  assert.ok(!rootEl.innerHTML.includes('Copiar URL'), 'PDF result modal must NOT show Copiar URL');

  // Strictly non-interactive PDF: logo + product info + quantity only (no buttons/links/interactive elements)
  const pdfDoc = mod.buildPrintablePdfHtml();
  assert.equal((pdfDoc.match(/class="pdf-intro-sheet"/g) || []).length, 3, 'Printable PDF must output 3 intro logo sheets before Hoja 4');
  assert.ok(pdfDoc.includes(fakeLogoB64), 'Printable PDF intro sheets must embed official CREATA logo');
  assert.match(pdfDoc, /Hoja 4 · 2 partidas · Cantidad total: 3/);
  assert.match(pdfDoc, /Cantidad: 2/, 'PDF must display partida quantity');
  assert.ok(!/<button|Comprar|Productos iguales|Catálogo Interactivo|MILANO-RED-02 ·/.test(pdfDoc), 'PDF must be strictly non-interactive');

  // Close result modal and click Generate AGAIN -> must trigger security duplicate warning!
  dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'close-result').listeners.click[0]();
  assert.equal(mod.getStateSnapshot().resultModalOpen, false);
  dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'go-step2').listeners.click[0]();
  assert.equal(mod.getStateSnapshot().duplicateConfirmOpen, true, 'Regenerating same catalog must open security warning modal');
  assert.match(rootEl.innerHTML, /Aviso de seguridad/);
  dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'close-dup-confirm').listeners.click[0]();
  assert.equal(mod.getStateSnapshot().duplicateConfirmOpen, false);

  // Check all 4 templates render through the printable document AND live 3-product previews reflect real product names
  for (const [tplId, expectedMarker] of [
    ['lista', 'ccat-dossier-row'],
    ['editorial', 'ccat-editorial-row'],
    ['tabla', 'ccat-comp-table'],
    ['recuadro', 'ccat-item-card']
  ]) {
    const swBtn = dom.clickables.find(
      b => b.getAttribute('data-ccat-action') === 'set-template' && b.getAttribute('data-tpl') === tplId
    );
    assert.ok(swBtn, `Template selector must include ${tplId}`);
    swBtn.listeners.click[0]();
    assert.equal(mod.getStateSnapshot().templateId, tplId);
    assert.ok(mod.buildPrintablePdfHtml().includes(expectedMarker), `Template ${tplId} must render ${expectedMarker}`);
  }

  // 7) Verify short clean named shareable URL (?n=<ConfiguredName>&id=CAT-YYYYMMDD-NNNN — NO long base64 #c=...!)
  const shareUrl = mod.buildShareUrl();
  assert.match(shareUrl, /catalogo-cliente\.html\?n=[^&]+&id=CAT-\d{8}-\d{4}$/, 'Share URL must be short and clean with ?n=...&id=CAT-...');
  assert.ok(!shareUrl.includes('#c=') && shareUrl.length < 180, 'Share URL must not expose long base64 payload');

  // 8) Clicking go-home must clear docName / editing state for a fresh next catalog
  const homeBtn = dom.clickables.find(b => b.getAttribute('data-ccat-action') === 'go-home');
  assert.ok(homeBtn, 'Topbar must include go-home button');
  homeBtn.listeners.click[0]();
  assert.equal(mod.getStateSnapshot().docName, '', 'go-home must clear docName for a fresh catalog');

  const backRoot = mod.handleBackAction();
  assert.equal(backRoot.handled, true);
  assert.equal(closed, true);
  mod.unmount();
  assert.equal(mod.isMounted(), false);
});

test('Desktop App & PWA (?embed=1): Pregunta Inicial opens on startup inside app-creata.html iframe and Historial Usuarios auto-renews expired tokens from creata_app4_saved_creds_v1', async () => {
  const invJs = readRepo('inventario-app.js');
  const histJs = readRepo('historial-app.js');
  const appJs = readRepo('app-creata.js');

  // 1) Static contract checks for Desktop App (?embed=1) startup & token auto-renewal
  assert.ok(!invJs.includes("sp.get('embed') === '1') return false"), 'Startup question must NOT be blocked by ?embed=1 used by app-creata.html Desktop App');
  assert.ok(invJs.includes("creata_app4_saved_creds_v1"), 'inventario-app.js must recover accessKey fallback from creata_app4_saved_creds_v1');
  assert.ok(histJs.includes("creata_app4_saved_creds_v1"), 'historial-app.js must recover accessKey fallback from creata_app4_saved_creds_v1');
  assert.ok(appJs.includes('refreshRestoredSessionSilently'), 'app-creata.js must silently refresh restored session tokens on startup');

  // 2) Runtime test on CreataHistorialModule: expired token -> auto-mints fresh token via creata_app4_saved_creds_v1 -> loads Usuarios without "Sesión no válida."
  const byId = new Map();
  function mkHistEl(tag, id = '') {
    const classes = new Set();
    const listeners = {};
    let html = '';
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id,
      value: '',
      disabled: false,
      style: {},
      textContent: '',
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c)
      },
      setAttribute(k, v) { if (k === 'id') { this.id = v; byId.set(v, this); } },
      getAttribute() { return null; },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener() {},
      appendChild() {},
      removeChild() {},
      querySelector(sel) { return (sel && sel.startsWith('#')) ? (byId.get(sel.slice(1)) || null) : null; },
      querySelectorAll() { return []; },
      get innerHTML() { return html; },
      set innerHTML(v) {
        html = String(v || '');
        const re = /\bid="([^"]+)"/g;
        let m;
        while ((m = re.exec(html)) !== null) {
          if (!byId.has(m[1])) byId.set(m[1], mkHistEl('div', m[1]));
        }
      }
    };
    if (id) byId.set(id, el);
    return el;
  }

  const storage = new Map();
  const encodedPw = Buffer.from(encodeURIComponent('KevinDesktop2026!').replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))), 'binary').toString('base64');
  storage.set('creata_app4_saved_creds_v1', JSON.stringify({
    e: 'kevin.reyna@grupoanipa.com',
    p: encodedPw,
    savedAt: Date.now()
  }));

  let loginCalled = 0;
  let listCalls = 0;
  const histWin = {
    document: {
      visibilityState: 'visible',
      head: mkHistEl('head'),
      body: mkHistEl('body'),
      getElementById: (id) => byId.get(id) || null,
      createElement: (t) => mkHistEl(t),
      addEventListener: () => {},
      removeEventListener: () => {}
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html?embed=1' },
    navigator: { onLine: true, userAgent: 'Electron CREATA Muebles' },
    addEventListener: () => {},
    removeEventListener: () => {},
    fetch: async (_url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.action === 'hist_admin_users_list') {
        listCalls++;
        if (body.authToken === 'EXPIRED_TOKEN_OLD') {
          return { ok: true, json: async () => ({ ok: false, authRequired: true, error: 'Sesión no válida.' }) };
        }
        if (body.authToken === 'FRESH_MINTED_TOKEN_777') {
          return {
            ok: true,
            json: async () => ({
              ok: true,
              users: [{
                rowNum: 3,
                area: 'ADMINISTRACIÓN GENERAL',
                nombre: 'Irvin Kevin Reyna',
                puesto: 'ADMINISTRADOR GENERAL',
                correo: 'kevin.reyna@grupoanipa.com',
                descuento: '100%',
                perms: { crearCatalogo: true, preguntaInicial: true },
                stores: { PTC: true }
              }]
            })
          };
        }
      }
      if (body.action === 'inv_login' && body.accessKey === 'KevinDesktop2026!') {
        loginCalled++;
        return { ok: true, json: async () => ({ ok: true, authToken: 'FRESH_MINTED_TOKEN_777', user: { correo: 'kevin.reyna@grupoanipa.com', authToken: 'FRESH_MINTED_TOKEN_777' } }) };
      }
      return { ok: true, json: async () => ({ ok: true, users: [] }), text: async () => '' };
    },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    escape,
    unescape,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: (fn, ms) => (Number(ms) > 2000 ? 0 : setTimeout(fn, ms)),
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {}
  };
  histWin.window = histWin;
  vm.runInNewContext(histJs, histWin);

  const rootHist = mkHistEl('div', 'histRootTest');
  histWin.CreataHistorialModule.mount(rootHist, {
    session: {
      correo: 'kevin.reyna@grupoanipa.com',
      nombre: 'Kevin Reyna',
      puesto: 'ADMINISTRADOR GENERAL',
      isAdmin: true,
      sheetTab: 'CUENTAS ADMINISTRATIVAS',
      authToken: 'EXPIRED_TOKEN_OLD'
    }
  });
  histWin.CreataHistorialModule.selectTab('users');
  await new Promise(r => setTimeout(r, 40));

  assert.equal(loginCalled, 1, 'Historial must automatically call inv_login using saved Desktop App credentials when token is expired');
  assert.ok(listCalls >= 2, 'Historial must retry hist_admin_users_list with the newly minted token');
  const usersHtml = byId.get('hist_adminUsersContainer').innerHTML;
  assert.ok(!usersHtml.includes('Sesión no válida'), 'Usuarios tab must NOT get stuck on Sesión no válida');
  assert.match(usersHtml, /Irvin Kevin Reyna/, 'Usuarios table must render loaded users after auto-renewal');
  assert.match(usersHtml, /Pregunta Inicial/, 'Usuarios table must display the new Pregunta Inicial column');
  histWin.CreataHistorialModule.unmount();
});


test('Crear catálogo: solo productos con foto, buscadores vacíos y tipografía 11px unificada', () => {
  const app = readRepo('crear-catalogo-app.js');
  const cli = readRepo('catalogo-cliente.html');
  const src = readRepo('src/inventario/07-auth-presence-fab-and-modules.js');
  assert.match(src, /if \(!imgUrl \|\| \/\^data:image/, 'getCatalogBuilderItems debe omitir items sin foto');
  assert.doesNotMatch(app, /\|\| PLACEHOLDER_SVG;\s*\n\s*const sw/, 'normalizeBuilderItems no debe usar placeholder');
  for (const id of ['ccatFreeSearchInput','ccatDescSearchInput']) {
    assert.match(app, new RegExp('id="' + id + '"[^>]*placeholder=""'), id + ' sin texto interno');
  }
  assert.doesNotMatch(app, /font-size:\s*16px;\s*\n\s*\}\s*\n\s*\}\s*\n\s*@media print/);
  assert.doesNotMatch(cli, /input \{ font-size: 16px; \}/);
});

test('Catálogo cliente: encabezado limpio solo logo + "Solicitud", sin leyenda ni Ir a inicio, sin "Catálogo de productos" ni filtro, y 4 plantillas adaptadas a Android/iOS', () => {
  const cli = readRepo('catalogo-cliente.html');
  const app = readRepo('crear-catalogo-app.js');
  assert.match(cli, /<title>CREATA Muebles<\/title>/);
  assert.ok(!/Aumento|CCApp\.zoom\(|Mi pedido|CCApp\.copyOrder\(\)/.test(cli.replace(/copyOrder: function[\s\S]*?\n        \},/, '')), 'client viewer must not expose zoom, Mi pedido or Copiar');
  assert.match(cli, /id="ccTopOrderBtn"[^>]*>\s*Solicitud\s*<\/button>/, 'Header button must be renamed to Solicitud');
  assert.doesNotMatch(cli, /Ir a inicio|ccHeaderTitle|ccHeaderSub|Catálogo Interactivo/, 'Header must not include legends or Ir a inicio button');
  assert.doesNotMatch(cli, /id="ccSearchInp"|CCApp\.setCat\(|Preparado para:/, 'Client catalog must not show top Catálogo de productos banner or client filters');
  assert.match(cli, /\.cc-header-logo \{\s*height: 56px;/);
  assert.match(cli, /\.cc-editorial-row\.is-even \{ grid-template-columns: 39% 61%; \}/, 'Editorial template must keep alternating 2-col layout on mobile like PC');
  assert.match(cli, /\.cc-editorial-row\.is-odd \{ grid-template-columns: 61% 39%; \}/, 'Editorial odd rows must keep alternating layout on mobile like PC');
  assert.match(cli, /\.cc-dossier-row \{ grid-template-columns: 78px minmax\(0, 1fr\) 78px;/, 'Lista/Dossier template must keep 3-col horizontal layout on mobile');
  assert.match(cli, /env\(safe-area-inset-top/, 'Client catalog must support iOS/Android safe areas');
  assert.match(cli, /inv_catalog_action[\s\S]*subAction: 'reply'/);
  assert.ok(!/zoomPhotos/.test(app), 'zoomPhotos must remain removed');
  assert.match(app, /sku:\s*false[\s\S]*categoria:\s*false/, 'sku and categoria must default to false (opt-in)');
  assert.doesNotMatch(cli, /Orden de productos/, 'client viewer must never expose advisor sort selector');
  for (const f of ['AppsScript_Creata_Drive_Sheets.gs', 'AppsScript_Parche_Fotos_V2.gs']) {
    assert.match(readRepo(f), /action === 'inv_catalog_action'/, f + ' must route inv_catalog_action');
  }
  assert.match(readRepo('AppsScript_Creata_Drive_Sheets.gs'), /CATALOGOS_CREADOS/);
  assert.match(readRepo('inventario.html'), /id="settingsCatDocPrefixInput"/);
  assert.match(readRepo('inventario.html'), /id="settingsCatalogLinkNameSection"/);
  assert.match(readRepo('inventario.html'), /id="settingsCatLinkNameInput"/);
  assert.match(app, /copyCatalogHyperlinkSafe/, 'crear-catalogo-app.js must copy hyperlink with assigned display name');
  assert.match(app, /creata_inv_link_catalog_name_v1/, 'crear-catalogo-app.js must read assigned link name from Configuración');
  assert.match(app, /\.ccat-editorial-row\.is-even \{ grid-template-columns: 39% 61%; \}/, 'Paso 2 editorial preview must match client mobile layout');
  assert.match(app, /async function buildRealCatalogPdfBlob\(/, 'crear-catalogo-app.js must generate real binary .pdf files via jsPDF');
  assert.match(app, /function downloadRealCatalogPdf\(/, 'crear-catalogo-app.js must trigger synchronous direct .pdf download');
  assert.match(app, /function preparePdfForResultModal\(/, 'crear-catalogo-app.js must pre-build PDF Blob when Result Modal opens for 0ms mobile gesture download/share');
  assert.match(app, /function dispatchReadyPdfSync\(/, 'crear-catalogo-app.js must dispatch native share/download synchronously inside tap gesture');
  assert.match(app, /async function shortenCatalogUrlForWhatsApp\(/, 'crear-catalogo-app.js must mask long GitHub Pages URLs for WhatsApp');
  assert.match(cli, /property="og:title" content="CREATA Muebles"/, 'catalogo-cliente.html must expose Open Graph title for WhatsApp preview');
  assert.match(cli, /property="og:image"/, 'catalogo-cliente.html must expose Open Graph image for WhatsApp preview');
  assert.match(cli, /@media print \{\s*\.cc-no-print,[^\n]*button \{ display: none !important; \}/, 'catalogo-cliente.html print CSS must hide all buttons');
});

test('Catálogo V3/V4 upgrades: Kevin live alerts, short named URL (?n=...&id=CAT-...), updateExisting Editar URL, fuzzy/provider search, 4x6 grid, 19 selectable fields, 3-product live template previews, Responder y enviar, and go-home reset', () => {
  const alertsSrc = readRepo('creata-live-alerts.js');
  const gsSrc = readRepo('AppsScript_Creata_Drive_Sheets.gs');
  const cliHtml = readRepo('catalogo-cliente.html');
  const histSrc = readRepo('historial-app.js');
  const appSrc = readRepo('crear-catalogo-app.js');

  // 1) Live alerts for Kevin on new catalog creation & catalog errors
  assert.match(alertsSrc, /function notifyCatalogCreated\(/, 'creata-live-alerts.js must define notifyCatalogCreated');
  assert.match(alertsSrc, /CATALOGO_CREADO/, 'creata-live-alerts.js must listen for CATALOGO_CREADO in HISTORIAL');
  assert.match(gsSrc, /CATALOGO_CREADO/, 'Apps Script must log CATALOGO_CREADO in HISTORIAL');
  assert.match(gsSrc, /CATALOGO_EDITADO/, 'Apps Script must log CATALOGO_EDITADO when editing URL in place');
  assert.match(gsSrc, /CATALOGO_ERROR_/, 'Apps Script must log FALLO DE CÓDIGO on catalog errors');

  // 2) Short URL backend storage + public doGet inv_catalog_get + named URL (?n=...&id=CAT-...)
  assert.match(gsSrc, /'PAYLOAD_JSON'/, 'CATALOGOS_CREADOS must include PAYLOAD_JSON column');
  assert.match(gsSrc, /action === 'inv_catalog_get'/, 'doGet must expose public inv_catalog_get');
  assert.match(cliHtml, /extractShortCatalogIdFromUrl/, 'catalogo-cliente.html must resolve short ?id=CAT-... URLs');
  assert.match(cliHtml, /inv_catalog_get/, 'catalogo-cliente.html must fetch payload by short ID');
  assert.match(appSrc, /\?n=' \+ encodeURIComponent/, 'Short URL must include configured document name slug (?n=...)');

  // 3) Historial Catálogos tab & Crear Catálogo modal expose all 4 requested buttons
  assert.match(histSrc, /catalog-create-quote/, 'historial-app.js must expose Hacer cotización action');
  assert.match(histSrc, /catalog-reply/, 'historial-app.js must expose Responder y enviar action');
  assert.match(histSrc, /catalog-edit-url/, 'historial-app.js must expose Editar URL action');
  assert.match(appSrc, /hist-reply-send/, 'crear-catalogo-app.js must expose Responder y enviar in history modal');
  assert.match(appSrc, /hist-edit-url/, 'crear-catalogo-app.js must expose Editar URL in history modal');

  // 4) PC 4x6 grid (24/page) + Mobile Web & Android 3x3 grid (9/page, 40% smaller cards + Ver más button), no piece count on card badge, all 19 fields selectable, fuzzy + provider search
  assert.match(appSrc, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/, 'Product card grid must be 4 columns on desktop');
  assert.match(appSrc, /_liveRenderLimit = 24/, 'Product card grid must default to 24 items per page (4x6) on desktop');
  assert.match(appSrc, /isMobileCatalogGridMode\(\)\s*\?\s*9\s*:\s*24/, 'Mobile Web & Android must render 9 items (3x3) per page');
  assert.match(appSrc, /\.ccat-photos-grid\.ccat-mobile-grid\s*\{\s*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, 'Mobile/Android grid must show 3 cards per row');
  assert.match(appSrc, /\.ccat-photos-grid\.ccat-mobile-grid \.ccat-photo-thumb\s*\{\s*height:\s*67px;/, 'Mobile/Android cards must be ~40% smaller (67px vs 112px thumb)');
  assert.match(appSrc, /data-ccat-action="show-more-live">Ver más/, 'Grid pagination button must say Ver más');
  assert.match(appSrc, /ccat-photo-check">\$\{isInc \? '✓' : '\+'\}/, 'Product card check badge must not show piece count');
  for (const key of ['precio', 'sku', 'categoria', 'subcategoria', 'modelo', 'rawType', 'variantLabel', 'medidas', 'tela', 'colorTela', 'madera', 'colorMadera', 'materials', 'muestra', 'cantidad', 'desgloseStock', 'stockSucursal', 'notaPartida', 'piePagina']) {
    assert.match(appSrc, new RegExp("\\{\\s*key:\\s*'" + key + "'"), 'FIELD_OPTIONS must include ' + key);
  }
  assert.match(appSrc, /function isWithinOneEdit\(/, 'Fuzzy search must support 1-edit typo tolerance');
  assert.match(appSrc, /BARSA/, 'Provider search must support provider relations');

  // 5) Backend roundtrip test: register catalog -> logs HISTORIAL -> public doGet returns payload -> updateExisting edits same ID in place
  const PUBLIC_INV_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const PRIVATE_AUTH_ID = '1CqZyNaHUU5YiOFrN-8hXuTvJqoD_IgSvULhiffSF_lQ';
  const env = createMockGasEnvironment({
    activeSpreadsheetId: PUBLIC_INV_ID,
    scriptProperties: { INV_AUTH_SECRET: 'test-cat-v3-secret-2026' }
  });
  const publicSs = env.makeSpreadsheet(PUBLIC_INV_ID, 'CONTROL DE PRODUCTOS', {
    HISTORIAL: [['FECHA', 'CLAS', 'MOD', 'EV', 'EST', 'USR', 'SUC', 'REF', 'DET', 'ANA']]
  });
  const header28 = [
    'NO', 'TIPO / ÁREA', 'Nombre', 'Puesto', 'Correo', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'Asesor ERP', 'Descuento',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP', 'VER_PROMPTS_IA', 'VER_PANEL_SUITE',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA',
    'NOTAS', 'COLOCIO', 'PLAYA', 'PTC', 'CASA CREATA', 'PROYECTOS', 'VER_CREAR_CATALOGO', 'VER_PREGUNTA_INICIAL'
  ];
  env.makeSpreadsheet(PRIVATE_AUTH_ID, 'CREATA_AUTH_PRIVADO_NO_COMPARTIR', {
    'CUENTAS ADMINISTRATIVAS': [
      ['USUARIOS'], header28,
      ['1', 'ADMINISTRACIÓN GENERAL', 'Irvin Kevin Reyna', 'ADMINISTRADOR GENERAL', 'kevin.reyna@grupoanipa.com', '', 'Kevin2026!', '', '100%',
        'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI']
    ],
    INVITADOS: [['INVITADOS'], ['NO', 'INVITADOS', 'Nombre', 'Puesto', 'Correo', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'LUGARES', 'ACTIVOS', 'DISP']]
  });
  env.loadScript('AppsScript_Creata_Drive_Sheets.gs');
  env.context.readErpAdvisorsFromPlantilla_ = () => ({ advisors: [], stores: ['CEDIS'] });
  env.context.ensureLiveErpSyncTrigger_ = () => {};

  const post = (payload) => JSON.parse(env.context.doPost({ postData: { contents: JSON.stringify(payload) } }).getContent());
  const login = post({ action: 'inv_login', email: 'kevin.reyna@grupoanipa.com', accessKey: 'Kevin2026!', deviceId: 'd1' });
  assert.equal(login.ok, true);
  const token = login.authToken || login.user.authToken;

  const samplePayload = { v: 3, dn: 'Catálogo Playa', cid: 'CAT-20261205-9876', s: ['ARIA-DER-01'], d: [['ARIA-DER-01', 'SALA ARIA']] };
  const reg = post({
    action: 'inv_catalog_action',
    subAction: 'register',
    authToken: token,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    erpStore: 'CEDIS',
    catalogId: 'CAT-20261205-9876',
    tipo: 'URL',
    docName: 'Catálogo Playa',
    clientTitle: 'Cliente Prueba',
    count: 1,
    url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html?n=Catalogo-Playa&id=CAT-20261205-9876',
    payloadJson: JSON.stringify(samplePayload)
  });
  assert.equal(reg.ok, true);
  assert.equal(reg.catalogId, 'CAT-20261205-9876');

  // Public doGet retrieves payload cleanly by short ID
  const got = JSON.parse(env.context.doGet({ parameter: { action: 'inv_catalog_get', id: 'CAT-20261205-9876' } }).getContent());
  assert.equal(got.ok, true);
  assert.equal(got.payload.dn, 'Catálogo Playa');
  assert.deepEqual(got.payload.s, ['ARIA-DER-01']);

  // Edit existing URL in place (updateExisting: true) preserves same CAT-... row and updates payload
  const updatedPayload = { v: 3, dn: 'Catálogo Playa Actualizado', cid: 'CAT-20261205-9876', s: ['ARIA-DER-01', 'MILANO-02'], d: [['ARIA-DER-01', 'SALA ARIA'], ['MILANO-02', 'MESA MILANO']] };
  const upd = post({
    action: 'inv_catalog_action',
    subAction: 'register',
    updateExisting: true,
    authToken: token,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    erpStore: 'CEDIS',
    catalogId: 'CAT-20261205-9876',
    tipo: 'URL',
    docName: 'Catálogo Playa Actualizado',
    clientTitle: 'Cliente Prueba',
    count: 2,
    url: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html?n=Catalogo-Playa&id=CAT-20261205-9876',
    payloadJson: JSON.stringify(updatedPayload)
  });
  assert.equal(upd.ok, true);
  assert.equal(upd.updated, true);
  const gotAuth = post({
    action: 'inv_catalog_action',
    subAction: 'get',
    authToken: token,
    advisorEmail: 'kevin.reyna@grupoanipa.com',
    catalogId: 'CAT-20261205-9876'
  });
  assert.equal(gotAuth.ok, true);
  assert.equal(JSON.parse(gotAuth.payloadJson).dn, 'Catálogo Playa Actualizado');
  const got2 = JSON.parse(env.context.doGet({ parameter: { action: 'inv_catalog_get', id: 'CAT-20261205-9876' } }).getContent());
  assert.equal(got2.ok, true);
  assert.equal(got2.payload.dn, 'Catálogo Playa Actualizado');
  assert.deepEqual(got2.payload.s, ['ARIA-DER-01', 'MILANO-02']);

  // Verify HISTORIAL logged both CATALOGO_CREADO and CATALOGO_EDITADO
  const histSh = publicSs.getSheetByName('HISTORIAL');
  const histVals = histSh.getRange(1, 1, histSh.getLastRow(), 10).getValues();
  assert.ok(histVals.some(r => String(r[3]) === 'CATALOGO_CREADO' && String(r[7]) === 'CAT-20261205-9876'), 'HISTORIAL must record CATALOGO_CREADO');
  assert.ok(histVals.some(r => String(r[3]) === 'CATALOGO_EDITADO' && String(r[7]) === 'CAT-20261205-9876'), 'HISTORIAL must record CATALOGO_EDITADO');
});
