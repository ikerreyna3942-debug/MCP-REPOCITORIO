  // ============================================================================
  // SHELL HTML IN-APP (IDs PREFIJADOS seg_, 100% DELEGADO, CERO LINKS EXTERNOS)
  // ============================================================================
  function buildModuleMarkup() {
    return `
      <header class="cm-topbar">
        <div class="cm-topbar-inner">
          <div class="cm-topbar-left">
            <button type="button" class="cm-btn cm-btn-back" data-seg-action="close-module" aria-label="Volver">← Volver</button>
            <h1 class="cm-title">Seguimiento de Cotizaciones</h1>
            <span id="seg_hdrUserRoleStore" class="cm-subtitle-chip"></span>
          </div>
          <div class="cm-topbar-right">
            <span id="seg_lastSyncLabel" class="cm-subtitle-chip cm-mono"></span>
            <button type="button" id="seg_btnManualSync" class="cm-btn cm-btn-icon" data-seg-action="manual-sync" aria-label="Buscar cambios nuevos" title="Consultar solo modificaciones nuevas sin recargar todo">
              <span id="seg_syncIcon">🔄</span>
              <span id="seg_syncText">Buscar cambios</span>
            </button>
          </div>
        </div>
      </header>

      <main class="cm-main">
        <section id="seg_filtersGridContainer" class="cm-seg-filters" aria-label="Filtros y búsqueda">
          <div class="cm-seg-search-field">
            <label class="cm-field-label" for="seg_filterSearch">🔍 Buscar Folio, Cliente, Teléfono o Mueble</label>
            <div class="cm-seg-search-wrap">
              <input id="seg_filterSearch" type="search" enterkeyhint="search" class="cm-input" placeholder="Buscar cliente, folio, teléfono o mueble..." autocomplete="off" data-seg-input="search">
              <button type="button" id="seg_btnClearSearch" class="cm-seg-clear-btn cm-hidden" data-seg-action="clear-search" aria-label="Limpiar">✕</button>
            </div>
          </div>

          <div>
            <label class="cm-field-label" for="seg_filterSucursal">📍 Sucursal / Tienda</label>
            <select id="seg_filterSucursal" class="cm-select" data-seg-change="sucursal">
              <option value="TODAS">Todas las Sucursales</option>
            </select>
            <div id="seg_fixedSucursalBadge" class="cm-seg-fixed-branch cm-hidden">
              <span id="seg_fixedSucursalLabel"></span>
            </div>
          </div>

          <div id="seg_filterAsesorWrap">
            <label class="cm-field-label" for="seg_filterAsesor">👤 Asesor</label>
            <select id="seg_filterAsesor" class="cm-select" data-seg-change="filter">
              <option value="TODOS">Todos los Asesores</option>
            </select>
          </div>

          <div>
            <label class="cm-field-label" for="seg_filterUrgencia">🚨 Nivel de Alerta / Stock</label>
            <select id="seg_filterUrgencia" class="cm-select" data-seg-change="filter">
              <option value="TODOS">Todos los Estados</option>
              <option value="CRITICO">🔥 Crítico (Stock bajo / agotándose)</option>
              <option value="SOLO_PISO">🏛️ Solo en Piso de Exhibición</option>
              <option value="BAJADA">📉 Bajó Stock</option>
              <option value="SEGUIMIENTO_DIAS">📅 Seguimiento (3+ días)</option>
              <option value="ESTABLE">🟢 Disponible / Estable</option>
            </select>
          </div>
        </section>

        <div class="cm-seg-meta-bar">
          <div id="seg_viewTabsBar" class="cm-seg-view-tabs" role="tablist" aria-label="Vista de cotizaciones">
            <button type="button" id="seg_tabActivas" class="cm-seg-view-tab is-active" role="tab" aria-selected="true" data-seg-action="set-view-mode" data-view="ACTIVAS">
              <span>📋 Activas</span>
              <span id="seg_countActivas" class="cm-seg-view-tab-count">0</span>
            </button>
            <button type="button" id="seg_tabArchivadas" class="cm-seg-view-tab" role="tab" aria-selected="false" data-seg-action="set-view-mode" data-view="ARCHIVADAS">
              <span>📦 Archivadas / Cerradas</span>
              <span id="seg_countArchivadas" class="cm-seg-view-tab-count">0</span>
            </button>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div id="seg_statsSummary">Cargando cotizaciones completas...</div>
            <div id="seg_closuresMetricsSummary"></div>
          </div>
        </div>

        <section id="seg_mobileCards" class="cm-seg-cards" aria-label="Cotizaciones"></section>

        <section class="cm-seg-table-wrap" aria-label="Tabla de cotizaciones">
          <table class="cm-seg-table">
            <thead>
              <tr>
                <th>Folio / Fecha</th>
                <th>Asesor / Tienda</th>
                <th>Cliente</th>
                <th>Muebles Cotizados (Piezas)</th>
                <th>Estado Global</th>
                <th>Aviso WhatsApp</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody id="seg_tableBody"></tbody>
          </table>
        </section>
      </main>

      <!-- MODAL SEGUIMIENTO WHATSAPP / CORREO + ADJUNTAR FOTO (#14) -->
      <div id="seg_previewModal" class="cm-modal-backdrop cm-hidden" data-seg-backdrop="preview">
        <div class="cm-modal-card" role="dialog" aria-modal="true" aria-labelledby="seg_previewModalTitle">
          <div class="cm-modal-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">
              <h2 id="seg_previewModalTitle" class="cm-modal-title">💬 Seguimiento Persuasivo de Cotización</h2>
              <span id="seg_previewUrgencyBadge"></span>
            </div>
            <button type="button" class="cm-modal-close" data-seg-action="close-preview" aria-label="Cerrar">&times;</button>
          </div>

          <div id="seg_modalRecipientTabs" class="cm-seg-recipient-tabs cm-hidden">
            <button type="button" id="seg_btnRecipientCliente" class="cm-seg-tab-btn is-active" data-seg-action="recipient" data-recipient="CLIENTE">👤 Mensaje al Cliente</button>
            <button type="button" id="seg_btnRecipientAsesor" class="cm-seg-tab-btn" data-seg-action="recipient" data-recipient="ASESOR">👔 Alerta de Supervisión al Asesor</button>
          </div>

          <div class="cm-seg-info-grid">
            <div class="cm-seg-info-box">
              <div class="cm-field-label">Cliente Destinatario 👤</div>
              <div id="seg_previewCliente" style="font-weight:800;font-size:var(--cm-ui-title-font);">--</div>
              <div style="margin-top:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span id="seg_previewPhoneVal" class="cm-mono" style="font-weight:700;">--</span>
                <button type="button" class="cm-seg-link-btn" data-seg-action="edit-modal-phone">✏️ Editar celular</button>
              </div>
            </div>
            <div class="cm-seg-info-box">
              <div class="cm-field-label">Asesor Asignado &amp; Tienda 🛎️</div>
              <div id="seg_previewAsesor" style="font-weight:800;font-size:var(--cm-ui-title-font);">--</div>
              <div id="seg_previewAsesorContact" style="font-size:var(--cm-ui-font);color:var(--cm-muted);margin-top:2px;">--</div>
              <div id="seg_previewSucursal" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">--</div>
            </div>
          </div>

          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
              <span class="cm-field-label" style="margin:0;">📦 Piezas a incluir en el mensaje:</span>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:var(--cm-ui-font);font-weight:700;cursor:pointer;">
                <input type="checkbox" id="seg_chkSelectAllItems" checked data-seg-change="select-all">
                <span>Seleccionar todas</span>
              </label>
            </div>
            <div id="seg_modalItemsList" class="cm-seg-modal-items"></div>
          </div>

          <div id="seg_modalToneSelectorWrap">
            <div class="cm-field-label">Tono del mensaje persuasivo:</div>
            <div class="cm-seg-tpl-grid">
              <button type="button" id="seg_btnTplEmocional" class="cm-seg-tpl-btn is-active" data-seg-action="select-tpl" data-tpl="EMOCIONAL">💖 1. Ilusión &amp; Disponibilidad</button>
              <button type="button" id="seg_btnTplPiso" class="cm-seg-tpl-btn" data-seg-action="select-tpl" data-tpl="SOLO_PISO">⭐ 2. Última en Tienda</button>
              <button type="button" id="seg_btnTplSeguimiento" class="cm-seg-tpl-btn" data-seg-action="select-tpl" data-tpl="SEGUIMIENTO">🤝 3. Seguimiento Cálido</button>
            </div>
          </div>

          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;gap:8px;flex-wrap:wrap;">
              <label class="cm-field-label" for="seg_previewMessageText" style="margin:0;">Mensaje generado (puedes editarlo libremente antes de enviar):</label>
              <button type="button" class="cm-seg-link-btn" data-seg-action="rebuild-msg">Restaurar texto</button>
            </div>
            <textarea id="seg_previewMessageText" rows="6" class="cm-textarea" data-seg-input="preview-msg"></textarea>
          </div>

          <div id="seg_previewLastContacted" style="font-size:var(--cm-ui-font);color:var(--cm-muted);"></div>

          <div class="cm-seg-modal-actions">
            <button type="button" class="cm-btn" data-seg-action="copy-msg">📋 Copiar Texto</button>
            <button type="button" id="seg_btnActionEmail" class="cm-btn" data-seg-action="send-email">✉️ Enviar Correo al Cliente</button>
            <button type="button" id="seg_btnActionWhatsApp" class="cm-btn cm-btn-emerald" data-seg-action="send-wa">📲 Enviar WhatsApp al Cliente</button>
          </div>
        </div>
      </div>

      <!-- MODAL CIERRE -->
      <div id="seg_modalCerrarCotizacion" class="cm-modal-backdrop cm-hidden" data-seg-backdrop="close-quote">
        <div class="cm-modal-card cm-modal-sm" role="dialog" aria-modal="true" aria-labelledby="seg_closeModalTitle">
          <div class="cm-modal-head">
            <div>
              <h2 id="seg_closeModalTitle" class="cm-modal-title">🔒 Cerrar Cotización • <span id="seg_closeModalFolio" class="cm-mono"></span></h2>
              <div id="seg_closeModalCliente" style="font-size:var(--cm-ui-font);color:var(--cm-muted);margin-top:2px;">--</div>
            </div>
            <button type="button" class="cm-modal-close" data-seg-action="close-cerrar" aria-label="Cerrar">&times;</button>
          </div>

          <div>
            <span class="cm-field-label">Resultado de la Negociación:</span>
            <div class="cm-seg-close-grid">
              <button type="button" id="seg_btnCloseStatusGanada" class="cm-seg-status-btn is-ganada" data-seg-action="close-status" data-status="GANADA">✅ Ganada</button>
              <button type="button" id="seg_btnCloseStatusPerdida" class="cm-seg-status-btn" data-seg-action="close-status" data-status="PERDIDA">❌ Perdida</button>
              <button type="button" id="seg_btnCloseStatusCancelada" class="cm-seg-status-btn" data-seg-action="close-status" data-status="CANCELADA">⚠️ Cancelada</button>
            </div>
          </div>

          <div>
            <label class="cm-field-label" for="seg_closeModalMotivo">Motivo del Cierre:</label>
            <select id="seg_closeModalMotivo" class="cm-select" data-seg-change="close-motivo">
              <option value="Venta Concretada Exitosamente">Venta Concretada Exitosamente</option>
              <option value="Falta de Inventario / Producto Agotado">Falta de Inventario / Producto Agotado</option>
              <option value="Precio / Fuera de Presupuesto">Precio / Fuera de Presupuesto</option>
              <option value="Tiempos de Entrega">Tiempos de Entrega</option>
              <option value="Compró con la Competencia">Compró con la Competencia</option>
              <option value="El Cliente no Volvió a Responder">El Cliente no Volvió a Responder</option>
              <option value="Cambio de Proyecto / No Requiere Mobiliario">Cambio de Proyecto / No Requiere Mobiliario</option>
              <option value="Otro">Otro Motivo</option>
            </select>
          </div>

          <div>
            <label class="cm-field-label" for="seg_closeModalComentarios">Observaciones y Retroalimentación del Asesor:</label>
            <textarea id="seg_closeModalComentarios" rows="3" class="cm-textarea" placeholder="Ej. El cliente compró comedor; seccional no disponible en el acabado solicitado..." data-seg-input="close-comentarios"></textarea>
          </div>

          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="cm-btn" data-seg-action="close-cerrar">Cancelar</button>
            <button type="button" id="seg_btnSubmitClose" class="cm-btn cm-btn-primary" data-seg-action="submit-close">Confirmar Cierre</button>
          </div>
        </div>
      </div>

      <!-- MODAL AUDITORÍA KEVIN -->
      <div id="seg_modalKevinAudit" class="cm-modal-backdrop cm-hidden" data-seg-backdrop="kevin-audit">
        <div class="cm-modal-card cm-modal-lg" role="dialog" aria-modal="true" aria-labelledby="seg_auditModalTitle">
          <div class="cm-modal-head">
            <h2 id="seg_auditModalTitle" class="cm-modal-title">🛡️ Panel Maestro de Auditoría e Historial de Movimientos</h2>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="seg_btnExportAudit" class="cm-btn cm-btn-emerald" data-seg-action="export-audit">📥 Descargar CSV de Auditoría</button>
              <button type="button" class="cm-modal-close" data-seg-action="close-kevin-audit" aria-label="Cerrar">&times;</button>
            </div>
          </div>

          <div class="cm-seg-audit-kpis">
            <div class="cm-seg-audit-kpi">
              <div class="cm-field-label">Inicios Exitosos 🟢</div>
              <div id="seg_auditMetricLoginsOk" class="cm-seg-audit-kpi-val cm-tabular">0</div>
            </div>
            <div class="cm-seg-audit-kpi">
              <div class="cm-field-label">Intentos Fallidos 🔴</div>
              <div id="seg_auditMetricLoginsFail" class="cm-seg-audit-kpi-val cm-tabular">0</div>
            </div>
            <div class="cm-seg-audit-kpi">
              <div class="cm-field-label">WhatsApps Enviados 📲</div>
              <div id="seg_auditMetricWhatsApps" class="cm-seg-audit-kpi-val cm-tabular">0</div>
            </div>
            <div class="cm-seg-audit-kpi">
              <div class="cm-field-label">Ventas Cerradas 🏆</div>
              <div id="seg_auditMetricCierres" class="cm-seg-audit-kpi-val cm-tabular">0</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="seg_tabAuditLogins" class="cm-seg-tab-btn is-active" data-seg-action="audit-tab" data-tab="LOGINS">🔐 Inicios de Sesión</button>
              <button type="button" id="seg_tabAuditMovimientos" class="cm-seg-tab-btn" data-seg-action="audit-tab" data-tab="MOVIMIENTOS">📋 Registro de Movimientos</button>
              <button type="button" id="seg_tabAuditCotizaciones" class="cm-seg-tab-btn" data-seg-action="audit-tab" data-tab="HISTORIAL_COTIZACIONES">📂 Historial de Cotizaciones</button>
            </div>
            <input type="search" id="seg_auditSearchInput" class="cm-input" style="max-width:260px;" placeholder="🔍 Buscar usuario, folio, IP..." data-seg-input="audit-search">
          </div>

          <div id="seg_auditTableContainer" style="min-height:220px;max-height:48dvh;overflow-y:auto;"></div>
        </div>
      </div>

      <div id="seg_toast" class="cm-toast is-hidden" role="status" aria-live="polite">
        <span id="seg_toastIcon"></span>
        <span id="seg_toastMsg"></span>
      </div>
    `;
  }

  // ============================================================================
  // CABECERA, FILTROS Y RENDERIZADO RESPONSIVE
  // ============================================================================
  function renderUserHeaderAndRoleControls() {
    const user = APP_STATE.user;
    if (!user || !mounted) return;

    const hdrRoleStore = $('seg_hdrUserRoleStore');
    if (hdrRoleStore) {
      hdrRoleStore.textContent = `${user.nombre || user.correo} · ${user.sucursal_label || user.sucursal}`;
    }

    const btnKevin = $('seg_btnKevinAuditHeader');
    if (btnKevin) {
      btnKevin.classList.toggle('cm-hidden', !isKevinReyna(user));
    }

    const selSuc = $('seg_filterSucursal');
    const fixedBadge = $('seg_fixedSucursalBadge');
    const fixedLabel = $('seg_fixedSucursalLabel');
    const asesorWrap = $('seg_filterAsesorWrap');
    const grid = $('seg_filtersGridContainer');

    const userBranches = Array.isArray(user.all_branches) && user.all_branches.length > 0
      ? user.all_branches
      : (user.sucursal && user.sucursal !== 'TODAS' ? [user.sucursal] : []);

    if (user.is_master || user.es_admin) {
      if (selSuc) {
        const prev = selSuc.value;
        selSuc.innerHTML = [
          '<option value="TODAS">Todas las Sucursales</option>',
          '<option value="PLAYA">Playa del Carmen</option>',
          '<option value="COLOSIO">Colosio</option>',
          '<option value="PUERTO CANCUN">Puerto Cancún (PTC)</option>',
          '<option value="CASA CREATA">Casa Creata</option>',
          '<option value="PROYECTOS">Proyectos</option>'
        ].join('');
        if (prev && Array.from(selSuc.options).some(o => o.value === prev)) selSuc.value = prev;
        selSuc.classList.remove('cm-hidden');
      }
      if (fixedBadge) fixedBadge.classList.add('cm-hidden');
      if (asesorWrap) asesorWrap.classList.remove('cm-hidden');
      if (grid) grid.classList.remove('cm-seg-filters-3');
    } else if (userBranches.length > 1) {
      if (selSuc) {
        const prev = selSuc.value;
        selSuc.innerHTML = `<option value="TODAS">Mis tiendas (${userBranches.length})</option>` +
          userBranches.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(getBranchLabel(b))}</option>`).join('');
        if (prev && Array.from(selSuc.options).some(o => o.value === prev)) selSuc.value = prev;
        selSuc.classList.remove('cm-hidden');
      }
      if (fixedBadge) fixedBadge.classList.add('cm-hidden');
      if (asesorWrap) asesorWrap.classList.toggle('cm-hidden', !user.es_gerente);
      if (grid) grid.classList.toggle('cm-seg-filters-3', !user.es_gerente);
    } else {
      const onlyBranch = userBranches[0] || user.sucursal || 'PROYECTOS';
      if (selSuc) {
        selSuc.innerHTML = `<option value="${escapeHtml(onlyBranch)}">${escapeHtml(getBranchLabel(onlyBranch))}</option>`;
        selSuc.value = onlyBranch;
        selSuc.classList.add('cm-hidden');
      }
      if (fixedLabel) fixedLabel.textContent = getBranchLabel(onlyBranch);
      if (fixedBadge) fixedBadge.classList.remove('cm-hidden');
      if (asesorWrap) asesorWrap.classList.toggle('cm-hidden', !user.es_gerente);
      if (grid) grid.classList.toggle('cm-seg-filters-3', !user.es_gerente);
    }
  }

  function populateAdvisorFilter() {
    const select = $('seg_filterAsesor');
    if (!select) return;
    const user = APP_STATE.user;
    if (user && !user.is_master && !user.es_admin && !user.es_gerente) {
      select.innerHTML = `<option value="TODOS">${escapeHtml(user.nombre)}</option>`;
      select.value = 'TODOS';
      return;
    }

    const currentVal = select.value;
    const advisors = APP_STATE.advisors || [];
    const currentSucursal = cleanStr($('seg_filterSucursal')?.value || 'TODAS').toUpperCase();
    const allowedBranches = (user && !user.is_master && !user.es_admin && Array.isArray(user.all_branches) && user.all_branches.length > 0)
      ? new Set(user.all_branches)
      : null;

    const filtered = advisors.filter(a => {
      const aSuc = cleanStr(a.sucursal).toUpperCase();
      if (allowedBranches && !allowedBranches.has(aSuc)) return false;
      if (currentSucursal === 'TODAS') return true;
      return aSuc === currentSucursal;
    });

    select.innerHTML = '<option value="TODOS">Todos los Asesores</option>' +
      filtered.map(a => `<option value="${escapeHtml(a.nombre)}">${escapeHtml(a.nombre)}</option>`).join('');

    if (filtered.some(a => a.nombre === currentVal)) {
      select.value = currentVal;
    } else {
      select.value = 'TODOS';
    }
  }

  function setSegViewMode(mode) {
    const nextMode = cleanStr(mode).toUpperCase() === 'ARCHIVADAS' ? 'ARCHIVADAS' : 'ACTIVAS';
    if (ACTIVE_VIEW_MODE !== nextMode) {
      if (nextMode === 'ARCHIVADAS') {
        notifySegBackStatePush('seg_view_archivadas');
      }
      ACTIVE_VIEW_MODE = nextMode;
    }
    renderQuotes();
    saveSegUiCheckpointNow();
  }

  function renderBadge(q) {
    if (q.Cerrada || q.Archivada) {
      const est = cleanStr(q.Estatus_Cierre || '').toUpperCase();
      const erpTag = q.Archivo_Origen === 'ERP' ? ' (ERP)' : '';
      if (est === 'GANADA') {
        return `<span class="cm-pill cm-pill-emerald">Ganada${erpTag}</span>`;
      }
      if (est === 'CANCELADA') {
        return `<span class="cm-pill cm-pill-rose">Cancelada${erpTag}</span>`;
      }
      if (est === 'PERDIDA') {
        return `<span class="cm-pill cm-pill-slate">Perdida${erpTag}</span>`;
      }
      return `<span class="cm-pill cm-pill-slate">${escapeHtml(q.Estatus_Cierre || 'Archivada')}${erpTag}</span>`;
    }

    const items = q.items || [];
    let hasZero = false;
    let hasInsufficient = false;
    let hasAjustado = false;

    for (const it of items) {
      const st = parseInt(it.Stock_Actual_Total || 0, 10);
      const cant = parseInt(it.Cantidad_Cotizada || 1, 10);
      if (st <= 0) hasZero = true;
      else if (st < cant) hasInsufficient = true;
      else if (st <= 3 || st === cant) hasAjustado = true;
    }

    if (hasZero || hasInsufficient) {
      return '<span class="cm-pill cm-pill-rose">Incompleto</span>';
    }
    if (q.Nivel_Urgencia === 'CRITICO') {
      return '<span class="cm-pill cm-pill-rose">Crítico</span>';
    }
    if (hasAjustado) {
      return '<span class="cm-pill cm-pill-amber">Ajustado</span>';
    }
    if (q.Nivel_Urgencia === 'SOLO_PISO') {
      return '<span class="cm-pill cm-pill-amber">Solo piso</span>';
    }
    return '<span class="cm-pill cm-pill-emerald">Disponible</span>';
  }

  function renderQuotes() {
    if (!mounted) return;
    const quotes = APP_STATE.quotes || [];
    const filterSucursal = cleanStr($('seg_filterSucursal')?.value || 'TODAS').toUpperCase();
    const filterSucursalKey = filterSucursal !== 'TODAS' ? mapTabToBranchKey(filterSucursal) : 'TODAS';
    const filterAsesor = cleanStr($('seg_filterAsesor')?.value || 'TODOS');
    const filterUrgencia = cleanStr($('seg_filterUrgencia')?.value || 'TODOS');
    const rawSearch = cleanStr($('seg_filterSearch')?.value || '');
    const search = rawSearch.toLowerCase();
    const isArchivadasView = ACTIVE_VIEW_MODE === 'ARCHIVADAS';

    const clearBtn = $('seg_btnClearSearch');
    if (clearBtn) clearBtn.classList.toggle('cm-hidden', !search);

    const user = APP_STATE.user;
    const isMasterUser = Boolean(user && (user.is_master || user.es_admin));
    const isGerenteUser = Boolean(user && user.es_gerente);

    const filterAsesorNorm = filterAsesor !== 'TODOS' ? normalizeText(filterAsesor) : '';
    const selectedAdvRec = filterAsesorNorm
      ? (APP_STATE.advisors || []).find(a => normalizeText(a.nombre) === filterAsesorNorm)
      : null;
    const selectedAdvEmail = normalizeEmail(selectedAdvRec && selectedAdvRec.correo);

    const matchesBaseScope = (q) => {
      if (filterSucursalKey !== 'TODAS' && mapTabToBranchKey(q.Sucursal) !== filterSucursalKey) return false;
      if ((isMasterUser || isGerenteUser) && filterAsesorNorm) {
        const qEm = normalizeEmail(q.Correo_Asesor);
        if (selectedAdvEmail && qEm) {
          if (selectedAdvEmail !== qEm) return false;
        } else if (normalizeText(q.Asesor) !== filterAsesorNorm && !namesMatchTokenAware(q.Asesor, filterAsesor)) {
          return false;
        }
      }
      return true;
    };

    const scopedQuotes = quotes.filter(matchesBaseScope);
    const activeScopedCount = scopedQuotes.filter(q => !(q.Cerrada || q.Archivada)).length;
    const archivedScopedCount = scopedQuotes.filter(q => Boolean(q.Cerrada || q.Archivada)).length;

    const tabAct = $('seg_tabActivas');
    const tabArch = $('seg_tabArchivadas');
    const cntAct = $('seg_countActivas');
    const cntArch = $('seg_countArchivadas');
    if (tabAct) {
      tabAct.classList.toggle('is-active', !isArchivadasView);
      tabAct.setAttribute('aria-selected', !isArchivadasView ? 'true' : 'false');
    }
    if (tabArch) {
      tabArch.classList.toggle('is-active', isArchivadasView);
      tabArch.setAttribute('aria-selected', isArchivadasView ? 'true' : 'false');
    }
    if (cntAct) cntAct.textContent = String(activeScopedCount);
    if (cntArch) cntArch.textContent = String(archivedScopedCount);

    const filtered = scopedQuotes.filter(q => {
      const isClosedOrArchived = Boolean(q.Cerrada || q.Archivada);
      if (!search) {
        if (isArchivadasView) {
          if (!isClosedOrArchived) return false;
        } else {
          if (isClosedOrArchived) return false;
          if (filterUrgencia !== 'TODOS' && q.Nivel_Urgencia !== filterUrgencia) return false;
        }
      }

      if (search) {
        const normSearch = search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const tokens = normSearch.split(/\s+/).filter(Boolean);
        const itemsText = (q.items || []).map(it =>
          `${it.Nombre_Producto || ''} ${it.Clave_Producto || ''} ${it.SKU || ''} ${it.Modelo || ''}`
        ).join(' ');
        const fullHaystack = `
          ${q.Folio_ERP || ''} ${q.Cliente || ''} ${q.WhatsApp_Cliente || ''}
          ${q.Asesor || ''} ${q.Correo_Asesor || ''} ${q.Sucursal || ''}
          ${q.Sucursal_Label || ''} ${q.Estatus_ERP || ''} ${q.Estatus_Cierre || ''}
          ${q.Motivo_Cierre || ''} ${q.Comentarios_Cierre || ''}
          ${q.Motivo_Urgencia || ''} ${q.Fecha_Cotizacion || ''} ${itemsText}
        `.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const compactHaystack = fullHaystack.replace(/[^a-z0-9]+/g, '');
        const allMatched = tokens.every(tok => {
          if (fullHaystack.includes(tok)) return true;
          const compactTok = tok.replace(/[^a-z0-9]+/g, '');
          return compactTok.length >= 2 && compactHaystack.includes(compactTok);
        });
        if (!allMatched) return false;
      }
      return true;
    });

    const statsEl = $('seg_statsSummary');
    if (statsEl) {
      if (search) {
        statsEl.innerHTML = `<strong>${filtered.length}</strong> resultados para “${escapeHtml(rawSearch)}” (activas y archivadas)`;
      } else if (isArchivadasView) {
        statsEl.innerHTML = `<strong>${filtered.length}</strong> cotizaciones archivadas / cerradas`;
      } else {
        statsEl.innerHTML = `<strong>${filtered.length}</strong> cotizaciones activas`;
      }
    }

    const closuresElem = $('seg_closuresMetricsSummary');
    if (closuresElem) {
      if (user && (user.es_gerente || user.is_master)) {
        const closedQuotes = scopedQuotes.filter(q => q.Cerrada || q.Archivada);
        const ganadas = closedQuotes.filter(q => q.Estatus_Cierre === 'GANADA').length;
        const perdidas = closedQuotes.filter(q => q.Estatus_Cierre === 'PERDIDA' || q.Estatus_Cierre === 'CANCELADA').length;
        if (closedQuotes.length > 0) {
          const pct = Math.round((ganadas / closedQuotes.length) * 100);
          closuresElem.innerHTML = `<span class="cm-pill cm-pill-slate">Cierres: ${closedQuotes.length} · ${ganadas} ganadas (${pct}%) · ${perdidas} perdidas/canc.</span>`;
        } else {
          closuresElem.innerHTML = '';
        }
      } else {
        closuresElem.innerHTML = '';
      }
    }

    const tbody = $('seg_tableBody');
    const mobileCards = $('seg_mobileCards');

    if (!filtered.length) {
      const emptyMsg = isArchivadasView
        ? 'Sin cotizaciones archivadas para este filtro.'
        : 'Sin cotizaciones activas para este filtro.';
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="7" class="cm-empty" style="border:none;">${emptyMsg}</td></tr>`;
      }
      if (mobileCards) {
        mobileCards.innerHTML = `<div class="cm-empty">${emptyMsg}</div>`;
      }
      return;
    }

    const SEG_PAGE_SIZE = 80;
    const filterKey = [ACTIVE_VIEW_MODE, filterSucursalKey, filterAsesor, filterUrgencia, search].join('|');
    if (filterKey !== renderQuotes._lastFilterKey) {
      renderQuotes._lastFilterKey = filterKey;
      if (renderQuotes._preserveNextLimit) {
        renderQuotes._preserveNextLimit = false;
      } else {
        renderQuotes._limit = SEG_PAGE_SIZE;
      }
    } else if (renderQuotes._preserveNextLimit) {
      renderQuotes._preserveNextLimit = false;
    }
    const curLimit = Math.max(SEG_PAGE_SIZE, Number(renderQuotes._limit || SEG_PAGE_SIZE));
    const visibleFiltered = filtered.slice(0, curLimit);
    const hasMore = filtered.length > visibleFiltered.length;
    const remainingCount = Math.max(0, filtered.length - visibleFiltered.length);

    const hasRealViewport = (typeof global !== 'undefined' && typeof global.innerWidth === 'number' && global.innerWidth > 0);
    const renderDesktop = !hasRealViewport || global.innerWidth >= 1024;
    const renderMobile = !hasRealViewport || global.innerWidth < 1024;

    // Desktop Table (>= 1024px)
    if (tbody) {
      if (!renderDesktop) {
        tbody.innerHTML = '';
      } else {
      const desktopRowsHtml = visibleFiltered.map(q => {
        const sucRule = (APP_STATE.sucursales && APP_STATE.sucursales[q.Sucursal]) || {};
        const isClosedOrArch = Boolean(q.Cerrada || q.Archivada);
        const avisoTag = q.Fecha_Ultimo_Aviso
          ? `<span class="cm-pill cm-pill-emerald cm-tabular">${escapeHtml(q.Fecha_Ultimo_Aviso)}</span>`
          : (isClosedOrArch && q.Fecha_Cierre
            ? `<span class="cm-pill cm-pill-slate cm-tabular">Cierre: ${escapeHtml(q.Fecha_Cierre)}</span>`
            : '<span class="cm-pill cm-pill-slate">Sin aviso</span>');
        // EXACT #6 stamp: "App/cotización" ONLY when q.Creada_En_App === true
        const appOriginTag = q.Creada_En_App
          ? '<div style="margin-top:4px;"><span class="cm-seg-app-stamp">App/cotización</span></div>'
          : '';
        const archiveDetailText = isClosedOrArch
          ? [q.Motivo_Cierre, q.Comentarios_Cierre].filter(Boolean).join(' · ')
          : '';

        const itemsListHtml = (q.items || []).map(it => {
          const stTotal = parseInt(it.Stock_Actual_Total || 0, 10);
          const cantPedida = parseInt(it.Cantidad_Cotizada || 1, 10);
          let pillCls = 'cm-pill-emerald';
          let pillTxt = `${stTotal} pzas`;
          if (stTotal <= 0) { pillCls = 'cm-pill-rose'; pillTxt = 'Agotado'; }
          else if (stTotal < cantPedida) { pillCls = 'cm-pill-rose'; pillTxt = `${stTotal}/${cantPedida}`; }
          else if (stTotal === cantPedida || stTotal <= 3) { pillCls = 'cm-pill-amber'; pillTxt = `${stTotal} pzas`; }

          return `
            <div class="cm-seg-item-row">
              <span class="cm-seg-item-name">${escapeHtml(it.Nombre_Producto)} <span style="color:var(--cm-muted);font-weight:500;">(${escapeHtml(it.Cantidad_Cotizada)})</span></span>
              <span class="cm-pill ${pillCls}">${pillTxt}</span>
            </div>
          `;
        }).join('');

        return `
          <tr>
            <td>
              <div class="cm-mono" style="font-weight:800;font-size:var(--cm-ui-font);">${escapeHtml(q.Folio_ERP)}</div>
              <div class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);margin-top:2px;">${escapeHtml(q.Fecha_Cotizacion)}</div>
              ${appOriginTag}
            </td>
            <td>
              <div style="font-weight:700;">${escapeHtml(q.Asesor)}</div>
              <div style="font-size:var(--cm-ui-font);color:var(--cm-muted);margin-top:2px;">${escapeHtml(sucRule.label || q.Sucursal)}</div>
            </td>
            <td>
              <div style="font-weight:800;">${escapeHtml(q.Cliente)}</div>
              <div style="margin-top:4px;">
                ${q.WhatsApp_Cliente
                  ? `<span class="cm-mono" style="font-size:var(--cm-ui-font);color:var(--cm-ink-2);">${escapeHtml(q.WhatsApp_Cliente)}</span>`
                  : `<button type="button" class="cm-seg-link-btn" data-seg-action="prompt-phone" data-folio="${escapeHtml(q.Folio_ERP)}">+ Agregar celular</button>`}
              </div>
            </td>
            <td style="min-width:220px;max-width:360px;">
              <div class="cm-seg-items-box">${itemsListHtml}</div>
            </td>
            <td>
              <div style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;">
                ${renderBadge(q)}
                <span style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(isClosedOrArch ? (archiveDetailText || 'Archivada automáticamente') : q.Motivo_Urgencia)}</span>
              </div>
            </td>
            <td>${avisoTag}</td>
            <td>
              <div style="display:flex;flex-direction:column;gap:6px;">
                <button type="button" class="cm-btn ${isClosedOrArch ? 'cm-btn-ghost' : 'cm-btn-accent'}" data-seg-action="open-preview" data-folio="${escapeHtml(q.Folio_ERP)}">${isClosedOrArch ? '👁️ Ver detalle' : '📲 Seguimiento'}</button>
                ${isClosedOrArch
                  ? `<span class="cm-pill ${q.Estatus_Cierre === 'GANADA' ? 'cm-pill-emerald' : 'cm-pill-slate'}">📦 Archivada</span>`
                  : `<button type="button" class="cm-btn cm-btn-ghost" data-seg-action="open-cerrar" data-folio="${escapeHtml(q.Folio_ERP)}">🔒 Cerrar</button>`}
              </div>
            </td>
          </tr>
        `;
      }).join('');
      const loadMoreRowHtml = hasMore
        ? `<tr><td colspan="7" style="text-align:center;padding:10px;"><button type="button" class="cm-btn cm-btn-ghost" data-seg-action="load-more-quotes">Ver más (${remainingCount})</button></td></tr>`
        : '';
      tbody.innerHTML = desktopRowsHtml + loadMoreRowHtml;
      }
    }

    // Mobile & Tablet Cards (< 1024px)
    if (mobileCards) {
      if (!renderMobile) {
        mobileCards.innerHTML = '';
      } else {
      const mobileCardsHtml = visibleFiltered.map(q => {
        const sucRule = (APP_STATE.sucursales && APP_STATE.sucursales[q.Sucursal]) || {};
        const isClosedOrArch = Boolean(q.Cerrada || q.Archivada);
        // EXACT #6 stamp identical on desktop AND mobile
        const appOriginTag = q.Creada_En_App
          ? '<span class="cm-seg-app-stamp">App/cotización</span>'
          : '';
        const archiveNoteHtml = isClosedOrArch
          ? `<div class="cm-seg-archive-note">📦 <strong>Archivada</strong>${q.Fecha_Cierre ? ` · ${escapeHtml(q.Fecha_Cierre)}` : ''}${q.Motivo_Cierre ? ` · ${escapeHtml(q.Motivo_Cierre)}` : ''}${q.Comentarios_Cierre ? ` — ${escapeHtml(q.Comentarios_Cierre)}` : ''}</div>`
          : '';

        const itemsListHtml = (q.items || []).map(it => {
          const stTotal = parseInt(it.Stock_Actual_Total || 0, 10);
          const cantPedida = parseInt(it.Cantidad_Cotizada || 1, 10);
          const pillCls = (stTotal <= 0 || stTotal < cantPedida) ? 'cm-pill-rose' : (stTotal <= 3 ? 'cm-pill-amber' : 'cm-pill-emerald');
          return `
            <div class="cm-seg-item-row">
              <span class="cm-seg-item-name">${escapeHtml(it.Nombre_Producto)} <span style="color:var(--cm-muted);">(${escapeHtml(it.Cantidad_Cotizada)})</span></span>
              <span class="cm-pill ${pillCls}">${stTotal} pz</span>
            </div>
          `;
        }).join('');

        return `
          <article class="cm-seg-card${isClosedOrArch ? ' is-archived' : ''}" data-folio-card="${escapeHtml(q.Folio_ERP)}">
            <div class="cm-seg-card-top">
              <div style="min-width:0;flex:1;">
                <div class="cm-seg-card-folio-row">
                  <span class="cm-seg-folio-code">${escapeHtml(q.Folio_ERP)}</span>
                  <span style="font-size:var(--cm-ui-font);font-weight:700;color:var(--cm-accent);">${escapeHtml(sucRule.label || q.Sucursal)}</span>
                  <span class="cm-tabular" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(q.Fecha_Cotizacion)}</span>
                  ${appOriginTag}
                </div>
                <h3 class="cm-seg-client-name">${escapeHtml(q.Cliente)}</h3>
                <div class="cm-seg-phone-row">
                  ${q.WhatsApp_Cliente
                    ? `<span class="cm-mono" style="font-weight:700;">${escapeHtml(q.WhatsApp_Cliente)}</span>`
                    : `<button type="button" class="cm-seg-link-btn" data-seg-action="prompt-phone" data-folio="${escapeHtml(q.Folio_ERP)}">+ Agregar celular</button>`}
                </div>
              </div>
              <div style="flex-shrink:0;">${renderBadge(q)}</div>
            </div>

            <div class="cm-seg-items-box">${itemsListHtml}</div>
            ${archiveNoteHtml}

            <div class="cm-seg-card-foot">
              <span style="min-width:0;word-break:break-word;">${escapeHtml(q.Asesor)}</span>
              ${q.Fecha_Ultimo_Aviso
                ? `<span class="cm-pill cm-pill-emerald cm-tabular">${escapeHtml(q.Fecha_Ultimo_Aviso)}</span>`
                : '<span class="cm-pill cm-pill-slate">Sin aviso</span>'}
            </div>

            <div class="cm-seg-card-actions">
              <button type="button" class="cm-btn ${isClosedOrArch ? 'cm-btn-ghost' : 'cm-btn-accent'}" data-seg-action="open-preview" data-folio="${escapeHtml(q.Folio_ERP)}">${isClosedOrArch ? '👁️ Ver detalle' : '📲 Seguimiento'}</button>
              ${isClosedOrArch
                ? `<span class="cm-pill ${q.Estatus_Cierre === 'GANADA' ? 'cm-pill-emerald' : 'cm-pill-slate'}">📦 Archivada</span>`
                : `<button type="button" class="cm-btn" data-seg-action="open-cerrar" data-folio="${escapeHtml(q.Folio_ERP)}">🔒 Cerrar</button>`}
            </div>
          </article>
        `;
      }).join('');
      const loadMoreMobileHtml = hasMore
        ? `<div style="text-align:center;padding:10px 0;"><button type="button" class="cm-btn cm-btn-ghost" data-seg-action="load-more-quotes">Ver más (${remainingCount})</button></div>`
        : '';
      mobileCards.innerHTML = mobileCardsHtml + loadMoreMobileHtml;
      }
    }

    applySilentImageProtection(rootEl);
  }
