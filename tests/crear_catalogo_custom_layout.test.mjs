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
  rootEl.querySelector = (sel) => {
    if (sel === '#ccatTplColsSelect') return colsSelEl;
    if (sel === '#ccatTplRowsSelect') return rowsSelEl;
    return null;
  };
  const storageMap = new Map(Object.entries(initialStorage));
  const { FakeJsPDF, log } = makeFakeJsPdf();
  const fakeLogoB64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const document = {
    getElementById(id) { return id === 'inAppCrearCatalogoRoot' ? rootEl : makeElement(id); },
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
  return { mod, rootEl, colsSelEl, rowsSelEl, items, log, storageMap, sb };
}

const plain = (x) => JSON.parse(JSON.stringify(x));

test('Crear Catálogo: selectores independientes de columnas y filas por plantilla (clamping, persistencia, UI minimalista, share URL y HTML imprimible)', () => {
  const { mod, rootEl, colsSelEl, rowsSelEl, storageMap } = mountCrearCatalogoHarness({ itemsCount: 12 });

  // 1) Defaults: recuadro=3x5, vitrina=3x5, lista=1x5, editorial=1x5
  const snap0 = plain(mod.getStateSnapshot());
  assert.equal(snap0.templateId, 'recuadro');
  assert.deepEqual(snap0.templateLayout, { cols: 3, rows: 5 });
  assert.deepEqual(snap0.templateLayouts, {
    recuadro: { cols: 3, rows: 5 },
    vitrina: { cols: 3, rows: 5 },
    lista: { cols: 1, rows: 5 },
    editorial: { cols: 1, rows: 5 }
  });

  // 2) UI renders only the two compact inline selectors beside "Plantilla del catálogo" and compact dims badge
  assert.match(rootEl.innerHTML, /id="ccatTplColsSelect"/);
  assert.match(rootEl.innerHTML, /id="ccatTplRowsSelect"/);
  assert.match(rootEl.innerHTML, /3×5/);

  // 3) Simulate changing recuadro to 2 cols x 4 rows via #ccatTplColsSelect / #ccatTplRowsSelect
  colsSelEl.value = '2';
  colsSelEl.dispatchEvent({ type: 'change', target: colsSelEl });
  rowsSelEl.value = '4';
  rowsSelEl.dispatchEvent({ type: 'change', target: rowsSelEl });

  const snap1 = plain(mod.getStateSnapshot());
  assert.deepEqual(snap1.templateLayout, { cols: 2, rows: 4 });
  // Other templates stay untouched
  assert.deepEqual(snap1.templateLayouts.vitrina, { cols: 3, rows: 5 });
  assert.deepEqual(snap1.templateLayouts.lista, { cols: 1, rows: 5 });
  assert.deepEqual(snap1.templateLayouts.editorial, { cols: 1, rows: 5 });

  // 4) Printable HTML reflects 2 cols & 4 rows (rowH = (242 - 9)/4 = 58.25mm)
  const html2x4 = mod.buildPrintablePdfHtml();
  assert.match(html2x4, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(html2x4, /height:\s*58\.25mm/);

  // 5) Share URL stays clean (?n=...&id=...) and buildSharePayload/catalogSignature include ly: { c, r }
  const shareUrl = mod.buildShareUrl();
  assert.match(shareUrl, /catalogo-cliente\.html\?n=.*&id=/, 'Share URL must stay clean ?n=...&id=...');
  const payloadSrc = fs.readFileSync('src/crear-catalogo/02-payload-history-clients-and-replies.js', 'utf8');
  assert.match(payloadSrc, /ly:\s*\{\s*c:\s*activeLayout\.cols,\s*r:\s*activeLayout\.rows\s*\}/, 'buildSharePayload must emit ly: { c, r }');
  assert.match(payloadSrc, /getActiveTemplateLayout\(\)\.cols\s*\+\s*'x'\s*\+\s*getActiveTemplateLayout\(\)\.rows/, 'catalogSignature must include cols x rows');

  // 6) Persisted in localStorage preferences and restored on fresh mount (with out-of-range clamping)
  const rawPrefs = storageMap.get('creata_crear_catalogo_prefs_v2');
  assert.ok(rawPrefs, 'Prefs must be saved to localStorage');
  const parsedPrefs = JSON.parse(rawPrefs);
  assert.deepEqual(parsedPrefs.templateLayouts.recuadro, { cols: 2, rows: 4 });

  // Inject out-of-range values to verify clamping on load (lista cols max=2, rows min=2 max=6; vitrina cols max=4)
  parsedPrefs.templateLayouts.lista = { cols: 9, rows: 1 };
  parsedPrefs.templateLayouts.vitrina = { cols: 0, rows: 99 };
  const { mod: mod2 } = mountCrearCatalogoHarness({
    itemsCount: 8,
    initialStorage: { creata_crear_catalogo_prefs_v2: JSON.stringify(parsedPrefs) }
  });
  const snap2 = plain(mod2.getStateSnapshot());
  assert.deepEqual(snap2.templateLayouts.recuadro, { cols: 2, rows: 4 });
  assert.deepEqual(snap2.templateLayouts.lista, { cols: 2, rows: 2 });
  assert.deepEqual(snap2.templateLayouts.vitrina, { cols: 1, rows: 6 });
});

test('Crear Catálogo PDF (jsPDF): respeta ly { c, r } en todas las plantillas (recuadro 2x3, vitrina 4x3, lista 2x4, editorial 2x3) y conserva estilo formal blanco', async () => {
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

  // Recuadro 2x3 = 6/page -> 10 items = 2 pages (6 + 4)
  const r2x3 = await runCustomPdf(10, 'recuadro', { c: 2, r: 3 });
  assert.equal(r2x3.res.ok, true);
  assert.equal(r2x3.log.pages, 2);
  assert.equal(r2x3.log.roundedRects.filter((r) => r.page === 1).length, 6);
  assert.equal(r2x3.log.roundedRects.filter((r) => r.page === 2).length, 4);
  assert.ok(r2x3.log.maxY <= 271.4, `Recuadro 2x3 maxY ${r2x3.log.maxY} must fit Letter page`);
  // Active builder state must remain untouched after generating saved PDF
  assert.deepEqual(r2x3.snapAfter.templateLayouts.recuadro, { cols: 3, rows: 5 });

  // Vitrina 4x3 = 12/page -> 12 items = 1 page
  const v4x3 = await runCustomPdf(12, 'vitrina', { c: 4, r: 3 });
  assert.equal(v4x3.log.pages, 1);
  assert.equal(v4x3.log.roundedRects.length, 12);
  assert.ok(v4x3.log.maxY <= 271.4, `Vitrina 4x3 maxY ${v4x3.log.maxY} must fit Letter page`);

  // Lista Ejecutiva 2x4 = 8/page -> 9 items = 2 pages (8 + 1)
  const l2x4 = await runCustomPdf(9, 'lista', { c: 2, r: 4 });
  assert.equal(l2x4.log.pages, 2);
  assert.equal(l2x4.log.roundedRects.filter((r) => r.page === 1).length, 8);
  assert.equal(l2x4.log.roundedRects.filter((r) => r.page === 2).length, 1);
  assert.ok(l2x4.log.maxY <= 271.4, `Lista 2x4 maxY ${l2x4.log.maxY} must fit Letter page`);

  // Lookbook Editorial 2x3 = 6/page -> 7 items = 2 pages (6 + 1)
  const e2x3 = await runCustomPdf(7, 'editorial', { c: 2, r: 3 });
  assert.equal(e2x3.log.pages, 2);
  assert.equal(e2x3.log.roundedRects.filter((r) => r.page === 1).length, 6);
  assert.equal(e2x3.log.roundedRects.filter((r) => r.page === 2).length, 1);
  assert.ok(e2x3.log.maxY <= 271.4, `Editorial 2x3 maxY ${e2x3.log.maxY} must fit Letter page`);

  // Formal monochrome white check across custom layouts
  for (const [label, run] of [['recuadro 2x3', r2x3], ['vitrina 4x3', v4x3], ['lista 2x4', l2x4], ['editorial 2x3', e2x3]]) {
    for (const [r, g, b] of run.log.fillColors) {
      assert.deepEqual([r, g, b], [255, 255, 255], `${label}: PDF cards must stay pure white`);
    }
    for (const [r, g, b] of run.log.textColors) {
      assert.ok(r === g && g === b, `${label}: PDF text must stay neutral monochrome`);
    }
  }
});

test('Catálogo Cliente Web (catalogo-cliente.html): aplica st.cfg.ly.c en desktop para las 4 plantillas (lista, editorial, vitrina, recuadro)', () => {
  const clientHtml = fs.readFileSync('catalogo-cliente.html', 'utf8');
  assert.match(clientHtml, /var layColsRaw = \(st\.cfg && st\.cfg\.ly && Number\(st\.cfg\.ly\.c\)\)/);
  assert.match(clientHtml, /var gridDeskCols = \(layColsRaw >= 1 && layColsRaw <= 4\) \? layColsRaw : 3;/);
  assert.match(clientHtml, /var rowDeskCols = \(layColsRaw >= 1 && layColsRaw <= 2\) \? layColsRaw : 1;/);
  assert.match(clientHtml, /grid-template-columns:repeat\(' \+ rowDeskCols \+ ',minmax\(0,1fr\)\)/);
  assert.match(clientHtml, /grid-template-columns:repeat\(' \+ gridDeskCols \+ ',minmax\(0,1fr\)\)/);
});
