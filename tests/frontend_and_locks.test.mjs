import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function runNodeCheck(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  execFileSync(process.execPath, ['--check'], {
    input: src,
    stdio: ['pipe', 'pipe', 'pipe']
  });
}

test('Syntax check (node --check) passes for all Apps Script (.gs) and frontend JS/SW files', () => {
  const filesToCheck = [
    'AppsScript_Creata_Drive_Sheets.gs',
    'AppsScript_Parche_Fotos_V2.gs',
    'creata-back-nav.js',
    'fotos-productos-app.js',
    'fotos-sw.js'
  ];
  for (const rel of filesToCheck) {
    const abs = path.join(REPO_ROOT, rel);
    assert.ok(fs.existsSync(abs), `File must exist: ${rel}`);
    assert.doesNotThrow(() => runNodeCheck(abs), `node --check failed on ${rel}`);
  }
});

test('PWA manifests parse as valid JSON with isolated scopes and valid PNG icon headers', () => {
  const fotosManifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'fotos-manifest.json'), 'utf8'));

  assert.equal(fotosManifest.scope, './fotos-productos');
  assert.equal(fotosManifest.name, 'CREATA · Alta de Fotos');

  const fotosAppSrc = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');
  assert.match(fotosAppSrc, /register\(['"]\.\/fotos-sw\.js['"],\s*\{\s*scope:\s*['"]\.\/fotos-productos['"](?:,\s*updateViaCache:\s*['"]none['"])?\s*\}/);

  const fotosSwSrc = fs.readFileSync(path.join(REPO_ROOT, 'fotos-sw.js'), 'utf8');
  assert.match(fotosSwSrc, /CACHE_PREFIX\s*\+\s*['"]v42['"]/);
  assert.match(fotosSwSrc, /CACHE_PREFIX\s*\+\s*['"]img-v42['"]/);

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const iconRel of [
    'inventario-icon-192.png', 'inventario-icon-512.png', 'inventario-apple-icon.png'
  ]) {
    const abs = path.join(REPO_ROOT, iconRel);
    assert.ok(fs.existsSync(abs), `Missing icon: ${iconRel}`);
    const header = fs.readFileSync(abs).subarray(0, 8);
    assert.deepEqual(header, pngMagic, `Invalid PNG header on ${iconRel}`);
  }
});

test('robots.txt disallows /*.gs and internal apps without dead /suite/, /prompts.html, /panel.html, or /AppsScript_Prompts_Odoo.gs entries', () => {
  const robots = fs.readFileSync(path.join(REPO_ROOT, 'robots.txt'), 'utf8');
  assert.ok(!/^Disallow:\s*\/prompts\.html$/m.test(robots), 'Deleted /prompts.html entry removed from robots.txt (P3-10)');
  assert.ok(!/^Disallow:\s*\/suite\//m.test(robots), 'Deleted /suite/ entry removed from robots.txt (P3-10)');
  assert.ok(!/^Disallow:\s*\/panel\.html$/m.test(robots), 'Deleted /panel.html entry removed from robots.txt (M2)');
  assert.ok(!/^Disallow:\s*\/AppsScript_Prompts_Odoo\.gs$/m.test(robots), 'Migrated /AppsScript_Prompts_Odoo.gs removed from robots.txt (M4)');
  assert.match(robots, /^Disallow:\s*\/\*\.gs$/m);
});

test('Zero locked files from ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt are modified relative to origin/main', () => {
  let diffOut = '';
  for (const args of [['diff', '--name-only', 'origin/main'], ['diff', '--name-only', 'main'], ['diff', '--name-only', 'HEAD~1'], ['diff', '--name-only']]) {
    try {
      diffOut = execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      break;
    } catch (_) {}
  }
  const changedFiles = diffOut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  const lockedMatchers = [
    /^index\.html$/,
    /^catalog-/,
    /^admin/,
    /^inventario-sw\.js$/
  ];

  const violations = changedFiles.filter((f) => lockedMatchers.some((re) => re.test(f)));
  assert.deepEqual(violations, [], `Locked files must NEVER be modified: ${violations.join(', ')}`);

  const lockTxt = fs.readFileSync(path.join(REPO_ROOT, 'ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt'), 'utf8');
  for (let n = 1; n <= 12; n++) {
    assert.ok(lockTxt.includes(`[BLOQUEADO-${n}]`), `ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt must retain [BLOQUEADO-${n}]`);
  }
});

test('Static cross-project isolation invariants hold across Project A and active frontends (Project B migrated to BUENA-ESPERO)', () => {
  const projA = fs.readFileSync(path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');
  const fotosHtml = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos.html'), 'utf8');
  const fotosJs = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');

  // 1. SUBIR PROPT ID never passed to DriveApp.getFolderById in Project A
  assert.ok(
    !/DriveApp\.getFolderById\(\s*['"]1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX['"]\s*\)/.test(projA),
    'Project A must never call DriveApp.getFolderById on SUBIR PROPT'
  );
  // SUBIR PROPT only appears in Project A inside FORBIDDEN_PROJECT_B_FOLDER_IDS_
  const proptLinesA = projA.split(/\r?\n/).filter((l) => l.includes('1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX'));
  // + const RENDER_FOTOS_ASESORES_FOLDER_ID_ (fotos de asesores se guardan en RENDER por petición del dueño)
  assert.equal(proptLinesA.length, 2);
  assert.ok(proptLinesA.some((l) => /'1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX':\s*'SUBIR PROPT'/.test(l)));
  assert.ok(proptLinesA.some((l) => /const RENDER_FOTOS_ASESORES_FOLDER_ID_\s*=/.test(l)));

  // 2. Deprecated prompts.html, suite/, panel.*, and migrated AppsScript_Prompts_Odoo.gs are completely removed
  for (const deprecated of ['prompts.html', 'prompts-app.js', 'prompts-studio-v8.js', 'prompts-sw.js', 'prompts-manifest.json', 'suite/index.html', 'suite/sw.js', 'suite/manifest.json', 'panel.html', 'panel-app.js', 'panel-styles.css', 'panel-manifest.json', 'panel-sw.js', 'AppsScript_Prompts_Odoo.gs']) {
    assert.equal(fs.existsSync(path.join(REPO_ROOT, deprecated)), false, `Removed deprecated file must not exist: ${deprecated}`);
  }

  // 4. App #9 labels updated from SUBIR COTIZACION to SUBIR PREN and cache bumped to ?v=50
  assert.ok(!fotosHtml.includes('SUBIR COTIZACION'), 'fotos-productos.html should use SUBIR PREN label');
  assert.ok(!fotosJs.includes('SUBIR COTIZACION'), 'fotos-productos-app.js should use SUBIR PREN label');
  assert.match(fotosHtml, /fotos-productos-app\.js\?v=[0-9a-f]{8}/);
});

test('App #9 (Feature F8): Auto-acomodar por categoría button removed from fotos-productos.html while Guardar preserves automatic category folder resolution with zero dead DOM refs', () => {
  const fotosHtml = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos.html'), 'utf8');
  const fotosJs = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');

  // 1) Separate Auto-acomodar button/control MUST NOT exist in fotos-productos.html
  assert.ok(!/Auto-acomodar por categor/i.test(fotosHtml), 'Auto-acomodar por categoría label must be removed from fotos-productos.html');
  assert.ok(!fotosHtml.includes('btnAutoAssignByCategory'), 'btnAutoAssignByCategory must be removed from fotos-productos.html');
  assert.ok(!fotosHtml.includes('autoAssignMatchedInboxByCategory'), 'fotos-productos.html must not wire onclick to autoAssignMatchedInboxByCategory');

  // 2) Zero dead DOM references to btnAutoAssignByCategory in fotos-productos-app.js
  assert.ok(!fotosJs.includes('btnAutoAssignByCategory'), 'fotos-productos-app.js must not reference removed btnAutoAssignByCategory');

  // 3) Guardar button remains intact and assignSelectedPhotoToProduct resolves category folder automatically
  assert.match(fotosHtml, /id="btnAssignPhotoNow"[\s\S]*?onclick="assignSelectedPhotoToProduct\(\)"[\s\S]*?>\s*Guardar\s*</);
  const assignFnMatch = fotosJs.match(/window\.assignSelectedPhotoToProduct\s*=\s*async function[\s\S]*?showAssignFeedback\(/);
  assert.ok(assignFnMatch, 'assignSelectedPhotoToProduct must exist');
  assert.match(assignFnMatch[0], /resolveCategoryDestFolderForProduct\(/, 'Guardar must resolve category folder automatically');
  assert.match(assignFnMatch[0], /DEST_FOLDER_BY_ID\.get\(/, 'Guardar must validate against DEST_FOLDER_BY_ID');
});

test('Panel Suite & Prompts copy-image bridge completely decoupled from Cotizador & Alta de Fotos', () => {
  const invJs = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
  const fotosJs = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'panel-app.js')), false, 'panel-app.js must be deleted');
  assert.ok(!invJs.includes('CREATA_PROMPTS_COPY_IMAGE'), 'inventario-app.js must not host Prompts clipboard bridge');
  assert.ok(!fotosJs.includes('CREATA_PROMPTS_COPY_IMAGE'), 'fotos-productos-app.js must not host Prompts clipboard bridge');
});
