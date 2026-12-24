  // ============================================================================
  // NAVEGACIÓN DE PESTAÑAS Y EXPORTACIÓN CSV (SIN URLS DRIVE EN FOTOS)
  // ============================================================================
  function switchHistoryTab(tabName, opts) {
    const options = opts || {};
    if (!state.allowedTabs.includes(tabName)) {
      tabName = state.allowedTabs[0] || 'quotes';
    }
    const prevTab = state.activeTab;
    if (!options.fromBack && !options.silent && prevTab && prevTab !== tabName && state.allowedTabs.includes(prevTab)) {
      if (tabHistory[tabHistory.length - 1] !== prevTab) {
        tabHistory.push(prevTab);
        if (tabHistory.length > 10) tabHistory.shift();
      }
    }
    state.activeTab = tabName;
    const allTabs = ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos', 'users', 'presence'];
    allTabs.forEach(t => {
      const btn = $('hist_tabBtn_' + t);
      const panel = $('hist_tabPanel_' + t);
      if (btn) btn.classList.toggle('is-active', t === tabName);
      if (panel) panel.classList.toggle('cm-hidden', t !== tabName);
    });
    if (tabName === 'users' && isExclusiveKevinSession()) {
      loadAdminUsersFromServer(false);
    }
    if (tabName === 'catalogs') {
      loadCatalogsFromServer(false);
      try {
        const seenW = JSON.parse(localStorage.getItem('creata_cat_replies_seen_v1') || '{}') || {};
        state.catalogRows.forEach(function (c) { if (/RESPOND/i.test(c.estatus || '')) seenW[c.id] = c.fechaRespuesta || '1'; });
        localStorage.setItem('creata_cat_replies_seen_v1', JSON.stringify(seenW));
      } catch (e) {}
    }
    if (state.dirtyTabs && state.dirtyTabs[tabName] && typeof renderTabByName === 'function') {
      renderTabByName(tabName);
    }
    if (!options.fromBack && !options.silent && !_histRestoringCheckpoint && prevTab !== tabName) {
      notifyHistBackStatePush('hist_tab');
    }
    saveHistCheckpointNow();
  }

  function exportActiveHistoryCsv() {
    let filename = 'CREATA_Historial.csv';
    let headers = [];
    let rows = [];

    if (state.activeTab === 'quotes') {
      filename = 'CREATA_Historial_Cotizaciones.csv';
      headers = ['FOLIO', 'ID', 'FECHA', 'TIENDA', 'ASESOR', 'CLIENTE', 'TELEFONO', 'PARTIDAS', 'SKUS', 'SUBTOTAL', 'IVA', 'TOTAL', 'ESTADO'];
      rows = getFilteredQuotes().map(q => [
        q.folioErp, q.idErp, q.fechaHora, q.tiendaErp, q.nombreAsesor,
        q.cliente, q.telefono, q.partidasCant, q.resumenSkus,
        q.subtotalNum.toFixed(2), q.ivaNum.toFixed(2), q.totalNum.toFixed(2), q.segStatus
      ]);
    } else if (state.activeTab === 'seguimiento') {
      filename = 'CREATA_Historial_Seguimiento.csv';
      headers = ['FECHA', 'TIPO', 'ESTADO', 'FOLIO', 'SUCURSAL', 'ASESOR', 'CLIENTE', 'ACCION', 'DETALLE'];
      rows = getFilteredSeguimiento().map(e => [
        e.fecha, e.kind, e.status, e.folio, e.sucursal, e.asesor, e.cliente, e.accion, e.detalle
      ]);
    } else if (state.activeTab === 'cuestionario') {
      filename = 'CREATA_Cuestionario_Inicial.csv';
      headers = ['FECHA', 'ID', 'OPCION_CLAVE', 'COMO_SE_ENTERO', 'TIENDA', 'ASESOR', 'CORREO', 'PUESTO', 'DISPOSITIVO'];
      rows = getFilteredCuestionario().map(q => [
        q.fecha, q.id, q.opcionClave, q.comoSeEntero, q.tienda, q.asesor, q.correoAsesor, q.puesto, q.dispositivo
      ]);
    } else if (state.activeTab === 'catalogs') {
      filename = 'CREATA_Historial_Catalogos.csv';
      headers = ['FECHA', 'ID', 'TIPO', 'NOMBRE', 'CLIENTE', 'ASESOR', 'SUCURSAL', 'PRODUCTOS', 'ESTATUS', 'FECHA_RESPUESTA', 'RESPUESTA'];
      rows = getFilteredCatalogs().map(c => [
        c.fecha, c.id, c.tipo, c.nombre, c.cliente, c.asesor, c.sucursal || '', String(c.productos || 0), c.estatus, c.fechaRespuesta || '', c.respuesta || ''
      ]);
    } else if (state.activeTab === 'stocksug') {
      filename = 'CREATA_SinStock_y_Sugerencias.csv';
      headers = ['FECHA', 'TIPO', 'ESTATUS', 'SUCURSAL', 'ASESOR', 'SKU', 'PRODUCTO_O_TIPO', 'PIEZAS_O_AMBIENTE', 'COMENTARIO'];
      rows = getFilteredStockSugItems().map(r => [
        r.fecha,
        r.kind === 'DEMANDA' ? 'SIN STOCK' : 'SUGERENCIA',
        r.estatus,
        r.sucursal,
        r.asesor,
        r.sku || '',
        r.kind === 'DEMANDA' ? (r.modelo || '') : (r.tipoProducto || ''),
        r.kind === 'DEMANDA' ? String(r.piezas || 1) : (r.ambiente || ''),
        r.comentarios || ''
      ]);
    } else if (state.activeTab === 'users' && isExclusiveKevinSession()) {
      filename = 'CREATA_Cuentas_Administrativas.csv';
      headers = ['AREA', 'NOMBRE', 'PUESTO', 'CORREO', 'CLAVE_TEMP', 'CONTRASENA', 'ASESOR_ERP', 'DESCUENTO', 'WEB', 'APP_WEB', 'APP_MOVIL', 'PROGRAMA_PC', 'ULTIMA_PLATAFORMA', 'ULTIMA_CONEXION', 'VERSION_APP'];
      rows = (state.adminUsers || []).map(u => [
        u.area, u.nombre, u.puesto, u.correo, u.claveTemp, u.claveDefinitiva, u.asesorErp, u.descuento,
        (u.perms && u.perms.plataformaWeb === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaAppWeb === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaAppMovil === false) ? 'NO' : 'SI',
        (u.perms && u.perms.plataformaPrograma === false) ? 'NO' : 'SI',
        u.lastPlatform || '', u.lastConnection || '', u.appVersion || ''
      ]);
    } else if (state.activeTab === 'bodegas') {
      filename = 'CREATA_Cambios_Bodegas.csv';
      headers = ['FECHA_HORA', 'SKU', 'NOMBRE', 'PROVEEDOR', 'TIPO_CAMBIO', 'BODEGA_UBICACION', 'ANTES', 'DESPUES', 'DELTA', 'TOTAL_ANTES_DESPUES'];
      rows = getFilteredBodegaChanges().map(r => [
        r.fechaHora, r.sku, r.nombre, r.proveedor, r.tipoCambio, r.bodegaUbicacion, r.antes, r.despues, r.delta, r.totalAntesDespues
      ]);
    } else if (state.activeTab === 'photos') {
      filename = 'CREATA_Historial_Fotos.csv';
      headers = ['SKU', 'PRODUCTO', 'AUTOR', 'AREA', 'FECHA'];
      rows = getFilteredPhotos().map(p => [
        p.sku, p.nombreProducto, p.quienSubio, p.puestoSucursal, p.fechaHora
      ]);
    } else if (state.activeTab === 'presence') {
      filename = 'CREATA_Equipo_Estado.csv';
      headers = ['NOMBRE', 'SUCURSAL', 'ROL', 'ESTADO', 'ULTIMA_ACTIVIDAD'];
      rows = getFilteredPresenceUsers().map(u => [
        u.nombre, u.sucursal, u.rol, u.online ? 'Conectado' : 'Desconectado', formatPresenceLastSeen(u.lastSeenMs, u.online)
      ]);
    } else {
      filename = 'CREATA_Bitacora.csv';
      headers = ['FECHA', 'CLASIFICACION', 'CATEGORIA', 'MODULO', 'EVENTO', 'ESTADO', 'USUARIO', 'SUCURSAL', 'REFERENCIA', 'DETALLE'];
      rows = getFilteredHistorial().map(r => [
        r.fecha, r.clasificacion, r.category || 'SISTEMA', r.modulo, r.evento, r.estado, r.usuario, r.sucursal, r.referencia, r.detalle
      ]);
    }

    const esc = (v) => {
      let s = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? ('"' + s.replace(/"/g, '""') + '"') : s;
    };

    const csvContent = '\uFEFF' + [headers].concat(rows).map(r => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('CSV descargado');
  }

  function showToast(msg) {
    const t = $('hist_toast');
    const m = $('hist_toastMsg');
    if (!t || !m) return;
    m.textContent = msg;
    t.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      const el = $('hist_toast');
      if (el) el.classList.add('is-hidden');
    }, 2600);
  }

  // ============================================================================
  // CHECKPOINT "DÓNDE ME QUEDÉ" (creata_hist_checkpoint_v1, #4)
  // ============================================================================
  function saveHistCheckpointNow() {
    if (!mounted || !_histCheckpointRestoredOnce || _histRestoringCheckpoint) return;
    try {
      const quoteOpen = Boolean(activeInspectedQuote && !$('hist_quoteInspectModal')?.classList.contains('cm-hidden'));
      const photoOpen = Boolean(activeInspectedPhoto && !$('hist_photoPreviewModal')?.classList.contains('cm-hidden'));
      const cp = {
        savedAt: Date.now(),
        userEmail: state.session ? state.session.correo : '',
        activeTab: state.activeTab,
        searchQuery: state.searchQuery,
        historialClassFilter: state.historialClassFilter,
        historialCategoryFilter: state.historialCategoryFilter,
        historialBranchFilter: state.historialBranchFilter,
        bodegaWarehouseFilter: state.bodegaWarehouseFilter,
        bodegaTypeFilter: state.bodegaTypeFilter,
        quotesStoreFilter: state.quotesStoreFilter,
        quotesStatusFilter: state.quotesStatusFilter,
        segKindFilter: state.segKindFilter,
        segStatusFilter: state.segStatusFilter,
        catalogTypeFilter: state.catalogTypeFilter,
        cuestionarioStoreFilter: state.cuestionarioStoreFilter,
        cuestionarioOptionFilter: state.cuestionarioOptionFilter,
        presenceFilter: state.presenceFilter,
        scrollY: Math.round(global.scrollY || 0),
        containerScrollTop: rootEl ? Math.round(rootEl.scrollTop || 0) : 0,
        openModal: quoteOpen
          ? { type: 'quote', folio: activeInspectedQuote.folioErp }
          : (photoOpen ? { type: 'photo', sku: activeInspectedPhoto.sku, ts: activeInspectedPhoto.ts } : null)
      };
      writeJsonStorage(HIST_CHECKPOINT_KEY, cp);
    } catch (e) {}
  }

  function restoreHistCheckpointOnce() {
    _histCheckpointRestoredOnce = true;
    _histRestoringCheckpoint = true;
    try {
      const cp = readJsonStorage(HIST_CHECKPOINT_KEY, null);
      if (!cp || typeof cp !== 'object' || (cp.userEmail && state.session && cp.userEmail !== state.session.correo)) {
        switchHistoryTab(state.activeTab);
        renderAll();
        _histRestoringCheckpoint = false;
        return;
      }

      if (cp.activeTab && state.allowedTabs.includes(cp.activeTab)) {
        state.activeTab = cp.activeTab;
      }
      if (typeof cp.searchQuery === 'string') {
        state.searchQuery = cp.searchQuery;
        const sInp = $('hist_globalSearch');
        const cBtn = $('hist_btnClearSearch');
        if (sInp) sInp.value = cp.searchQuery;
        if (cBtn) cBtn.classList.toggle('cm-hidden', !cp.searchQuery);
      }
      if (cp.presenceFilter && ['ALL', 'ONLINE', 'OFFLINE', 'GUESTS'].includes(cp.presenceFilter)) {
        state.presenceFilter = cp.presenceFilter;
      }
      if (cp.quotesStoreFilter) {
        const el = $('hist_quotesStoreSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.quotesStoreFilter)) {
          el.value = cp.quotesStoreFilter;
          state.quotesStoreFilter = cp.quotesStoreFilter;
        }
      }
      if (cp.quotesStatusFilter) {
        const el = $('hist_quotesStatusSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.quotesStatusFilter)) {
          el.value = cp.quotesStatusFilter;
          state.quotesStatusFilter = cp.quotesStatusFilter;
        }
      }
      if (cp.segKindFilter) {
        state.segKindFilter = cp.segKindFilter;
        rootEl?.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === state.segKindFilter);
        });
      }
      if (cp.segStatusFilter) {
        const el = $('hist_segStatusSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.segStatusFilter)) {
          el.value = cp.segStatusFilter;
          state.segStatusFilter = cp.segStatusFilter;
        }
      }
      if (cp.catalogTypeFilter && ['ALL', 'PDF', 'URL', 'REPLIED'].includes(cp.catalogTypeFilter)) {
        state.catalogTypeFilter = cp.catalogTypeFilter;
        rootEl?.querySelectorAll('[data-hist-catalog-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-catalog-type') === state.catalogTypeFilter);
        });
      }
      if (cp.cuestionarioStoreFilter) {
        const el = $('hist_cuestionarioStoreSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.cuestionarioStoreFilter)) {
          el.value = cp.cuestionarioStoreFilter;
          state.cuestionarioStoreFilter = cp.cuestionarioStoreFilter;
        }
      }
      if (cp.cuestionarioOptionFilter) {
        const el = $('hist_cuestionarioOptionSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.cuestionarioOptionFilter)) {
          el.value = cp.cuestionarioOptionFilter;
          state.cuestionarioOptionFilter = cp.cuestionarioOptionFilter;
        }
      }
      if (cp.historialClassFilter) {
        state.historialClassFilter = cp.historialClassFilter;
        rootEl?.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === state.historialClassFilter);
        });
      }
      if (cp.historialCategoryFilter) {
        const el = $('hist_historialCategorySelect');
        if (el && Array.from(el.options).some(o => o.value === cp.historialCategoryFilter)) {
          el.value = cp.historialCategoryFilter;
          state.historialCategoryFilter = cp.historialCategoryFilter;
        }
      }
      if (cp.historialBranchFilter) {
        const el = $('hist_historialBranchSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.historialBranchFilter)) {
          el.value = cp.historialBranchFilter;
          state.historialBranchFilter = cp.historialBranchFilter;
        }
      }
      if (cp.bodegaTypeFilter && ['ALL', 'ENTRADA', 'SALIDA', 'TRASPASO', 'AGOTADO', 'NUEVO_STOCK'].includes(cp.bodegaTypeFilter)) {
        state.bodegaTypeFilter = cp.bodegaTypeFilter;
        rootEl?.querySelectorAll('[data-hist-bodega-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-bodega-type') === state.bodegaTypeFilter);
        });
      }
      if (cp.bodegaWarehouseFilter) {
        const el = $('hist_bodegasWarehouseSelect');
        if (el && Array.from(el.options).some(o => o.value === cp.bodegaWarehouseFilter)) {
          el.value = cp.bodegaWarehouseFilter;
          state.bodegaWarehouseFilter = cp.bodegaWarehouseFilter;
        }
      }

      switchHistoryTab(state.activeTab);
      renderAll();

      if (cp.openModal && cp.openModal.type === 'quote' && cp.openModal.folio) {
        const match = state.quoteRows.find(q => q.folioErp === cp.openModal.folio);
        if (match) openQuoteDetailModal(match);
      } else if (cp.openModal && cp.openModal.type === 'photo' && cp.openModal.sku) {
        const matchP = (cp.openModal.ts !== undefined && cp.openModal.ts !== null
          ? state.photoRows.find(p => p.sku === cp.openModal.sku && p.ts === cp.openModal.ts)
          : null) || state.photoRows.find(p => p.sku === cp.openModal.sku);
        if (matchP) openPhotoLightbox(matchP);
      }

      const restoreScroll = () => {
        try {
          if (rootEl && typeof cp.containerScrollTop === 'number' && cp.containerScrollTop > 0) {
            rootEl.scrollTop = cp.containerScrollTop;
          }
          if (typeof cp.scrollY === 'number' && cp.scrollY > 0) {
            global.scrollTo(0, cp.scrollY);
          }
        } catch (e) {
        } finally {
          _histRestoringCheckpoint = false;
        }
      };

      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(restoreScroll));
      } else {
        restoreScroll();
      }
    } catch (e) {
      _histRestoringCheckpoint = false;
      switchHistoryTab(state.activeTab);
      renderAll();
    }
  }

  // ============================================================================
  // EVENTOS DELEGADOS (LIMPIADOS EN unmount())
  // ============================================================================
  function bindDelegatedListeners() {
    if (!rootEl) return;

    const onClick = (ev) => {
      const target = ev.target;
      if (!target) return;

      if (target.dataset && target.dataset.histBackdrop) {
        closeModal(target.dataset.histBackdrop);
        return;
      }

      const tabBtn = target.closest ? target.closest('[data-hist-tab]') : null;
      if (tabBtn) {
        switchHistoryTab(tabBtn.getAttribute('data-hist-tab'));
        return;
      }

      const segKindBtn = target.closest ? target.closest('[data-hist-seg-kind]') : null;
      if (segKindBtn) {
        state.segKindFilter = segKindBtn.getAttribute('data-hist-seg-kind') || 'ALL';
        rootEl.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === state.segKindFilter);
        });
        if (state.segKindFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderSeguimientoTab();
        saveHistCheckpointNow();
        return;
      }

      const presenceFilterBtn = target.closest ? target.closest('[data-hist-presence-filter]') : null;
      if (presenceFilterBtn) {
        const nextF = presenceFilterBtn.getAttribute('data-hist-presence-filter') || 'ALL';
        state.presenceFilter = ['ALL', 'ONLINE', 'OFFLINE', 'GUESTS'].includes(nextF) ? nextF : 'ALL';
        if (state.presenceFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderPresencePanel();
        saveHistCheckpointNow();
        return;
      }

      const classBtn = target.closest ? target.closest('[data-hist-class]') : null;
      if (classBtn) {
        state.historialClassFilter = classBtn.getAttribute('data-hist-class') || 'ALL';
        rootEl.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === state.historialClassFilter);
        });
        if (state.historialClassFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
        return;
      }

      const bodTypeBtn = target.closest ? target.closest('[data-hist-bodega-type]') : null;
      if (bodTypeBtn) {
        state.bodegaTypeFilter = bodTypeBtn.getAttribute('data-hist-bodega-type') || 'ALL';
        rootEl.querySelectorAll('[data-hist-bodega-type]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-bodega-type') === state.bodegaTypeFilter);
        });
        state.renderLimits.bodegas = HIST_PAGE_SIZE_DEFAULT;
        if (state.bodegaTypeFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderBodegasTab();
        saveHistCheckpointNow();
        return;
      }

      const stockSugKindBtn = target.closest ? target.closest('[data-hist-stocksug-kind]') : null;
      if (stockSugKindBtn) {
        state.stockSugFilter = stockSugKindBtn.getAttribute('data-hist-stocksug-kind') || 'ALL';
        rootEl.querySelectorAll('[data-hist-stocksug-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-stocksug-kind') === state.stockSugFilter);
        });
        if (state.stockSugFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderStockSugTab();
        saveHistCheckpointNow();
        return;
      }

      const catTypeBtn = target.closest ? target.closest('[data-hist-catalog-type]') : null;
      if (catTypeBtn) {
        const nextType = catTypeBtn.getAttribute('data-hist-catalog-type') || 'ALL';
        state.catalogTypeFilter = ['ALL', 'PDF', 'URL', 'REPLIED'].includes(nextType) ? nextType : 'ALL';
        state.selectedCatalogGroupKey = '';
        if (state.catalogTypeFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCatalogsTab();
        saveHistCheckpointNow();
        return;
      }

      const loadMoreBtn = target.closest ? target.closest('[data-hist-load-more]') : null;
      if (loadMoreBtn) {
        const tabKey = loadMoreBtn.getAttribute('data-hist-load-more');
        if (tabKey && state.renderLimits) {
          const step = tabKey === 'photos' ? HIST_PAGE_SIZE_PHOTOS : HIST_PAGE_SIZE_DEFAULT;
          state.renderLimits[tabKey] = (Number(state.renderLimits[tabKey]) || step) + step;
          if (typeof renderTabByName === 'function') renderTabByName(tabKey);
        }
        return;
      }

      const quoteTrigger = target.closest ? target.closest('[data-hist-open-quote]') : null;
      if (quoteTrigger) {
        const idx = parseInt(quoteTrigger.getAttribute('data-hist-open-quote'), 10);
        const list = getFilteredQuotes();
        if (!isNaN(idx) && list[idx]) openQuoteDetailModal(list[idx]);
        return;
      }

      const photoTrigger = target.closest ? target.closest('[data-hist-open-photo]') : null;
      if (photoTrigger) {
        const idx = parseInt(photoTrigger.getAttribute('data-hist-open-photo'), 10);
        const list = getFilteredPhotos();
        if (!isNaN(idx) && list[idx]) openPhotoLightbox(list[idx]);
        return;
      }

      const bodegaPhotoTrigger = target.closest ? target.closest('[data-hist-open-bodega-photo]') : null;
      if (bodegaPhotoTrigger) {
        const idx = parseInt(bodegaPhotoTrigger.getAttribute('data-hist-open-bodega-photo'), 10);
        const list = getFilteredBodegaChanges();
        const item = (!isNaN(idx) && list[idx]) ? list[idx] : null;
        if (item) {
          const previewUrl = resolveProductPhotoBySku(item.sku, item.fotoUrl);
          if (previewUrl) {
            openPhotoLightbox({
              sku: item.sku,
              nombreProducto: item.nombre || item.sku,
              previewUrl,
              quienSubio: item.proveedor || 'Inventario ERP',
              puestoSucursal: item.bodegaUbicacion || 'Bodega',
              fechaHora: item.fechaHora || '—',
              ts: item.ts || 0
            });
          }
        }
        return;
      }

      const actBtn = target.closest ? target.closest('[data-hist-action]') : null;
      if (!actBtn) return;
      const action = actBtn.getAttribute('data-hist-action');
      if (action === 'close-module') {
        if (mountOpts && typeof mountOpts.onClose === 'function') mountOpts.onClose();
        else if (mountOpts && typeof mountOpts.onGoHome === 'function') mountOpts.onGoHome();
        else if (typeof global.closeInAppModules === 'function') global.closeInAppModules();
        else if (typeof global.goHomeFromLogo === 'function') global.goHomeFromLogo();
        else global.location.href = './inventario.html';
      } else if (action === 'refresh') {
        state.fastSnapRev = '';
        syncAllProjectHistory(false);
        if (state.activeTab === 'catalogs') loadCatalogsFromServer(true);
      } else if (action === 'catalog-open-group') {
        state.selectedCatalogGroupKey = actBtn.getAttribute('data-group-key') || '';
        renderCatalogsTab();
      } else if (action === 'catalog-back-groups') {
        state.selectedCatalogGroupKey = '';
        renderCatalogsTab();
      } else if (action === 'catalog-view-pdf' || action === 'catalog-download-pdf') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) openCatalogPdfFromHistory(it, action === 'catalog-download-pdf' ? 'download' : 'view');
      } else if (action === 'catalog-pdf-open-tab') {
        if (activeCatalogPdfState && activeCatalogPdfState.blobUrl && typeof global.open === 'function') {
          const w = global.open(activeCatalogPdfState.blobUrl, '_blank');
          if (w) { try { w.opener = null; } catch (eOp) {} }
        }
      } else if (action === 'catalog-pdf-download-modal') {
        if (activeCatalogPdfState && activeCatalogPdfState.entry) {
          openCatalogPdfFromHistory(activeCatalogPdfState.entry, 'download');
        }
      } else if (action === 'catalog-open-link') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) {
          const openWithMod = function (creatorMod) {
            if (creatorMod && typeof creatorMod.openCatalogViewer === 'function') {
              creatorMod.openCatalogViewer({
                kind: 'link',
                catalogId: it.id || '',
                url: it.url || '',
                title: it.nombre || it.id || 'Catálogo',
                payloadObj: it.payload || null
              });
            } else if (it.url && typeof global.open === 'function') {
              global.open(it.url, '_blank', 'noopener');
            }
          };
          if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.openCatalogViewer === 'function') {
            openWithMod(global.CreataCrearCatalogoModule);
          } else if (typeof global.ensureCreataLazyModule === 'function') {
            global.ensureCreataLazyModule('crear_catalogo', 'CreataCrearCatalogoModule', 0).then(openWithMod).catch(function () { openWithMod(null); });
          } else {
            openWithMod(null);
          }
        }
      } else if (action === 'catalog-copy') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && it.url) { copyTextSilent(it.url); }
      } else if (action === 'catalog-create-quote') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && typeof mountOpts.createQuoteFromCatalogReply === 'function') {
          const rawRep = String(it.respuesta || '');
          const likedItems = [];
          const lineRe = /[•*-]\s*(\d+)\s*x\s*([^\n(]+?)\s*\(\s*SKU:\s*([A-Za-z0-9._-]+)\s*\)/gi;
          let lm;
          while ((lm = lineRe.exec(rawRep)) !== null) {
            likedItems.push({ sku: String(lm[3]).trim().toUpperCase(), qty: Math.max(1, parseInt(lm[1], 10) || 1), name: String(lm[2] || '').trim() });
          }
          const msgM = rawRep.match(/Mensaje:\s*([^\n]+)/i);
          const res = mountOpts.createQuoteFromCatalogReply({
            items: likedItems,
            clientName: it.cliente || '',
            catalogId: it.id,
            discountPct: Number(it.discountPct) || 0,
            notes: msgM ? msgM[1].trim() : ''
          });
          if (res && !res.ok && typeof showToast === 'function') showToast(res.error || 'No se pudo crear la cotización');
        }
      } else if (action === 'catalog-reply') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it) {
          if (typeof mountOpts.openCatalogForEditOrReply === 'function') {
            mountOpts.openCatalogForEditOrReply({
              mode: 'open_reply_modal',
              entry: it,
              clientName: it.cliente || '',
              docName: it.nombre || ''
            });
          }
        }
      } else if (action === 'catalog-edit-url') {
        const cbox = $('hist_catalogsContainer');
        const it = cbox && cbox.__catList ? cbox.__catList[parseInt(actBtn.getAttribute('data-idx'), 10)] : null;
        if (it && typeof mountOpts.openCatalogForEditOrReply === 'function') {
          mountOpts.openCatalogForEditOrReply({
            mode: 'edit',
            catalogId: it.id,
            entry: it,
            clientName: it.cliente || '',
            docName: it.nombre || ''
          });
        }
      } else if (action === 'live-alerts') {
        if (typeof global.toggleLiveAlertsPermission === 'function') {
          global.toggleLiveAlertsPermission();
        }
      } else if (action === 'export-csv') {
        exportActiveHistoryCsv();
      } else if (action === 'clear-search') {
        const inp = $('hist_globalSearch');
        if (inp) inp.value = '';
        state.searchQuery = '';
        _histPrevSearchNonEmpty = false;
        $('hist_btnClearSearch')?.classList.add('cm-hidden');
        resetRenderLimits();
        markAllTabsDirty();
        renderAll();
        saveHistCheckpointNow();
      } else if (action === 'close-modal') {
        closeModal(actBtn.getAttribute('data-modal'));
      } else if (action === 'download-pdf') {
        downloadHistoryQuoteOriginalPdf();
      } else if (action === 'kevin-archive-analyze') {
        runKevinArchiveAndSalesAnalysis();
      } else if (action === 'kevin-open-mailto') {
        openPrefilledKevinMailDraft(false);
      } else if (action === 'kevin-open-gmail') {
        openGmailWebComposeKevin();
      } else if (action === 'kevin-copy-heads-summary') {
        copyKevinStoreHeadsSummary();
      } else if (action === 'kevin-copy-report') {
        copyKevinAnalysisReport();
      } else if (action === 'kevin-download-csv') {
        downloadKevinAnalysisCsv();
      } else if (action === 'toggle-stocksug-status') {
        updateStockSugStatus(
          actBtn.getAttribute('data-kind'),
          actBtn.getAttribute('data-record-id'),
          actBtn.getAttribute('data-next-status')
        );
      } else if (action === 'reload-admin-users') {
        loadAdminUsersFromServer(true);
      } else if (action === 'reauth-admin-users') {
        reauthAdminUsersInline();
      } else if (action === 'new-admin-user') {
        openUserEditModal(-1);
      } else if (action === 'edit-admin-user') {
        openUserEditModal(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'save-admin-user') {
        saveAdminUserFromModal();
      } else if (action === 'delete-admin-user') {
        deleteAdminUserByIdx(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'save-user-temp-pw') {
        saveInlineTempPassword(parseInt(actBtn.getAttribute('data-user-idx'), 10));
      } else if (action === 'toggle-user-pw-vis') {
        const em = cleanStr(actBtn.getAttribute('data-user-email'));
        if (em) {
          state.showUserPasswords = state.showUserPasswords || {};
          state.showUserPasswords[em] = !state.showUserPasswords[em];
          renderAdminUsersTab();
        }
      } else if (action === 'copy-user-pw') {
        const idx = parseInt(actBtn.getAttribute('data-user-idx'), 10);
        const u = (!isNaN(idx) && state.adminUsers && state.adminUsers[idx]) ? state.adminUsers[idx] : null;
        if (u && u.claveDefinitiva) {
          copyTextSilent(u.claveDefinitiva);
          showToast('📋 Contraseña copiada');
        }
      } else if (action === 'open-push247') {
        openPush247Modal();
      } else if (action === 'save-push247') {
        savePush247Config();
      } else if (action === 'test-push247') {
        testPush247Config();
      }
    };

    const onChange = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const kind = el.getAttribute('data-hist-change');
      if (kind === 'quotes-store') {
        state.quotesStoreFilter = el.value || 'ALL';
        state.renderLimits.quotes = HIST_PAGE_SIZE_DEFAULT;
        if (state.quotesStoreFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderQuotesTab();
        saveHistCheckpointNow();
      } else if (kind === 'quotes-status') {
        state.quotesStatusFilter = el.value || 'ALL';
        state.renderLimits.quotes = HIST_PAGE_SIZE_DEFAULT;
        if (state.quotesStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderQuotesTab();
        saveHistCheckpointNow();
      } else if (kind === 'seg-status') {
        state.segStatusFilter = el.value || 'ALL';
        state.renderLimits.seguimiento = HIST_PAGE_SIZE_DEFAULT;
        if (state.segStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderSeguimientoTab();
        saveHistCheckpointNow();
      } else if (kind === 'cuestionario-store') {
        state.cuestionarioStoreFilter = el.value || 'ALL';
        state.renderLimits.cuestionario = HIST_PAGE_SIZE_DEFAULT;
        if (state.cuestionarioStoreFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCuestionarioTab();
        saveHistCheckpointNow();
      } else if (kind === 'cuestionario-option') {
        state.cuestionarioOptionFilter = el.value || 'ALL';
        state.renderLimits.cuestionario = HIST_PAGE_SIZE_DEFAULT;
        if (state.cuestionarioOptionFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderCuestionarioTab();
        saveHistCheckpointNow();
      } else if (kind === 'hist-category') {
        state.historialCategoryFilter = el.value || 'ALL';
        state.renderLimits.historial = HIST_PAGE_SIZE_DEFAULT;
        if (state.historialCategoryFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
      } else if (kind === 'hist-branch') {
        state.historialBranchFilter = el.value || 'ALL';
        state.renderLimits.historial = HIST_PAGE_SIZE_DEFAULT;
        if (state.historialBranchFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderHistorialTab();
        saveHistCheckpointNow();
      } else if (kind === 'bodegas-warehouse') {
        state.bodegaWarehouseFilter = el.value || 'ALL';
        state.renderLimits.bodegas = HIST_PAGE_SIZE_DEFAULT;
        if (state.bodegaWarehouseFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderBodegasTab();
        saveHistCheckpointNow();
      } else if (kind === 'stocksug-status') {
        state.stockSugStatusFilter = el.value || 'ALL';
        if (state.stockSugStatusFilter !== 'ALL') notifyHistBackStatePush('hist_filter');
        renderStockSugTab();
        saveHistCheckpointNow();
      }
    };

    const onInput = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-hist-input') === 'search') {
        const val = el.value || '';
        const nowNonEmpty = Boolean(cleanStr(val));
        if (!_histPrevSearchNonEmpty && nowNonEmpty) {
          notifyHistBackStatePush('hist_search');
        }
        _histPrevSearchNonEmpty = nowNonEmpty;
        $('hist_btnClearSearch')?.classList.toggle('cm-hidden', !val);
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          state.searchQuery = val;
          resetRenderLimits();
          markAllTabsDirty();
          renderAll();
          saveHistCheckpointNow();
        }, 90);
      }
    };

    const onRootKeyDown = (ev) => {
      if (!ev || ev.key !== 'Enter') return;
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const tmpIdxAttr = el.getAttribute('data-hist-temp-pw-idx');
      if (tmpIdxAttr !== null && tmpIdxAttr !== '') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        saveInlineTempPassword(parseInt(tmpIdxAttr, 10));
      }
    };

    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => saveHistCheckpointNow(), 200);
    };

    let lastIsMobileVp = isHistViewportMobileOnly();
    const onResize = () => {
      if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = setTimeout(() => {
        if (!mounted) return;
        const nowMob = isHistViewportMobileOnly();
        if (nowMob !== lastIsMobileVp) {
          lastIsMobileVp = nowMob;
          markAllTabsDirty();
          if (typeof renderTabByName === 'function') renderTabByName(state.activeTab);
        }
      }, 140);
    };

    const onPageHide = () => saveHistCheckpointNow();
    const onBeforeUnload = () => saveHistCheckpointNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveHistCheckpointNow();
      else if (document.visibilityState === 'visible') {
        sendHistPresenceHeartbeat(false);
        if (!state.syncInFlight) syncAllProjectHistory(true);
      }
    };
    const onWindowFocus = () => {
      sendHistPresenceHeartbeat(false);
    };
    const onKeyDown = (ev) => {
      if (!mounted || ev.key !== 'Escape' || ev.__creataEscapeHandled) return;
      if ((mountOpts && mountOpts.backNavManaged) || Boolean(global.__CREATA_INV_BACK_NAV__)) return;
      if (!$('hist_push247Modal')?.classList.contains('cm-hidden')) closeModal('push247');
      else if (!$('hist_userEditModal')?.classList.contains('cm-hidden')) closeModal('user-edit');
      else if (!$('hist_kevinArchiveModal')?.classList.contains('cm-hidden')) closeModal('kevin-archive');
      else if (!$('hist_catalogPdfModal')?.classList.contains('cm-hidden')) closeModal('catalog-pdf');
      else if (!$('hist_photoPreviewModal')?.classList.contains('cm-hidden')) closeModal('photo');
      else if (!$('hist_quoteInspectModal')?.classList.contains('cm-hidden')) closeModal('quote');
    };

    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('keydown', onRootKeyDown);
    rootEl.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('resize', onResize, { passive: true });
    global.addEventListener('pagehide', onPageHide);
    global.addEventListener('beforeunload', onBeforeUnload);
    global.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('keydown', onKeyDown);

    boundHandlers = {
      onClick, onChange, onInput, onRootKeyDown, onScroll, onResize, onPageHide, onBeforeUnload, onWindowFocus, onVisibilityChange, onKeyDown
    };
  }

  function removeDelegatedListeners() {
    if (!boundHandlers) return;
    if (rootEl) {
      rootEl.removeEventListener('click', boundHandlers.onClick);
      rootEl.removeEventListener('change', boundHandlers.onChange);
      rootEl.removeEventListener('input', boundHandlers.onInput);
      rootEl.removeEventListener('keydown', boundHandlers.onRootKeyDown);
      rootEl.removeEventListener('scroll', boundHandlers.onScroll);
    }
    global.removeEventListener('scroll', boundHandlers.onScroll);
    global.removeEventListener('resize', boundHandlers.onResize);
    global.removeEventListener('pagehide', boundHandlers.onPageHide);
    global.removeEventListener('beforeunload', boundHandlers.onBeforeUnload);
    global.removeEventListener('focus', boundHandlers.onWindowFocus);
    document.removeEventListener('visibilitychange', boundHandlers.onVisibilityChange);
    document.removeEventListener('keydown', boundHandlers.onKeyDown);
    boundHandlers = null;
  }

  function resetHistInMemoryState() {
    _histSyncSeq++;
    state.syncInFlight = false;
    state.session = null;
    state.fastSnapRev = '';
    state.quoteRows = [];
    state.seguimientoEntries = [];
    state.historialRows = [];
    state._rawHistorialRows = [];
    state.bodegaChanges = [];
    state.initialQuestionRows = [];
    state.demandRows = [];
    state.suggestionRows = [];
    state.adminUsers = [];
    state.adminUsersLoaded = false;
    state.adminUsersLoading = false;
    state.adminUsersError = '';
    state.showUserPasswords = {};
    state.photoRows = [];
    state.catalogRows = [];
    state.catalogsLoaded = false;
    state.catalogsLoading = false;
    state.catalogsError = '';
    state.presenceUsers = [];
    state.presenceGuests = [];
    state.presenceOnlineCount = 0;
    state.presenceOfflineCount = 0;
    state.presenceGuestOnlineCount = 0;
    state.presenceGuestOfflineCount = 0;
    state.presenceServerTimeMs = 0;
    state.erpLiveCellText = '';
    state.openModal = null;
    state.activeQuoteForModal = null;
    state.historialCategoryFilter = 'ALL';
    state.catalogTypeFilter = 'ALL';
    state.cuestionarioStoreFilter = 'ALL';
    state.cuestionarioOptionFilter = 'ALL';
    resetRenderLimits();
    markAllTabsDirty();
    activeInspectedQuote = null;
    activeInspectedPhoto = null;
    revokeActiveCatalogPdfBlobUrl();
    activeCatalogPdfState = null;
    activeKevinAnalysisReport = null;
    kevinArchiveInFlight = false;
    tabHistory = [];
    _histPrevSearchNonEmpty = false;
  }

  function isHistModalVisible(id) {
    const el = $(id);
    return Boolean(el && !el.classList.contains('cm-hidden'));
  }

  function hasActiveOverlay() {
    if (!mounted) return false;
    if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.isCatalogViewerOpen === 'function' && global.CreataCrearCatalogoModule.isCatalogViewerOpen()) {
      return true;
    }
    return isHistModalVisible('hist_push247Modal') ||
      isHistModalVisible('hist_userEditModal') ||
      isHistModalVisible('hist_kevinArchiveModal') ||
      isHistModalVisible('hist_catalogPdfModal') ||
      isHistModalVisible('hist_photoPreviewModal') ||
      isHistModalVisible('hist_quoteInspectModal');
  }

  function hasActiveTabFilters() {
    if (!mounted) return false;
    if (state.activeTab === 'quotes') {
      return Boolean(
        (state.quotesStoreFilter && state.quotesStoreFilter !== 'ALL') ||
        (state.quotesStatusFilter && state.quotesStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'seguimiento') {
      return Boolean(
        (state.segKindFilter && state.segKindFilter !== 'ALL') ||
        (state.segStatusFilter && state.segStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'cuestionario') {
      return Boolean(
        (state.cuestionarioStoreFilter && state.cuestionarioStoreFilter !== 'ALL') ||
        (state.cuestionarioOptionFilter && state.cuestionarioOptionFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'catalogs') {
      return Boolean((state.catalogTypeFilter && state.catalogTypeFilter !== 'ALL') || state.selectedCatalogGroupKey);
    }
    if (state.activeTab === 'historial') {
      return Boolean(
        (state.historialClassFilter && state.historialClassFilter !== 'ALL') ||
        (state.historialCategoryFilter && state.historialCategoryFilter !== 'ALL') ||
        (state.historialBranchFilter && state.historialBranchFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'stocksug') {
      return Boolean(
        (state.stockSugFilter && state.stockSugFilter !== 'ALL') ||
        (state.stockSugStatusFilter && state.stockSugStatusFilter !== 'ALL')
      );
    }
    if (state.activeTab === 'presence') {
      return Boolean(state.presenceFilter && state.presenceFilter !== 'ALL');
    }
    return false;
  }

  function resetActiveTabFilters() {
    if (state.activeTab === 'quotes') {
      state.quotesStoreFilter = 'ALL';
      state.quotesStatusFilter = 'ALL';
      const stSel = $('hist_quotesStoreSelect');
      const statusSel = $('hist_quotesStatusSelect');
      if (stSel) stSel.value = 'ALL';
      if (statusSel) statusSel.value = 'ALL';
      renderQuotesTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'seguimiento') {
      state.segKindFilter = 'ALL';
      state.segStatusFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-seg-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-seg-kind') === 'ALL');
        });
      }
      const statusSel = $('hist_segStatusSelect');
      if (statusSel) statusSel.value = 'ALL';
      renderSeguimientoTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'cuestionario') {
      state.cuestionarioStoreFilter = 'ALL';
      state.cuestionarioOptionFilter = 'ALL';
      const qSt = $('hist_cuestionarioStoreSelect');
      const qOp = $('hist_cuestionarioOptionSelect');
      if (qSt) qSt.value = 'ALL';
      if (qOp) qOp.value = 'ALL';
      renderCuestionarioTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'catalogs') {
      if (state.selectedCatalogGroupKey) {
        state.selectedCatalogGroupKey = '';
      } else {
        state.catalogTypeFilter = 'ALL';
      }
      renderCatalogsTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'historial') {
      state.historialClassFilter = 'ALL';
      state.historialCategoryFilter = 'ALL';
      state.historialBranchFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-class]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-class') === 'ALL');
        });
      }
      const catSel = $('hist_historialCategorySelect');
      if (catSel) catSel.value = 'ALL';
      const brSel = $('hist_historialBranchSelect');
      if (brSel) brSel.value = 'ALL';
      renderHistorialTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'stocksug') {
      state.stockSugFilter = 'ALL';
      state.stockSugStatusFilter = 'ALL';
      if (rootEl) {
        rootEl.querySelectorAll('[data-hist-stocksug-kind]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-hist-stocksug-kind') === 'ALL');
        });
      }
      const stSel = $('hist_stockSugStatusSelect');
      if (stSel) stSel.value = 'ALL';
      renderStockSugTab();
      saveHistCheckpointNow();
      return true;
    }
    if (state.activeTab === 'presence') {
      state.presenceFilter = 'ALL';
      renderPresencePanel();
      saveHistCheckpointNow();
      return true;
    }
    return false;
  }

  function getBackDepthWeight() {
    if (!mounted) return 0;
    let w = 1; // module view itself
    const sInp = $('hist_globalSearch');
    if (cleanStr(state.searchQuery) || cleanStr(sInp ? sInp.value : '')) w += 1;
    if (hasActiveTabFilters()) w += 1;
    const defaultTab = (Array.isArray(state.allowedTabs) && state.allowedTabs[0]) || 'quotes';
    if (tabHistory.length > 0) w += tabHistory.length;
    else if (state.activeTab && state.activeTab !== defaultTab) w += 1;
    return w;
  }

  function handleBackAction(opts) {
    if (!mounted) return { handled: false, action: '' };
    const options = opts && typeof opts === 'object' ? opts : {};
    const phase = options.phase || 'all';

    if (phase === 'overlay' || phase === 'all') {
      if (global.CreataCrearCatalogoModule && typeof global.CreataCrearCatalogoModule.isCatalogViewerOpen === 'function' && global.CreataCrearCatalogoModule.isCatalogViewerOpen()) {
        if (typeof global.CreataCrearCatalogoModule.closeCatalogViewer === 'function') {
          global.CreataCrearCatalogoModule.closeCatalogViewer();
        }
        return { handled: true, action: 'shared_catalog_viewer_modal' };
      }
      if (isHistModalVisible('hist_push247Modal')) {
        closeModal('push247');
        return { handled: true, action: 'hist_push247_modal' };
      }
      if (isHistModalVisible('hist_userEditModal')) {
        closeModal('user-edit');
        return { handled: true, action: 'hist_user_edit_modal' };
      }
      if (isHistModalVisible('hist_kevinArchiveModal')) {
        closeModal('kevin-archive');
        return { handled: true, action: 'hist_kevin_archive_modal' };
      }
      if (isHistModalVisible('hist_catalogPdfModal')) {
        closeModal('catalog-pdf');
        return { handled: true, action: 'hist_catalog_pdf_modal' };
      }
      if (isHistModalVisible('hist_photoPreviewModal')) {
        closeModal('photo');
        return { handled: true, action: 'hist_photo_modal' };
      }
      if (isHistModalVisible('hist_quoteInspectModal')) {
        closeModal('quote');
        return { handled: true, action: 'hist_quote_modal' };
      }
      if (phase === 'overlay') {
        return { handled: false, action: '' };
      }
    }

    if (phase === 'view' || phase === 'all') {
      const inp = $('hist_globalSearch');
      const curSearch = cleanStr(state.searchQuery) || cleanStr(inp ? inp.value : '');
      if (curSearch) {
        if (searchDebounceTimer) {
          clearTimeout(searchDebounceTimer);
          searchDebounceTimer = null;
        }
        if (inp) inp.value = '';
        state.searchQuery = '';
        _histPrevSearchNonEmpty = false;
        $('hist_btnClearSearch')?.classList.add('cm-hidden');
        resetRenderLimits();
        markAllTabsDirty();
        renderAll();
        saveHistCheckpointNow();
        return { handled: true, action: 'hist_search', toast: 'Búsqueda limpiada' };
      }

      if (hasActiveTabFilters()) {
        resetActiveTabFilters();
        return { handled: true, action: 'hist_filters', toast: 'Filtros restablecidos' };
      }

      const defaultTab = (Array.isArray(state.allowedTabs) && state.allowedTabs[0]) || 'quotes';
      let targetTab = '';
      while (tabHistory.length > 0) {
        const candidate = tabHistory.pop();
        if (candidate && candidate !== state.activeTab && state.allowedTabs.includes(candidate)) {
          targetTab = candidate;
          break;
        }
      }
      if (!targetTab && state.activeTab && state.activeTab !== defaultTab && state.allowedTabs.includes(defaultTab)) {
        targetTab = defaultTab;
      }
      if (targetTab) {
        switchHistoryTab(targetTab, { fromBack: true });
        return { handled: true, action: 'hist_tab', toast: 'Pestaña anterior' };
      }

      if (mountOpts && typeof mountOpts.onClose === 'function') {
        mountOpts.onClose();
      } else if (mountOpts && typeof mountOpts.onGoHome === 'function') {
        mountOpts.onGoHome();
      } else if (typeof global.closeInAppModules === 'function') {
        global.closeInAppModules();
      }
      return { handled: true, action: 'hist_close_module', toast: 'Volviendo al inventario' };
    }

    return { handled: false, action: '' };
  }

  // ============================================================================
  // CONTRATO PÚBLICO: window.CreataHistorialModule
  // ============================================================================
  function mount(targetEl, opts) {
    if (global.CreataGuard && global.CreataGuard.blocked) return false;
    if (!targetEl) return false;

    if (mounted) unmount();
    resetHistInMemoryState();

    mountOpts = opts && typeof opts === 'object' ? opts : {};
    const adopted = adoptSessionSync(mountOpts.session);

    if (!adopted) {
      if (typeof mountOpts.onClose === 'function') {
        mountOpts.onClose();
        return false;
      }
      rootEl = targetEl;
      mounted = true;
      rootEl.innerHTML = `
        <header class="cm-topbar">
          <div class="cm-topbar-inner">
            <div class="cm-topbar-left">
              <button type="button" class="cm-btn cm-btn-back" data-hist-action="close-module">← Volver</button>
              <h1 class="cm-title">Historial</h1>
            </div>
          </div>
        </header>
      `;
      bindDelegatedListeners();
      return false;
    }

    rootEl = targetEl;
    mounted = true;
    _histCheckpointRestoredOnce = false;
    _histRestoringCheckpoint = false;

    state.session = adopted;
    state.role = adopted.role;
    state.allowedTabs = adopted.isAdmin
      ? (isExclusiveKevinSession()
        ? ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos', 'users']
        : ['overview', 'quotes', 'seguimiento', 'catalogs', 'cuestionario', 'historial', 'bodegas', 'stocksug', 'photos'])
      : ['quotes', 'seguimiento', 'catalogs', 'cuestionario', 'presence'];
    state.activeTab = adopted.isAdmin ? 'overview' : 'quotes';
    state.searchQuery = '';
    state.historialClassFilter = 'ALL';
    state.historialCategoryFilter = 'ALL';
    state.historialBranchFilter = 'ALL';
    state.bodegaWarehouseFilter = 'ALL';
    state.bodegaTypeFilter = 'ALL';
    state.quotesStoreFilter = 'ALL';
    state.quotesStatusFilter = 'ALL';
    state.segKindFilter = 'ALL';
    state.segStatusFilter = 'ALL';
    state.catalogTypeFilter = 'ALL';
    state.cuestionarioStoreFilter = 'ALL';
    state.cuestionarioOptionFilter = 'ALL';
    state.stockSugFilter = 'ALL';
    state.stockSugStatusFilter = 'ALL';
    state.presenceFilter = 'ALL';

    rootEl.innerHTML = buildModuleMarkup();
    const scopeChip = $('hist_scopeChip');
    if (scopeChip) {
      scopeChip.textContent = adopted.isAdmin
        ? 'Global'
        : (adopted.isManager ? adopted.branchLabel : adopted.nombre);
    }

    bindDelegatedListeners();

    // Visually pre-apply saved activeTab & searchQuery WITHOUT setting _histCheckpointRestoredOnce = true
    const preCp = readJsonStorage(HIST_CHECKPOINT_KEY, null);
    if (preCp && typeof preCp === 'object' && (!preCp.userEmail || preCp.userEmail === adopted.correo)) {
      if (preCp.activeTab && state.allowedTabs.includes(preCp.activeTab)) {
        state.activeTab = preCp.activeTab;
      }
      if (typeof preCp.searchQuery === 'string') {
        state.searchQuery = preCp.searchQuery;
        _histPrevSearchNonEmpty = Boolean(cleanStr(preCp.searchQuery));
        const sInp = $('hist_globalSearch');
        const cBtn = $('hist_btnClearSearch');
        if (sInp) sInp.value = preCp.searchQuery;
        if (cBtn) cBtn.classList.toggle('cm-hidden', !preCp.searchQuery);
      }
    }
    switchHistoryTab(state.activeTab, { silent: true });

    // Hidratación SWR instantánea (<30 ms) antes de validar en segundo plano contra el servidor
    const hydratedFromCache = hydrateHistFastCache();
    if (hydratedFromCache) {
      populateDynamicFilterSelects();
      restoreHistCheckpointOnce();
    }

    if (!state.catalogsLoaded) loadCatalogsFromServer(false);

    sendHistPresenceHeartbeat(true);
    syncAllProjectHistory(hydratedFromCache);

    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      const frameActive = (typeof global.isCreataFrameActive === 'function')
        ? global.isCreataFrameActive()
        : (typeof document !== 'undefined' && document.visibilityState !== 'hidden');
      if (mounted && frameActive) {
        sendHistPresenceHeartbeat(false);
        syncAllProjectHistory(true);
      }
    }, AUTO_REFRESH_MS);

    if (typeof global.addEventListener === 'function') {
      if (global._histFrameActiveListener && typeof global.removeEventListener === 'function') {
        global.removeEventListener('creata-frame-active-changed', global._histFrameActiveListener);
      }
      global._histFrameActiveListener = (ev) => {
        if (!mounted || !ev || !ev.detail || !ev.detail.active) return;
        setTimeout(() => {
          if (mounted) syncAllProjectHistory(true);
        }, Math.floor(Math.random() * 1000));
      };
      global.addEventListener('creata-frame-active-changed', global._histFrameActiveListener);
    }

    return true;
  }

  function unmount() {
    if (!mounted) return;
    saveHistCheckpointNow();

    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    if (scrollTimer) { clearTimeout(scrollTimer); scrollTimer = null; }
    if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
    if (resizeDebounceTimer) { clearTimeout(resizeDebounceTimer); resizeDebounceTimer = null; }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (global._histFrameActiveListener && typeof global.removeEventListener === 'function') {
      global.removeEventListener('creata-frame-active-changed', global._histFrameActiveListener);
      global._histFrameActiveListener = null;
    }

    removeDelegatedListeners();

    if (rootEl) rootEl.innerHTML = '';
    rootEl = null;
    mounted = false;
    _histCheckpointRestoredOnce = false;
    _histRestoringCheckpoint = false;
    resetHistInMemoryState();
  }

  function saveCheckpoint() {
    saveHistCheckpointNow();
  }

  function refresh() {
    if (!mounted) return Promise.resolve();
    return syncAllProjectHistory(false);
  }

  function isMounted() {
    return mounted;
  }

  function selectTab(tabName) {
    if (!mounted) return false;
    if (!tabName || !state.allowedTabs.includes(tabName)) return false;
    switchHistoryTab(tabName);
    return true;
  }

  global.CreataHistorialModule = {
    mount,
    unmount,
    saveCheckpoint,
    refresh,
    isMounted,
    selectTab,
    handleBackAction,
    hasActiveOverlay,
    getBackDepthWeight
  };
