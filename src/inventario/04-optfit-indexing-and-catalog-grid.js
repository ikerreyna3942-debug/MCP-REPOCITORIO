    const THUMB_PLACEHOLDER_SVG =
        '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>';

    const FAILED_DRIVE_PHOTO_COOLDOWN_MS = 15000;
    const _failedDrivePhotoTs = new Map();
    const failedDrivePhotoIds = {
        add(id) {
            if (id) _failedDrivePhotoTs.set(String(id), Date.now());
            return this;
        },
        has(id) {
            if (!id) return false;
            const k = String(id);
            const ts = _failedDrivePhotoTs.get(k);
            if (!ts) return false;
            if ((Date.now() - ts) > FAILED_DRIVE_PHOTO_COOLDOWN_MS) {
                _failedDrivePhotoTs.delete(k);
                return false;
            }
            return true;
        },
        delete(id) {
            return id ? _failedDrivePhotoTs.delete(String(id)) : false;
        },
        clear() {
            _failedDrivePhotoTs.clear();
        },
    };
    const OPTFIT_STORAGE_KEY = 'creata_optfit_bbox_v2';
    const OPTFIT_MAX_ENTRIES = 800;
    const OPTFIT_TARGET_FILL = 0.78;
    let optFitMap = null;
    let optFitSaveTimer = null;
    let optFitCanvas = null;
    let optFitCtx = null;
    const optFitQueue = [];
    let optFitScheduled = false;

    function loadOptFitMap() {
        if (optFitMap) return optFitMap;
        optFitMap = {};
        try {
            let raw = null;
            try { raw = localStorage.getItem(OPTFIT_STORAGE_KEY); } catch (eLs) {}
            if (!raw) {
                try { raw = sessionStorage.getItem(OPTFIT_STORAGE_KEY); } catch (eSs) {}
            }
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') optFitMap = parsed;
            }
        } catch (e) {
            optFitMap = {};
        }
        return optFitMap;
    }

    function scheduleSaveOptFitMap() {
        if (optFitSaveTimer) return;
        optFitSaveTimer = setTimeout(function () {
            optFitSaveTimer = null;
            try {
                const map = loadOptFitMap();
                const keys = Object.keys(map);
                if (keys.length > OPTFIT_MAX_ENTRIES) {
                    const excess = keys.length - OPTFIT_MAX_ENTRIES;
                    for (let i = 0; i < excess; i++) delete map[keys[i]];
                }
                const serialized = JSON.stringify(map);
                try { localStorage.setItem(OPTFIT_STORAGE_KEY, serialized); } catch (eLs) {}
                try { sessionStorage.setItem(OPTFIT_STORAGE_KEY, serialized); } catch (eSs) {}
            } catch (e) {}
        }, 500);
    }

    /**
     * Detecta la caja de contenido del producto sobre fondo uniforme de estudio
     * (blanco/transparente/gris claro) muestreando ÚNICAMENTE los píxeles reales
     * de la imagen (sin franjas letterbox) y filtrando motas aisladas de 1px.
     */
    function detectStudioContentBounds(rgba, w, h, naturalWidth, naturalHeight) {
        if (!rgba || !w || !h || w < 12 || h < 12) return null;
        const ring = (w < 24 || h < 24) ? 1 : 2;
        let borderCount = 0;
        let transCount = 0;
        let sumR = 0, sumG = 0, sumB = 0;
        const bSamples = [];
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (x >= ring && x < w - ring && y >= ring && y < h - ring) continue;
                const idx = (y * w + x) * 4;
                const a = rgba[idx + 3];
                borderCount++;
                if (a < 24) {
                    transCount++;
                } else {
                    sumR += rgba[idx];
                    sumG += rgba[idx + 1];
                    sumB += rgba[idx + 2];
                    bSamples.push(rgba[idx], rgba[idx + 1], rgba[idx + 2]);
                }
            }
        }
        const transRatio = borderCount > 0 ? (transCount / borderCount) : 0;
        const useAlpha = transRatio >= 0.08;
        const opaqueBorder = bSamples.length / 3;
        const mR = opaqueBorder > 0 ? sumR / opaqueBorder : 255;
        const mG = opaqueBorder > 0 ? sumG / opaqueBorder : 255;
        const mB = opaqueBorder > 0 ? sumB / opaqueBorder : 255;
        let varSum = 0;
        for (let i = 0; i < bSamples.length; i += 3) {
            const dr = bSamples[i] - mR;
            const dg = bSamples[i + 1] - mG;
            const db = bSamples[i + 2] - mB;
            varSum += (dr * dr + dg * dg + db * db) / 3;
        }
        const borderStdDev = opaqueBorder > 0 ? Math.sqrt(varSum / opaqueBorder) : 0;

        const maxCh = Math.max(mR, mG, mB);
        const minCh = Math.min(mR, mG, mB);
        const isPureWhiteBg = useAlpha || (minCh >= 244 && (maxCh - minCh) <= 12);
        if (!useAlpha) {
            if (isPureWhiteBg) {
                if (borderStdDev > 24) return null;
            } else {
                // Fondo gris claro uniforme de estudio permitido; fotos ambiente/oscuras se respetan intactas
                if (borderStdDev > 20 || minCh < 212 || (maxCh - minCh) > 20) return null;
            }
        }

        const thresh = Math.max(30, Math.min(64, Math.round(28 + borderStdDev * 2.2)));
        const mask = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
            const rowOff = y * w;
            for (let x = 0; x < w; x++) {
                const idx = (rowOff + x) * 4;
                const a = rgba[idx + 3];
                if (a <= 24) continue;
                if (useAlpha) {
                    mask[rowOff + x] = 1;
                } else {
                    const dist = Math.abs(rgba[idx] - mR) + Math.abs(rgba[idx + 1] - mG) + Math.abs(rgba[idx + 2] - mB);
                    if (dist > thresh) mask[rowOff + x] = 1;
                }
            }
        }

        // Filtro 8-vecinos: elimina píxeles aislados de polvo/compresión conservando patas delgadas
        let minX = w, minY = h, maxX = -1, maxY = -1, fgCount = 0;
        for (let y = 0; y < h; y++) {
            const rowOff = y * w;
            const y0 = y > 0 ? y - 1 : 0;
            const y1 = y < h - 1 ? y + 1 : h - 1;
            for (let x = 0; x < w; x++) {
                if (!mask[rowOff + x]) continue;
                const x0 = x > 0 ? x - 1 : 0;
                const x1 = x < w - 1 ? x + 1 : w - 1;
                let hasNeighbor = false;
                for (let ny = y0; ny <= y1 && !hasNeighbor; ny++) {
                    const nRow = ny * w;
                    for (let nx = x0; nx <= x1; nx++) {
                        if (nx === x && ny === y) continue;
                        if (mask[nRow + nx]) {
                            hasNeighbor = true;
                            break;
                        }
                    }
                }
                if (!hasNeighbor) continue;
                fgCount++;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }

        const minFg = Math.max(24, Math.floor(w * h * 0.008));
        if (fgCount < minFg || maxX <= minX || maxY <= minY) return null;
        const boxW = maxX - minX + 1;
        const boxH = maxY - minY + 1;
        if (boxW / w < 0.08 || boxH / h < 0.08) return null;

        return {
            nw: Number(naturalWidth) || w,
            nh: Number(naturalHeight) || h,
            uMin: +(minX / w).toFixed(4),
            uMax: +((maxX + 1) / w).toFixed(4),
            vMin: +(minY / h).toFixed(4),
            vMax: +((maxY + 1) / h).toFixed(4),
            isWhiteBg: !!isPureWhiteBg
        };
    }

    /**
     * Calcula escala y traslación exactas para CSS `translate(tx%, ty%) scale(s)`
     * centrando el producto al ~78% parejo del contenedor sin recortar bordes ni mostrar costuras grises.
     */
    function computeOpticalFitForBox(bbox, boxRatio, opts) {
        if (!bbox || bbox === 'skip' || !bbox.nw || !bbox.nh) return { s: 1, tx: 0, ty: 0 };
        const o = opts || {};
        const targetFill = Number(o.targetFill) || OPTFIT_TARGET_FILL;
        const maxScale = Number(o.maxScale) || 1.65;
        const bRatio = (Number(boxRatio) > 0.1) ? Number(boxRatio) : 1;
        const imgRatio = bbox.nw / bbox.nh;

        let rw = 1;
        let rh = 1;
        if (imgRatio >= bRatio) {
            rw = 1;
            rh = bRatio / imgRatio;
        } else {
            rw = imgRatio / bRatio;
            rh = 1;
        }

        const bw = Math.max(0.01, (bbox.uMax - bbox.uMin) * rw);
        const bh = Math.max(0.01, (bbox.vMax - bbox.vMin) * rh);
        const occ = Math.max(bw, bh);
        if (occ <= 0.05) return { s: 1, tx: 0, ty: 0 };

        const minScale = bbox.isWhiteBg ? 0.76 : 1.0;
        const rawScale = targetFill / occ;
        const s = Math.max(minScale, Math.min(maxScale, rawScale));

        const uc = (bbox.uMin + bbox.uMax) / 2;
        const vc = (bbox.vMin + bbox.vMax) / 2;
        const ex = (uc - 0.5) * rw;
        const ey = (vc - 0.5) * rh;

        // Con transform: translate(tx, ty) scale(s) desde el centro,
        // un punto (ex, ey) termina en (s*ex + tx, s*ey + ty) => tx = -s*ex, ty = -s*ey.
        // En fondos gris claro no blancos, limitar el desplazamiento al sobrante real para evitar costuras.
        const maxShiftX = bbox.isWhiteBg ? 0.38 : Math.max(0, Math.min(0.12, (s * rw - 1) / 2));
        const maxShiftY = bbox.isWhiteBg ? 0.38 : Math.max(0, Math.min(0.12, (s * rh - 1) / 2));
        const txFrac = Math.max(-maxShiftX, Math.min(maxShiftX, -s * ex));
        const tyFrac = Math.max(-maxShiftY, Math.min(maxShiftY, -s * ey));

        const finalS = +s.toFixed(3);
        const finalTx = +(txFrac * 100).toFixed(2);
        const finalTy = +(tyFrac * 100).toFixed(2);

        if (Math.abs(finalS - 1) < 0.03 && Math.abs(finalTx) < 1.2 && Math.abs(finalTy) < 1.2) {
            return { s: 1, tx: 0, ty: 0 };
        }
        return { s: finalS, tx: finalTx, ty: finalTy };
    }

    function detectProductStudioBoundsFromSource(sourceEl, maxSampleSide) {
        if (!sourceEl) return null;
        const nw = sourceEl.naturalWidth || sourceEl.width || 0;
        const nh = sourceEl.naturalHeight || sourceEl.height || 0;
        if (nw < 16 || nh < 16) return null;
        try {
            const cap = Number(maxSampleSide) || 96;
            const ratio = Math.min(1, cap / Math.max(nw, nh));
            const dw = Math.max(16, Math.round(nw * ratio));
            const dh = Math.max(16, Math.round(nh * ratio));
            if (!optFitCanvas) {
                optFitCanvas = document.createElement('canvas');
                optFitCtx = optFitCanvas.getContext('2d', { willReadFrequently: true });
            }
            if (!optFitCtx) return null;
            if (optFitCanvas.width !== dw) optFitCanvas.width = dw;
            if (optFitCanvas.height !== dh) optFitCanvas.height = dh;
            optFitCtx.clearRect(0, 0, dw, dh);
            optFitCtx.drawImage(sourceEl, 0, 0, dw, dh);
            const data = optFitCtx.getImageData(0, 0, dw, dh).data;
            return detectStudioContentBounds(data, dw, dh, nw, nh);
        } catch (e) {
            return null;
        }
    }

    function resolveImgBoxRatio(imgEl, overrideRatio) {
        if (Number(overrideRatio) > 0.1) return Number(overrideRatio);
        if (imgEl) {
            const attrRatio = Number(imgEl.getAttribute && imgEl.getAttribute('data-box-ratio'));
            if (attrRatio > 0.1) return attrRatio;
            const cw = imgEl.clientWidth || 0;
            const ch = imgEl.clientHeight || 0;
            if (cw >= 24 && ch >= 24) return cw / ch;
        }
        return 1;
    }

    function applyOptFitVars(imgEl, bboxOrFit, overrideRatio) {
        if (!imgEl) return;
        if (!bboxOrFit || bboxOrFit === 'skip') {
            imgEl.style.removeProperty('--opt-scale');
            imgEl.style.removeProperty('--opt-tx');
            imgEl.style.removeProperty('--opt-ty');
            return;
        }
        const fit = (typeof bboxOrFit.uMin === 'number')
            ? computeOpticalFitForBox(bboxOrFit, resolveImgBoxRatio(imgEl, overrideRatio))
            : bboxOrFit;
        if (!fit || fit === 'skip') {
            imgEl.style.removeProperty('--opt-scale');
            imgEl.style.removeProperty('--opt-tx');
            imgEl.style.removeProperty('--opt-ty');
            return;
        }
        if (fit.s && Math.abs(fit.s - 1) > 0.01) {
            imgEl.style.setProperty('--opt-scale', String(fit.s));
        } else {
            imgEl.style.removeProperty('--opt-scale');
        }
        if (fit.tx && Math.abs(fit.tx) >= 0.5) {
            imgEl.style.setProperty('--opt-tx', String(fit.tx) + '%');
        } else {
            imgEl.style.removeProperty('--opt-tx');
        }
        if (fit.ty && Math.abs(fit.ty) >= 0.5) {
            imgEl.style.setProperty('--opt-ty', String(fit.ty) + '%');
        } else {
            imgEl.style.removeProperty('--opt-ty');
        }
    }

    function analyzeImageOpticalFit(imgEl) {
        const bbox = detectProductStudioBoundsFromSource(imgEl, 96);
        return bbox || 'skip';
    }

    window.__CREATA_OPTFIT_TEST__ = {
        detectStudioContentBounds: detectStudioContentBounds,
        computeOpticalFitForBox: computeOpticalFitForBox,
        OPTFIT_STORAGE_KEY: OPTFIT_STORAGE_KEY,
        OPTFIT_TARGET_FILL: OPTFIT_TARGET_FILL
    };

    function buildOptFitKey(fid, rev) {
        if (!fid) return '';
        return rev ? (fid + ':' + rev) : fid;
    }

    // Escrituras de --opt-* agrupadas en un solo requestAnimationFrame (cero layout thrashing al hacer scroll)
    const optFitWriteQueue = [];
    let optFitWriteScheduled = false;

    function resolveOptFitForImg(imgEl, bboxOrFit) {
        if (!bboxOrFit || bboxOrFit === 'skip') return 'skip';
        if (typeof bboxOrFit.uMin === 'number') {
            return computeOpticalFitForBox(bboxOrFit, resolveImgBoxRatio(imgEl)) || 'skip';
        }
        return bboxOrFit;
    }

    function readImgOptFitKey(imgEl) {
        if (!imgEl || typeof imgEl.getAttribute !== 'function') return '';
        return buildOptFitKey(imgEl.getAttribute('data-fid') || '', imgEl.getAttribute('data-rev') || '');
    }

    function flushOptFitWrites() {
        optFitWriteScheduled = false;
        const batch = optFitWriteQueue.splice(0, optFitWriteQueue.length);
        for (let i = 0; i < batch.length; i++) {
            const imgEl = batch[i][0];
            if (!imgEl || imgEl.isConnected === false) continue;
            // Si la foto cambió (otra revisión / otro SKU) entre la lectura y el frame, descartar la escritura obsoleta
            if (readImgOptFitKey(imgEl) !== batch[i][2]) continue;
            applyOptFitVars(imgEl, batch[i][1]);
        }
    }

    function queueOptFitWrite(imgEl, bboxOrFit) {
        if (!imgEl) return;
        // Fase de lectura: resolver el encuadre (incluye proporción de caja) ANTES de cualquier escritura de estilo
        optFitWriteQueue.push([imgEl, resolveOptFitForImg(imgEl, bboxOrFit), readImgOptFitKey(imgEl)]);
        if (optFitWriteScheduled) return;
        optFitWriteScheduled = true;
        if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(flushOptFitWrites);
        } else {
            setTimeout(flushOptFitWrites, 16);
        }
    }

    function drainOptFitQueue() {
        optFitScheduled = false;
        const map = loadOptFitMap();
        let processed = 0;
        let dirty = false;
        while (optFitQueue.length > 0 && processed < 8) {
            const imgEl = optFitQueue.shift();
            if (!imgEl || !imgEl.isConnected) continue;
            const fid = imgEl.getAttribute('data-fid') || '';
            const rev = imgEl.getAttribute('data-rev') || '';
            const fitKey = buildOptFitKey(fid, rev);
            if (fitKey && Object.prototype.hasOwnProperty.call(map, fitKey)) {
                queueOptFitWrite(imgEl, map[fitKey]);
                continue;
            }
            const bbox = analyzeImageOpticalFit(imgEl);
            if (fitKey) {
                map[fitKey] = bbox;
                dirty = true;
            }
            queueOptFitWrite(imgEl, bbox);
            processed++;
        }
        if (dirty) scheduleSaveOptFitMap();
        if (optFitQueue.length > 0) scheduleOptFitDrain();
    }

    function scheduleOptFitDrain() {
        if (optFitScheduled) return;
        optFitScheduled = true;
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(drainOptFitQueue, { timeout: 300 });
        } else {
            setTimeout(drainOptFitQueue, 16);
        }
    }

    window.__invOnCardImgLoad = function (imgEl) {
        if (!imgEl || !imgEl.getAttribute('data-card-img')) return;
        const fid = imgEl.getAttribute('data-fid') || '';
        const rev = imgEl.getAttribute('data-rev') || '';
        const fitKey = buildOptFitKey(fid, rev);
        const map = loadOptFitMap();
        if (fitKey && Object.prototype.hasOwnProperty.call(map, fitKey)) {
            queueOptFitWrite(imgEl, map[fitKey]);
            return;
        }
        optFitQueue.push(imgEl);
        scheduleOptFitDrain();
    };

    function invalidateOptFitCacheForPhoto(fid, rev) {
        if (!fid) return;
        const map = loadOptFitMap();
        let changed = false;
        const exactKey = buildOptFitKey(fid, rev);
        if (exactKey && Object.prototype.hasOwnProperty.call(map, exactKey)) {
            delete map[exactKey];
            changed = true;
        }
        const prefix = String(fid) + ':';
        Object.keys(map).forEach(function (k) {
            if (k === fid || k.indexOf(prefix) === 0) {
                delete map[k];
                changed = true;
            }
        });
        if (changed) scheduleSaveOptFitMap();
    }

    window.__invHandleCardImgError = function (imgEl) {
        if (!imgEl) return;
        const fid = imgEl.getAttribute('data-fid') || '';
        const rev = imgEl.getAttribute('data-rev') || '';
        const revAmp = rev ? ('&v=' + encodeURIComponent(rev)) : '';
        const step = parseInt(imgEl.getAttribute('data-fb-step') || '0', 10);
        if (fid && /^[a-zA-Z0-9_-]{15,}$/.test(fid)) {
            const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
            const firstSz = isMobileViewport ? '=w400' : '=w600';
            const secondSz = isMobileViewport ? '=w600' : '=w400';
            try { imgEl.removeAttribute('srcset'); } catch (eSet) {}
            try { imgEl.removeAttribute('crossorigin'); } catch (e) {}
            imgEl.crossOrigin = null;
            imgEl.referrerPolicy = 'no-referrer';
            if (step === 0) {
                imgEl.setAttribute('data-fb-step', '1');
                imgEl.src = buildDriveLh3Url(encodeURIComponent(fid), firstSz, rev);
                return;
            }
            if (step === 1) {
                imgEl.setAttribute('data-fb-step', '2');
                imgEl.src = buildDriveLh3Url(encodeURIComponent(fid), secondSz, rev);
                return;
            }
            if (step === 2) {
                imgEl.setAttribute('data-fb-step', '3');
                imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w800' + revAmp;
                return;
            }
            if (step === 3) {
                imgEl.setAttribute('data-fb-step', '4');
                imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w400' + revAmp;
                return;
            }
            if (step === 4) {
                imgEl.setAttribute('data-fb-step', '5');
                imgEl.src = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fid) + revAmp;
                return;
            }
        }
        imgEl.onerror = null;
        if (fid) failedDrivePhotoIds.add(fid);
        const stage = imgEl.parentElement;
        if (stage) {
            if (stage.classList && stage.classList.contains('inv-bed-size-stage')) {
                try { imgEl.remove(); } catch (eRm) { imgEl.style.display = 'none'; }
                stage.classList.add('is-empty');
                if (!stage.querySelector('.inv-thumb-placeholder')) {
                    const ph = document.createElement('div');
                    ph.className = 'inv-thumb-placeholder';
                    ph.innerHTML = THUMB_PLACEHOLDER_SVG;
                    stage.appendChild(ph);
                }
            } else {
                stage.classList.add('is-empty');
                stage.innerHTML = '<div class="inv-thumb-placeholder">' + THUMB_PLACEHOLDER_SVG + '</div>';
            }
        }
    };

    window.__invHandleSwatchImgError = function (imgEl) {
        if (!imgEl) return;
        const fid = imgEl.getAttribute('data-fid') || '';
        const rev = imgEl.getAttribute('data-rev') || '';
        const revAmp = rev ? ('&v=' + encodeURIComponent(rev)) : '';
        const prefW = parseInt(imgEl.getAttribute('data-fallback-w') || '0', 10) || 320;
        const step = parseInt(imgEl.getAttribute('data-fb-step') || '0', 10);
        if (fid && /^[a-zA-Z0-9_-]{15,}$/.test(fid)) {
            try { imgEl.removeAttribute('srcset'); } catch (eSet) {}
            try { imgEl.removeAttribute('crossorigin'); } catch (e) {}
            imgEl.crossOrigin = null;
            imgEl.referrerPolicy = 'no-referrer';
            if (step === 0) {
                imgEl.setAttribute('data-fb-step', '1');
                imgEl.src = buildDriveLh3Url(encodeURIComponent(fid), '=w' + prefW, rev);
                return;
            }
            if (step === 1) {
                imgEl.setAttribute('data-fb-step', '2');
                imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w' + Math.max(600, prefW) + revAmp;
                return;
            }
            if (step === 2) {
                imgEl.setAttribute('data-fb-step', '3');
                imgEl.src = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fid) + revAmp;
                return;
            }
        }
        imgEl.onerror = null;
        imgEl.style.display = 'none';
        const parentEl = imgEl.parentElement;
        if (parentEl && parentEl.classList && parentEl.classList.contains('inv-fabric-choice-stage') && !parentEl.querySelector('.inv-fabric-choice-empty')) {
            const zoomBtn = parentEl.querySelector('.inv-fabric-choice-zoom');
            if (zoomBtn) zoomBtn.style.display = 'none';
            const fbDiv = document.createElement('div');
            fbDiv.className = 'inv-fabric-choice-empty';
            fbDiv.innerHTML = '<span class="inv-fabric-choice-empty-ico" aria-hidden="true">🧵</span><span>Tela / Color</span>';
            parentEl.appendChild(fbDiv);
        }
    };

    function buildThumbVideoPlayBtnHtml() {
        // El botón de reproducción se muestra únicamente dentro de la ficha del producto al seleccionarlo
        return '';
    }

    // Resolución HD consciente de devicePixelRatio para tarjetas del catálogo (nítidas en Retina / móviles 2x-3x)
    var CARD_HD_THUMB_WIDTHS = [800, 1000, 1200];
    var COMPACT_HD_THUMB_WIDTHS = [160, 240, 320];

    function getInvDevicePixelRatio() {
        const dpr = (typeof window !== 'undefined') ? Number(window.devicePixelRatio) : 1;
        if (!(dpr > 0) || !isFinite(dpr)) return 1;
        return Math.max(1, Math.min(3, dpr));
    }

    function getCardHdThumbWidth(compact) {
        const widths = compact ? COMPACT_HD_THUMB_WIDTHS : CARD_HD_THUMB_WIDTHS;
        const dpr = getInvDevicePixelRatio();
        if (dpr <= 1.01) return widths[0];
        if (dpr <= 2.01) return widths[1];
        return widths[2];
    }

    function buildCardThumbSrcset(fid, rev, compact) {
        if (!fid) return '';
        const widths = compact ? COMPACT_HD_THUMB_WIDTHS : CARD_HD_THUMB_WIDTHS;
        return widths.map(function (w, idx) {
            return buildDriveLh3Url(fid, '=w' + w, rev) + ' ' + (idx + 1) + 'x';
        }).join(', ');
    }

    // Tarjetas visibles sin scroll: carga inmediata con prioridad alta; el resto diferido (lazy)
    function getAboveFoldEagerCount() {
        return (typeof window !== 'undefined' && window.innerWidth >= 768) ? 8 : 6;
    }

    function buildThumbHtml(it, opts) {
        const o = opts || {};
        const url = photoUrlForItem(it);
        const fid = it ? extractDriveFileId(it.f) : '';
        const rev = it ? extractDrivePhotoRev(it.f) : '';
        const videoBtnHtml = '';
        if (!url || (fid && failedDrivePhotoIds.has(fid))) {
            return '<div class="inv-thumb"><div class="inv-thumb-stage is-empty"><div class="inv-thumb-placeholder">' + THUMB_PLACEHOLDER_SVG + '</div></div>' + videoBtnHtml + '</div>';
        }
        let targetUrl = url;
        let srcsetAttr = '';
        if (fid) {
            const sz = o.compact
                ? '=w160'
                : (o.card && typeof window !== 'undefined' && window.innerWidth >= 768 ? '=w600' : '=w400');
            targetUrl = buildDriveLh3Url(fid, sz, rev);
            srcsetAttr = ' srcset="' + escapeHtml(buildCardThumbSrcset(fid, rev, !!o.compact)) + '"';
        }
        const loadingAttr = o.eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
        const enableOptFit = !!(o.card || o.compact);
        const boxRatio = Number(o.boxRatio) > 0.1 ? Number(o.boxRatio) : 1;
        const imgW = o.compact ? 80 : 400;
        const imgH = o.compact ? 80 : Math.max(100, Math.round(400 / boxRatio));
        const cardAttr = enableOptFit ? (' data-card-img="1" data-box-ratio="' + boxRatio.toFixed(4) + '"') : '';
        let inlineFitStyle = '';
        if (enableOptFit && fid) {
            const fitKey = buildOptFitKey(fid, rev);
            const cachedBbox = loadOptFitMap()[fitKey];
            if (cachedBbox && cachedBbox !== 'skip') {
                const cachedFit = (typeof cachedBbox.uMin === 'number')
                    ? computeOpticalFitForBox(cachedBbox, boxRatio)
                    : cachedBbox;
                if (cachedFit && cachedFit !== 'skip') {
                    const parts = [];
                    if (cachedFit.s && Math.abs(cachedFit.s - 1) > 0.01) parts.push('--opt-scale:' + cachedFit.s);
                    if (cachedFit.tx && Math.abs(cachedFit.tx) >= 0.5) parts.push('--opt-tx:' + cachedFit.tx + '%');
                    if (cachedFit.ty && Math.abs(cachedFit.ty) >= 0.5) parts.push('--opt-ty:' + cachedFit.ty + '%');
                    if (parts.length) inlineFitStyle = ' style="' + parts.join(';') + '"';
                }
            }
        }
        return '<div class="inv-thumb"><div class="inv-thumb-stage">' +
            '<img width="' + imgW + '" height="' + imgH + '" ' + loadingAttr + ' decoding="async" referrerpolicy="no-referrer" crossorigin="anonymous" draggable="false" alt=""' +
            cardAttr + (fid ? (' data-fid="' + escapeHtml(fid) + '"') : '') + (rev ? (' data-rev="' + escapeHtml(rev) + '"') : '') + inlineFitStyle +
            srcsetAttr + ' src="' + escapeHtml(targetUrl) + '"' +
            (enableOptFit ? ' onload="window.__invOnCardImgLoad&&window.__invOnCardImgLoad(this)"' : '') +
            ' onerror="window.__invHandleCardImgError&&window.__invHandleCardImgError(this)">' +
            '</div>' + videoBtnHtml + '</div>';
    }
    window.__INV_THUMB_PH = THUMB_PLACEHOLDER_SVG;

    function formatTitleWithPriceHtml(titleText, priceStr) {
        const cleanTitle = escapeHtml(titleText || '');
        const cleanPr = formatPrice(priceStr);
        if (!cleanPr) return cleanTitle;
        return cleanTitle + ' <span class="font-extrabold" style="color:#A38251;">— ' + escapeHtml(cleanPr) + '</span>';
    }

    function parseSheetDate(rawStr) {
        const s = cleanStr(rawStr);
        if (!s) return null;
        const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
        if (m1) {
            const d = parseInt(m1[1], 10);
            const m = parseInt(m1[2], 10) - 1;
            let y = parseInt(m1[3], 10);
            if (y < 100) y += 2000;
            const dt = new Date(y, m, d);
            dt.setHours(0, 0, 0, 0);
            return isNaN(dt.getTime()) ? null : dt;
        }
        const m2 = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
        if (m2) {
            const dt = new Date(parseInt(m2[1], 10), parseInt(m2[2], 10) - 1, parseInt(m2[3], 10));
            dt.setHours(0, 0, 0, 0);
            return isNaN(dt.getTime()) ? null : dt;
        }
        return null;
    }

    // Holgura operativa solicitada: +2 semanas (+14 días) sobre la Fecha compromiso del proveedor (LPPT Col F)
    const SUPPLIER_COMMITMENT_BUFFER_DAYS = 14;

    function formatDateDMY(dt) {
        if (!dt || isNaN(dt.getTime())) return '';
        const dd = String(dt.getDate()).padStart(2, '0');
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        const yyyy = dt.getFullYear();
        return dd + '/' + mm + '/' + yyyy;
    }

    function addDaysLocal(dt, days) {
        if (!dt || isNaN(dt.getTime())) return null;
        const copy = new Date(dt.getTime());
        copy.setDate(copy.getDate() + (Number(days) || 0));
        copy.setHours(0, 0, 0, 0);
        return copy;
    }

    function shiftDateStringDays(rawStr, days) {
        const clean = cleanStr(rawStr);
        if (!clean) return '';
        const parsed = parseSheetDate(clean);
        if (!parsed) return clean;
        const shifted = addDaysLocal(parsed, days);
        return shifted ? formatDateDMY(shifted) : clean;
    }

    function formatSpanishDayMonth(dt) {
        if (!dt || isNaN(dt.getTime())) return '';
        const dayNum = dt.getDate();
        const monthName = MONTHS_ES[dt.getMonth()] || '';
        return dayNum + ' de ' + monthName;
    }

    function itemRequiresComprasDateNotice(it) {
        if (!it) return false;
        if (isComprasManagedDateProvider(it.p)) return true;
        const feNorm = cleanStr(it.fe).toLowerCase();
        if (feNorm && feNorm === COMPRAS_DATE_NOTICE.toLowerCase()) return true;
        const skuU = cleanStr(it.s).toUpperCase();
        if (skuU && !cleanStr(it.p)) {
            const lpptArr = liveLpptBySku.get(skuU);
            if (lpptArr && lpptArr.length > 0 && lpptArr.some(e => isComprasManagedDateProvider(e && e.prov))) {
                return true;
            }
        }
        return false;
    }

    // Días restantes para la llegada de la pieza en LPPT (null si no hay dato o no tiene piezas en LPPT)
    function getItemLpptRemainingDays(it) {
        if (!it || getLpptStock(it) <= 0) return null;
        if (itemRequiresComprasDateNotice(it)) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const feRaw = cleanStr(it.fe);
        if (feRaw && feRaw !== 'Sin piezas solicitadas') {
            const dFe = parseSheetDate(feRaw);
            if (dFe) {
                return Math.max(0, Math.round((dFe.getTime() - today.getTime()) / 86400000));
            }
        }

        const fcompRaw = cleanStr(it.fcomp);
        if (fcompRaw) {
            const dComp = parseSheetDate(fcompRaw);
            if (dComp) {
                return Math.max(0, Math.round((dComp.getTime() - today.getTime()) / 86400000));
            }
        }

        if (it.lt !== '' && it.lt !== null && it.lt !== undefined) {
            const ltNum = Number(it.lt);
            if (!isNaN(ltNum) && isFinite(ltNum) && ltNum >= 0) {
                return Math.round(ltNum);
            }
        }
        return null;
    }

    function getItemLpptDaysBucket(it) {
        const days = getItemLpptRemainingDays(it);
        if (days === null || days === undefined || !isFinite(days)) return '';
        const d = Math.round(days);
        for (let i = 0; i < LPPT_DAY_RANGES.length; i++) {
            const r = LPPT_DAY_RANGES[i];
            if (d >= r.min && d <= r.max) return r.key;
        }
        return '';
    }

    // Construye el mensaje de LPPT mostrando los días faltantes y, si existe, la fecha compromiso del proveedor
    function formatLpptArrivalText(it, lpptQty) {
        const qty = Math.max(0, Number(lpptQty) || 0);
        if (qty <= 0) return '';

        const dispWord = qty === 1 ? 'disponible' : 'disponibles';
        if (itemRequiresComprasDateNotice(it)) {
            return 'LPPT: ' + qty + ' ' + dispWord + ' · ' + COMPRAS_DATE_NOTICE;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let arrivalDate = null;
        const feRaw = cleanStr(it && it.fe);
        if (feRaw && feRaw !== 'Sin piezas solicitadas') {
            arrivalDate = parseSheetDate(feRaw);
        }

        const fcompRaw = cleanStr(it && it.fcomp);
        const compDate = fcompRaw ? parseSheetDate(fcompRaw) : null;

        const remDays = getItemLpptRemainingDays(it);
        if (!arrivalDate && remDays !== null) {
            const d = new Date(today.getTime());
            d.setDate(d.getDate() + remDays);
            arrivalDate = d;
        }

        const parts = ['LPPT: ' + qty + ' ' + dispWord];

        if (remDays !== null) {
            if (remDays === 0) {
                parts.push('Por llegar (0 días restantes)');
            } else if (remDays === 1) {
                parts.push('Falta 1 día por llegar');
            } else {
                parts.push('Faltan ' + remDays + ' días por llegar');
            }
        }

        if (compDate) {
            parts.push('Fecha compromiso proveedor: ' + formatDateDMY(compDate) + ' (' + formatSpanishDayMonth(compDate) + ')');
        } else if (arrivalDate) {
            const dayMonth = formatSpanishDayMonth(arrivalDate);
            if (dayMonth) parts.push('Entrega estimada: ' + dayMonth);
        }

        return parts.join(' · ');
    }

    function buildSinglePieceCoverGroup(it, skuKey, fallbackGroupTitle) {
        const pieceTitle = (
            it._singleTitle ||
            stripDimensionsFromProductText(it.n) ||
            fallbackGroupTitle ||
            skuKey
        ).toUpperCase();
        const wordList = Array.from(new Set((it._search || '').split(/\s+/).filter(w => w.length >= 2)));
        return {
            key: 'all_sku_' + skuKey,
            title: pieceTitle,
            displayTitle: pieceTitle,
            tp: cleanStr(it.tp).toUpperCase(),
            mo: cleanStr(it.mo).toUpperCase(),
            items: [it],
            totalStock: getBodegaPisoStock(it),
            lpptStock: getLpptStock(it),
            _hasPhoto: it._hasPhoto ? 1 : 0,
            _mainRank: it._mainRank,
            _subRank: it._subRank,
            _typeRank: it._typeRank,
            _plain: it._plain || '',
            _search: it._search || '',
            _titleSearch: normSearch(pieceTitle),
            _compact: (it._search || '').replace(/\s+/g, ''),
            _words: wordList,
            _stems: new Set(wordList.map(stemEs)),
            _roots: new Set(wordList.map(rootEs)),
            _titleTokens: normSearch(pieceTitle).split(/\s+/).filter(Boolean),
            _modelTokens: it.mo ? normSearch(it.mo).split(/\s+/).filter(Boolean) : []
        };
    }

    const FOTOS_SAVED_OVERRIDES_STORAGE_KEY = 'creata_fotos_saved_overrides_v1';
    const FOTOS_DELETED_QUEUE_STORAGE_KEY = 'creata_fotos_deleted_queue_v1';
    const FOTOS_SYNC_BROADCAST_CHANNEL = 'creata_fotos_cotizador_sync_v1';

    function applyStoredFotosOverridesToItems(itemsArr) {
        if (!Array.isArray(itemsArr) || !itemsArr.length) return false;
        let savedBySku = null;
        let delSkus = null;
        let delFiles = null;
        const now = Date.now();
        const maxSavedAgeMs = 7 * 24 * 60 * 60 * 1000;
        const maxDelAgeMs = 24 * 60 * 60 * 1000;

        try {
            const rawDel = localStorage.getItem(FOTOS_DELETED_QUEUE_STORAGE_KEY);
            if (rawDel) {
                const parsedDel = JSON.parse(rawDel);
                if (parsedDel && typeof parsedDel === 'object') {
                    if (parsedDel.skus && typeof parsedDel.skus === 'object') {
                        delSkus = parsedDel.skus;
                    }
                    if (parsedDel.fileIds && typeof parsedDel.fileIds === 'object') {
                        delFiles = {};
                        Object.keys(parsedDel.fileIds).forEach(function (fid) {
                            const ts = Number(parsedDel.fileIds[fid] || 0);
                            if (!ts || (now - ts) <= maxDelAgeMs) {
                                delFiles[fid] = 1;
                            }
                        });
                    }
                }
            }
        } catch (eDel) {}

        try {
            const rawSaved = localStorage.getItem(FOTOS_SAVED_OVERRIDES_STORAGE_KEY);
            if (rawSaved) {
                const list = JSON.parse(rawSaved);
                if (Array.isArray(list) && list.length > 0) {
                    savedBySku = new Map();
                    for (let i = 0; i < list.length; i++) {
                        const ov = list[i];
                        if (!ov || !ov.sku || !ov.newUrl) continue;
                        const cleanUrl = sanitizeVisualOverrideUrl(cleanStr(ov.newUrl));
                        if (!cleanUrl) continue;
                        if (ov.ts && (now - Number(ov.ts)) > maxSavedAgeMs) continue;
                        const sk = cleanStr(ov.sku).toUpperCase();
                        if (!sk || savedBySku.has(sk)) continue;
                        const fid = cleanStr(ov.fileId || extractDriveFileId(cleanUrl));
                        if ((delSkus && delSkus[sk]) || (fid && delFiles && delFiles[fid])) continue;
                        const versionedUrl = (fid && ov.ts && !extractDrivePhotoRev(cleanUrl))
                            ? (cleanUrl + (cleanUrl.indexOf('?') !== -1 ? '&' : '?') + 'v=' + Math.trunc(Number(ov.ts)))
                            : cleanUrl;
                        savedBySku.set(sk, {
                            newUrl: versionedUrl,
                            rawUrl: cleanUrl,
                            fileId: fid,
                            previousUrl: cleanStr(ov.previousUrl)
                        });
                    }
                }
            }
        } catch (eSaved) {}

        if (!savedBySku && !delSkus && !delFiles) return false;

        let mutated = false;
        for (let i = 0; i < itemsArr.length; i++) {
            const it = itemsArr[i];
            if (!it || !it.s) continue;
            const skuKey = String(it.s).trim().toUpperCase();
            const curFid = extractDriveFileId(it.f);

            if ((delSkus && delSkus[skuKey]) || (curFid && delFiles && delFiles[curFid])) {
                if (it.f) {
                    it.f = '';
                    mutated = true;
                }
                continue;
            }

            if (savedBySku && savedBySku.has(skuKey)) {
                const ov = savedBySku.get(skuKey);
                const savedFid = ov.fileId;
                const prevFid = extractDriveFileId(ov.previousUrl);
                const curRev = extractDrivePhotoRev(it.f);
                const ovExplicitRev = extractDrivePhotoRev(ov.rawUrl);
                const isPendingFidPropagation = !curFid || (prevFid && curFid === prevFid && curFid !== savedFid);
                const canUpgradeSameFidRev = curFid === savedFid && (!curRev || (ovExplicitRev && curRev !== ovExplicitRev));
                if (isPendingFidPropagation || canUpgradeSameFidRev) {
                    if (it.f !== ov.newUrl) {
                        it.f = ov.newUrl;
                        if (savedFid) failedDrivePhotoIds.delete(savedFid);
                        mutated = true;
                    }
                }
            }
        }
        return mutated;
    }

    function indexItemsAndGroups() {
        invalidateSearchResultCache();
        applyStoredFotosOverridesToItems(allItems);
        rebuildLiveAutoVocab(allItems);
        allItems.sort((a, b) =>
            compareAlphaEs(a && (a.n || a.s), b && (b.n || b.s)) ||
            String((a && a.s) || '').localeCompare(String((b && b.s) || ''))
        );

        bySkuMap.clear();
        bySkuNormMap.clear();
        singleBySkuMap.clear();
        groupsByKey.clear();
        activeFilteredGroupsByKey.clear();
        allSingleGroups = [];
        allGroups = [];

        sofaAndLoveseatModels = new Set();
        exteriorSofaAndLoveseatModels = new Set();
        exteriorSalaSetModels = new Set();
        exteriorModularModels = new Set();
        dynamicSofaCamaModels = new Set();
        bedUnifiedModels = new Set();

        // Pre-pasada 1: normalizar campos base, validar tela/color contra nombre y detectar modelos con Sofá Cama (ej. CITY)
        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            if (!Array.isArray(it.st)) it.st = emptyStocks();
            it.pr = formatPrice(it.pr);
            const skuKey = String(it.s || '').trim().toUpperCase();
            if (!skuKey) continue;
            const curFabSig = [it.n || '', it.tp || '', it.tl || '', it.ct || '', it.cm || ''].join('\x1f');
            if (it._fabValSig !== curFabSig) {
                validateAndNormalizeFabricColorAgainstName(it, { mutate: true });
            }
            it._avail = getItemAvailabilityKind(it);
            const pairMoKey = extractPlainModelKeyForPairing(it);
            if (pairMoKey) {
                const prodTok = (plainModelToken(stripDimensionsFromProductText(it.tp)) + ' ' + plainModelToken(stripDimensionsFromProductText(it.n))).trim();
                if (/\b(SOFAS?\s*CAMAS?|SOFA-CAMA)\b/.test(prodTok)) {
                    dynamicSofaCamaModels.add(pairMoKey);
                }
            }
        }

        // Pre-pasada 2: clasificar subcategorías y detectar pares Sofá + Love Seat, colecciones de Exterior y familias de Camas/Bases/Cabeceras
        const salaPairFlags = new Map();
        const extSeatFlags = new Map();
        const bedFamilyFlags = new Map();
        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            const skuKey = String(it.s || '').trim().toUpperCase();
            if (!skuKey) continue;
            it._cat = resolveItemSubcategory(it, resolveItemCategory(it));
            it._main = MAIN_OF_SUB[it._cat] || 'DECORACIÓN Y ACCESORIOS';
            if (!it._avail || !isQuotableItem(it)) continue;

            const pairMoKey = extractPlainModelKeyForPairing(it);
            if (!pairMoKey) continue;
            const tpTok = plainModelToken(stripDimensionsFromProductText(it.tp));
            const nomTok = plainModelToken(stripDimensionsFromProductText(it.n));
            const prodTok = (tpTok + ' ' + nomTok).trim();

            if (it._cat === 'SOFÁS & LOVESEATS') {
                let f = salaPairFlags.get(pairMoKey);
                if (!f) { f = { hasSofa: false, hasLoveSeat: false }; salaPairFlags.set(pairMoKey, f); }
                if (/^(LOVE\s*SEAT|LOVESEAT)\b/.test(tpTok) || /\b(LOVE\s*SEATS?|LOVESEATS?)\b/.test(prodTok)) {
                    f.hasLoveSeat = true;
                } else if (/^SOFA\b/.test(tpTok) || /\bSOFAS?\b/.test(prodTok)) {
                    f.hasSofa = true;
                }
            } else if ((it._cat === 'CAMAS Y SETS' || it._cat === 'BASES DE CAMA' || it._cat === 'CABECERAS') && tpTok !== 'LITERA' && tpTok !== 'CUNA') {
                let bf = bedFamilyFlags.get(pairMoKey);
                if (!bf) { bf = { hasCama: false, hasBase: false, hasCabecera: false }; bedFamilyFlags.set(pairMoKey, bf); }
                if (it._cat === 'CAMAS Y SETS') bf.hasCama = true;
                else if (it._cat === 'BASES DE CAMA') bf.hasBase = true;
                else if (it._cat === 'CABECERAS') bf.hasCabecera = true;
            } else if (it._main === 'EXTERIOR') {
                const isNonSeatExt = /\b(MESA|COMEDOR|CAMASTRO|COLUMPIO|SOMBRILLA)\b/.test(prodTok) || /^SILLA\b/.test(tpTok);
                if (!isNonSeatExt && /\b(SALAS?|SOFAS?|LOVE\s*SEATS?|LOVESEATS?|ESQUINEROS?|CHAISE|OTTOMAN|OTOMAN|MODULAR|MODULO|REMATE|SILLON(?:ES)?)\b/.test(prodTok)) {
                    let f = extSeatFlags.get(pairMoKey);
                    if (!f) {
                        f = { hasModular: false, hasSofa: false, hasLoveSeat: false, hasSillon: false, hasOttoman: false };
                        extSeatFlags.set(pairMoKey, f);
                    }
                    if (/\b(MODULAR(?:ES)?|MODULOS?|ESQUINEROS?|REMATES?|SIN\s+BRAZOS?|BRAZO\s+(?:DER|IZQ)|DERECHO|DEREHO|IZQUIERDO)\b/.test(prodTok)) {
                        f.hasModular = true;
                    }
                    if (/^(LOVE\s*SEAT|LOVESEAT)\b/.test(tpTok) || /\b(LOVE\s*SEATS?|LOVESEATS?)\b/.test(prodTok)) {
                        f.hasLoveSeat = true;
                    } else if (/^SOFA\b/.test(tpTok) || /\bSOFAS?\b/.test(prodTok)) {
                        f.hasSofa = true;
                    } else if (/^SILLON\b/.test(tpTok) || /\bSILLON(?:ES)?\b/.test(prodTok)) {
                        f.hasSillon = true;
                    } else if (/\b(OTTOMAN|OTOMAN|POUF|PUFF)\b/.test(prodTok)) {
                        f.hasOttoman = true;
                    }
                }
            }
        }
        salaPairFlags.forEach((f, moKey) => {
            if (f.hasSofa && f.hasLoveSeat) sofaAndLoveseatModels.add(moKey);
        });
        bedFamilyFlags.forEach((bf, moKey) => {
            const typeCount = (bf.hasCama ? 1 : 0) + (bf.hasBase ? 1 : 0) + (bf.hasCabecera ? 1 : 0);
            if (typeCount >= 2) bedUnifiedModels.add(moKey);
        });
        extSeatFlags.forEach((f, moKey) => {
            if (f.hasModular) {
                exteriorModularModels.add(moKey);
            } else if (f.hasSofa && f.hasLoveSeat) {
                exteriorSofaAndLoveseatModels.add(moKey);
            } else {
                const kindCount = (f.hasSofa ? 1 : 0) + (f.hasLoveSeat ? 1 : 0) + (f.hasSillon ? 1 : 0) + (f.hasOttoman ? 1 : 0);
                if (kindCount >= 2) exteriorSalaSetModels.add(moKey);
            }
        });

        // Cargar asignaciones explícitas de piezas a portadas (VCOVP:...) y portadas personalizadas/renombradas (VCOV:...)
        const explicitSkuToCover = new Map();
        const excludedSkusByCoverOvKey = new Map();
        const autoSkusByGroupKey = new Map();
        try {
            const ovMapCov = (typeof invProductOverridesMap === 'object' && invProductOverridesMap) ? invProductOverridesMap : {};
            Object.keys(ovMapCov).forEach((rk) => {
                const kUp = String(rk || '').trim().toUpperCase();
                if (kUp.indexOf('VCOVP:') !== 0) return;
                const pOv = ovMapCov[rk];
                if (!pOv || pOv.status === 'ELIMINADO' || pOv.status === 'ARCHIVADO') return;
                const stem = kUp.slice(6);
                const covKey = 'VCOV:' + stem;
                const covOv = ovMapCov[covKey];
                if (covOv && covOv.status === 'ELIMINADO') return;
                const rawNote = cleanStr(pOv.note);
                if (!rawNote) return;
                let addList = [];
                let remList = [];
                try {
                    if (rawNote.charAt(0) === '{') {
                        const parsed = JSON.parse(rawNote);
                        if (parsed && typeof parsed === 'object') {
                            addList = Array.isArray(parsed.a) ? parsed.a : (Array.isArray(parsed.add) ? parsed.add : []);
                            remList = Array.isArray(parsed.r) ? parsed.r : (Array.isArray(parsed.remove) ? parsed.remove : []);
                        }
                    } else {
                        addList = rawNote.split(/[\s,;|]+/);
                    }
                } catch (eCovP) {}
                const gKeyForCover = stem.toLowerCase();
                const covTitle = cleanStr((covOv && covOv.name) || pOv.name || stem).toUpperCase();
                for (let ai = 0; ai < addList.length; ai++) {
                    const sk = cleanStr(addList[ai]).toUpperCase();
                    if (sk) {
                        explicitSkuToCover.set(sk, { groupKey: gKeyForCover, overrideKey: covKey, title: covTitle });
                    }
                }
                if (remList.length) {
                    const rSet = excludedSkusByCoverOvKey.get(covKey) || new Set();
                    for (let ri = 0; ri < remList.length; ri++) {
                        const sk = cleanStr(remList[ri]).toUpperCase();
                        if (sk) rSet.add(sk);
                    }
                    excludedSkusByCoverOvKey.set(covKey, rSet);
                }
            });
        } catch (eCovMap) {}

        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            const skuKey = String(it.s || '').trim().toUpperCase();
            if (!skuKey) continue;

            const grpId = computeCategoryGroupIdentity(it);
            const autoGKey = grpId.key;
            let title = grpId.title;
            let gKey = autoGKey;
            const autoCovOvKey = buildVisualCoverOverrideKey(autoGKey);
            const assignedCov = explicitSkuToCover.get(skuKey);
            if (assignedCov && assignedCov.groupKey) {
                gKey = assignedCov.groupKey;
                if (assignedCov.title) title = assignedCov.title;
                it._explicitCover = true;
            } else {
                it._explicitCover = false;
                const exclSet = excludedSkusByCoverOvKey.get(autoCovOvKey);
                if (exclSet && exclSet.has(skuKey)) {
                    gKey = 'sku_' + skuKey.toLowerCase();
                    title = grpId.singleTitle || title;
                }
            }
            it._groupKey = gKey;
            it._groupTitle = title;
            it._singleTitle = grpId.singleTitle || title;
            it._grpMo = grpId.mo || '';
            it._typeKey = grpId.typeKey || '';
            it._typeLabel = grpId.typeLabel || '';
            it._typeRank = typeof grpId.typeRank === 'number' ? grpId.typeRank : 999;

            it._lpptBucket = getLpptStock(it) >= 1 ? getItemLpptDaysBucket(it) : '';
            it._hasPhoto = photoUrlForItem(it) ? 1 : 0;
            it._mainRank = getMainCategoryRank(it._main);
            it._subRank = getSubCategoryRank(it._cat);

            const rawText = [
                it.s, title, it._singleTitle, it.n, it.vr, it.tp, it._typeLabel, it.mo, grpId.mo, it._cat, it._main,
                it.tl, it.ct, it.md, it.cm, it.mt, it.m, it.p, it.pr
            ].join(' ');
            it._plain = normalizePlain(rawText);
            it._search = normSearch(rawText);

            bySkuMap.set(skuKey, it);
            const skuNormKey = skuKey.replace(/[^A-Z0-9]+/g, '');
            if (skuNormKey) {
                const prevNorm = bySkuNormMap.get(skuNormKey);
                if (!prevNorm || (!isQuotableItem(prevNorm) && isQuotableItem(it))) {
                    bySkuNormMap.set(skuNormKey, it);
                }
            }

            // Cotizador: solo se muestran piezas con al menos 1 pz en Bodega/Piso
            // o piezas de LPPT con registro y precio en S Mueblería (excluyendo ARCHIVADO/ELIMINADO).
            // El resto queda oculto (sigue en bySkuMap para conservar partidas previas).
            if (!it._avail || !isQuotableItem(it)) continue;

            if (autoGKey) {
                let aSkus = autoSkusByGroupKey.get(autoGKey);
                if (!aSkus) { aSkus = []; autoSkusByGroupKey.set(autoGKey, aSkus); }
                if (aSkus.indexOf(skuKey) === -1) aSkus.push(skuKey);
            }

            // Vista separada pieza por pieza para CATEGORÍAS
            const singleEntry = buildSinglePieceCoverGroup(it, skuKey, title);
            singleBySkuMap.set(skuKey, singleEntry);
            allSingleGroups.push(singleEntry);

            // Vista agrupada por Tipo de Mueble + Modelo en TODOS y en subcategorías por tamaño (Camas / Bases / Cabeceras)
            let grp = groupsByKey.get(gKey);
            if (!grp) {
                grp = {
                    key: gKey,
                    title: title,
                    tp: cleanStr(it.tp).toUpperCase(),
                    typeKey: grpId.typeKey || '',
                    typeLabel: grpId.typeLabel || '',
                    mo: grpId.mo || cleanStr(it.mo).toUpperCase(),
                    items: [],
                    _plainParts: [],
                    _searchParts: []
                };
                groupsByKey.set(gKey, grp);
                allGroups.push(grp);
            }
            grp.items.push(it);
            if (it._explicitCover) grp._hasExplicitCoverPieces = true;
            grp._plainParts.push(it._plain);
            grp._searchParts.push(it._search);
            if (!grp.cats) grp.cats = new Set();
            if (!grp.mains) grp.mains = new Set();
            if (!grp.avails) grp.avails = new Set();
            if (!grp.lpptBuckets) grp.lpptBuckets = new Set();
            if (it._cat) grp.cats.add(it._cat);
            if (it._main) grp.mains.add(it._main);
            grp.avails.add(it._avail);
            if (it._lpptBucket) grp.lpptBuckets.add(it._lpptBucket);
        }

        for (let i = 0; i < allGroups.length; i++) {
            const grp = allGroups[i];
            grp.items.sort((a, b) =>
                compareAlphaEs(a.n || a.vr || a.s, b.n || b.vr || b.s) ||
                String(a.s || '').localeCompare(String(b.s || ''))
            );
            if (grp.items.length > 1 && grp.mo) {
                let bestMo = grp.mo;
                for (let j = 0; j < grp.items.length; j++) {
                    const candMo = grp.items[j]._grpMo;
                    if (!candMo) continue;
                    const candPlain = normalizePlain(candMo);
                    const isTypo = Object.prototype.hasOwnProperty.call(MODEL_TYPO_ALIASES, candPlain) && candPlain !== 'benzio iii';
                    if (isTypo) continue;
                    if (/\s+(?:SW|II|III|IV)$/.test(plainModelToken(candMo))) {
                        bestMo = candMo;
                        break;
                    }
                    if (candMo.length < bestMo.length || Object.prototype.hasOwnProperty.call(MODEL_TYPO_ALIASES, normalizePlain(bestMo))) {
                        bestMo = candMo;
                    }
                }
                grp.mo = bestMo;

                let chosenPrefix = grp.typeLabel || stripDimensionsFromProductText(grp.items[0].tp).toUpperCase();
                if (grp.typeKey === 'MESA_COMEDOR') {
                    const anyExplicitDining = grp.items.some(x => x._typeLabel === 'MESA DE COMEDOR');
                    chosenPrefix = anyExplicitDining ? 'MESA DE COMEDOR' : 'MESA';
                } else if (grp.typeKey === 'COMODA') {
                    const allCajonera = grp.items.every(x => x._typeLabel === 'CAJONERA');
                    chosenPrefix = allCajonera ? 'CAJONERA' : 'CÓMODA';
                } else if (grp.typeKey === 'CAMA_CONJUNTO') {
                    chosenPrefix = resolveBedUnifiedTitlePrefix(grp.items);
                }
                if (chosenPrefix) {
                    const fpPad = ' ' + plainModelToken(chosenPrefix) + ' ';
                    const moPad = ' ' + plainModelToken(bestMo) + ' ';
                    grp.title = (fpPad.indexOf(moPad) !== -1 ? chosenPrefix : (chosenPrefix + ' ' + bestMo)).toUpperCase();
                    for (let j = 0; j < grp.items.length; j++) {
                        grp.items[j]._groupTitle = grp.title;
                    }
                }

                // NUNCA mezclar ni propagar Madera, Color de madera, Materiales, Medidas ni Modelo entre SKUs distintos:
                // cada SKU conserva estrictamente los datos propios de su fila en CONTROL DE PRODUCTOS PRESENTACIÓN (INVENTARIO_EN_VIVO).
            }
            const grpCovOvKey = buildVisualCoverOverrideKey(grp.key);
            const grpCovOv = (typeof invProductOverridesMap === 'object' && invProductOverridesMap)
                ? invProductOverridesMap[grpCovOvKey]
                : null;
            const customCovName = (grpCovOv && grpCovOv.status !== 'ELIMINADO' && grpCovOv.status !== 'ARCHIVADO' && cleanStr(grpCovOv.name))
                ? cleanStr(grpCovOv.name).toUpperCase()
                : '';
            if (customCovName) {
                grp.title = customCovName;
                grp.displayTitle = customCovName;
                grp._plainParts.push(normalizePlain(customCovName));
                grp._searchParts.push(normSearch(customCovName));
            } else {
                grp.displayTitle = (grp.items.length > 1
                    ? grp.title
                    : (grp.items[0]._singleTitle || stripDimensionsFromProductText(grp.items[0].n) || grp.title || grp.items[0].s)
                ).toUpperCase();
            }
            grp.moduleCount = countDistinctModulesForGroup(grp.typeKey, grp.items);
            grp.variationCount = countDistinctFabricsForGroup(grp.typeKey, grp.items);
            grp.bedSizeCount = countDistinctBedSizesForGroup(grp.typeKey, grp.items);
            grp.bedColorCount = countDistinctBedColorsForGroup(grp.typeKey, grp.items);
            grp.bedWoodOnly = !!(grp.typeKey && BED_GROUPABLE_TYPE_KEYS.has(grp.typeKey) && isBedGroupWoodOnly(grp.items));
            grp.totalStock = grp.items.reduce((acc, x) => acc + getBodegaPisoStock(x), 0);
            grp.lpptStock = grp.items.reduce((acc, x) => acc + getLpptStock(x), 0);
            grp._hasPhoto = (getGroupVisualCoverPhotoUrl(grp.key) || firstPhotoItem(grp.items)) ? 1 : 0;
            grp._mainRank = grp.items.reduce((m, x) => Math.min(m, typeof x._mainRank === 'number' ? x._mainRank : 99), 99);
            grp._subRank = grp.items.reduce((m, x) => Math.min(m, typeof x._subRank === 'number' ? x._subRank : 999), 999);
            grp._typeRank = grp.items.reduce((m, x) => Math.min(m, typeof x._typeRank === 'number' ? x._typeRank : 999), 999);
            grp._plain = grp._plainParts.join(' ');
            grp._search = grp._searchParts.join(' ');
            grp._titleSearch = normSearch(grp.displayTitle || grp.title);
            grp._compact = grp._search.replace(/\s+/g, '');
            const wordList = Array.from(new Set(grp._search.split(/\s+/).filter(w => w.length >= 2)));
            grp._words = wordList;
            grp._stems = new Set(wordList.map(stemEs));
            grp._roots = new Set(wordList.map(rootEs));
            grp._titleTokens = normSearch(grp.displayTitle || grp.title).split(/\s+/).filter(Boolean);
            grp._modelTokens = grp.mo ? normSearch(grp.mo).split(/\s+/).filter(Boolean) : [];
            delete grp._plainParts;
            delete grp._searchParts;
        }

        allSingleGroups.sort(compareCommercialGroupOrder);
        allGroups.sort(compareCommercialGroupOrder);
        if (typeof rebuildCollidingStoreAliases === 'function') rebuildCollidingStoreAliases();

        // Publicar índice compacto de modelos (Portadas) y telas/colores (VFAB) para la App de Subida de Fotos
        try {
            if (typeof localStorage !== 'undefined') {
                const coversIdx = [];
                const fabricsMap = new Map();
                for (let gIdx = 0; gIdx < allGroups.length; gIdx++) {
                    const g = allGroups[gIdx];
                    if (!g || !Array.isArray(g.items) || g.items.length < 2) continue;
                    const gCovKey = buildVisualCoverOverrideKey(g.key);
                    const gCovOv = (typeof invProductOverridesMap === 'object' && invProductOverridesMap) ? invProductOverridesMap[gCovKey] : null;
                    if (gCovOv && gCovOv.status === 'ELIMINADO') continue;
                    const isModType = !!(g.typeKey && MODULE_GROUPABLE_TYPE_KEYS.has(g.typeKey));
                    const subCat = g.cats && g.cats.size ? Array.from(g.cats)[0] : '';
                    const mainCat = g.mains && g.mains.size ? Array.from(g.mains)[0] : '';
                    const samplePhotoIt = firstPhotoItem(g.items);
                    const gAutoSkus = autoSkusByGroupKey.get(g.key) || g.items.map((x) => cleanStr(x && x.s).toUpperCase()).filter(Boolean);
                    coversIdx.push({
                        groupKey: g.key,
                        overrideKey: gCovKey,
                        title: g.displayTitle || g.title,
                        subCat: subCat,
                        mainCat: mainCat,
                        isModular: isModType ? 1 : 0,
                        itemCount: g.items.length,
                        fabricCount: g.variationCount || g.bedColorCount || 0,
                        samplePhoto: samplePhotoIt ? sanitizeVisualOverrideUrl(samplePhotoIt.f) : '',
                        autoSkus: gAutoSkus
                    });
                    if (isModType) {
                        const seenFabInModel = new Set();
                        for (let mIdx = 0; mIdx < g.items.length; mIdx++) {
                            const fab = resolveItemFabricVariation(g.items[mIdx], g);
                            if (!fab || !fab.key) continue;
                            if (!fabricsMap.has(fab.key)) {
                                fabricsMap.set(fab.key, {
                                    fabricKey: fab.key,
                                    overrideKey: buildFabricSwatchOverrideKey(fab.key),
                                    label: fab.label,
                                    colorHint: fab.colorHint || '',
                                    modelCount: 0,
                                    moduleCount: 0,
                                    sampleModels: []
                                });
                            }
                            const fEntry = fabricsMap.get(fab.key);
                            fEntry.moduleCount++;
                            if (!fEntry.colorHint && fab.colorHint) fEntry.colorHint = fab.colorHint;
                            if (!seenFabInModel.has(fab.key)) {
                                seenFabInModel.add(fab.key);
                                fEntry.modelCount++;
                                if (fEntry.sampleModels.length < 4) fEntry.sampleModels.push(g.displayTitle || g.title);
                            }
                        }
                    }
                }
                // Incluir también telas declaradas en productos no modulares (sillones, sofás, sillas, camas, etc.)
                for (let iIdx = 0; iIdx < allItems.length; iIdx++) {
                    const it = allItems[iIdx];
                    if (!it || !cleanStr(it.tl)) continue;
                    const grp = it._groupKey ? groupsByKey.get(it._groupKey) : null;
                    if (grp && grp.items && grp.items.length >= 2 && grp.typeKey && MODULE_GROUPABLE_TYPE_KEYS.has(grp.typeKey)) continue;
                    const fab = resolveItemFabricVariation(it, grp || null);
                    if (!fab || !fab.key || fab.key === 'ESTANDAR') continue;
                    if (!fabricsMap.has(fab.key)) {
                        fabricsMap.set(fab.key, {
                            fabricKey: fab.key,
                            overrideKey: buildFabricSwatchOverrideKey(fab.key),
                            label: fab.label,
                            colorHint: fab.colorHint || '',
                            modelCount: 0,
                            moduleCount: 0,
                            sampleModels: []
                        });
                    }
                    const fEntry = fabricsMap.get(fab.key);
                    fEntry.moduleCount++;
                    const mTitle = (grp && (grp.displayTitle || grp.title)) || cleanStr(it.mo) || cleanStr(it.n) || it.s;
                    if (mTitle && fEntry.sampleModels.indexOf(mTitle) === -1) {
                        fEntry.modelCount++;
                        if (fEntry.sampleModels.length < 4) fEntry.sampleModels.push(mTitle);
                    }
                }
                const fabricsIdx = Array.from(fabricsMap.values()).sort((a, b) =>
                    (b.moduleCount - a.moduleCount) || compareAlphaEs(a.label, b.label)
                );
                localStorage.setItem('creata_visual_targets_index_v1', JSON.stringify({
                    ts: Date.now(),
                    covers: coversIdx,
                    fabrics: fabricsIdx
                }));
            }
        } catch (eVisIdx) {}
        try {
            if (typeof window !== 'undefined' && window.CreataCrearCatalogoModule && typeof window.CreataCrearCatalogoModule.isMounted === 'function' && window.CreataCrearCatalogoModule.isMounted()) {
                window.CreataCrearCatalogoModule.refresh();
            }
        } catch (eCatMod) {}
    }

    function loadCart() {
        try {
            const saved = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
            return (saved && typeof saved === 'object') ? saved : {};
        } catch (e) {
            return {};
        }
    }

    function saveCart() {
        try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
        if (typeof syncActiveQuoteDraftStorage === 'function') syncActiveQuoteDraftStorage();
        updateCartBadge();
    }

    function updateCartBadge() {
        const isLockedDone = (typeof isActiveQuoteCompleted === 'function' && isActiveQuoteCompleted());
        const guestMode = (typeof isGuestSession === 'function' && isGuestSession());
        const totalQty = (isLockedDone || guestMode)
            ? 0
            : Object.values(cart).reduce((acc, row) => acc + (Number(row.qty) || 0), 0);
        const el = document.getElementById('headerCartCount');
        if (el) el.textContent = String(totalQty);
        const fabBadge = document.getElementById('invFabBadge');
        if (fabBadge) {
            fabBadge.textContent = String(totalQty);
            fabBadge.classList.toggle('hidden', totalQty <= 0 || guestMode);
        }
    }

    // ------------------------------------------------------------------------
    // PORTADA PRINCIPAL (TODOS): AGRUPADO POR TIPO DE MUEBLE + MODELO EN ORDEN COMERCIAL (CON FOTO ARRIBA Y SIN FOTO AL FINAL)
    // ------------------------------------------------------------------------
    function getMainCoverGroups() {
        return allGroups;
    }

    let activeCategory = 'ALL';
    let activeSubCategory = 'ALL';

    function itemMatchesActiveFilter(it, cat, sub) {
        if (!it || !it._avail || !isQuotableItem(it)) return false;
        if (!cat || cat === 'ALL') return true;
        if (cat === 'STOCK') {
            if (getBodegaPisoStock(it) < 1) return false;
            if (sub && sub !== 'ALL') return it._main === sub;
            return true;
        }
        if (cat === 'LPPT_STOCK') return it._avail === 'LPPT_STOCK';
        if (cat === 'LPPT') {
            if (getLpptStock(it) < 1) return false;
            if (sub && sub !== 'ALL') return it._lpptBucket === sub;
            return true;
        }
        if (it._main !== cat) return false;
        if (sub && sub !== 'ALL') return it._cat === sub;
        return true;
    }

    function formatGroupBadgeLabel(grp) {
        if (!grp || !Array.isArray(grp.items)) return '';
        const modCnt = Number(grp.moduleCount) || 0;
        const varCnt = Number(grp.variationCount) || 0;
        if (modCnt >= 2 && varCnt >= 2) {
            return varCnt + ' colores · ' + grp.items.length + ' mód.';
        }
        if (modCnt >= 2) {
            return modCnt + ' módulos · ' + grp.items.length + ' var.';
        }
        if (grp.typeKey && BED_GROUPABLE_TYPE_KEYS.has(grp.typeKey)) {
            const szCnt = Number(grp.bedSizeCount) || 0;
            const colCnt = Number(grp.bedColorCount) || 0;
            if (szCnt >= 2 && colCnt >= 2) {
                return szCnt + ' tam. · ' + colCnt + (grp.bedWoodOnly ? ' acab.' : ' colores');
            }
            if (szCnt >= 2) {
                return szCnt + ' tamaños · ' + grp.items.length + ' var.';
            }
            if (colCnt >= 2) {
                return colCnt + (grp.bedWoodOnly ? ' acabados · ' : ' colores · ') + grp.items.length + ' pzas';
            }
        }
        return grp.items.length + ' variantes';
    }

    function buildFilteredGroupView(baseGrp, matchedItems, scopeInfoOpt) {
        if (!baseGrp || !matchedItems || matchedItems.length === 0) return null;
        const scopedTotal = scopeInfoOpt
            ? matchedItems.reduce((acc, x) => acc + getItemStoreScopeStock(x, scopeInfoOpt), 0)
            : matchedItems.reduce((acc, x) => acc + getBodegaPisoStock(x), 0);
        if (matchedItems.length === baseGrp.items.length) {
            if (!scopeInfoOpt || scopedTotal === baseGrp.totalStock) return baseGrp;
            return Object.assign({}, baseGrp, {
                totalStock: scopedTotal,
                _storeScopeSig: scopeInfoOpt.sig || ''
            });
        }
        let multiTitle = baseGrp.title;
        if (matchedItems.length > 1 && baseGrp.typeKey === 'CAMA_CONJUNTO' && baseGrp.mo) {
            const narrowPrefix = resolveBedUnifiedTitlePrefix(matchedItems);
            const fpPad = ' ' + plainModelToken(narrowPrefix) + ' ';
            const moPad = ' ' + plainModelToken(baseGrp.mo) + ' ';
            multiTitle = (fpPad.indexOf(moPad) !== -1 ? narrowPrefix : (narrowPrefix + ' ' + baseGrp.mo)).toUpperCase();
        }
        const singleTitle = (matchedItems.length > 1
            ? multiTitle
            : (matchedItems[0]._singleTitle || stripDimensionsFromProductText(matchedItems[0].n) || baseGrp.title || matchedItems[0].s)
        ).toUpperCase();
        return Object.assign({}, baseGrp, {
            items: matchedItems,
            displayTitle: singleTitle,
            _isNarrowedSingle: matchedItems.length === 1,
            moduleCount: countDistinctModulesForGroup(baseGrp.typeKey, matchedItems),
            variationCount: countDistinctFabricsForGroup(baseGrp.typeKey, matchedItems),
            bedSizeCount: countDistinctBedSizesForGroup(baseGrp.typeKey, matchedItems),
            bedColorCount: countDistinctBedColorsForGroup(baseGrp.typeKey, matchedItems),
            bedWoodOnly: !!(baseGrp.typeKey && BED_GROUPABLE_TYPE_KEYS.has(baseGrp.typeKey) && isBedGroupWoodOnly(matchedItems)),
            totalStock: scopedTotal,
            lpptStock: matchedItems.reduce((acc, x) => acc + getLpptStock(x), 0),
            _storeScopeSig: scopeInfoOpt ? (scopeInfoOpt.sig || '') : '',
            _hasPhoto: (getGroupVisualCoverPhotoUrl(baseGrp.key) || firstPhotoItem(matchedItems)) ? 1 : 0,
            _mainRank: matchedItems.reduce((m, x) => Math.min(m, typeof x._mainRank === 'number' ? x._mainRank : 99), 99),
            _subRank: matchedItems.reduce((m, x) => Math.min(m, typeof x._subRank === 'number' ? x._subRank : 999), 999),
            _typeRank: matchedItems.reduce((m, x) => Math.min(m, typeof x._typeRank === 'number' ? x._typeRank : 999), 999)
        });
    }

    // Vista individual por pieza para el botón STOCK: toma únicamente la cantidad física en Bodega + Piso (sin contar LPPT)
    function buildSinglePieceStockView(baseGrp, it, scopeInfoOpt) {
        const ownQty = scopeInfoOpt ? getItemStoreScopeStock(it, scopeInfoOpt) : getBodegaPisoStock(it);
        if (!it || ownQty < 1) return null;
        const skuKey = String(it.s || '').trim().toUpperCase();
        const pieceTitle = (
            it._singleTitle ||
            stripDimensionsFromProductText(it.n) ||
            (baseGrp && baseGrp.title) ||
            skuKey
        ).toUpperCase();
        return {
            key: 'stock_sku_' + skuKey,
            title: pieceTitle,
            displayTitle: pieceTitle,
            tp: cleanStr(it.tp).toUpperCase(),
            mo: cleanStr(it.mo).toUpperCase(),
            items: [it],
            totalStock: ownQty,
            lpptStock: 0,
            _storeScopeSig: scopeInfoOpt ? (scopeInfoOpt.sig || '') : '',
            _hasPhoto: it._hasPhoto ? 1 : 0,
            _mainRank: it._mainRank,
            _subRank: it._subRank,
            _typeRank: it._typeRank
        };
    }

    // Tokens de búsqueda pre-normalizados y memorizados por consulta (evita re-normalizar por cada grupo al teclear)
    var _parsedSearchQueryRaw = null;
    var _parsedSearchQuery = null;

    function getParsedSearchQuery(rawTrim) {
        const raw = String(rawTrim == null ? '' : rawTrim);
        if (_parsedSearchQuery && _parsedSearchQueryRaw === raw) return _parsedSearchQuery;
        const qNorm = normSearch(raw);
        const rawTokens = qNorm.split(/\s+/).filter(Boolean);
        const meaningful = rawTokens.filter(t => t.length >= 2 && !SEARCH_STOPWORDS.has(t));
        const qTokens = meaningful.length > 0 ? meaningful : rawTokens;
        const stems = qTokens.map(tok => stemEs(tok));
        _parsedSearchQueryRaw = raw;
        _parsedSearchQuery = { qNorm: qNorm, qTokens: qTokens, stems: stems };
        return _parsedSearchQuery;
    }

    function filterItemsMatchingSearchIfSubset(matchedItems, rawTrim) {
        if (!rawTrim || matchedItems.length <= 1) return matchedItems;
        const parsed = getParsedSearchQuery(rawTrim);
        const qTokens = parsed.qTokens;
        const qStems = parsed.stems;
        if (!qTokens.length) return matchedItems;
        const directHits = matchedItems.filter(it => {
            const s = it._search || '';
            let words = null;
            for (let t = 0; t < qTokens.length; t++) {
                const st = qStems[t];
                if (st === 'siya' || st === 'siyon') {
                    if (!words) words = s.split(/\s+/).filter(Boolean);
                    if (!words.some(w => stemEs(w) === st)) return false;
                } else if (s.indexOf(qTokens[t]) === -1) {
                    return false;
                }
            }
            return true;
        });
        return directHits.length > 0 ? directHits : matchedItems;
    }

    function formatActiveFilterLabel() {
        if (activeCategory === 'ALL') return 'TODOS';
        let baseLabel = activeCategory === 'LPPT_STOCK' ? 'LPPT+STOCK' : activeCategory;
        if (activeSubCategory && activeSubCategory !== 'ALL') {
            if (activeCategory === 'LPPT') {
                baseLabel += ' (' + activeSubCategory + ' días)';
            } else {
                baseLabel += ' · ' + activeSubCategory;
            }
        }
        return baseLabel;
    }

    // Caché LRU pequeña de resultados por colección (se invalida al re-indexar): retroceder/re-teclear es instantáneo
    var SEARCH_RESULT_CACHE_MAX = 24;
    var searchResultCacheGen = 0;
    var searchResultCacheByCollection = (typeof WeakMap === 'function') ? new WeakMap() : null;

    function invalidateSearchResultCache() {
        searchResultCacheGen++;
        searchResultCacheByCollection = (typeof WeakMap === 'function') ? new WeakMap() : null;
        _parsedSearchQueryRaw = null;
        _parsedSearchQuery = null;
    }

    function searchGroupCollection(sourceGroups, rawTrim, scoreByKey) {
        const parsedQuery = getParsedSearchQuery(rawTrim);
        const qNorm = parsedQuery.qNorm;
        const qTokens = parsedQuery.qTokens;
        const compactQ = qNorm.replace(/\s+/g, '');

        if (qTokens.length === 0) {
            return sourceGroups;
        }

        let collectionCache = null;
        const cacheKey = qTokens.join(' ') + '\u0001' + compactQ;
        if (searchResultCacheByCollection && sourceGroups && typeof sourceGroups === 'object') {
            collectionCache = searchResultCacheByCollection.get(sourceGroups) || null;
            if (!collectionCache || collectionCache.gen !== searchResultCacheGen || collectionCache.len !== sourceGroups.length) {
                collectionCache = { gen: searchResultCacheGen, len: sourceGroups.length, map: new Map() };
                searchResultCacheByCollection.set(sourceGroups, collectionCache);
            }
            const hit = collectionCache.map.get(cacheKey);
            if (hit) {
                collectionCache.map.delete(cacheKey);
                collectionCache.map.set(cacheKey, hit);
                for (let i = 0; i < hit.length; i++) scoreByKey.set(hit[i].grp.key, hit[i]);
                return hit.map(entry => entry.grp);
            }
        }

        const reqSilla = qTokens.some(t => stemEs(t) === 'siya');
        const reqSillon = qTokens.some(t => stemEs(t) === 'siyon');

        const candidateList = [];
        for (let i = 0; i < sourceGroups.length; i++) {
            const grp = sourceGroups[i];
            if (reqSilla && !reqSillon && (!grp._stems || !grp._stems.has('siya'))) continue;
            if (reqSillon && !reqSilla && (!grp._stems || !grp._stems.has('siyon'))) continue;
            let matchedCount = 0;
            let totalScore = 0;
            for (let t = 0; t < qTokens.length; t++) {
                const sc = scoreTokenInGroup(qTokens[t], grp);
                if (sc > 0) {
                    matchedCount++;
                    totalScore += sc;
                }
            }
            if (compactQ.length >= 4 && grp._compact && grp._compact.indexOf(compactQ) !== -1) {
                totalScore += 18;
                if (matchedCount === 0) matchedCount = 1;
            }
            if (matchedCount > 0) {
                candidateList.push({ grp: grp, matched: matchedCount, score: totalScore });
            }
        }

        // Prioridad 1: productos donde coinciden todos los términos relevantes de búsqueda
        let selected = candidateList.filter(entry => entry.matched === qTokens.length);

        // Prioridad 2: si hay varias palabras y ninguna coincide al 100%, mostrar las mejores coincidencias parciales
        if (selected.length === 0 && candidateList.length > 0) {
            selected = candidateList;
        }

        // Prioridad 3: si tampoco hubo coincidencia en búsqueda de 1 palabra, intentar tolerancia extra (2 ediciones / prefijo)
        if (selected.length === 0 && qTokens.length === 1 && qTokens[0].length >= 4 && !/\d/.test(qTokens[0]) && !reqSilla && !reqSillon) {
            const tok = qTokens[0];
            const maxExtraDist = tok.length >= 5 ? 2 : 1;
            const prefix = tok.slice(0, 3);
            for (let i = 0; i < sourceGroups.length; i++) {
                const grp = sourceGroups[i];
                let extraScore = 0;
                for (let wi = 0; wi < grp._words.length; wi++) {
                    const w = grp._words[wi];
                    if (w.length < 3) continue;
                    const wSt = stemEs(w);
                    if (wSt === 'siya' || wSt === 'siyon') continue;
                    const d = editDistanceBounded(tok, w, maxExtraDist);
                    if (d <= maxExtraDist) {
                        extraScore = Math.max(extraScore, d === 1 ? 8 : 5);
                    } else if (prefix.length >= 3 && w.startsWith(prefix)) {
                        extraScore = Math.max(extraScore, 4);
                    }
                }
                if (extraScore > 0) {
                    selected.push({ grp: grp, matched: 1, score: extraScore });
                }
            }
        }

        selected.forEach(entry => {
            scoreByKey.set(entry.grp.key, entry);
        });
        if (collectionCache) {
            collectionCache.map.set(cacheKey, selected);
            while (collectionCache.map.size > SEARCH_RESULT_CACHE_MAX) {
                collectionCache.map.delete(collectionCache.map.keys().next().value);
            }
        }
        return selected.map(entry => entry.grp);
    }

    // ------------------------------------------------------------------------
    // PRECIO EN VISTA PRINCIPAL, STOCK SOLO EN UBICACIONES DISPONIBLES (> 0)
    // Y ENGRANAJE DE ORDENAMIENTO / FILTROS AVANZADOS JUNTO AL BUSCADOR
    // ------------------------------------------------------------------------
    const SHORT_CARD_WAREHOUSE_LABELS = {
        'LPPT': 'Lppt',
        'LLPT': 'Lppt',
        'CEDIS (BODEGA)': 'Cedis Bd',
        'CEDIS (PISO)': 'Cedis Piso',
        'CASA CREATA (BODEGA)': 'C.Creata Bd',
        'CASA CREATA (PISO)': 'C.Creata Piso',
        'PUERTO CANCUN (BODEGA)': 'Ptc Bd',
        'PUERTO CANCÚN (BODEGA)': 'Ptc Bd',
        'PUERTO CANCUN (PISO)': 'Ptc Piso',
        'PUERTO CANCÚN (PISO)': 'Ptc Piso',
        'COLOSIO (BODEGA)': 'Col Bd',
        'COLOSIO (PISO)': 'Col Piso',
        'PLAYA (BODEGA)': 'Pl Bd',
        'PLAYA (PISO)': 'Pl Piso'
    };

    function shortWarehouseCardLabel(whRaw) {
        const key = String(whRaw || '').trim().toUpperCase();
        if (SHORT_CARD_WAREHOUSE_LABELS[key]) return SHORT_CARD_WAREHOUSE_LABELS[key];
        return String(whRaw || '').trim()
            .replace(/\(BODEGA\)/gi, 'Bd')
            .replace(/\(PISO\)/gi, 'Piso')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function getEffectiveItemPriceNum(it) {
        if (!it) return 0;
        const direct = parsePriceNum(it.pr);
        if (direct > 0) return direct;
        const skuKey = String(it.s || '').trim().toUpperCase();
        if (!skuKey) return 0;
        return parsePriceNum(liveErpPricesBySku.get(skuKey));
    }

    function getGroupPriceSummary(itemsOrItem) {
        const list = Array.isArray(itemsOrItem) ? itemsOrItem : (itemsOrItem ? [itemsOrItem] : []);
        let min = Infinity;
        let max = 0;
        let count = 0;
        for (let i = 0; i < list.length; i++) {
            const p = getEffectiveItemPriceNum(list[i]);
            if (p > 0) {
                if (p < min) min = p;
                if (p > max) max = p;
                count++;
            }
        }
        if (count === 0 || !isFinite(min) || min <= 0) {
            return { min: 0, max: 0, label: '' };
        }
        if (Math.abs(max - min) < 0.01) {
            return { min: min, max: max, label: formatPrice(min) };
        }
        return { min: min, max: max, label: 'Desde ' + formatPrice(min) };
    }

    // ------------------------------------------------------------------------
    // FILTRO POR TIENDA / BODEGA (CHIP ROJO CLARO MI TIENDA+CEDIS, ENGRANAJE Y BUSCADOR)
    // ------------------------------------------------------------------------
    const STORE_LOCATION_META = {
        'CEDIS': { label: 'CEDIS', shortLabel: 'CEDIS', aliases: ['cedis'] },
        'CASA CREATA': { label: 'Casa Creata', shortLabel: 'CASA CREATA', aliases: ['casa creata', 'bonampak'] },
        'PUERTO CANCUN': { label: 'Puerto Cancún', shortLabel: 'PTO. CANCÚN', aliases: ['puerto cancun', 'pto cancun', 'ptc'] },
        'COLOSIO': { label: 'Colosio', shortLabel: 'COLOSIO', aliases: ['colosio', 'colocio', 'outlet'] },
        'PLAYA': { label: 'Playa', shortLabel: 'PLAYA', aliases: ['playa'] }
    };
    const STORE_ALIAS_GENERIC_BLOCKLIST = new Set([
        'piso', 'bodega', 'casa', 'tienda', 'sucursal', 'stock', 'lppt', 'llpt', 'todos', 'creata', 'living', 'interior', 'exterior'
    ]);

    let activeStoreScope = 'ALL'; // 'ALL' | 'MINE' | 'WH:<LOCATION>'
    let activeSearchStoreKey = '';
    let _warehouseLocsCacheKey = '';
    let _warehouseLocsCache = [];
    let _collidingStoreAliases = new Set();
    let _lastSessionStoreChipSig = '__INIT__';

    function stripStoreAccentsUpper(txt) {
        return String(txt || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeWarehouseBaseKey(whName) {
        const up = stripStoreAccentsUpper(whName);
        if (!up) return '';
        const cleaned = up
            .replace(/\s*\((?:BODEGA|PISO)\)\s*$/i, '')
            .replace(/\s+(?:BODEGA|PISO)\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!cleaned) return '';
        if (cleaned === 'COLOCIO' || cleaned === 'OUTLET COLOSIO' || cleaned === 'CREATA LIVING COLOSIO') return 'COLOSIO';
        if (cleaned === 'CREATA LIVING PLAYA' || cleaned === 'PLAYA DEL CARMEN') return 'PLAYA';
        if (cleaned === 'CREATA PUERTO CANCUN' || cleaned === 'PTC' || cleaned === 'PTO CANCUN' || cleaned === 'PTO. CANCUN') return 'PUERTO CANCUN';
        if (cleaned === 'CASA CREATA BONAMPAK' || cleaned === 'BONAMPAK') return 'CASA CREATA';
        return cleaned;
    }

    function getWarehouseLocationsList() {
        const whArr = Array.isArray(WAREHOUSES) ? WAREHOUSES : [];
        const cacheKey = whArr.join('|');
        if (_warehouseLocsCacheKey === cacheKey && _warehouseLocsCache.length > 0) {
            return _warehouseLocsCache;
        }
        const byKey = new Map();
        for (let i = 0; i < whArr.length; i++) {
            const whName = String(whArr[i] || '').trim();
            if (!whName || isLpptWarehouse(whName)) continue;
            const locKey = normalizeWarehouseBaseKey(whName);
            if (!locKey) continue;
            if (!byKey.has(locKey)) {
                const meta = STORE_LOCATION_META[locKey];
                const fallbackLabel = locKey.charAt(0) + locKey.slice(1).toLowerCase();
                byKey.set(locKey, {
                    key: locKey,
                    label: meta ? meta.label : fallbackLabel,
                    shortLabel: meta ? meta.shortLabel : locKey,
                    indices: []
                });
            }
            byKey.get(locKey).indices.push(i);
        }
        _warehouseLocsCache = Array.from(byKey.values());
        _warehouseLocsCacheKey = cacheKey;
        return _warehouseLocsCache;
    }

    function getWarehouseLocationEntry(locKey) {
        if (!locKey) return null;
        const list = getWarehouseLocationsList();
        for (let i = 0; i < list.length; i++) {
            if (list[i].key === locKey) return list[i];
        }
        return null;
    }

    function normalizeStoreLocationName(rawStore) {
        const up = stripStoreAccentsUpper(rawStore);
        if (!up) return '';
        if (up.indexOf('SOLO LECTURA') !== -1 || up.indexOf('INVITADO') !== -1 || up.indexOf('CUENTAS ADMINISTRATIVAS') !== -1 || up === 'ADMINISTRADOR' || up === 'ADMIN') {
            return '';
        }
        if (up.indexOf('PROYECTO') !== -1) return 'CEDIS';
        if (up.indexOf('PLAYA') !== -1) return 'PLAYA';
        if (up.indexOf('COLOSIO') !== -1 || up.indexOf('COLOCIO') !== -1 || up.indexOf('OUTLET') !== -1) return 'COLOSIO';
        if (up.indexOf('PUERTO CANCUN') !== -1 || up === 'PTC' || /\bPTC\b/.test(up) || up.indexOf('PTO CANCUN') !== -1 || up.indexOf('PTO. CANCUN') !== -1) return 'PUERTO CANCUN';
        if (up.indexOf('CASA CREATA') !== -1 || up.indexOf('BONAMPAK') !== -1) return 'CASA CREATA';
        if (up.indexOf('CEDIS') !== -1) return 'CEDIS';
        const base = normalizeWarehouseBaseKey(up);
        return getWarehouseLocationEntry(base) ? base : '';
    }

    function resolveAdvisorStoreChipInfo() {
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) return null;
        if (typeof isGuestSession === 'function' && isGuestSession()) return null;
        if (typeof isEffectiveAdminSession === 'function' && isEffectiveAdminSession()) return null;

        const isPreview = (typeof isKevinAdvisorPreviewActive === 'function' && isKevinAdvisorPreviewActive());
        const rawStore = isPreview
            ? (typeof getKevinAdvisorPreviewStore === 'function' ? getKevinAdvisorPreviewStore() : '')
            : cleanStr(activeAdvisorSession.erpStore || activeAdvisorSession.branchLabel || activeAdvisorSession.sheetTab);

        const locKey = normalizeStoreLocationName(rawStore);
        if (!locKey) return null;

        const locEntry = getWarehouseLocationEntry(locKey);
        const cedisEntry = getWarehouseLocationEntry('CEDIS');
        const idxSet = new Set();
        if (locEntry && Array.isArray(locEntry.indices)) {
            locEntry.indices.forEach(idx => idxSet.add(idx));
        }
        if (cedisEntry && Array.isArray(cedisEntry.indices)) {
            cedisEntry.indices.forEach(idx => idxSet.add(idx));
        }
        const indices = Array.from(idxSet).sort((a, b) => a - b);
        if (indices.length === 0) return null;

        const isCedisOnly = locKey === 'CEDIS' || !locEntry;
        const shortLabel = isCedisOnly
            ? 'CEDIS'
            : (locEntry.shortLabel + (cedisEntry ? ' + CEDIS' : ''));
        const displayLabel = isCedisOnly
            ? 'CEDIS'
            : (locEntry.label + (cedisEntry ? ' + CEDIS' : ''));

        return {
            source: 'mine',
            scopeValue: 'MINE',
            locationKey: locKey,
            includeCedis: !isCedisOnly && !!cedisEntry,
            indices: indices,
            shortLabel: shortLabel,
            displayLabel: displayLabel,
            sig: 'MINE:' + locKey + ':' + indices.join(',')
        };
    }

    function getEffectiveStoreScopeInfo() {
        if (activeSearchStoreKey) {
            const loc = getWarehouseLocationEntry(activeSearchStoreKey);
            if (loc && loc.indices.length > 0) {
                return {
                    source: 'search',
                    scopeValue: 'WH:' + loc.key,
                    locationKey: loc.key,
                    indices: loc.indices,
                    shortLabel: loc.shortLabel,
                    displayLabel: loc.label,
                    sig: 'SEARCH:' + loc.key + ':' + loc.indices.join(',')
                };
            }
        }
        if (activeStoreScope === 'MINE') {
            return resolveAdvisorStoreChipInfo();
        }
        if (activeStoreScope && activeStoreScope.indexOf('WH:') === 0) {
            const locKey = activeStoreScope.slice(3);
            const loc = getWarehouseLocationEntry(locKey);
            if (loc && loc.indices.length > 0) {
                return {
                    source: 'gear',
                    scopeValue: 'WH:' + loc.key,
                    locationKey: loc.key,
                    indices: loc.indices,
                    shortLabel: loc.shortLabel,
                    displayLabel: loc.label,
                    sig: 'WH:' + loc.key + ':' + loc.indices.join(',')
                };
            }
        }
        return null;
    }

    function getItemStoreScopeStock(it, scopeInfo) {
        if (!it || !Array.isArray(it.st)) return 0;
        if (!scopeInfo || !Array.isArray(scopeInfo.indices) || scopeInfo.indices.length === 0) {
            return getBodegaPisoStock(it);
        }
        let sum = 0;
        for (let i = 0; i < scopeInfo.indices.length; i++) {
            const idx = scopeInfo.indices[i];
            if (idx < 0 || idx >= it.st.length) continue;
            const q = Number(it.st[idx]) || 0;
            if (q > 0) sum += Math.round(q);
        }
        return sum;
    }

    function itemMatchesStoreScope(it, scopeInfo) {
        if (!it) return false;
        if (!scopeInfo) return true;
        return getItemStoreScopeStock(it, scopeInfo) >= 1;
    }

    function getStoreAliasCandidateEntries() {
        const locs = getWarehouseLocationsList();
        const out = [];
        const seen = new Set();
        for (let i = 0; i < locs.length; i++) {
            const loc = locs[i];
            const meta = STORE_LOCATION_META[loc.key];
            const aliasList = [];
            if (meta && Array.isArray(meta.aliases)) {
                meta.aliases.forEach(a => aliasList.push(a));
            }
            const dynAlias = normSearch(loc.key);
            if (dynAlias) aliasList.push(dynAlias);
            for (let j = 0; j < aliasList.length; j++) {
                const aNorm = normSearch(aliasList[j]);
                if (!aNorm || STORE_ALIAS_GENERIC_BLOCKLIST.has(aNorm)) continue;
                const k = aNorm + '::' + loc.key;
                if (seen.has(k)) continue;
                seen.add(k);
                out.push({
                    alias: aNorm,
                    words: aNorm.split(/\s+/).filter(Boolean),
                    locationKey: loc.key
                });
            }
        }
        out.sort((a, b) => (b.words.length - a.words.length) || (b.alias.length - a.alias.length));
        return out;
    }

    function rebuildCollidingStoreAliases() {
        const colliding = new Set();
        const candidates = getStoreAliasCandidateEntries();
        if (!Array.isArray(allItems) || allItems.length === 0 || candidates.length === 0) {
            _collidingStoreAliases = colliding;
            return colliding;
        }
        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            if (!it) continue;
            const hay = ' ' + normSearch([it.n, it.mo, it.tp, it.tl, it.md, it.cm, it.ct].filter(Boolean).join(' ')) + ' ';
            if (hay.length <= 2) continue;
            for (let c = 0; c < candidates.length; c++) {
                const alias = candidates[c].alias;
                if (colliding.has(alias)) continue;
                if (hay.indexOf(' ' + alias + ' ') !== -1) {
                    colliding.add(alias);
                }
            }
            if (colliding.size >= candidates.length) break;
        }
        _collidingStoreAliases = colliding;
        return colliding;
    }

    function tokenizeQueryWithSpans(rawStr) {
        const src = String(rawStr || '');
        const tokens = [];
        const re = /\S+/g;
        let m;
        while ((m = re.exec(src)) !== null) {
            const raw = m[0];
            tokens.push({
                raw: raw,
                norm: normSearch(raw),
                start: m.index,
                end: m.index + raw.length
            });
        }
        return tokens;
    }

    function spliceQueryWithoutSpan(rawStr, startIdx, endIdx) {
        const before = String(rawStr || '').slice(0, startIdx);
        const after = String(rawStr || '').slice(endIdx);
        return (before + ' ' + after).replace(/\s+/g, ' ').trim();
    }

    function extractStoreFilterFromSearchQuery(rawQuery) {
        const rawTrim = String(rawQuery || '').trim();
        if (!rawTrim) return { hadMatch: false, storeKey: '', remainingQuery: '', matchedPhrase: '', viaPrefix: false };
        const upperTrim = rawTrim.toUpperCase();
        if (bySkuMap && bySkuMap.has(upperTrim)) {
            return { hadMatch: false, storeKey: '', remainingQuery: rawTrim, matchedPhrase: '', viaPrefix: false };
        }
        const candidates = getStoreAliasCandidateEntries();
        if (candidates.length === 0) {
            return { hadMatch: false, storeKey: '', remainingQuery: rawTrim, matchedPhrase: '', viaPrefix: false };
        }
        const tokens = tokenizeQueryWithSpans(rawTrim);
        if (tokens.length === 0) {
            return { hadMatch: false, storeKey: '', remainingQuery: rawTrim, matchedPhrase: '', viaPrefix: false };
        }

        // 1) Formas explícitas con prefijo (funcionan incluso para alias con colisión en catálogo):
        //    @playa, tienda:playa, sucursal:playa, en playa, en puerto cancun, tienda casa creata
        for (let t = 0; t < tokens.length; t++) {
            const rawLow = tokens[t].raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const inlineMatch = rawLow.match(/^(?:@|tienda:|sucursal:)(.+)$/);
            if (inlineMatch) {
                const restNorm = normSearch(inlineMatch[1]);
                for (let c = 0; c < candidates.length; c++) {
                    const cand = candidates[c];
                    if (cand.words.length === 1 && restNorm === cand.words[0]) {
                        return {
                            hadMatch: true,
                            storeKey: cand.locationKey,
                            remainingQuery: spliceQueryWithoutSpan(rawTrim, tokens[t].start, tokens[t].end),
                            matchedPhrase: tokens[t].raw,
                            viaPrefix: true
                        };
                    }
                    if (cand.words.length > 1 && restNorm === cand.words[0] && t + cand.words.length - 1 < tokens.length) {
                        let ok = true;
                        for (let w = 1; w < cand.words.length; w++) {
                            if (tokens[t + w].norm !== cand.words[w]) { ok = false; break; }
                        }
                        if (ok) {
                            const spanEnd = tokens[t + cand.words.length - 1].end;
                            return {
                                hadMatch: true,
                                storeKey: cand.locationKey,
                                remainingQuery: spliceQueryWithoutSpan(rawTrim, tokens[t].start, spanEnd),
                                matchedPhrase: rawTrim.slice(tokens[t].start, spanEnd),
                                viaPrefix: true
                            };
                        }
                    }
                }
            }
            const isPrefixWord = (tokens[t].norm === 'en' || tokens[t].norm === 'tienda' || tokens[t].norm === 'sucursal');
            if (isPrefixWord && t + 1 < tokens.length) {
                for (let c = 0; c < candidates.length; c++) {
                    const cand = candidates[c];
                    if (t + cand.words.length >= tokens.length) continue;
                    let ok = true;
                    for (let w = 0; w < cand.words.length; w++) {
                        if (tokens[t + 1 + w].norm !== cand.words[w]) { ok = false; break; }
                    }
                    if (ok) {
                        const spanEnd = tokens[t + cand.words.length].end;
                        return {
                            hadMatch: true,
                            storeKey: cand.locationKey,
                            remainingQuery: spliceQueryWithoutSpan(rawTrim, tokens[t].start, spanEnd),
                            matchedPhrase: rawTrim.slice(tokens[t].start, spanEnd),
                            viaPrefix: true
                        };
                    }
                }
            }
        }

        // 2) Alias sueltos (solo si NO chocan con un modelo/producto existente en el catálogo ni están en la blocklist genérica)
        for (let c = 0; c < candidates.length; c++) {
            const cand = candidates[c];
            if (_collidingStoreAliases.has(cand.alias)) continue;
            if (STORE_ALIAS_GENERIC_BLOCKLIST.has(cand.alias)) continue;
            const len = cand.words.length;
            for (let t = 0; t + len <= tokens.length; t++) {
                let ok = true;
                for (let w = 0; w < len; w++) {
                    if (tokens[t + w].norm !== cand.words[w]) { ok = false; break; }
                }
                if (ok) {
                    const spanEnd = tokens[t + len - 1].end;
                    return {
                        hadMatch: true,
                        storeKey: cand.locationKey,
                        remainingQuery: spliceQueryWithoutSpan(rawTrim, tokens[t].start, spanEnd),
                        matchedPhrase: rawTrim.slice(tokens[t].start, spanEnd),
                        viaPrefix: false
                    };
                }
            }
        }

        return { hadMatch: false, storeKey: '', remainingQuery: rawTrim, matchedPhrase: '', viaPrefix: false };
    }

    function stripStoreTokenFromSearchInputIfPresent() {
        const inp = document.getElementById('invSearchInput');
        if (!inp || !inp.value) return false;
        const parsed = extractStoreFilterFromSearchQuery(inp.value);
        if (!parsed.hadMatch) return false;
        inp.value = parsed.remainingQuery;
        activeSearchStoreKey = '';
        return true;
    }

    function syncStoreScopeForSessionChange() {
        const myChip = resolveAdvisorStoreChipInfo();
        const nextSig = myChip ? myChip.sig : 'NONE';
        if (nextSig === _lastSessionStoreChipSig) return;
        const prevSig = _lastSessionStoreChipSig;
        _lastSessionStoreChipSig = nextSig;
        _catBarStatsCache = null;

        if (activeStoreScope === 'MINE' && !myChip) {
            activeStoreScope = 'ALL';
            const inp = document.getElementById('invSearchInput');
            if (typeof applyFilter === 'function' && allGroups.length > 0) {
                applyFilter(inp ? inp.value : '', true);
                return;
            }
        } else if (activeStoreScope === 'MINE' && myChip && prevSig !== '__INIT__') {
            const inp = document.getElementById('invSearchInput');
            if (typeof applyFilter === 'function' && allGroups.length > 0) {
                applyFilter(inp ? inp.value : '', true);
                return;
            }
        }
        if (allGroups.length > 0) {
            renderCategoryBar();
            syncCatalogFilterGearUi();
        }
    }

    function getAvailableWarehousesForItems(itemsOrItem, scopeInfoOpt) {
        const list = Array.isArray(itemsOrItem) ? itemsOrItem : (itemsOrItem ? [itemsOrItem] : []);
        if (list.length === 0) return [];
        const scopeInfo = (scopeInfoOpt !== undefined) ? scopeInfoOpt : getEffectiveStoreScopeInfo();
        const allowedIdxSet = (scopeInfo && Array.isArray(scopeInfo.indices) && scopeInfo.indices.length > 0)
            ? new Set(scopeInfo.indices)
            : null;
        const sums = new Array(WAREHOUSES.length).fill(0);
        for (let i = 0; i < list.length; i++) {
            const it = list[i];
            if (!it || !Array.isArray(it.st)) continue;
            for (let w = 0; w < WAREHOUSES.length; w++) {
                if (allowedIdxSet && !allowedIdxSet.has(w)) continue;
                const q = Math.max(0, Math.round(Number(it.st[w]) || 0));
                if (q > 0) sums[w] += q;
            }
        }
        const phys = [];
        const lppt = [];
        for (let w = 0; w < WAREHOUSES.length; w++) {
            if (sums[w] <= 0) continue;
            const whName = WAREHOUSES[w];
            const isLppt = isLpptWarehouse(whName);
            const entry = {
                index: w,
                warehouse: whName,
                label: shortWarehouseCardLabel(whName),
                qty: sums[w],
                isLppt: isLppt
            };
            if (isLppt) lppt.push(entry);
            else phys.push(entry);
        }
        return phys.concat(lppt);
    }

    function buildCardAvailableStockInnerHtml(itemsOrItem) {
        const avail = getAvailableWarehousesForItems(itemsOrItem);
        if (avail.length === 0) return '';
        const parts = new Array(avail.length);
        for (let i = 0; i < avail.length; i++) {
            const e = avail[i];
            parts[i] = '<span class="inv-card-wh-pill' + (e.isLppt ? ' is-lppt' : '') + '">' +
                escapeHtml(e.label + ': ' + e.qty) +
                '</span>';
        }
        return parts.join('');
    }

    function buildCardPriceHtml(itemsOrItem) {
        const ps = getGroupPriceSummary(itemsOrItem);
        return '<div class="inv-card-price' + (ps.label ? '' : ' hidden') + '" data-card-price="1">' +
            escapeHtml(ps.label) +
            '</div>';
    }

    function buildCardAvailableStockHtml(itemsOrItem) {
        const inner = buildCardAvailableStockInnerHtml(itemsOrItem);
        return '<div class="inv-card-wh-list' + (inner ? '' : ' hidden') + '" data-card-wh-list="1">' +
            inner +
            '</div>';
    }

    let activeCatalogSort = 'DEFAULT';
    let activeAdvFinish = 'ALL';
    let activeAdvSize = 'ALL';
    let advFinishSearchText = '';
    let _advFacetCacheKey = '';
    let _advCachedFinishes = [];
    let _advCachedSizes = [];
    let _advModalBackdropBound = false;

    const CATALOG_SORT_LABELS = {
        'DEFAULT': 'Predeterminado',
        'AZ': 'De la A a la Z',
        'ZA': 'De la Z a la A',
        'PRICE_DESC': 'Mayor precio',
        'PRICE_ASC': 'Menor precio'
    };

    function hasNonCategoryAdvancedFiltersOrSort() {
        return activeCatalogSort !== 'DEFAULT' ||
            activeAdvFinish !== 'ALL' ||
            activeAdvSize !== 'ALL' ||
            activeStoreScope !== 'ALL' ||
            Boolean(activeSearchStoreKey);
    }

    function resetNonCategoryAdvancedStateVars() {
        activeCatalogSort = 'DEFAULT';
        activeAdvFinish = 'ALL';
        activeAdvSize = 'ALL';
        activeStoreScope = 'ALL';
        activeSearchStoreKey = '';
        advFinishSearchText = '';
        const fSearch = document.getElementById('invAdvFinishSearch');
        if (fSearch) fSearch.value = '';
    }

    function clearNonCategoryAdvancedFiltersAndSort() {
        stripStoreTokenFromSearchInputIfPresent();
        resetNonCategoryAdvancedStateVars();
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
    }

    function extractItemFinishTokens(it, grp) {
        if (!it) return [];
        const map = new Map();
        const addTok = (rawTxt) => {
            const cleaned = cleanFabricVariationName(rawTxt);
            if (!cleaned || cleaned === 'ESTANDAR' || cleaned === 'ESTÁNDAR' || cleaned.length < 2) return;
            const key = plainModelToken(cleaned);
            if (!key || key === 'ESTANDAR') return;
            if (!map.has(key)) map.set(key, { key: key, label: cleaned });
        };

        const fab = resolveItemFabricVariation(it, grp || null);
        if (fab && fab.key && fab.key !== 'ESTANDAR') {
            const fKey = plainModelToken(fab.key);
            if (fKey && !map.has(fKey)) map.set(fKey, { key: fKey, label: fab.label || fab.key });
        }
        if (cleanStr(it.ct)) addTok(it.ct);
        const mdClean = cleanFabricVariationName(it.md);
        const cmClean = cleanFabricVariationName(it.cm);
        if (mdClean && cmClean) {
            if (cmClean.indexOf(mdClean) === -1 && mdClean.indexOf(cmClean) === -1) {
                addTok(mdClean + ' ' + cmClean);
            }
        }
        if (mdClean) addTok(mdClean);
        if (cmClean) addTok(cmClean);
        return Array.from(map.values());
    }

    function extractItemSizeTokens(it) {
        if (!it) return [];
        const out = [];
        const seen = new Set();
        const bedSz = resolveItemBedSize(it);
        if (bedSz && bedSz.key && bedSz.key !== 'UNSPECIFIED') {
            const k = 'BED:' + bedSz.key;
            seen.add(k);
            out.push({ key: k, label: bedSz.label, kind: 'bed', rank: bedSz.rank || 50 });
        }
        const rawDim = cleanStr(it.m);
        if (rawDim) {
            const dimNorm = cleanStr(normalizeExtractedDimLive(rawDim) || rawDim).toUpperCase();
            if (dimNorm && dimNorm.length >= 2) {
                const k = 'DIM:' + dimNorm;
                if (!seen.has(k)) {
                    seen.add(k);
                    out.push({ key: k, label: dimNorm, kind: 'dim', rank: 100 });
                }
            }
        }
        return out;
    }

    function itemMatchesAdvancedFilters(it, grp) {
        if (!it) return false;
        if (activeAdvFinish && activeAdvFinish !== 'ALL') {
            const fToks = extractItemFinishTokens(it, grp);
            let hitF = false;
            for (let i = 0; i < fToks.length; i++) {
                if (fToks[i].key === activeAdvFinish) {
                    hitF = true;
                    break;
                }
            }
            if (!hitF) return false;
        }
        if (activeAdvSize && activeAdvSize !== 'ALL') {
            const sToks = extractItemSizeTokens(it);
            let hitS = false;
            for (let i = 0; i < sToks.length; i++) {
                if (sToks[i].key === activeAdvSize) {
                    hitS = true;
                    break;
                }
            }
            if (!hitS) return false;
        }
        return true;
    }

    function ensureCatalogAdvancedFacets() {
        const sig = String(allItems.length) + '::' + String(lastLiveSignature ? lastLiveSignature.length : 0) + '::' + String(activeCategory || 'ALL') + '::' + String(activeSubCategory || 'ALL');
        if (_advFacetCacheKey === sig && (_advCachedFinishes.length > 0 || _advCachedSizes.length > 0)) {
            return;
        }
        const finishMap = new Map();
        const sizeMap = new Map();
        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            if (!itemMatchesActiveFilter(it, activeCategory, activeSubCategory)) continue;
            const grp = it._groupKey ? groupsByKey.get(it._groupKey) : null;
            const fToks = extractItemFinishTokens(it, grp);
            for (let f = 0; f < fToks.length; f++) {
                const tok = fToks[f];
                const cur = finishMap.get(tok.key);
                if (cur) cur.count++;
                else finishMap.set(tok.key, { key: tok.key, label: tok.label, count: 1 });
            }
            const sToks = extractItemSizeTokens(it);
            for (let s = 0; s < sToks.length; s++) {
                const tok = sToks[s];
                const cur = sizeMap.get(tok.key);
                if (cur) cur.count++;
                else sizeMap.set(tok.key, { key: tok.key, label: tok.label, kind: tok.kind, rank: tok.rank, count: 1 });
            }
        }
        _advCachedFinishes = Array.from(finishMap.values()).sort((a, b) =>
            compareAlphaEs(a.label, b.label) || (b.count - a.count)
        );
        _advCachedSizes = Array.from(sizeMap.values()).sort((a, b) => {
            if (a.kind !== b.kind) return a.kind === 'bed' ? -1 : 1;
            if (a.kind === 'bed' && a.rank !== b.rank) return a.rank - b.rank;
            return compareAlphaEs(a.label, b.label);
        });
        _advFacetCacheKey = sig;
    }

    function getActiveFinishDisplayLabel() {
        if (!activeAdvFinish || activeAdvFinish === 'ALL') return '';
        ensureCatalogAdvancedFacets();
        for (let i = 0; i < _advCachedFinishes.length; i++) {
            if (_advCachedFinishes[i].key === activeAdvFinish) return _advCachedFinishes[i].label;
        }
        return activeAdvFinish;
    }

    function getActiveSizeDisplayLabel() {
        if (!activeAdvSize || activeAdvSize === 'ALL') return '';
        ensureCatalogAdvancedFacets();
        for (let i = 0; i < _advCachedSizes.length; i++) {
            if (_advCachedSizes[i].key === activeAdvSize) return _advCachedSizes[i].label;
        }
        return activeAdvSize.replace(/^(?:BED|DIM):/, '');
    }

    function populateCatalogFilterModalControls() {
        const modal = document.getElementById('catalogFilterModal');
        if (!modal) return;
        ensureCatalogAdvancedFacets();

        const sortWrap = document.getElementById('invAdvSortOptions');
        if (sortWrap) {
            sortWrap.querySelectorAll('[data-sort-val]').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-sort-val') === activeCatalogSort);
            });
        }

        const catSel = document.getElementById('invAdvFilterCat');
        if (catSel) {
            const catOpts = ['<option value="ALL">Todas las categorías</option>'];
            MAIN_CATEGORY_ORDER.forEach(c => {
                catOpts.push('<option value="' + escapeHtml(c) + '"' + (activeCategory === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>');
            });
            AVAILABILITY_FILTERS.forEach(af => {
                catOpts.push('<option value="' + escapeHtml(af.key) + '"' + (activeCategory === af.key ? ' selected' : '') + '>' + escapeHtml(af.label) + '</option>');
            });
            catSel.innerHTML = catOpts.join('');
            catSel.value = activeCategory || 'ALL';
        }

        const subWrap = document.getElementById('invAdvSubCatWrap');
        const subSel = document.getElementById('invAdvFilterSubCat');
        if (subWrap && subSel) {
            if (SUBCATEGORIES_BY_MAIN[activeCategory]) {
                const subOpts = ['<option value="ALL">Todo ' + escapeHtml(activeCategory) + '</option>'];
                SUBCATEGORIES_BY_MAIN[activeCategory].forEach(sc => {
                    subOpts.push('<option value="' + escapeHtml(sc) + '"' + (activeSubCategory === sc ? ' selected' : '') + '>' + escapeHtml(sc) + '</option>');
                });
                subSel.innerHTML = subOpts.join('');
                subSel.value = activeSubCategory || 'ALL';
                subWrap.classList.remove('hidden');
            } else if (activeCategory === 'STOCK') {
                const subOpts = ['<option value="ALL">Todo STOCK</option>'];
                MAIN_CATEGORY_ORDER.forEach(mc => {
                    subOpts.push('<option value="' + escapeHtml(mc) + '"' + (activeSubCategory === mc ? ' selected' : '') + '>' + escapeHtml(mc) + '</option>');
                });
                subSel.innerHTML = subOpts.join('');
                subSel.value = activeSubCategory || 'ALL';
                subWrap.classList.remove('hidden');
            } else if (activeCategory === 'LPPT') {
                const subOpts = ['<option value="ALL">Todo LPPT</option>'];
                LPPT_DAY_RANGES.forEach(r => {
                    subOpts.push('<option value="' + escapeHtml(r.key) + '"' + (activeSubCategory === r.key ? ' selected' : '') + '>' + escapeHtml(r.label + ' días') + '</option>');
                });
                subSel.innerHTML = subOpts.join('');
                subSel.value = activeSubCategory || 'ALL';
                subWrap.classList.remove('hidden');
            } else {
                subSel.innerHTML = '<option value="ALL">Todas las subcategorías</option>';
                subWrap.classList.add('hidden');
            }
        }

        const finSel = document.getElementById('invAdvFilterFinish');
        if (finSel) {
            const qNorm = plainModelToken(advFinishSearchText || '');
            const finOpts = ['<option value="ALL">Todos los colores / telas / acabados</option>'];
            let sawSelected = activeAdvFinish === 'ALL';
            for (let i = 0; i < _advCachedFinishes.length; i++) {
                const f = _advCachedFinishes[i];
                const isSel = f.key === activeAdvFinish;
                if (qNorm && !isSel && plainModelToken(f.label).indexOf(qNorm) === -1) continue;
                if (isSel) sawSelected = true;
                finOpts.push('<option value="' + escapeHtml(f.key) + '"' + (isSel ? ' selected' : '') + '>' + escapeHtml(f.label + ' (' + f.count + ')') + '</option>');
            }
            if (!sawSelected && activeAdvFinish && activeAdvFinish !== 'ALL') {
                finOpts.push('<option value="' + escapeHtml(activeAdvFinish) + '" selected>' + escapeHtml(activeAdvFinish) + '</option>');
            }
            finSel.innerHTML = finOpts.join('');
            finSel.value = activeAdvFinish || 'ALL';
        }

        const szSel = document.getElementById('invAdvFilterSize');
        if (szSel) {
            const bedOpts = [];
            const dimOpts = [];
            let sawSz = activeAdvSize === 'ALL';
            for (let i = 0; i < _advCachedSizes.length; i++) {
                const s = _advCachedSizes[i];
                const isSel = s.key === activeAdvSize;
                if (isSel) sawSz = true;
                const optHtml = '<option value="' + escapeHtml(s.key) + '"' + (isSel ? ' selected' : '') + '>' + escapeHtml(s.label + ' (' + s.count + ')') + '</option>';
                if (s.kind === 'bed') bedOpts.push(optHtml);
                else dimOpts.push(optHtml);
            }
            const szParts = ['<option value="ALL">Todos los tamaños</option>'];
            if (bedOpts.length > 0) szParts.push('<optgroup label="Tamaños">' + bedOpts.join('') + '</optgroup>');
            if (dimOpts.length > 0) szParts.push('<optgroup label="Medidas (cm)">' + dimOpts.join('') + '</optgroup>');
            if (!sawSz && activeAdvSize && activeAdvSize !== 'ALL') {
                szParts.push('<option value="' + escapeHtml(activeAdvSize) + '" selected>' + escapeHtml(getActiveSizeDisplayLabel()) + '</option>');
            }
            szSel.innerHTML = szParts.join('');
            szSel.value = activeAdvSize || 'ALL';
        }

        const storeSel = document.getElementById('invAdvFilterStore');
        if (storeSel) {
            const myChip = resolveAdvisorStoreChipInfo();
            const whLocs = getWarehouseLocationsList();
            const countGroupsForScope = (scopeIndices) => {
                if (!Array.isArray(scopeIndices) || scopeIndices.length === 0) return 0;
                const fakeScope = { indices: scopeIndices };
                let cnt = 0;
                for (let g = 0; g < allGroups.length; g++) {
                    const grp = allGroups[g];
                    if (!grp || !Array.isArray(grp.items)) continue;
                    for (let j = 0; j < grp.items.length; j++) {
                        const it = grp.items[j];
                        if (itemMatchesActiveFilter(it, activeCategory, activeSubCategory) && itemMatchesStoreScope(it, fakeScope)) {
                            cnt++;
                            break;
                        }
                    }
                }
                return cnt;
            };
            const effScope = getEffectiveStoreScopeInfo();
            const selectedVal = activeSearchStoreKey
                ? ('WH:' + activeSearchStoreKey)
                : (activeStoreScope || 'ALL');
            const storeOpts = ['<option value="ALL"' + (selectedVal === 'ALL' ? ' selected' : '') + '>Todas las tiendas</option>'];
            if (myChip) {
                const mineCnt = countGroupsForScope(myChip.indices);
                storeOpts.push('<option value="MINE"' + (selectedVal === 'MINE' ? ' selected' : '') + '>' + escapeHtml('Mi tienda: ' + myChip.displayLabel + ' (' + mineCnt + ')') + '</option>');
            }
            for (let i = 0; i < whLocs.length; i++) {
                const loc = whLocs[i];
                const locVal = 'WH:' + loc.key;
                const locCnt = countGroupsForScope(loc.indices);
                storeOpts.push('<option value="' + escapeHtml(locVal) + '"' + (selectedVal === locVal ? ' selected' : '') + '>' + escapeHtml(loc.label + ' (' + locCnt + ')') + '</option>');
            }
            storeSel.innerHTML = storeOpts.join('');
            storeSel.value = effScope ? effScope.scopeValue : 'ALL';
        }

        const applyTxt = document.getElementById('btnAdvFilterApplyText');
        if (applyTxt) {
            const total = Array.isArray(filteredGroups) ? filteredGroups.length : 0;
            applyTxt.textContent = 'Ver ' + total + (total === 1 ? ' producto' : ' productos');
        }
    }

    function syncCatalogFilterGearUi() {
        const effStore = getEffectiveStoreScopeInfo();
        let activeCount = 0;
        if (activeCatalogSort !== 'DEFAULT') activeCount++;
        if (effStore) activeCount++;
        if (activeAdvFinish && activeAdvFinish !== 'ALL') activeCount++;
        if (activeAdvSize && activeAdvSize !== 'ALL') activeCount++;

        const gearBtn = document.getElementById('invFilterGearBtn');
        if (gearBtn) gearBtn.classList.toggle('is-active', activeCount > 0);
        const gearBadge = document.getElementById('invFilterGearBadge');
        if (gearBadge) {
            gearBadge.textContent = String(activeCount);
            gearBadge.classList.toggle('hidden', activeCount <= 0);
        }

        const bar = document.getElementById('invActiveAdvFiltersBar');
        if (bar) {
            const chips = [];
            if (effStore) {
                chips.push('<button type="button" class="inv-adv-chip inv-adv-chip-store" onclick="clearCatalogStoreFilter()" title="Quitar filtro de tienda">Tienda: ' + escapeHtml(effStore.displayLabel) + ' <span aria-hidden="true">✕</span></button>');
            }
            if (activeCatalogSort !== 'DEFAULT') {
                chips.push('<button type="button" class="inv-adv-chip" onclick="setCatalogSortMode(\'DEFAULT\')" title="Quitar orden">Orden: ' + escapeHtml(CATALOG_SORT_LABELS[activeCatalogSort] || activeCatalogSort) + ' <span aria-hidden="true">✕</span></button>');
            }
            if (activeAdvFinish && activeAdvFinish !== 'ALL') {
                chips.push('<button type="button" class="inv-adv-chip" onclick="setCatalogAdvFinish(\'ALL\')" title="Quitar filtro de acabado">Acabado: ' + escapeHtml(getActiveFinishDisplayLabel()) + ' <span aria-hidden="true">✕</span></button>');
            }
            if (activeAdvSize && activeAdvSize !== 'ALL') {
                chips.push('<button type="button" class="inv-adv-chip" onclick="setCatalogAdvSize(\'ALL\')" title="Quitar filtro de tamaño">Tamaño: ' + escapeHtml(getActiveSizeDisplayLabel()) + ' <span aria-hidden="true">✕</span></button>');
            }
            if (chips.length > 0) {
                chips.push('<button type="button" class="inv-adv-chip inv-adv-chip-clear" onclick="resetCatalogAdvancedFilters()">Limpiar todo</button>');
                bar.innerHTML = chips.join('');
                bar.classList.remove('hidden');
            } else {
                bar.innerHTML = '';
                bar.classList.add('hidden');
            }
        }

        const modal = document.getElementById('catalogFilterModal');
        if (modal && modal.classList.contains('open')) {
            populateCatalogFilterModalControls();
        }
    }

    window.openCatalogFilterModal = function () {
        const modal = document.getElementById('catalogFilterModal');
        if (!modal) return;
        if (!_advModalBackdropBound) {
            _advModalBackdropBound = true;
            modal.addEventListener('click', function (ev) {
                if (ev.target === modal) window.closeCatalogFilterModal();
            });
        }
        populateCatalogFilterModalControls();
        modal.classList.add('open');
        notifyInvBackStatePush('catalog_filter_modal');
    };

    window.closeCatalogFilterModal = function () {
        const modal = document.getElementById('catalogFilterModal');
        if (modal) modal.classList.remove('open');
    };

    window.setCatalogSortMode = function (mode) {
        const next = (mode && CATALOG_SORT_LABELS[mode]) ? mode : 'DEFAULT';
        activeCatalogSort = next;
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeCatalogSort !== 'DEFAULT') notifyInvBackStatePush('inv_adv_filters');
    };

    window.toggleMyStoreScopeFilter = function () {
        const myChip = resolveAdvisorStoreChipInfo();
        if (!myChip) return;
        const wasMineActive = (activeStoreScope === 'MINE' && !activeSearchStoreKey);
        stripStoreTokenFromSearchInputIfPresent();
        activeStoreScope = wasMineActive ? 'ALL' : 'MINE';
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeStoreScope !== 'ALL') notifyInvBackStatePush('inv_adv_filters');
    };

    window.setCatalogAdvStore = function (val) {
        const cleanVal = cleanStr(val) || 'ALL';
        stripStoreTokenFromSearchInputIfPresent();
        if (cleanVal === 'MINE') {
            activeStoreScope = resolveAdvisorStoreChipInfo() ? 'MINE' : 'ALL';
        } else if (cleanVal.indexOf('WH:') === 0) {
            const locKey = cleanVal.slice(3);
            activeStoreScope = getWarehouseLocationEntry(locKey) ? ('WH:' + locKey) : 'ALL';
        } else {
            activeStoreScope = 'ALL';
        }
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeStoreScope !== 'ALL') notifyInvBackStatePush('inv_adv_filters');
    };

    window.clearCatalogStoreFilter = function () {
        stripStoreTokenFromSearchInputIfPresent();
        activeStoreScope = 'ALL';
        activeSearchStoreKey = '';
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
    };

    const CATEGORY_ALIASES = {
        'RECAMARAS': 'RECÁMARAS',
        'COMPLEMENTOS': 'COMPLEMENTOS Y OFICINA',
        'OFICINA': 'COMPLEMENTOS Y OFICINA',
        'AUXILIARES': 'COMPLEMENTOS Y OFICINA',
        'TEXTILES': 'TEXTILES Y TAPETES',
        'TAPETES Y TEXTILES': 'TEXTILES Y TAPETES',
        'COJINES Y TEXTILES': 'TEXTILES Y TAPETES',
        'COJINES DECORATIVOS': 'TEXTILES Y TAPETES',
        'BLANCOS': 'TEXTILES Y TAPETES',
        'TELAS': 'TEXTILES Y TAPETES',
        'ESPEJOS Y ACCESORIOS': 'DECORACIÓN Y ACCESORIOS',
        'DECORACION Y ACCESORIOS': 'DECORACIÓN Y ACCESORIOS',
        'DECORACION': 'DECORACIÓN Y ACCESORIOS',
        'ACCESORIOS': 'DECORACIÓN Y ACCESORIOS',
        'ILUMINACION': 'DECORACIÓN Y ACCESORIOS',
        'ALFOMBRAS': 'TAPETES',
        'TAPETE': 'TAPETES',
        'COJINES': 'COJINES Y FUNDAS',
        'COJINES & TEXTILES': 'COJINES Y FUNDAS',
        'FUNDAS': 'COJINES Y FUNDAS',
        'FLOREROS': 'FLOREROS Y JARRONES',
        'JARRONES': 'FLOREROS Y JARRONES',
        'PLANTAS': 'PLANTAS Y MACETAS',
        'MACETAS': 'PLANTAS Y MACETAS',
        'LAMPARAS': 'LÁMPARAS',
        'CAMAS': 'CAMAS Y SETS',
        'BASES': 'BASES DE CAMA',
        'COMODAS Y TOCADORES': 'CÓMODAS Y TOCADORES',
        'SOFAS & LOVESEATS': 'SOFÁS & LOVESEATS',
        'FUTONES & SOFA CAMAS': 'SOFÁ CAMAS & FUTONES',
        'MESAS': 'MESAS DE COMEDOR',
        'SILLAS': 'SILLAS DE COMEDOR',
        'CREDENZAS': 'CREDENZAS Y CONSOLAS',
        'ESCRITORIOS': 'ESCRITORIOS Y OFICINA',
        'CUADROS': 'CUADROS Y PARED'
    };

    function normalizeSavedCategoryFilter(rawMain, rawSub) {
        const normKey = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
        let mainOut = cleanStr(rawMain) || 'ALL';
        let subOut = cleanStr(rawSub) || 'ALL';
        const specialMains = new Set(['ALL', 'STOCK', 'LPPT', 'LPPT_STOCK']);
        const validMains = new Set(MAIN_CATEGORY_ORDER);

        if (!specialMains.has(mainOut) && !validMains.has(mainOut)) {
            const mk = normKey(mainOut);
            if (CATEGORY_ALIASES[mk] && validMains.has(CATEGORY_ALIASES[mk])) {
                mainOut = CATEGORY_ALIASES[mk];
            } else if (CATEGORY_ALIASES[mk] && MAIN_OF_SUB[CATEGORY_ALIASES[mk]]) {
                if (subOut === 'ALL') subOut = CATEGORY_ALIASES[mk];
                mainOut = MAIN_OF_SUB[CATEGORY_ALIASES[mk]];
            } else if (MAIN_OF_SUB[mainOut]) {
                if (subOut === 'ALL') subOut = mainOut;
                mainOut = MAIN_OF_SUB[mainOut];
            } else {
                mainOut = 'ALL';
            }
        }

        if (subOut !== 'ALL') {
            if (mainOut === 'STOCK') {
                if (!validMains.has(subOut)) {
                    const sk = normKey(subOut);
                    subOut = (CATEGORY_ALIASES[sk] && validMains.has(CATEGORY_ALIASES[sk])) ? CATEGORY_ALIASES[sk] : 'ALL';
                }
            } else if (mainOut !== 'LPPT') {
                const sk = normKey(subOut);
                if (!MAIN_OF_SUB[subOut] && subOut !== 'OTROS') {
                    const aliasedSub = CATEGORY_ALIASES[sk] || (typeof resolveManualSubcategoryOverride === 'function' ? resolveManualSubcategoryOverride(subOut) : '');
                    subOut = (aliasedSub && (MAIN_OF_SUB[aliasedSub] || aliasedSub === 'OTROS')) ? aliasedSub : 'ALL';
                }
                if (subOut !== 'ALL' && MAIN_OF_SUB[subOut] && validMains.has(mainOut) && MAIN_OF_SUB[subOut] !== mainOut) {
                    mainOut = MAIN_OF_SUB[subOut];
                }
            }
        }
        return { category: mainOut, subCategory: subOut };
    }
    window.__creataNormalizeSavedCategoryFilter = normalizeSavedCategoryFilter;

    window.setCatalogAdvCategory = function (cat) {
        const norm = normalizeSavedCategoryFilter(cat || 'ALL', 'ALL');
        activeCategory = norm.category;
        activeSubCategory = norm.subCategory;
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeCategory !== 'ALL') notifyInvBackStatePush('inv_category');
    };

    window.setCatalogAdvSubCategory = function (sub) {
        const norm = normalizeSavedCategoryFilter(activeCategory, sub || 'ALL');
        activeCategory = norm.category;
        activeSubCategory = norm.subCategory;
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeSubCategory !== 'ALL') notifyInvBackStatePush('inv_subcategory');
    };

    window.filterCatalogAdvFinishOptions = function (txt) {
        advFinishSearchText = String(txt || '');
        populateCatalogFilterModalControls();
    };

    window.setCatalogAdvFinish = function (val) {
        activeAdvFinish = cleanStr(val) || 'ALL';
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeAdvFinish !== 'ALL') notifyInvBackStatePush('inv_adv_filters');
    };

    window.setCatalogAdvSize = function (val) {
        activeAdvSize = cleanStr(val) || 'ALL';
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeAdvSize !== 'ALL') notifyInvBackStatePush('inv_adv_filters');
    };

    window.resetCatalogAdvancedFilters = function () {
        stripStoreTokenFromSearchInputIfPresent();
        resetNonCategoryAdvancedStateVars();
        activeCategory = 'ALL';
        activeSubCategory = 'ALL';
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
    };

    // ------------------------------------------------------------------------
    // FILTRADO: EN TODOS AGRUPADO POR TIPO + MODELO; EN CATEGORÍAS SEPARADO PIEZA POR PIEZA
    // EXCEPTO CAMAS, BASES Y CABECERAS (POR TAMAÑO) QUE SE MANTIENEN AGRUPADAS EN RECÁMARAS
    // (BOTÓN STOCK: PIEZAS CON MAYOR CANTIDAD FÍSICA SIN CONTAR LPPT)
    // ------------------------------------------------------------------------
    let lastRenderedCardKeys = [];
    let _filterRafId = 0;
    let _pendingFilterArgs = null;
    let _moreItemsRafId = 0;
    let _pendingMoreBatchSize = 0;

    function cancelScheduledFilterAndMoreRenders() {
        if (_filterRafId) {
            if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(_filterRafId);
            } else {
                clearTimeout(_filterRafId);
            }
            _filterRafId = 0;
            _pendingFilterArgs = null;
        }
        if (_moreItemsRafId) {
            if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(_moreItemsRafId);
            } else {
                clearTimeout(_moreItemsRafId);
            }
            _moreItemsRafId = 0;
            _pendingMoreBatchSize = 0;
        }
    }

    function scheduleApplyFilter(query, preserveCount, explicitMinCount) {
        _pendingFilterArgs = [query, preserveCount, explicitMinCount];
        if (_filterRafId) return;
        const flush = function () {
            _filterRafId = 0;
            const args = _pendingFilterArgs;
            _pendingFilterArgs = null;
            if (args) applyFilter(args[0], args[1], args[2]);
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            _filterRafId = window.requestAnimationFrame(flush);
        } else {
            _filterRafId = setTimeout(flush, 16);
        }
    }
    window.scheduleApplyFilter = scheduleApplyFilter;

    function applyFilter(query, preserveCount, explicitMinCount) {
        cancelScheduledFilterAndMoreRenders();
        const rawTrim = String(query || '').trim();
        const clearBtn = document.getElementById('invClearBtn');
        if (clearBtn) {
            clearBtn.style.display = '';
            clearBtn.classList.toggle('hidden', !rawTrim);
        }

        const parsedStoreSearch = extractStoreFilterFromSearchQuery(rawTrim);
        activeSearchStoreKey = parsedStoreSearch.hadMatch ? parsedStoreSearch.storeKey : '';
        const effectiveQuery = parsedStoreSearch.hadMatch ? parsedStoreSearch.remainingQuery : rawTrim;
        const effectiveStoreScope = getEffectiveStoreScopeInfo();

        isMainCoverActive = (!effectiveQuery && activeCategory === 'ALL' && !hasNonCategoryAdvancedFiltersOrSort());
        activeFilteredGroupsByKey.clear();

        const exactSkuUpper = effectiveQuery ? effectiveQuery.toUpperCase() : '';
        const exactHitItem = exactSkuUpper ? bySkuMap.get(exactSkuUpper) : null;
        const isExactSkuHit = !!(exactHitItem && isQuotableItem(exactHitItem));
        const scoreByKey = new Map();
        const isMainCatSeparated = !!SUBCATEGORIES_BY_MAIN[activeCategory];

        if (activeCategory === 'ALL') {
            if (!effectiveQuery) {
                filteredGroups = getMainCoverGroups().slice();
            } else if (exactHitItem && !isQuotableItem(exactHitItem)) {
                filteredGroups = [];
            } else if (isExactSkuHit && singleBySkuMap.has(exactSkuUpper)) {
                filteredGroups = [singleBySkuMap.get(exactSkuUpper)];
            } else {
                const searchedGroups = searchGroupCollection(allGroups, effectiveQuery, scoreByKey);
                const nextFiltered = [];
                for (let i = 0; i < searchedGroups.length; i++) {
                    const grp = searchedGroups[i];
                    const matchedItems = filterItemsMatchingSearchIfSubset(grp.items, effectiveQuery);
                    const viewGrp = buildFilteredGroupView(grp, matchedItems, effectiveStoreScope);
                    if (viewGrp) {
                        activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                        nextFiltered.push(viewGrp);
                    }
                }
                filteredGroups = nextFiltered;
            }
        } else if (isMainCatSeparated) {
            const subList = SUBCATEGORIES_BY_MAIN[activeCategory] || [];
            const isAllRecamarasGrouped = (activeCategory === 'RECÁMARAS' && activeSubCategory === 'ALL');
            const isRecamarasColorSplitSub = (activeCategory === 'RECÁMARAS' && (activeSubCategory === 'CAMAS Y SETS' || activeSubCategory === 'CABECERAS'));
            const isExplicitGroupedSub = activeSubCategory !== 'ALL' && GROUPED_SUBCATEGORIES.has(activeSubCategory);
            const hasAnyGroupedSub = activeSubCategory === 'ALL' && subList.some(sub => GROUPED_SUBCATEGORIES.has(sub));

            if (exactHitItem && !isQuotableItem(exactHitItem)) {
                filteredGroups = [];
            } else if (isExactSkuHit && singleBySkuMap.has(exactSkuUpper)) {
                filteredGroups = [singleBySkuMap.get(exactSkuUpper)];
            } else if (isAllRecamarasGrouped || isExplicitGroupedSub || hasAnyGroupedSub) {
                const catPool = [];
                for (let i = 0; i < allGroups.length; i++) {
                    const grp = allGroups[i];
                    const matchedItems = grp.items.filter(it =>
                        itemMatchesActiveFilter(it, activeCategory, activeSubCategory) &&
                        (isAllRecamarasGrouped || isExplicitGroupedSub || GROUPED_SUBCATEGORIES.has(it._cat))
                    );
                    if (matchedItems.length > 0) {
                        if (isRecamarasColorSplitSub) {
                            const byColor = new Map();
                            for (let c = 0; c < matchedItems.length; c++) {
                                const itC = matchedItems[c];
                                const colInfo = resolveItemBedColorOrFinish(itC, grp);
                                const cKey = (colInfo && colInfo.key) || 'ESTANDAR';
                                if (!byColor.has(cKey)) {
                                    byColor.set(cKey, { key: cKey, label: (colInfo && colInfo.label) || '', items: [] });
                                }
                                byColor.get(cKey).items.push(itC);
                            }
                            const multiCols = byColor.size > 1;
                            byColor.forEach((bucket) => {
                                const viewGrp = buildFilteredGroupView(grp, bucket.items, effectiveStoreScope);
                                if (viewGrp) {
                                    if (multiCols) {
                                        viewGrp.key = grp.key + '::COL::' + bucket.key;
                                        const baseTitle = viewGrp.displayTitle || viewGrp.title;
                                        if (bucket.label && baseTitle.toUpperCase().indexOf(bucket.label.toUpperCase()) === -1) {
                                            viewGrp.displayTitle = baseTitle + ' · ' + bucket.label;
                                        }
                                    }
                                    activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                                    catPool.push(viewGrp);
                                }
                            });
                        } else {
                            const viewGrp = buildFilteredGroupView(grp, matchedItems, effectiveStoreScope);
                            if (viewGrp) {
                                activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                                catPool.push(viewGrp);
                            }
                        }
                    }
                }
                if (hasAnyGroupedSub && !isAllRecamarasGrouped) {
                    for (let i = 0; i < allSingleGroups.length; i++) {
                        const sg = allSingleGroups[i];
                        const it0 = sg.items[0];
                        if (itemMatchesActiveFilter(it0, activeCategory, activeSubCategory) && !GROUPED_SUBCATEGORIES.has(it0._cat)) {
                            catPool.push(sg);
                        }
                    }
                }
                if (!effectiveQuery) {
                    filteredGroups = catPool;
                } else {
                    const searchedPool = searchGroupCollection(catPool, effectiveQuery, scoreByKey);
                    const nextFiltered = [];
                    for (let i = 0; i < searchedPool.length; i++) {
                        const grp = searchedPool[i];
                        if (grp.items.length > 1) {
                            const matchedItems = filterItemsMatchingSearchIfSubset(grp.items, effectiveQuery);
                            const viewGrp = buildFilteredGroupView(grp, matchedItems, effectiveStoreScope);
                            if (viewGrp) {
                                activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                                nextFiltered.push(viewGrp);
                            }
                        } else {
                            nextFiltered.push(grp);
                        }
                    }
                    filteredGroups = nextFiltered;
                }
            } else if (!effectiveQuery) {
                filteredGroups = allSingleGroups.filter(grp =>
                    itemMatchesActiveFilter(grp.items[0], activeCategory, activeSubCategory)
                );
            } else {
                const catSingles = allSingleGroups.filter(grp =>
                    itemMatchesActiveFilter(grp.items[0], activeCategory, activeSubCategory)
                );
                filteredGroups = searchGroupCollection(catSingles, effectiveQuery, scoreByKey);
            }
        } else {
            let baseGroups = [];
            if (!effectiveQuery) {
                baseGroups = allGroups;
            } else if (exactHitItem && !isQuotableItem(exactHitItem)) {
                baseGroups = [];
            } else if (isExactSkuHit && singleBySkuMap.has(exactSkuUpper)) {
                baseGroups = [singleBySkuMap.get(exactSkuUpper)];
            } else if (isExactSkuHit && groupsByKey.has(exactHitItem._groupKey)) {
                baseGroups = [groupsByKey.get(exactHitItem._groupKey)];
            } else {
                baseGroups = searchGroupCollection(allGroups, effectiveQuery, scoreByKey);
            }

            if (!isExactSkuHit) {
                const nextFiltered = [];
                if (activeCategory === 'STOCK') {
                    // Desglose por pieza individual con existencia física en Bodega/Piso (sin contar LPPT)
                    for (let i = 0; i < baseGroups.length; i++) {
                        const grp = baseGroups[i];
                        let matchedItems = grp.items.filter(it => itemMatchesActiveFilter(it, 'STOCK', activeSubCategory));
                        if (matchedItems.length > 0) {
                            matchedItems = filterItemsMatchingSearchIfSubset(matchedItems, effectiveQuery);
                            const parentScore = scoreByKey.get(grp.key);
                            for (let j = 0; j < matchedItems.length; j++) {
                                const pieceView = buildSinglePieceStockView(grp, matchedItems[j], effectiveStoreScope);
                                if (pieceView) {
                                    if (parentScore) scoreByKey.set(pieceView.key, parentScore);
                                    nextFiltered.push(pieceView);
                                }
                            }
                        }
                    }
                } else {
                    for (let i = 0; i < baseGroups.length; i++) {
                        const grp = baseGroups[i];
                        let matchedItems = grp.items.filter(it => itemMatchesActiveFilter(it, activeCategory, activeSubCategory));
                        if (matchedItems.length > 0) {
                            if (effectiveQuery) {
                                matchedItems = filterItemsMatchingSearchIfSubset(matchedItems, effectiveQuery);
                            }
                            const viewGrp = buildFilteredGroupView(grp, matchedItems, effectiveStoreScope);
                            if (viewGrp) {
                                activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                                nextFiltered.push(viewGrp);
                            }
                        }
                    }
                }
                filteredGroups = nextFiltered;
            } else {
                filteredGroups = baseGroups.slice();
            }
        }

        // Aplicar filtro de tienda/bodega (excluyendo LPPT) + filtros adicionales del engranaje
        const hasStoreFilter = Boolean(effectiveStoreScope);
        const hasLegacyAdvFilter = Boolean((activeAdvFinish && activeAdvFinish !== 'ALL') || (activeAdvSize && activeAdvSize !== 'ALL'));
        if (hasStoreFilter || hasLegacyAdvFilter) {
            const advNext = [];
            for (let i = 0; i < filteredGroups.length; i++) {
                const grp = filteredGroups[i];
                const matched = grp.items.filter(it =>
                    (!hasStoreFilter || itemMatchesStoreScope(it, effectiveStoreScope)) &&
                    (!hasLegacyAdvFilter || itemMatchesAdvancedFilters(it, grp))
                );
                if (matched.length === 0) continue;
                const viewGrp = buildFilteredGroupView(grp, matched, effectiveStoreScope);
                if (viewGrp) {
                    if (viewGrp !== grp) activeFilteredGroupsByKey.set(viewGrp.key, viewGrp);
                    advNext.push(viewGrp);
                }
            }
            filteredGroups = advNext;
        }

        // Ordenamiento explícito del engranaje o jerarquía comercial estándar
        if (activeCatalogSort === 'AZ') {
            filteredGroups.sort((a, b) =>
                compareAlphaEs(a.displayTitle || a.title, b.displayTitle || b.title) ||
                String(a.key || '').localeCompare(String(b.key || ''))
            );
        } else if (activeCatalogSort === 'ZA') {
            filteredGroups.sort((a, b) =>
                compareAlphaEs(b.displayTitle || b.title, a.displayTitle || a.title) ||
                String(b.key || '').localeCompare(String(a.key || ''))
            );
        } else if (activeCatalogSort === 'PRICE_DESC') {
            filteredGroups.sort((a, b) => {
                const pa = getGroupPriceSummary(a.items).max;
                const pb = getGroupPriceSummary(b.items).max;
                if ((pa > 0) !== (pb > 0)) return pb > 0 ? 1 : -1;
                if (Math.abs(pb - pa) >= 0.01) return pb - pa;
                return compareAlphaEs(a.displayTitle || a.title, b.displayTitle || b.title) ||
                    String(a.key || '').localeCompare(String(b.key || ''));
            });
        } else if (activeCatalogSort === 'PRICE_ASC') {
            filteredGroups.sort((a, b) => {
                const pa = getGroupPriceSummary(a.items).min;
                const pb = getGroupPriceSummary(b.items).min;
                if ((pa > 0) !== (pb > 0)) return pb > 0 ? 1 : -1;
                if (Math.abs(pa - pb) >= 0.01) return pa - pb;
                return compareAlphaEs(a.displayTitle || a.title, b.displayTitle || b.title) ||
                    String(a.key || '').localeCompare(String(b.key || ''));
            });
        } else if (activeCategory === 'STOCK' && !isExactSkuHit) {
            if (effectiveQuery && scoreByKey.size > 0) {
                filteredGroups.sort((a, b) => {
                    const sa = scoreByKey.get(a.key) || { matched: 0, score: 0 };
                    const sb = scoreByKey.get(b.key) || { matched: 0, score: 0 };
                    const tierA = sa.score >= 12 ? 2 : 1;
                    const tierB = sb.score >= 12 ? 2 : 1;
                    return (sb.matched - sa.matched) ||
                        (tierB - tierA) ||
                        ((Number(b.totalStock) || 0) - (Number(a.totalStock) || 0)) ||
                        compareAlphaEs(a.displayTitle || a.title, b.displayTitle || b.title) ||
                        String(a.key || '').localeCompare(String(b.key || ''));
                });
            } else {
                filteredGroups.sort((a, b) =>
                    ((Number(b.totalStock) || 0) - (Number(a.totalStock) || 0)) ||
                    compareAlphaEs(a.displayTitle || a.title, b.displayTitle || b.title) ||
                    String(a.key || '').localeCompare(String(b.key || ''))
                );
            }
        } else if (effectiveQuery && !isExactSkuHit && scoreByKey.size > 0) {
            filteredGroups.sort((a, b) => {
                const sa = scoreByKey.get(a.key) || { matched: 0, score: 0 };
                const sb = scoreByKey.get(b.key) || { matched: 0, score: 0 };
                const tierA = sa.score >= 12 ? 2 : 1;
                const tierB = sb.score >= 12 ? 2 : 1;
                return (sb.matched - sa.matched) ||
                    (tierB - tierA) ||
                    compareCommercialGroupOrder(a, b);
            });
        } else {
            filteredGroups.sort(compareCommercialGroupOrder);
        }

        renderCategoryBar();
        syncCatalogFilterGearUi();

        const initialCap = getAdaptivePageSize();
        const minWanted = (typeof explicitMinCount === 'number' && explicitMinCount > 0)
            ? Math.max(initialCap, explicitMinCount)
            : initialCap;
        const targetInitial = preserveCount ? Math.max(minWanted, renderedCount) : minWanted;
        const container = document.getElementById('invListContainer');

        // Actualización in-place sin recargar fotos sin cambios, refrescando .inv-thumb cuando cambia o llega una foto nueva
        if (preserveCount && container && filteredGroups.length > 0) {
            const nextCount = Math.min(filteredGroups.length, targetInitial);
            if (nextCount === lastRenderedCardKeys.length && nextCount > 0) {
                let sameKeys = true;
                for (let i = 0; i < nextCount; i++) {
                    if (String(filteredGroups[i].key || '') !== lastRenderedCardKeys[i]) {
                        sameKeys = false;
                        break;
                    }
                }
                if (sameKeys) {
                    const cards = container.children;
                    if (cards && cards.length === nextCount) {
                        const eagerCount = getAboveFoldEagerCount();
                        let patchedAnyThumb = false;
                        for (let i = 0; i < nextCount; i++) {
                            const grp = filteredGroups[i];
                            const cardEl = cards[i];
                            const titleEl = cardEl.querySelector('[data-card-title]');
                            const subEl = cardEl.querySelector('[data-card-sub]');
                            const stockEl = cardEl.querySelector('[data-card-stock]');
                            const priceEl = cardEl.querySelector('[data-card-price]');
                            const whListEl = cardEl.querySelector('[data-card-wh-list]');
                            const nextPriceLbl = getGroupPriceSummary(grp.items).label;
                            if (priceEl) {
                                if (priceEl.textContent !== nextPriceLbl) priceEl.textContent = nextPriceLbl;
                                priceEl.classList.toggle('hidden', !nextPriceLbl);
                            }
                            const nextWhHtml = buildCardAvailableStockInnerHtml(grp.items);
                            if (whListEl) {
                                if (whListEl.innerHTML !== nextWhHtml) whListEl.innerHTML = nextWhHtml;
                                whListEl.classList.toggle('hidden', !nextWhHtml);
                            }
                            if (grp.items.length > 1) {
                                const nextTitle = grp.displayTitle || grp.title || '';
                                if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
                                const nextSub = formatGroupBadgeLabel(grp);
                                if (subEl && subEl.textContent !== nextSub) subEl.textContent = nextSub;
                                if (stockEl) stockEl.remove();
                            } else {
                                const it = grp.items[0];
                                const nextTitle = grp.displayTitle || stripDimensionsFromProductText(it.n) || grp.title || it.s || '';
                                if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
                                const nextSub = it.s || '';
                                if (subEl && subEl.textContent !== nextSub) subEl.textContent = nextSub;
                                if (stockEl) stockEl.remove();
                            }
                            // Sincronizar miniatura .inv-thumb si la foto del grupo cambió, llegó en vivo o se recuperó de error
                            const thumbEl = cardEl.querySelector('.inv-thumb');
                            if (thumbEl) {
                                const thumbItem = resolveGroupThumbItem(grp);
                                const nextUrl = photoUrlForItem(thumbItem);
                                const nextFid = thumbItem ? extractDriveFileId(thumbItem.f) : '';
                                const nextRev = thumbItem ? extractDrivePhotoRev(thumbItem.f) : '';
                                const shouldBeEmpty = !nextUrl || (nextFid && failedDrivePhotoIds.has(nextFid));
                                const curStage = thumbEl.querySelector('.inv-thumb-stage');
                                const curImg = thumbEl.querySelector('img');
                                const curIsEmpty = !curImg || !!(curStage && curStage.classList && curStage.classList.contains('is-empty'));
                                let thumbNeedsUpdate = false;
                                if (shouldBeEmpty !== curIsEmpty) {
                                    thumbNeedsUpdate = true;
                                } else if (!shouldBeEmpty && curImg) {
                                    const curFid = curImg.getAttribute('data-fid') || '';
                                    const curRev = curImg.getAttribute('data-rev') || '';
                                    if (nextFid) {
                                        if (curFid !== nextFid || curRev !== nextRev) thumbNeedsUpdate = true;
                                    } else {
                                        const curSrc = curImg.getAttribute('src') || '';
                                        if (curFid || curSrc !== nextUrl) thumbNeedsUpdate = true;
                                    }
                                }
                                if (thumbNeedsUpdate) {
                                    const tmp = document.createElement('div');
                                    tmp.innerHTML = buildThumbHtml(thumbItem, { card: true, eager: i < eagerCount, boxRatio: 1 });
                                    const nextThumb = tmp.firstElementChild;
                                    if (nextThumb && thumbEl.parentNode) {
                                        if (window.CreataGuard && typeof window.CreataGuard.protectImages === 'function') {
                                            window.CreataGuard.protectImages(nextThumb);
                                        }
                                        thumbEl.parentNode.replaceChild(nextThumb, thumbEl);
                                        patchedAnyThumb = true;
                                    }
                                }
                            }
                        }
                        void patchedAnyThumb;
                        const moreWrap = document.getElementById('invLoadMoreWrap');
                        if (moreWrap) moreWrap.classList.toggle('hidden', renderedCount >= filteredGroups.length);
                        return;
                    }
                }
            }
        }

        renderedCount = 0;
        lastRenderedCardKeys = [];
        if (container) container.innerHTML = '';
        renderMoreItems(targetInitial);
    }

    function resolveGroupThumbItem(grp) {
        if (!grp || !Array.isArray(grp.items) || grp.items.length === 0) return null;
        if (grp.items.length > 1) {
            const visualCoverUrl = getGroupVisualCoverPhotoUrl(grp.key);
            return visualCoverUrl ? { f: visualCoverUrl } : firstPhotoItem(grp.items);
        }
        const it = grp.items[0];
        const visualCoverUrl = (!grp._isNarrowedSingle) ? getGroupVisualCoverPhotoUrl(grp.key) : '';
        return visualCoverUrl ? { f: visualCoverUrl } : it;
    }

    function retryVisibleFailedPhotosNow() {
        failedDrivePhotoIds.clear();
        const inp = document.getElementById('invSearchInput');
        if (typeof applyFilter === 'function') {
            applyFilter(inp ? inp.value : '', true);
        }
    }

    let lastRenderedMainCat = null;
    let lastRenderedSubCat = null;
    let catStripListenersBound = false;

    function updateHorizontalStripFade(stripEl) {
        if (!stripEl || stripEl.style.display === 'none') return;
        const maxScroll = stripEl.scrollWidth - stripEl.clientWidth;
        if (maxScroll <= 2) {
            stripEl.classList.remove('can-scroll-left', 'can-scroll-right');
            return;
        }
        stripEl.classList.toggle('can-scroll-left', stripEl.scrollLeft > 3);
        stripEl.classList.toggle('can-scroll-right', stripEl.scrollLeft < maxScroll - 3);
    }

    function scheduleHorizontalStripFade(stripEl) {
        if (!stripEl) return;
        if (stripEl.__fadeRafId) return;
        const run = function () {
            stripEl.__fadeRafId = 0;
            updateHorizontalStripFade(stripEl);
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            stripEl.__fadeRafId = window.requestAnimationFrame(run);
        } else {
            run();
        }
    }

    function syncActivePillInStrip(stripEl, prevScrollLeft, shouldCenterActive, animate) {
        if (!stripEl || stripEl.style.display === 'none') return;
        stripEl.scrollLeft = prevScrollLeft || 0;
        if (shouldCenterActive && stripEl.scrollWidth > stripEl.clientWidth + 2) {
            const activeBtn = stripEl.querySelector('.active');
            if (activeBtn) {
                const targetLeft = Math.max(
                    0,
                    Math.min(
                        stripEl.scrollWidth - stripEl.clientWidth,
                        activeBtn.offsetLeft - Math.round((stripEl.clientWidth - activeBtn.offsetWidth) / 2)
                    )
                );
                if (animate && typeof stripEl.scrollTo === 'function') {
                    stripEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
                } else {
                    stripEl.scrollLeft = targetLeft;
                }
            }
        }
        updateHorizontalStripFade(stripEl);
        if (animate) {
            setTimeout(() => updateHorizontalStripFade(stripEl), 280);
        }
    }

    function attachDesktopStripScroll(stripEl) {
        if (!stripEl) return;
        stripEl.addEventListener('scroll', () => scheduleHorizontalStripFade(stripEl), { passive: true });
        stripEl.addEventListener('wheel', (ev) => {
            const maxScroll = stripEl.scrollWidth - stripEl.clientWidth;
            if (maxScroll <= 2) return;
            if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && ev.deltaY !== 0) {
                const prev = stripEl.scrollLeft;
                const next = Math.max(0, Math.min(maxScroll, prev + ev.deltaY));
                if (Math.abs(next - prev) >= 1) {
                    ev.preventDefault();
                    stripEl.scrollLeft = next;
                    scheduleHorizontalStripFade(stripEl);
                }
            }
        }, { passive: false });

        let isDown = false;
        let startX = 0;
        let startScroll = 0;
        let dragged = false;
        stripEl.addEventListener('mousedown', (ev) => {
            if (ev.button !== 0 || stripEl.scrollWidth <= stripEl.clientWidth + 2) return;
            isDown = true;
            dragged = false;
            startX = ev.clientX;
            startScroll = stripEl.scrollLeft;
        });
        window.addEventListener('mousemove', (ev) => {
            if (!isDown) return;
            const dx = ev.clientX - startX;
            if (Math.abs(dx) > 5) {
                dragged = true;
                stripEl.classList.add('is-dragging');
            }
            if (dragged) {
                stripEl.scrollLeft = startScroll - dx;
                scheduleHorizontalStripFade(stripEl);
            }
        });
        window.addEventListener('mouseup', () => {
            if (!isDown) return;
            isDown = false;
            stripEl.classList.remove('is-dragging');
            if (dragged) {
                setTimeout(() => { dragged = false; }, 0);
            }
        });
        stripEl.addEventListener('click', (ev) => {
            if (dragged) {
                ev.preventDefault();
                ev.stopPropagation();
                dragged = false;
            }
        }, true);
    }

    function bindCategoryStripScrollListeners(bar, subBar) {
        if (catStripListenersBound) return;
        catStripListenersBound = true;
        attachDesktopStripScroll(bar);
        attachDesktopStripScroll(subBar);
        window.addEventListener('resize', () => {
            scheduleHorizontalStripFade(document.getElementById('invCategoryBar'));
            scheduleHorizontalStripFade(document.getElementById('invSubCategoryBar'));
        }, { passive: true });
    }

    let _catBarStatsCache = null;

    function getCategoryBarStats() {
        const effScope = getEffectiveStoreScopeInfo();
        const myChip = resolveAdvisorStoreChipInfo();
        const sigKey = String(lastLiveSignature || '') + '|' + allGroups.length + '|' + (effScope ? effScope.sig : 'ALL') + '|' + (myChip ? myChip.sig : 'NONE');
        if (_catBarStatsCache && _catBarStatsCache.groupsRef === allGroups && _catBarStatsCache.sigKey === sigKey) {
            return _catBarStatsCache;
        }
        const mainCounts = new Map();
        const subCounts = new Map();
        const availCounts = new Map();
        const lpptRangeCounts = new Map();
        const stockMainCounts = new Map();
        let stockPieceCount = 0;
        let lpptGroupCount = 0;
        let totalGroupsInScope = 0;
        let myStoreGroupCount = 0;

        for (let i = 0; i < allGroups.length; i++) {
            const g = allGroups[i];
            const itemsArr = Array.isArray(g.items) ? g.items : [];

            if (myChip) {
                for (let m = 0; m < itemsArr.length; m++) {
                    if (itemMatchesStoreScope(itemsArr[m], myChip)) {
                        myStoreGroupCount++;
                        break;
                    }
                }
            }

            const scopedItems = effScope
                ? itemsArr.filter(it => itemMatchesStoreScope(it, effScope))
                : itemsArr;
            if (effScope && scopedItems.length === 0) continue;
            totalGroupsInScope++;

            if (effScope) {
                const scopedAvails = new Set();
                const scopedLpptBuckets = new Set();
                let groupHasLppt = false;
                for (let j = 0; j < scopedItems.length; j++) {
                    const it = scopedItems[j];
                    if (it._avail && it._avail !== 'STOCK' && it._avail !== 'LPPT') scopedAvails.add(it._avail);
                    if (getLpptStock(it) >= 1) {
                        groupHasLppt = true;
                        if (it._lpptBucket) scopedLpptBuckets.add(it._lpptBucket);
                    }
                }
                scopedAvails.forEach(a => availCounts.set(a, (availCounts.get(a) || 0) + 1));
                if (groupHasLppt) lpptGroupCount++;
                scopedLpptBuckets.forEach(b => lpptRangeCounts.set(b, (lpptRangeCounts.get(b) || 0) + 1));
            } else {
                if (g.avails) {
                    g.avails.forEach(a => {
                        if (a && a !== 'STOCK' && a !== 'LPPT') availCounts.set(a, (availCounts.get(a) || 0) + 1);
                    });
                }
                if ((Number(g.lpptStock) || 0) >= 1) {
                    lpptGroupCount++;
                }
                if (g.lpptBuckets) {
                    g.lpptBuckets.forEach(b => {
                        if (b) lpptRangeCounts.set(b, (lpptRangeCounts.get(b) || 0) + 1);
                    });
                }
            }

            if (scopedItems.length > 0) {
                const groupedCatsInGroup = new Set();
                let hasAnyRecamarasItem = false;
                for (let j = 0; j < scopedItems.length; j++) {
                    const it = scopedItems[j];
                    const isRecMain = it._main === 'RECÁMARAS';
                    if (isRecMain) hasAnyRecamarasItem = true;
                    const isGroupedSub = !!(it._cat && GROUPED_SUBCATEGORIES.has(it._cat));
                    if (isGroupedSub) {
                        groupedCatsInGroup.add(it._cat);
                    } else {
                        if (it._main && !isRecMain) {
                            mainCounts.set(it._main, (mainCounts.get(it._main) || 0) + 1);
                        }
                        if (it._cat && MAIN_OF_SUB[it._cat]) {
                            subCounts.set(it._cat, (subCounts.get(it._cat) || 0) + 1);
                        }
                    }
                    const physStock = effScope ? getItemStoreScopeStock(it, effScope) : getBodegaPisoStock(it);
                    if (physStock >= 1) {
                        stockPieceCount++;
                        if (it._main) {
                            stockMainCounts.set(it._main, (stockMainCounts.get(it._main) || 0) + 1);
                        }
                    }
                }
                if (hasAnyRecamarasItem) {
                    mainCounts.set('RECÁMARAS', (mainCounts.get('RECÁMARAS') || 0) + 1);
                }
                if (groupedCatsInGroup.size > 0) {
                    const countedMains = new Set();
                    if (hasAnyRecamarasItem) countedMains.add('RECÁMARAS');
                    groupedCatsInGroup.forEach(catName => {
                        const mCat = MAIN_OF_SUB[catName];
                        if (mCat && !countedMains.has(mCat)) {
                            countedMains.add(mCat);
                            mainCounts.set(mCat, (mainCounts.get(mCat) || 0) + 1);
                        }
                        if (mCat && SUBCATEGORIES_BY_MAIN[mCat]) {
                            if (mCat === 'RECÁMARAS' && (catName === 'CAMAS Y SETS' || catName === 'CABECERAS')) {
                                const colKeys = new Set();
                                for (let j2 = 0; j2 < scopedItems.length; j2++) {
                                    const it2 = scopedItems[j2];
                                    if (it2._cat === catName) {
                                        const cInfo = resolveItemBedColorOrFinish(it2, g);
                                        colKeys.add((cInfo && cInfo.key) || 'ESTANDAR');
                                    }
                                }
                                subCounts.set(catName, (subCounts.get(catName) || 0) + Math.max(1, colKeys.size));
                            } else {
                                subCounts.set(catName, (subCounts.get(catName) || 0) + 1);
                            }
                        }
                    });
                }
            }
        }
        availCounts.set('STOCK', stockPieceCount);
        availCounts.set('LPPT', lpptGroupCount);

        _catBarStatsCache = {
            groupsRef: allGroups,
            sigKey: sigKey,
            totalGroupsInScope: totalGroupsInScope,
            myStoreGroupCount: myStoreGroupCount,
            mainCounts: mainCounts,
            subCounts: subCounts,
            availCounts: availCounts,
            lpptRangeCounts: lpptRangeCounts,
            stockMainCounts: stockMainCounts,
            stockPieceCount: stockPieceCount
        };
        return _catBarStatsCache;
    }

    function renderCategoryBar() {
        const bar = document.getElementById('invCategoryBar');
        if (!bar) return;
        const subBar = document.getElementById('invSubCategoryBar');
        bindCategoryStripScrollListeners(bar, subBar);

        const prevMainScroll = bar.scrollLeft || 0;
        const prevSubScroll = subBar ? (subBar.scrollLeft || 0) : 0;
        const mainCatChanged = activeCategory !== lastRenderedMainCat;
        const animateMain = mainCatChanged && lastRenderedMainCat !== null;
        const subCatKey = activeCategory + '::' + activeSubCategory;
        const subCatChanged = subCatKey !== lastRenderedSubCat;
        const animateSub = subCatChanged && !mainCatChanged && lastRenderedSubCat !== null;
        lastRenderedMainCat = activeCategory;
        lastRenderedSubCat = subCatKey;

        const stats = getCategoryBarStats();
        const mainCounts = stats.mainCounts;
        const subCounts = stats.subCounts;
        const availCounts = stats.availCounts;
        const lpptRangeCounts = stats.lpptRangeCounts;
        const stockMainCounts = stats.stockMainCounts;
        const stockPieceCount = stats.stockPieceCount;

        const pill = (cls, attr, val, label, isActive) =>
            '<button type="button" class="' + cls + (isActive ? ' active' : '') + '" ' + attr + '="' + escapeHtml(val) + '">' + escapeHtml(label) + '</button>';

        const pills = [
            pill('inv-cat-pill', 'data-cat', 'ALL', 'TODOS (' + stats.totalGroupsInScope + ')', activeCategory === 'ALL')
        ];
        MAIN_CATEGORY_ORDER.forEach(c => {
            const cnt = mainCounts.get(c) || 0;
            if (cnt <= 0 && activeCategory !== c) return;
            pills.push(pill('inv-cat-pill', 'data-cat', c, c + ' (' + cnt + ')', activeCategory === c));
        });
        AVAILABILITY_FILTERS.forEach(af => {
            const cnt = availCounts.get(af.key) || 0;
            if (cnt <= 0 && activeCategory !== af.key) return;
            pills.push(pill('inv-cat-pill stock-pill', 'data-cat', af.key, af.label + ' (' + cnt + ')', activeCategory === af.key));
        });
        bar.innerHTML = pills.join('');
        bar.querySelectorAll('.inv-cat-pill[data-cat]').forEach(btn => {
            btn.onclick = function () { setInvCategory(btn.getAttribute('data-cat')); };
        });
        syncActivePillInStrip(bar, prevMainScroll, mainCatChanged, animateMain);

        if (!subBar) return;

        if (SUBCATEGORIES_BY_MAIN[activeCategory]) {
            const subs = SUBCATEGORIES_BY_MAIN[activeCategory].slice();
            if (activeCategory === 'DECORACIÓN Y ACCESORIOS' && (subCounts.get('OTROS') || 0) > 0 && subs.indexOf('OTROS') === -1) {
                subs.push('OTROS');
            }
            const subPills = [
                pill('inv-cat-pill inv-sub-pill', 'data-sub', 'ALL', 'TODO ' + activeCategory + ' (' + (mainCounts.get(activeCategory) || 0) + ')', activeSubCategory === 'ALL')
            ];
            subs.forEach(c => {
                const cnt = subCounts.get(c) || 0;
                if (cnt <= 0 && activeSubCategory !== c) return;
                subPills.push(pill('inv-cat-pill inv-sub-pill', 'data-sub', c, c + ' (' + cnt + ')', activeSubCategory === c));
            });
            subBar.innerHTML = subPills.join('');
            subBar.style.display = '';
            subBar.querySelectorAll('.inv-sub-pill[data-sub]').forEach(btn => {
                btn.onclick = function () { setInvSubCategory(btn.getAttribute('data-sub')); };
            });
            syncActivePillInStrip(subBar, mainCatChanged ? 0 : prevSubScroll, subCatChanged, animateSub);
            return;
        }

        if (activeCategory === 'STOCK') {
            const subPills = [
                pill('inv-cat-pill inv-sub-pill', 'data-sub', 'ALL', 'TODO STOCK (' + stockPieceCount + ')', activeSubCategory === 'ALL')
            ];
            MAIN_CATEGORY_ORDER.forEach(c => {
                const cnt = stockMainCounts.get(c) || 0;
                if (cnt <= 0 && activeSubCategory !== c) return;
                subPills.push(pill('inv-cat-pill inv-sub-pill', 'data-sub', c, c + ' (' + cnt + ')', activeSubCategory === c));
            });
            subBar.innerHTML = subPills.join('');
            subBar.style.display = '';
            subBar.querySelectorAll('.inv-sub-pill[data-sub]').forEach(btn => {
                btn.onclick = function () { setInvSubCategory(btn.getAttribute('data-sub')); };
            });
            syncActivePillInStrip(subBar, mainCatChanged ? 0 : prevSubScroll, subCatChanged, animateSub);
            return;
        }

        if (activeCategory === 'LPPT') {
            const lpptTotal = availCounts.get('LPPT') || 0;
            const subPills = [
                pill('inv-cat-pill inv-sub-pill', 'data-sub', 'ALL', 'TODO LPPT (' + lpptTotal + ')', activeSubCategory === 'ALL')
            ];
            LPPT_DAY_RANGES.forEach(r => {
                const cnt = lpptRangeCounts.get(r.key) || 0;
                if (cnt <= 0 && activeSubCategory !== r.key) return;
                subPills.push(pill('inv-cat-pill inv-sub-pill', 'data-sub', r.key, r.label + ' (' + cnt + ')', activeSubCategory === r.key));
            });
            subBar.innerHTML = subPills.join('');
            subBar.style.display = '';
            subBar.querySelectorAll('.inv-sub-pill[data-sub]').forEach(btn => {
                btn.onclick = function () { setInvSubCategory(btn.getAttribute('data-sub')); };
            });
            syncActivePillInStrip(subBar, mainCatChanged ? 0 : prevSubScroll, subCatChanged, animateSub);
            return;
        }

        subBar.innerHTML = '';
        subBar.style.display = 'none';
        subBar.classList.remove('can-scroll-left', 'can-scroll-right');
    }

    window.setInvCategory = function (cat) {
        const norm = normalizeSavedCategoryFilter(cat || 'ALL', 'ALL');
        activeCategory = norm.category;
        activeSubCategory = norm.subCategory;
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeCategory !== 'ALL') notifyInvBackStatePush('inv_category');
    };

    window.setInvSubCategory = function (sub) {
        const norm = normalizeSavedCategoryFilter(activeCategory, sub || 'ALL');
        activeCategory = norm.category;
        activeSubCategory = norm.subCategory;
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
        if (activeSubCategory !== 'ALL') notifyInvBackStatePush('inv_subcategory');
    };

    function buildCardCartControlHtml(skuKey) {
        if (typeof isGuestSession === 'function' && isGuestSession()) {
            return '';
        }
        const key = String(skuKey || '').trim().toUpperCase();
        const inCartQty = cart[key] ? (Number(cart[key].qty) || 0) : 0;
        if (inCartQty > 0) {
            return '<div class="cart-ctrl-wrap" data-sku-ctrl="' + escapeHtml(key) + '">' +
                '<div class="cart-qty-pill">' +
                    '<button type="button" class="cart-qty-step minus" data-cart-act="sub" title="Quitar 1 de Cotización">−</button>' +
                    '<span class="cart-qty-num">' + inCartQty + '</span>' +
                    '<button type="button" class="cart-qty-step plus" data-cart-act="add" title="Agregar 1 más a Cotización">+</button>' +
                '</div>' +
            '</div>';
        }
        return '<div class="cart-ctrl-wrap" data-sku-ctrl="' + escapeHtml(key) + '">' +
            '<button type="button" title="Agregar a Cotización" data-cart-act="add" class="cart-plus-btn">+</button>' +
        '</div>';
    }

    function bindCardCartControlEvents(ctrlWrapEl, skuRaw) {
        if (!ctrlWrapEl) return;
        ctrlWrapEl.onclick = function (ev) {
            ev.stopPropagation();
            if (typeof isGuestSession === 'function' && isGuestSession()) return;
            const actBtn = ev.target && ev.target.closest ? ev.target.closest('[data-cart-act]') : null;
            if (!actBtn) return;
            const act = actBtn.getAttribute('data-cart-act');
            addToCart(skuRaw, act === 'sub' ? -1 : 1);
        };
    }

    function scheduleRenderMoreItems(batchSize) {
        const size = (typeof batchSize === 'number' && batchSize > 0) ? batchSize : getAdaptivePageSize();
        _pendingMoreBatchSize = Math.max(_pendingMoreBatchSize, size);
        if (_moreItemsRafId) return;
        const flush = function () {
            _moreItemsRafId = 0;
            const n = _pendingMoreBatchSize;
            _pendingMoreBatchSize = 0;
            if (n > 0) window.renderMoreItems(n);
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            _moreItemsRafId = window.requestAnimationFrame(flush);
        } else {
            _moreItemsRafId = setTimeout(flush, 16);
        }
    }
    window.scheduleRenderMoreItems = scheduleRenderMoreItems;

    window.renderMoreItems = function (batchSize) {
        if (_moreItemsRafId) {
            if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(_moreItemsRafId);
            } else {
                clearTimeout(_moreItemsRafId);
            }
            _moreItemsRafId = 0;
            _pendingMoreBatchSize = 0;
        }
        const container = document.getElementById('invListContainer');
        const moreWrap = document.getElementById('invLoadMoreWrap');
        if (!container) return;

        const maxAllowed = filteredGroups.length;

        if (maxAllowed === 0) {
            lastRenderedCardKeys = [];
            if (isMainCoverActive) {
                container.innerHTML =
                    '<div class="rounded-xl border px-4 py-6 text-center text-[11px] font-semibold" ' +
                    'style="grid-column: 1 / -1; border-color:#E6E1D8; color:#1A1816; background:#FFFFFF;">' +
                    'Sin productos disponibles.' +
                    '</div>';
            } else {
                const inp = document.getElementById('invSearchInput');
                const curQ = cleanStr(inp && inp.value);
                const filterLbl = formatActiveFilterLabel();
                const effStore = getEffectiveStoreScopeInfo();
                container.innerHTML =
                    '<div class="rounded-xl border px-4 py-6 text-center text-[11px] font-semibold space-y-1.5" ' +
                    'style="grid-column: 1 / -1; border-color:#E6E1D8; color:#1A1816; background:#FFFFFF;">' +
                    '<div>Sin resultados' +
                        (curQ ? (' para <strong>“' + escapeHtml(curQ) + '”</strong>') : '') +
                        (activeCategory !== 'ALL' ? (' en <strong>' + escapeHtml(filterLbl) + '</strong>') : '') +
                        (effStore ? (' · <strong>' + escapeHtml(effStore.displayLabel) + '</strong>') : '') +
                    '.</div>' +
                    '</div>';
            }
            if (moreWrap) moreWrap.classList.add('hidden');
            return;
        }

        const step = (typeof batchSize === 'number' && batchSize > 0) ? batchSize : getAdaptivePageSize();
        const nextEnd = Math.min(renderedCount + step, maxAllowed);
        const eagerCount = getAboveFoldEagerCount();
        const frag = document.createDocumentFragment();

        const isCardVideoPlayClick = (ev) => Boolean(ev && ev.target && typeof ev.target.closest === 'function' && ev.target.closest('[data-inv-act="play-product-video"]'));

        for (let i = renderedCount; i < nextEnd; i++) {
            const grp = filteredGroups[i];
            const row = document.createElement('div');
            row.className = 'inv-row';
            row.setAttribute('data-card-key', String(grp.key || ''));
            lastRenderedCardKeys.push(String(grp.key || ''));

            if (grp.items.length > 1) {
                const visualCoverUrl = getGroupVisualCoverPhotoUrl(grp.key);
                const groupVideoSku = firstVideoSkuInItems(grp.items);
                row.onclick = function (ev) {
                    if (isCardVideoPlayClick(ev)) return;
                    openGroupModal(grp.key);
                };
                row.innerHTML =
                    '<div class="inv-card-top-right">' +
                        '<span class="inv-card-variant-badge" data-card-sub="1">' + escapeHtml(formatGroupBadgeLabel(grp)) + '</span>' +
                    '</div>' +
                    buildThumbHtml(visualCoverUrl ? { f: visualCoverUrl } : firstPhotoItem(grp.items), { card: true, eager: i < eagerCount, boxRatio: 1, videoSku: groupVideoSku }) +
                    '<div class="inv-card-body">' +
                        '<div class="inv-card-title" data-card-title="1">' + escapeHtml(grp.displayTitle || grp.title) + '</div>' +
                        buildCardPriceHtml(grp.items) +
                        buildCardAvailableStockHtml(grp.items) +
                    '</div>';
            } else {
                const it = grp.items[0];
                const skuKey = String(it.s || '').toUpperCase();
                const visualCoverUrl = (!grp._isNarrowedSingle) ? getGroupVisualCoverPhotoUrl(grp.key) : '';
                row.setAttribute('data-card-sku', skuKey);
                row.setAttribute('data-sku', String(it.s || ''));
                row.onclick = function (ev) {
                    if (isCardVideoPlayClick(ev)) return;
                    openProductDetail(it.s, false);
                };
                row.innerHTML =
                    '<div class="inv-card-top-right">' + buildCardCartControlHtml(skuKey) + '</div>' +
                    buildThumbHtml(visualCoverUrl ? { f: visualCoverUrl } : it, { card: true, eager: i < eagerCount, boxRatio: 1, videoSku: skuKey }) +
                    '<div class="inv-card-body">' +
                        '<div class="inv-card-title" data-card-title="1">' + escapeHtml(grp.displayTitle || stripDimensionsFromProductText(it.n) || grp.title || it.s) + '</div>' +
                        buildCardPriceHtml(grp.items) +
                        '<div class="inv-card-meta"><span data-card-sub="1">' + escapeHtml(it.s) + '</span></div>' +
                        buildCardAvailableStockHtml(grp.items) +
                    '</div>';

                const ctrlWrap = row.querySelector('[data-sku-ctrl]');
                bindCardCartControlEvents(ctrlWrap, it.s);
            }

            frag.appendChild(row);
        }

        // Proteger solo el lote nuevo (antes de insertarlo) para no re-escribir atributos de todas las fotos ya pintadas en cada scroll
        if (window.CreataGuard && typeof window.CreataGuard.protectImages === 'function') {
            window.CreataGuard.protectImages(frag);
        }

        const prevRenderedStart = renderedCount;
        container.appendChild(frag);
        renderedCount = nextEnd;

        if (typeof scheduleHydrateVisibleMcpPhotos === 'function') {
            try {
                const missingSkus = [];
                for (let m = prevRenderedStart; m < nextEnd; m++) {
                    const g = filteredGroups[m];
                    if (!g || !Array.isArray(g.items) || !g.items.length) continue;
                    const rep = firstPhotoItem(g.items) || g.items[0];
                    if (rep && rep.s && !cleanStr(rep.f)) {
                        missingSkus.push(String(rep.s).trim().toUpperCase());
                    }
                }
                if (missingSkus.length) scheduleHydrateVisibleMcpPhotos(missingSkus);
            } catch (eHydrateSlice) {}
        }

        if (moreWrap) {
            if (renderedCount < maxAllowed) moreWrap.classList.remove('hidden');
            else moreWrap.classList.add('hidden');
        }
    };

    let searchDebounceTimer = null;
    window.clearInvSearch = function () {
        if (searchDebounceTimer) {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = null;
        }
        const inp = document.getElementById('invSearchInput');
        if (inp) {
            inp.value = '';
        }
        _invPrevSearchNonEmpty = false;
        applyFilter('');
        scheduleSaveInvWorkspaceCheckpoint();
    };
