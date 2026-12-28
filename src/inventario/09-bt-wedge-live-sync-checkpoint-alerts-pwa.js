    // ------------------------------------------------------------------------
    // ESCÁNER BLUETOOTH P2300L (HID KEYBOARD WEDGE) + ENTER DIRECTO EN BUSCADOR
    // ------------------------------------------------------------------------
    let scanBuffer = '';
    let scanFirstKeyTime = 0;
    let lastKeyTime = 0;
    let scanAutoFlushTimer = null;

    function resetGlobalScanBuffer() {
        scanBuffer = '';
        scanFirstKeyTime = 0;
        if (scanAutoFlushTimer) {
            clearTimeout(scanAutoFlushTimer);
            scanAutoFlushTimer = null;
        }
    }

    function commitGlobalScanBuffer(srcLabel) {
        const code = normalizeScannedBarcodeText(scanBuffer);
        resetGlobalScanBuffer();
        if (code.length < 3) return false;
        processScannedBarcode(code, { source: srcLabel || 'Bluetooth HID (P2300L)' });
        return true;
    }

    document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
            const confirmCreateEl = document.getElementById('quoteConfirmCreateModal');
            if (confirmCreateEl && confirmCreateEl.classList.contains('open')) {
                window.closeQuoteConfirmCreateModal();
                return;
            }
            if (_invBackNav && typeof window.handleInventarioBackAction === 'function') {
                window.handleInventarioBackAction({ source: 'escape' });
                return;
            }
            // Offline fallback when creata-back-nav.js is unavailable
            if (isMandatoryAuthGateActive()) { ev.__creataEscapeHandled = true; return; }
            if (isModalOpenById('scanModal')) { ev.__creataEscapeHandled = true; window.closeBarcodeScanner(); return; }
            if (isModalOpenById('priceCalculatorModal')) { ev.__creataEscapeHandled = true; window.closePriceCalculatorModal(); return; }
            if (isModalOpenById('initialQuestionModal')) { ev.__creataEscapeHandled = true; window.closeInitialQuestionModal(); return; }
            if (isModalOpenById('installAppModal')) { ev.__creataEscapeHandled = true; window.closeInstallAppModal(); return; }
            if (isOptionalAuthModalActive()) {
                ev.__creataEscapeHandled = true;
                if (isElVisibleById('authStepBranch')) window.cancelBranchSelection();
                else {
                    pendingQuoteRetrySendToErp = null;
                    const m = document.getElementById('authModal');
                    if (m) m.classList.remove('open');
                }
                return;
            }
            if (isModalOpenById('uploadPhotoModal') && isElVisibleById('uploadPhotoModelDropdown')) {
                ev.__creataEscapeHandled = true;
                const dd = document.getElementById('uploadPhotoModelDropdown');
                if (dd) dd.classList.add('hidden');
                return;
            }
            if (isModalOpenById('uploadPhotoModal')) {
                ev.__creataEscapeHandled = true;
                if (!managerPhotoUploadInFlight) window.closeUploadPhotoModal();
                return;
            }
            if (activeInAppModule === 'seguimiento' && window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.handleBackAction === 'function') {
                const segRes = window.CreataSeguimientoModule.handleBackAction({ phase: 'overlay', source: 'escape' });
                if (segRes && segRes.handled) { ev.__creataEscapeHandled = true; return; }
            }
            if (activeInAppModule === 'historial' && window.CreataHistorialModule && typeof window.CreataHistorialModule.handleBackAction === 'function') {
                const histRes = window.CreataHistorialModule.handleBackAction({ phase: 'overlay', source: 'escape' });
                if (histRes && histRes.handled) { ev.__creataEscapeHandled = true; return; }
            }
            if (isModalOpenById('quoteAcceptedModal')) { ev.__creataEscapeHandled = true; acceptGeneratedQuoteAndReset(); return; }
            if (isModalOpenById('quoteGeneratedPdfsModal')) { ev.__creataEscapeHandled = true; window.closeQuoteGeneratedPdfsModal(); return; }
            if (invFabIsOpen) { ev.__creataEscapeHandled = true; window.closeFabMenu(); return; }
            if (isModalOpenById('cartModal') && isElVisibleById('quoteNewErpClientPanel')) {
                ev.__creataEscapeHandled = true;
                window.toggleNewErpClientForm(false);
                return;
            }
            if (isModalOpenById('cartModal')) { ev.__creataEscapeHandled = true; closeCartModal(); return; }
            if (isModalOpenById('productDetailModal') && (relatedStockExpanded || isElVisibleById('detRelatedStockPanel'))) {
                ev.__creataEscapeHandled = true;
                if (relatedStockRefItem && relatedStockExpanded && typeof window.toggleRelatedInStockProducts === 'function') {
                    window.toggleRelatedInStockProducts();
                } else {
                    relatedStockExpanded = false;
                    const panel = document.getElementById('detRelatedStockPanel');
                    if (panel) panel.classList.add('hidden');
                }
                return;
            }
            if (isModalOpenById('productDetailModal') && isElVisibleById('detSingleStep') && isElVisibleById('detGroupCrumb') && currentGroup && Array.isArray(currentGroup.items) && currentGroup.items.length > 1) {
                ev.__creataEscapeHandled = true;
                window.backToCurrentGroupVariants();
                return;
            }
            if (isModalOpenById('productDetailModal') && isElVisibleById('detVariantsStep') && currentGroup && (currentGroupFabricKey || currentGroupBedSizeKey)) {
                ev.__creataEscapeHandled = true;
                window.backToCurrentGroupVariants();
                return;
            }
            if (isModalOpenById('productDetailModal')) { ev.__creataEscapeHandled = true; closeProductDetail(); return; }
            return;
        }
        const authModalEl = document.getElementById('authModal');
        if (authModalEl && authModalEl.classList.contains('open')) {
            return;
        }
        const activeEl = document.activeElement;
        const activeTag = activeEl ? activeEl.tagName : '';
        const isSearchFocused = activeEl && activeEl.id === 'invSearchInput';

        if (isSearchFocused && (ev.key === 'Enter' || ev.key === 'Go' || ev.key === 'Search' || ev.key === 'Accept' || ev.key === 'Tab' || ev.keyCode === 13 || ev.keyCode === 9)) {
            const val = normalizeScannedBarcodeText(activeEl.value);
            if (val) {
                const res = resolveScannedBarcode(val);
                if (res && (res.status === 'quotable' || res.status === 'out_of_stock')) {
                    ev.preventDefault();
                    processScannedBarcode(val, { source: 'Buscador / P2300L', force: true });
                    try {
                        if (typeof activeEl.select === 'function') activeEl.select();
                        if (typeof activeEl.setSelectionRange === 'function') {
                            activeEl.setSelectionRange(0, String(activeEl.value || '').length);
                        }
                        if (isModalOpenById('productDetailModal') && typeof activeEl.blur === 'function') {
                            activeEl.blur();
                        }
                    } catch (e) {}
                    return;
                }
                if (ev.key !== 'Tab' && ev.keyCode !== 9 && filteredGroups.length === 1) {
                    ev.preventDefault();
                    const g = filteredGroups[0];
                    if (g.items.length > 1) openGroupModal(g.key);
                    else openProductDetail(g.items[0].s, false);
                    return;
                }
            }
        }

        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT' || (activeEl && activeEl.isContentEditable)) {
            return;
        }

        // Ignorar teclas modificadoras puras sin reiniciar el buffer del escáner Bluetooth
        if (ev.key === 'Shift' || ev.key === 'CapsLock' || ev.key === 'AltGraph' || ev.key === 'Control' || ev.key === 'Alt' || ev.key === 'Meta') {
            return;
        }

        const now = Date.now();
        // Ventana de 260ms tolera el jitter típico de Bluetooth HID en iOS / Android
        if (scanBuffer && (now - lastKeyTime > 260)) {
            resetGlobalScanBuffer();
        }
        lastKeyTime = now;

        const isTerminator = (
            ev.key === 'Enter' || ev.key === 'Tab' || ev.key === 'Go' ||
            ev.key === 'Search' || ev.key === 'Accept' ||
            ev.keyCode === 13 || ev.keyCode === 9
        );

        if (isTerminator) {
            if (scanBuffer.trim().length >= 3) {
                ev.preventDefault();
                commitGlobalScanBuffer('Bluetooth HID (P2300L)');
            } else {
                resetGlobalScanBuffer();
            }
        } else if (typeof ev.key === 'string' && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
            if (!scanBuffer) scanFirstKeyTime = now;
            scanBuffer += ev.key;
            if (scanAutoFlushTimer) {
                clearTimeout(scanAutoFlushTimer);
                scanAutoFlushTimer = null;
            }
            // Respaldo para lectores P2300L configurados sin sufijo Enter/CR:
            // si llegan >= 4 caracteres a velocidad de escáner (<= 95 ms promedio) y cesan 280 ms, procesar automáticamente
            if (scanBuffer.length >= 4) {
                const avgDelta = (now - scanFirstKeyTime) / Math.max(1, scanBuffer.length - 1);
                if (avgDelta <= 95) {
                    scanAutoFlushTimer = setTimeout(function () {
                        scanAutoFlushTimer = null;
                        if (scanBuffer.trim().length >= 4) {
                            commitGlobalScanBuffer('Bluetooth HID (P2300L)');
                        }
                    }, 280);
                }
            }
        }
    });

    // ------------------------------------------------------------------------
    // LECTURA EN VIVO (SOLO LECTURA) DE LPPT Y SINCRONIZACIÓN CON INVENTARIO_EN_VIVO
    // ------------------------------------------------------------------------
    let liveSyncInFlight = false;

    // ------------------------------------------------------------------------
    // RESPALDO SIN CONEXIÓN: último inventario en vivo guardado en este dispositivo
    // (Bodega/Piso de CEDIS, CASA CREATA, PTC, COLOSIO, PLAYA + LPPT y fecha estimada)
    // ------------------------------------------------------------------------
    const LIVE_CACHE_KEY = 'creata_inv_live_cache_v5';
    const LIVE_OK_TS_KEY = 'creata_inv_live_ok_ts_v1';
    const LIVE_CACHE_FIELDS = ['s', 'tp', 'mo', 'n', 'vr', 'f', 'c', 'tl', 'ct', 'md', 'cm', 'mt', 'm', 'p', 'pr', 'lt', 'baseLt', 'fe', 'fcomp', 'out_bod', 'out_pis'];
    const LIVE_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
    let liveCacheSaveTimer = null;
    let liveSyncFailStreak = 0;
    let lastLiveOkMs = 0;
    try {
        localStorage.removeItem('creata_inv_live_cache_v2');
        localStorage.removeItem('creata_inv_live_cache_v3');
        localStorage.removeItem('creata_inv_live_cache_v4');
        lastLiveOkMs = Number(localStorage.getItem(LIVE_OK_TS_KEY) || 0) || 0;
    } catch (e) {}

    async function gzipTextToB64(text) {
        const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
        const buf = new Uint8Array(await new Response(stream).arrayBuffer());
        let bin = '';
        const CHUNK = 0x8000;
        for (let i = 0; i < buf.length; i += CHUNK) {
            bin += String.fromCharCode.apply(null, buf.subarray(i, i + CHUNK));
        }
        return btoa(bin);
    }

    async function gunzipB64ToText(b64) {
        const binStr = atob(b64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).text();
    }

    function scheduleSaveLiveInventoryCache(items) {
        if (typeof CompressionStream === 'undefined' || !Array.isArray(items) || items.length === 0) return;
        if (liveCacheSaveTimer) clearTimeout(liveCacheSaveTimer);
        liveCacheSaveTimer = setTimeout(async function () {
            liveCacheSaveTimer = null;
            try {
                const rows = new Array(items.length);
                for (let i = 0; i < items.length; i++) {
                    const it = items[i] || {};
                    const r = LIVE_CACHE_FIELDS.map(k => (it[k] === null || it[k] === undefined) ? '' : it[k]);
                    r.push(Array.isArray(it.st) ? it.st : []);
                    rows[i] = r;
                }
                const gz = await gzipTextToB64(JSON.stringify({ v: 2, fields: LIVE_CACHE_FIELDS, wh: WAREHOUSES, rows: rows }));
                localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify({ ts: Date.now(), mcpOnly: true, gz: gz }));
            } catch (e) {
                // Si el almacenamiento del navegador está lleno, simplemente no se guarda el respaldo
            }
        }, 200);
    }

    async function restoreLiveInventoryCacheIfAny() {
        if (typeof DecompressionStream === 'undefined') return false;
        try {
            const raw = localStorage.getItem(LIVE_CACHE_KEY);
            if (!raw) return false;
            const obj = JSON.parse(raw);
            if (!obj || !obj.gz || !obj.ts || (Date.now() - Number(obj.ts)) > LIVE_CACHE_MAX_AGE_MS) return false;
            const isMcpAuthoritativeCache = Boolean(obj.mcpOnly);
            const data = JSON.parse(await gunzipB64ToText(obj.gz));
            if (!data || !Array.isArray(data.rows) || !Array.isArray(data.wh)) return false;
            if (data.wh.join('|') !== WAREHOUSES.join('|')) return false;
            const fieldList = Array.isArray(data.fields)
                ? data.fields
                : ((Number(data.v) || 1) >= 2 ? LIVE_CACHE_FIELDS : LIVE_CACHE_FIELDS.slice(0, 18));
            const items = [];
            for (let i = 0; i < data.rows.length; i++) {
                const r = data.rows[i];
                if (!Array.isArray(r)) continue;
                const it = {};
                for (let k = 0; k < fieldList.length; k++) it[fieldList[k]] = r[k];
                if (!isMcpAuthoritativeCache) it.f = '';
                if (it.fcomp === undefined) it.fcomp = '';
                const st = r[fieldList.length];
                it.st = (Array.isArray(st) && st.length === WAREHOUSES.length) ? st.map(v => Math.max(0, Number(v) || 0)) : emptyStocks();
                it._fromLiveInvSheet = true;
                if (cleanStr(it.s)) items.push(normalizeInventoryItemLive(it, null));
            }
            if (items.length === 0) return false;
            allItems = items;
            window.CREATA_INV_DATA = items;
            if (!lastLiveOkMs) lastLiveOkMs = Number(obj.ts) || 0;
            return true;
        } catch (e) {
            return false;
        }
    }

    function formatLiveOkStamp(ms) {
        if (!ms) return '';
        const d = new Date(ms);
        if (isNaN(d.getTime())) return '';
        return formatDateDMY(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }

    function setLiveConnectionStatus(ok) {
        let el = document.getElementById('invLiveStatus');
        if (ok) {
            liveSyncFailStreak = 0;
            lastLiveOkMs = Date.now();
            try { localStorage.setItem(LIVE_OK_TS_KEY, String(lastLiveOkMs)); } catch (e) {}
            if (el) el.style.display = 'none';
            return;
        }
        liveSyncFailStreak++;
        const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
        if (!isOffline && liveSyncFailStreak < 2) return;
        if (!el) {
            el = document.createElement('div');
            el.id = 'invLiveStatus';
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:70;max-width:calc(100vw - 24px);' +
                'padding:8px 14px;border-radius:999px;background:#252C32;color:#FFFFFF;font-size:11px;font-weight:700;' +
                'letter-spacing:.02em;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;';
            document.body.appendChild(el);
        }
        const stamp = formatLiveOkStamp(lastLiveOkMs);
        el.textContent = 'Sin conexión · mostrando el último inventario guardado' + (stamp ? ' (' + stamp + ')' : '');
        el.style.display = '';
    }

    function setErpLiveStatusBanner(rawBannerText) {
        const txt = cleanStr(rawBannerText);
        const isErpDown = /ERP\s+SIN\s+CONEXI[OÓ]N|SIN\s+CONEXI[OÓ]N\s+ERP/i.test(txt);
        let el = document.getElementById('invErpHealthBanner');
        if (!isErpDown) {
            if (el) el.style.display = 'none';
            return;
        }
        if (!el && typeof document !== 'undefined' && document.body) {
            el = document.createElement('div');
            el.id = 'invErpHealthBanner';
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:12px;bottom:52px;z-index:69;max-width:calc(100vw - 24px);' +
                'padding:7px 13px;border-radius:999px;background:#92400E;color:#FFFFFF;font-size:11px;font-weight:700;' +
                'letter-spacing:.01em;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none;';
            document.body.appendChild(el);
        }
        if (el) {
            el.textContent = '⚠️ ' + txt;
            el.style.display = '';
        }
    }

    let _invToastTimer = null;
    function showToast(msg) {
        const cleanMsg = cleanStr(msg);
        if (!cleanMsg || typeof document === 'undefined' || !document.body) return;
        let el = document.getElementById('invQuickToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'invQuickToast';
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;' +
                'max-width:calc(100vw - 32px);padding:9px 16px;border-radius:999px;background:#1F2937;color:#FFFFFF;' +
                'font-size:11px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.28);pointer-events:none;transition:opacity .2s;';
            document.body.appendChild(el);
        }
        el.textContent = cleanMsg;
        el.style.display = '';
        el.style.opacity = '1';
        if (_invToastTimer) clearTimeout(_invToastTimer);
        _invToastTimer = setTimeout(() => {
            if (el) {
                el.style.opacity = '0';
                setTimeout(() => { if (el) el.style.display = 'none'; }, 220);
            }
        }, 3200);
    }

    function normHeader(h) {
        return String(h || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function parseCsvText(csvText) {
        const rows = [];
        let row = [];
        let field = '';
        let inQuotes = false;
        for (let i = 0; i < csvText.length; i++) {
            const ch = csvText[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (csvText[i + 1] === '"') {
                        field += '"';
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    row.push(field);
                    field = '';
                } else if (ch === '\r') {
                    // ignore
                } else if (ch === '\n') {
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = '';
                } else {
                    field += ch;
                }
            }
        }
        if (field.length > 0 || row.length > 0) {
            row.push(field);
            rows.push(row);
        }
        return rows;
    }

    function restoreLpptOrdersFromLocalCache() {
        try {
            if (liveLpptBySku.size > 0) return true;
            const raw = localStorage.getItem(INV_LPPT_CACHE_KEY);
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data || !Array.isArray(data.entries)) return false;
            const restored = new Map();
            for (let i = 0; i < data.entries.length; i++) {
                const pair = data.entries[i];
                if (!Array.isArray(pair) || !pair[0] || !Array.isArray(pair[1])) continue;
                const list = pair[1].map(item => ({
                    fc: item.fcMs ? new Date(item.fcMs) : parseSheetDate(item.fcStr || ''),
                    fcStr: item.fcStr || '',
                    oc: item.oc || '',
                    fcomp: item.fcompMs ? new Date(item.fcompMs) : null,
                    fcompOrig: item.fcompOrigMs ? new Date(item.fcompOrigMs) : null,
                    free: Number(item.free) || 0,
                    nom: item.nom || '',
                    prov: item.prov || ''
                }));
                if (list.length > 0) restored.set(pair[0], list);
            }
            if (restored.size > 0) {
                liveLpptBySku = restored;
                return true;
            }
        } catch (e) {}
        return false;
    }

    let _lastLpptRawText = '';
    let _lastHoja1RawText = '';

    async function fetchLiveLpptOrders() {
        restoreLpptOrdersFromLocalCache();
        if (!LPPT_SHEET_ID) return;
        try {
            const url = 'https://docs.google.com/spreadsheets/d/' + LPPT_SHEET_ID +
                '/export?format=csv&gid=' + encodeURIComponent(LPPT_GID);
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) return;
            const text = await res.text();
            if (_lastLpptRawText && text === _lastLpptRawText && liveLpptBySku.size > 0) {
                return;
            }
            const rows = parseCsvText(text);
            if (rows.length < 3) return;
            _lastLpptRawText = text;

            const normUp = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
            const nextMap = new Map();
            let observedAnyFolio = false;
            for (let i = 2; i < rows.length; i++) {
                const r = rows[i];
                if (!r || r.length <= 9) continue;

                const folio = r.length > 12 ? cleanStr(r[12]) : '';
                const comAses = r.length > 19 ? String(r[19] || '') : '';
                if (folio && registerObservedFolio(folio, '')) {
                    observedAnyFolio = true;
                }
                if (comAses) {
                    const fMatches = comAses.match(/\b(?:PTC|CCB|DTC|PL|PRO|OUT|CED|ADM)\s*\d{2,7}\b/gi);
                    if (fMatches) {
                        for (let fm = 0; fm < fMatches.length; fm++) {
                            if (registerObservedFolio(fMatches[fm], '')) observedAnyFolio = true;
                        }
                    }
                }

                const sku = cleanStr(r[9]).toUpperCase();
                const oc = cleanStr(r[3]); // Columna D: Orden de compra
                if (!sku || !oc || sku === 'CLA00E') continue;

                const cliente = r.length > 15 ? cleanStr(r[15]) : '';
                const estatus = r.length > 16 ? normUp(r[16]) : '';
                const garantia = r.length > 17 ? normUp(r[17]) : '';
                const comComp = r.length > 18 ? normUp(r[18]) : '';
                const comAsesNorm = normUp(comAses);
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
                const rePrefixedHold = /\b[A-Z]{2,5}\s*\d{3,7}\s*\(\s*(\d+)\s*\)/gi;
                let pm;
                let foundPrefixedHold = false;
                while ((pm = rePrefixedHold.exec(comAses)) !== null) {
                    reserved += parseInt(pm[1], 10) || 0;
                    foundPrefixedHold = true;
                }
                const matches = !foundPrefixedHold ? comAses.match(/\((\d+)\)/g) : null;
                if (matches) {
                    for (let m = 0; m < matches.length; m++) {
                        reserved += parseInt(matches[m].slice(1, -1), 10) || 0;
                    }
                } else if (
                    !foundPrefixedHold &&
                    comAsesNorm &&
                    (/APARTAD|VENDID|NO DISPONIBLE|GARANTIA/.test(comAsesNorm) || /\b(?:PTC|CCB|DTC|PL|PRO|OUT|CED|ADM)\s*\d{2,7}\b/.test(comAsesNorm))
                ) {
                    continue;
                }
                const freeQty = Math.max(0, cant - reserved);
                if (freeQty <= 0) continue;

                const fcStr = cleanStr(r[2]); // Columna C: Fecha compra
                const fcompStr = r.length > 5 ? cleanStr(r[5]) : ''; // Columna F: Fecha compromiso proveedor
                const rawFcompDate = parseSheetDate(fcompStr);
                const bufferedFcompDate = rawFcompDate ? addDaysLocal(rawFcompDate, SUPPLIER_COMMITMENT_BUFFER_DAYS) : null;
                let list = nextMap.get(sku);
                if (!list) {
                    list = [];
                    nextMap.set(sku, list);
                }
                list.push({
                    fc: parseSheetDate(fcStr),
                    fcStr: fcStr,
                    oc: oc,
                    fcomp: bufferedFcompDate,
                    fcompOrig: rawFcompDate,
                    free: freeQty,
                    nom: r.length > 8 ? cleanStr(r[8]) : '',
                    prov: r.length > 1 ? cleanStr(r[1]) : ''
                });
            }
            if (nextMap.size > 0) {
                liveLpptBySku = nextMap;
                try {
                    const serializable = [];
                    nextMap.forEach((arr, k) => {
                        serializable.push([k, arr.map(e => ({
                            fcMs: (e.fc && !isNaN(e.fc.getTime())) ? e.fc.getTime() : 0,
                            fcStr: e.fcStr || '',
                            oc: e.oc || '',
                            fcompMs: (e.fcomp && !isNaN(e.fcomp.getTime())) ? e.fcomp.getTime() : 0,
                            fcompOrigMs: (e.fcompOrig && !isNaN(e.fcompOrig.getTime())) ? e.fcompOrig.getTime() : 0,
                            free: e.free || 0,
                            nom: e.nom || '',
                            prov: e.prov || ''
                        }))]);
                    });
                    localStorage.setItem(INV_LPPT_CACHE_KEY, JSON.stringify({ ts: Date.now(), entries: serializable }));
                } catch (eCacheLppt) {}
            }
            if (observedAnyFolio && activeAdvisorSession) {
                populateQuoteAdvisorControls();
            }
        } catch (err) {
            // Conservar último mapa LPPT en memoria si falla la red
        }
    }

    function gvizCellRaw(rowCells, idx) {
        if (idx < 0 || idx >= rowCells.length) return '';
        const c = rowCells[idx];
        if (!c) return '';
        if (c.v !== null && c.v !== undefined) return c.v;
        if (c.f !== null && c.f !== undefined) return c.f;
        return '';
    }

    function gvizCellFormatted(rowCells, idx) {
        if (idx < 0 || idx >= rowCells.length) return '';
        const c = rowCells[idx];
        if (!c) return '';
        if (c.f !== null && c.f !== undefined && String(c.f).trim() !== '') return c.f;
        if (c.v !== null && c.v !== undefined) return c.v;
        return '';
    }

    function normalizeLeadTimeVal(rawVal) {
        const s = cleanStr(rawVal);
        if (!s) return '';
        const n = Number(s);
        if (!isNaN(n)) return n >= 0 ? Math.round(n) : '';
        return s;
    }

    function computeLpptAndLeadTime(skuUpper, baseLtRaw, invLpptVal, invFeStr, prevItem, provHint) {
        const baseLtNum = Number(baseLtRaw);
        const validBaseLt = (!isNaN(baseLtNum) && isFinite(baseLtNum) && baseLtNum > 0) ? Math.round(baseLtNum) : '';
        const entries = liveLpptBySku.get(skuUpper);
        const resolvedProv = cleanStr(provHint)
            || cleanStr(prevItem && prevItem.p)
            || (entries && entries.length > 0 ? cleanStr(entries[0] && entries[0].prov) : '');
        const isComprasDateProv = isComprasManagedDateProvider(resolvedProv)
            || (entries && entries.length > 0 && !cleanStr(provHint) && !cleanStr(prevItem && prevItem.p) && entries.some(e => isComprasManagedDateProvider(e && e.prov)));

        if (isComprasDateProv) {
            let lpptQty = 0;
            if (entries && entries.length > 0) {
                for (let k = 0; k < entries.length; k++) {
                    lpptQty += (entries[k] && entries[k].free) || 0;
                }
            } else {
                lpptQty = Math.max(0, Number(invLpptVal) || 0);
            }
            return {
                lpptQty: lpptQty,
                lt: '',
                baseLt: validBaseLt,
                fe: COMPRAS_DATE_NOTICE,
                fcomp: ''
            };
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (entries && entries.length > 0) {
            let lpptQty = 0;
            let bestArr = null;
            let bestComp = null;

            for (let k = 0; k < entries.length; k++) {
                const e = entries[k];
                lpptQty += e.free;

                if (e.fcomp) {
                    if (
                        !bestComp ||
                        (e.fcomp >= today && (bestComp < today || e.fcomp < bestComp)) ||
                        (e.fcomp < today && bestComp < today && e.fcomp > bestComp)
                    ) {
                        bestComp = e.fcomp;
                    }
                }

                let dCompraLt = null;
                if (e.fc && validBaseLt) {
                    dCompraLt = new Date(e.fc.getTime());
                    dCompraLt.setDate(dCompraLt.getDate() + validBaseLt);
                }

                let arr = null;
                if (e.fcomp && e.fcomp >= today) {
                    arr = e.fcomp;
                } else if (dCompraLt && (!e.fcomp || dCompraLt > e.fcomp)) {
                    arr = dCompraLt;
                } else {
                    arr = e.fcomp || dCompraLt;
                }

                if (arr) {
                    if (
                        !bestArr ||
                        (arr >= today && (bestArr < today || arr < bestArr)) ||
                        (arr < today && bestArr < today && arr > bestArr)
                    ) {
                        bestArr = arr;
                    }
                }
            }

            if (!bestArr && invFeStr) {
                bestArr = parseSheetDate(invFeStr);
            }
            const feFormatted = bestArr
                ? formatDateDMY(bestArr)
                : (cleanStr(invFeStr) || 'Sin piezas solicitadas');
            const fcompFormatted = bestComp ? formatDateDMY(bestComp) : '';
            const remDays = bestArr
                ? Math.max(0, Math.round((bestArr.getTime() - today.getTime()) / 86400000))
                : validBaseLt;

            return {
                lpptQty: lpptQty,
                lt: remDays,
                baseLt: validBaseLt,
                fe: feFormatted,
                fcomp: fcompFormatted
            };
        }

        const fallbackQty = Math.max(0, Number(invLpptVal) || 0);
        const feClean = cleanStr(invFeStr) || (prevItem && cleanStr(prevItem.fe)) || 'Sin piezas solicitadas';
        const parsedFe = parseSheetDate(feClean);
        let ltOut = validBaseLt;
        if (fallbackQty > 0 && parsedFe) {
            ltOut = Math.max(0, Math.round((parsedFe.getTime() - today.getTime()) / 86400000));
        } else if (prevItem && prevItem.lt !== undefined && prevItem.lt !== '') {
            ltOut = prevItem.lt;
        }

        return {
            lpptQty: fallbackQty,
            lt: ltOut,
            baseLt: validBaseLt || (prevItem && prevItem.baseLt) || '',
            fe: feClean,
            fcomp: fallbackQty > 0 ? ((prevItem && cleanStr(prevItem.fcomp)) || '') : ''
        };
    }

    const mcpCatalogPhotosBySku = new Map();
    let mcpCatalogAuthoritativeLoaded = false;
    let lastMcpPhotoSyncMs = 0;

    function applyLiveGvizTable(table) {
        if (!table || !Array.isArray(table.rows) || !Array.isArray(table.cols)) return false;

        let headers = table.cols.map(c => normHeader((c && c.label) || ''));
        let startRowIdx = 0;

        if (!headers[0] && table.rows.length > 0 && Array.isArray(table.rows[0].c)) {
            headers = table.rows[0].c.map(cell => normHeader((cell && cell.v != null) ? cell.v : ''));
            startRowIdx = 1;
        }

        function findCol(names) {
            const list = Array.isArray(names) ? names : [names];
            for (let k = 0; k < list.length; k++) {
                const idx = headers.indexOf(normHeader(list[k]));
                if (idx !== -1) return idx;
            }
            return -1;
        }

        function resolveWarehouseCol(whLabel) {
            const raw = String(whLabel || '').trim();
            const noParens = raw.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
            const candidates = [raw, noParens];
            if (/^(LPPT|LLPT)$/i.test(noParens)) {
                candidates.push('LPPT', 'LLPT');
            }
            return findCol(candidates);
        }

        const colSku = findCol('SKU');
        const colCedis = findCol(['CEDIS BODEGA', 'CEDIS (BODEGA)', 'CEDIS']);
        const colCasa = findCol(['CASA CREATA BODEGA', 'CASA CREATA (BODEGA)', 'CASA CREATA']);

        if (colSku === -1 || colCedis === -1 || colCasa === -1) {
            return false;
        }

        const colTp = findCol('TIPO DE PRODUCTO');
        const colMo = findCol('MODELO');
        const colNombre = findCol('NOMBRE');
        const colVar = findCol('VARIANTE');
        const colCat = findCol('CATEGORIA');
        const colTela = findCol('TELA');
        const colColorTela = findCol('COLOR DE TELA');
        const colMadera = findCol('MADERA');
        const colColorMadera = findCol('COLOR DE MADERA');
        const colMat = findCol('MATERIALES');
        const colMed = findCol('MEDIDAS');
        const colProv = findCol('PROVEEDOR');
        const colPrecio = findCol(['PRECIO DE LISTA', 'PRECIO LISTA', 'PRECIO']);
        const colLt = findCol(['TIEMPO DE ENTREGA (DIAS)', 'TIEMPO DE ENTREGA']);
        const colFe = findCol(['FECHA ESTIMADA DE LLEGADA', 'FECHA ESTIMADA']);
        const colLiveStatus = findCol(['ULTIMA ACTUALIZACION EN VIVO', 'ULTIMA ACTUALIZACION']);
        const whCols = WAREHOUSES.map(wh => resolveWarehouseCol(wh));
        let colOutBod = findCol(['OUTLET COLOSIO (BODEGA)', 'OUTLET COLOSIO BODEGA', 'OUTLET (BODEGA)', 'OUTLET BODEGA', 'OUTLET COLOCIO (BODEGA)', 'OUTLET COLOCIO BODEGA']);
        let colOutPis = findCol(['OUTLET COLOSIO (PISO)', 'OUTLET COLOSIO PISO', 'OUTLET (PISO)', 'OUTLET PISO', 'OUTLET COLOCIO (PISO)', 'OUTLET COLOCIO PISO']);
        if (colOutBod === -1 && headers.length > 30 && /OUTLET/i.test(headers[30] || '')) colOutBod = 30;
        if (colOutPis === -1 && headers.length > 31 && /OUTLET/i.test(headers[31] || '')) colOutPis = 31;

        const liveItems = [];
        const seenLiveSkus = new Set();
        let erpBannerText = '';

        for (let i = startRowIdx; i < table.rows.length; i++) {
            const rowCells = (table.rows[i] && table.rows[i].c) || [];
            const sku = cleanStr(gvizCellRaw(rowCells, colSku));
            // Estado ERP (INVENTARIO_EN_VIVO!AV2): puede estar en la primera fila de datos (con SKU) o en filas sin SKU
            if (!erpBannerText && colLiveStatus !== -1) {
                const candBanner = cleanStr(gvizCellFormatted(rowCells, colLiveStatus) || gvizCellRaw(rowCells, colLiveStatus));
                if (candBanner && /EN\s+VIVO|ERP|LPPT/i.test(candBanner)) {
                    erpBannerText = candBanner;
                }
            }
            if (!sku || sku.toUpperCase() === 'SKU') {
                continue;
            }
            const skuUpper = sku.toUpperCase();
            seenLiveSkus.add(skuUpper);
            const prevIt = bySkuMap.get(skuUpper);

            const st = new Array(WAREHOUSES.length);
            for (let w = 0; w < WAREHOUSES.length; w++) {
                const wIdx = whCols[w];
                const rawStock = wIdx !== -1 ? gvizCellRaw(rowCells, wIdx) : 0;
                const numStock = Number(rawStock);
                st[w] = (!isNaN(numStock) && isFinite(numStock)) ? Math.max(0, Math.round(numStock)) : 0;
            }
            const rawOutBod = colOutBod !== -1 ? Number(gvizCellRaw(rowCells, colOutBod)) : (prevIt && prevIt.out_bod !== undefined ? Number(prevIt.out_bod) : 0);
            const rawOutPis = colOutPis !== -1 ? Number(gvizCellRaw(rowCells, colOutPis)) : (prevIt && prevIt.out_pis !== undefined ? Number(prevIt.out_pis) : 0);
            const outBodVal = (!isNaN(rawOutBod) && isFinite(rawOutBod)) ? Math.max(0, Math.round(rawOutBod)) : 0;
            const outPisVal = (!isNaN(rawOutPis) && isFinite(rawOutPis)) ? Math.max(0, Math.round(rawOutPis)) : 0;

            const baseLtVal = normalizeLeadTimeVal(gvizCellRaw(rowCells, colLt));
            const rawFe = colFe !== -1 ? cleanStr(gvizCellFormatted(rowCells, colFe)) : '';
            const rawProvLive = colProv >= 0 ? cleanStr(gvizCellRaw(rowCells, colProv)) : cleanStr(prevIt && prevIt.p);
            const lpptInfo = computeLpptAndLeadTime(skuUpper, baseLtVal, st[0], rawFe, prevIt, rawProvLive);

            if (isLpptWarehouse(WAREHOUSES[0])) {
                st[0] = lpptInfo.lpptQty;
            }

            const rawPrCell = colPrecio !== -1 ? gvizCellRaw(rowCells, colPrecio) : '';
            const rawPr = (rawPrCell !== '' && rawPrCell !== null && rawPrCell !== undefined)
                ? rawPrCell
                : (colPrecio !== -1 ? gvizCellFormatted(rowCells, colPrecio) : '');
            const erpFallbackPr = liveErpPricesBySku.get(skuUpper) || '';
            const prFormatted = formatPrice(rawPr) || formatPrice(erpFallbackPr) || '';

            // Fuente canónica única de inventario: INVENTARIO_EN_VIVO para existencias/metadatos, y MCP nube exclusivamente para fotos (.f).
            const liveCol = (colIdx, prevVal) => (colIdx >= 0 ? cleanStr(gvizCellRaw(rowCells, colIdx)) : cleanStr(prevVal));
            liveItems.push(normalizeInventoryItemLive({
                s: sku,
                _fromLiveInvSheet: true,
                tp: liveCol(colTp, prevIt && prevIt.tp),
                mo: liveCol(colMo, prevIt && prevIt.mo),
                n: liveCol(colNombre, prevIt && prevIt.n) || sku,
                vr: liveCol(colVar, prevIt && prevIt.vr),
                f: mcpCatalogAuthoritativeLoaded
                    ? (mcpCatalogPhotosBySku.get(skuUpper) || '')
                    : (mcpCatalogPhotosBySku.get(skuUpper) || cleanStr(prevIt && prevIt.f)),
                c: liveCol(colCat, prevIt && prevIt.c),
                tl: liveCol(colTela, prevIt && prevIt.tl),
                ct: liveCol(colColorTela, prevIt && prevIt.ct),
                md: liveCol(colMadera, prevIt && prevIt.md),
                cm: liveCol(colColorMadera, prevIt && prevIt.cm),
                mt: liveCol(colMat, prevIt && prevIt.mt),
                m: liveCol(colMed, prevIt && prevIt.m),
                p: liveCol(colProv, prevIt && prevIt.p),
                pr: prFormatted,
                lt: lpptInfo.lt,
                baseLt: lpptInfo.baseLt,
                fe: lpptInfo.fe,
                fcomp: lpptInfo.fcomp,
                out_bod: outBodVal,
                out_pis: outPisVal,
                st: st
            }, null));
        }

        // Si existe un producto nuevo en el catálogo ERP de S Mueblería (plantilla!AE:AH) que aún no está en INVENTARIO_EN_VIVO, agregarlo y completarlo en automático
        if (liveErpCatalogBySku.size > 0) {
            rebuildLiveAutoVocab(liveItems);
            liveErpCatalogBySku.forEach((erpMeta, skuUpper) => {
                if (!skuUpper || seenLiveSkus.has(skuUpper)) return;
                seenLiveSkus.add(skuUpper);
                const prevIt = bySkuMap.get(skuUpper) || null;
                const st = emptyStocks();
                const lpptInfo = computeLpptAndLeadTime(skuUpper, '', 0, '', prevIt);
                if (isLpptWarehouse(WAREHOUSES[0])) {
                    st[0] = lpptInfo.lpptQty;
                }
                liveItems.push(normalizeInventoryItemLive({
                    s: erpMeta.sku || skuUpper,
                    tp: (prevIt && prevIt.tp) || '',
                    mo: (erpMeta && erpMeta.mo) || (prevIt && prevIt.mo) || '',
                    n: (erpMeta && erpMeta.n) || (prevIt && prevIt.n) || skuUpper,
                    vr: (prevIt && prevIt.vr) || '',
                    f: mcpCatalogAuthoritativeLoaded
                        ? (mcpCatalogPhotosBySku.get(skuUpper) || '')
                        : (mcpCatalogPhotosBySku.get(skuUpper) || cleanStr(prevIt && prevIt.f)),
                    c: (prevIt && prevIt.c) || '',
                    tl: (prevIt && prevIt.tl) || '',
                    ct: (prevIt && prevIt.ct) || '',
                    md: (prevIt && prevIt.md) || '',
                    cm: (prevIt && prevIt.cm) || '',
                    mt: (prevIt && prevIt.mt) || '',
                    m: (prevIt && prevIt.m) || '',
                    p: (prevIt && prevIt.p) || '',
                    pr: formatPrice(erpMeta && erpMeta.pr) || (prevIt && formatPrice(prevIt.pr)) || '',
                    lt: lpptInfo.lt,
                    baseLt: lpptInfo.baseLt,
                    fe: lpptInfo.fe,
                    fcomp: lpptInfo.fcomp,
                    st: st
                }, prevIt));
            });
        }

        // Si viene una pieza nueva en la LPPT que aún no está en INVENTARIO_EN_VIVO ni en plantilla!AE:AH, registrarla en memoria (solo será cotizable si tiene precio ERP válido)
        if (liveLpptBySku.size > 0) {
            rebuildLiveAutoVocab(liveItems);
            liveLpptBySku.forEach((entries, skuUpper) => {
                if (!skuUpper || seenLiveSkus.has(skuUpper) || !entries || entries.length === 0) return;
                seenLiveSkus.add(skuUpper);
                const prevIt = bySkuMap.get(skuUpper) || null;
                const firstEntry = entries[0] || {};
                const st = emptyStocks();
                const lpptInfo = computeLpptAndLeadTime(skuUpper, '', 0, '', prevIt);
                if (isLpptWarehouse(WAREHOUSES[0])) {
                    st[0] = lpptInfo.lpptQty;
                }
                if (st[0] <= 0) return;
                const erpFallbackPr = liveErpPricesBySku.get(skuUpper) || '';
                liveItems.push(normalizeInventoryItemLive({
                    s: skuUpper,
                    tp: (prevIt && prevIt.tp) || '',
                    mo: (prevIt && prevIt.mo) || '',
                    n: firstEntry.nom || (prevIt && prevIt.n) || skuUpper,
                    vr: (prevIt && prevIt.vr) || '',
                    f: mcpCatalogAuthoritativeLoaded
                        ? (mcpCatalogPhotosBySku.get(skuUpper) || '')
                        : (mcpCatalogPhotosBySku.get(skuUpper) || cleanStr(prevIt && prevIt.f)),
                    c: (prevIt && prevIt.c) || '',
                    tl: (prevIt && prevIt.tl) || '',
                    ct: (prevIt && prevIt.ct) || '',
                    md: (prevIt && prevIt.md) || '',
                    cm: (prevIt && prevIt.cm) || '',
                    mt: (prevIt && prevIt.mt) || '',
                    m: (prevIt && prevIt.m) || '',
                    p: firstEntry.prov || (prevIt && prevIt.p) || '',
                    pr: formatPrice(erpFallbackPr) || (prevIt && formatPrice(prevIt.pr)) || '',
                    lt: lpptInfo.lt,
                    baseLt: lpptInfo.baseLt,
                    fe: lpptInfo.fe,
                    fcomp: lpptInfo.fcomp,
                    st: st
                }, prevIt));
            });
        }

        if (liveItems.length === 0) return false;
        setErpLiveStatusBanner(erpBannerText);

        // Enriquecimiento descriptivo SOLO LECTURA desde Base de Datos Generales (fallback automático a S Mueblería)
        try { applyDatosGeneralEnrichmentToItems(liveItems); } catch (eDgEnrich) {}

        liveItems.sort((a, b) =>
            compareAlphaEs(a.n || a.s, b.n || b.s) ||
            String(a.s || '').localeCompare(String(b.s || ''))
        );

        const nextSig = computeItemsSignature(liveItems);
        if (nextSig !== lastLiveSignature) {
            lastLiveSignature = nextSig;
            // Guardar respaldo offline limpio (antes de overrides locales) para evitar arrastrar ediciones viejas
            const cleanLiveCacheSnapshot = liveItems.map(x => Object.assign({}, x, { st: Array.isArray(x.st) ? x.st.slice() : [] }));
            if (typeof window.seedBaselinePhysicalSkusForNotifications === 'function' && Array.isArray(allItems) && allItems.length > 0) {
                try { window.seedBaselinePhysicalSkusForNotifications(allItems); } catch (eSeedNotif) {}
            }
            allItems = liveItems;
            window.CREATA_INV_DATA = liveItems;
            applyAllProductOverridesToCatalog();
            indexItemsAndGroups();
            if (typeof window.ingestPhysicalSkusForNotifications === 'function') {
                try { window.ingestPhysicalSkusForNotifications(allItems); } catch (eIngNotif) {}
            }
            scheduleSaveLiveInventoryCache(cleanLiveCacheSnapshot);

            const inp = document.getElementById('invSearchInput');
            applyFilter(inp ? inp.value : '', true);
            if (typeof tryFulfillPendingWorkspaceDetailRestore === 'function') {
                tryFulfillPendingWorkspaceDetailRestore();
            }

            const modalEl = document.getElementById('productDetailModal');
            const isModalOpen = modalEl && modalEl.classList.contains('open');
            if (isModalOpen) {
                if (currentDetailItem) {
                    const prevItem = currentDetailItem;
                    const refreshed = bySkuMap.get(String(currentDetailItem.s).toUpperCase());
                    if (refreshed) {
                        const prevStockSig = Array.isArray(prevItem.st) ? prevItem.st.join('|') : '';
                        const nextStockSig = Array.isArray(refreshed.st) ? refreshed.st.join('|') : '';
                        const itemChanged = (
                            prevStockSig !== nextStockSig ||
                            prevItem.pr !== refreshed.pr ||
                            prevItem.out_bod !== refreshed.out_bod ||
                            prevItem.out_pis !== refreshed.out_pis ||
                            prevItem.p !== refreshed.p ||
                            prevItem.f !== refreshed.f ||
                            prevItem.lt !== refreshed.lt ||
                            prevItem.fe !== refreshed.fe ||
                            prevItem.fcomp !== refreshed.fcomp ||
                            prevItem.n !== refreshed.n
                        );
                        currentDetailItem = refreshed;
                        if (currentGroup) {
                            const updatedGrp = resolveActiveGroup(refreshed._groupKey);
                            currentGroup = (updatedGrp && updatedGrp.items.length > 1) ? updatedGrp : null;
                        }
                        if (itemChanged) {
                            const crumbVisible = !document.getElementById('detGroupCrumb').classList.contains('hidden');
                            renderDetailModal(currentDetailItem, crumbVisible && !!currentGroup);
                        }
                    } else {
                        closeProductDetail();
                    }
                } else if (currentGroup) {
                    const refreshedGrp = resolveActiveGroup(currentGroup.key);
                    if (refreshedGrp && refreshedGrp.items.length > 1) {
                        renderGroupVariantsStep(refreshedGrp);
                    } else if (refreshedGrp && refreshedGrp.items.length === 1) {
                        openProductDetail(refreshedGrp.items[0].s, false);
                    } else {
                        closeProductDetail();
                    }
                }
            }
        } else if (typeof tryFulfillPendingWorkspaceDetailRestore === 'function') {
            tryFulfillPendingWorkspaceDetailRestore();
        }

        return true;
    }

    function tryGvizSource(sheetId, queryParam) {
        return new Promise((resolve) => {
            if (!sheetId) {
                resolve(false);
                return;
            }
            const cbName = '__creataInvGviz_' + Date.now() + '_' + Math.floor(Math.random() * 99999);
            const script = document.createElement('script');
            const timer = setTimeout(() => {
                cleanup();
                resolve(false);
            }, 7000);

            function cleanup() {
                clearTimeout(timer);
                window[cbName] = function () {};
                setTimeout(() => {
                    try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
                }, 60000);
                if (script.parentNode) script.parentNode.removeChild(script);
            }

            window[cbName] = function (resp) {
                cleanup();
                if (!resp || !resp.table) {
                    resolve(false);
                    return;
                }
                resolve(applyLiveGvizTable(resp.table));
            };

            script.onerror = function () {
                cleanup();
                resolve(false);
            };
            script.src = 'https://docs.google.com/spreadsheets/d/' + sheetId +
                '/gviz/tq?tqx=responseHandler:' + cbName +
                '&' + queryParam + '&_t=' + Date.now();
            document.head.appendChild(script);
        });
    }

    async function tryWebAppLiveSync() {
        try {
            const tok = cleanStr(activeAdvisorSession && activeAdvisorSession.authToken);
            if (!tok) return false;
            const json = await callInvWebAppPost('cm_inventory', {
                authToken: tok,
                sheetId: META.sheetId,
                tab: META.tabName || 'INVENTARIO_EN_VIVO'
            }, 15000, true);
            if (json && json.ok && Array.isArray(json.rows) && json.rows.length > 1) {
                const fakeTable = {
                    cols: json.rows[0].map(h => ({ label: String(h || '') })),
                    rows: json.rows.slice(1).map(r => ({ c: r.map(v => ({ v: v })) }))
                };
                return applyLiveGvizTable(fakeTable);
            }
        } catch (e) {}
        return false;
    }

    let mcpPhotoSyncInFlight = false;
    let mcpPhotoPendingForceRefresh = false;
    let mcpTaxonomySyncInFlight = false;
    let mcpTaxonomyPendingForceRefresh = false;
    let mcpTaxonomyRevision = 0;
    const MCP_TAXONOMY_CACHE_STORAGE_KEY = 'creata_mcp_taxonomy_cache_v1';
    const MCP_TAXONOMY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const MCP_PHOTOS_CACHE_STORAGE_KEY = 'creata_mcp_photos_cache_v1';
    const MCP_PHOTOS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const MCP_RETRY_DELAYS_MS = [15000, 45000, 120000];
    const mcpRetryState = {
        photos: { attempts: 0, timer: null },
        taxonomy: { attempts: 0, timer: null }
    };
    const mcpCatalogRevBySku = new Map();
    const mcpTaxonomyPhotoByOverrideKey = new Map();
    const mcpTaxonomyAssetsByCategory = {
        portadas: [],
        tela_madera: [],
        telas: [],
        maderas: [],
        materiales: []
    };
    let lastMcpTaxonomySyncMs = 0;

    function emitCreataMcpAssetsUpdated(kind, count) {
        try {
            if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
            const detail = { kind: cleanStr(kind) || 'mcp', count: Number(count) || 0, ts: Date.now() };
            const ev = (typeof CustomEvent === 'function')
                ? new CustomEvent('creata-mcp-assets-updated', { detail: detail })
                : { type: 'creata-mcp-assets-updated', detail: detail };
            window.dispatchEvent(ev);
        } catch (eEmitMcp) {}
    }

    function recordMcpDiagStatus(channel, code, detail) {
        try {
            const entry = {
                channel: cleanStr(channel) || 'mcp',
                code: cleanStr(code) || 'unknown',
                detail: cleanStr(detail),
                ts: Date.now()
            };
            if (typeof window !== 'undefined') {
                if (!window.__CREATA_MCP_DIAG__ || typeof window.__CREATA_MCP_DIAG__ !== 'object') {
                    window.__CREATA_MCP_DIAG__ = {};
                }
                window.__CREATA_MCP_DIAG__[entry.channel] = entry;
            }
            const userEmail = cleanStr(activeAdvisorSession && activeAdvisorSession.correo).toLowerCase();
            if (userEmail === 'kevin.reyna@grupoanipa.com' && typeof console !== 'undefined' && typeof console.warn === 'function') {
                console.warn('[Creata MCP][' + entry.channel + '] ' + entry.code + (entry.detail ? ': ' + entry.detail : ''));
            }
        } catch (eDiag) {}
    }

    function resetMcpRetry(channel) {
        const st = mcpRetryState[channel];
        if (!st) return;
        st.attempts = 0;
        if (st.timer) {
            try { clearTimeout(st.timer); } catch (eClr) {}
            st.timer = null;
        }
    }

    function scheduleMcpRetry(channel) {
        const st = mcpRetryState[channel];
        if (!st || st.timer || st.attempts >= MCP_RETRY_DELAYS_MS.length) return;
        const delay = MCP_RETRY_DELAYS_MS[st.attempts++];
        st.timer = setTimeout(function () {
            st.timer = null;
            if (channel === 'photos') {
                syncMcpCatalogPhotosLive(false).catch(() => false);
            } else if (channel === 'taxonomy') {
                syncMcpTaxonomyAssetsLive(false).catch(() => false);
            }
        }, delay);
    }

    async function resolveOrRenewMcpAuthToken(forceMint) {
        if (!forceMint) {
            const cur = cleanStr(activeAdvisorSession && activeAdvisorSession.authToken);
            if (cur) return cur;
        }
        if (typeof renewInvAuthTokenIfPossible === 'function' && activeAdvisorSession && cleanStr(activeAdvisorSession.correo)) {
            try {
                const renewed = cleanStr(await renewInvAuthTokenIfPossible(activeAdvisorSession, forceMint === true));
                if (renewed) return renewed;
            } catch (eRenew) {}
        }
        return forceMint ? '' : cleanStr(activeAdvisorSession && activeAdvisorSession.authToken);
    }

    function saveMcpPhotosCacheToStorage() {
        try {
            if (typeof localStorage === 'undefined' || !localStorage || mcpCatalogPhotosBySku.size === 0) return;
            const bySku = {};
            mcpCatalogPhotosBySku.forEach((v, k) => {
                if (k && v) bySku[k] = v;
            });
            localStorage.setItem(MCP_PHOTOS_CACHE_STORAGE_KEY, JSON.stringify({ ts: Date.now(), bySku: bySku }));
        } catch (ePhotoCacheSave) {}
    }

    function syncMcpDomTelemetry() {
        try {
            if (typeof document === 'undefined' || !document.documentElement || typeof document.documentElement.setAttribute !== 'function') return;
            document.documentElement.setAttribute('data-mcp-photos', String(mcpCatalogPhotosBySku.size));
            const portCnt = Array.isArray(mcpTaxonomyAssetsByCategory.portadas) ? mcpTaxonomyAssetsByCategory.portadas.length : 0;
            document.documentElement.setAttribute('data-mcp-portadas', String(portCnt));
        } catch (eDomTel) {}
    }

    function applyMcpPhotosCacheToAllItems() {
        let applied = 0;
        if (mcpCatalogPhotosBySku.size > 0 && Array.isArray(allItems) && allItems.length > 0) {
            for (let j = 0; j < allItems.length; j++) {
                const it = allItems[j];
                if (!it || !it.s || cleanStr(it.f)) continue;
                const cachedUrl = mcpCatalogPhotosBySku.get(cleanStr(it.s).toUpperCase());
                if (cachedUrl) {
                    it.f = cachedUrl;
                    applied++;
                }
            }
        }
        syncMcpDomTelemetry();
        return applied;
    }

    async function fetchMcpPublicPhotosViaGet(thumbWidth) {
        if (typeof fetch !== 'function') return null;
        const w = Math.max(100, Math.min(2200, parseInt(thumbWidth || 900, 10) || 900));
        // 1) Lectura directa rápida contra Cloudflare Worker público (sin API key)
        if (typeof MCP_FOTOS_CLOUD_DEFAULT_URL === 'string' && MCP_FOTOS_CLOUD_DEFAULT_URL) {
            const wCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const wTimer = wCtrl ? setTimeout(function () { wCtrl.abort(); }, 10000) : null;
            try {
                const wResp = await fetch(MCP_FOTOS_CLOUD_DEFAULT_URL.replace(/\/+$/, '') + '/api/v1/public/photos?w=' + w, {
                    method: 'GET',
                    mode: 'cors',
                    cache: 'default',
                    signal: wCtrl ? wCtrl.signal : undefined
                });
                if (wResp && wResp.ok) {
                    const wJson = await wResp.json();
                    if (wJson && wJson.ok === true && wJson.bySku && typeof wJson.bySku === 'object') {
                        return wJson;
                    }
                }
            } catch (eWorkerPh) {
                // Respaldo transparente a Apps Script proxy
            } finally {
                if (wTimer) clearTimeout(wTimer);
            }
        }
        // 2) Respaldo vía Apps Script
        if (!CANONICAL_WEBAPP_URL) return null;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(function () { controller.abort(); }, 45000) : null;
        try {
            const resp = await fetch(CANONICAL_WEBAPP_URL + '?action=mcp_public_photos&w=' + w, {
                method: 'GET',
                cache: 'no-store',
                signal: controller ? controller.signal : undefined
            });
            if (!resp || !resp.ok) return null;
            return await resp.json();
        } catch (ePubPh) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function fetchMcpPublicAssetsViaGet(cat, page, pageSize) {
        if (typeof fetch !== 'function') return null;
        const catNorm = String(cat || '').trim().toLowerCase();
        const pg = Math.max(1, parseInt(page || 1, 10) || 1);
        const ps = Math.max(1, Math.min(500, parseInt(pageSize || 200, 10) || 200));
        // 1) Lectura directa rápida contra Cloudflare Worker público (sin API key)
        if (typeof MCP_FOTOS_CLOUD_DEFAULT_URL === 'string' && MCP_FOTOS_CLOUD_DEFAULT_URL &&
            /^(?:portadas|tela_madera|telas|maderas|materiales)$/.test(catNorm)) {
            const wCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const wTimer = wCtrl ? setTimeout(function () { wCtrl.abort(); }, 10000) : null;
            try {
                const wUrl = MCP_FOTOS_CLOUD_DEFAULT_URL.replace(/\/+$/, '') +
                    '/api/v1/public/assets?category=' + encodeURIComponent(catNorm) +
                    '&page=' + encodeURIComponent(pg) +
                    '&page_size=' + encodeURIComponent(ps) + '&w=900';
                const wResp = await fetch(wUrl, {
                    method: 'GET',
                    mode: 'cors',
                    cache: 'default',
                    signal: wCtrl ? wCtrl.signal : undefined
                });
                if (wResp && wResp.ok) {
                    const wJson = await wResp.json();
                    if (wJson && wJson.ok === true && Array.isArray(wJson.items)) {
                        return wJson;
                    }
                }
            } catch (eWorkerAss) {
                // Respaldo transparente a Apps Script proxy
            } finally {
                if (wTimer) clearTimeout(wTimer);
            }
        }
        // 2) Respaldo vía Apps Script
        if (!CANONICAL_WEBAPP_URL) return null;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(function () { controller.abort(); }, 18000) : null;
        try {
            const url = CANONICAL_WEBAPP_URL +
                '?action=mcp_public_assets&category=' + encodeURIComponent(catNorm) +
                '&page=' + encodeURIComponent(pg) +
                '&pageSize=' + encodeURIComponent(ps) + '&w=900';
            const resp = await fetch(url, {
                method: 'GET',
                cache: 'no-store',
                signal: controller ? controller.signal : undefined
            });
            if (!resp || !resp.ok) return null;
            return await resp.json();
        } catch (ePubAss) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    (function hydrateMcpPhotosFromLocalStorage() {
        try {
            if (typeof localStorage === 'undefined' || !localStorage) return;
            const raw = localStorage.getItem(MCP_PHOTOS_CACHE_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.bySku || typeof parsed.bySku !== 'object') return;
            if (parsed.ts && (Date.now() - Number(parsed.ts)) > MCP_PHOTOS_CACHE_TTL_MS) return;
            const keys = Object.keys(parsed.bySku);
            let loadedCount = 0;
            for (let i = 0; i < keys.length; i++) {
                const sk = cleanStr(keys[i]).toUpperCase();
                const url = cleanStr(parsed.bySku[keys[i]]);
                if (sk && url && /^https?:\/\//i.test(url)) {
                    mcpCatalogPhotosBySku.set(sk, url);
                    loadedCount++;
                }
            }
            if (loadedCount > 0) {
                applyMcpPhotosCacheToAllItems();
            }
        } catch (ePhotoCacheLoad) {}
    })();

    function registerMcpTaxonomyAssetsList(category, items) {
        const cat = cleanStr(category).toLowerCase();
        if (!cat || !Array.isArray(items)) return false;
        mcpTaxonomyAssetsByCategory[cat] = items.slice();
        const prefixMap = {
            portadas: 'VCOV:',
            tela_madera: 'VTMD:',
            telas: 'VFAB:',
            maderas: 'VWOD:',
            materiales: 'VMAT:'
        };
        const prefix = prefixMap[cat];
        if (prefix && typeof compactVisualOverrideKey === 'function') {
            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                if (!it) continue;
                const fid = cleanStr(it.file_id || '');
                const rawName = (typeof cleanMcpTaxonomyAssetLabel === 'function')
                    ? cleanMcpTaxonomyAssetLabel(it.display_name || it.label || it.file_name || it.raw_name || '')
                    : cleanStr(it.display_name || it.label || it.file_name || it.raw_name || '')
                        .replace(/\.[a-z0-9]{2,5}$/i, '')
                        .replace(/\.[a-z0-9]{2,5}$/i, '')
                        .replace(/[_]+/g, ' ')
                        .replace(/\s+/g, ' ')
                        .trim();
                if (!rawName) continue;
                const ovKey = compactVisualOverrideKey(prefix, rawName);
                const url = cleanStr(it.drive_view_url || it.url_drive || it.thumbnail_url || (fid ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : ''));
                if (ovKey && url) {
                    mcpTaxonomyPhotoByOverrideKey.set(ovKey, url);
                }
            }
        }
        mcpTaxonomyRevision++;
        if (typeof invalidateVisualSwatchIndexes === 'function') {
            invalidateVisualSwatchIndexes();
        }
        if (typeof window !== 'undefined') {
            window.__CREATA_MCP_TAXONOMY_ASSETS__ = mcpTaxonomyAssetsByCategory;
        }
        return true;
    }

    function saveMcpTaxonomyCacheToStorage() {
        try {
            if (typeof localStorage === 'undefined' || !localStorage) return;
            const slim = {};
            const cats = Object.keys(mcpTaxonomyAssetsByCategory);
            for (let c = 0; c < cats.length; c++) {
                const cat = cats[c];
                const arr = Array.isArray(mcpTaxonomyAssetsByCategory[cat]) ? mcpTaxonomyAssetsByCategory[cat] : [];
                slim[cat] = arr.map((it) => ({
                    file_id: cleanStr(it && it.file_id),
                    display_name: cleanStr(it && (it.display_name || it.label || it.file_name || it.raw_name)),
                    drive_view_url: cleanStr(it && (it.drive_view_url || it.url_drive)),
                    parsed: (it && it.parsed) ? it.parsed : undefined
                })).filter((x) => x.file_id || x.drive_view_url);
            }
            localStorage.setItem(MCP_TAXONOMY_CACHE_STORAGE_KEY, JSON.stringify({ ts: Date.now(), data: slim }));
        } catch (eTaxCacheSave) {}
    }

    (function hydrateMcpTaxonomyFromLocalStorage() {
        try {
            if (typeof localStorage === 'undefined' || !localStorage) return;
            const raw = localStorage.getItem(MCP_TAXONOMY_CACHE_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.data || (parsed.ts && (Date.now() - Number(parsed.ts)) > MCP_TAXONOMY_CACHE_TTL_MS)) return;
            const cats = Object.keys(parsed.data);
            for (let c = 0; c < cats.length; c++) {
                const cat = cats[c];
                if (Array.isArray(parsed.data[cat]) && parsed.data[cat].length > 0) {
                    registerMcpTaxonomyAssetsList(cat, parsed.data[cat]);
                }
            }
        } catch (eTaxCacheLoad) {}
    })();

    async function fetchAllMcpTaxonomyCategoryPages(cat, directCfg, tokRef, forceRefresh) {
        const merged = [];
        const seenIds = new Set();
        const MAX_PAGES = 5;
        let lastHasMore = false;
        let failedMidPagination = false;
        const tokenBox = (tokRef && typeof tokRef === 'object') ? tokRef : { token: cleanStr(tokRef), renewedOnce: false, diagCode: '' };
        for (let page = 1; page <= MAX_PAGES; page++) {
            let res = null;
            if (directCfg && cleanStr(directCfg.apiKey)) {
                try {
                    const base = cleanStr(directCfg.baseUrl || MCP_FOTOS_CLOUD_DEFAULT_URL).replace(/\/+$/, '');
                    const resp = await fetch(base + '/api/v1/catalog/assets?category=' + encodeURIComponent(cat) + '&page=' + page + '&page_size=200&w=900', {
                        method: 'GET',
                        headers: { 'X-API-Key': cleanStr(directCfg.apiKey), Accept: 'application/json' },
                        cache: 'no-store'
                    });
                    if (resp && resp.ok) {
                        const parsed = await resp.json();
                        res = {
                            ok: true,
                            items: Array.isArray(parsed && parsed.items) ? parsed.items : [],
                            has_more: Boolean(parsed && parsed.has_more)
                        };
                    }
                } catch (eDirect) {}
            }
            // R6: si directCfg falló o no existe, caer a GAS mcp_catalog_assets autenticado (con renovación automática 1 vez si authRequired)
            if ((!res || !res.ok) && tokenBox.token && typeof callInvWebAppPost === 'function') {
                try {
                    let gasRes = await callInvWebAppPost('mcp_catalog_assets', {
                        authToken: tokenBox.token,
                        category: cat,
                        page: page,
                        pageSize: 200,
                        forceRefresh: forceRefresh === true
                    }, 18000, true);
                    if (gasRes && gasRes.authRequired && !tokenBox.renewedOnce) {
                        tokenBox.renewedOnce = true;
                        const freshTok = await resolveOrRenewMcpAuthToken(true);
                        if (freshTok && freshTok !== tokenBox.token) {
                            tokenBox.token = freshTok;
                            gasRes = await callInvWebAppPost('mcp_catalog_assets', {
                                authToken: tokenBox.token,
                                category: cat,
                                page: page,
                                pageSize: 200,
                                forceRefresh: forceRefresh === true
                            }, 18000, true);
                        }
                    }
                    if (gasRes && gasRes.ok && Array.isArray(gasRes.items)) {
                        res = {
                            ok: true,
                            items: gasRes.items,
                            has_more: Boolean(gasRes.has_more)
                        };
                    } else if (gasRes && gasRes.authRequired) {
                        tokenBox.diagCode = 'auth_required';
                    } else if (gasRes && gasRes.mcpConnected === false) {
                        tokenBox.diagCode = gasRes.apiKeyRequired ? 'api_key_required' : 'mcp_disconnected';
                    }
                } catch (eGas) {}
            }
            // Fallback público solo-lectura (sesiones heredadas sin token, Electron vault, links compartidos)
            if (!res || !res.ok) {
                try {
                    const pubRes = await fetchMcpPublicAssetsViaGet(cat, page, 200);
                    if (pubRes && pubRes.ok && Array.isArray(pubRes.items)) {
                        res = {
                            ok: true,
                            items: pubRes.items,
                            has_more: Boolean(pubRes.has_more)
                        };
                    }
                } catch (ePubTax) {}
            }
            if (!res || !res.ok || !Array.isArray(res.items) || res.items.length === 0) {
                if (page > 1 && lastHasMore) failedMidPagination = true;
                break;
            }
            for (let i = 0; i < res.items.length; i++) {
                const it = res.items[i];
                const dedupKey = cleanStr((it && (it.file_id || it.drive_view_url || it.display_name)) || '');
                if (dedupKey && seenIds.has(dedupKey)) continue;
                if (dedupKey) seenIds.add(dedupKey);
                merged.push(it);
            }
            lastHasMore = Boolean(res.has_more);
            if (!lastHasMore) break;
        }
        // N1: si falló una página intermedia y ya teníamos más elementos en memoria, no truncar
        const existingArr = Array.isArray(mcpTaxonomyAssetsByCategory[cat]) ? mcpTaxonomyAssetsByCategory[cat] : [];
        if (failedMidPagination && existingArr.length > merged.length) {
            return existingArr;
        }
        return merged;
    }

    async function syncMcpTaxonomyAssetsLive(forceRefresh) {
        if (mcpTaxonomySyncInFlight) {
            if (forceRefresh === true) mcpTaxonomyPendingForceRefresh = true;
            return false;
        }
        const nowMs = Date.now();
        const hasLoadedAny = Object.keys(mcpTaxonomyAssetsByCategory).some((k) => Array.isArray(mcpTaxonomyAssetsByCategory[k]) && mcpTaxonomyAssetsByCategory[k].length > 0);
        if (forceRefresh !== true && hasLoadedAny && lastMcpTaxonomySyncMs > 0 && (nowMs - lastMcpTaxonomySyncMs) < 120000) {
            return false;
        }
        const categories = ['portadas', 'tela_madera', 'telas', 'maderas', 'materiales'];
        const directCfg = (typeof window !== 'undefined' && window.CREATA_MCP_DIRECT_CONFIG && typeof window.CREATA_MCP_DIRECT_CONFIG === 'object')
            ? window.CREATA_MCP_DIRECT_CONFIG
            : null;
        const tok = (directCfg && cleanStr(directCfg.apiKey)) ? '' : await resolveOrRenewMcpAuthToken(false);
        mcpTaxonomySyncInFlight = true;
        let updatedAny = false;
        let totalLoaded = 0;
        const tokRef = { token: tok, renewedOnce: false, diagCode: '' };
        try {
            const results = await Promise.all(categories.map(async (cat) => {
                try {
                    const items = await fetchAllMcpTaxonomyCategoryPages(cat, directCfg, tokRef, forceRefresh);
                    return { cat, items: items.length ? items : null };
                } catch (eCat) {
                    return { cat, items: null };
                }
            }));
            for (let i = 0; i < results.length; i++) {
                const r = results[i];
                if (r && Array.isArray(r.items) && r.items.length > 0) {
                    registerMcpTaxonomyAssetsList(r.cat, r.items);
                    updatedAny = true;
                    totalLoaded += r.items.length;
                }
            }
            if (updatedAny) {
                resetMcpRetry('taxonomy');
                lastMcpTaxonomySyncMs = Date.now();
                saveMcpTaxonomyCacheToStorage();
                syncMcpDomTelemetry();
                emitCreataMcpAssetsUpdated('taxonomy', totalLoaded);
                if (typeof rerenderCatalogAfterOverrideChange === 'function') {
                    try { rerenderCatalogAfterOverrideChange(true); } catch (eRr) {}
                } else if (typeof indexItemsAndGroups === 'function') {
                    try { indexItemsAndGroups(); } catch (eIdx) {}
                }
            } else {
                if (tokRef.diagCode) {
                    recordMcpDiagStatus('taxonomy', tokRef.diagCode, 'Sin activos devueltos por MCP taxonomy');
                }
                if (tokRef.diagCode !== 'api_key_required') {
                    scheduleMcpRetry('taxonomy');
                }
            }
            return updatedAny;
        } finally {
            mcpTaxonomySyncInFlight = false;
            if (mcpTaxonomyPendingForceRefresh) {
                mcpTaxonomyPendingForceRefresh = false;
                syncMcpTaxonomyAssetsLive(true).catch(() => false);
            }
        }
    }
    window.syncMcpTaxonomyAssetsLive = syncMcpTaxonomyAssetsLive;

    async function syncMcpCatalogPhotosLive(forceRefresh) {
        if (mcpPhotoSyncInFlight) {
            if (forceRefresh === true) mcpPhotoPendingForceRefresh = true;
            return false;
        }
        const nowMs = Date.now();
        if (forceRefresh !== true && mcpCatalogAuthoritativeLoaded && lastMcpPhotoSyncMs > 0 && (nowMs - lastMcpPhotoSyncMs) < 25000) {
            if (applyMcpPhotosCacheToAllItems() > 0) {
                indexItemsAndGroups();
                const inpTh = document.getElementById('invSearchInput');
                if (typeof applyFilter === 'function') applyFilter(inpTh ? inpTh.value : '', true);
                return true;
            }
            return false;
        }
        mcpPhotoSyncInFlight = true;
        try {
            let resPayload = null;
            const revBySku = {};
            const directCfg = (typeof window !== 'undefined' && window.CREATA_MCP_DIRECT_CONFIG && typeof window.CREATA_MCP_DIRECT_CONFIG === 'object')
                ? window.CREATA_MCP_DIRECT_CONFIG
                : null;
            if (directCfg && cleanStr(directCfg.apiKey)) {
                const base = cleanStr(directCfg.baseUrl || MCP_FOTOS_CLOUD_DEFAULT_URL).replace(/\/+$/, '');
                const feedResp = await fetch(base + '/api/v1/catalog/sheet-feed.csv?w=900', {
                    method: 'GET',
                    headers: { 'X-API-Key': cleanStr(directCfg.apiKey) },
                    cache: 'no-store'
                });
                if (feedResp && feedResp.ok) {
                    const csvText = await feedResp.text();
                    const lines = String(csvText || '').split(/\r?\n/);
                    const mapObj = {};
                    for (let i = 1; i < lines.length; i++) {
                        const ln = lines[i];
                        if (!ln) continue;
                        const parts = ln.split(',');
                        const sk = cleanStr(parts[0]).replace(/^"|"$/g, '').toUpperCase();
                        const fotoUrl = cleanStr(parts[1]).replace(/^"|"$/g, '');
                        const driveUrl = cleanStr(parts[2]).replace(/^"|"$/g, '');
                        const estadoCol = cleanStr(parts[3]).replace(/^"|"$/g, '').toUpperCase();
                        const revCol = cleanStr(parts[4]).replace(/^"|"$/g, '');
                        if (estadoCol === 'ARCHIVADO' || estadoCol === 'ELIMINADO') continue;
                        if (sk && (driveUrl || fotoUrl)) {
                            mapObj[sk] = driveUrl || fotoUrl;
                            if (revCol) revBySku[sk] = revCol;
                        }
                    }
                    resPayload = { ok: true, mcpConnected: true, bySku: mapObj, revBySku: revBySku };
                }
            } else {
                let tok = await resolveOrRenewMcpAuthToken(false);
                if (tok) {
                    resPayload = await callInvWebAppPost('mcp_catalog_batch', {
                        authToken: tok,
                        allWithPhotos: true,
                        forceRefresh: forceRefresh === true && mcpCatalogAuthoritativeLoaded,
                        thumbWidth: 900
                    }, 45000, true);
                    if (resPayload && resPayload.authRequired) {
                        const freshTok = await resolveOrRenewMcpAuthToken(true);
                        if (freshTok && freshTok !== tok) {
                            tok = freshTok;
                            resPayload = await callInvWebAppPost('mcp_catalog_batch', {
                                authToken: tok,
                                allWithPhotos: true,
                                forceRefresh: forceRefresh === true && mcpCatalogAuthoritativeLoaded,
                                thumbWidth: 900
                            }, 45000, true);
                        }
                    }
                }
                // Fallback público solo-lectura cuando no hay authToken vigente (sesiones heredadas, Electron vault, links compartidos)
                if (!resPayload || !resPayload.ok) {
                    const pubPayload = await fetchMcpPublicPhotosViaGet(900);
                    if (pubPayload && pubPayload.ok) {
                        resPayload = pubPayload;
                    }
                }
            }

            if (!resPayload || !resPayload.ok) {
                recordMcpDiagStatus('photos', (resPayload && resPayload.authRequired) ? 'auth_required' : 'batch_failed', cleanStr(resPayload && resPayload.error));
                scheduleMcpRetry('photos');
                return false;
            }
            lastMcpPhotoSyncMs = Date.now();
            if (resPayload.mcpConnected === false) {
                recordMcpDiagStatus('photos', resPayload.apiKeyRequired ? 'api_key_required' : 'mcp_disconnected', cleanStr(resPayload.error || 'MCP desconectado'));
                return false;
            }

            const rawBySku = (resPayload.bySku && typeof resPayload.bySku === 'object')
                ? resPayload.bySku
                : ((resPayload.by_sku && typeof resPayload.by_sku === 'object') ? resPayload.by_sku : null);
            if (!rawBySku) return false;

            const nextMap = new Map();
            const keys = Object.keys(rawBySku);
            for (let k = 0; k < keys.length; k++) {
                const rawKey = keys[k];
                const sk = cleanStr(rawKey).toUpperCase();
                if (!sk) continue;
                const val = rawBySku[rawKey];
                let link = '';
                if (typeof val === 'string') {
                    link = cleanStr(val);
                } else if (val && typeof val === 'object') {
                    const est = cleanStr(val.estado).toLowerCase();
                    if (!est || est === 'disponible' || est === 'visible' || est === 'activo') {
                        link = cleanStr(val.drive_view_url || val.driveUrl || val.thumbnail_url || val.thumbUrl);
                    }
                }
                if (link && /^https?:\/\//i.test(link)) {
                    nextMap.set(sk, link);
                }
            }

            if (nextMap.size > 0) {
                resetMcpRetry('photos');
                const prevPhotoCount = mcpCatalogPhotosBySku.size;
                const isFullAuthoritativeFeed = Boolean(resPayload.complete) ||
                    (prevPhotoCount > 0
                        ? (nextMap.size >= Math.floor(prevPhotoCount * 0.8))
                        : (nextMap.size >= 100 || !Array.isArray(allItems) || allItems.length <= 50));
                if (isFullAuthoritativeFeed) {
                    mcpCatalogPhotosBySku.clear();
                    mcpCatalogAuthoritativeLoaded = true;
                }
                nextMap.forEach((v, k) => mcpCatalogPhotosBySku.set(k, v));
                saveMcpPhotosCacheToStorage();
                syncMcpDomTelemetry();

                let changed = false;
                if (Array.isArray(allItems) && allItems.length > 0) {
                    for (let i = 0; i < allItems.length; i++) {
                        const it = allItems[i];
                        if (!it || !it.s) continue;
                        const sk = cleanStr(it.s).toUpperCase();
                        const mcpLink = nextMap.get(sk) || '';
                        const mcpFid = extractDriveFileId(mcpLink);
                        const curFid = extractDriveFileId(it.f);
                        const curClean = cleanStr(it.f);
                        const nextRev = revBySku[sk] || '';
                        const prevRev = mcpCatalogRevBySku.get(sk) || '';
                        if (nextRev && nextRev !== prevRev) {
                            mcpCatalogRevBySku.set(sk, nextRev);
                            if (mcpFid) failedDrivePhotoIds.delete(mcpFid);
                            changed = true;
                        }
                        if (mcpLink) {
                            if (!curClean || (mcpFid && curFid !== mcpFid) || (!mcpFid && curClean !== mcpLink)) {
                                it.f = mcpLink;
                                if (mcpFid) failedDrivePhotoIds.delete(mcpFid);
                                changed = true;
                            }
                        } else if (isFullAuthoritativeFeed && curClean) {
                            it.f = '';
                            changed = true;
                        }
                    }
                }
                if (changed) {
                    indexItemsAndGroups();
                    if (typeof scheduleSaveLiveInventoryCache === 'function') {
                        scheduleSaveLiveInventoryCache(allItems);
                    }
                    const inp = document.getElementById('invSearchInput');
                    if (typeof applyFilter === 'function') applyFilter(inp ? inp.value : '', true);
                }
                emitCreataMcpAssetsUpdated('photos', nextMap.size);
                return changed;
            }

            // Modo híbrido Cloudflare Workers (sheet-feed.csv vacío -> Drive por SKU): hidratar las tarjetas visibles en pantalla
            if (typeof filteredGroups !== 'undefined' && Array.isArray(filteredGroups) && filteredGroups.length > 0) {
                const visibleLimit = Math.max(24, Number(typeof renderedCount === 'number' ? renderedCount : 32));
                const visSkus = [];
                for (let v = 0; v < Math.min(filteredGroups.length, visibleLimit); v++) {
                    const g = filteredGroups[v];
                    if (!g || !Array.isArray(g.items) || !g.items.length) continue;
                    const rep = (typeof firstPhotoItem === 'function' ? firstPhotoItem(g.items) : null) || g.items[0];
                    if (rep && rep.s && !cleanStr(rep.f)) {
                        visSkus.push(cleanStr(rep.s).toUpperCase());
                    }
                }
                if (visSkus.length) {
                    scheduleHydrateVisibleMcpPhotos(visSkus);
                }
            }
            return false;
        } catch (eMcpSync) {
            recordMcpDiagStatus('photos', 'network_error', String((eMcpSync && eMcpSync.message) || eMcpSync || ''));
            scheduleMcpRetry('photos');
            return false;
        } finally {
            mcpPhotoSyncInFlight = false;
            if (mcpPhotoPendingForceRefresh) {
                mcpPhotoPendingForceRefresh = false;
                syncMcpCatalogPhotosLive(true).catch(() => false);
            }
        }
    }
    window.syncMcpCatalogPhotosLive = syncMcpCatalogPhotosLive;

    const mcpVisibleHydrateAttempted = new Set();
    const mcpVisibleHydrateQueue = new Set();
    let mcpVisibleHydrateTimer = null;
    let mcpVisibleHydrateInFlight = false;

    function scheduleHydrateVisibleMcpPhotos(skus) {
        if (!Array.isArray(skus) || !skus.length) return;
        let added = false;
        for (let i = 0; i < skus.length; i++) {
            const sk = cleanStr(skus[i]).toUpperCase();
            if (!sk || mcpVisibleHydrateAttempted.has(sk) || mcpVisibleHydrateQueue.has(sk)) continue;
            mcpVisibleHydrateQueue.add(sk);
            added = true;
        }
        if (!added) return;
        if (mcpVisibleHydrateTimer) return;
        mcpVisibleHydrateTimer = setTimeout(function () {
            mcpVisibleHydrateTimer = null;
            flushHydrateVisibleMcpPhotos();
        }, 180);
    }

    async function flushHydrateVisibleMcpPhotos() {
        if (mcpVisibleHydrateInFlight || mcpVisibleHydrateQueue.size === 0) return;
        const tok = await resolveOrRenewMcpAuthToken(false);
        if (!tok) return;
        const batch = [];
        mcpVisibleHydrateQueue.forEach(function (sk) {
            if (batch.length < 30) batch.push(sk);
        });
        batch.forEach(function (sk) {
            mcpVisibleHydrateQueue.delete(sk);
            mcpVisibleHydrateAttempted.add(sk);
        });
        if (!batch.length) return;
        mcpVisibleHydrateInFlight = true;
        try {
            const res = await callInvWebAppPost('mcp_catalog_batch', {
                authToken: tok,
                skus: batch,
                thumbWidth: 1000,
                checkStatus: false
            }, 18000, true);
            if (res && res.ok && res.mcpConnected !== false) {
                const mapObj = (res.bySku && typeof res.bySku === 'object') ? res.bySku : ((res.by_sku && typeof res.by_sku === 'object') ? res.by_sku : {});
                let changed = false;
                for (let i = 0; i < batch.length; i++) {
                    const sk = batch[i];
                    const entry = mapObj[sk];
                    let link = '';
                    if (typeof entry === 'string') {
                        link = cleanStr(entry);
                    } else if (entry && typeof entry === 'object') {
                        const est = cleanStr(entry.estado).toLowerCase();
                        if (!est || est === 'disponible' || est === 'visible' || est === 'activo') {
                            link = cleanStr(entry.drive_view_url || entry.driveUrl || entry.thumbnail_url || entry.thumbUrl);
                        }
                    }
                    if (!link || !/^https?:\/\//i.test(link)) continue;
                    mcpCatalogPhotosBySku.set(sk, link);
                    const fid = extractDriveFileId(link);
                    if (fid) failedDrivePhotoIds.delete(fid);
                    const targetItem = bySkuMap.get(sk);
                    if (targetItem && cleanStr(targetItem.f) !== link) {
                        targetItem.f = link;
                        changed = true;
                    }
                }
                if (changed) {
                    saveMcpPhotosCacheToStorage();
                    if (typeof scheduleSaveLiveInventoryCache === 'function') {
                        scheduleSaveLiveInventoryCache(allItems);
                    }
                    const inp = document.getElementById('invSearchInput');
                    if (typeof applyFilter === 'function') applyFilter(inp ? inp.value : '', true);
                    emitCreataMcpAssetsUpdated('photos', mcpCatalogPhotosBySku.size);
                }
            } else if (!res || res.unavailable) {
                batch.forEach(function (sk) { mcpVisibleHydrateAttempted.delete(sk); });
            }
        } catch (eHydrate) {
            // Re-permitir reintento en caso de error de red temporal
            batch.forEach(function (sk) { mcpVisibleHydrateAttempted.delete(sk); });
        } finally {
            mcpVisibleHydrateInFlight = false;
            if (mcpVisibleHydrateQueue.size > 0) {
                mcpVisibleHydrateTimer = setTimeout(function () {
                    mcpVisibleHydrateTimer = null;
                    flushHydrateVisibleMcpPhotos();
                }, 220);
            }
        }
    }
    window.scheduleHydrateVisibleMcpPhotos = scheduleHydrateVisibleMcpPhotos;

    // ── Base de Datos Generales (DATOS GENERAL) — SOLO LECTURA ─────────────────────────────────────────
    // Enriquece únicamente campos descriptivos. S Mueblería (INVENTARIO_EN_VIVO / plantilla!AE:AH) sigue siendo
    // 100% la fuente de las 11 existencias (st), del precio ERP (pr) y de LPPT; las fotos (f) solo vienen del MCP nube.
    const DATOS_GENERAL_RO_CACHE_KEY = 'creata_datos_general_ro_v3';
    const DATOS_GENERAL_RO_LEGACY_KEYS = ['creata_datos_general_ro_v1', 'creata_datos_general_ro_v2'];
    const DATOS_GENERAL_RO_MIN_GAP_MS = 5 * 60 * 1000;
    const DATOS_GENERAL_SHEET_ERR_RE = /^#(?:ERROR!?|REF!?|N\/A|VALUE!?|NAME\??|DIV\/0!?|NUM!?|NULL!?)$/i;
    const DATOS_GENERAL_DIR_MO_NOISE_RE = /\b(?:DER|IZQ|DERECH[OA]|IZQUIERD[OA]|BRAZOS?|SIN\s+BRAZOS?|CON\s+BRAZOS?|OCASIONAL|GIRATORIO|KS|QS|MAT|IND|GRD)\b/i;
    let datosGeneralBySku = new Map();
    let datosGeneralCacheLoaded = false;
    let lastDatosGeneralSyncMs = 0;
    let datosGeneralSyncInFlight = false;

    function cleanDatosGeneralVal(raw) {
        const s = cleanStr(raw);
        if (!s || DATOS_GENERAL_SHEET_ERR_RE.test(s)) return '';
        return s;
    }

    function loadDatosGeneralCacheIfAny() {
        if (datosGeneralCacheLoaded) return;
        datosGeneralCacheLoaded = true;
        try {
            DATOS_GENERAL_RO_LEGACY_KEYS.forEach(function (lk) { localStorage.removeItem(lk); });
        } catch (eDgRm) {}
        try {
            const raw = localStorage.getItem(DATOS_GENERAL_RO_CACHE_KEY);
            if (!raw) return;
            const obj = JSON.parse(raw);
            if (!obj || !obj.bySku || typeof obj.bySku !== 'object') return;
            const m = new Map();
            Object.keys(obj.bySku).forEach(function (k) {
                const sk = cleanDatosGeneralVal(k).toUpperCase();
                if (sk && obj.bySku[k] && typeof obj.bySku[k] === 'object') m.set(sk, obj.bySku[k]);
            });
            if (m.size > 0 && datosGeneralBySku.size === 0) {
                datosGeneralBySku = m;
                lastDatosGeneralSyncMs = Number(obj.ts) || 0;
            }
        } catch (eDgCache) {}
    }

    function saveDatosGeneralCache(compactObj) {
        try {
            localStorage.setItem(DATOS_GENERAL_RO_CACHE_KEY, JSON.stringify({ ts: Date.now(), bySku: compactObj }));
        } catch (eDgSave) {
            // Almacenamiento lleno: se omite el respaldo, el enriquecimiento sigue en memoria
        }
    }

    // Devuelve cuántos items cambiaron. Enriquece campos descriptivos (con respaldo automático a S Mueblería si vienen vacíos/#ERROR!/#REF!/N/A); NO toca st (11 ubicaciones), precio ERP (pr) ni fotos MCP (f).
    function applyDatosGeneralEnrichmentToItems(itemsList) {
        if (!Array.isArray(itemsList) || itemsList.length === 0) return 0;
        loadDatosGeneralCacheIfAny();
        if (!datosGeneralBySku || datosGeneralBySku.size === 0) return 0;
        const DESC_FIELDS = ['m', 'mo', 'tp', 'n', 'c', 'tl', 'ct', 'md', 'cm', 'mt'];
        const DESC_ORIG_MAP = {
            m: '_origM',
            mo: '_origMo',
            tp: '_origTp',
            n: '_origN',
            c: '_origC',
            tl: '_origTl',
            ct: '_origCt',
            md: '_origMd',
            cm: '_origCm',
            mt: '_origMt'
        };
        let changedCount = 0;
        for (let i = 0; i < itemsList.length; i++) {
            const it = itemsList[i];
            if (!it || !it.s) continue;
            const skuUpper = cleanStr(it.s).toUpperCase();
            const dg = datosGeneralBySku.get(skuUpper);
            if (!dg) continue; // SKU fuera de DATOS GENERAL → se conserva S Mueblería intacto
            let changed = false;
            for (let k = 0; k < DESC_FIELDS.length; k++) {
                const key = DESC_FIELDS[k];
                const origKey = DESC_ORIG_MAP[key];
                const val = cleanDatosGeneralVal(dg[key]);
                if (!val) continue;
                const baseVal = cleanStr(it[origKey] !== undefined ? it[origKey] : it[key]);
                if (key === 'mo' && baseVal && DATOS_GENERAL_DIR_MO_NOISE_RE.test(val) && !DATOS_GENERAL_DIR_MO_NOISE_RE.test(baseVal)) {
                    continue;
                }
                if (baseVal !== val) {
                    it[key] = val;
                    if (it[origKey] !== undefined) it[origKey] = val;
                    changed = true;
                }
            }
            // Guardar columnas Q (CATEGORIA -> dg.c) y R (RAMA -> dg.rama) de DATOS GENERAL para clasificación oficial de botones
            const dgQ = cleanDatosGeneralVal(dg.c);
            const dgR = cleanDatosGeneralVal(dg.rama);
            if (dgQ && it._dgQ !== dgQ) {
                it._dgQ = dgQ;
                changed = true;
            }
            if (dgR && it._dgR !== dgR) {
                it._dgR = dgR;
                changed = true;
            }
            // Proveedor: solo completa si S Mueblería no lo trae (usa PREFIJO PROVEEDOR como respaldo)
            if (!cleanStr(it.p)) {
                const provVal = cleanDatosGeneralVal(dg.p) || cleanDatosGeneralVal(dg.pref);
                if (provVal) {
                    it.p = provVal;
                    changed = true;
                }
            }
            // Tiempo de entrega: solo si no hay llegada LPPT activa ni fecha de compras
            const lpptEntries = liveLpptBySku.get(skuUpper);
            const hasActiveLppt = (lpptEntries && lpptEntries.length > 0) || cleanStr(it.fe) || cleanStr(it.fcomp);
            if (!hasActiveLppt && !cleanStr(it.lt) && !isComprasManagedDateProvider(it.p)) {
                const ltClean = cleanDatosGeneralVal(dg.lt);
                const ltVal = ltClean ? normalizeLeadTimeVal(ltClean) : '';
                if (ltVal !== '' && ltVal !== 0) {
                    it.lt = ltVal;
                    changed = true;
                }
            }
            // Precio: S Mueblería manda; prRef solo si el precio base ERP está vacío
            const basePr = cleanStr(it._origPr !== undefined ? it._origPr : it.pr);
            if (!basePr) {
                const prRefClean = cleanDatosGeneralVal(dg.prRef);
                const prRefFmt = prRefClean ? formatPrice(prRefClean) : '';
                if (prRefFmt) {
                    it.pr = prRefFmt;
                    if (it._origPr !== undefined) it._origPr = prRefFmt;
                    changed = true;
                }
            }
            // it.st (11 ubicaciones) e it.f (fotos MCP) jamás se tocan aquí
            if (changed) changedCount++;
        }
        return changedCount;
    }
    window.applyDatosGeneralEnrichmentToItems = applyDatosGeneralEnrichmentToItems;

    async function syncDatosGeneralReadonlyLive(forceRefresh) {
        loadDatosGeneralCacheIfAny();
        if (datosGeneralSyncInFlight) return false;
        const nowMs = Date.now();
        if (forceRefresh !== true && lastDatosGeneralSyncMs > 0 && (nowMs - lastDatosGeneralSyncMs) < DATOS_GENERAL_RO_MIN_GAP_MS) {
            return false;
        }
        const tok = cleanStr(activeAdvisorSession && activeAdvisorSession.authToken);
        if (!tok) return false;
        datosGeneralSyncInFlight = true;
        try {
            const resPayload = await callInvWebAppPost('inv_datos_general_readonly', { authToken: tok }, 25000, true);
            if (!resPayload || !resPayload.ok || !resPayload.bySku || typeof resPayload.bySku !== 'object') return false;
            lastDatosGeneralSyncMs = Date.now();
            const KEEP = ['n', 'mo', 'tp', 'c', 'rama', 'catz', 'p', 'pref', 'm', 'tl', 'ct', 'md', 'cm', 'mt', 'cfg', 'tam', 'forma', 'patas', 'peso', 'm3', 'lt', 'prRef'];
            const nextMap = new Map();
            const compact = {};
            const keys = Object.keys(resPayload.bySku);
            for (let i = 0; i < keys.length; i++) {
                const sk = cleanDatosGeneralVal(keys[i]).toUpperCase();
                const src = resPayload.bySku[keys[i]];
                if (!sk || !src || typeof src !== 'object') continue;
                const row = {};
                let has = false;
                for (let k = 0; k < KEEP.length; k++) {
                    const v = cleanDatosGeneralVal(src[KEEP[k]]);
                    if (v) { row[KEEP[k]] = v; has = true; }
                }
                if (has) { nextMap.set(sk, row); compact[sk] = row; }
            }
            if (nextMap.size === 0) return false;
            datosGeneralBySku = nextMap;
            saveDatosGeneralCache(compact);
            if (!Array.isArray(allItems) || allItems.length === 0) return false;
            const changedCount = applyDatosGeneralEnrichmentToItems(allItems);
            if (changedCount > 0) {
                applyAllProductOverridesToCatalog();
                indexItemsAndGroups();
                if (typeof scheduleSaveLiveInventoryCache === 'function') scheduleSaveLiveInventoryCache(allItems);
                const inp = document.getElementById('invSearchInput');
                if (typeof applyFilter === 'function') applyFilter(inp ? inp.value : '', true);
            }
            return changedCount > 0;
        } catch (eDgSync) {
            return false; // Backend sin redeploy / sin red: S Mueblería sigue funcionando igual
        } finally {
            datosGeneralSyncInFlight = false;
        }
    }
    window.syncDatosGeneralReadonlyLive = syncDatosGeneralReadonlyLive;

    let lastLiveSyncCompletedMs = 0;
    let lastOverridesSyncMs = 0;
    const MIN_LIVE_SYNC_GAP_MS = 30000;
    window.refreshLiveSheetNow = async function (forceNow) {
        if (liveSyncInFlight) return;
        if (forceNow !== true && lastLiveSyncCompletedMs > 0 && (Date.now() - lastLiveSyncCompletedMs) < MIN_LIVE_SYNC_GAP_MS) return;
        liveSyncInFlight = true;
        try {
            syncPendingKeyUpdatesToCloud().catch(() => {});
            flushInvOfflineOutbox().catch(() => {});
            if (isGuestSession()) {
                verifyActiveGuestSessionLive().catch(() => {});
            }
            syncMcpCatalogPhotosLive(Boolean(forceNow)).catch(() => {});
            syncMcpTaxonomyAssetsLive(Boolean(forceNow)).catch(() => {});
            if (forceNow === true || (Date.now() - lastOverridesSyncMs) > 45000) {
                lastOverridesSyncMs = Date.now();
                syncProductOverridesFromCloud(true, { silent: forceNow !== true }).catch(() => {});
            }
            if (Date.now() - lastErpCatalogSyncMs > 60000) {
                await loadErpCatalogLiveFromSheet().catch(() => {});
            }
            await fetchLiveLpptOrders();
            let ok = false;
            if (META.gid != null) {
                ok = await tryGvizSource(META.sheetId, 'gid=' + encodeURIComponent(META.gid));
            }
            if (!ok) {
                ok = await tryGvizSource(META.sheetId, 'sheet=' + encodeURIComponent(META.tabName || 'INVENTARIO_EN_VIVO'));
            }
            if (!ok) {
                ok = await tryWebAppLiveSync();
            }
            if (Array.isArray(allItems) && allItems.length > 0) {
                syncMcpCatalogPhotosLive(Boolean(forceNow)).catch(() => {});
                syncMcpTaxonomyAssetsLive(Boolean(forceNow)).catch(() => {});
                syncDatosGeneralReadonlyLive(Boolean(forceNow)).catch(() => {});
            }
            setLiveConnectionStatus(!!ok);
        } catch (e) {
            setLiveConnectionStatus(false);
        } finally {
            liveSyncInFlight = false;
            lastLiveSyncCompletedMs = Date.now();
        }
    };

    function yieldToMainThread() {
        if (typeof globalThis !== 'undefined' && globalThis.scheduler && typeof globalThis.scheduler.yield === 'function') {
            return globalThis.scheduler.yield();
        }
        return new Promise(function (resolve) { setTimeout(resolve, 0); });
    }

    async function unpackInitialInventoryIfNeeded() {
        if (Array.isArray(allItems) && allItems.length > 0) return;
        if (typeof window.CREATA_INV_GZ === 'string' && window.CREATA_INV_GZ.length > 0 && typeof DecompressionStream !== 'undefined') {
            try {
                const binStr = atob(window.CREATA_INV_GZ);
                const bytes = new Uint8Array(binStr.length);
                for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
                const ds = new DecompressionStream('gzip');
                const stream = new Blob([bytes]).stream().pipeThrough(ds);
                const jsonText = await new Response(stream).text();
                const cols = JSON.parse(jsonText);
                if (Array.isArray(cols) && cols.length >= 16 && Array.isArray(cols[0])) {
                    const len = cols[0].length;
                    const unpacked = new Array(len);
                    for (let i = 0; i < len; i++) {
                        if (i > 0 && (i % 650) === 0) {
                            await yieldToMainThread();
                        }
                        const sku = cleanStr(cols[0][i]);
                        unpacked[i] = normalizeInventoryItemLive({
                            s: sku,
                            tp: cleanStr(cols[1][i]),
                            mo: cleanStr(cols[2][i]),
                            n: cleanStr(cols[3][i]) || sku,
                            vr: cleanStr(cols[4][i]),
                            f: cleanStr(cols[5][i]),
                            c: cleanStr(cols[6][i]),
                            tl: cleanStr(cols[7][i]),
                            ct: cleanStr(cols[8][i]),
                            md: cleanStr(cols[9][i]),
                            cm: cleanStr(cols[10][i]),
                            mt: cleanStr(cols[11][i]),
                            m: cleanStr(cols[12][i]),
                            p: cleanStr(cols[13][i]),
                            lt: normalizeLeadTimeVal(cols[14][i]),
                            st: Array.isArray(cols[15][i]) ? cols[15][i] : emptyStocks(),
                            pr: cols.length > 16 ? formatPrice(cols[16][i]) : '',
                            fe: cols.length > 17 ? cleanStr(cols[17][i]) : '',
                            baseLt: cols.length > 20 ? normalizeLeadTimeVal(cols[20][i]) : normalizeLeadTimeVal(cols[14][i]),
                            fcomp: cols.length > 21 ? shiftDateStringDays(cols[21][i], SUPPLIER_COMMITMENT_BUFFER_DAYS) : ''
                        }, null);
                    }
                    allItems = unpacked;
                    window.CREATA_INV_DATA = unpacked;
                }
            } catch (err) {
                console.error('[Inventario Unpack Error]', err);
                reportSystemHistoryEvent({
                    classification: 'FALLO DE CÓDIGO',
                    module: 'inventario-app.js · unpackInitialInventoryIfNeeded',
                    event: 'ERROR DESCOMPRIMIENDO INVENTARIO BASE',
                    status: '❌ ERROR',
                    detail: (err && err.message) ? err.message : String(err),
                    analysis: 'Fallo al descomprimir CREATA_INV_GZ con DecompressionStream; el sistema continuará cargando en vivo desde Google Sheets.'
                });
            }
        }
    }

    // ------------------------------------------------------------------------
    // GUARDADO AUTOMÁTICO "DÓNDE ME QUEDÉ" (CATEGORÍA, BUSCADOR, SCROLL,
    // FICHA DE PRODUCTO, CARRITO ABIERTO Y FORMULARIO DE ALTA DE CLIENTE)
    // ------------------------------------------------------------------------
    const INV_WORKSPACE_CHECKPOINT_KEY = 'creata_inv_workspace_checkpoint_v1';
    const NEW_ERP_CLIENT_FIELD_IDS = [
        'newCliNombre', 'newCliPaterno', 'newCliMaterno', 'newCliTelefono',
        'newCliCorreo', 'newCliEmpresa', 'newCliRfc', 'newCliCalle',
        'newCliColonia', 'newCliCp', 'newCliCiudad', 'newCliEstado'
    ];
    let invWorkspaceRestoring = false;
    let invWorkspaceSaveTimer = null;
    let pendingWorkspaceDetailRestore = null;

    function applyRestoredDetailModalExtraState(cpObj) {
        if (!cpObj) return;
        const detDiscInp = document.getElementById('detVisualDiscInput');
        if (cpObj.detailSku && detDiscInp && typeof cpObj.detailVisualDisc === 'string' && cpObj.detailVisualDisc !== '') {
            detDiscInp.value = cpObj.detailVisualDisc;
            if (typeof window.updateDetailVisualDiscount === 'function') window.updateDetailVisualDiscount();
        }
        if (cpObj.detailSku && cpObj.detailRelatedOpen && currentDetailItem) {
            prepareRelatedInStockSection(currentDetailItem, true);
        }
        if (Number(cpObj.detailScrollTop) > 0) {
            const targetScroll = Number(cpObj.detailScrollTop);
            requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                    const detScrollEl = document.querySelector('#productDetailModal > .inv-det-modal-card');
                    if (detScrollEl) detScrollEl.scrollTop = targetScroll;
                });
            });
        }
    }

    function tryFulfillPendingWorkspaceDetailRestore() {
        if (!pendingWorkspaceDetailRestore) return false;
        const authReady = !!(activeAdvisorSession && !activeAdvisorSession.mustChangeKey);
        if (!authReady) return false;
        const p = pendingWorkspaceDetailRestore;
        let opened = false;
        invWorkspaceRestoring = true;
        try {
            if (p.detailSku) {
                opened = !!openProductDetail(p.detailSku, !!p.detailFromGroup, true);
            } else if (p.groupKey) {
                opened = !!openGroupModal(p.groupKey);
            }
            if (opened) {
                pendingWorkspaceDetailRestore = null;
                applyRestoredDetailModalExtraState(p);
            }
        } finally {
            invWorkspaceRestoring = false;
        }
        if (opened) {
            saveInvWorkspaceCheckpointNow();
        }
        return opened;
    }

    function readStoredInvWorkspaceCheckpoint() {
        try {
            const raw = localStorage.getItem(INV_WORKSPACE_CHECKPOINT_KEY);
            const cp = raw ? JSON.parse(raw) : null;
            return (cp && typeof cp === 'object') ? cp : null;
        } catch (e) {
            return null;
        }
    }

    function saveInvWorkspaceCheckpointNow(opts) {
        if (invWorkspaceRestoring) return;
        const o = opts || {};
        try {
            const searchInp = document.getElementById('invSearchInput');
            const prodModal = document.getElementById('productDetailModal');
            const cartModal = document.getElementById('cartModal');
            const cartScrollEl = document.querySelector('#cartModal .overflow-y-auto');
            const newCliPanel = document.getElementById('quoteNewErpClientPanel');
            const erpSearchInp = document.getElementById('quoteErpClientSearchInput');
            const crumbEl = document.getElementById('detGroupCrumb');
            const catBar = document.getElementById('invCategoryBar');
            const subBar = document.getElementById('invSubCategoryBar');
            const detScrollEl = document.querySelector('#productDetailModal > .inv-det-modal-card');
            const detDiscInp = document.getElementById('detVisualDiscInput');
            const relPanel = document.getElementById('detRelatedStockPanel');

            const newCliFields = {};
            let hasAnyNewCliVal = false;
            for (let i = 0; i < NEW_ERP_CLIENT_FIELD_IDS.length; i++) {
                const fid = NEW_ERP_CLIENT_FIELD_IDS[i];
                const el = document.getElementById(fid);
                if (el && el.value) {
                    newCliFields[fid] = el.value;
                    hasAnyNewCliVal = true;
                }
            }

            const prodOpen = !!(prodModal && prodModal.classList.contains('open'));
            const keepPendingDetail = !prodOpen && !!pendingWorkspaceDetailRestore;
            const cartOpen = !!(cartModal && cartModal.classList.contains('open'));
            const newCliOpen = !!(newCliPanel && !newCliPanel.classList.contains('hidden'));
            const moduleNow = (activeInAppModule && activeInAppModule !== 'home') ? activeInAppModule : 'inventario';
            const prevCp = readStoredInvWorkspaceCheckpoint();
            let scrollYVal = Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0));
            if (typeof o.forceScrollY === 'number') {
                scrollYVal = Math.max(0, o.forceScrollY);
            } else if (moduleNow !== 'inventario') {
                // La vista de Seguimiento/Historial tiene su propio scroll: conservar el del inventario
                scrollYVal = (prevCp && Number(prevCp.scrollY) > 0) ? Number(prevCp.scrollY) : 0;
            }

            const cp = {
                ts: Date.now(),
                activeModule: moduleNow,
                category: activeCategory || 'ALL',
                subCategory: activeSubCategory || 'ALL',
                searchQuery: searchInp ? String(searchInp.value || '') : '',
                renderedCount: (moduleNow === 'inventario')
                    ? Math.max(0, Number(renderedCount) || 0)
                    : Math.max(0, Number(prevCp && prevCp.renderedCount) || Number(renderedCount) || 0),
                scrollY: scrollYVal,
                catScrollLeft: catBar ? Math.max(0, Math.round(catBar.scrollLeft || 0)) : 0,
                subCatScrollLeft: subBar ? Math.max(0, Math.round(subBar.scrollLeft || 0)) : 0,
                detailOpen: prodOpen || keepPendingDetail,
                detailSku: prodOpen
                    ? ((currentDetailItem && currentDetailItem.s) ? String(currentDetailItem.s) : '')
                    : (keepPendingDetail ? String(pendingWorkspaceDetailRestore.detailSku || '') : ''),
                detailFromGroup: prodOpen
                    ? !!(crumbEl && !crumbEl.classList.contains('hidden'))
                    : (keepPendingDetail ? !!pendingWorkspaceDetailRestore.detailFromGroup : false),
                groupKey: prodOpen
                    ? ((!currentDetailItem && currentGroup && currentGroup.key) ? String(currentGroup.key) : '')
                    : (keepPendingDetail ? String(pendingWorkspaceDetailRestore.groupKey || '') : ''),
                detailVisualDisc: prodOpen
                    ? ((detDiscInp && detDiscInp.value !== '') ? String(detDiscInp.value) : '')
                    : (keepPendingDetail ? String(pendingWorkspaceDetailRestore.detailVisualDisc || '') : ''),
                detailScrollTop: prodOpen
                    ? (detScrollEl ? Math.max(0, Math.round(detScrollEl.scrollTop || 0)) : 0)
                    : (keepPendingDetail ? (Number(pendingWorkspaceDetailRestore.detailScrollTop) || 0) : 0),
                detailRelatedOpen: prodOpen
                    ? !!(relatedStockExpanded || (relPanel && !relPanel.classList.contains('hidden')))
                    : (keepPendingDetail ? !!pendingWorkspaceDetailRestore.detailRelatedOpen : false),
                cartOpen: cartOpen,
                cartScrollTop: (cartOpen && cartScrollEl) ? Math.max(0, Math.round(cartScrollEl.scrollTop || 0)) : 0,
                erpClientSearchQuery: erpSearchInp ? String(erpSearchInp.value || '') : '',
                newCliOpen: newCliOpen,
                newCliFields: hasAnyNewCliVal ? newCliFields : null
            };
            localStorage.setItem(INV_WORKSPACE_CHECKPOINT_KEY, JSON.stringify(cp));
        } catch (e) {}
    }

    function scheduleSaveInvWorkspaceCheckpoint() {
        if (invWorkspaceRestoring) return;
        if (invWorkspaceSaveTimer) clearTimeout(invWorkspaceSaveTimer);
        invWorkspaceSaveTimer = setTimeout(function () {
            invWorkspaceSaveTimer = null;
            saveInvWorkspaceCheckpointNow();
        }, 180);
    }

    function restoreInvWorkspaceCheckpoint() {
        let restoredModule = '';
        try {
            const raw = localStorage.getItem(INV_WORKSPACE_CHECKPOINT_KEY);
            if (!raw) return restoredModule;
            const cp = JSON.parse(raw);
            if (!cp || typeof cp !== 'object') return restoredModule;
            if (cp.ts && (Date.now() - Number(cp.ts)) > (7 * 24 * 60 * 60 * 1000)) return restoredModule;

            invWorkspaceRestoring = true;
            try {
                const restoredCat = (typeof normalizeSavedCategoryFilter === 'function')
                    ? normalizeSavedCategoryFilter(
                        (cp.category && typeof cp.category === 'string') ? cp.category : activeCategory,
                        (cp.subCategory && typeof cp.subCategory === 'string') ? cp.subCategory : activeSubCategory
                    )
                    : {
                        category: (cp.category && typeof cp.category === 'string') ? cp.category : activeCategory,
                        subCategory: (cp.subCategory && typeof cp.subCategory === 'string') ? cp.subCategory : activeSubCategory
                    };
                activeCategory = restoredCat.category;
                activeSubCategory = restoredCat.subCategory;
                const searchInp = document.getElementById('invSearchInput');
                const qStr = typeof cp.searchQuery === 'string' ? cp.searchQuery : '';
                if (searchInp && qStr) {
                    searchInp.value = qStr;
                }
                const savedCount = Math.max(0, Number(cp.renderedCount) || 0);
                applyFilter(qStr, false, savedCount > 0 ? savedCount : undefined);

                const catBar = document.getElementById('invCategoryBar');
                const subBar = document.getElementById('invSubCategoryBar');
                const applyStripScroll = function () {
                    if (catBar && Number(cp.catScrollLeft) > 0) {
                        catBar.scrollLeft = Number(cp.catScrollLeft);
                        updateHorizontalStripFade(catBar);
                    }
                    if (subBar && Number(cp.subCatScrollLeft) > 0) {
                        subBar.scrollLeft = Number(cp.subCatScrollLeft);
                        updateHorizontalStripFade(subBar);
                    }
                };
                applyStripScroll();
                requestAnimationFrame(applyStripScroll);

                if (cp.newCliFields && typeof cp.newCliFields === 'object') {
                    Object.keys(cp.newCliFields).forEach(fid => {
                        const el = document.getElementById(fid);
                        if (el) el.value = cp.newCliFields[fid];
                    });
                }
                const erpSearchInp = document.getElementById('quoteErpClientSearchInput');
                if (erpSearchInp && cp.erpClientSearchQuery) {
                    erpSearchInp.value = cp.erpClientSearchQuery;
                }

                const authReady = !!(activeAdvisorSession && !activeAdvisorSession.mustChangeKey);
                const wantModule = (cp.activeModule === 'seguimiento' || cp.activeModule === 'historial') ? cp.activeModule : '';
                if (authReady && wantModule && !isGuestSession()) {
                    if (wantModule === 'seguimiento') window.openInAppSeguimiento();
                    else window.openInAppHistorial();
                    restoredModule = wantModule;
                } else if (authReady) {
                    if (cp.detailOpen) {
                        let openedNow = false;
                        if (cp.detailSku) {
                            openedNow = !!openProductDetail(cp.detailSku, !!cp.detailFromGroup, true);
                        } else if (cp.groupKey) {
                            openedNow = !!openGroupModal(cp.groupKey);
                        }
                        if (openedNow) {
                            pendingWorkspaceDetailRestore = null;
                            applyRestoredDetailModalExtraState(cp);
                        } else if (cp.detailSku || cp.groupKey) {
                            pendingWorkspaceDetailRestore = {
                                detailSku: cp.detailSku || '',
                                detailFromGroup: !!cp.detailFromGroup,
                                groupKey: cp.groupKey || '',
                                detailVisualDisc: cp.detailVisualDisc || '',
                                detailScrollTop: Number(cp.detailScrollTop) || 0,
                                detailRelatedOpen: !!cp.detailRelatedOpen
                            };
                        }
                    }
                    if (cp.cartOpen && !isGuestSession()) {
                        window.openCartModal();
                        if (cp.newCliOpen) {
                            window.toggleNewErpClientForm(true);
                        }
                        if (cp.cartScrollTop > 0) {
                            setTimeout(() => {
                                const cartScrollEl = document.querySelector('#cartModal .overflow-y-auto');
                                if (cartScrollEl) cartScrollEl.scrollTop = cp.cartScrollTop;
                            }, 60);
                        }
                    }
                    // Si el modal de cotización recién creada estaba abierto antes de perder conexión/recargar, restaurarlo
                    try {
                        const accRaw = localStorage.getItem(ACCEPTED_QUOTE_MODAL_STORAGE_KEY);
                        if (accRaw) {
                            const accObj = JSON.parse(accRaw);
                            if (accObj && accObj.payload && (!accObj.ts || (Date.now() - Number(accObj.ts)) < (24 * 60 * 60 * 1000))) {
                                openQuoteAcceptedModal(accObj.payload, accObj.submittedMeta, {
                                    isQueued: !!accObj.isQueued,
                                    pdfFileName: accObj.pdfFileName || '',
                                    pdfDriveUrl: accObj.pdfDriveUrl || '',
                                    pdfDownloadUrl: accObj.pdfDownloadUrl || ''
                                });
                            }
                        }
                    } catch (eAcc) {}
                }

                if (!restoredModule && Number(cp.scrollY) > 0) {
                    const targetY = Number(cp.scrollY);
                    const applyScroll = function () {
                        if (activeInAppModule !== 'home') return;
                        window.scrollTo({ top: targetY, behavior: 'auto' });
                    };
                    requestAnimationFrame(function () {
                        requestAnimationFrame(function () {
                            applyScroll();
                            setTimeout(function () {
                                if (Math.abs((window.scrollY || 0) - targetY) > 4) applyScroll();
                            }, 120);
                        });
                    });
                }
            } finally {
                invWorkspaceRestoring = false;
            }
        } catch (e) {
            invWorkspaceRestoring = false;
        }
        return restoredModule;
    }

    function bindInvPersistenceListeners() {
        const quoteFieldIds = [
            'quoteClientNameInput', 'quoteClientPhoneInput', 'quoteClientEmailInput',
            'quoteDeliveryDateInput', 'quoteNotesInput', 'quoteExtraDiscountInput'
        ];
        let _quoteDraftMetaDebounceTimer = null;
        function scheduleSaveQuoteDraftMeta() {
            if (_quoteDraftMetaDebounceTimer) clearTimeout(_quoteDraftMetaDebounceTimer);
            _quoteDraftMetaDebounceTimer = setTimeout(function () {
                _quoteDraftMetaDebounceTimer = null;
                if (typeof window.saveQuoteDraftMeta === 'function') window.saveQuoteDraftMeta();
            }, 400);
        }
        function flushSaveQuoteDraftMetaNow() {
            if (_quoteDraftMetaDebounceTimer) {
                clearTimeout(_quoteDraftMetaDebounceTimer);
                _quoteDraftMetaDebounceTimer = null;
            }
            if (typeof window.saveQuoteDraftMeta === 'function') window.saveQuoteDraftMeta();
        }
        quoteFieldIds.forEach(fid => {
            const el = document.getElementById(fid);
            if (!el) return;
            el.addEventListener('input', function () {
                scheduleSaveQuoteDraftMeta();
                if (fid === 'quoteExtraDiscountInput') renderQuoteTotalsOnly();
            });
            el.addEventListener('change', flushSaveQuoteDraftMetaNow);
            el.addEventListener('blur', flushSaveQuoteDraftMetaNow);
        });

        NEW_ERP_CLIENT_FIELD_IDS.concat(['quoteErpClientSearchInput', 'detVisualDiscInput']).forEach(fid => {
            const el = document.getElementById(fid);
            if (!el) return;
            el.addEventListener('input', scheduleSaveInvWorkspaceCheckpoint);
            el.addEventListener('change', scheduleSaveInvWorkspaceCheckpoint);
        });

        ['invCategoryBar', 'invSubCategoryBar'].forEach(function (barId) {
            const bar = document.getElementById(barId);
            if (bar) bar.addEventListener('scroll', scheduleSaveInvWorkspaceCheckpoint, { passive: true });
        });
        const detScrollEl = document.querySelector('#productDetailModal > .inv-det-modal-card');
        if (detScrollEl) detScrollEl.addEventListener('scroll', scheduleSaveInvWorkspaceCheckpoint, { passive: true });

        window.addEventListener('scroll', scheduleSaveInvWorkspaceCheckpoint, { passive: true });
        const cartScrollEl = document.querySelector('#cartModal .overflow-y-auto');
        if (cartScrollEl) {
            cartScrollEl.addEventListener('scroll', scheduleSaveInvWorkspaceCheckpoint, { passive: true });
        }
        document.addEventListener('click', function () {
            scheduleSaveInvWorkspaceCheckpoint();
        }, true);
    }

    // ------------------------------------------------------------------------
    // ALERTAS EN VIVO EN LAPTOP Y CELULAR (CREACIÓN DE COTIZACIONES Y FALLAS CRÍTICAS)
    // ------------------------------------------------------------------------
    const LIVE_ALERTS_SEEN_KEY = 'creata_live_alerts_seen_v1';
    const LIVE_POLL_INTERVAL_MS = 60000;

    (function initCreataLiveAlertsModule() {
        if (window.CreataLiveAlerts && window.CreataLiveAlerts.__unifiedV2) {
            window.toggleLiveAlertsPermission = window.CreataLiveAlerts.enableAndTest;
            return;
        }
        let seenMap = {};
        let pollBaselineSeeded = false;
        let pollInFlight = false;
        try {
            const raw = sessionStorage.getItem(LIVE_ALERTS_SEEN_KEY) || localStorage.getItem(LIVE_ALERTS_SEEN_KEY);
            if (raw) seenMap = JSON.parse(raw) || {};
        } catch (e) {}

        function markAlertSeen(sig) {
            if (!sig) return false;
            if (seenMap[sig]) return false;
            seenMap[sig] = Date.now();
            try {
                const keys = Object.keys(seenMap);
                if (keys.length > 240) {
                    keys.slice(0, keys.length - 180).forEach(k => { delete seenMap[k]; });
                }
                const json = JSON.stringify(seenMap);
                sessionStorage.setItem(LIVE_ALERTS_SEEN_KEY, json);
                localStorage.setItem(LIVE_ALERTS_SEEN_KEY, json);
            } catch (e) {}
            return true;
        }

        function ensureToastContainer() {
            let wrap = document.getElementById('creataLiveAlertToastWrap');
            if (!wrap && document.body) {
                wrap = document.createElement('div');
                wrap.id = 'creataLiveAlertToastWrap';
                wrap.setAttribute('aria-live', 'polite');
                wrap.style.cssText = 'position:fixed;top:14px;right:14px;z-index:96;max-width:min(370px,calc(100vw - 28px));display:flex;flex-direction:column;gap:8px;pointer-events:none;';
                document.body.appendChild(wrap);
            }
            return wrap;
        }

        function showInAppToast(opts) {
            const o = opts || {};
            const wrap = ensureToastContainer();
            if (!wrap) return;
            const isErr = o.kind === 'error';
            const card = document.createElement('div');
            card.style.cssText = 'pointer-events:auto;background:#FFFFFF;border:1.5px solid ' + (isErr ? '#DC2626' : '#10B981') +
                ';border-left:5px solid ' + (isErr ? '#DC2626' : '#10B981') +
                ';border-radius:14px;padding:11px 13px;box-shadow:0 12px 28px rgba(26,24,22,0.18);font-family:"Raleway",sans-serif;color:#1A1816;transition:opacity .2s ease;';
            card.innerHTML =
                '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">' +
                    '<div style="font-size:12px;font-weight:800;line-height:1.3;color:' + (isErr ? '#991B1B' : '#065F46') + ';">' +
                        escapeHtml(o.title || 'Aviso en vivo') +
                    '</div>' +
                    '<button type="button" aria-label="Cerrar aviso" style="background:transparent;border:none;font-size:14px;font-weight:800;color:#6B655E;cursor:pointer;line-height:1;padding:0 2px;">✕</button>' +
                '</div>' +
                '<div style="font-size:11px;font-weight:600;color:#252C32;margin-top:4px;line-height:1.35;">' +
                    escapeHtml(o.body || '') +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:7px;">' +
                    '<button type="button" data-open-hist="1" style="background:transparent;border:none;font-size:11px;font-weight:800;color:#9E7B4F;cursor:pointer;text-decoration:underline;padding:0;">Ver en Historial</button>' +
                '</div>';

            const closeBtn = card.querySelector('button[aria-label="Cerrar aviso"]');
            const histBtn = card.querySelector('button[data-open-hist="1"]');
            const removeCard = function () {
                if (card.parentNode) card.parentNode.removeChild(card);
            };
            if (closeBtn) closeBtn.addEventListener('click', removeCard);
            if (histBtn) {
                histBtn.addEventListener('click', function () {
                    removeCard();
                    if (typeof window.openInAppHistorial === 'function') window.openInAppHistorial();
                });
            }
            wrap.appendChild(card);
            while (wrap.children.length > 3) {
                wrap.removeChild(wrap.firstChild);
            }
            setTimeout(removeCard, 6500);
        }

        function dispatchSystemNotification(title, body, tag) {
            try {
                if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
                const notifOpts = {
                    body: String(body || ''),
                    tag: String(tag || ('creata-alert-' + Date.now())),
                    renotify: false,
                    data: { openModule: 'historial' }
                };
                if ('serviceWorker' in navigator) {
                    navigator.serviceWorker.getRegistration('./inventario').then(function (reg) {
                        if (reg && typeof reg.showNotification === 'function') {
                            reg.showNotification(title, notifOpts).catch(function () {
                                try { new Notification(title, notifOpts); } catch (eN) {}
                            });
                        } else {
                            try { new Notification(title, notifOpts); } catch (eN2) {}
                        }
                    }).catch(function () {
                        try { new Notification(title, notifOpts); } catch (eN3) {}
                    });
                } else {
                    new Notification(title, notifOpts);
                }
            } catch (e) {}
        }

        function notifyQuoteCreated(info) {
            if (!(typeof isFotosAppOwner === 'function' && isFotosAppOwner())) return;
            const d = info || {};
            const folio = cleanStr(d.folio) || 'SIN-FOLIO';
            const client = cleanStr(d.clientName) || 'Cliente';
            const store = cleanStr(d.erpStore) || '';
            const advisor = cleanStr(d.advisorName).split('|')[0].trim();
            const total = cleanStr(d.total);
            const sig = 'QUOTE|' + folio;
            if (!markAlertSeen(sig)) return;

            const title = '📋 Nueva Cotización ' + folio;
            const bodyParts = [client];
            if (store) bodyParts.push(store);
            if (advisor) bodyParts.push(advisor);
            if (total) bodyParts.push(total);
            const body = bodyParts.join(' · ');

            if (d.showToast !== false) {
                showInAppToast({ kind: 'quote', title: title, body: body });
            }
            dispatchSystemNotification(title, body, sig);
        }

        function notifyFailure(info) {
            if (!(typeof isFotosAppOwner === 'function' && isFotosAppOwner())) return;
            const d = info || {};
            const clas = cleanStr(d.classification).toUpperCase();
            if (clas && clas.indexOf('ALERTA') !== -1 && clas.indexOf('FALLO') === -1) return;
            if (/CORREGIDO/i.test(cleanStr(d.status))) return;
            const ev = cleanStr(d.event) || 'Falla crítica';
            const mod = cleanStr(d.module) || 'Sistema';
            const det = cleanStr(d.detail).slice(0, 120);
            const ref = cleanStr(d.ref);
            const sig = 'ERR|' + mod + '|' + ev + '|' + ref + '|' + det.slice(0, 60);
            if (!markAlertSeen(sig)) return;

            const title = '⚠️ Falla crítica: ' + ev;
            const body = [mod, ref, det].filter(Boolean).join(' · ');
            showInAppToast({ kind: 'error', title: title, body: body });
            dispatchSystemNotification(title, body, sig);
        }

        async function enableAndTest() {
            let perm = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';
            if (perm === 'default' && typeof Notification.requestPermission === 'function') {
                try {
                    perm = await Notification.requestPermission();
                } catch (e) {}
            }
            try { localStorage.setItem('creata_live_alerts_enabled_v1', '1'); } catch (e) {}
            const title = '🔔 Alertas en vivo activas';
            const body = (perm === 'granted')
                ? 'Recibirás avisos de cotizaciones, seguimiento, conexiones/desconexiones y fallas críticas.'
                : 'Avisos en pantalla activos para cotizaciones, seguimiento, conexiones y fallas críticas.';
            showInAppToast({ kind: 'quote', title: title, body: body });
            if (perm === 'granted') {
                dispatchSystemNotification(title, body, 'creata-alert-test-' + Date.now());
            }
            return perm;
        }

        async function poll() {
            if (pollInFlight || !activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;
            if (!(typeof isFotosAppOwner === 'function' && isFotosAppOwner())) return;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
            pollInFlight = true;
            try {
                const histRows = await fetchSheetCsvRows('HISTORIAL');
                if (Array.isArray(histRows) && histRows.length > 1) {
                    const startIdx = Math.max(1, histRows.length - 12);
                    for (let i = startIdx; i < histRows.length; i++) {
                        const r = histRows[i] || [];
                        const ts = cleanStr(r[0]);
                        const clas = cleanStr(r[1]).toUpperCase();
                        const mod = cleanStr(r[2]);
                        const ev = cleanStr(r[3]);
                        const st = cleanStr(r[4]);
                        const usr = cleanStr(r[5]);
                        const suc = cleanStr(r[6]);
                        const ref = cleanStr(r[7]);
                        const det = cleanStr(r[8]);
                        const rowSig = 'HROW|' + ts + '|' + ev + '|' + ref;
                        if (!pollBaselineSeeded) {
                            markAlertSeen(rowSig);
                            if (ref) markAlertSeen('QUOTE|' + ref);
                            continue;
                        }
                        if (!markAlertSeen(rowSig)) continue;
                        if (/COTIZACI[ÓO]N CREADA|NUEVA_COTIZACION/i.test(ev)) {
                            notifyQuoteCreated({
                                folio: ref || ts,
                                clientName: det.slice(0, 48) || usr,
                                erpStore: suc,
                                advisorName: usr
                            });
                            refreshMyLiveQuotesThrottled(true);
                        } else if (clas.indexOf('FALLO') !== -1 && !/CORREGIDO/i.test(st)) {
                            notifyFailure({
                                classification: clas,
                                module: mod,
                                event: ev,
                                status: st,
                                ref: ref,
                                detail: det || st,
                                user: usr,
                                branch: suc
                            });
                        }
                    }
                    pollBaselineSeeded = true;
                }
            } catch (e) {} finally {
                pollInFlight = false;
            }
        }

        window.CreataLiveAlerts = {
            notifyQuoteCreated: notifyQuoteCreated,
            notifySeguimientoEvent: function () {},
            ingestPresenceSnapshot: function () {},
            notifyFailure: notifyFailure,
            enableAndTest: enableAndTest,
            poll: poll
        };
        window.toggleLiveAlertsPermission = enableAndTest;
    })();

    let _embeddedInvDataPromise = null;
    function loadEmbeddedInventoryDataScriptsIfNeeded() {
        if (Array.isArray(allItems) && allItems.length > 0) {
            return Promise.resolve(true);
        }
        if (Array.isArray(window.CREATA_INV_DATA) && window.CREATA_INV_DATA.length > 0) {
            return Promise.resolve(true);
        }
        if (typeof window.CREATA_INV_GZ === 'string' && window.CREATA_INV_GZ.length > 0) {
            return Promise.resolve(true);
        }
        if (_embeddedInvDataPromise) return _embeddedInvDataPromise;
        if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof document.querySelectorAll !== 'function') {
            return Promise.resolve(false);
        }
        const links = Array.from(document.querySelectorAll('link[rel="creata-lazy-data"]'));
        const list = links
            .map(function (el) { return el && el.getAttribute ? el.getAttribute('href') : ''; })
            .filter(Boolean);
        if (!list.length) {
            return Promise.resolve(false);
        }
        _embeddedInvDataPromise = (async function () {
            for (let i = 0; i < list.length; i++) {
                await new Promise(function (resolve) {
                    let done = false;
                    const finish = function (ok) {
                        if (done) return;
                        done = true;
                        clearTimeout(t);
                        resolve(ok);
                    };
                    const t = setTimeout(function () { finish(false); }, 8000);
                    const sc = document.createElement('script');
                    sc.src = list[i];
                    sc.async = false;
                    sc.onload = function () { finish(true); };
                    sc.onerror = function () { finish(false); };
                    (document.body || document.head || document.documentElement).appendChild(sc);
                });
            }
            return typeof window.CREATA_INV_GZ === 'string' && window.CREATA_INV_GZ.length > 0;
        })().catch(function () { return false; });
        return _embeddedInvDataPromise;
    }
    try { window.loadEmbeddedInventoryDataScriptsIfNeeded = loadEmbeddedInventoryDataScriptsIfNeeded; } catch (eEmbExp) {}

    document.addEventListener('DOMContentLoaded', async function () {
        // Ronda 11 (A3): restaurar primero el caché local en vivo (arranque caliente instantáneo).
        // Solo si no hay caché local válido se descargan y descomprimen inventario-data-1/2/3.js.
        const restoredFromCache = await restoreLiveInventoryCacheIfAny();
        if (!restoredFromCache) {
            await loadEmbeddedInventoryDataScriptsIfNeeded();
            await unpackInitialInventoryIfNeeded();
        }
        restoreLpptOrdersFromLocalCache();
        restoreErpCatalogFromLocalCache();
        applyMcpPhotosCacheToAllItems();
        indexItemsAndGroups();
        lastLiveSignature = computeItemsSignature(allItems);

        // Si el enlace fue abierto por un cliente con ?cotizacion=..., mostrar el Documento Oficial de Cotización sin pedir login
        if (checkAndRenderSharedQuoteDocumentMode()) {
            return;
        }

        initQuoteDraftsSystem();
        openAuthModalForStartup();
        loadErpCatalogLiveFromSheet().then(() => {
            if ((liveErpPricesBySku.size > 0 || liveErpCatalogBySku.size > 0) && Array.isArray(allItems) && allItems.length > 0) {
                let updatedCatalog = false;
                const existingSkus = new Set();
                for (let i = 0; i < allItems.length; i++) {
                    const it = allItems[i];
                    if (!it || !it.s) continue;
                    const skuU = String(it.s).toUpperCase();
                    existingSkus.add(skuU);
                    if (!it.pr) {
                        const livePr = liveErpPricesBySku.get(skuU);
                        if (livePr) {
                            it.pr = livePr;
                            updatedCatalog = true;
                        }
                    }
                    if (!it._avail && getLpptStock(it) >= 1 && hasValidErpPrice(it)) {
                        updatedCatalog = true;
                    }
                }
                liveErpCatalogBySku.forEach((erpMeta, skuU) => {
                    if (!skuU || existingSkus.has(skuU)) return;
                    existingSkus.add(skuU);
                    const st = emptyStocks();
                    const lpptInfo = computeLpptAndLeadTime(skuU, '', 0, '', null);
                    if (isLpptWarehouse(WAREHOUSES[0])) st[0] = lpptInfo.lpptQty;
                    allItems.push(normalizeInventoryItemLive({
                        s: erpMeta.sku || skuU,
                        tp: '',
                        mo: erpMeta.mo || '',
                        n: erpMeta.n || skuU,
                        vr: '',
                        f: '',
                        c: '',
                        tl: '',
                        ct: '',
                        md: '',
                        cm: '',
                        mt: '',
                        m: '',
                        p: '',
                        pr: formatPrice(erpMeta.pr) || '',
                        lt: lpptInfo.lt,
                        baseLt: lpptInfo.baseLt,
                        fe: lpptInfo.fe,
                        fcomp: lpptInfo.fcomp,
                        st: st
                    }, null));
                    updatedCatalog = true;
                });
                if (updatedCatalog) {
                    indexItemsAndGroups();
                    lastLiveSignature = computeItemsSignature(allItems);
                    const curInp = document.getElementById('invSearchInput');
                    applyFilter(curInp ? curInp.value : '', true);
                    tryFulfillPendingWorkspaceDetailRestore();
                }
            }
            if (activeAdvisorSession) {
                if (!activeAdvisorSession.erpAdvisorLabel && erpAdvisorsCatalog.length > 0) {
                    const matched = matchBestErpAdvisorClient(activeAdvisorSession.nombre, activeAdvisorSession.erpStore, erpAdvisorsCatalog);
                    if (matched) {
                        activeAdvisorSession.erpAdvisorLabel = matched.label;
                        activeAdvisorSession.erpAdvisorId = matched.id;
                        activeAdvisorSession.erpAdvisorBranch = matched.branch;
                        saveAdvisorSession(activeAdvisorSession);
                        renderAdvisorHeaderBar();
                    }
                }
                populateQuoteAdvisorControls();
            }
        }).catch(() => {});

        updateCartBadge();
        const inp = document.getElementById('invSearchInput');
        if (inp) {
            _invPrevSearchNonEmpty = Boolean(cleanStr(inp.value));
            let searchBurstFirstTs = 0;
            let searchBurstLastTs = 0;
            let searchBurstEvents = 0;
            let searchBurstTimer = null;
            inp.addEventListener('input', function () {
                const selfInp = this;
                const val = selfInp.value;
                if (searchBurstTimer) {
                    clearTimeout(searchBurstTimer);
                    searchBurstTimer = null;
                }
                if (/[\r\n]/.test(val)) {
                    const cleanedScan = normalizeScannedBarcodeText(val);
                    selfInp.value = cleanedScan;
                    searchBurstFirstTs = 0;
                    searchBurstLastTs = 0;
                    searchBurstEvents = 0;
                    if (cleanedScan) {
                        processScannedBarcode(cleanedScan, { source: 'Buscador / P2300L' });
                        try {
                            if (typeof selfInp.select === 'function') selfInp.select();
                            if (typeof selfInp.setSelectionRange === 'function') {
                                selfInp.setSelectionRange(0, String(selfInp.value || '').length);
                            }
                            if (isModalOpenById('productDetailModal') && typeof selfInp.blur === 'function') {
                                selfInp.blur();
                            }
                        } catch (e) {}
                        return;
                    }
                }
                const nowTs = Date.now();
                if (!val.trim()) {
                    searchBurstFirstTs = 0;
                    searchBurstLastTs = 0;
                    searchBurstEvents = 0;
                } else {
                    if (!searchBurstFirstTs || (nowTs - searchBurstLastTs) > 420) {
                        searchBurstFirstTs = nowTs;
                        searchBurstEvents = 1;
                    } else {
                        searchBurstEvents++;
                    }
                    searchBurstLastTs = nowTs;
                    const cleanedCandidate = normalizeScannedBarcodeText(val);
                    const elapsed = Math.max(1, nowTs - searchBurstFirstTs);
                    const avgPerChar = elapsed / Math.max(1, cleanedCandidate.length - 1);
                    if (cleanedCandidate.length >= 4 && searchBurstEvents >= 2 && avgPerChar <= 95 && elapsed <= 1600) {
                        searchBurstTimer = setTimeout(function () {
                            searchBurstTimer = null;
                            const latest = normalizeScannedBarcodeText(selfInp.value);
                            if (latest.length >= 4) {
                                const hit = resolveScannedBarcode(latest);
                                if (hit && (hit.status === 'quotable' || hit.status === 'out_of_stock')) {
                                    processScannedBarcode(latest, { source: 'Buscador / P2300L' });
                                    try {
                                        if (typeof selfInp.select === 'function') selfInp.select();
                                        if (typeof selfInp.setSelectionRange === 'function') {
                                            selfInp.setSelectionRange(0, String(selfInp.value || '').length);
                                        }
                                        if (isModalOpenById('productDetailModal') && typeof selfInp.blur === 'function') {
                                            selfInp.blur();
                                        }
                                    } catch (e) {}
                                }
                            }
                        }, 260);
                    }
                }
                const nowNonEmpty = Boolean(cleanStr(val));
                if (!_invPrevSearchNonEmpty && nowNonEmpty) {
                    notifyInvBackStatePush('inv_search');
                }
                _invPrevSearchNonEmpty = nowNonEmpty;
                const clearBtn = document.getElementById('invClearBtn');
                if (clearBtn) {
                    clearBtn.style.display = '';
                    clearBtn.classList.toggle('hidden', !nowNonEmpty);
                }
                if (searchDebounceTimer) {
                    clearTimeout(searchDebounceTimer);
                    searchDebounceTimer = null;
                }
                if (!nowNonEmpty) {
                    applyFilter('');
                    scheduleSaveInvWorkspaceCheckpoint();
                } else {
                    searchDebounceTimer = setTimeout(function () {
                        searchDebounceTimer = null;
                        applyFilter(val);
                        scheduleSaveInvWorkspaceCheckpoint();
                    }, 85);
                }
            });
        }
        applyIosNoAutoZoomViewportGuard();
        applyFilter('');
        bindInvPersistenceListeners();
        const bootModuleIntent = readAndConsumeOpenModuleIntent();
        const bootAuthReady = !!(activeAdvisorSession && !activeAdvisorSession.mustChangeKey);
        const bootRestoredModule = restoreInvWorkspaceCheckpoint();
        if (bootModuleIntent) {
            if (bootAuthReady) {
                if (!isGuestSession() && bootModuleIntent !== bootRestoredModule) {
                    window.openInAppModule(bootModuleIntent);
                }
            } else {
                pendingPostAuthModuleIntent = bootModuleIntent;
            }
        }
        if (inp) _invPrevSearchNonEmpty = Boolean(cleanStr(inp.value));
        initInventarioBackNav();
        if (bootAuthReady && typeof window.maybeTriggerStartupInitialQuestion === 'function') {
            window.maybeTriggerStartupInitialQuestion();
        }

        const loadMoreSentinel = document.getElementById('invLoadMoreWrap');
        if (loadMoreSentinel && typeof IntersectionObserver !== 'undefined') {
            const moreObs = new IntersectionObserver(function (entries) {
                if (entries && entries.some(e => e.isIntersecting) && renderedCount < filteredGroups.length) {
                    renderMoreItems(getAdaptivePageSize());
                }
            }, { rootMargin: '420px 0px' });
            moreObs.observe(loadMoreSentinel);
        }
        refreshLiveSheetNow(true);
        if (typeof startInvUpdateWatcher === 'function') {
            setTimeout(function () {
                try { startInvUpdateWatcher(); } catch (eUpW) {}
            }, 1500);
        }
        window.creataHasActiveWork = function (opts) {
            const forEviction = Boolean(opts && opts.forEviction);
            try {
                if (!forEviction) {
                    if (typeof cart !== 'undefined' && cart && typeof cart === 'object' && Object.keys(cart).length > 0) {
                        return true;
                    }
                    try {
                        const rawOutbox = localStorage.getItem('creata_inv_offline_outbox_v1');
                        if (rawOutbox && rawOutbox.length > 2) {
                            const parsedOutbox = JSON.parse(rawOutbox);
                            if (Array.isArray(parsedOutbox) && parsedOutbox.length > 0) return true;
                        }
                    } catch (eOb) {}
                }
                const openModalIds = ['cartModal', 'newErpClientModal', 'productDetailModal', 'uploadPhotoModal'];
                for (let i = 0; i < openModalIds.length; i++) {
                    const el = document.getElementById(openModalIds[i]);
                    if (el && el.classList && el.classList.contains('open')) return true;
                }
                const segModalIds = ['seg_previewModal', 'seg_modalCerrarCotizacion', 'seg_modalKevinAudit'];
                for (let j = 0; j < segModalIds.length; j++) {
                    const sel = document.getElementById(segModalIds[j]);
                    if (sel && sel.classList && !sel.classList.contains('cm-hidden')) return true;
                }
                const newCliName = document.getElementById('newCliNombre');
                if (newCliName && String(newCliName.value || '').trim()) return true;
            } catch (eBusy) {}
            return false;
        };

        function runSmartLivePollTick() {
            const active = (typeof window.isCreataFrameActive === 'function')
                ? window.isCreataFrameActive()
                : (document.visibilityState === 'visible');
            if (active) {
                if (activeInAppModule !== 'seguimiento') {
                    refreshLiveSheetNow(false);
                }
                sendInvPresenceHeartbeat(activeAdvisorSession, false);
                refreshMyLiveQuotesThrottled(false);
                if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.poll === 'function') {
                    window.CreataLiveAlerts.poll();
                }
            }
        }
        setInterval(runSmartLivePollTick, 60000);
        let _frameCatchupTimer = null;
        window.addEventListener('creata-frame-active-changed', function (ev) {
            if (!ev || !ev.detail || !ev.detail.active) return;
            if (_frameCatchupTimer) clearTimeout(_frameCatchupTimer);
            const jitterMs = Math.floor(Math.random() * 1200);
            _frameCatchupTimer = setTimeout(function () {
                _frameCatchupTimer = null;
                runSmartLivePollTick();
            }, jitterMs);
        });
        window.addEventListener('focus', function () {
            if (typeof window.isCreataFrameActive === 'function' && !window.isCreataFrameActive()) return;
            if (activeInAppModule !== 'seguimiento') {
                refreshLiveSheetNow(false);
            }
            sendInvPresenceHeartbeat(activeAdvisorSession, false);
            refreshMyLiveQuotesThrottled(false);
            const modal = document.getElementById('settingsModal');
            if (modal && modal.classList.contains('open') && isRealAdminAccount() && !isKevinAdvisorPreviewActive() && hasAdminPerm('equipoInvitados') && typeof window.refreshSettingsTeamPresence === 'function') {
                window.refreshSettingsTeamPresence(false);
            }
        });
        window.addEventListener('online', function () {
            flushInvOfflineOutbox().catch(() => {});
            refreshLiveSheetNow(true);
            refreshMyLiveQuotesThrottled(true);
            if (typeof retryVisibleFailedPhotosNow === 'function') {
                try { retryVisibleFailedPhotosNow(); } catch (eRp) {}
            }
            if (typeof window.checkInventarioUpdate === 'function') {
                try { window.checkInventarioUpdate(false); } catch (eCu) {}
            }
        });
        window.addEventListener('offline', function () {
            if (typeof window.saveQuoteDraftMeta === 'function' && !isActiveQuoteCompleted()) {
                window.saveQuoteDraftMeta();
            }
            saveInvWorkspaceCheckpointNow();
            setLiveConnectionStatus(false);
        });
        const saveMountedModuleCheckpoints = function () {
            try {
                if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.isMounted === 'function' && window.CreataSeguimientoModule.isMounted()) {
                    window.CreataSeguimientoModule.saveCheckpoint();
                }
            } catch (e) {}
            try {
                if (window.CreataHistorialModule && typeof window.CreataHistorialModule.isMounted === 'function' && window.CreataHistorialModule.isMounted()) {
                    window.CreataHistorialModule.saveCheckpoint();
                }
            } catch (e) {}
        };
        // Sin purgar borradores al salir: en celular abrir WhatsApp dispara pagehide
        window.addEventListener('pagehide', function () {
            if (typeof window.saveQuoteDraftMeta === 'function' && !isActiveQuoteCompleted()) {
                window.saveQuoteDraftMeta();
            }
            saveInvWorkspaceCheckpointNow();
            saveMountedModuleCheckpoints();
        });
        window.addEventListener('beforeunload', function () {
            if (typeof window.saveQuoteDraftMeta === 'function' && !isActiveQuoteCompleted()) {
                window.saveQuoteDraftMeta();
            }
            saveInvWorkspaceCheckpointNow();
            saveMountedModuleCheckpoints();
        });
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'hidden') {
                if (typeof window.saveQuoteDraftMeta === 'function' && !isActiveQuoteCompleted()) {
                    window.saveQuoteDraftMeta();
                }
                saveInvWorkspaceCheckpointNow();
                saveMountedModuleCheckpoints();
            } else if (document.visibilityState === 'visible') {
                pruneExpiredQuoteDrafts(true);
                refreshLiveSheetNow(false);
                sendInvPresenceHeartbeat(activeAdvisorSession, false);
                refreshMyLiveQuotesThrottled(false);
            }
        });

        // Abrir inventario.html aun sin internet (solo controla esta página; Catálogo/Admin no se tocan)
        if ('serviceWorker' in navigator && window.isSecureContext) {
            const CURRENT_RELEASE_TAG = CREATA_APP_VERSION;
            const RELEASE_TAG_KEY = 'creata_inv_app_release_v1';
            // Ronda 11 (C1): nunca auto-recargar silenciosamente al cambiar el Service Worker;
            // los avisos rojos de versión y el botón Actualizar controlan el recargado manual.
            navigator.serviceWorker.addEventListener('controllerchange', function () {
                // Sin recarga automática silenciosa
            });
            // Limpieza silenciosa de caché de scripts 1 sola vez por nueva versión (sin cerrar sesión del usuario)
            try {
                const prevRelease = localStorage.getItem(RELEASE_TAG_KEY);
                if (prevRelease !== CURRENT_RELEASE_TAG) {
                    localStorage.setItem(RELEASE_TAG_KEY, CURRENT_RELEASE_TAG);
                    if (typeof caches !== 'undefined' && caches && typeof caches.keys === 'function') {
                        caches.keys().then(function (keys) {
                            return Promise.all((keys || [])
                                .filter(function (k) { return k.indexOf('creata-inventario-offline-v') === 0; })
                                .map(function (k) { return caches.delete(k); }));
                        }).catch(function () {});
                    }
                }
            } catch (eRelTag) {}
            navigator.serviceWorker.register('inventario-sw.js', {
                scope: './inventario',
                updateViaCache: 'none'
            }).then(function (reg) {
                if (!reg) return;
                reg.addEventListener('updatefound', function () {
                    const nw = reg.installing;
                    if (!nw) return;
                    nw.addEventListener('statechange', function () {
                        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                            try { saveInvWorkspaceCheckpointNow(); } catch (eCk) {}
                        }
                    });
                });
                const checkInvSwUpdate = function () {
                    try {
                        if (typeof reg.update === 'function') reg.update().catch(function () {});
                    } catch (eUpd) {}
                };
                checkInvSwUpdate();
                setInterval(function () {
                    if (document.visibilityState === 'visible') checkInvSwUpdate();
                }, 10 * 60 * 1000);
                document.addEventListener('visibilitychange', function () {
                    if (document.visibilityState === 'visible') {
                        checkInvSwUpdate();
                    }
                });
                window.addEventListener('online', checkInvSwUpdate);
            }).catch(function () {});
        }
        syncPwaInstallButtonState();
    });

    // ------------------------------------------------------------------------
    // INSTALACIÓN DE APP MÓVIL Y ESCRITORIO (PWA iOS / ANDROID / WINDOWS / MAC)
    // - Instala directo en 1 toque cuando el navegador soporta beforeinstallprompt
    // - Se oculta automáticamente si la app ya está instalada en el dispositivo
    // ------------------------------------------------------------------------
    const PWA_INSTALLED_STORAGE_KEY = 'creata_pwa_installed_v1';
    const CREATA_APPLE_WEBCLIP_ICON_B64 = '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';
    let deferredPwaInstallPrompt = null;

    function isRunningStandalonePwa() {
        try {
            if (window.matchMedia && (
                window.matchMedia('(display-mode: standalone)').matches ||
                window.matchMedia('(display-mode: fullscreen)').matches ||
                window.matchMedia('(display-mode: minimal-ui)').matches ||
                window.matchMedia('(display-mode: window-controls-overlay)').matches
            )) return true;
            if (window.navigator && window.navigator.standalone === true) return true;
            if (window.location && /[?&]pwa=1(?:&|$)/.test(String(window.location.search || ''))) return true;
            if (typeof document !== 'undefined' && document.referrer && document.referrer.indexOf('android-app://') === 0) return true;
            if (window.parent && window.parent !== window && window.parent.matchMedia && window.parent.matchMedia('(display-mode: standalone)').matches) return true;
        } catch (e) {}
        return false;
    }

    function hasRecordedPwaInstall() {
        if (isRunningStandalonePwa()) {
            try { localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1'); } catch (e) {}
            return true;
        }
        try {
            if (!deferredPwaInstallPrompt && localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === '1') {
                return true;
            }
        } catch (e) {}
        return false;
    }

    function isIosMobileDevice() {
        try {
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            if (/iPhone|iPad|iPod/i.test(ua)) return true;
            if (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0) > 1) return true;
        } catch (e) {}
        return false;
    }

    function isInAppWebViewBrowser() {
        try {
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            return /WhatsApp|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok/i.test(ua);
        } catch (e) {}
        return false;
    }

    function isIosSafariBrowser() {
        try {
            if (!isIosMobileDevice()) return false;
            if (isInAppWebViewBrowser()) return false;
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            if (/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|YaBrowser/i.test(ua)) return false;
            return /Safari|AppleWebKit/i.test(ua);
        } catch (e) {}
        return false;
    }

    function isMacDesktopSafari() {
        try {
            if (isIosMobileDevice()) return false;
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            return /Macintosh/i.test(ua) && /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/i.test(ua);
        } catch (e) {}
        return false;
    }

    function resolveCreataAppBaseDirUrl() {
        try {
            if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
                const origin = String(window.location.origin || '').replace(/\/+$/, '');
                const pathname = String(window.location.pathname || '');
                const slashIdx = pathname.lastIndexOf('/');
                const dir = slashIdx >= 0 ? pathname.slice(0, slashIdx + 1) : '/';
                return origin + dir;
            }
        } catch (e) {}
        return 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/';
    }

    function escapeXmlTextForPlist(val) {
        return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    window.buildCreataAppleWebClipMobileConfigXml = function (customTargetUrl) {
        const targetUrl = String(customTargetUrl || (resolveCreataAppBaseDirUrl() + 'inventario.html?pwa=1')).trim();
        const iconLines = (String(CREATA_APPLE_WEBCLIP_ICON_B64 || '').match(/.{1,68}/g) || [])
            .map(function (line) { return '            ' + line; })
            .join('\n');
        return [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
            '<plist version="1.0">',
            '<dict>',
            '    <key>PayloadContent</key>',
            '    <array>',
            '        <dict>',
            '            <key>FullScreen</key>',
            '            <true/>',
            '            <key>Icon</key>',
            '            <data>',
            iconLines,
            '            </data>',
            '            <key>IgnoreManifestScope</key>',
            '            <false/>',
            '            <key>IsRemovable</key>',
            '            <true/>',
            '            <key>Label</key>',
            '            <string>CREATA Muebles</string>',
            '            <key>PayloadDescription</key>',
            '            <string>Crea el acceso directo de CREATA Muebles en la pantalla de inicio.</string>',
            '            <key>PayloadDisplayName</key>',
            '            <string>CREATA Muebles</string>',
            '            <key>PayloadIdentifier</key>',
            '            <string>com.creatamuebles.cotizador.webclip</string>',
            '            <key>PayloadOrganization</key>',
            '            <string>CREATA Muebles</string>',
            '            <key>PayloadType</key>',
            '            <string>com.apple.webClip.managed</string>',
            '            <key>PayloadUUID</key>',
            '            <string>3f91b2c4-88d0-4e12-a567-9b0c1d2e3f44</string>',
            '            <key>PayloadVersion</key>',
            '            <integer>1</integer>',
            '            <key>Precomposed</key>',
            '            <true/>',
            '            <key>URL</key>',
            '            <string>' + escapeXmlTextForPlist(targetUrl) + '</string>',
            '        </dict>',
            '    </array>',
            '    <key>PayloadDescription</key>',
            '    <string>Instala el icono directo de CREATA Inventario y Cotizador en tu pantalla de inicio.</string>',
            '    <key>PayloadDisplayName</key>',
            '    <string>CREATA Muebles — Acceso Directo</string>',
            '    <key>PayloadIdentifier</key>',
            '    <string>com.creatamuebles.cotizador.profile</string>',
            '    <key>PayloadOrganization</key>',
            '    <string>CREATA Muebles</string>',
            '    <key>PayloadRemovalDisallowed</key>',
            '    <false/>',
            '    <key>PayloadType</key>',
            '    <string>Configuration</string>',
            '    <key>PayloadUUID</key>',
            '    <string>8a74c9e2-51b4-4f88-9c31-7d2e6f104a91</string>',
            '    <key>PayloadVersion</key>',
            '    <integer>1</integer>',
            '</dict>',
            '</plist>'
        ].join('\n');
    };

    window.downloadCreataAppleWebClipProfile = function () {
        const xml = window.buildCreataAppleWebClipMobileConfigXml();
        const filename = 'CREATA-App.mobileconfig';
        const mimeType = 'application/x-apple-aspen-config';
        let downloadHref = '';
        let createdBlobUrl = '';
        try {
            if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                const blob = new Blob([xml], { type: mimeType });
                createdBlobUrl = URL.createObjectURL(blob);
                downloadHref = createdBlobUrl;
            }
        } catch (eBlob) {}
        if (!downloadHref) {
            downloadHref = 'data:' + mimeType + ';charset=utf-8,' + encodeURIComponent(xml);
        }
        window.__lastAppleWebClipDownload = {
            filename: filename,
            mimeType: mimeType,
            href: downloadHref,
            xml: xml
        };
        try {
            if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
                const a = document.createElement('a');
                a.href = downloadHref;
                a.download = filename;
                if (a.setAttribute) {
                    a.setAttribute('href', downloadHref);
                    a.setAttribute('download', filename);
                }
                if (a.style) a.style.display = 'none';
                if (document.body && typeof document.body.appendChild === 'function') {
                    document.body.appendChild(a);
                }
                if (typeof a.click === 'function') a.click();
                if (a.parentNode && typeof a.parentNode.removeChild === 'function') {
                    a.parentNode.removeChild(a);
                }
            } else if (window.location) {
                window.location.href = downloadHref;
            }
        } catch (eClick) {
            try { if (window.location) window.location.href = downloadHref; } catch (eLoc) {}
        }
        if (createdBlobUrl && typeof setTimeout === 'function' && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            const revokeTimer = setTimeout(function () {
                try { URL.revokeObjectURL(createdBlobUrl); } catch (eRev) {}
            }, 60000);
            if (revokeTimer && typeof revokeTimer.unref === 'function') revokeTimer.unref();
        }
        window.closeInstallAppModal();
        showToast('⬇ Acceso directo descargado: toca "Permitir" y luego "Instalar" en Configuración ⚙️');
        return true;
    };

    window.openInIosSafariForInstall = function () {
        const httpsUrl = resolveCreataAppBaseDirUrl() + 'instalar.html?auto=1';
        const safariUrl = httpsUrl
            .replace(/^https:\/\//i, 'x-safari-https://')
            .replace(/^http:\/\//i, 'x-safari-http://');
        window.__lastIosSafariRedirectUrl = safariUrl;
        try {
            if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
                const a = document.createElement('a');
                a.href = safariUrl;
                if (a.setAttribute) a.setAttribute('href', safariUrl);
                if (a.style) a.style.display = 'none';
                if (document.body && typeof document.body.appendChild === 'function') {
                    document.body.appendChild(a);
                }
                if (typeof a.click === 'function') a.click();
                if (a.parentNode && typeof a.parentNode.removeChild === 'function') {
                    a.parentNode.removeChild(a);
                }
            }
        } catch (eSaf) {}
        window.openInstallAppModal();
        return safariUrl;
    };

    function applyIosNoAutoZoomViewportGuard() {
        try {
            if (window.CreataBackNav && typeof window.CreataBackNav.installZoomLock === 'function') {
                window.CreataBackNav.installZoomLock({ win: window, doc: document });
                return;
            }
            if (typeof document === 'undefined' || !document.querySelector) return;
            const vp = document.querySelector('meta[name="viewport"]');
            if (!vp) return;
            const cur = String(vp.getAttribute('content') || '');
            const hasInteractiveWidget = /\binteractive-widget\s*=\s*resizes-content\b/i.test(cur);
            vp.setAttribute(
                'content',
                'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover'
                + (hasInteractiveWidget ? ', interactive-widget=resizes-content' : '')
            );
        } catch (e) {}
    }

    applyIosNoAutoZoomViewportGuard();

    function syncPwaInstallButtonState() {
        const fabBtn = document.getElementById('fabInstallAppBtn');
        const headerBtn = document.getElementById('headerInstallAppBtn');
        const nativeModalBtn = document.getElementById('btnTriggerNativeAppInstall');
        const inAppCard = document.getElementById('installInAppBrowserCard');
        const openSafariBtn = document.getElementById('btnOpenIosSafariInstall');
        const iosCard = document.getElementById('installIosCard');
        const androidCard = document.getElementById('installAndroidCard');
        const macSafariCard = document.getElementById('installMacSafariCard');
        const isInstalled = hasRecordedPwaInstall();
        const isIos = isIosMobileDevice();
        const isIosSaf = isIosSafariBrowser();
        const isMacSaf = isMacDesktopSafari();
        const isInApp = isInAppWebViewBrowser();
        const needsSafariSwitch = isIos && !isIosSaf;

        if (fabBtn) {
            fabBtn.classList.toggle('hidden', isInstalled);
            fabBtn.style.display = isInstalled ? 'none' : '';
            fabBtn.setAttribute('aria-hidden', isInstalled ? 'true' : 'false');
        }
        if (headerBtn) {
            headerBtn.classList.toggle('hidden', isInstalled);
            headerBtn.style.display = isInstalled ? 'none' : '';
            headerBtn.setAttribute('aria-hidden', isInstalled ? 'true' : 'false');
        }
        if (nativeModalBtn) {
            nativeModalBtn.classList.toggle('hidden', !deferredPwaInstallPrompt || isInstalled);
        }
        if (inAppCard) {
            inAppCard.classList.toggle('hidden', (!isInApp && !needsSafariSwitch) || isInstalled);
        }
        if (openSafariBtn) {
            openSafariBtn.classList.toggle('hidden', !needsSafariSwitch || isInstalled);
        }
        if (macSafariCard) {
            macSafariCard.classList.toggle('hidden', !isMacSaf);
            macSafariCard.classList.toggle('inv-install-card-highlight', isMacSaf);
            macSafariCard.style.order = isMacSaf ? '-1' : '';
        }
        if (iosCard) {
            iosCard.classList.toggle('inv-install-card-highlight', isIos);
            iosCard.style.order = isIos ? '-1' : '';
        }
        if (androidCard) {
            androidCard.classList.toggle('inv-install-card-highlight', !isIos && !isMacSaf && !!deferredPwaInstallPrompt);
        }
    }

    function maybeHandleAutoInstallQueryParam() {
        try {
            if (!window.location || !/[?&]instalar=1(?:&|$)/.test(String(window.location.search || ''))) return;
            if (hasRecordedPwaInstall()) return;
            if (isIosMobileDevice() && isIosSafariBrowser()) {
                window.downloadCreataAppleWebClipProfile();
                return;
            }
            window.openInstallAppModal();
        } catch (e) {}
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('beforeinstallprompt', function (e) {
            e.preventDefault();
            deferredPwaInstallPrompt = e;
            try { localStorage.removeItem(PWA_INSTALLED_STORAGE_KEY); } catch (err) {}
            syncPwaInstallButtonState();
        });
        window.addEventListener('appinstalled', function () {
            deferredPwaInstallPrompt = null;
            try { localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1'); } catch (err) {}
            syncPwaInstallButtonState();
            window.closeInstallAppModal();
            showToast('✓ Aplicación instalada correctamente');
        });
        if (window.matchMedia) {
            try {
                const mq = window.matchMedia('(display-mode: standalone)');
                if (mq && typeof mq.addEventListener === 'function') {
                    mq.addEventListener('change', syncPwaInstallButtonState);
                } else if (mq && typeof mq.addListener === 'function') {
                    mq.addListener(syncPwaInstallButtonState);
                }
            } catch (e) {}
        }
        if (window.navigator && typeof window.navigator.getInstalledRelatedApps === 'function') {
            window.navigator.getInstalledRelatedApps().then(function (apps) {
                if (Array.isArray(apps) && apps.length > 0) {
                    deferredPwaInstallPrompt = null;
                    try { localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1'); } catch (err) {}
                    syncPwaInstallButtonState();
                }
            }).catch(function () {});
        }
        syncPwaInstallButtonState();
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('DOMContentLoaded', function () {
                syncPwaInstallButtonState();
                maybeHandleAutoInstallQueryParam();
            });
        }
    }

    window.copyCurrentAppInstallUrl = function () {
        const url = resolveCreataAppBaseDirUrl() + 'instalar.html';
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            Promise.resolve(navigator.clipboard.writeText(url))
                .then(function () { showToast('✓ Enlace de descarga copiado. Envíalo o ábrelo en Safari/Chrome.'); })
                .catch(function () {});
            return;
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = url;
            ta.setAttribute('readonly', 'readonly');
            ta.style.cssText = 'position:fixed;left:-9999px;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast('✓ Enlace de descarga copiado. Envíalo o ábrelo en Safari/Chrome.');
        } catch (e) {}
    };

    window.openInstallAppModal = function () {
        syncPwaInstallButtonState();
        if (hasRecordedPwaInstall()) {
            return;
        }
        const modal = document.getElementById('installAppModal');
        if (modal) {
            modal.classList.add('open');
            notifyInvBackStatePush('install_modal');
        }
    };

    window.closeInstallAppModal = function () {
        const modal = document.getElementById('installAppModal');
        if (modal) modal.classList.remove('open');
    };

    window.triggerNativeAppInstall = async function () {
        if (!deferredPwaInstallPrompt) return false;
        const promptEvent = deferredPwaInstallPrompt;
        deferredPwaInstallPrompt = null;
        try {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice && choice.outcome === 'accepted') {
                try { localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1'); } catch (err) {}
                window.closeInstallAppModal();
                syncPwaInstallButtonState();
                showToast('✓ Instalando aplicación...');
                return true;
            }
        } catch (e) {}
        syncPwaInstallButtonState();
        return false;
    };

    window.handleInstallAppClick = async function () {
        syncPwaInstallButtonState();
        if (hasRecordedPwaInstall()) {
            showToast('✓ La aplicación ya está instalada en este dispositivo');
            return false;
        }
        if (deferredPwaInstallPrompt) {
            return await window.triggerNativeAppInstall();
        }
        if (isIosMobileDevice()) {
            if (isInAppWebViewBrowser() || !isIosSafariBrowser()) {
                window.openInIosSafariForInstall();
                return false;
            }
            return window.downloadCreataAppleWebClipProfile();
        }
        window.openInstallAppModal();
        return false;
    };
