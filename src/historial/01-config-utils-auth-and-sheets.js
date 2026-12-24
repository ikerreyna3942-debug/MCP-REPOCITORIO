  const OWNER_EMAIL = 'kevin.reyna@grupoanipa.com';
  const SHEET_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
  const SEG_SHEET_ID = '1_XBmM6WPJ2kI89RvzPO7JchHu_xL1zSnssUfUHRQ-cg';
  const CANONICAL_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwWdasvfk3W5FJVZvbEylibYXFxGAr0W4zVb3dq-ws0BqStyiSYQ8oZWLqOPagQBrxv/exec';

  const INV_SESSION_KEY = 'creata_inv_advisor_session_v1';
  const SEG_CLOSURES_CACHE_KEY = 'creata_seg_closures_v1';
  const SEG_AUDIT_CACHE_KEY = 'creata_seg_audit_v1';
  const HIST_CHECKPOINT_KEY = 'creata_hist_checkpoint_v1';
  const HIST_FAST_CACHE_PREFIX = 'creata_hist_fast_snap_v1:';
  const HIST_FAST_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
  const HIST_FAST_CACHE_MAX_BYTES = 1400000;
  const HIST_PAGE_SIZE_DEFAULT = 80;
  const HIST_PAGE_SIZE_PHOTOS = 60;

  const AUTO_REFRESH_MS = 45000;

  let mounted = false;
  let rootEl = null;
  let mountOpts = {};
  let _histCheckpointRestoredOnce = false;
  let _histRestoringCheckpoint = false;
  let _histSyncSeq = 0;

  let refreshTimer = null;
  let scrollTimer = null;
  let searchDebounceTimer = null;
  let resizeDebounceTimer = null;
  let toastTimer = null;
  let boundHandlers = null;

  let activeInspectedQuote = null;
  let activeInspectedPhoto = null;
  let activeCatalogPdfBlobUrl = '';
  let activeCatalogPdfState = null;
  let activeKevinAnalysisReport = null;
  let kevinArchiveInFlight = false;
  let historyPdfDownloadInFlight = false;
  let tabHistory = [];
  let _histPrevSearchNonEmpty = false;

  function isHistViewportMobileOnly() {
    return typeof global.innerWidth === 'number' && global.innerWidth > 0 && global.innerWidth < 768;
  }

  function isHistViewportDesktopOnly() {
    return typeof global.innerWidth === 'number' && global.innerWidth > 0 && global.innerWidth >= 768;
  }

  function notifyHistBackStatePush(reason) {
    try {
      if (mountOpts && typeof mountOpts.onBackStatePush === 'function') {
        mountOpts.onBackStatePush(reason || 'hist_state');
      }
    } catch (e) {}
  }

  const state = {
    session: null,
    role: 'advisor', // 'admin' | 'manager' | 'advisor'
    allowedTabs: ['quotes', 'seguimiento'],
    activeTab: 'quotes',
    searchQuery: '',
    historialClassFilter: 'ALL',
    historialCategoryFilter: 'ALL',
    historialBranchFilter: 'ALL',
    bodegaWarehouseFilter: 'ALL',
    bodegaTypeFilter: 'ALL',
    quotesStoreFilter: 'ALL',
    quotesStatusFilter: 'ALL',
    segKindFilter: 'ALL',
    segStatusFilter: 'ALL',
    catalogTypeFilter: 'ALL',
    cuestionarioStoreFilter: 'ALL',
    cuestionarioOptionFilter: 'ALL',
    presenceFilter: 'ALL',
    syncInFlight: false,
    lastSyncLabel: '',
    fastSnapRev: '',
    erpLiveCellText: '',
    historialRows: [],
    _rawHistorialRows: [],
    bodegaChanges: [],
    quoteRows: [],
    seguimientoEntries: [],
    initialQuestionRows: [],
    photoRows: [],
    catalogRows: [],
    catalogsLoaded: false,
    catalogsLoading: false,
    catalogsError: '',
    presenceUsers: [],
    presenceGuests: [],
    presenceOnlineCount: 0,
    presenceOfflineCount: 0,
    presenceGuestOnlineCount: 0,
    presenceGuestOfflineCount: 0,
    presenceServerTimeMs: 0,
    presenceError: '',
    demandRows: [],
    suggestionRows: [],
    stockSugFilter: 'ALL',
    stockSugStatusFilter: 'ALL',
    adminUsers: [],
    adminUsersLoaded: false,
    adminUsersLoading: false,
    adminUsersError: '',
    showUserPasswords: {},
    pushConfig: { topic: '', enabled: false, loaded: false },
    dirtyTabs: {},
    renderLimits: {
      quotes: HIST_PAGE_SIZE_DEFAULT,
      seguimiento: HIST_PAGE_SIZE_DEFAULT,
      historial: HIST_PAGE_SIZE_DEFAULT,
      bodegas: HIST_PAGE_SIZE_DEFAULT,
      cuestionario: HIST_PAGE_SIZE_DEFAULT,
      photos: HIST_PAGE_SIZE_PHOTOS
    }
  };

  function markAllTabsDirty() {
    state.dirtyTabs = {
      overview: true,
      quotes: true,
      seguimiento: true,
      catalogs: true,
      cuestionario: true,
      historial: true,
      bodegas: true,
      stocksug: true,
      photos: true,
      users: true,
      presence: true
    };
  }

  function resetRenderLimits() {
    state.renderLimits = {
      quotes: HIST_PAGE_SIZE_DEFAULT,
      seguimiento: HIST_PAGE_SIZE_DEFAULT,
      historial: HIST_PAGE_SIZE_DEFAULT,
      bodegas: HIST_PAGE_SIZE_DEFAULT,
      cuestionario: HIST_PAGE_SIZE_DEFAULT,
      photos: HIST_PAGE_SIZE_PHOTOS
    };
  }

  // ============================================================================
  // UTILIDADES GENERALES Y SELECTOR AISLADO
  // ============================================================================
  function $(id) {
    return rootEl ? rootEl.querySelector('#' + id) : null;
  }

  function cleanStr(val) {
    if (val === null || val === undefined) return '';
    return String(val).trim();
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeEmail(raw) {
    return cleanStr(raw).toLowerCase().replace(/,/g, '.');
  }

  function normalizeSearchText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function normalizeUpper(str) {
    return cleanStr(str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function canonicalBranchKey(raw) {
    const u = normalizeUpper(raw);
    if (!u) return '';
    if (u.includes('ADMINISTRATIV') || u === 'TODAS' || u === 'ADMIN') return 'TODAS';
    if (u.includes('OUTLET')) return 'OUTLET COLOSIO';
    if (u.includes('COLOSIO') || u.includes('COLOCIO') || u === 'DTC') return 'COLOSIO';
    if (u.includes('PLAYA') || u === 'PL') return 'PLAYA';
    if (u.includes('PTC') || u.includes('PUERTO')) return 'PUERTO CANCUN';
    if (u.includes('CASA') || u === 'CCB') return 'CASA CREATA';
    if (u.includes('PROYECTO') || u === 'PRO') return 'PROYECTOS';
    return u;
  }

  function branchesMatch(a, b) {
    const ca = canonicalBranchKey(a);
    const cb = canonicalBranchKey(b);
    if (!ca || !cb) return false;
    if (ca === 'TODAS' || cb === 'TODAS') return true;
    if (ca === cb) return true;
    if ((ca === 'COLOSIO' && cb === 'OUTLET COLOSIO') || (ca === 'OUTLET COLOSIO' && cb === 'COLOSIO')) return true;
    return false;
  }

  function parseMoneyMXN(val) {
    if (typeof val === 'number') return isFinite(val) ? val : 0;
    const cleaned = String(val || '').replace(/[^0-9.-]/g, '');
    const n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  }

  function formatMoneyMXN(num) {
    const val = isFinite(num) ? Number(num) : 0;
    return '$' + val.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function parseMxDateTime(raw) {
    const s = cleanStr(raw);
    if (!s) return 0;
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const day = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10) - 1;
      let yr = parseInt(m[3], 10);
      if (yr < 100) yr += 2000;
      const hr = m[4] ? parseInt(m[4], 10) : 0;
      const min = m[5] ? parseInt(m[5], 10) : 0;
      const sec = m[6] ? parseInt(m[6], 10) : 0;
      const ts = new Date(yr, mon, day, hr, min, sec).getTime();
      if (!isNaN(ts)) return ts;
    }
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (iso) {
      const hr = iso[4] ? parseInt(iso[4], 10) : 0;
      const min = iso[5] ? parseInt(iso[5], 10) : 0;
      const sec = iso[6] ? parseInt(iso[6], 10) : 0;
      const ts = new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10), hr, min, sec).getTime();
      if (!isNaN(ts)) return ts;
    }
    const fallback = Date.parse(s);
    return isNaN(fallback) ? 0 : fallback;
  }

  function resolveDrivePhotoPreview(directUrl, driveLink) {
    const cand = cleanStr(directUrl) || cleanStr(driveLink);
    if (!cand) return '';
    const idMatch = cand.match(/\/d\/([a-zA-Z0-9_-]{18,})/) || cand.match(/[?&]id=([a-zA-Z0-9_-]{18,})/);
    if (idMatch && idMatch[1]) {
      return 'https://lh3.googleusercontent.com/d/' + idMatch[1] + '=w900';
    }
    if (/^https?:\/\//i.test(cand)) return cand;
    return '';
  }

  global.__histHandleImgError = function (imgEl) {
    if (!imgEl) return;
    const src = imgEl.getAttribute('src') || '';
    const m = src.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || src.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    const fid = m ? m[1] : '';
    const step = parseInt(imgEl.getAttribute('data-fb-step') || '0', 10);
    if (fid) {
      imgEl.referrerPolicy = 'no-referrer';
      try { imgEl.removeAttribute('crossorigin'); } catch (e) {}
      if (step === 0) {
        imgEl.setAttribute('data-fb-step', '1');
        imgEl.src = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w400';
        return;
      }
      if (step === 1) {
        imgEl.setAttribute('data-fb-step', '2');
        imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w800';
        return;
      }
      if (step === 2) {
        imgEl.setAttribute('data-fb-step', '3');
        imgEl.src = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fid);
        return;
      }
    }
    imgEl.onerror = null;
  };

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

  // Formal PDF filename (#3): CREATA-muebles-cotización_<FOLIO>_<Cliente>.pdf
  function buildFormalQuotePdfName(folio, clientName) {
    const safeFolio = String(folio || 'SIN-FOLIO')
      .trim()
      .replace(/[^A-Za-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'SIN-FOLIO';
    const rawClient = String(clientName || '').trim();
    const isPlaceholder = !rawClient || /^(sin\s*nombre|prospecto\s*creata|cliente|n\/a|-+)$/i.test(rawClient);
    if (isPlaceholder) {
      return `CREATA-muebles-cotización_${safeFolio}.pdf`;
    }
    const safeClient = rawClient
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40);
    return safeClient
      ? `CREATA-muebles-cotización_${safeFolio}_${safeClient}.pdf`
      : `CREATA-muebles-cotización_${safeFolio}.pdf`;
  }

  function applySilentImageProtection(target) {
    try {
      if (global.CreataGuard && typeof global.CreataGuard.protectImages === 'function' && target) {
        global.CreataGuard.protectImages(target);
      }
    } catch (e) {}
  }

  // ============================================================================
  // ADOPCIÓN DE SESIÓN Y ALCANCE POR ROL (ADMIN / GERENTE / ASESOR / GUEST)
  // ============================================================================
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
    const puesto = cleanStr(s.puesto);
    const forcedPreview = Boolean(s.forceAdvisorPreview === true);
    const isAdmin = Boolean(!forcedPreview && (correo === OWNER_EMAIL || s.isAdmin === true || s.is_master === true || s.es_admin === true));
    const isManager = Boolean(!isAdmin && !forcedPreview && (s.isManager === true || s.es_gerente === true || /GERENTE|COORDINADOR|ENCARGAD|DIRECT/i.test(puesto)));

    const branches = [];
    const primaryB = canonicalBranchKey(s.sheetTab || s.erpStore || s.branchKey || s.sucursal);
    if (primaryB && primaryB !== 'TODAS') branches.push(primaryB);
    if (Array.isArray(s.allLocations)) {
      s.allLocations.forEach(loc => {
        const b = canonicalBranchKey((loc && (loc.sheetTab || loc.erpStore)) || '');
        if (b && b !== 'TODAS' && !branches.includes(b)) branches.push(b);
      });
    }
    if (Array.isArray(s.all_branches)) {
      s.all_branches.forEach(loc => {
        const b = canonicalBranchKey(loc);
        if (b && b !== 'TODAS' && !branches.includes(b)) branches.push(b);
      });
    }

    return {
      correo,
      nombre: cleanStr(s.nombre) || correo,
      puesto,
      sheetTab: cleanStr(s.sheetTab || s.sheet_tab) || (isAdmin ? 'CUENTAS ADMINISTRATIVAS' : (primaryB || '')),
      erpStore: cleanStr(s.erpStore || s.branchLabel || s.sheetTab || primaryB || ''),
      branchLabel: cleanStr(s.branchLabel || s.sucursal_label) || primaryB || 'Todas',
      branches,
      authToken: cleanStr(s.authToken || ''),
      accessKey: '',
      forceAdvisorPreview: forcedPreview,
      isExclusiveKevin: Boolean(!forcedPreview && correo === OWNER_EMAIL),
      isAdmin,
      isManager,
      adminPermissions: (s.adminPermissions && typeof s.adminPermissions === 'object') ? s.adminPermissions : null,
      role: isAdmin ? 'admin' : (isManager ? 'manager' : 'advisor')
    };
  }

  function isExclusiveKevinSession() {
    return Boolean(
      state.session &&
      state.session.isExclusiveKevin === true &&
      normalizeEmail(state.session.correo) === OWNER_EMAIL &&
      !state.session.forceAdvisorPreview
    );
  }

  function isRecordInRoleScope(rec) {
    const sess = state.session;
    if (!sess) return false;
    if (sess.isAdmin) return true;

    const recEmail = normalizeEmail(rec.correoAsesor || rec.email || '');
    const recName = normalizeUpper(rec.nombreAsesor || rec.asesor || rec.usuario || '');
    const recBranch = rec.tiendaErp || rec.hojaUbicacion || rec.sucursal || '';

    if (sess.isManager) {
      if (!sess.branches.length) return false;
      return sess.branches.some(b => branchesMatch(b, recBranch));
    }

    // Advisor: strict email match when both emails exist; otherwise exact full name or >=2 whole-token match
    const myEmail = normalizeEmail(sess.correo);
    if (recEmail && myEmail) {
      return recEmail === myEmail;
    }
    const myName = normalizeUpper(sess.nombre);
    if (!myName || !recName) return false;
    if (myName === recName) return true;
    const myTokens = myName.split(' ').filter(Boolean);
    const recTokens = recName.split(' ').filter(Boolean);
    if (myTokens.length >= 2 && recTokens.length >= 2) {
      const shorter = myTokens.length <= recTokens.length ? myTokens : recTokens;
      const longerSet = new Set(myTokens.length <= recTokens.length ? recTokens : myTokens);
      if (shorter.length >= 2 && shorter.every(t => longerSet.has(t))) return true;
    }
    return false;
  }

  // ============================================================================
  // LECTORES DE GOOGLE SHEETS (PARAMETRIZADOS POR sheetIdOpt) + WEBAPP POST
  // ============================================================================
  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    const len = text.length;
    for (let i = 0; i < len; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = false;
        } else cur += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\r') {
        if (i + 1 < len && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else if (ch === '\n') {
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += ch;
    }
    if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
    return rows;
  }

  function fetchSheetViaJsonp(sheetName, rangeStr, sheetIdOpt) {
    const targetSheetId = sheetIdOpt || SHEET_ID;
    return new Promise((resolve) => {
      if (typeof document === 'undefined' || !document.head) {
        resolve(null);
        return;
      }
      const cbName = '__creataHistGviz_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
      let scriptEl = null;
      let settled = false;

      const cleanup = () => {
        global[cbName] = function () {};
        setTimeout(() => {
          try { delete global[cbName]; } catch (e) { global[cbName] = undefined; }
        }, 60000);
        if (scriptEl && scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(null);
      }, 11000);

      global[cbName] = function (resp) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        try {
          if (!resp || !resp.table || !Array.isArray(resp.table.rows)) {
            resolve(null);
            return;
          }
          const colsCount = Array.isArray(resp.table.cols) ? resp.table.cols.length : 0;
          const out = [];
          if (Array.isArray(resp.table.cols)) {
            const hdrLabels = resp.table.cols.map(c => cleanStr(c && c.label));
            if (hdrLabels.some(Boolean)) out.push(hdrLabels);
          }
          resp.table.rows.forEach((rObj) => {
            const cells = (rObj && Array.isArray(rObj.c)) ? rObj.c : [];
            const len = Math.max(colsCount, cells.length);
            const arr = new Array(len);
            for (let i = 0; i < len; i++) {
              const cell = cells[i];
              if (!cell) arr[i] = '';
              else if (cell.f !== undefined && cell.f !== null && String(cell.f) !== '') arr[i] = String(cell.f);
              else if (cell.v !== undefined && cell.v !== null) arr[i] = String(cell.v);
              else arr[i] = '';
            }
            out.push(arr);
          });
          resolve(out);
        } catch (err) {
          resolve(null);
        }
      };

      scriptEl = document.createElement('script');
      scriptEl.async = true;
      scriptEl.src = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(targetSheetId) +
        '/gviz/tq?headers=0&sheet=' + encodeURIComponent(sheetName) +
        (rangeStr ? ('&range=' + encodeURIComponent(rangeStr)) : '') +
        '&tqx=responseHandler:' + cbName + '&_t=' + Date.now();
      scriptEl.onerror = function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(null);
      };
      document.head.appendChild(scriptEl);
    });
  }

  async function fetchSheetRows(sheetName, rangeStr, sheetIdOpt) {
    const targetSheetId = sheetIdOpt || SHEET_ID;
    const csvUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(targetSheetId) +
      '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent(sheetName) +
      (rangeStr ? ('&range=' + encodeURIComponent(rangeStr)) : '') +
      '&_t=' + Date.now();
    try {
      const resp = await fetch(csvUrl, { cache: 'no-store' });
      if (resp && resp.ok) {
        const txt = await resp.text();
        if (txt && !txt.trim().startsWith('<!DOCTYPE') && !txt.trim().startsWith('<html')) {
          const parsed = parseCsvText(txt);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch (e) {}
    return fetchSheetViaJsonp(sheetName, rangeStr, targetSheetId);
  }

  // Plataforma desde la que corre esta app (la hoja de usuarios controla qué plataformas puede usar cada persona)
  const CREATA_APP_VERSION = 'hist-2026-12-07.1';
  function creataDetectPlatform() {
      try {
          const wins = [window];
          try { if (window.parent && window.parent !== window) wins.push(window.parent); } catch (e1) {}
          try { if (window.top && window.top !== window) wins.push(window.top); } catch (e2) {}
          for (let i = 0; i < wins.length; i++) {
              try { if (wins[i].creataNative && wins[i].creataNative.isDesktopApp) return 'programa_pc'; } catch (e3) {}
          }
          for (let j = 0; j < wins.length; j++) {
              try {
                  const cap = wins[j].Capacitor;
                  if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) return 'app_movil';
              } catch (e4) {}
          }
          const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
          const standalone = mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: minimal-ui)') || window.navigator.standalone === true;
          return standalone ? 'app_web' : 'web';
      } catch (e) {
          return 'web';
      }
  }
  function creataClientMeta(action) {
      return action === 'inv_login' ? { platform: creataDetectPlatform(), appVersion: CREATA_APP_VERSION } : {};
  }

  async function callWebAppPost(action, payloadObj, timeoutMs) {
    // P0-02 / P1-20: usar siempre POST contra CANONICAL_WEBAPP_URL (nunca GET con authToken/accessKey en query string)
    const targetUrl = CANONICAL_WEBAPP_URL;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 12000) : null;
    try {
      const resp = await fetch(targetUrl, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({}, payloadObj || {}, creataClientMeta(action), { action })),
        signal: controller ? controller.signal : undefined
      });
      if (!resp || !resp.ok) return { ok: false, unavailable: true };
      const json = await resp.json();
      if (json && !json.ok && /PIN de administrador|Acci[óo]n no reconocida/i.test(String(json.error || ''))) {
        return { ok: false, needsRedeploy: true, error: json.error };
      }
      return json || { ok: false, unavailable: true };
    } catch (err) {
      return { ok: false, unavailable: true };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
