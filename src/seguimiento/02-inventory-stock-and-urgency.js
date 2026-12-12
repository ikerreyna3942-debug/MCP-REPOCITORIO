  // ============================================================================
  // INVENTARIO (INCLUYE COLUMNA F FOTO #14), STOCK Y URGENCIA
  // ============================================================================
  function parseInventoryRows(invRows) {
    const bySku = {};
    const byName = {};
    let syncBanner = '';

    if (invRows && invRows.length >= 2) {
      syncBanner = cleanStr((invRows[1] && invRows[1][48]) || '');
    }

    for (let i = 2; i < (invRows || []).length; i++) {
      const r = invRows[i];
      if (!r || !r[0]) continue;
      const sku = cleanStr(r[0]).toUpperCase();
      if (!sku) continue;
      const fotoRaw = cleanStr(r[5]);
      const photo = resolveProductPhoto(fotoRaw);
      const obj = {
        sku,
        tipo: cleanStr(r[1]),
        modelo: cleanStr(r[2]),
        nombre: cleanStr(r[3]),
        fotoRaw,
        fotoId: photo.driveId,
        fotoThumb: photo.thumbUrl,
        fotoUrl: photo.fullUrl,
        cedis_bod: parseInt(r[20] || '0', 10) || 0,
        cedis_pis: parseInt(r[21] || '0', 10) || 0,
        casa_bod: parseInt(r[22] || '0', 10) || 0,
        casa_pis: parseInt(r[23] || '0', 10) || 0,
        ptc_bod: parseInt(r[24] || '0', 10) || 0,
        ptc_pis: parseInt(r[25] || '0', 10) || 0,
        col_bod: parseInt(r[26] || '0', 10) || 0,
        col_pis: parseInt(r[27] || '0', 10) || 0,
        pla_bod: parseInt(r[28] || '0', 10) || 0,
        pla_pis: parseInt(r[29] || '0', 10) || 0,
        out_bod: parseInt(r[30] || '0', 10) || 0,
        out_pis: parseInt(r[31] || '0', 10) || 0,
        precio: parseFloat(String(r[49] || '0').replace(/[^0-9.]/g, '')) || 0
      };
      bySku[sku] = obj;
      const nNorm = normalizeText(obj.nombre);
      if (nNorm && !byName[nNorm]) byName[nNorm] = obj;
    }

    APP_STATE.inventoryBySku = bySku;
    APP_STATE.inventoryByName = byName;
    if (syncBanner) {
      APP_STATE.last_erp_sync = syncBanner.replace(/^EN VIVO\s*\|\s*/i, '').trim() || syncBanner;
    }
  }

  function calculateStockForBranch(skuRaw, sucursalKey) {
    const sku = cleanStr(skuRaw).toUpperCase();
    const prod = APP_STATE.inventoryBySku[sku];
    const suc = cleanStr(sucursalKey).toUpperCase();
    const rule = SUCURSAL_RULES[suc] || SUCURSAL_RULES['PROYECTOS'];
    if (!prod) return null;

    const cedis_bodega = prod.cedis_bod;
    const cedis_piso = prod.cedis_pis;
    const cedis_total = cedis_bodega + cedis_piso;

    let tienda_bodega = 0;
    let tienda_piso = 0;
    if (suc.includes('PLAYA')) {
      tienda_bodega = prod.pla_bod;
      tienda_piso = prod.pla_pis;
    } else if (suc.includes('COLOSIO') || suc.includes('COLOCIO') || suc.includes('OUTLET')) {
      tienda_bodega = (prod.col_bod || 0) + (prod.out_bod || 0);
      tienda_piso = (prod.col_pis || 0) + (prod.out_pis || 0);
    } else if (suc.includes('PUERTO') || suc.includes('PTC')) {
      tienda_bodega = prod.ptc_bod;
      tienda_piso = prod.ptc_pis;
    } else if (suc.includes('CASA')) {
      tienda_bodega = prod.casa_bod;
      tienda_piso = prod.casa_pis;
    }

    const tienda_total = tienda_bodega + tienda_piso;
    const total_disponible = cedis_total + tienda_total;
    const partes = [`${cedis_total} en CEDIS`];
    if (rule && rule.tienda) {
      partes.push(`${tienda_bodega} en bodega + ${tienda_piso} en piso ${rule.label}`);
    }

    return {
      cedis_bodega,
      cedis_piso,
      cedis_total,
      tienda_bodega,
      tienda_piso,
      tienda_total,
      total_disponible,
      detalle_ubicacion: partes.join(' y ')
    };
  }

  function evaluateItemUrgency(it) {
    const cfg = APP_STATE.config || {};
    const sucursal = cleanStr(it.Sucursal || 'PROYECTOS').toUpperCase();
    const rule = SUCURSAL_RULES[sucursal] || SUCURSAL_RULES['PROYECTOS'];

    const stockIni = parseInt(it.Stock_Inicial_Total || '0', 10) || 0;
    const cedisBod = parseInt(it.Stock_Actual_CEDIS_Bodega || '0', 10) || 0;
    const cedisPis = parseInt(it.Stock_Actual_CEDIS_Piso || '0', 10) || 0;
    const tdaBod = parseInt(it.Stock_Actual_Tienda_Bodega || '0', 10) || 0;
    const tdaPis = parseInt(it.Stock_Actual_Tienda_Piso || '0', 10) || 0;
    const cantPedida = Math.max(1, parseInt(it.Cantidad_Cotizada || '1', 10) || 1);

    const cedisTotal = cedisBod + cedisPis;
    const stockAct = cedisTotal + tdaBod + tdaPis;

    const variacion = stockAct - stockIni;
    const caidaUnidades = Math.max(0, stockIni - stockAct);
    const pctCaida = stockIni > 0 ? Math.round((caidaUnidades / stockIni) * 1000) / 10 : 0.0;

    const umbralPct = parseFloat(cfg.UMBRAL_CAIDA_PORCENTAJE || '30') || 30;
    const umbralPzas = parseInt(cfg.UMBRAL_PIEZAS_CRITICO || '5', 10) || 5;
    const diasSeg = parseInt(cfg.DIAS_SEGUIMIENTO || '3', 10) || 3;
    const alertaSoloPiso = cleanStr(cfg.ALERTA_SOLO_PISO || 'SI').toUpperCase() === 'SI';

    const fechaCotStr = cleanStr(it.Fecha_Cotizacion).slice(0, 10);
    let diasTranscurridos = 0;
    if (fechaCotStr) {
      const dt = new Date(fechaCotStr + 'T00:00:00');
      if (!isNaN(dt.getTime())) {
        diasTranscurridos = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 86400000));
      }
    }

    const soloQuedaPiso = (stockAct > 0 && cedisBod === 0 && tdaBod === 0 && (cedisPis + tdaPis) > 0);

    let nivel = 'ESTABLE';
    let motivo = 'Stock disponible';

    if (stockAct === 0) {
      nivel = 'CRITICO';
      motivo = 'Agotado (0 pzas)';
    } else if (stockAct < cantPedida) {
      nivel = 'CRITICO';
      motivo = `Insuficiente (${stockAct}/${cantPedida})`;
    } else if (alertaSoloPiso && soloQuedaPiso) {
      nivel = 'SOLO_PISO';
      motivo = `Solo piso (${stockAct} pza)`;
    } else if (stockAct <= umbralPzas || pctCaida >= umbralPct) {
      nivel = 'CRITICO';
      motivo = stockAct <= umbralPzas ? `Últimas ${stockAct} pzas` : `Bajó ${pctCaida}%`;
    } else if (caidaUnidades > 0) {
      nivel = 'BAJADA';
      motivo = `De ${stockIni} a ${stockAct} pzas`;
    } else if (diasTranscurridos >= diasSeg) {
      nivel = 'SEGUIMIENTO_DIAS';
      motivo = `${diasTranscurridos} días`;
    }

    const partesLoc = [`${cedisTotal} en CEDIS`];
    if (rule && rule.tienda) {
      partesLoc.push(`${tdaBod} en bodega + ${tdaPis} en piso ${rule.label}`);
    }

    it.Stock_Actual_Total = String(stockAct);
    it.Variacion_Stock = String(variacion);
    it.Porcentaje_Caida = `${pctCaida.toFixed(1)}%`;
    it.Nivel_Urgencia = nivel;
    it.Motivo_Urgencia = motivo;
    it.Detalle_Ubicacion = partesLoc.join(' y ');
    it.Dias_Transcurridos = diasTranscurridos;
    it.Solo_Queda_Piso = soloQuedaPiso;
    return it;
  }

  const SEG_ADVISOR_TOKEN_ALIASES = {
    johana: 'johanna',
    guadalupe: 'lupita',
    mdz: 'mendoza',
    rodrigez: 'rodriguez',
    hdz: 'hernandez',
    rdz: 'rodriguez',
    gzz: 'gonzalez',
    mtz: 'martinez'
  };
  const SEG_ADVISOR_STOP_TOKENS = new Set(['de', 'la', 'del', 'los', 'las', 'y']);

  function extractAdvisorTokens(rawName) {
    const norm = normalizeText(rawName);
    if (!norm) return [];
    const out = [];
    for (const rawTok of norm.split(/[^a-z0-9]+/)) {
      if (!rawTok || rawTok.length < 2 || SEG_ADVISOR_STOP_TOKENS.has(rawTok)) continue;
      const t = SEG_ADVISOR_TOKEN_ALIASES[rawTok] || rawTok;
      if (!out.includes(t)) out.push(t);
    }
    return out;
  }

  function advisorTokensEqual(a, b) {
    if (a === b) return true;
    if (a.length < 5 || b.length < 5) return false;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < a.length && j < b.length) {
      if (a.charCodeAt(i) === b.charCodeAt(j)) {
        i++;
        j++;
      } else {
        edits++;
        if (edits > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else { i++; j++; }
      }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }

  function namesMatchTokenAware(aRaw, bRaw) {
    const a = normalizeText(aRaw);
    const b = normalizeText(bRaw);
    if (!a || !b) return false;
    if (a === b) return true;
    const tokA = extractAdvisorTokens(a);
    const tokB = extractAdvisorTokens(b);
    if (tokA.length < 2 || tokB.length < 2) return false;
    const shorter = tokA.length <= tokB.length ? tokA : tokB;
    const longer = tokA.length <= tokB.length ? tokB : tokA;
    return shorter.every(st => longer.some(lt => advisorTokensEqual(st, lt)));
  }

  function matchAdvisorInfo(vendedorOrName, correoRaw, sucursalKey) {
    const em = normalizeEmail(correoRaw);
    const advisors = APP_STATE.advisors || [];
    if (em) {
      const byEm = advisors.find(a => a.correo === em && a.sucursal === sucursalKey) || advisors.find(a => a.correo === em);
      if (byEm) return byEm;
    }
    const vNorm = normalizeText(vendedorOrName);
    if (!vNorm) return null;
    const exactBranch = advisors.find(a => a.sucursal === sucursalKey && namesMatchTokenAware(a.nombre, vNorm));
    if (exactBranch) return exactBranch;
    const anyBranch = advisors.find(a => namesMatchTokenAware(a.nombre, vNorm));
    return anyBranch || null;
  }

  function getCancunTodayIso() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Cancun',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const y = (parts.find(p => p.type === 'year') || {}).value;
      const m = (parts.find(p => p.type === 'month') || {}).value;
      const d = (parts.find(p => p.type === 'day') || {}).value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch (e) {}
    const d = new Date(Date.now() - 5 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }

  function parseDateToIso(raw) {
    const s = cleanStr(raw);
    if (!s) return '';
    const m1 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m1) return `${m1[3]}-${m1[2].padStart(2, '0')}-${m1[1].padStart(2, '0')}`;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const dt = new Date(s);
    if (!isNaN(dt.getTime())) {
      try {
        const parts = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Cancun',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).formatToParts(dt);
        const y = (parts.find(p => p.type === 'year') || {}).value;
        const m = (parts.find(p => p.type === 'month') || {}).value;
        const d = (parts.find(p => p.type === 'day') || {}).value;
        if (y && m && d) return `${y}-${m}-${d}`;
      } catch (e) {}
      return dt.toISOString().slice(0, 10);
    }
    return '';
  }

  function extractPhoneFromDetail(detalleRaw) {
    const det = cleanStr(detalleRaw);
    if (!det) return '';
    if (det.startsWith('{')) {
      try {
        const obj = JSON.parse(det);
        if (obj && typeof obj === 'object') {
          const fromJson = cleanPhone(obj.whatsapp_cliente || obj.phone || obj.telefono || obj.celular || '');
          if (fromJson) return fromJson;
        }
      } catch (e) {}
    }
    const mNew = det.match(/Nuevo\s+Celular:\s*([0-9+\-\s()]+)/i);
    if (mNew && cleanPhone(mNew[1])) return cleanPhone(mNew[1]);
    const mCel = det.match(/Celular:\s*([0-9+\-\s()]+)/i);
    if (mCel && cleanPhone(mCel[1])) return cleanPhone(mCel[1]);
    return '';
  }

  function parseAvisoTimestampMs(raw) {
    const s = cleanAvisoDate(raw);
    if (!s) return 0;
    const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (mIso) {
      return new Date(
        Number(mIso[1]),
        Number(mIso[2]) - 1,
        Number(mIso[3]),
        Number(mIso[4] || 0),
        Number(mIso[5] || 0),
        Number(mIso[6] || 0)
      ).getTime() || 0;
    }
    const mLat = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (mLat) {
      return new Date(
        Number(mLat[3]),
        Number(mLat[2]) - 1,
        Number(mLat[1]),
        Number(mLat[4] || 0),
        Number(mLat[5] || 0),
        Number(mLat[6] || 0)
      ).getTime() || 0;
    }
    const parsed = Date.parse(s);
    return isNaN(parsed) ? 0 : parsed;
  }

  function pickNewerAvisoDate(...candidates) {
    let bestStr = '';
    let bestMs = -1;
    for (let i = 0; i < candidates.length; i++) {
      const c = cleanAvisoDate(candidates[i]);
      if (!c) continue;
      const ms = parseAvisoTimestampMs(c);
      if (!bestStr || ms > bestMs) {
        bestStr = c;
        bestMs = ms;
      }
    }
    return bestStr;
  }

  function getPendingOutboxPhoneFolios() {
    const set = new Set();
    const q = readJsonStorage(SEG_OFFLINE_OUTBOX_KEY, []);
    if (Array.isArray(q)) {
      for (let i = 0; i < q.length; i++) {
        const entry = q[i];
        if (entry && entry.eventCode === 'SEG_TELEFONO' && entry.refFolio) {
          set.add(cleanStr(entry.refFolio).toUpperCase());
        }
      }
    }
    return set;
  }

  function resolveFreshFolioPhone(folio, serverEventPhone, sheetPhone, localPhone, pendingPhoneFolios) {
    const srvEv = cleanPhone(serverEventPhone);
    const sht = cleanPhone(sheetPhone);
    const loc = cleanPhone(localPhone);
    if (pendingPhoneFolios && pendingPhoneFolios.has(folio) && loc) return loc;
    return srvEv || sht || loc || '';
  }

  function cleanAvisoDate(raw) {
    const s = cleanStr(raw);
    if (!s) return '';
    const low = s.toLowerCase();
    if (low === 'true' || low === 'false' || low === '1' || low === '0' || low === 'null' || low === 'undefined' || low === 'app_cotizacion' || low === 'cotizado' || low === 'erp') {
      return '';
    }
    if (/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{4}/.test(s)) {
      const d = new Date(s.replace(/\s*\([^)]*$/, '').trim());
      if (!isNaN(d.getTime())) {
        const pad2 = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      }
    }
    return s;
  }

  function groupQuotesByFolio(itemsList, closuresMap, appCreatedFoliosSet) {
    const priorityOrder = { 'CRITICO': 5, 'SOLO_PISO': 4, 'BAJADA': 3, 'SEGUIMIENTO_DIAS': 2, 'ESTABLE': 1 };
    const grouped = new Map();
    const verifiedAppSet = appCreatedFoliosSet instanceof Set ? appCreatedFoliosSet : new Set();

    for (const it of itemsList) {
      const folio = cleanStr(it.Folio_ERP).toUpperCase();
      if (!folio) continue;
      if (cleanStr(it.Fecha_Ultimo_Aviso).toLowerCase() === 'true') {
        verifiedAppSet.add(folio);
      }
      it.Fecha_Ultimo_Aviso = cleanAvisoDate(it.Fecha_Ultimo_Aviso);
      const isAppVerified = verifiedAppSet.has(folio);
      it.Creada_En_App = isAppVerified;

      if (!grouped.has(folio)) {
        const sucKey = cleanStr(it.Sucursal || 'PROYECTOS').toUpperCase();
        grouped.set(folio, {
          Folio_ERP: folio,
          Fecha_Cotizacion: it.Fecha_Cotizacion || '',
          Sucursal: sucKey,
          Sucursal_Label: getBranchLabel(sucKey),
          Asesor: it.Asesor || '',
          Correo_Asesor: normalizeEmail(it.Correo_Asesor),
          Tel_Asesor: it.Tel_Asesor || '',
          Cliente: it.Cliente || '',
          WhatsApp_Cliente: cleanPhone(it.WhatsApp_Cliente),
          Estatus_ERP: it.Estatus_ERP || 'Cotizado',
          Fecha_Ultimo_Aviso: it.Fecha_Ultimo_Aviso || '',
          Nivel_Urgencia: it.Nivel_Urgencia || 'ESTABLE',
          Motivo_Urgencia: it.Motivo_Urgencia || 'Stock disponible',
          Dias_Transcurridos: it.Dias_Transcurridos || 0,
          Total_Productos: 0,
          Total_Piezas: 0,
          Creada_En_App: isAppVerified,
          Cerrada: false,
          Archivada: false,
          Archivo_Origen: '',
          Estatus_Cierre: '',
          Motivo_Cierre: '',
          Comentarios_Cierre: '',
          Fecha_Cierre: '',
          items: []
        });
      }
      const g = grouped.get(folio);
      g.items.push(it);
      g.Total_Productos = g.items.length;
      g.Total_Piezas += Math.max(1, parseInt(it.Cantidad_Cotizada || '1', 10) || 1);
      g.Creada_En_App = verifiedAppSet.has(folio);
      if (isErpStatusClosed(it.Estatus_ERP) && !isErpStatusClosed(g.Estatus_ERP)) {
        g.Estatus_ERP = it.Estatus_ERP;
      }
      if (it.Archivada) {
        g.Archivada = true;
        if (it.Motivo_Archivo && !g.Motivo_Cierre) g.Motivo_Cierre = it.Motivo_Archivo;
        if (it.Fecha_Archivo && !g.Fecha_Cierre) g.Fecha_Cierre = it.Fecha_Archivo;
      }
      if (!g.WhatsApp_Cliente && it.WhatsApp_Cliente) g.WhatsApp_Cliente = cleanPhone(it.WhatsApp_Cliente);
      if (!g.Fecha_Ultimo_Aviso && it.Fecha_Ultimo_Aviso) g.Fecha_Ultimo_Aviso = it.Fecha_Ultimo_Aviso;
      if (!g.Correo_Asesor && it.Correo_Asesor) g.Correo_Asesor = normalizeEmail(it.Correo_Asesor);
      if (!g.Tel_Asesor && it.Tel_Asesor) g.Tel_Asesor = it.Tel_Asesor;

      const curP = priorityOrder[g.Nivel_Urgencia] || 1;
      const newP = priorityOrder[it.Nivel_Urgencia] || 1;
      if (newP > curP) {
        g.Nivel_Urgencia = it.Nivel_Urgencia;
        g.Motivo_Urgencia = it.Motivo_Urgencia;
      }
    }

    for (const [folio, g] of grouped.entries()) {
      const cie = closuresMap && closuresMap[folio];
      const erpAuto = resolveAutoClosureFromErpStatus(g.Estatus_ERP);
      if (cie) {
        g.Cerrada = true;
        g.Archivada = true;
        g.Archivo_Origen = /ERP|S MUEBLER/i.test(cleanStr(cie.Motivo_Cierre)) ? 'ERP' : 'MANUAL';
        g.Estatus_Cierre = cie.Estatus_Cierre || 'CERRADA';
        g.Motivo_Cierre = cie.Motivo_Cierre || g.Motivo_Cierre || '';
        g.Comentarios_Cierre = cie.Comentarios || '';
        g.Fecha_Cierre = cie.Fecha_Hora || g.Fecha_Cierre || '';
      } else if (erpAuto) {
        g.Cerrada = true;
        g.Archivada = true;
        g.Archivo_Origen = 'ERP';
        g.Estatus_Cierre = erpAuto.Estatus_Cierre;
        g.Motivo_Cierre = erpAuto.Motivo_Cierre;
        g.Fecha_Cierre = g.Fecha_Cierre || g.Fecha_Cotizacion || '';
      } else if (g.Archivada) {
        g.Cerrada = true;
        g.Archivo_Origen = g.Archivo_Origen || 'ARCHIVO';
        g.Estatus_Cierre = g.Estatus_Cierre || 'CERRADA';
      }
    }

    const list = Array.from(grouped.values());
    list.sort((a, b) => {
      const dCmp = String(b.Fecha_Cotizacion || '').localeCompare(String(a.Fecha_Cotizacion || ''));
      if (dCmp !== 0) return dCmp;
      return String(b.Folio_ERP || '').localeCompare(String(a.Folio_ERP || ''));
    });
    return list;
  }

  function filterGroupedQuotesForUser(allGrouped, user) {
    if (!user) return [];
    if (user.is_master || user.es_admin || isMasterExecutive(user.correo, user.puesto, user.sucursal)) {
      return allGrouped;
    }

    const userEmail = normalizeEmail(user.correo);
    const userNameNorm = normalizeText(user.nombre);
    const allowedBranches = new Set(
      (Array.isArray(user.all_branches) && user.all_branches.length > 0
        ? user.all_branches
        : [user.sucursal]
      ).map(b => mapTabToBranchKey(b)).filter(Boolean)
    );

    return allGrouped.filter(q => {
      const qSucKey = mapTabToBranchKey(q.Sucursal || q.Folio_ERP);
      const qEmail = normalizeEmail(q.Correo_Asesor);
      const qAsesorNorm = normalizeText(q.Asesor);
      const sameUser = (userEmail && qEmail)
        ? (userEmail === qEmail)
        : namesMatchTokenAware(userNameNorm, qAsesorNorm);

      if (user.es_gerente) {
        return sameUser || allowedBranches.has(qSucKey);
      }

      return sameUser;
    });
  }
