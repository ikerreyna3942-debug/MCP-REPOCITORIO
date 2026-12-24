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
