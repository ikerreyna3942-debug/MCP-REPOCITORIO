// ============================================================================
// CREATA · Parche ligero para celular (App de Fotos + Drive público + Sheets)
// SINCRONIZADO 100% CON AppsScript_Creata_Drive_Sheets.gs (CERO DRIFT)
// INSTRUCCIONES (SIN BORRAR Código.gs):
// 1. En Apps Script (Control de Productos), toca "+" -> Secuencia de comandos.
// 2. Ponle de nombre: z_Parche_Fotos
// 3. Borra las 3 líneas vacías, pega TODO este archivo y guarda (💾).
// 4. Implementar -> Administrar implementaciones -> Editar (✏️) -> Nueva versión -> Implementar.
// NOTA: Sin declaraciones const/let globales para convivir 100% seguro con Código.gs.
// ============================================================================

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('CREATA Catálogo')
      .addItem('1. Dejar Todo Listo (Fórmulas + Inventario Vacío, Sin Fotos)', 'dejarTodoListoSinFotos')
      .addItem('2. Sincronizar Fichas Nuevas (Drive + Hojas -> Catálogo)', 'syncDriveFolderToSheet')
      .addItem('3. Activar Automatización Cada 10 Minutos', 'installSyncTrigger')
      .addSeparator()
      .addItem('4. Crear / Actualizar Pestaña INVENTARIO_EN_VIVO', 'sincronizarPestanaInventarioEnVivo')
      .addItem('5. Sincronizar Stock S Mueblería + LPPT En Vivo (Ahora)', 'sincronizarInventarioEnVivoDesdeERP')
      .addItem('6. Activar Sincronización S Mueblería 24/7 (Cada 5 min)', 'instalarTriggerErpEnVivo')
      .addSeparator()
      .addItem('7. Organizar Cuentas, Contraseñas Temporales y Columna Descuento', 'organizarCuentasYDescuentosEnHojas')
      .addItem('8. Agregar / Actualizar Columna PRECIO DE LISTA (Cotizador)', 'agregarColumnaPrecioListaInventario')
      .addItem('9. Autocompletar Nuevos SKUs y Ordenar A-Z (INVENTARIO_EN_VIVO)', 'limpiarYCompletarInventarioEnVivo')
      .addItem('10. Crear / Verificar Hoja INVITADOS (Solo Ver · Máx. 2 Lugares)', 'crearVerificarHojaInvitados')
      .addItem('11. Reparar Permisos Públicos de Fotos (Drive)', 'hacerPublicasFotosInventario')
      .addItem('12. Reubicar y Reparar Fotos según Sheets (Drive)', 'reubicarFotosSegunSheets')
      .addSeparator()
      .addItem('14. Vista Previa: Vincular Fotos desde Cotizacipón (Dry Run)', 'vincularFotosCotizaciponDryRun')
      .addItem('15. Vincular Todas las Fotos desde Cotizacipón (Hoja 1!D)', 'vincularFotosCotizaciponAplicar')
      .addItem('16. Verificar Permisos Públicos Hoja 1!D (Por Lotes)', 'abrirPermisosFotosHoja1Lote')
      .addItem('17. Activar Auto-Detección Fotos Drive (Cada 15 min)', 'instalarTriggerAutoVincularCotizacipon')
      .addToUi();
  } catch (e) {}
}

function doPost(e) {
  let parsedAction = '';
  let parsedBody = {};
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    parsedBody = body || {};
    const action = body.action || '';
    parsedAction = action;
    const rateLimitErrPayload = {
      ok: false,
      rateLimited: true,
      retryable: true,
      error: 'Consultas simultáneas detectadas, reintentando automáticamente...'
    };

    // Acciones autenticadas de inventario, cotización en vivo S Mueblería y seguimiento
    if (action === 'cm_inventory') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_cm_inv', maxHits: 60, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para continuar.' });
        }
        return jsonResponse_({ ok: false });
      }
      if (typeof handleCmInventoryRead_ === 'function') {
        return jsonResponse_(handleCmInventoryRead_());
      }
      try {
        ensureLiveErpSyncTrigger_();
        const ss = getSpreadsheet_();
        let shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY);
        if (!shInv || shInv.getLastRow() <= 1) {
          sincronizarPestanaInventarioEnVivo({ silentUi: true });
          shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY);
        }
        autocompletarYOrdenarInventarioEnVivo_(ss, { silentUi: true, useThrottle: true });
        asegurarColumnaPrecioListaInventario_(ss, { silentUi: true });
        try { ensureInvitadosSheet_(typeof getAuthSpreadsheet_ === 'function' ? getAuthSpreadsheet_(ss) : ss); } catch (eInvSh) {}
        const rawRows = shInv ? shInv.getDataRange().getValues() : [];
        const rows = rawRows.filter((r, idx) => idx === 0 || String((r && r[0]) || '').trim() !== '');
        return jsonResponse_({ ok: true, tab: CONFIG.TAB_INVENTORY, rows: rows });
      } catch (err) {
        return jsonResponse_({ ok: false, error: err.message || String(err) });
      }
    }
    if (action === 'inv_log_event') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_log', maxHits: 60, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(handleInvLogEvent_(body, gate.tokenInfo || null, !!gate.viaPin));
    }
    if (action === 'seg_action') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_seg_act', maxHits: 45, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
      return jsonResponse_(handleSegAction_(body));
    }
    if (action === 'seg_get_state') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'seg_state', maxHits: 45, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
      return jsonResponse_(handleSegGetState_(body));
    }
    if (action === 'seg_get_delta') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'seg_state', maxHits: 60, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
      return jsonResponse_(handleSegGetDelta_(body));
    }
    if (action === 'seg_sync_now') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_erp_sync', maxHits: 15, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        const recentStamp = CacheService.getScriptCache().get('SEG_ERP_SYNC_COOLDOWN_V1');
        if (recentStamp) {
          return jsonResponse_({ ok: true, cachedRecent: true, timestamp: recentStamp });
        }
      } catch (eCool) {}
      const syncRes = sincronizarInventarioEnVivoDesdeERP({ silentUi: true });
      let segQuotesRes = null;
      if (typeof sincronizarCotizacionesSeguimientoDesdeERP === 'function') {
        try {
          segQuotesRes = sincronizarCotizacionesSeguimientoDesdeERP({ silentUi: true, throttled: false });
        } catch (eSegSync) {
          segQuotesRes = { ok: false, error: (eSegSync && eSegSync.message) ? eSegSync.message : String(eSegSync) };
        }
      }
      ensureLiveErpSyncTrigger_();
      try {
        CacheService.getScriptCache().put('SEG_ERP_SYNC_COOLDOWN_V1', String((syncRes && syncRes.timestamp) || new Date().toISOString()), 60);
      } catch (eCoolSet) {}
      return jsonResponse_(Object.assign({ ok: true, segQuotesSync: segQuotesRes }, syncRes));
    }
    if (action === 'inv_login') {
      const loginEmailKey = String((body && body.email) || 'anon').trim().toLowerCase();
      if (!checkRateLimitSilent_('post_login:' + loginEmailKey, 20, 600)) {
        return jsonResponse_({ ok: false });
      }
      return jsonResponse_(handleInvLogin_(body));
    }
    if (action === 'inv_users_directory' && typeof handleInvUsersDirectory_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_users_dir', maxHits: 30, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        return jsonResponse_(handleInvUsersDirectory_());
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : String(err) });
      }
    }
    if (action === 'inv_my_directory' && typeof handleInvMyDirectory_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_my_dir', maxHits: 45, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvMyDirectory_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : String(err) });
      }
    }
    if (action === 'inv_guest_heartbeat') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_hb', maxHits: 30, windowSec: 60 });
      if (!gate.ok || !gate.tokenInfo || !gate.tokenInfo.email) {
        return jsonResponse_(gate && gate.rateLimited ? rateLimitErrPayload : { ok: false });
      }
      const safeBody = Object.assign({}, body, {
        authToken: extractAuthTokenFromRequest_(e, body),
        email: gate.tokenInfo.email,
        advisorEmail: gate.tokenInfo.email
      });
      return jsonResponse_(handleInvGuestHeartbeat_(safeBody));
    }
    if (action === 'inv_presence_heartbeat') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_pres_hb', maxHits: 60, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const reqEmailNorm = String((body && (body.advisorEmail || body.email || body.correo)) || '').trim().toLowerCase().replace(/,/g, '.');
        const hasKeyFallback = Boolean(reqEmailNorm && body && String(body.accessKey || '').trim());
        if (!hasKeyFallback) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión expirada o token de presencia inválido.' });
        }
        if (!checkRateLimitSilent_('post_pres_hb_key:' + reqEmailNorm, 20, 60)) {
          return jsonResponse_(rateLimitErrPayload);
        }
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvPresenceHeartbeat_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : String(err) });
      }
    }
    if (action === 'inv_presence_logout') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_pres_out', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const reqEmailNorm = String((body && (body.advisorEmail || body.email || body.correo)) || '').trim().toLowerCase().replace(/,/g, '.');
        const hasKeyFallback = Boolean(reqEmailNorm && body && String(body.accessKey || '').trim());
        if (!hasKeyFallback) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión expirada o token inválido.' });
        }
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvPresenceLogout_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : String(err) });
      }
    }
    if (action === 'inv_presence_list') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'pres_list', maxHits: 45, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const reqEmailNorm = String((body && (body.advisorEmail || body.email || body.correo)) || '').trim().toLowerCase().replace(/,/g, '.');
        const hasKeyFallback = Boolean(reqEmailNorm && body && String(body.accessKey || '').trim());
        if (!hasKeyFallback) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión expirada o token de presencia inválido.' });
        }
        if (!checkRateLimitSilent_('post_pres_list_key:' + reqEmailNorm, 20, 60)) {
          return jsonResponse_(rateLimitErrPayload);
        }
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvPresenceList_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : String(err) });
      }
    }
    if (action === 'inv_my_sessions') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_mysess', maxHits: 45, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvMySessions_(body));
      } catch (err) {
        return jsonResponse_({ ok: false });
      }
    }
    if (action === 'inv_revoke_session') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_revsess', maxHits: 30, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvRevokeSession_(body));
      } catch (err) {
        return jsonResponse_({ ok: false });
      }
    }
    if (action === 'inv_product_overrides_get') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_ovr_get', maxHits: 60, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        return jsonResponse_(handleInvProductOverridesGet_(body));
      } catch (err) {
        return jsonResponse_({ ok: false });
      }
    }
    if (action === 'inv_product_override_save') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_ovr_save', maxHits: 30, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvProductOverrideSave_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al guardar producto.' });
      }
    }
    if (action === 'inv_register_demand_request') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_demand_req', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvRegisterDemandRequest_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al registrar solicitud sin stock.' });
      }
    }
    if (action === 'inv_register_purchase_suggestion' && typeof handleInvRegisterPurchaseSuggestion_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_purchase_sug', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvRegisterPurchaseSuggestion_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al registrar sugerencia de compra.' });
      }
    }
    if (action === 'inv_register_initial_question' && typeof handleInvRegisterInitialQuestion_ === 'function') {
      var gateInitQ = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_init_q', maxHits: 40, windowSec: 60 });
      if (!gateInitQ.ok) {
        if (gateInitQ.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvRegisterInitialQuestion_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al registrar pregunta inicial.' });
      }
    }
    if (action === 'inv_catalog_action' && typeof handleInvCatalogAction_ === 'function') {
      var catSub = String(body.subAction || '').trim().toLowerCase();
      if (catSub === 'get' || catSub === 'reply') {
        var catBucket = catSub === 'get' ? 'cat_get' : 'cat_reply';
        if (!checkRateLimitSilent_(catBucket, catSub === 'get' ? 80 : 40, 60)) return jsonResponse_(rateLimitErrPayload);
        try {
          return jsonResponse_(handleInvCatalogAction_(body, true));
        } catch (err) {
          try {
            if (typeof registrarEventoHistorial_ === 'function') {
              registrarEventoHistorial_(getSpreadsheet_(), {
                clasificacion: 'FALLO DE CÓDIGO',
                modulo: 'CREAR_CATALOGO',
                evento: 'CATALOGO_ERROR_' + catSub.toUpperCase(),
                estado: '❌ ERROR',
                usuario: String(body.clientName || 'Cliente'),
                sucursal: '',
                referencia: String(body.catalogId || body.id || 'CAT'),
                detalle: (err && err.message) ? err.message : String(err)
              });
            }
          } catch (eLogP) {}
          return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error en catálogo.' });
        }
      }
      var gateCat = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_cat_act', maxHits: 40, windowSec: 60 });
      if (!gateCat.ok) {
        if (gateCat.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvCatalogAction_(body, false));
      } catch (err) {
        try {
          if (typeof registrarEventoHistorial_ === 'function') {
            registrarEventoHistorial_(getSpreadsheet_(), {
              clasificacion: 'FALLO DE CÓDIGO',
              modulo: 'CREAR_CATALOGO',
              evento: 'CATALOGO_ERROR_' + (catSub ? catSub.toUpperCase() : 'POST'),
              estado: '❌ ERROR',
              usuario: String(body.advisorEmail || 'Asesor'),
              sucursal: String(body.erpStore || ''),
              referencia: String(body.catalogId || 'CAT'),
              detalle: (err && err.message) ? err.message : String(err)
            });
          }
        } catch (eLogP2) {}
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error en catálogos.' });
      }
    }
    if (action === 'hist_get_fast_snapshot' && typeof handleHistGetFastSnapshot_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'hist_snap', maxHits: 60, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistGetFastSnapshot_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al obtener snapshot de historial.' });
      }
    }
    if (action === 'hist_archive_and_analyze_kevin' && typeof handleHistArchiveAndAnalyzeKevin_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_kevin_arch', maxHits: 15, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistArchiveAndAnalyzeKevin_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al archivar y analizar ventas.' });
      }
    }
    if (action === 'hist_admin_users_list' && typeof handleHistAdminUsersList_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_hist_users', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistAdminUsersList_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al listar usuarios.' });
      }
    }
    if (action === 'hist_admin_user_save' && typeof handleHistAdminUserSave_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_hist_users_w', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistAdminUserSave_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al guardar usuario.' });
      }
    }
    if (action === 'hist_admin_user_delete' && typeof handleHistAdminUserDelete_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_hist_users_d', maxHits: 15, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistAdminUserDelete_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al eliminar usuario.' });
      }
    }
    if (action === 'hist_update_stock_sug_status' && typeof handleHistUpdateStockSugStatus_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_hist_stksug', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistUpdateStockSugStatus_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al actualizar estatus.' });
      }
    }
    if (action === 'hist_admin_push_config' && typeof handleHistAdminPushConfig_ === 'function') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_hist_push', maxHits: 20, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión no válida.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleHistAdminPushConfig_(body));
      } catch (err) {
        return jsonResponse_({ ok: false, error: (err && err.message) ? err.message : 'Error al configurar notificaciones 24/7.' });
      }
    }
    if (action === 'inv_ensure_invitados') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_maint', maxHits: 20, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      const shGuest = ensureInvitadosSheet_(typeof getAuthSpreadsheet_ === 'function' ? getAuthSpreadsheet_() : getSpreadsheet_());
      return jsonResponse_({ ok: true, sheetName: shGuest ? shGuest.getName() : 'INVITADOS' });
    }
    if (action === 'inv_update_key') {
      const updEmailKey = String((body && body.email) || 'anon').trim().toLowerCase();
      if (!checkRateLimitSilent_('post_updkey:' + updEmailKey, 15, 600)) {
        return jsonResponse_({ ok: false });
      }
      return jsonResponse_(handleInvUpdateKey_(body));
    }
    if (action === 'inv_submit_quote') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_quote', maxHits: 15, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para continuar.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Tu cuenta no tiene permisos activos para crear o editar cotizaciones.' });
      }
      return jsonResponse_(handleInvSubmitQuote_(body));
    }
    if (action === 'inv_my_quotes') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: false, rateBucket: 'post_myq', maxHits: 45, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para continuar.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Tu cuenta no tiene permisos activos para consultar cotizaciones.' });
      }
      return jsonResponse_(handleInvMyQuotes_(body));
    }
    if (action === 'inv_download_erp_quote_pdf') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_pdf', maxHits: 30, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para continuar.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Tu cuenta no tiene permisos activos para descargar PDFs de cotización.' });
      }
      return jsonResponse_(handleInvDownloadErpQuotePdf_(body));
    }
    if (action === 'inv_search_erp_clients') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_cli_s', maxHits: 45, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para buscar clientes.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Tu cuenta no tiene permisos activos para buscar clientes.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvSearchErpClients_(body));
      } catch (errCliSearch) {
        return jsonResponse_({ ok: false, error: (errCliSearch && errCliSearch.message) ? errCliSearch.message : 'Error al buscar clientes en S Mueblería.' });
      }
    }
    if (action === 'inv_create_erp_client') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_cli_c', maxHits: 20, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para registrar clientes.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Tu cuenta no tiene permisos activos para registrar clientes.' });
      }
      try {
        if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
        return jsonResponse_(handleInvCreateErpClient_(body));
      } catch (errCliCreate) {
        return jsonResponse_({ ok: false, error: (errCliCreate && errCliCreate.message) ? errCliCreate.message : 'Error al registrar cliente en S Mueblería.' });
      }
    }
    if (action === 'inv_upload_product_photo') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: false, rateBucket: 'post_photo', maxHits: 40, windowSec: 60 });
      if (!gate.ok) {
        if (gate.rateLimited) return jsonResponse_(rateLimitErrPayload);
        const tokInfo = verifyInvAuthToken_(extractAuthTokenFromRequest_(e, body));
        if (!tokInfo || !tokInfo.email) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Tu sesión expiró. Confirma tu contraseña para subir fotografías.' });
        }
        return jsonResponse_({ ok: false, forbidden: true, error: 'Solo usuarios autorizados pueden subir fotografías.' });
      }
      return jsonResponse_(handleInvUploadProductPhoto_(body));
    }
    if (action === 'inv_plantilla_status') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: true, rateBucket: 'post_plantilla', maxHits: 45, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(handleInvPlantillaStatus_());
    }
    if (action === 'inv_record_search') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_search', maxHits: 60, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(handleInvRecordSearch_(body));
    }
    if (action === 'inv_top_searched') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_top', maxHits: 45, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(handleInvTopSearched_());
    }
    if (action === 'inv_datos_general_readonly') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_dg_ro', maxHits: 40, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
      return jsonResponse_(handleInvDatosGeneralReadonly_(body || {}));
    }
    if (action === 'inv_key_movements_list') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, allowAdminPin: true, rateBucket: 'post_key_mov', maxHits: 90, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
      try {
        return jsonResponse_(handleInvKeyMovementsList_(body || {}));
      } catch (errKeyMov) {
        return jsonResponse_({ ok: false, error: 'No se pudo leer el feed de movimientos de claves.' });
      }
    }
    if (action === 'inv_ensure_precio_lista') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_maint', maxHits: 20, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      const resCol = asegurarColumnaPrecioListaInventario_(getSpreadsheet_(), { silentUi: true, force: true });
      return jsonResponse_(Object.assign({ ok: true }, resCol));
    }
    if (action === 'inv_erp_sync_now') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_erp_sync', maxHits: 15, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      const syncRes = sincronizarInventarioEnVivoDesdeERP({ silentUi: true });
      ensureLiveErpSyncTrigger_();
      return jsonResponse_(Object.assign({ ok: true }, syncRes));
    }
    if (action === 'inv_autocomplete_sort') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_maint', maxHits: 20, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      const resAuto = autocompletarYOrdenarInventarioEnVivo_(getSpreadsheet_(), { silentUi: true, force: true });
      asegurarColumnaPrecioListaInventario_(getSpreadsheet_(), { silentUi: true });
      return jsonResponse_(Object.assign({ ok: true }, resAuto));
    }
    if (action === 'inv_repair_photo_permissions') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_repair_perms', maxHits: 10, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(hacerPublicasFotosInventario_(body || {}));
    }
    if (action === 'mcp_catalog_batch') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_mcp_batch', maxHits: 90, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
      return jsonResponse_(handleMcpCatalogBatch_(body || {}));
    }
    if (action === 'mcp_catalog_sku') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_mcp_sku', maxHits: 120, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
      return jsonResponse_(handleMcpCatalogSku_(body || {}));
    }
    if (action === 'mcp_catalog_assets') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: true, allowAdminPin: true, rateBucket: 'post_mcp_assets', maxHits: 120, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
      return jsonResponse_(handleMcpCatalogAssets_(body || {}));
    }
    if (action === 'mcp_configure_connection') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: false, rateBucket: 'post_mcp_cfg', maxHits: 15, windowSec: 60 });
      if (!gate.ok) {
        const reqEmailNorm = String((body && (body.advisorEmail || body.email || body.correo)) || '').trim().toLowerCase().replace(/,/g, '.');
        const hasOwnerKey = Boolean(body && String(body.accessKey || '').trim() && reqEmailNorm === OWNER_FOTOS_EMAIL_);
        if (!hasOwnerKey) {
          return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false, authRequired: true });
        }
      }
      if (!body.authToken) body.authToken = extractAuthTokenFromRequest_(e, body);
      return jsonResponse_(handleMcpConfigureConnection_(body || {}));
    }
    if (
      action === 'fotos_subir_list' ||
      action === 'fotos_subir_upload_inbox' ||
      action === 'fotos_subir_assign' ||
      action === 'fotos_direct_upload_assign' ||
      action === 'fotos_upload_visual_override' ||
      action === 'fotos_save_product_video' ||
      action === 'fotos_product_views' ||
      action === 'fotos_reorganize_from_sheets' ||
      action === 'fotos_photo_action' ||
      action === 'fotos_delete' ||
      action === 'fotos_subir_delete' ||
      action === 'fotos_sync_skus'
    ) {
      const isFotosPoll = (action === 'fotos_subir_list');
      const fotosRateBucket = isFotosPoll ? 'post_fotos_poll' : 'post_fotos_write';
      const fotosMaxHits = isFotosPoll ? 240 : (action === 'fotos_sync_skus' ? 30 : 60);
      const gate = authorizePrivateTokenOrPin_(e, body, {
        allowGuest: false,
        allowAdminPin: false,
        rateBucket: fotosRateBucket,
        maxHits: fotosMaxHits,
        windowSec: 60,
        keyByDevice: isFotosPoll
      });
      let shouldMintFreshToken = false;
      let mintTokenEmail = OWNER_FOTOS_EMAIL_;
      if (!gate.ok) {
        if (gate.rateLimited) {
          return jsonResponse_(rateLimitErrPayload);
        }
        const reqEmailNorm = String((body && (body.advisorEmail || body.email || body.correo)) || '').trim().toLowerCase().replace(/,/g, '.');
        const hasKeyFallback = Boolean(body && String(body.accessKey || '').trim() && reqEmailNorm && reqEmailNorm.indexOf('@') !== -1);
        if (!hasKeyFallback) {
          return jsonResponse_({ ok: false, authRequired: true, error: 'Sesión expirada. Ingresa tu contraseña.' });
        }
        const keyBucket = (isFotosPoll ? 'post_fotos_key_poll:' : 'post_fotos_key:') + reqEmailNorm;
        const keyMaxHits = isFotosPoll ? 120 : 20;
        if (!checkRateLimitSilent_(keyBucket, keyMaxHits, 60)) {
          return jsonResponse_(rateLimitErrPayload);
        }
        shouldMintFreshToken = true;
        mintTokenEmail = reqEmailNorm;
      }
      let fotosRes;
      if (action === 'fotos_subir_list') fotosRes = handleFotosSubirList_(body);
      else if (action === 'fotos_subir_upload_inbox') fotosRes = handleFotosSubirUploadInbox_(body);
      else if (action === 'fotos_subir_assign') fotosRes = handleFotosSubirAssign_(body);
      else if (action === 'fotos_direct_upload_assign') fotosRes = handleFotosDirectUploadAssign_(body);
      else if (action === 'fotos_upload_visual_override') fotosRes = handleFotosUploadVisualOverride_(body);
      else if (action === 'fotos_save_product_video') fotosRes = handleFotosSaveProductVideo_(body);
      else if (action === 'fotos_product_views') fotosRes = handleFotosProductViews_(body);
      else if (action === 'fotos_reorganize_from_sheets') fotosRes = handleFotosReorganizeFromSheets_(body);
      else if (action === 'fotos_sync_skus') fotosRes = handleFotosSyncSkus_(body);
      else if (action === 'fotos_photo_action') fotosRes = handleFotosPhotoAction_(body);
      else fotosRes = handleFotosDelete_(body);

      if (shouldMintFreshToken && fotosRes && fotosRes.ok) {
        try {
          fotosRes.renewedAuthToken = issueInvAuthToken_(mintTokenEmail || OWNER_FOTOS_EMAIL_, TAB_CUENTAS_ADMIN_);
        } catch (eMint) {}
      }
      return jsonResponse_(fotosRes);
    }
    if (action === 'inv_setup_accounts') {
      const gate = authorizePrivateTokenOrPin_(e, body, { allowGuest: false, requireAdmin: true, allowAdminPin: true, rateBucket: 'post_setup', maxHits: 10, windowSec: 60 });
      if (!gate.ok) return jsonResponse_(gate.rateLimited ? rateLimitErrPayload : { ok: false });
      return jsonResponse_(organizarCuentasYDescuentosEnHojas({ silentUi: true }));
    }

    if (!hasValidAdminPin_(body && body.pin)) {
      return jsonResponse_({ ok: false, error: 'PIN de administrador incorrecto o no configurado' });
    }

    if (action === 'upload_photo') {
      return jsonResponse_(handleUploadPhoto_(body));
    }
    if (action === 'save_product') {
      return jsonResponse_(handleSaveProduct_(body.product));
    }
    if (action === 'toggle_archive') {
      return jsonResponse_(handleToggleArchive_(body.productId, !!body.archived));
    }
    if (action === 'delete_product') {
      return jsonResponse_(handleDeleteProduct_(body.productId));
    }
    if (action === 'sync_drive') {
      return jsonResponse_(syncDriveFolderToSheet());
    }
    if (action === 'init_all') {
      return jsonResponse_(dejarTodoListoSinFotos({ silentUi: true }));
    }
    if (action === 'bulk_seed') {
      return jsonResponse_(handleBulkSeed_(body.products));
    }
    return jsonResponse_({ ok: false, error: 'Acción no reconocida: ' + action });
  } catch (err) {
    const errMsg = (err && err.message) ? err.message : String(err);
    if (isTransientLockTimeoutError_(errMsg)) {
      return jsonResponse_({
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando automáticamente...'
      });
    }
    if (parsedAction !== 'inv_log_event') {
      try {
        registrarEventoHistorial_(getSpreadsheet_(), {
          clasificacion: 'FALLO DE CÓDIGO',
          modulo: 'AppsScript · doPost (' + (parsedAction || 'sin_action') + ')',
          evento: 'EXCEPCIÓN NO CONTROLADA EN ENDPOINT POST',
          estado: '❌ ERROR',
          usuario: String((parsedBody && (parsedBody.advisorEmail || parsedBody.email)) || 'WebApp'),
          sucursal: String((parsedBody && (parsedBody.erpStore || parsedBody.sheetTab)) || ''),
          referencia: parsedAction || 'doPost',
          detalle: errMsg,
          analisis: analizarCausaFalloCodigo_(err, 'AppsScript · doPost', parsedAction)
        });
      } catch (eHistIgnore) {}
    }
    return jsonResponse_({ ok: false, error: errMsg });
  }
}

function isTransientLockTimeoutError_(errOrMsg) {
  const txt = String((errOrMsg && (errOrMsg.message || errOrMsg)) || '').trim();
  if (!txt) return false;
  return /obtener el candado ha expirado|Lock timeout|Timed out waiting for lock|waitLock/i.test(txt);
}

function acquireScriptLockSafe_(ms) {
  const lock = LockService.getScriptLock();
  const waitMs = Math.max(1000, Number(ms) || 15000);
  try {
    if (typeof lock.tryLock === 'function') {
      return { lock: lock, ok: !!lock.tryLock(waitMs) };
    }
    lock.waitLock(waitMs);
    return { lock: lock, ok: true };
  } catch (eLock) {
    return { lock: lock, ok: false, error: (eLock && eLock.message) ? eLock.message : String(eLock) };
  }
}

function escapeSheetPlainText_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  const s = String(v);
  if (!s) return '';
  return /^[=+\-@]/.test(s.replace(/^\s+/, '')) ? ("'" + s) : s;
}

function safeSheetCellText_(raw, maxLen) {
  let s = String(raw === null || raw === undefined ? '' : raw).replace(/[\r\n\t]+/g, ' ').trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen).trim();
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function resolveAdvisorSubidaUploadTarget_(ss, rootFolder, ctx) {
  // Estructura nube dentro de SUBIDA DE FOTOS: <PROVEEDOR>/ y, con >1 foto o video, <SKU - NOMBRE>/ conservando la foto original.
  const out = { folder: rootFolder, fileName: ctx.defaultFileName, providerFolderName: '', productFolderName: '', copiedOriginal: false };
  try {
    const body = ctx.body || {};
    const cleanName = function (v) { return String(v || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); };
    const meta = (typeof lookupInvMetaFast_ === 'function') ? (lookupInvMetaFast_(ss, ctx.skuUpper) || {}) : {};
    const prov = cleanName(meta.proveedor || body.proveedor).toUpperCase();
    let parent = rootFolder;
    if (prov && typeof rootFolder.getFolders === 'function' && typeof rootFolder.createFolder === 'function') {
      let provFld = null;
      try {
        const pit = rootFolder.getFolders();
        while (pit && pit.hasNext()) {
          const pf = pit.next();
          if (!pf || (pf.isTrashed && pf.isTrashed())) continue;
          if (String(pf.getName() || '').trim().toUpperCase() === prov) { provFld = pf; break; }
        }
      } catch (eProvScan) {}
      if (!provFld) provFld = rootFolder.createFolder(prov);
      if (provFld) {
        ensurePublicSharingItem_(provFld);
        parent = provFld;
        out.providerFolderName = prov;
        out.folder = provFld;
      }
    }

    const safeSkuUp = String(ctx.safeSku || '').toUpperCase();
    const siblingPhotos = [];
    try {
      if (safeSkuUp && typeof parent.getFiles === 'function') {
        const fit = parent.getFiles();
        let scanned = 0;
        while (fit && fit.hasNext() && scanned < 600) {
          scanned++;
          const sf = fit.next();
          if (!sf || (sf.isTrashed && sf.isTrashed())) continue;
          const nmUp = String(sf.getName() || '').trim().toUpperCase();
          if (nmUp.indexOf(safeSkuUp) === 0 && !/[A-Z0-9]/.test(nmUp.charAt(safeSkuUp.length) || ' ')) siblingPhotos.push(sf);
        }
      }
    } catch (eSibScan) {}

    let origId = '';
    const rawExisting = String(body.existingPhotoUrl || '').trim();
    if (rawExisting && typeof extractDriveFileIdFromCell_ === 'function') origId = extractDriveFileIdFromCell_(rawExisting) || '';
    if (!origId && typeof readHoja1OriginalPhotoIdForSku_ === 'function') origId = readHoja1OriginalPhotoIdForSku_(ss, ctx.skuUpper) || '';
    if (origId && isForbiddenProjectBFolderId_(origId)) origId = '';

    const isMulti = !!(body.isMultiPhoto || Number(body.totalBatchCount) > 1 || body.hasVideo);
    const prodName = meta.nombre || ctx.productName || '';
    let prodFld = null;
    if (typeof resolveOrCreateProductSubfolder_ === 'function') {
      const needProduct = isMulti || !!origId || siblingPhotos.length > 0;
      prodFld = resolveOrCreateProductSubfolder_(parent, ctx.skuUpper, prodName, needProduct);
    }
    if (!prodFld) return out;

    ensurePublicSharingItem_(prodFld);
    out.folder = prodFld;
    out.productFolderName = String(prodFld.getName() || '');
    const taken = {};
    try {
      const tit = prodFld.getFiles();
      while (tit && tit.hasNext()) {
        const tf = tit.next();
        if (tf && !(tf.isTrashed && tf.isTrashed())) taken[String(tf.getName() || '').trim().toUpperCase()] = true;
      }
    } catch (eTaken) {}

    if (origId && typeof copyOriginalPhotoIntoProductFolder_ === 'function') {
      const cp = copyOriginalPhotoIntoProductFolder_(prodFld, origId, '', { skipFileForbiddenCheck: true });
      if (cp && cp.copied) out.copiedOriginal = true;
    }
    for (let si = 0; si < siblingPhotos.length; si++) {
      try {
        const sn = String(siblingPhotos[si].getName() || '').trim();
        if (!sn || taken[sn.toUpperCase()]) continue;
        const sc = siblingPhotos[si].makeCopy(sn, prodFld);
        ensurePublicSharingItem_(sc);
        taken[sn.toUpperCase()] = true;
        out.copiedOriginal = true;
      } catch (eSibCopy) {}
    }
    // Re-leer nombres tomados (incluye la foto original copiada) para no sobrescribir ni duplicar nombres
    try {
      const tit2 = prodFld.getFiles();
      while (tit2 && tit2.hasNext()) {
        const tf2 = tit2.next();
        if (tf2 && !(tf2.isTrashed && tf2.isTrashed())) taken[String(tf2.getName() || '').trim().toUpperCase()] = true;
      }
    } catch (eTaken2) {}

    let cand = String(ctx.defaultFileName || '');
    if (isMulti && ctx.providedOrigName && !taken[String(ctx.providedOrigName).toUpperCase()]) {
      cand = ctx.providedOrigName;
    } else if (!cand || taken[cand.toUpperCase()]) {
      let seq = 2;
      cand = ctx.safeSku + '_' + seq + '.' + ctx.ext;
      while (taken[cand.toUpperCase()] && seq < 500) {
        seq++;
        cand = ctx.safeSku + '_' + seq + '.' + ctx.ext;
      }
    }
    out.fileName = cand;
  } catch (eStruct) {}
  return out;
}

function handleInvUploadProductPhoto_(body) {
  try {
    const ss = getSpreadsheet_();
    const erpMeta = readErpAdvisorsFromPlantilla_(ss);
    const authCheck = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, body || {});
    if (!authCheck.ok) {
      return authCheck;
    }
    const verifiedUser = authCheck.advisor;
    const isGuestUploader = isGuestReadOnlyUser_(verifiedUser);
    if (isGuestUploader) {
      return {
        ok: false,
        forbidden: true,
        error: 'Las cuentas de invitado son de solo lectura y no pueden subir fotografías.'
      };
    }
    const canUploadPhoto = (typeof userHasEffectivePerm_ === 'function')
      ? userHasEffectivePerm_(verifiedUser, 'subirFoto')
      : !(verifiedUser && verifiedUser.adminPermissions && verifiedUser.adminPermissions.subirFoto === false);
    if (!canUploadPhoto) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado el permiso PUEDE_SUBIR_FOTO.'
      };
    }

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    const productName = String((body && body.productName) || skuUpper).trim();
    if (!skuUpper) {
      return { ok: false, error: 'SKU inválido para asociar la fotografía.' };
    }

    const dataUrl = String((body && body.dataUrl) || '').trim();
    const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
    if (!m) {
      return { ok: false, error: 'Formato de imagen inválido.' };
    }

    const ahoraStr = formatCancunNow_();
    const uploaderName = verifiedUser.nombre || verifiedUser.correo;
    const roleStore = [verifiedUser.puesto || (verifiedUser.isAdmin ? 'ADMINISTRADOR' : 'ASESOR'), verifiedUser.erpStore || verifiedUser.sheetTab || '']
      .filter(Boolean)
      .join(' · ');

    const mime = m[1];
    const base64Body = String(m[2] || '').replace(/\s+/g, '');
    const isVisualAsset = /^V(?:COV|FAB|WOD):/i.test(skuUpper);
    const ext = mime.indexOf('webp') !== -1 ? 'webp' : (mime.indexOf('png') !== -1 ? 'png' : 'jpg');
    const safeSku = skuUpper.replace(/[^A-Z0-9_-]/g, '');
    const safeProdRaw = productName.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    const safeProdClean = (safeSku && safeProdRaw.toUpperCase().indexOf(safeSku) === 0)
      ? safeProdRaw.slice(safeSku.length).replace(/^[\s\-–—_]+/, '').trim()
      : safeProdRaw;
    const safeProd = safeProdClean.slice(0, 80);
    const providedOrigName = String((body && body.fileName) || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    const canonicalProductFileName = safeSku + '.' + ext; // asesores: nombre = SKU
    let fileName = isVisualAsset && providedOrigName
      ? (/\.[a-z0-9]{2,5}$/i.test(providedOrigName) ? providedOrigName : (providedOrigName + '.' + ext))
      : canonicalProductFileName;

    const bytes = Utilities.base64Decode(base64Body);
    let blob = Utilities.newBlob(bytes, mime, fileName);

    let uploaded = null;
    let usedFolderId = isVisualAsset ? FOTOS_NUEVAS_CARGADO_FOLDER_ID_ : SUBIDA_DE_FOTOS_FOLDER_ID_;
    let savedFolderId = '';
    let advisorTarget = null;
    // Fotos de asesores (no visuales) -> SUBIDA DE FOTOS (con respaldo RENDER / FOTOS NUEVAS CARGADO si no es accesible)
    const primaryFolderCandidates = isVisualAsset
      ? [FOTOS_NUEVAS_CARGADO_FOLDER_ID_]
      : [SUBIDA_DE_FOTOS_FOLDER_ID_, RENDER_FOTOS_ASESORES_FOLDER_ID_, FOTOS_NUEVAS_CARGADO_FOLDER_ID_];
    for (let fi = 0; fi < primaryFolderCandidates.length && !uploaded; fi++) {
      try {
        const targetFolder = DriveApp.getFolderById(primaryFolderCandidates[fi]);
        ensurePublicSharingItem_(targetFolder);
        let saveFolder = targetFolder;
        let saveBlob = blob;
        let structured = null;
        if (!isVisualAsset && primaryFolderCandidates[fi] === SUBIDA_DE_FOTOS_FOLDER_ID_) {
          structured = resolveAdvisorSubidaUploadTarget_(ss, targetFolder, {
            body: body,
            skuUpper: skuUpper,
            safeSku: safeSku,
            ext: ext,
            productName: productName,
            providedOrigName: providedOrigName,
            defaultFileName: fileName
          });
          if (structured && structured.folder) saveFolder = structured.folder;
          if (structured && structured.fileName && structured.fileName !== fileName) {
            saveBlob = Utilities.newBlob(bytes, mime, structured.fileName);
          }
        }
        uploaded = saveFolder.createFile(saveBlob);
        usedFolderId = targetFolder.getId();
        savedFolderId = saveFolder.getId();
        if (structured) {
          advisorTarget = structured;
          if (structured.fileName) fileName = structured.fileName;
        }
      } catch (ePrimaryFolder) {}
    }
    if (!uploaded) {
      try {
        const projFolder = DriveApp.getFolderById(PRESENTACION_DISENO_FOLDER_ID_);
        const subIt = projFolder.getFoldersByName(TAB_FOTOS_NUEVAS_CARGADO_);
        const fallbackFolder = subIt.hasNext() ? subIt.next() : projFolder.createFolder(TAB_FOTOS_NUEVAS_CARGADO_);
        ensurePublicSharingItem_(fallbackFolder);
        uploaded = fallbackFolder.createFile(blob);
        usedFolderId = fallbackFolder.getId();
        savedFolderId = usedFolderId;
      } catch (eSecondaryFolder) {
        uploaded = DriveApp.createFile(blob);
      }
    }
    const usedFolderLabel = (usedFolderId === SUBIDA_DE_FOTOS_FOLDER_ID_)
      ? 'SUBIDA DE FOTOS'
      : ((usedFolderId === RENDER_FOTOS_ASESORES_FOLDER_ID_) ? 'RENDER' : 'FOTOS NUEVAS CARGADO');
    try {
      uploaded.setDescription(
        'SKU: ' + skuUpper +
        ' | Producto: ' + productName +
        ' | Subió: ' + uploaderName + ' (' + roleStore + ' · ' + verifiedUser.correo + ')' +
        ' | Fecha: ' + ahoraStr
      );
    } catch (eDesc) {}
    ensurePublicSharingItem_(uploaded);
    const fileId = uploaded.getId();
    const downloadUrl = 'https://drive.google.com/uc?export=download&id=' + fileId;
    const driveViewUrl = 'https://drive.google.com/file/d/' + fileId + '/view?usp=sharing';
    const folderUrl = 'https://drive.google.com/drive/folders/' + (savedFolderId || usedFolderId);

    // Organizar copia automáticamente en la carpeta de categoría correspondiente (excepto Portadas/Telas/Maderas que van en 1 sola carpeta sin duplicarse)
    let categoryFolderId = '';
    let categoryFolderName = '';
    let resolvedDestMeta = null;
    let catCopyFile = null;
    let catRaw = String((body && body.categoria) || '').trim();
    let tipoRaw = String((body && body.tipo) || '').trim();
    let nomLookup = productName;
    const skipCategoryCopy = !!(body && body.skipCategoryCopy) || isVisualAsset;
    if (!skipCategoryCopy) {
      try {
        const reqCatId = String((body && body.targetCategoryFolderId) || '').trim();
        const explicitDestMeta = (reqCatId && !isForbiddenProjectBFolderId_(reqCatId))
          ? (CATEGORIAS_DEST_FOLDERS_.find((f) => f.id === reqCatId) || null)
          : null;
        let destMeta = explicitDestMeta;
        if (!destMeta) {
          if (!catRaw && !tipoRaw) {
            const invFast = lookupInvMetaFast_(ss, skuUpper);
            if (invFast) {
              tipoRaw = invFast.tipo || tipoRaw;
              nomLookup = invFast.nombre || nomLookup;
              catRaw = invFast.categoria || catRaw;
            }
          }
          destMeta = resolveCategoryDestFolderForProduct_(catRaw, tipoRaw, nomLookup);
        }
        resolvedDestMeta = destMeta;
        if (destMeta && destMeta.id && destMeta.id !== usedFolderId) {
          const catFolder = DriveApp.getFolderById(destMeta.id);
          let catTrashed = !!(catFolder && typeof catFolder.isTrashed === 'function' && catFolder.isTrashed());
          if (!catTrashed && catFolder && typeof catFolder.getParents === 'function') {
            try {
              const pIt = catFolder.getParents();
              if (pIt && pIt.hasNext()) {
                const pFld = pIt.next();
                if (pFld && typeof pFld.isTrashed === 'function' && pFld.isTrashed()) catTrashed = true;
              }
            } catch (eCatParent) {}
          }
          if (catFolder && !catTrashed) {
            ensurePublicSharingItem_(catFolder);
            const catCopy = uploaded.makeCopy(fileName, catFolder);
            ensurePublicSharingItem_(catCopy);
            catCopyFile = catCopy;
            categoryFolderId = destMeta.id;
            categoryFolderName = destMeta.name;
          }
        }
      } catch (eCatCopy) {}
    }

    // Espejo aditivo no destructivo (makeCopy) hacia Proyecto B (FOTOS MUEBLES / ACESSORIOS / TELAS / MADERAS)
    let projectBMirror = null;
    try {
      if (typeof mirrorFileToProjectBOdoo_ === 'function') {
        const mirrorKind = /^VFAB:/i.test(skuUpper)
          ? 'fabric'
          : (/^VWOD:/i.test(skuUpper) ? 'wood' : (/^VCOV:/i.test(skuUpper) ? 'cover' : 'auto'));
        const mirrorSourceFile = (catCopyFile && typeof catCopyFile.makeCopy === 'function') ? catCopyFile : uploaded;
        projectBMirror = mirrorFileToProjectBOdoo_(mirrorSourceFile, {
          mirrorType: mirrorKind,
          sku: skuUpper,
          categoryKey: (resolvedDestMeta && resolvedDestMeta.key) || '',
          categoria: catRaw,
          tipo: tipoRaw,
          nombre: nomLookup || productName,
          fileName: fileName
        });
      }
    } catch (eMirrorInv) {
      projectBMirror = { ok: false, mirrored: false, reason: 'mirror_error' };
    }

    // NO se inserta ni coloca la fotografía en el documento de Google Sheets ("FOTOS NUEVAS CARGADO");
    // únicamente queda alojada como archivo descargable en la carpeta de Google Drive correspondiente
    // ("RENDER" para fotos de asesores o "FOTOS NUEVAS CARGADO" para telas/maderas/portadas),
    // organizada en su carpeta de categoría de Proyecto A y replicada por copia aditiva a Proyecto B.
    registrarEventoHistorial_(ss, {
      clasificacion: 'MOVIMIENTO',
      modulo: 'AppsScript · Drive ' + usedFolderLabel,
      evento: 'ARCHIVO DE FOTO GUARDADO EN DRIVE PARA DESCARGA',
      estado: '✅ OK',
      usuario: uploaderName + ' (' + verifiedUser.correo + ')',
      sucursal: roleStore,
      referencia: skuUpper + ' · ' + productName,
      detalle: 'Archivo descargable guardado en carpeta Drive "' + usedFolderLabel + '"' +
        (advisorTarget && advisorTarget.providerFolderName ? (' · Proveedor: "' + advisorTarget.providerFolderName + '"') : '') +
        (advisorTarget && advisorTarget.productFolderName ? (' · Carpeta de producto: "' + advisorTarget.productFolderName + '"' + (advisorTarget.copiedOriginal ? ' (foto original conservada)' : '')) : '') +
        (categoryFolderName ? (' y clasificado en "' + categoryFolderName + '"') : '') +
        (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') +
        ' (' + fileName + ') · Descarga: ' + downloadUrl,
      analisis: 'Sin colocar en el documento Google Sheets ni reemplazar Columna F de INVENTARIO_EN_VIVO. Carpeta: ' + folderUrl
    });

    return {
      ok: true,
      driveOnly: true,
      sku: skuUpper,
      productName: productName,
      fileId: fileId,
      fileName: fileName,
      downloadUrl: downloadUrl,
      url: downloadUrl,
      driveUrl: driveViewUrl,
      folderUrl: folderUrl,
      driveFolderLabel: usedFolderLabel,
      providerFolderName: (advisorTarget && advisorTarget.providerFolderName) || '',
      productFolderName: (advisorTarget && advisorTarget.productFolderName) || '',
      categoryFolderId: categoryFolderId,
      categoryFolderName: categoryFolderName,
      projectBMirror: projectBMirror,
      uploadedBy: uploaderName,
      timestamp: ahoraStr
    };
  } catch (errUp) {
    try {
      registrarEventoHistorial_(getSpreadsheet_(), {
        clasificacion: 'FALLO DE CÓDIGO',
        modulo: 'AppsScript · handleInvUploadProductPhoto_',
        evento: 'ERROR AL SUBIR FOTOGRAFÍA A DRIVE',
        estado: '❌ ERROR',
        usuario: String((body && (body.advisorName || body.advisorEmail)) || ''),
        sucursal: String((body && body.sheetTab) || ''),
        referencia: String((body && body.sku) || '') + ' · ' + String((body && body.productName) || ''),
        detalle: (errUp && errUp.message) ? errUp.message : String(errUp),
        analisis: analizarCausaFalloCodigo_(errUp, 'AppsScript · handleInvUploadProductPhoto_', 'inv_upload_product_photo')
      });
    } catch (eLog) {}
    return {
      ok: false,
      error: (errUp && errUp.message) ? errUp.message : String(errUp)
    };
  }
}

function verifyExclusiveKevinOwner_(ss, body) {
  const authCheck = resolveAuthenticatedAdvisor_(ss || null, [], body || {});
  if (!authCheck || !authCheck.ok || !authCheck.advisor) {
    return {
      ok: false,
      authRequired: true,
      error: (authCheck && authCheck.error) || 'Sesión requerida. Inicia sesión con kevin.reyna@grupoanipa.com.'
    };
  }
  const emailNorm = String(authCheck.advisor.correo || '').trim().toLowerCase().replace(/,/g, '.');
  const perms = authCheck.advisor.adminPermissions || null;
  const isPermittedAdmin = Boolean(authCheck.advisor.isAdmin && perms && perms.fotosApp === true);
  if (emailNorm !== OWNER_FOTOS_EMAIL_ && !isPermittedAdmin) {
    return {
      ok: false,
      forbidden: true,
      error: 'Acceso exclusivo denegado: este módulo está autorizado únicamente para ' + OWNER_FOTOS_EMAIL_ + ' o administradores con VER_FOTOS_APP = SI.'
    };
  }
  if (emailNorm === OWNER_FOTOS_EMAIL_ && perms && perms.fotosApp === false) {
    return {
      ok: false,
      forbidden: true,
      error: 'El permiso VER_FOTOS_APP está desactivado para tu cuenta en CUENTAS ADMINISTRATIVAS.'
    };
  }
  return { ok: true, advisor: authCheck.advisor };
}

function resolveCategoryDestFolderForProduct_(categoriaRaw, tipoRaw, nombreRaw) {
  const cat = normPlainFotoCat_(categoriaRaw);
  const tp = normPlainFotoCat_(tipoRaw);
  const nom = normPlainFotoCat_(nombreRaw);
  const nomHead = nom.split(/\b(?:INCLUYE|INCL|CON\s+\d|CON\s+MESAS?\b|CON\s+SILLAS?\b|C\/\s*FUNDAS)\b/)[0].trim();
  const tpNom = (tp + ' ' + nom).trim();
  const text = (tpNom + ' ' + cat).trim();
  const byKey = (k) => CATEGORIAS_DEST_FOLDERS_.find((f) => f.key === k) || CATEGORIAS_DEST_FOLDERS_[CATEGORIAS_DEST_FOLDERS_.length - 1];

  if (/\bFUTON|\bFUTTON|SOFA\s*CAMAS?|\bSALA\s+ASHA\b/.test(text)) return byKey('SOFA_CAMA');
  if (/MESA\s+LATERAL|MESA\s+AUXILIAR/.test(tpNom) || (cat.indexOf('MESAS DE CENTRO') !== -1 && /\bLATERAL(?:ES)?\b|\bAUXILIAR(?:ES)?\b/.test(tpNom))) {
    return byKey('MESA_LATERAL');
  }
  if (/MESA\s+DE\s+CENTRO|MESA\s+CENTRO|MESA\s+CENTRAL|MESA\s+NIDO/.test(tpNom) || cat === 'MESAS DE CENTRO & LATERALES') {
    return byKey('MESA_CENTRO');
  }
  const isModularSalaModule =
    /\b(SIN\s+BRAZOS?|BRAZO\s+(?:DER(?:ECHO)?|IZQ(?:UIERDO)?)|MODULO\s+CENTRAL|ESQUINERO|CHAISE|LOVE\s*SEAT|MODULAR)\b/.test(tpNom) ||
    (cat === 'SALAS & SOFAS' && /\bSILLON(?:ES)?\b/.test(tpNom) && /\b(DER(?:ECHO)?|IZQ(?:UIERDO)?|SIN\s+BRAZOS?|CENTRAL|MODULO)\b/.test(tpNom));
  if (isModularSalaModule) {
    return byKey('SALAS');
  }
  if (/\bSILLAS?\b/.test(nomHead) && !/\b(SILLON(?:ES)?|MESAS?|COLGANTES?|COLUMPIOS?)\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
    return byKey('COMEDORES');
  }
  if (/\b(SILLON(?:ES)?|POLTRONA|RECLINABLE|BUTACA)\b/.test(nomHead) && !/\bSILLAS?\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
    return byKey('SILLONES');
  }
  if (/\bSILLON|\bPOLTRONA|\bRECLINABLE|\bTABURETE|\bOTTOMAN|\bPUFF\b/.test(tpNom)) {
    return byKey('SILLONES');
  }
  if (cat === 'SALAS & SOFAS' || /\bSALA\b|\bMODULAR\b|LOVE\s*SEAT|\bCHAISE\b|\bESQUINERO\b|\bSOFA\b/.test(tpNom)) {
    return byKey('SALAS');
  }
  if (
    cat === 'OFICINA' ||
    cat === 'EXTERIOR & TERRAZA' ||
    /\bOFICINA|\bOPERATIV[AO]|\bEJECUTIV[AO]|\bSECRETARIAL|\bESCRITORIO|\bCAMASTRO/.test(tpNom)
  ) {
    return byKey('AUXILIARES');
  }
  if (cat === 'COMEDORES' || /\bCOMEDOR|MESA\s+DE\s+COMEDOR|\bSILLA\b|\bBANCO\b|\bBANCA\b/.test(tpNom)) {
    return byKey('COMEDORES');
  }
  if (cat === 'RECAMARAS' || /\bCAMA\b|\bCABECERA|\bCOLCHON|\bBURO\b|\bCOMODA\b|\bCAJONERA|\bTOCADOR|PIE\s+DE\s+CAMA/.test(tpNom)) {
    return byKey('RECAMARAS');
  }
  if (
    cat === 'ACCESORIOS DECORATIVOS' ||
    cat === 'COJINES & TEXTILES' ||
    cat === 'ESPEJOS & ARTE' ||
    cat === 'ILUMINACION' ||
    /\bESPEJO|\bCUADRO|\bLAMPARA|\bCOJIN|\bFUNDA|\bPLANTA|\bFOLLAJE|\bFLORERO|\bJARRON|\bCHAROLA|\bTAPETE|\bVELA\b|\bFIGURA|\bACCESORIO/.test(tpNom)
  ) {
    return byKey('ACCESORIOS');
  }
  if (
    cat === 'BUFETERAS & CREDENZAS' ||
    cat === 'COMPLEMENTOS' ||
    /\bCREDENZA|\bBUFETERA|\bLIBRERO|MUEBLE\s+PARA\s+TV|MESA\s+DE\s+TV|\bBAR\b|\bCONSOLA|\bAUXILIAR/.test(tpNom)
  ) {
    return byKey('AUXILIARES');
  }
  return byKey('INTERIOR');
}

function getProjectBMirrorTargets_() {
  if (typeof PROJECT_B_MIRROR_TARGETS_ !== 'undefined' && PROJECT_B_MIRROR_TARGETS_) {
    return PROJECT_B_MIRROR_TARGETS_;
  }
  return {
    COMEDORES:    { id: '1VoSgmvzR0NlUAVCb8ggpfF651EwmmCWU', name: 'FOTOS MUEBLES / FOTOS COMEDORES', type: 'mueble' },
    AUXILIARES:   { id: '1cfjnmXl7yAtHhb9fHuUx8O6lbSN8bvt3', name: 'FOTOS MUEBLES / FOTOS DE AUXILIARES', type: 'mueble' },
    MESA_CENTRO:  { id: '1s9LoNLrpvYk9h7xba-0kOkf6LPPiEcsW', name: 'FOTOS MUEBLES / FOTOS MESA DE CENTRO', type: 'mueble' },
    MESA_LATERAL: { id: '1AW93jhocmw3ZvBioQnTHWzJzzNvVUoHF', name: 'FOTOS MUEBLES / FOTOS MESA LATERALES', type: 'mueble' },
    RECAMARAS:    { id: '1rUIaaV2oqVRer7057EjX-KLFzDm3hFLF', name: 'FOTOS MUEBLES / FOTOS RECAMARAS', type: 'mueble' },
    SALAS:        { id: '1djnS7Gh0jm7CjSmnd6Eu-JUGnlIPFwHx', name: 'FOTOS MUEBLES / FOTOS SALAS', type: 'mueble' },
    SILLONES:     { id: '1F6El_dknoBfzhfnIlfXJukF2J1FCSraB', name: 'FOTOS MUEBLES / FOTOS SILLONES', type: 'mueble' },
    SOFA_CAMA:    { id: '1Rg3I83w00jRAKrZ4JpwtsIK6Ziceu3qC', name: 'FOTOS MUEBLES / FOTOS SOFÁ CAMA Y FUTTONES', type: 'mueble' },
    ACCESORIOS:   { id: '1e8mUJSoaHGvFDTZJemzDOhOdYSRl-v0Q', name: 'FOTOS ACCESORIOS Y ESPEJOS / ACESSORIOS', type: 'accesorio' },
    INTERIOR:     { id: '1x-dyti3xwfJoUZN2eHpqQf-hbvGl_GG6', name: 'fotos odoo / REVISAR', type: 'revisar' },
    TELAS:        { id: '1JKJPXcnPFPeoUOo_mBIUyl_KXM0Fn3Ul', name: 'FOTOS TELAS / TELAS', type: 'tela' },
    MADERAS:      { id: '1Jq2u1A6-xKi1YigUYSIzLauUww_RJ5Lx', name: 'FOTOS TELAS / MADERAS', type: 'madera' }
  };
}

function isAuthorizedProjectBMirrorTargetId_(folderId) {
  const fid = String(folderId || '').trim();
  if (!fid) return false;
  const targets = getProjectBMirrorTargets_();
  const keys = Object.keys(targets);
  for (let i = 0; i < keys.length; i++) {
    if (targets[keys[i]] && targets[keys[i]].id === fid) return true;
  }
  return false;
}

function isProjectBMirrorEnabled_() {
  try {
    if (typeof PropertiesService === 'undefined' || !PropertiesService || typeof PropertiesService.getScriptProperties !== 'function') {
      return true;
    }
    const raw = PropertiesService.getScriptProperties().getProperty('ENABLE_PROJECT_B_MIRROR_V1');
    if (raw === null || raw === undefined || String(raw).trim() === '') return true;
    const norm = String(raw).trim().toLowerCase();
    if (norm === 'false' || norm === '0' || norm === 'off' || norm === 'no' || norm === 'disabled') {
      return false;
    }
    return true;
  } catch (eProp) {
    return true;
  }
}

function resolveProjectBMirrorTarget_(opts) {
  const o = opts || {};
  const targets = getProjectBMirrorTargets_();
  const normFn = (typeof normPlainFotoCat_ === 'function')
    ? normPlainFotoCat_
    : function (s) {
        return String(s || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toUpperCase()
          .replace(/\s+/g, ' ')
          .trim();
      };

  const mirrorType = String(o.mirrorType || o.kind || '').trim().toLowerCase();
  const skuUpper = String(o.sku || o.overrideKey || '').trim().toUpperCase();
  const rawCatKey = String(o.categoryKey || '').trim().toUpperCase();
  const normCat = normFn(o.categoria || o.rama || '');
  const normTipo = normFn(o.tipo || '');
  const normNombre = normFn(o.nombre || o.productName || o.label || '');
  const normFileName = normFn(o.fileName || '');
  const sourceFolderId = String(o.sourceFolderId || '').trim();

  if (
    mirrorType === 'cover' ||
    mirrorType === 'portada' ||
    mirrorType === 'visual_cover' ||
    /^VCOV:/i.test(skuUpper)
  ) {
    return { skipped: true, reason: 'cover_only_project_a' };
  }

  if (
    mirrorType === 'fabric' ||
    mirrorType === 'tela' ||
    mirrorType === 'telas' ||
    mirrorType === 'fabric_swatch' ||
    /^VFAB:/i.test(skuUpper) ||
    sourceFolderId === targets.TELAS.id ||
    normCat === 'TELAS' ||
    normCat === 'TELA' ||
    normCat === 'FABRIC' ||
    normTipo === 'TELA' ||
    normTipo === 'TELAS' ||
    normTipo === 'TAPIZ'
  ) {
    return Object.assign({ skipped: false, key: 'TELAS' }, targets.TELAS);
  }

  if (
    mirrorType === 'wood' ||
    mirrorType === 'madera' ||
    mirrorType === 'maderas' ||
    mirrorType === 'acabado' ||
    mirrorType === 'acabados' ||
    mirrorType === 'wood_swatch' ||
    /^VWOD:/i.test(skuUpper) ||
    sourceFolderId === targets.MADERAS.id ||
    normCat === 'MADERAS' ||
    normCat === 'MADERA' ||
    normCat === 'ACABADOS' ||
    normCat === 'ACABADO' ||
    normCat === 'WOOD' ||
    normTipo === 'MADERA' ||
    normTipo === 'MADERAS' ||
    normTipo === 'ACABADO' ||
    normTipo === 'ACABADOS' ||
    normTipo === 'BARNIZ' ||
    normTipo === 'LACA'
  ) {
    return Object.assign({ skipped: false, key: 'MADERAS' }, targets.MADERAS);
  }

  if (
    normCat === 'LAMPARAS' ||
    normCat === 'ILUMINACION' ||
    normCat === 'ESPEJOS & ARTE' ||
    normCat === 'ACCESORIOS DECORATIVOS' ||
    normCat === 'COJINES DECORATIVOS' ||
    normCat === 'COJINES & TEXTILES' ||
    normTipo === 'LAMPARA' ||
    normTipo === 'ESPEJO' ||
    normTipo === 'COJIN' ||
    normTipo === 'CUADRO' ||
    normTipo === 'TAPETE' ||
    /^LAMPARAS?\b|^ESPEJOS?\b|^COJINES?\b|^CUADROS?\b|^TAPETES?\b|^FLOREROS?\b|^JARRON(?:ES)?\b/.test(normNombre)
  ) {
    return Object.assign({ skipped: false, key: 'ACCESORIOS' }, targets.ACCESORIOS);
  }

  const isFurnitureKey = function (k) {
    return !!(k && k !== 'TELAS' && k !== 'MADERAS' && Object.prototype.hasOwnProperty.call(targets, k));
  };

  let resolvedKey = '';
  if (isFurnitureKey(rawCatKey) && rawCatKey !== 'INTERIOR') {
    resolvedKey = rawCatKey;
  } else if (typeof resolveCategoryDestFolderForProduct_ === 'function') {
    const destMeta = resolveCategoryDestFolderForProduct_(o.categoria || o.rama || '', o.tipo || '', o.nombre || o.productName || o.label || o.fileName || '');
    if (destMeta && destMeta.key && isFurnitureKey(destMeta.key)) {
      resolvedKey = destMeta.key;
    }
  }

  if (!resolvedKey || resolvedKey === 'INTERIOR') {
    const combinedText = (normCat + ' ' + normTipo + ' ' + normNombre + ' ' + normFileName).trim();
    const hasFurnitureWord = /\b(SALA|SOFA|SILLON|SILLA|MESA|COMEDOR|CAMA|CABECERA|BURO|COMODA|CAJONERA|TOCADOR|CREDENZA|BUFETERA|LIBRERO|CONSOLA|ESCRITORIO|CAMASTRO|FUTON|FUTTON|BANCO|BANCA|TABURETE|OTTOMAN|PUFF|ESPEJO|LAMPARA|CUADRO|COJIN|TAPETE|FLORERO|JARRON|CHAROLA|ACCESORIO|MUEBLE)\b/.test(combinedText);

    if (!hasFurnitureWord && /^(?:TELA|TELAS|TAPIZ|SWATCH\s+TELA)\b/.test(normNombre || normFileName)) {
      return Object.assign({ skipped: false, key: 'TELAS' }, targets.TELAS);
    }
    if (!hasFurnitureWord && /^(?:MADERA|MADERAS|ACABADO|ACABADOS|LACA|BARNIZ|CHAPA|ENCINO|PAROTA|NOGAL|TZALAM|ROBLE)\b/.test(normNombre || normFileName)) {
      return Object.assign({ skipped: false, key: 'MADERAS' }, targets.MADERAS);
    }

    if (normCat === 'MESAS DE SALA' || /\bMESAS?\s+DE\s+SALA\b/.test(normCat)) {
      resolvedKey = /\bLATERAL(?:ES)?\b|\bAUXILIAR(?:ES)?\b/.test(combinedText) ? 'MESA_LATERAL' : 'MESA_CENTRO';
    } else if (/\b(COJINES|BLANCOS|CUADROS|LAMPARAS|ESPEJOS|ACCESORIOS|UTENSILIOS\s+COMEDOR|DECORATIV[OA]S?)\b/.test(normCat)) {
      resolvedKey = 'ACCESORIOS';
    } else if (/\bSALAS?\b/.test(normCat)) {
      resolvedKey = 'SALAS';
    } else if (/\bSILLONES?\b/.test(normCat)) {
      resolvedKey = 'SILLONES';
    } else if (/\bSOFA\s*CAMAS?|\bFUTO?TON/.test(normCat)) {
      resolvedKey = 'SOFA_CAMA';
    } else if (/\bCOMEDORES?\b/.test(normCat)) {
      resolvedKey = 'COMEDORES';
    } else if (/\bRECAMARAS?\b/.test(normCat)) {
      resolvedKey = 'RECAMARAS';
    } else if (/\bAUXILIARES?\b|\bEXTERIOR\b|\bOFICINA\b/.test(normCat)) {
      resolvedKey = 'AUXILIARES';
    }
  }

  const finalKey = isFurnitureKey(resolvedKey) ? resolvedKey : 'INTERIOR';
  return Object.assign({ skipped: false, key: finalKey }, targets[finalKey]);
}

function hasDuplicateFileNameInFolder_(destFolder, copyName) {
  const cleanName = String(copyName || '').trim();
  if (!destFolder || !cleanName) return { exists: false };
  const targetLower = cleanName.toLowerCase();
  try {
    if (typeof destFolder.getFilesByName === 'function') {
      const candidates = [cleanName];
      const upperName = cleanName.toUpperCase();
      if (upperName !== cleanName) candidates.push(upperName);
      for (let i = 0; i < candidates.length; i++) {
        const it = destFolder.getFilesByName(candidates[i]);
        while (it && it.hasNext()) {
          const f = it.next();
          if (!f) continue;
          if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
          const fn = String((f.getName && f.getName()) || '').trim();
          if (fn && fn.toLowerCase() === targetLower) {
            return {
              exists: true,
              existingFileId: (f.getId && f.getId()) || '',
              existingFileName: fn
            };
          }
        }
      }
      return { exists: false };
    }
    if (typeof destFolder.getFiles === 'function') {
      const itAll = destFolder.getFiles();
      while (itAll && itAll.hasNext()) {
        const f = itAll.next();
        if (!f) continue;
        if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
        const fn = String((f.getName && f.getName()) || '').trim();
        if (fn && fn.toLowerCase() === targetLower) {
          return {
            exists: true,
            existingFileId: (f.getId && f.getId()) || '',
            existingFileName: fn
          };
        }
      }
    }
  } catch (eDup) {}
  return { exists: false };
}

function mirrorFileToProjectBOdoo_(srcFile, opts) {
  try {
    if (!isProjectBMirrorEnabled_()) {
      return { ok: true, mirrored: false, skipped: true, reason: 'disabled_by_property' };
    }
    if (!srcFile || typeof srcFile.makeCopy !== 'function') {
      return { ok: false, mirrored: false, skipped: true, reason: 'invalid_source_file' };
    }
    const target = resolveProjectBMirrorTarget_(opts || {});
    if (!target || target.skipped || !target.id) {
      return { ok: true, mirrored: false, skipped: true, reason: (target && target.reason) || 'no_target' };
    }
    if (!isAuthorizedProjectBMirrorTargetId_(target.id)) {
      return { ok: false, mirrored: false, skipped: true, reason: 'unauthorized_mirror_target' };
    }

    const copyName = String((opts && opts.fileName) || (srcFile.getName && srcFile.getName()) || '').trim();
    if (!copyName) {
      return { ok: false, mirrored: false, skipped: true, reason: 'empty_filename' };
    }

    try {
      if (typeof srcFile.getParents === 'function') {
        const pIt = srcFile.getParents();
        while (pIt && pIt.hasNext()) {
          const pf = pIt.next();
          if (pf && String((pf.getId && pf.getId()) || '').trim() === target.id) {
            return {
              ok: true,
              mirrored: false,
              skipped: true,
              duplicate: true,
              reason: 'already_in_target_folder',
              targetKey: target.key,
              targetType: target.type,
              targetFolderId: target.id,
              targetFolderName: target.name,
              fileName: copyName
            };
          }
        }
      }
    } catch (ePar) {}

    const destFolder = DriveApp.getFolderById(target.id);
    if (!destFolder || (typeof destFolder.isTrashed === 'function' && destFolder.isTrashed())) {
      return {
        ok: false,
        mirrored: false,
        skipped: true,
        reason: 'target_folder_unavailable',
        targetKey: target.key,
        targetFolderId: target.id
      };
    }

    const dupCheck = hasDuplicateFileNameInFolder_(destFolder, copyName);
    if (dupCheck && dupCheck.exists) {
      return {
        ok: true,
        mirrored: false,
        skipped: true,
        duplicate: true,
        reason: 'duplicate_name_in_target',
        targetKey: target.key,
        targetType: target.type,
        targetFolderId: target.id,
        targetFolderName: target.name,
        existingFileId: dupCheck.existingFileId || '',
        fileName: copyName
      };
    }

    const mirroredCopy = srcFile.makeCopy(copyName, destFolder);
    if (typeof ensurePublicSharingItem_ === 'function') {
      ensurePublicSharingItem_(mirroredCopy);
    }
    const mirroredId = (mirroredCopy && typeof mirroredCopy.getId === 'function') ? String(mirroredCopy.getId() || '').trim() : '';
    return {
      ok: true,
      mirrored: true,
      skipped: false,
      duplicate: false,
      targetKey: target.key,
      targetType: target.type,
      targetFolderId: target.id,
      targetFolderName: target.name,
      mirroredFileId: mirroredId,
      fileName: copyName
    };
  } catch (errMirror) {
    return {
      ok: false,
      mirrored: false,
      skipped: false,
      reason: 'mirror_error',
      error: (errMirror && errMirror.message) ? errMirror.message : String(errMirror)
    };
  }
}

function ensurePublicSharingWithStatus_(item) {
  if (!item) return { ok: false, changed: false };
  try {
    if (typeof item.getSharingAccess === 'function') {
      const access = item.getSharingAccess();
      if (access === DriveApp.Access.ANYONE_WITH_LINK || access === DriveApp.Access.ANYONE) {
        return { ok: true, changed: false };
      }
    }
    if (typeof item.setSharing === 'function') {
      item.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return { ok: true, changed: true };
    }
  } catch (eShare) {}
  return { ok: false, changed: false };
}

function ensurePublicSharingItem_(item) {
  return ensurePublicSharingWithStatus_(item).ok;
}

function getProjectAPublicFoldersCacheKey_() {
  return (typeof PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_ !== 'undefined' && PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_)
    ? String(PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_)
    : 'CREATA_PROJ_A_PUBLIC_FOLDERS_V1';
}

function getProjectALoadedNamesCacheKey_() {
  return (typeof PROJECT_A_LOADED_NAMES_CACHE_KEY_ !== 'undefined' && PROJECT_A_LOADED_NAMES_CACHE_KEY_)
    ? String(PROJECT_A_LOADED_NAMES_CACHE_KEY_)
    : 'CREATA_PROJ_A_LOADED_NAMES_V1';
}

function ensurePublicSharingItemCached_(item, ttlSec) {
  if (!item) return false;
  let itemId = '';
  try {
    itemId = String((item.getId && item.getId()) || '').trim();
  } catch (eId) {}
  const scache = (itemId && typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
    ? CacheService.getScriptCache()
    : null;
  const cacheKey = itemId ? ('CREATA_PUB_SH_V1_' + itemId) : '';
  if (scache && cacheKey) {
    try {
      if (scache.get(cacheKey) === '1') return true;
    } catch (eReadSh) {}
  }
  const ok = ensurePublicSharingItem_(item);
  if (ok && scache && cacheKey) {
    try {
      scache.put(cacheKey, '1', (typeof ttlSec === 'number' && ttlSec > 0) ? Math.floor(ttlSec) : 3600);
    } catch (ePutSh) {}
  }
  return ok;
}

function ensureProjectAPublicFolders_(forceNow) {
  try {
    if (!forceNow) {
      const cached = CacheService.getScriptCache().get(getProjectAPublicFoldersCacheKey_());
      if (cached === '1') return { ok: true, cached: true, updated: 0 };
    }
  } catch (eC) {}

  let updated = 0;
  const seen = {};
  const ancestorMemo = {};
  const folderIds = [
    SUBIR_INBOX_FOLDER_ID_,
    FOTOS_NUEVAS_CARGADO_FOLDER_ID_
  ];
  if (typeof COTIZACION_6_FOLDERS_ !== 'undefined' && COTIZACION_6_FOLDERS_) {
    ['PORTADAS', 'PRODUCTOS', 'TELA_MADERA', 'TELAS', 'MADERAS', 'MATERIALES'].forEach(function (ck) {
      if (COTIZACION_6_FOLDERS_[ck] && COTIZACION_6_FOLDERS_[ck].id) {
        folderIds.push(COTIZACION_6_FOLDERS_[ck].id);
      }
    });
  }

  let legacyRootAlive = false;
  try {
    if (CATEGORIAS_DEST_ROOT_FOLDER_ID_ && !isForbiddenProjectBFolderId_(CATEGORIAS_DEST_ROOT_FOLDER_ID_)) {
      const legacyRootFld = DriveApp.getFolderById(CATEGORIAS_DEST_ROOT_FOLDER_ID_);
      if (legacyRootFld && (!legacyRootFld.isTrashed || !legacyRootFld.isTrashed())) {
        legacyRootAlive = true;
        seen[CATEGORIAS_DEST_ROOT_FOLDER_ID_] = true;
        if (!isFolderOrAncestorForbiddenProjectB_(legacyRootFld, 8, ancestorMemo)) {
          if (ensurePublicSharingItem_(legacyRootFld)) updated++;
        }
      }
    }
  } catch (eLegRoot) {}
  if (legacyRootAlive) {
    for (let i = 0; i < CATEGORIAS_DEST_FOLDERS_.length; i++) {
      if (CATEGORIAS_DEST_FOLDERS_[i] && CATEGORIAS_DEST_FOLDERS_[i].id) {
        folderIds.push(CATEGORIAS_DEST_FOLDERS_[i].id);
      }
    }
  }

  for (let i = 0; i < folderIds.length; i++) {
    const fid = String(folderIds[i] || '').trim();
    if (!fid || seen[fid] || isForbiddenProjectBFolderId_(fid)) continue;
    seen[fid] = true;
    try {
      const fld = DriveApp.getFolderById(fid);
      if (fld && (!fld.isTrashed || !fld.isTrashed())) {
        if (!isFolderOrAncestorForbiddenProjectB_(fld, 8, ancestorMemo)) {
          if (ensurePublicSharingItem_(fld)) updated++;
          if (fid === SUBIR_INBOX_FOLDER_ID_ || fid === FOTOS_NUEVAS_CARGADO_FOLDER_ID_) {
            const subIt = fld.getFolders();
            while (subIt.hasNext()) {
              const sf = subIt.next();
              const sid = String((sf && sf.getId && sf.getId()) || '').trim();
              if (!sid || seen[sid] || isForbiddenProjectBFolderId_(sid)) continue;
              seen[sid] = true;
              if ((!sf.isTrashed || !sf.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(sf, 8, ancestorMemo)) {
                if (ensurePublicSharingItem_(sf)) updated++;
              }
            }
          }
        }
      }
    } catch (eFld) {}
  }

  try {
    CacheService.getScriptCache().put(getProjectAPublicFoldersCacheKey_(), '1', 21600);
  } catch (ePut) {}
  return { ok: true, cached: false, updated: updated };
}

function lookupInvMetaFast_(ss, skuUpper) {
  const out = { nombre: '', tipo: '', categoria: '', proveedor: '' };
  if (!ss || !skuUpper) return out;
  try {
    const shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY || 'INVENTARIO_EN_VIVO');
    if (!shInv || shInv.getLastRow() < 3) return out;
    const widthCols = typeof shInv.getLastColumn === 'function' ? Math.min(14, Math.max(7, shInv.getLastColumn())) : 14;
    const colARng = shInv.getRange(3, 1, shInv.getLastRow() - 2, 1);
    if (typeof colARng.createTextFinder === 'function') {
      const hit = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findNext();
      if (hit) {
        const r = shInv.getRange(hit.getRow(), 1, 1, widthCols).getValues()[0];
        return {
          tipo: cleanInvCell_(r[1]),
          nombre: cleanInvCell_(r[3]),
          categoria: cleanInvCell_(r[6]),
          proveedor: widthCols >= 14 ? cleanInvCell_(r[13]) : ''
        };
      }
      return out;
    }
    const invVals = shInv.getRange(3, 1, shInv.getLastRow() - 2, widthCols).getValues();
    for (let i = 0; i < invVals.length; i++) {
      if (cleanInvCell_(invVals[i][0]).toUpperCase() === skuUpper) {
        return {
          tipo: cleanInvCell_(invVals[i][1]),
          nombre: cleanInvCell_(invVals[i][3]),
          categoria: cleanInvCell_(invVals[i][6]),
          proveedor: widthCols >= 14 ? cleanInvCell_(invVals[i][13]) : ''
        };
      }
    }
  } catch (eInvFast) {}
  return out;
}

function parseUploadImageDataUrl_(dataUrl, rawNameInput, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) {
    return { ok: false, error: 'Formato de imagen inválido.' };
  }
  const mime = m[1];
  const base64Body = m[2];
  const ext = mime.indexOf('webp') !== -1 ? 'webp' : (mime.indexOf('png') !== -1 ? 'png' : 'jpg');
  const cleanRaw = String(rawNameInput || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const baseName = cleanRaw || ((fallbackStem || ('foto-' + Date.now())) + '.' + ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  const bytes = Utilities.base64Decode(base64Body);
  return {
    ok: true,
    mime: mime,
    ext: ext,
    fileName: finalName,
    blob: Utilities.newBlob(bytes, mime, finalName)
  };
}

function classifySubirInboxFileType_(mimeRaw, fileNameRaw) {
  const mime = String(mimeRaw || '').trim().toLowerCase();
  const name = String(fileNameRaw || '').trim();
  const extMatch = name.match(/\.([a-z0-9]{2,5})$/i);
  const nameExt = extMatch && extMatch[1] ? extMatch[1].toLowerCase() : '';

  const imgExtRe = /^(jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?)$/;
  const docMimeByExt = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv',
    txt: 'text/plain',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip'
  };
  const docExtByMime = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'text/csv': 'csv',
    'application/csv': 'csv',
    'text/plain': 'txt',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/zip': 'zip',
    'application/x-zip-compressed': 'zip'
  };
  const imgMimeByExt = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
    bmp: 'image/bmp',
    heic: 'image/heic',
    heif: 'image/heif',
    tif: 'image/tiff',
    tiff: 'image/tiff'
  };

  const isImg = (mime.indexOf('image/') === 0) || (nameExt && imgExtRe.test(nameExt));
  if (isImg) {
    let ext = nameExt && imgExtRe.test(nameExt) ? nameExt : '';
    if (!ext) {
      if (mime.indexOf('webp') !== -1) ext = 'webp';
      else if (mime.indexOf('png') !== -1) ext = 'png';
      else if (mime.indexOf('gif') !== -1) ext = 'gif';
      else if (mime.indexOf('avif') !== -1) ext = 'avif';
      else if (mime.indexOf('heic') !== -1) ext = 'heic';
      else if (mime.indexOf('heif') !== -1) ext = 'heif';
      else if (mime.indexOf('bmp') !== -1) ext = 'bmp';
      else if (mime.indexOf('tiff') !== -1) ext = 'tiff';
      else ext = 'jpg';
    }
    const resolvedImgMime = mime.indexOf('image/') === 0 ? mime : (imgMimeByExt[ext] || 'image/jpeg');
    return { ok: true, kind: 'image', ext: ext, mime: resolvedImgMime };
  }

  if (nameExt && Object.prototype.hasOwnProperty.call(docMimeByExt, nameExt)) {
    const resolvedDocMime = (mime && mime !== 'application/octet-stream' && Object.prototype.hasOwnProperty.call(docExtByMime, mime) && !(nameExt === 'csv' && mime === 'application/vnd.ms-excel'))
      ? mime
      : docMimeByExt[nameExt];
    return { ok: true, kind: 'document', ext: nameExt, mime: resolvedDocMime };
  }
  if (mime && Object.prototype.hasOwnProperty.call(docExtByMime, mime)) {
    const extFromMime = docExtByMime[mime];
    return { ok: true, kind: 'document', ext: extFromMime, mime: docMimeByExt[extFromMime] || mime };
  }
  return { ok: false };
}

function parseUploadFileDataUrl_(dataUrl, fallbackName, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:([a-zA-Z0-9.+\-]+\/[a-zA-Z0-9.+\-]+)?(?:;[^,]+)?;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!m) {
    return { ok: false, error: 'Formato de archivo inválido (se requiere data URL en base64).' };
  }
  const rawMime = String(m[1] || '').trim().toLowerCase();
  const cleanB64 = String(m[2] || '').replace(/\s+/g, '');
  const MAX_BYTES = 15 * 1024 * 1024;
  if (!cleanB64) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  if (cleanB64.length > Math.ceil((MAX_BYTES * 4) / 3) + 16) {
    return { ok: false, error: 'El archivo excede el límite máximo permitido de 15 MB.' };
  }

  const cleanRaw = String(fallbackName || '')
    .replace(/(?:^|[\\/])\.\.(?=[\\/]|$)/g, ' ')
    .replace(/\.\.+/g, '.')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim();

  const classified = classifySubirInboxFileType_(rawMime, cleanRaw);
  if (!classified.ok) {
    return {
      ok: false,
      error: 'Tipo de archivo no permitido. Usa fotos o documentos (.pdf, .doc, .docx, .xls, .xlsx, .csv, .txt, .ppt, .pptx, .zip).'
    };
  }

  const bytes = Utilities.base64Decode(cleanB64);
  if (!bytes || !bytes.length) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  if (bytes.length > MAX_BYTES) {
    return { ok: false, error: 'El archivo excede el límite máximo permitido de 15 MB.' };
  }

  const stemDefault = String(fallbackStem || ((classified.kind === 'image' ? 'foto-' : 'doc-') + Date.now()));
  const baseName = cleanRaw || (stemDefault + '.' + classified.ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + classified.ext);
  return {
    ok: true,
    kind: classified.kind,
    mime: classified.mime,
    ext: classified.ext,
    fileName: finalName,
    sizeBytes: bytes.length,
    blob: Utilities.newBlob(bytes, classified.mime, finalName)
  };
}

function getFotosInboxRev_() {
  const KEY = 'FOTOS_INBOX_REV_V1';
  try {
    const cVal = CacheService.getScriptCache().get(KEY);
    if (cVal) return String(cVal);
  } catch (eC) {}
  try {
    const pVal = PropertiesService.getScriptProperties().getProperty(KEY);
    if (pVal) {
      const sVal = String(pVal);
      try { CacheService.getScriptCache().put(KEY, sVal, 300); } catch (eC2) {}
      return sVal;
    }
  } catch (eP) {}
  try { CacheService.getScriptCache().put(KEY, '1', 300); } catch (eC3) {}
  return '1';
}

function invalidateFotosInboxSnapshotCache_(revToClear) {
  try {
    const cache = CacheService.getScriptCache();
    const r = String(revToClear || '').trim();
    if (r) {
      cache.remove('FOTOS_INBOX_META_V1_' + r);
      cache.remove('FOTOS_INBOX_SNAP_F_V1_' + r);
      cache.remove('FOTOS_INBOX_SNAP_T_V1_' + r);
    }
  } catch (eInv) {}
}

function bumpFotosInboxRev_(opts) {
  const skipRemoteMcpRefresh = Boolean(opts && opts.skipRemoteMcpRefresh === true);
  const skipMcpCacheBump = Boolean(opts && opts.skipMcpCacheBump === true);
  const KEY = 'FOTOS_INBOX_REV_V1';
  const prevRev = getFotosInboxRev_();
  const prevSeq = parseInt(String(prevRev || '1').split('-')[0], 10) || 1;
  const nextRev = String(prevSeq + 1) + '-' + String(Date.now());
  invalidateFotosInboxSnapshotCache_(prevRev);
  try { PropertiesService.getScriptProperties().setProperty(KEY, nextRev); } catch (eP) {}
  try {
    const cache = CacheService.getScriptCache();
    cache.put(KEY, nextRev, 300);
  } catch (eC) {}
  if (!skipMcpCacheBump && typeof bumpMcpFeedCacheGen_ === 'function') {
    try { bumpMcpFeedCacheGen_(); } catch (eGen) {}
  }
  if (!skipRemoteMcpRefresh && typeof notifyMcpCatalogRefresh_ === 'function') {
    try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpBump) {}
  }
  return nextRev;
}

function hydrateFotosRecentUpload_(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const fid = String(raw.fileId || raw.id || '').trim();
  if (!fid) return null;
  const kind = String(raw.kind || 'image').toLowerCase() === 'document' ? 'document' : 'image';
  const targetKey = String(raw.targetKey || 'INBOX').trim().toUpperCase().slice(0, 80);
  return {
    id: fid,
    fileId: fid,
    targetKey: targetKey,
    targetLabel: String(raw.targetLabel || raw.fileName || targetKey).trim().slice(0, 120),
    targetKind: String(raw.targetKind || (kind === 'document' ? 'DOCUMENTO' : 'SKU')).trim().slice(0, 24),
    kind: kind,
    ext: String(raw.ext || '').trim().toLowerCase().slice(0, 8),
    fileName: String(raw.fileName || '').trim().slice(0, 120),
    viewUrl: String(raw.viewUrl || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing')).trim().slice(0, 180),
    downloadUrl: String(raw.downloadUrl || ('https://drive.google.com/uc?export=download&id=' + fid)).trim().slice(0, 180),
    thumbUrl: kind === 'image' ? String(raw.thumbUrl || ('https://lh3.googleusercontent.com/d/' + fid + '=w800')).trim().slice(0, 180) : '',
    destFolderName: String(raw.destFolderName || '').trim().slice(0, 64),
    actorEmail: String(raw.actorEmail || '').trim().toLowerCase().slice(0, 80),
    ts: Number(raw.ts || 0) || 0
  };
}

function compactFotosRecentUploadForStore_(raw) {
  const rec = hydrateFotosRecentUpload_(raw);
  if (!rec) return null;
  const compact = {
    id: rec.id,
    targetKey: rec.targetKey,
    targetLabel: rec.targetLabel,
    targetKind: rec.targetKind,
    kind: rec.kind,
    ext: rec.ext,
    fileName: rec.fileName,
    destFolderName: rec.destFolderName,
    actorEmail: rec.actorEmail,
    ts: rec.ts
  };
  const defView = 'https://drive.google.com/file/d/' + rec.id + '/view?usp=sharing';
  const defDl = 'https://drive.google.com/uc?export=download&id=' + rec.id;
  const defThumb = 'https://lh3.googleusercontent.com/d/' + rec.id + '=w800';
  if (rec.viewUrl && rec.viewUrl !== defView) compact.viewUrl = rec.viewUrl;
  if (rec.downloadUrl && rec.downloadUrl !== defDl) compact.downloadUrl = rec.downloadUrl;
  if (rec.kind === 'image' && rec.thumbUrl && rec.thumbUrl !== defThumb) compact.thumbUrl = rec.thumbUrl;
  return compact;
}

function readFotosRecentUploads_() {
  const KEY = 'FOTOS_RECENT_UPLOADS_V1';
  try {
    const cRaw = CacheService.getScriptCache().get(KEY);
    if (cRaw) {
      const parsed = JSON.parse(cRaw);
      if (Array.isArray(parsed)) return parsed.map(hydrateFotosRecentUpload_).filter(Boolean);
    }
  } catch (eC) {}
  try {
    const pRaw = PropertiesService.getScriptProperties().getProperty(KEY);
    if (pRaw) {
      const parsed = JSON.parse(pRaw);
      if (Array.isArray(parsed)) {
        try { CacheService.getScriptCache().put(KEY, pRaw, 300); } catch (eC2) {}
        return parsed.map(hydrateFotosRecentUpload_).filter(Boolean);
      }
    }
  } catch (eP) {}
  return [];
}

function writeFotosRecentUploads_(list) {
  const KEY = 'FOTOS_RECENT_UPLOADS_V1';
  const cleanCompact = (Array.isArray(list) ? list : [])
    .slice(0, 24)
    .map(compactFotosRecentUploadForStore_)
    .filter(Boolean);
  let json = JSON.stringify(cleanCompact);
  const byteLenFn = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_ : function (x) { return String(x || '').length; };
  while (cleanCompact.length > 1 && byteLenFn(json) > 8200) {
    cleanCompact.pop();
    json = JSON.stringify(cleanCompact);
  }
  try { PropertiesService.getScriptProperties().setProperty(KEY, json); } catch (eP) {}
  try { CacheService.getScriptCache().put(KEY, json, 300); } catch (eC) {}
  return cleanCompact.map(hydrateFotosRecentUpload_).filter(Boolean);
}

function recordFotosRecentUpload_(entry) {
  try {
    if (!entry || typeof entry !== 'object') return readFotosRecentUploads_();
    const fid = String(entry.fileId || entry.id || '').trim();
    if (!fid) return readFotosRecentUploads_();
    const kind = String(entry.kind || 'image').toLowerCase() === 'document' ? 'document' : 'image';
    const targetKey = String(entry.targetKey || entry.sku || entry.overrideKey || 'INBOX').trim().toUpperCase().slice(0, 80);
    const rec = hydrateFotosRecentUpload_({
      id: fid,
      fileId: fid,
      targetKey: targetKey,
      targetLabel: String(entry.targetLabel || entry.productName || entry.label || entry.fileName || targetKey).trim().slice(0, 120),
      targetKind: String(entry.targetKind || (kind === 'document' ? 'DOCUMENTO' : 'SKU')).trim().slice(0, 24),
      kind: kind,
      ext: String(entry.ext || '').trim().toLowerCase().slice(0, 8),
      fileName: String(entry.fileName || '').trim().slice(0, 120),
      viewUrl: entry.viewUrl || '',
      downloadUrl: entry.downloadUrl || '',
      thumbUrl: entry.thumbUrl || '',
      destFolderName: String(entry.destFolderName || '').trim().slice(0, 64),
      actorEmail: String(entry.actorEmail || '').trim().toLowerCase().slice(0, 80),
      ts: Number(entry.ts || Date.now()) || Date.now()
    });
    if (!rec) return readFotosRecentUploads_();
    const prev = readFotosRecentUploads_();
    const dedupKey = rec.id + ':' + rec.targetKey;
    const merged = [rec].concat(prev.filter(function (it) {
      if (!it || !it.id) return false;
      return (String(it.id) + ':' + String(it.targetKey || '')) !== dedupKey;
    }));
    return writeFotosRecentUploads_(merged);
  } catch (eRec) {
    return readFotosRecentUploads_();
  }
}

function removeFotosRecentUploadByFileId_(fileId) {
  try {
    const fid = String(fileId || '').trim();
    if (!fid) return readFotosRecentUploads_();
    const prev = readFotosRecentUploads_();
    const filtered = prev.filter(function (it) { return it && String(it.id || it.fileId || '') !== fid; });
    if (filtered.length !== prev.length) {
      return writeFotosRecentUploads_(filtered);
    }
    return prev;
  } catch (eRm) {
    return readFotosRecentUploads_();
  }
}

function cleanDuplicatesInSubirInbox_(movedFile, origName, shortcutFileId, resolvedInbox) {
  let removed = 0;
  try {
    const ancestorMemo = {};
    const resolved = resolvedInbox || resolveSubirInboxFolders_(ancestorMemo);
    const inboxFolders = resolved.folders || [];
    const inboxMap = Object.assign({}, resolved.folderIdsMap || {});
    inboxMap[SUBIR_INBOX_FOLDER_ID_] = true;
    const movedId = movedFile && typeof movedFile.getId === 'function' ? String(movedFile.getId() || '').trim() : '';

    // 1) Asegurar que el archivo movido ya no tenga ningún padre dentro de SUBIR PREN
    if (movedFile && typeof movedFile.getParents === 'function') {
      try {
        const pIt = movedFile.getParents();
        while (pIt.hasNext()) {
          const pf = pIt.next();
          const pid = String((pf && pf.getId && pf.getId()) || '').trim();
          if (pid && inboxMap[pid] && !isDestCategoryFolderId_(pid) && !isForbiddenProjectBFolderId_(pid)) {
            try { pf.removeFile(movedFile); removed++; } catch (eRem1) {}
          }
        }
      } catch (ePar) {}
    }

    // 2) Si venía de un acceso directo en SUBIR PREN, enviar a papelera únicamente ese acceso directo exacto
    const cleanScId = String(shortcutFileId || '').trim();
    if (cleanScId && cleanScId !== movedId && !isForbiddenProjectBFolderId_(cleanScId)) {
      try {
        const scFile = DriveApp.getFileById(cleanScId);
        if (scFile && !scFile.isTrashed() && String(scFile.getMimeType() || '').toLowerCase() === 'application/vnd.google-apps.shortcut') {
          if (isFileInProjectAAllowedFolders_(scFile, inboxMap, ancestorMemo) && !isFileInForbiddenProjectBFolder_(scFile, ancestorMemo)) {
            scFile.setTrashed(true);
            removed++;
          }
        }
      } catch (eScTrash) {}
    }

    // 3) Limpiar referencias exactas al mismo movedId, accesos directos hacia movedId, y copias duplicadas
    //    con nombre descriptivo exacto dentro de SUBIR PREN (NUNCA borrar nombres genéricos de cámara como "image.jpg" de iOS)
    const rawOrigName = String(origName || '').trim();
    const cleanNameLower = rawOrigName.toLowerCase();
    const isGenericCameraName = !cleanNameLower || /^(?:image|photo|foto|img|dsc|pxl|screenshot|captura)(?:[\s_-]*\d*)?\.(?:jpe?g|png|heic|heif|webp)$/i.test(cleanNameLower);
    if (movedId && !isGenericCameraName && rawOrigName) {
      for (let i = 0; i < inboxFolders.length; i++) {
        const folder = inboxFolders[i];
        if (!folder) continue;
        const fidFolder = String((folder.getId && folder.getId()) || '').trim();
        if (!fidFolder || isDestCategoryFolderId_(fidFolder) || isForbiddenProjectBFolderId_(fidFolder)) continue;
        try {
          const fIt = (typeof folder.getFilesByName === 'function')
            ? folder.getFilesByName(rawOrigName)
            : folder.getFiles();
          while (fIt && fIt.hasNext()) {
            const cand = fIt.next();
            if (!cand || cand.isTrashed()) continue;
            const cid = String((cand.getId && cand.getId()) || '').trim();
            if (!cid || isForbiddenProjectBFolderId_(cid)) continue;
            if (cid === movedId) {
              try { folder.removeFile(cand); removed++; } catch (eRemSame) {}
              continue;
            }
            const cMime = String((cand.getMimeType && cand.getMimeType()) || '').toLowerCase();
            const isTargetShortcut = cMime === 'application/vnd.google-apps.shortcut' && String((cand.getTargetId && cand.getTargetId()) || '').trim() === movedId;
            const cNameLower = String((cand.getName && cand.getName()) || '').trim().toLowerCase();
            const isDescriptiveDuplicate = !isGenericCameraName && cNameLower && cNameLower === cleanNameLower;
            if (isTargetShortcut || isDescriptiveDuplicate) {
              try {
                let inDest = false;
                const cpIt = cand.getParents();
                while (cpIt.hasNext()) {
                  const cpf = cpIt.next();
                  if (cpf && isDestCategoryFolderId_(cpf.getId())) { inDest = true; break; }
                }
                if (!inDest && !isFileInForbiddenProjectBFolder_(cand, ancestorMemo)) {
                  cand.setTrashed(true);
                  removed++;
                } else if (inDest) {
                  folder.removeFile(cand);
                  removed++;
                }
              } catch (eDup) {}
            }
          }
        } catch (eScanInb) {}
      }
    }
  } catch (eCleanAll) {}
  return removed;
}

function collectLoadedFileNamesMap_(forceRefresh) {
  try {
    if (!forceRefresh) {
      const cached = CacheService.getScriptCache().get(getProjectALoadedNamesCacheKey_());
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch (eC) {}

  const map = {};
  const startMs = Date.now();
  const MAX_MS = 4500;
  const folderIds = CATEGORIAS_DEST_FOLDERS_.map((f) => f.id);
  folderIds.push(FOTOS_NUEVAS_CARGADO_FOLDER_ID_);

  for (let i = 0; i < folderIds.length; i++) {
    if ((Date.now() - startMs) > MAX_MS) break;
    const fid = folderIds[i];
    if (!fid || isForbiddenProjectBFolderId_(fid)) continue;
    try {
      const fld = DriveApp.getFolderById(fid);
      if (!fld || (fld.isTrashed && fld.isTrashed())) continue;
      const it = fld.getFiles();
      let count = 0;
      while (it.hasNext() && count < 450 && (Date.now() - startMs) <= MAX_MS) {
        const f = it.next();
        if (!f || (f.isTrashed && f.isTrashed())) continue;
        const id = String(f.getId() || '').trim();
        const nm = String(f.getName() || '').trim();
        if (id && nm) {
          map[id] = nm;
          count++;
        }
      }
    } catch (eF) {}
  }

  try {
    const serialized = JSON.stringify(map);
    const byteLen = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(serialized) : serialized.length;
    if (byteLen < 95000) {
      CacheService.getScriptCache().put(getProjectALoadedNamesCacheKey_(), serialized, 300);
    }
  } catch (ePut) {}
  return map;
}

function invalidateLoadedFileNamesCache_() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove(getProjectALoadedNamesCacheKey_());
    cache.remove('PROJECT_A_DRIVE_INV_CACHE_V1');
  } catch (e) {}
}

function resolveSubirInboxFolders_(ancestorMemo) {
  const folders = [];
  const folderIdsMap = {};
  let primaryFolder = null;

  function addFolderSafe(folderObj) {
    if (!folderObj) return;
    try {
      if (folderObj.isTrashed && folderObj.isTrashed()) return;
      const fid = String(folderObj.getId() || '').trim();
      if (!fid || folderIdsMap[fid]) return;
      if (isForbiddenProjectBFolderId_(fid) || isFolderOrAncestorForbiddenProjectB_(folderObj, 8, ancestorMemo)) return;
      if (isDestCategoryFolderId_(fid)) return;
      folderIdsMap[fid] = true;
      folders.push(folderObj);
      if (!primaryFolder) primaryFolder = folderObj;
    } catch (eAddF) {}
  }

  try {
    const baseSubir = DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_); // SUBIR PREN (exclusivo Proyecto A)
    addFolderSafe(baseSubir);
    if (baseSubir && !baseSubir.isTrashed() && folderIdsMap[SUBIR_INBOX_FOLDER_ID_]) {
      primaryFolder = baseSubir;
    }
  } catch (eBase) {}

  // Solo subcarpetas directas dentro de SUBIR PREN (protegidas contra IDs prohibidos de Proyecto B y categorías destino)
  const rootCount = folders.length;
  for (let i = 0; i < rootCount; i++) {
    try {
      const subIt = folders[i].getFolders();
      while (subIt.hasNext()) {
        const sub = subIt.next();
        if (!sub.isTrashed()) addFolderSafe(sub);
      }
    } catch (eSub) {}
  }

  return {
    primaryFolder: primaryFolder,
    folders: folders,
    folderIdsMap: folderIdsMap
  };
}

function listSubirInboxFilesInternal_(opts) {
  const includeThumbs = !!(opts && opts.includeThumbs);
  const ancestorMemo = (opts && opts.ancestorMemo) ? opts.ancestorMemo : {};
  ensureProjectAPublicFolders_(false);
  const resolved = (opts && opts.resolvedInbox) ? opts.resolvedInbox : resolveSubirInboxFolders_(ancestorMemo);
  const inboxFolders = resolved.folders || [];
  const inboxMap = resolved.folderIdsMap || {};
  const seenFileIds = {};
  const rawItems = [];

  for (let fIdx = 0; fIdx < inboxFolders.length; fIdx++) {
    const folder = inboxFolders[fIdx];
    const curFolderId = String((folder && folder.getId && folder.getId()) || '').trim();
    let it = null;
    try {
      it = folder.getFiles();
    } catch (eIt) {
      continue;
    }
    while (it && it.hasNext()) {
      let f = it.next();
      let shortcutId = '';
      try {
        if (!f || f.isTrashed()) continue;
        let mime = String(f.getMimeType() || '').toLowerCase();
        if (mime === 'application/vnd.google-apps.shortcut') {
          let targetFile = null;
          try {
            shortcutId = String(f.getId() || '').trim();
            const targetId = String((f.getTargetId && f.getTargetId()) || '').trim();
            if (!targetId || isForbiddenProjectBFolderId_(targetId)) continue;
            targetFile = DriveApp.getFileById(targetId);
          } catch (eSc) {
            continue;
          }
          if (!targetFile || (targetFile.isTrashed && targetFile.isTrashed())) continue;
          f = targetFile;
          mime = String(f.getMimeType() || '').toLowerCase();
          if (mime === 'application/vnd.google-apps.shortcut') continue;
        }
        const fid = String(f.getId() || '').trim();
        if (!fid || seenFileIds[fid] || isForbiddenProjectBFolderId_(fid)) continue;
        const name = String(f.getName() || '').trim();
        const classified = classifySubirInboxFileType_(mime, name);
        if (!classified.ok) continue;
        if (shortcutId) {
          if (!isFileInProjectAAllowedFolders_(f, inboxMap, ancestorMemo)) continue;
        } else {
          let hasForbiddenParent = false;
          try {
            const pIt = f.getParents();
            while (pIt && pIt.hasNext()) {
              const pf = pIt.next();
              const pid = String((pf && pf.getId && pf.getId()) || '').trim();
              if (!pid || pid === curFolderId) continue;
              if (isForbiddenProjectBFolderId_(pid) || isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) {
                hasForbiddenParent = true;
                break;
              }
            }
          } catch (eParCheck) {
            hasForbiddenParent = true;
          }
          if (hasForbiddenParent) continue;
        }
        seenFileIds[fid] = true;
        const updated = f.getLastUpdated();
        rawItems.push({
          fileObj: f,
          id: fid,
          shortcutId: shortcutId,
          name: name,
          kind: classified.kind,
          ext: classified.ext,
          mimeType: classified.mime,
          sizeBytes: Number(f.getSize() || 0) || 0,
          updatedAt: updated ? updated.toISOString() : ''
        });
      } catch (eItem) {}
    }
  }

  rawItems.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || String(a.name || '').localeCompare(String(b.name || ''), 'es'));

  const files = [];
  let imgThumbCount = 0;
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const f = item.fileObj;
    const isImg = (item.kind === 'image');
    let thumbDataUrl = '';
    if (includeThumbs && isImg && imgThumbCount < 16) {
      imgThumbCount++;
      try {
        const tb = f.getThumbnail();
        if (tb) {
          const ct = String(tb.getContentType() || 'image/png');
          thumbDataUrl = 'data:' + ct + ';base64,' + Utilities.base64Encode(tb.getBytes());
        }
      } catch (eTb) {}
    }
    files.push({
      id: item.id,
      shortcutId: item.shortcutId || '',
      name: item.name,
      kind: item.kind,
      ext: item.ext,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      updatedAt: item.updatedAt,
      viewUrl: 'https://drive.google.com/file/d/' + item.id + '/view?usp=sharing',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + item.id,
      thumbUrl: isImg ? ('https://lh3.googleusercontent.com/d/' + item.id + '=w800') : '',
      thumbDataUrl: thumbDataUrl
    });
  }
  return files;
}

function handleFotosSubirList_(body) {
  const auth = verifyExclusiveKevinOwner_(null, body);
  if (!auth.ok) return auth;

  let pendingDeletesProcessed = false;
  let hadPendingDeletes = false;
  if (body && body.pendingDeletes && typeof body.pendingDeletes === 'object') {
    const startPendMs = Date.now();
    const MAX_PEND_MS = 8000;
    try {
      const pd = body.pendingDeletes;
      const pSkus = Array.isArray(pd.skus) ? pd.skus : [];
      const pFiles = Array.isArray(pd.fileIds) ? pd.fileIds : [];
      hadPendingDeletes = (pSkus.length > 0 || pFiles.length > 0);
      let allCompleted = true;
      for (let i = 0; i < pSkus.length; i++) {
        if ((Date.now() - startPendMs) > MAX_PEND_MS) { allCompleted = false; break; }
        if (pSkus[i]) handleFotosDelete_(Object.assign({}, body, { sku: pSkus[i], skipListReturn: true }));
      }
      for (let j = 0; j < pFiles.length; j++) {
        if ((Date.now() - startPendMs) > MAX_PEND_MS) { allCompleted = false; break; }
        const pfid = String(pFiles[j] || '').trim();
        if (!pfid) continue;
        try {
          const checkF = DriveApp.getFileById(pfid);
          if (!checkF || checkF.isTrashed()) continue;
        } catch (eMissF) {
          continue;
        }
        handleFotosDelete_(Object.assign({}, body, { driveFileId: pfid, source: 'INBOX', skipListReturn: true }));
      }
      pendingDeletesProcessed = allCompleted;
    } catch (ePend) {}
  }

  let skuSync = { added: 0, totalHoja1: 0 };
  if (body && body.syncSkus) {
    try {
      skuSync = sincronizarSkusHoja1DesdeInventario_(getSpreadsheet_(), false) || skuSync;
    } catch (eSync1) {}
  }

  const currentRev = getFotosInboxRev_();
  let recentUploads = readFotosRecentUploads_();
  const sinceRev = String((body && body.sinceRev) || '').trim();
  const forceRefresh = !!(body && body.forceRefresh);
  const includeThumbs = !!(body && body.includeThumbs);
  const includeLoadedNames = !!(body && body.includeLoadedNames);
  const includeDriveInventory = !!(body && body.includeDriveInventory);
  const metaCacheKey = 'FOTOS_INBOX_META_V1_' + currentRev;
  const snapCacheKey = 'FOTOS_INBOX_SNAP_' + (includeThumbs ? 'T' : 'F') + '_V1_' + currentRev;

  // Fast path cero DriveApp: si sinceRev coincide con la revisión actual y la caché de 90s está fresca
  if (sinceRev && sinceRev === currentRev && !forceRefresh && !hadPendingDeletes && !(body && body.syncSkus) && !includeLoadedNames && !includeDriveInventory) {
    try {
      const metaRaw = CacheService.getScriptCache().get(metaCacheKey);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        if (meta && typeof meta === 'object') {
          const cachedPrimaryId = String(meta.primaryId || SUBIR_INBOX_FOLDER_ID_);
          return {
            ok: true,
            unchanged: true,
            rev: currentRev,
            pendingCount: Number(meta.pendingCount || 0) || 0,
            recentUploads: recentUploads,
            pendingDeletesProcessed: pendingDeletesProcessed,
            inboxFolderId: cachedPrimaryId,
            inboxFolderUrl: 'https://drive.google.com/drive/folders/' + cachedPrimaryId,
            destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destFolders: CATEGORIAS_DEST_FOLDERS_,
            hoja1SkusAdded: skuSync.added || 0,
            hoja1TotalSkus: skuSync.totalHoja1 || 0
          };
        }
      }
    } catch (eMetaFast) {}
  }

  // Snapshot cache hit (90s keyed by rev) para múltiples dispositivos simultáneos sin repetir DriveApp
  if (!forceRefresh && !hadPendingDeletes && !includeDriveInventory) {
    try {
      const snapRaw = CacheService.getScriptCache().get(snapCacheKey);
      if (snapRaw) {
        const snap = JSON.parse(snapRaw);
        if (snap && Array.isArray(snap.files)) {
          const cachedPrimaryId = String(snap.primaryId || SUBIR_INBOX_FOLDER_ID_);
          const loadedFileNames = includeLoadedNames ? collectLoadedFileNamesMap_(false) : undefined;
          return {
            ok: true,
            unchanged: false,
            fromCache: true,
            rev: currentRev,
            pendingCount: snap.files.length,
            recentUploads: recentUploads,
            pendingDeletesProcessed: pendingDeletesProcessed,
            inboxFolderId: cachedPrimaryId,
            inboxFolderUrl: 'https://drive.google.com/drive/folders/' + cachedPrimaryId,
            destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destFolders: CATEGORIAS_DEST_FOLDERS_,
            hoja1SkusAdded: skuSync.added || 0,
            hoja1TotalSkus: skuSync.totalHoja1 || 0,
            files: snap.files,
            loadedFileNames: loadedFileNames
          };
        }
      }
    } catch (eSnapRead) {}
  }

  ensureProjectAPublicFolders_(false);
  const ancestorMemo = {};
  const resolved = resolveSubirInboxFolders_(ancestorMemo);
  const primaryId = (resolved.primaryFolder && resolved.primaryFolder.getId()) || SUBIR_INBOX_FOLDER_ID_;
  const files = listSubirInboxFilesInternal_({
    includeThumbs: includeThumbs,
    resolvedInbox: resolved,
    ancestorMemo: ancestorMemo
  });

  try {
    const cache = CacheService.getScriptCache();
    cache.put(metaCacheKey, JSON.stringify({ primaryId: primaryId, pendingCount: files.length }), 90);
    const snapJson = JSON.stringify({ primaryId: primaryId, files: files });
    const snapBytes = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(snapJson) : snapJson.length;
    if (snapBytes < 95000) {
      cache.put(snapCacheKey, snapJson, 90);
    }
  } catch (eSnapPut) {}

  let driveInv = null;
  if ((includeDriveInventory || forceRefresh) && typeof collectProjectADriveInventory_ === 'function') {
    driveInv = collectProjectADriveInventory_(forceRefresh);
    if (typeof pruneTrashedFotosRecentUploads_ === 'function') {
      recentUploads = pruneTrashedFotosRecentUploads_(recentUploads);
    }
  }
  const loadedFileNames = driveInv
    ? driveInv.loadedFileNames
    : (includeLoadedNames ? collectLoadedFileNamesMap_(false) : undefined);

  return {
    ok: true,
    unchanged: false,
    rev: currentRev,
    pendingCount: files.length,
    recentUploads: recentUploads,
    pendingDeletesProcessed: pendingDeletesProcessed,
    inboxFolderId: primaryId,
    inboxFolderUrl: 'https://drive.google.com/drive/folders/' + primaryId,
    destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
    destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
    destFolders: CATEGORIAS_DEST_FOLDERS_,
    archivedFolderId: driveInv ? (driveInv.archivedFolderId || '') : (typeof getProjectAArchivedFolderIdFast_ === 'function' ? getProjectAArchivedFolderIdFast_() : ''),
    hoja1SkusAdded: skuSync.added || 0,
    hoja1TotalSkus: skuSync.totalHoja1 || 0,
    files: files,
    loadedFileNames: loadedFileNames,
    loadedDriveFiles: driveInv ? driveInv.loadedDriveFiles : undefined,
    archivedFiles: driveInv ? driveInv.archivedFiles : undefined,
    driveSyncComplete: driveInv ? !!driveInv.complete : undefined
  };
}

function handleFotosSyncSkus_(body) {
  const ss = getSpreadsheet_();
  const auth = verifyExclusiveKevinOwner_(ss, body);
  if (!auth.ok) return auth;

  ensureProjectAPublicFolders_(false);

  // Si se proporcionó un SKU puntual recién dado de alta en S Mueblería ERP (aún con 0 stock), consultarlo directo por WCF
  const querySku = String((body && body.querySku) || '').trim().toUpperCase();
  let directErpFound = null;
  if (querySku && querySku.length >= 3) {
    try {
      const wcfProd = buscarProductoPorClaveWcf_(querySku);
      if (wcfProd && wcfProd.IdProducto && String(wcfProd.Clave || '').trim().toUpperCase() === querySku) {
        directErpFound = wcfProd;
        const shPl = ss.getSheetByName('plantilla');
        if (shPl && shPl.getLastColumn() >= 34) {
          const aeVals = shPl.getRange(2, 31, Math.max(1, shPl.getLastRow() - 1), 1).getDisplayValues();
          let existsInPl = false;
          let lastAe = 1;
          for (let i = 0; i < aeVals.length; i++) {
            const cSk = String(aeVals[i][0] || '').trim().toUpperCase();
            if (cSk) {
              lastAe = i + 2;
              if (cSk === querySku) { existsInPl = true; break; }
            }
          }
          if (!existsInPl) {
            const nextAe = lastAe + 1;
            if (shPl.getMaxRows() < nextAe) shPl.insertRowsAfter(shPl.getMaxRows(), nextAe - shPl.getMaxRows());
            shPl.getRange(nextAe, 31, 1, 1).setNumberFormat('@');
            shPl.getRange(nextAe, 31, 1, 4).setValues([[
              querySku,
              String(wcfProd.IdProducto).trim(),
              cleanInvCell_(wcfProd.Nombre) || querySku,
              Number(wcfProd.Precio || 0) || ''
            ]]);
          }
        }
      }
    } catch (eDirectWcf) {}
  }

  let erpSyncRes = { ok: false, newSkusAdded: 0, hoja1SkusAdded: 0 };
  try {
    erpSyncRes = sincronizarInventarioEnVivoDesdeERP({ silentUi: true }) || erpSyncRes;
  } catch (eErp) {}

  const hoja1Res = sincronizarSkusHoja1DesdeInventario_(ss, true);
  const totalAddedHoja1 = ((erpSyncRes && erpSyncRes.hoja1SkusAdded) || 0) + ((hoja1Res && hoja1Res.added) || 0);

  if (totalAddedHoja1 > 0 || (erpSyncRes && erpSyncRes.newSkusAdded > 0)) {
    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: 'SINCRONIZACIÓN DE SKUS EN HOJA "1"',
        estado: '✅ OK',
        usuario: 'Kevin Reyna (' + OWNER_FOTOS_EMAIL_ + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: '+' + totalAddedHoja1 + ' en Hoja "1"',
        detalle: 'SKUs sincronizados desde S Mueblería ERP / INVENTARIO_EN_VIVO hacia Hoja "1" (total: ' + (hoja1Res.totalHoja1 || 0) + ').',
        analisis: 'Fórmulas maestras B2:F2 y F2 intactas.'
      });
    } catch (eHist) {}
  }

  return {
    ok: true,
    erpSynced: !!(erpSyncRes && erpSyncRes.ok),
    invAdded: (erpSyncRes && erpSyncRes.newSkusAdded) || 0,
    hoja1Added: totalAddedHoja1,
    totalHoja1: (hoja1Res && hoja1Res.totalHoja1) || 0,
    directErpSku: directErpFound ? String(directErpFound.Clave || '').toUpperCase() : '',
    timestamp: formatCancunNow_()
  };
}

function handleFotosSubirUploadInbox_(body) {
  try {
    const auth = verifyExclusiveKevinOwner_(null, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const parsed = parseUploadFileDataUrl_(body && body.dataUrl, body && body.fileName, 'archivo-' + Date.now());
    if (!parsed.ok) return parsed;

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let fid = '';
    let createdName = '';
    let sizeBytes = 0;
    let updatedIso = '';
    let nextRev = '';
    let recentUploads = [];
    try {
      ensureProjectAPublicFolders_(false);
      const resolved = resolveSubirInboxFolders_();
      const inbox = resolved.primaryFolder || DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_);
      ensurePublicSharingItem_(inbox);
      const created = inbox.createFile(parsed.blob);
      ensurePublicSharingItem_(created);
      fid = created.getId();
      createdName = String(created.getName() || parsed.fileName).trim();
      sizeBytes = Number(created.getSize() || parsed.sizeBytes || 0) || 0;
      updatedIso = new Date().toISOString();
      nextRev = bumpFotosInboxRev_({ skipRemoteMcpRefresh: true, skipMcpCacheBump: true });
      recentUploads = recordFotosRecentUpload_({
        id: fid,
        fileId: fid,
        targetKey: 'INBOX',
        targetLabel: createdName,
        targetKind: parsed.kind === 'document' ? 'DOCUMENTO' : 'SUBIR_PREN',
        kind: parsed.kind,
        ext: parsed.ext,
        fileName: createdName,
        viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
        thumbUrl: parsed.kind === 'image' ? ('https://lh3.googleusercontent.com/d/' + fid + '=w800') : '',
        destFolderName: 'SUBIR PREN',
        actorEmail: actorEmail,
        ts: Date.now()
      });
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    const isImg = (parsed.kind === 'image');
    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      file: {
        id: fid,
        name: createdName,
        kind: parsed.kind,
        ext: parsed.ext,
        mimeType: parsed.mime,
        sizeBytes: sizeBytes,
        updatedAt: updatedIso,
        viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
        thumbUrl: isImg ? ('https://lh3.googleusercontent.com/d/' + fid + '=w800') : ''
      },
      files: (body && body.skipListReturn) ? undefined : listSubirInboxFilesInternal_()
    };
  } catch (errUpInbox) {
    return {
      ok: false,
      error: (errUpInbox && errUpInbox.message) ? errUpInbox.message : String(errUpInbox)
    };
  }
}

function handleFotosSubirAssign_(body) {
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    const driveFileId = String((body && body.driveFileId) || '').trim();
    if (!skuUpper) {
      return { ok: false, error: 'Selecciona primero el SKU del producto.' };
    }
    if (!driveFileId) {
      return { ok: false, error: 'Selecciona primero una fotografía.' };
    }

    const sh1 = ss.getSheetByName('1');
    if (!sh1) {
      return { ok: false, error: 'No se encontró la hoja "1" en el documento maestro.' };
    }

    ensureProjectAPublicFolders_(false);

    const reqFolderId = String((body && body.targetFolderId) || '').trim();
    const reqDestMeta = reqFolderId
      ? (CATEGORIAS_DEST_FOLDERS_.find((f) => f.id === reqFolderId) || null)
      : null;
    if (reqFolderId && (isForbiddenProjectBFolderId_(reqFolderId) || !reqDestMeta)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Carpeta destino inválida o fuera de CATEGORIAS MUEBLES Y ACCESORIOS.'
      };
    }

    const providedName = String((body && body.productName) || '').trim();
    const providedTipo = String((body && body.tipo) || '').trim();
    const providedCategoria = String((body && body.categoria) || '').trim();
    const providedProveedor = String((body && body.proveedor) || '').trim();
    const hasCompleteFrontMeta = Boolean(providedProveedor && providedCategoria && providedName);
    const sheetInvMeta = hasCompleteFrontMeta
      ? { nombre: '', tipo: '', categoria: '', proveedor: '' }
      : lookupInvMetaFast_(ss, skuUpper);
    const invMeta = {
      nombre: sheetInvMeta.nombre || providedName,
      tipo: sheetInvMeta.tipo || providedTipo,
      categoria: sheetInvMeta.categoria || providedCategoria,
      proveedor: sheetInvMeta.proveedor || providedProveedor
    };

    // Lectura preliminar puntual fuera de ScriptLock para detectar si el archivo ya está usado por otro SKU
    let preSheetProductName = '';
    let isUsedByOtherSku = false;
    try {
      const preLastRow = sh1.getLastRow();
      if (preLastRow >= 3) {
        const preColARng = sh1.getRange(3, 1, preLastRow - 2, 1);
        const preColDRng = sh1.getRange(3, 4, preLastRow - 2, 1);
        if (typeof preColARng.createTextFinder === 'function' && typeof preColDRng.createTextFinder === 'function') {
          const skuHits = preColARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
          for (let h = 0; h < skuHits.length; h++) {
            const rNum = skuHits[h].getRow();
            if (rNum < 3) continue;
            const rVals = sh1.getRange(rNum, 1, 1, 4).getDisplayValues()[0];
            if (!preSheetProductName && rVals[1]) preSheetProductName = String(rVals[1]).trim();
            if (preSheetProductName) break;
          }
          const idHits = preColDRng.createTextFinder(driveFileId).matchEntireCell(false).matchCase(true).findAll();
          for (let d = 0; d < idHits.length; d++) {
            const rNum = idHits[d].getRow();
            if (rNum < 3) continue;
            const rSku = String(sh1.getRange(rNum, 1).getDisplayValue() || '').trim().toUpperCase();
            if (rSku && rSku !== skuUpper) {
              isUsedByOtherSku = true;
              break;
            }
          }
        } else {
          const preVals = sh1.getRange(3, 1, preLastRow - 2, 4).getDisplayValues();
          for (let i = 0; i < preVals.length; i++) {
            const cellSku = String(preVals[i][0] || '').trim().toUpperCase();
            const cellUrl = String(preVals[i][3] || '').trim();
            if (!cellSku) continue;
            if (cellSku === skuUpper) {
              if (!preSheetProductName && preVals[i][1]) preSheetProductName = String(preVals[i][1]).trim();
            } else if (cellUrl && cellUrl.indexOf(driveFileId) !== -1) {
              isUsedByOtherSku = true;
            }
          }
        }
      }
    } catch (ePreScan) {}

    const resolvedDest = resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, reqDestMeta, Boolean(body && body.forceTargetFolderId), {
      forceProductFolder: Boolean(body && (body.isMultiPhoto || Number(body.totalBatchCount) > 1 || body.hasVideo)),
      newFileId: driveFileId,
      productName: providedName
    });
    const destMeta = resolvedDest.meta;
    const destFolder = resolvedDest.folder;
    ensurePublicSharingItemCached_(destFolder, 3600);

    const effectiveName = preSheetProductName || invMeta.nombre || providedName || skuUpper;

    if (isForbiddenProjectBFolderId_(driveFileId)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Aislamiento Proyecto A/B: no se permite mover ni asignar recursos de carpetas de Prompts/Odoo.'
      };
    }
    const srcFile = DriveApp.getFileById(driveFileId);
    const srcCheck = validateProjectASourceFile_(srcFile, 'fotos_subir_assign');
    if (!srcCheck.ok) {
      return srcCheck;
    }

    // Respetar siempre el nombre original de la foto tal como se cargó/colocó
    const origName = String(srcFile.getName() || '').trim();
    const mimeLower = String(srcFile.getMimeType() || '').toLowerCase();
    const fallbackExt = mimeLower.indexOf('png') !== -1 ? '.png' : (mimeLower.indexOf('webp') !== -1 ? '.webp' : '.jpg');
    const preservedFileName = origName || (skuUpper + fallbackExt);

    let file = srcFile;
    const isReadOnlySrc = Boolean(srcCheck.readOnlySource);
    const reuseFromLoaded = isUsedByOtherSku || !!(body && body.fromLoaded) || isReadOnlySrc;

    if (reuseFromLoaded) {
      // Si se toma una foto que ya está cargada en otro SKU o catálogo solo-copia, crear copia limpia en la carpeta destino conservando su nombre original
      try {
        file = srcFile.makeCopy(preservedFileName, destFolder);
      } catch (eCopyLoaded) {
        if (isReadOnlySrc) {
          return {
            ok: false,
            error: 'No se pudo copiar la fotografía desde el catálogo solo-copia sin alterar el original.'
          };
        }
        file = srcFile;
      }
    } else {
      // Mover a su carpeta destino SIN renombrar y borrar únicamente de la carpeta de extracción (SUBIR PREN) para evitar duplicados
      file.moveTo(destFolder);
      cleanDuplicatesInSubirInbox_(file, preservedFileName, body && body.shortcutId, null);
    }

    ensurePublicSharingItem_(file);

    try {
      file.setDescription(
        'SKU: ' + skuUpper +
        ' | Producto: ' + effectiveName +
        ' | Categoría Drive: ' + destMeta.name +
        ' | Asignado por: ' + actorEmail +
        ' | Fecha: ' + formatCancunNow_()
      );
    } catch (eDesc) {}

    const finalFileId = file.getId();
    const finalFileName = String(file.getName() || preservedFileName).trim();
    const driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';

    // Adquirir ScriptLock corto ÚNICAMENTE para lectura/escritura atómica en Hoja "1" (sin bloquear Drive I/O)
    let primaryRowNumber = 0;
    let wasAppended = false;
    let previousUrl = '';
    let formulaResolvedName = effectiveName;
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    try {
      const matchedRows = [];
      let lastSkuRowInColA = 2; // Nunca escribir en fila 1 ni fila 2 (fórmulas maestras)
      let sheetProductName = preSheetProductName;
      const lastRow1 = Math.max(2, sh1.getLastRow());
      const colARng = lastRow1 >= 3 ? sh1.getRange(3, 1, lastRow1 - 2, 1) : null;

      if (colARng && typeof colARng.createTextFinder === 'function') {
        const hits = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
        for (let h = 0; h < hits.length; h++) {
          const rNum = hits[h].getRow();
          if (rNum >= 3) {
            matchedRows.push(rNum);
            if (!previousUrl) previousUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
            if (!sheetProductName) sheetProductName = String(sh1.getRange(rNum, 2).getDisplayValue() || '').trim();
          }
        }
        if (matchedRows.length === 0) {
          const colAVals = colARng.getValues();
          for (let k = colAVals.length - 1; k >= 0; k--) {
            if (String(colAVals[k][0] || '').trim()) {
              lastSkuRowInColA = k + 3;
              break;
            }
          }
        }
      } else if (lastRow1 >= 3) {
        const vals1 = sh1.getRange(3, 1, lastRow1 - 2, 4).getDisplayValues();
        for (let i = 0; i < vals1.length; i++) {
          const rowNum = i + 3;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku) {
            lastSkuRowInColA = rowNum;
            if (cellSku === skuUpper) {
              matchedRows.push(rowNum);
              if (!sheetProductName && vals1[i][1]) sheetProductName = String(vals1[i][1]).trim();
              if (!previousUrl && cellUrl) previousUrl = cellUrl;
            }
          }
        }
      }
      if (sheetProductName) formulaResolvedName = sheetProductName;

      // Escribir URL en Columna D de la hoja "1" sin tocar jamás las fórmulas de Fila 2 (B2, C2, E2, F2)
      if (matchedRows.length > 0) {
        primaryRowNumber = matchedRows[0];
        for (let m = 0; m < matchedRows.length; m++) {
          sh1.getRange(matchedRows[m], 4).setValue(driveViewUrl);
        }
      } else {
        wasAppended = true;
        primaryRowNumber = Math.max(3, lastSkuRowInColA + 1);
        if (primaryRowNumber > sh1.getMaxRows()) {
          sh1.insertRowAfter(sh1.getMaxRows());
        }
        // Solo escribir Columna A (SKU en formato texto '@') y Columna D (LINK FOTO APP) para que B2 y C2 calculen solos
        const colACell = sh1.getRange(primaryRowNumber, 1);
        if (typeof colACell.setNumberFormat === 'function') colACell.setNumberFormat('@');
        colACell.setValue(skuUpper);
        sh1.getRange(primaryRowNumber, 4).setValue(driveViewUrl);
      }

      SpreadsheetApp.flush();
      if (wasAppended) {
        try {
          const bVal = String(sh1.getRange(primaryRowNumber, 2).getDisplayValue() || '').trim();
          if (bVal) formulaResolvedName = bVal;
        } catch (eReadB) {}
      }
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    const prevReplacedId = extractDriveFileIdFromCell_(previousUrl);
    const replacedCleanup = prevReplacedId
      ? trashReplacedProjectAPhotoSafe_(ss, prevReplacedId, finalFileId, skuUpper)
      : { trashed: false, reason: 'none' };

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock hacia Proyecto B (FOTOS MUEBLES / ACESSORIOS / TELAS / MADERAS)
    const projectBMirror = mirrorFileToProjectBOdoo_(file, {
      mirrorType: 'auto',
      sku: skuUpper,
      categoryKey: destMeta.key,
      categoria: invMeta.categoria,
      tipo: invMeta.tipo,
      nombre: formulaResolvedName || effectiveName,
      fileName: finalFileName
    });

    invalidateLoadedFileNamesCache_();
    const nextRev = bumpFotosInboxRev_();
    const recentUploads = recordFotosRecentUpload_({
      id: finalFileId,
      fileId: finalFileId,
      targetKey: skuUpper,
      targetLabel: formulaResolvedName,
      targetKind: 'SKU',
      kind: 'image',
      ext: String(finalFileName.split('.').pop() || 'jpg').toLowerCase(),
      fileName: finalFileName,
      viewUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
      destFolderName: destMeta.name,
      actorEmail: actorEmail,
      ts: Date.now()
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: reuseFromLoaded
          ? 'FOTO TOMADA DE CARGADAS Y ASIGNADA EN HOJA "1"'
          : (wasAppended ? 'NUEVO SKU + FOTO ASIGNADA DESDE SUBIR PREN' : 'FOTO ACTUALIZADA EN HOJA "1" DESDE SUBIR PREN'),
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper + ' · Fila ' + primaryRowNumber,
        detalle: (reuseFromLoaded ? 'Tomada de fotos cargadas hacia "' : 'Movida de SUBIR PREN a "') + destMeta.name + '" conservando nombre "' + finalFileName + '"' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') +
          ' · Guardada en Hoja "1"!D' + primaryRowNumber + ': ' + driveViewUrl,
        analisis: previousUrl
          ? ('Reemplazó link anterior: ' + previousUrl + (replacedCleanup.trashed ? ' · Foto anterior enviada a papelera.' : ''))
          : 'Producto previamente sin foto en Columna D.'
      });
    } catch (eHist) {}
    try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO ASIGNADA A CLAVE', sku: skuUpper, nombre: formulaResolvedName, detalle: 'Foto asignada · ' + (finalFileName || '') + (effectiveDestName ? (' · ' + effectiveDestName) : ''), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      sku: skuUpper,
      productName: formulaResolvedName,
      rowNumber: primaryRowNumber,
      wasAppended: wasAppended,
      reusedLoaded: reuseFromLoaded,
      previousUrl: previousUrl,
      newUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w900',
      fileId: finalFileId,
      fileName: finalFileName,
      destFolderKey: destMeta.key,
      destFolderId: destMeta.id,
      destFolderName: destMeta.name,
      destFolderUrl: 'https://drive.google.com/drive/folders/' + destMeta.id,
      projectBMirror: projectBMirror,
      remainingFiles: (body && body.skipListReturn) ? undefined : listSubirInboxFilesInternal_(),
      timestamp: formatCancunNow_()
    };
  } catch (errAssign) {
    try {
      registrarEventoHistorial_(getSpreadsheet_(), {
        clasificacion: 'FALLO DE CÓDIGO',
        modulo: 'AppsScript · handleFotosSubirAssign_',
        evento: 'ERROR AL ASIGNAR FOTO DESDE SUBIR A HOJA "1"',
        estado: '❌ ERROR',
        usuario: String((body && (body.advisorEmail || body.email)) || OWNER_FOTOS_EMAIL_),
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: String((body && body.sku) || ''),
        detalle: (errAssign && errAssign.message) ? errAssign.message : String(errAssign),
        analisis: analizarCausaFalloCodigo_(errAssign, 'AppsScript · handleFotosSubirAssign_', 'fotos_subir_assign')
      });
    } catch (eLogIgnore) {}
    return {
      ok: false,
      error: (errAssign && errAssign.message) ? errAssign.message : String(errAssign)
    };
  }
}

function handleFotosDirectUploadAssign_(body) {
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    if (!skuUpper) {
      return { ok: false, error: 'Selecciona primero el SKU del producto.' };
    }
    const parsed = parseUploadImageDataUrl_(body && body.dataUrl, body && body.fileName, skuUpper);
    if (!parsed.ok) return parsed;

    const sh1 = ss.getSheetByName('1');
    if (!sh1) {
      return { ok: false, error: 'No se encontró la hoja "1" en el documento maestro.' };
    }

    ensureProjectAPublicFolders_(false);

    // Acomodar automáticamente hacia la carpeta destino configurada para MCP o respaldo de categorías
    const providedDirectName = String((body && body.productName) || '').trim();
    const providedDirectTipo = String((body && body.tipo) || '').trim();
    const providedDirectCategoria = String((body && body.categoria) || '').trim();
    const providedDirectProveedor = String((body && body.proveedor) || '').trim();
    const hasCompleteDirectMeta = Boolean(providedDirectProveedor && providedDirectCategoria && providedDirectName);
    const sheetInvMeta = hasCompleteDirectMeta
      ? { nombre: '', tipo: '', categoria: '', proveedor: '' }
      : lookupInvMetaFast_(ss, skuUpper);
    const invMeta = {
      nombre: sheetInvMeta.nombre || providedDirectName || skuUpper,
      tipo: sheetInvMeta.tipo || providedDirectTipo,
      categoria: sheetInvMeta.categoria || providedDirectCategoria,
      proveedor: sheetInvMeta.proveedor || providedDirectProveedor
    };
    const resolvedDest = resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, null, false, {
      forceProductFolder: Boolean(body && (body.isMultiPhoto || Number(body.totalBatchCount) > 1 || body.hasVideo)),
      productName: providedDirectName
    });
    const destMeta = resolvedDest.meta;
    const destFolder = resolvedDest.folder;
    ensurePublicSharingItemCached_(destFolder, 3600);

    // Adquirir ScriptLock ANTES de crear archivo en Drive para que ningún reintento genere duplicados en Drive
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let createdFile = null;
    let finalFileId = '';
    let finalFileName = '';
    let driveViewUrl = '';
    let previousUrl = '';
    let primaryRowNumber = 0;
    let wasAppended = false;
    let nextRev = '';
    let recentUploads = [];
    try {
      // Crear archivo directamente en su carpeta de categoría conservando exactamente el nombre con que se cargó (0 pasos por SUBIR PREN)
      const created = destFolder.createFile(parsed.blob);
      createdFile = created;
      ensurePublicSharingItem_(created);
      try {
        created.setDescription(
          'SKU: ' + skuUpper +
          ' | Producto: ' + invMeta.nombre +
          ' | Categoría Drive: ' + destMeta.name +
          ' | Subido directo por: ' + actorEmail +
          ' | Fecha: ' + formatCancunNow_()
        );
      } catch (eDesc) {}

      finalFileId = created.getId();
      finalFileName = String(created.getName() || parsed.fileName).trim();
      driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';

      const matchedRows = [];
      const lastRow1 = Math.max(2, sh1.getLastRow());
      const colARng = lastRow1 >= 3 ? sh1.getRange(3, 1, lastRow1 - 2, 1) : null;

      if (colARng && typeof colARng.createTextFinder === 'function') {
        const hits = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
        for (let h = 0; h < hits.length; h++) {
          const rNum = hits[h].getRow();
          if (rNum >= 3) {
            matchedRows.push(rNum);
            if (!previousUrl) previousUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
          }
        }
      } else if (lastRow1 >= 3) {
        const vals1 = sh1.getRange(3, 1, lastRow1 - 2, 4).getValues();
        for (let i = 0; i < vals1.length; i++) {
          if (String(vals1[i][0] || '').trim().toUpperCase() === skuUpper) {
            matchedRows.push(i + 3);
            if (!previousUrl && vals1[i][3]) previousUrl = String(vals1[i][3]).trim();
          }
        }
      }

      if (matchedRows.length > 0) {
        primaryRowNumber = matchedRows[0];
        for (let m = 0; m < matchedRows.length; m++) {
          sh1.getRange(matchedRows[m], 4).setValue(driveViewUrl);
        }
      } else {
        wasAppended = true;
        let lastNonEmptyA = 2;
        if (lastRow1 >= 3) {
          const colAVals = sh1.getRange(3, 1, lastRow1 - 2, 1).getValues();
          for (let k = colAVals.length - 1; k >= 0; k--) {
            if (String(colAVals[k][0] || '').trim()) {
              lastNonEmptyA = k + 3;
              break;
            }
          }
        }
        primaryRowNumber = Math.max(3, lastNonEmptyA + 1);
        if (primaryRowNumber > sh1.getMaxRows()) sh1.insertRowAfter(sh1.getMaxRows());
        const colACell = sh1.getRange(primaryRowNumber, 1);
        if (typeof colACell.setNumberFormat === 'function') colACell.setNumberFormat('@');
        colACell.setValue(skuUpper);
        sh1.getRange(primaryRowNumber, 4).setValue(driveViewUrl);
      }

      SpreadsheetApp.flush();
      invalidateLoadedFileNamesCache_();
      nextRev = bumpFotosInboxRev_();
      recentUploads = recordFotosRecentUpload_({
        id: finalFileId,
        fileId: finalFileId,
        targetKey: skuUpper,
        targetLabel: invMeta.nombre,
        targetKind: 'SKU',
        kind: 'image',
        ext: parsed.ext || 'jpg',
        fileName: finalFileName,
        viewUrl: driveViewUrl,
        thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
        destFolderName: destMeta.name,
        actorEmail: actorEmail,
        ts: Date.now()
      });
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    const prevReplacedId = extractDriveFileIdFromCell_(previousUrl);
    const replacedCleanup = prevReplacedId
      ? trashReplacedProjectAPhotoSafe_(ss, prevReplacedId, finalFileId, skuUpper)
      : { trashed: false, reason: 'none' };
    if (replacedCleanup.recentUploads) recentUploads = replacedCleanup.recentUploads;

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock hacia Proyecto B (FOTOS MUEBLES / ACESSORIOS / TELAS / MADERAS)
    const projectBMirror = mirrorFileToProjectBOdoo_(createdFile, {
      mirrorType: 'auto',
      sku: skuUpper,
      categoryKey: destMeta.key,
      categoria: invMeta.categoria,
      tipo: invMeta.tipo,
      nombre: invMeta.nombre,
      fileName: finalFileName
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: 'SUBIDA DIRECTA RÁPIDA EN HOJA "1"',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper + ' · Fila ' + primaryRowNumber,
        detalle: 'Subida directa a "' + destMeta.name + '" conservando nombre "' + finalFileName + '"' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') +
          ' · Hoja "1"!D' + primaryRowNumber + ': ' + driveViewUrl,
        analisis: previousUrl
          ? ('Reemplazó link anterior: ' + previousUrl + (replacedCleanup.trashed ? ' · Foto anterior enviada a papelera.' : ''))
          : 'Producto previamente sin foto.'
      });
    } catch (eHist) {}
    try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO ASIGNADA A CLAVE', sku: skuUpper, nombre: String((invMeta && invMeta.nombre) || skuUpper), detalle: 'Subida directa · ' + (finalFileName || '') + (effectiveDestName ? (' · ' + effectiveDestName) : ''), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      sku: skuUpper,
      productName: invMeta.nombre,
      rowNumber: primaryRowNumber,
      wasAppended: wasAppended,
      previousUrl: previousUrl,
      newUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w900',
      fileId: finalFileId,
      fileName: finalFileName,
      destFolderKey: destMeta.key,
      destFolderId: destMeta.id,
      destFolderName: destMeta.name,
      destFolderUrl: 'https://drive.google.com/drive/folders/' + destMeta.id,
      projectBMirror: projectBMirror,
      timestamp: formatCancunNow_()
    };
  } catch (errDirect) {
    return {
      ok: false,
      error: (errDirect && errDirect.message) ? errDirect.message : String(errDirect)
    };
  }
}

function handleFotosUploadVisualOverride_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;
    if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
      };
    }
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const ovKey = String(b.overrideKey || b.sku || '').trim().toUpperCase();
    if (!ovKey || !/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(ovKey) || ovKey.length > 80) {
      return { ok: false, error: 'Clave de portada/tela/madera/material/tela-madera inválida.' };
    }
    const kind = String(
      b.kind ||
      (ovKey.indexOf('VFAB:') === 0
        ? 'fabric'
        : (ovKey.indexOf('VWOD:') === 0
          ? 'wood'
          : (ovKey.indexOf('VMAT:') === 0
            ? 'material'
            : (ovKey.indexOf('VTMD:') === 0 ? 'fabric_wood' : 'cover'))))
    ).trim().toLowerCase();
    const label = String(b.label || b.name || ovKey).trim().slice(0, 140);
    const categoryTag = kind === 'fabric'
      ? 'FABRIC_SWATCH'
      : (kind === 'wood'
        ? 'WOOD_SWATCH'
        : (kind === 'material'
          ? 'MATERIAL_SWATCH'
          : (kind === 'fabric_wood' ? 'FABRIC_WOOD_SWATCH' : 'VISUAL_COVER')));

    const sourceInboxFileId = String(b.sourceInboxFileId || '').trim();
    const fromLoaded = !!b.fromLoaded;
    let parsedUpload = null;
    if (sourceInboxFileId) {
      if (isForbiddenProjectBFolderId_(sourceInboxFileId)) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
      }
    } else {
      parsedUpload = parseUploadImageDataUrl_(b.dataUrl, b.fileName, label.replace(/[^a-zA-Z0-9_-]+/g, '_'));
      if (!parsedUpload.ok) return parsedUpload;
    }

    ensureProjectAPublicFolders_(false);
    // Prioridad 1 (Taxonomía 6 carpetas): 1.2 PORTADAS / 3. TELA - MADERA / 4. TELAS / 5. MADERAS / 6. MATERIALES
    let targetFolder = null;
    if (typeof resolveVisualOverrideDestination_ === 'function') {
      const visTaxDest = resolveVisualOverrideDestination_(ovKey, kind);
      if (visTaxDest && visTaxDest.folder) targetFolder = visTaxDest.folder;
    }
    if (!targetFolder) {
      const cotizRootId = (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
        ? COTIZACION_ROOT_FOLDER_ID_
        : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg';
      const customVisFolderId = String(getProp_('MCP_FOTOS_VISUAL_DEST_FOLDER_ID') || '').trim();
      if (customVisFolderId && customVisFolderId !== cotizRootId && !isForbiddenProjectBFolderId_(customVisFolderId)) {
        try {
          const candVisFld = DriveApp.getFolderById(customVisFolderId);
          if (candVisFld && (!candVisFld.isTrashed || !candVisFld.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(candVisFld, 8)) {
            targetFolder = candVisFld;
          }
        } catch (eVisFld) {}
      }
    }
    if (!targetFolder) {
      targetFolder = DriveApp.getFolderById(FOTOS_NUEVAS_CARGADO_FOLDER_ID_);
    }
    ensurePublicSharingItem_(targetFolder);

    let finalFileId = '';
    let finalFileName = '';
    let createdUploadFile = null;

    if (!sourceInboxFileId) {
      // P1-01: subir binario a Drive FUERA del ScriptLock global para evitar contención;
      // si el candado de Sheets está ocupado, se revierte a papelera para que reintentos jamás dupliquen archivos.
      createdUploadFile = targetFolder.createFile(parsedUpload.blob);
      ensurePublicSharingItem_(createdUploadFile);
      try {
        createdUploadFile.setDescription(
          'Visual: ' + ovKey +
          ' | Etiqueta: ' + label +
          ' | Tipo: ' + categoryTag +
          ' | Subido por: ' + actorEmail +
          ' | Fecha: ' + formatCancunNow_()
        );
      } catch (eDesc) {}
      finalFileId = createdUploadFile.getId();
      finalFileName = String(createdUploadFile.getName() || parsedUpload.fileName).trim();
    }

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      if (createdUploadFile) {
        try { createdUploadFile.setTrashed(true); } catch (eRollback) {}
      }
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let visualFileForMirror = createdUploadFile;
    let driveViewUrl = '';
    let saveRes = null;
    let nextRev = '';
    let recentUploads = [];
    let earlyReturn = null;
    try {
      if (sourceInboxFileId) {
        const srcFile = DriveApp.getFileById(sourceInboxFileId);
        const srcCheck = validateProjectASourceFile_(srcFile, 'fotos_upload_visual_override');
        if (!srcCheck.ok) {
          earlyReturn = srcCheck;
        } else {
          finalFileName = String(srcFile.getName() || '').trim();
          let targetVisualFile = srcFile;
          if (srcCheck.readOnlySource) {
            targetVisualFile = srcFile.makeCopy(finalFileName, targetFolder);
          } else if (!fromLoaded) {
            // Mover desde SUBIR PREN a FOTOS NUEVAS CARGADO conservando su nombre y sacándola de SUBIR PREN para no duplicar
            srcFile.moveTo(targetFolder);
            cleanDuplicatesInSubirInbox_(srcFile, finalFileName, b.shortcutId, null);
          }
          ensurePublicSharingItem_(targetVisualFile);
          visualFileForMirror = targetVisualFile;
          finalFileId = targetVisualFile.getId();
        }
      }

      let prevVisualFileId = '';
      if (!earlyReturn) {
        try {
          const curOvMap = readProductOverridesMap_(ss);
          const curOvRec = curOvMap && curOvMap[ovKey];
          if (curOvRec && curOvRec.status !== 'ELIMINADO' && curOvRec.status !== 'ARCHIVADO' && curOvRec.note) {
            prevVisualFileId = extractDriveFileIdFromCell_(String(curOvRec.note));
          }
        } catch (ePrevVis) {}
        driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';
        saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: ovKey,
          op: 'RESTORE',
          name: label,
          category: categoryTag,
          price: '',
          note: driveViewUrl
        }, { skipLock: true });
        invalidateLoadedFileNamesCache_();

        if (!saveRes || !saveRes.ok) {
          earlyReturn = {
            ok: false,
            fileId: finalFileId,
            driveUrl: driveViewUrl,
            error: (saveRes && saveRes.error) || 'Foto subida, pero falló guardar el vínculo.'
          };
        } else {
          nextRev = bumpFotosInboxRev_();
          recentUploads = recordFotosRecentUpload_({
            id: finalFileId,
            fileId: finalFileId,
            targetKey: ovKey,
            targetLabel: label,
            targetKind: kind === 'fabric' ? 'TELA' : (kind === 'wood' ? 'MADERA' : 'PORTADA'),
            kind: 'image',
            ext: (parsedUpload && parsedUpload.ext) || String(finalFileName.split('.').pop() || 'jpg').toLowerCase(),
            fileName: finalFileName,
            viewUrl: driveViewUrl,
            thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
            destFolderName: kind === 'fabric' ? 'Tela' : (kind === 'wood' ? 'Madera' : 'Portada'),
            actorEmail: actorEmail,
            ts: Date.now()
          });
        }
      }
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    if (earlyReturn) return earlyReturn;

    const replacedCleanup = prevVisualFileId
      ? trashReplacedProjectAPhotoSafe_(ss, prevVisualFileId, finalFileId, ovKey)
      : { trashed: false, reason: 'none' };
    if (replacedCleanup.recentUploads) recentUploads = replacedCleanup.recentUploads;

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock:
    // fabric (VFAB:) -> TELAS, wood (VWOD:) -> MADERAS, cover (VCOV:) -> omitido limpiamente
    const projectBMirror = mirrorFileToProjectBOdoo_(visualFileForMirror, {
      mirrorType: kind,
      sku: ovKey,
      overrideKey: ovKey,
      nombre: label,
      fileName: finalFileName
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos (Visuales)',
        evento: 'ASSET VISUAL ACTUALIZADO (' + categoryTag + ')',
        estado: '✅ OK',
        usuario: actorEmail,
        sucursal: 'FOTOS',
        referencia: ovKey,
        detalle: label + ' · Archivo: ' + (finalFileName || finalFileId) + ' (' + (sourceInboxFileId ? (fromLoaded ? 'desde Cargadas' : 'movida desde SUBIR PREN') : 'subida directa') + ')' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') + '.',
        analisis: 'Guardado en Drive Proyecto A y _INV_PRODUCT_OVERRIDES.'
      });
    } catch (eHistVis) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      overrideKey: ovKey,
      fileId: finalFileId,
      fileName: finalFileName,
      driveUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
      override: saveRes.override,
      projectBMirror: projectBMirror,
      removedFromInbox: !!(sourceInboxFileId && !fromLoaded),
      timestamp: formatCancunNow_()
    };
  } catch (errVisUp) {
    return {
      ok: false,
      error: (errVisUp && errVisUp.message) ? errVisUp.message : String(errVisUp)
    };
  }
}

function getProjectAVideosFolderIdFast_() {
  const propKey = 'PROJECT_A_VIDEOS_FOLDER_ID_V1';
  try {
    const cached = CacheService.getScriptCache().get(propKey);
    if (cached && !isForbiddenProjectBFolderId_(cached)) return String(cached).trim();
  } catch (eC) {}
  try {
    const prop = PropertiesService.getScriptProperties().getProperty(propKey);
    if (prop && !isForbiddenProjectBFolderId_(prop)) {
      const cleanProp = String(prop).trim();
      try { CacheService.getScriptCache().put(propKey, cleanProp, 600); } catch (eC2) {}
      return cleanProp;
    }
  } catch (eP) {}
  return '';
}

function resolveOrCreateProjectAVideosFolder_(createIfMissing) {
  const folderName = 'VIDEOS PRODUCTOS';
  const propKey = 'PROJECT_A_VIDEOS_FOLDER_ID_V1';
  const persistVidId = function (fid) {
    const clean = String(fid || '').trim();
    if (!clean) return;
    try { PropertiesService.getScriptProperties().setProperty(propKey, clean); } catch (eP) {}
    try { CacheService.getScriptCache().put(propKey, clean, 600); } catch (eC) {}
  };

  const knownId = getProjectAVideosFolderIdFast_();
  if (knownId) {
    try {
      const fKnown = DriveApp.getFolderById(knownId);
      if (fKnown && (!fKnown.isTrashed || !fKnown.isTrashed()) && !isForbiddenProjectBFolderId_(knownId)) {
        let hasCatRootParent = false;
        const pIt = fKnown.getParents();
        while (pIt && pIt.hasNext()) {
          const pf = pIt.next();
          if (pf && String(pf.getId() || '').trim() === CATEGORIAS_DEST_ROOT_FOLDER_ID_) {
            hasCatRootParent = true;
            break;
          }
        }
        if (hasCatRootParent) {
          return { id: knownId, name: folderName, folder: fKnown };
        }
      }
    } catch (eKnown) {}
  }

  try {
    const rootFld = DriveApp.getFolderById(CATEGORIAS_DEST_ROOT_FOLDER_ID_);
    if (!rootFld || (rootFld.isTrashed && rootFld.isTrashed())) return null;
    const subIt = rootFld.getFolders();
    while (subIt && subIt.hasNext()) {
      const sub = subIt.next();
      if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
      const subId = String(sub.getId() || '').trim();
      if (!subId || isForbiddenProjectBFolderId_(subId)) continue;
      const subNameUpper = String(sub.getName() || '').trim().toUpperCase();
      if (subNameUpper === folderName) {
        ensurePublicSharingItem_(sub);
        persistVidId(subId);
        return { id: subId, name: folderName, folder: sub };
      }
    }
    if (createIfMissing !== false && typeof rootFld.createFolder === 'function') {
      const created = rootFld.createFolder(folderName);
      if (created) {
        ensurePublicSharingItem_(created);
        const createdId = String(created.getId() || '').trim();
        persistVidId(createdId);
        return { id: createdId, name: folderName, folder: created };
      }
    }
  } catch (eVidFld) {}
  return null;
}

function parseUploadVideoDataUrl_(dataUrl, rawNameInput, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:([^;,]*);base64,(.+)$/i);
  if (!m) {
    return { ok: false, error: 'Archivo de video inválido. Selecciona un video o pega un link de Google Drive.' };
  }
  const extMimeMap = {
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
    mxf: 'video/mp4',
    gifv: 'video/mp4'
  };
  const cleanRaw = String(rawNameInput || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const extMatch = cleanRaw.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  const nameExt = extMatch ? extMatch[1] : '';
  const rawMime = String(m[1] || '').trim().toLowerCase();
  const isVideoMime = /^video\/[a-z0-9.+_-]+$/i.test(rawMime);
  const isGenericMime = !rawMime || rawMime === 'application/octet-stream' || rawMime === 'binary/octet-stream' || rawMime === 'application/mxf';
  let mime = '';
  if (isVideoMime) {
    mime = rawMime;
  } else if (isGenericMime && nameExt && extMimeMap[nameExt]) {
    mime = extMimeMap[nameExt];
  } else {
    return { ok: false, error: 'Formato no reconocido como video. Sube cualquier archivo de video o pega un link de Google Drive.' };
  }
  const base64Body = m[2];
  if (base64Body.length > 48000000) {
    return { ok: false, error: 'El video supera el límite de subida directa (35 MB). Súbelo a Google Drive y pega el link aquí.' };
  }
  let ext = nameExt && extMimeMap[nameExt] ? nameExt : '';
  if (!ext) {
    if (mime.indexOf('webm') !== -1) ext = 'webm';
    else if (mime.indexOf('quicktime') !== -1) ext = 'mov';
    else if (mime.indexOf('matroska') !== -1) ext = 'mkv';
    else if (mime.indexOf('msvideo') !== -1 || mime.indexOf('/avi') !== -1) ext = 'avi';
    else if (mime.indexOf('3gpp2') !== -1) ext = '3g2';
    else if (mime.indexOf('3gpp') !== -1) ext = '3gp';
    else if (mime.indexOf('wmv') !== -1) ext = 'wmv';
    else if (mime.indexOf('flv') !== -1) ext = 'flv';
    else if (mime.indexOf('mp2t') !== -1) ext = 'ts';
    else if (mime.indexOf('mpeg') !== -1) ext = 'mpeg';
    else if (mime.indexOf('ogg') !== -1) ext = 'ogv';
    else if (mime.indexOf('m4v') !== -1) ext = 'm4v';
    else ext = 'mp4';
  }
  const baseName = cleanRaw || ((fallbackStem || ('video-' + Date.now())) + '.' + ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  const bytes = Utilities.base64Decode(base64Body);
  return {
    ok: true,
    mime: mime,
    ext: ext,
    fileName: finalName,
    base64: base64Body,
    blob: Utilities.newBlob(bytes, mime, finalName)
  };
}

function uploadVideoToGitHubPagesRepo_(rawSku, parsedVid, actorEmail) {
  try {
    if (getProp_('MCP_ENABLE_LEGACY_GITHUB_VIDEOS') !== '1') {
      return { ok: false, skipped: true, reason: 'mcp_only_base' };
    }
    const ghToken = getProp_('GITHUB_VIDEOS_TOKEN') || getProp_('GITHUB_TOKEN');
    if (!ghToken || typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, skipped: true };
    }
    const owner = getProp_('GITHUB_VIDEOS_OWNER') || (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.GITHUB_OWNER) || 'ikerreyna3942-debug';
    const repo = getProp_('GITHUB_VIDEOS_REPO') || 'creata-videos';
    const branch = getProp_('GITHUB_VIDEOS_BRANCH') || 'main';
    const safeSku = String(rawSku || 'VIDEO').trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '_');
    const safeExt = String((parsedVid && parsedVid.ext) || 'mp4').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'mp4';
    const ghFileName = safeSku + '.' + safeExt;
    const ghPath = 'videos/' + ghFileName;
    const apiUrl = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents/' + ghPath;
    const headers = {
      Authorization: 'Bearer ' + ghToken,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CreataVideosBot'
    };
    let existingSha = '';
    try {
      const getResp = UrlFetchApp.fetch(apiUrl + '?ref=' + encodeURIComponent(branch), {
        method: 'get',
        headers: headers,
        muteHttpExceptions: true
      });
      if (getResp && getResp.getResponseCode() === 200) {
        const meta = JSON.parse(getResp.getContentText() || '{}');
        if (meta && meta.sha) existingSha = String(meta.sha);
      }
    } catch (eSha) {}

    const payloadObj = {
      message: 'Upload video ' + safeSku + ' (' + String(actorEmail || 'app') + ')',
      content: parsedVid.base64,
      branch: branch
    };
    if (existingSha) payloadObj.sha = existingSha;

    const putResp = UrlFetchApp.fetch(apiUrl, {
      method: 'put',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify(payloadObj),
      muteHttpExceptions: true
    });
    const code = putResp ? putResp.getResponseCode() : 0;
    if (code >= 200 && code < 300) {
      return {
        ok: true,
        storage: 'github_pages',
        fileName: ghFileName,
        videoUrl: 'https://' + owner + '.github.io/' + repo + '/' + ghPath + '?v=' + Date.now()
      };
    }
    return { ok: false, status: code };
  } catch (eGhVid) {
    return { ok: false, error: String(eGhVid && eGhVid.message ? eGhVid.message : eGhVid) };
  }
}

function handleFotosSaveProductVideo_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    let auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) {
      const erpMeta = readErpAdvisorsFromPlantilla_(ss);
      const advAuth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
      if (advAuth && advAuth.ok && advAuth.advisor && advAuth.advisor.isAdmin && userHasAdminPerm_(advAuth.advisor, 'gestionProductos')) {
        auth = { ok: true, advisor: advAuth.advisor };
      } else {
        return auth;
      }
    } else if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
      };
    }
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const rawSku = String(b.sku || '').trim().toUpperCase().replace(/^VVID:/i, '');
    if (!rawSku || rawSku.length > 70) {
      return { ok: false, error: 'SKU inválido para video de producto.' };
    }
    const ovKey = 'VVID:' + rawSku;
    const op = String(b.op || 'SAVE').trim().toUpperCase();
    const productName = String(b.productName || b.name || rawSku).trim().slice(0, 140);

    const targetEntries = [];
    const seenTargetSkus = {};
    const pushTargetEntry = function (skRaw, nameRaw) {
      const cleanSk = String(skRaw || '').trim().toUpperCase().replace(/^VVID:/i, '');
      if (!cleanSk || cleanSk.length > 70 || seenTargetSkus[cleanSk]) return;
      if (targetEntries.length >= 60) return;
      seenTargetSkus[cleanSk] = true;
      const cleanNm = String(nameRaw || productName || cleanSk).trim().slice(0, 140) || cleanSk;
      targetEntries.push({
        sku: cleanSk,
        ovKey: 'VVID:' + cleanSk,
        name: cleanNm
      });
    };
    pushTargetEntry(rawSku, productName);
    if (Array.isArray(b.targetItems)) {
      for (let ti = 0; ti < b.targetItems.length; ti++) {
        const itObj = b.targetItems[ti];
        if (!itObj) continue;
        if (typeof itObj === 'string') {
          pushTargetEntry(itObj, '');
        } else if (typeof itObj === 'object') {
          pushTargetEntry(itObj.sku, itObj.productName || itObj.name || '');
        }
      }
    }
    if (Array.isArray(b.skus)) {
      for (let si = 0; si < b.skus.length; si++) {
        pushTargetEntry(b.skus[si], '');
      }
    }

    if (op === 'DELETE') {
      const delLockState = acquireScriptLockSafe_(15000);
      if (!delLockState.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const delLock = delLockState.lock;
      try {
        let primaryDelOverride = null;
        const deletedSkus = [];
        const deletedOverrides = {};
        for (let di = 0; di < targetEntries.length; di++) {
          const entry = targetEntries[di];
          const delRes = handleInvProductOverrideSave_({
            authToken: b.authToken || '',
            advisorEmail: b.advisorEmail || actorEmail,
            accessKey: b.accessKey || '',
            sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
            sku: entry.ovKey,
            op: 'DELETE',
            name: entry.name,
            category: 'PRODUCT_VIDEO',
            price: '',
            note: ''
          }, { skipLock: true });
          if (!delRes || !delRes.ok) {
            if (di === 0) {
              return { ok: false, error: (delRes && delRes.error) || 'No se pudo quitar el video del producto.' };
            }
            continue;
          }
          if (di === 0) primaryDelOverride = delRes.override || null;
          deletedSkus.push(entry.sku);
          if (delRes.override) deletedOverrides[entry.ovKey] = delRes.override;
        }
        const nextRevDel = bumpFotosInboxRev_();
        return {
          ok: true,
          deleted: true,
          rev: nextRevDel,
          sku: rawSku,
          skus: deletedSkus,
          count: deletedSkus.length,
          overrideKey: ovKey,
          videoUrl: '',
          override: primaryDelOverride,
          overrides: deletedOverrides,
          timestamp: formatCancunNow_()
        };
      } finally {
        try { delLock.releaseLock(); } catch (eRelDel) {}
      }
    }

    const rawLink = String(b.videoUrl || b.driveUrl || b.link || '').trim();
    const hasDataUpload = Boolean(b.dataUrl && String(b.dataUrl).trim());
    if (!rawLink && !hasDataUpload) {
      return { ok: false, error: 'Selecciona un archivo de video o pega un link de Google Drive.' };
    }

    let finalFileId = '';
    let finalFileName = '';
    let finalVideoUrl = '';
    let createdUploadFile = null;

    if (hasDataUpload) {
      const parsedVid = parseUploadVideoDataUrl_(b.dataUrl, b.fileName, rawSku.replace(/[^a-zA-Z0-9_-]+/g, '_') + '_video');
      if (!parsedVid.ok) return parsedVid;

      // Subida preferente a GitHub Pages (creata-videos) para streaming MP4 sin bloqueo CORP
      const ghVidRes = uploadVideoToGitHubPagesRepo_(rawSku, parsedVid, actorEmail);
      if (ghVidRes && ghVidRes.ok && ghVidRes.videoUrl) {
        finalFileName = ghVidRes.fileName || parsedVid.fileName;
        finalVideoUrl = ghVidRes.videoUrl;
        // Copia aditiva del video en la carpeta de producto de la nube (fail-safe) cuando MCP_FOTOS_DEST_FOLDER_ID está configurado
        try {
          if (getMcpFotosCloudConfig_().destFolderId) {
            const gInv = lookupInvMetaFast_(ss, rawSku);
            const gMeta = {
              nombre: gInv.nombre || productName,
              tipo: gInv.tipo,
              categoria: gInv.categoria,
              modelo: gInv.modelo,
              proveedor: gInv.proveedor || String(b.proveedor || '').trim()
            };
            const gDest = resolveProjectAUploadDestFolder_(ss, gMeta, rawSku, null, false, { forceProductFolder: true, productName: productName });
            if (gDest && gDest.isMcpCustom && gDest.folder) {
              const gCopy = gDest.folder.createFile(parsedVid.blob);
              ensurePublicSharingItem_(gCopy);
            }
          }
        } catch (eVidCloudMirror) {}
      } else {
        let vidFolderInfo = null;
        // Estructura nube: con MCP_FOTOS_DEST_FOLDER_ID configurado, el video va a <PROVEEDOR>/<SKU - NOMBRE>/ junto con la foto original.
        try {
          if (getMcpFotosCloudConfig_().destFolderId) {
            const vInv = lookupInvMetaFast_(ss, rawSku);
            const vMeta = {
              nombre: vInv.nombre || productName,
              tipo: vInv.tipo,
              categoria: vInv.categoria,
              modelo: vInv.modelo,
              proveedor: vInv.proveedor || String(b.proveedor || '').trim()
            };
            const vDest = resolveProjectAUploadDestFolder_(ss, vMeta, rawSku, null, false, { forceProductFolder: true, productName: productName });
            if (vDest && vDest.isMcpCustom && vDest.folder) vidFolderInfo = { folder: vDest.folder };
          }
        } catch (eVidCloud) { vidFolderInfo = null; }
        if (!vidFolderInfo) vidFolderInfo = resolveOrCreateProjectAVideosFolder_(true);
        if (!vidFolderInfo || !vidFolderInfo.folder) {
          return { ok: false, error: 'No se pudo acceder a la carpeta VIDEOS PRODUCTOS dentro de Proyecto A.' };
        }
        const targetFolder = vidFolderInfo.folder;
        ensurePublicSharingItem_(targetFolder);
        createdUploadFile = targetFolder.createFile(parsedVid.blob);
        ensurePublicSharingItem_(createdUploadFile);
        try {
          createdUploadFile.setDescription(
            'Video producto SKU: ' + rawSku +
            (targetEntries.length > 1 ? (' (+' + (targetEntries.length - 1) + ' módulos)') : '') +
            ' | Producto: ' + productName +
            ' | Subido por: ' + actorEmail +
            ' | Fecha: ' + formatCancunNow_()
          );
        } catch (eDesc) {}
        finalFileId = String(createdUploadFile.getId() || '').trim();
        finalFileName = String(createdUploadFile.getName() || parsedVid.fileName).trim();
        finalVideoUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';
      }
    } else {
      if (/^(?:blob|data|javascript|vbscript|file):/i.test(rawLink)) {
        return { ok: false, error: 'Enlace de video no permitido.' };
      }
      const extractedId = extractDriveFileIdFromCell_(rawLink) || (/^[A-Za-z0-9_-]{20,}$/.test(rawLink) ? rawLink : '');
      if (extractedId) {
        if (isForbiddenProjectBFolderId_(extractedId)) {
          return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: archivo no permitido.' };
        }
        try {
          if (typeof DriveApp !== 'undefined' && DriveApp && typeof DriveApp.getFileById === 'function') {
            const drvFile = DriveApp.getFileById(extractedId);
            if (drvFile) {
              if (isFileInForbiddenProjectBFolder_(drvFile)) {
                return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: el archivo pertenece a una carpeta restringida.' };
              }
              finalFileName = String(drvFile.getName() || '').trim();
              ensurePublicSharingItem_(drvFile);
            }
          }
        } catch (eDrvLink) {}
        finalFileId = extractedId;
        finalVideoUrl = 'https://drive.google.com/file/d/' + extractedId + '/view?usp=sharing';
      } else if (/^https?:\/\/[^\s"'<>]+$/i.test(rawLink)) {
        finalVideoUrl = rawLink;
      } else {
        return { ok: false, error: 'Pega un link válido de Google Drive o una URL https:// del video.' };
      }
    }

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      if (createdUploadFile) {
        try { createdUploadFile.setTrashed(true); } catch (eRollback) {}
      }
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    try {
      let primaryOverride = null;
      const savedSkus = [];
      const savedOverrides = {};
      for (let ti = 0; ti < targetEntries.length; ti++) {
        const entry = targetEntries[ti];
        const saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: entry.ovKey,
          op: 'RESTORE',
          name: entry.name,
          category: 'PRODUCT_VIDEO',
          price: '',
          note: finalVideoUrl
        }, { skipLock: true });

        if (!saveRes || !saveRes.ok) {
          if (ti === 0) {
            if (createdUploadFile) {
              try { createdUploadFile.setTrashed(true); } catch (eRollback2) {}
            }
            return {
              ok: false,
              fileId: finalFileId,
              videoUrl: finalVideoUrl,
              error: (saveRes && saveRes.error) || 'No se pudo guardar el vínculo del video.'
            };
          }
          continue;
        }
        if (ti === 0) primaryOverride = saveRes.override || null;
        savedSkus.push(entry.sku);
        if (saveRes.override) savedOverrides[entry.ovKey] = saveRes.override;
      }

      const nextRev = bumpFotosInboxRev_();
      return {
        ok: true,
        rev: nextRev,
        sku: rawSku,
        skus: savedSkus,
        count: savedSkus.length,
        overrideKey: ovKey,
        fileId: finalFileId,
        fileName: finalFileName,
        videoUrl: finalVideoUrl,
        override: primaryOverride,
        overrides: savedOverrides,
        timestamp: formatCancunNow_()
      };
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }
  } catch (errVid) {
    return {
      ok: false,
      error: (errVid && errVid.message) ? errVid.message : String(errVid)
    };
  }
}

function reubicarFotosSegunSheets_(opts) {
  const cfg = opts || {};
  const startMs = Date.now();
  const timeBudgetMs = Math.max(15000, Math.min(240000, Number(cfg.timeBudgetMs) || 45000));
  const startIndex = Math.max(0, parseInt(String(cfg.startIndex || 0), 10) || 0);
  const maxFiles = Math.max(1, Math.min(600, parseInt(String(cfg.maxFiles || 120), 10) || 120));

  const summary = {
    ok: true,
    foldersPublicUpdated: 0,
    filesChecked: 0,
    filesMoved: 0,
    filesMadePublic: 0,
    subirDuplicatesRemoved: 0,
    visualOverridesPublic: 0,
    nextStartIndex: 0,
    remaining: 0,
    errors: []
  };

  if (startIndex === 0) {
    const pubRes = ensureProjectAPublicFolders_(true);
    summary.foldersPublicUpdated = (pubRes && pubRes.updated) || 0;
  }

  const ss = getSpreadsheet_();
  const shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY || 'INVENTARIO_EN_VIVO');
  const sh1 = ss.getSheetByName('1');
  const invBySku = {};

  if (shInv && shInv.getLastRow() >= 3) {
    const invVals = shInv.getRange(3, 1, shInv.getLastRow() - 2, 7).getValues();
    for (let i = 0; i < invVals.length; i++) {
      const sk = cleanInvCell_(invVals[i][0]).toUpperCase();
      if (!sk || sk === 'SKU') continue;
      invBySku[sk] = {
        tipo: cleanInvCell_(invVals[i][1]),
        nombre: cleanInvCell_(invVals[i][3]),
        categoria: cleanInvCell_(invVals[i][6]),
        photoUrl: String(invVals[i][5] || '').trim()
      };
    }
  }

  // Agrupar por fileId -> categorías destino según Sheets
  const fileEntriesById = {};
  const orderedIds = [];
  const registerSkuFile = (skuUpper, rawUrl, colBName) => {
    const fid = extractDriveFileIdFromCell_(rawUrl);
    if (!fid || isForbiddenProjectBFolderId_(fid)) return;
    const inv = invBySku[skuUpper] || {};
    const dest = resolveCategoryDestFolderForProduct_(inv.categoria || '', inv.tipo || '', inv.nombre || colBName || skuUpper);
    if (!fileEntriesById[fid]) {
      fileEntriesById[fid] = { id: fid, destIds: {}, primaryDest: dest, isVisual: false };
      orderedIds.push(fid);
    }
    fileEntriesById[fid].destIds[dest.id] = dest;
  };

  // Priorizar primero Portadas (VCOV:) y Telas (VFAB:) guardadas en _INV_PRODUCT_OVERRIDES
  // para que siempre queden reparadas en el primer lote sin quedar detrás de miles de SKUs.
  try {
    const ovMap = readProductOverridesMap_(ss);
    Object.keys(ovMap).forEach((k) => {
      const entry = ovMap[k];
      if (!entry || entry.status === 'ELIMINADO' || entry.status === 'ARCHIVADO') return;
      const fid = extractDriveFileIdFromCell_(entry.note);
      if (!fid || isForbiddenProjectBFolderId_(fid) || fileEntriesById[fid]) return;
      fileEntriesById[fid] = {
        id: fid,
        destIds: {},
        primaryDest: { id: FOTOS_NUEVAS_CARGADO_FOLDER_ID_, name: 'FOTOS NUEVAS CARGADO' },
        isVisual: true
      };
      orderedIds.push(fid);
    });
  } catch (eOv) {}

  if (sh1 && sh1.getLastRow() >= 3 && sh1.getLastColumn() >= 4) {
    const vals1 = sh1.getRange(3, 1, sh1.getLastRow() - 2, 4).getDisplayValues();
    for (let i = 0; i < vals1.length; i++) {
      const sk = String(vals1[i][0] || '').trim().toUpperCase();
      const colB = String(vals1[i][1] || '').trim();
      const colD = String(vals1[i][3] || '').trim();
      if (sk && colD) registerSkuFile(sk, colD, colB);
    }
  }

  Object.keys(invBySku).forEach((sk) => {
    if (invBySku[sk].photoUrl) registerSkuFile(sk, invBySku[sk].photoUrl, invBySku[sk].nombre);
  });

  const resolvedInbox = resolveSubirInboxFolders_();
  const inboxMap = Object.assign({}, resolvedInbox.folderIdsMap || {});
  inboxMap[SUBIR_INBOX_FOLDER_ID_] = true;
  const folderObjCache = {};
  const getFolderCached = (fid) => {
    if (!folderObjCache[fid]) {
      folderObjCache[fid] = DriveApp.getFolderById(fid);
      ensurePublicSharingItem_(folderObjCache[fid]);
    }
    return folderObjCache[fid];
  };

  const endIndex = Math.min(orderedIds.length, startIndex + maxFiles);
  let idx = startIndex;
  for (; idx < endIndex; idx++) {
    if ((Date.now() - startMs) >= timeBudgetMs) break;
    const rec = fileEntriesById[orderedIds[idx]];
    if (!rec) continue;
    summary.filesChecked++;
    try {
      const file = DriveApp.getFileById(rec.id);
      if (!file || (file.isTrashed && file.isTrashed())) continue;
      if (isFileInForbiddenProjectBFolder_(file)) continue;

      const shareRes = ensurePublicSharingWithStatus_(file);
      if (shareRes && shareRes.changed) {
        summary.filesMadePublic++;
        if (rec.isVisual) summary.visualOverridesPublic++;
      }

      if (!isFileInProjectAAllowedFolders_(file, inboxMap)) continue;

      const parentIds = [];
      const pIt = file.getParents();
      while (pIt.hasNext()) {
        const pf = pIt.next();
        if (pf) parentIds.push(String(pf.getId() || '').trim());
      }

      const distinctDestIds = Object.keys(rec.destIds);
      const targetDestId = rec.primaryDest && rec.primaryDest.id;
      const isInSubir = parentIds.some((pid) => !!inboxMap[pid]);
      const isAlreadyInTarget = targetDestId && parentIds.indexOf(targetDestId) !== -1;

      if (rec.isVisual) {
        if (isInSubir && targetDestId) {
          const destFld = getFolderCached(targetDestId);
          file.moveTo(destFld);
          summary.filesMoved++;
          summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
        }
      } else if (targetDestId && distinctDestIds.length === 1 && (!isAlreadyInTarget || isInSubir)) {
        // Reubicar sin renombrar hacia la carpeta exacta de su categoría en Sheets
        const destFld = getFolderCached(targetDestId);
        file.moveTo(destFld);
        summary.filesMoved++;
        if (isInSubir) {
          summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
        }
      } else if (isInSubir && targetDestId) {
        // Si estaba compartida entre varias categorías pero aún seguía en SUBIR PREN, sacarla de SUBIR PREN
        const destFld = getFolderCached(targetDestId);
        if (!isAlreadyInTarget) {
          file.moveTo(destFld);
          summary.filesMoved++;
        }
        summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
      }
    } catch (eOne) {
      if (summary.errors.length < 25) {
        summary.errors.push(rec.id + ': ' + String((eOne && eOne.message) || eOne));
      }
    }
  }

  if (summary.filesMoved > 0 || summary.subirDuplicatesRemoved > 0) {
    invalidateLoadedFileNamesCache_();
    bumpFotosInboxRev_();
  }
  summary.nextStartIndex = idx < orderedIds.length ? idx : 0;
  summary.remaining = Math.max(0, orderedIds.length - idx);
  summary.checked = summary.filesChecked;
  summary.moved = summary.filesMoved;
  summary.publicFixed = summary.filesMadePublic + summary.foldersPublicUpdated;
  summary.nextIndex = summary.nextStartIndex;
  return summary;
}

function reubicarFotosSegunSheets() {
  const res = reubicarFotosSegunSheets_({ maxFiles: 500, timeBudgetMs: 240000 });
  Logger.log(JSON.stringify(res));
  return res;
}

function handleFotosReorganizeFromSheets_(body) {
  const ss = getSpreadsheet_();
  const auth = verifyExclusiveKevinOwner_(ss, body);
  if (!auth.ok) return auth;
  return reubicarFotosSegunSheets_({
    startIndex: body && body.startIndex,
    maxFiles: (body && (body.maxFiles || body.maxItems)) || 120,
    timeBudgetMs: 20000
  });
}

function clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmailOpt) {
  const key = String(skuUpper || '').trim().toUpperCase();
  if (!ss || !key || !/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(key)) return false;
  const shOv = ss.getSheetByName(INV_PRODUCT_OVERRIDES_TAB_);
  let clearedVisual = false;
  if (shOv && shOv.getLastRow() >= 2) {
    const valsOv = shOv.getRange(2, 1, shOv.getLastRow() - 1, 8).getValues();
    const emailVal = String(actorEmailOpt || OWNER_FOTOS_EMAIL_ || '').trim();
    for (let vi = 0; vi < valsOv.length; vi++) {
      const rowKey = String(valsOv[vi][0] || '').trim().toUpperCase();
      if (rowKey === key) {
        shOv.getRange(vi + 2, 6).setValue('');
        shOv.getRange(vi + 2, 7).setValue(emailVal);
        shOv.getRange(vi + 2, 8).setValue(formatCancunNow_());
        clearedVisual = true;
        break;
      }
    }
    if (clearedVisual) {
      SpreadsheetApp.flush();
      try { CacheService.getScriptCache().remove(INV_PRODUCT_OVERRIDES_CACHE_KEY_); } catch (eCInv) {}
    }
  }
  return clearedVisual;
}

function trashReplacedProjectAPhotoSafe_(ss, prevFileId, newFileId, excludeKeyUpper) {
  try {
    const oldId = String(prevFileId || '').trim();
    const curId = String(newFileId || '').trim();
    if (!oldId || oldId === curId) return { trashed: false, reason: 'same_or_empty' };
    if (isForbiddenProjectBFolderId_(oldId)) return { trashed: false, reason: 'forbidden_project_b' };

    const sh1 = ss ? ss.getSheetByName('1') : null;
    if (sh1 && sh1.getLastRow() >= 3) {
      const colDRng = sh1.getRange(3, 4, sh1.getLastRow() - 2, 1);
      if (typeof colDRng.createTextFinder === 'function') {
        const hit = colDRng.createTextFinder(oldId).matchEntireCell(false).matchCase(true).findNext();
        if (hit) return { trashed: false, reason: 'used_by_other_sku' };
      } else {
        const valsD = colDRng.getDisplayValues();
        for (let i = 0; i < valsD.length; i++) {
          if (String(valsD[i][0] || '').indexOf(oldId) !== -1) {
            return { trashed: false, reason: 'used_by_other_sku' };
          }
        }
      }
    }

    const exKey = String(excludeKeyUpper || '').trim().toUpperCase();
    try {
      const ovMap = readProductOverridesMap_(ss);
      const ovKeys = Object.keys(ovMap || {});
      for (let i = 0; i < ovKeys.length; i++) {
        const k = String(ovKeys[i] || '').trim().toUpperCase();
        if (exKey && k === exKey) continue;
        const ov = ovMap[ovKeys[i]];
        if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
        if (String(ov.note || '').indexOf(oldId) !== -1) {
          return { trashed: false, reason: 'used_by_override' };
        }
      }
    } catch (eOv) {}

    let oldFile = null;
    try { oldFile = DriveApp.getFileById(oldId); } catch (eGet) { return { trashed: false, reason: 'not_found' }; }
    if (!oldFile || (oldFile.isTrashed && oldFile.isTrashed())) return { trashed: false, reason: 'already_trashed' };

    const check = validateProjectASourceFile_(oldFile, 'fotos_replace_cleanup');
    if (!check.ok || check.readOnlySource) {
      return { trashed: false, reason: check.readOnlySource ? 'read_only_source' : 'forbidden_project_b' };
    }

    const oldName = String(oldFile.getName() || '');
    let trashed = false;
    try {
      oldFile.setTrashed(true);
      trashed = true;
    } catch (eTrash) {
      const pIt = oldFile.getParents();
      while (pIt.hasNext()) {
        try {
          const pf = pIt.next();
          if (!isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
            pf.removeFile(oldFile);
            trashed = true;
          }
        } catch (eRem) {}
      }
    }

    const updatedRecent = trashed ? removeFotosRecentUploadByFileId_(oldId) : null;
    return { trashed: trashed, fileId: oldId, fileName: oldName, recentUploads: updatedRecent };
  } catch (err) {
    return { trashed: false, error: String((err && err.message) || err) };
  }
}

function handleFotosDelete_(body) {
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    let driveFileId = String((body && body.driveFileId) || '').trim();
    const source = String((body && body.source) || '').trim().toUpperCase();
    const keepDriveFile = !!(body && body.keepDriveFile);
    const forceTrash = !!(body && body.forceTrash);

    if (!skuUpper && !driveFileId) {
      return { ok: false, error: 'Falta indicar SKU o ID de archivo a borrar.' };
    }

    const sh1 = ss.getSheetByName('1');
    const rowsToClear = [];
    const clearedRows = [];
    let previousUrl = '';
    let usedByOtherSku = false;
    let usedByVisualOverride = false;
    const isVisualKeyDelete = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(skuUpper);

    if (isVisualKeyDelete && skuUpper && !driveFileId) {
      try {
        const ovMapSelf = readProductOverridesMap_(ss);
        const curVisRec = ovMapSelf[skuUpper];
        const curVisNote = curVisRec ? String(curVisRec.note || '').trim() : '';
        if (curVisNote) {
          const mVis = curVisNote.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || curVisNote.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
          if (mVis && mVis[1]) driveFileId = mVis[1];
          if (!previousUrl) previousUrl = curVisNote;
        }
      } catch (eVisSelf) {}
    }

    // Lectura preliminar fuera de ScriptLock para determinar driveFileId y protecciones
    if (sh1 && sh1.getLastRow() >= 3) {
      const maxScanRows = Math.max(sh1.getLastRow(), 3);
      const vals1 = sh1.getRange(1, 1, maxScanRows, 4).getDisplayValues();

      if (skuUpper && !isVisualKeyDelete) {
        for (let i = 2; i < vals1.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            if (!previousUrl) previousUrl = cellUrl;
            if (!driveFileId) {
              const mId = cellUrl.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || cellUrl.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
              if (mId && mId[1]) driveFileId = mId[1];
            }
            rowsToClear.push(rowNum);
          }
        }
      }

      if (driveFileId) {
        for (let j = 2; j < vals1.length; j++) {
          const otherSku = String(vals1[j][0] || '').trim().toUpperCase();
          const otherUrl = String(vals1[j][3] || '').trim();
          if (otherUrl && otherUrl.indexOf(driveFileId) !== -1 && (!skuUpper || otherSku !== skuUpper)) {
            usedByOtherSku = true;
            break;
          }
        }
      }
    }

    // Proteger archivos que también están referenciados por Portadas (VCOV:) o Muestras (VFAB:/VWOD:/VMAT:/VTMD:) activas en _INV_PRODUCT_OVERRIDES
    if (driveFileId) {
      try {
        const ovMap = readProductOverridesMap_(ss);
        const ovKeys = Object.keys(ovMap);
        for (let oi = 0; oi < ovKeys.length; oi++) {
          const ovKey = String(ovKeys[oi] || '').trim().toUpperCase();
          if (skuUpper && ovKey === skuUpper) continue;
          const ov = ovMap[ovKeys[oi]];
          if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
          const ovNote = String(ov.note || '');
          if (ovNote && ovNote.indexOf(driveFileId) !== -1) {
            usedByVisualOverride = true;
            break;
          }
        }
      } catch (eOvCheck) {}
    }

    // Guardia de aislamiento Proyecto A/B ANTES de modificar Drive o Hoja "1"
    // Excepción 1C: solo con keepDriveFile === true explícito (QUITAR) se permite limpiar la celda de Hoja "1" sin tocar Drive.
    const shortcutId = String((body && body.shortcutId) || '').trim();
    const deleteTargetId = (source === 'INBOX' && shortcutId) ? shortcutId : driveFileId;
    const isExplicitUnlinkOnly = Boolean(body && body.keepDriveFile === true && source !== 'INBOX' && !forceTrash);
    const willTrashDrive = !!(deleteTargetId && !keepDriveFile && !usedByVisualOverride && (source === 'INBOX' || forceTrash || !usedByOtherSku));
    let effectiveWillTrashDrive = willTrashDrive;
    let targetFile = null;
    let unlinkExternalNote = '';
    let readOnlySourcePreserved = false;
    if (deleteTargetId) {
      if (isForbiddenProjectBFolderId_(deleteTargetId)) {
        return {
          ok: false,
          forbiddenFolder: true,
          error: 'Aislamiento Proyecto A/B: no se permite eliminar recursos pertenecientes a carpetas exclusivas de Prompts/Odoo.'
        };
      }
      try {
        targetFile = DriveApp.getFileById(deleteTargetId);
      } catch (eLookupDel) {
        targetFile = null;
      }
      if (targetFile) {
        const delCheck = validateProjectASourceFile_(targetFile, isExplicitUnlinkOnly ? 'fotos_delete:unlink' : 'fotos_delete');
        if (isExplicitUnlinkOnly) {
          effectiveWillTrashDrive = false;
          if (!delCheck.ok) {
            unlinkExternalNote = ' · celda limpiada; archivo fuera de Proyecto A, intacto en Drive.';
          } else if (delCheck.readOnlySource) {
            readOnlySourcePreserved = true;
            unlinkExternalNote = ' · celda limpiada; archivo de origen solo-copia, intacto en Drive.';
          }
        } else if (!delCheck.ok) {
          if (delCheck.forbiddenFolder && skuUpper && delCheck.error && delCheck.error.indexOf('QUITAR') === -1) {
            delCheck.error = delCheck.error + ' Usa QUITAR si solo deseas limpiar la celda de Hoja "1".';
          }
          return delCheck;
        } else if (delCheck.readOnlySource) {
          effectiveWillTrashDrive = false;
          readOnlySourcePreserved = true;
          if (!skuUpper && !isVisualKeyDelete) {
            return {
              ok: false,
              readOnlySource: true,
              error: 'Origen de solo-copia protegido: no se permite enviar a papelera archivos de proveedores. Usa QUITAR en la ficha del SKU.'
            };
          }
          unlinkExternalNote = ' · celda limpiada; archivo de origen solo-copia protegido, intacto en Drive.';
        }
      }
    }

    // Adquirir ScriptLock corto ÚNICAMENTE para limpiar Columna D en Hoja "1" o NOTA en _INV_PRODUCT_OVERRIDES
    if (isVisualKeyDelete && skuUpper) {
      const lockStateVis = acquireScriptLockSafe_(15000);
      if (!lockStateVis.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const lockVis = lockStateVis.lock;
      try {
        if (clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmail)) {
          clearedRows.push('OVERRIDE:' + skuUpper);
        }
      } finally {
        try { lockVis.releaseLock(); } catch (eRelV) {}
      }
    } else if (sh1 && skuUpper && rowsToClear.length > 0) {
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const lock = lockState.lock;
      try {
        const curLast = Math.max(sh1.getLastRow(), 3);
        const curVals = sh1.getRange(1, 1, curLast, 4).getDisplayValues();
        for (let i = 2; i < curVals.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(curVals[i][0] || '').trim().toUpperCase();
          const cellUrl = String(curVals[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            sh1.getRange(rowNum, 4).clearContent();
            clearedRows.push(rowNum);
          }
        }
        if (clearedRows.length > 0) SpreadsheetApp.flush();
      } finally {
        try { lock.releaseLock(); } catch (eRel) {}
      }
    }

    let driveTrashed = false;
    let deletedFileName = '';
    if (effectiveWillTrashDrive && targetFile) {
      try {
        deletedFileName = String(targetFile.getName() || '');
        try {
          targetFile.setTrashed(true);
          driveTrashed = true;
        } catch (eTrash) {
          // Si el archivo pertenece a otro propietario en carpeta compartida, quitarlo solo de carpetas permitidas
          const pIt = targetFile.getParents();
          while (pIt.hasNext()) {
            try {
              const pf = pIt.next();
              if (!isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
                pf.removeFile(targetFile);
                driveTrashed = true;
              }
            } catch (eRemP) {}
          }
        }
      } catch (eGetFile) {}
    }

    try { invalidateLoadedFileNamesCache_(); } catch (eInvCacheDel) {}
    const nextRev = bumpFotosInboxRev_();
    const recentUploads = removeFotosRecentUploadByFileId_(driveFileId);

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: skuUpper ? (isExplicitUnlinkOnly ? 'FOTO QUITADA DE HOJA "1" (COLUMNA D)' : 'FOTO BORRADA DE HOJA "1" (COLUMNA D)') : 'FOTO BORRADA DE SUBIR PREN',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper ? (skuUpper + (clearedRows.length ? (' · Fila ' + clearedRows.join(',')) : '')) : (deletedFileName || driveFileId),
        detalle: (skuUpper ? ('Limpiada Columna D en Hoja "1" para SKU ' + skuUpper + (previousUrl ? (' (' + previousUrl + ')') : '')) : ('Eliminado archivo Drive ' + (deletedFileName || driveFileId))) + (driveTrashed ? ' · Archivo enviado a papelera Drive.' : (unlinkExternalNote || (usedByVisualOverride ? ' · Archivo conservado en Drive (usado por Portada/Tela).' : ''))),
        analisis: 'Fórmulas maestras B2:F2 intactas.'
      });
    } catch (eHistDel) {}
    if (skuUpper) try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO QUITADA DE CLAVE', sku: skuUpper, nombre: '', detalle: (isExplicitUnlinkOnly ? 'Foto desvinculada del producto' : 'Foto borrada del producto'), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      clearedSku: skuUpper,
      clearedRows: clearedRows,
      deletedFileId: driveFileId,
      deletedFileName: deletedFileName,
      driveTrashed: driveTrashed,
      readOnlySourcePreserved: readOnlySourcePreserved,
      usedByOtherSku: usedByOtherSku,
      usedByVisualOverride: usedByVisualOverride,
      remainingFiles: (body && body.skipListReturn) ? [] : listSubirInboxFilesInternal_(),
      timestamp: formatCancunNow_()
    };
  } catch (errDel) {
    return {
      ok: false,
      error: (errDel && errDel.message) ? errDel.message : String(errDel)
    };
  }
}

function isFileInProjectAFolderSet_(file, includeCotizacionRoot, precomputedInboxMap, ancestorMemo) {
  if (!file) return false;
  try {
    const selfId = String((file.getId && file.getId()) || '').trim();
    if (isForbiddenProjectBFolderId_(selfId)) return false;
    const cotizacionRootId = (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
      ? COTIZACION_ROOT_FOLDER_ID_
      : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg';
    const inboxMap = precomputedInboxMap || ((resolveSubirInboxFolders_(ancestorMemo) || {}).folderIdsMap) || {};
    const allowMemo = (ancestorMemo && typeof ancestorMemo === 'object') ? ancestorMemo : null;
    const memoPrefix = includeCotizacionRoot ? '__allow__' : '__active__';
    const isMatchedFolderId = function (fid) {
      return !!(
        fid === SUBIR_INBOX_FOLDER_ID_ ||
        inboxMap[fid] ||
        isDestCategoryFolderId_(fid) ||
        fid === FOTOS_NUEVAS_CARGADO_FOLDER_ID_ ||
        (includeCotizacionRoot && fid === cotizacionRootId)
      );
    };
    const pIt = file.getParents();
    let hasAllowedParent = false;
    const nestedToCheck = [];
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      const pid = String((pf && pf.getId && pf.getId()) || '').trim();
      if (!pid) continue;
      if (isForbiddenProjectBFolderId_(pid)) return false;
      if (isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) return false;
      if (isMatchedFolderId(pid)) {
        hasAllowedParent = true;
      } else {
        nestedToCheck.push({ folder: pf, pid: pid });
      }
    }
    if (hasAllowedParent || nestedToCheck.length === 0) {
      return hasAllowedParent;
    }
    for (let i = 0; i < nestedToCheck.length; i++) {
      const rootItem = nestedToCheck[i];
      const memoKey = memoPrefix + rootItem.pid;
      if (allowMemo && Object.prototype.hasOwnProperty.call(allowMemo, memoKey)) {
        if (allowMemo[memoKey]) return true;
        continue;
      }
      const visited = {};
      const queue = [{ folder: rootItem.folder, depth: 0 }];
      let foundAllowed = false;
      while (queue.length > 0) {
        const cur = queue.shift();
        const cf = cur.folder;
        const cid = String((cf && cf.getId && cf.getId()) || '').trim();
        if (!cid || visited[cid]) continue;
        visited[cid] = true;
        if (isForbiddenProjectBFolderId_(cid)) {
          if (allowMemo) allowMemo[memoKey] = false;
          return false;
        }
        if (isMatchedFolderId(cid)) {
          foundAllowed = true;
          break;
        }
        if (cur.depth < 8) {
          try {
            const gpIt = cf.getParents && cf.getParents();
            while (gpIt && gpIt.hasNext()) {
              const gpf = gpIt.next();
              if (gpf) queue.push({ folder: gpf, depth: cur.depth + 1 });
            }
          } catch (eGpWalk) {}
        }
      }
      if (allowMemo) allowMemo[memoKey] = foundAllowed;
      if (foundAllowed) return true;
    }
    return false;
  } catch (eAllow) {
    return false; // Fail closed if getParents() throws
  }
}

function isFileInProjectAActiveWorkingFolders_(file, precomputedInboxMap, ancestorMemo) {
  return isFileInProjectAFolderSet_(file, false, precomputedInboxMap, ancestorMemo);
}

function isFileInProjectAAllowedFolders_(file, precomputedInboxMap, ancestorMemo) {
  return isFileInProjectAFolderSet_(file, true, precomputedInboxMap, ancestorMemo);
}

function isFileInSupplierCatalogSource_(file, ancestorMemo) {
  if (!file) return false;
  try {
    const selfId = String((file.getId && file.getId()) || '').trim();
    if (isForbiddenProjectBFolderId_(selfId)) return false;
    const provedoresKRootId = (typeof PROVEDORES_K_WORK_FOLDER_ID_ !== 'undefined' && PROVEDORES_K_WORK_FOLDER_ID_)
      ? PROVEDORES_K_WORK_FOLDER_ID_
      : '1GU3Xvy5NofNw0KjWbiz4A4aVy3ozFPKy';
    const fotosProyectoRootId = (typeof FOTOS_PROYECTO_ROOT_FOLDER_ID_ !== 'undefined' && FOTOS_PROYECTO_ROOT_FOLDER_ID_)
      ? FOTOS_PROYECTO_ROOT_FOLDER_ID_
      : '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi';
    const pIt = file.getParents();
    let matchedDirect = false;
    const nestedToCheck = [];
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      const pid = String((pf && pf.getId && pf.getId()) || '').trim();
      if (!pid) continue;
      if (isForbiddenProjectBFolderId_(pid)) return false;
      if (isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) return false;
      if (pid === provedoresKRootId || pid === fotosProyectoRootId) {
        matchedDirect = true;
      } else {
        nestedToCheck.push({ folder: pf, pid: pid });
      }
    }
    if (matchedDirect) return true;
    for (let i = 0; i < nestedToCheck.length; i++) {
      const visited = {};
      const queue = [{ folder: nestedToCheck[i].folder, depth: 0 }];
      let foundSupplierRoot = false;
      while (queue.length > 0) {
        const cur = queue.shift();
        const cf = cur.folder;
        const cid = String((cf && cf.getId && cf.getId()) || '').trim();
        if (!cid || visited[cid]) continue;
        visited[cid] = true;
        if (isForbiddenProjectBFolderId_(cid)) return false;
        if (cid === provedoresKRootId) {
          foundSupplierRoot = true;
          break;
        }
        if (cur.depth < 8) {
          try {
            const gpIt = cf.getParents && cf.getParents();
            while (gpIt && gpIt.hasNext()) {
              const gpf = gpIt.next();
              if (gpf) queue.push({ folder: gpf, depth: cur.depth + 1 });
            }
          } catch (eGpSup) {
            return false;
          }
        }
      }
      if (foundSupplierRoot) return true;
    }
    return false;
  } catch (eSup) {
    return false;
  }
}

function validateProjectASourceFile_(srcFile, contextLabel) {
  if (!srcFile) {
    return { ok: false, error: 'Archivo no encontrado.' };
  }
  const errForbiddenB = 'Aislamiento Proyecto A/B: no se permite operar sobre archivos pertenecientes a carpetas exclusivas de Prompts/Odoo (SUBIR PROPT / SUBIDA DE FOTOS / fotos odoo / TELAS / MADERAS).';
  const errOutsideA = 'Aislamiento Proyecto A: el archivo no pertenece a carpetas permitidas de App #9 (SUBIR PREN, Cotizacipón, Provedores k, CATEGORIAS MUEBLES Y ACCESORIOS o FOTOS NUEVAS CARGADO).';

  if (isFileInForbiddenProjectBFolder_(srcFile)) {
    return { ok: false, forbiddenFolder: true, error: errForbiddenB };
  }
  let isReadOnlySource = false;
  if (!isFileInProjectAAllowedFolders_(srcFile)) {
    if (isFileInSupplierCatalogSource_(srcFile)) {
      isReadOnlySource = true;
    } else {
      return { ok: false, forbiddenFolder: true, error: errOutsideA };
    }
  }

  let mimeLower = '';
  try {
    mimeLower = String((srcFile.getMimeType && srcFile.getMimeType()) || '').toLowerCase();
  } catch (eMime) {
    return { ok: false, forbiddenFolder: true, error: 'No se pudo validar el tipo MIME del archivo (' + String(contextLabel || 'Proyecto A') + ').' };
  }

  if (mimeLower === 'application/vnd.google-apps.shortcut') {
    let targetFile = null;
    try {
      const targetId = String((srcFile.getTargetId && srcFile.getTargetId()) || '').trim();
      if (!targetId) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: acceso directo sin destino válido bloqueado.' };
      }
      if (isForbiddenProjectBFolderId_(targetId)) {
        return { ok: false, forbiddenFolder: true, error: errForbiddenB };
      }
      targetFile = DriveApp.getFileById(targetId);
    } catch (eScTarget) {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: acceso directo roto o inaccesible bloqueado.' };
    }
    if (!targetFile || (targetFile.isTrashed && targetFile.isTrashed())) {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: el destino del acceso directo está en papelera o no es válido.' };
    }
    const targetMime = String((targetFile.getMimeType && targetFile.getMimeType()) || '').toLowerCase();
    if (targetMime === 'application/vnd.google-apps.shortcut') {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: accesos directos encadenados no están permitidos.' };
    }
    if (isFileInForbiddenProjectBFolder_(targetFile)) {
      return { ok: false, forbiddenFolder: true, error: errForbiddenB };
    }
    if (!isFileInProjectAAllowedFolders_(targetFile)) {
      if (isFileInSupplierCatalogSource_(targetFile)) {
        isReadOnlySource = true;
      } else {
        return { ok: false, forbiddenFolder: true, error: errOutsideA };
      }
    }
  }

  return { ok: true, readOnlySource: isReadOnlySource };
}

function handleFotosPhotoAction_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const op = String(b.op || '').trim().toLowerCase();
    if (op !== 'delete' && op !== 'archive' && op !== 'unlink_sku' && op !== 'return_to_inbox' && op !== 'copy') {
      return { ok: false, error: 'Operación de foto no reconocida: ' + op };
    }

    if (op === 'delete') {
      const delRes = handleFotosDelete_(b);
      if (delRes && typeof delRes === 'object') delRes.op = 'delete';
      return delRes;
    }

    const skuUpper = String(b.sku || '').trim().toUpperCase();
    const isVisualKey = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(skuUpper);
    let driveFileId = String(b.driveFileId || '').trim();
    const shortcutId = String(b.shortcutId || '').trim();

    const clearVisualOverridePhotoLocked_ = function () {
      if (!isVisualKey || !skuUpper) return { ok: true, clearedVisual: false };
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        const clearedVisual = clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmail);
        return { ok: true, clearedVisual: clearedVisual };
      } finally {
        try { lock.releaseLock(); } catch (eRelVis) {}
      }
    };

    const moveProjectAFileSafe_ = function (fileObj, destFolder, fileNameStr) {
      try {
        fileObj.moveTo(destFolder);
        ensurePublicSharingItem_(fileObj);
        return { file: fileObj, copiedFallback: false };
      } catch (eMoveShared) {
        const copied = fileObj.makeCopy(fileNameStr, destFolder);
        ensurePublicSharingItem_(copied);
        try {
          const pIt = fileObj.getParents();
          while (pIt && pIt.hasNext()) {
            const pf = pIt.next();
            if (pf && !isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
              try { pf.removeFile(fileObj); } catch (eRemOld) {}
            }
          }
        } catch (eRemPar) {}
        return { file: copied, copiedFallback: true };
      }
    };

    if (op === 'unlink_sku') {
      if (!skuUpper) {
        return { ok: false, error: 'Falta indicar el SKU o portada/tela del cual quitar la fotografía.' };
      }
      if (isVisualKey) {
        if (driveFileId && isForbiddenProjectBFolderId_(driveFileId)) {
          return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
        }
        const clrVis = clearVisualOverridePhotoLocked_();
        if (!clrVis.ok) return clrVis;
        invalidateLoadedFileNamesCache_();
        const nextRevVis = bumpFotosInboxRev_();
        try {
          registrarEventoHistorial_(ss, {
            clasificacion: 'MOVIMIENTO',
            modulo: 'AppsScript · Gestor Fotos Hoja "1"',
            evento: 'FOTO QUITADA DE PORTADA/TELA/MADERA',
            estado: '✅ OK',
            usuario: actorName + ' (' + actorEmail + ')',
            sucursal: 'ADMINISTRACIÓN GENERAL',
            referencia: skuUpper,
            detalle: 'Se quitó la foto asignada en _INV_PRODUCT_OVERRIDES para ' + skuUpper + ' sin borrar el archivo de Drive.',
            analisis: 'Archivo de Drive intacto.'
          });
        } catch (eHistVisUnl) {}
        return {
          ok: true,
          op: 'unlink_sku',
          rev: nextRevVis,
          clearedSku: skuUpper,
          keptInDrive: true,
          driveTrashed: false,
          timestamp: formatCancunNow_()
        };
      }
      if (driveFileId && isForbiddenProjectBFolderId_(driveFileId)) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
      }
      const unlRes = handleFotosDelete_(Object.assign({}, b, { keepDriveFile: true }));
      if (unlRes && unlRes.ok) {
        unlRes.op = 'unlink_sku';
        unlRes.keptInDrive = true;
        unlRes.driveTrashed = false;
      }
      return unlRes;
    }

    const sh1 = ss.getSheetByName('1');
    const rowsToClear = [];
    const clearedRows = [];
    let previousUrl = '';
    let assignedProductName = String(b.productName || b.name || '').trim();
    let usedByOtherSku = false;
    let usedByVisualOverride = false;

    if (sh1 && sh1.getLastRow() >= 3) {
      const maxScanRows = Math.max(sh1.getLastRow(), 3);
      const vals1 = sh1.getRange(1, 1, maxScanRows, 4).getDisplayValues();
      if (skuUpper && !isVisualKey) {
        for (let i = 2; i < vals1.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellName = String(vals1[i][1] || '').trim();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku === skuUpper) {
            if (!assignedProductName && cellName) assignedProductName = cellName;
            if (cellUrl) {
              if (!previousUrl) previousUrl = cellUrl;
              if (!driveFileId) {
                const mId = cellUrl.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || cellUrl.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
                if (mId && mId[1]) driveFileId = mId[1];
              }
              rowsToClear.push(rowNum);
            }
          }
        }
      }
      if (driveFileId) {
        for (let j = 2; j < vals1.length; j++) {
          const otherSku = String(vals1[j][0] || '').trim().toUpperCase();
          const otherUrl = String(vals1[j][3] || '').trim();
          if (otherUrl && otherUrl.indexOf(driveFileId) !== -1 && (!skuUpper || otherSku !== skuUpper)) {
            usedByOtherSku = true;
            break;
          }
        }
      }
    }

    if (isVisualKey) {
      try {
        const ovMapLookup = readProductOverridesMap_(ss);
        const curVisRec = ovMapLookup[skuUpper];
        if (!assignedProductName && curVisRec && curVisRec.name) {
          assignedProductName = String(curVisRec.name || '').trim();
        }
        if (!driveFileId) {
          const curVisNote = curVisRec ? String(curVisRec.note || '').trim() : '';
          if (curVisNote) {
            const mVis = curVisNote.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || curVisNote.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
            if (mVis && mVis[1]) driveFileId = mVis[1];
          }
        }
      } catch (eVisFid) {}
    }
    if (!assignedProductName && skuUpper && !isVisualKey && typeof lookupInvMetaFast_ === 'function') {
      try {
        const invMetaFast = lookupInvMetaFast_(ss, skuUpper);
        if (invMetaFast && invMetaFast.nombre) assignedProductName = String(invMetaFast.nombre || '').trim();
      } catch (eInvMetaAct) {}
    }

    if (!driveFileId) {
      return { ok: false, error: 'Falta ID de archivo en Google Drive para la acción ' + op + '.' };
    }
    if (isForbiddenProjectBFolderId_(driveFileId)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Aislamiento Proyecto A/B: no se permite operar sobre carpetas exclusivas de Prompts/Odoo.'
      };
    }

    if (driveFileId) {
      try {
        const ovMap = readProductOverridesMap_(ss);
        const ovKeys = Object.keys(ovMap);
        for (let oi = 0; oi < ovKeys.length; oi++) {
          const ovKeyCur = String(ovKeys[oi] || '').trim().toUpperCase();
          if (isVisualKey && ovKeyCur === skuUpper) continue;
          const ov = ovMap[ovKeys[oi]];
          if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
          const ovNote = String(ov.note || '');
          if (ovNote && ovNote.indexOf(driveFileId) !== -1) {
            usedByVisualOverride = true;
            break;
          }
        }
      } catch (eOvAct) {}
    }

    let srcFile = null;
    try {
      srcFile = DriveApp.getFileById(driveFileId);
    } catch (eGetSrc) {
      return { ok: false, error: 'El archivo ya no existe o no es accesible en Google Drive.' };
    }
    if (!srcFile || (srcFile.isTrashed && srcFile.isTrashed())) {
      return { ok: false, error: 'El archivo se encuentra en la papelera de Google Drive.' };
    }

    const srcValidation = validateProjectASourceFile_(srcFile, 'fotos_photo_action:' + op);
    if (!srcValidation.ok) return srcValidation;
    const isReadOnlySource = Boolean(srcValidation.readOnlySource);

    if (String((srcFile.getMimeType && srcFile.getMimeType()) || '').toLowerCase() === 'application/vnd.google-apps.shortcut') {
      const targetId = String((srcFile.getTargetId && srcFile.getTargetId()) || '').trim();
      srcFile = DriveApp.getFileById(targetId);
      driveFileId = String(srcFile.getId() || '').trim();
    }

    const origName = String(srcFile.getName() || 'foto.jpg').trim();

    if (op === 'copy') {
      const targetLoc = String(b.targetLocation || 'INBOX').trim().toUpperCase();
      const reqFolderId = String(b.targetFolderId || '').trim();
      let destFldId = SUBIR_INBOX_FOLDER_ID_;
      let destFldName = 'SUBIR PREN';
      if (targetLoc === 'CATEGORY' && reqFolderId && isDestCategoryFolderId_(reqFolderId) && !isForbiddenProjectBFolderId_(reqFolderId)) {
        destFldId = reqFolderId;
        const foundMeta = CATEGORIAS_DEST_FOLDERS_.find((f) => f.id === reqFolderId);
        destFldName = (foundMeta && foundMeta.name) || 'CATEGORIAS MUEBLES Y ACCESORIOS';
      }
      const destFld = DriveApp.getFolderById(destFldId);
      ensurePublicSharingItem_(destFld);
      const copiedFile = srcFile.makeCopy(origName, destFld);
      ensurePublicSharingItem_(copiedFile);
      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const copiedDto = (typeof buildDriveFileItemDto_ === 'function')
        ? buildDriveFileItemDto_(copiedFile, { id: destFldId, name: destFldName })
        : { id: String(copiedFile.getId() || ''), name: origName, viewUrl: 'https://drive.google.com/file/d/' + copiedFile.getId() + '/view?usp=sharing' };

      try {
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'COPIA DE FOTO CREADA EN DRIVE',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Copia creada en "' + destFldName + '" conservando nombre "' + origName + '" (ID: ' + copiedFile.getId() + ').',
          analisis: 'Vínculo actual en Hoja "1" intacto.'
        });
      } catch (eHistCopy) {}

      return {
        ok: true,
        op: 'copy',
        rev: nextRev,
        sourceFileId: driveFileId,
        fileId: String(copiedFile.getId() || ''),
        fileName: origName,
        destFolderId: destFldId,
        destFolderName: destFldName,
        file: copiedDto,
        timestamp: formatCancunNow_()
      };
    }

    const clearSkuLinkIfNeeded = function () {
      if (isVisualKey) {
        return clearVisualOverridePhotoLocked_();
      }
      if (!sh1 || !skuUpper || !rowsToClear.length) return { ok: true };
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        const curLast = Math.max(sh1.getLastRow(), 3);
        const curVals = sh1.getRange(1, 1, curLast, 4).getDisplayValues();
        for (let i = 2; i < curVals.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(curVals[i][0] || '').trim().toUpperCase();
          const cellUrl = String(curVals[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            sh1.getRange(rowNum, 4).clearContent();
            clearedRows.push(rowNum);
          }
        }
        if (clearedRows.length > 0) SpreadsheetApp.flush();
        return { ok: true };
      } finally {
        try { lock.releaseLock(); } catch (eRelAct) {}
      }
    };

    if (op === 'archive') {
      const archMeta = resolveOrCreateProjectAArchivedFolder_(true);
      if (!archMeta || !archMeta.folder) {
        return { ok: false, error: 'No se pudo crear o acceder a la carpeta FOTOS ARCHIVADAS en Google Drive.' };
      }
      const clrState = clearSkuLinkIfNeeded();
      if (!clrState.ok) return clrState;

      let archivedFile = null;
      const isShared = !!(usedByOtherSku || usedByVisualOverride);
      const shouldCopyArchive = !!(isShared || isReadOnlySource);
      if (shouldCopyArchive) {
        archivedFile = srcFile.makeCopy(origName, archMeta.folder);
        ensurePublicSharingItem_(archivedFile);
      } else {
        const mvArch = moveProjectAFileSafe_(srcFile, archMeta.folder, origName);
        cleanDuplicatesInSubirInbox_(srcFile, origName, shortcutId, null);
        archivedFile = mvArch.file;
      }

      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const recentUploads = shouldCopyArchive ? readFotosRecentUploads_() : removeFotosRecentUploadByFileId_(driveFileId);
      const archDto = (typeof buildDriveFileItemDto_ === 'function')
        ? buildDriveFileItemDto_(archivedFile, { id: archMeta.id, name: archMeta.name })
        : { id: String(archivedFile.getId() || ''), name: origName };

      try {
        const archAnalisis = isShared
          ? 'Copiada a archivo porque otro SKU/Portada aún usa el archivo.'
          : (isReadOnlySource
            ? 'Copiada a FOTOS ARCHIVADAS conservando intacto el original en catálogo de solo-copia.'
            : 'Movida a FOTOS ARCHIVADAS dentro de CATEGORIAS MUEBLES Y ACCESORIOS.');
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'FOTO ARCHIVADA EN FOTOS ARCHIVADAS',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Archivada en "' + archMeta.name + '" conservando nombre "' + origName + '"' + (skuUpper ? (' y limpiada de ' + skuUpper) : '') + '.',
          analisis: archAnalisis
        });
      } catch (eHistArch) {}

      return {
        ok: true,
        op: 'archive',
        rev: nextRev,
        recentUploads: recentUploads,
        fileId: String(archivedFile.getId() || ''),
        fileName: origName,
        archivedFolderId: archMeta.id,
        archivedFolderName: archMeta.name,
        clearedSku: skuUpper,
        clearedRows: clearedRows,
        keptCopyForOtherSku: isShared,
        copiedFromReadOnlySource: isReadOnlySource,
        file: archDto,
        timestamp: formatCancunNow_()
      };
    }

    if (op === 'return_to_inbox') {
      const inboxFld = DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_);
      ensurePublicSharingItem_(inboxFld);
      const clrState = clearSkuLinkIfNeeded();
      if (!clrState.ok) return clrState;

      let returnedFile = null;
      const isShared = !!(usedByOtherSku || usedByVisualOverride);
      const isInActiveWorkingFolder = (typeof isFileInProjectAActiveWorkingFolders_ === 'function')
        ? isFileInProjectAActiveWorkingFolders_(srcFile)
        : true;
      const preserveCotizacionBackup = !isInActiveWorkingFolder || isReadOnlySource;
      const shouldCopyToInbox = !!(isShared || preserveCotizacionBackup);
      if (shouldCopyToInbox) {
        returnedFile = srcFile.makeCopy(origName, inboxFld);
        ensurePublicSharingItem_(returnedFile);
      } else {
        const mvRet = moveProjectAFileSafe_(srcFile, inboxFld, origName);
        returnedFile = mvRet.file;
      }

      if ((skuUpper || assignedProductName) && returnedFile && typeof returnedFile.setDescription === 'function') {
        try {
          const metaParts = ['CREATA · Origen App #9'];
          if (skuUpper) metaParts.push('SKU: ' + skuUpper);
          if (assignedProductName) metaParts.push('Producto: ' + assignedProductName);
          metaParts.push('Archivo: ' + origName);
          returnedFile.setDescription(metaParts.join(' · '));
        } catch (eRetDesc) {}
      }

      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const recentUploads = shouldCopyToInbox ? readFotosRecentUploads_() : removeFotosRecentUploadByFileId_(driveFileId);
      const retDto = (typeof buildDriveFileItemDto_ === 'function')
        ? buildDriveFileItemDto_(returnedFile, { id: SUBIR_INBOX_FOLDER_ID_, name: 'SUBIR PREN' })
        : { id: String(returnedFile.getId() || ''), name: origName };

      try {
        const retAnalisis = isShared
          ? 'Otro SKU/Portada seguía usando la foto: se conservó y se colocó ejemplar original en SUBIR PREN.'
          : (isReadOnlySource
            ? 'Foto de origen solo-copia (Provedores k / Fotos de del proyeto): se conservó el original intacto y se creó copia en SUBIR PREN.'
            : (preserveCotizacionBackup
              ? 'Foto de carpeta de respaldo en Cotizacipón: se conservó el original intacto y se creó copia con el mismo nombre en SUBIR PREN.'
              : 'Archivo movido de vuelta a SUBIR PREN sin renombrar.'));
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'FOTO REGRESADA A ARCHIVO ORIGEN (SUBIR PREN)',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Regresada a SUBIR PREN conservando nombre original "' + origName + '"' +
            (skuUpper ? (' y desvinculada de ' + skuUpper) : '') +
            (assignedProductName ? (' (' + assignedProductName + ')') : '') + '.',
          analisis: retAnalisis
        });
      } catch (eHistRet) {}
      if (skuUpper) try {
        if (typeof recordKeyMovementEvent_ === 'function') {
          recordKeyMovementEvent_({ tipo: 'FOTO REGRESADA A SUBIR PREN', sku: skuUpper, nombre: String(assignedProductName || ''), detalle: 'Foto desvinculada y regresada a SUBIR PREN', usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
        }
      } catch (eKmFoto) {}

      return {
        ok: true,
        op: 'return_to_inbox',
        rev: nextRev,
        recentUploads: recentUploads,
        fileId: String(returnedFile.getId() || ''),
        fileName: origName,
        productName: assignedProductName,
        inboxFolderId: SUBIR_INBOX_FOLDER_ID_,
        clearedSku: skuUpper,
        clearedRows: clearedRows,
        keptCopyForOtherSku: isShared,
        copiedFromBackup: preserveCotizacionBackup,
        copiedFromReadOnlySource: isReadOnlySource,
        file: retDto,
        timestamp: formatCancunNow_()
      };
    }

    return { ok: false, error: 'Operación no soportada.' };
  } catch (errAct) {
    return {
      ok: false,
      error: (errAct && errAct.message) ? errAct.message : String(errAct)
    };
  }
}

function hacerPublicasFotosInventario_(opts) {
  const cfg = opts || {};
  const startMs = Date.now();
  const timeBudgetMs = Math.max(30000, Math.min(300000, Number(cfg.timeBudgetMs) || 240000));
  const startIndex = Math.max(0, parseInt(String(cfg.startIndex || 0), 10) || 0);
  const maxFiles = Math.max(1, Math.min(2000, parseInt(String(cfg.maxFiles || 250), 10) || 250));

  const summary = {
    ok: true,
    foldersChecked: 0,
    foldersUpdated: 0,
    filesChecked: 0,
    filesUpdated: 0,
    alreadyPublic: 0,
    errors: [],
    nextStartIndex: 0,
    remaining: 0
  };

  function ensurePublicItem_(item, isFolder) {
    if (!item) return;
    if (isFolder) summary.foldersChecked++;
    else summary.filesChecked++;
    try {
      if (typeof item.getSharingAccess === 'function') {
        const access = item.getSharingAccess();
        if (access === DriveApp.Access.ANYONE_WITH_LINK || access === DriveApp.Access.ANYONE) {
          summary.alreadyPublic++;
          return;
        }
      }
      item.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      if (isFolder) summary.foldersUpdated++;
      else summary.filesUpdated++;
    } catch (eShare) {
      if (summary.errors.length < 30) {
        summary.errors.push((isFolder ? 'folder:' : 'file:') + item.getId() + ' -> ' + String((eShare && eShare.message) || eShare));
      }
    }
  }

  // 1) Carpetas conocidas de fotografías (solo si startIndex === 0)
  const seenFolderIds = {};
  if (startIndex === 0) {
    const folderIds = [
      SUBIR_INBOX_FOLDER_ID_,
      CATEGORIAS_DEST_ROOT_FOLDER_ID_,
      FOTOS_NUEVAS_CARGADO_FOLDER_ID_,
      '1wRhGgjmvRdRG-uVM8WgULScn6hBDmksm', // FONDO BLANCO Y SISTEMA
      '1h0EYNwxabLWFeWt_KECi18WMmdDGwSeh', // MUEBLES FALTANTES ODOO
      '1SonCsCEzZvtIuhbwwRrQ_9WnhLe8DHc9', // PROVEEDORES
      '1EEsV3w-XaKnm3RWPerAqNlcs4d4tm3kv',
      '1i-VknqqeAX2Qj5JKBO5-fEtmxR_h6wQN',
      '1eSoUmv6IqQ7iU5BZPf8drKg6ktD6ESVT',
      '17k8kIyyBcAcYIPpICvU7LXGzKvDDuHUk',
      '1M8xqPRijm_JdsWSsTEPEX3CsgGfvJyDm',
      '1CI3J-86sx9aCW6RX-i1k26mJ52xT_Nyw',
      '1iSJztVhhrNvopTdX5sDcLSolhSnK_VAy' // TELAS ODOO
    ];
    const recurseSubfolderIds = {};
    recurseSubfolderIds[SUBIR_INBOX_FOLDER_ID_] = true;
    recurseSubfolderIds[FOTOS_NUEVAS_CARGADO_FOLDER_ID_] = true;
    recurseSubfolderIds['1wRhGgjmvRdRG-uVM8WgULScn6hBDmksm'] = true;
    recurseSubfolderIds['1h0EYNwxabLWFeWt_KECi18WMmdDGwSeh'] = true;
    recurseSubfolderIds['1SonCsCEzZvtIuhbwwRrQ_9WnhLe8DHc9'] = true;

    for (let i = 0; i < CATEGORIAS_DEST_FOLDERS_.length; i++) {
      if (CATEGORIAS_DEST_FOLDERS_[i] && CATEGORIAS_DEST_FOLDERS_[i].id) {
        folderIds.push(CATEGORIAS_DEST_FOLDERS_[i].id);
      }
    }

    for (let i = 0; i < folderIds.length; i++) {
      const fid = String(folderIds[i] || '').trim();
      if (!fid || seenFolderIds[fid] || isForbiddenProjectBFolderId_(fid)) continue;
      seenFolderIds[fid] = true;
      try {
        const fld = DriveApp.getFolderById(fid);
        if (isFolderOrAncestorForbiddenProjectB_(fld, 8)) continue;
        ensurePublicItem_(fld, true);
        if (recurseSubfolderIds[fid]) {
          const subIt = fld.getFolders();
          while (subIt.hasNext() && (Date.now() - startMs) < timeBudgetMs) {
            const subFld = subIt.next();
            const subId = subFld.getId();
            if (!seenFolderIds[subId] && !isForbiddenProjectBFolderId_(subId) && !isFolderOrAncestorForbiddenProjectB_(subFld, 8)) {
              seenFolderIds[subId] = true;
              ensurePublicItem_(subFld, true);
            }
          }
        }
      } catch (eFld) {
        if (summary.errors.length < 30) {
          summary.errors.push('folder:' + fid + ' -> ' + String((eFld && eFld.message) || eFld));
        }
      }
    }
  }

  // 2) IDs únicos leídos EN SOLO LECTURA: primero _INV_PRODUCT_OVERRIDES (Telas/Portadas), luego INVENTARIO_EN_VIVO Col F y Hoja '1' Cols D y E
  const fileIdSet = {};
  const fileIds = [];
  const addFileId = (raw) => {
    const id = extractDriveFileIdFromCell_(raw);
    if (id && !fileIdSet[id] && !isForbiddenProjectBFolderId_(id)) {
      fileIdSet[id] = true;
      fileIds.push(id);
    }
  };

  try {
    const ss = getSpreadsheet_();
    const shOv = ss.getSheetByName(INV_PRODUCT_OVERRIDES_TAB_);
    if (shOv && shOv.getLastRow() >= 2 && shOv.getLastColumn() >= 6) {
      const colNote = shOv.getRange(2, 6, shOv.getLastRow() - 1, 1).getDisplayValues();
      for (let i = 0; i < colNote.length; i++) addFileId(colNote[i][0]);
    }
    const shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY);
    if (shInv && shInv.getLastRow() >= 3) {
      const colF = shInv.getRange(3, 6, shInv.getLastRow() - 2, 1).getDisplayValues();
      for (let i = 0; i < colF.length; i++) addFileId(colF[i][0]);
    }
    const sh1 = ss.getSheetByName('1');
    if (sh1 && sh1.getLastRow() >= 2 && sh1.getLastColumn() >= 4) {
      const colsToRead = sh1.getLastColumn() >= 5 ? 2 : 1;
      const colDE = sh1.getRange(2, 4, sh1.getLastRow() - 1, colsToRead).getDisplayValues();
      for (let i = 0; i < colDE.length; i++) {
        addFileId(colDE[i][0]);
        if (colsToRead >= 2) addFileId(colDE[i][1]);
      }
    }
  } catch (eRead) {
    summary.errors.push('sheet_read:' + String((eRead && eRead.message) || eRead));
  }

  const endIndex = Math.min(fileIds.length, startIndex + maxFiles);
  let idx = startIndex;
  for (; idx < endIndex; idx++) {
    if ((Date.now() - startMs) >= timeBudgetMs) break;
    const fid = fileIds[idx];
    try {
      const file = DriveApp.getFileById(fid);
      if (isFileInForbiddenProjectBFolder_(file)) continue;
      ensurePublicItem_(file, false);
    } catch (eFile) {
      if (summary.errors.length < 30) {
        summary.errors.push('file:' + fid + ' -> ' + String((eFile && eFile.message) || eFile));
      }
    }
  }

  summary.nextStartIndex = idx < fileIds.length ? idx : 0;
  summary.remaining = Math.max(0, fileIds.length - idx);
  return summary;
}

function isFileAllowedForOverrideShareParche_(drvFile) {
  if (!drvFile) return false;
  if (typeof isFileInAllowedOverrideShareFolder_ === 'function') {
    return isFileInAllowedOverrideShareFolder_(drvFile);
  }
  if (isFileInForbiddenProjectBFolder_(drvFile)) return false;
  if (typeof isFileInProjectAAllowedFolders_ === 'function' && isFileInProjectAAllowedFolders_(drvFile)) {
    return true;
  }
  const extraAllowed = {
    '1iSJztVhhrNvopTdX5sDcLSolhSnK_VAy': true, // TELAS ODOO
    '1umQvzMJLXFiOwSyWL8d5v0aCWDpx8hQT': true, // CONFIG.DRIVE_FOLDER_ID
    '1wRhGgjmvRdRG-uVM8WgULScn6hBDmksm': true, // FONDO BLANCO Y SISTEMA
    '1h0EYNwxabLWFeWt_KECi18WMmdDGwSeh': true  // MUEBLES FALTANTES ODOO
  };
  try {
    const pIt = drvFile.getParents();
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      const pid = String((pf && pf.getId && pf.getId()) || '').trim();
      if (pid && extraAllowed[pid]) return true;
    }
  } catch (ePar) {}
  return false;
}

function handleInvProductOverrideSave_(body, optsInternal) {
  const b = body || {};
  const ss = getSpreadsheet_();
  let auth = verifyExclusiveKevinOwner_(ss, b);
  if (!auth.ok) {
    const erpMeta = readErpAdvisorsFromPlantilla_(ss);
    const advAuth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
    if (advAuth && advAuth.ok && advAuth.advisor && advAuth.advisor.isAdmin && userHasAdminPerm_(advAuth.advisor, 'gestionProductos')) {
      auth = { ok: true, advisor: advAuth.advisor };
    } else {
      return auth;
    }
  } else if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
    return {
      ok: false,
      forbidden: true,
      error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
    };
  }

  const sku = String(b.sku || '').trim().toUpperCase();
  if (!sku || sku.length > 80) {
    return { ok: false, error: 'SKU inválido.' };
  }
  const op = String(b.op || 'SAVE').trim().toUpperCase();
  if (op !== 'SAVE' && op !== 'ARCHIVE' && op !== 'RESTORE' && op !== 'DELETE') {
    return { ok: false, error: 'Operación no permitida: ' + op };
  }

  const isVisualOverrideKey = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(sku);
  const isProductVideoKey = /^VVID:/i.test(sku);
  const isProductGalleryKey = /^VGAL:/i.test(sku);
  const isCoverPiecesKey = /^VCOVP:/i.test(sku);
  if ((isVisualOverrideKey || isProductVideoKey) && op !== 'DELETE' && op !== 'ARCHIVE' && b.note !== undefined) {
    const rawNoteCheck = String(b.note || '').trim();
    if (/^blob:/i.test(rawNoteCheck) || /^data:/i.test(rawNoteCheck)) {
      return { ok: false, error: 'No se permiten enlaces temporales (blob:/data:) en fotos de tela, madera, portada o video.' };
    }
  }

  // Permiso de lectura Drive fuera de ScriptLock y restringido únicamente a carpetas autorizadas de Proyecto A / TELAS ODOO (P1-19)
  const rawCandidateNote = (b.note !== undefined)
    ? (isCoverPiecesKey ? sanitizeOverrideTextCell_(b.note, 2500) : sanitizeOverrideTextCell_(b.note, 900))
    : '';
  if (op !== 'DELETE' && op !== 'ARCHIVE' && rawCandidateNote) {
    try {
      const noteFid = extractDriveFileIdFromCell_(rawCandidateNote);
      if (noteFid && typeof DriveApp !== 'undefined' && DriveApp && typeof DriveApp.getFileById === 'function' && !isForbiddenProjectBFolderId_(noteFid)) {
        const drvFile = DriveApp.getFileById(noteFid);
        if (drvFile && isFileAllowedForOverrideShareParche_(drvFile)) {
          ensurePublicSharingItem_(drvFile);
        }
      }
    } catch (eEnsureVis) {}
  }

  let lock = null;
  const skipLockInternal = !!(optsInternal && optsInternal.skipLock === true);
  if (!skipLockInternal) {
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      return { ok: false, retryable: true, error: 'El servidor está ocupado con otro proceso. Intenta guardar de nuevo en unos segundos.' };
    }
    lock = lockState.lock;
  }
  try {
    const sh = ensureProductOverridesSheet_(ss);
    const lastRow = sh.getLastRow();
    let rowIdx = -1;
    let existingRow = null;
    if (lastRow >= 2) {
      const rows = sh.getRange(2, 1, lastRow - 1, 8).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim().toUpperCase() === sku) {
          rowIdx = i + 2;
          existingRow = rows[i];
          break;
        }
      }
    }

    const prevStatus = existingRow ? String(existingRow[1] || 'VISIBLE').trim().toUpperCase() : 'VISIBLE';
    const reqStatus = String(b.status || '').trim().toUpperCase();
    let nextStatus = prevStatus;
    if (op === 'ARCHIVE') nextStatus = 'ARCHIVADO';
    else if (op === 'DELETE') nextStatus = 'ELIMINADO';
    else if (op === 'RESTORE') nextStatus = 'VISIBLE';
    else if (op === 'SAVE' && (isVisualOverrideKey || isProductVideoKey || isCoverPiecesKey) && (reqStatus === 'ELIMINADO' || reqStatus === 'ARCHIVADO')) nextStatus = reqStatus;
    else if (op === 'SAVE' && (isVisualOverrideKey || isProductVideoKey || isCoverPiecesKey || (prevStatus !== 'ARCHIVADO' && prevStatus !== 'ELIMINADO'))) nextStatus = 'VISIBLE';

    const nextName = (b.name !== undefined)
      ? sanitizeOverrideTextCell_(b.name, 140)
      : (existingRow ? String(existingRow[2] || '').trim() : '');
    const nextCat = (b.category !== undefined)
      ? sanitizeOverrideTextCell_(b.category, 80)
      : (existingRow ? String(existingRow[3] || '').trim() : '');
    let nextPrice = '';
    if (b.price !== undefined && b.price !== null && String(b.price).trim() !== '') {
      const pNum = Number(String(b.price).replace(/[^0-9.]/g, ''));
      if (isFinite(pNum) && pNum >= 0) nextPrice = pNum;
    } else if (b.price === undefined && existingRow && existingRow[4] !== '') {
      nextPrice = existingRow[4];
    }
    const nextNote = (b.note !== undefined)
      ? rawCandidateNote
      : (existingRow ? String(existingRow[5] || '').trim() : '');
    const nowStr = formatCancunNow_();

    const actorEmail = (auth && auth.advisor && auth.advisor.correo) ? String(auth.advisor.correo) : OWNER_FOTOS_EMAIL_;
    const actorName = (auth && auth.advisor && auth.advisor.nombre) ? String(auth.advisor.nombre) : 'Kevin Reyna';

    const rowValues = [[
      sanitizeOverrideTextCell_(sku, 80),
      nextStatus,
      nextName,
      nextCat,
      nextPrice,
      nextNote,
      actorEmail,
      nowStr
    ]];

    if (rowIdx > 0) {
      sh.getRange(rowIdx, 1, 1, 8).setValues(rowValues);
    } else {
      sh.getRange(Math.max(2, lastRow + 1), 1, 1, 8).setValues(rowValues);
    }
    SpreadsheetApp.flush();
    try { CacheService.getScriptCache().remove(INV_PRODUCT_OVERRIDES_CACHE_KEY_); } catch (eClr) {}
    if (typeof bumpMcpFeedCacheGen_ === 'function') {
      try { bumpMcpFeedCacheGen_(); } catch (eGenOv) {}
    }
    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpOv) {}
    }

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'Configuración · Productos Cotizador',
        evento: 'PRODUCTO ' + op + ' (' + nextStatus + ')',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRADOR',
        referencia: sku,
        detalle: 'Estado: ' + nextStatus + (nextName ? (' · Nombre: ' + nextName) : '') + (nextPrice !== '' ? (' · Precio: $' + nextPrice) : ''),
        analisis: 'Guardado en ' + INV_PRODUCT_OVERRIDES_TAB_ + ' sin alterar fórmulas de INVENTARIO_EN_VIVO ni CATALOGO_PRODUCTOS.'
      });
    } catch (eHist) {}

    // Movimiento de clave legible (alta/edición/archivo/restauración/baja de producto) → HISTORIAL + anillo de notificaciones
    try {
      if (!isVisualOverrideKey && !isProductVideoKey && !isProductGalleryKey && !isCoverPiecesKey && typeof registrarMovimientoDeClave_ === 'function') {
        const kmTipo = op === 'DELETE' ? 'PRODUCTO ELIMINADO' : (op === 'ARCHIVE' ? 'PRODUCTO ARCHIVADO' : (op === 'RESTORE' ? 'PRODUCTO RESTAURADO' : (existingRow ? 'PRODUCTO EDITADO' : 'PRODUCTO DADO DE ALTA')));
        registrarMovimientoDeClave_(ss, {
          modulo: 'Configuración · Productos Cotizador',
          tipo: kmTipo,
          evento: 'MOVIMIENTO DE CLAVE · ' + kmTipo,
          sku: sku,
          nombre: nextName,
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRADOR',
          detalle: 'Estado: ' + nextStatus + (nextPrice !== '' ? (' · Precio: $' + nextPrice) : '') + (nextCat ? (' · Categoría: ' + nextCat) : ''),
          analisis: 'Override de producto guardado en ' + INV_PRODUCT_OVERRIDES_TAB_ + '.'
        });
      }
    } catch (eKmOv) {}

    return {
      ok: true,
      sku: sku,
      override: {
        sku: sku,
        status: nextStatus,
        name: nextName.replace(/^'/, ''),
        category: nextCat.replace(/^'/, ''),
        price: nextPrice === '' ? null : Number(nextPrice),
        note: nextNote.replace(/^'/, ''),
        updatedBy: actorEmail,
        updatedAt: nowStr
      }
    };
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (eRel) {} }
  }
}

function handleFotosProductViews_(body) {
  try {
    if (typeof normalizeDriveModelFolderName_ !== 'function') {
      return { ok: false, error: 'Actualiza el despliegue principal de AppsScript_Creata_Drive_Sheets.gs para vistas por modelo.' };
    }
    return { ok: false, error: 'Usa el despliegue maestro AppsScript_Creata_Drive_Sheets.gs.' };
  } catch (ePv) {
    return { ok: false, error: (ePv && ePv.message) ? ePv.message : String(ePv) };
  }
}

function getMcpFotosCloudConfig_() {
  const rawBase = String(
    getProp_('FOTOS_MCP_BASE_URL') ||
    getProp_('FOTOS_MCP_URL') ||
    getProp_('MCP_FOTOS_BASE_URL') ||
    'https://fotos-anipa.kevin-reyna.workers.dev'
  ).trim().replace(/\/+$/, '');
  const safeBase = /^https:\/\//i.test(rawBase) ? rawBase : 'https://fotos-anipa.kevin-reyna.workers.dev';
  const apiKey = String(getProp_('FOTOS_MCP_API_KEY') || getProp_('MCP_API_KEY') || '').trim();
  const cotizRootId = (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
    ? COTIZACION_ROOT_FOLDER_ID_
    : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg';
  const defaultProdId = (typeof COTIZACION_6_FOLDERS_ !== 'undefined' && COTIZACION_6_FOLDERS_ && COTIZACION_6_FOLDERS_.PRODUCTOS)
    ? COTIZACION_6_FOLDERS_.PRODUCTOS.id
    : '1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt';
  const rawDestProp = String(getProp_('MCP_FOTOS_DEST_FOLDER_ID') || '').trim();
  // Nunca usar Cotizacipón ROOT como destino directo de productos: redirigir a `2. Productos generales`
  const destFolderId = (rawDestProp && rawDestProp !== cotizRootId) ? rawDestProp : defaultProdId;
  const visualDestFolderId = String(getProp_('MCP_FOTOS_VISUAL_DEST_FOLDER_ID') || '').trim();
  const organizeByProvider = String(getProp_('MCP_FOTOS_BY_PROVIDER') || '').trim() !== '0';
  return {
    baseUrl: safeBase,
    apiKey: apiKey,
    destFolderId: destFolderId,
    visualDestFolderId: visualDestFolderId,
    organizeByProvider: organizeByProvider
  };
}

function extractDriveFolderIdInputForMcp_(rawInput) {
  const s = String(rawInput || '').trim();
  if (!s) return '';
  const mUrl = s.match(/\/folders\/([a-zA-Z0-9_-]{15,})/);
  if (mUrl && mUrl[1]) return mUrl[1];
  const mId = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (mId && mId[1]) return mId[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(s)) return s;
  return '';
}

function readHoja1OriginalPhotoIdForSku_(ss, skuUpper) {
  try {
    const sku = String(skuUpper || '').trim().toUpperCase();
    const sh1 = ss && typeof ss.getSheetByName === 'function' ? ss.getSheetByName('1') : null;
    if (!sh1 || !sku) return '';
    const lastRow = sh1.getLastRow();
    if (lastRow < 3) return '';
    const colARng = sh1.getRange(3, 1, lastRow - 2, 1);
    if (typeof colARng.createTextFinder === 'function') {
      const hits = colARng.createTextFinder(sku).matchEntireCell(true).matchCase(false).findAll();
      for (let h = 0; h < hits.length; h++) {
        const rNum = hits[h].getRow();
        if (rNum < 3) continue;
        const cellUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
        if (!cellUrl) continue;
        const id = extractDriveFileIdFromCell_(cellUrl);
        if (id) return id;
      }
      return '';
    }
    const vals = sh1.getRange(3, 1, lastRow - 2, 4).getDisplayValues();
    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0] || '').trim().toUpperCase() !== sku) continue;
      const cellUrl = String(vals[i][3] || '').trim();
      if (!cellUrl) continue;
      const id = extractDriveFileIdFromCell_(cellUrl);
      if (id) return id;
    }
  } catch (eOrig) {}
  return '';
}

function buildProductSubfolderName_(skuUpper, nombre) {
  const clean = function (v) { return String(v || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  const sku = clean(skuUpper).toUpperCase();
  let nm = clean(nombre);
  if (nm && sku && nm.toUpperCase().indexOf(sku) === 0) {
    nm = nm.slice(sku.length).replace(/^[\s\-–—_]+/, '').trim();
  }
  const full = nm ? (sku + ' - ' + nm) : sku;
  return full.slice(0, 90).trim();
}

function resolveOrCreateProductSubfolder_(parentFolder, skuUpper, nombre, createIfMissing) {
  if (!parentFolder) return null;
  const folderName = buildProductSubfolderName_(skuUpper, nombre);
  if (!folderName) return null;
  const skuNorm = String(skuUpper || '').trim().toUpperCase();
  const nameNorm = folderName.toUpperCase();
  try {
    if (typeof parentFolder.getFolders === 'function') {
      const it = parentFolder.getFolders();
      while (it && it.hasNext()) {
        const f = it.next();
        if (!f || (f.isTrashed && f.isTrashed())) continue;
        const nm = String(f.getName() || '').trim().toUpperCase();
        if (nm === nameNorm || nm === skuNorm || (skuNorm && nm.indexOf(skuNorm + ' - ') === 0)) {
          ensurePublicSharingItemCached_(f, 3600);
          return f;
        }
      }
    }
  } catch (eScan) {}
  try {
    if (createIfMissing !== false && typeof parentFolder.createFolder === 'function') {
      const created = parentFolder.createFolder(folderName);
      ensurePublicSharingItemCached_(created, 3600);
      return created;
    }
  } catch (eCreate) {}
  return null;
}

function copyOriginalPhotoIntoProductFolder_(productFolder, origFileId, newFileId, copyOpts) {
  try {
    const oid = String(origFileId || '').trim();
    if (!productFolder || !oid || oid === String(newFileId || '').trim()) return { ok: false, skipped: true };
    if (isForbiddenProjectBFolderId_(oid)) return { ok: false, skipped: true };
    const origFile = DriveApp.getFileById(oid);
    if (!origFile) return { ok: false, skipped: true };
    if (!(copyOpts && copyOpts.skipFileForbiddenCheck) && typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(origFile)) {
      return { ok: false, skipped: true };
    }
    const origName = String(origFile.getName() || '').trim();
    try {
      const fit = productFolder.getFiles();
      while (fit && fit.hasNext()) {
        const ex = fit.next();
        if (!ex || (ex.isTrashed && ex.isTrashed())) continue;
        if (String(ex.getId() || '') === oid || (origName && String(ex.getName() || '').trim() === origName)) {
          return { ok: true, alreadyPresent: true };
        }
      }
    } catch (eDedup) {}
    const copy = origFile.makeCopy(origName || ('original_' + oid), productFolder);
    ensurePublicSharingItem_(copy);
    return { ok: true, copied: true, fileId: String(copy.getId() || '') };
  } catch (eCopyOrig) {
    return { ok: false, error: String((eCopyOrig && eCopyOrig.message) || eCopyOrig) };
  }
}

function resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, reqDestMeta, forceTarget, productOpts) {
  const ancestorMemo = {};
  if (forceTarget && reqDestMeta && reqDestMeta.id && !isForbiddenProjectBFolderId_(reqDestMeta.id)) {
    try {
      const forcedFld = DriveApp.getFolderById(reqDestMeta.id);
      if (forcedFld && (!forcedFld.isTrashed || !forcedFld.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(forcedFld, 8, ancestorMemo)) {
        return { meta: reqDestMeta, folder: forcedFld, isMcpCustom: false };
      }
    } catch (eForced) {}
  }

  const cfg = getMcpFotosCloudConfig_();
  const cotizRootId = (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
    ? COTIZACION_ROOT_FOLDER_ID_
    : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg';
  const productosMeta = (typeof resolveCotizacionFolder_ === 'function')
    ? resolveCotizacionFolder_('PRODUCTOS', { silent: true, ancestorMemo: ancestorMemo })
    : null;
  let baseFld = productosMeta ? productosMeta.folder : null;
  let baseFldId = productosMeta ? productosMeta.id : '';
  let baseVerifiedSafe = Boolean(baseFld);

  if (cfg.destFolderId && cfg.destFolderId !== cotizRootId && cfg.destFolderId !== baseFldId && !isForbiddenProjectBFolderId_(cfg.destFolderId)) {
    try {
      const candBase = DriveApp.getFolderById(cfg.destFolderId);
      if (candBase && (!candBase.isTrashed || !candBase.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(candBase, 8, ancestorMemo)) {
        if (!productosMeta || (typeof isFolderDescendantOf_ === 'function' && isFolderDescendantOf_(candBase, productosMeta.id))) {
          baseFld = candBase;
          baseFldId = cfg.destFolderId;
          baseVerifiedSafe = true;
        }
      }
    } catch (eCandBase) {}
  }

  if (baseFld) {
    try {
      if ((!baseFld.isTrashed || !baseFld.isTrashed()) && (baseVerifiedSafe || !isFolderOrAncestorForbiddenProjectB_(baseFld, 8, ancestorMemo))) {
        let targetFld = baseFld;
        let targetKey = 'MCP_DEST';
        const rawProv = String((invMeta && invMeta.proveedor) || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
        if (cfg.organizeByProvider && rawProv) {
          let foundSub = null;
          const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
            ? CacheService.getScriptCache()
            : null;
          const provCacheKey = 'CREATA_PROV_SUB_V1_' + baseFldId + '_' + rawProv.replace(/[^A-Z0-9_-]+/g, '_').slice(0, 80);
          if (scache) {
            try {
              const cachedProvId = String(scache.get(provCacheKey) || '').trim();
              if (cachedProvId && !isForbiddenProjectBFolderId_(cachedProvId)) {
                const cachedProvFld = DriveApp.getFolderById(cachedProvId);
                if (cachedProvFld && (!cachedProvFld.isTrashed || !cachedProvFld.isTrashed())) {
                  foundSub = cachedProvFld;
                }
              }
            } catch (eProvCache) {}
          }
          if (!foundSub) {
            try {
              if (typeof baseFld.getFoldersByName === 'function') {
                const byNameIt = baseFld.getFoldersByName(rawProv);
                while (byNameIt && byNameIt.hasNext()) {
                  const sByName = byNameIt.next();
                  if (sByName && (!sByName.isTrashed || !sByName.isTrashed())) {
                    foundSub = sByName;
                    break;
                  }
                }
              }
              if (!foundSub) {
                const subIt = baseFld.getFolders();
                while (subIt && subIt.hasNext()) {
                  const sub = subIt.next();
                  if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
                  if (String(sub.getName() || '').trim().toUpperCase() === rawProv) {
                    foundSub = sub;
                    break;
                  }
                }
              }
            } catch (eSubScan) {}
            if (!foundSub && typeof baseFld.createFolder === 'function') {
              try {
                foundSub = baseFld.createFolder(rawProv);
              } catch (eSubCreate) {}
            }
            if (foundSub) {
              ensurePublicSharingItemCached_(foundSub, 3600);
              if (scache) {
                try {
                  const fSubId = String((foundSub.getId && foundSub.getId()) || '').trim();
                  if (fSubId && !isForbiddenProjectBFolderId_(fSubId)) {
                    scache.put(provCacheKey, fSubId, 3600);
                  }
                } catch (eProvPut) {}
              }
            }
          }
          if (foundSub) {
            targetFld = foundSub;
            targetKey = 'MCP_PROVIDER_DEST';
          }
        }
        // Estructura nube: <PROVEEDOR>/<SKU - NOMBRE>/ solo cuando hay >1 foto, video o vistas extra explícitas (forceProductFolder).
        let productFolderName = '';
        const pOpts = productOpts || null;
        if (pOpts && skuUpper && pOpts.forceProductFolder) {
          try {
            const origId = (pOpts.existingPhotoId !== undefined)
              ? String(pOpts.existingPhotoId || '').trim()
              : readHoja1OriginalPhotoIdForSku_(ss, skuUpper);
            const hasOtherOriginal = !!origId && origId !== String(pOpts.newFileId || '').trim();
            const prodFld = resolveOrCreateProductSubfolder_(targetFld, skuUpper, (invMeta && invMeta.nombre) || pOpts.productName || '');
            if (prodFld) {
              if (hasOtherOriginal) copyOriginalPhotoIntoProductFolder_(prodFld, origId, pOpts.newFileId);
              targetFld = prodFld;
              targetKey = 'MCP_PRODUCT_DEST';
              productFolderName = String(prodFld.getName() || '');
            }
          } catch (eProdFld) {}
        }
        return {
          meta: {
            key: targetKey,
            id: String(targetFld.getId() || baseFldId),
            name: String(targetFld.getName() || 'MCP FOTOS')
          },
          folder: targetFld,
          isMcpCustom: true,
          productFolderName: productFolderName
        };
      }
    } catch (eMcpDest) {}
  }

  const fallbackMeta = resolveCategoryDestFolderForProduct_(
    invMeta && invMeta.categoria,
    invMeta && invMeta.tipo,
    invMeta && invMeta.nombre
  );
  return {
    meta: fallbackMeta,
    folder: DriveApp.getFolderById(fallbackMeta.id),
    isMcpCustom: false
  };
}

function getMcpFeedCacheGen_() {
  try {
    const g = String(PropertiesService.getScriptProperties().getProperty('MCP_CATALOG_FEED_GEN') || '1').trim();
    return g || '1';
  } catch (e) {
    return '1';
  }
}

function bumpMcpFeedCacheGen_() {
  let next = 1;
  try {
    const props = PropertiesService.getScriptProperties();
    const cur = parseInt(props.getProperty('MCP_CATALOG_FEED_GEN') || '1', 10) || 1;
    next = cur + 1;
    props.setProperty('MCP_CATALOG_FEED_GEN', String(next));
  } catch (e) {}
  try {
    const cache = CacheService.getScriptCache();
    const oldGen = String(Math.max(1, next - 1));
    const keysToDrop = [
      'MCP_CATALOG_FEED_V1',
      'MCP_CATALOG_FEED_V2_META',
      'MCP_CATALOG_FEED_V2_g' + oldGen + '_META'
    ];
    for (let i = 0; i < 12; i++) {
      keysToDrop.push('MCP_CATALOG_FEED_V2_C_' + i);
      keysToDrop.push('MCP_CATALOG_FEED_V2_g' + oldGen + '_C_' + i);
    }
    if (typeof cache.removeAll === 'function') {
      cache.removeAll(keysToDrop);
    } else {
      for (let j = 0; j < keysToDrop.length; j++) cache.remove(keysToDrop[j]);
    }
  } catch (eClr) {}
  return String(next);
}

function notifyMcpCatalogRefresh_(opts) {
  const forceNow = Boolean(opts && opts.force === true);
  const nowMs = Date.now();
  if (!forceNow && notifyMcpCatalogRefresh_._lastMs && (nowMs - notifyMcpCatalogRefresh_._lastMs) < 1200) {
    return { ok: true, throttled: true };
  }
  notifyMcpCatalogRefresh_._lastMs = nowMs;
  bumpMcpFeedCacheGen_();
  const cfg = getMcpFotosCloudConfig_();
  if (!cfg.apiKey || typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
    return { ok: false, skipped: true, reason: 'missing_api_key_or_fetch' };
  }
  try {
    const resp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/refresh', {
      method: 'post',
      headers: {
        'X-API-Key': cfg.apiKey,
        Accept: 'application/json'
      },
      muteHttpExceptions: true
    });
    const code = resp ? resp.getResponseCode() : 0;
    return { ok: code >= 200 && code < 300, status: code };
  } catch (eRef) {
    return { ok: false, error: (eRef && eRef.message) ? eRef.message : String(eRef) };
  }
}

function parseSimpleCsvLinesForMcp_(csvText) {
  const bySku = {};
  const lines = String(csvText || '').split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln) continue;
    const cols = [];
    let cur = '';
    let inQ = false;
    for (let c = 0; c < ln.length; c++) {
      const ch = ln[c];
      if (ch === '"') {
        if (inQ && ln[c + 1] === '"') {
          cur += '"';
          c++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === ',' && !inQ) {
        cols.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    const sk = String(cols[0] || '').trim().toUpperCase();
    const fotoUrl = String(cols[1] || '').trim();
    const driveUrl = String(cols[2] || '').trim();
    const estadoCol = String(cols[3] || '').trim().toUpperCase();
    if (estadoCol === 'ARCHIVADO' || estadoCol === 'ELIMINADO') continue;
    const chosen = driveUrl || fotoUrl;
    if (sk && /^https?:\/\//i.test(chosen)) {
      bySku[sk] = chosen;
    }
  }
  return bySku;
}

function handleMcpCatalogBatch_(body) {
  try {
    const b = body || {};
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        bySku: {},
        items: []
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const thumbWidth = Math.max(100, Math.min(2200, parseInt(b.thumbWidth || b.thumb_width || 900, 10) || 900));
    const rawSkus = Array.isArray(b.skus) ? b.skus : [];
    const allWithPhotos = Boolean(b.allWithPhotos) || rawSkus.length === 0;

    const feedGen = getMcpFeedCacheGen_();
    if (allWithPhotos) {
      const cacheMetaKey = 'MCP_CATALOG_FEED_V2_g' + feedGen + '_META';
      const cacheChunkPrefix = 'MCP_CATALOG_FEED_V2_g' + feedGen + '_C_';
      const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
        ? CacheService.getScriptCache()
        : null;
      if (!b.forceRefresh && scache) {
        try {
          const metaRaw = scache.get(cacheMetaKey);
          if (metaRaw) {
            const metaObj = JSON.parse(metaRaw);
            const nChunks = Number(metaObj && metaObj.chunks || 0);
            if (nChunks > 0 && nChunks <= 12) {
              const keys = [];
              for (let ci = 0; ci < nChunks; ci++) keys.push(cacheChunkPrefix + ci);
              const got = (typeof scache.getAll === 'function') ? (scache.getAll(keys) || {}) : {};
              let joined = '';
              let okAll = true;
              for (let ci = 0; ci < nChunks; ci++) {
                const part = got[cacheChunkPrefix + ci] || (typeof scache.get === 'function' ? scache.get(cacheChunkPrefix + ci) : null);
                if (!part) { okAll = false; break; }
                joined += part;
              }
              if (okAll && joined) {
                const cachedCompact = JSON.parse(joined);
                if (cachedCompact && typeof cachedCompact === 'object') {
                  const expanded = {};
                  const ks = Object.keys(cachedCompact);
                  for (let k = 0; k < ks.length; k++) {
                    const sk = ks[k];
                    const v = String(cachedCompact[sk] || '');
                    expanded[sk] = /^https?:\/\//i.test(v)
                      ? v
                      : ('https://drive.google.com/file/d/' + v + '/view?usp=sharing');
                  }
                  return {
                    ok: true,
                    mcpConnected: true,
                    cached: true,
                    baseUrl: cfg.baseUrl,
                    count: ks.length,
                    bySku: expanded
                  };
                }
              }
            }
          }
        } catch (eReadCache) {}
      }

      const feedResp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/sheet-feed.csv?w=' + thumbWidth, {
        method: 'get',
        headers: {
          'X-API-Key': cfg.apiKey,
          Accept: 'text/csv,application/json'
        },
        muteHttpExceptions: true
      });
      const code = feedResp ? feedResp.getResponseCode() : 0;
      if (code < 200 || code >= 300) {
        return {
          ok: false,
          mcpConnected: false,
          status: code,
          error: 'Servidor MCP respondió HTTP ' + code
        };
      }
      const csvText = String(feedResp.getContentText() || '');
      const bySku = parseSimpleCsvLinesForMcp_(csvText);
      const skuKeys = Object.keys(bySku);
      if (scache && skuKeys.length > 0) {
        try {
          const compact = {};
          for (let k = 0; k < skuKeys.length; k++) {
            const sk = skuKeys[k];
            const u = String(bySku[sk] || '');
            const mId = u.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{15,})/);
            compact[sk] = (mId && mId[1]) ? mId[1] : u;
          }
          const serialized = JSON.stringify(compact);
          const CHUNK_SIZE = 75000;
          const nChunks = Math.ceil(serialized.length / CHUNK_SIZE);
          if (nChunks > 0 && nChunks <= 12) {
            const putObj = {};
            for (let ci = 0; ci < nChunks; ci++) {
              putObj[cacheChunkPrefix + ci] = serialized.slice(ci * CHUNK_SIZE, (ci + 1) * CHUNK_SIZE);
            }
            putObj[cacheMetaKey] = JSON.stringify({ chunks: nChunks, count: skuKeys.length, ts: Date.now() });
            if (typeof scache.putAll === 'function') {
              scache.putAll(putObj, 300);
            } else {
              Object.keys(putObj).forEach(function (pk) { scache.put(pk, putObj[pk], 300); });
            }
          }
        } catch (ePutCache) {}
      }
      return {
        ok: true,
        mcpConnected: true,
        cached: false,
        baseUrl: cfg.baseUrl,
        count: skuKeys.length,
        bySku: bySku
      };
    }

    const cleanSkus = [];
    const seen = {};
    for (let i = 0; i < rawSkus.length; i++) {
      const sk = String(rawSkus[i] || '').trim().toUpperCase();
      if (sk && !seen[sk]) {
        seen[sk] = true;
        cleanSkus.push(sk);
        if (cleanSkus.length >= 2000) break;
      }
    }
    const batchResp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/batch', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'X-API-Key': cfg.apiKey,
        Accept: 'application/json'
      },
      payload: JSON.stringify({
        skus: cleanSkus,
        thumb_width: thumbWidth,
        check_status: Boolean(b.checkStatus || b.check_status)
      }),
      muteHttpExceptions: true
    });
    const batchCode = batchResp ? batchResp.getResponseCode() : 0;
    if (batchCode < 200 || batchCode >= 300) {
      return {
        ok: false,
        mcpConnected: false,
        status: batchCode,
        error: 'Servidor MCP respondió HTTP ' + batchCode
      };
    }
    const parsed = JSON.parse(String(batchResp.getContentText() || '{}'));
    const bySkuOut = (parsed && parsed.by_sku && typeof parsed.by_sku === 'object') ? parsed.by_sku : {};
    let itemsOut = Array.isArray(parsed.items) ? parsed.items : [];
    let foundCount = Number(parsed.found_with_photo || 0);
    let sourceOut = parsed.source || 'mcp';

    if (foundCount === 0 && cleanSkus.length > 0 && cleanSkus.length <= 40 && typeof UrlFetchApp.fetchAll === 'function') {
      const cache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
        ? CacheService.getScriptCache()
        : null;
      const toFetch = [];
      const cacheKeys = cleanSkus.map(function (sk) { return 'MCP_SKU_g' + feedGen + '_' + sk; });
      const cachedMap = (cache && typeof cache.getAll === 'function') ? (cache.getAll(cacheKeys) || {}) : {};
      for (let i = 0; i < cleanSkus.length; i++) {
        const sk = cleanSkus[i];
        const rawCached = cachedMap['MCP_SKU_g' + feedGen + '_' + sk];
        if (rawCached) {
          try {
            const cObj = JSON.parse(rawCached);
            if (cObj && cObj.estado === 'disponible' && (cObj.drive_view_url || cObj.thumbnail_url)) {
              bySkuOut[sk] = cObj;
              foundCount++;
            }
          } catch (eC) {}
        } else {
          toFetch.push(sk);
        }
      }
      if (toFetch.length > 0) {
        const reqs = toFetch.map(function (sk) {
          return {
            url: cfg.baseUrl + '/api/v1/catalog/sku/' + encodeURIComponent(sk) + '?check_status=false',
            method: 'get',
            headers: { 'X-API-Key': cfg.apiKey, Accept: 'application/json' },
            muteHttpExceptions: true
          };
        });
        try {
          const resps = UrlFetchApp.fetchAll(reqs);
          const toPutCache = {};
          for (let j = 0; j < resps.length; j++) {
            const sk = toFetch[j];
            const rr = resps[j];
            if (!rr || rr.getResponseCode() < 200 || rr.getResponseCode() >= 300) continue;
            try {
              const d = JSON.parse(String(rr.getContentText() || '{}'));
              const prim = (d && d.primary_photo && typeof d.primary_photo === 'object') ? d.primary_photo : null;
              if (prim && (prim.file_id || prim.drive_view_url || prim.thumbnail_url)) {
                const entry = {
                  sku: sk,
                  nombre: String(d.nombre || ''),
                  file_id: String(prim.file_id || ''),
                  thumbnail_url: String(prim.thumbnail_url || ''),
                  drive_view_url: String(prim.drive_view_url || ''),
                  content_path: String(prim.content_path || ''),
                  estado: String(prim.estado || d.estado_foto_principal || 'disponible'),
                  source: String(prim.source || prim.tier || 'drive_cotizacion')
                };
                bySkuOut[sk] = entry;
                foundCount++;
                toPutCache['MCP_SKU_g' + feedGen + '_' + sk] = JSON.stringify(entry);
              } else {
                toPutCache['MCP_SKU_g' + feedGen + '_' + sk] = JSON.stringify({ sku: sk, estado: 'sin_foto' });
              }
            } catch (eItemParse) {}
          }
          if (cache && Object.keys(toPutCache).length > 0 && typeof cache.putAll === 'function') {
            try { cache.putAll(toPutCache, 600); } catch (ePutAll) {}
          }
        } catch (eFetchAll) {}
      }
      if (foundCount > 0) {
        sourceOut = 'hybrid_drive_sku_parallel';
        itemsOut = cleanSkus.map(function (sk) {
          return bySkuOut[sk] || { sku: sk, estado: 'sin_foto' };
        });
      }
    }

    return {
      ok: true,
      mcpConnected: true,
      baseUrl: cfg.baseUrl,
      source: sourceOut,
      foundWithPhoto: foundCount,
      bySku: bySkuOut,
      items: itemsOut
    };
  } catch (errMcpBatch) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errMcpBatch && errMcpBatch.message) ? errMcpBatch.message : String(errMcpBatch)
    };
  }
}

function handleMcpCatalogAssets_(body) {
  try {
    const b = body || {};
    const category = String(b.category || 'all').trim().toLowerCase();
    if (category === 'archivadas' || category === '1.1') {
      return { ok: false, error: 'La categoría archivadas está excluida de los feeds activos.' };
    }
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        category: category,
        total: 0,
        items: []
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const q = String(b.q || '').trim();
    const supplier = String(b.supplier || '').trim();
    const sku = String(b.sku || '').trim().toUpperCase();
    const page = Math.max(1, parseInt(b.page || 1, 10) || 1);
    const pageSize = Math.max(1, Math.min(200, parseInt(b.pageSize || b.page_size || 200, 10) || 200));
    const w = Math.max(100, Math.min(2200, parseInt(b.w || b.thumbWidth || 900, 10) || 900));

    const feedGen = getMcpFeedCacheGen_();
    const canWriteCache = !q && !supplier && !sku && page >= 1 && page <= 5;
    const canReadCache = !b.forceRefresh && canWriteCache;
    const cacheKey = 'MCP_ASSETS_g' + feedGen + '_' + category + '_p' + page + '_' + w;
    const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
      ? CacheService.getScriptCache()
      : null;
    if (canReadCache && scache) {
      try {
        const cachedRaw = scache.get(cacheKey);
        if (cachedRaw) {
          const cachedObj = JSON.parse(cachedRaw);
          if (cachedObj && Array.isArray(cachedObj.items)) {
            return Object.assign({ ok: true, mcpConnected: true, cached: true, baseUrl: cfg.baseUrl }, cachedObj);
          }
        }
      } catch (eCacheRead) {}
    }

    const qs = [
      'category=' + encodeURIComponent(category),
      'page=' + page,
      'page_size=' + pageSize,
      'w=' + w
    ];
    if (q) qs.push('q=' + encodeURIComponent(q));
    if (supplier) qs.push('supplier=' + encodeURIComponent(supplier));
    if (sku) qs.push('sku=' + encodeURIComponent(sku));

    const resp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/assets?' + qs.join('&'), {
      method: 'get',
      headers: { 'X-API-Key': cfg.apiKey, Accept: 'application/json' },
      muteHttpExceptions: true
    });
    const code = resp ? resp.getResponseCode() : 0;
    if (code < 200 || code >= 300) {
      return { ok: false, mcpConnected: false, status: code, error: 'Servidor MCP respondió HTTP ' + code };
    }
    const parsed = JSON.parse(String(resp.getContentText() || '{}'));
    const outPayload = {
      rev: parsed.rev || null,
      category: parsed.category || category,
      total: Number(parsed.total || 0),
      page: Number(parsed.page || page),
      page_size: Number(parsed.page_size || pageSize),
      has_more: Boolean(parsed.has_more),
      items: Array.isArray(parsed.items) ? parsed.items : []
    };
    if (canWriteCache && scache) {
      try {
        const ser = JSON.stringify(outPayload);
        const serBytes = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(ser) : ser.length;
        if (serBytes < 95000) scache.put(cacheKey, ser, 180);
      } catch (eCachePut) {}
    }
    return Object.assign({ ok: true, mcpConnected: true, cached: false, baseUrl: cfg.baseUrl }, outPayload);
  } catch (errAssets) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errAssets && errAssets.message) ? errAssets.message : String(errAssets)
    };
  }
}

function handleMcpCatalogSku_(body) {
  try {
    const b = body || {};
    const sku = String(b.sku || '').trim().toUpperCase();
    if (!sku) return { ok: false, error: 'SKU requerido.' };
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        sku: sku,
        primary_photo: null
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const checkStatus = b.checkStatus === false ? 'false' : 'true';
    const resp = UrlFetchApp.fetch(
      cfg.baseUrl + '/api/v1/catalog/sku/' + encodeURIComponent(sku) + '?check_status=' + checkStatus + '&include_fallback=false',
      {
        method: 'get',
        headers: {
          'X-API-Key': cfg.apiKey,
          Accept: 'application/json'
        },
        muteHttpExceptions: true
      }
    );
    const code = resp ? resp.getResponseCode() : 0;
    if (code < 200 || code >= 300) {
      return { ok: false, mcpConnected: false, status: code, error: 'Servidor MCP respondió HTTP ' + code };
    }
    const parsed = JSON.parse(String(resp.getContentText() || '{}'));
    return {
      ok: true,
      mcpConnected: true,
      baseUrl: cfg.baseUrl,
      sku: sku,
      data: parsed
    };
  } catch (errMcpSku) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errMcpSku && errMcpSku.message) ? errMcpSku.message : String(errMcpSku)
    };
  }
}

function handleMcpConfigureConnection_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;

    const props = PropertiesService.getScriptProperties();
    const op = String(b.op || '').trim().toUpperCase();
    let mutated = false;

    if (Object.prototype.hasOwnProperty.call(b, 'baseUrl') && op !== 'STATUS') {
      const cleanBase = String(b.baseUrl || '').trim().replace(/\/+$/, '');
      if (cleanBase) {
        if (!/^https:\/\//i.test(cleanBase)) {
          return { ok: false, error: 'La URL del servidor MCP debe iniciar con https://' };
        }
        props.setProperty('FOTOS_MCP_BASE_URL', cleanBase);
        props.setProperty('FOTOS_MCP_URL', cleanBase);
      } else {
        props.deleteProperty('FOTOS_MCP_BASE_URL');
        props.deleteProperty('FOTOS_MCP_URL');
      }
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'mcpApiKey') && op !== 'STATUS') {
      const cleanKey = String(b.mcpApiKey || '').trim();
      if (cleanKey) {
        props.setProperty('FOTOS_MCP_API_KEY', cleanKey);
      } else if (b.clearApiKey === true) {
        props.deleteProperty('FOTOS_MCP_API_KEY');
      }
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'organizeByProvider') && op !== 'STATUS') {
      props.setProperty('MCP_FOTOS_BY_PROVIDER', b.organizeByProvider ? '1' : '0');
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'enableProjectBMirror') && op !== 'STATUS') {
      props.setProperty('ENABLE_PROJECT_B_MIRROR_V1', b.enableProjectBMirror ? 'true' : 'false');
      mutated = true;
    }

    let resolvedDestName = '';
    let requestedDestId = '';
    if (Object.prototype.hasOwnProperty.call(b, 'destFolderId') && op !== 'STATUS') {
      const rawDest = String(b.destFolderId || '').trim();
      if (!rawDest) {
        props.deleteProperty('MCP_FOTOS_DEST_FOLDER_ID');
        mutated = true;
      } else {
        const cleanDestId = extractDriveFolderIdInputForMcp_(rawDest);
        if (!cleanDestId) {
          return { ok: false, error: 'ID o URL de carpeta de Google Drive inválido.' };
        }
        if (isForbiddenProjectBFolderId_(cleanDestId)) {
          return {
            ok: false,
            forbiddenFolder: true,
            error: 'Aislamiento Proyecto A/B: carpeta bloqueada por pertenecer a Prompts/Odoo.'
          };
        }
        let destFld = null;
        try {
          destFld = DriveApp.getFolderById(cleanDestId);
        } catch (eGetFld) {
          return { ok: false, error: 'No se pudo acceder a la carpeta destino en Google Drive (' + cleanDestId + ').' };
        }
        if (!destFld || (destFld.isTrashed && destFld.isTrashed()) || isFolderOrAncestorForbiddenProjectB_(destFld, 8)) {
          return {
            ok: false,
            forbiddenFolder: true,
            error: 'Carpeta destino en papelera o fuera del alcance permitido de Proyecto A.'
          };
        }
        ensurePublicSharingItem_(destFld);
        requestedDestId = cleanDestId;
        resolvedDestName = String(destFld.getName() || '').trim();
        props.setProperty('MCP_FOTOS_DEST_FOLDER_ID', cleanDestId);
        mutated = true;
      }
    }

    if (Object.prototype.hasOwnProperty.call(b, 'visualDestFolderId') && op !== 'STATUS') {
      const rawVis = String(b.visualDestFolderId || '').trim();
      if (!rawVis) {
        props.deleteProperty('MCP_FOTOS_VISUAL_DEST_FOLDER_ID');
      } else {
        const cleanVisId = extractDriveFolderIdInputForMcp_(rawVis);
        if (!cleanVisId || isForbiddenProjectBFolderId_(cleanVisId)) {
          return { ok: false, forbiddenFolder: true, error: 'Carpeta visual destino inválida o prohibida.' };
        }
        const visFld = DriveApp.getFolderById(cleanVisId);
        if (!visFld || (visFld.isTrashed && visFld.isTrashed()) || isFolderOrAncestorForbiddenProjectB_(visFld, 8)) {
          return { ok: false, forbiddenFolder: true, error: 'Carpeta visual destino fuera de Proyecto A.' };
        }
        ensurePublicSharingItem_(visFld);
        props.setProperty('MCP_FOTOS_VISUAL_DEST_FOLDER_ID', cleanVisId);
      }
      mutated = true;
    }

    const cfgAfter = getMcpFotosCloudConfig_();
    if (cfgAfter.destFolderId && (!resolvedDestName || (requestedDestId && requestedDestId !== cfgAfter.destFolderId))) {
      try {
        const curFld = DriveApp.getFolderById(cfgAfter.destFolderId);
        if (curFld) resolvedDestName = String(curFld.getName() || '').trim();
      } catch (eCurName) {}
    }

    let refreshRes = null;
    if (mutated) {
      refreshRes = notifyMcpCatalogRefresh_({ force: true });
      bumpFotosInboxRev_();
    }

    return {
      ok: true,
      mutated: mutated,
      baseUrl: cfgAfter.baseUrl,
      apiKeyConfigured: Boolean(cfgAfter.apiKey),
      destFolderId: cfgAfter.destFolderId,
      destFolderName: resolvedDestName,
      destFolderUrl: cfgAfter.destFolderId ? ('https://drive.google.com/drive/folders/' + cfgAfter.destFolderId) : '',
      visualDestFolderId: cfgAfter.visualDestFolderId,
      organizeByProvider: cfgAfter.organizeByProvider,
      mcpRefresh: refreshRes
    };
  } catch (errCfg) {
    return {
      ok: false,
      error: (errCfg && errCfg.message) ? errCfg.message : String(errCfg)
    };
  }
}


// ============================================================================
// MOVIMIENTOS DE CLAVES / SKUs (HISTORIAL + ANILLO LIGERO CREATA_KEY_MOVEMENTS_FEED_V1)
// Anillo de las últimas 120 entradas { id, ts, fecha, tipo, sku, nombre, detalle, usuario, sucursal }
// repartido en 11 páginas de 12 (cada ScriptProperty < 9 KB) para alimentar notificaciones en vivo.
// ============================================================================
function normalizeKeyMovementEntry_(entry) {
  const e = entry || {};
  const tsNum = Number(e.ts) > 0 ? Number(e.ts) : Date.now();
  const cut = function (v, n) {
    return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  };
  let fecha = cut(e.fecha, 30);
  if (!fecha) {
    try { fecha = formatCancunNow_(); } catch (eFecha) { fecha = new Date(tsNum).toISOString(); }
  }
  return {
    id: cut(e.id, 40) || ('KM' + tsNum + String(Math.floor(Math.random() * 1000))),
    ts: tsNum,
    fecha: fecha,
    tipo: cut(e.tipo, 60),
    sku: cut(e.sku, 80).toUpperCase(),
    nombre: cut(e.nombre, 70),
    detalle: cut(e.detalle, 160),
    usuario: cut(e.usuario, 60),
    sucursal: cut(e.sucursal, 40)
  };
}

function recordKeyMovementEvent_(entry) {
  try {
    const feedKey = 'CREATA_KEY_MOVEMENTS_FEED_V1';
    const pageSize = 12;
    const pageCount = 11;
    const norm = normalizeKeyMovementEntry_(entry);
    if (!norm.tipo && !norm.sku) return null;
    if (/MODIFICACI[OÓ]N\s+DE\s+CLAVE|CLAVE\s+MODIFICADA|OVERRIDE/i.test(norm.tipo)) return null;
    const props = PropertiesService.getScriptProperties();
    let meta = {};
    try { meta = JSON.parse(props.getProperty(feedKey) || '{}') || {}; } catch (eMeta) { meta = {}; }
    const seq = Math.max(0, Number(meta.seq) || 0);
    const pageNo = Math.floor(seq / pageSize);
    const pageKey = feedKey + '_P' + (pageNo % pageCount);
    let page = null;
    try { page = JSON.parse(props.getProperty(pageKey) || 'null'); } catch (ePage) { page = null; }
    if (!page || page.b !== pageNo || !Array.isArray(page.items)) page = { b: pageNo, items: [] };
    page.items.push(norm);
    let json = JSON.stringify(page);
    if (json.length > 8800) {
      page.items.forEach(function (it) { it.detalle = String(it.detalle || '').slice(0, 50); it.nombre = String(it.nombre || '').slice(0, 40); });
      json = JSON.stringify(page);
    }
    props.setProperty(pageKey, json);
    props.setProperty(feedKey, JSON.stringify({ v: 1, seq: seq + 1, updated: norm.ts }));
    return norm;
  } catch (eRec) {
    return null;
  }
}

function readKeyMovementsFeed_() {
  const out = [];
  try {
    const feedKey = 'CREATA_KEY_MOVEMENTS_FEED_V1';
    const pageSize = 12;
    const pageCount = 11;
    const props = PropertiesService.getScriptProperties();
    let meta = {};
    try { meta = JSON.parse(props.getProperty(feedKey) || '{}') || {}; } catch (eMeta) { meta = {}; }
    const seq = Math.max(0, Number(meta.seq) || 0);
    if (!seq) return out;
    const latest = Math.floor((seq - 1) / pageSize);
    for (let p = latest; p > latest - pageCount && p >= 0; p--) {
      let page = null;
      try { page = JSON.parse(props.getProperty(feedKey + '_P' + (p % pageCount)) || 'null'); } catch (ePg) { page = null; }
      if (!page || page.b !== p || !Array.isArray(page.items)) continue;
      for (let i = 0; i < page.items.length; i++) out.push(page.items[i]);
    }
  } catch (eRead) {}
  out.sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
  return out.slice(0, 120);
}

function registrarMovimientoDeClave_(ss, opts) {
  const o = opts || {};
  const sku = String(o.sku || '').trim().toUpperCase();
  const tipo = String(o.tipo || 'MOVIMIENTO DE CLAVE').trim();
  const nombre = String(o.nombre || '').trim();
  let histOk = false;
  try {
    histOk = registrarEventoHistorial_(ss || getSpreadsheet_(), {
      clasificacion: 'MOVIMIENTO',
      modulo: o.modulo || 'AppsScript · Movimiento de Clave',
      evento: o.evento || ('MOVIMIENTO DE CLAVE · ' + tipo),
      estado: '✅ OK',
      usuario: o.usuario || 'Sistema Automático',
      sucursal: o.sucursal || 'INVENTARIO',
      referencia: sku ? (sku + (nombre ? (' · ' + nombre) : '')) : (o.referencia || '—'),
      detalle: o.detalle || '',
      analisis: o.analisis || 'Movimiento de clave/SKU registrado en HISTORIAL y en el anillo CREATA_KEY_MOVEMENTS_FEED_V1.'
    });
  } catch (eHist) {}
  const rec = recordKeyMovementEvent_({
    tipo: tipo,
    sku: sku,
    nombre: nombre,
    detalle: o.detalle || '',
    usuario: o.usuario || '',
    sucursal: o.sucursal || ''
  });
  return { ok: !!(histOk || rec), historial: !!histOk, feed: !!rec };
}

function parseHistorialCancunDateMs_(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return 0;
  // Cancún = UTC-5 fijo (sin horario de verano)
  return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), (Number(m[4]) || 0) + 5, Number(m[5]) || 0, Number(m[6]) || 0);
}

function getNotifResetEpochMs_() {
  const defaultResetMs = Date.UTC(2026, 11, 31, 16, 10, 0);
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('CREATA_NOTIF_RESET_TS');
    const parsed = Number(raw);
    if (isFinite(parsed) && parsed > defaultResetMs) return parsed;
  } catch (eRstProp) {}
  return defaultResetMs;
}

function isSuppressedKeyMoveEvent_(eventoRaw) {
  const ev = String(eventoRaw || '').trim();
  return /MODIFICACI[OÓ]N\s+DE\s+CLAVE|CLAVE\s+MODIFICADA|OVERRIDE/i.test(ev);
}

function handleInvKeyMovementsList_(body) {
  const b = body || {};
  const limit = Math.max(1, Math.min(120, Number(b.limit) || 60));
  const sinceTs = Number(b.sinceTs) || 0;
  const resetTs = getNotifResetEpochMs_();
  const minTs = Math.max(sinceTs, resetTs);
  const skuFilter = String(b.sku || '').trim().toUpperCase();
  const items = readKeyMovementsFeed_().filter(function (it) {
    return it && !isSuppressedKeyMoveEvent_(it.tipo) && (Number(it.ts) || 0) >= resetTs;
  });
  try {
    const ss = getSpreadsheet_();
    const sh = ss.getSheetByName(TAB_HISTORIAL_);
    const lastRow = sh ? sh.getLastRow() : 0;
    if (sh && lastRow >= 7) {
      const startRow = Math.max(7, lastRow - 399);
      const rows = sh.getRange(startRow, 1, lastRow - startRow + 1, 10).getDisplayValues();
      const skuLike = /^[A-Z0-9][A-Z0-9_\-.]{1,60}$/;
      for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i];
        const clasif = String(r[1] || '').toUpperCase();
        if (clasif && clasif !== 'MOVIMIENTO') continue;
        const evento = String(r[3] || '').trim();
        if (isSuppressedKeyMoveEvent_(evento)) continue;
        const refRaw = String(r[7] || '').trim();
        const refParts = refRaw.split(' · ');
        const skuCand = String(refParts[0] || '').trim().toUpperCase();
        const isKeyEvent = /CLAVE/i.test(evento) ||
          (/^(?:FOTO (?:TOMADA|ACTUALIZADA|QUITADA|BORRADA|REGRESADA|ARCHIVADA)|NUEVO SKU|SUBIDA DIRECTA|ARCHIVO DE FOTO GUARDADO)/i.test(evento) && !/^FOTO BORRADA DE SUBIR PREN$/i.test(evento));
        if (!isKeyEvent) continue;
        const ts = parseHistorialCancunDateMs_(r[0]);
        if (ts < resetTs) continue;
        const sku = skuLike.test(skuCand) ? skuCand : '';
        let dup = false;
        for (let k = 0; k < items.length; k++) {
          if (String(items[k].sku || '') === sku && Math.abs((Number(items[k].ts) || 0) - ts) <= 3000 && (sku || String(items[k].tipo || '') === evento)) {
            dup = true;
            break;
          }
        }
        if (dup) continue;
        items.push({
          id: 'H' + (startRow + i),
          ts: ts,
          fecha: String(r[0] || ''),
          tipo: evento,
          sku: sku,
          nombre: String(refParts.slice(1).join(' · ') || '').slice(0, 70),
          detalle: String(r[8] || '').slice(0, 160),
          usuario: String(r[5] || '').slice(0, 60),
          sucursal: String(r[6] || '').slice(0, 40),
          source: 'HISTORIAL'
        });
        if (items.length >= 400) break;
      }
    }
  } catch (eHistRead) {}
  items.sort(function (a, c) { return (Number(c.ts) || 0) - (Number(a.ts) || 0); });
  const filtered = items.filter(function (it) {
    if (minTs && (Number(it.ts) || 0) <= minTs) return false;
    if (skuFilter && String(it.sku || '') !== skuFilter) return false;
    return true;
  }).slice(0, limit);
  return { ok: true, items: filtered, count: filtered.length, serverTs: Date.now(), resetTs: resetTs };
}

// ============================================================================
// BASE DE DATOS GENERALES (DATOS GENERAL) — CONEXIÓN ESTRICTAMENTE SOLO LECTURA
// Spreadsheet 1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg · gid=876651849 · pestaña "DATOS GENERAL".
// Jamás se escribe (setValues/setValue/flush) en ese documento. NUNCA se leen/devuelven T (COSTO) ni U (PRECIO DEL PROVEEDOR).
// S Mueblería ERP sigue siendo la fuente autoritativa de stock Bodega/Piso y precios oficiales de cotización.
// ============================================================================
function sanitizeDatosGeneralCell_(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (/^(?:n\/a|none|null|undefined|-|#error!?|#ref!?|#n\/a|#value!?|#name\??|#div\/0!?|#num!?)$/i.test(s)) return '';
  return s;
}

function readDatosGeneralReadonlyMap_() {
  const DATOS_GENERAL_RO_SHEET_ID = '1ZCLZppO5AH06Wp2gVuxMoaeX3oJwVHgTjRZ7hlqb6eg';
  const DATOS_GENERAL_RO_TAB = 'DATOS GENERAL';
  const DATOS_GENERAL_RO_GID = 876651849;
  const cacheKey = 'CREATA_DG_RO_V2';
  const chunkSize = 80000;
  let cache = null;
  try {
    if (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function') {
      cache = CacheService.getScriptCache();
    }
  } catch (eCacheInit) { cache = null; }

  if (cache) {
    try {
      const metaRaw = cache.get(cacheKey + '_META');
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        const n = Number(meta && meta.n) || 0;
        if (n > 0) {
          const keys = [];
          for (let ci = 0; ci < n; ci++) keys.push(cacheKey + '_' + ci);
          const got = cache.getAll(keys) || {};
          let joined = '';
          let complete = true;
          for (let cj = 0; cj < n; cj++) {
            const piece = got[cacheKey + '_' + cj];
            if (typeof piece !== 'string') { complete = false; break; }
            joined += piece;
          }
          if (complete && joined) return JSON.parse(joined);
        }
      }
    } catch (eCacheRead) {}
  }

  const dgSs = SpreadsheetApp.openById(DATOS_GENERAL_RO_SHEET_ID);
  let sh = dgSs.getSheetByName(DATOS_GENERAL_RO_TAB);
  if (!sh) {
    const all = dgSs.getSheets() || [];
    for (let si = 0; si < all.length; si++) {
      if (all[si] && typeof all[si].getSheetId === 'function' && all[si].getSheetId() === DATOS_GENERAL_RO_GID) { sh = all[si]; break; }
    }
  }
  const bySku = {};
  if (!sh) return bySku;
  const lastRow = sh.getLastRow();
  if (lastRow < 4) return bySku;
  const width = Math.min(63, sh.getLastColumn());
  if (width < 1) return bySku;
  // SOLO LECTURA: getDisplayValues(); las columnas T (r[19]) y U (r[20]) jamás se utilizan ni se devuelven.
  const rows = sh.getRange(4, 1, lastRow - 3, width).getDisplayValues();
  const g = function (r, idx) { return sanitizeDatosGeneralCell_(r[idx]); };
  const numTxt = function (s) { return String(s || '').replace(/\s*(?:cm|kg|m3|m³)\.?$/i, '').trim(); };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    const sku = String(r[0] === null || r[0] === undefined ? '' : r[0]).replace(/\s+/g, ' ').trim().toUpperCase();
    if (!sku || /^(?:SKU|CLAVE|N\/A|#.*)$/i.test(sku)) continue;
    const frente = numTxt(g(r, 2));
    const fondo = numTxt(g(r, 3));
    const alto = numTxt(g(r, 4));
    const diametro = numTxt(g(r, 5));
    const pesoKg = numTxt(g(r, 7));
    const m3 = numTxt(g(r, 8));
    let medidasCI = '';
    if (diametro) {
      medidasCI = 'D. ' + diametro + ' CM';
    } else {
      const dims = [frente, fondo, alto].filter(function (x) { return x && /\d/.test(x); });
      if (dims.length >= 2) medidasCI = dims.join('X') + ' CM';
    }
    const categorizacion = g(r, 14);
    const proveedor = g(r, 15);
    const categoria = g(r, 16);
    const rama = g(r, 17);
    const precioRef = g(r, 18); // S: precio de lista público de referencia (T=COSTO y U=PRECIO PROVEEDOR jamás se leen)
    const tiempoEntrega = g(r, 21);
    const colorTela = g(r, 22);
    const tamano = g(r, 23);
    const modelo = g(r, 24);
    const tipoMueble = g(r, 25);
    const nombreNuevo = g(r, 26);
    const nombreCompleto = g(r, 45);
    const modeloAt = g(r, 46);
    const tipoAt = g(r, 47);
    const configuracion = g(r, 48);
    const tamanoAx = g(r, 49);
    const forma = g(r, 50);
    const madera = g(r, 51);
    const colorMadera = g(r, 52);
    const otrosMateriales = g(r, 53);
    const patasBase = g(r, 54);
    const telaTapizado = g(r, 55);
    const medidasBe = g(r, 56);
    const prefijoProveedor = g(r, 60);
    const materialesAcabados = g(r, 61);
    const modeloGeneral = g(r, 62);

    const dto = {
      n: nombreCompleto || nombreNuevo,
      mo: modeloAt || modelo || modeloGeneral,
      tp: tipoAt || tipoMueble,
      c: categoria || rama,
      rama: rama,
      catz: categorizacion,
      p: proveedor || prefijoProveedor,
      pref: prefijoProveedor,
      m: medidasBe || medidasCI,
      tl: telaTapizado,
      ct: colorTela,
      md: madera,
      cm: colorMadera,
      mt: materialesAcabados || otrosMateriales,
      cfg: configuracion,
      tam: tamanoAx || tamano,
      forma: forma,
      patas: patasBase,
      peso: pesoKg,
      m3: m3,
      lt: tiempoEntrega,
      prRef: precioRef
    };
    const compact = {};
    let hasAny = false;
    Object.keys(dto).forEach(function (k) {
      if (dto[k]) { compact[k] = dto[k]; hasAny = true; }
    });
    if (hasAny) bySku[sku] = compact;
  }

  if (cache) {
    try {
      const json = JSON.stringify(bySku);
      const pieces = {};
      let n = 0;
      for (let pos = 0; pos < json.length; pos += chunkSize) {
        pieces[cacheKey + '_' + n] = json.slice(pos, pos + chunkSize);
        n++;
      }
      if (n > 0 && n <= 20) {
        pieces[cacheKey + '_META'] = JSON.stringify({ n: n, ts: Date.now() });
        cache.putAll(pieces, 600);
      }
    } catch (eCacheWrite) {}
  }
  return bySku;
}

function handleInvDatosGeneralReadonly_(body) {
  try {
    const bySkuAll = readDatosGeneralReadonlyMap_() || {};
    const b = body || {};
    let bySku = bySkuAll;
    if (Array.isArray(b.skus) && b.skus.length > 0) {
      bySku = {};
      const limit = Math.min(b.skus.length, 600);
      for (let i = 0; i < limit; i++) {
        const sk = String(b.skus[i] === null || b.skus[i] === undefined ? '' : b.skus[i]).replace(/\s+/g, ' ').trim().toUpperCase();
        if (sk && bySkuAll[sk]) bySku[sk] = bySkuAll[sk];
      }
    }
    return {
      ok: true,
      readOnly: true,
      source: 'DATOS GENERAL',
      count: Object.keys(bySku).length,
      bySku: bySku,
      timestamp: (typeof formatCancunNow_ === 'function') ? formatCancunNow_() : ''
    };
  } catch (eDg) {
    return { ok: false, readOnly: true, error: 'Base de Datos Generales no disponible por el momento.' };
  }
}

// ============================================================================
// VINCULACIÓN MASIVA SEGURA DESDE Cotizacipón / "2. Productos generales" -> Hoja "1"!D
// (Sin mover/renombrar/borrar archivos ni tocar Proyecto B; protege fórmulas y actualiza fotos nuevas o links rotos)
// ============================================================================
function zVincCotizCfg_() {
  return {
    COTIZACION_ROOT_FOLDER_ID: (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
      ? COTIZACION_ROOT_FOLDER_ID_
      : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg',
    SUBFOLDER_NAME: '2. Productos generales',
    SHEET_NAME_1: '1',
    CURSOR_PROP_KEY: 'CREATA_VINC_COTIZ_PERMS_CURSOR_V1',
    DEAD_CHECK_CURSOR_KEY: 'CREATA_VINC_COTIZ_DEAD_CURSOR_V1',
    DEAD_CHECK_CAP_PER_RUN: 60,
    SKIP_FOLDER_PATTERNS: /(archiv|respaldo|backup|papelera|trash|duplicad)/i,
    IMAGE_EXT_RE: /\.(jpg|jpeg|png|webp|avif|gif)$/i
  };
}

function zVincCotizIsForbiddenId_(id) {
  var fid = String(id || '').trim();
  if (!fid) return true;
  if (typeof isForbiddenProjectBFolderId_ === 'function') {
    return !!isForbiddenProjectBFolderId_(fid);
  }
  return false;
}

function zVincCotizCompact_(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function zVincCotizFirstToken_(fileName) {
  var stem = String(fileName || '').trim().replace(/\.[^.]+$/, '').trim();
  if (!stem) return '';
  return stem.split(/\s+/)[0].toUpperCase();
}

function zVincCotizExtractFileId_(raw) {
  if (typeof extractDriveFileIdFromCell_ === 'function') {
    return extractDriveFileIdFromCell_(raw);
  }
  var u = String(raw || '').trim();
  if (!u) return '';
  var m = u.match(/\/d\/([A-Za-z0-9_-]{15,})/) || u.match(/[?&]id=([A-Za-z0-9_-]{15,})/);
  return m ? m[1] : '';
}

function zVincCotizIsImageFile_(file, cfg) {
  var name = String((file && file.getName && file.getName()) || '').trim();
  if (cfg.IMAGE_EXT_RE.test(name)) return true;
  var mime = String((file && file.getMimeType && file.getMimeType()) || '').toLowerCase();
  return mime.indexOf('image/') === 0 && mime !== 'image/svg+xml';
}

function zVincCotizPickBetter_(prev, cand) {
  if (!prev) return cand;
  if (cand.updatedMs !== prev.updatedMs) return cand.updatedMs > prev.updatedMs ? cand : prev;
  return cand.size >= prev.size ? cand : prev;
}

function zVincCotizFindTargetFolder_(cfg) {
  var root = DriveApp.getFolderById(cfg.COTIZACION_ROOT_FOLDER_ID);
  var it = root.getFolders();
  while (it.hasNext()) {
    var f = it.next();
    var nm = String((f && f.getName && f.getName()) || '').trim();
    if (nm.toLowerCase() === cfg.SUBFOLDER_NAME.toLowerCase()) {
      return f;
    }
  }
  throw new Error('No se encontró "' + cfg.SUBFOLDER_NAME + '" dentro de Cotizacipón (' + cfg.COTIZACION_ROOT_FOLDER_ID + ').');
}

function zVincCotizEnsurePublic_(item, summary, isFolder) {
  if (!item) return false;
  try {
    if (typeof ensurePublicSharingWithStatus_ === 'function') {
      var res = ensurePublicSharingWithStatus_(item);
      if (res && res.changed && isFolder) summary.foldersOpenedPublic++;
      return !!(res && res.ok);
    }
    if (typeof item.getSharingAccess === 'function') {
      var acc = item.getSharingAccess();
      if (acc === DriveApp.Access.ANYONE_WITH_LINK || acc === DriveApp.Access.ANYONE) {
        return true;
      }
    }
    if (typeof item.setSharing === 'function') {
      item.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      if (isFolder) summary.foldersOpenedPublic++;
      return true;
    }
  } catch (eSh) {
    if (summary.errors.length < 25) {
      summary.errors.push((isFolder ? 'folder:' : 'file:') + String((item.getName && item.getName()) || item.getId()) + ' -> ' + (eSh && eSh.message ? eSh.message : String(eSh)));
    }
  }
  return false;
}

function vincularFotosDesdeCotizacipon_(opts) {
  var o = opts || {};
  var dryRun = o.dryRun !== false;
  var cfg = zVincCotizCfg_();
  var startedMs = Date.now();
  var summary = {
    ok: true,
    dryRun: dryRun,
    foldersScanned: 0,
    foldersOpenedPublic: 0,
    imagesIndexed: 0,
    duplicateSkuTokens: 0,
    duplicateSample: [],
    sheetRowsChecked: 0,
    alreadyFilledKept: 0,
    formulasProtected: 0,
    filledFromDriveExact: 0,
    filledFromDriveCompact: 0,
    filledFromColEFallback: 0,
    updatedFromNewer: 0,
    replacedDead: 0,
    deadLinksChecked: 0,
    stillEmpty: 0,
    cellsWritten: 0,
    sampleChanges: [],
    errors: [],
    elapsedSec: 0
  };

  var targetFolder = zVincCotizFindTargetFolder_(cfg);
  var exactMap = {};
  var compactMap = {};
  var byId = {};
  var dupTokens = {};
  var seenFolders = {};
  var queue = [targetFolder];

  while (queue.length > 0) {
    var cur = queue.shift();
    var fid = String((cur && cur.getId && cur.getId()) || '').trim();
    if (!fid || seenFolders[fid] || zVincCotizIsForbiddenId_(fid)) continue;
    seenFolders[fid] = true;
    summary.foldersScanned++;

    if (!dryRun) {
      zVincCotizEnsurePublic_(cur, summary, true);
    }

    var fileIt = cur.getFiles();
    while (fileIt.hasNext()) {
      var file = fileIt.next();
      if (file.isTrashed && file.isTrashed()) continue;
      var fileId = String((file.getId && file.getId()) || '').trim();
      if (!fileId || zVincCotizIsForbiddenId_(fileId)) continue;
      if (!zVincCotizIsImageFile_(file, cfg)) continue;

      var name = String((file.getName && file.getName()) || '').trim();
      var tok1 = zVincCotizFirstToken_(name);
      if (!tok1) continue;
      var comp = zVincCotizCompact_(tok1);
      var size = 0;
      var upd = 0;
      try { size = Number(file.getSize() || 0) || 0; } catch (eSz) {}
      try {
        var dt = file.getLastUpdated && file.getLastUpdated();
        upd = dt ? dt.getTime() : 0;
      } catch (eDt) {}

      var entry = { id: fileId, name: name, size: size, updatedMs: upd };
      summary.imagesIndexed++;
      byId[fileId] = entry;
      if (exactMap[tok1]) dupTokens[tok1] = true;
      exactMap[tok1] = zVincCotizPickBetter_(exactMap[tok1], entry);
      if (comp) compactMap[comp] = zVincCotizPickBetter_(compactMap[comp], entry);
    }

    var subIt = cur.getFolders();
    while (subIt.hasNext()) {
      var sub = subIt.next();
      var subId = String((sub && sub.getId && sub.getId()) || '').trim();
      var subName = String((sub && sub.getName && sub.getName()) || '').trim();
      if (!subId || seenFolders[subId] || zVincCotizIsForbiddenId_(subId)) continue;
      if (cfg.SKIP_FOLDER_PATTERNS.test(subName)) continue;
      queue.push(sub);
    }
  }

  summary.duplicateSkuTokens = Object.keys(dupTokens).length;
  summary.duplicateSample = Object.keys(dupTokens).slice(0, 10);

  var ss = (typeof getSpreadsheet_ === 'function')
    ? getSpreadsheet_()
    : SpreadsheetApp.openById((typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SHEET_ID) ? CONFIG.SHEET_ID : '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8');
  var sh1 = ss.getSheetByName(cfg.SHEET_NAME_1);
  if (!sh1) throw new Error('No se encontró la hoja "' + cfg.SHEET_NAME_1 + '".');
  var lastRow = sh1.getLastRow();
  if (lastRow < 2) {
    summary.elapsedSec = Math.round((Date.now() - startedMs) / 100) / 10;
    return summary;
  }

  var numRows = lastRow - 1;
  var valsAE = sh1.getRange(2, 1, numRows, 5).getDisplayValues();
  var colDFormulas = sh1.getRange(2, 4, numRows, 1).getFormulas();
  var writeBlocks = [];
  var newlyLinkedIds = {};
  var curBlock = null;

  var propsDead = PropertiesService.getScriptProperties();
  var deadCursor = Math.max(0, parseInt(propsDead.getProperty(cfg.DEAD_CHECK_CURSOR_KEY) || '0', 10) || 0);
  var deadCandidates = [];
  for (var di = 0; di < numRows; di++) {
    var dSku = String((valsAE[di] && valsAE[di][0]) || '').trim().toUpperCase();
    var dUrl = String((valsAE[di] && valsAE[di][3]) || '').trim();
    var dForm = String((colDFormulas[di] && colDFormulas[di][0]) || '').trim();
    if (!dSku || dSku === 'SKU' || dForm || !dUrl) continue;
    var dFid = zVincCotizExtractFileId_(dUrl);
    if (!dFid || byId[dFid] || zVincCotizIsForbiddenId_(dFid)) continue;
    var dHit = exactMap[dSku] || (zVincCotizCompact_(dSku) ? compactMap[zVincCotizCompact_(dSku)] : null);
    if (dHit && dHit.id !== dFid) {
      deadCandidates.push(di);
    }
  }
  if (deadCursor >= deadCandidates.length) deadCursor = 0;
  var deadCheckSet = {};
  var deadCap = Math.min(cfg.DEAD_CHECK_CAP_PER_RUN || 60, deadCandidates.length);
  for (var dj = 0; dj < deadCap; dj++) {
    deadCheckSet[deadCandidates[(deadCursor + dj) % deadCandidates.length]] = true;
  }
  if (!dryRun && deadCandidates.length > 0) {
    var nextDeadCursor = (deadCursor + deadCap) % deadCandidates.length;
    try { propsDead.setProperty(cfg.DEAD_CHECK_CURSOR_KEY, String(nextDeadCursor)); } catch (eCur) {}
  }

  for (var i = 0; i < numRows; i++) {
    var rowNum = i + 2;
    var sku = String((valsAE[i] && valsAE[i][0]) || '').trim().toUpperCase();
    var curD = String((valsAE[i] && valsAE[i][3]) || '').trim();
    var curDFormula = String((colDFormulas[i] && colDFormulas[i][0]) || '').trim();
    var curE = String((valsAE[i] && valsAE[i][4]) || '').trim();
    if (!sku || sku === 'SKU') {
      curBlock = null;
      continue;
    }
    summary.sheetRowsChecked++;

    if (curDFormula) {
      summary.formulasProtected++;
      curBlock = null;
      continue;
    }

    var compSku = zVincCotizCompact_(sku);
    var hitExact = exactMap[sku];
    var hitComp = (!hitExact && compSku) ? compactMap[compSku] : null;
    var bestDriveHit = hitExact || hitComp || null;

    var newUrl = '';
    var newFileId = '';
    var sourceTag = '';

    if (curD) {
      var curFid = zVincCotizExtractFileId_(curD);
      var replaceReason = '';
      if (bestDriveHit && curFid && bestDriveHit.id !== curFid && !zVincCotizIsForbiddenId_(curFid)) {
        var curIndexed = byId[curFid];
        if (curIndexed && bestDriveHit.updatedMs > curIndexed.updatedMs) {
          replaceReason = 'DRIVE_NEWER';
        } else if (!curIndexed && deadCheckSet[i]) {
          summary.deadLinksChecked++;
          var isDead = false;
          try {
            var oldFile = DriveApp.getFileById(curFid);
            if (oldFile.isTrashed && oldFile.isTrashed()) isDead = true;
          } catch (eOld) {
            isDead = true;
          }
          if (isDead) {
            replaceReason = 'REPLACED_DEAD';
          }
        }
      }
      if (!replaceReason || !bestDriveHit) {
        summary.alreadyFilledKept++;
        curBlock = null;
        continue;
      }
      newFileId = bestDriveHit.id;
      newUrl = 'https://drive.google.com/file/d/' + bestDriveHit.id + '/view?usp=sharing';
      sourceTag = replaceReason;
      if (replaceReason === 'DRIVE_NEWER') summary.updatedFromNewer++;
      else summary.replacedDead++;
    } else if (hitExact) {
      newFileId = hitExact.id;
      newUrl = 'https://drive.google.com/file/d/' + hitExact.id + '/view?usp=sharing';
      sourceTag = 'DRIVE_EXACT';
      summary.filledFromDriveExact++;
    } else if (hitComp) {
      newFileId = hitComp.id;
      newUrl = 'https://drive.google.com/file/d/' + hitComp.id + '/view?usp=sharing';
      sourceTag = 'DRIVE_COMPACT';
      summary.filledFromDriveCompact++;
    } else if (/^https?:\/\//i.test(curE) && zVincCotizExtractFileId_(curE)) {
      newFileId = zVincCotizExtractFileId_(curE);
      newUrl = curE;
      sourceTag = 'COL_E';
      summary.filledFromColEFallback++;
    } else {
      summary.stillEmpty++;
      curBlock = null;
      continue;
    }

    if (newFileId && !zVincCotizIsForbiddenId_(newFileId)) {
      newlyLinkedIds[newFileId] = true;
    }

    if (summary.sampleChanges.length < 12) {
      summary.sampleChanges.push({ row: rowNum, sku: sku, source: sourceTag, url: newUrl });
    }
    if (!curBlock || curBlock.endRow + 1 !== rowNum) {
      curBlock = { startRow: rowNum, endRow: rowNum, values: [[newUrl]] };
      writeBlocks.push(curBlock);
    } else {
      curBlock.endRow = rowNum;
      curBlock.values.push([newUrl]);
    }
    summary.cellsWritten++;
  }

  if (!dryRun && writeBlocks.length > 0) {
    for (var b = 0; b < writeBlocks.length; b++) {
      var blk = writeBlocks[b];
      sh1.getRange(blk.startRow, 4, blk.values.length, 1).setValues(blk.values);
    }
    SpreadsheetApp.flush();
    // Abrir permisos públicos solo en los archivos recién vinculados (tope 120 por corrida para rapidez; Proyecto B bloqueado)
    var newIdsList = Object.keys(newlyLinkedIds);
    var aclOpened = 0;
    var aclCap = Math.min(newIdsList.length, 120);
    for (var ni = 0; ni < aclCap; ni++) {
      var nfid = newIdsList[ni];
      try {
        var nf = DriveApp.getFileById(nfid);
        if (typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(nf)) continue;
        var nacc = nf.getSharingAccess && nf.getSharingAccess();
        if (nacc !== DriveApp.Access.ANYONE_WITH_LINK && nacc !== DriveApp.Access.ANYONE) {
          nf.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          aclOpened++;
        }
      } catch (eAcl) {}
    }
    summary.newPublicAclOpened = aclOpened;
    if (typeof invalidateLoadedFileNamesCache_ === 'function') {
      try { invalidateLoadedFileNamesCache_(); } catch (eInv) {}
    }
    if (typeof bumpFotosInboxRev_ === 'function') {
      try { bumpFotosInboxRev_({ skipRemoteMcpRefresh: true }); } catch (eRev) {}
    }
    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { summary.mcpRefresh = notifyMcpCatalogRefresh_({ force: true }); } catch (eMcp) {}
    }
  }

  summary.elapsedSec = Math.round((Date.now() - startedMs) / 100) / 10;
  return summary;
}

function vincularFotosCotizaciponDryRun() {
  var res = vincularFotosDesdeCotizacipon_({ dryRun: true });
  Logger.log(JSON.stringify(res, null, 2));
  return res;
}

function vincularFotosCotizaciponAplicar() {
  var res = vincularFotosDesdeCotizacipon_({ dryRun: false });
  Logger.log(JSON.stringify(res, null, 2));
  return res;
}

function autoSincronizarFotosNuevasCotizacipon() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, skipped: 'locked' };
  }
  try {
    var res = vincularFotosDesdeCotizacipon_({ dryRun: false });
    Logger.log('AUTO_VINC_COTIZ: ' + JSON.stringify(res));
    return res;
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}

function instalarTriggerAutoVincularCotizacipon() {
  var handler = 'autoSincronizarFotosNuevasCotizacipon';
  var existing = ScriptApp.getProjectTriggers();
  var removed = 0;
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(existing[i]);
      removed++;
    }
  }
  ScriptApp.newTrigger(handler)
    .timeBased()
    .everyMinutes(15)
    .create();
  var initial = autoSincronizarFotosNuevasCotizacipon();
  var out = { ok: true, trigger: handler, schedule: 'everyMinutes(15)', removedOld: removed, initialRun: initial };
  Logger.log('AUTO_VINC_TRIGGER_INSTALLED: ' + JSON.stringify(out));
  return out;
}

function abrirPermisosFotosHoja1Lote() {
  var cfg = zVincCotizCfg_();
  var startedMs = Date.now();
  var timeBudgetMs = 240000;
  var maxFiles = 450;
  var props = PropertiesService.getScriptProperties();
  var startIdx = Math.max(0, parseInt(props.getProperty(cfg.CURSOR_PROP_KEY) || '0', 10) || 0);

  var ss = (typeof getSpreadsheet_ === 'function')
    ? getSpreadsheet_()
    : SpreadsheetApp.openById((typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SHEET_ID) ? CONFIG.SHEET_ID : '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8');
  var sh1 = ss.getSheetByName(cfg.SHEET_NAME_1);
  if (!sh1 || sh1.getLastRow() < 2) return { ok: true, checked: 0, remaining: 0 };

  var colD = sh1.getRange(2, 4, sh1.getLastRow() - 1, 1).getDisplayValues();
  var seen = {};
  var ids = [];
  for (var i = 0; i < colD.length; i++) {
    var fid = zVincCotizExtractFileId_(colD[i][0]);
    if (fid && !seen[fid] && !zVincCotizIsForbiddenId_(fid)) {
      seen[fid] = true;
      ids.push(fid);
    }
  }

  if (startIdx >= ids.length) startIdx = 0;
  var endIdx = Math.min(ids.length, startIdx + maxFiles);
  var checked = 0;
  var fixed = 0;
  var alreadyPublic = 0;
  var errors = [];
  var idx = startIdx;

  for (; idx < endIdx; idx++) {
    if ((Date.now() - startedMs) >= timeBudgetMs) break;
    var id = ids[idx];
    checked++;
    try {
      var file = DriveApp.getFileById(id);
      if (typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(file)) continue;
      var acc = file.getSharingAccess && file.getSharingAccess();
      if (acc === DriveApp.Access.ANYONE_WITH_LINK || acc === DriveApp.Access.ANYONE) {
        alreadyPublic++;
      } else {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        fixed++;
      }
    } catch (eFile) {
      if (errors.length < 25) errors.push(id + ': ' + (eFile && eFile.message ? eFile.message : String(eFile)));
    }
  }

  var remaining = Math.max(0, ids.length - idx);
  props.setProperty(cfg.CURSOR_PROP_KEY, remaining > 0 ? String(idx) : '0');

  var out = {
    ok: true,
    totalUniqueIds: ids.length,
    startIdx: startIdx,
    checked: checked,
    alreadyPublic: alreadyPublic,
    fixed: fixed,
    remaining: remaining,
    errors: errors,
    elapsedSec: Math.round((Date.now() - startedMs) / 100) / 10
  };
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

function reiniciarCursorPermisosFotosCotizacipon() {
  PropertiesService.getScriptProperties().setProperty(zVincCotizCfg_().CURSOR_PROP_KEY, '0');
  Logger.log('Cursor reiniciado a 0.');
}
