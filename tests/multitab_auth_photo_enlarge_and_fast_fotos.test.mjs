import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepo(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

test('Multi-tab auth sync: app-creata.js, inventario-app.js, and fotos-productos-app.js share sessions & auto-unlock across tabs', () => {
  const appCreata = readRepo('app-creata.js');
  const invJs = readRepo('inventario-app.js');
  const fotosJs = readRepo('fotos-productos-app.js');

  // app-creata.js checks sibling keys and listens to storage events for cross-tab auto-unlock
  assert.match(appCreata, /siblingKeys\s*=\s*\[FOTOS_SESSION_KEY,\s*PANEL_SESSION_KEY,\s*HIST_SESSION_KEY\]/);
  assert.match(appCreata, /window\.addEventListener\('storage'/);

  // inventario-app.js falls back to sibling keys, syncs admin keys on save, and listens to storage events
  assert.match(invJs, /creata_app4_pilot_session_v1/);
  assert.match(invJs, /adminSiblingKeys\s*=\s*\[/);
  assert.match(invJs, /authWatchKeys\s*=\s*\[/);

  // fotos-productos-app.js syncs INV_SESSION_KEY on login, checks sibling keys, adopts fresher token before locking, and unlocks on storage event
  assert.match(fotosJs, /localStorage\.setItem\(INV_SESSION_KEY,\s*payload\)/);
  assert.match(fotosJs, /fromAuthError/);
  assert.match(fotosJs, /sessionKeys\s*=\s*\[FOTOS_SESSION_KEY,\s*PANEL_SESSION_KEY,\s*HIST_SESSION_KEY,\s*INV_SESSION_KEY,\s*'creata_app4_pilot_session_v1'\]/);
});

test('Product detail photo enlarge: #detPhotoWrap opens openVisualPhotoLightbox on click without magnifying glass icon', () => {
  const invJs = readRepo('inventario-app.js');
  const invHtml = readRepo('inventario.html');

  assert.match(invJs, /setDetailPhotoEnlargeHandler/);
  assert.match(invJs, /data-det-photo-enlarge-url/);
  assert.match(invJs, /window\.openVisualPhotoLightbox\(targetUrl,\s*targetLabel \|\| baseTitle\)/);
  assert.match(invJs, /resolveVisualImgSrc\(rawUrl,\s*1200\)\s*\|\|/);

  // Ensure #detPhotoWrap has no magnifying glass button injected inside it in inventario.html
  const detPhotoMatch = invHtml.match(/<div id="detPhotoWrap"[\s\S]*?(?=<!--|<div id="detManagerPhotoWrap")/);
  assert.ok(detPhotoMatch, 'detPhotoWrap container must exist in inventario.html');
  assert.ok(!detPhotoMatch[0].includes('🔍'), 'detPhotoWrap must not have a magnifying glass icon');
});

test('Alta de Fotos speed & auto-refresh: zero-DriveApp sinceRev fast path is active, hidden tabs pause polling, 3 upload workers, and dead code removed', () => {
  const fotosJs = readRepo('fotos-productos-app.js');
  const invJs = readRepo('inventario-app.js');
  const gasJs = readRepo('AppsScript_Creata_Drive_Sheets.gs');

  // Fast path fix: needLoadedNames must NOT depend on _backendSupportsInboxRev
  assert.match(fotosJs, /const needLoadedNames = Boolean\(forceRefresh \|\| loadedCountKnown === 0\);/);
  assert.match(fotosJs, /LIVE_INBOX_POLL_MS\s*=\s*4000/);
  assert.match(fotosJs, /document\.visibilityState === 'hidden'/);
  assert.match(fotosJs, /const CONCURRENCY = 3;/);
  assert.match(gasJs, /cache\.put\(PROJECT_A_DRIVE_INV_CACHE_KEY_,\s*invJson,\s*90\)/);

  // Dead loose functions removed
  assert.ok(!/function cleanKeyCellValue\(/.test(fotosJs), 'cleanKeyCellValue dead helper should be removed');
  assert.ok(!/function computeGroupTitle\(/.test(invJs), 'computeGroupTitle dead helper should be removed');
  assert.ok(!/function formatTitleWithPricePlain\(/.test(invJs), 'formatTitleWithPricePlain dead helper should be removed');
  assert.ok(!/function hasActiveAdvancedFiltersOrSort\(/.test(invJs), 'hasActiveAdvancedFiltersOrSort dead helper should be removed');
  assert.ok(!/function checkGuestDeviceLimitClient\(/.test(invJs), 'checkGuestDeviceLimitClient dead helper should be removed');
  assert.ok(!/function purgeCompletedQuoteDraftsOnExit\(/.test(invJs), 'purgeCompletedQuoteDraftsOnExit dead helper should be removed');
});
