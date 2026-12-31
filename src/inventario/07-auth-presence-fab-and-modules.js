    // ------------------------------------------------------------------------
    // USUARIOS POR UBICACIÓN, CONTRASEÑA TEMPORAL Y PLANTILLA S MUEBLERÍA
    // ------------------------------------------------------------------------
    const AUTH_SESSION_KEY = 'creata_inv_advisor_session_v1';
    const PENDING_KEYS_STORAGE = 'creata_inv_updated_keys_v1';
    const QUOTE_META_STORAGE = 'creata_inv_quote_draft_meta_v1';
    const QUOTE_META_STORAGE_ALT = 'creata_inv_quote_meta_v1';

    const USER_BRANCH_TABS = [
        {
            tab: 'PLAYA',
            branchKey: 'PLAYA',
            label: 'Playa del Carmen',
            erpStore: 'CREATA LIVING PLAYA',
            orderPrefix: 'PL',
            quoteType: 'SUCURSAL',
            isProyecto: false,
            serieLabel: 'SERIE PL · PLAYA'
        },
        {
            tab: 'COLOCIO',
            branchKey: 'COLOSIO',
            label: 'Colosio',
            erpStore: 'CREATA LIVING COLOSIO',
            orderPrefix: 'DTC',
            quoteType: 'SUCURSAL',
            isProyecto: false,
            serieLabel: 'SERIE DTC · COLOSIO'
        },
        {
            tab: 'OUTLET COLOSIO',
            branchKey: 'OUTLET COLOSIO',
            label: 'Outlet Colosio',
            erpStore: 'OUTLET COLOSIO',
            orderPrefix: 'OUT',
            quoteType: 'SUCURSAL',
            isProyecto: false,
            serieLabel: 'SERIE OUT · OUTLET COLOSIO'
        },
        {
            tab: 'PTC',
            branchKey: 'PTC',
            label: 'Puerto Cancún (PTC)',
            erpStore: 'CREATA PUERTO CANCUN',
            orderPrefix: 'PTC',
            quoteType: 'SUCURSAL',
            isProyecto: false,
            serieLabel: 'SERIE PTC · PUERTO CANCÚN'
        },
        {
            tab: 'CASA CREATA',
            branchKey: 'CASA CREATA',
            label: 'Casa Creata',
            erpStore: 'CASA CREATA BONAMPAK',
            orderPrefix: 'CCB',
            quoteType: 'SUCURSAL',
            isProyecto: false,
            serieLabel: 'SERIE CCB · CASA CREATA'
        },
        {
            tab: 'PROYECTOS',
            branchKey: 'PROYECTOS',
            label: 'Proyectos',
            erpStore: 'PROYECTOS ANIPA INTERIOR',
            orderPrefix: 'PRO',
            quoteType: 'PROYECTO',
            isProyecto: true,
            serieLabel: 'MODALIDAD PROYECTO · SERIE PRO'
        },
        {
            tab: 'CUENTAS ADMINISTRATIVAS',
            branchKey: 'ADMIN',
            label: 'Administración General',
            erpStore: 'CEDIS',
            orderPrefix: 'CED',
            quoteType: 'ADMINISTRATIVO',
            isProyecto: false,
            isAdmin: true,
            serieLabel: 'ADMINISTRADOR · TODAS LAS TIENDAS'
        },
        {
            tab: 'INVITADOS',
            branchKey: 'INVITADOS',
            label: 'Invitado (Solo Ver)',
            erpStore: 'SOLO LECTURA',
            orderPrefix: 'INV',
            quoteType: 'SOLO_VER',
            isProyecto: false,
            isGuest: true,
            serieLabel: 'SOLO VER · INVITADO (SIN COTIZAR NI DESCUENTOS)'
        }
    ];

    const MAX_GUEST_PLACES_PER_EMAIL = 2;
    const DEVICE_ID_STORAGE_KEY = 'creata_inv_device_id_v1';
    const DEVICE_ID_COOKIE_NAME = 'creata_inv_dev_id';

    function getOrCreateClientDeviceId() {
        let devId = '';
        try {
            devId = cleanStr(localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '');
        } catch (e) {}
        if (!devId && typeof document !== 'undefined' && document.cookie) {
            const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + DEVICE_ID_COOKIE_NAME + '=([^;]+)'));
            if (m && m[1]) {
                try { devId = cleanStr(decodeURIComponent(m[1])); } catch (e) {}
            }
        }
        if (!devId || devId.length < 6) {
            const randPart = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
                : (Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8));
            devId = 'dev_' + Date.now().toString(36) + '_' + randPart;
        }
        try {
            localStorage.setItem(DEVICE_ID_STORAGE_KEY, devId);
        } catch (e) {}
        try {
            if (typeof document !== 'undefined') {
                document.cookie = DEVICE_ID_COOKIE_NAME + '=' + encodeURIComponent(devId) + '; path=/; max-age=' + (400 * 24 * 60 * 60) + '; SameSite=Lax';
            }
        } catch (e) {}
        return devId;
    }

    function getClientDeviceLabel() {
        try {
            const ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || '');
            let os = 'Dispositivo';
            if (/iPhone/i.test(ua)) os = 'iPhone';
            else if (/iPad/i.test(ua)) os = 'iPad';
            else if (/Android/i.test(ua)) os = 'Android';
            else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
            else if (/Windows/i.test(ua)) os = 'Windows PC';
            else if (/Linux/i.test(ua)) os = 'Linux';

            let browser = 'Web';
            if (/Edg\//i.test(ua)) browser = 'Edge';
            else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
            else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
            else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
            else if (/Firefox\//i.test(ua)) browser = 'Firefox';

            return os + ' · ' + browser;
        } catch (e) {
            return 'Navegador Web';
        }
    }

    function parseGuestMaxDevicesCellClient(rawVal) {
        const s = cleanStr(rawVal);
        if (!s) return MAX_GUEST_PLACES_PER_EMAIL;
        const mSlash = s.match(/^\d+\s*\/\s*(\d+)$/);
        if (mSlash && mSlash[1]) {
            const denom = parseInt(mSlash[1], 10);
            if (denom >= 1 && denom <= 50) return denom;
        }
        const mNum = s.match(/(\d+)/);
        if (mNum && mNum[1]) {
            const n = parseInt(mNum[1], 10);
            if (n >= 1 && n <= 50) return n;
        }
        return MAX_GUEST_PLACES_PER_EMAIL;
    }

    function extractGuestDeviceColsFromRowClient(rowArr) {
        const r = Array.isArray(rowArr) ? rowArr : [];
        const colH = cleanStr(r[7]);
        const colI = cleanStr(r[8]);
        const colJ = cleanStr(r[9]);
        const isLegacy9Col = !colJ && (/\[(?:ID|DEV):/i.test(colI) || /^Lugar\s*\d+\s*:/i.test(colI) || /^\d+\s*\/\s*\d+$/.test(colH));
        if (isLegacy9Col) {
            return {
                maxPlaces: parseGuestMaxDevicesCellClient(colH),
                placesText: colH,
                devicesRaw: colI
            };
        }
        return {
            maxPlaces: parseGuestMaxDevicesCellClient(colH),
            placesText: colI,
            devicesRaw: colJ
        };
    }

    function parseGuestDevicesFromTextClient(rawText, maxPlacesOpt) {
        const s = cleanStr(rawText);
        if (!s) return [];
        const maxCap = Math.max(1, Math.min(50, Number(maxPlacesOpt) || 50));
        const list = [];
        const seen = {};
        const parts = s.split(/\s*\|\s*/);
        for (let i = 0; i < parts.length; i++) {
            const seg = cleanStr(parts[i]);
            if (!seg) continue;
            const mId = seg.match(/\[(?:ID|DEV):\s*([^\]]+)\]/i);
            if (!mId || !mId[1]) continue;
            const id = cleanStr(mId[1]).slice(0, 80);
            if (!id || seen[id]) continue;
            seen[id] = true;
            const labelPart = cleanStr(
                seg
                    .replace(/^(?:Lugar\s*\d+\s*:\s*|\d+\)\s*)/i, '')
                    .replace(/\[(?:ID|DEV):\s*[^\]]+\]/gi, '')
                    .replace(/\([^)]*\)\s*$/, '')
            ) || 'Dispositivo';
            const mTime = seg.match(/\(([^)]+)\)\s*$/);
            list.push({
                id: id,
                label: labelPart,
                stamp: mTime ? cleanStr(mTime[1]) : ''
            });
            if (list.length >= maxCap) break;
        }
        return list;
    }

    function isGuestUserObject(u) {
        if (!u || typeof u !== 'object') return false;
        if (u.isAdmin || ADMIN_MASTER_EMAILS[String(u.correo || '').trim().toLowerCase()]) return false;
        if (u.isGuest || u.soloLectura) return true;
        const tabUp = String(u.sheetTab || u.branchKey || '').trim().toUpperCase();
        if (tabUp === 'INVITADOS' || tabUp === 'INVITADO') return true;
        const qtUp = String(u.quoteType || '').trim().toUpperCase();
        if (qtUp === 'SOLO_VER' || qtUp === 'SOLO LECTURA') return true;
        const pNorm = String(u.puesto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return /INVITAD|SOLO\s*VER|SOLO\s*LECTURA/.test(pNorm);
    }

    function isGuestSession(sessOpt) {
        const s = sessOpt !== undefined ? sessOpt : activeAdvisorSession;
        return isGuestUserObject(s);
    }

    const DEFAULT_ERP_STORES = [
        'CREATA PUERTO CANCUN',
        'CASA CREATA BONAMPAK',
        'CREATA LIVING COLOSIO',
        'CREATA LIVING PLAYA',
        'OUTLET COLOSIO',
        'PROYECTOS ANIPA INTERIOR',
        'CEDIS',
        'ADMINISTRACION'
    ];

    const ADMIN_MASTER_EMAILS = {
        'santiago.torres@grupoanipa.com': true,
        'kevin.reyna@grupoanipa.com': true
    };

    // Series oficiales de folios en S Mueblería según tienda o bodega (sin guion artificial)
    const ERP_STORE_FOLIO_SERIES = {
        'CREATA LIVING PLAYA': 'PL',
        'CREATA LIVING COLOSIO': 'DTC',
        'OUTLET COLOSIO': 'OUT',
        'CREATA PUERTO CANCUN': 'PTC',
        'CASA CREATA BONAMPAK': 'CCB',
        'PROYECTOS ANIPA INTERIOR': 'PRO',
        'CEDIS': 'CED',
        'ADMINISTRACION': 'ADM'
    };

    const liveMaxFolioNumByPrefix = {};
    const liveNextFolioByStore = {};

    function getStoreFolioPrefix(erpStore, fallbackPrefix) {
        const up = String(erpStore || '').trim().toUpperCase();
        if (ERP_STORE_FOLIO_SERIES[up]) return ERP_STORE_FOLIO_SERIES[up];
        const cfg = findBranchConfig('', up);
        if (cfg && cfg.orderPrefix) return cfg.orderPrefix;
        const fb = String(fallbackPrefix || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
        return fb || 'PTC';
    }

    function registerObservedFolio(rawFolio, erpStoreHint) {
        const s = cleanStr(rawFolio).toUpperCase();
        if (!s) return false;
        // Ignorar consecutivos viejos artificiales con guion como PL-0001
        if (/^[A-Z]+-\d+$/.test(s)) return false;
        const m = s.match(/^([A-Z]{2,5})\s*(\d{2,8})$/);
        if (!m) return false;
        const pfx = m[1];
        const num = parseInt(m[2], 10);
        if (!num || num <= 0) return false;
        let updated = false;
        if (!liveMaxFolioNumByPrefix[pfx] || num > liveMaxFolioNumByPrefix[pfx]) {
            liveMaxFolioNumByPrefix[pfx] = num;
            updated = true;
        }
        const storeUp = String(erpStoreHint || '').trim().toUpperCase();
        if (storeUp && (!liveNextFolioByStore[storeUp] || num >= (parseInt((liveNextFolioByStore[storeUp].match(/\d+$/) || ['0'])[0], 10) || 0))) {
            liveNextFolioByStore[storeUp] = pfx + String(num + 1);
            updated = true;
        }
        return updated;
    }

    function applyServerFolioMap(mapObj) {
        if (!mapObj || typeof mapObj !== 'object') return;
        Object.keys(mapObj).forEach(stKey => {
            const val = cleanStr(mapObj[stKey]).toUpperCase();
            const up = String(stKey || '').trim().toUpperCase();
            if (!up || !val || /^[A-Z]+-\d+$/.test(val)) return;
            liveNextFolioByStore[up] = val;
            const m = val.match(/^([A-Z]{2,5})(\d{2,8})$/);
            if (m) {
                const pfx = m[1];
                const prevNum = Math.max(0, (parseInt(m[2], 10) || 1) - 1);
                if (prevNum > (liveMaxFolioNumByPrefix[pfx] || 0)) {
                    liveMaxFolioNumByPrefix[pfx] = prevNum;
                }
            }
        });
    }

    function getEstimatedStoreFolio(erpStore, fallbackPrefix) {
        const storeUp = String(erpStore || '').trim().toUpperCase();
        if (storeUp && liveNextFolioByStore[storeUp]) {
            return liveNextFolioByStore[storeUp];
        }
        const pfx = getStoreFolioPrefix(storeUp, fallbackPrefix);
        if (liveMaxFolioNumByPrefix[pfx] && liveMaxFolioNumByPrefix[pfx] > 0) {
            return pfx + String(liveMaxFolioNumByPrefix[pfx] + 1);
        }
        return 'Serie ' + pfx;
    }

    function isEmailOrRoleAdmin(u) {
        if (!u || typeof u !== 'object') return false;
        if (u.isAdmin) return true;
        const email = String(u.correo || '').trim().toLowerCase();
        if (ADMIN_MASTER_EMAILS[email]) return true;
        const bKey = String(u.branchKey || u.sheetTab || '').trim().toUpperCase();
        if (bKey === 'ADMIN' || bKey === 'CUENTAS ADMINISTRATIVAS') return true;
        const pNorm = String(u.puesto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return /ADMINISTRADOR/.test(pNorm);
    }

    function parseDiscountPctCell(rawVal) {
        if (rawVal === null || rawVal === undefined) return null;
        const s = String(rawVal).trim();
        if (!s) return null;
        // Evitar confundir nombres o etiquetas de asesor con descuento
        if (/[A-Za-z]{3,}/.test(s)) return null;
        const hasPctSign = s.indexOf('%') !== -1;
        const cleaned = s.replace(/[^0-9.,-]/g, '').replace(',', '.');
        if (!cleaned) return null;
        const n = Number(cleaned);
        if (isNaN(n) || !isFinite(n) || n < 0) return null;
        if (!hasPctSign && n > 0 && n <= 1) {
            return Math.min(100, Math.round(n * 10000) / 100);
        }
        return Math.min(100, Math.round(n * 100) / 100);
    }

    function findBranchConfig(tabOrKey, erpStoreHint) {
        const up = String(tabOrKey || '').trim().toUpperCase();
        const storeUp = String(erpStoreHint || '').trim().toUpperCase();
        for (let i = 0; i < USER_BRANCH_TABS.length; i++) {
            const cfg = USER_BRANCH_TABS[i];
            if (cfg.tab.toUpperCase() === up || cfg.branchKey.toUpperCase() === up) return cfg;
            if (up === 'COLOSIO' && cfg.tab === 'COLOCIO') return cfg;
            if ((up === 'INVITADO' || up === 'SOLO VER') && cfg.tab === 'INVITADOS') return cfg;
        }
        if (storeUp) {
            for (let j = 0; j < USER_BRANCH_TABS.length; j++) {
                if (USER_BRANCH_TABS[j].erpStore.toUpperCase() === storeUp) return USER_BRANCH_TABS[j];
            }
        }
        return null;
    }

    function isManagerSessionUser(uOrPuesto) {
        if (!uOrPuesto) return false;
        if (typeof uOrPuesto === 'object' && (isEmailOrRoleAdmin(uOrPuesto) || isGuestUserObject(uOrPuesto))) return false;
        const rawPuesto = typeof uOrPuesto === 'object' ? (uOrPuesto.puesto || '') : String(uOrPuesto || '');
        const pNorm = String(rawPuesto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        if (/INVITAD|SOLO\s*VER|SOLO\s*LECTURA/.test(pNorm)) return false;
        return /GERENTE|\bSUB/.test(pNorm);
    }

    function normalizeQuoteErpStoreClient(rawStore, rawBranchTab) {
        const candidates = [rawStore, rawBranchTab];
        for (let c = 0; c < candidates.length; c++) {
            const s = String(candidates[c] || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .trim()
                .toUpperCase();
            if (!s) continue;
            for (let i = 0; i < USER_BRANCH_TABS.length; i++) {
                const cfg = USER_BRANCH_TABS[i];
                const cfgStore = String(cfg.erpStore || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
                const cfgTab = String(cfg.tab || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
                const cfgKey = String(cfg.branchKey || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
                const cfgLbl = String(cfg.label || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
                if (!cfg.isAdmin && !cfg.isGuest && (cfgStore === s || cfgTab === s || cfgKey === s || cfgLbl === s)) {
                    return cfgStore;
                }
            }
            if (s === 'COLOSIO' || s === 'COLOCIO') return 'CREATA LIVING COLOSIO';
            if (s === 'PLAYA') return 'CREATA LIVING PLAYA';
            if (s === 'PTC' || s === 'PUERTO CANCUN') return 'CREATA PUERTO CANCUN';
            if (s === 'CASA CREATA') return 'CASA CREATA BONAMPAK';
            if (s === 'PROYECTOS') return 'PROYECTOS ANIPA INTERIOR';
            return s;
        }
        return '';
    }

    function enrichAdvisorLocation(u) {
        if (!u || typeof u !== 'object') return u;
        const cfg = findBranchConfig(u.sheetTab || u.branchKey, u.erpStore);
        const guestFlag = !!(cfg && cfg.isGuest) || isGuestUserObject(u);
        if (guestFlag) {
            const customMax = Math.max(1, Math.min(50, Number(u.guestMaxPlaces) || MAX_GUEST_PLACES_PER_EMAIL));
            return Object.assign({}, u, {
                sheetTab: u.sheetTab || 'INVITADOS',
                isAdmin: false,
                isManager: false,
                isGuest: true,
                soloLectura: true,
                maxDiscountPct: 0,
                branchKey: 'INVITADOS',
                branchLabel: u.branchLabel || 'Invitado (Solo Ver)',
                erpStore: 'SOLO LECTURA',
                orderPrefix: 'INV',
                quoteType: 'SOLO_VER',
                isProyecto: false,
                mustChangeKey: !!u.mustChangeKey,
                serieLabel: 'SOLO VER · INVITADO (SIN COTIZAR NI DESCUENTOS)',
                guestSlotNum: Math.max(1, Math.min(customMax, Number(u.guestSlotNum) || 1)),
                guestActivePlaces: Math.max(1, Math.min(customMax, Number(u.guestActivePlaces) || 1)),
                guestMaxPlaces: customMax
            });
        }
        const adminFlag = isEmailOrRoleAdmin(u) || !!(cfg && cfg.isAdmin);
        const managerFlag = !adminFlag && (!!u.isManager || isManagerSessionUser(u));
        const resolvedStore = cleanStr(u.erpAdvisorBranch && adminFlag ? u.erpAdvisorBranch : '') ||
            cleanStr(u.erpStore) ||
            (cfg ? cfg.erpStore : '') ||
            'CREATA PUERTO CANCUN';
        const isProy = !adminFlag && (cfg ? !!cfg.isProyecto : (!!u.isProyecto || String(u.branchKey || u.sheetTab || '').toUpperCase() === 'PROYECTOS'));
        const prefix = getStoreFolioPrefix(resolvedStore, u.orderPrefix || (cfg ? cfg.orderPrefix : (isProy ? 'PRO' : 'PTC')));
        const parsedDisc = parseDiscountPctCell(u.maxDiscountPct);
        const enrichedObj = Object.assign({}, u, {
            isAdmin: adminFlag,
            isManager: managerFlag,
            isGuest: false,
            soloLectura: false,
            maxDiscountPct: parsedDisc !== null ? parsedDisc : (u.maxDiscountPct !== undefined ? u.maxDiscountPct : null),
            branchKey: adminFlag ? 'ADMIN' : (u.branchKey || (cfg ? cfg.branchKey : '')),
            branchLabel: u.branchLabel || (cfg ? cfg.label : (u.sheetTab || '')),
            erpStore: resolvedStore,
            orderPrefix: prefix,
            quoteType: adminFlag ? 'ADMINISTRATIVO' : (u.quoteType || (cfg ? cfg.quoteType : (isProy ? 'PROYECTO' : 'SUCURSAL'))),
            isProyecto: isProy,
            serieLabel: u.serieLabel || (cfg ? cfg.serieLabel : '')
        });
        if (Array.isArray(u.branchAdvisorEmails)) {
            enrichedObj.branchAdvisorEmails = u.branchAdvisorEmails
                .map(em => String(em || '').trim().toLowerCase())
                .filter(Boolean);
        }
        return enrichedObj;
    }

    const FIXED_QUOTE_CLIENT_MODE = 'PROSPECTO PROVISIONAL (SOLO NOMBRE - MODIFICABLE AL CERRAR)';
    const FIXED_QUOTE_CATEGORY_LABEL = 'COTIZACIONES [ID: 2]';

    let erpStoresCatalog = DEFAULT_ERP_STORES.slice();
    let erpAdvisorsCatalog = [];
    let activeAdvisorSession = loadAdvisorSession();
    let pendingAuthContext = null; // { email, inputKey, locations, switchingFromActive }
    let quoteDraftMeta = loadQuoteDraftMeta();
    let quoteSubmitInFlight = false;
    let currentNextOrderCode = '';
    let myRecentQuotesList = [];
    let newlyGeneratedQuoteHighlightKey = '';
    let lastSubmittedQuoteMeta = null;
    let pendingQuoteRetrySendToErp = null;
    let pendingPdfDownloadRetryOpts = null;
    let erpPdfDownloadInFlight = false;

    // Programa PC: bóveda de sesión compartida entre todas las ventanas/.exe (iniciar sesión 1 sola vez)
    const INV_SHARED_VAULT_KEYS = [
        'creata_inv_advisor_session_v1', 'creata_app4_pilot_session_v1',
        'creata_private_kevin_fotos_v1', 'creata_private_kevin_hist_v1',
        'creata_inv_presence_dev_v1'
    ];
    function getDesktopVaultBridge() {
        try {
            const b = (typeof getElectronNativeBridge === 'function') ? getElectronNativeBridge() : (window.creataNative || null);
            return (b && b.isDesktopApp) ? b : null;
        } catch (e) { return null; }
    }
    function hydrateInvFromDesktopVault() {
        const br = getDesktopVaultBridge();
        if (!br || typeof br.readSharedAuthSync !== 'function') return;
        try {
            const v = br.readSharedAuthSync();
            if (!v || v.explicitLogout || !v.items) return;
            INV_SHARED_VAULT_KEYS.forEach((k) => {
                const val = v.items[k];
                if (typeof val !== 'string' || !val) return;
                const existing = localStorage.getItem(k);
                if (!existing) {
                    localStorage.setItem(k, val);
                } else if (k === AUTH_SESSION_KEY) {
                    try {
                        const curObj = JSON.parse(existing);
                        const vaultObj = JSON.parse(val);
                        if (curObj && vaultObj && !cleanStr(curObj.authToken) && cleanStr(vaultObj.authToken)) {
                            const curMail = cleanStr(curObj.correo).toLowerCase().replace(/,/g, '.');
                            const vaultMail = cleanStr(vaultObj.correo).toLowerCase().replace(/,/g, '.');
                            if (curMail && vaultMail && curMail === vaultMail) {
                                curObj.authToken = cleanStr(vaultObj.authToken);
                                localStorage.setItem(k, JSON.stringify(curObj));
                            }
                        }
                    } catch (eMergeVault) {}
                }
            });
        } catch (e) {}
    }
    function pushInvToDesktopVault() {
        const br = getDesktopVaultBridge();
        if (!br || typeof br.writeSharedAuth !== 'function') return;
        try {
            const items = {};
            INV_SHARED_VAULT_KEYS.forEach((k) => { const val = localStorage.getItem(k); if (val) items[k] = val; });
            if (items['creata_inv_advisor_session_v1'] || items['creata_app4_pilot_session_v1']) br.writeSharedAuth(items);
        } catch (e) {}
    }

    function loadAdvisorSession() {
        hydrateInvFromDesktopVault();
        const siblingKeys = [
            'creata_app4_pilot_session_v1',
            'creata_private_kevin_fotos_v1',
            'creata_private_kevin_hist_v1'
        ];
        try {
            const raw = JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null');
            if (raw && typeof raw === 'object' && raw.correo && (raw.branchLabel || raw.sheetTab)) {
                const enriched = enrichAdvisorLocation(raw);
                if (Array.isArray(enriched.allLocations)) {
                    enriched.allLocations = enriched.allLocations.map(enrichAdvisorLocation);
                }
                // Si la sesión primaria viene sin authToken (ej. vault/PWA heredado), tomarlo de sesión hermana del mismo correo
                if (!cleanStr(enriched.authToken)) {
                    const targetEmail = cleanStr(enriched.correo).toLowerCase().replace(/,/g, '.');
                    for (let si = 0; si < siblingKeys.length; si++) {
                        try {
                            const sp = JSON.parse(localStorage.getItem(siblingKeys[si]) || 'null');
                            const cand = (sp && sp.invSession && typeof sp.invSession === 'object') ? sp.invSession : sp;
                            const sMail = cleanStr(cand && cand.correo).toLowerCase().replace(/,/g, '.');
                            const sTok = cleanStr((cand && cand.authToken) || (sp && sp.authToken));
                            if (sTok && (!sMail || sMail === targetEmail)) {
                                enriched.authToken = sTok;
                                try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(enriched)); } catch (eSaveTok) {}
                                break;
                            }
                        } catch (eSibTok) {}
                    }
                }
                return enriched;
            }
        } catch (e) {}
        // Respaldo multi-pestaña: reutilizar sesión válida creada desde CREATA App, Fotos o Historial
        for (let i = 0; i < siblingKeys.length; i++) {
            try {
                const parsed = JSON.parse(localStorage.getItem(siblingKeys[i]) || 'null');
                if (!parsed || typeof parsed !== 'object') continue;
                const candidate = (parsed.invSession && typeof parsed.invSession === 'object') ? parsed.invSession : parsed;
                const email = cleanStr(candidate.correo).toLowerCase();
                const tok = cleanStr(candidate.authToken || parsed.authToken);
                if (!email || !tok) continue;
                const hydrated = enrichAdvisorLocation(Object.assign({}, candidate, {
                    correo: email,
                    nombre: cleanStr(candidate.nombre || parsed.nombre || email),
                    sheetTab: cleanStr(candidate.sheetTab || parsed.sheetTab || 'CUENTAS ADMINISTRATIVAS'),
                    branchLabel: cleanStr(candidate.branchLabel || parsed.branchLabel || candidate.erpStore || candidate.sheetTab || 'CUENTAS ADMINISTRATIVAS'),
                    isAdmin: Boolean(candidate.isAdmin || parsed.isAdmin || email === 'kevin.reyna@grupoanipa.com'),
                    authToken: tok
                }));
                if (Array.isArray(hydrated.allLocations)) {
                    hydrated.allLocations = hydrated.allLocations.map(enrichAdvisorLocation);
                }
                try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(hydrated)); } catch (eSync) {}
                return hydrated;
            } catch (eSib) {}
        }
        return null;
    }

    function saveAdvisorSession(sess) {
        activeAdvisorSession = sess ? enrichAdvisorLocation(sess) : null;
        try {
            if (activeAdvisorSession) {
                localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(activeAdvisorSession));
                const emailNorm = cleanStr(activeAdvisorSession.correo).toLowerCase();
                const tok = cleanStr(activeAdvisorSession.authToken);
                if (tok && !activeAdvisorSession.isGuest && !activeAdvisorSession.mustChangeKey && (activeAdvisorSession.isAdmin || emailNorm === 'kevin.reyna@grupoanipa.com')) {
                    const adminSyncPayload = JSON.stringify({
                        correo: emailNorm,
                        nombre: cleanStr(activeAdvisorSession.nombre || emailNorm),
                        sheetTab: cleanStr(activeAdvisorSession.sheetTab || 'CUENTAS ADMINISTRATIVAS'),
                        isAdmin: true,
                        adminPermissions: activeAdvisorSession.adminPermissions || undefined,
                        authToken: tok,
                        verifiedAt: Date.now()
                    });
                    const adminSiblingKeys = [
                        'creata_private_kevin_fotos_v1',
                        'creata_private_kevin_hist_v1'
                    ];
                    for (let i = 0; i < adminSiblingKeys.length; i++) {
                        try { localStorage.setItem(adminSiblingKeys[i], adminSyncPayload); } catch (eAdm) {}
                    }
                    try {
                        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('creata_private_fotos_manual_lock');
                    } catch (eLock) {}
                }
            } else {
                localStorage.removeItem(AUTH_SESSION_KEY);
            }
            if (activeAdvisorSession) pushInvToDesktopVault();
            if (activeAdvisorSession && cleanStr(activeAdvisorSession.authToken) && !activeAdvisorSession.mustChangeKey) {
                if (typeof window.syncMcpCatalogPhotosLive === 'function') {
                    window.syncMcpCatalogPhotosLive(true).catch(function () { return false; });
                }
                if (typeof window.syncMcpTaxonomyAssetsLive === 'function') {
                    window.syncMcpTaxonomyAssetsLive(false).catch(function () { return false; });
                }
                if (typeof window.syncDatosGeneralReadonlyLive === 'function') {
                    window.syncDatosGeneralReadonlyLive(false).catch(function () { return false; });
                }
            }
        } catch (e) {}
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('storage', function (ev) {
            if (!ev || !ev.key) return;
            const authWatchKeys = [
                AUTH_SESSION_KEY,
                'creata_app4_pilot_session_v1',
                'creata_private_kevin_fotos_v1',
                'creata_private_kevin_hist_v1'
            ];
            if (authWatchKeys.indexOf(ev.key) === -1) return;
            if (!ev.newValue) return;
            const freshSess = loadAdvisorSession();
            if (!freshSess || freshSess.mustChangeKey) return;
            const prevEmail = cleanStr(activeAdvisorSession && activeAdvisorSession.correo).toLowerCase();
            const nextEmail = cleanStr(freshSess.correo).toLowerCase();
            const wasUnauthenticated = !activeAdvisorSession;
            activeAdvisorSession = freshSess;
            const modal = typeof document !== 'undefined' ? document.getElementById('authModal') : null;
            const modalWasOpen = Boolean(modal && modal.classList && modal.classList.contains('open'));
            if (wasUnauthenticated || modalWasOpen || prevEmail !== nextEmail) {
                if (modal && modal.classList) modal.classList.remove('open');
                if (typeof renderAdvisorHeaderBar === 'function') {
                    try { renderAdvisorHeaderBar(); } catch (eHdr) {}
                }
                if (typeof refreshGuestReadOnlyUIState === 'function') {
                    try { refreshGuestReadOnlyUIState(); } catch (eGst) {}
                }
                if (cleanStr(freshSess.authToken) && typeof window.syncMcpCatalogPhotosLive === 'function') {
                    window.syncMcpCatalogPhotosLive(true).catch(function () { return false; });
                }
                if (cleanStr(freshSess.authToken) && typeof window.syncMcpTaxonomyAssetsLive === 'function') {
                    window.syncMcpTaxonomyAssetsLive(true).catch(function () { return false; });
                }
            }
        });
    }

    function loadUpdatedKeysMap() {
        try {
            const obj = JSON.parse(localStorage.getItem(PENDING_KEYS_STORAGE) || '{}');
            return (obj && typeof obj === 'object') ? obj : {};
        } catch (e) {
            return {};
        }
    }

    function saveUpdatedKeysMap(mapObj) {
        try {
            if (!mapObj || !Object.keys(mapObj).length) {
                localStorage.removeItem(PENDING_KEYS_STORAGE);
            } else {
                localStorage.setItem(PENDING_KEYS_STORAGE, JSON.stringify(mapObj));
            }
        } catch (e) {}
    }

    function purgeLegacySyncedPendingKeys() {
        try {
            const raw = localStorage.getItem(PENDING_KEYS_STORAGE);
            if (!raw) return;
            const mapObj = JSON.parse(raw);
            if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) {
                localStorage.removeItem(PENDING_KEYS_STORAGE);
                return;
            }
            let changed = false;
            const keys = Object.keys(mapObj);
            for (let i = 0; i < keys.length; i++) {
                const em = keys[i];
                const entry = mapObj[em];
                if (!entry || typeof entry !== 'object' || entry.synced === true) {
                    delete mapObj[em];
                    changed = true;
                }
            }
            if (changed) {
                if (Object.keys(mapObj).length) {
                    localStorage.setItem(PENDING_KEYS_STORAGE, JSON.stringify(mapObj));
                } else {
                    localStorage.removeItem(PENDING_KEYS_STORAGE);
                }
            }
        } catch (e) {
            try { localStorage.removeItem(PENDING_KEYS_STORAGE); } catch (e2) {}
        }
    }

    function getDefaultDeliveryIsoDate() {
        const d = new Date();
        d.setDate(d.getDate() + 30);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return yyyy + '-' + mm + '-' + dd;
    }

    function isoDateToDMY(isoStr) {
        const s = cleanStr(isoStr);
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (m) return m[3] + '/' + m[2] + '/' + m[1];
        return s;
    }

    function createBlankQuoteMeta() {
        return {
            erpStore: '',
            erpAdvisorLabel: '',
            erpAdvisorId: '',
            clientMode: FIXED_QUOTE_CLIENT_MODE,
            categoryLabel: FIXED_QUOTE_CATEGORY_LABEL,
            clientName: '',
            clientPhone: '',
            clientEmail: '',
            erpClientId: 0,
            erpLeadId: 0,
            erpNoCliente: '',
            erpClientAddress: '',
            deliveryDateIso: getDefaultDeliveryIsoDate(),
            notes: '',
            extraDiscount: 0,
            editingQuoteId: '',
            editingFolio: ''
        };
    }

    function loadQuoteDraftMeta() {
        const fallback = createBlankQuoteMeta();
        try {
            const rawSaved = localStorage.getItem(QUOTE_META_STORAGE) || localStorage.getItem(QUOTE_META_STORAGE_ALT) || 'null';
            const saved = JSON.parse(rawSaved);
            if (saved && typeof saved === 'object') {
                return Object.assign(fallback, saved, {
                    clientMode: FIXED_QUOTE_CLIENT_MODE,
                    categoryLabel: FIXED_QUOTE_CATEGORY_LABEL,
                    deliveryDateIso: saved.deliveryDateIso || getDefaultDeliveryIsoDate()
                });
            }
        } catch (e) {}
        return fallback;
    }

    window.saveQuoteDraftMeta = function () {
        if (typeof isActiveQuoteCompleted === 'function' && isActiveQuoteCompleted()) return;
        const modeEl = document.getElementById('quoteClientModeSelect');
        const catEl = document.getElementById('quoteCategorySelect');
        const nameEl = document.getElementById('quoteClientNameInput');
        const phoneEl = document.getElementById('quoteClientPhoneInput');
        const emailEl = document.getElementById('quoteClientEmailInput');
        const dateEl = document.getElementById('quoteDeliveryDateInput');
        const notesEl = document.getElementById('quoteNotesInput');
        const extraEl = document.getElementById('quoteExtraDiscountInput');
        const adminStoreEl = document.getElementById('quoteAdminStoreSelect');
        const adminAdvEl = document.getElementById('quoteAdminAdvisorSelect');

        if (activeAdvisorSession) {
            if (isEffectiveAdminSession()) {
                if (adminStoreEl && adminStoreEl.value) {
                    quoteDraftMeta.erpStore = adminStoreEl.value;
                } else if (!quoteDraftMeta.erpStore) {
                    quoteDraftMeta.erpStore = activeAdvisorSession.erpStore || 'CEDIS';
                }
                if (adminAdvEl && adminAdvEl.value) {
                    const selOpt = adminAdvEl.options[adminAdvEl.selectedIndex];
                    quoteDraftMeta.erpAdvisorId = adminAdvEl.value;
                    quoteDraftMeta.erpAdvisorLabel = selOpt ? (selOpt.getAttribute('data-label') || selOpt.textContent || '') : '';
                } else if (!quoteDraftMeta.erpAdvisorId) {
                    quoteDraftMeta.erpAdvisorId = activeAdvisorSession.erpAdvisorId || '';
                    quoteDraftMeta.erpAdvisorLabel = activeAdvisorSession.erpAdvisorLabel || '';
                }
            } else {
                // Para asesores, gerentes y vista previa de Asesor de Kevin queda en la tienda activa
                quoteDraftMeta.erpStore = isKevinAdvisorPreviewActive()
                    ? getKevinAdvisorPreviewStore()
                    : (activeAdvisorSession.erpStore || '');
                quoteDraftMeta.erpAdvisorLabel = activeAdvisorSession.erpAdvisorLabel || '';
                quoteDraftMeta.erpAdvisorId = activeAdvisorSession.erpAdvisorId || '';
            }
        }
        if (modeEl) modeEl.value = FIXED_QUOTE_CLIENT_MODE;
        if (catEl) catEl.value = FIXED_QUOTE_CATEGORY_LABEL;
        quoteDraftMeta.clientMode = FIXED_QUOTE_CLIENT_MODE;
        quoteDraftMeta.categoryLabel = FIXED_QUOTE_CATEGORY_LABEL;
        if (nameEl) quoteDraftMeta.clientName = nameEl.value;
        if (phoneEl) quoteDraftMeta.clientPhone = phoneEl.value;
        if (emailEl) quoteDraftMeta.clientEmail = emailEl.value;
        if (dateEl && dateEl.value) quoteDraftMeta.deliveryDateIso = dateEl.value;
        if (notesEl) quoteDraftMeta.notes = notesEl.value;
        if (extraEl) quoteDraftMeta.extraDiscount = Math.max(0, Number(extraEl.value) || 0);

        try {
            const jsonMeta = JSON.stringify(quoteDraftMeta);
            localStorage.setItem(QUOTE_META_STORAGE, jsonMeta);
            localStorage.setItem(QUOTE_META_STORAGE_ALT, jsonMeta);
        } catch (e) {}
        if (typeof syncActiveQuoteDraftStorage === 'function') {
            syncActiveQuoteDraftStorage();
        }
    };

    function cleanKeyCellValue(val) {
        if (val === null || val === undefined) return '';
        if (typeof val === 'number') {
            return Number.isInteger(val) ? String(val) : String(Math.trunc(val));
        }
        let s = String(val).trim();
        if (/^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, '');
        return s;
    }

    function keysMatchNormalized(a, b) {
        const s1 = String(a || '').trim();
        const s2 = String(b || '').trim();
        if (!s1 || !s2) return false;
        if (s1 === s2) return true;
        const c1 = s1.replace(/\s+/g, '');
        const c2 = s2.replace(/\s+/g, '');
        return !!c1 && c1 === c2;
    }

    function normAdvisorTokens(txt) {
        const clean = String(txt || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/\bLUPITA\b/g, 'GUADALUPE')
            .replace(/\bDADVID\b/g, 'DAVID')
            .replace(/\bJOHANNA\b/g, 'JOHANA')
            .replace(/\bRODRIGUEZ\b/g, 'RODRIGEZ');
        const words = clean.match(/[A-Z]+/g) || [];
        const stop = { DE: 1, LA: 1, DEL: 1, LOS: 1, LAS: 1, Y: 1, PROYECTOS: 1, OUTLET: 1, ADMON: 1 };
        return words.filter(w => w.length >= 2 && !stop[w]);
    }

    function matchBestErpAdvisorClient(userName, targetErpStore, advisorsList) {
        const uToks = normAdvisorTokens(userName);
        if (!uToks.length || !Array.isArray(advisorsList) || !advisorsList.length) return null;
        const uSet = new Set(uToks);
        let best = null;
        let bestScore = -1;
        for (let i = 0; i < advisorsList.length; i++) {
            const a = advisorsList[i];
            const aToks = a.tokens || normAdvisorTokens((a.label || '').split('|')[0]);
            let overlap = 0;
            for (let j = 0; j < aToks.length; j++) {
                if (uSet.has(aToks[j])) overlap++;
            }
            if (overlap <= 0) continue;
            const sameStore = String(a.branch || '').toUpperCase() === String(targetErpStore || '').toUpperCase() ? 1 : 0;
            const ratio = overlap / Math.max(1, Math.min(uToks.length, aToks.length));
            const score = (sameStore * 100) + (overlap * 10) + ratio;
            if (score > bestScore) {
                bestScore = score;
                best = a;
            }
        }
        return best;
    }

    function extractErpIdFromLabel(label) {
        const m = String(label || '').match(/\[ID:\s*(\d+)\]/i) || String(label || '').match(/\bID[:\s#]*(\d{3,7})\b/i);
        return m ? m[1] : '';
    }

    const INV_OFFLINE_OUTBOX_KEY = 'creata_inv_offline_outbox_v1';
    const INV_ERP_CATALOG_CACHE_KEY = 'creata_inv_erp_cat_cache_v1';
    const INV_LPPT_CACHE_KEY = 'creata_inv_lppt_cache_v1';
    const INV_OFFLINE_QUEUEABLE_ACTIONS = {
        inv_log_event: 1,
        seg_action: 1
    };
    let invOfflineOutboxFlushInFlight = false;

    function enqueueInvOfflineOutbox(action, payloadObj) {
        if (!action || !INV_OFFLINE_QUEUEABLE_ACTIONS[action]) return;
        try {
            const raw = localStorage.getItem(INV_OFFLINE_OUTBOX_KEY);
            const list = raw ? JSON.parse(raw) : [];
            const arr = Array.isArray(list) ? list : [];
            arr.push({
                id: 'out_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
                ts: Date.now(),
                action: action,
                payload: Object.assign({}, payloadObj || {})
            });
            while (arr.length > 80) arr.shift();
            localStorage.setItem(INV_OFFLINE_OUTBOX_KEY, JSON.stringify(arr));
        } catch (e) {}
    }

    function readInvOfflineOutbox() {
        try {
            const raw = localStorage.getItem(INV_OFFLINE_OUTBOX_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function writeInvOfflineOutbox(arr) {
        try {
            if (Array.isArray(arr) && arr.length > 0) {
                localStorage.setItem(INV_OFFLINE_OUTBOX_KEY, JSON.stringify(arr));
            } else {
                localStorage.removeItem(INV_OFFLINE_OUTBOX_KEY);
            }
        } catch (e) {}
    }

    async function flushInvOfflineOutbox() {
        if (invOfflineOutboxFlushInFlight) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const arr = readInvOfflineOutbox();
        if (arr.length === 0) return;

        let normalizedIds = false;
        for (let k = 0; k < arr.length; k++) {
            if (arr[k] && !arr[k].id) {
                arr[k].id = 'out_leg_' + Date.now() + '_' + k + '_' + Math.random().toString(36).slice(2, 6);
                normalizedIds = true;
            }
        }
        if (normalizedIds) writeInvOfflineOutbox(arr);

        invOfflineOutboxFlushInFlight = true;
        try {
            for (let i = 0; i < arr.length; i++) {
                const entry = arr[i];
                if (!entry || !entry.action) {
                    if (entry && entry.id) {
                        writeInvOfflineOutbox(readInvOfflineOutbox().filter((it) => it && it.id !== entry.id));
                    }
                    continue;
                }
                const res = await callInvWebAppPost(entry.action, entry.payload || {}, 10000, true);
                if (!res || res.unavailable || res.rateLimited || res.retryable) {
                    break;
                }
                const liveAfter = readInvOfflineOutbox().filter((it) => it && it.id !== entry.id);
                writeInvOfflineOutbox(liveAfter);
            }
        } finally {
            invOfflineOutboxFlushInFlight = false;
        }
    }

    async function callInvWebAppPost(action, payloadObj, timeoutMs, skipOfflineQueue) {
        // P0-02: usar siempre CANONICAL_WEBAPP_URL para evitar desvío de credenciales/escrituras vía ?webapp= o localStorage
        const targetUrl = CANONICAL_WEBAPP_URL;
        if (!targetUrl) {
            if (!skipOfflineQueue) enqueueInvOfflineOutbox(action, payloadObj);
            return { ok: false, unavailable: true };
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 12000) : null;
        let res;
        try {
            const body = Object.assign({}, payloadObj || {}, creataClientMeta(action), { action: action });
            const resp = await fetch(targetUrl, {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(body),
                signal: controller ? controller.signal : undefined
            });
            if (!resp.ok) {
                res = { ok: false, unavailable: true, httpStatus: resp.status };
            } else {
                const json = await resp.json();
                if (json && !json.ok && /PIN de administrador|Acci[óo]n no reconocida/i.test(String(json.error || ''))) {
                    res = { ok: false, needsRedeploy: true, error: json.error };
                } else {
                    res = json || { ok: false, unavailable: true };
                }
            }
        } catch (err) {
            res = { ok: false, unavailable: true, error: err && err.message ? err.message : String(err) };
        } finally {
            if (timer) clearTimeout(timer);
        }

        if (res && res.unavailable && !skipOfflineQueue) {
            enqueueInvOfflineOutbox(action, payloadObj);
        }
        if (action === 'inv_upload_product_photo' && res && res.ok && typeof recordLocalUploadedPhotoNotification === 'function') {
            try { recordLocalUploadedPhotoNotification(payloadObj, res); } catch (ePhNotif) {}
        }
        return res;
    }

    // ------------------------------------------------------------------------
    // PRESENCIA EN TIEMPO REAL (#16) + FAB ÚNICO (#9) + NAVEGACIÓN IN-APP (#7, #10)
    // ------------------------------------------------------------------------
    const INV_PRESENCE_DEVICE_KEY = 'creata_inv_presence_dev_v1';
    let lastPresenceHeartbeatMs = 0;
    let activeInAppModule = 'home'; // 'home' | 'seguimiento' | 'historial'
    let invFabIsOpen = false;
    let pendingPostAuthModuleIntent = '';

    function getInvPresenceDeviceId() {
        try {
            let id = localStorage.getItem(INV_PRESENCE_DEVICE_KEY);
            if (!id) {
                id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
                localStorage.setItem(INV_PRESENCE_DEVICE_KEY, id);
            }
            return id;
        } catch (e) {
            return 'dev_mem_' + Math.random().toString(36).slice(2, 10);
        }
    }

    function getActiveSessionDeviceId(sessOpt) {
        const s = sessOpt || activeAdvisorSession;
        if (typeof isGuestSession === 'function' && isGuestSession(s)) {
            return getOrCreateClientDeviceId();
        }
        return getInvPresenceDeviceId();
    }

    let lastPresenceVistaSent = '';
    function currentPresenceVista() {
        return (activeInAppModule && activeInAppModule !== 'home') ? activeInAppModule : 'inventario';
    }

    const INV_SESSION_STARTED_AT_KEY = 'creata_inv_session_started_ms_v1';
    function getInvSessionStartedMs() {
        try {
            let v = Number(localStorage.getItem(INV_SESSION_STARTED_AT_KEY) || 0);
            if (!v || !isFinite(v)) {
                v = Date.now();
                localStorage.setItem(INV_SESSION_STARTED_AT_KEY, String(v));
            }
            return v;
        } catch (e) {
            return Date.now();
        }
    }

    function recoverStoredInvAuthToken(sessObj) {
        const s = sessObj || activeAdvisorSession;
        if (!s) return '';
        if (cleanStr(s.authToken)) return cleanStr(s.authToken);
        const targetEmail = cleanStr(s.correo).toLowerCase().replace(/,/g, '.');
        if (!targetEmail) return '';
        const candidateKeys = [
            AUTH_SESSION_KEY,
            'creata_app4_pilot_session_v1',
            'creata_private_kevin_fotos_v1',
            'creata_private_kevin_hist_v1'
        ];
        for (let i = 0; i < candidateKeys.length; i++) {
            try {
                const raw = localStorage.getItem(candidateKeys[i]);
                const obj = raw ? JSON.parse(raw) : null;
                const objMail = cleanStr(obj && obj.correo).toLowerCase().replace(/,/g, '.');
                const candTok = cleanStr((obj && obj.authToken) || (obj && obj.invSession && obj.invSession.authToken));
                if (obj && objMail === targetEmail && candTok) {
                    s.authToken = candTok;
                    return s.authToken;
                }
            } catch (e) {}
        }
        return '';
    }

    function readStoredInvAccessKeyFallback(sessObj) {
        const s = sessObj || activeAdvisorSession;
        if (!s) return '';
        if (cleanStr(s.accessKey)) return cleanStr(s.accessKey);
        const targetEmail = cleanStr(s.correo).toLowerCase().replace(/,/g, '.');
        if (!targetEmail) return '';
        const candidateKeys = [
            AUTH_SESSION_KEY,
            'creata_private_kevin_fotos_v1',
            'creata_private_kevin_hist_v1'
        ];
        for (let i = 0; i < candidateKeys.length; i++) {
            try {
                const raw = localStorage.getItem(candidateKeys[i]);
                const obj = raw ? JSON.parse(raw) : null;
                const objMail = cleanStr(obj && obj.correo).toLowerCase().replace(/,/g, '.');
                if (obj && objMail === targetEmail && cleanStr(obj.accessKey)) {
                    return cleanStr(obj.accessKey);
                }
            } catch (e) {}
        }
        try {
            const rawSaved = localStorage.getItem('creata_app4_saved_creds_v1');
            const savedObj = rawSaved ? JSON.parse(rawSaved) : null;
            if (savedObj && cleanStr(savedObj.e).toLowerCase().replace(/,/g, '.') === targetEmail && savedObj.p) {
                const decPw = cleanStr(decodeURIComponent(escape(atob(String(savedObj.p)))));
                if (decPw) return decPw;
            }
        } catch (eSaved) {}
        try {
            const pendingMap = loadUpdatedKeysMap();
            if (pendingMap && pendingMap[targetEmail] && cleanStr(pendingMap[targetEmail].newKey)) {
                return cleanStr(pendingMap[targetEmail].newKey);
            }
        } catch (e) {}
        if (targetEmail === 'kevin.reyna@grupoanipa.com' && typeof readKevinFotosAccessKeyFallback === 'function') {
            return readKevinFotosAccessKeyFallback();
        }
        return '';
    }

    function persistRenewedInvAuthToken(sessObj, newToken) {
        const tok = cleanStr(newToken);
        if (!tok) return;
        const s = sessObj || activeAdvisorSession;
        const targetEmail = cleanStr(s && s.correo).toLowerCase().replace(/,/g, '.');
        if (s) s.authToken = tok;
        if (activeAdvisorSession && (!targetEmail || cleanStr(activeAdvisorSession.correo).toLowerCase().replace(/,/g, '.') === targetEmail)) {
            activeAdvisorSession.authToken = tok;
            saveAdvisorSession(activeAdvisorSession);
        }
        if (!targetEmail) return;
        const syncKeys = [
            'creata_app4_pilot_session_v1',
            'creata_private_kevin_fotos_v1',
            'creata_private_kevin_hist_v1'
        ];
        for (let i = 0; i < syncKeys.length; i++) {
            try {
                const raw = localStorage.getItem(syncKeys[i]);
                if (!raw) continue;
                const obj = JSON.parse(raw);
                const objMail = cleanStr(obj && obj.correo).toLowerCase().replace(/,/g, '.');
                if (obj && objMail === targetEmail) {
                    obj.authToken = tok;
                    if (obj.invSession && typeof obj.invSession === 'object') {
                        obj.invSession.authToken = tok;
                    }
                    localStorage.setItem(syncKeys[i], JSON.stringify(obj));
                }
            } catch (e) {}
        }
    }

    let _invTokenRenewPromise = null;
    async function renewInvAuthTokenIfPossible(sessObj, forceMint) {
        const s = sessObj || activeAdvisorSession;
        if (!s || !cleanStr(s.correo)) return '';
        const currentTok = cleanStr(s.authToken);
        if (!forceMint) {
            const recovered = recoverStoredInvAuthToken(s);
            if (recovered) {
                persistRenewedInvAuthToken(s, recovered);
                return recovered;
            }
        } else {
            const targetEmail = cleanStr(s.correo).toLowerCase().replace(/,/g, '.');
            const candidateKeys = [
                AUTH_SESSION_KEY,
                'creata_private_kevin_fotos_v1',
                'creata_private_kevin_hist_v1'
            ];
            for (let i = 0; i < candidateKeys.length; i++) {
                try {
                    const raw = localStorage.getItem(candidateKeys[i]);
                    const obj = raw ? JSON.parse(raw) : null;
                    const objMail = cleanStr(obj && obj.correo).toLowerCase().replace(/,/g, '.');
                    const storedTok = obj && objMail === targetEmail ? cleanStr(obj.authToken) : '';
                    if (storedTok && storedTok !== currentTok) {
                        persistRenewedInvAuthToken(s, storedTok);
                        return storedTok;
                    }
                } catch (e) {}
            }
        }
        const fallbackKey = readStoredInvAccessKeyFallback(s);
        if (!fallbackKey) return '';
        if (_invTokenRenewPromise) return _invTokenRenewPromise;
        _invTokenRenewPromise = (async function () {
            try {
                const loginRes = await callInvWebAppPost('inv_login', {
                    email: cleanStr(s.correo),
                    accessKey: fallbackKey,
                    sheetTab: cleanStr(s.sheetTab)
                }, 12000, true);
                const freshTok = cleanStr(loginRes && (loginRes.authToken || (loginRes.user && loginRes.user.authToken)));
                if (freshTok) {
                    persistRenewedInvAuthToken(s, freshTok);
                    return freshTok;
                }
                return '';
            } catch (e) {
                return '';
            } finally {
                _invTokenRenewPromise = null;
            }
        })();
        return _invTokenRenewPromise;
    }

    async function callInvWebAppGetPresence(payloadObj, timeoutMs) {
        // P1-20: nunca enviar authToken ni accessKey por URL GET; usar siempre POST
        return callInvWebAppPost('inv_presence_list', payloadObj || {}, timeoutMs || 15000, true);
    }

    function sendInvPresenceHeartbeat(sessObj, forceNow, _isRetry) {
        const s = sessObj || activeAdvisorSession;
        if (!s || s.mustChangeKey || !s.correo) return;
        if (window.CreataGuard && (window.CreataGuard.blocked || window.CreataGuard.isBlocked)) return;
        const now = Date.now();
        const vista = currentPresenceVista();
        const vistaChanged = vista !== lastPresenceVistaSent;
        if (!forceNow && !vistaChanged && (now - lastPresenceHeartbeatMs) < 45000) return;
        if (!forceNow && typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

        const dispatchHeartbeat = async function () {
            let token = recoverStoredInvAuthToken(s);
            const fallbackKey = readStoredInvAccessKeyFallback(s);
            if (!token && fallbackKey) {
                token = await renewInvAuthTokenIfPossible(s, false);
            }
            if (!token && !fallbackKey) return;

            lastPresenceHeartbeatMs = Date.now();
            lastPresenceVistaSent = vista;
            const roleInfo = (typeof getAdvisorRoleInfo === 'function') ? getAdvisorRoleInfo(s) : {};
            const devLabel = (typeof getClientDeviceLabel === 'function') ? getClientDeviceLabel() : 'Navegador';
            const hbPayload = {
                authToken: token || '',
                advisorEmail: s.correo || '',
                correo: s.correo || '',
                nombre: s.nombre || s.correo || '',
                puesto: s.puesto || '',
                sheetTab: s.sheetTab || '',
                branchLabel: s.branchLabel || s.sheetTab || '',
                erpStore: s.erpStore || '',
                role: s.isGuest ? 'INVITADO' : (roleInfo.roleLabel || (isEffectiveAdminSession() ? 'ADMIN' : (s.isManager ? 'GERENTE' : 'ASESOR'))),
                isGuest: !!s.isGuest,
                isAdmin: isEffectiveAdminSession(),
                isManager: !!s.isManager,
                deviceId: getActiveSessionDeviceId(s),
                deviceLabel: devLabel,
                sessionStartedMs: getInvSessionStartedMs(),
                vista: vista,
                view: vista,
                page: 'inventario'
            };
            if (!token && fallbackKey) hbPayload.accessKey = fallbackKey;

            const hbRes = await callInvWebAppPost('inv_presence_heartbeat', hbPayload, 8000, true);
            if (hbRes && hbRes.renewedAuthToken) {
                persistRenewedInvAuthToken(s, hbRes.renewedAuthToken);
            }
            if (hbRes && hbRes.ok && activeAdvisorSession && !isGuestSession()) {
                let permsChanged = false;
                if (hbRes.adminPermissions && typeof hbRes.adminPermissions === 'object') {
                    const prevJson = JSON.stringify(activeAdvisorSession.adminPermissions || null);
                    const nextJson = JSON.stringify(hbRes.adminPermissions);
                    if (prevJson !== nextJson) {
                        activeAdvisorSession.adminPermissions = hbRes.adminPermissions;
                        permsChanged = true;
                    }
                }
                if (hbRes.userPermissions && typeof hbRes.userPermissions === 'object') {
                    const prevUserJson = JSON.stringify(activeAdvisorSession.userPermissions || null);
                    const nextUserJson = JSON.stringify(hbRes.userPermissions);
                    if (prevUserJson !== nextUserJson) {
                        activeAdvisorSession.userPermissions = hbRes.userPermissions;
                        permsChanged = true;
                    }
                }
                if (permsChanged) {
                    saveAdvisorSession(activeAdvisorSession);
                    renderAdvisorHeaderBar();
                    if (typeof renderSettingsRoleAndSections === 'function') renderSettingsRoleAndSections();
                }
            }
            if (hbRes && hbRes.sessionRevoked === true && typeof window.logoutAdvisorSession === 'function') {
                window.logoutAdvisorSession();
                return;
            }
            if (!_isRetry && hbRes && !hbRes.ok && !hbRes.unavailable && (hbRes.authRequired || !hbRes.error)) {
                const freshTok = await renewInvAuthTokenIfPossible(s, true);
                if (freshTok) {
                    lastPresenceHeartbeatMs = 0;
                    sendInvPresenceHeartbeat(s, true, true);
                }
            }
        };

        dispatchHeartbeat().catch(() => {});
    }

    function sendInvPresenceLogout(sessObj) {
        const s = sessObj;
        if (!s || !s.correo) return;
        callInvWebAppPost('inv_presence_logout', {
            authToken: s.authToken || '',
            correo: s.correo || '',
            sheetTab: s.sheetTab || '',
            deviceId: getActiveSessionDeviceId(s)
        }, 5000, true).catch(() => {});
    }

    window.closeFabMenu = function () {
        invFabIsOpen = false;
        const root = document.getElementById('invFabRoot');
        const menu = document.getElementById('invFabMenu');
        const toggle = document.getElementById('invFabToggleBtn');
        const backdrop = document.getElementById('invFabBackdrop');
        if (root) root.classList.remove('is-open');
        if (menu) menu.classList.add('hidden');
        if (backdrop) backdrop.classList.add('hidden');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
    };

    window.openFabMenu = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        if (typeof syncPwaInstallButtonState === 'function') syncPwaInstallButtonState();
        invFabIsOpen = true;
        const root = document.getElementById('invFabRoot');
        const menu = document.getElementById('invFabMenu');
        const toggle = document.getElementById('invFabToggleBtn');
        const backdrop = document.getElementById('invFabBackdrop');
        if (root) root.classList.add('is-open');
        if (menu) menu.classList.remove('hidden');
        if (backdrop) backdrop.classList.remove('hidden');
        if (toggle) toggle.setAttribute('aria-expanded', 'true');
        notifyInvBackStatePush('fab_menu');
    };

    window.toggleFabMenu = function () {
        if (invFabIsOpen) window.closeFabMenu();
        else window.openFabMenu();
    };

    function buildInAppModuleContext() {
        let s = activeAdvisorSession ? enrichAdvisorLocation(activeAdvisorSession) : null;
        if (s && isKevinAdvisorPreviewActive()) {
            const pStore = getKevinAdvisorPreviewStore();
            s = Object.assign({}, s, {
                isAdmin: false,
                isManager: false,
                is_master: false,
                es_admin: false,
                forceAdvisorPreview: true,
                puesto: 'ASESOR',
                erpStore: pStore,
                branchLabel: pStore,
                sheetTab: pStore,
                allLocations: [Object.assign({}, s, { isAdmin: false, isManager: false, erpStore: pStore, sheetTab: pStore })]
            });
        }
        return {
            session: s,
            apiUrl: (window.CREATA_CLOUD_CONFIG && window.CREATA_CLOUD_CONFIG.getApiUrl)
                ? (window.CREATA_CLOUD_CONFIG.getApiUrl() || CANONICAL_WEBAPP_URL)
                : CANONICAL_WEBAPP_URL,
            onClose: function () { window.closeInAppModules(); },
            onGoHome: function () { window.goHomeFromLogo(); },
            onBackStatePush: notifyInvBackStatePush,
            consumeCatalogPicks: function () { return (typeof window.consumeCatalogPicks === 'function') ? window.consumeCatalogPicks() : []; },
            catalogApi: async function (subAction, payload) {
                const tok = (typeof recoverStoredInvAuthToken === 'function') ? recoverStoredInvAuthToken(activeAdvisorSession) : '';
                const body = Object.assign({}, payload || {}, {
                    subAction: subAction,
                    authToken: tok || '',
                    advisorEmail: cleanStr(activeAdvisorSession && activeAdvisorSession.correo),
                    erpStore: cleanStr((s && (s.erpStore || s.branchLabel)) || '')
                });
                return callInvWebAppPost('inv_catalog_action', body, 15000, true);
            },
            getMaxDiscountPct: function () {
                return (typeof getMaxDiscountPct === 'function') ? getMaxDiscountPct() : 24;
            },
            getAdvisorRoleInfo: function () {
                return (typeof getAdvisorRoleInfo === 'function') ? getAdvisorRoleInfo() : { puesto: 'ASESOR', isAdmin: false, isManager: false, maxPct: 24 };
            },
            logCatalogError: function (eventName, detail, ref) {
                const ev = cleanStr(eventName) || 'CATALOGO_ERROR';
                const det = cleanStr(detail).slice(0, 400);
                const rf = cleanStr(ref) || 'CREAR_CATALOGO';
                try {
                    if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyFailure === 'function') {
                        window.CreataLiveAlerts.notifyFailure({
                            classification: 'FALLO DE CÓDIGO',
                            module: 'CREAR_CATALOGO',
                            event: ev,
                            status: '❌ ERROR',
                            ref: rf,
                            detail: det
                        });
                    }
                } catch (eAl) {}
                try {
                    const tok = (typeof recoverStoredInvAuthToken === 'function') ? recoverStoredInvAuthToken(activeAdvisorSession) : '';
                    if (typeof callInvWebAppPost === 'function') {
                        callInvWebAppPost('inv_log_event', {
                            classification: 'FALLO DE CÓDIGO',
                            module: 'CREAR_CATALOGO',
                            event: ev,
                            status: '❌ ERROR',
                            ref: rf,
                            detail: det,
                            authToken: tok || '',
                            advisorEmail: cleanStr(activeAdvisorSession && activeAdvisorSession.correo),
                            erpStore: cleanStr((s && (s.erpStore || s.branchLabel)) || '')
                        }, 10000, true).catch(function () {});
                    }
                } catch (eLog) {}
            },
            notifyCatalogCreated: function (info) {
                try {
                    if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyCatalogCreated === 'function') {
                        window.CreataLiveAlerts.notifyCatalogCreated(Object.assign({
                            advisorName: cleanStr(s && (s.nombre || s.correo)),
                            erpStore: cleanStr(s && (s.erpStore || s.branchLabel))
                        }, info || {}));
                    }
                } catch (eNotif) {}
            },
            createQuoteFromCatalogReply: function (opts) {
                if (typeof isGuestSession === 'function' && isGuestSession()) {
                    return { ok: false, error: 'Modo invitado no puede crear cotizaciones.' };
                }
                const o = opts || {};
                const reqItems = Array.isArray(o.items) ? o.items : [];
                if (!reqItems.length) {
                    return { ok: false, error: 'No se encontraron productos válidos en la respuesta del cliente.' };
                }
                const maxPct = (typeof getMaxDiscountPct === 'function') ? getMaxDiscountPct() : 24;
                const reqDisc = Math.max(0, Number(o.discountPct) || 0);
                const safeDisc = Math.min(maxPct, reqDisc);
                const wasClamped = reqDisc > maxPct;
                try {
                    if (typeof window.createNewQuoteDraft === 'function') {
                        window.createNewQuoteDraft(true);
                    }
                } catch (eDr) {}
                let addedCount = 0;
                const missingSkus = [];
                for (let i = 0; i < reqItems.length; i++) {
                    const row = reqItems[i] || {};
                    const sku = String(row.sku || '').trim().toUpperCase();
                    const qty = Math.max(1, Math.floor(Number(row.qty) || 1));
                    if (!sku) continue;
                    const invItem = (typeof bySkuMap !== 'undefined' && bySkuMap && bySkuMap.get) ? bySkuMap.get(sku) : null;
                    if (!invItem || (typeof isQuotableItem === 'function' && !isQuotableItem(invItem))) {
                        missingSkus.push(sku);
                        continue;
                    }
                    if (typeof window.addToCart === 'function') {
                        window.addToCart(sku, qty);
                        if (cart && cart[sku]) {
                            cart[sku].discountPct = safeDisc;
                        }
                        addedCount++;
                    }
                }
                if (!addedCount) {
                    return { ok: false, error: 'Los productos solicitados no están disponibles para cotizar actualmente.' };
                }
                if (typeof quoteDraftMeta === 'object' && quoteDraftMeta) {
                    if (cleanStr(o.clientName)) quoteDraftMeta.clientName = cleanStr(o.clientName);
                    if (cleanStr(o.clientPhone)) quoteDraftMeta.clientPhone = cleanStr(o.clientPhone).replace(/\D+/g, '').slice(0, 15);
                    const refNote = [
                        o.catalogId ? ('Desde catálogo ' + cleanStr(o.catalogId)) : '',
                        cleanStr(o.notes)
                    ].filter(Boolean).join(' · ');
                    if (refNote) quoteDraftMeta.notes = refNote.slice(0, 240);
                    quoteDraftMeta.extraDiscount = 0;
                }
                if (typeof saveCart === 'function') saveCart();
                if (typeof syncActiveQuoteDraftStorage === 'function') syncActiveQuoteDraftStorage();
                if (typeof window.closeInAppModules === 'function') window.closeInAppModules();
                if (typeof window.openCartModal === 'function') window.openCartModal();
                return {
                    ok: true,
                    addedCount: addedCount,
                    missingSkus: missingSkus,
                    appliedDiscount: safeDisc,
                    maxPct: maxPct,
                    wasClamped: wasClamped
                };
            },
            openCatalogForEditOrReply: function (opts) {
                if (typeof window.openInAppCrearCatalogo !== 'function') return false;
                window.openInAppCrearCatalogo(function (modApi) {
                    if (modApi && typeof modApi.loadExternalCatalogDraft === 'function') {
                        modApi.loadExternalCatalogDraft(opts || {});
                    }
                });
                return true;
            },
            clientApi: async function (action, payload) {
                const tok = (typeof recoverStoredInvAuthToken === 'function') ? recoverStoredInvAuthToken(activeAdvisorSession) : '';
                const body = Object.assign({}, payload || {}, {
                    authToken: tok || '',
                    sheetTab: cleanStr((s && s.sheetTab) || ''),
                    advisorEmail: cleanStr(activeAdvisorSession && activeAdvisorSession.correo),
                    erpStore: cleanStr((s && (s.erpStore || s.branchLabel)) || ''),
                    erpAdvisorId: cleanStr((s && s.erpAdvisorId) || '')
                });
                return callInvWebAppPost(action, body, 40000, true);
            },
            backNavManaged: Boolean(_invBackNav),
            getLiveInventorySnapshot: function () {
                const map = {};
                if (!Array.isArray(allItems)) return map;
                for (let i = 0; i < allItems.length; i++) {
                    const it = allItems[i];
                    if (!it || !it.s) continue;
                    const sku = String(it.s).trim().toUpperCase();
                    if (!sku) continue;
                    const st = Array.isArray(it.st) ? it.st : [];
                    map[sku] = {
                        sku: sku,
                        tipo: it.tp || '',
                        modelo: it.mo || '',
                        nombre: it.n || '',
                        fotoRaw: it.f || '',
                        cedis_bod: Number(st[1]) || 0,
                        cedis_pis: Number(st[2]) || 0,
                        casa_bod: Number(st[3]) || 0,
                        casa_pis: Number(st[4]) || 0,
                        ptc_bod: Number(st[5]) || 0,
                        ptc_pis: Number(st[6]) || 0,
                        col_bod: Number(st[7]) || 0,
                        col_pis: Number(st[8]) || 0,
                        pla_bod: Number(st[9]) || 0,
                        pla_pis: Number(st[10]) || 0,
                        out_bod: Number(it.out_bod !== undefined ? it.out_bod : st[11]) || 0,
                        out_pis: Number(it.out_pis !== undefined ? it.out_pis : st[12]) || 0,
                        precio: parsePriceNum(it.pr) || 0
                    };
                }
                return map;
            },
            getAdvisorStoreScopeInfo: function () {
                return (typeof resolveAdvisorStoreChipInfo === 'function') ? resolveAdvisorStoreChipInfo() : null;
            },
            getCotizadorStoreScope: function () {
                return (typeof activeStoreScope !== 'undefined' && activeStoreScope) ? String(activeStoreScope) : 'ALL';
            },
            getCatalogBuilderItems: function () {
                const list = [];
                if (!Array.isArray(allItems)) return list;
                const advisorScope = (typeof resolveAdvisorStoreChipInfo === 'function') ? resolveAdvisorStoreChipInfo() : null;
                const whLocs = (typeof getWarehouseLocationsList === 'function') ? getWarehouseLocationsList() : [];
                const locByKey = {};
                for (let li = 0; li < whLocs.length; li++) {
                    if (whLocs[li] && whLocs[li].key) locByKey[whLocs[li].key] = whLocs[li];
                }
                const sumLocIdx = function (stArr, locKey) {
                    const entry = locByKey[locKey];
                    if (!entry || !Array.isArray(entry.indices) || !entry.indices.length) return null;
                    let total = 0;
                    for (let idx = 0; idx < entry.indices.length; idx++) {
                        total += Number(stArr[entry.indices[idx]]) || 0;
                    }
                    return total;
                };
                const scopeSig = advisorScope ? String(advisorScope.sig || '') : '';
                for (let i = 0; i < allItems.length; i++) {
                    const it = allItems[i];
                    if (!it || !it.s) continue;
                    if (!it._avail || (typeof isQuotableItem === 'function' && !isQuotableItem(it))) continue;
                    const sku = String(it.s).trim().toUpperCase();
                    if (!sku) continue;
                    const st = Array.isArray(it.st) ? it.st : [];
                    const cedisBod = Number(st[1]) || 0;
                    const cedisPis = Number(st[2]) || 0;
                    const casaBod = Number(st[3]) || 0;
                    const casaPis = Number(st[4]) || 0;
                    const ptcBod = Number(st[5]) || 0;
                    const ptcPis = Number(st[6]) || 0;
                    const colBod = Number(st[7]) || 0;
                    const colPis = Number(st[8]) || 0;
                    const plaBod = Number(st[9]) || 0;
                    const plaPis = Number(st[10]) || 0;
                    const outBod = Number(it.out_bod !== undefined ? it.out_bod : st[11]) || 0;
                    const outPis = Number(it.out_pis !== undefined ? it.out_pis : st[12]) || 0;
                    const hasDynWh = whLocs.length > 0;
                    const cedisDyn = hasDynWh ? sumLocIdx(st, 'CEDIS') : null;
                    const casaDyn = hasDynWh ? sumLocIdx(st, 'CASA CREATA') : null;
                    const ptcDyn = hasDynWh ? sumLocIdx(st, 'PUERTO CANCUN') : null;
                    const colDyn = hasDynWh ? sumLocIdx(st, 'COLOSIO') : null;
                    const plaDyn = hasDynWh ? sumLocIdx(st, 'PLAYA') : null;
                    const cedisQtyVal = cedisDyn !== null ? cedisDyn : (cedisBod + cedisPis);
                    const casaQtyVal = casaDyn !== null ? casaDyn : (casaBod + casaPis);
                    const ptcQtyVal = ptcDyn !== null ? ptcDyn : (ptcBod + ptcPis);
                    const colQtyVal = colDyn !== null ? colDyn : (colBod + colPis + outBod + outPis);
                    const plaQtyVal = plaDyn !== null ? plaDyn : (plaBod + plaPis);
                    const outQtyVal = outBod + outPis;
                    const bpTotal = (typeof getBodegaPisoStock === 'function') ? (Number(getBodegaPisoStock(it)) || 0) : (cedisBod + cedisPis + casaBod + casaPis + ptcBod + ptcPis + colBod + colPis + plaBod + plaPis + outBod + outPis);
                    const bodegaQty = hasDynWh ? Math.max(0, bpTotal) : (cedisBod + casaBod + ptcBod + colBod + plaBod + outBod);
                    const pisoQty = hasDynWh ? 0 : (cedisPis + casaPis + ptcPis + colPis + plaPis + outPis);
                    const lpptQty = typeof getLpptStock === 'function' ? (Number(getLpptStock(it)) || 0) : 0;
                    const totalQty = bpTotal > 0 ? (bpTotal + lpptQty) : lpptQty;
                    const scopeQty = (advisorScope && typeof getItemStoreScopeStock === 'function')
                        ? (Number(getItemStoreScopeStock(it, advisorScope)) || 0)
                        : 0;
                    const chips = [];
                    if (hasDynWh) {
                        for (let wi = 0; wi < whLocs.length; wi++) {
                            const loc = whLocs[wi];
                            if (!loc || !loc.key) continue;
                            const qLoc = sumLocIdx(st, loc.key) || 0;
                            if (qLoc > 0) chips.push({ label: (loc.label || loc.key) + ': ' + qLoc, type: 'green' });
                        }
                    } else {
                        if (cedisBod > 0) chips.push({ label: 'Cedis Bd: ' + cedisBod, type: 'green' });
                        if (cedisPis > 0) chips.push({ label: 'Cedis Piso: ' + cedisPis, type: 'green' });
                        if (casaBod + casaPis > 0) chips.push({ label: 'C.Creata: ' + (casaBod + casaPis), type: 'green' });
                        if (ptcBod + ptcPis > 0) chips.push({ label: 'Ptc: ' + (ptcBod + ptcPis), type: 'green' });
                        if (colBod + colPis + outBod + outPis > 0) chips.push({ label: 'Col: ' + (colBod + colPis + outBod + outPis), type: 'green' });
                        if (plaBod + plaPis > 0) chips.push({ label: 'Pla: ' + (plaBod + plaPis), type: 'green' });
                    }
                    if (lpptQty > 0) chips.push({ label: 'Lppt: ' + lpptQty, type: 'amber' });

                    const imgUrl = typeof photoUrlForItem === 'function' ? (photoUrlForItem(it) || '') : '';
                    if (!imgUrl || /^data:image\/svg\+xml/i.test(imgUrl)) continue;
                    let swatchUrl = '';
                    let swatchWoodUrl = '';
                    try {
                        const swSet = (typeof resolveSwatchDisplaySet === 'function')
                            ? resolveSwatchDisplaySet(it, null, { suppressFabricPill: false })
                            : null;
                        if (swSet) {
                            if (swSet.combo && swSet.combo.url) {
                                swatchUrl = swSet.combo.url;
                            } else if (swSet.fabric || swSet.wood) {
                                swatchUrl = (swSet.fabric && swSet.fabric.url) || (swSet.wood && swSet.wood.url) || '';
                                if (swSet.fabric && swSet.fabric.url && swSet.wood && swSet.wood.url) {
                                    swatchWoodUrl = swSet.wood.url;
                                }
                            } else if (swSet.material && swSet.material.url) {
                                swatchUrl = swSet.material.url;
                            }
                        }
                    } catch (eSw) {}

                    list.push({
                        sku: sku,
                        name: cleanStr(it._singleTitle || it.n || it._groupTitle || it.mo || sku),
                        groupTitle: cleanStr(it._groupTitle || it._singleTitle || it.n || sku),
                        mainCategory: cleanStr(it._main || 'COMPLEMENTOS Y OFICINA'),
                        subCategory: cleanStr(it._cat || it.tp || 'MUEBLES'),
                        categoryLabel: cleanStr(it._cat || it._main || it.tp || 'MUEBLES'),
                        rawType: cleanStr(it.tp || ''),
                        model: cleanStr(it.mo || it._grpMo || '—'),
                        variantLabel: cleanStr(it.vr || ''),
                        measures: cleanStr(it.m || 'Por confirmar'),
                        fabric: cleanStr(it.tl || it.mt || 'ESTÁNDAR'),
                        rawFabric: cleanStr(it.tl || ''),
                        fabricColor: cleanStr(it.ct || it.cm || 'NATURAL'),
                        rawFabricColor: cleanStr(it.ct || ''),
                        wood: cleanStr(it.md || it.cm || it.mt || 'ESTÁNDAR'),
                        rawWood: cleanStr(it.md || ''),
                        woodColor: cleanStr(it.cm || ''),
                        materials: cleanStr(it.mt || ''),
                        provider: cleanStr(it.p || ''),
                        priceNum: parsePriceNum(it.pr) || 0,
                        priceFormatted: cleanStr(it.pr),
                        bodegaQty: bodegaQty,
                        pisoQty: pisoQty,
                        lpptQty: lpptQty,
                        cedisBod: cedisBod,
                        cedisPis: cedisPis,
                        cedisQty: cedisQtyVal,
                        casaQty: casaQtyVal,
                        ptcQty: ptcQtyVal,
                        colQty: colQtyVal,
                        plaQty: plaQtyVal,
                        outQty: outQtyVal,
                        scopeQty: scopeQty,
                        scopeSig: scopeSig,
                        qty: totalQty,
                        stockChips: chips,
                        image: imgUrl,
                        swatchImage: swatchUrl || imgUrl,
                        swatchWoodImage: swatchWoodUrl || ''
                    });
                }
                return list;
            }
        };
    }

    function unmountActiveModules() {
        try {
            if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.unmount === 'function') {
                window.CreataSeguimientoModule.unmount();
            }
        } catch (e) {}
        try {
            if (window.CreataHistorialModule && typeof window.CreataHistorialModule.unmount === 'function') {
                window.CreataHistorialModule.unmount();
            }
        } catch (e) {}
        try {
            if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.unmount === 'function') {
                window.CreataCrearCatalogoModule.unmount();
            }
        } catch (e) {}
    }

    window.closeInAppModules = function (opts) {
        const o = opts || {};
        const mainView = document.getElementById('invMainView');
        const segView = document.getElementById('inAppSeguimientoView');
        const histView = document.getElementById('inAppHistorialView');
        const catView = document.getElementById('inAppCrearCatalogoView');
        unmountActiveModules();
        if (segView) segView.classList.add('hidden');
        if (histView) histView.classList.add('hidden');
        if (catView) catView.classList.add('hidden');
        if (mainView) mainView.classList.remove('hidden');
        document.body.classList.remove('inv-module-open');
        activeInAppModule = 'home';
        const histBtn = document.getElementById('headerHistorialBtn');
        if (histBtn) histBtn.classList.remove('is-active');
        if (!o.skipCheckpoint && typeof scheduleSaveInvWorkspaceCheckpoint === 'function') {
            scheduleSaveInvWorkspaceCheckpoint();
        }
    };
    window.closeInAppModuleView = window.closeInAppModules;

    // ---- Selección "Catálogo": piezas marcadas desde el detalle para un nuevo catálogo ----
    const CATALOG_PICKS_KEY = 'creata_catalogo_picks_v1';
    function readCatalogPicks() {
        try {
            const a = JSON.parse(localStorage.getItem(CATALOG_PICKS_KEY) || '[]');
            return Array.isArray(a) ? a.map(function (x) { return String(x || '').trim().toUpperCase(); }).filter(Boolean) : [];
        } catch (e) { return []; }
    }
    function writeCatalogPicks(list) {
        try { localStorage.setItem(CATALOG_PICKS_KEY, JSON.stringify(list.slice(0, 500))); } catch (e) {}
    }
    window.syncDetailCatalogPickBtn = function (it) {
        const btn = document.getElementById('detCatalogPickBtn');
        if (!btn) return;
        const sess = activeAdvisorSession;
        const show = Boolean(sess && !sess.mustChangeKey && !(typeof isGuestSession === 'function' && isGuestSession()));
        btn.classList.toggle('hidden', !show);
        const sku = String((it && it.s) || (currentDetailItem && currentDetailItem.s) || '').trim().toUpperCase();
        const on = Boolean(sku) && readCatalogPicks().indexOf(sku) !== -1;
        btn.textContent = on ? 'Catálogo ✓' : 'Catálogo';
        btn.classList.toggle('is-on', on);
    };
    window.toggleCurrentDetailCatalogPick = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'crear_catalogo';
            openAuthModalForStartup();
            return;
        }
        if (!canAccessCrearCatalogo()) {
            window.openComingSoonCatalogModal();
            return;
        }
        if (!currentDetailItem || !currentDetailItem.s) return;
        const sku = String(currentDetailItem.s).trim().toUpperCase();
        const picks = readCatalogPicks();
        const idx = picks.indexOf(sku);
        if (idx === -1) picks.push(sku); else picks.splice(idx, 1);
        writeCatalogPicks(picks);
        window.syncDetailCatalogPickBtn(currentDetailItem);
        try { showToast(idx === -1 ? ('Agregado al catálogo (' + picks.length + ')') : ('Quitado del catálogo (' + picks.length + ')')); } catch (e) {}
    };
    window.consumeCatalogPicks = function () {
        const picks = readCatalogPicks();
        writeCatalogPicks([]);
        return picks;
    };

    window.closeComingSoonCatalogModal = function () {
        const m = document.getElementById('comingSoonCatalogModal');
        if (m) m.classList.remove('open');
    };

    window.openComingSoonCatalogModal = function () {
        window.closeFabMenu();
        const m = document.getElementById('comingSoonCatalogModal');
        if (m) {
            m.classList.add('open');
            notifyInvBackStatePush('coming_soon_catalog_modal');
        }
        try {
            if (_invBackNav && typeof _invBackNav.showToast === 'function') {
                _invBackNav.showToast('Próximamente');
            }
        } catch (e) {}
    };

    const _lazyModuleBundlePromises = {};
    const LAZY_MODULE_DEFAULT_PATHS = {
        seguimiento: './seguimiento-app.js',
        historial: './historial-app.js',
        crear_catalogo: './crear-catalogo-app.js'
    };

    function resolveLazyModuleBundleUrl(modKey) {
        try {
            if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
                const link = document.querySelector('link[rel="creata-lazy-module"][data-mod="' + modKey + '"]');
                if (link) {
                    const href = link.getAttribute('href');
                    if (href) return href;
                }
            }
        } catch (e) {}
        return LAZY_MODULE_DEFAULT_PATHS[modKey] || '';
    }

    function ensureInAppModuleBundle(modKey, globalProp, retryAttempt) {
        if (window[globalProp] && (typeof window[globalProp].mount === 'function' || typeof window[globalProp].openCatalogViewer === 'function')) {
            return Promise.resolve(window[globalProp]);
        }
        const url = resolveLazyModuleBundleUrl(modKey);
        if (!url || typeof document === 'undefined' || typeof document.createElement !== 'function') {
            return Promise.resolve(window[globalProp] || null);
        }
        if (_lazyModuleBundlePromises[modKey]) {
            return _lazyModuleBundlePromises[modKey];
        }
        const attempt = Number(retryAttempt || 0);
        const p = new Promise(function (resolve, reject) {
            const sc = document.createElement('script');
            let settled = false;
            const timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (eRm) {}
                reject(new Error('timeout'));
            }, 20000);
            sc.async = true;
            sc.src = attempt > 0 ? (url + (url.indexOf('?') !== -1 ? '&' : '?') + 'retry=' + Date.now()) : url;
            sc.onload = function () {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(window[globalProp] || null);
            };
            sc.onerror = function () {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (eRm2) {}
                reject(new Error('load_error'));
            };
            (document.body || document.head || document.documentElement).appendChild(sc);
        }).catch(function () {
            delete _lazyModuleBundlePromises[modKey];
            if (attempt < 1) {
                return ensureInAppModuleBundle(modKey, globalProp, attempt + 1);
            }
            return null;
        });
        _lazyModuleBundlePromises[modKey] = p;
        return p;
    }
    try { window.ensureCreataLazyModule = ensureInAppModuleBundle; } catch (eLazyExp) {}

    (function preloadRequestedLazyModuleAtBoot() {
        try {
            const sp = new URLSearchParams(window.location.search || '');
            const req = String(sp.get('openModule') || sp.get('module') || '').trim().toLowerCase();
            if (req === 'seguimiento') ensureInAppModuleBundle('seguimiento', 'CreataSeguimientoModule', 0);
            else if (req === 'historial') ensureInAppModuleBundle('historial', 'CreataHistorialModule', 0);
            else if (req === 'crear_catalogo' || req === 'catalogo') ensureInAppModuleBundle('crear_catalogo', 'CreataCrearCatalogoModule', 0);
        } catch (eBootLazy) {}
    })();

    function mountInAppModuleWhenReady(modKey, globalProp, rootEl, loadingLabel, onMountedCb) {
        const mountIfStillActive = function () {
            if (activeInAppModule !== modKey || !rootEl) return true;
            const modApi = window[globalProp];
            if (modApi && typeof modApi.mount === 'function') {
                modApi.mount(rootEl, buildInAppModuleContext());
                if (typeof onMountedCb === 'function') {
                    try { onMountedCb(modApi); } catch (eCb) {}
                }
                return true;
            }
            return false;
        };
        if (mountIfStillActive()) return;
        rootEl.innerHTML = '<div style="padding:24px;text-align:center;font-size:11px;font-weight:700;">' + loadingLabel + '</div>';
        if (LAZY_MODULE_DEFAULT_PATHS[modKey]) {
            ensureInAppModuleBundle(modKey, globalProp, 0).then(function () {
                if (!mountIfStillActive() && activeInAppModule === modKey && rootEl) {
                    rootEl.innerHTML = '<div style="padding:24px;text-align:center;font-size:11px;font-weight:700;">No se pudo cargar el módulo. Verifica tu conexión.</div>';
                }
            });
            return;
        }
        let attempts = 0;
        const tryMount = function () {
            if (mountIfStillActive()) return;
            if (++attempts <= 120) {
                setTimeout(tryMount, 50);
            }
        };
        setTimeout(tryMount, 50);
    }

    window.openInAppSeguimiento = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'seguimiento';
            openAuthModalForStartup();
            return;
        }
        if (isGuestSession()) return;
        window.closeFabMenu();
        closeProductDetail();
        closeCartModal();
        if (typeof window.closePriceCalculatorModal === 'function') window.closePriceCalculatorModal();
        if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal();
        window.closeComingSoonCatalogModal();

        const mainView = document.getElementById('invMainView');
        const segView = document.getElementById('inAppSeguimientoView');
        const histView = document.getElementById('inAppHistorialView');
        const catView = document.getElementById('inAppCrearCatalogoView');
        const segRoot = document.getElementById('inAppSeguimientoRoot');
        if (!segView || !segRoot) return;

        try {
            if (window.CreataHistorialModule && typeof window.CreataHistorialModule.unmount === 'function') {
                window.CreataHistorialModule.unmount();
            }
        } catch (e) {}
        try {
            if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.unmount === 'function') {
                window.CreataCrearCatalogoModule.unmount();
            }
        } catch (e) {}
        if (histView) histView.classList.add('hidden');
        if (catView) catView.classList.add('hidden');
        if (mainView) mainView.classList.add('hidden');
        segView.classList.remove('hidden');
        document.body.classList.add('inv-module-open');
        activeInAppModule = 'seguimiento';

        mountInAppModuleWhenReady('seguimiento', 'CreataSeguimientoModule', segRoot, 'Cargando Seguimiento...');
        if (!invWorkspaceRestoring) notifyInvBackStatePush('seguimiento_module');
        window.scrollTo({ top: 0, behavior: 'auto' });
        sendInvPresenceHeartbeat(activeAdvisorSession, false);
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') scheduleSaveInvWorkspaceCheckpoint();
    };

    window.openInAppHistorial = function () {
        const onMountedOpt = arguments[0];
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'historial';
            openAuthModalForStartup();
            return;
        }
        if (isGuestSession() || !isEffectiveAdminSession() || !hasAdminPerm('historial')) return;
        window.closeFabMenu();
        closeProductDetail();
        closeCartModal();
        if (typeof window.closePriceCalculatorModal === 'function') window.closePriceCalculatorModal();
        if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal();
        window.closeComingSoonCatalogModal();

        const mainView = document.getElementById('invMainView');
        const segView = document.getElementById('inAppSeguimientoView');
        const histView = document.getElementById('inAppHistorialView');
        const catView = document.getElementById('inAppCrearCatalogoView');
        const histRoot = document.getElementById('inAppHistorialRoot');
        if (!histView || !histRoot) return;

        try {
            if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.unmount === 'function') {
                window.CreataSeguimientoModule.unmount();
            }
        } catch (e) {}
        try {
            if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.unmount === 'function') {
                window.CreataCrearCatalogoModule.unmount();
            }
        } catch (e) {}
        if (segView) segView.classList.add('hidden');
        if (catView) catView.classList.add('hidden');
        if (mainView) mainView.classList.add('hidden');
        histView.classList.remove('hidden');
        document.body.classList.add('inv-module-open');
        activeInAppModule = 'historial';

        mountInAppModuleWhenReady('historial', 'CreataHistorialModule', histRoot, 'Cargando Historial...', onMountedOpt);
        if (!invWorkspaceRestoring) notifyInvBackStatePush('historial_module');
        window.scrollTo({ top: 0, behavior: 'auto' });
        sendInvPresenceHeartbeat(activeAdvisorSession, false);
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') scheduleSaveInvWorkspaceCheckpoint();
    };

    window.openInAppCrearCatalogo = function (onMountedOpt) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'crear_catalogo';
            openAuthModalForStartup();
            return;
        }
        if (!canAccessCrearCatalogo()) {
            window.openComingSoonCatalogModal();
            return;
        }
        window.closeFabMenu();
        closeProductDetail();
        closeCartModal();
        if (typeof window.closePriceCalculatorModal === 'function') window.closePriceCalculatorModal();
        if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal();
        window.closeComingSoonCatalogModal();

        const mainView = document.getElementById('invMainView');
        const segView = document.getElementById('inAppSeguimientoView');
        const histView = document.getElementById('inAppHistorialView');
        const catView = document.getElementById('inAppCrearCatalogoView');
        const catRoot = document.getElementById('inAppCrearCatalogoRoot');
        if (!catView || !catRoot) return;

        try {
            if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.unmount === 'function') {
                window.CreataSeguimientoModule.unmount();
            }
        } catch (e) {}
        try {
            if (window.CreataHistorialModule && typeof window.CreataHistorialModule.unmount === 'function') {
                window.CreataHistorialModule.unmount();
            }
        } catch (e) {}

        if (segView) segView.classList.add('hidden');
        if (histView) histView.classList.add('hidden');
        if (mainView) mainView.classList.add('hidden');
        catView.classList.remove('hidden');
        document.body.classList.add('inv-module-open');
        activeInAppModule = 'crear_catalogo';

        mountInAppModuleWhenReady('crear_catalogo', 'CreataCrearCatalogoModule', catRoot, 'Cargando Crear catálogo...', onMountedOpt);
        if (!invWorkspaceRestoring) notifyInvBackStatePush('crear_catalogo_module');
        window.scrollTo({ top: 0, behavior: 'auto' });
        sendInvPresenceHeartbeat(activeAdvisorSession, false);
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') scheduleSaveInvWorkspaceCheckpoint();
    };

    window.handleCreateCatalogFabClick = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'crear_catalogo';
            openAuthModalForStartup();
            return;
        }
        if (!canAccessCrearCatalogo()) {
            window.openComingSoonCatalogModal();
            return;
        }
        window.openInAppCrearCatalogo();
    };

    window.openInAppPdfTracking = function (groupHintOpt) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            pendingPostAuthModuleIntent = 'pdf_tracking';
            openAuthModalForStartup();
            return;
        }
        if (!canAccessCrearCatalogo()) {
            window.openComingSoonCatalogModal();
            return;
        }
        if (typeof window.closeInvNotificationsModal === 'function') {
            window.closeInvNotificationsModal();
        }
        const hint = groupHintOpt || '';
        window.openInAppCrearCatalogo(function (modApi) {
            if (modApi && typeof modApi.openTrackingModal === 'function') {
                modApi.openTrackingModal(hint);
            }
        });
    };

    window.openInAppModule = function (moduleName) {
        if (moduleName === 'seguimiento') window.openInAppSeguimiento();
        else if (moduleName === 'historial') window.openInAppHistorial();
        else if (moduleName === 'crear_catalogo') window.openInAppCrearCatalogo();
        else if (moduleName === 'pdf_tracking') window.openInAppPdfTracking();
        else window.closeInAppModules();
    };

    window.goHomeFromLogo = function () {
        window.closeFabMenu();
        closeProductDetail();
        closeCartModal();
        if (typeof window.closeInvNotificationsModal === 'function') window.closeInvNotificationsModal();
        if (typeof window.closeCatalogFilterModal === 'function') window.closeCatalogFilterModal();
        if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal();
        if (typeof window.closeBarcodeScanner === 'function') window.closeBarcodeScanner();
        window.closeInAppModules({ skipCheckpoint: true });
        activeCategory = 'ALL';
        activeSubCategory = 'ALL';
        if (typeof resetNonCategoryAdvancedStateVars === 'function') resetNonCategoryAdvancedStateVars();
        const inp = document.getElementById('invSearchInput');
        if (inp) inp.value = '';
        _invPrevSearchNonEmpty = false;
        if (searchDebounceTimer) {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = null;
        }
        applyFilter('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        sendInvPresenceHeartbeat(activeAdvisorSession, false);
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') scheduleSaveInvWorkspaceCheckpoint();
    };
    window.goToHomeView = window.goHomeFromLogo;

    function readAndConsumeOpenModuleIntent() {
        let intent = '';
        try {
            const params = new URLSearchParams(window.location.search || '');
            const qMod = cleanStr(params.get('openModule') || params.get('module')).toLowerCase();
            if (qMod === 'seguimiento' || qMod === 'historial') intent = qMod;
        } catch (e) {}
        if (!intent) {
            try {
                const stored = cleanStr(sessionStorage.getItem('creata_open_module')).toLowerCase();
                if (stored === 'seguimiento' || stored === 'historial') intent = stored;
            } catch (e) {}
        }
        try { sessionStorage.removeItem('creata_open_module'); } catch (e) {}
        try {
            const lRaw = localStorage.getItem('creata_open_module');
            localStorage.removeItem('creata_open_module');
            if (!intent && lRaw) {
                let mod = '';
                if (String(lRaw).charAt(0) === '{') {
                    const parsed = JSON.parse(lRaw);
                    const ts = Number(parsed && parsed.ts) || 0;
                    if (parsed && parsed.module && (!ts || (Date.now() - ts) <= 30000)) {
                        mod = cleanStr(parsed.module).toLowerCase();
                    }
                }
                if (mod === 'seguimiento' || mod === 'historial') intent = mod;
            }
        } catch (e) {}
        if (intent && window.history && typeof window.history.replaceState === 'function') {
            try {
                const u = new URL(window.location.href);
                if (u.searchParams.has('openModule') || u.searchParams.has('module')) {
                    u.searchParams.delete('openModule');
                    u.searchParams.delete('module');
                    window.history.replaceState(window.history.state || {}, '', u.pathname + (u.search || '') + (u.hash || ''));
                }
            } catch (e) {}
        }
        return intent;
    }

    window.openInAppHistorialUsers = function () {
        if (typeof window.closeInitialQuestionModal === 'function') window.closeInitialQuestionModal();
        if (typeof window.closeSettingsModal === 'function') window.closeSettingsModal();
        window.openInAppHistorial(function (modApi) {
            if (modApi && typeof modApi.selectTab === 'function') {
                modApi.selectTab('users');
            }
        });
    };

    function applyPostAuthRestoreFlow() {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        const intent = pendingPostAuthModuleIntent || readAndConsumeOpenModuleIntent();
        pendingPostAuthModuleIntent = '';
        if (intent === 'seguimiento' && !isGuestSession()) {
            window.openInAppSeguimiento();
            if (typeof window.maybeTriggerStartupInitialQuestion === 'function') window.maybeTriggerStartupInitialQuestion();
            return;
        }
        if (intent === 'historial' && !isGuestSession()) {
            window.openInAppHistorial();
            if (typeof window.maybeTriggerStartupInitialQuestion === 'function') window.maybeTriggerStartupInitialQuestion();
            return;
        }
        if (intent === 'crear_catalogo' && !isGuestSession()) {
            window.handleCreateCatalogFabClick();
            if (typeof window.maybeTriggerStartupInitialQuestion === 'function') window.maybeTriggerStartupInitialQuestion();
            return;
        }
        if (intent === 'pdf_tracking' && !isGuestSession()) {
            window.openInAppPdfTracking();
            if (typeof window.maybeTriggerStartupInitialQuestion === 'function') window.maybeTriggerStartupInitialQuestion();
            return;
        }
        if (typeof restoreInvWorkspaceCheckpoint === 'function') {
            restoreInvWorkspaceCheckpoint();
        }
        if (typeof window.maybeTriggerStartupInitialQuestion === 'function') {
            window.maybeTriggerStartupInitialQuestion();
        }
    }

    // ------------------------------------------------------------------------
    // BITÁCORA EXCLUSIVA EN HOJA "HISTORIAL": FALLOS DE CÓDIGO Y MOVIMIENTOS
    // ------------------------------------------------------------------------
    const FOTOS_NUEVAS_CARGADO_FOLDER_ID = '1rPFbjvovC5fSDPHS29yYpbLwM90c-5L9';
    const SUBIDA_DE_FOTOS_FOLDER_ID = '1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ';
    const FOTOS_NUEVAS_CARGADO_SHEET = 'FOTOS NUEVAS CARGADO';
    const historySentSignatures = new Map();
    let historyEventsSentCount = 0;

    function reportSystemHistoryEvent(opts) {
        try {
            if (!opts || historyEventsSentCount >= 20) return;
            const sig = [
                cleanStr(opts.classification),
                cleanStr(opts.module),
                cleanStr(opts.event),
                cleanStr(opts.ref),
                cleanStr(opts.detail).slice(0, 120)
            ].join('|');
            const now = Date.now();
            const prevTs = historySentSignatures.get(sig) || 0;
            if (now - prevTs < 300000) return; // Evitar duplicados en ventana de 5 min
            historySentSignatures.set(sig, now);
            historyEventsSentCount++;

            const sess = activeAdvisorSession;
            const userStr = cleanStr(opts.user) ||
                (sess ? ((sess.nombre ? (sess.nombre + ' (' + sess.correo + ')') : sess.correo)) : 'Visitante / Sin sesión');
            const branchStr = cleanStr(opts.branch) ||
                (sess ? (sess.erpStore || sess.branchLabel || sess.sheetTab || '') : '');

            const classClean = cleanStr(opts.classification) || 'FALLO DE CÓDIGO';
            const modClean = cleanStr(opts.module) || 'inventario-app.js';
            const evClean = cleanStr(opts.event) || 'EVENTO SISTEMA';
            const stClean = cleanStr(opts.status) || '⚠️ ALERTA';
            const refClean = cleanStr(opts.ref) || '';
            const detClean = cleanStr(opts.detail) || '';

            callInvWebAppPost('inv_log_event', {
                authToken: (sess && sess.authToken) || '',
                classification: classClean,
                module: modClean,
                event: evClean,
                status: stClean,
                user: userStr,
                branch: branchStr,
                ref: refClean,
                detail: detClean,
                analysis: cleanStr(opts.analysis) || ''
            }, 9000).catch(() => {});

            if (/FALLO/i.test(classClean) && !/CORREGIDO/i.test(stClean)) {
                if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyFailure === 'function') {
                    window.CreataLiveAlerts.notifyFailure({
                        classification: classClean,
                        status: stClean,
                        module: modClean,
                        event: evClean,
                        ref: refClean,
                        detail: detClean,
                        user: userStr,
                        branch: branchStr
                    });
                }
            }
        } catch (eHist) {}
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('error', function (ev) {
            try {
                const msg = cleanStr(ev && ev.message);
                if (!msg || /ResizeObserver loop/i.test(msg)) return;
                if (/^Script error\.?$/i.test(msg) && !cleanStr(ev && ev.filename) && !(ev && ev.lineno) && !(ev && ev.error)) return;
                const fileStr = cleanStr(ev && ev.filename).split('/').pop() || 'inventario.html';
                const loc = (ev && ev.lineno) ? (fileStr + ':' + ev.lineno + (ev.colno ? (':' + ev.colno) : '')) : fileStr;
                reportSystemHistoryEvent({
                    classification: 'FALLO DE CÓDIGO',
                    module: 'JS Cliente · ' + loc,
                    event: 'ERROR DE EJECUCIÓN JAVASCRIPT',
                    status: '❌ ERROR',
                    ref: (currentDetailItem && currentDetailItem.s) ? currentDetailItem.s : '',
                    detail: msg,
                    analysis: cleanStr(ev && ev.error && ev.error.stack) || ('Excepción capturada en ventana (' + loc + ').')
                });
            } catch (e) {}
        });

        window.addEventListener('unhandledrejection', function (ev) {
            try {
                const r = ev ? ev.reason : null;
                const msg = cleanStr((r && r.message) ? r.message : r);
                if (
                    !msg ||
                    /AbortError|The user aborted a request|The operation was aborted|signal is aborted|play\(\)\s*request\s*was\s*interrupted|writeText.*Clipboard|Document is not focused|not allowed by the user agent/i.test(msg)
                ) return;
                reportSystemHistoryEvent({
                    classification: 'FALLO DE CÓDIGO',
                    module: 'JS Cliente · Promise',
                    event: 'PROMESA NO CONTROLADA (UNHANDLED REJECTION)',
                    status: '❌ ERROR',
                    ref: (currentDetailItem && currentDetailItem.s) ? currentDetailItem.s : '',
                    detail: msg,
                    analysis: cleanStr(r && r.stack) || 'Promesa asíncrona rechazada sin bloque catch.'
                });
            } catch (e) {}
        });
    }

    async function fetchSheetCsvRows(sheetName, extraParams) {
        if (!META.sheetId) return null;
        if (String(sheetName) === '1') {
            try {
                const exportUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(META.sheetId) +
                    '/export?format=csv&gid=620514545&_t=' + Date.now();
                const expResp = await fetch(exportUrl, { cache: 'no-store' });
                if (expResp.ok) {
                    const expTxt = await expResp.text();
                    if (expTxt && !expTxt.trim().startsWith('<!DOCTYPE') && !expTxt.trim().startsWith('<html')) {
                        const allRows = parseCsvText(expTxt);
                        if (Array.isArray(allRows) && allRows.length > 1) {
                            return allRows.slice(1);
                        }
                    }
                }
            } catch (eExp) {}
        }
        const url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(META.sheetId) +
            '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent(sheetName) +
            (extraParams ? ('&' + extraParams) : '') + '&_t=' + Date.now();
        try {
            const resp = await fetch(url, { cache: 'no-store' });
            if (!resp.ok) return null;
            const txt = await resp.text();
            if (!txt || txt.trim().startsWith('<!DOCTYPE') || txt.trim().startsWith('<html')) return null;
            return parseCsvText(txt);
        } catch (e) {
            return null;
        }
    }

    let lastErpCatalogSyncMs = 0;

    function restoreErpCatalogFromLocalCache() {
        try {
            const raw = localStorage.getItem(INV_ERP_CATALOG_CACHE_KEY);
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return false;
            if (Array.isArray(data.stores) && data.stores.length > 0 && erpStoresCatalog.length <= DEFAULT_ERP_STORES.length) {
                erpStoresCatalog = data.stores;
            }
            if (Array.isArray(data.advisors) && data.advisors.length > 0 && erpAdvisorsCatalog.length === 0) {
                erpAdvisorsCatalog = data.advisors.map(a => ({
                    label: a.label || '',
                    branch: a.branch || '',
                    id: a.id || '',
                    tokens: Array.isArray(a.tokens) ? a.tokens : normAdvisorTokens(String(a.label || '').split('|')[0])
                }));
            }
            if (Array.isArray(data.prices) && data.prices.length > 0 && liveErpPricesBySku.size === 0) {
                liveErpPricesBySku = new Map(data.prices);
            }
            if (Array.isArray(data.catalog) && data.catalog.length > 0 && liveErpCatalogBySku.size === 0) {
                liveErpCatalogBySku = new Map(data.catalog);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    async function loadErpCatalogLiveFromSheet() {
        restoreErpCatalogFromLocalCache();
        const [rows, h1Rows] = await Promise.all([
            fetchSheetCsvRows('plantilla', 'range=AA2:AH5500'),
            fetchSheetCsvRows('1', 'range=A2:D9500').catch(() => null)
        ]);
        const stores = DEFAULT_ERP_STORES.slice();
        const advisors = [];
        const nextPrices = new Map();
        const nextErpCatalog = new Map();

        if (Array.isArray(rows)) {
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i] || [];
                const st = cleanStr(r[0]);
                if (st && stores.indexOf(st) === -1) stores.push(st);
                const label = cleanStr(r[1]);
                const branch = cleanStr(r[2]);
                if (branch && stores.indexOf(branch) === -1) stores.push(branch);
                const idVal = cleanKeyCellValue(r[3]) || extractErpIdFromLabel(label);
                if (label && label.toUpperCase() !== 'ASESOR_ERP_ETIQUETA') {
                    advisors.push({
                        label: label,
                        branch: branch,
                        id: idVal,
                        tokens: normAdvisorTokens(label.split('|')[0])
                    });
                }
                const erpSku = cleanStr(r[4]).toUpperCase();
                if (erpSku && erpSku !== 'SKU_ERP') {
                    const prFmt = formatPrice(r[7]);
                    if (prFmt) nextPrices.set(erpSku, prFmt);
                    const rawAf = cleanStr(r[5]);
                    const erpMo = (rawAf && !/^\d+$/.test(rawAf) && !/^(ID_PRODUCTO_ERP|MODELO_ERP)$/i.test(rawAf)) ? rawAf : '';
                    const erpNom = cleanStr(r[6]);
                    if (erpNom && erpNom.toUpperCase() !== 'NOMBRE_ERP' && !/^DESC[-\s]|DESCONTINUAD/i.test(erpNom)) {
                        nextErpCatalog.set(erpSku, {
                            sku: cleanStr(r[4]),
                            mo: erpMo,
                            n: erpNom,
                            pr: prFmt,
                            f: ''
                        });
                    }
                }
            }
        }

        if (Array.isArray(h1Rows)) {
            for (let j = 0; j < h1Rows.length; j++) {
                const hr = h1Rows[j] || [];
                const hSkuRaw = cleanStr(hr[0]);
                const hSku = hSkuRaw.toUpperCase();
                if (!hSku || hSku === 'SKU') continue;
                const hNom = cleanStr(hr[1]);
                if (hNom && /^DESC[-\s]|DESCONTINUAD/i.test(hNom)) continue;
                // Col C (hr[2]) en Hoja '1' es 'FOTO APP', NO 'MODELO'
                const hFotoRaw = cleanStr(hr[3]);
                const hFoto = (/^https?:\/\//i.test(hFotoRaw) || extractDriveFileId(hFotoRaw)) ? hFotoRaw : '';
                const prevEntry = nextErpCatalog.get(hSku);
                if (prevEntry) {
                    if (!prevEntry.n && hNom) prevEntry.n = hNom;
                    if (!prevEntry.f && hFoto) prevEntry.f = hFoto;
                } else if (hNom) {
                    nextErpCatalog.set(hSku, {
                        sku: hSkuRaw,
                        mo: '',
                        n: hNom,
                        pr: nextPrices.get(hSku) || '',
                        f: hFoto
                    });
                }
            }
        }

        if (stores.length > 0 && Array.isArray(rows)) erpStoresCatalog = stores;
        if (advisors.length > 0) erpAdvisorsCatalog = advisors;
        if (nextPrices.size > 0) liveErpPricesBySku = nextPrices;
        if (nextErpCatalog.size > 0) liveErpCatalogBySku = nextErpCatalog;
        if (advisors.length > 0 || nextPrices.size > 0) {
            try {
                localStorage.setItem(INV_ERP_CATALOG_CACHE_KEY, JSON.stringify({
                    ts: Date.now(),
                    stores: erpStoresCatalog,
                    advisors: erpAdvisorsCatalog,
                    prices: Array.from(liveErpPricesBySku.entries()),
                    catalog: Array.from(liveErpCatalogBySku.entries())
                }));
            } catch (eCache) {}
        }
        lastErpCatalogSyncMs = Date.now();
    }

    function extractEmailFromGuestRowClient(rowArr) {
        if (!Array.isArray(rowArr)) return '';
        const preferredOrder = [4, 2, 1, 0, 3];
        for (let k = 0; k < preferredOrder.length; k++) {
            const idx = preferredOrder[k];
            const cell = cleanStr(rowArr[idx]).toLowerCase();
            if (cell && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cell)) {
                return cell;
            }
        }
        return '';
    }

    function deriveGuestNameFromRowClient(rowArr, email) {
        const c2 = cleanStr(rowArr && rowArr[2]);
        if (c2 && c2.indexOf('@') === -1 && !/^NOMBRE$/i.test(c2)) return c2;
        const c1 = cleanStr(rowArr && rowArr[1]);
        if (c1 && c1.indexOf('@') === -1 && !/^(INVITADO|SOLO\s*VER|MODALIDAD|SUC)$/i.test(c1)) return c1;
        const localPart = String(email || '').split('@')[0] || 'INVITADO';
        return localPart.replace(/[._-]+/g, ' ').toUpperCase();
    }

    async function fetchAllAdvisorRowsLiveGviz() {
        await loadErpCatalogLiveFromSheet();
        const activeToken = recoverStoredInvAuthToken(activeAdvisorSession);
        if (activeToken && activeAdvisorSession && !isGuestSession(activeAdvisorSession)) {
            try {
                const apiDir = await callInvWebAppPost('inv_my_directory', { authToken: activeToken }, 10000, true);
                if (apiDir && apiDir.ok && Array.isArray(apiDir.users) && apiDir.users.length > 0) {
                    const normalizedUsers = apiDir.users.map(u => enrichAdvisorLocation(u));
                    syncMultiStoreLocationsForActiveSession(normalizedUsers);
                    return normalizedUsers;
                }
            } catch (eApiDir) {}
        }
        const localKeyUpdates = loadUpdatedKeysMap();
        const tabsToFetch = USER_BRANCH_TABS.filter(c => c.tab === 'CUENTAS ADMINISTRATIVAS' || c.isGuest);
        const results = await Promise.all(tabsToFetch.map(async (cfg) => {
            let rows = await fetchSheetCsvRows(cfg.tab);
            if (cfg.isGuest && (!rows || !rows.length)) {
                rows = await fetchSheetCsvRows('invitados');
                if (!rows || !rows.length) {
                    rows = await fetchSheetCsvRows('Invitados');
                }
                if (!rows || !rows.length) {
                    const tok = (activeAdvisorSession && activeAdvisorSession.authToken) || '';
                    if (tok) callInvWebAppPost('inv_ensure_invitados', { authToken: tok }, 8000).catch(() => {});
                }
            }
            if (!rows || rows.length < 1) return [];
            let headerIdx = -1;
            for (let h = 0; h < Math.min(rows.length, 4); h++) {
                const hdrRow = rows[h] || [];
                const joinedHdr = hdrRow.map(c => cleanStr(c).toUpperCase()).join(' ');
                if (/^CORREO/i.test(cleanStr(hdrRow[4])) || /^NOMBRE/i.test(cleanStr(hdrRow[2])) || (cfg.isGuest && /\bCORREO\b/.test(joinedHdr))) {
                    headerIdx = h;
                    break;
                }
            }
            if (headerIdx === -1 && !cfg.isGuest) return [];
            const headerRowArr = headerIdx >= 0 ? (rows[headerIdx] || []) : [];
            const startIdx = headerIdx >= 0 ? (headerIdx + 1) : 0;
            const tabUsers = [];
            for (let i = startIdx; i < rows.length; i++) {
                const r = rows[i] || [];
                const correo = cfg.isGuest
                    ? extractEmailFromGuestRowClient(r)
                    : cleanStr(r[4]).toLowerCase().replace(/,/g, '.');
                if (!correo || correo.indexOf('@') === -1) continue;
                let tempKey = cleanKeyCellValue(r[5]);
                let defKey = cleanKeyCellValue(r[6]);
                const colB = cleanStr(r[1]);
                const colH = cleanStr(r[7]);
                const colI = cleanStr(r[8]);

                // Si la hoja ya tiene clave definitiva en Col G, limpiar caché pendiente local
                const localUpd = localKeyUpdates[correo];
                if (defKey && localUpd && keysMatchNormalized(defKey, localUpd.newKey)) {
                    delete localKeyUpdates[correo];
                    saveUpdatedKeysMap(localKeyUpdates);
                } else if (!defKey && localUpd && localUpd.newKey) {
                    defKey = localUpd.newKey;
                    tempKey = '';
                }

                if (cfg.isGuest) {
                    const guestNombre = deriveGuestNameFromRowClient(r, correo);
                    const guestPuesto = cleanStr(r[3]) && cleanStr(r[3]).indexOf('@') === -1
                        ? cleanStr(r[3])
                        : 'Invitado (Solo Ver)';
                    const guestCols = extractGuestDeviceColsFromRowClient(r);
                    const parsedDevs = parseGuestDevicesFromTextClient(guestCols.devicesRaw, guestCols.maxPlaces);
                    tabUsers.push({
                        sheetTab: 'INVITADOS',
                        rowNum: i + 1,
                        isAdmin: false,
                        isManager: false,
                        isGuest: true,
                        soloLectura: true,
                        noPasswordRequired: (!tempKey && !defKey),
                        maxDiscountPct: 0,
                        branchKey: 'INVITADOS',
                        branchLabel: cfg.label,
                        erpStore: 'SOLO LECTURA',
                        orderPrefix: 'INV',
                        quoteType: 'SOLO_VER',
                        isProyecto: false,
                        serieLabel: 'Modo Invitado · Solo Ver (Máx. ' + guestCols.maxPlaces + (guestCols.maxPlaces === 1 ? ' Dispositivo)' : ' Dispositivos)'),
                        nombre: guestNombre,
                        puesto: guestPuesto,
                        correo: correo,
                        tempKey: tempKey,
                        defKey: defKey,
                        mustChangeKey: !defKey,
                        erpAdvisorLabel: '',
                        erpAdvisorId: '',
                        erpAdvisorBranch: '',
                        guestPlacesText: guestCols.placesText,
                        guestDevicesRaw: guestCols.devicesRaw,
                        guestDevices: parsedDevs,
                        guestMaxPlaces: guestCols.maxPlaces
                    });
                    continue;
                }

                const nombre = cleanStr(r[2]);
                const puesto = cleanStr(r[3]);

                // Columna H: Nombre y ID del asesor en S Mueblería; Columna I (al costado): Descuento (%)
                let explicitAdvisorLabel = '';
                let explicitAdvisorId = '';
                let explicitDiscountPct = parseDiscountPctCell(colI);
                if (explicitDiscountPct === null && parseDiscountPctCell(colH) !== null && !extractErpIdFromLabel(colH)) {
                    explicitDiscountPct = parseDiscountPctCell(colH);
                } else if (colH) {
                    explicitAdvisorId = extractErpIdFromLabel(colH) || (/^\d{3,7}$/.test(colH) ? colH : '');
                    if (colH.indexOf('|') !== -1 || explicitAdvisorId) {
                        explicitAdvisorLabel = colH;
                    }
                }

                const resolveErpClientForStore = (storeErpName) => {
                    let matched = null;
                    if (explicitAdvisorId && erpAdvisorsCatalog.length > 0) {
                        matched = erpAdvisorsCatalog.find(a => String(a.id) === String(explicitAdvisorId)) || null;
                    }
                    if (!matched) {
                        matched = matchBestErpAdvisorClient(nombre, storeErpName, erpAdvisorsCatalog);
                    }
                    return {
                        label: (matched && matched.label) || explicitAdvisorLabel || '',
                        id: (matched && matched.id) || explicitAdvisorId || '',
                        branch: (matched && matched.branch) || ''
                    };
                };

                const rowPerms = extractAdminPermissionsFromRowClient(headerRowArr, r, correo);
                const storeInfo = extractAssignedStoresFromRowClient(headerRowArr, r, colB);
                const isAdminUser = isAdministrativeUnifiedRowClient(correo, colB, puesto, storeInfo.hasStoreCols);

                if (isAdminUser) {
                    const singleStCfg = storeInfo.stores.length === 1 ? findBranchConfig(storeInfo.stores[0], '') : null;
                    const defaultAdminErp = singleStCfg ? singleStCfg.erpStore : cfg.erpStore;
                    const erpInfo = resolveErpClientForStore(defaultAdminErp);
                    const userErpStore = erpInfo.branch || defaultAdminErp;
                    tabUsers.push({
                        sheetTab: 'CUENTAS ADMINISTRATIVAS',
                        rowNum: i + 1,
                        isAdmin: true,
                        isManager: false,
                        isGuest: false,
                        soloLectura: false,
                        maxDiscountPct: explicitDiscountPct,
                        branchKey: 'ADMIN',
                        branchLabel: cfg.label,
                        erpStore: userErpStore,
                        orderPrefix: getStoreFolioPrefix(userErpStore, singleStCfg ? singleStCfg.orderPrefix : cfg.orderPrefix),
                        quoteType: 'ADMINISTRATIVO',
                        isProyecto: false,
                        serieLabel: cfg.serieLabel,
                        nombre: nombre,
                        puesto: puesto,
                        correo: correo,
                        tempKey: tempKey,
                        defKey: defKey,
                        mustChangeKey: !defKey && !!tempKey,
                        erpAdvisorLabel: erpInfo.label,
                        erpAdvisorId: erpInfo.id,
                        erpAdvisorBranch: erpInfo.branch,
                        adminPermissions: rowPerms,
                        userPermissions: rowPerms,
                        assignedStores: storeInfo.stores.slice()
                    });
                } else {
                    const targetStores = storeInfo.stores.length ? storeInfo.stores : ['PROYECTOS'];
                    for (let sIdx = 0; sIdx < targetStores.length; sIdx++) {
                        const stCfg = findBranchConfig(targetStores[sIdx], '') || findBranchConfig('PROYECTOS', '');
                        if (!stCfg) continue;
                        const erpInfo = resolveErpClientForStore(stCfg.erpStore);
                        tabUsers.push({
                            sheetTab: stCfg.tab,
                            rowNum: i + 1,
                            isAdmin: false,
                            isManager: isManagerSessionUser(puesto),
                            isGuest: false,
                            soloLectura: false,
                            maxDiscountPct: explicitDiscountPct,
                            branchKey: stCfg.branchKey,
                            branchLabel: stCfg.label,
                            erpStore: stCfg.erpStore,
                            orderPrefix: getStoreFolioPrefix(stCfg.erpStore, stCfg.orderPrefix),
                            quoteType: stCfg.quoteType,
                            isProyecto: !!stCfg.isProyecto,
                            serieLabel: stCfg.serieLabel,
                            nombre: nombre,
                            puesto: puesto,
                            correo: correo,
                            tempKey: tempKey,
                            defKey: defKey,
                            mustChangeKey: !defKey && !!tempKey,
                            erpAdvisorLabel: erpInfo.label,
                            erpAdvisorId: erpInfo.id,
                            erpAdvisorBranch: erpInfo.branch,
                            adminPermissions: null,
                            userPermissions: rowPerms,
                            assignedStores: targetStores.slice()
                        });
                    }
                }
            }
            return tabUsers;
        }));
        const flatUsers = results.flat();
        const adminPermsByEmail = {};
        for (let a = 0; a < flatUsers.length; a++) {
            const au = flatUsers[a];
            if (au && !au.isGuest && au.isAdmin && au.correo && au.adminPermissions) {
                adminPermsByEmail[String(au.correo).trim().toLowerCase()] = au.adminPermissions;
            }
        }
        for (let a = 0; a < flatUsers.length; a++) {
            const au = flatUsers[a];
            if (!au || au.isGuest || !au.correo) continue;
            const em = String(au.correo).trim().toLowerCase();
            if (adminPermsByEmail[em]) {
                au.isAdmin = true;
                au.adminPermissions = adminPermsByEmail[em];
            } else if (au.isAdmin && !au.adminPermissions) {
                au.adminPermissions = defaultAdminPermissionsForEmailClient(em);
            }
        }
        for (let m = 0; m < flatUsers.length; m++) {
            const mu = flatUsers[m];
            if (!mu || mu.isAdmin || mu.isGuest || !mu.isManager) continue;
            const mgrStoreNorm = normalizeQuoteErpStoreClient(mu.erpStore, mu.sheetTab);
            const allowedEmails = [String(mu.correo || '').trim().toLowerCase()];
            for (let k = 0; k < flatUsers.length; k++) {
                const cu = flatUsers[k];
                if (!cu || !cu.correo || cu.isAdmin || cu.isGuest || cu.isManager) continue;
                const cuStoreNorm = normalizeQuoteErpStoreClient(cu.erpStore, cu.sheetTab);
                const cuEmail = String(cu.correo).trim().toLowerCase();
                if (cuEmail && cuStoreNorm === mgrStoreNorm && allowedEmails.indexOf(cuEmail) === -1) {
                    allowedEmails.push(cuEmail);
                }
            }
            mu.branchAdvisorEmails = allowedEmails;
        }
        syncMultiStoreLocationsForActiveSession(flatUsers);
        return flatUsers;
    }

    function syncMultiStoreLocationsForActiveSession(liveUsers) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession(activeAdvisorSession) || !Array.isArray(liveUsers) || !liveUsers.length) return;
        const sessEmail = String(activeAdvisorSession.correo || '').trim().toLowerCase();
        if (!sessEmail) return;
        const matchedLocs = liveUsers.filter(u => u && !u.isGuest && String(u.correo || '').trim().toLowerCase() === sessEmail);
        if (!matchedLocs.length) return;

        const adminRow = matchedLocs.find(u => u && u.adminPermissions && u.sheetTab === 'CUENTAS ADMINISTRATIVAS') || matchedLocs.find(u => u && u.adminPermissions);
        let permsChanged = false;
        if (adminRow && adminRow.adminPermissions) {
            const prevPermSig = JSON.stringify(activeAdvisorSession.adminPermissions || null);
            const nextPermSig = JSON.stringify(adminRow.adminPermissions);
            if (prevPermSig !== nextPermSig) {
                activeAdvisorSession.isAdmin = true;
                activeAdvisorSession.adminPermissions = adminRow.adminPermissions;
                permsChanged = true;
            }
        }
        const firstUserRow = matchedLocs[0];
        if (firstUserRow && firstUserRow.userPermissions) {
            const prevUserPermSig = JSON.stringify(activeAdvisorSession.userPermissions || null);
            const nextUserPermSig = JSON.stringify(firstUserRow.userPermissions);
            if (prevUserPermSig !== nextUserPermSig) {
                activeAdvisorSession.userPermissions = firstUserRow.userPermissions;
                permsChanged = true;
            }
        }
        if (firstUserRow && Array.isArray(firstUserRow.assignedStores)) {
            const prevStSig = JSON.stringify(activeAdvisorSession.assignedStores || []);
            const nextStSig = JSON.stringify(firstUserRow.assignedStores);
            if (prevStSig !== nextStSig) {
                activeAdvisorSession.assignedStores = firstUserRow.assignedStores.slice();
                permsChanged = true;
            }
        }

        const prevLocs = Array.isArray(activeAdvisorSession.allLocations) ? activeAdvisorSession.allLocations : [];
        const tokenByTab = {};
        prevLocs.forEach(l => {
            if (l && l.sheetTab && l.authToken) {
                tokenByTab[String(l.sheetTab).trim().toUpperCase()] = l.authToken;
            }
        });
        if (activeAdvisorSession.sheetTab && activeAdvisorSession.authToken) {
            tokenByTab[String(activeAdvisorSession.sheetTab).trim().toUpperCase()] = activeAdvisorSession.authToken;
        }

        const nextAll = matchedLocs.map(rawU => {
            const u = enrichAdvisorLocation(rawU);
            const tabKey = String(u.sheetTab || '').trim().toUpperCase();
            return Object.assign({}, u, {
                mustChangeKey: false,
                authToken: tokenByTab[tabKey] || activeAdvisorSession.authToken || ''
            });
        });

        const prevTabsSig = prevLocs.map(l => String((l && l.sheetTab) || '').toUpperCase()).join('|');
        const nextTabsSig = nextAll.map(l => String((l && l.sheetTab) || '').toUpperCase()).join('|');
        if (permsChanged || prevTabsSig !== nextTabsSig || prevLocs.length !== nextAll.length) {
            activeAdvisorSession.allLocations = nextAll;
            saveAdvisorSession(activeAdvisorSession);
            renderAdvisorHeaderBar();
            populateQuoteAdvisorControls();
            if (typeof renderSettingsRoleAndSections === 'function') renderSettingsRoleAndSections();
        }
    }

    async function syncPendingKeyUpdatesToCloud() {
        purgeLegacySyncedPendingKeys();
        const mapObj = loadUpdatedKeysMap();
        const emails = Object.keys(mapObj);
        if (!emails.length) return;
        let changed = false;
        for (let i = 0; i < emails.length; i++) {
            const em = emails[i];
            const item = mapObj[em];
            if (!item || !item.newKey) continue;
            const res = await callInvWebAppPost('inv_update_key', {
                email: em,
                currentKey: item.prevKey || '',
                newKey: item.newKey
            }, 9000);
            if (res && res.ok) {
                if (activeAdvisorSession && activeAdvisorSession.correo === em && res.authToken) {
                    activeAdvisorSession.authToken = res.authToken;
                    saveAdvisorSession(activeAdvisorSession);
                }
                delete mapObj[em];
                changed = true;
            }
        }
        if (changed) saveUpdatedKeysMap(mapObj);
    }

    function showAuthBanner(elId, text, tone) {
        const el = document.getElementById(elId);
        if (!el) return;
        if (!text) {
            el.textContent = '';
            el.classList.add('hidden');
            return;
        }
        el.textContent = text;
        el.className = 'rounded-xl border px-3.5 py-2.5 text-[11px] font-bold ' +
            (tone === 'ok' ? 'sem-green' : (tone === 'warn' ? 'sem-yellow' : 'sem-red'));
    }

    function setAuthStepVisible(stepName) {
        const sLogin = document.getElementById('authStepLogin');
        const sBranch = document.getElementById('authStepBranch');
        const sNewKey = document.getElementById('authStepNewKey');
        if (sLogin) sLogin.classList.toggle('hidden', stepName !== 'login');
        if (sBranch) sBranch.classList.toggle('hidden', stepName !== 'branch');
        if (sNewKey) sNewKey.classList.toggle('hidden', stepName !== 'newkey');
    }

    window.toggleAuthInputVisibility = function (inputId, btnEl) {
        const inp = document.getElementById(inputId);
        if (!inp) return;
        const isHidden = inp.type === 'password';
        inp.type = isHidden ? 'text' : 'password';
        if (btnEl) btnEl.textContent = isHidden ? 'Ocultar' : 'Ver';
    };

    function renderAdvisorHeaderBar() {
        const bar = document.getElementById('advisorSessionBar');
        const nameEl = document.getElementById('sessionUserName');
        const branchEl = document.getElementById('sessionBranchBadge');
        const erpEl = document.getElementById('sessionErpBadge');
        const switchBtn = document.getElementById('sessionSwitchBranchBtn');
        const headerSwitchStoreBtn = document.getElementById('headerSwitchStoreBtn');
        const headerSwitchStoreBtnText = document.getElementById('headerSwitchStoreBtnText');
        const headerExtraWrap = document.getElementById('invHeaderExtra');
        const headerHistBtn = document.getElementById('headerHistorialBtn');
        const headerNotifBtn = document.getElementById('headerNotificationsBtn');
        const guestBadgeWrap = document.getElementById('headerGuestBadgeWrap');
        const guestBadgeText = document.getElementById('headerGuestBadgeText');

        const fabRoot = document.getElementById('invFabRoot');
        const fabQuoteBtn = document.getElementById('fabQuoteBtn');
        const fabCreateCatalogBtn = document.getElementById('fabCreateCatalogBtn');
        const fabCalculatorBtn = document.getElementById('fabCalculatorBtn');
        const fabSeguimientoBtn = document.getElementById('fabSeguimientoBtn');
        const fabPdfTrackingBtn = document.getElementById('fabPdfTrackingBtn');
        const fabPurchaseSuggestionBtn = document.getElementById('fabPurchaseSuggestionBtn');
        const fabInitialQuestionBtn = document.getElementById('fabInitialQuestionBtn');
        const fabUploadPhotoBtn = document.getElementById('fabUploadPhotoBtn');
        const fabFotosAppBtn = document.getElementById('fabFotosAppBtn');
        const fabSettingsBtn = document.getElementById('fabSettingsBtn');
        const fabGuestSessionsBtn = document.getElementById('fabGuestSessionsBtn');
        const fabGuestPasswordBtn = document.getElementById('fabGuestPasswordBtn');
        const fabLogoutBtn = document.getElementById('fabLogoutBtn');
        const headerRoleModePill = document.getElementById('headerRoleModePill');

        const isAuthed = !!(activeAdvisorSession && !activeAdvisorSession.mustChangeKey);
        const guestMode = isGuestSession();
        const canUploadDrivePhotos = canManageProductPhotos();
        const isOwnerFotos = isFotosAppOwner();
        const effectiveAdmin = isEffectiveAdminSession();
        const kevinAdvisorPreview = isKevinAdvisorPreviewActive();
        const nonAdminUserPerms = (!effectiveAdmin && activeAdvisorSession && activeAdvisorSession.userPermissions && typeof activeAdvisorSession.userPermissions === 'object')
            ? activeAdvisorSession.userPermissions
            : null;
        const canSeeHistorial = isAuthed && !guestMode && effectiveAdmin && hasAdminPerm('historial');
        const canSeeCotizador = !guestMode && (effectiveAdmin ? hasAdminPerm('cotizador') : (!nonAdminUserPerms || nonAdminUserPerms.cotizador !== false));
        const canSeeSeguimiento = !guestMode && (effectiveAdmin ? hasAdminPerm('seguimiento') : (!nonAdminUserPerms || nonAdminUserPerms.seguimiento !== false));
        const canOpenCrearCatalogo = canAccessCrearCatalogo();
        const canOpenPreguntaInicial = canSeePreguntaInicial();
        const canSwitchStorePerm = !nonAdminUserPerms || nonAdminUserPerms.cambiarTienda !== false;

        if (headerNotifBtn) {
            headerNotifBtn.classList.toggle('hidden', !isAuthed || guestMode);
        }
        if ((!isAuthed || guestMode) && typeof window.closeInvNotificationsModal === 'function') {
            window.closeInvNotificationsModal();
        }
        if (isAuthed && !guestMode && typeof scheduleQuietInvNotificationsRefresh === 'function') {
            scheduleQuietInvNotificationsRefresh();
        }

        if (headerHistBtn) {
            headerHistBtn.classList.toggle('hidden', !canSeeHistorial);
        }
        if (!canSeeHistorial && activeInAppModule === 'historial' && typeof window.closeInAppModules === 'function') {
            window.closeInAppModules();
        }
        if (!canSeeSeguimiento && activeInAppModule === 'seguimiento' && typeof window.closeInAppModules === 'function') {
            window.closeInAppModules();
        }
        if (!canOpenCrearCatalogo && activeInAppModule === 'crear_catalogo' && typeof window.closeInAppModules === 'function') {
            window.closeInAppModules();
        }
        if (!canOpenPreguntaInicial && typeof window.closeInitialQuestionModal === 'function') {
            window.closeInitialQuestionModal();
        }

        if (fabRoot) {
            fabRoot.classList.toggle('hidden', !isAuthed);
            if (!isAuthed) window.closeFabMenu();
        }
        if (fabQuoteBtn) fabQuoteBtn.classList.toggle('hidden', !canSeeCotizador);
        // El botón "Crear catálogo" siempre permanece visible para usuarios con sesión activa;
        // si no tienen permiso SI, al presionarlo muestra "Próximamente" sin abrir el módulo.
        if (fabCreateCatalogBtn) fabCreateCatalogBtn.classList.toggle('hidden', !isAuthed);
        if (fabCalculatorBtn) fabCalculatorBtn.classList.toggle('hidden', !isAuthed || guestMode);
        if ((!isAuthed || guestMode) && typeof window.closePriceCalculatorModal === 'function') {
            window.closePriceCalculatorModal();
        }
        if (fabSeguimientoBtn) fabSeguimientoBtn.classList.toggle('hidden', !canSeeSeguimiento);
        if (fabPdfTrackingBtn) fabPdfTrackingBtn.classList.toggle('hidden', !isAuthed || guestMode);
        if (fabPurchaseSuggestionBtn) fabPurchaseSuggestionBtn.classList.toggle('hidden', !isAuthed);
        if (fabInitialQuestionBtn) fabInitialQuestionBtn.classList.toggle('hidden', !canOpenPreguntaInicial);
        if (fabUploadPhotoBtn) fabUploadPhotoBtn.classList.toggle('hidden', !canUploadDrivePhotos);
        if (fabFotosAppBtn) fabFotosAppBtn.classList.toggle('hidden', !isOwnerFotos);
        if (fabSettingsBtn) fabSettingsBtn.classList.toggle('hidden', !isAuthed || guestMode);
        if (fabGuestSessionsBtn) fabGuestSessionsBtn.classList.toggle('hidden', !isAuthed || !guestMode);
        if (fabGuestPasswordBtn) fabGuestPasswordBtn.classList.toggle('hidden', !isAuthed || !guestMode);
        if (fabLogoutBtn) fabLogoutBtn.classList.toggle('hidden', !isAuthed);

        let showRolePill = false;
        if (headerRoleModePill) {
            if (isAuthed && kevinAdvisorPreview) {
                showRolePill = true;
                headerRoleModePill.classList.remove('hidden');
            } else {
                headerRoleModePill.classList.add('hidden');
            }
        }

        let showGuest = false;
        if (guestBadgeWrap) {
            if (guestMode && isAuthed) {
                showGuest = true;
                const maxCap = Math.max(1, Math.min(50, Number(activeAdvisorSession.guestMaxPlaces) || MAX_GUEST_PLACES_PER_EMAIL));
                const slotNum = Math.max(1, Math.min(maxCap, Number(activeAdvisorSession.guestSlotNum) || 1));
                if (guestBadgeText) {
                    guestBadgeText.textContent = 'SOLO VER · ' + slotNum + '/' + maxCap;
                }
                guestBadgeWrap.classList.remove('hidden');
            } else {
                guestBadgeWrap.classList.add('hidden');
            }
        }

        const multiLocs = (isAuthed && !guestMode && !effectiveAdmin && !kevinAdvisorPreview && canSwitchStorePerm && Array.isArray(activeAdvisorSession.allLocations))
            ? activeAdvisorSession.allLocations.filter(l => l && !l.isGuest)
            : [];
        let showSwitch = false;
        if (headerSwitchStoreBtn) {
            if (multiLocs.length > 1) {
                showSwitch = true;
                const shortStore = cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab) || 'Tienda';
                if (headerSwitchStoreBtnText) {
                    headerSwitchStoreBtnText.textContent = shortStore + ' ▾';
                }
                headerSwitchStoreBtn.classList.remove('hidden');
            } else {
                headerSwitchStoreBtn.classList.add('hidden');
            }
        }

        if (headerExtraWrap) {
            headerExtraWrap.classList.toggle('hidden', !(showGuest || showSwitch || showRolePill));
        }

        updateCartBadge();

        if (currentDetailItem && typeof refreshDetailManagerPhotoControls === 'function') {
            refreshDetailManagerPhotoControls(currentDetailItem, true);
        }

        if (typeof syncStoreScopeForSessionChange === 'function') {
            syncStoreScopeForSessionChange();
        }

        if (!bar) return;
        if (!isAuthed) {
            bar.classList.add('hidden');
            return;
        }

        if (nameEl) nameEl.textContent = activeAdvisorSession.nombre || activeAdvisorSession.correo;
        if (branchEl) {
            const activeStoreEff = kevinAdvisorPreview ? getKevinAdvisorPreviewStore() : activeAdvisorSession.erpStore;
            const prefix = getStoreFolioPrefix(activeStoreEff, activeAdvisorSession.orderPrefix);
            if (guestMode) {
                branchEl.textContent = 'INVITADO · SOLO VER';
            } else if (kevinAdvisorPreview) {
                branchEl.textContent = 'MODO ASESOR · ' + activeStoreEff + ' · ' + prefix;
            } else if (effectiveAdmin) {
                branchEl.textContent = 'ADMINISTRADOR';
            } else if (activeAdvisorSession.isProyecto) {
                branchEl.textContent = 'PROYECTO · ' + prefix;
            } else {
                branchEl.textContent = (activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab || '') + ' · ' + prefix;
            }
        }
        if (erpEl) {
            if (guestMode) {
                const maxCap = Math.max(1, Math.min(50, Number(activeAdvisorSession.guestMaxPlaces) || MAX_GUEST_PLACES_PER_EMAIL));
                const slotNum = Math.max(1, Math.min(maxCap, Number(activeAdvisorSession.guestSlotNum) || 1));
                erpEl.textContent = 'Lugar ' + slotNum + '/' + maxCap;
                erpEl.classList.remove('hidden');
            } else if (activeAdvisorSession.erpAdvisorId) {
                erpEl.textContent = 'ID #' + activeAdvisorSession.erpAdvisorId;
                erpEl.classList.remove('hidden');
            } else {
                erpEl.textContent = '';
                erpEl.classList.add('hidden');
            }
        }
        if (switchBtn) {
            switchBtn.classList.toggle('hidden', multiLocs.length <= 1);
        }
        bar.classList.remove('hidden');
    }

    function applyAdvisorDefaultsToQuoteForm(forceOverwriteStoreAndUser) {
        if (!activeAdvisorSession || isGuestSession()) return;
        if (!activeAdvisorSession.isAdmin || forceOverwriteStoreAndUser || !quoteDraftMeta.erpStore) {
            quoteDraftMeta.erpStore = activeAdvisorSession.erpStore || 'CREATA PUERTO CANCUN';
            quoteDraftMeta.erpAdvisorLabel = activeAdvisorSession.erpAdvisorLabel || '';
            quoteDraftMeta.erpAdvisorId = activeAdvisorSession.erpAdvisorId || '';
        }
        try {
            const jsonMeta = JSON.stringify(quoteDraftMeta);
            localStorage.setItem(QUOTE_META_STORAGE, jsonMeta);
            localStorage.setItem(QUOTE_META_STORAGE_ALT, jsonMeta);
        } catch (e) {}
        populateQuoteAdvisorControls();
    }

    function openAuthModalForStartup() {
        const modal = document.getElementById('authModal');
        if (!modal) return;
        showAuthBanner('authLoginMsg', '', 'err');
        showAuthBanner('authNewKeyMsg', '', 'err');

        if (activeAdvisorSession && activeAdvisorSession.mustChangeKey) {
            setAuthStepVisible('newkey');
            modal.classList.add('open');
            return;
        }
        if (!activeAdvisorSession) {
            setAuthStepVisible('login');
            modal.classList.add('open');
            const emInp = document.getElementById('authEmailInput');
            if (emInp) setTimeout(() => emInp.focus(), 60);
            return;
        }
        modal.classList.remove('open');
        renderAdvisorHeaderBar();
        sendInvPresenceHeartbeat(activeAdvisorSession, true);
        if (isGuestSession()) {
            verifyActiveGuestSessionLive();
        } else {
            refreshMyLiveQuotesInfo();
        }
    }

    let pendingReauthActionCallback = null;
    let lastSilentReauthMs = 0;
    function promptSessionReauth(reasonMsg, retrySendFlag) {
        // Sesión única: antes de pedir contraseña, intentar renovar en silencio con la sesión/credenciales ya guardadas.
        const nowMs = Date.now();
        let hasSavedKey = false;
        try { hasSavedKey = Boolean(activeAdvisorSession && readStoredInvAccessKeyFallback(activeAdvisorSession)); } catch (eSk) {}
        if (hasSavedKey && !activeAdvisorSession.isGuest && !activeAdvisorSession.mustChangeKey && (nowMs - lastSilentReauthMs) > 20000) {
            lastSilentReauthMs = nowMs;
            Promise.resolve().then(() => renewInvAuthTokenIfPossible(activeAdvisorSession, true)).then((tok) => {
                if (!tok) { showReauthModal(reasonMsg, retrySendFlag); return; }
                try {
                    if (typeof retrySendFlag === 'function') retrySendFlag();
                    else if (typeof retrySendFlag === 'boolean') submitQuoteToSystem(retrySendFlag, true);
                } catch (eSilentRetry) {}
            }).catch(() => { showReauthModal(reasonMsg, retrySendFlag); });
            return;
        }
        showReauthModal(reasonMsg, retrySendFlag);
    }
    function showReauthModal(reasonMsg, retrySendFlag) {
        pendingQuoteRetrySendToErp = (typeof retrySendFlag === 'boolean') ? retrySendFlag : null;
        pendingReauthActionCallback = (typeof retrySendFlag === 'function') ? retrySendFlag : null;
        const modal = document.getElementById('authModal');
        const emInp = document.getElementById('authEmailInput');
        const keyInp = document.getElementById('authKeyInput');
        if (emInp && activeAdvisorSession && activeAdvisorSession.correo) {
            emInp.value = activeAdvisorSession.correo;
        }
        if (keyInp) keyInp.value = '';
        setAuthStepVisible('login');
        showAuthBanner('authLoginMsg', reasonMsg || 'Confirma tu contraseña personal para emitir la cotización con tu usuario exclusivo.', 'warn');
        if (modal) {
            modal.classList.add('open');
            if (activeAdvisorSession && !activeAdvisorSession.mustChangeKey) {
                notifyInvBackStatePush('auth_reauth');
            }
        }
        if (keyInp) setTimeout(() => keyInp.focus(), 60);
    }
    window.promptSessionReauth = promptSessionReauth;

    function renderBranchChoicesStep(locations, subtitleText) {
        const subEl = document.getElementById('authBranchSubtitle');
        const listEl = document.getElementById('authBranchOptionsList');
        if (subEl && subtitleText) subEl.textContent = subtitleText;
        if (!listEl) return;

        listEl.innerHTML = locations.map((rawLoc, idx) => {
            const loc = enrichAdvisorLocation(rawLoc);
            const isCurrent = activeAdvisorSession &&
                activeAdvisorSession.sheetTab === loc.sheetTab &&
                activeAdvisorSession.correo === loc.correo;
            const pfx = getStoreFolioPrefix(loc.erpStore, loc.orderPrefix);
            const guestMaxCap = Math.max(1, Math.min(50, Number(loc.guestMaxPlaces) || MAX_GUEST_PLACES_PER_EMAIL));
            const modeTag = loc.isGuest
                ? ('SOLO VER · MÁX ' + guestMaxCap + (guestMaxCap === 1 ? ' LUGAR' : ' LUGARES'))
                : (loc.isAdmin
                    ? 'ADMIN · VER TODO'
                    : (loc.isProyecto ? ('PROYECTO · FOLIO ' + pfx) : ('FOLIO ' + pfx)));
            return '<button type="button" data-branch-idx="' + idx + '" ' +
                'class="w-full text-left rounded-xl border p-3.5 transition flex items-center justify-between gap-3 hover:shadow-sm" ' +
                'style="border-color:' + (isCurrent ? '#A38251' : '#E1DBC5') + '; background:' + (isCurrent ? '#FAF9F6' : '#FFFFFF') + ';">' +
                '<div class="min-w-0">' +
                    '<div class="flex flex-wrap items-center gap-1.5">' +
                        '<span class="text-[11px] font-extrabold uppercase tracking-wider" style="color:#252C32;">' + escapeHtml(loc.branchLabel || loc.sheetTab) + '</span>' +
                        '<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase" style="background:' + (loc.isProyecto || loc.isAdmin ? '#252C32' : '#E1DBC5') + '; color:' + (loc.isProyecto || loc.isAdmin ? '#FFFFFF' : '#252C32') + ';">' + escapeHtml(modeTag) + '</span>' +
                    '</div>' +
                    '<div class="text-[11px] font-semibold mt-0.5" style="color:#A38251;">' +
                        escapeHtml((loc.puesto ? (loc.puesto + ' · ') : '') + (loc.erpStore || '')) +
                    '</div>' +
                '</div>' +
                '<span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase shrink-0" style="background:#A38251; color:#FFFFFF;">' + (isCurrent ? 'Activa' : 'Elegir') + '</span>' +
            '</button>';
        }).join('');

        listEl.querySelectorAll('button[data-branch-idx]').forEach(btn => {
            btn.onclick = function () {
                const idx = parseInt(btn.getAttribute('data-branch-idx'), 10) || 0;
                const chosen = locations[idx];
                if (chosen) finalizeLocationChoice(chosen, locations, '');
            };
        });

        setAuthStepVisible('branch');
        const modal = document.getElementById('authModal');
        if (modal) modal.classList.add('open');
    }

    function refreshGuestReadOnlyUIState() {
        updateCartBadge();
        const inp = document.getElementById('invSearchInput');
        if (Array.isArray(allItems) && allItems.length > 0) {
            applyFilter(inp ? inp.value : '', true);
        }
        const detailModal = document.getElementById('productDetailModal');
        if (detailModal && detailModal.classList.contains('open')) {
            if (currentDetailItem) {
                const crumbEl = document.getElementById('detGroupCrumb');
                const crumbVisible = !!(crumbEl && !crumbEl.classList.contains('hidden'));
                renderDetailModal(currentDetailItem, crumbVisible && !!currentGroup);
            } else if (currentGroup) {
                renderGroupVariantsStep(currentGroup);
            }
        }
    }

    function finalizeLocationChoice(chosenLoc, allLocs, nextOrderFromLogin) {
        const enrichedChosen = enrichAdvisorLocation(chosenLoc);
        const cleanAll = (allLocs || [enrichedChosen]).map(rawU => {
            const u = enrichAdvisorLocation(rawU);
            const locObj = {
                sheetTab: u.sheetTab,
                rowNum: u.rowNum,
                isAdmin: !!u.isAdmin,
                isManager: !!u.isManager,
                isGuest: !!u.isGuest,
                soloLectura: !!u.soloLectura,
                maxDiscountPct: u.isGuest ? 0 : (u.maxDiscountPct !== undefined ? u.maxDiscountPct : null),
                branchKey: u.branchKey,
                branchLabel: u.branchLabel,
                erpStore: u.erpStore,
                orderPrefix: u.orderPrefix,
                quoteType: u.quoteType,
                isProyecto: !!u.isProyecto,
                serieLabel: u.serieLabel,
                nombre: u.nombre,
                puesto: u.puesto,
                correo: u.correo,
                mustChangeKey: !!u.mustChangeKey,
                erpAdvisorLabel: u.erpAdvisorLabel || '',
                erpAdvisorId: u.erpAdvisorId || '',
                erpAdvisorBranch: u.erpAdvisorBranch || '',
                authToken: u.authToken || '',
                guestSlotNum: u.guestSlotNum || 1,
                guestActivePlaces: u.guestActivePlaces || 1,
                guestMaxPlaces: u.guestMaxPlaces || MAX_GUEST_PLACES_PER_EMAIL
            };
            if (Array.isArray(u.branchAdvisorEmails)) {
                locObj.branchAdvisorEmails = u.branchAdvisorEmails;
            }
            if (u.adminPermissions && typeof u.adminPermissions === 'object') {
                locObj.adminPermissions = Object.assign({}, u.adminPermissions);
            }
            if (u.userPermissions && typeof u.userPermissions === 'object') {
                locObj.userPermissions = Object.assign({}, u.userPermissions);
            }
            if (Array.isArray(u.assignedStores)) {
                locObj.assignedStores = u.assignedStores.slice();
            }
            return locObj;
        });

        const sessionObj = {
            sheetTab: enrichedChosen.sheetTab,
            rowNum: enrichedChosen.rowNum,
            isAdmin: !!enrichedChosen.isAdmin,
            isManager: !!enrichedChosen.isManager,
            isGuest: !!enrichedChosen.isGuest,
            soloLectura: !!enrichedChosen.soloLectura,
            maxDiscountPct: enrichedChosen.isGuest ? 0 : (enrichedChosen.maxDiscountPct !== undefined ? enrichedChosen.maxDiscountPct : null),
            branchKey: enrichedChosen.branchKey,
            branchLabel: enrichedChosen.branchLabel,
            erpStore: enrichedChosen.erpStore,
            orderPrefix: enrichedChosen.orderPrefix,
            quoteType: enrichedChosen.quoteType,
            isProyecto: !!enrichedChosen.isProyecto,
            serieLabel: enrichedChosen.serieLabel,
            nombre: enrichedChosen.nombre,
            puesto: enrichedChosen.puesto,
            correo: enrichedChosen.correo,
            mustChangeKey: !!enrichedChosen.mustChangeKey,
            erpAdvisorLabel: enrichedChosen.erpAdvisorLabel || '',
            erpAdvisorId: enrichedChosen.erpAdvisorId || '',
            erpAdvisorBranch: enrichedChosen.erpAdvisorBranch || '',
            authToken: enrichedChosen.authToken || '',
            guestSlotNum: enrichedChosen.guestSlotNum || 1,
            guestActivePlaces: enrichedChosen.guestActivePlaces || 1,
            guestMaxPlaces: enrichedChosen.guestMaxPlaces || MAX_GUEST_PLACES_PER_EMAIL,
            allLocations: cleanAll
        };
        if (Array.isArray(enrichedChosen.branchAdvisorEmails)) {
            sessionObj.branchAdvisorEmails = enrichedChosen.branchAdvisorEmails;
        }
        if (enrichedChosen.adminPermissions && typeof enrichedChosen.adminPermissions === 'object') {
            sessionObj.adminPermissions = Object.assign({}, enrichedChosen.adminPermissions);
        }
        if (enrichedChosen.userPermissions && typeof enrichedChosen.userPermissions === 'object') {
            sessionObj.userPermissions = Object.assign({}, enrichedChosen.userPermissions);
        }
        if (Array.isArray(enrichedChosen.assignedStores)) {
            sessionObj.assignedStores = enrichedChosen.assignedStores.slice();
        }

        lastSubmittedQuoteMeta = null;
        myRecentQuotesList = [];
        newlyGeneratedQuoteHighlightKey = '';
        if (sessionObj.isGuest) {
            cart = {};
            closeCartModal();
            currentNextOrderCode = '';
        } else {
            const cleanLoginFolio = (nextOrderFromLogin && !/^[A-Z]+-\d+$/i.test(String(nextOrderFromLogin)))
                ? cleanStr(nextOrderFromLogin)
                : '';
            if (cleanLoginFolio && sessionObj.erpStore) {
                liveNextFolioByStore[String(sessionObj.erpStore).toUpperCase()] = cleanLoginFolio;
            }
            currentNextOrderCode = cleanLoginFolio || getEstimatedStoreFolio(sessionObj.erpStore, sessionObj.orderPrefix);
        }

        saveAdvisorSession(sessionObj);
        renderMyRecentQuotes([]);
        if (!sessionObj.isGuest) {
            applyAdvisorDefaultsToQuoteForm(true);
        }

        if (sessionObj.mustChangeKey) {
            showAuthBanner('authNewKeyMsg', '', 'err');
            const nk = document.getElementById('authNewKeyInput');
            const ck = document.getElementById('authConfirmKeyInput');
            if (nk) nk.value = '';
            if (ck) ck.value = '';
            setAuthStepVisible('newkey');
            const modal = document.getElementById('authModal');
            if (modal) modal.classList.add('open');
            if (nk) setTimeout(() => nk.focus(), 60);
            return;
        }

        pendingAuthContext = null;
        const modal = document.getElementById('authModal');
        if (modal) modal.classList.remove('open');
        renderAdvisorHeaderBar();
        refreshGuestReadOnlyUIState();
        sendInvPresenceHeartbeat(sessionObj, true);
        if (!sessionObj.isGuest) {
            refreshMyLiveQuotesInfo();
        }

        if (!sessionObj.isGuest && pendingReauthActionCallback) {
            const cb = pendingReauthActionCallback;
            pendingReauthActionCallback = null;
            try { cb(); } catch (eReauthCb) {}
            return;
        }

        if (!sessionObj.isGuest && pendingPdfDownloadRetryOpts) {
            const retryPdfOpts = pendingPdfDownloadRetryOpts;
            pendingPdfDownloadRetryOpts = null;
            window.downloadOriginalErpQuotePdf(retryPdfOpts);
            return;
        }

        if (!sessionObj.isGuest && pendingQuoteRetrySendToErp !== null) {
            const retrySendFlag = pendingQuoteRetrySendToErp;
            pendingQuoteRetrySendToErp = null;
            submitQuoteToSystem(retrySendFlag, true);
            return;
        }

        applyPostAuthRestoreFlow();
    }

    let lastGuestHeartbeatMs = 0;
    async function verifyActiveGuestSessionLive(forceNow) {
        if (!activeAdvisorSession || !isGuestSession(activeAdvisorSession)) return;
        const now = Date.now();
        if (!forceNow && (now - lastGuestHeartbeatMs) < 45000) return;
        lastGuestHeartbeatMs = now;

        const email = String(activeAdvisorSession.correo || '').trim().toLowerCase();
        const deviceId = getOrCreateClientDeviceId();
        const deviceLabel = getClientDeviceLabel();
        const localKeyUpdates = loadUpdatedKeysMap();
        const hasPendingLocalNewKey = !!(localKeyUpdates[email] && localKeyUpdates[email].newKey);

        try {
            const hbRes = await callInvWebAppPost('inv_guest_heartbeat', {
                authToken: (activeAdvisorSession && activeAdvisorSession.authToken) || '',
                email: email,
                deviceId: deviceId,
                deviceLabel: deviceLabel
            }, 9000);

            if (hbRes && hbRes.ok) {
                if (hbRes.slotNumber) activeAdvisorSession.guestSlotNum = hbRes.slotNumber;
                if (hbRes.activePlaces || hbRes.activeCount) activeAdvisorSession.guestActivePlaces = hbRes.activePlaces || hbRes.activeCount;
                if (hbRes.maxPlaces) {
                    activeAdvisorSession.guestMaxPlaces = hbRes.maxPlaces;
                }
                if (hbRes.mustChangeKey && !hasPendingLocalNewKey) {
                    activeAdvisorSession.mustChangeKey = true;
                    saveAdvisorSession(activeAdvisorSession);
                    openAuthModalForStartup();
                    return;
                }
                saveAdvisorSession(activeAdvisorSession);
                renderAdvisorHeaderBar();
                return;
            }
            if (hbRes && !hbRes.unavailable && !hbRes.needsRedeploy && (hbRes.authRequired || hbRes.limitReached || hbRes.revoked)) {
                const msg = hbRes.error || 'Tu acceso de Invitado alcanzó el límite de dispositivos permitidos o fue actualizado.';
                window.logoutAdvisorSession();
                showAuthBanner('authLoginMsg', msg, 'err');
                return;
            }
        } catch (e) {}
    }

    window.submitAdvisorLogin = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        const emailEl = document.getElementById('authEmailInput');
        const keyEl = document.getElementById('authKeyInput');
        const btnEl = document.getElementById('authLoginSubmitBtn');

        const email = cleanStr(emailEl ? emailEl.value : '').toLowerCase();
        const inputKey = cleanStr(keyEl ? keyEl.value : '');
        if (!email) {
            showAuthBanner('authLoginMsg', 'Ingresa tu correo electrónico.', 'err');
            return;
        }

        const deviceId = getOrCreateClientDeviceId();
        const deviceLabel = getClientDeviceLabel();
        const preferredTab = ((pendingQuoteRetrySendToErp !== null || pendingPdfDownloadRetryOpts !== null) && activeAdvisorSession && activeAdvisorSession.correo === email)
            ? (activeAdvisorSession.sheetTab || '')
            : '';

        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Verificando cuenta...';
        }
        showAuthBanner('authLoginMsg', '', 'err');

        try {
            // P0-01: Autenticación y emisión de token firmado exclusivamente vía Apps Script WebApp (sin verificación de contraseñas en cliente vía GViz)
            const cloudRes = await callInvWebAppPost('inv_login', {
                email: email,
                accessKey: inputKey,
                sheetTab: preferredTab,
                deviceId: deviceId,
                deviceLabel: deviceLabel
            }, 12000, true);

            if (cloudRes && cloudRes.ok) {
                if (cloudRes.nextFolioByStore) {
                    applyServerFolioMap(cloudRes.nextFolioByStore);
                }
                if (Array.isArray(cloudRes.stores) && cloudRes.stores.length > 0) {
                    const mergedStores = DEFAULT_ERP_STORES.slice();
                    cloudRes.stores.forEach(s => {
                        const cs = cleanStr(s);
                        if (cs && mergedStores.indexOf(cs) === -1) mergedStores.push(cs);
                    });
                    erpStoresCatalog = mergedStores;
                }
                if (Array.isArray(cloudRes.advisors) && cloudRes.advisors.length > 0) {
                    erpAdvisorsCatalog = cloudRes.advisors.map(a => ({
                        label: a.label,
                        branch: a.branch,
                        id: a.id || extractErpIdFromLabel(a.label),
                        tokens: normAdvisorTokens((a.label || '').split('|')[0])
                    }));
                }

                const mergedLocations = Array.isArray(cloudRes.locations)
                    ? cloudRes.locations.slice()
                    : (Array.isArray(cloudRes.allLocationsForEmail)
                        ? cloudRes.allLocationsForEmail.slice()
                        : (cloudRes.user ? [cloudRes.user] : []));

                const anyMustChangeKey = mergedLocations.some(u => u && u.mustChangeKey);

                if ((cloudRes.chooseBranch || mergedLocations.length > 1) && mergedLocations.length > 1 && !preferredTab) {
                    if (anyMustChangeKey) {
                        pendingAuthContext = {
                            email: email,
                            inputKey: inputKey,
                            locations: mergedLocations,
                            switchingFromActive: false,
                            chooseBranchAfterKeyChange: true
                        };
                        finalizeLocationChoice(
                            mergedLocations[0],
                            mergedLocations,
                            cloudRes.nextOrderCode || ''
                        );
                        return;
                    }
                    pendingAuthContext = {
                        email: email,
                        inputKey: inputKey,
                        locations: mergedLocations,
                        switchingFromActive: false
                    };
                    renderBranchChoicesStep(
                        mergedLocations,
                        'Hola ' + (mergedLocations[0].nombre || '') + '. Tu correo está registrado en varias tiendas/bodegas; selecciona a qué tienda vas a cotizar:'
                    );
                    return;
                }

                if (cloudRes.user || mergedLocations.length > 0) {
                    const primaryUser = preferredTab
                        ? (mergedLocations.find(u => u.sheetTab === preferredTab) || cloudRes.user || mergedLocations[0])
                        : (cloudRes.user || mergedLocations[0]);
                    pendingAuthContext = {
                        email: email,
                        inputKey: inputKey,
                        locations: mergedLocations.length ? mergedLocations : [primaryUser],
                        switchingFromActive: false
                    };
                    finalizeLocationChoice(
                        primaryUser,
                        mergedLocations.length ? mergedLocations : [primaryUser],
                        cloudRes.nextOrderCode || ''
                    );
                    return;
                }
            }

            if (cloudRes && !cloudRes.unavailable && !cloudRes.needsRedeploy && cloudRes.error) {
                showAuthBanner('authLoginMsg', cloudRes.error, 'err');
                return;
            }
            showAuthBanner('authLoginMsg', 'Sin conexión con el servidor de autenticación. Verifica tu internet e intenta de nuevo.', 'err');
        } finally {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = 'Ingresar';
            }
        }
    };

    window.cancelBranchSelection = function () {
        if (pendingAuthContext && pendingAuthContext.switchingFromActive && activeAdvisorSession && !activeAdvisorSession.mustChangeKey) {
            pendingAuthContext = null;
            const modal = document.getElementById('authModal');
            if (modal) modal.classList.remove('open');
            return;
        }
        setAuthStepVisible('login');
    };

    window.openSwitchBranchSelector = function () {
        if (!activeAdvisorSession || !Array.isArray(activeAdvisorSession.allLocations) || activeAdvisorSession.allLocations.length <= 1) {
            return;
        }
        if (!isEffectiveAdminSession() && activeAdvisorSession.userPermissions && activeAdvisorSession.userPermissions.cambiarTienda === false) {
            return;
        }
        pendingAuthContext = {
            email: activeAdvisorSession.correo,
            inputKey: '',
            locations: activeAdvisorSession.allLocations,
            switchingFromActive: true
        };
        renderBranchChoicesStep(
            activeAdvisorSession.allLocations,
            'Selecciona la tienda o bodega autorizada de tu cuenta a la que vas a cotizar:'
        );
        notifyInvBackStatePush('auth_branch');
    };

    window.onMultiStoreUserSelectChange = function (targetSheetTab) {
        if (!activeAdvisorSession || activeAdvisorSession.isAdmin || isGuestSession()) return;
        const multiLocs = Array.isArray(activeAdvisorSession.allLocations)
            ? activeAdvisorSession.allLocations.filter(l => l && !l.isGuest)
            : [];
        if (multiLocs.length <= 1) return;
        const cleanTarget = cleanStr(targetSheetTab).toUpperCase().replace(/COLOSIO/g, 'COLOCIO');
        const chosen = multiLocs.find(l =>
            String(l.sheetTab || '').trim().toUpperCase().replace(/COLOSIO/g, 'COLOCIO') === cleanTarget ||
            String(l.erpStore || '').trim().toUpperCase() === cleanTarget
        );
        if (!chosen) return;
        finalizeLocationChoice(chosen, activeAdvisorSession.allLocations, '');
    };

    window.submitNewPersonalKey = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (!activeAdvisorSession) return;

        const newKeyEl = document.getElementById('authNewKeyInput');
        const confKeyEl = document.getElementById('authConfirmKeyInput');
        const saveBtn = document.getElementById('authSaveNewKeyBtn');

        const newKey = cleanStr(newKeyEl ? newKeyEl.value : '');
        const confKey = cleanStr(confKeyEl ? confKeyEl.value : '');
        const prevTempKey = (pendingAuthContext && pendingAuthContext.inputKey) ? pendingAuthContext.inputKey : '';

        if (newKey.length < 4) {
            showAuthBanner('authNewKeyMsg', 'La nueva contraseña debe tener mínimo 4 caracteres.', 'err');
            return;
        }
        if (newKey !== confKey) {
            showAuthBanner('authNewKeyMsg', 'Las contraseñas no coinciden. Verifícalas por favor.', 'err');
            return;
        }
        if (prevTempKey && keysMatchNormalized(newKey, prevTempKey)) {
            showAuthBanner('authNewKeyMsg', 'Elige una contraseña nueva diferente a la contraseña temporal.', 'err');
            return;
        }

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Guardando nueva contraseña...';
        }
        showAuthBanner('authNewKeyMsg', '', 'err');

        try {
            const authTokenForKey = recoverStoredInvAuthToken(activeAdvisorSession) || activeAdvisorSession.authToken || '';
            const reqBody = {
                email: activeAdvisorSession.correo,
                currentKey: prevTempKey,
                newKey: newKey,
                sheetTab: activeAdvisorSession.sheetTab || '',
                authToken: authTokenForKey
            };

            let res = await callInvWebAppPost('inv_update_key', reqBody, 25000, true);
            if (!res || res.unavailable) {
                res = await callInvWebAppPost('inv_update_key', reqBody, 25000, true);
            }

            if (!res || !res.ok) {
                const errText = (res && res.error)
                    ? res.error
                    : 'No se pudo guardar tu nueva contraseña en el servidor. Verifica tu conexión y presiona Guardar de nuevo.';
                showAuthBanner('authNewKeyMsg', errText, 'err');
                return;
            }

            if (res.authToken) {
                activeAdvisorSession.authToken = res.authToken;
            }
            if (res.tokensByTab && Array.isArray(activeAdvisorSession.allLocations)) {
                activeAdvisorSession.allLocations = activeAdvisorSession.allLocations.map(l =>
                    Object.assign({}, l, {
                        mustChangeKey: false,
                        authToken: (l && l.sheetTab && res.tokensByTab[l.sheetTab]) || l.authToken || res.authToken || ''
                    })
                );
            }
            try {
                const mapObj = loadUpdatedKeysMap();
                if (mapObj && mapObj[activeAdvisorSession.correo]) {
                    delete mapObj[activeAdvisorSession.correo];
                    saveUpdatedKeysMap(mapObj);
                }
            } catch (eCleanPend) {}

            activeAdvisorSession.mustChangeKey = false;
            if (Array.isArray(activeAdvisorSession.allLocations)) {
                activeAdvisorSession.allLocations = activeAdvisorSession.allLocations.map(l =>
                    Object.assign({}, l, { mustChangeKey: false })
                );
            }
            saveAdvisorSession(activeAdvisorSession);
            const mustChooseBranchNext = !!(
                pendingAuthContext &&
                pendingAuthContext.chooseBranchAfterKeyChange &&
                Array.isArray(activeAdvisorSession.allLocations) &&
                activeAdvisorSession.allLocations.length > 1
            );
            pendingAuthContext = null;

            const keyInp = document.getElementById('authKeyInput');
            if (keyInp) keyInp.value = '';

            if (mustChooseBranchNext) {
                pendingAuthContext = {
                    email: activeAdvisorSession.correo,
                    inputKey: '',
                    locations: activeAdvisorSession.allLocations,
                    switchingFromActive: false
                };
                renderBranchChoicesStep(
                    activeAdvisorSession.allLocations,
                    '¡Contraseña guardada! Selecciona a qué tienda o bodega vas a cotizar:'
                );
                return;
            }

            const modal = document.getElementById('authModal');
            if (modal) modal.classList.remove('open');
            renderAdvisorHeaderBar();
            refreshGuestReadOnlyUIState();
            sendInvPresenceHeartbeat(activeAdvisorSession, true);
            if (!isGuestSession()) {
                populateQuoteAdvisorControls();
                refreshMyLiveQuotesInfo();
            } else {
                verifyActiveGuestSessionLive(true);
            }

            if (pendingQuoteRetrySendToErp !== null) {
                const retrySendFlag = pendingQuoteRetrySendToErp;
                pendingQuoteRetrySendToErp = null;
                submitQuoteToSystem(retrySendFlag, true);
                return;
            }

            applyPostAuthRestoreFlow();
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Guardar';
            }
        }
    };

    window.logoutAdvisorSession = function () {
        const prevSess = activeAdvisorSession;
        sendInvPresenceLogout(prevSess);
        window.closeFabMenu();
        window.closeInAppModules({ skipCheckpoint: true });
        if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal();
        if (typeof window.closeSettingsModal === 'function') window.closeSettingsModal();
        if (typeof window.closeOutOfStockRequestModal === 'function') window.closeOutOfStockRequestModal();
        if (typeof window.closePurchaseSuggestionModal === 'function') window.closePurchaseSuggestionModal();
        if (typeof window.closeInitialQuestionModal === 'function') window.closeInitialQuestionModal();
        if (typeof window.resetStartupInitialQuestionFlag === 'function') window.resetStartupInitialQuestionFlag();
        if (typeof window.closePriceCalculatorModal === 'function') window.closePriceCalculatorModal();
        if (typeof window.clearPriceCalculator === 'function') window.clearPriceCalculator(true);
        if (typeof window.closeInvNotificationsModal === 'function') window.closeInvNotificationsModal();
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(KEVIN_ROLE_PREVIEW_KEY);
                sessionStorage.removeItem('creata_private_kevin_fotos_sec_v1');
            }
            localStorage.removeItem(INV_SESSION_STARTED_AT_KEY);
            localStorage.removeItem(PENDING_KEYS_STORAGE);
            localStorage.removeItem('creata_private_kevin_panel_v1');
            localStorage.removeItem('creata_private_kevin_fotos_v1');
            localStorage.removeItem('creata_private_kevin_hist_v1');
            localStorage.removeItem('creata_private_kevin_fotos_sec_v1');
            localStorage.removeItem(CART_KEY);
            localStorage.removeItem(QUOTE_DRAFTS_KEY);
            localStorage.removeItem(QUOTE_META_STORAGE);
            localStorage.removeItem(QUOTE_META_STORAGE_ALT);
            localStorage.removeItem(INV_OOS_LOCAL_BACKUP_KEY);
            localStorage.removeItem(INV_PURCHASE_SUG_LOCAL_BACKUP_KEY);
            localStorage.removeItem(INV_INITIAL_QUESTION_LOCAL_BACKUP_KEY);
            localStorage.removeItem('creata_seg_closures_v1');
            localStorage.removeItem('creata_seg_phones_v1');
            localStorage.removeItem('creata_seg_contacted_v1');
            localStorage.removeItem('creata_seg_audit_v1');
            localStorage.removeItem('creata_seg_live_snapshot_v1');
            localStorage.removeItem('creata_seg_offline_outbox_v1');
            localStorage.removeItem('creata_seg_dir_cache_v1');
            localStorage.removeItem('creata_live_app_quotes_bridge_v1');
            localStorage.removeItem('creata_app4_saved_creds_v1');
        } catch (eClrRole) {}
        saveAdvisorSession(null);
        try { const brOut = getDesktopVaultBridge(); if (brOut && typeof brOut.clearSharedAuth === 'function') brOut.clearSharedAuth(); } catch (eVaultOut) {}
        pendingAuthContext = null;
        pendingQuoteRetrySendToErp = null;
        currentNextOrderCode = '';
        myRecentQuotesList = [];
        newlyGeneratedQuoteHighlightKey = '';
        lastSubmittedQuoteMeta = null;
        renderAdvisorHeaderBar();
        refreshGuestReadOnlyUIState();
        renderMyRecentQuotes([]);
        const keyInp = document.getElementById('authKeyInput');
        if (keyInp) keyInp.value = '';
        closeCartModal();
        try {
            if (_invBackNav && typeof _invBackNav.resetToBase === 'function') {
                _invBackNav.resetToBase();
            }
        } catch (e) {}
        try {
            if (window.parent && window.parent !== window && typeof window.parent.logoutCreataApp === 'function') {
                window.parent.logoutCreataApp();
                return;
            }
        } catch (eShellOut) {}
        openAuthModalForStartup();
    };

    // ------------------------------------------------------------------------
    // CENTRO DE NOTIFICACIONES DISCRETO (ARRIBA IZQUIERDA):
    // 1) Respuestas del cliente (agrupadas 1 espacio por cliente -> abre Seguimiento de pdf)
    // 2) Historial de sus cotizaciones
    // 3) Productos que suba (fotos)
    // 4) Nuevos SKUs agregados únicamente considerando las 5 tiendas y CEDIS (excluye LPPT)
    // 5) Actualizaciones disponibles de la app
    // ------------------------------------------------------------------------
    const INV_NOTIF_PHYS_SKUS_BASELINE_KEY = 'creata_inv_notif_phys_skus_v1';
    const INV_NOTIF_NEW_SKUS_LOG_KEY = 'creata_inv_notif_new_skus_log_v1';
    const INV_NOTIF_MY_UPLOADED_PHOTOS_KEY = 'creata_inv_my_uploaded_photos_v1';
    const INV_CATALOG_LOCAL_HIST_KEY = 'creata_catalogos_hist_v1';
    const INV_CATALOG_SEEN_REPLIES_KEY = 'creata_catalogos_seen_replies_v1';
    const INV_CATALOG_SHARED_SEEN_REPLIES_KEY = 'creata_cat_replies_seen_v1';
    const INV_NOTIF_MAX_VISIBLE = 10;
    const INV_NOTIF_RESET_META_KEY = 'creata_inv_notif_reset_v1';
    const INV_NOTIF_RESET_VERSION = '2026-12-31.2';
    const INV_NOTIF_RESET_EPOCH_MS = Date.UTC(2026, 11, 31, 16, 10, 0);

    (function resetNotificationsFromZeroOnce() {
        try {
            if (typeof localStorage === 'undefined') return;
            if (localStorage.getItem(INV_NOTIF_RESET_META_KEY) === INV_NOTIF_RESET_VERSION) return;
            [
                'creata_inv_notif_phys_skus_v1',
                'creata_inv_notif_new_skus_log_v1',
                'creata_inv_my_uploaded_photos_v1',
                'creata_inv_notif_key_snap_v1',
                'creata_inv_notif_key_moves_v1',
                'creata_inv_notif_key_remote_seen_v1',
                'creata_notif_seen_v2',
                'creata_live_alerts_seen_v2'
            ].forEach(function (k) { try { localStorage.removeItem(k); } catch (eRm) {} });
            try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('creata_live_alerts_seen_v2'); } catch (eSr) {}
            localStorage.setItem(INV_NOTIF_RESET_META_KEY, INV_NOTIF_RESET_VERSION);
        } catch (eRst) {}
    })();

    let _invNotifVisibleLimit = INV_NOTIF_MAX_VISIBLE;
    let _invNotifCatalogRecords = [];
    let _invNotifRemotePhotos = [];
    let _invNotifLoading = false;
    let _invNotifLastError = false;
    let _invNotifQuietTimer = null;
    let _invNotifPollInterval = null;
    let _invNotifPollInFlight = false;
    let _invNotifAutoListenersBound = false;
    let _invNotifQuietBootedEmail = '';
    let _invNotifCatalogUnseenOverride = null;
    let _invNotifUpdateState = {
        state: 'unknown',
        publishedVer: '',
        installedVer: CREATA_APP_VERSION,
        needsApkUpdate: false,
        staleParts: []
    };

    window.computeSkuFiveStoresAndCedisInfo = function (it) {
        const st = (it && Array.isArray(it.st)) ? it.st : [];
        // IMPORTANTE: st[0] es LPPT (proveedor externo) y SE EXCLUYE estrictamente.
        // Únicamente se consideran CEDIS + las 5 tiendas físicas:
        // CEDIS (st[1]+st[2]), Casa Creata (st[3]+st[4]), Puerto Cancún (st[5]+st[6]),
        // Colosio (st[7]+st[8]), Playa (st[9]+st[10]) y Outlet Colosio (out_bod+out_pis o st[11]+st[12]).
        const cedis = Math.max(0, (Number(st[1]) || 0) + (Number(st[2]) || 0));
        const casa = Math.max(0, (Number(st[3]) || 0) + (Number(st[4]) || 0));
        const ptc = Math.max(0, (Number(st[5]) || 0) + (Number(st[6]) || 0));
        const col = Math.max(0, (Number(st[7]) || 0) + (Number(st[8]) || 0));
        const pla = Math.max(0, (Number(st[9]) || 0) + (Number(st[10]) || 0));
        const outFromProps = Math.max(0, (Number(it && it.out_bod) || 0) + (Number(it && it.out_pis) || 0));
        const outFromSt = Math.max(0, (Number(st[11]) || 0) + (Number(st[12]) || 0));
        const outlet = outFromProps > 0 ? outFromProps : outFromSt;
        const total = cedis + casa + ptc + col + pla + outlet;
        const parts = [];
        if (cedis > 0) parts.push('CEDIS: ' + cedis);
        if (casa > 0) parts.push('Casa Creata: ' + casa);
        if (ptc > 0) parts.push('Puerto Cancún: ' + ptc);
        if (col > 0) parts.push('Colosio: ' + col);
        if (pla > 0) parts.push('Playa: ' + pla);
        if (outlet > 0) parts.push('Outlet: ' + outlet);
        return {
            total: total,
            cedis: cedis,
            casa: casa,
            puertoCancun: ptc,
            colosio: col,
            playa: pla,
            outlet: outlet,
            breakdownText: parts.join(' · ')
        };
    };

    function readNotifJsonList(storageKey) {
        try {
            const raw = localStorage.getItem(storageKey);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function writeNotifJsonList(storageKey, arr, maxLen) {
        try {
            const list = Array.isArray(arr) ? arr.slice(0, maxLen || 100) : [];
            localStorage.setItem(storageKey, JSON.stringify(list));
        } catch (e) {}
    }

    window.seedBaselinePhysicalSkusForNotifications = function (items) {
        if (!Array.isArray(items) || !items.length) return false;
        try {
            const existingRaw = localStorage.getItem(INV_NOTIF_PHYS_SKUS_BASELINE_KEY);
            if (existingRaw !== null) return false;
            const skus = [];
            const seen = new Set();
            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                const sku = cleanStr(it && it.s).toUpperCase();
                if (!sku || seen.has(sku)) continue;
                const info = window.computeSkuFiveStoresAndCedisInfo(it);
                if (info.total > 0) {
                    seen.add(sku);
                    skus.push(sku);
                }
            }
            localStorage.setItem(INV_NOTIF_PHYS_SKUS_BASELINE_KEY, JSON.stringify(skus));
            return true;
        } catch (e) {
            return false;
        }
    };

    window.ingestPhysicalSkusForNotifications = function (items) {
        if (!Array.isArray(items) || !items.length) return [];
        let baselineArr = null;
        try {
            const raw = localStorage.getItem(INV_NOTIF_PHYS_SKUS_BASELINE_KEY);
            if (raw === null) {
                window.seedBaselinePhysicalSkusForNotifications(items);
                return [];
            }
            const parsed = JSON.parse(raw);
            baselineArr = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            baselineArr = [];
        }

        const knownSet = new Set(baselineArr.map(s => cleanStr(s).toUpperCase()).filter(Boolean));
        const newlyAdded = [];
        const nowStr = new Date().toLocaleString('es-MX');
        const nowTs = Date.now();

        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const sku = cleanStr(it && it.s).toUpperCase();
            if (!sku || knownSet.has(sku)) continue;
            const info = window.computeSkuFiveStoresAndCedisInfo(it);
            if (info.total <= 0) continue;
            knownSet.add(sku);
            baselineArr.push(sku);
            newlyAdded.push({
                sku: sku,
                name: cleanStr(it && (it.n || it.mo)) || sku,
                total: info.total,
                breakdownText: info.breakdownText,
                fecha: nowStr,
                ts: nowTs,
                seen: false
            });
        }

        if (newlyAdded.length > 0) {
            try {
                localStorage.setItem(INV_NOTIF_PHYS_SKUS_BASELINE_KEY, JSON.stringify(baselineArr));
            } catch (eSaveBase) {}
            const prevLog = readNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY);
            const existingLogSkus = new Set(newlyAdded.map(x => x.sku));
            const mergedLog = newlyAdded.concat(prevLog.filter(x => x && !existingLogSkus.has(cleanStr(x.sku).toUpperCase())));
            writeNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY, mergedLog, 80);
            refreshInvNotificationsBadgeUI();
        }
        return newlyAdded;
    };

    // ── Movimientos de claves (SKU): altas, bajas, cambios de precio, foto y modificaciones ────────────
    // Línea base silenciosa en la primera carga ([BLOQUEADO-11]: jamás tormenta de avisos) + tope anti-tormenta.
    const INV_NOTIF_KEY_SNAP_KEY = 'creata_inv_notif_key_snap_v1';
    const INV_NOTIF_KEY_MOVES_KEY = 'creata_inv_notif_key_moves_v1';
    const INV_NOTIF_KEY_REMOTE_SEEN_KEY = 'creata_inv_notif_key_remote_seen_v1';
    const INV_NOTIF_KEY_GRACE_MS = 90000;
    const INV_NOTIF_KEY_STORM_CAP = 30;
    let _invNotifRemoteKeyMoves = [];

    function notifHashStr(raw) {
        const s = String(raw || '');
        if (!s) return '';
        let h = 5381;
        for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
        return (h >>> 0).toString(36);
    }

    function buildKeySnapEntry(it) {
        const info = window.computeSkuFiveStoresAndCedisInfo(it);
        const st = (it && Array.isArray(it.st)) ? it.st : [];
        const lppt = Math.max(0, Number(st[0]) || 0);
        const phys = info.total;
        const priceNum = Number(String((it && it.pr) || '').replace(/[^0-9.]/g, '')) || 0;
        const photoHash = cleanStr(it && it.f) ? notifHashStr(extractDriveFileId(it.f) || it.f) : '';
        return { phys: phys, lppt: lppt, pr: priceNum, f: photoHash, avail: (phys + lppt) > 0 };
    }

    function readKeyMovesLog() {
        return readNotifJsonList(INV_NOTIF_KEY_MOVES_KEY).filter(function (x) {
            return x && x.kind !== 'mod' && (Number(x.ts) || 0) >= INV_NOTIF_RESET_EPOCH_MS;
        });
    }

    function normalizeKeyMoveKind(rawKind) {
        const k = cleanStr(rawKind).toUpperCase();
        if (/OVERRIDE|MODIF|CLAVE\s+MODIFICADA|PRODUCTO\s+MODIFICADO/.test(k)) return null;
        if (/ALTA|NUEVA|NUEVO/.test(k)) return { kind: 'alta', label: 'Alta de clave' };
        if (/BAJA|AGOTAD|ELIMIN|ARCHIV/.test(k)) return { kind: 'baja', label: 'Baja de clave' };
        if (/PRECIO/.test(k)) return { kind: 'precio', label: 'Cambio de precio' };
        if (/FOTO|IMAGEN/.test(k)) return { kind: 'foto', label: 'Foto de clave' };
        if (/STOCK|EXISTENCIA|INVENTARIO/.test(k)) return { kind: 'stock', label: 'Movimiento de stock' };
        return { kind: 'mov', label: 'Movimiento de clave' };
    }

    window.ingestKeyMovementsForNotifications = function (items, skipPhysAltaSkus) {
        if (!Array.isArray(items) || !items.length) return [];
        const nowTs = Date.now();
        const nowStr = new Date().toLocaleString('es-MX');
        let snap = null;
        try {
            const raw = localStorage.getItem(INV_NOTIF_KEY_SNAP_KEY);
            if (raw !== null) snap = JSON.parse(raw);
        } catch (eSnapRead) { snap = null; }
        const skipSet = skipPhysAltaSkus instanceof Set ? skipPhysAltaSkus : new Set();
        const prevMap = (snap && snap.m && typeof snap.m === 'object') ? snap.m : null;
        const nextMap = {};
        const moves = [];
        const inGrace = !prevMap || (nowTs - (Number(snap && snap.ts) || 0)) < INV_NOTIF_KEY_GRACE_MS;

        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const sku = cleanStr(it && it.s).toUpperCase();
            if (!sku) continue;
            const cur = buildKeySnapEntry(it);
            const prevArr = prevMap ? prevMap[sku] : null;
            const prev = Array.isArray(prevArr) ? { pr: prevArr[0], phys: prevArr[1], lppt: prevArr[2], f: prevArr[3] } : null;
            const name = cleanStr(it && (it.n || it.mo)) || sku;
            const addMove = function (kind, label, detail) {
                moves.push({
                    id: 'c_' + sku + '_' + kind + '_' + nowTs,
                    sku: sku, name: name, kind: kind, label: label, detail: detail,
                    fecha: nowStr, ts: nowTs, seen: false, src: 'local'
                });
            };
            if (!cur.avail) {
                if (prev && ((Number(prev.phys) || 0) + (Number(prev.lppt) || 0)) > 0) {
                    addMove('baja', 'Baja de clave', 'Agotada (sin existencia física ni LPPT)');
                }
                continue; // no se guarda en la línea base: "ausente" = no disponible
            }
            if (!prev) {
                if (cur.phys > 0 && skipSet.has(sku)) {
                    // ya notificada como "Nuevo SKU físico"
                } else {
                    addMove('alta', 'Alta de clave', cur.phys > 0
                        ? ('Disponible: ' + cur.phys + ' pza física' + (cur.lppt > 0 ? ' · LPPT: ' + cur.lppt : ''))
                        : ('Nueva disponibilidad LPPT: ' + cur.lppt + ' pza'));
                }
            } else {
                const pPr = Number(prev.pr) || 0;
                if (pPr > 0 && cur.pr > 0 && Math.abs(pPr - cur.pr) >= 0.5) {
                    addMove('precio', 'Cambio de precio', '$' + pPr.toLocaleString('es-MX') + ' → $' + cur.pr.toLocaleString('es-MX'));
                }
                // Foto: solo si ambas versiones tienen foto (evita falsos avisos mientras carga el MCP)
                if (cleanStr(prev.f) && cur.f && cleanStr(prev.f) !== cur.f) {
                    addMove('foto', 'Foto de clave', 'Foto actualizada');
                }
                // Conservar foto/precio previos si aún no han cargado (valor vacío ahora)
                if (!cur.f && cleanStr(prev.f)) cur.f = prev.f;
                if (!cur.pr && Number(prev.pr)) cur.pr = Number(prev.pr);
            }
            nextMap[sku] = [cur.pr, cur.phys, cur.lppt, cur.f];
        }

        try {
            localStorage.setItem(INV_NOTIF_KEY_SNAP_KEY, JSON.stringify({
                ts: prevMap ? (Number(snap.ts) || nowTs) : nowTs,
                lastTs: nowTs,
                m: nextMap
            }));
        } catch (eSnapSave) {}

        if (inGrace || !moves.length) return [];
        let toStore = moves;
        if (moves.length > INV_NOTIF_KEY_STORM_CAP) {
            toStore = [{
                id: 'c_resumen_' + nowTs, sku: '', name: moves.length + ' claves', kind: 'mov',
                label: 'Movimientos de claves', detail: moves.length + ' movimientos detectados en esta actualización',
                fecha: nowStr, ts: nowTs, seen: false, src: 'local'
            }];
        }
        const prevLog = readKeyMovesLog();
        writeNotifJsonList(INV_NOTIF_KEY_MOVES_KEY, toStore.concat(prevLog), 80);
        refreshInvNotificationsBadgeUI();
        return toStore;
    };

    (function wrapIngestWithKeyMovements() {
        const basePhysIngest = window.ingestPhysicalSkusForNotifications;
        window.ingestPhysicalSkusForNotifications = function (items) {
            const added = basePhysIngest(items);
            try {
                const skip = new Set((Array.isArray(added) ? added : []).map(function (x) { return cleanStr(x && x.sku).toUpperCase(); }));
                window.ingestKeyMovementsForNotifications(items, skip);
            } catch (eKeyIng) {}
            return added;
        };
    })();

    function readKeyRemoteSeenSet() {
        try {
            const raw = localStorage.getItem(INV_NOTIF_KEY_REMOTE_SEEN_KEY);
            if (raw === null) return null;
            const parsed = JSON.parse(raw);
            return new Set(Array.isArray(parsed) ? parsed : []);
        } catch (e) {
            return new Set();
        }
    }

    function writeKeyRemoteSeenSet(setObj) {
        try {
            localStorage.setItem(INV_NOTIF_KEY_REMOTE_SEEN_KEY, JSON.stringify(Array.from(setObj).slice(-300)));
        } catch (e) {}
    }

    function ingestRemoteKeyMovements(resObj) {
        if (!resObj || !resObj.ok) return;
        const list = Array.isArray(resObj.items) ? resObj.items
            : (Array.isArray(resObj.moves) ? resObj.moves
                : (Array.isArray(resObj.movements) ? resObj.movements
                    : (Array.isArray(resObj.rows) ? resObj.rows : null)));
        if (!list) return;
        const out = [];
        for (let i = 0; i < list.length && out.length < 80; i++) {
            const r = list[i];
            if (!r || typeof r !== 'object') continue;
            const sku = cleanStr(r.sku || r.clave || r.key).toUpperCase();
            const rawKind = cleanStr(r.tipo || r.evento || r.accion || r.kind || r.type);
            const fecha = cleanStr(r.fecha || r.timestamp || r.createdAt || r.ts);
            const detail = cleanStr(r.detalle || r.detail || r.descripcion || r.note);
            const ts = parseFlexibleNotifTimestampMs(r.ts || fecha);
            if (ts && ts < INV_NOTIF_RESET_EPOCH_MS) continue;
            const nk = normalizeKeyMoveKind(rawKind + ' ' + detail.slice(0, 40));
            if (!nk) continue;
            const id = 'x_' + (cleanStr(r.id) || notifHashStr([sku, rawKind, fecha, detail].join('|')));
            out.push({
                id: id,
                sku: sku,
                name: cleanStr(r.nombre || r.name || r.producto || r.productName) || sku,
                kind: nk.kind,
                label: nk.label,
                detail: [detail, cleanStr(r.usuario || r.user || r.por)].filter(Boolean).join(' · '),
                fecha: fecha,
                ts: ts,
                src: 'remote'
            });
        }
        _invNotifRemoteKeyMoves = out;
        // Primera carga remota: todo lo existente cuenta como ya visto (sin tormenta de avisos)
        let seenSet = readKeyRemoteSeenSet();
        if (seenSet === null) {
            seenSet = new Set(out.map(function (x) { return x.id; }));
            writeKeyRemoteSeenSet(seenSet);
        }
    }

    function getKeyMovesForNotif() {
        const remoteSeen = readKeyRemoteSeenSet() || new Set();
        const remote = _invNotifRemoteKeyMoves
            .filter(function (m) { return m && m.kind !== 'mod' && (Number(m.ts) || 0) >= INV_NOTIF_RESET_EPOCH_MS; })
            .map(function (m) {
                return Object.assign({}, m, { seen: remoteSeen.has(m.id) });
            });
        const local = readKeyMovesLog().filter(function (lm) {
            // Si el backend ya registró el mismo movimiento (misma clave y tipo, ±10 min), usar solo el remoto
            return !remote.some(function (rm) {
                return rm.sku === lm.sku && rm.kind === lm.kind && Math.abs((Number(rm.ts) || 0) - (Number(lm.ts) || 0)) < 600000;
            });
        });
        const merged = remote.concat(local);
        merged.sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
        return merged.slice(0, 80);
    }

    function markKeyMoveRead(id) {
        id = cleanStr(id);
        if (!id) return;
        if (id.indexOf('x_') === 0) {
            const s = readKeyRemoteSeenSet() || new Set();
            if (!s.has(id)) { s.add(id); writeKeyRemoteSeenSet(s); }
            return;
        }
        const log = readKeyMovesLog();
        let ch = false;
        log.forEach(function (r) { if (r && !r.seen && r.id === id) { r.seen = true; ch = true; } });
        if (ch) writeNotifJsonList(INV_NOTIF_KEY_MOVES_KEY, log, 80);
    }

    function recordLocalUploadedPhotoNotification(payloadObj, resObj) {
        const p = payloadObj && typeof payloadObj === 'object' ? payloadObj : {};
        const r = resObj && typeof resObj === 'object' ? resObj : {};
        const sku = cleanStr(r.sku || p.sku).toUpperCase();
        const fileId = cleanStr(r.fileId);
        const email = String((activeAdvisorSession && activeAdvisorSession.correo) || p.advisorEmail || '').trim().toLowerCase();
        const advName = cleanStr((activeAdvisorSession && activeAdvisorSession.nombre) || r.uploadedBy || p.advisorName);
        const entry = {
            id: (fileId || sku || 'foto') + '_' + Date.now(),
            sku: sku,
            productName: cleanStr(r.productName || p.productName) || sku || 'Producto',
            fileId: fileId,
            downloadUrl: cleanStr(r.downloadUrl),
            category: cleanStr(r.categoryFolderName || p.categoryFolderName),
            uploadedBy: advName,
            email: email,
            fecha: cleanStr(r.timestamp) || new Date().toLocaleString('es-MX'),
            ts: Date.now()
        };
        const prev = readNotifJsonList(INV_NOTIF_MY_UPLOADED_PHOTOS_KEY);
        const deduped = [entry].concat(prev.filter(x => {
            if (!x) return false;
            if (fileId && cleanStr(x.fileId) === fileId) return false;
            return true;
        }));
        writeNotifJsonList(INV_NOTIF_MY_UPLOADED_PHOTOS_KEY, deduped, 60);
        refreshInvNotificationsBadgeUI();
    }

    function readSeenRepliesMapForNotif() {
        try {
            const raw = localStorage.getItem(INV_CATALOG_SEEN_REPLIES_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function readSharedSeenRepliesMapForNotif() {
        try {
            const raw = localStorage.getItem(INV_CATALOG_SHARED_SEEN_REPLIES_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function parseFlexibleNotifTimestampMs(rawVal) {
        if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal > 0) return rawVal;
        const s = cleanStr(rawVal);
        if (!s) return 0;
        // Formato DD/MM/YYYY HH:mm(:ss) usado en Google Sheets / es-MX
        const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?)?/i);
        if (dmy) {
            const dd = parseInt(dmy[1], 10);
            const mm = parseInt(dmy[2], 10) - 1;
            let yy = parseInt(dmy[3], 10);
            if (yy < 100) yy += 2000;
            let hh = dmy[4] ? parseInt(dmy[4], 10) : 0;
            const mi = dmy[5] ? parseInt(dmy[5], 10) : 0;
            const ss = dmy[6] ? parseInt(dmy[6], 10) : 0;
            const ampm = cleanStr(dmy[7]).toLowerCase();
            if (ampm) {
                if (ampm.indexOf('p') === 0 && hh < 12) hh += 12;
                if (ampm.indexOf('a') === 0 && hh === 12) hh = 0;
            }
            const dt = new Date(yy, mm, dd, hh, mi, ss);
            if (!isNaN(dt.getTime())) return dt.getTime();
        }
        const iso = Date.parse(s);
        return (!isNaN(iso) && iso > 0) ? iso : 0;
    }

    function parseCatalogReplySummaryForNotif(rawReplyText) {
        const raw = cleanStr(rawReplyText);
        if (!raw) return { clientName: '', comment: '', selectedItemsCount: 0, similarReqCount: 0 };
        let selectedCount = 0;
        const seenSkus = new Set();
        const lineRe = /[•*-]\s*(\d+)\s*x\s*([^\n(]+?)\s*\(\s*SKU:\s*([A-Za-z0-9._-]+)\s*\)/gi;
        let m;
        while ((m = lineRe.exec(raw)) !== null) {
            const sku = cleanStr(m[3]).toUpperCase();
            if (sku && !seenSkus.has(sku)) {
                seenSkus.add(sku);
                selectedCount += 1;
            }
        }
        let simCount = 0;
        const simMatch = raw.match(/(?:iguales\/similares|similares)\s+a\s+SKU:\s*([^\n]+)/i);
        if (simMatch && simMatch[1]) {
            const simSet = new Set();
            simMatch[1].split(/[,\s]+/).forEach(function (tok) {
                const cleanTok = cleanStr(tok).toUpperCase().replace(/[^A-Z0-9._-]/g, '');
                if (cleanTok) simSet.add(cleanTok);
            });
            simCount = simSet.size;
        }
        const msgMatch = raw.match(/(?:Mensaje|Duda|Comentario):\s*([^\n•*💬]+)/i);
        const comment = msgMatch ? cleanStr(msgMatch[1]) : '';
        const cliMatch = raw.match(/Cliente:\s*([^\n•*]+?)(?=\s*(?:[•*]\s*\d+\s*x|Mensaje:|Duda:|Comentario:|✨|💬|iguales\/similares|Solicito|$))/i);
        let clientName = cliMatch ? cleanStr(cliMatch[1]).replace(/[.:,\s]+$/, '') : '';
        if (!clientName) {
            const leadParts = raw.split(' · Hola,');
            if (leadParts.length > 1 && cleanStr(leadParts[0]).length <= 80) {
                clientName = cleanStr(leadParts[0]);
            }
        }
        return {
            clientName: clientName,
            comment: comment,
            selectedItemsCount: selectedCount,
            similarReqCount: simCount
        };
    }

    function normalizeNotifCatalogRecord(rec) {
        if (!rec || typeof rec !== 'object') return null;
        const id = cleanStr(rec.id || rec.catalogId);
        if (!id) return null;
        const rawStatus = cleanStr(rec.estatus || rec.status);
        const rawReplyText = cleanStr(rec.respuesta || rec.replyText);
        const replyDate = cleanStr(rec.fechaRespuesta || rec.repliedAt);
        const createdDate = cleanStr(rec.fecha || rec.createdAt);
        const docName = cleanStr(rec.nombre || rec.docName);
        const legacyReplies = Array.isArray(rec.replies) ? rec.replies : [];
        const hasFlatReply = /RESPOND/i.test(rawStatus) || Boolean(rawReplyText);
        const parsedFlat = hasFlatReply ? parseCatalogReplySummaryForNotif(rawReplyText) : null;
        const resolvedClient = cleanStr(rec.clientName || rec.cliente || (parsedFlat && parsedFlat.clientName));
        const normalizedReplies = legacyReplies.length
            ? legacyReplies
            : (hasFlatReply
                ? [{
                    catalogId: id,
                    stamp: replyDate || '1',
                    fecha: replyDate || createdDate,
                    createdAt: replyDate || createdDate,
                    comments: parsedFlat ? parsedFlat.comment : '',
                    selectedCount: parsedFlat ? parsedFlat.selectedItemsCount : 0,
                    similarCount: parsedFlat ? parsedFlat.similarReqCount : 0,
                    rawText: rawReplyText
                }]
                : []);
        return {
            id: id,
            tipo: cleanStr(rec.tipo || 'URL').toUpperCase(),
            docName: docName,
            clientName: resolvedClient,
            clientPhone: cleanStr(rec.clientPhone),
            idCliente: cleanStr(rec.idCliente),
            advisorName: cleanStr(rec.asesor || rec.advisorName),
            advisorEmail: String(rec.advisorEmail || rec.correo || '').trim().toLowerCase(),
            createdAt: createdDate,
            updatedAt: replyDate || cleanStr(rec.updatedAt) || createdDate,
            fechaRespuesta: replyDate,
            estatus: rawStatus,
            respuesta: rawReplyText,
            replies: normalizedReplies
        };
    }

    function buildNotifCatalogClientKey(rec) {
        if (!rec || typeof rec !== 'object') return 'sin_cliente';
        const cid = cleanStr(rec.idCliente);
        if (cid && cid !== '0') return 'id:' + cid;
        const ph = String(rec.clientPhone || '').replace(/\D+/g, '').slice(-10);
        if (ph.length === 10) return 'tel:' + ph;
        const nm = cleanStr(rec.clientName || rec.cliente).toLowerCase().replace(/\s+/g, ' ');
        if (nm) return 'nom:' + nm;
        return 'cat:' + cleanStr(rec.id || 'sin_id');
    }

    function buildCatalogReplyReadToken(catId, stampOpt) {
        return cleanStr(catId) + '@' + (cleanStr(stampOpt) || '1');
    }

    function getMergedNotifCatalogGroups(seenStoreOpt) {
        const localArr = readNotifJsonList(INV_CATALOG_LOCAL_HIST_KEY);
        const sessEmail = String((activeAdvisorSession && activeAdvisorSession.correo) || '').trim().toLowerCase();
        const sessNameNorm = cleanStr(activeAdvisorSession && activeAdvisorSession.nombre).toLowerCase();
        const isAdmin = isEffectiveAdminSession();
        const byId = new Map();

        const ingest = function (rawRec) {
            const rec = normalizeNotifCatalogRecord(rawRec);
            if (!rec) return;
            if (!isAdmin) {
                if (sessEmail && rec.advisorEmail && rec.advisorEmail !== sessEmail) return;
                if (!rec.advisorEmail && sessNameNorm && rec.advisorName && rec.advisorName.toLowerCase().indexOf(sessNameNorm) < 0 && sessNameNorm.indexOf(rec.advisorName.toLowerCase()) < 0) {
                    return;
                }
            }
            const prev = byId.get(rec.id);
            if (!prev) {
                byId.set(rec.id, rec);
                return;
            }
            const prevRep = Array.isArray(prev.replies) ? prev.replies : [];
            const curRep = Array.isArray(rec.replies) ? rec.replies : [];
            const useCurRep = curRep.length > prevRep.length ||
                (curRep.length === prevRep.length && cleanStr(rec.fechaRespuesta).length >= cleanStr(prev.fechaRespuesta).length && curRep.length > 0);
            byId.set(rec.id, Object.assign({}, prev, rec, {
                clientName: rec.clientName || prev.clientName,
                docName: rec.docName || prev.docName,
                advisorEmail: rec.advisorEmail || prev.advisorEmail,
                fechaRespuesta: rec.fechaRespuesta || prev.fechaRespuesta,
                respuesta: rec.respuesta || prev.respuesta,
                replies: useCurRep ? curRep : prevRep
            }));
        };

        localArr.forEach(ingest);
        (Array.isArray(_invNotifCatalogRecords) ? _invNotifCatalogRecords : []).forEach(ingest);

        const legacySeenMap = readSeenRepliesMapForNotif();
        const sharedSeenMap = readSharedSeenRepliesMapForNotif();
        const seenStore = seenStoreOpt || readNotifSeen();
        const readRepliesList = Array.isArray(seenStore.readReplies) ? seenStore.readReplies : [];
        const groupsMap = new Map();

        byId.forEach(function (rec) {
            const key = buildNotifCatalogClientKey(rec);
            let grp = groupsMap.get(key);
            if (!grp) {
                grp = {
                    key: key,
                    clientName: cleanStr(rec.clientName) || '',
                    displayClientName: cleanStr(rec.clientName) || cleanStr(rec.docName) || rec.id,
                    hasNamedClient: Boolean(cleanStr(rec.clientName)),
                    clientPhone: cleanStr(rec.clientPhone),
                    latestCatalogId: rec.id,
                    latestRepliedCatalogId: '',
                    latestCatalogName: cleanStr(rec.docName) || rec.id,
                    trackingHint: cleanStr(rec.clientName) || rec.id,
                    replyEntries: [],
                    catalogsCount: 0,
                    repliesCount: 0,
                    unseenCount: 0,
                    selectedItemsCount: 0,
                    similarReqCount: 0,
                    latestDoubt: '',
                    latestDate: '',
                    latestTs: 0
                };
                groupsMap.set(key, grp);
            }
            grp.catalogsCount += 1;
            if (!grp.hasNamedClient && cleanStr(rec.clientName)) {
                grp.clientName = cleanStr(rec.clientName);
                grp.displayClientName = grp.clientName;
                grp.hasNamedClient = true;
            }
            const replies = Array.isArray(rec.replies) ? rec.replies : [];
            if (replies.length > 0) {
                const replyStamp = cleanStr(rec.fechaRespuesta || (replies[replies.length - 1] && (replies[replies.length - 1].stamp || replies[replies.length - 1].fecha || replies[replies.length - 1].createdAt))) || String(replies.length);
                const readTok = buildCatalogReplyReadToken(rec.id, replyStamp);
                const isSeenShared = cleanStr(sharedSeenMap[rec.id]) !== '' && cleanStr(sharedSeenMap[rec.id]) === (cleanStr(rec.fechaRespuesta) || '1');
                const isSeenLegacy = (Number(legacySeenMap[rec.id]) || 0) >= replies.length;
                const isSeenNotif = readRepliesList.indexOf(readTok) >= 0 || readRepliesList.indexOf(key + '|' + replyStamp) >= 0;
                const recUnseen = (isSeenShared || isSeenLegacy || isSeenNotif) ? 0 : replies.length;
                grp.unseenCount += recUnseen;
                grp.repliesCount += replies.length;
                grp.replyEntries.push({ id: rec.id, fechaRespuesta: cleanStr(rec.fechaRespuesta) || '1', count: replies.length, readTok: readTok });
            }

            const baseTs = parseFlexibleNotifTimestampMs(rec.updatedAt || rec.createdAt);
            if (baseTs >= grp.latestTs) {
                grp.latestTs = baseTs;
                grp.latestDate = cleanStr(rec.updatedAt || rec.createdAt);
                grp.latestCatalogId = rec.id;
                if (cleanStr(rec.docName)) grp.latestCatalogName = cleanStr(rec.docName);
            }
            for (let r = 0; r < replies.length; r++) {
                const rep = replies[r] || {};
                const selCnt = typeof rep.selectedCount === 'number'
                    ? rep.selectedCount
                    : (Array.isArray(rep.selectedItems) ? rep.selectedItems.length : (Array.isArray(rep.items) ? rep.items.length : 0));
                const simCnt = typeof rep.similarCount === 'number'
                    ? rep.similarCount
                    : (Array.isArray(rep.similarRequests) ? rep.similarRequests.length : 0);
                grp.selectedItemsCount += selCnt;
                grp.similarReqCount += simCnt;
                const cmt = cleanStr(rep.comments || rep.notes || rep.dudas);
                const rDateStr = cleanStr(rep.createdAt || rep.fecha || rec.fechaRespuesta);
                const rTs = parseFlexibleNotifTimestampMs(rDateStr) || (baseTs + 1);
                if (rTs >= grp.latestTs || !grp.latestRepliedCatalogId) {
                    grp.latestTs = Math.max(grp.latestTs, rTs);
                    if (rDateStr) grp.latestDate = rDateStr;
                    grp.latestRepliedCatalogId = rec.id;
                    if (cleanStr(rec.docName)) grp.latestCatalogName = cleanStr(rec.docName);
                    if (cmt) grp.latestDoubt = cmt;
                } else if (cmt && !grp.latestDoubt) {
                    grp.latestDoubt = cmt;
                }
            }
            grp.trackingHint = grp.latestRepliedCatalogId || grp.clientName || grp.latestCatalogId;
        });

        return Array.from(groupsMap.values()).sort(function (a, b) {
            if ((b.unseenCount > 0) !== (a.unseenCount > 0)) return b.unseenCount > 0 ? 1 : -1;
            if ((b.repliesCount > 0) !== (a.repliesCount > 0)) return b.repliesCount > 0 ? 1 : -1;
            return (b.latestTs || 0) - (a.latestTs || 0);
        });
    }

    function getMyUploadedPhotosForNotif() {
        const localPhotos = readNotifJsonList(INV_NOTIF_MY_UPLOADED_PHOTOS_KEY);
        const combined = [];
        const seenKeys = new Set();

        for (let i = 0; i < localPhotos.length; i++) {
            const p = localPhotos[i];
            if (!p) continue;
            const k = cleanStr(p.fileId) || (cleanStr(p.sku) + '|' + cleanStr(p.fecha));
            if (k && seenKeys.has(k)) continue;
            if (k) seenKeys.add(k);
            combined.push(p);
        }
        for (let j = 0; j < _invNotifRemotePhotos.length; j++) {
            const rp = _invNotifRemotePhotos[j];
            if (!rp) continue;
            const rk = cleanStr(rp.fileId) || (cleanStr(rp.sku) + '|' + cleanStr(rp.fecha));
            if (rk && seenKeys.has(rk)) continue;
            if (rk) seenKeys.add(rk);
            combined.push(rp);
        }
        return combined.slice(0, 50);
    }

    function getUploadedVideosForNotif() {
        const map = (typeof invProductOverridesMap === 'object' && invProductOverridesMap) ? invProductOverridesMap : {};
        const out = [];
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            const rawKey = String(keys[i] || '').trim().toUpperCase();
            if (rawKey.indexOf('VVID:') !== 0) continue;
            const ovr = map[keys[i]];
            if (!ovr || ovr.status === 'ELIMINADO' || ovr.status === 'ARCHIVADO') continue;
            const url = cleanStr(ovr.note);
            if (!/^https?:\/\//i.test(url)) continue;
            const sku = rawKey.slice(5).trim();
            if (!sku) continue;
            const fecha = cleanStr(ovr.updatedAt);
            out.push({
                sku: sku,
                productName: cleanStr(ovr.name),
                videoUrl: url,
                fecha: fecha,
                ts: parseFlexibleNotifTimestampMs(fecha)
            });
        }
        out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
        return out.slice(0, 50);
    }

    function formatNotifModelAndName(skuRaw, fallbackName) {
        const skuUp = cleanStr(skuRaw).toUpperCase();
        const liveIt = (skuUp && typeof bySkuMap !== 'undefined' && bySkuMap && typeof bySkuMap.get === 'function')
            ? bySkuMap.get(skuUp)
            : null;
        const model = cleanStr(liveIt && liveIt.mo);
        const prodName = cleanStr((liveIt && liveIt.n) || fallbackName || skuUp);
        if (!model) return prodName || skuUp;
        if (!prodName) return model;
        const normStr = function (s) {
            return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
        };
        const nMod = normStr(model);
        const nProd = normStr(prodName);
        if (nMod && nProd.indexOf(nMod) !== -1) return prodName;
        return model + ' ' + prodName;
    }

    // Solo novedades (no histórico): las notificaciones no se borran al cerrar, solo se desmarcan al tocarlas,
    // el panel muestra 10 inicialmente con botón "Ver más" abajo y llega todo en automático.
    const INV_NOTIF_SEEN_KEY = 'creata_notif_seen_v2';
    function readNotifSeen() {
        try {
            const o = JSON.parse(localStorage.getItem(INV_NOTIF_SEEN_KEY) || 'null');
            if (o && typeof o === 'object') {
                return {
                    baselined: Boolean(o.baselined),
                    videosBaselined: Boolean(o.videosBaselined),
                    photos: Array.isArray(o.photos) ? o.photos : [],
                    videos: Array.isArray(o.videos) ? o.videos : [],
                    quotes: Array.isArray(o.quotes) ? o.quotes : [],
                    readPhotos: Array.isArray(o.readPhotos) ? o.readPhotos : [],
                    readVideos: Array.isArray(o.readVideos) ? o.readVideos : [],
                    readQuotes: Array.isArray(o.readQuotes) ? o.readQuotes : [],
                    readReplies: Array.isArray(o.readReplies) ? o.readReplies : [],
                    readUpdateVer: cleanStr(o.readUpdateVer)
                };
            }
        } catch (e) {}
        return { baselined: false, videosBaselined: false, photos: [], videos: [], quotes: [], readPhotos: [], readVideos: [], readQuotes: [], readReplies: [], readUpdateVer: '' };
    }
    function writeNotifSeen(o) {
        try {
            localStorage.setItem(INV_NOTIF_SEEN_KEY, JSON.stringify({
                baselined: Boolean(o.baselined),
                videosBaselined: Boolean(o.videosBaselined),
                photos: (o.photos || []).slice(-300),
                videos: (o.videos || []).slice(-300),
                quotes: (o.quotes || []).slice(-300),
                readPhotos: (o.readPhotos || []).slice(-300),
                readVideos: (o.readVideos || []).slice(-300),
                readQuotes: (o.readQuotes || []).slice(-300),
                readReplies: (o.readReplies || []).slice(-300),
                readUpdateVer: cleanStr(o.readUpdateVer)
            }));
        } catch (e) {}
    }
    function getNotifUpdateReadVersionTag() {
        const up = _invNotifUpdateState || {};
        return cleanStr(up.publishedVer) || (up.needsApkUpdate ? 'apk_update' : (up.state === 'outdated' ? 'outdated' : ''));
    }
    function notifPhotoKey(p) { return cleanStr(p && p.fileId) || (cleanStr(p && p.sku) + '|' + cleanStr(p && p.fecha)); }
    function notifVideoKey(v) { return cleanStr(v && v.sku).toUpperCase() + '|' + (cleanStr(v && v.fecha) || cleanStr(v && v.videoUrl)); }
    function notifQuoteKey(q) { return cleanStr(q && q.quoteId) || cleanStr(q && q.folio) || cleanStr(q && q.orderCode); }
    function markNotifListsSeen(allCurrentToo) {
        const seen = readNotifSeen();
        const c = computeInvNotificationsCounts();
        const photos = allCurrentToo ? c.allPhotos : c.photosList;
        const videos = allCurrentToo ? c.allVideos : c.videosList;
        const quotes = allCurrentToo ? c.allQuotes : c.quotesList;
        photos.forEach(function (p) { const k = notifPhotoKey(p); if (k && seen.photos.indexOf(k) < 0) seen.photos.push(k); });
        videos.forEach(function (v) { const k = notifVideoKey(v); if (k && seen.videos.indexOf(k) < 0) seen.videos.push(k); });
        quotes.forEach(function (q) { const k = notifQuoteKey(q); if (k && seen.quotes.indexOf(k) < 0) seen.quotes.push(k); });
        if (allCurrentToo) {
            seen.baselined = true;
            seen.videosBaselined = true;
        }
        writeNotifSeen(seen);
    }
    function markVideosBaselineSeen() {
        const seen = readNotifSeen();
        const allVideos = getUploadedVideosForNotif();
        allVideos.forEach(function (v) {
            const k = notifVideoKey(v);
            if (k && seen.videos.indexOf(k) < 0) seen.videos.push(k);
        });
        seen.videosBaselined = true;
        writeNotifSeen(seen);
    }

    // Marca visual: no leída = franja dorada; leída = tenue (al seleccionarla se desmarca, no se borra)
    function notifItemAttrs(key, unread) {
        return ' data-notif-key="' + escapeHtml(key) + '"' + (unread
            ? ' data-notif-unread="1" style="border-left:3px solid #A38251;background:#FFFDF9;"'
            : ' style="opacity:.6;"');
    }

    function buildUnifiedInvNotificationItems(data) {
        const items = [];
        const seenStore = data.readStore;

        // 1. Aviso de actualización disponible de la app (siempre arriba si hay actualización; se desmarca al seleccionarlo)
        const up = _invNotifUpdateState || {};
        const isOutdated = up.state === 'outdated' || up.needsApkUpdate;
        if (isOutdated) {
            const upVerTag = getNotifUpdateReadVersionTag();
            const updateUnread = Boolean(!upVerTag || seenStore.readUpdateVer !== upVerTag);
            const updateAttrs = ' data-notif-key="u:app_update"' + (updateUnread
                ? ' data-notif-unread="1"'
                : ' style="opacity:.72;"');
            items.push({
                key: 'u:app_update',
                kind: 'update',
                unread: updateUnread,
                priority: 300,
                ts: Number.MAX_SAFE_INTEGER,
                html:
                    '<div class="inv-notif-item inv-notif-update-item is-clickable"' + updateAttrs + ' data-inv-act="notif-mark-read">' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                                '<span class="inv-notif-pill ' + (updateUnread ? 'is-alert' : 'is-ok') + '">Actualización</span>' +
                                '<span style="font-weight:800;color:#991B1B;">Nueva actualización disponible</span>' +
                            '</div>' +
                            '<div style="color:#6F6860;margin-top:2px;">Instalada: <strong>' + escapeHtml(up.installedVer || CREATA_APP_VERSION) + '</strong>' +
                                (up.publishedVer ? (' · Publicada: <strong>' + escapeHtml(up.publishedVer) + '</strong>') : '') +
                            '</div>' +
                        '</div>' +
                        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                            '<button type="button" class="inv-notif-update-btn" data-inv-act="notif-apply-update" data-notif-key="u:app_update">Actualizar</button>' +
                        '</div>' +
                    '</div>'
            });
        }

        // 2. Respuesta de cliente (formato corto en 1 sola línea)
        for (let i = 0; i < data.repliesAll.length; i++) {
            const grp = data.repliesAll[i];
            const unread = (Number(grp.unseenCount) || 0) > 0;
            const clientLabel = cleanStr(grp.hasNamedClient ? grp.clientName : grp.displayClientName) || 'Cliente';
            const rightBadge = grp.selectedItemsCount > 0
                ? ('<span class="inv-notif-pill">🛒 ' + grp.selectedItemsCount + '</span>')
                : '';

            items.push({
                key: 'r:' + grp.key,
                kind: 'reply',
                unread: unread,
                priority: 200,
                ts: grp.latestTs || 0,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('r:' + grp.key, unread) +
                        ' data-inv-act="notif-open-client-pdf" data-client-key="' + escapeHtml(grp.trackingHint || grp.key) + '">' +
                        '<div style="min-width:0;flex:1;font-weight:800;color:#1A1816;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Respuesta: ' + escapeHtml(clientLabel) + '</div>' +
                        rightBadge +
                    '</div>'
            });
        }

        // 3. Nuevos SKUs físicos (5 tiendas y CEDIS, excluyendo LPPT)
        for (let i = 0; i < data.skusAll.length; i++) {
            const row = data.skusAll[i];
            if (!row) continue;
            const skuUp = cleanStr(row.sku).toUpperCase();
            if (!skuUp) continue;
            const unread = !row.seen;
            const ts = Number(row.ts) || parseFlexibleNotifTimestampMs(row.fecha);
            items.push({
                key: 's:' + skuUp,
                kind: 'sku',
                unread: unread,
                priority: 100,
                ts: ts,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('s:' + skuUp, unread) +
                        ' data-inv-act="notif-open-sku" data-sku="' + escapeHtml(cleanStr(row.sku)) + '">' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div style="font-weight:800;color:#1A1816;">' + escapeHtml(cleanStr(row.sku)) + ' · ' + escapeHtml(cleanStr(row.name)) + '</div>' +
                            '<div style="color:#146342;font-weight:700;margin-top:2px;">' + escapeHtml(cleanStr(row.breakdownText) || ('Existencia física: ' + (row.total || 0))) + '</div>' +
                            (row.fecha ? ('<div style="color:#8C857B;margin-top:2px;">' + escapeHtml(cleanStr(row.fecha)) + '</div>') : '') +
                        '</div>' +
                        '<span class="inv-notif-pill is-ok">+' + (Number(row.total) || 0) + ' pza</span>' +
                    '</div>'
            });
        }

        // 4. Nueva foto (solo "Nueva foto: <modelo y nombre>", para todos los usuarios)
        for (let i = 0; i < data.photosAll.length; i++) {
            const p = data.photosAll[i];
            if (!p) continue;
            const pKey = notifPhotoKey(p);
            if (!pKey) continue;
            const skuUp = cleanStr(p.sku).toUpperCase();
            const unread = seenStore.readPhotos.indexOf(pKey) < 0;
            const ts = Number(p.ts) || parseFlexibleNotifTimestampMs(p.fecha);
            const liveIt = skuUp ? bySkuMap.get(skuUp) : null;
            const thumbHtml = liveIt ? buildThumbHtml(liveIt, { compact: true }) : '';
            const modelAndName = formatNotifModelAndName(skuUp, p.productName);
            items.push({
                key: 'p:' + pKey,
                kind: 'photo',
                unread: unread,
                priority: 100,
                ts: ts,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('p:' + pKey, unread) +
                        (skuUp ? (' data-inv-act="notif-open-sku" data-sku="' + escapeHtml(skuUp) + '"') : ' data-inv-act="notif-mark-read"') + '>' +
                        '<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
                            thumbHtml +
                            '<div style="min-width:0;flex:1;font-weight:800;color:#1A1816;">Nueva foto: ' + escapeHtml(modelAndName) + '</div>' +
                        '</div>' +
                    '</div>'
            });
        }

        // 5. Nuevo video (solo "Nuevo video: <modelo y nombre>", para todos los usuarios)
        const videosArr = Array.isArray(data.videosAll) ? data.videosAll : [];
        for (let i = 0; i < videosArr.length; i++) {
            const v = videosArr[i];
            if (!v) continue;
            const vKey = notifVideoKey(v);
            if (!vKey) continue;
            const skuUp = cleanStr(v.sku).toUpperCase();
            const unread = seenStore.readVideos.indexOf(vKey) < 0;
            const ts = Number(v.ts) || parseFlexibleNotifTimestampMs(v.fecha);
            const liveIt = skuUp ? bySkuMap.get(skuUp) : null;
            const thumbHtml = liveIt ? buildThumbHtml(liveIt, { compact: true }) : '';
            const modelAndName = formatNotifModelAndName(skuUp, v.productName);
            items.push({
                key: 'v:' + vKey,
                kind: 'video',
                unread: unread,
                priority: 100,
                ts: ts,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('v:' + vKey, unread) +
                        (skuUp ? (' data-inv-act="notif-open-sku" data-sku="' + escapeHtml(skuUp) + '"') : ' data-inv-act="notif-mark-read"') + '>' +
                        '<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
                            thumbHtml +
                            '<div style="min-width:0;flex:1;font-weight:800;color:#1A1816;">Nuevo video: ' + escapeHtml(modelAndName) + '</div>' +
                        '</div>' +
                    '</div>'
            });
        }

        // 6. Cotizaciones generadas nuevas
        for (let i = 0; i < data.quotesAll.length; i++) {
            const q = data.quotesAll[i];
            if (!q) continue;
            const qKey = notifQuoteKey(q);
            if (!qKey) continue;
            const unread = seenStore.readQuotes.indexOf(qKey) < 0;
            const ts = parseFlexibleNotifTimestampMs(q.createdAt);
            const rawOrder = cleanStr(q.orderCode);
            const folioOfficial = cleanStr(q.folio) || ((rawOrder && !/^[A-Z]+-\d+$/i.test(rawOrder)) ? rawOrder : '');
            const qidVal = cleanStr(q.quoteId);
            const cleanFolio = folioOfficial || (qidVal ? ('ID-' + qidVal) : 'COTIZACIÓN');
            items.push({
                key: 'q:' + qKey,
                kind: 'quote',
                unread: unread,
                priority: 100,
                ts: ts,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('q:' + qKey, unread) + ' data-inv-act="notif-open-quotes-modal">' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div style="font-weight:800;color:#1A1816;">' + escapeHtml(cleanFolio) + ' · ' + escapeHtml(cleanStr(q.clientName) || 'Prospecto') + '</div>' +
                            '<div style="color:#6F6860;margin-top:2px;">' +
                                escapeHtml([cleanStr(q.erpStore || q.branchTab), cleanStr(q.createdAt)].filter(Boolean).join(' · ')) +
                            '</div>' +
                        '</div>' +
                        '<span class="inv-notif-pill">' + escapeHtml(cleanStr(q.total) || 'Ver PDF') + '</span>' +
                    '</div>'
            });
        }

        // 7. Movimientos de claves (alta, baja, precio, foto, modificación) — cliente + historial del backend
        const keyMovesArr = Array.isArray(data.keyMovesAll) ? data.keyMovesAll : [];
        for (let i = 0; i < keyMovesArr.length; i++) {
            const km = keyMovesArr[i];
            if (!km || !km.id) continue;
            const skuUp = cleanStr(km.sku).toUpperCase();
            const unread = !km.seen;
            const pillCls = (km.kind === 'baja') ? 'is-alert' : ((km.kind === 'alta') ? 'is-ok' : '');
            items.push({
                key: 'k:' + km.id,
                kind: 'key',
                unread: unread,
                priority: 100,
                ts: Number(km.ts) || 0,
                html:
                    '<div class="inv-notif-item is-clickable"' + notifItemAttrs('k:' + km.id, unread) +
                        (skuUp ? (' data-inv-act="notif-open-sku" data-sku="' + escapeHtml(skuUp) + '"') : ' data-inv-act="notif-mark-read"') + '>' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                                '<span class="inv-notif-pill ' + pillCls + '">' + escapeHtml(cleanStr(km.label) || 'Movimiento de clave') + '</span>' +
                                '<span style="font-weight:800;color:#1A1816;">' + escapeHtml(skuUp ? (skuUp + ' · ' + (cleanStr(km.name) || skuUp)) : cleanStr(km.name)) + '</span>' +
                            '</div>' +
                            (cleanStr(km.detail) ? ('<div style="color:#6F6860;margin-top:2px;">' + escapeHtml(cleanStr(km.detail)) + '</div>') : '') +
                            (cleanStr(km.fecha) ? ('<div style="color:#8C857B;margin-top:2px;">' + escapeHtml(cleanStr(km.fecha)) + '</div>') : '') +
                        '</div>' +
                    '</div>'
            });
        }

        // Excluir novedades previas al reinicio desde 0 y cualquier notificación "Modificación de clave"
        const filteredItems = items.filter(function (it) {
            if (!it) return false;
            if (it.kind === 'update') return true;
            if (it.kind === 'mod') return false;
            const t = Number(it.ts) || 0;
            if (t > 0 && t < INV_NOTIF_RESET_EPOCH_MS) return false;
            return true;
        });

        filteredItems.sort(function (a, b) {
            if (a.kind === 'update' && b.kind !== 'update') return -1;
            if (b.kind === 'update' && a.kind !== 'update') return 1;
            if (a.unread !== b.unread) return a.unread ? -1 : 1;
            if (a.priority !== b.priority) return b.priority - a.priority;
            return (b.ts || 0) - (a.ts || 0);
        });

        return filteredItems;
    }

    function computeInvNotificationsCounts() {
        const seenStore = readNotifSeen();
        const groups = getMergedNotifCatalogGroups(seenStore);
        const groupsWithReplies = groups.filter(g => g.unseenCount > 0);
        let unseenReplies = 0;
        groups.forEach(g => { unseenReplies += (Number(g.unseenCount) || 0); });
        if (_invNotifCatalogUnseenOverride !== null && Number.isFinite(_invNotifCatalogUnseenOverride)) {
            unseenReplies = Math.max(unseenReplies, _invNotifCatalogUnseenOverride);
        }
        const allQuotes = typeof filterAllowedGeneratedQuotesClient === 'function'
            ? filterAllowedGeneratedQuotesClient(myRecentQuotesList)
            : (Array.isArray(myRecentQuotesList) ? myRecentQuotesList : []);
        const allPhotos = getMyUploadedPhotosForNotif();
        const allVideos = getUploadedVideosForNotif();
        const quotesAll = seenStore.baselined ? allQuotes.filter(function (q) { return seenStore.quotes.indexOf(notifQuoteKey(q)) < 0; }) : [];
        const photosAll = seenStore.baselined ? allPhotos.filter(function (p) { return seenStore.photos.indexOf(notifPhotoKey(p)) < 0; }) : [];
        const videosAll = seenStore.videosBaselined ? allVideos.filter(function (v) { return seenStore.videos.indexOf(notifVideoKey(v)) < 0; }) : [];
        const quotesList = quotesAll.filter(function (q) { return seenStore.readQuotes.indexOf(notifQuoteKey(q)) < 0; });
        const photosList = photosAll.filter(function (p) { return seenStore.readPhotos.indexOf(notifPhotoKey(p)) < 0; });
        const videosList = videosAll.filter(function (v) { return seenStore.readVideos.indexOf(notifVideoKey(v)) < 0; });
        const keyMovesAll = getKeyMovesForNotif();
        const skusAll = readNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY).filter(x => x);
        const skusLog = skusAll.filter(x => !x.seen);
        // Mostrar estrictamente cuando el cliente contestó su catálogo
        const repliesAll = groups.filter(function (g) { return (Number(g.repliesCount) || 0) > 0; });
        const unseenSkus = skusLog.length;
        const hasUpdate = (_invNotifUpdateState && _invNotifUpdateState.state === 'outdated') || Boolean(_invNotifUpdateState && _invNotifUpdateState.needsApkUpdate);

        const baseData = {
            groups: groups,
            groupsWithReplies: groupsWithReplies,
            unseenReplies: unseenReplies,
            quotesList: quotesList,
            photosList: photosList,
            videosList: videosList,
            allQuotes: allQuotes,
            allPhotos: allPhotos,
            allVideos: allVideos,
            skusLog: skusLog,
            skusAll: skusAll,
            keyMovesAll: keyMovesAll,
            quotesAll: quotesAll,
            photosAll: photosAll,
            videosAll: videosAll,
            repliesAll: repliesAll,
            readStore: seenStore,
            unseenSkus: unseenSkus,
            hasUpdate: hasUpdate
        };

        const unifiedItems = buildUnifiedInvNotificationItems(baseData);
        const pageLimit = Math.max(INV_NOTIF_MAX_VISIBLE, Number(_invNotifVisibleLimit) || INV_NOTIF_MAX_VISIBLE);
        const visibleItems = unifiedItems.slice(0, pageLimit);
        let totalUnread = 0;
        for (let i = 0; i < unifiedItems.length; i++) {
            if (unifiedItems[i].unread) totalUnread++;
        }
        const extraUnseenOverride = (unseenReplies > groupsWithReplies.length)
            ? Math.max(0, unseenReplies - groupsWithReplies.length)
            : 0;
        const attentionTotal = totalUnread + extraUnseenOverride;

        baseData.unifiedItems = unifiedItems;
        baseData.visibleItems = visibleItems;
        baseData.hiddenCount = Math.max(0, unifiedItems.length - visibleItems.length);
        baseData.attentionTotal = attentionTotal;
        return baseData;
    }

    function refreshInvNotificationsBadgeUI() {
        const counts = computeInvNotificationsCounts();
        const topBtn = document.getElementById('headerNotificationsBtn');
        const topBadge = document.getElementById('headerNotificationsBadge');
        const fabPdfBadge = document.getElementById('fabPdfTrackingBadge');

        if (topBtn) {
            topBtn.classList.toggle('has-unread', counts.attentionTotal > 0);
        }
        if (topBadge) {
            topBadge.textContent = String(counts.attentionTotal);
            topBadge.classList.toggle('hidden', counts.attentionTotal <= 0);
        }
        if (fabPdfBadge) {
            fabPdfBadge.textContent = String(counts.unseenReplies);
            fabPdfBadge.classList.toggle('hidden', counts.unseenReplies <= 0);
        }
    }

    window.__creataRefreshCatalogBadge = function (unseenCount) {
        const n = Number(unseenCount);
        _invNotifCatalogUnseenOverride = Number.isFinite(n) ? Math.max(0, n) : null;
        refreshInvNotificationsBadgeUI();
    };

    window.__creataOnUpdateStateChanged = function (effectiveState, publishedVer, meta) {
        const m = (meta && typeof meta === 'object') ? meta : {};
        _invNotifUpdateState = {
            state: cleanStr(effectiveState) || 'unknown',
            publishedVer: cleanStr(publishedVer),
            installedVer: cleanStr(m.installedVer) || CREATA_APP_VERSION,
            needsApkUpdate: Boolean(m.needsApkUpdate),
            staleParts: Array.isArray(m.staleParts) ? m.staleParts : []
        };
        refreshInvNotificationsBadgeUI();
        const modal = document.getElementById('invNotificationsModal');
        if (modal && modal.classList.contains('open')) {
            renderInvNotificationsModalBody();
        }
    };

    async function fetchRemoteUploadedPhotosFromHistorialGviz() {
        const sheetId = cleanStr(META && META.sheetId);
        if (!sheetId || typeof fetch !== 'function') return [];
        try {
            const tq = "select A,D,F,G,H,I where D contains 'FOTO'";
            const url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) +
                '/gviz/tq?tqx=out:json&sheet=' + encodeURIComponent('HISTORIAL') +
                '&tq=' + encodeURIComponent(tq) + '&_=' + Date.now();
            const resp = await fetch(url, { cache: 'no-store' });
            if (!resp.ok) return [];
            const txt = await resp.text();
            const start = txt.indexOf('{');
            const end = txt.lastIndexOf('}');
            if (start < 0 || end <= start) return [];
            const json = JSON.parse(txt.slice(start, end + 1));
            const rows = (json && json.table && Array.isArray(json.table.rows)) ? json.table.rows : [];
            const out = [];
            for (let i = rows.length - 1; i >= 0 && out.length < 60; i--) {
                const c = (rows[i] && Array.isArray(rows[i].c)) ? rows[i].c : [];
                const cellVal = function (idx) {
                    const cell = c[idx];
                    if (!cell) return '';
                    return cleanStr(cell.f !== undefined && cell.f !== null ? cell.f : cell.v);
                };
                const fecha = cellVal(0);
                const evento = cellVal(1);
                const usuario = cellVal(2);
                const sucursal = cellVal(3);
                const ref = cellVal(4);
                const detalle = cellVal(5);
                if (!/FOTO/i.test(evento)) continue;
                const refParts = ref.split('·');
                const skuGuess = cleanStr(refParts[0]).toUpperCase();
                const nameGuess = cleanStr(refParts.slice(1).join('·')) || skuGuess || 'Foto subida';
                const fidMatch = detalle.match(/(?:\/d\/|[?&]id=)([a-zA-Z0-9_-]{18,})/);
                const fileId = fidMatch ? fidMatch[1] : '';
                const emailMatch = usuario.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
                out.push({
                    id: (fileId || skuGuess || 'h') + '_' + i,
                    sku: skuGuess,
                    productName: nameGuess,
                    fileId: fileId,
                    category: sucursal,
                    uploadedBy: usuario,
                    email: emailMatch ? emailMatch[1].toLowerCase() : '',
                    fecha: fecha
                });
            }
            return out;
        } catch (e) {
            return [];
        }
    }

    let _lastQuietNotifPollAtMs = 0;
    let _lazyOfflineWarmedOnce = false;

    function warmLazyModulesForOfflineCacheOnce() {
        if (_lazyOfflineWarmedOnce) return;
        if (typeof fetch !== 'function') return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        _lazyOfflineWarmedOnce = true;
        const keys = Object.keys(LAZY_MODULE_DEFAULT_PATHS);
        setTimeout(function () {
            for (let i = 0; i < keys.length; i++) {
                const u = resolveLazyModuleBundleUrl(keys[i]);
                if (!u) continue;
                try { fetch(u, { cache: 'default' }).catch(function () {}); } catch (eWarm) {}
            }
        }, 4500);
    }

    async function pollCatalogRepliesForNotificationsQuietly() {
        if (_invNotifPollInFlight || _invNotifLoading) return;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (typeof window.isCreataFrameActive === 'function' ? !window.isCreataFrameActive() : (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
        const nowMs = Date.now();
        if (_lastQuietNotifPollAtMs && (nowMs - _lastQuietNotifPollAtMs) < 10000) return;
        _lastQuietNotifPollAtMs = nowMs;
        _invNotifPollInFlight = true;
        try {
            await window.refreshInvNotificationsAll(false);
        } finally {
            _invNotifPollInFlight = false;
        }
    }

    function scheduleQuietInvNotificationsRefresh() {
        const sessEmail = String((activeAdvisorSession && activeAdvisorSession.correo) || '').trim().toLowerCase();
        if (!sessEmail || _invNotifQuietBootedEmail === sessEmail) return;
        _invNotifQuietBootedEmail = sessEmail;
        warmLazyModulesForOfflineCacheOnce();
        if (_invNotifQuietTimer) clearTimeout(_invNotifQuietTimer);
        _invNotifQuietTimer = setTimeout(function () {
            if (Array.isArray(allItems) && allItems.length > 0) {
                window.seedBaselinePhysicalSkusForNotifications(allItems);
            }
            if (typeof window.isCreataFrameActive !== 'function' || window.isCreataFrameActive()) {
                window.refreshInvNotificationsAll(false);
            }
        }, 1800);
        if (!_invNotifPollInterval && typeof setInterval === 'function') {
            _invNotifPollInterval = setInterval(pollCatalogRepliesForNotificationsQuietly, 35000);
        }
        if (!_invNotifAutoListenersBound) {
            _invNotifAutoListenersBound = true;
            if (typeof document !== 'undefined' && document.addEventListener) {
                document.addEventListener('visibilitychange', function () {
                    if (typeof window.isCreataFrameActive === 'function' ? window.isCreataFrameActive() : (document.visibilityState === 'visible')) {
                        pollCatalogRepliesForNotificationsQuietly();
                    }
                });
            }
            if (typeof window !== 'undefined' && window.addEventListener) {
                window.addEventListener('creata-frame-active-changed', function (ev) {
                    if (ev && ev.detail && ev.detail.active) {
                        setTimeout(pollCatalogRepliesForNotificationsQuietly, Math.floor(Math.random() * 1200));
                    }
                });
                window.addEventListener('online', function () {
                    pollCatalogRepliesForNotificationsQuietly();
                });
            }
        }
    }

    window.markNotifItemRead = function (key) {
        key = cleanStr(key);
        if (!key) return;
        const kind = key.charAt(0);
        const id = key.slice(2);
        if (kind === 'u') {
            const st = readNotifSeen();
            const verTag = getNotifUpdateReadVersionTag() || 'outdated';
            if (st.readUpdateVer !== verTag) {
                st.readUpdateVer = verTag;
                writeNotifSeen(st);
            }
        } else if (kind === 'k') {
            markKeyMoveRead(id);
        } else if (kind === 's') {
            const log = readNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY);
            let ch = false;
            log.forEach(function (r) { if (r && !r.seen && cleanStr(r.sku).toUpperCase() === id) { r.seen = true; ch = true; } });
            if (ch) writeNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY, log, 80);
        } else if (kind === 'r') {
            const st = readNotifSeen();
            const groups = getMergedNotifCatalogGroups(st);
            const targetGrp = groups.find(function (g) { return g.key === id; });
            const sharedSeen = readSharedSeenRepliesMapForNotif();
            const legacySeen = readSeenRepliesMapForNotif();
            let sharedDirty = false;
            let legacyDirty = false;
            let notifDirty = false;
            if (targetGrp && Array.isArray(targetGrp.replyEntries)) {
                targetGrp.replyEntries.forEach(function (re) {
                    if (re && re.id) {
                        const stamp = cleanStr(re.fechaRespuesta) || '1';
                        if (sharedSeen[re.id] !== stamp) {
                            sharedSeen[re.id] = stamp;
                            sharedDirty = true;
                        }
                        if ((Number(legacySeen[re.id]) || 0) < (Number(re.count) || 1)) {
                            legacySeen[re.id] = Number(re.count) || 1;
                            legacyDirty = true;
                        }
                        if (re.readTok && st.readReplies.indexOf(re.readTok) < 0) {
                            st.readReplies.push(re.readTok);
                            notifDirty = true;
                        }
                    }
                });
            }
            if (st.readReplies.indexOf(id) < 0) {
                st.readReplies.push(id);
                notifDirty = true;
            }
            if (notifDirty) writeNotifSeen(st);
            if (sharedDirty) {
                try { localStorage.setItem(INV_CATALOG_SHARED_SEEN_REPLIES_KEY, JSON.stringify(sharedSeen)); } catch (eSh) {}
            }
            if (legacyDirty) {
                try { localStorage.setItem(INV_CATALOG_SEEN_REPLIES_KEY, JSON.stringify(legacySeen)); } catch (eLg) {}
            }
            _invNotifCatalogUnseenOverride = null;
        } else {
            const st = readNotifSeen();
            const arr = kind === 'p' ? st.readPhotos : (kind === 'v' ? st.readVideos : (kind === 'q' ? st.readQuotes : st.readReplies));
            if (arr.indexOf(id) < 0) { arr.push(id); writeNotifSeen(st); }
        }
        try { refreshInvNotificationsBadgeUI(); } catch (e) {}
        const modal = document.getElementById('invNotificationsModal');
        if (modal && modal.classList.contains('open')) renderInvNotificationsModalBody();
    };

    function renderInvNotificationsModalBody() {
        const bodyEl = document.getElementById('invNotificationsBody');
        if (!bodyEl) return;

        const counts = computeInvNotificationsCounts();
        refreshInvNotificationsBadgeUI();
        // Muestra 10 inicialmente y agrega botón "Ver más" abajo si existen más notificaciones
        const visible = counts.visibleItems;
        const moreBtnHtml = counts.hiddenCount > 0
            ? ('<div class="inv-notif-show-more-wrap">' +
                '<button type="button" class="inv-notif-show-more-btn" data-inv-act="notif-show-more">Ver más (' + counts.hiddenCount + ')</button>' +
               '</div>')
            : '';
        const errBanner = _invNotifLastError
            ? '<div style="color:#991B1B;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:7px 10px;text-align:center;">No se pudieron actualizar las notificaciones</div>'
            : '';
        const feed = visible.length
            ? (errBanner + '<div style="display:flex;flex-direction:column;gap:6px;">' + visible.map(function (it) { return it.html; }).join('') + '</div>' + moreBtnHtml)
            : (errBanner || '<div style="color:#8C857B;text-align:center;padding:18px 6px;">Sin novedades</div>');
        bodyEl.innerHTML = feed;
    }

    window.showMoreInvNotifications = function () {
        _invNotifVisibleLimit = Math.max(INV_NOTIF_MAX_VISIBLE, Number(_invNotifVisibleLimit) || INV_NOTIF_MAX_VISIBLE) + INV_NOTIF_MAX_VISIBLE;
        renderInvNotificationsModalBody();
    };

    window.markNewPhysicalSkusSeen = function () {
        const log = readNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY);
        let changed = false;
        for (let i = 0; i < log.length; i++) {
            if (log[i] && !log[i].seen) {
                log[i].seen = true;
                changed = true;
            }
        }
        if (changed) {
            writeNotifJsonList(INV_NOTIF_NEW_SKUS_LOG_KEY, log, 80);
            refreshInvNotificationsBadgeUI();
        }
    };

    window.refreshInvNotificationsAll = async function (forceManual) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;
        _invNotifLoading = Boolean(forceManual);
        let refreshedOk = false;
        const modal = document.getElementById('invNotificationsModal');
        try {
            const sessEmail = String(activeAdvisorSession.correo || '').trim().toLowerCase();
            const isAdmin = isEffectiveAdminSession();
            const tasks = [
                callInvWebAppPost('inv_catalog_action', {
                    subAction: 'list',
                    mine: !isAdmin,
                    advisorEmail: sessEmail,
                    authToken: activeAdvisorSession.authToken || '',
                    limit: 60
                }, 12000, true).catch(function () { return null; }),
                fetchRemoteUploadedPhotosFromHistorialGviz().catch(function () { return null; })
            ];
            if (typeof refreshMyLiveQuotesInfo === 'function') {
                tasks.push(refreshMyLiveQuotesInfo(Boolean(forceManual)).catch(function () { return null; }));
            }
            if (typeof syncProductOverridesFromCloud === 'function') {
                tasks.push(syncProductOverridesFromCloud(true, { silent: true }).catch(function () { return null; }));
            }
            if (typeof window.syncMcpCatalogPhotosLive === 'function') {
                tasks.push(window.syncMcpCatalogPhotosLive(Boolean(forceManual)).catch(function () { return false; }));
            }
            if (typeof window.syncMcpTaxonomyAssetsLive === 'function') {
                tasks.push(window.syncMcpTaxonomyAssetsLive(Boolean(forceManual)).catch(function () { return false; }));
            }
            if (forceManual && typeof window.checkInventarioUpdate === 'function') {
                tasks.push(window.checkInventarioUpdate(false).catch(function () { return null; }));
            }
            tasks.push(callInvWebAppPost('inv_key_movements_list', {
                authToken: activeAdvisorSession.authToken || '',
                limit: 80
            }, 15000, true).then(function (r) { return { __keyMoves: true, res: r }; }).catch(function () { return { __keyMoves: true, res: null }; }));
            const results = await Promise.all(tasks);
            const catRes = results[0];
            const remotePh = results[1];
            const keyMovesRes = results[results.length - 1];
            const keyOk = Boolean(keyMovesRes && keyMovesRes.__keyMoves && keyMovesRes.res && keyMovesRes.res.ok);
            refreshedOk = Boolean((catRes && catRes.ok) || Array.isArray(remotePh) || keyOk);
            _invNotifLastError = !refreshedOk;
            const catList = catRes && catRes.ok
                ? (Array.isArray(catRes.items) ? catRes.items : (Array.isArray(catRes.catalogs) ? catRes.catalogs : null))
                : null;
            if (catList) {
                _invNotifCatalogRecords = catList;
                _invNotifCatalogUnseenOverride = null;
            }
            try {
                if (keyMovesRes && keyMovesRes.__keyMoves) ingestRemoteKeyMovements(keyMovesRes.res);
            } catch (eKeyMv) {}
            if (Array.isArray(remotePh) && remotePh.length > 0) {
                _invNotifRemotePhotos = remotePh;
            }
        } finally {
            _invNotifLoading = false;
            // Primera carga exitosa: fotos, videos y cotizaciones previas no son nuevas; respuestas de catálogo no leídas sí se muestran
            try {
                if (refreshedOk) {
                    const stNow = readNotifSeen();
                    if (!stNow.baselined) markNotifListsSeen(true);
                    else if (!stNow.videosBaselined) markVideosBaselineSeen();
                }
            } catch (eBase) {}
            refreshInvNotificationsBadgeUI();
            if (modal && modal.classList.contains('open')) {
                renderInvNotificationsModalBody();
            }
        }
    };

    window.openInvNotificationsModal = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;
        window.closeFabMenu();
        _invNotifVisibleLimit = INV_NOTIF_MAX_VISIBLE;
        if (Array.isArray(allItems) && allItems.length > 0) {
            window.seedBaselinePhysicalSkusForNotifications(allItems);
        }
        const modal = document.getElementById('invNotificationsModal');
        if (!modal) return;
        modal.classList.add('open');
        notifyInvBackStatePush('inv_notifications_modal');
        renderInvNotificationsModalBody();
        window.refreshInvNotificationsAll(false);
    };

    window.closeInvNotificationsModal = function () {
        const modal = document.getElementById('invNotificationsModal');
        const wasOpen = Boolean(modal && modal.classList.contains('open'));
        if (modal) modal.classList.remove('open');
        // Las notificaciones no se borran al cerrar: solo se desmarcan al tocarlas (leídas)
        if (wasOpen) {
            try { refreshInvNotificationsBadgeUI(); } catch (eBd) {}
        }
    };

