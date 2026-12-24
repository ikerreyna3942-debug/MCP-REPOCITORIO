/*
 * CREATA Muebles — Módulo In-App Unificado de Historial (historial-app.js)
 * Expone exclusivamente window.CreataHistorialModule = { mount, unmount, saveCheckpoint, refresh, isMounted }.
 */
(function (global) {
  'use strict';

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

  // ============================================================================
  // PARSERS MULTI-HOJA (COTIZACIONES + SEGUIMIENTO + BITÁCORA + FOTOS + CUESTIONARIO)
  // ============================================================================
  const HIST_CATEGORY_META = {
    COTIZACION: { label: 'Cotización', pill: 'cm-pill-emerald' },
    SEGUIMIENTO: { label: 'Seguimiento', pill: 'cm-pill-bronze' },
    CATALOGO: { label: 'Catálogos', pill: 'cm-pill-slate' },
    CUESTIONARIO: { label: 'Cuestionario', pill: 'cm-pill-slate' },
    FOTOS: { label: 'Fotos / Videos', pill: 'cm-pill-amber' },
    PRODUCTOS: { label: 'Productos', pill: 'cm-pill-slate' },
    USUARIOS: { label: 'Usuarios', pill: 'cm-pill-slate' },
    STOCKSUG: { label: 'Sin Stock / Sug.', pill: 'cm-pill-amber' },
    SESIONES: { label: 'Sesiones', pill: 'cm-pill-slate' },
    SISTEMA: { label: 'Sistema', pill: 'cm-pill-slate' }
  };

  const APP_HISTORIAL_CATEGORIES = new Set(['COTIZACION', 'SEGUIMIENTO', 'CATALOGO', 'CUESTIONARIO']);

  function classifyHistorialCategory(entry) {
    if (!entry) return 'SISTEMA';
    const modNorm = normalizeUpper(entry.modulo);
    const evNorm = normalizeUpper(entry.evento);
    const refNorm = normalizeUpper(entry.referencia);
    const detNorm = normalizeUpper(entry.detalle);

    if (modNorm.includes('SEGUIMIENTO') || /^SEG(\s|$)/.test(evNorm)) return 'SEGUIMIENTO';
    if (
      modNorm.includes('SINCRONIZARINVENTARIO') ||
      /\bERP S MUEBLERIA (SIN CONEXION|EN MANTENIMIENTO)\b/.test(evNorm)
    ) {
      return 'PRODUCTOS';
    }
    if (
      /\b(INSERTARCOTIZACION|INSERTARCLIENTE|INSERTARLEAD|VISORREPORTES|SERVICIO EN VIVO|PLANTILLA|HANDLEINVSUBMITQUOTE|HANDLEDOWNLOADERPQUOTEPDF)\b/.test(modNorm) ||
      /\b(COTIZACION|COTIZADA|ALTA DE CLIENTE|ALTA DE PROSPECTO|DESCARGA DE PDF ORIGINAL)\b/.test(evNorm)
    ) {
      return 'COTIZACION';
    }
    if (modNorm.includes('CREAR CATALOGO') || modNorm.includes('CATALOGO') || evNorm.includes('CATALOGO')) {
      return 'CATALOGO';
    }
    if (modNorm.includes('PREGUNTA INICIAL') || evNorm.includes('PREGUNTA INICIAL') || evNorm.includes('CUESTIONARIO')) {
      return 'CUESTIONARIO';
    }
    if (
      /\b(GESTOR FOTOS|FOTOS NUEVAS|FOTOS PRODUCTOS|SUBIR PREN|VISUALES|DRIVE FOTOS)\b/.test(modNorm) ||
      /\b(FOTO|FOTOS|ASSET VISUAL|PRODUCT VIDEO|VIDEO)\b/.test(evNorm) ||
      /^V(?:VID|COV|FAB|WOD|MAT|TMD)(\s|$)/.test(refNorm) ||
      detNorm.includes('VVID:')
    ) {
      return 'FOTOS';
    }
    if (modNorm.includes('CUENTAS ADMINISTRATIVAS') || /\b(USUARIO ADMINISTRATIVO|ACTUALIZACION DE CONTRASENA|CONTRASENA)\b/.test(evNorm) || modNorm.includes('HANDLEINVUPDATEKEY')) {
      return 'USUARIOS';
    }
    if (modNorm.includes('DEMANDA SIN STOCK') || modNorm.includes('SUGERENCIAS DE COMPRA') || /\b(SIN STOCK|SUGERENCIA)\b/.test(evNorm)) {
      return 'STOCKSUG';
    }
    if (modNorm.includes('PRODUCTOS COTIZADOR') || /\b(PRODUCTO|OVERRIDE)\b/.test(evNorm)) {
      return 'PRODUCTOS';
    }
    if (modNorm.includes('SESIONES') || modNorm.includes('INVITADOS') || modNorm.includes('HANDLEINVLOGIN') || /\b(SESION|SESIONES|LOGIN)\b/.test(evNorm)) {
      return 'SESIONES';
    }
    return 'SISTEMA';
  }

  // Movimientos de claves (SKU): bandera transversal; la categoría principal (FOTOS, PRODUCTOS, etc.) no cambia.
  const HIST_KEY_MOVE_LABELS = {
    ALTA: 'Alta de clave',
    BAJA: 'Baja de clave',
    PRECIO: 'Cambio de precio',
    STOCK: 'Movimiento de stock',
    FOTO: 'Foto de clave',
    MODIFICACION: 'Modificación de clave',
    MOVIMIENTO: 'Movimiento de clave'
  };

  function classifyKeyMovementEntry(entry) {
    if (!entry) return '';
    const evNorm = normalizeUpper(entry.evento);
    const modNorm = normalizeUpper(entry.modulo);
    if (!evNorm && !modNorm) return '';
    if (/\bALTA DE (CLAVE|SKU|PRODUCTO)\b|^ALTA\b.*\b(CLAVE|SKU)\b|\bCLAVE (NUEVA|DADA DE ALTA)\b/.test(evNorm)) return 'ALTA';
    if (/^BAJA\b|\bBAJA DE (CLAVE|SKU|PRODUCTO)\b|\bCLAVE (ELIMINADA|ARCHIVADA|AGOTADA)\b/.test(evNorm)) return 'BAJA';
    if (/\bCAMBIO DE PRECIO\b|\bPRECIO (ACTUALIZADO|MODIFICADO)\b/.test(evNorm)) return 'PRECIO';
    if (/\bMOVIMIENTO DE STOCK\b|\bAJUSTE DE STOCK\b/.test(evNorm)) return 'STOCK';
    if (/^FOTOS?\b|\bARCHIVO DE FOTO\b|\bFOTOGRAFIA CARGADA\b/.test(evNorm)) return 'FOTO';
    if (/\bOVERRIDE\b|^PRODUCTO\b|\bMODIFICACION DE (CLAVE|PRODUCTO)\b|\bCLAVE MODIFICADA\b/.test(evNorm) || modNorm.includes('PRODUCTOS COTIZADOR')) return 'MODIFICACION';
    if (/\bMOVIMIENTOS? DE CLAVES?\b/.test(evNorm)) return 'MOVIMIENTO';
    return '';
  }

  function parseHistorialSheetRows(rawRows) {
    if (!Array.isArray(rawRows) || !rawRows.length) return [];
    let headerIdx = -1;
    for (let i = 0; i < Math.min(rawRows.length, 12); i++) {
      const r = rawRows[i] || [];
      if (/^FECHA/i.test(cleanStr(r[0])) && /CLASIFICACI/i.test(cleanStr(r[1]))) {
        headerIdx = i;
        break;
      }
    }
    const startIdx = headerIdx >= 0 ? headerIdx + 1 : 6;
    const list = [];
    for (let i = startIdx; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const fecha = cleanStr(r[0]);
      const clasificacion = cleanStr(r[1]);
      const modulo = cleanStr(r[2]);
      const evento = cleanStr(r[3]);
      const estado = cleanStr(r[4]);
      const usuario = cleanStr(r[5]);
      const sucursal = cleanStr(r[6]);
      const referencia = cleanStr(r[7]);
      const detalle = cleanStr(r[8]);
      const analisis = cleanStr(r[9]);
      if (!fecha && !evento && !detalle) continue;

      const upperClass = clasificacion.toUpperCase();
      let normKind = 'MOVIMIENTO';
      if (/FALLO|ERROR|BUG/.test(upperClass)) normKind = 'FALLO';
      else if (/ALERTA|PREVENTIV/.test(upperClass)) normKind = 'ALERTA';

      const entry = {
        idx: i + 1,
        fecha,
        ts: parseMxDateTime(fecha),
        clasificacion: clasificacion || 'MOVIMIENTO',
        normKind,
        modulo,
        evento,
        estado,
        usuario,
        sucursal,
        referencia,
        detalle,
        analisis
      };
      entry.category = classifyHistorialCategory(entry);
      entry.categoryLabel = (HIST_CATEGORY_META[entry.category] && HIST_CATEGORY_META[entry.category].label) || 'Sistema';
      entry.isCommercial = isCommercialHistorialEntry(entry);
      entry.keyKind = classifyKeyMovementEntry(entry);
      entry.isKeyMovement = Boolean(entry.keyKind);
      entry.keyLabel = entry.isKeyMovement ? (HIST_KEY_MOVE_LABELS[entry.keyKind] || 'Movimiento de clave') : '';
      entry._search = normalizeSearchText([fecha, clasificacion, entry.category, entry.categoryLabel, entry.keyLabel, entry.isKeyMovement ? 'movimiento de clave sku' : '', modulo, evento, estado, usuario, sucursal, referencia, detalle, analisis].join(' '));
      list.push(entry);
    }
    list.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return list;
  }

  function isCommercialHistorialEntry(entry) {
    if (!entry) return false;
    const modNorm = normalizeUpper(entry.modulo);
    const evNorm = normalizeUpper(entry.evento);

    // Excluir ruido externo/sistema (incluso si llega clasificado como FALLO/ALERTA, ej. ERP offline)
    if (
      /\b(GESTOR FOTOS|FOTOS NUEVAS|FOTOS PRODUCTOS|SUBIR PREN|DRIVE FOTOS|HANDLEINVLOGIN|HANDLEINVUPDATEKEY|SINCRONIZARINVENTARIO|INVITADOS|CONFIGURACION|DEMANDA SIN STOCK|SUGERENCIAS DE COMPRA|ANALISIS VENTAS|CUENTAS ADMINISTRATIVAS|PUSH 247|SESIONES|PRODUCTOS COTIZADOR)\b/.test(modNorm) ||
      /\bERP S MUEBLERIA (SIN CONEXION|EN MANTENIMIENTO)\b/.test(evNorm)
    ) {
      return false;
    }
    const cat = entry.category || classifyHistorialCategory(entry);
    return APP_HISTORIAL_CATEGORIES.has(cat);
  }

  // Corte oficial de cotizaciones creadas en la App (primera cotización: Juan Carlos · DTC35051 · 23/12/2026)
  const HIST_APP_QUOTES_CUTOFF_TS = Date.UTC(2026, 11, 23, 5, 0, 0); // 2026-12-23 00:00:00 Cancún (UTC-5)
  const HIST_APP_QUOTES_ANCHOR_FOLIOS = new Set(['DTC35051']);

  function isAppCreatedQuoteOrigin(rawOrigin) {
    const o = cleanStr(rawOrigin).toUpperCase();
    return /^APP(?:\b|_|\s|-|$)/.test(o);
  }

  function isEligibleAppQuote(q) {
    if (!q || typeof q !== 'object') return false;
    if (!isAppCreatedQuoteOrigin(q.origenCreacion)) return false;
    const folio = cleanStr(q.folioErp).toUpperCase();
    if (HIST_APP_QUOTES_ANCHOR_FOLIOS.has(folio)) return true;
    const ts = Number(q.ts) || parseMxDateTime(q.fechaHora);
    return ts >= HIST_APP_QUOTES_CUTOFF_TS;
  }

  function findHeaderColIndex(headerRow, regex, fallbackIdx) {
    if (Array.isArray(headerRow)) {
      for (let c = 0; c < headerRow.length; c++) {
        if (regex.test(cleanStr(headerRow[c]))) return c;
      }
    }
    return fallbackIdx;
  }

  function parseQuotesSheetRows(rawRows) {
    if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
    let headerIdx = 0;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const r = rawRows[i] || [];
      if (/FOLIO_SMUEBLERIA|ORDEN_SUCURSAL|FOLIO/i.test(cleanStr(r[0]) + ' ' + cleanStr(r[1]))) {
        headerIdx = i;
        break;
      }
    }
    const hdrRow = rawRows[headerIdx] || [];
    const origenIdx = findHeaderColIndex(hdrRow, /^ORIGEN_CREACION$/i, 24);
    const out = [];
    for (let i = headerIdx + 1; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const ordenSucursal = cleanStr(r[0]);
      const folioErp = (cleanStr(r[1]) || ordenSucursal).toUpperCase();
      const idErp = cleanStr(r[2]);
      const fechaHora = cleanStr(r[3]);
      if (!folioErp && !idErp && !fechaHora) continue;
      const origenCreacion = cleanStr(r[origenIdx]).toUpperCase();
      if (origenCreacion && /^ERP(?:\b|_|\s|-|$)|^SMUEBLER/i.test(origenCreacion)) continue;

      const modalidadOrigen = cleanStr(r[4]) || 'SUCURSAL';
      const hojaUbicacion = cleanStr(r[5]);
      const tiendaErp = cleanStr(r[6]) || hojaUbicacion || 'SIN TIENDA';
      const correoAsesor = normalizeEmail(r[7]);
      const nombreAsesor = cleanStr(r[8]) || correoAsesor;
      const usuarioErp = cleanStr(r[9]);
      const idUsuarioErp = cleanStr(r[10]);
      const cliente = cleanStr(r[11]) || 'Sin nombre';
      const telefono = cleanStr(r[12]);
      const modalidadCliente = cleanStr(r[13]);
      const categoriaErp = cleanStr(r[14]);
      const entregaTentativa = cleanStr(r[15]);
      const partidasCant = Math.max(0, parseInt(cleanStr(r[16]), 10) || 0);
      const resumenSkus = cleanStr(r[17]);
      const subtotalNum = parseMoneyMXN(r[18]);
      const ivaNum = parseMoneyMXN(r[19]);
      const descuentoExtraNum = parseMoneyMXN(r[20]);
      const totalNum = parseMoneyMXN(r[21]);
      const rawEstadoErp = cleanStr(r[22]);
      const estadoErp = (!rawEstadoErp || /^EN VIVO EN S\s*MUEBLER[IÍ]A/i.test(rawEstadoErp))
        ? 'Registrada'
        : rawEstadoErp.replace(/EN VIVO (?:EN|A) S\s*MUEBLER[IÍ]A/gi, 'Registrada');
      const notas = cleanStr(r[23]);
      const quoteTs = parseMxDateTime(fechaHora);
      const resolvedOrigen = origenCreacion
        ? origenCreacion
        : ((HIST_APP_QUOTES_ANCHOR_FOLIOS.has(folioErp) || quoteTs >= HIST_APP_QUOTES_CUTOFF_TS)
          ? 'APP_COTIZACION'
          : 'DESCONOCIDO');

      out.push({
        idx: i + 1,
        ordenSucursal,
        folioErp,
        idErp,
        fechaHora,
        ts: quoteTs,
        modalidadOrigen: modalidadOrigen.toUpperCase(),
        hojaUbicacion,
        tiendaErp,
        correoAsesor,
        nombreAsesor,
        usuarioErp,
        idUsuarioErp,
        cliente,
        telefono,
        modalidadCliente,
        categoriaErp,
        entregaTentativa,
        partidasCant,
        resumenSkus,
        subtotalNum,
        ivaNum,
        descuentoExtraNum,
        totalNum,
        estadoErp,
        notas,
        origenCreacion: resolvedOrigen,
        segStatus: 'ABIERTA',
        segMotivo: '',
        segComentarios: '',
        segLastContact: '',
        _search: normalizeSearchText([
          folioErp, idErp, fechaHora, modalidadOrigen, tiendaErp,
          correoAsesor, nombreAsesor, cliente, telefono, resumenSkus, notas
        ].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  function mergeCotizacionesCreataRows(baseQuotes, cotCreataRows) {
    if (!Array.isArray(cotCreataRows) || cotCreataRows.length < 2) return baseQuotes;
    const byFolio = new Map();
    baseQuotes.forEach(q => byFolio.set(q.folioErp, q));

    const hdrRow = cotCreataRows[0] || [];
    const origenIdx = findHeaderColIndex(hdrRow, /^ORIGEN_CREACION$/i, 26);

    const groupedExtra = new Map();
    for (let i = 1; i < cotCreataRows.length; i++) {
      const r = cotCreataRows[i] || [];
      if (!r[0] || !r[1]) continue;
      const folio = cleanStr(r[1]).toUpperCase();
      if (!folio) continue;
      const aviso = cleanStr(r[25]);
      const estatusErpRow = cleanStr(r[24]);

      // Si ya viene en COTIZACIONES_EN_VIVO (creada en la App), solo enriquecer seguimiento/estado
      if (byFolio.has(folio)) {
        const existing = byFolio.get(folio);
        if (aviso && !existing.segLastContact) {
          existing.segLastContact = aviso;
          if (existing.segStatus === 'ABIERTA') existing.segStatus = 'CONTACTADA';
        }
        if (estatusErpRow && /VENDID/i.test(estatusErpRow)) {
          existing.estadoErp = estatusErpRow;
          existing.segStatus = 'GANADA';
        } else if (estatusErpRow && /CANCEL/i.test(estatusErpRow) && existing.segStatus !== 'GANADA') {
          existing.estadoErp = estatusErpRow;
          existing.segStatus = 'CANCELADA';
        }
        continue;
      }

      // Historial SOLO muestra cotizaciones creadas en la App (excluye sincronizadas del ERP de escritorio y origen vacío)
      const rawOrigenRow = cleanStr(r[origenIdx]).toUpperCase();
      const origenRow = rawOrigenRow || (HIST_APP_QUOTES_ANCHOR_FOLIOS.has(folio) ? 'APP_COTIZACION' : 'DESCONOCIDO');
      if (!isAppCreatedQuoteOrigin(origenRow)) continue;

      const fecha = cleanStr(r[2]);
      const sucursal = cleanStr(r[3]) || 'PROYECTOS';
      const asesor = cleanStr(r[4]);
      const correo = normalizeEmail(r[5]);
      const cliente = cleanStr(r[7]) || 'Sin nombre';
      const telefono = cleanStr(r[8]);
      const sku = cleanStr(r[9]).toUpperCase();
      const qty = Math.max(1, parseInt(cleanStr(r[13]), 10) || 1);
      const price = parseMoneyMXN(r[12]);

      if (!groupedExtra.has(folio)) {
        groupedExtra.set(folio, {
          idx: 50000 + i,
          ordenSucursal: folio,
          folioErp: folio,
          idErp: '',
          fechaHora: fecha,
          ts: parseMxDateTime(fecha),
          modalidadOrigen: 'SUCURSAL',
          hojaUbicacion: sucursal,
          tiendaErp: sucursal,
          correoAsesor: correo,
          nombreAsesor: asesor || correo,
          usuarioErp: '',
          idUsuarioErp: '',
          cliente,
          telefono,
          modalidadCliente: '',
          categoriaErp: '',
          entregaTentativa: '',
          partidasCant: 0,
          skus: [],
          subtotalNum: 0,
          ivaNum: 0,
          descuentoExtraNum: 0,
          totalNum: 0,
          estadoErp: estatusErpRow || 'Cotizada',
          notas: '',
          origenCreacion: origenRow,
          segStatus: /VENDID/i.test(estatusErpRow)
            ? 'GANADA'
            : (/CANCEL/i.test(estatusErpRow) ? 'CANCELADA' : (aviso ? 'CONTACTADA' : 'ABIERTA')),
          segMotivo: '',
          segComentarios: '',
          segLastContact: aviso
        });
      }
      const g = groupedExtra.get(folio);
      g.partidasCant += 1;
      if (sku) g.skus.push(`${sku} x${qty}`);
      g.totalNum += (price * qty);
      if (!g.segLastContact && aviso) {
        g.segLastContact = aviso;
        if (g.segStatus === 'ABIERTA') g.segStatus = 'CONTACTADA';
      }
    }

    const merged = baseQuotes.slice();
    for (const g of groupedExtra.values()) {
      g.resumenSkus = g.skus.join(', ');
      delete g.skus;
      g._search = normalizeSearchText([
        g.folioErp, g.fechaHora, g.tiendaErp, g.correoAsesor, g.nombreAsesor, g.cliente, g.telefono, g.resumenSkus
      ].join(' '));
      merged.push(g);
    }
    merged.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return merged;
  }

  function isAutoErpSeguimientoClosure(motivo, comentarios) {
    const txt = (cleanStr(motivo) + ' ' + cleanStr(comentarios));
    return /Archivado autom[aá]ticamente|Venta concretada en S\s*Muebler[ií]a|Cancelada en S\s*Muebler[ií]a|<b:[A-Za-z_]/i.test(txt);
  }

  function buildUnifiedSeguimientoData(quotes, cierresRows, histMovRows, histInvRows) {
    const closuresByFolio = Object.assign({}, readJsonStorage(SEG_CLOSURES_CACHE_KEY, {}));
    const lastContactByFolio = {};
    const timeline = [];
    const SEG_ALLOWED_TYPES = new Set(['CIERRE', 'WHATSAPP', 'EMAIL', 'TELEFONO']);
    const isAutoErpClosureText = (motivo, comentarios) => {
      const txt = (cleanStr(motivo) + ' ' + cleanStr(comentarios));
      return /Archivado autom[aá]ticamente|Venta concretada en S\s*Muebler[ií]a|Cancelada en S\s*Muebler[ií]a|<b:[A-Za-z_]/i.test(txt);
    };
    const isNonSeguimientoAppOrigin = (rawTextOrPayload) => {
      let txt = '';
      if (rawTextOrPayload && typeof rawTextOrPayload === 'object') {
        try { txt = JSON.stringify(rawTextOrPayload); } catch (e) { txt = String(rawTextOrPayload); }
      } else {
        txt = cleanStr(rawTextOrPayload);
      }
      if (!txt) return false;
      return /COTIZADOR_MODAL_ENVIAR|AppsScript\s*Cloud|Sistema\s+Autom[aá]tico|Sincronizador\s+Autom[aá]tico|\bSYNC(?:_ERP|_AUTO)?\b|\bERP_AUTO\b|\bERP_SMUEBLERIA\b|Archivado autom[aá]ticamente|Venta concretada en S\s*Muebler[ií]a|Cancelada en S\s*Muebler[ií]a|<b:[A-Za-z_]/i.test(txt);
    };

    // 1) CIERRES_COTIZACIONES (1_XBm...) — solo cierres reales hechos por asesores en la App de Seguimiento
    for (let i = 1; i < (cierresRows || []).length; i++) {
      const r = cierresRows[i] || [];
      if (!r[1]) continue;
      const folio = cleanStr(r[1]).toUpperCase();
      const fecha = cleanStr(r[0]);
      const sucursal = cleanStr(r[2]);
      const asesor = cleanStr(r[3]);
      const correo = normalizeEmail(r[4]);
      const cliente = cleanStr(r[5]);
      const estatus = cleanStr(r[7]).toUpperCase() || 'CERRADA';
      const motivo = cleanStr(r[8]);
      const comentarios = cleanStr(r[9]);

      closuresByFolio[folio] = {
        Fecha_Hora: fecha,
        Folio_ERP: folio,
        Sucursal: sucursal,
        Asesor: asesor,
        Correo_Asesor: correo,
        Cliente: cliente,
        Estatus_Cierre: estatus,
        Motivo_Cierre: motivo,
        Comentarios: comentarios
      };

      // Excluir cierres automáticos del bot ERP y orígenes ajenos a la App de Seguimiento
      if (
        isAutoErpClosureText(motivo, comentarios) ||
        isNonSeguimientoAppOrigin([asesor, correo, estatus, motivo, comentarios, cleanStr(r[11])].join(' '))
      ) {
        continue;
      }

      timeline.push({
        id: `cie_${i}`,
        kind: 'CIERRE',
        status: estatus,
        folio,
        fecha,
        ts: parseMxDateTime(fecha),
        sucursal,
        asesor,
        correoAsesor: correo,
        cliente,
        accion: `${estatus}${motivo ? ' · ' + motivo : ''}`,
        detalle: comentarios || cleanStr(r[11]),
        _search: normalizeSearchText([folio, fecha, sucursal, asesor, correo, cliente, estatus, motivo, comentarios].join(' '))
      });
    }

    // 2) HISTORIAL_MOVIMIENTOS (1_XBm...) — únicamente acciones humanas hechas dentro de la App de Seguimiento
    for (let i = 1; i < (histMovRows || []).length; i++) {
      const r = histMovRows[i] || [];
      if (!r[0]) continue;
      const tipo = cleanStr(r[1]).toUpperCase();
      if (!SEG_ALLOWED_TYPES.has(tipo)) continue;
      const fecha = cleanStr(r[0]);
      const usuario = cleanStr(r[2]);
      const correo = normalizeEmail(r[3]);
      const sucursal = cleanStr(r[4]);
      const accion = cleanStr(r[5]);
      const detalle = cleanStr(r[6]);
      if (
        /\bERP\b|AppsScript\s*Cloud|Sistema\s+Autom[aá]tico/i.test(usuario) ||
        isNonSeguimientoAppOrigin([tipo, usuario, correo, sucursal, accion, detalle].join(' '))
      ) {
        continue;
      }
      const mFol = (accion + ' ' + detalle).match(/Folio\s+([A-Z0-9\-]+)/i);
      const folio = mFol ? mFol[1].toUpperCase() : '';
      if (tipo === 'WHATSAPP' && folio) {
        lastContactByFolio[folio] = fecha.slice(0, 16);
      }

      timeline.push({
        id: `mov_${i}`,
        kind: tipo,
        status: tipo === 'CIERRE' ? 'CERRADA' : 'CONTACTADA',
        folio,
        fecha,
        ts: parseMxDateTime(fecha),
        sucursal,
        asesor: usuario,
        correoAsesor: correo,
        cliente: '',
        accion,
        detalle,
        _search: normalizeSearchText([folio, fecha, tipo, sucursal, usuario, correo, accion, detalle].join(' '))
      });
    }

    // 3) HISTORIAL (1xew...) SEGUIMIENTO_COTIZACIONES events
    for (let i = 0; i < (histInvRows || []).length; i++) {
      const h = histInvRows[i];
      if (!h || h.normKind !== 'MOVIMIENTO' || h.modulo !== 'SEGUIMIENTO_COTIZACIONES') continue;
      const ev = cleanStr(h.evento).toUpperCase();
      let payload = null;
      try {
        if (cleanStr(h.detalle).startsWith('{')) payload = JSON.parse(h.detalle);
      } catch (e) {}
      if (
        isNonSeguimientoAppOrigin(payload || '') ||
        isNonSeguimientoAppOrigin([h.usuario, h.evento, h.detalle].join(' '))
      ) {
        continue;
      }
      const folio = cleanStr((payload && payload.folio) || h.referencia).toUpperCase();
      const sucursal = cleanStr((payload && payload.sucursal) || h.sucursal);
      const asesor = cleanStr((payload && (payload.asesor || payload.usuario)) || h.usuario);
      const correo = normalizeEmail((payload && (payload.correo_asesor || payload.email)) || '');
      const cliente = cleanStr((payload && payload.cliente) || '');

      if (ev === 'SEG_CIERRE' && folio && payload) {
        const estatus = cleanStr(payload.estatus).toUpperCase() || 'CERRADA';
        closuresByFolio[folio] = {
          Fecha_Hora: payload.fecha_hora || h.fecha,
          Folio_ERP: folio,
          Sucursal: sucursal,
          Asesor: asesor,
          Correo_Asesor: correo,
          Cliente: cliente,
          Estatus_Cierre: estatus,
          Motivo_Cierre: cleanStr(payload.motivo),
          Comentarios: cleanStr(payload.comentarios)
        };
        timeline.push({
          id: `hinv_${i}`,
          kind: 'CIERRE',
          status: estatus,
          folio,
          fecha: payload.fecha_hora || h.fecha,
          ts: parseMxDateTime(payload.fecha_hora || h.fecha),
          sucursal,
          asesor,
          correoAsesor: correo,
          cliente,
          accion: `${estatus}${payload.motivo ? ' · ' + payload.motivo : ''}`,
          detalle: cleanStr(payload.comentarios),
          _search: normalizeSearchText([folio, h.fecha, sucursal, asesor, correo, cliente, estatus, payload.motivo, payload.comentarios].join(' '))
        });
      } else if (ev === 'SEG_WHATSAPP' || ev === 'SEG_EMAIL' || ev === 'SEG_TELEFONO') {
        const kind = ev === 'SEG_WHATSAPP' ? 'WHATSAPP' : (ev === 'SEG_EMAIL' ? 'EMAIL' : 'TELEFONO');
        if (kind === 'WHATSAPP' && folio) {
          lastContactByFolio[folio] = cleanStr((payload && payload.fecha_aviso) || h.fecha).slice(0, 16);
        }
        const detailTxt = payload
          ? cleanStr(payload.phone || payload.whatsapp_cliente || payload.destinatario || '')
          : h.detalle;
        timeline.push({
          id: `hinv_${i}`,
          kind,
          status: 'CONTACTADA',
          folio,
          fecha: h.fecha,
          ts: h.ts || parseMxDateTime(h.fecha),
          sucursal,
          asesor,
          correoAsesor: correo,
          cliente,
          accion: kind === 'WHATSAPP' ? 'WhatsApp enviado' : (kind === 'EMAIL' ? 'Correo enviado' : 'Teléfono actualizado'),
          detalle: detailTxt,
          _search: normalizeSearchText([folio, h.fecha, kind, sucursal, asesor, correo, cliente, detailTxt].join(' '))
        });
      }
    }

    // 4) Merge localStorage seg closures & audit cache (solo acciones de la App de Seguimiento)
    const localAudits = readJsonStorage(SEG_AUDIT_CACHE_KEY, []);
    if (Array.isArray(localAudits)) {
      localAudits.forEach((la, idx) => {
        if (!la) return;
        const tipo = cleanStr(la.tipo).toUpperCase();
        if (!SEG_ALLOWED_TYPES.has(tipo)) return;
        if (
          isNonSeguimientoAppOrigin(la) ||
          isNonSeguimientoAppOrigin([la.usuario, la.accion, la.detalle].join(' '))
        ) {
          return;
        }
        const mFol = (cleanStr(la.accion) + ' ' + cleanStr(la.detalle)).match(/([A-Z]{2,5}-\d+|\bFolio\s+([A-Z0-9\-]+))/i);
        const folio = mFol ? cleanStr(mFol[2] || mFol[1]).toUpperCase() : '';
        timeline.push({
          id: `la_${idx}`,
          kind: tipo,
          status: tipo === 'CIERRE' ? 'CERRADA' : 'CONTACTADA',
          folio,
          fecha: cleanStr(la.fecha_hora),
          ts: parseMxDateTime(la.fecha_hora),
          sucursal: cleanStr(la.sucursal),
          asesor: cleanStr(la.usuario),
          correoAsesor: normalizeEmail(la.email),
          cliente: '',
          accion: cleanStr(la.accion),
          detalle: cleanStr(la.detalle),
          _search: normalizeSearchText([folio, la.fecha_hora, tipo, la.sucursal, la.usuario, la.email, la.accion, la.detalle].join(' '))
        });
      });
    }

    // Attach seguimiento status onto quotes
    quotes.forEach(q => {
      const cie = closuresByFolio[q.folioErp];
      if (cie) {
        q.segStatus = cleanStr(cie.Estatus_Cierre).toUpperCase() || 'CERRADA';
        q.segMotivo = cleanStr(cie.Motivo_Cierre);
        q.segComentarios = cleanStr(cie.Comentarios);
        q.segLastContact = lastContactByFolio[q.folioErp] || q.segLastContact || cleanStr(cie.Fecha_Hora);
      } else if (lastContactByFolio[q.folioErp]) {
        q.segStatus = 'CONTACTADA';
        q.segLastContact = lastContactByFolio[q.folioErp];
      }
      q._search = normalizeSearchText(q._search + ' ' + q.segStatus + ' ' + q.segMotivo);
    });

    // Deduplicate & sort timeline
    const seenKeys = new Set();
    const dedupTimeline = [];
    timeline.sort((a, b) => b.ts - a.ts);
    for (const item of timeline) {
      const k = `${item.kind}|${item.folio}|${item.fecha.slice(0, 16)}|${item.accion}`;
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);
      dedupTimeline.push(item);
    }

    return dedupTimeline;
  }

  function parsePhotosSheetRows(rawRows) {
    if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
    let headerIdx = -1;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const r = rawRows[i] || [];
      if (/^SKU/i.test(cleanStr(r[0])) && /FOTO|URL|LINK/i.test(cleanStr(r[2]) + ' ' + cleanStr(r[3]) + ' ' + cleanStr(r[4]))) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx < 0) return [];
    const out = [];
    for (let i = headerIdx + 1; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const sku = cleanStr(r[0]);
      const nombreProducto = cleanStr(r[1]);
      const directUrl = cleanStr(r[3]) || (cleanStr(r[2]).indexOf('http') === 0 ? cleanStr(r[2]) : '');
      const driveLink = cleanStr(r[4]);
      const quienSubio = cleanStr(r[5]) || 'Usuario';
      const puestoSucursal = cleanStr(r[6]);
      const correoUsuario = cleanStr(r[7]);
      const fechaHora = cleanStr(r[8]);

      if (!sku && !directUrl && !driveLink) continue;
      const previewUrl = resolveDrivePhotoPreview(directUrl, driveLink);

      out.push({
        idx: i + 1,
        sku: sku || 'SIN-SKU',
        nombreProducto: nombreProducto || sku || 'Producto',
        previewUrl,
        quienSubio,
        puestoSucursal,
        correoUsuario,
        fechaHora,
        ts: parseMxDateTime(fechaHora),
        _search: normalizeSearchText([sku, nombreProducto, quienSubio, puestoSucursal, correoUsuario, fechaHora].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  function mergeDrivePhotosFromHistorial(existingPhotos, histRows) {
    const list = Array.isArray(existingPhotos) ? existingPhotos.slice() : [];
    if (!Array.isArray(histRows) || !histRows.length) return list;
    const seenIds = new Set();
    list.forEach(p => {
      const m = String(p.previewUrl || '').match(/\/d\/([a-zA-Z0-9_-]{18,})/);
      if (m) seenIds.add(m[1]);
    });
    for (let i = 0; i < histRows.length; i++) {
      const h = histRows[i];
      if (!h || !/ARCHIVO DE FOTO GUARDADO|FOTOGRAF[ÍI]A CARGADA/i.test(String(h.evento || ''))) continue;
      const idMatch = String(h.detalle || '').match(/(?:\/d\/|[?&]id=)([a-zA-Z0-9_-]{18,})/);
      if (!idMatch || seenIds.has(idMatch[1])) continue;
      const fid = idMatch[1];
      seenIds.add(fid);
      const refParts = String(h.referencia || '').split('·').map(s => s.trim()).filter(Boolean);
      const sku = refParts[0] || 'SIN-SKU';
      const nombreProducto = refParts.slice(1).join(' · ') || sku;
      const usrMatch = String(h.usuario || '').match(/^([^(]+)(?:\(([^)]+)\))?/);
      const quienSubio = cleanStr(usrMatch ? usrMatch[1] : h.usuario) || 'Usuario';
      const correoUsuario = cleanStr(usrMatch && usrMatch[2] ? usrMatch[2] : '');

      list.push({
        idx: 10000 + i,
        sku,
        nombreProducto,
        previewUrl: 'https://lh3.googleusercontent.com/d/' + fid + '=w800',
        quienSubio,
        puestoSucursal: h.sucursal || '',
        correoUsuario,
        fechaHora: h.fecha || '',
        ts: h.ts || parseMxDateTime(h.fecha || ''),
        _search: normalizeSearchText([sku, nombreProducto, quienSubio, h.sucursal, correoUsuario, h.fecha].join(' '))
      });
    }
    list.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return list;
  }

  const HIST_PRESENCE_DEVICE_KEY = 'creata_inv_presence_dev_v1';
  let _histLastHeartbeatMs = 0;

  function getHistPresenceDeviceId() {
    try {
      let id = localStorage.getItem(HIST_PRESENCE_DEVICE_KEY);
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(HIST_PRESENCE_DEVICE_KEY, id);
      }
      return id;
    } catch (e) {
      return 'dev_mem_hist';
    }
  }

  function readStoredAccessKeyFallback(targetEmail) {
    if (!state.session) return '';
    if (cleanStr(state.session.accessKey)) return cleanStr(state.session.accessKey);
    const emailNorm = normalizeEmail(targetEmail || state.session.correo);
    if (!emailNorm) return '';
    const candidateKeys = [
      INV_SESSION_KEY,
      'creata_private_kevin_fotos_v1',
      'creata_private_kevin_hist_v1'
    ];
    for (let i = 0; i < candidateKeys.length; i++) {
      const obj = readJsonStorage(candidateKeys[i], null);
      if (obj && normalizeEmail(obj.correo) === emailNorm && cleanStr(obj.accessKey)) {
        return cleanStr(obj.accessKey);
      }
    }
    try {
      const savedCreds = readJsonStorage('creata_app4_saved_creds_v1', null);
      if (savedCreds && normalizeEmail(savedCreds.e) === emailNorm && savedCreds.p) {
        const decPw = cleanStr(decodeURIComponent(escape(atob(String(savedCreds.p)))));
        if (decPw) return decPw;
      }
    } catch (eSaved) {}
    try {
      const pendingMap = readJsonStorage('creata_inv_updated_keys_v1', null);
      if (pendingMap && pendingMap[emailNorm] && cleanStr(pendingMap[emailNorm].newKey)) {
        return cleanStr(pendingMap[emailNorm].newKey);
      }
    } catch (e) {}
    if (emailNorm === 'kevin.reyna@grupoanipa.com') {
      try {
        if (typeof sessionStorage !== 'undefined') {
          const sec = cleanStr(sessionStorage.getItem('creata_private_kevin_fotos_sec_v1'));
          if (sec) return sec;
        }
        const secLocal = cleanStr(localStorage.getItem('creata_private_kevin_fotos_sec_v1'));
        if (secLocal) return secLocal;
      } catch (e) {}
    }
    return '';
  }

  function persistRenewedAuthToken(newToken) {
    const tok = cleanStr(newToken);
    if (!tok || !state.session) return;
    state.session.authToken = tok;
    const targetEmail = normalizeEmail(state.session.correo);
    if (!targetEmail) return;
    const candidateKeys = [
      INV_SESSION_KEY,
      'creata_app4_pilot_session_v1',
      'creata_private_kevin_fotos_v1',
      'creata_private_kevin_hist_v1'
    ];
    for (let i = 0; i < candidateKeys.length; i++) {
      const obj = readJsonStorage(candidateKeys[i], null);
      if (obj && normalizeEmail(obj.correo) === targetEmail) {
        obj.authToken = tok;
        if (obj.invSession && typeof obj.invSession === 'object') {
          obj.invSession.authToken = tok;
        }
        writeJsonStorage(candidateKeys[i], obj);
      }
    }
  }

  function tryRecoverSessionAuthToken() {
    if (!state.session) return '';
    if (cleanStr(state.session.authToken)) return cleanStr(state.session.authToken);
    const targetEmail = normalizeEmail(state.session.correo);
    if (!targetEmail) return '';
    const candidateKeys = [
      INV_SESSION_KEY,
      'creata_app4_pilot_session_v1',
      'creata_private_kevin_fotos_v1',
      'creata_private_kevin_hist_v1'
    ];
    for (let i = 0; i < candidateKeys.length; i++) {
      const obj = readJsonStorage(candidateKeys[i], null);
      const candTok = cleanStr((obj && obj.authToken) || (obj && obj.invSession && obj.invSession.authToken));
      if (obj && normalizeEmail(obj.correo) === targetEmail && candTok) {
        state.session.authToken = candTok;
        return state.session.authToken;
      }
    }
    return '';
  }

  async function renewSessionAuthToken(forceMint) {
    if (!state.session) return '';
    const currentTok = cleanStr(state.session.authToken);
    if (!forceMint) {
      const recovered = tryRecoverSessionAuthToken();
      if (recovered) return recovered;
    } else {
      const targetEmail = normalizeEmail(state.session.correo);
      const candidateKeys = [
        INV_SESSION_KEY,
        'creata_app4_pilot_session_v1',
        'creata_private_kevin_fotos_v1',
        'creata_private_kevin_hist_v1'
      ];
      for (let i = 0; i < candidateKeys.length; i++) {
        const obj = readJsonStorage(candidateKeys[i], null);
        const storedTok = obj && normalizeEmail(obj.correo) === targetEmail
          ? cleanStr(obj.authToken || (obj.invSession && obj.invSession.authToken))
          : '';
        if (storedTok && storedTok !== currentTok) {
          persistRenewedAuthToken(storedTok);
          return storedTok;
        }
      }
    }
    const key = readStoredAccessKeyFallback(state.session.correo);
    if (!key || !cleanStr(state.session.correo)) return '';
    try {
      const loginRes = await callWebAppPost('inv_login', {
        email: state.session.correo,
        accessKey: key,
        sheetTab: state.session.sheetTab || ''
      }, 15000);
      const minted = cleanStr(
        (loginRes && (loginRes.authToken || (loginRes.user && loginRes.user.authToken))) || ''
      );
      if (minted) {
        persistRenewedAuthToken(minted);
        return minted;
      }
    } catch (eMint) {}
    return '';
  }

  async function sendHistPresenceHeartbeat(forceNow, _isRetry) {
    if (!mounted || !state.session || !cleanStr(state.session.correo)) return;
    if (global.CreataGuard && (global.CreataGuard.blocked || global.CreataGuard.isBlocked)) return;
    const now = Date.now();
    if (!forceNow && (now - _histLastHeartbeatMs) < 45000) return;
    if (!forceNow && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    let token = tryRecoverSessionAuthToken();
    const fallbackKey = readStoredAccessKeyFallback(state.session.correo);
    if (!token && fallbackKey) {
      token = await renewSessionAuthToken(false);
    }
    if (!token && !fallbackKey) return;

    _histLastHeartbeatMs = now;
    const payload = {
      authToken: token,
      advisorEmail: state.session.correo,
      correo: state.session.correo,
      nombre: state.session.nombre || state.session.correo,
      puesto: state.session.puesto || '',
      sheetTab: state.session.sheetTab || '',
      erpStore: state.session.erpStore || '',
      deviceId: getHistPresenceDeviceId(),
      vista: 'historial',
      view: 'historial',
      page: 'historial'
    };
    if (!token && fallbackKey) payload.accessKey = fallbackKey;

    try {
      const hbRes = await callWebAppPost('inv_presence_heartbeat', payload, 8000);
      if (hbRes && hbRes.sessionRevoked === true) {
        if (typeof global.logoutAdvisorSession === 'function') {
          global.logoutAdvisorSession();
        }
        return;
      }
      if (hbRes && hbRes.renewedAuthToken) {
        persistRenewedAuthToken(hbRes.renewedAuthToken);
      }
      if (!_isRetry && hbRes && !hbRes.ok && !hbRes.unavailable && (hbRes.authRequired || !hbRes.error)) {
        const fresh = await renewSessionAuthToken(true);
        if (fresh) {
          _histLastHeartbeatMs = 0;
          sendHistPresenceHeartbeat(true, true);
        }
      }
    } catch (e) {}
  }

  async function fetchPresenceList() {
    if (!state.session) return { ok: false, reason: 'no_token' };
    let token = tryRecoverSessionAuthToken();
    const fallbackKey = readStoredAccessKeyFallback(state.session.correo);
    if (!token) {
      token = await renewSessionAuthToken(false);
    }
    if (!token && !fallbackKey) return { ok: false, reason: 'no_token' };

    const buildPayload = (tok, includeKey) => {
      const p = {
        authToken: tok || '',
        advisorEmail: state.session.correo,
        sheetTab: state.session.sheetTab || ''
      };
      if (includeKey && fallbackKey) p.accessKey = fallbackKey;
      return p;
    };

    try {
      let res = await callWebAppPost('inv_presence_list', buildPayload(token, !token), 18000);
      if (res && res.renewedAuthToken) {
        persistRenewedAuthToken(res.renewedAuthToken);
      }
      if (!res || res.unavailable) {
        res = await callWebAppPost('inv_presence_list', buildPayload(token, !token), 18000);
        if (res && res.renewedAuthToken) {
          persistRenewedAuthToken(res.renewedAuthToken);
        }
      }
      if (res && !res.ok && !res.unavailable && !res.forbidden) {
        const renewed = await renewSessionAuthToken(true);
        if (renewed || fallbackKey) {
          res = await callWebAppPost('inv_presence_list', buildPayload(renewed || token, true), 18000);
          if (res && res.renewedAuthToken) {
            persistRenewedAuthToken(res.renewedAuthToken);
          }
        }
      }
      if (res && res.ok && Array.isArray(res.users)) {
        return res;
      }
      if (res && res.unavailable) {
        return { ok: false, reason: 'unavailable' };
      }
      return { ok: false, reason: 'auth_failed' };
    } catch (e) {
      return { ok: false, reason: 'unavailable' };
    }
  }

  function isPresenceUserInRoleScope(rawUser) {
    const sess = state.session;
    if (!sess || !rawUser || typeof rawUser !== 'object') return false;
    if (sess.isAdmin) return true;
    const rawSuc = cleanStr(rawUser.sucursal || '');
    const rawEmail = normalizeEmail(rawUser.correo || '');
    if (sess.isManager) {
      if (!sess.branches.length) return false;
      return sess.branches.some(b => branchesMatch(b, rawSuc));
    }
    // Advisor: own record or own canonical branch only (no cross-branch leak)
    if (rawEmail && sess.correo && rawEmail === sess.correo) return true;
    if (sess.branches.length > 0 && rawSuc) {
      return sess.branches.some(b => branchesMatch(b, rawSuc));
    }
    return false;
  }

  function ingestPresencePayload(res) {
    if (!res || !res.ok || !Array.isArray(res.users)) {
      const reason = cleanStr(res && res.reason) || 'unavailable';
      state.presenceError = reason;
      if (state.presenceUsers && state.presenceUsers.length > 0 && reason === 'unavailable') {
        return;
      }
      state.presenceUsers = [];
      state.presenceGuests = [];
      state.presenceOnlineCount = 0;
      state.presenceOfflineCount = 0;
      state.presenceGuestOnlineCount = 0;
      state.presenceGuestOfflineCount = 0;
      state.presenceServerTimeMs = 0;
      return;
    }
    state.presenceError = '';

    const serverNow = Number(res.serverTimeMs) > 0 ? Number(res.serverTimeMs) : Date.now();
    const thresholdMs = Number(res.thresholdMs) > 0 ? Number(res.thresholdMs) : 180000;
    const sanitized = [];

    for (let i = 0; i < res.users.length; i++) {
      const raw = res.users[i];
      if (!raw || typeof raw !== 'object') continue;
      if (!isPresenceUserInRoleScope(raw)) continue;

      const nombre = cleanStr(raw.nombre) || 'Usuario';
      const sucursal = cleanStr(raw.sucursal);
      const rol = cleanStr(raw.rol);
      const vista = cleanStr(raw.vista);
      const lastSeenMs = Number(raw.lastSeenMs) > 0 ? Number(raw.lastSeenMs) : 0;
      const online = typeof raw.online === 'boolean'
        ? raw.online
        : Boolean(lastSeenMs > 0 && (serverNow - lastSeenMs) <= thresholdMs);

      // Strictly sanitized object — ZERO passwords, keys, tokens, or sensitive credentials (#15)
      sanitized.push({
        nombre,
        sucursal,
        rol,
        vista,
        online,
        lastSeenMs,
        _search: normalizeSearchText([nombre, sucursal, rol, vista].join(' '))
      });
    }

    sanitized.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      if (b.lastSeenMs !== a.lastSeenMs) return b.lastSeenMs - a.lastSeenMs;
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    const onlineCount = sanitized.filter(u => u.online).length;
    state.presenceUsers = sanitized;
    state.presenceOnlineCount = onlineCount;
    state.presenceOfflineCount = sanitized.length - onlineCount;

    const sanitizedGuests = [];
    const rawGuests = Array.isArray(res.guests) ? res.guests : [];
    const canSeeGuests = Boolean(state.session && (state.session.isAdmin || state.session.isManager));
    if (canSeeGuests) {
      for (let i = 0; i < rawGuests.length; i++) {
        const g = rawGuests[i];
        if (!g || typeof g !== 'object') continue;
        const nombre = cleanStr(g.nombre) || 'Invitado';
        const rol = cleanStr(g.rol) || 'INVITADO (SOLO VER)';
        const vista = cleanStr(g.vista);
        const deviceLabel = cleanStr(g.deviceLabel);
        const slotLabel = cleanStr(g.slotLabel) || (
          (typeof g.activePlaces === 'number' && Number(g.maxPlaces) > 0)
            ? `${g.activePlaces} / ${g.maxPlaces}`
            : ''
        );
        const lastSeenMs = Number(g.lastSeenMs) > 0 ? Number(g.lastSeenMs) : 0;
        const online = typeof g.online === 'boolean'
          ? g.online
          : Boolean(lastSeenMs > 0 && (serverNow - lastSeenMs) <= thresholdMs);
        sanitizedGuests.push({
          nombre,
          sucursal: 'INVITADOS (SOLO VER)',
          rol,
          vista,
          deviceLabel,
          slotLabel,
          isGuest: true,
          online,
          lastSeenMs,
          _search: normalizeSearchText([nombre, 'invitado', rol, vista, deviceLabel, slotLabel].join(' '))
        });
      }
      sanitizedGuests.sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        if (b.lastSeenMs !== a.lastSeenMs) return b.lastSeenMs - a.lastSeenMs;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
    }
    const guestOnlineCount = sanitizedGuests.filter(g => g.online).length;
    state.presenceGuests = sanitizedGuests;
    state.presenceGuestOnlineCount = guestOnlineCount;
    state.presenceGuestOfflineCount = sanitizedGuests.length - guestOnlineCount;
    state.presenceServerTimeMs = serverNow;
  }

  function formatPresenceLastSeen(lastSeenMs, online) {
    if (!lastSeenMs || !isFinite(lastSeenMs) || lastSeenMs <= 0) return 'Sin registro';
    const refNow = state.presenceServerTimeMs > 0 ? state.presenceServerTimeMs : Date.now();
    const diffMs = Math.max(0, refNow - lastSeenMs);
    if (online && diffMs < 60000) return 'Ahora';
    if (diffMs < 60000) return 'Hace 1 min';
    if (diffMs < 3600000) return `Hace ${Math.max(1, Math.floor(diffMs / 60000))} min`;
    const dt = new Date(lastSeenMs);
    const nowDt = new Date(refNow);
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    if (dt.getFullYear() === nowDt.getFullYear() && dt.getMonth() === nowDt.getMonth() && dt.getDate() === nowDt.getDate()) {
      return `${hh}:${mm}`;
    }
    const dd = String(dt.getDate()).padStart(2, '0');
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mo} ${hh}:${mm}`;
  }

  function parseDemandSinStockRows(rawRows) {
    if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
    let hdrIdx = 0;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const r = rawRows[i] || [];
      if (/ID_SOLICITUD|PIEZAS_SOLICITADAS|COMENTARIOS/i.test(cleanStr(r[1]) + ' ' + cleanStr(r[6]) + ' ' + cleanStr(r[7]))) {
        hdrIdx = i;
        break;
      }
    }
    const out = [];
    for (let i = hdrIdx + 1; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const fecha = cleanStr(r[0]);
      const id = cleanStr(r[1]);
      const sku = cleanStr(r[2]).replace(/^'/, '');
      const modelo = cleanStr(r[3]).replace(/^'/, '');
      const categoria = cleanStr(r[4]).replace(/^'/, '');
      const variante = cleanStr(r[5]).replace(/^'/, '');
      const piezas = parseInt(cleanStr(r[6]), 10) || 1;
      const comentarios = cleanStr(r[7]).replace(/^'/, '');
      const stockActual = cleanStr(r[8]).replace(/^'/, '');
      const sucursal = cleanStr(r[9]).replace(/^'/, '');
      const asesor = cleanStr(r[10]).replace(/^'/, '');
      const correo = normalizeEmail(cleanStr(r[11]).replace(/^'/, ''));
      const estatus = (cleanStr(r[12]) || 'PENDIENTE').toUpperCase();
      if (!fecha && !id && !sku && !comentarios) continue;
      out.push({
        kind: 'DEMANDA',
        idx: i + 1,
        fecha,
        ts: parseMxDateTime(fecha),
        id,
        sku,
        modelo,
        categoria,
        variante,
        piezas,
        comentarios,
        stockActual,
        sucursal,
        asesor,
        correo,
        estatus,
        _search: normalizeSearchText([fecha, id, sku, modelo, categoria, variante, comentarios, sucursal, asesor, correo, estatus].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  function parseSuggestionsCompraRows(rawRows) {
    if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
    let hdrIdx = 0;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const r = rawRows[i] || [];
      if (/ID_SUGERENCIA|TIPO_DE_PRODUCTO|COMENTARIOS/i.test(cleanStr(r[1]) + ' ' + cleanStr(r[3]) + ' ' + cleanStr(r[4]))) {
        hdrIdx = i;
        break;
      }
    }
    const out = [];
    for (let i = hdrIdx + 1; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const fecha = cleanStr(r[0]);
      const id = cleanStr(r[1]);
      const ambiente = cleanStr(r[2]).replace(/^'/, '');
      const tipoProducto = cleanStr(r[3]).replace(/^'/, '');
      const comentarios = cleanStr(r[4]).replace(/^'/, '');
      const asesor = cleanStr(r[5]).replace(/^'/, '');
      const puesto = cleanStr(r[6]).replace(/^'/, '');
      const sucursal = cleanStr(r[7]).replace(/^'/, '');
      const estatus = (cleanStr(r[8]) || 'PENDIENTE').toUpperCase();
      if (!fecha && !id && !tipoProducto && !comentarios) continue;
      out.push({
        kind: 'SUGERENCIA',
        idx: i + 1,
        fecha,
        ts: parseMxDateTime(fecha),
        id,
        ambiente,
        tipoProducto,
        comentarios,
        asesor,
        puesto,
        sucursal,
        estatus,
        _search: normalizeSearchText([fecha, id, ambiente, tipoProducto, comentarios, asesor, puesto, sucursal, estatus].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  function parseInitialQuestionRows(rawRows) {
    if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
    let hdrIdx = 0;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const r = rawRows[i] || [];
      if (/ID_REGISTRO|OPCION_CLAVE|COMO_SE_ENTERO/i.test(cleanStr(r[1]) + ' ' + cleanStr(r[2]) + ' ' + cleanStr(r[3]))) {
        hdrIdx = i;
        break;
      }
    }
    const out = [];
    for (let i = hdrIdx + 1; i < rawRows.length; i++) {
      const r = rawRows[i] || [];
      const fecha = cleanStr(r[0]);
      const id = cleanStr(r[1]);
      const opcionClave = cleanStr(r[2]).replace(/^'/, '');
      const comoSeEntero = cleanStr(r[3]).replace(/^'/, '');
      const tienda = cleanStr(r[4]).replace(/^'/, '') || 'SIN TIENDA';
      const asesor = cleanStr(r[5]).replace(/^'/, '');
      const correo = normalizeEmail(r[6]);
      const puesto = cleanStr(r[7]).replace(/^'/, '');
      const dispositivo = cleanStr(r[8]).replace(/^'/, '');
      if (!fecha && !id && !comoSeEntero && !opcionClave) continue;
      out.push({
        idx: i + 1,
        fecha,
        ts: parseMxDateTime(fecha),
        id,
        opcionClave: opcionClave || comoSeEntero || 'OTRO',
        comoSeEntero: comoSeEntero || opcionClave || 'Otro',
        tienda,
        tiendaErp: tienda,
        sucursal: tienda,
        asesor,
        nombreAsesor: asesor,
        correoAsesor: correo,
        puesto,
        dispositivo,
        _search: normalizeSearchText([fecha, id, opcionClave, comoSeEntero, tienda, asesor, correo, puesto, dispositivo].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  // ============================================================================
  // CAMBIOS EN BODEGAS (PARSEO + RESOLUCIÓN DE FOTO POR SKU SIN IMÁGENES ROTAS)
  // ============================================================================
  function resolveProductPhotoBySku(skuRaw, rowFotoUrl) {
    const direct = resolveDrivePhotoPreview(rowFotoUrl, '');
    if (direct) return direct;

    const sku = cleanStr(skuRaw).toUpperCase();
    if (!sku) return '';

    try {
      const invArr = Array.isArray(global.CREATA_INV_DATA) ? global.CREATA_INV_DATA : null;
      if (invArr && invArr.length) {
        for (let i = 0; i < invArr.length; i++) {
          const it = invArr[i];
          if (!it) continue;
          const itSku = cleanStr(it.s || it.sku).toUpperCase();
          if (itSku === sku) {
            const found = resolveDrivePhotoPreview(it.f || it.foto || it.photoUrl || it.fotoUrl || '', '');
            if (found) return found;
            break;
          }
        }
      }
    } catch (eInvPh) {}

    try {
      const pRows = Array.isArray(state.photoRows) ? state.photoRows : [];
      for (let j = 0; j < pRows.length; j++) {
        const pr = pRows[j];
        if (pr && cleanStr(pr.sku).toUpperCase() === sku && pr.previewUrl) {
          return pr.previewUrl;
        }
      }
    } catch (ePhRow) {}

    return '';
  }

  function parseCambiosBodegasRows(rawInput) {
    if (!Array.isArray(rawInput) || !rawInput.length) return [];
    const out = [];
    const first = rawInput[0];

    if (first && typeof first === 'object' && !Array.isArray(first)) {
      for (let i = 0; i < rawInput.length; i++) {
        const it = rawInput[i] || {};
        const sku = cleanStr(it.sku || it.SKU).toUpperCase();
        const fechaHora = cleanStr(it.fechaHora || it.FECHA_HORA || it.fecha);
        if (!sku && !fechaHora) continue;
        const nombre = cleanStr(it.nombre || it.NOMBRE);
        const proveedor = cleanStr(it.proveedor || it.PROVEEDOR);
        const tipoCambio = cleanStr(it.tipoCambio || it.TIPO_CAMBIO).toUpperCase() || 'ENTRADA';
        const bodegaUbicacion = cleanStr(it.bodegaUbicacion || it.BODEGA_UBICACION || it.bodega);
        const antes = cleanStr(it.antes !== undefined ? it.antes : it.ANTES);
        const despues = cleanStr(it.despues !== undefined ? it.despues : it.DESPUES);
        const delta = cleanStr(it.delta !== undefined ? it.delta : it.DELTA);
        const totalAntesDespues = cleanStr(it.totalAntesDespues || it.TOTAL_ANTES_DESPUES);
        const fotoUrl = cleanStr(it.fotoUrl || it.FOTO_URL);
        out.push({
          idx: rawInput.length - i,
          fechaHora,
          ts: parseMxDateTime(fechaHora),
          sku,
          nombre,
          proveedor,
          tipoCambio,
          bodegaUbicacion,
          antes,
          despues,
          delta,
          totalAntesDespues,
          fotoUrl,
          _search: normalizeSearchText([fechaHora, sku, nombre, proveedor, tipoCambio, bodegaUbicacion, antes, despues, delta, totalAntesDespues].join(' '))
        });
      }
      out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
      return out;
    }

    let startIdx = 0;
    if (Array.isArray(first) && /FECHA/i.test(cleanStr(first[0])) && /SKU/i.test(cleanStr(first[1]))) {
      startIdx = 1;
    }
    for (let i = startIdx; i < rawInput.length; i++) {
      const r = rawInput[i] || [];
      const fechaHora = cleanStr(r[0]);
      const sku = cleanStr(r[1]).toUpperCase();
      if (!sku && !fechaHora) continue;
      const nombre = cleanStr(r[2]);
      const proveedor = cleanStr(r[3]);
      const tipoCambio = cleanStr(r[4]).toUpperCase() || 'ENTRADA';
      const bodegaUbicacion = cleanStr(r[5]);
      const antes = cleanStr(r[6]);
      const despues = cleanStr(r[7]);
      const delta = cleanStr(r[8]);
      const totalAntesDespues = cleanStr(r[9]);
      const fotoUrl = cleanStr(r[10]);
      out.push({
        idx: i + 1,
        fechaHora,
        ts: parseMxDateTime(fechaHora),
        sku,
        nombre,
        proveedor,
        tipoCambio,
        bodegaUbicacion,
        antes,
        despues,
        delta,
        totalAntesDespues,
        fotoUrl,
        _search: normalizeSearchText([fechaHora, sku, nombre, proveedor, tipoCambio, bodegaUbicacion, antes, despues, delta, totalAntesDespues].join(' '))
      });
    }
    out.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return out;
  }

  // ============================================================================
  // CACHÉ SWR INSTANTÁNEO + APLICACIÓN UNIFICADA DE ESTADO
  // ============================================================================
  function getHistFastCacheKey() {
    if (!state.session || !state.session.correo) return '';
    return HIST_FAST_CACHE_PREFIX + normalizeEmail(state.session.correo) + ':' + (state.session.isAdmin ? 'admin' : state.role);
  }

  function hydrateHistFastCache() {
    try {
      const key = getHistFastCacheKey();
      if (!key) return false;
      const cached = readJsonStorage(key, null);
      if (!cached || typeof cached !== 'object' || !cached.savedAt) return false;
      if ((Date.now() - Number(cached.savedAt)) > HIST_FAST_CACHE_TTL_MS) return false;
      if (Array.isArray(cached.quoteRows)) state.quoteRows = cached.quoteRows.filter(isEligibleAppQuote);
      if (Array.isArray(cached.seguimientoEntries)) {
        state.seguimientoEntries = cached.seguimientoEntries.filter((e) => {
          if (!e) return false;
          const k = cleanStr(e.kind).toUpperCase();
          if (!['CIERRE', 'WHATSAPP', 'EMAIL', 'TELEFONO'].includes(k)) return false;
          const txt = [e.asesor, e.accion, e.detalle].join(' ');
          return !/COTIZADOR_MODAL_ENVIAR|AppsScript\s*Cloud|Sistema\s+Autom[aá]tico|\bSYNC(?:_ERP|_AUTO)?\b|Archivado autom[aá]ticamente|Venta concretada en S\s*Muebler[ií]a|Cancelada en S\s*Muebler[ií]a/i.test(txt);
        });
      }
      if (Array.isArray(cached.historialRows)) state.historialRows = cached.historialRows.filter(isCommercialHistorialEntry);
      if (Array.isArray(cached.bodegaChanges)) state.bodegaChanges = cached.bodegaChanges;
      if (Array.isArray(cached.initialQuestionRows)) state.initialQuestionRows = cached.initialQuestionRows;
      if (Array.isArray(cached.photoRows)) state.photoRows = cached.photoRows;
      if (Array.isArray(cached.demandRows)) state.demandRows = cached.demandRows;
      if (Array.isArray(cached.suggestionRows)) state.suggestionRows = cached.suggestionRows;
      if (Array.isArray(cached.catalogRows) && cached.catalogRows.length) {
        state.catalogRows = cached.catalogRows;
        state.catalogsLoaded = true;
      }
      if (cached.rev) state.fastSnapRev = String(cached.rev);
      if (cached.lastSyncLabel) {
        state.lastSyncLabel = String(cached.lastSyncLabel);
        const syncLbl = $('hist_liveSyncText');
        if (syncLbl) syncLbl.textContent = state.lastSyncLabel;
      }
      if (cached.presence) {
        ingestPresencePayload(cached.presence);
      }
      markAllTabsDirty();
      return Boolean(
        state.quoteRows.length ||
        state.seguimientoEntries.length ||
        state.historialRows.length ||
        state.initialQuestionRows.length ||
        state.catalogRows.length
      );
    } catch (e) {
      return false;
    }
  }

  function saveHistFastCache(extraPresence) {
    try {
      const key = getHistFastCacheKey();
      if (!key) return;
      const payload = {
        savedAt: Date.now(),
        rev: state.fastSnapRev || '',
        lastSyncLabel: state.lastSyncLabel || '',
        quoteRows: (state.quoteRows || []).slice(0, 400),
        seguimientoEntries: (state.seguimientoEntries || []).slice(0, 400),
        historialRows: (state.historialRows || []).slice(0, 500),
        bodegaChanges: (state.bodegaChanges || []).slice(0, 300),
        initialQuestionRows: (state.initialQuestionRows || []).slice(0, 400),
        photoRows: (state.photoRows || []).slice(0, 200),
        demandRows: (state.demandRows || []).slice(0, 200),
        suggestionRows: (state.suggestionRows || []).slice(0, 200),
        catalogRows: (state.catalogRows || []).slice(0, 200).map(c => {
          const copy = Object.assign({}, c);
          delete copy.payload;
          delete copy.payloadJson;
          return copy;
        }),
        presence: extraPresence || null
      };
      const raw = JSON.stringify(payload);
      if (raw.length <= HIST_FAST_CACHE_MAX_BYTES) {
        global.localStorage.setItem(key, raw);
      }
    } catch (e) {}
  }

  function applySyncedSheetsToState(o) {
    const isAdmin = Boolean(state.session && state.session.isAdmin);
    const parsedHist = Array.isArray(o.histRaw) ? parseHistorialSheetRows(o.histRaw) : [];
    const baseQuotes = Array.isArray(o.quotesRaw) ? parseQuotesSheetRows(o.quotesRaw) : [];
    const withCreataQuotes = mergeCotizacionesCreataRows(baseQuotes, o.cotCreataRaw);
    const allQuotes = mergeCotizacionesCreataRows(withCreataQuotes, o.cotArchivadasRaw);
    const allTimeline = buildUnifiedSeguimientoData(allQuotes, o.cierresRaw, o.histMovRaw, parsedHist);

    // Enforce strict app-only quote cutoff (>= 23/12/2026 / anchor DTC35051) + role scoping
    state.quoteRows = allQuotes.filter(q => isEligibleAppQuote(q) && isRecordInRoleScope(q));
    state.seguimientoEntries = allTimeline.filter(isRecordInRoleScope);
    // Bitácora principal filtrada estrictamente a los 4 módulos creados dentro de la app
    // (Cotizaciones, Seguimientos, Catálogos y Cuestionarios), excluyendo ruido ERP/sistema/sesiones/fotos
    state._rawHistorialRows = isAdmin ? parsedHist : [];
    state.historialRows = isAdmin ? parsedHist.filter(isCommercialHistorialEntry) : [];
    if (isAdmin) {
      if (Array.isArray(o.cambiosBodegas)) {
        state.bodegaChanges = parseCambiosBodegasRows(o.cambiosBodegas);
      } else if (Array.isArray(o.cambiosBodegasRaw)) {
        state.bodegaChanges = parseCambiosBodegasRows(o.cambiosBodegasRaw);
      }
    } else {
      state.bodegaChanges = [];
    }
    // Evitar condición de carrera: solo reemplazar initialQuestionRows si vino un array real
    if (Array.isArray(o.initialQRaw)) {
      state.initialQuestionRows = parseInitialQuestionRows(o.initialQRaw).filter(isRecordInRoleScope);
    }

    if (isAdmin) {
      if (Array.isArray(o.demandRaw)) state.demandRows = parseDemandSinStockRows(o.demandRaw);
      if (Array.isArray(o.sugRaw)) state.suggestionRows = parseSuggestionsCompraRows(o.sugRaw);
      const basePhotos = Array.isArray(o.photosRaw) ? parsePhotosSheetRows(o.photosRaw) : [];
      state.photoRows = mergeDrivePhotosFromHistorial(basePhotos, parsedHist);
    } else {
      state.demandRows = [];
      state.suggestionRows = [];
      state.photoRows = [];
    }

    if (Array.isArray(o.catalogItems)) {
      state.catalogRows = o.catalogItems;
      state.catalogsLoaded = true;
      state.catalogsError = '';
    }

    if (o.presenceRes) {
      ingestPresencePayload(o.presenceRes);
      if (global.CreataLiveAlerts && typeof global.CreataLiveAlerts.ingestPresenceSnapshot === 'function') {
        try { global.CreataLiveAlerts.ingestPresenceSnapshot(o.presenceRes); } catch (ePresAlert) {}
      }
    }

    state.lastSyncLabel = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const syncLbl = $('hist_liveSyncText');
    if (syncLbl) syncLbl.textContent = state.lastSyncLabel;
    markAllTabsDirty();
  }

  // ============================================================================
  // SINCRONIZACIÓN EN VIVO (1 POST hist_get_fast_snapshot + respaldo no bloqueante)
  // ============================================================================
  async function syncAllProjectHistory(silent) {
    if (!mounted || !state.session || state.syncInFlight) return;
    state.syncInFlight = true;
    const seq = ++_histSyncSeq;

    const refreshBtn = $('hist_btnRefreshLive');
    const syncIcon = $('hist_syncIcon');
    if (!silent && refreshBtn) refreshBtn.disabled = true;
    if (syncIcon) syncIcon.classList.add('cm-spin');

    try {
      const isAdmin = state.session.isAdmin;
      const segAuthToken = cleanStr(state.session.authToken || '');

      // 1) Ruta rápida consolidada: 1 sola petición POST con sinceRev / noop
      if (segAuthToken) {
        const snapRes = await callWebAppPost('hist_get_fast_snapshot', {
          authToken: segAuthToken,
          advisorEmail: state.session.correo,
          sheetTab: state.session.sheetTab || (isAdmin ? 'CUENTAS ADMINISTRATIVAS' : ''),
          sinceRev: state.fastSnapRev || '',
          force: !silent && !state.fastSnapRev,
          includePresence: true
        }, 18000).catch(() => null);

        if (!mounted || seq !== _histSyncSeq) return;

        if (snapRes && snapRes.ok && snapRes.mode === 'noop') {
          if (snapRes.rev) state.fastSnapRev = String(snapRes.rev);
          if (snapRes.presence) {
            ingestPresencePayload(snapRes.presence);
            if (global.CreataLiveAlerts && typeof global.CreataLiveAlerts.ingestPresenceSnapshot === 'function') {
              try { global.CreataLiveAlerts.ingestPresenceSnapshot(snapRes.presence); } catch (ePresNoop) {}
            }
          }
          state.lastSyncLabel = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
          const syncLbl = $('hist_liveSyncText');
          if (syncLbl) syncLbl.textContent = state.lastSyncLabel;
          if (!_histCheckpointRestoredOnce) {
            restoreHistCheckpointOnce();
          } else {
            renderKpisAndCounts();
            renderPresencePanel();
          }
          return;
        }

        if (snapRes && snapRes.ok && snapRes.mode === 'full' && snapRes.sheets && typeof snapRes.sheets === 'object') {
          if (snapRes.rev) state.fastSnapRev = String(snapRes.rev);
          const shFast = snapRes.sheets;
          applySyncedSheetsToState({
            quotesRaw: shFast.COTIZACIONES_EN_VIVO,
            histRaw: shFast.HISTORIAL,
            cierresRaw: shFast.CIERRES_COTIZACIONES,
            histMovRaw: shFast.HISTORIAL_MOVIMIENTOS,
            cotCreataRaw: shFast.COTIZACIONES_CREATA,
            cotArchivadasRaw: shFast.COTIZACIONES_ARCHIVADAS,
            initialQRaw: shFast.PREGUNTA_INICIAL,
            photosRaw: shFast['FOTOS NUEVAS'],
            demandRaw: shFast.DEMANDA_SIN_STOCK,
            sugRaw: shFast.SUGERENCIAS_DE_COMPRA,
            cambiosBodegasRaw: shFast.CAMBIOS_BODEGAS,
            cambiosBodegas: Array.isArray(snapRes.cambiosBodegas) ? snapRes.cambiosBodegas : null,
            catalogItems: Array.isArray(snapRes.catalogItems) ? snapRes.catalogItems : null,
            presenceRes: snapRes.presence || null
          });
          saveHistFastCache(snapRes.presence || null);
          populateDynamicFilterSelects();
          if (!_histCheckpointRestoredOnce) {
            restoreHistCheckpointOnce();
          } else {
            renderAll();
          }
          return;
        }
      }

      // 2) Respaldo compatible (si el backend aún no publica hist_get_fast_snapshot)
      const segStateJob = segAuthToken
        ? callWebAppPost('seg_get_state', {
            authToken: segAuthToken,
            advisorEmail: state.session.correo,
            sheetTab: state.session.sheetTab || (isAdmin ? 'CUENTAS ADMINISTRATIVAS' : ''),
            includeInventory: false
          }, 18000).catch(() => null)
        : Promise.resolve(null);

      const jobs = [
        fetchSheetRows('COTIZACIONES_EN_VIVO', 'A:Z', SHEET_ID),
        isAdmin ? fetchSheetRows('HISTORIAL', 'A:J', SHEET_ID) : Promise.resolve(null),
        segStateJob,
        fetchPresenceList()
      ];

      // Cargas secundarias en paralelo NO bloqueante (evita bloqueo JSONP de 11s en hojas ausentes)
      fetchSheetRows('PREGUNTA_INICIAL', 'A:I', SHEET_ID).then((pregRawBg) => {
        if (!mounted || seq !== _histSyncSeq || !Array.isArray(pregRawBg)) return;
        state.initialQuestionRows = parseInitialQuestionRows(pregRawBg).filter(isRecordInRoleScope);
        state.dirtyTabs.cuestionario = true;
        populateDynamicFilterSelects();
        renderKpisAndCounts();
        if (state.activeTab === 'cuestionario' || !isHistViewportDesktopOnly() && !isHistViewportMobileOnly()) {
          renderCuestionarioTab();
        }
      }).catch(() => {});

      if (isAdmin) {
        Promise.all([
          fetchSheetRows('DEMANDA_SIN_STOCK', 'A:M', SHEET_ID).catch(() => null),
          fetchSheetRows('SUGERENCIAS_DE_COMPRA', 'A:I', SHEET_ID).catch(() => null),
          fetchSheetRows('FOTOS NUEVAS', 'A:J', SHEET_ID).catch(() => null),
          fetchSheetRows('CAMBIOS_BODEGAS', 'A:K', SHEET_ID).catch(() => null)
        ]).then(([demandRawBg, sugRawBg, photosRawBg, cambiosBodBg]) => {
          if (!mounted || seq !== _histSyncSeq) return;
          if (Array.isArray(demandRawBg)) state.demandRows = parseDemandSinStockRows(demandRawBg);
          if (Array.isArray(sugRawBg)) state.suggestionRows = parseSuggestionsCompraRows(sugRawBg);
          if (Array.isArray(photosRawBg) && photosRawBg.length) {
            const baseP = parsePhotosSheetRows(photosRawBg);
            state.photoRows = mergeDrivePhotosFromHistorial(baseP, state._rawHistorialRows || state.historialRows);
            state.dirtyTabs.photos = true;
          }
          if (Array.isArray(cambiosBodBg)) {
            state.bodegaChanges = parseCambiosBodegasRows(cambiosBodBg);
            state.dirtyTabs.bodegas = true;
            populateDynamicFilterSelects();
          }
          state.dirtyTabs.stocksug = true;
          renderKpisAndCounts();
          if (state.activeTab === 'stocksug' || (!isHistViewportDesktopOnly() && !isHistViewportMobileOnly())) renderStockSugTab();
          if (state.activeTab === 'photos' || (!isHistViewportDesktopOnly() && !isHistViewportMobileOnly())) renderPhotosTab();
          if (state.activeTab === 'bodegas' || (!isHistViewportDesktopOnly() && !isHistViewportMobileOnly())) renderBodegasTab();
        }).catch(() => {});
      }

      const [quotesRaw, histRaw, segStateRes, presenceRes] = await Promise.all(jobs);
      if (!mounted || seq !== _histSyncSeq) return;

      const sh = (segStateRes && segStateRes.ok && segStateRes.sheets && typeof segStateRes.sheets === 'object') ? segStateRes.sheets : {};
      const cierresRaw = Array.isArray(sh.CIERRES_COTIZACIONES)
        ? sh.CIERRES_COTIZACIONES
        : ((segStateRes && segStateRes.ok && Array.isArray(segStateRes.cierresRows)) ? segStateRes.cierresRows : null);
      const histMovRaw = Array.isArray(sh.HISTORIAL_MOVIMIENTOS)
        ? sh.HISTORIAL_MOVIMIENTOS
        : ((segStateRes && segStateRes.ok && Array.isArray(segStateRes.histMovRows)) ? segStateRes.histMovRows : null);
      const cotCreataRaw = Array.isArray(sh.COTIZACIONES_CREATA)
        ? sh.COTIZACIONES_CREATA
        : ((segStateRes && segStateRes.ok && Array.isArray(segStateRes.cotCreataRows)) ? segStateRes.cotCreataRows : null);
      const cotArchivadasRaw = Array.isArray(sh.COTIZACIONES_ARCHIVADAS)
        ? sh.COTIZACIONES_ARCHIVADAS
        : ((segStateRes && segStateRes.ok && Array.isArray(segStateRes.cotArchivadasRows)) ? segStateRes.cotArchivadasRows : null);

      applySyncedSheetsToState({
        quotesRaw,
        histRaw,
        cierresRaw,
        histMovRaw,
        cotCreataRaw,
        cotArchivadasRaw,
        initialQRaw: null,
        photosRaw: null,
        presenceRes
      });
      saveHistFastCache(presenceRes || null);

      populateDynamicFilterSelects();
      if (!_histCheckpointRestoredOnce) {
        restoreHistCheckpointOnce();
      } else {
        renderAll();
      }
    } catch (err) {
      if (mounted && seq === _histSyncSeq) {
        if (!_histCheckpointRestoredOnce) {
          restoreHistCheckpointOnce();
        } else {
          renderAll();
        }
      }
    } finally {
      if (seq === _histSyncSeq) {
        state.syncInFlight = false;
      }
      if (refreshBtn) refreshBtn.disabled = false;
      if (syncIcon) syncIcon.classList.remove('cm-spin');
    }
  }

  // ============================================================================
  // SHELL HTML IN-APP (IDs hist_, 100% DELEGADO, CERO LINKS EXTERNOS / DRIVE)
  // ============================================================================
  function buildPresencePanelMarkup() {
    return `
      <section id="hist_presencePanel" class="cm-hist-presence" aria-label="Conectados">
        <div class="cm-hist-presence-head">
          <div class="cm-hist-presence-summary">
            <h2 class="cm-hist-section-title" style="margin:0;">Equipo</h2>
            <span class="cm-hist-presence-stat is-online">
              <span class="cm-presence-dot is-online" aria-hidden="true"></span>
              <strong id="hist_presenceOnlineCount" class="cm-tabular">0</strong> Conectados
            </span>
            <span class="cm-hist-presence-stat is-offline">
              <span class="cm-presence-dot is-offline" aria-hidden="true"></span>
              <strong id="hist_presenceOfflineCount" class="cm-tabular">0</strong> Desconectados
            </span>
            <span class="cm-hist-presence-stat" id="hist_presenceGuestsStat">
              <strong id="hist_presenceGuestOnlineCount" class="cm-tabular">0</strong> Invitados en línea
            </span>
          </div>
          <div class="cm-hist-presence-filters" role="group" aria-label="Filtrar estado">
            <button type="button" class="cm-hist-filter-pill is-active" data-hist-presence-filter="ALL">Todos</button>
            <button type="button" class="cm-hist-filter-pill" data-hist-presence-filter="ONLINE">Conectados</button>
            <button type="button" class="cm-hist-filter-pill" data-hist-presence-filter="OFFLINE">Desconectados</button>
            <button type="button" class="cm-hist-filter-pill" data-hist-presence-filter="GUESTS">Invitados</button>
          </div>
        </div>
        <div id="hist_presenceList" class="cm-hist-presence-grid"></div>
      </section>
    `;
  }

  function buildModuleMarkup() {
    const isAdmin = Boolean(state.session && state.session.isAdmin);
    const isKevinExclusive = isExclusiveKevinSession();
    const tabsHtml = isAdmin
      ? `
        <button type="button" id="hist_tabBtn_overview" class="cm-hist-tab" data-hist-tab="overview">Resumen</button>
        <button type="button" id="hist_tabBtn_quotes" class="cm-hist-tab" data-hist-tab="quotes">Cotizaciones <span id="hist_tabCountQuotes" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_seguimiento" class="cm-hist-tab" data-hist-tab="seguimiento">Seguimiento <span id="hist_tabCountSeg" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_catalogs" class="cm-hist-tab" data-hist-tab="catalogs">Catálogos <span id="hist_tabCountCatalogs" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_cuestionario" class="cm-hist-tab" data-hist-tab="cuestionario">Cuestionario <span id="hist_tabCountCuestionario" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_historial" class="cm-hist-tab" data-hist-tab="historial">Bitácora <span id="hist_tabCountHistorial" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_bodegas" class="cm-hist-tab" data-hist-tab="bodegas">📦 Cambios en bodegas <span id="hist_tabCountBodegas" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_stocksug" class="cm-hist-tab" data-hist-tab="stocksug">Sin Stock / Sug. <span id="hist_tabCountStockSug" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_photos" class="cm-hist-tab" data-hist-tab="photos">Fotos <span id="hist_tabCountPhotos" class="cm-hist-tab-count">0</span></button>
        ${isKevinExclusive ? `<button type="button" id="hist_tabBtn_users" class="cm-hist-tab" data-hist-tab="users">👥 Usuarios <span id="hist_tabCountUsers" class="cm-hist-tab-count">0</span></button>` : ''}
      `
      : `
        <button type="button" id="hist_tabBtn_quotes" class="cm-hist-tab" data-hist-tab="quotes">Cotizaciones <span id="hist_tabCountQuotes" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_seguimiento" class="cm-hist-tab" data-hist-tab="seguimiento">Seguimiento <span id="hist_tabCountSeg" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_catalogs" class="cm-hist-tab" data-hist-tab="catalogs">Catálogos <span id="hist_tabCountCatalogs" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_cuestionario" class="cm-hist-tab" data-hist-tab="cuestionario">Cuestionario <span id="hist_tabCountCuestionario" class="cm-hist-tab-count">0</span></button>
        <button type="button" id="hist_tabBtn_presence" class="cm-hist-tab" data-hist-tab="presence">Conectados <span id="hist_tabCountPresence" class="cm-hist-tab-count">0</span></button>
      `;

    return `
      <header class="cm-topbar">
        <div class="cm-topbar-inner">
          <div class="cm-topbar-left">
            <button type="button" class="cm-btn cm-btn-back" data-hist-action="close-module" aria-label="Volver">← Volver</button>
            <h1 class="cm-title">Historial</h1>
            <span id="hist_scopeChip" class="cm-subtitle-chip"></span>
          </div>
          <div class="cm-topbar-right">
            <span id="hist_liveSyncText" class="cm-subtitle-chip cm-mono"></span>
            ${isKevinExclusive ? `<button type="button" id="hist_btnKevinArchiveAnalyze" class="cm-btn cm-btn-primary" data-hist-action="kevin-archive-analyze" title="Archivar cerradas/canceladas, respaldar hojas y llenar correo con análisis de por qué no se cierran las ventas">📦 Archivar y Analizar</button>` : ''}
            ${isKevinExclusive ? `<button type="button" id="hist_btnPush247" class="cm-btn" data-hist-action="open-push247" title="Configurar notificaciones 24/7 en celular y PC incluso con la app cerrada">📲 Push 24/7</button>` : ''}
            <button type="button" id="hist_btnLiveAlerts" class="cm-btn" data-hist-action="live-alerts" title="Activar avisos en vivo de cotizaciones y fallas">🔔 Alertas</button>
            <button type="button" id="hist_btnRefreshLive" class="cm-btn cm-btn-icon" data-hist-action="refresh" aria-label="Actualizar"><span id="hist_syncIcon">↻</span></button>
            <button type="button" class="cm-btn" data-hist-action="export-csv">CSV</button>
          </div>
        </div>
      </header>

      <main class="cm-main">
        <!-- 4 KPIs (2x2 mobile, 4-col PC) -->
        <section class="cm-hist-kpis" aria-label="Indicadores">
          <div class="cm-hist-kpi">
            <div class="cm-hist-kpi-label">Cotizado</div>
            <div id="hist_kpiQuotesTotalMxn" class="cm-hist-kpi-val cm-tabular">$0.00</div>
            <div id="hist_kpiQuotesCount" class="cm-hist-kpi-sub">0 cotizaciones</div>
          </div>
          <div class="cm-hist-kpi">
            <div class="cm-hist-kpi-label">Ganadas</div>
            <div id="hist_kpiWonCount" class="cm-hist-kpi-val cm-tabular">0</div>
            <div id="hist_kpiWonSub" class="cm-hist-kpi-sub">0% cierre</div>
          </div>
          <div class="cm-hist-kpi">
            <div class="cm-hist-kpi-label">Seguimiento</div>
            <div id="hist_kpiSegCount" class="cm-hist-kpi-val cm-tabular">0</div>
            <div id="hist_kpiSegSub" class="cm-hist-kpi-sub">0 eventos</div>
          </div>
          <div class="cm-hist-kpi">
            <div id="hist_kpiFourthLabel" class="cm-hist-kpi-label">${isAdmin ? 'Fotos' : 'Ticket prom.'}</div>
            <div id="hist_kpiFourthVal" class="cm-hist-kpi-val cm-tabular">${isAdmin ? '0' : '$0.00'}</div>
            <div id="hist_kpiFourthSub" class="cm-hist-kpi-sub">—</div>
          </div>
        </section>

        <!-- Tabs + Search -->
        <section class="cm-hist-controls">
          <div class="cm-hist-tabs" role="tablist">${tabsHtml}</div>
          <div class="cm-hist-search-wrap">
            <input id="hist_globalSearch" type="search" class="cm-input" placeholder="Folio, cliente, SKU..." autocomplete="off" data-hist-input="search">
            <button type="button" id="hist_btnClearSearch" class="cm-hist-clear-btn cm-hidden" data-hist-action="clear-search" aria-label="Limpiar">✕</button>
          </div>
        </section>

        <!-- TAB: RESUMEN (ADMIN) -->
        ${isAdmin ? `
        <section id="hist_tabPanel_overview" class="cm-hidden" style="display:flex;flex-direction:column;gap:12px;">
          ${buildPresencePanelMarkup()}
          <div class="cm-hist-overview-grid">
            <div class="cm-hist-section">
              <h2 class="cm-hist-section-title">Tiendas</h2>
              <div class="cm-hist-table-wrap">
                <table class="cm-hist-table">
                  <thead><tr><th>Tienda</th><th>Cot.</th><th>Pzas</th><th>Folio</th><th style="text-align:right;">Total</th></tr></thead>
                  <tbody id="hist_overviewStoresTbody"></tbody>
                </table>
              </div>
              <div id="hist_overviewStoresMobile" class="cm-hist-mobile-list"></div>
            </div>
            <div class="cm-hist-section">
              <h2 class="cm-hist-section-title">Asesores</h2>
              <div class="cm-hist-table-wrap">
                <table class="cm-hist-table">
                  <thead><tr><th>Asesor</th><th>Tienda</th><th>Cot.</th><th style="text-align:right;">Total</th></tr></thead>
                  <tbody id="hist_overviewAdvisorsTbody"></tbody>
                </table>
              </div>
              <div id="hist_overviewAdvisorsMobile" class="cm-hist-mobile-list"></div>
            </div>
          </div>
        </section>` : `
        <!-- TAB: CONECTADOS (GERENTES / EQUIPO) -->
        <section id="hist_tabPanel_presence" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          ${buildPresencePanelMarkup()}
        </section>`}

        <!-- TAB: COTIZACIONES -->
        <section id="hist_tabPanel_quotes" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <select id="hist_quotesStoreSelect" class="cm-select" data-hist-change="quotes-store">
                <option value="ALL">Todas las tiendas</option>
              </select>
              <select id="hist_quotesStatusSelect" class="cm-select" data-hist-change="quotes-status">
                <option value="ALL">Todos los estados</option>
                <option value="ABIERTA">Abierta</option>
                <option value="CONTACTADA">Contactada</option>
                <option value="GANADA">Ganada</option>
                <option value="PERDIDA">Perdida</option>
                <option value="CANCELADA">Cancelada</option>
              </select>
            </div>
            <span id="hist_quotesFilterSummary" class="cm-tabular" style="font-size:var(--cm-ui-font);font-weight:700;color:var(--cm-muted);"></span>
          </div>

          <div class="cm-hist-table-wrap">
            <table class="cm-hist-table">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Fecha</th>
                  <th>Tienda</th>
                  <th>Asesor</th>
                  <th>Cliente</th>
                  <th>Partidas</th>
                  <th style="text-align:right;">Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody id="hist_quotesTableBody"></tbody>
            </table>
          </div>
          <div id="hist_quotesMobileList" class="cm-hist-mobile-list"></div>
          <div id="hist_quotesLoadMore"></div>
        </section>

        <!-- TAB: SEGUIMIENTO -->
        <section id="hist_tabPanel_seguimiento" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <button type="button" class="cm-hist-filter-pill is-active" data-hist-seg-kind="ALL">Todos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-seg-kind="CIERRE">Cierres</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-seg-kind="WHATSAPP">WhatsApp</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-seg-kind="TELEFONO">Teléfono</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-seg-kind="EMAIL">Correo</button>
            </div>
            <select id="hist_segStatusSelect" class="cm-select" data-hist-change="seg-status">
              <option value="ALL">Todos</option>
              <option value="GANADA">Ganada</option>
              <option value="PERDIDA">Perdida</option>
              <option value="CANCELADA">Cancelada</option>
              <option value="CONTACTADA">Contactada</option>
            </select>
          </div>

          <div class="cm-hist-table-wrap">
            <table class="cm-hist-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Folio</th>
                  <th>Asesor</th>
                  <th>Cliente</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody id="hist_segTableBody"></tbody>
            </table>
          </div>
          <div id="hist_segMobileList" class="cm-hist-mobile-list"></div>
          <div id="hist_segLoadMore"></div>
        </section>

        <!-- TAB: CUESTIONARIO INICIAL (PREGUNTA_INICIAL) -->
        <section id="hist_tabPanel_cuestionario" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <select id="hist_cuestionarioStoreSelect" class="cm-select" data-hist-change="cuestionario-store">
                <option value="ALL">Todas las tiendas</option>
              </select>
              <select id="hist_cuestionarioOptionSelect" class="cm-select" data-hist-change="cuestionario-option">
                <option value="ALL">Todas las opciones</option>
              </select>
            </div>
            <span id="hist_cuestionarioSummary" class="cm-tabular" style="font-size:var(--cm-ui-font);font-weight:700;color:var(--cm-muted);"></span>
          </div>
          <div id="hist_cuestionarioBreakdown" class="cm-hist-q-breakdown"></div>
          <div class="cm-hist-table-wrap">
            <table class="cm-hist-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>¿Cómo se enteró?</th>
                  <th>Tienda</th>
                  <th>Asesor</th>
                  <th>Dispositivo</th>
                </tr>
              </thead>
              <tbody id="hist_cuestionarioTableBody"></tbody>
            </table>
          </div>
          <div id="hist_cuestionarioMobileList" class="cm-hist-mobile-list"></div>
          <div id="hist_cuestionarioLoadMore"></div>
        </section>

        <!-- TAB: BITÁCORA (ADMIN) -->
        ${isAdmin ? `
        <section id="hist_tabPanel_historial" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <button type="button" class="cm-hist-filter-pill is-active" data-hist-class="ALL">Todos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-class="MOVIMIENTO">Movimientos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-class="FALLO">Fallos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-class="ALERTA">Alertas</button>
            </div>
            <div class="cm-hist-subbar-group">
              <select id="hist_historialCategorySelect" class="cm-select" data-hist-change="hist-category">
                <option value="ALL">App (4 módulos)</option>
                <option value="COTIZACION">Cotizaciones</option>
                <option value="SEGUIMIENTO">Seguimientos</option>
                <option value="CATALOGO">Catálogos</option>
                <option value="CUESTIONARIO">Cuestionarios</option>
                <option value="CLAVES">🔑 Movimientos de claves</option>
              </select>
              <select id="hist_historialBranchSelect" class="cm-select" data-hist-change="hist-branch">
                <option value="ALL">Todas las áreas</option>
              </select>
            </div>
          </div>
          <div id="hist_historialEntriesContainer" class="cm-hist-audit-list"></div>
          <div id="hist_historialLoadMore"></div>
        </section>` : ''}

        <!-- TAB: CAMBIOS EN BODEGAS (ADMIN — EXISTENCIAS POR BODEGA/PISO CON FOTO) -->
        ${isAdmin ? `
        <section id="hist_tabPanel_bodegas" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <button type="button" class="cm-hist-filter-pill is-active" data-hist-bodega-type="ALL">Todos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-bodega-type="ENTRADA">⬆ Entradas</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-bodega-type="SALIDA">⬇ Salidas</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-bodega-type="TRASPASO">⇄ Traspasos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-bodega-type="AGOTADO">⛔ Agotados</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-bodega-type="NUEVO_STOCK">✨ Nuevo stock</button>
            </div>
            <div class="cm-hist-subbar-group">
              <select id="hist_bodegasWarehouseSelect" class="cm-select" data-hist-change="bodegas-warehouse">
                <option value="ALL">Todas las bodegas</option>
              </select>
              <span id="hist_bodegasFilterSummary" class="cm-tabular" style="font-size:var(--cm-ui-font);font-weight:700;color:var(--cm-muted);"></span>
            </div>
          </div>
          <div id="hist_bodegasEntriesContainer" class="cm-hist-audit-list"></div>
          <div id="hist_bodegasLoadMore"></div>
        </section>` : ''}

        <!-- TAB: SIN STOCK Y SUGERENCIAS DE PRODUCTOS (ADMIN) -->
        ${isAdmin ? `
        <section id="hist_tabPanel_stocksug" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <button type="button" class="cm-hist-filter-pill is-active" data-hist-stocksug-kind="ALL">Todos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-stocksug-kind="DEMANDA">📦 Sin Stock</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-stocksug-kind="SUGERENCIA">💡 Sugerencias</button>
            </div>
            <select id="hist_stockSugStatusSelect" class="cm-select" data-hist-change="stocksug-status">
              <option value="ALL">Todos los estatus</option>
              <option value="PENDIENTE">Pendientes</option>
              <option value="EN REVISIÓN">En revisión</option>
              <option value="ATENDIDO">Atendidos</option>
            </select>
          </div>
          <div id="hist_stockSugContainer" class="cm-hist-audit-list"></div>
        </section>` : ''}

        <!-- TAB: CATÁLOGOS CREADOS (creación + respuestas del cliente + visor PDF) -->
        <section id="hist_tabPanel_catalogs" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <button type="button" class="cm-hist-filter-pill is-active" data-hist-catalog-type="ALL">Todos</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-catalog-type="PDF">📄 PDF</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-catalog-type="URL">🔗 Links</button>
              <button type="button" class="cm-hist-filter-pill" data-hist-catalog-type="REPLIED">💬 Respondidos</button>
            </div>
          </div>
          <div id="hist_catalogsContainer" class="cm-hist-audit-list"></div>
        </section>

        <!-- TAB: FOTOS (ADMIN — PROTEGIDAS SIN ENLACES DRIVE NI DESCARGA) -->
        ${isAdmin ? `
        <section id="hist_tabPanel_photos" class="cm-hidden">
          <div id="hist_photosGalleryContainer" class="cm-hist-photos-grid"></div>
          <div id="hist_photosLoadMore"></div>
        </section>` : ''}

        <!-- TAB: USUARIOS Y PERMISOS — CUENTAS ADMINISTRATIVAS (EXCLUSIVO KEVIN) -->
        ${isKevinExclusive ? `
        <section id="hist_tabPanel_users" class="cm-hidden" style="display:flex;flex-direction:column;gap:10px;">
          <div class="cm-hist-subbar">
            <div class="cm-hist-subbar-group">
              <strong style="font-size:12px;">CUENTAS ADMINISTRATIVAS (Permisos J:AB · Plataformas AC:AF · Tiendas V:Z · Contraseñas)</strong>
            </div>
            <div class="cm-hist-subbar-group">
              <button type="button" id="hist_btnReloadUsers" class="cm-btn" data-hist-action="reload-admin-users">↻ Recargar hoja</button>
              <button type="button" id="hist_btnNewAdminUser" class="cm-btn cm-btn-primary" data-hist-action="new-admin-user">➕ Nuevo usuario</button>
            </div>
          </div>
          <div id="hist_adminUsersContainer"></div>
        </section>` : ''}
      </main>

      <!-- MODAL INSPECCIÓN COTIZACIÓN + PDF FORMAL (#3) -->
      <div id="hist_quoteInspectModal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="quote">
        <div class="cm-modal-card" role="dialog" aria-modal="true" aria-labelledby="hist_quoteInspectTitle">
          <div class="cm-modal-head">
            <h2 id="hist_quoteInspectTitle" class="cm-modal-title">Cotización</h2>
            <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="quote" aria-label="Cerrar">&times;</button>
          </div>
          <div id="hist_quoteInspectBody"></div>
        </div>
      </div>

      <!-- MODAL VISOR PDF DE CATÁLOGO GUARDADO -->
      <div id="hist_catalogPdfModal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="catalog-pdf">
        <div class="cm-modal-card cm-modal-lg" role="dialog" aria-modal="true" aria-labelledby="hist_catalogPdfTitle">
          <div class="cm-modal-head">
            <h2 id="hist_catalogPdfTitle" class="cm-modal-title">📄 Catálogo PDF</h2>
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" id="hist_btnCatalogPdfOpenTab" class="cm-btn cm-hidden" data-hist-action="catalog-pdf-open-tab">↗ Abrir</button>
              <button type="button" id="hist_btnCatalogPdfDownloadModal" class="cm-btn cm-btn-primary" data-hist-action="catalog-pdf-download-modal">⬇ Descargar PDF</button>
              <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="catalog-pdf" aria-label="Cerrar">&times;</button>
            </div>
          </div>
          <div id="hist_catalogPdfBody"></div>
        </div>
      </div>

      <!-- MODAL VISTA FOTO (CANVAS / ESCUDO SILENCIOSO, CERO DESCARGA / CERO DRIVE URL) -->
      <div id="hist_photoPreviewModal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="photo">
        <div class="cm-modal-card" role="dialog" aria-modal="true" aria-labelledby="hist_photoPreviewTitle">
          <div class="cm-modal-head">
            <h2 id="hist_photoPreviewTitle" class="cm-modal-title">Foto</h2>
            <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="photo" aria-label="Cerrar">&times;</button>
          </div>
          <div id="hist_photoPreviewBody"></div>
        </div>
      </div>

      ${isKevinExclusive ? `
      <!-- MODAL EXCLUSIVO KEVIN: CORTE, RESGUARDO Y ANÁLISIS DE NO CIERRE DE VENTAS -->
      <div id="hist_kevinArchiveModal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="kevin-archive">
        <div class="cm-modal-card cm-modal-lg cm-hist-exec-modal-card" role="dialog" aria-modal="true" aria-labelledby="hist_kevinArchiveTitle">
          <div class="cm-modal-head">
            <h2 id="hist_kevinArchiveTitle" class="cm-modal-title">📦 Corte de Resguardo y Análisis: ¿Por qué no se cierran las ventas?</h2>
            <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="kevin-archive" aria-label="Cerrar">&times;</button>
          </div>
          <div id="hist_kevinArchiveBody" class="cm-hist-exec-body"></div>
        </div>
      </div>

      <!-- MODAL EXCLUSIVO KEVIN: EDITAR / CREAR USUARIO EN CUENTAS ADMINISTRATIVAS -->
      <div id="hist_userEditModal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="user-edit">
        <div class="cm-modal-card cm-modal-lg" role="dialog" aria-modal="true" aria-labelledby="hist_userEditTitle">
          <div class="cm-modal-head">
            <h2 id="hist_userEditTitle" class="cm-modal-title">👥 Editar usuario y permisos</h2>
            <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="user-edit" aria-label="Cerrar">&times;</button>
          </div>
          <div id="hist_userEditBody"></div>
        </div>
      </div>

      <!-- MODAL EXCLUSIVO KEVIN: NOTIFICACIONES PUSH 24/7 CON APP CERRADA (CELULAR Y PC) -->
      <div id="hist_push247Modal" class="cm-modal-backdrop cm-hidden" data-hist-backdrop="push247">
        <div class="cm-modal-card" role="dialog" aria-modal="true" aria-labelledby="hist_push247Title">
          <div class="cm-modal-head">
            <h2 id="hist_push247Title" class="cm-modal-title">📲 Notificaciones 24/7 (App Cerrada · Celular y PC)</h2>
            <button type="button" class="cm-modal-close" data-hist-action="close-modal" data-modal="push247" aria-label="Cerrar">&times;</button>
          </div>
          <div id="hist_push247Body"></div>
        </div>
      </div>` : ''}

      <div id="hist_toast" class="cm-toast is-hidden" role="status" aria-live="polite">
        <span id="hist_toastMsg"></span>
      </div>
    `;
  }

  // ============================================================================
  // FILTROS Y RENDERERS (TABLAS DESKTOP + TARJETAS MÓVILES)
  // ============================================================================
  function populateDynamicFilterSelects() {
    const branchSel = $('hist_historialBranchSelect');
    if (branchSel) {
      const prevVal = state.historialBranchFilter || 'ALL';
      const branches = Array.from(new Set(state.historialRows.map(r => r.sucursal).filter(Boolean))).sort();
      branchSel.innerHTML = '<option value="ALL">Todas las áreas</option>' +
        branches.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      branchSel.value = branches.includes(prevVal) ? prevVal : 'ALL';
      state.historialBranchFilter = branchSel.value;
    }

    const storeSel = $('hist_quotesStoreSelect');
    if (storeSel) {
      const prevStore = state.quotesStoreFilter || 'ALL';
      const stores = Array.from(new Set(state.quoteRows.map(q => q.tiendaErp).filter(Boolean))).sort();
      storeSel.innerHTML = '<option value="ALL">Todas las tiendas</option>' +
        stores.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
      storeSel.value = stores.includes(prevStore) ? prevStore : 'ALL';
      state.quotesStoreFilter = storeSel.value;
    }

    const qStoreSel = $('hist_cuestionarioStoreSelect');
    if (qStoreSel) {
      const prevQStore = state.cuestionarioStoreFilter || 'ALL';
      const qStores = Array.from(new Set((state.initialQuestionRows || []).map(r => r.tienda).filter(Boolean))).sort();
      qStoreSel.innerHTML = '<option value="ALL">Todas las tiendas</option>' +
        qStores.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
      qStoreSel.value = qStores.includes(prevQStore) ? prevQStore : 'ALL';
      state.cuestionarioStoreFilter = qStoreSel.value;
    }

    const qOptSel = $('hist_cuestionarioOptionSelect');
    if (qOptSel) {
      const prevQOpt = state.cuestionarioOptionFilter || 'ALL';
      const qOpts = Array.from(new Set((state.initialQuestionRows || []).map(r => r.comoSeEntero).filter(Boolean))).sort();
      qOptSel.innerHTML = '<option value="ALL">Todas las opciones</option>' +
        qOpts.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');
      qOptSel.value = qOpts.includes(prevQOpt) ? prevQOpt : 'ALL';
      state.cuestionarioOptionFilter = qOptSel.value;
    }

    const bodSel = $('hist_bodegasWarehouseSelect');
    if (bodSel) {
      const prevBod = state.bodegaWarehouseFilter || 'ALL';
      const bods = Array.from(new Set((state.bodegaChanges || []).map(r => r.bodegaUbicacion).filter(Boolean))).sort();
      bodSel.innerHTML = '<option value="ALL">Todas las bodegas</option>' +
        bods.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      bodSel.value = bods.includes(prevBod) ? prevBod : 'ALL';
      state.bodegaWarehouseFilter = bodSel.value;
    }
  }

  function getFilteredBodegaChanges() {
    const q = normalizeSearchText(state.searchQuery);
    const typeF = state.bodegaTypeFilter || 'ALL';
    const whF = state.bodegaWarehouseFilter || 'ALL';
    return (state.bodegaChanges || []).filter(r => {
      if (typeF !== 'ALL' && r.tipoCambio !== typeF) return false;
      if (whF !== 'ALL' && r.bodegaUbicacion !== whF) return false;
      if (q && !r._search.includes(q)) return false;
      return true;
    });
  }

  function getFilteredHistorial() {
    const q = normalizeSearchText(state.searchQuery);
    const catF = state.historialCategoryFilter || 'ALL';
    const sourceRows = (catF === 'CLAVES' && Array.isArray(state._rawHistorialRows) && state._rawHistorialRows.length)
      ? state._rawHistorialRows
      : state.historialRows;
    return sourceRows.filter(r => {
      if (state.historialClassFilter !== 'ALL' && r.normKind !== state.historialClassFilter) return false;
      if (catF === 'COMERCIAL') {
        if (!isCommercialHistorialEntry(r)) return false;
      } else if (catF === 'CLAVES') {
        if (!(r.isKeyMovement || classifyKeyMovementEntry(r))) return false;
      } else if (catF !== 'ALL') {
        if ((r.category || classifyHistorialCategory(r)) !== catF) return false;
      }
      if (state.historialBranchFilter !== 'ALL' && r.sucursal !== state.historialBranchFilter) return false;
      if (q && !r._search.includes(q)) return false;
      return true;
    });
  }

  function getFilteredQuotes() {
    const q = normalizeSearchText(state.searchQuery);
    return state.quoteRows.filter(item => {
      if (state.quotesStoreFilter !== 'ALL' && item.tiendaErp !== state.quotesStoreFilter) return false;
      if (state.quotesStatusFilter !== 'ALL' && item.segStatus !== state.quotesStatusFilter) return false;
      if (q && !item._search.includes(q)) return false;
      return true;
    });
  }

  function getFilteredSeguimiento() {
    const q = normalizeSearchText(state.searchQuery);
    return state.seguimientoEntries.filter(item => {
      if (state.segKindFilter !== 'ALL' && item.kind !== state.segKindFilter) return false;
      if (state.segStatusFilter !== 'ALL' && item.status !== state.segStatusFilter) return false;
      if (q && !item._search.includes(q)) return false;
      return true;
    });
  }

  function getFilteredCuestionario() {
    const q = normalizeSearchText(state.searchQuery);
    return (state.initialQuestionRows || []).filter(item => {
      if (state.cuestionarioStoreFilter !== 'ALL' && item.tienda !== state.cuestionarioStoreFilter) return false;
      if (state.cuestionarioOptionFilter !== 'ALL' && item.comoSeEntero !== state.cuestionarioOptionFilter) return false;
      if (q && !item._search.includes(q)) return false;
      return true;
    });
  }

  function getFilteredCatalogs() {
    const q = normalizeSearchText(state.searchQuery);
    const typeF = state.catalogTypeFilter || 'ALL';
    return (state.catalogRows || []).filter(function (c) {
      const tUpper = String(c.tipo || '').trim().toUpperCase();
      if (typeF === 'PDF' && tUpper !== 'PDF') return false;
      if (typeF === 'URL' && tUpper === 'PDF') return false;
      if (typeF === 'REPLIED' && !/RESPOND/i.test(c.estatus || '')) return false;
      return !q || normalizeSearchText([c.id, c.nombre, c.cliente, c.asesor, c.sucursal, c.respuesta, c.tipo].join(' ')).includes(q);
    });
  }

  // ---- Catálogos creados: creación + respuesta del cliente + visor PDF (admin ve todos, asesor solo los suyos) ----
  function loadCatalogsFromServer(force) {
    if (state.catalogsLoading) return;
    if (state.catalogsLoaded && !force) { renderCatalogsTab(); return; }
    if (typeof mountOpts.catalogApi !== 'function') {
      state.catalogsError = 'Catálogos no disponibles.';
      renderCatalogsTab();
      return;
    }
    state.catalogsLoading = true;
    state.catalogsError = '';
    renderCatalogsTab();
    const viaSheet = async function () {
      const rows = await fetchSheetRows('CATALOGOS_CREADOS', 'A:O', SHEET_ID).catch(function () { return null; });
      if (!Array.isArray(rows)) return false;
      const me = normalizeEmail(state.session && state.session.correo);
      const isAdm = Boolean(state.session && state.session.isAdmin);
      const out = [];
      for (let i = rows.length - 1; i >= 2; i--) {
        const r = rows[i] || [];
        if (!cleanStr(r[1])) continue;
        if (!isAdm && normalizeEmail(r[6]) !== me) continue;
        const rawP = cleanStr(r[14]);
        out.push({
          fecha: cleanStr(r[0]), id: cleanStr(r[1]), tipo: cleanStr(r[2]), nombre: cleanStr(r[3]), cliente: cleanStr(r[4]),
          asesor: cleanStr(r[5]), correoAsesor: normalizeEmail(r[6]), sucursal: cleanStr(r[7]),
          productos: Number(r[9]) || 0, estatus: cleanStr(r[10]), fechaRespuesta: cleanStr(r[11]),
          respuesta: cleanStr(r[12]), url: cleanStr(r[13]), hasPayload: Boolean(rawP && rawP.charAt(0) === '{')
        });
        if (out.length >= 300) break;
      }
      state.catalogRows = out;
      state.catalogsLoaded = true;
      return true;
    };
    mountOpts.catalogApi('list', { limit: 300 }).then(async function (res) {
      if (res && res.ok && Array.isArray(res.items)) {
        state.catalogRows = res.items;
        state.catalogsLoaded = true;
      } else if (!(await viaSheet())) {
        state.catalogsError = cleanStr(res && res.error) || 'No se pudo cargar.';
      }
    }).catch(async function () {
      if (!(await viaSheet())) state.catalogsError = 'No se pudo cargar.';
    }).then(function () {
      state.catalogsLoading = false;
      if (!mounted) return;
      if (state.activeTab === 'catalogs') {
        try {
          const seenL = JSON.parse(localStorage.getItem('creata_cat_replies_seen_v1') || '{}') || {};
          state.catalogRows.forEach(function (c) { if (/RESPOND/i.test(c.estatus || '')) seenL[c.id] = c.fechaRespuesta || '1'; });
          localStorage.setItem('creata_cat_replies_seen_v1', JSON.stringify(seenL));
        } catch (e) {}
      }
      renderCatalogsTab();
      renderKpisAndCounts();
    });
  }

  function fmtCatalogDate(v) {
    const t = cleanStr(v);
    if (!t) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(t) || /^\d{1,2}\/\d{1,2}\//.test(t)) return t.slice(0, 16);
    const d = new Date(t);
    if (isNaN(d.getTime())) return t;
    return d.toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function parseHistCatalogReplyBrief(rawText) {
    const raw = String(rawText || '').trim();
    const liked = [];
    const seen = {};
    const lineRe = /[•*-]\s*(\d+)\s*x\s*([^\n(]+?)\s*\(\s*SKU:\s*([A-Za-z0-9._-]+)\s*\)/gi;
    let m;
    while ((m = lineRe.exec(raw)) !== null) {
      const sk = String(m[3] || '').trim().toUpperCase();
      if (!sk) continue;
      if (seen[sk]) seen[sk].qty += Math.max(1, parseInt(m[1], 10) || 1);
      else {
        const obj = { sku: sk, qty: Math.max(1, parseInt(m[1], 10) || 1), name: String(m[2] || '').trim() };
        seen[sk] = obj;
        liked.push(obj);
      }
    }
    const sims = [];
    const simM = raw.match(/(?:iguales\/similares|similares)\s+a\s+SKU:\s*([^\n]+)/i);
    if (simM && simM[1]) {
      simM[1].split(/[,\s]+/).forEach(function (s) {
        const k = String(s || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
        if (k && sims.indexOf(k) === -1) sims.push(k);
      });
    }
    const msgM = raw.match(/(?:Mensaje|Duda|Comentario):\s*([^\n]+)/i);
    const comment = msgM ? String(msgM[1] || '').trim() : '';
    const cliM = raw.match(/Cliente:\s*([^\n•*]+?)(?=\s*(?:[•*]\s*\d+\s*x|Mensaje:|Duda:|Comentario:|✨|💬|iguales\/similares|Solicito|$))/i);
    const cli = cliM ? String(cliM[1] || '').trim().replace(/[.:,\s]+$/, '') : '';
    return { liked: liked, sims: sims, comment: comment, clientName: cli, raw: raw };
  }

  function renderHistReplyVisualChipsHtml(parsed) {
    const p = parsed || { liked: [], sims: [], comment: '', raw: '' };
    const likedChips = (p.liked || []).map(function (li) {
      return '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:8px;background:#EDF8F2;border:1px solid #B5E4CC;color:#146342;font-size:11px;font-weight:800;">🛒 '
        + escapeHtml(li.name || li.sku) + ' (' + escapeHtml(li.sku) + ') ×' + li.qty + '</span>';
    }).join('');
    const simChips = (p.sims || []).map(function (sk) {
      return '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:8px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-size:11px;font-weight:800;">💬 Similares: '
        + escapeHtml(sk) + '</span>';
    }).join('');
    return '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;padding:7px 9px;border-radius:8px;background:#FAF8F4;border:1px solid #E6E1D8;">'
      + (p.comment ? '<div style="padding:5px 8px;border-radius:6px;background:#FFFFFF;border-left:3px solid #A38251;font-size:11px;font-weight:700;color:#1A1816;">💬 “' + escapeHtml(p.comment) + '”</div>' : '')
      + ((likedChips || simChips)
        ? ('<div style="display:flex;flex-wrap:wrap;gap:5px;">' + likedChips + simChips + '</div>')
        : (!p.comment ? ('<div style="font-size:11px;color:#334155;font-weight:700;">' + escapeHtml(p.raw || 'Respondió') + '</div>') : ''))
      + '</div>';
  }

  function renderSingleCatalogCardHtml(c, i, replied, parsed, isAdm, maxDisc) {
    const isPdf = String(c.tipo || '').trim().toUpperCase() === 'PDF';
    const typeBadge = isPdf
      ? '<span class="cm-pill cm-pill-bronze">📄 PDF</span>'
      : '<span class="cm-pill cm-pill-slate">🔗 URL</span>';
    const pill = replied ? '<span class="cm-pill cm-pill-emerald">Respondió</span>' : '<span class="cm-pill cm-pill-amber">Enviado</span>';
    const meta = [fmtCatalogDate(c.fechaRespuesta || c.fecha), c.cliente ? ('Cliente: ' + c.cliente) : '', c.productos ? (c.productos + ' prod.') : '', isAdm ? c.asesor : '', c.sucursal || ''].filter(Boolean).join(' · ');
    const hasLiked = Boolean(parsed && parsed.liked && parsed.liked.length);
    const canPdfActions = isPdf || Boolean(c.hasPayload || c.payload);

    return '<article class="cm-hist-audit-item" style="padding:8px 10px;border:1px solid #E8E4DE;border-radius:10px;background:#fff;margin-bottom:7px;">'
      + '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;">'
      + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">'
      + typeBadge
      + (c.url && !isPdf
        ? '<button type="button" data-hist-action="catalog-open-link" data-idx="' + i + '" style="background:none;border:0;padding:0;cursor:pointer;font-family:inherit;text-align:left;font-size:12px;font-weight:800;color:#1D4ED8;text-decoration:underline;overflow-wrap:anywhere;">' + escapeHtml(c.nombre || c.id) + '</button>'
        : '<strong style="font-size:12px;overflow-wrap:anywhere;">' + escapeHtml(c.nombre || c.id) + '</strong>')
      + '</div>' + pill + '</div>'
      + '<div style="font-size:11px;color:#64748B;overflow-wrap:anywhere;margin-top:3px;">' + escapeHtml(meta) + '</div>'
      + (replied
        ? renderHistReplyVisualChipsHtml(parsed)
          + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">'
          + (hasLiked ? '<button type="button" class="cm-btn" data-hist-action="catalog-create-quote" data-idx="' + i + '" title="Candado máx. ' + maxDisc + '%">Crear cotización</button>' : '')
          + '<button type="button" class="cm-btn cm-btn-primary" data-hist-action="catalog-reply" data-idx="' + i + '">Contestar</button>'
          + '</div>'
        : '')
      + '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">'
      + (canPdfActions
        ? '<button type="button" class="cm-btn cm-btn-primary" data-hist-action="catalog-view-pdf" data-idx="' + i + '">👁️ Ver PDF</button>'
          + '<button type="button" class="cm-btn" data-hist-action="catalog-download-pdf" data-idx="' + i + '">⬇️ Descargar PDF</button>'
        : '')
      + (c.url && !isPdf
        ? '<button type="button" class="cm-btn" data-hist-action="catalog-copy" data-idx="' + i + '">📋 Copiar URL</button>'
        : '')
      + '<button type="button" class="cm-btn" data-hist-action="catalog-edit-url" data-idx="' + i + '">✏️ Editar</button>'
      + '</div>'
      + '</article>';
  }

  function renderCatalogsTab() {
    if (state.dirtyTabs) state.dirtyTabs.catalogs = false;
    const box = $('hist_catalogsContainer');
    if (!box) return;
    rootEl?.querySelectorAll('[data-hist-catalog-type]').forEach(b => {
      b.classList.toggle('is-active', (b.getAttribute('data-hist-catalog-type') || 'ALL') === (state.catalogTypeFilter || 'ALL'));
    });
    if (state.catalogsLoading && !state.catalogRows.length) {
      box.innerHTML = '<div class="cm-empty">Cargando…</div>';
      return;
    }
    if (state.catalogsError && !state.catalogRows.length) {
      box.innerHTML = '<div class="cm-empty">' + escapeHtml(state.catalogsError) + '</div>';
      return;
    }
    const list = getFilteredCatalogs();
    box.__catList = list;
    if (!list.length) {
      box.innerHTML = '<div class="cm-empty">Sin catálogos.</div>';
      return;
    }
    const isAdm = Boolean(state.session && state.session.isAdmin);
    const maxDisc = (typeof mountOpts.getMaxDiscountPct === 'function') ? mountOpts.getMaxDiscountPct() : 24;

    // En filtro PDF mostramos el listado directo para abrir/descargar en 1 toque
    if (state.catalogTypeFilter === 'PDF') {
      box.innerHTML = list.map(function (c, i) {
        const replied = /RESPOND/i.test(c.estatus || '');
        const parsed = replied ? parseHistCatalogReplyBrief(c.respuesta) : null;
        return renderSingleCatalogCardHtml(c, i, replied, parsed, isAdm, maxDisc);
      }).join('');
      return;
    }

    // Agrupar en 1 solo espacio por cliente para no ensuciar la vista; al seleccionar abre el historial de ese cliente
    const groupsMap = {};
    const groups = [];
    list.forEach(function (c, idx) {
      const replied = /RESPOND/i.test(c.estatus || '');
      const parsed = replied ? parseHistCatalogReplyBrief(c.respuesta) : null;
      const cliLabel = cleanStr(c.cliente || (parsed && parsed.clientName) || '');
      const grpKey = cliLabel ? ('CLI:' + normalizeSearchText(cliLabel)) : ('DOC:' + cleanStr(c.id || idx));
      let grp = groupsMap[grpKey];
      if (!grp) {
        grp = {
          key: grpKey,
          label: cliLabel || cleanStr(c.nombre || c.id || 'Catálogo'),
          rows: [],
          repliedCount: 0,
          pdfCount: 0,
          latest: c,
          latestParsed: null
        };
        groupsMap[grpKey] = grp;
        groups.push(grp);
      }
      grp.rows.push({ c: c, idx: idx, replied: replied, parsed: parsed });
      if (String(c.tipo || '').trim().toUpperCase() === 'PDF') grp.pdfCount++;
      if (replied) {
        grp.repliedCount++;
        if (!grp.latestParsed) grp.latestParsed = parsed;
      }
    });

    const activeGrp = state.selectedCatalogGroupKey
      ? groups.find(function (g) { return g.key === state.selectedCatalogGroupKey; })
      : null;

    if (activeGrp) {
      const threadHtml = activeGrp.rows.map(function (row) {
        return renderSingleCatalogCardHtml(row.c, row.idx, row.replied, row.parsed, isAdm, maxDisc);
      }).join('');

      box.innerHTML = '<div style="margin-bottom:8px;display:flex;align-items:center;gap:8px;">'
        + '<button type="button" class="cm-btn" data-hist-action="catalog-back-groups">← Clientes</button>'
        + '<strong style="font-size:12px;">' + escapeHtml(activeGrp.label) + ' (' + activeGrp.rows.length + ')</strong>'
        + '</div>' + threadHtml;
      return;
    }

    box.innerHTML = groups.map(function (grp) {
      const lp = grp.latestParsed;
      const likedCnt = lp && lp.liked ? lp.liked.length : 0;
      const simCnt = lp && lp.sims ? lp.sims.length : 0;
      const hasDoubt = Boolean(lp && lp.comment);
      const pill = grp.repliedCount > 0
        ? '<span class="cm-pill cm-pill-emerald">Respondió' + (grp.repliedCount > 1 ? (' (' + grp.repliedCount + ')') : '') + '</span>'
        : '<span class="cm-pill cm-pill-amber">Enviado</span>';
      return '<article class="cm-hist-audit-item" data-hist-action="catalog-open-group" data-group-key="' + escapeHtml(grp.key) + '" style="padding:9px 11px;border:1px solid #E8E4DE;border-radius:10px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
        + '<div style="min-width:0;flex:1;">'
        + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">'
        + '<strong style="font-size:12px;">' + escapeHtml(grp.label) + '</strong>'
        + (grp.pdfCount > 0 ? '<span class="cm-pill cm-pill-bronze">📄 ' + grp.pdfCount + ' PDF</span>' : '')
        + (grp.rows.length > 1 ? '<span class="cm-pill cm-pill-slate">' + grp.rows.length + ' envíos</span>' : '')
        + (likedCnt ? '<span class="cm-pill cm-pill-emerald">🛒 ' + likedCnt + '</span>' : '')
        + (simCnt ? '<span class="cm-pill cm-pill-bronze">💬 ' + simCnt + ' similares</span>' : '')
        + (hasDoubt ? '<span class="cm-pill cm-pill-slate">❓ Duda</span>' : '')
        + '</div>'
        + '<div style="font-size:11px;color:#64748B;">' + escapeHtml(fmtCatalogDate(grp.latest.fechaRespuesta || grp.latest.fecha)) + ' · ' + escapeHtml(grp.latest.nombre || grp.latest.id || '') + '</div>'
        + '</div>'
        + '<div style="display:flex;align-items:center;gap:6px;">' + pill + '<strong style="font-size:12px;">→</strong></div>'
        + '</article>';
    }).join('');
  }

  function getFilteredPhotos() {
    const q = normalizeSearchText(state.searchQuery);
    return state.photoRows.filter(p => !q || p._search.includes(q));
  }

  function statusPillHtml(statusRaw) {
    const s = cleanStr(statusRaw).toUpperCase() || 'ABIERTA';
    if (s === 'GANADA') return '<span class="cm-pill cm-pill-emerald">Ganada</span>';
    if (s === 'PERDIDA') return '<span class="cm-pill cm-pill-rose">Perdida</span>';
    if (s === 'CANCELADA') return '<span class="cm-pill cm-pill-slate">Cancelada</span>';
    if (s === 'CONTACTADA') return '<span class="cm-pill cm-pill-bronze">Contactada</span>';
    return '<span class="cm-pill cm-pill-amber">Abierta</span>';
  }

  function renderKpisAndCounts() {
    const totalQuotes = state.quoteRows.length;
    const totalMxn = state.quoteRows.reduce((acc, q) => acc + q.totalNum, 0);
    const avgTicket = totalQuotes > 0 ? (totalMxn / totalQuotes) : 0;
    const wonCount = state.quoteRows.filter(q => q.segStatus === 'GANADA').length;
    const closedCount = state.quoteRows.filter(q => ['GANADA', 'PERDIDA', 'CANCELADA'].includes(q.segStatus)).length;
    const winPct = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0;

    const setT = (id, val) => { const el = $(id); if (el) el.textContent = val; };
    setT('hist_kpiQuotesTotalMxn', formatMoneyMXN(totalMxn));
    setT('hist_kpiQuotesCount', `${totalQuotes} cotizaciones`);
    setT('hist_kpiWonCount', String(wonCount));
    setT('hist_kpiWonSub', closedCount > 0 ? `${winPct}% de ${closedCount} cerradas` : 'Sin cierres');
    setT('hist_kpiSegCount', String(state.seguimientoEntries.length));
    setT('hist_kpiSegSub', `${state.seguimientoEntries.filter(e => e.kind === 'WHATSAPP').length} WhatsApp`);

    if (state.session && state.session.isAdmin) {
      setT('hist_kpiFourthVal', String(state.photoRows.length));
      setT('hist_kpiFourthSub', state.photoRows[0] ? state.photoRows[0].sku : '—');
    } else {
      setT('hist_kpiFourthVal', formatMoneyMXN(avgTicket));
      setT('hist_kpiFourthSub', state.session ? state.session.branchLabel : '');
    }

    setT('hist_tabCountQuotes', String(state.quoteRows.length));
    setT('hist_tabCountSeg', String(state.seguimientoEntries.length));
    setT('hist_tabCountCuestionario', String((state.initialQuestionRows || []).length));
    setT('hist_tabCountHistorial', String(state.historialRows.length));
    setT('hist_tabCountBodegas', String((state.bodegaChanges || []).length));
    setT('hist_tabCountPhotos', String(state.photoRows.length));
    setT('hist_tabCountCatalogs', String(state.catalogRows.length));
    try {
      const seenR = JSON.parse(localStorage.getItem('creata_cat_replies_seen_v1') || '{}') || {};
      const unseenR = state.catalogRows.filter(function (c) { return /RESPOND/i.test(c.estatus || '') && seenR[c.id] !== (c.fechaRespuesta || '1'); }).length;
      const cEl = $('hist_tabCountCatalogs');
      if (cEl) { cEl.textContent = unseenR > 0 ? String(unseenR) : String(state.catalogRows.length); cEl.classList.toggle('is-alert', unseenR > 0); cEl.style.background = unseenR > 0 ? '#E0917A' : ''; cEl.style.color = unseenR > 0 ? '#fff' : ''; }
    } catch (e) {}
    setT('hist_tabCountPresence', String(state.presenceOnlineCount));
    setT('hist_tabCountStockSug', String((state.demandRows || []).length + (state.suggestionRows || []).length));
    setT('hist_tabCountUsers', String((state.adminUsers || []).length));
  }

  function getFilteredPresenceUsers() {
    const q = normalizeSearchText(state.searchQuery);
    const pool = state.presenceFilter === 'GUESTS'
      ? (state.presenceGuests || [])
      : (state.presenceUsers || []).concat(state.presenceGuests || []);
    return pool.filter(u => {
      if (state.presenceFilter === 'ONLINE' && !u.online) return false;
      if (state.presenceFilter === 'OFFLINE' && u.online) return false;
      if (q && !u._search.includes(q)) return false;
      return true;
    });
  }

  function formatPresenceVistaLabel(vista) {
    const v = cleanStr(vista).toLowerCase();
    if (!v) return '';
    if (v === 'inventario' || v === 'home' || v === 'catalogo') return 'Inventario / Cotizador';
    if (v === 'seguimiento') return 'Seguimiento';
    if (v === 'historial') return 'Historial';
    if (v === 'configuracion') return 'Configuración';
    if (v === 'cotizador' || v === 'carrito') return 'Cotizador';
    if (v === 'fotos' || v === 'fotos-productos') return 'Subida de Fotos';
    if (v === 'panel') return 'Panel CREATA';
    return cleanStr(vista);
  }

  function renderPresencePanel() {
    const panelEl = $('hist_presencePanel');
    const canViewPresence = !(state.session && state.session.isAdmin && state.session.adminPermissions && state.session.adminPermissions.equipoInvitados === false);
    if (panelEl) panelEl.classList.toggle('cm-hidden', !canViewPresence);
    if (!canViewPresence) return;
    const onlineEl = $('hist_presenceOnlineCount');
    const offlineEl = $('hist_presenceOfflineCount');
    const guestOnEl = $('hist_presenceGuestOnlineCount');
    const listEl = $('hist_presenceList');
    if (onlineEl) onlineEl.textContent = String(state.presenceOnlineCount);
    if (offlineEl) offlineEl.textContent = String(state.presenceOfflineCount);
    if (guestOnEl) guestOnEl.textContent = String(state.presenceGuestOnlineCount || 0);

    rootEl?.querySelectorAll('[data-hist-presence-filter]').forEach(b => {
      const fKey = b.getAttribute('data-hist-presence-filter');
      b.classList.toggle('is-active', fKey === state.presenceFilter);
      if (fKey === 'GUESTS') {
        const gTotal = (state.presenceGuests || []).length;
        const gOn = state.presenceGuestOnlineCount || 0;
        b.textContent = gTotal > 0 ? `Invitados (${gOn}/${gTotal})` : 'Invitados';
      }
    });

    if (!listEl) return;
    const list = getFilteredPresenceUsers();
    if (!list.length) {
      let emptyMsg = 'Sin registros.';
      if (!state.presenceUsers.length && !(state.presenceGuests && state.presenceGuests.length)) {
        if (state.presenceError === 'no_token' || state.presenceError === 'auth_failed') {
          emptyMsg = 'Tu sesión en este dispositivo no tiene token de presencia activo. Toca Salir en el menú + y vuelve a iniciar sesión para ver quién está conectado.';
        } else if (state.presenceError === 'unavailable') {
          emptyMsg = 'No se pudo consultar el equipo en vivo. Toca ↻ para reintentar.';
        }
      } else if (state.presenceFilter === 'GUESTS') {
        emptyMsg = 'Sin invitados registrados en la hoja INVITADOS.';
      } else if (state.presenceFilter === 'ONLINE') {
        emptyMsg = 'Nadie conectado en los últimos 3 minutos.';
      }
      listEl.innerHTML = `<div class="cm-empty" style="grid-column:1/-1;">${escapeHtml(emptyMsg)}</div>`;
      return;
    }

    listEl.innerHTML = list.map(u => {
      const vistaLabel = formatPresenceVistaLabel(u.vista);
      const vistaPart = vistaLabel ? (u.online ? `En: ${vistaLabel}` : `Última vista: ${vistaLabel}`) : '';
      const metaParts = u.isGuest
        ? ['INVITADO', u.slotLabel ? `Lugares: ${u.slotLabel}` : '', u.deviceLabel ? `📱 ${u.deviceLabel}` : '', vistaPart]
        : [u.sucursal, u.rol, vistaPart];
      const meta = metaParts.filter(Boolean).join(' · ') || '—';
      const lastSeenLabel = formatPresenceLastSeen(u.lastSeenMs, u.online);
      const cls = u.online ? 'is-online' : 'is-offline';
      const guestTag = u.isGuest ? ' <span class="cm-pill cm-pill-amber" style="font-size:var(--cm-ui-font);padding:1px 6px;">INVITADO</span>' : '';
      return `
        <div class="cm-hist-presence-item ${cls}">
          <div class="cm-hist-presence-main">
            <span class="cm-presence-dot ${cls}" aria-hidden="true"></span>
            <div class="cm-hist-presence-info">
              <div class="cm-hist-presence-name">${escapeHtml(u.nombre)}${guestTag}</div>
              <div class="cm-hist-presence-meta">${escapeHtml(meta)}</div>
            </div>
          </div>
          <div class="cm-hist-presence-right">
            <span class="cm-hist-presence-badge ${cls}">${u.online ? 'Conectado' : 'Desconectado'}</span>
            <span class="cm-hist-presence-time cm-tabular">${escapeHtml(lastSeenLabel)}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderOverviewTab() {
    if (!state.session || !state.session.isAdmin) return;
    const qNorm = normalizeSearchText(state.searchQuery);

    // Stores
    const storeBody = $('hist_overviewStoresTbody');
    const storeMob = $('hist_overviewStoresMobile');
    const byStore = new Map();
    let grandTotal = 0;
    state.quoteRows.forEach(q => {
      grandTotal += q.totalNum;
      const key = q.tiendaErp || 'SIN TIENDA';
      const cur = byStore.get(key) || { store: key, count: 0, items: 0, total: 0, lastFolio: q.folioErp };
      cur.count += 1;
      cur.items += q.partidasCant;
      cur.total += q.totalNum;
      byStore.set(key, cur);
    });
    const storeList = Array.from(byStore.values())
      .filter(s => !qNorm || normalizeSearchText(s.store + ' ' + s.lastFolio).includes(qNorm))
      .sort((a, b) => b.total - a.total);

    if (storeBody) {
      storeBody.innerHTML = storeList.length
        ? storeList.map(s => {
            const pct = grandTotal > 0 ? Math.round((s.total / grandTotal) * 100) : 0;
            return `<tr>
              <td><strong>${escapeHtml(s.store)}</strong></td>
              <td class="cm-tabular">${s.count}</td>
              <td class="cm-tabular">${s.items}</td>
              <td class="cm-mono">${escapeHtml(s.lastFolio)}</td>
              <td class="cm-tabular" style="text-align:right;">
                <strong>${escapeHtml(formatMoneyMXN(s.total))}</strong>
                <div class="cm-hist-share-track"><div class="cm-hist-share-fill" style="width:${pct}%;"></div></div>
              </td>
            </tr>`;
          }).join('')
        : '<tr><td colspan="5" class="cm-empty" style="border:none;">Sin datos.</td></tr>';
    }
    if (storeMob) {
      storeMob.innerHTML = storeList.length
        ? storeList.map(s => `
            <div class="cm-hist-mcard">
              <div class="cm-hist-mcard-row">
                <span class="cm-hist-mcard-title">${escapeHtml(s.store)}</span>
                <strong class="cm-tabular">${escapeHtml(formatMoneyMXN(s.total))}</strong>
              </div>
              <div class="cm-hist-mcard-meta">
                <span>${s.count} cot.</span>
                <span>${s.items} pzas</span>
                <span class="cm-mono">${escapeHtml(s.lastFolio)}</span>
              </div>
            </div>`).join('')
        : '<div class="cm-empty">Sin datos.</div>';
    }

    // Advisors
    const advBody = $('hist_overviewAdvisorsTbody');
    const advMob = $('hist_overviewAdvisorsMobile');
    const byAdv = new Map();
    state.quoteRows.forEach(q => {
      const key = (q.correoAsesor || q.nombreAsesor || 'sin-correo').toLowerCase();
      const cur = byAdv.get(key) || { name: q.nombreAsesor || 'Asesor', store: q.tiendaErp || '', count: 0, total: 0, lastFolio: q.folioErp };
      cur.count += 1;
      cur.total += q.totalNum;
      byAdv.set(key, cur);
    });
    const advList = Array.from(byAdv.values())
      .filter(a => !qNorm || normalizeSearchText(a.name + ' ' + a.store + ' ' + a.lastFolio).includes(qNorm))
      .sort((a, b) => b.total - a.total);

    if (advBody) {
      advBody.innerHTML = advList.length
        ? advList.map(a => `<tr>
            <td><strong>${escapeHtml(a.name)}</strong></td>
            <td>${escapeHtml(a.store)}</td>
            <td class="cm-tabular">${a.count}</td>
            <td class="cm-tabular" style="text-align:right;"><strong>${escapeHtml(formatMoneyMXN(a.total))}</strong></td>
          </tr>`).join('')
        : '<tr><td colspan="4" class="cm-empty" style="border:none;">Sin datos.</td></tr>';
    }
    if (advMob) {
      advMob.innerHTML = advList.length
        ? advList.map(a => `
            <div class="cm-hist-mcard">
              <div class="cm-hist-mcard-row">
                <span class="cm-hist-mcard-title">${escapeHtml(a.name)}</span>
                <strong class="cm-tabular">${escapeHtml(formatMoneyMXN(a.total))}</strong>
              </div>
              <div class="cm-hist-mcard-meta">
                <span>${escapeHtml(a.store)}</span>
                <span>${a.count} cot.</span>
              </div>
            </div>`).join('')
        : '<div class="cm-empty">Sin datos.</div>';
    }
  }

  function renderLoadMoreBar(containerId, tabKey, shownCount, totalCount) {
    const bar = $(containerId);
    if (!bar) return;
    if (shownCount >= totalCount) {
      bar.innerHTML = '';
      return;
    }
    const remaining = totalCount - shownCount;
    bar.innerHTML = `<div class="cm-hist-load-more-bar">
      <span>Mostrando ${shownCount} de ${totalCount}</span>
      <button type="button" class="cm-btn" data-hist-load-more="${escapeHtml(tabKey)}">Mostrar más (${remaining} restantes)</button>
    </div>`;
  }

  function renderQuotesTab() {
    if (state.dirtyTabs) state.dirtyTabs.quotes = false;
    const tbody = $('hist_quotesTableBody');
    const mob = $('hist_quotesMobileList');
    const summaryEl = $('hist_quotesFilterSummary');
    const list = getFilteredQuotes();
    const sumMxn = list.reduce((acc, q) => acc + q.totalNum, 0);

    if (summaryEl) {
      summaryEl.textContent = `${list.length} · ${formatMoneyMXN(sumMxn)}`;
    }

    if (!list.length) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="cm-empty" style="border:none;">Sin cotizaciones.</td></tr>';
      if (mob) mob.innerHTML = '<div class="cm-empty">Sin cotizaciones.</div>';
      renderLoadMoreBar('hist_quotesLoadMore', 'quotes', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.quotes)) || HIST_PAGE_SIZE_DEFAULT;
    const slice = list.slice(0, limit);
    const mobileOnly = isHistViewportMobileOnly();
    const desktopOnly = isHistViewportDesktopOnly();

    if (tbody && !mobileOnly) {
      tbody.innerHTML = slice.map((q, idx) => `
        <tr class="is-clickable" data-hist-open-quote="${idx}">
          <td>
            <div class="cm-mono" style="font-weight:800;">${escapeHtml(q.folioErp)}</div>
            ${q.idErp ? `<div class="cm-mono" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">#${escapeHtml(q.idErp)}</div>` : ''}
          </td>
          <td class="cm-tabular" style="white-space:nowrap;">${escapeHtml(q.fechaHora)}</td>
          <td>${escapeHtml(q.tiendaErp)}</td>
          <td>${escapeHtml(q.nombreAsesor)}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(q.cliente)}</div>
            ${q.telefono ? `<div class="cm-mono" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(q.telefono)}</div>` : ''}
          </td>
          <td class="cm-tabular">${q.partidasCant}</td>
          <td class="cm-tabular" style="text-align:right;"><strong>${escapeHtml(formatMoneyMXN(q.totalNum))}</strong></td>
          <td>${statusPillHtml(q.segStatus)}</td>
        </tr>
      `).join('');
    }

    if (mob && !desktopOnly) {
      mob.innerHTML = slice.map((q, idx) => `
        <article class="cm-hist-mcard is-clickable" data-hist-open-quote="${idx}">
          <div class="cm-hist-mcard-row">
            <span class="cm-mono" style="font-weight:800;font-size:var(--cm-ui-font);">${escapeHtml(q.folioErp)}</span>
            ${statusPillHtml(q.segStatus)}
          </div>
          <div class="cm-hist-mcard-title">${escapeHtml(q.cliente)}</div>
          <div class="cm-hist-mcard-meta">
            <span>${escapeHtml(q.tiendaErp)}</span>
            <span>${escapeHtml(q.nombreAsesor)}</span>
            <span class="cm-tabular">${escapeHtml(q.fechaHora)}</span>
          </div>
          <div class="cm-hist-mcard-row" style="margin-top:2px;">
            <span style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${q.partidasCant} partida(s)</span>
            <strong class="cm-tabular" style="font-size:var(--cm-ui-title-font);">${escapeHtml(formatMoneyMXN(q.totalNum))}</strong>
          </div>
        </article>
      `).join('');
    }
    renderLoadMoreBar('hist_quotesLoadMore', 'quotes', slice.length, list.length);
  }

  function renderSeguimientoTab() {
    if (state.dirtyTabs) state.dirtyTabs.seguimiento = false;
    const tbody = $('hist_segTableBody');
    const mob = $('hist_segMobileList');
    const list = getFilteredSeguimiento();

    if (!list.length) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="cm-empty" style="border:none;">Sin eventos de seguimiento.</td></tr>';
      if (mob) mob.innerHTML = '<div class="cm-empty">Sin eventos de seguimiento.</div>';
      renderLoadMoreBar('hist_segLoadMore', 'seguimiento', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.seguimiento)) || HIST_PAGE_SIZE_DEFAULT;
    const slice = list.slice(0, limit);
    const mobileOnly = isHistViewportMobileOnly();
    const desktopOnly = isHistViewportDesktopOnly();

    if (tbody && !mobileOnly) {
      tbody.innerHTML = slice.map(ev => `
        <tr>
          <td class="cm-tabular" style="white-space:nowrap;">${escapeHtml(ev.fecha)}</td>
          <td><span class="cm-pill cm-pill-slate">${escapeHtml(ev.kind)}</span></td>
          <td class="cm-mono" style="font-weight:700;">${escapeHtml(ev.folio || '—')}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(ev.asesor || '—')}</div>
            <div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(ev.sucursal || '')}</div>
          </td>
          <td>${escapeHtml(ev.cliente || '—')}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(ev.accion)}</div>
            ${ev.detalle ? `<div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(ev.detalle)}</div>` : ''}
          </td>
        </tr>
      `).join('');
    }

    if (mob && !desktopOnly) {
      mob.innerHTML = slice.map(ev => `
        <article class="cm-hist-mcard">
          <div class="cm-hist-mcard-row">
            <span class="cm-mono" style="font-weight:800;font-size:var(--cm-ui-font);">${escapeHtml(ev.folio || '—')}</span>
            <span class="cm-pill cm-pill-slate">${escapeHtml(ev.kind)}</span>
          </div>
          <div class="cm-hist-mcard-title">${escapeHtml(ev.accion)}</div>
          ${ev.detalle ? `<div style="font-size:var(--cm-ui-font);color:var(--cm-ink-2);">${escapeHtml(ev.detalle)}</div>` : ''}
          <div class="cm-hist-mcard-meta">
            <span>${escapeHtml(ev.asesor || '—')}</span>
            ${ev.cliente ? `<span>${escapeHtml(ev.cliente)}</span>` : ''}
            <span class="cm-tabular">${escapeHtml(ev.fecha)}</span>
          </div>
        </article>
      `).join('');
    }
    renderLoadMoreBar('hist_segLoadMore', 'seguimiento', slice.length, list.length);
  }

  function renderCuestionarioTab() {
    if (state.dirtyTabs) state.dirtyTabs.cuestionario = false;
    const breakdownEl = $('hist_cuestionarioBreakdown');
    const summaryEl = $('hist_cuestionarioSummary');
    const tbody = $('hist_cuestionarioTableBody');
    const mob = $('hist_cuestionarioMobileList');
    const list = getFilteredCuestionario();

    if (summaryEl) {
      summaryEl.textContent = `${list.length} respuesta(s)`;
    }

    if (breakdownEl) {
      if (!list.length) {
        breakdownEl.innerHTML = '';
      } else {
        const counts = new Map();
        list.forEach(item => {
          const k = item.comoSeEntero || 'Otro';
          counts.set(k, (counts.get(k) || 0) + 1);
        });
        const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
        breakdownEl.innerHTML = sorted.map(([label, cnt]) => {
          const pct = Math.round((cnt / list.length) * 100);
          return `<div class="cm-hist-q-chip">
            <div class="cm-hist-q-chip-row">
              <span>${escapeHtml(label)}</span>
              <strong class="cm-tabular">${cnt} (${pct}%)</strong>
            </div>
            <div class="cm-hist-share-track"><div class="cm-hist-share-fill" style="width:${pct}%;"></div></div>
          </div>`;
        }).join('');
      }
    }

    if (!list.length) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="cm-empty" style="border:none;">Sin respuestas del cuestionario inicial.</td></tr>';
      if (mob) mob.innerHTML = '<div class="cm-empty">Sin respuestas del cuestionario inicial.</div>';
      renderLoadMoreBar('hist_cuestionarioLoadMore', 'cuestionario', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.cuestionario)) || HIST_PAGE_SIZE_DEFAULT;
    const slice = list.slice(0, limit);
    const mobileOnly = isHistViewportMobileOnly();
    const desktopOnly = isHistViewportDesktopOnly();

    if (tbody && !mobileOnly) {
      tbody.innerHTML = slice.map(q => `
        <tr>
          <td class="cm-tabular" style="white-space:nowrap;">${escapeHtml(q.fecha || '—')}</td>
          <td><span class="cm-pill cm-pill-bronze">${escapeHtml(q.comoSeEntero)}</span></td>
          <td>${escapeHtml(q.tienda || '—')}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(q.asesor || '—')}</div>
            ${q.puesto ? `<div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(q.puesto)}</div>` : ''}
          </td>
          <td class="cm-mono">${escapeHtml(q.dispositivo || '—')}</td>
        </tr>
      `).join('');
    }

    if (mob && !desktopOnly) {
      mob.innerHTML = slice.map(q => `
        <article class="cm-hist-mcard">
          <div class="cm-hist-mcard-row">
            <span class="cm-pill cm-pill-bronze">${escapeHtml(q.comoSeEntero)}</span>
            <span class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(q.fecha || '—')}</span>
          </div>
          <div class="cm-hist-mcard-meta" style="margin-top:4px;">
            <span>${escapeHtml(q.tienda || '—')}</span>
            <span>${escapeHtml(q.asesor || '—')}</span>
            ${q.dispositivo ? `<span class="cm-mono">${escapeHtml(q.dispositivo)}</span>` : ''}
          </div>
        </article>
      `).join('');
    }

    renderLoadMoreBar('hist_cuestionarioLoadMore', 'cuestionario', slice.length, list.length);
  }

  function renderHistorialTab() {
    if (state.dirtyTabs) state.dirtyTabs.historial = false;
    if (!state.session || !state.session.isAdmin) return;
    const container = $('hist_historialEntriesContainer');
    if (!container) return;
    const rows = getFilteredHistorial();
    if (!rows.length) {
      container.innerHTML = '<div class="cm-empty">Sin registros.</div>';
      renderLoadMoreBar('hist_historialLoadMore', 'historial', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.historial)) || HIST_PAGE_SIZE_DEFAULT;
    const slice = rows.slice(0, limit);

    container.innerHTML = slice.map(r => {
      const pillCls = r.normKind === 'FALLO'
        ? (/CORREGIDO/i.test(r.estado) ? 'cm-pill-emerald' : 'cm-pill-rose')
        : (r.normKind === 'ALERTA' ? 'cm-pill-amber' : 'cm-pill-slate');
      const catKey = r.category || classifyHistorialCategory(r);
      const catMeta = (HIST_CATEGORY_META && HIST_CATEGORY_META[catKey]) || { label: 'Sistema', pill: 'cm-pill-slate' };
      const keyLabel = r.keyLabel || (classifyKeyMovementEntry(r) ? (HIST_KEY_MOVE_LABELS[classifyKeyMovementEntry(r)] || 'Movimiento de clave') : '');
      return `
        <article class="cm-hist-audit-card">
          <div class="cm-hist-mcard-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="cm-pill ${pillCls}">${escapeHtml(r.clasificacion)}</span>
              <span class="cm-pill ${catMeta.pill}">${escapeHtml(catMeta.label)}</span>
              ${keyLabel ? `<span class="cm-pill cm-pill-bronze">🔑 ${escapeHtml(keyLabel)}</span>` : ''}
              ${r.referencia ? `<span class="cm-pill cm-pill-slate cm-mono">${escapeHtml(r.referencia)}</span>` : ''}
            </div>
            <time class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(r.fecha)}</time>
          </div>
          <div class="cm-hist-mcard-title">${escapeHtml(r.evento || 'Registro')}</div>
          <div class="cm-hist-mcard-meta">
            ${r.modulo ? `<span class="cm-mono">${escapeHtml(r.modulo)}</span>` : ''}
            ${r.usuario ? `<span>${escapeHtml(r.usuario)}</span>` : ''}
            ${r.sucursal ? `<span>${escapeHtml(r.sucursal)}</span>` : ''}
          </div>
          ${r.detalle ? `<p class="cm-hist-audit-detail">${escapeHtml(r.detalle)}</p>` : ''}
          ${r.analisis ? `<div class="cm-hist-audit-analysis">${escapeHtml(r.analisis)}</div>` : ''}
        </article>
      `;
    }).join('');
    renderLoadMoreBar('hist_historialLoadMore', 'historial', slice.length, rows.length);
  }

  function bodegaChangeBadgeHtml(tipo) {
    const t = cleanStr(tipo).toUpperCase();
    if (t === 'ENTRADA') return '<span class="cm-pill cm-pill-emerald">⬆ Entrada</span>';
    if (t === 'NUEVO_STOCK') return '<span class="cm-pill cm-pill-emerald">✨ Nuevo stock</span>';
    if (t === 'SALIDA') return '<span class="cm-pill cm-pill-amber">⬇ Salida</span>';
    if (t === 'AGOTADO') return '<span class="cm-pill cm-pill-rose">⛔ Agotado</span>';
    if (t === 'TRASPASO') return '<span class="cm-pill cm-pill-bronze">⇄ Traspaso</span>';
    return `<span class="cm-pill cm-pill-slate">${escapeHtml(t || 'Cambio')}</span>`;
  }

  function renderBodegasTab() {
    if (state.dirtyTabs) state.dirtyTabs.bodegas = false;
    if (!state.session || !state.session.isAdmin) return;
    const container = $('hist_bodegasEntriesContainer');
    if (!container) return;
    const rows = getFilteredBodegaChanges();
    const sumEl = $('hist_bodegasFilterSummary');
    if (sumEl) {
      sumEl.textContent = `${rows.length} ${rows.length === 1 ? 'cambio' : 'cambios'}`;
    }
    if (!rows.length) {
      container.innerHTML = '<div class="cm-empty">Sin cambios registrados en bodegas todavía.</div>';
      renderLoadMoreBar('hist_bodegasLoadMore', 'bodegas', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.bodegas)) || HIST_PAGE_SIZE_DEFAULT;
    const slice = rows.slice(0, limit);

    container.innerHTML = slice.map((r, idx) => {
      const photoUrl = resolveProductPhotoBySku(r.sku, r.fotoUrl);
      const thumbHtml = photoUrl
        ? `<button type="button" data-hist-open-bodega-photo="${idx}" title="Ver foto de ${escapeHtml(r.sku)}" style="flex:0 0 64px;width:64px;height:64px;padding:0;border:1px solid #E8E4DE;border-radius:10px;overflow:hidden;background:#F8F6F2;cursor:pointer;display:flex;align-items:center;justify-content:center;"><img width="64" height="64" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(r.nombre || r.sku)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__histHandleImgError&&window.__histHandleImgError(this)" style="width:100%;height:100%;object-fit:cover;display:block;"></button>`
        : `<div aria-label="Sin foto" style="flex:0 0 64px;width:64px;height:64px;border:1px dashed #D6D1C9;border-radius:10px;background:#F8F6F2;color:#94A3B8;font-size:var(--cm-ui-font);font-weight:700;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.15;padding:4px;">Sin foto</div>`;
      const deltaStr = r.delta ? ` (${r.delta})` : '';
      return `
        <article class="cm-hist-audit-card" style="display:flex;gap:12px;align-items:flex-start;">
          ${thumbHtml}
          <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:5px;">
            <div class="cm-hist-mcard-row">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                ${bodegaChangeBadgeHtml(r.tipoCambio)}
                <span class="cm-pill cm-pill-slate cm-mono">${escapeHtml(r.sku || '—')}</span>
                ${r.bodegaUbicacion ? `<span class="cm-pill cm-pill-slate">📍 ${escapeHtml(r.bodegaUbicacion)}</span>` : ''}
              </div>
              <time class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(r.fechaHora || '—')}</time>
            </div>
            <div class="cm-hist-mcard-title">${escapeHtml(r.nombre || r.sku || 'Producto')}</div>
            <div class="cm-hist-mcard-meta" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <strong class="cm-tabular">${escapeHtml(r.antes || '0')} → ${escapeHtml(r.despues || '0')}${escapeHtml(deltaStr)}</strong>
              ${r.totalAntesDespues ? `<span class="cm-tabular" style="color:var(--cm-muted);">Total: ${escapeHtml(r.totalAntesDespues)}</span>` : ''}
              ${r.proveedor ? `<span>${escapeHtml(r.proveedor)}</span>` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');

    applySilentImageProtection(container);
    renderLoadMoreBar('hist_bodegasLoadMore', 'bodegas', slice.length, rows.length);
  }

  // Protected Photos Tab (#15, #16 — ZERO download/Drive URL buttons, silent shield)
  function renderPhotosTab() {
    if (state.dirtyTabs) state.dirtyTabs.photos = false;
    if (!state.session || !state.session.isAdmin) return;
    const grid = $('hist_photosGalleryContainer');
    if (!grid) return;
    const list = getFilteredPhotos();
    if (!list.length) {
      grid.innerHTML = '<div class="cm-empty" style="grid-column:1/-1;">Sin fotos.</div>';
      renderLoadMoreBar('hist_photosLoadMore', 'photos', 0, 0);
      return;
    }

    const limit = (state.renderLimits && Number(state.renderLimits.photos)) || HIST_PAGE_SIZE_PHOTOS;
    const slice = list.slice(0, limit);

    grid.innerHTML = slice.map((p, idx) => `
      <article class="cm-hist-photo-card" data-hist-open-photo="${idx}">
        <div class="cm-img-stage cm-hist-photo-stage">
          ${p.previewUrl
            ? `<img width="240" height="240" src="${escapeHtml(p.previewUrl)}" alt="${escapeHtml(p.nombreProducto)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__histHandleImgError&&window.__histHandleImgError(this)">`
            : '<div class="cm-empty" style="border:none;">—</div>'}
        </div>
        <div class="cm-hist-photo-info">
          <div class="cm-hist-photo-sku">${escapeHtml(p.sku)}</div>
          <h3 class="cm-hist-photo-name">${escapeHtml(p.nombreProducto)}</h3>
          <div class="cm-hist-photo-meta">${escapeHtml(p.quienSubio)} · ${escapeHtml(p.fechaHora)}</div>
        </div>
      </article>
    `).join('');

    applySilentImageProtection(grid);
    renderLoadMoreBar('hist_photosLoadMore', 'photos', slice.length, list.length);
  }

  const ADMIN_PERM_UI_META = [
    { key: 'cotizador', label: 'Cotización', header: 'VER_COTIZADOR' },
    { key: 'seguimiento', label: 'Seguimiento', header: 'VER_SEGUIMIENTO' },
    { key: 'historial', label: 'Historial', header: 'VER_HISTORIAL' },
    { key: 'fotosApp', label: 'Alta de Fotos', header: 'VER_FOTOS_APP' },
    { key: 'equipoInvitados', label: 'Equipo e Invitados', header: 'VER_EQUIPO_Y_INVITADOS' },
    { key: 'cambiarRol', label: 'Cambiar Rol', header: 'VER_CAMBIAR_ROL' },
    { key: 'gestionProductos', label: 'Gestión Productos', header: 'VER_GESTION_PRODUCTOS' },
    { key: 'subirFoto', label: 'Subir Foto', header: 'VER_SUBIR_FOTO' },
    { key: 'cambiarTienda', label: 'Cambiar Tienda', header: 'VER_CAMBIAR_TIENDA' },
    { key: 'crearCatalogo', label: 'Crear Catálogo', header: 'VER_CREAR_CATALOGO' },
    { key: 'preguntaInicial', label: 'Pregunta Inicial', header: 'VER_PREGUNTA_INICIAL' },
    // Plataformas desde las que puede ingresar (SI/NO): se aplican al iniciar sesión
    { key: 'plataformaWeb', label: '🌐 Web', header: 'VER_WEB' },
    { key: 'plataformaAppWeb', label: '📲 App web', header: 'VER_APP_WEB' },
    { key: 'plataformaAppMovil', label: '📱 App móvil', header: 'VER_APP_MOVIL' },
    { key: 'plataformaPrograma', label: '🖥️ Programa PC', header: 'VER_PROGRAMA_PC' }
  ];
  const ADMIN_STORE_UI_TABS = ['COLOCIO', 'PLAYA', 'PTC', 'CASA CREATA', 'PROYECTOS'];
  const ADMIN_STORE_UI_LABELS = {
    'COLOCIO': 'Colosio',
    'PLAYA': 'Playa',
    'PTC': 'Puerto Cancún',
    'CASA CREATA': 'Casa Creata',
    'PROYECTOS': 'Proyectos'
  };

  async function callKevinAdminPost(action, extraPayload, timeoutMs) {
    let token = tryRecoverSessionAuthToken();
    const fallbackKey = readStoredAccessKeyFallback(state.session && state.session.correo);
    if (!token && fallbackKey) {
      token = await renewSessionAuthToken(false);
    }
    const buildBody = (tok, includeKey) => {
      const p = Object.assign({
        authToken: tok || '',
        advisorEmail: (state.session && state.session.correo) || '',
        sheetTab: (state.session && state.session.sheetTab) || 'CUENTAS ADMINISTRATIVAS'
      }, extraPayload || {});
      if (includeKey && fallbackKey) p.accessKey = fallbackKey;
      return p;
    };
    let res = await callWebAppPost(action, buildBody(token, !token), timeoutMs || 25000);
    if (res && !res.ok && res.authRequired) {
      const renewed = await renewSessionAuthToken(true);
      if (renewed || fallbackKey) {
        res = await callWebAppPost(action, buildBody(renewed || token, true), timeoutMs || 25000);
      }
    }
    return res;
  }

  function getFilteredStockSugItems() {
    const q = normalizeSearchText(state.searchQuery);
    const kindF = state.stockSugFilter || 'ALL';
    const statF = state.stockSugStatusFilter || 'ALL';
    const combined = []
      .concat(kindF === 'SUGERENCIA' ? [] : (state.demandRows || []))
      .concat(kindF === 'DEMANDA' ? [] : (state.suggestionRows || []));
    combined.sort((a, b) => (b.ts - a.ts) || (b.idx - a.idx));
    return combined.filter(it => {
      if (statF !== 'ALL' && (it.estatus || 'PENDIENTE') !== statF) return false;
      if (q && !(it._search || '').includes(q)) return false;
      return true;
    });
  }

  function renderStockSugTab() {
    const container = $('hist_stockSugContainer');
    if (!container) return;
    const rows = getFilteredStockSugItems();
    const isKevin = isExclusiveKevinSession();
    if (!rows.length) {
      container.innerHTML = '<div class="cm-empty-state">No hay comentarios de Sin Stock ni Sugerencias de Productos con ese filtro.</div>';
      return;
    }
    container.innerHTML = rows.map(r => {
      const isSug = r.kind === 'SUGERENCIA';
      const badgeTone = isSug ? 'cm-hist-badge-info' : 'cm-hist-badge-warn';
      const badgeLabel = isSug ? '💡 SUGERENCIA' : '📦 SIN STOCK';
      const stTone = r.estatus === 'ATENDIDO' ? 'cm-hist-badge-ok' : (r.estatus === 'EN REVISIÓN' ? 'cm-hist-badge-info' : 'cm-hist-badge-err');
      const nextStatus = r.estatus === 'ATENDIDO' ? 'PENDIENTE' : 'ATENDIDO';
      const nextLabel = r.estatus === 'ATENDIDO' ? '↩️ Reabrir' : '✅ Marcar Atendido';
      const headerTitle = isSug
        ? `${escapeHtml(r.tipoProducto || 'Producto')} · ${escapeHtml(r.ambiente || '')}`
        : `${escapeHtml(r.sku || r.id)} · ${escapeHtml(r.modelo || '')} (${r.piezas} pza${r.piezas === 1 ? '' : 's'})`;
      const metaSub = isSug
        ? `${escapeHtml(r.asesor || 'Asesor')}${r.puesto ? ' (' + escapeHtml(r.puesto) + ')' : ''} · ${escapeHtml(r.sucursal || '—')}`
        : `${escapeHtml(r.asesor || 'Asesor')} · ${escapeHtml(r.sucursal || '—')}${r.variante ? ' · ' + escapeHtml(r.variante) : ''}${r.stockActual ? ' · Stock: ' + escapeHtml(r.stockActual) : ''}`;
      return `
        <article class="cm-hist-audit-card">
          <div class="cm-hist-audit-head">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="cm-hist-badge ${badgeTone}">${badgeLabel}</span>
              <span class="cm-hist-badge ${stTone}">${escapeHtml(r.estatus || 'PENDIENTE')}</span>
              <strong>${headerTitle}</strong>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <time class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(r.fecha)}</time>
              ${isKevin && r.id ? `<button type="button" class="cm-btn" style="padding:3px 8px;font-size:11px;" data-hist-action="toggle-stocksug-status" data-kind="${escapeHtml(r.kind)}" data-record-id="${escapeHtml(r.id)}" data-next-status="${nextStatus}">${nextLabel}</button>` : ''}
            </div>
          </div>
          <div style="margin-top:6px;font-size:11px;line-height:1.45;padding:8px 10px;border-radius:8px;background:rgba(148,163,184,0.08);border:1px solid rgba(148,163,184,0.18);">
            “${escapeHtml(r.comentarios || 'Sin comentario')}”
          </div>
          <div style="margin-top:6px;font-size:11px;color:var(--cm-muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <span>👤 ${metaSub}</span>
            <span class="cm-mono">${escapeHtml(r.id || '')}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  async function updateStockSugStatus(kind, recordId, nextStatus) {
    if (!isExclusiveKevinSession() || !recordId) return;
    showToast(`Actualizando ${recordId} → ${nextStatus}...`);
    const res = await callKevinAdminPost('hist_update_stock_sug_status', {
      kind: kind,
      recordId: recordId,
      status: nextStatus
    });
    if (!res || !res.ok) {
      const msg = (res && res.needsRedeploy)
        ? 'Falta publicar la nueva versión de AppsScript_Creata_Drive_Sheets.gs en Control de Productos → Extensiones → Apps Script → Implementar → Nueva versión.'
        : ((res && res.error) || 'No se pudo actualizar el estatus.');
      showToast(msg);
      return;
    }
    const arr = kind === 'SUGERENCIA' ? state.suggestionRows : state.demandRows;
    const target = (arr || []).find(x => x.id === recordId);
    if (target) target.estatus = nextStatus;
    renderStockSugTab();
    showToast(`✅ ${recordId} marcado como ${nextStatus}`);
  }

  async function reauthAdminUsersInline() {
    if (!state.session || !cleanStr(state.session.correo)) return;
    const inp = $('hist_reauthPwInput');
    const pw = inp ? cleanStr(inp.value) : '';
    if (!pw) {
      showToast('Ingresa tu contraseña para renovar la sesión.');
      if (inp && typeof inp.focus === 'function') inp.focus();
      return;
    }
    showToast('⏳ Verificando contraseña y renovando sesión...');
    const loginRes = await callWebAppPost('inv_login', {
      email: state.session.correo,
      accessKey: pw,
      sheetTab: state.session.sheetTab || 'CUENTAS ADMINISTRATIVAS'
    }, 15000);
    const freshTok = cleanStr(
      (loginRes && (loginRes.authToken || (loginRes.user && loginRes.user.authToken))) || ''
    );
    if (!loginRes || !loginRes.ok || !freshTok) {
      showToast((loginRes && loginRes.error) || 'Contraseña incorrecta o sin conexión.');
      return;
    }
    persistRenewedAuthToken(freshTok);
    try {
      const encodedPw = btoa(unescape(encodeURIComponent(pw)));
      writeJsonStorage('creata_app4_saved_creds_v1', {
        e: normalizeEmail(state.session.correo),
        p: encodedPw,
        savedAt: Date.now()
      });
    } catch (eSave) {}
    state.adminUsersAuthRequired = false;
    state.adminUsersError = '';
    loadAdminUsersFromServer(true);
  }

  async function loadAdminUsersFromServer(force) {
    if (!isExclusiveKevinSession()) return;
    if (state.adminUsersLoading || (!force && state.adminUsersLoaded)) return;
    state.adminUsersLoading = true;
    state.adminUsersError = '';
    state.adminUsersAuthRequired = false;
    renderAdminUsersTab();
    try {
      const res = await callKevinAdminPost('hist_admin_users_list', {}, 25000);
      if (!res || !res.ok) {
        state.adminUsersAuthRequired = Boolean(res && res.authRequired);
        state.adminUsersError = (res && res.needsRedeploy)
          ? 'Falta actualizar tu Apps Script en Google Sheets: pega AppsScript_Creata_Drive_Sheets.gs en Control de Productos → Extensiones → Apps Script → Implementar → Administrar implementaciones → Editar (✏️) → Nueva versión → Implementar.'
          : ((res && res.error) || 'No se pudo cargar CUENTAS ADMINISTRATIVAS.');
        return;
      }
      state.adminUsers = Array.isArray(res.users) ? res.users : [];
      if (Array.isArray(res.permCols) && !res.permCols.some(function (c) { return c && c.key === 'crearCatalogo'; })) {
        showToast('⚠️ Tu Apps Script publicado es una versión vieja (no maneja Crear Catálogo / Pregunta Inicial). Pega el código nuevo y publica una nueva versión.');
      }
      state.adminUsersLoaded = true;
      state.adminUsersAuthRequired = false;
      const cntEl = $('hist_tabCountUsers');
      if (cntEl) cntEl.textContent = String(state.adminUsers.length);
    } catch (err) {
      state.adminUsersError = (err && err.message) || 'Error cargando usuarios.';
    } finally {
      state.adminUsersLoading = false;
      renderAdminUsersTab();
    }
  }

  function renderAdminUsersTab() {
    const container = $('hist_adminUsersContainer');
    if (!container) return;
    if (state.adminUsersLoading) {
      container.innerHTML = '<div class="cm-empty-state">⏳ Cargando tabla CUENTAS ADMINISTRATIVAS...</div>';
      return;
    }
    if (state.adminUsersError) {
      container.innerHTML = state.adminUsersAuthRequired
        ? `<div class="cm-empty-state" style="display:flex;flex-direction:column;align-items:flex-start;gap:8px;">
            <div>⚠️ ${escapeHtml(state.adminUsersError)} Confirma tu contraseña una sola vez para renovar tu sesión:</div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <input type="password" id="hist_reauthPwInput" class="cm-input" placeholder="Tu contraseña..." style="width:200px;font-size:11px;">
              <button type="button" class="cm-btn cm-btn-primary" data-hist-action="reauth-admin-users" style="font-size:11px;">🔑 Renovar sesión y cargar Usuarios</button>
            </div>
          </div>`
        : `<div class="cm-empty-state">⚠️ ${escapeHtml(state.adminUsersError)}</div>`;
      return;
    }
    const q = normalizeSearchText(state.searchQuery);
    const list = (state.adminUsers || []).filter(u => {
      if (!q) return true;
      return normalizeSearchText([u.area, u.nombre, u.puesto, u.correo, u.asesorErp].join(' ')).includes(q);
    });
    if (!list.length) {
      container.innerHTML = '<div class="cm-empty-state">No hay usuarios que coincidan. Pulsa "↻ Recargar hoja" o "➕ Nuevo usuario".</div>';
      return;
    }

    const permHeaders = ADMIN_PERM_UI_META.map(p => `<th class="cm-ucol-perm-hd" title="${escapeHtml(p.header)}">${escapeHtml(p.label)}</th>`).join('');
    const storeHeaders = ADMIN_STORE_UI_TABS.map(s => `<th class="cm-ucol-store-hd" title="Tienda ${escapeHtml(ADMIN_STORE_UI_LABELS[s] || s)}">${escapeHtml(ADMIN_STORE_UI_LABELS[s] || s)}</th>`).join('');

    const rowsHtml = list.map((u) => {
      const realIdx = state.adminUsers.indexOf(u);
      const pwVisible = Boolean(state.showUserPasswords && state.showUserPasswords[u.correo]);
      const defPw = u.claveDefinitiva || '';
      const tmpPw = u.claveTemp || '';
      const pwDisplay = defPw
        ? (pwVisible ? escapeHtml(defPw) : '••••••')
        : '<span style="color:var(--cm-muted);">—</span>';

      const areaUpper = normalizeSearchText(u.area || '');
      const areaTone = /admin/.test(areaUpper) ? ' is-admin' : (/suc|multitienda/.test(areaUpper) ? ' is-store' : '');
      const displayArea = String(u.area || '—').replace(/COLOCIO/gi, 'COLOSIO');

      const permCells = ADMIN_PERM_UI_META.map(p => {
        const on = Boolean(u.perms && u.perms[p.key]);
        return `<td style="text-align:center;padding:4px 4px;">
          <span class="cm-users-flag ${on ? 'is-yes' : 'is-no'}">${on ? 'SI' : 'NO'}</span>
        </td>`;
      }).join('');

      const storeCells = ADMIN_STORE_UI_TABS.map(stName => {
        const on = Boolean(u.stores && u.stores[stName]);
        return `<td style="text-align:center;padding:4px 4px;">
          <span class="cm-users-flag ${on ? 'is-yes' : 'is-no'}">${on ? 'SI' : 'NO'}</span>
        </td>`;
      }).join('');

      return `
        <tr>
          <td class="cm-ucol-sticky-1">
            <div style="font-weight:800;color:var(--cm-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(u.nombre)}">${escapeHtml(u.nombre)}</div>
            <div style="font-size:11px;color:var(--cm-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(u.puesto)}">${escapeHtml(u.puesto)}</div>
          </td>
          <td class="cm-ucol-sticky-2">
            <span class="cm-users-area-pill${areaTone}">${escapeHtml(displayArea)}</span>
          </td>
          <td class="cm-mono" style="font-size:11px;white-space:nowrap;">${escapeHtml(u.correo)}</td>
          <td class="cm-mono" style="font-size:11px;white-space:nowrap;">
            <div style="display:flex;align-items:center;gap:3px;">
              <input type="text" class="cm-input cm-mono" id="hist_tmpPw_${realIdx}" data-hist-temp-pw-idx="${realIdx}" value="${escapeHtml(tmpPw)}" placeholder="Temporal" style="width:74px;padding:2px 5px;font-size:11px;height:22px;">
              <button type="button" class="cm-btn" data-hist-action="save-user-temp-pw" data-user-idx="${realIdx}" style="padding:1px 5px;font-size:11px;min-height:22px;" title="Guardar contraseña temporal en Google Sheets">💾</button>
            </div>
          </td>
          <td class="cm-mono" style="font-size:11px;white-space:nowrap;">
            <span>${pwDisplay}</span>
            ${defPw ? `<button type="button" class="cm-btn" data-hist-action="toggle-user-pw-vis" data-user-email="${escapeHtml(u.correo)}" style="padding:1px 5px;font-size:11px;margin-left:3px;min-height:22px;" title="Ver / ocultar contraseña">${pwVisible ? '🙈' : '👁️'}</button>` : ''}
            ${defPw ? `<button type="button" class="cm-btn" data-hist-action="copy-user-pw" data-user-idx="${realIdx}" style="padding:1px 5px;font-size:11px;margin-left:2px;min-height:22px;" title="Copiar contraseña">📋</button>` : ''}
          </td>
          <td class="cm-tabular" style="text-align:center;font-weight:800;white-space:nowrap;">${escapeHtml(u.descuento || '0%')}</td>
          ${permCells}
          ${storeCells}
          <td style="font-size:11px;white-space:nowrap;">${u.lastPlatform ? escapeHtml(u.lastPlatform) : '<span style="color:var(--cm-muted);">—</span>'}</td>
          <td class="cm-mono" style="font-size:11px;white-space:nowrap;">${u.lastConnection ? escapeHtml(u.lastConnection) : '<span style="color:var(--cm-muted);">—</span>'}</td>
          <td class="cm-mono" style="font-size:11px;white-space:nowrap;">${u.appVersion ? escapeHtml(u.appVersion) : '<span style="color:var(--cm-muted);">—</span>'}</td>
          <td style="white-space:nowrap;text-align:center;">
            <button type="button" class="cm-btn" data-hist-action="edit-admin-user" data-user-idx="${realIdx}" style="padding:2px 6px;font-size:11px;min-height:22px;" title="Editar permisos, tiendas y datos">✏️</button>
            ${u.correo !== OWNER_EMAIL ? `<button type="button" class="cm-btn" data-hist-action="delete-admin-user" data-user-idx="${realIdx}" style="padding:2px 6px;font-size:11px;min-height:22px;color:#dc2626;" title="Eliminar usuario">🗑️</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="cm-users-scroll-wrap">
        <table class="cm-hist-table cm-users-compact-table">
          <thead>
            <tr>
              <th class="cm-ucol-sticky-1">Nombre y Puesto</th>
              <th class="cm-ucol-sticky-2">Área / Sucursal</th>
              <th>Correo Electrónico</th>
              <th>Clave Temporal</th>
              <th>Contraseña</th>
              <th style="text-align:center;">Descuento</th>
              ${permHeaders}
              ${storeHeaders}
              <th title="Dónde ingresó por última vez (se llena solo)">Última plataforma</th>
              <th title="Fecha y hora del último ingreso">Última conexión</th>
              <th title="Versión de la app que usa">Versión app</th>
              <th style="text-align:center;">Acciones</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  async function toggleAdminUserFlag(userIdx, fieldType, keyName, explicitVal) {
    const u = state.adminUsers[userIdx];
    if (!u || !keyName) return;
    const prevSnapshot = JSON.parse(JSON.stringify(u));
    const clone = JSON.parse(JSON.stringify(u));
    let nextBool = false;
    if (fieldType === 'perm') {
      clone.perms = clone.perms || {};
      nextBool = (explicitVal !== undefined) ? Boolean(explicitVal) : !clone.perms[keyName];
      clone.perms[keyName] = nextBool;
    } else {
      clone.stores = clone.stores || {};
      nextBool = (explicitVal !== undefined) ? Boolean(explicitVal) : !clone.stores[keyName];
      clone.stores[keyName] = nextBool;
    }
    // Actualización optimista inmediata para respuesta instantánea al seleccionar SI/NO
    state.adminUsers[userIdx] = clone;
    renderAdminUsersTab();
    showToast(`⏳ Guardando ${clone.nombre}: ${keyName} → ${nextBool ? 'SI' : 'NO'}...`);
    const res = await callKevinAdminPost('hist_admin_user_save', { user: clone });
    if (!res || !res.ok) {
      state.adminUsers[userIdx] = prevSnapshot;
      renderAdminUsersTab();
      showToast((res && res.error) || 'No se pudo guardar el cambio en Google Sheets.');
      return;
    }
    // Verificación real contra la hoja: si el servidor respondió ok pero el valor no quedó, se avisa y se muestra el valor real
    try {
      const chk = await callKevinAdminPost('hist_admin_users_list', {}, 25000);
      if (chk && chk.ok && Array.isArray(chk.users)) {
        const srv = chk.users.find(function (x) { return x.correo === clone.correo; });
        const bucket = fieldType === 'perm' ? 'perms' : 'stores';
        if (srv && srv[bucket] && Boolean(srv[bucket][keyName]) !== nextBool) {
          state.adminUsers = chk.users;
          renderAdminUsersTab();
          showToast('⚠️ El servidor no guardó el cambio en la hoja. Actualiza el Apps Script (nueva versión) e inténtalo de nuevo.');
          return;
        }
      }
    } catch (eChk) {}
    showToast(`✅ ${clone.nombre}: ${keyName} → ${nextBool ? 'SI' : 'NO'} guardado en Google Sheets`);
  }

  async function saveInlineTempPassword(userIdx) {
    const u = state.adminUsers[userIdx];
    if (!u) return;
    const inp = $('hist_tmpPw_' + userIdx);
    const nextTemp = inp ? String(inp.value || '').trim() : '';
    const prevSnapshot = JSON.parse(JSON.stringify(u));
    const clone = JSON.parse(JSON.stringify(u));
    clone.claveTemp = nextTemp;
    state.adminUsers[userIdx] = clone;
    showToast(`⏳ Guardando clave temporal de ${clone.nombre}...`);
    const res = await callKevinAdminPost('hist_admin_user_save', { user: clone });
    if (!res || !res.ok) {
      state.adminUsers[userIdx] = prevSnapshot;
      renderAdminUsersTab();
      showToast((res && res.error) || 'No se pudo guardar la contraseña temporal.');
      return;
    }
    renderAdminUsersTab();
    showToast(nextTemp
      ? `✅ Contraseña temporal guardada para ${clone.nombre}: ${nextTemp}`
      : `✅ Contraseña temporal limpiada para ${clone.nombre}`);
  }

  function openUserEditModal(userIdx) {
    const modal = $('hist_userEditModal');
    const body = $('hist_userEditBody');
    const title = $('hist_userEditTitle');
    if (!modal || !body) return;
    const isNew = (userIdx === null || userIdx === undefined || userIdx < 0 || !state.adminUsers[userIdx]);
    const u = isNew
      ? { rowNum: 0, area: 'PROYECTOS', nombre: '', puesto: 'ASESOR INTERIORISTA', correo: '', claveTemp: '', claveDefinitiva: '', asesorErp: '', descuento: '30%', perms: { cotizador: true, seguimiento: true, historial: false, fotosApp: false, equipoInvitados: false, cambiarRol: false, gestionProductos: false, subirFoto: true, cambiarTienda: false, crearCatalogo: false, preguntaInicial: false, plataformaWeb: true, plataformaAppWeb: true, plataformaAppMovil: true, plataformaPrograma: true }, stores: { COLOCIO: false, PLAYA: false, PTC: false, 'CASA CREATA': false, PROYECTOS: true } }
      : state.adminUsers[userIdx];
    if (title) title.textContent = isNew ? '➕ Nuevo usuario en CUENTAS ADMINISTRATIVAS' : `✏️ Editar: ${u.nombre}`;

    const permChecks = ADMIN_PERM_UI_META.map(p => `
      <label style="display:flex;align-items:center;gap:6px;font-size:11px;padding:5px 8px;border-radius:6px;border:1px solid rgba(148,163,184,0.25);">
        <input type="checkbox" id="hist_ue_perm_${p.key}" ${(u.perms && u.perms[p.key]) ? 'checked' : ''}>
        <span>${escapeHtml(p.label)}</span>
      </label>
    `).join('');

    const storeChecks = ADMIN_STORE_UI_TABS.map(st => `
      <label style="display:flex;align-items:center;gap:6px;font-size:11px;padding:5px 8px;border-radius:6px;border:1px solid rgba(148,163,184,0.25);">
        <input type="checkbox" id="hist_ue_store_${st.replace(/\s+/g, '_')}" ${(u.stores && u.stores[st]) ? 'checked' : ''}>
        <span>${escapeHtml(ADMIN_STORE_UI_LABELS[st] || st)}</span>
      </label>
    `).join('');

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
        <input type="hidden" id="hist_ue_rowNum" value="${u.rowNum || 0}">
        <input type="hidden" id="hist_ue_origCorreo" value="${escapeHtml(u.correo || '')}">
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Área / Sucursal<input id="hist_ue_area" class="cm-input" value="${escapeHtml(u.area || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Nombre<input id="hist_ue_nombre" class="cm-input" value="${escapeHtml(u.nombre || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Puesto<input id="hist_ue_puesto" class="cm-input" value="${escapeHtml(u.puesto || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Correo<input id="hist_ue_correo" class="cm-input" value="${escapeHtml(u.correo || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Contraseña Temporal (Col F)<input id="hist_ue_claveTemp" class="cm-input" value="${escapeHtml(u.claveTemp || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Contraseña Definitiva (Col G)<input id="hist_ue_claveDef" class="cm-input" value="${escapeHtml(u.claveDefinitiva || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Asesor ERP (Col H)<input id="hist_ue_asesorErp" class="cm-input" value="${escapeHtml(u.asesorErp || '')}"></label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">Descuento (Col I)<input id="hist_ue_descuento" class="cm-input" value="${escapeHtml(u.descuento || '30%')}"></label>
      </div>
      <div style="margin-top:12px;">
        <strong style="font-size:12px;">Permisos (Columnas J:T · SI / NO):</strong>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:6px;margin-top:6px;">${permChecks}</div>
      </div>
      <div style="margin-top:12px;">
        <strong style="font-size:12px;">Tiendas asignadas (Columnas V:Z · SI / NO):</strong>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:6px;">${storeChecks}</div>
      </div>
      <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="cm-btn" data-hist-action="close-modal" data-modal="user-edit">Cancelar</button>
        <button type="button" id="hist_btnSaveAdminUser" class="cm-btn cm-btn-primary" data-hist-action="save-admin-user">💾 Guardar en Google Sheets</button>
      </div>
    `;
    modal.classList.remove('cm-hidden');
  }

  async function saveAdminUserFromModal() {
    const btn = $('hist_btnSaveAdminUser');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Guardando...'; }
    try {
      const perms = {};
      ADMIN_PERM_UI_META.forEach(p => {
        const cb = $('hist_ue_perm_' + p.key);
        perms[p.key] = Boolean(cb && cb.checked);
      });
      const stores = {};
      ADMIN_STORE_UI_TABS.forEach(st => {
        const cb = $('hist_ue_store_' + st.replace(/\s+/g, '_'));
        stores[st] = Boolean(cb && cb.checked);
      });
      const payloadUser = {
        rowNum: parseInt(($('hist_ue_rowNum') && $('hist_ue_rowNum').value) || '0', 10) || 0,
        origCorreo: ($('hist_ue_origCorreo') && $('hist_ue_origCorreo').value) || '',
        area: ($('hist_ue_area') && $('hist_ue_area').value) || '',
        nombre: ($('hist_ue_nombre') && $('hist_ue_nombre').value) || '',
        puesto: ($('hist_ue_puesto') && $('hist_ue_puesto').value) || '',
        correo: ($('hist_ue_correo') && $('hist_ue_correo').value) || '',
        claveTemp: ($('hist_ue_claveTemp') && $('hist_ue_claveTemp').value) || '',
        claveDefinitiva: ($('hist_ue_claveDef') && $('hist_ue_claveDef').value) || '',
        asesorErp: ($('hist_ue_asesorErp') && $('hist_ue_asesorErp').value) || '',
        descuento: ($('hist_ue_descuento') && $('hist_ue_descuento').value) || '0%',
        perms: perms,
        stores: stores
      };
      const res = await callKevinAdminPost('hist_admin_user_save', { user: payloadUser });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'No se pudo guardar el usuario.');
        return;
      }
      closeModal('user-edit');
      await loadAdminUsersFromServer(true);
      // Verificación contra la hoja: comparar lo enviado con lo que realmente quedó guardado
      const srvU = (state.adminUsers || []).find(function (x) { return x.correo === String(payloadUser.correo).trim().toLowerCase(); });
      const diffs = [];
      if (srvU) {
        Object.keys(perms).forEach(function (k) { if (Boolean(srvU.perms && srvU.perms[k]) !== perms[k]) diffs.push(k); });
        Object.keys(stores).forEach(function (k) { if (Boolean(srvU.stores && srvU.stores[k]) !== stores[k]) diffs.push(k); });
      }
      if (diffs.length) {
        showToast('⚠️ No quedaron guardados en la hoja: ' + diffs.join(', ') + '. Publica la nueva versión de Apps Script e inténtalo de nuevo.');
      } else {
        showToast(`✅ Usuario guardado en CUENTAS ADMINISTRATIVAS (${payloadUser.correo})`);
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar en Google Sheets'; }
    }
  }

  async function deleteAdminUserByIdx(userIdx) {
    const u = state.adminUsers[userIdx];
    if (!u || u.correo === OWNER_EMAIL) return;
    if (typeof global.confirm === 'function' && !global.confirm(`¿Eliminar al usuario ${u.nombre} (${u.correo}) de CUENTAS ADMINISTRATIVAS?`)) {
      return;
    }
    const res = await callKevinAdminPost('hist_admin_user_delete', { rowNum: u.rowNum, correo: u.correo });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'No se pudo eliminar el usuario.');
      return;
    }
    showToast(`🗑️ Usuario eliminado: ${u.correo}`);
    await loadAdminUsersFromServer(true);
  }

  async function openPush247Modal() {
    const modal = $('hist_push247Modal');
    const body = $('hist_push247Body');
    if (!modal || !body) return;
    body.innerHTML = '<div class="cm-empty-state">⏳ Cargando configuración de Push 24/7...</div>';
    modal.classList.remove('cm-hidden');
    const res = await callKevinAdminPost('hist_admin_push_config', { subAction: 'get' });
    const topic = (res && res.ok && res.topic) ? res.topic : ('creata-kevin-' + Math.random().toString(36).slice(2, 10));
    const enabled = (res && res.ok) ? Boolean(res.enabled) : true;
    state.pushConfig = { topic, enabled, loaded: true };
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:11px;line-height:1.45;">
        <p style="margin:0;">Recibe notificaciones instantáneas en <strong>iPhone, Android y PC incluso con la app y el navegador cerrados</strong> cuando ocurra una cotización, seguimiento, Sin Stock, sugerencia, foto de asesor o cambio de contraseña.</p>
        <label style="display:flex;flex-direction:column;gap:4px;">
          <strong>Canal privado (ntfy.sh):</strong>
          <input id="hist_pushTopicInput" class="cm-input cm-mono" value="${escapeHtml(topic)}" placeholder="ej. creata-kevin-privado-8429">
        </label>
        <label style="display:flex;align-items:center;gap:8px;">
          <input type="checkbox" id="hist_pushEnabledCheck" ${enabled ? 'checked' : ''}>
          <span>Activar envío automático 24/7 desde el servidor</span>
        </label>
        <div style="padding:10px;border-radius:8px;background:rgba(148,163,184,0.08);border:1px solid rgba(148,163,184,0.2);font-size:12px;">
          <strong>Cómo activarlo en 30 segundos (gratis):</strong><br>
          1. Guarda tu canal privado abajo.<br>
          2. En tu <strong>iPhone / Android</strong> instala la app gratuita <strong>ntfy</strong> y suscríbete a ese mismo nombre de canal.<br>
          3. En tu <strong>PC</strong>, abre <a href="https://ntfy.sh/app" target="_blank" rel="noopener">ntfy.sh/app</a> con el mismo canal (y además la app CREATA de Windows ahora se queda activa en la bandeja del sistema al cerrarla).
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
          <button type="button" class="cm-btn" data-hist-action="test-push247">🔔 Enviar prueba</button>
          <button type="button" class="cm-btn cm-btn-primary" data-hist-action="save-push247">💾 Guardar canal 24/7</button>
        </div>
      </div>
    `;
  }

  function normalizeNtfyTopicInput(raw) {
    return String(raw || '')
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/^(?:www\.)?ntfy\.sh\/+/i, '')
      .replace(/^ntfysh(?=creata)/i, '')
      .replace(/[^A-Za-z0-9_-]/g, '');
  }

  async function savePush247Config() {
    const inp = $('hist_pushTopicInput');
    const topic = normalizeNtfyTopicInput(inp ? inp.value : '');
    if (inp && topic) inp.value = topic;
    const enabled = Boolean($('hist_pushEnabledCheck') && $('hist_pushEnabledCheck').checked);
    const res = await callKevinAdminPost('hist_admin_push_config', { subAction: 'save', topic, enabled });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'No se pudo guardar el canal Push 24/7.');
      return false;
    }
    state.pushConfig = { topic: res.topic, enabled: res.enabled, loaded: true };
    if (inp && res.topic) inp.value = res.topic;
    showToast(`✅ Push 24/7 guardado (${res.topic}). Suscríbete en la app ntfy a ese nombre exacto.`);
    return true;
  }

  async function testPush247Config() {
    const saved = await savePush247Config();
    if (!saved) return;
    const res = await callKevinAdminPost('hist_admin_push_config', { subAction: 'test' });
    if (res && res.ok) {
      showToast(`📲 ¡Prueba enviada al canal ${res.topic || state.pushConfig.topic}!`);
      return;
    }
    // Respaldo directo si ntfy.sh limitó temporalmente la IP compartida de Google Apps Script
    const topic = (state.pushConfig && state.pushConfig.topic) || '';
    if (topic && typeof fetch === 'function') {
      try {
        const rDirect = await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
          method: 'POST',
          headers: {
            'Title': 'CREATA · Prueba Push 24/7 OK',
            'Priority': 'high',
            'Tags': 'white_check_mark'
          },
          body: 'Prueba directa OK desde Historial CREATA (canal: ' + topic + ').'
        });
        if (rDirect && rDirect.ok) {
          showToast(`📲 ¡Prueba enviada al canal ${topic}! (Revisa tu app ntfy)`);
          return;
        }
      } catch (eDir) {}
    }
    const codeTxt = (res && res.statusCode) ? ` (HTTP ${res.statusCode})` : '';
    showToast(((res && res.error) || 'No se pudo enviar la notificación de prueba.') + codeTxt);
  }

  function renderTabByName(tabName) {
    if (!mounted) return;
    if (tabName === 'overview') {
      if (state.dirtyTabs) state.dirtyTabs.overview = false;
      renderPresencePanel();
      renderOverviewTab();
    } else if (tabName === 'presence') {
      if (state.dirtyTabs) state.dirtyTabs.presence = false;
      renderPresencePanel();
    } else if (tabName === 'quotes') {
      renderQuotesTab();
    } else if (tabName === 'seguimiento') {
      renderSeguimientoTab();
    } else if (tabName === 'cuestionario') {
      renderCuestionarioTab();
    } else if (tabName === 'historial') {
      renderHistorialTab();
    } else if (tabName === 'bodegas') {
      renderBodegasTab();
    } else if (tabName === 'stocksug') {
      if (state.dirtyTabs) state.dirtyTabs.stocksug = false;
      renderStockSugTab();
    } else if (tabName === 'photos') {
      renderPhotosTab();
    } else if (tabName === 'catalogs') {
      if (state.catalogsLoaded || state.catalogRows.length) renderCatalogsTab();
    } else if (tabName === 'users' && isExclusiveKevinSession()) {
      if (state.dirtyTabs) state.dirtyTabs.users = false;
      renderAdminUsersTab();
    }
  }

  function renderAll() {
    if (!mounted) return;
    renderKpisAndCounts();
    const hasRealViewport = typeof global.innerWidth === 'number' && global.innerWidth > 0;
    if (hasRealViewport) {
      markAllTabsDirty();
      renderPresencePanel();
      renderTabByName(state.activeTab);
      return;
    }
    renderPresencePanel();
    renderOverviewTab();
    renderQuotesTab();
    renderSeguimientoTab();
    renderCuestionarioTab();
    renderHistorialTab();
    renderBodegasTab();
    renderStockSugTab();
    renderPhotosTab();
    if (state.catalogsLoaded || state.catalogRows.length) renderCatalogsTab();
    if (isExclusiveKevinSession()) renderAdminUsersTab();
  }

  // ============================================================================
  // MODALES (COTIZACIÓN + PDF FORMAL #3 & FOTO PROTEGIDA #15/#16)
  // ============================================================================
  function isHistIosDevice() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      if (/iPhone|iPad|iPod/i.test(ua)) return true;
      if (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0) > 1) return true;
    } catch (e) {}
    return false;
  }

  function isHistMobileOrIosDevice() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      if (isHistIosDevice() || /Android|Mobile|Tablet/i.test(ua)) return true;
    } catch (e) {}
    return false;
  }

  function isHistIosStandalone() {
    try {
      if (!isHistIosDevice()) return false;
      if (typeof navigator !== 'undefined' && navigator.standalone === true) return true;
      if (typeof global.matchMedia === 'function' && global.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) {}
    return false;
  }

  function getHistAndroidPdfBridge() {
    try {
      if (global.AndroidPdfBridge) return global.AndroidPdfBridge;
      if (global.parent && global.parent !== global && global.parent.AndroidPdfBridge) return global.parent.AndroidPdfBridge;
      if (global.top && global.top !== global && global.top.AndroidPdfBridge) return global.top.AndroidPdfBridge;
    } catch (e) {}
    return null;
  }

  async function triggerHistoryBase64PdfDownload(base64Str, fileName, shareUrl) {
    const cleanB64 = String(base64Str || '').replace(/\s+/g, '');
    const bin = global.atob(cleanB64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const safeName = cleanStr(fileName) || 'CREATA-muebles-cotización_SIN-FOLIO.pdf';
    const finalName = /\.pdf$/i.test(safeName) ? safeName : (safeName + '.pdf');

    const androidBridge = getHistAndroidPdfBridge();
    if (androidBridge && typeof androidBridge.savePdf === 'function' && cleanB64) {
      try {
        androidBridge.savePdf(cleanB64, finalName, false);
        return { method: 'android_bridge', fileName: finalName };
      } catch (eAnd) {}
    }

    if (isHistIosDevice()) {
      try {
        if (typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const pdfFile = new File([blob], finalName, { type: 'application/pdf' });
          if (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({ files: [pdfFile], title: finalName });
            return { method: 'share', fileName: finalName };
          }
        }
      } catch (eShare) {
        if (eShare && eShare.name === 'AbortError') {
          return { method: 'share_cancelled', fileName: finalName };
        }
      }

      const drivePreview = cleanStr(shareUrl);
      if (drivePreview) {
        if (isHistIosStandalone()) {
          global.location.href = drivePreview;
        } else {
          const w = global.open(drivePreview, '_blank');
          if (w) {
            try { w.opener = null; } catch (eOp) {}
          } else {
            global.location.href = drivePreview;
          }
        }
        return { method: 'drive_preview', fileName: finalName, url: drivePreview };
      }

      const iosBlobUrl = URL.createObjectURL(blob);
      const wBlob = isHistIosStandalone() ? null : global.open(iosBlobUrl, '_blank');
      if (wBlob) {
        try { wBlob.opener = null; } catch (eOp2) {}
      } else {
        const aIos = document.createElement('a');
        aIos.href = iosBlobUrl;
        aIos.download = finalName;
        aIos.target = '_blank';
        aIos.style.display = 'none';
        document.body.appendChild(aIos);
        aIos.click();
        setTimeout(() => { if (aIos.parentNode) aIos.parentNode.removeChild(aIos); }, 250);
      }
      setTimeout(() => { try { URL.revokeObjectURL(iosBlobUrl); } catch (e) {} }, 60000);
      return { method: 'ios_blob', fileName: finalName };
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 250);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    return { method: 'download', fileName: finalName };
  }

  function setHistoryPdfStatus(tone, htmlContent) {
    const box = $('hist_quoteInspectPdfStatus');
    if (!box) return;
    if (!htmlContent) {
      box.innerHTML = '';
      box.className = 'cm-hist-pdf-status cm-hidden';
      return;
    }
    box.className = 'cm-hist-pdf-status ' + (tone === 'ok' ? 'is-ok' : (tone === 'warn' ? 'is-warn' : 'is-err'));
    box.innerHTML = htmlContent;
  }

  async function downloadHistoryQuoteOriginalPdf() {
    if (historyPdfDownloadInFlight || !activeInspectedQuote || !state.session) return;
    const q = activeInspectedQuote;
    const btn = $('hist_btnDownloadPdf');
    const prevTxt = btn ? btn.textContent : '';

    historyPdfDownloadInFlight = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Descargando PDF...';
    }
    setHistoryPdfStatus('warn', 'Obteniendo PDF...');

    try {
      const wantShareLink = isHistMobileOrIosDevice();
      const res = await callWebAppPost('inv_download_erp_quote_pdf', {
        authToken: state.session.authToken || '',
        sheetTab: state.session.sheetTab || 'CUENTAS ADMINISTRATIVAS',
        advisorEmail: state.session.correo,
        quoteId: cleanStr(q.idErp),
        folio: (!/^(SIN FOLIO|EN PROCESO|PENDIENTE)$/i.test(cleanStr(q.folioErp))) ? cleanStr(q.folioErp) : '',
        erpUserId: cleanStr(q.idUsuarioErp),
        clientName: cleanStr(q.cliente),
        erpStore: cleanStr(q.tiendaErp),
        createShareLink: wantShareLink
      }, 45000);

      const shareUrl = cleanStr(res && (res.pdfDriveUrl || res.pdfDownloadUrl || res.shareUrl || res.driveUrl || res.pdfUrl || res.viewUrl));
      if (res && res.ok && res.pdfBase64) {
        const fname = buildFormalQuotePdfName(q.folioErp || q.idErp, q.cliente);
        const dlRes = await triggerHistoryBase64PdfDownload(res.pdfBase64, fname, shareUrl);
        if (shareUrl && isHistIosDevice()) {
          setHistoryPdfStatus('ok', `PDF listo: <strong>${escapeHtml(fname)}</strong> · <a href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:800;">Abrir en Drive</a>`);
        } else {
          setHistoryPdfStatus('ok', `${dlRes && dlRes.method === 'share' ? 'PDF compartido' : 'PDF descargado'}: <strong>${escapeHtml(fname)}</strong>`);
        }
        return;
      }

      if (res && res.ok && shareUrl) {
        if (isHistIosStandalone()) {
          global.location.href = shareUrl;
        } else {
          const w = global.open(shareUrl, '_blank');
          if (w) {
            try { w.opener = null; } catch (eOp) {}
          } else {
            global.location.href = shareUrl;
          }
        }
        setHistoryPdfStatus('ok', `PDF abierto: <a href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:800;">Ver PDF en Drive</a>`);
        return;
      }

      setHistoryPdfStatus('err', escapeHtml(cleanStr((res && res.error) || 'No fue posible descargar el PDF.')));
    } finally {
      historyPdfDownloadInFlight = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt || '⬇ Descargar PDF';
      }
    }
  }

  function openQuoteDetailModal(q) {
    const modal = $('hist_quoteInspectModal');
    const titleEl = $('hist_quoteInspectTitle');
    const bodyEl = $('hist_quoteInspectBody');
    if (!modal || !bodyEl || !q) return;

    activeInspectedQuote = q;
    if (titleEl) titleEl.textContent = `Folio ${q.folioErp}`;

    const skuItems = q.resumenSkus ? q.resumenSkus.split(',').map(s => s.trim()).filter(Boolean) : [];
    const canDownloadPdf = Boolean(cleanStr(q.idErp) || (cleanStr(q.folioErp) && !/^(SIN FOLIO|EN PROCESO|PENDIENTE)$/i.test(cleanStr(q.folioErp))));

    bodyEl.innerHTML = `
      ${canDownloadPdf ? `
        <div style="margin-bottom:12px;">
          <button id="hist_btnDownloadPdf" type="button" class="cm-btn cm-btn-primary" style="width:100%;" data-hist-action="download-pdf">⬇ Descargar PDF</button>
          <div id="hist_quoteInspectPdfStatus" class="cm-hist-pdf-status cm-hidden"></div>
        </div>` : ''}
      <div class="cm-hist-kv-grid">
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Folio</div><div class="cm-hist-kv-val cm-mono">${escapeHtml(q.folioErp)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Fecha</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(q.fechaHora)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Tienda</div><div class="cm-hist-kv-val">${escapeHtml(q.tiendaErp)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Asesor</div><div class="cm-hist-kv-val">${escapeHtml(q.nombreAsesor)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Cliente</div><div class="cm-hist-kv-val">${escapeHtml(q.cliente)}${q.telefono ? ' · ' + escapeHtml(q.telefono) : ''}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Estado</div><div class="cm-hist-kv-val">${statusPillHtml(q.segStatus)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Subtotal</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(formatMoneyMXN(q.subtotalNum))}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Total</div><div class="cm-hist-kv-val cm-tabular" style="color:var(--cm-accent);">${escapeHtml(formatMoneyMXN(q.totalNum))}</div></div>
      </div>
      ${q.segMotivo || q.segComentarios ? `
        <div class="cm-hist-kv" style="margin-top:8px;">
          <div class="cm-hist-kv-label">Seguimiento</div>
          <div class="cm-hist-kv-val" style="font-weight:500;">${escapeHtml([q.segMotivo, q.segComentarios].filter(Boolean).join(' · '))}</div>
        </div>` : ''}
      <div class="cm-hist-kv" style="margin-top:8px;">
        <div class="cm-hist-kv-label">Partidas (${q.partidasCant})</div>
        <div class="cm-hist-chips">
          ${skuItems.length
            ? skuItems.map(tok => `<span class="cm-hist-chip">${escapeHtml(tok)}</span>`).join('')
            : '<span style="font-size:var(--cm-ui-font);color:var(--cm-muted);">—</span>'}
        </div>
      </div>
      ${q.notas ? `
        <div class="cm-hist-kv" style="margin-top:8px;">
          <div class="cm-hist-kv-label">Notas</div>
          <div class="cm-hist-kv-val" style="font-weight:500;">${escapeHtml(q.notas)}</div>
        </div>` : ''}
    `;

    modal.classList.remove('cm-hidden');
    if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_quote_modal');
    saveHistCheckpointNow();
  }

  function openPhotoLightbox(p) {
    const modal = $('hist_photoPreviewModal');
    const titleEl = $('hist_photoPreviewTitle');
    const bodyEl = $('hist_photoPreviewBody');
    if (!modal || !bodyEl || !p) return;

    activeInspectedPhoto = p;
    if (titleEl) titleEl.textContent = `${p.sku} · ${p.nombreProducto}`;

    // ZERO raw Drive URL links or Download buttons (#15/#16)
    bodyEl.innerHTML = `
      <div id="hist_photoCanvasHost" class="cm-img-stage cm-hist-lightbox-stage" style="margin-bottom:10px;">
        ${p.previewUrl
          ? `<img width="640" height="480" src="${escapeHtml(p.previewUrl)}" alt="${escapeHtml(p.nombreProducto)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__histHandleImgError&&window.__histHandleImgError(this)">`
          : '<div class="cm-empty" style="border:none;">—</div>'}
      </div>
      <div class="cm-hist-kv-grid">
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">SKU</div><div class="cm-hist-kv-val cm-mono">${escapeHtml(p.sku)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Fecha</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(p.fechaHora || '—')}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Autor</div><div class="cm-hist-kv-val">${escapeHtml(p.quienSubio)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Área</div><div class="cm-hist-kv-val">${escapeHtml(p.puestoSucursal || '—')}</div></div>
      </div>
    `;

    modal.classList.remove('cm-hidden');
    if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_photo_modal');

    // Use canvas rendering via CreataGuard when available (silent protection, #15), with guaranteed img fallback on CORS error
    const canvasHost = $('hist_photoCanvasHost');
    if (canvasHost && p.previewUrl && global.CreataGuard && typeof global.CreataGuard.renderCanvasImage === 'function') {
      try {
        const fallbackMarkup = canvasHost.innerHTML;
        global.CreataGuard.renderCanvasImage(canvasHost, p.previewUrl, p.nombreProducto, function (reason) {
          const reasonMsg = typeof reason === 'string' ? reason : (reason && reason.message ? String(reason.message) : '');
          if (reasonMsg === 'image_load_error' && canvasHost) {
            canvasHost.innerHTML = fallbackMarkup;
          }
        });
      } catch (e) {}
    }
    applySilentImageProtection(modal);
    saveHistCheckpointNow();
  }

  function revokeActiveCatalogPdfBlobUrl() {
    if (activeCatalogPdfBlobUrl) {
      try { URL.revokeObjectURL(activeCatalogPdfBlobUrl); } catch (e) {}
      activeCatalogPdfBlobUrl = '';
    }
  }

  async function resolveCatalogPayloadForPdf(entry) {
    if (!entry) return null;
    if (entry.payload && typeof entry.payload === 'object') return entry.payload;
    if (typeof entry.payloadJson === 'string' && entry.payloadJson.trim().charAt(0) === '{') {
      try { return JSON.parse(entry.payloadJson); } catch (e) {}
    }
    const catId = cleanStr(entry.id);
    if (!catId) return null;

    // 1) Try authenticated server endpoint inv_catalog_action (subAction: 'get')
    if (mountOpts && typeof mountOpts.catalogApi === 'function') {
      try {
        const res = await mountOpts.catalogApi('get', { catalogId: catId });
        if (res && res.ok) {
          if (res.payload && typeof res.payload === 'object') {
            entry.payload = res.payload;
            return res.payload;
          }
          if (typeof res.payloadJson === 'string' && res.payloadJson.trim().charAt(0) === '{') {
            const p = JSON.parse(res.payloadJson);
            entry.payload = p;
            return p;
          }
        }
      } catch (eApi) {}
    }

    // 2) Try local catalog history cache (creata_catalogos_hist_v1)
    try {
      const localList = readJsonStorage('creata_catalogos_hist_v1', []);
      if (Array.isArray(localList)) {
        const hit = localList.find(h => h && cleanStr(h.id) === catId && h.payload && typeof h.payload === 'object');
        if (hit && hit.payload) {
          entry.payload = hit.payload;
          return hit.payload;
        }
      }
    } catch (eLoc) {}

    // 3) Fallback to reading CATALOGOS_CREADOS!A:O directly
    try {
      const rows = await fetchSheetRows('CATALOGOS_CREADOS', 'A:O', SHEET_ID);
      if (Array.isArray(rows)) {
        for (let i = rows.length - 1; i >= 2; i--) {
          const r = rows[i] || [];
          if (cleanStr(r[1]) === catId) {
            const rawP = cleanStr(r[14]);
            if (rawP && rawP.charAt(0) === '{') {
              const parsed = JSON.parse(rawP);
              entry.payload = parsed;
              return parsed;
            }
            break;
          }
        }
      }
    } catch (eSh) {}

    return null;
  }

  async function openCatalogPdfFromHistory(entry, modeOpt) {
    if (!entry) return;
    const mode = modeOpt === 'download' ? 'download' : 'view';
    let creatorMod = global.CreataCrearCatalogoModule;
    if ((!creatorMod || typeof creatorMod.openSavedCatalogPdf !== 'function') && typeof global.ensureCreataLazyModule === 'function') {
      try {
        creatorMod = await global.ensureCreataLazyModule('crear_catalogo', 'CreataCrearCatalogoModule', 0);
      } catch (eLazyPdf) {}
    }
    if (!creatorMod || typeof creatorMod.openSavedCatalogPdf !== 'function') {
      showToast('Módulo de PDF de catálogo no disponible.');
      return;
    }

    const modal = $('hist_catalogPdfModal');
    const titleEl = $('hist_catalogPdfTitle');
    const bodyEl = $('hist_catalogPdfBody');
    const openTabBtn = $('hist_btnCatalogPdfOpenTab');
    const dlBtn = $('hist_btnCatalogPdfDownloadModal');

    if (mode === 'view' && modal && bodyEl) {
      revokeActiveCatalogPdfBlobUrl();
      activeCatalogPdfState = { entry, blobUrl: '', fileName: cleanStr(entry.nombre || entry.id || 'Catalogo') + '.pdf', html: '' };
      if (titleEl) titleEl.textContent = '📄 ' + (cleanStr(entry.nombre || entry.id) || 'Catálogo PDF');
      if (openTabBtn) openTabBtn.classList.add('cm-hidden');
      if (dlBtn) dlBtn.disabled = true;
      bodyEl.innerHTML = '<div class="cm-empty" style="padding:26px;">Generando vista previa PDF…</div>';
      modal.classList.remove('cm-hidden');
      if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_catalog_pdf_modal');
    } else if (mode === 'download') {
      showToast('Preparando descarga PDF…');
    }

    const payloadObj = await resolveCatalogPayloadForPdf(entry);
    if (!payloadObj) {
      const msg = 'Este catálogo no tiene detalle guardado para reconstruir el PDF.';
      if (mode === 'view' && bodyEl) {
        bodyEl.innerHTML = '<div class="cm-empty">' + escapeHtml(msg) + '</div>';
      } else {
        showToast(msg);
      }
      return;
    }

    const res = await creatorMod.openSavedCatalogPdf(payloadObj, entry, { mode });
    if (!res || !res.ok) {
      const errMsg = cleanStr(res && res.error) || 'No se pudo generar el PDF.';
      if (mode === 'view' && bodyEl) {
        bodyEl.innerHTML = '<div class="cm-empty">' + escapeHtml(errMsg) + '</div>';
      } else {
        showToast(errMsg);
      }
      return;
    }

    if (mode === 'download') {
      showToast('PDF descargado: ' + (res.fileName || 'Catálogo.pdf'));
      return;
    }

    if (res.method === 'android_view') {
      if (modal) modal.classList.add('cm-hidden');
      showToast('Abriendo PDF en visor nativo…');
      return;
    }

    if (typeof creatorMod.openCatalogViewer === 'function') {
      if (modal) modal.classList.add('cm-hidden');
      const vRes = creatorMod.openCatalogViewer({
        kind: 'pdf',
        blobUrl: res.blobUrl || '',
        revokeBlobUrlOnClose: Boolean(res.blobUrl),
        html: res.html || '',
        fileName: res.fileName || 'Catalogo_CREATA.pdf',
        title: cleanStr(entry.nombre || entry.id) || 'Catálogo PDF',
        onDownload: () => openCatalogPdfFromHistory(entry, 'download')
      });
      if (vRes && vRes.ok) return;
    }

    if (modal && bodyEl) {
      activeCatalogPdfState = {
        entry,
        blobUrl: res.blobUrl || '',
        fileName: res.fileName || 'Catalogo_CREATA.pdf',
        html: res.html || ''
      };
      if (res.blobUrl) {
        activeCatalogPdfBlobUrl = res.blobUrl;
        if (openTabBtn) openTabBtn.classList.remove('cm-hidden');
        if (dlBtn) dlBtn.disabled = false;
        bodyEl.innerHTML = `<iframe class="cm-hist-pdf-iframe" src="${escapeHtml(res.blobUrl)}" title="${escapeHtml(res.fileName || 'Catálogo PDF')}"></iframe>`;
      } else if (res.html) {
        if (dlBtn) dlBtn.disabled = false;
        bodyEl.innerHTML = `<iframe class="cm-hist-pdf-iframe" srcdoc="${escapeHtml(res.html)}" title="${escapeHtml(res.fileName || 'Catálogo PDF')}"></iframe>`;
      } else {
        bodyEl.innerHTML = '<div class="cm-empty">Vista previa no disponible; usa Descargar PDF.</div>';
      }
    }
  }

  function closeModal(kind) {
    if (kind === 'quote') {
      $('hist_quoteInspectModal')?.classList.add('cm-hidden');
      activeInspectedQuote = null;
    } else if (kind === 'photo') {
      $('hist_photoPreviewModal')?.classList.add('cm-hidden');
      activeInspectedPhoto = null;
    } else if (kind === 'catalog-pdf') {
      $('hist_catalogPdfModal')?.classList.add('cm-hidden');
      revokeActiveCatalogPdfBlobUrl();
      activeCatalogPdfState = null;
    } else if (kind === 'kevin-archive') {
      $('hist_kevinArchiveModal')?.classList.add('cm-hidden');
    } else if (kind === 'user-edit') {
      $('hist_userEditModal')?.classList.add('cm-hidden');
    } else if (kind === 'push247') {
      $('hist_push247Modal')?.classList.add('cm-hidden');
    }
    saveHistCheckpointNow();
  }

  // ============================================================================
  // CORTE DE RESGUARDO Y ANÁLISIS DE NO CIERRE DE VENTAS (EXCLUSIVO KEVIN)
  // ============================================================================
  const DEFAULT_BRANCH_MANAGERS = {
    'PLAYA': { name: 'ROCIO ESQUIVEL', email: 'rocio.esquivel@creatamuebles.com' },
    'COLOSIO': { name: 'JANINE MEDINA', email: 'janine.medina@creatamuebles.com' },
    'OUTLET COLOSIO': { name: 'JANINE MEDINA', email: 'janine.medina@creatamuebles.com' },
    'PUERTO CANCUN': { name: 'ALEXA PADILLA RIQUELME', email: 'alexa.padilla@creatamuebles.com' },
    'CASA CREATA': { name: 'GUADALUPE SANCHEZ', email: 'lupita.sanchez@creatamuebles.com' },
    'PROYECTOS': { name: 'NELSON HERNANDEZ RODRIGUEZ', email: 'gte.proyectos@creatamuebles.com' }
  };

  function copyTextSilent(txt) {
    const str = String(txt || '');
    if (!str) return;
    const fallbackCopy = () => {
      try {
        if (typeof document === 'undefined' || !document.body) return;
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(0, str.length);
        if (typeof document.execCommand === 'function') document.execCommand('copy');
        if (ta.parentNode) ta.parentNode.removeChild(ta);
      } catch (eCopy) {}
    };
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(str).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    } catch (e) {
      fallbackCopy();
    }
  }

  function buildFallbackClientSideKevinAnalysis(demandRawRows, sugRawRows) {
    const nowDt = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const stamp = `${nowDt.getFullYear()}${pad2(nowDt.getMonth() + 1)}${pad2(nowDt.getDate())}-${pad2(nowDt.getHours())}${pad2(nowDt.getMinutes())}${pad2(nowDt.getSeconds())}`;
    const cutId = `CORTE-${stamp}`;
    const cutDateStr = `${pad2(nowDt.getDate())}/${pad2(nowDt.getMonth() + 1)}/${nowDt.getFullYear()} ${pad2(nowDt.getHours())}:${pad2(nowDt.getMinutes())}`;

    const mgrByBranch = Object.assign({}, DEFAULT_BRANCH_MANAGERS);
    (state.presenceUsers || []).forEach(u => {
      if (!u || u.isGuest) return;
      const bk = canonicalBranchKey(u.sucursal || '');
      if (bk && bk !== 'TODAS' && /GERENTE|DIRECT/i.test(cleanStr(u.rol))) {
        mgrByBranch[bk] = { name: cleanStr(u.nombre), email: '' };
      }
    });
    const getMgr = (bkRaw) => {
      const bk = canonicalBranchKey(bkRaw) || 'SIN SUCURSAL';
      return mgrByBranch[bk] || { name: 'SIN GERENTE ASIGNADO', email: '' };
    };

    const managerMap = {};
    const advisorMap = {};
    const lossReasonsMap = {};
    const skuDemandMap = {};
    const sugTypeMap = {};

    const ensureMgr = (bkRaw) => {
      const bk = canonicalBranchKey(bkRaw) || 'SIN SUCURSAL';
      if (!managerMap[bk]) {
        const m = getMgr(bk);
        managerMap[bk] = {
          branchKey: bk, branchLabel: bk, managerName: m.name, managerEmail: m.email,
          quotesCount: 0, totalMxn: 0, wonCount: 0, wonMxn: 0, lostCount: 0, lostMxn: 0,
          cancelledCount: 0, contactedCount: 0, uncontactedCount: 0, uncontactedMxn: 0,
          demandCount: 0, demandPieces: 0, suggestionCount: 0, reasons: {}
        };
      }
      return managerMap[bk];
    };

    const ensureAdv = (nameRaw, emailRaw, bkRaw, roleRaw) => {
      const em = normalizeEmail(emailRaw);
      const key = em || normalizeUpper(nameRaw || 'SIN ASESOR');
      const bk = canonicalBranchKey(bkRaw) || 'SIN SUCURSAL';
      if (!advisorMap[key]) {
        const m = getMgr(bk);
        advisorMap[key] = {
          advisorName: cleanStr(nameRaw) || em || 'SIN ASESOR',
          advisorEmail: em,
          role: cleanStr(roleRaw) || 'Asesor',
          branchLabel: bk,
          managerName: m.name,
          quotesCount: 0, totalMxn: 0, wonCount: 0, wonMxn: 0, lostCount: 0, lostMxn: 0,
          cancelledCount: 0, contactedCount: 0, uncontactedCount: 0, uncontactedMxn: 0,
          demandCount: 0, demandPieces: 0, suggestionCount: 0, reasons: {}
        };
      }
      return advisorMap[key];
    };

    Object.keys(DEFAULT_BRANCH_MANAGERS).forEach(ensureMgr);
    (state.presenceUsers || []).forEach(u => {
      if (u && !u.isGuest && !/ADMIN/i.test(cleanStr(u.rol))) {
        ensureAdv(u.nombre, '', u.sucursal, u.rol);
      }
    });

    let totalMxn = 0, wonCount = 0, wonMxn = 0, lostCount = 0, lostMxn = 0, cancelledCount = 0, cancelledMxn = 0;
    let contactedOpenCount = 0, contactedOpenMxn = 0, uncontactedOpenCount = 0, uncontactedOpenMxn = 0;

    (state.quoteRows || []).forEach(q => {
      const amt = Number(q.totalNum) || 0;
      totalMxn += amt;
      const st = cleanStr(q.segStatus || 'ABIERTA').toUpperCase();
      const mg = ensureMgr(q.tiendaErp || q.hojaUbicacion);
      const av = ensureAdv(q.nombreAsesor, q.correoAsesor, q.tiendaErp || q.hojaUbicacion, 'Asesor');
      mg.quotesCount++; mg.totalMxn += amt;
      av.quotesCount++; av.totalMxn += amt;

      if (st === 'GANADA') {
        wonCount++; wonMxn += amt;
        mg.wonCount++; mg.wonMxn += amt;
        av.wonCount++; av.wonMxn += amt;
      } else if (st === 'PERDIDA') {
        lostCount++; lostMxn += amt;
        mg.lostCount++; mg.lostMxn += amt;
        av.lostCount++; av.lostMxn += amt;
        const mot = cleanStr(q.segMotivo) || 'Perdida sin motivo especificado';
        lossReasonsMap[mot] = lossReasonsMap[mot] || { reason: mot, count: 0, amountMxn: 0 };
        lossReasonsMap[mot].count++; lossReasonsMap[mot].amountMxn += amt;
        mg.reasons[mot] = (mg.reasons[mot] || 0) + 1;
        av.reasons[mot] = (av.reasons[mot] || 0) + 1;
      } else if (st === 'CANCELADA') {
        cancelledCount++; cancelledMxn += amt;
        mg.cancelledCount++;
        av.cancelledCount++;
        const motC = cleanStr(q.segMotivo) || 'Cancelada sin motivo especificado';
        lossReasonsMap[motC] = lossReasonsMap[motC] || { reason: motC, count: 0, amountMxn: 0 };
        lossReasonsMap[motC].count++; lossReasonsMap[motC].amountMxn += amt;
        mg.reasons[motC] = (mg.reasons[motC] || 0) + 1;
        av.reasons[motC] = (av.reasons[motC] || 0) + 1;
      } else if (st === 'CONTACTADA') {
        contactedOpenCount++; contactedOpenMxn += amt;
        mg.contactedCount++;
        av.contactedCount++;
      } else {
        uncontactedOpenCount++; uncontactedOpenMxn += amt;
        mg.uncontactedCount++; mg.uncontactedMxn += amt;
        av.uncontactedCount++; av.uncontactedMxn += amt;
      }
    });

    let demandCount = 0, demandPieces = 0;
    const dRows = Array.isArray(demandRawRows) ? demandRawRows : [];
    const dStart = (dRows.length >= 2 && /FECHA_HORA/i.test(cleanStr(dRows[1] && dRows[1][0]))) ? 2 : 1;
    for (let i = dStart; i < dRows.length; i++) {
      const r = dRows[i] || [];
      const sku = cleanStr(r[2]).toUpperCase();
      const model = cleanStr(r[3]);
      if (!sku && !model && !cleanStr(r[0])) continue;
      const pzs = Math.max(1, parseInt(cleanStr(r[6]), 10) || 1);
      demandCount++;
      demandPieces += pzs;
      const mg = ensureMgr(r[9]);
      const av = ensureAdv(r[10], r[11], r[9], 'Asesor');
      mg.demandCount++; mg.demandPieces += pzs;
      av.demandCount++; av.demandPieces += pzs;
      const skKey = sku || model || 'SIN-SKU';
      skuDemandMap[skKey] = skuDemandMap[skKey] || { sku: sku || 'S/SKU', model: model || sku, requests: 0, pieces: 0, source: 'Solicitud sin stock' };
      skuDemandMap[skKey].requests++;
      skuDemandMap[skKey].pieces += pzs;
    }

    let suggestionCount = 0, sugInterior = 0, sugExterior = 0;
    const sRows = Array.isArray(sugRawRows) ? sugRawRows : [];
    const sStart = (sRows.length >= 2 && /FECHA_HORA/i.test(cleanStr(sRows[1] && sRows[1][0]))) ? 2 : 1;
    for (let i = sStart; i < sRows.length; i++) {
      const r = sRows[i] || [];
      const tipoProd = cleanStr(r[3]);
      if (!tipoProd && !cleanStr(r[0])) continue;
      suggestionCount++;
      const amb = cleanStr(r[2]).toUpperCase() === 'EXTERIOR' ? 'EXTERIOR' : 'INTERIOR';
      if (amb === 'EXTERIOR') sugExterior++; else sugInterior++;
      const mg = ensureMgr(r[7]);
      const av = ensureAdv(r[5], '', r[7], r[6]);
      mg.suggestionCount++;
      av.suggestionCount++;
      const tKey = `${amb} · ${tipoProd}`.toUpperCase();
      sugTypeMap[tKey] = sugTypeMap[tKey] || { label: `${amb} · ${tipoProd}`, count: 0, sampleComment: cleanStr(r[4]) };
      sugTypeMap[tKey].count++;
    }

    const totalQuotes = (state.quoteRows || []).length;
    const closedTotal = wonCount + lostCount + cancelledCount;
    const nonWonTotal = Math.max(0, totalQuotes - wonCount);
    const winRateClosedPct = closedTotal > 0 ? Math.round((wonCount / closedTotal) * 100) : 0;
    const winRateTotalPct = totalQuotes > 0 ? Math.round((wonCount / totalQuotes) * 100) : 0;

    const lossReasons = Object.values(lossReasonsMap).sort((a, b) => (b.amountMxn - a.amountMxn) || (b.count - a.count));
    const topStockoutSkus = Object.values(skuDemandMap).sort((a, b) => (b.pieces - a.pieces) || (b.requests - a.requests)).slice(0, 10);
    const topSuggestions = Object.values(sugTypeMap).sort((a, b) => b.count - a.count).slice(0, 10);

    const whyNotClosing = [];
    if (uncontactedOpenCount > 0) {
      whyNotClosing.push({
        code: 'SIN_SEGUIMIENTO',
        title: 'Falta de seguimiento comercial (cotizaciones abiertas sin contacto)',
        count: uncontactedOpenCount,
        amountMxn: uncontactedOpenMxn,
        sharePct: nonWonTotal > 0 ? Math.round((uncontactedOpenCount / nonWonTotal) * 100) : 0,
        detail: `${uncontactedOpenCount} cotización(es) (${formatMoneyMXN(uncontactedOpenMxn)}) nunca han recibido WhatsApp, llamada ni correo registrado.`,
        recommendation: 'Exigir primer toque el mismo día de la cotización y revisión diaria del gerente.'
      });
    }
    if (contactedOpenCount > 0) {
      whyNotClosing.push({
        code: 'SEGUIMIENTO_SIN_CIERRE',
        title: 'Cotizaciones contactadas estancadas sin cierre definido',
        count: contactedOpenCount,
        amountMxn: contactedOpenMxn,
        sharePct: nonWonTotal > 0 ? Math.round((contactedOpenCount / nonWonTotal) * 100) : 0,
        detail: `${contactedOpenCount} cotización(es) (${formatMoneyMXN(contactedOpenMxn)}) tienen contacto previo pero siguen sin concretarse.`,
        recommendation: 'Dar segundo seguimiento con opción de entrega inmediata o descuento autorizado.'
      });
    }
    lossReasons.forEach((item, idx) => {
      whyNotClosing.push({
        code: 'MOTIVO_' + (idx + 1),
        title: 'Cierre no logrado por: ' + item.reason,
        count: item.count,
        amountMxn: item.amountMxn,
        sharePct: nonWonTotal > 0 ? Math.round((item.count / nonWonTotal) * 100) : 0,
        detail: `${item.count} cotización(es) perdidas/canceladas (${formatMoneyMXN(item.amountMxn)}).`,
        recommendation: /inventario|agotad|stock/i.test(item.reason)
          ? 'Priorizar reposición de SKUs agotados y ofrecer sustitutos disponibles.'
          : 'Revisar argumento comercial, tiempos y escalón de descuento con gerencia.'
      });
    });
    if (demandCount > 0) {
      whyNotClosing.push({
        code: 'QUIEBRE_DE_STOCK',
        title: 'Freno por falta de stock solicitada en piso',
        count: demandCount,
        amountMxn: 0,
        sharePct: 0,
        detail: `${demandCount} solicitud(es) sin stock (${demandPieces} piezas pedidas por clientes).`,
        recommendation: topStockoutSkus.length
          ? `Atacar reposición de: ${topStockoutSkus.slice(0, 3).map(s => `${s.sku} (${s.pieces} pzas)`).join(', ')}.`
          : 'Cruzar contra llegadas LPPT.'
      });
    }
    if (suggestionCount > 0) {
      whyNotClosing.push({
        code: 'SUGERENCIAS_CATALOGO',
        title: 'Productos pedidos fuera de línea (Sugerencias de compra)',
        count: suggestionCount,
        amountMxn: 0,
        sharePct: 0,
        detail: `${suggestionCount} sugerencia(s) registradas (${sugInterior} Interior · ${sugExterior} Exterior).`,
        recommendation: topSuggestions.length
          ? `Evaluar compra de: ${topSuggestions.slice(0, 3).map(s => `${s.label} (${s.count})`).join(', ')}.`
          : 'Revisar sugerencias con compras.'
      });
    }
    whyNotClosing.sort((a, b) => (b.amountMxn - a.amountMxn) || (b.count - a.count));

    const summarizeDiag = (ent, zeroCheck) => {
      if (zeroCheck && ent.quotesCount === 0) {
        return {
          topReason: 'Sin cotizaciones registradas',
          diagnosis: ent.demandCount > 0 || ent.suggestionCount > 0
            ? `0 cotizaciones · ${ent.demandCount} falta(s) stock · ${ent.suggestionCount} sugerencia(s).`
            : 'Sin cotizaciones registradas en el periodo.'
        };
      }
      const topLoss = Object.entries(ent.reasons).sort((a, b) => b[1] - a[1])[0] || null;
      const parts = [];
      let main = 'En seguimiento normal';
      if (ent.uncontactedCount > 0 && (!topLoss || ent.uncontactedCount >= topLoss[1])) {
        main = `Sin seguimiento (${ent.uncontactedCount} sin contacto)`;
        parts.push(`${ent.uncontactedCount} cot. sin contacto (${formatMoneyMXN(ent.uncontactedMxn)})`);
      }
      if (topLoss) {
        if (main === 'En seguimiento normal') main = topLoss[0];
        parts.push(`Motivo pérdida #1: ${topLoss[0]} (${topLoss[1]})`);
      }
      if (ent.contactedCount > 0) parts.push(`${ent.contactedCount} en negociación`);
      if (ent.demandCount > 0) parts.push(`${ent.demandCount} falta(s) stock (${ent.demandPieces} pzas)`);
      if (ent.suggestionCount > 0) parts.push(`${ent.suggestionCount} sugerencia(s)`);
      if (!parts.length) parts.push(ent.wonCount > 0 ? '100% ganadas' : 'Sin incidencias');
      return { topReason: main, diagnosis: parts.join(' · ') };
    };

    const byManager = Object.values(managerMap).map(m => {
      const dg = summarizeDiag(m, false);
      const cl = m.wonCount + m.lostCount + m.cancelledCount;
      return Object.assign({}, m, {
        winRatePct: m.quotesCount > 0 ? Math.round((m.wonCount / m.quotesCount) * 100) : 0,
        winRateClosedPct: cl > 0 ? Math.round((m.wonCount / cl) * 100) : 0,
        topReason: dg.topReason,
        diagnosis: dg.diagnosis
      });
    }).sort((a, b) => (b.totalMxn - a.totalMxn) || (b.quotesCount - a.quotesCount));

    const byAdvisor = Object.values(advisorMap).map(a => {
      const dg = summarizeDiag(a, true);
      const cl = a.wonCount + a.lostCount + a.cancelledCount;
      return Object.assign({}, a, {
        winRatePct: a.quotesCount > 0 ? Math.round((a.wonCount / a.quotesCount) * 100) : 0,
        winRateClosedPct: cl > 0 ? Math.round((a.wonCount / cl) * 100) : 0,
        topReason: dg.topReason,
        diagnosis: dg.diagnosis
      });
    }).sort((a, b) => (b.totalMxn - a.totalMxn) || (b.quotesCount - a.quotesCount));

    const executiveHeadline = `Cotizado: ${formatMoneyMXN(totalMxn)} (${totalQuotes} cot.) · Ganadas: ${wonCount} (${winRateTotalPct}%) · Sin contacto: ${uncontactedOpenCount} (${formatMoneyMXN(uncontactedOpenMxn)}) · Perd/Canc: ${lostCount + cancelledCount} · Falta stock: ${demandCount} (${demandPieces} pzas) · Sugerencias: ${suggestionCount}.`;
    const subject = `Corte y Análisis de No Cierre de Ventas CREATA · ${cutDateStr.slice(0, 10)} (${cutId})`;
    const bodyLines = [
      'REPORTE EJECUTIVO DE VENTAS, SEGUIMIENTO Y CAUSAS DE NO CIERRE — CREATA MUEBLES',
      `Corte: ${cutId} · Fecha: ${cutDateStr}`,
      '========================================================================',
      '',
      '1) RESUMEN GLOBAL',
      `• Total cotizado: ${formatMoneyMXN(totalMxn)} (${totalQuotes} cotizaciones)`,
      `• Ventas ganadas: ${wonCount} (${formatMoneyMXN(wonMxn)}) — Cierre: ${winRateTotalPct}% global (${winRateClosedPct}% sobre cerradas)`,
      `• Perdidas: ${lostCount} (${formatMoneyMXN(lostMxn)}) | Canceladas: ${cancelledCount} (${formatMoneyMXN(cancelledMxn)})`,
      `• Abiertas SIN contacto: ${uncontactedOpenCount} (${formatMoneyMXN(uncontactedOpenMxn)}) | En seguimiento: ${contactedOpenCount} (${formatMoneyMXN(contactedOpenMxn)})`,
      `• Falta de Stock: ${demandCount} solicitud(es) (${demandPieces} pzas) | Sugerencias de Piezas: ${suggestionCount} (${sugInterior} Int / ${sugExterior} Ext)`,
      '',
      '2) ¿POR QUÉ NO SE ESTÁN CERRANDO LAS VENTAS?'
    ];
    if (!whyNotClosing.length) bodyLines.push('• Sin fugas registradas.');
    whyNotClosing.forEach((c, idx) => {
      bodyLines.push(`${idx + 1}. ${c.title}`);
      bodyLines.push(`   - Impacto: ${c.detail}`);
      bodyLines.push(`   - Acción: ${c.recommendation}`);
    });
    bodyLines.push('', '3) RESULTADO POR GERENTE / SUCURSAL');
    byManager.forEach(m => {
      bodyLines.push(`• ${m.branchLabel} (Gerente: ${m.managerName}): ${m.quotesCount} cot. (${formatMoneyMXN(m.totalMxn)}) | Gan: ${m.wonCount} (${m.winRatePct}%) | Perd/Canc: ${m.lostCount + m.cancelledCount} | Sin contacto: ${m.uncontactedCount} | Stock: ${m.demandCount} (${m.demandPieces} pzas) | Sug: ${m.suggestionCount} -> ${m.diagnosis}`);
    });
    bodyLines.push('', '4) RESULTADO POR ASESOR');
    byAdvisor.forEach(a => {
      bodyLines.push(`• ${a.advisorName} [${a.branchLabel} · Gte: ${a.managerName}]: ${a.quotesCount} cot. (${formatMoneyMXN(a.totalMxn)}) | Gan: ${a.wonCount} (${a.winRatePct}%) | Perd/Canc: ${a.lostCount + a.cancelledCount} | Sin contacto: ${a.uncontactedCount} | Stock: ${a.demandCount} (${a.demandPieces} pzas) | Sug: ${a.suggestionCount} -> ${a.diagnosis}`);
    });

    const shortBody = [
      `CORTE Y ANÁLISIS DE NO CIERRE CREATA (${cutId} · ${cutDateStr})`,
      executiveHeadline,
      '',
      '¿POR QUÉ NO SE CIERRAN LAS VENTAS?',
      ...whyNotClosing.slice(0, 4).map((c, idx) => `${idx + 1}) ${c.title} -> ${c.detail}`),
      '',
      'POR GERENTE:',
      ...byManager.map(m => `- ${m.branchLabel} (${m.managerName}): ${m.quotesCount} cot (${formatMoneyMXN(m.totalMxn)}), Gan:${m.wonCount}, SinCont:${m.uncontactedCount}, Stock:${m.demandCount}, Sug:${m.suggestionCount}`),
      '',
      '(El reporte detallado completo quedó copiado en tu portapapeles).'
    ].join('\n');

    return {
      ok: true,
      localFallbackUsed: true,
      cutId,
      cutDateStr,
      archiveSummary: {
        segNewlyArchivedPartidas: closedTotal,
        segActiveRemainingPartidas: uncontactedOpenCount + contactedOpenCount,
        segBackedUpAllStatesCount: totalQuotes,
        segHistMovArchivedCount: 0,
        quotesBackedUpCount: totalQuotes,
        stockAndSugBackedUpCount: demandCount + suggestionCount
      },
      executiveHeadline,
      kpis: {
        totalQuotes, totalMxn, wonCount, wonMxn, lostCount, lostMxn, cancelledCount, cancelledMxn,
        contactedOpenCount, contactedOpenMxn, uncontactedOpenCount, uncontactedOpenMxn,
        winRateClosedPct, winRateTotalPct, demandCount, demandPieces, suggestionCount, sugInterior, sugExterior
      },
      whyNotClosing,
      lossReasons,
      topStockoutSkus,
      topSuggestions,
      byManager,
      byAdvisor,
      emailDraft: {
        to: OWNER_EMAIL,
        subject,
        body: bodyLines.join('\n'),
        shortMailtoBody: shortBody
      }
    };
  }

  function openPrefilledKevinMailDraft(autoTriggered) {
    if (!isExclusiveKevinSession() || !activeKevinAnalysisReport) return;
    const toInp = $('hist_kevinMailTo');
    const subInp = $('hist_kevinMailSubject');
    const bodyInp = $('hist_kevinMailBody');
    const statusEl = $('hist_kevinMailStatus');

    const to = cleanStr(toInp ? toInp.value : (activeKevinAnalysisReport.emailDraft && activeKevinAnalysisReport.emailDraft.to)) || OWNER_EMAIL;
    const subject = cleanStr(subInp ? subInp.value : (activeKevinAnalysisReport.emailDraft && activeKevinAnalysisReport.emailDraft.subject)) || 'Análisis de Ventas CREATA';
    const fullBody = cleanStr(bodyInp ? bodyInp.value : (activeKevinAnalysisReport.emailDraft && activeKevinAnalysisReport.emailDraft.body)) || '';
    const shortBody = cleanStr(activeKevinAnalysisReport.emailDraft && activeKevinAnalysisReport.emailDraft.shortMailtoBody) || fullBody.slice(0, 1100);

    copyTextSilent(fullBody);

    let mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
    let usedShort = false;
    if (mailtoUrl.length > 1850) {
      usedShort = true;
      mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(shortBody)}`;
      if (mailtoUrl.length > 1950) {
        mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(shortBody.slice(0, 950))}`;
      }
    }

    try {
      global.location.href = mailtoUrl;
    } catch (eMail) {}

    if (statusEl) {
      statusEl.className = 'cm-hist-pdf-status is-ok';
      statusEl.innerHTML = usedShort
        ? `✉️ Borrador de correo abierto para <strong>${escapeHtml(to)}</strong> con el resumen ejecutivo. <strong>El análisis completo detallado ya quedó copiado en tu portapapeles</strong> (puedes pegarlo o usar <em>Abrir en Gmail Web</em>).`
        : `✉️ Borrador de correo pre-llenado abierto para <strong>${escapeHtml(to)}</strong> (también copiado al portapapeles).`;
    }
    if (!autoTriggered) {
      showToast('Borrador de correo abierto');
    }
  }

  function openGmailWebComposeKevin() {
    if (!isExclusiveKevinSession() || !activeKevinAnalysisReport) return;
    const to = cleanStr($('hist_kevinMailTo')?.value) || OWNER_EMAIL;
    const subject = cleanStr($('hist_kevinMailSubject')?.value) || 'Análisis de Ventas CREATA';
    const fullBody = cleanStr($('hist_kevinMailBody')?.value) || '';
    copyTextSilent(fullBody);
    const trimmedForUrl = fullBody.length > 5500 ? (fullBody.slice(0, 5500) + '\n\n[Reporte completo copiado en portapapeles]') : fullBody;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(trimmedForUrl)}`;
    try {
      const w = global.open(gmailUrl, '_blank');
      if (w) {
        try { w.opener = null; } catch (eOp) {}
      } else {
        global.location.href = gmailUrl;
      }
    } catch (e) {}
    showToast('Abriendo Gmail con el análisis pre-llenado');
  }

  function buildKevinStoreHeadsSummaryText(rep) {
    if (!rep) return '';
    const k = rep.kpis || {};
    const managers = (Array.isArray(rep.byManager) ? rep.byManager : [])
      .filter(m => (Number(m.quotesCount) || 0) > 0 || (Number(m.demandCount) || 0) > 0 || (Number(m.suggestionCount) || 0) > 0);
    const closedTotal = (Number(k.wonCount) || 0) + (Number(k.lostCount) || 0) + (Number(k.cancelledCount) || 0);
    const lines = [
      `📊 *CORTE EJECUTIVO DE TIENDAS — CREATA MUEBLES*`,
      `🗓️ *Corte:* ${cleanStr(rep.cutDateStr) || cleanStr(rep.cutId)}`,
      '',
      `*Resumen General:*`,
      `• Cotizaciones registradas: *${k.totalQuotes || 0}* (${formatMoneyMXN(k.totalMxn || 0)})`,
      `• Cerradas / resguardadas: *${closedTotal}* -> ✅ *${k.wonCount || 0} ganadas* (${formatMoneyMXN(k.wonMxn || 0)} · ${k.winRateTotalPct || 0}% conversión) | ⚠️ ${(k.lostCount || 0) + (k.cancelledCount || 0)} perdidas/canceladas`,
      `• Abiertas activas: *${(k.uncontactedOpenCount || 0) + (k.contactedOpenCount || 0)}* -> 🔴 *${k.uncontactedOpenCount || 0} sin seguimiento registrado* (${formatMoneyMXN(k.uncontactedOpenMxn || 0)}) | 🟡 ${k.contactedOpenCount || 0} en negociación`,
      `• Reportes en piso: *${k.demandCount || 0}* falta(s) de stock (${k.demandPieces || 0} pzas) · *${k.suggestionCount || 0}* sugerencia(s) de compra`,
      '',
      `*Corte por Tienda / Cabeza de Sucursal:*`
    ];
    managers.forEach(m => {
      const perdCanc = (Number(m.lostCount) || 0) + (Number(m.cancelledCount) || 0);
      lines.push(
        `📍 *${m.branchLabel}* (${m.managerName}): *${m.quotesCount} cot.* (${formatMoneyMXN(m.totalMxn || 0)}) · ✅ Ganadas: *${m.wonCount}* (${m.winRatePct || 0}%) · 🔴 Sin contacto: *${m.uncontactedCount}*${perdCanc > 0 ? ` · Perd/Canc: ${perdCanc}` : ''}`
      );
    });
    lines.push(
      '',
      `*Acción prioritaria para cabezas de tienda:*`,
      `1. Las cotizaciones ya ganadas/cerradas quedaron resguardadas para dejar limpio el tablero activo.`,
      `2. Revisar hoy con cada asesor sus cotizaciones abiertas *sin contacto registrado* y actualizar estatus en Seguimiento.`
    );
    return lines.join('\n');
  }

  function copyKevinStoreHeadsSummary() {
    if (!isExclusiveKevinSession() || !activeKevinAnalysisReport) return;
    const msg = buildKevinStoreHeadsSummaryText(activeKevinAnalysisReport);
    copyTextSilent(msg);
    const statusEl = $('hist_kevinMailStatus');
    if (statusEl) {
      statusEl.className = 'cm-hist-pdf-status is-ok';
      statusEl.textContent = '✓ Resumen ejecutivo para Cabezas de Tienda copiado al portapapeles (listo para pegar en WhatsApp).';
    }
    showToast('Resumen para Cabezas de Tienda copiado');
  }

  function copyKevinAnalysisReport() {
    if (!isExclusiveKevinSession() || !activeKevinAnalysisReport) return;
    const subject = cleanStr($('hist_kevinMailSubject')?.value);
    const fullBody = cleanStr($('hist_kevinMailBody')?.value);
    copyTextSilent((subject ? (subject + '\n\n') : '') + fullBody);
    const statusEl = $('hist_kevinMailStatus');
    if (statusEl) {
      statusEl.className = 'cm-hist-pdf-status is-ok';
      statusEl.textContent = '✓ Análisis completo copiado al portapapeles.';
    }
    showToast('Análisis copiado al portapapeles');
  }

  function downloadKevinAnalysisCsv() {
    if (!isExclusiveKevinSession() || !activeKevinAnalysisReport) return;
    const rep = activeKevinAnalysisReport;
    const esc = (v) => {
      let s = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? ('"' + s.replace(/"/g, '""') + '"') : s;
    };
    const headers = [
      'CORTE', 'FECHA', 'NIVEL', 'SUCURSAL', 'GERENTE', 'ASESOR', 'CORREO',
      'COTIZACIONES', 'MONTO_COTIZADO', 'GANADAS', 'MONTO_GANADO', 'PERDIDAS', 'MONTO_PERDIDO',
      'CANCELADAS', 'SIN_SEGUIMIENTO', 'EN_SEGUIMIENTO', 'PCT_CIERRE',
      'FALTA_STOCK_SOLICITUDES', 'FALTA_STOCK_PIEZAS', 'SUGERENCIAS_COMPRA',
      'CAUSA_PRINCIPAL_NO_CIERRE', 'DIAGNOSTICO'
    ];
    const k = rep.kpis || {};
    const rows = [[
      rep.cutId, rep.cutDateStr, 'GLOBAL', 'TODAS', 'DIRECCIÓN GENERAL', 'CONSOLIDADO', OWNER_EMAIL,
      k.totalQuotes || 0, (k.totalMxn || 0).toFixed(2), k.wonCount || 0, (k.wonMxn || 0).toFixed(2),
      k.lostCount || 0, (k.lostMxn || 0).toFixed(2), k.cancelledCount || 0,
      k.uncontactedOpenCount || 0, k.contactedOpenCount || 0, (k.winRateTotalPct || 0) + '%',
      k.demandCount || 0, k.demandPieces || 0, k.suggestionCount || 0,
      (rep.whyNotClosing && rep.whyNotClosing[0] && rep.whyNotClosing[0].title) || '',
      rep.executiveHeadline || ''
    ]];
    (rep.byManager || []).forEach(m => {
      rows.push([
        rep.cutId, rep.cutDateStr, 'GERENTE', m.branchLabel, m.managerName, 'EQUIPO ' + m.branchLabel, m.managerEmail || '',
        m.quotesCount, (m.totalMxn || 0).toFixed(2), m.wonCount, (m.wonMxn || 0).toFixed(2),
        m.lostCount, (m.lostMxn || 0).toFixed(2), m.cancelledCount,
        m.uncontactedCount, m.contactedCount, m.winRatePct + '%',
        m.demandCount, m.demandPieces, m.suggestionCount, m.topReason, m.diagnosis
      ]);
    });
    (rep.byAdvisor || []).forEach(a => {
      rows.push([
        rep.cutId, rep.cutDateStr, 'ASESOR', a.branchLabel, a.managerName, a.advisorName, a.advisorEmail || '',
        a.quotesCount, (a.totalMxn || 0).toFixed(2), a.wonCount, (a.wonMxn || 0).toFixed(2),
        a.lostCount, (a.lostMxn || 0).toFixed(2), a.cancelledCount,
        a.uncontactedCount, a.contactedCount, a.winRatePct + '%',
        a.demandCount, a.demandPieces, a.suggestionCount, a.topReason, a.diagnosis
      ]);
    });

    const csvContent = '\uFEFF' + [headers].concat(rows).map(r => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CREATA_Analisis_No_Cierre_${cleanStr(rep.cutId) || 'Corte'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Respaldo CSV descargado');
  }

  function renderKevinArchiveModalContent(rep) {
    const modal = $('hist_kevinArchiveModal');
    const bodyEl = $('hist_kevinArchiveBody');
    if (!modal || !bodyEl || !rep) return;

    const k = rep.kpis || {};
    const arch = rep.archiveSummary || {};
    const causes = Array.isArray(rep.whyNotClosing) ? rep.whyNotClosing : [];
    const managers = Array.isArray(rep.byManager) ? rep.byManager : [];
    const advisors = Array.isArray(rep.byAdvisor) ? rep.byAdvisor : [];
    const topSkus = Array.isArray(rep.topStockoutSkus) ? rep.topStockoutSkus : [];
    const topSugs = Array.isArray(rep.topSuggestions) ? rep.topSuggestions : [];
    const draft = rep.emailDraft || { to: OWNER_EMAIL, subject: '', body: '' };

    const archiveBannerHtml = rep.localFallbackUsed
      ? `<div class="cm-hist-pdf-status is-warn">
           <strong>Análisis generado con hojas en vivo (${escapeHtml(rep.cutId)})</strong> · Para escribir automáticamente las pestañas nuevas de resguardo en Google Sheets, actualiza el despliegue WebApp de Apps Script cuando gustes (puedes descargar el respaldo CSV aquí mismo).
         </div>`
      : `<div class="cm-hist-pdf-status is-ok">
           <strong>✓ Corte ${escapeHtml(rep.cutId)} archivado y resguardado (${escapeHtml(rep.cutDateStr)}):</strong>
           ${arch.segNewlyArchivedPartidas || 0} partida(s) cerradas/canceladas movidas a <span class="cm-mono">COTIZACIONES_ARCHIVADAS</span> (dejando ${arch.segActiveRemainingPartidas || 0} abiertas activas para seguimiento) ·
           Resguardadas: ${arch.segBackedUpAllStatesCount || 0} en <span class="cm-mono">RESGUARDO_SEGUIMIENTO</span>,
           ${arch.quotesBackedUpCount || 0} en <span class="cm-mono">RESGUARDO_COTIZACIONES_APP</span>,
           ${arch.stockAndSugBackedUpCount || 0} en <span class="cm-mono">RESGUARDO_STOCK_Y_SUGERENCIAS</span> y resumen en <span class="cm-mono">ANALISIS_VENTAS_KEVIN</span>.
         </div>`;

    bodyEl.innerHTML = `
      ${archiveBannerHtml}

      <!-- KPIs EJECUTIVOS DE CONVERSIÓN Y FUGA -->
      <div class="cm-hist-exec-kpis">
        <div class="cm-hist-kv">
          <div class="cm-hist-kv-label">Total Cotizado</div>
          <div class="cm-hist-kv-val cm-tabular">${escapeHtml(formatMoneyMXN(k.totalMxn || 0))}</div>
          <div class="cm-hist-exec-sub">${k.totalQuotes || 0} cotizaciones</div>
        </div>
        <div class="cm-hist-kv">
          <div class="cm-hist-kv-label">Cerradas Ganadas</div>
          <div class="cm-hist-kv-val cm-tabular cm-hist-tone-ok">${k.wonCount || 0} · ${escapeHtml(formatMoneyMXN(k.wonMxn || 0))}</div>
          <div class="cm-hist-exec-sub">${k.winRateTotalPct || 0}% global (${k.winRateClosedPct || 0}% de cerradas)</div>
        </div>
        <div class="cm-hist-kv">
          <div class="cm-hist-kv-label">Sin Seguimiento (Fuga)</div>
          <div class="cm-hist-kv-val cm-tabular cm-hist-tone-err">${k.uncontactedOpenCount || 0} · ${escapeHtml(formatMoneyMXN(k.uncontactedOpenMxn || 0))}</div>
          <div class="cm-hist-exec-sub">${k.contactedOpenCount || 0} abiertas en seguimiento</div>
        </div>
        <div class="cm-hist-kv">
          <div class="cm-hist-kv-label">Perdidas / Canceladas</div>
          <div class="cm-hist-kv-val cm-tabular cm-hist-tone-warn">${(k.lostCount || 0) + (k.cancelledCount || 0)} (${k.lostCount || 0}P / ${k.cancelledCount || 0}C)</div>
          <div class="cm-hist-exec-sub">Falta stock: ${k.demandCount || 0} (${k.demandPieces || 0} pzas) · Sug: ${k.suggestionCount || 0}</div>
        </div>
      </div>

      <!-- SECCIÓN DE CORREO PRE-LLENADO LISTA PARA ENVIAR -->
      <div class="cm-hist-section cm-hist-exec-mail-box">
        <div class="cm-hist-mcard-row">
          <h3 class="cm-hist-section-title" style="margin:0;">✉️ Correo pre-llenado con el análisis y resultados</h3>
          <div class="cm-hist-exec-actions">
            <button type="button" class="cm-btn cm-btn-primary" data-hist-action="kevin-copy-heads-summary">📲 Resumen Cabezas de Tienda</button>
            <button type="button" class="cm-btn" data-hist-action="kevin-open-mailto">✉️ Abrir en Correo</button>
            <button type="button" class="cm-btn" data-hist-action="kevin-open-gmail">📧 Abrir en Gmail</button>
            <button type="button" class="cm-btn" data-hist-action="kevin-copy-report">📋 Copiar análisis</button>
            <button type="button" class="cm-btn" data-hist-action="kevin-download-csv">📥 CSV Resguardo</button>
          </div>
        </div>
        <div id="hist_kevinMailStatus" class="cm-hist-pdf-status cm-hidden"></div>
        <div class="cm-hist-exec-mail-fields">
          <div>
            <label class="cm-hist-kv-label" for="hist_kevinMailTo">Para:</label>
            <input id="hist_kevinMailTo" type="email" class="cm-input" value="${escapeHtml(draft.to || OWNER_EMAIL)}">
          </div>
          <div>
            <label class="cm-hist-kv-label" for="hist_kevinMailSubject">Asunto:</label>
            <input id="hist_kevinMailSubject" type="text" class="cm-input" value="${escapeHtml(draft.subject || '')}">
          </div>
        </div>
        <div>
          <label class="cm-hist-kv-label" for="hist_kevinMailBody">Contenido del análisis (listo para revisar o editar antes de enviar):</label>
          <textarea id="hist_kevinMailBody" rows="7" class="cm-textarea cm-hist-exec-textarea">${escapeHtml(draft.body || '')}</textarea>
        </div>
      </div>

      <!-- DIAGNÓSTICO PRINCIPAL: ¿POR QUÉ NO SE CIERRAN LAS VENTAS? -->
      <div class="cm-hist-section">
        <h3 class="cm-hist-section-title">🔍 Diagnóstico Principal: ¿Por qué no se están cerrando las ventas?</h3>
        <div class="cm-hist-exec-causes">
          ${causes.length ? causes.map((c, idx) => `
            <div class="cm-hist-exec-cause-card">
              <div class="cm-hist-mcard-row">
                <strong>${idx + 1}. ${escapeHtml(c.title)}</strong>
                <span class="cm-pill ${idx === 0 ? 'cm-pill-rose' : 'cm-pill-amber'}">${c.count} caso(s)${c.amountMxn > 0 ? ' · ' + escapeHtml(formatMoneyMXN(c.amountMxn)) : ''}</span>
              </div>
              <div class="cm-hist-exec-cause-detail">${escapeHtml(c.detail)}</div>
              <div class="cm-hist-exec-cause-rec"><strong>Acción:</strong> ${escapeHtml(c.recommendation)}</div>
            </div>
          `).join('') : '<div class="cm-empty">Sin fugas ni pérdidas registradas en este corte.</div>'}
        </div>
      </div>

      <!-- RESULTADO POR GERENTE Y SUCURSAL -->
      <div class="cm-hist-section">
        <h3 class="cm-hist-section-title">🏢 Resultado y Diagnóstico por Gerente / Sucursal</h3>
        <div class="cm-hist-table-wrap">
          <table class="cm-hist-table">
            <thead>
              <tr>
                <th>Sucursal / Gerente</th>
                <th>Cot.</th>
                <th style="text-align:right;">Monto</th>
                <th>Ganadas</th>
                <th>Perd/Canc</th>
                <th>Sin Cont.</th>
                <th>Falta Stock</th>
                <th>Suger.</th>
                <th>Por qué no cierra</th>
              </tr>
            </thead>
            <tbody>
              ${managers.map(m => `
                <tr>
                  <td><strong>${escapeHtml(m.branchLabel)}</strong><div class="cm-hist-exec-sub">${escapeHtml(m.managerName)}</div></td>
                  <td class="cm-tabular">${m.quotesCount}</td>
                  <td class="cm-tabular" style="text-align:right;"><strong>${escapeHtml(formatMoneyMXN(m.totalMxn))}</strong></td>
                  <td class="cm-tabular">${m.wonCount} (${m.winRatePct}%)</td>
                  <td class="cm-tabular">${m.lostCount + m.cancelledCount}</td>
                  <td class="cm-tabular">${m.uncontactedCount}</td>
                  <td class="cm-tabular">${m.demandCount} (${m.demandPieces} pz)</td>
                  <td class="cm-tabular">${m.suggestionCount}</td>
                  <td>${escapeHtml(m.diagnosis)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="cm-hist-mobile-list">
          ${managers.map(m => `
            <div class="cm-hist-mcard">
              <div class="cm-hist-mcard-row">
                <span class="cm-hist-mcard-title">${escapeHtml(m.branchLabel)} · ${escapeHtml(m.managerName)}</span>
                <strong class="cm-tabular">${escapeHtml(formatMoneyMXN(m.totalMxn))}</strong>
              </div>
              <div class="cm-hist-mcard-meta">
                <span>${m.quotesCount} cot.</span>
                <span>Gan: ${m.wonCount} (${m.winRatePct}%)</span>
                <span>Perd/Canc: ${m.lostCount + m.cancelledCount}</span>
                <span>Sin contacto: ${m.uncontactedCount}</span>
                <span>Stock: ${m.demandCount} (${m.demandPieces} pz)</span>
                <span>Sug: ${m.suggestionCount}</span>
              </div>
              <div class="cm-hist-exec-sub">${escapeHtml(m.diagnosis)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- RESULTADO POR ASESOR -->
      <div class="cm-hist-section">
        <h3 class="cm-hist-section-title">👤 Resultado y Diagnóstico por Asesor</h3>
        <div class="cm-hist-table-wrap">
          <table class="cm-hist-table">
            <thead>
              <tr>
                <th>Asesor</th>
                <th>Sucursal / Gerente</th>
                <th>Cot.</th>
                <th style="text-align:right;">Monto</th>
                <th>Ganadas</th>
                <th>Perd/Canc</th>
                <th>Sin Cont.</th>
                <th>Falta Stock</th>
                <th>Suger.</th>
                <th>Diagnóstico de no cierre</th>
              </tr>
            </thead>
            <tbody>
              ${advisors.map(a => `
                <tr>
                  <td><strong>${escapeHtml(a.advisorName)}</strong></td>
                  <td>${escapeHtml(a.branchLabel)}<div class="cm-hist-exec-sub">Gte: ${escapeHtml(a.managerName)}</div></td>
                  <td class="cm-tabular">${a.quotesCount}</td>
                  <td class="cm-tabular" style="text-align:right;"><strong>${escapeHtml(formatMoneyMXN(a.totalMxn))}</strong></td>
                  <td class="cm-tabular">${a.wonCount} (${a.winRatePct}%)</td>
                  <td class="cm-tabular">${a.lostCount + a.cancelledCount}</td>
                  <td class="cm-tabular">${a.uncontactedCount}</td>
                  <td class="cm-tabular">${a.demandCount} (${a.demandPieces} pz)</td>
                  <td class="cm-tabular">${a.suggestionCount}</td>
                  <td>${escapeHtml(a.diagnosis)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="cm-hist-mobile-list">
          ${advisors.map(a => `
            <div class="cm-hist-mcard">
              <div class="cm-hist-mcard-row">
                <span class="cm-hist-mcard-title">${escapeHtml(a.advisorName)}</span>
                <strong class="cm-tabular">${escapeHtml(formatMoneyMXN(a.totalMxn))}</strong>
              </div>
              <div class="cm-hist-mcard-meta">
                <span>${escapeHtml(a.branchLabel)} (Gte: ${escapeHtml(a.managerName)})</span>
                <span>${a.quotesCount} cot.</span>
                <span>Gan: ${a.wonCount} (${a.winRatePct}%)</span>
                <span>Sin cont: ${a.uncontactedCount}</span>
                <span>Stock: ${a.demandCount} (${a.demandPieces} pz)</span>
                <span>Sug: ${a.suggestionCount}</span>
              </div>
              <div class="cm-hist-exec-sub">${escapeHtml(a.diagnosis)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- TOP FALTA DE STOCK Y SUGERENCIAS DE PIEZAS -->
      ${(topSkus.length || topSugs.length) ? `
      <div class="cm-hist-overview-grid">
        <div class="cm-hist-section">
          <h3 class="cm-hist-section-title">🚨 Top Falta de Stock que frena ventas</h3>
          ${topSkus.length ? `<div class="cm-hist-exec-causes">${topSkus.map(s => `
            <div class="cm-hist-exec-cause-card">
              <div class="cm-hist-mcard-row">
                <strong class="cm-mono">${escapeHtml(s.sku)}</strong>
                <span class="cm-pill cm-pill-rose">${s.pieces} pza(s) · ${s.requests} reg.</span>
              </div>
              <div class="cm-hist-exec-sub">${escapeHtml(s.model)} · ${escapeHtml(s.source)}</div>
            </div>`).join('')}</div>` : '<div class="cm-empty">Sin reportes de falta de stock.</div>'}
        </div>
        <div class="cm-hist-section">
          <h3 class="cm-hist-section-title">💡 Sugerencias de Piezas Solicitadas</h3>
          ${topSugs.length ? `<div class="cm-hist-exec-causes">${topSugs.map(g => `
            <div class="cm-hist-exec-cause-card">
              <div class="cm-hist-mcard-row">
                <strong>${escapeHtml(g.label)}</strong>
                <span class="cm-pill cm-pill-bronze">${g.count} solicitud(es)</span>
              </div>
              ${g.sampleComment ? `<div class="cm-hist-exec-sub">“${escapeHtml(g.sampleComment)}”</div>` : ''}
            </div>`).join('')}</div>` : '<div class="cm-empty">Sin sugerencias registradas.</div>'}
        </div>
      </div>` : ''}
    `;

    modal.classList.remove('cm-hidden');
    if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_kevin_archive_modal');
  }

  async function runKevinArchiveAndSalesAnalysis() {
    if (!isExclusiveKevinSession() || kevinArchiveInFlight) return;
    kevinArchiveInFlight = true;
    const btn = $('hist_btnKevinArchiveAnalyze');
    const prevTxt = btn ? btn.textContent : '📦 Archivar y Analizar';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Archivando y analizando...';
    }
    showToast('Archivando cerradas/canceladas, respaldando hojas y generando análisis...');

    try {
      let token = tryRecoverSessionAuthToken();
      const fallbackKey = readStoredAccessKeyFallback(state.session.correo);
      if (!token && fallbackKey) {
        token = await renewSessionAuthToken(false);
      }

      const buildReqPayload = (tok, includeKey) => {
        const p = {
          authToken: tok || '',
          advisorEmail: state.session.correo,
          sheetTab: state.session.sheetTab || 'CUENTAS ADMINISTRATIVAS'
        };
        if (includeKey && fallbackKey) p.accessKey = fallbackKey;
        return p;
      };

      let res = await callWebAppPost('hist_archive_and_analyze_kevin', buildReqPayload(token, !token), 45000);
      if (res && !res.ok && res.authRequired) {
        const renewed = await renewSessionAuthToken(true);
        if (renewed || fallbackKey) {
          res = await callWebAppPost('hist_archive_and_analyze_kevin', buildReqPayload(renewed || token, true), 45000);
        }
      }

      if (!res || !res.ok) {
        if (res && res.forbidden) {
          showToast(cleanStr(res.error) || 'Acceso exclusivo para kevin.reyna@grupoanipa.com');
          return;
        }
        // Respaldo inmediato en cliente si el WebApp aún no tiene redesplegada la nueva acción o no hay red
        const [demRows, sugRows] = await Promise.all([
          fetchSheetRows('DEMANDA_SIN_STOCK', 'A:M', SHEET_ID).catch(() => null),
          fetchSheetRows('SUGERENCIAS_DE_COMPRA', 'A:I', SHEET_ID).catch(() => null)
        ]);
        res = buildFallbackClientSideKevinAnalysis(demRows, sugRows);
      }

      activeKevinAnalysisReport = res;
      renderKevinArchiveModalContent(res);
      openPrefilledKevinMailDraft(true);
      if (!res.localFallbackUsed) {
        syncAllProjectHistory(true);
      }
    } finally {
      kevinArchiveInFlight = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt;
      }
    }
  }

  // ============================================================================
  // NAVEGACIÓN DE PESTAÑAS Y EXPORTACIÓN CSV (SIN URLS DRIVE EN FOTOS)
  // ============================================================================
  function switchHistoryTab(tabName, opts) {
    const options = opts || {};
    if (!state.allowedTabs.includes(tabName)) {
      tabName = state.allowedTabs[0] || 'quotes';
    }
    const prevTab = state.activeTab;
    if (!options.fromBack && !options.silent && prevTab && prevTab !== tabName && state.allowedTabs.includes(prevTab)) {
      if (tabHistory[tabHistory.length - 1] !== prevTab) {
        tabHistory.push(prevTab);
        if (tabHistory.length > 10) tabHistory.shift();
      }
    }
    state.activeTab = tabName;
    const allTabs = ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos', 'users', 'presence'];
    allTabs.forEach(t => {
      const btn = $('hist_tabBtn_' + t);
      const panel = $('hist_tabPanel_' + t);
      if (btn) btn.classList.toggle('is-active', t === tabName);
      if (panel) panel.classList.toggle('cm-hidden', t !== tabName);
    });
    if (tabName === 'users' && isExclusiveKevinSession()) {
      loadAdminUsersFromServer(false);
    }
    if (tabName === 'catalogs') {
      loadCatalogsFromServer(false);
      try {
        const seenW = JSON.parse(localStorage.getItem('creata_cat_replies_seen_v1') || '{}') || {};
        state.catalogRows.forEach(function (c) { if (/RESPOND/i.test(c.estatus || '')) seenW[c.id] = c.fechaRespuesta || '1'; });
        localStorage.setItem('creata_cat_replies_seen_v1', JSON.stringify(seenW));
      } catch (e) {}
    }
    if (state.dirtyTabs && state.dirtyTabs[tabName] && typeof renderTabByName === 'function') {
      renderTabByName(tabName);
    }
    if (!options.fromBack && !options.silent && !_histRestoringCheckpoint && prevTab !== tabName) {
      notifyHistBackStatePush('hist_tab');
    }
    saveHistCheckpointNow();
  }

  function exportActiveHistoryCsv() {
    let filename = 'CREATA_Historial.csv';
    let headers = [];
    let rows = [];

    if (state.activeTab === 'quotes') {
      filename = 'CREATA_Historial_Cotizaciones.csv';
      headers = ['FOLIO', 'ID', 'FECHA', 'TIENDA', 'ASESOR', 'CLIENTE', 'TELEFONO', 'PARTIDAS', 'SKUS', 'SUBTOTAL', 'IVA', 'TOTAL', 'ESTADO'];
      rows = getFilteredQuotes().map(q => [
        q.folioErp, q.idErp, q.fechaHora, q.tiendaErp, q.nombreAsesor,
        q.cliente, q.telefono, q.partidasCant, q.resumenSkus,
        q.subtotalNum.toFixed(2), q.ivaNum.toFixed(2), q.totalNum.toFixed(2), q.segStatus
      ]);
    } else if (state.activeTab === 'seguimiento') {
      filename = 'CREATA_Historial_Seguimiento.csv';
      headers = ['FECHA', 'TIPO', 'ESTADO', 'FOLIO', 'SUCURSAL', 'ASESOR', 'CLIENTE', 'ACCION', 'DETALLE'];
      rows = getFilteredSeguimiento().map(e => [
        e.fecha, e.kind, e.status, e.folio, e.sucursal, e.asesor, e.cliente, e.accion, e.detalle
      ]);
    } else if (state.activeTab === 'cuestionario') {
      filename = 'CREATA_Cuestionario_Inicial.csv';
      headers = ['FECHA', 'ID', 'OPCION_CLAVE', 'COMO_SE_ENTERO', 'TIENDA', 'ASESOR', 'CORREO', 'PUESTO', 'DISPOSITIVO'];
      rows = getFilteredCuestionario().map(q => [
        q.fecha, q.id, q.opcionClave, q.comoSeEntero, q.tienda, q.asesor, q.correoAsesor, q.puesto, q.dispositivo
      ]);
    } else if (state.activeTab === 'catalogs') {
      filename = 'CREATA_Historial_Catalogos.csv';
      headers = ['FECHA', 'ID', 'TIPO', 'NOMBRE', 'CLIENTE', 'ASESOR', 'SUCURSAL', 'PRODUCTOS', 'ESTATUS', 'FECHA_RESPUESTA', 'RESPUESTA'];
      rows = getFilteredCatalogs().map(c => [
        c.fecha, c.id, c.tipo, c.nombre, c.cliente, c.asesor, c.sucursal || '', String(c.productos || 0), c.estatus, c.fechaRespuesta || '', c.respuesta || ''
      ]);
    } else if (state.activeTab === 'stocksug') {
      filename = 'CREATA_SinStock_y_Sugerencias.csv';
      headers = ['FECHA', 'TIPO', 'ESTATUS', 'SUCURSAL', 'ASESOR', 'SKU', 'PRODUCTO_O_TIPO', 'PIEZAS_O_AMBIENTE', 'COMENTARIO'];
      rows = getFilteredStockSugItems().map(r => [
        r.fecha,
        r.kind === 'DEMANDA' ? 'SIN STOCK' : 'SUGERENCIA',
        r.estatus,
        r.sucursal,
        r.asesor,
        r.sku || '',
        r.kind === 'DEMANDA' ? (r.modelo || '') : (r.tipoProducto || ''),
        r.kind === 'DEMANDA' ? String(r.piezas || 1) : (r.ambiente || ''),
        r.comentarios || ''
      ]);
    } else if (state.activeTab === 'users' && isExclusiveKevinSession()) {
      filename = 'CREATA_Cuentas_Administrativas.csv';
      headers = ['AREA', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE_TEMP', 'CONTRASENA', 'ASESOR_ERP', 'DESCUENTO', 'WEB', 'APP_WEB', 'APP_MOVIL', 'PROGRAMA_PC', 'ULTIMA_PLATAFORMA', 'ULTIMA_CONEXION', 'VERSION_APP'];
      rows = (state.adminUsers || []).map(u => [
        u.area, u.nombre, u.puesto, u.correo, u.claveTemp, u.claveDefinitiva, u.asesorErp, u.descuento,
        (u.perms && u.perms.plataformaWeb === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaAppWeb === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaAppMovil === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaPrograma === false) ? 'NO' : 'SI',
        u.lastPlatform || '', u.lastConnection || '', u.appVersion || ''
      ]);
    } else if (state.activeTab === 'bodegas') {
      filename = 'CREATA_Cambios_Bodegas.csv';
      headers = ['FECHA_HORA', 'SKU', 'NOMBRE', 'PROVEEDOR', 'TIPO_CAMBIO', 'BODEGA_UBICACION', 'ANTES', 'DESPUES', 'DELTA', 'TOTAL_ANTES_DESPUES'];
      rows = getFilteredBodegaChanges().map(r => [
        r.fechaHora, r.sku, r.nombre, r.proveedor, r.tipoCambio, r.bodegaUbicacion, r.antes, r.despues, r.delta, r.totalAntesDespues
      ]);
    } else if (state.activeTab === 'photos') {
      filename = 'CREATA_Historial_Fotos.csv';
      headers = ['SKU', 'PRODUCTO', 'AUTOR', 'AREA', 'FECHA'];
      rows = getFilteredPhotos().map(p => [
        p.sku, p.nombreProducto, p.quienSubio, p.puestoSucursal, p.fechaHora
      ]);
    } else if (state.activeTab === 'presence') {
      filename = 'CREATA_Equipo_Estado.csv';
      headers = ['NOMBRE', 'SUCURSAL', 'ROL', 'ESTADO', 'ULTIMA_ACTIVIDAD'];
      rows = getFilteredPresenceUsers().map(u => [
        u.nombre, u.sucursal, u.rol, u.online ? 'Conectado' : 'Desconectado', formatPresenceLastSeen(u.lastSeenMs, u.online)
      ]);
    } else {
      filename = 'CREATA_Bitacora.csv';
      headers = ['FECHA', 'CLASIFICACION', 'CATEGORIA', 'MODULO', 'EVENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE'];
      rows = getFilteredHistorial().map(r => [
        r.fecha, r.clasificacion, r.category || 'SISTEMA', r.modulo, r.evento, r.estado, r.usuario, r.sucursal, r.referencia, r.detalle
      ]);
    }

    const esc = (v) => {
      let s = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? ('"' + s.replace(/"/g, '""') + '"') : s;
    };

    const csvContent = '\uFEFF' + [headers].concat(rows).map(r => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('CSV descargado');
  }

  function showToast(msg) {
    const t = $('hist_toast');
    const m = $('hist_toastMsg');
    if (!t || !m) return;
    m.textContent = msg;
    t.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      const el = $('hist_toast');
      if (el) el.classList.add('is-hidden');
    }, 2600);
  }

  // ============================================================================
  // CHECKPOINT "DÓNDE ME QUEDÉ" (creata_hist_checkpoint_v1, #4)
  // ============================================================================
  function saveHistCheckpointNow() {
    if (!mounted || !_histCheckpointRestoredOnce || _histRestoringCheckpoint) return;
    try {
      const quoteOpen = Boolean(activeInspectedQuote && !$('hist_quoteInspectModal')?.classList.contains('cm-hidden'));
      const photoOpen = Boolean(activeInspectedPhoto && !$('hist_photoPreviewModal')?.classList.contains('cm-hidden'));
      const cp = {
        savedAt: Date.now(),
        userEmail: state.session ? state.session.correo : '',
        activeTab: state.activeTab,
        searchQuery: state.searchQuery,
        historialClassFilter: state.historialClassFilter,
        historialCategoryFilter: state.historialCategoryFilter,
        historialBranchFilter: state.historialBranchFilter,
        bodegaWarehouseFilter: state.bodegaWarehouseFilter,
        bodegaTypeFilter: state.bodegaTypeFilter,
        quotesStoreFilter: state.quotesStoreFilter,
        quotesStatusFilter: state.quotesStatusFilter,
        segKindFilter: state.segKindFilter,
        segStatusFilter: state.segStatusFilter,
        catalogTypeFilter: state.catalogTypeFilter,
        cuestionarioStoreFilter: state.cuestionarioStoreFilter,
        cuestionarioOptionFilter: state.cuestionarioOptionFilter,
        presenceFilter: state.presenceFilter,
        scrollY: Math.round(global.scrollY || 0),
        containerScrollTop: rootEl ? Math.round(rootEl.scrollTop || 0) : 0,
        openModal: quoteOpen
          ? { type: 'quote', folio: activeInspectedQuote.folioErp }
          : (photoOpen ? { type: 'photo', sku: activeInspectedPhoto.sku, ts: activeInspectedPhoto.ts } : null)
      };
      writeJsonStorage(HIST_CHECKPOINT_KEY, cp);
    } catch (e) {}
  }

  function restoreHistCheckpointOnce() {
    _histCheckpointRestoredOnce = true;
    _histRestoringCheckpoint = true;
    try {
      const cp = readJsonStorage(HIST_CHECKPOINT_KEY, null);
      if (!cp || typeof cp !== 'object' || (cp.userEmail && state.session && cp.userEmail !== state.session.correo)) {
        switchHistoryTab(state.activeTab);
        renderAll();
        _histRestoringCheckpoint = false;
        return;
      }

      if (cp.activeTab && state.allowedTabs.includes(cp.activeTab)) {
        state.activeTab = cp.activeTab;
      }
      if (typeof cp.searchQuery === 'string') {
        state.searchQuery = cp.searchQuery;
        const sInp = $('hist_globalSearch');
        const cBtn = $('hist_btnClearSearch');
        if (sInp) sInp.value = cp.searchQuery;
        if (cBtn) cBtn.classList.toggle('cm-hidden', !cp.searchQuery);
      }
      if (cp.presenceFilter && ['ALL', 'ONLINE', 'OFFLINE', 'GUESTS'].includes(cp.presenceFilter)) {
        state.presenceFilter = cp.presenceFilter;
      }
      if (cp.quotesStoreFilter) {
        const el = $('hist_quotesStoreSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.quotesStoreFilter)) {
          el.value = cp.quotesStoreFilter;
          state.quotesStoreFilter = cp.quotesStoreFilter;
        }
      }
      if (cp.quotesStatusFilter) {
        const el = $('hist_quotesStatusSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.quotesStatusFilter)) {
          el.value = cp.quotesStatusFilter;
          state.quotesStatusFilter = cp.quotesStatusFilter;
        }
      }
      if (cp.segKindFilter) {
        state.segKindFilter = cp.segKindFilter;
        rootEl?.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === state.segKindFilter);
        });
      }
      if (cp.segStatusFilter) {
        const el = $('hist_segStatusSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.segStatusFilter)) {
          el.value = cp.segStatusFilter;
          state.segStatusFilter = cp.segStatusFilter;
        }
      }
      if (cp.catalogTypeFilter && ['ALL', 'PDF', 'URL', 'REPLIED'].includes(cp.catalogTypeFilter)) {
        state.catalogTypeFilter = cp.catalogTypeFilter;
        rootEl?.querySelectorAll('[data-hist-catalog-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-catalog-type') === state.catalogTypeFilter);
        });
      }
      if (cp.cuestionarioStoreFilter) {
        const el = $('hist_cuestionarioStoreSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.cuestionarioStoreFilter)) {
          el.value = cp.cuestionarioStoreFilter;
          state.cuestionarioStoreFilter = cp.cuestionarioStoreFilter;
        }
      }
      if (cp.cuestionarioOptionFilter) {
        const el = $('hist_cuestionarioOptionSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.cuestionarioOptionFilter)) {
          el.value = cp.cuestionarioOptionFilter;
          state.cuestionarioOptionFilter = cp.cuestionarioOptionFilter;
        }
      }
      if (cp.historialClassFilter) {
        state.historialClassFilter = cp.historialClassFilter;
        rootEl?.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === state.historialClassFilter);
        });
      }
      if (cp.historialCategoryFilter) {
        const el = $('hist_historialCategorySelect');
        if (el && Array.from(el.options).some(o => o.value === cp.historialCategoryFilter)) {
          el.value = cp.historialCategoryFilter;
          state.historialCategoryFilter = cp.historialCategoryFilter;
        }
      }
      if (cp.historialBranchFilter) {
        const el = $('hist_historialBranchSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.historialBranchFilter)) {
          el.value = cp.historialBranchFilter;
          state.historialBranchFilter = cp.historialBranchFilter;
        }
      }
      if (cp.bodegaTypeFilter && ['ALL', 'ENTRADA', 'SALIDA', 'TRASPASO', 'AGOTADO', 'NUEVO_STOCK'].includes(cp.bodegaTypeFilter)) {
        state.bodegaTypeFilter = cp.bodegaTypeFilter;
        rootEl?.querySelectorAll('[data-hist-bodega-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-bodega-type') === state.bodegaTypeFilter);
        });
      }
      if (cp.bodegaWarehouseFilter) {
        const el = $('hist_bodegasWarehouseSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.bodegaWarehouseFilter)) {
          el.value = cp.bodegaWarehouseFilter;
          state.bodegaWarehouseFilter = cp.bodegaWarehouseFilter;
        }
      }

      switchHistoryTab(state.activeTab);
      renderAll();

      if (cp.openModal && cp.openModal.type === 'quote' && cp.openModal.folio) {
        const match = state.quoteRows.find(q => q.folioErp === cp.openModal.folio);
        if (match) openQuoteDetailModal(match);
      } else if (cp.openModal && cp.openModal.type === 'photo' && cp.openModal.sku) {
        const matchP = (cp.openModal.ts !== undefined && cp.openModal.ts !== null
          ? state.photoRows.find(p => p.sku === cp.openModal.sku && p.ts === cp.openModal.ts)
          : null) || state.photoRows.find(p => p.sku === cp.openModal.sku);
        if (matchP) openPhotoLightbox(matchP);
      }

      const restoreScroll = () => {
        try {
          if (rootEl && typeof cp.containerScrollTop === 'number' && cp.containerScrollTop > 0) {
            rootEl.scrollTop = cp.containerScrollTop;
          }
          if (typeof cp.scrollY === 'number' && cp.scrollY > 0) {
            global.scrollTo(0, cp.scrollY);
          }
        } catch (e) {
        } finally {
          _histRestoringCheckpoint = false;
        }
      };

      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(restoreScroll));
      } else {
        restoreScroll();
      }
    } catch (e) {
      _histRestoringCheckpoint = false;
      switchHistoryTab(state.activeTab);
      renderAll();
    }
  }

  // ============================================================================
  // EVENTOS DELEGADOS (LIMPIADOS EN unmount())
  // ============================================================================
  function bindDelegatedListeners() {
    if (!rootEl) return;

    const onClick = (ev) => {
      const target = ev.target;
      if (!target) return;

      if (target.dataset && target.dataset.histBackdrop) {
        closeModal(target.dataset.histBackdrop);
        return;
      }

      const tabBtn = target.closest ? target.closest('[data-hist-tab]') : null;
      if (tabBtn) {
        switchHistoryTab(tabBtn.getAttribute('data-hist-tab'));
        return;
      }

      const segKindBtn = target.closest ? target.closest('[data-hist-seg-kind]') : null;
      if (segKindBtn) {
        state.segKindFilter = segKindBtn.getAttribute('data-hist-seg-kind') || 'ALL';
        rootEl.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === state.segKindFilter);
        });
        if (state.segKindFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderSeguimientoTab();
        saveHistCheckpointNow();
        return;
      }

      const presenceFilterBtn = target.closest ? target.closest('[data-hist-presence-filter]') : null;
      if (presenceFilterBtn) {
        const nextF = presenceFilterBtn.getAttribute('data-hist-presence-filter') || 'ALL';
        state.presenceFilter = ['ALL', 'ONLINE', 'OFFLINE', 'GUESTS'].includes(nextF) ? nextF : 'ALL';
        if (state.presenceFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderPresencePanel();
        saveHistCheckpointNow();
        return;
      }

      const classBtn = target.closest ? target.closest('[data-hist-class]') : null;
      if (classBtn) {
        state.historialClassFilter = classBtn.getAttribute('data-hist-class') || 'ALL';
        rootEl.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === state.historialClassFilter);
        });
        if (state.historialClassFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
        return;
      }

      const bodTypeBtn = target.closest ? target.closest('[data-hist-bodega-type]') : null;
      if (bodTypeBtn) {
        state.bodegaTypeFilter = bodTypeBtn.getAttribute('data-hist-bodega-type') || 'ALL';
        rootEl.querySelectorAll('[data-hist-bodega-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-bodega-type') === state.bodegaTypeFilter);
        });
        state.renderLimits.bodegas = HIST_PAGE_SIZE_DEFAULT;
        if (state.bodegaTypeFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderBodegasTab();
        saveHistCheckpointNow();
        return;
      }

      const stockSugKindBtn = target.closest ? target.closest('[data-hist-stocksug-kind]') : null;
      if (stockSugKindBtn) {
        state.stockSugFilter = stockSugKindBtn.getAttribute('data-hist-stocksug-kind') || 'ALL';
        rootEl.querySelectorAll('[data-hist-stocksug-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-stocksug-kind') === state.stockSugFilter);
        });
        if (state.stockSugFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderStockSugTab();
        saveHistCheckpointNow();
        return;
      }

      const catTypeBtn = target.closest ? target.closest('[data-hist-catalog-type]') : null;
      if (catTypeBtn) {
        const nextType = catTypeBtn.getAttribute('data-hist-catalog-type') || 'ALL';
        state.catalogTypeFilter = ['ALL', 'PDF', 'URL', 'REPLIED'].includes(nextType) ? nextType : 'ALL';
        state.selectedCatalogGroupKey = '';
        if (state.catalogTypeFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCatalogsTab();
        saveHistCheckpointNow();
        return;
      }

      const loadMoreBtn = target.closest ? target.closest('[data-hist-load-more]') : null;
      if (loadMoreBtn) {
        const tabKey = loadMoreBtn.getAttribute('data-hist-load-more');
        if (tabKey && state.renderLimits) {
          const step = tabKey === 'photos' ? HIST_PAGE_SIZE_PHOTOS : HIST_PAGE_SIZE_DEFAULT;
          state.renderLimits[tabKey] = (Number(state.renderLimits[tabKey]) || step) + step;
          if (typeof renderTabByName === 'function') renderTabByName(tabKey);
        }
        return;
      }

      const quoteTrigger = target.closest ? target.closest('[data-hist-open-quote]') : null;
      if (quoteTrigger) {
        const idx = parseInt(quoteTrigger.getAttribute('data-hist-open-quote'), 10);
        const list = getFilteredQuotes();
        if (!isNaN(idx) && list[idx]) openQuoteDetailModal(list[idx]);
        return;
      }

      const photoTrigger = target.closest ? target.closest('[data-hist-open-photo]') : null;
      if (photoTrigger) {
        const idx = parseInt(photoTrigger.getAttribute('data-hist-open-photo'), 10);
        const list = getFilteredPhotos();
        if (!isNaN(idx) && list[idx]) openPhotoLightbox(list[idx]);
        return;
      }

      const bodegaPhotoTrigger = target.closest ? target.closest('[data-hist-open-bodega-photo]') : null;
      if (bodegaPhotoTrigger) {
        const idx = parseInt(bodegaPhotoTrigger.getAttribute('data-hist-open-bodega-photo'), 10);
        const list = getFilteredBodegaChanges();
        const item = (!isNaN(idx) && list[idx]) ? list[idx] : null;
        if (item) {
          const previewUrl = resolveProductPhotoBySku(item.sku, item.fotoUrl);
          if (previewUrl) {
            openPhotoLightbox({
              sku: item.sku,
              nombreProducto: item.nombre || item.sku,
              previewUrl,
              quienSubio: item.proveedor || 'Inventario ERP',
              puestoSucursal: item.bodegaUbicacion || 'Bodega',
              fechaHora: item.fechaHora || '—',
              ts: item.ts || 0
            });
          }
        }
        return;
      }

      const actBtn = target.closest ? target.closest('[data-hist-action]') : null;
      if (!actBtn) return;
      const action = actBtn.getAttribute('data-hist-action');
      if (action === 'close-module') {
        if (mountOpts && typeof mountOpts.onClose === 'function') mountOpts.onClose();
        else if (mountOpts && typeof mountOpts.onGoHome === 'function') mountOpts.onGoHome();
        else if (typeof global.closeInAppModules === 'function') global.closeInAppModules();
        else if (typeof global.goHomeFromLogo === 'function') global.goHomeFromLogo();
        else global.location.href = './inventario.html';
      } else if (action === 'refresh') {
        state.fastSnapRev = '';
        syncAllProjectHistory(false);
        if (state.activeTab === 'catalogs') loadCatalogsFromServer(true);
      } else if (action === 'catalog-open-group') {
        state.selectedCatalogGroupKey = actBtn.getAttribute('data-group-key') || '';
        renderCatalogsTab();
      } else if (action === 'catalog-back-groups') {
        state.selectedCatalogGroupKey = '';
        renderCatalogsTab();
      } else if (action === 'catalog-view-pdf' || action === 'catalog-download-pdf') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) openCatalogPdfFromHistory(it, action === 'catalog-download-pdf' ? 'download' : 'view');
      } else if (action === 'catalog-pdf-open-tab') {
        if (activeCatalogPdfState && activeCatalogPdfState.blobUrl && typeof global.open === 'function') {
          const w = global.open(activeCatalogPdfState.blobUrl, '_blank');
          if (w) { try { w.opener = null; } catch (eOp) {} }
        }
      } else if (action === 'catalog-pdf-download-modal') {
        if (activeCatalogPdfState && activeCatalogPdfState.entry) {
          openCatalogPdfFromHistory(activeCatalogPdfState.entry, 'download');
        }
      } else if (action === 'catalog-open-link') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) {
          const openWithMod = function (creatorMod) {
            if (creatorMod && typeof creatorMod.openCatalogViewer === 'function') {
              creatorMod.openCatalogViewer({
                kind: 'link',
                catalogId: it.id || '',
                url: it.url || '',
                title: it.nombre || it.id || 'Catálogo',
                payloadObj: it.payload || null
              });
            } else if (it.url && typeof global.open === 'function') {
              global.open(it.url, '_blank', 'noopener');
            }
          };
          if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.openCatalogViewer === 'function') {
            openWithMod(global.CreataCrearCatalogoModule);
          } else if (typeof global.ensureCreataLazyModule === 'function') {
            global.ensureCreataLazyModule('crear_catalogo', 'CreataCrearCatalogoModule', 0).then(openWithMod).catch(function () { openWithMod(null); });
          } else {
            openWithMod(null);
          }
        }
      } else if (action === 'catalog-copy') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && it.url) { copyTextSilent(it.url); }
      } else if (action === 'catalog-create-quote') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && typeof mountOpts.createQuoteFromCatalogReply === 'function') {
          const rawRep = String(it.respuesta || '');
          const likedItems = [];
          const lineRe = /[•*-]\s*(\d+)\s*x\s*([^\n(]+?)\s*\(\s*SKU:\s*([A-Za-z0-9._-]+)\s*\)/gi;
          let lm;
          while ((lm = lineRe.exec(rawRep)) !== null) {
            likedItems.push({ sku: String(lm[3]).trim().toUpperCase(), qty: Math.max(1, parseInt(lm[1], 10) || 1), name: String(lm[2] || '').trim() });
          }
          const msgM = rawRep.match(/Mensaje:\s*([^\n]+)/i);
          const res = mountOpts.createQuoteFromCatalogReply({
            items: likedItems,
            clientName: it.cliente || '',
            catalogId: it.id,
            discountPct: Number(it.discountPct) || 0,
            notes: msgM ? msgM[1].trim() : ''
          });
          if (res && !res.ok && typeof showToast === 'function') showToast(res.error || 'No se pudo crear la cotización');
        }
      } else if (action === 'catalog-reply') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) {
          if (typeof mountOpts.openCatalogForEditOrReply === 'function') {
            mountOpts.openCatalogForEditOrReply({
              mode: 'open_reply_modal',
              entry: it,
              clientName: it.cliente || '',
              docName: it.nombre || ''
            });
          }
        }
      } else if (action === 'catalog-edit-url') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && typeof mountOpts.openCatalogForEditOrReply === 'function') {
          mountOpts.openCatalogForEditOrReply({
            mode: 'edit',
            catalogId: it.id,
            entry: it,
            clientName: it.cliente || '',
            docName: it.nombre || ''
          });
        }
      } else if (action === 'live-alerts') {
        if (typeof global.toggleLiveAlertsPermission === 'function') {
          global.toggleLiveAlertsPermission();
        }
      } else if (action === 'export-csv') {
        exportActiveHistoryCsv();
      } else if (action === 'clear-search') {
        const inp = $('hist_globalSearch');
        if (inp) inp.value = '';
        state.searchQuery = '';
        _histPrevSearchNonEmpty = false;
        $('hist_btnClearSearch')?.classList.add('cm-hidden');
        resetRenderLimits();
        markAllTabsDirty();
        renderAll();
        saveHistCheckpointNow();
      } else if (action === 'close-modal') {
        closeModal(actBtn.getAttribute('data-modal'));
      } else if (action === 'download-pdf') {
        downloadHistoryQuoteOriginalPdf();
      } else if (action === 'kevin-archive-analyze') {
        runKevinArchiveAndSalesAnalysis();
      } else if (action === 'kevin-open-mailto') {
        openPrefilledKevinMailDraft(false);
      } else if (action === 'kevin-open-gmail') {
        openGmailWebComposeKevin();
      } else if (action === 'kevin-copy-heads-summary') {
        copyKevinStoreHeadsSummary();
      } else if (action === 'kevin-copy-report') {
        copyKevinAnalysisReport();
      } else if (action === 'kevin-download-csv') {
        downloadKevinAnalysisCsv();
      } else if (action === 'toggle-stocksug-status') {
        updateStockSugStatus(
          actBtn.getAttribute('data-kind'),
          actBtn.getAttribute('data-record-id'),
          actBtn.getAttribute('data-next-status')
        );
      } else if (action === 'reload-admin-users') {
        loadAdminUsersFromServer(true);
      } else if (action === 'reauth-admin-users') {
        reauthAdminUsersInline();
      } else if (action === 'new-admin-user') {
        openUserEditModal(-1);
      } else if (action === 'edit-admin-user') {
        openUserEditModal(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'save-admin-user') {
        saveAdminUserFromModal();
      } else if (action === 'delete-admin-user') {
        deleteAdminUserByIdx(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'save-user-temp-pw') {
        saveInlineTempPassword(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'toggle-user-pw-vis') {
        const em = cleanStr(actBtn.getAttribute('data-user-email'));
        if (em) {
          state.showUserPasswords = state.showUserPasswords || {};
          state.showUserPasswords[em] = !state.showUserPasswords[em];
          renderAdminUsersTab();
        }
      } else if (action === 'copy-user-pw') {
        const idx = parseInt(actBtn.getAttribute('data-user-idx'), 10);
        const u = (!isNaN(idx) && state.adminUsers && state.adminUsers[idx]) ? state.adminUsers[idx] : null;
        if (u && u.claveDefinitiva) {
          copyTextSilent(u.claveDefinitiva);
          showToast('📋 Contraseña copiada');
        }
      } else if (action === 'open-push247') {
        openPush247Modal();
      } else if (action === 'save-push247') {
        savePush247Config();
      } else if (action === 'test-push247') {
        testPush247Config();
      }
    };

    const onChange = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const kind = el.getAttribute('data-hist-change');
      if (kind === 'quotes-store') {
        state.quotesStoreFilter = el.value || 'ALL';
        state.renderLimits.quotes = HIST_PAGE_SIZE_DEFAULT;
        if (state.quotesStoreFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderQuotesTab();
        saveHistCheckpointNow();
      } else if (kind === 'quotes-status') {
        state.quotesStatusFilter = el.value || 'ALL';
        state.renderLimits.quotes = HIST_PAGE_SIZE_DEFAULT;
        if (state.quotesStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderQuotesTab();
        saveHistCheckpointNow();
      } else if (kind === 'seg-status') {
        state.segStatusFilter = el.value || 'ALL';
        state.renderLimits.seguimiento = HIST_PAGE_SIZE_DEFAULT;
        if (state.segStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderSeguimientoTab();
        saveHistCheckpointNow();
      } else if (kind === 'cuestionario-store') {
        state.cuestionarioStoreFilter = el.value || 'ALL';
        state.renderLimits.cuestionario = HIST_PAGE_SIZE_DEFAULT;
        if (state.cuestionarioStoreFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCuestionarioTab();
        saveHistCheckpointNow();
      } else if (kind === 'cuestionario-option') {
        state.cuestionarioOptionFilter = el.value || 'ALL';
        state.renderLimits.cuestionario = HIST_PAGE_SIZE_DEFAULT;
        if (state.cuestionarioOptionFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCuestionarioTab();
        saveHistCheckpointNow();
      } else if (kind === 'hist-category') {
        state.historialCategoryFilter = el.value || 'ALL';
        state.renderLimits.historial = HIST_PAGE_SIZE_DEFAULT;
        if (state.historialCategoryFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
      } else if (kind === 'hist-branch') {
        state.historialBranchFilter = el.value || 'ALL';
        state.renderLimits.historial = HIST_PAGE_SIZE_DEFAULT;
        if (state.historialBranchFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
      } else if (kind === 'bodegas-warehouse') {
        state.bodegaWarehouseFilter = el.value || 'ALL';
        state.renderLimits.bodegas = HIST_PAGE_SIZE_DEFAULT;
        if (state.bodegaWarehouseFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderBodegasTab();
        saveHistCheckpointNow();
      } else if (kind === 'stocksug-status') {
        state.stockSugStatusFilter = el.value || 'ALL';
        if (state.stockSugStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderStockSugTab();
        saveHistCheckpointNow();
      }
    };

    const onInput = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-hist-input') === 'search') {
        const val = el.value || '';
        const nowNonEmpty = Boolean(cleanStr(val));
        if (!_histPrevSearchNonEmpty && nowNonEmpty) {
          notifyHistBackStatePush('hist_search');
        }
        _histPrevSearchNonEmpty = nowNonEmpty;
        $('hist_btnClearSearch')?.classList.toggle('cm-hidden', !val);
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          state.searchQuery = val;
          resetRenderLimits();
          markAllTabsDirty();
          renderAll();
          saveHistCheckpointNow();
        }, 90);
      }
    };

    const onRootKeyDown = (ev) => {
      if (!ev || ev.key !== 'Enter') return;
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const tmpIdxAttr = el.getAttribute('data-hist-temp-pw-idx');
      if (tmpIdxAttr !== null && tmpIdxAttr !== '') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        saveInlineTempPassword(parseInt(tmpIdxAttr, 10));
      }
    };

    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => saveHistCheckpointNow(), 200);
    };

    let lastIsMobileVp = isHistViewportMobileOnly();
    const onResize = () => {
      if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = setTimeout(() => {
        if (!mounted) return;
        const nowMob = isHistViewportMobileOnly();
        if (nowMob !== lastIsMobileVp) {
          lastIsMobileVp = nowMob;
          markAllTabsDirty();
          if (typeof renderTabByName === 'function') renderTabByName(state.activeTab);
        }
      }, 140);
    };

    const onPageHide = () => saveHistCheckpointNow();
    const onBeforeUnload = () => saveHistCheckpointNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveHistCheckpointNow();
      else if (document.visibilityState === 'visible') {
        sendHistPresenceHeartbeat(false);
        if (!state.syncInFlight) syncAllProjectHistory(true);
      }
    };
    const onWindowFocus = () => {
      sendHistPresenceHeartbeat(false);
    };
    const onKeyDown = (ev) => {
      if (!mounted || ev.key !== 'Escape' || ev.__creataEscapeHandled) return;
      if ((mountOpts && mountOpts.backNavManaged) || Boolean(global.__CREATA_INV_BACK_NAV__)) return;
      if (!$('hist_push247Modal')?.classList.contains('cm-hidden')) closeModal('push247');
      else if (!$('hist_userEditModal')?.classList.contains('cm-hidden')) closeModal('user-edit');
      else if (!$('hist_kevinArchiveModal')?.classList.contains('cm-hidden')) closeModal('kevin-archive');
      else if (!$('hist_catalogPdfModal')?.classList.contains('cm-hidden')) closeModal('catalog-pdf');
      else if (!$('hist_photoPreviewModal')?.classList.contains('cm-hidden')) closeModal('photo');
      else if (!$('hist_quoteInspectModal')?.classList.contains('cm-hidden')) closeModal('quote');
    };

    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('keydown', onRootKeyDown);
    rootEl.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('resize', onResize, { passive: true });
    global.addEventListener('pagehide', onPageHide);
    global.addEventListener('beforeunload', onBeforeUnload);
    global.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('keydown', onKeyDown);

    boundHandlers = {
      onClick, onChange, onInput, onRootKeyDown, onScroll, onResize, onPageHide, onBeforeUnload, onWindowFocus, onVisibilityChange, onKeyDown
    };
  }

  function removeDelegatedListeners() {
    if (!boundHandlers) return;
    if (rootEl) {
      rootEl.removeEventListener('click', boundHandlers.onClick);
      rootEl.removeEventListener('change', boundHandlers.onChange);
      rootEl.removeEventListener('input', boundHandlers.onInput);
      rootEl.removeEventListener('keydown', boundHandlers.onRootKeyDown);
      rootEl.removeEventListener('scroll', boundHandlers.onScroll);
    }
    global.removeEventListener('scroll', boundHandlers.onScroll);
    global.removeEventListener('resize', boundHandlers.onResize);
    global.removeEventListener('pagehide', boundHandlers.onPageHide);
    global.removeEventListener('beforeunload', boundHandlers.onBeforeUnload);
    global.removeEventListener('focus', boundHandlers.onWindowFocus);
    document.removeEventListener('visibilitychange', boundHandlers.onVisibilityChange);
    document.removeEventListener('keydown', boundHandlers.onKeyDown);
    boundHandlers = null;
  }

  function resetHistInMemoryState() {
    _histSyncSeq++;
    state.syncInFlight = false;
    state.session = null;
    state.fastSnapRev = '';
    state.quoteRows = [];
    state.seguimientoEntries = [];
    state.historialRows = [];
    state._rawHistorialRows = [];
    state.bodegaChanges = [];
    state.initialQuestionRows = [];
    state.demandRows = [];
    state.suggestionRows = [];
    state.adminUsers = [];
    state.adminUsersLoaded = false;
    state.adminUsersLoading = false;
    state.adminUsersError = '';
    state.showUserPasswords = {};
    state.photoRows = [];
    state.catalogRows = [];
    state.catalogsLoaded = false;
    state.catalogsLoading = false;
    state.catalogsError = '';
    state.presenceUsers = [];
    state.presenceGuests = [];
    state.presenceOnlineCount = 0;
    state.presenceOfflineCount = 0;
    state.presenceGuestOnlineCount = 0;
    state.presenceGuestOfflineCount = 0;
    state.presenceServerTimeMs = 0;
    state.erpLiveCellText = '';
    state.openModal = null;
    state.activeQuoteForModal = null;
    state.historialCategoryFilter = 'ALL';
    state.catalogTypeFilter = 'ALL';
    state.cuestionarioStoreFilter = 'ALL';
    state.cuestionarioOptionFilter = 'ALL';
    resetRenderLimits();
    markAllTabsDirty();
    activeInspectedQuote = null;
    activeInspectedPhoto = null;
    revokeActiveCatalogPdfBlobUrl();
    activeCatalogPdfState = null;
    activeKevinAnalysisReport = null;
    kevinArchiveInFlight = false;
    tabHistory = [];
    _histPrevSearchNonEmpty = false;
  }

  function isHistModalVisible(id) {
    const el = $(id);
    return Boolean(el && !el.classList.contains('cm-hidden'));
  }

  function hasActiveOverlay() {
    if (!mounted) return false;
    if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.isCatalogViewerOpen === 'function' && global.CreataCrearCatalogoModule.isCatalogViewerOpen()) {
      return true;
    }
    return isHistModalVisible('hist_push247Modal') ||
      isHistModalVisible('hist_userEditModal') ||
      isHistModalVisible('hist_kevinArchiveModal') ||
      isHistModalVisible('hist_catalogPdfModal') ||
      isHistModalVisible('hist_photoPreviewModal') ||
      isHistModalVisible('hist_quoteInspectModal');
  }

  function hasActiveTabFilters() {
    if (!mounted) return false;
    if (state.activeTab === 'quotes') {
      return Boolean(
        (state.quotesStoreFilter && state.quotesStoreFilter !== 'ALL') ||
        (state.quotesStatusFilter && state.quotesStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'seguimiento') {
      return Boolean(
        (state.segKindFilter && state.segKindFilter !== 'ALL') ||
        (state.segStatusFilter && state.segStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'cuestionario') {
      return Boolean(
        (state.cuestionarioStoreFilter && state.cuestionarioStoreFilter !== 'ALL') ||
        (state.cuestionarioOptionFilter && state.cuestionarioOptionFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'catalogs') {
      return Boolean((state.catalogTypeFilter && state.catalogTypeFilter !== 'ALL') || state.selectedCatalogGroupKey);
    }
    if (state.activeTab === 'historial') {
      return Boolean(
        (state.historialClassFilter && state.historialClassFilter !== 'ALL') ||
        (state.historialCategoryFilter && state.historialCategoryFilter !== 'ALL') ||
        (state.historialBranchFilter && state.historialBranchFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'stocksug') {
      return Boolean(
        (state.stockSugFilter && state.stockSugFilter !== 'ALL') ||
        (state.stockSugStatusFilter && state.stockSugStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'presence') {
      return Boolean(state.presenceFilter && state.presenceFilter !== 'ALL');
    }
    return false;
  }

  function resetActiveTabFilters() {
    if (state.activeTab === 'quotes') {
      state.quotesStoreFilter = 'ALL';
      state.quotesStatusFilter = 'ALL';
      const stSel = $('hist_quotesStoreSelect');
      const statusSel = $('hist_quotesStatusSelect');
      if (stSel) stSel.value = 'ALL';
      if (statusSel) statusSel.value = 'ALL';
      renderQuotesTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'seguimiento') {
      state.segKindFilter = 'ALL';
      state.segStatusFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === 'ALL');
        });
      }
      const statusSel = $('hist_segStatusSelect');
      if (statusSel) statusSel.value = 'ALL';
      renderSeguimientoTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'cuestionario') {
      state.cuestionarioStoreFilter = 'ALL';
      state.cuestionarioOptionFilter = 'ALL';
      const qSt = $('hist_cuestionarioStoreSelect');
      const qOp = $('hist_cuestionarioOptionSelect');
      if (qSt) qSt.value = 'ALL';
      if (qOp) qOp.value = 'ALL';
      renderCuestionarioTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'catalogs') {
      if (state.selectedCatalogGroupKey) {
        state.selectedCatalogGroupKey = '';
      } else {
        state.catalogTypeFilter = 'ALL';
      }
      renderCatalogsTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'historial') {
      state.historialClassFilter = 'ALL';
      state.historialCategoryFilter = 'ALL';
      state.historialBranchFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === 'ALL');
        });
      }
      const catSel = $('hist_historialCategorySelect');
      if (catSel) catSel.value = 'ALL';
      const brSel = $('hist_historialBranchSelect');
      if (brSel) brSel.value = 'ALL';
      renderHistorialTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'stocksug') {
      state.stockSugFilter = 'ALL';
      state.stockSugStatusFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-stocksug-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-stocksug-kind') === 'ALL');
        });
      }
      const stSel = $('hist_stockSugStatusSelect');
      if (stSel) stSel.value = 'ALL';
      renderStockSugTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'presence') {
      state.presenceFilter = 'ALL';
      renderPresencePanel();
      saveHistCheckpointNow();
      return true;
    }
    return false;
  }

  function getBackDepthWeight() {
    if (!mounted) return 0;
    let w = 1; // module view itself
    const sInp = $('hist_globalSearch');
    if (cleanStr(state.searchQuery) || cleanStr(sInp ? sInp.value : '')) w += 1;
    if (hasActiveTabFilters()) w += 1;
    const defaultTab = (Array.isArray(state.allowedTabs) && state.allowedTabs[0]) || 'quotes';
    if (tabHistory.length > 0) w += tabHistory.length;
    else if (state.activeTab && state.activeTab !== defaultTab) w += 1;
    return w;
  }

  function handleBackAction(opts) {
    if (!mounted) return { handled: false, action: '' };
    const options = opts && typeof opts === 'object' ? opts : {};
    const phase = options.phase || 'all';

    if (phase === 'overlay' || phase === 'all') {
      if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.isCatalogViewerOpen === 'function' && global.CreataCrearCatalogoModule.isCatalogViewerOpen()) {
        if (typeof global.CreataCrearCatalogoModule.closeCatalogViewer === 'function') {
          global.CreataCrearCatalogoModule.closeCatalogViewer();
        }
        return { handled: true, action: 'shared_catalog_viewer_modal' };
      }
      if (isHistModalVisible('hist_push247Modal')) {
        closeModal('push247');
        return { handled: true, action: 'hist_push247_modal' };
      }
      if (isHistModalVisible('hist_userEditModal')) {
        closeModal('user-edit');
        return { handled: true, action: 'hist_user_edit_modal' };
      }
      if (isHistModalVisible('hist_kevinArchiveModal')) {
        closeModal('kevin-archive');
        return { handled: true, action: 'hist_kevin_archive_modal' };
      }
      if (isHistModalVisible('hist_catalogPdfModal')) {
        closeModal('catalog-pdf');
        return { handled: true, action: 'hist_catalog_pdf_modal' };
      }
      if (isHistModalVisible('hist_photoPreviewModal')) {
        closeModal('photo');
        return { handled: true, action: 'hist_photo_modal' };
      }
      if (isHistModalVisible('hist_quoteInspectModal')) {
        closeModal('quote');
        return { handled: true, action: 'hist_quote_modal' };
      }
      if (phase === 'overlay') {
        return { handled: false, action: '' };
      }
    }

    if (phase === 'view' || phase === 'all') {
      const inp = $('hist_globalSearch');
      const curSearch = cleanStr(state.searchQuery) || cleanStr(inp ? inp.value : '');
      if (curSearch) {
        if (searchDebounceTimer) {
          clearTimeout(searchDebounceTimer);
          searchDebounceTimer = null;
        }
        if (inp) inp.value = '';
        state.searchQuery = '';
        _histPrevSearchNonEmpty = false;
        $('hist_btnClearSearch')?.classList.add('cm-hidden');
        resetRenderLimits();
        markAllTabsDirty();
        renderAll();
        saveHistCheckpointNow();
        return { handled: true, action: 'hist_search', toast: 'Búsqueda limpiada' };
      }

      if (hasActiveTabFilters()) {
        resetActiveTabFilters();
        return { handled: true, action: 'hist_filters', toast: 'Filtros restablecidos' };
      }

      const defaultTab = (Array.isArray(state.allowedTabs) && state.allowedTabs[0]) || 'quotes';
      let targetTab = '';
      while (tabHistory.length > 0) {
        const candidate = tabHistory.pop();
        if (candidate && candidate !== state.activeTab && state.allowedTabs.includes(candidate)) {
          targetTab = candidate;
          break;
        }
      }
      if (!targetTab && state.activeTab && state.activeTab !== defaultTab && state.allowedTabs.includes(defaultTab)) {
        targetTab = defaultTab;
      }
      if (targetTab) {
        switchHistoryTab(targetTab, { fromBack: true });
        return { handled: true, action: 'hist_tab', toast: 'Pestaña anterior' };
      }

      if (mountOpts && typeof mountOpts.onClose === 'function') {
        mountOpts.onClose();
      } else if (mountOpts && typeof mountOpts.onGoHome === 'function') {
        mountOpts.onGoHome();
      } else if (typeof global.closeInAppModules === 'function') {
        global.closeInAppModules();
      }
      return { handled: true, action: 'hist_close_module', toast: 'Volviendo al inventario' };
    }

    return { handled: false, action: '' };
  }

  // ============================================================================
  // CONTRATO PÚBLICO: window.CreataHistorialModule
  // ============================================================================
  function mount(targetEl, opts) {
    if (global.CreataGuard && global.CreataGuard.blocked) return false;
    if (!targetEl) return false;

    if (mounted) unmount();
    resetHistInMemoryState();

    mountOpts = opts && typeof opts === 'object' ? opts : {};
    const adopted = adoptSessionSync(mountOpts.session);

    if (!adopted) {
      if (typeof mountOpts.onClose === 'function') {
        mountOpts.onClose();
        return false;
      }
      rootEl = targetEl;
      mounted = true;
      rootEl.innerHTML = `
        <header class="cm-topbar">
          <div class="cm-topbar-inner">
            <div class="cm-topbar-left">
              <button type="button" class="cm-btn cm-btn-back" data-hist-action="close-module">← Volver</button>
              <h1 class="cm-title">Historial</h1>
            </div>
          </div>
        </header>
      `;
      bindDelegatedListeners();
      return false;
    }

    rootEl = targetEl;
    mounted = true;
    _histCheckpointRestoredOnce = false;
    _histRestoringCheckpoint = false;

    state.session = adopted;
    state.role = adopted.role;
    state.allowedTabs = adopted.isAdmin
      ? (isExclusiveKevinSession()
        ? ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos', 'users']
        : ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos'])
      : ['quotes', 'seguimiento', 'catalogs', 'cuestionario', 'presence'];
    state.activeTab = adopted.isAdmin ? 'overview' : 'quotes';
    state.searchQuery = '';
    state.historialClassFilter = 'ALL';
    state.historialCategoryFilter = 'ALL';
    state.historialBranchFilter = 'ALL';
    state.bodegaWarehouseFilter = 'ALL';
    state.bodegaTypeFilter = 'ALL';
    state.quotesStoreFilter = 'ALL';
    state.quotesStatusFilter = 'ALL';
    state.segKindFilter = 'ALL';
    state.segStatusFilter = 'ALL';
    state.catalogTypeFilter = 'ALL';
    state.cuestionarioStoreFilter = 'ALL';
    state.cuestionarioOptionFilter = 'ALL';
    state.stockSugFilter = 'ALL';
    state.stockSugStatusFilter = 'ALL';
    state.presenceFilter = 'ALL';

    rootEl.innerHTML = buildModuleMarkup();
    const scopeChip = $('hist_scopeChip');
    if (scopeChip) {
      scopeChip.textContent = adopted.isAdmin
        ? 'Global'
        : (adopted.isManager ? adopted.branchLabel : adopted.nombre);
    }

    bindDelegatedListeners();

    // Visually pre-apply saved activeTab & searchQuery WITHOUT setting _histCheckpointRestoredOnce = true
    const preCp = readJsonStorage(HIST_CHECKPOINT_KEY, null);
    if (preCp && typeof preCp === 'object' && (!preCp.userEmail || preCp.userEmail === adopted.correo)) {
      if (preCp.activeTab && state.allowedTabs.includes(preCp.activeTab)) {
        state.activeTab = preCp.activeTab;
      }
      if (typeof preCp.searchQuery === 'string') {
        state.searchQuery = preCp.searchQuery;
        _histPrevSearchNonEmpty = Boolean(cleanStr(preCp.searchQuery));
        const sInp = $('hist_globalSearch');
        const cBtn = $('hist_btnClearSearch');
        if (sInp) sInp.value = preCp.searchQuery;
        if (cBtn) cBtn.classList.toggle('cm-hidden', !preCp.searchQuery);
      }
    }
    switchHistoryTab(state.activeTab, { silent: true });

    // Hidratación SWR instantánea (<30 ms) antes de validar en segundo plano contra el servidor
    const hydratedFromCache = hydrateHistFastCache();
    if (hydratedFromCache) {
      populateDynamicFilterSelects();
      restoreHistCheckpointOnce();
    }

    if (!state.catalogsLoaded) loadCatalogsFromServer(false);

    sendHistPresenceHeartbeat(true);
    syncAllProjectHistory(hydratedFromCache);

    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      const frameActive = (typeof global.isCreataFrameActive === 'function')
        ? global.isCreataFrameActive()
        : (typeof document !== 'undefined' && document.visibilityState !== 'hidden');
      if (mounted && frameActive) {
        sendHistPresenceHeartbeat(false);
        syncAllProjectHistory(true);
      }
    }, AUTO_REFRESH_MS);

    if (typeof global.addEventListener === 'function') {
      if (global._histFrameActiveListener && typeof global.removeEventListener === 'function') {
        global.removeEventListener('creata-frame-active-changed', global._histFrameActiveListener);
      }
      global._histFrameActiveListener = (ev) => {
        if (!mounted || !ev || !ev.detail || !ev.detail.active) return;
        setTimeout(() => {
          if (mounted) syncAllProjectHistory(true);
        }, Math.floor(Math.random() * 1000));
      };
      global.addEventListener('creata-frame-active-changed', global._histFrameActiveListener);
    }

    return true;
  }

  function unmount() {
    if (!mounted) return;
    saveHistCheckpointNow();

    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    if (scrollTimer) { clearTimeout(scrollTimer); scrollTimer = null; }
    if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
    if (resizeDebounceTimer) { clearTimeout(resizeDebounceTimer); resizeDebounceTimer = null; }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (global._histFrameActiveListener && typeof global.removeEventListener === 'function') {
      global.removeEventListener('creata-frame-active-changed', global._histFrameActiveListener);
      global._histFrameActiveListener = null;
    }

    removeDelegatedListeners();

    if (rootEl) rootEl.innerHTML = '';
    rootEl = null;
    mounted = false;
    _histCheckpointRestoredOnce = false;
    _histRestoringCheckpoint = false;
    resetHistInMemoryState();
  }

  function saveCheckpoint() {
    saveHistCheckpointNow();
  }

  function refresh() {
    if (!mounted) return Promise.resolve();
    return syncAllProjectHistory(false);
  }

  function isMounted() {
    return mounted;
  }

  function selectTab(tabName) {
    if (!mounted) return false;
    if (!tabName || !state.allowedTabs.includes(tabName)) return false;
    switchHistoryTab(tabName);
    return true;
  }

  global.CreataHistorialModule = {
    mount,
    unmount,
    saveCheckpoint,
    refresh,
    isMounted,
    selectTab,
    handleBackAction,
    hasActiveOverlay,
    getBackDepthWeight
  };
})(window);
