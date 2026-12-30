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
