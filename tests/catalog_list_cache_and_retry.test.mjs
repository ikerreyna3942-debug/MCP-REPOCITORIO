import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const GS_10 = fs.readFileSync(path.join(ROOT, 'src/apps-script/10-demand-and-purchase-suggestions.gs'), 'utf8');
const GS_02 = fs.readFileSync(path.join(ROOT, 'src/apps-script/02-web-entrypoints-and-catalog-crud.gs'), 'utf8');

function extractFunc(src, name) {
  const start = src.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Missing function ${name}`);
  const braceStart = src.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`Unbalanced braces for ${name}`);
}

test('runWithSheetBusyRetry_ retries once on Google Sheets concurrency spike and throws real errors immediately', () => {
  let slept = 0;
  const ctx = vm.createContext({
    Utilities: { sleep(ms) { slept += ms; } }
  });
  vm.runInContext(
    [extractFunc(GS_10, 'isSheetsConcurrencyError_'), extractFunc(GS_10, 'runWithSheetBusyRetry_')].join('\n'),
    ctx
  );

  let attempts = 0;
  const ok = ctx.runWithSheetBusyRetry_(() => {
    attempts++;
    if (attempts === 1) throw new Error('Demasiadas invocaciones simultáneas: Hojas de cálculo');
    return 'RECOVERED';
  });
  assert.equal(ok, 'RECOVERED');
  assert.equal(attempts, 2);
  assert.equal(slept, 600);

  let nonBusyAttempts = 0;
  assert.throws(() => {
    ctx.runWithSheetBusyRetry_(() => {
      nonBusyAttempts++;
      throw new Error('Permiso denegado');
    });
  }, /Permiso denegado/);
  assert.equal(nonBusyAttempts, 1);
});

test('10-demand caches catalog list 60s and bumps rev on register/reply; 02 suppresses fake alerts on transient busy errors', () => {
  assert.match(GS_10, /CREATA_CAT_LIST_REV_V1/);
  assert.match(GS_10, /CacheService\.getScriptCache\(\)\.put\(listCacheKey,\s*serialized,\s*60\)/);
  assert.match(GS_10, /runWithSheetBusyRetry_/);
  assert.match(GS_02, /isTransientBusy\s*=\s*\/demasiadas invocaciones simult/);
  assert.match(GS_02, /retryable:\s*true/);
});

test('09-overrides releases LockService before Worker refresh and skips refresh on VCOVP:* piece assignments', () => {
  const gs09 = fs.readFileSync(path.join(ROOT, 'src/apps-script/09-presence-sessions-and-product-overrides.gs'), 'utf8');
  const releaseIdx = gs09.indexOf('lock.releaseLock()');
  const notifyIdx = gs09.indexOf('notifyMcpCatalogRefresh_({ force: true })');
  assert.ok(releaseIdx > 0 && notifyIdx > releaseIdx, 'notifyMcpCatalogRefresh_ must run AFTER lock.releaseLock()');
  assert.match(gs09, /!\/\^VCOVP:\/i\.test\(sku\)\s*&&\s*typeof notifyMcpCatalogRefresh_/);
  assert.match(gs09, /let savedResp = null;/);
});

