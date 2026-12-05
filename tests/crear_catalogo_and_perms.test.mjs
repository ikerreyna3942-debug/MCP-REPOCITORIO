import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const readRepo = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

test('FAB Menu: "Crear catálogo" (#fabCreateCatalogBtn) sits immediately below "Cotización" (#fabQuoteBtn) and stays visible with Próximamente modal wired', () => {
  const invHtml = readRepo('inventario.html');
  const invJs = readRepo('inventario-app.js');

  const fabMenuIdx = invHtml.indexOf('id="invFabMenu"');
  const quoteIdx = invHtml.indexOf('id="fabQuoteBtn"', fabMenuIdx);
  const createCatIdx = invHtml.indexOf('id="fabCreateCatalogBtn"', fabMenuIdx);
  const calcIdx = invHtml.indexOf('id="fabCalculatorBtn"', fabMenuIdx);

  assert.ok(fabMenuIdx > 0, '#invFabMenu must exist');
  assert.ok(quoteIdx > fabMenuIdx, '#fabQuoteBtn must be inside #invFabMenu');
  assert.ok(createCatIdx > quoteIdx, '#fabCreateCatalogBtn must appear right below #fabQuoteBtn');
  assert.ok(calcIdx > createCatIdx, '#fabCreateCatalogBtn must appear above #fabCalculatorBtn');

  const btnSnippet = invHtml.slice(createCatIdx - 40, calcIdx);
  assert.match(btnSnippet, /Crear catálogo/, 'Button label must be "Crear catálogo"');
  assert.ok(!/class="[^"]*\bhidden\b/.test(btnSnippet.split('</button>')[0]), '#fabCreateCatalogBtn must not be hidden by default');
  assert.match(btnSnippet, /handleCreateCatalogFabClick\(\)/, '#fabCreateCatalogBtn must invoke handleCreateCatalogFabClick()');

  assert.match(invHtml, /id="inAppCrearCatalogoView"/, '#inAppCrearCatalogoView must exist in inventario.html');
  assert.match(invHtml, /id="inAppCrearCatalogoRoot"/, '#inAppCrearCatalogoRoot must exist in inventario.html');
  assert.match(invHtml, /id="comingSoonCatalogModal"/, '#comingSoonCatalogModal must exist in inventario.html');
  assert.match(invHtml, /Próximamente/, '#comingSoonCatalogModal must show "Próximamente"');
  assert.match(invHtml, /<script src="\.\/crear-catalogo-app\.js\?v=1"><\/script>/, 'crear-catalogo-app.js must be loaded in inventario.html');

  // Visibility rule: button stays visible for all authenticated users, and shows Próximamente if !canAccessCrearCatalogo()
  assert.match(invJs, /if \(fabCreateCatalogBtn\) fabCreateCatalogBtn\.classList\.toggle\('hidden', !isAuthed\);/);
  assert.match(invJs, /if \(!canAccessCrearCatalogo\(\)\)\s*\{\s*window\.openComingSoonCatalogModal\(\);\s*return;\s*\}/);
});

test('RBAC Sheets & GAS: VER_CREAR_CATALOGO (colIndex 26 / AA) defaults SI ONLY for Kevin Reyna and NO for all other admins/advisors while honoring explicit sheet overrides', () => {
  const PUBLIC_INV_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const PRIVATE_AUTH_ID = '1CqZyNaHUU5YiOFrN-8hXuTvJqoD_IgSvULhiffSF_lQ';

  const env = createMockGasEnvironment({
    activeSpreadsheetId: PUBLIC_INV_ID,
    scriptProperties: { INV_AUTH_SECRET: 'test-crear-catalogo-secret-2026' }
  });

  env.makeSpreadsheet(PUBLIC_INV_ID, 'CONTROL DE PRODUCTOS', {
    HISTORIAL: [['FECHA', 'CLAS', 'MOD', 'EV', 'EST', 'USR', 'SUC', 'REF', 'DET', 'ANA']]
  });

  const header27 = [
    'NO', 'TIPO / ÁREA', 'Nombre', 'Puesto', 'Correo', 'CLAVE TEMPORAL', 'CLAVE DEFINITIVA', 'Asesor ERP', 'Descuento',
    'VER_COTIZADOR', 'VER_SEGUIMIENTO', 'VER_HISTORIAL', 'VER_FOTOS_APP', 'VER_PROMPTS_IA', 'VER_PANEL_SUITE',
    'VER_EQUIPO_Y_INVITADOS', 'VER_CAMBIAR_ROL', 'VER_GESTION_PRODUCTOS', 'VER_SUBIR_FOTO', 'VER_CAMBIAR_TIENDA',
    'NOTAS', 'COLOCIO', 'PLAYA', 'PTC', 'CASA CREATA', 'PROYECTOS', 'VER_CREAR_CATALOGO'
  ];

  env.makeSpreadsheet(PRIVATE_AUTH_ID, 'CREATA_AUTH_PRIVADO_NO_COMPARTIR', {
    'CUENTAS ADMINISTRATIVAS': [
      ['USUARIOS Y CUENTAS ADMINISTRATIVAS'],
      header27,
      [
        '1', 'ADMINISTRACIÓN GENERAL', 'Irvin Kevin Reyna', 'ADMINISTRADOR GENERAL', 'kevin.reyna@grupoanipa.com', '', 'Kevin2026!', '', '100%',
        'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'SI'
      ],
      [
        '2', 'ADMINISTRACIÓN GENERAL', 'SANTIAGO TORRES', 'Dirección', 'santiago.torres@grupoanipa.com', '', 'Santi2026!', '', '100%',
        'SI', 'SI', 'SI', 'NO', 'NO', 'NO', 'SI', 'SI', 'NO', 'SI', 'SI', '', 'SI', 'SI', 'SI', 'SI', 'SI', 'NO'
      ],
      [
        '3', 'SUC. PLAYA', 'JULIO CRUZ', 'Asesor Interiorista', 'juliocruz@creatamuebles.com', '', 'Julio2026!', '', '30%',
        'SI', 'SI', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'NO', 'SI', 'NO', '', 'NO', 'SI', 'NO', 'NO', 'NO', 'NO'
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

  const santiLogin = post({ action: 'inv_login', email: 'santiago.torres@grupoanipa.com', accessKey: 'Santi2026!', deviceId: 'd2' });
  assert.equal(santiLogin.ok, true);
  assert.equal(santiLogin.user.adminPermissions.crearCatalogo, false, 'Santiago must have crearCatalogo=false');

  const julioLogin = post({ action: 'inv_login', email: 'juliocruz@creatamuebles.com', accessKey: 'Julio2026!', deviceId: 'd3' });
  assert.equal(julioLogin.ok, true);
  assert.equal(julioLogin.user.userPermissions.crearCatalogo, false, 'Advisor with NO must have crearCatalogo=false');
});

test('CreataCrearCatalogoModule: mounts with live inventory items and renders all 4 templates (recuadro, lista, editorial, tabla)', () => {
  const catSrc = readRepo('crear-catalogo-app.js');

  function makeMiniElement(tag) {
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
      querySelectorAll() { return []; }
    };
    Object.defineProperty(el, 'innerHTML', {
      get() { return this._innerHTML; },
      set(v) { this._innerHTML = String(v || ''); }
    });
    return el;
  }

  const headEl = makeMiniElement('head');
  const bodyEl = makeMiniElement('body');
  const rootEl = makeMiniElement('div');
  const storage = new Map();

  const sandbox = {
    window: null,
    document: {
      head: headEl,
      body: bodyEl,
      getElementById(id) {
        return headEl.children.find(c => c.id === id) || bodyEl.children.find(c => c.id === id) || null;
      },
      createElement: makeMiniElement
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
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
      sku: 'ARIA-MOD-01',
      name: 'SALA MODULAR ARIA',
      mainCategory: 'SALAS',
      subCategory: 'SALAS MODULARES',
      categoryLabel: 'SALAS MODULARES',
      model: 'ARIA',
      measures: '285 x 210 x 82 CM',
      fabric: 'LINO ARENA',
      fabricColor: 'BEIGE / ARENA',
      wood: 'PINO ESTUFADO',
      priceNum: 42724.03,
      bodegaQty: 4,
      pisoQty: 2,
      lpptQty: 0,
      qty: 6,
      image: 'https://lh3.googleusercontent.com/d/fake_aria'
    },
    {
      sku: 'MILANO-COM-06',
      name: 'COMEDOR MILANO 6 SILLAS',
      mainCategory: 'COMEDORES',
      subCategory: 'MESAS',
      categoryLabel: 'COMEDORES',
      model: 'MILANO',
      measures: '220 x 105 x 76 CM',
      fabric: 'LINO CREMA',
      fabricColor: 'NOGAL Y CREMA',
      wood: 'MADERA NOGAL',
      priceNum: 28450,
      bodegaQty: 10,
      pisoQty: 2,
      lpptQty: 0,
      qty: 12,
      image: 'https://lh3.googleusercontent.com/d/fake_milano'
    }
  ];

  let closed = false;
  mod.mount(rootEl, {
    getCatalogBuilderItems: () => sampleItems,
    onClose: () => { closed = true; },
    onBackStatePush: () => {}
  });

  assert.equal(mod.isMounted(), true);
  assert.match(rootEl.innerHTML, /Busca por nombre o elige categoría y subcategoría/);
  assert.match(rootEl.innerHTML, /1\. Recuadro \(3 columnas\)/);
  assert.match(rootEl.innerHTML, /2\. Lista Ejecutiva \(Dossier\)/);
  assert.match(rootEl.innerHTML, /3\. Lookbook Editorial/);
  assert.match(rootEl.innerHTML, /4\. Tabla Comparativa/);
  assert.match(rootEl.innerHTML, /SALA MODULAR ARIA/);

  // Verify Step 2 actual rendered HTML across all 4 templates + cap3 quantity cap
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
          const re = /data-ccat-action="([^"]+)"(?:\s+data-template-id="([^"]+)")?/g;
          let m;
          while ((m = re.exec(this._innerHTML)) !== null) {
            const btn = mkEl('button');
            btn.setAttribute('data-ccat-action', m[1]);
            if (m[2]) btn.setAttribute('data-template-id', m[2]);
            clickables.push(btn);
          }
        }
      });
      return el;
    }
    return { mkEl, clickables };
  }

  const dom2 = makeInteractiveMiniDom();
  const root2 = dom2.mkEl('div');
  storage.set('creata_crear_catalogo_prefs_v1', JSON.stringify({
    templateId: 'recuadro',
    qtyMode: 'cap3',
    fields: { precio: true, tela: true, categoria: true, modelo: true, medidas: true, colorTela: true, madera: true, cantidad: true }
  }));
  mod.mount(root2, { getCatalogBuilderItems: () => sampleItems, onClose: () => { closed = true; }, onBackStatePush: () => {} });

  const genBtn = dom2.clickables.find(b => b.getAttribute('data-ccat-action') === 'generate-catalog');
  assert.ok(genBtn, 'Generate button must be wired');
  genBtn.listeners.click[0]();
  assert.equal(mod.getStateSnapshotForTest().step, 'generated');
  assert.match(root2.innerHTML, /ccat-tpl-recuadro-grid/, 'Template 1 (Recuadro) must render');
  assert.match(root2.innerHTML, /3 PZAS/, 'cap3 quantity cap must cap 6 pieces to 3 PZAS');

  for (const [tplId, expectedMarker] of [
    ['lista', 'ccat-dossier-card'],
    ['editorial', 'ccat-editorial-card'],
    ['tabla', 'ccat-table'],
    ['recuadro', 'ccat-tpl-recuadro-grid']
  ]) {
    const swBtn = dom2.clickables.find(
      b => b.getAttribute('data-ccat-action') === 'switch-step2-template' && b.getAttribute('data-template-id') === tplId
    );
    assert.ok(swBtn, `Step 2 live template switcher must include ${tplId}`);
    swBtn.listeners.click[0]();
    assert.equal(mod.getStateSnapshotForTest().templateId, tplId);
    assert.ok(root2.innerHTML.includes(expectedMarker), `Switching to ${tplId} must render ${expectedMarker}`);
  }

  // First back unwinds Step 2 -> Step 1, second back closes module
  const backStep2 = mod.handleBackAction();
  assert.equal(backStep2.handled, true);
  assert.equal(mod.getStateSnapshotForTest().step, 'questions');

  const backRes = mod.handleBackAction();
  assert.equal(backRes.handled, true);
  assert.equal(closed, true);
  mod.unmount();
  assert.equal(mod.isMounted(), false);
});
