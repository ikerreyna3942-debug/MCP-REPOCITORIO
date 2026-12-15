    // ========================================================================
    // MÓDULO DE CONFIGURACIÓN POR ROL (ASESORES Y ADMINISTRADOR KEVIN)
    // ========================================================================
    let settingsSelectedProductSku = '';
    let settingsPassInFlight = false;
    let settingsProdInFlight = false;
    let settingsOverridesSyncedOnce = false;

    function setSettingsStatusBox(elId, msg, tone) {
        const el = document.getElementById(elId);
        if (!el) return;
        const clean = cleanStr(msg);
        if (!clean) {
            el.textContent = '';
            el.className = 'inv-settings-status hidden';
            return;
        }
        el.textContent = clean;
        el.className = 'inv-settings-status ' + (tone === 'ok' ? 'is-ok' : (tone === 'warn' ? 'is-warn' : 'is-err'));
    }

    let _lastOverridesFingerprintInv = '';

    function computeOverridesFingerprintInv(mapObj) {
        if (!mapObj || typeof mapObj !== 'object') return '';
        const keys = Object.keys(mapObj).sort();
        const parts = new Array(keys.length);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const e = mapObj[k] || {};
            parts[i] = k + '|' + (e.status || '') + '|' + (e.name || '') + '|' + (e.category || '') + '|' + (e.price == null ? '' : e.price) + '|' + (e.note || '') + '|' + (e.updatedAt || '');
        }
        return parts.join('\n');
    }

    let _overridesWrittenLocally = false;

    function saveLocalProductOverridesMap(mapObj) {
        invProductOverridesMap = sanitizeProductOverridesMap(mapObj);
        _vfabIndexMapRef = null;
        const nextFp = computeOverridesFingerprintInv(invProductOverridesMap);
        const unchanged = Boolean(_overridesWrittenLocally && _lastOverridesFingerprintInv && nextFp === _lastOverridesFingerprintInv);
        _lastOverridesFingerprintInv = nextFp;
        if (unchanged) return;
        try {
            localStorage.setItem(INV_PRODUCT_OVERRIDES_STORAGE, JSON.stringify(invProductOverridesMap));
            _overridesWrittenLocally = true;
        } catch (e) {}
    }

    function rerenderCatalogAfterOverrideChange(preserveCount) {
        try {
            applyAllProductOverridesToCatalog();
            if (typeof indexItemsAndGroups === 'function') {
                indexItemsAndGroups();
            } else if (Array.isArray(allGroups)) {
                for (let i = 0; i < allGroups.length; i++) {
                    const g = allGroups[i];
                    g._hasPhoto = (getGroupVisualCoverPhotoUrl(g.key) || firstPhotoItem(g.items)) ? 1 : 0;
                }
            }
            if (typeof renderCategoryBar === 'function') renderCategoryBar();
            const inp = document.getElementById('invSearchInput');
            if (typeof applyFilter === 'function') applyFilter(inp ? inp.value : '', !!preserveCount);
            if (currentGroup && !currentDetailItem && isModalOpenById('productDetailModal')) {
                const updatedGroup = Array.isArray(allGroups) ? allGroups.find(g => g.key === currentGroup.key) : null;
                if (updatedGroup) {
                    currentGroup = updatedGroup;
                    renderGroupVariantsStep(currentGroup);
                } else if (typeof window.closeProductDetail === 'function') {
                    window.closeProductDetail();
                }
            }
        } catch (e) {}
    }

    // ------------------------------------------------------------------------
    // GESTOR DE FOTOS VISUALES (SOLO KEVIN): PORTADA DE INICIO Y FOTO DE TELA
    // ------------------------------------------------------------------------
    let visualPhotoPickerCtx = null; // { kind: 'cover'|'fabric', overrideKey, targetKey, label }
    let visualPhotoInFlight = false;

    function normalizeVisualPhotoDataUrl(file, maxSide, quality) {
        return new Promise((resolve, reject) => {
            if (!file) return reject(new Error('Sin archivo.'));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.onload = () => {
                const rawDataUrl = String(reader.result || '');
                if (typeof Image === 'undefined' || typeof document === 'undefined' || !document.createElement) {
                    resolve(rawDataUrl);
                    return;
                }
                const img = new Image();
                img.onerror = () => resolve(rawDataUrl);
                img.onload = () => {
                    try {
                        const w = img.naturalWidth || img.width || 0;
                        const h = img.naturalHeight || img.height || 0;
                        if (!w || !h) { resolve(rawDataUrl); return; }
                        const cap = Number(maxSide) || 1100;
                        const scale = Math.min(1, cap / Math.max(w, h));
                        const tw = Math.max(1, Math.round(w * scale));
                        const th = Math.max(1, Math.round(h * scale));
                        const cvs = document.createElement('canvas');
                        cvs.width = tw;
                        cvs.height = th;
                        const ctx = cvs.getContext('2d');
                        if (!ctx) { resolve(rawDataUrl); return; }
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, tw, th);
                        ctx.drawImage(img, 0, 0, tw, th);
                        resolve(cvs.toDataURL('image/jpeg', typeof quality === 'number' ? quality : 0.84));
                    } catch (eCvs) {
                        resolve(rawDataUrl);
                    }
                };
                img.src = rawDataUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    function updateVisualPhotoPickerPreview(rawUrl) {
        const wrap = document.getElementById('visualPhotoPreviewWrap');
        const img = document.getElementById('visualPhotoPreviewImg');
        const clrBtn = document.getElementById('visualPhotoClearBtn');
        const src = resolveVisualImgSrc(rawUrl, 600);
        if (wrap && img) {
            if (src) {
                img.src = src;
                wrap.classList.remove('hidden');
            } else {
                img.src = '';
                wrap.classList.add('hidden');
            }
        }
        if (clrBtn) clrBtn.classList.toggle('hidden', !src);
    }

    async function persistVisualPhotoOverride(overrideKey, kind, displayLabel, photoUrl, opMode) {
        const k = String(overrideKey || '').trim().toUpperCase();
        if (!k) return { ok: false, error: 'Clave inválida.' };
        const op = opMode === 'DELETE' ? 'DELETE' : 'SAVE';
        const nextUrl = op === 'DELETE' ? '' : sanitizeVisualOverrideUrl(cleanStr(photoUrl));
        if (op === 'SAVE' && !nextUrl) {
            return { ok: false, error: 'URL de imagen inválida (no se permiten enlaces temporales blob: ni data:).' };
        }
        const categoryTag = kind === 'fabric' ? 'FABRIC_SWATCH' : (kind === 'wood' ? 'WOOD_SWATCH' : 'VISUAL_COVER');

        // Actualizar de inmediato localmente para respuesta instantánea
        const nextMap = Object.assign({}, invProductOverridesMap || {});
        if (op === 'DELETE') {
            delete nextMap[k];
        } else {
            nextMap[k] = {
                sku: k,
                status: 'VISIBLE',
                name: cleanStr(displayLabel).slice(0, 140),
                category: categoryTag,
                price: null,
                note: nextUrl,
                updatedBy: (activeAdvisorSession && activeAdvisorSession.correo) || '',
                updatedAt: new Date().toISOString()
            };
        }
        saveLocalProductOverridesMap(nextMap);
        rerenderCatalogAfterOverrideChange(true);

        // Sincronizar a _INV_PRODUCT_OVERRIDES en Google Sheets (visible para todos los dispositivos y asesores)
        if (!activeAdvisorSession || !activeAdvisorSession.authToken) {
            return { ok: true, localOnly: true };
        }
        const res = await callInvWebAppPost('inv_product_override_save', {
            authToken: activeAdvisorSession.authToken || '',
            advisorEmail: activeAdvisorSession.correo || '',
            sku: k,
            op: op === 'DELETE' ? 'DELETE' : 'RESTORE',
            name: cleanStr(displayLabel).slice(0, 140),
            category: categoryTag,
            note: nextUrl
        }, 20000);
        if (res && res.ok) {
            return { ok: true, synced: true };
        }
        return { ok: false, error: (res && res.error) || 'Guardado localmente (no se pudo sincronizar con la nube).' };
    }

    window.openVisualPhotoPicker = function (kind, targetKey, displayLabel) {
        if (!isVisualPhotoEditorAllowed()) return;
        const kMode = kind === 'fabric' ? 'fabric' : (kind === 'wood' ? 'wood' : 'cover');
        const overrideKey = kMode === 'fabric'
            ? buildFabricSwatchOverrideKey(targetKey)
            : (kMode === 'wood' ? buildWoodSwatchOverrideKey(targetKey) : buildVisualCoverOverrideKey(targetKey));
        if (!overrideKey) return;

        visualPhotoPickerCtx = {
            kind: kMode,
            overrideKey: overrideKey,
            targetKey: String(targetKey || ''),
            label: cleanStr(displayLabel || targetKey)
        };

        const modal = document.getElementById('visualPhotoPickerModal');
        const eyebrow = document.getElementById('visualPhotoPickerEyebrow');
        const titleEl = document.getElementById('visualPhotoPickerTitle');
        const hintEl = document.getElementById('visualPhotoPickerHint');
        const urlInp = document.getElementById('visualPhotoUrlInput');
        const fileInp = document.getElementById('visualPhotoFileInput');

        const existingUrl = getVisualOverridePhotoUrl(overrideKey);
        if (eyebrow) {
            eyebrow.textContent = kMode === 'fabric'
                ? 'TELA / COLOR · GLOBAL'
                : (kMode === 'wood' ? 'MADERA / ACABADO · GLOBAL' : 'SOLO VISUAL EN INICIO · NO ALTERA SKUS');
        }
        if (titleEl) {
            titleEl.textContent = (kMode === 'fabric' ? '🧵 Tela: ' : (kMode === 'wood' ? '🪵 Madera: ' : '📷 Portada: ')) + visualPhotoPickerCtx.label;
        }
        if (hintEl) {
            hintEl.textContent = kMode === 'fabric'
                ? 'Esta foto de tela aparecerá junto al color "' + visualPhotoPickerCtx.label + '" en este modelo y en cualquier otro modelo con la misma tela.'
                : (kMode === 'wood'
                    ? 'Esta foto de madera aparecerá junto al acabado "' + visualPhotoPickerCtx.label + '" en mesas, recámaras y muebles con esta madera.'
                    : 'Esta foto se mostrará únicamente en la tarjeta inicial de "' + visualPhotoPickerCtx.label + '" sin modificar la foto individual de ningún módulo ni las cotizaciones.');
        }
        if (urlInp) urlInp.value = existingUrl;
        if (fileInp) fileInp.value = '';
        updateVisualPhotoPickerPreview(existingUrl);
        setSettingsStatusBox('visualPhotoStatus', '', 'ok');

        if (modal) {
            modal.classList.add('open');
            notifyInvBackStatePush('visual_photo_picker');
        }
    };

    window.closeVisualPhotoPicker = function () {
        if (visualPhotoInFlight) return;
        const modal = document.getElementById('visualPhotoPickerModal');
        if (modal) modal.classList.remove('open');
        visualPhotoPickerCtx = null;
    };

    window.triggerVisualPhotoFileInput = function () {
        if (visualPhotoInFlight) return;
        const fileInp = document.getElementById('visualPhotoFileInput');
        if (fileInp) fileInp.click();
    };

    window.onVisualPhotoFileSelected = async function (inputEl) {
        if (visualPhotoInFlight || !visualPhotoPickerCtx || !isVisualPhotoEditorAllowed()) return;
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const ctx = Object.assign({}, visualPhotoPickerCtx);
        const upBtn = document.getElementById('visualPhotoUploadBtn');
        const urlInp = document.getElementById('visualPhotoUrlInput');

        visualPhotoInFlight = true;
        if (upBtn) { upBtn.disabled = true; upBtn.textContent = 'Subiendo foto a Drive...'; }
        setSettingsStatusBox('visualPhotoStatus', 'Optimizando y subiendo imagen a Drive...', 'warn');

        try {
            const maxSide = (ctx.kind === 'fabric' || ctx.kind === 'wood') ? 640 : CANONICAL_SQUARE_UPLOAD_PX;
            const dataUrl = await normalizeVisualPhotoDataUrl(file, maxSide, 0.86);
            updateVisualPhotoPickerPreview(dataUrl);

            let authTok = recoverStoredInvAuthToken(activeAdvisorSession);
            if (!authTok) {
                authTok = await renewInvAuthTokenIfPossible(activeAdvisorSession, false);
            }
            const buildVisPayload = function (tok) {
                return {
                    authToken: tok || (activeAdvisorSession && activeAdvisorSession.authToken) || '',
                    sheetTab: (activeAdvisorSession && activeAdvisorSession.sheetTab) || '',
                    advisorEmail: (activeAdvisorSession && activeAdvisorSession.correo) || '',
                    advisorName: (activeAdvisorSession && activeAdvisorSession.nombre) || '',
                    sku: ctx.overrideKey,
                    productName: (ctx.kind === 'fabric' ? 'TELA ' : (ctx.kind === 'wood' ? 'MADERA ' : 'PORTADA ')) + ctx.label,
                    categoria: ctx.kind === 'fabric' ? 'TELAS' : (ctx.kind === 'wood' ? 'MADERAS' : 'SALAS'),
                    tipo: ctx.kind === 'fabric' ? 'TELA' : (ctx.kind === 'wood' ? 'MADERA' : 'PORTADA'),
                    targetFolderId: FOTOS_NUEVAS_CARGADO_FOLDER_ID,
                    driveOnly: true,
                    skipSheetWrite: true,
                    dataUrl: dataUrl
                };
            };

            let res = await callInvWebAppPost('inv_upload_product_photo', buildVisPayload(authTok), 40000, true);
            if (res && (res.retryable || res.rateLimited)) {
                await new Promise(function (r) { setTimeout(r, 900); });
                res = await callInvWebAppPost('inv_upload_product_photo', buildVisPayload(authTok), 40000, true);
            }
            if (res && res.authRequired) {
                const renewedTok = await renewInvAuthTokenIfPossible(activeAdvisorSession, true);
                if (renewedTok) {
                    res = await callInvWebAppPost('inv_upload_product_photo', buildVisPayload(renewedTok), 40000, true);
                }
            }

            if (res && res.authRequired) {
                setSettingsStatusBox('visualPhotoStatus', res.error || 'Confirma tu contraseña para subir fotos.', 'err');
                promptSessionReauth(res.error || 'Confirma tu contraseña para continuar.', null);
                return;
            }
            const fid = cleanStr((res && res.fileId) || (res && res.driveUrl && extractDriveFileId(res.driveUrl)));
            const driveUrl = cleanStr(res && res.driveUrl) || (fid ? ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing') : '');
            if (!res || !res.ok || !driveUrl) {
                setSettingsStatusBox('visualPhotoStatus', (res && res.error) || 'No se pudo subir la imagen a Drive.', 'err');
                return;
            }

            if (urlInp) urlInp.value = driveUrl;
            updateVisualPhotoPickerPreview(driveUrl);
            const saveRes = await persistVisualPhotoOverride(ctx.overrideKey, ctx.kind, ctx.label, driveUrl, 'SAVE');
            if (saveRes && saveRes.ok) {
                setSettingsStatusBox('visualPhotoStatus', '✓ Foto guardada y sincronizada en todos los dispositivos.', 'ok');
            } else {
                setSettingsStatusBox('visualPhotoStatus', (saveRes && saveRes.error) || 'Foto subida, pero falló la sincronización.', 'warn');
            }
        } catch (err) {
            setSettingsStatusBox('visualPhotoStatus', (err && err.message) || 'Error al subir la foto.', 'err');
        } finally {
            visualPhotoInFlight = false;
            if (inputEl) inputEl.value = '';
            if (upBtn) { upBtn.disabled = false; upBtn.textContent = '📷 Subir foto desde celular / PC'; }
        }
    };

    window.saveVisualPhotoFromUrl = async function () {
        if (visualPhotoInFlight || !visualPhotoPickerCtx || !isVisualPhotoEditorAllowed()) return;
        const urlInp = document.getElementById('visualPhotoUrlInput');
        const rawUrl = sanitizeVisualOverrideUrl(cleanStr(urlInp && urlInp.value));
        if (!rawUrl) {
            setSettingsStatusBox('visualPhotoStatus', 'Pega un enlace válido que empiece con https:// (no se permiten enlaces blob: ni data:)', 'err');
            return;
        }
        const ctx = Object.assign({}, visualPhotoPickerCtx);
        visualPhotoInFlight = true;
        setSettingsStatusBox('visualPhotoStatus', 'Guardando enlace...', 'warn');
        try {
            updateVisualPhotoPickerPreview(rawUrl);
            const saveRes = await persistVisualPhotoOverride(ctx.overrideKey, ctx.kind, ctx.label, rawUrl, 'SAVE');
            if (saveRes && saveRes.ok) {
                setSettingsStatusBox('visualPhotoStatus', '✓ Foto guardada y sincronizada.', 'ok');
            } else {
                setSettingsStatusBox('visualPhotoStatus', (saveRes && saveRes.error) || 'Guardada localmente.', 'warn');
            }
        } finally {
            visualPhotoInFlight = false;
        }
    };

    window.clearVisualPhotoOverride = async function () {
        if (visualPhotoInFlight || !visualPhotoPickerCtx || !isVisualPhotoEditorAllowed()) return;
        const ctx = Object.assign({}, visualPhotoPickerCtx);
        visualPhotoInFlight = true;
        setSettingsStatusBox('visualPhotoStatus', 'Quitando foto...', 'warn');
        try {
            const urlInp = document.getElementById('visualPhotoUrlInput');
            if (urlInp) urlInp.value = '';
            updateVisualPhotoPickerPreview('');
            const saveRes = await persistVisualPhotoOverride(ctx.overrideKey, ctx.kind, ctx.label, '', 'DELETE');
            if (saveRes && saveRes.ok) {
                setSettingsStatusBox('visualPhotoStatus', '✓ Foto visual eliminada.', 'ok');
            } else {
                setSettingsStatusBox('visualPhotoStatus', (saveRes && saveRes.error) || 'Eliminada localmente.', 'warn');
            }
        } finally {
            visualPhotoInFlight = false;
        }
    };

    const _visLightboxZoom = { scale: 1, x: 0, y: 0, bound: false, dragging: false, startX: 0, startY: 0, origX: 0, origY: 0, pinchDist: 0, pinchScale: 1, pinchOrigX: 0, pinchOrigY: 0, pinchStartFx: 0, pinchStartFy: 0, lastTapMs: 0 };

    function getStageCenterOffset(stage, clientX, clientY) {
        if (!stage || typeof stage.getBoundingClientRect !== 'function') return { fx: 0, fy: 0 };
        const rect = stage.getBoundingClientRect();
        return {
            fx: (Number(clientX) || 0) - (rect.left + rect.width / 2),
            fy: (Number(clientY) || 0) - (rect.top + rect.height / 2)
        };
    }

    function applyVisualLightboxZoomTransform() {
        const img = document.getElementById('visualPhotoLightboxImg');
        const stage = document.getElementById('visualPhotoLightboxStage');
        const sc = Math.max(1, Math.min(4, Math.round(_visLightboxZoom.scale * 100) / 100));
        _visLightboxZoom.scale = sc;
        if (sc <= 1.01) {
            _visLightboxZoom.scale = 1;
            _visLightboxZoom.x = 0;
            _visLightboxZoom.y = 0;
        } else {
            const baseW = (img && img.offsetWidth) || (stage && stage.clientWidth) || 320;
            const baseH = (img && img.offsetHeight) || (stage && stage.clientHeight) || 320;
            const maxX = Math.max(0, (baseW * (sc - 1)) / 2);
            const maxY = Math.max(0, (baseH * (sc - 1)) / 2);
            _visLightboxZoom.x = Math.max(-maxX, Math.min(maxX, _visLightboxZoom.x));
            _visLightboxZoom.y = Math.max(-maxY, Math.min(maxY, _visLightboxZoom.y));
        }
        if (img && img.style) {
            img.style.transform = 'translate3d(' + _visLightboxZoom.x + 'px,' + _visLightboxZoom.y + 'px,0) scale(' + _visLightboxZoom.scale + ')';
        }
        if (stage && stage.classList) {
            stage.classList.toggle('is-zoomed', _visLightboxZoom.scale > 1.01);
        }
    }

    function zoomVisualLightboxAroundPoint(targetScale, clientX, clientY) {
        const stage = document.getElementById('visualPhotoLightboxStage');
        const oldScale = _visLightboxZoom.scale || 1;
        const newScale = Math.max(1, Math.min(4, Number(targetScale) || 1));
        if (newScale <= 1.01) {
            window.resetVisualLightboxZoom();
            return;
        }
        const pt = getStageCenterOffset(stage, clientX, clientY);
        const ratio = newScale / oldScale;
        _visLightboxZoom.x = pt.fx - (pt.fx - _visLightboxZoom.x) * ratio;
        _visLightboxZoom.y = pt.fy - (pt.fy - _visLightboxZoom.y) * ratio;
        _visLightboxZoom.scale = newScale;
        applyVisualLightboxZoomTransform();
    }

    window.resetVisualLightboxZoom = function () {
        _visLightboxZoom.scale = 1;
        _visLightboxZoom.x = 0;
        _visLightboxZoom.y = 0;
        applyVisualLightboxZoomTransform();
    };

    function bindVisualLightboxZoomGesturesOnce() {
        if (_visLightboxZoom.bound) return;
        const stage = document.getElementById('visualPhotoLightboxStage');
        if (!stage || typeof stage.addEventListener !== 'function') return;
        _visLightboxZoom.bound = true;
        const touchDist = (t) => Math.hypot((t[0].clientX - t[1].clientX), (t[0].clientY - t[1].clientY));
        const touchMid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

        stage.addEventListener('wheel', function (e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            const step = (e && e.deltaY < 0) ? 0.35 : -0.35;
            zoomVisualLightboxAroundPoint((_visLightboxZoom.scale || 1) + step, e.clientX, e.clientY);
        }, { passive: false });

        stage.addEventListener('dblclick', function (e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            if (_visLightboxZoom.scale > 1.05) window.resetVisualLightboxZoom();
            else zoomVisualLightboxAroundPoint(2.5, e.clientX, e.clientY);
        });

        stage.addEventListener('mousedown', function (e) {
            if (!e || e.button !== 0 || _visLightboxZoom.scale <= 1.01) return;
            _visLightboxZoom.dragging = true;
            _visLightboxZoom.startX = e.clientX;
            _visLightboxZoom.startY = e.clientY;
            _visLightboxZoom.origX = _visLightboxZoom.x;
            _visLightboxZoom.origY = _visLightboxZoom.y;
            if (typeof e.preventDefault === 'function') e.preventDefault();
        });

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('mousemove', function (e) {
                if (!_visLightboxZoom.dragging) return;
                _visLightboxZoom.x = _visLightboxZoom.origX + (e.clientX - _visLightboxZoom.startX);
                _visLightboxZoom.y = _visLightboxZoom.origY + (e.clientY - _visLightboxZoom.startY);
                applyVisualLightboxZoomTransform();
            });
            window.addEventListener('mouseup', function () {
                _visLightboxZoom.dragging = false;
            });
        }

        stage.addEventListener('touchstart', function (e) {
            if (!e || !e.touches) return;
            if (e.touches.length === 2) {
                const mid = touchMid(e.touches);
                const pt = getStageCenterOffset(stage, mid.x, mid.y);
                _visLightboxZoom.dragging = false;
                _visLightboxZoom.pinchDist = touchDist(e.touches);
                _visLightboxZoom.pinchScale = _visLightboxZoom.scale;
                _visLightboxZoom.pinchOrigX = _visLightboxZoom.x;
                _visLightboxZoom.pinchOrigY = _visLightboxZoom.y;
                _visLightboxZoom.pinchStartFx = pt.fx;
                _visLightboxZoom.pinchStartFy = pt.fy;
                if (typeof e.preventDefault === 'function') e.preventDefault();
            } else if (e.touches.length === 1) {
                const now = Date.now();
                const tx = e.touches[0].clientX;
                const ty = e.touches[0].clientY;
                if (now - _visLightboxZoom.lastTapMs < 280) {
                    _visLightboxZoom.lastTapMs = 0;
                    if (_visLightboxZoom.scale > 1.05) window.resetVisualLightboxZoom();
                    else zoomVisualLightboxAroundPoint(2.5, tx, ty);
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    return;
                }
                _visLightboxZoom.lastTapMs = now;
                if (_visLightboxZoom.scale > 1.01) {
                    _visLightboxZoom.dragging = true;
                    _visLightboxZoom.startX = tx;
                    _visLightboxZoom.startY = ty;
                    _visLightboxZoom.origX = _visLightboxZoom.x;
                    _visLightboxZoom.origY = _visLightboxZoom.y;
                }
            }
        }, { passive: false });

        stage.addEventListener('touchmove', function (e) {
            if (!e || !e.touches) return;
            if (e.touches.length === 2 && _visLightboxZoom.pinchDist > 0) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                const mid = touchMid(e.touches);
                const curPt = getStageCenterOffset(stage, mid.x, mid.y);
                const newScale = Math.max(1, Math.min(4, _visLightboxZoom.pinchScale * (touchDist(e.touches) / _visLightboxZoom.pinchDist)));
                const ratio = newScale / (_visLightboxZoom.pinchScale || 1);
                _visLightboxZoom.scale = newScale;
                _visLightboxZoom.x = curPt.fx - (_visLightboxZoom.pinchStartFx - _visLightboxZoom.pinchOrigX) * ratio;
                _visLightboxZoom.y = curPt.fy - (_visLightboxZoom.pinchStartFy - _visLightboxZoom.pinchOrigY) * ratio;
                applyVisualLightboxZoomTransform();
            } else if (e.touches.length === 1 && _visLightboxZoom.dragging && _visLightboxZoom.scale > 1.01) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                _visLightboxZoom.x = _visLightboxZoom.origX + (e.touches[0].clientX - _visLightboxZoom.startX);
                _visLightboxZoom.y = _visLightboxZoom.origY + (e.touches[0].clientY - _visLightboxZoom.startY);
                applyVisualLightboxZoomTransform();
            }
        }, { passive: false });

        stage.addEventListener('touchend', function (e) {
            if (!e || !e.touches || e.touches.length < 2) _visLightboxZoom.pinchDist = 0;
            if (!e || !e.touches || e.touches.length === 0) _visLightboxZoom.dragging = false;
        });
    }

    let _visLightboxHdReqSeq = 0;

    window.openVisualPhotoLightbox = function (rawUrl, caption) {
        const src = resolveVisualImgSrc(rawUrl, 1200) || (typeof resolveDriveOrImgUrl === 'function' ? resolveDriveOrImgUrl(rawUrl) : '');
        if (!src) return;
        const fid = extractDriveFileId(rawUrl);
        const rev = extractDrivePhotoRev(rawUrl);
        const modal = document.getElementById('visualPhotoLightboxModal');
        const img = document.getElementById('visualPhotoLightboxImg');
        const cap = document.getElementById('visualPhotoLightboxCaption');
        bindVisualLightboxZoomGesturesOnce();
        window.resetVisualLightboxZoom();
        const hdSeq = ++_visLightboxHdReqSeq;
        if (img) {
            img.setAttribute('data-fb-step', '0');
            img.setAttribute('data-fallback-w', '2400');
            if (fid) img.setAttribute('data-fid', fid);
            else img.removeAttribute('data-fid');
            if (rev) img.setAttribute('data-rev', rev);
            else img.removeAttribute('data-rev');
            img.onerror = function () {
                if (typeof window.__invHandleSwatchImgError === 'function') {
                    window.__invHandleSwatchImgError(img);
                }
            };
            img.style.display = '';
            img.src = src;
            // Carga progresiva a resolución original completa (=s0, respaldo =w2400) para zoom ultra nítido
            if (fid && typeof Image === 'function') {
                const revQ = rev ? ('?v=' + encodeURIComponent(rev)) : '';
                const hdOrigUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=s0' + revQ;
                const hdAltUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w2400' + revQ;
                const tryUpgradeHd = function (targetUrl, fallbackUrl) {
                    const loader = new Image();
                    loader.referrerPolicy = 'no-referrer';
                    loader.crossOrigin = 'anonymous';
                    loader.onload = function () {
                        const stillValid = hdSeq === _visLightboxHdReqSeq && modal && modal.classList.contains('open') && img.getAttribute('data-fid') === fid;
                        if (stillValid) {
                            img.src = targetUrl;
                        }
                        loader.onload = null;
                        loader.onerror = null;
                        try { loader.src = ''; } catch (eClr) {}
                    };
                    loader.onerror = function () {
                        const shouldRetry = Boolean(fallbackUrl && hdSeq === _visLightboxHdReqSeq && modal && modal.classList.contains('open'));
                        loader.onload = null;
                        loader.onerror = null;
                        try { loader.src = ''; } catch (eClr2) {}
                        if (shouldRetry) {
                            tryUpgradeHd(fallbackUrl, '');
                        }
                    };
                    loader.src = targetUrl;
                };
                tryUpgradeHd(hdOrigUrl, hdAltUrl);
            }
        }
        if (cap) cap.textContent = cleanStr(caption || 'Vista previa');
        if (modal) {
            modal.classList.add('open');
            notifyInvBackStatePush('visual_photo_lightbox');
        }
    };

    window.closeVisualPhotoLightbox = function () {
        _visLightboxHdReqSeq++;
        const modal = document.getElementById('visualPhotoLightboxModal');
        const img = document.getElementById('visualPhotoLightboxImg');
        if (modal) modal.classList.remove('open');
        window.resetVisualLightboxZoom();
        if (img) img.src = '';
    };

    let _invVideoFallbackTimer = null;
    const _invVideoBlobCache = new Map();
    const _invVideoPrefetchInFlight = new Map();
    const INV_VIDEO_BLOB_CACHE_MAX = 6;

    function cacheInvVideoBlobUrl(key, blobUrl) {
        if (!key || !blobUrl) return;
        if (_invVideoBlobCache.has(key)) {
            const old = _invVideoBlobCache.get(key);
            if (old && old !== blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                try { URL.revokeObjectURL(old); } catch (eRev) {}
            }
            _invVideoBlobCache.delete(key);
        }
        _invVideoBlobCache.set(key, blobUrl);
        while (_invVideoBlobCache.size > INV_VIDEO_BLOB_CACHE_MAX) {
            const oldestKey = _invVideoBlobCache.keys().next().value;
            const oldestUrl = _invVideoBlobCache.get(oldestKey);
            _invVideoBlobCache.delete(oldestKey);
            if (oldestUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                try { URL.revokeObjectURL(oldestUrl); } catch (eRev2) {}
            }
        }
    }

    function fetchProductVideoBlobCached(spec) {
        if (!spec || !spec.src) return Promise.resolve('');
        const cacheKey = spec.fileId || spec.src;
        const existing = _invVideoBlobCache.get(cacheKey);
        if (existing) return Promise.resolve(existing);
        if (_invVideoPrefetchInFlight.has(cacheKey)) return _invVideoPrefetchInFlight.get(cacheKey);
        if (typeof fetch !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
            return Promise.resolve('');
        }
        const tryFetchUrl = function (targetUrl) {
            return fetch(targetUrl, { mode: 'cors', credentials: 'omit' }).then(function (res) {
                if (!res || !res.ok) throw new Error('http_' + (res ? res.status : 0));
                const ct = (res.headers && typeof res.headers.get === 'function') ? String(res.headers.get('content-type') || '').toLowerCase() : '';
                if (ct.indexOf('text/html') !== -1) throw new Error('html_interstitial');
                return res.arrayBuffer().then(function (buf) {
                    if (!buf || !buf.byteLength) throw new Error('empty_video');
                    const mime = (ct && ct.indexOf('video/') === 0) ? ct.split(';')[0].trim() : 'video/mp4';
                    const blob = new Blob([buf], { type: mime });
                    const blobUrl = URL.createObjectURL(blob);
                    cacheInvVideoBlobUrl(cacheKey, blobUrl);
                    return blobUrl;
                });
            });
        };
        const prom = tryFetchUrl(spec.src)
            .catch(function () { return spec.altSrc ? tryFetchUrl(spec.altSrc) : ''; })
            .catch(function () { return ''; })
            .finally(function () { _invVideoPrefetchInFlight.delete(cacheKey); });
        _invVideoPrefetchInFlight.set(cacheKey, prom);
        return prom;
    }

    function refreshDetailProductVideoButton(it) {
        const btn = document.getElementById('detPlayVideoBtn');
        if (!btn) return;
        const sku = it && it.s ? String(it.s).trim().toUpperCase() : '';
        const vidUrl = sku ? getProductVideoUrlForSku(sku) : '';
        if (vidUrl) {
            if (typeof btn.setAttribute === 'function') btn.setAttribute('data-sku', sku);
            if (btn.classList && typeof btn.classList.remove === 'function') btn.classList.remove('hidden');
            // Solo precargar Blob si es enlace legacy de Drive; URLs de streaming directo (creata-videos / MP4) cargan por HTTP Range al instante
            try {
                const spec = buildPlayableVideoSpec(vidUrl);
                if (spec && spec.src && spec.fileId && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
                    fetchProductVideoBlobCached(spec);
                }
            } catch (ePre) {}
        } else {
            if (typeof btn.removeAttribute === 'function') btn.removeAttribute('data-sku');
            if (btn.classList && typeof btn.classList.add === 'function') btn.classList.add('hidden');
        }
    }

    function getProductPosterUrlForVideo(sku) {
        try {
            const item = (sku && typeof findItemBySku === 'function') ? findItemBySku(sku) : (typeof currentDetailItem !== 'undefined' ? currentDetailItem : null);
            const rawPhoto = item && item.f ? String(item.f).trim() : '';
            if (!rawPhoto) return '';
            return resolveVisualImgSrc(rawPhoto, 800) || '';
        } catch (e) {
            return '';
        }
    }

    window.openProductVideoModal = function (skuOrUrl) {
        const rawArg = cleanStr(skuOrUrl);
        if (!rawArg) return;
        let url = '';
        let sku = '';
        if (/^https?:\/\//i.test(rawArg)) {
            url = sanitizeVisualOverrideUrl(rawArg);
        } else {
            sku = rawArg.toUpperCase().replace(/^VVID:/i, '');
            url = getProductVideoUrlForSku(sku);
        }
        if (!url) return;
        const spec = buildPlayableVideoSpec(url);
        if (!spec || !spec.src) return;
        const modal = document.getElementById('productVideoModal');
        const stage = document.getElementById('productVideoModalStage');
        if (!modal || !stage) return;
        if (_invVideoFallbackTimer) { clearTimeout(_invVideoFallbackTimer); _invVideoFallbackTimer = null; }

        // Abrir el modal ANTES de insertar/reproducir el <video> (evita que Android WebView rechace play() con display:none)
        modal.classList.add('open');
        notifyInvBackStatePush('product_video_modal');

        const cacheKey = spec.fileId || spec.src;
        const cachedBlobUrl = _invVideoBlobCache.get(cacheKey) || '';
        const posterUrl = getProductPosterUrlForVideo(sku);
        const posterAttr = posterUrl ? (' poster="' + escapeHtml(posterUrl) + '"') : '';
        const isDirectStream = !spec.fileId;
        const initialSrc = cachedBlobUrl || (isDirectStream ? spec.src : '');

        stage.innerHTML =
            '<video class="inv-video-modal-video"' +
            (initialSrc ? (' src="' + escapeHtml(initialSrc) + '"') : '') +
            posterAttr +
            ' autoplay muted loop playsinline webkit-playsinline preload="auto" ' +
            'disablePictureInPicture disableRemotePlayback oncontextmenu="return false"></video>';

        const vidEl = stage.querySelector ? stage.querySelector('video') : null;
        if (!vidEl) return;

        const enforceMuted = function () {
            try {
                if (!vidEl.muted) vidEl.muted = true;
                vidEl.defaultMuted = true;
                if (vidEl.volume !== 0) vidEl.volume = 0;
            } catch (eVol) {}
        };
        const safePlay = function () {
            if (!modal.classList.contains('open')) return;
            enforceMuted();
            try {
                const p = vidEl.play && vidEl.play();
                if (p && typeof p.catch === 'function') p.catch(function () {});
            } catch (ePl) {}
        };
        enforceMuted();
        vidEl.onvolumechange = enforceMuted;
        vidEl.onloadedmetadata = safePlay;
        vidEl.onloadeddata = safePlay;
        vidEl.oncanplay = safePlay;

        // Streaming directo (GitHub Pages creata-videos / MP4 HTTPS) o Blob ya cacheado: iniciar síncronamente dentro del toque
        if (initialSrc) {
            safePlay();
            return;
        }

        // Enlace legacy de Drive: intentar Blob CORS
        fetchProductVideoBlobCached(spec).then(function (blobUrl) {
            if (!modal.classList.contains('open') || !vidEl.isConnected) return;
            if (blobUrl) {
                try { vidEl.removeAttribute('crossorigin'); } catch (eAttr) {}
                vidEl.src = blobUrl;
                enforceMuted();
                try { vidEl.load && vidEl.load(); } catch (eLd) {}
                safePlay();
            } else {
                try { vidEl.setAttribute('crossorigin', 'anonymous'); } catch (eCr) {}
                vidEl.src = spec.src;
                enforceMuted();
                try { vidEl.load && vidEl.load(); } catch (eLd2) {}
                safePlay();
            }
        });
    };

    window.openCurrentDetailProductVideo = function () {
        const btn = document.getElementById('detPlayVideoBtn');
        const sku = (btn && btn.getAttribute('data-sku')) || (currentDetailItem && currentDetailItem.s) || '';
        if (!sku) return;
        const label = (currentDetailItem && currentDetailItem.n) ? (sku + ' · ' + currentDetailItem.n) : '';
        window.openProductVideoModal(sku, label);
    };

    window.closeProductVideoModal = function () {
        if (_invVideoFallbackTimer) { clearTimeout(_invVideoFallbackTimer); _invVideoFallbackTimer = null; }
        const modal = document.getElementById('productVideoModal');
        const stage = document.getElementById('productVideoModalStage');
        if (modal) modal.classList.remove('open');
        if (stage) stage.innerHTML = '';
    };

    async function fetchProductOverridesLiveGviz() {
        if (!META || !META.sheetId || typeof fetch !== 'function') return null;
        const urls = [
            'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(META.sheetId) + '/gviz/tq?tqx=out:csv&headers=0&gid=645650207&_t=' + Date.now(),
            'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(META.sheetId) + '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent('_INV_PRODUCT_OVERRIDES') + '&_t=' + Date.now()
        ];
        for (let u = 0; u < urls.length; u++) {
            try {
                const resp = await fetch(urls[u], { cache: 'no-store' });
                if (!resp || !resp.ok) continue;
                const txt = await resp.text();
                if (!txt || txt.trim().startsWith('<!DOCTYPE') || txt.trim().startsWith('<html')) continue;
                const rows = parseCsvText(txt);
                if (!Array.isArray(rows) || rows.length < 2) continue;
                const firstSkuCell = cleanStr(rows[0] && rows[0][0]).toUpperCase();
                if (firstSkuCell !== 'SKU' && firstSkuCell.indexOf('VFAB:') !== 0 && firstSkuCell.indexOf('VCOV:') !== 0 && firstSkuCell.indexOf('VWOD:') !== 0 && firstSkuCell.indexOf('VVID:') !== 0) continue;
                const startIdx = firstSkuCell === 'SKU' ? 1 : 0;
                const mapOut = {};
                for (let i = startIdx; i < rows.length; i++) {
                    const r = rows[i] || [];
                    const sku = cleanStr(r[0]).toUpperCase();
                    if (!sku) continue;
                    const statusRaw = cleanStr(r[1] || 'VISIBLE').toUpperCase();
                    const noteStr = cleanStr(r[5]);
                    if (/^V(?:FAB|COV|WOD):/i.test(sku) && (/^blob:/i.test(noteStr) || /^data:/i.test(noteStr))) continue;
                    const pRaw = cleanStr(r[4]);
                    const pNum = (pRaw !== '' && isFinite(Number(pRaw))) ? Number(pRaw) : null;
                    mapOut[sku] = {
                        sku: sku,
                        status: (statusRaw === 'ARCHIVADO' || statusRaw === 'ELIMINADO') ? statusRaw : 'VISIBLE',
                        name: cleanStr(r[2]),
                        category: cleanStr(r[3]),
                        price: pNum,
                        note: noteStr,
                        updatedBy: cleanStr(r[6]),
                        updatedAt: cleanStr(r[7])
                    };
                }
                if (Object.keys(mapOut).length > 0) return mapOut;
            } catch (eGvizOv) {}
        }
        return null;
    }

    async function syncProductOverridesFromCloud(forceNow, opts) {
        if (settingsOverridesSyncedOnce && !forceNow) return;
        const isSilentPoll = !!(opts && opts.silent);
        let syncedAny = false;
        const applyOverridesIfChanged = (rawMap) => {
            if (!rawMap || typeof rawMap !== 'object' || Object.keys(rawMap).length === 0) return false;
            const cleanMap = sanitizeProductOverridesMap(rawMap);
            const nextFp = computeOverridesFingerprintInv(cleanMap);
            if (_lastOverridesFingerprintInv && nextFp === _lastOverridesFingerprintInv) {
                return true; // Sin cambios: evitar re-index y reset de paginación (P1-14)
            }
            saveLocalProductOverridesMap(cleanMap);
            rerenderCatalogAfterOverrideChange(isSilentPoll);
            renderSettingsProductOverridesList();
            return true;
        };

        try {
            const gvizMap = await fetchProductOverridesLiveGviz();
            if (applyOverridesIfChanged(gvizMap)) {
                syncedAny = true;
            }
        } catch (eGviz) {}

        if ((!syncedAny || !isSilentPoll) && activeAdvisorSession && !activeAdvisorSession.mustChangeKey && activeAdvisorSession.authToken) {
            try {
                const res = await callInvWebAppPost('inv_product_overrides_get', {
                    authToken: activeAdvisorSession.authToken || '',
                    advisorEmail: activeAdvisorSession.correo || ''
                }, 15000);
                if (res && res.ok && applyOverridesIfChanged(res.overrides)) {
                    syncedAny = true;
                }
            } catch (e) {}
        }

        if (syncedAny) {
            settingsOverridesSyncedOnce = true;
        }
    }

    function getUserMultiStoreList() {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return [];
        if (isEffectiveAdminSession() || isKevinAdvisorPreviewActive()) return [];
        const locs = Array.isArray(activeAdvisorSession.allLocations)
            ? activeAdvisorSession.allLocations.filter(l => l && !l.isGuest)
            : [];
        return locs.length > 1 ? locs : [];
    }

    function renderSettingsRoleAndSections() {
        const titleEl = document.getElementById('settingsModalTitle');
        const subEl = document.getElementById('settingsUserSubtitle');
        const roleSec = document.getElementById('settingsRoleSwitchSection');
        const teamPresenceSec = document.getElementById('settingsTeamPresenceSection');
        const adminPermsSec = document.getElementById('settingsAdminPermsSection');
        const histLinkBtn = document.getElementById('btnSettingsOpenHistorialLink');
        const docSec = document.getElementById('settingsDocNameSection');
        const branchSec = document.getElementById('settingsBranchSection');
        const prodSec = document.getElementById('settingsProductsSection');

        const guestMode = isGuestSession();
        const isAdminAcct = !guestMode && isRealAdminAccount();
        const kevinAdvisor = !guestMode && isKevinAdvisorPreviewActive();
        const effectiveAdmin = isEffectiveAdminSession();
        const roleInfo = getAdvisorRoleInfo();

        if (titleEl) {
            titleEl.textContent = guestMode ? 'Mi cuenta (Invitado)' : 'Configuración';
        }
        if (subEl && activeAdvisorSession) {
            const storeLbl = guestMode
                ? ('Lugar ' + (Number(activeAdvisorSession.guestSlotNum) || 1) + '/' + (Number(activeAdvisorSession.guestMaxPlaces) || MAX_GUEST_PLACES_PER_EMAIL))
                : (kevinAdvisor
                    ? getKevinAdvisorPreviewStore()
                    : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab));
            subEl.textContent = (activeAdvisorSession.nombre || activeAdvisorSession.correo) + ' · ' + roleInfo.puesto + (storeLbl ? (' · ' + storeLbl) : '');
        }

        // 1) Administrativos con VER_CAMBIAR_ROL=SI: interruptor Administrador <-> Asesor
        if (roleSec) {
            const showRoleSwitch = isAdminAcct && hasAdminPerm('cambiarRol');
            roleSec.classList.toggle('hidden', !showRoleSwitch);
            if (showRoleSwitch) {
                const badge = document.getElementById('settingsRoleModeBadge');
                const btnAdm = document.getElementById('btnSettingsRoleAdmin');
                const btnAdv = document.getElementById('btnSettingsRoleAdvisor');
                const storeWrap = document.getElementById('settingsAdvisorPreviewStoreWrap');
                const storeSel = document.getElementById('settingsAdvisorPreviewStoreSelect');
                if (badge) badge.textContent = kevinAdvisor ? 'Vista Asesor' : 'Administrador';
                if (btnAdm) btnAdm.classList.toggle('is-active', !kevinAdvisor);
                if (btnAdv) btnAdv.classList.toggle('is-active', kevinAdvisor);
                if (storeWrap) storeWrap.classList.toggle('hidden', !kevinAdvisor);
                if (storeSel) storeSel.value = getKevinAdvisorPreviewStore();
            }
        }

        // 1b) Administrativos con VER_EQUIPO_Y_INVITADOS=SI: Equipo e Invitados conectados en vivo
        if (teamPresenceSec) {
            const showTeamPresence = isAdminAcct && !kevinAdvisor && hasAdminPerm('equipoInvitados');
            teamPresenceSec.classList.toggle('hidden', !showTeamPresence);
            if (histLinkBtn) {
                histLinkBtn.classList.toggle('hidden', !hasAdminPerm('historial'));
            }
            if (showTeamPresence && typeof window.renderSettingsTeamPresenceList === 'function') {
                window.renderSettingsTeamPresenceList();
            }
        }

        // 1c) Resumen de permisos por columna desde hoja CUENTAS ADMINISTRATIVAS
        if (adminPermsSec) {
            const showAdminPerms = isAdminAcct && !kevinAdvisor;
            adminPermsSec.classList.toggle('hidden', !showAdminPerms);
            if (showAdminPerms) {
                const permsObj = getActiveAdminPermissions() || {};
                const chipsEl = document.getElementById('settingsAdminPermsChips');
                const countBadgeEl = document.getElementById('settingsAdminPermsCountBadge');
                let activeCount = 0;
                const chipsHtml = ADMIN_PERM_COLUMNS_CLIENT.map(function (def) {
                    const enabled = permsObj[def.key] === true;
                    if (enabled) activeCount++;
                    const cls = enabled ? 'inv-settings-pill-live' : 'inv-settings-badge';
                    return '<span class="' + cls + '" title="' + escapeHtml(def.header) + '">' + (enabled ? '✓ ' : '✕ ') + escapeHtml(def.label) + '</span>';
                }).join('');
                if (chipsEl) chipsEl.innerHTML = chipsHtml;
                if (countBadgeEl) countBadgeEl.textContent = activeCount + '/' + ADMIN_PERM_COLUMNS_CLIENT.length + ' activos';
                const cfgUsersBtn = document.getElementById('btnSettingsConfigureUsersPerms');
                if (cfgUsersBtn) {
                    cfgUsersBtn.classList.toggle('hidden', !(isRealKevinOwner() && !kevinAdvisor && hasAdminPerm('historial')));
                }
            }
        }

        // 2) Nombre del documento PDF: visible para asesores y administrativos
        if (docSec) {
            const showDocName = Boolean(activeAdvisorSession && !activeAdvisorSession.mustChangeKey && !guestMode);
            docSec.classList.toggle('hidden', !showDocName);
            if (showDocName) {
                const prefs = readPdfDocNamePrefs();
                const pfxEl = document.getElementById('settingsDocPrefixInput');
                const folEl = document.getElementById('settingsDocIncludeFolio');
                const cliEl = document.getElementById('settingsDocIncludeClient');
                if (pfxEl) pfxEl.value = prefs.prefix;
                if (folEl) folEl.checked = prefs.includeFolio !== false;
                if (cliEl) cliEl.checked = prefs.includeClient !== false;
                window.updateSettingsDocNamePreview();
            }
        }

        const catDocSec = document.getElementById('settingsCatalogDocNameSection');
        if (catDocSec) {
            const showCatDoc = Boolean(activeAdvisorSession && !activeAdvisorSession.mustChangeKey && !guestMode);
            catDocSec.classList.toggle('hidden', !showCatDoc);
            if (showCatDoc) {
                const cp = readCatalogPdfNamePrefs();
                const cPfx = document.getElementById('settingsCatDocPrefixInput');
                const cCli = document.getElementById('settingsCatDocIncludeClient');
                if (cPfx) cPfx.value = cp.prefix;
                if (cCli) cCli.checked = cp.includeClient !== false;
                window.updateSettingsCatalogDocNamePreview();
            }
        }

        const catLinkSec = document.getElementById('settingsCatalogLinkNameSection');
        if (catLinkSec) {
            const showCatLink = Boolean(activeAdvisorSession && !activeAdvisorSession.mustChangeKey && !guestMode);
            catLinkSec.classList.toggle('hidden', !showCatLink);
            if (showCatLink) {
                const lp = readCatalogLinkNamePrefs();
                const lInp = document.getElementById('settingsCatLinkNameInput');
                const lCli = document.getElementById('settingsCatLinkIncludeClient');
                if (lInp) lInp.value = lp.prefix;
                if (lCli) lCli.checked = lp.includeClient !== false;
                window.updateSettingsCatalogLinkNamePreview();
            }
        }

        // 3) Cambiar de bodega / tienda: usuarios en más de 1 hoja de tienda (y en Vista Asesor para previsualizar)
        if (branchSec) {
            const multiLocs = getUserMultiStoreList();
            const showBranch = !guestMode && (multiLocs.length > 1 || kevinAdvisor);
            branchSec.classList.toggle('hidden', !showBranch);
            if (showBranch) {
                const badge = document.getElementById('settingsBranchCountBadge');
                const curTxt = document.getElementById('settingsBranchCurrentText');
                const branchBtn = branchSec.querySelector('button');
                if (kevinAdvisor) {
                    const previewStore = getKevinAdvisorPreviewStore();
                    if (badge) badge.textContent = 'Vista Asesor · 5 tiendas';
                    if (curTxt) curTxt.textContent = 'Tienda / bodega simulada: ' + previewStore + ' (cámbiala arriba en "Tienda para vista de Asesor").';
                    if (branchBtn) {
                        branchBtn.textContent = 'Elegir tienda simulada';
                        branchBtn.onclick = function () {
                            const sel = document.getElementById('settingsAdvisorPreviewStoreSelect');
                            if (sel) { sel.scrollIntoView({ behavior: 'smooth', block: 'center' }); sel.focus(); }
                        };
                    }
                } else {
                    const activeStore = cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab);
                    if (badge) badge.textContent = multiLocs.length + ' tiendas';
                    if (curTxt) curTxt.textContent = 'Tienda / bodega activa: ' + (activeStore || 'Sin asignar') + '.';
                    if (branchBtn) {
                        branchBtn.textContent = 'Cambiar de bodega / tienda';
                        branchBtn.onclick = function () {
                            window.closeSettingsModal();
                            window.openSwitchBranchSelector();
                        };
                    }
                }
            }
        }

        // 4) Gestionar productos (Guardar · Archivar · Eliminar): Administrativos con VER_GESTION_PRODUCTOS=SI
        if (prodSec) {
            const showProds = isAdminAcct && !kevinAdvisor && hasAdminPerm('gestionProductos');
            prodSec.classList.toggle('hidden', !showProds);
            if (showProds) {
                renderSettingsProductOverridesList();
            }
        }
    }

    let settingsTeamPresenceTimer = null;
    let settingsTeamPresenceInFlight = false;

    function stopSettingsTeamPresenceAutoRefresh() {
        if (settingsTeamPresenceTimer) {
            clearInterval(settingsTeamPresenceTimer);
            settingsTeamPresenceTimer = null;
        }
    }

    function startSettingsTeamPresenceAutoRefresh() {
        stopSettingsTeamPresenceAutoRefresh();
        if (!isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('equipoInvitados')) return;
        settingsTeamPresenceTimer = setInterval(function () {
            const modal = document.getElementById('settingsModal');
            if (!modal || !modal.classList.contains('open')) {
                stopSettingsTeamPresenceAutoRefresh();
                return;
            }
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            if (isRealAdminAccount() && !isKevinAdvisorPreviewActive() && hasAdminPerm('equipoInvitados') && typeof window.refreshSettingsTeamPresence === 'function') {
                window.refreshSettingsTeamPresence(false);
            }
        }, 20000);
    }

    // ── Actualización: compara versión de app, motor Atrás y shell contra lo publicado ──
    let invUpdateTimer = null;
    let invUpdateBusy = false;
    function getAndroidNativeBridge() {
        try {
            if (window.AndroidPdfBridge) return window.AndroidPdfBridge;
            if (window.parent && window.parent !== window && window.parent.AndroidPdfBridge) return window.parent.AndroidPdfBridge;
            if (window.top && window.top !== window && window.top.AndroidPdfBridge) return window.top.AndroidPdfBridge;
        } catch (eBr) {}
        return null;
    }
    function getElectronNativeBridge() {
        try {
            if (window.creataNative) return window.creataNative;
            if (window.parent && window.parent !== window && window.parent.creataNative) return window.parent.creataNative;
            if (window.top && window.top !== window && window.top.creataNative) return window.top.creataNative;
        } catch (eEl) {}
        return null;
    }
    function getSameOriginTopWindow() {
        try {
            if (window.top && window.top !== window && window.top.location && window.top.location.origin === location.origin) {
                return window.top;
            }
        } catch (eTop) {}
        return null;
    }
    function getFriendlyPlatformLabel() {
        const p = creataDetectPlatform();
        if (p === 'app_movil') return 'App Android';
        if (p === 'programa_pc') return 'Programa PC';
        if (p === 'app_web') return 'App Web';
        return 'Web';
    }
    const CREATA_APK_DOWNLOAD_URL = 'https://github.com/ikerreyna3942-debug/MCP-REPOCITORIO/releases/download/creata-app-latest/CREATA-App-Android.apk';
    function getAndroidApkVersionCode() {
        try {
            const br = getAndroidNativeBridge();
            if (br && typeof br.getAppVersionCode === 'function') {
                const n = Number(br.getAppVersionCode());
                return Number.isFinite(n) && n > 0 ? n : 0;
            }
        } catch (eVc) {}
        return 0;
    }
    function getAndroidApkVersionName() {
        try {
            const br = getAndroidNativeBridge();
            if (br && typeof br.getAppVersionName === 'function') {
                return cleanStr(br.getAppVersionName());
            }
        } catch (eVn) {}
        return '';
    }
    function canInstallApkInApp() {
        try {
            const br = getAndroidNativeBridge();
            return Boolean(br && typeof br.canInstallApkInApp === 'function' && br.canInstallApkInApp() === true && typeof br.downloadAndInstallApk === 'function');
        } catch (eCan) {
            return false;
        }
    }
    function isOldAndroidApkWithoutNativeBack() {
        try {
            const isApk = creataDetectPlatform() === 'app_movil' && /android/i.test(String((navigator && navigator.userAgent) || ''));
            if (!isApk) return false;
            const br = getAndroidNativeBridge();
            return !(br && typeof br.hasNativeBackNav === 'function' && br.hasNativeBackNav() === true && canInstallApkInApp());
        } catch (eApk) {
            return false;
        }
    }
    function getAndroidApkUpdateMode(pubMinApkCode) {
        try {
            const isApk = creataDetectPlatform() === 'app_movil' && /android/i.test(String((navigator && navigator.userAgent) || ''));
            if (!isApk) return 'none';
            // Solo ofrecer actualización in-app del APK en dispositivos que ya soportan actualización sin desinstalar;
            // en APKs anteriores no obligar al equipo a desinstalar ni trabar la tarjeta en rojo.
            if (!canInstallApkInApp()) return 'ok';
            const minCode = Number(pubMinApkCode || (typeof CREATA_MIN_APK_VERSION_CODE !== 'undefined' ? CREATA_MIN_APK_VERSION_CODE : 0));
            const curCode = getAndroidApkVersionCode();
            if (minCode > 0 && curCode > 0 && curCode < minCode) return 'inapp_apk_update';
            return 'ok';
        } catch (eMode) {
            return 'none';
        }
    }
    window.__creataOnApkUpdateProgress = function (pct, status, msg) {
        const btn = document.getElementById('settingsUpdateBtn');
        const msgEl = document.getElementById('settingsUpdateMsg');
        const st = cleanStr(status);
        const text = cleanStr(msg);
        if (msgEl && text) msgEl.textContent = text;
        if (!btn) return;
        if (st === 'downloading') {
            const p = Number(pct);
            btn.disabled = true;
            btn.textContent = (Number.isFinite(p) && p > 0) ? ('Descargando ' + p + '%…') : 'Descargando…';
        } else if (st === 'permission') {
            btn.disabled = false;
            btn.textContent = 'Activa el permiso y pulsa Actualizar';
        } else if (st === 'installing') {
            btn.disabled = true;
            btn.textContent = 'Instalando…';
        } else if (st === 'error') {
            btn.disabled = false;
            btn.textContent = 'Actualizar';
        }
    };
    window.openCreataApkDownload = function (ev) {
        const url = CREATA_APK_DOWNLOAD_URL;
        try {
            if (canInstallApkInApp()) {
                if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
                const br = getAndroidNativeBridge();
                window.__creataOnApkUpdateProgress(5, 'downloading', 'Descargando actualización de CREATA Muebles…');
                br.downloadAndInstallApk(url);
                return false;
            }
            const topWin = getSameOriginTopWindow();
            if (creataDetectPlatform() === 'app_movil' && topWin) {
                if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
                topWin.location.href = url;
                return false;
            }
        } catch (e) {}
        return true;
    };
    const KEVIN_SIM_OLD_VER_KEY = 'creata_kevin_sim_old_ver_v1';
    function isKevinUpdateTester() {
        try {
            return typeof isRealKevinOwner === 'function'
                && isRealKevinOwner()
                && !(typeof isKevinAdvisorPreviewActive === 'function' && isKevinAdvisorPreviewActive());
        } catch (eKt) {
            return false;
        }
    }
    function getSimulatedOldVersion() {
        if (!isKevinUpdateTester()) return '';
        try {
            return cleanStr(localStorage.getItem(KEVIN_SIM_OLD_VER_KEY) || '');
        } catch (eSim) {
            return '';
        }
    }
    function getEffectiveRunningVersion() {
        return getSimulatedOldVersion() || CREATA_APP_VERSION;
    }
    window.simulateOldVersionForKevinTest = function () {
        if (!isKevinUpdateTester()) return false;
        try {
            localStorage.setItem(KEVIN_SIM_OLD_VER_KEY, 'inv-2026-12-01.0');
            const topWin = getSameOriginTopWindow();
            if (topWin && topWin.localStorage) topWin.localStorage.setItem(KEVIN_SIM_OLD_VER_KEY, 'inv-2026-12-01.0');
        } catch (eSetSim) {}
        if (typeof window.checkInventarioUpdate === 'function') {
            window.checkInventarioUpdate(true);
        }
        return true;
    };
    function paintInvUpdateBox(state, publishedVer, detailMeta) {
        const meta = detailMeta || {};
        const apkMode = getAndroidApkUpdateMode(meta.pubMinApkCode);
        const needsApkUpdate = (apkMode === 'inapp_apk_update');
        const effectiveState = needsApkUpdate ? 'outdated' : state;
        const box = document.getElementById('settingsUpdateSection');
        if (box) box.className = 'inv-settings-section inv-update-box is-' + effectiveState;
        const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
        const btn = document.getElementById('settingsUpdateBtn');
        const simVer = getSimulatedOldVersion();
        if (state === 'checking') {
            set('settingsUpdateBadge', 'Revisando…');
            set('settingsUpdateMsg', 'Comprobando versión publicada en el servidor…');
        } else if (apkMode === 'inapp_apk_update') {
            set('settingsUpdateBadge', 'Nueva app Android');
            set('settingsUpdateMsg', 'Hay una nueva versión de la app Android. Pulsa Actualizar para instalarla encima de la actual (sin desinstalar ni cerrar tu sesión).');
        } else if (state === 'outdated') {
            set('settingsUpdateBadge', 'Desactualizada');
            const staleList = Array.isArray(meta.staleParts) && meta.staleParts.length ? (' (' + meta.staleParts.join(', ') + ')') : '';
            set('settingsUpdateMsg', 'Hay una versión nueva publicada' + staleList + '. Pulsa Actualizar para cargarla.');
        } else if (state === 'ok') {
            set('settingsUpdateBadge', 'Al día');
            set('settingsUpdateMsg', 'Estás en la última versión (' + getFriendlyPlatformLabel() + '). Si notas algo trabado, pulsa Actualizar.');
        } else {
            set('settingsUpdateBadge', 'Sin verificar');
            set('settingsUpdateMsg', 'No se pudo comprobar (sin conexión). Pulsa Actualizar para reintentar.');
        }
        const localBackBuild = (window.CreataBackNav && window.CreataBackNav.build) ? window.CreataBackNav.build : '';
        const apkVerName = getAndroidApkVersionName();
        const verParts = ['Instalada: ' + getEffectiveRunningVersion() + (simVer ? ' (prueba)' : '')];
        if (publishedVer) verParts.push('Publicada: ' + publishedVer);
        if (localBackBuild) verParts.push('Atrás: ' + localBackBuild);
        verParts.push(getFriendlyPlatformLabel() + (apkVerName ? (' v' + apkVerName) : ''));
        set('settingsUpdateVer', verParts.join(' · '));
        if (btn) {
            btn.style.display = '';
            btn.disabled = (state === 'checking') || invUpdateBusy;
            if (!invUpdateBusy) btn.textContent = 'Actualizar';
        }
        const hasAnyUpdate = (effectiveState === 'outdated') || Boolean(needsApkUpdate);
        const fab = document.getElementById('fabSettingsBtn');
        if (fab) fab.classList.toggle('inv-has-update', hasAnyUpdate);
        const fabToggle = document.getElementById('invFabToggleBtn');
        if (fabToggle) fabToggle.classList.toggle('inv-has-update', hasAnyUpdate);
        if (hasAnyUpdate && publishedVer) {
            try {
                const notifyKey = 'creata_inv_update_notified_ver_v1';
                const notifToken = String(publishedVer) + '|' + (needsApkUpdate ? 'apk' : 'web');
                const webToken = String(publishedVer) + '|web';
                const prevNotif = String(localStorage.getItem(notifyKey) || '');
                if (prevNotif !== notifToken && prevNotif !== webToken) {
                    localStorage.setItem(notifyKey, notifToken);
                    const notifTitle = needsApkUpdate ? 'Nueva actualización de app Android' : 'Nueva actualización disponible';
                    const notifBody = 'Abre Notificaciones o Configuración → Actualizar (' + publishedVer + ').';
                    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
                        window.parent.postMessage({ type: 'CREATA_NATIVE_NOTIFY', title: notifTitle, body: notifBody }, window.location.origin);
                    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                        try { new Notification(notifTitle, { body: notifBody, icon: './inventario-icon-192.png' }); } catch (eN) {}
                    }
                }
            } catch (eNotifUpd) {}
        }
        if (typeof window.__creataOnUpdateStateChanged === 'function') {
            try {
                window.__creataOnUpdateStateChanged(effectiveState, publishedVer, {
                    needsApkUpdate: needsApkUpdate,
                    staleParts: meta.staleParts || [],
                    installedVer: getEffectiveRunningVersion()
                });
            } catch (eUpNotif) {}
        }
    }
    let lastAutoUpdateCheckTs = 0;
    function pruneUpdateCheckCacheEntries() {
        try {
            if (typeof caches === 'undefined' || !caches || typeof caches.keys !== 'function') return;
            caches.keys().then((keys) => {
                (keys || []).forEach((k) => {
                    if (k.indexOf('creata-inventario-offline-') !== 0) return;
                    caches.open(k).then((c) => c.keys().then((reqs) => {
                        (reqs || []).forEach((rq) => {
                            const u = String((rq && rq.url) || '');
                            if (u.indexOf('?chk=') !== -1 || u.indexOf('&chk=') !== -1) {
                                c.delete(rq).catch(() => false);
                            }
                        });
                    })).catch(() => {});
                });
            }).catch(() => {});
        } catch (ePr) {}
    }
    window.checkInventarioUpdate = async function (forceManual, opts) {
        const fromShellAlert = Boolean(opts && opts.fromShellAlert);
        if (forceManual) {
            paintInvUpdateBox('checking', '');
        } else if (!fromShellAlert) {
            if (typeof window.isCreataFrameActive === 'function' && !window.isCreataFrameActive()) return;
            const nowTs = Date.now();
            if (lastAutoUpdateCheckTs && (nowTs - lastAutoUpdateCheckTs) < 15000) return;
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            paintInvUpdateBox('unknown', '');
            return;
        }
        lastAutoUpdateCheckTs = Date.now();
        let abortTimer = null;
        try {
            const ts = Date.now();
            const topWin = getSameOriginTopWindow();
            const isInsideShell = Boolean(topWin && /app-creata\.html/i.test(String(topWin.location.pathname || '')));
            // Timeout < 9000ms (NETWORK_TIMEOUT_MS de inventario-sw.js) para no recibir una copia vieja en caché como falso "Al día"
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            if (ctrl) {
                abortTimer = setTimeout(() => { try { ctrl.abort(); } catch (eAb) {} }, 7500);
                if (abortTimer && typeof abortTimer.unref === 'function') abortTimer.unref();
            }
            const fetchOpts = ctrl ? { cache: 'no-store', signal: ctrl.signal } : { cache: 'no-store' };

            let pubInv = '';
            let pubMinApkCode = 0;
            let pubBackBuild = '';
            let pubShellVer = '';
            let pubFotosVer = '';

            // Ruta primaria ligera (~250 bytes): evita descargar 1.42 MB de inventario-app.js en cada verificación
            try {
                const rVer = await fetch('version.json?chk=' + ts, fetchOpts);
                if (rVer && rVer.ok) {
                    const verTxt = await rVer.text();
                    const verObj = JSON.parse(verTxt);
                    if (verObj && typeof verObj.invVersion === 'string' && verObj.invVersion.trim()) {
                        pubInv = verObj.invVersion.trim();
                        pubMinApkCode = Number(verObj.minApkCode || 0);
                        pubBackBuild = String(verObj.backNavBuild || '').trim();
                        pubShellVer = String(verObj.shellVersion || '').trim();
                        pubFotosVer = String(verObj.fotosVersion || '').trim();
                    }
                }
            } catch (eVerJson) {}

            // Respaldo clásico si version.json no existe o falló (garantiza 100% compatibilidad)
            if (!pubInv) {
                const reqs = [
                    fetch('inventario-app.js?chk=' + ts, fetchOpts),
                    fetch('creata-back-nav.js?chk=' + ts, fetchOpts).catch(() => null),
                    isInsideShell ? fetch('app-creata.js?chk=' + ts, fetchOpts).catch(() => null) : Promise.resolve(null)
                ];
                const [rInv, rBack, rShell] = await Promise.all(reqs);
                if (!rInv || !rInv.ok) throw new Error('http ' + (rInv ? rInv.status : 'net'));
                const invTxt = await rInv.text();
                const mInv = invTxt.match(/CREATA_APP_VERSION\s*=\s*'([^']+)'/);
                if (!mInv) throw new Error('sin versión');
                pubInv = mInv[1];
                const mMinApk = invTxt.match(/CREATA_MIN_APK_VERSION_CODE\s*=\s*(\d+)/);
                pubMinApkCode = mMinApk ? Number(mMinApk[1]) : 0;

                if (rBack && rBack.ok) {
                    const backTxt = await rBack.text();
                    const mBack = backTxt.match(/ENGINE_BUILD\s*=\s*'([^']+)'/);
                    if (mBack) pubBackBuild = mBack[1];
                }
                if (rShell && rShell.ok) {
                    const shellTxt = await rShell.text();
                    const mShell = shellTxt.match(/CREATA_APP_VERSION\s*=\s*'([^']+)'/);
                    if (mShell) pubShellVer = mShell[1];
                }
            }
            if (abortTimer) { clearTimeout(abortTimer); abortTimer = null; }
            pruneUpdateCheckCacheEntries();

            const staleParts = [];
            if (pubInv !== getEffectiveRunningVersion()) {
                staleParts.push('Cotizador');
            }
            const localBackBuild = (window.CreataBackNav && window.CreataBackNav.build) || '';
            const topBackBuild = (topWin && topWin.CreataBackNav && topWin.CreataBackNav.build) || localBackBuild;
            if (pubBackBuild && (localBackBuild !== pubBackBuild || topBackBuild !== pubBackBuild)) {
                staleParts.push('Motor Atrás');
            }
            if (isInsideShell && pubShellVer) {
                const runningShellVer = (topWin && topWin.__CREATA_SHELL_VERSION__) || '';
                if (runningShellVer !== pubShellVer) {
                    staleParts.push('App Web');
                }
            }
            if (isInsideShell && pubFotosVer) {
                try {
                    const fotosIframe = topWin && topWin.document && topWin.document.querySelector('iframe[data-module-id="fotos"]');
                    const runningFotosVer = fotosIframe && fotosIframe.contentWindow && fotosIframe.contentWindow.__CREATA_FOTOS_VERSION__;
                    if (runningFotosVer && String(runningFotosVer).trim() !== pubFotosVer) {
                        staleParts.push('Alta de Fotos');
                    }
                } catch (eFotosVerChk) {}
            }

            paintInvUpdateBox(staleParts.length === 0 ? 'ok' : 'outdated', pubInv, {
                staleParts: staleParts,
                pubMinApkCode: pubMinApkCode
            });
        } catch (e) {
            if (abortTimer) { clearTimeout(abortTimer); abortTimer = null; }
            paintInvUpdateBox('unknown', '');
        }
    };
    window.applyInventarioUpdate = async function () {
        if (invUpdateBusy) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            paintInvUpdateBox('unknown', '');
            if (typeof showToast === 'function') {
                showToast('Sin conexión a internet. Reconecta para actualizar sin perder tu respaldo offline.');
            }
            return;
        }
        invUpdateBusy = true;
        const btn = document.getElementById('settingsUpdateBtn');
        const msgEl = document.getElementById('settingsUpdateMsg');
        const syncNotifUpdateBtns = (disabled, label) => {
            try {
                if (typeof document.querySelectorAll !== 'function') return;
                const nodes = document.querySelectorAll('[data-inv-act="notif-apply-update"]');
                for (let i = 0; i < nodes.length; i++) {
                    const b = nodes[i];
                    if (!b || typeof b.getAttribute !== 'function' || b.getAttribute('data-inv-act') !== 'notif-apply-update') continue;
                    b.disabled = !!disabled;
                    if (label) b.textContent = label;
                }
            } catch (eNb) {}
        };
        const resetUpdateUi = (errMsg) => {
            invUpdateBusy = false;
            if (btn) { btn.disabled = false; btn.textContent = 'Actualizar'; }
            syncNotifUpdateBtns(false, 'Actualizar');
            if (msgEl && errMsg) msgEl.textContent = errMsg;
        };
        const setStep = (btnTxt, msgTxt) => {
            if (btn) { btn.disabled = true; btn.textContent = btnTxt; }
            syncNotifUpdateBtns(true, btnTxt);
            if (msgEl && msgTxt) msgEl.textContent = msgTxt;
        };
        const topWin = getSameOriginTopWindow();

        try {
            // 0. Revisión en vivo: si en Android hay APK nuevo, el mismo botón lo descarga e instala.
            try {
                const rv = await fetch('inventario-app.js?chk=' + Date.now(), { cache: 'no-store' });
                if (rv && rv.ok) {
                    const tv = await rv.text();
                    const mm = tv.match(/CREATA_MIN_APK_VERSION_CODE\s*=\s*(\d+)/);
                    const pubMin = mm ? Number(mm[1]) : 0;
                    if (getAndroidApkUpdateMode(pubMin) === 'inapp_apk_update' && canInstallApkInApp()) {
                        setStep('Descargando…', 'Descargando actualización de CREATA Muebles…');
                        getAndroidNativeBridge().downloadAndInstallApk(CREATA_APK_DOWNLOAD_URL);
                        resetUpdateUi('');
                        return;
                    }
                }
            } catch (eLive) {}

            const wipeAllCaches = async () => {
                const targets = [];
                try { if (window.caches) targets.push(window.caches); } catch (e1) {}
                try { if (topWin && topWin.caches && topWin.caches !== window.caches) targets.push(topWin.caches); } catch (e2) {}
                for (let i = 0; i < targets.length; i++) {
                    try {
                        const ks = await targets[i].keys();
                        await Promise.all(ks.map(k => targets[i].delete(k).catch(() => false)));
                    } catch (eW) {}
                }
            };

            // 1. Limpiar intentos previos de descarga/actualización y borrar CacheStorage (pasada 1)
            setStep('1/4 Limpiando caché…', 'Paso 1/4: Eliminando intentos previos de descarga y cachés…');
            try {
                const staleUpdateKeys = [
                    KEVIN_SIM_OLD_VER_KEY,
                    'creata_just_updated_ts',
                    'creata_app4_code_hash_v1',
                    'creata_app4_release_tag_v1',
                    'creata_inv_app_release_v1',
                    'creata_app4_code_check_ts'
                ];
                staleUpdateKeys.forEach(k => {
                    try { localStorage.removeItem(k); } catch (eLk) {}
                    try { if (topWin && topWin.localStorage) topWin.localStorage.removeItem(k); } catch (eTk) {}
                });
            } catch (eKeys) {}
            await wipeAllCaches();

            // 2. Recolectar dinámicamente scripts/estilos de código (version.json + todos los iframes + shell), descargar cuerpo completo y reescribir caché HTTP
            setStep('2/4 Descargando nueva versión…', 'Paso 2/4: Descargando archivos nuevos del servidor…');
            try {
                const urlSet = new Set([
                    './app-creata.html',
                    './app-creata.js?v=26',
                    './app-creata-styles.css?v=5',
                    './creata-back-nav.js?v=9',
                    './creata-guard.js?v=4',
                    './creata-live-alerts.js?v=3',
                    './creata-img.js?v=33',
                    './inventario.html?embed=1',
                    './inventario.html',
                    './inventario-tailwind.css?v=1',
                    './inventario-app.js?v=147',
                    './crear-catalogo-app.js?v=27',
                    './seguimiento-app.js?v=18',
                    './historial-app.js?v=28',
                    './creata-modules.css?v=14',
                    './inventario-ui.css?v=46',
                    './fotos-productos.html?embed=1',
                    './fotos-productos.html',
                    './fotos-productos-styles.css?v=35',
                    './fotos-productos-app.js?v=50'
                ]);
                try {
                    const rvAssets = await fetch('./version.json?chk=' + Date.now(), { cache: 'no-store' });
                    if (rvAssets && rvAssets.ok) {
                        const vObjAssets = JSON.parse(await rvAssets.text());
                        if (vObjAssets && Array.isArray(vObjAssets.assets)) {
                            vObjAssets.assets.forEach((a) => { if (typeof a === 'string' && a.trim()) urlSet.add(a.trim()); });
                        }
                    }
                } catch (eVerAssets) {}
                const collectFromDoc = (d) => {
                    if (!d || typeof d.querySelectorAll !== 'function') return;
                    d.querySelectorAll('script[src], link[rel="stylesheet"][href], link[rel="creata-lazy-module"][href]').forEach((el) => {
                        const raw = el.getAttribute('src') || el.getAttribute('href') || '';
                        if (!raw) return;
                        try {
                            const u = new URL(raw, location.href);
                            if (u.origin === location.origin && !/\/inventario-data-\d+\.js$/i.test(u.pathname)) {
                                urlSet.add(u.href);
                            }
                        } catch (eU) {}
                    });
                };
                collectFromDoc(document);
                try {
                    if (topWin && topWin.document) {
                        collectFromDoc(topWin.document);
                        const allFrames = topWin.document.querySelectorAll('iframe');
                        for (let fi = 0; fi < allFrames.length; fi++) {
                            try { if (allFrames[fi] && allFrames[fi].contentDocument) collectFromDoc(allFrames[fi].contentDocument); } catch (eSubFr) {}
                        }
                    }
                } catch (eTd) {}
                const reloadAndConsume = async (u) => {
                    try {
                        const res = await fetch(u, { cache: 'reload' });
                        if (res) {
                            if (typeof res.arrayBuffer === 'function') await res.arrayBuffer().catch(() => null);
                            else if (typeof res.text === 'function') await res.text().catch(() => null);
                        }
                    } catch (eOne) {}
                };
                await Promise.race([
                    Promise.all(Array.from(urlSet).map(reloadAndConsume)),
                    new Promise(resolve => setTimeout(resolve, 9000))
                ]);
            } catch (eFetch) {}

            // 3. Segunda limpieza de CacheStorage + desregistro total de Service Workers (iframe y shell)
            setStep('3/4 Reiniciando Service Workers…', 'Paso 3/4: Desregistrando Service Workers anteriores…');
            await wipeAllCaches();
            try {
                const swTargets = [];
                if (navigator.serviceWorker) swTargets.push(navigator.serviceWorker);
                try {
                    if (topWin && topWin.navigator && topWin.navigator.serviceWorker && topWin.navigator.serviceWorker !== navigator.serviceWorker) {
                        swTargets.push(topWin.navigator.serviceWorker);
                    }
                } catch (eTopSw) {}
                for (let i = 0; i < swTargets.length; i++) {
                    const swc = swTargets[i];
                    if (!swc || typeof swc.getRegistrations !== 'function') continue;
                    const rs = await swc.getRegistrations().catch(() => []);
                    await Promise.all(rs.map(r => r.unregister().catch(() => false)));
                }
            } catch (eSw) {}

            // Limpiar solo estado transitorio de sesión (preservando la sesión de usuario en localStorage)
            const stamp = Date.now();
            try { if (typeof sessionStorage !== 'undefined') sessionStorage.clear(); } catch (eSs) {}
            try { if (topWin && topWin.sessionStorage) topWin.sessionStorage.clear(); } catch (eTs) {}
            try { localStorage.setItem('creata_just_updated_ts', JSON.stringify({ ts: stamp, from: CREATA_APP_VERSION })); } catch (eFlag) {}

            // 4. Recarga completa (limpiando descargas/caché nativas en APK Android / Programa PC Electron, o recarga limpia del shell)
            setStep('4/4 Reiniciando app…', 'Paso 4/4: Reiniciando aplicación limpia…');
            const unlockTimer = setTimeout(() => {
                if (invUpdateBusy) {
                    resetUpdateUi('La recarga tardó demasiado. Pulsa Actualizar nuevamente para reintentar.');
                }
            }, 9000);
            if (unlockTimer && typeof unlockTimer.unref === 'function') unlockTimer.unref();
            let targetUrl = '';
            try {
                if (topWin) {
                    targetUrl = topWin.location.href.split('#')[0].split('?')[0] + '?r=' + stamp;
                }
            } catch (eTopUrl) {}
            if (!targetUrl) {
                const base = location.href.split('#')[0].split('?')[0];
                const isEmb = /(?:^|[?&])embed=1(?:&|$)/.test(location.search || '');
                targetUrl = base + (isEmb ? '?embed=1&r=' : '?r=') + stamp;
            }
            try {
                const br = getAndroidNativeBridge();
                if (br && typeof br.clearAllDownloadsCacheAndRestart === 'function') {
                    br.clearAllDownloadsCacheAndRestart(targetUrl);
                    return;
                }
                if (br && typeof br.clearCacheAndReload === 'function') {
                    br.clearCacheAndReload(targetUrl);
                    return;
                }
            } catch (eNativeReload) {}
            try {
                const elBr = getElectronNativeBridge();
                if (elBr && typeof elBr.clearCacheAndReload === 'function') {
                    await elBr.clearCacheAndReload(targetUrl);
                    return;
                }
            } catch (eElecReload) {}
            try {
                if (topWin) {
                    topWin.location.replace(targetUrl);
                    return;
                }
            } catch (eTop) {}
            location.replace(targetUrl);
        } catch (eFatalUpdate) {
            resetUpdateUi('No se pudo completar la actualización. Pulsa Actualizar para reintentar.');
        }
    };
    function startInvUpdateWatcher() {
        if (invUpdateTimer) return;
        try {
            const rawFlag = localStorage.getItem('creata_just_updated_ts');
            if (rawFlag) {
                localStorage.removeItem('creata_just_updated_ts');
                const parsed = JSON.parse(rawFlag);
                if (parsed && parsed.ts && (Date.now() - Number(parsed.ts)) < 60000) {
                    setTimeout(() => {
                        if (typeof showToast === 'function') {
                            showToast('✓ Actualizada a ' + CREATA_APP_VERSION);
                        }
                    }, 700);
                }
            }
        } catch (eFlag) {}
        window.checkInventarioUpdate();
        invUpdateTimer = setInterval(() => window.checkInventarioUpdate(false), 2 * 60 * 1000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) window.checkInventarioUpdate(false); });
        window.addEventListener('focus', () => window.checkInventarioUpdate(false));
        window.addEventListener('online', () => window.checkInventarioUpdate(false));
        window.addEventListener('message', (ev) => {
            if (!ev || ev.origin !== window.location.origin) return;
            const d = ev.data;
            if (d && d.type === 'CREATA_CHECK_UPDATE_NOW') {
                window.checkInventarioUpdate(false, { fromShellAlert: true });
            }
        });
    }

    window.openSettingsModal = function (focusSection) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        const modal = document.getElementById('settingsModal');
        if (!modal) return;
        const guestMode = isGuestSession();
        setSettingsStatusBox('settingsDocNameStatus', '', 'ok');
        setSettingsStatusBox('settingsPassStatus', '', 'ok');
        setSettingsStatusBox('settingsSessionsStatus', '', 'ok');
        setSettingsStatusBox('settingsProdStatus', '', 'ok');
        setSettingsStatusBox('settingsTeamPresenceStatus', '', 'ok');
        const currEl = document.getElementById('settingsCurrPassInput');
        const newEl = document.getElementById('settingsNewPassInput');
        const confEl = document.getElementById('settingsConfPassInput');
        const teamSearchEl = document.getElementById('settingsTeamSearchInput');
        if (currEl) currEl.value = '';
        if (newEl) newEl.value = '';
        if (confEl) confEl.value = '';
        if (teamSearchEl) teamSearchEl.value = '';
        renderSettingsRoleAndSections();
        modal.classList.add('open');
        notifyInvBackStatePush('settings_modal');
        startInvUpdateWatcher();
        window.checkInventarioUpdate();
        window.refreshSettingsOpenSessions(false);
        const canSeeTeamPresenceNow = !guestMode && isRealAdminAccount() && !isKevinAdvisorPreviewActive() && hasAdminPerm('equipoInvitados');
        const canManageProdsNow = !guestMode && isRealAdminAccount() && !isKevinAdvisorPreviewActive() && hasAdminPerm('gestionProductos');
        if (canSeeTeamPresenceNow && typeof window.refreshSettingsTeamPresence === 'function') {
            window.refreshSettingsTeamPresence(false);
            startSettingsTeamPresenceAutoRefresh();
        } else {
            stopSettingsTeamPresenceAutoRefresh();
        }
        if (!guestMode) {
            syncProductOverridesFromCloud(canManageProdsNow);
        }
        const focusKey = String(focusSection || '').trim().toLowerCase();
        if (focusKey === 'password' || focusKey === 'sessions') {
            const targetId = focusKey === 'sessions' ? 'settingsSessionsSection' : 'settingsPasswordSection';
            const scrollFn = function () {
                const secEl = document.getElementById(targetId);
                if (secEl && typeof secEl.scrollIntoView === 'function') {
                    secEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                if (focusKey === 'password' && currEl && typeof currEl.focus === 'function') {
                    currEl.focus();
                }
            };
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(scrollFn);
            } else {
                scrollFn();
            }
        }
    };

    window.closeSettingsModal = function () {
        stopSettingsTeamPresenceAutoRefresh();
        const modal = document.getElementById('settingsModal');
        if (modal) modal.classList.remove('open');
    };

    window.setKevinRolePreviewMode = function (mode) {
        if (!isRealAdminAccount() || !hasAdminPerm('cambiarRol')) return;
        const target = String(mode || 'ADMIN').toUpperCase() === 'ASESOR' ? 'ASESOR' : 'ADMIN';
        try {
            if (typeof sessionStorage !== 'undefined') {
                if (target === 'ASESOR') {
                    sessionStorage.setItem(KEVIN_ROLE_PREVIEW_KEY, 'ASESOR');
                } else {
                    sessionStorage.removeItem(KEVIN_ROLE_PREVIEW_KEY);
                }
            }
        } catch (e) {}
        renderAdvisorHeaderBar();
        if (typeof populateQuoteAdvisorControls === 'function') {
            try { populateQuoteAdvisorControls(); } catch (eSync) {}
        }
        if (typeof renderCartItems === 'function') {
            const cartM = document.getElementById('cartModal');
            if (cartM && cartM.classList.contains('open')) {
                try { renderCartItems(); } catch (eCart) {}
            }
        }
        renderSettingsRoleAndSections();
        if (target === 'ADMIN' && hasAdminPerm('equipoInvitados')) {
            const modal = document.getElementById('settingsModal');
            if (modal && modal.classList.contains('open') && typeof window.refreshSettingsTeamPresence === 'function') {
                window.refreshSettingsTeamPresence(false);
                startSettingsTeamPresenceAutoRefresh();
            }
        } else {
            stopSettingsTeamPresenceAutoRefresh();
        }
        if (typeof showToast === 'function') {
            showToast(target === 'ASESOR' ? 'Vista cambiada a Asesor (tope de descuento de asesor activo).' : 'Regresaste a modo Administrador.');
        }
    };

    window.setKevinAdvisorPreviewStore = function (storeName) {
        if (!isRealAdminAccount() || !hasAdminPerm('cambiarRol')) return;
        const clean = cleanStr(storeName) || 'CREATA PUERTO CANCUN';
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(KEVIN_PREVIEW_STORE_KEY, clean);
            }
        } catch (e) {}
        renderAdvisorHeaderBar();
        if (typeof populateQuoteAdvisorControls === 'function') {
            try { populateQuoteAdvisorControls(); } catch (eSync) {}
        }
        if (typeof renderCartItems === 'function') {
            const cartM = document.getElementById('cartModal');
            if (cartM && cartM.classList.contains('open')) {
                try { renderCartItems(); } catch (eCart) {}
            }
        }
        renderSettingsRoleAndSections();
    };

    window.updateSettingsDocNamePreview = function () {
        const pfxEl = document.getElementById('settingsDocPrefixInput');
        const folEl = document.getElementById('settingsDocIncludeFolio');
        const cliEl = document.getElementById('settingsDocIncludeClient');
        const prevEl = document.getElementById('settingsDocNamePreview');
        if (!prevEl) return;
        const sample = buildFormalQuotePdfFileName('PTC32013', 'Juan Perez', {
            prefix: pfxEl ? pfxEl.value : DEFAULT_PDF_DOC_PREFIX,
            includeFolio: folEl ? !!folEl.checked : true,
            includeClient: cliEl ? !!cliEl.checked : true
        });
        prevEl.textContent = sample;
    };

    window.saveSettingsDocNamePrefs = function () {
        const pfxEl = document.getElementById('settingsDocPrefixInput');
        const folEl = document.getElementById('settingsDocIncludeFolio');
        const cliEl = document.getElementById('settingsDocIncludeClient');
        const cleanPrefix = sanitizePdfDocPrefix(pfxEl ? pfxEl.value : '') || DEFAULT_PDF_DOC_PREFIX;
        const prefs = {
            prefix: cleanPrefix,
            includeFolio: folEl ? !!folEl.checked : true,
            includeClient: cliEl ? !!cliEl.checked : true
        };
        try {
            localStorage.setItem(INV_PDF_DOC_NAME_PREF_KEY, JSON.stringify(prefs));
        } catch (e) {}
        if (pfxEl) pfxEl.value = cleanPrefix;
        window.updateSettingsDocNamePreview();
        setSettingsStatusBox('settingsDocNameStatus', 'Nombre del documento PDF guardado.', 'ok');
    };

    window.resetSettingsDocNamePrefs = function () {
        try { localStorage.removeItem(INV_PDF_DOC_NAME_PREF_KEY); } catch (e) {}
        const pfxEl = document.getElementById('settingsDocPrefixInput');
        const folEl = document.getElementById('settingsDocIncludeFolio');
        const cliEl = document.getElementById('settingsDocIncludeClient');
        if (pfxEl) pfxEl.value = DEFAULT_PDF_DOC_PREFIX;
        if (folEl) folEl.checked = true;
        if (cliEl) cliEl.checked = true;
        window.updateSettingsDocNamePreview();
        setSettingsStatusBox('settingsDocNameStatus', 'Se restauró el nombre predeterminado.', 'ok');
    };

    const INV_PDF_CATALOG_NAME_PREF_KEY = 'creata_inv_pdf_catalog_name_v1';
    const DEFAULT_CATALOG_PDF_PREFIX = 'Catalogo-de-productos-CREATA-muebles';

    function readCatalogPdfNamePrefs() {
        const def = { prefix: DEFAULT_CATALOG_PDF_PREFIX, includeClient: true };
        try {
            const raw = localStorage.getItem(INV_PDF_CATALOG_NAME_PREF_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return def;
            return {
                prefix: sanitizePdfDocPrefix(parsed.prefix) || DEFAULT_CATALOG_PDF_PREFIX,
                includeClient: parsed.includeClient !== false
            };
        } catch (e) {
            return def;
        }
    }

    window.updateSettingsCatalogDocNamePreview = function () {
        const pfxEl = document.getElementById('settingsCatDocPrefixInput');
        const cliEl = document.getElementById('settingsCatDocIncludeClient');
        const prevEl = document.getElementById('settingsCatDocNamePreview');
        if (!prevEl) return;
        const base = sanitizePdfDocPrefix(pfxEl ? pfxEl.value : '') || DEFAULT_CATALOG_PDF_PREFIX;
        prevEl.textContent = base + ((cliEl ? cliEl.checked : true) ? '_Juan_Perez' : '') + '.pdf';
    };

    window.saveSettingsCatalogDocNamePrefs = function () {
        const pfxEl = document.getElementById('settingsCatDocPrefixInput');
        const cliEl = document.getElementById('settingsCatDocIncludeClient');
        const cleanPrefix = sanitizePdfDocPrefix(pfxEl ? pfxEl.value : '') || DEFAULT_CATALOG_PDF_PREFIX;
        try {
            localStorage.setItem(INV_PDF_CATALOG_NAME_PREF_KEY, JSON.stringify({ prefix: cleanPrefix, includeClient: cliEl ? !!cliEl.checked : true }));
        } catch (e) {}
        if (pfxEl) pfxEl.value = cleanPrefix;
        window.updateSettingsCatalogDocNamePreview();
        setSettingsStatusBox('settingsCatDocNameStatus', 'Nombre del documento PDF guardado.', 'ok');
    };

    window.resetSettingsCatalogDocNamePrefs = function () {
        try { localStorage.removeItem(INV_PDF_CATALOG_NAME_PREF_KEY); } catch (e) {}
        const pfxEl = document.getElementById('settingsCatDocPrefixInput');
        const cliEl = document.getElementById('settingsCatDocIncludeClient');
        if (pfxEl) pfxEl.value = DEFAULT_CATALOG_PDF_PREFIX;
        if (cliEl) cliEl.checked = true;
        window.updateSettingsCatalogDocNamePreview();
        setSettingsStatusBox('settingsCatDocNameStatus', 'Se restauró el nombre predeterminado.', 'ok');
    };

    const INV_LINK_CATALOG_NAME_PREF_KEY = 'creata_inv_link_catalog_name_v1';
    const DEFAULT_CATALOG_LINK_NAME = 'CREATA Muebles';

    function sanitizeCatalogLinkLabel(raw) {
        return String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    }

    function readCatalogLinkNamePrefs() {
        const def = { prefix: DEFAULT_CATALOG_LINK_NAME, includeClient: true };
        try {
            const raw = localStorage.getItem(INV_LINK_CATALOG_NAME_PREF_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return def;
            return {
                prefix: sanitizeCatalogLinkLabel(parsed.prefix) || DEFAULT_CATALOG_LINK_NAME,
                includeClient: parsed.includeClient !== false
            };
        } catch (e) {
            return def;
        }
    }

    window.updateSettingsCatalogLinkNamePreview = function () {
        const inpEl = document.getElementById('settingsCatLinkNameInput');
        const cliEl = document.getElementById('settingsCatLinkIncludeClient');
        const prevEl = document.getElementById('settingsCatLinkNamePreview');
        if (!prevEl) return;
        const base = sanitizeCatalogLinkLabel(inpEl ? inpEl.value : '') || DEFAULT_CATALOG_LINK_NAME;
        prevEl.textContent = (cliEl ? cliEl.checked : true) ? (base + ' · Juan Pérez') : base;
    };

    window.saveSettingsCatalogLinkNamePrefs = function () {
        const inpEl = document.getElementById('settingsCatLinkNameInput');
        const cliEl = document.getElementById('settingsCatLinkIncludeClient');
        const cleanPrefix = sanitizeCatalogLinkLabel(inpEl ? inpEl.value : '') || DEFAULT_CATALOG_LINK_NAME;
        try {
            localStorage.setItem(INV_LINK_CATALOG_NAME_PREF_KEY, JSON.stringify({ prefix: cleanPrefix, includeClient: cliEl ? !!cliEl.checked : true }));
        } catch (e) {}
        if (inpEl) inpEl.value = cleanPrefix;
        window.updateSettingsCatalogLinkNamePreview();
        setSettingsStatusBox('settingsCatLinkNameStatus', 'Nombre del Link de Catálogo guardado.', 'ok');
    };

    window.resetSettingsCatalogLinkNamePrefs = function () {
        try { localStorage.removeItem(INV_LINK_CATALOG_NAME_PREF_KEY); } catch (e) {}
        const inpEl = document.getElementById('settingsCatLinkNameInput');
        const cliEl = document.getElementById('settingsCatLinkIncludeClient');
        if (inpEl) inpEl.value = DEFAULT_CATALOG_LINK_NAME;
        if (cliEl) cliEl.checked = true;
        window.updateSettingsCatalogLinkNamePreview();
        setSettingsStatusBox('settingsCatLinkNameStatus', 'Se restauró el nombre predeterminado.', 'ok');
    };

    window.submitSettingsPasswordChange = async function () {
        if (settingsPassInFlight || !activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        const currEl = document.getElementById('settingsCurrPassInput');
        const newEl = document.getElementById('settingsNewPassInput');
        const confEl = document.getElementById('settingsConfPassInput');
        const btn = document.getElementById('btnSettingsChangePass');

        const currPass = cleanStr(currEl ? currEl.value : '');
        const newPass = cleanStr(newEl ? newEl.value : '');
        const confPass = cleanStr(confEl ? confEl.value : '');

        if (!currPass) {
            setSettingsStatusBox('settingsPassStatus', 'Ingresa tu contraseña actual.', 'err');
            return;
        }
        if (newPass.length < 4) {
            setSettingsStatusBox('settingsPassStatus', 'La nueva contraseña debe tener al menos 4 caracteres.', 'err');
            return;
        }
        if (newPass !== confPass) {
            setSettingsStatusBox('settingsPassStatus', 'La nueva contraseña y la confirmación no coinciden.', 'err');
            return;
        }
        if (keysMatchNormalized(currPass, newPass)) {
            setSettingsStatusBox('settingsPassStatus', 'La nueva contraseña debe ser diferente a la actual.', 'err');
            return;
        }

        settingsPassInFlight = true;
        if (btn) { btn.disabled = true; btn.textContent = 'Actualizando...'; }
        setSettingsStatusBox('settingsPassStatus', '', 'ok');

        try {
            // Verificar primero la contraseña actual contra inv_login para garantizar que coincida
            const verifyRes = await callInvWebAppPost('inv_login', {
                email: activeAdvisorSession.correo,
                accessKey: currPass,
                sheetTab: activeAdvisorSession.sheetTab || '',
                deviceId: getActiveSessionDeviceId(),
                deviceLabel: (typeof getClientDeviceLabel === 'function') ? getClientDeviceLabel() : 'Navegador'
            }, 15000);
            if (!verifyRes || !verifyRes.ok) {
                if (verifyRes && verifyRes.unavailable) {
                    setSettingsStatusBox('settingsPassStatus', 'Sin conexión con el servidor. Intenta de nuevo.', 'err');
                } else {
                    setSettingsStatusBox('settingsPassStatus', 'La contraseña actual es incorrecta.', 'err');
                }
                return;
            }

            const freshToken = cleanStr(verifyRes.authToken || (verifyRes.user && verifyRes.user.authToken) || activeAdvisorSession.authToken || '');
            const res = await callInvWebAppPost('inv_update_key', {
                email: activeAdvisorSession.correo,
                currentKey: currPass,
                newKey: newPass,
                sheetTab: activeAdvisorSession.sheetTab || '',
                authToken: freshToken
            }, 20000);

            if (res && res.ok) {
                if (res.authToken) {
                    activeAdvisorSession.authToken = res.authToken;
                }
                if (res.tokensByTab && Array.isArray(activeAdvisorSession.allLocations)) {
                    activeAdvisorSession.allLocations = activeAdvisorSession.allLocations.map(l => {
                        const t = l && l.sheetTab ? res.tokensByTab[l.sheetTab] : '';
                        return t ? Object.assign({}, l, { authToken: t }) : l;
                    });
                }
                try {
                    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(activeAdvisorSession));
                    const mapObj = loadUpdatedKeysMap();
                    if (mapObj && mapObj[activeAdvisorSession.correo]) {
                        delete mapObj[activeAdvisorSession.correo];
                        saveUpdatedKeysMap(mapObj);
                    }
                    purgeLegacySyncedPendingKeys();
                } catch (eSave) {}
                if (currEl) currEl.value = '';
                if (newEl) newEl.value = '';
                if (confEl) confEl.value = '';
                const okPassMsg = isGuestSession()
                    ? 'Contraseña actualizada correctamente.'
                    : 'Contraseña actualizada correctamente en todas tus hojas.';
                setSettingsStatusBox('settingsPassStatus', okPassMsg, 'ok');
            } else {
                setSettingsStatusBox('settingsPassStatus', (res && res.error) || 'No se pudo actualizar la contraseña.', 'err');
            }
        } catch (err) {
            setSettingsStatusBox('settingsPassStatus', 'Error de red al actualizar la contraseña.', 'err');
        } finally {
            settingsPassInFlight = false;
            if (btn) { btn.disabled = false; btn.textContent = 'Actualizar contraseña'; }
        }
    };

    function formatSettingsSessionTime(tsMs, serverNowMs) {
        const ts = Number(tsMs || 0);
        if (!ts) return 'Reciente';
        const diff = Math.max(0, (Number(serverNowMs) || Date.now()) - ts);
        if (diff < 60000) return 'Ahora mismo';
        if (diff < 3600000) return 'Hace ' + Math.max(1, Math.floor(diff / 60000)) + ' min';
        if (diff < 86400000) return 'Hace ' + Math.max(1, Math.floor(diff / 3600000)) + ' h';
        return 'Hace ' + Math.max(1, Math.floor(diff / 86400000)) + ' días';
    }

    function renderSettingsSessionsList(sessions, serverNowMs) {
        const listEl = document.getElementById('settingsSessionsList');
        if (!listEl) return;
        const arr = Array.isArray(sessions) ? sessions : [];
        if (!arr.length) {
            listEl.innerHTML = '<div class="inv-settings-section-sub">Solo aparece tu sesión actual en este dispositivo.</div>';
            return;
        }
        listEl.innerHTML = arr.map(s => {
            const devIdEsc = escapeHtml(String(s.deviceId || ''));
            const devLblEsc = escapeHtml(String(s.deviceLabel || 'Navegador'));
            const metaParts = [
                s.sucursal ? String(s.sucursal) : '',
                s.vista ? ('Vista: ' + String(s.vista)) : '',
                formatSettingsSessionTime(s.lastSeenMs, serverNowMs)
            ].filter(Boolean);
            let badgeHtml = '<span class="inv-settings-badge">Inactiva</span>';
            if (s.revoked) {
                badgeHtml = '<span class="inv-settings-pill-del">Cerrada</span>';
            } else if (s.online || s.isCurrent) {
                badgeHtml = '<span class="inv-settings-pill-live">● Activa</span>';
            }
            const revokeBtnHtml = (!s.isCurrent && !s.revoked && s.active !== false)
                ? ('<button type="button" class="inv-btn-secondary" style="padding:4px 8px;font-size:11px;" data-inv-act="revoke-session" data-dev-id="' + devIdEsc + '">Cerrar</button>')
                : '';
            return (
                '<div class="inv-settings-session-item">' +
                    '<div class="inv-settings-item-main">' +
                        '<div class="inv-settings-item-title">' + devLblEsc + (s.isCurrent ? ' (Este dispositivo)' : '') + '</div>' +
                        '<div class="inv-settings-item-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                        badgeHtml +
                        revokeBtnHtml +
                    '</div>' +
                '</div>'
            );
        }).join('');
    }

    function syncGuestSlotMetaFromSessionResponse(res) {
        if (!res || !activeAdvisorSession || !isGuestSession()) return;
        let changed = false;
        if (Number(res.slotNumber) > 0) {
            activeAdvisorSession.guestSlotNum = Number(res.slotNumber);
            changed = true;
        }
        if (typeof res.activeCount === 'number' && res.activeCount >= 0) {
            activeAdvisorSession.guestActivePlaces = res.activeCount;
            changed = true;
        }
        if (Number(res.maxPlaces) > 0) {
            activeAdvisorSession.guestMaxPlaces = Number(res.maxPlaces);
            changed = true;
        }
        if (changed) {
            saveAdvisorSession(activeAdvisorSession);
            renderAdvisorHeaderBar();
            renderSettingsRoleAndSections();
        }
    }

    window.refreshSettingsOpenSessions = async function (showFeedback) {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        const guestMode = isGuestSession();
        const curDevId = getActiveSessionDeviceId();
        const curLabel = (typeof getClientDeviceLabel === 'function') ? getClientDeviceLabel() : 'Este navegador';
        const fallbackLocal = [{
            deviceId: curDevId,
            deviceLabel: curLabel,
            sucursal: guestMode ? 'INVITADOS (SOLO VER)' : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab),
            vista: currentPresenceVista(),
            lastSeenMs: Date.now(),
            online: true,
            active: true,
            revoked: false,
            isCurrent: true
        }];

        if (!activeAdvisorSession.authToken) {
            renderSettingsSessionsList(fallbackLocal, Date.now());
            setSettingsStatusBox('settingsSessionsStatus', 'Inicia sesión de nuevo si deseas sincronizar sesiones en otros dispositivos.', 'warn');
            return;
        }
        try {
            const res = await callInvWebAppPost('inv_my_sessions', {
                authToken: activeAdvisorSession.authToken || '',
                advisorEmail: activeAdvisorSession.correo || '',
                sheetTab: activeAdvisorSession.sheetTab || '',
                erpStore: guestMode ? 'INVITADOS (SOLO VER)' : (activeAdvisorSession.erpStore || ''),
                deviceId: curDevId,
                deviceLabel: curLabel,
                sessionStartedMs: getInvSessionStartedMs(),
                vista: 'configuracion'
            }, 15000);
            if (res && res.ok && Array.isArray(res.sessions)) {
                syncGuestSlotMetaFromSessionResponse(res);
                renderSettingsSessionsList(res.sessions.length ? res.sessions : fallbackLocal, res.serverTimeMs || Date.now());
                if (showFeedback) {
                    setSettingsStatusBox('settingsSessionsStatus', 'Sesiones actualizadas (' + res.sessions.length + ').', 'ok');
                }
                return;
            }
        } catch (e) {}
        renderSettingsSessionsList(fallbackLocal, Date.now());
        if (showFeedback) {
            setSettingsStatusBox('settingsSessionsStatus', 'Mostrando sesión local (actualiza Apps Script de Control de Productos para listar otros dispositivos).', 'warn');
        }
    };

    const settingsTeamPresenceState = {
        users: [],
        guests: [],
        onlineCount: 0,
        offlineCount: 0,
        guestOnlineCount: 0,
        guestOfflineCount: 0,
        serverTimeMs: 0,
        filter: 'ALL',
        loading: false,
        error: ''
    };

    function formatInvPresenceVistaLabel(vista) {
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

    window.setSettingsTeamPresenceFilter = function (mode) {
        const next = (mode === 'ONLINE' || mode === 'OFFLINE' || mode === 'GUESTS') ? mode : 'ALL';
        settingsTeamPresenceState.filter = next;
        window.renderSettingsTeamPresenceList();
    };

    window.renderSettingsTeamPresenceList = function () {
        if (!isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('equipoInvitados')) return;
        const badgeEl = document.getElementById('settingsTeamOnlineBadge');
        const listEl = document.getElementById('settingsTeamPresenceList');
        const btnAll = document.getElementById('settingsTeamFilterAll');
        const btnOn = document.getElementById('settingsTeamFilterOnline');
        const btnOff = document.getElementById('settingsTeamFilterOffline');
        const btnGuests = document.getElementById('settingsTeamFilterGuests');
        const searchEl = document.getElementById('settingsTeamSearchInput');

        const teamUsers = Array.isArray(settingsTeamPresenceState.users) ? settingsTeamPresenceState.users : [];
        const guestUsers = Array.isArray(settingsTeamPresenceState.guests) ? settingsTeamPresenceState.guests : [];
        const allCombined = teamUsers.concat(guestUsers);
        const total = allCombined.length;
        const onCount = settingsTeamPresenceState.onlineCount;
        const offCount = settingsTeamPresenceState.offlineCount;
        const gTotal = guestUsers.length;
        const gOnCount = settingsTeamPresenceState.guestOnlineCount;
        const combinedOn = onCount + gOnCount;
        const combinedOff = Math.max(0, total - combinedOn);

        if (badgeEl) {
            badgeEl.textContent = gTotal > 0
                ? ('● ' + onCount + ' equipo · ' + gOnCount + ' invitado' + (gOnCount === 1 ? '' : 's'))
                : ('● ' + onCount + ' conectado' + (onCount === 1 ? '' : 's'));
        }
        if (btnAll) {
            btnAll.textContent = 'Todos' + (total ? (' (' + total + ')') : '');
            btnAll.classList.toggle('is-active', settingsTeamPresenceState.filter === 'ALL');
        }
        if (btnOn) {
            btnOn.textContent = 'Conectados' + (total ? (' (' + combinedOn + ')') : '');
            btnOn.classList.toggle('is-active', settingsTeamPresenceState.filter === 'ONLINE');
        }
        if (btnOff) {
            btnOff.textContent = 'Desconectados' + (total ? (' (' + combinedOff + ')') : '');
            btnOff.classList.toggle('is-active', settingsTeamPresenceState.filter === 'OFFLINE');
        }
        if (btnGuests) {
            btnGuests.textContent = 'Invitados' + (gTotal ? (' (' + gOnCount + '/' + gTotal + ')') : '');
            btnGuests.classList.toggle('is-active', settingsTeamPresenceState.filter === 'GUESTS');
        }
        if (!listEl) return;

        if (settingsTeamPresenceState.loading && !total) {
            listEl.innerHTML = '<div class="inv-settings-section-sub">Consultando quién está conectado…</div>';
            return;
        }

        const q = cleanStr(searchEl ? searchEl.value : '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const sourcePool = settingsTeamPresenceState.filter === 'GUESTS' ? guestUsers : allCombined;
        const filtered = sourcePool.filter(function (u) {
            if (settingsTeamPresenceState.filter === 'ONLINE' && !u.online) return false;
            if (settingsTeamPresenceState.filter === 'OFFLINE' && u.online) return false;
            if (q) {
                const hay = [
                    u.nombre,
                    u.correo,
                    u.sucursal,
                    u.rol,
                    u.vista,
                    formatInvPresenceVistaLabel(u.vista),
                    u.deviceLabel,
                    u.slotLabel,
                    u.isGuest ? 'invitado' : ''
                ].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (!filtered.length) {
            let emptyMsg = 'Sin registros.';
            if (!total) {
                if (settingsTeamPresenceState.error === 'no_token' || settingsTeamPresenceState.error === 'auth_failed') {
                    emptyMsg = 'Tu sesión actual no tiene token de presencia. Toca Salir en el menú + y vuelve a iniciar sesión.';
                } else if (settingsTeamPresenceState.error === 'unavailable') {
                    emptyMsg = 'No se pudo consultar el equipo en vivo. Toca ↻ Actualizar para reintentar.';
                }
            } else if (settingsTeamPresenceState.filter === 'GUESTS') {
                emptyMsg = gTotal ? 'Sin invitados coincidentes con esa búsqueda.' : 'Aún no hay invitados registrados en la hoja INVITADOS.';
            } else if (settingsTeamPresenceState.filter === 'ONLINE') {
                emptyMsg = 'Nadie conectado en los últimos 3 minutos.';
            } else if (q) {
                emptyMsg = 'Sin coincidencias para esa búsqueda.';
            }
            listEl.innerHTML = '<div class="inv-settings-section-sub">' + escapeHtml(emptyMsg) + '</div>';
            return;
        }

        const refNow = settingsTeamPresenceState.serverTimeMs || Date.now();
        listEl.innerHTML = filtered.map(function (u) {
            const vistaLbl = formatInvPresenceVistaLabel(u.vista);
            const whereParts = u.isGuest
                ? [
                    u.slotLabel ? ('Lugares: ' + u.slotLabel) : '',
                    u.deviceLabel ? ('📱 ' + u.deviceLabel) : '',
                    vistaLbl ? (u.online ? ('En: ' + vistaLbl) : ('Última vista: ' + vistaLbl)) : ''
                ].filter(Boolean)
                : [
                    u.sucursal ? ('📍 ' + u.sucursal) : '',
                    vistaLbl ? (u.online ? ('En: ' + vistaLbl) : ('Última vista: ' + vistaLbl)) : ''
                ].filter(Boolean);
            const subLine = u.isGuest
                ? (whereParts.join(' · ') || 'Invitado (Solo ver)')
                : ([u.rol || '', whereParts.join(' · ')].filter(Boolean).join(' · ') || '—');
            const timeLbl = u.lastSeenMs ? formatSettingsSessionTime(u.lastSeenMs, refNow) : 'Sin registro';
            const cls = u.online ? 'is-online' : 'is-offline';
            const guestPill = u.isGuest
                ? ' <span class="inv-settings-badge" style="margin-left:5px;font-size:11px;padding:1px 6px;">INVITADO</span>'
                : '';
            const badgeHtml = u.online
                ? '<span class="inv-settings-pill-live">● Conectado</span>'
                : '<span class="inv-settings-badge">Desconectado</span>';
            return (
                '<div class="inv-team-presence-row ' + cls + (u.isGuest ? ' is-guest-row' : '') + '">' +
                    '<div class="inv-team-presence-left">' +
                        '<span class="inv-team-dot ' + cls + '" aria-hidden="true"></span>' +
                        '<div class="inv-settings-item-main">' +
                            '<div class="inv-settings-item-title">' + escapeHtml(u.nombre || (u.isGuest ? 'Invitado' : 'Usuario')) + guestPill + '</div>' +
                            '<div class="inv-settings-item-meta">' + escapeHtml(subLine) + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="inv-team-presence-right">' +
                        badgeHtml +
                        '<span class="inv-team-time">' + escapeHtml(timeLbl) + '</span>' +
                    '</div>' +
                '</div>'
            );
        }).join('');
    };

    window.refreshSettingsTeamPresence = async function (showFeedback) {
        if (!isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('equipoInvitados')) return;
        if (settingsTeamPresenceInFlight && !showFeedback) return;
        settingsTeamPresenceInFlight = true;

        try {
            let token = recoverStoredInvAuthToken(activeAdvisorSession);
            if (!token) {
                try {
                    const raw = localStorage.getItem('creata_inv_advisor_session_v1');
                    const parsed = raw ? JSON.parse(raw) : null;
                    if (parsed && parsed.authToken) token = cleanStr(parsed.authToken);
                } catch (e) {}
            }
            const fallbackKey = readStoredInvAccessKeyFallback(activeAdvisorSession);
            if (!token && fallbackKey) {
                token = await renewInvAuthTokenIfPossible(activeAdvisorSession, false);
            }
            if (!token && !fallbackKey) {
                settingsTeamPresenceState.error = 'no_token';
                settingsTeamPresenceState.users = [];
                settingsTeamPresenceState.guests = [];
                settingsTeamPresenceState.onlineCount = 0;
                settingsTeamPresenceState.offlineCount = 0;
                settingsTeamPresenceState.guestOnlineCount = 0;
                settingsTeamPresenceState.guestOfflineCount = 0;
                window.renderSettingsTeamPresenceList();
                return;
            }
            settingsTeamPresenceState.loading = true;
            settingsTeamPresenceState.error = '';
            window.renderSettingsTeamPresenceList();

            const buildPayload = function (tok, includeKey) {
                const p = {
                    authToken: tok || '',
                    advisorEmail: cleanStr(activeAdvisorSession && activeAdvisorSession.correo),
                    sheetTab: cleanStr(activeAdvisorSession && activeAdvisorSession.sheetTab)
                };
                if (includeKey && fallbackKey) p.accessKey = fallbackKey;
                return p;
            };

            let res = await callInvWebAppPost('inv_presence_list', buildPayload(token, !token), 18000, true);
            if (res && res.renewedAuthToken) {
                persistRenewedInvAuthToken(activeAdvisorSession, res.renewedAuthToken);
            }
            if (!res || res.unavailable || res.needsRedeploy) {
                res = await callInvWebAppGetPresence(buildPayload(token, !token), 18000);
                if (res && res.renewedAuthToken) {
                    persistRenewedInvAuthToken(activeAdvisorSession, res.renewedAuthToken);
                }
            }
            if (res && !res.ok && !res.unavailable && !res.forbidden) {
                const freshTok = await renewInvAuthTokenIfPossible(activeAdvisorSession, true);
                if (freshTok || fallbackKey) {
                    const retryPayload = buildPayload(freshTok || token, true);
                    res = await callInvWebAppPost('inv_presence_list', retryPayload, 18000, true);
                    if (!res || res.unavailable || res.needsRedeploy) {
                        res = await callInvWebAppGetPresence(retryPayload, 18000);
                    }
                    if (res && res.renewedAuthToken) {
                        persistRenewedInvAuthToken(activeAdvisorSession, res.renewedAuthToken);
                    }
                }
            }
            if (res && res.ok && Array.isArray(res.users)) {
                try {
                    if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.ingestPresenceSnapshot === 'function') {
                        window.CreataLiveAlerts.ingestPresenceSnapshot(res);
                    }
                } catch (ePresAlert) {}
                const serverNow = Number(res.serverTimeMs) > 0 ? Number(res.serverTimeMs) : Date.now();
                const thresholdMs = Number(res.thresholdMs) > 0 ? Number(res.thresholdMs) : 180000;
                const list = res.users.filter(Boolean).map(function (raw) {
                    const lastSeenMs = Number(raw.lastSeenMs) > 0 ? Number(raw.lastSeenMs) : 0;
                    const online = typeof raw.online === 'boolean'
                        ? raw.online
                        : Boolean(lastSeenMs > 0 && (serverNow - lastSeenMs) <= thresholdMs);
                    return {
                        nombre: cleanStr(raw.nombre) || 'Usuario',
                        correo: cleanStr(raw.correo),
                        sucursal: cleanStr(raw.sucursal),
                        rol: cleanStr(raw.rol),
                        vista: cleanStr(raw.vista),
                        isGuest: false,
                        online: online,
                        lastSeenMs: lastSeenMs
                    };
                });
                list.sort(function (a, b) {
                    if (a.online !== b.online) return a.online ? -1 : 1;
                    if (b.lastSeenMs !== a.lastSeenMs) return b.lastSeenMs - a.lastSeenMs;
                    return a.nombre.localeCompare(b.nombre, 'es');
                });

                const rawGuests = Array.isArray(res.guests) ? res.guests : [];
                const guestList = rawGuests.filter(Boolean).map(function (raw) {
                    const lastSeenMs = Number(raw.lastSeenMs) > 0 ? Number(raw.lastSeenMs) : 0;
                    const online = typeof raw.online === 'boolean'
                        ? raw.online
                        : Boolean(lastSeenMs > 0 && (serverNow - lastSeenMs) <= thresholdMs);
                    const activePl = typeof raw.activePlaces === 'number' ? raw.activePlaces : (online ? 1 : 0);
                    const maxPl = Number(raw.maxPlaces) > 0 ? Number(raw.maxPlaces) : MAX_GUEST_PLACES_PER_EMAIL;
                    return {
                        nombre: cleanStr(raw.nombre) || 'Invitado',
                        correo: cleanStr(raw.correo),
                        sucursal: 'INVITADOS (SOLO VER)',
                        rol: cleanStr(raw.rol) || 'INVITADO (SOLO VER)',
                        vista: cleanStr(raw.vista),
                        deviceLabel: cleanStr(raw.deviceLabel),
                        activePlaces: activePl,
                        maxPlaces: maxPl,
                        slotLabel: cleanStr(raw.slotLabel) || (activePl + ' / ' + maxPl),
                        isGuest: true,
                        online: online,
                        lastSeenMs: lastSeenMs
                    };
                });
                guestList.sort(function (a, b) {
                    if (a.online !== b.online) return a.online ? -1 : 1;
                    if (b.lastSeenMs !== a.lastSeenMs) return b.lastSeenMs - a.lastSeenMs;
                    return a.nombre.localeCompare(b.nombre, 'es');
                });

                settingsTeamPresenceState.users = list;
                settingsTeamPresenceState.guests = guestList;
                settingsTeamPresenceState.onlineCount = list.filter(function (u) { return u.online; }).length;
                settingsTeamPresenceState.offlineCount = list.length - settingsTeamPresenceState.onlineCount;
                settingsTeamPresenceState.guestOnlineCount = guestList.filter(function (g) { return g.online; }).length;
                settingsTeamPresenceState.guestOfflineCount = guestList.length - settingsTeamPresenceState.guestOnlineCount;
                settingsTeamPresenceState.serverTimeMs = serverNow;
                settingsTeamPresenceState.error = '';
                settingsTeamPresenceState.loading = false;
                window.renderSettingsTeamPresenceList();
                if (showFeedback) {
                    const gSuffix = guestList.length
                        ? (' · Invitados: ' + settingsTeamPresenceState.guestOnlineCount + ' en línea de ' + guestList.length)
                        : '';
                    setSettingsStatusBox('settingsTeamPresenceStatus', 'Equipo actualizado: ' + settingsTeamPresenceState.onlineCount + ' conectados de ' + list.length + gSuffix + '.', 'ok');
                }
                return;
            }
            settingsTeamPresenceState.error = (res && res.unavailable) ? 'unavailable' : 'auth_failed';
        } catch (e) {
            settingsTeamPresenceState.error = 'unavailable';
        } finally {
            settingsTeamPresenceInFlight = false;
        }
        settingsTeamPresenceState.loading = false;
        window.renderSettingsTeamPresenceList();
        if (showFeedback) {
            setSettingsStatusBox('settingsTeamPresenceStatus', 'No se pudo consultar el equipo en vivo. Intenta de nuevo.', 'warn');
        }
    };

    window.revokeSingleSettingsSession = async function (targetDeviceId) {
        if (!activeAdvisorSession || !activeAdvisorSession.authToken || !targetDeviceId) return;
        try {
            const res = await callInvWebAppPost('inv_revoke_session', {
                authToken: activeAdvisorSession.authToken,
                advisorEmail: activeAdvisorSession.correo,
                sheetTab: activeAdvisorSession.sheetTab || '',
                deviceId: getActiveSessionDeviceId(),
                targetDeviceId: targetDeviceId
            }, 15000);
            if (res && res.ok) {
                syncGuestSlotMetaFromSessionResponse(res);
                setSettingsStatusBox('settingsSessionsStatus', 'Sesión cerrada remotamente.', 'ok');
                window.refreshSettingsOpenSessions(false);
            } else {
                setSettingsStatusBox('settingsSessionsStatus', 'No se pudo cerrar esa sesión remota.', 'err');
            }
        } catch (e) {
            setSettingsStatusBox('settingsSessionsStatus', 'Error de red al cerrar la sesión remota.', 'err');
        }
    };

    window.revokeSettingsOtherSessions = async function () {
        if (!activeAdvisorSession || !activeAdvisorSession.authToken) return;
        const btn = document.getElementById('btnSettingsRevokeOthers');
        if (btn) { btn.disabled = true; btn.textContent = 'Cerrando...'; }
        try {
            const res = await callInvWebAppPost('inv_revoke_session', {
                authToken: activeAdvisorSession.authToken,
                advisorEmail: activeAdvisorSession.correo,
                sheetTab: activeAdvisorSession.sheetTab || '',
                deviceId: getActiveSessionDeviceId(),
                targetDeviceId: 'ALL_OTHERS'
            }, 15000);
            if (res && res.ok) {
                syncGuestSlotMetaFromSessionResponse(res);
                const count = Number(res.revokedCount || 0);
                const msg = count === 0
                    ? 'No había otras sesiones abiertas en otros dispositivos.'
                    : ('Se cerraron ' + count + (count === 1 ? ' sesión' : ' sesiones') + ' en otros dispositivos.');
                setSettingsStatusBox('settingsSessionsStatus', msg, 'ok');
                window.refreshSettingsOpenSessions(false);
            } else {
                setSettingsStatusBox('settingsSessionsStatus', 'Actualiza Apps Script para cerrar sesiones en otros dispositivos.', 'warn');
            }
        } catch (e) {
            setSettingsStatusBox('settingsSessionsStatus', 'Error de red al cerrar otras sesiones.', 'err');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Cerrar otras sesiones'; }
        }
    };

    window.searchSettingsProductCandidates = function (queryRaw) {
        if (!isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('gestionProductos')) return;
        const listEl = document.getElementById('settingsProdSuggestList');
        if (!listEl) return;
        const q = String(queryRaw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
        if (!q || q.length < 2) {
            listEl.innerHTML = '';
            listEl.classList.add('hidden');
            return;
        }
        const matches = [];
        for (let i = 0; i < allItems.length && matches.length < 12; i++) {
            const it = allItems[i];
            if (!it || !it.s) continue;
            const hay = (String(it.s) + ' ' + String(it.n || '') + ' ' + String(it.c || ''))
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            if (hay.indexOf(q) !== -1) {
                matches.push(it);
            }
        }
        if (!matches.length) {
            listEl.innerHTML = '<div class="inv-settings-section-sub" style="padding:6px 8px;">Sin coincidencias para "' + escapeHtml(queryRaw) + '".</div>';
            listEl.classList.remove('hidden');
            return;
        }
        listEl.innerHTML = matches.map(it => {
            const sku = String(it.s).toUpperCase();
            const ovr = getProductOverrideForSku(sku);
            const stTag = ovr && ovr.status !== 'VISIBLE' ? (' [' + ovr.status + ']') : '';
            return (
                '<button type="button" class="inv-settings-suggest-btn" data-inv-act="edit-settings-prod" data-sku="' + escapeHtml(sku) + '">' +
                    '<span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(sku + ' · ' + (it.n || '')) + '</span>' +
                    '<span style="font-size:11px;color:var(--inv-muted);flex-shrink:0;">' + escapeHtml((it.c || '') + stTag) + '</span>' +
                '</button>'
            );
        }).join('');
        listEl.classList.remove('hidden');
    };

    window.selectSettingsProductForEdit = function (skuRaw) {
        if (!isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('gestionProductos')) return;
        const sku = String(skuRaw || '').trim().toUpperCase();
        const it = bySkuMap.get(sku) || null;
        const ovr = getProductOverrideForSku(sku);
        if (!it && !ovr) return;
        settingsSelectedProductSku = sku;

        const suggestEl = document.getElementById('settingsProdSuggestList');
        const wrap = document.getElementById('settingsProdEditorWrap');
        const skuLbl = document.getElementById('settingsProdSelectedSkuLabel');
        const stBadge = document.getElementById('settingsProdSelectedStatusBadge');
        const nameInp = document.getElementById('settingsProdNameInput');
        const catInp = document.getElementById('settingsProdCategoryInput');
        const priceInp = document.getElementById('settingsProdPriceInput');
        const noteInp = document.getElementById('settingsProdNoteInput');
        const btnArch = document.getElementById('btnSettingsProdArchive');
        const btnRest = document.getElementById('btnSettingsProdRestore');

        if (suggestEl) suggestEl.classList.add('hidden');
        if (wrap) wrap.classList.remove('hidden');
        const status = (ovr && ovr.status) || 'VISIBLE';
        if (skuLbl) skuLbl.textContent = 'SKU: ' + sku;
        if (stBadge) stBadge.textContent = status;
        if (nameInp) nameInp.value = (ovr && ovr.name) || (it && it.n) || '';
        if (catInp) catInp.value = (ovr && ovr.category) || (it && it._cat) || (it && it.c) || '';
        const parsedPr = it ? parsePriceNum(it.pr) : 0;
        const pVal = (ovr && ovr.price !== null && ovr.price !== undefined && ovr.price !== '') ? ovr.price : (parsedPr > 0 ? parsedPr : '');
        if (priceInp) priceInp.value = pVal !== '' ? String(pVal) : '';
        if (noteInp) noteInp.value = (ovr && ovr.note) || '';
        if (btnArch) btnArch.classList.toggle('hidden', status === 'ARCHIVADO');
        if (btnRest) btnRest.classList.toggle('hidden', status === 'VISIBLE');
        setSettingsStatusBox('settingsProdStatus', '', 'ok');
    };

    function renderSettingsProductOverridesList() {
        const listEl = document.getElementById('settingsProdOverridesList');
        const cntEl = document.getElementById('settingsProductsOverrideCount');
        const entries = Object.keys(invProductOverridesMap || {})
            .map(k => invProductOverridesMap[k])
            .filter(e => e && !/^V(?:COV|FAB):/i.test(String(e.sku || '')));
        if (cntEl) cntEl.textContent = entries.length + (entries.length === 1 ? ' cambio' : ' cambios');
        if (!listEl) return;
        if (!entries.length) {
            listEl.innerHTML = '<div class="inv-settings-section-sub">Aún no hay productos archivados, editados o eliminados.</div>';
            return;
        }
        listEl.innerHTML = entries.map(e => {
            const skuEsc = escapeHtml(e.sku);
            const pillCls = e.status === 'ELIMINADO'
                ? 'inv-settings-pill-del'
                : (e.status === 'ARCHIVADO' ? 'inv-settings-pill-arch' : 'inv-settings-pill-live');
            const subParts = [
                e.name || '',
                e.price !== null && e.price !== undefined ? ('$' + Number(e.price).toLocaleString('es-MX')) : '',
                e.note || ''
            ].filter(Boolean);
            return (
                '<div class="inv-settings-prod-item">' +
                    '<div class="inv-settings-item-main">' +
                        '<div class="inv-settings-item-title">' + skuEsc + '</div>' +
                        '<div class="inv-settings-item-meta">' + escapeHtml(subParts.join(' · ') || 'Sin nota') + '</div>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' +
                        '<span class="' + pillCls + '">' + escapeHtml(e.status) + '</span>' +
                        '<button type="button" class="inv-btn-secondary" style="padding:4px 8px;font-size:11px;" data-inv-act="edit-settings-prod" data-sku="' + skuEsc + '">Editar</button>' +
                    '</div>' +
                '</div>'
            );
        }).join('');
    }

    window.submitSettingsProductAction = async function (opRaw) {
        if (settingsProdInFlight || !isRealAdminAccount() || isKevinAdvisorPreviewActive() || !hasAdminPerm('gestionProductos')) return;
        const sku = String(settingsSelectedProductSku || '').trim().toUpperCase();
        if (!sku) {
            setSettingsStatusBox('settingsProdStatus', 'Primero selecciona un SKU de la búsqueda.', 'err');
            return;
        }
        const op = String(opRaw || 'SAVE').toUpperCase();
        if (op === 'DELETE') {
            if (typeof window.confirm === 'function' && !window.confirm('¿Eliminar ' + sku + ' de la vista del Cotizador? (No borra filas ni fórmulas de INVENTARIO_EN_VIVO y podrás restaurarlo después).')) {
                return;
            }
        }
        const nameVal = cleanStr((document.getElementById('settingsProdNameInput') || {}).value);
        const catVal = cleanStr((document.getElementById('settingsProdCategoryInput') || {}).value);
        const priceRaw = cleanStr((document.getElementById('settingsProdPriceInput') || {}).value);
        const noteVal = cleanStr((document.getElementById('settingsProdNoteInput') || {}).value);
        const actorEmail = cleanStr(activeAdvisorSession && activeAdvisorSession.correo) || OWNER_FOTOS_EMAIL;

        settingsProdInFlight = true;
        setSettingsStatusBox('settingsProdStatus', 'Guardando...', 'warn');

        const localNextStatus = op === 'ARCHIVE' ? 'ARCHIVADO' : (op === 'DELETE' ? 'ELIMINADO' : (op === 'RESTORE' ? 'VISIBLE' : ((getProductOverrideForSku(sku) || {}).status || 'VISIBLE')));
        const localEntry = {
            sku: sku,
            status: localNextStatus,
            name: nameVal,
            category: catVal,
            price: priceRaw !== '' && isFinite(Number(priceRaw)) ? Number(priceRaw) : null,
            note: noteVal,
            updatedBy: actorEmail,
            updatedAt: new Date().toLocaleString('es-MX')
        };

        try {
            const res = await callInvWebAppPost('inv_product_override_save', {
                authToken: activeAdvisorSession.authToken || '',
                advisorEmail: actorEmail,
                sheetTab: activeAdvisorSession.sheetTab || 'CUENTAS ADMINISTRATIVAS',
                sku: sku,
                op: op,
                name: nameVal,
                category: catVal,
                price: priceRaw,
                note: noteVal
            }, 20000);

            if (res && res.ok && res.override) {
                invProductOverridesMap[sku] = res.override;
                saveLocalProductOverridesMap(invProductOverridesMap);
                rerenderCatalogAfterOverrideChange();
                window.selectSettingsProductForEdit(sku);
                renderSettingsProductOverridesList();
                const verb = op === 'ARCHIVE' ? 'archivado' : (op === 'DELETE' ? 'eliminado del cotizador' : (op === 'RESTORE' ? 'restaurado a visible' : 'guardado'));
                setSettingsStatusBox('settingsProdStatus', 'SKU ' + sku + ' ' + verb + ' correctamente en la nube.', 'ok');
            } else {
                invProductOverridesMap[sku] = localEntry;
                saveLocalProductOverridesMap(invProductOverridesMap);
                rerenderCatalogAfterOverrideChange();
                window.selectSettingsProductForEdit(sku);
                renderSettingsProductOverridesList();
                setSettingsStatusBox('settingsProdStatus', 'Aplicado localmente (' + ((res && res.error) || 'actualiza Apps Script de Control de Productos para sincronizarlo a todos los asesores') + ').', 'warn');
            }
        } catch (e) {
            invProductOverridesMap[sku] = localEntry;
            saveLocalProductOverridesMap(invProductOverridesMap);
            rerenderCatalogAfterOverrideChange();
            window.selectSettingsProductForEdit(sku);
            renderSettingsProductOverridesList();
            setSettingsStatusBox('settingsProdStatus', 'Aplicado en este dispositivo; sincroniza Apps Script para replicarlo.', 'warn');
        } finally {
            settingsProdInFlight = false;
        }
    };

    // ========================================================================
    // REGISTRO DE DEMANDA / PIEZAS SOLICITADAS SIN STOCK (DEMANDA_SIN_STOCK)
    // ========================================================================
    const INV_OOS_LOCAL_BACKUP_KEY = 'creata_inv_oos_requests_backup_v1';
    let oosReqInFlight = false;
    let oosReqActiveContext = null;

    function computeStockSummaryForDemandItem(it) {
        if (!it || !Array.isArray(it.st)) return 'Sin dato de stock';
        const lppt = Math.max(0, Number(it.st[0]) || 0);
        let storeTotal = 0;
        for (let i = 1; i < it.st.length; i++) {
            storeTotal += Math.max(0, Number(it.st[i]) || 0);
        }
        if (storeTotal === 0 && lppt === 0) return '0 en tiendas · 0 LPPT (Agotado)';
        return storeTotal + ' en tiendas/CEDIS · ' + lppt + ' LPPT';
    }

    function buildOutOfStockRequestContext(itemOverride, groupOverride) {
        const it = itemOverride || currentDetailItem || null;
        const grp = groupOverride || currentGroup || null;
        if (it) {
            const sku = cleanStr(it.s).toUpperCase();
            const modelName = stripDimensionsFromProductText(it.n) || cleanStr(it._groupTitle) || sku;
            const category = cleanStr(it.c || (grp && grp.category) || '');
            const varParts = [];
            const bedSz = (typeof resolveItemBedSize === 'function') ? resolveItemBedSize(it) : null;
            if (bedSz && bedSz.key && bedSz.key !== 'UNSPECIFIED' && bedSz.label) {
                varParts.push(bedSz.label);
            }
            const fabText = [cleanStr(it.tl), cleanStr(it.ct)].filter(Boolean).join(' ').trim();
            if (fabText) varParts.push(fabText);
            const woodText = [cleanStr(it.md), cleanStr(it.cm)].filter(Boolean).join(' ').trim();
            if (!fabText && woodText) varParts.push(woodText);
            return {
                sku: sku,
                modelName: modelName.toUpperCase(),
                category: category,
                variantInfo: varParts.join(' · '),
                stockSummary: computeStockSummaryForDemandItem(it)
            };
        }
        if (grp) {
            const itemsArr = Array.isArray(grp.items) ? grp.items : [];
            const sample = itemsArr[0] || null;
            const sku = sample && sample.s ? cleanStr(sample.s).toUpperCase() : cleanStr(grp.key).toUpperCase();
            const modelName = cleanStr(grp.displayTitle || grp.title || sku).toUpperCase();
            const category = cleanStr((sample && sample.c) || grp.category || '');
            const varParts = [];
            if (currentGroupBedSizeKey) varParts.push(currentGroupBedSizeKey);
            if (currentGroupFabricKey) varParts.push(currentGroupFabricKey);
            return {
                sku: sku,
                modelName: modelName,
                category: category,
                variantInfo: varParts.join(' · '),
                stockSummary: itemsArr.length ? ('Grupo (' + itemsArr.length + ' variantes)') : 'Sin stock'
            };
        }
        return {
            sku: '',
            modelName: '',
            category: '',
            variantInfo: '',
            stockSummary: 'Sin dato de stock'
        };
    }

    function saveOutOfStockRequestLocalBackup(entry) {
        try {
            const safeEntry = Object.assign({}, entry || {});
            delete safeEntry.authToken;
            delete safeEntry.accessKey;
            const raw = localStorage.getItem(INV_OOS_LOCAL_BACKUP_KEY);
            const arr = raw ? (JSON.parse(raw) || []) : [];
            if (Array.isArray(arr)) {
                arr.unshift(safeEntry);
                localStorage.setItem(INV_OOS_LOCAL_BACKUP_KEY, JSON.stringify(arr.slice(0, 60)));
            }
        } catch (e) {}
    }

    window.openOutOfStockRequestModal = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;
        const modal = document.getElementById('outOfStockRequestModal');
        if (!modal) return;

        const ctx = buildOutOfStockRequestContext();
        oosReqActiveContext = ctx;

        const skuEl = document.getElementById('oosReqSkuInput');
        const modelEl = document.getElementById('oosReqModelInput');
        const qtyEl = document.getElementById('oosReqQtyInput');
        const comEl = document.getElementById('oosReqCommentsInput');
        const btnEl = document.getElementById('btnOosReqSubmit');

        if (skuEl) skuEl.value = ctx.sku || '';
        if (modelEl) modelEl.value = ctx.modelName || '';
        if (qtyEl) qtyEl.value = '1';
        if (comEl) comEl.value = '';
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Guardar';
        }
        setSettingsStatusBox('oosReqStatus', '', 'ok');

        modal.classList.add('open');
        notifyInvBackStatePush('out_of_stock_request_modal');
        setTimeout(function () {
            if (comEl && typeof comEl.focus === 'function') comEl.focus();
        }, 40);
    };

    window.closeOutOfStockRequestModal = function () {
        const modal = document.getElementById('outOfStockRequestModal');
        if (modal) modal.classList.remove('open');
    };

    window.submitOutOfStockRequest = async function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        if (oosReqInFlight || !activeAdvisorSession || activeAdvisorSession.mustChangeKey || isGuestSession()) return;

        const skuEl = document.getElementById('oosReqSkuInput');
        const modelEl = document.getElementById('oosReqModelInput');
        const qtyEl = document.getElementById('oosReqQtyInput');
        const comEl = document.getElementById('oosReqCommentsInput');
        const btnEl = document.getElementById('btnOosReqSubmit');

        const sku = cleanStr(skuEl ? skuEl.value : '').toUpperCase();
        const modelName = cleanStr(modelEl ? modelEl.value : '').toUpperCase();
        const qtyRaw = Number(qtyEl ? qtyEl.value : 1);
        const qty = (isFinite(qtyRaw) && qtyRaw >= 1) ? Math.min(999, Math.round(qtyRaw)) : 1;
        const variantInfo = cleanStr(oosReqActiveContext && oosReqActiveContext.variantInfo);
        const comments = cleanStr(comEl ? comEl.value : '');

        if (!sku && !modelName) {
            setSettingsStatusBox('oosReqStatus', 'Falta el SKU o modelo.', 'err');
            return;
        }
        if (!comments) {
            setSettingsStatusBox('oosReqStatus', 'Escribe un comentario.', 'err');
            if (comEl && typeof comEl.focus === 'function') comEl.focus();
            return;
        }

        const activeStore = isKevinAdvisorPreviewActive()
            ? getKevinAdvisorPreviewStore()
            : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab || 'SIN ASIGNAR');
        const resolvedOosToken = recoverStoredInvAuthToken(activeAdvisorSession);
        if (resolvedOosToken && !activeAdvisorSession.authToken) {
            activeAdvisorSession.authToken = resolvedOosToken;
        }
        const payload = {
            authToken: resolvedOosToken || '',
            advisorEmail: cleanStr(activeAdvisorSession.correo),
            sheetTab: cleanStr(activeAdvisorSession.sheetTab),
            erpStore: activeStore,
            sku: sku,
            modelName: modelName,
            category: cleanStr(oosReqActiveContext && oosReqActiveContext.category),
            variantInfo: variantInfo,
            qty: qty,
            comments: comments,
            stockSummary: cleanStr(oosReqActiveContext && oosReqActiveContext.stockSummary)
        };

        oosReqInFlight = true;
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Guardando...';
        }
        setSettingsStatusBox('oosReqStatus', 'Guardando...', 'warn');

        try {
            const res = await callInvWebAppPost('inv_register_demand_request', payload, 18000, true);
            if (res && res.ok) {
                const folio = cleanStr(res.requestId || '');
                saveOutOfStockRequestLocalBackup(Object.assign({ synced: true, requestId: folio, savedAt: Date.now() }, payload));
                setSettingsStatusBox('oosReqStatus', '✓ Guardado' + (folio ? (' · ' + folio) : ''), 'ok');
                if (typeof showToast === 'function') {
                    showToast('Guardado en Sin stock' + (folio ? (' · ' + folio) : ''));
                }
                setTimeout(function () {
                    window.closeOutOfStockRequestModal();
                }, 800);
            } else if (res && res.needsRedeploy) {
                saveOutOfStockRequestLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                setSettingsStatusBox(
                    'oosReqStatus',
                    'Falta publicar una "Nueva versión" en Google Apps Script (Implementar → Administrar implementaciones → Editar).',
                    'err'
                );
            } else if (res && res.authRequired) {
                saveOutOfStockRequestLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                const authMsg = (res && res.error) ? res.error : 'Tu sesión expiró. Confirma tu contraseña y presiona Guardar de nuevo.';
                setSettingsStatusBox('oosReqStatus', authMsg, 'warn');
                if (typeof promptSessionReauth === 'function') {
                    promptSessionReauth(authMsg, null);
                }
            } else {
                saveOutOfStockRequestLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                const errMsg = (res && res.error) ? res.error : 'No se pudo conectar con Apps Script.';
                setSettingsStatusBox('oosReqStatus', errMsg, 'warn');
            }
        } catch (err) {
            saveOutOfStockRequestLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
            setSettingsStatusBox('oosReqStatus', 'Error de red. Guardado local.', 'err');
        } finally {
            oosReqInFlight = false;
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = 'Guardar';
            }
        }
    };

    // ========================================================================
    // REGISTRO DE SUGERENCIAS DE COMPRA (SUGERENCIAS_DE_COMPRA — PARA TODOS)
    // ========================================================================
    const INV_PURCHASE_SUG_LOCAL_BACKUP_KEY = 'creata_inv_purchase_suggestions_backup_v1';
    let purchaseSugInFlight = false;
    let purchaseSugSelectedAmbiente = '';

    function savePurchaseSuggestionLocalBackup(entry) {
        try {
            const safeEntry = Object.assign({}, entry || {});
            delete safeEntry.authToken;
            delete safeEntry.accessKey;
            const raw = localStorage.getItem(INV_PURCHASE_SUG_LOCAL_BACKUP_KEY);
            const arr = raw ? (JSON.parse(raw) || []) : [];
            if (Array.isArray(arr)) {
                arr.unshift(safeEntry);
                localStorage.setItem(INV_PURCHASE_SUG_LOCAL_BACKUP_KEY, JSON.stringify(arr.slice(0, 60)));
            }
        } catch (e) {}
    }

    function syncPurchaseSuggestionAmbienteUi(val) {
        const norm = String(val || '').trim().toUpperCase();
        purchaseSugSelectedAmbiente = (norm === 'INTERIOR' || norm === 'EXTERIOR') ? norm : '';
        const intOpt = document.getElementById('purchaseSugOptInterior');
        const extOpt = document.getElementById('purchaseSugOptExterior');
        const intInp = document.getElementById('purchaseSugAmbInterior');
        const extInp = document.getElementById('purchaseSugAmbExterior');
        if (intOpt) intOpt.classList.toggle('is-selected', purchaseSugSelectedAmbiente === 'INTERIOR');
        if (extOpt) extOpt.classList.toggle('is-selected', purchaseSugSelectedAmbiente === 'EXTERIOR');
        if (intInp) intInp.checked = purchaseSugSelectedAmbiente === 'INTERIOR';
        if (extInp) extInp.checked = purchaseSugSelectedAmbiente === 'EXTERIOR';
    }

    window.selectPurchaseSuggestionAmbiente = function (val) {
        syncPurchaseSuggestionAmbienteUi(val);
    };

    window.openPurchaseSuggestionModal = function () {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        const modal = document.getElementById('purchaseSuggestionModal');
        if (!modal) return;

        syncPurchaseSuggestionAmbienteUi('');
        const typeEl = document.getElementById('purchaseSugProductTypeInput');
        const comEl = document.getElementById('purchaseSugCommentsInput');
        const btnEl = document.getElementById('btnPurchaseSugSubmit');

        if (typeEl) typeEl.value = '';
        if (comEl) comEl.value = '';
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = 'Enviar sugerencia';
        }
        setSettingsStatusBox('purchaseSugStatus', '', 'ok');

        modal.classList.add('open');
        notifyInvBackStatePush('purchase_suggestion_modal');
    };

    window.closePurchaseSuggestionModal = function () {
        const modal = document.getElementById('purchaseSuggestionModal');
        if (modal) modal.classList.remove('open');
    };

    window.submitPurchaseSuggestion = async function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        if (purchaseSugInFlight || !activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;

        const intInp = document.getElementById('purchaseSugAmbInterior');
        const extInp = document.getElementById('purchaseSugAmbExterior');
        const typeEl = document.getElementById('purchaseSugProductTypeInput');
        const comEl = document.getElementById('purchaseSugCommentsInput');
        const btnEl = document.getElementById('btnPurchaseSugSubmit');

        let ambiente = purchaseSugSelectedAmbiente;
        if (intInp && intInp.checked) ambiente = 'INTERIOR';
        else if (extInp && extInp.checked) ambiente = 'EXTERIOR';

        const tipoProducto = cleanStr(typeEl ? typeEl.value : '');
        const comments = cleanStr(comEl ? comEl.value : '');

        if (ambiente !== 'INTERIOR' && ambiente !== 'EXTERIOR') {
            setSettingsStatusBox('purchaseSugStatus', 'Selecciona Interior o Exterior.', 'err');
            return;
        }
        if (!tipoProducto) {
            setSettingsStatusBox('purchaseSugStatus', 'Indica el tipo de producto.', 'err');
            if (typeEl && typeof typeEl.focus === 'function') typeEl.focus();
            return;
        }
        if (!comments) {
            setSettingsStatusBox('purchaseSugStatus', 'Escribe tus comentarios.', 'err');
            if (comEl && typeof comEl.focus === 'function') comEl.focus();
            return;
        }

        const activeStore = isKevinAdvisorPreviewActive()
            ? getKevinAdvisorPreviewStore()
            : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab || 'SIN ASIGNAR');
        const resolvedSugToken = recoverStoredInvAuthToken(activeAdvisorSession);
        if (resolvedSugToken && !activeAdvisorSession.authToken) {
            activeAdvisorSession.authToken = resolvedSugToken;
        }
        const payload = {
            authToken: resolvedSugToken || '',
            advisorEmail: cleanStr(activeAdvisorSession.correo),
            sheetTab: cleanStr(activeAdvisorSession.sheetTab),
            erpStore: activeStore,
            ambiente: ambiente,
            tipoProducto: tipoProducto,
            comments: comments
        };

        purchaseSugInFlight = true;
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Enviando...';
        }
        setSettingsStatusBox('purchaseSugStatus', 'Guardando sugerencia...', 'warn');

        try {
            const res = await callInvWebAppPost('inv_register_purchase_suggestion', payload, 18000, true);
            if (res && res.ok) {
                const folio = cleanStr(res.suggestionId || '');
                savePurchaseSuggestionLocalBackup(Object.assign({ synced: true, suggestionId: folio, savedAt: Date.now() }, payload));
                setSettingsStatusBox('purchaseSugStatus', '✓ Sugerencia enviada' + (folio ? (' · ' + folio) : ''), 'ok');
                if (typeof showToast === 'function') {
                    showToast('Sugerencia de compra registrada' + (folio ? (' · ' + folio) : ''));
                }
                setTimeout(function () {
                    window.closePurchaseSuggestionModal();
                }, 800);
            } else if (res && res.needsRedeploy) {
                savePurchaseSuggestionLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                setSettingsStatusBox(
                    'purchaseSugStatus',
                    'Falta publicar una "Nueva versión" en Google Apps Script (Implementar → Administrar implementaciones → Editar) para activar Sugerencias de compra.',
                    'err'
                );
            } else if (res && res.authRequired) {
                savePurchaseSuggestionLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                const authMsg = (res && res.error) ? res.error : 'Tu sesión expiró. Confirma tu contraseña y vuelve a enviar tu sugerencia.';
                setSettingsStatusBox('purchaseSugStatus', authMsg, 'warn');
                if (typeof promptSessionReauth === 'function') {
                    promptSessionReauth(authMsg, null);
                }
            } else {
                savePurchaseSuggestionLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
                const errMsg = (res && res.error) ? res.error : 'No se pudo conectar con Apps Script.';
                setSettingsStatusBox('purchaseSugStatus', errMsg, 'warn');
            }
        } catch (err) {
            savePurchaseSuggestionLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
            setSettingsStatusBox('purchaseSugStatus', 'Error de red. Guardado local.', 'err');
        } finally {
            purchaseSugInFlight = false;
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = 'Enviar sugerencia';
            }
        }
    };

    // ========================================================================
    // PREGUNTA INICIAL AL ABRIR LA APP (HOJA "PREGUNTA_INICIAL" · PERMISO VER_PREGUNTA_INICIAL)
    // ========================================================================
    const INV_INITIAL_QUESTION_LOCAL_BACKUP_KEY = 'creata_inv_initial_question_backup_v1';
    const INITIAL_QUESTION_OPTIONS = [
        { key: 'redes_sociales', label: 'Redes sociales (Instagram, Facebook, TikTok, Pinterest)' },
        { key: 'publicidad_internet', label: 'Publicidad en internet (Google, anuncios, IA)' },
        { key: 'recomendacion_amigo', label: 'Recomendación de un amigo o familiar' },
        { key: 'recomendacion_profesional', label: 'Recomendación de arquitecto, diseñador o interiorista' },
        { key: 'publicidad_tradicional', label: 'Publicidad tradicional (espectaculares, radio, revistas)' },
        { key: 'eventos_exposiciones', label: 'Eventos o exposiciones' },
        { key: 'whatsapp_correo', label: 'WhatsApp o correo electrónico' },
        { key: 'showroom_proyectos', label: 'Showroom, Proyectos de interiorismo, hotelería o Airbnb.' },
        { key: 'pase_frente_tienda', label: 'Pasé frente a la tienda' },
        { key: 'ya_era_cliente', label: 'Ya era cliente de CREATA' }
    ];
    let initialQuestionInFlight = false;
    let initialQuestionSelectedKey = '';
    let initialQuestionShownThisBoot = false;

    function saveInitialQuestionLocalBackup(entry) {
        try {
            const safeEntry = Object.assign({}, entry || {});
            delete safeEntry.authToken;
            delete safeEntry.accessKey;
            const raw = localStorage.getItem(INV_INITIAL_QUESTION_LOCAL_BACKUP_KEY);
            const arr = raw ? (JSON.parse(raw) || []) : [];
            if (Array.isArray(arr)) {
                arr.unshift(safeEntry);
                localStorage.setItem(INV_INITIAL_QUESTION_LOCAL_BACKUP_KEY, JSON.stringify(arr.slice(0, 80)));
            }
        } catch (e) {}
    }

    function syncInitialQuestionOptionUi(keyVal) {
        const cleanKey = cleanStr(keyVal);
        const found = INITIAL_QUESTION_OPTIONS.find(function (o) { return o.key === cleanKey; });
        initialQuestionSelectedKey = found ? found.key : '';
        for (let i = 0; i < INITIAL_QUESTION_OPTIONS.length; i++) {
            const opt = INITIAL_QUESTION_OPTIONS[i];
            const cardEl = document.getElementById('initQCard_' + opt.key);
            const radioEl = document.getElementById('initQRadio_' + opt.key);
            const isSel = initialQuestionSelectedKey === opt.key;
            if (cardEl) cardEl.classList.toggle('is-selected', isSel);
            if (radioEl) radioEl.checked = isSel;
        }
        const submitBtn = document.getElementById('btnInitialQuestionSubmit');
        if (submitBtn && !initialQuestionInFlight) {
            submitBtn.disabled = !initialQuestionSelectedKey;
        }
    }

    window.selectInitialQuestionOption = function (keyVal) {
        syncInitialQuestionOptionUi(keyVal);
    };

    window.openInitialQuestionModal = function (opts) {
        const o = opts || {};
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return false;
        if (!canSeePreguntaInicial()) return false;
        const modal = document.getElementById('initialQuestionModal');
        if (!modal) return false;

        const logoImg = document.getElementById('initialQuestionLogoImg');
        if (logoImg && window.CREATA_LOGO_B64 && !logoImg.getAttribute('src')) {
            logoImg.setAttribute('src', window.CREATA_LOGO_B64);
        }

        const permsBtn = document.getElementById('btnInitialQuestionManagePerms');
        if (permsBtn) {
            permsBtn.classList.toggle('hidden', !(isRealKevinOwner() && !isKevinAdvisorPreviewActive() && hasAdminPerm('historial')));
        }

        syncInitialQuestionOptionUi('');
        const submitBtn = document.getElementById('btnInitialQuestionSubmit');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Continuar';
        }
        setSettingsStatusBox('initialQuestionStatus', '', 'ok');

        modal.classList.add('open');
        if (!o.silentBackNav) {
            notifyInvBackStatePush('initial_question_modal');
        }
        return true;
    };

    window.closeInitialQuestionModal = function () {
        const modal = document.getElementById('initialQuestionModal');
        if (modal) modal.classList.remove('open');
    };

    window.resetStartupInitialQuestionFlag = function () {
        initialQuestionShownThisBoot = false;
    };

    window.maybeTriggerStartupInitialQuestion = function () {
        if (initialQuestionShownThisBoot) return false;
        if (window.__CREATA_SKIP_STARTUP_QUESTION__ === true) return false;
        if (!window.CREATA_LOGO_B64 && window.__CREATA_ENABLE_STARTUP_QUESTION__ !== true) return false;
        try {
            if (typeof window !== 'undefined' && window.frameElement && window.frameElement.id === 'fotosSplitCotizadorFrame') {
                return false;
            }
        } catch (e) {}
        if (!canSeePreguntaInicial()) return false;
        const opened = window.openInitialQuestionModal({ isStartup: true });
        if (opened) {
            initialQuestionShownThisBoot = true;
        }
        return opened;
    };

    window.submitInitialQuestion = async function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        if (initialQuestionInFlight || !activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;

        let chosenKey = initialQuestionSelectedKey;
        if (!chosenKey) {
            for (let i = 0; i < INITIAL_QUESTION_OPTIONS.length; i++) {
                const rEl = document.getElementById('initQRadio_' + INITIAL_QUESTION_OPTIONS[i].key);
                if (rEl && rEl.checked) {
                    chosenKey = INITIAL_QUESTION_OPTIONS[i].key;
                    break;
                }
            }
        }
        const chosenObj = INITIAL_QUESTION_OPTIONS.find(function (o) { return o.key === chosenKey; });
        if (!chosenObj) {
            setSettingsStatusBox('initialQuestionStatus', 'Selecciona una opción para continuar.', 'err');
            return;
        }

        const activeStore = isKevinAdvisorPreviewActive()
            ? getKevinAdvisorPreviewStore()
            : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab || 'SIN ASIGNAR');
        const resolvedToken = recoverStoredInvAuthToken(activeAdvisorSession);
        if (resolvedToken && !activeAdvisorSession.authToken) {
            activeAdvisorSession.authToken = resolvedToken;
        }
        const devLabel = (typeof getClientDeviceLabel === 'function') ? getClientDeviceLabel() : 'Navegador';
        const payload = {
            authToken: resolvedToken || '',
            advisorEmail: cleanStr(activeAdvisorSession.correo),
            sheetTab: cleanStr(activeAdvisorSession.sheetTab),
            erpStore: activeStore,
            optionKey: chosenObj.key,
            optionLabel: chosenObj.label,
            deviceLabel: devLabel
        };

        initialQuestionInFlight = true;
        const btnEl = document.getElementById('btnInitialQuestionSubmit');
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = 'Guardando...';
        }
        setSettingsStatusBox('initialQuestionStatus', 'Registrando respuesta...', 'warn');

        try {
            let res = await callInvWebAppPost('inv_register_initial_question', payload, 25000, true);
            if ((!res || !res.ok) && (!res || res.retryable || res.unavailable)) {
                await new Promise(function (r) { setTimeout(r, 900); });
                res = await callInvWebAppPost('inv_register_initial_question', payload, 25000, true);
            }
            if (res && res.ok) {
                const recId = cleanStr(res.recordId || '');
                saveInitialQuestionLocalBackup(Object.assign({ synced: true, recordId: recId, savedAt: Date.now() }, payload));
                setSettingsStatusBox('initialQuestionStatus', '✓ Respuesta registrada' + (recId ? (' · ' + recId) : ''), 'ok');
                if (typeof showToast === 'function') {
                    showToast('Respuesta registrada: ' + chosenObj.label);
                }
                setTimeout(function () {
                    window.closeInitialQuestionModal();
                }, 420);
            } else {
                const errReason = cleanStr(res && (res.error || (res.unavailable ? 'Timeout/red' : 'Sin respuesta')));
                saveInitialQuestionLocalBackup(Object.assign({ synced: false, error: errReason, savedAt: Date.now() }, payload));
                // Respaldo inmediato en bitácora cloud (ALERTA TÉCNICA para no disparar falsa alarma crítica)
                callInvWebAppPost('inv_log_event', {
                    authToken: resolvedToken || '',
                    classification: 'ALERTA TÉCNICA',
                    module: 'Pregunta Inicial',
                    event: 'PREGUNTA INICIAL REGISTRADA',
                    status: '⚠️ RESPALDO',
                    user: cleanStr((activeAdvisorSession.nombre || '') + ' (' + (activeAdvisorSession.correo || '') + ')'),
                    branch: activeStore,
                    ref: chosenObj.key,
                    detail: chosenObj.label,
                    analysis: 'Dispositivo: ' + devLabel + (errReason ? (' · Motivo respaldo: ' + errReason) : '')
                }, 10000).catch(function () {});
                if (typeof showToast === 'function') {
                    showToast('Respuesta guardada: ' + chosenObj.label);
                }
                window.closeInitialQuestionModal();
            }
        } catch (err) {
            saveInitialQuestionLocalBackup(Object.assign({ synced: false, savedAt: Date.now() }, payload));
            window.closeInitialQuestionModal();
        } finally {
            initialQuestionInFlight = false;
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = 'Continuar';
            }
        }
    };
