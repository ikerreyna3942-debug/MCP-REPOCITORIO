import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Alta de Fotos informative info editor & Back button contracts', () => {
  const fotosHtml = fs.readFileSync(path.join(ROOT, 'fotos-productos.html'), 'utf8');
  const fotosJs = fs.readFileSync(path.join(ROOT, 'fotos-productos-app.js'), 'utf8');
  const invJs = fs.readFileSync(path.join(ROOT, 'inventario-app.js'), 'utf8');
  const appHtml = fs.readFileSync(path.join(ROOT, 'app-creata.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app-creata.js'), 'utf8');
  const backNavJs = fs.readFileSync(path.join(ROOT, 'creata-back-nav.js'), 'utf8');
  const gasCode = fs.readFileSync(path.join(ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');

  // 1) Alta de Fotos UI: NO extra Regresar button, NO skuInfoEditBox, inline rename for Maderas/Portadas
  assert.ok(!fotosHtml.includes('id="btnFotosHeaderBack"'), 'fotos-productos.html must NOT add an extra Regresar header button');
  assert.ok(!fotosHtml.includes('id="skuInfoEditBox"'), 'fotos-productos.html must NOT include removed skuInfoEditBox');
  assert.ok(fotosHtml.includes('id="visualRenameRow"'), 'fotos-productos.html must include visualRenameRow for Maderas & Portadas');
  assert.ok(fotosHtml.includes('id="visualRenameInput"'), 'fotos-productos.html must include visualRenameInput');
  assert.ok(fotosHtml.includes('id="btnSaveVisualRename"'), 'fotos-productos.html must include btnSaveVisualRename');

  // 2) Frontend fabric assignment, visual rename, and live sync contracts
  assert.ok(fotosJs.includes('id="skuFabricAssignSelect"'), 'fotos-productos-app.js must render inline fabric selector in skuLinkedFabricChip');
  assert.ok(fotosJs.includes('window.assignFabricSwatchToSelectedProduct'), 'fotos-productos-app.js must expose assignFabricSwatchToSelectedProduct');
  assert.ok(fotosJs.includes('window.saveSelectedVisualTargetName'), 'fotos-productos-app.js must expose saveSelectedVisualTargetName');
  assert.ok(!fotosJs.includes('sanitizeVisualUrlInFotos'), 'fotos-productos-app.js must NOT reference undefined sanitizeVisualUrlInFotos');
  assert.ok(!fotosJs.includes('renderSelectedVisualStage'), 'fotos-productos-app.js must NOT reference undefined renderSelectedVisualStage');
  assert.ok(fotosJs.includes('window.handleFotosHeaderBack'), 'fotos-productos-app.js must expose handleFotosHeaderBack');
  assert.ok(fotosJs.includes("INFO_JSON:"), 'fotos-productos-app.js must serialize INFO_JSON payload');
  assert.ok(invJs.includes('function parseProductInfoOverrideNote'), 'inventario-app.js must parse INFO_JSON informative overrides');
  assert.ok(invJs.includes("d.type === 'CREATA_PRODUCT_INFO_SAVED'"), 'inventario-app.js must listen for live CREATA_PRODUCT_INFO_SAVED');

  // 3) Back button delegation across embedded app-creata shell
  assert.ok(backNavJs.includes('__creataSyncEmbeddedBackDepth'), 'creata-back-nav.js must notify parent shell when embedded');
  assert.ok(backNavJs.includes('__creataBackNavController'), 'creata-back-nav.js must expose controller for top-level delegation');
  assert.ok(appHtml.includes('creata-back-nav.js'), 'app-creata.html must load creata-back-nav.js');
  assert.ok(appJs.includes('initShellBackNav'), 'app-creata.js must initialize top-level shell back nav');

  // 4) GAS backend supports 900-char INFO_JSON note
  assert.ok(gasCode.includes('sanitizeOverrideTextCell_(b.note, 900)'), 'GAS must allow 900 chars for INFO_JSON note');
});
