import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const GS_05 = fs.readFileSync(path.join(ROOT, 'src/apps-script/05-erp-wcf-client-submit-quote-and-pdf.gs'), 'utf8');
const GS_06 = fs.readFileSync(path.join(ROOT, 'src/apps-script/06-erp-inventory-sync-autocomplete-and-clients.gs'), 'utf8');
const GS_08 = fs.readFileSync(path.join(ROOT, 'src/apps-script/08-audit-historial-and-seguimiento-sync.gs'), 'utf8');
const FOTOS_01 = fs.readFileSync(path.join(ROOT, 'src/fotos/01-core-state-live-poll-and-api.js'), 'utf8');
const FOTOS_07 = fs.readFileSync(path.join(ROOT, 'src/fotos/07-visual-covers-fabrics-woods-and-bootstrap.js'), 'utf8');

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

test('extractWcfFaultDetail_ parses SOAP 1.2 Reason/Text and redacts credentials', () => {
  const ctx = vm.createContext({});
  vm.runInContext(
    [
      extractFunc(GS_05, 'decodeXmlEntities_'),
      extractFunc(GS_05, 'extractXmlTag_'),
      extractFunc(GS_05, 'extractWcfFaultDetail_')
    ].join('\n'),
    ctx
  );

  const soap12 =
    '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:a="http://www.w3.org/2005/08/addressing">' +
    '<s:Header><a:Action s:mustUnderstand="1">http://schemas.microsoft.com/net/2005/12/windowscommunicationfoundation/dispatcher/fault</a:Action></s:Header>' +
    '<s:Body><s:Fault><s:Code><s:Value>s:Receiver</s:Value></s:Code>' +
    '<s:Reason><s:Text xml:lang="es-MX">Error SQL Timeout &amp; Bearer eyJhbGciOiJIUzI1NiJ9.abc123 <ClaveServicio>super_secret_token_99</ClaveServicio> pass=MiClaveSecreta123</s:Text></s:Reason>' +
    '</s:Fault></s:Body></s:Envelope>';

  const out = ctx.extractWcfFaultDetail_(soap12, ['MiClaveSecreta123', 'super_secret_token_99']);
  assert.match(out, /Error SQL Timeout &/i);
  assert.doesNotMatch(out, /eyJhbGciOiJIUzI1NiJ9/);
  assert.doesNotMatch(out, /super_secret_token_99/);
  assert.doesNotMatch(out, /MiClaveSecreta123/);
  assert.doesNotMatch(out, /<s:Envelope/i);
  assert.match(out, /Bearer \[REDACTED\]/);
});

test('analizarCausaFalloCodigo_ classifies stripped WCF HTTP 500 faults cleanly', () => {
  const ctx = vm.createContext({});
  vm.runInContext(extractFunc(GS_08, 'analizarCausaFalloCodigo_'), ctx);
  const res = ctx.analizarCausaFalloCodigo_(
    'Error WCF S Mueblería (ObtenerProductosInventariosSucursalesTodos): HTTP 500 - Internal Service Error',
    'AppsScript · sincronizarInventarioEnVivoDesdeERP',
    'sync_erp'
  );
  assert.match(res, /WCF SOAP 1\.2/i);
});

test('06-erp throttles non-originDown HTTP 500 failures for 30 min and resets keys on recovery', () => {
  assert.match(GS_06, /CREATA_ERP_SYNC_FAIL_LOGGED_V1/);
  assert.match(GS_06, /ccFail\.put\('CREATA_ERP_SYNC_FAIL_LOGGED_V1',\s*failSig,\s*1800\)/);
  assert.match(GS_06, /CREATA_ERP_ORIGIN_DOWN_LOGGED_V1',\s*'CREATA_ERP_SYNC_FAIL_LOGGED_V1'/);
});

test('src/fotos tries public Worker GET first and falls back cleanly to Apps Script', () => {
  assert.match(FOTOS_01, /\/api\/v1\/public\/photos\?w=/);
  assert.match(FOTOS_01, /\/api\/v1\/public\/assets/);
  assert.match(FOTOS_01, /fetchMcpPublicPhotosFromWorker/);
  assert.match(FOTOS_01, /fetchMcpPublicAssetsFromWorker/);
  assert.match(FOTOS_07, /fetchMcpPublicAssetsFromWorker\(cat,\s*page,\s*200,\s*900,\s*9500\)/);
  assert.match(FOTOS_07, /workerDisabled\s*=\s*true/);
  assert.doesNotMatch(FOTOS_01, /X-API-Key/i);
  assert.doesNotMatch(FOTOS_07, /X-API-Key/i);
});
