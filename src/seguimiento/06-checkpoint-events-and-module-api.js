  // ============================================================================
  // CHECKPOINT "DÓNDE ME QUEDÉ" (#4)
  // ============================================================================
  function saveSegUiCheckpointNow() {
    if (!mounted || !_segUiCheckpointRestoredOnce || _segRestoringCheckpoint) return;
    try {
      const previewOpen = Boolean(ACTIVE_MODAL_QUOTE && !$('seg_previewModal')?.classList.contains('cm-hidden'));
      const closeOpen = Boolean(ACTIVE_CLOSE_FOLIO && !$('seg_modalCerrarCotizacion')?.classList.contains('cm-hidden'));
      const kevinAuditOpen = Boolean(!$('seg_modalKevinAudit')?.classList.contains('cm-hidden'));

      const pend = _pendingSegCheckpointRestore;
      const curSucVal = $('seg_filterSucursal')?.value || 'TODAS';
      const curAdvVal = $('seg_filterAsesor')?.value || 'TODOS';
      const cp = {
        savedAt: Date.now(),
        userEmail: APP_STATE.user ? normalizeEmail(APP_STATE.user.correo) : '',
        viewMode: ACTIVE_VIEW_MODE === 'ARCHIVADAS' ? 'ARCHIVADAS' : 'ACTIVAS',
        filterSucursal: (curSucVal === 'TODAS' && pend && pend.filterSucursal) ? pend.filterSucursal : curSucVal,
        filterAsesor: (curAdvVal === 'TODOS' && pend && pend.filterAsesor) ? pend.filterAsesor : curAdvVal,
        filterUrgencia: $('seg_filterUrgencia')?.value || 'TODOS',
        filterSearch: $('seg_filterSearch')?.value || '',
        renderLimit: Math.max(80, Number(renderQuotes._limit || 80)),
        scrollY: Math.round(global.scrollY || 0),
        containerScrollTop: rootEl ? Math.round(rootEl.scrollTop || 0) : 0,
        previewModal: previewOpen ? {
          folio: ACTIVE_MODAL_QUOTE.Folio_ERP,
          recipient: ACTIVE_RECIPIENT || 'CLIENTE',
          tplKey: ACTIVE_MODAL_TPL_KEY || 'EMOCIONAL',
          selectedItems: Array.from(SELECTED_ITEMS_SET),
          messageText: $('seg_previewMessageText')?.value || ''
        } : (pend && pend.previewModal ? pend.previewModal : null),
        closeModal: closeOpen ? {
          folio: ACTIVE_CLOSE_FOLIO,
          status: ACTIVE_CLOSE_STATUS || 'GANADA',
          motivo: $('seg_closeModalMotivo')?.value || '',
          comentarios: $('seg_closeModalComentarios')?.value || ''
        } : (pend && pend.closeModal ? pend.closeModal : null),
        kevinAudit: kevinAuditOpen ? {
          activeTab: AUDIT_STATE.activeTab || 'LOGINS',
          search: $('seg_auditSearchInput')?.value || ''
        } : null
      };
      writeJsonStorage(SEG_UI_CHECKPOINT_KEY, cp);
    } catch (e) {}
  }

  function restorePreviewModalFromCp(previewCp) {
    if (!previewCp || !previewCp.folio) return false;
    const targetQuote = (APP_STATE.quotes || []).find(q => q.Folio_ERP === previewCp.folio);
    if (!targetQuote) return false;
    openPreviewModal(previewCp.folio);
    if (Array.isArray(previewCp.selectedItems)) {
      SELECTED_ITEMS_SET.clear();
      previewCp.selectedItems.forEach(idP => SELECTED_ITEMS_SET.add(idP));
      renderModalItemsCheckboxes();
    }
    if (previewCp.recipient === 'ASESOR') {
      setModalRecipient('ASESOR');
    } else if (previewCp.tplKey) {
      selectModalTemplate(previewCp.tplKey);
    }
    if (typeof previewCp.messageText === 'string' && previewCp.messageText.trim()) {
      const area = $('seg_previewMessageText');
      if (area) area.value = previewCp.messageText;
    }
    return true;
  }

  function restoreCloseModalFromCp(closeCp) {
    if (!closeCp || !closeCp.folio) return false;
    const targetQuote = (APP_STATE.quotes || []).find(q => q.Folio_ERP === closeCp.folio);
    if (!targetQuote || targetQuote.Cerrada) return false;
    openModalCerrar(closeCp.folio);
    if (closeCp.status) selectCloseStatus(closeCp.status);
    const selMotivo = $('seg_closeModalMotivo');
    if (selMotivo && closeCp.motivo) selMotivo.value = closeCp.motivo;
    const txtCom = $('seg_closeModalComentarios');
    if (txtCom && typeof closeCp.comentarios === 'string') txtCom.value = closeCp.comentarios;
    return true;
  }

  function scheduleSegScrollRestore(containerScrollTop, scrollY) {
    const restoreScroll = () => {
      try {
        if (rootEl && typeof containerScrollTop === 'number' && containerScrollTop > 0) {
          rootEl.scrollTop = containerScrollTop;
        }
        if (typeof scrollY === 'number' && scrollY > 0) {
          global.scrollTo(0, scrollY);
        }
      } catch (e) {
      } finally {
        _segRestoringCheckpoint = false;
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(restoreScroll));
    } else {
      restoreScroll();
    }
  }

  function restoreSegUiCheckpointOnce(isWarmSnapshot) {
    _segUiCheckpointRestoredOnce = true;
    _segRestoringCheckpoint = true;
    _pendingSegCheckpointRestore = null;
    try {
      const cp = readJsonStorage(SEG_UI_CHECKPOINT_KEY, null);
      if (!cp || typeof cp !== 'object') {
        renderQuotes();
        _segRestoringCheckpoint = false;
        return;
      }
      const currentEmail = APP_STATE.user ? normalizeEmail(APP_STATE.user.correo) : '';
      if (cp.userEmail && currentEmail && cp.userEmail !== currentEmail) {
        renderQuotes();
        _segRestoringCheckpoint = false;
        return;
      }

      const pending = {};

      if (cp.viewMode === 'ARCHIVADAS' || cp.viewMode === 'ACTIVAS') {
        ACTIVE_VIEW_MODE = cp.viewMode;
      }

      const selSuc = $('seg_filterSucursal');
      if (selSuc && cp.filterSucursal) {
        if (Array.from(selSuc.options).some(o => o.value === cp.filterSucursal)) {
          selSuc.value = cp.filterSucursal;
          populateAdvisorFilter();
        } else if (isWarmSnapshot && cp.filterSucursal !== 'TODAS') {
          pending.filterSucursal = cp.filterSucursal;
        }
      }
      const selAdv = $('seg_filterAsesor');
      if (selAdv && cp.filterAsesor && cp.filterAsesor !== 'TODOS') {
        if (Array.from(selAdv.options).some(o => o.value === cp.filterAsesor)) {
          selAdv.value = cp.filterAsesor;
        } else if (isWarmSnapshot) {
          pending.filterAsesor = cp.filterAsesor;
        }
      }
      const selUrg = $('seg_filterUrgencia');
      if (selUrg && cp.filterUrgencia && Array.from(selUrg.options).some(o => o.value === cp.filterUrgencia)) {
        selUrg.value = cp.filterUrgencia;
      }
      const inpSearch = $('seg_filterSearch');
      if (inpSearch && typeof cp.filterSearch === 'string') {
        inpSearch.value = cp.filterSearch;
      }

      if (typeof cp.renderLimit === 'number' && Number.isFinite(cp.renderLimit) && cp.renderLimit > 80) {
        renderQuotes._limit = Math.min(2000, Math.max(80, Math.round(cp.renderLimit)));
        renderQuotes._preserveNextLimit = true;
      }

      renderQuotes();

      if (cp.previewModal && cp.previewModal.folio) {
        const opened = restorePreviewModalFromCp(cp.previewModal);
        if (!opened && isWarmSnapshot) {
          pending.previewModal = cp.previewModal;
        }
      }

      if (cp.closeModal && cp.closeModal.folio) {
        const openedClose = restoreCloseModalFromCp(cp.closeModal);
        if (!openedClose && isWarmSnapshot) {
          pending.closeModal = cp.closeModal;
        }
      }

      if (cp.kevinAudit && isKevinReyna(APP_STATE.user)) {
        const modal = $('seg_modalKevinAudit');
        if (modal) {
          modal.classList.remove('cm-hidden');
          const auditInp = $('seg_auditSearchInput');
          if (auditInp && typeof cp.kevinAudit.search === 'string') auditInp.value = cp.kevinAudit.search;
          loadKevinAuditData();
          if (cp.kevinAudit.activeTab) setAuditTab(cp.kevinAudit.activeTab);
        }
      }

      if (isWarmSnapshot && ((typeof cp.scrollY === 'number' && cp.scrollY > 0) || (typeof cp.containerScrollTop === 'number' && cp.containerScrollTop > 0))) {
        pending.scrollY = cp.scrollY || 0;
        pending.containerScrollTop = cp.containerScrollTop || 0;
      }

      if (isWarmSnapshot && Object.keys(pending).length > 0) {
        _pendingSegCheckpointRestore = pending;
      }

      scheduleSegScrollRestore(cp.containerScrollTop, cp.scrollY);
    } catch (e) {
      _segRestoringCheckpoint = false;
      renderQuotes();
    }
  }

  function applyPendingSegCheckpointRestore() {
    const pending = _pendingSegCheckpointRestore;
    _pendingSegCheckpointRestore = null;
    if (!pending || !mounted) {
      renderQuotes();
      return;
    }
    _segRestoringCheckpoint = true;
    try {
      const selSuc = $('seg_filterSucursal');
      if (selSuc && pending.filterSucursal && Array.from(selSuc.options).some(o => o.value === pending.filterSucursal)) {
        selSuc.value = pending.filterSucursal;
        populateAdvisorFilter();
      }
      const selAdv = $('seg_filterAsesor');
      if (selAdv && pending.filterAsesor && Array.from(selAdv.options).some(o => o.value === pending.filterAsesor)) {
        selAdv.value = pending.filterAsesor;
      }

      renderQuotes();

      if (pending.previewModal && !ACTIVE_MODAL_QUOTE) {
        restorePreviewModalFromCp(pending.previewModal);
      }
      if (pending.closeModal && !ACTIVE_CLOSE_FOLIO) {
        restoreCloseModalFromCp(pending.closeModal);
      }

      if (pending.scrollY > 0 || pending.containerScrollTop > 0) {
        scheduleSegScrollRestore(pending.containerScrollTop, pending.scrollY);
      } else {
        _segRestoringCheckpoint = false;
      }
    } catch (e) {
      _segRestoringCheckpoint = false;
      renderQuotes();
    }
  }

  // ============================================================================
  // EVENTOS DELEGADOS (LIMPIADOS AL 100% EN unmount())
  // ============================================================================
  function bindDelegatedListeners() {
    if (!rootEl) return;

    const onClick = (ev) => {
      const target = ev.target;
      if (!target) return;

      // Backdrop click closes modal
      if (target.dataset && target.dataset.segBackdrop) {
        const b = target.dataset.segBackdrop;
        if (b === 'preview') closePreviewModal();
        else if (b === 'close-quote') closeModalCerrar();
        else if (b === 'kevin-audit') closeKevinAuditModal();
        return;
      }

      const btn = target.closest ? target.closest('[data-seg-action]') : null;
      if (!btn) return;
      const action = btn.getAttribute('data-seg-action');
      const folio = btn.getAttribute('data-folio') || '';

      switch (action) {
        case 'close-module':
          if (mountOpts && typeof mountOpts.onClose === 'function') mountOpts.onClose();
          else if (mountOpts && typeof mountOpts.onGoHome === 'function') mountOpts.onGoHome();
          else if (typeof global.closeInAppModules === 'function') global.closeInAppModules();
          else if (typeof global.goHomeFromLogo === 'function') global.goHomeFromLogo();
          else global.location.href = './inventario.html';
          break;
        case 'manual-sync':
          triggerManualSync();
          break;
        case 'set-view-mode':
          setSegViewMode(btn.getAttribute('data-view') || 'ACTIVAS');
          break;
        case 'open-kevin-audit':
          openKevinAuditModal();
          break;
        case 'close-kevin-audit':
          closeKevinAuditModal();
          break;
        case 'export-audit':
          exportKevinAuditReport();
          break;
        case 'audit-tab':
          setAuditTab(btn.getAttribute('data-tab') || 'LOGINS');
          break;
        case 'clear-search': {
          if (_pendingSegCheckpointRestore) {
            delete _pendingSegCheckpointRestore.scrollY;
            delete _pendingSegCheckpointRestore.containerScrollTop;
          }
          const inp = $('seg_filterSearch');
          if (inp) inp.value = '';
          _segPrevSearchNonEmpty = false;
          $('seg_btnClearSearch')?.classList.add('cm-hidden');
          renderQuotes();
          saveSegUiCheckpointNow();
          break;
        }
        case 'prompt-phone':
          promptClientPhone(folio);
          break;
        case 'open-preview':
          if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.previewModal;
          openPreviewModal(folio);
          break;
        case 'close-preview':
          if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.previewModal;
          closePreviewModal();
          break;
        case 'edit-modal-phone':
          if (ACTIVE_MODAL_QUOTE) promptClientPhone(ACTIVE_MODAL_QUOTE.Folio_ERP);
          break;
        case 'recipient':
          setModalRecipient(btn.getAttribute('data-recipient') || 'CLIENTE');
          break;
        case 'select-tpl':
          selectModalTemplate(btn.getAttribute('data-tpl') || 'EMOCIONAL');
          break;
        case 'rebuild-msg':
          rebuildModalMessage();
          break;
        case 'copy-msg':
          copyModalMessage();
          break;
        case 'send-email':
          sendModalEmail();
          break;
        case 'send-wa':
          sendModalWhatsApp();
          break;
        case 'open-cerrar':
          if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.closeModal;
          openModalCerrar(folio);
          break;
        case 'close-cerrar':
          if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.closeModal;
          closeModalCerrar();
          break;
        case 'close-status':
          selectCloseStatus(btn.getAttribute('data-status') || 'GANADA');
          break;
        case 'submit-close':
          submitCloseQuote();
          break;
        case 'load-more-quotes':
          renderQuotes._limit = Math.max(80, Number(renderQuotes._limit || 80)) + 80;
          renderQuotes();
          break;
      }
    };

    const onChange = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const kind = el.getAttribute('data-seg-change');
      if (kind === 'sucursal') {
        if (_pendingSegCheckpointRestore) {
          delete _pendingSegCheckpointRestore.filterSucursal;
          delete _pendingSegCheckpointRestore.filterAsesor;
        }
        if (cleanStr(el.value).toUpperCase() !== 'TODAS') {
          notifySegBackStatePush('seg_filter');
        }
        populateAdvisorFilter();
        renderQuotes();
        saveSegUiCheckpointNow();
      } else if (kind === 'filter') {
        if (_pendingSegCheckpointRestore) {
          delete _pendingSegCheckpointRestore.filterAsesor;
        }
        if (cleanStr(el.value).toUpperCase() !== 'TODOS') {
          notifySegBackStatePush('seg_filter');
        }
        renderQuotes();
        saveSegUiCheckpointNow();
      } else if (kind === 'select-all') {
        toggleSelectAllItems(Boolean(el.checked));
      } else if (kind === 'item-chk') {
        toggleItemSelection(el.getAttribute('data-item-id') || '', Boolean(el.checked));
      } else if (kind === 'close-motivo') {
        saveSegUiCheckpointNow();
      }
    };

    const onInput = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute) return;
      const kind = el.getAttribute('data-seg-input');
      if (kind === 'search') {
        if (_pendingSegCheckpointRestore) {
          delete _pendingSegCheckpointRestore.scrollY;
          delete _pendingSegCheckpointRestore.containerScrollTop;
        }
        const nowNonEmpty = Boolean(cleanStr(el.value));
        if (!_segPrevSearchNonEmpty && nowNonEmpty) {
          notifySegBackStatePush('seg_search');
        }
        _segPrevSearchNonEmpty = nowNonEmpty;
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          renderQuotes();
          saveSegUiCheckpointNow();
        }, 120);
      } else if (kind === 'preview-msg' || kind === 'close-comentarios') {
        saveSegUiCheckpointNow();
      } else if (kind === 'audit-search') {
        filterAuditView();
      }
    };

    const onScroll = () => {
      if (!_segRestoringCheckpoint && _pendingSegCheckpointRestore) {
        delete _pendingSegCheckpointRestore.scrollY;
        delete _pendingSegCheckpointRestore.containerScrollTop;
      }
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => saveSegUiCheckpointNow(), 200);
    };

    const onPageHide = () => saveSegUiCheckpointNow();
    const onBeforeUnload = () => saveSegUiCheckpointNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveSegUiCheckpointNow();
      else if (document.visibilityState === 'visible') {
        sendSegPresenceHeartbeat(false);
        fetchDeltaState({ background: true });
      }
    };
    const onWindowFocus = () => {
      sendSegPresenceHeartbeat(false);
    };
    const onOnline = () => {
      if (!mounted) return;
      flushSegOfflineOutbox();
      fetchDeltaState({ background: true });
      sendSegPresenceHeartbeat(false);
    };
    const onSearch = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute || el.getAttribute('data-seg-input') !== 'search') return;
      if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
      _segPrevSearchNonEmpty = Boolean(cleanStr(el.value));
      renderQuotes();
      saveSegUiCheckpointNow();
    };
    const onRootKeyDown = (ev) => {
      const el = ev.target;
      if (!el || !el.getAttribute || el.getAttribute('data-seg-input') !== 'search') return;
      if (ev.key === 'Enter' || ev.keyCode === 13) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
        _segPrevSearchNonEmpty = Boolean(cleanStr(el.value));
        renderQuotes();
        saveSegUiCheckpointNow();
        if (typeof el.blur === 'function') { try { el.blur(); } catch (eB) {} }
      }
    };
    const onKeyDown = (ev) => {
      if (!mounted || ev.key !== 'Escape' || ev.__creataEscapeHandled) return;
      if ((mountOpts && mountOpts.backNavManaged) || Boolean(global.__CREATA_INV_BACK_NAV__)) return;
      if (!$('seg_previewModal')?.classList.contains('cm-hidden')) closePreviewModal();
      else if (!$('seg_modalCerrarCotizacion')?.classList.contains('cm-hidden')) closeModalCerrar();
      else if (!$('seg_modalKevinAudit')?.classList.contains('cm-hidden')) closeKevinAuditModal();
    };

    const onStorageSync = (ev) => {
      if (!mounted || !ev || !ev.key) return;
      if (
        ev.key === SEG_CLOSURES_CACHE_KEY ||
        ev.key === SEG_PHONES_CACHE_KEY ||
        ev.key === SEG_CONTACTED_CACHE_KEY ||
        ev.key === APP_QUOTES_BRIDGE_KEY ||
        ev.key === SEG_LIVE_SNAPSHOT_KEY
      ) {
        if (hydrateFromLocalSnapshotSync()) {
          renderQuotes();
        }
        fetchDeltaState({ background: true });
      }
    };
    try {
      if (typeof BroadcastChannel === 'function') {
        if (_segSyncChannel && typeof _segSyncChannel.close === 'function') {
          try { _segSyncChannel.close(); } catch (eC) {}
        }
        _segSyncChannel = new BroadcastChannel(SEG_SYNC_BROADCAST_CHANNEL);
        _segSyncChannel.onmessage = (ev) => {
          if (!mounted || !ev || !ev.data || ev.data.type !== 'SEG_SYNC_EVENT') return;
          if (hydrateFromLocalSnapshotSync()) {
            renderQuotes();
          }
          fetchDeltaState({ background: true });
        };
      }
    } catch (eBcInit) {}

    let segResizeTimer = null;
    let segLastIsDesktop = (typeof global !== 'undefined' && typeof global.innerWidth === 'number' && global.innerWidth > 0)
      ? (global.innerWidth >= 1024)
      : null;
    const onResize = () => {
      if (!mounted) return;
      if (segResizeTimer) clearTimeout(segResizeTimer);
      segResizeTimer = setTimeout(() => {
        segResizeTimer = null;
        if (!mounted) return;
        const nowIsDesktop = (typeof global !== 'undefined' && typeof global.innerWidth === 'number' && global.innerWidth > 0)
          ? (global.innerWidth >= 1024)
          : null;
        if (nowIsDesktop === segLastIsDesktop) return;
        segLastIsDesktop = nowIsDesktop;
        renderQuotes();
      }, 140);
    };

    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('search', onSearch);
    rootEl.addEventListener('keydown', onRootKeyDown);
    rootEl.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('resize', onResize, { passive: true });
    global.addEventListener('pagehide', onPageHide);
    global.addEventListener('beforeunload', onBeforeUnload);
    global.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    global.addEventListener('online', onOnline);
    global.addEventListener('storage', onStorageSync);
    document.addEventListener('keydown', onKeyDown);

    boundHandlers = {
      onClick, onChange, onInput, onSearch, onRootKeyDown, onScroll, onResize, onPageHide, onBeforeUnload, onWindowFocus, onVisibilityChange, onOnline, onStorageSync, onKeyDown,
      clearResizeTimer: () => { if (segResizeTimer) { clearTimeout(segResizeTimer); segResizeTimer = null; } }
    };
  }

  function removeDelegatedListeners() {
    if (!boundHandlers) return;
    if (typeof boundHandlers.clearResizeTimer === 'function') boundHandlers.clearResizeTimer();
    if (rootEl) {
      rootEl.removeEventListener('click', boundHandlers.onClick);
      rootEl.removeEventListener('change', boundHandlers.onChange);
      rootEl.removeEventListener('input', boundHandlers.onInput);
      rootEl.removeEventListener('search', boundHandlers.onSearch);
      rootEl.removeEventListener('keydown', boundHandlers.onRootKeyDown);
      rootEl.removeEventListener('scroll', boundHandlers.onScroll);
    }
    global.removeEventListener('scroll', boundHandlers.onScroll);
    global.removeEventListener('resize', boundHandlers.onResize);
    global.removeEventListener('pagehide', boundHandlers.onPageHide);
    global.removeEventListener('beforeunload', boundHandlers.onBeforeUnload);
    global.removeEventListener('focus', boundHandlers.onWindowFocus);
    document.removeEventListener('visibilitychange', boundHandlers.onVisibilityChange);
    global.removeEventListener('online', boundHandlers.onOnline);
    global.removeEventListener('storage', boundHandlers.onStorageSync);
    document.removeEventListener('keydown', boundHandlers.onKeyDown);
    if (_segSyncChannel && typeof _segSyncChannel.close === 'function') {
      try { _segSyncChannel.close(); } catch (eBcClose) {}
    }
    _segSyncChannel = null;
    boundHandlers = null;
  }

  function resetSegInMemoryState() {
    _segFetchSeq++;
    _pendingSegCheckpointRestore = null;
    _segPrevSearchNonEmpty = false;
    ACTIVE_VIEW_MODE = 'ACTIVAS';
    _segDeltaVersion = 0;
    _segDeltaInvVersion = '';
    _segRowWatermarks = { cotCreata: 0, cotArchivadas: 0, cotVivo: 0, cierres: 0, histMov: 0, histSeg: 0 };
    APP_STATE.user = null;
    APP_STATE.quotes = [];
    APP_STATE.rawPartidas = [];
    APP_STATE.auditLogs = [];
    APP_STATE.closures = {};
    APP_STATE.appCreatedFolios = [];
    APP_STATE.advisors = [];
    APP_STATE.directoryRecords = [];
    APP_STATE.activeModalQuote = null;
    APP_STATE.activeCloseQuote = null;
    ACTIVE_MODAL_QUOTE = null;
    ACTIVE_CLOSE_FOLIO = null;
    SELECTED_ITEMS_SET.clear();
    AUDIT_STATE.logs = [];
  }

  function isSegModalVisible(id) {
    const el = $(id);
    return Boolean(el && !el.classList.contains('cm-hidden'));
  }

  function hasActiveOverlay() {
    if (!mounted) return false;
    return isSegModalVisible('seg_previewModal') ||
      isSegModalVisible('seg_modalCerrarCotizacion') ||
      isSegModalVisible('seg_modalKevinAudit');
  }

  function hasActiveSegFilters() {
    if (!mounted) return false;
    const selUrg = $('seg_filterUrgencia');
    if (selUrg && cleanStr(selUrg.value) && cleanStr(selUrg.value).toUpperCase() !== 'TODOS') return true;
    const asesorWrap = $('seg_filterAsesorWrap');
    const selAse = $('seg_filterAsesor');
    if (selAse && (!asesorWrap || !asesorWrap.classList.contains('cm-hidden'))) {
      const vA = cleanStr(selAse.value);
      if (vA && vA.toUpperCase() !== 'TODOS') return true;
    }
    const selSuc = $('seg_filterSucursal');
    if (selSuc && !selSuc.classList.contains('cm-hidden')) {
      const vS = cleanStr(selSuc.value);
      if (vS && vS.toUpperCase() !== 'TODAS') return true;
    }
    return false;
  }

  function getBackDepthWeight() {
    if (!mounted) return 0;
    let w = 1; // module view itself
    if (ACTIVE_VIEW_MODE === 'ARCHIVADAS') w += 1;
    if (cleanStr($('seg_filterSearch')?.value || '')) w += 1;
    if (hasActiveSegFilters()) w += 1;
    return w;
  }

  function handleBackAction(opts) {
    if (!mounted) return { handled: false, action: '' };
    const options = opts && typeof opts === 'object' ? opts : {};
    const phase = options.phase || 'all';

    if (phase === 'overlay' || phase === 'all') {
      if (isSegModalVisible('seg_previewModal')) {
        if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.previewModal;
        closePreviewModal();
        return { handled: true, action: 'seg_preview_modal' };
      }
      if (isSegModalVisible('seg_modalCerrarCotizacion')) {
        if (_pendingSegCheckpointRestore) delete _pendingSegCheckpointRestore.closeModal;
        closeModalCerrar();
        return { handled: true, action: 'seg_cerrar_modal' };
      }
      if (isSegModalVisible('seg_modalKevinAudit')) {
        closeKevinAuditModal();
        return { handled: true, action: 'seg_audit_modal' };
      }
      if (phase === 'overlay') {
        return { handled: false, action: '' };
      }
    }

    if (phase === 'view' || phase === 'all') {
      const searchInp = $('seg_filterSearch');
      if (searchInp && cleanStr(searchInp.value)) {
        if (_pendingSegCheckpointRestore) {
          delete _pendingSegCheckpointRestore.scrollY;
          delete _pendingSegCheckpointRestore.containerScrollTop;
        }
        if (searchDebounceTimer) {
          clearTimeout(searchDebounceTimer);
          searchDebounceTimer = null;
        }
        searchInp.value = '';
        _segPrevSearchNonEmpty = false;
        $('seg_btnClearSearch')?.classList.add('cm-hidden');
        renderQuotes();
        saveSegUiCheckpointNow();
        return { handled: true, action: 'seg_search', toast: 'Búsqueda limpiada' };
      }

      if (hasActiveSegFilters()) {
        const selSuc = $('seg_filterSucursal');
        if (selSuc && !selSuc.classList.contains('cm-hidden')) {
          selSuc.value = 'TODAS';
        }
        const selUrg = $('seg_filterUrgencia');
        if (selUrg) selUrg.value = 'TODOS';
        const asesorWrap = $('seg_filterAsesorWrap');
        const selAse = $('seg_filterAsesor');
        if (selAse && (!asesorWrap || !asesorWrap.classList.contains('cm-hidden'))) {
          selAse.value = 'TODOS';
        }
        if (_pendingSegCheckpointRestore) {
          delete _pendingSegCheckpointRestore.filterSucursal;
          delete _pendingSegCheckpointRestore.filterAsesor;
        }
        populateAdvisorFilter();
        renderQuotes();
        saveSegUiCheckpointNow();
        return { handled: true, action: 'seg_filters', toast: 'Filtros restablecidos' };
      }

      if (ACTIVE_VIEW_MODE === 'ARCHIVADAS') {
        ACTIVE_VIEW_MODE = 'ACTIVAS';
        renderQuotes();
        saveSegUiCheckpointNow();
        return { handled: true, action: 'seg_view_activas', toast: 'Volviendo a cotizaciones activas' };
      }

      if (mountOpts && typeof mountOpts.onClose === 'function') {
        mountOpts.onClose();
      } else if (mountOpts && typeof mountOpts.onGoHome === 'function') {
        mountOpts.onGoHome();
      } else if (typeof global.closeInAppModules === 'function') {
        global.closeInAppModules();
      }
      return { handled: true, action: 'seg_close_module', toast: 'Volviendo al inventario' };
    }

    return { handled: false, action: '' };
  }

  // ============================================================================
  // CONTRATO PÚBLICO: window.CreataSeguimientoModule
  // ============================================================================
  function mount(targetEl, opts) {
    if (global.CreataGuard && global.CreataGuard.blocked) return false;
    if (!targetEl) return false;

    if (mounted) unmount();
    resetSegInMemoryState();

    mountOpts = opts && typeof opts === 'object' ? opts : {};
    const adoptedUser = adoptSessionSync(mountOpts.session);

    if (!adoptedUser) {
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
              <button type="button" class="cm-btn cm-btn-back" data-seg-action="close-module">← Volver</button>
              <h1 class="cm-title">Seguimiento</h1>
            </div>
          </div>
        </header>
      `;
      bindDelegatedListeners();
      return false;
    }

    rootEl = targetEl;
    mounted = true;
    _segUiCheckpointRestoredOnce = false;
    _segRestoringCheckpoint = false;
    APP_STATE.user = adoptedUser;

    rootEl.innerHTML = buildModuleMarkup();
    bindDelegatedListeners();
    renderUserHeaderAndRoleControls();

    if (hydrateFromLocalSnapshotSync()) {
      populateAdvisorFilter();
      restoreSegUiCheckpointOnce(true);
    } else {
      populateAdvisorFilter();
    }
    _segPrevSearchNonEmpty = Boolean(cleanStr($('seg_filterSearch')?.value || ''));

    sendSegPresenceHeartbeat(true);
    fetchDeltaState({ manual: false });
    flushSegOfflineOutbox();

    if (pollIntervalId) clearInterval(pollIntervalId);
    pollIntervalId = setInterval(() => {
      const frameActive = (typeof global.isCreataFrameActive === 'function')
        ? global.isCreataFrameActive()
        : (typeof document !== 'undefined' && document.visibilityState !== 'hidden');
      if (mounted && frameActive) {
        sendSegPresenceHeartbeat(false);
        fetchDeltaState({ background: true });
      }
    }, POLL_INTERVAL_MS);

    if (typeof global.addEventListener === 'function') {
      if (global._segFrameActiveListener && typeof global.removeEventListener === 'function') {
        global.removeEventListener('creata-frame-active-changed', global._segFrameActiveListener);
      }
      global._segFrameActiveListener = (ev) => {
        if (!mounted || !ev || !ev.detail || !ev.detail.active) return;
        setTimeout(() => {
          if (mounted) fetchDeltaState({ background: true });
        }, Math.floor(Math.random() * 1000));
      };
      global.addEventListener('creata-frame-active-changed', global._segFrameActiveListener);
    }

    return true;
  }

  function unmount() {
    if (!mounted) return;
    saveSegUiCheckpointNow();

    if (pollIntervalId) { clearInterval(pollIntervalId); pollIntervalId = null; }
    if (scrollTimer) { clearTimeout(scrollTimer); scrollTimer = null; }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
    if (global._segFrameActiveListener && typeof global.removeEventListener === 'function') {
      global.removeEventListener('creata-frame-active-changed', global._segFrameActiveListener);
      global._segFrameActiveListener = null;
    }

    removeDelegatedListeners();

    if (rootEl) rootEl.innerHTML = '';
    rootEl = null;
    mounted = false;
    _segUiCheckpointRestoredOnce = false;
    _segRestoringCheckpoint = false;
    resetSegInMemoryState();
  }

  function saveCheckpoint() {
    saveSegUiCheckpointNow();
  }

  function refresh() {
    if (!mounted) return Promise.resolve();
    return fetchDeltaState({ manual: false });
  }

  function isMounted() {
    return mounted;
  }

  global.CreataSeguimientoModule = {
    mount,
    unmount,
    saveCheckpoint,
    refresh,
    isMounted,
    handleBackAction,
    hasActiveOverlay,
    getBackDepthWeight
  };
