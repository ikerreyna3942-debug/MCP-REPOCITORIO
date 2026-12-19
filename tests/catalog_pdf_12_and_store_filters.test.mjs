import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function makeElement(id) {
  const clSet = new Set();
  const attrs = new Map();
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    children: [],
    scrollLeft: 0,
    scrollWidth: 0,
    clientWidth: 0,
    classList: {
      add(c) { clSet.add(c); },
      remove(c) { clSet.delete(c); },
      toggle(c, f) {
        if (f === undefined) {
          if (clSet.has(c)) clSet.delete(c); else clSet.add(c);
        } else if (f) clSet.add(c); else clSet.delete(c);
      },
      contains(c) { return clSet.has(c); }
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : ''; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild() {},
    remove() {}
  };
}

function createInventarioStoreHarness({ testMode = true } = {}) {
  const src = fs.readFileSync('inventario-app.js', 'utf8');
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeElement(id));
      return elements.get(id);
    },
    createElement(tag) { return makeElement(tag); },
    createDocumentFragment() { return { appendChild() {} }; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    body: makeElement('body'),
    documentElement: makeElement('html')
  };
  const lsStore = new Map();
  const ssStore = new Map();
  const makeStorage = (m) => ({
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { m.set(k, String(v)); },
    removeItem(k) { m.delete(k); }
  });
  const sb = {
    window: null,
    document,
    localStorage: makeStorage(lsStore),
    sessionStorage: makeStorage(ssStore),
    location: { href: 'https://example.com/inventario.html', search: '', pathname: '/inventario.html', hash: '' },
    navigator: { userAgent: 'node-test' },
    history: { pushState() {}, replaceState() {}, state: null },
    console,
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    requestAnimationFrame: () => 0,
    URL,
    URLSearchParams,
    innerWidth: 1280,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    fetch: () => Promise.reject(new Error('offline'))
  };
  if (testMode) sb.__CREATA_TEST_MODE__ = true;
  sb.window = sb;
  sb.self = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(src, sb);
  assert.ok(sb.__CREATA_INV_AUDIT__, 'inventario-app.js must expose __CREATA_INV_AUDIT__');
  return { api: sb.__CREATA_INV_AUDIT__, win: sb, document, ssStore };
}

test('Alta de Fotos Round 6 polish: 90% upload framing (0.05 pad), background-safe yieldUiFrameFotos, bmp.close() in finally, full gallery signature', async () => {
  const gallerySrc = fs.readFileSync('src/fotos/03-sku-list-stage-and-gallery-ui.js', 'utf8');
  const uploadSrc = fs.readFileSync('src/fotos/04-upload-framing-local-folder-and-assign.js', 'utf8');
  const bundleSrc = fs.readFileSync('fotos-productos-app.js', 'utf8');

  // 1) Upload framing uses 0.05 padding (90% fill matching BUENA-ESPERO)
  assert.match(uploadSrc, /const padX = Math\.round\(outSize \* 0\.05\);/, 'Studio upload framing must use 0.05 padX (90% fill)');
  assert.match(uploadSrc, /const padY = Math\.round\(outSize \* 0\.05\);/, 'Studio upload framing must use 0.05 padY (90% fill)');
  assert.match(bundleSrc, /const padX = Math\.round\(outSize \* 0\.05\);/, 'fotos-productos-app.js bundle must include 0.05 padding');

  // 2) bmp.close() is inside a finally block so bitmap memory never leaks
  assert.match(uploadSrc, /finally\s*\{\s*if\s*\(bmp\s*&&\s*typeof bmp\.close === 'function'\)\s*\{\s*try\s*\{\s*bmp\.close\(\);/, 'bmp.close() must run in finally');

  // 3) computeInboxGallerySignature includes shortcutId, url, subfolder, _sizeText, thumbDataUrl
  for (const field of ['shortcutId', 'url', 'subfolder', '_sizeText', 'thumbDataUrl']) {
    assert.match(gallerySrc, new RegExp(`function computeInboxGallerySignature[\\s\\S]{0,900}${field}`), `computeInboxGallerySignature must include ${field}`);
  }

  // 4) Runtime verification: yieldUiFrameFotos resolves in <120ms even when requestAnimationFrame NEVER fires
  const yieldStart = uploadSrc.indexOf('function yieldUiFrameFotos()');
  assert.ok(yieldStart > 0, 'yieldUiFrameFotos must exist');
  const nextFnIdx = uploadSrc.indexOf('async function ', yieldStart + 10);
  const yieldSrc = uploadSrc.slice(yieldStart, nextFnIdx > yieldStart ? nextFnIdx : yieldStart + 900).trim();
  const sb = {
    setTimeout,
    clearTimeout,
    Promise,
    requestAnimationFrame: () => 999 // never calls callback (simulates background tab / locked phone)
  };
  vm.createContext(sb);
  const fn = vm.runInContext(`${yieldSrc}; yieldUiFrameFotos;`, sb);
  const t0 = Date.now();
  await fn();
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 120, `yieldUiFrameFotos must resolve quickly via timeout fallback even if rAF stalls (took ${elapsed}ms)`);
});

test('Config 1 (Catálogo PDF formal 5 filas en todas las plantillas + 3 cols en multicolumna + sin color en fichas): jsPDF pagination (recuadro/vitrina 15->1p, 16->2p; lista/editorial 5->1p, 6->2p), formal monochrome white cards, HTML fallback & preview', async () => {
  const ccSrc = fs.readFileSync('crear-catalogo-app.js', 'utf8');
  const uiSrc = fs.readFileSync('src/crear-catalogo/03-styles-and-ui-renderers.js', 'utf8');
  const pdfSrc = fs.readFileSync('src/crear-catalogo/04-pdf-generator-and-sharing.js', 'utf8');
  const clientHtml = fs.readFileSync('catalogo-cliente.html', 'utf8');

  // Verify preview uses dynamic cols x rows (defaults 3x5=15 multi-col, 1x5=5 single-col), and 3 columns default on desktop vitrina in catalogo-cliente.html
  assert.match(uiSrc, /function collectCompactRecuadroSpecPairs\(/);
  assert.match(uiSrc, /const needed = Math\.max\(1, cols \* rows\);/);
  assert.match(pdfSrc, /function fitPdfSingleLine\(/);
  assert.match(clientHtml, /\.cc-vitrina-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);

  // Build lightweight runtime sandbox with fake jsPDF that records every addPage, roundedRect, fillColor, textColor, addImage, text
  const rootEl = makeElement('inAppCrearCatalogoRoot');
  const document = {
    getElementById(id) { return id === 'inAppCrearCatalogoRoot' ? rootEl : makeElement(id); },
    createElement() { return makeElement('div'); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    head: { appendChild() {} },
    body: { appendChild() {}, removeChild() {} }
  };

  function makeFakeJsPdf() {
    const log = { pages: 1, roundedRects: [], images: [], texts: [], fillColors: [], textColors: [], maxY: 0 };
    function FakeJsPDF() {
      this._pages = 1;
      this.internal = {
        pageSize: {
          getWidth: () => 215.9,
          getHeight: () => 279.4
        }
      };
    }
    FakeJsPDF.prototype.setFillColor = function (r, g, b) { log.fillColors.push([r, g, b]); };
    FakeJsPDF.prototype.setDrawColor = function () {};
    FakeJsPDF.prototype.setTextColor = function (r, g, b) { log.textColors.push([r, g, b]); };
    FakeJsPDF.prototype.setLineWidth = function () {};
    FakeJsPDF.prototype.setFont = function () {};
    FakeJsPDF.prototype.setFontSize = function () {};
    FakeJsPDF.prototype.rect = function () {};
    FakeJsPDF.prototype.line = function () {};
    FakeJsPDF.prototype.roundedRect = function (x, y, w, h) {
      log.roundedRects.push({ page: this._pages, x, y, w, h });
      if (y + h > log.maxY) log.maxY = y + h;
    };
    FakeJsPDF.prototype.addImage = function (_data, _fmt, x, y, w, h) {
      log.images.push({ page: this._pages, x, y, w, h });
    };
    FakeJsPDF.prototype.text = function (txt, x, y) {
      log.texts.push({ page: this._pages, txt: Array.isArray(txt) ? txt.join(' ') : String(txt), x, y });
    };
    FakeJsPDF.prototype.getTextWidth = function (s) { return String(s || '').length * 1.3; };
    FakeJsPDF.prototype.splitTextToSize = function (s) { return [String(s || '')]; };
    FakeJsPDF.prototype.addPage = function () { this._pages++; log.pages = this._pages; };
    FakeJsPDF.prototype.getNumberOfPages = function () { return this._pages; };
    FakeJsPDF.prototype.output = function () { return { size: 4096, type: 'application/pdf' }; };
    return { FakeJsPDF, log };
  }

  function makeProducts(n) {
    const arr = [];
    for (let i = 1; i <= n; i++) {
      arr.push({
        s: `SKU-${String(i).padStart(3, '0')}`,
        n: `SILLÓN MODELO ${i}`,
        tp: 'SILLÓN',
        mo: `M${i}`,
        c: 'SALAS',
        m: '90x85x78 CM',
        tl: 'LINO',
        ct: 'BEIGE',
        md: 'PAROTA',
        cm: 'NATURAL',
        pr: '$12,500',
        st: [0, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0]
      });
    }
    return arr;
  }

  const fakeLogoB64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  async function runPdfCountTest(count, templateId = 'recuadro') {
    const { FakeJsPDF, log } = makeFakeJsPdf();
    const storageMap = new Map();
    const sb = {
      window: null,
      document,
      console,
      setTimeout,
      clearTimeout,
      Promise,
      URL: { createObjectURL: () => 'blob:fake', revokeObjectURL() {} },
      localStorage: {
        getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
        setItem(k, v) { storageMap.set(k, String(v)); },
        removeItem(k) { storageMap.delete(k); }
      },
      CREATA_LOGO_B64: fakeLogoB64,
      jspdf: { jsPDF: FakeJsPDF },
      addEventListener() {},
      removeEventListener() {}
    };
    sb.window = sb;
    sb.self = sb;
    sb.globalThis = sb;
    vm.createContext(sb);
    vm.runInContext(ccSrc, sb);

    const mod = sb.CreataCrearCatalogoModule;
    assert.ok(mod, 'CreataCrearCatalogoModule must initialize');
    const items = makeProducts(count);
    mod.mount(rootEl, {
      getAllItems: () => items,
      getSession: () => ({ nombre: 'Asesor Prueba', correo: 'a@creata.mx', erpStore: 'CREATA LIVING PLAYA' })
    });

    const payload = {
      tp: templateId,
      dm: 'pdf',
      f: ['precio', 'medidas', 'acabados', 'categoria', 'sku', 'cantidad'],
      d: items.map((it) => [
        it.s, it.n, 'SALAS', 'SILLONES', it.mo, it.m, it.tl, it.ct, it.md, it.cm, 12500, 5
      ])
    };

    const res = await mod.openSavedCatalogPdf(payload, { title: 'Catálogo Prueba' }, { mode: 'view' });
    return { res, log, mod };
  }

  function assertFormalMonochrome(log, label) {
    assert.ok(log.fillColors.length > 0, `${label}: must draw card backgrounds`);
    for (const [r, g, b] of log.fillColors) {
      assert.deepEqual([r, g, b], [255, 255, 255], `${label}: PDF cards must have pure white fill (no color), got rgb(${r},${g},${b})`);
    }
    for (const [r, g, b] of log.textColors) {
      assert.ok(r === g && g === b, `${label}: PDF text must be formal neutral monochrome (no gold/color), got rgb(${r},${g},${b})`);
    }
  }

  // 1. Recuadro: 3 cols x 5 rows = 15 per page
  const r15 = await runPdfCountTest(15, 'recuadro');
  assert.equal(r15.log.pages, 1, '15 items in recuadro must fit on exactly 1 Letter page');
  assert.equal(r15.log.roundedRects.length, 15, 'Must draw 15 cards');
  assert.ok(r15.log.maxY <= 271.4, `Bottom of row 5 (${r15.log.maxY}mm) must fit inside Letter page (271.4mm)`);
  assertFormalMonochrome(r15.log, 'recuadro');
  const allText15 = r15.log.texts.map(t => t.txt).join('\n');
  assert.match(allText15, /Medidas:\s*90x85x78 CM/, 'Compact recuadro must show Medidas');
  assert.match(allText15, /Acabados:\s*LINO/, 'Compact recuadro must show Acabados');
  assert.match(allText15, /C[oó]digo:\s*SKU-001/, 'Compact recuadro must show Código');
  assert.doesNotMatch(allText15, /Categor[ií]a:/, 'Compact recuadro must omit Categoría to keep 15 cards clean');

  const r16 = await runPdfCountTest(16, 'recuadro');
  assert.equal(r16.log.pages, 2, '16 items in recuadro must produce 2 Letter pages');
  assert.equal(r16.log.roundedRects.filter(r => r.page === 1).length, 15, 'Page 1 must hold 15 cards');
  assert.equal(r16.log.roundedRects.filter(r => r.page === 2).length, 1, 'Page 2 must hold 1 card');

  // 2. Galería Vitrina: 3 cols x 5 rows = 15 per page (same unified size as Recuadro)
  const v15 = await runPdfCountTest(15, 'vitrina');
  assert.equal(v15.log.pages, 1, '15 items in vitrina must fit on exactly 1 Letter page');
  assert.equal(v15.log.roundedRects.length, 15, 'Vitrina must draw 15 cards (3x5)');
  assert.equal(v15.log.roundedRects[0].h, 46, 'Vitrina cards must have unified 46mm height');
  assertFormalMonochrome(v15.log, 'vitrina');

  // 3. Lista Ejecutiva: 1 col x 5 rows = 5 per page
  const l5 = await runPdfCountTest(5, 'lista');
  assert.equal(l5.log.pages, 1, '5 items in lista must fit on exactly 1 Letter page');
  assert.equal(l5.log.roundedRects.length, 5, 'Lista must draw 5 rows on page 1');
  assert.equal(l5.log.roundedRects[0].h, 46, 'Lista rows must have unified 46mm height');
  assertFormalMonochrome(l5.log, 'lista');
  const l6 = await runPdfCountTest(6, 'lista');
  assert.equal(l6.log.pages, 2, '6 items in lista must produce 2 Letter pages (5 + 1)');

  // 4. Lookbook Editorial: 1 col x 5 rows = 5 per page
  const e5 = await runPdfCountTest(5, 'editorial');
  assert.equal(e5.log.pages, 1, '5 items in editorial must fit on exactly 1 Letter page');
  assert.equal(e5.log.roundedRects.length, 5, 'Editorial must draw 5 rows on page 1');
  assert.equal(e5.log.roundedRects[0].h, 46, 'Editorial rows must have unified 46mm height');
  assertFormalMonochrome(e5.log, 'editorial');
  const e6 = await runPdfCountTest(6, 'editorial');
  assert.equal(e6.log.pages, 2, '6 items in editorial must produce 2 Letter pages (5 + 1)');

  // Printable HTML fallback checks (formal white, 5 rows, 3 cols on multi-col, zero cream/gold/dark-box colors)
  const htmlFallback = r16.mod.buildPrintablePdfHtml();
  assert.match(htmlFallback, /class="pdf-cat-head"/, 'Printable PDF HTML must preserve pdf-cat-head class');
  assert.match(htmlFallback, /height:14mm;max-width:44mm/, 'Printable PDF HTML must render compact 14mm x 44mm logo');
  assert.match(htmlFallback, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, 'Printable PDF HTML must use 3-column grid');
  assert.match(htmlFallback, /height:\s*46mm/, 'Printable PDF HTML must use unified 46mm card height for 5 rows');
  assert.match(htmlFallback, /\.ccat-pdf-price-15\s*\{[^}]*-webkit-line-clamp:\s*2/, 'Discounted price in HTML print fallback must wrap up to 2 lines without single-line truncation');
  assert.doesNotMatch(htmlFallback, /#FAF7F3|#FAF8F4|#A38251|#252C32/i, 'Formal printable PDF HTML must not contain colored card fills or gold/navy accents');
});

test('Config 2 & 3 (Filtro rojo claro Mi tienda+CEDIS, Engrane por tienda, Buscador por tienda con anti-colisión)', () => {
  const invHtml = fs.readFileSync('inventario.html', 'utf8');
  const invCss = fs.readFileSync('inventario-ui.css', 'utf8');

  // Static markup & CSS checks: Gear store dropdown kept, #invMyStoreChip removed from main category bar
  assert.match(invHtml, /id="invAdvFilterStore"/, 'inventario.html must include #invAdvFilterStore inside #catalogFilterModal');
  assert.doesNotMatch(invCss, /\.inv-cat-pill\.inv-store-pill/, 'Removed main-bar store pill CSS must be cleaned up');

  // Security check: production load (without __CREATA_TEST_MODE__) must NOT expose mutable test helpers
  const prodHarness = createInventarioStoreHarness({ testMode: false });
  assert.equal(prodHarness.api.setActiveAdvisorSessionForAudit, undefined, 'Production must NOT expose setActiveAdvisorSessionForAudit');
  assert.equal(prodHarness.api.loadItemsForAudit, undefined, 'Production must NOT expose loadItemsForAudit');

  const { api, win, document, ssStore } = createInventarioStoreHarness({ testMode: true });

  // WAREHOUSES indices:
  // 0=LPPT, 1=CEDIS(BD), 2=CEDIS(PISO), 3=CASA CREATA(BD), 4=CASA CREATA(PISO),
  // 5=PUERTO CANCUN(BD), 6=PUERTO CANCUN(PISO), 7=COLOSIO(BD), 8=COLOSIO(PISO), 9=PLAYA(BD), 10=PLAYA(PISO)
  const catalog = [
    {
      s: 'SKU-LPPT-ONLY',
      tp: 'SOFA',
      mo: 'ORION',
      n: 'SOFA ORION GRIS',
      c: 'SALAS',
      pr: '$25,000',
      st: [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] // ONLY LPPT -> MUST be excluded by store filters!
    },
    {
      s: 'SKU-PLAYA-AND-COL',
      tp: 'SOFA',
      mo: 'MILAN',
      n: 'SOFA MILAN BEIGE',
      c: 'SALAS',
      pr: '$31,000',
      st: [4, 0, 0, 0, 0, 0, 0, 10, 0, 1, 0] // LPPT=4, COLOSIO=10, PLAYA=1
    },
    {
      s: 'SKU-CEDIS-ONLY',
      tp: 'MESA DE COMEDOR',
      mo: 'NORDICA',
      n: 'MESA DE COMEDOR NORDICA',
      c: 'COMEDORES',
      pr: '$18,000',
      st: [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0] // CEDIS=3
    },
    {
      s: 'SKU-PTC-ONLY',
      tp: 'SILLA',
      mo: 'VERONA',
      n: 'SILLA VERONA',
      c: 'COMEDORES',
      pr: '$4,200',
      st: [0, 0, 0, 0, 0, 2, 1, 0, 0, 0, 0] // PTC=3
    },
    {
      s: 'SKU-CC-LAMP',
      tp: 'LAMPARA DE PISO',
      mo: 'LUZ',
      n: 'LAMPARA DE PISO CASA LUZ',
      c: 'ESPEJOS Y ACCESORIOS',
      pr: '$3,500',
      st: [0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0] // CASA CREATA=2
    },
    {
      s: 'SKU-PLAYA-MODEL',
      tp: 'SILLA',
      mo: 'PLAYA',
      n: 'SILLA PLAYA TECA',
      c: 'EXTERIOR',
      pr: '$5,800',
      st: [0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0] // Name contains "PLAYA", stock ONLY in COLOSIO=4!
    }
  ];

  // Hydrate catalog end-to-end via indexItemsAndGroups + rebuildCollidingStoreAliases + applyFilter
  api.loadItemsForAudit(catalog);

  // Verify dynamic warehouse resolution excludes LPPT and groups BODEGA+PISO
  const whLocs = Array.from(api.getWarehouseLocationsList());
  assert.deepEqual(whLocs.map(l => l.key), ['CEDIS', 'CASA CREATA', 'PUERTO CANCUN', 'COLOSIO', 'PLAYA']);
  assert.deepEqual(Array.from(whLocs.find(l => l.key === 'PLAYA').indices), [9, 10]);
  assert.deepEqual(Array.from(whLocs.find(l => l.key === 'CEDIS').indices), [1, 2]);

  // Verify erpStore -> location mapping + roles (and #invMyStoreChip NEVER renders in main category bar)
  // 1) Real Admin (not in Vista Asesor) -> MINE option HIDDEN
  api.setActiveAdvisorSessionForAudit({ correo: 'admin@creata.mx', isAdmin: true, erpStore: 'CREATA PUERTO CANCUN' });
  assert.equal(api.resolveAdvisorStoreChipInfo(), null, 'Real Admin must NOT have advisor MINE store scope');
  assert.doesNotMatch(document.getElementById('invCategoryBar').innerHTML, /id="invMyStoreChip"/, 'Real Admin must not render #invMyStoreChip');

  // 2) Guest -> MINE option HIDDEN
  api.setActiveAdvisorSessionForAudit({ correo: 'inv@creata.mx', isGuest: true, erpStore: 'SOLO LECTURA' });
  assert.equal(api.resolveAdvisorStoreChipInfo(), null, 'Guest must NOT have advisor MINE store scope');

  // 3) Admin in Vista Asesor -> MINE info resolved for Gear dropdown, but NOT rendered in main category bar
  ssStore.set('creata_inv_kevin_role_preview_v1', 'ASESOR');
  ssStore.set('creata_inv_kevin_preview_store_v1', 'CREATA LIVING PLAYA');
  api.setActiveAdvisorSessionForAudit({
    correo: 'kevin.reyna@grupoanipa.com',
    isAdmin: true,
    erpStore: 'CREATA PUERTO CANCUN',
    adminPermissions: { cambiarRol: true }
  });
  const previewChip = api.resolveAdvisorStoreChipInfo();
  assert.ok(previewChip, 'Admin in Vista Asesor must resolve preview store for Gear dropdown');
  assert.equal(previewChip.shortLabel, 'PLAYA + CEDIS');
  assert.deepEqual(Array.from(previewChip.indices), [1, 2, 9, 10]);
  assert.doesNotMatch(document.getElementById('invCategoryBar').innerHTML, /id="invMyStoreChip"/, 'Main category bar must NOT render #invMyStoreChip');
  ssStore.delete('creata_inv_kevin_role_preview_v1');
  ssStore.delete('creata_inv_kevin_preview_store_v1');

  // 4) PROYECTOS ANIPA INTERIOR -> CEDIS only!
  api.setActiveAdvisorSessionForAudit({ correo: 'proy@creata.mx', isAdmin: false, erpStore: 'PROYECTOS ANIPA INTERIOR' });
  const proyChip = api.resolveAdvisorStoreChipInfo();
  assert.ok(proyChip, 'PROYECTOS ANIPA INTERIOR must resolve CEDIS scope for Gear dropdown');
  assert.equal(proyChip.shortLabel, 'CEDIS');
  assert.deepEqual(Array.from(proyChip.indices), [1, 2]);
  assert.doesNotMatch(document.getElementById('invCategoryBar').innerHTML, /id="invMyStoreChip"/, 'Main category bar must NOT render #invMyStoreChip');

  // 5) OUTLET COLOSIO -> COLOSIO + CEDIS
  api.setActiveAdvisorSessionForAudit({ correo: 'out@creata.mx', isAdmin: false, erpStore: 'OUTLET COLOSIO' });
  const outChip = api.resolveAdvisorStoreChipInfo();
  assert.equal(outChip.shortLabel, 'COLOSIO + CEDIS');
  assert.deepEqual(Array.from(outChip.indices), [1, 2, 7, 8]);

  // 6) PLAYA advisor -> starts OFF on boot, shows all 6 groups, NO #invMyStoreChip in main bar
  api.setActiveAdvisorSessionForAudit({ correo: 'playa@creata.mx', isAdmin: false, erpStore: 'CREATA LIVING PLAYA' });
  assert.equal(api.getCatalogFilterState().storeScope, 'ALL', 'Store scope must start OFF (ALL) on boot');
  assert.equal(api.getFilteredGroupsSnapshot().length, 6, 'All 6 items visible when store filter is OFF');
  assert.match(document.getElementById('invCategoryBar').innerHTML, /TODOS \(6\)/);
  assert.doesNotMatch(document.getElementById('invCategoryBar').innerHTML, /id="invMyStoreChip"/, 'Main category bar must NOT render #invMyStoreChip for advisors');

  // Activate MINE via Gear filter (setCatalogAdvStore('MINE')) -> ONLY PLAYA + CEDIS (2 items), LPPT-only EXCLUDED!
  win.setCatalogAdvStore('MINE');
  assert.equal(api.getCatalogFilterState().storeScope, 'MINE');
  const mineGroups = Array.from(api.getFilteredGroupsSnapshot());
  const mineSkus = mineGroups.map(g => g.items[0].s).sort();
  assert.deepEqual(mineSkus, ['SKU-CEDIS-ONLY', 'SKU-PLAYA-AND-COL'], 'PLAYA + CEDIS must exclude LPPT-only and other-store items');
  assert.equal(mineGroups.find(g => g.items[0].s === 'SKU-PLAYA-AND-COL').totalStock, 1, 'Scoped group totalStock must be 1 (Playa only), not 11');
  assert.match(document.getElementById('invCategoryBar').innerHTML, /TODOS \(2\)/, 'Category bar counts must reflect active store scope');
  assert.match(document.getElementById('invActiveAdvFiltersBar').innerHTML, /Tienda: Playa \+ CEDIS/, 'Removable store chip must appear in #invActiveAdvFiltersBar');

  // Scoped card warehouses (getAvailableWarehousesForItems) while MINE is active
  const scopedCardWh = Array.from(api.getAvailableWarehousesForItems([catalog[1]]));
  assert.equal(scopedCardWh.length, 1, 'Scoped card must only show warehouses inside PLAYA + CEDIS');
  assert.equal(scopedCardWh[0].warehouse, 'PLAYA (BODEGA)');
  assert.equal(scopedCardWh[0].qty, 1);

  // Branch switch while MINE is active (PLAYA -> COLOSIO) dynamically re-filters to COLOSIO + CEDIS (3 items)
  api.setActiveAdvisorSessionForAudit({ correo: 'playa@creata.mx', isAdmin: false, erpStore: 'CREATA LIVING COLOSIO' });
  const colMineSkus = Array.from(api.getFilteredGroupsSnapshot()).map(g => g.items[0].s).sort();
  assert.deepEqual(colMineSkus, ['SKU-CEDIS-ONLY', 'SKU-PLAYA-AND-COL', 'SKU-PLAYA-MODEL'], 'Branch switch must dynamically re-filter MINE to COLOSIO + CEDIS');

  // Clear store filter -> back to all 6 items and unscoped card warehouses
  win.clearCatalogStoreFilter();
  assert.equal(api.getCatalogFilterState().storeScope, 'ALL');
  assert.equal(api.getFilteredGroupsSnapshot().length, 6);
  const unscopedCardWh = Array.from(api.getAvailableWarehousesForItems([catalog[1]]));
  assert.equal(unscopedCardWh.length, 3, 'Unscoped card must show Colosio, Playa, and LPPT');

  // Gear modal dropdown (#invAdvFilterStore): open modal, verify options, select WH:PUERTO CANCUN
  win.openCatalogFilterModal();
  const storeSelHtml = document.getElementById('invAdvFilterStore').innerHTML;
  assert.match(storeSelHtml, /Todas las tiendas/);
  assert.match(storeSelHtml, /value="MINE"/);
  assert.match(storeSelHtml, /value="WH:CEDIS"[^>]*>CEDIS \(1\)/);
  assert.match(storeSelHtml, /value="WH:PUERTO CANCUN"[^>]*>Puerto Cancún \(1\)/);
  win.setCatalogAdvStore('WH:PUERTO CANCUN');
  assert.deepEqual(Array.from(api.getFilteredGroupsSnapshot()).map(g => g.items[0].s), ['SKU-PTC-ONLY']);
  assert.match(document.getElementById('invActiveAdvFiltersBar').innerHTML, /Tienda: Puerto Cancún/);
  win.clearCatalogStoreFilter();
  assert.equal(api.getFilteredGroupsSnapshot().length, 6);

  // Search bar store alias parser + AUTO ANTI-COLLISION!
  // 1) Generic words NEVER trigger store filter:
  assert.equal(api.extractStoreFilterFromSearchQuery('lampara de piso').hadMatch, false, '"piso" alone must never trigger store filter');
  assert.equal(api.extractStoreFilterFromSearchQuery('mesa casa').hadMatch, false, '"casa" alone must never trigger store filter');
  assert.equal(api.extractStoreFilterFromSearchQuery('silla bodega').hadMatch, false, '"bodega" alone must never trigger store filter');

  // 2) Non-colliding aliases work bare ("sofa cedis", "silla ptc", "mesa casa creata"):
  const qCedis = api.extractStoreFilterFromSearchQuery('mesa cedis');
  assert.equal(qCedis.hadMatch, true);
  assert.equal(qCedis.storeKey, 'CEDIS');
  assert.equal(qCedis.remainingQuery, 'mesa');

  const qPtc = api.extractStoreFilterFromSearchQuery('silla ptc');
  assert.equal(qPtc.hadMatch, true);
  assert.equal(qPtc.storeKey, 'PUERTO CANCUN');
  assert.equal(qPtc.remainingQuery, 'silla');

  const qCC = api.extractStoreFilterFromSearchQuery('lampara casa creata');
  assert.equal(qCC.hadMatch, true);
  assert.equal(qCC.storeKey, 'CASA CREATA');
  assert.equal(qCC.remainingQuery, 'lampara');

  // 3) AUTO ANTI-COLLISION: catalog contains "SILLA PLAYA TECA" -> bare "silla playa" must NOT hijack as store!
  const qBarePlaya = api.extractStoreFilterFromSearchQuery('silla playa');
  assert.equal(qBarePlaya.hadMatch, false, 'Bare "playa" collides with product "SILLA PLAYA TECA" and must NOT hijack search');

  // Explicit prefixed forms STILL trigger PLAYA store filter even with collision:
  const qEnPlaya = api.extractStoreFilterFromSearchQuery('sofa en playa');
  assert.equal(qEnPlaya.hadMatch, true);
  assert.equal(qEnPlaya.storeKey, 'PLAYA');
  assert.equal(qEnPlaya.remainingQuery, 'sofa');
  assert.equal(qEnPlaya.viaPrefix, true);

  const qAtPlaya = api.extractStoreFilterFromSearchQuery('@playa sofa');
  assert.equal(qAtPlaya.hadMatch, true);
  assert.equal(qAtPlaya.storeKey, 'PLAYA');
  assert.equal(qAtPlaya.remainingQuery, 'sofa');

  const qTiendaPlaya = api.extractStoreFilterFromSearchQuery('tienda:playa sofa');
  assert.equal(qTiendaPlaya.hadMatch, true);
  assert.equal(qTiendaPlaya.storeKey, 'PLAYA');
  assert.equal(qTiendaPlaya.remainingQuery, 'sofa');

  // End-to-end search bar -> chip -> clearCatalogStoreFilter strips store token and preserves product text!
  const searchInp = document.getElementById('invSearchInput');
  searchInp.value = 'mesa cedis';
  win.setInvCategory('ALL'); // triggers applyFilter(inp.value)
  assert.deepEqual(Array.from(api.getFilteredGroupsSnapshot()).map(g => g.items[0].s), ['SKU-CEDIS-ONLY']);
  assert.match(document.getElementById('invActiveAdvFiltersBar').innerHTML, /Tienda: CEDIS/);
  win.clearCatalogStoreFilter();
  assert.equal(searchInp.value, 'mesa', 'Clearing store chip must strip "cedis" from #invSearchInput and keep "mesa"');
});
