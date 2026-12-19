import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function makeElement(id) {
  const clSet = new Set();
  const attrs = new Map();
  const listeners = new Map();
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    children: [],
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
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatchEvent(evObj) {
      const list = listeners.get(evObj.type) || [];
      list.forEach((fn) => fn(evObj));
    },
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild() {},
    remove() {}
  };
}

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
      n: `SOFÁ MODELO ${i}`,
      tp: 'SOFÁ',
      mo: `M${i}`,
      c: 'SALAS',
      m: '210x95x80 CM',
      tl: 'LINO',
      ct: 'ARENA',
      md: 'PAROTA',
      cm: 'NATURAL',
      pr: '$24,900',
      st: [0, 4, 0, 0, 0, 0, 0, 0, 0, 2, 0]
    });
  }
  return arr;
}

function mountCrearCatalogoHarness({ itemsCount = 12, initialStorage = {} } = {}) {
  const ccSrc = fs.readFileSync('crear-catalogo-app.js', 'utf8');
  const rootEl = makeElement('inAppCrearCatalogoRoot');
  const colsSelEl = makeElement('ccatTplColsSelect');
  const rowsSelEl = makeElement('ccatTplRowsSelect');
  let renderedActionEls = [];
  rootEl.querySelector = (sel) => {
    if (sel === '#ccatTplColsSelect') return colsSelEl;
    if (sel === '#ccatTplRowsSelect') return rowsSelEl;
    return null;
  };
  rootEl.querySelectorAll = (sel) => {
    if (sel !== '[data-ccat-action]') return [];
    renderedActionEls = [];
    const tagRe = /<([a-z0-9]+)([^>]*\bdata-ccat-action="([^"]+)"[^>]*)>/gi;
    let m;
    while ((m = tagRe.exec(rootEl.innerHTML)) !== null) {
      const attrsStr = m[2] || '';
      const act = m[3] || '';
      const el = makeElement(act);
      const attrRe = /([a-z0-9-]+)="([^"]*)"/gi;
      let am;
      while ((am = attrRe.exec(attrsStr)) !== null) {
        el.setAttribute(am[1], am[2]);
      }
      renderedActionEls.push(el);
    }
    return renderedActionEls;
  };
  const storageMap = new Map(Object.entries(initialStorage));
  const { FakeJsPDF, log } = makeFakeJsPdf();
  const fakeLogoB64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const document = {
    getElementById(id) { return id === 'inAppCrearCatalogoRoot' ? rootEl : null; },
    createElement() { return makeElement('div'); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    head: { appendChild() {} },
    body: { appendChild() {}, removeChild() {} }
  };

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
    location: { href: 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html', origin: 'https://ikerreyna3942-debug.github.io', pathname: '/MCP-REPOCITORIO/inventario.html' },
    addEventListener() {},
    removeEventListener() {}
  };
  sb.window = sb;
  sb.self = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(ccSrc, sb);

  const mod = sb.CreataCrearCatalogoModule;
  const items = makeProducts(itemsCount);
  mod.mount(rootEl, {
    getCatalogBuilderItems: () => items,
    getAllItems: () => items,
    getSession: () => ({ nombre: 'Asesor Prueba', correo: 'a@creata.mx', erpStore: 'CREATA LIVING PLAYA' })
  });

  function clickAction(action, extraAttrs = {}) {
    const target = renderedActionEls.find((el) => {
      if (el.getAttribute('data-ccat-action') !== action) return false;
      return Object.entries(extraAttrs).every(([k, v]) => el.getAttribute(k) === String(v));
    });
    assert.ok(target, `Expected rendered element for data-ccat-action="${action}" (${JSON.stringify(extraAttrs)})`);
    target.dispatchEvent({ type: 'click', target, preventDefault() {}, stopPropagation() {} });
  }

  return { mod, rootEl, colsSelEl, rowsSelEl, clickAction, items, log, storageMap, sb };
}

const plain = (x) => JSON.parse(JSON.stringify(x));

test('Crear Catálogo: pregunta Columnas y Filas al seleccionar plantilla (topes 1-10 según estilo, sin selectores fijos, persistencia y HTML)', () => {
  const { mod, rootEl, colsSelEl, rowsSelEl, clickAction, storageMap } = mountCrearCatalogoHarness({ itemsCount: 12 });

  // 1) Defaults & clean initial screen (no fixed cols/rows selects before tapping a template)
  const snap0 = plain(mod.getStateSnapshot());
  assert.equal(snap0.templateId, 'recuadro');
  assert.equal(snap0.templateLayoutModalOpen, false);
  assert.deepEqual(snap0.templateLayout, { cols: 3, rows: 5 });
  assert.doesNotMatch(rootEl.innerHTML, /id="ccatTplColsSelect"/, 'No fixed cols selector outside template modal');
  assert.doesNotMatch(rootEl.innerHTML, /id="ccatTplRowsSelect"/, 'No fixed rows selector outside template modal');
  assert.match(rootEl.innerHTML, /3×5/);

  // 2) Clicking a template card opens the minimal prompt modal with 1..10 options for Recuadro
  clickAction('set-template', { 'data-tpl': 'recuadro' });
  const snapOpen = plain(mod.getStateSnapshot());
  assert.equal(snapOpen.templateLayoutModalOpen, true);
  assert.match(rootEl.innerHTML, /id="ccatTplColsSelect"/);
  assert.match(rootEl.innerHTML, /id="ccatTplRowsSelect"/);
  assert.match(rootEl.innerHTML, /<option value="10">10<\/option>/);
  assert.match(rootEl.innerHTML, /data-ccat-action="apply-tpl-layout-modal"/);

  // 3) Choose 8 cols x 10 rows and press Aplicar
  colsSelEl.value = '8';
  colsSelEl.dispatchEvent({ type: 'change', target: colsSelEl });
  rowsSelEl.value = '10';
  rowsSelEl.dispatchEvent({ type: 'change', target: rowsSelEl });
  clickAction('apply-tpl-layout-modal');

  const snap1 = plain(mod.getStateSnapshot());
  assert.equal(snap1.templateLayoutModalOpen, false);
  assert.deepEqual(snap1.templateLayout, { cols: 8, rows: 10 });
  // Other templates keep their own independent layouts
  assert.deepEqual(snap1.templateLayouts.vitrina, { cols: 3, rows: 5 });
  assert.deepEqual(snap1.templateLayouts.lista, { cols: 1, rows: 5 });
  assert.deepEqual(snap1.templateLayouts.editorial, { cols: 1, rows: 5 });

  // 4) Printable HTML reflects 8 cols x 10 rows (ultraDense gap 1.6mm -> (242 - 14.4)/10 = 22.76mm)
  const html8x10 = mod.buildPrintablePdfHtml();
  assert.match(html8x10, /grid-template-columns:\s*repeat\(8,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(html8x10, /height:\s*22\.76mm/);

  // 5) Selecting Lista Ejecutiva opens modal with horizontal style cap: 1..3 cols x 1..10 rows
  clickAction('set-template', { 'data-tpl': 'lista' });
  assert.equal(plain(mod.getStateSnapshot()).templateLayoutModalOpen, true);
  const colsSelectHtml = rootEl.innerHTML.match(/id="ccatTplColsSelect"[\s\S]*?<\/select>/)?.[0] || '';
  assert.match(colsSelectHtml, /value="3"/, 'Lista must allow up to 3 columns');
  assert.doesNotMatch(colsSelectHtml, /value="4"/, 'Lista horizontal style must cap at 3 columns');
  const rowsSelectHtml = rootEl.innerHTML.match(/id="ccatTplRowsSelect"[\s\S]*?<\/select>/)?.[0] || '';
  assert.match(rowsSelectHtml, /value="10"/, 'Lista must allow up to 10 rows');
  // Pressing back closes modal cleanly
  const backRes = mod.handleBackAction();
  assert.equal(backRes.handled, true);
  assert.equal(plain(mod.getStateSnapshot()).templateLayoutModalOpen, false);

  // 6) Persisted in localStorage preferences and clamped on reload (recuadro/vitrina 1..10x1..10, lista/editorial 1..3x1..10)
  const rawPrefs = storageMap.get('creata_crear_catalogo_prefs_v2');
  assert.ok(rawPrefs, 'Prefs must be saved to localStorage');
  const parsedPrefs = JSON.parse(rawPrefs);
  assert.deepEqual(parsedPrefs.templateLayouts.recuadro, { cols: 8, rows: 10 });

  parsedPrefs.templateLayouts.lista = { cols: 99, rows: 0 };
  parsedPrefs.templateLayouts.vitrina = { cols: 15, rows: 15 };
  parsedPrefs.templateLayouts.editorial = { cols: 5, rows: 12 };
  const { mod: mod2 } = mountCrearCatalogoHarness({
    itemsCount: 8,
    initialStorage: { creata_crear_catalogo_prefs_v2: JSON.stringify(parsedPrefs) }
  });
  const snap2 = plain(mod2.getStateSnapshot());
  assert.deepEqual(snap2.templateLayouts.recuadro, { cols: 8, rows: 10 });
  assert.deepEqual(snap2.templateLayouts.lista, { cols: 3, rows: 1 });
  assert.deepEqual(snap2.templateLayouts.vitrina, { cols: 10, rows: 10 });
  assert.deepEqual(snap2.templateLayouts.editorial, { cols: 3, rows: 10 });
});

test('Crear Catálogo PDF (jsPDF): soporta hasta 10x10 en Recuadro/Vitrina y 3x10 en Lista/Editorial sin desbordar hoja Carta y manteniendo blanco formal', async () => {
  async function runCustomPdf(count, templateId, ly) {
    const { mod, items, log } = mountCrearCatalogoHarness({ itemsCount: count });
    const payload = {
      tp: templateId,
      dm: 'pdf',
      ly,
      f: ['precio', 'medidas', 'acabados', 'sku'],
      d: items.map((it) => [
        it.s, it.n, 'SALAS', 'SOFÁS', it.mo, it.m, it.tl, it.ct, it.md, it.cm, 24900, 4
      ])
    };
    const res = await mod.openSavedCatalogPdf(payload, { title: 'Catálogo Custom' }, { mode: 'view' });
    return { res, log, snapAfter: plain(mod.getStateSnapshot()) };
  }

  // Recuadro 10x10 = 100/page -> 101 items = 2 pages (100 + 1)
  const r10x10 = await runCustomPdf(101, 'recuadro', { c: 10, r: 10 });
  assert.equal(r10x10.res.ok, true);
  assert.equal(r10x10.log.pages, 2);
  assert.equal(r10x10.log.roundedRects.filter((r) => r.page === 1).length, 100);
  assert.equal(r10x10.log.roundedRects.filter((r) => r.page === 2).length, 1);
  assert.ok(r10x10.log.maxY <= 271.4, `Recuadro 10x10 maxY ${r10x10.log.maxY} must fit Letter page`);
  assert.deepEqual(r10x10.snapAfter.templateLayouts.recuadro, { cols: 3, rows: 5 });

  // Vitrina 6x8 = 48/page -> 48 items = 1 page
  const v6x8 = await runCustomPdf(48, 'vitrina', { c: 6, r: 8 });
  assert.equal(v6x8.log.pages, 1);
  assert.equal(v6x8.log.roundedRects.length, 48);
  assert.ok(v6x8.log.maxY <= 271.4, `Vitrina 6x8 maxY ${v6x8.log.maxY} must fit Letter page`);

  // Lista Ejecutiva 3x10 = 30/page -> 31 items = 2 pages (30 + 1)
  const l3x10 = await runCustomPdf(31, 'lista', { c: 3, r: 10 });
  assert.equal(l3x10.log.pages, 2);
  assert.equal(l3x10.log.roundedRects.filter((r) => r.page === 1).length, 30);
  assert.equal(l3x10.log.roundedRects.filter((r) => r.page === 2).length, 1);
  assert.ok(l3x10.log.maxY <= 271.4, `Lista 3x10 maxY ${l3x10.log.maxY} must fit Letter page`);

  // Lookbook Editorial 3x8 = 24/page -> 25 items = 2 pages (24 + 1)
  const e3x8 = await runCustomPdf(25, 'editorial', { c: 3, r: 8 });
  assert.equal(e3x8.log.pages, 2);
  assert.equal(e3x8.log.roundedRects.filter((r) => r.page === 1).length, 24);
  assert.equal(e3x8.log.roundedRects.filter((r) => r.page === 2).length, 1);
  assert.ok(e3x8.log.maxY <= 271.4, `Editorial 3x8 maxY ${e3x8.log.maxY} must fit Letter page`);

  // Formal monochrome white check across all high-density runs
  for (const [label, run] of [['recuadro 10x10', r10x10], ['vitrina 6x8', v6x8], ['lista 3x10', l3x10], ['editorial 3x8', e3x8]]) {
    for (const [r, g, b] of run.log.fillColors) {
      assert.deepEqual([r, g, b], [255, 255, 255], `${label}: PDF cards must stay pure white`);
    }
    for (const [r, g, b] of run.log.textColors) {
      assert.ok(r === g && g === b, `${label}: PDF text must stay neutral monochrome`);
    }
  }
});

test('Catálogo Cliente Web (catalogo-cliente.html): soporta 1..10 cols (Recuadro/Vitrina) y 1..3 cols (Lista/Editorial) en escritorio', () => {
  const clientHtml = fs.readFileSync('catalogo-cliente.html', 'utf8');
  assert.match(clientHtml, /var layColsRaw = \(st\.cfg && st\.cfg\.ly && Number\(st\.cfg\.ly\.c\)\)/);
  assert.match(clientHtml, /var gridDeskCols = \(layColsRaw >= 1 && layColsRaw <= 10\) \? layColsRaw : 3;/);
  assert.match(clientHtml, /var rowDeskCols = \(layColsRaw >= 1 && layColsRaw <= 3\) \? layColsRaw : 1;/);
  assert.match(clientHtml, /grid-template-columns:repeat\(' \+ rowDeskCols \+ ',minmax\(0,1fr\)\)/);
  assert.match(clientHtml, /grid-template-columns:repeat\(' \+ gridDeskCols \+ ',minmax\(0,1fr\)\)/);
});
