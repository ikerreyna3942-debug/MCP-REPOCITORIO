(function () {
    'use strict';

    const FOTOS_APP_VERSION = 'fotos-2026-12-29.1';
    try { window.__CREATA_FOTOS_VERSION__ = FOTOS_APP_VERSION; } catch (eFotosVer) {}
    const OWNER_EMAIL = 'kevin.reyna@grupoanipa.com';
    const OWNER_DISPLAY_NAME = 'Kevin Reyna';
    const SHEET_ID = '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8';
    const SUBIR_FOLDER_ID = '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p';
    const CANONICAL_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwWdasvfk3W5FJVZvbEylibYXFxGAr0W4zVb3dq-ws0BqStyiSYQ8oZWLqOPagQBrxv/exec';

    const FOTOS_SESSION_KEY = 'creata_private_kevin_fotos_v1';
    const FOTOS_SECRET_SESSION_KEY = 'creata_private_kevin_fotos_sec_v1';
    const HIST_SESSION_KEY = 'creata_private_kevin_hist_v1';
    const INV_SESSION_KEY = 'creata_inv_advisor_session_v1';
    const PENDING_KEYS_STORAGE = 'creata_inv_updated_keys_v1';
    const MANUAL_LOCK_FLAG = 'creata_private_fotos_manual_lock';
    const DELETED_QUEUE_STORAGE = 'creata_fotos_deleted_queue_v1';
    const SAVED_OVERRIDES_STORAGE = 'creata_fotos_saved_overrides_v1';
    const FAST_CACHE_STORAGE = 'creata_fotos_fast_cache_v6';
    const FOTOS_UI_CHECKPOINT_STORAGE = 'creata_fotos_ui_checkpoint_v1';
    const FOTOS_OFFLINE_OUTBOX_STORAGE = 'creata_fotos_offline_outbox_v1';
    const FOTOS_OFFLINE_IDB_NAME = 'creata_fotos_offline_idb_v1';
    const FOTOS_OFFLINE_IDB_STORE = 'pending_photos';
    const FOTOS_INBOX_SYNC_STORAGE = 'creata_fotos_inbox_sync_v1';
    const RECENT_UPLOADS_STORAGE = 'creata_fotos_recent_uploads_v1';
    const MCP_FOTOS_CLOUD_BASE_URL = 'https://fotos-anipa.kevin-reyna.workers.dev';
    const FOTOS_TAB_ID = 'ftab_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const LIVE_INBOX_POLL_MS = 4000;
    const LIVE_INBOX_IDLE_POLL_MS = 18000;
    const LIVE_INBOX_UNCHANGED_POLL_MS = 12000;
    const LIVE_INBOX_ACTIVE_WINDOW_MS = 30000;
    const LIVE_CATALOG_POLL_MS = 120000;
    const LIVE_CATALOG_BACKGROUND_MIN_GAP_MS = 10 * 60 * 1000;
    const LIVE_VISIBILITY_SYNC_THROTTLE_MS = 25000;
    const RATE_LIMIT_BACKOFF_MS = 15000;
    const pendingUploadPromises = new Map();
    const FOTOS_ES_COLLATOR = (typeof Intl !== 'undefined' && typeof Intl.Collator === 'function')
        ? new Intl.Collator('es')
        : null;
    function compareEsStrings(a, b) {
        const sa = String(a || '');
        const sb = String(b || '');
        return FOTOS_ES_COLLATOR ? FOTOS_ES_COLLATOR.compare(sa, sb) : sa.localeCompare(sb, 'es');
    }

    let _lastFotosUserActionMs = Date.now();
    let _lastInboxTickAtMs = 0;
    let _lastCatalogLoadedAtMs = 0;
    function markFotosUserActivity() {
        _lastFotosUserActionMs = Date.now();
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('click', markFotosUserActivity, { passive: true });
        document.addEventListener('change', markFotosUserActivity, { passive: true });
    }

    let _fotosUiCheckpointRestoredOnce = false;
    let _fotosRestoringCheckpoint = false;
    let _fotosUserHasScrolled = false;
    let _fotosFlushingOutbox = false;
    let _deferredFotosInstallPrompt = null;
    let _fotosBackNav = null;
    let _fotosSwRegistration = null;
    let _liveInboxTimer = null;
    let _liveCatalogTimer = null;
    let _lastLiveVisibilitySyncMs = 0;
    let _lastInboxFingerprint = '';
    let _lastCatalogFingerprint = '';
    let _lastVisualFingerprint = '';
    let _lastSharedRecentFp = '';
    let _liveSyncPendingCount = 0;
    let _inboxRateLimitBackoffUntilMs = 0;
    let _backendSupportsInboxRev = false;

    const SHEET_GIDS = {
        '1': '620514545',
        'INVENTARIO_EN_VIVO': '690403633',
        'CUENTAS ADMINISTRATIVAS': '1488878870',
        'PROYECTOS': '461542063'
    };

    const LPPT_SHEET_ID = '1t78KDg_DMbGfauNWRrjUc3ULh-SzrxO9XwOHPrtJtWE';
    const LPPT_GID = '1025729459';
    const SUPPLIER_COMMITMENT_BUFFER_DAYS = 14;
    const SYNC_BROADCAST_CHANNEL_NAME = 'creata_fotos_cotizador_sync_v1';
    let _fotosSyncChannel = null;

    // Las 11 ubicaciones oficiales del ecosistema CREATA (idénticas a inventario.html / ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt)
    const FOTOS_WAREHOUSES = [
        { idx: 0,  key: 'WH_0',  label: 'LPPT',                    short: 'LPPT',             colNames: ['LPPT', 'LLPT'],                                  defaultCol: 15, isLppt: true },
        { idx: 1,  key: 'WH_1',  label: 'CEDIS (BODEGA)',          short: 'CEDIS Bod.',       colNames: ['CEDIS BODEGA', 'CEDIS (BODEGA)'],                defaultCol: 20 },
        { idx: 2,  key: 'WH_2',  label: 'CEDIS (PISO)',            short: 'CEDIS Piso',       colNames: ['CEDIS PISO', 'CEDIS (PISO)'],                    defaultCol: 21 },
        { idx: 3,  key: 'WH_3',  label: 'CASA CREATA (BODEGA)',    short: 'Casa Creata Bod.', colNames: ['CASA CREATA BODEGA', 'CASA CREATA (BODEGA)'],    defaultCol: 22 },
        { idx: 4,  key: 'WH_4',  label: 'CASA CREATA (PISO)',      short: 'Casa Creata Piso', colNames: ['CASA CREATA PISO', 'CASA CREATA (PISO)'],        defaultCol: 23 },
        { idx: 5,  key: 'WH_5',  label: 'PUERTO CANCUN (BODEGA)',  short: 'Pto. Cancún Bod.', colNames: ['PUERTO CANCUN BODEGA', 'PUERTO CANCUN (BODEGA)'], defaultCol: 24 },
        { idx: 6,  key: 'WH_6',  label: 'PUERTO CANCUN (PISO)',    short: 'Pto. Cancún Piso', colNames: ['PUERTO CANCUN PISO', 'PUERTO CANCUN (PISO)'],    defaultCol: 25 },
        { idx: 7,  key: 'WH_7',  label: 'COLOSIO (BODEGA)',        short: 'Colosio Bod.',     colNames: ['COLOSIO BODEGA', 'COLOSIO (BODEGA)'],            defaultCol: 26 },
        { idx: 8,  key: 'WH_8',  label: 'COLOSIO (PISO)',          short: 'Colosio Piso',     colNames: ['COLOSIO PISO', 'COLOSIO (PISO)'],                defaultCol: 27 },
        { idx: 9,  key: 'WH_9',  label: 'PLAYA (BODEGA)',          short: 'Playa Bod.',       colNames: ['PLAYA BODEGA', 'PLAYA (BODEGA)'],                defaultCol: 28 },
        { idx: 10, key: 'WH_10', label: 'PLAYA (PISO)',            short: 'Playa Piso',       colNames: ['PLAYA PISO', 'PLAYA (PISO)'],                    defaultCol: 29 }
    ];
    const FOTOS_WAREHOUSE_BY_KEY = new Map(FOTOS_WAREHOUSES.map((w) => [w.key, w]));

    function emptyFotosStocks() {
        return new Array(FOTOS_WAREHOUSES.length).fill(0);
    }

    function normalizeStocksArray(arr) {
        const out = emptyFotosStocks();
        if (!Array.isArray(arr)) return out;
        const lim = Math.min(out.length, arr.length);
        for (let i = 0; i < lim; i++) {
            const n = Number(arr[i]);
            out[i] = (!isNaN(n) && isFinite(n) && n > 0) ? Math.round(n) : 0;
        }
        return out;
    }

    function computeStockTotals(stArr) {
        const st = Array.isArray(stArr) ? stArr : emptyFotosStocks();
        const lpptStock = Math.max(0, Number(st[0]) || 0);
        let totalBodegaPiso = 0;
        for (let i = 1; i < FOTOS_WAREHOUSES.length; i++) {
            totalBodegaPiso += Math.max(0, Number(st[i]) || 0);
        }
        return {
            totalBodegaPiso: totalBodegaPiso,
            lpptStock: lpptStock,
            isQuotable: (totalBodegaPiso >= 1 || lpptStock >= 1)
        };
    }

    function buildActiveLocationsMeta(stArr) {
        const st = Array.isArray(stArr) ? stArr : [];
        const shortParts = [];
        const searchParts = [];
        for (let i = 1; i < FOTOS_WAREHOUSES.length; i++) {
            const q = Math.max(0, Number(st[i]) || 0);
            if (q > 0) {
                shortParts.push(FOTOS_WAREHOUSES[i].short + ': ' + q);
                searchParts.push(FOTOS_WAREHOUSES[i].label + ' ' + FOTOS_WAREHOUSES[i].short);
            }
        }
        const lpptQ = Math.max(0, Number(st[0]) || 0);
        if (lpptQ > 0) {
            shortParts.unshift('LPPT: ' + lpptQ);
            searchParts.push('LPPT');
        }
        return {
            locSummary: shortParts.slice(0, 3).join(' · ') + (shortParts.length > 3 ? (' +' + (shortParts.length - 3)) : ''),
            locSearchTokens: searchParts.join(' ')
        };
    }

    const FOTOS_PRICE_FORMATTER = (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function')
        ? new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : null;

    function formatListPriceText(raw) {
        if (raw === null || raw === undefined || raw === '') return '';
        const cleaned = String(raw).replace(/[^0-9.-]/g, '');
        if (!cleaned) return '';
        const n = Number(cleaned);
        if (isNaN(n) || !isFinite(n) || n <= 0) return '';
        return '$' + (FOTOS_PRICE_FORMATTER
            ? FOTOS_PRICE_FORMATTER.format(n)
            : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }

    const CATEGORIAS_DEST_FOLDERS = [
        { key: 'SALAS',        id: '1xo2z2bIE_HCscBiqFI8Ew-KhQacBElsb', name: 'FOTOS SALAS',                  short: 'Salas' },
        { key: 'SILLONES',     id: '1zqGnweu7T5-9f6dQoVXuT9MZTBPefSNm', name: 'FOTOS SILLONES',               short: 'Sillones' },
        { key: 'SOFA_CAMA',    id: '1nU1UgT78XiGo-OLrV4tIrxNKxy9CTd8_', name: 'FOTOS SOFÁ CAMA Y FUTTONES',   short: 'Sofá Cama' },
        { key: 'MESA_CENTRO',  id: '1-KcgtpX7hVbsxFsejewVY7QT95Jzno_A', name: 'FOTOS MESA DE CENTRO',         short: 'Mesa Centro' },
        { key: 'MESA_LATERAL', id: '1oRW0Mtpc7tKvDZjfrq4VCwhA332fV1lX', name: 'FOTOS MESA LATERALES',         short: 'Mesa Lateral' },
        { key: 'COMEDORES',    id: '1iaZaA1TXcGVL9WABWi656Xouzviiog6K', name: 'FOTOS COMEDORES',              short: 'Comedores' },
        { key: 'RECAMARAS',    id: '1LyU1n-4SsuJTuchYQmGYHRpcdu0gh2i6', name: 'FOTOS RECAMARAS',              short: 'Recámaras' },
        { key: 'AUXILIARES',   id: '1peDTq6kj9iPZaxxYUId0Jw-MJmQN4aJ8', name: 'FOTOS DE AUXILIARES',          short: 'Auxiliares' },
        { key: 'ACCESORIOS',   id: '13mOw-BpuZSYpD55qPangEEXWuWW-1OL9', name: 'FOTOS ACCESORIOS Y ESPEJOS',   short: 'Accesorios' },
        { key: 'INTERIOR',     id: '1mo5gn59M0m-psn0f6o9B1OtUHeCpz3S9', name: 'FOTOS INTERIOR',               short: 'Interior' }
    ];

    const DEST_FOLDER_BY_ID = new Map(CATEGORIAS_DEST_FOLDERS.map((f) => [f.id, f]));
    const DEST_FOLDER_BY_KEY = new Map(CATEGORIAS_DEST_FOLDERS.map((f) => [f.key, f]));

    const state = {
        unlocked: false,
        authToken: '',
        accessKey: '',
        products: [],
        productBySku: new Map(),
        productByNormName: new Map(),
        siblingsByGroupKey: new Map(),
        filteredProducts: [],
        skuFilterMode: 'ALL',
        skuCategoryFilter: 'ALL',
        skuLocationFilter: 'ALL',
        skuSearchQuery: '',
        selectedSku: '',
        galleryMode: 'INBOX',
        inboxRev: '',
        recentUploads: [],
        rawInboxFromDrive: [],
        inboxFiles: [],
        loadedDriveFiles: [],
        archivedFiles: [],
        archivedFolderId: '',
        galleryRenderLimit: 240,
        driveInvPollCounter: 0,
        fotosNuevasSheetItems: [],
        cachedLoadedList: null,
        inboxSearchQuery: '',
        selectedInboxFileId: '',
        selectedPhotoItem: null,
        inboxLoading: false,
        sheetsLoading: false,
        sheetsPromise: null,
        mcpPhotoBySku: null,
        assignInFlight: 0,
        syncSkusInFlight: false,
        repairInFlight: false,
        loadedFileNamesById: {},
        sessionSavedLogs: [],
        sessionSavedBySku: new Map(),
        deletedQueue: null,
        lightboxUrl: '',
        lightboxOpen: false,
        activeMobileSection: 'secSkuFinder',
        mobileSectionHistory: []
    };

    function syncFotosBackNav(reason) {
        if (_fotosRestoringCheckpoint) return;
        if (_fotosBackNav && typeof _fotosBackNav.syncDepthOnUserAction === 'function') {
            _fotosBackNav.syncDepthOnUserAction(reason);
        }
    }

    function isElHidden(id) {
        const el = document.getElementById(id);
        return !el || (el.classList && el.classList.contains('hidden'));
    }

    function isMobileViewport() {
        try {
            if (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0) {
                return window.innerWidth <= 1024;
            }
        } catch (e) {}
        return false;
    }

    function cleanStr(val) {
        return val === null || val === undefined ? '' : String(val).trim();
    }

    function normalizeEmailInput(raw) {
        return cleanStr(raw).toLowerCase().replace(/,/g, '.');
    }

    function escapeHtml(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeSearchText(str) {
        if (!str) return '';
        const s = String(str);
        const base = /[^\x00-\x7f]/.test(s)
            ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            : s;
        return base
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normPlainCat(str) {
        if (!str) return '';
        return String(str)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function cleanPhotoUrl(val) {
        const s = cleanStr(val);
        if (!s || s.charCodeAt(0) === 35) return '';
        return /^https?:\/\//i.test(s) ? s : '';
    }

    function isLocalTempPhotoId(val) {
        const s = cleanStr(val);
        return /^local_(?:dir|inb|vis)_/i.test(s);
    }

    function extractDriveFileId(url) {
        const s = cleanStr(url);
        if (!s || isLocalTempPhotoId(s)) return '';
        if (/^[a-zA-Z0-9_-]{18,}$/.test(s)) return s;
        const m1 = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
        if (m1 && m1[1]) return m1[1];
        const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
        if (m2 && m2[1]) return m2[1];
        return '';
    }

    function extractDrivePhotoRevInFotos(url) {
        const s = cleanStr(url);
        if (!s || isLocalTempPhotoId(s)) return '';
        if (window.CreataImg && typeof window.CreataImg.extractDrivePhotoRev === 'function') {
            return window.CreataImg.extractDrivePhotoRev(s);
        }
        const m = s.match(/[?&]v=([a-zA-Z0-9._-]{1,32})/);
        return m ? m[1] : '';
    }

    function buildPhotoThumbUrl(urlOrFileId, widthPx) {
        const w = widthPx || 800;
        const raw = cleanStr(urlOrFileId);
        if (!raw || isLocalTempPhotoId(raw)) return '';
        if (raw.startsWith('data:image/') || raw.startsWith('blob:')) return raw;
        const fid = extractDriveFileId(raw);
        if (fid) {
            const rev = extractDrivePhotoRevInFotos(raw);
            return 'https://lh3.googleusercontent.com/d/' + fid + '=w' + w + (rev ? ('?v=' + encodeURIComponent(rev)) : '');
        }
        return raw;
    }

    function setFotosLiveStatus(mode, label) {
        const pill = document.getElementById('fotosLiveStatusPill');
        const txt = document.getElementById('fotosLiveStatusText');
        if (!pill) return;
        const isOff = typeof navigator !== 'undefined' && navigator.onLine === false;
        const effectiveMode = isOff ? 'offline' : (mode || 'live');
        pill.classList.remove('is-live', 'is-syncing', 'is-offline');
        if (effectiveMode === 'offline') {
            pill.classList.add('is-offline');
            if (txt) txt.textContent = label || 'Sin red';
            pill.title = 'Sin conexión · los cambios se guardan en el teléfono y subirán solos';
        } else if (effectiveMode === 'syncing') {
            pill.classList.add('is-syncing');
            if (txt) txt.textContent = label || 'Sincronizando';
            pill.title = 'Actualizando cambios nuevos en vivo...';
        } else {
            pill.classList.add('is-live');
            if (txt) txt.textContent = label || 'En vivo';
            pill.title = 'Sincronización automática en vivo activa';
        }
    }

    function computeInboxFingerprint(files) {
        const arr = Array.isArray(files) ? files : [];
        let out = String(arr.length) + '|';
        for (let i = 0; i < arr.length; i++) {
            const f = arr[i];
            if (!f) continue;
            out += (f.id || '') + ':' + (f.shortcutId || '') + ':' + (f.name || '') + ':' + (f.updatedAt || '') + ';';
        }
        return out;
    }

    function computeCatalogFingerprint(list) {
        const arr = Array.isArray(list) ? list : [];
        let photoCount = 0;
        let hash = 5381;
        for (let i = 0; i < arr.length; i++) {
            const p = arr[i];
            if (!p) continue;
            if (p.photoUrl) photoCount++;
            const s = (p.sku || '') + '|' + (p.photoFileId || p.photoUrl || '') + '|' + (p.totalBodegaPiso || 0) + '|' + (p.lpptStock || 0);
            for (let j = 0; j < s.length; j++) {
                hash = ((hash << 5) + hash + s.charCodeAt(j)) | 0;
            }
        }
        return arr.length + ':' + photoCount + ':' + (hash >>> 0).toString(36);
    }

    function computeVisualFingerprint(map) {
        const obj = (map && typeof map === 'object') ? map : {};
        const keys = Object.keys(obj).sort();
        let out = String(keys.length) + '|';
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const v = obj[k];
            out += k + ':' + (v ? ((v.status || '') + ':' + (v.note || '') + ':' + (v.updatedAt || '')) : '') + ';';
        }
        return out;
    }

    function notifyFotosInboxChanged(reason) {
        const payload = {
            type: 'CREATA_FOTOS_INBOX_CHANGED',
            source: 'fotos',
            tabId: FOTOS_TAB_ID,
            reason: cleanStr(reason) || 'change',
            ts: Date.now()
        };
        try {
            if (_fotosSyncChannel) _fotosSyncChannel.postMessage(payload);
        } catch (eBc) {}
        try {
            localStorage.setItem(FOTOS_INBOX_SYNC_STORAGE, JSON.stringify({ tabId: FOTOS_TAB_ID, reason: payload.reason, ts: payload.ts }));
        } catch (eLs) {}
    }

    function isFotosBusyForLivePoll() {
        if (!state.unlocked) return true;
        if (state.assignInFlight > 0 || state.repairInFlight || state.syncSkusInFlight) return true;
        if (pendingUploadPromises && pendingUploadPromises.size > 0) return true;
        if (typeof visualState !== 'undefined' && visualState && visualState.busy) return true;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return true;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
        return false;
    }

    let _inboxConsecutiveSyncFails = 0;

    async function runSilentFotosLiveTick(kind) {
        if (isFotosBusyForLivePoll()) return;
        const nowMs = Date.now();
        if (kind === 'inbox' && nowMs < _inboxRateLimitBackoffUntilMs) {
            setFotosLiveStatus('syncing', 'Sincronizando...');
            return;
        }
        _liveSyncPendingCount++;
        setFotosLiveStatus('syncing');
        try {
            if (kind === 'inbox') {
                await flushFotosOfflineOutbox();
                if (Date.now() >= _inboxRateLimitBackoffUntilMs) {
                    await window.refreshInboxOnly(false, { silent: true });
                }
            } else if (kind === 'catalog') {
                await flushFotosOfflineOutbox();
                const tasks = [loadSheetsCatalog({ silent: true })];
                if (typeof syncVisualOverridesFromCloudInFotos === 'function') {
                    tasks.push(syncVisualOverridesFromCloudInFotos({ silent: true }));
                }
                await Promise.all(tasks);
            } else {
                await flushFotosOfflineOutbox();
                const tasks = [
                    loadSheetsCatalog({ silent: true })
                ];
                if (Date.now() >= _inboxRateLimitBackoffUntilMs) {
                    tasks.unshift(window.refreshInboxOnly(false, { silent: true }));
                }
                if (typeof syncVisualOverridesFromCloudInFotos === 'function') {
                    tasks.push(syncVisualOverridesFromCloudInFotos({ silent: true }));
                }
                await Promise.all(tasks);
            }
        } catch (eTick) {
            // Silencioso en auto-sync en segundo plano
        } finally {
            _liveSyncPendingCount = Math.max(0, _liveSyncPendingCount - 1);
            if (_liveSyncPendingCount === 0) {
                if (Date.now() < _inboxRateLimitBackoffUntilMs) {
                    setFotosLiveStatus('syncing', 'Sincronizando...');
                } else if (_inboxConsecutiveSyncFails > 0) {
                    setFotosLiveStatus('offline', 'Reconectando');
                } else {
                    setFotosLiveStatus('live');
                }
            }
        }
    }

    function stopFotosLiveAutoSync() {
        if (_liveInboxTimer) {
            clearInterval(_liveInboxTimer);
            _liveInboxTimer = null;
        }
        if (_liveCatalogTimer) {
            clearInterval(_liveCatalogTimer);
            _liveCatalogTimer = null;
        }
    }

    function isFotosFrameActive() {
        try {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
            if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
                try {
                    if (typeof window.parent.isCreataFrameActive === 'function' && !window.parent.isCreataFrameActive()) {
                        return false;
                    }
                } catch (eParent) {}
            }
            if (typeof window !== 'undefined' && typeof window.__CREATA_FRAME_ACTIVE === 'boolean') {
                return window.__CREATA_FRAME_ACTIVE;
            }
            if (typeof window !== 'undefined' && window.frameElement) {
                const attr = window.frameElement.getAttribute && window.frameElement.getAttribute('data-frame-active');
                if (attr === '0') return false;
                if (window.frameElement.classList && window.frameElement.classList.contains('hidden')) return false;
            }
        } catch (e) {}
        return true;
    }
    window.isCreataFrameActive = isFotosFrameActive;

    window.creataHasActiveWork = function () {
        try {
            if (pendingUploadPromises && pendingUploadPromises.size > 0) return true;
            if (_fotosFlushingOutbox) return true;
            const rawOutbox = localStorage.getItem(FOTOS_OFFLINE_OUTBOX_STORAGE);
            if (rawOutbox && rawOutbox.length > 2) {
                const arr = JSON.parse(rawOutbox);
                if (Array.isArray(arr) && arr.length > 0) return true;
            }
        } catch (eFotosBusy) {}
        return false;
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('message', function (ev) {
            try {
                if (!ev || !ev.data || ev.data.type !== 'CREATA_FRAME_ACTIVE') return;
                if (ev.origin && window.location && window.location.origin && ev.origin !== window.location.origin) return;
                const nextActive = Boolean(ev.data.active);
                const prevActive = window.__CREATA_FRAME_ACTIVE;
                window.__CREATA_FRAME_ACTIVE = nextActive;
                if (nextActive && prevActive !== true && state.unlocked) {
                    setTimeout(() => {
                        if (isFotosFrameActive()) triggerThrottledLiveVisibilitySync();
                    }, Math.floor(Math.random() * 1000));
                }
            } catch (eMsg) {}
        });
    }

    function startFotosLiveAutoSync() {
        stopFotosLiveAutoSync();
        setFotosLiveStatus(
            (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'offline' : 'live'
        );
        _liveInboxTimer = setInterval(() => {
            if (!state.unlocked) {
                stopFotosLiveAutoSync();
                return;
            }
            if (!isFotosFrameActive() || isFotosBusyForLivePoll()) return;
            const nowMs = Date.now();
            const isRecentActivity = (nowMs - _lastFotosUserActionMs) <= LIVE_INBOX_ACTIVE_WINDOW_MS;
            let requiredGap = isRecentActivity ? LIVE_INBOX_POLL_MS : LIVE_INBOX_IDLE_POLL_MS;
            if (_inboxConsecutiveSyncFails > 0) {
                requiredGap = Math.min(30000, LIVE_INBOX_IDLE_POLL_MS + _inboxConsecutiveSyncFails * 4000);
            } else if (isRecentActivity && state && state.lastInboxUnchanged === true) {
                requiredGap = Math.max(requiredGap, LIVE_INBOX_UNCHANGED_POLL_MS);
            }
            if ((nowMs - _lastInboxTickAtMs) < (requiredGap - 250)) return;
            if (!state.inboxLoading) {
                _lastInboxTickAtMs = nowMs;
                runSilentFotosLiveTick('inbox');
            }
        }, LIVE_INBOX_POLL_MS);
        _liveCatalogTimer = setInterval(() => {
            if (!state.unlocked) {
                stopFotosLiveAutoSync();
                return;
            }
            if (!isFotosFrameActive() || isFotosBusyForLivePoll()) return;
            if (state.products.length > 0 && _lastCatalogLoadedAtMs > 0 && (Date.now() - _lastCatalogLoadedAtMs) < LIVE_CATALOG_BACKGROUND_MIN_GAP_MS) {
                return;
            }
            if (!state.sheetsLoading) {
                runSilentFotosLiveTick('catalog');
            }
        }, LIVE_CATALOG_POLL_MS);
    }

    function triggerThrottledLiveVisibilitySync() {
        if (!state.unlocked || !isFotosFrameActive()) return;
        const now = Date.now();
        if (now - _lastLiveVisibilitySyncMs < LIVE_VISIBILITY_SYNC_THROTTLE_MS) return;
        _lastLiveVisibilitySyncMs = now;
        runSilentFotosLiveTick('inbox');
    }

    function formatFileSize(bytes) {
        const n = Number(bytes || 0);
        if (!n || n <= 0) return '';
        if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
        return (n / (1024 * 1024)).toFixed(1) + ' MB';
    }

    window.handlePhotoImgError = function (imgEl) {
        if (!imgEl) return;
        const curSrc = imgEl.getAttribute('src') || '';
        const rawDataFid = cleanStr(imgEl.getAttribute('data-drive-id'));
        const fid = (rawDataFid && !isLocalTempPhotoId(rawDataFid))
            ? rawDataFid
            : extractDriveFileId(curSrc);
        const rev = extractDrivePhotoRevInFotos(curSrc);
        const revQ = rev ? ('?v=' + encodeURIComponent(rev)) : '';
        const revAmp = rev ? ('&v=' + encodeURIComponent(rev)) : '';
        const step = parseInt(imgEl.getAttribute('data-fb-step') || '0', 10);
        if (fid && !isLocalTempPhotoId(fid) && /^[a-zA-Z0-9_-]{15,}$/.test(fid)) {
            try { imgEl.removeAttribute('crossorigin'); } catch (eCr) {}
            imgEl.referrerPolicy = 'no-referrer';
            if (step === 0) {
                imgEl.setAttribute('data-fb-step', '1');
                imgEl.src = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w800' + revQ;
                return;
            }
            if (step === 1) {
                imgEl.setAttribute('data-fb-step', '2');
                imgEl.src = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w400' + revQ;
                return;
            }
            if (step === 2) {
                imgEl.setAttribute('data-fb-step', '3');
                imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w800' + revAmp;
                return;
            }
            if (step === 3) {
                imgEl.setAttribute('data-fb-step', '4');
                imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w400' + revAmp;
                return;
            }
            if (step === 4) {
                imgEl.setAttribute('data-fb-step', '5');
                imgEl.src = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fid) + revAmp;
                return;
            }
        }
        imgEl.onerror = null;
        imgEl.style.display = 'none';
        const parent = imgEl.parentElement;
        if (parent && !parent.querySelector('.img-fallback-dash')) {
            const dash = document.createElement('span');
            dash.className = 'img-fallback-dash';
            dash.style.color = 'var(--ink-muted)';
            dash.style.fontSize = '12px';
            dash.textContent = '—';
            parent.appendChild(dash);
        }
    };

    function cleanCategoryForPhotoSearch(categoriaRaw, tipoRaw, nombreRaw) {
        const cat = normPlainCat(categoriaRaw);
        const tp = normPlainCat(tipoRaw);
        const nom = normPlainCat(nombreRaw);
        if (cat.indexOf('SILLAS') !== -1 && cat.indexOf('SILLON') !== -1) {
            if (/\bSILLON(?:ES)?\b/.test(nom + ' ' + tp) && !/\bSILLAS?\b/.test(nom)) return 'SILLONES';
            if (/\bSILLAS?\b/.test(nom + ' ' + tp) && !/\bSILLON(?:ES)?\b/.test(nom)) return 'SILLAS COMEDORES';
            return '';
        }
        return categoriaRaw || '';
    }

    function resolveCategoryDestFolderForProduct(categoriaRaw, tipoRaw, nombreRaw) {
        const cat = normPlainCat(categoriaRaw);
        const tp = normPlainCat(tipoRaw);
        const nom = normPlainCat(nombreRaw);
        const nomHead = nom.split(/\b(?:INCLUYE|INCL|CON\s+\d|CON\s+MESAS?\b|CON\s+SILLAS?\b|C\/\s*FUNDAS)\b/)[0].trim();
        const tpNom = (tp + ' ' + nom).trim();
        const text = (tpNom + ' ' + cat).trim();

        if (/\bFUTON|\bFUTTON|SOFA\s*CAMAS?|\bSALA\s+ASHA\b/.test(text)) return CATEGORIAS_DEST_FOLDERS[2];
        if (/MESA\s+LATERAL|MESA\s+AUXILIAR/.test(tpNom) || (cat.indexOf('MESAS DE CENTRO') !== -1 && /\bLATERAL(?:ES)?\b|\bAUXILIAR(?:ES)?\b/.test(tpNom))) {
            return CATEGORIAS_DEST_FOLDERS[4];
        }
        if (/MESA\s+DE\s+CENTRO|MESA\s+CENTRO|MESA\s+CENTRAL|MESA\s+NIDO/.test(tpNom) || cat === 'MESAS DE CENTRO & LATERALES') {
            return CATEGORIAS_DEST_FOLDERS[3];
        }
        const isModularSalaModule =
            /\b(SIN\s+BRAZOS?|BRAZO\s+(?:DER(?:ECHO)?|IZQ(?:UIERDO)?)|MODULO\s+CENTRAL|ESQUINERO|CHAISE|LOVE\s*SEAT|MODULAR)\b/.test(tpNom) ||
            (cat === 'SALAS & SOFAS' && /\bSILLON(?:ES)?\b/.test(tpNom) && /\b(DER(?:ECHO)?|IZQ(?:UIERDO)?|SIN\s+BRAZOS?|CENTRAL|MODULO)\b/.test(tpNom));
        if (isModularSalaModule) {
            return CATEGORIAS_DEST_FOLDERS[0];
        }
        if (/\bSILLAS?\b/.test(nomHead) && !/\b(SILLON(?:ES)?|MESAS?|COLGANTES?|COLUMPIOS?)\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
            return CATEGORIAS_DEST_FOLDERS[5];
        }
        if (/\b(SILLON(?:ES)?|POLTRONA|RECLINABLE|BUTACA)\b/.test(nomHead) && !/\bSILLAS?\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
            return CATEGORIAS_DEST_FOLDERS[1];
        }
        if (/\bSILLON|\bPOLTRONA|\bRECLINABLE|\bTABURETE|\bOTTOMAN|\bPUFF\b/.test(tpNom)) {
            return CATEGORIAS_DEST_FOLDERS[1];
        }
        if (cat === 'SALAS & SOFAS' || /\bSALA\b|\bMODULAR\b|LOVE\s*SEAT|\bCHAISE\b|\bESQUINERO\b|\bSOFA\b/.test(tpNom)) {
            return CATEGORIAS_DEST_FOLDERS[0];
        }
        if (
            cat === 'OFICINA' ||
            cat === 'EXTERIOR & TERRAZA' ||
            /\bOFICINA|\bOPERATIV[AO]|\bEJECUTIV[AO]|\bSECRETARIAL|\bESCRITORIO|\bCAMASTRO/.test(tpNom)
        ) {
            return CATEGORIAS_DEST_FOLDERS[7];
        }
        if (cat === 'COMEDORES' || /\bCOMEDOR|MESA\s+DE\s+COMEDOR|\bSILLA\b|\bBANCO\b|\bBANCA\b/.test(tpNom)) {
            return CATEGORIAS_DEST_FOLDERS[5];
        }
        if (cat === 'RECAMARAS' || /\bCAMA\b|\bCABECERA|\bCOLCHON|\bBURO\b|\bCOMODA\b|\bCAJONERA|\bTOCADOR|PIE\s+DE\s+CAMA/.test(tpNom)) {
            return CATEGORIAS_DEST_FOLDERS[6];
        }
        if (
            cat === 'ACCESORIOS DECORATIVOS' ||
            cat === 'COJINES & TEXTILES' ||
            cat === 'ESPEJOS & ARTE' ||
            cat === 'ILUMINACION' ||
            /\bESPEJO|\bCUADRO|\bLAMPARA|\bCOJIN|\bFUNDA|\bPLANTA|\bFOLLAJE|\bFLORERO|\bJARRON|\bCHAROLA|\bTAPETE|\bVELA\b|\bFIGURA|\bACCESORIO/.test(tpNom)
        ) {
            return CATEGORIAS_DEST_FOLDERS[8];
        }
        if (
            cat === 'BUFETERAS & CREDENZAS' ||
            cat === 'COMPLEMENTOS' ||
            /\bCREDENZA|\bBUFETERA|\bLIBRERO|MUEBLE\s+PARA\s+TV|MESA\s+DE\s+TV|\bBAR\b|\bCONSOLA|\bAUXILIAR/.test(tpNom)
        ) {
            return CATEGORIAS_DEST_FOLDERS[7];
        }
        return CATEGORIAS_DEST_FOLDERS[9];
    }

    function populateDestFolderSelect() {
        const sel = document.getElementById('destFolderSelect');
        if (!sel) return;
        sel.innerHTML = CATEGORIAS_DEST_FOLDERS.map((f) => (
            '<option value="' + escapeHtml(f.id) + '">' + escapeHtml(f.name) + '</option>'
        )).join('');
    }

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

    function fetchSheetViaJsonp(sheetName, rangeStr) {
        return new Promise((resolve) => {
            if (typeof document === 'undefined' || !document.head) { resolve(null); return; }
            const cbName = '__creataFotosGviz_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
            let scriptEl = null;
            let settled = false;

            const cleanup = () => {
                window[cbName] = function () {};
                setTimeout(() => { try { delete window[cbName]; } catch (e) { window[cbName] = undefined; } }, 30000);
                if (scriptEl && scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
            };

            const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                cleanup();
                resolve(null);
            }, 11000);

            window[cbName] = function (resp) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                cleanup();
                try {
                    if (!resp || !resp.table || !Array.isArray(resp.table.rows)) { resolve(null); return; }
                    const colsCount = Array.isArray(resp.table.cols) ? resp.table.cols.length : 0;
                    const out = [];
                    if (Array.isArray(resp.table.cols)) {
                        const hdrLabels = resp.table.cols.map((c) => cleanStr(c && c.label));
                        if (hdrLabels.some(Boolean)) out.push(hdrLabels);
                    }
                    const rows = resp.table.rows;
                    for (let r = 0; r < rows.length; r++) {
                        const rObj = rows[r];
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
                    }
                    resolve(out);
                } catch (err) {
                    resolve(null);
                }
            };

            scriptEl = document.createElement('script');
            scriptEl.async = true;
            scriptEl.src = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(SHEET_ID) +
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

    const FOTOS_INV_TQ_SELECT_27 = 'select A,B,C,D,E,F,G,H,I,J,K,L,M,N,P,Q,U,V,W,X,Y,Z,AA,AB,AC,AD,AX where A is not null';
    const FOTOS_SH1_TQ_SELECT_3 = 'select A,B,D where A is not null';

    async function fetchSheetRows(sheetName, rangeStr) {
        if (sheetName === '1') {
            const sh1CompactUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(SHEET_ID) +
                '/gviz/tq?tqx=out:csv&sheet=1&headers=1&tq=' + encodeURIComponent(FOTOS_SH1_TQ_SELECT_3) +
                '&_t=' + Date.now();
            try {
                const sh1Resp = await fetch(sh1CompactUrl, { cache: 'no-store' });
                if (sh1Resp && sh1Resp.ok) {
                    const sh1Txt = await sh1Resp.text();
                    if (sh1Txt && !sh1Txt.trimStart().startsWith('<!DOCTYPE') && !sh1Txt.trimStart().startsWith('<html')) {
                        const sh1Parsed = parseCsvText(sh1Txt);
                        if (Array.isArray(sh1Parsed) && sh1Parsed.length > 1) return sh1Parsed;
                    }
                }
            } catch (eSh1Tq) {}
            if (SHEET_GIDS['1']) {
                const exportUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(SHEET_ID) +
                    '/export?format=csv&gid=' + encodeURIComponent(SHEET_GIDS['1']) +
                    '&_t=' + Date.now();
                try {
                    const expResp = await fetch(exportUrl, { cache: 'no-store' });
                    if (expResp && expResp.ok) {
                        const expTxt = await expResp.text();
                        if (expTxt && !expTxt.trimStart().startsWith('<!DOCTYPE') && !expTxt.trimStart().startsWith('<html')) {
                            const expParsed = parseCsvText(expTxt);
                            if (Array.isArray(expParsed) && expParsed.length > 0) return expParsed;
                        }
                    }
                } catch (eExp) {}
            }
        }

        if (sheetName === 'INVENTARIO_EN_VIVO' && (!rangeStr || rangeStr === 'A:AX')) {
            const invCompactUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(SHEET_ID) +
                '/gviz/tq?tqx=out:csv&sheet=INVENTARIO_EN_VIVO&headers=1&tq=' + encodeURIComponent(FOTOS_INV_TQ_SELECT_27) +
                (rangeStr ? ('&range=' + encodeURIComponent(rangeStr)) : '') +
                '&_t=' + Date.now();
            try {
                const invResp = await fetch(invCompactUrl, { cache: 'no-store' });
                if (invResp && invResp.ok) {
                    const invTxt = await invResp.text();
                    if (invTxt && !invTxt.trimStart().startsWith('<!DOCTYPE') && !invTxt.trimStart().startsWith('<html')) {
                        const invParsed = parseCsvText(invTxt);
                        if (Array.isArray(invParsed) && invParsed.length > 1) return invParsed;
                    }
                }
            } catch (eInvTq) {}
        }

        const csvUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(SHEET_ID) +
            '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent(sheetName) +
            (rangeStr ? ('&range=' + encodeURIComponent(rangeStr)) : '') +
            '&_t=' + Date.now();
        try {
            const resp = await fetch(csvUrl, { cache: 'no-store' });
            if (resp && resp.ok) {
                const txt = await resp.text();
                if (txt && !txt.trimStart().startsWith('<!DOCTYPE') && !txt.trimStart().startsWith('<html')) {
                    const parsed = parseCsvText(txt);
                    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
                }
            }
        } catch (e) {}
        return fetchSheetViaJsonp(sheetName, rangeStr);
    }

    function extractAuthTokenFromLoginRes(cloudRes) {
        if (!cloudRes || typeof cloudRes !== 'object') return '';
        const direct = cleanStr(cloudRes.authToken || cloudRes.renewedAuthToken || (cloudRes.user && cloudRes.user.authToken));
        if (direct) return direct;
        const activeEmail = normalizeEmailInput(state.activeEmail) || OWNER_EMAIL;
        if (Array.isArray(cloudRes.locations)) {
            for (let i = 0; i < cloudRes.locations.length; i++) {
                const loc = cloudRes.locations[i];
                if (loc && normalizeEmailInput(loc.correo) === activeEmail && cleanStr(loc.authToken)) {
                    return cleanStr(loc.authToken);
                }
            }
        }
        return '';
    }

    function persistRefreshedOwnerToken(newToken) {
        const tok = cleanStr(newToken);
        if (!tok) return;
        state.authToken = tok;
        const activeEmail = normalizeEmailInput(state.activeEmail) || OWNER_EMAIL;
        const activeName = cleanStr(state.activeDisplayName) || OWNER_DISPLAY_NAME;
        const activeTab = cleanStr(state.activeSheetTab) || 'CUENTAS ADMINISTRATIVAS';
        const keys = [FOTOS_SESSION_KEY, HIST_SESSION_KEY];
        for (let i = 0; i < keys.length; i++) {
            try {
                const raw = localStorage.getItem(keys[i]);
                const prev = raw ? (JSON.parse(raw) || {}) : {};
                if (prev.correo && normalizeEmailInput(prev.correo) !== activeEmail) continue;
                const nextObj = Object.assign({}, prev, {
                    correo: activeEmail,
                    nombre: prev.nombre || activeName,
                    sheetTab: prev.sheetTab || activeTab,
                    authToken: tok,
                    verifiedAt: Date.now()
                });
                delete nextObj.accessKey;
                localStorage.setItem(keys[i], JSON.stringify(nextObj));
            } catch (e) {}
        }
    }

    let _ownerTokenRenewPromise = null;

    async function sendRawWebAppPost(action, payloadObj, timeoutMs) {
        // P0-02: usar siempre CANONICAL_WEBAPP_URL para evitar desvío de credenciales/escrituras vía ?webapp= o localStorage
        const targetUrl = CANONICAL_WEBAPP_URL;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 22000) : null;
        try {
            const resp = await fetch(targetUrl, {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(Object.assign({}, payloadObj || {}, { action: action })),
                signal: controller ? controller.signal : undefined
            });
            if (!resp || !resp.ok) return { ok: false, unavailable: true };
            return (await resp.json()) || { ok: false, unavailable: true };
        } catch (err) {
            return { ok: false, unavailable: true };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    const FOTOS_PRESENCE_DEVICE_KEY = 'creata_inv_presence_dev_v1';
    let _fotosLastHeartbeatMs = 0;
    let _fotosPresenceTimer = null;

    function getFotosPresenceDeviceId() {
        try {
            let id = localStorage.getItem(FOTOS_PRESENCE_DEVICE_KEY);
            if (!id) {
                id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
                localStorage.setItem(FOTOS_PRESENCE_DEVICE_KEY, id);
            }
            return id;
        } catch (e) {
            return 'dev_mem_fotos';
        }
    }

    function sendFotosPresenceHeartbeat(forceNow, _isRetry) {
        if (!state.unlocked) return;
        const now = Date.now();
        if (!forceNow && (now - _fotosLastHeartbeatMs) < 45000) return;
        if (!forceNow && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const tok = cleanStr(state.authToken);
        const key = cleanStr(state.accessKey);
        if (!tok && !key) return;
        _fotosLastHeartbeatMs = now;
        const activeEmail = cleanStr(state.activeEmail) || OWNER_EMAIL;
        const activeName = cleanStr(state.activeDisplayName) || OWNER_DISPLAY_NAME;
        const payload = {
            authToken: tok,
            advisorEmail: activeEmail,
            correo: activeEmail,
            nombre: activeName,
            puesto: 'ADMINISTRADOR',
            sheetTab: cleanStr(state.activeSheetTab) || 'CUENTAS ADMINISTRATIVAS',
            erpStore: 'CEDIS',
            deviceId: getFotosPresenceDeviceId(),
            vista: 'fotos',
            view: 'fotos',
            page: 'fotos-productos'
        };
        if (!tok && key) payload.accessKey = key;
        sendRawWebAppPost('inv_presence_heartbeat', payload, 8000).then(async (hbRes) => {
            if (hbRes && hbRes.renewedAuthToken) {
                persistRefreshedOwnerToken(hbRes.renewedAuthToken);
            }
            if (!_isRetry && hbRes && !hbRes.ok && !hbRes.unavailable && (hbRes.authRequired || !hbRes.error) && key) {
                const freshTok = await renewOwnerAuthTokenSilently();
                if (freshTok) {
                    _fotosLastHeartbeatMs = 0;
                    sendFotosPresenceHeartbeat(true, true);
                }
            }
        }).catch(() => {});
    }

    function stopFotosPresenceHeartbeatLoop() {
        if (_fotosPresenceTimer) {
            clearInterval(_fotosPresenceTimer);
            _fotosPresenceTimer = null;
        }
    }

    function startFotosPresenceHeartbeatLoop() {
        stopFotosPresenceHeartbeatLoop();
        _fotosPresenceTimer = setInterval(() => {
            if (state.unlocked && isFotosFrameActive()) {
                sendFotosPresenceHeartbeat(false);
            }
        }, 60000);
    }

    async function renewOwnerAuthTokenSilently() {
        const key = cleanStr(state.accessKey);
        if (!key) return '';
        if (_ownerTokenRenewPromise) return _ownerTokenRenewPromise;
        const activeEmail = normalizeEmailInput(state.activeEmail) || OWNER_EMAIL;
        const activeTab = cleanStr(state.activeSheetTab) || 'CUENTAS ADMINISTRATIVAS';
        _ownerTokenRenewPromise = (async () => {
            try {
                const loginRes = await sendRawWebAppPost('inv_login', {
                    email: activeEmail,
                    accessKey: key,
                    sheetTab: activeTab
                }, 10000);
                const tok = extractAuthTokenFromLoginRes(loginRes);
                if (tok) {
                    persistRefreshedOwnerToken(tok);
                    return tok;
                }
                return '';
            } catch (e) {
                return '';
            } finally {
                _ownerTokenRenewPromise = null;
            }
        })();
        return _ownerTokenRenewPromise;
    }

    function isOwnerFotosProtectedAction(action) {
        return action === 'fotos_subir_list' ||
            action === 'fotos_subir_upload_inbox' ||
            action === 'fotos_subir_assign' ||
            action === 'fotos_direct_upload_assign' ||
            action === 'fotos_upload_visual_override' ||
            action === 'fotos_save_product_video' ||
            action === 'fotos_product_views' ||
            action === 'fotos_reorganize_from_sheets' ||
            action === 'inv_repair_photo_permissions' ||
            action === 'fotos_delete' ||
            action === 'fotos_subir_delete' ||
            action === 'fotos_sync_skus' ||
            action === 'inv_product_overrides_get' ||
            action === 'inv_product_override_save' ||
            action === 'inv_upload_product_photo' ||
            action === 'mcp_catalog_assets';
    }

    function isTransientLockError(res) {
        if (!res || res.ok || res.authRequired || res.rateLimited || res.forbidden || res.forbiddenFolder) return false;
        const msg = cleanStr(res.error).toLowerCase();
        return !!res.retryable || /candado|bloqueo|bloquear|lock|tiempo de espera.*candado|waitlock|otro proceso.*modificando/.test(msg);
    }

    function isRetryablePhotoWriteAction(action) {
        return action === 'fotos_upload_visual_override' ||
            action === 'fotos_save_product_video' ||
            action === 'fotos_product_views' ||
            action === 'fotos_direct_upload_assign' ||
            action === 'fotos_subir_assign' ||
            action === 'fotos_subir_upload_inbox' ||
            action === 'fotos_delete' ||
            action === 'fotos_subir_delete' ||
            action === 'inv_product_override_save' ||
            action === 'inv_upload_product_photo';
    }

    // P1-01: Cola FIFO estricta (concurrencia = 1) para escrituras de fotos en Drive/Sheets, evitando colisiones de ScriptLock en toques rápidos
    let _fotosWriteQueueTail = Promise.resolve();
    function enqueueFotosWriteTask(taskFn) {
        const next = _fotosWriteQueueTail.then(taskFn, taskFn);
        _fotosWriteQueueTail = next.then(() => undefined, () => undefined);
        return next;
    }

    async function executeCallWebAppPost(action, payloadObj, timeoutMs) {
        const isFotosAction = isOwnerFotosProtectedAction(action);
        if (isFotosAction && !cleanStr(state.authToken) && cleanStr(state.accessKey)) {
            const preRenewed = await renewOwnerAuthTokenSilently();
            if (preRenewed && payloadObj && typeof payloadObj === 'object') {
                payloadObj = Object.assign({}, payloadObj, { authToken: preRenewed });
            }
        }

        let activePayload = payloadObj;
        let res = await sendRawWebAppPost(action, activePayload, timeoutMs);
        if (res && res.renewedAuthToken) {
            persistRefreshedOwnerToken(res.renewedAuthToken);
        }

        if (res && res.rateLimited) {
            _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
            setFotosLiveStatus('syncing', 'Sincronizando...');
            return res;
        }

        if (isFotosAction && res && !res.ok && !res.unavailable && !res.rateLimited && !res.forbidden && !res.forbiddenFolder) {
            const isSilentGateReject = !cleanStr(res.error) || !!res.authRequired;
            if (isSilentGateReject) {
                if (cleanStr(state.accessKey)) {
                    const freshTok = await renewOwnerAuthTokenSilently();
                    if (freshTok) {
                        activePayload = Object.assign({}, activePayload || {}, { authToken: freshTok });
                        res = await sendRawWebAppPost(action, activePayload, timeoutMs);
                        if (res && res.renewedAuthToken) {
                            persistRefreshedOwnerToken(res.renewedAuthToken);
                        }
                        if (res && res.rateLimited) {
                            _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                            setFotosLiveStatus('syncing', 'Sincronizando...');
                            return res;
                        }
                    } else if (!cleanStr(res.error)) {
                        res = Object.assign({}, res, {
                            authRequired: true,
                            error: 'Sesión expirada. Ingresa tu contraseña para conectar con SUBIR PREN.'
                        });
                    }
                } else if (!cleanStr(res.error)) {
                    res = Object.assign({}, res, {
                        authRequired: true,
                        error: 'Sesión expirada. Ingresa tu contraseña para conectar con SUBIR PREN.'
                    });
                }
            }
        }

        if (isRetryablePhotoWriteAction(action) && isTransientLockError(res)) {
            const backoffs = [1500, 3200];
            for (let attempt = 0; attempt < backoffs.length; attempt++) {
                await new Promise((resolve) => setTimeout(resolve, backoffs[attempt]));
                if (cleanStr(state.authToken) && activePayload && typeof activePayload === 'object') {
                    activePayload = Object.assign({}, activePayload, { authToken: state.authToken });
                }
                res = await sendRawWebAppPost(action, activePayload, timeoutMs);
                if (res && res.renewedAuthToken) {
                    persistRefreshedOwnerToken(res.renewedAuthToken);
                }
                if (res && res.rateLimited) {
                    _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                    setFotosLiveStatus('syncing', 'Sincronizando...');
                    return res;
                }
                if (!isTransientLockError(res)) break;
            }
        }
        return res;
    }

    async function callWebAppPost(action, payloadObj, timeoutMs) {
        // fotos_subir_upload_inbox no muta Sheets; permitir paralelismo real (CONCURRENCY = 3) conservando reintentos
        if (isRetryablePhotoWriteAction(action) && action !== 'fotos_subir_upload_inbox') {
            return enqueueFotosWriteTask(() => executeCallWebAppPost(action, payloadObj, timeoutMs));
        }
        return executeCallWebAppPost(action, payloadObj, timeoutMs);
    }

    function buildOwnerAuthPayload() {
        const payload = {
            authToken: state.authToken || '',
            advisorEmail: cleanStr(state.activeEmail) || OWNER_EMAIL,
            sheetTab: cleanStr(state.activeSheetTab) || 'CUENTAS ADMINISTRATIVAS',
            deviceId: getFotosPresenceDeviceId(),
            inboxFolderId: SUBIR_FOLDER_ID
        };
        if (!state.authToken && state.accessKey) {
            payload.accessKey = state.accessKey;
        }
        return payload;
    }

    const COMPRAS_DATE_NOTICE = 'Solicitar información con compras';
    function isComprasManagedDateProvider(provRaw) {
        return /\b(?:SKANOR|BARSA)\b/i.test(cleanStr(provRaw));
    }

    window.configureMcpFotosConnection = async function (opts) {
        const cfg = (opts && typeof opts === 'object') ? opts : {};
        return callWebAppPost('mcp_configure_connection', Object.assign({}, buildOwnerAuthPayload(), cfg), 25000);
    };

    const MCP_PUBLIC_VISUAL_CATS_FOTOS = new Set(['portadas', 'tela_madera', 'telas', 'maderas', 'materiales']);

    async function fetchMcpPublicJsonFromWorker(pathAndQuery, timeoutMs) {
        if (typeof fetch !== 'function') return null;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
        const limitMs = Number(timeoutMs) > 0 ? Number(timeoutMs) : 9500;
        const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
        const timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (eAbort) {} }, limitMs) : null;
        try {
            const resp = await fetch(MCP_FOTOS_CLOUD_BASE_URL + pathAndQuery, {
                method: 'GET',
                mode: 'cors',
                cache: 'default',
                headers: { Accept: 'application/json' },
                signal: ctrl ? ctrl.signal : undefined
            });
            if (!resp || !resp.ok) return null;
            const data = await resp.json();
            return (data && data.ok === true) ? data : null;
        } catch (ePubWorker) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function fetchMcpPublicPhotosFromWorker(thumbWidth, timeoutMs) {
        const w = Math.max(100, Math.min(2200, Math.round(Number(thumbWidth) || 900)));
        const data = await fetchMcpPublicJsonFromWorker('/api/v1/public/photos?w=' + encodeURIComponent(String(w)), timeoutMs || 9500);
        if (!data || !data.bySku || typeof data.bySku !== 'object') return null;
        return data;
    }

    async function fetchMcpPublicAssetsFromWorker(category, page, pageSize, thumbWidth, timeoutMs) {
        const cat = String(category || '').trim().toLowerCase();
        if (!MCP_PUBLIC_VISUAL_CATS_FOTOS.has(cat)) return null;
        const p = Math.max(1, Math.round(Number(page) || 1));
        const ps = Math.max(1, Math.min(500, Math.round(Number(pageSize) || 200)));
        const w = Math.max(100, Math.min(2200, Math.round(Number(thumbWidth) || 900)));
        const qs = '?category=' + encodeURIComponent(cat) +
            '&page=' + encodeURIComponent(String(p)) +
            '&page_size=' + encodeURIComponent(String(ps)) +
            '&w=' + encodeURIComponent(String(w));
        const data = await fetchMcpPublicJsonFromWorker('/api/v1/public/assets' + qs, timeoutMs || 9500);
        if (!data || !Array.isArray(data.items)) return null;
        return data;
    }

    window.fetchMcpCatalogBatchInFotos = async function (skusList, thumbWidth) {
        const skus = Array.isArray(skusList) ? skusList : [];
        const w = Number(thumbWidth) > 0 ? Number(thumbWidth) : 900;
        if (skus.length === 0) {
            const pubRes = await fetchMcpPublicPhotosFromWorker(w, 9500);
            if (pubRes && pubRes.ok && pubRes.bySku) return pubRes;
        }
        return callWebAppPost('mcp_catalog_batch', Object.assign({}, buildOwnerAuthPayload(), {
            skus: skus,
            allWithPhotos: skus.length === 0,
            thumbWidth: w
        }), 45000);
    };

    const DELETED_QUEUE_TTL_MS = 24 * 60 * 60 * 1000;
    let _drainingDeletedQueue = false;

    function readDeletedQueue() {
        if (state.deletedQueue) return state.deletedQueue;
        try {
            const raw = localStorage.getItem(DELETED_QUEUE_STORAGE);
            if (!raw) {
                state.deletedQueue = { fileIds: {}, skus: {}, shortcutIds: {} };
                return state.deletedQueue;
            }
            const parsed = JSON.parse(raw);
            const rawFileIds = (parsed && typeof parsed.fileIds === 'object' && parsed.fileIds) ? parsed.fileIds : {};
            const rawSkus = (parsed && typeof parsed.skus === 'object' && parsed.skus) ? parsed.skus : {};
            const rawShortcutIds = (parsed && typeof parsed.shortcutIds === 'object' && parsed.shortcutIds) ? parsed.shortcutIds : {};
            const now = Date.now();
            const cleanFileIds = {};
            const cleanShortcutIds = {};
            let pruned = false;
            Object.keys(rawFileIds).forEach((fid) => {
                const entryVal = rawFileIds[fid];
                const ts = (entryVal && typeof entryVal === 'object') ? Number(entryVal.ts || 0) : Number(entryVal || 0);
                const scFromEntry = (entryVal && typeof entryVal === 'object') ? cleanStr(entryVal.shortcutId) : '';
                if (ts > 0 && (now - ts) > DELETED_QUEUE_TTL_MS) {
                    pruned = true;
                    return;
                }
                cleanFileIds[fid] = ts || now;
                const sc = cleanStr(rawShortcutIds[fid]) || scFromEntry;
                if (sc) cleanShortcutIds[fid] = sc;
            });
            state.deletedQueue = {
                fileIds: cleanFileIds,
                skus: rawSkus,
                shortcutIds: cleanShortcutIds
            };
            if (pruned) {
                try {
                    localStorage.setItem(DELETED_QUEUE_STORAGE, JSON.stringify(state.deletedQueue));
                } catch (eSavePrune) {}
            }
            return state.deletedQueue;
        } catch (e) {
            state.deletedQueue = { fileIds: {}, skus: {}, shortcutIds: {} };
            return state.deletedQueue;
        }
    }

    function writeDeletedQueue(qObj) {
        state.deletedQueue = {
            fileIds: (qObj && qObj.fileIds) || {},
            skus: (qObj && qObj.skus) || {},
            shortcutIds: (qObj && qObj.shortcutIds) || {}
        };
        try {
            localStorage.setItem(DELETED_QUEUE_STORAGE, JSON.stringify(state.deletedQueue));
        } catch (e) {}
    }

    function markDeletedInQueue(fileIdRaw, skuRaw, shortcutIdRaw) {
        const fid = cleanStr(fileIdRaw);
        const sku = cleanStr(skuRaw).toUpperCase();
        const scId = cleanStr(shortcutIdRaw);
        const q = readDeletedQueue();
        if (!q.shortcutIds) q.shortcutIds = {};
        if (fid) {
            q.fileIds[fid] = Date.now();
            if (scId) q.shortcutIds[fid] = scId;
        }
        if (sku) q.skus[sku] = fid || '1';
        writeDeletedQueue(q);
        invalidateLoadedPhotosCache();
    }

    function unmarkSkuDeletedInQueue(skuRaw, fileIdRaw) {
        const sku = cleanStr(skuRaw).toUpperCase();
        const fid = cleanStr(fileIdRaw);
        const q = readDeletedQueue();
        let changed = false;
        if (sku && q.skus[sku]) {
            delete q.skus[sku];
            changed = true;
        }
        if (fid && q.fileIds[fid]) {
            delete q.fileIds[fid];
            changed = true;
        }
        if (fid && q.shortcutIds && q.shortcutIds[fid]) {
            delete q.shortcutIds[fid];
            changed = true;
        }
        if (changed) {
            writeDeletedQueue(q);
            invalidateLoadedPhotosCache();
        }
    }

    function reconcileDeletedQueueWithLiveState(liveDriveFiles) {
        const q = readDeletedQueue();
        let changed = false;
        if (Array.isArray(liveDriveFiles)) {
            const liveIds = new Set();
            for (let i = 0; i < liveDriveFiles.length; i++) {
                const fid = cleanStr(liveDriveFiles[i] && liveDriveFiles[i].id);
                if (fid) liveIds.add(fid);
            }
            Object.keys(q.fileIds || {}).forEach((fid) => {
                if (!liveIds.has(fid)) {
                    delete q.fileIds[fid];
                    if (q.shortcutIds && q.shortcutIds[fid]) delete q.shortcutIds[fid];
                    changed = true;
                }
            });
        }
        if (state.productBySku && state.productBySku.size > 0) {
            Object.keys(q.skus || {}).forEach((sku) => {
                const prod = state.productBySku.get(sku);
                if (!prod || !cleanStr(prod.photoUrl)) {
                    delete q.skus[sku];
                    changed = true;
                }
            });
        }
        if (changed) {
            writeDeletedQueue(q);
            invalidateLoadedPhotosCache();
        }
    }

    async function drainPendingDeletedQueueAsync() {
        if (_drainingDeletedQueue) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (Date.now() < _inboxRateLimitBackoffUntilMs) return;
        const q = readDeletedQueue();
        const pendingSkus = Object.keys(q.skus || {});
        const pendingFileIds = Object.keys(q.fileIds || {});
        if (!pendingSkus.length && !pendingFileIds.length) return;

        _drainingDeletedQueue = true;
        try {
            for (let i = 0; i < pendingSkus.length; i++) {
                const sku = pendingSkus[i];
                const fid = cleanStr(q.skus[sku] === '1' ? '' : q.skus[sku]);
                const res = await callWebAppPost('fotos_delete', Object.assign({
                    sku: sku,
                    driveFileId: fid,
                    source: 'LOADED',
                    skipListReturn: true
                }, buildOwnerAuthPayload()), 25000);
                if (res && res.ok) {
                    if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                    unmarkSkuDeletedInQueue(sku, fid);
                } else if (res && (res.authRequired || res.rateLimited)) {
                    break;
                }
            }
            for (let j = 0; j < pendingFileIds.length; j++) {
                const fid = pendingFileIds[j];
                const curQ = readDeletedQueue();
                if (!curQ.fileIds[fid]) continue;
                const scId = cleanStr(curQ.shortcutIds && curQ.shortcutIds[fid]);
                const res = await callWebAppPost('fotos_delete', Object.assign({
                    driveFileId: fid,
                    shortcutId: scId,
                    source: 'INBOX',
                    skipListReturn: true
                }, buildOwnerAuthPayload()), 25000);
                if (res && res.ok) {
                    if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                    unmarkSkuDeletedInQueue('', fid);
                } else if (res && (res.authRequired || res.rateLimited)) {
                    break;
                }
            }
        } catch (eDrain) {
        } finally {
            _drainingDeletedQueue = false;
        }
    }

    function saveSavedOverridesNow() {
        try {
            const list = [];
            const slice = state.sessionSavedLogs.slice(0, 120);
            for (let i = 0; i < slice.length; i++) {
                const it = slice[i];
                if (!it || !it.sku) continue;
                let persistUrl = cleanStr(it.newUrl);
                if (persistUrl.indexOf('blob:') === 0) {
                    persistUrl = (it.localDataUrl && String(it.localDataUrl).indexOf('data:image/') === 0)
                        ? String(it.localDataUrl)
                        : '';
                }
                const fid = cleanStr(it.fileId);
                if (!persistUrl && fid.indexOf('local_') !== 0) continue;
                list.push({
                    sku: it.sku,
                    productName: it.productName || '',
                    rowNumber: it.rowNumber || '',
                    previousUrl: it.previousUrl || '',
                    newUrl: persistUrl,
                    fileId: fid,
                    fileName: it.fileName || '',
                    destFolderName: it.destFolderName || '',
                    destFolderUrl: it.destFolderUrl || '',
                    ts: it.ts || Date.now()
                });
            }
            try {
                localStorage.setItem(SAVED_OVERRIDES_STORAGE, JSON.stringify(list));
            } catch (eQuota) {
                const slimList = list.map((entry) => Object.assign({}, entry, {
                    newUrl: String(entry.newUrl || '').indexOf('data:image/') === 0 ? '' : entry.newUrl
                }));
                localStorage.setItem(SAVED_OVERRIDES_STORAGE, JSON.stringify(slimList));
            }
        } catch (e) {}
    }

    function hydrateSavedOverrides() {
        try {
            const raw = localStorage.getItem(SAVED_OVERRIDES_STORAGE);
            if (!raw) return;
            const list = JSON.parse(raw);
            if (!Array.isArray(list)) return;
            const delQueue = readDeletedQueue();
            const delSkus = delQueue.skus || {};
            const delFiles = delQueue.fileIds || {};
            const logs = [];
            const bySku = new Map();
            const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
            const now = Date.now();
            for (let i = 0; i < list.length; i++) {
                const it = list[i];
                if (!it || !it.sku) continue;
                const cleanUrl = cleanStr(it.newUrl);
                const fid = cleanStr(it.fileId || extractDriveFileId(cleanUrl));
                const isLocalPending = fid.indexOf('local_') === 0;
                if ((!cleanUrl || cleanUrl.indexOf('blob:') === 0) && !isLocalPending) continue;
                const sku = cleanStr(it.sku).toUpperCase();
                if (delSkus[sku] || (fid && delFiles[fid])) continue;
                if (it.ts && (now - Number(it.ts)) > maxAgeMs) continue;
                if (bySku.has(sku)) continue;
                const entry = {
                    sku: sku,
                    productName: cleanStr(it.productName),
                    rowNumber: it.rowNumber || '',
                    previousUrl: cleanStr(it.previousUrl),
                    newUrl: cleanUrl,
                    fileId: fid,
                    fileName: cleanStr(it.fileName),
                    destFolderName: cleanStr(it.destFolderName),
                    destFolderUrl: cleanStr(it.destFolderUrl),
                    localDataUrl: cleanUrl.indexOf('data:image/') === 0 ? cleanUrl : '',
                    ts: Number(it.ts) || now
                };
                bySku.set(sku, entry);
                logs.push(entry);
            }
            state.sessionSavedBySku = bySku;
            state.sessionSavedLogs = logs;
        } catch (e) {}
    }

    function invalidateLoadedPhotosCache() {
        state.cachedLoadedList = null;
    }

    let saveCacheTimer = null;
    let saveCacheIdleId = null;
    function scheduleSaveFastCache() {
        if (saveCacheTimer) clearTimeout(saveCacheTimer);
        if (saveCacheIdleId && typeof cancelIdleCallback === 'function') {
            try { cancelIdleCallback(saveCacheIdleId); } catch (e) {}
            saveCacheIdleId = null;
        }
        saveCacheTimer = setTimeout(function () {
            saveCacheTimer = null;
            if (typeof requestIdleCallback === 'function') {
                saveCacheIdleId = requestIdleCallback(function () {
                    saveCacheIdleId = null;
                    saveFastCacheNow();
                }, { timeout: 2000 });
            } else {
                saveFastCacheNow();
            }
        }, 1200);
    }

    function buildProductGroupKey(p) {
        if (!p) return '';
        const mo = normPlainCat(p.modelo || '');
        const tp = normPlainCat(p.tipo || '');
        if (!mo || mo.length < 3 || /^(ESTANDAR|PRODUCTO|ACCESORIO|ACCESORIOS|SIN|VARIOS)$/.test(mo)) return '';
        return (tp || p.destFolderId || 'GEN') + '::' + mo;
    }

    function rebuildSiblingVariantsIndex() {
        const byGrp = new Map();
        for (let i = 0; i < state.products.length; i++) {
            const p = state.products[i];
            const gk = buildProductGroupKey(p);
            p._groupKey = gk;
            if (!gk) continue;
            if (!byGrp.has(gk)) byGrp.set(gk, []);
            byGrp.get(gk).push(p);
        }
        state.siblingsByGroupKey = byGrp;
    }

    function saveFastCacheNow() {
        try {
            const compactProducts = new Array(state.products.length);
            for (let i = 0; i < state.products.length; i++) {
                const p = state.products[i];
                const persistPhotoUrl = (p.photoUrl && String(p.photoUrl).indexOf('blob:') === 0) ? '' : (p.photoUrl || '');
                compactProducts[i] = [
                    p.sku,
                    p.colBName,
                    p.displayName,
                    persistPhotoUrl,
                    p.rowNumber || 0,
                    p.inSheet1 ? 1 : 0,
                    p.inInv ? 1 : 0,
                    p.categoria,
                    p.tipo,
                    p.destFolderId,
                    p.modelo || '',
                    p.variante || '',
                    p.medidas || '',
                    p.acabado || '',
                    Array.isArray(p.st) ? p.st : emptyFotosStocks(),
                    p.precio || '',
                    p.fe || '',
                    p.tl || '',
                    p.ct || '',
                    p.md || '',
                    p.cm || '',
                    p.proveedor || ''
                ];
            }
            const compactInbox = state.rawInboxFromDrive.slice(0, 220).map((f) => ({
                id: f.id,
                name: f.name,
                mimeType: f.mimeType || '',
                kind: f.kind || '',
                ext: f.ext || '',
                shortcutId: f.shortcutId || '',
                skuOrigin: f.skuOrigin || '',
                sizeBytes: f.sizeBytes || f.size || 0,
                updatedAt: f.updatedAt || '',
                url: f.url || f.viewUrl || '',
                viewUrl: f.viewUrl || f.url || '',
                downloadUrl: f.downloadUrl || '',
                subfolder: f.subfolder || ''
            }));
            const compactFn = state.fotosNuevasSheetItems.slice(0, 220).map((f) => ({
                id: f.id,
                name: f.name,
                skuOrigin: f.skuOrigin || '',
                updatedAt: f.updatedAt || '',
                viewUrl: f.viewUrl || ''
            }));
            localStorage.setItem(FAST_CACHE_STORAGE, JSON.stringify({
                ts: Date.now(),
                rev: cleanStr(state.inboxRev),
                p: compactProducts,
                inb: compactInbox,
                fn: compactFn,
                lfn: (state.loadedFileNamesById && typeof state.loadedFileNamesById === 'object') ? state.loadedFileNamesById : {}
            }));
        } catch (e) {}
    }

    function hydrateFromFastCache() {
        try {
            localStorage.removeItem('creata_fotos_fast_cache_v2');
            localStorage.removeItem('creata_fotos_fast_cache_v3');
            localStorage.removeItem('creata_fotos_fast_cache_v4');
            localStorage.removeItem('creata_fotos_fast_cache_v5');
            const raw = localStorage.getItem(FAST_CACHE_STORAGE);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && cleanStr(parsed.rev) && !cleanStr(state.inboxRev)) {
                state.inboxRev = cleanStr(parsed.rev);
            }
            if (!parsed || !Array.isArray(parsed.p) || !parsed.p.length) return false;

            const delQueue = readDeletedQueue();
            const delSkus = delQueue.skus || {};
            const delFiles = delQueue.fileIds || {};

            const list = [];
            const bySku = new Map();
            const byNormName = new Map();

            for (let i = 0; i < parsed.p.length; i++) {
                const r = parsed.p[i];
                if (!Array.isArray(r) || !r[0]) continue;
                const sku = String(r[0]);
                const colBName = String(r[1] || '');
                const displayName = String(r[2] || '—');
                let photoUrl = String(r[3] || '');
                let photoFileId = extractDriveFileId(photoUrl);
                const savedOv = state.sessionSavedBySku.get(sku);
                if (savedOv && savedOv.newUrl) {
                    const savedFid = savedOv.fileId || extractDriveFileId(savedOv.newUrl);
                    const prevFid = extractDriveFileId(savedOv.previousUrl);
                    if (!photoFileId || photoFileId === savedFid || photoFileId === prevFid) {
                        photoUrl = savedOv.newUrl;
                        photoFileId = savedFid;
                    }
                }
                if (delSkus[sku] || (photoFileId && delFiles[photoFileId])) {
                    photoUrl = '';
                    photoFileId = '';
                }
                const destId = String(r[9] || '');
                const destMeta = DEST_FOLDER_BY_ID.get(destId) || CATEGORIAS_DEST_FOLDERS[9];
                const modelo = String(r[10] || '');
                const variante = String(r[11] || '');
                const medidas = String(r[12] || '');
                const acabado = String(r[13] || '');
                const hasStocksTuple = Array.isArray(r[14]);
                const st = normalizeStocksArray(r[14]);
                const totals = computeStockTotals(st);
                const locMeta = buildActiveLocationsMeta(st);
                const precio = formatListPriceText(r[15]);
                const fe = cleanStr(r[16]);
                const tl = cleanStr(r[17]);
                const ct = cleanStr(r[18]);
                const md = cleanStr(r[19]);
                const cm = cleanStr(r[20]);
                const proveedor = cleanStr(r[21]);
                const searchSkuNorm = normalizeSearchText(sku);
                const dispNorm = normalizeSearchText(displayName);
                const cleanCat = cleanCategoryForPhotoSearch(r[7] || '', r[8] || '', displayName + ' ' + colBName);
                const searchNameNorm = normalizeSearchText(
                    displayName + ' ' + colBName + ' ' + cleanCat + ' ' + (r[8] || '') + ' ' +
                    modelo + ' ' + variante + ' ' + medidas + ' ' + acabado + ' ' + destMeta.name + ' ' + locMeta.locSearchTokens
                );
                const item = {
                    sku: sku,
                    colBName: colBName,
                    displayName: displayName,
                    photoUrl: photoUrl,
                    photoFileId: photoFileId,
                    rowNumber: (savedOv && savedOv.rowNumber && savedOv.rowNumber !== '...') ? savedOv.rowNumber : (r[4] || null),
                    inSheet1: !!(r[5] || (savedOv && savedOv.newUrl)),
                    inInv: !!r[6],
                    categoria: String(r[7] || ''),
                    tipo: String(r[8] || ''),
                    modelo: modelo,
                    variante: variante,
                    tl: tl,
                    ct: ct,
                    md: md,
                    cm: cm,
                    proveedor: proveedor,
                    medidas: medidas,
                    acabado: acabado,
                    st: st,
                    hasStocksLoaded: hasStocksTuple,
                    totalBodegaPiso: totals.totalBodegaPiso,
                    lpptStock: totals.lpptStock,
                    locSummary: locMeta.locSummary,
                    precio: precio,
                    fe: fe,
                    destFolderId: destMeta.id,
                    destFolderName: destMeta.name,
                    searchSkuNorm: searchSkuNorm,
                    searchNameNorm: searchNameNorm,
                    searchNorm: (searchSkuNorm + ' ' + searchNameNorm).trim()
                };
                list.push(item);
                bySku.set(sku, item);
                if (dispNorm && dispNorm.length >= 5 && !byNormName.has(dispNorm)) {
                    byNormName.set(dispNorm, sku);
                }
            }

            state.products = list;
            state.productBySku = bySku;
            state.productByNormName = byNormName;
            if (list.length > 0 && Number(parsed.ts || 0) > 0) {
                _lastCatalogLoadedAtMs = Number(parsed.ts);
            }
            if (parsed.lfn && typeof parsed.lfn === 'object' && !Array.isArray(parsed.lfn)) {
                state.loadedFileNamesById = Object.assign({}, parsed.lfn, state.loadedFileNamesById || {});
            }
            rebuildSiblingVariantsIndex();
            rebuildSkuSuggestionIndex();
            state.fotosNuevasSheetItems = Array.isArray(parsed.fn) ? parsed.fn : [];
            state.rawInboxFromDrive = Array.isArray(parsed.inb) ? parsed.inb : [];
            state.inboxFiles = filterAndMergeInboxFiles(state.rawInboxFromDrive);
            invalidateLoadedPhotosCache();
            return true;
        } catch (e) {
            return false;
        }
    }

    function setGateMessage(msg, tone) {
        const box = document.getElementById('privateGateMsg');
        if (!box) return;
        if (!msg) {
            box.textContent = '';
            box.className = 'gate-feedback hidden';
            return;
        }
        box.textContent = msg;
        box.className = 'gate-feedback ' + (tone === 'warn' ? 'is-warn' : 'is-error');
    }

    function checkExistingFotosOwnerSession() {
        // Programa PC: traer la sesión compartida de otras ventanas/.exe para no pedir clave otra vez
        try {
            const br = (window.creataNative || (window.top && window.top.creataNative) || null);
            if (br && br.isDesktopApp && typeof br.readSharedAuthSync === 'function') {
                const v = br.readSharedAuthSync();
                if (v && !v.explicitLogout && v.items) {
                    ['creata_private_kevin_fotos_v1', 'creata_private_kevin_hist_v1', 'creata_inv_advisor_session_v1', 'creata_app4_pilot_session_v1', 'creata_inv_presence_dev_v1'].forEach((k) => {
                        if (typeof v.items[k] === 'string' && v.items[k] && !localStorage.getItem(k)) localStorage.setItem(k, v.items[k]);
                    });
                }
            }
        } catch (eVaultF) {}
        try {
            if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(MANUAL_LOCK_FLAG) === '1') {
                return { valid: false, otherEmail: '', needsReauth: false };
            }
            // P0-07: limpiar cualquier clave en texto plano heredada de versiones anteriores
            localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            }
        } catch (e) {}

        const candidateKeys = [FOTOS_SESSION_KEY, HIST_SESSION_KEY, INV_SESSION_KEY, 'creata_app4_pilot_session_v1'];
        let matchedOwner = false;
        let matchedEmail = OWNER_EMAIL;
        let matchedName = OWNER_DISPLAY_NAME;
        let matchedSheetTab = 'CUENTAS ADMINISTRATIVAS';
        let bestToken = '';
        let otherInvEmail = '';

        for (let i = 0; i < candidateKeys.length; i++) {
            try {
                const raw = localStorage.getItem(candidateKeys[i]);
                if (!raw) continue;
                const parsed = JSON.parse(raw);
                if (!parsed) continue;
                // Purgar accessKey si quedara de una sesión antigua
                if (parsed.accessKey) {
                    try {
                        const cleaned = Object.assign({}, parsed);
                        delete cleaned.accessKey;
                        localStorage.setItem(candidateKeys[i], JSON.stringify(cleaned));
                    } catch (eStrip) {}
                }
                const inner = (parsed.invSession && typeof parsed.invSession === 'object') ? parsed.invSession : parsed;
                const email = normalizeEmailInput(inner.correo || parsed.correo);
                const perms = (inner.adminPermissions && typeof inner.adminPermissions === 'object')
                    ? inner.adminPermissions
                    : ((parsed.adminPermissions && typeof parsed.adminPermissions === 'object') ? parsed.adminPermissions : null);
                const isAdminFlag = Boolean(inner.isAdmin === true || parsed.isAdmin === true || parsed.role === 'owner');
                const isKevinAllowed = (email === OWNER_EMAIL && !(perms && perms.fotosApp === false));
                const isPermittedAdmin = Boolean(isAdminFlag && perms && perms.fotosApp === true);
                if (!isKevinAllowed && !isPermittedAdmin) {
                    if (email && candidateKeys[i] === INV_SESSION_KEY) {
                        otherInvEmail = email;
                    }
                    continue;
                }
                if (!parsed.mustChangeKey && !inner.mustChangeKey) {
                    matchedOwner = true;
                    if (email) matchedEmail = email;
                    if (cleanStr(inner.nombre || parsed.nombre)) matchedName = cleanStr(inner.nombre || parsed.nombre);
                    if (cleanStr(inner.sheetTab || parsed.sheetTab)) matchedSheetTab = cleanStr(inner.sheetTab || parsed.sheetTab);
                    const tok = cleanStr(inner.authToken || parsed.authToken);
                    if (tok && !bestToken) bestToken = tok;
                }
            } catch (e) {}
        }

        if (matchedOwner) {
            if (bestToken) {
                return {
                    valid: true,
                    authToken: bestToken,
                    accessKey: '',
                    email: matchedEmail,
                    nombre: matchedName,
                    sheetTab: matchedSheetTab
                };
            }
            return { valid: false, otherEmail: '', needsReauth: true };
        }
        if (otherInvEmail) {
            return { valid: false, otherEmail: otherInvEmail, needsReauth: false };
        }

        return { valid: false, otherEmail: '', needsReauth: false };
    }

    function unlockFotosPortal() {
        state.unlocked = true;
        try {
            if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(MANUAL_LOCK_FLAG);
        } catch (e) {}

        const gate = document.getElementById('privateGateBackdrop');
        const shell = document.getElementById('privateAppShell');
        if (gate) gate.classList.add('hidden');
        if (shell) shell.classList.remove('hidden');

        if (state.products.length > 0) {
            if (!_fotosUiCheckpointRestoredOnce) {
                restoreFotosUiCheckpointOnce();
            } else {
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
            }
        }
        renderSessionHistoryLog();
        hydrateOfflinePendingPhotos();

        sendFotosPresenceHeartbeat(true);
        startFotosPresenceHeartbeatLoop();
        startFotosLiveAutoSync();

        _lastLiveVisibilitySyncMs = Date.now();
        window.refreshAllPhotoWorkspace(false);
        if (typeof hydrateAllMcpTaxonomyCategoriesInFotos === 'function') {
            hydrateAllMcpTaxonomyCategoriesInFotos(true);
        }
    }

    window.lockFotosPortal = function (opts) {
        const isAutoAuthErr = Boolean(opts && opts.fromAuthError);
        if (isAutoAuthErr) {
            // Si otra pestaña ya renovó el token en localStorage, adoptarlo sin expulsar al usuario
            const fresh = checkExistingFotosOwnerSession();
            if (fresh && fresh.valid && fresh.authToken && fresh.authToken !== state.authToken) {
                state.authToken = fresh.authToken;
                state.activeEmail = fresh.email || state.activeEmail || OWNER_EMAIL;
                state.activeDisplayName = fresh.nombre || state.activeDisplayName || OWNER_DISPLAY_NAME;
                state.activeSheetTab = fresh.sheetTab || state.activeSheetTab || 'CUENTAS ADMINISTRATIVAS';
                return;
            }
        }
        state.unlocked = false;
        stopFotosPresenceHeartbeatLoop();
        stopFotosLiveAutoSync();
        state.authToken = '';
        state.accessKey = '';
        if (typeof window.closePhotoLightbox === 'function') window.closePhotoLightbox();
        if (typeof window.closeFotosInstallModal === 'function') window.closeFotosInstallModal();
        if (_fotosBackNav && typeof _fotosBackNav.resetToBase === 'function') {
            _fotosBackNav.resetToBase();
        }
        try {
            // P0-07: purgar todas las sesiones hermanas y secretos al cerrar sesión
            localStorage.removeItem(FOTOS_SESSION_KEY);
            localStorage.removeItem('creata_private_kevin_panel_v1');
            localStorage.removeItem(HIST_SESSION_KEY);
            localStorage.removeItem(INV_SESSION_KEY);
            localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            localStorage.removeItem(PENDING_KEYS_STORAGE);
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
                if (!isAutoAuthErr) {
                    sessionStorage.setItem(MANUAL_LOCK_FLAG, '1');
                }
            }
        } catch (e) {}

        const gate = document.getElementById('privateGateBackdrop');
        const shell = document.getElementById('privateAppShell');
        const pwdInp = document.getElementById('ownerPasswordInput');
        if (pwdInp) pwdInp.value = '';
        setGateMessage('', '');
        if (shell) shell.classList.add('hidden');
        if (gate) gate.classList.remove('hidden');
        if (pwdInp) setTimeout(() => pwdInp.focus(), 60);
    };

    window.toggleOwnerFotosPwd = function () {
        const inp = document.getElementById('ownerPasswordInput');
        const btn = document.getElementById('btnToggleOwnerPwd');
        if (!inp) return;
        const hiddenNow = inp.type === 'password';
        inp.type = hiddenNow ? 'text' : 'password';
        if (btn) btn.textContent = hiddenNow ? 'Ocultar' : 'Ver';
    };

    window.submitOwnerFotosLogin = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        const emailInp = document.getElementById('ownerEmailInput');
        const pwdInp = document.getElementById('ownerPasswordInput');
        const submitBtn = document.getElementById('btnOwnerLoginSubmit');

        const typedEmail = normalizeEmailInput(emailInp ? emailInp.value : OWNER_EMAIL);
        const typedKey = cleanStr(pwdInp ? pwdInp.value : '');

        if (!typedEmail || typedEmail.indexOf('@') === -1) {
            setGateMessage('Ingresa un correo electrónico válido.', 'error');
            return;
        }
        if (!typedKey) {
            setGateMessage('Ingresa tu contraseña.', 'error');
            return;
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Entrando...';
        }
        setGateMessage('', '');

        try {
            // P0-01 / P1-10: autenticar siempre contra Apps Script (sin fallback público de contraseñas vía GViz)
            const cloudRes = await callWebAppPost('inv_login', {
                email: typedEmail,
                accessKey: typedKey,
                sheetTab: 'CUENTAS ADMINISTRATIVAS'
            }, 12000);

            if (!cloudRes || cloudRes.unavailable) {
                setGateMessage('Sin conexión con el servidor de autenticación. Intenta de nuevo en unos segundos.', 'error');
                return;
            }
            if (!cloudRes.ok) {
                setGateMessage(cloudRes.error || 'Correo o contraseña incorrectos.', 'error');
                return;
            }

            const usr = cloudRes.user || cloudRes.advisor || {};
            const perms = (usr.adminPermissions && typeof usr.adminPermissions === 'object') ? usr.adminPermissions : null;
            const resolvedEmail = normalizeEmailInput(usr.correo || typedEmail);
            const isKevinAllowed = (resolvedEmail === OWNER_EMAIL && !(perms && perms.fotosApp === false));
            const isPermittedAdmin = Boolean(usr.isAdmin === true && perms && perms.fotosApp === true);
            if (!isKevinAllowed && !isPermittedAdmin) {
                setGateMessage('Esta cuenta no tiene permiso VER_FOTOS_APP activo en CUENTAS ADMINISTRATIVAS.', 'error');
                return;
            }

            const issuedToken = extractAuthTokenFromLoginRes(cloudRes);
            if (!issuedToken) {
                setGateMessage('El servidor no emitió un token de sesión válido. Intenta de nuevo.', 'error');
                return;
            }

            const resolvedName = cleanStr(usr.nombre) || (resolvedEmail === OWNER_EMAIL ? OWNER_DISPLAY_NAME : resolvedEmail);
            const resolvedTab = cleanStr(usr.sheetTab) || 'CUENTAS ADMINISTRATIVAS';

            if (usr.mustChangeKey) {
                window._fotosPendingKeyUpgrade = {
                    correo: resolvedEmail,
                    nombre: resolvedName,
                    sheetTab: resolvedTab,
                    perms: perms || undefined,
                    currentKey: typedKey,
                    authToken: issuedToken
                };
                if (pwdInp) pwdInp.value = '';
                const loginForm = document.getElementById('ownerLoginForm');
                const newKeyForm = document.getElementById('ownerNewKeyForm');
                if (loginForm) loginForm.classList.add('hidden');
                if (newKeyForm) newKeyForm.classList.remove('hidden');
                const nkInp = document.getElementById('ownerNewKeyInput');
                if (nkInp) setTimeout(() => nkInp.focus(), 60);
                return;
            }

            state.authToken = issuedToken;
            state.accessKey = '';
            state.activeEmail = resolvedEmail;
            state.activeDisplayName = resolvedName;
            state.activeSheetTab = resolvedTab;

            // P0-07: guardar únicamente token HMAC firmado (nunca contraseñas en texto plano)
            const payloadObj = {
                correo: resolvedEmail,
                nombre: resolvedName,
                sheetTab: resolvedTab,
                branchLabel: resolvedTab,
                isAdmin: true,
                adminPermissions: perms || undefined,
                authToken: issuedToken,
                verifiedAt: Date.now()
            };
            const payload = JSON.stringify(payloadObj);
            try {
                localStorage.setItem(FOTOS_SESSION_KEY, payload);
                localStorage.setItem(HIST_SESSION_KEY, payload);
                localStorage.setItem(INV_SESSION_KEY, payload);
                localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
                if (typeof sessionStorage !== 'undefined') {
                    sessionStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
                }
            } catch (e) {}
            if (pwdInp) pwdInp.value = '';
            unlockFotosPortal();
            syncFotosBackNav('unlock');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Entrar';
            }
        }
    };

    window.submitOwnerFotosNewKey = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        const pend = window._fotosPendingKeyUpgrade;
        if (!pend) return;
        const nkEl = document.getElementById('ownerNewKeyInput');
        const ckEl = document.getElementById('ownerConfirmKeyInput');
        const msgEl = document.getElementById('ownerNewKeyMsg');
        const saveBtn = document.getElementById('btnOwnerSaveNewKey');
        const newKey = cleanStr(nkEl ? nkEl.value : '');
        const confKey = cleanStr(ckEl ? ckEl.value : '');
        const setMsg = (m) => { if (msgEl) { msgEl.textContent = m; msgEl.classList.remove('hidden'); } };

        if (newKey.length < 4) { setMsg('La nueva contraseña debe tener mínimo 4 caracteres.'); return; }
        if (newKey !== confKey) { setMsg('Las contraseñas no coinciden.'); return; }
        if (pend.currentKey && newKey === pend.currentKey) { setMsg('Elige una contraseña diferente a la temporal.'); return; }

        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Guardando...'; }
        try {
            const res = await callWebAppPost('inv_update_key', {
                email: pend.correo,
                currentKey: pend.currentKey || '',
                newKey: newKey,
                sheetTab: pend.sheetTab,
                authToken: pend.authToken || ''
            }, 20000);
            if (!res || !res.ok) {
                setMsg((res && res.error) || 'No se pudo guardar la nueva contraseña. Intenta de nuevo.');
                return;
            }
            const finalTok = cleanStr(res.authToken || pend.authToken);
            state.authToken = finalTok;
            state.accessKey = '';
            state.activeEmail = pend.correo;
            state.activeDisplayName = pend.nombre;
            state.activeSheetTab = pend.sheetTab;
            const payload = JSON.stringify({
                correo: pend.correo,
                nombre: pend.nombre,
                sheetTab: pend.sheetTab,
                branchLabel: pend.sheetTab,
                isAdmin: true,
                adminPermissions: pend.perms,
                authToken: finalTok,
                verifiedAt: Date.now()
            });
            try {
                localStorage.setItem(FOTOS_SESSION_KEY, payload);
                localStorage.setItem(HIST_SESSION_KEY, payload);
                localStorage.setItem(INV_SESSION_KEY, payload);
            } catch (e) {}
            window._fotosPendingKeyUpgrade = null;
            if (nkEl) nkEl.value = '';
            if (ckEl) ckEl.value = '';
            const loginForm = document.getElementById('ownerLoginForm');
            const newKeyForm = document.getElementById('ownerNewKeyForm');
            if (newKeyForm) newKeyForm.classList.add('hidden');
            if (loginForm) loginForm.classList.remove('hidden');
            unlockFotosPortal();
            syncFotosBackNav('unlock');
        } finally {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Guardar nueva contraseña'; }
        }
    };

    const NON_SKU_GENERIC_WORDS = new Set([
        'SILLA', 'SILLAS', 'SILLON', 'SILLONES', 'MESA', 'MESAS', 'SALA', 'SALAS', 'SOFA', 'SOFAS',
        'CAMA', 'CAMAS', 'BURO', 'BUROS', 'COMODA', 'COMODAS', 'ESPEJO', 'ESPEJOS', 'TAPETE', 'TAPETES',
        'LAMPARA', 'LAMPARAS', 'CUADRO', 'CUADROS', 'BANCO', 'BANCOS', 'BANCA', 'BANCAS', 'BUFETERA',
        'BUFETERO', 'CREDENZA', 'LIBRERO', 'ESCRITORIO', 'CABECERA', 'COLCHON', 'TABURETE', 'OTTOMAN',
        'PAROTA', 'TABACO', 'CLARO', 'OSCURO', 'NATURAL', 'NOGAL', 'ENCINO', 'TECA', 'ROBLE', 'TZALAM',
        'IVORY', 'SOUL', 'LINEN', 'COTTON', 'SAND', 'CREAM', 'BEIGE', 'GRIS', 'BLANCO', 'NEGRO',
        'FOTO', 'FOTOS', 'IMAGE', 'WHATSAPP', 'COPIA', 'NUEVA', 'NUEVO'
    ]);

    function extractExplicitSkuFromFileName(fileName) {
        const base = cleanStr(fileName).replace(/\.[a-zA-Z0-9]{2,5}$/, '').trim();
        if (!base || !state.productBySku.size) return '';
        const upperBase = base.toUpperCase();
        if (state.productBySku.has(upperBase)) return upperBase;

        const firstWord = cleanStr(upperBase.split(/\s+/)[0]);
        if (firstWord.length >= 3 && !NON_SKU_GENERIC_WORDS.has(firstWord) && state.productBySku.has(firstWord)) {
            return firstWord;
        }

        const firstPart = cleanStr(upperBase.split(/[\s_\-]+/)[0]);
        if (firstPart.length >= 3 && !NON_SKU_GENERIC_WORDS.has(firstPart) && state.productBySku.has(firstPart)) {
            return firstPart;
        }

        const tokens = upperBase.split(/[^A-Z0-9]+/);
        for (let i = 0; i < tokens.length; i++) {
            const t = tokens[i];
            if (t.length >= 4 && !NON_SKU_GENERIC_WORDS.has(t) && state.productBySku.has(t)) return t;
        }
        return '';
    }

    const GENERIC_CAMERA_FILENAME_RE = /^(?:whatsapp\s+(?:image|video|photo|audio)\b|screenshot\b|screen\s*shot\b|captura(?:\s+de\s+pantalla)?\b|(?:img|dsc|dscn|dscf|pxl|mvimg|dcim|gopr|dji|mvi|vid|mov|pic|photo|image|foto|camera)[\s_\-]*\d|(?:image|photo|foto|img|dsc|pxl|screenshot|captura)$)/i;
    const SKU_SUGGEST_STOPWORDS = new Set([
        'de', 'del', 'la', 'el', 'los', 'las', 'con', 'en', 'por', 'para', 'y',
        'at', 'am', 'pm', 'copia', 'copy', 'edit',
        'img', 'dsc', 'pxl', 'foto', 'fotos', 'photo', 'whatsapp', 'image',
        'screenshot', 'captura', 'pantalla', 'jpeg', 'jpg', 'png', 'webp', 'heic', 'heif'
    ]);

    let _skuSuggestWordMap = null;
    let _skuSuggestIndexProductsRef = null;
    let _skuSuggestIndexLen = -1;
    let _skuSuggestCatalogVersion = 0;
    let _skuSuggestVisitSeq = 0;
    const _skuSuggestMemoCache = new Map();

    function invalidateSkuSuggestionIndex() {
        _skuSuggestWordMap = null;
        _skuSuggestIndexProductsRef = null;
        _skuSuggestIndexLen = -1;
        _skuSuggestCatalogVersion++;
        _skuSuggestMemoCache.clear();
    }

    function rebuildSkuSuggestionIndex() {
        const wordMap = new Map();
        const products = Array.isArray(state.products) ? state.products : [];
        for (let i = 0; i < products.length; i++) {
            const p = products[i];
            if (!p) continue;
            const pNorm = normalizeSearchText((p.displayName || '') + ' ' + (p.colBName || '') + ' ' + (p.tipo || '')).replace(/[^a-z0-9]+/g, ' ').trim();
            if (!pNorm) {
                p._nameWordSet = null;
                p._hasSilla = false;
                p._hasSillon = false;
                p._sugVisitId = 0;
                continue;
            }
            const wordsArr = pNorm.split(/\s+/).filter(Boolean);
            const wordSet = new Set(wordsArr);
            p._nameWordSet = wordSet;
            p._hasSilla = wordSet.has('silla') || wordSet.has('sillas');
            p._hasSillon = wordSet.has('sillon') || wordSet.has('sillones');
            p._sugVisitId = 0;
            wordSet.forEach((w) => {
                if (w.length < 2) return;
                let bucket = wordMap.get(w);
                if (!bucket) {
                    bucket = [];
                    wordMap.set(w, bucket);
                }
                bucket.push(p);
            });
        }
        _skuSuggestWordMap = wordMap;
        _skuSuggestIndexProductsRef = state.products;
        _skuSuggestIndexLen = products.length;
        _skuSuggestCatalogVersion++;
        _skuSuggestMemoCache.clear();
    }

    function ensureSkuSuggestionIndex() {
        const curLen = Array.isArray(state.products) ? state.products.length : 0;
        if (!_skuSuggestWordMap || _skuSuggestIndexProductsRef !== state.products || _skuSuggestIndexLen !== curLen) {
            rebuildSkuSuggestionIndex();
        }
    }

    function findSuggestedSkuForFileName(fileName) {
        const base = cleanStr(fileName).replace(/\.[a-zA-Z0-9]{2,5}$/, '').trim();
        if (!base || !state.productBySku.size) return '';

        ensureSkuSuggestionIndex();
        const memoKey = _skuSuggestCatalogVersion + '\0' + base.toLowerCase();
        if (_skuSuggestMemoCache.has(memoKey)) {
            return _skuSuggestMemoCache.get(memoKey);
        }
        const storeMemo = (val) => {
            if (_skuSuggestMemoCache.size >= 4000) _skuSuggestMemoCache.clear();
            _skuSuggestMemoCache.set(memoKey, val);
            return val;
        };

        const explicitSku = extractExplicitSkuFromFileName(fileName);
        if (explicitSku) return storeMemo(explicitSku);

        if (GENERIC_CAMERA_FILENAME_RE.test(base)) {
            return storeMemo('');
        }

        const normBase = normalizeSearchText(base).replace(/[^a-z0-9]+/g, ' ').trim();
        if (!normBase) return storeMemo('');
        if (normBase.length >= 5 && state.productByNormName.has(normBase)) {
            return storeMemo(state.productByNormName.get(normBase) || '');
        }

        const rawTokens = normBase.split(/\s+/);
        const fileWords = [];
        let hasAlphaWord = false;
        for (let i = 0; i < rawTokens.length; i++) {
            const w = rawTokens[i];
            if (w.length < 2 || SKU_SUGGEST_STOPWORDS.has(w)) continue;
            if (/^\d+$/.test(w)) continue;
            if (/[a-z]/.test(w)) hasAlphaWord = true;
            fileWords.push(w);
        }
        if (fileWords.length < 2 || !hasAlphaWord) return storeMemo('');

        const fileHasSilla = fileWords.some((w) => w === 'silla' || w === 'sillas');
        const fileHasSillon = fileWords.some((w) => w === 'sillon' || w === 'sillones');

        // Principio del palomar: para coincidir >= fileWords.length - 1 palabras,
        // todo candidato válido debe aparecer en al menos una de las 2 listas invertidas más cortas.
        const wordMap = _skuSuggestWordMap;
        let idxA = 0;
        let lenA = (wordMap.get(fileWords[0]) || []).length;
        let idxB = 1;
        let lenB = (wordMap.get(fileWords[1]) || []).length;
        if (lenB < lenA) {
            idxA = 1; lenA = lenB;
            idxB = 0; lenB = (wordMap.get(fileWords[0]) || []).length;
        }
        for (let k = 2; k < fileWords.length; k++) {
            const bLen = (wordMap.get(fileWords[k]) || []).length;
            if (bLen < lenA) {
                idxB = idxA; lenB = lenA;
                idxA = k; lenA = bLen;
            } else if (bLen < lenB) {
                idxB = k; lenB = bLen;
            }
        }

        const bucketA = wordMap.get(fileWords[idxA]) || [];
        const bucketB = wordMap.get(fileWords[idxB]) || [];
        if (bucketA.length === 0 && bucketB.length === 0) {
            return storeMemo('');
        }

        const minMatched = Math.max(2, fileWords.length - 1);
        const visitTag = ++_skuSuggestVisitSeq;
        let bestSku = '';
        let bestScore = 0;
        let tied = false;

        const scoreBucket = (bucket) => {
            for (let i = 0; i < bucket.length; i++) {
                const p = bucket[i];
                if (!p || p._sugVisitId === visitTag) continue;
                p._sugVisitId = visitTag;
                const pWords = p._nameWordSet;
                if (!pWords) continue;

                if (fileHasSilla && !fileHasSillon && (!p._hasSilla || p._hasSillon)) continue;
                if (fileHasSillon && !fileHasSilla && (!p._hasSillon || p._hasSilla)) continue;

                let matched = 0;
                for (let w = 0; w < fileWords.length; w++) {
                    if (pWords.has(fileWords[w])) matched++;
                }
                if (matched < minMatched) continue;

                const score = (matched * 10) - Math.abs(pWords.size - fileWords.length) + (p.inInv ? 2 : 0);
                if (score > bestScore) {
                    bestScore = score;
                    bestSku = p.sku;
                    tied = false;
                } else if (score === bestScore && bestSku !== p.sku) {
                    tied = true;
                }
            }
        };

        scoreBucket(bucketA);
        if (bucketB !== bucketA) scoreBucket(bucketB);

        return storeMemo((!tied && bestScore >= 18) ? bestSku : '');
    }

    const MAX_INBOX_DOCUMENT_BYTES = 15 * 1024 * 1024;
    const ACCEPTED_DOC_EXT_RE = /\.(pdf|docx?|xlsx?|csv|txt|pptx?|zip)$/i;
    const ACCEPTED_DOC_MIME_SET = new Set([
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/csv',
        'application/csv',
        'text/plain',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed'
    ]);

    function getFileExtensionLower(nameOrPath) {
        const s = cleanStr(nameOrPath).toLowerCase();
        const m = s.match(/\.([a-z0-9]{1,8})$/);
        return m ? m[1] : '';
    }

    function isAcceptedDocumentFile(f) {
        if (!f) return false;
        const mime = String(f.type || '').toLowerCase().split(';')[0].trim();
        const name = cleanStr(f.name);
        if (ACCEPTED_DOC_EXT_RE.test(name)) return true;
        if (mime && ACCEPTED_DOC_MIME_SET.has(mime)) return true;
        return false;
    }

    function isAcceptedInboxFile(f) {
        return isAcceptedImageFile(f) || isAcceptedDocumentFile(f);
    }

    function isDocumentInboxItem(item) {
        if (!item || typeof item !== 'object') return false;
        const kind = cleanStr(item.kind).toLowerCase();
        if (kind === 'document' || kind === 'doc') return true;
        if (kind === 'image') return false;
        const mime = cleanStr(item.mimeType).toLowerCase().split(';')[0].trim();
        if (mime && mime.indexOf('image/') === 0) return false;
        if (mime && (ACCEPTED_DOC_MIME_SET.has(mime) || mime.indexOf('application/vnd.google-apps.') === 0)) return true;
        const ext = cleanStr(item.ext).toLowerCase().replace(/^\./, '') || getFileExtensionLower(item.name);
        if (ext && /^(pdf|docx?|xlsx?|csv|txt|pptx?|zip)$/.test(ext)) return true;
        return false;
    }

    function getDocumentBadgeInfo(item) {
        const ext = cleanStr(item && item.ext).toLowerCase().replace(/^\./, '') || getFileExtensionLower(item && item.name);
        const mime = cleanStr(item && item.mimeType).toLowerCase();
        if (ext === 'pdf' || mime === 'application/pdf') return { icon: '📄', label: 'PDF', cls: 'is-pdf' };
        if (/^(xlsx?|csv)$/.test(ext) || /spreadsheet|excel|csv/.test(mime)) return { icon: '📊', label: ext ? ext.toUpperCase() : 'XLS', cls: 'is-xls' };
        if (/^(docx?|txt)$/.test(ext) || /wordprocessing|msword|text\/plain/.test(mime)) return { icon: '📝', label: ext ? ext.toUpperCase() : 'DOC', cls: 'is-doc' };
        if (/^pptx?$/.test(ext) || /presentation|powerpoint/.test(mime)) return { icon: '📽️', label: ext ? ext.toUpperCase() : 'PPT', cls: 'is-ppt' };
        if (ext === 'zip' || /zip/.test(mime)) return { icon: '🗜️', label: 'ZIP', cls: 'is-zip' };
        return { icon: '📎', label: ext ? ext.toUpperCase() : 'ARCHIVO', cls: 'is-other' };
    }

    function inferDocumentMimeFromName(fileName, fallbackMime) {
        const m = cleanStr(fallbackMime).toLowerCase().split(';')[0].trim();
        if (m && m !== 'application/octet-stream') return m;
        const ext = getFileExtensionLower(fileName);
        if (ext === 'pdf') return 'application/pdf';
        if (ext === 'doc') return 'application/msword';
        if (ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        if (ext === 'xls') return 'application/vnd.ms-excel';
        if (ext === 'xlsx') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        if (ext === 'csv') return 'text/csv';
        if (ext === 'txt') return 'text/plain';
        if (ext === 'ppt') return 'application/vnd.ms-powerpoint';
        if (ext === 'pptx') return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        if (ext === 'zip') return 'application/zip';
        return 'application/octet-stream';
    }

    function readDocumentFileAsRawDataUrl(file) {
        return new Promise((resolve, reject) => {
            if (!file) { reject(new Error('Archivo inválido.')); return; }
            if (file.size && file.size > MAX_INBOX_DOCUMENT_BYTES) {
                reject(new Error('El documento "' + cleanStr(file.name) + '" supera el límite de 15 MB.'));
                return;
            }
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer el documento.'));
            reader.onload = () => {
                let raw = String(reader.result || '').trim();
                const commaIdx = raw.indexOf(',');
                if (commaIdx > 0 && /^data:[^;]*;base64$/i.test(raw.slice(0, commaIdx))) {
                    const head = raw.slice(0, commaIdx);
                    const semiIdx = head.indexOf(';');
                    const curMime = semiIdx > 5 ? head.slice(5, semiIdx).toLowerCase() : '';
                    if (!curMime || curMime === 'application/octet-stream') {
                        raw = 'data:' + inferDocumentMimeFromName(file.name, file.type) + ';base64,' + raw.slice(commaIdx + 1);
                    }
                }
                resolve(raw);
            };
            reader.readAsDataURL(file);
        });
    }

    function revokeBlobUrlSafe(url) {
        try {
            if (url && String(url).indexOf('blob:') === 0 && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                URL.revokeObjectURL(url);
            }
        } catch (eRev) {}
    }

    function enrichInboxFileItem(f) {
        const name = cleanStr(f.name);
        const skuOrigin = cleanStr(f.skuOrigin);
        const sizeNum = Number(f.sizeBytes || f.size || 0) || 0;
        f.sizeBytes = sizeNum;
        f.size = sizeNum;
        f.mimeType = cleanStr(f.mimeType);
        f.ext = cleanStr(f.ext || getFileExtensionLower(name)).toLowerCase().replace(/^\./, '');
        const isDoc = isDocumentInboxItem(f);
        f.kind = isDoc ? 'document' : 'image';
        f.isDocument = isDoc;
        if (!f.viewUrl && f.url) f.viewUrl = cleanStr(f.url);
        if (!f.url && f.viewUrl) f.url = cleanStr(f.viewUrl);
        f.downloadUrl = cleanStr(f.downloadUrl);
        f.subfolder = cleanStr(f.subfolder);
        f._searchNorm = normalizeSearchText(name + ' ' + skuOrigin + ' ' + f.ext + ' ' + f.subfolder + (isDoc ? ' documento doc archivo' : ''));
        f._suggestedSku = isDoc ? '' : (findSuggestedSkuForFileName(name) || skuOrigin);
        f._sizeText = formatFileSize(sizeNum);
        return f;
    }

    function filterAndMergeInboxFiles(rawFiles) {
        const q = readDeletedQueue();
        const delFileMap = q.fileIds || {};
        const seen = new Set();
        const out = [];
        const localPending = Array.isArray(state.inboxFiles)
            ? state.inboxFiles.filter((it) => it && String(it.id || '').indexOf('local_inb_') === 0)
            : [];
        const baseArr = localPending.concat(Array.isArray(rawFiles) ? rawFiles : []);

        for (let i = 0; i < baseArr.length; i++) {
            const f = baseArr[i];
            if (!f || !f.id) continue;
            const fid = cleanStr(f.id);
            if (!fid || !/^[a-zA-Z0-9_-]{15,}$/.test(fid) || delFileMap[fid] || seen.has(fid)) continue;
            seen.add(fid);
            out.push(enrichInboxFileItem(Object.assign({}, f, { id: fid })));
        }

        return out;
    }

    function mergeLoadedFileNamesFromServer(rawLoadedNames) {
        if (!rawLoadedNames) return false;
        const prevMap = state.loadedFileNamesById || {};
        const nextMap = Object.assign({}, prevMap);
        let changed = false;
        if (Array.isArray(rawLoadedNames)) {
            for (let i = 0; i < rawLoadedNames.length; i++) {
                const entry = rawLoadedNames[i];
                if (!entry || typeof entry !== 'object') continue;
                const id = cleanStr(entry.id || entry.fileId);
                const name = cleanStr(entry.name || entry.fileName);
                if (id && name && nextMap[id] !== name) {
                    nextMap[id] = name;
                    changed = true;
                }
            }
        } else if (typeof rawLoadedNames === 'object') {
            const keys = Object.keys(rawLoadedNames);
            for (let i = 0; i < keys.length; i++) {
                const id = cleanStr(keys[i]);
                const name = cleanStr(rawLoadedNames[keys[i]]);
                if (id && name && nextMap[id] !== name) {
                    nextMap[id] = name;
                    changed = true;
                }
            }
        }
        if (changed) {
            state.loadedFileNamesById = nextMap;
            invalidateLoadedPhotosCache();
        }
        return changed;
    }

    function normalizeSharedRecentUploadItem(raw) {
        if (!raw || typeof raw !== 'object') return null;
        if (isDocumentInboxItem(raw)) return null;
        const rawUrl = cleanStr(raw.viewUrl || raw.url || raw.newUrl);
        const fid = cleanStr(raw.id || raw.fileId || extractDriveFileId(rawUrl));
        if (!fid || isLocalTempPhotoId(fid) || !/^[a-zA-Z0-9_-]{15,}$/.test(fid)) return null;
        const targetKey = cleanStr(raw.targetKey || raw.sku || raw.overrideKey).toUpperCase();
        const rawKind = cleanStr(raw.targetKind || raw.kind).toUpperCase();
        let targetKind = 'SKU';
        if (rawKind === 'TELA' || rawKind === 'FABRIC' || targetKey.indexOf('VFAB:') === 0) targetKind = 'TELA';
        else if (rawKind === 'MADERA' || rawKind === 'WOOD' || targetKey.indexOf('VWOD:') === 0) targetKind = 'MADERA';
        else if (rawKind === 'PORTADA' || rawKind === 'COVER' || targetKey.indexOf('VCOV:') === 0) targetKind = 'PORTADA';
        const fileName = cleanStr(raw.fileName || raw.name);
        const targetLabel = cleanStr(raw.targetLabel || raw.productName || raw.label || targetKey || fileName);
        const tsNum = Number(raw.ts || 0) || parseMxDateTimestamp(raw.updatedAt || raw.timestamp) || 0;
        const viewUrl = (!/^blob:/i.test(rawUrl) && rawUrl) || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing');
        return {
            id: fid,
            targetKey: targetKey,
            targetLabel: targetLabel,
            targetKind: targetKind,
            fileName: fileName,
            viewUrl: viewUrl,
            localDataUrl: '',
            destFolderName: cleanStr(raw.destFolderName || raw.folderName || (targetKind === 'TELA' ? 'Tela' : (targetKind === 'MADERA' ? 'Madera' : (targetKind === 'PORTADA' ? 'Portada' : '')))),
            ts: tsNum
        };
    }

    function mergeSharedRecentUploadsFromServer(serverList) {
        if (!Array.isArray(serverList)) return false;
        const normalized = [];
        const seen = new Set();
        for (let i = 0; i < serverList.length; i++) {
            const item = normalizeSharedRecentUploadItem(serverList[i]);
            if (!item || seen.has(item.id)) continue;
            seen.add(item.id);
            normalized.push(item);
            if (item.fileName) {
                state.loadedFileNamesById[item.id] = item.fileName;
            }
        }
        const fp = normalized.map((x) => x.id + ':' + x.targetKey + ':' + x.targetKind + ':' + x.ts + ':' + x.fileName).join('|');
        const changed = fp !== _lastSharedRecentFp;
        _lastSharedRecentFp = fp;
        state.recentUploads = normalized;
        if (changed && normalized.length > 0) {
            const localPrev = readRecentUploadsStore();
            const mergedById = new Map();
            for (let i = 0; i < normalized.length; i++) {
                mergedById.set(normalized[i].id, normalized[i]);
            }
            for (let j = 0; j < localPrev.length; j++) {
                const lp = localPrev[j];
                if (!lp || !lp.id) continue;
                const ex = mergedById.get(lp.id);
                if (!ex) {
                    mergedById.set(lp.id, lp);
                } else {
                    if (!ex.localDataUrl && lp.localDataUrl) ex.localDataUrl = lp.localDataUrl;
                    if (!ex.fileName && lp.fileName) ex.fileName = lp.fileName;
                    if ((Number(lp.ts || 0)) > (Number(ex.ts || 0))) ex.ts = lp.ts;
                }
            }
            const sortedMerged = Array.from(mergedById.values())
                .sort((a, b) => (Number(b.ts || 0) - Number(a.ts || 0)))
                .slice(0, 40);
            writeRecentUploadsStore(sortedMerged);
            invalidateLoadedPhotosCache();
        }
        return changed;
    }

    let _recentUploadsMem = null;

    function getVisualOverridesMapSafe() {
        try {
            return (visualState && visualState.overridesMap && typeof visualState.overridesMap === 'object')
                ? visualState.overridesMap
                : {};
        } catch (e) {
            return {};
        }
    }

    function parseMxDateTimestamp(rawStr) {
        const s = cleanStr(rawStr);
        if (!s) return 0;
        if (/^\d{10,13}$/.test(s)) {
            const n = Number(s);
            return n > 1e12 ? n : (n * 1000);
        }
        const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
        if (m) {
            const d = parseInt(m[1], 10);
            const mo = parseInt(m[2], 10) - 1;
            let y = parseInt(m[3], 10);
            if (y < 100) y += 2000;
            const hh = m[4] ? parseInt(m[4], 10) : 0;
            const mm = m[5] ? parseInt(m[5], 10) : 0;
            const ss = m[6] ? parseInt(m[6], 10) : 0;
            const dt = new Date(y, mo, d, hh, mm, ss);
            return isNaN(dt.getTime()) ? 0 : dt.getTime();
        }
        const parsed = Date.parse(s);
        return isNaN(parsed) ? 0 : parsed;
    }

    function readRecentUploadsStore() {
        if (Array.isArray(_recentUploadsMem)) return _recentUploadsMem;
        try {
            const raw = localStorage.getItem(RECENT_UPLOADS_STORAGE);
            if (!raw) {
                _recentUploadsMem = [];
                return _recentUploadsMem;
            }
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                _recentUploadsMem = parsed.filter((it) => it && it.id && !/^blob:/i.test(cleanStr(it.viewUrl)));
                return _recentUploadsMem;
            }
        } catch (e) {}
        _recentUploadsMem = [];
        return _recentUploadsMem;
    }

    function writeRecentUploadsStore(list) {
        const cleanList = (Array.isArray(list) ? list : []).slice(0, 40);
        _recentUploadsMem = cleanList;
        try {
            const serializable = cleanList.map((it) => {
                const hasDriveId = !isLocalTempPhotoId(it.id) && /^[a-zA-Z0-9_-]{15,}$/.test(cleanStr(it.id));
                return {
                    id: cleanStr(it.id),
                    targetKey: cleanStr(it.targetKey),
                    targetLabel: cleanStr(it.targetLabel).slice(0, 140),
                    targetKind: cleanStr(it.targetKind || 'SKU'),
                    fileName: cleanStr(it.fileName).slice(0, 140),
                    viewUrl: /^blob:/i.test(cleanStr(it.viewUrl)) ? '' : cleanStr(it.viewUrl),
                    localDataUrl: hasDriveId ? '' : (String(it.localDataUrl || '').indexOf('data:image/') === 0 && String(it.localDataUrl).length < 180000 ? it.localDataUrl : ''),
                    destFolderName: cleanStr(it.destFolderName).slice(0, 80),
                    ts: Number(it.ts || 0) || Date.now()
                };
            });
            localStorage.setItem(RECENT_UPLOADS_STORAGE, JSON.stringify(serializable));
        } catch (e) {}
    }

    function recordRecentUploadedPhoto(entry) {
        if (!entry || typeof entry !== 'object') return;
        const rawUrl = cleanStr(entry.viewUrl || entry.newUrl || '');
        if (/^blob:/i.test(rawUrl) && !cleanStr(entry.fileId) && !cleanStr(entry.id)) return;
        const fid = cleanStr(entry.fileId || entry.id || extractDriveFileId(rawUrl));
        const isLocal = isLocalTempPhotoId(fid);
        const safeDataUrl = String(entry.localDataUrl || '').indexOf('data:image/') === 0 ? String(entry.localDataUrl) : '';
        if (!fid || (!isLocal && !/^[a-zA-Z0-9_-]{15,}$/.test(fid)) || (isLocal && !safeDataUrl)) return;

        const targetKey = cleanStr(entry.targetKey || entry.sku || entry.overrideKey).toUpperCase();
        const targetKind = cleanStr(entry.targetKind) || (targetKey.indexOf('VFAB:') === 0 ? 'TELA' : (targetKey.indexOf('VWOD:') === 0 ? 'MADERA' : (targetKey.indexOf('VCOV:') === 0 ? 'PORTADA' : 'SKU')));
        const targetLabel = cleanStr(entry.targetLabel || entry.productName || entry.label || targetKey);
        const fileName = cleanStr(entry.fileName || (state.loadedFileNamesById && state.loadedFileNamesById[fid]) || '');
        const viewUrl = (!/^blob:/i.test(rawUrl) && rawUrl) || (!isLocal ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : '');
        const nextRec = {
            id: fid,
            targetKey: targetKey,
            targetLabel: targetLabel,
            targetKind: targetKind,
            fileName: fileName,
            viewUrl: viewUrl,
            localDataUrl: safeDataUrl,
            destFolderName: cleanStr(entry.destFolderName || (targetKind === 'TELA' ? 'Tela' : (targetKind === 'MADERA' ? 'Madera' : (targetKind === 'PORTADA' ? 'Portada' : '')))),
            ts: Number(entry.ts || Date.now()) || Date.now()
        };

        const prev = readRecentUploadsStore();
        const merged = [nextRec].concat(prev.filter((it) => it && it.id !== fid));
        writeRecentUploadsStore(merged);
        if (fileName && !isLocal) {
            state.loadedFileNamesById[fid] = fileName;
        }
        invalidateLoadedPhotosCache();
        if (typeof renderRecentUploadedStrip === 'function') {
            renderRecentUploadedStrip();
        }
    }

    function formatShortTimeLabel(ts) {
        const n = Number(ts || 0);
        if (!n || !isFinite(n)) return '';
        const diffMin = Math.floor((Date.now() - n) / 60000);
        if (diffMin >= 0 && diffMin < 1) return 'Ahora';
        if (diffMin >= 1 && diffMin < 60) return diffMin + 'm';
        try {
            const d = new Date(n);
            const now = new Date();
            if (d.toDateString() === now.toDateString()) {
                return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
            }
            return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
        } catch (e) {
            return '';
        }
    }

    function getRecentUploadedPhotosList() {
        const q = readDeletedQueue();
        const delFileMap = q.fileIds || {};
        const delSkuMap = q.skus || {};
        const fileNameMap = (state.loadedFileNamesById && typeof state.loadedFileNamesById === 'object')
            ? state.loadedFileNamesById
            : {};

        const byId = new Map();
        const pushCandidate = (cand) => {
            if (!cand || !cand.id) return;
            const fid = cleanStr(cand.id);
            const isLocal = isLocalTempPhotoId(fid);
            if (!fid || (!isLocal && !/^[a-zA-Z0-9_-]{15,}$/.test(fid))) return;
            if (delFileMap[fid]) return;
            if (cand.targetKey && delSkuMap[cand.targetKey]) return;
            if (isLocal && !cand.localDataUrl) return;
            if (/^blob:/i.test(cleanStr(cand.viewUrl))) return;

            const prev = byId.get(fid);
            if (!prev || (cand.ts || 0) > (prev.ts || 0)) {
                byId.set(fid, Object.assign({}, prev || {}, cand, {
                    fileName: cleanStr(cand.fileName || (prev && prev.fileName) || fileNameMap[fid] || ''),
                    localDataUrl: cand.localDataUrl || (prev && prev.localDataUrl) || ''
                }));
            } else {
                if (!prev.fileName && cand.fileName) prev.fileName = cand.fileName;
                if (!prev.localDataUrl && cand.localDataUrl) prev.localDataUrl = cand.localDataUrl;
            }
        };

        // 0) Recién cargadas compartidas en tiempo real entre todos los dispositivos
        const sharedRecent = Array.isArray(state.recentUploads) ? state.recentUploads : [];
        for (let r = 0; r < sharedRecent.length; r++) {
            pushCandidate(sharedRecent[r]);
        }

        // 1) Historial reciente guardado en dispositivo
        const stored = readRecentUploadsStore();
        for (let i = 0; i < stored.length; i++) {
            pushCandidate(stored[i]);
        }

        // 2) Subidas de SKU de la sesión actual
        for (let s = 0; s < state.sessionSavedLogs.length; s++) {
            const log = state.sessionSavedLogs[s];
            if (!log || !log.sku) continue;
            const sku = cleanStr(log.sku).toUpperCase();
            const fid = cleanStr(log.fileId || extractDriveFileId(log.newUrl));
            pushCandidate({
                id: fid,
                targetKey: sku,
                targetLabel: log.productName || sku,
                targetKind: 'SKU',
                fileName: cleanStr(log.fileName || fileNameMap[fid] || ''),
                viewUrl: log.newUrl || (!isLocalTempPhotoId(fid) ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : ''),
                localDataUrl: log.localDataUrl || '',
                destFolderName: cleanStr(log.destFolderName || ''),
                ts: Number(log.ts || 0) || parseMxDateTimestamp(log.timestamp) || (Date.now() - (s + 1) * 1000)
            });
        }

        // 3) Portadas, Telas y Maderas en la nube (_INV_PRODUCT_OVERRIDES)
        const ovMap = getVisualOverridesMapSafe();
        const ovKeys = Object.keys(ovMap);
        for (let i = 0; i < ovKeys.length; i++) {
            const ovKey = cleanStr(ovKeys[i]).toUpperCase();
            if (!/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(ovKey)) continue;
            const ov = ovMap[ovKeys[i]];
            const ovStatus = ov ? cleanStr(ov.status).toUpperCase() : '';
            if (!ov || ovStatus === 'DELETED' || ovStatus === 'ELIMINADO' || ovStatus === 'ARCHIVADO') continue;
            const rawUrl = cleanStr(ov.note);
            if (!rawUrl || /^blob:/i.test(rawUrl)) continue;
            const isDataUri = rawUrl.indexOf('data:image/') === 0;
            const fid = isDataUri ? cleanStr(ov.localFileId) : extractDriveFileId(rawUrl);
            if (!fid) continue;
            const kind = ovKey.indexOf('VFAB:') === 0
                ? 'TELA'
                : (ovKey.indexOf('VWOD:') === 0
                    ? 'MADERA'
                    : (ovKey.indexOf('VMAT:') === 0
                        ? 'MATERIAL'
                        : (ovKey.indexOf('VTMD:') === 0 ? 'TELA_MADERA' : 'PORTADA')));
            const label = cleanStr(ov.name) || ovKey.replace(/^V(?:COV|FAB|WOD|MAT|TMD):/, '');
            const destLabel = kind === 'TELA'
                ? '4. TELAS'
                : (kind === 'MADERA'
                    ? '5. MADERAS'
                    : (kind === 'MATERIAL'
                        ? '6. MATERIALES'
                        : (kind === 'TELA_MADERA' ? '3. TELA - MADERA' : '1.2 PORTADAS')));
            pushCandidate({
                id: fid,
                targetKey: ovKey,
                targetLabel: label,
                targetKind: kind,
                fileName: cleanStr(fileNameMap[fid] || ''),
                viewUrl: isDataUri ? '' : ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                localDataUrl: isDataUri ? rawUrl : '',
                destFolderName: destLabel,
                ts: parseMxDateTimestamp(ov.updatedAt) || 0
            });
        }

        return Array.from(byId.values())
            .sort((a, b) => (Number(b.ts || 0) - Number(a.ts || 0)))
            .slice(0, 24);
    }

    function getLoadedPhotosList() {
        if (state.cachedLoadedList) return state.cachedLoadedList;

        const q = readDeletedQueue();
        const delFileMap = q.fileIds || {};
        const delSkuMap = q.skus || {};
        const fileNameMap = (state.loadedFileNamesById && typeof state.loadedFileNamesById === 'object')
            ? state.loadedFileNamesById
            : {};
        const items = [];
        const seenKey = new Set();

        // 1) Recién cargadas primero (incluye SKUs, Portadas, Telas y Maderas)
        const recent = getRecentUploadedPhotosList();
        for (let r = 0; r < recent.length; r++) {
            const it = recent[r];
            const sku = cleanStr(it.targetKey || it.id).toUpperCase();
            const fid = cleanStr(it.id);
            const key = sku + '::' + fid;
            if (seenKey.has(key)) continue;
            seenKey.add(key);
            const kindLabel = it.targetKind === 'TELA' ? '🧵 Tela' : (it.targetKind === 'MADERA' ? '🪵 Madera' : (it.targetKind === 'PORTADA' ? '🖼️ Portada' : (it.destFolderName || '').replace(/^FOTOS\s+(DE\s+)?/i, '')));
            items.push({
                id: fid,
                sku: sku,
                name: it.targetLabel || sku,
                fileName: it.fileName || '',
                viewUrl: it.viewUrl || (!isLocalTempPhotoId(fid) ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : ''),
                localDataUrl: it.localDataUrl || '',
                destFolderName: it.destFolderName || kindLabel,
                shortFolder: kindLabel || 'Reciente',
                targetKind: it.targetKind || 'SKU',
                rowNumber: null,
                fromLoaded: true,
                _searchNorm: normalizeSearchText(sku + ' ' + (it.fileName || '') + ' ' + (it.targetLabel || '') + ' ' + kindLabel)
            });
        }

        for (let s = 0; s < state.sessionSavedLogs.length; s++) {
            const log = state.sessionSavedLogs[s];
            if (!log || !log.sku) continue;
            const sku = cleanStr(log.sku).toUpperCase();
            const fid = cleanStr(log.fileId || extractDriveFileId(log.newUrl));
            const isLocal = isLocalTempPhotoId(fid);
            if (!fid || (!isLocal && !/^[a-zA-Z0-9_-]{15,}$/.test(fid)) || (isLocal && !log.localDataUrl) || delFileMap[fid] || delSkuMap[sku]) continue;
            const key = sku + '::' + fid;
            if (seenKey.has(key)) continue;
            seenKey.add(key);
            const name = log.productName || sku;
            const fileName = cleanStr(log.fileName || fileNameMap[fid] || '');
            const destName = log.destFolderName || '';
            items.push({
                id: fid,
                sku: sku,
                name: name,
                fileName: fileName,
                viewUrl: log.newUrl || (!isLocal ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : ''),
                localDataUrl: log.localDataUrl || '',
                destFolderName: destName,
                shortFolder: destName.replace(/^FOTOS\s+(DE\s+)?/i, ''),
                rowNumber: log.rowNumber || null,
                fromLoaded: true,
                _searchNorm: normalizeSearchText(sku + ' ' + fileName + ' ' + name + ' ' + destName)
            });
        }

        for (let i = 0; i < state.products.length; i++) {
            const p = state.products[i];
            if (!p || !p.photoUrl || /^blob:/i.test(cleanStr(p.photoUrl))) continue;
            const sku = p.sku;
            const fid = p.photoFileId || extractDriveFileId(p.photoUrl);
            const isLocal = isLocalTempPhotoId(fid);
            if (!fid || (!isLocal && !/^[a-zA-Z0-9_-]{15,}$/.test(fid)) || (isLocal && String(p.photoUrl).indexOf('data:image/') !== 0) || delFileMap[fid] || delSkuMap[sku]) continue;
            const key = sku + '::' + fid;
            if (seenKey.has(key)) continue;
            seenKey.add(key);
            const name = p.displayName || p.colBName || sku;
            const fileName = cleanStr(fileNameMap[fid] || '');
            const destName = p.destFolderName || '';
            items.push({
                id: fid,
                sku: sku,
                name: name,
                fileName: fileName,
                viewUrl: p.photoUrl,
                localDataUrl: '',
                destFolderName: destName,
                shortFolder: destName.replace(/^FOTOS\s+(DE\s+)?/i, ''),
                rowNumber: p.rowNumber || null,
                fromLoaded: true,
                _searchNorm: (p.searchSkuNorm || '') + ' ' + normalizeSearchText(fileName) + ' ' + (p.searchNameNorm || '') + ' ' + normalizeSearchText(destName)
            });
        }

        // 3b) Portadas (VCOV:), Telas (VFAB:) y Maderas (VWOD:) visibles en la app de Cotización
        try {
            const visMap = (typeof visualState !== 'undefined' && visualState && visualState.overridesMap) ? visualState.overridesMap : {};
            const defWoods = (typeof DEFAULT_WOOD_SWATCHES_FOTOS !== 'undefined' && DEFAULT_WOOD_SWATCHES_FOTOS) ? DEFAULT_WOOD_SWATCHES_FOTOS : {};
            const visualKeys = new Set(Object.keys(visMap).concat(Object.keys(defWoods)));
            visualKeys.forEach((rk) => {
                const uk = cleanStr(rk).toUpperCase();
                if (!/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(uk)) return;
                const ov = Object.prototype.hasOwnProperty.call(visMap, uk) ? visMap[uk] : (defWoods[uk] || null);
                if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
                const vUrl = cleanStr(ov.note);
                if (!vUrl || (!/^https?:\/\//i.test(vUrl) && !/^data:image\//i.test(vUrl))) return;
                const vFid = extractDriveFileId(vUrl);
                if (!vFid || delFileMap[vFid]) return;
                const key = uk + '::' + vFid;
                if (seenKey.has(key)) return;
                seenKey.add(key);
                const isFab = uk.indexOf('VFAB:') === 0;
                const isWood = uk.indexOf('VWOD:') === 0;
                const isMat = uk.indexOf('VMAT:') === 0;
                const isFabWood = uk.indexOf('VTMD:') === 0;
                const kindLabel = isFab
                    ? '🧵 Tela'
                    : (isWood
                        ? '🪵 Madera'
                        : (isMat ? '🪨 Material' : (isFabWood ? '🎨 Tela-Madera' : '🖼️ Portada')));
                const rawName = cleanStr(ov.name || uk.slice(5));
                const dispName = (isWood && typeof splitWoodNameAndProvidersFotos === 'function')
                    ? (splitWoodNameAndProvidersFotos(rawName).displayName || rawName)
                    : rawName;
                const fileName = cleanStr(fileNameMap[vFid] || '');
                items.push({
                    id: vFid,
                    sku: uk,
                    name: dispName,
                    fileName: fileName,
                    viewUrl: vUrl,
                    localDataUrl: '',
                    destFolderName: kindLabel,
                    shortFolder: kindLabel,
                    targetKind: isFab ? 'TELA' : (isWood ? 'MADERA' : (isMat ? 'MATERIAL' : (isFabWood ? 'TELA_MADERA' : 'PORTADA'))),
                    rowNumber: null,
                    fromLoaded: true,
                    _searchNorm: normalizeSearchText(uk + ' ' + dispName + ' ' + fileName + ' ' + kindLabel)
                });
            });
        } catch (eVisLoaded) {}

        // 4) Archivos directos en carpetas del proyecto (CATEGORIAS MUEBLES Y ACCESORIOS / FOTOS NUEVAS CARGADO)
        //    que NO se están visualizando en la app (ni en ningún SKU, ni en Portadas, Telas o Maderas) -> pestaña "No cargadas"
        const seenFileOnly = new Set(items.map((it) => it.id));
        const liveLoadedDrive = Array.isArray(state.loadedDriveFiles) ? state.loadedDriveFiles : [];
        for (let d = 0; d < liveLoadedDrive.length; d++) {
            const df = liveLoadedDrive[d];
            if (!df || !df.id) continue;
            const fid = cleanStr(df.id);
            if (!fid || delFileMap[fid] || seenFileOnly.has(fid)) continue;
            seenFileOnly.add(fid);
            const fName = cleanStr(df.name || fileNameMap[fid] || fid);
            const fldName = cleanStr(df.folderName || 'CATEGORIAS MUEBLES Y ACCESORIOS');
            const shortFolder = fldName.replace(/^FOTOS\s+(DE\s+)?/i, '') || 'Drive';
            items.push({
                id: fid,
                sku: '',
                name: 'No cargada en app',
                fileName: fName,
                viewUrl: df.viewUrl || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                localDataUrl: '',
                destFolderName: fldName,
                shortFolder: shortFolder,
                rowNumber: null,
                fromLoaded: true,
                unlinkedInDrive: true,
                _searchNorm: normalizeSearchText(fName + ' ' + fldName + ' ' + shortFolder + ' no cargada sin sku libre')
            });
        }

        state.cachedLoadedList = items;
        return items;
    }

    function getArchivedPhotosList() {
        const q = readDeletedQueue();
        const delFileMap = q.fileIds || {};
        const rawArch = Array.isArray(state.archivedFiles) ? state.archivedFiles : [];
        const out = [];
        const seen = new Set();
        for (let i = 0; i < rawArch.length; i++) {
            const af = rawArch[i];
            if (!af || !af.id) continue;
            const fid = cleanStr(af.id);
            if (!fid || delFileMap[fid] || seen.has(fid)) continue;
            seen.add(fid);
            const name = cleanStr(af.name || (state.loadedFileNamesById && state.loadedFileNamesById[fid]) || fid);
            out.push({
                id: fid,
                name: name,
                fileName: name,
                kind: af.kind || 'image',
                mimeType: af.mimeType || '',
                sizeBytes: Number(af.sizeBytes || 0) || 0,
                _sizeText: (typeof formatBytesShort === 'function' && af.sizeBytes) ? formatBytesShort(af.sizeBytes) : '',
                viewUrl: af.viewUrl || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                thumbUrl: af.thumbUrl || '',
                folderName: cleanStr(af.folderName || '1.1 Archivadas'),
                fromLoaded: true,
                fromArchived: true,
                _searchNorm: normalizeSearchText(name + ' archivada 1.1 archivadas fotos archivadas')
            });
        }
        return out;
    }

    function reconcileLiveDriveInventory(inboxList, loadedDriveList, archivedList, isComplete) {
        let changed = false;
        if (Array.isArray(loadedDriveList)) {
            const prevSig = (state.loadedDriveFiles || []).map((x) => x.id + ':' + (x.name || '')).join('|');
            const nextSig = loadedDriveList.map((x) => (x && x.id) + ':' + ((x && x.name) || '')).join('|');
            if (prevSig !== nextSig) {
                state.loadedDriveFiles = loadedDriveList.slice();
                changed = true;
            }
        }
        if (Array.isArray(archivedList)) {
            const prevArchSig = (state.archivedFiles || []).map((x) => x.id + ':' + (x.name || '')).join('|');
            const nextArchSig = archivedList.map((x) => (x && x.id) + ':' + ((x && x.name) || '')).join('|');
            if (prevArchSig !== nextArchSig) {
                state.archivedFiles = archivedList.slice();
                changed = true;
            }
        }

        if (!isComplete || state.assignInFlight > 0) {
            if (changed) invalidateLoadedPhotosCache();
            return changed;
        }

        const liveIds = new Set();
        const addIds = (arr) => {
            if (!Array.isArray(arr)) return;
            for (let i = 0; i < arr.length; i++) {
                const id = cleanStr(arr[i] && arr[i].id);
                if (id) liveIds.add(id);
            }
        };
        addIds(inboxList);
        addIds(state.loadedDriveFiles);
        addIds(state.archivedFiles);

        // 1) Depurar nombres cacheados cuyos archivos fueron eliminados directamente en Google Drive
        const nextNames = {};
        const prevNames = state.loadedFileNamesById || {};
        Object.keys(prevNames).forEach((fid) => {
            if (isLocalTempPhotoId(fid) || liveIds.has(fid)) {
                nextNames[fid] = prevNames[fid];
            } else {
                changed = true;
            }
        });
        (state.loadedDriveFiles || []).forEach((f) => { if (f && f.id && f.name) nextNames[f.id] = f.name; });
        (state.archivedFiles || []).forEach((f) => { if (f && f.id && f.name) nextNames[f.id] = f.name; });
        state.loadedFileNamesById = nextNames;

        // 2) Depurar carrusel "Recién cargadas" local y compartido si se quitó el archivo de Drive
        if (Array.isArray(state.recentUploads) && state.recentUploads.length > 0) {
            const nextShared = state.recentUploads.filter((it) => !it || isLocalTempPhotoId(it.id) || liveIds.has(cleanStr(it.id)));
            if (nextShared.length !== state.recentUploads.length) {
                state.recentUploads = nextShared;
                changed = true;
            }
        }
        const localRec = readRecentUploadsStore();
        if (localRec.length > 0) {
            const nextLocalRec = localRec.filter((it) => !it || isLocalTempPhotoId(it.id) || liveIds.has(cleanStr(it.id)));
            if (nextLocalRec.length !== localRec.length) {
                writeRecentUploadsStore(nextLocalRec);
                changed = true;
            }
        }

        // 3) Depurar guardados de sesión (>15s) cuyo archivo ya fue borrado de Drive
        const nowMs = Date.now();
        let savedPruned = false;
        state.sessionSavedBySku.forEach((meta, sku) => {
            const fid = cleanStr(meta && (meta.fileId || extractDriveFileId(meta.newUrl)));
            const ts = Number((meta && (meta.savedAt || meta.ts)) || 0);
            if (fid && !isLocalTempPhotoId(fid) && !liveIds.has(fid) && (!ts || (nowMs - ts) > 15000)) {
                state.sessionSavedBySku.delete(sku);
                state.sessionSavedLogs = state.sessionSavedLogs.filter((l) => l.sku !== sku);
                const prod = state.productBySku.get(sku);
                if (prod && prod.photoFileId === fid) {
                    prod.photoUrl = '';
                    prod.photoFileId = '';
                }
                savedPruned = true;
                changed = true;
            }
        });
        if (savedPruned) saveSavedOverridesNow();

        // 4) Si la foto seleccionada fue eliminada directamente en Drive, limpiar la selección
        if (state.selectedPhotoItem && state.selectedPhotoItem.id && !isLocalTempPhotoId(state.selectedPhotoItem.id) && !liveIds.has(state.selectedPhotoItem.id)) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
            changed = true;
        }

        if (changed) invalidateLoadedPhotosCache();
        return changed;
    }

    function parseFotosDateSimple(rawStr) {
        const s = cleanStr(rawStr);
        if (!s) return null;
        const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
        if (m1) {
            const d = parseInt(m1[1], 10);
            const m = parseInt(m1[2], 10) - 1;
            let y = parseInt(m1[3], 10);
            if (y < 100) y += 2000;
            const dt = new Date(y, m, d);
            dt.setHours(0, 0, 0, 0);
            return isNaN(dt.getTime()) ? null : dt;
        }
        const m2 = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
        if (m2) {
            const dt = new Date(parseInt(m2[1], 10), parseInt(m2[2], 10) - 1, parseInt(m2[3], 10));
            dt.setHours(0, 0, 0, 0);
            return isNaN(dt.getTime()) ? null : dt;
        }
        return null;
    }

    function formatFotosDateDMY(dt) {
        if (!dt || isNaN(dt.getTime())) return '';
        const dd = String(dt.getDate()).padStart(2, '0');
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        return dd + '/' + mm + '/' + dt.getFullYear();
    }

    // Lectura ESTRICTAMENTE EN SOLO LECTURA de LPPT Proveedores ([BLOQUEADO-4])
    async function fetchLiveLpptSummaryReadOnly() {
        const lpptUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(LPPT_SHEET_ID) +
            '/gviz/tq?tqx=out:csv&headers=0&gid=' + encodeURIComponent(LPPT_GID) + '&_t=' + Date.now();
        try {
            const resp = await fetch(lpptUrl, { cache: 'no-store' });
            if (!resp || !resp.ok) return null;
            const txt = await resp.text();
            if (!txt || txt.trimStart().startsWith('<!DOCTYPE') || txt.trimStart().startsWith('<html')) return null;
            const rows = parseCsvText(txt);
            if (!Array.isArray(rows) || rows.length < 3) return null;

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const map = new Map();

            for (let i = 2; i < rows.length; i++) {
                const r = rows[i];
                if (!r || r.length <= 9) continue;
                const sku = cleanStr(r[9]).toUpperCase();
                const oc = cleanStr(r[3]);
                if (!sku || !oc || sku === 'CLA00E') continue;

                const folio = r.length > 12 ? cleanStr(r[12]) : '';
                const cliente = r.length > 15 ? cleanStr(r[15]) : '';
                const estatus = r.length > 16 ? normPlainCat(r[16]) : '';
                const garantia = r.length > 17 ? normPlainCat(r[17]) : '';
                const comComp = r.length > 18 ? normPlainCat(r[18]) : '';
                const comAsesRaw = r.length > 19 ? String(r[19] || '') : '';
                const comAsesNorm = normPlainCat(comAsesRaw);

                if (
                    folio ||
                    cliente ||
                    /CANCEL|RECIBID|ENTREGAD|BAJA/.test(estatus) ||
                    /NO DISPONIBLE|GARANTIA|APARTAD|ASIGNAD/.test(comComp) ||
                    /GARANTIA|NO DISPONIBLE/.test(garantia)
                ) {
                    continue;
                }

                const rawCant = r.length > 6 ? String(r[6] || '').replace(/,/g, '') : '0';
                const cant = Math.max(0, Math.floor(Number(rawCant) || 0));
                let reserved = 0;
                const matches = comAsesRaw.match(/\((\d+)\)/g);
                if (matches) {
                    for (let m = 0; m < matches.length; m++) {
                        reserved += parseInt(matches[m].slice(1, -1), 10) || 0;
                    }
                } else if (
                    comAsesNorm &&
                    (/APARTAD|VENDID|NO DISPONIBLE|GARANTIA/.test(comAsesNorm) || /\b(?:PTC|CCB|DTC|PL|PRO|OUT|CED|ADM)\s*\d{2,7}\b/.test(comAsesNorm))
                ) {
                    continue;
                }

                const freeQty = Math.max(0, cant - reserved);
                if (freeQty <= 0) continue;

                const rawFcomp = r.length > 5 ? parseFotosDateSimple(r[5]) : null;
                let bufferedDate = null;
                if (rawFcomp) {
                    bufferedDate = new Date(rawFcomp.getTime());
                    bufferedDate.setDate(bufferedDate.getDate() + SUPPLIER_COMMITMENT_BUFFER_DAYS);
                }

                let cur = map.get(sku);
                if (!cur) {
                    cur = {
                        qty: 0,
                        bestDate: null,
                        nom: r.length > 8 ? cleanStr(r[8]) : '',
                        prov: r.length > 1 ? cleanStr(r[1]) : ''
                    };
                    map.set(sku, cur);
                } else if (!cur.prov && r.length > 1 && cleanStr(r[1])) {
                    cur.prov = cleanStr(r[1]);
                }
                cur.qty += freeQty;
                if (bufferedDate) {
                    if (
                        !cur.bestDate ||
                        (bufferedDate >= today && (cur.bestDate < today || bufferedDate < cur.bestDate)) ||
                        (bufferedDate < today && cur.bestDate < today && bufferedDate > cur.bestDate)
                    ) {
                        cur.bestDate = bufferedDate;
                    }
                }
            }
            return map;
        } catch (eLppt) {
            return null;
        }
    }

    const FOTOS_INV_PROJ27_WH_COLS = [14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];

    function extractMcpCatalogPhotoLink(rawVal) {
        if (typeof rawVal === 'string') return cleanStr(rawVal);
        if (rawVal && typeof rawVal === 'object') {
            const est = cleanStr(rawVal.estado).toLowerCase();
            if (!est || est === 'disponible') {
                return cleanStr(rawVal.drive_view_url || rawVal.driveUrl || rawVal.thumbnail_url || rawVal.thumbUrl);
            }
        }
        return '';
    }

    function applyMcpPhotoMapToCatalog(targetMap, mcpBySkuRaw, delSkus, delFiles, skipSkusSet) {
        if (!targetMap || !mcpBySkuRaw || typeof mcpBySkuRaw !== 'object') return false;
        let mutated = false;
        targetMap.forEach((item, sku) => {
            if (!item || (delSkus && delSkus[sku]) || (skipSkusSet && skipSkusSet.has(sku))) return;
            const link = extractMcpCatalogPhotoLink(mcpBySkuRaw[sku]);
            if (!link || !/^https?:\/\//i.test(link)) return;
            const fid = extractDriveFileId(link);
            if (fid && delFiles && delFiles[fid]) return;
            if (item.photoUrl !== link || item.photoFileId !== fid || !item.inSheet1) {
                item.photoUrl = link;
                item.photoFileId = fid;
                item.inSheet1 = true;
                mutated = true;
            }
        });
        return mutated;
    }

    async function loadSheetsCatalog(opts) {
        if (state.sheetsPromise) return state.sheetsPromise;
        const isSilent = !!(opts && opts.silent);
        state.sheetsLoading = true;
        const listEl = document.getElementById('skuResultsList');
        if (!isSilent && listEl && !state.products.length) {
            listEl.innerHTML = '<div class="photo-empty-placeholder">Cargando...</div>';
        }

        state.sheetsPromise = (async () => {
            try {
                const canQueryMcpBatch = Boolean(
                    typeof window !== 'undefined' &&
                    typeof window.fetchMcpCatalogBatchInFotos === 'function' &&
                    (cleanStr(state.authToken) || cleanStr(state.accessKey))
                );
                const mcpFeedPromise = canQueryMcpBatch
                    ? Promise.resolve().then(() => window.fetchMcpCatalogBatchInFotos([], 900)).catch(() => null)
                    : null;

                const [rows1, rowsInv, lpptMap] = await Promise.all([
                    fetchSheetRows('1', 'A1:D9500'),
                    fetchSheetRows('INVENTARIO_EN_VIVO', 'A:AX'),
                    fetchLiveLpptSummaryReadOnly()
                ]);

                if ((!rows1 || !rows1.length) && (!rowsInv || !rowsInv.length) && state.products.length > 0) {
                    return;
                }

                const delQueue = readDeletedQueue();
                const delSkus = delQueue.skus || {};
                const delFiles = delQueue.fileIds || {};
                state.fotosNuevasSheetItems = [];

                const buildAcabadoSummary = (tl, ct, md, cm, mt) => {
                    const parts = [];
                    if (tl) parts.push(tl + (ct && normPlainCat(tl).indexOf(normPlainCat(ct)) === -1 ? (' (' + ct + ')') : ''));
                    else if (ct) parts.push(ct);
                    if (md) parts.push(md + (cm && normPlainCat(md).indexOf(normPlainCat(cm)) === -1 ? (' ' + cm) : ''));
                    else if (cm) parts.push(cm);
                    if (!parts.length && mt) parts.push(mt);
                    return parts.join(' · ');
                };

                // Resolver índices exactos de las 27 columnas proyectadas (o fallback 50 columnas A:AX) sin desfasar ninguna columna
                let whColIndices = FOTOS_WAREHOUSES.map((w) => w.defaultCol);
                let colFeIdx = 16;
                let colProvIdx = 13;
                let colPrecioIdx = 49;
                let hasStockColsInInv = false;

                if (Array.isArray(rowsInv) && rowsInv.length > 0) {
                    const hdrRow = (rowsInv[0] || []).map((h) => normPlainCat(String(h || '').replace(/[()]/g, ' ')));
                    const isProjected27 = hdrRow.length === 27;
                    const findHdrCol = (candidates, fullFallbackIdx, proj27FallbackIdx) => {
                        for (let c = 0; c < candidates.length; c++) {
                            const normC = normPlainCat(String(candidates[c]).replace(/[()]/g, ' '));
                            const found = hdrRow.indexOf(normC);
                            if (found !== -1) return found;
                        }
                        const effFallback = (isProjected27 && typeof proj27FallbackIdx === 'number')
                            ? proj27FallbackIdx
                            : fullFallbackIdx;
                        return hdrRow.length > effFallback ? effFallback : -1;
                    };
                    whColIndices = FOTOS_WAREHOUSES.map((w, idx) => findHdrCol(w.colNames, w.defaultCol, FOTOS_INV_PROJ27_WH_COLS[idx]));
                    colFeIdx = findHdrCol(['FECHA ESTIMADA DE LLEGADA', 'FECHA ESTIMADA'], 16, 15);
                    colProvIdx = findHdrCol(['PROVEEDOR', 'MARCA'], 13, 13);
                    colPrecioIdx = findHdrCol(['PRECIO DE LISTA', 'PRECIO LISTA', 'PRECIO'], 49, 26);
                    hasStockColsInInv = whColIndices.some((idx, w) => w > 0 && idx !== -1 && hdrRow.length > idx);
                }

                const invMap = new Map();
                if (Array.isArray(rowsInv)) {
                    for (let i = 1; i < rowsInv.length; i++) {
                        const r = rowsInv[i] || [];
                        const sku = cleanStr(r[0]).toUpperCase();
                        if (!sku || sku === 'SKU') continue;
                        if (!r[1] && !r[3] && /^=SUM/i.test(String(r[18] || ''))) continue;

                        const photoInvRaw = cleanPhotoUrl(r[5]);
                        const tl = cleanStr(r[7]);
                        const ct = cleanStr(r[8]);
                        const md = cleanStr(r[9]);
                        const cm = cleanStr(r[10]);
                        const mt = cleanStr(r[11]);
                        const med = cleanStr(r[12]);
                        const prov = (colProvIdx !== -1 && colProvIdx < r.length) ? cleanStr(r[colProvIdx]) : '';
                        const acabado = buildAcabadoSummary(tl, ct, md, cm, mt);

                        const st = emptyFotosStocks();
                        for (let w = 0; w < FOTOS_WAREHOUSES.length; w++) {
                            const cIdx = whColIndices[w];
                            if (cIdx !== -1 && cIdx < r.length) {
                                const rawVal = String(r[cIdx] === null || r[cIdx] === undefined ? '' : r[cIdx]).replace(/,/g, '').trim();
                                const numVal = Number(rawVal);
                                st[w] = (!isNaN(numVal) && isFinite(numVal) && numVal > 0) ? Math.round(numVal) : 0;
                            }
                        }

                        let feText = (colFeIdx !== -1 && colFeIdx < r.length) ? cleanStr(r[colFeIdx]) : '';
                        if (feText === 'Sin piezas solicitadas') feText = '';
                        const liveLppt = lpptMap ? lpptMap.get(sku) : null;
                        const isComprasProvFotos = isComprasManagedDateProvider(prov || (liveLppt && liveLppt.prov));
                        if (liveLppt && liveLppt.qty > 0) {
                            st[0] = liveLppt.qty;
                            if (isComprasProvFotos) {
                                feText = COMPRAS_DATE_NOTICE;
                            } else if (liveLppt.bestDate) {
                                feText = formatFotosDateDMY(liveLppt.bestDate);
                            }
                        } else if (isComprasProvFotos) {
                            feText = COMPRAS_DATE_NOTICE;
                        }

                        const precioFmt = (colPrecioIdx !== -1 && colPrecioIdx < r.length)
                            ? formatListPriceText(r[colPrecioIdx])
                            : '';

                        if (!invMap.has(sku)) {
                            invMap.set(sku, {
                                sku: sku,
                                tipo: cleanStr(r[1]),
                                modelo: cleanStr(r[2]),
                                nombreInv: cleanStr(r[3]),
                                variante: cleanStr(r[4]),
                                photoInv: photoInvRaw,
                                categoria: cleanStr(r[6]),
                                tl: tl,
                                ct: ct,
                                md: md,
                                cm: cm,
                                proveedor: prov,
                                medidas: med,
                                acabado: acabado,
                                st: st,
                                hasStocksLoaded: hasStockColsInInv || !!(liveLppt && liveLppt.qty > 0),
                                fe: feText,
                                precio: precioFmt
                            });
                        } else {
                            const prevInv = invMap.get(sku);
                            if (photoInvRaw && !prevInv.photoInv) prevInv.photoInv = photoInvRaw;
                            if (!prevInv.precio && precioFmt) prevInv.precio = precioFmt;
                            if (!prevInv.proveedor && prov) prevInv.proveedor = prov;
                        }
                    }
                }

                // Incluir piezas que vengan únicamente en LPPT Proveedores aunque aún no estén en INVENTARIO_EN_VIVO
                if (lpptMap && lpptMap.size > 0) {
                    lpptMap.forEach((lpInfo, sku) => {
                        if (invMap.has(sku) || !lpInfo || lpInfo.qty <= 0) return;
                        const st = emptyFotosStocks();
                        st[0] = lpInfo.qty;
                        invMap.set(sku, {
                            sku: sku,
                            tipo: '',
                            modelo: '',
                            nombreInv: lpInfo.nom || sku,
                            variante: '',
                            photoInv: '',
                            categoria: '',
                            tl: '',
                            ct: '',
                            md: '',
                            cm: '',
                            proveedor: '',
                            medidas: '',
                            acabado: '',
                            st: st,
                            hasStocksLoaded: true,
                            fe: lpInfo.bestDate ? formatFotosDateDMY(lpInfo.bestDate) : '',
                            precio: ''
                        });
                    });
                }

                const mergedMap = new Map();
                if (Array.isArray(rows1)) {
                    const isSheet1Compact3 = rows1.length > 0 && Array.isArray(rows1[0]) && rows1[0].length === 3;
                    const sheet1PhotoColIdx = isSheet1Compact3 ? 2 : 3;
                    for (let i = 1; i < rows1.length; i++) {
                        const r = rows1[i] || [];
                        const sku = cleanStr(r[0]).toUpperCase();
                        if (!sku || sku === 'SKU') continue;

                        const rowNum = isSheet1Compact3 ? (i + 2) : (i + 1);
                        const colBName = cleanStr(r[1]);
                        const inv = invMap.get(sku) || null;
                        let colDUrl = cleanPhotoUrl(r[sheet1PhotoColIdx]) || (inv ? inv.photoInv : '');
                        let colDFid = extractDriveFileId(colDUrl);
                        if (delSkus[sku] || (colDFid && delFiles[colDFid])) {
                            colDUrl = '';
                            colDFid = '';
                        }

                        if (!mergedMap.has(sku)) {
                            // Fuente canónica única: priorizar NOMBRE de INVENTARIO_EN_VIVO en CONTROL DE PRODUCTOS PRESENTACIÓN
                            const displayName = (inv && inv.nombreInv) || colBName || '';
                            const dest = resolveCategoryDestFolderForProduct(
                                inv ? inv.categoria : '',
                                inv ? inv.tipo : '',
                                displayName
                            );
                            const prevCached = state.productBySku.get(sku) || null;
                            const stArr = inv
                                ? inv.st
                                : (prevCached && prevCached.hasStocksLoaded ? normalizeStocksArray(prevCached.st) : emptyFotosStocks());
                            const totals = computeStockTotals(stArr);
                            const locMeta = buildActiveLocationsMeta(stArr);
                            mergedMap.set(sku, {
                                sku: sku,
                                colBName: colBName,
                                displayName: displayName || '—',
                                photoUrl: colDUrl,
                                photoFileId: colDFid,
                                rowNumber: rowNum,
                                inSheet1: true,
                                inInv: !!inv,
                                categoria: inv ? inv.categoria : '',
                                tipo: inv ? inv.tipo : '',
                                modelo: inv ? inv.modelo : '',
                                variante: inv ? inv.variante : '',
                                tl: inv ? (inv.tl || '') : '',
                                ct: inv ? (inv.ct || '') : '',
                                md: inv ? (inv.md || '') : '',
                                cm: inv ? (inv.cm || '') : '',
                                proveedor: inv ? (inv.proveedor || '') : ((prevCached && prevCached.proveedor) || ''),
                                medidas: inv ? inv.medidas : '',
                                acabado: inv ? inv.acabado : '',
                                st: stArr,
                                hasStocksLoaded: inv ? !!inv.hasStocksLoaded : !!(prevCached && prevCached.hasStocksLoaded),
                                totalBodegaPiso: totals.totalBodegaPiso,
                                lpptStock: totals.lpptStock,
                                locSummary: locMeta.locSummary,
                                locSearchTokens: locMeta.locSearchTokens,
                                precio: inv ? (inv.precio || '') : ((prevCached && prevCached.precio) || ''),
                                fe: inv ? (inv.fe || '') : ((prevCached && prevCached.fe) || ''),
                                destFolderId: dest.id,
                                destFolderName: dest.name,
                                searchSkuNorm: '',
                                searchNameNorm: '',
                                searchNorm: ''
                            });
                        } else {
                            const existing = mergedMap.get(sku);
                            if (!existing.colBName && colBName) {
                                existing.colBName = colBName;
                                if (!existing.displayName || existing.displayName === '—') existing.displayName = colBName;
                            }
                            if (!existing.photoUrl && colDUrl) {
                                existing.photoUrl = colDUrl;
                                existing.photoFileId = colDFid;
                            }
                        }
                    }
                }

                invMap.forEach((inv, sku) => {
                    if (mergedMap.has(sku)) return;
                    const displayName = inv.nombreInv || [inv.tipo, inv.modelo].filter(Boolean).join(' ') || sku;
                    const dest = resolveCategoryDestFolderForProduct(inv.categoria, inv.tipo, displayName);
                    let invPhotoUrl = inv.photoInv || '';
                    let invPhotoFid = extractDriveFileId(invPhotoUrl);
                    if (delSkus[sku] || (invPhotoFid && delFiles[invPhotoFid])) {
                        invPhotoUrl = '';
                        invPhotoFid = '';
                    }
                    const totals = computeStockTotals(inv.st);
                    const locMeta = buildActiveLocationsMeta(inv.st);
                    mergedMap.set(sku, {
                        sku: sku,
                        colBName: '',
                        displayName: displayName,
                        photoUrl: invPhotoUrl,
                        photoFileId: invPhotoFid,
                        rowNumber: null,
                        inSheet1: !!invPhotoUrl,
                        inInv: true,
                        categoria: inv.categoria,
                        tipo: inv.tipo,
                        modelo: inv.modelo || '',
                        variante: inv.variante || '',
                        tl: inv.tl || '',
                        ct: inv.ct || '',
                        md: inv.md || '',
                        cm: inv.cm || '',
                        proveedor: inv.proveedor || '',
                        medidas: inv.medidas || '',
                        acabado: inv.acabado || '',
                        st: inv.st,
                        hasStocksLoaded: !!inv.hasStocksLoaded,
                        totalBodegaPiso: totals.totalBodegaPiso,
                        lpptStock: totals.lpptStock,
                        locSummary: locMeta.locSummary,
                        locSearchTokens: locMeta.locSearchTokens,
                        precio: inv.precio || '',
                        fe: inv.fe || '',
                        destFolderId: dest.id,
                        destFolderName: dest.name,
                        searchSkuNorm: '',
                        searchNameNorm: '',
                        searchNorm: ''
                    });
                });

                if (state.mcpPhotoBySku && typeof state.mcpPhotoBySku === 'object') {
                    applyMcpPhotoMapToCatalog(mergedMap, state.mcpPhotoBySku, delSkus, delFiles, null);
                }

                let overridesPruned = false;
                const pendingOutboxSkus = new Set(
                    readFotosOfflineOutbox()
                        .filter((e) => e && e.sku && (e.type === 'direct_upload_assign' || e.type === 'assign_photo'))
                        .map((e) => cleanStr(e.sku).toUpperCase())
                );
                const nowMs = Date.now();
                state.sessionSavedBySku.forEach((savedMeta, sku) => {
                    if (delSkus[sku]) return;
                    const item = mergedMap.get(sku);
                    if (item && savedMeta && savedMeta.newUrl) {
                        const savedFid = savedMeta.fileId || extractDriveFileId(savedMeta.newUrl);
                        if (savedFid && delFiles[savedFid]) return;
                        const prevFid = extractDriveFileId(savedMeta.previousUrl);
                        const savedAtMs = Number(savedMeta.savedAt || savedMeta.ts || 0);
                        const isPendingOutbox = pendingOutboxSkus.has(sku) || isLocalTempPhotoId(savedFid);
                        if (!item.photoFileId && !isPendingOutbox && savedAtMs > 0 && (nowMs - savedAtMs) > 90000) {
                            // La foto fue borrada en Sheets desde otro dispositivo (>90s atrás): respetar eliminación remota
                            state.sessionSavedBySku.delete(sku);
                            state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it.sku !== sku);
                            overridesPruned = true;
                            return;
                        }
                        if (item.photoFileId && item.photoFileId !== savedFid && item.photoFileId !== prevFid) {
                            state.sessionSavedBySku.delete(sku);
                            state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it.sku !== sku);
                            overridesPruned = true;
                            return;
                        }
                        item.photoUrl = savedMeta.newUrl;
                        item.photoFileId = savedFid;
                        item.inSheet1 = true;
                        if (savedMeta.rowNumber && savedMeta.rowNumber !== '...') item.rowNumber = savedMeta.rowNumber;
                        if (savedMeta.productName && (!item.colBName || item.displayName === '—')) {
                            item.colBName = savedMeta.productName;
                            item.displayName = savedMeta.productName;
                        }
                    }
                });
                if (overridesPruned) saveSavedOverridesNow();

                const list = Array.from(mergedMap.values());
                const byNormName = new Map();
                for (let i = 0; i < list.length; i++) {
                    const p = list[i];
                    p.searchSkuNorm = normalizeSearchText(p.sku);
                    const dispNorm = normalizeSearchText(p.displayName);
                    if (dispNorm && dispNorm.length >= 5 && !byNormName.has(dispNorm)) {
                        byNormName.set(dispNorm, skuKeySafe(p.sku));
                    }
                    const cleanCat = cleanCategoryForPhotoSearch(p.categoria, p.tipo, p.displayName + ' ' + p.colBName);
                    p.searchNameNorm = normalizeSearchText(
                        p.displayName + ' ' + p.colBName + ' ' + cleanCat + ' ' + p.tipo + ' ' +
                        (p.modelo || '') + ' ' + (p.variante || '') + ' ' + (p.medidas || '') + ' ' + (p.acabado || '') + ' ' +
                        (p.destFolderName || '') + ' ' + (p.locSearchTokens || '')
                    );
                    p.searchNorm = (p.searchSkuNorm + ' ' + p.searchNameNorm).trim();
                }

                list.sort((a, b) => {
                    const aQuot = (a.totalBodegaPiso > 0 || a.lpptStock > 0) ? 1 : 0;
                    const bQuot = (b.totalBodegaPiso > 0 || b.lpptStock > 0) ? 1 : 0;
                    if (aQuot !== bQuot) return bQuot - aQuot;
                    if (a.inInv !== b.inInv) return a.inInv ? -1 : 1;
                    return compareEsStrings(a.displayName, b.displayName) || compareEsStrings(a.sku, b.sku);
                });

                const nextCatalogFp = computeCatalogFingerprint(list);
                const catalogChanged = !isSilent || !_lastCatalogFingerprint || nextCatalogFp !== _lastCatalogFingerprint || state.products.length === 0;
                _lastCatalogFingerprint = nextCatalogFp;

                state.products = list;
                state.productBySku = mergedMap;
                state.productByNormName = byNormName;
                if (list.length > 0) {
                    _lastCatalogLoadedAtMs = Date.now();
                }
                rebuildSiblingVariantsIndex();
                rebuildSkuSuggestionIndex();
                if (typeof invalidateStageRenderCache === 'function') invalidateStageRenderCache();
                if (typeof rebuildVisualTargetsCatalog === 'function') rebuildVisualTargetsCatalog();
                state.inboxFiles = filterAndMergeInboxFiles(state.rawInboxFromDrive.length ? state.rawInboxFromDrive : state.inboxFiles);
                invalidateLoadedPhotosCache();
                scheduleSaveFastCache();

                if (state.unlocked && catalogChanged) {
                    if (!_fotosUiCheckpointRestoredOnce) {
                        restoreFotosUiCheckpointOnce();
                    } else {
                        renderSkuCategoryFilterRow();
                        renderSkuLocationFilterRow();
                        applySkuFiltersAndRender();
                        renderInboxGallery();
                        if (state.selectedSku) renderSelectedProductStage();
                    }
                }

                if (mcpFeedPromise) {
                    mcpFeedPromise.then((mcpFeedRes) => {
                        const mcpBySkuRaw = (mcpFeedRes && mcpFeedRes.ok && mcpFeedRes.mcpConnected !== false && mcpFeedRes.bySku && typeof mcpFeedRes.bySku === 'object')
                            ? mcpFeedRes.bySku
                            : null;
                        if (!mcpBySkuRaw || !state.productBySku || !state.productBySku.size) return;
                        state.mcpPhotoBySku = mcpBySkuRaw;
                        const curDel = readDeletedQueue();
                        const protectedSkus = new Set(
                            readFotosOfflineOutbox()
                                .filter((e) => e && e.sku && (e.type === 'direct_upload_assign' || e.type === 'assign_photo'))
                                .map((e) => cleanStr(e.sku).toUpperCase())
                        );
                        state.sessionSavedBySku.forEach((_meta, sKey) => protectedSkus.add(sKey));
                        const mcpChanged = applyMcpPhotoMapToCatalog(
                            state.productBySku,
                            mcpBySkuRaw,
                            curDel.skus || {},
                            curDel.fileIds || {},
                            protectedSkus
                        );
                        if (!mcpChanged) return;
                        _lastCatalogFingerprint = computeCatalogFingerprint(state.products);
                        invalidateLoadedPhotosCache();
                        scheduleSaveFastCache();
                        if (state.unlocked) {
                            renderSkuCategoryFilterRow();
                            renderSkuLocationFilterRow();
                            applySkuFiltersAndRender();
                            if (state.galleryMode === 'LOADED' || state.galleryMode === 'UNLOADED') {
                                renderInboxGallery();
                            }
                            if (state.selectedSku) renderSelectedProductStage();
                        }
                    }).catch(() => {});
                }
            } finally {
                state.sheetsLoading = false;
                state.sheetsPromise = null;
            }
        })();

        return state.sheetsPromise;
    }

    function skuKeySafe(s) {
        return cleanStr(s).toUpperCase();
    }

    function matchesLocationFilter(p, locKey) {
        const key = locKey || 'ALL';
        if (key === 'ALL') return true;
        if (!p) return false;
        if (key === 'QUOTABLE') {
            return (Number(p.totalBodegaPiso) || 0) >= 1 || (Number(p.lpptStock) || 0) >= 1;
        }
        const whMeta = FOTOS_WAREHOUSE_BY_KEY.get(key);
        if (!whMeta) return true;
        const st = Array.isArray(p.st) ? p.st : [];
        return (Number(st[whMeta.idx]) || 0) >= 1;
    }

    function isSkuArchivedInFotos(prod) {
        if (!prod) return false;
        const sk = cleanStr(prod.sku).toUpperCase();
        if (!sk) return false;
        const ovMap = (typeof visualState !== 'undefined' && visualState && visualState.overridesMap) ? visualState.overridesMap : null;
        if (ovMap && ovMap[sk]) {
            const st = cleanStr(ovMap[sk].status).toUpperCase();
            if (st === 'ARCHIVADO' || st === 'ELIMINADO') return true;
        }
        return false;
    }

    function renderSkuCategoryFilterRow() {
        const wrap = document.getElementById('skuCategoryFilterRow');
        if (!wrap) return;

        const countsByFolderId = new Map();
        const mode = state.skuFilterMode;
        const locKey = state.skuLocationFilter || 'ALL';
        for (let i = 0; i < state.products.length; i++) {
            const p = state.products[i];
            if (mode === 'NO_PHOTO' && p.photoUrl) continue;
            if (mode === 'HAS_PHOTO' && !p.photoUrl) continue;
            if (mode === 'ARCHIVED' && !isSkuArchivedInFotos(p)) continue;
            if (mode === 'IN_INV' && !p.inInv) continue;
            if (!matchesLocationFilter(p, locKey)) continue;
            const fid = p.destFolderId || CATEGORIAS_DEST_FOLDERS[9].id;
            countsByFolderId.set(fid, (countsByFolderId.get(fid) || 0) + 1);
        }

        const activeCatKey = state.skuCategoryFilter || 'ALL';
        const pills = [
            '<button type="button" class="cat-filter-pill' + (activeCatKey === 'ALL' ? ' active' : '') + '" data-cat-key="ALL" data-fotos-act="cat-filter">' +
                '<span>Todas</span>' +
            '</button>'
        ];
        for (let i = 0; i < CATEGORIAS_DEST_FOLDERS.length; i++) {
            const f = CATEGORIAS_DEST_FOLDERS[i];
            const cnt = countsByFolderId.get(f.id) || 0;
            const isAct = activeCatKey === f.key;
            pills.push(
                '<button type="button" class="cat-filter-pill' + (isAct ? ' active' : '') + '" data-cat-key="' + escapeHtml(f.key) + '" data-fotos-act="cat-filter">' +
                    '<span>' + escapeHtml(f.short || f.name.replace(/^FOTOS\s+(DE\s+)?/i, '')) + '</span>' +
                    '<span class="cat-cnt">' + cnt + '</span>' +
                '</button>'
            );
        }
        wrap.innerHTML = pills.join('');
        syncSkuExtraFiltersBadge();
    }

    function syncSkuExtraFiltersBadge() {
        const badge = document.getElementById('skuExtraFiltersBadge');
        if (!badge) return;
        let activeCount = 0;
        if (state.skuCategoryFilter && state.skuCategoryFilter !== 'ALL') activeCount++;
        if (state.skuLocationFilter && state.skuLocationFilter !== 'ALL') activeCount++;
        badge.textContent = String(activeCount);
        badge.classList.toggle('hidden', activeCount === 0);
    }

    function renderSkuLocationFilterRow() {
        const wrap = document.getElementById('skuLocationFilterRow');
        if (!wrap) return;

        const mode = state.skuFilterMode;
        const catFilterMeta = (state.skuCategoryFilter && state.skuCategoryFilter !== 'ALL')
            ? DEST_FOLDER_BY_KEY.get(state.skuCategoryFilter)
            : null;
        const requiredFolderId = catFilterMeta ? catFilterMeta.id : '';

        let quotableCount = 0;
        const countsByWh = new Array(FOTOS_WAREHOUSES.length).fill(0);

        for (let i = 0; i < state.products.length; i++) {
            const p = state.products[i];
            if (mode === 'NO_PHOTO' && p.photoUrl) continue;
            if (mode === 'HAS_PHOTO' && !p.photoUrl) continue;
            if (mode === 'ARCHIVED' && !isSkuArchivedInFotos(p)) continue;
            if (mode === 'IN_INV' && !p.inInv) continue;
            if (requiredFolderId && p.destFolderId !== requiredFolderId) continue;

            if ((Number(p.totalBodegaPiso) || 0) >= 1 || (Number(p.lpptStock) || 0) >= 1) {
                quotableCount++;
            }
            const st = Array.isArray(p.st) ? p.st : [];
            for (let w = 0; w < FOTOS_WAREHOUSES.length; w++) {
                if ((Number(st[w]) || 0) >= 1) countsByWh[w]++;
            }
        }

        const activeLocKey = state.skuLocationFilter || 'ALL';
        const pills = [
            '<button type="button" class="cat-filter-pill' + (activeLocKey === 'ALL' ? ' active' : '') + '" data-loc-key="ALL" data-fotos-act="loc-filter">' +
                '<span>Todas ubic.</span>' +
            '</button>',
            '<button type="button" class="cat-filter-pill' + (activeLocKey === 'QUOTABLE' ? ' active' : '') + '" data-loc-key="QUOTABLE" data-fotos-act="loc-filter" title="Visibles en Cotizador">' +
                '<span>En Cotizador</span>' +
                '<span class="cat-cnt">' + quotableCount + '</span>' +
            '</button>'
        ];

        for (let w = 0; w < FOTOS_WAREHOUSES.length; w++) {
            const wh = FOTOS_WAREHOUSES[w];
            const cnt = countsByWh[w] || 0;
            const isAct = activeLocKey === wh.key;
            pills.push(
                '<button type="button" class="cat-filter-pill' + (isAct ? ' active' : '') + '" data-loc-key="' + escapeHtml(wh.key) + '" data-fotos-act="loc-filter" title="' + escapeHtml(wh.label) + '">' +
                    '<span>' + escapeHtml(wh.short) + '</span>' +
                    '<span class="cat-cnt">' + cnt + '</span>' +
                '</button>'
            );
        }
        wrap.innerHTML = pills.join('');
        syncSkuExtraFiltersBadge();
    }

    window.setSkuCategoryFilter = function (catKey) {
        state.skuCategoryFilter = catKey || 'ALL';
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();
        if (state.skuCategoryFilter !== 'ALL') {
            const fMeta = DEST_FOLDER_BY_KEY.get(state.skuCategoryFilter);
            const destSel = document.getElementById('destFolderSelect');
            if (fMeta && destSel && !state.selectedSku) {
                destSel.value = fMeta.id;
            }
        }
        applySkuFiltersAndRender();
        if (state.galleryMode === 'LOADED') {
            renderInboxGallery();
        }
        saveFotosUiCheckpointNow();
        if (state.skuCategoryFilter !== 'ALL') {
            syncFotosBackNav('sku_category');
        }
    };

    window.setSkuLocationFilter = function (locKey) {
        state.skuLocationFilter = locKey || 'ALL';
        renderSkuLocationFilterRow();
        renderSkuCategoryFilterRow();
        applySkuFiltersAndRender();
        saveFotosUiCheckpointNow();
        if (state.skuLocationFilter !== 'ALL') {
            syncFotosBackNav('sku_location');
        }
    };

    window.clearSkuSearch = function (opts) {
        const inp = document.getElementById('skuSearchInput');
        const clr = document.getElementById('skuSearchClearBtn');
        if (inp) inp.value = '';
        if (clr) clr.classList.add('hidden');
        state.skuSearchQuery = '';
        applySkuFiltersAndRender();
        saveFotosUiCheckpointNow();
        if (inp) {
            if (opts && opts.focus === false) {
                if (typeof inp.blur === 'function') inp.blur();
            } else {
                if (typeof inp.focus === 'function') inp.focus();
            }
        }
    };

    window.setSkuFilterMode = function (mode) {
        state.skuFilterMode = mode || 'ALL';
        document.querySelectorAll('.filter-pill[data-filter]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-filter') === state.skuFilterMode);
        });
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();
        applySkuFiltersAndRender();
        if (state.skuFilterMode === 'ARCHIVED' && typeof window.setGalleryMode === 'function') {
            window.setGalleryMode('ARCHIVED');
        }
        saveFotosUiCheckpointNow();
        if (state.skuFilterMode !== 'ALL') {
            syncFotosBackNav('sku_filter');
        }
    };

    function applySkuFiltersAndRender() {
        const q = normalizeSearchText(state.skuSearchQuery);
        const tokens = q ? q.split(' ').filter(Boolean) : [];
        const mode = state.skuFilterMode;
        const locKey = state.skuLocationFilter || 'ALL';
        const catFilterMeta = (state.skuCategoryFilter && state.skuCategoryFilter !== 'ALL')
            ? DEST_FOLDER_BY_KEY.get(state.skuCategoryFilter)
            : null;
        const requiredFolderId = catFilterMeta ? catFilterMeta.id : '';

        const matches = [];
        const products = state.products;
        const len = products.length;
        const tLen = tokens.length;
        const needChairBoundary = tLen > 0 && tokens.some((tk) => tk === 'silla' || tk === 'sillas' || tk === 'sillon' || tk === 'sillones');

        for (let i = 0; i < len; i++) {
            const p = products[i];
            if (mode === 'NO_PHOTO' && p.photoUrl) continue;
            if (mode === 'HAS_PHOTO' && !p.photoUrl) continue;
            if (mode === 'ARCHIVED' && !isSkuArchivedInFotos(p)) continue;
            if (mode === 'IN_INV' && !p.inInv) continue;
            if (requiredFolderId && p.destFolderId !== requiredFolderId) continue;
            if (!matchesLocationFilter(p, locKey)) continue;

            if (tLen > 0) {
                let ok = true;
                let paddedWords = '';
                for (let t = 0; t < tLen; t++) {
                    const tok = tokens[t];
                    if (tok === 'silla' || tok === 'sillas') {
                        if (!paddedWords && needChairBoundary) paddedWords = ' ' + p.searchNorm.replace(/[^a-z0-9]+/g, ' ') + ' ';
                        if (paddedWords.indexOf(' silla ') === -1 && paddedWords.indexOf(' sillas ') === -1) {
                            ok = false;
                            break;
                        }
                    } else if (tok === 'sillon' || tok === 'sillones') {
                        if (!paddedWords && needChairBoundary) paddedWords = ' ' + p.searchNorm.replace(/[^a-z0-9]+/g, ' ') + ' ';
                        if (paddedWords.indexOf(' sillon ') === -1 && paddedWords.indexOf(' sillones ') === -1) {
                            ok = false;
                            break;
                        }
                    } else if (p.searchNorm.indexOf(tok) === -1) {
                        ok = false;
                        break;
                    }
                }
                if (!ok) continue;
            }
            matches.push(p);
        }

        if (q) {
            matches.sort((a, b) => {
                const aExact = a.searchSkuNorm === q ? 0 : (a.searchSkuNorm.indexOf(q) === 0 ? 1 : (a.searchNameNorm.indexOf(q) === 0 ? 2 : 3));
                const bExact = b.searchSkuNorm === q ? 0 : (b.searchSkuNorm.indexOf(q) === 0 ? 1 : (b.searchNameNorm.indexOf(q) === 0 ? 2 : 3));
                if (aExact !== bExact) return aExact - bExact;
                const aQuot = (a.totalBodegaPiso > 0 || a.lpptStock > 0) ? 1 : 0;
                const bQuot = (b.totalBodegaPiso > 0 || b.lpptStock > 0) ? 1 : 0;
                if (aQuot !== bQuot) return bQuot - aQuot;
                if (a.inInv !== b.inInv) return a.inInv ? -1 : 1;
                return compareEsStrings(a.sku, b.sku);
            });
        }

        state.filteredProducts = matches;
        renderSkuResultsList();
    }

    function renderSkuResultsList() {
        const listEl = document.getElementById('skuResultsList');
        const badgeEl = document.getElementById('skuListCountBadge');
        if (!listEl) return;

        const totalMatches = state.filteredProducts.length;
        if (badgeEl) badgeEl.textContent = totalMatches.toLocaleString('es-MX');

        const slice = state.filteredProducts.slice(0, 120);
        if (!slice.length) {
            const rawTyped = cleanStr(state.skuSearchQuery).toUpperCase().replace(/\s+/g, '');
            const looksLikeSku = /^[A-Z0-9_-]{3,28}$/.test(rawTyped);
            listEl.innerHTML =
                '<div class="photo-empty-placeholder" style="display:flex;flex-direction:column;gap:8px;padding:18px 12px;">' +
                    '<span>Sin resultados</span>' +
                    (rawTyped.length >= 3
                        ? ('<button type="button" class="hdr-btn is-accent is-compact-btn" data-fotos-act="sync-sku" data-raw="' + escapeHtml(rawTyped) + '">↻ ERP "' + escapeHtml(rawTyped) + '"</button>')
                        : '') +
                    (looksLikeSku
                        ? ('<button type="button" class="hdr-btn is-neutral is-compact-btn" data-fotos-act="manual-sku" data-raw="' + escapeHtml(rawTyped) + '">+ SKU "' + escapeHtml(rawTyped) + '"</button>')
                        : '') +
                '</div>';
            return;
        }

        const selSku = state.selectedSku;
        const htmlParts = new Array(slice.length);
        for (let i = 0; i < slice.length; i++) {
            const p = slice[i];
            const isSel = p.sku === selSku;
            const fid = p.photoFileId || '';
            const safeDriveFid = isLocalTempPhotoId(fid) ? '' : fid;
            const thumb = p.photoUrl ? buildPhotoThumbUrl(p.photoUrl || safeDriveFid, 160) : '';
            const destMeta = DEST_FOLDER_BY_ID.get(p.destFolderId);
            const catShort = destMeta ? (destMeta.short || destMeta.name.replace(/^FOTOS\s+(DE\s+)?/i, '')) : (p.destFolderName || '').replace(/^FOTOS\s+(DE\s+)?/i, '');
            const bodPiso = Number(p.totalBodegaPiso) || 0;
            const lpptQ = Number(p.lpptStock) || 0;
            let stockBadgeHtml = '';
            if (bodPiso > 0) {
                stockBadgeHtml = '<span class="sku-stock-badge in-stock" title="Stock Bodega/Piso">Stock ' + bodPiso + (lpptQ > 0 ? (' + LPPT ' + lpptQ) : '') + '</span>';
            } else if (lpptQ > 0) {
                stockBadgeHtml = '<span class="sku-stock-badge in-lppt" title="Entrantes LPPT">LPPT ' + lpptQ + '</span>';
            } else if (p.hasStocksLoaded && p.inInv) {
                stockBadgeHtml = '<span class="sku-stock-badge zero-stock">0 pz</span>';
            }

            const subParts = [];
            if (p.modelo) subParts.push(p.modelo);
            if (p.variante && p.variante !== 'ESTÁNDAR' && normPlainCat(p.variante) !== normPlainCat(p.modelo)) subParts.push(p.variante);
            if (p.medidas) subParts.push(p.medidas);
            if (p.locSummary) subParts.push(p.locSummary);

            htmlParts[i] =
                '<div class="sku-item' + (isSel ? ' selected' : '') + '" data-sku="' + escapeHtml(p.sku) + '" data-fotos-act="select-sku">' +
                    '<div class="sku-mini-thumb">' +
                        (thumb
                            ? ('<img width="44" height="44" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(safeDriveFid) + '" onerror="handlePhotoImgError(this)">')
                            : '<span>—</span>') +
                    '</div>' +
                    '<div class="sku-item-info">' +
                        '<div class="sku-code-row">' +
                            '<span class="sku-code">' + escapeHtml(p.sku) + '</span>' +
                            '<span class="sku-status-badge ' + (p.photoUrl ? 'has-photo' : 'no-photo') + '">' +
                                (p.photoUrl ? 'Foto' : 'Sin foto') +
                            '</span>' +
                            (catShort ? ('<span class="sku-cat-chip">' + escapeHtml(catShort) + '</span>') : '') +
                            stockBadgeHtml +
                            (p.photoUrl
                                ? ('<span class="sku-quick-actions">' +
                                    '<button type="button" class="sku-quick-btn is-take" data-fotos-act="take-sku-row" data-sku="' + escapeHtml(p.sku) + '">Tomar</button>' +
                                    '<button type="button" class="sku-quick-btn is-del" data-fotos-act="del-loaded-sku" data-sku="' + escapeHtml(p.sku) + '" data-fid="' + escapeHtml(fid) + '">🗑</button>' +
                                   '</span>')
                                : '') +
                        '</div>' +
                        '<div class="sku-name">' + escapeHtml(p.displayName) + '</div>' +
                        (subParts.length ? ('<div class="sku-submeta">' + escapeHtml(subParts.join(' · ')) + '</div>') : '') +
                    '</div>' +
                '</div>';
        }
        const prevScrollTop = Number(listEl.scrollTop) || 0;
        listEl.innerHTML = htmlParts.join('');
        if (prevScrollTop > 0) listEl.scrollTop = prevScrollTop;
    }

    function updateSkuListSelectionInDom(prevSku, nextSku) {
        const listEl = document.getElementById('skuResultsList');
        if (!listEl) return;
        const items = listEl.querySelectorAll('.sku-item');
        for (let i = 0; i < items.length; i++) {
            const el = items[i];
            const sk = el.getAttribute('data-sku');
            if (sk === prevSku && sk !== nextSku) el.classList.remove('selected');
            else if (sk === nextSku) el.classList.add('selected');
        }
    }

    function findMatchingPhotoCandidateForSku(skuRaw, prod) {
        const sku = cleanStr(skuRaw).toUpperCase();
        if (!sku || typeof extractExplicitSkuFromFileName !== 'function') return null;
        const ownFid = cleanStr((prod && prod.photoFileId) || (prod && prod.photoUrl ? extractDriveFileId(prod.photoUrl) : ''));

        // 1) Bandeja SUBIR (incluye fotos locales recién seleccionadas antes de subir al servidor)
        const inboxList = Array.isArray(state.inboxFiles) ? state.inboxFiles : [];
        for (let i = 0; i < inboxList.length; i++) {
            const f = inboxList[i];
            if (!f || !f.id || isDocumentInboxItem(f)) continue;
            if (ownFid && cleanStr(f.id) === ownFid) continue;
            if (extractExplicitSkuFromFileName(f.name) !== sku) continue;
            return {
                id: cleanStr(f.id),
                name: cleanStr(f.name),
                shortcutId: cleanStr(f.shortcutId),
                viewUrl: cleanStr(f.viewUrl) || (!isLocalTempPhotoId(f.id) ? ('https://drive.google.com/file/d/' + cleanStr(f.id) + '/view?usp=sharing') : ''),
                thumbDataUrl: f.thumbDataUrl || '',
                localDataUrl: f.localDataUrl || '',
                fromLoaded: false,
                skuOrigin: cleanStr(f.skuOrigin),
                _autoMatchedForSku: sku
            };
        }

        // 2) Archivadas
        const archList = (typeof getArchivedPhotosList === 'function')
            ? getArchivedPhotosList()
            : (Array.isArray(state.archivedFiles) ? state.archivedFiles : []);
        for (let i = 0; i < archList.length; i++) {
            const a = archList[i];
            if (!a || !a.id) continue;
            const fid = cleanStr(a.id);
            if (!fid || (ownFid && fid === ownFid)) continue;
            const label = cleanStr(a.name || (state.loadedFileNamesById && state.loadedFileNamesById[fid]) || '');
            if (!label || extractExplicitSkuFromFileName(label) !== sku) continue;
            return {
                id: fid,
                name: label,
                viewUrl: cleanStr(a.viewUrl) || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                thumbDataUrl: '',
                localDataUrl: '',
                fromLoaded: true,
                fromArchived: true,
                skuOrigin: '',
                _autoMatchedForSku: sku
            };
        }

        // 3) Cargadas / Portadas / Drive (excluyendo la propia foto ya asignada en ACTUAL)
        const nameMap = (state.loadedFileNamesById && typeof state.loadedFileNamesById === 'object') ? state.loadedFileNamesById : {};
        const nameKeys = Object.keys(nameMap);
        for (let i = 0; i < nameKeys.length; i++) {
            const fid = cleanStr(nameKeys[i]);
            if (!fid || (ownFid && fid === ownFid) || isLocalTempPhotoId(fid)) continue;
            const label = cleanStr(nameMap[fid]);
            if (!label || extractExplicitSkuFromFileName(label) !== sku) continue;
            return {
                id: fid,
                name: label,
                viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
                thumbDataUrl: '',
                localDataUrl: '',
                fromLoaded: true,
                skuOrigin: '',
                _autoMatchedForSku: sku
            };
        }

        // 4) Taxonomías visuales cargadas (portadas, telas, maderas, tela_madera, materiales)
        if (typeof visualState !== 'undefined' && visualState && visualState.mcpTaxonomyAssetsByCategory) {
            const taxByCat = visualState.mcpTaxonomyAssetsByCategory;
            const taxCats = Object.keys(taxByCat);
            for (let ci = 0; ci < taxCats.length; ci++) {
                const arr = Array.isArray(taxByCat[taxCats[ci]]) ? taxByCat[taxCats[ci]] : [];
                for (let ai = 0; ai < arr.length; ai++) {
                    const it = arr[ai];
                    if (!it) continue;
                    const fid = cleanStr(it.file_id || extractDriveFileId(it.drive_view_url || it.url_drive || ''));
                    if (!fid || (ownFid && fid === ownFid)) continue;
                    const label = cleanStr(it.display_name || it.label || it.file_name || it.raw_name || '');
                    if (!label || extractExplicitSkuFromFileName(label) !== sku) continue;
                    return {
                        id: fid,
                        name: label,
                        viewUrl: cleanStr(it.drive_view_url || it.url_drive) || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                        thumbDataUrl: '',
                        localDataUrl: '',
                        fromLoaded: true,
                        skuOrigin: '',
                        _autoMatchedForSku: sku
                    };
                }
            }
        }
        return null;
    }

    window.selectSkuProduct = function (skuRaw, opts) {
        const sku = cleanStr(skuRaw).toUpperCase();
        const prod = state.productBySku.get(sku);
        if (!prod) return;

        const prevSku = state.selectedSku;
        state.selectedSku = sku;
        hideAssignFeedback();

        const destSel = document.getElementById('destFolderSelect');
        if (destSel && prod.destFolderId) destSel.value = prod.destFolderId;

        if (!(opts && opts.skipAutoPhotoMatch) && typeof visualState !== 'undefined' && visualState.workMode === 'SKU') {
            const hasManualPhoto = Boolean(state.selectedPhotoItem && state.selectedPhotoItem.id && !state.selectedPhotoItem._autoMatchedForSku);
            if (!hasManualPhoto) {
                const matchedPhoto = findMatchingPhotoCandidateForSku(sku, prod);
                if (matchedPhoto) {
                    state.selectedInboxFileId = matchedPhoto.id;
                    state.selectedPhotoItem = matchedPhoto;
                    updateGallerySelectionInDom();
                } else if (state.selectedPhotoItem && state.selectedPhotoItem._autoMatchedForSku) {
                    state.selectedInboxFileId = '';
                    state.selectedPhotoItem = null;
                    updateGallerySelectionInDom();
                }
            }
        }

        updateSkuListSelectionInDom(prevSku, sku);
        renderSelectedProductStage();
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        if (!(opts && opts.skipBackSync)) {
            syncFotosBackNav('selected_sku');
        }
    };

    window.clearSelectedSku = function () {
        if (!state.selectedSku) return;
        const prevSku = state.selectedSku;
        state.selectedSku = '';
        if (state.selectedPhotoItem && state.selectedPhotoItem._autoMatchedForSku) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
            updateGallerySelectionInDom();
        }
        updateSkuListSelectionInDom(prevSku, '');
        hideAssignFeedback();
        renderSelectedProductStage();
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
    };

    function getActiveSelectedPhotoObject() {
        if (state.selectedPhotoItem && state.selectedPhotoItem.id) {
            return state.selectedPhotoItem;
        }
        if (state.selectedInboxFileId) {
            const f = state.inboxFiles.find((it) => it.id === state.selectedInboxFileId);
            if (f) {
                return {
                    id: f.id,
                    name: f.name,
                    viewUrl: f.viewUrl || ('https://drive.google.com/file/d/' + f.id + '/view?usp=sharing'),
                    thumbDataUrl: f.thumbDataUrl || '',
                    localDataUrl: f.localDataUrl || '',
                    fromLoaded: false,
                    skuOrigin: ''
                };
            }
        }
        return null;
    }

    let _lastRenderedStageSku = '';
    function invalidateStageRenderCache() {
        _lastRenderedStageSku = '';
    }

    function renderSelectedProductStage(opts) {
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        const rowBadge = document.getElementById('selectedRowBadge');
        const btnOpenCotizador = document.getElementById('btnOpenInCotizadorStage');
        const btnClearSku = document.getElementById('btnClearSelectedSku');
        const autoDestPill = document.getElementById('autoDestFolderPill');
        const linkedFabricChip = document.getElementById('skuLinkedFabricChip');
        const linkedWoodChip = document.getElementById('skuLinkedWoodChip');
        const colASku = document.getElementById('selColASku');
        const colBName = document.getElementById('selColBName');
        const catLabel = document.getElementById('selCategoryLabel');
        const moVarVal = document.getElementById('selModelVariantVal');
        const dimsFinVal = document.getElementById('selDimsFinishVal');
        const locWrap = document.getElementById('selLocationsWrap');
        const locSummaryBadge = document.getElementById('selLocationsSummaryBadge');
        const locGrid = document.getElementById('selLocationsGrid');
        const sibWrap = document.getElementById('selSiblingVariantsWrap');
        const sibList = document.getElementById('selSiblingVariantsList');

        const curOpenLink = document.getElementById('curPhotoOpenLink');
        const curTakeBtn = document.getElementById('curPhotoTakeBtn');
        const curReturnBtn = document.getElementById('curPhotoReturnBtn');
        const curUnlinkBtn = document.getElementById('curPhotoUnlinkBtn');
        const curArchiveBtn = document.getElementById('curPhotoArchiveBtn');
        const curDeleteBtn = document.getElementById('curPhotoDeleteBtn');
        const curCanvas = document.getElementById('curPhotoCanvas');
        const quickNameEl = document.getElementById('skuQuickName');
        const quickSkuEl = document.getElementById('skuQuickSku');
        const quickCatEl = document.getElementById('skuQuickCat');

        if (!prod) {
            _lastRenderedStageSku = '';
            if (rowBadge) rowBadge.textContent = '—';
            if (btnOpenCotizador) btnOpenCotizador.classList.add('hidden');
            if (btnClearSku) btnClearSku.classList.add('hidden');
            if (autoDestPill) autoDestPill.textContent = '📁 Auto';
            if (linkedFabricChip) {
                linkedFabricChip.classList.add('hidden');
                linkedFabricChip.innerHTML = '';
            }
            if (linkedWoodChip) {
                linkedWoodChip.classList.add('hidden');
                linkedWoodChip.innerHTML = '';
            }
            if (colASku) colASku.textContent = '—';
            if (colBName) colBName.textContent = '—';
            if (catLabel) catLabel.textContent = '—';
            if (quickNameEl) quickNameEl.textContent = 'Elige un SKU';
            if (quickSkuEl) quickSkuEl.textContent = '—';
            if (quickCatEl) quickCatEl.textContent = '—';
            if (moVarVal) moVarVal.textContent = '—';
            if (dimsFinVal) dimsFinVal.textContent = '—';
            if (locWrap) locWrap.classList.add('hidden');
            if (locGrid) locGrid.innerHTML = '';
            if (sibWrap) sibWrap.classList.add('hidden');
            if (sibList) sibList.innerHTML = '';
            if (curOpenLink) curOpenLink.classList.add('hidden');
            if (curTakeBtn) curTakeBtn.classList.add('hidden');
            if (curReturnBtn) curReturnBtn.classList.add('hidden');
            if (curUnlinkBtn) curUnlinkBtn.classList.add('hidden');
            if (curArchiveBtn) curArchiveBtn.classList.add('hidden');
            if (curDeleteBtn) curDeleteBtn.classList.add('hidden');
            if (curCanvas) curCanvas.innerHTML = '<div class="photo-empty-placeholder">Sin foto</div>';
            if (typeof renderSelectedSkuViewsControls === 'function') {
                renderSelectedSkuViewsControls(null);
            }
            if (typeof renderSelectedSkuVideoControls === 'function') {
                renderSelectedSkuVideoControls(null);
            }
            renderNewPhotoStage();
            return;
        }

        const onlyPhotoStage = Boolean(opts && opts.onlyPhotoStage && _lastRenderedStageSku === prod.sku);

        if (!onlyPhotoStage) {
            _lastRenderedStageSku = prod.sku;
            if (typeof applyProductInfoOverrideToProd === 'function') {
                applyProductInfoOverrideToProd(prod);
            }

            if (btnOpenCotizador) btnOpenCotizador.classList.remove('hidden');
            if (btnClearSku) btnClearSku.classList.remove('hidden');
            if (rowBadge) {
                rowBadge.textContent = prod.inSheet1 ? (prod.rowNumber ? ('Fila ' + prod.rowNumber) : 'Hoja 1') : 'Nuevo';
            }
            const autoDestMeta = resolveCategoryDestFolderForProduct(prod.categoria, prod.tipo, prod.displayName);
            prod.destFolderId = autoDestMeta.id;
            prod.destFolderName = autoDestMeta.name;
            const destSel = document.getElementById('destFolderSelect');
            if (destSel && prod.destFolderId) destSel.value = prod.destFolderId;

            const shortCatName = prod.destFolderName.replace(/^FOTOS\s+(DE\s+)?/i, '');
            const cleanModelPill = cleanStr(prod.modelo || '').toUpperCase();
            const folderPathLabel = (cleanModelPill && cleanModelPill.length >= 2 && !/^(?:ESTANDAR|STANDARD|PRODUCTO|ACCESORIO|ACCESORIOS|SIN|VARIOS|OTRO|OTROS|GENERICO|GENERAL|MUEBLE|MUEBLES|N\/A|NA|-+)$/i.test(cleanModelPill))
                ? (shortCatName + ' / ' + cleanModelPill)
                : shortCatName;
            if (autoDestPill) autoDestPill.textContent = '📁 ' + folderPathLabel;
            if (colASku) colASku.textContent = prod.sku;
            if (colBName) colBName.textContent = prod.colBName || prod.displayName;
            if (catLabel) catLabel.textContent = shortCatName;
            if (quickNameEl) quickNameEl.textContent = prod.colBName || prod.displayName || prod.sku;
            if (quickSkuEl) quickSkuEl.textContent = prod.sku;
            if (quickCatEl) quickCatEl.textContent = shortCatName;

            const buildLinkedSwatchImgHtml = (url, withLightboxAttr) => {
                const swThumb = resolveVisualThumbSrcInFotos(url, 140);
                const swFull = resolveVisualThumbSrcInFotos(url, 900);
                const swFid = extractDriveFileId(url);
                return '<img width="22" height="22" loading="lazy" decoding="async" src="' + escapeHtml(swThumb) + '" alt="" referrerpolicy="no-referrer" ' +
                    'data-drive-id="' + escapeHtml(swFid) + '"' +
                    (withLightboxAttr ? (' data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(swFull) + '"') : '') +
                    ' onerror="handlePhotoImgError(this)">';
            };

            if (linkedFabricChip) {
                const matchedFab = (typeof findMatchingUploadedFabricForProduct === 'function')
                    ? findMatchingUploadedFabricForProduct(prod)
                    : null;
                const fabEntries = (typeof getUploadedFabricEntriesInFotos === 'function')
                    ? getUploadedFabricEntriesInFotos().slice().sort((a, b) => compareEsStrings(a.label, b.label))
                    : [];
                if (fabEntries.length || (matchedFab && matchedFab.url)) {
                    const explicitKey = cleanStr(prod._fabricSwatchKey || '').toUpperCase();
                    let autoFab = matchedFab;
                    if (explicitKey && typeof findMatchingUploadedFabricForProduct === 'function') {
                        const prevFk = prod._fabricSwatchKey;
                        prod._fabricSwatchKey = '';
                        autoFab = findMatchingUploadedFabricForProduct(prod);
                        prod._fabricSwatchKey = prevFk;
                    }
                    const autoLabel = (autoFab && autoFab.label)
                        ? ('🧵 Auto: ' + autoFab.label)
                        : '🧵 Sin tela';
                    const optsHtml = [
                        '<option value=""' + (!explicitKey ? ' selected' : '') + '>' + escapeHtml(autoLabel) + '</option>',
                        '<option value="__NONE__"' + (explicitKey === '__NONE__' ? ' selected' : '') + '>🧵 ✕ Sin tela</option>'
                    ];
                    for (let fIdx = 0; fIdx < fabEntries.length; fIdx++) {
                        const fe = fabEntries[fIdx];
                        const isSel = explicitKey === fe.overrideKey;
                        optsHtml.push('<option value="' + escapeHtml(fe.overrideKey) + '"' + (isSel ? ' selected' : '') + '>🧵 ' + escapeHtml(fe.label) + '</option>');
                    }
                    const thumbHtml = (matchedFab && matchedFab.url) ? buildLinkedSwatchImgHtml(matchedFab.url, true) : '';
                    linkedFabricChip.innerHTML =
                        thumbHtml +
                        '<select id="skuFabricAssignSelect" class="sku-fabric-assign-select" aria-label="Seleccionar tela asignada" onchange="assignFabricSwatchToSelectedProduct(this.value)">' +
                            optsHtml.join('') +
                        '</select>';
                    linkedFabricChip.onclick = null;
                    linkedFabricChip.classList.remove('hidden');
                } else {
                    linkedFabricChip.classList.add('hidden');
                    linkedFabricChip.innerHTML = '';
                    linkedFabricChip.onclick = null;
                }
            }

            if (linkedWoodChip) {
                const matchedWood = (typeof findMatchingUploadedWoodForProduct === 'function')
                    ? findMatchingUploadedWoodForProduct(prod)
                    : null;
                const woodEntries = (typeof getSelectableWoodEntriesInFotos === 'function')
                    ? getSelectableWoodEntriesInFotos()
                    : [];
                if (woodEntries.length || (matchedWood && matchedWood.url)) {
                    const explicitWk = cleanStr(prod._woodSwatchKey || '').toUpperCase();
                    let autoWood = matchedWood;
                    if (explicitWk && typeof findMatchingUploadedWoodForProduct === 'function') {
                        const prevWk = prod._woodSwatchKey;
                        prod._woodSwatchKey = '';
                        autoWood = findMatchingUploadedWoodForProduct(prod);
                        prod._woodSwatchKey = prevWk;
                    }
                    const autoWLabel = (autoWood && autoWood.label)
                        ? ('🪵 Auto: ' + autoWood.label)
                        : '🪵 Sin madera';
                    const wOptsHtml = [
                        '<option value=""' + (!explicitWk ? ' selected' : '') + '>' + escapeHtml(autoWLabel) + '</option>',
                        '<option value="__NONE__"' + (explicitWk === '__NONE__' ? ' selected' : '') + '>🪵 ✕ Sin madera</option>'
                    ];
                    for (let wIdx = 0; wIdx < woodEntries.length; wIdx++) {
                        const we = woodEntries[wIdx];
                        const isSel = explicitWk === we.overrideKey;
                        const optLbl = we.providersText ? (we.label + ' (' + we.providersText + ')') : we.label;
                        wOptsHtml.push('<option value="' + escapeHtml(we.overrideKey) + '"' + (isSel ? ' selected' : '') + '>🪵 ' + escapeHtml(optLbl) + '</option>');
                    }
                    const wThumbHtml = (matchedWood && matchedWood.url) ? buildLinkedSwatchImgHtml(matchedWood.url, true) : '';
                    linkedWoodChip.innerHTML =
                        wThumbHtml +
                        '<select id="skuWoodAssignSelect" class="sku-fabric-assign-select" aria-label="Seleccionar madera asignada" onchange="assignWoodSwatchToSelectedProduct(this.value)">' +
                            wOptsHtml.join('') +
                        '</select>';
                    linkedWoodChip.onclick = null;
                    linkedWoodChip.classList.remove('hidden');
                } else {
                    linkedWoodChip.classList.add('hidden');
                    linkedWoodChip.innerHTML = '';
                    linkedWoodChip.onclick = null;
                }
            }

            if (moVarVal) {
                const mvParts = [];
                if (prod.modelo) mvParts.push(prod.modelo);
                if (prod.variante && prod.variante !== 'ESTÁNDAR' && normPlainCat(prod.variante) !== normPlainCat(prod.modelo)) {
                    mvParts.push(prod.variante);
                } else if (!mvParts.length && prod.tipo) {
                    mvParts.push(prod.tipo);
                }
                moVarVal.textContent = mvParts.length ? mvParts.join(' · ') : (prod.tipo || 'Estándar');
            }

            if (dimsFinVal) {
                const dfParts = [];
                if (prod.medidas) dfParts.push(prod.medidas);
                if (prod.acabado) dfParts.push(prod.acabado);
                dimsFinVal.textContent = dfParts.length ? dfParts.join(' · ') : (prod.categoria || '—');
            }

            // Renderizar las 11 ubicaciones oficiales (LPPT + 10 posiciones Bodega/Piso)
            if (locWrap && locGrid) {
                const st = Array.isArray(prod.st) ? prod.st : emptyFotosStocks();
                const bodPiso = Number(prod.totalBodegaPiso) || 0;
                const lpptQ = Number(prod.lpptStock) || 0;
                const summaryParts = ['Bodega/Piso: ' + bodPiso];
                if (lpptQ > 0) summaryParts.push('LPPT: ' + lpptQ);
                if (prod.precio) summaryParts.push(prod.precio);
                if (locSummaryBadge) locSummaryBadge.textContent = summaryParts.join(' · ');

                const chipsHtml = [];
                for (let w = 0; w < FOTOS_WAREHOUSES.length; w++) {
                    const wh = FOTOS_WAREHOUSES[w];
                    const qty = Math.max(0, Number(st[w]) || 0);
                    const semClass = qty <= 0 ? 'sem-red' : (qty <= 2 ? 'sem-yellow' : 'sem-green');
                    const lpptClass = wh.isLppt ? ' is-lppt' : '';
                    const labelText = (wh.isLppt && qty > 0)
                        ? ('LPPT: ' + qty + (prod.fe ? (' · ' + prod.fe) : ''))
                        : (wh.short || wh.label);
                    chipsHtml.push(
                        '<div class="loc-stock-chip ' + semClass + lpptClass + '" title="' + escapeHtml(wh.label) + '">' +
                            '<span class="loc-stock-lbl"><span class="loc-stock-dot"></span><span>' + escapeHtml(labelText) + '</span></span>' +
                            '<span class="loc-stock-val">' + qty + '</span>' +
                        '</div>'
                    );
                }
                locGrid.innerHTML = chipsHtml.join('');
                locWrap.classList.remove('hidden');
            }

            if (sibWrap && sibList) {
                const gk = prod._groupKey || buildProductGroupKey(prod);
                const sibs = (gk && state.siblingsByGroupKey.get(gk)) || [];
                if (sibs.length > 1) {
                    sibList.innerHTML = sibs.slice(0, 24).map((sItem) => {
                        const isAct = sItem.sku === prod.sku;
                        const vLabel = (sItem.variante && sItem.variante !== 'ESTÁNDAR' && normPlainCat(sItem.variante) !== normPlainCat(sItem.modelo))
                            ? sItem.variante
                            : (sItem.acabado || sItem.medidas || sItem.sku);
                        return '<button type="button" class="sib-var-pill' + (isAct ? ' active' : '') + '" data-fotos-act="select-sku" data-sku="' + escapeHtml(sItem.sku) + '" title="' + escapeHtml(sItem.sku + ' · ' + sItem.displayName) + '">' +
                            '<span class="sib-var-dot' + (sItem.photoUrl ? ' has-photo' : '') + '"></span>' +
                            '<span>' + escapeHtml(sItem.sku) + ' · ' + escapeHtml(vLabel.slice(0, 26)) + '</span>' +
                        '</button>';
                    }).join('');
                    sibWrap.classList.remove('hidden');
                } else {
                    sibWrap.classList.add('hidden');
                    sibList.innerHTML = '';
                }
            }
        }

        const savedSession = state.sessionSavedBySku.get(prod.sku) || null;
        const curStageTitle = curCanvas && curCanvas.parentElement
            ? curCanvas.parentElement.querySelector('.photo-stage-title')
            : null;

        const hasSelPhoto = !!getActiveSelectedPhotoObject();
        const showBeforeVsLoaded = savedSession && !hasSelPhoto;
        const leftUrl = showBeforeVsLoaded ? (savedSession.previousUrl || '') : prod.photoUrl;

        if (curStageTitle) {
            curStageTitle.textContent = showBeforeVsLoaded ? 'Anterior' : 'Actual';
        }

        const prodVideoUrl = (typeof getProductVideoUrlInFotos === 'function') ? getProductVideoUrlInFotos(prod.sku) : '';
        const videoPlayOverlayHtml = prodVideoUrl
            ? ('<button type="button" class="sku-photo-video-play-btn" data-fotos-act="play-sku-video" data-sku="' + escapeHtml(prod.sku) + '" title="Reproducir video" aria-label="Reproducir video de ' + escapeHtml(prod.sku) + '">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="8,5 19,12 8,19" fill="currentColor"></polygon></svg>' +
              '</button>')
            : '';

        if (leftUrl) {
            const fid = extractDriveFileId(leftUrl);
            const previewSrc = (!showBeforeVsLoaded && savedSession && savedSession.localDataUrl)
                ? savedSession.localDataUrl
                : buildPhotoThumbUrl(leftUrl || fid, 600);
            const lightboxSrc = (!showBeforeVsLoaded && savedSession && savedSession.localDataUrl)
                ? savedSession.localDataUrl
                : buildPhotoThumbUrl(leftUrl || fid, 1000);
            if (curOpenLink) {
                curOpenLink.href = leftUrl;
                curOpenLink.classList.remove('hidden');
            }
            if (curTakeBtn) curTakeBtn.classList.remove('hidden');
            if (curReturnBtn) curReturnBtn.classList.remove('hidden');
            if (curUnlinkBtn) curUnlinkBtn.classList.remove('hidden');
            if (curArchiveBtn) curArchiveBtn.classList.remove('hidden');
            if (curDeleteBtn) curDeleteBtn.classList.remove('hidden');
            if (curCanvas) {
                curCanvas.innerHTML =
                    '<img width="360" height="270" src="' + escapeHtml(previewSrc) + '" alt="' + escapeHtml(prod.sku) + '" decoding="async" fetchpriority="high" style="width:auto;height:auto;" referrerpolicy="no-referrer" ' +
                    'data-drive-id="' + escapeHtml(fid) + '" ' +
                    'data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(lightboxSrc) + '" ' +
                    'onerror="handlePhotoImgError(this)">' +
                    videoPlayOverlayHtml;
            }
        } else {
            if (curOpenLink) curOpenLink.classList.add('hidden');
            if (curTakeBtn) curTakeBtn.classList.add('hidden');
            if (curReturnBtn) curReturnBtn.classList.add('hidden');
            if (curUnlinkBtn) curUnlinkBtn.classList.add('hidden');
            if (curArchiveBtn) curArchiveBtn.classList.add('hidden');
            if (curDeleteBtn) curDeleteBtn.classList.add('hidden');
            if (curCanvas) {
                curCanvas.innerHTML = '<div class="photo-empty-placeholder">Sin foto</div>' + videoPlayOverlayHtml;
            }
        }

        if (!onlyPhotoStage) {
            if (typeof renderSelectedSkuViewsControls === 'function') {
                renderSelectedSkuViewsControls(prod);
            }
            if (typeof renderSelectedSkuVideoControls === 'function') {
                renderSelectedSkuVideoControls(prod);
            }
        }

        renderNewPhotoStage();
    }

    function renderNewPhotoStage() {
        const stageCard = document.getElementById('newPhotoStageCard');
        const stageTitle = document.getElementById('newPhotoStageTitle');
        const clearBtn = document.getElementById('clearSelectedInboxBtn');
        const delBtn = document.getElementById('deleteSelectedPhotoBtn');
        const canvas = document.getElementById('newPhotoCanvas');
        const footWrap = document.getElementById('newPhotoFootWrap');
        const footText = document.getElementById('newPhotoFileText');
        if (!canvas || !stageCard) return;

        const selPhoto = getActiveSelectedPhotoObject();
        const savedSession = (!selPhoto && state.selectedSku)
            ? (state.sessionSavedBySku.get(state.selectedSku) || null)
            : null;

        stageCard.classList.remove('is-new-selected', 'is-just-saved');

        if (selPhoto) {
            stageCard.classList.add('is-new-selected');
            if (stageTitle) {
                stageTitle.textContent = selPhoto.fromLoaded
                    ? ('Tomada (' + (selPhoto.skuOrigin || 'Cargada') + ')')
                    : 'SUBIR PREN';
            }
            if (clearBtn) clearBtn.classList.remove('hidden');
            if (delBtn) delBtn.classList.remove('hidden');
            const safeSelFid = isLocalTempPhotoId(selPhoto.id) ? '' : cleanStr(selPhoto.id);
            const previewUrl = selPhoto.localDataUrl || selPhoto.thumbDataUrl || buildPhotoThumbUrl(selPhoto.viewUrl || safeSelFid, 600);
            const lightboxUrl = selPhoto.localDataUrl || buildPhotoThumbUrl(selPhoto.viewUrl || safeSelFid, 1000);
            canvas.innerHTML =
                '<img width="360" height="270" src="' + escapeHtml(previewUrl) + '" alt="' + escapeHtml(selPhoto.name) + '" decoding="async" fetchpriority="high" style="width:auto;height:auto;" referrerpolicy="no-referrer" ' +
                'data-drive-id="' + escapeHtml(safeSelFid) + '" ' +
                'data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(lightboxUrl) + '" ' +
                'onerror="handlePhotoImgError(this)">';
            if (footWrap) footWrap.classList.remove('hidden');
            if (footText) footText.textContent = selPhoto.name;
            return;
        }

        if (savedSession) {
            stageCard.classList.add('is-just-saved');
            if (stageTitle) stageTitle.textContent = savedSession.rowNumber ? ('✅ Fila ' + savedSession.rowNumber) : '✅ Guardada';
            if (clearBtn) clearBtn.classList.add('hidden');
            if (delBtn) delBtn.classList.remove('hidden');
            const rawSavedFid = cleanStr(savedSession.fileId);
            const safeSavedFid = isLocalTempPhotoId(rawSavedFid) ? '' : (rawSavedFid || extractDriveFileId(savedSession.newUrl));
            const savedPreview = savedSession.localDataUrl || buildPhotoThumbUrl(savedSession.newUrl || safeSavedFid, 600);
            const savedLightbox = savedSession.localDataUrl || buildPhotoThumbUrl(savedSession.newUrl || safeSavedFid, 1000);
            canvas.innerHTML =
                '<img width="360" height="270" src="' + escapeHtml(savedPreview) + '" alt="' + escapeHtml(savedSession.sku) + '" decoding="async" fetchpriority="high" style="width:auto;height:auto;" referrerpolicy="no-referrer" ' +
                'data-drive-id="' + escapeHtml(safeSavedFid) + '" ' +
                'data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(savedLightbox) + '" ' +
                'onerror="handlePhotoImgError(this)">';
            if (footWrap) footWrap.classList.remove('hidden');
            if (footText) {
                const safeLinkHref = /^https?:\/\//i.test(cleanStr(savedSession.newUrl))
                    ? (' · <a href="' + escapeHtml(savedSession.newUrl) + '" target="_blank" rel="noopener" style="color:#6EE7B7;font-weight:800;">↗</a>')
                    : ' · Pendiente';
                footText.innerHTML = escapeHtml(savedSession.fileName || savedSession.destFolderName) + safeLinkHref;
            }
            return;
        }

        if (stageTitle) stageTitle.textContent = 'Nueva';
        if (clearBtn) clearBtn.classList.add('hidden');
        if (delBtn) delBtn.classList.add('hidden');
        if (footWrap) footWrap.classList.add('hidden');
        canvas.innerHTML = '<div class="photo-empty-placeholder">Sube o arrastra</div>';
    }

    function updateAssignButtonState() {
        const btn = document.getElementById('btnAssignPhotoNow');
        const selPhoto = getActiveSelectedPhotoObject();
        const isSkuMode = (typeof visualState === 'undefined' || !visualState || visualState.workMode === 'SKU');
        const canAssign = !!(state.selectedSku && selPhoto);
        if (btn) {
            btn.disabled = !canAssign;
            btn.textContent = 'Guardar';
        }
        const quickBar = document.getElementById('mobileQuickSaveBar');
        const quickSku = document.getElementById('mobileQuickSaveSku');
        const quickBtn = document.getElementById('btnMobileQuickSaveNow');
        const showQuick = isSkuMode && canAssign;
        if (quickBar) quickBar.classList.toggle('hidden', !showQuick);
        if (quickSku) quickSku.textContent = state.selectedSku || '—';
        if (quickBtn) quickBtn.disabled = !canAssign;
        if (document.body && document.body.classList) {
            document.body.classList.toggle('has-mobile-quick-save', showQuick);
        }
        if (typeof syncVisualStageSelectedGalleryPreview === 'function') {
            syncVisualStageSelectedGalleryPreview();
        }
    }

    function showAssignFeedback(msgHtml, isOk) {
        const box = document.getElementById('assignFeedbackBox');
        if (!box) return;
        box.innerHTML = msgHtml;
        box.className = 'assign-feedback-banner ' + (isOk ? 'ok' : 'err');
    }

    function hideAssignFeedback() {
        const box = document.getElementById('assignFeedbackBox');
        if (!box) return;
        box.innerHTML = '';
        box.className = 'assign-feedback-banner hidden';
    }

    window.setGalleryMode = function (mode) {
        const nextMode = mode === 'LOADED'
            ? 'LOADED'
            : (mode === 'ARCHIVED' ? 'ARCHIVED' : (mode === 'UNLOADED' ? 'UNLOADED' : 'INBOX'));
        state.galleryMode = nextMode;
        state.galleryRenderLimit = 240;
        const tabInbox = document.getElementById('tabGalleryInbox');
        const tabLoaded = document.getElementById('tabGalleryLoaded');
        const tabArchived = document.getElementById('tabGalleryArchived');
        const tabUnloaded = document.getElementById('tabGalleryUnloaded');
        if (tabInbox) tabInbox.classList.toggle('active', state.galleryMode === 'INBOX');
        if (tabLoaded) tabLoaded.classList.toggle('active', state.galleryMode === 'LOADED');
        if (tabArchived) tabArchived.classList.toggle('active', state.galleryMode === 'ARCHIVED');
        if (tabUnloaded) tabUnloaded.classList.toggle('active', state.galleryMode === 'UNLOADED');
        renderInboxGallery();
        saveFotosUiCheckpointNow();
        if (state.galleryMode !== 'INBOX') {
            syncFotosBackNav('gallery_mode');
            if (!state.loadedDriveFiles.length && state.unlocked && !state.inboxLoading) {
                window.refreshInboxOnly(false, { silent: true, includeDriveInventory: true });
            }
        }
    };

    window.clearInboxSearch = function (opts) {
        const inp = document.getElementById('inboxSearchInput');
        const clr = document.getElementById('inboxSearchClearBtn');
        if (inp) inp.value = '';
        if (clr) clr.classList.add('hidden');
        state.inboxSearchQuery = '';
        state.galleryRenderLimit = 240;
        renderInboxGallery();
        saveFotosUiCheckpointNow();
        if (inp) {
            if (opts && opts.focus === false) {
                if (typeof inp.blur === 'function') inp.blur();
            } else if (opts && opts.focus === true) {
                if (typeof inp.focus === 'function') inp.focus();
            }
        }
    };

    window.refreshInboxOnly = async function (manualRefresh, opts) {
        if (state.inboxLoading) return;
        const forceRefresh = Boolean(manualRefresh || (opts && opts.forceRefresh));
        const isSilent = !!(opts && opts.silent) && !forceRefresh;
        if (isSilent && Date.now() < _inboxRateLimitBackoffUntilMs) {
            setFotosLiveStatus('syncing', 'Sincronizando...');
            return;
        }
        state.inboxLoading = true;
        state.driveInvPollCounter = (Number(state.driveInvPollCounter) || 0) + 1;
        const btnInb = document.getElementById('btnRefreshInbox');
        if (!isSilent && btnInb) { btnInb.disabled = true; btnInb.textContent = '↻...'; }
        const container = document.getElementById('inboxGalleryContainer');
        if (!isSilent && container && !state.inboxFiles.length && state.galleryMode === 'INBOX') {
            container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">Cargando...</div>';
        }

        const loadedCountKnown = Object.keys(state.loadedFileNamesById || {}).length;
        const needLoadedNames = Boolean(forceRefresh || loadedCountKnown === 0);
        const wantDriveInventory = Boolean(
            forceRefresh ||
            (opts && opts.includeDriveInventory) ||
            (state.galleryMode !== 'INBOX' && !state.loadedDriveFiles.length) ||
            (state.driveInvPollCounter % 15 === 1 && state.galleryMode !== 'INBOX')
        );
        const inboxTimeoutMs = 75000;
        let res = null;
        try {
            const listPayload = Object.assign({
                deviceId: getFotosPresenceDeviceId(),
                sinceRev: (forceRefresh || wantDriveInventory) ? '' : cleanStr(state.inboxRev),
                includeDocuments: true,
                includeLoadedNames: needLoadedNames,
                includeDriveInventory: wantDriveInventory,
                forceRefresh: forceRefresh
            }, buildOwnerAuthPayload());
            res = await callWebAppPost('fotos_subir_list', listPayload, inboxTimeoutMs);
            if ((!res || res.unavailable) && !isSilent && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
                const retryPayload = Object.assign({
                    deviceId: getFotosPresenceDeviceId(),
                    sinceRev: '',
                    includeDocuments: true,
                    includeLoadedNames: false,
                    forceRefresh: forceRefresh
                }, buildOwnerAuthPayload());
                res = await callWebAppPost('fotos_subir_list', retryPayload, inboxTimeoutMs);
            }
        } finally {
            state.inboxLoading = false;
            if (!isSilent && btnInb) { btnInb.disabled = false; btnInb.textContent = '↻'; }
        }

        if (res && res.rateLimited) {
            _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
            setFotosLiveStatus('syncing', 'Sincronizando...');
            return;
        }

        if (res && res.ok && res.unchanged === true) {
            _inboxConsecutiveSyncFails = 0;
            _inboxRateLimitBackoffUntilMs = 0;
            _backendSupportsInboxRev = true;
            state.lastInboxUnchanged = true;
            const nextUnchRev = cleanStr(res.rev);
            if (nextUnchRev && nextUnchRev !== state.inboxRev) {
                state.inboxRev = nextUnchRev;
                scheduleSaveFastCache();
            }
            if (Array.isArray(res.recentUploads)) {
                const recentChanged = mergeSharedRecentUploadsFromServer(res.recentUploads);
                if (recentChanged) {
                    renderRecentUploadedStrip();
                    if (state.galleryMode === 'LOADED') renderInboxGallery();
                }
            }
            if (_liveSyncPendingCount <= 1) setFotosLiveStatus('live');
            drainPendingDeletedQueueAsync();
            if (manualRefresh) {
                showAssignFeedback('✅ Carpeta actualizada (' + state.inboxFiles.length + ').', true);
            }
            return;
        }

        if (res && res.ok && Array.isArray(res.files)) {
            _inboxConsecutiveSyncFails = 0;
            _inboxRateLimitBackoffUntilMs = 0;
            if (cleanStr(res.rev)) {
                state.inboxRev = cleanStr(res.rev);
                _backendSupportsInboxRev = true;
            }
            if (cleanStr(res.archivedFolderId)) {
                state.archivedFolderId = cleanStr(res.archivedFolderId);
            }
            if (_liveSyncPendingCount <= 1) setFotosLiveStatus('live');
            const loadedNamesChanged = mergeLoadedFileNamesFromServer(res.loadedFileNames);
            const recentChanged = Array.isArray(res.recentUploads)
                ? mergeSharedRecentUploadsFromServer(res.recentUploads)
                : false;
            const hasDriveInvArrays = Array.isArray(res.loadedDriveFiles) || Array.isArray(res.archivedFiles);
            const driveInvChanged = hasDriveInvArrays
                ? reconcileLiveDriveInventory(
                    res.files,
                    Array.isArray(res.loadedDriveFiles) ? res.loadedDriveFiles : state.loadedDriveFiles,
                    Array.isArray(res.archivedFiles) ? res.archivedFiles : state.archivedFiles,
                    Boolean(res.driveSyncComplete)
                )
                : false;
            reconcileDeletedQueueWithLiveState(res.files);
            state.rawInboxFromDrive = res.files;
            const nextInbox = filterAndMergeInboxFiles(res.files);
            const nextFp = computeInboxFingerprint(nextInbox) + '::' +
                Object.keys(state.loadedFileNamesById || {}).length + '::' +
                (state.loadedDriveFiles || []).length + '::' +
                (state.archivedFiles || []).length + '::' +
                cleanStr(state.inboxRev);
            const inboxChanged = !isSilent || !_lastInboxFingerprint || nextFp !== _lastInboxFingerprint || loadedNamesChanged || recentChanged || driveInvChanged;
            state.lastInboxUnchanged = !inboxChanged;
            _lastInboxFingerprint = nextFp;
            state.inboxFiles = nextInbox;
            if (inboxChanged) {
                scheduleSaveFastCache();
                if (state.selectedInboxFileId && (!state.selectedPhotoItem || !state.selectedPhotoItem.fromLoaded)) {
                    if (!state.inboxFiles.some((f) => f.id === state.selectedInboxFileId && !isDocumentInboxItem(f))) {
                        state.selectedInboxFileId = '';
                        state.selectedPhotoItem = null;
                    }
                }
                if (driveInvChanged) {
                    applySkuFiltersAndRender();
                }
                renderInboxGallery();
                renderSelectedProductStage({ onlyPhotoStage: !driveInvChanged });
                updateAssignButtonState();
            }
            drainPendingDeletedQueueAsync();
            if (manualRefresh) {
                showAssignFeedback('✅ Drive sincronizado en vivo (' + state.inboxFiles.length + ' en SUBIR PREN · ' + getLoadedPhotosList().length + ' cargadas · ' + getArchivedPhotosList().length + ' archivadas).', true);
            }
            return;
        }

        if (res && res.authRequired) {
            window.lockFotosPortal({ fromAuthError: true });
            if (!state.unlocked) setGateMessage('Ingresa tu contraseña.', 'warn');
            return;
        }

        const errMsg = cleanStr(res && res.error);
        if (/Acci[óo]n no reconocida/i.test(errMsg)) {
            state.inboxFiles = filterAndMergeInboxFiles(state.rawInboxFromDrive);
            if (!isSilent) renderInboxGallery();
            return;
        }

        _inboxConsecutiveSyncFails++;
        setFotosLiveStatus('offline', 'Reconectando');
        if (manualRefresh) {
            showAssignFeedback(
                '⚠️ ' + escapeHtml(errMsg || 'Google Drive tardó en responder al actualizar SUBIR PREN. Intenta de nuevo en unos segundos.'),
                false
            );
        }

        if (!isSilent && container && state.galleryMode === 'INBOX' && !state.inboxFiles.length) {
            const isOff = typeof navigator !== 'undefined' && navigator.onLine === false;
            container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">' +
                escapeHtml(isOff
                    ? '📡 Modo sin conexión · usa + Archivo o 📤 Subir para agregar fotos o documentos desde tu teléfono.'
                    : (errMsg || 'Reconectando automáticamente con Google Drive en vivo...')) +
                '</div>';
        }
    };

    function renderRecentUploadedStrip() {
        const strip = document.getElementById('recentUploadedPhotosStrip');
        const rail = document.getElementById('recentUploadedPhotosRail');
        const badge = document.getElementById('recentUploadsCountBadge');
        if (!strip || !rail) return;

        const recent = getRecentUploadedPhotosList();
        if (badge) badge.textContent = String(recent.length);
        if (!recent.length) {
            strip.classList.add('hidden');
            rail.innerHTML = '';
            return;
        }

        strip.classList.remove('hidden');
        const activePhoto = getActiveSelectedPhotoObject();
        const activeId = activePhoto ? activePhoto.id : '';
        const parts = new Array(recent.length);

        for (let i = 0; i < recent.length; i++) {
            const it = recent[i];
            const isSel = !!(activeId && activeId === it.id && activePhoto && activePhoto.fromLoaded);
            const thumb = it.localDataUrl || buildPhotoThumbUrl(it.id || it.viewUrl, 320);
            const fullSrc = it.localDataUrl || buildPhotoThumbUrl(it.id || it.viewUrl, 1200);
            const kindClass = it.targetKind === 'TELA'
                ? 'is-fabric'
                : (it.targetKind === 'MADERA'
                    ? 'is-wood'
                    : (it.targetKind === 'PORTADA' ? 'is-cover' : 'is-sku'));
            const kindTag = it.targetKind === 'TELA'
                ? '🧵 Tela'
                : (it.targetKind === 'MADERA'
                    ? '🪵 Madera'
                    : (it.targetKind === 'PORTADA' ? '🖼️ Portada' : (it.targetKey || 'SKU')));
            const displayTitle = it.fileName || it.targetLabel || it.targetKey || 'Foto';
            const timeTxt = formatShortTimeLabel(it.ts);
            const tooltip = [displayTitle, it.targetLabel, timeTxt].filter(Boolean).join(' · ');

            parts[i] =
                '<div class="recent-upload-card' + (isSel ? ' selected' : '') + '" data-recent-id="' + escapeHtml(it.id) + '" data-fotos-act="recent-select" data-fid="' + escapeHtml(it.id || '') + '" data-recent-key="' + escapeHtml(it.targetKey || '') + '" title="' + escapeHtml(tooltip) + '">' +
                    '<div class="recent-upload-thumb-wrap ' + kindClass + '">' +
                        '<button type="button" class="recent-upload-eye-btn" title="Ver en grande" aria-label="Ver foto" data-fotos-act="recent-preview" data-drive-id="' + escapeHtml(it.id || '') + '" data-lightbox-src="' + escapeHtml(fullSrc || '') + '">👁</button>' +
                        '<img width="120" height="78" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(it.id) + '" onerror="handlePhotoImgError(this)">' +
                        '<span class="recent-upload-kind-tag">' + escapeHtml(kindTag) + '</span>' +
                    '</div>' +
                    '<div class="recent-upload-meta">' +
                        '<div class="recent-upload-name">' + escapeHtml(displayTitle) + '</div>' +
                        '<div class="recent-upload-sub">' +
                            '<span>' + escapeHtml(timeTxt || 'Reciente') + '</span>' +
                            '<span class="is-reuse-pill" data-recent-lbl="1">' + (isSel ? '✓ Lista' : 'Reusar') + '</span>' +
                        '</div>' +
                    '</div>' +
                '</div>';
        }
        rail.innerHTML = parts.join('');
    }

    window.previewRecentUploadedPhoto = function (src, ev, optDriveId) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (src && typeof window.openPhotoLightbox === 'function') {
            window.openPhotoLightbox(src, optDriveId || '');
        }
    };

    window.selectRecentUploadedPhoto = function (fileIdRaw, targetKeyRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.takeLoadedPhotoForAssign(targetKeyRaw || '', fileIdRaw || '', ev);
    };

    window.loadMoreGalleryItems = function (stepSize) {
        const inc = Math.max(120, Number(stepSize) || 240);
        state.galleryRenderLimit = Math.max(240, Number(state.galleryRenderLimit) || 240) + inc;
        renderInboxGallery();
    };

    let _lastInboxGallerySig = '';
    function computeInboxGallerySignature(mode, q, renderLimit, activeKey, list, totalCount) {
        const parts = [mode, q, String(renderLimit), activeKey, String(totalCount), String(list.length)];
        for (let i = 0; i < list.length; i++) {
            const it = list[i];
            if (!it) continue;
            parts.push(
                (it.id || '') + '|' +
                (it.shortcutId || '') + '|' +
                (it.name || it.fileName || '') + '|' +
                (it.sku || '') + '|' +
                (it.viewUrl || '') + '|' +
                (it.url || '') + '|' +
                (it.shortFolder || '') + '|' +
                (it.subfolder || '') + '|' +
                (it._sizeText || '') + '|' +
                (it.unlinkedInDrive ? '1' : '0') + '|' +
                (it.isOfflinePending ? '1' : '0') + '|' +
                (it._suggestedSku || '') + '|' +
                (it.thumbDataUrl ? String(it.thumbDataUrl.length) : '') + '|' +
                (it.localDataUrl ? String(it.localDataUrl.length) : '')
            );
        }
        return parts.join('\n');
    }

    function renderInboxGallery() {
        renderRecentUploadedStrip();
        const container = document.getElementById('inboxGalleryContainer');
        const inboxBadge = document.getElementById('inboxHeaderBadge');
        const loadedBadge = document.getElementById('loadedHeaderBadge');
        const archivedBadge = document.getElementById('archivedHeaderBadge');
        const unloadedBadge = document.getElementById('unloadedHeaderBadge');
        if (!container) return;

        const loadedAll = getLoadedPhotosList();
        const loadedLinked = loadedAll.filter((it) => !it.unlinkedInDrive);
        const unloadedAll = loadedAll.filter((it) => !!it.unlinkedInDrive);
        const archivedAll = getArchivedPhotosList();
        const q = normalizeSearchText(state.inboxSearchQuery);

        const visibleInbox = q
            ? state.inboxFiles.filter((f) => (f._searchNorm || '').indexOf(q) !== -1)
            : state.inboxFiles;

        const visibleLoaded = q
            ? loadedLinked.filter((it) => (it._searchNorm || '').indexOf(q) !== -1)
            : loadedLinked;

        const visibleUnloaded = q
            ? unloadedAll.filter((it) => (it._searchNorm || '').indexOf(q) !== -1)
            : unloadedAll;

        const visibleArchived = q
            ? archivedAll.filter((it) => (it._searchNorm || '').indexOf(q) !== -1)
            : archivedAll;

        if (inboxBadge) inboxBadge.textContent = String(visibleInbox.length);
        if (loadedBadge) loadedBadge.textContent = String(visibleLoaded.length);
        if (archivedBadge) archivedBadge.textContent = String(visibleArchived.length);
        if (unloadedBadge) unloadedBadge.textContent = String(visibleUnloaded.length);

        const activePhoto = getActiveSelectedPhotoObject();
        const activeId = activePhoto ? activePhoto.id : '';
        const activeKey = activeId + ':' + (activePhoto && activePhoto.fromArchived ? 'A' : (activePhoto && activePhoto.fromLoaded ? 'L' : 'I')) + ':' + ((activePhoto && activePhoto.skuOrigin) || '');
        const renderLimit = Math.max(240, Number(state.galleryRenderLimit) || 240);

        if (state.galleryMode === 'ARCHIVED') {
            if (!visibleArchived.length) {
                const emptySig = 'ARCHIVED|EMPTY|' + (archivedAll.length ? '1' : '0');
                if (_lastInboxGallerySig === emptySig && container.innerHTML) return;
                _lastInboxGallerySig = emptySig;
                container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">' +
                    (archivedAll.length ? '—' : 'FOTOS ARCHIVADAS vacía') + '</div>';
                return;
            }
            const sliceArch = visibleArchived.slice(0, renderLimit);
            const nextSig = computeInboxGallerySignature('ARCHIVED', q, renderLimit, activeKey, sliceArch, visibleArchived.length);
            if (_lastInboxGallerySig === nextSig && container.innerHTML) return;
            _lastInboxGallerySig = nextSig;
            const parts = new Array(sliceArch.length);
            for (let i = 0; i < sliceArch.length; i++) {
                const af = sliceArch[i];
                const isSel = activeId === af.id && activePhoto && activePhoto.fromArchived;
                const thumb = buildPhotoThumbUrl(af.id || af.viewUrl, 240);
                const cardKey = 'A::' + af.id;
                parts[i] =
                    '<div class="inbox-photo-card' + (isSel ? ' selected' : '') + '" data-card-key="' + escapeHtml(cardKey) + '" data-fotos-act="take-archived" data-fid="' + escapeHtml(af.id || '') + '">' +
                        '<div class="inbox-thumb-box">' +
                            '<button type="button" class="card-del-btn" title="Eliminar de Drive" data-fotos-act="photo-op" data-op="delete" data-source="ARCHIVED" data-fid="' + escapeHtml(af.id || '') + '">🗑</button>' +
                            '<img width="160" height="120" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" decoding="async" style="width:auto;height:auto;" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(af.id) + '" onerror="handlePhotoImgError(this)">' +
                        '</div>' +
                        '<div class="inbox-card-meta">' +
                            '<div class="inbox-file-name" title="' + escapeHtml(af.name) + '">' + escapeHtml(af.name) + '</div>' +
                            '<div class="inbox-file-sub">' +
                                '<span>Archivada</span>' +
                                '<span data-take-lbl="1" style="font-weight:800;color:' + (isSel ? '#CCA66B' : '#D0D9E4') + ';">' + (isSel ? '✓' : 'Tomar') + '</span>' +
                            '</div>' +
                            '<div class="card-quick-ops">' +
                                '<button type="button" class="card-op-btn" title="Regresar a SUBIR PREN conservando nombre original" data-fotos-act="photo-op" data-op="return_to_inbox" data-source="ARCHIVED" data-fid="' + escapeHtml(af.id || '') + '">↩ Origen</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>';
            }
            if (visibleArchived.length > sliceArch.length) {
                parts.push(
                    '<button type="button" class="gallery-load-more-btn" data-fotos-act="load-more-gallery">Mostrar más (' +
                        (visibleArchived.length - sliceArch.length) + ' restantes de ' + visibleArchived.length +
                    ')</button>'
                );
            }
            container.innerHTML = parts.join('');
            return;
        }

        if (state.galleryMode === 'LOADED' || state.galleryMode === 'UNLOADED') {
            const targetList = state.galleryMode === 'UNLOADED' ? visibleUnloaded : visibleLoaded;
            if (!targetList.length) {
                const emptySig = state.galleryMode + '|EMPTY';
                if (_lastInboxGallerySig === emptySig && container.innerHTML) return;
                _lastInboxGallerySig = emptySig;
                container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">' +
                    (state.galleryMode === 'UNLOADED' ? 'Todas las fotos de Drive están cargadas en la app' : '—') + '</div>';
                return;
            }
            const sliceLoaded = targetList.slice(0, renderLimit);
            const nextSig = computeInboxGallerySignature(state.galleryMode, q, renderLimit, activeKey, sliceLoaded, targetList.length);
            if (_lastInboxGallerySig === nextSig && container.innerHTML) return;
            _lastInboxGallerySig = nextSig;
            const parts = new Array(sliceLoaded.length);
            for (let i = 0; i < sliceLoaded.length; i++) {
                const item = sliceLoaded[i];
                const isSel = activeId === item.id && activePhoto && activePhoto.fromLoaded && !activePhoto.fromArchived && (activePhoto.skuOrigin === (item.sku || ''));
                const thumb = item.localDataUrl || buildPhotoThumbUrl(item.id || item.viewUrl, 240);
                const cardKey = 'L::' + (item.sku || '') + '::' + item.id;
                const primaryTitle = item.fileName || item.name || item.sku;
                const isVisualItem = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(item.sku || '');
                const hasTargetLink = Boolean(item.sku && !item.unlinkedInDrive);
                const displaySkuTag = isVisualItem ? (item.name || item.sku.replace(/^V(?:COV|FAB|WOD|MAT|TMD):/i, '')) : (item.sku || 'Libre en Drive');
                const subText = [displaySkuTag, item.shortFolder].filter(Boolean).join(' · ');
                const titleTooltip = item.fileName
                    ? (item.fileName + (displaySkuTag ? (' · ' + displaySkuTag) : '') + (item.name && item.name !== item.fileName && item.name !== displaySkuTag ? (' · ' + item.name) : ''))
                    : (displaySkuTag ? (displaySkuTag + (item.name && item.name !== displaySkuTag ? (' · ' + item.name) : '')) : item.name);
                const canDriveOps = !isLocalTempPhotoId(item.id);

                parts[i] =
                    '<div class="inbox-photo-card' + (isSel ? ' selected' : '') + '" data-card-key="' + escapeHtml(cardKey) + '" data-fotos-act="take-loaded" data-sku="' + escapeHtml(item.sku || '') + '" data-fid="' + escapeHtml(item.id || '') + '">' +
                        '<div class="inbox-thumb-box">' +
                            (!isVisualItem
                                ? ('<button type="button" class="card-del-btn" title="Eliminar" data-fotos-act="del-loaded-sku" data-sku="' + escapeHtml(item.sku || '') + '" data-fid="' + escapeHtml(item.id || '') + '">🗑</button>')
                                : '') +
                            '<img width="160" height="120" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" decoding="async" style="width:auto;height:auto;" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(item.id) + '" onerror="handlePhotoImgError(this)">' +
                        '</div>' +
                        '<div class="inbox-card-meta">' +
                            '<div class="inbox-file-name" title="' + escapeHtml(titleTooltip) + '">' + escapeHtml(primaryTitle) + '</div>' +
                            '<div class="inbox-file-sub">' +
                                '<span>' + escapeHtml(subText) + '</span>' +
                                '<span data-take-lbl="1" style="font-weight:800;color:' + (isSel ? '#CCA66B' : '#D0D9E4') + ';">' + (isSel ? '✓' : 'Tomar') + '</span>' +
                            '</div>' +
                            (canDriveOps
                                ? ('<div class="card-quick-ops">' +
                                    '<button type="button" class="card-op-btn" title="Regresar al archivo origen (SUBIR PREN) conservando su nombre" data-fotos-act="photo-op" data-op="return_to_inbox" data-source="LOADED" data-sku="' + escapeHtml(item.sku || '') + '" data-fid="' + escapeHtml(item.id || '') + '">↩ Origen</button>' +
                                    (hasTargetLink
                                        ? ('<button type="button" class="card-op-btn" title="Quitar sin borrar de Drive" data-fotos-act="photo-op" data-op="unlink_sku" data-source="LOADED" data-sku="' + escapeHtml(item.sku || '') + '" data-fid="' + escapeHtml(item.id || '') + '">🔗✕ Quitar</button>')
                                        : '') +
                                    '<button type="button" class="card-op-btn" title="Mover a FOTOS ARCHIVADAS" data-fotos-act="photo-op" data-op="archive" data-source="LOADED" data-sku="' + escapeHtml(item.sku || '') + '" data-fid="' + escapeHtml(item.id || '') + '">📦 Archivar</button>' +
                                '</div>')
                                : '') +
                        '</div>' +
                    '</div>';
            }
            if (targetList.length > sliceLoaded.length) {
                parts.push(
                    '<button type="button" class="gallery-load-more-btn" data-fotos-act="load-more-gallery">Mostrar más (' +
                        (targetList.length - sliceLoaded.length) + ' restantes de ' + targetList.length +
                    ')</button>'
                );
            }
            container.innerHTML = parts.join('');
            return;
        }

        if (!state.inboxFiles.length) {
            const emptySig = 'INBOX|EMPTY_ALL';
            if (_lastInboxGallerySig === emptySig && container.innerHTML) return;
            _lastInboxGallerySig = emptySig;
            container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">SUBIR PREN vacía</div>';
            return;
        }

        if (!visibleInbox.length) {
            const emptySig = 'INBOX|EMPTY_FILTER|' + q;
            if (_lastInboxGallerySig === emptySig && container.innerHTML) return;
            _lastInboxGallerySig = emptySig;
            container.innerHTML = '<div class="photo-empty-placeholder" style="grid-column:1/-1;">—</div>';
            return;
        }

        const sliceInbox = visibleInbox.slice(0, renderLimit);
        const nextSig = computeInboxGallerySignature('INBOX', q, renderLimit, activeKey, sliceInbox, visibleInbox.length);
        if (_lastInboxGallerySig === nextSig && container.innerHTML) return;
        _lastInboxGallerySig = nextSig;
        const parts = new Array(sliceInbox.length);
        for (let i = 0; i < sliceInbox.length; i++) {
            const f = sliceInbox[i];
            const sz = f._sizeText || '';
            const cardKey = 'I::' + f.id;
            const canDriveOps = !isLocalTempPhotoId(f.id);

            if (isDocumentInboxItem(f)) {
                const docInfo = getDocumentBadgeInfo(f);
                const openHref = cleanStr(f.viewUrl || f.url || (!isLocalTempPhotoId(f.id) ? ('https://drive.google.com/file/d/' + f.id + '/view?usp=sharing') : ''));
                const hasOpenHref = /^https?:\/\//i.test(openHref);
                const subMeta = [sz, f.subfolder].filter(Boolean).join(' · ') || docInfo.label;

                parts[i] =
                    '<div class="inbox-photo-card inbox-doc-card" data-card-key="' + escapeHtml(cardKey) + '" data-fotos-act="open-inbox-doc" data-fid="' + escapeHtml(f.id || '') + '" data-doc-url="' + escapeHtml(openHref) + '">' +
                        '<div class="inbox-thumb-box inbox-doc-preview">' +
                            '<button type="button" class="card-del-btn" title="Borrar documento" data-fotos-act="del-inbox" data-fid="' + escapeHtml(f.id || '') + '">🗑</button>' +
                            '<div class="inbox-doc-badge ' + escapeHtml(docInfo.cls) + '">' +
                                '<span class="inbox-doc-icon" aria-hidden="true">' + docInfo.icon + '</span>' +
                                '<span class="inbox-doc-ext">' + escapeHtml(docInfo.label) + '</span>' +
                            '</div>' +
                        '</div>' +
                        '<div class="inbox-card-meta">' +
                            '<div class="inbox-file-name" title="' + escapeHtml(f.name) + '">' + escapeHtml(f.name) + '</div>' +
                            '<div class="inbox-file-sub inbox-doc-actions">' +
                                '<span>' + escapeHtml(subMeta) + '</span>' +
                                (hasOpenHref
                                    ? ('<a class="inbox-doc-open-btn" href="' + escapeHtml(openHref) + '" target="_blank" rel="noopener">Abrir</a>')
                                    : ('<span class="inbox-doc-pending">' + (f.isOfflinePending ? 'Cola' : 'Subiendo...') + '</span>')) +
                            '</div>' +
                            (canDriveOps
                                ? ('<div class="card-quick-ops">' +
                                    '<button type="button" class="card-op-btn" title="Archivar en FOTOS ARCHIVADAS" data-fotos-act="photo-op" data-op="archive" data-source="INBOX" data-fid="' + escapeHtml(f.id || '') + '" data-shortcut="' + escapeHtml(f.shortcutId || '') + '">📦 Archivar</button>' +
                                '</div>')
                                : '') +
                        '</div>' +
                    '</div>';
                continue;
            }

            const isSel = f.id === activeId && (!activePhoto || !activePhoto.fromLoaded);
            const thumb = f.localDataUrl || f.thumbDataUrl || buildPhotoThumbUrl(f.id, 240);
            const suggestedSku = f._suggestedSku || '';

            parts[i] =
                '<div class="inbox-photo-card' + (isSel ? ' selected' : '') + '" data-card-key="' + escapeHtml(cardKey) + '" data-fotos-act="select-inbox" data-fid="' + escapeHtml(f.id || '') + '">' +
                    '<div class="inbox-thumb-box">' +
                        '<button type="button" class="card-del-btn" title="Eliminar" data-fotos-act="del-inbox" data-fid="' + escapeHtml(f.id || '') + '">🗑</button>' +
                        '<img width="160" height="120" src="' + escapeHtml(thumb) + '" alt="" loading="lazy" decoding="async" style="width:auto;height:auto;" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(f.id) + '" onerror="handlePhotoImgError(this)">' +
                    '</div>' +
                    '<div class="inbox-card-meta">' +
                        '<div class="inbox-file-name" title="' + escapeHtml(f.name) + '">' + escapeHtml(f.name) + '</div>' +
                        '<div class="inbox-file-sub">' +
                            '<span>' + escapeHtml(sz) + '</span>' +
                            '<span data-take-lbl="1" style="font-weight:800;color:' + (isSel ? '#CCA66B' : '#D0D9E4') + ';">' + (isSel ? '✓' : 'Tomar') + '</span>' +
                        '</div>' +
                        (suggestedSku
                            ? ('<button type="button" class="suggest-sku-btn" data-fotos-act="suggest-sku" data-fid="' + escapeHtml(f.id || '') + '" data-suggested-sku="' + escapeHtml(suggestedSku) + '">SKU ' + escapeHtml(suggestedSku) + '</button>')
                            : '') +
                        (canDriveOps
                            ? ('<div class="card-quick-ops">' +
                                '<button type="button" class="card-op-btn" title="Archivar en FOTOS ARCHIVADAS" data-fotos-act="photo-op" data-op="archive" data-source="INBOX" data-fid="' + escapeHtml(f.id || '') + '" data-shortcut="' + escapeHtml(f.shortcutId || '') + '">📦 Archivar</button>' +
                            '</div>')
                            : '') +
                    '</div>' +
                '</div>';
        }
        if (visibleInbox.length > sliceInbox.length) {
            parts.push(
                '<button type="button" class="gallery-load-more-btn" data-fotos-act="load-more-gallery">Mostrar más (' +
                    (visibleInbox.length - sliceInbox.length) + ' restantes de ' + visibleInbox.length +
                ')</button>'
            );
        }
        container.innerHTML = parts.join('');
    }

    function updateGallerySelectionInDom() {
        const activePhoto = getActiveSelectedPhotoObject();
        const container = document.getElementById('inboxGalleryContainer');
        if (container) {
            const targetKey = activePhoto
                ? (activePhoto.fromArchived
                    ? ('A::' + activePhoto.id)
                    : (activePhoto.fromLoaded ? ('L::' + (activePhoto.skuOrigin || '') + '::' + activePhoto.id) : ('I::' + activePhoto.id)))
                : '';

            const cards = container.querySelectorAll('.inbox-photo-card');
            for (let i = 0; i < cards.length; i++) {
                const card = cards[i];
                const isSel = targetKey && card.getAttribute('data-card-key') === targetKey;
                card.classList.toggle('selected', !!isSel);
                const lbl = card.querySelector('[data-take-lbl]');
                if (lbl) {
                    lbl.textContent = isSel ? '✓' : 'Tomar';
                    lbl.style.color = isSel ? '#CCA66B' : '#D0D9E4';
                }
            }
        }

        const rail = document.getElementById('recentUploadedPhotosRail');
        if (rail) {
            const activeRecentId = (activePhoto && activePhoto.fromLoaded && !activePhoto.fromArchived) ? activePhoto.id : '';
            const rCards = rail.querySelectorAll('.recent-upload-card');
            for (let i = 0; i < rCards.length; i++) {
                const card = rCards[i];
                const isSel = !!(activeRecentId && card.getAttribute('data-recent-id') === activeRecentId);
                card.classList.toggle('selected', isSel);
                const rLbl = card.querySelector('[data-recent-lbl]');
                if (rLbl) rLbl.textContent = isSel ? '✓ Lista' : 'Reusar';
            }
        }
    }

    window.openInboxDocumentById = function (fileIdRaw, fallbackUrlRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const fid = cleanStr(fileIdRaw);
        const fObj = fid ? (state.inboxFiles.find((f) => f && f.id === fid) || state.rawInboxFromDrive.find((f) => f && f.id === fid) || null) : null;
        const rawUrl = cleanStr(
            (fObj && (fObj.viewUrl || fObj.url)) ||
            fallbackUrlRaw ||
            (fid && !isLocalTempPhotoId(fid) ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : '')
        );
        if (/^https?:\/\//i.test(rawUrl)) {
            try {
                window.open(rawUrl, '_blank', 'noopener');
            } catch (eOpen) {}
            return;
        }
        showAssignFeedback('⏳ Documento pendiente de sincronizar con SUBIR PREN...', true);
    };

    window.selectInboxPhoto = function (fileId) {
        const id = cleanStr(fileId);
        if (!id) return;
        const candidateObj = state.inboxFiles.find((f) => f && f.id === id);
        if (candidateObj && isDocumentInboxItem(candidateObj)) {
            window.openInboxDocumentById(candidateObj.id, candidateObj.viewUrl || candidateObj.url);
            return;
        }
        const alreadySame = state.selectedInboxFileId === id && (!state.selectedPhotoItem || !state.selectedPhotoItem.fromLoaded);
        if (alreadySame) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
        } else {
            const fObj = candidateObj;
            state.selectedInboxFileId = id;
            state.selectedPhotoItem = fObj ? {
                id: fObj.id,
                name: fObj.name,
                shortcutId: cleanStr(fObj.shortcutId),
                viewUrl: fObj.viewUrl || ('https://drive.google.com/file/d/' + fObj.id + '/view?usp=sharing'),
                thumbDataUrl: fObj.thumbDataUrl || '',
                localDataUrl: fObj.localDataUrl || '',
                fromLoaded: false,
                skuOrigin: cleanStr(fObj.skuOrigin)
            } : null;

            // Seguridad: NUNCA cambiar silenciosamente el SKU si el usuario ya eligió uno
            if (fObj && visualState.workMode === 'SKU' && !state.selectedSku) {
                const sug = fObj._suggestedSku || findSuggestedSkuForFileName(fObj.name) || cleanStr(fObj.skuOrigin);
                const explicitInName = sug ? extractExplicitSkuFromFileName(fObj.name) : '';
                if (sug && explicitInName === sug && state.productBySku.has(sug)) {
                    window.selectSkuProduct(sug, { skipBackSync: true });
                }
            }
        }
        hideAssignFeedback();
        updateGallerySelectionInDom();
        renderSelectedProductStage({ onlyPhotoStage: true });
        if (typeof syncVisualStageSelectedGalleryPreview === 'function') {
            syncVisualStageSelectedGalleryPreview();
        }
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        if (!alreadySame) {
            syncFotosBackNav('selected_photo');
        }
    };

    window.takeLoadedPhotoForAssign = function (skuRaw, fileIdRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const sku = cleanStr(skuRaw).toUpperCase();
        let fid = cleanStr(fileIdRaw);
        const prod = sku ? state.productBySku.get(sku) : null;
        const saved = sku ? state.sessionSavedBySku.get(sku) : null;
        const ovMap = getVisualOverridesMapSafe();
        const visOv = sku && ovMap[sku] ? ovMap[sku] : null;
        const recentMatch = getRecentUploadedPhotosList().find((r) => (fid && r.id === fid) || (sku && r.targetKey === sku)) || null;
        const rawCandidateUrl = (prod && prod.photoUrl) ||
            (saved && saved.newUrl) ||
            (recentMatch && recentMatch.viewUrl) ||
            (visOv && !/^blob:/i.test(cleanStr(visOv.note)) && cleanStr(visOv.note).indexOf('data:image/') !== 0 ? cleanStr(visOv.note) : '') ||
            (fid && !isLocalTempPhotoId(fid) ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : '');
        const url = /^blob:/i.test(cleanStr(rawCandidateUrl)) ? '' : rawCandidateUrl;
        if (!fid && url) fid = extractDriveFileId(url);
        if (!fid) return;

        const alreadySame = state.selectedPhotoItem &&
            state.selectedPhotoItem.id === fid &&
            state.selectedPhotoItem.fromLoaded &&
            (state.selectedPhotoItem.skuOrigin === sku || !sku);

        if (alreadySame) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
        } else {
            const origFileName = cleanStr(
                (saved && saved.fileName) ||
                (recentMatch && recentMatch.fileName) ||
                (state.loadedFileNamesById && state.loadedFileNamesById[fid]) ||
                ''
            );
            const displayLabel = origFileName || (prod
                ? (prod.sku + ' · ' + (prod.displayName || prod.colBName || prod.sku))
                : ((recentMatch && recentMatch.targetLabel) || (visOv && visOv.name) || sku || fid));
            const localDataUrl = (saved && saved.localDataUrl) ||
                (recentMatch && recentMatch.localDataUrl) ||
                (visOv && cleanStr(visOv.note).indexOf('data:image/') === 0 ? cleanStr(visOv.note) : '') ||
                '';
            state.selectedInboxFileId = fid;
            state.selectedPhotoItem = {
                id: fid,
                name: displayLabel,
                viewUrl: url || (!isLocalTempPhotoId(fid) ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : ''),
                thumbDataUrl: '',
                localDataUrl: localDataUrl,
                fromLoaded: true,
                skuOrigin: sku || (recentMatch && recentMatch.targetKey) || ''
            };
            // Seguridad: NUNCA cambiar silenciosamente el SKU si el usuario ya eligió uno
            if (typeof visualState !== 'undefined' && visualState.workMode === 'SKU' && !state.selectedSku && typeof extractExplicitSkuFromFileName === 'function') {
                const explicitSku = extractExplicitSkuFromFileName(origFileName || displayLabel);
                if (explicitSku && state.productBySku.has(explicitSku)) {
                    window.selectSkuProduct(explicitSku, { skipBackSync: true, skipAutoPhotoMatch: true });
                }
            }
        }

        hideAssignFeedback();
        updateGallerySelectionInDom();
        renderSelectedProductStage({ onlyPhotoStage: true });
        if (typeof syncVisualStageSelectedGalleryPreview === 'function') {
            syncVisualStageSelectedGalleryPreview();
        }
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        if (!alreadySame) {
            syncFotosBackNav('selected_photo');
        }
    };


    window.takePhotoFromSkuRow = function (skuRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const sku = cleanStr(skuRaw).toUpperCase();
        const prod = state.productBySku.get(sku);
        if (!prod || !prod.photoUrl) return;
        const fid = prod.photoFileId || extractDriveFileId(prod.photoUrl);
        if (!fid) return;
        window.takeLoadedPhotoForAssign(sku, fid);
    };

    window.deleteInboxPhotoById = async function (fileIdRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const fid = cleanStr(fileIdRaw);
        if (!fid) return;

        const targetItem = state.inboxFiles.find((f) => f && f.id === fid) ||
            state.rawInboxFromDrive.find((f) => f && f.id === fid) || null;
        const shortcutId = cleanStr(targetItem && targetItem.shortcutId);
        const isDoc = isDocumentInboxItem(targetItem);

        markDeletedInQueue(fid, '', shortcutId);
        state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== fid);
        state.inboxFiles = state.inboxFiles.filter((f) => f.id !== fid);
        state.fotosNuevasSheetItems = state.fotosNuevasSheetItems.filter((f) => f.id !== fid);
        scheduleSaveFastCache();

        if (state.selectedInboxFileId === fid || (state.selectedPhotoItem && state.selectedPhotoItem.id === fid)) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
        }

        renderInboxGallery();
        renderSelectedProductStage();
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        notifyFotosInboxChanged('delete_inbox');
        showAssignFeedback(isDoc ? '🗑 Documento borrado de SUBIR PREN.' : '🗑 Foto borrada de SUBIR PREN.', true);

        if (isLocalTempPhotoId(fid)) {
            removeOutboxEntriesForLocalFileId(fid);
            deleteOfflinePhotoBlobIdb(fid);
            unmarkSkuDeletedInQueue('', fid);
            return;
        }

        const res = await callWebAppPost('fotos_delete', Object.assign({
            driveFileId: fid,
            shortcutId: shortcutId,
            source: 'INBOX',
            skipListReturn: true
        }, buildOwnerAuthPayload()), 22000);

        if (res && res.ok) {
            if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
            if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
            unmarkSkuDeletedInQueue('', fid);
        }
    };

    window.deleteLoadedPhotoBySku = async function (skuRaw, fileIdRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const sku = cleanStr(skuRaw).toUpperCase();
        const isVisualKey = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(sku);
        const prod = (!isVisualKey && sku) ? state.productBySku.get(sku) : null;
        const saved = (!isVisualKey && sku) ? state.sessionSavedBySku.get(sku) : null;
        const visOvCur = (isVisualKey && typeof visualState !== 'undefined' && visualState && visualState.overridesMap)
            ? visualState.overridesMap[sku]
            : null;
        const fid = cleanStr(fileIdRaw) ||
            (prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '') ||
            (saved ? (saved.fileId || extractDriveFileId(saved.newUrl)) : '') ||
            (visOvCur ? extractDriveFileId(visOvCur.note || '') : '');
        const wasLocalOnly = isLocalTempPhotoId(fid) && !(prod && prod.inSheet1 && extractDriveFileId(saved && saved.previousUrl));

        if (!sku && !fid) return;

        markDeletedInQueue(fid, sku);

        if (isLocalTempPhotoId(fid)) {
            removeOutboxEntriesForLocalFileId(fid);
            deleteOfflinePhotoBlobIdb(fid);
        }
        if (sku) {
            const cleanedQ = readFotosOfflineOutbox().filter((it) => {
                if (!it) return false;
                if ((it.type === 'direct_upload_assign' || it.type === 'assign_photo') && cleanStr(it.sku).toUpperCase() === sku) {
                    if (it.localFileId) deleteOfflinePhotoBlobIdb(it.localFileId);
                    return false;
                }
                return true;
            });
            writeFotosOfflineOutbox(cleanedQ);
        }

        if (isVisualKey && typeof visualState !== 'undefined' && visualState && visualState.overridesMap) {
            const prevOv = visualState.overridesMap[sku] || {};
            const catTag = sku.indexOf('VFAB:') === 0
                ? 'FABRIC_SWATCH'
                : (sku.indexOf('VWOD:') === 0 ? 'WOOD_SWATCH' : 'VISUAL_COVER');
            const nextOv = Object.assign({}, prevOv, {
                sku: sku,
                status: prevOv.status === 'ELIMINADO' ? 'ELIMINADO' : 'VISIBLE',
                name: cleanStr(prevOv.name || sku.slice(5)),
                category: cleanStr(prevOv.category || catTag),
                note: ''
            });
            visualState.overridesMap[sku] = nextOv;
            if (typeof saveVisualOverridesToLocalStorage === 'function') saveVisualOverridesToLocalStorage();
            if (typeof broadcastVisualOverrideUpdateToCotizador === 'function') {
                broadcastVisualOverrideUpdateToCotizador(sku, nextOv, false);
            }
            if (visualState.workMode !== 'SKU') {
                if (typeof renderVisualTargetsList === 'function') renderVisualTargetsList();
                if (typeof renderVisualTargetStage === 'function') renderVisualTargetStage();
            }
        } else if (prod) {
            prod.photoUrl = '';
            prod.photoFileId = '';
        }
        if (sku && !isVisualKey) {
            state.sessionSavedBySku.delete(sku);
            state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it.sku !== sku);
            saveSavedOverridesNow();
        }
        if (fid) {
            state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== fid);
            state.inboxFiles = state.inboxFiles.filter((f) => f.id !== fid);
            state.loadedDriveFiles = (state.loadedDriveFiles || []).filter((f) => f.id !== fid);
            state.archivedFiles = (state.archivedFiles || []).filter((f) => f.id !== fid);
            state.fotosNuevasSheetItems = state.fotosNuevasSheetItems.filter((f) => f.id !== fid);
        }
        if (
            (fid && state.selectedInboxFileId === fid) ||
            (state.selectedPhotoItem && ((fid && state.selectedPhotoItem.id === fid) || (sku && state.selectedPhotoItem.skuOrigin === sku)))
        ) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
        }

        invalidateLoadedPhotosCache();
        scheduleSaveFastCache();
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();
        applySkuFiltersAndRender();
        renderInboxGallery();
        renderSelectedProductStage();
        renderSessionHistoryLog();
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        if (sku && !isVisualKey) {
            notifySplitPeerOfPhotoUpdate(sku, '', '', '');
        }
        notifyFotosInboxChanged('delete_loaded');
        const label = isVisualKey ? cleanStr((visOvCur && visOvCur.name) || sku.slice(5)) : sku;
        showGalleryActionFeedback('🗑 Foto borrada' + (label ? (' de ' + escapeHtml(label)) : '') + '.', true);

        if (wasLocalOnly) {
            unmarkSkuDeletedInQueue(sku, fid);
            return;
        }

        const res = await callWebAppPost('fotos_delete', Object.assign({
            sku: sku,
            driveFileId: isLocalTempPhotoId(fid) ? '' : fid,
            source: 'LOADED',
            skipListReturn: true
        }, buildOwnerAuthPayload()), 22000);

        if (res && res.ok) {
            if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
            if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
            unmarkSkuDeletedInQueue(sku, fid);
        } else if (res && !res.ok) {
            showGalleryActionFeedback('❌ ' + escapeHtml(cleanStr(res.error) || 'No se pudo eliminar la foto en Drive.'), false);
        }
    };

    window.selectArchivedPhotoForAssign = function (fileIdRaw, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const fid = cleanStr(fileIdRaw);
        if (!fid) return;
        const archItem = getArchivedPhotosList().find((a) => a.id === fid) || null;
        const alreadySame = Boolean(state.selectedPhotoItem && state.selectedPhotoItem.id === fid && state.selectedPhotoItem.fromArchived);
        if (alreadySame) {
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
        } else {
            const label = cleanStr((archItem && archItem.name) || (state.loadedFileNamesById && state.loadedFileNamesById[fid]) || fid);
            state.selectedInboxFileId = fid;
            state.selectedPhotoItem = {
                id: fid,
                name: label,
                viewUrl: (archItem && archItem.viewUrl) || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing'),
                thumbDataUrl: '',
                localDataUrl: '',
                fromLoaded: true,
                fromArchived: true,
                skuOrigin: ''
            };
            // Seguridad: NUNCA cambiar silenciosamente el SKU si el usuario ya eligió uno
            if (typeof visualState !== 'undefined' && visualState.workMode === 'SKU' && !state.selectedSku && typeof extractExplicitSkuFromFileName === 'function') {
                const explicitSku = extractExplicitSkuFromFileName(label);
                if (explicitSku && state.productBySku.has(explicitSku)) {
                    window.selectSkuProduct(explicitSku, { skipBackSync: true, skipAutoPhotoMatch: true });
                }
            }
        }
        hideAssignFeedback();
        updateGallerySelectionInDom();
        renderSelectedProductStage({ onlyPhotoStage: true });
        if (typeof syncVisualStageSelectedGalleryPreview === 'function') {
            syncVisualStageSelectedGalleryPreview();
        }
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        if (!alreadySame) {
            syncFotosBackNav('selected_photo');
        }
    };

    function showGalleryActionFeedback(msgHtml, isOk) {
        const gBox = document.getElementById('galleryActionFeedbackBox');
        if (gBox) {
            if (!msgHtml) {
                gBox.innerHTML = '';
                gBox.className = 'assign-feedback-banner gallery-action-feedback hidden';
            } else {
                gBox.innerHTML = msgHtml;
                gBox.className = 'assign-feedback-banner gallery-action-feedback ' + (isOk ? 'is-ok' : 'is-err');
            }
        }
        if (typeof showAssignFeedback === 'function') {
            showAssignFeedback(msgHtml, isOk);
        }
        if (typeof visualState !== 'undefined' && visualState && visualState.workMode !== 'SKU' && typeof showVisualStageFeedback === 'function') {
            const plain = String(msgHtml || '').replace(/<[^>]+>/g, '');
            showVisualStageFeedback(plain, isOk);
        }
    }

    window.runFotosLifecycleAction = async function (opts, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const o = opts || {};
        const op = cleanStr(o.op).toLowerCase();
        const sku = cleanStr(o.sku).toUpperCase();
        const isVisualKey = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(sku);
        const prod = (!isVisualKey && sku) ? state.productBySku.get(sku) : null;
        const saved = (!isVisualKey && sku) ? state.sessionSavedBySku.get(sku) : null;
        const visOvCur = (isVisualKey && typeof visualState !== 'undefined' && visualState && visualState.overridesMap)
            ? visualState.overridesMap[sku]
            : null;
        const fid = cleanStr(o.fileId) ||
            (prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '') ||
            (saved ? (saved.fileId || extractDriveFileId(saved.newUrl)) : '') ||
            (visOvCur ? extractDriveFileId(visOvCur.note || '') : '');
        const source = cleanStr(o.source || (sku ? 'LOADED' : 'INBOX')).toUpperCase();
        const shortcutId = cleanStr(o.shortcutId);

        if (!op) return;

        if (op === 'delete') {
            if (source === 'INBOX') {
                return window.deleteInboxPhotoById(fid, ev);
            }
            if (source === 'ARCHIVED') {
                markDeletedInQueue(fid, '');
                state.archivedFiles = (state.archivedFiles || []).filter((f) => f && f.id !== fid);
                if (state.selectedInboxFileId === fid || (state.selectedPhotoItem && state.selectedPhotoItem.id === fid)) {
                    state.selectedInboxFileId = '';
                    state.selectedPhotoItem = null;
                }
                renderInboxGallery();
                renderSelectedProductStage();
                updateAssignButtonState();
                showGalleryActionFeedback('🗑 Foto eliminada de FOTOS ARCHIVADAS.', true);
                const delArchRes = await callWebAppPost('fotos_photo_action', Object.assign({
                    op: 'delete',
                    driveFileId: fid,
                    source: 'ARCHIVED',
                    skipListReturn: true
                }, buildOwnerAuthPayload()), 25000);
                if (delArchRes && delArchRes.ok) {
                    if (cleanStr(delArchRes.rev)) state.inboxRev = cleanStr(delArchRes.rev);
                    unmarkSkuDeletedInQueue('', fid);
                } else if (delArchRes && !delArchRes.ok) {
                    showGalleryActionFeedback('❌ ' + escapeHtml(cleanStr(delArchRes.error) || 'No se pudo eliminar de FOTOS ARCHIVADAS.'), false);
                }
                return;
            }
            return window.deleteLoadedPhotoBySku(sku, fid, ev);
        }

        if (!fid && !sku) return;
        if (fid && isLocalTempPhotoId(fid)) {
            showGalleryActionFeedback('⏳ Espera un segundo a que termine de sincronizarse la foto con Google Drive.', false);
            return;
        }

        const clearLocalSkuLinkOnly = () => {
            if (!sku) return;
            if (isVisualKey) {
                if (typeof visualState !== 'undefined' && visualState && visualState.overridesMap) {
                    const prevOv = visualState.overridesMap[sku] || {};
                    const catTag = sku.indexOf('VFAB:') === 0
                        ? 'FABRIC_SWATCH'
                        : (sku.indexOf('VWOD:') === 0 ? 'WOOD_SWATCH' : 'VISUAL_COVER');
                    const nextOv = Object.assign({}, prevOv, {
                        sku: sku,
                        status: prevOv.status === 'ELIMINADO' ? 'ELIMINADO' : 'VISIBLE',
                        name: cleanStr(prevOv.name || sku.slice(5)),
                        category: cleanStr(prevOv.category || catTag),
                        note: ''
                    });
                    visualState.overridesMap[sku] = nextOv;
                    if (typeof saveVisualOverridesToLocalStorage === 'function') saveVisualOverridesToLocalStorage();
                    if (typeof broadcastVisualOverrideUpdateToCotizador === 'function') {
                        broadcastVisualOverrideUpdateToCotizador(sku, nextOv, false);
                    }
                    if (visualState.workMode !== 'SKU') {
                        if (typeof renderVisualTargetsList === 'function') renderVisualTargetsList();
                        if (typeof renderVisualTargetStage === 'function') renderVisualTargetStage();
                    }
                }
                return;
            }
            if (prod) {
                prod.photoUrl = '';
                prod.photoFileId = '';
            }
            state.sessionSavedBySku.delete(sku);
            state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it.sku !== sku);
            saveSavedOverridesNow();
            notifySplitPeerOfPhotoUpdate(sku, '', '', '');
        };

        const displayTargetLabel = isVisualKey
            ? cleanStr((visOvCur && visOvCur.name) || sku.slice(5))
            : sku;

        // Optimistic UI feedback before server confirmation
        if (op === 'unlink_sku') {
            if (!sku) return;
            const knownName = cleanStr((saved && saved.fileName) || (state.loadedFileNamesById && state.loadedFileNamesById[fid]) || displayTargetLabel);
            if (fid && !(state.loadedDriveFiles || []).some((x) => x && x.id === fid)) {
                state.loadedDriveFiles = [{
                    id: fid,
                    name: knownName,
                    folderName: (prod && prod.destFolderName) || 'CATEGORIAS MUEBLES Y ACCESORIOS',
                    viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing'
                }].concat(state.loadedDriveFiles || []);
            }
            clearLocalSkuLinkOnly();
            invalidateLoadedPhotosCache();
            scheduleSaveFastCache();
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            renderSelectedProductStage();
            updateAssignButtonState();
            showGalleryActionFeedback('🔗✕ Foto quitada de <strong>' + escapeHtml(displayTargetLabel) + '</strong> (conservada en su carpeta de Drive).', true);
        } else if (op === 'archive') {
            const knownName = cleanStr(
                (saved && saved.fileName) ||
                (state.loadedFileNamesById && state.loadedFileNamesById[fid]) ||
                ((state.inboxFiles.find((f) => f.id === fid) || {}).name) ||
                displayTargetLabel ||
                fid
            );
            clearLocalSkuLinkOnly();
            state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== fid);
            state.inboxFiles = state.inboxFiles.filter((f) => f.id !== fid);
            state.loadedDriveFiles = (state.loadedDriveFiles || []).filter((f) => f.id !== fid);
            if (fid && !(state.archivedFiles || []).some((a) => a && a.id === fid)) {
                state.archivedFiles = [{
                    id: fid,
                    name: knownName,
                    kind: 'image',
                    folderName: 'FOTOS ARCHIVADAS',
                    viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing'
                }].concat(state.archivedFiles || []);
            }
            if (state.selectedInboxFileId === fid || (state.selectedPhotoItem && state.selectedPhotoItem.id === fid)) {
                state.selectedInboxFileId = '';
                state.selectedPhotoItem = null;
            }
            invalidateLoadedPhotosCache();
            scheduleSaveFastCache();
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            renderSelectedProductStage();
            updateAssignButtonState();
            showGalleryActionFeedback('📦 Archivada en <strong>FOTOS ARCHIVADAS</strong> (' + escapeHtml(knownName) + ').', true);
        } else if (op === 'return_to_inbox') {
            const knownName = cleanStr(
                (saved && saved.fileName) ||
                (state.loadedFileNamesById && state.loadedFileNamesById[fid]) ||
                ((state.archivedFiles.find((f) => f.id === fid) || {}).name) ||
                displayTargetLabel ||
                fid
            );
            clearLocalSkuLinkOnly();
            state.archivedFiles = (state.archivedFiles || []).filter((f) => f.id !== fid);
            const stillUsedByOther = fid ? state.products.some((p) => p && p.sku !== sku && p.photoFileId === fid) : false;
            if (!stillUsedByOther) {
                state.loadedDriveFiles = (state.loadedDriveFiles || []).filter((f) => f.id !== fid);
            }
            invalidateLoadedPhotosCache();
            scheduleSaveFastCache();
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            renderSelectedProductStage();
            updateAssignButtonState();
            showGalleryActionFeedback('↩ Regresando <strong>' + escapeHtml(knownName) + '</strong> a <strong>SUBIR PREN</strong>...', true);
        } else if (op === 'copy') {
            showGalleryActionFeedback('📋 Creando copia en <strong>SUBIR PREN</strong>...', true);
        }

        const res = await callWebAppPost('fotos_photo_action', Object.assign({
            op: op,
            sku: sku,
            driveFileId: fid,
            shortcutId: shortcutId,
            source: source,
            targetLocation: 'INBOX'
        }, buildOwnerAuthPayload()), 30000);

        if (!res || !res.ok) {
            if (res && res.authRequired) {
                window.lockFotosPortal();
                return;
            }
            showGalleryActionFeedback('❌ ' + escapeHtml(cleanStr(res && res.error) || 'No se pudo completar la acción en Google Drive.'), false);
            window.refreshInboxOnly(false, { forceRefresh: true, includeDriveInventory: true });
            loadSheetsCatalog({ silent: true });
            if (typeof loadVisualOverridesFromServer === 'function') {
                loadVisualOverridesFromServer(true);
            }
            return;
        }

        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
        if (cleanStr(res.archivedFolderId)) state.archivedFolderId = cleanStr(res.archivedFolderId);
        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);

        if ((op === 'return_to_inbox' || op === 'copy') && res.file && res.file.id) {
            const enriched = enrichInboxFileItem(res.file);
            state.rawInboxFromDrive = [res.file].concat(state.rawInboxFromDrive.filter((x) => x && x.id !== res.file.id));
            state.inboxFiles = filterAndMergeInboxFiles(state.rawInboxFromDrive);
            if (op === 'copy') {
                state.selectedInboxFileId = enriched.id;
                state.selectedPhotoItem = {
                    id: enriched.id,
                    name: enriched.name,
                    shortcutId: '',
                    viewUrl: enriched.viewUrl || ('https://drive.google.com/file/d/' + enriched.id + '/view?usp=sharing'),
                    thumbDataUrl: '',
                    localDataUrl: '',
                    fromLoaded: false,
                    skuOrigin: ''
                };
                showGalleryActionFeedback('📋 Copia lista en <strong>SUBIR PREN</strong>: <strong>' + escapeHtml(enriched.name) + '</strong>.', true);
            } else {
                showGalleryActionFeedback('✅ Regresada a <strong>SUBIR PREN</strong> con su nombre original: <strong>' + escapeHtml(enriched.name) + '</strong>.', true);
            }
        } else if (op === 'archive' && res.file && res.file.id) {
            state.archivedFiles = [res.file].concat((state.archivedFiles || []).filter((x) => x && x.id !== res.file.id && x.id !== fid));
            showGalleryActionFeedback('✅ Archivada en <strong>FOTOS ARCHIVADAS</strong>: <strong>' + escapeHtml(res.file.name || '') + '</strong>.', true);
        } else if (op === 'unlink_sku') {
            showGalleryActionFeedback('✅ Foto quitada de <strong>' + escapeHtml(displayTargetLabel) + '</strong>.', true);
        }

        invalidateLoadedPhotosCache();
        scheduleSaveFastCache();
        renderInboxGallery();
        renderSelectedProductStage();
        if (typeof visualState !== 'undefined' && visualState && visualState.workMode !== 'SKU') {
            if (typeof renderVisualTargetsList === 'function') renderVisualTargetsList();
            if (typeof renderVisualTargetStage === 'function') renderVisualTargetStage();
        }
        updateAssignButtonState();
        notifyFotosInboxChanged('photo_op_' + op);
    };

    window.returnCurrentProductPhotoToInbox = function () {
        if (!state.selectedSku) return;
        const prod = state.productBySku.get(state.selectedSku);
        const fid = prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '';
        window.runFotosLifecycleAction({ op: 'return_to_inbox', sku: state.selectedSku, fileId: fid, source: 'LOADED' });
    };
    window.unlinkCurrentProductPhoto = function () {
        if (!state.selectedSku) return;
        const prod = state.productBySku.get(state.selectedSku);
        const fid = prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '';
        window.runFotosLifecycleAction({ op: 'unlink_sku', sku: state.selectedSku, fileId: fid, source: 'LOADED' });
    };
    window.archiveCurrentProductPhoto = function () {
        if (!state.selectedSku) return;
        const prod = state.productBySku.get(state.selectedSku);
        const fid = prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '';
        window.runFotosLifecycleAction({ op: 'archive', sku: state.selectedSku, fileId: fid, source: 'LOADED' });
    };

    window.deleteCurrentProductPhoto = function () {
        if (!state.selectedSku) return;
        const prod = state.productBySku.get(state.selectedSku);
        const fid = prod ? (prod.photoFileId || extractDriveFileId(prod.photoUrl)) : '';
        window.deleteLoadedPhotoBySku(state.selectedSku, fid);
    };

    window.applySuggestedSkuFromInbox = function (fileId, sku, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const id = cleanStr(fileId);
        const fObj = state.inboxFiles.find((f) => f.id === id);
        if (fObj && isDocumentInboxItem(fObj)) {
            window.openInboxDocumentById(fObj.id, fObj.viewUrl || fObj.url, ev);
            return;
        }
        state.selectedInboxFileId = id;
        state.selectedPhotoItem = fObj ? {
            id: fObj.id,
            name: fObj.name,
            shortcutId: cleanStr(fObj.shortcutId),
            viewUrl: fObj.viewUrl || ('https://drive.google.com/file/d/' + fObj.id + '/view?usp=sharing'),
            thumbDataUrl: fObj.thumbDataUrl || '',
            localDataUrl: fObj.localDataUrl || '',
            fromLoaded: false,
            skuOrigin: cleanStr(fObj.skuOrigin)
        } : null;
        window.selectSkuProduct(sku, { skipBackSync: true });
        updateGallerySelectionInDom();
        renderSelectedProductStage({ onlyPhotoStage: true });
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
        syncFotosBackNav('selected_photo');
    };

    window.clearSelectedInboxPhoto = function () {
        state.selectedInboxFileId = '';
        state.selectedPhotoItem = null;
        updateGallerySelectionInDom();
        renderSelectedProductStage({ onlyPhotoStage: true });
        updateAssignButtonState();
        saveFotosUiCheckpointNow();
    };

    function notifySplitPeerOfPhotoUpdate(sku, photoUrl, fileId, destFolderName) {
        const cleanUrl = cleanStr(photoUrl);
        const msg = {
            type: 'CREATA_SPLIT_PHOTO_SAVED',
            sku: cleanStr(sku).toUpperCase(),
            photoUrl: cleanUrl,
            deleted: !cleanUrl,
            fileId: cleanStr(fileId),
            destFolderName: cleanStr(destFolderName),
            source: 'fotos',
            tabId: FOTOS_TAB_ID
        };
        try {
            if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
                window.parent.postMessage(msg, '*');
            }
        } catch (e) {}
        try {
            if (_fotosSyncChannel && cleanUrl.indexOf('blob:') !== 0) {
                _fotosSyncChannel.postMessage(msg);
            }
        } catch (e3) {}
    }

    function isHeicImageFile(f) {
        if (!f) return false;
        const mime = String(f.type || '').toLowerCase();
        return mime === 'image/heic' || mime === 'image/heif' || /\.(heic|heif)$/i.test(f.name || '');
    }

    function inferImageMimeFromName(fileName) {
        const lower = String(fileName || '').toLowerCase();
        if (/\.png$/.test(lower)) return 'image/png';
        if (/\.webp$/.test(lower)) return 'image/webp';
        if (/\.gif$/.test(lower)) return 'image/gif';
        if (/\.avif$/.test(lower)) return 'image/avif';
        if (/\.bmp$/.test(lower)) return 'image/bmp';
        if (/\.heic$/.test(lower)) return 'image/heic';
        if (/\.heif$/.test(lower)) return 'image/heif';
        return 'image/jpeg';
    }

    function normalizeImageDataUrl(rawDataUrl, fileName) {
        const s = String(rawDataUrl || '').trim();
        const commaIdx = s.indexOf(',');
        const inferredMime = inferImageMimeFromName(fileName);
        if (commaIdx > 0 && /^data:[^;]*;base64$/i.test(s.slice(0, commaIdx))) {
            const header = s.slice(0, commaIdx).toLowerCase();
            // Evitar etiquetar bytes HEIC/HEIF crudos como image/jpeg cuando el navegador no los decodificó
            if ((inferredMime === 'image/heic' || inferredMime === 'image/heif') && header.indexOf('image/jpeg') !== -1) {
                return 'data:' + inferredMime + ';base64,' + s.slice(commaIdx + 1);
            }
            if (/^data:image\/[a-zA-Z0-9.+-]+;base64$/i.test(header)) return s;
            return 'data:' + inferredMime + ';base64,' + s.slice(commaIdx + 1);
        }
        if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(s)) return s;
        return s;
    }

    function drawAutoFramedStudioToCanvas(source, maxDim, canvas) {
        const nw = (source && (source.naturalWidth || source.width)) || 0;
        const nh = (source && (source.naturalHeight || source.height)) || 0;
        if (!nw || !nh || !canvas) return false;

        // Muestreo compacto (máx 96px) sobre píxeles reales sin letterbox para detectar fondo de estudio
        let sx = 0, sy = 0, sw = nw, sh = nh, isStudio = false;
        let probe = null;
        try {
            const cap = 96;
            const sScale = Math.min(1, cap / Math.max(nw, nh));
            const sdw = Math.max(16, Math.round(nw * sScale));
            const sdh = Math.max(16, Math.round(nh * sScale));
            probe = document.createElement('canvas');
            probe.width = sdw;
            probe.height = sdh;
            const pCtx = probe.getContext('2d', { willReadFrequently: true });
            if (pCtx) {
                pCtx.clearRect(0, 0, sdw, sdh);
                pCtx.drawImage(source, 0, 0, sdw, sdh);
                const rgba = pCtx.getImageData(0, 0, sdw, sdh).data;
                const ring = (sdw < 24 || sdh < 24) ? 1 : 2;
                let bCount = 0, tCount = 0, rSum = 0, gSum = 0, bSum = 0;
                const bRgb = [];
                for (let y = 0; y < sdh; y++) {
                    for (let x = 0; x < sdw; x++) {
                        if (x >= ring && x < sdw - ring && y >= ring && y < sdh - ring) continue;
                        const p = (y * sdw + x) * 4;
                        bCount++;
                        if (rgba[p + 3] < 24) {
                            tCount++;
                        } else {
                            rSum += rgba[p];
                            gSum += rgba[p + 1];
                            bSum += rgba[p + 2];
                            bRgb.push(rgba[p], rgba[p + 1], rgba[p + 2]);
                        }
                    }
                }
                const transRatio = bCount > 0 ? (tCount / bCount) : 0;
                const useAlpha = transRatio >= 0.08;
                const opqN = bRgb.length / 3;
                const mR = opqN > 0 ? rSum / opqN : 255;
                const mG = opqN > 0 ? gSum / opqN : 255;
                const mB = opqN > 0 ? bSum / opqN : 255;
                let vSum = 0;
                for (let i = 0; i < bRgb.length; i += 3) {
                    const dr = bRgb[i] - mR, dg = bRgb[i + 1] - mG, db = bRgb[i + 2] - mB;
                    vSum += (dr * dr + dg * dg + db * db) / 3;
                }
                const stdDev = opqN > 0 ? Math.sqrt(vSum / opqN) : 0;
                const maxCh = Math.max(mR, mG, mB);
                const minCh = Math.min(mR, mG, mB);
                const isNearWhite = useAlpha || (minCh >= 244 && (maxCh - minCh) <= 12);

                if (useAlpha || (isNearWhite && stdDev <= 24)) {
                    const thresh = Math.max(30, Math.min(64, Math.round(28 + stdDev * 2.2)));
                    const mask = new Uint8Array(sdw * sdh);
                    for (let y = 0; y < sdh; y++) {
                        const rOff = y * sdw;
                        for (let x = 0; x < sdw; x++) {
                            const p = (rOff + x) * 4;
                            if (rgba[p + 3] <= 24) continue;
                            if (useAlpha) {
                                mask[rOff + x] = 1;
                            } else {
                                const dist = Math.abs(rgba[p] - mR) + Math.abs(rgba[p + 1] - mG) + Math.abs(rgba[p + 2] - mB);
                                if (dist > thresh) mask[rOff + x] = 1;
                            }
                        }
                    }
                    let minX = sdw, minY = sdh, maxX = -1, maxY = -1, fgN = 0;
                    for (let y = 0; y < sdh; y++) {
                        const rOff = y * sdw;
                        const y0 = y > 0 ? y - 1 : 0;
                        const y1 = y < sdh - 1 ? y + 1 : sdh - 1;
                        for (let x = 0; x < sdw; x++) {
                            if (!mask[rOff + x]) continue;
                            const x0 = x > 0 ? x - 1 : 0;
                            const x1 = x < sdw - 1 ? x + 1 : sdw - 1;
                            let hasNb = false;
                            for (let ny = y0; ny <= y1 && !hasNb; ny++) {
                                const nRow = ny * sdw;
                                for (let nx = x0; nx <= x1; nx++) {
                                    if (nx === x && ny === y) continue;
                                    if (mask[nRow + nx]) { hasNb = true; break; }
                                }
                            }
                            if (!hasNb) continue;
                            fgN++;
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    }
                    if (fgN >= Math.max(24, Math.floor(sdw * sdh * 0.008)) && maxX > minX && maxY > minY) {
                        const bx = Math.max(0, Math.floor((minX / sdw) * nw) - Math.round(nw * 0.015));
                        const by = Math.max(0, Math.floor((minY / sdh) * nh) - Math.round(nh * 0.015));
                        const bx2 = Math.min(nw, Math.ceil(((maxX + 1) / sdw) * nw) + Math.round(nw * 0.015));
                        const by2 = Math.min(nh, Math.ceil(((maxY + 1) / sdh) * nh) + Math.round(nh * 0.015));
                        if ((bx2 - bx) >= nw * 0.08 && (by2 - by) >= nh * 0.08) {
                            sx = bx;
                            sy = by;
                            sw = bx2 - bx;
                            sh = by2 - by;
                            isStudio = true;
                        }
                    }
                }
            }
        } catch (eProbe) {
        } finally {
            if (probe) {
                probe.width = 0;
                probe.height = 0;
            }
        }

        if (isStudio) {
            const outSize = Math.min(2048, maxDim || 2048);
            canvas.width = outSize;
            canvas.height = outSize;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, outSize, outSize);
            const padX = Math.round(outSize * 0.05);
            const padY = Math.round(outSize * 0.05);
            const fitScale = Math.min((outSize - padX * 2) / sw, (outSize - padY * 2) / sh);
            const dw = Math.max(1, Math.round(sw * fitScale));
            const dh = Math.max(1, Math.round(sh * fitScale));
            const dx = Math.round((outSize - dw) / 2);
            const dy = Math.round((outSize - dh) / 2);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
            return true;
        }

        let w = nw;
        let h = nh;
        if (w > maxDim || h > maxDim) {
            const scale = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, 0, 0, w, h);
        return true;
    }

    function autoFrameStudioProductToDataUrl(source, maxDim, jpegQ) {
        const canvas = document.createElement('canvas');
        try {
            if (!drawAutoFramedStudioToCanvas(source, maxDim, canvas)) return '';
            return canvas.toDataURL('image/jpeg', jpegQ);
        } finally {
            canvas.width = 0;
            canvas.height = 0;
        }
    }

    function yieldUiFrameFotos() {
        return new Promise((resolve) => {
            let done = false;
            let rafId = null;
            let timerId = null;
            const finish = () => {
                if (done) return;
                done = true;
                if (timerId !== null) clearTimeout(timerId);
                if (rafId !== null && typeof cancelAnimationFrame === 'function') {
                    try { cancelAnimationFrame(rafId); } catch (eCaf) {}
                }
                resolve();
            };
            timerId = setTimeout(finish, 32);
            if (typeof requestAnimationFrame === 'function') {
                rafId = requestAnimationFrame(finish);
            }
        });
    }

    function canvasToJpegDataUrlAsync(canvas, jpegQ) {
        if (canvas && typeof canvas.toBlob === 'function' && typeof FileReader === 'function') {
            return new Promise((resolve) => {
                try {
                    canvas.toBlob((blob) => {
                        if (!blob) {
                            try { resolve(canvas.toDataURL('image/jpeg', jpegQ)); } catch (eFb) { resolve(''); }
                            return;
                        }
                        const fr = new FileReader();
                        fr.onload = () => resolve(String(fr.result || ''));
                        fr.onerror = () => {
                            try { resolve(canvas.toDataURL('image/jpeg', jpegQ)); } catch (eFb2) { resolve(''); }
                        };
                        fr.readAsDataURL(blob);
                    }, 'image/jpeg', jpegQ);
                } catch (eBlob) {
                    try { resolve(canvas.toDataURL('image/jpeg', jpegQ)); } catch (eFb3) { resolve(''); }
                }
            });
        }
        try {
            return Promise.resolve(canvas.toDataURL('image/jpeg', jpegQ));
        } catch (eSync) {
            return Promise.resolve('');
        }
    }

    async function autoFrameStudioProductToDataUrlAsync(source, maxDim, jpegQ) {
        await yieldUiFrameFotos();
        const canvas = document.createElement('canvas');
        try {
            if (!drawAutoFramedStudioToCanvas(source, maxDim, canvas)) return '';
            return await canvasToJpegDataUrlAsync(canvas, jpegQ);
        } finally {
            canvas.width = 0;
            canvas.height = 0;
        }
    }

    let _imageDecodeQueueTail = Promise.resolve();
    function enqueueImageDecodeSerial(taskFn) {
        const next = _imageDecodeQueueTail.then(taskFn, taskFn);
        _imageDecodeQueueTail = next.then(() => undefined, () => undefined);
        return next;
    }

    async function readFileAsOptimizedDataUrlCore(file) {
        const MAX_DIM = 2048;
        const JPEG_Q = 0.86;
        const fileName = (file && file.name) || 'foto.jpg';
        const isHeic = isHeicImageFile(file);
        if (typeof createImageBitmap === 'function' && file) {
            let bmp = null;
            try {
                bmp = await createImageBitmap(file);
                const framed = await autoFrameStudioProductToDataUrlAsync(bmp, MAX_DIM, JPEG_Q);
                if (framed) return framed;
            } catch (eBmp) {
            } finally {
                if (bmp && typeof bmp.close === 'function') {
                    try { bmp.close(); } catch (eClose) {}
                }
            }
        }

        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.onload = () => {
                const rawDataUrl = String(reader.result || '');
                const normalized = normalizeImageDataUrl(rawDataUrl, fileName);
                if (typeof Image === 'undefined') {
                    resolve(normalized);
                    return;
                }
                const img = new Image();
                img.onerror = () => {
                    if (isHeic) {
                        // Preservar MIME real image/heic o image/heif sin corromper como image/jpeg falso
                        const heicMime = /\.heif$/i.test(fileName) ? 'image/heif' : 'image/heic';
                        const comma = normalized.indexOf(',');
                        const safeHeicDataUrl = (comma > 0)
                            ? ('data:' + heicMime + ';base64,' + normalized.slice(comma + 1))
                            : normalized;
                        showAssignFeedback(
                            'ℹ️ Archivo HEIC (' + escapeHtml(fileName) + ') subido en formato original. Para vista previa local en este navegador usa JPG/PNG o Safari.',
                            true
                        );
                        resolve(safeHeicDataUrl);
                        return;
                    }
                    resolve(normalized);
                };
                img.onload = async () => {
                    try {
                        const framed = await autoFrameStudioProductToDataUrlAsync(img, MAX_DIM, JPEG_Q);
                        resolve(framed || normalized);
                    } catch (errC) {
                        resolve(normalized);
                    }
                };
                img.src = normalized;
            };
            reader.readAsDataURL(file);
        });
    }

    function readFileAsOptimizedDataUrl(file) {
        return enqueueImageDecodeSerial(() => readFileAsOptimizedDataUrlCore(file));
    }

    function isAcceptedImageFile(f) {
        if (!f) return false;
        const mime = String(f.type || '').toLowerCase();
        return mime.indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(f.name || '');
    }

    window.uploadLocalFilesToSubir = async function (inputEl, opts) {
        const uploadOpts = (opts && typeof opts === 'object') ? opts : {};
        const rawList = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
        const files = rawList.filter(isAcceptedInboxFile);
        if (!files.length) {
            if (rawList.length > 0) {
                showAssignFeedback('⚠️ Selecciona una imagen o documento válido (PDF, Word, Excel, CSV, TXT, PPT).', false);
            }
            if (inputEl && typeof inputEl.value === 'string') {
                try { inputEl.value = ''; } catch (eClr) {}
            }
            return [];
        }

        // 1) CARGA INSTANTÁNEA EN UI (0ms): Mostrar fotos y documentos al instante antes de subir a la nube
        const stagedEntries = [];
        const skippedOversize = [];
        const nowTs = Date.now();
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            const isDoc = !isAcceptedImageFile(f) && isAcceptedDocumentFile(f);
            const safeFileName = cleanStr(f.name) || ((isDoc ? 'doc_' : 'foto_') + nowTs + '_' + (i + 1) + (isDoc ? '.pdf' : '.jpg'));
            if (isDoc && f.size && f.size > MAX_INBOX_DOCUMENT_BYTES) {
                skippedOversize.push(safeFileName);
                continue;
            }
            const localId = 'local_inb_' + nowTs + '_' + i + '_' + Math.floor(Math.random() * 9000 + 1000);
            const mimeType = isDoc ? inferDocumentMimeFromName(safeFileName, f.type) : (cleanStr(f.type) || inferImageMimeFromName(safeFileName));
            const ext = getFileExtensionLower(safeFileName);
            const lastModified = Number(f.lastModified || 0) || 0;
            const localSig = cleanStr(safeFileName).toLowerCase() + '|' + (Number(f.size || 0) || 0) + '|' + lastModified;
            let blobUrl = '';
            if (!isDoc) {
                try {
                    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                        blobUrl = URL.createObjectURL(f);
                    }
                } catch (eBlob) {}
            }

            const instantItem = enrichInboxFileItem({
                id: localId,
                name: safeFileName,
                mimeType: mimeType,
                kind: isDoc ? 'document' : 'image',
                ext: ext,
                sizeBytes: f.size || 0,
                lastModified: lastModified,
                localSig: localSig,
                updatedAt: new Date().toISOString(),
                viewUrl: isDoc ? '' : blobUrl,
                url: isDoc ? '' : blobUrl,
                localDataUrl: isDoc ? '' : blobUrl,
                thumbDataUrl: isDoc ? '' : blobUrl,
                isUploadingNow: true
            });
            state.rawInboxFromDrive.unshift(instantItem);
            state.inboxFiles.unshift(instantItem);
            stagedEntries.push({
                file: f,
                fileName: safeFileName,
                localId: localId,
                blobUrl: blobUrl,
                isDoc: isDoc,
                mimeType: mimeType,
                ext: ext,
                lastModified: lastModified,
                localSig: localSig,
                item: instantItem
            });
        }

        if (!stagedEntries.length) {
            if (skippedOversize.length > 0) {
                showAssignFeedback('⚠️ Supera el límite de 15 MB: ' + escapeHtml(skippedOversize.join(', ')), false);
            }
            if (inputEl && typeof inputEl.value === 'string') {
                try { inputEl.value = ''; } catch (eClr) {}
            }
            return [];
        }

        if (stagedEntries.length > 0) {
            const firstImageEntry = stagedEntries.find((e) => e && !e.isDoc) || null;
            if (firstImageEntry && !uploadOpts.preserveSelection) {
                state.selectedInboxFileId = firstImageEntry.localId;
                state.selectedPhotoItem = {
                    id: firstImageEntry.localId,
                    name: firstImageEntry.fileName,
                    viewUrl: firstImageEntry.blobUrl,
                    thumbDataUrl: firstImageEntry.blobUrl,
                    localDataUrl: firstImageEntry.blobUrl,
                    fromLoaded: false,
                    skuOrigin: ''
                };
                if (!state.selectedSku && firstImageEntry.item._suggestedSku && state.productBySku.has(firstImageEntry.item._suggestedSku)) {
                    window.selectSkuProduct(firstImageEntry.item._suggestedSku, { skipBackSync: true });
                }
            }
            state.galleryMode = 'INBOX';
            window.setGalleryMode('INBOX');
            renderSelectedProductStage();
            updateAssignButtonState();
            if (firstImageEntry && !uploadOpts.preserveSelection) {
                syncFotosBackNav('selected_photo');
            }
        }

        const hasDocs = stagedEntries.some((e) => e.isDoc);
        const hasImgs = stagedEntries.some((e) => !e.isDoc);
        const batchUnitLabel = (hasDocs && !hasImgs) ? 'documento(s)' : ((hasDocs && hasImgs) ? 'archivo(s)' : 'foto(s)');
        if (!uploadOpts.suppressSummaryFeedback) {
            showAssignFeedback('⚡ Subiendo ' + stagedEntries.length + ' ' + batchUnitLabel + '...', true);
        }

        // 2) SUBIDA EN SEGUNDO PLANO (3 WORKERS EN PARALELO PARA MÁXIMA VELOCIDAD SIN SATURAR GAS)
        let uploadedCount = 0;
        let queuedOfflineCount = 0;
        let failedCount = 0;
        let rateLimitedHit = false;
        let authFailed = false;
        let lastUploadError = '';
        let completedCount = 0;
        const CONCURRENCY = 3;
        let cursor = 0;

        const removeFailedTempEntry = (localId, optBlobUrl) => {
            revokeBlobUrlSafe(optBlobUrl);
            state.rawInboxFromDrive = state.rawInboxFromDrive.filter((it) => it && it.id !== localId);
            state.inboxFiles = state.inboxFiles.filter((it) => it && it.id !== localId);
            if (state.selectedInboxFileId === localId) state.selectedInboxFileId = '';
            if (state.selectedPhotoItem && state.selectedPhotoItem.id === localId) state.selectedPhotoItem = null;
        };

        const uploadSingleEntry = (entry) => {
            const p = (async () => {
                const f = entry.file;
                const localId = entry.localId;
                const uploadName = entry.fileName;
                try {
                    const dataUrl = entry.isDoc
                        ? await readDocumentFileAsRawDataUrl(f)
                        : await readFileAsOptimizedDataUrl(f);
                    const validDataUrl = entry.isDoc
                        ? /^data:[^;]+;base64,.+/.test(String(dataUrl || ''))
                        : /^data:image\/[a-zA-Z0-9.+-]+;base64,.+/.test(String(dataUrl || ''));
                    if (!validDataUrl) {
                        failedCount++;
                        lastUploadError = (entry.isDoc ? 'Formato de documento no compatible (' : 'Formato de imagen no compatible (') + uploadName + ').';
                        removeFailedTempEntry(localId, entry.blobUrl);
                        entry.blobUrl = '';
                        completedCount++;
                        return { ok: false, error: lastUploadError };
                    }

                    // Conservar blobUrl ligero para miniaturas durante la subida (solo usar dataUrl si el entorno no soporta createObjectURL)
                    if (!entry.isDoc && !entry.blobUrl) {
                        entry.item.localDataUrl = dataUrl;
                        entry.item.thumbDataUrl = dataUrl;
                        if (!entry.item.viewUrl) {
                            entry.item.viewUrl = dataUrl;
                            entry.item.url = dataUrl;
                        }
                        if (state.selectedPhotoItem && state.selectedPhotoItem.id === localId) {
                            state.selectedPhotoItem.localDataUrl = dataUrl;
                            state.selectedPhotoItem.thumbDataUrl = dataUrl;
                            if (!state.selectedPhotoItem.viewUrl) {
                                state.selectedPhotoItem.viewUrl = dataUrl;
                            }
                        }
                    }

                    const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                    const res = isOfflineNow
                        ? { ok: false, unavailable: true }
                        : await callWebAppPost('fotos_subir_upload_inbox', Object.assign({
                            fileName: uploadName,
                            mimeType: entry.mimeType,
                            kind: entry.isDoc ? 'document' : 'image',
                            dataUrl: dataUrl,
                            deviceId: getFotosPresenceDeviceId(),
                            skipListReturn: true
                        }, buildOwnerAuthPayload()), 45000);

                    completedCount++;
                    if (res && res.ok && res.file && res.file.id) {
                        uploadedCount++;
                        const realId = res.file.id;
                        entry.realId = realId;
                        if (cleanStr(res.rev)) {
                            state.inboxRev = cleanStr(res.rev);
                            _backendSupportsInboxRev = true;
                        }
                        if (Array.isArray(res.recentUploads)) {
                            mergeSharedRecentUploadsFromServer(res.recentUploads);
                        }
                        const driveViewUrl = cleanStr(res.file.viewUrl || res.file.url) || ('https://drive.google.com/file/d/' + realId + '/view?usp=sharing');
                        const newFile = enrichInboxFileItem(Object.assign({}, res.file, {
                            kind: res.file.kind || (entry.isDoc ? 'document' : 'image'),
                            mimeType: res.file.mimeType || entry.mimeType,
                            ext: res.file.ext || entry.ext,
                            lastModified: entry.lastModified,
                            localSig: entry.localSig,
                            viewUrl: driveViewUrl,
                            url: driveViewUrl,
                            localDataUrl: '',
                            thumbDataUrl: ''
                        }));
                        state.rawInboxFromDrive = state.rawInboxFromDrive.map((it) => (it && it.id === localId ? newFile : it));
                        state.inboxFiles = state.inboxFiles.map((it) => (it && it.id === localId ? newFile : it));
                        if (state.selectedInboxFileId === localId) {
                            state.selectedInboxFileId = realId;
                        }
                        if (state.selectedPhotoItem && state.selectedPhotoItem.id === localId) {
                            state.selectedPhotoItem.id = realId;
                            state.selectedPhotoItem.viewUrl = driveViewUrl;
                            state.selectedPhotoItem.localDataUrl = '';
                            state.selectedPhotoItem.thumbDataUrl = '';
                        }
                        return { ok: true, realId: realId, file: newFile, dataUrl: '' };
                    }
                    if (res && res.rateLimited) {
                        rateLimitedHit = true;
                        _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                        queuedOfflineCount++;
                        await putOfflinePhotoBlobIdb({
                            id: localId,
                            fileName: uploadName,
                            mimeType: entry.mimeType,
                            kind: entry.isDoc ? 'document' : 'image',
                            ext: entry.ext,
                            dataUrl: dataUrl,
                            sizeBytes: f.size || 0,
                            createdAt: Date.now()
                        });
                        enqueueFotosOfflineOutbox({
                            id: 'op_up_' + localId,
                            type: 'upload_inbox',
                            localFileId: localId,
                            fileName: uploadName,
                            mimeType: entry.mimeType,
                            kind: entry.isDoc ? 'document' : 'image',
                            sizeBytes: f.size || 0,
                            queuedAt: Date.now()
                        });
                        entry.item.isOfflinePending = true;
                        entry.item.isUploadingNow = false;
                        return { ok: false, offlineQueued: true, rateLimited: true, localId: localId, dataUrl: entry.blobUrl || dataUrl };
                    }
                    if (res && res.authRequired) {
                        authFailed = true;
                        lastUploadError = cleanStr(res.error) || 'Sesión expirada.';
                        removeFailedTempEntry(localId, entry.blobUrl);
                        entry.blobUrl = '';
                        return { ok: false, authRequired: true, error: lastUploadError };
                    }
                    if (isOfflineNow || !res || res.unavailable) {
                        queuedOfflineCount++;
                        await putOfflinePhotoBlobIdb({
                            id: localId,
                            fileName: uploadName,
                            mimeType: entry.mimeType,
                            kind: entry.isDoc ? 'document' : 'image',
                            ext: entry.ext,
                            dataUrl: dataUrl,
                            sizeBytes: f.size || 0,
                            createdAt: Date.now()
                        });
                        enqueueFotosOfflineOutbox({
                            id: 'op_up_' + localId,
                            type: 'upload_inbox',
                            localFileId: localId,
                            fileName: uploadName,
                            mimeType: entry.mimeType,
                            kind: entry.isDoc ? 'document' : 'image',
                            sizeBytes: f.size || 0,
                            queuedAt: Date.now()
                        });
                        entry.item.isOfflinePending = true;
                        entry.item.isUploadingNow = false;
                        return { ok: false, offlineQueued: true, localId: localId, dataUrl: entry.blobUrl || dataUrl };
                    }

                    failedCount++;
                    lastUploadError = cleanStr(res && res.error) || 'Error al subir ' + uploadName + '.';
                    removeFailedTempEntry(localId, entry.blobUrl);
                    entry.blobUrl = '';
                    return { ok: false, error: lastUploadError };
                } catch (errUp) {
                    completedCount++;
                    failedCount++;
                    lastUploadError = (errUp && errUp.message) ? errUp.message : ('Error al subir ' + uploadName + '.');
                    removeFailedTempEntry(localId, entry.blobUrl);
                    entry.blobUrl = '';
                    return { ok: false, error: lastUploadError };
                }
            })();
            pendingUploadPromises.set(entry.localId, p);
            p.finally(() => {
                setTimeout(() => pendingUploadPromises.delete(entry.localId), 15000);
            });
            return p;
        };

        const worker = async () => {
            while (cursor < stagedEntries.length) {
                const idx = cursor++;
                const curEntry = stagedEntries[idx];
                const upRes = await uploadSingleEntry(curEntry);
                if (upRes && upRes.ok) {
                    renderInboxGallery();
                    if (state.selectedInboxFileId === upRes.realId && typeof renderNewPhotoStage === 'function') {
                        renderNewPhotoStage();
                    }
                    if (curEntry && curEntry.blobUrl) {
                        revokeBlobUrlSafe(curEntry.blobUrl);
                        curEntry.blobUrl = '';
                    }
                    updateAssignButtonState();
                }
                if (!uploadOpts.suppressSummaryFeedback && stagedEntries.length > 1 && completedCount < stagedEntries.length) {
                    showAssignFeedback('⚡ Subiendo ' + completedCount + '/' + stagedEntries.length + '...', true);
                }
            }
        };

        try {
            const workers = [];
            for (let w = 0; w < Math.min(CONCURRENCY, stagedEntries.length); w++) {
                workers.push(worker());
            }
            await Promise.all(workers);
        } finally {
            if (inputEl && typeof inputEl.value === 'string') {
                try { inputEl.value = ''; } catch (eClr) {}
            }
        }

        invalidateLoadedPhotosCache();
        renderInboxGallery();
        renderSelectedProductStage({ onlyPhotoStage: true });
        // Liberar blob: URLs temporales ya subidos a Drive (conservando solo los pendientes offline en sesión)
        for (let r = 0; r < stagedEntries.length; r++) {
            const stEnt = stagedEntries[r];
            if (stEnt && stEnt.blobUrl && !(stEnt.item && stEnt.item.isOfflinePending)) {
                revokeBlobUrlSafe(stEnt.blobUrl);
                stEnt.blobUrl = '';
            }
        }
        _lastInboxFingerprint = computeInboxFingerprint(state.inboxFiles) + '::' +
            Object.keys(state.loadedFileNamesById || {}).length + '::' +
            (state.loadedDriveFiles || []).length + '::' +
            (state.archivedFiles || []).length + '::' +
            cleanStr(state.inboxRev);
        scheduleSaveFastCache();
        saveFotosUiCheckpointNow();
        updateAssignButtonState();
        if (uploadedCount > 0) {
            notifyFotosInboxChanged('upload_inbox');
        }

        if (authFailed) {
            showAssignFeedback('❌ ' + escapeHtml(lastUploadError || 'Sesión expirada.'), false);
            window.lockFotosPortal({ fromAuthError: true });
        } else if (!uploadOpts.suppressSummaryFeedback) {
            if (skippedOversize.length > 0 && uploadedCount === 0 && queuedOfflineCount === 0) {
                showAssignFeedback('⚠️ Supera el límite de 15 MB: ' + escapeHtml(skippedOversize.join(', ')), false);
            } else if (failedCount > 0 && uploadedCount === 0 && queuedOfflineCount === 0) {
                showAssignFeedback('❌ ' + escapeHtml(lastUploadError || 'Error al subir.'), false);
            } else if (queuedOfflineCount > 0 && uploadedCount === 0) {
                showAssignFeedback(rateLimitedHit
                    ? ('⏳ Sincronizando... ' + queuedOfflineCount + ' en cola automática.')
                    : ('⚡ ' + queuedOfflineCount + ' en cola (sin red).'), true);
            } else if (queuedOfflineCount > 0) {
                showAssignFeedback('✅ Subidos: ' + uploadedCount + ' · Cola: ' + queuedOfflineCount + '.', true);
            } else if (uploadedCount > 0 && failedCount > 0) {
                showAssignFeedback('⚠️ Subidos: ' + uploadedCount + ' · Error: ' + failedCount + '.', false);
            } else if (uploadedCount > 0) {
                const extraSkip = skippedOversize.length ? (' · Omitidos (>15 MB): ' + skippedOversize.length) : '';
                showAssignFeedback('✅ ' + uploadedCount + ' ' + batchUnitLabel + ' en SUBIR PREN' + extraSkip + '.', true);
            }
        }
        return stagedEntries;
    };

    const SUBIR_PREN_WINDOWS_PATH = 'G:\\Mi unidad\\DOC ANIPA\\Fotos general\\Fotos de del proyeto\\SUBIR PREN';
    const SUBIR_PREN_DIR_IDB_NAME = 'creata_subir_pren_dir_idb_v1';
    const SUBIR_PREN_DIR_IDB_STORE = 'dir_handles';
    const SUBIR_PREN_DIR_IDB_KEY = 'subir_pren';

    function openSubirPrenDirHandleDb() {
        return new Promise((resolve) => {
            try {
                if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
                    resolve(null);
                    return;
                }
                const req = indexedDB.open(SUBIR_PREN_DIR_IDB_NAME, 1);
                req.onupgradeneeded = () => {
                    try {
                        const db = req.result;
                        if (db && !db.objectStoreNames.contains(SUBIR_PREN_DIR_IDB_STORE)) {
                            db.createObjectStore(SUBIR_PREN_DIR_IDB_STORE);
                        }
                    } catch (eUp) {}
                };
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });
    }

    async function readSavedSubirPrenDirHandle() {
        const db = await openSubirPrenDirHandleDb();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(SUBIR_PREN_DIR_IDB_STORE, 'readonly');
                const req = tx.objectStore(SUBIR_PREN_DIR_IDB_STORE).get(SUBIR_PREN_DIR_IDB_KEY);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });
    }

    async function writeSavedSubirPrenDirHandle(dirHandle) {
        const db = await openSubirPrenDirHandleDb();
        if (!db || !dirHandle) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(SUBIR_PREN_DIR_IDB_STORE, 'readwrite');
                tx.objectStore(SUBIR_PREN_DIR_IDB_STORE).put(dirHandle, SUBIR_PREN_DIR_IDB_KEY);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    }

    function updateSubirPrenLocalBadgeUi(linkedFolderName) {
        const badgeEl = document.getElementById('subirPrenLocalPathBadge');
        const rebindBtn = document.getElementById('btnRebindLocalSubirPrenFolder');
        const pickBtn = document.getElementById('btnPickLocalSubirPrenFolder');
        if (linkedFolderName) {
            if (badgeEl) {
                badgeEl.textContent = '✓ ' + SUBIR_PREN_WINDOWS_PATH + ' (' + linkedFolderName + ')';
                badgeEl.classList.add('is-linked');
            }
            if (rebindBtn) rebindBtn.classList.remove('hidden');
            if (pickBtn) pickBtn.textContent = '💻 PC';
        } else {
            if (badgeEl) {
                badgeEl.textContent = SUBIR_PREN_WINDOWS_PATH;
                badgeEl.classList.remove('is-linked');
            }
            if (rebindBtn) rebindBtn.classList.add('hidden');
            if (pickBtn) pickBtn.textContent = '💻 PC';
        }
    }

    async function syncLocalSubirPrenFolderBadge() {
        try {
            const savedHandle = await readSavedSubirPrenDirHandle();
            if (savedHandle && savedHandle.name) {
                updateSubirPrenLocalBadgeUi(String(savedHandle.name));
            } else {
                updateSubirPrenLocalBadgeUi('');
            }
        } catch (e) {}
    }

    async function collectImageFilesFromDirHandle(dirHandle, depth) {
        const out = [];
        if (!dirHandle || typeof dirHandle.values !== 'function') return out;
        const curDepth = typeof depth === 'number' ? depth : 0;
        for await (const entry of dirHandle.values()) {
            if (!entry) continue;
            if (entry.kind === 'file' && typeof entry.getFile === 'function') {
                try {
                    const file = await entry.getFile();
                    if (!file) continue;
                    const mime = String(file.type || '').toLowerCase();
                    const isImgOrDoc = mime.indexOf('image/') === 0 ||
                        /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(file.name || '') ||
                        isAcceptedDocumentFile(file);
                    if (isImgOrDoc) out.push(file);
                } catch (eFile) {}
            } else if (entry.kind === 'directory' && curDepth < 1) {
                const subFiles = await collectImageFilesFromDirHandle(entry, curDepth + 1);
                for (let s = 0; s < subFiles.length; s++) out.push(subFiles[s]);
            }
        }
        return out;
    }

    function buildLocalFileDedupSignature(f) {
        if (!f) return '';
        const nameLower = cleanStr(f.name).toLowerCase();
        const sizeNum = Number(f.size !== undefined ? f.size : f.sizeBytes) || 0;
        const modNum = Number(f.lastModified || 0) || 0;
        return nameLower + '|' + sizeNum + '|' + modNum;
    }

    async function ingestLocalSubirPrenFilesDeduped(files, sourceLabel) {
        const validFiles = (Array.isArray(files) ? files : []).filter((f) => {
            if (!f) return false;
            const mime = String(f.type || '').toLowerCase();
            return mime.indexOf('image/') === 0 ||
                /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(f.name || '') ||
                isAcceptedDocumentFile(f);
        });
        if (!validFiles.length) {
            showAssignFeedback('ℹ️ Sin imágenes o documentos válidos en ' + escapeHtml(sourceLabel || 'SUBIR PREN') + '.', false);
            return [];
        }

        const isGenericCameraFilename = (nm) => /^(?:image|photo|foto|img|dsc|pxl|screenshot|captura)(?:[\s_-]*\d*)?\.(?:jpe?g|png|heic|heif|webp)$/i.test(String(nm || '').trim());
        const existingSigMap = new Map();
        const existingDriveNameMap = new Map();
        const existingNameSizeMap = new Map();
        for (let i = 0; i < state.inboxFiles.length; i++) {
            const ex = state.inboxFiles[i];
            if (!ex || !ex.name) continue;
            const exNameLower = String(ex.name || '').trim().toLowerCase();
            const exSize = Number(ex.sizeBytes || ex.size || 0) || 0;
            const sig = cleanStr(ex.localSig) || (ex.lastModified ? buildLocalFileDedupSignature(ex) : '');
            if (sig && !existingSigMap.has(sig)) {
                existingSigMap.set(sig, ex.id);
            }
            if (exNameLower && exSize > 0 && !existingNameSizeMap.has(exNameLower + '|' + exSize)) {
                existingNameSizeMap.set(exNameLower + '|' + exSize, ex.id);
            }
            if (exNameLower && !isGenericCameraFilename(exNameLower) && !existingDriveNameMap.has(exNameLower)) {
                existingDriveNameMap.set(exNameLower, ex.id);
            }
        }

        const brandNewFiles = [];
        const batchSeenSigs = new Set();
        let firstExistingMatchId = '';
        for (let j = 0; j < validFiles.length; j++) {
            const f = validFiles[j];
            const fNameLower = String(f.name || '').trim().toLowerCase();
            const fSize = Number(f.size || 0) || 0;
            const sig = buildLocalFileDedupSignature(f);
            const nameSizeKey = (fNameLower && fSize > 0) ? (fNameLower + '|' + fSize) : '';
            const existingId = (sig && existingSigMap.get(sig)) ||
                (nameSizeKey && existingNameSizeMap.get(nameSizeKey)) ||
                (!isGenericCameraFilename(fNameLower) && existingDriveNameMap.get(fNameLower)) ||
                '';
            if (existingId) {
                if (!firstExistingMatchId) firstExistingMatchId = existingId;
            } else if (sig && batchSeenSigs.has(sig)) {
                continue;
            } else {
                if (sig) batchSeenSigs.add(sig);
                brandNewFiles.push(f);
            }
        }

        state.galleryMode = 'INBOX';
        window.setGalleryMode('INBOX');

        if (!brandNewFiles.length) {
            if (firstExistingMatchId && !state.selectedInboxFileId) {
                const existingObj = state.inboxFiles.find((it) => it && it.id === firstExistingMatchId);
                if (existingObj && !isDocumentInboxItem(existingObj)) {
                    window.selectInboxPhoto(firstExistingMatchId);
                }
            }
            renderInboxGallery();
            showAssignFeedback('✅ ' + validFiles.length + ' archivo(s) ya en bandeja.', true);
            return [];
        }

        return window.uploadLocalFilesToSubir({ files: brandNewFiles });
    }

    window.loadFromLocalSubirPrenFolder = async function (forcePickNew) {
        if (typeof window.showDirectoryPicker !== 'function') {
            const fallbackInp = document.getElementById('pcUploadToSubirInput');
            if (fallbackInp && typeof fallbackInp.click === 'function') {
                fallbackInp.click();
                return [];
            }
            showAssignFeedback('ℹ️ Usa "+ Archivo" para agregar fotos o documentos a SUBIR PREN.', false);
            return [];
        }

        try {
            let dirHandle = forcePickNew ? null : await readSavedSubirPrenDirHandle();
            if (dirHandle) {
                let perm = 'granted';
                if (typeof dirHandle.queryPermission === 'function') {
                    perm = await dirHandle.queryPermission({ mode: 'read' });
                }
                if (perm !== 'granted' && typeof dirHandle.requestPermission === 'function') {
                    perm = await dirHandle.requestPermission({ mode: 'read' });
                }
                if (perm !== 'granted') {
                    dirHandle = null;
                }
            }

            if (!dirHandle) {
                dirHandle = await window.showDirectoryPicker({ id: 'creata_subir_pren_pc', mode: 'read' });
                if (!dirHandle) return [];
                await writeSavedSubirPrenDirHandle(dirHandle);
            }

            updateSubirPrenLocalBadgeUi(String(dirHandle.name || 'SUBIR PREN'));
            const collected = await collectImageFilesFromDirHandle(dirHandle, 0);
            if (!collected.length) {
                await window.refreshInboxOnly(false);
                showAssignFeedback('ℹ️ Carpeta "' + escapeHtml(dirHandle.name || 'SUBIR PREN') + '" vacía.', true);
                return [];
            }
            return await ingestLocalSubirPrenFilesDeduped(collected, dirHandle.name || 'SUBIR PREN');
        } catch (errPick) {
            if (errPick && (errPick.name === 'AbortError' || /abort/i.test(String(errPick.message || '')))) {
                return [];
            }
            const fallbackInp = document.getElementById('pcUploadToSubirInput');
            if (fallbackInp && typeof fallbackInp.click === 'function') {
                fallbackInp.click();
            }
            return [];
        }
    };

    async function readDroppedEntriesRecursive(entry, depth) {
        const out = [];
        if (!entry) return out;
        const curDepth = typeof depth === 'number' ? depth : 0;
        if (entry.isFile && typeof entry.file === 'function') {
            const f = await new Promise((resolve) => entry.file(resolve, () => resolve(null)));
            if (f) out.push(f);
        } else if (entry.isDirectory && curDepth < 2 && typeof entry.createReader === 'function') {
            const reader = entry.createReader();
            const readBatch = () => new Promise((resolve) => reader.readEntries((arr) => resolve(arr || []), () => resolve([])));
            let batch = await readBatch();
            while (batch.length > 0) {
                for (let i = 0; i < batch.length; i++) {
                    const nested = await readDroppedEntriesRecursive(batch[i], curDepth + 1);
                    for (let n = 0; n < nested.length; n++) out.push(nested[n]);
                }
                batch = await readBatch();
            }
        }
        return out;
    }

    function bindSubirPrenDragAndDrop() {
        const card = document.getElementById('secGalleryInbox');
        if (!card) return;
        card.addEventListener('dragover', (ev) => {
            ev.preventDefault();
            card.classList.add('is-drop-active');
        });
        card.addEventListener('dragleave', (ev) => {
            if (!ev.relatedTarget || (typeof card.contains === 'function' && !card.contains(ev.relatedTarget))) {
                card.classList.remove('is-drop-active');
            }
        });
        card.addEventListener('drop', async (ev) => {
            ev.preventDefault();
            card.classList.remove('is-drop-active');
            const dt = ev.dataTransfer;
            if (!dt) return;
            const gathered = [];
            if (dt.items && dt.items.length && typeof dt.items[0].webkitGetAsEntry === 'function') {
                for (let i = 0; i < dt.items.length; i++) {
                    const entry = dt.items[i].webkitGetAsEntry();
                    if (entry) {
                        const sub = await readDroppedEntriesRecursive(entry, 0);
                        for (let s = 0; s < sub.length; s++) gathered.push(sub[s]);
                    }
                }
            }
            if (!gathered.length && dt.files && dt.files.length) {
                for (let f = 0; f < dt.files.length; f++) gathered.push(dt.files[f]);
            }
            if (gathered.length > 0) {
                await ingestLocalSubirPrenFilesDeduped(gathered, 'SUBIR PREN');
            }
        });

        // Arrastre directo sobre la tarjeta derecha (#secProductStage): sube y guarda al instante
        const stageCard = document.getElementById('secProductStage');
        if (stageCard && !stageCard.__creataStageDropBound) {
            stageCard.__creataStageDropBound = true;
            stageCard.addEventListener('dragover', (ev) => {
                ev.preventDefault();
                stageCard.classList.add('is-stage-drop-active');
            });
            stageCard.addEventListener('dragleave', (ev) => {
                if (!ev.relatedTarget || (typeof stageCard.contains === 'function' && !stageCard.contains(ev.relatedTarget))) {
                    stageCard.classList.remove('is-stage-drop-active');
                }
            });
            stageCard.addEventListener('drop', async (ev) => {
                ev.preventDefault();
                stageCard.classList.remove('is-stage-drop-active');
                const dt = ev.dataTransfer;
                const dropped = (dt && dt.files && dt.files.length)
                    ? Array.from(dt.files).filter(isAcceptedImageFile)
                    : [];
                if (!dropped.length) return;
                if (visualState && visualState.workMode !== 'SKU') {
                    await window.uploadVisualTargetPhotoFile({ files: [dropped[0]] });
                } else {
                    await window.uploadDirectToSelectedCategory({ files: dropped });
                }
            });
        }
    }

    window.uploadDirectToSelectedCategory = async function (inputEl) {
        const rawList = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
        const files = rawList.filter(isAcceptedImageFile);
        if (!files.length) {
            if (rawList.length > 0) {
                showAssignFeedback('⚠️ Selecciona una imagen válida.', false);
            }
            if (inputEl && typeof inputEl.value === 'string') {
                try { inputEl.value = ''; } catch (eClr) {}
            }
            return;
        }

        try {
            // Si solo se seleccionó 1 archivo, priorizar coincidencia exacta de SKU en el nombre del archivo antes de subir
            if (files.length === 1) {
                const explicitSku = (typeof extractExplicitSkuFromFileName === 'function')
                    ? extractExplicitSkuFromFileName(files[0].name)
                    : '';
                if (explicitSku && state.productBySku.has(explicitSku)) {
                    if (state.selectedSku !== explicitSku) {
                        window.selectSkuProduct(explicitSku, { skipAutoPhotoMatch: true });
                    }
                } else if (!state.selectedSku) {
                    const autoSku = findSuggestedSkuForFileName(files[0].name);
                    if (autoSku && state.productBySku.has(autoSku)) {
                        window.selectSkuProduct(autoSku, { skipAutoPhotoMatch: true });
                    }
                }
            }

            // Si no hay SKU elegido pero las fotos tienen nombre de SKU, cargarlas al instante y auto-acomodar por categoría
            if (!state.selectedSku) {
                let anyMatched = false;
                for (let i = 0; i < files.length; i++) {
                    if (findSuggestedSkuForFileName(files[i].name)) { anyMatched = true; break; }
                }
                if (!anyMatched) {
                    showAssignFeedback('⚠️ Selecciona un SKU primero.', false);
                    return;
                }
                const stagedBatch = await window.uploadLocalFilesToSubir({ files: files }, { suppressSummaryFeedback: true });
                const uploadedIds = new Set((stagedBatch || []).map((e) => cleanStr(e && (e.realId || e.localId))).filter(Boolean));
                await window.autoAssignMatchedInboxByCategory(false, uploadedIds);
                return;
            }

            // SUBIDA DIRECTA EN 1 SOLO PASO (rápida, conserva nombre exacto, acomoda según Sheets y deselecciona SKU)
            const targetSku = state.selectedSku;
            const prod = state.productBySku.get(targetSku);
            if (!prod) return;

            const targetDestMeta = resolveCategoryDestFolderForProduct(prod.categoria, prod.tipo, prod.displayName);
            const destSelect = document.getElementById('destFolderSelect');
            if (destSelect && targetDestMeta) destSelect.value = targetDestMeta.id;

            const firstFile = files[0];
            const safeFileName = cleanStr(firstFile.name) || ('foto_' + Date.now() + '.jpg');
            const dataUrl = await readFileAsOptimizedDataUrl(firstFile);
            if (!/^data:image\/[a-zA-Z0-9.+-]+;base64,.+/.test(String(dataUrl || ''))) {
                showAssignFeedback('❌ Formato de imagen no compatible (' + escapeHtml(safeFileName) + ').', false);
                return;
            }

            const prevUrlBeforeSave = prod.photoUrl || '';
            const prevFidBeforeSave = prod.photoFileId || '';
            const localId = 'local_dir_' + Date.now() + '_' + Math.floor(Math.random() * 9000 + 1000);

            unmarkSkuDeletedInQueue(prod.sku, localId);

            // Actualización optimista inmediata en Fotos y Cotizador (data:image/ visible al instante)
            prod.photoUrl = dataUrl;
            prod.photoFileId = localId;
            prod.inSheet1 = true;
            prod.destFolderId = targetDestMeta.id;
            prod.destFolderName = targetDestMeta.name;

            const logEntry = {
                sku: prod.sku,
                productName: prod.displayName,
                rowNumber: prod.rowNumber || '...',
                previousUrl: prevUrlBeforeSave,
                newUrl: dataUrl,
                fileId: localId,
                fileName: safeFileName,
                destFolderName: targetDestMeta.name,
                destFolderUrl: 'https://drive.google.com/drive/folders/' + targetDestMeta.id,
                localDataUrl: dataUrl,
                ts: Date.now()
            };

            state.sessionSavedBySku.set(prod.sku, logEntry);
            state.sessionSavedLogs = [logEntry].concat(state.sessionSavedLogs.filter((it) => it.sku !== prod.sku));
            saveSavedOverridesNow();

            // Seguridad: limpiar inmediatamente el producto seleccionado para evitar sobrescribir por error
            state.selectedSku = '';
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;

            invalidateLoadedPhotosCache();
            scheduleSaveFastCache();
            applySkuFiltersAndRender();
            renderInboxGallery();
            renderSelectedProductStage();
            updateAssignButtonState();
            saveFotosUiCheckpointNow();
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(function () {
                    renderSkuCategoryFilterRow();
                    renderSkuLocationFilterRow();
                });
            } else {
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
            }

            notifySplitPeerOfPhotoUpdate(prod.sku, dataUrl, localId, targetDestMeta.name);
            showAssignFeedback(
                '⚡ Guardando <strong>' + escapeHtml(prod.sku) + '</strong> → <strong>' + escapeHtml(targetDestMeta.name) + '</strong>...',
                true
            );

            const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (isOfflineNow) {
                await putOfflinePhotoBlobIdb(localId, dataUrl, safeFileName);
                enqueueFotosOfflineOutbox({
                    id: 'op_dir_' + Date.now() + '_' + prod.sku,
                    type: 'direct_upload_assign',
                    sku: prod.sku,
                    fileName: safeFileName,
                    localFileId: localId,
                    productName: prod.displayName,
                    categoria: prod.categoria,
                    tipo: prod.tipo,
                    modelo: prod.modelo || '',
                    proveedor: prod.proveedor || '',
                    targetFolderId: targetDestMeta.id,
                    queuedAt: Date.now()
                });
                showAssignFeedback('⚡ En cola offline: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
            } else {
                state.assignInFlight++;
                try {
                    let res = await callWebAppPost('fotos_direct_upload_assign', Object.assign({
                        sku: prod.sku,
                        fileName: safeFileName,
                        dataUrl: dataUrl,
                        productName: prod.displayName,
                        categoria: prod.categoria,
                        tipo: prod.tipo,
                        modelo: prod.modelo || '',
                        proveedor: prod.proveedor || '',
                        targetFolderId: targetDestMeta.id
                    }, buildOwnerAuthPayload()), 45000);

                    // Fallback automático si Apps Script aún no se ha republicado con fotos_direct_upload_assign
                    if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                        const upRes = await callWebAppPost('fotos_subir_upload_inbox', Object.assign({
                            fileName: safeFileName,
                            dataUrl: dataUrl,
                            skipListReturn: true
                        }, buildOwnerAuthPayload()), 45000);
                        if (upRes && upRes.ok && upRes.file && upRes.file.id) {
                            res = await callWebAppPost('fotos_subir_assign', Object.assign({
                                sku: prod.sku,
                                productName: prod.displayName,
                                categoria: prod.categoria,
                                tipo: prod.tipo,
                                modelo: prod.modelo || '',
                                proveedor: prod.proveedor || '',
                                driveFileId: upRes.file.id,
                                fromLoaded: false,
                                targetFolderId: targetDestMeta.id,
                                skipListReturn: true
                            }, buildOwnerAuthPayload()), 30000);
                        } else {
                            res = upRes;
                        }
                    }

                    if (!res || !res.ok) {
                        if (res && res.rateLimited) {
                            _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                            setFotosLiveStatus('syncing', 'Sincronizando...');
                            await putOfflinePhotoBlobIdb(localId, dataUrl, safeFileName);
                            enqueueFotosOfflineOutbox({
                                id: 'op_dir_' + Date.now() + '_' + prod.sku,
                                type: 'direct_upload_assign',
                                sku: prod.sku,
                                fileName: safeFileName,
                                localFileId: localId,
                                productName: prod.displayName,
                                categoria: prod.categoria,
                                tipo: prod.tipo,
                                modelo: prod.modelo || '',
                                proveedor: prod.proveedor || '',
                                targetFolderId: targetDestMeta.id,
                                queuedAt: Date.now()
                            });
                            showAssignFeedback('⏳ Sincronizando... en cola: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
                        } else if (res && res.authRequired) {
                            window.lockFotosPortal();
                            return;
                        } else if (res && res.unavailable) {
                            await putOfflinePhotoBlobIdb(localId, dataUrl, safeFileName);
                            enqueueFotosOfflineOutbox({
                                id: 'op_dir_' + Date.now() + '_' + prod.sku,
                                type: 'direct_upload_assign',
                                sku: prod.sku,
                                fileName: safeFileName,
                                localFileId: localId,
                                productName: prod.displayName,
                                categoria: prod.categoria,
                                tipo: prod.tipo,
                                modelo: prod.modelo || '',
                                proveedor: prod.proveedor || '',
                                targetFolderId: targetDestMeta.id,
                                queuedAt: Date.now()
                            });
                            showAssignFeedback('⚡ Sin red · en cola: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
                        } else {
                            prod.photoUrl = prevUrlBeforeSave;
                            prod.photoFileId = prevFidBeforeSave;
                            state.sessionSavedBySku.delete(prod.sku);
                            state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it !== logEntry);
                            saveSavedOverridesNow();
                            invalidateLoadedPhotosCache();
                            renderSkuCategoryFilterRow();
                            renderSkuLocationFilterRow();
                            applySkuFiltersAndRender();
                            renderInboxGallery();
                            renderSelectedProductStage();
                            notifySplitPeerOfPhotoUpdate(prod.sku, prevUrlBeforeSave, prevFidBeforeSave, targetDestMeta.name);
                            showAssignFeedback('❌ ' + escapeHtml(cleanStr(res && res.error) || 'Error al subir.'), false);
                        }
                    } else {
                        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
                        if (res.fileId) {
                            prod.photoFileId = res.fileId;
                            logEntry.fileId = res.fileId;
                            state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || safeFileName);
                        }
                        const resolvedDriveUrl = cleanStr(res.newUrl) ||
                            (res.fileId ? ('https://drive.google.com/file/d/' + res.fileId + '/view?usp=sharing') : '');
                        if (resolvedDriveUrl) {
                            prod.photoUrl = resolvedDriveUrl;
                            logEntry.newUrl = resolvedDriveUrl;
                            logEntry.localDataUrl = '';
                        }
                        if (res.rowNumber) {
                            prod.rowNumber = res.rowNumber;
                            logEntry.rowNumber = res.rowNumber;
                        }
                        if (res.destFolderName) {
                            prod.destFolderName = res.destFolderName;
                            logEntry.destFolderName = res.destFolderName;
                        }
                        if (res.destFolderId) {
                            prod.destFolderId = res.destFolderId;
                            logEntry.destFolderUrl = 'https://drive.google.com/drive/folders/' + res.destFolderId;
                        }
                        if (res.fileName) {
                            logEntry.fileName = res.fileName;
                        }
                        if (res.productName && (!prod.colBName || prod.displayName === '—')) {
                            prod.colBName = res.productName;
                            prod.displayName = res.productName;
                            logEntry.productName = res.productName;
                        }
                        notifySplitPeerOfPhotoUpdate(prod.sku, prod.photoUrl, prod.photoFileId, logEntry.destFolderName);
                        recordRecentUploadedPhoto({
                            fileId: prod.photoFileId,
                            viewUrl: prod.photoUrl,
                            fileName: logEntry.fileName || safeFileName,
                            targetKey: prod.sku,
                            targetLabel: prod.displayName || prod.colBName || prod.sku,
                            targetKind: 'SKU',
                            localDataUrl: '',
                            destFolderName: logEntry.destFolderName || '',
                            ts: Date.now()
                        });
                        saveSavedOverridesNow();
                        invalidateLoadedPhotosCache();
                        scheduleSaveFastCache();
                        applySkuFiltersAndRender();
                        renderInboxGallery();
                        notifyFotosInboxChanged('direct_upload');
                        showAssignFeedback(
                            '✅ <strong>' + escapeHtml(prod.sku) + '</strong> → <strong>' + escapeHtml(logEntry.destFolderName) + '</strong>.',
                            true
                        );
                    }
                } finally {
                    state.assignInFlight = Math.max(0, state.assignInFlight - 1);
                }
            }

            if (files.length > 1) {
                const stagedRest = await window.uploadLocalFilesToSubir(
                    { files: files.slice(1) },
                    { suppressSummaryFeedback: true, preserveSelection: true }
                );
                const restIds = new Set((stagedRest || []).map((e) => cleanStr(e && (e.realId || e.localId))).filter(Boolean));
                const userActiveSkuBeforeRest = state.selectedSku;
                await window.autoAssignMatchedInboxByCategory(true, restIds);
                if (userActiveSkuBeforeRest && state.selectedSku !== userActiveSkuBeforeRest && state.productBySku.has(userActiveSkuBeforeRest)) {
                    state.selectedSku = userActiveSkuBeforeRest;
                    renderSelectedProductStage();
                    updateAssignButtonState();
                }
            }
        } finally {
            if (inputEl && typeof inputEl.value === 'string') {
                try { inputEl.value = ''; } catch (eClr) {}
            }
        }
    };

    window.autoAssignMatchedInboxByCategory = async function (silentIfNone, onlyFileIds) {
        if (!state.inboxFiles.length) {
            if (!silentIfNone) showAssignFeedback('ℹ️ Bandeja vacía.', true);
            return;
        }
        const restrictIds = (onlyFileIds instanceof Set && onlyFileIds.size > 0) ? onlyFileIds : null;
        const candidates = [];
        for (let i = 0; i < state.inboxFiles.length; i++) {
            const f = state.inboxFiles[i];
            if (!f || !f.id || isDocumentInboxItem(f)) continue;
            if (restrictIds && !restrictIds.has(cleanStr(f.id))) continue;
            const sugSku = cleanStr(findSuggestedSkuForFileName(f.name)).toUpperCase();
            if (sugSku && state.productBySku.has(sugSku)) {
                candidates.push({ file: f, sku: sugSku });
            }
        }
        if (!candidates.length) {
            if (!silentIfNone) {
                showAssignFeedback('ℹ️ Selecciona un SKU y toca Guardar.', false);
            }
            return;
        }

        const preservedSku = state.selectedSku;
        const destSel = document.getElementById('destFolderSelect');
        const preservedDestVal = destSel ? destSel.value : '';
        let assignedCount = 0;
        const lastCategories = [];
        for (let i = 0; i < candidates.length; i++) {
            const item = candidates[i];
            const prod = state.productBySku.get(item.sku);
            if (!prod) continue;
            const catDest = resolveCategoryDestFolderForProduct(prod.categoria, prod.tipo, prod.displayName);
            prod.destFolderId = catDest.id;
            prod.destFolderName = catDest.name;

            const explicitPhotoItem = {
                id: item.file.id,
                name: item.file.name,
                shortcutId: cleanStr(item.file.shortcutId),
                viewUrl: item.file.viewUrl || ('https://drive.google.com/file/d/' + item.file.id + '/view?usp=sharing'),
                thumbDataUrl: item.file.thumbDataUrl || '',
                localDataUrl: item.file.localDataUrl || '',
                fromLoaded: false,
                skuOrigin: cleanStr(item.file.skuOrigin)
            };
            await window.assignSelectedPhotoToProduct({
                sku: prod.sku,
                photoItem: explicitPhotoItem,
                preserveActiveSku: true
            });
            assignedCount++;
            if (lastCategories.indexOf(catDest.name) === -1) lastCategories.push(catDest.name);
        }

        if (preservedSku && state.selectedSku !== preservedSku && state.productBySku.has(preservedSku)) {
            state.selectedSku = preservedSku;
            if (destSel && preservedDestVal) destSel.value = preservedDestVal;
            renderSelectedProductStage();
            updateAssignButtonState();
        }

        if (assignedCount > 0) {
            showAssignFeedback(
                '✅ ' + assignedCount + ' guardada(s) (' + escapeHtml(lastCategories.slice(0, 3).join(', ')) + ').',
                true
            );
        }
    };

    window.jumpToFotosSection = function (secId, btnEl, opts) {
        const nextSec = cleanStr(secId) || 'secSkuFinder';
        const prevSec = state.activeMobileSection || 'secSkuFinder';
        const isFromBack = Boolean(opts && opts.fromBack);
        if (!isFromBack && prevSec !== nextSec) {
            if (state.mobileSectionHistory[state.mobileSectionHistory.length - 1] !== prevSec) {
                state.mobileSectionHistory.push(prevSec);
                if (state.mobileSectionHistory.length > 8) {
                    state.mobileSectionHistory.shift();
                }
            }
        }
        state.activeMobileSection = nextSec;
        const el = document.getElementById(nextSec);
        if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        document.querySelectorAll('#mobileFotosJumpBar .mobile-jump-btn').forEach((b) => {
            b.classList.toggle('active', b === btnEl || b.getAttribute('data-jump') === nextSec);
        });
        if (!isFromBack && prevSec !== nextSec) {
            syncFotosBackNav('mobile_section');
        }
    };

    function isFotosStandaloneInstalled() {
        try {
            if (window.navigator && window.navigator.standalone === true) return true;
            if (window.matchMedia && (
                window.matchMedia('(display-mode: standalone)').matches ||
                window.matchMedia('(display-mode: window-controls-overlay)').matches ||
                window.matchMedia('(display-mode: fullscreen)').matches
            )) {
                return true;
            }
        } catch (e) {}
        return false;
    }

    function syncFotosInstallAppBtn() {
        const btn = document.getElementById('btnInstallFotosApp');
        if (!btn) return;
        if (isFotosStandaloneInstalled()) {
            btn.classList.add('hidden');
        } else {
            btn.classList.remove('hidden');
        }
    }

    window.closeFotosInstallModal = function () {
        const m = document.getElementById('fotosInstallModal');
        if (m) m.classList.add('hidden');
    };

    window.triggerInstallFotosApp = async function () {
        if (_deferredFotosInstallPrompt) {
            try {
                _deferredFotosInstallPrompt.prompt();
                const choice = await _deferredFotosInstallPrompt.userChoice;
                if (choice && choice.outcome === 'accepted') {
                    _deferredFotosInstallPrompt = null;
                    const btn = document.getElementById('btnInstallFotosApp');
                    if (btn) btn.classList.add('hidden');
                }
            } catch (e) {}
            return;
        }
        const m = document.getElementById('fotosInstallModal');
        if (m) {
            m.classList.remove('hidden');
            syncFotosBackNav('install_modal');
        } else {
            showAssignFeedback('📲 Menú del navegador → Instalar app.', true);
        }
    };

    window.assignSelectedPhotoToProduct = async function (explicitOpts) {
        const optsObj = (explicitOpts && typeof explicitOpts === 'object') ? explicitOpts : null;
        const targetSku = optsObj && optsObj.sku ? cleanStr(optsObj.sku).toUpperCase() : state.selectedSku;
        const prod = targetSku ? state.productBySku.get(targetSku) : null;
        const selPhoto = (optsObj && optsObj.photoItem) ? optsObj.photoItem : getActiveSelectedPhotoObject();
        if (!prod || !selPhoto || isDocumentInboxItem(selPhoto)) return;
        const preserveActiveSku = Boolean(optsObj && optsObj.preserveActiveSku);

        // Carpeta siempre auto-resuelta según Sheets (categoría/tipo/nombre del producto)
        const autoDestMeta = resolveCategoryDestFolderForProduct(prod.categoria, prod.tipo, prod.displayName);
        const targetDestMeta = (autoDestMeta && DEST_FOLDER_BY_ID.get(autoDestMeta.id)) || autoDestMeta;
        const targetFolderId = targetDestMeta.id;
        const destSelect = document.getElementById('destFolderSelect');
        if (!preserveActiveSku && destSelect && targetFolderId) destSelect.value = targetFolderId;

        let activeFileId = selPhoto.id;
        const isLocalPendingPhoto = String(activeFileId || '').indexOf('local_inb_') === 0;
        const dataUrlPreview = (selPhoto.localDataUrl && String(selPhoto.localDataUrl).indexOf('data:image/') === 0)
            ? String(selPhoto.localDataUrl)
            : '';
        const optimisticUrl = isLocalPendingPhoto
            ? (dataUrlPreview || selPhoto.localDataUrl || selPhoto.thumbDataUrl || selPhoto.viewUrl || '')
            : (selPhoto.viewUrl || ('https://drive.google.com/file/d/' + activeFileId + '/view?usp=sharing'));
        const peerPreviewUrl = dataUrlPreview || optimisticUrl;
        const prevUrlBeforeSave = prod.photoUrl || '';
        const prevFidBeforeSave = prod.photoFileId || '';

        unmarkSkuDeletedInQueue(prod.sku, activeFileId);

        // ACTUALIZACIÓN OPTIMISTA INSTANTÁNEA (0ms de espera en UI)
        prod.photoUrl = optimisticUrl;
        prod.photoFileId = activeFileId;
        prod.inSheet1 = true;
        prod.destFolderId = targetDestMeta.id;
        prod.destFolderName = targetDestMeta.name;

        const logEntry = {
            sku: prod.sku,
            productName: prod.displayName,
            rowNumber: prod.rowNumber || '...',
            previousUrl: prevUrlBeforeSave,
            newUrl: optimisticUrl,
            fileId: activeFileId,
            fileName: selPhoto.name,
            destFolderName: targetDestMeta.name,
            destFolderUrl: 'https://drive.google.com/drive/folders/' + targetDestMeta.id,
            localDataUrl: dataUrlPreview || selPhoto.localDataUrl || selPhoto.thumbDataUrl || '',
            ts: Date.now()
        };

        state.sessionSavedBySku.set(prod.sku, logEntry);
        state.sessionSavedLogs = [logEntry].concat(state.sessionSavedLogs.filter((it) => it.sku !== prod.sku));
        saveSavedOverridesNow();

        if (!selPhoto.fromLoaded) {
            state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== activeFileId);
            state.inboxFiles = state.inboxFiles.filter((f) => f.id !== activeFileId);
            state.fotosNuevasSheetItems = state.fotosNuevasSheetItems.filter((f) => f.id !== activeFileId);
        }

        // Seguridad: quitar selección del producto y de la foto inmediatamente al guardar (sin alterar selección activa en auto-asignación en segundo plano)
        if (!preserveActiveSku || state.selectedSku === prod.sku) {
            state.selectedSku = '';
        }
        if (!preserveActiveSku || state.selectedInboxFileId === activeFileId) {
            state.selectedInboxFileId = '';
        }
        if (!preserveActiveSku || (state.selectedPhotoItem && state.selectedPhotoItem.id === activeFileId)) {
            state.selectedPhotoItem = null;
        }

        invalidateLoadedPhotosCache();
        scheduleSaveFastCache();
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();
        applySkuFiltersAndRender();
        renderInboxGallery();
        renderSelectedProductStage();
        updateAssignButtonState();
        saveFotosUiCheckpointNow();

        notifySplitPeerOfPhotoUpdate(prod.sku, peerPreviewUrl, activeFileId, targetDestMeta.name);

        showAssignFeedback(
            '⚡ <strong>' + escapeHtml(prod.sku) + '</strong> → <strong>' + escapeHtml(targetDestMeta.name) + '</strong>',
            true
        );

        // Incrementar assignInFlight ANTES de esperar pendingUploadPromises para que el live poll no pise subidas en curso
        state.assignInFlight++;
        try {
            // Si la foto aún se está subiendo a Drive en segundo plano, esperar su promesa en segundo plano sin bloquear la pantalla
            let pendingUploadRes = null;
            if (isLocalPendingPhoto && pendingUploadPromises.has(activeFileId)) {
                try {
                    pendingUploadRes = await pendingUploadPromises.get(activeFileId);
                    if (pendingUploadRes && pendingUploadRes.ok && pendingUploadRes.realId) {
                        const oldLocalId = activeFileId;
                        activeFileId = pendingUploadRes.realId;
                        prod.photoFileId = activeFileId;
                        logEntry.fileId = activeFileId;
                        if (pendingUploadRes.dataUrl) {
                            logEntry.localDataUrl = pendingUploadRes.dataUrl;
                        }
                        if (pendingUploadRes.file && pendingUploadRes.file.viewUrl) {
                            prod.photoUrl = pendingUploadRes.file.viewUrl;
                            logEntry.newUrl = pendingUploadRes.file.viewUrl;
                        } else if (pendingUploadRes.dataUrl) {
                            prod.photoUrl = pendingUploadRes.dataUrl;
                            logEntry.newUrl = pendingUploadRes.dataUrl;
                        }
                        state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== oldLocalId && f.id !== activeFileId);
                        state.inboxFiles = state.inboxFiles.filter((f) => f.id !== oldLocalId && f.id !== activeFileId);
                        if (pendingUploadRes.dataUrl) {
                            notifySplitPeerOfPhotoUpdate(prod.sku, pendingUploadRes.dataUrl, activeFileId, targetDestMeta.name);
                        }
                    } else if (pendingUploadRes && pendingUploadRes.offlineQueued && pendingUploadRes.dataUrl) {
                        logEntry.localDataUrl = pendingUploadRes.dataUrl;
                        if (String(prod.photoUrl || '').indexOf('blob:') === 0) {
                            prod.photoUrl = pendingUploadRes.dataUrl;
                            logEntry.newUrl = pendingUploadRes.dataUrl;
                        }
                    } else if (pendingUploadRes && !pendingUploadRes.ok && !pendingUploadRes.offlineQueued) {
                        prod.photoUrl = prevUrlBeforeSave;
                        prod.photoFileId = prevFidBeforeSave;
                        state.sessionSavedBySku.delete(prod.sku);
                        state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it !== logEntry);
                        saveSavedOverridesNow();
                        invalidateLoadedPhotosCache();
                        renderSkuCategoryFilterRow();
                        renderSkuLocationFilterRow();
                        applySkuFiltersAndRender();
                        renderInboxGallery();
                        renderSelectedProductStage();
                        notifySplitPeerOfPhotoUpdate(prod.sku, prevUrlBeforeSave, prevFidBeforeSave, targetDestMeta.name);
                        if (pendingUploadRes.authRequired) {
                            window.lockFotosPortal();
                        } else {
                            showAssignFeedback('❌ ' + escapeHtml(cleanStr(pendingUploadRes.error) || 'Error al subir.'), false);
                        }
                        return;
                    }
                } catch (eWait) {}
            }

            const stillLocalId = String(activeFileId || '').indexOf('local_inb_') === 0;
            const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (stillLocalId || isOfflineNow) {
                enqueueFotosOfflineOutbox({
                    id: 'op_as_' + Date.now() + '_' + prod.sku,
                    type: 'assign_photo',
                    sku: prod.sku,
                    productName: prod.displayName,
                    categoria: prod.categoria,
                    tipo: prod.tipo,
                    modelo: prod.modelo || '',
                    proveedor: prod.proveedor || '',
                    driveFileId: activeFileId,
                    shortcutId: cleanStr(selPhoto.shortcutId),
                    fromLoaded: !!selPhoto.fromLoaded,
                    targetFolderId: targetFolderId,
                    queuedAt: Date.now()
                });
                showAssignFeedback('⚡ En cola offline: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
                return;
            }

            const res = await callWebAppPost('fotos_subir_assign', Object.assign({
                sku: prod.sku,
                productName: prod.displayName,
                categoria: prod.categoria,
                tipo: prod.tipo,
                modelo: prod.modelo || '',
                proveedor: prod.proveedor || '',
                driveFileId: activeFileId,
                shortcutId: cleanStr(selPhoto.shortcutId),
                fromLoaded: !!selPhoto.fromLoaded,
                targetFolderId: targetFolderId,
                skipListReturn: true
            }, buildOwnerAuthPayload()), 30000);

            if (!res || !res.ok) {
                if (res && res.rateLimited) {
                    _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                    setFotosLiveStatus('syncing', 'Sincronizando...');
                    enqueueFotosOfflineOutbox({
                        id: 'op_as_' + Date.now() + '_' + prod.sku,
                        type: 'assign_photo',
                        sku: prod.sku,
                        productName: prod.displayName,
                        categoria: prod.categoria,
                        tipo: prod.tipo,
                        modelo: prod.modelo || '',
                        proveedor: prod.proveedor || '',
                        driveFileId: activeFileId,
                        shortcutId: cleanStr(selPhoto.shortcutId),
                        fromLoaded: !!selPhoto.fromLoaded,
                        targetFolderId: targetFolderId,
                        queuedAt: Date.now()
                    });
                    showAssignFeedback('⏳ Sincronizando... en cola: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
                    return;
                }
                if (res && res.authRequired) {
                    window.lockFotosPortal();
                    return;
                }
                if (res && res.unavailable) {
                    enqueueFotosOfflineOutbox({
                        id: 'op_as_' + Date.now() + '_' + prod.sku,
                        type: 'assign_photo',
                        sku: prod.sku,
                        productName: prod.displayName,
                        categoria: prod.categoria,
                        tipo: prod.tipo,
                        modelo: prod.modelo || '',
                        proveedor: prod.proveedor || '',
                        driveFileId: activeFileId,
                        shortcutId: cleanStr(selPhoto.shortcutId),
                        fromLoaded: !!selPhoto.fromLoaded,
                        targetFolderId: targetFolderId,
                        queuedAt: Date.now()
                    });
                    showAssignFeedback('⚡ Sin red · en cola: <strong>' + escapeHtml(prod.sku) + '</strong>.', true);
                    return;
                }
                prod.photoUrl = prevUrlBeforeSave;
                prod.photoFileId = prevFidBeforeSave;
                state.sessionSavedBySku.delete(prod.sku);
                state.sessionSavedLogs = state.sessionSavedLogs.filter((it) => it !== logEntry);
                saveSavedOverridesNow();
                invalidateLoadedPhotosCache();
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
                notifySplitPeerOfPhotoUpdate(prod.sku, prevUrlBeforeSave, prevFidBeforeSave, targetDestMeta.name);
                showAssignFeedback('❌ ' + escapeHtml(cleanStr(res && res.error) || 'Error al guardar.'), false);
                return;
            }

            if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
            if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
            if (res.fileId) {
                prod.photoFileId = res.fileId;
                logEntry.fileId = res.fileId;
                state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || selPhoto.name);
            }
            const resolvedAssignUrl = cleanStr(res.newUrl || res.photoUrl) ||
                ((res.fileId || activeFileId) ? ('https://drive.google.com/file/d/' + (res.fileId || activeFileId) + '/view?usp=sharing') : '');
            if (resolvedAssignUrl) {
                prod.photoUrl = resolvedAssignUrl;
                logEntry.newUrl = resolvedAssignUrl;
                logEntry.localDataUrl = '';
            }
            if (res.fileName) {
                logEntry.fileName = res.fileName;
            }
            if (res.destFolderName) {
                prod.destFolderName = res.destFolderName;
                logEntry.destFolderName = res.destFolderName;
            }
            if (res.destFolderId) {
                prod.destFolderId = res.destFolderId;
                logEntry.destFolderUrl = 'https://drive.google.com/drive/folders/' + res.destFolderId;
            }
            if (res.rowNumber) {
                prod.rowNumber = res.rowNumber;
                logEntry.rowNumber = res.rowNumber;
            }
            if (res.productName && (!prod.colBName || prod.displayName === '—')) {
                prod.colBName = res.productName;
                prod.displayName = res.productName;
                logEntry.productName = res.productName;
            }

            notifySplitPeerOfPhotoUpdate(prod.sku, prod.photoUrl, prod.photoFileId, logEntry.destFolderName);
            recordRecentUploadedPhoto({
                fileId: prod.photoFileId || activeFileId,
                viewUrl: prod.photoUrl,
                fileName: logEntry.fileName || (selPhoto && selPhoto.name) || '',
                targetKey: prod.sku,
                targetLabel: prod.displayName || prod.colBName || prod.sku,
                targetKind: 'SKU',
                localDataUrl: '',
                destFolderName: logEntry.destFolderName || '',
                ts: Date.now()
            });
            saveSavedOverridesNow();
            invalidateLoadedPhotosCache();
            scheduleSaveFastCache();
            applySkuFiltersAndRender();
            renderInboxGallery();
            if (state.selectedSku === prod.sku) {
                renderSelectedProductStage();
            }
            notifyFotosInboxChanged('assign_photo');
            showAssignFeedback(
                '✅ Fila ' + escapeHtml(logEntry.rowNumber) + ' → <strong>' + escapeHtml(logEntry.destFolderName) + '</strong>.',
                true
            );
        } finally {
            state.assignInFlight = Math.max(0, state.assignInFlight - 1);
        }
    };

    function renderSessionHistoryLog() {
        // Historial inferior eliminado por solicitud del usuario
        return;
    }

    function upsertProductFromCotizadorPeer(skuRaw, meta) {
        const sku = cleanStr(skuRaw).toUpperCase().replace(/\s+/g, '');
        if (!sku) return null;
        const m = (meta && typeof meta === 'object') ? meta : null;
        const existing = state.productBySku.get(sku);

        if (existing) {
            if (m && Array.isArray(m.st)) {
                const stArr = normalizeStocksArray(m.st);
                const totals = computeStockTotals(stArr);
                const locMeta = buildActiveLocationsMeta(stArr);
                existing.st = stArr;
                existing.hasStocksLoaded = true;
                existing.totalBodegaPiso = totals.totalBodegaPiso;
                existing.lpptStock = totals.lpptStock;
                existing.locSummary = locMeta.locSummary;
                existing.locSearchTokens = locMeta.locSearchTokens;
                existing.inInv = true;
                if (m.pr) existing.precio = formatListPriceText(m.pr) || existing.precio;
                if (m.fe && m.fe !== 'Sin piezas solicitadas') existing.fe = cleanStr(m.fe);
            }
            return existing;
        }

        const displayName = (m && cleanStr(m.n)) || sku;
        const categoria = (m && cleanStr(m.c)) || '';
        const tipo = (m && cleanStr(m.tp)) || '';
        const modelo = (m && cleanStr(m.mo)) || '';
        const variante = (m && cleanStr(m.vr)) || '';
        const medidas = (m && cleanStr(m.m)) || '';
        const acabado = (m && cleanStr(m.acabado)) || '';
        const photoUrl = m ? cleanPhotoUrl(m.f) : '';
        const photoFid = extractDriveFileId(photoUrl);
        const dest = resolveCategoryDestFolderForProduct(categoria, tipo, displayName);
        const stArr = (m && Array.isArray(m.st)) ? normalizeStocksArray(m.st) : emptyFotosStocks();
        const totals = computeStockTotals(stArr);
        const locMeta = buildActiveLocationsMeta(stArr);
        const searchSkuNorm = normalizeSearchText(sku);
        const searchNameNorm = normalizeSearchText(
            displayName + ' ' + categoria + ' ' + tipo + ' ' + modelo + ' ' + variante + ' ' +
            medidas + ' ' + acabado + ' ' + dest.name + ' ' + locMeta.locSearchTokens
        );
        const item = {
            sku: sku,
            colBName: displayName === sku ? '' : displayName,
            displayName: displayName,
            photoUrl: photoUrl,
            photoFileId: photoFid,
            rowNumber: null,
            inSheet1: !!photoUrl,
            inInv: !!(m && Array.isArray(m.st)),
            categoria: categoria,
            tipo: tipo,
            modelo: modelo,
            variante: variante,
            tl: (m && cleanStr(m.tl)) || '',
            ct: (m && cleanStr(m.ct)) || '',
            md: (m && cleanStr(m.md)) || '',
            cm: (m && cleanStr(m.cm)) || '',
            proveedor: (m && cleanStr(m.p || m.proveedor)) || '',
            medidas: medidas,
            acabado: acabado,
            st: stArr,
            hasStocksLoaded: !!(m && Array.isArray(m.st)),
            totalBodegaPiso: totals.totalBodegaPiso,
            lpptStock: totals.lpptStock,
            locSummary: locMeta.locSummary,
            locSearchTokens: locMeta.locSearchTokens,
            precio: m ? formatListPriceText(m.pr) : '',
            fe: (m && m.fe && m.fe !== 'Sin piezas solicitadas') ? cleanStr(m.fe) : '',
            destFolderId: dest.id,
            destFolderName: dest.name,
            searchSkuNorm: searchSkuNorm,
            searchNameNorm: searchNameNorm,
            searchNorm: (searchSkuNorm + ' ' + searchNameNorm).trim()
        };
        state.products.unshift(item);
        state.productBySku.set(sku, item);
        if (typeof invalidateSkuSuggestionIndex === 'function') invalidateSkuSuggestionIndex();
        return item;
    }

    window.useNewManualSku = function (skuRaw) {
        const sku = cleanStr(skuRaw).toUpperCase().replace(/\s+/g, '');
        if (!sku) return;
        if (!state.productBySku.has(sku)) {
            upsertProductFromCotizadorPeer(sku, null);
        }
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();
        applySkuFiltersAndRender();
        window.selectSkuProduct(sku);
    };

    window.syncSkusNow = async function (querySkuOpt) {
        if (state.syncSkusInFlight) return;
        state.syncSkusInFlight = true;

        const btnHdr = document.getElementById('btnHeaderSyncSkus');
        const btnCard = document.getElementById('btnSyncSkusCard');
        const origHdr = btnHdr ? btnHdr.textContent : '↻ SKUs';
        const origCard = btnCard ? btnCard.textContent : '↻ SKUs';

        if (btnHdr) { btnHdr.disabled = true; btnHdr.textContent = '↻...'; }
        if (btnCard) { btnCard.disabled = true; btnCard.textContent = '↻...'; }
        hideAssignFeedback();

        try {
            const qSku = cleanStr(querySkuOpt || '').toUpperCase();
            let res = await callWebAppPost('fotos_sync_skus', Object.assign({
                querySku: qSku
            }, buildOwnerAuthPayload()), 40000);

            if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                res = await callWebAppPost('inv_erp_sync_now', buildOwnerAuthPayload(), 40000);
            }

            await loadSheetsCatalog();

            if (qSku && state.productBySku.has(qSku)) {
                window.selectSkuProduct(qSku);
            }

            const added1 = Number((res && (res.hoja1Added || res.hoja1SkusAdded)) || 0);
            const addedInv = Number((res && (res.invAdded || res.newSkusAdded)) || 0);
            const total1 = state.products.length;
            if (added1 > 0 || addedInv > 0) {
                showAssignFeedback('✅ SKUs actualizados (+' + Math.max(added1, addedInv) + ' nuevos · ' + total1.toLocaleString('es-MX') + ').', true);
            } else {
                showAssignFeedback('✅ SKUs al día (' + total1.toLocaleString('es-MX') + ').', true);
            }
        } catch (errSync) {
            showAssignFeedback('❌ ' + escapeHtml(errSync && errSync.message ? errSync.message : String(errSync)), false);
        } finally {
            state.syncSkusInFlight = false;
            if (btnHdr) { btnHdr.disabled = false; btnHdr.textContent = origHdr; }
            if (btnCard) { btnCard.disabled = false; btnCard.textContent = origCard; }
        }
    };

    window.refreshAllPhotoWorkspace = async function (manualRefresh) {
        if (!state.unlocked) return;
        const btnRef = document.getElementById('btnHeaderRefreshFotos');
        const origTxt = btnRef ? btnRef.textContent : '↻ Actualizar';
        if (btnRef) { btnRef.disabled = true; btnRef.textContent = '↻...'; }
        try {
            await flushFotosOfflineOutbox();
            const cacheAgeMs = _lastCatalogLoadedAtMs > 0 ? (Date.now() - _lastCatalogLoadedAtMs) : Infinity;
            const catalogIsWarm = Boolean(!manualRefresh && state.products.length > 0 && cacheAgeMs < 5 * 60 * 1000);
            const tasks = [
                window.refreshInboxOnly(false)
            ];
            if (!catalogIsWarm) {
                tasks.unshift(loadSheetsCatalog());
            }
            if (typeof syncVisualOverridesFromCloudInFotos === 'function') {
                tasks.push(syncVisualOverridesFromCloudInFotos(manualRefresh ? undefined : { silent: true }));
            }
            await Promise.all(tasks);
            if (manualRefresh) {
                const loadedCount = getLoadedPhotosList().length;
                showAssignFeedback(
                    '✅ ' + state.products.length.toLocaleString('es-MX') + ' SKUs · ' +
                    loadedCount.toLocaleString('es-MX') + ' cargadas · ' +
                    state.inboxFiles.length + ' bandeja.',
                    true
                );
            }
        } finally {
            if (btnRef) { btnRef.disabled = false; btnRef.textContent = origTxt; }
        }
    };

    window.reorganizeAndRepairFotosNow = async function () {
        if (!state.unlocked || state.repairInFlight) return;
        state.repairInFlight = true;
        const btn = document.getElementById('btnRepairReorganizeFotos');
        const origTxt = btn ? btn.textContent : '🔧 Reparar';
        if (btn) { btn.disabled = true; btn.textContent = '🔧 ...'; }
        showAssignFeedback('🔧 Reubicando fotos según Sheets y abriendo permisos públicos en Drive...', true);

        let totalChecked = 0;
        let totalMoved = 0;
        let totalPublicFixed = 0;
        let startIndex = 0;
        let lastRemaining = 0;
        let fallbackUsed = false;

        try {
            for (let batch = 0; batch < 80; batch++) {
                if (btn) btn.textContent = '🔧 ' + (batch + 1) + '...';
                const res = await callWebAppPost('fotos_reorganize_from_sheets', Object.assign({
                    startIndex: startIndex,
                    maxFiles: 60,
                    maxItems: 60,
                    repairPublic: batch === 0
                }, buildOwnerAuthPayload()), 55000);

                if (res && res.authRequired) {
                    window.lockFotosPortal();
                    return;
                }

                if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                    fallbackUsed = true;
                    const fbRes = await callWebAppPost('inv_repair_photo_permissions', buildOwnerAuthPayload(), 55000);
                    if (fbRes && fbRes.ok) {
                        totalPublicFixed += Number(fbRes.fixed || fbRes.updated || 0);
                        totalChecked += Number(fbRes.checked || fbRes.total || 0);
                    }
                    break;
                }

                if (!res || !res.ok) {
                    showAssignFeedback('❌ ' + escapeHtml(cleanStr(res && res.error) || 'No se pudo reparar/reubicar.'), false);
                    return;
                }

                totalChecked += Number(res.filesChecked != null ? res.filesChecked : (res.checked || 0));
                totalMoved += Number(res.filesMoved != null ? res.filesMoved : (res.moved || 0));
                totalPublicFixed += Number(
                    res.publicFixed != null
                        ? res.publicFixed
                        : ((Number(res.filesMadePublic) || 0) + (Number(res.foldersPublicUpdated) || 0) + (Number(res.visualOverridesPublic) || 0))
                );

                const remaining = Number(res.remaining || 0);
                lastRemaining = remaining;
                const nextIdx = Number(res.nextStartIndex != null ? res.nextStartIndex : (res.nextIndex || 0));
                if (remaining <= 0 || !nextIdx || nextIdx <= startIndex) {
                    lastRemaining = Math.max(0, remaining);
                    break;
                }
                startIndex = nextIdx;
            }

            await window.refreshAllPhotoWorkspace(false);
            if (fallbackUsed) {
                showAssignFeedback(
                    '✅ Permisos públicos reparados (' + totalPublicFixed + ' fotos). Publica el Apps Script nuevo para habilitar reubicación automática por lotes.',
                    true
                );
            } else {
                const remNote = lastRemaining > 0
                    ? (' · Quedan ' + lastRemaining + ' pendientes (toca 🔧 Reparar otra vez para continuar).')
                    : '.';
                showAssignFeedback(
                    '✅ ' + totalChecked + ' revisadas · ' + totalMoved + ' reubicadas · ' + totalPublicFixed + ' públicas' + remNote,
                    true
                );
            }
        } catch (errRep) {
            showAssignFeedback('❌ ' + escapeHtml(errRep && errRep.message ? errRep.message : String(errRep)), false);
        } finally {
            state.repairInFlight = false;
            if (btn) { btn.disabled = false; btn.textContent = origTxt; }
        }
    };

    const _fotosLightboxZoomCtrl = (window.CreataImg && typeof window.CreataImg.createFreeZoomController === 'function')
        ? window.CreataImg.createFreeZoomController({
            getStage: function () { return document.getElementById('photoLightboxStage'); },
            getImg: function () { return document.getElementById('photoLightboxImg'); },
            minScale: 1,
            maxScale: 4
        })
        : null;

    window.resetFotosLightboxZoom = function () {
        if (_fotosLightboxZoomCtrl) { _fotosLightboxZoomCtrl.reset(); return; }
        const img = document.getElementById('photoLightboxImg');
        if (img && img.style) img.style.transform = 'translate3d(0px,0px,0) scale(1)';
    };

    function bindFotosLightboxZoomOnce() {
        if (_fotosLightboxZoomCtrl) _fotosLightboxZoomCtrl.bindOnce();
    }

    let _fotosLightboxHdReqSeq = 0;

    window.openPhotoLightbox = function (url, optDriveId) {
        const clean = cleanStr(url);
        if (!clean) return;
        const box = document.getElementById('photoLightbox');
        const img = document.getElementById('photoLightboxImg');
        if (!box || !img) return;
        bindFotosLightboxZoomOnce();
        window.resetFotosLightboxZoom();
        const rawDriveId = cleanStr(optDriveId) || extractDriveFileId(clean);
        const safeDriveId = isLocalTempPhotoId(rawDriveId) ? '' : rawDriveId;
        const rev = (typeof extractDrivePhotoRevInFotos === 'function') ? extractDrivePhotoRevInFotos(clean) : '';
        const hdSeq = ++_fotosLightboxHdReqSeq;
        if (img.style) img.style.display = '';
        if (typeof img.removeAttribute === 'function') img.removeAttribute('data-fb-step');
        if (typeof img.setAttribute === 'function') img.setAttribute('data-drive-id', safeDriveId);
        try {
            const prevDash = (typeof box.querySelector === 'function') ? box.querySelector('.img-fallback-dash') : null;
            if (prevDash && prevDash.parentNode) prevDash.parentNode.removeChild(prevDash);
        } catch (eDash) {}
        img.onerror = function () {
            if (typeof window.handlePhotoImgError === 'function') window.handlePhotoImgError(img);
        };
        img.src = clean;
        box.classList.remove('hidden');
        state.lightboxOpen = true;
        state.lightboxUrl = clean.indexOf('data:') === 0 ? '' : clean;
        // Carga progresiva optimizada (=w1280 móvil / =w1600 escritorio) sin descargar originales de 14+ MB (=s0)
        if (safeDriveId && typeof Image === 'function') {
            const revQ = rev ? ('?v=' + encodeURIComponent(rev)) : '';
            const isSmallViewport = typeof window !== 'undefined' && Number(window.innerWidth || 0) > 0 && Number(window.innerWidth) <= 768;
            const hdUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(safeDriveId) + (isSmallViewport ? '=w1280' : '=w1600') + revQ;
            const hdAltUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(safeDriveId) + '=w1000' + revQ;
            const tryUpgradeHd = function (targetUrl, fallbackUrl) {
                const loader = new Image();
                loader.referrerPolicy = 'no-referrer';
                loader.onload = function () {
                    if (hdSeq !== _fotosLightboxHdReqSeq || !state.lightboxOpen) return;
                    if (img.getAttribute('data-drive-id') !== safeDriveId) return;
                    img.src = targetUrl;
                };
                loader.onerror = function () {
                    if (fallbackUrl && hdSeq === _fotosLightboxHdReqSeq && state.lightboxOpen) {
                        tryUpgradeHd(fallbackUrl, '');
                    }
                };
                loader.src = targetUrl;
            };
            tryUpgradeHd(hdUrl, hdAltUrl);
        }
        saveFotosUiCheckpointNow();
        syncFotosBackNav('lightbox');
    };

    window.closePhotoLightbox = function () {
        _fotosLightboxHdReqSeq++;
        const box = document.getElementById('photoLightbox');
        const img = document.getElementById('photoLightboxImg');
        if (box) {
            box.classList.add('hidden');
            try {
                const prevDash = (typeof box.querySelector === 'function') ? box.querySelector('.img-fallback-dash') : null;
                if (prevDash && prevDash.parentNode) prevDash.parentNode.removeChild(prevDash);
            } catch (eDash) {}
        }
        window.resetFotosLightboxZoom();
        if (img) {
            img.onerror = null;
            if (img.style) img.style.display = '';
            if (typeof img.removeAttribute === 'function') img.removeAttribute('data-fb-step');
            if (typeof img.setAttribute === 'function') img.setAttribute('data-drive-id', '');
            img.src = '';
        }
        state.lightboxOpen = false;
        if (state.lightboxUrl) {
            state.lightboxUrl = '';
            saveFotosUiCheckpointNow();
        }
    };

    // =========================================================================
    // PERSISTENCIA ("DÓNDE ME QUEDÉ") + INDEXEDDB + COLA OFFLINE DE FOTOS
    // =========================================================================
    function openFotosOfflineIdb() {
        return new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') { resolve(null); return; }
            try {
                const req = indexedDB.open(FOTOS_OFFLINE_IDB_NAME, 1);
                req.onupgradeneeded = function (ev) {
                    const db = ev.target.result;
                    if (!db.objectStoreNames.contains(FOTOS_OFFLINE_IDB_STORE)) {
                        db.createObjectStore(FOTOS_OFFLINE_IDB_STORE, { keyPath: 'id' });
                    }
                };
                req.onsuccess = function (ev) { resolve(ev.target.result); };
                req.onerror = function () { resolve(null); };
            } catch (e) {
                resolve(null);
            }
        });
    }

    async function putOfflinePhotoBlobIdb(recordOrId, optDataUrl, optFileName) {
        let record = recordOrId;
        if (typeof recordOrId === 'string') {
            record = {
                id: recordOrId,
                dataUrl: String(optDataUrl || ''),
                fileName: String(optFileName || 'foto.jpg'),
                sizeBytes: String(optDataUrl || '').length,
                createdAt: Date.now()
            };
        }
        const db = await openFotosOfflineIdb();
        if (!db || !record || !record.id) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(FOTOS_OFFLINE_IDB_STORE, 'readwrite');
                tx.objectStore(FOTOS_OFFLINE_IDB_STORE).put(record);
                tx.oncomplete = () => { db.close(); resolve(true); };
                tx.onerror = () => { db.close(); resolve(false); };
            } catch (e) {
                try { db.close(); } catch (e2) {}
                resolve(false);
            }
        });
    }

    async function getOfflinePhotoBlobIdb(id) {
        const db = await openFotosOfflineIdb();
        if (!db || !id) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(FOTOS_OFFLINE_IDB_STORE, 'readonly');
                const req = tx.objectStore(FOTOS_OFFLINE_IDB_STORE).get(id);
                req.onsuccess = () => { db.close(); resolve(req.result || null); };
                req.onerror = () => { db.close(); resolve(null); };
            } catch (e) {
                try { db.close(); } catch (e2) {}
                resolve(null);
            }
        });
    }

    async function deleteOfflinePhotoBlobIdb(id) {
        const db = await openFotosOfflineIdb();
        if (!db || !id) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(FOTOS_OFFLINE_IDB_STORE, 'readwrite');
                tx.objectStore(FOTOS_OFFLINE_IDB_STORE).delete(id);
                tx.oncomplete = () => { db.close(); resolve(true); };
                tx.onerror = () => { db.close(); resolve(false); };
            } catch (e) {
                try { db.close(); } catch (e2) {}
                resolve(false);
            }
        });
    }

    async function getAllOfflinePhotoBlobsIdb() {
        const db = await openFotosOfflineIdb();
        if (!db) return [];
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(FOTOS_OFFLINE_IDB_STORE, 'readonly');
                const req = tx.objectStore(FOTOS_OFFLINE_IDB_STORE).getAll();
                req.onsuccess = () => { db.close(); resolve(Array.isArray(req.result) ? req.result : []); };
                req.onerror = () => { db.close(); resolve([]); };
            } catch (e) {
                try { db.close(); } catch (e2) {}
                resolve([]);
            }
        });
    }

    function readFotosOfflineOutbox() {
        try {
            const raw = localStorage.getItem(FOTOS_OFFLINE_OUTBOX_STORAGE);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function updateOfflineSyncBanner() {
        const bar = document.getElementById('offlineSyncStatusBar');
        const txt = document.getElementById('offlineSyncStatusText');
        const btn = document.getElementById('btnOfflineSyncNow');
        if (!bar || !txt) return;
        const isOff = typeof navigator !== 'undefined' && navigator.onLine === false;
        const queueLen = readFotosOfflineOutbox().length;
        if (!isOff && queueLen === 0) {
            bar.classList.add('hidden');
            bar.classList.remove('is-online-pending');
            if (btn) btn.classList.add('hidden');
            return;
        }
        bar.classList.remove('hidden');
        if (isOff) {
            bar.classList.remove('is-online-pending');
            txt.textContent = queueLen > 0
                ? ('📡 Sin conexión · ' + queueLen + ' foto(s) guardada(s) en teléfono para subir al volver la señal')
                : '📡 Sin conexión · Puedes seguir subiendo fotos (se guardan en tu teléfono)';
            if (btn) btn.classList.add('hidden');
        } else {
            bar.classList.add('is-online-pending');
            txt.textContent = _fotosFlushingOutbox
                ? ('⏳ Subiendo ' + queueLen + ' foto(s) guardada(s) en teléfono...')
                : ('⏳ ' + queueLen + ' foto(s) pendiente(s) en teléfono lista(s) para sincronizar');
            if (btn) {
                btn.classList.toggle('hidden', !!_fotosFlushingOutbox);
                btn.disabled = !!_fotosFlushingOutbox;
            }
        }
    }

    function writeFotosOfflineOutbox(arr) {
        try {
            localStorage.setItem(FOTOS_OFFLINE_OUTBOX_STORAGE, JSON.stringify((arr || []).slice(-120)));
        } catch (e) {}
        updateOfflineSyncBanner();
    }

    function enqueueFotosOfflineOutbox(entry) {
        if (!entry) return;
        if (!entry.id) {
            entry.id = 'op_f_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        }
        const q = readFotosOfflineOutbox();
        if (entry.type === 'visual_override_upload' && entry.overrideKey) {
            for (let i = q.length - 1; i >= 0; i--) {
                if (q[i] && q[i].type === 'visual_override_upload' && q[i].overrideKey === entry.overrideKey) {
                    if (q[i].localFileId && q[i].localFileId !== entry.localFileId) {
                        deleteOfflinePhotoBlobIdb(q[i].localFileId);
                    }
                    q.splice(i, 1);
                }
            }
        } else if (entry.type === 'direct_upload_assign' && entry.sku) {
            for (let i = q.length - 1; i >= 0; i--) {
                if (q[i] && q[i].type === 'direct_upload_assign' && q[i].sku === entry.sku) {
                    if (q[i].localFileId && q[i].localFileId !== entry.localFileId) {
                        deleteOfflinePhotoBlobIdb(q[i].localFileId);
                    }
                    q.splice(i, 1);
                }
            }
        }
        q.push(entry);
        writeFotosOfflineOutbox(q);
    }

    function removeOutboxEntriesForLocalFileId(localId) {
        const q = readFotosOfflineOutbox().filter((it) => {
            if (!it) return false;
            if (it.localFileId === localId || it.driveFileId === localId) return false;
            return true;
        });
        writeFotosOfflineOutbox(q);
    }

    async function hydrateOfflinePendingPhotos() {
        updateOfflineSyncBanner();
        try {
            const blobs = await getAllOfflinePhotoBlobsIdb();
            if (!blobs.length) return;
            const blobById = new Map(blobs.map((b) => [b.id, b]));
            let changed = false;
            let visualChanged = false;

            const queue = readFotosOfflineOutbox();
            const assignedLocalIds = new Set(
                queue
                    .filter((it) => it && (it.type === 'assign_photo' || it.type === 'direct_upload_assign' || it.type === 'visual_override_upload'))
                    .map((it) => it.driveFileId || it.localFileId)
            );

            for (let i = 0; i < blobs.length; i++) {
                const b = blobs[i];
                if (!b || !b.id || !b.dataUrl) continue;
                const isDirectBlob = String(b.id).indexOf('local_dir_') === 0 || String(b.id).indexOf('local_vis_') === 0;
                if (!isDirectBlob && !assignedLocalIds.has(b.id) && !state.inboxFiles.some((f) => f.id === b.id)) {
                    const isDocBlob = b.kind === 'document' || isDocumentInboxItem({ name: b.fileName, mimeType: b.mimeType, ext: b.ext, kind: b.kind });
                    const localItem = enrichInboxFileItem({
                        id: b.id,
                        name: b.fileName || (isDocBlob ? 'Documento pendiente' : 'Foto pendiente'),
                        mimeType: b.mimeType || '',
                        kind: isDocBlob ? 'document' : 'image',
                        ext: b.ext || '',
                        sizeBytes: b.sizeBytes || 0,
                        updatedAt: new Date(b.createdAt || Date.now()).toISOString(),
                        viewUrl: isDocBlob ? '' : b.dataUrl,
                        url: isDocBlob ? '' : b.dataUrl,
                        localDataUrl: isDocBlob ? '' : b.dataUrl,
                        isOfflinePending: true
                    });
                    state.rawInboxFromDrive.unshift(localItem);
                    state.inboxFiles.unshift(localItem);
                    changed = true;
                }
            }

            state.inboxFiles.forEach((f) => {
                if (f && String(f.id || '').indexOf('local_inb_') === 0 && !isDocumentInboxItem(f) && !f.localDataUrl && blobById.has(f.id)) {
                    const b = blobById.get(f.id);
                    f.localDataUrl = b.dataUrl;
                    f.viewUrl = b.dataUrl;
                    changed = true;
                }
            });

            state.sessionSavedLogs.forEach((log) => {
                const isLocalLog = log && (String(log.fileId || '').indexOf('local_inb_') === 0 || String(log.fileId || '').indexOf('local_dir_') === 0);
                if (isLocalLog && !log.localDataUrl && blobById.has(log.fileId)) {
                    const b = blobById.get(log.fileId);
                    log.localDataUrl = b.dataUrl;
                    log.newUrl = b.dataUrl;
                    const prod = state.productBySku.get(log.sku);
                    if (prod && (prod.photoFileId === log.fileId || !prod.photoUrl)) {
                        prod.photoUrl = b.dataUrl;
                        prod.photoFileId = log.fileId;
                    }
                    changed = true;
                }
            });

            // Rehidratar también Portadas y Telas pendientes guardadas en IndexedDB sin red
            queue.forEach((entry) => {
                if (!entry || entry.type !== 'visual_override_upload' || !entry.overrideKey) return;
                const ovKey = String(entry.overrideKey).trim().toUpperCase();
                const b = (entry.localFileId && blobById.get(entry.localFileId)) ||
                    (entry.sourceInboxFileId && blobById.get(entry.sourceInboxFileId)) || null;
                const previewUrl = (b && b.dataUrl) || entry.directUrl || '';
                if (!previewUrl) return;
                const cur = visualState.overridesMap[ovKey];
                if (!cur || !cur.note || isLocalTempPhotoId(cur.note)) {
                    visualState.overridesMap[ovKey] = {
                        sku: ovKey,
                        status: 'VISIBLE',
                        name: cleanStr(entry.label || ovKey).slice(0, 140),
                        category: entry.categoryTag || (ovKey.indexOf('VFAB:') === 0 ? 'FABRIC_SWATCH' : (ovKey.indexOf('VWOD:') === 0 ? 'WOOD_SWATCH' : 'VISUAL_COVER')),
                        price: null,
                        note: previewUrl,
                        localFileId: entry.localFileId || '',
                        updatedBy: OWNER_EMAIL,
                        updatedAt: new Date(entry.queuedAt || Date.now()).toLocaleString('es-MX')
                    };
                    visualChanged = true;
                }
            });

            if (state.selectedPhotoItem && String(state.selectedPhotoItem.id || '').indexOf('local_inb_') === 0 && !state.selectedPhotoItem.localDataUrl) {
                const b = blobById.get(state.selectedPhotoItem.id);
                if (b && b.dataUrl) {
                    state.selectedPhotoItem.localDataUrl = b.dataUrl;
                    state.selectedPhotoItem.viewUrl = b.dataUrl;
                    changed = true;
                }
            }

            if ((changed || visualChanged) && state.unlocked) {
                invalidateLoadedPhotosCache();
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
                if (visualChanged) {
                    renderVisualTargetsList();
                    renderVisualTargetStage();
                }
            }
        } catch (e) {}
    }



    async function flushFotosOfflineOutbox() {
        updateOfflineSyncBanner();
        if (_fotosFlushingOutbox || !state.unlocked) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (Date.now() < _inboxRateLimitBackoffUntilMs) return;
        const initialQueue = readFotosOfflineOutbox();
        if (!initialQueue.length) return;

        let normalizedIds = false;
        for (let k = 0; k < initialQueue.length; k++) {
            if (initialQueue[k] && !initialQueue[k].id) {
                initialQueue[k].id = 'op_leg_' + Date.now() + '_' + k + '_' + Math.random().toString(36).slice(2, 6);
                normalizedIds = true;
            }
        }
        if (normalizedIds) writeFotosOfflineOutbox(initialQueue);

        _fotosFlushingOutbox = true;
        updateOfflineSyncBanner();
        try {
            const localToRealId = {};
            const droppedLocalUploadIds = new Set();
            const processedIds = new Set();
            let syncedAny = false;
            let syncedVisualAny = false;

            const removeLiveEntryById = function (entryId) {
                const next = readFotosOfflineOutbox().filter((it) => it && it.id !== entryId);
                writeFotosOfflineOutbox(next);
                return next;
            };

            const updateLiveEntryById = function (entryId, patchFn) {
                const cur = readFotosOfflineOutbox();
                let mutated = false;
                for (let idx = 0; idx < cur.length; idx++) {
                    if (cur[idx] && cur[idx].id === entryId) {
                        patchFn(cur[idx]);
                        mutated = true;
                    }
                }
                if (mutated) writeFotosOfflineOutbox(cur);
                return mutated;
            };

            const isLocalBlobStillReferenced = function (localId) {
                if (!localId) return false;
                return readFotosOfflineOutbox().some((it) => it && (
                    it.localFileId === localId ||
                    it.driveFileId === localId ||
                    it.sourceInboxFileId === localId
                ));
            };

            const deleteBlobIfUnreferenced = async function (localId) {
                if (localId && !isLocalBlobStillReferenced(localId)) {
                    await deleteOfflinePhotoBlobIdb(localId);
                }
            };

            const upgradeLocalIdInLiveOutbox = function (localId, realId, completedEntryId) {
                const cur = readFotosOfflineOutbox().filter((it) => it && it.id !== completedEntryId);
                for (let idx = 0; idx < cur.length; idx++) {
                    const it = cur[idx];
                    if (!it) continue;
                    if (it.type === 'assign_photo' && it.driveFileId === localId) {
                        it.driveFileId = realId;
                    } else if (it.type === 'visual_override_upload' && it.sourceInboxFileId === localId) {
                        it.sourceInboxFileId = realId;
                    }
                }
                writeFotosOfflineOutbox(cur);
                return cur;
            };

            const dropFailedLocalUploadInLiveOutbox = function (localId, failedEntryId) {
                const cur = readFotosOfflineOutbox().filter((it) => {
                    if (!it || it.id === failedEntryId) return false;
                    if (localId && it.type === 'assign_photo' && it.driveFileId === localId) return false;
                    return true;
                });
                writeFotosOfflineOutbox(cur);
                return cur;
            };

            const reportStalledOutboxEntry = function (stalledEntry, errTxt) {
                if (!stalledEntry || Number(stalledEntry.retryCount) !== 3 || stalledEntry._stalledAlertSent) return;
                stalledEntry._stalledAlertSent = true;
                try {
                    callWebAppPost('inv_log_event', Object.assign({
                        classification: 'ALERTA TÉCNICA',
                        module: 'fotos-productos-app.js · Cola Offline',
                        event: 'COLA SIN CONEXIÓN ATORADA EN SUBIDA DE FOTOS',
                        status: '⚠️ ALERTA',
                        ref: cleanStr(stalledEntry.sku || stalledEntry.overrideKey || stalledEntry.fileName || stalledEntry.id),
                        detail: 'Archivo pendiente tras 3 reintentos (' + cleanStr(stalledEntry.fileName || stalledEntry.type) + '): ' + cleanStr(errTxt || 'sin respuesta'),
                        analysis: 'Alerta normal N3: foto guardada en IndexedDB pendiente de sincronizar con Google Drive.'
                    }, buildOwnerAuthPayload()), 9000).catch(function () {});
                } catch (eN3) {}
            };

            while (true) {
                const liveQueue = readFotosOfflineOutbox();
                let entry = null;
                let assignedNewId = false;
                for (let qIdx = 0; qIdx < liveQueue.length; qIdx++) {
                    const cand = liveQueue[qIdx];
                    if (!cand) continue;
                    if (!cand.id) {
                        cand.id = 'op_leg_' + Date.now() + '_' + qIdx + '_' + Math.random().toString(36).slice(2, 6);
                        assignedNewId = true;
                    }
                    if (!processedIds.has(cand.id)) {
                        entry = cand;
                        break;
                    }
                }
                if (assignedNewId) writeFotosOfflineOutbox(liveQueue);
                if (!entry) break;
                processedIds.add(entry.id);

                if (entry.type === 'direct_upload_assign') {
                    const blobRec = await getOfflinePhotoBlobIdb(entry.localFileId);
                    if (!blobRec || !blobRec.dataUrl) {
                        removeLiveEntryById(entry.id);
                        await deleteBlobIfUnreferenced(entry.localFileId);
                        continue;
                    }
                    let res = await callWebAppPost('fotos_direct_upload_assign', Object.assign({
                        sku: entry.sku,
                        fileName: entry.fileName || blobRec.fileName || 'foto.jpg',
                        dataUrl: blobRec.dataUrl,
                        productName: entry.productName,
                        categoria: entry.categoria,
                        tipo: entry.tipo,
                        targetFolderId: entry.targetFolderId
                    }, buildOwnerAuthPayload()), 45000);

                    if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                        const upRes = await callWebAppPost('fotos_subir_upload_inbox', Object.assign({
                            fileName: entry.fileName || blobRec.fileName || 'foto.jpg',
                            dataUrl: blobRec.dataUrl,
                            skipListReturn: true
                        }, buildOwnerAuthPayload()), 45000);
                        if (upRes && upRes.ok && upRes.file && upRes.file.id) {
                            res = await callWebAppPost('fotos_subir_assign', Object.assign({
                                sku: entry.sku,
                                productName: entry.productName,
                                categoria: entry.categoria,
                                tipo: entry.tipo,
                                driveFileId: upRes.file.id,
                                fromLoaded: false,
                                targetFolderId: entry.targetFolderId,
                                skipListReturn: true
                            }, buildOwnerAuthPayload()), 30000);
                        } else {
                            res = upRes;
                        }
                    }

                    if (res && res.ok) {
                        syncedAny = true;
                        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
                        removeLiveEntryById(entry.id);
                        await deleteBlobIfUnreferenced(entry.localFileId);
                        const prod = state.productBySku.get(entry.sku);
                        const saved = state.sessionSavedBySku.get(entry.sku);
                        if (prod) {
                            if (res.newUrl) prod.photoUrl = res.newUrl;
                            if (res.fileId) prod.photoFileId = res.fileId;
                            if (res.rowNumber) prod.rowNumber = res.rowNumber;
                            if (res.destFolderName) prod.destFolderName = res.destFolderName;
                            if (res.destFolderId) prod.destFolderId = res.destFolderId;
                        }
                        if (saved) {
                            if (res.newUrl) saved.newUrl = res.newUrl;
                            if (res.fileId) saved.fileId = res.fileId;
                            if (res.rowNumber) saved.rowNumber = res.rowNumber;
                            if (res.destFolderName) saved.destFolderName = res.destFolderName;
                            if (res.fileName) saved.fileName = res.fileName;
                        }
                        if (res.fileId) {
                            state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || entry.fileName);
                        }
                        if (entry.sku && (res.newUrl || (prod && prod.photoUrl))) {
                            notifySplitPeerOfPhotoUpdate(
                                entry.sku,
                                res.newUrl || (prod && prod.photoUrl) || '',
                                res.fileId || (prod && prod.photoFileId) || '',
                                (res.destFolderName || (prod && prod.destFolderName) || '')
                            );
                        }
                    } else if (res && res.rateLimited) {
                        _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                        break;
                    } else if (res && res.authRequired) {
                        window.lockFotosPortal();
                        setGateMessage('Ingresa tu contraseña para subir las fotos pendientes.', 'warn');
                        break;
                    } else if (!res || res.unavailable || res.retryable) {
                        break;
                    } else {
                        entry.retryCount = (Number(entry.retryCount) || 0) + 1;
                        entry.lastError = cleanStr(res && res.error);
                        reportStalledOutboxEntry(entry, entry.lastError);
                        if (entry.retryCount < 10) {
                            updateLiveEntryById(entry.id, (it) => {
                                it.retryCount = entry.retryCount;
                                it.lastError = entry.lastError;
                                it._stalledAlertSent = entry._stalledAlertSent;
                            });
                        } else {
                            removeLiveEntryById(entry.id);
                            await deleteBlobIfUnreferenced(entry.localFileId);
                        }
                    }
                } else if (entry.type === 'visual_override_upload') {
                    const ovKey = String(entry.overrideKey || '').trim().toUpperCase();
                    if (!ovKey) {
                        removeLiveEntryById(entry.id);
                        continue;
                    }
                    const isFabric = entry.categoryTag === 'FABRIC_SWATCH' || ovKey.indexOf('VFAB:') === 0;
                    const isWood = entry.categoryTag === 'WOOD_SWATCH' || ovKey.indexOf('VWOD:') === 0;
                    const label = cleanStr(entry.label || ovKey);
                    const categoryTag = entry.categoryTag || (isFabric ? 'FABRIC_SWATCH' : (isWood ? 'WOOD_SWATCH' : 'VISUAL_COVER'));
                    const blobRec = entry.localFileId ? await getOfflinePhotoBlobIdb(entry.localFileId) : null;
                    const dataUrl = (blobRec && blobRec.dataUrl) || cleanStr(entry.dataUrl);
                    const directUrl = cleanStr(entry.directUrl);
                    const resolvedInboxId = entry.sourceInboxFileId ? (localToRealId[entry.sourceInboxFileId] || entry.sourceInboxFileId) : '';
                    if (!dataUrl && !directUrl && (!resolvedInboxId || droppedLocalUploadIds.has(resolvedInboxId))) {
                        removeLiveEntryById(entry.id);
                        await deleteBlobIfUnreferenced(entry.localFileId);
                        continue;
                    }
                    const auth = buildOwnerAuthPayload();
                    let res = null;
                    if (directUrl && !dataUrl && !resolvedInboxId) {
                        res = await callWebAppPost('inv_product_override_save', Object.assign({
                            sku: ovKey,
                            op: 'RESTORE',
                            name: label.slice(0, 140),
                            category: categoryTag,
                            price: '',
                            note: directUrl
                        }, auth), 25000);
                        if (res && res.ok) {
                            res = { ok: true, driveUrl: directUrl, override: res.override };
                        }
                    } else {
                        res = await callWebAppPost('fotos_upload_visual_override', Object.assign({
                            overrideKey: ovKey,
                            kind: isFabric ? 'fabric' : (isWood ? 'wood' : 'cover'),
                            label: label,
                            categoryTag: categoryTag,
                            fileName: cleanStr(entry.fileName || (blobRec && blobRec.fileName) || 'foto.jpg'),
                            sourceInboxFileId: /^local_/i.test(resolvedInboxId) ? '' : resolvedInboxId,
                            shortcutId: cleanStr(entry.shortcutId),
                            fromLoaded: !!entry.fromLoaded,
                            dataUrl: dataUrl || ''
                        }, auth), 45000);

                        if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                            let finalUrl = directUrl;
                            let fidFb = '';
                            if (!finalUrl && dataUrl) {
                                const upRes = await callWebAppPost('inv_upload_product_photo', Object.assign({
                                    advisorName: 'Kevin Reyna',
                                    sku: ovKey,
                                    fileName: cleanStr(entry.fileName || (blobRec && blobRec.fileName) || 'foto.jpg'),
                                    productName: (isFabric ? 'TELA ' : (isWood ? 'MADERA ' : 'PORTADA ')) + label,
                                    categoria: isFabric ? 'TELAS' : (isWood ? 'MADERAS' : 'SALAS'),
                                    tipo: isFabric ? 'TELA' : (isWood ? 'MADERA' : 'PORTADA'),
                                    targetFolderId: VISUAL_UPLOAD_DRIVE_FOLDER_ID,
                                    driveOnly: true,
                                    skipSheetWrite: true,
                                    skipCategoryCopy: true,
                                    dataUrl: dataUrl
                                }, auth), 40000);
                                fidFb = cleanStr((upRes && upRes.fileId) || (upRes && upRes.driveUrl && extractDriveFileId(upRes.driveUrl)));
                                finalUrl = cleanStr(upRes && upRes.driveUrl) || (fidFb ? ('https://drive.google.com/file/d/' + fidFb + '/view?usp=sharing') : '');
                            }
                            if (finalUrl) {
                                const saveRes = await callWebAppPost('inv_product_override_save', Object.assign({
                                    sku: ovKey,
                                    op: 'RESTORE',
                                    name: label.slice(0, 140),
                                    category: categoryTag,
                                    price: '',
                                    note: finalUrl
                                }, auth), 25000);
                                res = (saveRes && saveRes.ok) ? { ok: true, driveUrl: finalUrl, fileId: fidFb, override: saveRes.override } : saveRes;
                            }
                        }
                    }

                    if (res && res.ok) {
                        syncedAny = true;
                        syncedVisualAny = true;
                        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
                        removeLiveEntryById(entry.id);
                        await deleteBlobIfUnreferenced(entry.localFileId);
                        const finalDriveUrl = cleanStr(res.driveUrl || res.newUrl || directUrl);
                        const finalOverride = res.override || {
                            sku: ovKey,
                            status: 'VISIBLE',
                            name: label.slice(0, 140),
                            category: categoryTag,
                            price: null,
                            note: finalDriveUrl || dataUrl,
                            updatedBy: OWNER_EMAIL,
                            updatedAt: new Date().toLocaleString('es-MX')
                        };
                        visualState.overridesMap[ovKey] = finalOverride;
                        if (res.fileId) {
                            state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || entry.fileName);
                        }
                        saveVisualOverridesToLocalStorage();
                        broadcastVisualOverrideUpdateToCotizador(ovKey, finalOverride, false);
                    } else if (res && res.rateLimited) {
                        _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                        break;
                    } else if (res && res.authRequired) {
                        window.lockFotosPortal();
                        setGateMessage('Ingresa tu contraseña para subir las fotos pendientes.', 'warn');
                        break;
                    } else if (!res || res.unavailable || res.retryable) {
                        break;
                    } else {
                        entry.retryCount = (Number(entry.retryCount) || 0) + 1;
                        entry.lastError = cleanStr(res && res.error);
                        reportStalledOutboxEntry(entry, entry.lastError);
                        if (entry.retryCount < 10) {
                            updateLiveEntryById(entry.id, (it) => {
                                it.retryCount = entry.retryCount;
                                it.lastError = entry.lastError;
                                it._stalledAlertSent = entry._stalledAlertSent;
                            });
                        } else {
                            removeLiveEntryById(entry.id);
                            await deleteBlobIfUnreferenced(entry.localFileId);
                        }
                    }
                } else if (entry.type === 'upload_inbox') {
                    const blobRec = await getOfflinePhotoBlobIdb(entry.localFileId);
                    if (!blobRec || !blobRec.dataUrl) {
                        if (entry.localFileId) {
                            droppedLocalUploadIds.add(entry.localFileId);
                            dropFailedLocalUploadInLiveOutbox(entry.localFileId, entry.id);
                            await deleteBlobIfUnreferenced(entry.localFileId);
                        } else {
                            removeLiveEntryById(entry.id);
                        }
                        continue;
                    }
                    const isDocEntry = entry.kind === 'document' || blobRec.kind === 'document' || isDocumentInboxItem({ name: entry.fileName || blobRec.fileName, mimeType: entry.mimeType || blobRec.mimeType });
                    const res = await callWebAppPost('fotos_subir_upload_inbox', Object.assign({
                        fileName: entry.fileName || blobRec.fileName || 'foto.jpg',
                        mimeType: entry.mimeType || blobRec.mimeType || '',
                        kind: isDocEntry ? 'document' : 'image',
                        dataUrl: blobRec.dataUrl,
                        deviceId: getFotosPresenceDeviceId(),
                        skipListReturn: true
                    }, buildOwnerAuthPayload()), 30000);

                    if (res && res.ok && res.file && res.file.id) {
                        const realId = res.file.id;
                        localToRealId[entry.localFileId] = realId;
                        syncedAny = true;
                        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);

                        upgradeLocalIdInLiveOutbox(entry.localFileId, realId, entry.id);
                        await deleteBlobIfUnreferenced(entry.localFileId);

                        state.rawInboxFromDrive = state.rawInboxFromDrive.map((f) => {
                            if (f && f.id === entry.localFileId) {
                                return enrichInboxFileItem(Object.assign({}, res.file, { localDataUrl: isDocEntry ? '' : blobRec.dataUrl }));
                            }
                            return f;
                        });
                        state.inboxFiles = state.inboxFiles.map((f) => {
                            if (f && f.id === entry.localFileId) {
                                return enrichInboxFileItem(Object.assign({}, res.file, { localDataUrl: isDocEntry ? '' : blobRec.dataUrl }));
                            }
                            return f;
                        });
                        if (state.selectedInboxFileId === entry.localFileId) {
                            state.selectedInboxFileId = realId;
                        }
                        if (state.selectedPhotoItem && state.selectedPhotoItem.id === entry.localFileId) {
                            state.selectedPhotoItem.id = realId;
                            state.selectedPhotoItem.viewUrl = res.file.viewUrl || ('https://drive.google.com/file/d/' + realId + '/view?usp=sharing');
                        }
                    } else if (res && res.rateLimited) {
                        _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                        break;
                    } else if (res && res.authRequired) {
                        window.lockFotosPortal();
                        setGateMessage('Ingresa tu contraseña para subir las fotos pendientes.', 'warn');
                        break;
                    } else if (!res || res.unavailable || res.retryable) {
                        break;
                    } else {
                        entry.retryCount = (Number(entry.retryCount) || 0) + 1;
                        entry.lastError = cleanStr(res && res.error);
                        reportStalledOutboxEntry(entry, entry.lastError);
                        if (entry.retryCount < 10) {
                            updateLiveEntryById(entry.id, (it) => {
                                it.retryCount = entry.retryCount;
                                it.lastError = entry.lastError;
                                it._stalledAlertSent = entry._stalledAlertSent;
                            });
                        } else if (entry.localFileId) {
                            droppedLocalUploadIds.add(entry.localFileId);
                            dropFailedLocalUploadInLiveOutbox(entry.localFileId, entry.id);
                            await deleteBlobIfUnreferenced(entry.localFileId);
                            state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f && f.id !== entry.localFileId);
                            state.inboxFiles = state.inboxFiles.filter((f) => f && f.id !== entry.localFileId);
                        } else {
                            removeLiveEntryById(entry.id);
                        }
                    }
                } else if (entry.type === 'assign_photo') {
                    const resolvedFid = localToRealId[entry.driveFileId] || entry.driveFileId;
                    if (String(resolvedFid || '').indexOf('local_inb_') === 0) {
                        if (droppedLocalUploadIds.has(resolvedFid)) {
                            removeLiveEntryById(entry.id);
                            await deleteBlobIfUnreferenced(resolvedFid);
                            continue;
                        }
                        const hasMatchingUpload = readFotosOfflineOutbox().some((r) => r && r.type === 'upload_inbox' && r.localFileId === resolvedFid);
                        if (!hasMatchingUpload) {
                            removeLiveEntryById(entry.id);
                            await deleteBlobIfUnreferenced(resolvedFid);
                            continue;
                        }
                        continue;
                    }
                    const res = await callWebAppPost('fotos_subir_assign', Object.assign({
                        sku: entry.sku,
                        productName: entry.productName,
                        categoria: entry.categoria,
                        tipo: entry.tipo,
                        driveFileId: resolvedFid,
                        shortcutId: cleanStr(entry.shortcutId),
                        fromLoaded: !!entry.fromLoaded,
                        targetFolderId: entry.targetFolderId,
                        skipListReturn: true
                    }, buildOwnerAuthPayload()), 30000);

                    if (res && res.ok) {
                        syncedAny = true;
                        if (cleanStr(res.rev)) state.inboxRev = cleanStr(res.rev);
                        if (Array.isArray(res.recentUploads)) mergeSharedRecentUploadsFromServer(res.recentUploads);
                        removeLiveEntryById(entry.id);
                        if (String(entry.driveFileId || '').indexOf('local_inb_') === 0) {
                            await deleteBlobIfUnreferenced(entry.driveFileId);
                        }
                        const prod = state.productBySku.get(entry.sku);
                        const saved = state.sessionSavedBySku.get(entry.sku);
                        if (prod) {
                            if (res.newUrl) prod.photoUrl = res.newUrl;
                            if (res.fileId) prod.photoFileId = res.fileId;
                            if (res.rowNumber) prod.rowNumber = res.rowNumber;
                        }
                        if (saved) {
                            if (res.newUrl) saved.newUrl = res.newUrl;
                            if (res.fileId) saved.fileId = res.fileId;
                            if (res.rowNumber) saved.rowNumber = res.rowNumber;
                        }
                        if (res.fileId && res.fileName) {
                            state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName);
                        }
                        if (entry.sku && (res.newUrl || (prod && prod.photoUrl))) {
                            notifySplitPeerOfPhotoUpdate(
                                entry.sku,
                                res.newUrl || (prod && prod.photoUrl) || '',
                                res.fileId || (prod && prod.photoFileId) || '',
                                (prod && prod.destFolderName) || ''
                            );
                        }
                    } else if (res && res.rateLimited) {
                        if (resolvedFid !== entry.driveFileId) {
                            updateLiveEntryById(entry.id, (it) => { it.driveFileId = resolvedFid; });
                        }
                        _inboxRateLimitBackoffUntilMs = Math.max(_inboxRateLimitBackoffUntilMs, Date.now() + RATE_LIMIT_BACKOFF_MS);
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                        break;
                    } else if (res && res.authRequired) {
                        if (resolvedFid !== entry.driveFileId) {
                            updateLiveEntryById(entry.id, (it) => { it.driveFileId = resolvedFid; });
                        }
                        window.lockFotosPortal();
                        setGateMessage('Ingresa tu contraseña para subir las fotos pendientes.', 'warn');
                        break;
                    } else if (!res || res.unavailable || res.retryable) {
                        if (resolvedFid !== entry.driveFileId) {
                            updateLiveEntryById(entry.id, (it) => { it.driveFileId = resolvedFid; });
                        }
                        break;
                    } else {
                        entry.driveFileId = resolvedFid;
                        entry.retryCount = (Number(entry.retryCount) || 0) + 1;
                        entry.lastError = cleanStr(res && res.error);
                        reportStalledOutboxEntry(entry, entry.lastError);
                        if (entry.retryCount < 10) {
                            updateLiveEntryById(entry.id, (it) => {
                                it.driveFileId = resolvedFid;
                                it.retryCount = entry.retryCount;
                                it.lastError = entry.lastError;
                                it._stalledAlertSent = entry._stalledAlertSent;
                            });
                        } else {
                            removeLiveEntryById(entry.id);
                            if (String(entry.driveFileId || '').indexOf('local_inb_') === 0) {
                                await deleteBlobIfUnreferenced(entry.driveFileId);
                            }
                        }
                    }
                } else {
                    removeLiveEntryById(entry.id);
                }
            }

            if (syncedAny) {
                saveSavedOverridesNow();
                invalidateLoadedPhotosCache();
                scheduleSaveFastCache();
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
                if (syncedVisualAny) {
                    renderVisualTargetsList();
                    renderVisualTargetStage();
                }
                renderSessionHistoryLog();
                notifyFotosInboxChanged('offline_flush');
                showAssignFeedback('✅ Fotos pendientes sincronizadas con Drive y Sheets.', true);
                if (visualState.workMode !== 'SKU') {
                    showVisualStageFeedback('✅ Fotos pendientes sincronizadas.', true);
                }
            }
        } catch (e) {
            // Keep remaining queue
        } finally {
            _fotosFlushingOutbox = false;
            updateOfflineSyncBanner();
        }
    }

    function saveFotosUiCheckpointNow() {
        if (!_fotosUiCheckpointRestoredOnce || _fotosRestoringCheckpoint) return;
        try {
            const skuListEl = document.getElementById('skuResultsList');
            const galEl = document.getElementById('inboxGalleryContainer');
            const destSel = document.getElementById('destFolderSelect');
            const selPhoto = state.selectedPhotoItem ? {
                id: state.selectedPhotoItem.id || '',
                name: state.selectedPhotoItem.name || '',
                viewUrl: (state.selectedPhotoItem.viewUrl && !String(state.selectedPhotoItem.viewUrl).startsWith('data:'))
                    ? state.selectedPhotoItem.viewUrl
                    : '',
                fromLoaded: !!state.selectedPhotoItem.fromLoaded,
                skuOrigin: state.selectedPhotoItem.skuOrigin || ''
            } : null;

            const cp = {
                savedAt: Date.now(),
                skuSearchQuery: state.skuSearchQuery || '',
                skuFilterMode: state.skuFilterMode || 'ALL',
                skuCategoryFilter: state.skuCategoryFilter || 'ALL',
                skuLocationFilter: state.skuLocationFilter || 'ALL',
                selectedSku: state.selectedSku || '',
                destFolderId: destSel ? (destSel.value || '') : '',
                galleryMode: state.galleryMode || 'INBOX',
                inboxSearchQuery: state.inboxSearchQuery || '',
                selectedInboxFileId: state.selectedInboxFileId || '',
                selectedPhotoItem: selPhoto,
                lightboxUrl: (state.lightboxUrl && !String(state.lightboxUrl).startsWith('data:')) ? state.lightboxUrl : '',
                skuListScrollTop: skuListEl ? Math.round(skuListEl.scrollTop || 0) : 0,
                galleryScrollTop: galEl ? Math.round(galEl.scrollTop || 0) : 0,
                windowScrollY: Math.round(window.scrollY || 0)
            };
            localStorage.setItem(FOTOS_UI_CHECKPOINT_STORAGE, JSON.stringify(cp));
        } catch (e) {}
    }

    function restoreFotosUiCheckpointOnce() {
        _fotosUiCheckpointRestoredOnce = true;
        _fotosRestoringCheckpoint = true;
        try {
            const raw = localStorage.getItem(FOTOS_UI_CHECKPOINT_STORAGE);
            if (!raw) {
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
                _fotosRestoringCheckpoint = false;
                return;
            }
            const cp = JSON.parse(raw);
            if (!cp || typeof cp !== 'object') {
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
                applySkuFiltersAndRender();
                renderInboxGallery();
                renderSelectedProductStage();
                _fotosRestoringCheckpoint = false;
                return;
            }

            if (typeof cp.skuSearchQuery === 'string') {
                state.skuSearchQuery = cp.skuSearchQuery;
                const skuInp = document.getElementById('skuSearchInput');
                const clrBtn = document.getElementById('skuSearchClearBtn');
                if (skuInp) skuInp.value = cp.skuSearchQuery;
                if (clrBtn) clrBtn.classList.toggle('hidden', !cp.skuSearchQuery.trim());
            }

            if (cp.skuFilterMode) {
                state.skuFilterMode = cp.skuFilterMode;
                document.querySelectorAll('.filter-pill[data-filter]').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-filter') === state.skuFilterMode);
                });
            }

            if (typeof cp.skuCategoryFilter === 'string' && cp.skuCategoryFilter) {
                state.skuCategoryFilter = cp.skuCategoryFilter;
            }

            if (typeof cp.skuLocationFilter === 'string' && cp.skuLocationFilter) {
                state.skuLocationFilter = cp.skuLocationFilter;
            }

            if (typeof cp.inboxSearchQuery === 'string') {
                state.inboxSearchQuery = cp.inboxSearchQuery;
                const inboxInp = document.getElementById('inboxSearchInput');
                const inboxClr = document.getElementById('inboxSearchClearBtn');
                if (inboxInp) inboxInp.value = cp.inboxSearchQuery;
                if (inboxClr) inboxClr.classList.toggle('hidden', !cp.inboxSearchQuery.trim());
            }

            if (cp.galleryMode === 'LOADED' || cp.galleryMode === 'INBOX') {
                state.galleryMode = cp.galleryMode;
                const tabInbox = document.getElementById('tabGalleryInbox');
                const tabLoaded = document.getElementById('tabGalleryLoaded');
                if (tabInbox) tabInbox.classList.toggle('active', state.galleryMode === 'INBOX');
                if (tabLoaded) tabLoaded.classList.toggle('active', state.galleryMode === 'LOADED');
            }

            const delQ = readDeletedQueue();
            const delFileSet = new Set(Array.isArray(delQ.fileIds) ? delQ.fileIds : []);
            const delSkuSet = new Set(Array.isArray(delQ.skus) ? delQ.skus : []);

            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;

            if (cp.selectedPhotoItem && cp.selectedPhotoItem.id) {
                const cpId = cleanStr(cp.selectedPhotoItem.id);
                const cpSkuOrigin = cleanStr(cp.selectedPhotoItem.skuOrigin).toUpperCase();
                const isDeletedItem = Boolean(
                    (cpId && delFileSet.has(cpId)) ||
                    (cpSkuOrigin && delSkuSet.has(cpSkuOrigin))
                );
                if (!isDeletedItem && cpId) {
                    if (cp.selectedPhotoItem.fromLoaded) {
                        const loadedList = getLoadedPhotosList();
                        const matchLoaded = loadedList.find((it) => it && (
                            (it.id && it.id === cpId) ||
                            (cpSkuOrigin && cleanStr(it.sku).toUpperCase() === cpSkuOrigin)
                        ));
                        if (matchLoaded) {
                            state.selectedPhotoItem = {
                                id: matchLoaded.id || cpId,
                                name: matchLoaded.name || cp.selectedPhotoItem.name || '',
                                viewUrl: matchLoaded.viewUrl || cp.selectedPhotoItem.viewUrl || '',
                                thumbDataUrl: '',
                                localDataUrl: '',
                                fromLoaded: true,
                                skuOrigin: cleanStr(matchLoaded.sku || cpSkuOrigin).toUpperCase()
                            };
                        }
                    } else {
                        const matchInb = state.inboxFiles.find((f) => f && f.id === cpId && !isDocumentInboxItem(f));
                        if (matchInb) {
                            state.selectedInboxFileId = matchInb.id;
                            state.selectedPhotoItem = {
                                id: matchInb.id,
                                name: matchInb.name || cp.selectedPhotoItem.name || '',
                                viewUrl: matchInb.viewUrl || cp.selectedPhotoItem.viewUrl || '',
                                thumbDataUrl: matchInb.thumbDataUrl || '',
                                localDataUrl: matchInb.localDataUrl || '',
                                shortcutId: matchInb.shortcutId || '',
                                fromLoaded: false,
                                skuOrigin: ''
                            };
                        }
                    }
                }
            } else if (cp.selectedInboxFileId) {
                const cpInbId = cleanStr(cp.selectedInboxFileId);
                if (cpInbId && !delFileSet.has(cpInbId)) {
                    const matchInbOnly = state.inboxFiles.find((f) => f && f.id === cpInbId && !isDocumentInboxItem(f));
                    if (matchInbOnly) {
                        state.selectedInboxFileId = matchInbOnly.id;
                        state.selectedPhotoItem = {
                            id: matchInbOnly.id,
                            name: matchInbOnly.name || '',
                            viewUrl: matchInbOnly.viewUrl || '',
                            thumbDataUrl: matchInbOnly.thumbDataUrl || '',
                            localDataUrl: matchInbOnly.localDataUrl || '',
                            shortcutId: matchInbOnly.shortcutId || '',
                            fromLoaded: false,
                            skuOrigin: ''
                        };
                    }
                }
            }

            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();

            if (cp.selectedSku && state.productBySku.has(cp.selectedSku)) {
                window.selectSkuProduct(cp.selectedSku);
            } else {
                renderSelectedProductStage();
                updateAssignButtonState();
            }

            if (cp.destFolderId && DEST_FOLDER_BY_ID.has(cp.destFolderId)) {
                const destSel = document.getElementById('destFolderSelect');
                if (destSel) destSel.value = cp.destFolderId;
            }

            const finishRestore = () => {
                try {
                    if (!_fotosUserHasScrolled) {
                        const skuListEl = document.getElementById('skuResultsList');
                        if (skuListEl && skuListEl.scrollTop === 0 && typeof cp.skuListScrollTop === 'number' && cp.skuListScrollTop > 0) {
                            skuListEl.scrollTop = cp.skuListScrollTop;
                        }
                    }
                    if (typeof cp.lightboxUrl === 'string' && /^https?:\/\//i.test(cp.lightboxUrl)) {
                        window.openPhotoLightbox(cp.lightboxUrl);
                    }
                } catch (e) {
                } finally {
                    _fotosRestoringCheckpoint = false;
                }
            };
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => setTimeout(finishRestore, 60));
            } else {
                setTimeout(finishRestore, 60);
            }
        } catch (e) {
            _fotosRestoringCheckpoint = false;
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            renderSelectedProductStage();
        }
    }

    function loadScriptSequentialFotos(src) {
        return new Promise((resolve) => {
            if (typeof document === 'undefined' || !document.createElement) return resolve();
            const sc = document.createElement('script');
            sc.src = src;
            sc.async = true;
            sc.onload = () => resolve();
            sc.onerror = () => resolve();
            (document.head || document.body || document.documentElement).appendChild(sc);
        });
    }

    async function hydrateFromLocalCompressedBundleIfEmpty() {
        if (state.products.length > 0) return;
        if (!window.CREATA_INV_GZ && typeof window !== 'undefined' && typeof document !== 'undefined') {
            await loadScriptSequentialFotos('./inventario-data-1.js?v=8dcaa51e');
            if (state.products.length > 0) return;
            await loadScriptSequentialFotos('./inventario-data-2.js?v=ca7738a1');
            if (state.products.length > 0) return;
            await loadScriptSequentialFotos('./inventario-data-3.js?v=6680f9c9');
            if (state.products.length > 0) return;
        }
        const b64 = window.CREATA_INV_GZ;
        if (!b64 || typeof DecompressionStream === 'undefined' || typeof atob !== 'function') return;
        try {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const ds = new DecompressionStream('gzip');
            const stream = new Blob([bytes]).stream().pipeThrough(ds);
            const jsonText = await new Response(stream).text();
            const parsed = JSON.parse(jsonText);
            if (!parsed || state.products.length > 0) return;

            // Soportar tanto la matriz columnar real de inventario-data-1/2/3.js (cols[0..20]) como arreglos de objetos
            let rawItems = [];
            const colsMatrix = (parsed && Array.isArray(parsed.cols)) ? parsed.cols : parsed;
            if (Array.isArray(colsMatrix) && colsMatrix.length >= 16 && Array.isArray(colsMatrix[0])) {
                const colLen = colsMatrix[0].length;
                rawItems = new Array(colLen);
                for (let c = 0; c < colLen; c++) {
                    rawItems[c] = {
                        s: colsMatrix[0][c],
                        tp: colsMatrix[1][c],
                        mo: colsMatrix[2][c],
                        n: colsMatrix[3][c],
                        vr: colsMatrix[4][c],
                        f: colsMatrix[5][c],
                        c: colsMatrix[6][c],
                        tl: colsMatrix[7][c],
                        ct: colsMatrix[8][c],
                        md: colsMatrix[9][c],
                        cm: colsMatrix[10][c],
                        mt: colsMatrix[11][c],
                        m: colsMatrix[12][c],
                        st: Array.isArray(colsMatrix[15] && colsMatrix[15][c]) ? colsMatrix[15][c] : null,
                        pr: colsMatrix.length > 16 && colsMatrix[16] ? colsMatrix[16][c] : '',
                        fe: colsMatrix.length > 17 && colsMatrix[17] ? colsMatrix[17][c] : ''
                    };
                }
            } else {
                rawItems = (parsed && Array.isArray(parsed.items)) ? parsed.items : (Array.isArray(parsed) ? parsed : []);
            }
            if (!rawItems.length || state.products.length > 0) return;

            const delQueue = readDeletedQueue();
            const delSkus = delQueue.skus || {};
            const delFiles = delQueue.fileIds || {};
            const mergedMap = new Map();
            const byNormName = new Map();

            const buildAcabadoSummary = (tl, ct, md, cm, mt) => {
                const parts = [];
                if (tl) parts.push(tl + (ct && normPlainCat(tl).indexOf(normPlainCat(ct)) === -1 ? (' (' + ct + ')') : ''));
                else if (ct) parts.push(ct);
                if (md) parts.push(md + (cm && normPlainCat(md).indexOf(normPlainCat(cm)) === -1 ? (' ' + cm) : ''));
                else if (cm) parts.push(cm);
                if (!parts.length && mt) parts.push(mt);
                return parts.join(' · ');
            };

            for (let i = 0; i < rawItems.length; i++) {
                const it = rawItems[i];
                if (!it || !it.s) continue;
                const sku = cleanStr(it.s).toUpperCase();
                if (!sku || mergedMap.has(sku)) continue;
                const displayName = cleanStr(it.n) || [cleanStr(it.tp), cleanStr(it.mo)].filter(Boolean).join(' ') || sku;
                const categoria = cleanStr(it.c);
                const tipo = cleanStr(it.tp);
                const dest = resolveCategoryDestFolderForProduct(categoria, tipo, displayName);
                let photoUrl = cleanPhotoUrl(it.f || it.img);
                let photoFid = extractDriveFileId(photoUrl);
                if (delSkus[sku] || (photoFid && delFiles[photoFid])) {
                    photoUrl = '';
                    photoFid = '';
                }
                const savedMeta = state.sessionSavedBySku.get(sku);
                if (savedMeta && savedMeta.newUrl && !delSkus[sku]) {
                    photoUrl = savedMeta.newUrl;
                    photoFid = savedMeta.fileId || extractDriveFileId(photoUrl);
                }
                const stArr = normalizeStocksArray(it.st);
                const totals = computeStockTotals(stArr);
                const locMeta = buildActiveLocationsMeta(stArr);
                const feRaw = cleanStr(it.fe);
                const acabado = buildAcabadoSummary(cleanStr(it.tl), cleanStr(it.ct), cleanStr(it.md), cleanStr(it.cm), cleanStr(it.mt));
                const p = {
                    sku: sku,
                    colBName: displayName,
                    displayName: displayName,
                    photoUrl: photoUrl,
                    photoFileId: photoFid,
                    rowNumber: it.r || null,
                    inSheet1: !!photoUrl,
                    inInv: true,
                    categoria: categoria,
                    tipo: tipo,
                    modelo: cleanStr(it.mo),
                    variante: cleanStr(it.vr),
                    tl: cleanStr(it.tl),
                    ct: cleanStr(it.ct),
                    md: cleanStr(it.md),
                    cm: cleanStr(it.cm),
                    proveedor: cleanStr(it.p || it.proveedor),
                    medidas: cleanStr(it.m),
                    acabado: acabado,
                    st: stArr,
                    hasStocksLoaded: Array.isArray(it.st),
                    totalBodegaPiso: totals.totalBodegaPiso,
                    lpptStock: totals.lpptStock,
                    locSummary: locMeta.locSummary,
                    locSearchTokens: locMeta.locSearchTokens,
                    precio: formatListPriceText(it.pr),
                    fe: isComprasManagedDateProvider(it.p || it.proveedor)
                        ? COMPRAS_DATE_NOTICE
                        : (feRaw === 'Sin piezas solicitadas' ? '' : feRaw),
                    destFolderId: dest.id,
                    destFolderName: dest.name,
                    searchSkuNorm: normalizeSearchText(sku),
                    searchNameNorm: '',
                    searchNorm: ''
                };
                const cleanCat = cleanCategoryForPhotoSearch(p.categoria, p.tipo, p.displayName);
                p.searchNameNorm = normalizeSearchText(
                    p.displayName + ' ' + cleanCat + ' ' + p.tipo + ' ' + p.modelo + ' ' + p.variante + ' ' +
                    p.medidas + ' ' + p.acabado + ' ' + p.destFolderName + ' ' + p.locSearchTokens
                );
                p.searchNorm = (p.searchSkuNorm + ' ' + p.searchNameNorm).trim();
                const dispNorm = normalizeSearchText(p.displayName);
                if (dispNorm && dispNorm.length >= 5 && !byNormName.has(dispNorm)) {
                    byNormName.set(dispNorm, sku);
                }
                mergedMap.set(sku, p);
            }

            const list = Array.from(mergedMap.values());
            list.sort((a, b) => {
                const aQuot = (a.totalBodegaPiso > 0 || a.lpptStock > 0) ? 1 : 0;
                const bQuot = (b.totalBodegaPiso > 0 || b.lpptStock > 0) ? 1 : 0;
                if (aQuot !== bQuot) return bQuot - aQuot;
                return a.displayName.localeCompare(b.displayName, 'es') || a.sku.localeCompare(b.sku, 'es');
            });
            state.products = list;
            state.productBySku = mergedMap;
            state.productByNormName = byNormName;
            rebuildSiblingVariantsIndex();
            if (typeof rebuildVisualTargetsCatalog === 'function') rebuildVisualTargetsCatalog();
            invalidateLoadedPhotosCache();
            if (state.unlocked) {
                renderSkuCategoryFilterRow();
                renderSkuLocationFilterRow();
                applySkuFiltersAndRender();
                if (state.selectedSku) renderSelectedProductStage();
            }
        } catch (eBundle) {}
    }

    // =========================================================================
    // NAVEGACIÓN BOTÓN ATRÁS Y SINCRONIZACIÓN EN VIVO (ALTA DE FOTOS)
    // =========================================================================
    function initFotosBackNav() {
        const factory = (window.CreataBackNav && typeof window.CreataBackNav.createController === 'function')
            ? window.CreataBackNav.createController
            : (typeof window.createCreataBackNavController === 'function' ? window.createCreataBackNavController : null);
        if (!factory) return;

        _fotosBackNav = factory({
            appId: 'fotos',
            toastId: 'fotosBackToast',
            maxDepth: 12,
            exitGuardMs: 2500,
            exitMessage: 'Presiona Atrás otra vez para salir',
            isEnabled: () => state.unlocked === true,
            steps: [
                {
                    id: 'lightbox',
                    isActive: () => Boolean(state.lightboxOpen || state.lightboxUrl || !isElHidden('photoLightbox')),
                    undo: () => window.closePhotoLightbox(),
                    escapeAllowed: true
                },
                {
                    id: 'install_modal',
                    isActive: () => !isElHidden('fotosInstallModal'),
                    undo: () => window.closeFotosInstallModal(),
                    escapeAllowed: true
                },
                {
                    id: 'selected_photo',
                    isActive: () => Boolean(state.selectedInboxFileId || state.selectedPhotoItem),
                    undo: () => window.clearSelectedInboxPhoto(),
                    escapeAllowed: true,
                    toast: 'Foto deseleccionada'
                },
                {
                    id: 'inbox_search',
                    isActive: () => Boolean(cleanStr(state.inboxSearchQuery)),
                    undo: () => window.clearInboxSearch({ focus: false }),
                    escapeAllowed: true,
                    toast: 'Filtro de galería limpiado'
                },
                {
                    id: 'gallery_mode',
                    isActive: () => state.galleryMode === 'LOADED' || state.galleryMode === 'ARCHIVED',
                    undo: () => window.setGalleryMode('INBOX'),
                    escapeAllowed: false,
                    toast: 'Volviendo a SUBIR PREN'
                },
                {
                    id: 'mobile_section',
                    isActive: () => state.mobileSectionHistory.length > 0 || (isMobileViewport() && state.activeMobileSection !== 'secSkuFinder'),
                    depthWeight: () => Math.max(1, state.mobileSectionHistory.length),
                    undo: () => {
                        const prev = state.mobileSectionHistory.length > 0
                            ? state.mobileSectionHistory.pop()
                            : 'secSkuFinder';
                        window.jumpToFotosSection(prev, null, { fromBack: true });
                    },
                    escapeAllowed: false,
                    toast: 'Paso anterior'
                },
                {
                    id: 'selected_visual_target',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(visualState.selectedOverrideKey),
                    undo: () => { if (typeof window.clearSelectedVisualTarget === 'function') window.clearSelectedVisualTarget(); },
                    escapeAllowed: true,
                    toast: 'Selección quitada'
                },
                {
                    id: 'visual_search',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(cleanStr(visualState.searchQuery)),
                    undo: () => { if (typeof window.clearVisualTargetSearch === 'function') window.clearVisualTargetSearch(); },
                    escapeAllowed: true,
                    toast: 'Búsqueda limpiada'
                },
                {
                    id: 'visual_filter',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(visualState.filterMode && visualState.filterMode !== 'ALL'),
                    undo: () => { if (typeof window.setVisualTargetFilter === 'function') window.setVisualTargetFilter('ALL'); },
                    escapeAllowed: false,
                    toast: 'Filtro: Todos'
                },
                {
                    id: 'visual_work_mode',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU',
                    undo: () => { if (typeof window.setFotosWorkMode === 'function') window.setFotosWorkMode('SKU'); },
                    escapeAllowed: false,
                    toast: 'Volviendo a SKUs'
                },
                {
                    id: 'selected_sku',
                    isActive: () => Boolean(state.selectedSku),
                    undo: () => window.clearSelectedSku(),
                    escapeAllowed: true,
                    toast: 'SKU deseleccionado'
                },
                {
                    id: 'sku_search',
                    isActive: () => Boolean(cleanStr(state.skuSearchQuery)),
                    undo: () => window.clearSkuSearch({ focus: false }),
                    escapeAllowed: true,
                    toast: 'Búsqueda limpiada'
                },
                {
                    id: 'sku_location',
                    isActive: () => Boolean(state.skuLocationFilter && state.skuLocationFilter !== 'ALL'),
                    undo: () => window.setSkuLocationFilter('ALL'),
                    escapeAllowed: false,
                    toast: 'Ubicación: Todas'
                },
                {
                    id: 'sku_category',
                    isActive: () => Boolean(state.skuCategoryFilter && state.skuCategoryFilter !== 'ALL'),
                    undo: () => window.setSkuCategoryFilter('ALL'),
                    escapeAllowed: false,
                    toast: 'Categoría: Todas'
                },
                {
                    id: 'sku_filter',
                    isActive: () => Boolean(state.skuFilterMode && state.skuFilterMode !== 'ALL'),
                    undo: () => window.setSkuFilterMode('ALL'),
                    escapeAllowed: false,
                    toast: 'Filtro: Todos'
                }
            ]
        });

        _fotosBackNav.init();
        window.__CREATA_FOTOS_BACK_NAV__ = _fotosBackNav;
        window.handleFotosBackAction = function () {
            if (!state.unlocked) return { handled: false, blocked: false };
            return _fotosBackNav ? _fotosBackNav.stepBackOnce() : { handled: false };
        };
    }

    function handleIncomingPeerMessageInFotos(d) {
        if (!d || typeof d !== 'object') return;
        const fromSelfTab = Boolean(d.tabId && d.tabId === FOTOS_TAB_ID);
        if (fromSelfTab) return;

        if (d.type === 'CREATA_SPLIT_PHOTO_SAVED' && d.sku) {
            if (d.source === 'fotos' && !d.tabId) return;
            const targetSku = cleanStr(d.sku).toUpperCase();
            if (!targetSku) return;
            const nextUrl = d.deleted ? '' : cleanPhotoUrl(d.photoUrl);
            const nextFid = d.deleted ? '' : (cleanStr(d.fileId) || extractDriveFileId(nextUrl));
            if (!state.productBySku.has(targetSku)) {
                upsertProductFromCotizadorPeer(targetSku, { f: nextUrl });
            }
            const prod = state.productBySku.get(targetSku);
            if (prod) {
                prod.photoUrl = nextUrl;
                prod.photoFileId = nextFid;
                if (nextUrl) prod.inSheet1 = true;
            }
            if (d.fileId) {
                state.rawInboxFromDrive = state.rawInboxFromDrive.filter((x) => x && x.id !== d.fileId);
                state.inboxFiles = state.inboxFiles.filter((x) => x && x.id !== d.fileId);
            }
            invalidateLoadedPhotosCache();
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            if (state.selectedSku === targetSku) {
                renderSelectedProductStage();
            }
            return;
        }
        if (d.type === 'CREATA_VISUAL_OVERRIDE_SAVED' && d.overrideKey) {
            const ovKey = cleanStr(d.overrideKey).toUpperCase();
            if (!ovKey) return;
            if (d.deleted) {
                delete visualState.overridesMap[ovKey];
            } else if (d.override && typeof d.override === 'object') {
                visualState.overridesMap[ovKey] = d.override;
            }
            saveVisualOverridesToLocalStorage();
            if (visualState.workMode !== 'SKU') {
                renderVisualTargetsList();
                renderVisualTargetStage();
            } else if (state.selectedSku) {
                renderSelectedProductStage();
            }
            return;
        }
        if (d.type === 'CREATA_FOTOS_INBOX_CHANGED') {
            if (state.unlocked && !state.inboxLoading) {
                runSilentFotosLiveTick('inbox');
            }
            return;
        }
    }

    function handleDelegatedFotosClick(ev) {
        if (!ev || !ev.target || typeof ev.target.closest !== 'function') return;
        const el = ev.target.closest('[data-fotos-act]');
        if (!el) return;
        const act = el.getAttribute('data-fotos-act');
        if (!act) return;
        if (act === 'load-more-gallery') {
            ev.stopPropagation();
            if (typeof window.loadMoreGalleryItems === 'function') window.loadMoreGalleryItems();
        } else if (act === 'play-sku-video') {
            ev.stopPropagation();
            if (typeof window.openProductVideoModalInFotos === 'function') {
                window.openProductVideoModalInFotos(el.getAttribute('data-sku') || '');
            }
        } else if (act === 'sku-view-promote') {
            ev.stopPropagation();
            if (typeof window.promoteSelectedSkuViewToPrimary === 'function') {
                window.promoteSelectedSkuViewToPrimary(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'sku-view-remove') {
            ev.stopPropagation();
            if (typeof window.removeSelectedSkuView === 'function') {
                window.removeSelectedSkuView(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'cover-view-remove') {
            ev.stopPropagation();
            if (typeof window.removeVisualCoverView === 'function') {
                window.removeVisualCoverView(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'photo-op') {
            ev.stopPropagation();
            if (typeof window.runFotosLifecycleAction === 'function') {
                window.runFotosLifecycleAction({
                    op: el.getAttribute('data-op') || '',
                    sku: el.getAttribute('data-sku') || '',
                    fileId: el.getAttribute('data-fid') || '',
                    source: el.getAttribute('data-source') || '',
                    shortcutId: el.getAttribute('data-shortcut') || ''
                }, ev);
            }
        } else if (act === 'take-archived') {
            if (typeof window.selectArchivedPhotoForAssign === 'function') {
                window.selectArchivedPhotoForAssign(el.getAttribute('data-fid') || '', ev);
            }
        } else if (act === 'cat-filter') {
            if (typeof window.setSkuCategoryFilter === 'function') window.setSkuCategoryFilter(el.getAttribute('data-cat-key') || 'ALL');
        } else if (act === 'loc-filter') {
            if (typeof window.setSkuLocationFilter === 'function') window.setSkuLocationFilter(el.getAttribute('data-loc-key') || 'ALL');
        } else if (act === 'sync-sku') {
            if (typeof window.syncSkusNow === 'function') window.syncSkusNow(el.getAttribute('data-raw') || '');
        } else if (act === 'manual-sku') {
            if (typeof window.useNewManualSku === 'function') window.useNewManualSku(el.getAttribute('data-raw') || '');
        } else if (act === 'select-sku') {
            if (typeof window.selectSkuProduct === 'function') window.selectSkuProduct(el.getAttribute('data-sku') || '');
        } else if (act === 'take-sku-row') {
            ev.stopPropagation();
            if (typeof window.takePhotoFromSkuRow === 'function') window.takePhotoFromSkuRow(el.getAttribute('data-sku') || '', ev);
        } else if (act === 'del-loaded-sku') {
            ev.stopPropagation();
            if (typeof window.deleteLoadedPhotoBySku === 'function') window.deleteLoadedPhotoBySku(el.getAttribute('data-sku') || '', el.getAttribute('data-fid') || '', ev);
        } else if (act === 'lightbox') {
            const src = el.getAttribute('data-lightbox-src') || '';
            const driveId = el.getAttribute('data-drive-id') || '';
            if (src && typeof window.openPhotoLightbox === 'function') window.openPhotoLightbox(src, driveId);
        } else if (act === 'recent-select') {
            if (typeof window.selectRecentUploadedPhoto === 'function') window.selectRecentUploadedPhoto(el.getAttribute('data-fid') || '', el.getAttribute('data-recent-key') || '', ev);
        } else if (act === 'recent-preview') {
            ev.stopPropagation();
            const driveId = el.getAttribute('data-drive-id') || '';
            if (typeof window.previewRecentUploadedPhoto === 'function') window.previewRecentUploadedPhoto(el.getAttribute('data-lightbox-src') || '', ev, driveId);
        } else if (act === 'take-loaded') {
            if (typeof window.takeLoadedPhotoForAssign === 'function') window.takeLoadedPhotoForAssign(el.getAttribute('data-sku') || '', el.getAttribute('data-fid') || '');
        } else if (act === 'select-inbox') {
            if (typeof window.selectInboxPhoto === 'function') window.selectInboxPhoto(el.getAttribute('data-fid') || '');
        } else if (act === 'open-inbox-doc') {
            if (ev && ev.target && ev.target.closest && ev.target.closest('.inbox-doc-open-btn')) {
                return;
            }
            if (typeof window.openInboxDocumentById === 'function') {
                window.openInboxDocumentById(el.getAttribute('data-fid') || '', el.getAttribute('data-doc-url') || '', ev);
            }
        } else if (act === 'del-inbox') {
            ev.stopPropagation();
            if (typeof window.deleteInboxPhotoById === 'function') window.deleteInboxPhotoById(el.getAttribute('data-fid') || '', ev);
        } else if (act === 'suggest-sku') {
            ev.stopPropagation();
            if (typeof window.applySuggestedSkuFromInbox === 'function') window.applySuggestedSkuFromInbox(el.getAttribute('data-fid') || '', el.getAttribute('data-suggested-sku') || '', ev);
        } else if (act === 'select-visual') {
            if (typeof window.selectVisualTarget === 'function') window.selectVisualTarget(el.getAttribute('data-visual-key') || '');
        } else if (act === 'del-visual') {
            ev.stopPropagation();
            if (typeof window.deleteVisualTargetByKey === 'function') window.deleteVisualTargetByKey(el.getAttribute('data-visual-key') || '');
        } else if (act === 'cover-add-sku') {
            ev.stopPropagation();
            if (typeof window.assignSkuToSelectedVisualCover === 'function') window.assignSkuToSelectedVisualCover(el.getAttribute('data-sku') || '');
        } else if (act === 'cover-rem-sku') {
            ev.stopPropagation();
            if (typeof window.removeSkuFromSelectedVisualCover === 'function') window.removeSkuFromSelectedVisualCover(el.getAttribute('data-sku') || '');
        } else if (act === 'expand-visual-list') {
            ev.stopPropagation();
            if (typeof window.expandVisualTargetsListLimit === 'function') window.expandVisualTargetsListLimit();
        } else if (act === 'expand-visual-pieces') {
            ev.stopPropagation();
            if (typeof window.expandVisualCoverPiecesLimit === 'function') window.expandVisualCoverPiecesLimit();
        }
    }

    function triggerFotosSwUpdate() {
        try {
            if (_fotosSwRegistration && typeof _fotosSwRegistration.update === 'function') {
                _fotosSwRegistration.update().catch(() => {});
            }
        } catch (eUpd) {}
    }

    function initFotosApp() {
        try {
            if ('serviceWorker' in navigator && /^https?:$/i.test(window.location.protocol)) {
                // Ronda 11 (C1): nunca auto-recargar silenciosamente al cambiar el Service Worker
                // (evita interrumpir subidas/asignaciones/outbox en vuelo o recargar el iframe embebido en app-creata).
                navigator.serviceWorker.addEventListener('controllerchange', () => {
                    try { saveFotosUiCheckpointNow(); } catch (eCk) {}
                });
                navigator.serviceWorker.register('./fotos-sw.js', {
                    scope: './fotos-productos',
                    updateViaCache: 'none'
                }).then((reg) => {
                    _fotosSwRegistration = reg || null;
                    if (reg) {
                        reg.addEventListener('updatefound', () => {
                            const nw = reg.installing;
                            if (!nw) return;
                            nw.addEventListener('statechange', () => {
                                if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                                    triggerFotosSwUpdate();
                                }
                            });
                        });
                    }
                    triggerFotosSwUpdate();
                    document.addEventListener('visibilitychange', () => {
                        if (document.visibilityState === 'visible') triggerFotosSwUpdate();
                    });
                }).catch(() => {});
            }
        } catch (eSw) {}

        document.addEventListener('click', handleDelegatedFotosClick);
        const livePillEl = document.getElementById('fotosLiveStatusPill');
        if (livePillEl) {
            livePillEl.style.cursor = 'pointer';
            livePillEl.title = 'Toca para actualizar SUBIR PREN y catálogo ahora';
            livePillEl.addEventListener('click', () => {
                if (state.unlocked && typeof window.refreshAllPhotoWorkspace === 'function') {
                    window.refreshAllPhotoWorkspace(true);
                }
            });
        }

        window.addEventListener('beforeinstallprompt', (ev) => {
            ev.preventDefault();
            _deferredFotosInstallPrompt = ev;
            syncFotosInstallAppBtn();
        });
        window.addEventListener('appinstalled', () => {
            _deferredFotosInstallPrompt = null;
            const btn = document.getElementById('btnInstallFotosApp');
            if (btn) btn.classList.add('hidden');
            window.closeFotosInstallModal();
        });
        syncFotosInstallAppBtn();
        initFotosBackNav();

        // Sincronización en vivo con el Cotizador y pestañas hermanas (P1-20)
        window.addEventListener('message', (ev) => {
            if (!ev) return;
            const curOrigin = (window.location && window.location.origin) || '';
            const isSameOrigin = (ev.origin === curOrigin) || (!ev.origin && window.location && window.location.protocol === 'file:');
            if (!isSameOrigin) return;
            const data = ev.data;
            if (!data || typeof data !== 'object') return;
            handleIncomingPeerMessageInFotos(data);
        });
        try {
            if (typeof BroadcastChannel === 'function') {
                _fotosSyncChannel = new BroadcastChannel(SYNC_BROADCAST_CHANNEL_NAME);
                _fotosSyncChannel.onmessage = (ev) => {
                    handleIncomingPeerMessageInFotos(ev && ev.data);
                };
            }
        } catch (eBc) {
            _fotosSyncChannel = null;
        }
        window.addEventListener('storage', (ev) => {
            if (!ev || !ev.key) return;
            const sessionKeys = [FOTOS_SESSION_KEY, HIST_SESSION_KEY, INV_SESSION_KEY, 'creata_app4_pilot_session_v1'];
            if (sessionKeys.indexOf(ev.key) !== -1) {
                if (ev.newValue) {
                    try {
                        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(MANUAL_LOCK_FLAG);
                    } catch (eClrLock) {}
                    const fresh = checkExistingFotosOwnerSession();
                    if (fresh && fresh.valid && fresh.authToken) {
                        state.authToken = fresh.authToken;
                        state.activeEmail = fresh.email || state.activeEmail || OWNER_EMAIL;
                        state.activeDisplayName = fresh.nombre || state.activeDisplayName || OWNER_DISPLAY_NAME;
                        state.activeSheetTab = fresh.sheetTab || state.activeSheetTab || 'CUENTAS ADMINISTRATIVAS';
                        if (!state.unlocked) {
                            unlockFotosPortal();
                        }
                    }
                }
                return;
            }
            if (!state.unlocked) return;
            if (ev.key === VISUAL_OVERRIDES_STORAGE_KEY) {
                loadVisualOverridesFromLocalStorage();
                if (visualState.workMode !== 'SKU') {
                    renderVisualTargetsList();
                    renderVisualTargetStage();
                } else if (state.selectedSku) {
                    renderSelectedProductStage();
                }
            } else if (ev.key === SAVED_OVERRIDES_STORAGE || ev.key === DELETED_QUEUE_STORAGE) {
                hydrateSavedOverrides();
                runSilentFotosLiveTick('catalog');
            } else if (ev.key === FOTOS_INBOX_SYNC_STORAGE) {
                try {
                    const parsed = ev.newValue ? JSON.parse(ev.newValue) : null;
                    if (parsed && parsed.tabId === FOTOS_TAB_ID) return;
                } catch (eP) {}
                runSilentFotosLiveTick('inbox');
            }
        });

        if (window.CREATA_LOGO_B64) {
            document.querySelectorAll('[data-creata-logo]').forEach((img) => {
                img.src = window.CREATA_LOGO_B64;
            });
        }

        populateDestFolderSelect();
        syncLocalSubirPrenFolderBadge();
        bindSubirPrenDragAndDrop();
        hydrateSavedOverrides();
        hydrateFromFastCache();
        hydrateFromLocalCompressedBundleIfEmpty();
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();

        const skuInp = document.getElementById('skuSearchInput');
        const clrBtn = document.getElementById('skuSearchClearBtn');
        let skuSearchTimer = null;
        if (skuInp) {
            skuInp.addEventListener('input', () => {
                const val = skuInp.value || '';
                const wasEmpty = !cleanStr(state.skuSearchQuery);
                state.skuSearchQuery = val;
                if (clrBtn) clrBtn.classList.toggle('hidden', !val.trim());
                if (wasEmpty && Boolean(cleanStr(val))) {
                    syncFotosBackNav('sku_search');
                }
                if (skuSearchTimer) clearTimeout(skuSearchTimer);
                skuSearchTimer = setTimeout(() => {
                    skuSearchTimer = null;
                    state.skuSearchQuery = val;
                    applySkuFiltersAndRender();
                    saveFotosUiCheckpointNow();
                }, 75);
            });
            skuInp.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    state.skuSearchQuery = skuInp.value || '';
                    applySkuFiltersAndRender();
                    saveFotosUiCheckpointNow();
                    if (state.filteredProducts.length > 0) {
                        window.selectSkuProduct(state.filteredProducts[0].sku);
                    }
                }
            });
        }

        const inboxInp = document.getElementById('inboxSearchInput');
        const inboxClrBtn = document.getElementById('inboxSearchClearBtn');
        let inboxRaf = 0;
        if (inboxInp) {
            inboxInp.addEventListener('input', () => {
                const val = inboxInp.value || '';
                const wasEmpty = !cleanStr(state.inboxSearchQuery);
                state.inboxSearchQuery = val;
                if (inboxClrBtn) inboxClrBtn.classList.toggle('hidden', !val.trim());
                if (wasEmpty && Boolean(cleanStr(val))) {
                    syncFotosBackNav('inbox_search');
                }
                if (inboxRaf) cancelAnimationFrame(inboxRaf);
                inboxRaf = requestAnimationFrame(() => {
                    state.inboxSearchQuery = val;
                    renderInboxGallery();
                    saveFotosUiCheckpointNow();
                });
            });
        }

        const destSel = document.getElementById('destFolderSelect');
        if (destSel) {
            destSel.addEventListener('change', () => saveFotosUiCheckpointNow());
        }

        const markManualScroll = () => { _fotosUserHasScrolled = true; };
        window.addEventListener('touchstart', markManualScroll, { passive: true, once: true });
        window.addEventListener('wheel', markManualScroll, { passive: true, once: true });

        const skuListEl = document.getElementById('skuResultsList');
        let skuScrollTimer = null;
        if (skuListEl) {
            skuListEl.addEventListener('scroll', () => {
                if (!_fotosRestoringCheckpoint) _fotosUserHasScrolled = true;
                if (skuScrollTimer) clearTimeout(skuScrollTimer);
                skuScrollTimer = setTimeout(() => {
                    skuScrollTimer = null;
                    saveFotosUiCheckpointNow();
                }, 800);
            }, { passive: true });
        }

        const galEl = document.getElementById('inboxGalleryContainer');
        let galScrollTimer = null;
        if (galEl) {
            galEl.addEventListener('scroll', () => {
                if (!_fotosRestoringCheckpoint) _fotosUserHasScrolled = true;
                if (galScrollTimer) clearTimeout(galScrollTimer);
                galScrollTimer = setTimeout(() => {
                    galScrollTimer = null;
                    saveFotosUiCheckpointNow();
                }, 800);
            }, { passive: true });
        }

        let winScrollTimer = null;
        window.addEventListener('scroll', () => {
            if (!_fotosRestoringCheckpoint && (window.scrollY || 0) > 8) {
                _fotosUserHasScrolled = true;
            }
            if (winScrollTimer) clearTimeout(winScrollTimer);
            winScrollTimer = setTimeout(() => {
                winScrollTimer = null;
                saveFotosUiCheckpointNow();
            }, 800);
        }, { passive: true });

        window.addEventListener('pagehide', () => saveFotosUiCheckpointNow());
        window.addEventListener('beforeunload', () => saveFotosUiCheckpointNow());
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                saveFotosUiCheckpointNow();
            } else if (document.visibilityState === 'visible' && state.unlocked) {
                updateOfflineSyncBanner();
                flushFotosOfflineOutbox();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });
        window.addEventListener('focus', () => {
            triggerFotosSwUpdate();
            if (state.unlocked) {
                updateOfflineSyncBanner();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });

        window.addEventListener('online', () => {
            triggerFotosSwUpdate();
            updateOfflineSyncBanner();
            setFotosLiveStatus('live');
            if (state.unlocked) {
                showAssignFeedback('🌐 Conexión recuperada · sincronizando fotos guardadas...', true);
                flushFotosOfflineOutbox();
                drainPendingDeletedQueueAsync();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });

        window.addEventListener('offline', () => {
            updateOfflineSyncBanner();
            setFotosLiveStatus('offline');
            if (state.unlocked) {
                showAssignFeedback('📡 Modo sin conexión · tus fotos se guardarán en el teléfono.', true);
            }
        });

        document.addEventListener('keydown', (ev) => {
            if (ev.key === 'Escape') {
                if (!state.unlocked) return;
                if (_fotosBackNav && typeof _fotosBackNav.handleEscape === 'function') {
                    _fotosBackNav.handleEscape();
                } else if (state.lightboxOpen || state.lightboxUrl || !isElHidden('photoLightbox')) {
                    window.closePhotoLightbox();
                } else if (!isElHidden('fotosInstallModal')) {
                    window.closeFotosInstallModal();
                }
            }
        });

        const sess = checkExistingFotosOwnerSession();
        if (sess.valid) {
            state.authToken = sess.authToken || '';
            state.accessKey = sess.accessKey || '';
            state.activeEmail = sess.email || OWNER_EMAIL;
            state.activeDisplayName = sess.nombre || OWNER_DISPLAY_NAME;
            state.activeSheetTab = sess.sheetTab || 'CUENTAS ADMINISTRATIVAS';
            unlockFotosPortal();
        } else {
            if (sess.otherEmail) {
                setGateMessage('Solo autorizado para ' + OWNER_EMAIL, 'error');
            } else if (sess.needsReauth) {
                setGateMessage('Ingresa tu contraseña.', 'warn');
            }
            const pwdInp = document.getElementById('ownerPasswordInput');
            if (pwdInp) setTimeout(() => pwdInp.focus(), 80);
        }

        try {
            const urlParams = new URLSearchParams(window.location.search || '');
            const isInSuiteEmbed = urlParams.get('embed') === '1' || (typeof window !== 'undefined' && window.parent && window.parent !== window);
            if (document.body) {
                if (isInSuiteEmbed) document.body.classList.add('is-suite-embed');
                if (typeof window.showDirectoryPicker !== 'function') document.body.classList.add('no-local-fs');
            }
            const initialSkuParam = cleanStr(urlParams.get('sku')).toUpperCase();
            if (initialSkuParam) {
                if (!state.productBySku.has(initialSkuParam)) {
                    upsertProductFromCotizadorPeer(initialSkuParam, null);
                }
                window.selectSkuProduct(initialSkuParam, { skipBackSync: true, fromPeerSync: true });
            }
        } catch (eParam) {}

        // Sincronizar pestaña activa inferior (1. SKU / 2. PRODUCTO / 3. GALERÍA) al hacer scroll en celular
        if (typeof window.addEventListener === 'function' && typeof document.getElementById === 'function') {
            let scrollRaf = 0;
            const syncMobileTabOnScroll = () => {
                scrollRaf = 0;
                const ids = ['secSkuFinder', 'secProductStage', 'secGalleryInbox'];
                let activeId = ids[0];
                const threshold = 140;
                for (let i = 0; i < ids.length; i++) {
                    const sec = document.getElementById(ids[i]);
                    if (sec && typeof sec.getBoundingClientRect === 'function') {
                        const rect = sec.getBoundingClientRect();
                        if (rect.top <= threshold) activeId = ids[i];
                    }
                }
                if (state.activeMobileSection !== activeId) {
                    state.activeMobileSection = activeId;
                    document.querySelectorAll('#mobileFotosJumpBar .mobile-jump-btn').forEach((b) => {
                        b.classList.toggle('active', b.getAttribute('data-jump') === activeId);
                    });
                }
            };
            window.addEventListener('scroll', () => {
                if (scrollRaf) return;
                if (typeof window.requestAnimationFrame === 'function') {
                    scrollRaf = window.requestAnimationFrame(syncMobileTabOnScroll);
                } else {
                    syncMobileTabOnScroll();
                }
            }, { passive: true });
        }

        const visInp = document.getElementById('visualTargetSearchInput');
        const visClr = document.getElementById('visualTargetSearchClearBtn');
        let visSearchTimer = null;
        if (visInp) {
            visInp.addEventListener('input', () => {
                const val = visInp.value || '';
                visualState.searchQuery = val;
                if (visClr) visClr.classList.toggle('hidden', !val.trim());
                if (visSearchTimer) clearTimeout(visSearchTimer);
                visSearchTimer = setTimeout(() => {
                    visSearchTimer = null;
                    renderVisualTargetsList();
                }, 75);
            });
        }
        loadVisualOverridesFromLocalStorage();
        rebuildVisualTargetsCatalog();
    }

    // ========================================================================
    // GESTOR DE PORTADAS VISUALES (INICIO), TELAS Y MADERAS (SOLO APP DE FOTOS)
    // Persistido en _INV_PRODUCT_OVERRIDES (VCOV:... / VFAB:... / VWOD:...) sin tocar SKUs ni Hoja 1
    // ========================================================================
    const VISUAL_OVERRIDES_STORAGE_KEY = 'creata_inv_product_overrides_v1';
    const VISUAL_TARGETS_INDEX_STORAGE_KEY = 'creata_visual_targets_index_v1';
    const VISUAL_TAXONOMY_CACHE_STORAGE_KEY = 'creata_fotos_mcp_taxonomy_v1';
    const VISUAL_UPLOAD_DRIVE_FOLDER_ID = '1rPFbjvovC5fSDPHS29yYpbLwM90c-5L9';

    let _visualTaxonomyCacheHydrated = false;

    const visualState = {
        workMode: 'SKU', // 'SKU' | 'COVER' | 'FABRIC_WOOD' | 'FABRIC' | 'WOOD' | 'MATERIAL'
        filterMode: 'ALL', // 'ALL' | 'NO_PHOTO' | 'HAS_PHOTO'
        searchQuery: '',
        overridesMap: {},
        covers: [],
        fabricWoods: [],
        fabrics: [],
        woods: [],
        materials: [],
        mcpTaxonomyAssetsByCategory: {},
        mcpTaxonomyLoadedAt: {},
        selectedOverrideKey: '',
        busy: false
    };

    let _visualTargetsDirty = true;
    let _lastVisualTargetsRebuildSig = '';
    let _visualDrivePhotoUrlMap = new Map();
    let _visualDrivePhotoMapRefs = null;
    let _compiledFabricCache = null;
    let _compiledWoodCache = null;
    let _explicitSwatchIndexCache = null;
    const _autoSwatchIndexCache = { FABRIC: null, WOOD: null };
    const _prodVisNormCache = (typeof WeakMap === 'function') ? new WeakMap() : null;

    const VISUAL_WORK_MODE_META_FOTOS = {
        COVER: {
            prefix: 'VCOV:',
            kind: 'cover',
            categoryTag: 'VISUAL_COVER',
            targetKindTag: 'PORTADA',
            destFolderTag: '1.2 PORTADAS',
            mcpCategory: 'portadas',
            icon: '🖼️',
            singular: 'Portada',
            plural: 'Portadas',
            badge: 'PORTADA',
            searchPlaceholder: 'Buscar portada...',
            addPlaceholder: 'Nueva portada (ej. SALA MODULAR NOVA)...'
        },
        FABRIC_WOOD: {
            prefix: 'VTMD:',
            kind: 'fabric_wood',
            categoryTag: 'FABRIC_WOOD_SWATCH',
            targetKindTag: 'TELA_MADERA',
            destFolderTag: '3. TELA - MADERA',
            mcpCategory: 'tela_madera',
            icon: '🎨',
            singular: 'Tela - Madera',
            plural: 'Tela - Madera',
            badge: 'TELA-MADERA',
            searchPlaceholder: 'Buscar tela - madera...',
            addPlaceholder: 'Nueva combinación (ej. Lino Arena + Parota)...'
        },
        FABRIC: {
            prefix: 'VFAB:',
            kind: 'fabric',
            categoryTag: 'FABRIC_SWATCH',
            targetKindTag: 'TELA',
            destFolderTag: '4. TELAS',
            mcpCategory: 'telas',
            icon: '🧵',
            singular: 'Tela',
            plural: 'Telas',
            badge: 'TELA',
            searchPlaceholder: 'Buscar tela...',
            addPlaceholder: 'Nueva tela (ej. Lino Arena)...'
        },
        WOOD: {
            prefix: 'VWOD:',
            kind: 'wood',
            categoryTag: 'WOOD_SWATCH',
            targetKindTag: 'MADERA',
            destFolderTag: '5. MADERAS',
            mcpCategory: 'maderas',
            icon: '🪵',
            singular: 'Madera',
            plural: 'Maderas',
            badge: 'MADERA',
            searchPlaceholder: 'Buscar madera...',
            addPlaceholder: 'Nueva madera (ej. Parota Natural)...'
        },
        MATERIAL: {
            prefix: 'VMAT:',
            kind: 'material',
            categoryTag: 'MATERIAL_SWATCH',
            targetKindTag: 'MATERIAL',
            destFolderTag: '6. MATERIALES',
            mcpCategory: 'materiales',
            icon: '🪨',
            singular: 'Material',
            plural: 'Materiales',
            badge: 'MATERIAL',
            searchPlaceholder: 'Buscar material...',
            addPlaceholder: 'Nuevo material (ej. Mármol Travertino)...'
        }
    };

    function getVisualModeMetaFotos(modeRaw) {
        return VISUAL_WORK_MODE_META_FOTOS[modeRaw] || VISUAL_WORK_MODE_META_FOTOS.COVER;
    }

    function stripImageExtensionFotos(rawName) {
        return cleanStr(rawName)
            .replace(/\.[a-z0-9]{2,5}$/i, '')
            .replace(/\.[a-z0-9]{2,5}$/i, '')
            .replace(/^V(?:COV|FAB|WOD|MAT|TMD)(?:TYPE)?[_:\-\s]+/i, '')
            .replace(/__MO_/gi, ' ')
            .replace(/(?:\s*[_-]\s*\d{10,14})+$/g, '')
            .replace(/\s*-\s*PORTADA\b.*$/i, '')
            .replace(/\bSALAMODULAR\b/gi, 'SALA MODULAR')
            .replace(/[_]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function getTaxonomyAssetsForCategoryFotos(mcpCategory) {
        const cat = cleanStr(mcpCategory).toLowerCase();
        if (!cat) return [];
        const byFid = new Map();
        const mcpItems = (visualState.mcpTaxonomyAssetsByCategory && Array.isArray(visualState.mcpTaxonomyAssetsByCategory[cat]))
            ? visualState.mcpTaxonomyAssetsByCategory[cat]
            : [];
        for (let i = 0; i < mcpItems.length; i++) {
            const it = mcpItems[i];
            if (!it || !it.file_id) continue;
            const fid = cleanStr(it.file_id);
            if (!fid || byFid.has(fid)) continue;
            byFid.set(fid, {
                fileId: fid,
                name: cleanStr(it.display_name || it.label || it.file_name || it.raw_name || fid),
                viewUrl: cleanStr(it.drive_view_url || it.url_drive || it.thumbnail_url || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing')),
                thumbUrl: cleanStr(it.thumbnail_url || ''),
                folderName: cleanStr(it.folder_path || it.folder_name || '')
            });
        }
        const driveList = Array.isArray(state.loadedDriveFiles) ? state.loadedDriveFiles : [];
        for (let d = 0; d < driveList.length; d++) {
            const df = driveList[d];
            if (!df || !df.id) continue;
            if (cleanStr(df.taxonomyCategory).toLowerCase() !== cat) continue;
            const fid = cleanStr(df.id);
            if (!fid || byFid.has(fid)) continue;
            byFid.set(fid, {
                fileId: fid,
                name: cleanStr(df.display_name || df.label || df.name || fid),
                viewUrl: cleanStr(df.viewUrl || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing')),
                thumbUrl: cleanStr(df.thumbUrl || ''),
                folderName: cleanStr(df.folderName || '')
            });
        }
        return Array.from(byFid.values());
    }

    const _mcpTaxonomyInFlightByCat = Object.create(null);
    const _mcpTaxonomyPendingForceByCat = Object.create(null);

    async function hydrateVisualTargetsFromMcpCategoryInFotos(modeRaw, forceRefresh) {
        const meta = VISUAL_WORK_MODE_META_FOTOS[modeRaw];
        if (!meta || !meta.mcpCategory) return false;
        const cat = meta.mcpCategory;
        const effectiveForce = Boolean(forceRefresh || _mcpTaxonomyPendingForceByCat[cat]);
        const now = Date.now();
        const existingItems = visualState.mcpTaxonomyAssetsByCategory && visualState.mcpTaxonomyAssetsByCategory[cat];
        const lastAt = Number((visualState.mcpTaxonomyLoadedAt && visualState.mcpTaxonomyLoadedAt[cat]) || 0);
        if (!effectiveForce && Array.isArray(existingItems) && existingItems.length > 0 && lastAt && (now - lastAt) < 600000) {
            return false;
        }
        if (_mcpTaxonomyInFlightByCat[cat]) {
            return _mcpTaxonomyInFlightByCat[cat];
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
        const canUseWorker = !effectiveForce && typeof fetchMcpPublicAssetsFromWorker === 'function';
        const canUseGas = typeof callWebAppPost === 'function';
        if (!canUseWorker && !canUseGas) return false;
        const reqPromise = (async () => {
            try {
                const auth = typeof buildOwnerAuthPayload === 'function' ? buildOwnerAuthPayload() : {};
                const merged = [];
                const seenIds = new Set();
                const MAX_PAGES = 5;
                let lastHasMore = false;
                let failedMidPagination = false;
                let workerDisabled = !canUseWorker;
                for (let page = 1; page <= MAX_PAGES; page++) {
                    let res = null;
                    if (!workerDisabled) {
                        res = await fetchMcpPublicAssetsFromWorker(cat, page, 200, 900, 9500);
                        if (!res || !res.ok || !Array.isArray(res.items)) {
                            workerDisabled = true;
                            res = null;
                        }
                    }
                    if (!res && canUseGas) {
                        res = await callWebAppPost('mcp_catalog_assets', Object.assign({
                            category: cat,
                            page: page,
                            pageSize: 200,
                            forceRefresh: effectiveForce
                        }, auth), 15000);
                    }
                    if (!res || !res.ok || !Array.isArray(res.items) || res.items.length === 0) {
                        if (page > 1 && lastHasMore) failedMidPagination = true;
                        break;
                    }
                    for (let i = 0; i < res.items.length; i++) {
                        const it = res.items[i];
                        const dk = cleanStr((it && (it.file_id || it.drive_view_url || it.display_name)) || '');
                        if (dk && seenIds.has(dk)) continue;
                        if (dk) seenIds.add(dk);
                        merged.push(it);
                    }
                    lastHasMore = Boolean(res.has_more);
                    if (!lastHasMore) break;
                }
                _mcpTaxonomyPendingForceByCat[cat] = false;
                if (merged.length > 0 && !(failedMidPagination && Array.isArray(existingItems) && existingItems.length > merged.length)) {
                    visualState.mcpTaxonomyLoadedAt[cat] = Date.now();
                    visualState.mcpTaxonomyAssetsByCategory[cat] = merged;
                    saveVisualTaxonomyCacheToLocalStorage();
                    _visualTargetsDirty = true;
                    rebuildVisualTargetsCatalog(true);
                    return true;
                }
            } catch (eMcpAssets) {}
            return false;
        })();
        _mcpTaxonomyInFlightByCat[cat] = reqPromise;
        try {
            return await reqPromise;
        } finally {
            if (_mcpTaxonomyInFlightByCat[cat] === reqPromise) {
                delete _mcpTaxonomyInFlightByCat[cat];
            }
        }
    }

    function hydrateAllMcpTaxonomyCategoriesInFotos(forceRefresh, opts) {
        const modes = ['COVER', 'FABRIC_WOOD', 'FABRIC', 'WOOD', 'MATERIAL'];
        const eagerAll = Boolean(opts && opts.eagerAll === true);
        const isManual = Boolean(opts && opts.manual === true);
        const allowForce = Boolean(forceRefresh && (isManual || eagerAll));
        if (eagerAll) {
            return Promise.all(modes.map((m) => hydrateVisualTargetsFromMcpCategoryInFotos(m, !!forceRefresh).catch(() => false)));
        }
        const activeMode = String((visualState && visualState.workMode) || 'SKU').toUpperCase();
        const tasks = [];
        for (let i = 0; i < modes.length; i++) {
            const m = modes[i];
            const meta = VISUAL_WORK_MODE_META_FOTOS[m];
            const cat = meta && meta.mcpCategory;
            if (m === activeMode) {
                tasks.push(hydrateVisualTargetsFromMcpCategoryInFotos(m, allowForce).catch(() => false));
            } else if (allowForce && cat) {
                _mcpTaxonomyPendingForceByCat[cat] = true;
            }
        }
        return Promise.all(tasks);
    }

    function compactVisualOverrideKeyFotos(prefix, rawKey) {
        const clean = String(rawKey || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[^A-Z0-9_ -]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return '';
        const full = prefix + clean;
        if (full.length <= 58) return full;
        let h = 2166136261;
        for (let i = 0; i < clean.length; i++) {
            h ^= clean.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        const hash8 = (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
        const maxStem = Math.max(8, 50 - prefix.length);
        return prefix + clean.slice(0, maxStem).trim() + '_' + hash8;
    }

    const DEFAULT_WOOD_SWATCHES_FOTOS = (function buildDefaultWoodSwatchesFotos() {
        const pairs = [
            ['BELLOTA ARTEX', '1jmUL8QeEN7ZneS0Od9zd2O89yn1HJeNV'],
            ['CAMEL ARTC', '1tvAuI_UncBB5g_gioiblyOkL7VxAVC0y'],
            ['ESPIGA ATX', '1x7MiM15EuEDZ1JOiO3sg7Bm_xDefsR7n'],
            ['GINGER SKANOR', '1hOlPkHT9G6snRpcCs83Vqj8x7ZkAvglY'],
            ['HABANO ATX', '17wdbsUu5c2oIXGLFCmZ2_ijL9AXPzjtn'],
            ['MADERA KASAM', '1lregsGb_cffKVFOO9INpSCUzTmv96Dnr'],
            ['NOCHE ATX', '1rtGHK0czW7DIEX3uW-eTAb9wUt2347FW'],
            ['NOGAL CHAVOYA', '1g79_faoLRWwXT-Xo3va33E8LqceOdK71'],
            ['NOGAL SKANOR', '1S63fCXcQnciqACYzX4_c2O6GWjJDTnrM'],
            ['NOGAL YOI', '1oV-AD6PW9KrZvSNHRcUDTkedcIEO_1I2'],
            ['NUEZ MOBEL INN', '1bYK_yd_FxB068b6xa5lPnWywr7qKsrZS'],
            ['PALO DE ROSA SKANOR', '17EPrJrIXuW8JiUajsZJXlyHgGt8Ur5dT'],
            ['PAROTA BARSA', '1pTmpK3UJhRwVILV9jnwhfDM7VUG57fQ5'],
            ['PAROTA BLOQUEART', '1_MqpkKNHRxTY60Q7z_yHe6mLSMMGAs0X'],
            ['PAROTA CASA AURA', '1jzVG_TQb0vo3wqDVK_rG3eOpJPOfgD9k'],
            ['PAROTA MOBEL INN', '1xe8pC3qjn6PwRMuOWuEvAAEGqsXS61gS'],
            ['PAROTA REVICA', '15MFirKRhBxEI5a95ORFpPc5d3cFlImh3'],
            ['PAROTA SKANOR', '1IIS0teeWDXTAvOjt_9wad16hgdKBr21L'],
            ['PAROTA VANGARDI', '1ZNz_5OyESFMDTEGDCsSA9VajsJ_20niR'],
            ['PAROTA YOI', '1PyY2qKpl0DcWSb-z9Ro0XHHGnhE-i61E'],
            ['ROSA MORADA ACEITE WHITE LUX', '1F8BXPaq8c7hsHsceNBKcBn4qibtSfX-5'],
            ['ROSA MORADA BARSA', '11mtWQdUDna0NY7H8ByqsDcirfM0vlc7J'],
            ['ROSA MORADA CHAVOYA', '1VPiMBn-fkzTWUDXOfkZiflVpopMHB7A0'],
            ['ROSA MORADA CLARA LUIS PEDRO', '1HsvWAhnrYYmh4onu1_MKaLCdq_ttvbEg'],
            ['ROSA MORADA LUX FACTORI', '1bQAXEl8vKmHCNZrojNgiFpo1lYXtZEqT'],
            ['ROSA MORADA MR FURNITURE', '1zwJMUcnJ-6HaL3YkfmTHBy9vEBnk4a2U'],
            ['ROSA MORADA YOI', '1q9h-KKXsLWV1ayMsjnalnsGA5j5OVU-W'],
            ['TABACO ARTEX', '1vmrA0h1ZS1fYHMCAgBuKX13jBvMowaK1'],
            ['TABACO CLARO BARSA', '1MdGLIMP-TdIyuqUgCpflwO7K_8SXUA4V'],
            ['TACUBA ARTEX', '1z6v5DsNBTui5-tqj8u17sj8H_bVRcnkm'],
            ['TECA ENTINTADO SKANOR', '1ZnbTMhNvEKRLDst1qnvJD-gunLHeHlaF'],
            ['TECA SKANOR', '1V-79ezpoTDDAd8cDwzp89lfoSMJoN9Ox'],
            ['TZALAM BARSA', '1Ssl8rC2jS1geqEG_monA6EzjZ_1XNC-_'],
            ['TZALAM CHAVOYA', '1GcCznfI3-X62IiV1Cz1wnE5H2hAuGZ7i']
        ];
        const map = {};
        for (let i = 0; i < pairs.length; i++) {
            const name = pairs[i][0];
            const fid = pairs[i][1];
            const key = compactVisualOverrideKeyFotos('VWOD:', name);
            if (!key) continue;
            map[key] = {
                sku: key,
                status: 'VISIBLE',
                name: name,
                category: 'WOOD_SWATCH',
                note: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing'
            };
        }
        return map;
    })();

    const FOTOS_WOOD_SPECIES_CORE_RE = /\b(ROSA\s+MORADA|PAROTA|TZALAM|NOGAL|TECA|ENCINO|ROBLE|CEDRO|PINO|CAOBA|FRESNO|HAYA|OKUME|MAPLE|ABEDUL|PALO\s+DE\s+ROSA|MADERA|CHAPA|MELAMINA|MDF|TRIPLAY|ALAMO|BANAK|PRIMAVERA|CEREZO|EBANO|WENGUE|BAMBU)\b/i;
    const FOTOS_WOOD_FINISH_RE = /\b(TABACO|TACUBA|BELLOTA|ESPIGA|HABANO|CAMEL|GINGER|NOCHE|NUEZ)\b/i;
    const FOTOS_WOOD_PROVIDER_RE = /\b(BARSA|YOI|SKANOR|CHAVOYA|ARTEX|ATX|ARTC|KASAM|MOBEL\s+INN|BLOQUEART|CASA\s+AURA|REVICA|VANGARDI|LUX\s+FACTOR[IY]|LUIS\s+PEDRO|MR\s+FURNITURE)\b/i;
    const FOTOS_NON_WOOD_ONLY_RE = /^(MARMOL|MARBOL|TRAVERTINO|ONIX|PIEDRA|GRANITO|CUARZO|CRISTAL|VIDRIO|ESPEJO|METAL|ACERO|ALUMINIO|HIERRO|HERRERIA|LATON|BRONCE|COBRE|CERAMICA|PORCELANA|PORCELANATO|RESINA|PLASTICO|POLIPROPILENO|RATAN|RATTAN|MIMBRE|CUERDA|SOGA|FIBRA|CONCRETO|CEMENTO|N\/A|NA|NO APLICA|NINGUNA|NINGUNO|SIN MADERA|-)$/i;
    const FOTOS_WOOD_ALLOWED_TOKENS = new Set([
        'ROSA', 'MORADA', 'PAROTA', 'TZALAM', 'NOGAL', 'TECA', 'ENCINO', 'ROBLE', 'CEDRO', 'PINO',
        'CAOBA', 'FRESNO', 'HAYA', 'OKUME', 'MAPLE', 'ABEDUL', 'PALO', 'TABACO', 'TACUBA', 'BELLOTA',
        'ESPIGA', 'HABANO', 'MADERA', 'CHAPA', 'MELAMINA', 'MDF', 'TRIPLAY', 'ALAMO', 'BANAK',
        'PRIMAVERA', 'CEREZO', 'EBANO', 'WENGUE', 'BAMBU', 'CAMEL', 'GINGER', 'NOCHE', 'NUEZ',
        'TONO', 'NATURAL', 'CLARO', 'CLARA', 'OSCURO', 'OSCURA', 'MATE', 'SEMI', 'BRILLANTE',
        'SATIN', 'SATINADO', 'SATINADA', 'ENTINTADO', 'ENTINTADA', 'ACEITE', 'WHITE', 'BLANCO',
        'BLANCA', 'NEGRO', 'NEGRA', 'CAFE', 'CHOCOLATE', 'MIEL', 'AHUMADO', 'AHUMADA', 'NOGALADO',
        'AVELLANA', 'CARAMELO', 'CENIZA', 'GRIS', 'BEIGE', 'DORADO', 'LACA', 'BARNIZ', 'ACABADO',
        'CEPILLADO', 'RUSTICO', 'RUSTICA', 'SOLIDA', 'SOLIDO', 'MACIZA', 'MACIZO', 'EN', 'CON',
        'SIN', 'DE', 'AL', 'DEL', 'LA', 'EL', 'Y', 'BASE', 'PATAS', 'CUBIERTA',
        'BARSA', 'YOI', 'SKANOR', 'CHAVOYA', 'ARTEX', 'ATX', 'ARTC', 'KASAM', 'MOBEL', 'INN',
        'BLOQUEART', 'CASA', 'AURA', 'REVICA', 'VANGARDI', 'LUX', 'FACTORI', 'FACTORY', 'LUIS',
        'PEDRO', 'MR', 'FURNITURE', 'HAKO', 'KAI', 'CREATA', 'MOBA', 'MONTE'
    ]);

    function isPureWoodDescriptorFotos(rawText) {
        const norm = plainVisToken(rawText);
        if (!norm) return false;
        const hasCore = FOTOS_WOOD_SPECIES_CORE_RE.test(norm) || (FOTOS_WOOD_FINISH_RE.test(norm) && FOTOS_WOOD_PROVIDER_RE.test(norm));
        if (!hasCore) return false;
        const toks = norm.split(/\s+/).filter(Boolean);
        return toks.length > 0 && toks.every((t) => FOTOS_WOOD_ALLOWED_TOKENS.has(t));
    }

    function plainVisToken(raw) {
        return String(raw || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizePlainLowerVis(raw) {
        return String(raw || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function cleanFabricVariationNameFotos(rawText) {
        let s = plainVisToken(String(rawText || '').replace(/\b\d+(?:\.\d+)?\s*(?:X|×)\s*\d+(?:\.\d+)?(?:\s*(?:X|×)\s*\d+(?:\.\d+)?)?\s*(?:CM|MM|M|MTS)?\b/gi, ' '));
        if (!s) return '';
        s = s.replace(/\s*(?:\/|\||·)?\s*\bCOORD\.?\b[\s\S]*$/i, '').trim();
        s = s.replace(/^(?:(?:CON|SIN)\s+BRAZOS?\s+|BRAZO\s+(?:DER(?:ECHO|EHO)?|IZQ(?:UIERDO)?)\s+|(?:DERECHO|DEREHO|IZQUIERDO|DER|IZQ|CENTRAL|MODULAR|IND|INV|TELA|3P|2P|1P)\s+)+/i, '').trim();
        s = s.replace(/^(?:DE|DEL|EN|CON|LA|EL)\s+/i, '').trim();
        return s.replace(/\s+/g, ' ').trim();
    }

    function loadVisualTaxonomyCacheFromLocalStorage() {
        if (_visualTaxonomyCacheHydrated) return;
        _visualTaxonomyCacheHydrated = true;
        try {
            const raw = localStorage.getItem(VISUAL_TAXONOMY_CACHE_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return;
            const cats = ['portadas', 'tela_madera', 'telas', 'maderas', 'materiales'];
            const byCat = (parsed.items && typeof parsed.items === 'object') ? parsed.items : {};
            const loadedAt = (parsed.loadedAt && typeof parsed.loadedAt === 'object') ? parsed.loadedAt : {};
            let anyLoaded = false;
            for (let i = 0; i < cats.length; i++) {
                const c = cats[i];
                if (Array.isArray(visualState.mcpTaxonomyAssetsByCategory[c]) && visualState.mcpTaxonomyAssetsByCategory[c].length > 0) continue;
                const arr = byCat[c];
                if (!Array.isArray(arr) || !arr.length) continue;
                visualState.mcpTaxonomyAssetsByCategory[c] = arr;
                visualState.mcpTaxonomyLoadedAt[c] = Number(loadedAt[c] || parsed.ts || 0);
                anyLoaded = true;
            }
            if (anyLoaded) _visualTargetsDirty = true;
        } catch (e) {}
    }

    function saveVisualTaxonomyCacheToLocalStorage() {
        try {
            const cats = ['portadas', 'tela_madera', 'telas', 'maderas', 'materiales'];
            const slimItems = {};
            const loadedAtOut = {};
            const srcItems = visualState.mcpTaxonomyAssetsByCategory || {};
            const srcAt = visualState.mcpTaxonomyLoadedAt || {};
            for (let i = 0; i < cats.length; i++) {
                const c = cats[i];
                const arr = srcItems[c];
                if (!Array.isArray(arr) || !arr.length) continue;
                const compact = [];
                for (let j = 0; j < arr.length; j++) {
                    const it = arr[j];
                    if (!it || !it.file_id) continue;
                    compact.push({
                        file_id: cleanStr(it.file_id),
                        display_name: cleanStr(it.display_name || it.label || it.file_name || it.raw_name || ''),
                        drive_view_url: cleanStr(it.drive_view_url || it.url_drive || ''),
                        folder_path: cleanStr(it.folder_path || it.folder_name || '')
                    });
                }
                if (compact.length) {
                    slimItems[c] = compact;
                    loadedAtOut[c] = Number(srcAt[c] || Date.now());
                }
            }
            localStorage.setItem(VISUAL_TAXONOMY_CACHE_STORAGE_KEY, JSON.stringify({
                ts: Date.now(),
                items: slimItems,
                loadedAt: loadedAtOut
            }));
        } catch (e) {}
    }

    function loadVisualOverridesFromLocalStorage() {
        loadVisualTaxonomyCacheFromLocalStorage();
        try {
            const raw = localStorage.getItem(VISUAL_OVERRIDES_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    visualState.overridesMap = parsed;
                    return;
                }
            }
        } catch (e) {}
        visualState.overridesMap = {};
    }

    function saveVisualOverridesToLocalStorage() {
        try {
            localStorage.setItem(VISUAL_OVERRIDES_STORAGE_KEY, JSON.stringify(visualState.overridesMap || {}));
        } catch (eQuota) {
            try {
                const slim = {};
                const src = visualState.overridesMap || {};
                Object.keys(src).forEach((k) => {
                    const entry = src[k];
                    if (!entry) return;
                    const note = String(entry.note || '');
                    slim[k] = note.indexOf('data:image/') === 0
                        ? Object.assign({}, entry, { note: entry.localFileId || '' })
                        : entry;
                });
                localStorage.setItem(VISUAL_OVERRIDES_STORAGE_KEY, JSON.stringify(slim));
            } catch (e2) {}
        }
    }

    function hashFastStrFotos(h, raw) {
        const s = raw ? String(raw) : '';
        const len = s.length;
        h = Math.imul(h ^ len, 16777619);
        if (len === 0) return h;
        if (len <= 160) {
            for (let i = 0; i < len; i++) {
                h = Math.imul(h ^ s.charCodeAt(i), 16777619);
            }
            return h;
        }
        // Sample head, mid, and tail so even multi-MB data URLs hash in O(1)
        for (let i = 0; i < 64; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        const mid = (len >> 1) - 16;
        for (let i = mid; i < mid + 32; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        for (let i = len - 64; i < len; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        return h;
    }

    function computeQuickOverridesSigFotos(mapObj) {
        const map = (mapObj && typeof mapObj === 'object') ? mapObj : {};
        const keys = Object.keys(map);
        let h1 = 2166136261;
        let h2 = 5381;
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const ov = map[k];
            h1 = hashFastStrFotos(h1, k);
            if (ov) {
                h1 = hashFastStrFotos(h1, ov.status);
                h1 = hashFastStrFotos(h1, ov.name);
                h1 = hashFastStrFotos(h1, ov.note);
                h2 = ((h2 << 5) + h2 + (ov.note ? ov.note.length : 0) + (ov.status ? ov.status.charCodeAt(0) : 0)) | 0;
            }
        }
        return keys.length + ':' + (h1 >>> 0).toString(36) + ':' + (h2 >>> 0).toString(36);
    }

    function computeCatalogCacheSigFotos() {
        const prods = Array.isArray(state.products) ? state.products : [];
        const len = prods.length;
        let h = 2166136261;
        h = Math.imul(h ^ len, 16777619);
        if (len > 0) {
            const idxs = [0, len >> 2, len >> 1, (len * 3) >> 2, len - 1];
            for (let i = 0; i < idxs.length; i++) {
                const p = prods[idxs[i]];
                if (!p) continue;
                h = hashFastStrFotos(h, p.sku);
                h = hashFastStrFotos(h, p.tl);
                h = hashFastStrFotos(h, p.md);
                h = hashFastStrFotos(h, p.cm);
                h = hashFastStrFotos(h, p.photoUrl);
            }
        }
        const packLen = (typeof window !== 'undefined' && Array.isArray(window.CREATA_INV_DATA)) ? window.CREATA_INV_DATA.length : 0;
        return len + ':' + (h >>> 0).toString(36) + ':' + packLen;
    }

    function computeVisualTargetsRebuildSigFotos() {
        const ovSig = computeQuickOverridesSigFotos(visualState.overridesMap);
        const catSig = computeCatalogCacheSigFotos();
        const driveLen = Array.isArray(state.loadedDriveFiles) ? state.loadedDriveFiles.length : 0;
        const cats = ['portadas', 'tela_madera', 'telas', 'maderas', 'materiales'];
        let mcpSig = '';
        for (let i = 0; i < cats.length; i++) {
            const c = cats[i];
            const arr = visualState.mcpTaxonomyAssetsByCategory && visualState.mcpTaxonomyAssetsByCategory[c];
            const at = (visualState.mcpTaxonomyLoadedAt && visualState.mcpTaxonomyLoadedAt[c]) || 0;
            mcpSig += (Array.isArray(arr) ? arr.length : 0) + '@' + at + ',';
        }
        return catSig + '|' + ovSig + '|' + driveLen + '|' + mcpSig;
    }

    function syncVisualDrivePhotoUrlMapFotos(force) {
        const c = visualState.covers;
        const fw = visualState.fabricWoods;
        const f = visualState.fabrics;
        const w = visualState.woods;
        const m = visualState.materials;
        const cL = Array.isArray(c) ? c.length : 0;
        const fwL = Array.isArray(fw) ? fw.length : 0;
        const fL = Array.isArray(f) ? f.length : 0;
        const wL = Array.isArray(w) ? w.length : 0;
        const mL = Array.isArray(m) ? m.length : 0;
        const prev = _visualDrivePhotoMapRefs;
        if (!force && prev &&
            prev[0] === c && prev[1] === cL &&
            prev[2] === fw && prev[3] === fwL &&
            prev[4] === f && prev[5] === fL &&
            prev[6] === w && prev[7] === wL &&
            prev[8] === m && prev[9] === mL) {
            return _visualDrivePhotoUrlMap;
        }
        const nextMap = new Map();
        const lists = [c, fw, f, w, m];
        for (let li = 0; li < lists.length; li++) {
            const arr = lists[li];
            if (!Array.isArray(arr)) continue;
            for (let i = 0; i < arr.length; i++) {
                const it = arr[i];
                if (!it || !it.drivePhotoUrl) continue;
                const uk = String(it.overrideKey || '').toUpperCase();
                if (uk && !nextMap.has(uk)) {
                    nextMap.set(uk, cleanStr(it.drivePhotoUrl));
                }
            }
        }
        _visualDrivePhotoUrlMap = nextMap;
        _visualDrivePhotoMapRefs = [c, cL, fw, fwL, f, fL, w, wL, m, mL];
        return nextMap;
    }

    function getVisualOverridePhotoUrlInFotos(overrideKey) {
        const k = String(overrideKey || '').trim().toUpperCase();
        if (!k) return '';
        if (visualState.overridesMap && Object.prototype.hasOwnProperty.call(visualState.overridesMap, k)) {
            const ovr = visualState.overridesMap[k];
            if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') return '';
            const rawUrl = cleanStr(ovr.note);
            if (rawUrl && (/^https?:\/\//i.test(rawUrl) || /^data:image\//i.test(rawUrl))) {
                return rawUrl;
            }
            // R4: si override VISIBLE tiene note vacío, continuar hacia MCP / defaults
        }
        // R3: MCP vivo en drivePhotoUrl tiene prioridad sobre DEFAULT_WOOD_SWATCHES_FOTOS (O(1) Map)
        const driveUrl = syncVisualDrivePhotoUrlMapFotos(false).get(k);
        if (driveUrl) return driveUrl;
        if (k.indexOf('VWOD:') === 0 && DEFAULT_WOOD_SWATCHES_FOTOS[k]) {
            return cleanStr(DEFAULT_WOOD_SWATCHES_FOTOS[k].note);
        }
        return '';
    }

    function resolveVisualThumbSrcInFotos(rawUrl, sizePx) {
        const u = cleanStr(rawUrl);
        if (!u) return '';
        if (/^data:image\//i.test(u)) return u;
        const fid = extractDriveFileId(u);
        if (fid) {
            const rev = extractDrivePhotoRevInFotos(u);
            return 'https://lh3.googleusercontent.com/d/' + fid + '=w' + (Number(sizePx) || 400) + (rev ? ('?v=' + encodeURIComponent(rev)) : '');
        }
        return /^https?:\/\//i.test(u) ? u : '';
    }

    function broadcastVisualOverrideUpdateToCotizador(overrideKey, overrideObj, deleted) {
        const msg = {
            type: 'CREATA_VISUAL_OVERRIDE_SAVED',
            source: 'fotos',
            tabId: FOTOS_TAB_ID,
            overrideKey: String(overrideKey || '').trim().toUpperCase(),
            override: deleted ? null : (overrideObj || null),
            deleted: !!deleted,
            ts: Date.now()
        };
        try {
            if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
                window.parent.postMessage(msg, '*');
            }
        } catch (e) {}
        try {
            if (_fotosSyncChannel) _fotosSyncChannel.postMessage(msg);
        } catch (e3) {}
    }

    const FOTOS_VFAB_GENERIC_SINGLE_TOKENS = new Set([
        'TELA', 'COLOR', 'ESTANDAR', 'CLARO', 'OSCURO', 'NATURAL', 'MEDIO', 'LINO', 'PIEL',
        'BEIGE', 'BLANCO', 'BLANCA', 'WHITE', 'NEGRO', 'NEGRA', 'BLACK',
        'GRIS', 'GREY', 'GRAY', 'AZUL', 'BLUE', 'VERDE', 'GREEN',
        'ROJO', 'ROJA', 'RED', 'CAFE', 'BROWN', 'MARRON', 'ARENA', 'SAND',
        'CREMA', 'CREAM', 'HUESO', 'BONE', 'IVORY', 'MARFIL',
        'DORADO', 'ORO', 'GOLD', 'PLATA', 'SILVER', 'BRONCE', 'ROSA', 'PINK',
        'TERRACOTA', 'TAUPE', 'CAMEL', 'CHOCOLATE', 'OLIVO', 'OLIVE',
        'MOSTAZA', 'MUSTARD', 'OCRE', 'CRUDO', 'PERLA', 'PEARL',
        'SNOW', 'FLAX', 'ECRU', 'OAT', 'TOAST', 'ALABASTER', 'PIEDRA', 'STONE'
    ]);

    function getCompiledFabricEntriesFotos(ovSigOpt) {
        const map = visualState.overridesMap || {};
        const sig = ovSigOpt || computeQuickOverridesSigFotos(map);
        if (_compiledFabricCache && _compiledFabricCache.sig === sig) {
            return _compiledFabricCache;
        }
        const entries = [];
        const byKey = new Map();
        const byPlain = new Map();
        const bySorted = new Map();
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            const k = String(keys[i] || '').trim().toUpperCase();
            if (!k || k.indexOf('VFAB:') !== 0) continue;
            const ovr = map[keys[i]];
            if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') continue;
            const rawUrl = cleanStr(ovr.note);
            if (!rawUrl || (!/^https?:\/\//i.test(rawUrl) && !/^data:image\//i.test(rawUrl))) continue;
            const rawName = cleanStr(ovr.name || k.slice(5));
            let label = cleanFabricVariationNameFotos(rawName) || rawName;
            const rawTokens = plainVisToken(rawName).split(' ').filter((w) => w.length >= 2);
            let tokens = plainVisToken(label).split(' ').filter((w) => w.length >= 2);
            if (tokens.length === 1 && FOTOS_VFAB_GENERIC_SINGLE_TOKENS.has(tokens[0]) && rawTokens.length >= 2) {
                label = rawName;
                tokens = rawTokens;
            }
            const strippedWood = plainVisToken(label)
                .replace(/\bROSA\s+MORADA(?:\s+(?:TONO\s+)?(?:NATURAL|BARSA|YOI|CHAVOYA|CLARA|OSCURA|NOGAL))?\b/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            if (strippedWood) {
                tokens = strippedWood.split(' ').filter((w) => w.length >= 2);
            }
            if (!tokens.length) continue;
            const plain = tokens.join(' ');
            const sortedKey = tokens.slice().sort().join(' ');
            const entry = {
                _idx: entries.length,
                overrideKey: k,
                label: rawName.toUpperCase(),
                url: rawUrl,
                plain: plain,
                sortedKey: sortedKey,
                tokens: tokens,
                tokenSet: new Set(tokens),
                isGenericSingle: tokens.length === 1 && FOTOS_VFAB_GENERIC_SINGLE_TOKENS.has(tokens[0])
            };
            entries.push(entry);
            if (!byKey.has(k)) byKey.set(k, entry);
            if (!byPlain.has(plain)) byPlain.set(plain, entry);
            if (!bySorted.has(sortedKey)) bySorted.set(sortedKey, entry);
        }
        _compiledFabricCache = { sig: sig, entries: entries, byKey: byKey, byPlain: byPlain, bySorted: bySorted };
        return _compiledFabricCache;
    }

    function getUploadedFabricEntriesInFotos() {
        return getCompiledFabricEntriesFotos().entries;
    }

    function getProdVisMetaFotos(prod) {
        if (!prod || typeof prod !== 'object') return null;
        const rawCat = cleanStr(prod.categoria || '');
        const rawTipo = cleanStr(prod.tipo || '');
        const rawName = cleanStr(prod.displayName || prod.colBName || '');
        const rawTl = cleanStr(prod.tl);
        const rawCt = cleanStr(prod.ct);
        const rawMd = cleanStr(prod.md);
        const rawCm = cleanStr(prod.cm);
        const rawProv = cleanStr(prod.proveedor || prod.p);
        const rawVar = cleanStr(prod.variante || '');
        const rawAcab = cleanStr(prod.acabado || '');
        if (_prodVisNormCache) {
            const cached = _prodVisNormCache.get(prod);
            if (cached &&
                cached.rawCat === rawCat &&
                cached.rawTipo === rawTipo &&
                cached.rawName === rawName &&
                cached.rawTl === rawTl &&
                cached.rawCt === rawCt &&
                cached.rawMd === rawMd &&
                cached.rawCm === rawCm &&
                cached.rawProv === rawProv &&
                cached.rawVar === rawVar &&
                cached.rawAcab === rawAcab) {
                return cached;
            }
        }
        const catTok = plainVisToken(rawCat);
        const nameTok = plainVisToken(rawName);
        const typeNameTok = plainVisToken(rawTipo + ' ' + rawName);
        const meta = {
            rawCat: rawCat,
            rawTipo: rawTipo,
            rawName: rawName,
            rawTl: rawTl,
            rawCt: rawCt,
            rawMd: rawMd,
            rawCm: rawCm,
            rawProv: rawProv,
            rawVar: rawVar,
            rawAcab: rawAcab,
            catTok: catTok,
            nameTok: nameTok,
            typeNameTok: typeNameTok,
            fabCandidates: null,
            fabDisallowed: null,
            woodComputed: false,
            woodSkip: false,
            woodCands: null
        };
        if (_prodVisNormCache) _prodVisNormCache.set(prod, meta);
        return meta;
    }

    function matchFabricWithCompiledFotos(prod, compiled, ignoreExplicit) {
        if (!prod) return null;
        if (!ignoreExplicit) {
            if (prod._fabricSwatchKey === '__NONE__') return null;
            if (prod._fabricSwatchKey) {
                const explicitUrl = getVisualOverridePhotoUrlInFotos(prod._fabricSwatchKey);
                if (explicitUrl) {
                    const ovr = visualState && visualState.overridesMap && visualState.overridesMap[prod._fabricSwatchKey];
                    const lbl = cleanStr(prod.tela || prod.tl || (ovr && ovr.name) || prod._fabricSwatchKey.slice(5)).toUpperCase();
                    return { overrideKey: prod._fabricSwatchKey, label: lbl, url: explicitUrl };
                }
            }
        }
        const entries = compiled && compiled.entries;
        if (!entries || !entries.length) return null;

        const pm = getProdVisMetaFotos(prod);
        if (pm.fabDisallowed === null) {
            const tlClean = pm.rawTl;
            const ctClean = pm.rawCt;
            const hasRealFabricCols = Boolean(
                (tlClean && !isPureWoodDescriptorFotos(tlClean)) ||
                (ctClean && !isPureWoodDescriptorFotos(ctClean))
            );
            if (!hasRealFabricCols) {
                const catTok = pm.catTok;
                const typeNameTok = pm.typeNameTok;
                const hasUph = /\b(SILLA|SILLON|SOFA|SALA|LOVESEAT|LOVE\s+SEAT|MODULAR|CHAISE|COJIN|COJINES|CABECERA|CAMA|BANCO|TABURETE|PERIQUERA|POUF|PUF|OTTOMAN|OTOMAN|CAMASTRO|TAPIZ|TELA|PIEL|LINO|BOUCLE|VELVET|TERCIOPELO|CHENILLE|BAUL)\b/i.test(typeNameTok);
                pm.fabDisallowed = (!hasUph && (catTok === 'MESAS' || catTok === 'MESAS DE CENTRO LATERALES' || catTok === 'BUFETERAS CREDENZAS' || catTok === 'ILUMINACION' || catTok === 'ESPEJOS ARTE' || /\b(MESA|COMEDOR|CREDENZA|BUFETERA|BURO|CONSOLA|ESCRITORIO|LIBRERO|MUEBLE\s+TV|PEDESTAL|BASE|CUBIERTA|ESPEJO|CUADRO|LAMPARA|CANDIL|ARBOTANTE|MACETA|FLORERO|JARRON|FOLLAJE|BOTELLA|ESCULTURA|RELOJ)\b/i.test(typeNameTok)));
            } else {
                pm.fabDisallowed = false;
            }
        }
        if (pm.fabDisallowed) return null;

        let candInfos = pm.fabCandidates;
        if (!candInfos) {
            candInfos = [];
            const seenCands = new Set();
            const addCand = (raw) => {
                if (!raw || isPureWoodDescriptorFotos(raw)) return;
                const c = cleanFabricVariationNameFotos(raw);
                if (!c || seenCands.has(c) || isPureWoodDescriptorFotos(c)) return;
                seenCands.add(c);
                const cTokens = plainVisToken(c).split(' ').filter((w) => w.length >= 2);
                candInfos.push({
                    overrideKey: compactVisualOverrideKeyFotos('VFAB:', c),
                    tokens: cTokens,
                    tokenSet: cTokens.length ? new Set(cTokens) : null,
                    plain: cTokens.join(' '),
                    sortedKey: cTokens.length ? cTokens.slice().sort().join(' ') : '',
                    allWoodAllowed: cTokens.length ? cTokens.every((t) => FOTOS_WOOD_ALLOWED_TOKENS.has(t)) : true
                });
            };
            if (pm.rawTl && pm.rawCt) addCand(pm.rawTl + ' ' + pm.rawCt);
            addCand(pm.rawTl);
            if (pm.rawVar) pm.rawVar.split(/\s*[·|\/]\s*/).forEach(addCand);
            if (pm.rawAcab) pm.rawAcab.split(/\s*[·|\/]\s*/).forEach(addCand);
            addCand(pm.rawCt);
            if (pm.rawName) addCand(pm.rawName);
            pm.fabCandidates = candInfos;
        }
        if (!candInfos.length) return null;

        // 1) Exact VFAB override key match (O(1))
        for (let i = 0; i < candInfos.length; i++) {
            const exact = compiled.byKey.get(candInfos[i].overrideKey);
            if (exact) return exact;
        }
        // 2) Exact plain or word-order-independent match (O(1), preserves first-entry parity)
        for (let i = 0; i < candInfos.length; i++) {
            const ci = candInfos[i];
            if (!ci.tokens.length) continue;
            const hitP = compiled.byPlain.get(ci.plain);
            const hitS = compiled.bySorted.get(ci.sortedKey);
            if (hitP && hitS) return hitP._idx <= hitS._idx ? hitP : hitS;
            if (hitP) return hitP;
            if (hitS) return hitS;
        }
        // 3) Subset match (using precomputed entry tokenSet)
        let best = null;
        let bestScore = 0;
        for (let i = 0; i < candInfos.length; i++) {
            const ci = candInfos[i];
            const cTokens = ci.tokens;
            if (!cTokens.length || ci.allWoodAllowed) continue;
            const cSet = ci.tokenSet;
            const cLen = cTokens.length;
            for (let j = 0; j < entries.length; j++) {
                const e = entries[j];
                if (e.isGenericSingle) continue;
                const eTokens = e.tokens;
                const eLen = eTokens.length;
                let allEntryInCand = true;
                for (let t = 0; t < eLen; t++) {
                    if (!cSet.has(eTokens[t])) { allEntryInCand = false; break; }
                }
                let allCandInEntry = false;
                if (!allEntryInCand && cLen >= 2) {
                    const eSet = e.tokenSet;
                    allCandInEntry = true;
                    for (let t = 0; t < cLen; t++) {
                        if (!eSet.has(cTokens[t])) { allCandInEntry = false; break; }
                    }
                }
                if (allEntryInCand || allCandInEntry) {
                    const score = (allEntryInCand ? eLen * 10 : cLen * 8) - Math.abs(eLen - cLen);
                    if (score > bestScore) {
                        bestScore = score;
                        best = e;
                    }
                }
            }
        }
        return best;
    }

    function findMatchingUploadedFabricForProduct(prod) {
        if (!prod) return null;
        if (prod._fabricSwatchKey === '__NONE__') return null;
        if (prod._fabricSwatchKey) {
            const explicitUrl = getVisualOverridePhotoUrlInFotos(prod._fabricSwatchKey);
            if (explicitUrl) {
                const ovr = visualState && visualState.overridesMap && visualState.overridesMap[prod._fabricSwatchKey];
                const lbl = cleanStr(prod.tela || prod.tl || (ovr && ovr.name) || prod._fabricSwatchKey.slice(5)).toUpperCase();
                return { overrideKey: prod._fabricSwatchKey, label: lbl, url: explicitUrl };
            }
        }
        return matchFabricWithCompiledFotos(prod, getCompiledFabricEntriesFotos(), true);
    }

    const NON_WOOD_MATERIAL_ONLY_RE_FOTOS = /^(MARMOL|MARBOL|TRAVERTINO|ONIX|PIEDRA|GRANITO|CUARZO|CRISTAL|VIDRIO|ESPEJO|METAL|ACERO|ALUMINIO|HIERRO|HERRERIA|LATON|BRONCE|COBRE|CERAMICA|PORCELANA|PORCELANATO|RESINA|PLASTICO|POLIPROPILENO|RATAN|RATTAN|MIMBRE|CUERDA|SOGA|FIBRA|CONCRETO|CEMENTO|PINO|PINO\s+ESTUFADO|MADERA\s+DE\s+PINO|MDF|TRIPLAY|CONTRACHAPADO|AGLOMERADO|POLIESTER|ESPUMA|DELCRON|N\/A|NA|NO APLICA|NINGUNA|NINGUNO|SIN MADERA|-)$/i;
    const WOOD_PROVIDER_RE_FOTOS = /^(?:BARSA|ARTEX|ATX|ARTC|BGA|COSTA|CRISS|DIANA|DILU|DISE|DUKE|HAKO|HEMA|INHABIT|KASA|KUA|LUX|FACTORI|FACTORY|MARMOL|MOBEL|INN|MUEBLES|NORDICO|NOVO|OAXACA|PACIFICO|PALMA|QUINTA|RIVIERA|SOLARIS|TULUM|VALENCIA|VENECIA)$/i;
    const WOOD_FILLER_TOKENS_FOTOS = new Set(['MADERA', 'DE', 'EN', 'CON', 'TONO', 'NATURAL', 'ACABADO', 'LACA', 'BARNIZ', 'BASE', 'PATAS', 'CUBIERTA', 'SOLIDA', 'SOLIDO', 'MACIZA', 'MACIZO', 'CHAPA', 'LAMINADO', 'LAMINADA', 'ENCHAPADO', 'ENCHAPADA']);
    const WOOD_SPECIAL_FINISH_TOKENS_FOTOS = new Set(['ENTINTADO', 'ENTINTADA', 'ACEITE', 'WHITE', 'CLARA', 'CLARO', 'OSCURO', 'OSCURA']);
    const WOOD_MODIFIER_ONLY_TOKENS_FOTOS = new Set([
        'CLARO', 'CLARA', 'OSCURO', 'OSCURA', 'OBSCURO', 'OBSCURA',
        'ENTINTADO', 'ENTINTADA', 'ACEITE', 'WHITE', 'BLANCO', 'BLANCA',
        'NEGRO', 'NEGRA', 'GRIS', 'BEIGE', 'CAFE', 'NATURAL', 'TONO',
        'LACA', 'MATTE', 'MATE', 'BARNIZ', 'BRILLANTE', 'SEMI', 'CARDEADO', 'BLANQUEADO'
    ]);

    function expandWoodProviderAliasesFotos(provRaw) {
        const p = plainVisToken(provRaw);
        if (!p) return [];
        const out = new Set(p.split(/\s+/).filter((t) => t.length >= 2));
        if (p.indexOf('ARTEX') !== -1 || p === 'ATX' || p === 'ARTC') {
            out.add('ARTEX');
            out.add('ATX');
            out.add('ARTC');
        }
        if (p.indexOf('LUX') !== -1) {
            out.add('LUX');
            out.add('FACTORI');
            out.add('FACTORY');
        }
        if (p.indexOf('MOBEL') !== -1) {
            out.add('MOBEL');
            out.add('INN');
        }
        return Array.from(out);
    }

    function normalizeWoodCanonicalTextFotos(raw) {
        return plainVisToken(raw)
            .replace(/\bFACTORY\b/g, 'FACTORI')
            .replace(/\b(?:TEKA|TEAK)\b/g, 'TECA')
            .replace(/\s+/g, ' ')
            .trim();
    }

    const WOOD_PROVIDER_PHRASES_RE_FOTOS = /\b(?:LUX\s+FACTOR[IY]|MOBEL\s+INN|CASA\s+AURA|LUIS\s+PEDRO|MR\s+FURNITURE|BLOQUEART|VANGARDI|CHAVOYA|SKANOR|REVICA|ARTEX|BARSA|KASAM|ARTC|ATX|YOI|LUX)\b/gi;

    function splitWoodNameAndProvidersFotos(rawName) {
        const raw = cleanStr(rawName);
        if (!raw) return { displayName: '', providers: [], providersText: '' };
        if (raw.indexOf('||') !== -1) {
            const parts = raw.split('||');
            const cleanDisp = cleanStr(parts[0]).toUpperCase();
            const provList = cleanStr(parts.slice(1).join(','))
                .split(/[,;/|]+/)
                .map((p) => cleanStr(p).toUpperCase())
                .filter(Boolean);
            const uniqProvs = Array.from(new Set(provList));
            return {
                displayName: cleanDisp || cleanStr(raw.replace(/\|\|/g, ' ')).toUpperCase(),
                providers: uniqProvs,
                providersText: uniqProvs.join(', ')
            };
        }
        const foundProvs = [];
        const stripped = raw.replace(WOOD_PROVIDER_PHRASES_RE_FOTOS, (m) => {
            const up = cleanStr(m).toUpperCase();
            if (up && foundProvs.indexOf(up) === -1) foundProvs.push(up);
            return ' ';
        }).replace(/\s+/g, ' ').trim().toUpperCase();
        return {
            displayName: stripped || raw.toUpperCase(),
            providers: foundProvs,
            providersText: foundProvs.join(', ')
        };
    }

    function getCompiledWoodEntriesFotos(ovSigOpt) {
        const map = visualState.overridesMap || {};
        const sig = ovSigOpt || computeQuickOverridesSigFotos(map);
        if (_compiledWoodCache && _compiledWoodCache.sig === sig) {
            return _compiledWoodCache;
        }
        const entries = [];
        const seenKeys = new Set();
        const addWoodEntry = (k, ovr, isDefault) => {
            if (!k || seenKeys.has(k)) return;
            if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') return;
            const rawUrl = cleanStr(ovr.note);
            if (!rawUrl || (!/^https?:\/\//i.test(rawUrl) && !/^data:image\//i.test(rawUrl))) return;
            const rawName = cleanStr(ovr.name || k.slice(5));
            const parsed = splitWoodNameAndProvidersFotos(rawName);
            const cleanLabel = parsed.displayName || rawName.toUpperCase();
            const normFinish = normalizeWoodCanonicalTextFotos(cleanLabel);
            const finishTokens = normFinish.split(/\s+/).filter((w) => w.length >= 2);
            const provTokenSet = new Set();
            parsed.providers.forEach((pr) => {
                expandWoodProviderAliasesFotos(pr).forEach((al) => provTokenSet.add(al));
            });
            const allTokens = Array.from(new Set(finishTokens.concat(Array.from(provTokenSet))));
            if (!normFinish || !finishTokens.length) return;
            seenKeys.add(k);
            entries.push({
                _idx: 0,
                overrideKey: k,
                label: cleanLabel,
                providers: parsed.providers,
                url: rawUrl,
                normName: normFinish,
                tokens: finishTokens,
                tokenSet: new Set(allTokens),
                providerTokenSet: provTokenSet,
                sortedSig: finishTokens.slice().sort().join(' '),
                hasSpecialFinish: finishTokens.some((t) => WOOD_SPECIAL_FINISH_TOKENS_FOTOS.has(t)),
                isDefault: !!isDefault
            });
        };
        Object.keys(map).forEach((rk) => {
            const k = String(rk || '').trim().toUpperCase();
            if (k.indexOf('VWOD:') === 0) addWoodEntry(k, map[rk], false);
        });
        Object.keys(DEFAULT_WOOD_SWATCHES_FOTOS).forEach((dk) => {
            const ovr = Object.prototype.hasOwnProperty.call(map, dk) ? map[dk] : null;
            if (ovr && (ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO')) return;
            addWoodEntry(dk, (ovr && cleanStr(ovr.note)) ? ovr : DEFAULT_WOOD_SWATCHES_FOTOS[dk], !ovr);
        });
        entries.sort((a, b) => (a.isDefault === b.isDefault ? 0 : (a.isDefault ? 1 : -1)) || (b.tokens.length - a.tokens.length) || compareEsStrings(a.label, b.label));
        const byKey = new Map();
        const byNorm = new Map();
        const bySorted = new Map();
        for (let i = 0; i < entries.length; i++) {
            const e = entries[i];
            e._idx = i;
            if (!byKey.has(e.overrideKey)) byKey.set(e.overrideKey, e);
            if (!byNorm.has(e.normName)) byNorm.set(e.normName, e);
            if (!bySorted.has(e.sortedSig)) bySorted.set(e.sortedSig, e);
        }
        _compiledWoodCache = { sig: sig, entries: entries, byKey: byKey, byNorm: byNorm, bySorted: bySorted, candCache: new Map() };
        return _compiledWoodCache;
    }

    function matchWoodWithCompiledFotos(prod, compiled, ignoreExplicit) {
        if (!prod) return null;
        if (!ignoreExplicit) {
            if (prod._woodSwatchKey === '__NONE__') return null;
            if (prod._woodSwatchKey) {
                const explicitWoodUrl = getVisualOverridePhotoUrlInFotos(prod._woodSwatchKey);
                if (explicitWoodUrl) {
                    const ovr = (visualState && visualState.overridesMap && visualState.overridesMap[prod._woodSwatchKey]) || DEFAULT_WOOD_SWATCHES_FOTOS[prod._woodSwatchKey];
                    const rawLbl = cleanStr(prod.madera || prod.md || (ovr && ovr.name) || prod._woodSwatchKey.slice(5));
                    const parsedLbl = splitWoodNameAndProvidersFotos(rawLbl);
                    return { overrideKey: prod._woodSwatchKey, label: parsedLbl.displayName || rawLbl.toUpperCase(), url: explicitWoodUrl };
                }
            }
        }
        const woodEntries = compiled && compiled.entries;
        if (!woodEntries || !woodEntries.length) return null;

        const pm = getProdVisMetaFotos(prod);
        if (!pm.woodComputed) {
            const catTok = pm.catTok;
            const nameTok = pm.nameTok;
            const typeNameTok = pm.typeNameTok;
            const visibleWoodInNameRe = /\b(ROSA\s+MORADA|PALO\s+DE\s+ROSA|PAROTA|TZALAM|NOGAL|TECA|TEKA|TEAK|ENCINO|ROBLE|FRESNO|CEDRO|CAOBA|OLMO|HAYA|TABACO|TACUBA|BELLOTA|HABANO|ESPIGA|GINGER|CAMEL|NOCHE|NUEZ|MADERA|PATA(?:S)?\s+DE\s+MADERA|BASE\s+(?:EN\s+)?MADERA)\b/i;
            let skip = false;
            if (/^(COJINES\s+TEXTILES|TEXTILES|ROPA\s+DE\s+CAMA|TAPETES|ALFOMBRAS|COLCHONES|BLANCOS)$/i.test(catTok) || /\b(COJIN|COJINES|FUNDA|FUNDAS|ALMOHADON|SABANA|DUVET|MANTEL|HILO|CONO\s+DE\s+HILO|TOALLA|TAPETE|ALFOMBRA|COLCHON|CORTINA)\b/i.test(typeNameTok)) {
                skip = true;
            } else if (/\b(SALA|SALAS|SOFA|SOFAS|SOFACAMA|SOFA\s+CAMA|MODULAR|SECCIONAL|ESCUADRA|LOVESEAT|LOVE\s+SEAT|CHAISE|ESQUINERO|FUTON|FUTTON)\b/i.test(catTok + ' ' + typeNameTok) && !visibleWoodInNameRe.test(nameTok)) {
                skip = true;
            }
            const md = pm.rawMd;
            const cm = pm.rawCm;
            const prov = pm.rawProv;
            const mdNorm = plainVisToken(md);
            const cmNorm = plainVisToken(cm);
            if (!skip && mdNorm && NON_WOOD_MATERIAL_ONLY_RE_FOTOS.test(mdNorm) && (!cmNorm || NON_WOOD_MATERIAL_ONLY_RE_FOTOS.test(cmNorm))) {
                skip = true;
            }
            if (!skip && /^(?:LACA\s+)?(?:NEGR[OA]|BLANC[OA])$/i.test(cmNorm) && /\b(?:PATA(?:S)?\s+NEGR[OA]S?|LACA\s+(?:NEGR[OA]|BLANC[OA]))\b/i.test(nameTok) && !visibleWoodInNameRe.test(nameTok)) {
                skip = true;
            }
            pm.woodSkip = skip;
            if (!skip) {
                const provNorm = plainVisToken(prov);
                const cands = [];
                const mdOk = Boolean(md && !NON_WOOD_MATERIAL_ONLY_RE_FOTOS.test(mdNorm));
                const cmOk = Boolean(cm && !NON_WOOD_MATERIAL_ONLY_RE_FOTOS.test(cmNorm));
                if (mdOk && cmOk && cmNorm.indexOf(mdNorm) === -1) {
                    if (provNorm && (mdNorm + ' ' + cmNorm).indexOf(provNorm) === -1) cands.push(md + ' ' + cm + ' ' + prov);
                    cands.push(md + ' ' + cm);
                }
                if (cmOk) {
                    if (provNorm && cmNorm.indexOf(provNorm) === -1) cands.push(cm + ' ' + prov);
                    cands.push(cm);
                }
                if (mdOk) {
                    if (provNorm && mdNorm.indexOf(provNorm) === -1) cands.push(md + ' ' + prov);
                    cands.push(md);
                }
                if (pm.rawVar) pm.rawVar.split(/\s*[·|\/]\s*/).forEach((p) => { if (isPureWoodDescriptorFotos(p)) cands.push(p); });
                if (pm.rawAcab) pm.rawAcab.split(/\s*[·|\/]\s*/).forEach((p) => { if (isPureWoodDescriptorFotos(p)) cands.push(p); });
                const uniqCands = [];
                const tried = new Set();
                for (let i = 0; i < cands.length; i++) {
                    const c = cleanStr(cands[i]);
                    if (!c || tried.has(c)) continue;
                    tried.add(c);
                    uniqCands.push(c);
                }
                let fallbackSpecies = '';
                if (!md && !cm && nameTok) {
                    const spMatch = nameTok.match(/\b(ROSA\s+MORADA|PALO\s+DE\s+ROSA|PAROTA|TZALAM|NOGAL|TECA|TEKA|TEAK|ENCINO|ROBLE)\b/i);
                    if (spMatch && spMatch[1]) fallbackSpecies = spMatch[1];
                }
                pm.woodProvNorm = provNorm;
                pm.woodProvAliases = expandWoodProviderAliasesFotos(prov);
                pm.woodCands = uniqCands;
                pm.woodFallbackSpecies = fallbackSpecies;
            }
            pm.woodComputed = true;
        }
        if (pm.woodSkip) return null;

        const provAliases = pm.woodProvAliases;
        const provAliasSet = pm.woodProvAliasSet || (pm.woodProvAliasSet = new Set(provAliases));
        const provNorm = pm.woodProvNorm;
        const candCache = compiled && compiled.candCache;

        const matchCandidate = (rawCand) => {
            const cleanRaw = cleanStr(rawCand);
            if (!cleanRaw) return null;
            const cacheKey = candCache ? (cleanRaw + '|' + provNorm) : '';
            if (candCache && candCache.has(cacheKey)) return candCache.get(cacheKey);
            const saveCand = (res) => { if (candCache) candCache.set(cacheKey, res); return res; };
            if (NON_WOOD_MATERIAL_ONLY_RE_FOTOS.test(plainVisToken(cleanRaw))) return saveCand(null);
            const normCand = normalizeWoodCanonicalTextFotos(cleanRaw);
            if (!normCand || normCand === 'ESTANDAR' || normCand === 'MADERA' || normCand === 'NATURAL' || normCand === 'TONO NATURAL') return saveCand(null);

            const directTries = [];
            if (provNorm && normCand.indexOf(provNorm) === -1) directTries.push(normCand + ' ' + provNorm);
            directTries.push(cleanRaw, normCand);
            for (let d = 0; d < directTries.length; d++) {
                const exact = compiled.byKey.get(compactVisualOverrideKeyFotos('VWOD:', directTries[d]));
                if (exact) return saveCand(exact);
            }

            const candTokens = normCand.split(/\s+/).filter((t) => t.length >= 2);
            const coreCandTokens = candTokens.filter((t) => !WOOD_FILLER_TOKENS_FOTOS.has(t));
            if (!coreCandTokens.length) return saveCand(null);
            const nonProvCore = coreCandTokens.filter((t) => !provAliasSet.has(t) && !WOOD_PROVIDER_RE_FOTOS.test(t));
            if (!nonProvCore.length || nonProvCore.every((t) => WOOD_MODIFIER_ONLY_TOKENS_FOTOS.has(t))) return saveCand(null);

            const candSet = new Set(candTokens);
            const candSortedSig = candTokens.slice().sort().join(' ');
            const candWantsSpecial = candTokens.some((t) => WOOD_SPECIAL_FINISH_TOKENS_FOTOS.has(t));

            const hitNorm = compiled.byNorm.get(normCand);
            const hitSort = compiled.bySorted.get(candSortedSig);
            if (hitNorm && hitSort) return saveCand(hitNorm._idx <= hitSort._idx ? hitNorm : hitSort);
            if (hitNorm) return saveCand(hitNorm);
            if (hitSort) return saveCand(hitSort);

            const pLen = provAliases.length;
            const eLen = woodEntries.length;

            // Single-pass best subsetOfCand (zero array allocations)
            let bestSub = null;
            let bestSubProv = 2;
            let bestSubToks = -1;
            for (let i = 0; i < eLen; i++) {
                const e = woodEntries[i];
                const et = e.tokens;
                let ok = true;
                for (let t = 0; t < et.length; t++) {
                    if (!candSet.has(et[t])) { ok = false; break; }
                }
                if (!ok) continue;
                let eProv = 1;
                if (pLen) {
                    for (let p = 0; p < pLen; p++) {
                        if (e.tokenSet.has(provAliases[p])) { eProv = 0; break; }
                    }
                }
                if (eProv < bestSubProv || (eProv === bestSubProv && et.length > bestSubToks)) {
                    bestSub = e;
                    bestSubProv = eProv;
                    bestSubToks = et.length;
                }
            }
            if (bestSub) return saveCand(bestSub);

            // Single-pass best matchingEntries (coreCandTokens subset of e.tokenSet)
            let bestM = null;
            let bestMProv = 2;
            let bestMSpec = 2;
            let bestMDef = 2;
            let bestMToks = 1e9;
            const cCoreLen = coreCandTokens.length;
            for (let i = 0; i < eLen; i++) {
                const e = woodEntries[i];
                let ok = true;
                for (let t = 0; t < cCoreLen; t++) {
                    if (!e.tokenSet.has(coreCandTokens[t])) { ok = false; break; }
                }
                if (!ok) continue;
                let eProv = 1;
                if (pLen) {
                    for (let p = 0; p < pLen; p++) {
                        if (e.tokenSet.has(provAliases[p])) { eProv = 0; break; }
                    }
                }
                const eSpec = (!candWantsSpecial && e.hasSpecialFinish) ? 1 : 0;
                const eDef = e.isDefault ? 1 : 0;
                const eToks = e.tokens.length;
                if (eProv < bestMProv ||
                    (eProv === bestMProv && eSpec < bestMSpec) ||
                    (eProv === bestMProv && eSpec === bestMSpec && eDef < bestMDef) ||
                    (eProv === bestMProv && eSpec === bestMSpec && eDef === bestMDef && eToks < bestMToks)) {
                    bestM = e;
                    bestMProv = eProv;
                    bestMSpec = eSpec;
                    bestMDef = eDef;
                    bestMToks = eToks;
                }
            }
            if (bestM) return saveCand(bestM);

            if (coreCandTokens.length >= 2) {
                const speciesOnly = coreCandTokens.filter((t) => !provAliasSet.has(t) && !WOOD_PROVIDER_RE_FOTOS.test(t));
                if (speciesOnly.length > 0 && speciesOnly.length < coreCandTokens.length) {
                    return saveCand(matchCandidate(speciesOnly.join(' ')));
                }
            }
            return saveCand(null);
        };

        const cands = pm.woodCands;
        for (let i = 0; i < cands.length; i++) {
            const hit = matchCandidate(cands[i]);
            if (hit && hit.url) return hit;
        }
        if (pm.woodFallbackSpecies) {
            const hit = matchCandidate(pm.woodFallbackSpecies);
            if (hit && hit.url) return hit;
        }
        return null;
    }

    function findMatchingUploadedWoodForProduct(prod) {
        if (!prod) return null;
        if (prod._woodSwatchKey === '__NONE__') return null;
        if (prod._woodSwatchKey) {
            const explicitWoodUrl = getVisualOverridePhotoUrlInFotos(prod._woodSwatchKey);
            if (explicitWoodUrl) {
                const ovr = (visualState && visualState.overridesMap && visualState.overridesMap[prod._woodSwatchKey]) || DEFAULT_WOOD_SWATCHES_FOTOS[prod._woodSwatchKey];
                const rawLbl = cleanStr(prod.madera || prod.md || (ovr && ovr.name) || prod._woodSwatchKey.slice(5));
                const parsedLbl = splitWoodNameAndProvidersFotos(rawLbl);
                return { overrideKey: prod._woodSwatchKey, label: parsedLbl.displayName || rawLbl.toUpperCase(), url: explicitWoodUrl };
            }
        }
        return matchWoodWithCompiledFotos(prod, getCompiledWoodEntriesFotos(), true);
    }

    async function syncVisualOverridesFromCloudInFotos(opts) {
        const isSilent = !!(opts && opts.silent);
        if (!isSilent) loadVisualOverridesFromLocalStorage();
        if (!state.unlocked) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_overrides_get', Object.assign({}, auth), 18000);
            if (res && res.ok && res.overrides && typeof res.overrides === 'object') {
                const pendingVis = {};
                readFotosOfflineOutbox().forEach((entry) => {
                    if (entry && entry.type === 'visual_override_upload' && entry.overrideKey) {
                        const k = String(entry.overrideKey).trim().toUpperCase();
                        if (visualState.overridesMap && visualState.overridesMap[k]) {
                            pendingVis[k] = visualState.overridesMap[k];
                        }
                    }
                });
                const nextMap = Object.assign({}, res.overrides, pendingVis);
                const nextVisFp = computeVisualFingerprint(nextMap);
                const visChanged = !isSilent || !_lastVisualFingerprint || nextVisFp !== _lastVisualFingerprint;
                _lastVisualFingerprint = nextVisFp;
                visualState.overridesMap = nextMap;
                if (visChanged) {
                    saveVisualOverridesToLocalStorage();
                    invalidateLoadedPhotosCache();
                    if (visualState.workMode !== 'SKU') {
                        renderVisualTargetsList();
                        renderVisualTargetStage();
                    } else if (state.selectedSku) {
                        renderSelectedProductStage();
                    }
                    if (state.galleryMode === 'LOADED') {
                        renderInboxGallery();
                    } else {
                        renderRecentUploadedStrip();
                    }
                }
            }
        } catch (e) {}
    }

    function buildFallbackVisualTargetsFromProducts() {
        const coversMap = new Map();
        const fabricsMap = new Map();
        const woodsMap = new Map();
        const packItems = [];
        try {
            if (typeof window !== 'undefined' && Array.isArray(window.CREATA_INV_DATA)) {
                for (let i = 0; i < window.CREATA_INV_DATA.length; i++) {
                    const it = window.CREATA_INV_DATA[i];
                    if (it && it.s) packItems.push(it);
                }
            }
        } catch (e) {}

        const sourceList = [];
        const seenSkus = new Set();
        for (let i = 0; i < state.products.length; i++) {
            const p = state.products[i];
            if (!p || !p.sku) continue;
            seenSkus.add(p.sku.toUpperCase());
            sourceList.push({
                s: p.sku,
                n: p.displayName || p.colBName || p.sku,
                c: p.categoria || '',
                tp: p.tipo || '',
                mo: p.modelo || '',
                p: p.proveedor || '',
                vr: p.variante || '',
                tl: p.tl || '',
                ct: p.ct || '',
                md: p.md || '',
                cm: p.cm || '',
                f: p.photoUrl || ''
            });
        }
        for (let i = 0; i < packItems.length; i++) {
            const it = packItems[i];
            const k = String(it.s || '').toUpperCase();
            if (!k || seenSkus.has(k)) continue;
            sourceList.push(it);
        }

        const isPureDirection = (txt) => /^(?:(?:CON|SIN)\s+BRAZOS?|BRAZO\s+(?:DER(?:ECHO|EHO)?|IZQ(?:UIERDO)?)|DER(?:ECHO|EHO)?|IZQ(?:UIERDO)?|CENTRAL|MODULAR|IND|INV|1P|2P|3P|4P|5P|SALA|SOFA|LOVE\s*SEAT|SILLON|ESQUINERO|CHAISE(?:\s+LONGUE)?|OTTOMAN|OTOMAN|TABURETE|REMATE)$/.test(txt);

        const registerWoodEntry = (woodRaw, colorHintRaw, modelKey, modelTitle) => {
            const cleanWood = plainVisToken(woodRaw);
            if (!cleanWood || cleanWood.length < 3 || FOTOS_NON_WOOD_ONLY_RE.test(cleanWood) || cleanWood === 'MADERA' || cleanWood === 'NATURAL') return '';
            const woodOvKey = compactVisualOverrideKeyFotos('VWOD:', cleanWood);
            if (!woodOvKey) return '';
            if (!woodsMap.has(woodOvKey)) {
                woodsMap.set(woodOvKey, {
                    woodKey: cleanWood,
                    overrideKey: woodOvKey,
                    label: cleanWood,
                    colorHint: cleanStr(colorHintRaw).toUpperCase(),
                    modelCount: 0,
                    moduleCount: 0,
                    sampleModels: [],
                    _models: new Set()
                });
            }
            const wRec = woodsMap.get(woodOvKey);
            if (modelKey) {
                wRec.moduleCount++;
                if (!wRec._models.has(modelKey)) {
                    wRec._models.add(modelKey);
                    wRec.modelCount++;
                    if (modelTitle && wRec.sampleModels.length < 4) wRec.sampleModels.push(modelTitle);
                }
            }
            return cleanWood;
        };

        // Pre-sembrar las 34 muestras verificadas de la carpeta Drive MADERAS + cualquier VWOD: guardado en la nube
        Object.keys(DEFAULT_WOOD_SWATCHES_FOTOS).forEach((wk) => {
            const def = DEFAULT_WOOD_SWATCHES_FOTOS[wk];
            if (def && def.name) registerWoodEntry(def.name, '', '', '');
        });
        const ovMapNow = visualState.overridesMap || {};
        Object.keys(ovMapNow).forEach((ok) => {
            const ku = String(ok || '').trim().toUpperCase();
            if (ku.indexOf('VWOD:') !== 0) return;
            const ov = ovMapNow[ok];
            if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
            registerWoodEntry(ov.name || ku.slice(5), '', '', '');
        });

        const registerFabricEntry = (fabRaw, colorRaw, modelKey, modelTitle) => {
            if (isPureWoodDescriptorFotos(fabRaw)) return '';
            const fab = cleanFabricVariationNameFotos(fabRaw);
            if (!fab || fab.length < 2 || isPureDirection(fab) || isPureWoodDescriptorFotos(fab)) return '';
            const fabOvKey = compactVisualOverrideKeyFotos('VFAB:', fab);
            if (!fabOvKey) return '';
            if (!fabricsMap.has(fabOvKey)) {
                fabricsMap.set(fabOvKey, {
                    fabricKey: fab,
                    overrideKey: fabOvKey,
                    label: fab,
                    colorHint: cleanStr(colorRaw).toUpperCase(),
                    modelCount: 0,
                    moduleCount: 0,
                    sampleModels: [],
                    _models: new Set()
                });
            }
            const fRec = fabricsMap.get(fabOvKey);
            if (modelKey) fRec.moduleCount++;
            if (modelKey && !fRec._models.has(modelKey)) {
                fRec._models.add(modelKey);
                fRec.modelCount++;
                if (modelTitle && fRec.sampleModels.length < 4) fRec.sampleModels.push(modelTitle);
            }
            return fab;
        };

        // Pre-sembrar cualquier tela personalizada VFAB: guardada en la nube (_INV_PRODUCT_OVERRIDES)
        Object.keys(ovMapNow).forEach((ok) => {
            const ku = String(ok || '').trim().toUpperCase();
            if (ku.indexOf('VFAB:') !== 0) return;
            const ov = ovMapNow[ok];
            if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
            const lbl = cleanStr(ov.name || ku.slice(5)).toUpperCase();
            if (!lbl || fabricsMap.has(ku)) return;
            fabricsMap.set(ku, {
                fabricKey: lbl,
                overrideKey: ku,
                label: lbl,
                colorHint: '',
                modelCount: 0,
                moduleCount: 0,
                sampleModels: [],
                isCustom: true,
                _models: new Set()
            });
        });

        for (let i = 0; i < sourceList.length; i++) {
            const it = sourceList[i];
            const mo = cleanStr(it.mo).toUpperCase();
            const catTok = plainVisToken(it.c);
            const tpTok = plainVisToken(it.tp);
            const nomTok = plainVisToken(it.n);
            const fullTok = (catTok + ' ' + tpTok + ' ' + nomTok).trim();

            const isExt = /\bEXTERIOR\b/.test(fullTok);
            const isSalaArm = /\bBRAZO\b/.test(fullTok) && /\b(VERSELLI|VERUTTI|VERUTI|HARRIS|MONACO|LUGANO|DYLAN|ASPEN|AVALANCHE|CARRARA|GALARDI|KASSIA|TRENTO|TORINO|MILAN|TESSA|WEMBLEY|WILLIAMS|ALTEA|BAIKAL|CALGARY|AVENZANO|PONZETTA|SANTHOMAS)\b/.test(mo);
            const isSala = isSalaArm || /\b(SALA|SOFA|LOVE\s*SEAT|LOVESEAT|ESQUINERO|CHAISE|MODULAR|FUTON|FUTTON|SILLON)\b/.test(fullTok);

            // Registrar maderas de todos los productos con MADERA o COLOR DE MADERA
            const mdClean = cleanStr(it.md);
            const cmClean = cleanStr(it.cm);
            const provClean = cleanStr(it.p);
            if (mdClean || cmClean) {
                const woodTitle = (cleanStr(it.tp) || cleanStr(it.c) || 'MUEBLE') + (mo ? (' ' + mo) : '');
                const woodModelKey = plainVisToken(woodTitle) || cleanStr(it.s);
                const mdTok = plainVisToken(mdClean);
                const cmTok = plainVisToken(cmClean);
                let woodCand = '';
                if (cmTok && !FOTOS_NON_WOOD_ONLY_RE.test(cmTok) && cmTok !== 'NATURAL' && cmTok !== 'TONO NATURAL') {
                    woodCand = (mdTok && !FOTOS_NON_WOOD_ONLY_RE.test(mdTok) && cmTok.indexOf(mdTok) === -1 && mdTok !== 'MADERA')
                        ? (mdTok + ' ' + cmTok)
                        : cmTok;
                } else if (mdTok && !FOTOS_NON_WOOD_ONLY_RE.test(mdTok)) {
                    woodCand = provClean ? (mdTok + ' ' + plainVisToken(provClean)) : mdTok;
                }
                if (woodCand) {
                    registerWoodEntry(woodCand, mdClean, woodModelKey, woodTitle.toUpperCase());
                }
            }

            // Registrar telas de TODOS los productos tapizados (Sillones, Sillas, Camas, Sofás, Salas, Exterior, etc.)
            if (cleanStr(it.tl)) {
                const genericModelTitle = (cleanStr(it.tp) || cleanStr(it.c) || 'MUEBLE') + (mo ? (' ' + mo) : '');
                const genericModelKey = plainVisToken(genericModelTitle) || cleanStr(it.s);
                registerFabricEntry(it.tl, it.ct, genericModelKey, genericModelTitle.toUpperCase());
            }

            if (!mo || mo.length < 2) continue;
            if (!isSala && !isExt) continue;

            let typeKey = 'SALA_MODULAR';
            let typeLabel = 'SALA MODULAR';
            if (isExt) {
                if (/\bSALAS?\s+EN\s+L\b/.test(fullTok)) { typeKey = 'EXT_SALA_EN_L'; typeLabel = 'SALA EN L EXTERIOR'; }
                else if (/\bSOFA\s*CAMA\b/.test(fullTok)) { typeKey = 'EXT_SOFA_CAMA'; typeLabel = 'SOFÁ CAMA EXTERIOR'; }
                else { typeKey = 'EXT_SALA_MODULAR'; typeLabel = 'SALA MODULAR EXTERIOR'; }
            } else if (/\bSALAS?\s+EN\s+L\b/.test(fullTok)) {
                typeKey = 'SALA_EN_L'; typeLabel = 'SALA EN L';
            } else if (/\bSOFA\s*CAMAS?\b/.test(fullTok) || mo === 'ASHA' || mo === 'CITY') {
                typeKey = 'SOFA_CAMA'; typeLabel = 'SOFÁ CAMA';
            } else if (/\b(FUTON|FUTTON)\b/.test(fullTok)) {
                typeKey = 'FUTON'; typeLabel = 'FUTÓN';
            } else if (!isSalaArm && !/\b(MODULAR|MODULO|ESQUINERO|CHAISE|SIN\s+BRAZOS?|BRAZO\s+(?:DER|IZQ)|DERECHO|IZQUIERDO|REMATE)\b/.test(fullTok)) {
                if (/^LOVE\s*SEAT\b|^LOVESEAT\b/.test(tpTok)) { typeKey = 'LOVE_SEAT'; typeLabel = 'LOVE SEAT'; }
                else if (/^SOFA\b/.test(tpTok)) { typeKey = 'SOFA'; typeLabel = 'SOFÁ'; }
                else continue;
            }

            const gKey = 'type_' + normalizePlainLowerVis(typeKey) + '__mo_' + normalizePlainLowerVis(mo);
            const ovKey = compactVisualOverrideKeyFotos('VCOV:', gKey);
            const title = (typeLabel + ' ' + mo).toUpperCase();
            if (!coversMap.has(ovKey)) {
                coversMap.set(ovKey, {
                    groupKey: gKey,
                    overrideKey: ovKey,
                    title: title,
                    subCat: isExt ? 'EXTERIOR' : typeLabel,
                    mainCat: isExt ? 'COMPLEMENTOS' : 'SALAS',
                    isModular: 1,
                    itemCount: 0,
                    fabricCount: 0,
                    samplePhoto: it.f || '',
                    autoSkus: [],
                    _skuSet: new Set(),
                    _fabrics: new Set()
                });
            }
            const cov = coversMap.get(ovKey);
            const skuItUp = cleanStr(it.s).toUpperCase();
            if (skuItUp && !cov._skuSet.has(skuItUp)) {
                cov._skuSet.add(skuItUp);
                cov.autoSkus.push(skuItUp);
            }
            cov.itemCount++;
            if (!cov.samplePhoto && it.f) cov.samplePhoto = it.f;

            let fab = cleanFabricVariationNameFotos(it.tl);
            if (fab && (isPureDirection(fab) || isPureWoodDescriptorFotos(fab))) fab = '';
            if (!fab && cleanStr(it.vr)) {
                const parts = String(it.vr).split(/\s*[·|\/]\s*/).map(cleanFabricVariationNameFotos).filter(Boolean);
                for (let pIdx = 0; pIdx < parts.length; pIdx++) {
                    if (!isPureDirection(parts[pIdx]) && !isPureWoodDescriptorFotos(parts[pIdx])) { fab = parts[pIdx]; break; }
                }
            }
            if (!fab) {
                const ctC = cleanFabricVariationNameFotos(it.ct);
                if (ctC && !isPureDirection(ctC) && !isPureWoodDescriptorFotos(ctC)) fab = ctC;
            }
            if (fab) {
                cov._fabrics.add(fab);
                if (!cleanStr(it.tl)) {
                    registerFabricEntry(fab, it.ct, ovKey, title);
                }
            }
        }

        const covers = Array.from(coversMap.values())
            .filter((c) => c.itemCount >= 2)
            .map((c) => ({
                groupKey: c.groupKey,
                overrideKey: c.overrideKey,
                title: c.title,
                subCat: c.subCat,
                mainCat: c.mainCat,
                isModular: c.isModular,
                itemCount: c.itemCount,
                fabricCount: c._fabrics.size,
                samplePhoto: c.samplePhoto,
                autoSkus: Array.isArray(c.autoSkus) ? c.autoSkus.slice() : []
            }))
            .sort((a, b) => (b.itemCount - a.itemCount) || a.title.localeCompare(b.title, 'es'));

        const fabrics = Array.from(fabricsMap.values())
            .map((f) => ({
                fabricKey: f.fabricKey,
                overrideKey: f.overrideKey,
                label: f.label,
                colorHint: (f.colorHint && plainVisToken(f.colorHint) !== f.fabricKey) ? f.colorHint : '',
                modelCount: f.modelCount,
                moduleCount: f.moduleCount,
                sampleModels: f.sampleModels
            }))
            .sort((a, b) => (b.moduleCount - a.moduleCount) || a.label.localeCompare(b.label, 'es'));

        const woods = Array.from(woodsMap.values())
            .map((w) => ({
                woodKey: w.woodKey,
                overrideKey: w.overrideKey,
                label: w.label,
                colorHint: (w.colorHint && plainVisToken(w.colorHint) !== w.woodKey) ? w.colorHint : '',
                modelCount: w.modelCount,
                moduleCount: w.moduleCount,
                sampleModels: w.sampleModels
            }));
        const woodHasPhotoMap = new Map();
        for (let wi = 0; wi < woods.length; wi++) {
            const wk = woods[wi].overrideKey;
            woodHasPhotoMap.set(wk, getVisualOverridePhotoUrlInFotos(wk) ? 0 : 1);
        }
        woods.sort((a, b) => {
            const aHas = woodHasPhotoMap.get(a.overrideKey);
            const bHas = woodHasPhotoMap.get(b.overrideKey);
            return (b.moduleCount - a.moduleCount) || (aHas - bHas) || a.label.localeCompare(b.label, 'es');
        });

        return { covers: covers, fabrics: fabrics, woods: woods };
    }

    function coverPiecesKeyFromCoverKeyFotos(vCovKey) {
        const uk = cleanStr(vCovKey).toUpperCase();
        if (!uk || uk.indexOf('VCOV:') !== 0) return '';
        return 'VCOVP:' + uk.slice(5);
    }

    function parseCoverPiecesSpecFotos(rawNote) {
        const s = cleanStr(rawNote);
        const add = [];
        const remove = [];
        const seenAdd = new Set();
        const seenRem = new Set();
        const pushSku = (arr, seen, raw) => {
            const k = cleanStr(raw).toUpperCase();
            if (!k || seen.has(k)) return;
            seen.add(k);
            arr.push(k);
        };
        if (!s) return { add: add, remove: remove };
        try {
            if (s.charAt(0) === '{') {
                const parsed = JSON.parse(s);
                if (parsed && typeof parsed === 'object') {
                    const aList = Array.isArray(parsed.a) ? parsed.a : (Array.isArray(parsed.add) ? parsed.add : []);
                    const rList = Array.isArray(parsed.r) ? parsed.r : (Array.isArray(parsed.remove) ? parsed.remove : []);
                    aList.forEach((x) => pushSku(add, seenAdd, x));
                    rList.forEach((x) => pushSku(remove, seenRem, x));
                    return { add: add, remove: remove };
                }
            }
        } catch (eParseCovP) {}
        s.split(/[\s,;|]+/).forEach((tok) => pushSku(add, seenAdd, tok));
        return { add: add, remove: remove };
    }

    function serializeCoverPiecesSpecFotos(spec) {
        const a = Array.isArray(spec && spec.add) ? Array.from(new Set(spec.add.map((x) => cleanStr(x).toUpperCase()).filter(Boolean))) : [];
        const r = Array.isArray(spec && spec.remove) ? Array.from(new Set(spec.remove.map((x) => cleanStr(x).toUpperCase()).filter(Boolean))) : [];
        if (!a.length && !r.length) return '';
        const obj = {};
        if (a.length) obj.a = a;
        if (r.length) obj.r = r;
        return JSON.stringify(obj);
    }

    function getCoverPiecesSpecInFotos(vCovKey) {
        const pKey = coverPiecesKeyFromCoverKeyFotos(vCovKey);
        if (!pKey) return { add: [], remove: [] };
        const ov = (visualState && visualState.overridesMap) ? visualState.overridesMap[pKey] : null;
        if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return { add: [], remove: [] };
        return parseCoverPiecesSpecFotos(ov.note || '');
    }

    function getEffectiveCoverSkusInFotos(coverItem) {
        if (!coverItem || !coverItem.overrideKey) return [];
        const ovKey = cleanStr(coverItem.overrideKey).toUpperCase();
        const spec = getCoverPiecesSpecInFotos(ovKey);
        const remSet = new Set(spec.remove);
        const out = [];
        const seen = new Set();
        const autoList = Array.isArray(coverItem.autoSkus) ? coverItem.autoSkus : [];
        for (let i = 0; i < autoList.length; i++) {
            const sk = cleanStr(autoList[i]).toUpperCase();
            if (!sk || remSet.has(sk) || seen.has(sk)) continue;
            seen.add(sk);
            out.push(sk);
        }
        for (let j = 0; j < spec.add.length; j++) {
            const sk = cleanStr(spec.add[j]).toUpperCase();
            if (!sk || seen.has(sk)) continue;
            seen.add(sk);
            out.push(sk);
        }
        return out;
    }


    function computeFallbackNoPhotoSwatchKeyFotos(prod, mode) {
        if (!prod) return '';
        if (mode === 'FABRIC') {
            const tlRaw = cleanStr(prod.tl || prod.tela);
            if (tlRaw && !isPureWoodDescriptorFotos(tlRaw)) {
                const fabNorm = cleanFabricVariationNameFotos(tlRaw);
                if (fabNorm) return compactVisualOverrideKeyFotos('VFAB:', fabNorm);
            }
            return '';
        }
        if (mode === 'WOOD') {
            const mdClean = cleanStr(prod.md || prod.madera);
            const cmClean = cleanStr(prod.cm || prod.colorMadera);
            const provClean = cleanStr(prod.proveedor || prod.p);
            const mdTok = plainVisToken(mdClean);
            const cmTok = plainVisToken(cmClean);
            let woodCand = '';
            if (cmTok && !FOTOS_NON_WOOD_ONLY_RE.test(cmTok) && cmTok !== 'NATURAL' && cmTok !== 'TONO NATURAL') {
                woodCand = (mdTok && !FOTOS_NON_WOOD_ONLY_RE.test(mdTok) && cmTok.indexOf(mdTok) === -1 && mdTok !== 'MADERA')
                    ? (mdTok + ' ' + cmTok)
                    : cmTok;
            } else if (mdTok && !FOTOS_NON_WOOD_ONLY_RE.test(mdTok)) {
                woodCand = provClean ? (mdTok + ' ' + plainVisToken(provClean)) : mdTok;
            }
            if (woodCand) return compactVisualOverrideKeyFotos('VWOD:', plainVisToken(woodCand));
        }
        return '';
    }

    function getExplicitSwatchIndexFotos(ovSigOpt) {
        const ovMap = (visualState && visualState.overridesMap) || {};
        const ovSig = ovSigOpt || computeQuickOverridesSigFotos(ovMap);
        if (_explicitSwatchIndexCache && _explicitSwatchIndexCache.ovSig === ovSig) {
            return _explicitSwatchIndexCache;
        }
        const fabByKey = new Map();
        const woodByKey = new Map();
        const fabExclude = new Set();
        const woodExclude = new Set();
        const keys = Object.keys(ovMap);
        for (let i = 0; i < keys.length; i++) {
            const sk = cleanStr(keys[i]).toUpperCase();
            if (!sk || /^(?:VCOV|VCOVP|VFAB|VWOD|VMAT|VTMD):/i.test(sk)) continue;
            const ovr = ovMap[keys[i]];
            if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') continue;
            const info = parseProductInfoOverrideNoteFotos(ovr.note);
            if (!info) continue;
            if (info.fk) {
                const fk = cleanStr(info.fk).toUpperCase();
                if (fk) {
                    fabExclude.add(sk);
                    if (fk !== '__NONE__') {
                        let arr = fabByKey.get(fk);
                        if (!arr) { arr = []; fabByKey.set(fk, arr); }
                        arr.push(sk);
                    }
                }
            }
            if (info.wk) {
                const wk = cleanStr(info.wk).toUpperCase();
                if (wk) {
                    woodExclude.add(sk);
                    if (wk !== '__NONE__') {
                        let arr = woodByKey.get(wk);
                        if (!arr) { arr = []; woodByKey.set(wk, arr); }
                        arr.push(sk);
                    }
                }
            }
        }
        _explicitSwatchIndexCache = {
            ovSig: ovSig,
            FABRIC: { byKey: fabByKey, exclude: fabExclude },
            WOOD: { byKey: woodByKey, exclude: woodExclude }
        };
        return _explicitSwatchIndexCache;
    }

    function getAutoSwatchIndexForModeFotos(mode, ovSigOpt) {
        const ovMap = (visualState && visualState.overridesMap) || {};
        const ovSig = ovSigOpt || computeQuickOverridesSigFotos(ovMap);
        const catSig = computeCatalogCacheSigFotos();
        const cached = _autoSwatchIndexCache[mode];
        if (cached && cached.ovSig === ovSig && cached.catSig === catSig) {
            return cached;
        }
        const compiled = mode === 'FABRIC'
            ? getCompiledFabricEntriesFotos(ovSig)
            : getCompiledWoodEntriesFotos(ovSig);
        const autoHitByKey = new Map();
        const fallbackByKey = new Map();
        const prods = Array.isArray(state.products) ? state.products : [];
        const seen = new Set();
        let prodIdx = 0;
        const taxCat = mode === 'FABRIC' ? 'telas' : 'maderas';
        const isTaxLoadedForMode = Boolean(
            visualState.mcpTaxonomyLoadedAt && visualState.mcpTaxonomyLoadedAt[taxCat]
        );
        for (let i = 0; i < prods.length; i++) {
            const p = prods[i];
            if (!p || !p.sku) continue;
            const sk = cleanStr(p.sku).toUpperCase();
            if (!sk || seen.has(sk)) continue;
            seen.add(sk);
            const idx = prodIdx++;
            const autoHit = mode === 'FABRIC'
                ? matchFabricWithCompiledFotos(p, compiled, true)
                : matchWoodWithCompiledFotos(p, compiled, true);
            const hitKey = (autoHit && autoHit.overrideKey) ? cleanStr(autoHit.overrideKey).toUpperCase() : '';
            if (hitKey) {
                let list = autoHitByKey.get(hitKey);
                if (!list) { list = []; autoHitByKey.set(hitKey, list); }
                list.push({ sk: sk, idx: idx });
            }
            if (!isTaxLoadedForMode) {
                const fbKey = computeFallbackNoPhotoSwatchKeyFotos(p, mode);
                if (fbKey && fbKey !== hitKey) {
                    let fbList = fallbackByKey.get(fbKey);
                    if (!fbList) { fbList = []; fallbackByKey.set(fbKey, fbList); }
                    fbList.push({ sk: sk, idx: idx });
                }
            }
        }
        const built = {
            ovSig: ovSig,
            catSig: catSig,
            autoHitByKey: autoHitByKey,
            fallbackByKey: fallbackByKey
        };
        _autoSwatchIndexCache[mode] = built;
        return built;
    }

    function doesProductAutoMatchSwatchInFotos(prod, mode, ovKeyRaw) {
        if (!prod) return false;
        const ovKey = cleanStr(ovKeyRaw).toUpperCase();
        if (!ovKey) return false;

        if (mode === 'FABRIC') {
            const autoHit = matchFabricWithCompiledFotos(prod, getCompiledFabricEntriesFotos(), true);
            if (autoHit && cleanStr(autoHit.overrideKey).toUpperCase() === ovKey) return true;
            if (!getVisualOverridePhotoUrlInFotos(ovKey)) {
                return computeFallbackNoPhotoSwatchKeyFotos(prod, 'FABRIC') === ovKey;
            }
            return false;
        }

        if (mode === 'WOOD') {
            const autoHit = matchWoodWithCompiledFotos(prod, getCompiledWoodEntriesFotos(), true);
            if (autoHit && cleanStr(autoHit.overrideKey).toUpperCase() === ovKey) return true;
            if (!getVisualOverridePhotoUrlInFotos(ovKey)) {
                return computeFallbackNoPhotoSwatchKeyFotos(prod, 'WOOD') === ovKey;
            }
            return false;
        }

        return false;
    }

    function getEffectiveVisualTargetSkusInFotos(targetItem, modeOpt) {
        if (!targetItem || !targetItem.overrideKey) return [];
        const mode = modeOpt || visualState.workMode;
        if (mode === 'COVER') return getEffectiveCoverSkusInFotos(targetItem);
        if (mode !== 'FABRIC' && mode !== 'WOOD') return [];

        const ovKey = cleanStr(targetItem.overrideKey).toUpperCase();
        const ovMap = (visualState && visualState.overridesMap) || {};
        const ovSig = computeQuickOverridesSigFotos(ovMap);
        const explicitIdx = getExplicitSwatchIndexFotos(ovSig)[mode];
        const autoIdx = getAutoSwatchIndexForModeFotos(mode, ovSig);
        const excludeSet = explicitIdx.exclude;
        const explicitSkus = explicitIdx.byKey.get(ovKey);
        const autoHitList = autoIdx.autoHitByKey.get(ovKey);
        const needFallback = !getVisualOverridePhotoUrlInFotos(ovKey);
        const fbList = needFallback ? autoIdx.fallbackByKey.get(ovKey) : null;

        const out = explicitSkus ? explicitSkus.slice() : [];
        if (autoHitList && fbList) {
            // Merge preserving exact state.products order
            let ai = 0;
            let fi = 0;
            while (ai < autoHitList.length || fi < fbList.length) {
                let pick;
                if (ai >= autoHitList.length) pick = fbList[fi++];
                else if (fi >= fbList.length) pick = autoHitList[ai++];
                else if (autoHitList[ai].idx <= fbList[fi].idx) pick = autoHitList[ai++];
                else pick = fbList[fi++];
                if (!excludeSet.has(pick.sk)) out.push(pick.sk);
            }
        } else {
            const singleList = autoHitList || fbList;
            if (singleList) {
                for (let i = 0; i < singleList.length; i++) {
                    const sk = singleList[i].sk;
                    if (!excludeSet.has(sk)) out.push(sk);
                }
            }
        }
        return out;
    }

    function rebuildVisualTargetsCatalog(forceOpt) {
        const isForce = Boolean(forceOpt === true || (forceOpt && forceOpt.force === true));
        const skipRender = Boolean(forceOpt && forceOpt.skipRender === true);
        if (visualState.workMode === 'SKU' && !isForce) {
            _visualTargetsDirty = true;
            return;
        }
        const rebuildSig = computeVisualTargetsRebuildSigFotos();
        const hasPopulatedLists = Boolean(
            (visualState.covers && visualState.covers.length) ||
            (visualState.fabrics && visualState.fabrics.length) ||
            (visualState.woods && visualState.woods.length) ||
            (visualState.fabricWoods && visualState.fabricWoods.length) ||
            (visualState.materials && visualState.materials.length)
        );
        if (!isForce && !_visualTargetsDirty && hasPopulatedLists && rebuildSig === _lastVisualTargetsRebuildSig) {
            return;
        }
        let covers = [];
        let fabrics = [];
        let woods = [];
        try {
            const raw = localStorage.getItem(VISUAL_TARGETS_INDEX_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.covers) && parsed.covers.length > 0) {
                    covers = parsed.covers.slice();
                }
                if (parsed && Array.isArray(parsed.fabrics) && parsed.fabrics.length > 0) {
                    fabrics = parsed.fabrics.slice();
                }
                if (parsed && Array.isArray(parsed.woods) && parsed.woods.length > 0) {
                    woods = parsed.woods.slice();
                }
            }
        } catch (e) {}

        const fb = buildFallbackVisualTargetsFromProducts();
        if (!covers.length) {
            covers = fb.covers;
        } else if (fb.covers && fb.covers.length) {
            const fbByKey = new Map(fb.covers.map((c) => [String(c.overrideKey || '').toUpperCase(), c]));
            covers.forEach((c) => {
                if (c && (!Array.isArray(c.autoSkus) || !c.autoSkus.length)) {
                    const matchFb = fbByKey.get(String(c.overrideKey || '').toUpperCase());
                    if (matchFb && Array.isArray(matchFb.autoSkus)) {
                        c.autoSkus = matchFb.autoSkus.slice();
                    }
                }
            });
        }
        if (!fabrics.length) fabrics = fb.fabrics;
        if (!woods.length) woods = fb.woods;

        // Fusionar siempre portadas personalizadas (VCOV:) guardadas en _INV_PRODUCT_OVERRIDES
        const ovMapAll = (visualState && visualState.overridesMap) || {};
        const covByKey = new Map();
        covers.forEach((c) => {
            if (!c || !c.overrideKey) return;
            const k = String(c.overrideKey).trim().toUpperCase();
            covByKey.set(k, c);
        });
        Object.keys(ovMapAll).forEach((rk) => {
            const k = String(rk || '').trim().toUpperCase();
            if (k.indexOf('VCOV:') !== 0) return;
            const ov = ovMapAll[rk];
            if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
            if (!covByKey.has(k)) {
                const titleClean = cleanStr(ov.name || k.slice(5)).toUpperCase();
                const gKey = k.slice(5).toLowerCase();
                const customCov = {
                    groupKey: gKey,
                    overrideKey: k,
                    title: titleClean || k.slice(5),
                    subCat: 'PERSONALIZADA',
                    mainCat: 'SALAS',
                    isModular: 1,
                    itemCount: 0,
                    fabricCount: 0,
                    samplePhoto: cleanStr(ov.note || ''),
                    autoSkus: [],
                    isCustom: true
                };
                covers.push(customCov);
                covByKey.set(k, customCov);
            }
        });

        // Excluir portadas eliminadas y recalcular conteo efectivo de piezas
        covers = covers.filter((c) => {
            if (!c || !c.overrideKey) return false;
            const k = String(c.overrideKey).trim().toUpperCase();
            const ov = ovMapAll[k];
            if (ov && ov.status === 'ELIMINADO') return false;
            const effSkus = getEffectiveCoverSkusInFotos(c);
            if (effSkus.length > 0 || c.isCustom || (Array.isArray(c.autoSkus) && c.autoSkus.length > 0)) {
                c.itemCount = effSkus.length;
            }
            return true;
        });

        // Construir catálogos de 3. TELA - MADERA (VTMD:), 4. TELAS (VFAB:), 5. MADERAS (VWOD:) y 6. MATERIALES (VMAT:)
        // Cuando la carpeta de Drive/MCP del botón está cargada, mostrar ÚNICAMENTE fotos únicas de esa carpeta (sin mezclar textos ni defaults).
        const buildSwatchListForTaxonomy = function (prefix, kind, categoryTag, mcpCat, baseArr) {
            const taxAssets = getTaxonomyAssetsForCategoryFotos(mcpCat);
            const isTaxLoaded = Boolean(
                (visualState.mcpTaxonomyLoadedAt && visualState.mcpTaxonomyLoadedAt[mcpCat]) ||
                taxAssets.length > 0
            );
            if (isTaxLoaded) {
                const metaByKey = new Map();
                if (Array.isArray(baseArr)) {
                    for (let bi = 0; bi < baseArr.length; bi++) {
                        const bItem = baseArr[bi];
                        if (bItem && bItem.overrideKey) {
                            metaByKey.set(String(bItem.overrideKey).toUpperCase(), bItem);
                        }
                    }
                }
                const out = [];
                const byKey = new Map();
                const seenFileIds = new Set();
                for (let ti = 0; ti < taxAssets.length; ti++) {
                    const ta = taxAssets[ti];
                    const fid = cleanStr(ta && (ta.fileId || extractDriveFileId(ta.viewUrl || '')));
                    if (!fid || seenFileIds.has(fid)) continue;
                    const stem = stripImageExtensionFotos(ta.name).toUpperCase();
                    if (!stem) continue;
                    const k = compactVisualOverrideKeyFotos(prefix, stem);
                    if (!k) continue;
                    const ov = ovMapAll[k];
                    if (ov && (ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO')) continue;
                    if (byKey.has(k)) continue;
                    seenFileIds.add(fid);
                    const meta = metaByKey.get(k) || null;
                    const rec = {
                        kind: kind,
                        overrideKey: k,
                        targetKey: stem,
                        fabricKey: kind === 'fabric' ? stem : '',
                        woodKey: kind === 'wood' ? stem : '',
                        label: stem,
                        category: categoryTag,
                        driveFileId: fid,
                        drivePhotoUrl: ta.viewUrl,
                        colorHint: (meta && meta.colorHint) || ta.folderName || '',
                        modelCount: (meta && Number(meta.modelCount)) || 0,
                        moduleCount: (meta && Number(meta.moduleCount)) || 0,
                        sampleModels: (meta && Array.isArray(meta.sampleModels)) ? meta.sampleModels.slice() : [],
                        fromDriveTaxonomy: true,
                        searchText: plainVisToken(stem + ' ' + ta.name + ' ' + k),
                        searchBlob: plainVisToken(stem + ' ' + ta.name + ' ' + k)
                    };
                    out.push(rec);
                    byKey.set(k, rec);
                }
                // Conservar únicamente overrides recién subidos con foto real cuyo fileId aún no venga en la lista de Drive
                Object.keys(ovMapAll).forEach((rk) => {
                    const k = String(rk || '').trim().toUpperCase();
                    if (k.indexOf(prefix) !== 0 || byKey.has(k)) return;
                    const ov = ovMapAll[rk];
                    if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
                    const rawNote = cleanStr(ov.note);
                    if (!(/^https?:\/\//i.test(rawNote) || /^data:image\//i.test(rawNote))) return;
                    const ovFid = extractDriveFileId(rawNote);
                    if (ovFid && seenFileIds.has(ovFid)) return;
                    if (ovFid) seenFileIds.add(ovFid);
                    const lbl = cleanStr(ov.name || k.slice(prefix.length)).toUpperCase();
                    const meta = metaByKey.get(k) || null;
                    const rec = {
                        kind: kind,
                        overrideKey: k,
                        targetKey: lbl,
                        fabricKey: kind === 'fabric' ? lbl : '',
                        woodKey: kind === 'wood' ? lbl : '',
                        label: lbl,
                        category: categoryTag,
                        driveFileId: ovFid || '',
                        drivePhotoUrl: rawNote,
                        colorHint: (meta && meta.colorHint) || '',
                        modelCount: (meta && Number(meta.modelCount)) || 0,
                        moduleCount: (meta && Number(meta.moduleCount)) || 0,
                        sampleModels: (meta && Array.isArray(meta.sampleModels)) ? meta.sampleModels.slice() : [],
                        isCustom: true,
                        searchText: plainVisToken(lbl + ' ' + k),
                        searchBlob: plainVisToken(lbl + ' ' + k)
                    };
                    out.push(rec);
                    byKey.set(k, rec);
                });
                return out;
            }

            // Respaldo offline / arranque frío / tests sin Drive mock
            const out = Array.isArray(baseArr) ? baseArr.slice() : [];
            const byKey = new Map();
            out.forEach((item) => {
                if (item && item.overrideKey) byKey.set(String(item.overrideKey).toUpperCase(), item);
            });
            Object.keys(ovMapAll).forEach((rk) => {
                const k = String(rk || '').trim().toUpperCase();
                if (k.indexOf(prefix) !== 0) return;
                const ov = ovMapAll[rk];
                if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return;
                if (!byKey.has(k)) {
                    const lbl = cleanStr(ov.name || k.slice(prefix.length)).toUpperCase();
                    const rec = {
                        kind: kind,
                        overrideKey: k,
                        targetKey: lbl,
                        fabricKey: kind === 'fabric' ? lbl : '',
                        woodKey: kind === 'wood' ? lbl : '',
                        label: lbl,
                        category: categoryTag,
                        modelCount: 0,
                        moduleCount: 0,
                        sampleModels: [],
                        isCustom: true,
                        searchText: plainVisToken(lbl + ' ' + k),
                        searchBlob: plainVisToken(lbl + ' ' + k)
                    };
                    out.push(rec);
                    byKey.set(k, rec);
                }
            });
            return out;
        };

        // Fusionar archivos en vivo de 1.2 PORTADAS y unir TODAS las variantes/colores de cada modelo en una sola portada con foto
        const portadaAssets = getTaxonomyAssetsForCategoryFotos('portadas');
        const hasPortadaPhotoSource = portadaAssets.length > 0 || Boolean(visualState.mcpTaxonomyLoadedAt && visualState.mcpTaxonomyLoadedAt['portadas']);
        const covGenericSet = new Set([
            'SALA', 'SALAS', 'SAA', 'SOLA', 'SALAMODULAR', 'MODULAR', 'MODULARES', 'SOFA', 'SOFAS', 'CAMA', 'CAMAS',
            'LOVESEAT', 'LOVE', 'SEAT', 'SILLON', 'SILLONES', 'EN', 'DE', 'DEL', 'LA', 'EL',
            'CON', 'SIN', 'ESQUINERO', 'ESCUADRA', 'EXTERIOR', 'COMEDOR', 'MESA', 'PORTADA',
            'FOTO', 'RENDER', 'DER', 'IZQ', 'DERECHO', 'IZQUIERDO', 'OTTOMAN', 'OTOMAN',
            'CHAISE', 'LONGUE', 'BRAZO', 'BRAZOS', 'REMATE', 'INV', 'IND', 'PIEZA', 'PIEZAS',
            'FUTON', 'FUTONES', 'FUTTON', 'RECLINABLE', 'LOUNGE', 'CAMASTRO'
        ]);
        const COVER_MODEL_TYPO_MAP = { SHLEBY: 'SHELBY', PONZETA: 'PONZETTA' };
        const covColorSet = new Set([
            'BLANCO', 'BLANCA', 'WHITE', 'NEGRO', 'NEGRA', 'BLACK', 'GRIS', 'GREY', 'GRAY',
            'BEIGE', 'ARENA', 'NATURAL', 'CAFE', 'CHOCOLATE', 'AZUL', 'VERDE', 'ROSA',
            'TERRACOTA', 'CAMEL', 'TAUPE', 'IVORY', 'CREMA', 'OFF', 'OLIVE', 'OLIVO',
            'MOSTAZA', 'OXFORD', 'HUESO', 'PIEDRA', 'PERLA', 'VINO', 'MARINO',
            'ANCORA', 'HIGH', 'LIVING'
        ]);
        const extractCoverModelGroupKeyFotos = (rawTxt, groupKeyOpt) => {
            const gk = cleanStr(groupKeyOpt);
            const moMatch = gk.match(/__mo_(.+)$/i);
            if (moMatch && moMatch[1]) {
                return plainVisToken(moMatch[1]).replace(/\s+/g, ' ').trim();
            }
            const rawToks = Array.from(new Set(
                plainVisToken(rawTxt)
                    .replace(/\bSALAS\b/g, 'SALA')
                    .replace(/\bSALAMODULAR\b/g, 'SALA MODULAR')
                    .split(/\s+/)
                    .map((t) => COVER_MODEL_TYPO_MAP[t] || t)
                    .filter((t) => t.length >= 2 && !covGenericSet.has(t))
            ));
            if (!rawToks.length) return '';
            const strippedColors = rawToks.slice();
            while (strippedColors.length > 1 && covColorSet.has(strippedColors[strippedColors.length - 1])) {
                strippedColors.pop();
            }
            return strippedColors.join(' ').trim();
        };
        const deletedCoverModels = new Set();
        Object.keys(ovMapAll).forEach((rk) => {
            const ku = String(rk || '').trim().toUpperCase();
            if (ku.indexOf('VCOV:') !== 0) return;
            const ov = ovMapAll[rk];
            if (!ov || (ov.status !== 'ELIMINADO' && ov.status !== 'ARCHIVADO')) return;
            const dmKey = extractCoverModelGroupKeyFotos(ov.name || ku.slice(5), ku.slice(5));
            if (dmKey) deletedCoverModels.add(dmKey);
        });
        const hasRealOverridePhotoUrl = (ovKey) => {
            const ov = ovMapAll[ovKey];
            if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') return false;
            const rawNote = cleanStr(ov.note);
            return Boolean(rawNote && (/^https?:\/\//i.test(rawNote) || /^data:image\//i.test(rawNote)));
        };

        // Mapear productos por modelo exacto para unir todos los colores/variantes de cada modelo (ej. todas las MILÁN)
        const prodSalaSkusByModel = new Map();
        const prodAllSkusByModel = new Map();
        const prodListNow = Array.isArray(state.products) ? state.products : [];
        for (let i = 0; i < prodListNow.length; i++) {
            const p = prodListNow[i];
            if (!p || !p.sku) continue;
            const moKey = plainVisToken(p.modelo || '').replace(/\s+/g, ' ').trim();
            if (!moKey || moKey.length < 2) continue;
            const skuUp = cleanStr(p.sku).toUpperCase();
            if (!skuUp) continue;
            let allArr = prodAllSkusByModel.get(moKey);
            if (!allArr) { allArr = []; prodAllSkusByModel.set(moKey, allArr); }
            allArr.push(skuUp);
            const fullProdTok = plainVisToken((p.categoria || '') + ' ' + (p.tipo || '') + ' ' + (p.displayName || ''));
            if (/\b(SALA|SALAS|SOFA|LOVE\s*SEAT|LOVESEAT|ESQUINERO|CHAISE|MODULAR|FUTON|FUTTON|SILLON|OTTOMAN|OTOMAN|EXTERIOR)\b/.test(fullProdTok)) {
                let salaArr = prodSalaSkusByModel.get(moKey);
                if (!salaArr) { salaArr = []; prodSalaSkusByModel.set(moKey, salaArr); }
                salaArr.push(skuUp);
            }
        }

        const mergeCoverAutoSkus = (dst, srcList) => {
            if (!dst || !Array.isArray(srcList) || !srcList.length) return;
            if (!Array.isArray(dst.autoSkus)) dst.autoSkus = [];
            const seen = new Set(dst.autoSkus.map((s) => cleanStr(s).toUpperCase()).filter(Boolean));
            for (let si = 0; si < srcList.length; si++) {
                const su = cleanStr(srcList[si]).toUpperCase();
                if (!su || seen.has(su)) continue;
                seen.add(su);
                dst.autoSkus.push(su);
            }
        };

        // Agrupar portadas del catálogo por modelo (no por color ni tipo)
        const coversByModelKey = new Map();
        for (let ci = 0; ci < covers.length; ci++) {
            const c = covers[ci];
            if (!c || !c.overrideKey) continue;
            const mKey = extractCoverModelGroupKeyFotos(c.title || c.groupKey || '', c.groupKey || '');
            if (!mKey) continue;
            let arr = coversByModelKey.get(mKey);
            if (!arr) { arr = []; coversByModelKey.set(mKey, arr); }
            arr.push(c);
        }

        for (let pi = 0; pi < portadaAssets.length; pi++) {
            const pa = portadaAssets[pi];
            const paFid = cleanStr(pa && (pa.fileId || extractDriveFileId(pa.viewUrl || '')));
            const stem = stripImageExtensionFotos(pa.name).toUpperCase();
            if (!stem) continue;
            const k = compactVisualOverrideKeyFotos('VCOV:', stem);
            if (!k) continue;
            const ov = ovMapAll[k];
            if (ov && (ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO')) continue;
            const paModelKey = extractCoverModelGroupKeyFotos(stem, '');
            if (paModelKey && deletedCoverModels.has(paModelKey)) continue;
            const matchedList = [];
            const directCov = covByKey.get(k);
            if (directCov) matchedList.push(directCov);
            if (paModelKey && coversByModelKey.has(paModelKey)) {
                const modelMatches = coversByModelKey.get(paModelKey);
                for (let mi = 0; mi < modelMatches.length; mi++) {
                    if (matchedList.indexOf(modelMatches[mi]) === -1) {
                        matchedList.push(modelMatches[mi]);
                    }
                }
            }
            if (matchedList.length > 0) {
                // Elegir la mejor portada base (la que ya tenga override con foto o la de más piezas) y unir TODAS las variantes del modelo
                let primary = matchedList[0];
                for (let mi = 1; mi < matchedList.length; mi++) {
                    const cand = matchedList[mi];
                    const candHasOv = hasRealOverridePhotoUrl(String(cand.overrideKey || '').toUpperCase());
                    const primHasOv = hasRealOverridePhotoUrl(String(primary.overrideKey || '').toUpperCase());
                    if ((candHasOv && !primHasOv) || (candHasOv === primHasOv && (cand.autoSkus ? cand.autoSkus.length : 0) > (primary.autoSkus ? primary.autoSkus.length : 0))) {
                        primary = cand;
                    }
                }
                for (let mi = 0; mi < matchedList.length; mi++) {
                    const m = matchedList[mi];
                    if (!m.drivePhotoUrl) m.drivePhotoUrl = pa.viewUrl;
                    if (!m.driveFileId && paFid) m.driveFileId = paFid;
                    if (!m.samplePhoto) m.samplePhoto = pa.viewUrl;
                    if (m !== primary) {
                        mergeCoverAutoSkus(primary, m.autoSkus);
                    }
                }
                if (paModelKey) {
                    const extraModelSkus = prodSalaSkusByModel.get(paModelKey) || prodAllSkusByModel.get(paModelKey);
                    if (extraModelSkus && extraModelSkus.length) {
                        mergeCoverAutoSkus(primary, extraModelSkus);
                    }
                }
            } else {
                const extraModelSkus = paModelKey
                    ? (prodSalaSkusByModel.get(paModelKey) || prodAllSkusByModel.get(paModelKey) || [])
                    : [];
                const driveCov = {
                    groupKey: (paModelKey || stem).toLowerCase(),
                    overrideKey: k,
                    title: stem,
                    subCat: '1.2 PORTADAS',
                    mainCat: 'PORTADAS',
                    isModular: extraModelSkus.length > 0 ? 1 : 0,
                    itemCount: extraModelSkus.length,
                    fabricCount: 0,
                    samplePhoto: pa.viewUrl,
                    drivePhotoUrl: pa.viewUrl,
                    driveFileId: paFid,
                    autoSkus: extraModelSkus.slice(),
                    fromDriveTaxonomy: true
                };
                covers.push(driveCov);
                covByKey.set(k, driveCov);
                if (paModelKey) {
                    let arr = coversByModelKey.get(paModelKey);
                    if (!arr) { arr = []; coversByModelKey.set(paModelKey, arr); }
                    arr.push(driveCov);
                }
            }
        }

        // Unificar portadas repetidas por modelo y por fileId de Drive; si 1.2 PORTADAS está cargada, mostrar SOLO portadas con foto
        const unifiedCovers = [];
        const unifiedByModel = new Map();
        const seenCoverFileIds = new Set();
        const coversSortedForMerge = covers.slice().sort((a, b) => {
            const aPhoto = (a.drivePhotoUrl || hasRealOverridePhotoUrl(String(a.overrideKey || '').toUpperCase())) ? 1 : 0;
            const bPhoto = (b.drivePhotoUrl || hasRealOverridePhotoUrl(String(b.overrideKey || '').toUpperCase())) ? 1 : 0;
            if (aPhoto !== bPhoto) return bPhoto - aPhoto;
            const aOv = hasRealOverridePhotoUrl(String(a.overrideKey || '').toUpperCase()) ? 1 : 0;
            const bOv = hasRealOverridePhotoUrl(String(b.overrideKey || '').toUpperCase()) ? 1 : 0;
            if (aOv !== bOv) return bOv - aOv;
            return ((b.autoSkus ? b.autoSkus.length : 0) - (a.autoSkus ? a.autoSkus.length : 0));
        });
        for (let ci = 0; ci < coversSortedForMerge.length; ci++) {
            const c = coversSortedForMerge[ci];
            if (!c || !c.overrideKey) continue;
            const ovKeyUp = String(c.overrideKey).trim().toUpperCase();
            const hasPhoto = Boolean(c.drivePhotoUrl || hasRealOverridePhotoUrl(ovKeyUp));
            if (hasPortadaPhotoSource && !hasPhoto) continue;
            const fid = cleanStr(c.driveFileId || extractDriveFileId(c.drivePhotoUrl || (ovMapAll[ovKeyUp] && ovMapAll[ovKeyUp].note) || ''));
            const mKey = extractCoverModelGroupKeyFotos(c.title || c.groupKey || '', c.groupKey || '');
            const mergeKey = mKey || ovKeyUp;
            if (unifiedByModel.has(mergeKey)) {
                const targetCov = unifiedByModel.get(mergeKey);
                mergeCoverAutoSkus(targetCov, c.autoSkus);
                const mergedSpec = getCoverPiecesSpecInFotos(ovKeyUp);
                if (mergedSpec.add && mergedSpec.add.length) mergeCoverAutoSkus(targetCov, mergedSpec.add);
                if (!targetCov.drivePhotoUrl && c.drivePhotoUrl) targetCov.drivePhotoUrl = c.drivePhotoUrl;
                if (!targetCov.samplePhoto && c.samplePhoto) targetCov.samplePhoto = c.samplePhoto;
                const effCount = getEffectiveCoverSkusInFotos(targetCov).length;
                if (effCount > 0) targetCov.itemCount = effCount;
                continue;
            }
            if (fid && seenCoverFileIds.has(fid)) continue;
            if (fid) seenCoverFileIds.add(fid);
            if (mKey && hasPhoto) {
                const extraModelSkus = prodSalaSkusByModel.get(mKey) || prodAllSkusByModel.get(mKey);
                if (extraModelSkus && extraModelSkus.length) {
                    mergeCoverAutoSkus(c, extraModelSkus);
                }
            }
            const effCount = getEffectiveCoverSkusInFotos(c).length;
            if (effCount > 0 || c.isCustom || (Array.isArray(c.autoSkus) && c.autoSkus.length > 0)) {
                c.itemCount = effCount;
            }
            unifiedByModel.set(mergeKey, c);
            unifiedCovers.push(c);
        }
        covers = unifiedCovers;

        // Priorizar Portadas personalizadas nuevas y Salas Modulares, Salas en L, Sofá Camas y Exterior
        covers.sort((a, b) =>
            ((b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0)) ||
            ((b.isModular || 0) - (a.isModular || 0)) ||
            ((b.itemCount || 0) - (a.itemCount || 0)) ||
            String(a.title || '').localeCompare(String(b.title || ''), 'es')
        );

        fabrics = buildSwatchListForTaxonomy('VFAB:', 'fabric', 'FABRIC_SWATCH', 'telas', fabrics);
        woods = buildSwatchListForTaxonomy('VWOD:', 'wood', 'WOOD_SWATCH', 'maderas', woods);
        const fabricWoods = buildSwatchListForTaxonomy('VTMD:', 'fabric_wood', 'FABRIC_WOOD_SWATCH', 'tela_madera', []);
        const materials = buildSwatchListForTaxonomy('VMAT:', 'material', 'MATERIAL_SWATCH', 'materiales', []);

        visualState.covers = covers;
        visualState.fabricWoods = fabricWoods;
        visualState.fabrics = fabrics;
        visualState.woods = woods;
        visualState.materials = materials;
        syncVisualDrivePhotoUrlMapFotos(true);
        _visualTargetsDirty = false;
        _lastVisualTargetsRebuildSig = rebuildSig;

        if (visualState.workMode !== 'SKU' && !skipRender) {
            renderVisualTargetsList();
            renderVisualTargetStage();
        }
    }

    function getActiveVisualTargetsList() {
        if (visualState.workMode === 'FABRIC_WOOD') return visualState.fabricWoods;
        if (visualState.workMode === 'FABRIC') return visualState.fabrics;
        if (visualState.workMode === 'WOOD') return visualState.woods;
        if (visualState.workMode === 'MATERIAL') return visualState.materials;
        return visualState.covers;
    }

    function getSelectedVisualTargetObj() {
        const list = getActiveVisualTargetsList();
        const key = String(visualState.selectedOverrideKey || '').trim().toUpperCase();
        if (!key) return null;
        return list.find((it) => String(it.overrideKey || '').toUpperCase() === key) || null;
    }

    function showVisualStageFeedback(msg, isOk) {
        const box = document.getElementById('visualStageFeedbackBox');
        if (!box) return;
        const clean = cleanStr(msg);
        if (!clean) {
            box.textContent = '';
            box.className = 'assign-feedback-banner hidden';
            return;
        }
        box.textContent = clean;
        box.className = 'assign-feedback-banner ' + (isOk ? 'is-ok' : 'is-err');
    }

    window.clearSelectedVisualTarget = function () {
        if (!visualState.selectedOverrideKey) return;
        visualState.selectedOverrideKey = '';
        showVisualStageFeedback('', true);
        renderVisualTargetsList();
        renderVisualTargetStage();
    };

    window.setFotosWorkMode = function (modeRaw) {
        const nextMode = Object.prototype.hasOwnProperty.call(VISUAL_WORK_MODE_META_FOTOS, modeRaw) ? modeRaw : 'SKU';
        visualState.workMode = nextMode;
        visualState.selectedOverrideKey = '';
        showVisualStageFeedback('', true);

        document.querySelectorAll('#fotosWorkModeBar .fotos-work-mode-btn').forEach((btn) => {
            const active = btn.getAttribute('data-work-mode') === nextMode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        const isSku = nextMode === 'SKU';
        const modeMeta = isSku ? null : getVisualModeMetaFotos(nextMode);
        const skuControls = document.getElementById('skuFinderSkuControls');
        const visControls = document.getElementById('visualTargetsFinderWrap');
        const skuStage = document.getElementById('skuStageContentWrap');
        const visStage = document.getElementById('visualStageContentWrap');
        const finderTitle = document.getElementById('skuFinderPanelTitle');
        const stageTitle = document.getElementById('productStagePanelTitle');
        const modeHint = document.getElementById('fotosWorkModeHint');
        const galHint = document.getElementById('galleryQuickHint');
        const directUploadLbl = document.getElementById('btnDirectUploadLabel');
        const openCotBtn = document.getElementById('btnOpenInCotizadorStage');
        const rowBadge = document.getElementById('selectedRowBadge');
        const visSearchInp = document.getElementById('visualTargetSearchInput');

        if (skuControls) skuControls.classList.toggle('hidden', !isSku);
        if (visControls) visControls.classList.toggle('hidden', isSku);
        if (skuStage) skuStage.classList.toggle('hidden', !isSku);
        if (visStage) visStage.classList.toggle('hidden', isSku);
        if (directUploadLbl) directUploadLbl.classList.toggle('hidden', !isSku);
        if (openCotBtn && !isSku) openCotBtn.classList.add('hidden');

        if (finderTitle) {
            finderTitle.textContent = isSku ? 'Buscar SKU' : modeMeta.plural;
        }
        if (stageTitle) {
            stageTitle.textContent = isSku ? 'Producto' : modeMeta.singular;
        }
        if (modeHint) {
            modeHint.textContent = '';
            modeHint.classList.add('hidden');
        }
        if (galHint) {
            galHint.textContent = '';
            galHint.classList.add('hidden');
        }
        const addSwatchBox = document.getElementById('visualAddCustomSwatchBox');
        const addSwatchInp = document.getElementById('visualNewSwatchNameInput');
        if (addSwatchBox) {
            const showAdd = !isSku;
            addSwatchBox.classList.toggle('hidden', !showAdd);
            if (addSwatchInp && showAdd) {
                addSwatchInp.placeholder = modeMeta.addPlaceholder;
            }
        }
        if (visSearchInp && !isSku) {
            visSearchInp.placeholder = modeMeta.searchPlaceholder;
        }

        const jumpFirstBtn = document.querySelector('#mobileFotosJumpBar .mobile-jump-btn[data-jump="secSkuFinder"]');
        if (jumpFirstBtn) {
            jumpFirstBtn.textContent = isSku ? 'SKU' : modeMeta.plural;
        }

        if (isSku) {
            applySkuFiltersAndRender();
            renderSelectedProductStage();
        } else {
            if (rowBadge) rowBadge.textContent = modeMeta.badge;
            visualState.listRenderLimit = 80;
            visualState.piecesRenderLimit = 60;
            rebuildVisualTargetsCatalog({ skipRender: true });
            // Seguridad: nunca pre-seleccionar automáticamente el primer elemento
            visualState.selectedOverrideKey = '';
            renderVisualTargetsList();
            renderVisualTargetStage(true);
            syncFotosBackNav('visual_work_mode');
            hydrateVisualTargetsFromMcpCategoryInFotos(nextMode, false);
        }
        updateAssignButtonState();
    };

    window.expandVisualTargetsListLimit = function () {
        visualState.listRenderLimit = (Number(visualState.listRenderLimit) || 80) + 120;
        renderVisualTargetsList();
    };

    window.selectNextMissingPhotoTarget = function () {
        if (visualState.workMode === 'SKU') {
            const pool = (Array.isArray(state.filteredProducts) && state.filteredProducts.length)
                ? state.filteredProducts
                : state.products;
            if (!pool.length) return false;
            const curIdx = state.selectedSku
                ? pool.findIndex((p) => p && p.sku === state.selectedSku)
                : -1;
            for (let step = 1; step <= pool.length; step++) {
                const cand = pool[(curIdx + step) % pool.length];
                if (cand && !cand.photoUrl) {
                    window.selectSkuProduct(cand.sku);
                    return true;
                }
            }
            showAssignFeedback('✅ Todo con foto.', true);
            return false;
        }

        const list = getActiveVisualTargetsList();
        if (!list.length) return false;
        const curKey = String(visualState.selectedOverrideKey || '').toUpperCase();
        const curIdx = list.findIndex((it) => String(it.overrideKey || '').toUpperCase() === curKey);
        for (let step = 1; step <= list.length; step++) {
            const cand = list[(curIdx + step) % list.length];
            if (cand && !getVisualOverridePhotoUrlInFotos(cand.overrideKey)) {
                window.selectVisualTarget(cand.overrideKey);
                return true;
            }
        }
        showVisualStageFeedback('✅ Todo con foto.', true);
        return false;
    };

    window.setVisualTargetFilter = function (filterMode) {
        visualState.filterMode = (filterMode === 'NO_PHOTO' || filterMode === 'HAS_PHOTO') ? filterMode : 'ALL';
        visualState.listRenderLimit = 80;
        document.querySelectorAll('#visualTargetsFinderWrap [data-visual-filter]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-visual-filter') === visualState.filterMode);
        });
        renderVisualTargetsList();
    };

    window.clearVisualTargetSearch = function () {
        visualState.searchQuery = '';
        visualState.listRenderLimit = 80;
        const inp = document.getElementById('visualTargetSearchInput');
        const clr = document.getElementById('visualTargetSearchClearBtn');
        if (inp) inp.value = '';
        if (clr) clr.classList.add('hidden');
        renderVisualTargetsList();
    };

    function getVisualTargetRawNameInFotos(item, isSwatch) {
        if (!item) return '';
        const ovKey = String(item.overrideKey || '').trim().toUpperCase();
        const ov = (ovKey && visualState && visualState.overridesMap) ? visualState.overridesMap[ovKey] : null;
        if (ov && ov.status !== 'ELIMINADO' && ov.status !== 'ARCHIVADO' && cleanStr(ov.name)) {
            return cleanStr(ov.name);
        }
        return isSwatch
            ? (item.label || item.fabricKey || item.woodKey || '')
            : (item.title || item.groupKey || '');
    }

    function getVisualTargetDisplayNameInFotos(item, isSwatch) {
        const raw = getVisualTargetRawNameInFotos(item, isSwatch);
        if (!item) return '';
        const ovKey = String(item.overrideKey || '').trim().toUpperCase();
        if (item.kind === 'wood' || ovKey.indexOf('VWOD:') === 0) {
            const parsed = splitWoodNameAndProvidersFotos(raw);
            return parsed.displayName || raw;
        }
        return raw;
    }

    function getVisualWoodProvidersTextInFotos(item) {
        if (!item) return '';
        const raw = getVisualTargetRawNameInFotos(item, true);
        return splitWoodNameAndProvidersFotos(raw).providersText || '';
    }

    function updateVisualTargetSelectionInDom(prevKey, nextKey) {
        const listEl = document.getElementById('visualTargetsList');
        if (!listEl || !listEl.querySelectorAll) return false;
        const nodes = listEl.querySelectorAll('.visual-target-item');
        if (!nodes || !nodes.length) return false;
        const prevUp = String(prevKey || '').trim().toUpperCase();
        const nextUp = String(nextKey || '').trim().toUpperCase();
        let foundNext = !nextUp;
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            const k = String(el.getAttribute('data-visual-key') || '').trim().toUpperCase();
            if (k === prevUp && k !== nextUp) el.classList.remove('active');
            if (k === nextUp) {
                el.classList.add('active');
                foundNext = true;
            }
        }
        return foundNext;
    }

    function renderVisualTargetsList() {
        const listEl = document.getElementById('visualTargetsList');
        const countBadge = document.getElementById('skuListCountBadge');
        if (!listEl) return;

        const isFabric = visualState.workMode === 'FABRIC';
        const isWood = visualState.workMode === 'WOOD';
        const isFabricWood = visualState.workMode === 'FABRIC_WOOD';
        const isMaterial = visualState.workMode === 'MATERIAL';
        const isSwatch = isFabric || isWood || isFabricWood || isMaterial;
        const modeMeta = getVisualModeMetaFotos(visualState.workMode);
        const rawList = getActiveVisualTargetsList();
        const qNorm = normalizeSearchText(visualState.searchQuery || '');

        const photoUrlByKey = new Map();
        const filtered = rawList.filter((item) => {
            const ovKeyItem = String((item && item.overrideKey) || '').trim().toUpperCase();
            const ovItem = (ovKeyItem && visualState && visualState.overridesMap) ? visualState.overridesMap[ovKeyItem] : null;
            if (ovItem && ovItem.status === 'ELIMINADO') return false;
            const itemPhotoUrl = getVisualOverridePhotoUrlInFotos(ovKeyItem);
            if (itemPhotoUrl) photoUrlByKey.set(ovKeyItem, itemPhotoUrl);
            const hasPhoto = !!itemPhotoUrl;
            if (visualState.filterMode === 'HAS_PHOTO' && !hasPhoto) return false;
            if (visualState.filterMode === 'NO_PHOTO' && hasPhoto) return false;
            if (qNorm) {
                const dispName = getVisualTargetDisplayNameInFotos(item, isSwatch);
                const provTxt = isWood ? getVisualWoodProvidersTextInFotos(item) : '';
                const hay = normalizeSearchText(
                    dispName + ' ' +
                    provTxt + ' ' +
                    (item.title || item.label || '') + ' ' +
                    (item.subCat || item.colorHint || '') + ' ' +
                    (Array.isArray(item.sampleModels) ? item.sampleModels.join(' ') : '')
                );
                if (hay.indexOf(qNorm) === -1) return false;
            }
            return true;
        });

        if (countBadge && visualState.workMode !== 'SKU') {
            countBadge.textContent = String(filtered.length);
        }

        if (!filtered.length) {
            listEl.innerHTML = '<div class="empty-list-msg">Sin resultados</div>';
            return;
        }

        const prevScrollTop = Number(listEl.scrollTop) || 0;
        const selKey = String(visualState.selectedOverrideKey || '').toUpperCase();
        const limit = Number(visualState.listRenderLimit) || 80;
        const slice = filtered.slice(0, limit);
        const remaining = filtered.length - slice.length;
        const itemsHtml = slice.map((item) => {
            const ovKey = String(item.overrideKey || '').toUpperCase();
            const active = ovKey === selKey;
            const photoUrl = photoUrlByKey.get(ovKey) || '';
            const thumbSrc = photoUrl ? resolveVisualThumbSrcInFotos(photoUrl, 160) : '';
            const fid = extractDriveFileId(photoUrl);
            const title = getVisualTargetDisplayNameInFotos(item, isSwatch);
            const provTxt = isWood ? getVisualWoodProvidersTextInFotos(item) : '';
            const sub = isWood
                ? ((provTxt ? ('Prov: ' + provTxt) : 'Todos los proveedores') + (item.moduleCount ? (' · ' + item.moduleCount + (item.moduleCount === 1 ? ' pza' : ' pzas')) : ''))
                : (isSwatch
                    ? ((item.colorHint ? (item.colorHint + ' · ') : '') + (item.moduleCount ? (item.moduleCount + (item.moduleCount === 1 ? ' pza' : ' pzas')) : '0 pzas'))
                    : ((item.subCat ? (item.subCat + ' · ') : '') + item.itemCount + ' pzas'));

            const thumbInner = thumbSrc
                ? ('<img width="44" height="44" src="' + escapeHtml(thumbSrc) + '" alt="' + escapeHtml(title) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-drive-id="' + escapeHtml(fid) + '" onerror="handlePhotoImgError(this)">')
                : ('<span aria-hidden="true">' + modeMeta.icon + '</span>');

            return (
                '<div class="visual-target-item' + (active ? ' active' : '') + '" role="button" tabindex="0" data-visual-key="' + escapeHtml(ovKey) + '" data-fotos-act="select-visual">' +
                    '<div class="visual-target-thumb' + (isSwatch ? '' : ' is-cover') + '">' + thumbInner + '</div>' +
                    '<div class="visual-target-info">' +
                        '<div class="visual-target-title">' + escapeHtml(title) + '</div>' +
                        '<div class="visual-target-sub">' + escapeHtml(sub) + '</div>' +
                    '</div>' +
                    '<span class="visual-target-pill ' + (photoUrl ? 'has-photo' : 'no-photo') + '">' + (photoUrl ? 'Foto' : 'Sin foto') + '</span>' +
                    '<button type="button" class="sku-quick-btn is-del" title="Eliminar" aria-label="Eliminar ' + escapeHtml(title) + '" data-fotos-act="del-visual" data-visual-key="' + escapeHtml(ovKey) + '">🗑</button>' +
                '</div>'
            );
        }).join('');
        const moreBtnHtml = remaining > 0
            ? ('<button type="button" class="hdr-btn" style="width:100%;margin-top:6px;" data-fotos-act="expand-visual-list">Mostrar más (+' + remaining + ')</button>')
            : '';
        listEl.innerHTML = itemsHtml + moreBtnHtml;
        if (prevScrollTop > 0) listEl.scrollTop = prevScrollTop;
    }

    function syncVisualStageSelectedGalleryPreview() {
        if (visualState.workMode === 'SKU') return;
        const btn = document.getElementById('btnAssignVisualGalleryPhoto');
        const curCanvas = document.getElementById('visualCurPhotoCanvas');
        const badgeEl = document.getElementById('visualPreviewBadge');
        const selPhoto = getActiveSelectedPhotoObject();
        const target = getSelectedVisualTargetObj();
        const isSwatch = visualState.workMode === 'FABRIC' || visualState.workMode === 'WOOD' || visualState.workMode === 'FABRIC_WOOD' || visualState.workMode === 'MATERIAL';

        const canAssignGallery = !!(selPhoto && target);
        if (btn) {
            btn.classList.toggle('hidden', !canAssignGallery);
            btn.disabled = !(canAssignGallery && !visualState.busy);
        }

        if (canAssignGallery && curCanvas) {
            const previewSrc = selPhoto.localDataUrl || selPhoto.thumbDataUrl || buildPhotoThumbUrl(selPhoto.id || selPhoto.viewUrl, 600);
            const fid = extractDriveFileId(selPhoto.id || selPhoto.viewUrl || '');
            if (badgeEl) badgeEl.textContent = 'Lista';
            curCanvas.onclick = null;
            curCanvas.innerHTML =
                '<img width="360" height="270" decoding="async" fetchpriority="high" src="' + escapeHtml(previewSrc) + '" alt="' + escapeHtml(selPhoto.name || 'Vista') + '" referrerpolicy="no-referrer" ' +
                'data-drive-id="' + escapeHtml(fid) + '" onerror="handlePhotoImgError(this)" ' +
                'style="' + (isSwatch ? 'width:100%;height:100%;object-fit:cover;' : 'width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;') + '">';
        } else if (!canAssignGallery) {
            renderVisualTargetStage(true);
        }
    }

    function renderVisualTargetStage(skipGallerySync) {
        const eyebrow = document.getElementById('visualStageEyebrow');
        const titleEl = document.getElementById('visualStageTitle');
        const subEl = document.getElementById('visualStageSub');
        const renameRow = document.getElementById('visualRenameRow');
        const renameInp = document.getElementById('visualRenameInput');
        const provRow = document.getElementById('visualWoodProvidersRow');
        const provInp = document.getElementById('visualWoodProvidersInput');
        const badgeEl = document.getElementById('visualPreviewBadge');
        const curCanvas = document.getElementById('visualCurPhotoCanvas');
        const delBtn = document.getElementById('visualCurDeleteBtn');
        const clearBtn = document.getElementById('btnClearSelectedVisual');
        const urlInp = document.getElementById('visualTargetUrlInput');
        const piecesSec = document.getElementById('visualCoverPiecesSection');
        const isFabric = visualState.workMode === 'FABRIC';
        const isWood = visualState.workMode === 'WOOD';
        const isFabricWood = visualState.workMode === 'FABRIC_WOOD';
        const isMaterial = visualState.workMode === 'MATERIAL';
        const isCover = visualState.workMode === 'COVER';
        const isSwatch = isFabric || isWood || isFabricWood || isMaterial;
        const modeMeta = getVisualModeMetaFotos(visualState.workMode);
        const target = getSelectedVisualTargetObj();

        if (!target) {
            if (eyebrow) eyebrow.textContent = modeMeta.singular;
            if (titleEl) titleEl.textContent = 'Elige ' + modeMeta.singular.toLowerCase();
            if (subEl) subEl.textContent = isCover ? 'Solo inicio' : modeMeta.destFolderTag;
            if (renameRow) renameRow.classList.add('hidden');
            if (renameInp) renameInp.value = '';
            if (provRow) provRow.classList.add('hidden');
            if (provInp) provInp.value = '';
            if (piecesSec) piecesSec.classList.add('hidden');
            if (typeof renderVisualCoverViewsControls === 'function') renderVisualCoverViewsControls(null);
            if (badgeEl) badgeEl.textContent = 'Foto';
            if (curCanvas) {
                curCanvas.onclick = null;
                curCanvas.innerHTML = '<div class="photo-empty-placeholder">Toca o arrastra</div>';
            }
            if (delBtn) delBtn.classList.add('hidden');
            if (clearBtn) clearBtn.classList.add('hidden');
            if (urlInp) urlInp.value = '';
            if (!skipGallerySync) syncVisualStageSelectedGalleryPreview();
            return;
        }

        if (clearBtn) clearBtn.classList.remove('hidden');
        const label = getVisualTargetDisplayNameInFotos(target, isSwatch);
        const provTxt = isWood ? getVisualWoodProvidersTextInFotos(target) : '';
        const curUrl = getVisualOverridePhotoUrlInFotos(target.overrideKey);
        const curThumb = curUrl ? resolveVisualThumbSrcInFotos(curUrl, 600) : '';
        const curLightbox = curUrl ? resolveVisualThumbSrcInFotos(curUrl, 1000) : '';
        const curFid = extractDriveFileId(curUrl);
        const effTargetSkus = getEffectiveVisualTargetSkusInFotos(target, visualState.workMode);
        if (isCover && (effTargetSkus.length > 0 || target.isCustom || (Array.isArray(target.autoSkus) && target.autoSkus.length > 0))) {
            target.itemCount = effTargetSkus.length;
        } else if (isSwatch) {
            target.moduleCount = effTargetSkus.length;
        }

        if (eyebrow) {
            eyebrow.textContent = modeMeta.singular;
        }
        if (titleEl) titleEl.textContent = label;
        if (renameRow && renameInp) {
            const allowRename = isWood || isCover || isFabricWood || isMaterial;
            renameRow.classList.toggle('hidden', !allowRename);
            if (allowRename) {
                renameInp.placeholder = isWood
                    ? 'Nombre de madera (sin proveedor)...'
                    : (isCover ? 'Modificar nombre de portada...' : ('Modificar nombre de ' + modeMeta.singular.toLowerCase() + '...'));
                if (document.activeElement !== renameInp) {
                    renameInp.value = label;
                }
            }
        }
        if (provRow && provInp) {
            provRow.classList.toggle('hidden', !isWood);
            if (isWood && document.activeElement !== provInp) {
                provInp.value = provTxt;
            }
        }
        if (subEl) {
            if (isWood) {
                const provBase = provTxt ? ('Proveedores asignados: ' + provTxt) : 'Aplica a todos los proveedores';
                subEl.textContent = provBase + ' · ' + effTargetSkus.length + (effTargetSkus.length === 1 ? ' pza' : ' pzas');
            } else if (isSwatch) {
                subEl.textContent = effTargetSkus.length
                    ? (effTargetSkus.length + (effTargetSkus.length === 1 ? ' pza' : ' pzas') + (target.modelCount ? (' · ' + target.modelCount + (target.modelCount === 1 ? ' modelo' : ' modelos')) : ''))
                    : '0 pzas';
            } else {
                subEl.textContent = (target.subCat ? (target.subCat + ' · ') : '') + (Number(target.itemCount) || 0) + ' pzas';
            }
        }
        if (curCanvas) {
            if (curThumb) {
                if (badgeEl) badgeEl.textContent = 'Foto';
                curCanvas.onclick = null;
                curCanvas.innerHTML =
                    '<img width="360" height="270" decoding="async" fetchpriority="high" src="' + escapeHtml(curThumb) + '" alt="' + escapeHtml(label) + '" referrerpolicy="no-referrer" ' +
                    'data-drive-id="' + escapeHtml(curFid) + '" onerror="handlePhotoImgError(this)" ' +
                    'style="' + (isSwatch ? 'width:100%;height:100%;object-fit:cover;' : 'width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;') + '" ' +
                    'data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(curLightbox || curThumb) + '">';
            } else {
                if (badgeEl) badgeEl.textContent = 'Sin foto';
                curCanvas.innerHTML = '<div class="photo-empty-placeholder">Toca o arrastra</div>';
                curCanvas.onclick = function () {
                    const inp = document.getElementById('visualTargetFileInput');
                    if (inp) inp.click();
                };
            }
        }
        if (delBtn) delBtn.classList.remove('hidden');
        if (urlInp) urlInp.value = curUrl || '';
        if (typeof renderVisualCoverViewsControls === 'function') renderVisualCoverViewsControls(target, effTargetSkus);
        renderVisualCoverPiecesSection(target, effTargetSkus);
        if (!skipGallerySync) syncVisualStageSelectedGalleryPreview();
    }

    window.expandVisualCoverPiecesLimit = function () {
        visualState.piecesRenderLimit = (Number(visualState.piecesRenderLimit) || 60) + 120;
        const target = getSelectedVisualTargetObj();
        if (target) renderVisualCoverPiecesSection(target);
    };

    function renderVisualCoverPiecesSection(visualTarget, effSkusOpt) {
        const sec = document.getElementById('visualCoverPiecesSection');
        const badge = document.getElementById('visualCoverPiecesCountBadge');
        const listEl = document.getElementById('visualCoverPiecesList');
        const resEl = document.getElementById('visualCoverPieceSearchResults');
        const inp = document.getElementById('visualCoverPieceSearchInput');
        if (!sec) return;
        const mode = visualState.workMode;
        const isSupportedMode = mode === 'COVER' || mode === 'FABRIC' || mode === 'WOOD';
        if (!visualTarget || !isSupportedMode) {
            sec.classList.add('hidden');
            if (resEl) { resEl.classList.add('hidden'); resEl.innerHTML = ''; }
            if (listEl) listEl.innerHTML = '';
            return;
        }
        sec.classList.remove('hidden');
        const kindWord = mode === 'FABRIC' ? 'tela' : (mode === 'WOOD' ? 'madera' : 'portada');
        const skus = Array.isArray(effSkusOpt) ? effSkusOpt : getEffectiveVisualTargetSkusInFotos(visualTarget, mode);
        if (badge) badge.textContent = skus.length + (skus.length === 1 ? ' pza' : ' pzas');
        if (listEl) {
            if (!skus.length) {
                listEl.innerHTML = '<div class="empty-list-msg" style="padding:4px 0;font-size:10.5px;">Sin piezas asignadas a esta ' + kindWord + '. Busca un SKU arriba para agregar.</div>';
            } else {
                const limit = Number(visualState.piecesRenderLimit) || 60;
                const slice = skus.slice(0, limit);
                const remaining = skus.length - slice.length;
                const chipsHtml = slice.map((sk) => {
                    const p = state.productBySku && state.productBySku.get(sk);
                    const pName = p ? (p.displayName || p.colBName || '') : '';
                    const lbl = pName ? (sk + ' · ' + pName) : sk;
                    return '<span class="visual-cover-piece-chip" title="' + escapeHtml(lbl) + '">' +
                        '<span class="visual-cover-piece-chip-txt">' + escapeHtml(lbl) + '</span>' +
                        '<button type="button" class="visual-cover-piece-rm" title="Quitar pieza de esta ' + kindWord + '" aria-label="Quitar ' + escapeHtml(sk) + '" data-fotos-act="cover-rem-sku" data-sku="' + escapeHtml(sk) + '">✕</button>' +
                    '</span>';
                }).join('');
                const moreHtml = remaining > 0
                    ? ('<button type="button" class="hdr-btn is-compact-btn" style="margin-top:4px;" data-fotos-act="expand-visual-pieces">Mostrar más (+' + remaining + ')</button>')
                    : '';
                listEl.innerHTML = chipsHtml + moreHtml;
            }
        }
        if (inp && cleanStr(inp.value)) {
            window.onVisualCoverPieceSearchInput(inp.value);
        } else if (resEl) {
            resEl.classList.add('hidden');
            resEl.innerHTML = '';
        }
    }

    window.onVisualCoverPieceSearchInput = function (rawQuery) {
        const resEl = document.getElementById('visualCoverPieceSearchResults');
        if (!resEl) return;
        const target = getSelectedVisualTargetObj();
        const mode = visualState.workMode;
        const isSupportedMode = mode === 'COVER' || mode === 'FABRIC' || mode === 'WOOD';
        const q = normalizeSearchText(rawQuery || '');
        if (!target || !isSupportedMode || q.length < 2) {
            resEl.classList.add('hidden');
            resEl.innerHTML = '';
            return;
        }
        const assignedSet = new Set(getEffectiveVisualTargetSkusInFotos(target, mode));
        const toks = q.split(/\s+/).filter(Boolean);
        const matches = [];
        const prods = Array.isArray(state.products) ? state.products : [];
        for (let i = 0; i < prods.length && matches.length < 25; i++) {
            const p = prods[i];
            if (!p || !p.sku) continue;
            const sk = cleanStr(p.sku).toUpperCase();
            if (assignedSet.has(sk)) continue;
            const hay = (p.searchSkuNorm || '') + ' ' + (p.searchNameNorm || '') + ' ' + normalizeSearchText(
                (p.modelo || '') + ' ' + (p.categoria || '') + ' ' + (p.proveedor || '') + ' ' + (p.tl || '') + ' ' + (p.md || '') + ' ' + (p.cm || '')
            );
            let ok = true;
            for (let t = 0; t < toks.length; t++) {
                if (hay.indexOf(toks[t]) === -1) { ok = false; break; }
            }
            if (ok) matches.push(p);
        }
        if (!matches.length) {
            resEl.innerHTML = '<div class="empty-list-msg" style="padding:6px;font-size:10.5px;">Sin coincidencias disponibles</div>';
            resEl.classList.remove('hidden');
            return;
        }
        resEl.innerHTML = matches.map((p) => (
            '<div class="visual-cover-piece-result-row">' +
                '<div class="visual-cover-piece-result-info">' +
                    '<span class="visual-cover-piece-result-sku mono">' + escapeHtml(p.sku) + '</span>' +
                    '<span class="visual-cover-piece-result-name">' + escapeHtml(p.displayName || p.colBName || p.sku) + '</span>' +
                '</div>' +
                '<button type="button" class="hdr-btn is-accent is-compact-btn" data-fotos-act="cover-add-sku" data-sku="' + escapeHtml(p.sku) + '">+ Asignar</button>' +
            '</div>'
        )).join('');
        resEl.classList.remove('hidden');
    };

    async function persistCoverPiecesSpecInFotos(coverTarget, nextSpec) {
        if (!coverTarget || !coverTarget.overrideKey) return;
        const ovKey = cleanStr(coverTarget.overrideKey).toUpperCase();
        const piecesKey = coverPiecesKeyFromCoverKeyFotos(ovKey);
        if (!piecesKey) return;
        const serialized = serializeCoverPiecesSpecFotos(nextSpec);
        const coverTitle = getVisualTargetDisplayNameInFotos(coverTarget, false) || coverTarget.title || ovKey.slice(5);
        const nextOverride = {
            sku: piecesKey,
            status: serialized ? 'VISIBLE' : 'ELIMINADO',
            name: cleanStr(coverTitle).slice(0, 140),
            category: 'VISUAL_COVER_PIECES',
            price: null,
            note: serialized,
            updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
            updatedAt: new Date().toLocaleString('es-MX')
        };
        if (!visualState.overridesMap) visualState.overridesMap = {};
        if (serialized) {
            visualState.overridesMap[piecesKey] = nextOverride;
        } else {
            delete visualState.overridesMap[piecesKey];
        }
        coverTarget.itemCount = getEffectiveCoverSkusInFotos(coverTarget).length;
        saveVisualOverridesToLocalStorage();
        broadcastVisualOverrideUpdateToCotizador(piecesKey, nextOverride, !serialized);
        renderVisualTargetsList();
        renderVisualTargetStage();

        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                sku: piecesKey,
                op: serialized ? 'SAVE' : 'DELETE',
                name: nextOverride.name,
                category: 'VISUAL_COVER_PIECES',
                note: serialized
            }), 18000);
            if (res && res.ok) {
                if (serialized && res.override) {
                    visualState.overridesMap[piecesKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                    broadcastVisualOverrideUpdateToCotizador(piecesKey, res.override, false);
                }
                showVisualStageFeedback('✅ Piezas de portada actualizadas.', true);
            } else {
                showVisualStageFeedback('⚠️ Guardado local (' + ((res && res.error) || 'sin conexión') + ').', true);
            }
        } catch (err) {
            showVisualStageFeedback('⚠️ Guardado local.', true);
        }
    }

    async function persistSkuSwatchAssignmentFromVisualTab(skuRaw, fieldKey, nextSwatchKeyRaw, kindWord, isAssign) {
        const skuKey = cleanStr(skuRaw).toUpperCase();
        if (!skuKey) return;
        const nextKey = cleanStr(nextSwatchKeyRaw).toUpperCase();
        const prevOvr = (visualState && visualState.overridesMap && visualState.overridesMap[skuKey]) || {};
        const prevInfo = parseProductInfoOverrideNoteFotos(prevOvr.note) || {};
        const nextInfo = Object.assign({}, prevInfo);
        if (nextKey) {
            nextInfo[fieldKey] = nextKey;
        } else {
            delete nextInfo[fieldKey];
        }
        const notePayload = Object.keys(nextInfo).length ? ('INFO_JSON:' + JSON.stringify(nextInfo)) : '';

        const nextOverride = {
            sku: skuKey,
            status: prevOvr.status || 'VISIBLE',
            name: prevOvr.name || '',
            category: prevOvr.category || '',
            price: prevOvr.price !== undefined ? prevOvr.price : null,
            note: notePayload,
            updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
            updatedAt: new Date().toISOString()
        };

        if (!visualState.overridesMap) visualState.overridesMap = {};
        visualState.overridesMap[skuKey] = nextOverride;
        saveVisualOverridesToLocalStorage();

        const prod = state.productBySku && state.productBySku.get(skuKey);
        if (prod) applyProductInfoOverrideToProd(prod);

        try {
            const msg = { type: 'CREATA_PRODUCT_INFO_SAVED', sku: skuKey, override: nextOverride };
            if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*');
            if (window.opener && !window.opener.closed) window.opener.postMessage(msg, '*');
        } catch (eMsg) {}

        renderVisualTargetsList();
        renderVisualTargetStage();
        if (state.selectedSku && cleanStr(state.selectedSku).toUpperCase() === skuKey && typeof renderSelectedProductStage === 'function') {
            renderSelectedProductStage();
        }

        const pendingMsg = isAssign
            ? ('⏳ Asignando ' + skuKey + ' a esta ' + kindWord + '...')
            : ('⏳ Quitando ' + skuKey + ' de esta ' + kindWord + '...');
        showVisualStageFeedback(pendingMsg, true);

        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                sku: skuKey,
                op: 'SAVE',
                category: prevOvr.category || '',
                note: notePayload
            }), 18000);
            if (res && res.ok) {
                if (res.override) {
                    visualState.overridesMap[skuKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                    if (prod) applyProductInfoOverrideToProd(prod);
                    try {
                        const msgOk = { type: 'CREATA_PRODUCT_INFO_SAVED', sku: skuKey, override: res.override };
                        if (window.parent && window.parent !== window) window.parent.postMessage(msgOk, '*');
                        if (window.opener && !window.opener.closed) window.opener.postMessage(msgOk, '*');
                    } catch (eMsg2) {}
                }
                const okMsg = isAssign
                    ? ('✅ Pieza ' + skuKey + ' asignada a esta ' + kindWord + '.')
                    : ('✅ Pieza ' + skuKey + ' quitada de esta ' + kindWord + '.');
                showVisualStageFeedback(okMsg, true);
            } else {
                showVisualStageFeedback('⚠️ Guardado local (' + ((res && res.error) || 'sin conexión') + ').', true);
            }
        } catch (err) {
            showVisualStageFeedback('⚠️ Guardado local.', true);
        }
    }

    window.assignSkuToSelectedVisualCover = async function (skuRaw) {
        if (visualState.busy) return;
        const mode = visualState.workMode;
        const target = getSelectedVisualTargetObj();
        const sku = cleanStr(skuRaw).toUpperCase();
        if (!target || !target.overrideKey || !sku) return;

        if (mode === 'COVER') {
            const spec = getCoverPiecesSpecInFotos(target.overrideKey);
            const autoSet = new Set((Array.isArray(target.autoSkus) ? target.autoSkus : []).map((x) => cleanStr(x).toUpperCase()));
            spec.remove = spec.remove.filter((x) => x !== sku);
            if (!autoSet.has(sku) && spec.add.indexOf(sku) === -1) {
                spec.add.push(sku);
            }
            await persistCoverPiecesSpecInFotos(target, spec);
            return;
        }

        if (mode === 'FABRIC' || mode === 'WOOD') {
            const fieldKey = mode === 'FABRIC' ? 'fk' : 'wk';
            const kindWord = mode === 'FABRIC' ? 'tela' : 'madera';
            await persistSkuSwatchAssignmentFromVisualTab(sku, fieldKey, target.overrideKey, kindWord, true);
        }
    };

    window.removeSkuFromSelectedVisualCover = async function (skuRaw) {
        if (visualState.busy) return;
        const mode = visualState.workMode;
        const target = getSelectedVisualTargetObj();
        const sku = cleanStr(skuRaw).toUpperCase();
        if (!target || !target.overrideKey || !sku) return;

        if (mode === 'COVER') {
            const spec = getCoverPiecesSpecInFotos(target.overrideKey);
            const autoSet = new Set((Array.isArray(target.autoSkus) ? target.autoSkus : []).map((x) => cleanStr(x).toUpperCase()));
            spec.add = spec.add.filter((x) => x !== sku);
            if (autoSet.has(sku) && spec.remove.indexOf(sku) === -1) {
                spec.remove.push(sku);
            }
            await persistCoverPiecesSpecInFotos(target, spec);
            return;
        }

        if (mode === 'FABRIC' || mode === 'WOOD') {
            const fieldKey = mode === 'FABRIC' ? 'fk' : 'wk';
            const kindWord = mode === 'FABRIC' ? 'tela' : 'madera';
            const ovKey = cleanStr(target.overrideKey).toUpperCase();
            const prod = state.productBySku && state.productBySku.get(sku);
            const wouldAutoMatch = prod ? doesProductAutoMatchSwatchInFotos(prod, mode, ovKey) : false;
            const nextKey = wouldAutoMatch ? '__NONE__' : '';
            await persistSkuSwatchAssignmentFromVisualTab(sku, fieldKey, nextKey, kindWord, false);
        }
    };

    window.selectVisualTarget = function (overrideKey) {
        const prevKey = String(visualState.selectedOverrideKey || '').trim().toUpperCase();
        const nextKey = String(overrideKey || '').trim().toUpperCase();
        visualState.selectedOverrideKey = nextKey;
        visualState.piecesRenderLimit = 60;
        showVisualStageFeedback('', true);
        const pInp = document.getElementById('visualCoverPieceSearchInput');
        if (pInp) pInp.value = '';
        if (!updateVisualTargetSelectionInDom(prevKey, nextKey)) {
            renderVisualTargetsList();
        }
        renderVisualTargetStage();
    };

    function optimizeVisualFileForMode(file, isFabric) {
        if (!isFabric) {
            return readFileAsOptimizedDataUrl(file);
        }
        // Tela / Swatch: conservar textura completa (sin recortar bordes blancos) hasta 640px
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.onload = () => {
                const rawResult = String(reader.result || '');
                const isHeic = isHeicImageFile(file);
                const rawUrl = normalizeImageDataUrl(rawResult, (file && file.name) || 'tela.jpg');
                if (typeof Image === 'undefined') { resolve(rawUrl); return; }
                const img = new Image();
                img.onerror = () => {
                    if (isHeic) {
                        const heicMime = /\.heif$/i.test(cleanStr(file && file.name)) ? 'image/heif' : 'image/heic';
                        const safeHeic = rawUrl.replace(/^data:[^;]*;base64,/i, 'data:' + heicMime + ';base64,');
                        showVisualStageFeedback('⚠️ Imagen HEIC sin decodificar en este navegador; se enviará original (' + heicMime + ').', false);
                        resolve(safeHeic);
                        return;
                    }
                    resolve(rawUrl);
                };
                img.onload = () => {
                    let c = null;
                    try {
                        const nw = img.naturalWidth || img.width || 1;
                        const nh = img.naturalHeight || img.height || 1;
                        const cap = 640;
                        const sc = Math.min(1, cap / Math.max(nw, nh));
                        const tw = Math.max(1, Math.round(nw * sc));
                        const th = Math.max(1, Math.round(nh * sc));
                        c = document.createElement('canvas');
                        c.width = tw;
                        c.height = th;
                        const ctx = c.getContext('2d');
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, tw, th);
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';
                        ctx.drawImage(img, 0, 0, tw, th);
                        resolve(c.toDataURL('image/jpeg', 0.84));
                    } catch (eC) {
                        resolve(rawUrl);
                    } finally {
                        if (c) {
                            try { c.width = 0; c.height = 0; } catch (eRel) {}
                        }
                    }
                };
                img.src = rawUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    async function persistVisualPhotoOverrideFromFotos(target, photoUrl, opMode) {
        if (!target || !target.overrideKey) return { ok: false, error: 'Elige primero.' };
        const modeMeta = getVisualModeMetaFotos(visualState.workMode);
        const isWood = visualState.workMode === 'WOOD';
        const isSwatch = visualState.workMode !== 'COVER';
        const ovKey = String(target.overrideKey).trim().toUpperCase();
        const op = opMode === 'DELETE' ? 'DELETE' : 'SAVE';
        const nextUrl = op === 'DELETE' ? '' : cleanStr(photoUrl);
        if (op === 'SAVE' && /^blob:/i.test(nextUrl)) {
            return { ok: false, error: 'URL temporal inválida; vuelve a subir la imagen.' };
        }
        const label = isSwatch ? (target.label || target.fabricKey || target.woodKey || target.targetKey) : (target.title || target.groupKey);
        const categoryTag = modeMeta.categoryTag;
        const targetKindTag = modeMeta.targetKindTag;
        const destFolderTag = modeMeta.destFolderTag;

        const localEntry = op === 'DELETE' ? null : {
            sku: ovKey,
            status: 'VISIBLE',
            name: cleanStr(label).slice(0, 140),
            category: categoryTag,
            price: null,
            note: nextUrl,
            updatedBy: OWNER_EMAIL,
            updatedAt: new Date().toLocaleString('es-MX')
        };

        if (op === 'DELETE') {
            const deletedPrev = visualState.overridesMap[ovKey];
            const deletedPrevUrl = deletedPrev ? cleanStr(deletedPrev.note) : '';
            const deletedPrevFid = deletedPrev ? (cleanStr(deletedPrev.localFileId) || extractDriveFileId(deletedPrevUrl)) : '';
            if (isWood && DEFAULT_WOOD_SWATCHES_FOTOS[ovKey]) {
                visualState.overridesMap[ovKey] = {
                    sku: ovKey,
                    status: 'ELIMINADO',
                    name: cleanStr(label).slice(0, 140),
                    category: 'WOOD_SWATCH',
                    price: null,
                    note: '',
                    updatedBy: OWNER_EMAIL,
                    updatedAt: new Date().toLocaleString('es-MX')
                };
            } else {
                delete visualState.overridesMap[ovKey];
            }
            const cleanedQ = readFotosOfflineOutbox().filter((it) => {
                if (!it) return false;
                if (it.type === 'visual_override_upload' && cleanStr(it.overrideKey).toUpperCase() === ovKey) {
                    if (it.localFileId) deleteOfflinePhotoBlobIdb(it.localFileId);
                    return false;
                }
                return true;
            });
            writeFotosOfflineOutbox(cleanedQ);
            const cleanedRecents = readRecentUploadsStore().filter((it) => {
                if (!it) return false;
                if (cleanStr(it.targetKey).toUpperCase() === ovKey) return false;
                if (deletedPrevFid && cleanStr(it.id) === deletedPrevFid) return false;
                return true;
            });
            writeRecentUploadsStore(cleanedRecents);
            if (typeof renderRecentUploadedStrip === 'function') {
                renderRecentUploadedStrip();
            }
        } else {
            visualState.overridesMap[ovKey] = localEntry;
        }
        saveVisualOverridesToLocalStorage();
        invalidateLoadedPhotosCache();
        broadcastVisualOverrideUpdateToCotizador(ovKey, localEntry, op === 'DELETE');
        renderVisualTargetsList();
        renderVisualTargetStage();
        if (op === 'SAVE' && nextUrl) {
            recordRecentUploadedPhoto({
                viewUrl: nextUrl,
                targetKey: ovKey,
                targetLabel: label,
                targetKind: targetKindTag,
                destFolderName: destFolderTag,
                ts: Date.now()
            });
        } else {
            renderInboxGallery();
        }

        const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isOfflineNow && op === 'SAVE' && nextUrl) {
            enqueueFotosOfflineOutbox({
                id: 'op_vis_' + Date.now() + '_' + ovKey,
                type: 'visual_override_upload',
                overrideKey: ovKey,
                label: label,
                categoryTag: categoryTag,
                directUrl: nextUrl,
                queuedAt: Date.now()
            });
            return { ok: true, offlineQueued: true };
        }

        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({
                sku: ovKey,
                op: op === 'DELETE' ? 'DELETE' : 'RESTORE',
                name: cleanStr(label).slice(0, 140),
                category: categoryTag,
                price: '',
                note: nextUrl
            }, auth), 22000);
            if (res && res.ok) {
                if (op !== 'DELETE' && res.override) {
                    visualState.overridesMap[ovKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                    invalidateLoadedPhotosCache();
                    broadcastVisualOverrideUpdateToCotizador(ovKey, res.override, false);
                    renderInboxGallery();
                }
                return { ok: true };
            }
            if (res && res.unavailable && op === 'SAVE' && nextUrl) {
                enqueueFotosOfflineOutbox({
                    id: 'op_vis_' + Date.now() + '_' + ovKey,
                    type: 'visual_override_upload',
                    overrideKey: ovKey,
                    label: label,
                    categoryTag: categoryTag,
                    directUrl: nextUrl,
                    queuedAt: Date.now()
                });
                return { ok: true, offlineQueued: true };
            }
            return { ok: false, error: (res && res.error) || 'Guardado local.' };
        } catch (err) {
            return { ok: false, error: (err && err.message) || 'Guardado local.' };
        }
    }

    window.uploadVisualTargetPhotoFile = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file || visualState.busy) return;
        const target = getSelectedVisualTargetObj();
        if (!target) {
            showVisualStageFeedback('Elige primero de la lista.', false);
            if (inputEl) inputEl.value = '';
            return;
        }
        const modeMeta = getVisualModeMetaFotos(visualState.workMode);
        const isFabric = visualState.workMode === 'FABRIC';
        const isWood = visualState.workMode === 'WOOD';
        const isSwatch = visualState.workMode !== 'COVER';
        const label = isSwatch ? (target.label || target.fabricKey || target.woodKey || target.targetKey) : (target.title || target.groupKey);
        const ovKey = String(target.overrideKey).trim().toUpperCase();
        const categoryTag = modeMeta.categoryTag;
        const kindParam = modeMeta.kind;
        const targetKindTag = modeMeta.targetKindTag;
        const destFolderTag = modeMeta.destFolderTag;
        const safeFileName = cleanStr(file.name) || (modeMeta.kind + '_' + Date.now() + '.jpg');
        const localVisId = 'local_vis_' + Date.now() + '_' + Math.floor(Math.random() * 9000 + 1000);
        const hasPrevOverride = Object.prototype.hasOwnProperty.call(visualState.overridesMap, ovKey);
        const prevOverrideBeforeSave = hasPrevOverride ? visualState.overridesMap[ovKey] : null;
        const rollbackVisualUpload = () => {
            if (hasPrevOverride && prevOverrideBeforeSave) {
                visualState.overridesMap[ovKey] = prevOverrideBeforeSave;
            } else {
                delete visualState.overridesMap[ovKey];
            }
            saveVisualOverridesToLocalStorage();
            invalidateLoadedPhotosCache();
            broadcastVisualOverrideUpdateToCotizador(ovKey, prevOverrideBeforeSave, !hasPrevOverride);
            renderVisualTargetsList();
            renderVisualTargetStage();
            renderInboxGallery();
        };

        visualState.busy = true;
        showVisualStageFeedback('⚡ Subiendo ' + label + '...', true);

        try {
            const dataUrl = await optimizeVisualFileForMode(file, isSwatch);
            const optimisticEntry = {
                sku: ovKey,
                status: 'VISIBLE',
                name: cleanStr(label).slice(0, 140),
                category: categoryTag,
                price: null,
                note: dataUrl,
                localFileId: localVisId,
                updatedBy: OWNER_EMAIL,
                updatedAt: new Date().toLocaleString('es-MX')
            };

            // Actualización optimista inmediata en Cotizador + quitar selección para no sobrescribir por error
            visualState.overridesMap[ovKey] = optimisticEntry;
            saveVisualOverridesToLocalStorage();
            broadcastVisualOverrideUpdateToCotizador(ovKey, optimisticEntry, false);
            visualState.selectedOverrideKey = '';
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
            renderVisualTargetsList();
            renderVisualTargetStage();
            updateGallerySelectionInDom();

            const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (isOfflineNow) {
                await putOfflinePhotoBlobIdb(localVisId, dataUrl, safeFileName);
                enqueueFotosOfflineOutbox({
                    id: 'op_vis_' + Date.now() + '_' + ovKey,
                    type: 'visual_override_upload',
                    overrideKey: ovKey,
                    label: label,
                    categoryTag: categoryTag,
                    fileName: safeFileName,
                    localFileId: localVisId,
                    queuedAt: Date.now()
                });
                showVisualStageFeedback('⚡ En cola offline: ' + label + ' (se subirá al volver la red).', true);
                return;
            }

            const auth = buildOwnerAuthPayload();
            let res = await callWebAppPost('fotos_upload_visual_override', Object.assign({
                overrideKey: ovKey,
                kind: kindParam,
                label: label,
                categoria: kindParam === 'cover' ? cleanStr(target && target.categoria) : '',
                modelName: kindParam === 'cover' ? cleanStr(label) : '',
                categoryTag: categoryTag,
                fileName: safeFileName,
                dataUrl: dataUrl
            }, auth), 45000);

            if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                const upRes = await callWebAppPost('inv_upload_product_photo', Object.assign({
                    advisorName: 'Kevin Reyna',
                    sku: ovKey,
                    fileName: safeFileName,
                    productName: (isFabric ? 'TELA ' : (isWood ? 'MADERA ' : 'PORTADA ')) + label,
                    categoria: isFabric ? 'TELAS' : (isWood ? 'MADERAS' : 'SALAS'),
                    tipo: targetKindTag,
                    targetFolderId: VISUAL_UPLOAD_DRIVE_FOLDER_ID,
                    driveOnly: true,
                    skipSheetWrite: true,
                    skipCategoryCopy: true,
                    dataUrl: dataUrl
                }, auth), 40000);
                const fidFb = cleanStr((upRes && upRes.fileId) || (upRes && upRes.driveUrl && extractDriveFileId(upRes.driveUrl)));
                const urlFb = cleanStr(upRes && upRes.driveUrl) || (fidFb ? ('https://drive.google.com/file/d/' + fidFb + '/view?usp=sharing') : '');
                if (upRes && upRes.ok && urlFb) {
                    const saveFb = await persistVisualPhotoOverrideFromFotos(target, urlFb, 'SAVE');
                    res = saveFb.ok ? { ok: true, driveUrl: urlFb, fileId: fidFb } : { ok: false, error: saveFb.error };
                } else {
                    res = upRes;
                }
            }

            if (!res || !res.ok) {
                if (res && res.authRequired && !res.rateLimited) {
                    rollbackVisualUpload();
                    window.lockFotosPortal();
                    return;
                }
                if (res && (res.unavailable || res.rateLimited)) {
                    if (res.rateLimited) {
                        _inboxRateLimitBackoffUntilMs = Date.now() + RATE_LIMIT_BACKOFF_MS;
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                    }
                    await putOfflinePhotoBlobIdb(localVisId, dataUrl, safeFileName);
                    enqueueFotosOfflineOutbox({
                        id: 'op_vis_' + Date.now() + '_' + ovKey,
                        type: 'visual_override_upload',
                        overrideKey: ovKey,
                        label: label,
                        categoryTag: categoryTag,
                        fileName: safeFileName,
                        localFileId: localVisId,
                        queuedAt: Date.now()
                    });
                    showVisualStageFeedback(
                        res.rateLimited
                            ? ('⏳ Sincronizando en segundo plano: ' + label + '.')
                            : ('⚡ Sin red · en cola: ' + label + '.'),
                        true
                    );
                    return;
                }
                rollbackVisualUpload();
                showVisualStageFeedback('❌ ' + ((res && res.error) || 'Error al subir.'), false);
                return;
            }
            const finalDriveUrl = cleanStr(res.driveUrl || res.newUrl);
            const finalOverride = res.override || Object.assign({}, optimisticEntry, { note: finalDriveUrl || dataUrl });
            visualState.overridesMap[ovKey] = finalOverride;
            if (res.fileId) {
                state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || safeFileName);
            }
            if (typeof res.rev === 'string' && res.rev) {
                state.inboxRev = cleanStr(res.rev);
            }
            if (Array.isArray(res.recentUploads)) {
                mergeSharedRecentUploadsFromServer(res.recentUploads);
            }
            recordRecentUploadedPhoto({
                fileId: cleanStr(res.fileId || extractDriveFileId(finalDriveUrl) || localVisId),
                viewUrl: finalDriveUrl,
                fileName: cleanStr(res.fileName || safeFileName),
                targetKey: ovKey,
                targetLabel: label,
                targetKind: targetKindTag,
                localDataUrl: dataUrl,
                destFolderName: destFolderTag,
                ts: Date.now()
            });
            saveVisualOverridesToLocalStorage();
            invalidateLoadedPhotosCache();
            broadcastVisualOverrideUpdateToCotizador(ovKey, finalOverride, false);
            notifyFotosInboxChanged('upload_visual');
            renderVisualTargetsList();
            renderInboxGallery();
            showVisualStageFeedback('✅ ' + label + ' guardada.', true);
        } catch (err) {
            rollbackVisualUpload();
            showVisualStageFeedback('❌ ' + ((err && err.message) || 'Error al subir.'), false);
        } finally {
            visualState.busy = false;
            if (inputEl) {
                try { inputEl.value = ''; } catch (eClr) {}
            }
            syncVisualStageSelectedGalleryPreview();
        }
    };

    window.assignGalleryPhotoToVisualTarget = async function () {
        if (visualState.busy) return;
        const target = getSelectedVisualTargetObj();
        const selPhoto = getActiveSelectedPhotoObject();
        if (!target || !selPhoto) return;

        const modeMeta = getVisualModeMetaFotos(visualState.workMode);
        const isFabric = visualState.workMode === 'FABRIC';
        const isWood = visualState.workMode === 'WOOD';
        const isSwatch = visualState.workMode !== 'COVER';
        const label = isSwatch ? (target.label || target.fabricKey || target.woodKey || target.targetKey) : (target.title || target.groupKey);
        const ovKey = String(target.overrideKey).trim().toUpperCase();
        const categoryTag = modeMeta.categoryTag;
        const kindParam = modeMeta.kind;
        const targetKindTag = modeMeta.targetKindTag;
        const destFolderTag = modeMeta.destFolderTag;
        const fromLoaded = !!selPhoto.fromLoaded;
        const rawPhotoId = cleanStr(selPhoto.id);
        let activePhotoId = rawPhotoId;
        let isLocal = isLocalTempPhotoId(activePhotoId);
        let directUrl = cleanStr(selPhoto.viewUrl) || (!isLocal && activePhotoId ? ('https://drive.google.com/file/d/' + activePhotoId + '/view?usp=sharing') : '');
        const optimisticPreview = (selPhoto.localDataUrl && String(selPhoto.localDataUrl).indexOf('data:image/') === 0)
            ? String(selPhoto.localDataUrl)
            : directUrl;

        const hasPrevOverride = Object.prototype.hasOwnProperty.call(visualState.overridesMap, ovKey);
        const prevOverrideBeforeSave = hasPrevOverride ? visualState.overridesMap[ovKey] : null;
        const prevRawInboxItem = (!fromLoaded && rawPhotoId) ? (state.rawInboxFromDrive.find((f) => f && f.id === rawPhotoId) || null) : null;
        const prevInboxItem = (!fromLoaded && rawPhotoId) ? (state.inboxFiles.find((f) => f && f.id === rawPhotoId) || null) : null;
        const prevNuevasItem = (!fromLoaded && rawPhotoId) ? (state.fotosNuevasSheetItems.find((f) => f && f.id === rawPhotoId) || null) : null;
        const rollbackVisualAssign = () => {
            if (hasPrevOverride && prevOverrideBeforeSave) {
                visualState.overridesMap[ovKey] = prevOverrideBeforeSave;
            } else {
                delete visualState.overridesMap[ovKey];
            }
            if (prevRawInboxItem && !state.rawInboxFromDrive.some((f) => f && f.id === rawPhotoId)) {
                state.rawInboxFromDrive = [prevRawInboxItem].concat(state.rawInboxFromDrive);
            }
            if (prevInboxItem && !state.inboxFiles.some((f) => f && f.id === rawPhotoId)) {
                state.inboxFiles = [prevInboxItem].concat(state.inboxFiles);
            }
            if (prevNuevasItem && !state.fotosNuevasSheetItems.some((f) => f && f.id === rawPhotoId)) {
                state.fotosNuevasSheetItems = [prevNuevasItem].concat(state.fotosNuevasSheetItems);
            }
            saveVisualOverridesToLocalStorage();
            invalidateLoadedPhotosCache();
            broadcastVisualOverrideUpdateToCotizador(ovKey, prevOverrideBeforeSave, !hasPrevOverride);
            renderInboxGallery();
            renderVisualTargetsList();
            renderVisualTargetStage();
        };

        visualState.busy = true;
        showVisualStageFeedback('⚡ Guardando ' + label + '...', true);

        try {
            const optimisticEntry = {
                sku: ovKey,
                status: 'VISIBLE',
                name: cleanStr(label).slice(0, 140),
                category: categoryTag,
                price: null,
                note: optimisticPreview || directUrl,
                localFileId: isLocal ? activePhotoId : '',
                updatedBy: OWNER_EMAIL,
                updatedAt: new Date().toLocaleString('es-MX')
            };

            if (optimisticPreview || directUrl) {
                visualState.overridesMap[ovKey] = optimisticEntry;
                saveVisualOverridesToLocalStorage();
                broadcastVisualOverrideUpdateToCotizador(ovKey, optimisticEntry, false);
            }

            // Remover de bandeja SUBIR PREN si venía de extracción + limpiar selección para evitar errores
            if (!fromLoaded && rawPhotoId) {
                state.rawInboxFromDrive = state.rawInboxFromDrive.filter((f) => f.id !== rawPhotoId);
                state.inboxFiles = state.inboxFiles.filter((f) => f.id !== rawPhotoId);
                state.fotosNuevasSheetItems = state.fotosNuevasSheetItems.filter((f) => f.id !== rawPhotoId);
            }
            visualState.selectedOverrideKey = '';
            state.selectedInboxFileId = '';
            state.selectedPhotoItem = null;
            renderInboxGallery();
            renderVisualTargetsList();
            renderVisualTargetStage();

            if (isLocal && pendingUploadPromises.has(rawPhotoId)) {
                try {
                    const pendingUp = await pendingUploadPromises.get(rawPhotoId);
                    if (pendingUp && pendingUp.ok && pendingUp.file && pendingUp.file.id) {
                        activePhotoId = cleanStr(pendingUp.file.id);
                        isLocal = isLocalTempPhotoId(activePhotoId);
                        directUrl = cleanStr(pendingUp.file.viewUrl) || ('https://drive.google.com/file/d/' + activePhotoId + '/view?usp=sharing');
                    }
                } catch (eWait) {}
            }

            const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (isOfflineNow) {
                let localVisId = isLocal ? activePhotoId : '';
                if (!localVisId && optimisticPreview && optimisticPreview.indexOf('data:image/') === 0) {
                    localVisId = 'local_vis_' + Date.now() + '_' + Math.floor(Math.random() * 9000 + 1000);
                    await putOfflinePhotoBlobIdb(localVisId, optimisticPreview, cleanStr(selPhoto.name));
                }
                enqueueFotosOfflineOutbox({
                    id: 'op_vis_' + Date.now() + '_' + ovKey,
                    type: 'visual_override_upload',
                    overrideKey: ovKey,
                    label: label,
                    categoryTag: categoryTag,
                    fileName: cleanStr(selPhoto.name),
                    localFileId: localVisId,
                    sourceInboxFileId: activePhotoId,
                    shortcutId: cleanStr(selPhoto.shortcutId),
                    fromLoaded: fromLoaded,
                    directUrl: isLocal ? '' : directUrl,
                    queuedAt: Date.now()
                });
                showVisualStageFeedback('⚡ En cola offline: ' + label + '.', true);
                return;
            }

            const auth = buildOwnerAuthPayload();
            let res = await callWebAppPost('fotos_upload_visual_override', Object.assign({
                overrideKey: ovKey,
                kind: kindParam,
                label: label,
                categoryTag: categoryTag,
                fileName: cleanStr(selPhoto.name),
                sourceInboxFileId: isLocal ? '' : activePhotoId,
                shortcutId: cleanStr(selPhoto.shortcutId),
                fromLoaded: fromLoaded,
                dataUrl: isLocal ? cleanStr(selPhoto.localDataUrl) : ''
            }, auth), 45000);

            if (res && !res.ok && /Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
                let finalUrl = directUrl;
                if (!finalUrl && selPhoto.localDataUrl) {
                    const upRes = await callWebAppPost('inv_upload_product_photo', Object.assign({
                        advisorName: 'Kevin Reyna',
                        sku: ovKey,
                        fileName: cleanStr(selPhoto.name),
                        productName: (isFabric ? 'TELA ' : (isWood ? 'MADERA ' : 'PORTADA ')) + label,
                        categoria: isFabric ? 'TELAS' : (isWood ? 'MADERAS' : 'SALAS'),
                        tipo: targetKindTag,
                        targetFolderId: VISUAL_UPLOAD_DRIVE_FOLDER_ID,
                        driveOnly: true,
                        skipSheetWrite: true,
                        skipCategoryCopy: true,
                        dataUrl: selPhoto.localDataUrl
                    }, auth), 40000);
                    const fidFb = cleanStr((upRes && upRes.fileId) || (upRes && upRes.driveUrl && extractDriveFileId(upRes.driveUrl)));
                    finalUrl = cleanStr(upRes && upRes.driveUrl) || (fidFb ? ('https://drive.google.com/file/d/' + fidFb + '/view?usp=sharing') : '');
                }
                if (finalUrl) {
                    const saveFb = await persistVisualPhotoOverrideFromFotos(target, finalUrl, 'SAVE');
                    res = saveFb.ok ? { ok: true, driveUrl: finalUrl } : { ok: false, error: saveFb.error };
                }
            }

            if (!res || !res.ok) {
                if (res && res.authRequired && !res.rateLimited) {
                    rollbackVisualAssign();
                    window.lockFotosPortal();
                    return;
                }
                if (res && (res.unavailable || res.rateLimited)) {
                    if (res.rateLimited) {
                        _inboxRateLimitBackoffUntilMs = Date.now() + RATE_LIMIT_BACKOFF_MS;
                        setFotosLiveStatus('syncing', 'Sincronizando...');
                    }
                    let localVisId = isLocal ? activePhotoId : '';
                    if (!localVisId && optimisticPreview && optimisticPreview.indexOf('data:image/') === 0) {
                        localVisId = 'local_vis_' + Date.now() + '_' + Math.floor(Math.random() * 9000 + 1000);
                        await putOfflinePhotoBlobIdb(localVisId, optimisticPreview, cleanStr(selPhoto.name));
                    }
                    enqueueFotosOfflineOutbox({
                        id: 'op_vis_' + Date.now() + '_' + ovKey,
                        type: 'visual_override_upload',
                        overrideKey: ovKey,
                        label: label,
                        categoryTag: categoryTag,
                        fileName: cleanStr(selPhoto.name),
                        localFileId: localVisId,
                        sourceInboxFileId: activePhotoId,
                        shortcutId: cleanStr(selPhoto.shortcutId),
                        fromLoaded: fromLoaded,
                        directUrl: isLocal ? '' : directUrl,
                        queuedAt: Date.now()
                    });
                    showVisualStageFeedback(
                        res.rateLimited
                            ? ('⏳ Sincronizando en segundo plano: ' + label + '.')
                            : ('⚡ Sin red · en cola: ' + label + '.'),
                        true
                    );
                    return;
                }
                rollbackVisualAssign();
                showVisualStageFeedback('❌ ' + ((res && res.error) || 'Error al guardar.'), false);
                return;
            }
            const finalDriveUrl = cleanStr(res.driveUrl || res.newUrl || directUrl);
            const finalOverride = res.override || Object.assign({}, optimisticEntry, { note: finalDriveUrl });
            visualState.overridesMap[ovKey] = finalOverride;
            if (res.fileId) {
                state.loadedFileNamesById[res.fileId] = cleanStr(res.fileName || selPhoto.name);
            }
            if (typeof res.rev === 'string' && res.rev) {
                state.inboxRev = cleanStr(res.rev);
            }
            if (Array.isArray(res.recentUploads)) {
                mergeSharedRecentUploadsFromServer(res.recentUploads);
            }
            recordRecentUploadedPhoto({
                fileId: cleanStr(res.fileId || extractDriveFileId(finalDriveUrl) || activePhotoId),
                viewUrl: finalDriveUrl,
                fileName: cleanStr(res.fileName || selPhoto.name),
                targetKey: ovKey,
                targetLabel: label,
                targetKind: targetKindTag,
                localDataUrl: cleanStr(selPhoto.localDataUrl || ''),
                destFolderName: destFolderTag,
                ts: Date.now()
            });
            saveVisualOverridesToLocalStorage();
            invalidateLoadedPhotosCache();
            broadcastVisualOverrideUpdateToCotizador(ovKey, finalOverride, false);
            notifyFotosInboxChanged('assign_visual');
            renderVisualTargetsList();
            renderInboxGallery();
            showVisualStageFeedback('✅ ' + label + ' guardada.', true);
        } catch (err) {
            rollbackVisualAssign();
            showVisualStageFeedback('❌ ' + ((err && err.message) || 'Error.'), false);
        } finally {
            visualState.busy = false;
            syncVisualStageSelectedGalleryPreview();
        }
    };

    window.saveVisualTargetPhotoUrl = async function () {
        if (visualState.busy) return;
        const target = getSelectedVisualTargetObj();
        const urlInp = document.getElementById('visualTargetUrlInput');
        const url = cleanStr(urlInp && urlInp.value);
        if (!target) {
            showVisualStageFeedback('Elige primero.', false);
            return;
        }
        if (!/^https?:\/\//i.test(url)) {
            showVisualStageFeedback('Link inválido.', false);
            return;
        }
        visualState.busy = true;
        showVisualStageFeedback('Guardando...', true);
        try {
            const saveRes = await persistVisualPhotoOverrideFromFotos(target, url, 'SAVE');
            visualState.selectedOverrideKey = '';
            renderVisualTargetsList();
            renderVisualTargetStage();
            showVisualStageFeedback(saveRes.ok ? '✅ Guardado.' : (saveRes.error || 'Guardado local.'), true);
        } finally {
            visualState.busy = false;
            syncVisualStageSelectedGalleryPreview();
        }
    };

    window.createCustomVisualSwatchTarget = async function () {
        const mode = visualState.workMode;
        if (!Object.prototype.hasOwnProperty.call(VISUAL_WORK_MODE_META_FOTOS, mode)) return;
        const modeMeta = getVisualModeMetaFotos(mode);
        const inp = document.getElementById('visualNewSwatchNameInput');
        const rawName = cleanStr(inp ? inp.value : '');
        if (!rawName || rawName.length < 2) {
            showVisualStageFeedback('Escribe un nombre válido (mínimo 2 caracteres).', false);
            if (inp) inp.focus();
            return;
        }
        const isCover = mode === 'COVER';
        const cleanUpper = rawName.toUpperCase();
        const groupKey = isCover ? ('custom_' + normalizePlainLowerVis(rawName)) : '';
        const prefix = modeMeta.prefix;
        const overrideKey = compactVisualOverrideKeyFotos(prefix, isCover ? groupKey : rawName);
        if (!overrideKey) {
            showVisualStageFeedback('Nombre inválido.', false);
            return;
        }
        if (!Array.isArray(visualState.covers)) visualState.covers = [];
        if (!Array.isArray(visualState.fabricWoods)) visualState.fabricWoods = [];
        if (!Array.isArray(visualState.fabrics)) visualState.fabrics = [];
        if (!Array.isArray(visualState.woods)) visualState.woods = [];
        if (!Array.isArray(visualState.materials)) visualState.materials = [];
        const list = getActiveVisualTargetsList();
        let existing = list.find((t) => t && String(t.overrideKey || '').toUpperCase() === overrideKey);
        if (!existing) {
            if (isCover) {
                existing = {
                    groupKey: groupKey,
                    overrideKey: overrideKey,
                    title: cleanUpper,
                    subCat: 'PERSONALIZADA',
                    mainCat: 'SALAS',
                    isModular: 1,
                    itemCount: 0,
                    fabricCount: 0,
                    samplePhoto: '',
                    autoSkus: [],
                    isCustom: true,
                    searchText: plainVisToken(rawName + ' ' + overrideKey),
                    searchBlob: plainVisToken(rawName + ' ' + overrideKey)
                };
            } else {
                existing = {
                    kind: modeMeta.kind,
                    overrideKey: overrideKey,
                    targetKey: cleanUpper,
                    fabricKey: mode === 'FABRIC' ? cleanUpper : '',
                    woodKey: mode === 'WOOD' ? cleanUpper : '',
                    label: cleanUpper,
                    category: modeMeta.categoryTag,
                    modelCount: 0,
                    moduleCount: 0,
                    sampleModels: [],
                    isCustom: true,
                    searchText: plainVisToken(rawName + ' ' + overrideKey),
                    searchBlob: plainVisToken(rawName + ' ' + overrideKey)
                };
            }
            list.unshift(existing);
        }
        if (isCover) {
            const curNote = getVisualOverridePhotoUrlInFotos(overrideKey) || '';
            const covOverride = {
                sku: overrideKey,
                status: 'VISIBLE',
                name: cleanUpper.slice(0, 140),
                category: 'VISUAL_COVER',
                price: null,
                note: curNote,
                updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
                updatedAt: new Date().toLocaleString('es-MX')
            };
            if (!visualState.overridesMap) visualState.overridesMap = {};
            visualState.overridesMap[overrideKey] = covOverride;
            saveVisualOverridesToLocalStorage();
            broadcastVisualOverrideUpdateToCotizador(overrideKey, covOverride, false);
        }
        if (inp) inp.value = '';
        visualState.filterMode = 'ALL';
        visualState.searchQuery = '';
        const searchInp = document.getElementById('visualTargetSearchInput');
        if (searchInp) searchInp.value = '';
        visualState.selectedOverrideKey = overrideKey;
        renderVisualTargetsList();
        renderVisualTargetStage();
        if (typeof window.selectVisualTarget === 'function') {
            window.selectVisualTarget(overrideKey);
        }
        const dispNm = isCover ? existing.title : existing.label;
        showVisualStageFeedback(
            isCover
                ? ('✨ Portada "' + dispNm + '" creada. Sube su foto o asigna sus piezas abajo.')
                : ('✨ ' + modeMeta.singular + ' "' + dispNm + '" agregada (' + modeMeta.destFolderTag + '). Ahora sube o arrastra su foto.'),
            true
        );
        if (isCover) {
            try {
                const auth = buildOwnerAuthPayload();
                const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                    sku: overrideKey,
                    op: 'SAVE',
                    name: cleanUpper.slice(0, 140),
                    category: 'VISUAL_COVER',
                    note: getVisualOverridePhotoUrlInFotos(overrideKey) || ''
                }), 18000);
                if (res && res.ok && res.override) {
                    visualState.overridesMap[overrideKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                    broadcastVisualOverrideUpdateToCotizador(overrideKey, res.override, false);
                }
            } catch (eCreateCov) {}
        }
    };

    window.saveSelectedVisualTargetName = async function () {
        if (visualState.busy) return;
        const mode = visualState.workMode;
        if (mode !== 'WOOD' && mode !== 'COVER' && mode !== 'FABRIC_WOOD' && mode !== 'MATERIAL') return;
        const modeMeta = getVisualModeMetaFotos(mode);
        const target = getSelectedVisualTargetObj();
        const inp = document.getElementById('visualRenameInput');
        if (!target || !target.overrideKey || !inp) return;
        const rawName = cleanStr(inp.value).slice(0, 140);
        if (rawName.length < 2) {
            showVisualStageFeedback('Escribe un nombre válido (mínimo 2 caracteres).', false);
            inp.focus();
            return;
        }
        const ovKey = String(target.overrideKey).trim().toUpperCase();
        const isWood = mode === 'WOOD';
        const provInp = document.getElementById('visualWoodProvidersInput');
        const rawProvs = isWood ? cleanStr(provInp ? provInp.value : '') : '';
        const provList = rawProvs
            ? Array.from(new Set(rawProvs.split(/[,;/|]+/).map((p) => cleanStr(p).toUpperCase()).filter(Boolean)))
            : [];
        const cleanDispName = (mode !== 'COVER') ? rawName.replace(/\|\|/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase() : rawName;
        const storedName = (isWood && provList.length)
            ? (cleanDispName + ' || ' + provList.join(', ')).slice(0, 140)
            : cleanDispName;
        const categoryTag = modeMeta.categoryTag;
        const curUrl = getVisualOverridePhotoUrlInFotos(ovKey) || '';

        if (isWood) {
            target.label = cleanDispName;
            target.woodKey = cleanDispName;
        } else if (mode === 'COVER') {
            target.title = cleanDispName;
        } else {
            target.label = cleanDispName;
            target.targetKey = cleanDispName;
        }
        target.searchText = plainVisToken(cleanDispName + ' ' + provList.join(' ') + ' ' + ovKey);
        target.searchBlob = plainVisToken(cleanDispName + ' ' + provList.join(' ') + ' ' + ovKey);

        const nextOverride = {
            sku: ovKey,
            status: 'VISIBLE',
            name: storedName,
            category: categoryTag,
            price: null,
            note: curUrl,
            updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
            updatedAt: new Date().toLocaleString('es-MX')
        };
        if (!visualState.overridesMap) visualState.overridesMap = {};
        visualState.overridesMap[ovKey] = nextOverride;
        saveVisualOverridesToLocalStorage();
        broadcastVisualOverrideUpdateToCotizador(ovKey, nextOverride, false);
        renderVisualTargetsList();
        renderVisualTargetStage();

        visualState.busy = true;
        showVisualStageFeedback('⏳ Guardando...', true);
        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                sku: ovKey,
                op: 'SAVE',
                name: storedName,
                category: categoryTag,
                note: curUrl
            }), 18000);
            if (res && res.ok) {
                if (res.override) {
                    visualState.overridesMap[ovKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                    broadcastVisualOverrideUpdateToCotizador(ovKey, res.override, false);
                }
                showVisualStageFeedback('✅ Nombre actualizado.', true);
            } else {
                showVisualStageFeedback('⚠️ Guardado local (' + ((res && res.error) || 'sin conexión') + ').', true);
            }
        } catch (err) {
            showVisualStageFeedback('⚠️ Guardado local.', true);
        } finally {
            visualState.busy = false;
            renderVisualTargetsList();
            renderVisualTargetStage();
        }
    };

    window.deleteVisualTargetByKey = function (overrideKey) {
        const k = cleanStr(overrideKey).toUpperCase();
        if (!k) return;
        visualState.selectedOverrideKey = k;
        return window.deleteSelectedVisualPhotoOverride();
    };

    window.deleteSelectedVisualPhotoOverride = async function () {
        if (visualState.busy) return;
        const target = getSelectedVisualTargetObj();
        if (!target || !target.overrideKey) return;
        const ovKey = String(target.overrideKey).trim().toUpperCase();
        const isWood = visualState.workMode === 'WOOD' || ovKey.indexOf('VWOD:') === 0;
        const isFabric = visualState.workMode === 'FABRIC' || ovKey.indexOf('VFAB:') === 0;
        const isFabricWood = visualState.workMode === 'FABRIC_WOOD' || ovKey.indexOf('VTMD:') === 0;
        const isMaterial = visualState.workMode === 'MATERIAL' || ovKey.indexOf('VMAT:') === 0;
        const isCover = !isWood && !isFabric && !isFabricWood && !isMaterial;
        const categoryTag = isFabric
            ? 'FABRIC_SWATCH'
            : (isWood
                ? 'WOOD_SWATCH'
                : (isFabricWood
                    ? 'FABRIC_WOOD_SWATCH'
                    : (isMaterial ? 'MATERIAL_SWATCH' : 'VISUAL_COVER')));
        const dispLabel = getVisualTargetDisplayNameInFotos(target, !isCover);
        const piecesKey = isCover ? coverPiecesKeyFromCoverKeyFotos(ovKey) : '';

        visualState.busy = true;
        showVisualStageFeedback('Eliminando...', true);
        try {
            const elimOverride = {
                sku: ovKey,
                status: 'ELIMINADO',
                name: cleanStr(dispLabel).slice(0, 140),
                category: categoryTag,
                price: null,
                note: '',
                updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
                updatedAt: new Date().toLocaleString('es-MX')
            };
            if (!visualState.overridesMap) visualState.overridesMap = {};
            visualState.overridesMap[ovKey] = elimOverride;
            const hadPiecesRec = !!(piecesKey && visualState.overridesMap[piecesKey]);
            if (piecesKey && hadPiecesRec) {
                visualState.overridesMap[piecesKey] = {
                    sku: piecesKey,
                    status: 'ELIMINADO',
                    name: elimOverride.name,
                    category: 'VISUAL_COVER_PIECES',
                    price: null,
                    note: '',
                    updatedBy: elimOverride.updatedBy,
                    updatedAt: elimOverride.updatedAt
                };
            }
            saveVisualOverridesToLocalStorage();
            broadcastVisualOverrideUpdateToCotizador(ovKey, elimOverride, true);
            if (piecesKey && hadPiecesRec) {
                broadcastVisualOverrideUpdateToCotizador(piecesKey, visualState.overridesMap[piecesKey], true);
            }

            const list = isWood
                ? visualState.woods
                : (isFabric
                    ? visualState.fabrics
                    : (isFabricWood
                        ? visualState.fabricWoods
                        : (isMaterial ? visualState.materials : visualState.covers)));
            if (Array.isArray(list)) {
                const idx = list.findIndex((t) => t && String(t.overrideKey || '').toUpperCase() === ovKey);
                if (idx !== -1) list.splice(idx, 1);
            }
            visualState.selectedOverrideKey = '';
            invalidateLoadedPhotosCache();
            renderVisualTargetsList();
            renderVisualTargetStage();
            if (state.galleryMode === 'LOADED' || state.galleryMode === 'UNLOADED') {
                renderInboxGallery();
            }

            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                sku: ovKey,
                op: 'DELETE',
                status: 'ELIMINADO',
                name: elimOverride.name,
                category: categoryTag,
                note: ''
            }), 18000);
            if (piecesKey && hadPiecesRec) {
                callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                    sku: piecesKey,
                    op: 'DELETE',
                    status: 'ELIMINADO',
                    name: elimOverride.name,
                    category: 'VISUAL_COVER_PIECES',
                    note: ''
                }), 15000).catch(function () {});
            }
            showVisualStageFeedback((res && res.ok) ? '✅ Eliminado.' : '⚠️ Eliminado local.', true);
        } catch (err) {
            showVisualStageFeedback('⚠️ Eliminado local.', true);
        } finally {
            visualState.busy = false;
            syncVisualStageSelectedGalleryPreview();
        }
    };

    function getSelectableWoodEntriesInFotos() {
        const byKey = new Map();
        const add = (k, rawName, url) => {
            const uk = cleanStr(k).toUpperCase();
            if (!uk || uk.indexOf('VWOD:') !== 0 || !url) return;
            const parsed = splitWoodNameAndProvidersFotos(rawName || uk.slice(5));
            byKey.set(uk, {
                overrideKey: uk,
                label: parsed.displayName || cleanStr(rawName || uk.slice(5)).toUpperCase(),
                providersText: parsed.providersText || '',
                url: url
            });
        };
        const map = (visualState && visualState.overridesMap) || {};
        Object.keys(DEFAULT_WOOD_SWATCHES_FOTOS || {}).forEach((dk) => {
            const ov = Object.prototype.hasOwnProperty.call(map, dk) ? map[dk] : null;
            if (ov && (ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO')) return;
            const src = (ov && cleanStr(ov.note)) ? ov : DEFAULT_WOOD_SWATCHES_FOTOS[dk];
            if (src && src.note) add(dk, (ov && cleanStr(ov.name)) ? ov.name : src.name, src.note);
        });
        Object.keys(map).forEach((rk) => {
            const k = cleanStr(rk).toUpperCase();
            if (k.indexOf('VWOD:') !== 0 || byKey.has(k)) return;
            const e = map[rk];
            if (!e || e.status === 'ELIMINADO' || e.status === 'ARCHIVADO') return;
            const u = cleanStr(e.note);
            if (u && (/^https?:\/\//i.test(u) || /^data:image\//i.test(u))) {
                add(k, e.name || k.slice(5), u);
            }
        });
        return Array.from(byKey.values()).sort((a, b) => a.label.localeCompare(b.label) || a.providersText.localeCompare(b.providersText));
    }

    // ========================================================================
    // ASIGNACIÓN DIRECTA DE TELA Y MADERA AL PRODUCTO (RESPETANDO ANÁLISIS AUTOMÁTICO)
    // ========================================================================
    function parseProductInfoOverrideNoteFotos(noteRaw) {
        const s = cleanStr(noteRaw);
        if (!s || s.indexOf('INFO_JSON:') !== 0) return null;
        try {
            const parsed = JSON.parse(s.slice('INFO_JSON:'.length));
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
        } catch (e) {
            return null;
        }
    }

    function applyProductInfoOverrideToProd(prod) {
        if (!prod || !prod.sku) return prod;
        const skuKey = cleanStr(prod.sku).toUpperCase();
        const ovr = (visualState && visualState.overridesMap && visualState.overridesMap[skuKey]) || null;
        if (!ovr) {
            prod._fabricSwatchKey = '';
            prod._woodSwatchKey = '';
            return prod;
        }
        if (ovr.category && cleanStr(ovr.category)) {
            prod.categoria = cleanStr(ovr.category);
        }
        const info = parseProductInfoOverrideNoteFotos(ovr.note);
        if (info) {
            if (info.tl !== undefined && cleanStr(info.tl)) { prod.tela = cleanStr(info.tl); prod.tl = prod.tela; }
            if (info.ct !== undefined && cleanStr(info.ct)) { prod.colorTela = cleanStr(info.ct); prod.ct = prod.colorTela; }
            if (info.md !== undefined && cleanStr(info.md)) { prod.madera = cleanStr(info.md); prod.md = prod.madera; }
            if (info.cm !== undefined && cleanStr(info.cm)) { prod.colorMadera = cleanStr(info.cm); prod.cm = prod.colorMadera; }
            if (info.mt !== undefined && cleanStr(info.mt)) { prod.material = cleanStr(info.mt); prod.mt = prod.material; }
            if (info.m !== undefined && cleanStr(info.m)) { prod.medidas = cleanStr(info.m); }
            if (info.mo !== undefined && cleanStr(info.mo)) { prod.modelo = cleanStr(info.mo); }
            if (info.vr !== undefined && cleanStr(info.vr)) { prod.variante = cleanStr(info.vr); }
            if (info.tp !== undefined && cleanStr(info.tp)) { prod.tipo = cleanStr(info.tp); }
            prod._fabricSwatchKey = (info.fk && cleanStr(info.fk)) ? cleanStr(info.fk).toUpperCase() : '';
            prod._woodSwatchKey = (info.wk && cleanStr(info.wk)) ? cleanStr(info.wk).toUpperCase() : '';
            const finParts = [prod.tela, prod.colorTela, prod.madera, prod.colorMadera, prod.material].filter(Boolean);
            if (finParts.length) prod.acabado = finParts.join(' · ');
        } else {
            prod._fabricSwatchKey = '';
            prod._woodSwatchKey = '';
        }
        return prod;
    }

    async function assignSwatchFieldToSelectedProduct(fieldKey, swatchKeyRaw, labelEs) {
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!prod || !prod.sku) return;
        const skuKey = cleanStr(prod.sku).toUpperCase();
        const nextKey = cleanStr(swatchKeyRaw).toUpperCase();

        const prevOvr = (visualState && visualState.overridesMap && visualState.overridesMap[skuKey]) || {};
        const prevInfo = parseProductInfoOverrideNoteFotos(prevOvr.note) || {};
        const nextInfo = Object.assign({}, prevInfo);
        if (nextKey) {
            nextInfo[fieldKey] = nextKey;
        } else {
            delete nextInfo[fieldKey];
        }
        const notePayload = Object.keys(nextInfo).length ? ('INFO_JSON:' + JSON.stringify(nextInfo)) : '';

        const nextOverride = {
            sku: skuKey,
            status: prevOvr.status || 'VISIBLE',
            name: prevOvr.name || '',
            category: prevOvr.category || '',
            price: prevOvr.price !== undefined ? prevOvr.price : null,
            note: notePayload,
            updatedBy: (state.ownerSession && state.ownerSession.correo) || OWNER_EMAIL,
            updatedAt: new Date().toISOString()
        };

        if (!visualState.overridesMap) visualState.overridesMap = {};
        visualState.overridesMap[skuKey] = nextOverride;
        saveVisualOverridesToLocalStorage();
        applyProductInfoOverrideToProd(prod);
        renderSelectedProductStage();

        try {
            const msg = { type: 'CREATA_PRODUCT_INFO_SAVED', sku: skuKey, override: nextOverride };
            if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*');
            if (window.opener && !window.opener.closed) window.opener.postMessage(msg, '*');
        } catch (eMsg) {}

        const pendingMsg = nextKey === '__NONE__'
            ? ('⏳ Quitando ' + labelEs + '...')
            : (nextKey ? ('⏳ Asignando ' + labelEs + '...') : ('⏳ Regresando a ' + labelEs + ' automática...'));
        showAssignFeedback(pendingMsg, true);
        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('inv_product_override_save', Object.assign({}, auth, {
                sku: skuKey,
                op: 'SAVE',
                category: prevOvr.category || '',
                note: notePayload
            }), 18000);
            if (res && res.ok) {
                if (res.override) {
                    visualState.overridesMap[skuKey] = res.override;
                    saveVisualOverridesToLocalStorage();
                }
                const okMsg = nextKey === '__NONE__'
                    ? ('✅ Sin ' + labelEs + ' en Cotización.')
                    : (nextKey ? ('✅ ' + labelEs.charAt(0).toUpperCase() + labelEs.slice(1) + ' asignada.') : ('✅ ' + labelEs.charAt(0).toUpperCase() + labelEs.slice(1) + ' en modo automático.'));
                showAssignFeedback(okMsg, true);
            } else {
                showAssignFeedback('⚠️ Guardado local (' + ((res && res.error) || 'sin conexión') + ').', true);
            }
        } catch (e) {
            showAssignFeedback('⚠️ Guardado local.', true);
        }
    }

    window.assignFabricSwatchToSelectedProduct = function (swatchKeyRaw) {
        return assignSwatchFieldToSelectedProduct('fk', swatchKeyRaw, 'tela');
    };

    window.assignWoodSwatchToSelectedProduct = function (swatchKeyRaw) {
        return assignSwatchFieldToSelectedProduct('wk', swatchKeyRaw, 'madera');
    };

    window.handleFotosHeaderBack = function () {
        if (_fotosBackNav && typeof _fotosBackNav.stepBackOnce === 'function') {
            const stepped = _fotosBackNav.stepBackOnce({ source: 'header_back', silent: false });
            if (stepped && stepped.handled) return;
        }
        try {
            const isInEmbed = (window.parent && window.parent !== window) || (window.location.search || '').indexOf('embed=1') !== -1;
            if (isInEmbed && window.parent && window.parent !== window && typeof window.parent.creataShellSwitch === 'function') {
                if (window.parent.creataShellSwitch('cotizacion')) return;
            }
            window.location.href = isInEmbed ? './inventario.html?embed=1' : './inventario.html';
        } catch (e) {
            window.location.href = './inventario.html';
        }
    };

    window.goToCotizadorFromFotosLogo = function () {
        try {
            const isInEmbed = (window.parent && window.parent !== window) || (window.location.search || '').indexOf('embed=1') !== -1;
            if (isInEmbed && window.parent && window.parent !== window && typeof window.parent.creataShellSwitch === 'function') {
                if (window.parent.creataShellSwitch('cotizacion')) return;
            }
            window.location.href = isInEmbed ? './inventario.html?embed=1' : './inventario.html';
        } catch (e) {
            window.location.href = './inventario.html';
        }
    };

    // ========================================================================
    // VIDEO DEL PRODUCTO (VVID:<SKU> EN _INV_PRODUCT_OVERRIDES)
    // ========================================================================
    const FOTOS_VIDEO_MAX_UPLOAD_BYTES = 35 * 1024 * 1024;
    let _fotosVideoBusy = false;

    function getProductVideoOverrideKeyInFotos(skuRaw) {
        const clean = cleanStr(skuRaw).toUpperCase().replace(/^VVID:/i, '');
        return clean ? ('VVID:' + clean) : '';
    }

    function getProductVideoUrlInFotos(skuRaw) {
        const ovKey = getProductVideoOverrideKeyInFotos(skuRaw);
        if (!ovKey) return '';
        const map = visualState && visualState.overridesMap;
        if (!map || !Object.prototype.hasOwnProperty.call(map, ovKey)) return '';
        const ovr = map[ovKey];
        if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') return '';
        const rawUrl = cleanStr(ovr.note);
        if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return '';
        return rawUrl;
    }

    function buildPlayableVideoSpecInFotos(rawUrl) {
        const u = cleanStr(rawUrl);
        if (!u) return null;
        if (window.CreataImg && typeof window.CreataImg.buildPlayableVideoSpec === 'function') {
            return window.CreataImg.buildPlayableVideoSpec(u, cleanStr, function (s) {
                return extractDriveFileId(s) || (/^[A-Za-z0-9_-]{20,}$/.test(s) ? s : '');
            });
        }
        const fid = extractDriveFileId(u) || (/^[A-Za-z0-9_-]{20,}$/.test(u) ? u : '');
        if (fid) {
            return {
                mode: 'video',
                fileId: fid,
                src: 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(fid) + '&export=download&confirm=t',
                altSrc: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fid) + '&confirm=t'
            };
        }
        if (/^https?:\/\//i.test(u)) {
            return { mode: 'video', fileId: '', src: u, altSrc: '' };
        }
        return null;
    }

    function setSkuVideoFeedbackInFotos(text, tone) {
        const fb = document.getElementById('skuVideoFeedback');
        if (!fb) return;
        const msg = cleanStr(text);
        if (!msg) {
            fb.textContent = '';
            fb.className = 'sku-video-feedback hidden';
            return;
        }
        fb.textContent = msg;
        fb.className = 'sku-video-feedback' + (tone ? (' is-' + tone) : '');
    }

    const FOTOS_VIDEO_EMPTY_FINISH_RE = /^(?:N\/?A|NO\s*APLICA|NINGUN[OA]?|SIN\s*(?:TELA|MADERA|ACABADO|COLOR)|ESTANDAR|STANDARD|VARIOS|GENERAL|-+)$/i;
    const FOTOS_VIDEO_GENERIC_MODEL_RE = /^(?:ESTANDAR|STANDARD|PRODUCTO|ACCESORIO|ACCESORIOS|SIN|VARIOS|OTRO|OTROS|GENERICO|GENERAL|MUEBLE|MUEBLES)$/i;

    function normalizeFinishPartTokensInFotos(rawPart) {
        const clean = normPlainCat(String(rawPart || '').replace(/[()·|\/,;:+]+/g, ' '));
        if (!clean || FOTOS_VIDEO_EMPTY_FINISH_RE.test(clean)) return '';
        const rawToks = clean.split(/\s+/).filter((t) => t && t !== '-');
        const dedup = [];
        for (let i = 0; i < rawToks.length; i++) {
            const tok = rawToks[i];
            if (dedup.indexOf(tok) === -1) dedup.push(tok);
        }
        const joined = dedup.join(' ').trim();
        if (!joined || FOTOS_VIDEO_EMPTY_FINISH_RE.test(joined)) return '';
        return joined;
    }

    function getCanonicalFinishMetaInFotos(prod) {
        if (!prod || typeof prod !== 'object') return { key: '', label: '' };
        const tl = normalizeFinishPartTokensInFotos(prod.tl || '');
        const ct = normalizeFinishPartTokensInFotos(prod.ct || '');
        const md = normalizeFinishPartTokensInFotos(prod.md || '');
        const cm = normalizeFinishPartTokensInFotos(prod.cm || '');
        const parts = [];
        const fabCombined = normalizeFinishPartTokensInFotos([tl, ct].filter(Boolean).join(' '));
        const woodCombined = normalizeFinishPartTokensInFotos([md, cm].filter(Boolean).join(' '));
        if (fabCombined) parts.push(fabCombined);
        if (woodCombined && woodCombined !== fabCombined) parts.push(woodCombined);

        if (!parts.length && prod.acabado) {
            const segs = String(prod.acabado || '').split(/\s*[·|\/]\s*/);
            for (let i = 0; i < segs.length; i++) {
                const segNorm = normalizeFinishPartTokensInFotos(segs[i]);
                if (segNorm && parts.indexOf(segNorm) === -1) parts.push(segNorm);
            }
        }
        if (!parts.length) return { key: '', label: '' };
        const key = parts.join(' | ');
        const label = parts.join(' · ');
        return { key: key, label: label };
    }

    function getCoverAssignedSkusForSkuInFotos(skuUpper) {
        const out = new Set();
        const cleanTarget = cleanStr(skuUpper).toUpperCase();
        if (!cleanTarget) return out;
        const map = visualState && visualState.overridesMap;
        if (!map || typeof map !== 'object') return out;
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            const kUp = String(keys[i] || '').trim().toUpperCase();
            if (kUp.indexOf('VCOVP:') !== 0) continue;
            const ov = map[keys[i]];
            if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
            const rawNote = cleanStr(ov.note);
            if (!rawNote) continue;
            let addList = [];
            try {
                if (rawNote.charAt(0) === '{') {
                    const parsed = JSON.parse(rawNote);
                    if (parsed && typeof parsed === 'object') {
                        addList = Array.isArray(parsed.a) ? parsed.a : (Array.isArray(parsed.add) ? parsed.add : []);
                    }
                } else {
                    addList = rawNote.split(/[\s,;|]+/);
                }
            } catch (eCovP) {}
            const normList = addList.map((x) => cleanStr(x).toUpperCase()).filter(Boolean);
            if (normList.indexOf(cleanTarget) !== -1) {
                for (let j = 0; j < normList.length; j++) out.add(normList[j]);
            }
        }
        return out;
    }

    function getSameModelSameFinishSiblingsInFotos(prod, productsListOpt) {
        const emptyRes = {
            items: prod && prod.sku ? [prod] : [],
            modelLabel: prod ? cleanStr(prod.modelo || prod.displayName || prod.sku) : '',
            finishKey: '',
            finishLabel: ''
        };
        if (!prod || !prod.sku) return emptyRes;

        const targetFinish = getCanonicalFinishMetaInFotos(prod);
        if (!targetFinish.key) {
            // Fail-safe: sin acabado confirmado NO se propaga a otros SKUs
            return emptyRes;
        }

        const targetSkuUp = cleanStr(prod.sku).toUpperCase();
        const baseModel = normPlainCat(prod.modelo || '');
        const hasValidModel = Boolean(baseModel && baseModel.length >= 2 && !FOTOS_VIDEO_GENERIC_MODEL_RE.test(baseModel));
        const coverPeerSkus = getCoverAssignedSkusForSkuInFotos(targetSkuUp);
        if (!hasValidModel && coverPeerSkus.size <= 1) {
            return {
                items: [prod],
                modelLabel: cleanStr(prod.modelo || prod.displayName || prod.sku),
                finishKey: targetFinish.key,
                finishLabel: targetFinish.label
            };
        }

        const baseCat = normPlainCat(prod.categoria || '');
        const baseDest = cleanStr(prod.destFolderId || '');
        const pool = Array.isArray(productsListOpt)
            ? productsListOpt
            : (Array.isArray(state.products) ? state.products : []);

        const matched = [prod];
        const seenSkus = new Set([targetSkuUp]);
        for (let i = 0; i < pool.length; i++) {
            const other = pool[i];
            if (!other || !other.sku) continue;
            const otherSkuUp = cleanStr(other.sku).toUpperCase();
            if (!otherSkuUp || seenSkus.has(otherSkuUp)) continue;

            const inSameCover = coverPeerSkus.has(otherSkuUp);
            let sameModelFamily = false;
            if (hasValidModel) {
                const otherModel = normPlainCat(other.modelo || '');
                if (otherModel && otherModel === baseModel) {
                    const otherCat = normPlainCat(other.categoria || '');
                    const otherDest = cleanStr(other.destFolderId || '');
                    const sameCat = (!baseCat || !otherCat || otherCat === baseCat);
                    const sameDest = Boolean(baseDest && otherDest && otherDest === baseDest);
                    if (sameCat || sameDest) sameModelFamily = true;
                }
            }
            if (!inSameCover && !sameModelFamily) continue;

            const otherFinish = getCanonicalFinishMetaInFotos(other);
            if (!otherFinish.key || otherFinish.key !== targetFinish.key) continue;

            seenSkus.add(otherSkuUp);
            matched.push(other);
            if (matched.length >= 60) break;
        }

        return {
            items: matched,
            modelLabel: cleanStr(prod.modelo || prod.displayName || prod.sku).toUpperCase(),
            finishKey: targetFinish.key,
            finishLabel: targetFinish.label
        };
    }

    function getActiveVideoTargetSelectionInFotos(prod, forDeleteOnlySameUrl) {
        const groupInfo = getSameModelSameFinishSiblingsInFotos(prod);
        const scopeWrap = document.getElementById('skuVideoModelScopeWrap');
        const scopeChk = document.getElementById('skuVideoModelScopeChk');
        const applyGroup = Boolean(
            groupInfo.items.length > 1 &&
            scopeWrap && !scopeWrap.classList.contains('hidden') &&
            scopeChk && scopeChk.checked
        );
        let chosen = applyGroup ? groupInfo.items.slice() : (prod && prod.sku ? [prod] : []);
        if (forDeleteOnlySameUrl && chosen.length > 1 && prod && prod.sku) {
            const baseUrl = getProductVideoUrlInFotos(prod.sku);
            if (baseUrl) {
                chosen = chosen.filter((item) => {
                    if (!item || !item.sku) return false;
                    if (cleanStr(item.sku).toUpperCase() === cleanStr(prod.sku).toUpperCase()) return true;
                    return getProductVideoUrlInFotos(item.sku) === baseUrl;
                });
            }
        }
        return {
            items: chosen,
            applyGroup: chosen.length > 1,
            modelLabel: groupInfo.modelLabel,
            finishLabel: groupInfo.finishLabel
        };
    }

    let _lastVideoScopeRenderedSku = '';

    function renderSelectedSkuVideoControls(prod) {
        const bar = document.getElementById('skuVideoBar');
        const badge = document.getElementById('skuVideoStatusBadge');
        const linkInp = document.getElementById('skuVideoLinkInput');
        const btnDel = document.getElementById('btnRemoveSkuVideo');
        const btnSave = document.getElementById('btnSaveSkuVideoLink');
        const fileInp = document.getElementById('skuVideoFileInput');
        const scopeWrap = document.getElementById('skuVideoModelScopeWrap');
        const scopeChk = document.getElementById('skuVideoModelScopeChk');
        const scopeLbl = document.getElementById('skuVideoModelScopeLabel');
        if (!bar) return;
        if (!prod || !prod.sku) {
            _lastVideoScopeRenderedSku = '';
            bar.classList.add('hidden');
            if (linkInp) linkInp.value = '';
            if (btnDel) btnDel.classList.add('hidden');
            if (scopeWrap) scopeWrap.classList.add('hidden');
            setSkuVideoFeedbackInFotos('', '');
            return;
        }
        bar.classList.remove('hidden');
        const vidUrl = getProductVideoUrlInFotos(prod.sku);
        if (badge) {
            badge.textContent = vidUrl ? 'Con video' : 'Sin video';
            badge.classList.toggle('has-video', !!vidUrl);
        }
        if (linkInp && document.activeElement !== linkInp) {
            linkInp.value = vidUrl || '';
        }
        if (btnDel) btnDel.classList.toggle('hidden', !vidUrl);
        if (btnSave) btnSave.disabled = _fotosVideoBusy;
        if (fileInp) fileInp.disabled = _fotosVideoBusy;

        if (scopeWrap && scopeChk && scopeLbl) {
            const skuNorm = cleanStr(prod.sku).toUpperCase();
            const grp = getSameModelSameFinishSiblingsInFotos(prod);
            if (grp.items.length > 1) {
                if (_lastVideoScopeRenderedSku !== skuNorm) {
                    scopeChk.checked = true;
                    _lastVideoScopeRenderedSku = skuNorm;
                }
                scopeChk.disabled = _fotosVideoBusy;
                scopeLbl.textContent = 'Aplicar a los ' + grp.items.length + ' módulos (' + grp.modelLabel + ' · ' + grp.finishLabel + ')';
                scopeWrap.classList.remove('hidden');
            } else {
                _lastVideoScopeRenderedSku = skuNorm;
                scopeWrap.classList.add('hidden');
            }
        }
    }

    function applySavedProductVideosLocallyInFotos(itemsList, overridesByKey, fallbackUrl, deleted) {
        if (!visualState.overridesMap || typeof visualState.overridesMap !== 'object') {
            visualState.overridesMap = {};
        }
        const list = Array.isArray(itemsList) ? itemsList : [];
        const ovMap = (overridesByKey && typeof overridesByKey === 'object') ? overridesByKey : {};
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const skuRaw = typeof item === 'string' ? item : (item && item.sku);
            const ovKey = getProductVideoOverrideKeyInFotos(skuRaw);
            if (!ovKey) continue;
            if (deleted) {
                delete visualState.overridesMap[ovKey];
                broadcastVisualOverrideUpdateToCotizador(ovKey, null, true);
            } else {
                const nm = (item && typeof item === 'object') ? (item.colBName || item.displayName || item.sku) : skuRaw;
                const ovObj = ovMap[ovKey] || {
                    sku: ovKey,
                    status: 'VISIBLE',
                    name: nm,
                    category: 'PRODUCT_VIDEO',
                    note: fallbackUrl || ''
                };
                visualState.overridesMap[ovKey] = ovObj;
                broadcastVisualOverrideUpdateToCotizador(ovKey, ovObj, false);
            }
        }
        saveVisualOverridesToLocalStorage();
        if (typeof renderSelectedProductStage === 'function') {
            renderSelectedProductStage();
        }
    }

    function readFileAsDataUrlInFotos(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('No se pudo leer el archivo de video.'));
            reader.readAsDataURL(file);
        });
    }

    const FOTOS_VIDEO_EXT_MIME_MAP = {
        mp4: 'video/mp4',
        m4v: 'video/x-m4v',
        mov: 'video/quicktime',
        qt: 'video/quicktime',
        webm: 'video/webm',
        mkv: 'video/x-matroska',
        avi: 'video/x-msvideo',
        '3gp': 'video/3gpp',
        '3g2': 'video/3gpp2',
        wmv: 'video/x-ms-wmv',
        asf: 'video/x-ms-asf',
        flv: 'video/x-flv',
        f4v: 'video/x-f4v',
        mpeg: 'video/mpeg',
        mpg: 'video/mpeg',
        mpe: 'video/mpeg',
        mp2: 'video/mpeg',
        m2v: 'video/mpeg',
        ogv: 'video/ogg',
        ogg: 'video/ogg',
        ts: 'video/mp2t',
        mts: 'video/mp2t',
        m2ts: 'video/mp2t',
        vob: 'video/x-ms-vob',
        divx: 'video/divx',
        xvid: 'video/x-xvid',
        hevc: 'video/hevc',
        h264: 'video/h264',
        h265: 'video/h265',
        rm: 'video/vnd.rn-realvideo',
        rmvb: 'video/vnd.rn-realvideo',
        mxf: 'application/mxf',
        gifv: 'video/mp4'
    };

    function getFileExtLowerInFotos(nameStr) {
        const m = String(nameStr || '').trim().toLowerCase().match(/\.([a-z0-9]{2,5})$/);
        return m ? m[1] : '';
    }

    function isAnyVideoFileInFotos(file) {
        if (!file) return false;
        const rawType = String(file.type || '').trim().toLowerCase();
        if (/^video\/[a-z0-9.+_-]+$/i.test(rawType)) return true;
        const ext = getFileExtLowerInFotos(file.name);
        return Boolean(ext && Object.prototype.hasOwnProperty.call(FOTOS_VIDEO_EXT_MIME_MAP, ext));
    }

    function guessVideoMimeFromFileInFotos(file) {
        const rawType = String((file && file.type) || '').trim().toLowerCase();
        if (/^video\/[a-z0-9.+_-]+$/i.test(rawType)) return rawType;
        const ext = getFileExtLowerInFotos(file && file.name);
        if (ext && FOTOS_VIDEO_EXT_MIME_MAP[ext]) {
            const mapped = FOTOS_VIDEO_EXT_MIME_MAP[ext];
            return /^video\//i.test(mapped) ? mapped : 'video/mp4';
        }
        return 'video/mp4';
    }

    function normalizeVideoDataUrlInFotos(rawDataUrl, file) {
        const s = String(rawDataUrl || '').trim();
        const m = s.match(/^data:([^;,]*);base64,(.+)$/i);
        if (!m) return s;
        const curMime = String(m[1] || '').trim().toLowerCase();
        const targetMime = /^video\/[a-z0-9.+_-]+$/i.test(curMime)
            ? curMime
            : guessVideoMimeFromFileInFotos(file);
        return 'data:' + targetMime + ';base64,' + m[2];
    }

    window.uploadSelectedSkuVideoFile = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (inputEl) { try { inputEl.value = ''; } catch (e) {} }
        if (!file) return;
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!prod || !prod.sku) {
            setSkuVideoFeedbackInFotos('Primero selecciona un SKU.', 'err');
            return;
        }
        if (_fotosVideoBusy) return;
        if (!isAnyVideoFileInFotos(file)) {
            setSkuVideoFeedbackInFotos('El archivo seleccionado no parece ser un video válido.', 'err');
            return;
        }
        if (file.size > FOTOS_VIDEO_MAX_UPLOAD_BYTES) {
            setSkuVideoFeedbackInFotos('El video pesa más de 35 MB. Súbelo a Google Drive y pega su link aquí.', 'err');
            return;
        }
        const targetSel = getActiveVideoTargetSelectionInFotos(prod, false);
        const targetPayloadItems = targetSel.items.map((m) => ({
            sku: m.sku,
            productName: m.colBName || m.displayName || m.sku
        }));
        _fotosVideoBusy = true;
        renderSelectedSkuVideoControls(prod);
        setSkuVideoFeedbackInFotos(
            targetSel.applyGroup
                ? ('Subiendo video para ' + targetSel.items.length + ' módulos…')
                : 'Subiendo video…',
            'info'
        );
        try {
            const rawDataUrl = await readFileAsDataUrlInFotos(file);
            const dataUrl = normalizeVideoDataUrlInFotos(rawDataUrl, file);
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('fotos_save_product_video', Object.assign({}, auth, {
                sku: prod.sku,
                productName: prod.colBName || prod.displayName || prod.sku,
                targetItems: targetPayloadItems.length > 1 ? targetPayloadItems : undefined,
                fileName: file.name || (prod.sku + '_video.mp4'),
                mimeType: guessVideoMimeFromFileInFotos(file),
                dataUrl: dataUrl
            }), 180000);
            if (res && res.ok) {
                const ovMap = (res.overrides && typeof res.overrides === 'object') ? res.overrides : {};
                if (res.override && res.override.sku) ovMap[res.override.sku] = res.override;
                applySavedProductVideosLocallyInFotos(targetSel.items, ovMap, res.videoUrl || '', false);
                const appliedCnt = Math.max(1, Number(res.count) || targetSel.items.length);
                setSkuVideoFeedbackInFotos(
                    appliedCnt > 1
                        ? ('Video guardado en ' + appliedCnt + ' módulos (' + targetSel.modelLabel + ' · ' + targetSel.finishLabel + ').')
                        : 'Video guardado y listo para reproducir.',
                    'ok'
                );
            } else if (res && res.unavailable) {
                setSkuVideoFeedbackInFotos('Sin respuesta del servidor (revisa conexión, que Apps Script esté actualizado o si el video es muy pesado pega su link de Drive).', 'err');
            } else {
                setSkuVideoFeedbackInFotos((res && res.error) || 'No se pudo subir el video.', 'err');
            }
        } catch (err) {
            setSkuVideoFeedbackInFotos((err && err.message) || 'Error al subir el video.', 'err');
        } finally {
            _fotosVideoBusy = false;
            renderSelectedSkuVideoControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    window.saveSelectedSkuVideoLink = async function () {
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!prod || !prod.sku) {
            setSkuVideoFeedbackInFotos('Primero selecciona un SKU.', 'err');
            return;
        }
        if (_fotosVideoBusy) return;
        const linkInp = document.getElementById('skuVideoLinkInput');
        const rawLink = cleanStr(linkInp ? linkInp.value : '');
        if (!rawLink) {
            setSkuVideoFeedbackInFotos('Pega un link de Google Drive o selecciona un archivo.', 'err');
            return;
        }
        const targetSel = getActiveVideoTargetSelectionInFotos(prod, false);
        const targetPayloadItems = targetSel.items.map((m) => ({
            sku: m.sku,
            productName: m.colBName || m.displayName || m.sku
        }));
        _fotosVideoBusy = true;
        renderSelectedSkuVideoControls(prod);
        setSkuVideoFeedbackInFotos(
            targetSel.applyGroup
                ? ('Guardando video en ' + targetSel.items.length + ' módulos…')
                : 'Guardando link de video…',
            'info'
        );
        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('fotos_save_product_video', Object.assign({}, auth, {
                sku: prod.sku,
                productName: prod.colBName || prod.displayName || prod.sku,
                targetItems: targetPayloadItems.length > 1 ? targetPayloadItems : undefined,
                videoUrl: rawLink
            }), 45000);
            if (res && res.ok) {
                const ovMap = (res.overrides && typeof res.overrides === 'object') ? res.overrides : {};
                if (res.override && res.override.sku) ovMap[res.override.sku] = res.override;
                applySavedProductVideosLocallyInFotos(targetSel.items, ovMap, res.videoUrl || rawLink, false);
                const appliedCnt = Math.max(1, Number(res.count) || targetSel.items.length);
                setSkuVideoFeedbackInFotos(
                    appliedCnt > 1
                        ? ('Video vinculado en ' + appliedCnt + ' módulos (' + targetSel.modelLabel + ' · ' + targetSel.finishLabel + ').')
                        : 'Video vinculado correctamente.',
                    'ok'
                );
            } else if (res && res.unavailable) {
                setSkuVideoFeedbackInFotos('Sin respuesta del servidor (verifica conexión o si Apps Script ya está publicado).', 'err');
            } else {
                setSkuVideoFeedbackInFotos((res && res.error) || 'No se pudo guardar el link del video.', 'err');
            }
        } catch (err) {
            setSkuVideoFeedbackInFotos((err && err.message) || 'Error al guardar el link del video.', 'err');
        } finally {
            _fotosVideoBusy = false;
            renderSelectedSkuVideoControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    window.removeSelectedSkuVideo = async function () {
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!prod || !prod.sku || _fotosVideoBusy) return;
        const targetSel = getActiveVideoTargetSelectionInFotos(prod, true);
        const targetPayloadItems = targetSel.items.map((m) => ({
            sku: m.sku,
            productName: m.colBName || m.displayName || m.sku
        }));
        _fotosVideoBusy = true;
        renderSelectedSkuVideoControls(prod);
        setSkuVideoFeedbackInFotos(
            targetSel.applyGroup
                ? ('Quitando video de ' + targetSel.items.length + ' módulos…')
                : 'Quitando video…',
            'info'
        );
        try {
            const auth = buildOwnerAuthPayload();
            const res = await callWebAppPost('fotos_save_product_video', Object.assign({}, auth, {
                sku: prod.sku,
                productName: prod.colBName || prod.displayName || prod.sku,
                targetItems: targetPayloadItems.length > 1 ? targetPayloadItems : undefined,
                op: 'DELETE'
            }), 40000);
            if (res && res.ok) {
                applySavedProductVideosLocallyInFotos(targetSel.items, null, '', true);
                const removedCnt = Math.max(1, Number(res.count) || targetSel.items.length);
                setSkuVideoFeedbackInFotos(
                    removedCnt > 1
                        ? ('Video quitado de ' + removedCnt + ' módulos (' + targetSel.modelLabel + ' · ' + targetSel.finishLabel + ').')
                        : 'Video quitado del producto.',
                    'ok'
                );
            } else if (res && res.unavailable) {
                setSkuVideoFeedbackInFotos('Sin respuesta del servidor al quitar el video.', 'err');
            } else {
                setSkuVideoFeedbackInFotos((res && res.error) || 'No se pudo quitar el video.', 'err');
            }
        } catch (err) {
            setSkuVideoFeedbackInFotos((err && err.message) || 'Error al quitar el video.', 'err');
        } finally {
            _fotosVideoBusy = false;
            renderSelectedSkuVideoControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    let _fotosVideoFallbackTimer = null;
    const _fotosVideoBlobCache = new Map();
    const _fotosVideoPrefetchInFlight = new Map();
    const FOTOS_VIDEO_BLOB_CACHE_MAX = 6;

    function cacheFotosVideoBlobUrl(key, blobUrl) {
        if (!key || !blobUrl) return;
        if (_fotosVideoBlobCache.has(key)) {
            const old = _fotosVideoBlobCache.get(key);
            if (old && old !== blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                try { URL.revokeObjectURL(old); } catch (eRev) {}
            }
            _fotosVideoBlobCache.delete(key);
        }
        _fotosVideoBlobCache.set(key, blobUrl);
        while (_fotosVideoBlobCache.size > FOTOS_VIDEO_BLOB_CACHE_MAX) {
            const oldestKey = _fotosVideoBlobCache.keys().next().value;
            const oldestUrl = _fotosVideoBlobCache.get(oldestKey);
            _fotosVideoBlobCache.delete(oldestKey);
            if (oldestUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                try { URL.revokeObjectURL(oldestUrl); } catch (eRev2) {}
            }
        }
    }

    function fetchFotosVideoBlobCached(spec) {
        if (!spec || !spec.src) return Promise.resolve('');
        const cacheKey = spec.fileId || spec.src;
        const existing = _fotosVideoBlobCache.get(cacheKey);
        if (existing) return Promise.resolve(existing);
        if (_fotosVideoPrefetchInFlight.has(cacheKey)) return _fotosVideoPrefetchInFlight.get(cacheKey);
        if (typeof fetch !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
            return Promise.resolve('');
        }
        const tryFetchUrl = function (targetUrl) {
            return fetch(targetUrl, { mode: 'cors', credentials: 'omit' }).then(function (res) {
                if (!res || !res.ok) throw new Error('http_' + (res ? res.status : 0));
                const ct = (res.headers && typeof res.headers.get === 'function') ? String(res.headers.get('content-type') || '').toLowerCase() : '';
                if (ct.indexOf('text/html') !== -1) throw new Error('html_interstitial');
                return res.arrayBuffer().then(function (buf) {
                    if (!buf || !buf.byteLength) throw new Error('empty_video');
                    const mime = (ct && ct.indexOf('video/') === 0) ? ct.split(';')[0].trim() : 'video/mp4';
                    const blob = new Blob([buf], { type: mime });
                    const blobUrl = URL.createObjectURL(blob);
                    cacheFotosVideoBlobUrl(cacheKey, blobUrl);
                    return blobUrl;
                });
            });
        };
        const prom = tryFetchUrl(spec.src)
            .catch(function () { return spec.altSrc ? tryFetchUrl(spec.altSrc) : ''; })
            .catch(function () { return ''; })
            .finally(function () { _fotosVideoPrefetchInFlight.delete(cacheKey); });
        _fotosVideoPrefetchInFlight.set(cacheKey, prom);
        return prom;
    }

    function getProductPosterUrlInFotos(cleanSku) {
        try {
            const p = cleanSku && state && state.productBySku ? state.productBySku.get(cleanSku) : null;
            const raw = p && (p.photoUrl || p.photoFileId) ? (p.photoUrl || p.photoFileId) : '';
            if (!raw) return '';
            return typeof buildPhotoThumbUrl === 'function' ? (buildPhotoThumbUrl(raw, 800) || '') : '';
        } catch (e) {
            return '';
        }
    }

    window.openProductVideoModalInFotos = function (skuRaw) {
        const cleanSku = cleanStr(skuRaw || state.selectedSku).toUpperCase();
        const url = getProductVideoUrlInFotos(cleanSku);
        if (!url) return;
        const spec = buildPlayableVideoSpecInFotos(url);
        if (!spec || !spec.src) return;
        const modal = document.getElementById('fotosVideoModal');
        const stage = document.getElementById('fotosVideoModalStage');
        if (!modal || !stage) return;
        if (_fotosVideoFallbackTimer) { clearTimeout(_fotosVideoFallbackTimer); _fotosVideoFallbackTimer = null; }

        // Abrir el modal ANTES de inyectar <video> y llamar play() (WebView bloquea play() si está hidden)
        modal.classList.remove('hidden');

        const cacheKey = spec.fileId || spec.src;
        const cachedBlobUrl = _fotosVideoBlobCache.get(cacheKey) || '';
        const posterUrl = getProductPosterUrlInFotos(cleanSku);

        if (window.CreataImg && typeof window.CreataImg.mountSilentVideoInStage === 'function') {
            window.CreataImg.mountSilentVideoInStage({
                stage: stage,
                spec: spec,
                posterUrl: posterUrl,
                cachedBlobUrl: cachedBlobUrl,
                videoClass: 'fotos-video-modal-video',
                isOpen: function () { return !modal.classList.contains('hidden'); },
                fetchBlobCached: fetchFotosVideoBlobCached
            });
            return;
        }

        const posterAttr = posterUrl ? (' poster="' + escapeHtml(posterUrl) + '"') : '';
        const initialSrc = cachedBlobUrl || (!spec.fileId ? spec.src : '');
        stage.innerHTML =
            '<video class="fotos-video-modal-video"' +
            (initialSrc ? (' src="' + escapeHtml(initialSrc) + '"') : '') +
            posterAttr + ' autoplay muted loop playsinline webkit-playsinline="true" preload="auto" ' +
            'disablePictureInPicture disableRemotePlayback></video>';
        const vidEl = stage.querySelector ? stage.querySelector('video') : null;
        if (!vidEl) return;
        const enforceMuted = function () { try { vidEl.muted = true; vidEl.defaultMuted = true; vidEl.volume = 0; } catch (eVol) {} };
        const safePlay = function () { if (modal.classList.contains('hidden')) return; enforceMuted(); try { const p = vidEl.play && vidEl.play(); if (p && p.catch) p.catch(function () {}); } catch (ePl) {} };
        enforceMuted();
        vidEl.onvolumechange = enforceMuted;
        vidEl.onloadedmetadata = safePlay;
        vidEl.onloadeddata = safePlay;
        vidEl.oncanplay = safePlay;
        if (initialSrc) { safePlay(); return; }
        fetchFotosVideoBlobCached(spec).then(function (blobUrl) {
            if (modal.classList.contains('hidden')) return;
            vidEl.src = blobUrl || spec.src;
            enforceMuted();
            try { vidEl.load && vidEl.load(); } catch (eLd) {}
            safePlay();
        });
    };

    window.closeProductVideoModalInFotos = function () {
        if (_fotosVideoFallbackTimer) { clearTimeout(_fotosVideoFallbackTimer); _fotosVideoFallbackTimer = null; }
        const modal = document.getElementById('fotosVideoModal');
        const stage = document.getElementById('fotosVideoModalStage');
        if (stage) {
            try {
                const v = stage.querySelector && stage.querySelector('video');
                if (v && typeof v.pause === 'function') v.pause();
            } catch (ePause) {}
            stage.innerHTML = '';
        }
        if (modal) modal.classList.add('hidden');
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('keydown', function (ev) {
            if (ev && ev.key === 'Escape') {
                const vModal = document.getElementById('fotosVideoModal');
                if (vModal && !vModal.classList.contains('hidden')) {
                    window.closeProductVideoModalInFotos();
                }
            }
        });
    }

    // ========================================================================
    // VISTAS ADICIONALES DE PRODUCTO Y MODELO (VGAL:<SKU> / VGAL:COV:<KEY>)
    // ========================================================================
    const FOTOS_MAX_EXTRA_VIEWS_UI = 8;
    let _fotosViewsBusy = false;
    let _lastViewsScopeRenderedSku = '';

    function getProductViewsOverrideKeyInFotos(skuRaw) {
        const clean = cleanStr(skuRaw).toUpperCase().replace(/^VGAL:/i, '');
        return clean ? ('VGAL:' + clean) : '';
    }

    function getCoverViewsOverrideKeyInFotos(coverOvKeyRaw) {
        const clean = cleanStr(coverOvKeyRaw).toUpperCase().replace(/^VGAL:/i, '').replace(/^VCOV:/i, '');
        return clean ? ('VGAL:COV:' + clean.slice(0, 64)) : '';
    }

    function parseProductViewsNoteInFotos(rawNote) {
        const s = cleanStr(rawNote);
        if (!s || s.charAt(0) !== '[') return [];
        const out = [];
        const seen = new Set();
        try {
            const parsed = JSON.parse(s);
            if (!Array.isArray(parsed)) return [];
            for (let i = 0; i < parsed.length; i++) {
                const it = parsed[i];
                const rawId = typeof it === 'string'
                    ? (extractDriveFileId(it) || it)
                    : (it && typeof it === 'object' ? (extractDriveFileId(it.id || it.url || '') || cleanStr(it.id)) : '');
                if (!/^[A-Za-z0-9_-]{20,}$/.test(rawId) || seen.has(rawId)) continue;
                seen.add(rawId);
                out.push({
                    id: rawId,
                    n: (it && typeof it === 'object' && it.n) ? cleanStr(it.n).slice(0, 80) : '',
                    ts: (it && typeof it === 'object' && Number(it.ts)) ? Number(it.ts) : 0
                });
                if (out.length >= FOTOS_MAX_EXTRA_VIEWS_UI) break;
            }
        } catch (eParseViews) {}
        return out;
    }

    function getProductViewsListByOverrideKeyInFotos(ovKey) {
        const key = cleanStr(ovKey).toUpperCase();
        if (!key) return [];
        const map = visualState && visualState.overridesMap;
        if (!map || !Object.prototype.hasOwnProperty.call(map, key)) return [];
        const ovr = map[key];
        if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') return [];
        return parseProductViewsNoteInFotos(ovr.note);
    }

    function getProductViewsListInFotos(skuRaw) {
        return getProductViewsListByOverrideKeyInFotos(getProductViewsOverrideKeyInFotos(skuRaw));
    }

    function getCoverViewsListInFotos(coverOvKeyRaw) {
        return getProductViewsListByOverrideKeyInFotos(getCoverViewsOverrideKeyInFotos(coverOvKeyRaw));
    }

    function setSkuViewsFeedbackInFotos(text, tone) {
        const fb = document.getElementById('skuViewsFeedback');
        if (!fb) return;
        const msg = cleanStr(text);
        if (!msg) {
            fb.textContent = '';
            fb.className = 'sku-video-feedback hidden';
            return;
        }
        fb.textContent = msg;
        fb.className = 'sku-video-feedback' + (tone ? (' is-' + tone) : '');
    }

    function setCoverViewsFeedbackInFotos(text, tone) {
        const fb = document.getElementById('visualCoverViewsFeedback');
        if (!fb) return;
        const msg = cleanStr(text);
        if (!msg) {
            fb.textContent = '';
            fb.className = 'sku-video-feedback hidden';
            return;
        }
        fb.textContent = msg;
        fb.className = 'sku-video-feedback' + (tone ? (' is-' + tone) : '');
    }

    function applyProductViewsOverridesInFotos(overridesObj) {
        if (!overridesObj || typeof overridesObj !== 'object') return;
        const keys = Object.keys(overridesObj);
        for (let i = 0; i < keys.length; i++) {
            const k = cleanStr(keys[i]).toUpperCase();
            const ov = overridesObj[keys[i]];
            if (!k || !ov) continue;
            visualState.overridesMap[k] = ov;
            broadcastVisualOverrideUpdateToCotizador(k, ov, ov.status === 'ELIMINADO');
        }
        saveVisualOverridesToLocalStorage();
    }

    function getActiveViewsTargetSelectionInFotos(prod) {
        const groupInfo = getSameModelSameFinishSiblingsInFotos(prod);
        const scopeWrap = document.getElementById('skuViewsModelScopeWrap');
        const scopeChk = document.getElementById('skuViewsModelScopeChk');
        const applyGroup = Boolean(
            groupInfo.items.length > 1 &&
            scopeWrap && !scopeWrap.classList.contains('hidden') &&
            scopeChk && scopeChk.checked
        );
        const chosen = applyGroup ? groupInfo.items.slice() : (prod && prod.sku ? [prod] : []);
        return {
            items: chosen,
            applyGroup: chosen.length > 1,
            modelLabel: groupInfo.modelLabel,
            finishLabel: groupInfo.finishLabel
        };
    }

    function renderViewsThumbsHtmlInFotos(views, scopeKind) {
        if (!Array.isArray(views) || !views.length) return '';
        return views.map(function (v, idx) {
            const fid = cleanStr(v && v.id);
            if (!fid) return '';
            const thumbSrc = buildPhotoThumbUrl(fid, 220);
            const fullSrc = buildPhotoThumbUrl(fid, 1000);
            const altLbl = cleanStr((v && v.n) || ('Vista ' + (idx + 1)));
            const promoteBtn = scopeKind === 'SKU'
                ? ('<button type="button" class="sku-view-thumb-btn is-primary" title="Usar como foto principal" aria-label="Hacer foto principal" data-fotos-act="sku-view-promote" data-fid="' + escapeHtml(fid) + '">★</button>')
                : '';
            const rmAct = scopeKind === 'SKU' ? 'sku-view-remove' : 'cover-view-remove';
            return '<div class="sku-view-thumb-card" title="' + escapeHtml(altLbl) + '">' +
                '<img width="62" height="62" loading="lazy" decoding="async" src="' + escapeHtml(thumbSrc) + '" alt="' + escapeHtml(altLbl) + '" referrerpolicy="no-referrer" ' +
                'data-drive-id="' + escapeHtml(fid) + '" data-fotos-act="lightbox" data-lightbox-src="' + escapeHtml(fullSrc) + '" onerror="handlePhotoImgError(this)">' +
                '<div class="sku-view-thumb-actions">' +
                    promoteBtn +
                    '<button type="button" class="sku-view-thumb-btn is-danger" title="Quitar vista" aria-label="Quitar vista" data-fotos-act="' + rmAct + '" data-fid="' + escapeHtml(fid) + '">✕</button>' +
                '</div>' +
            '</div>';
        }).join('');
    }

    function renderSelectedSkuViewsControls(prod) {
        const bar = document.getElementById('skuViewsBar');
        const badge = document.getElementById('skuViewsCountBadge');
        const listEl = document.getElementById('skuViewsThumbList');
        const scopeWrap = document.getElementById('skuViewsModelScopeWrap');
        const scopeChk = document.getElementById('skuViewsModelScopeChk');
        const scopeLbl = document.getElementById('skuViewsModelScopeLabel');
        if (!bar) return;
        if (!prod || !prod.sku) {
            _lastViewsScopeRenderedSku = '';
            bar.classList.add('hidden');
            if (listEl) { listEl.innerHTML = ''; listEl.classList.add('hidden'); }
            if (scopeWrap) scopeWrap.classList.add('hidden');
            setSkuViewsFeedbackInFotos('', '');
            return;
        }
        bar.classList.remove('hidden');
        const views = getProductViewsListInFotos(prod.sku);
        if (badge) {
            badge.textContent = views.length + (views.length === 1 ? ' vista' : ' vistas');
            badge.classList.toggle('has-video', views.length > 0);
        }
        if (listEl) {
            if (views.length) {
                listEl.innerHTML = renderViewsThumbsHtmlInFotos(views, 'SKU');
                listEl.classList.remove('hidden');
            } else {
                listEl.innerHTML = '';
                listEl.classList.add('hidden');
            }
        }
        if (scopeWrap && scopeChk && scopeLbl) {
            const skuUp = cleanStr(prod.sku).toUpperCase();
            const groupInfo = getSameModelSameFinishSiblingsInFotos(prod);
            if (groupInfo.items.length > 1) {
                const extraCount = groupInfo.items.length - 1;
                scopeLbl.textContent = 'Aplicar a todo el modelo ' + groupInfo.modelLabel + ' (' + groupInfo.finishLabel + ' · +' + extraCount + ' ' + (extraCount === 1 ? 'variante' : 'variantes') + ')';
                if (_lastViewsScopeRenderedSku !== skuUp) {
                    scopeChk.checked = true;
                    _lastViewsScopeRenderedSku = skuUp;
                }
                scopeWrap.classList.remove('hidden');
            } else {
                _lastViewsScopeRenderedSku = skuUp;
                scopeWrap.classList.add('hidden');
            }
        }
    }

    function renderVisualCoverViewsControls(target, effSkusOpt) {
        const bar = document.getElementById('visualCoverViewsBar');
        const badge = document.getElementById('visualCoverViewsCountBadge');
        const listEl = document.getElementById('visualCoverViewsThumbList');
        if (!bar) return;
        const isCover = visualState && visualState.workMode === 'COVER';
        if (!target || !isCover || !target.overrideKey) {
            bar.classList.add('hidden');
            if (listEl) { listEl.innerHTML = ''; listEl.classList.add('hidden'); }
            setCoverViewsFeedbackInFotos('', '');
            return;
        }
        bar.classList.remove('hidden');
        const views = getCoverViewsListInFotos(target.overrideKey);
        if (badge) {
            badge.textContent = views.length + (views.length === 1 ? ' vista' : ' vistas');
            badge.classList.toggle('has-video', views.length > 0);
        }
        if (listEl) {
            if (views.length) {
                listEl.innerHTML = renderViewsThumbsHtmlInFotos(views, 'COVER');
                listEl.classList.remove('hidden');
            } else {
                listEl.innerHTML = '';
                listEl.classList.add('hidden');
            }
        }
    }

    window.uploadSelectedSkuViewsFiles = async function (inputEl) {
        const files = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
        if (inputEl) { try { inputEl.value = ''; } catch (eClr) {} }
        if (!files.length) return;
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!prod || !prod.sku) {
            setSkuViewsFeedbackInFotos('Selecciona primero un SKU.', 'err');
            return;
        }
        if (_fotosViewsBusy) {
            setSkuViewsFeedbackInFotos('Espera a que termine la subida actual...', 'info');
            return;
        }
        const imageFiles = files.filter((f) => f && (/^image\//i.test(String(f.type || '')) || /\.(?:jpe?g|png|webp|gif|heic|heif)$/i.test(String(f.name || ''))));
        if (!imageFiles.length) {
            setSkuViewsFeedbackInFotos('Selecciona archivos de imagen válidos.', 'err');
            return;
        }
        const existingCount = getProductViewsListInFotos(prod.sku).length;
        const slotsLeft = Math.max(0, FOTOS_MAX_EXTRA_VIEWS_UI - existingCount);
        if (slotsLeft <= 0) {
            setSkuViewsFeedbackInFotos('Máximo ' + FOTOS_MAX_EXTRA_VIEWS_UI + ' vistas adicionales por producto. Quita una primero.', 'err');
            return;
        }
        const queue = imageFiles.slice(0, slotsLeft);
        const selScope = getActiveViewsTargetSelectionInFotos(prod);
        const targetItemsPayload = selScope.items.map((it) => ({
            sku: cleanStr(it.sku).toUpperCase(),
            productName: cleanStr(it.colBName || it.displayName || it.sku)
        }));

        _fotosViewsBusy = true;
        let uploadedOk = 0;
        let lastFolderName = '';
        let lastError = '';
        try {
            for (let i = 0; i < queue.length; i++) {
                const file = queue[i];
                setSkuViewsFeedbackInFotos('Subiendo vista ' + (i + 1) + '/' + queue.length + '...', 'info');
                const dataUrl = await readFileAsOptimizedDataUrl(file);
                const safeFileName = cleanStr(file.name) || (prod.sku + '_vista_' + (existingCount + i + 1) + '.jpg');
                const res = await callWebAppPost('fotos_product_views', Object.assign({
                    op: 'ADD_UPLOAD',
                    sku: prod.sku,
                    productName: prod.colBName || prod.displayName || prod.sku,
                    categoria: prod.categoria || '',
                    tipo: prod.tipo || '',
                    modelo: prod.modelo || '',
                    fileName: safeFileName,
                    dataUrl: dataUrl,
                    targetItems: targetItemsPayload
                }, buildOwnerAuthPayload()), 45000);
                if (res && res.ok) {
                    uploadedOk++;
                    if (res.destFolderName) lastFolderName = cleanStr(res.destFolderName);
                    if (res.overrides) applyProductViewsOverridesInFotos(res.overrides);
                    if (res.recentUploads && typeof mergeRecentUploadsFromServer === 'function') {
                        mergeRecentUploadsFromServer(res.recentUploads);
                    }
                    renderSelectedSkuViewsControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : prod);
                } else {
                    lastError = cleanStr((res && res.error) || 'No se pudo subir la vista.');
                    if (/Acci[óo]n no reconocida/i.test(lastError)) {
                        lastError = 'Actualiza/implementa la nueva versión de Apps Script para guardar vistas.';
                        break;
                    }
                }
            }
            if (uploadedOk > 0) {
                const folderNote = lastFolderName ? (' en ' + lastFolderName) : '';
                const scopeNote = selScope.applyGroup ? (' (' + selScope.items.length + ' variantes)') : '';
                setSkuViewsFeedbackInFotos('✅ ' + uploadedOk + (uploadedOk === 1 ? ' vista guardada' : ' vistas guardadas') + folderNote + scopeNote + '.', 'ok');
            } else if (lastError) {
                setSkuViewsFeedbackInFotos(lastError, 'err');
            }
        } catch (errUpV) {
            setSkuViewsFeedbackInFotos((errUpV && errUpV.message) || 'Error al subir vistas.', 'err');
        } finally {
            _fotosViewsBusy = false;
            renderSelectedSkuViewsControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    window.removeSelectedSkuView = async function (fileIdRaw) {
        const fid = cleanStr(fileIdRaw);
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!fid || !prod || !prod.sku || _fotosViewsBusy) return;
        const selScope = getActiveViewsTargetSelectionInFotos(prod);
        const targetItemsPayload = selScope.items.map((it) => ({
            sku: cleanStr(it.sku).toUpperCase(),
            productName: cleanStr(it.colBName || it.displayName || it.sku)
        }));
        _fotosViewsBusy = true;
        setSkuViewsFeedbackInFotos('Quitando vista...', 'info');
        try {
            const res = await callWebAppPost('fotos_product_views', Object.assign({
                op: 'REMOVE',
                sku: prod.sku,
                productName: prod.colBName || prod.displayName || prod.sku,
                fileId: fid,
                targetItems: targetItemsPayload
            }, buildOwnerAuthPayload()), 30000);
            if (res && res.ok) {
                if (res.overrides) applyProductViewsOverridesInFotos(res.overrides);
                setSkuViewsFeedbackInFotos('Vista quitada.', 'ok');
            } else {
                setSkuViewsFeedbackInFotos(cleanStr((res && res.error) || 'No se pudo quitar la vista.'), 'err');
            }
        } catch (errRmV) {
            setSkuViewsFeedbackInFotos((errRmV && errRmV.message) || 'Error al quitar la vista.', 'err');
        } finally {
            _fotosViewsBusy = false;
            renderSelectedSkuViewsControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    window.promoteSelectedSkuViewToPrimary = async function (fileIdRaw) {
        const fid = cleanStr(fileIdRaw);
        const prod = state.selectedSku ? state.productBySku.get(state.selectedSku) : null;
        if (!fid || !prod || !prod.sku || _fotosViewsBusy) return;
        _fotosViewsBusy = true;
        setSkuViewsFeedbackInFotos('Cambiando foto principal...', 'info');
        try {
            const res = await callWebAppPost('fotos_product_views', Object.assign({
                op: 'SET_PRIMARY',
                sku: prod.sku,
                productName: prod.colBName || prod.displayName || prod.sku,
                fileId: fid
            }, buildOwnerAuthPayload()), 30000);
            if (res && res.ok) {
                if (res.newUrl) {
                    prod.photoUrl = res.newUrl;
                    prod.hasPhoto = true;
                }
                if (res.overrides) applyProductViewsOverridesInFotos(res.overrides);
                setSkuViewsFeedbackInFotos('✅ Foto principal actualizada (la anterior quedó en vistas).', 'ok');
                renderSelectedSkuPanel();
                renderSkuList();
            } else {
                setSkuViewsFeedbackInFotos(cleanStr((res && res.error) || 'No se pudo cambiar la foto principal.'), 'err');
            }
        } catch (errProm) {
            setSkuViewsFeedbackInFotos((errProm && errProm.message) || 'Error al cambiar la foto principal.', 'err');
        } finally {
            _fotosViewsBusy = false;
            renderSelectedSkuViewsControls(state.selectedSku ? state.productBySku.get(state.selectedSku) : null);
        }
    };

    window.uploadVisualCoverViewsFiles = async function (inputEl) {
        const files = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
        if (inputEl) { try { inputEl.value = ''; } catch (eClr) {} }
        if (!files.length) return;
        const target = getSelectedVisualTargetObj();
        if (!target || visualState.workMode !== 'COVER' || !target.overrideKey) {
            setCoverViewsFeedbackInFotos('Selecciona primero un modelo en Portadas.', 'err');
            return;
        }
        if (_fotosViewsBusy) {
            setCoverViewsFeedbackInFotos('Espera a que termine la subida actual...', 'info');
            return;
        }
        const imageFiles = files.filter((f) => f && (/^image\//i.test(String(f.type || '')) || /\.(?:jpe?g|png|webp|gif|heic|heif)$/i.test(String(f.name || ''))));
        if (!imageFiles.length) {
            setCoverViewsFeedbackInFotos('Selecciona archivos de imagen válidos.', 'err');
            return;
        }
        const coverGalKey = getCoverViewsOverrideKeyInFotos(target.overrideKey);
        const existingCount = getCoverViewsListInFotos(target.overrideKey).length;
        const slotsLeft = Math.max(0, FOTOS_MAX_EXTRA_VIEWS_UI - existingCount);
        if (slotsLeft <= 0) {
            setCoverViewsFeedbackInFotos('Máximo ' + FOTOS_MAX_EXTRA_VIEWS_UI + ' vistas por modelo. Quita una primero.', 'err');
            return;
        }
        const queue = imageFiles.slice(0, slotsLeft);
        const label = getVisualTargetDisplayNameInFotos(target, false) || cleanStr(target.label || target.overrideKey);
        const effSkus = getEffectiveVisualTargetSkusInFotos(target, 'COVER');
        const targetItemsPayload = [{ overrideKey: coverGalKey, name: label }];
        for (let sIdx = 0; sIdx < effSkus.length && targetItemsPayload.length < 60; sIdx++) {
            const sk = cleanStr(effSkus[sIdx]).toUpperCase();
            if (!sk) continue;
            const pObj = state.productBySku && state.productBySku.get(sk);
            targetItemsPayload.push({
                sku: sk,
                productName: pObj ? cleanStr(pObj.colBName || pObj.displayName || sk) : label
            });
        }

        _fotosViewsBusy = true;
        let uploadedOk = 0;
        let lastFolderName = '';
        let lastError = '';
        try {
            for (let i = 0; i < queue.length; i++) {
                const file = queue[i];
                setCoverViewsFeedbackInFotos('Subiendo vista ' + (i + 1) + '/' + queue.length + '...', 'info');
                const dataUrl = await readFileAsOptimizedDataUrl(file);
                const safeFileName = cleanStr(file.name) || (label.replace(/[^a-zA-Z0-9_-]+/g, '_') + '_vista_' + (existingCount + i + 1) + '.jpg');
                const res = await callWebAppPost('fotos_product_views', Object.assign({
                    op: 'ADD_UPLOAD',
                    overrideKey: coverGalKey,
                    productName: label,
                    categoria: cleanStr(target.categoria || ''),
                    modelo: label,
                    fileName: safeFileName,
                    dataUrl: dataUrl,
                    targetItems: targetItemsPayload
                }, buildOwnerAuthPayload()), 45000);
                if (res && res.ok) {
                    uploadedOk++;
                    if (res.destFolderName) lastFolderName = cleanStr(res.destFolderName);
                    if (res.overrides) applyProductViewsOverridesInFotos(res.overrides);
                    if (res.recentUploads && typeof mergeRecentUploadsFromServer === 'function') {
                        mergeRecentUploadsFromServer(res.recentUploads);
                    }
                    renderVisualCoverViewsControls(getSelectedVisualTargetObj());
                } else {
                    lastError = cleanStr((res && res.error) || 'No se pudo subir la vista.');
                    if (/Acci[óo]n no reconocida/i.test(lastError)) {
                        lastError = 'Actualiza/implementa la nueva versión de Apps Script para guardar vistas.';
                        break;
                    }
                }
            }
            if (uploadedOk > 0) {
                const folderNote = lastFolderName ? (' en ' + lastFolderName) : '';
                const pzaNote = effSkus.length ? (' · ' + effSkus.length + ' pieza(s)') : '';
                setCoverViewsFeedbackInFotos('✅ ' + uploadedOk + (uploadedOk === 1 ? ' vista guardada' : ' vistas guardadas') + folderNote + pzaNote + '.', 'ok');
            } else if (lastError) {
                setCoverViewsFeedbackInFotos(lastError, 'err');
            }
        } catch (errCovV) {
            setCoverViewsFeedbackInFotos((errCovV && errCovV.message) || 'Error al subir vistas del modelo.', 'err');
        } finally {
            _fotosViewsBusy = false;
            renderVisualCoverViewsControls(getSelectedVisualTargetObj());
        }
    };

    window.removeVisualCoverView = async function (fileIdRaw) {
        const fid = cleanStr(fileIdRaw);
        const target = getSelectedVisualTargetObj();
        if (!fid || !target || visualState.workMode !== 'COVER' || !target.overrideKey || _fotosViewsBusy) return;
        const coverGalKey = getCoverViewsOverrideKeyInFotos(target.overrideKey);
        const label = getVisualTargetDisplayNameInFotos(target, false) || cleanStr(target.label || target.overrideKey);
        const effSkus = getEffectiveVisualTargetSkusInFotos(target, 'COVER');
        const targetItemsPayload = [{ overrideKey: coverGalKey, name: label }];
        for (let sIdx = 0; sIdx < effSkus.length && targetItemsPayload.length < 60; sIdx++) {
            const sk = cleanStr(effSkus[sIdx]).toUpperCase();
            if (sk) targetItemsPayload.push({ sku: sk, productName: label });
        }
        _fotosViewsBusy = true;
        setCoverViewsFeedbackInFotos('Quitando vista...', 'info');
        try {
            const res = await callWebAppPost('fotos_product_views', Object.assign({
                op: 'REMOVE',
                overrideKey: coverGalKey,
                productName: label,
                fileId: fid,
                targetItems: targetItemsPayload
            }, buildOwnerAuthPayload()), 30000);
            if (res && res.ok) {
                if (res.overrides) applyProductViewsOverridesInFotos(res.overrides);
                setCoverViewsFeedbackInFotos('Vista quitada.', 'ok');
            } else {
                setCoverViewsFeedbackInFotos(cleanStr((res && res.error) || 'No se pudo quitar la vista.'), 'err');
            }
        } catch (errRmCov) {
            setCoverViewsFeedbackInFotos((errRmCov && errRmCov.message) || 'Error al quitar la vista.', 'err');
        } finally {
            _fotosViewsBusy = false;
            renderVisualCoverViewsControls(getSelectedVisualTargetObj());
        }
    };

    window.__CREATA_FOTOS_VISUAL_TEST__ = {
        compactVisualOverrideKeyFotos: compactVisualOverrideKeyFotos,
        cleanFabricVariationNameFotos: cleanFabricVariationNameFotos,
        isPureWoodDescriptorFotos: isPureWoodDescriptorFotos,
        DEFAULT_WOOD_SWATCHES_FOTOS: DEFAULT_WOOD_SWATCHES_FOTOS,
        getVisualOverridePhotoUrlInFotos: getVisualOverridePhotoUrlInFotos,
        getProductVideoOverrideKeyInFotos: getProductVideoOverrideKeyInFotos,
        getProductVideoUrlInFotos: getProductVideoUrlInFotos,
        getProductViewsOverrideKeyInFotos: getProductViewsOverrideKeyInFotos,
        getCoverViewsOverrideKeyInFotos: getCoverViewsOverrideKeyInFotos,
        parseProductViewsNoteInFotos: parseProductViewsNoteInFotos,
        getProductViewsListInFotos: getProductViewsListInFotos,
        getCoverViewsListInFotos: getCoverViewsListInFotos,
        getCanonicalFinishMetaInFotos: getCanonicalFinishMetaInFotos,
        getSameModelSameFinishSiblingsInFotos: getSameModelSameFinishSiblingsInFotos,
        buildPlayableVideoSpecInFotos: buildPlayableVideoSpecInFotos,
        isAnyVideoFileInFotos: isAnyVideoFileInFotos,
        guessVideoMimeFromFileInFotos: guessVideoMimeFromFileInFotos,
        normalizeVideoDataUrlInFotos: normalizeVideoDataUrlInFotos,
        buildFallbackVisualTargetsFromProducts: buildFallbackVisualTargetsFromProducts,
        findMatchingUploadedFabricForProduct: findMatchingUploadedFabricForProduct,
        findMatchingUploadedWoodForProduct: findMatchingUploadedWoodForProduct,
        doesProductAutoMatchSwatchInFotos: doesProductAutoMatchSwatchInFotos,
        getEffectiveVisualTargetSkusInFotos: getEffectiveVisualTargetSkusInFotos,
        rebuildVisualTargetsCatalog: rebuildVisualTargetsCatalog,
        recordRecentUploadedPhoto: recordRecentUploadedPhoto,
        getRecentUploadedPhotosList: getRecentUploadedPhotosList,
        getLoadedPhotosList: getLoadedPhotosList,
        isTransientLockError: isTransientLockError,
        getVisualState: function () { return visualState; }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFotosApp);
    } else {
        initFotosApp();
    }
})();
