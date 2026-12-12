  const SHEET_SEG_ID = '1_XBmM6WPJ2kI89RvzPO7JchHu_xL1zSnssUfUHRQ-cg';
  const SHEET_INV_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const CANONICAL_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwWdasvfk3W5FJVZvbEylibYXFxGAr0W4zVb3dq-ws0BqStyiSYQ8oZWLqOPagQBrxv/exec';

  const INV_SESSION_KEY = 'creata_inv_advisor_session_v1';
  const APP_QUOTES_BRIDGE_KEY = 'creata_live_app_quotes_bridge_v1';
  const SEG_CLOSURES_CACHE_KEY = 'creata_seg_closures_v1';
  const SEG_PHONES_CACHE_KEY = 'creata_seg_phones_v1';
  const SEG_CONTACTED_CACHE_KEY = 'creata_seg_contacted_v1';
  const SEG_AUDIT_CACHE_KEY = 'creata_seg_audit_v1';
  const SEG_DIRECTORY_CACHE_KEY = 'creata_seg_dir_cache_v1';
  const SEG_LIVE_SNAPSHOT_KEY = 'creata_seg_live_snapshot_v1';
  const SEG_OFFLINE_OUTBOX_KEY = 'creata_seg_offline_outbox_v1';
  const SEG_UI_CHECKPOINT_KEY = 'creata_seg_ui_checkpoint_v1';

  const POLL_INTERVAL_MS = 60000;

  const SUCURSAL_RULES = {
    'PLAYA': {
      label: 'Playa del Carmen',
      erp_cotizacion_sucursal: 'CREATA LIVING PLAYA',
      cedis: 'CEDIS',
      tienda: 'CREATA LIVING PLAYA',
      descripcion_regla: 'CEDIS + Tienda Playa del Carmen'
    },
    'COLOSIO': {
      label: 'Colosio',
      erp_cotizacion_sucursal: 'CREATA LIVING COLOSIO',
      cedis: 'CEDIS',
      tienda: 'CREATA LIVING COLOSIO',
      descripcion_regla: 'CEDIS + Tienda Colosio'
    },
    'PUERTO CANCUN': {
      label: 'Puerto Cancún (PTC)',
      erp_cotizacion_sucursal: 'CREATA PUERTO CANCUN',
      cedis: 'CEDIS',
      tienda: 'CREATA PUERTO CANCUN',
      descripcion_regla: 'CEDIS + Tienda Puerto Cancún'
    },
    'CASA CREATA': {
      label: 'Casa Creata',
      erp_cotizacion_sucursal: 'CASA CREATA BONAMPAK',
      cedis: 'CEDIS',
      tienda: 'CASA CREATA BONAMPAK',
      descripcion_regla: 'CEDIS + Tienda Casa Creata'
    },
    'PROYECTOS': {
      label: 'Proyectos',
      erp_cotizacion_sucursal: 'PROYECTOS ANIPA INTERIOR',
      cedis: 'CEDIS',
      tienda: null,
      descripcion_regla: 'Solo CEDIS'
    }
  };

  let mounted = false;
  let rootEl = null;
  let mountOpts = {};
  let _segUiCheckpointRestoredOnce = false;
  let _segRestoringCheckpoint = false;
  let _pendingSegCheckpointRestore = null;
  let _segFlushingOutbox = false;
  let _segFetchSeq = 0;
  let _segDeltaVersion = 0;
  let _segDeltaInvVersion = '';
  let _segRowWatermarks = { cotCreata: 0, cotArchivadas: 0, cotVivo: 0, cierres: 0, histMov: 0, histSeg: 0 };
  let _segDeltaUnsupported = false;
  let _segDirCacheMem = null;
  let _segDirFetchedAt = 0;
  const SEG_DIR_TTL_MS = 30 * 60 * 1000;

  let pollIntervalId = null;
  let scrollTimer = null;
  let toastTimer = null;
  let searchDebounceTimer = null;
  let _segPrevSearchNonEmpty = false;

  let boundHandlers = null;

  function notifySegBackStatePush(reason) {
    try {
      if (mountOpts && typeof mountOpts.onBackStatePush === 'function') {
        mountOpts.onBackStatePush(reason || 'seg_state');
      }
    } catch (e) {}
  }

  let APP_STATE = {
    user: null,
    quotes: [],
    rawPartidas: [],
    sucursales: SUCURSAL_RULES,
    advisors: [],
    directoryRecords: [],
    inventoryBySku: {},
    inventoryByName: {},
    closures: {},
    auditLogs: [],
    appCreatedFolios: [],
    config: {
      DIAS_SEGUIMIENTO: 3,
      UMBRAL_CAIDA_PORCENTAJE: 30,
      UMBRAL_PIEZAS_CRITICO: 5,
      ALERTA_SOLO_PISO: 'SI'
    },
    last_erp_sync: 'En vivo'
  };

  let ACTIVE_VIEW_MODE = 'ACTIVAS';
  let ACTIVE_MODAL_QUOTE = null;
  let ACTIVE_RECIPIENT = 'CLIENTE';
  let ACTIVE_MODAL_TPL_KEY = 'EMOCIONAL';
  let SELECTED_ITEMS_SET = new Set();
  let ACTIVE_CLOSE_FOLIO = null;
  let ACTIVE_CLOSE_STATUS = 'GANADA';

  let AUDIT_STATE = {
    activeTab: 'LOGINS',
    logs: []
  };

  // ============================================================================
  // UTILIDADES GENERALES Y SELECTOR AISLADO
  // ============================================================================
  function $(id) {
    return rootEl ? rootEl.querySelector('#' + id) : null;
  }

  function cleanStr(v) {
    return v === null || v === undefined ? '' : String(v).trim();
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(txt) {
    return cleanStr(txt)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeEmail(raw) {
    return cleanStr(raw).toLowerCase().replace(/,/g, '.');
  }

  function cleanPhone(val) {
    const digits = cleanStr(val).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('52')) return digits.slice(2);
    if (digits.length >= 10) return digits.slice(-10);
    return '';
  }

  function extractDriveFileId(raw) {
    const s = cleanStr(raw);
    if (!s) return '';
    const m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    return m ? m[1] : '';
  }

  function resolveProductPhoto(raw) {
    const s = cleanStr(raw);
    if (!s) return { driveId: '', thumbUrl: '', fullUrl: '' };
    const fid = extractDriveFileId(s);
    if (fid) {
      return {
        driveId: fid,
        thumbUrl: `https://lh3.googleusercontent.com/d/${fid}=w400`,
        fullUrl: `https://lh3.googleusercontent.com/d/${fid}=w1000`
      };
    }
    if (/^https?:\/\//i.test(s) || s.startsWith('data:image/')) {
      return { driveId: '', thumbUrl: s, fullUrl: s };
    }
    return { driveId: '', thumbUrl: '', fullUrl: '' };
  }

  function getItemPhotoMeta(it) {
    if (!it) return { driveId: '', thumbUrl: '', fullUrl: '' };
    const directUrl = cleanStr(it.Foto_Url || it.fotoUrl || it.photoUrl);
    const directThumb = cleanStr(it.Foto_Thumb || it.fotoThumb);
    const directId = cleanStr(it.Foto_Drive_Id || it.fotoId || extractDriveFileId(directUrl));
    if (directUrl) {
      return {
        driveId: directId,
        thumbUrl: directThumb || (directId ? `https://lh3.googleusercontent.com/d/${directId}=w400` : directUrl),
        fullUrl: directId ? `https://lh3.googleusercontent.com/d/${directId}=w1000` : directUrl
      };
    }
    const sku = cleanStr(it.Clave_Producto || it.sku).toUpperCase();
    const bySku = sku ? APP_STATE.inventoryBySku[sku] : null;
    if (bySku && (bySku.fotoUrl || bySku.fotoRaw)) {
      const p = bySku.fotoUrl
        ? { driveId: bySku.fotoId || '', thumbUrl: bySku.fotoThumb || bySku.fotoUrl, fullUrl: bySku.fotoUrl }
        : resolveProductPhoto(bySku.fotoRaw);
      if (p.fullUrl) return p;
    }
    const nNorm = normalizeText(it.Nombre_Producto || it.name);
    const byName = nNorm ? APP_STATE.inventoryByName[nNorm] : null;
    if (byName && (byName.fotoUrl || byName.fotoRaw)) {
      const p = byName.fotoUrl
        ? { driveId: byName.fotoId || '', thumbUrl: byName.fotoThumb || byName.fotoUrl, fullUrl: byName.fotoUrl }
        : resolveProductPhoto(byName.fotoRaw);
      if (p.fullUrl) return p;
    }
    return { driveId: '', thumbUrl: '', fullUrl: '' };
  }

  function formatNowStr(includeSeconds) {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return includeSeconds ? `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}` : `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  }

  function isErpStatusClosed(statusRaw) {
    const s = normalizeText(statusRaw || '').toUpperCase();
    if (!s) return false;
    return /(VENDID|FACTURAD|PEDIDO|CERRAD|CANCELAD|ANULAD|RECHAZAD|CONCRETAD|CONVERTID)/.test(s);
  }

  function resolveAutoClosureFromErpStatus(statusRaw) {
    const s = normalizeText(statusRaw || '').toUpperCase();
    if (!isErpStatusClosed(s)) return null;
    if (/(CANCELAD|ANULAD|RECHAZAD)/.test(s)) {
      return {
        Estatus_Cierre: 'CANCELADA',
        Motivo_Cierre: `Cancelada en S Mueblería (${cleanStr(statusRaw) || 'Cancelada'})`,
        Archivo_Origen: 'ERP'
      };
    }
    return {
      Estatus_Cierre: 'GANADA',
      Motivo_Cierre: `Venta concretada en S Mueblería (${cleanStr(statusRaw) || 'Vendido'})`,
      Archivo_Origen: 'ERP'
    };
  }

  function parseCsvSimple(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (i + 1 < text.length && text[i + 1] === '"') { cur += '"'; i++; }
          else inQ = false;
        } else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\r') {
        if (i + 1 < text.length && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else if (ch === '\n') {
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += ch;
    }
    if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
    return rows;
  }

  async function fetchSheetCsv(sheetId, sheetName, rangeOpt) {
    const rangeParam = rangeOpt ? `&range=${encodeURIComponent(rangeOpt)}` : '';
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}${rangeParam}&_t=${Date.now()}`;
    try {
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp || !resp.ok) return [];
      const txt = await resp.text();
      if (!txt || txt.trim().startsWith('<')) return [];
      return parseCsvSimple(txt);
    } catch (e) {
      return [];
    }
  }

  function getWebAppUrl() {
    // P0-02: usar siempre CANONICAL_WEBAPP_URL para evitar desvío de credenciales/acciones
    return CANONICAL_WEBAPP_URL;
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJsonStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  const SEG_PRESENCE_DEVICE_KEY = 'creata_inv_presence_dev_v1';
  let _segLastHeartbeatMs = 0;

  function getSegPresenceDeviceId() {
    try {
      let id = localStorage.getItem(SEG_PRESENCE_DEVICE_KEY);
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(SEG_PRESENCE_DEVICE_KEY, id);
      }
      return id;
    } catch (e) {
      return 'dev_mem_seg';
    }
  }

  function persistSegRenewedToken(newToken) {
    const tok = cleanStr(newToken);
    if (!tok) return;
    if (APP_STATE.user) APP_STATE.user.authToken = tok;
    const targetEmail = normalizeEmail((APP_STATE.user && APP_STATE.user.correo) || '');
    if (!targetEmail) return;
    const keys = [INV_SESSION_KEY, 'creata_private_kevin_fotos_v1', 'creata_private_kevin_hist_v1'];
    for (let i = 0; i < keys.length; i++) {
      const obj = readJsonStorage(keys[i], null);
      if (obj && normalizeEmail(obj.correo) === targetEmail) {
        obj.authToken = tok;
        writeJsonStorage(keys[i], obj);
      }
    }
  }

  async function callWebAppPost(payload, timeoutMs, opts) {
    const targetUrl = getWebAppUrl();
    const invSess = readJsonStorage(INV_SESSION_KEY, null) || {};
    const token = cleanStr((APP_STATE.user && APP_STATE.user.authToken) || invSess.authToken || '');
    const email = normalizeEmail((APP_STATE.user && APP_STATE.user.correo) || invSess.correo || '');
    const enriched = Object.assign(
      { authToken: token, advisorEmail: email },
      payload || {}
    );

    const useKeepalive = Boolean(opts && opts.keepalive);
    const controller = (!useKeepalive && typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 10000) : null;
    try {
      const fetchOpts = {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(enriched)
      };
      if (useKeepalive) fetchOpts.keepalive = true;
      if (controller) fetchOpts.signal = controller.signal;
      const resp = await fetch(targetUrl, fetchOpts);
      if (!resp || !resp.ok) return { ok: false, unavailable: true };
      const json = await resp.json();
      if (json && json.renewedAuthToken) persistSegRenewedToken(json.renewedAuthToken);
      return json || { ok: false, unavailable: true };
    } catch (e) {
      return { ok: false, unavailable: true, error: String(e) };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function sendSegPresenceHeartbeat(forceNow) {
    if (!mounted || !APP_STATE.user || !cleanStr(APP_STATE.user.correo)) return;
    if (global.CreataGuard && (global.CreataGuard.blocked || global.CreataGuard.isBlocked)) return;
    const now = Date.now();
    if (!forceNow && (now - _segLastHeartbeatMs) < 45000) return;
    if (!forceNow && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const invSess = readJsonStorage(INV_SESSION_KEY, null) || {};
    const token = cleanStr(APP_STATE.user.authToken || invSess.authToken || '');
    if (!token) return;
    _segLastHeartbeatMs = now;
    callWebAppPost({
      action: 'inv_presence_heartbeat',
      authToken: token,
      advisorEmail: APP_STATE.user.correo,
      correo: APP_STATE.user.correo,
      nombre: APP_STATE.user.nombre || APP_STATE.user.correo,
      puesto: APP_STATE.user.puesto || '',
      sheetTab: cleanStr(APP_STATE.user.sheet_tab || invSess.sheetTab || ''),
      erpStore: cleanStr(APP_STATE.user.sucursal_label || invSess.erpStore || APP_STATE.user.sucursal || ''),
      deviceId: getSegPresenceDeviceId(),
      vista: 'seguimiento',
      view: 'seguimiento',
      page: 'seguimiento'
    }, 8000).then(hbRes => {
      if (hbRes && hbRes.sessionRevoked === true && typeof global.logoutAdvisorSession === 'function') {
        global.logoutAdvisorSession();
      }
    }).catch(() => {});
  }

  function applySilentImageProtection(target) {
    try {
      if (global.CreataGuard && typeof global.CreataGuard.protectImages === 'function' && target) {
        global.CreataGuard.protectImages(target);
      }
    } catch (e) {}
  }

  // ============================================================================
  // ROLES, SUCURSALES Y ADOPCIÓN DE SESIÓN (CERO RE-LOGIN, CERO SECRETOS)
  // ============================================================================
  function mapTabToBranchKey(tabOrBranch) {
    const u = normalizeText(tabOrBranch);
    if (u.includes('ADMINISTRATIV') || u === 'TODAS' || u === 'ADMIN') return 'TODAS';
    if (u.includes('PLAYA') || u === 'PL') return 'PLAYA';
    if (u.includes('COLOSIO') || u.includes('COLOCIO') || u.includes('OUTLET') || u === 'DTC' || u === 'OUT') return 'COLOSIO';
    if (u.includes('PTC') || u.includes('PUERTO')) return 'PUERTO CANCUN';
    if (u.includes('CASA') || u === 'CCB') return 'CASA CREATA';
    if (u.includes('PROYECTO') || u === 'PRO') return 'PROYECTOS';
    return 'PROYECTOS';
  }

  function getBranchLabel(branchKey) {
    if (branchKey === 'TODAS') return 'Todas';
    return (SUCURSAL_RULES[branchKey] && SUCURSAL_RULES[branchKey].label) || branchKey;
  }

  function isMasterExecutive(correo, puesto, sucursal) {
    const c = normalizeEmail(correo);
    const p = normalizeText(puesto);
    const s = normalizeText(sucursal);
    if (['kevin.reyna@grupoanipa.com', 'santiago.torres@grupoanipa.com'].includes(c)) {
      return true;
    }
    if (s.includes('ADMINISTRATIV') || s === 'TODAS') return true;
    if (['DIRECCION', 'DIRECTOR', 'ADMINISTRADOR', 'GERENCIA GENERAL', 'GERENTE COMERCIAL', 'IMPLEMENTACION'].some(k => p.includes(k))) {
      if (!p.includes('PROYECTOS')) return true;
    }
    return false;
  }

  function isGerenteRole(puesto, isMaster) {
    if (isMaster) return true;
    const p = normalizeText(puesto);
    return ['GERENTE', 'COORDINADOR', 'ENCARGAD', 'LIDER', 'JEFE', 'DIRECT'].some(k => p.includes(k));
  }

  function isKevinReyna(user) {
    if (!user) return false;
    const c = normalizeEmail(user.correo);
    return c === 'kevin.reyna@grupoanipa.com';
  }

  function isGuestSession(s) {
    if (!s || typeof s !== 'object') return true;
    if (s.isGuest || s.soloLectura || s.viewOnly) return true;
    const tab = cleanStr(s.sheetTab || s.branchKey || s.sucursal).toUpperCase();
    if (tab === 'INVITADOS' || tab === 'SOLO LECTURA') return true;
    return !normalizeEmail(s.correo);
  }

  function adoptSessionSync(rawSession) {
    const s = (rawSession && typeof rawSession === 'object')
      ? rawSession
      : readJsonStorage(INV_SESSION_KEY, null);
    if (!s || isGuestSession(s)) return null;

    const correo = normalizeEmail(s.correo);
    const puesto = cleanStr(s.puesto) || 'Asesor Interiorista';
    const rawBranch = cleanStr(s.sheetTab || s.erpStore || s.branchKey || s.sucursal);
    const forcedAdvisor = Boolean(s.forceAdvisorPreview === true);
    const isMaster = forcedAdvisor
      ? false
      : Boolean(s.isAdmin || s.is_master || s.es_admin || isMasterExecutive(correo, puesto, rawBranch));
    // P1-07: verificar permiso VER_SEGUIMIENTO antes de montar el módulo
    if (isMaster && s.adminPermissions && s.adminPermissions.seguimiento === false) return null;
    if (!isMaster && s.userPermissions && s.userPermissions.seguimiento === false) return null;

    const allBranches = forcedAdvisor
      ? [mapTabToBranchKey(rawBranch)]
      : (Array.isArray(s.allLocations) && s.allLocations.length
        ? Array.from(new Set(s.allLocations.map(l => mapTabToBranchKey((l && (l.sheetTab || l.erpStore)) || '')).filter(b => b && b !== 'TODAS')))
        : (Array.isArray(s.all_branches) && s.all_branches.length
          ? s.all_branches.map(mapTabToBranchKey).filter(b => b && b !== 'TODAS')
          : (isMaster ? [] : [mapTabToBranchKey(rawBranch)])));
    const primaryBranch = isMaster ? 'TODAS' : (mapTabToBranchKey(rawBranch) || allBranches[0] || 'PROYECTOS');
    // P1-07: tener múltiples tiendas asignadas NO promueve automáticamente a Gerente
    const esGerente = forcedAdvisor
      ? false
      : Boolean(s.isManager || s.es_gerente || isMaster || isGerenteRole(puesto, isMaster));

    return {
      nombre: cleanStr(s.nombre) || correo,
      correo,
      telefono: cleanPhone(s.telefono || ''),
      sucursal: primaryBranch,
      sucursal_label: isMaster
        ? 'Todas'
        : (allBranches.length > 1 ? allBranches.map(getBranchLabel).join(' / ') : (cleanStr(s.branchLabel) || getBranchLabel(primaryBranch))),
      all_branches: allBranches,
      puesto,
      sheet_tab: cleanStr(s.sheetTab || s.sheet_tab) || primaryBranch,
      es_gerente: esGerente,
      es_admin: isMaster,
      is_master: isMaster,
      force_advisor_preview: forcedAdvisor,
      authToken: cleanStr(s.authToken || ''),
      debe_cambiar_password: false
    };
  }

  function buildSegDirectoryFromApiUsers(apiUsers) {
    if (!Array.isArray(apiUsers) || !apiUsers.length) return [];
    const out = [];
    for (const u of apiUsers) {
      if (!u) continue;
      const correo = normalizeEmail(u.correo);
      const nombre = cleanStr(u.nombre);
      if (!correo || !correo.includes('@') || !nombre) continue;
      if (u.isGuest || u.is_guest || u.soloLectura) continue;
      const puesto = cleanStr(u.puesto) || 'Asesor Interiorista';
      const isAdmin = !!(u.isAdmin || u.is_admin || u.es_admin || u.is_master);
      const esGerente = isGerenteRole(puesto, isAdmin);
      const rawBranch = cleanStr(u.sucursal || u.branchKey || u.erpStore || u.sheetTab || u.sheet_tab);
      const sucursal = isAdmin ? 'TODAS' : (mapTabToBranchKey(rawBranch) || 'PROYECTOS');
      out.push({
        source: 'API',
        sheet_tab: cleanStr(u.sheetTab || u.sheet_tab) || (isAdmin ? 'CUENTAS ADMINISTRATIVAS' : sucursal),
        sucursal,
        sucursal_label: getBranchLabel(sucursal),
        nombre,
        puesto,
        correo,
        telefono: '',
        es_gerente: esGerente,
        es_admin: isAdmin,
        is_master: isAdmin,
        tokens: normalizeText(nombre).split(' ').filter(t => t.length > 2)
      });
    }
    return out;
  }

  function finalizeSegDirectoryFromRecords(records) {
    if (records.length > 0) {
      writeJsonStorage(SEG_DIRECTORY_CACHE_KEY, records);
    } else {
      const cachedDirRecords = readJsonStorage(SEG_DIRECTORY_CACHE_KEY, []);
      if (Array.isArray(cachedDirRecords)) {
        for (const cr of cachedDirRecords) {
          if (!cr || !cr.correo) continue;
          records.push({
            ...cr,
            correo: normalizeEmail(cr.correo),
            tokens: Array.isArray(cr.tokens) ? cr.tokens : normalizeText(cr.nombre).split(' ').filter(t => t.length > 2)
          });
        }
      }
    }

    const byEmail = {};
    for (const rec of records) {
      if (!byEmail[rec.correo]) {
        byEmail[rec.correo] = { primary: rec, branches: new Set(), phones: new Set() };
      }
      const g = byEmail[rec.correo];
      if (rec.sucursal && rec.sucursal !== 'TODAS') g.branches.add(rec.sucursal);
      if (rec.telefono) g.phones.add(rec.telefono);
    }

    const advisors = [];
    const seenAdvKey = new Set();
    for (const rec of records) {
      const info = byEmail[rec.correo];
      rec.all_branches = Array.from(info.branches);
      if (!rec.telefono && info.phones.size > 0) {
        rec.telefono = Array.from(info.phones)[0];
      }
      if (rec.sucursal !== 'TODAS') {
        const k = `${rec.sucursal}::${rec.correo}`;
        if (!seenAdvKey.has(k)) {
          seenAdvKey.add(k);
          advisors.push(rec);
        }
      }
    }

    APP_STATE.directoryRecords = records;
    APP_STATE.advisors = advisors;
    const out = { records, advisors, byEmail };
    if (records.length > 0) {
      _segDirCacheMem = out;
      _segDirFetchedAt = Date.now();
    }
    return out;
  }

  async function fetchUnifiedAdvisorsDirectory(forceRefresh, preSuppliedApiUsers) {
    if (Array.isArray(preSuppliedApiUsers) && preSuppliedApiUsers.length > 0) {
      const apiRecords = buildSegDirectoryFromApiUsers(preSuppliedApiUsers);
      if (apiRecords.length > 0) {
        return finalizeSegDirectoryFromRecords(apiRecords);
      }
    }
    if (!forceRefresh && _segDirCacheMem && _segDirFetchedAt > 0 && (Date.now() - _segDirFetchedAt) < SEG_DIR_TTL_MS) {
      return _segDirCacheMem;
    }

    // 1) Preferir directorio autenticado desde Apps Script (libro privado CREATA_AUTH_PRIVADO_NO_COMPARTIR, cero contraseñas)
    const activeToken = cleanStr((APP_STATE.user && APP_STATE.user.authToken) || '');
    if (activeToken && typeof fetch === 'function') {
      try {
        const resp = await fetch(getWebAppUrl(), {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'inv_my_directory', authToken: activeToken })
        });
        if (resp && resp.ok) {
          const json = await resp.json();
          if (json && json.ok && Array.isArray(json.users) && json.users.length > 0) {
            const apiRecords = buildSegDirectoryFromApiUsers(json.users);
            if (apiRecords.length > 0) {
              return finalizeSegDirectoryFromRecords(apiRecords);
            }
          }
        }
      } catch (_) {}
    }

    // 2) Respaldo de transición por GViz público únicamente si el libro público aún conserva CUENTAS ADMINISTRATIVAS
    const invTabs = [
      { tab: 'CUENTAS ADMINISTRATIVAS', branch: 'UNIFIED', range: 'A1:Z100' }
    ];

    const invResults = await Promise.all(
      invTabs.map(async t => ({ ...t, source: 'INV', rows: await fetchSheetCsv(SHEET_INV_ID, t.tab, t.range || 'A1:Z100') }))
    );

    const UNIFIED_SEG_STORE_COLS = [
      { colIndex: 21, headers: ['COLOCIO', 'COLOSIO', 'TIENDA_COLOCIO', 'TIENDA_COLOSIO'], branch: 'COLOSIO', tab: 'COLOCIO' },
      { colIndex: 22, headers: ['PLAYA', 'TIENDA_PLAYA'], branch: 'PLAYA', tab: 'PLAYA' },
      { colIndex: 23, headers: ['PTC', 'PUERTO_CANCUN', 'TIENDA_PTC'], branch: 'PUERTO CANCUN', tab: 'PTC' },
      { colIndex: 24, headers: ['CASA_CREATA', 'TIENDA_CASA_CREATA'], branch: 'CASA CREATA', tab: 'CASA CREATA' },
      { colIndex: 25, headers: ['PROYECTOS', 'TIENDA_PROYECTOS'], branch: 'PROYECTOS', tab: 'PROYECTOS' }
    ];

    const records = [];
    const allTabResults = invResults;

    for (const res of allTabResults) {
      const rows = res.rows || [];
      const isUnifiedInv = (res.source === 'INV' && res.branch === 'UNIFIED');
      let unifiedHdr = [];
      const colByBranch = {};
      if (isUnifiedInv) {
        for (let h = 0; h < Math.min(rows.length, 4); h++) {
          const hr = rows[h] || [];
          if (/^CORREO/i.test(cleanStr(hr[4])) || /^NOMBRE/i.test(cleanStr(hr[2]))) {
            unifiedHdr = hr;
            break;
          }
        }
        for (let c = 0; c < unifiedHdr.length; c++) {
          const norm = cleanStr(unifiedHdr[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
          if (!norm) continue;
          UNIFIED_SEG_STORE_COLS.forEach(def => {
            if (def.headers.includes(norm)) colByBranch[def.branch] = c;
          });
        }
      }

      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx] || [];
        const nombre = cleanStr(r[2]);
        const puesto = cleanStr(r[3]) || 'Asesor Interiorista';
        const correo = normalizeEmail(r[4]);
        if (!nombre || !correo || !correo.includes('@')) continue;
        if (['NOMBRE', 'ASESOR', 'EJECUTIVO'].includes(normalizeText(nombre))) continue;

        if (isUnifiedInv) {
          const colB = cleanStr(r[1]);
          const areaUp = normalizeText(colB);
          const puestoUp = normalizeText(puesto);
          const isTrueAdmin = (
            correo === 'kevin.reyna@grupoanipa.com' ||
            correo === 'santiago.torres@grupoanipa.com' ||
            /ADMINISTRACI[OÓ]N|ADMINISTRADOR|ADMIN GENERAL/.test(areaUp) ||
            /ADMINISTRADOR|ADMINISTRACI[OÓ]N|DIRECCI[OÓ]N|GERENCIA GENERAL/.test(puestoUp)
          );
          const esGerente = isGerenteRole(puesto, isTrueAdmin);
          const assigned = [];
          for (let k = 0; k < UNIFIED_SEG_STORE_COLS.length; k++) {
            const def = UNIFIED_SEG_STORE_COLS[k];
            const cIdx = (colByBranch[def.branch] !== undefined) ? colByBranch[def.branch] : def.colIndex;
            const rawFlag = cleanStr(r[cIdx]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
            if (/^(SI|YES|TRUE|1|X|OK)$/.test(rawFlag)) {
              assigned.push(def);
            }
          }
          if (isTrueAdmin) {
            records.push({
              source: res.source,
              sheet_tab: 'CUENTAS ADMINISTRATIVAS',
              sucursal: 'TODAS',
              sucursal_label: getBranchLabel('TODAS'),
              nombre,
              puesto,
              correo,
              telefono: '',
              es_gerente: false,
              es_admin: true,
              is_master: true,
              tokens: normalizeText(nombre).split(' ').filter(t => t.length > 2)
            });
          } else {
            const targets = assigned.length
              ? assigned
              : [{ branch: mapTabToBranchKey(colB) || 'PROYECTOS', tab: colB || 'PROYECTOS' }];
            for (let tIdx = 0; tIdx < targets.length; tIdx++) {
              const stDef = targets[tIdx];
              records.push({
                source: res.source,
                sheet_tab: stDef.tab,
                sucursal: stDef.branch,
                sucursal_label: getBranchLabel(stDef.branch),
                nombre,
                puesto,
                correo,
                telefono: '',
                es_gerente: esGerente,
                es_admin: false,
                is_master: false,
                tokens: normalizeText(nombre).split(' ').filter(t => t.length > 2)
              });
            }
          }
          continue;
        }

        const isMaster = isMasterExecutive(correo, puesto, res.tab);
        const esGerente = isGerenteRole(puesto, isMaster);
        const sucursalKey = isMaster && res.branch === 'TODAS' ? 'TODAS' : res.branch;

        records.push({
          source: res.source,
          sheet_tab: res.tab,
          sucursal: sucursalKey,
          sucursal_label: getBranchLabel(sucursalKey),
          nombre,
          puesto,
          correo,
          telefono: '',
          es_gerente: esGerente,
          es_admin: isMaster,
          is_master: isMaster,
          tokens: normalizeText(nombre).split(' ').filter(t => t.length > 2)
        });
      }
    }

    return finalizeSegDirectoryFromRecords(records);
  }

  function hydrateDirectoryFromCacheSync() {
    if (Array.isArray(APP_STATE.advisors) && APP_STATE.advisors.length > 0) return true;
    const cachedDirRecords = readJsonStorage(SEG_DIRECTORY_CACHE_KEY, []);
    if (!Array.isArray(cachedDirRecords) || cachedDirRecords.length === 0) return false;
    const records = [];
    for (const cr of cachedDirRecords) {
      if (!cr || !cr.correo) continue;
      records.push({
        ...cr,
        correo: normalizeEmail(cr.correo),
        tokens: Array.isArray(cr.tokens) ? cr.tokens : normalizeText(cr.nombre).split(' ').filter(t => t.length > 2)
      });
    }
    if (!records.length) return false;
    const byEmail = {};
    for (const rec of records) {
      if (!byEmail[rec.correo]) {
        byEmail[rec.correo] = { primary: rec, branches: new Set(), phones: new Set() };
      }
      const g = byEmail[rec.correo];
      if (rec.sucursal && rec.sucursal !== 'TODAS') g.branches.add(rec.sucursal);
      if (rec.telefono) g.phones.add(rec.telefono);
    }
    const advisors = [];
    const seenAdvKey = new Set();
    for (const rec of records) {
      const info = byEmail[rec.correo];
      rec.all_branches = Array.from(info.branches);
      if (!rec.telefono && info.phones.size > 0) {
        rec.telefono = Array.from(info.phones)[0];
      }
      if (rec.sucursal !== 'TODAS') {
        const k = `${rec.sucursal}::${rec.correo}`;
        if (!seenAdvKey.has(k)) {
          seenAdvKey.add(k);
          advisors.push(rec);
        }
      }
    }
    APP_STATE.directoryRecords = records;
    APP_STATE.advisors = advisors;
    return advisors.length > 0;
  }
