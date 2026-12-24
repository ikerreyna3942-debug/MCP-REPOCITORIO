  function resetAllFiltersForPicks() {
    state.searchTerms = [];
    state.liveSearchDraft = '';
    state.fabricQuery = '';
    state.selectedFabrics = [];
    state.woodToneQuery = '';
    state.selectedWoodsAndTones = [];
    state.availabilityFilter = getInheritedCatalogAvailabilityFilterForPicks();
    state.minStockQty = 1;
    state.activeMainCat = 'ALL';
    state.selectedSubs = [];
    state.descQuery = '';
    state.selectedDescTraits = [];
    state.excludedIds = {};
  }

  let _mcpAssetsListener = null;

  const CreataCrearCatalogoModule = {
    mount: function (rootEl, ctx) {
      if (!rootEl) return;
      _mountedRoot = rootEl;
      _ctx = ctx || {};
      loadSavedPrefs();
      const initialScope = getAdvisorStoreScopeInfoSafe();
      state.scopeSig = initialScope ? String(initialScope.sig || '') : '';
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      initCatalogDraftsSystem();
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        if (_mcpAssetsListener && typeof window.removeEventListener === 'function') {
          window.removeEventListener('creata-mcp-assets-updated', _mcpAssetsListener);
        }
        _mcpAssetsListener = function () {
          if (!_mountedRoot || !_ctx || typeof _ctx.getCatalogBuilderItems !== 'function') return;
          try {
            const refreshed = _ctx.getCatalogBuilderItems();
            if (Array.isArray(refreshed) && refreshed.length > 0) {
              state.allItems = normalizeBuilderItems(refreshed);
              render();
            }
          } catch (eMcpCatRef) {}
        };
        window.addEventListener('creata-mcp-assets-updated', _mcpAssetsListener);
      }

      const picked = (typeof _ctx.consumeCatalogPicks === 'function') ? _ctx.consumeCatalogPicks() : [];
      if (picked && picked.length) {
        resetAllFiltersForPicks();
        picked.forEach(function (k) {
          const sk = String(k || '').trim().toUpperCase();
          if (sk) state.pickedSkus[sk] = true;
        });
        state.allItems.forEach(function (it) {
          const sk = String(it.sku).toUpperCase();
          if (state.pickedSkus[sk]) {
            const prev = state.partidasMeta[it.id] || { qty: 1, note: '' };
            state.partidasMeta[it.id] = { qty: prev.qty || 1, note: prev.note || '', source: 'inventario' };
          }
        });
        syncActiveCatalogDraft();
      } else {
        state.availabilityFilter = getDefaultCatalogAvailabilityFilter();
      }
      state.step = 'questions';
      state.histModal = null;
      state.replyModal = null;
      state.duplicateConfirmModal = null;
      state.resultModal = null;
      state.zoomModal = null;
      state.similarEditorModal = null;
      state.clientItemsModalOpen = false;
      state.templatePreviewId = '';
      state.templateLayoutModal = null;
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      refreshUnseenReplies();
      ensureJsPdfLoaded();
    },
    openTrackingModal: function (groupHintOpt) {
      if (!_mountedRoot) return;
      openCatalogHistoryModal(groupHintOpt || '');
    },
    loadExternalCatalogDraft: function (opts) {
      if (!opts || !_mountedRoot) return;
      if (opts.mode === 'tracking') {
        openCatalogHistoryModal(opts.groupKey || opts.catalogId || opts.clientName || '');
        return;
      }
      if (opts.mode === 'open_reply_modal' && opts.entry) {
        const entry = opts.entry;
        const parsed = parseCatalogClientReply(entry.respuesta || '');
        const comps = findComparableItemsForReply(parsed);
        const defaultSel = {};
        comps.slice(0, 3).forEach(function (c) {
          const it = c.item || c;
          if (it && it.sku) defaultSel[it.sku] = true;
        });
        state.replyModal = {
          entry: entry,
          parsed: parsed,
          comparables: comps,
          selectedCompareSkus: defaultSel,
          draftMessage: buildReplyDraftMessage(entry, parsed, defaultSel)
        };
        render();
        return;
      }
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
      closeCatalogViewer();
      syncActiveCatalogDraft();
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
      const liveScope = getAdvisorStoreScopeInfoSafe();
      state.scopeSig = liveScope ? String(liveScope.sig || '') : '';
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      render();
    },
    getBackDepthWeight: function () {
      if (!_mountedRoot) return isCatalogViewerOpen() ? 1 : 0;
      let w = 1;
      if (isCatalogViewerOpen()) w += 1;
      if (state.similarEditorModal || state.clientItemsModalOpen || state.replyModal || state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.templateLayoutModal) w += 1;
      if (state.histModal && state.histModal.selectedGroupKey) w += 1;
      return w;
    },
    handleBackAction: function () {
      if (isCatalogViewerOpen()) {
        closeCatalogViewer();
        return { handled: true };
      }
      if (!_mountedRoot) return { handled: false };
      if (state.similarEditorModal) {
        state.similarEditorModal = null;
        render();
        return { handled: true };
      }
      if (state.clientItemsModalOpen) {
        state.clientItemsModalOpen = false;
        render();
        return { handled: true };
      }
      if (state.replyModal) {
        state.replyModal = null;
        render();
        return { handled: true };
      }
      if (state.histModal && state.histModal.selectedGroupKey) {
        state.histModal.selectedGroupKey = '';
        render();
        return { handled: true };
      }
      if (state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.templateLayoutModal) {
        state.histModal = null;
        state.duplicateConfirmModal = null;
        state.resultModal = null;
        state.zoomModal = null;
        state.templatePreviewId = '';
        state.templateLayoutModal = null;
        render();
        return { handled: true };
      }
      syncActiveCatalogDraft();
      if (_ctx && typeof _ctx.onClose === 'function') {
        _ctx.onClose();
        return { handled: true, toast: 'Volviendo al inventario' };
      }
      return { handled: false };
    },
    buildShareUrl: function () {
      return buildShareableClientCatalogUrl();
    },
    buildSafeCatalogPreviewUrl: function (catalogIdOpt, rawUrlOpt) {
      return buildSafeCatalogPreviewUrl(catalogIdOpt, rawUrlOpt);
    },
    openCatalogViewer: function (opts) {
      return openCatalogViewer(opts);
    },
    closeCatalogViewer: function () {
      return closeCatalogViewer();
    },
    isCatalogViewerOpen: function () {
      return isCatalogViewerOpen();
    },
    buildPrintablePdfHtml: function () {
      return buildPrintablePdfHtmlDocument();
    },
    openSavedCatalogPdf: function (payloadObj, metaEntry, opts) {
      return generateSavedCatalogPdf(payloadObj, metaEntry, opts);
    },
    parseClientReply: function (txt) {
      return parseCatalogClientReply(txt);
    },
    setPhotoScalePct: function (pct) {
      state.photoScalePct = clampPhotoScalePct(pct);
      savePrefs();
      if (_mountedRoot) render();
      return state.photoScalePct;
    },
    resolveModularGroupPreviewSpec: function (itemsOpt) {
      return resolveModularGroupPreviewSpec(Array.isArray(itemsOpt) ? itemsOpt : state.allItems);
    },
    getStateSnapshot: function () {
      return {
        step: state.step,
        availabilityFilter: state.availabilityFilter,
        scopeSig: state.scopeSig,
        catalogViewerOpen: isCatalogViewerOpen(),
        deliveryMode: state.deliveryMode,
        templateId: normalizeTemplateId(state.templateId),
        templateLayout: getActiveTemplateLayout(),
        templateLayouts: sanitizeTemplateLayoutsMap(state.templateLayouts),
        templateLayoutModalOpen: Boolean(state.templateLayoutModal),
        photoScalePct: clampPhotoScalePct(state.photoScalePct),
        includeIntroLogoPages: false,
        docName: resolveActiveCatalogDocName(),
        draftsCount: Array.isArray(state.drafts) ? state.drafts.length : 0,
        activeDraftId: state.activeDraftId,
        showSimilar: Boolean(state.linkOpts && state.linkOpts.showSimilar),
        similarCount: Number(state.similarCount) || 0,
        clientSelectedCount: Array.isArray(state.clientSelectedItems) ? state.clientSelectedItems.length : 0,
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
