import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const FOTOS_HTML_SRC = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos.html'), 'utf8');
const FOTOS_APP_SRC = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');

function createMockElement(id, tag = 'div') {
  const classes = new Set();
  const attrs = new Map();
  if (id) attrs.set('id', id);
  return {
    id,
    tagName: tag.toUpperCase(),
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    scrollTop: 0,
    style: {},
    dataset: {},
    onclick: null,
    classList: {
      add(...c) { c.forEach((x) => classes.add(x)); },
      remove(...c) { c.forEach((x) => classes.delete(x)); },
      toggle(x, force) {
        if (force === undefined) {
          if (classes.has(x)) { classes.delete(x); return false; }
          classes.add(x); return true;
        }
        if (force) classes.add(x); else classes.delete(x);
        return !!force;
      },
      contains(x) { return classes.has(x); },
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    addEventListener() {},
    removeEventListener() {},
    focus() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
}

function createFotosVisualHarness() {
  const elements = new Map();
  // Hydrate all IDs present in fotos-productos.html
  for (const m of FOTOS_HTML_SRC.matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi)) {
    const tag = m[1];
    const id = m[2];
    const el = createMockElement(id, tag);
    if (/\bclass="[^"]*\bhidden\b/.test(m[0])) el.classList.add('hidden');
    elements.set(id, el);
  }

  const storageMap = new Map();
  const localStorage = {
    getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
    setItem(k, v) { storageMap.set(k, String(v)); },
    removeItem(k) { storageMap.delete(k); },
    clear() { storageMap.clear(); },
  };

  // Seed owner session so buildOwnerAuthPayload() works
  localStorage.setItem('creata_inv_advisor_session_v1', JSON.stringify({
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'Kevin Reyna',
    rol: 'ADMIN',
    authToken: 'tok_test_kevin',
  }));

  // Seed pre-cached products + visual overrides in fast cache
  const sampleProducts = [
    {
      sku: 'SALA-MOD-01',
      displayName: 'SALA MODULAR ROMA BRAZO IZQ LINO BEIGE',
      colBName: 'SALA MODULAR ROMA BRAZO IZQ LINO BEIGE',
      categoria: 'SALAS',
      tipo: 'SALA MODULAR',
      modelo: 'ROMA',
      proveedor: 'ARMONY',
      tl: 'LINO BEIGE',
      ct: 'BEIGE',
      md: '',
      cm: '',
      searchSkuNorm: 'sala-mod-01',
      searchNameNorm: 'sala modular roma brazo izq lino beige',
    },
    {
      sku: 'SALA-MOD-01B',
      displayName: 'SALA MODULAR ROMA BRAZO DER TERCIOPELO AZUL',
      colBName: 'SALA MODULAR ROMA BRAZO DER TERCIOPELO AZUL',
      categoria: 'SALAS',
      tipo: 'SALA MODULAR',
      modelo: 'ROMA',
      proveedor: 'ARMONY',
      tl: 'TERCIOPELO AZUL',
      ct: 'AZUL',
      md: '',
      cm: '',
      searchSkuNorm: 'sala-mod-01b',
      searchNameNorm: 'sala modular roma brazo der terciopelo azul',
    },
    {
      sku: 'SILLA-02',
      displayName: 'SILLA COMEDOR MILAN TERCIOPELO GRIS',
      colBName: 'SILLA COMEDOR MILAN TERCIOPELO GRIS',
      categoria: 'COMEDORES',
      tipo: 'SILLA',
      modelo: 'MILAN',
      proveedor: 'BARSA',
      tl: 'TERCIOPELO GRIS',
      ct: 'GRIS',
      md: 'PAROTA',
      cm: 'NATURAL',
      searchSkuNorm: 'silla-02',
      searchNameNorm: 'silla comedor milan terciopelo gris',
    },
    {
      sku: 'MESA-03',
      displayName: 'MESA COMEDOR TULUM PAROTA NATURAL',
      colBName: 'MESA COMEDOR TULUM PAROTA NATURAL',
      categoria: 'MESAS',
      tipo: 'MESA COMEDOR',
      modelo: 'TULUM',
      proveedor: 'REVICA',
      tl: '',
      ct: '',
      md: 'PAROTA',
      cm: 'PAROTA NATURAL',
      searchSkuNorm: 'mesa-03',
      searchNameNorm: 'mesa comedor tulum parota natural',
    },
  ];

  // Seed initial overrides (uploaded fabric photo + existing SKU info override on SILLA-02)
  localStorage.setItem('creata_inv_product_overrides_v1', JSON.stringify({
    'VFAB:LINO BEIGE': {
      sku: 'VFAB:LINO BEIGE',
      status: 'VISIBLE',
      name: 'LINO BEIGE',
      category: 'VISUAL_FABRIC',
      note: 'https://lh3.googleusercontent.com/d/1FabricLinoBeigeTestId=w600',
    },
    'VFAB:BOUCLE SIN FOTO': {
      sku: 'VFAB:BOUCLE SIN FOTO',
      status: 'VISIBLE',
      name: 'BOUCLE SIN FOTO',
      category: 'VISUAL_FABRIC',
      note: '',
    },
    'VWOD:PAROTA NATURAL': {
      sku: 'VWOD:PAROTA NATURAL',
      status: 'VISIBLE',
      name: 'PAROTA NATURAL || REVICA',
      category: 'VISUAL_WOOD',
      note: 'https://lh3.googleusercontent.com/d/1WoodParotaTestId=w600',
    },
    'VCOV:TYPE_SALA MODULAR__MO_ROMA': {
      sku: 'VCOV:TYPE_SALA MODULAR__MO_ROMA',
      status: 'VISIBLE',
      name: 'SALA MODULAR ROMA',
      category: 'VISUAL_COVER',
      note: 'https://lh3.googleusercontent.com/d/1CoverRomaTestId=w600',
    },
    'SILLA-02': {
      sku: 'SILLA-02',
      status: 'VISIBLE',
      name: '',
      category: 'COMEDORES',
      note: 'INFO_JSON:{"m":"55x60x85 cm"}',
    },
  }));

  const fetchCalls = [];
  const postedToParent = [];

  const doc = {
    readyState: 'loading', // prevent auto-running initFotosApp on eval; we drive state deterministically
    activeElement: null,
    body: createMockElement('body', 'body'),
    documentElement: createMockElement('html', 'html'),
    getElementById(id) { return elements.get(id) || null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) { return createMockElement('', tag); },
    addEventListener() {},
    removeEventListener() {},
  };

  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise,
    URL,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    localStorage,
    sessionStorage: localStorage,
    navigator: { onLine: true, userAgent: 'Mozilla/5.0 Chrome/126.0.0.0' },
    location: {
      protocol: 'https:',
      origin: 'https://ikerreyna3942-debug.github.io',
      pathname: '/MCP-REPOCITORIO/fotos-productos.html',
      search: '',
      hash: '',
      href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/fotos-productos.html',
    },
    document: doc,
    confirm: () => true,
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {},
    fetch: async (url, init) => {
      let body = null;
      try { body = init && init.body ? JSON.parse(init.body) : null; } catch {}
      fetchCalls.push({ url, body });
      if (body && body.action === 'inv_product_override_save') {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            ok: true,
            override: {
              sku: body.sku,
              status: body.op === 'DELETE' ? 'ELIMINADO' : 'VISIBLE',
              name: body.name || '',
              category: body.category || '',
              note: body.note || '',
              updatedAt: '2026-12-12T05:00:00Z',
            },
          }),
          json: async () => ({
            ok: true,
            override: {
              sku: body.sku,
              status: body.op === 'DELETE' ? 'ELIMINADO' : 'VISIBLE',
              name: body.name || '',
              category: body.category || '',
              note: body.note || '',
              updatedAt: '2026-12-12T05:00:00Z',
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true }),
        json: async () => ({ ok: true }),
      };
    },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.parent = {
    postMessage(msg) {
      postedToParent.push(structuredClone(msg));
    },
  };

  // Expose internal state setter for test hydration via small wrapper appended inside the IIFE
  const instrumentedSrc = FOTOS_APP_SRC.replace(
    'window.__CREATA_FOTOS_VISUAL_TEST__ = {',
    'window.__CREATA_FOTOS_VISUAL_TEST__ = { setProductsForTest: function (arr) { loadVisualOverridesFromLocalStorage(); state.products = arr; state.productBySku = new Map(arr.map(function (p) { return [String(p.sku || "").toUpperCase(), p]; })); }, '
  );

  const ctx = vm.createContext(sandbox);
  vm.runInContext(instrumentedSrc, ctx, { filename: 'fotos-productos-app.js' });

  // Hydrate catalog products and rebuild visual targets
  sandbox.__CREATA_FOTOS_VISUAL_TEST__.setProductsForTest(sampleProducts);
  sandbox.__CREATA_FOTOS_VISUAL_TEST__.rebuildVisualTargetsCatalog();

  return { win: sandbox, elements, fetchCalls, postedToParent };
}

test('Gestor de Fotos: permite buscar, asignar y quitar piezas en Portadas (COVER), Telas (FABRIC) y Maderas (WOOD) con persistencia y broadcast en vivo', async () => {
  const { win, elements, fetchCalls, postedToParent } = createFotosVisualHarness();
  const api = win.__CREATA_FOTOS_VISUAL_TEST__;
  const vs = api.getVisualState();

  const piecesSec = elements.get('visualCoverPiecesSection');
  const countBadge = elements.get('visualCoverPiecesCountBadge');
  const piecesList = elements.get('visualCoverPiecesList');
  const searchResults = elements.get('visualCoverPieceSearchResults');

  // 1) PORTADAS (COVER): visible, busca, asigna y quita pieza via VCOVP:
  win.setFotosWorkMode('COVER');
  const coverItem = vs.covers.find((c) => c.title === 'SALA MODULAR ROMA');
  assert.ok(coverItem, 'Expected SALA MODULAR ROMA cover in catalog');
  win.selectVisualTarget(coverItem.overrideKey);
  assert.equal(piecesSec.classList.contains('hidden'), false, 'Portadas debe mostrar #visualCoverPiecesSection');
  assert.ok(piecesList.innerHTML.includes('SALA-MOD-01'), 'Portada debe mostrar su pieza automática SALA-MOD-01');

  win.onVisualCoverPieceSearchInput('silla');
  assert.equal(searchResults.classList.contains('hidden'), false);
  assert.ok(searchResults.innerHTML.includes('SILLA-02'), 'Buscador en Portadas debe sugerir SILLA-02');
  await win.assignSkuToSelectedVisualCover('SILLA-02');
  assert.ok(piecesList.innerHTML.includes('SILLA-02'), 'SILLA-02 debe quedar asignada en Portada');
  assert.equal(countBadge.textContent, '3 pzas');
  const expectedCoverPiecesKey = 'VCOVP:' + coverItem.overrideKey.slice(5);
  assert.ok(
    fetchCalls.some((c) => c.body && c.body.action === 'inv_product_override_save' && c.body.sku === expectedCoverPiecesKey),
    'Portadas debe persistir cambios en VCOVP:...'
  );
  await win.removeSkuFromSelectedVisualCover('SILLA-02');
  assert.equal(countBadge.textContent, '2 pzas');

  // 2) TELAS (FABRIC): visible, detecta auto-match, busca, asigna preservando INFO_JSON, y maneja retiro explícito vs auto-match
  fetchCalls.length = 0;
  postedToParent.length = 0;
  win.setFotosWorkMode('FABRIC');
  const fabItem = vs.fabrics.find((f) => f.overrideKey === 'VFAB:LINO BEIGE');
  assert.ok(fabItem, 'Expected VFAB:LINO BEIGE fabric in catalog');
  win.selectVisualTarget(fabItem.overrideKey);

  assert.equal(piecesSec.classList.contains('hidden'), false, 'Telas debe mostrar #visualCoverPiecesSection');
  assert.ok(piecesList.innerHTML.includes('SALA-MOD-01'), 'Tela LINO BEIGE debe mostrar pieza auto-detectada SALA-MOD-01');
  assert.equal(countBadge.textContent, '1 pza');

  // Search excludes already-assigned SALA-MOD-01 and suggests SILLA-02
  win.onVisualCoverPieceSearchInput('silla');
  assert.equal(searchResults.classList.contains('hidden'), false);
  assert.ok(searchResults.innerHTML.includes('SILLA-02'), 'Buscador en Telas debe sugerir SILLA-02');
  assert.ok(!searchResults.innerHTML.includes('SALA-MOD-01'), 'Buscador en Telas no debe repetir piezas ya asignadas');

  // Assign SILLA-02 to VFAB:LINO BEIGE (must preserve existing INFO_JSON.m)
  await win.assignSkuToSelectedVisualCover('SILLA-02');
  assert.equal(countBadge.textContent, '2 pzas');
  assert.ok(piecesList.innerHTML.includes('SILLA-02'), 'SILLA-02 debe aparecer asignada en Telas');

  const fabSaveCall = fetchCalls.find((c) => c.body && c.body.action === 'inv_product_override_save' && c.body.sku === 'SILLA-02');
  assert.ok(fabSaveCall, 'Asignar pieza en Telas debe invocar inv_product_override_save para SILLA-02');
  assert.ok(fabSaveCall.body.note.startsWith('INFO_JSON:'));
  const savedFabInfo = JSON.parse(fabSaveCall.body.note.slice('INFO_JSON:'.length));
  assert.equal(savedFabInfo.fk, 'VFAB:LINO BEIGE');
  assert.equal(savedFabInfo.m, '55x60x85 cm', 'Debe preservar campos previos de INFO_JSON');

  assert.ok(
    postedToParent.some((m) => m.type === 'CREATA_PRODUCT_INFO_SAVED' && m.sku === 'SILLA-02'),
    'Asignar pieza en Telas debe notificar en vivo a Cotización (CREATA_PRODUCT_INFO_SAVED)'
  );

  // Remove explicitly assigned SILLA-02 -> clears fk back to auto (not __NONE__), preserving m
  fetchCalls.length = 0;
  await win.removeSkuFromSelectedVisualCover('SILLA-02');
  assert.equal(countBadge.textContent, '1 pza');
  assert.ok(!piecesList.innerHTML.includes('SILLA-02'));
  const fabRemExplicit = fetchCalls.find((c) => c.body && c.body.sku === 'SILLA-02');
  const remExplicitInfo = JSON.parse(fabRemExplicit.body.note.slice('INFO_JSON:'.length));
  assert.equal(remExplicitInfo.fk, undefined, 'Quitar pieza explícita no auto-emparejada debe limpiar fk');
  assert.equal(remExplicitInfo.m, '55x60x85 cm');

  // Remove auto-matched SALA-MOD-01 -> MUST save fk: '__NONE__' so it stays removed
  fetchCalls.length = 0;
  await win.removeSkuFromSelectedVisualCover('SALA-MOD-01');
  assert.equal(countBadge.textContent, '0 pzas');
  assert.ok(!piecesList.innerHTML.includes('SALA-MOD-01'), 'Pieza auto-emparejada quitada no debe reaparecer');
  const fabRemAuto = fetchCalls.find((c) => c.body && c.body.sku === 'SALA-MOD-01');
  const remAutoInfo = JSON.parse(fabRemAuto.body.note.slice('INFO_JSON:'.length));
  assert.equal(remAutoInfo.fk, '__NONE__', 'Quitar pieza auto-emparejada debe guardar fk="__NONE__"');

  // Assigning to a custom fabric WITHOUT a photo yet also works
  const noPhotoFab = vs.fabrics.find((f) => f.overrideKey === 'VFAB:BOUCLE SIN FOTO');
  assert.ok(noPhotoFab, 'Expected custom fabric without photo');
  win.selectVisualTarget(noPhotoFab.overrideKey);
  await win.assignSkuToSelectedVisualCover('SILLA-02');
  assert.equal(countBadge.textContent, '1 pza');
  assert.ok(piecesList.innerHTML.includes('SILLA-02'));

  // 3) MADERAS (WOOD): visible, auto-match, assign preserving fk, and remove auto-match with wk='__NONE__'
  fetchCalls.length = 0;
  postedToParent.length = 0;
  win.setFotosWorkMode('WOOD');
  const woodItem = vs.woods.find((w) => w.overrideKey === 'VWOD:PAROTA NATURAL');
  assert.ok(woodItem, 'Expected VWOD:PAROTA NATURAL wood in catalog');
  win.selectVisualTarget(woodItem.overrideKey);

  assert.equal(piecesSec.classList.contains('hidden'), false, 'Maderas debe mostrar #visualCoverPiecesSection');
  assert.ok(piecesList.innerHTML.includes('MESA-03'), 'Madera PAROTA NATURAL debe mostrar pieza auto-detectada MESA-03');

  // Assign SALA-MOD-01 explicitly to wood VWOD:PAROTA NATURAL (must preserve existing fk='__NONE__')
  await win.assignSkuToSelectedVisualCover('SALA-MOD-01');
  assert.ok(piecesList.innerHTML.includes('SALA-MOD-01'), 'SALA-MOD-01 debe aparecer asignada en Maderas');
  const woodSaveCall = fetchCalls.find((c) => c.body && c.body.sku === 'SALA-MOD-01');
  assert.ok(woodSaveCall, 'Asignar pieza en Maderas debe invocar inv_product_override_save');
  const savedWoodInfo = JSON.parse(woodSaveCall.body.note.slice('INFO_JSON:'.length));
  assert.equal(savedWoodInfo.wk, 'VWOD:PAROTA NATURAL');
  assert.equal(savedWoodInfo.fk, '__NONE__', 'Asignar madera debe conservar el campo fk existente');
  assert.ok(
    postedToParent.some((m) => m.type === 'CREATA_PRODUCT_INFO_SAVED' && m.sku === 'SALA-MOD-01'),
    'Asignar pieza en Maderas debe notificar en vivo a Cotización'
  );

  // Remove auto-matched MESA-03 from wood -> saves wk: '__NONE__'
  fetchCalls.length = 0;
  await win.removeSkuFromSelectedVisualCover('MESA-03');
  assert.ok(!piecesList.innerHTML.includes('MESA-03'), 'MESA-03 quitada de Madera no debe reaparecer');
  const woodRemAuto = fetchCalls.find((c) => c.body && c.body.sku === 'MESA-03');
  const woodRemInfo = JSON.parse(woodRemAuto.body.note.slice('INFO_JSON:'.length));
  assert.equal(woodRemInfo.wk, '__NONE__', 'Quitar madera auto-emparejada debe guardar wk="__NONE__"');

  // 4) Limpiar selección oculta #visualCoverPiecesSection y volver a SKU oculta #visualStageContentWrap
  win.clearSelectedVisualTarget();
  assert.equal(piecesSec.classList.contains('hidden'), true, 'Sin objetivo seleccionado debe ocultar #visualCoverPiecesSection');
  win.setFotosWorkMode('SKU');
  const visStage = elements.get('visualStageContentWrap');
  assert.equal(visStage.classList.contains('hidden'), true, 'Modo SKU debe ocultar #visualStageContentWrap');
});

test('Cotizador (inventario-app.js): tarjetas agrupadas con portada VCOV y 1 sola pieza en stock muestran foto de portada (sin romper vistas estrechadas o individuales)', () => {
  const invSrc = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
  assert.match(
    invSrc,
    /_isNarrowedSingle:\s*matchedItems\.length === 1/,
    'buildFilteredGroupView debe marcar _isNarrowedSingle cuando filtra un grupo multi-pieza a 1 pieza'
  );
  const singleBranchIdx = invSrc.indexOf('const skuKey = String(it.s || \'\').toUpperCase();');
  assert.ok(singleBranchIdx > 0, 'Debe existir la rama de tarjeta de 1 pieza');
  const singleBranchSlice = invSrc.slice(singleBranchIdx, singleBranchIdx + 700);
  assert.match(
    singleBranchSlice,
    /const visualCoverUrl = \(!grp\._isNarrowedSingle\) \? getGroupVisualCoverPhotoUrl\(grp\.key\) : '';/,
    'La rama de 1 pieza debe consultar getGroupVisualCoverPhotoUrl(grp.key) cuando !grp._isNarrowedSingle'
  );
  assert.match(
    singleBranchSlice,
    /buildThumbHtml\(visualCoverUrl \? \{ f: visualCoverUrl \} : it,/,
    'La tarjeta de 1 pieza debe renderizar visualCoverUrl cuando exista portada VCOV:'
  );
});

test('Portadas unen todas las variantes/colores de un modelo solo si tienen foto y cada botón visual muestra únicamente fotos únicas de su carpeta', () => {
  const { win } = createFotosVisualHarness();
  const api = win.__CREATA_FOTOS_VISUAL_TEST__;
  const vs = api.getVisualState();

  // Simular catálogo con varias MILÁN de distintos colores/tipos + MACETA MILAN + LAMPARA MILANO + portada ROMA sin foto
  api.setProductsForTest([
    { sku: 'ARMILESQANWH', displayName: 'MILAN ESQUINERO ANCORA WHITE', colBName: 'MILAN ESQUINERO ANCORA WHITE', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'MILAN', variante: 'ANCORA WHITE', tl: 'ANCORA WHITE', ct: 'BLANCO', md: '', cm: '' },
    { sku: 'ARMMILESQOHNT', displayName: 'MILAN ESQUINERO HIGH LIVING NATURAL', colBName: 'MILAN ESQUINERO HIGH LIVING NATURAL', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'MILAN', variante: 'HIGH LIVING NATURAL', tl: 'HIGH LIVING NATURAL', ct: 'NATURAL', md: '', cm: '' },
    { sku: 'ARMILOTTOANWH', displayName: 'MILAN OTTOMAN ANCORA WHITE', colBName: 'MILAN OTTOMAN ANCORA WHITE', categoria: 'SALAS & SOFÁS', tipo: 'OTTOMAN', modelo: 'MILAN', variante: 'ANCORA WHITE', tl: 'ANCORA WHITE', ct: 'BLANCO', md: '', cm: '' },
    { sku: 'ARMMILOTTHLW', displayName: 'MILAN OTTOMAN HIGH LIVING WHITE', colBName: 'MILAN OTTOMAN HIGH LIVING WHITE', categoria: 'SALAS & SOFÁS', tipo: 'OTTOMAN', modelo: 'MILAN', variante: 'HIGH LIVING WHITE', tl: 'HIGH LIVING WHITE', ct: 'BLANCO', md: '', cm: '' },
    { sku: 'ARMILBDERANWH', displayName: 'MILAN SILLON CON BRAZO DERECHO ANCORA WHITE', colBName: 'MILAN SILLON CON BRAZO DERECHO ANCORA WHITE', categoria: 'SALAS & SOFÁS', tipo: 'SILLON', modelo: 'MILAN', variante: 'ANCORA WHITE', tl: 'ANCORA WHITE', ct: 'BLANCO', md: '', cm: '' },
    { sku: 'GAFFH050L', displayName: 'MACETA MILAN GRANDE', colBName: 'MACETA MILAN GRANDE', categoria: 'ACCESORIOS DECORATIVOS', tipo: 'MACETA', modelo: 'MILAN', variante: 'GRANDE', tl: '', ct: '', md: '', cm: '' },
    { sku: 'FUSLPMILVIDHUM', displayName: 'LAMPARA DE PISO MILANO VIDRIO COLOR HUMO', colBName: 'LAMPARA DE PISO MILANO VIDRIO COLOR HUMO', categoria: 'ILUMINACIÓN', tipo: 'LAMPARA DE PISO', modelo: 'MILANO', variante: 'VIDRIO COLOR HUMO', tl: '', ct: '', md: '', cm: '' },
    { sku: 'SALA-SIN-FOTO-1', displayName: 'SALA MODULAR KRONOS GRIS', colBName: 'SALA MODULAR KRONOS GRIS', categoria: 'SALAS & SOFÁS', tipo: 'SALA MODULAR', modelo: 'KRONOS', variante: 'GRIS', tl: 'GRIS', ct: 'GRIS', md: '', cm: '' },
    { sku: 'SALA-SIN-FOTO-2', displayName: 'SALA MODULAR KRONOS BEIGE', colBName: 'SALA MODULAR KRONOS BEIGE', categoria: 'SALAS & SOFÁS', tipo: 'SALA MODULAR', modelo: 'KRONOS', variante: 'BEIGE', tl: 'BEIGE', ct: 'BEIGE', md: '', cm: '' },
  ]);

  // Cargar taxonomías reales de carpetas Drive (con duplicados intencionales por file_id)
  vs.mcpTaxonomyLoadedAt = {
    portadas: Date.now(),
    telas: Date.now(),
    maderas: Date.now(),
    tela_madera: Date.now(),
    materiales: Date.now(),
  };
  vs.mcpTaxonomyAssetsByCategory = {
    portadas: [
      { file_id: '1PortadaMilanFileId01', display_name: 'SALA MILAN.jpg', drive_view_url: 'https://drive.google.com/file/d/1PortadaMilanFileId01/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1PortadaMilanFileId01', display_name: 'SALA MILAN DUPLICADA.jpg', drive_view_url: 'https://drive.google.com/file/d/1PortadaMilanFileId01/view', folder_path: '1.2 PORTADAS' },
    ],
    maderas: [
      { file_id: '1WoodOnlyFileId0001', display_name: 'NOGAL AMERICANO.jpg', drive_view_url: 'https://drive.google.com/file/d/1WoodOnlyFileId0001/view', folder_path: '5. MADERAS' },
      { file_id: '1WoodOnlyFileId0001', display_name: 'NOGAL AMERICANO COPY.jpg', drive_view_url: 'https://drive.google.com/file/d/1WoodOnlyFileId0001/view', folder_path: '5. MADERAS' },
    ],
    telas: [
      { file_id: '1TelaOnlyFileId0001', display_name: 'BOUCLE CREMA.jpg', drive_view_url: 'https://drive.google.com/file/d/1TelaOnlyFileId0001/view', folder_path: '4. TELAS' },
    ],
    tela_madera: [],
    materiales: [],
  };

  api.rebuildVisualTargetsCatalog(true);

  // 1) PORTADAS: MILÁN unida en 1 sola entrada con los 5 SKUs de sala (sin MACETA ni MILANO) y KRONOS excluida por no tener foto
  const milanCovers = vs.covers.filter((c) => /MILAN/.test(String(c.title || '')));
  assert.equal(milanCovers.length, 1, 'Todas las variantes/colores de MILÁN deben unirse en 1 sola portada');
  assert.deepEqual(
    Array.from(milanCovers[0].autoSkus).sort(),
    ['ARMILBDERANWH', 'ARMILESQANWH', 'ARMILOTTOANWH', 'ARMMILESQOHNT', 'ARMMILOTTHLW']
  );
  assert.equal(vs.covers.some((c) => /KRONOS/.test(String(c.title || ''))), false, 'No deben aparecer portadas sin foto');

  // 2) MADERA: solo fotos únicas de 5. MADERAS (+ overrides con foto real no duplicados); sin defaults/textos sin foto
  const woodFids = vs.woods.map((w) => w.driveFileId || '');
  assert.ok(vs.woods.some((w) => w.label === 'NOGAL AMERICANO'), 'Debe incluir NOGAL AMERICANO de 5. MADERAS');
  assert.equal(woodFids.filter((id) => id === '1WoodOnlyFileId0001').length, 1, 'No debe duplicar fileId en MADERAS');
  assert.equal(vs.woods.some((w) => w.label === 'BOUCLE CREMA'), false, 'MADERAS no debe mezclar archivos de TELAS');
  assert.equal(vs.woods.some((w) => !w.drivePhotoUrl), false, 'MADERAS no debe incluir registros sin foto cuando la carpeta ya cargó');

  // 3) TELAS: solo fotos únicas de 4. TELAS (+ overrides con foto real); excluye BOUCLE SIN FOTO y archivos de MADERAS
  assert.ok(vs.fabrics.some((f) => f.label === 'BOUCLE CREMA'), 'Debe incluir BOUCLE CREMA de 4. TELAS');
  assert.equal(vs.fabrics.some((f) => f.overrideKey === 'VFAB:BOUCLE SIN FOTO'), false, 'TELAS no debe mostrar entradas sin foto cuando la carpeta ya cargó');
  assert.equal(vs.fabrics.some((f) => f.label === 'NOGAL AMERICANO'), false, 'TELAS no debe mezclar archivos de MADERAS');
});

test('Portadas reales de 1.2 PORTADAS con errores de nombre (SAA, SOLA, SHLEBY, PONZETA, VCOVTYPE_SALAMODULAR__MO_*) se agrupan y respetan ELIMINADO', () => {
  const { win } = createFotosVisualHarness();
  const api = win.__CREATA_FOTOS_VISUAL_TEST__;
  const vs = api.getVisualState();

  api.setProductsForTest([
    { sku: 'TRE-1', displayName: 'TRENTO ESQUINERO', colBName: 'TRENTO ESQUINERO', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'TRENTO', tl: '', ct: '', md: '', cm: '' },
    { sku: 'TRE-2', displayName: 'TRENTO SILLON', colBName: 'TRENTO SILLON', categoria: 'SALAS & SOFÁS', tipo: 'SILLON', modelo: 'TRENTO', tl: '', ct: '', md: '', cm: '' },
    { sku: 'ORI-1', displayName: 'ORIA SOFA', colBName: 'ORIA SOFA', categoria: 'SALAS & SOFÁS', tipo: 'SOFA', modelo: 'ORIA', tl: '', ct: '', md: '', cm: '' },
    { sku: 'ORI-2', displayName: 'ORIA LOVE SEAT', colBName: 'ORIA LOVE SEAT', categoria: 'SALAS & SOFÁS', tipo: 'LOVE SEAT', modelo: 'ORIA', tl: '', ct: '', md: '', cm: '' },
    { sku: 'SHL-1', displayName: 'SHELBY ESQUINERO', colBName: 'SHELBY ESQUINERO', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'SHELBY', tl: '', ct: '', md: '', cm: '' },
    { sku: 'PON-1', displayName: 'PONZETTA ESQUINERO', colBName: 'PONZETTA ESQUINERO', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'PONZETTA', tl: '', ct: '', md: '', cm: '' },
    { sku: 'ASP-1', displayName: 'ASPEN CHAISE', colBName: 'ASPEN CHAISE', categoria: 'SALAS & SOFÁS', tipo: 'CHAISE LONGUE', modelo: 'ASPEN', tl: '', ct: '', md: '', cm: '' },
    { sku: 'GAL-1', displayName: 'GALARDI ESQUINERO', colBName: 'GALARDI ESQUINERO', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'GALARDI', tl: '', ct: '', md: '', cm: '' },
    { sku: 'MON-1', displayName: 'MONACO ESQUINERO', colBName: 'MONACO ESQUINERO', categoria: 'SALAS & SOFÁS', tipo: 'ESQUINERO', modelo: 'MONACO', tl: '', ct: '', md: '', cm: '' },
  ]);

  vs.overridesMap = {
    'VCOV:TYPE_SALA MODULAR__MO_MONACO': { sku: 'VCOV:TYPE_SALA MODULAR__MO_MONACO', status: 'ELIMINADO', name: 'SALA MODULAR MONACO', category: 'VISUAL_COVER', note: '' },
  };
  vs.mcpTaxonomyLoadedAt = { portadas: Date.now() };
  vs.mcpTaxonomyAssetsByCategory = {
    portadas: [
      { file_id: '1CovTrento00001', display_name: 'SAA TRENTO.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovTrento00001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovOria0000001', display_name: 'SOLA LOVE SEAT Y SOFA ORIA.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovOria0000001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovShelby00001', display_name: 'SALA MODULAR SHLEBY.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovShelby00001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovPonzetta001', display_name: 'SALA MODULAR PONZETA.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovPonzetta001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovAspen000001', display_name: 'VCOVTYPE_SALAMODULAR__MO_ASPEN - PORTADA SALA MODULAR ASPEN - 1795194356666.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovAspen000001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovGalardi0001', display_name: 'VCOVTYPE_SALAMODULAR__MO_GALARDI - PORTADA SALA MODULAR GALARDI - 1795211426158.jpg', drive_view_url: 'https://drive.google.com/file/d/1CovGalardi0001/view', folder_path: '1.2 PORTADAS' },
      { file_id: '1CovMonaco00001', display_name: 'SALA MODULAR MONACO.PNG', drive_view_url: 'https://drive.google.com/file/d/1CovMonaco00001/view', folder_path: '1.2 PORTADAS' },
    ],
  };

  api.rebuildVisualTargetsCatalog(true);

  const bySku = (sku) => vs.covers.find((c) => Array.from(c.autoSkus || []).includes(sku));
  assert.ok(bySku('TRE-1') && bySku('TRE-2'), 'SAA TRENTO.jpg debe unir SKUs de TRENTO');
  assert.ok(bySku('ORI-1') && bySku('ORI-2'), 'SOLA LOVE SEAT Y SOFA ORIA.jpg debe unir SKUs de ORIA');
  assert.ok(bySku('SHL-1'), 'SALA MODULAR SHLEBY.jpg debe emparejar SHELBY');
  assert.ok(bySku('PON-1'), 'SALA MODULAR PONZETA.jpg debe emparejar PONZETTA');
  assert.ok(bySku('ASP-1'), 'VCOVTYPE_SALAMODULAR__MO_ASPEN debe emparejar ASPEN');
  assert.ok(bySku('GAL-1'), 'VCOVTYPE_SALAMODULAR__MO_GALARDI debe emparejar GALARDI');
  assert.equal(vs.covers.some((c) => /MONACO/.test(String(c.title || ''))), false, 'MONACO ELIMINADO no debe resucitar desde Drive');
});

test('Alta de Fotos: seleccionar SKU auto-relaciona foto exacta desde SUBIR, Archivadas, Cargadas y Taxonomía (sin pisar foto manual) y viceversa', () => {
  const instrumented = FOTOS_APP_SRC.replace(
    'window.__CREATA_FOTOS_VISUAL_TEST__ = {',
    'window.__FOTOS_AUTO_MATCH_TEST__ = { state, visualState, extractExplicitSkuFromFileName }; window.__CREATA_FOTOS_VISUAL_TEST__ = {'
  );
  const elements = new Map();
  for (const m of FOTOS_HTML_SRC.matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi)) {
    elements.set(m[2], createMockElement(m[2], m[1]));
  }
  const sb = {
    window: null,
    document: {
      documentElement: { setAttribute() {}, getAttribute() { return ''; }, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } },
      body: { classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {}, style: {} },
      head: { appendChild() {} },
      getElementById: (id) => elements.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => createMockElement('tmp', tag),
      addEventListener() {},
      removeEventListener() {},
    },
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {}, clear() {} },
    sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {}, clear() {} },
    navigator: { onLine: true, userAgent: 'node-test' },
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/fotos-productos.html', search: '', hash: '', pathname: '/MCP-REPOCITORIO/fotos-productos.html', origin: 'https://ikerreyna3942-debug.github.io', protocol: 'https:' },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }),
    URL,
    URLSearchParams,
    AbortController,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: (fn) => fn(),
    console,
  };
  sb.window = sb;
  sb.window.addEventListener = () => {};
  sb.window.dispatchEvent = () => true;
  vm.runInNewContext(instrumented, sb, { filename: 'fotos-productos-app.js' });

  const t = sb.window.__FOTOS_AUTO_MATCH_TEST__;
  t.visualState.workMode = 'SKU';
  const prods = [
    { sku: 'ARMLUG1PMODNL', displayName: 'LUGANO SILLON', photoFileId: '', photoUrl: '' },
    { sku: 'ARCHSKU01', displayName: 'SILLA ARCH', photoFileId: '', photoUrl: '' },
    { sku: 'LOADEDSKU01', displayName: 'MESA LOADED', photoFileId: 'fid_own_already', photoUrl: 'https://drive.google.com/file/d/fid_own_already/view' },
    { sku: 'TAXSKU01', displayName: 'SALA TAX', photoFileId: '', photoUrl: '' },
    { sku: 'SKUNOMATCH', displayName: 'OTRO MUEBLE', photoFileId: '', photoUrl: '' },
    { sku: 'REVSKU01', displayName: 'REVERSE LOADED', photoFileId: '', photoUrl: '' },
    { sku: 'ARCHREV01', displayName: 'REVERSE ARCH', photoFileId: '', photoUrl: '' },
  ];
  t.state.products = prods;
  t.state.productBySku = new Map(prods.map((p) => [p.sku, p]));
  t.state.inboxFiles = [
    { id: 'local_inb_123', name: 'ARMLUG1PMODNL.jpg', mimeType: 'image/jpeg', kind: 'image', viewUrl: 'blob:lugano', localDataUrl: 'blob:lugano' },
  ];
  t.state.archivedFiles = [
    { id: 'fid_arch_01', name: 'ARCHSKU01.png', viewUrl: 'https://drive.google.com/file/d/fid_arch_01/view' },
    { id: 'fid_arch_rev', name: 'ARCHREV01.png', viewUrl: 'https://drive.google.com/file/d/fid_arch_rev/view' },
  ];
  t.state.loadedFileNamesById = {
    fid_own_already: 'LOADEDSKU01.jpg',
    fid_loaded_alt: 'LOADEDSKU01_frente.jpg',
    fid_loaded_rev: 'REVSKU01.jpg',
  };
  t.visualState.mcpTaxonomyAssetsByCategory = {
    portadas: [
      { file_id: 'fid_tax_01', display_name: 'TAXSKU01.webp', drive_view_url: 'https://drive.google.com/file/d/fid_tax_01/view' },
    ],
  };

  // 1) SUBIR (archivo local antes de subir)
  sb.window.selectSkuProduct('ARMLUG1PMODNL');
  assert.equal(t.state.selectedPhotoItem && t.state.selectedPhotoItem.id, 'local_inb_123');
  assert.equal(t.state.selectedPhotoItem._autoMatchedForSku, 'ARMLUG1PMODNL');

  // 2) Al cambiar a SKU sin coincidencia se limpia la foto auto-seleccionada
  sb.window.selectSkuProduct('SKUNOMATCH');
  assert.equal(t.state.selectedPhotoItem, null);

  // 3) ARCHIVADAS, CARGADAS (excluyendo su propia foto) y TAXONOMÍA
  sb.window.selectSkuProduct('ARCHSKU01');
  assert.equal(t.state.selectedPhotoItem && t.state.selectedPhotoItem.id, 'fid_arch_01');
  assert.equal(t.state.selectedPhotoItem.fromArchived, true);

  sb.window.selectSkuProduct('LOADEDSKU01');
  assert.equal(t.state.selectedPhotoItem && t.state.selectedPhotoItem.id, 'fid_loaded_alt');

  sb.window.selectSkuProduct('TAXSKU01');
  assert.equal(t.state.selectedPhotoItem && t.state.selectedPhotoItem.id, 'fid_tax_01');

  // 4) Foto tomada manualmente NO debe sobrescribirse al elegir otro SKU
  t.state.selectedPhotoItem = { id: 'fid_manual_38598', name: '38598.png', viewUrl: 'https://drive.google.com/file/d/fid_manual_38598/view', fromLoaded: true, skuOrigin: 'VCOV:CUSTOM_SALA MODULAR MONACO' };
  t.state.selectedInboxFileId = 'fid_manual_38598';
  sb.window.selectSkuProduct('ARMLUG1PMODNL');
  assert.equal(t.state.selectedPhotoItem.id, 'fid_manual_38598', 'Nunca debe pisar una foto elegida manualmente');

  // 5) Reverso: tomar foto cargada o archivada con SKU en el nombre sin SKU activo auto-selecciona el SKU
  t.state.selectedSku = '';
  t.state.selectedPhotoItem = null;
  t.state.selectedInboxFileId = '';
  sb.window.takeLoadedPhotoForAssign('', 'fid_loaded_rev');
  assert.equal(t.state.selectedSku, 'REVSKU01');

  t.state.selectedSku = '';
  t.state.selectedPhotoItem = null;
  t.state.selectedInboxFileId = '';
  sb.window.selectArchivedPhotoForAssign('fid_arch_rev');
  assert.equal(t.state.selectedSku, 'ARCHREV01');
});


