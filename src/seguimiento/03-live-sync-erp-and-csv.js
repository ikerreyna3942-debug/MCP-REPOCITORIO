  // ============================================================================
  // CARGA EN VIVO (CON SOPORTE OPCIONAL seg_get_state + RESPALDO CSV + STAMP #6)
  // ============================================================================
  async function tryFetchAuthenticatedSegState() {
    const token = cleanStr(APP_STATE.user && APP_STATE.user.authToken);
    if (!token) return null;
    try {
      const res = await callWebAppPost({ action: 'seg_get_state' }, 7000);
      if (!res || !res.ok) return null;
      const sh = (res.sheets && typeof res.sheets === 'object') ? res.sheets : {};
      const cotCreataRows = Array.isArray(sh.COTIZACIONES_CREATA)
        ? sh.COTIZACIONES_CREATA
        : (Array.isArray(res.cotCreataRows) ? res.cotCreataRows : null);
      const cotArchivadasRows = Array.isArray(sh.COTIZACIONES_ARCHIVADAS)
        ? sh.COTIZACIONES_ARCHIVADAS
        : (Array.isArray(res.cotArchivadasRows) ? res.cotArchivadasRows : null);
      const cotVivoRows = Array.isArray(sh.COTIZACIONES_EN_VIVO)
        ? sh.COTIZACIONES_EN_VIVO
        : (Array.isArray(res.cotVivoRows) ? res.cotVivoRows : null);
      if (!Array.isArray(cotCreataRows) && !Array.isArray(cotArchivadasRows) && !Array.isArray(cotVivoRows)) {
        return null;
      }
      return {
        ok: true,
        updatedAt: res.updatedAt || '',
        roleScope: res.roleScope || '',
        cotCreataRows,
        cotArchivadasRows,
        cotVivoRows,
        cierresRows: Array.isArray(sh.CIERRES_COTIZACIONES)
          ? sh.CIERRES_COTIZACIONES
          : (Array.isArray(res.cierresRows) ? res.cierresRows : null),
        cfgRows: Array.isArray(sh.CONFIG_CREATA)
          ? sh.CONFIG_CREATA
          : (Array.isArray(res.cfgRows) ? res.cfgRows : null),
        histMovRows: Array.isArray(sh.HISTORIAL_MOVIMIENTOS)
          ? sh.HISTORIAL_MOVIMIENTOS
          : (Array.isArray(res.histMovRows) ? res.histMovRows : null),
        histInvRows: Array.isArray(sh.HISTORIAL_SEG)
          ? sh.HISTORIAL_SEG
          : (Array.isArray(sh.HISTORIAL)
            ? sh.HISTORIAL
            : (Array.isArray(res.histInvRows)
              ? res.histInvRows
              : (Array.isArray(res.histSegRows) ? res.histSegRows : null))),
        invRows: Array.isArray(sh.INVENTARIO_EN_VIVO)
          ? sh.INVENTARIO_EN_VIVO
          : (Array.isArray(res.invRows) ? res.invRows : null),
        followupsByFolio: (res.followupsByFolio && typeof res.followupsByFolio === 'object')
          ? res.followupsByFolio
          : null,
        inventoryPhotosBySku: (res.inventoryPhotosBySku && typeof res.inventoryPhotosBySku === 'object')
          ? res.inventoryPhotosBySku
          : null,
        advisorsDirectory: Array.isArray(res.advisorsDirectory) ? res.advisorsDirectory : null
      };
    } catch (e) {}
    return null;
  }

  function hydrateLiveInventoryFromHost() {
    try {
      if (mountOpts && typeof mountOpts.getLiveInventorySnapshot === 'function') {
        const hostMap = mountOpts.getLiveInventorySnapshot();
        if (hostMap && typeof hostMap === 'object' && Object.keys(hostMap).length > 0) {
          const byName = {};
          for (const skuKey of Object.keys(hostMap)) {
            const p = hostMap[skuKey];
            if (!p) continue;
            const photo = resolveProductPhoto(p.fotoRaw || p.foto || '');
            hostMap[skuKey] = {
              ...p,
              fotoId: photo.driveId || p.fotoId || '',
              fotoThumb: photo.thumbUrl || p.fotoThumb || '',
              fotoUrl: photo.fullUrl || p.fotoUrl || ''
            };
            if (p.nombre) byName[normalizeText(p.nombre)] = hostMap[skuKey];
          }
          APP_STATE.inventoryBySku = hostMap;
          APP_STATE.inventoryByName = byName;
          return true;
        }
      }
    } catch (eHostInv) {}
    return false;
  }

  function hydrateFromLocalSnapshotSync() {
    hydrateDirectoryFromCacheSync();
    hydrateLiveInventoryFromHost();
    const rawCachedSnapshot = readJsonStorage(SEG_LIVE_SNAPSHOT_KEY, null);
    const currentEmail = APP_STATE.user ? normalizeEmail(APP_STATE.user.correo) : '';
    const snapEmail = rawCachedSnapshot && rawCachedSnapshot.userEmail ? normalizeEmail(rawCachedSnapshot.userEmail) : '';
    const snapOwnedByCurrentUser = !snapEmail || !currentEmail || snapEmail === currentEmail;
    const cachedSnapshot = snapOwnedByCurrentUser ? rawCachedSnapshot : null;
    if (cachedSnapshot && cachedSnapshot.deltaMeta && typeof cachedSnapshot.deltaMeta === 'object') {
      _segDeltaVersion = Number(cachedSnapshot.deltaMeta.version || 0) || 0;
      _segDeltaInvVersion = cleanStr(cachedSnapshot.deltaMeta.invVersion || '');
      if (cachedSnapshot.deltaMeta.rowWatermarks && typeof cachedSnapshot.deltaMeta.rowWatermarks === 'object') {
        _segRowWatermarks = Object.assign({ cotCreata: 0, cotArchivadas: 0, cotVivo: 0, cierres: 0, histMov: 0, histSeg: 0 }, cachedSnapshot.deltaMeta.rowWatermarks);
      }
    }
    const localBridgeQuotes = readJsonStorage(APP_QUOTES_BRIDGE_KEY, []);
    const hasSnap = Boolean(cachedSnapshot && Array.isArray(cachedSnapshot.rawPartidas) && cachedSnapshot.rawPartidas.length);
    const hasBridge = Array.isArray(localBridgeQuotes) && localBridgeQuotes.length > 0;
    if (!hasSnap && !hasBridge) return false;

    if (cachedSnapshot && cachedSnapshot.config) {
      Object.assign(APP_STATE.config, cachedSnapshot.config);
    }
    if (cachedSnapshot && cachedSnapshot.inventoryBySku && Object.keys(APP_STATE.inventoryBySku).length === 0) {
      APP_STATE.inventoryBySku = cachedSnapshot.inventoryBySku;
      const byName = {};
      for (const skuKey of Object.keys(APP_STATE.inventoryBySku)) {
        const p = APP_STATE.inventoryBySku[skuKey];
        if (p && p.nombre) byName[normalizeText(p.nombre)] = p;
      }
      APP_STATE.inventoryByName = byName;
    }

    const closuresMap = Object.assign(
      {},
      (cachedSnapshot && cachedSnapshot.closures) || {},
      readJsonStorage(SEG_CLOSURES_CACHE_KEY, {})
    );
    const phoneByFolio = Object.assign({}, readJsonStorage(SEG_PHONES_CACHE_KEY, {}));
    const contactedByFolio = Object.assign({}, readJsonStorage(SEG_CONTACTED_CACHE_KEY, {}));
    const appCreatedFolios = new Set(
      (cachedSnapshot && Array.isArray(cachedSnapshot.appCreatedFolios))
        ? cachedSnapshot.appCreatedFolios.map(f => cleanStr(f).toUpperCase()).filter(Boolean)
        : []
    );

    const byPartida = new Map();
    if (hasSnap) {
      for (const cp of cachedSnapshot.rawPartidas) {
        if (!cp || !cp.ID_Partida || !cp.Folio_ERP) continue;
        const fol = cleanStr(cp.Folio_ERP).toUpperCase();
        const photo = getItemPhotoMeta(cp);
        const itemObj = {
          ...cp,
          Folio_ERP: fol,
          WhatsApp_Cliente: phoneByFolio[fol] || cleanPhone(cp.WhatsApp_Cliente),
          Fecha_Ultimo_Aviso: contactedByFolio[fol] || cleanStr(cp.Fecha_Ultimo_Aviso),
          Foto_Url: photo.fullUrl,
          Foto_Thumb: photo.thumbUrl,
          Foto_Drive_Id: photo.driveId,
          Creada_En_App: appCreatedFolios.has(fol)
        };
        evaluateItemUrgency(itemObj);
        byPartida.set(cp.ID_Partida, itemObj);
      }
    }

    if (hasBridge) {
      for (const bq of localBridgeQuotes) {
        if (!bq || !bq.folio || !Array.isArray(bq.items)) continue;
        const folio = cleanStr(bq.folio).toUpperCase();
        appCreatedFolios.add(folio);
        const fechaIso = parseDateToIso(bq.fecha || '');
        const sucKey = mapTabToBranchKey(bq.erpStore || bq.sheetTab || folio);
        const correoAsesor = normalizeEmail(bq.advisorEmail);
        const nombreAsesor = cleanStr(bq.advisorName);
        const cliente = cleanStr(bq.clientName) || 'Prospecto CREATA';
        const telCliente = phoneByFolio[folio] || cleanPhone(bq.clientPhone);

        for (const it of bq.items) {
          const sku = cleanStr(it.sku).toUpperCase();
          if (!sku) continue;
          const qty = Math.max(1, parseInt(it.qty || '1', 10) || 1);
          const idP = `${folio}_${sku}`;
          const prev = byPartida.get(idP);
          const prod = APP_STATE.inventoryBySku[sku];
          const liveSt = calculateStockForBranch(sku, sucKey);
          const stActual = liveSt ? liveSt.total_disponible : (prev ? parseInt(prev.Stock_Actual_Total || '0', 10) : 0);
          const stIni = prev && parseInt(prev.Stock_Inicial_Total || '0', 10) > 0
            ? parseInt(prev.Stock_Inicial_Total, 10)
            : Math.max(stActual, qty);
          const itemPhoto = resolveProductPhoto(it.photoUrl || it.fotoUrl || it.fotoRaw || (prod && prod.fotoRaw) || (prev && prev.Foto_Url) || '');

          const itemObj = {
            ID_Partida: idP,
            Folio_ERP: folio,
            Fecha_Cotizacion: fechaIso,
            Sucursal: sucKey,
            Asesor: nombreAsesor,
            Correo_Asesor: correoAsesor,
            Tel_Asesor: (prev && prev.Tel_Asesor) || '',
            Cliente: cliente,
            WhatsApp_Cliente: telCliente || (prev && prev.WhatsApp_Cliente) || '',
            Clave_Producto: sku,
            Nombre_Producto: cleanStr(it.name) || (prod && prod.nombre) || (prev && prev.Nombre_Producto) || sku,
            Modelo: cleanStr(it.model) || (prod && prod.modelo) || (prev && prev.Modelo) || '',
            Precio_Unitario: it.price ? Number(it.price).toFixed(2) : ((prod && prod.precio ? prod.precio.toFixed(2) : '0.00')),
            Cantidad_Cotizada: String(qty),
            Stock_Inicial_Total: String(stIni),
            Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : '0',
            Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : '0',
            Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : '0',
            Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : '0',
            Stock_Actual_Total: String(stActual),
            Estatus_ERP: 'Cotizado',
            Fecha_Ultimo_Aviso: contactedByFolio[folio] || (prev && prev.Fecha_Ultimo_Aviso) || '',
            Foto_Url: itemPhoto.fullUrl || (prod && prod.fotoUrl) || '',
            Foto_Thumb: itemPhoto.thumbUrl || (prod && prod.fotoThumb) || '',
            Foto_Drive_Id: itemPhoto.driveId || (prod && prod.fotoId) || '',
            Creada_En_App: true
          };
          evaluateItemUrgency(itemObj);
          byPartida.set(idP, itemObj);
        }
      }
    }

    APP_STATE.closures = closuresMap;
    APP_STATE.appCreatedFolios = Array.from(appCreatedFolios);
    APP_STATE.rawPartidas = Array.from(byPartida.values());
    const allGrouped = groupQuotesByFolio(APP_STATE.rawPartidas, closuresMap, appCreatedFolios);
    APP_STATE.quotes = filterGroupedQuotesForUser(allGrouped, APP_STATE.user);
    return true;
  }

  function rebindActiveModalQuote() {
    if (!ACTIVE_MODAL_QUOTE || !ACTIVE_MODAL_QUOTE.Folio_ERP) return;
    const openFolio = cleanStr(ACTIVE_MODAL_QUOTE.Folio_ERP).toUpperCase();
    const fresh = (APP_STATE.quotes || []).find(q => cleanStr(q && q.Folio_ERP).toUpperCase() === openFolio);
    if (fresh) {
      ACTIVE_MODAL_QUOTE = fresh;
    }
  }

  function ingestStockDeltaMap(stockMap) {
    if (!stockMap || typeof stockMap !== 'object') return 0;
    let count = 0;
    for (const rawSku of Object.keys(stockMap)) {
      const sku = cleanStr(rawSku).toUpperCase();
      if (!sku) continue;
      const entry = stockMap[rawSku];
      if (!entry || typeof entry !== 'object') continue;
      const rawPhotoVal = cleanStr(entry.foto || entry.fotoRaw || entry.fotoUrl || '');
      const explicitId = cleanStr(entry.driveId || '');
      const resolved = rawPhotoVal
        ? resolveProductPhoto(rawPhotoVal)
        : (explicitId ? {
            driveId: explicitId,
            thumbUrl: `https://lh3.googleusercontent.com/d/${explicitId}=w400`,
            fullUrl: `https://lh3.googleusercontent.com/d/${explicitId}=w1000`
          } : { driveId: '', thumbUrl: '', fullUrl: '' });
      const prev = APP_STATE.inventoryBySku[sku] || {};
      const nextProd = {
        sku,
        tipo: cleanStr(entry.tipo) || prev.tipo || '',
        modelo: cleanStr(entry.modelo) || prev.modelo || '',
        nombre: cleanStr(entry.nombre) || prev.nombre || '',
        fotoRaw: rawPhotoVal || prev.fotoRaw || '',
        fotoId: resolved.driveId || explicitId || prev.fotoId || '',
        fotoThumb: resolved.thumbUrl || prev.fotoThumb || '',
        fotoUrl: resolved.fullUrl || prev.fotoUrl || '',
        cedis_bod: entry.cedis_bod !== undefined ? (Number(entry.cedis_bod) || 0) : (prev.cedis_bod || 0),
        cedis_pis: entry.cedis_pis !== undefined ? (Number(entry.cedis_pis) || 0) : (prev.cedis_pis || 0),
        casa_bod: entry.casa_bod !== undefined ? (Number(entry.casa_bod) || 0) : (prev.casa_bod || 0),
        casa_pis: entry.casa_pis !== undefined ? (Number(entry.casa_pis) || 0) : (prev.casa_pis || 0),
        ptc_bod: entry.ptc_bod !== undefined ? (Number(entry.ptc_bod) || 0) : (prev.ptc_bod || 0),
        ptc_pis: entry.ptc_pis !== undefined ? (Number(entry.ptc_pis) || 0) : (prev.ptc_pis || 0),
        col_bod: entry.col_bod !== undefined ? (Number(entry.col_bod) || 0) : (prev.col_bod || 0),
        col_pis: entry.col_pis !== undefined ? (Number(entry.col_pis) || 0) : (prev.col_pis || 0),
        pla_bod: entry.pla_bod !== undefined ? (Number(entry.pla_bod) || 0) : (prev.pla_bod || 0),
        pla_pis: entry.pla_pis !== undefined ? (Number(entry.pla_pis) || 0) : (prev.pla_pis || 0),
        out_bod: entry.out_bod !== undefined ? (Number(entry.out_bod) || 0) : (prev.out_bod || 0),
        out_pis: entry.out_pis !== undefined ? (Number(entry.out_pis) || 0) : (prev.out_pis || 0),
        precio: entry.precio !== undefined ? (Number(entry.precio) || 0) : (prev.precio || 0)
      };
      APP_STATE.inventoryBySku[sku] = nextProd;
      const nNorm = normalizeText(nextProd.nombre);
      if (nNorm) APP_STATE.inventoryByName[nNorm] = nextProd;
      count++;
    }
    return count;
  }

  function saveCompactSegSnapshot() {
    if (!APP_STATE.user || !Array.isArray(APP_STATE.rawPartidas) || !APP_STATE.rawPartidas.length) return;
    // Guardar solo los SKUs realmente presentes en cotizaciones visibles (evita QuotaExceededError de 5 MB)
    const scopedInv = {};
    for (let i = 0; i < APP_STATE.rawPartidas.length; i++) {
      const sk = cleanStr(APP_STATE.rawPartidas[i] && APP_STATE.rawPartidas[i].Clave_Producto).toUpperCase();
      if (sk && APP_STATE.inventoryBySku[sk]) scopedInv[sk] = APP_STATE.inventoryBySku[sk];
    }
    writeJsonStorage(SEG_LIVE_SNAPSHOT_KEY, {
      savedAt: Date.now(),
      userEmail: normalizeEmail(APP_STATE.user.correo),
      rawPartidas: APP_STATE.rawPartidas,
      closures: APP_STATE.closures,
      auditLogs: (APP_STATE.auditLogs || []).slice(-200),
      config: APP_STATE.config,
      inventoryBySku: scopedInv,
      appCreatedFolios: APP_STATE.appCreatedFolios,
      deltaMeta: {
        version: _segDeltaVersion,
        invVersion: _segDeltaInvVersion,
        rowWatermarks: _segRowWatermarks
      }
    });
  }

  function collectActiveQuotedSkus() {
    const set = new Set();
    const list = APP_STATE.rawPartidas || [];
    for (let i = 0; i < list.length; i++) {
      const sk = cleanStr(list[i] && list[i].Clave_Producto).toUpperCase();
      if (sk) set.add(sk);
    }
    return Array.from(set).slice(0, 600);
  }

  async function fetchDeltaState(opts) {
    const o = opts || {};
    const isManual = Boolean(o.manual);
    const isBackground = !isManual && Boolean(o.background);
    if (!mounted || !APP_STATE.user) return { ok: false, skipped: true };

    const token = cleanStr(APP_STATE.user && APP_STATE.user.authToken);
    if (!token || _segDeltaUnsupported) {
      await fetchLiveState(isBackground);
      return { ok: true, mode: 'fallback' };
    }

    const seq = ++_segFetchSeq;
    try {
      const hasLocalData = Array.isArray(APP_STATE.rawPartidas) && APP_STATE.rawPartidas.length > 0;
      const reqPayload = {
        action: 'seg_get_delta',
        sinceVersion: hasLocalData ? _segDeltaVersion : 0,
        sinceInvVersion: hasLocalData ? _segDeltaInvVersion : '',
        rowWatermarks: hasLocalData ? _segRowWatermarks : { cotCreata: 0, cotArchivadas: 0, cotVivo: 0, cierres: 0, histMov: 0, histSeg: 0 },
        activeSkus: collectActiveQuotedSkus(),
        forceFull: Boolean(o.forceFull) || !hasLocalData
      };

      const res = await callWebAppPost(reqPayload, 14000);
      if (!mounted || seq !== _segFetchSeq) return { ok: false, stale: true };

      // Respaldo transparente si el Apps Script desplegado aún no incluye seg_get_delta
      if (!res || !res.ok) {
        const errStr = cleanStr(res && res.error);
        if (/no reconocida|unknown/i.test(errStr)) {
          _segDeltaUnsupported = true;
        }
        await fetchLiveState(isBackground);
        return { ok: true, mode: 'fallback' };
      }

      if (res.version) _segDeltaVersion = Number(res.version) || _segDeltaVersion;
      if (res.invVersion) {
        _segDeltaInvVersion = cleanStr(res.invVersion);
        APP_STATE.last_erp_sync = _segDeltaInvVersion.replace(/^EN VIVO\s*\|\s*/i, '').trim() || _segDeltaInvVersion;
      }
      if (res.rowWatermarks && typeof res.rowWatermarks === 'object') {
        _segRowWatermarks = Object.assign({}, _segRowWatermarks, res.rowWatermarks);
      }

      const sl = $('seg_lastSyncLabel');

      // 1) FAST PATH: Cero cambios nuevos -> 0 reconstrucción, 0 escrituras en localStorage, 0 re-render DOM
      if (res.mode === 'noop' || res.unchanged === true) {
        if (sl) {
          sl.textContent = APP_STATE.last_erp_sync || 'Al día';
        }
        flushSegOfflineOutbox();
        return { ok: true, mode: 'noop', totalChanges: 0 };
      }

      // 2) BOOTSTRAP COMPLETO (1a carga o tras limpieza de filas): usar datos ya filtrados por rol sin 19 CSVs
      if (res.mode === 'full' && res.sheets) {
        await hydrateDirectoryAndApplyFullApiState(res, isBackground);
        return { ok: true, mode: 'full', totalChanges: (APP_STATE.quotes || []).length };
      }

      // 3) DELTA INCREMENTAL: Mezclar ÚNICAMENTE las modificaciones nuevas sobre el estado existente
      let touchedCount = 0;
      const stockMap = (res.stockDeltaBySku && typeof res.stockDeltaBySku === 'object') ? res.stockDeltaBySku : {};
      const updatedStockCount = ingestStockDeltaMap(stockMap);

      const closuresMap = Object.assign({}, APP_STATE.closures || {}, readJsonStorage(SEG_CLOSURES_CACHE_KEY, {}));
      const localPhoneByFolio = Object.assign({}, readJsonStorage(SEG_PHONES_CACHE_KEY, {}));
      const localContactedByFolio = Object.assign({}, readJsonStorage(SEG_CONTACTED_CACHE_KEY, {}));
      const pendingOutboxPhoneFolios = getPendingOutboxPhoneFolios();
      let phoneCacheDirty = false;
      let contactedCacheDirty = false;
      const appCreatedFolios = new Set(APP_STATE.appCreatedFolios || []);
      const byPartida = new Map();
      for (const existing of (APP_STATE.rawPartidas || [])) {
        if (existing && existing.ID_Partida) byPartida.set(existing.ID_Partida, existing);
      }

      const appRows = (res.appendedRows && typeof res.appendedRows === 'object') ? res.appendedRows : {};

      // 3a) Nuevos cierres agregados
      for (const r of (appRows.CIERRES_COTIZACIONES || [])) {
        if (!r || !r[1]) continue;
        const fol = cleanStr(r[1]).toUpperCase();
        closuresMap[fol] = {
          Fecha_Hora: cleanStr(r[0]),
          Folio_ERP: fol,
          Sucursal: cleanStr(r[2]),
          Asesor: cleanStr(r[3]),
          Correo_Asesor: normalizeEmail(r[4]),
          Cliente: cleanStr(r[5]),
          WhatsApp_Cliente: cleanPhone(r[6]),
          Estatus_Cierre: cleanStr(r[7]) || 'CERRADA',
          Motivo_Cierre: cleanStr(r[8]),
          Comentarios: cleanStr(r[9]),
          Piezas_Cotizadas: cleanStr(r[11])
        };
        touchedCount++;
      }

      // 3b) Nuevas filas agregadas en COTIZACIONES_CREATA
      for (const r of (appRows.COTIZACIONES_CREATA || [])) {
        if (!r || !r[0] || !r[1]) continue;
        const idP = cleanStr(r[0]);
        const folio = cleanStr(r[1]).toUpperCase();
        const sucKey = mapTabToBranchKey(r[3] || folio);
        const sku = cleanStr(r[9]).toUpperCase();
        const advMatch = matchAdvisorInfo(r[4], r[5], sucKey);
        const liveSt = calculateStockForBranch(sku, sucKey);
        const prod = APP_STATE.inventoryBySku[sku];
        if (cleanStr(r[26]).toUpperCase() === 'APP_COTIZACION' || cleanStr(r[25]).toLowerCase() === 'true') {
          appCreatedFolios.add(folio);
        }
        const resolvedPhone = resolveFreshFolioPhone(folio, '', r[8], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resolvedAviso = pickNewerAvisoDate(r[25], localContactedByFolio[folio]);
        const itemObj = {
          ID_Partida: idP,
          Folio_ERP: folio,
          Fecha_Cotizacion: parseDateToIso(r[2]),
          Sucursal: sucKey,
          Asesor: (advMatch && advMatch.nombre) || cleanStr(r[4]),
          Correo_Asesor: normalizeEmail(r[5]) || (advMatch && advMatch.correo) || '',
          Tel_Asesor: cleanPhone(r[6]) || (advMatch && advMatch.telefono) || '',
          Cliente: cleanStr(r[7]),
          WhatsApp_Cliente: resolvedPhone,
          Clave_Producto: sku,
          Nombre_Producto: cleanStr(r[10]) || (prod && prod.nombre) || sku,
          Modelo: cleanStr(r[11]) || (prod && prod.modelo) || '',
          Precio_Unitario: cleanStr(r[12]) || (prod && prod.precio ? prod.precio.toFixed(2) : '0.00'),
          Cantidad_Cotizada: cleanStr(r[13]) || '1',
          Stock_Inicial_Total: cleanStr(r[14]) || (liveSt ? String(liveSt.total_disponible) : '0'),
          Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : (cleanStr(r[15]) || '0'),
          Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : (cleanStr(r[16]) || '0'),
          Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : (cleanStr(r[17]) || '0'),
          Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : (cleanStr(r[18]) || '0'),
          Stock_Actual_Total: liveSt ? String(liveSt.total_disponible) : (cleanStr(r[19]) || '0'),
          Estatus_ERP: cleanStr(r[24]) || 'Cotizado',
          Fecha_Ultimo_Aviso: resolvedAviso,
          Foto_Url: (prod && prod.fotoUrl) || '',
          Foto_Thumb: (prod && prod.fotoThumb) || '',
          Foto_Drive_Id: (prod && prod.fotoId) || '',
          Creada_En_App: appCreatedFolios.has(folio)
        };
        evaluateItemUrgency(itemObj);
        byPartida.set(idP, itemObj);
        touchedCount++;
      }

      // 3b-bis) Nuevas filas agregadas en COTIZACIONES_ARCHIVADAS
      for (const r of (appRows.COTIZACIONES_ARCHIVADAS || [])) {
        if (!r || !r[0] || !r[1]) continue;
        const idP = cleanStr(r[0]);
        const folio = cleanStr(r[1]).toUpperCase();
        const sucKey = mapTabToBranchKey(r[3] || folio);
        const sku = cleanStr(r[9]).toUpperCase();
        const advMatch = matchAdvisorInfo(r[4], r[5], sucKey);
        const liveSt = calculateStockForBranch(sku, sucKey);
        const prod = APP_STATE.inventoryBySku[sku];
        if (cleanStr(r[26]).toUpperCase() === 'APP_COTIZACION' || cleanStr(r[25]).toLowerCase() === 'true') {
          appCreatedFolios.add(folio);
        }
        const resolvedPhone = resolveFreshFolioPhone(folio, '', r[8], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resolvedAviso = pickNewerAvisoDate(r[25], localContactedByFolio[folio]);
        const itemObj = {
          ID_Partida: idP,
          Folio_ERP: folio,
          Fecha_Cotizacion: parseDateToIso(r[2]),
          Sucursal: sucKey,
          Asesor: (advMatch && advMatch.nombre) || cleanStr(r[4]),
          Correo_Asesor: normalizeEmail(r[5]) || (advMatch && advMatch.correo) || '',
          Tel_Asesor: cleanPhone(r[6]) || (advMatch && advMatch.telefono) || '',
          Cliente: cleanStr(r[7]),
          WhatsApp_Cliente: resolvedPhone,
          Clave_Producto: sku,
          Nombre_Producto: cleanStr(r[10]) || (prod && prod.nombre) || sku,
          Modelo: cleanStr(r[11]) || (prod && prod.modelo) || '',
          Precio_Unitario: cleanStr(r[12]) || (prod && prod.precio ? prod.precio.toFixed(2) : '0.00'),
          Cantidad_Cotizada: cleanStr(r[13]) || '1',
          Stock_Inicial_Total: cleanStr(r[14]) || (liveSt ? String(liveSt.total_disponible) : '0'),
          Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : (cleanStr(r[15]) || '0'),
          Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : (cleanStr(r[16]) || '0'),
          Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : (cleanStr(r[17]) || '0'),
          Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : (cleanStr(r[18]) || '0'),
          Stock_Actual_Total: liveSt ? String(liveSt.total_disponible) : (cleanStr(r[19]) || '0'),
          Estatus_ERP: cleanStr(r[24]) || 'Cerrada',
          Fecha_Ultimo_Aviso: resolvedAviso,
          Foto_Url: (prod && prod.fotoUrl) || '',
          Foto_Thumb: (prod && prod.fotoThumb) || '',
          Foto_Drive_Id: (prod && prod.fotoId) || '',
          Creada_En_App: appCreatedFolios.has(folio),
          Archivada: true,
          Motivo_Archivo: cleanStr(r[27]),
          Fecha_Archivo: cleanStr(r[28])
        };
        evaluateItemUrgency(itemObj);
        byPartida.set(idP, itemObj);
        touchedCount++;
      }

      // 3c) Nuevas filas agregadas en COTIZACIONES_EN_VIVO
      for (const r of (appRows.COTIZACIONES_EN_VIVO || [])) {
        if (!r || (!r[1] && !r[0])) continue;
        const folio = cleanStr(r[1] || r[0]).toUpperCase();
        if (!folio) continue;
        const fechaIso = parseDateToIso(r[3]);
        const sucKey = mapTabToBranchKey(r[6] || r[5] || folio);
        const correoAsesor = normalizeEmail(r[7]);
        const nombreAsesorRaw = cleanStr(r[8]);
        const advMatch = matchAdvisorInfo(nombreAsesorRaw, correoAsesor, sucKey);
        const nombreAsesor = (advMatch && advMatch.nombre) || nombreAsesorRaw;
        const telAsesor = (advMatch && advMatch.telefono) || '';
        const cliente = cleanStr(r[11]) || 'Prospecto CREATA';
        const telCliente = resolveFreshFolioPhone(folio, '', r[12], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resumenSkus = cleanStr(r[17]);
        const origenColY = cleanStr(r[24]).toUpperCase();
        if (origenColY === 'APP_COTIZACION') appCreatedFolios.add(folio);
        const parts = resumenSkus.split(',').map(s => s.trim()).filter(Boolean);
        for (const p of parts) {
          const m = p.match(/^([A-Z0-9\-_./]+)\s*x\s*(\d+)/i);
          const sku = cleanStr(m ? m[1] : p).toUpperCase();
          const qty = m ? (parseInt(m[2], 10) || 1) : 1;
          if (!sku) continue;
          const idP = `${folio}_${sku}`;
          if (byPartida.has(idP)) continue; // No sobrescribir datos más ricos de COTIZACIONES_CREATA
          const prod = APP_STATE.inventoryBySku[sku];
          const liveSt = calculateStockForBranch(sku, sucKey);
          const stActual = liveSt ? liveSt.total_disponible : 0;
          const itemObj = {
            ID_Partida: idP,
            Folio_ERP: folio,
            Fecha_Cotizacion: fechaIso,
            Sucursal: sucKey,
            Asesor: nombreAsesor,
            Correo_Asesor: correoAsesor,
            Tel_Asesor: telAsesor,
            Cliente: cliente,
            WhatsApp_Cliente: telCliente,
            Clave_Producto: sku,
            Nombre_Producto: (prod && prod.nombre) || sku,
            Modelo: (prod && prod.modelo) || '',
            Precio_Unitario: prod && prod.precio ? prod.precio.toFixed(2) : '0.00',
            Cantidad_Cotizada: String(qty),
            Stock_Inicial_Total: String(Math.max(stActual, qty)),
            Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : '0',
            Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : '0',
            Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : '0',
            Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : '0',
            Stock_Actual_Total: String(stActual),
            Estatus_ERP: 'Cotizado',
            Fecha_Ultimo_Aviso: cleanAvisoDate(localContactedByFolio[folio] || ''),
            Foto_Url: (prod && prod.fotoUrl) || '',
            Foto_Thumb: (prod && prod.fotoThumb) || '',
            Foto_Drive_Id: (prod && prod.fotoId) || '',
            Creada_En_App: appCreatedFolios.has(folio)
          };
          evaluateItemUrgency(itemObj);
          byPartida.set(idP, itemObj);
          touchedCount++;
        }
      }

      // 3d) Cambios incrementales del ring-buffer (PHONE, WHATSAPP, EMAIL, CIERRE)
      for (const ch of (res.changes || [])) {
        if (!ch || !ch.folio) continue;
        const fol = cleanStr(ch.folio).toUpperCase();
        const kind = cleanStr(ch.kind).toUpperCase();
        const d = (ch.data && typeof ch.data === 'object') ? ch.data : {};
        if (kind === 'CIERRE') {
          closuresMap[fol] = Object.assign({ Folio_ERP: fol, Estatus_Cierre: 'CERRADA' }, d);
          touchedCount++;
        } else if (kind === 'PHONE' && d.whatsapp_cliente) {
          const tel = cleanPhone(d.whatsapp_cliente);
          if (tel) {
            localPhoneByFolio[fol] = tel;
            phoneCacheDirty = true;
            for (const item of byPartida.values()) {
              if (item.Folio_ERP === fol) item.WhatsApp_Cliente = tel;
            }
            touchedCount++;
          }
        } else if ((kind === 'WHATSAPP' || kind === 'EMAIL') && (d.fecha_aviso || d.fecha_hora || ch.ts)) {
          const av = pickNewerAvisoDate(d.fecha_aviso || d.fecha_hora || '', localContactedByFolio[fol]);
          if (av) {
            localContactedByFolio[fol] = av;
            contactedCacheDirty = true;
            for (const item of byPartida.values()) {
              if (item.Folio_ERP === fol) {
                item.Fecha_Ultimo_Aviso = pickNewerAvisoDate(av, item.Fecha_Ultimo_Aviso);
                evaluateItemUrgency(item);
              }
            }
            touchedCount++;
          }
        }
      }
      if (phoneCacheDirty) writeJsonStorage(SEG_PHONES_CACHE_KEY, localPhoneByFolio);
      if (contactedCacheDirty) writeJsonStorage(SEG_CONTACTED_CACHE_KEY, localContactedByFolio);

      // 3e) Re-evaluar stock únicamente en partidas cuyo SKU recibió actualización de inventario
      if (updatedStockCount > 0) {
        for (const item of byPartida.values()) {
          const sku = cleanStr(item.Clave_Producto).toUpperCase();
          if (!sku || !stockMap[sku]) continue;
          const liveSt = calculateStockForBranch(sku, item.Sucursal);
          const prod = APP_STATE.inventoryBySku[sku];
          if (liveSt) {
            item.Stock_Actual_CEDIS_Bodega = String(liveSt.cedis_bodega);
            item.Stock_Actual_CEDIS_Piso = String(liveSt.cedis_piso);
            item.Stock_Actual_Tienda_Bodega = String(liveSt.tienda_bodega);
            item.Stock_Actual_Tienda_Piso = String(liveSt.tienda_piso);
            item.Stock_Actual_Total = String(liveSt.total_disponible);
          }
          if (prod && prod.fotoUrl && !item.Foto_Url) {
            item.Foto_Url = prod.fotoUrl;
            item.Foto_Thumb = prod.fotoThumb;
            item.Foto_Drive_Id = prod.fotoId;
          }
          evaluateItemUrgency(item);
        }
      }

      APP_STATE.closures = closuresMap;
      APP_STATE.appCreatedFolios = Array.from(appCreatedFolios);
      APP_STATE.rawPartidas = Array.from(byPartida.values());
      const allGrouped = groupQuotesByFolio(APP_STATE.rawPartidas, closuresMap, appCreatedFolios);
      APP_STATE.quotes = filterGroupedQuotesForUser(allGrouped, APP_STATE.user);
      rebindActiveModalQuote();
      saveCompactSegSnapshot();
      flushSegOfflineOutbox();

      if (sl) {
        sl.textContent = APP_STATE.last_erp_sync || 'En vivo';
      }
      populateAdvisorFilter();
      renderQuotes();

      const sumTotal = Number((res.summary && res.summary.totalChanges) || touchedCount || (updatedStockCount > 0 ? 1 : 0));
      return { ok: true, mode: 'delta', totalChanges: sumTotal, updatedStockCount };
    } catch (eDelta) {
      if (mounted && seq === _segFetchSeq) {
        await fetchLiveState(isBackground);
      }
      return { ok: true, mode: 'fallback' };
    }
  }

  async function hydrateDirectoryAndApplyFullApiState(apiRes, isBackground) {
    hydrateLiveInventoryFromHost();
    if (apiRes.stockDeltaBySku) {
      ingestStockDeltaMap(apiRes.stockDeltaBySku);
    }
    const dirData = await fetchUnifiedAdvisorsDirectory(false, apiRes.advisorsDirectory || null);
    if (!mounted) return;
    const sh = apiRes.sheets || {};
    await applyFullSheetsPayload({
      dirData,
      invRows: Array.isArray(sh.INVENTARIO_EN_VIVO) ? sh.INVENTARIO_EN_VIVO : null,
      cotCreataRows: Array.isArray(sh.COTIZACIONES_CREATA) ? sh.COTIZACIONES_CREATA : [],
      cotArchivadasRows: Array.isArray(sh.COTIZACIONES_ARCHIVADAS) ? sh.COTIZACIONES_ARCHIVADAS : [],
      cotVivoRows: Array.isArray(sh.COTIZACIONES_EN_VIVO) ? sh.COTIZACIONES_EN_VIVO : [],
      cierresRows: Array.isArray(sh.CIERRES_COTIZACIONES) ? sh.CIERRES_COTIZACIONES : [],
      cfgRows: Array.isArray(sh.CONFIG_CREATA) ? sh.CONFIG_CREATA : [],
      histMovRows: Array.isArray(sh.HISTORIAL_MOVIMIENTOS) ? sh.HISTORIAL_MOVIMIENTOS : [],
      histInvRows: Array.isArray(sh.HISTORIAL_SEG) ? sh.HISTORIAL_SEG : [],
      apiState: {
        inventoryPhotosBySku: apiRes.stockDeltaBySku || {},
        followupsByFolio: (apiRes.followupsByFolio && typeof apiRes.followupsByFolio === 'object') ? apiRes.followupsByFolio : null
      },
      isBackground
    });
  }

  async function fetchLiveState(isBackground) {
    if (!mounted || !APP_STATE.user) return;
    const seq = ++_segFetchSeq;
    try {
      const hasHostInv = hydrateLiveInventoryFromHost() || Object.keys(APP_STATE.inventoryBySku || {}).length > 0;
      const apiState = await tryFetchAuthenticatedSegState();
      if (!mounted || seq !== _segFetchSeq) return;

      const [
        dirData,
        invRows,
        cotCreataRows,
        cotArchivadasRows,
        cotVivoRows,
        cierresRows,
        cfgRows,
        histMovRows,
        histInvRows
      ] = await Promise.all([
        fetchUnifiedAdvisorsDirectory(false, apiState && apiState.advisorsDirectory ? apiState.advisorsDirectory : null),
        (apiState && Array.isArray(apiState.invRows)) ? Promise.resolve(apiState.invRows) : (hasHostInv ? Promise.resolve(null) : fetchSheetCsv(SHEET_INV_ID, 'INVENTARIO_EN_VIVO')),
        Promise.resolve((apiState && Array.isArray(apiState.cotCreataRows)) ? apiState.cotCreataRows : []),
        Promise.resolve((apiState && Array.isArray(apiState.cotArchivadasRows)) ? apiState.cotArchivadasRows : []),
        (apiState && Array.isArray(apiState.cotVivoRows)) ? Promise.resolve(apiState.cotVivoRows) : fetchSheetCsv(SHEET_INV_ID, 'COTIZACIONES_EN_VIVO'),
        Promise.resolve((apiState && Array.isArray(apiState.cierresRows)) ? apiState.cierresRows : []),
        Promise.resolve((apiState && Array.isArray(apiState.cfgRows)) ? apiState.cfgRows : []),
        Promise.resolve((apiState && Array.isArray(apiState.histMovRows)) ? apiState.histMovRows : []),
        (apiState && Array.isArray(apiState.histInvRows)) ? Promise.resolve(apiState.histInvRows) : fetchSheetCsv(SHEET_INV_ID, 'HISTORIAL')
      ]);

      if (!mounted || seq !== _segFetchSeq) return;
      await applyFullSheetsPayload({
        dirData, invRows, cotCreataRows, cotArchivadasRows, cotVivoRows, cierresRows, cfgRows, histMovRows, histInvRows, apiState, isBackground
      });
    } catch (err) {
      if (mounted) {
        if (!_segUiCheckpointRestoredOnce) {
          restoreSegUiCheckpointOnce(false);
        } else if (!isBackground) {
          _pendingSegCheckpointRestore = null;
          renderQuotes();
        }
      }
    }
  }

  async function applyFullSheetsPayload(ctx) {
    const { dirData, invRows, cotCreataRows, cotArchivadasRows, cotVivoRows, cierresRows, cfgRows, histMovRows, histInvRows, apiState, isBackground } = ctx;
    try {

      // Enrich user phone/branches from live directory WITHOUT clobbering authToken / roles from opts.session
      const curEmail = normalizeEmail(APP_STATE.user.correo);
      if (dirData && dirData.byEmail && dirData.byEmail[curEmail]) {
        const grp = dirData.byEmail[curEmail];
        if (!APP_STATE.user.telefono && grp.phones && grp.phones.size > 0) {
          APP_STATE.user.telefono = Array.from(grp.phones)[0];
        }
        if (!APP_STATE.user.is_master && grp.branches && grp.branches.size > 0) {
          const mergedBranches = Array.from(new Set([...(APP_STATE.user.all_branches || []), ...Array.from(grp.branches)]));
          APP_STATE.user.all_branches = mergedBranches;
          if (mergedBranches.length > 1) {
            APP_STATE.user.sucursal_label = mergedBranches.map(getBranchLabel).join(' / ');
          }
        }
      }

      renderUserHeaderAndRoleControls();

      const hasLiveQuoteSheets = Boolean(
        (cotCreataRows && cotCreataRows.length > 1) ||
        (cotArchivadasRows && cotArchivadasRows.length > 1) ||
        (cotVivoRows && cotVivoRows.length > 1)
      );
      const rawSnapFallback = !hasLiveQuoteSheets ? readJsonStorage(SEG_LIVE_SNAPSHOT_KEY, null) : null;
      const snapFallbackOwner = rawSnapFallback && rawSnapFallback.userEmail ? normalizeEmail(rawSnapFallback.userEmail) : '';
      const cachedSnapshot = (!snapFallbackOwner || !curEmail || snapFallbackOwner === curEmail) ? rawSnapFallback : null;

      if (cfgRows && cfgRows.length > 1) {
        for (let i = 1; i < cfgRows.length; i++) {
          const r = cfgRows[i];
          if (r && r[0] && r[1] !== undefined) {
            APP_STATE.config[cleanStr(r[0])] = cleanStr(r[1]);
          }
        }
      } else if (cachedSnapshot && cachedSnapshot.config) {
        Object.assign(APP_STATE.config, cachedSnapshot.config);
      }

      if (invRows && invRows.length > 2) {
        parseInventoryRows(invRows);
      } else if (cachedSnapshot && cachedSnapshot.inventoryBySku && Object.keys(APP_STATE.inventoryBySku).length === 0) {
        APP_STATE.inventoryBySku = cachedSnapshot.inventoryBySku;
        const byName = {};
        for (const skuKey of Object.keys(APP_STATE.inventoryBySku)) {
          const p = APP_STATE.inventoryBySku[skuKey];
          if (p && p.nombre) byName[normalizeText(p.nombre)] = p;
        }
        APP_STATE.inventoryByName = byName;
      }

      if (apiState && apiState.inventoryPhotosBySku && typeof apiState.inventoryPhotosBySku === 'object') {
        for (const rawSku of Object.keys(apiState.inventoryPhotosBySku)) {
          const sku = cleanStr(rawSku).toUpperCase();
          if (!sku) continue;
          const entry = apiState.inventoryPhotosBySku[rawSku];
          if (!entry) continue;
          const rawPhotoVal = typeof entry === 'string'
            ? entry
            : cleanStr(entry.foto || entry.fotoRaw || entry.fotoUrl || entry.fullUrl || entry.photoUrl || entry.url || '');
          const explicitId = (typeof entry === 'object' && entry.driveId) ? cleanStr(entry.driveId) : '';
          const resolved = rawPhotoVal
            ? resolveProductPhoto(rawPhotoVal)
            : (explicitId ? {
                driveId: explicitId,
                thumbUrl: `https://lh3.googleusercontent.com/d/${explicitId}=w400`,
                fullUrl: `https://lh3.googleusercontent.com/d/${explicitId}=w1000`
              } : { driveId: '', thumbUrl: '', fullUrl: '' });
          const existing = APP_STATE.inventoryBySku[sku];
          if (existing) {
            if (!existing.fotoUrl && resolved.fullUrl) {
              existing.fotoRaw = existing.fotoRaw || rawPhotoVal;
              existing.fotoId = existing.fotoId || resolved.driveId || explicitId;
              existing.fotoThumb = existing.fotoThumb || resolved.thumbUrl;
              existing.fotoUrl = resolved.fullUrl;
            }
          } else if (resolved.fullUrl || (typeof entry === 'object' && entry.nombre)) {
            const newProd = {
              sku,
              tipo: '',
              modelo: (typeof entry === 'object' ? cleanStr(entry.modelo) : ''),
              nombre: (typeof entry === 'object' ? cleanStr(entry.nombre) : ''),
              fotoRaw: rawPhotoVal,
              fotoId: resolved.driveId || explicitId,
              fotoThumb: resolved.thumbUrl,
              fotoUrl: resolved.fullUrl,
              cedis_bod: 0, cedis_pis: 0, casa_bod: 0, casa_pis: 0,
              ptc_bod: 0, ptc_pis: 0, col_bod: 0, col_pis: 0,
              pla_bod: 0, pla_pis: 0, out_bod: 0, out_pis: 0,
              precio: (typeof entry === 'object' && entry.precio) ? Number(entry.precio) || 0 : 0
            };
            APP_STATE.inventoryBySku[sku] = newProd;
            const nNorm = normalizeText(newProd.nombre);
            if (nNorm && !APP_STATE.inventoryByName[nNorm]) {
              APP_STATE.inventoryByName[nNorm] = newProd;
            }
          }
        }
      }

      const closuresMap = Object.assign(
        {},
        (cachedSnapshot && cachedSnapshot.closures) || {},
        readJsonStorage(SEG_CLOSURES_CACHE_KEY, {})
      );
      for (let i = 1; i < (cierresRows || []).length; i++) {
        const r = cierresRows[i];
        if (!r || !r[1]) continue;
        const fol = cleanStr(r[1]).toUpperCase();
        closuresMap[fol] = {
          Fecha_Hora: cleanStr(r[0]),
          Folio_ERP: fol,
          Sucursal: cleanStr(r[2]),
          Asesor: cleanStr(r[3]),
          Correo_Asesor: normalizeEmail(r[4]),
          Cliente: cleanStr(r[5]),
          WhatsApp_Cliente: cleanPhone(r[6]),
          Estatus_Cierre: cleanStr(r[7]) || 'CERRADA',
          Motivo_Cierre: cleanStr(r[8]),
          Comentarios: cleanStr(r[9]),
          Piezas_Cotizadas: cleanStr(r[11])
        };
      }

      const localPhoneByFolio = Object.assign({}, readJsonStorage(SEG_PHONES_CACHE_KEY, {}));
      const localContactedByFolio = Object.assign({}, readJsonStorage(SEG_CONTACTED_CACHE_KEY, {}));
      const pendingOutboxPhoneFolios = getPendingOutboxPhoneFolios();
      const serverPhoneByFolio = {};
      const serverContactedByFolio = {};
      const auditLogs = [];

      for (let i = 1; i < (histMovRows || []).length; i++) {
        const r = histMovRows[i];
        if (!r || !r[0]) continue;
        const fh = cleanStr(r[0]);
        const tipo = cleanStr(r[1]).toUpperCase();
        const usuario = cleanStr(r[2]);
        const email = normalizeEmail(r[3]);
        const sucursal = cleanStr(r[4]);
        const accion = cleanStr(r[5]);
        const detalle = cleanStr(r[6]);
        const ip = cleanStr(r[7]) || 'Web';
        const status = cleanStr(r[8]) || 'EXITOSO';

        auditLogs.push({ id: `seg_mov_${i}`, fecha_hora: fh, tipo, usuario, email, sucursal, accion, detalle, ip, status });

        if (tipo === 'WHATSAPP' || tipo === 'EMAIL') {
          const mFol = accion.match(/Folio\s+([A-Z0-9\-]+)/i) || accion.match(/\(([A-Z0-9\-]+)\)/i);
          if (mFol) {
            const fol = mFol[1].toUpperCase();
            serverContactedByFolio[fol] = pickNewerAvisoDate(serverContactedByFolio[fol], fh.slice(0, 16));
            const extractedPhone = extractPhoneFromDetail(detalle);
            if (extractedPhone) serverPhoneByFolio[fol] = extractedPhone;
          }
        } else if (tipo === 'TELEFONO') {
          const mFol = accion.match(/Folio\s+([A-Z0-9\-]+)/i) || accion.match(/\(([A-Z0-9\-]+)\)/i);
          const extractedPhone = extractPhoneFromDetail(detalle);
          if (mFol && extractedPhone) {
            serverPhoneByFolio[mFol[1].toUpperCase()] = extractedPhone;
          }
        }
      }

      // Strictly verified Set of app-created folios (#6)
      const appCreatedFolios = new Set();
      if (!hasLiveQuoteSheets && cachedSnapshot && Array.isArray(cachedSnapshot.appCreatedFolios)) {
        for (const f of cachedSnapshot.appCreatedFolios) {
          const fol = cleanStr(f).toUpperCase();
          if (fol) appCreatedFolios.add(fol);
        }
      }

      const extraBridgeQuotes = [];
      for (let i = 1; i < (histInvRows || []).length; i++) {
        const r = histInvRows[i];
        if (!r || r.length < 8) continue;
        const fh = cleanStr(r[0]);
        const mod = cleanStr(r[2]);
        if (mod !== 'SEGUIMIENTO_COTIZACIONES') continue;
        const ev = cleanStr(r[3]).toUpperCase();
        const usuarioRaw = cleanStr(r[5]);
        const sucRaw = cleanStr(r[6]);
        const refFol = cleanStr(r[7]).toUpperCase();
        const detRaw = cleanStr(r[8]);

        let payload = null;
        try {
          if (detRaw.startsWith('{')) payload = JSON.parse(detRaw);
        } catch (e) {}

        if (ev === 'SEG_CIERRE' && refFol && payload) {
          closuresMap[refFol] = {
            Fecha_Hora: payload.fecha_hora || fh.slice(0, 16),
            Folio_ERP: refFol,
            Sucursal: payload.sucursal || sucRaw,
            Asesor: payload.asesor || usuarioRaw,
            Correo_Asesor: normalizeEmail(payload.correo_asesor || ''),
            Cliente: payload.cliente || '',
            WhatsApp_Cliente: cleanPhone(payload.whatsapp_cliente || ''),
            Estatus_Cierre: payload.estatus || 'CERRADA',
            Motivo_Cierre: payload.motivo || '',
            Comentarios: payload.comentarios || ''
          };
          auditLogs.push({
            id: `inv_hist_${i}`,
            fecha_hora: fh,
            tipo: 'CIERRE',
            usuario: payload.usuario || usuarioRaw,
            email: payload.email || '',
            sucursal: payload.sucursal || sucRaw,
            accion: `Cotización ${refFol} marcada como ${payload.estatus}`,
            detalle: `Cliente: ${payload.cliente || ''} • Motivo: ${payload.motivo || ''} • Comentarios: ${payload.comentarios || ''}`,
            ip: 'Web-App',
            status: 'EXITOSO'
          });
        } else if (ev === 'SEG_TELEFONO' && refFol) {
          const extractedTel = cleanPhone(payload && payload.whatsapp_cliente) || extractPhoneFromDetail(detRaw);
          if (extractedTel) {
            serverPhoneByFolio[refFol] = extractedTel;
          }
          auditLogs.push({
            id: `inv_hist_${i}`,
            fecha_hora: fh,
            tipo: 'TELEFONO',
            usuario: (payload && payload.usuario) || usuarioRaw,
            email: (payload && payload.email) || '',
            sucursal: (payload && payload.sucursal) || sucRaw,
            accion: `Celular del cliente actualizado para Folio ${refFol}`,
            detalle: `Cliente: ${(payload && payload.cliente) || ''} • Nuevo Celular: ${extractedTel || ''}`,
            ip: 'Web-App',
            status: 'EXITOSO'
          });
        } else if ((ev === 'SEG_WHATSAPP' || ev === 'SEG_EMAIL') && refFol && payload) {
          serverContactedByFolio[refFol] = pickNewerAvisoDate(serverContactedByFolio[refFol], payload.fecha_aviso || fh.slice(0, 16));
          if (ev === 'SEG_WHATSAPP' && cleanPhone(payload.phone)) {
            serverPhoneByFolio[refFol] = cleanPhone(payload.phone);
          }
          auditLogs.push({
            id: `inv_hist_${i}`,
            fecha_hora: fh,
            tipo: ev === 'SEG_WHATSAPP' ? 'WHATSAPP' : 'EMAIL',
            usuario: payload.usuario || usuarioRaw,
            email: payload.email || '',
            sucursal: payload.sucursal || sucRaw,
            accion: `${ev === 'SEG_WHATSAPP' ? 'Seguimiento WhatsApp' : 'Alerta por correo'} (${refFol})`,
            detalle: `Cliente: ${payload.cliente || ''} • Destino: ${payload.phone || payload.destinatario || ''}`,
            ip: 'Web-App',
            status: 'EXITOSO'
          });
        } else if (ev === 'SEG_NUEVA_COTIZACION_APP') {
          if (refFol) appCreatedFolios.add(refFol);
          if (payload && payload.folio) {
            appCreatedFolios.add(cleanStr(payload.folio).toUpperCase());
            extraBridgeQuotes.push(payload);
          }
        } else if ((ev === 'SEG_LOGIN' || ev === 'SEG_LOGOUT') && payload) {
          auditLogs.push({
            id: `inv_hist_${i}`,
            fecha_hora: fh,
            tipo: ev === 'SEG_LOGIN' ? 'LOGIN' : 'LOGOUT',
            usuario: payload.usuario || usuarioRaw,
            email: payload.email || '',
            sucursal: payload.sucursal || sucRaw,
            accion: payload.accion || (ev === 'SEG_LOGIN' ? 'Inicio de sesión' : 'Salida'),
            detalle: payload.detalle || '',
            ip: 'Web-App',
            status: payload.status || 'EXITOSO'
          });
        }
      }

      // Hidratar seguimientos autorizados por folio (funciona incluso cuando VER_HISTORIAL=NO)
      if (apiState && apiState.followupsByFolio && typeof apiState.followupsByFolio === 'object') {
        const existingHistSig = new Set(auditLogs.map(a => `${cleanStr(a.fecha_hora)}|${cleanStr(a.tipo)}|${cleanStr(a.accion)}`));
        for (const [folKey, fb] of Object.entries(apiState.followupsByFolio)) {
          const fol = cleanStr(folKey).toUpperCase();
          if (!fol || !fb || typeof fb !== 'object') continue;
          if (fb.fechaAviso) {
            serverContactedByFolio[fol] = pickNewerAvisoDate(serverContactedByFolio[fol], cleanAvisoDate(fb.fechaAviso));
          }
          if (cleanPhone(fb.phone) && !serverPhoneByFolio[fol]) {
            serverPhoneByFolio[fol] = cleanPhone(fb.phone);
          }
          if (Array.isArray(fb.events)) {
            for (let ei = 0; ei < fb.events.length; ei++) {
              const ev = fb.events[ei];
              if (!ev) continue;
              const acc = ev.tipo === 'WHATSAPP'
                ? `Seguimiento WhatsApp (${fol})`
                : (ev.tipo === 'EMAIL' ? `Alerta por correo (${fol})` : `${ev.tipo || 'SEGUIMIENTO'} (${fol})`);
              const sig = `${cleanStr(ev.fecha_hora)}|${cleanStr(ev.tipo)}|${acc}`;
              if (existingHistSig.has(sig)) continue;
              existingHistSig.add(sig);
              auditLogs.push({
                id: `seg_fb_${fol}_${ei}`,
                fecha_hora: cleanStr(ev.fecha_hora),
                tipo: cleanStr(ev.tipo || 'WHATSAPP'),
                usuario: cleanStr(ev.usuario),
                email: '',
                sucursal: cleanStr(ev.sucursal),
                accion: acc,
                detalle: cleanStr(ev.detalle),
                ip: 'Web-App',
                status: 'EXITOSO'
              });
            }
          }
        }
      }

      if (!hasLiveQuoteSheets && cachedSnapshot && Array.isArray(cachedSnapshot.auditLogs)) {
        for (const ca of cachedSnapshot.auditLogs) {
          if (ca && !String(ca.id || '').startsWith('local_')) {
            auditLogs.push(ca);
          }
        }
      }

      const localAudits = readJsonStorage(SEG_AUDIT_CACHE_KEY, []);
      for (const la of localAudits) {
        if (la) auditLogs.push(la);
      }

      APP_STATE.closures = closuresMap;
      const byPartida = new Map();

      // 0. Offline fallback from cached snapshot
      if (!hasLiveQuoteSheets && cachedSnapshot && Array.isArray(cachedSnapshot.rawPartidas)) {
        for (const cp of cachedSnapshot.rawPartidas) {
          if (!cp || !cp.ID_Partida || !cp.Folio_ERP) continue;
          const fol = cleanStr(cp.Folio_ERP).toUpperCase();
          const photo = getItemPhotoMeta(cp);
          const itemObj = {
            ...cp,
            Folio_ERP: fol,
            WhatsApp_Cliente: phoneByFolio[fol] || cleanPhone(cp.WhatsApp_Cliente),
            Fecha_Ultimo_Aviso: contactedByFolio[fol] || cleanStr(cp.Fecha_Ultimo_Aviso),
            Foto_Url: photo.fullUrl,
            Foto_Thumb: photo.thumbUrl,
            Foto_Drive_Id: photo.driveId,
            Creada_En_App: appCreatedFolios.has(fol)
          };
          evaluateItemUrgency(itemObj);
          byPartida.set(cp.ID_Partida, itemObj);
        }
      }

      // 1. Source 1: COTIZACIONES_CREATA (Col AA = r[26] ORIGEN_CREACION)
      for (let i = 1; i < (cotCreataRows || []).length; i++) {
        const r = cotCreataRows[i];
        if (!r || !r[0] || !r[1]) continue;
        const idP = cleanStr(r[0]);
        const folio = cleanStr(r[1]).toUpperCase();
        const sucKey = mapTabToBranchKey(r[3] || folio);
        const sku = cleanStr(r[9]).toUpperCase();
        const advMatch = matchAdvisorInfo(r[4], r[5], sucKey);
        const liveSt = calculateStockForBranch(sku, sucKey);
        const prod = APP_STATE.inventoryBySku[sku];

        if (cleanStr(r[26]).toUpperCase() === 'APP_COTIZACION' || cleanStr(r[25]).toLowerCase() === 'true') {
          appCreatedFolios.add(folio);
        }

        const resolvedPhone = resolveFreshFolioPhone(folio, serverPhoneByFolio[folio], r[8], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resolvedAviso = pickNewerAvisoDate(serverContactedByFolio[folio], r[25], localContactedByFolio[folio]);

        const itemObj = {
          ID_Partida: idP,
          Folio_ERP: folio,
          Fecha_Cotizacion: parseDateToIso(r[2]),
          Sucursal: sucKey,
          Asesor: (advMatch && advMatch.nombre) || cleanStr(r[4]),
          Correo_Asesor: normalizeEmail(r[5]) || (advMatch && advMatch.correo) || '',
          Tel_Asesor: cleanPhone(r[6]) || (advMatch && advMatch.telefono) || '',
          Cliente: cleanStr(r[7]),
          WhatsApp_Cliente: resolvedPhone,
          Clave_Producto: sku,
          Nombre_Producto: cleanStr(r[10]) || (prod && prod.nombre) || sku,
          Modelo: cleanStr(r[11]) || (prod && prod.modelo) || '',
          Precio_Unitario: cleanStr(r[12]) || (prod && prod.precio ? prod.precio.toFixed(2) : '0.00'),
          Cantidad_Cotizada: cleanStr(r[13]) || '1',
          Stock_Inicial_Total: cleanStr(r[14]) || (liveSt ? String(liveSt.total_disponible) : '0'),
          Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : (cleanStr(r[15]) || '0'),
          Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : (cleanStr(r[16]) || '0'),
          Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : (cleanStr(r[17]) || '0'),
          Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : (cleanStr(r[18]) || '0'),
          Stock_Actual_Total: liveSt ? String(liveSt.total_disponible) : (cleanStr(r[19]) || '0'),
          Estatus_ERP: cleanStr(r[24]) || 'Cotizado',
          Fecha_Ultimo_Aviso: resolvedAviso,
          Foto_Url: (prod && prod.fotoUrl) || '',
          Foto_Thumb: (prod && prod.fotoThumb) || '',
          Foto_Drive_Id: (prod && prod.fotoId) || '',
          Creada_En_App: false
        };
        evaluateItemUrgency(itemObj);
        byPartida.set(idP, itemObj);
      }

      // 1b. Source 1b: COTIZACIONES_ARCHIVADAS (cerradas / vendidas / canceladas auto-archivadas)
      for (let i = 1; i < (cotArchivadasRows || []).length; i++) {
        const r = cotArchivadasRows[i];
        if (!r || !r[0] || !r[1]) continue;
        const idP = cleanStr(r[0]);
        const folio = cleanStr(r[1]).toUpperCase();
        const sucKey = mapTabToBranchKey(r[3] || folio);
        const sku = cleanStr(r[9]).toUpperCase();
        const advMatch = matchAdvisorInfo(r[4], r[5], sucKey);
        const liveSt = calculateStockForBranch(sku, sucKey);
        const prod = APP_STATE.inventoryBySku[sku];

        if (cleanStr(r[26]).toUpperCase() === 'APP_COTIZACION' || cleanStr(r[25]).toLowerCase() === 'true') {
          appCreatedFolios.add(folio);
        }

        const resolvedPhone = resolveFreshFolioPhone(folio, serverPhoneByFolio[folio], r[8], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resolvedAviso = pickNewerAvisoDate(serverContactedByFolio[folio], r[25], localContactedByFolio[folio]);

        const itemObj = {
          ID_Partida: idP,
          Folio_ERP: folio,
          Fecha_Cotizacion: parseDateToIso(r[2]),
          Sucursal: sucKey,
          Asesor: (advMatch && advMatch.nombre) || cleanStr(r[4]),
          Correo_Asesor: normalizeEmail(r[5]) || (advMatch && advMatch.correo) || '',
          Tel_Asesor: cleanPhone(r[6]) || (advMatch && advMatch.telefono) || '',
          Cliente: cleanStr(r[7]),
          WhatsApp_Cliente: resolvedPhone,
          Clave_Producto: sku,
          Nombre_Producto: cleanStr(r[10]) || (prod && prod.nombre) || sku,
          Modelo: cleanStr(r[11]) || (prod && prod.modelo) || '',
          Precio_Unitario: cleanStr(r[12]) || (prod && prod.precio ? prod.precio.toFixed(2) : '0.00'),
          Cantidad_Cotizada: cleanStr(r[13]) || '1',
          Stock_Inicial_Total: cleanStr(r[14]) || (liveSt ? String(liveSt.total_disponible) : '0'),
          Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : (cleanStr(r[15]) || '0'),
          Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : (cleanStr(r[16]) || '0'),
          Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : (cleanStr(r[17]) || '0'),
          Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : (cleanStr(r[18]) || '0'),
          Stock_Actual_Total: liveSt ? String(liveSt.total_disponible) : (cleanStr(r[19]) || '0'),
          Estatus_ERP: cleanStr(r[24]) || 'Cerrada',
          Fecha_Ultimo_Aviso: resolvedAviso,
          Foto_Url: (prod && prod.fotoUrl) || '',
          Foto_Thumb: (prod && prod.fotoThumb) || '',
          Foto_Drive_Id: (prod && prod.fotoId) || '',
          Creada_En_App: false,
          Archivada: true,
          Motivo_Archivo: cleanStr(r[27]),
          Fecha_Archivo: cleanStr(r[28])
        };
        evaluateItemUrgency(itemObj);
        byPartida.set(idP, itemObj);
      }

      // 2. Source 2: COTIZACIONES_EN_VIVO (Col Y = r[24] ORIGEN_CREACION + controlled legacy fallback)
      for (let i = 1; i < (cotVivoRows || []).length; i++) {
        const r = cotVivoRows[i];
        if (!r || (!r[1] && !r[0])) continue;
        const folio = cleanStr(r[1] || r[0]).toUpperCase();
        if (!folio) continue;
        const fechaIso = parseDateToIso(r[3]);
        const sucKey = mapTabToBranchKey(r[6] || r[5] || folio);
        const correoAsesor = normalizeEmail(r[7]);
        const nombreAsesorRaw = cleanStr(r[8]);
        const advMatch = matchAdvisorInfo(nombreAsesorRaw, correoAsesor, sucKey);
        const nombreAsesor = (advMatch && advMatch.nombre) || nombreAsesorRaw;
        const telAsesor = (advMatch && advMatch.telefono) || '';
        const cliente = cleanStr(r[11]) || 'Prospecto CREATA';
        const telCliente = resolveFreshFolioPhone(folio, serverPhoneByFolio[folio], r[12], localPhoneByFolio[folio], pendingOutboxPhoneFolios);
        const resumenSkus = cleanStr(r[17]);

        const origenColY = cleanStr(r[24]).toUpperCase();
        const isAppOriginRow = origenColY === 'APP_COTIZACION' || (
          origenColY === '' &&
          cleanStr(r[2]) !== '' &&
          cleanStr(r[7]) !== '' &&
          /^COTIZACI[ÓO]N REGISTRADA/i.test(cleanStr(r[22]))
        );
        if (isAppOriginRow) {
          appCreatedFolios.add(folio);
        }

        const parts = resumenSkus.split(',').map(s => s.trim()).filter(Boolean);
        for (const p of parts) {
          const m = p.match(/^([A-Z0-9\-_./]+)\s*x\s*(\d+)/i);
          const sku = cleanStr(m ? m[1] : p).toUpperCase();
          const qty = m ? (parseInt(m[2], 10) || 1) : 1;
          if (!sku) continue;
          const idP = `${folio}_${sku}`;
          const prev = byPartida.get(idP);
          const prod = APP_STATE.inventoryBySku[sku];
          const liveSt = calculateStockForBranch(sku, sucKey);
          const stActual = liveSt ? liveSt.total_disponible : (prev ? parseInt(prev.Stock_Actual_Total || '0', 10) : 0);
          const stIni = prev && parseInt(prev.Stock_Inicial_Total || '0', 10) > 0
            ? parseInt(prev.Stock_Inicial_Total, 10)
            : Math.max(stActual, qty);

          const itemObj = {
            ID_Partida: idP,
            Folio_ERP: folio,
            Fecha_Cotizacion: fechaIso || (prev && prev.Fecha_Cotizacion) || '',
            Sucursal: sucKey,
            Asesor: nombreAsesor,
            Correo_Asesor: correoAsesor || (prev && prev.Correo_Asesor) || '',
            Tel_Asesor: telAsesor || (prev && prev.Tel_Asesor) || '',
            Cliente: cliente,
            WhatsApp_Cliente: telCliente || (prev && prev.WhatsApp_Cliente) || '',
            Clave_Producto: sku,
            Nombre_Producto: (prod && prod.nombre) || (prev && prev.Nombre_Producto) || sku,
            Modelo: (prod && prod.modelo) || (prev && prev.Modelo) || '',
            Precio_Unitario: (prod && prod.precio ? prod.precio.toFixed(2) : ((prev && prev.Precio_Unitario) || '0.00')),
            Cantidad_Cotizada: String(qty),
            Stock_Inicial_Total: String(stIni),
            Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : ((prev && prev.Stock_Actual_CEDIS_Bodega) || '0'),
            Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : ((prev && prev.Stock_Actual_CEDIS_Piso) || '0'),
            Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : ((prev && prev.Stock_Actual_Tienda_Bodega) || '0'),
            Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : ((prev && prev.Stock_Actual_Tienda_Piso) || '0'),
            Stock_Actual_Total: String(stActual),
            Estatus_ERP: (prev && prev.Estatus_ERP) || 'Cotizado',
            Fecha_Ultimo_Aviso: pickNewerAvisoDate(serverContactedByFolio[folio], prev && prev.Fecha_Ultimo_Aviso, localContactedByFolio[folio]),
            Foto_Url: (prod && prod.fotoUrl) || (prev && prev.Foto_Url) || '',
            Foto_Thumb: (prod && prod.fotoThumb) || (prev && prev.Foto_Thumb) || '',
            Foto_Drive_Id: (prod && prod.fotoId) || (prev && prev.Foto_Drive_Id) || '',
            Creada_En_App: false,
            Archivada: Boolean(prev && prev.Archivada),
            Motivo_Archivo: (prev && prev.Motivo_Archivo) || '',
            Fecha_Archivo: (prev && prev.Fecha_Archivo) || ''
          };
          evaluateItemUrgency(itemObj);
          byPartida.set(idP, itemObj);
        }
      }

      // 3. Source 3: localStorage bridge + HISTORIAL SEG_NUEVA_COTIZACION_APP
      const localBridgeQuotes = readJsonStorage(APP_QUOTES_BRIDGE_KEY, []);
      const allBridgeQuotes = [...extraBridgeQuotes, ...(Array.isArray(localBridgeQuotes) ? localBridgeQuotes : [])];
      for (const bq of allBridgeQuotes) {
        if (!bq || !bq.folio || !Array.isArray(bq.items)) continue;
        const folio = cleanStr(bq.folio).toUpperCase();
        appCreatedFolios.add(folio);
        const fechaIso = parseDateToIso(bq.fecha || '');
        const sucKey = mapTabToBranchKey(bq.erpStore || bq.sheetTab || folio);
        const correoAsesor = normalizeEmail(bq.advisorEmail);
        const advMatch = matchAdvisorInfo(bq.advisorName, correoAsesor, sucKey);
        const nombreAsesor = (advMatch && advMatch.nombre) || cleanStr(bq.advisorName);
        const telAsesor = (advMatch && advMatch.telefono) || '';
        const cliente = cleanStr(bq.clientName) || 'Prospecto CREATA';
        const telCliente = resolveFreshFolioPhone(folio, serverPhoneByFolio[folio], bq.clientPhone, localPhoneByFolio[folio], pendingOutboxPhoneFolios);

        for (const it of bq.items) {
          const sku = cleanStr(it.sku).toUpperCase();
          if (!sku) continue;
          const qty = Math.max(1, parseInt(it.qty || '1', 10) || 1);
          const idP = `${folio}_${sku}`;
          const prev = byPartida.get(idP);
          const prod = APP_STATE.inventoryBySku[sku];
          const liveSt = calculateStockForBranch(sku, sucKey);
          const stActual = liveSt ? liveSt.total_disponible : (prev ? parseInt(prev.Stock_Actual_Total || '0', 10) : 0);
          const stIni = prev && parseInt(prev.Stock_Inicial_Total || '0', 10) > 0
            ? parseInt(prev.Stock_Inicial_Total, 10)
            : Math.max(stActual, qty);
          const bqPhoto = resolveProductPhoto(it.photoUrl || it.fotoUrl || it.fotoRaw || (prod && prod.fotoRaw) || (prev && prev.Foto_Url) || '');

          const itemObj = {
            ID_Partida: idP,
            Folio_ERP: folio,
            Fecha_Cotizacion: fechaIso || (prev && prev.Fecha_Cotizacion) || '',
            Sucursal: sucKey,
            Asesor: nombreAsesor,
            Correo_Asesor: correoAsesor,
            Tel_Asesor: telAsesor,
            Cliente: cliente,
            WhatsApp_Cliente: telCliente || (prev && prev.WhatsApp_Cliente) || '',
            Clave_Producto: sku,
            Nombre_Producto: cleanStr(it.name) || (prod && prod.nombre) || (prev && prev.Nombre_Producto) || sku,
            Modelo: cleanStr(it.model) || (prod && prod.modelo) || (prev && prev.Modelo) || '',
            Precio_Unitario: it.price ? Number(it.price).toFixed(2) : ((prod && prod.precio ? prod.precio.toFixed(2) : '0.00')),
            Cantidad_Cotizada: String(qty),
            Stock_Inicial_Total: String(stIni),
            Stock_Actual_CEDIS_Bodega: liveSt ? String(liveSt.cedis_bodega) : ((prev && prev.Stock_Actual_CEDIS_Bodega) || '0'),
            Stock_Actual_CEDIS_Piso: liveSt ? String(liveSt.cedis_piso) : ((prev && prev.Stock_Actual_CEDIS_Piso) || '0'),
            Stock_Actual_Tienda_Bodega: liveSt ? String(liveSt.tienda_bodega) : ((prev && prev.Stock_Actual_Tienda_Bodega) || '0'),
            Stock_Actual_Tienda_Piso: liveSt ? String(liveSt.tienda_piso) : ((prev && prev.Stock_Actual_Tienda_Piso) || '0'),
            Stock_Actual_Total: String(stActual),
            Estatus_ERP: (prev && prev.Estatus_ERP) || 'Cotizado',
            Fecha_Ultimo_Aviso: pickNewerAvisoDate(serverContactedByFolio[folio], prev && prev.Fecha_Ultimo_Aviso, localContactedByFolio[folio]),
            Foto_Url: bqPhoto.fullUrl || (prod && prod.fotoUrl) || (prev && prev.Foto_Url) || '',
            Foto_Thumb: bqPhoto.thumbUrl || (prod && prod.fotoThumb) || (prev && prev.Foto_Thumb) || '',
            Foto_Drive_Id: bqPhoto.driveId || (prod && prod.fotoId) || (prev && prev.Foto_Drive_Id) || '',
            Creada_En_App: true,
            Archivada: Boolean(prev && prev.Archivada),
            Motivo_Archivo: (prev && prev.Motivo_Archivo) || '',
            Fecha_Archivo: (prev && prev.Fecha_Archivo) || ''
          };
          evaluateItemUrgency(itemObj);
          byPartida.set(idP, itemObj);
        }
      }

      // Sincronizar teléfonos y fechas de contacto más recientes del servidor hacia localStorage
      let phoneCacheChanged = false;
      for (const folKey of Object.keys(serverPhoneByFolio)) {
        if (!pendingOutboxPhoneFolios.has(folKey) && serverPhoneByFolio[folKey] && localPhoneByFolio[folKey] !== serverPhoneByFolio[folKey]) {
          localPhoneByFolio[folKey] = serverPhoneByFolio[folKey];
          phoneCacheChanged = true;
        }
      }
      if (phoneCacheChanged) writeJsonStorage(SEG_PHONES_CACHE_KEY, localPhoneByFolio);

      let contactedCacheChanged = false;
      for (const folKey of Object.keys(serverContactedByFolio)) {
        const bestAv = pickNewerAvisoDate(serverContactedByFolio[folKey], localContactedByFolio[folKey]);
        if (bestAv && localContactedByFolio[folKey] !== bestAv) {
          localContactedByFolio[folKey] = bestAv;
          contactedCacheChanged = true;
        }
      }
      if (contactedCacheChanged) writeJsonStorage(SEG_CONTACTED_CACHE_KEY, localContactedByFolio);

      const allPartidas = Array.from(byPartida.values());
      const allGrouped = groupQuotesByFolio(allPartidas, closuresMap, appCreatedFolios);
      const filteredForUser = filterGroupedQuotesForUser(allGrouped, APP_STATE.user);

      APP_STATE.rawPartidas = allPartidas;
      APP_STATE.quotes = filteredForUser;
      APP_STATE.auditLogs = auditLogs;
      APP_STATE.appCreatedFolios = Array.from(appCreatedFolios);
      rebindActiveModalQuote();

      if (hasLiveQuoteSheets && allPartidas.length > 0) {
        saveCompactSegSnapshot();
        flushSegOfflineOutbox();
      }

      const sl = $('seg_lastSyncLabel');
      if (sl) {
        sl.textContent = (!hasLiveQuoteSheets && cachedSnapshot)
          ? 'Respaldo local'
          : (APP_STATE.last_erp_sync || 'En vivo');
      }

      populateAdvisorFilter();
      if (!_segUiCheckpointRestoredOnce) {
        restoreSegUiCheckpointOnce(false);
      } else if (!isBackground && _pendingSegCheckpointRestore) {
        applyPendingSegCheckpointRestore();
      } else {
        renderQuotes();
      }
    } catch (err) {
      if (mounted) {
        if (!_segUiCheckpointRestoredOnce) {
          restoreSegUiCheckpointOnce(false);
        } else if (!isBackground) {
          _pendingSegCheckpointRestore = null;
          renderQuotes();
        }
      }
    }
  }
