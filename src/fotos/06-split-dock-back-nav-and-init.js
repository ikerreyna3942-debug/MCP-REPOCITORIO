    // =========================================================================
    // NAVEGACIÓN BOTÓN ATRÁS Y SINCRONIZACIÓN EN VIVO (ALTA DE FOTOS)
    // =========================================================================
    function initFotosBackNav() {
        const factory = (window.CreataBackNav && typeof window.CreataBackNav.createController === 'function')
            ? window.CreataBackNav.createController
            : (typeof window.createCreataBackNavController === 'function' ? window.createCreataBackNavController : null);
        if (!factory) return;

        _fotosBackNav = factory({
            appId: 'fotos',
            toastId: 'fotosBackToast',
            maxDepth: 12,
            exitGuardMs: 2500,
            exitMessage: 'Presiona Atrás otra vez para salir',
            isEnabled: () => state.unlocked === true,
            steps: [
                {
                    id: 'lightbox',
                    isActive: () => Boolean(state.lightboxOpen || state.lightboxUrl || !isElHidden('photoLightbox')),
                    undo: () => window.closePhotoLightbox(),
                    escapeAllowed: true
                },
                {
                    id: 'install_modal',
                    isActive: () => !isElHidden('fotosInstallModal'),
                    undo: () => window.closeFotosInstallModal(),
                    escapeAllowed: true
                },
                {
                    id: 'selected_photo',
                    isActive: () => Boolean(state.selectedInboxFileId || state.selectedPhotoItem),
                    undo: () => window.clearSelectedInboxPhoto(),
                    escapeAllowed: true,
                    toast: 'Foto deseleccionada'
                },
                {
                    id: 'inbox_search',
                    isActive: () => Boolean(cleanStr(state.inboxSearchQuery)),
                    undo: () => window.clearInboxSearch({ focus: false }),
                    escapeAllowed: true,
                    toast: 'Filtro de galería limpiado'
                },
                {
                    id: 'gallery_mode',
                    isActive: () => state.galleryMode === 'LOADED' || state.galleryMode === 'ARCHIVED',
                    undo: () => window.setGalleryMode('INBOX'),
                    escapeAllowed: false,
                    toast: 'Volviendo a SUBIR PREN'
                },
                {
                    id: 'mobile_section',
                    isActive: () => state.mobileSectionHistory.length > 0 || (isMobileViewport() && state.activeMobileSection !== 'secSkuFinder'),
                    depthWeight: () => Math.max(1, state.mobileSectionHistory.length),
                    undo: () => {
                        const prev = state.mobileSectionHistory.length > 0
                            ? state.mobileSectionHistory.pop()
                            : 'secSkuFinder';
                        window.jumpToFotosSection(prev, null, { fromBack: true });
                    },
                    escapeAllowed: false,
                    toast: 'Paso anterior'
                },
                {
                    id: 'selected_visual_target',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(visualState.selectedOverrideKey),
                    undo: () => { if (typeof window.clearSelectedVisualTarget === 'function') window.clearSelectedVisualTarget(); },
                    escapeAllowed: true,
                    toast: 'Selección quitada'
                },
                {
                    id: 'visual_search',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(cleanStr(visualState.searchQuery)),
                    undo: () => { if (typeof window.clearVisualTargetSearch === 'function') window.clearVisualTargetSearch(); },
                    escapeAllowed: true,
                    toast: 'Búsqueda limpiada'
                },
                {
                    id: 'visual_filter',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU' && Boolean(visualState.filterMode && visualState.filterMode !== 'ALL'),
                    undo: () => { if (typeof window.setVisualTargetFilter === 'function') window.setVisualTargetFilter('ALL'); },
                    escapeAllowed: false,
                    toast: 'Filtro: Todos'
                },
                {
                    id: 'visual_work_mode',
                    isActive: () => typeof visualState !== 'undefined' && visualState.workMode !== 'SKU',
                    undo: () => { if (typeof window.setFotosWorkMode === 'function') window.setFotosWorkMode('SKU'); },
                    escapeAllowed: false,
                    toast: 'Volviendo a SKUs'
                },
                {
                    id: 'selected_sku',
                    isActive: () => Boolean(state.selectedSku),
                    undo: () => window.clearSelectedSku(),
                    escapeAllowed: true,
                    toast: 'SKU deseleccionado'
                },
                {
                    id: 'sku_search',
                    isActive: () => Boolean(cleanStr(state.skuSearchQuery)),
                    undo: () => window.clearSkuSearch({ focus: false }),
                    escapeAllowed: true,
                    toast: 'Búsqueda limpiada'
                },
                {
                    id: 'sku_location',
                    isActive: () => Boolean(state.skuLocationFilter && state.skuLocationFilter !== 'ALL'),
                    undo: () => window.setSkuLocationFilter('ALL'),
                    escapeAllowed: false,
                    toast: 'Ubicación: Todas'
                },
                {
                    id: 'sku_category',
                    isActive: () => Boolean(state.skuCategoryFilter && state.skuCategoryFilter !== 'ALL'),
                    undo: () => window.setSkuCategoryFilter('ALL'),
                    escapeAllowed: false,
                    toast: 'Categoría: Todas'
                },
                {
                    id: 'sku_filter',
                    isActive: () => Boolean(state.skuFilterMode && state.skuFilterMode !== 'ALL'),
                    undo: () => window.setSkuFilterMode('ALL'),
                    escapeAllowed: false,
                    toast: 'Filtro: Todos'
                }
            ]
        });

        _fotosBackNav.init();
        window.__CREATA_FOTOS_BACK_NAV__ = _fotosBackNav;
        window.handleFotosBackAction = function () {
            if (!state.unlocked) return { handled: false, blocked: false };
            return _fotosBackNav ? _fotosBackNav.stepBackOnce() : { handled: false };
        };
    }

    function handleIncomingPeerMessageInFotos(d) {
        if (!d || typeof d !== 'object') return;
        const fromSelfTab = Boolean(d.tabId && d.tabId === FOTOS_TAB_ID);
        if (fromSelfTab) return;

        if (d.type === 'CREATA_SPLIT_PHOTO_SAVED' && d.sku) {
            if (d.source === 'fotos' && !d.tabId) return;
            const targetSku = cleanStr(d.sku).toUpperCase();
            if (!targetSku) return;
            const nextUrl = d.deleted ? '' : cleanPhotoUrl(d.photoUrl);
            const nextFid = d.deleted ? '' : (cleanStr(d.fileId) || extractDriveFileId(nextUrl));
            if (!state.productBySku.has(targetSku)) {
                upsertProductFromCotizadorPeer(targetSku, { f: nextUrl });
            }
            const prod = state.productBySku.get(targetSku);
            if (prod) {
                prod.photoUrl = nextUrl;
                prod.photoFileId = nextFid;
                if (nextUrl) prod.inSheet1 = true;
            }
            if (d.fileId) {
                state.rawInboxFromDrive = state.rawInboxFromDrive.filter((x) => x && x.id !== d.fileId);
                state.inboxFiles = state.inboxFiles.filter((x) => x && x.id !== d.fileId);
            }
            invalidateLoadedPhotosCache();
            renderSkuCategoryFilterRow();
            renderSkuLocationFilterRow();
            applySkuFiltersAndRender();
            renderInboxGallery();
            if (state.selectedSku === targetSku) {
                renderSelectedProductStage();
            }
            return;
        }
        if (d.type === 'CREATA_VISUAL_OVERRIDE_SAVED' && d.overrideKey) {
            const ovKey = cleanStr(d.overrideKey).toUpperCase();
            if (!ovKey) return;
            if (d.deleted) {
                delete visualState.overridesMap[ovKey];
            } else if (d.override && typeof d.override === 'object') {
                visualState.overridesMap[ovKey] = d.override;
            }
            saveVisualOverridesToLocalStorage();
            if (visualState.workMode !== 'SKU') {
                renderVisualTargetsList();
                renderVisualTargetStage();
            } else if (state.selectedSku) {
                renderSelectedProductStage();
            }
            return;
        }
        if (d.type === 'CREATA_FOTOS_INBOX_CHANGED') {
            if (state.unlocked && !state.inboxLoading) {
                runSilentFotosLiveTick('inbox');
            }
            return;
        }
    }

    function handleDelegatedFotosClick(ev) {
        if (!ev || !ev.target || typeof ev.target.closest !== 'function') return;
        const el = ev.target.closest('[data-fotos-act]');
        if (!el) return;
        const act = el.getAttribute('data-fotos-act');
        if (!act) return;
        if (act === 'load-more-gallery') {
            ev.stopPropagation();
            if (typeof window.loadMoreGalleryItems === 'function') window.loadMoreGalleryItems();
        } else if (act === 'play-sku-video') {
            ev.stopPropagation();
            if (typeof window.openProductVideoModalInFotos === 'function') {
                window.openProductVideoModalInFotos(el.getAttribute('data-sku') || '');
            }
        } else if (act === 'sku-view-promote') {
            ev.stopPropagation();
            if (typeof window.promoteSelectedSkuViewToPrimary === 'function') {
                window.promoteSelectedSkuViewToPrimary(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'sku-view-remove') {
            ev.stopPropagation();
            if (typeof window.removeSelectedSkuView === 'function') {
                window.removeSelectedSkuView(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'cover-view-remove') {
            ev.stopPropagation();
            if (typeof window.removeVisualCoverView === 'function') {
                window.removeVisualCoverView(el.getAttribute('data-fid') || '');
            }
        } else if (act === 'photo-op') {
            ev.stopPropagation();
            if (typeof window.runFotosLifecycleAction === 'function') {
                window.runFotosLifecycleAction({
                    op: el.getAttribute('data-op') || '',
                    sku: el.getAttribute('data-sku') || '',
                    fileId: el.getAttribute('data-fid') || '',
                    source: el.getAttribute('data-source') || '',
                    shortcutId: el.getAttribute('data-shortcut') || ''
                }, ev);
            }
        } else if (act === 'take-archived') {
            if (typeof window.selectArchivedPhotoForAssign === 'function') {
                window.selectArchivedPhotoForAssign(el.getAttribute('data-fid') || '', ev);
            }
        } else if (act === 'cat-filter') {
            if (typeof window.setSkuCategoryFilter === 'function') window.setSkuCategoryFilter(el.getAttribute('data-cat-key') || 'ALL');
        } else if (act === 'loc-filter') {
            if (typeof window.setSkuLocationFilter === 'function') window.setSkuLocationFilter(el.getAttribute('data-loc-key') || 'ALL');
        } else if (act === 'sync-sku') {
            if (typeof window.syncSkusNow === 'function') window.syncSkusNow(el.getAttribute('data-raw') || '');
        } else if (act === 'manual-sku') {
            if (typeof window.useNewManualSku === 'function') window.useNewManualSku(el.getAttribute('data-raw') || '');
        } else if (act === 'select-sku') {
            if (typeof window.selectSkuProduct === 'function') window.selectSkuProduct(el.getAttribute('data-sku') || '');
        } else if (act === 'take-sku-row') {
            ev.stopPropagation();
            if (typeof window.takePhotoFromSkuRow === 'function') window.takePhotoFromSkuRow(el.getAttribute('data-sku') || '', ev);
        } else if (act === 'del-loaded-sku') {
            ev.stopPropagation();
            if (typeof window.deleteLoadedPhotoBySku === 'function') window.deleteLoadedPhotoBySku(el.getAttribute('data-sku') || '', el.getAttribute('data-fid') || '', ev);
        } else if (act === 'lightbox') {
            const src = el.getAttribute('data-lightbox-src') || '';
            const driveId = el.getAttribute('data-drive-id') || '';
            if (src && typeof window.openPhotoLightbox === 'function') window.openPhotoLightbox(src, driveId);
        } else if (act === 'recent-select') {
            if (typeof window.selectRecentUploadedPhoto === 'function') window.selectRecentUploadedPhoto(el.getAttribute('data-fid') || '', el.getAttribute('data-recent-key') || '', ev);
        } else if (act === 'recent-preview') {
            ev.stopPropagation();
            const driveId = el.getAttribute('data-drive-id') || '';
            if (typeof window.previewRecentUploadedPhoto === 'function') window.previewRecentUploadedPhoto(el.getAttribute('data-lightbox-src') || '', ev, driveId);
        } else if (act === 'take-loaded') {
            if (typeof window.takeLoadedPhotoForAssign === 'function') window.takeLoadedPhotoForAssign(el.getAttribute('data-sku') || '', el.getAttribute('data-fid') || '');
        } else if (act === 'select-inbox') {
            if (typeof window.selectInboxPhoto === 'function') window.selectInboxPhoto(el.getAttribute('data-fid') || '');
        } else if (act === 'open-inbox-doc') {
            if (ev && ev.target && ev.target.closest && ev.target.closest('.inbox-doc-open-btn')) {
                return;
            }
            if (typeof window.openInboxDocumentById === 'function') {
                window.openInboxDocumentById(el.getAttribute('data-fid') || '', el.getAttribute('data-doc-url') || '', ev);
            }
        } else if (act === 'del-inbox') {
            ev.stopPropagation();
            if (typeof window.deleteInboxPhotoById === 'function') window.deleteInboxPhotoById(el.getAttribute('data-fid') || '', ev);
        } else if (act === 'suggest-sku') {
            ev.stopPropagation();
            if (typeof window.applySuggestedSkuFromInbox === 'function') window.applySuggestedSkuFromInbox(el.getAttribute('data-fid') || '', el.getAttribute('data-suggested-sku') || '', ev);
        } else if (act === 'select-visual') {
            if (typeof window.selectVisualTarget === 'function') window.selectVisualTarget(el.getAttribute('data-visual-key') || '');
        } else if (act === 'del-visual') {
            ev.stopPropagation();
            if (typeof window.deleteVisualTargetByKey === 'function') window.deleteVisualTargetByKey(el.getAttribute('data-visual-key') || '');
        } else if (act === 'cover-add-sku') {
            ev.stopPropagation();
            if (typeof window.assignSkuToSelectedVisualCover === 'function') window.assignSkuToSelectedVisualCover(el.getAttribute('data-sku') || '');
        } else if (act === 'cover-rem-sku') {
            ev.stopPropagation();
            if (typeof window.removeSkuFromSelectedVisualCover === 'function') window.removeSkuFromSelectedVisualCover(el.getAttribute('data-sku') || '');
        } else if (act === 'expand-visual-list') {
            ev.stopPropagation();
            if (typeof window.expandVisualTargetsListLimit === 'function') window.expandVisualTargetsListLimit();
        } else if (act === 'expand-visual-pieces') {
            ev.stopPropagation();
            if (typeof window.expandVisualCoverPiecesLimit === 'function') window.expandVisualCoverPiecesLimit();
        }
    }

    function triggerFotosSwUpdate() {
        try {
            if (_fotosSwRegistration && typeof _fotosSwRegistration.update === 'function') {
                _fotosSwRegistration.update().catch(() => {});
            }
        } catch (eUpd) {}
    }

    function initFotosApp() {
        try {
            if ('serviceWorker' in navigator && /^https?:$/i.test(window.location.protocol)) {
                // Ronda 11 (C1): nunca auto-recargar silenciosamente al cambiar el Service Worker
                // (evita interrumpir subidas/asignaciones/outbox en vuelo o recargar el iframe embebido en app-creata).
                navigator.serviceWorker.addEventListener('controllerchange', () => {
                    try { saveFotosUiCheckpointNow(); } catch (eCk) {}
                });
                navigator.serviceWorker.register('./fotos-sw.js', {
                    scope: './fotos-productos',
                    updateViaCache: 'none'
                }).then((reg) => {
                    _fotosSwRegistration = reg || null;
                    if (reg) {
                        reg.addEventListener('updatefound', () => {
                            const nw = reg.installing;
                            if (!nw) return;
                            nw.addEventListener('statechange', () => {
                                if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                                    triggerFotosSwUpdate();
                                }
                            });
                        });
                    }
                    triggerFotosSwUpdate();
                    document.addEventListener('visibilitychange', () => {
                        if (document.visibilityState === 'visible') triggerFotosSwUpdate();
                    });
                }).catch(() => {});
            }
        } catch (eSw) {}

        document.addEventListener('click', handleDelegatedFotosClick);
        const livePillEl = document.getElementById('fotosLiveStatusPill');
        if (livePillEl) {
            livePillEl.style.cursor = 'pointer';
            livePillEl.title = 'Toca para actualizar SUBIR PREN y catálogo ahora';
            livePillEl.addEventListener('click', () => {
                if (state.unlocked && typeof window.refreshAllPhotoWorkspace === 'function') {
                    window.refreshAllPhotoWorkspace(true);
                }
            });
        }

        window.addEventListener('beforeinstallprompt', (ev) => {
            ev.preventDefault();
            _deferredFotosInstallPrompt = ev;
            syncFotosInstallAppBtn();
        });
        window.addEventListener('appinstalled', () => {
            _deferredFotosInstallPrompt = null;
            const btn = document.getElementById('btnInstallFotosApp');
            if (btn) btn.classList.add('hidden');
            window.closeFotosInstallModal();
        });
        syncFotosInstallAppBtn();
        initFotosBackNav();

        // Sincronización en vivo con el Cotizador y pestañas hermanas (P1-20)
        window.addEventListener('message', (ev) => {
            if (!ev) return;
            const curOrigin = (window.location && window.location.origin) || '';
            const isSameOrigin = (ev.origin === curOrigin) || (!ev.origin && window.location && window.location.protocol === 'file:');
            if (!isSameOrigin) return;
            const data = ev.data;
            if (!data || typeof data !== 'object') return;
            handleIncomingPeerMessageInFotos(data);
        });
        try {
            if (typeof BroadcastChannel === 'function') {
                _fotosSyncChannel = new BroadcastChannel(SYNC_BROADCAST_CHANNEL_NAME);
                _fotosSyncChannel.onmessage = (ev) => {
                    handleIncomingPeerMessageInFotos(ev && ev.data);
                };
            }
        } catch (eBc) {
            _fotosSyncChannel = null;
        }
        window.addEventListener('storage', (ev) => {
            if (!ev || !ev.key) return;
            const sessionKeys = [FOTOS_SESSION_KEY, HIST_SESSION_KEY, INV_SESSION_KEY, 'creata_app4_pilot_session_v1'];
            if (sessionKeys.indexOf(ev.key) !== -1) {
                if (ev.newValue) {
                    try {
                        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(MANUAL_LOCK_FLAG);
                    } catch (eClrLock) {}
                    const fresh = checkExistingFotosOwnerSession();
                    if (fresh && fresh.valid && fresh.authToken) {
                        state.authToken = fresh.authToken;
                        state.activeEmail = fresh.email || state.activeEmail || OWNER_EMAIL;
                        state.activeDisplayName = fresh.nombre || state.activeDisplayName || OWNER_DISPLAY_NAME;
                        state.activeSheetTab = fresh.sheetTab || state.activeSheetTab || 'CUENTAS ADMINISTRATIVAS';
                        if (!state.unlocked) {
                            unlockFotosPortal();
                        }
                    }
                }
                return;
            }
            if (!state.unlocked) return;
            if (ev.key === VISUAL_OVERRIDES_STORAGE_KEY) {
                loadVisualOverridesFromLocalStorage();
                if (visualState.workMode !== 'SKU') {
                    renderVisualTargetsList();
                    renderVisualTargetStage();
                } else if (state.selectedSku) {
                    renderSelectedProductStage();
                }
            } else if (ev.key === SAVED_OVERRIDES_STORAGE || ev.key === DELETED_QUEUE_STORAGE) {
                hydrateSavedOverrides();
                runSilentFotosLiveTick('catalog');
            } else if (ev.key === FOTOS_INBOX_SYNC_STORAGE) {
                try {
                    const parsed = ev.newValue ? JSON.parse(ev.newValue) : null;
                    if (parsed && parsed.tabId === FOTOS_TAB_ID) return;
                } catch (eP) {}
                runSilentFotosLiveTick('inbox');
            }
        });

        if (window.CREATA_LOGO_B64) {
            document.querySelectorAll('[data-creata-logo]').forEach((img) => {
                img.src = window.CREATA_LOGO_B64;
            });
        }

        populateDestFolderSelect();
        syncLocalSubirPrenFolderBadge();
        bindSubirPrenDragAndDrop();
        hydrateSavedOverrides();
        hydrateFromFastCache();
        hydrateFromLocalCompressedBundleIfEmpty();
        renderSkuCategoryFilterRow();
        renderSkuLocationFilterRow();

        const skuInp = document.getElementById('skuSearchInput');
        const clrBtn = document.getElementById('skuSearchClearBtn');
        let skuSearchTimer = null;
        if (skuInp) {
            skuInp.addEventListener('input', () => {
                const val = skuInp.value || '';
                const wasEmpty = !cleanStr(state.skuSearchQuery);
                state.skuSearchQuery = val;
                if (clrBtn) clrBtn.classList.toggle('hidden', !val.trim());
                if (wasEmpty && Boolean(cleanStr(val))) {
                    syncFotosBackNav('sku_search');
                }
                if (skuSearchTimer) clearTimeout(skuSearchTimer);
                skuSearchTimer = setTimeout(() => {
                    skuSearchTimer = null;
                    state.skuSearchQuery = val;
                    applySkuFiltersAndRender();
                    saveFotosUiCheckpointNow();
                }, 75);
            });
            skuInp.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    state.skuSearchQuery = skuInp.value || '';
                    applySkuFiltersAndRender();
                    saveFotosUiCheckpointNow();
                    if (state.filteredProducts.length > 0) {
                        window.selectSkuProduct(state.filteredProducts[0].sku);
                    }
                }
            });
        }

        const inboxInp = document.getElementById('inboxSearchInput');
        const inboxClrBtn = document.getElementById('inboxSearchClearBtn');
        let inboxRaf = 0;
        if (inboxInp) {
            inboxInp.addEventListener('input', () => {
                const val = inboxInp.value || '';
                const wasEmpty = !cleanStr(state.inboxSearchQuery);
                state.inboxSearchQuery = val;
                if (inboxClrBtn) inboxClrBtn.classList.toggle('hidden', !val.trim());
                if (wasEmpty && Boolean(cleanStr(val))) {
                    syncFotosBackNav('inbox_search');
                }
                if (inboxRaf) cancelAnimationFrame(inboxRaf);
                inboxRaf = requestAnimationFrame(() => {
                    state.inboxSearchQuery = val;
                    renderInboxGallery();
                    saveFotosUiCheckpointNow();
                });
            });
        }

        const destSel = document.getElementById('destFolderSelect');
        if (destSel) {
            destSel.addEventListener('change', () => saveFotosUiCheckpointNow());
        }

        const markManualScroll = () => { _fotosUserHasScrolled = true; };
        window.addEventListener('touchstart', markManualScroll, { passive: true, once: true });
        window.addEventListener('wheel', markManualScroll, { passive: true, once: true });

        const skuListEl = document.getElementById('skuResultsList');
        let skuScrollTimer = null;
        if (skuListEl) {
            skuListEl.addEventListener('scroll', () => {
                if (!_fotosRestoringCheckpoint) _fotosUserHasScrolled = true;
                if (skuScrollTimer) clearTimeout(skuScrollTimer);
                skuScrollTimer = setTimeout(() => {
                    skuScrollTimer = null;
                    saveFotosUiCheckpointNow();
                }, 800);
            }, { passive: true });
        }

        const galEl = document.getElementById('inboxGalleryContainer');
        let galScrollTimer = null;
        if (galEl) {
            galEl.addEventListener('scroll', () => {
                if (!_fotosRestoringCheckpoint) _fotosUserHasScrolled = true;
                if (galScrollTimer) clearTimeout(galScrollTimer);
                galScrollTimer = setTimeout(() => {
                    galScrollTimer = null;
                    saveFotosUiCheckpointNow();
                }, 800);
            }, { passive: true });
        }

        let winScrollTimer = null;
        window.addEventListener('scroll', () => {
            if (!_fotosRestoringCheckpoint && (window.scrollY || 0) > 8) {
                _fotosUserHasScrolled = true;
            }
            if (winScrollTimer) clearTimeout(winScrollTimer);
            winScrollTimer = setTimeout(() => {
                winScrollTimer = null;
                saveFotosUiCheckpointNow();
            }, 800);
        }, { passive: true });

        window.addEventListener('pagehide', () => saveFotosUiCheckpointNow());
        window.addEventListener('beforeunload', () => saveFotosUiCheckpointNow());
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                saveFotosUiCheckpointNow();
            } else if (document.visibilityState === 'visible' && state.unlocked) {
                updateOfflineSyncBanner();
                flushFotosOfflineOutbox();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });
        window.addEventListener('focus', () => {
            triggerFotosSwUpdate();
            if (state.unlocked) {
                updateOfflineSyncBanner();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });

        window.addEventListener('online', () => {
            triggerFotosSwUpdate();
            updateOfflineSyncBanner();
            setFotosLiveStatus('live');
            if (state.unlocked) {
                showAssignFeedback('🌐 Conexión recuperada · sincronizando fotos guardadas...', true);
                flushFotosOfflineOutbox();
                drainPendingDeletedQueueAsync();
                sendFotosPresenceHeartbeat(false);
                triggerThrottledLiveVisibilitySync();
            }
        });

        window.addEventListener('offline', () => {
            updateOfflineSyncBanner();
            setFotosLiveStatus('offline');
            if (state.unlocked) {
                showAssignFeedback('📡 Modo sin conexión · tus fotos se guardarán en el teléfono.', true);
            }
        });

        document.addEventListener('keydown', (ev) => {
            if (ev.key === 'Escape') {
                if (!state.unlocked) return;
                if (_fotosBackNav && typeof _fotosBackNav.handleEscape === 'function') {
                    _fotosBackNav.handleEscape();
                } else if (state.lightboxOpen || state.lightboxUrl || !isElHidden('photoLightbox')) {
                    window.closePhotoLightbox();
                } else if (!isElHidden('fotosInstallModal')) {
                    window.closeFotosInstallModal();
                }
            }
        });

        const sess = checkExistingFotosOwnerSession();
        if (sess.valid) {
            state.authToken = sess.authToken || '';
            state.accessKey = sess.accessKey || '';
            state.activeEmail = sess.email || OWNER_EMAIL;
            state.activeDisplayName = sess.nombre || OWNER_DISPLAY_NAME;
            state.activeSheetTab = sess.sheetTab || 'CUENTAS ADMINISTRATIVAS';
            unlockFotosPortal();
        } else {
            if (sess.otherEmail) {
                setGateMessage('Solo autorizado para ' + OWNER_EMAIL, 'error');
            } else if (sess.needsReauth) {
                setGateMessage('Ingresa tu contraseña.', 'warn');
            }
            const pwdInp = document.getElementById('ownerPasswordInput');
            if (pwdInp) setTimeout(() => pwdInp.focus(), 80);
        }

        try {
            const urlParams = new URLSearchParams(window.location.search || '');
            const isInSuiteEmbed = urlParams.get('embed') === '1' || (typeof window !== 'undefined' && window.parent && window.parent !== window);
            if (document.body) {
                if (isInSuiteEmbed) document.body.classList.add('is-suite-embed');
                if (typeof window.showDirectoryPicker !== 'function') document.body.classList.add('no-local-fs');
            }
            const initialSkuParam = cleanStr(urlParams.get('sku')).toUpperCase();
            if (initialSkuParam) {
                if (!state.productBySku.has(initialSkuParam)) {
                    upsertProductFromCotizadorPeer(initialSkuParam, null);
                }
                window.selectSkuProduct(initialSkuParam, { skipBackSync: true, fromPeerSync: true });
            }
        } catch (eParam) {}

        // Sincronizar pestaña activa inferior (1. SKU / 2. PRODUCTO / 3. GALERÍA) al hacer scroll en celular
        if (typeof window.addEventListener === 'function' && typeof document.getElementById === 'function') {
            let scrollRaf = 0;
            const syncMobileTabOnScroll = () => {
                scrollRaf = 0;
                const ids = ['secSkuFinder', 'secProductStage', 'secGalleryInbox'];
                let activeId = ids[0];
                const threshold = 140;
                for (let i = 0; i < ids.length; i++) {
                    const sec = document.getElementById(ids[i]);
                    if (sec && typeof sec.getBoundingClientRect === 'function') {
                        const rect = sec.getBoundingClientRect();
                        if (rect.top <= threshold) activeId = ids[i];
                    }
                }
                if (state.activeMobileSection !== activeId) {
                    state.activeMobileSection = activeId;
                    document.querySelectorAll('#mobileFotosJumpBar .mobile-jump-btn').forEach((b) => {
                        b.classList.toggle('active', b.getAttribute('data-jump') === activeId);
                    });
                }
            };
            window.addEventListener('scroll', () => {
                if (scrollRaf) return;
                if (typeof window.requestAnimationFrame === 'function') {
                    scrollRaf = window.requestAnimationFrame(syncMobileTabOnScroll);
                } else {
                    syncMobileTabOnScroll();
                }
            }, { passive: true });
        }

        const visInp = document.getElementById('visualTargetSearchInput');
        const visClr = document.getElementById('visualTargetSearchClearBtn');
        let visSearchTimer = null;
        if (visInp) {
            visInp.addEventListener('input', () => {
                const val = visInp.value || '';
                visualState.searchQuery = val;
                if (visClr) visClr.classList.toggle('hidden', !val.trim());
                if (visSearchTimer) clearTimeout(visSearchTimer);
                visSearchTimer = setTimeout(() => {
                    visSearchTimer = null;
                    renderVisualTargetsList();
                }, 75);
            });
        }
        loadVisualOverridesFromLocalStorage();
        rebuildVisualTargetsCatalog();
    }
