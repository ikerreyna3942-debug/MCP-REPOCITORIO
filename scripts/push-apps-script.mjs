#!/usr/bin/env node
/**
 * Automatic Google Apps Script modular deployer via @google/clasp.
 *
 * Pushes the 11 verified modular `.gs` files from `src/apps-script/` directly into
 * your Google Apps Script project using clean sidebar filenames (`01_Config_Auth_Bootstrap`
 * through `11_Kevin_Archive_Sales`), while:
 *   1. Validating zero drift, V8 syntax, and forward/reverse global load safety BEFORE upload.
 *   2. Cloning the remote project into an isolated temporary folder to preserve your exact
 *      remote `appsscript.json` manifest (timezone, webapp config, OAuth scopes) and any `.html` files.
 *   3. Replacing legacy monolithic `Código.gs` + duplicate `z_Parche_Fotos.gs.gs` with the 11
 *      clean modular `.gs` files (or updating ONLY selected modules with `--only 07`).
 *   4. NEVER publishing/deploying automatically — you review in Apps Script and click Implementar.
 *   5. Cleaning up the temporary staging folder automatically when done (zero leftover copies).
 *
 * Usage:
 *   node scripts/push-apps-script.mjs --login                         # 1-time Google OAuth login via clasp
 *   node scripts/push-apps-script.mjs --script-id <SCRIPT_ID>         # Push all 11 modular .gs files
 *   node scripts/push-apps-script.mjs --script-id <ID> --only 07      # Update ONLY module 07 remotely
 *   node scripts/push-apps-script.mjs --script-id <ID> --dry-run      # Preview exact changes without pushing
 *   node scripts/push-apps-script.mjs --dry-run                       # Local pre-flight check only (no clasp)
 *
 * You may also set env var CREATA_APPS_SCRIPT_ID instead of passing --script-id.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { BUNDLES, DEFAULT_ROOT, validateBundleManifest, sha256 } from './build-bundles.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const APPS_SCRIPT_DEPLOY_MAP = [
  {
    order: '01',
    srcFile: '01-config-auth-bootstrap-and-catalog-sync.gs',
    remoteName: '01_Config_Auth_Bootstrap.gs',
    description: 'CONFIG, onOpen, estructura base Sheets y sync catálogo',
  },
  {
    order: '02',
    srcFile: '02-web-entrypoints-and-catalog-crud.gs',
    remoteName: '02_Web_Entrypoints_Crud.gs',
    description: 'doGet, doPost, router de acciones y CRUD catálogo',
  },
  {
    order: '03',
    srcFile: '03-inventory-setup-users-and-invitados.gs',
    remoteName: '03_Inventory_Setup_Users.gs',
    description: 'Setup hojas de inventario, usuarios administrativos e invitados',
  },
  {
    order: '04',
    srcFile: '04-auth-tokens-directory-and-quotes-ledger.gs',
    remoteName: '04_Auth_Tokens_Directory.gs',
    description: 'Tokens de sesión, directorio de asesores, login y libro de cotizaciones',
  },
  {
    order: '05',
    srcFile: '05-erp-wcf-client-submit-quote-and-pdf.gs',
    remoteName: '05_ERP_WCF_Quotes_PDF.gs',
    description: 'Cliente WCF ERP S Mueblería, envío de cotización y descarga PDF',
  },
  {
    order: '06',
    srcFile: '06-erp-inventory-sync-autocomplete-and-clients.gs',
    remoteName: '06_ERP_Inventory_Clients.gs',
    description: 'Sync inventario ERP en vivo, autocompletado de clientes y carga foto',
  },
  {
    order: '07',
    srcFile: '07-fotos-project-a-manager.gs',
    remoteName: '07_Fotos_ProjectA_Manager.gs',
    description: 'Gestor de fotos Proyecto A (reemplaza z_Parche_Fotos.gs.gs)',
  },
  {
    order: '08',
    srcFile: '08-audit-historial-and-seguimiento-sync.gs',
    remoteName: '08_Audit_Historial_Seguimiento.gs',
    description: 'Auditoría, HISTORIAL, seg_get_state y sync seguimiento ERP',
  },
  {
    order: '09',
    srcFile: '09-presence-sessions-and-product-overrides.gs',
    remoteName: '09_Presence_Sessions_Overrides.gs',
    description: 'Presencia en vivo, sesiones activas y overrides de producto',
  },
  {
    order: '10',
    srcFile: '10-demand-and-purchase-suggestions.gs',
    remoteName: '10_Demand_Purchase_Suggestions.gs',
    description: 'Demanda sin stock y sugerencias de compra',
  },
  {
    order: '11',
    srcFile: '11-kevin-archive-and-sales-analysis.gs',
    remoteName: '11_Kevin_Archive_Sales.gs',
    description: 'Corte de resguardo y análisis ejecutivo de no cierre (Kevin)',
  },
];

const SCRIPT_ID_RE = /^[A-Za-z0-9_-]{20,120}$/;

export function isValidScriptId(value) {
  return typeof value === 'string' && SCRIPT_ID_RE.test(value.trim());
}

export function normalizeScriptIdInput(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return '';
  // Allow user to paste either raw Script ID or full Apps Script editor URL
  const urlMatch = txt.match(/script\.google\.com\/(?:u\/\d+\/)?(?:home\/)?projects\/([A-Za-z0-9_-]{20,120})/i);
  if (urlMatch) return urlMatch[1];
  return txt;
}

export function resolveOnlySelectors(onlyArgs, deployMap = APPS_SCRIPT_DEPLOY_MAP) {
  if (!onlyArgs || onlyArgs.length === 0) return deployMap;
  const selected = [];
  const seen = new Set();

  for (const rawToken of onlyArgs) {
    for (const part of String(rawToken).split(',')) {
      const q = part.trim().toLowerCase();
      if (!q) continue;
      const padded = /^\d{1,2}$/.test(q) ? q.padStart(2, '0') : null;
      const matches = deployMap.filter((entry) => {
        if (padded && entry.order === padded) return true;
        return (
          entry.srcFile.toLowerCase().includes(q) ||
          entry.remoteName.toLowerCase().includes(q)
        );
      });
      if (matches.length === 0) {
        throw new Error(`No module matched --only "${part.trim()}". Use 01..11 or a module name.`);
      }
      for (const m of matches) {
        if (!seen.has(m.order)) {
          seen.add(m.order);
          selected.push(m);
        }
      }
    }
  }

  return selected;
}

export function parsePushCliArgs(argv) {
  const opts = {
    scriptId: normalizeScriptIdInput(process.env.CREATA_APPS_SCRIPT_ID || ''),
    login: false,
    dryRun: false,
    only: [],
    rootDir: DEFAULT_ROOT,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--login') {
      opts.login = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--script-id' || arg === '-s') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --script-id');
      }
      opts.scriptId = normalizeScriptIdInput(next);
      i += 1;
    } else if (arg === '--only') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --only (example: --only 07 or --only 04,08)');
      }
      opts.only.push(next);
      i += 1;
    } else if (arg === '--root') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --root');
      }
      opts.rootDir = path.resolve(next);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return opts;
}

export function validateAppsScriptSources(rootDir = DEFAULT_ROOT) {
  const appsBundle = BUNDLES.find((b) => b.id === 'apps-script');
  if (!appsBundle) {
    throw new Error('apps-script bundle is not declared in scripts/build-bundles.mjs');
  }

  const mapFiles = APPS_SCRIPT_DEPLOY_MAP.map((m) => m.srcFile);
  if (
    mapFiles.length !== appsBundle.modules.length ||
    mapFiles.some((f, idx) => f !== appsBundle.modules[idx])
  ) {
    throw new Error('APPS_SCRIPT_DEPLOY_MAP does not match BUNDLES[apps-script].modules 1:1');
  }

  const manifestCheck = validateBundleManifest(appsBundle, rootDir);
  if (!manifestCheck.ok) {
    throw new Error(`Apps Script manifest check failed:\n${manifestCheck.errors.join('\n')}`);
  }

  // Verify standalone V8 syntax + multi-file global load safety in forward and reverse order
  const srcRoot = path.join(rootDir, appsBundle.srcDir);
  const filesWithContent = APPS_SCRIPT_DEPLOY_MAP.map((entry) => {
    const fullPath = path.join(srcRoot, entry.srcFile);
    const content = fs.readFileSync(fullPath, 'utf8');
    new vm.Script(content, { filename: `${appsBundle.srcDir}/${entry.srcFile}` });
    return {
      ...entry,
      fullPath,
      content,
      bytes: Buffer.byteLength(content, 'utf8'),
      sha256: sha256(content),
    };
  });

  for (const order of [filesWithContent, [...filesWithContent].reverse()]) {
    const ctx = vm.createContext({});
    for (const item of order) {
      vm.runInContext(item.content, ctx, { filename: item.remoteName });
    }
    if (typeof ctx.doGet !== 'function' || typeof ctx.doPost !== 'function') {
      throw new Error('Validated Apps Script modules must declare global doGet() and doPost()');
    }
  }

  return filesWithContent;
}

/**
 * Prepares an already-cloned clasp staging directory for upload:
 * - Preserves `appsscript.json`, `.clasp.json`, and any `.html` files from remote.
 * - In full sync mode (`isPartial === false`): removes all existing `.js`/`.gs` files
 *   (including monolithic `Código.gs` and legacy `z_Parche_Fotos.gs.gs`) and writes all 11 `.gs` modules.
 * - In `--only` mode (`isPartial === true`): replaces ONLY the matching module files
 *   (clearing both `.js` and `.gs` variants of the same basename) while leaving all other remote files untouched.
 */
export function stageClaspDirectory(stagingDir, selectedModules, { isPartial = false } = {}) {
  const manifestPath = path.join(stagingDir, 'appsscript.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      `Cloned staging directory is missing appsscript.json (${stagingDir}). Aborting to protect remote manifest.`
    );
  }

  const beforeFiles = fs
    .readdirSync(stagingDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .sort();

  const removed = [];
  const preserved = [];

  if (!isPartial) {
    for (const name of beforeFiles) {
      if (name === 'appsscript.json' || name === '.clasp.json' || name === '.claspignore') {
        preserved.push(name);
        continue;
      }
      const lower = name.toLowerCase();
      if (lower.endsWith('.js') || lower.endsWith('.gs')) {
        fs.rmSync(path.join(stagingDir, name));
        removed.push(name);
      } else {
        preserved.push(name);
      }
    }
  } else {
    const targetBasenames = new Set(
      selectedModules.map((m) => m.remoteName.replace(/\.(gs|js)$/i, '').toLowerCase())
    );
    for (const name of beforeFiles) {
      const lower = name.toLowerCase();
      const base = lower.replace(/\.(gs|js)$/i, '');
      if ((lower.endsWith('.js') || lower.endsWith('.gs')) && targetBasenames.has(base)) {
        fs.rmSync(path.join(stagingDir, name));
        removed.push(name);
      } else {
        preserved.push(name);
      }
    }
  }

  const written = [];
  for (const mod of selectedModules) {
    const dest = path.join(stagingDir, mod.remoteName);
    fs.writeFileSync(dest, mod.content, 'utf8');
    written.push(mod.remoteName);
  }

  // Ensure .clasp.json supports .gs extensions cleanly across clasp v2 & v3
  const claspJsonPath = path.join(stagingDir, '.clasp.json');
  if (fs.existsSync(claspJsonPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(claspJsonPath, 'utf8'));
      cfg.scriptExtensions = ['.gs', '.js'];
      fs.writeFileSync(claspJsonPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
    } catch {
      // Keep original .clasp.json if non-standard
    }
  }

  return {
    beforeFiles,
    removed: removed.sort(),
    preserved: preserved.sort(),
    written: written.sort(),
  };
}

function runClasp(args, { cwd = DEFAULT_ROOT, inherit = false } = {}) {
  const isWin = process.platform === 'win32';
  const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : 'npx';
  const fullArgs = isWin
    ? ['/d', '/c', 'npx', '-y', '@google/clasp', ...args]
    : ['-y', '@google/clasp', ...args];
  const res = spawnSync(cmd, fullArgs, {
    cwd,
    encoding: 'utf8',
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  return {
    status: typeof res.status === 'number' ? res.status : 1,
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || ''),
    error: res.error || null,
  };
}

function hasClaspLogin() {
  const rcPath = path.join(os.homedir(), '.clasprc.json');
  try {
    return fs.statSync(rcPath).size > 0;
  } catch {
    return false;
  }
}

function printFriendlyClaspError(combinedOutput) {
  if (/User has not enabled the Apps Script API/i.test(combinedOutput)) {
    console.error('\nERROR: La API de Google Apps Script está desactivada en tu cuenta.');
    console.error('Actívala en 1 clic aquí: https://script.google.com/home/usersettings');
    console.error('Espera 15 segundos y vuelve a ejecutar el comando.');
    return;
  }
  if (/not logged in|invalid_grant|No credentials|clasprc/i.test(combinedOutput)) {
    console.error('\nERROR: No hay sesión activa de clasp en esta computadora.');
    console.error('Inicia sesión primero con:');
    console.error('  node scripts/push-apps-script.mjs --login');
    return;
  }
  if (/404|Requested entity was not found|PERMISSION_DENIED/i.test(combinedOutput)) {
    console.error('\nERROR: No se encontró el Script ID o tu cuenta de Google no tiene permiso de edición.');
    console.error('Verifica el Script ID en Apps Script -> ⚙️ Configuración del proyecto -> ID de la secuencia de comandos.');
  }
}

function printHelp() {
  console.log(`
CREATA Muebles — Despliegue Modular Automático a Google Apps Script (clasp)

Uso:
  node scripts/push-apps-script.mjs --login
      Inicia sesión 1 sola vez con tu cuenta de Google en clasp.

  node scripts/push-apps-script.mjs --script-id <SCRIPT_ID>
      Sube los 11 archivos modulares de src/apps-script/ a tu proyecto de Apps Script,
      conservando tu appsscript.json intacto y limpiando Código.gs + z_Parche_Fotos.gs.gs.
      NO publica automáticamente: tú haces clic en Implementar -> Nueva versión.

  node scripts/push-apps-script.mjs --script-id <SCRIPT_ID> --only 07
      Actualiza ÚNICAMENTE el módulo indicado (ej. 07 o 04,08) sin tocar los demás.

  node scripts/push-apps-script.mjs --script-id <SCRIPT_ID> --dry-run
      Muestra qué archivos se eliminarían/subirían SIN modificar Google Apps Script.

  node scripts/push-apps-script.mjs --dry-run
      Valida localmente los 11 módulos en V8 sin conectarse a clasp.

Tip: Puedes pegar el Script ID directo o la URL completa del editor de Apps Script.
También puedes definir la variable de entorno CREATA_APPS_SCRIPT_ID.
`.trim());
}

async function promptForScriptIdIfInteractive() {
  if (!process.stdin.isTTY) return '';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(
      'Pega tu Script ID (o la URL de script.google.com/home/projects/...): '
    );
    return normalizeScriptIdInput(answer);
  } finally {
    rl.close();
  }
}

async function runCli(argv) {
  let opts;
  try {
    opts = parsePushCliArgs(argv);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(2);
  }

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  if (opts.login) {
    console.log('Abriendo inicio de sesión oficial de Google Apps Script (clasp)...');
    const loginRes = runClasp(['login'], { cwd: opts.rootDir, inherit: true });
    process.exit(loginRes.status);
  }

  // Step 1: Always validate all 11 source modules locally first
  let allModules;
  let selectedModules;
  try {
    allModules = validateAppsScriptSources(opts.rootDir);
    selectedModules = resolveOnlySelectors(opts.only, allModules);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }

  const isPartial = opts.only.length > 0;
  console.log(
    `VALIDACIÓN OK: ${allModules.length} módulos en src/apps-script/ verificados en V8 (orden normal e inverso, 0 colisiones).`
  );

  // Local dry-run without scriptId
  if (opts.dryRun && !opts.scriptId) {
    console.log(`\n[DRY-RUN LOCAL] Módulos listos (${selectedModules.length}):`);
    for (const m of selectedModules) {
      console.log(`  ${m.order} -> ${m.remoteName} (${m.bytes} bytes) <- src/apps-script/${m.srcFile}`);
    }
    console.log('\nPara subirlos a tu Google Apps Script ejecuta:');
    console.log('  1) node scripts/push-apps-script.mjs --login');
    console.log('  2) node scripts/push-apps-script.mjs --script-id <TU_SCRIPT_ID>');
    process.exit(0);
  }

  let scriptId = opts.scriptId;
  if (!scriptId) {
    scriptId = await promptForScriptIdIfInteractive();
  }
  if (!isValidScriptId(scriptId)) {
    console.error(
      'ERROR: Script ID inválido o faltante. Pasa --script-id <ID> (obtenlo en Apps Script -> ⚙️ Configuración del proyecto).'
    );
    process.exit(2);
  }

  if (!hasClaspLogin()) {
    console.error('No se detectó sesión de clasp (~/.clasprc.json).');
    console.error('Ejecuta primero: node scripts/push-apps-script.mjs --login');
    process.exit(1);
  }

  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creata-clasp-push-'));
  try {
    console.log(`\n1/3 Clonando configuración actual de Apps Script (${scriptId}) en carpeta temporal...`);
    const cloneRes = runClasp(['clone', scriptId], { cwd: stagingDir });
    if (cloneRes.status !== 0) {
      const combined = `${cloneRes.stdout}\n${cloneRes.stderr}`.trim();
      console.error(combined || 'clasp clone falló.');
      printFriendlyClaspError(combined);
      process.exit(1);
    }

    console.log('2/3 Preparando archivos modulares (conservando appsscript.json intacto)...');
    const summary = stageClaspDirectory(stagingDir, selectedModules, { isPartial });

    console.log(`  - Conservados del servidor: ${summary.preserved.join(', ') || '(ninguno)'}`);
    console.log(`  - Reemplazados/limpiados:   ${summary.removed.join(', ') || '(ninguno)'}`);
    console.log(`  - Archivos a subir (${summary.written.length}):`);
    for (const name of summary.written) {
      console.log(`      + ${name}`);
    }

    if (opts.dryRun) {
      console.log('\n[DRY-RUN] No se realizó ningún cambio en Google Apps Script.');
      process.exit(0);
    }

    console.log('\n3/3 Subiendo archivos a Google Apps Script (clasp push --force)...');
    const pushRes = runClasp(['push', '--force'], { cwd: stagingDir });
    if (pushRes.stdout.trim()) console.log(pushRes.stdout.trim());
    if (pushRes.status !== 0) {
      const combined = `${pushRes.stdout}\n${pushRes.stderr}`.trim();
      if (pushRes.stderr.trim()) console.error(pushRes.stderr.trim());
      printFriendlyClaspError(combined);
      process.exit(1);
    }

    console.log('\nLISTO: Los archivos modulares ya están creados y guardados en tu proyecto de Google Apps Script.');
    console.log('Siguiente paso (solo tú):');
    console.log(`  1. Abre: https://script.google.com/home/projects/${scriptId}/edit`);
    console.log('  2. Verifica en la barra izquierda los 11 archivos 01_.. a 11_.. (sin Código.gs ni z_Parche_Fotos.gs.gs).');
    console.log('  3. Clic en Implementar -> Gestionar implementaciones -> lápiz (Editar) -> Nueva versión -> Implementar.');
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    console.log('(Carpeta temporal de envío eliminada automáticamente.)');
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  runCli(process.argv.slice(2));
}
