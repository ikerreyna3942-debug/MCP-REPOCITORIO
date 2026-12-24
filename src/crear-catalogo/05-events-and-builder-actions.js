  let _ccatScopeSyncing = false;
  function render() {
    if (!_mountedRoot) return;
    if (!_ccatScopeSyncing && _ctx && typeof _ctx.getAdvisorStoreScopeInfo === 'function') {
      const liveScope = _ctx.getAdvisorStoreScopeInfo();
      const liveSig = liveScope ? String(liveScope.sig || '') : '';
      if (liveSig !== String(state.scopeSig || '')) {
        _ccatScopeSyncing = true;
        try {
          state.scopeSig = liveSig;
          if (typeof _ctx.getCatalogBuilderItems === 'function') {
            state.allItems = normalizeBuilderItems(_ctx.getCatalogBuilderItems());
          }
        } finally {
          _ccatScopeSyncing = false;
        }
      }
    }
    ensureStylesInjected();
    const included = getIncludedItems();
    const bodyHtml = renderStep1Html();
    const overlayHtml = renderModalsOverlayHtml(included);
    _mountedRoot.innerHTML = `<div class="ccat-shell">${bodyHtml}${overlayHtml}</div>`;
    bindEvents();
  }

  function bindInputPreserveFocus(id, handler) {
    if (!_mountedRoot || !_mountedRoot.querySelector) return;
    const el = _mountedRoot.querySelector('#' + id);
    if (!el || !el.addEventListener) return;
    el.addEventListener('input', function (ev) {
      handler(ev.target.value, ev);
    });
  }

  function rerenderPreservingInput(focusId) {
    let caret = null;
    if (focusId && _mountedRoot && _mountedRoot.querySelector) {
      const prev = _mountedRoot.querySelector('#' + focusId);
      if (prev && typeof prev.selectionStart === 'number') caret = prev.selectionStart;
    }
    render();
    if (focusId && _mountedRoot && _mountedRoot.querySelector) {
      const next = _mountedRoot.querySelector('#' + focusId);
      if (next && typeof next.focus === 'function') {
        next.focus();
        if (caret !== null && typeof next.setSelectionRange === 'function') {
          try { next.setSelectionRange(caret, caret); } catch (e) {}
        }
      }
    }
  }

  let _ccatSearchRerenderTimer = null;
  function scheduleDebouncedCatalogInputRerender(focusId, isImmediate, delayMs) {
    if (_ccatSearchRerenderTimer) {
      clearTimeout(_ccatSearchRerenderTimer);
      _ccatSearchRerenderTimer = null;
    }
    if (isImmediate) {
      rerenderPreservingInput(focusId);
      return;
    }
    _ccatSearchRerenderTimer = setTimeout(function () {
      _ccatSearchRerenderTimer = null;
      rerenderPreservingInput(focusId);
    }, Number(delayMs) > 0 ? Number(delayMs) : 85);
  }

  let _ccatSavePrefsTimer = null;
  function scheduleSavePrefsDebounced() {
    if (_ccatSavePrefsTimer) clearTimeout(_ccatSavePrefsTimer);
    _ccatSavePrefsTimer = setTimeout(function () {
      _ccatSavePrefsTimer = null;
      savePrefs();
    }, 150);
  }

  let _ccatZoomCtrl = null;
  function bindCatalogFreeZoomIfOpen() {
    if (!state.zoomModal || !_mountedRoot || typeof _mountedRoot.querySelector !== 'function') return;
    if (!_ccatZoomCtrl && typeof window !== 'undefined' && window.CreataImg && typeof window.CreataImg.createFreeZoomController === 'function') {
      _ccatZoomCtrl = window.CreataImg.createFreeZoomController({
        getStage: function () { return _mountedRoot ? _mountedRoot.querySelector('#ccatZoomStage') : null; },
        getImg: function () { return _mountedRoot ? _mountedRoot.querySelector('#ccatZoomImg') : null; },
        minScale: 1,
        maxScale: 4
      });
    }
    if (_ccatZoomCtrl) {
      _ccatZoomCtrl.bindOnce();
      _ccatZoomCtrl.reset();
    }
  }

  // Tamaño de foto en tiempo real (evento input): refresca SOLO las miniaturas de hoja sin re-render completo
  let _ccatPhotoScaleRaf = 0;
  function refreshTemplatePhotoScaleLive() {
    if (!_mountedRoot || typeof _mountedRoot.querySelector !== 'function') return;
    const pct = clampPhotoScalePct(state.photoScalePct);
    const valEl = _mountedRoot.querySelector('#ccatPhotoScaleValue');
    if (valEl) valEl.textContent = pct + '%';
    const rangeEl = _mountedRoot.querySelector('#ccatPhotoScaleRange');
    if (rangeEl && String(rangeEl.value) !== String(pct)) rangeEl.value = String(pct);
    if (typeof _mountedRoot.querySelectorAll !== 'function') return;
    const stages = _mountedRoot.querySelectorAll('[data-tpl-ref]');
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      const sheetEl = stage && stage.lastElementChild;
      if (!sheetEl || sheetEl.classList && sheetEl.classList.contains('ccat-tpl-ref-zoom')) continue;
      const tplId = stage.getAttribute('data-tpl-ref');
      try {
        sheetEl.outerHTML = renderTemplateVisualReferenceHtml(tplId, _ccatLastTplPreviewItems, false);
      } catch (eOut) {}
    }
  }

  function setPhotoScaleLive(val, persistNow) {
    state.photoScalePct = clampPhotoScalePct(val);
    const schedule = (typeof requestAnimationFrame === 'function')
      ? requestAnimationFrame
      : function (fn) { return setTimeout(fn, 16); };
    if (!_ccatPhotoScaleRaf) {
      _ccatPhotoScaleRaf = schedule(function () {
        _ccatPhotoScaleRaf = 0;
        refreshTemplatePhotoScaleLive();
      });
    }
    if (persistNow) savePrefs();
    else scheduleSavePrefsDebounced();
  }

  function bindEvents() {
    if (!_mountedRoot) return;
    bindCatalogFreeZoomIfOpen();

    // Inputs de texto y selectores unificados
    if (_mountedRoot.querySelector) {
      const freeInp = _mountedRoot.querySelector('#ccatFreeSearchInput');
      if (freeInp && freeInp.addEventListener) {
        freeInp.addEventListener('input', function (ev) {
          state.liveSearchDraft = ev.target.value || '';
          scheduleDebouncedCatalogInputRerender('ccatFreeSearchInput', !state.liveSearchDraft.trim());
        });
        freeInp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            if (_ccatSearchRerenderTimer) {
              clearTimeout(_ccatSearchRerenderTimer);
              _ccatSearchRerenderTimer = null;
            }
            const val = String(state.liveSearchDraft || '').trim();
            if (val && state.searchTerms.indexOf(val) === -1) state.searchTerms.push(val);
            state.liveSearchDraft = '';
            rerenderPreservingInput('ccatFreeSearchInput');
          }
        });
      }

      bindInputPreserveFocus('ccatDescSearchInput', function (val) {
        state.descQuery = val || '';
        scheduleDebouncedCatalogInputRerender('ccatDescSearchInput', !state.descQuery.trim());
      });
      bindInputPreserveFocus('ccatDocNameInput', function (val) {
        state.docName = val;
        scheduleSavePrefsDebounced();
      });
      bindInputPreserveFocus('ccatClientSearchInput', function (val) {
        state.clientQuery = val || '';
      });
      (function () {
        const si = _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatClientSearchInput') : null;
        if (si && si.addEventListener) si.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); searchCatalogClients(); }
        });
      })();
      bindInputPreserveFocus('ccatNewCliNombre', function (val) { state.clientNew.nombre = val; });
      bindInputPreserveFocus('ccatNewCliTelefono', function (val) { state.clientNew.telefono = val; });
      bindInputPreserveFocus('ccatNewCliCorreo', function (val) { state.clientNew.correo = val; });
      bindInputPreserveFocus('ccatDiscountPctInput', function (val) {
        const maxDisc = getActiveMaxDiscountPct();
        const rawNum = Math.max(0, Number(val) || 0);
        if (rawNum > maxDisc) {
          showModuleToast('Candado de descuento: máximo permitido ' + maxDisc + '%');
        }
        state.discountPct = Math.min(maxDisc, rawNum);
        if (state.discountPct > 0 && state.priceFormat !== 'descuento') {
          state.priceFormat = 'descuento';
        }
        scheduleSavePrefsDebounced();
        scheduleDebouncedCatalogInputRerender('ccatDiscountPctInput', false, 150);
      });
      bindInputPreserveFocus('ccatReplyDraftText', function (val) {
        if (state.replyModal) state.replyModal.draftMessage = val || '';
      });

      bindInputPreserveFocus('ccatSimEditorSearchInput', function (val) {
        if (state.similarEditorModal) {
          state.similarEditorModal.query = val || '';
          scheduleDebouncedCatalogInputRerender('ccatSimEditorSearchInput', !state.similarEditorModal.query.trim());
        }
      });

      const photoRange = _mountedRoot.querySelector('#ccatPhotoScaleRange');
      if (photoRange && photoRange.addEventListener) {
        photoRange.addEventListener('input', function (ev) { setPhotoScaleLive(ev.target.value, false); });
        photoRange.addEventListener('change', function (ev) { setPhotoScaleLive(ev.target.value, true); });
      }

      const keepCliChk = _mountedRoot.querySelector('#ccatKeepClientItemsChk');
      if (keepCliChk && keepCliChk.addEventListener) {
        keepCliChk.addEventListener('change', function (ev) {
          state.keepClientItemsInReply = !!ev.target.checked;
          syncActiveCatalogDraft();
          render();
        });
      }

      const mainCatSel = _mountedRoot.querySelector('#ccatMainCatSelect');
      if (mainCatSel && mainCatSel.addEventListener) {
        mainCatSel.addEventListener('change', function (ev) {
          state.activeMainCat = ev.target.value || 'ALL';
          state.selectedSubs = [];
          render();
        });
      }
      const subCatSel = _mountedRoot.querySelector('#ccatSubCatSelect');
      if (subCatSel && subCatSel.addEventListener) {
        subCatSel.addEventListener('change', function (ev) {
          const val = ev.target.value || '';
          if (val && state.selectedSubs.indexOf(val) === -1) state.selectedSubs.push(val);
          render();
        });
      }
      const fabSel = _mountedRoot.querySelector('#ccatFabricSelect');
      if (fabSel && fabSel.addEventListener) {
        fabSel.addEventListener('change', function (ev) {
          const val = ev.target.value || '';
          if (val && state.selectedFabrics.indexOf(val) === -1) state.selectedFabrics.push(val);
          render();
        });
      }
      const woodSel = _mountedRoot.querySelector('#ccatWoodSelect');
      if (woodSel && woodSel.addEventListener) {
        woodSel.addEventListener('change', function (ev) {
          const val = ev.target.value || '';
          if (val && state.selectedWoodsAndTones.indexOf(val) === -1) state.selectedWoodsAndTones.push(val);
          render();
        });
      }
      const minStockSel = _mountedRoot.querySelector('#ccatMinStockSelect');
      if (minStockSel && minStockSel.addEventListener) {
        minStockSel.addEventListener('change', function (ev) {
          state.minStockQty = Math.max(1, Number(ev.target.value) || 1);
          render();
        });
      }
      const sortSel = _mountedRoot.querySelector('#ccatSortSelect');
      if (sortSel && sortSel.addEventListener) {
        sortSel.addEventListener('change', function (ev) {
          state.sortMode = ev.target.value || 'price-asc';
          savePrefs();
          render();
        });
      }
      const pfSel = _mountedRoot.querySelector('#ccatPriceFormatSelect');
      if (pfSel && pfSel.addEventListener) {
        pfSel.addEventListener('change', function (ev) {
          state.priceFormat = ev.target.value || 'desde';
          if (state.priceFormat !== 'descuento') {
            state.discountPct = 0;
          } else if (!state.discountPct) {
            state.discountPct = Math.min(10, getActiveMaxDiscountPct());
          }
          savePrefs();
          render();
        });
      }
      const qmSel = _mountedRoot.querySelector('#ccatQtyModeSelect');
      if (qmSel && qmSel.addEventListener) {
        qmSel.addEventListener('change', function (ev) {
          state.qtyMode = ev.target.value || 'exact';
          savePrefs();
          render();
        });
      }
      const tplColsSel = _mountedRoot.querySelector('#ccatTplColsSelect');
      if (tplColsSel && tplColsSel.addEventListener) {
        tplColsSel.addEventListener('change', function (ev) {
          if (state.templateLayoutModal) {
            const next = sanitizeTemplateLayoutEntry(state.templateLayoutModal.tplId, {
              cols: ev.target.value,
              rows: state.templateLayoutModal.rows
            });
            state.templateLayoutModal.cols = next.cols;
            return;
          }
          setTemplateLayoutDim(state.templateId, ev.target.value, undefined);
          syncActiveCatalogDraft();
          savePrefs();
          render();
        });
      }
      const tplRowsSel = _mountedRoot.querySelector('#ccatTplRowsSelect');
      if (tplRowsSel && tplRowsSel.addEventListener) {
        tplRowsSel.addEventListener('change', function (ev) {
          if (state.templateLayoutModal) {
            const next = sanitizeTemplateLayoutEntry(state.templateLayoutModal.tplId, {
              cols: state.templateLayoutModal.cols,
              rows: ev.target.value
            });
            state.templateLayoutModal.rows = next.rows;
            return;
          }
          setTemplateLayoutDim(state.templateId, undefined, ev.target.value);
          syncActiveCatalogDraft();
          savePrefs();
          render();
        });
      }
    }

    if (_mountedRoot.querySelectorAll) {
      const fieldChks = _mountedRoot.querySelectorAll('[data-ccat-field]');
      for (let i = 0; i < fieldChks.length; i++) {
        fieldChks[i].addEventListener('change', function (ev) {
          const k = ev.target.getAttribute('data-ccat-field');
          if (k) {
            state.fields[k] = !!ev.target.checked;
            savePrefs();
            render();
          }
        });
      }
      const linkOptChks = _mountedRoot.querySelectorAll('[data-ccat-linkopt]');
      for (let i = 0; i < linkOptChks.length; i++) {
        linkOptChks[i].addEventListener('change', function (ev) {
          const k = ev.target.getAttribute('data-ccat-linkopt');
          if (!k) return;
          const isChecked = !!ev.target.checked;
          state.linkOpts[k] = isChecked;
          if (k === 'showSimilar') {
            if (isChecked) {
              state.similarCount = 0;
              state.similarPromptOpen = true;
            } else {
              state.similarCount = 0;
              state.similarPromptOpen = false;
            }
          }
          savePrefs();
          render();
        });
      }

      const actionEls = _mountedRoot.querySelectorAll('[data-ccat-action]');
      for (let i = 0; i < actionEls.length; i++) {
        const el = actionEls[i];
        el.addEventListener('click', function (ev) {
          if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
          handleAction(el.getAttribute('data-ccat-action'), el);
        });
      }
    }
  }

  function openZoomForSku(sku) {
    const it = getCatalogItemBySkuFast(sku);
    if (!it) return;
    state.zoomModal = {
      sku: it.sku,
      scale: 1,
      img: it.image,
      title: it.name,
      sub: [formatUniversalCategory(it), formatUniversalMeasures(it), formatUniversalAcabados(it)].filter(Boolean).join(' · '),
      price: state.fields.precio ? formatItemPrice(it) : ''
    };
    if (_ctx && typeof _ctx.onBackStatePush === 'function') _ctx.onBackStatePush('ccat_zoom');
    render();
  }

  function resetAllCatalogFormForNew() {
    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.clientSelectedItems = [];
    state.keepClientItemsInReply = true;
    state.clientItemsModalOpen = false;
    state.partidasMeta = {};
    state.customSimilarsBySku = {};
    state.linkOpts.showSimilar = false;
    state.similarCount = 0;
    state.similarPromptOpen = false;
    state.similarEditorModal = null;
    state.clientMode = 'none';
    state.clientTitle = '';
    state.clientPhone = '';
    state.clientNote = '';
    state.clientQuery = '';
    state.clientResults = [];
    state.clientMsg = '';
    state.clientNew = { nombre: '', telefono: '', correo: '' };
    state.docName = '';
    state.catalogId = '';
    state.editingCatalogId = '';
    state.replyingToEntry = null;
    state.lastGeneratedSig = '';
    state.resultModal = null;
    state.duplicateConfirmModal = null;
    state.histModal = null;
    state.replyModal = null;
    state.zoomModal = null;
    state.templatePreviewId = '';
    _liveRenderLimit = getCatalogGridPageSize();
    syncActiveCatalogDraft();
  }

  function applyPayloadToBuilder(payload, fallbackEntry) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    const entry = fallbackEntry || {};
    const cid = String(p.cid || entry.id || '').trim();
    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.customSimilarsBySku = {};
    state.editingCatalogId = cid;
    state.replyingToEntry = null;
    state.deliveryMode = 'url';
    state.clientTitle = String(p.ct || entry.cliente || '').trim();
    state.clientNote = String(p.cn || '').trim();
    state.clientMode = state.clientTitle ? 'search' : 'none';
    state.docName = resolveActiveCatalogDocName();
    if (p.tp) state.templateId = normalizeTemplateId(p.tp);
    if (p.ly && typeof p.ly === 'object') {
      setTemplateLayoutDim(state.templateId, p.ly.c, p.ly.r);
    }
    if (p.ps !== undefined) state.photoScalePct = clampPhotoScalePct(p.ps);
    if (p.sm) state.sortMode = p.sm;
    if (p.pf) state.priceFormat = p.pf;
    if (p.dp !== undefined) state.discountPct = Math.min(getActiveMaxDiscountPct(), Math.max(0, Number(p.dp) || 0));
    if (p.qm) state.qtyMode = p.qm;
    state.includeIntroLogoPages = false;
    if (Array.isArray(p.f)) {
      FIELD_OPTIONS.forEach(function (fo) { state.fields[fo.key] = p.f.indexOf(fo.key) !== -1; });
    }
    if (Array.isArray(p.lo)) {
      LINK_OPTION_META.forEach(function (lo) { state.linkOpts[lo.key] = p.lo.indexOf(lo.key) !== -1; });
      if (p.lo.indexOf('requestEqual') !== -1) state.linkOpts.requestSimilar = true;
    }
    state.similarCount = Math.max(0, Math.min(4, Number(p.sc) || 0));
    if (state.linkOpts.showSimilar && state.similarCount === 0) state.similarCount = 3;
    if (!state.linkOpts.showSimilar) state.similarCount = 0;
    if (p.smMap && typeof p.smMap === 'object') {
      Object.keys(p.smMap).forEach(function (baseSk) {
        const arr = p.smMap[baseSk];
        if (Array.isArray(arr) && arr.length) {
          state.customSimilarsBySku[String(baseSk).toUpperCase()] = arr.map(function (r) {
            return Array.isArray(r) ? String(r[0] || '').toUpperCase() : String((r && r.sku) || '').toUpperCase();
          }).filter(Boolean);
        }
      });
    }
    const skuQtyNote = {};
    if (Array.isArray(p.d) && p.d.length) {
      p.d.forEach(function (row) {
        if (!Array.isArray(row) || !row[0]) return;
        const sk = String(row[0]).trim().toUpperCase();
        skuQtyNote[sk] = { qty: Math.max(1, Number(row[17]) || 1), note: String(row[18] || '') };
      });
    } else if (Array.isArray(p.s) && p.s.length) {
      p.s.forEach(function (skRaw) {
        const sk = String(skRaw || '').trim().toUpperCase();
        if (sk) skuQtyNote[sk] = { qty: 1, note: '' };
      });
    }
    const skuKeys = Object.keys(skuQtyNote);
    if (skuKeys.length) {
      state.allItems.forEach(function (it) {
        const sk = String(it.sku || '').toUpperCase();
        if (skuQtyNote[sk]) {
          state.selectedIds[it.id] = true;
          state.partidasMeta[it.id] = { qty: skuQtyNote[sk].qty, note: skuQtyNote[sk].note, source: 'catalogo' };
        }
      });
    }
    state.histModal = null;
    state.replyModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    syncActiveCatalogDraft();
    showModuleToast('✏️ Editando URL ' + (cid || '') + ' (' + getIncludedItems().length + ' seleccionados)');
    render();
  }

  function loadReplyIntoBuilder(entry, extraSkus) {
    if (!entry) return;
    const parsed = parseCatalogClientReply(entry.respuesta || '');
    const clientItems = (parsed.likedItems || []).map(function (li) {
      return {
        sku: String(li.sku || '').trim().toUpperCase(),
        qty: Math.max(1, Number(li.qty) || 1),
        name: String(li.name || '').trim()
      };
    }).filter(function (x) { return Boolean(x.sku); });

    const newAdvisorSkus = {};
    (extraSkus || []).forEach(function (skRaw) {
      const sk = String(skRaw || '').trim().toUpperCase();
      if (sk) newAdvisorSkus[sk] = true;
    });

    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.partidasMeta = {};
    // Guardar los productos ya elegidos por el cliente en un botón separado para no mezclarlos con los nuevos del asesor
    state.clientSelectedItems = clientItems;
    state.keepClientItemsInReply = true;
    state.clientItemsModalOpen = false;
    state.editingCatalogId = '';
    state.replyingToEntry = entry;
    state.deliveryMode = 'url';
    const cliName = parsed.clientName || entry.cliente || '';
    state.clientTitle = cliName;
    state.clientMode = cliName ? 'search' : 'none';
    state.docName = resolveActiveCatalogDocName();

    state.allItems.forEach(function (it) {
      const sk = String(it.sku || '').toUpperCase();
      if (newAdvisorSkus[sk]) {
        state.selectedIds[it.id] = true;
        state.partidasMeta[it.id] = { qty: 1, note: '', source: 'catalogo' };
      }
    });

    state.replyModal = null;
    state.histModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    syncActiveCatalogDraft();
    showModuleToast(
      clientItems.length
        ? ('💬 ' + clientItems.length + ' producto(s) del cliente guardados en botón aparte · Selecciona los nuevos a enviar')
        : '💬 Selecciona los productos similares para contestar al cliente'
    );
    render();
  }

  function resolveTrackingGroupKeyFromHint(list, hintRaw) {
    const hint = String(hintRaw || '').trim();
    if (!hint) return '';
    const groups = groupCatalogHistoryByClient(list || []);
    const direct = groups.find(function (g) { return g.key === hint; });
    if (direct) return direct.key;
    const byId = groups.find(function (g) {
      return g.entries.some(function (e) { return e.entry && e.entry.id === hint; });
    });
    if (byId) return byId.key;
    const normHint = normPlain(hint);
    const byClient = groups.find(function (g) { return normPlain(g.clientLabel) === normHint; });
    return byClient ? byClient.key : '';
  }

  function openCatalogHistoryModal(groupHintOpt) {
    const initialList = mergeCatalogHistory(state.catReplies || []);
    const initialGroupKey = resolveTrackingGroupKeyFromHint(initialList, groupHintOpt);
    state.histModal = {
      history: initialList,
      selectedGroupKey: initialGroupKey
    };
    markRepliesSeen(initialList);
    render();
    if (_ctx && typeof _ctx.catalogApi === 'function') {
      _ctx.catalogApi('list', { mine: true }).then(function (res) {
        if (!state.histModal) return;
        if (!res || !res.ok) {
          reportCatalogError('CATALOGO_HIST_LIST_ERROR', (res && res.error) || 'No se pudo cargar seguimiento de PDF');
          return;
        }
        const merged = mergeCatalogHistory(res.items);
        state.catReplies = merged;
        state.histModal.history = merged;
        if (groupHintOpt && !state.histModal.selectedGroupKey) {
          state.histModal.selectedGroupKey = resolveTrackingGroupKeyFromHint(merged, groupHintOpt);
        }
        markRepliesSeen(merged);
        render();
      }).catch(function (err) {
        reportCatalogError('CATALOGO_HIST_LIST_EXCEPTION', (err && err.message) || String(err));
      });
    }
  }

  function editExistingCatalogById(catalogId, fallbackEntry) {
    const cid = String(catalogId || (fallbackEntry && fallbackEntry.id) || '').trim();
    if (!cid) return;
    const localHit = readLocalCatalogHistory().find(function (h) { return h && h.id === cid; });
    const entry = fallbackEntry || localHit || { id: cid };
    if (localHit && localHit.payload && typeof localHit.payload === 'object') {
      applyPayloadToBuilder(localHit.payload, entry);
    }
    if (_ctx && typeof _ctx.catalogApi === 'function') {
      _ctx.catalogApi('get', { catalogId: cid }).then(function (res) {
        if (!_mountedRoot || !res || !res.ok) return;
        let parsedPayload = (res.payload && typeof res.payload === 'object') ? res.payload : null;
        if (!parsedPayload && res.payloadJson) {
          try { parsedPayload = typeof res.payloadJson === 'string' ? JSON.parse(res.payloadJson) : res.payloadJson; } catch (e) {}
        }
        applyPayloadToBuilder(parsedPayload || (localHit && localHit.payload) || { cid: cid }, Object.assign({}, entry, res.meta || res.item || {}));
      }).catch(function () {
        if (!(localHit && localHit.payload)) {
          applyPayloadToBuilder({ cid: cid }, entry);
        }
      });
    } else if (!(localHit && localHit.payload)) {
      applyPayloadToBuilder({ cid: cid }, entry);
    }
  }

  function handleAction(act, el) {
    if (!act) return;

    if (act === 'close-module') {
      syncActiveCatalogDraft();
      if (_ctx && typeof _ctx.onClose === 'function') _ctx.onClose();
      return;
    }
    if (act === 'go-home') {
      resetAllCatalogFormForNew();
      if (_ctx && typeof _ctx.onGoHome === 'function') _ctx.onGoHome();
      else if (_ctx && typeof _ctx.onClose === 'function') _ctx.onClose();
      else render();
      return;
    }
    if (act === 'new-draft') {
      createNewCatalogDraft(true);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'switch-draft') {
      const did = el.getAttribute('data-draft-id') || '';
      switchCatalogDraft(did);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'close-draft') {
      const did = el.getAttribute('data-draft-id') || '';
      closeCatalogDraft(did);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'open-client-items-modal') {
      state.clientItemsModalOpen = true;
      render();
      return;
    }
    if (act === 'close-client-items-modal') {
      state.clientItemsModalOpen = false;
      render();
      return;
    }
    if (act === 'remove-client-saved-item') {
      const idx = Number(el.getAttribute('data-idx'));
      if (Array.isArray(state.clientSelectedItems) && idx >= 0 && idx < state.clientSelectedItems.length) {
        state.clientSelectedItems.splice(idx, 1);
        syncActiveCatalogDraft();
      }
      render();
      return;
    }
    if (act === 'set-similar-count') {
      const cnt = Math.max(1, Math.min(4, Number(el.getAttribute('data-count')) || 1));
      state.similarCount = cnt;
      state.linkOpts.showSimilar = true;
      state.similarPromptOpen = false;
      Object.keys(state.customSimilarsBySku || {}).forEach(function (k) {
        if (Array.isArray(state.customSimilarsBySku[k]) && state.customSimilarsBySku[k].length > cnt) {
          state.customSimilarsBySku[k] = state.customSimilarsBySku[k].slice(0, cnt);
        }
      });
      savePrefs();
      showModuleToast('✓ Se mostrarán ' + cnt + ' producto(s) similar(es) · Puedes editarlos en cada producto');
      render();
      return;
    }
    if (act === 'open-item-similars') {
      const sk = String(el.getAttribute('data-sku') || '').trim().toUpperCase();
      if (sk) {
        state.similarEditorModal = { sku: sk, query: '' };
        render();
      }
      return;
    }
    if (act === 'close-sim-editor') {
      state.similarEditorModal = null;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'reset-item-similars') {
      const sk = String(el.getAttribute('data-sku') || '').trim().toUpperCase();
      if (sk && state.customSimilarsBySku) {
        delete state.customSimilarsBySku[sk];
        syncActiveCatalogDraft();
      }
      render();
      return;
    }
    if (act === 'toggle-item-similar-pick') {
      const baseSk = String(el.getAttribute('data-base') || '').trim().toUpperCase();
      const simSk = String(el.getAttribute('data-sim') || '').trim().toUpperCase();
      if (!baseSk || !simSk || baseSk === simSk) return;
      const maxCnt = Math.max(1, Math.min(4, Number(state.similarCount) || 1));
      const existing = Array.isArray(state.customSimilarsBySku[baseSk])
        ? state.customSimilarsBySku[baseSk].slice()
        : getEffectiveSimilarItemsForSku(baseSk, maxCnt).map(function (x) { return String(x.sku).toUpperCase(); });
      const pos = existing.indexOf(simSk);
      if (pos >= 0) {
        existing.splice(pos, 1);
      } else if (maxCnt === 1) {
        existing.splice(0, existing.length, simSk);
      } else if (existing.length < maxCnt) {
        existing.push(simSk);
      } else {
        showModuleToast('Máximo ' + maxCnt + ' similares (quita uno con ✕ para cambiarlo)');
        return;
      }
      state.customSimilarsBySku[baseSk] = existing;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'cancel-edit-url') {
      state.editingCatalogId = '';
      syncActiveCatalogDraft();
      showModuleToast('Modo edición cerrado · se generará un catálogo nuevo');
      render();
      return;
    }
    if (act === 'cancel-reply-mode') {
      state.replyingToEntry = null;
      state.clientSelectedItems = [];
      state.clientItemsModalOpen = false;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'toggle-filters-drawer') {
      state.filtersExpanded = !state.filtersExpanded;
      render();
      return;
    }
    if (act === 'toggle-stock-scope') {
      state.availabilityFilter = (state.availabilityFilter === 'mine') ? 'all' : 'mine';
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'reset-filters') {
      state.searchTerms = [];
      state.liveSearchDraft = '';
      state.fabricQuery = '';
      state.selectedFabrics = [];
      state.woodToneQuery = '';
      state.selectedWoodsAndTones = [];
      state.availabilityFilter = getDefaultCatalogAvailabilityFilter();
      state.minStockQty = 1;
      state.activeMainCat = 'ALL';
      state.selectedSubs = [];
      state.descQuery = '';
      state.selectedDescTraits = [];
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'add-free-term') {
      const val = String(state.liveSearchDraft || '').trim();
      if (val && state.searchTerms.indexOf(val) === -1) state.searchTerms.push(val);
      state.liveSearchDraft = '';
      render();
      return;
    }
    if (act === 'remove-free-term') {
      const idx = Number(el.getAttribute('data-idx'));
      if (idx >= 0 && idx < state.searchTerms.length) state.searchTerms.splice(idx, 1);
      render();
      return;
    }
    if (act === 'toggle-fabric') {
      const val = el.getAttribute('data-val') || '';
      const idx = state.selectedFabrics.indexOf(val);
      if (idx >= 0) state.selectedFabrics.splice(idx, 1);
      else if (val) state.selectedFabrics.push(val);
      render();
      return;
    }
    if (act === 'clear-fabrics') {
      state.selectedFabrics = [];
      state.fabricQuery = '';
      render();
      return;
    }
    if (act === 'toggle-wood') {
      const val = el.getAttribute('data-val') || '';
      const idx = state.selectedWoodsAndTones.indexOf(val);
      if (idx >= 0) state.selectedWoodsAndTones.splice(idx, 1);
      else if (val) state.selectedWoodsAndTones.push(val);
      render();
      return;
    }
    if (act === 'clear-woods') {
      state.selectedWoodsAndTones = [];
      state.woodToneQuery = '';
      render();
      return;
    }
    if (act === 'set-min-stock') {
      state.minStockQty = Math.max(1, Number(el.getAttribute('data-qty')) || 1);
      render();
      return;
    }
    if (act === 'select-all-categories') {
      state.activeMainCat = 'ALL';
      state.selectedSubs = [];
      render();
      return;
    }
    if (act === 'clear-subcategories') {
      state.selectedSubs = [];
      render();
      return;
    }
    if (act === 'select-main-cat') {
      const cat = el.getAttribute('data-cat') || 'ALL';
      if (state.activeMainCat === cat && !state.selectedSubs.length) {
        state.activeMainCat = 'ALL';
      } else {
        state.activeMainCat = cat;
        state.selectedSubs = [];
      }
      render();
      return;
    }
    if (act === 'toggle-sub-cat') {
      const sub = el.getAttribute('data-sub') || '';
      const cat = el.getAttribute('data-cat') || 'ALL';
      const idx = state.selectedSubs.indexOf(sub);
      if (idx >= 0) state.selectedSubs.splice(idx, 1);
      else if (sub) {
        state.selectedSubs.push(sub);
        if (cat && cat !== 'ALL') state.activeMainCat = cat;
      }
      render();
      return;
    }
    if (act === 'toggle-desc-trait') {
      const tr = el.getAttribute('data-trait') || '';
      const idx = state.selectedDescTraits.indexOf(tr);
      if (idx >= 0) state.selectedDescTraits.splice(idx, 1);
      else if (tr) state.selectedDescTraits.push(tr);
      render();
      return;
    }
    if (act === 'set-desc-mode') {
      state.descMatchMode = el.getAttribute('data-mode') || 'smart';
      render();
      return;
    }
    if (act === 'clear-desc-traits') {
      state.selectedDescTraits = [];
      state.descQuery = '';
      render();
      return;
    }
    if (act === 'set-delivery') {
      const m = el.getAttribute('data-mode');
      if (m === 'url' || m === 'pdf') {
        state.deliveryMode = m;
        savePrefs();
        render();
      }
      return;
    }
    if (act === 'fields-all') {
      FIELD_OPTIONS.forEach(function (f) { state.fields[f.key] = true; });
      savePrefs();
      render();
      return;
    }
    if (act === 'fields-min') {
      FIELD_OPTIONS.forEach(function (f) {
        state.fields[f.key] = (f.key === 'precio');
      });
      savePrefs();
      render();
      return;
    }
    if (act === 'set-template') {
      const tpl = normalizeTemplateId(el.getAttribute('data-tpl'));
      state.templateId = tpl;
      const curLay = getActiveTemplateLayout(tpl);
      state.templateLayoutModal = { tplId: tpl, cols: curLay.cols, rows: curLay.rows };
      syncActiveCatalogDraft();
      savePrefs();
      render();
      return;
    }
    if (act === 'reset-photo-scale') {
      setPhotoScaleLive(PHOTO_SCALE_DEFAULT, true);
      return;
    }
    if (act === 'modular-grouping-soon') {
      showComingSoonAlert();
      return;
    }
    if (act === 'generate-pdf-all-keys') {
      // Botón exclusivo de Kevin (sesión real): PDF considerando todas las claves del sistema (Próximamente)
      if (!isKevinOwnerCatalogSession()) return;
      showComingSoonAlert();
      return;
    }
    if (act === 'preview-template-ref') {
      state.templatePreviewId = normalizeTemplateId(el.getAttribute('data-tpl'));
      render();
      return;
    }
    if (act === 'close-tpl-preview') {
      state.templatePreviewId = '';
      render();
      return;
    }
    if (act === 'choose-previewed-tpl') {
      const tpl = normalizeTemplateId(el.getAttribute('data-tpl') || state.templateId);
      state.templateId = tpl;
      state.templatePreviewId = '';
      const curLay = getActiveTemplateLayout(tpl);
      state.templateLayoutModal = { tplId: tpl, cols: curLay.cols, rows: curLay.rows };
      syncActiveCatalogDraft();
      savePrefs();
      render();
      return;
    }
    if (act === 'apply-tpl-layout-modal') {
      const m = state.templateLayoutModal;
      if (m) {
        const colsEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatTplColsSelect') : null;
        const rowsEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatTplRowsSelect') : null;
        const chosenCols = (colsEl && colsEl.value !== '') ? colsEl.value : m.cols;
        const chosenRows = (rowsEl && rowsEl.value !== '') ? rowsEl.value : m.rows;
        const targetTpl = normalizeTemplateId(m.tplId);
        state.templateId = targetTpl;
        setTemplateLayoutDim(targetTpl, chosenCols, chosenRows);
        state.templateLayoutModal = null;
        syncActiveCatalogDraft();
        savePrefs();
      }
      render();
      return;
    }
    if (act === 'close-tpl-layout-modal') {
      state.templateLayoutModal = null;
      render();
      return;
    }
    if (act === 'include-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        state.selectedIds[matched[i].id] = true;
      }
      syncActiveCatalogDraft();
      showModuleToast('✓ ' + matched.length + ' productos seleccionados');
      render();
      return;
    }
    if (act === 'exclude-all') {
      // Quita ÚNICAMENTE las partidas seleccionadas en el panel de categorías; NO borra las seleccionadas en la aplicación (pickedSkus)
      state.selectedIds = {};
      syncActiveCatalogDraft();
      const keptAppCount = Object.keys(state.pickedSkus || {}).filter(function (k) { return !!state.pickedSkus[k]; }).length;
      showModuleToast(keptAppCount > 0 ? ('Partidas de categorías quitadas · Se conservan ' + keptAppCount + ' de la aplicación') : 'Partidas de categorías quitadas');
      render();
      return;
    }
    if (act === 'toggle-item') {
      const id = el.getAttribute('data-id');
      if (!id) return;
      const found = getCatalogItemByIdFast(id);
      const skuU = found ? String(found.sku || '').toUpperCase() : String(id).toUpperCase();
      let nowSelected = false;
      if (state.selectedIds[id] || state.pickedSkus[skuU]) {
        delete state.selectedIds[id];
        delete state.pickedSkus[skuU];
        nowSelected = false;
      } else {
        state.selectedIds[id] = true;
        nowSelected = true;
      }
      syncActiveCatalogDraft();
      // Ronda 11 (M1): actualizar solo la tarjeta y contadores en el DOM sin reemplazar todo _mountedRoot.innerHTML
      if (el && el.classList && _mountedRoot && typeof _mountedRoot.querySelector === 'function') {
        const secTitle = _mountedRoot.querySelector('#ccatSec1Title');
        const bottomCnt = _mountedRoot.querySelector('#ccatBottomSummaryCount');
        const genBtn = _mountedRoot.querySelector('#ccatGenerateCatalogBtn');
        if (secTitle || bottomCnt || genBtn) {
          el.classList.toggle('is-included', nowSelected);
          el.classList.toggle('is-excluded', !nowSelected);
          const chk = el.querySelector ? el.querySelector('.ccat-photo-check') : null;
          if (chk) chk.textContent = nowSelected ? '✓' : '+';
          const incNow = getIncludedItems();
          const totalPieces = incNow.reduce(function (acc, x) { return acc + (Number(x.quoteQty) || 1); }, 0);
          if (secTitle) {
            const mCnt = Number(secTitle.getAttribute('data-matched')) || 0;
            const iCnt = Object.keys(state.pickedSkus).length;
            secTitle.setAttribute('data-inv', String(iCnt));
            secTitle.textContent = 'Filtros unificados y selección de productos (' + incNow.length + ' seleccionados · ' + mCnt + ' resultados' + (iCnt ? (' · ' + iCnt + ' de Inventario') : '') + ')';
          }
          if (bottomCnt) {
            bottomCnt.textContent = incNow.length + ' seleccionados' + (totalPieces !== incNow.length ? (' (' + totalPieces + ' pzas)') : '');
          }
          if (genBtn) {
            genBtn.textContent = state.editingCatalogId
              ? ('Guardar URL ' + state.editingCatalogId + ' (' + incNow.length + ') →')
              : ('Generar Catálogo (' + incNow.length + ') →');
          }
          const activeTabSpan = _mountedRoot.querySelector('.ccat-draft-tab.is-active > span');
          if (activeTabSpan) {
            const actDraft = (state.drafts || []).find(function (d) { return d && d.id === state.activeDraftId; });
            const baseTitle = actDraft ? (actDraft.clientTitle ? (actDraft.label + ' · ' + actDraft.clientTitle) : actDraft.label) : 'Plantilla';
            activeTabSpan.textContent = baseTitle + (incNow.length ? (' (' + incNow.length + ')') : '');
          }
          return;
        }
      }
      render();
      return;
    }
    if (act === 'show-more-live') {
      _liveRenderLimit += getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'go-step2') {
      const inc = getIncludedItems();
      if (!inc.length) {
        showModuleToast('Selecciona al menos 1 producto para generar el catálogo');
        return;
      }
      if (state.deliveryMode === 'url' && state.linkOpts.showSimilar && !(state.similarCount >= 1)) {
        showModuleToast('Elige cuántos productos similares mostrar (1, 2, 3 o 4)');
        return;
      }
      openResultModalForNewCatalog(false);
      render();
      return;
    }
    if (act === 'close-dup-confirm') {
      state.duplicateConfirmModal = null;
      render();
      return;
    }
    if (act === 'confirm-dup-open') {
      const prev = state.duplicateConfirmModal && state.duplicateConfirmModal.prev;
      const dupInc = state.duplicateConfirmModal && state.duplicateConfirmModal.inc;
      state.duplicateConfirmModal = null;
      if (prev) {
        const pTipo = prev.tipo || (state.deliveryMode === 'url' ? 'URL' : 'PDF');
        state.catalogId = prev.id;
        state.resultModal = {
          id: prev.id,
          tipo: pTipo,
          docName: prev.nombre || resolveActiveCatalogDocName(),
          clientTitle: prev.cliente || state.clientTitle,
          count: prev.productos || getIncludedItems().length,
          templateLabel: prev.plantilla || ((TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(state.templateId); }) || {}).short || ''),
          currentUrl: prev.url || (pTipo === 'URL' ? buildShareableClientCatalogUrl(null, prev.id) : ''),
          waUrl: prev.waUrl || (pTipo === 'URL' ? getCachedShortUrl(prev.id) : ''),
          pdfStatus: pTipo === 'PDF' ? 'building' : '',
          pdfBlob: null,
          pdfFileName: pTipo === 'PDF' ? (buildCatalogPdfFileBase() + '.pdf') : '',
          pdfPages: 0,
          pdfSizeKb: 0,
          reused: true
        };
        if (pTipo === 'PDF') {
          preparePdfForResultModal(prev.id, dupInc || getIncludedItems());
        }
      }
      render();
      return;
    }
    if (act === 'confirm-dup-regen') {
      openResultModalForNewCatalog(true);
      render();
      return;
    }
    if (act === 'cli-mode') {
      state.clientMode = el.getAttribute('data-mode') || 'none';
      state.clientMsg = '';
      state.clientResults = [];
      if (state.clientMode === 'none') { state.clientTitle = ''; state.clientPhone = ''; state.clientNote = ''; }
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'cli-search') { searchCatalogClients(); return; }
    if (act === 'cli-create') { createCatalogClient(); return; }
    if (act === 'cli-pick') {
      const c = (state.clientResults || [])[Number(el.getAttribute('data-idx'))];
      if (c) { applyChosenClient(c); syncActiveCatalogDraft(); render(); }
      return;
    }
    if (act === 'cli-clear') {
      state.clientTitle = ''; state.clientPhone = ''; state.clientNote = '';
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'open-hist') {
      openCatalogHistoryModal('');
      return;
    }
    if (act === 'hist-open-group' && state.histModal) {
      state.histModal.selectedGroupKey = el.getAttribute('data-group-key') || '';
      render();
      return;
    }
    if (act === 'hist-back-groups' && state.histModal) {
      state.histModal.selectedGroupKey = '';
      render();
      return;
    }
    if (act === 'close-hist') {
      state.histModal = null;
      render();
      return;
    }
    if (act === 'hist-copy') {
      const hid3 = el.getAttribute('data-id');
      const h3 = ((state.histModal && state.histModal.history) || []).find(function (x) { return x.id === hid3; });
      if (h3 && h3.url) {
        const lbl3 = h3.nombre || buildCatalogLinkDisplayName();
        const readyUrl = h3.waUrl || getCachedShortUrl(h3.id);
        if (readyUrl) {
          copyCatalogHyperlinkSafe(readyUrl, lbl3, '🔗 Enlace limpio copiado');
        } else {
          shortenCatalogUrlForWhatsApp(h3.url, h3.id, lbl3).then(function (masked) {
            copyCatalogHyperlinkSafe(masked || h3.url, lbl3, '🔗 Enlace limpio copiado');
          });
        }
      }
      return;
    }
    if (act === 'hist-edit-url') {
      const hid = el.getAttribute('data-id');
      const entry = ((state.histModal && state.histModal.history) || []).find(function (x) { return x.id === hid; });
      editExistingCatalogById(hid, entry);
      return;
    }
    if (act === 'hist-reply-send') {
      const hid = el.getAttribute('data-id');
      const entry = ((state.histModal && state.histModal.history) || []).find(function (x) { return x.id === hid; });
      if (entry) loadReplyIntoBuilder(entry, []);
      return;
    }
    if (act === 'hist-create-quote') {
      const hid = el.getAttribute('data-id');
      const entry = ((state.histModal && state.histModal.history) || []).find(function (x) { return x.id === hid; });
      if (!entry) return;
      const parsed = parseCatalogClientReply(entry.respuesta);
      if (!_ctx || typeof _ctx.createQuoteFromCatalogReply !== 'function') {
        showModuleToast('Cotizador no disponible en esta vista');
        return;
      }
      const res = _ctx.createQuoteFromCatalogReply({
        items: parsed.likedItems,
        clientName: parsed.clientName || entry.cliente || '',
        clientPhone: state.clientPhone || '',
        catalogId: entry.id,
        discountPct: Number(entry.discountPct) || 0,
        notes: parsed.clientComment || ''
      });
      if (!res || !res.ok) {
        showModuleToast((res && res.error) || 'No se pudo crear la cotización');
        return;
      }
      if (res.wasClamped) {
        showModuleToast('✓ Cotización lista · Candado de descuento aplicado (máx. ' + res.maxPct + '%)');
      } else {
        showModuleToast('✓ Cotización creada con ' + res.addedCount + ' partidas');
      }
      return;
    }
    if (act === 'hist-open-reply') {
      const hid = el.getAttribute('data-id');
      const entry = ((state.histModal && state.histModal.history) || []).find(function (x) { return x.id === hid; });
      if (!entry) return;
      const parsed = parseCatalogClientReply(entry.respuesta);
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
    if (act === 'close-reply') {
      state.replyModal = null;
      render();
      return;
    }
    if (act === 'reply-toggle-cmp' && state.replyModal) {
      const sku = el.getAttribute('data-sku') || '';
      if (sku) {
        if (state.replyModal.selectedCompareSkus[sku]) delete state.replyModal.selectedCompareSkus[sku];
        else state.replyModal.selectedCompareSkus[sku] = true;
        state.replyModal.draftMessage = buildReplyDraftMessage(
          state.replyModal.entry,
          state.replyModal.parsed,
          state.replyModal.selectedCompareSkus
        );
      }
      render();
      return;
    }
    if (act === 'reply-copy' && state.replyModal) {
      copyTextSafe(state.replyModal.draftMessage || '', '📋 Respuesta copiada');
      return;
    }
    if (act === 'reply-whatsapp' && state.replyModal) {
      const ph = String(state.clientPhone || '').replace(/\D+/g, '');
      const txt = state.replyModal.draftMessage || '';
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(txt), '_blank');
      }
      return;
    }
    if (act === 'reply-make-catalog' && state.replyModal) {
      const selSkus = Object.keys(state.replyModal.selectedCompareSkus || {}).filter(function (k) {
        return !!state.replyModal.selectedCompareSkus[k];
      });
      loadReplyIntoBuilder(state.replyModal.entry, selSkus);
      return;
    }
    if (act === 'close-result') {
      state.resultModal = null;
      render();
      return;
    }
    if (act === 'result-copy-url') {
      const cid = (state.resultModal && state.resultModal.id) || state.catalogId || '';
      const fullUrl = (state.resultModal && state.resultModal.currentUrl) || buildShareableClientCatalogUrl();
      const lbl = (state.resultModal && state.resultModal.docName) || buildCatalogLinkDisplayName();
      const ready = (state.resultModal && state.resultModal.waUrl) || getCachedShortUrl(cid);
      if (ready) {
        copyCatalogHyperlinkSafe(ready, lbl, '🔗 Enlace limpio copiado');
      } else {
        shortenCatalogUrlForWhatsApp(fullUrl, cid, lbl).then(function (masked) {
          if (masked && state.resultModal && state.resultModal.id === cid) state.resultModal.waUrl = masked;
          copyCatalogHyperlinkSafe(masked || fullUrl, lbl, '🔗 Enlace limpio copiado');
        });
      }
      return;
    }
    if (act === 'result-open-url') {
      const rm = state.resultModal;
      if (!rm) return;
      openCatalogViewer({
        kind: 'link',
        catalogId: rm.id || state.catalogId || '',
        url: rm.currentUrl || '',
        title: rm.docName || buildCatalogLinkDisplayName(),
        payloadObj: rm.payloadObj || null
      });
      return;
    }
    if (act === 'hist-open-url') {
      const cid = el.getAttribute('data-id') || '';
      const rows = (state.histModal && Array.isArray(state.histModal.rows)) ? state.histModal.rows : readLocalCatalogHistory();
      const found = rows.find(function (x) { return x && x.id === cid; })
        || readLocalCatalogHistory().find(function (x) { return x && x.id === cid; });
      openCatalogViewer({
        kind: 'link',
        catalogId: (found && found.id) || cid,
        url: (found && found.url) || '',
        title: (found && (found.nombre || found.id)) || cid,
        payloadObj: (found && found.payload) || null
      });
      return;
    }
    if (act === 'result-download-pdf') {
      downloadRealCatalogPdf({ shareWhatsApp: false });
      return;
    }
    if (act === 'result-view-pdf') {
      if (!viewReadyCatalogPdf()) {
        downloadRealCatalogPdf({ shareWhatsApp: false });
      }
      return;
    }
    if (act === 'result-send-pdf') {
      const phoneEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatResultPhone') : null;
      const ph = String((phoneEl && phoneEl.value) || state.clientPhone || '').replace(/\D+/g, '');
      const docLbl = (state.resultModal && state.resultModal.docName) || buildCatalogPdfFileBase();
      const msg = '*' + docLbl + '* (' + getIncludedItems().length + ' productos).';
      downloadRealCatalogPdf({ shareWhatsApp: true, phone: ph, docLabel: docLbl, message: msg });
      return;
    }
    if (act === 'result-send') {
      const phoneEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatResultPhone') : null;
      const ph = String((phoneEl && phoneEl.value) || state.clientPhone || '').replace(/\D+/g, '');
      const cid = (state.resultModal && state.resultModal.id) || state.catalogId || '';
      const fullUrl = (state.resultModal && state.resultModal.currentUrl) || buildShareableClientCatalogUrl();
      const lbl = (state.resultModal && state.resultModal.docName) || buildCatalogLinkDisplayName();
      const openWaWith = function (cleanLink) {
        const msg = '*' + lbl + '*\n' + cleanLink;
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(msg), '_blank');
        }
      };
      const ready = (state.resultModal && state.resultModal.waUrl) || getCachedShortUrl(cid);
      if (ready) {
        openWaWith(ready);
      } else {
        shortenCatalogUrlForWhatsApp(fullUrl, cid, lbl).then(function (masked) {
          if (masked && state.resultModal && state.resultModal.id === cid) state.resultModal.waUrl = masked;
          openWaWith(masked || fullUrl);
        });
      }
      return;
    }
    if (act === 'retry-register-catalog') {
      openResultModalForNewCatalog(true);
      render();
      return;
    }
    if (act === 'open-zoom') {
      openZoomForSku(el.getAttribute('data-sku'));
      return;
    }
    if (act === 'close-zoom') {
      state.zoomModal = null;
      render();
      return;
    }
    if (act === 'close-overlay-bg') {
      state.zoomModal = null;
      state.templatePreviewId = '';
      state.templateLayoutModal = null;
      render();
      return;
    }
  }
