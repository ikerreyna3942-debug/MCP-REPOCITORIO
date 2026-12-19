    // =========================================================================
    // NAVEGACIÓN DIRECTA A ALTA DE FOTOS
    // =========================================================================
    window.openFotosAppFromCotizador = function () {
        if (!isFotosAppOwner()) return;
        try {
            if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('creata_private_fotos_manual_lock');
        } catch (eLock) {}
        try { if (typeof window.closeUploadPhotoModal === 'function') window.closeUploadPhotoModal(); } catch (eM1) {}
        try { if (typeof closeProductDetail === 'function') closeProductDetail(); } catch (eM2) {}
        try { if (typeof closeCartModal === 'function') closeCartModal(); } catch (eM3) {}
        let isEmbed = false;
        try {
            const sp = new URLSearchParams((window.location && window.location.search) || '');
            isEmbed = sp.get('embed') === '1' || (typeof window !== 'undefined' && window.parent && window.parent !== window);
        } catch (e) {}
        try {
            if (isEmbed && window.parent && window.parent !== window && typeof window.parent.creataShellSwitch === 'function') {
                if (window.parent.creataShellSwitch('fotos', './fotos-productos.html?embed=1')) return;
            }
        } catch (eShell) {}
        window.location.href = isEmbed ? './fotos-productos.html?embed=1' : './fotos-productos.html';
    };

    // =========================================================================
    // NAVEGACIÓN BOTÓN ATRÁS DEL TELÉFONO (popstate / History API)
    // =========================================================================
    let _invBackNav = null;
    let _invPrevSearchNonEmpty = false;

    function notifyInvBackStatePush(reason) {
        try {
            if (_invBackNav && typeof _invBackNav.syncDepthOnUserAction === 'function') {
                _invBackNav.syncDepthOnUserAction(reason || 'inv_action');
            }
        } catch (e) {}
    }

    function isModalOpenById(id) {
        const el = document.getElementById(id);
        return Boolean(el && el.classList.contains('open'));
    }

    function isElVisibleById(id) {
        const el = document.getElementById(id);
        return Boolean(el && !el.classList.contains('hidden'));
    }

    function isMandatoryAuthGateActive() {
        if (!isModalOpenById('authModal')) return false;
        const loginVisible = isElVisibleById('authStepLogin');
        const newKeyVisible = isElVisibleById('authStepNewKey');
        if ((loginVisible || newKeyVisible) && (!activeAdvisorSession || activeAdvisorSession.mustChangeKey)) {
            return true;
        }
        return false;
    }

    function isOptionalAuthModalActive() {
        if (!isModalOpenById('authModal')) return false;
        if (isElVisibleById('authStepBranch')) return true;
        if (isElVisibleById('authStepLogin') && activeAdvisorSession && !activeAdvisorSession.mustChangeKey) {
            return true;
        }
        return false;
    }

    function hasDomSegOverlayOpen() {
        const ids = ['seg_previewModal', 'seg_modalCerrarCotizacion', 'seg_modalKevinAudit'];
        for (let i = 0; i < ids.length; i++) {
            const el = document.getElementById(ids[i]);
            if (el && !el.classList.contains('cm-hidden')) return true;
        }
        return false;
    }

    function hasDomHistOverlayOpen() {
        const ids = ['hist_photoPreviewModal', 'hist_quoteInspectModal'];
        for (let i = 0; i < ids.length; i++) {
            const el = document.getElementById(ids[i]);
            if (el && !el.classList.contains('cm-hidden')) return true;
        }
        return false;
    }

    function initInventarioBackNav() {
        if (_invBackNav) return _invBackNav;
        if (typeof window.createCreataBackNavController !== 'function') return null;

        _invBackNav = window.createCreataBackNavController({
            appId: 'inventario',
            toastId: 'creataBackNavToast',
            maxDepth: 12,
            exitGuardMs: 2500,
            exitMessage: 'Presiona Atrás otra vez para salir',
            isEnabled: function () {
                return !isMandatoryAuthGateActive();
            },
            steps: [
                // Priority 0: Mandatory Auth Gate — never bypass or leak Escape
                {
                    id: 'auth_gate_locked',
                    isActive: function () { return isMandatoryAuthGateActive(); },
                    undo: function () { return { handled: true, blocked: true, toast: '' }; },
                    escapeAllowed: true
                },
                // Priority 0a2: Product Video Modal (z-index: 96)
                {
                    id: 'product_video_modal',
                    isActive: function () { return isModalOpenById('productVideoModal'); },
                    undo: function () { if (typeof window.closeProductVideoModal === 'function') window.closeProductVideoModal(); },
                    escapeAllowed: true
                },
                // Priority 0b: Visual Photo Lightbox (z-index: 95)
                {
                    id: 'visual_photo_lightbox',
                    isActive: function () { return isModalOpenById('visualPhotoLightboxModal'); },
                    undo: function () { window.closeVisualPhotoLightbox(); },
                    escapeAllowed: true
                },
                // Priority 0c: Visual Photo Picker Modal (z-index: 90)
                {
                    id: 'visual_photo_picker',
                    isActive: function () { return isModalOpenById('visualPhotoPickerModal'); },
                    undo: function () { window.closeVisualPhotoPicker(); },
                    escapeAllowed: true
                },
                // Priority 0c: Shared In-App Catalog Viewer Modal (Link + PDF, z-index: 120)
                {
                    id: 'shared_catalog_viewer_modal',
                    isActive: function () {
                        return Boolean(
                            window.CreataCrearCatalogoModule &&
                            typeof window.CreataCrearCatalogoModule.isCatalogViewerOpen === 'function' &&
                            window.CreataCrearCatalogoModule.isCatalogViewerOpen()
                        );
                    },
                    undo: function () {
                        if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.closeCatalogViewer === 'function') {
                            window.CreataCrearCatalogoModule.closeCatalogViewer();
                        }
                    },
                    escapeAllowed: true
                },
                // Priority 1: Barcode/QR Scanner Modal (z-index: 90)
                {
                    id: 'scan_modal',
                    isActive: function () { return isModalOpenById('scanModal'); },
                    undo: function () { window.closeBarcodeScanner(); },
                    escapeAllowed: true
                },
                // Priority 1b: Informative Price Calculator Modal (z-index: 91)
                {
                    id: 'price_calculator_modal',
                    isActive: function () { return isModalOpenById('priceCalculatorModal'); },
                    undo: function () { window.closePriceCalculatorModal(); },
                    escapeAllowed: true
                },
                // Priority 1c: Coming Soon Catalog Modal
                {
                    id: 'coming_soon_catalog_modal',
                    isActive: function () { return isModalOpenById('comingSoonCatalogModal'); },
                    undo: function () { window.closeComingSoonCatalogModal(); },
                    escapeAllowed: true
                },
                // Priority 2: Install App Modal (z-index: 88)
                {
                    id: 'install_modal',
                    isActive: function () { return isModalOpenById('installAppModal'); },
                    undo: function () { window.closeInstallAppModal(); },
                    escapeAllowed: true
                },
                // Priority 2a: Out-of-Stock Demand Request Modal (z-index: 92)
                {
                    id: 'out_of_stock_request_modal',
                    isActive: function () { return isModalOpenById('outOfStockRequestModal'); },
                    undo: function () { window.closeOutOfStockRequestModal(); },
                    escapeAllowed: true
                },
                // Priority 2a-bis: Purchase Suggestion Modal (z-index: 93)
                {
                    id: 'purchase_suggestion_modal',
                    isActive: function () { return isModalOpenById('purchaseSuggestionModal'); },
                    undo: function () { window.closePurchaseSuggestionModal(); },
                    escapeAllowed: true
                },
                // Priority 2a-ter: Initial Question Modal (z-index: 94)
                {
                    id: 'initial_question_modal',
                    isActive: function () { return isModalOpenById('initialQuestionModal'); },
                    undo: function () { window.closeInitialQuestionModal(); },
                    escapeAllowed: true
                },
                // Priority 2a-quater: Notifications Center Modal (z-index: 92)
                {
                    id: 'inv_notifications_modal',
                    isActive: function () { return isModalOpenById('invNotificationsModal'); },
                    undo: function () { window.closeInvNotificationsModal(); },
                    escapeAllowed: true
                },
                // Priority 2b: Settings Modal (z-index: 86)
                {
                    id: 'settings_modal',
                    isActive: function () { return isModalOpenById('settingsModal'); },
                    undo: function () { window.closeSettingsModal(); },
                    escapeAllowed: true
                },
                // Priority 3: Auth Branch Selector or Optional Reauth (z-index: 85)
                {
                    id: 'auth_branch_or_reauth',
                    isActive: function () { return isOptionalAuthModalActive(); },
                    undo: function () {
                        if (isElVisibleById('authStepBranch')) {
                            window.cancelBranchSelection();
                            return;
                        }
                        pendingQuoteRetrySendToErp = null;
                        const m = document.getElementById('authModal');
                        if (m) m.classList.remove('open');
                    },
                    escapeAllowed: true
                },
                // Priority 4: Upload Photo Model Dropdown (z-index: 82)
                {
                    id: 'upload_photo_dropdown',
                    isActive: function () {
                        return isModalOpenById('uploadPhotoModal') && isElVisibleById('uploadPhotoModelDropdown');
                    },
                    undo: function () {
                        const dd = document.getElementById('uploadPhotoModelDropdown');
                        if (dd) dd.classList.add('hidden');
                    },
                    escapeAllowed: true
                },
                // Priority 5: Upload Photo Modal (z-index: 82) — preserves in-flight upload lock
                {
                    id: 'upload_photo_modal',
                    isActive: function () { return isModalOpenById('uploadPhotoModal'); },
                    undo: function () {
                        if (managerPhotoUploadInFlight) {
                            return { handled: true, blocked: true, toast: 'Subida en curso...' };
                        }
                        window.closeUploadPhotoModal();
                    },
                    escapeAllowed: true
                },
                // Priority 6: Seguimiento In-App Overlays (z-index: 80)
                {
                    id: 'seg_overlay',
                    isActive: function () {
                        if (activeInAppModule !== 'seguimiento') return false;
                        if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.hasActiveOverlay === 'function') {
                            return window.CreataSeguimientoModule.hasActiveOverlay();
                        }
                        return hasDomSegOverlayOpen();
                    },
                    undo: function (ctx) {
                        if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.handleBackAction === 'function') {
                            return window.CreataSeguimientoModule.handleBackAction({ phase: 'overlay', source: ctx && ctx.source });
                        }
                        return false;
                    },
                    escapeAllowed: true
                },
                // Priority 7: Historial In-App Overlays (z-index: 80)
                {
                    id: 'hist_overlay',
                    isActive: function () {
                        if (activeInAppModule !== 'historial') return false;
                        if (window.CreataHistorialModule && typeof window.CreataHistorialModule.hasActiveOverlay === 'function') {
                            return window.CreataHistorialModule.hasActiveOverlay();
                        }
                        return hasDomHistOverlayOpen();
                    },
                    undo: function (ctx) {
                        if (window.CreataHistorialModule && typeof window.CreataHistorialModule.handleBackAction === 'function') {
                            return window.CreataHistorialModule.handleBackAction({ phase: 'overlay', source: ctx && ctx.source });
                        }
                        return false;
                    },
                    escapeAllowed: true
                },
                // Priority 8: Quote Accepted Confirmation Modal (z-index: 75)
                {
                    id: 'quote_accepted_modal',
                    isActive: function () { return isModalOpenById('quoteAcceptedModal'); },
                    undo: function () { window.acceptGeneratedQuoteAndReset(); },
                    escapeAllowed: true
                },
                // Priority 8b: Quote Generated PDFs Modal (z-index: 72) — unwinds before #cartModal
                {
                    id: 'quote_generated_pdfs_modal',
                    isActive: function () { return isModalOpenById('quoteGeneratedPdfsModal'); },
                    undo: function () { window.closeQuoteGeneratedPdfsModal(); },
                    escapeAllowed: true
                },
                // Priority 8c: Catalog Gear Sort & Filter Modal (z-index: 68)
                {
                    id: 'catalog_filter_modal',
                    isActive: function () { return isModalOpenById('catalogFilterModal'); },
                    undo: function () { window.closeCatalogFilterModal(); },
                    escapeAllowed: true
                },
                // Priority 9: Floating Action Button Menu (z-index: 40)
                {
                    id: 'fab_menu',
                    isActive: function () {
                        const root = document.getElementById('invFabRoot');
                        return Boolean(invFabIsOpen || (root && root.classList.contains('is-open')));
                    },
                    undo: function () { window.closeFabMenu(); },
                    escapeAllowed: true
                },
                // Priority 10: Cart Modal -> New ERP Client Inline Form (z-index: 60)
                {
                    id: 'cart_new_client_form',
                    isActive: function () {
                        return isModalOpenById('cartModal') && isElVisibleById('quoteNewErpClientPanel');
                    },
                    undo: function () { window.toggleNewErpClientForm(false); },
                    escapeAllowed: true
                },
                // Priority 11: Cart Modal (z-index: 60)
                {
                    id: 'cart_modal',
                    isActive: function () { return isModalOpenById('cartModal'); },
                    undo: function () { window.closeCartModal(); },
                    escapeAllowed: true
                },
                // Priority 12a: Product Detail -> Related In-Stock Panel
                {
                    id: 'detail_related_stock',
                    isActive: function () {
                        return isModalOpenById('productDetailModal') &&
                            Boolean(relatedStockExpanded || isElVisibleById('detRelatedStockPanel'));
                    },
                    undo: function () {
                        if (relatedStockRefItem && relatedStockExpanded && typeof window.toggleRelatedInStockProducts === 'function') {
                            window.toggleRelatedInStockProducts();
                            return;
                        }
                        relatedStockExpanded = false;
                        const panel = document.getElementById('detRelatedStockPanel');
                        if (panel) panel.classList.add('hidden');
                    },
                    escapeAllowed: true
                },
                // Priority 12b: Product Detail -> Single Variant Back to Group Variants / Fabric Modules
                {
                    id: 'detail_back_to_variants',
                    isActive: function () {
                        return isModalOpenById('productDetailModal') &&
                            isElVisibleById('detSingleStep') &&
                            isElVisibleById('detGroupCrumb') &&
                            Boolean(currentGroup && Array.isArray(currentGroup.items) && currentGroup.items.length > 1);
                    },
                    undo: function () { window.backToCurrentGroupVariants(); },
                    escapeAllowed: true,
                    toast: 'Volviendo a módulos'
                },
                // Priority 12b2: Click 3 (Modules of Selected Color) -> Click 2 (Colors / Fabrics)
                {
                    id: 'fabric_back_to_colors',
                    isActive: function () {
                        return isModalOpenById('productDetailModal') &&
                            isElVisibleById('detVariantsStep') &&
                            Boolean(currentGroup && currentGroupFabricKey);
                    },
                    undo: function () { window.backToCurrentGroupVariants(); },
                    escapeAllowed: true,
                    toast: 'Volviendo a colores / telas'
                },
                // Priority 12b3: Bed Group Step 2 / Auto-Skipped Step 3 -> Step 1 (Sizes)
                {
                    id: 'bed_size_back_to_sizes',
                    isActive: function () {
                        return isModalOpenById('productDetailModal') &&
                            isElVisibleById('detVariantsStep') &&
                            Boolean(currentGroup && !currentGroupFabricKey && currentGroupBedSizeKey);
                    },
                    undo: function () { window.backToCurrentGroupVariants(); },
                    escapeAllowed: true,
                    toast: 'Volviendo a tamaños'
                },
                // Priority 12c: Product Detail Modal Close
                {
                    id: 'product_detail_modal',
                    isActive: function () { return isModalOpenById('productDetailModal'); },
                    undo: function () { window.closeProductDetail(); },
                    escapeAllowed: true
                },
                // Priority 14: Seguimiento Module View Unwind (search -> filters -> close module)
                {
                    id: 'seg_view',
                    isActive: function () { return activeInAppModule === 'seguimiento'; },
                    depthWeight: function () {
                        if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.getBackDepthWeight === 'function') {
                            return window.CreataSeguimientoModule.getBackDepthWeight();
                        }
                        return 1;
                    },
                    undo: function (ctx) {
                        if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.handleBackAction === 'function') {
                            return window.CreataSeguimientoModule.handleBackAction({ phase: 'view', source: ctx && ctx.source });
                        }
                        window.closeInAppModules();
                        return { handled: true, toast: 'Volviendo al inventario' };
                    },
                    escapeAllowed: false
                },
                // Priority 15: Historial Module View Unwind (search -> filters -> tab -> close module)
                {
                    id: 'hist_view',
                    isActive: function () { return activeInAppModule === 'historial'; },
                    depthWeight: function () {
                        if (window.CreataHistorialModule && typeof window.CreataHistorialModule.getBackDepthWeight === 'function') {
                            return window.CreataHistorialModule.getBackDepthWeight();
                        }
                        return 1;
                    },
                    undo: function (ctx) {
                        if (window.CreataHistorialModule && typeof window.CreataHistorialModule.handleBackAction === 'function') {
                            return window.CreataHistorialModule.handleBackAction({ phase: 'view', source: ctx && ctx.source });
                        }
                        window.closeInAppModules();
                        return { handled: true, toast: 'Volviendo al inventario' };
                    },
                    escapeAllowed: false
                },
                // Priority 15b: Crear Catálogo Module View Unwind (generated -> questions -> close module)
                {
                    id: 'crear_catalogo_view',
                    isActive: function () { return activeInAppModule === 'crear_catalogo'; },
                    depthWeight: function () {
                        if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.getBackDepthWeight === 'function') {
                            return window.CreataCrearCatalogoModule.getBackDepthWeight();
                        }
                        return 1;
                    },
                    undo: function (ctx) {
                        if (window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.handleBackAction === 'function') {
                            return window.CreataCrearCatalogoModule.handleBackAction({ phase: 'view', source: ctx && ctx.source });
                        }
                        window.closeInAppModules();
                        return { handled: true, toast: 'Volviendo al inventario' };
                    },
                    escapeAllowed: false
                },
                // Priority 16a: Home View Search
                {
                    id: 'inv_search',
                    isActive: function () {
                        if (activeInAppModule !== 'home') return false;
                        const inp = document.getElementById('invSearchInput');
                        return Boolean(inp && cleanStr(inp.value));
                    },
                    undo: function () { window.clearInvSearch(); },
                    escapeAllowed: false,
                    toast: 'Búsqueda limpiada'
                },
                // Priority 16a2: Home View Gear Sort / Finish / Size Filters
                {
                    id: 'inv_adv_filters',
                    isActive: function () {
                        return activeInAppModule === 'home' &&
                            typeof hasNonCategoryAdvancedFiltersOrSort === 'function' &&
                            hasNonCategoryAdvancedFiltersOrSort();
                    },
                    undo: function () {
                        if (typeof clearNonCategoryAdvancedFiltersAndSort === 'function') {
                            clearNonCategoryAdvancedFiltersAndSort();
                        }
                    },
                    escapeAllowed: false,
                    toast: 'Filtros restablecidos'
                },
                // Priority 16b: Home View Subcategory Filter
                {
                    id: 'inv_subcategory',
                    isActive: function () {
                        return activeInAppModule === 'home' && Boolean(activeSubCategory && activeSubCategory !== 'ALL');
                    },
                    undo: function () { window.setInvSubCategory('ALL'); },
                    escapeAllowed: false,
                    toast: 'Subcategoría: Todas'
                },
                // Priority 16c: Home View Category Filter
                {
                    id: 'inv_category',
                    isActive: function () {
                        return activeInAppModule === 'home' && Boolean(activeCategory && activeCategory !== 'ALL');
                    },
                    undo: function () { window.setInvCategory('ALL'); },
                    escapeAllowed: false,
                    toast: 'Categoría: Todas'
                }
                // Priority 17: Clean-root 2.5s double-back exit guard handled automatically by creata-back-nav.js
            ]
        });

        _invBackNav.init();
        window.__CREATA_INV_BACK_NAV__ = _invBackNav;
        return _invBackNav;
    }

    window.handleInventarioBackAction = function (opts) {
        const o = opts && typeof opts === 'object' ? opts : {};
        if (_invBackNav) {
            if (o.source === 'escape') {
                return _invBackNav.handleEscape();
            }
            return _invBackNav.stepBackOnce(o);
        }
        return { handled: false, blocked: false, stepId: null, toast: '', source: o.source || 'manual' };
    };

    function applyRealtimePhotoUpdateInCotizador(skuRaw, rawPhotoUrl, rawFileId) {
        const targetSku = cleanStr(skuRaw).toUpperCase();
        if (!targetSku) return false;
        const it = bySkuMap.get(targetSku);
        if (!it) return false;

        const cleanNewUrl = cleanStr(rawPhotoUrl);
        // Ignorar blob: efímeros de otra ventana porque el canvas protegido usa crossOrigin=anonymous;
        // milisegundos después llega data:image/ o https://drive.google.com/... permanente.
        if (cleanNewUrl.indexOf('blob:') === 0) return false;

        const prevFid = extractDriveFileId(it.f);
        const prevRev = extractDrivePhotoRev(it.f);
        const newFid = cleanStr(rawFileId) || extractDriveFileId(cleanNewUrl);
        const newRev = extractDrivePhotoRev(cleanNewUrl);
        if (newFid) {
            failedDrivePhotoIds.delete(newFid);
        }
        if (typeof invalidateOptFitCacheForPhoto === 'function') {
            if (prevFid) invalidateOptFitCacheForPhoto(prevFid, prevRev);
            if (newFid) invalidateOptFitCacheForPhoto(newFid, newRev);
        }

        it.f = cleanNewUrl;
        it._hasPhoto = photoUrlForItem(it) ? 1 : 0;

        const singleGrp = singleBySkuMap.get(targetSku);
        if (singleGrp) {
            singleGrp._hasPhoto = it._hasPhoto;
        }
        const grp = it._groupKey ? groupsByKey.get(it._groupKey) : null;
        if (grp && Array.isArray(grp.items)) {
            grp._hasPhoto = (getGroupVisualCoverPhotoUrl(grp.key) || firstPhotoItem(grp.items)) ? 1 : 0;
        }

        const inp = document.getElementById('invSearchInput');
        if (typeof applyFilter === 'function') {
            applyFilter(inp ? inp.value : '', true);
        }

        const detailModal = document.getElementById('productDetailModal');
        const isModalOpen = !!(detailModal && detailModal.classList.contains('open'));
        if (isModalOpen) {
            if (currentDetailItem && cleanStr(currentDetailItem.s).toUpperCase() === targetSku) {
                const crumbEl = document.getElementById('detGroupCrumb');
                const crumbVisible = !!(crumbEl && !crumbEl.classList.contains('hidden'));
                renderDetailModal(currentDetailItem, crumbVisible && !!currentGroup);
            } else if (currentGroup && Array.isArray(currentGroup.items) && currentGroup.items.some(function (x) { return cleanStr(x && x.s).toUpperCase() === targetSku; })) {
                const varStep = document.getElementById('detVariantsStep');
                if (varStep && !varStep.classList.contains('hidden') && typeof renderGroupVariantsStep === 'function') {
                    renderGroupVariantsStep(currentGroup);
                }
            }
        }
        return true;
    }

    let _lastPeerMsgSig = '';
    let _lastPeerMsgAt = 0;

    function handleIncomingFotosPeerMessageInCotizador(d) {
        if (!d || typeof d !== 'object') return;
        const msgTs = d.ts || d.updatedAt || '';
        if (msgTs) {
            const sig = String(d.type || '') + '|' + String(d.overrideKey || d.sku || '') + '|' + String(msgTs);
            const nowMs = Date.now();
            if (sig === _lastPeerMsgSig && (nowMs - _lastPeerMsgAt) < 4000) return;
            _lastPeerMsgSig = sig;
            _lastPeerMsgAt = nowMs;
        }
        if (d.type === 'CREATA_SPLIT_PHOTO_SAVED' && d.sku) {
            const nextUrl = d.deleted ? '' : (d.photoUrl || '');
            applyRealtimePhotoUpdateInCotizador(d.sku, nextUrl, d.fileId || '');
            return;
        }
        if (d.type === 'CREATA_VISUAL_OVERRIDE_SAVED' && d.overrideKey) {
            const ovKey = String(d.overrideKey || '').trim().toUpperCase();
            if (!ovKey) return;
            const nextMap = Object.assign({}, invProductOverridesMap || {});
            if (d.deleted || !d.override) {
                delete nextMap[ovKey];
            } else {
                nextMap[ovKey] = d.override;
            }
            saveLocalProductOverridesMap(nextMap);
            rerenderCatalogAfterOverrideChange();
            if (typeof refreshDetailProductVideoButton === 'function' && typeof currentDetailItem !== 'undefined' && currentDetailItem) {
                refreshDetailProductVideoButton(currentDetailItem);
            }
            if (ovKey.indexOf('VGAL:') === 0 && typeof refreshDetailProductViewsStrip === 'function' && typeof currentDetailItem !== 'undefined' && currentDetailItem) {
                try { refreshDetailProductViewsStrip(currentDetailItem); } catch (eGalSync) {}
            }
            if (ovKey.indexOf('VVID:') === 0 && typeof refreshInvNotificationsBadgeUI === 'function') {
                try { refreshInvNotificationsBadgeUI(); } catch (eVidN) {}
            }
            return;
        }
        if (d.type === 'CREATA_PRODUCT_INFO_SAVED' && d.sku && d.override) {
            const skuKey = String(d.sku || '').trim().toUpperCase();
            if (!skuKey) return;
            const nextMap = Object.assign({}, invProductOverridesMap || {});
            nextMap[skuKey] = d.override;
            saveLocalProductOverridesMap(nextMap);
            rerenderCatalogAfterOverrideChange();
            return;
        }
    }

    if (typeof window !== 'undefined') {

        // P0-08: Delegación segura de clics/cambios para elementos renderizados dinámicamente (sin onclick inline interpolado)
        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('click', function (ev) {
                if (!ev || !ev.target || typeof ev.target.closest !== 'function') return;
                const el = ev.target.closest('[data-inv-act]');
                if (!el) return;
                const act = el.getAttribute('data-inv-act');
                const notifKey = el.getAttribute('data-notif-key');
                if (notifKey && typeof window.markNotifItemRead === 'function') window.markNotifItemRead(notifKey);
                if (act === 'play-product-video') {
                    if (ev.stopPropagation) ev.stopPropagation();
                    if (ev.preventDefault) ev.preventDefault();
                    if (typeof window.openProductVideoModal === 'function') {
                        window.openProductVideoModal(el.getAttribute('data-sku') || '');
                    }
                    return;
                } else if (act === 'det-view-select') {
                    if (ev.stopPropagation) ev.stopPropagation();
                    if (typeof window.selectDetailProductView === 'function') {
                        window.selectDetailProductView(el.getAttribute('data-view-idx') || '0');
                    }
                    return;
                } else if (act === 'upload-model-opt') {
                    if (typeof window.selectUploadPhotoModelOption === 'function') window.selectUploadPhotoModelOption(el.getAttribute('data-sku') || '');
                } else if (act === 'subir-pren-pick') {
                    if (typeof window.selectDriveSubirPrenPhotoInCotizador === 'function') window.selectDriveSubirPrenPhotoInCotizador(el.getAttribute('data-fid') || '');
                } else if (act === 'switch-draft') {
                    if (typeof window.switchQuoteDraft === 'function') window.switchQuoteDraft(el.getAttribute('data-draft-id') || '');
                } else if (act === 'discard-draft') {
                    if (typeof window.discardQuoteDraft === 'function') window.discardQuoteDraft(el.getAttribute('data-draft-id') || '');
                } else if (act === 'cart-open-detail') {
                    if (typeof window.closeCartModal === 'function') window.closeCartModal();
                    if (typeof window.openProductDetail === 'function') window.openProductDetail(el.getAttribute('data-sku') || '', false, true);
                } else if (act === 'cart-qty') {
                    const delta = Number(el.getAttribute('data-delta')) || 0;
                    if (delta && typeof window.addToCart === 'function') window.addToCart(el.getAttribute('data-sku') || '', delta);
                } else if (act === 'cart-remove') {
                    if (typeof window.removeFromCart === 'function') window.removeFromCart(el.getAttribute('data-sku') || '');
                } else if (act === 'revoke-session') {
                    if (typeof window.revokeSingleSettingsSession === 'function') window.revokeSingleSettingsSession(el.getAttribute('data-dev-id') || '');
                } else if (act === 'edit-settings-prod') {
                    if (typeof window.selectSettingsProductForEdit === 'function') window.selectSettingsProductForEdit(el.getAttribute('data-sku') || '');
                } else if (act === 'notif-open-client-pdf') {
                    const cliKey = el.getAttribute('data-client-key') || '';
                    if (typeof window.openInAppPdfTracking === 'function') window.openInAppPdfTracking(cliKey);
                } else if (act === 'notif-open-sku') {
                    const targetSku = el.getAttribute('data-sku') || '';
                    if (typeof window.closeInvNotificationsModal === 'function') window.closeInvNotificationsModal();
                    if (targetSku && typeof window.openProductDetail === 'function') window.openProductDetail(targetSku, false, true);
                } else if (act === 'notif-open-quotes-modal') {
                    if (typeof window.closeInvNotificationsModal === 'function') window.closeInvNotificationsModal();
                    if (typeof window.openQuoteGeneratedPdfsModal === 'function') window.openQuoteGeneratedPdfsModal();
                } else if (act === 'notif-show-more') {
                    if (typeof window.showMoreInvNotifications === 'function') window.showMoreInvNotifications();
                } else if (act === 'notif-apply-update') {
                    if (typeof window.applyInventarioUpdate === 'function') window.applyInventarioUpdate();
                } else if (act === 'notif-check-update') {
                    if (typeof window.checkInventarioUpdate === 'function') window.checkInventarioUpdate(true);
                } else if (act === 'notif-mark-read') {
                    // Ya desmarcada por data-notif-key arriba
                }
            });
            document.addEventListener('change', function (ev) {
                const el = ev && ev.target;
                if (!el || typeof el.getAttribute !== 'function') return;
                if (el.getAttribute('data-inv-change') === 'cart-discount') {
                    if (typeof window.setCartItemDiscount === 'function') window.setCartItemDiscount(el.getAttribute('data-sku') || '', el.value);
                }
            });
        }

        // P1-20: Validar ev.origin en postMessage para mensajes del mismo origen (sincronización entre módulos)
        window.addEventListener('message', function (ev) {
            if (!ev) return;
            const curOrigin = (window.location && window.location.origin) || '';
            const isSameOrigin = (ev.origin === curOrigin) || (!ev.origin && window.location && window.location.protocol === 'file:');
            if (!isSameOrigin) return;
            const data = ev.data;
            if (!data || typeof data !== 'object') return;
            handleIncomingFotosPeerMessageInCotizador(data);
        });

        try {
            if (typeof BroadcastChannel === 'function') {
                const invSyncChannel = new BroadcastChannel(FOTOS_SYNC_BROADCAST_CHANNEL);
                invSyncChannel.onmessage = function (ev) {
                    handleIncomingFotosPeerMessageInCotizador(ev && ev.data);
                };
            }
        } catch (eBc) {}

        window.addEventListener('storage', function (ev) {
            if (!ev) return;
            if (ev.key === INV_PRODUCT_OVERRIDES_STORAGE) {
                try {
                    const parsedOvr = ev.newValue ? JSON.parse(ev.newValue) : {};
                    if (parsedOvr && typeof parsedOvr === 'object' && !Array.isArray(parsedOvr)) {
                        invProductOverridesMap = sanitizeProductOverridesMap(parsedOvr);
                        _vfabIndexMapRef = null;
                        if (typeof computeOverridesFingerprintInv === 'function') {
                            _lastOverridesFingerprintInv = computeOverridesFingerprintInv(invProductOverridesMap);
                        }
                        rerenderCatalogAfterOverrideChange(true);
                    }
                } catch (eOvrSync) {}
                return;
            }
            if (ev.key !== FOTOS_SAVED_OVERRIDES_STORAGE_KEY && ev.key !== FOTOS_DELETED_QUEUE_STORAGE_KEY) {
                return;
            }
            if (Array.isArray(allItems) && allItems.length > 0 && applyStoredFotosOverridesToItems(allItems)) {
                indexItemsAndGroups();
                const inp = document.getElementById('invSearchInput');
                if (typeof applyFilter === 'function') {
                    applyFilter(inp ? inp.value : '', true);
                }
                const detailModal = document.getElementById('productDetailModal');
                if (detailModal && detailModal.classList.contains('open') && currentDetailItem) {
                    const crumbEl = document.getElementById('detGroupCrumb');
                    const crumbVisible = !!(crumbEl && !crumbEl.classList.contains('hidden'));
                    renderDetailModal(currentDetailItem, crumbVisible && !!currentGroup);
                }
            }
        });
    }
