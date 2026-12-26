// ============================================================================
// REGISTRO DE DEMANDA / PIEZAS SOLICITADAS SIN STOCK (DEMANDA_SIN_STOCK)
// ============================================================================
const TAB_DEMANDA_SIN_STOCK_ = 'DEMANDA_SIN_STOCK';

function ensureDemandaSinStockSheet_(ss) {
  const book = ss || getSpreadsheet_();
  let sh = book.getSheetByName(TAB_DEMANDA_SIN_STOCK_);
  if (!sh) {
    sh = book.insertSheet(TAB_DEMANDA_SIN_STOCK_);
  }
  const headers = [
    'FECHA_HORA',
    'ID_SOLICITUD',
    'SKU',
    'NOMBRE_MODELO',
    'CATEGORIA',
    'COLOR_TELA_TAMANO',
    'PIEZAS_SOLICITADAS',
    'COMENTARIOS',
    'STOCK_SISTEMA_ACTUAL',
    'TIENDA_SUCURSAL',
    'ASESOR',
    'CORREO_ASESOR',
    'ESTATUS'
  ];
  if (sh.getLastRow() < 2) {
    sh.getRange(1, 1, 1, headers.length).setValues([[
      'CREATA · REGISTRO DE DEMANDA Y PIEZAS SOLICITADAS SIN STOCK (DONDE ATACAR)',
      '', '', '', '', '', '', '', '', '', '', '', ''
    ]]);
    sh.getRange(2, 1, 1, headers.length).setValues([headers]);
    try {
      sh.getRange(1, 1, 1, headers.length).merge().setFontWeight('bold').setBackground('#252C32').setFontColor('#FFFFFF');
      sh.getRange(2, 1, 1, headers.length).setFontWeight('bold').setBackground('#A38251').setFontColor('#FFFFFF').setHorizontalAlignment('center');
      sh.setFrozenRows(2);
    } catch (eFmt) {}
  }
  return sh;
}

function handleInvRegisterDemandRequest_(body) {
  const b = body || {};
  const ss = getSpreadsheet_();
  const erpMeta = readErpAdvisorsFromPlantilla_(ss);
  const auth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
  if (!auth || !auth.ok || !auth.advisor) {
    return {
      ok: false,
      authRequired: true,
      error: (auth && auth.error) || 'Sesión no válida. Inicia sesión para registrar solicitudes.'
    };
  }
  const advisor = auth.advisor;
  if (advisor.isGuest || String(advisor.sheetTab || '').trim().toUpperCase() === 'INVITADOS') {
    return {
      ok: false,
      forbidden: true,
      error: 'Las cuentas de Invitado (Solo ver) no pueden registrar solicitudes internas.'
    };
  }

  const sku = sanitizeOverrideTextCell_(String(b.sku || '').trim().toUpperCase(), 64);
  const modelName = sanitizeOverrideTextCell_(String(b.modelName || b.nombreModelo || '').trim(), 160);
  const category = sanitizeOverrideTextCell_(String(b.category || b.categoria || '').trim(), 80);
  const variantInfo = sanitizeOverrideTextCell_(String(b.variantInfo || b.colorTela || '').trim(), 140);
  const comments = sanitizeOverrideTextCell_(String(b.comments || b.comentarios || '').trim(), 600);
  const stockSummary = sanitizeOverrideTextCell_(String(b.stockSummary || b.stockActual || '').trim(), 160);
  const qtyRaw = Number(b.qty || b.piezas || 1);
  const qty = (isFinite(qtyRaw) && qtyRaw >= 1) ? Math.min(999, Math.round(qtyRaw)) : 1;

  if (!sku && !modelName) {
    return { ok: false, error: 'Ingresa al menos el SKU o nombre del modelo.' };
  }
  if (!comments) {
    return { ok: false, error: 'Escribe un comentario con lo que solicita el cliente.' };
  }

  const storeRaw = resolveAuthorizedUserStoreForLog_(advisor, auth.userMatches, b.erpStore || b.sucursal);
  const storeSafe = sanitizeOverrideTextCell_(storeRaw || 'SIN ASIGNAR', 80);
  const advisorNameSafe = sanitizeOverrideTextCell_(String(advisor.nombre || advisor.correo || 'Asesor').trim(), 100);
  const advisorEmailSafe = sanitizeOverrideTextCell_(String(advisor.correo || '').trim().toLowerCase(), 120);
  const nowStr = formatCancunNow_();
  const nowDt = new Date();
  const stamp = Utilities.formatDate(nowDt, 'America/Cancun', 'yyyyMMdd');
  const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
  const requestId = 'DEM-' + stamp + '-' + randSuffix;

  const lockState = acquireScriptLockSafe_(15000);
  if (!lockState.ok) {
    return {
      ok: false,
      retryable: true,
      error: 'El servidor está ocupado con otro proceso. Intenta registrar la solicitud de nuevo en unos segundos.'
    };
  }
  const lock = lockState.lock;
  try {
    const sh = ensureDemandaSinStockSheet_(ss);
    const nextRow = Math.max(3, sh.getLastRow() + 1);
    const rowValues = [[
      nowStr,
      requestId,
      escapeSheetPlainText_(sku),
      escapeSheetPlainText_(modelName),
      escapeSheetPlainText_(category),
      escapeSheetPlainText_(variantInfo),
      qty,
      escapeSheetPlainText_(comments),
      escapeSheetPlainText_(stockSummary),
      escapeSheetPlainText_(storeSafe),
      escapeSheetPlainText_(advisorNameSafe),
      escapeSheetPlainText_(advisorEmailSafe),
      'PENDIENTE'
    ]];
    sh.getRange(nextRow, 1, 1, 13).setValues(rowValues);
    SpreadsheetApp.flush();

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'Demanda sin stock',
        evento: 'SOLICITUD SIN STOCK',
        estado: '📋 PENDIENTE',
        usuario: advisorNameSafe + ' (' + advisorEmailSafe + ')',
        sucursal: storeSafe,
        referencia: sku.replace(/^'/, '') || requestId,
        detalle: qty + ' pz · ' + modelName.replace(/^'/, '') + (variantInfo ? (' · ' + variantInfo.replace(/^'/, '')) : '') + ' · ' + comments.replace(/^'/, '').slice(0, 140),
        analisis: 'Registrado en ' + TAB_DEMANDA_SIN_STOCK_ + ' (' + requestId + ') para análisis de reposición.'
      });
    } catch (eHist) {}

    return {
      ok: true,
      requestId: requestId,
      tabName: TAB_DEMANDA_SIN_STOCK_,
      rowNum: nextRow,
      record: {
        fechaHora: nowStr,
        requestId: requestId,
        sku: sku.replace(/^'/, ''),
        modelName: modelName.replace(/^'/, ''),
        category: category.replace(/^'/, ''),
        variantInfo: variantInfo.replace(/^'/, ''),
        qty: qty,
        comments: comments.replace(/^'/, ''),
        stockSummary: stockSummary.replace(/^'/, ''),
        store: storeSafe.replace(/^'/, ''),
        advisorName: advisorNameSafe.replace(/^'/, ''),
        advisorEmail: advisorEmailSafe.replace(/^'/, ''),
        status: 'PENDIENTE'
      }
    };
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}

function resolveAuthorizedUserStoreForLog_(advisor, userMatches, requestedStoreRaw) {
  const verifiedDefault = String(
    (advisor && (advisor.erpStore || advisor.branchLabel || advisor.sheetTab)) || ''
  ).trim();
  const reqStr = String(requestedStoreRaw || '').trim();
  if (!advisor || isGuestReadOnlyUser_(advisor)) {
    return verifiedDefault || 'SOLO LECTURA';
  }
  if (advisor.isAdmin) {
    if (userHasAdminPerm_(advisor, 'cambiarTienda')) {
      return reqStr || verifiedDefault || 'CEDIS';
    }
    return verifiedDefault || 'CEDIS';
  }
  if (reqStr && Array.isArray(userMatches) && userMatches.length > 0) {
    const reqNorm = normPlainUpper_(reqStr).replace(/COLOSIO/g, 'COLOCIO');
    const reqQuoteStore = typeof normalizeQuoteErpStore_ === 'function'
      ? normPlainUpper_(normalizeQuoteErpStore_(reqStr, reqStr)).replace(/COLOSIO/g, 'COLOCIO')
      : reqNorm;
    for (let i = 0; i < userMatches.length; i++) {
      const m = userMatches[i];
      if (!m || isGuestReadOnlyUser_(m)) continue;
      const candidates = [m.erpStore, m.sheetTab, m.branchKey, m.branchLabel];
      if (typeof normalizeQuoteErpStore_ === 'function') {
        candidates.push(normalizeQuoteErpStore_(m.erpStore, m.sheetTab));
      }
      for (let j = 0; j < candidates.length; j++) {
        const cNorm = normPlainUpper_(candidates[j] || '').replace(/COLOSIO/g, 'COLOCIO');
        if (cNorm && (cNorm === reqNorm || (reqQuoteStore && cNorm === reqQuoteStore))) {
          return String(m.erpStore || m.branchLabel || m.sheetTab || reqStr).trim();
        }
      }
    }
  }
  return verifiedDefault || 'SIN ASIGNAR';
}

// ============================================================================
// REGISTRO DE SUGERENCIAS DE COMPRA DE PRODUCTOS (SUGERENCIAS_DE_COMPRA)
// ============================================================================
const TAB_SUGERENCIAS_COMPRA_ = 'SUGERENCIAS_DE_COMPRA';

function ensureSugerenciasCompraSheet_(ss) {
  const book = ss || getSpreadsheet_();
  let sh = book.getSheetByName(TAB_SUGERENCIAS_COMPRA_);
  if (!sh) {
    sh = book.insertSheet(TAB_SUGERENCIAS_COMPRA_);
  }
  const headers = [
    'FECHA_HORA',
    'ID_SUGERENCIA',
    'INTERIOR_EXTERIOR',
    'TIPO_DE_PRODUCTO',
    'COMENTARIOS',
    'ASESOR_USUARIO',
    'PUESTO_ROL',
    'TIENDA_SUCURSAL',
    'ESTATUS'
  ];
  if (sh.getMaxColumns && sh.getMaxColumns() < headers.length && typeof sh.insertColumnsAfter === 'function') {
    sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
  }
  if (sh.getLastRow() < 2) {
    sh.getRange(1, 1, 1, headers.length).setValues([[
      'CREATA · SUGERENCIAS DE COMPRA DE PRODUCTOS (ASESORES Y GERENTES)',
      '', '', '', '', '', '', '', ''
    ]]);
    sh.getRange(2, 1, 1, headers.length).setValues([headers]);
    try {
      sh.getRange(1, 1, 1, headers.length).merge().setFontWeight('bold').setBackground('#252C32').setFontColor('#FFFFFF');
      sh.getRange(2, 1, 1, headers.length).setFontWeight('bold').setBackground('#A38251').setFontColor('#FFFFFF').setHorizontalAlignment('center');
      sh.setFrozenRows(2);
    } catch (eFmt) {}
  }
  return sh;
}

function handleInvRegisterPurchaseSuggestion_(body) {
  const b = body || {};
  const ss = getSpreadsheet_();
  const erpMeta = readErpAdvisorsFromPlantilla_(ss);
  const auth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
  if (!auth || !auth.ok || !auth.advisor) {
    return {
      ok: false,
      authRequired: true,
      error: (auth && auth.error) || 'Sesión no válida. Inicia sesión para registrar sugerencias de compra.'
    };
  }
  const advisor = auth.advisor;

  const ambRaw = String(b.ambiente || b.interiorExterior || b.area || '').trim().toUpperCase();
  let ambienteNorm = '';
  if (ambRaw === 'INTERIOR' || ambRaw === 'INT') ambienteNorm = 'INTERIOR';
  else if (ambRaw === 'EXTERIOR' || ambRaw === 'EXT') ambienteNorm = 'EXTERIOR';

  if (!ambienteNorm) {
    return { ok: false, error: 'Selecciona si el producto es de Interior o Exterior.' };
  }

  const tipoProducto = sanitizeOverrideTextCell_(String(b.tipoProducto || b.productType || '').trim(), 120);
  const comments = sanitizeOverrideTextCell_(String(b.comments || b.comentarios || '').trim(), 800);

  if (!tipoProducto) {
    return { ok: false, error: 'Indica el tipo de producto.' };
  }
  if (!comments) {
    return { ok: false, error: 'Escribe tus comentarios sobre el producto sugerido.' };
  }

  const storeRaw = resolveAuthorizedUserStoreForLog_(advisor, auth.userMatches, b.erpStore || b.sucursal);
  const storeSafe = sanitizeOverrideTextCell_(storeRaw || 'SIN ASIGNAR', 80);
  const advisorNameSafe = sanitizeOverrideTextCell_(String(advisor.nombre || advisor.correo || 'Usuario').trim(), 100);
  const advisorRoleRaw = advisor.isGuest
    ? (String(advisor.puesto || '').trim() || 'INVITADO')
    : (String(advisor.puesto || advisor.rol || (advisor.isAdmin ? 'ADMINISTRADOR' : 'ASESOR')).trim());
  const advisorRoleSafe = sanitizeOverrideTextCell_(advisorRoleRaw || 'ASESOR', 80);
  const advisorEmailSafe = sanitizeOverrideTextCell_(String(advisor.correo || '').trim().toLowerCase(), 120);

  const nowStr = formatCancunNow_();
  const nowDt = new Date();
  const stamp = Utilities.formatDate(nowDt, 'America/Cancun', 'yyyyMMdd');
  const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
  const suggestionId = 'SUG-' + stamp + '-' + randSuffix;

  const lockState = acquireScriptLockSafe_(15000);
  if (!lockState.ok) {
    return {
      ok: false,
      retryable: true,
      error: 'El servidor está ocupado con otro proceso. Intenta enviar tu sugerencia de nuevo en unos segundos.'
    };
  }
  const lock = lockState.lock;
  try {
    const sh = ensureSugerenciasCompraSheet_(ss);
    const nextRow = Math.max(3, sh.getLastRow() + 1);
    if (sh.getMaxRows && sh.getMaxRows() < nextRow && typeof sh.insertRowAfter === 'function') {
      sh.insertRowAfter(sh.getMaxRows());
    }
    const rowValues = [[
      nowStr,
      suggestionId,
      ambienteNorm,
      escapeSheetPlainText_(tipoProducto),
      escapeSheetPlainText_(comments),
      escapeSheetPlainText_(advisorNameSafe),
      escapeSheetPlainText_(advisorRoleSafe),
      escapeSheetPlainText_(storeSafe),
      'PENDIENTE'
    ]];
    sh.getRange(nextRow, 1, 1, 9).setValues(rowValues);
    SpreadsheetApp.flush();

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'Sugerencias de compra',
        evento: 'SUGERENCIA DE COMPRA',
        estado: '💡 PENDIENTE',
        usuario: advisorNameSafe + (advisorEmailSafe ? (' (' + advisorEmailSafe + ')') : ''),
        sucursal: storeSafe,
        referencia: suggestionId,
        detalle: ambienteNorm + ' · ' + tipoProducto.replace(/^'/, '') + ' · ' + comments.replace(/^'/, '').slice(0, 140),
        analisis: 'Registrado en ' + TAB_SUGERENCIAS_COMPRA_ + ' (' + suggestionId + ') para evaluación de compras.'
      });
    } catch (eHist) {}

    return {
      ok: true,
      suggestionId: suggestionId,
      tabName: TAB_SUGERENCIAS_COMPRA_,
      rowNum: nextRow,
      record: {
        fechaHora: nowStr,
        suggestionId: suggestionId,
        ambiente: ambienteNorm,
        tipoProducto: tipoProducto.replace(/^'/, ''),
        comments: comments.replace(/^'/, ''),
        advisorName: advisorNameSafe.replace(/^'/, ''),
        advisorRole: advisorRoleSafe.replace(/^'/, ''),
        store: storeSafe.replace(/^'/, ''),
        status: 'PENDIENTE'
      }
    };
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}

// ============================================================================
// REGISTRO DE PREGUNTA INICIAL (PREGUNTA_INICIAL — ¿CÓMO TE ENTERASTE DE CREATA?)
// ============================================================================
const TAB_PREGUNTA_INICIAL_ = 'PREGUNTA_INICIAL';

function ensurePreguntaInicialSheet_(ss) {
  const book = ss || getSpreadsheet_();
  let sh = book.getSheetByName(TAB_PREGUNTA_INICIAL_);
  if (!sh) {
    sh = book.insertSheet(TAB_PREGUNTA_INICIAL_);
  }
  const headers = [
    'FECHA_HORA',
    'ID_REGISTRO',
    'OPCION_CLAVE',
    'COMO_SE_ENTERO',
    'TIENDA_SUCURSAL',
    'ASESOR_USUARIO',
    'CORREO_ASESOR',
    'PUESTO_ROL',
    'DISPOSITIVO'
  ];
  if (sh.getMaxColumns && sh.getMaxColumns() < headers.length && typeof sh.insertColumnsAfter === 'function') {
    sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
  }
  if (sh.getLastRow() < 2) {
    sh.getRange(1, 1, 1, headers.length).setValues([[
      'CREATA MUEBLES · REGISTRO DE PREGUNTA INICIAL (¿CÓMO TE ENTERASTE DE CREATA?)',
      '', '', '', '', '', '', '', ''
    ]]);
    sh.getRange(2, 1, 1, headers.length).setValues([headers]);
    try {
      sh.getRange(1, 1, 1, headers.length).merge().setFontWeight('bold').setBackground('#252C32').setFontColor('#FFFFFF');
      sh.getRange(2, 1, 1, headers.length).setFontWeight('bold').setBackground('#A38251').setFontColor('#FFFFFF').setHorizontalAlignment('center');
      sh.setFrozenRows(2);
    } catch (eFmt) {}
  }
  return sh;
}

function handleInvRegisterInitialQuestion_(body) {
  const b = body || {};
  const ss = getSpreadsheet_();
  const auth = resolveAuthenticatedAdvisor_(ss, [], b);
  if (!auth || !auth.ok || !auth.advisor) {
    return {
      ok: false,
      authRequired: true,
      error: (auth && auth.error) || 'Sesión no válida.'
    };
  }
  const advisor = auth.advisor;
  if (!userHasEffectivePerm_(advisor, 'preguntaInicial')) {
    return {
      ok: false,
      forbidden: true,
      error: 'Tu usuario no tiene permiso para registrar la Pregunta Inicial (VER_PREGUNTA_INICIAL).'
    };
  }

  const optionKey = sanitizeOverrideTextCell_(String(b.optionKey || b.opcionClave || '').trim(), 80);
  const optionLabel = sanitizeOverrideTextCell_(String(b.optionLabel || b.comoSeEntero || '').trim(), 240);
  const deviceLabel = sanitizeOverrideTextCell_(String(b.deviceLabel || b.deviceType || b.dispositivo || 'Web / App').trim(), 80);

  if (!optionKey && !optionLabel) {
    return { ok: false, error: 'Selecciona cómo te enteraste de CREATA.' };
  }

  const storeRaw = resolveAuthorizedUserStoreForLog_(advisor, auth.userMatches, b.erpStore || b.sucursal);
  const storeSafe = sanitizeOverrideTextCell_(storeRaw || 'SIN ASIGNAR', 80);
  const advisorNameSafe = sanitizeOverrideTextCell_(String(advisor.nombre || advisor.correo || 'Usuario').trim(), 100);
  const advisorRoleRaw = advisor.isGuest
    ? (String(advisor.puesto || '').trim() || 'INVITADO')
    : (String(advisor.puesto || advisor.rol || (advisor.isAdmin ? 'ADMINISTRADOR' : 'ASESOR')).trim());
  const advisorRoleSafe = sanitizeOverrideTextCell_(advisorRoleRaw || 'ASESOR', 80);
  const advisorEmailSafe = sanitizeOverrideTextCell_(String(advisor.correo || '').trim().toLowerCase(), 120);

  const nowStr = formatCancunNow_();
  const nowDt = new Date();
  const stamp = Utilities.formatDate(nowDt, 'America/Cancun', 'yyyyMMdd');
  const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
  const recordId = 'INI-' + stamp + '-' + randSuffix;

  const lockState = acquireScriptLockSafe_(15000);
  if (!lockState.ok) {
    return {
      ok: false,
      retryable: true,
      error: 'Servidor ocupado; intenta continuar en unos segundos.'
    };
  }
  const lock = lockState.lock;
  try {
    const sh = ensurePreguntaInicialSheet_(ss);
    const nextRow = Math.max(3, sh.getLastRow() + 1);
    if (sh.getMaxRows && sh.getMaxRows() < nextRow && typeof sh.insertRowAfter === 'function') {
      sh.insertRowAfter(sh.getMaxRows());
    }
    const rowValues = [[
      nowStr,
      recordId,
      escapeSheetPlainText_(optionKey || optionLabel),
      escapeSheetPlainText_(optionLabel || optionKey),
      escapeSheetPlainText_(storeSafe),
      escapeSheetPlainText_(advisorNameSafe),
      escapeSheetPlainText_(advisorEmailSafe),
      escapeSheetPlainText_(advisorRoleSafe),
      escapeSheetPlainText_(deviceLabel)
    ]];
    sh.getRange(nextRow, 1, 1, 9).setValues(rowValues);
    SpreadsheetApp.flush();

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'Pregunta Inicial',
        evento: 'PREGUNTA INICIAL',
        estado: '✅ REGISTRADO',
        usuario: advisorNameSafe + (advisorEmailSafe ? (' (' + advisorEmailSafe + ')') : ''),
        sucursal: storeSafe,
        referencia: recordId,
        detalle: (optionLabel || optionKey).replace(/^'/, ''),
        analisis: 'Registrado en ' + TAB_PREGUNTA_INICIAL_ + ' (' + recordId + ').'
      });
    } catch (eHist) {}

    return {
      ok: true,
      recordId: recordId,
      tabName: TAB_PREGUNTA_INICIAL_,
      sheetName: TAB_PREGUNTA_INICIAL_,
      rowNum: nextRow
    };
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}


// ============================================================================
// CATÁLOGOS CREADOS (CATALOGOS_CREADOS) · registro por asesor + retorno del cliente
// ============================================================================
const TAB_CATALOGOS_CREADOS_ = 'CATALOGOS_CREADOS';
const CATALOGOS_CREADOS_HEADERS_ = [
  'FECHA_HORA', 'ID_CATALOGO', 'TIPO', 'NOMBRE_DOCUMENTO', 'CLIENTE_PROYECTO', 'ASESOR', 'CORREO_ASESOR',
  'TIENDA_SUCURSAL', 'WHATSAPP_ASESOR', 'PRODUCTOS', 'ESTATUS_CLIENTE', 'FECHA_RESPUESTA', 'RESPUESTA_CLIENTE', 'URL_CATALOGO',
  'PAYLOAD_JSON'
];

function ensureCatalogosCreadosSheet_(ss) {
  const book = ss || getSpreadsheet_();
  let sh = book.getSheetByName(TAB_CATALOGOS_CREADOS_);
  if (!sh) sh = book.insertSheet(TAB_CATALOGOS_CREADOS_);
  const n = CATALOGOS_CREADOS_HEADERS_.length;
  if (sh.getMaxColumns && sh.getMaxColumns() < n && typeof sh.insertColumnsAfter === 'function') {
    sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
  }
  if (sh.getLastRow() < 2) {
    const top = ['CREATA MUEBLES · CATÁLOGOS CREADOS'];
    while (top.length < n) top.push('');
    sh.getRange(1, 1, 1, n).setValues([top]);
    sh.getRange(2, 1, 1, n).setValues([CATALOGOS_CREADOS_HEADERS_]);
    try {
      sh.getRange(1, 1, 1, n).merge().setFontWeight('bold').setBackground('#252C32').setFontColor('#FFFFFF');
      sh.getRange(2, 1, 1, n).setFontWeight('bold').setBackground('#A38251').setFontColor('#FFFFFF').setHorizontalAlignment('center');
      sh.setFrozenRows(2);
    } catch (eFmt) {}
  } else {
    try {
      const hCell = String(sh.getRange(2, n).getValue() || '').trim();
      if (!hCell) sh.getRange(2, n).setValue(CATALOGOS_CREADOS_HEADERS_[n - 1]);
    } catch (eHdr) {}
  }
  return sh;
}

function getInvCatalogCacheKey_(catId) {
  return 'inv_cat_get_v1_' + String(catId || '').trim();
}

function readInvCatalogCache_(catId) {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache) return null;
    const raw = CacheService.getScriptCache().get(getInvCatalogCacheKey_(catId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return (parsed && parsed.ok === true && parsed.catalogId === catId) ? parsed : null;
  } catch (e) {
    return null;
  }
}

function writeInvCatalogCache_(catId, obj) {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache || !obj) return;
    const serialized = JSON.stringify(obj);
    if (serialized.length <= 95000) {
      CacheService.getScriptCache().put(getInvCatalogCacheKey_(catId), serialized, 600);
    }
  } catch (e) {}
}

function invalidateInvCatalogCache_(catId) {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache || !catId) return;
    CacheService.getScriptCache().remove(getInvCatalogCacheKey_(catId));
  } catch (e) {}
}

function getInvCatalogListRev_() {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache) return '0';
    return String(CacheService.getScriptCache().get('CREATA_CAT_LIST_REV_V1') || '0');
  } catch (e) {
    return '0';
  }
}

function bumpInvCatalogListRev_() {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache) return;
    CacheService.getScriptCache().put('CREATA_CAT_LIST_REV_V1', String(Date.now()), 21600);
  } catch (e) {}
}

function getInvCatalogListCacheKey_(advisorEmail, isAdmin, mineOnly, maxItems) {
  const scope = (isAdmin && !mineOnly) ? 'ALL' : ('MINE:' + String(advisorEmail || '').toLowerCase());
  return 'CREATA_CAT_LIST_V1_' + getInvCatalogListRev_() + '_' + scope + '_' + String(maxItems || 300);
}

function isSheetsConcurrencyError_(err) {
  const msg = String((err && err.message) || err || '');
  return /demasiadas invocaciones simult|too many simultaneous invocations|service invoked too many times/i.test(msg);
}

function runWithSheetBusyRetry_(fn) {
  try {
    return fn();
  } catch (err) {
    if (!isSheetsConcurrencyError_(err)) throw err;
    try {
      if (typeof Utilities !== 'undefined' && typeof Utilities.sleep === 'function') {
        Utilities.sleep(600);
      }
    } catch (eSlp) {}
    return fn();
  }
}

function findInvCatalogRowById_(sh, catId) {
  if (!sh || sh.getLastRow() < 3) return 0;
  const numRows = sh.getLastRow() - 2;
  const colRange = sh.getRange(3, 2, numRows, 1);
  try {
    if (colRange && typeof colRange.createTextFinder === 'function') {
      const finder = colRange.createTextFinder(catId).matchEntireCell(true);
      const matches = typeof finder.findAll === 'function' ? finder.findAll() : null;
      if (Array.isArray(matches) && matches.length > 0) {
        return matches[matches.length - 1].getRow();
      }
      if (typeof finder.findNext === 'function') {
        const hit = finder.findNext();
        if (hit) return hit.getRow();
      }
      return 0;
    }
  } catch (eTf) {}
  const ids = colRange.getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0] || '').trim() === catId) return i + 3;
  }
  return 0;
}

function handleInvCatalogAction_(body, isPublicReply) {
  const b = body || {};
  const sub = String(b.subAction || '').trim().toLowerCase();
  const ss = getSpreadsheet_();
  const n = CATALOGOS_CREADOS_HEADERS_.length;

  if (sub === 'get') {
    const catId = String(b.catalogId || b.id || '').trim();
    if (!/^CAT-\d{8}-\d{4}$/.test(catId)) return { ok: false, error: 'Catálogo no válido.' };
    const cached = readInvCatalogCache_(catId);
    if (cached) return cached;
    const sh = ss.getSheetByName(TAB_CATALOGOS_CREADOS_);
    if (!sh || sh.getLastRow() < 3) return { ok: false, error: 'Catálogo no encontrado.' };
    const rowNum = findInvCatalogRowById_(sh, catId);
    if (!rowNum) return { ok: false, error: 'Catálogo no encontrado.' };
    const lastCol = Math.max(n, sh.getLastColumn ? sh.getLastColumn() : n);
    const row = sh.getRange(rowNum, 1, 1, Math.min(lastCol, n)).getValues()[0];
    const rawPayload = String(row[14] || '').trim();
    let parsed = null;
    if (rawPayload && rawPayload.charAt(0) === '{') {
      try { parsed = JSON.parse(rawPayload); } catch (eP) { parsed = null; }
    }
    const resp = {
      ok: true,
      catalogId: catId,
      payload: parsed,
      payloadJson: rawPayload,
      meta: {
        fecha: (row[0] instanceof Date) ? Utilities.formatDate(row[0], 'America/Cancun', 'yyyy-MM-dd HH:mm') : String(row[0] || ''),
        tipo: String(row[2] || 'URL'),
        nombre: String(row[3] || ''),
        cliente: String(row[4] || ''),
        asesor: String(row[5] || ''),
        estatus: String(row[10] || ''),
        url: String(row[13] || '')
      }
    };
    writeInvCatalogCache_(catId, resp);
    return resp;
  }

  if (sub === 'reply') {
    const catId = String(b.catalogId || '').trim();
    if (!/^CAT-\d{8}-\d{4}$/.test(catId)) return { ok: false, error: 'Catálogo no válido.' };
    const clientName = sanitizeOverrideTextCell_(String(b.clientName || '').trim(), 80);
    const detail = sanitizeOverrideTextCell_(String(b.detail || '').trim(), 1500);
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) return { ok: false, retryable: true, error: 'Servidor ocupado; intenta en unos segundos.' };
    try {
      const sh = ss.getSheetByName(TAB_CATALOGOS_CREADOS_);
      if (!sh || sh.getLastRow() < 3) return { ok: false, error: 'Catálogo no encontrado.' };
      const rowNum = findInvCatalogRowById_(sh, catId);
      if (!rowNum) return { ok: false, error: 'Catálogo no encontrado.' };
      sh.getRange(rowNum, 11, 1, 3).setValues([[
        'RESPONDIÓ',
        formatCancunNow_(),
        escapeSheetPlainText_((clientName ? clientName + ' · ' : '') + detail)
      ]]);
      SpreadsheetApp.flush();
      invalidateInvCatalogCache_(catId);
      bumpInvCatalogListRev_();
      try {
        if (typeof registrarEventoHistorial_ === 'function') {
          registrarEventoHistorial_(ss, {
            clasificacion: 'MOVIMIENTO',
            modulo: 'CREAR_CATALOGO',
            evento: 'CATALOGO_RESPUESTA_CLIENTE',
            estado: 'RESPONDIÓ',
            usuario: clientName || 'Cliente',
            sucursal: '',
            referencia: catId,
            detalle: detail.slice(0, 260)
          });
        }
      } catch (eHistRep) {}
      return { ok: true, rowNum: rowNum };
    } finally {
      try { lockState.lock.releaseLock(); } catch (eRelRep) {}
    }
  }

  const erpMeta = readErpAdvisorsFromPlantilla_(ss);
  const auth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
  if (!auth || !auth.ok || !auth.advisor) {
    return { ok: false, authRequired: true, error: (auth && auth.error) || 'Sesión no válida.' };
  }
  const advisor = auth.advisor;
  if (isGuestReadOnlyUser_(advisor)) {
    return { ok: false, forbidden: true, error: 'Los invitados no tienen permiso para consultar o crear catálogos.' };
  }
  const advisorEmail = String(advisor.correo || '').trim().toLowerCase();

  if (sub === 'list') {
    if (!userHasEffectivePerm_(advisor, 'crearCatalogo') && !userHasEffectivePerm_(advisor, 'historial') && !userHasEffectivePerm_(advisor, 'cotizador')) {
      return { ok: false, forbidden: true, error: 'Tu usuario no tiene permiso para consultar catálogos.' };
    }
    const maxItems = Math.max(10, Math.min(500, Number(b.limit) || 300));
    const listCacheKey = getInvCatalogListCacheKey_(advisorEmail, advisor.isAdmin, b.mine === true, maxItems);
    try {
      if (typeof CacheService !== 'undefined' && CacheService.getScriptCache && b.forceRefresh !== true) {
        const hitRaw = CacheService.getScriptCache().get(listCacheKey);
        if (hitRaw) {
          const hitObj = JSON.parse(hitRaw);
          if (hitObj && hitObj.ok === true && Array.isArray(hitObj.items)) return hitObj;
        }
      }
    } catch (eListCacheRd) {}
    const out = runWithSheetBusyRetry_(function () {
      const sh = ss.getSheetByName(TAB_CATALOGOS_CREADOS_);
      const items = [];
      if (sh && sh.getLastRow() >= 3) {
        const readCols = Math.min(sh.getLastColumn ? Math.max(n, sh.getLastColumn()) : n, n);
        const rows = sh.getRange(3, 1, sh.getLastRow() - 2, readCols).getValues();
        for (let i = rows.length - 1; i >= 0 && items.length < maxItems; i--) {
          const r = rows[i];
          const rowEmail = String(r[6] || '').trim().toLowerCase();
          if ((!advisor.isAdmin || b.mine === true) && rowEmail !== advisorEmail) continue;
          const rawPayloadCell = readCols >= 15 ? String(r[14] || '').trim() : '';
          items.push({
            fecha: (r[0] instanceof Date) ? Utilities.formatDate(r[0], 'America/Cancun', 'yyyy-MM-dd HH:mm') : String(r[0] || ''),
            id: String(r[1] || ''),
            tipo: String(r[2] || ''),
            nombre: String(r[3] || ''),
            cliente: String(r[4] || ''),
            asesor: String(r[5] || ''),
            correo: rowEmail,
            advisorEmail: rowEmail,
            correoAsesor: rowEmail,
            sucursal: String(r[7] || ''),
            productos: Number(r[9]) || 0,
            estatus: String(r[10] || ''),
            fechaRespuesta: (r[11] instanceof Date) ? Utilities.formatDate(r[11], 'America/Cancun', 'yyyy-MM-dd HH:mm') : String(r[11] || ''),
            respuesta: String(r[12] || ''),
            url: String(r[13] || ''),
            hasPayload: Boolean(rawPayloadCell && rawPayloadCell.charAt(0) === '{')
          });
        }
      }
      return items;
    });
    const listResp = { ok: true, items: out, catalogs: out };
    try {
      if (typeof CacheService !== 'undefined' && CacheService.getScriptCache) {
        const serialized = JSON.stringify(listResp);
        if (serialized.length <= 95000) {
          CacheService.getScriptCache().put(listCacheKey, serialized, 60);
        }
      }
    } catch (eListCacheWr) {}
    return listResp;
  }

  if (sub === 'register') {
    if (!userHasEffectivePerm_(advisor, 'crearCatalogo')) {
      return { ok: false, forbidden: true, error: 'Tu usuario no tiene permiso para crear o editar catálogos (VER_CREAR_CATALOGO).' };
    }
    const tipo = String(b.tipo || '').toUpperCase() === 'PDF' ? 'PDF' : 'URL';
    const stamp = Utilities.formatDate(new Date(), 'America/Cancun', 'yyyyMMdd');
    const requestedCatId = String(b.catalogId || '').trim();
    let catId = requestedCatId;
    const isValidExistingId = /^CAT-\d{8}-\d{4}$/.test(catId);
    if (!isValidExistingId) catId = 'CAT-' + stamp + '-' + String(Math.floor(1000 + Math.random() * 9000));
    const storeRaw = resolveAuthorizedUserStoreForLog_(advisor, auth.userMatches, b.erpStore || b.sucursal);
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) return { ok: false, retryable: true, error: 'Servidor ocupado; intenta en unos segundos.' };
    try {
      const sh = ensureCatalogosCreadosSheet_(ss);
      let url = String(b.url || '').slice(0, 45000);
      let payloadJson = String(b.payloadJson || '').slice(0, 48000);
      const docNameClean = sanitizeOverrideTextCell_(String(b.docName || ''), 120);
      const clientClean = sanitizeOverrideTextCell_(String(b.clientTitle || ''), 120);
      const advisorNameClean = sanitizeOverrideTextCell_(String(advisor.nombre || advisor.correo || 'Usuario'), 100);
      const countNum = Math.max(0, Number(b.count) || 0);

      let targetRow = 0;
      const existingIdSet = {};
      if (sh.getLastRow() >= 3) {
        const existingRows = sh.getRange(3, 2, sh.getLastRow() - 2, 6).getValues();
        for (let i = existingRows.length - 1; i >= 0; i--) {
          const rowId = String(existingRows[i][0] || '').trim();
          if (rowId) existingIdSet[rowId] = true;
          if (!targetRow && b.updateExisting === true && isValidExistingId && rowId === catId) {
            const ownerMail = String(existingRows[i][5] || '').trim().toLowerCase();
            if (advisor.isAdmin || !ownerMail || ownerMail === advisorEmail) {
              targetRow = i + 3;
            }
          }
        }
      }

      const isUpdate = targetRow >= 3;
      if (!isUpdate && existingIdSet[catId]) {
        let attempts = 0;
        while (existingIdSet[catId] && attempts < 64) {
          catId = 'CAT-' + stamp + '-' + String(Math.floor(1000 + Math.random() * 9000));
          attempts++;
        }
        if (existingIdSet[catId]) {
          for (let seq = 1000; seq <= 9999; seq++) {
            const candidate = 'CAT-' + stamp + '-' + String(seq);
            if (!existingIdSet[candidate]) { catId = candidate; break; }
          }
        }
      }
      if (requestedCatId && catId !== requestedCatId) {
        if (url && url.indexOf(requestedCatId) !== -1) {
          url = url.replace(requestedCatId, catId);
        }
        if (payloadJson && payloadJson.charAt(0) === '{') {
          try {
            const pObj = JSON.parse(payloadJson);
            if (pObj && typeof pObj === 'object') {
              if (pObj.id === requestedCatId || !pObj.id) pObj.id = catId;
              payloadJson = JSON.stringify(pObj).slice(0, 48000);
            }
          } catch (eReId) {}
        }
      }
      const writeRow = isUpdate ? targetRow : Math.max(3, sh.getLastRow() + 1);
      if (!isUpdate && sh.getMaxRows && sh.getMaxRows() < writeRow && typeof sh.insertRowAfter === 'function') {
        sh.insertRowAfter(sh.getMaxRows());
      }
      const existingStatus = isUpdate ? sh.getRange(writeRow, 11, 1, 3).getValues()[0] : ['SIN RESPUESTA', '', ''];
      sh.getRange(writeRow, 1, 1, n).setValues([[
        formatCancunNow_(), catId, tipo,
        escapeSheetPlainText_(docNameClean),
        escapeSheetPlainText_(clientClean),
        escapeSheetPlainText_(advisorNameClean),
        escapeSheetPlainText_(advisorEmail),
        escapeSheetPlainText_(sanitizeOverrideTextCell_(storeRaw || 'SIN ASIGNAR', 80)),
        escapeSheetPlainText_(sanitizeOverrideTextCell_(String(b.whatsapp || ''), 24)),
        countNum,
        existingStatus[0] || 'SIN RESPUESTA',
        existingStatus[1] || '',
        existingStatus[2] || '',
        /^https:\/\//i.test(url) ? url : '',
        payloadJson
      ]]);
      SpreadsheetApp.flush();
      invalidateInvCatalogCache_(catId);
      bumpInvCatalogListRev_();
      try {
        if (typeof registrarEventoHistorial_ === 'function') {
          registrarEventoHistorial_(ss, {
            clasificacion: 'MOVIMIENTO',
            modulo: 'CREAR_CATALOGO',
            evento: isUpdate ? 'CATALOGO_EDITADO' : 'CATALOGO_CREADO',
            estado: tipo,
            usuario: advisorNameClean,
            sucursal: storeRaw || 'SIN ASIGNAR',
            referencia: catId,
            detalle: [isUpdate ? 'Editado' : tipo, docNameClean || 'Catálogo', clientClean ? ('Cliente: ' + clientClean) : '', countNum + ' productos'].filter(Boolean).join(' · ')
          });
        }
      } catch (eHistCat) {}
      return { ok: true, catalogId: catId, rowNum: writeRow, updated: isUpdate };
    } finally {
      try { lockState.lock.releaseLock(); } catch (eRel) {}
    }
  }
  return { ok: false, error: 'Acción de catálogo no reconocida.' };
}
