import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const readRepo = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

test('iOS/iPadOS Ergonomics: all active stylesheets enforce >=16px mobile input font-size, user-select:text, touch-action:manipulation, overscroll-behavior, and keyboard inset', () => {
  const mobile16pxTargets = [
    'app-creata-styles.css',
    'inventario-ui.css',
    'fotos-productos-styles.css',
    'seguimiento-manual.html'
  ];
  for (const rel of mobile16pxTargets) {
    const src = readRepo(rel);
    assert.match(src, /@media\s*\(pointer:\s*coarse\),\s*\(max-width:\s*768px\)[\s\S]*?font-size:\s*max\(16px,\s*1rem\)\s*!important/i, `${rel} must enforce max(16px, 1rem) for mobile inputs/selects`);
  }

  for (const rel of [...mobile16pxTargets, 'creata-modules.css']) {
    const src = readRepo(rel);
    assert.match(src, /user-select:\s*text/i, `${rel} must explicitly allow text selection in editable fields`);
    assert.match(src, /touch-action:\s*manipulation/i, `${rel} must set touch-action: manipulation on interactive controls`);
    assert.match(src, /-webkit-tap-highlight-color:\s*transparent/i, `${rel} must disable iOS tap highlight flash`);
  }

  for (const rel of ['app-creata-styles.css', 'inventario-ui.css', 'creata-modules.css', 'fotos-productos-styles.css']) {
    const src = readRepo(rel);
    assert.match(src, /overscroll-behavior:\s*contain/i, `${rel} must contain overscroll in modals/scrollable regions`);
    assert.match(src, /--creata-kb-inset/, `${rel} must consume --creata-kb-inset for virtual keyboard clearance`);
    assert.match(src, /100dvh/, `${rel} must use 100dvh for Apple Safari dynamic viewport`);
  }
});

test('visualViewport virtual keyboard guard installs cleanly and updates --creata-kb-inset in creata-back-nav.js', () => {
  const src = readRepo('creata-back-nav.js');
  const vvListeners = new Map();
  const docListeners = new Map();
  const cssProps = new Map();
  let scrolledIntoView = false;

  const activeInput = {
    nodeType: 1,
    tagName: 'INPUT',
    type: 'text',
    getBoundingClientRect: () => ({ top: 520, bottom: 560 }),
    scrollIntoView: () => { scrolledIntoView = true; }
  };

  const doc = {
    head: { appendChild: () => {} },
    body: { appendChild: () => {} },
    documentElement: {
      clientHeight: 844,
      style: { setProperty: (k, v) => cssProps.set(k, v) },
      appendChild: () => {}
    },
    activeElement: activeInput,
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({ id: '', textContent: '', setAttribute: () => {} }),
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    }
  };

  const win = {
    innerHeight: 844,
    document: doc,
    visualViewport: {
      height: 500,
      offsetTop: 0,
      addEventListener: (ev, fn) => {
        if (!vvListeners.has(ev)) vvListeners.set(ev, []);
        vvListeners.get(ev).push(fn);
      }
    },
    addEventListener: () => {},
    history: { pushState: () => {}, replaceState: () => {} },
    location: { href: 'https://example.com/inventario.html', pathname: '/inventario.html', search: '' },
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' },
    setTimeout,
    clearTimeout
  };
  win.window = win;
  win.parent = win;

  vm.runInNewContext(src, { window: win, document: doc, navigator: win.navigator, history: win.history, location: win.location, console, Date, Map, Set, Math, Object, Array, String, Number, Boolean, RegExp, Error, setTimeout, clearTimeout }, { filename: 'creata-back-nav.js' });

  assert.equal(win.__creataKbViewportGuardInstalled, true);
  assert.equal(typeof win.CreataBackNav.installIosKeyboardViewportGuard, 'function');
  assert.ok((vvListeners.get('resize') || []).length >= 1, 'visualViewport resize listener must be registered');

  // Simulate iOS keyboard opening (844 - 500 = 344px)
  for (const fn of vvListeners.get('resize')) fn();
  assert.equal(cssProps.get('--creata-kb-inset'), '344px');
  assert.equal(scrolledIntoView, true, 'focused input covered by keyboard must scrollIntoView');
});

test('PWA manifests (app-creata, inventario, fotos) are valid standalone manifests with disjoint isolated scopes, Apple 180px icon, and separated any/maskable purposes', () => {
  const appManifest = JSON.parse(readRepo('app-creata-manifest.json'));
  assert.equal(appManifest.display, 'standalone');
  assert.equal(appManifest.scope, './app-creata');
  assert.equal(appManifest.start_url, './app-creata.html');
  assert.ok(appManifest.icons.some((ic) => ic.sizes === '180x180'), 'app-creata-manifest.json must include 180x180 icon');
  assert.ok(appManifest.icons.every((ic) => ic.purpose !== 'any maskable'), 'icon purposes must be separated into any and maskable');

  const invManifest = JSON.parse(readRepo('inventario-manifest.json'));
  assert.equal(invManifest.display, 'standalone');
  assert.equal(invManifest.scope, './inventario');

  const fotosManifest = JSON.parse(readRepo('fotos-manifest.json'));
  assert.equal(fotosManifest.display, 'standalone');
  assert.equal(fotosManifest.scope, './fotos-productos');

  // Strict cross-project isolation: no manifest may claim root './'
  const scopes = [appManifest.scope, invManifest.scope, fotosManifest.scope];
  assert.equal(new Set(scopes).size, 3, 'All 3 PWAs must keep strictly disjoint scopes');
  assert.ok(!scopes.includes('./') && !scopes.includes('/'), 'No PWA manifest may claim root scope and mix projects');
});

test('Service Workers use Network-First with cache:no-cache, skipWaiting/clients.claim, and clients register with updateViaCache:none + updatefound/controllerchange', () => {
  const appSw = readRepo('app-creata-sw.js');
  assert.match(appSw, /cache:\s*['"]no-cache['"]/);
  assert.match(appSw, /cache:\s*['"]reload['"]/);
  assert.match(appSw, /self\.skipWaiting\(\)/);
  assert.match(appSw, /self\.clients\.claim\(\)/);
  assert.match(appSw, /Network-First/i);

  const fotosSw = readRepo('fotos-sw.js');
  assert.match(fotosSw, /cache:\s*['"]no-cache['"]/);
  assert.match(fotosSw, /Network-First/i);
  assert.match(fotosSw, /self\.skipWaiting\(\)/);
  assert.match(fotosSw, /self\.clients\.claim\(\)/);

  for (const clientFile of [
    'app-creata.js',
    'src/inventario/09-bt-wedge-live-sync-checkpoint-alerts-pwa.js',
    'src/fotos/06-split-dock-back-nav-and-init.js'
  ]) {
    const src = readRepo(clientFile);
    assert.match(src, /updateViaCache:\s*['"]none['"]/, `${clientFile} must register SW with updateViaCache:'none'`);
    assert.match(src, /addEventListener\(['"]updatefound['"]/, `${clientFile} must listen to updatefound`);
    assert.match(src, /addEventListener\(['"]controllerchange['"]/, `${clientFile} must listen to controllerchange`);
    assert.match(src, /reg\.update\(|triggerFotosSwUpdate\(/, `${clientFile} must check for SW updates on foreground/online`);
  }
});

test('Dynamic API fetch calls explicitly specify cache:no-store to prevent Safari stale responses', () => {
  const apiFiles = [
    'app-creata.js',
    'src/inventario/07-auth-presence-fab-and-modules.js',
    'src/fotos/01-core-state-live-poll-and-api.js',
    'historial-app.js',
    'seguimiento-app.js',
    'creata-cloud.js'
  ];
  for (const rel of apiFiles) {
    const src = readRepo(rel);
    assert.match(src, /cache:\s*['"]no-store['"]/, `${rel} must pass cache:'no-store' on dynamic API fetches`);
  }
});

test('Safari iOS PDF export includes pop-up-free iframe print fallback and synchronous Apple share/open fallback', () => {
  const pdfSrc = readRepo('src/inventario/08b-clients-cart-pdf-and-submit.js');
  assert.match(pdfSrc, /printFrame\s*=\s*document\.createElement\(['"]iframe['"]\)/, 'openPrintableQuoteWindow must provide hidden iframe print fallback when pop-up is blocked');
  assert.match(pdfSrc, /function isAppleTouchDeviceForPdf\(/, 'must detect iPhone/iPad including iPadOS desktop UA');
  assert.match(pdfSrc, /window\.openLastGeneratedPdfFallback\s*=/, 'must expose synchronous PDF fallback opener for iOS Safari');
  assert.match(pdfSrc, /showIosPdfManualActionPrompt\(/, 'must present interactive PDF open/save button when iOS async share/download is restricted');
});
