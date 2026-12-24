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
