  function resetAllFiltersForPicks() {
    state.searchTerms = [];
    state.liveSearchDraft = '';
    state.fabricQuery = '';
    state.selectedFabrics = [];
    state.woodToneQuery = '';
    state.selectedWoodsAndTones = [];
    state.availabilityFilter = 'all';
    state.minStockQty = 1;
    state.activeMainCat = 'ALL';
    state.selectedSubs = [];
    state.descQuery = '';
    state.selectedDescTraits = [];
    state.excludedIds = {};
  }

  const CreataCrearCatalogoModule = {
    mount: function (rootEl, ctx) {
      if (!rootEl) return;
      _mountedRoot = rootEl;
      _ctx = ctx || {};
      loadSavedPrefs();
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      const picked = (typeof _ctx.consumeCatalogPicks === 'function') ? _ctx.consumeCatalogPicks() : [];
      if (picked && picked.length) {
        const pset = {};
        picked.forEach(function (k) { pset[String(k).toUpperCase()] = true; });
        resetAllFiltersForPicks();
        state.pickedSkus = pset;
        state.allItems.forEach(function (it) {
          const sk = String(it.sku).toUpperCase();
          if (pset[sk]) {
            const prev = state.partidasMeta[it.id] || { qty: 1, note: '' };
            state.partidasMeta[it.id] = { qty: prev.qty || 1, note: prev.note || '', source: 'inventario' };
          } else {
            state.excludedIds[it.id] = true;
          }
        });
      }
      state.step = 'questions';
      state.histModal = null;
      state.replyModal = null;
      state.duplicateConfirmModal = null;
      state.resultModal = null;
      state.zoomModal = null;
      state.templatePreviewId = '';
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      refreshUnseenReplies();
      ensureJsPdfLoaded();
    },
    loadExternalCatalogDraft: function (opts) {
      if (!opts || !_mountedRoot) return;
      if (opts.mode === 'edit' && opts.catalogId) {
        editExistingCatalogById(opts.catalogId, opts.entry || { id: opts.catalogId, nombre: opts.docName || '', cliente: opts.clientName || '' });
        return;
      }
      if (opts.mode === 'reply') {
        loadReplyIntoBuilder(opts.entry || {
          id: opts.catalogId || '',
          nombre: opts.docName || '',
          cliente: opts.clientName || '',
          respuesta: opts.replyText || ''
        }, opts.extraSkus || []);
      }
    },
    unmount: function () {
      if (_toastTimer) {
        clearTimeout(_toastTimer);
        _toastTimer = null;
      }
      if (_mountedRoot) {
        _mountedRoot.innerHTML = '';
      }
      _mountedRoot = null;
      _ctx = null;
    },
    isMounted: function () {
      return Boolean(_mountedRoot);
    },
    refresh: function () {
      if (!_mountedRoot || !_ctx) return;
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      render();
    },
    getBackDepthWeight: function () {
      if (!_mountedRoot) return 0;
      let w = 1;
      if (state.replyModal || state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId) w += 1;
      return w;
    },
    handleBackAction: function () {
      if (!_mountedRoot) return { handled: false };
      if (state.replyModal) {
        state.replyModal = null;
        render();
        return { handled: true };
      }
      if (state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId) {
        state.histModal = null;
        state.duplicateConfirmModal = null;
        state.resultModal = null;
        state.zoomModal = null;
        state.templatePreviewId = '';
        render();
        return { handled: true };
      }
      if (_ctx && typeof _ctx.onClose === 'function') {
        _ctx.onClose();
        return { handled: true, toast: 'Volviendo al inventario' };
      }
      return { handled: false };
    },
    buildShareUrl: function () {
      return buildShareableClientCatalogUrl();
    },
    buildPrintablePdfHtml: function () {
      return buildPrintablePdfHtmlDocument();
    },
    parseClientReply: function (txt) {
      return parseCatalogClientReply(txt);
    },
    getStateSnapshot: function () {
      return {
        step: state.step,
        deliveryMode: state.deliveryMode,
        templateId: state.templateId,
        includeIntroLogoPages: state.includeIntroLogoPages,
        docName: state.docName,
        editingCatalogId: state.editingCatalogId,
        replyingMode: Boolean(state.replyingToEntry),
        matchedCount: getMatchedItems().length,
        includedCount: getIncludedItems().length,
        resultModalOpen: Boolean(state.resultModal),
        duplicateConfirmOpen: Boolean(state.duplicateConfirmModal),
        replyModalOpen: Boolean(state.replyModal),
        histModalOpen: Boolean(state.histModal)
      };
    }
  };

  if (typeof window !== 'undefined') {
    window.CreataCrearCatalogoModule = CreataCrearCatalogoModule;
  }
