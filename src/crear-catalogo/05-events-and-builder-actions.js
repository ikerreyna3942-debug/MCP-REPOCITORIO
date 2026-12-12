  function render() {
    if (!_mountedRoot) return;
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

  function bindEvents() {
    if (!_mountedRoot) return;

    // Inputs de texto y selectores unificados
    if (_mountedRoot.querySelector) {
      const freeInp = _mountedRoot.querySelector('#ccatFreeSearchInput');
      if (freeInp && freeInp.addEventListener) {
        freeInp.addEventListener('input', function (ev) {
          state.liveSearchDraft = ev.target.value || '';
          rerenderPreservingInput('ccatFreeSearchInput');
        });
        freeInp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            const val = String(state.liveSearchDraft || '').trim();
            if (val && state.searchTerms.indexOf(val) === -1) state.searchTerms.push(val);
            state.liveSearchDraft = '';
            rerenderPreservingInput('ccatFreeSearchInput');
          }
        });
      }

      bindInputPreserveFocus('ccatDescSearchInput', function (val) {
        state.descQuery = val || '';
        rerenderPreservingInput('ccatDescSearchInput');
      });
      bindInputPreserveFocus('ccatDocNameInput', function (val) {
        state.docName = val;
        savePrefs();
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
        savePrefs();
        rerenderPreservingInput('ccatDiscountPctInput');
      });
      bindInputPreserveFocus('ccatReplyDraftText', function (val) {
        if (state.replyModal) state.replyModal.draftMessage = val || '';
      });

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
      const introChk = _mountedRoot.querySelector('#ccatIntroPagesCheck');
      if (introChk && introChk.addEventListener) {
        introChk.addEventListener('change', function (ev) {
          state.includeIntroLogoPages = !!ev.target.checked;
          savePrefs();
          render();
        });
      }
    }

    if (_mountedRoot.querySelectorAll) {
      const noteInputs = _mountedRoot.querySelectorAll('[data-ccat-partida-note]');
      for (let i = 0; i < noteInputs.length; i++) {
        noteInputs[i].addEventListener('input', function (ev) {
          const pid = ev.target.getAttribute('data-ccat-partida-note');
          if (pid) setPartidaNote(pid, ev.target.value || '');
        });
      }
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
          if (k) {
            state.linkOpts[k] = !!ev.target.checked;
            savePrefs();
            render();
          }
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
    const it = state.allItems.find(function (x) { return x.sku === sku; });
    if (!it) return;
    state.zoomModal = {
      sku: it.sku,
      scale: 1,
      img: it.image,
      title: it.name,
      sub: [it.model !== '—' ? ('Modelo: ' + it.model) : '', it.measures, it.fabric].filter(Boolean).join(' · '),
      price: state.fields.precio ? formatItemPrice(it) : ''
    };
    if (_ctx && typeof _ctx.onBackStatePush === 'function') _ctx.onBackStatePush('ccat_zoom');
    render();
  }

  function resetAllCatalogFormForNew() {
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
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
  }

  function applyPayloadToBuilder(payload, fallbackEntry) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    const entry = fallbackEntry || {};
    const cid = String(p.cid || entry.id || '').trim();
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.editingCatalogId = cid;
    state.replyingToEntry = null;
    state.deliveryMode = 'url';
    state.docName = String(p.dn || entry.nombre || '').trim();
    state.clientTitle = String(p.ct || entry.cliente || '').trim();
    state.clientNote = String(p.cn || '').trim();
    state.clientMode = state.clientTitle ? 'search' : 'none';
    if (p.tp && TEMPLATE_OPTIONS.some(function (t) { return t.id === p.tp; })) state.templateId = p.tp;
    if (p.sm) state.sortMode = p.sm;
    if (p.pf) state.priceFormat = p.pf;
    if (p.dp !== undefined) state.discountPct = Math.min(getActiveMaxDiscountPct(), Math.max(0, Number(p.dp) || 0));
    if (p.qm) state.qtyMode = p.qm;
    if (p.bp !== undefined) state.includeIntroLogoPages = Boolean(p.bp);
    if (Array.isArray(p.f)) {
      FIELD_OPTIONS.forEach(function (fo) { state.fields[fo.key] = p.f.indexOf(fo.key) !== -1; });
    }
    if (Array.isArray(p.lo)) {
      LINK_OPTION_META.forEach(function (lo) { state.linkOpts[lo.key] = p.lo.indexOf(lo.key) !== -1; });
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
          state.pickedSkus[sk] = true;
          state.partidasMeta[it.id] = { qty: skuQtyNote[sk].qty, note: skuQtyNote[sk].note, source: 'catalogo' };
        } else {
          state.excludedIds[it.id] = true;
        }
      });
    }
    state.histModal = null;
    state.replyModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    showModuleToast('✏️ Editando URL ' + (cid || '') + ' (' + getIncludedItems().length + ' partidas)');
    render();
  }

  function loadReplyIntoBuilder(entry, extraSkus) {
    if (!entry) return;
    const parsed = parseCatalogClientReply(entry.respuesta || '');
    const keepMap = {};
    (parsed.likedItems || []).forEach(function (li) {
      const sk = String(li.sku || '').trim().toUpperCase();
      if (sk) keepMap[sk] = { qty: Math.max(1, Number(li.qty) || 1), source: 'cliente' };
    });
    (extraSkus || []).forEach(function (skRaw) {
      const sk = String(skRaw || '').trim().toUpperCase();
      if (sk && !keepMap[sk]) keepMap[sk] = { qty: 1, source: 'catalogo' };
    });
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.editingCatalogId = '';
    state.replyingToEntry = entry;
    state.deliveryMode = 'url';
    const cliName = parsed.clientName || entry.cliente || '';
    state.clientTitle = cliName;
    state.clientMode = cliName ? 'search' : 'none';
    state.docName = 'Propuesta ' + (cliName || entry.nombre || 'Cliente');
    const hasKeep = Object.keys(keepMap).length > 0;
    state.allItems.forEach(function (it) {
      const sk = String(it.sku || '').toUpperCase();
      if (keepMap[sk]) {
        state.pickedSkus[sk] = true;
        state.partidasMeta[it.id] = { qty: keepMap[sk].qty, note: '', source: keepMap[sk].source };
      } else if (hasKeep) {
        state.excludedIds[it.id] = true;
      }
    });
    state.replyModal = null;
    state.histModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    showModuleToast('💬 Productos del cliente cargados — agrega nuevas partidas y genera el enlace');
    render();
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
    if (act === 'cancel-edit-url') {
      state.editingCatalogId = '';
      showModuleToast('Modo edición cerrado · se generará un catálogo nuevo');
      render();
      return;
    }
    if (act === 'cancel-reply-mode') {
      state.replyingToEntry = null;
      render();
      return;
    }
    if (act === 'toggle-filters-drawer') {
      state.filtersExpanded = !state.filtersExpanded;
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
      state.availabilityFilter = 'all';
      state.minStockQty = 1;
      state.activeMainCat = 'ALL';
      state.selectedSubs = [];
      state.descQuery = '';
      state.selectedDescTraits = [];
      state.excludedIds = {};
      state.pickedSkus = {};
      state.partidasMeta = {};
      state.editingCatalogId = '';
      state.replyingToEntry = null;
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
        state.fields[f.key] = (f.key === 'precio' || f.key === 'modelo');
      });
      savePrefs();
      render();
      return;
    }
    if (act === 'set-template') {
      const tpl = el.getAttribute('data-tpl');
      if (TEMPLATE_OPTIONS.some(function (t) { return t.id === tpl; })) {
        state.templateId = tpl;
        savePrefs();
        render();
      }
      return;
    }
    if (act === 'preview-template-ref') {
      state.templatePreviewId = el.getAttribute('data-tpl') || 'recuadro';
      render();
      return;
    }
    if (act === 'close-tpl-preview') {
      state.templatePreviewId = '';
      render();
      return;
    }
    if (act === 'choose-previewed-tpl') {
      const tpl = el.getAttribute('data-tpl');
      if (tpl) state.templateId = tpl;
      state.templatePreviewId = '';
      savePrefs();
      render();
      return;
    }
    if (act === 'include-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        delete state.excludedIds[matched[i].id];
      }
      showModuleToast('✓ Todas las partidas seleccionadas (' + matched.length + ')');
      render();
      return;
    }
    if (act === 'exclude-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        state.excludedIds[matched[i].id] = true;
      }
      state.allItems.forEach(function (it) {
        if (state.pickedSkus[String(it.sku).toUpperCase()]) state.excludedIds[it.id] = true;
      });
      state.pickedSkus = {};
      showModuleToast('Partidas vaciadas');
      render();
      return;
    }
    if (act === 'toggle-item') {
      const id = el.getAttribute('data-id');
      if (!id) return;
      if (state.excludedIds[id]) {
        delete state.excludedIds[id];
      } else {
        state.excludedIds[id] = true;
      }
      render();
      return;
    }
    if (act === 'partida-inc') {
      const id = el.getAttribute('data-id');
      if (id) {
        delete state.excludedIds[id];
        setPartidaQty(id, getPartidaQty(id) + 1);
      }
      render();
      return;
    }
    if (act === 'partida-dec') {
      const id = el.getAttribute('data-id');
      if (id) {
        const cur = getPartidaQty(id);
        if (cur <= 1) state.excludedIds[id] = true;
        else setPartidaQty(id, cur - 1);
      }
      render();
      return;
    }
    if (act === 'partida-remove') {
      const id = el.getAttribute('data-id');
      if (id) {
        state.excludedIds[id] = true;
        const found = state.allItems.find(function (x) { return x.id === id; });
        if (found) delete state.pickedSkus[String(found.sku).toUpperCase()];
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
          docName: prev.nombre || state.docName,
          clientTitle: prev.cliente || state.clientTitle,
          count: prev.productos || getIncludedItems().length,
          templateLabel: prev.plantilla || ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || ''),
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
      render();
      return;
    }
    if (act === 'cli-search') { searchCatalogClients(); return; }
    if (act === 'cli-create') { createCatalogClient(); return; }
    if (act === 'cli-pick') {
      const c = (state.clientResults || [])[Number(el.getAttribute('data-idx'))];
      if (c) { applyChosenClient(c); render(); }
      return;
    }
    if (act === 'cli-clear') {
      state.clientTitle = ''; state.clientPhone = ''; state.clientNote = '';
      render();
      return;
    }
    if (act === 'open-hist') {
      state.histModal = { history: mergeCatalogHistory([]) };
      markRepliesSeen(state.catReplies);
      render();
      if (_ctx && typeof _ctx.catalogApi === 'function') {
        _ctx.catalogApi('list', { mine: true }).then(function (res) {
          if (!state.histModal) return;
          if (!res || !res.ok) {
            reportCatalogError('CATALOGO_HIST_LIST_ERROR', (res && res.error) || 'No se pudo cargar historial de catálogos');
            return;
          }
          state.histModal.history = mergeCatalogHistory(res.items);
          markRepliesSeen(state.histModal.history);
          render();
        }).catch(function (err) {
          reportCatalogError('CATALOGO_HIST_LIST_EXCEPTION', (err && err.message) || String(err));
        });
      }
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
      const docLbl = (state.resultModal && state.resultModal.docName) || buildCatalogPdfFileBase().replace(/[-_]+/g, ' ');
      const msg = '*' + docLbl + '* (' + getIncludedItems().length + ' partidas).';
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
    if (act === 'open-zoom') {
      openZoomForSku(el.getAttribute('data-sku'));
      return;
    }
    if (act === 'zoom-in' && state.zoomModal) {
      state.zoomModal.scale = Math.min(2.6, Number((state.zoomModal.scale + 0.4).toFixed(2)));
      render();
      return;
    }
    if (act === 'zoom-out' && state.zoomModal) {
      state.zoomModal.scale = Math.max(1, Number((state.zoomModal.scale - 0.4).toFixed(2)));
      render();
      return;
    }
    if (act === 'zoom-reset' && state.zoomModal) {
      state.zoomModal.scale = 1;
      render();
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
      render();
      return;
    }
  }
