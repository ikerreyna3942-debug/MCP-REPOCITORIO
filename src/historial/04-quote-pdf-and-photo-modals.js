  // ============================================================================
  // MODALES (COTIZACIÓN + PDF FORMAL #3 & FOTO PROTEGIDA #15/#16)
  // ============================================================================
  function isHistIosDevice() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      if (/iPhone|iPad|iPod/i.test(ua)) return true;
      if (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0) > 1) return true;
    } catch (e) {}
    return false;
  }

  function isHistMobileOrIosDevice() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      if (isHistIosDevice() || /Android|Mobile|Tablet/i.test(ua)) return true;
    } catch (e) {}
    return false;
  }

  function isHistIosStandalone() {
    try {
      if (!isHistIosDevice()) return false;
      if (typeof navigator !== 'undefined' && navigator.standalone === true) return true;
      if (typeof global.matchMedia === 'function' && global.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) {}
    return false;
  }

  function getHistAndroidPdfBridge() {
    try {
      if (global.AndroidPdfBridge) return global.AndroidPdfBridge;
      if (global.parent && global.parent !== global && global.parent.AndroidPdfBridge) return global.parent.AndroidPdfBridge;
      if (global.top && global.top !== global && global.top.AndroidPdfBridge) return global.top.AndroidPdfBridge;
    } catch (e) {}
    return null;
  }

  async function triggerHistoryBase64PdfDownload(base64Str, fileName, shareUrl) {
    const cleanB64 = String(base64Str || '').replace(/\s+/g, '');
    const bin = global.atob(cleanB64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const safeName = cleanStr(fileName) || 'CREATA-muebles-cotización_SIN-FOLIO.pdf';
    const finalName = /\.pdf$/i.test(safeName) ? safeName : (safeName + '.pdf');

    const androidBridge = getHistAndroidPdfBridge();
    if (androidBridge && typeof androidBridge.savePdf === 'function' && cleanB64) {
      try {
        androidBridge.savePdf(cleanB64, finalName, false);
        return { method: 'android_bridge', fileName: finalName };
      } catch (eAnd) {}
    }

    if (isHistIosDevice()) {
      try {
        if (typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const pdfFile = new File([blob], finalName, { type: 'application/pdf' });
          if (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({ files: [pdfFile], title: finalName });
            return { method: 'share', fileName: finalName };
          }
        }
      } catch (eShare) {
        if (eShare && eShare.name === 'AbortError') {
          return { method: 'share_cancelled', fileName: finalName };
        }
      }

      const drivePreview = cleanStr(shareUrl);
      if (drivePreview) {
        if (isHistIosStandalone()) {
          global.location.href = drivePreview;
        } else {
          const w = global.open(drivePreview, '_blank');
          if (w) {
            try { w.opener = null; } catch (eOp) {}
          } else {
            global.location.href = drivePreview;
          }
        }
        return { method: 'drive_preview', fileName: finalName, url: drivePreview };
      }

      const iosBlobUrl = URL.createObjectURL(blob);
      const wBlob = isHistIosStandalone() ? null : global.open(iosBlobUrl, '_blank');
      if (wBlob) {
        try { wBlob.opener = null; } catch (eOp2) {}
      } else {
        const aIos = document.createElement('a');
        aIos.href = iosBlobUrl;
        aIos.download = finalName;
        aIos.target = '_blank';
        aIos.style.display = 'none';
        document.body.appendChild(aIos);
        aIos.click();
        setTimeout(() => { if (aIos.parentNode) aIos.parentNode.removeChild(aIos); }, 250);
      }
      setTimeout(() => { try { URL.revokeObjectURL(iosBlobUrl); } catch (e) {} }, 60000);
      return { method: 'ios_blob', fileName: finalName };
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 250);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    return { method: 'download', fileName: finalName };
  }

  function setHistoryPdfStatus(tone, htmlContent) {
    const box = $('hist_quoteInspectPdfStatus');
    if (!box) return;
    if (!htmlContent) {
      box.innerHTML = '';
      box.className = 'cm-hist-pdf-status cm-hidden';
      return;
    }
    box.className = 'cm-hist-pdf-status ' + (tone === 'ok' ? 'is-ok' : (tone === 'warn' ? 'is-warn' : 'is-err'));
    box.innerHTML = htmlContent;
  }

  async function downloadHistoryQuoteOriginalPdf() {
    if (historyPdfDownloadInFlight || !activeInspectedQuote || !state.session) return;
    const q = activeInspectedQuote;
    const btn = $('hist_btnDownloadPdf');
    const prevTxt = btn ? btn.textContent : '';

    historyPdfDownloadInFlight = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Descargando PDF...';
    }
    setHistoryPdfStatus('warn', 'Obteniendo PDF...');

    try {
      const wantShareLink = isHistMobileOrIosDevice();
      const res = await callWebAppPost('inv_download_erp_quote_pdf', {
        authToken: state.session.authToken || '',
        sheetTab: state.session.sheetTab || 'CUENTAS ADMINISTRATIVAS',
        advisorEmail: state.session.correo,
        quoteId: cleanStr(q.idErp),
        folio: (!/^(SIN FOLIO|EN PROCESO|PENDIENTE)$/i.test(cleanStr(q.folioErp))) ? cleanStr(q.folioErp) : '',
        erpUserId: cleanStr(q.idUsuarioErp),
        clientName: cleanStr(q.cliente),
        erpStore: cleanStr(q.tiendaErp),
        createShareLink: wantShareLink
      }, 45000);

      const shareUrl = cleanStr(res && (res.pdfDriveUrl || res.pdfDownloadUrl || res.shareUrl || res.driveUrl || res.pdfUrl || res.viewUrl));
      if (res && res.ok && res.pdfBase64) {
        const fname = buildFormalQuotePdfName(q.folioErp || q.idErp, q.cliente);
        const dlRes = await triggerHistoryBase64PdfDownload(res.pdfBase64, fname, shareUrl);
        if (shareUrl && isHistIosDevice()) {
          setHistoryPdfStatus('ok', `PDF listo: <strong>${escapeHtml(fname)}</strong> · <a href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:800;">Abrir en Drive</a>`);
        } else {
          setHistoryPdfStatus('ok', `${dlRes && dlRes.method === 'share' ? 'PDF compartido' : 'PDF descargado'}: <strong>${escapeHtml(fname)}</strong>`);
        }
        return;
      }

      if (res && res.ok && shareUrl) {
        if (isHistIosStandalone()) {
          global.location.href = shareUrl;
        } else {
          const w = global.open(shareUrl, '_blank');
          if (w) {
            try { w.opener = null; } catch (eOp) {}
          } else {
            global.location.href = shareUrl;
          }
        }
        setHistoryPdfStatus('ok', `PDF abierto: <a href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:800;">Ver PDF en Drive</a>`);
        return;
      }

      setHistoryPdfStatus('err', escapeHtml(cleanStr((res && res.error) || 'No fue posible descargar el PDF.')));
    } finally {
      historyPdfDownloadInFlight = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt || '⬇ Descargar PDF';
      }
    }
  }

  function openQuoteDetailModal(q) {
    const modal = $('hist_quoteInspectModal');
    const titleEl = $('hist_quoteInspectTitle');
    const bodyEl = $('hist_quoteInspectBody');
    if (!modal || !bodyEl || !q) return;

    activeInspectedQuote = q;
    if (titleEl) titleEl.textContent = `Folio ${q.folioErp}`;

    const skuItems = q.resumenSkus ? q.resumenSkus.split(',').map(s => s.trim()).filter(Boolean) : [];
    const canDownloadPdf = Boolean(cleanStr(q.idErp) || (cleanStr(q.folioErp) && !/^(SIN FOLIO|EN PROCESO|PENDIENTE)$/i.test(cleanStr(q.folioErp))));

    bodyEl.innerHTML = `
      ${canDownloadPdf ? `
        <div style="margin-bottom:12px;">
          <button id="hist_btnDownloadPdf" type="button" class="cm-btn cm-btn-primary" style="width:100%;" data-hist-action="download-pdf">⬇ Descargar PDF</button>
          <div id="hist_quoteInspectPdfStatus" class="cm-hist-pdf-status cm-hidden"></div>
        </div>` : ''}
      <div class="cm-hist-kv-grid">
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Folio</div><div class="cm-hist-kv-val cm-mono">${escapeHtml(q.folioErp)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Fecha</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(q.fechaHora)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Tienda</div><div class="cm-hist-kv-val">${escapeHtml(q.tiendaErp)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Asesor</div><div class="cm-hist-kv-val">${escapeHtml(q.nombreAsesor)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Cliente</div><div class="cm-hist-kv-val">${escapeHtml(q.cliente)}${q.telefono ? ' · ' + escapeHtml(q.telefono) : ''}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Estado</div><div class="cm-hist-kv-val">${statusPillHtml(q.segStatus)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Subtotal</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(formatMoneyMXN(q.subtotalNum))}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Total</div><div class="cm-hist-kv-val cm-tabular" style="color:var(--cm-accent);">${escapeHtml(formatMoneyMXN(q.totalNum))}</div></div>
      </div>
      ${q.segMotivo || q.segComentarios ? `
        <div class="cm-hist-kv" style="margin-top:8px;">
          <div class="cm-hist-kv-label">Seguimiento</div>
          <div class="cm-hist-kv-val" style="font-weight:500;">${escapeHtml([q.segMotivo, q.segComentarios].filter(Boolean).join(' · '))}</div>
        </div>` : ''}
      <div class="cm-hist-kv" style="margin-top:8px;">
        <div class="cm-hist-kv-label">Partidas (${q.partidasCant})</div>
        <div class="cm-hist-chips">
          ${skuItems.length
            ? skuItems.map(tok => `<span class="cm-hist-chip">${escapeHtml(tok)}</span>`).join('')
            : '<span style="font-size:var(--cm-ui-font);color:var(--cm-muted);">—</span>'}
        </div>
      </div>
      ${q.notas ? `
        <div class="cm-hist-kv" style="margin-top:8px;">
          <div class="cm-hist-kv-label">Notas</div>
          <div class="cm-hist-kv-val" style="font-weight:500;">${escapeHtml(q.notas)}</div>
        </div>` : ''}
    `;

    modal.classList.remove('cm-hidden');
    if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_quote_modal');
    saveHistCheckpointNow();
  }

  function openPhotoLightbox(p) {
    const modal = $('hist_photoPreviewModal');
    const titleEl = $('hist_photoPreviewTitle');
    const bodyEl = $('hist_photoPreviewBody');
    if (!modal || !bodyEl || !p) return;

    activeInspectedPhoto = p;
    if (titleEl) titleEl.textContent = `${p.sku} · ${p.nombreProducto}`;

    // ZERO raw Drive URL links or Download buttons (#15/#16)
    bodyEl.innerHTML = `
      <div id="hist_photoCanvasHost" class="cm-img-stage cm-hist-lightbox-stage" style="margin-bottom:10px;">
        ${p.previewUrl
          ? `<img width="640" height="480" src="${escapeHtml(p.previewUrl)}" alt="${escapeHtml(p.nombreProducto)}" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="window.__histHandleImgError&&window.__histHandleImgError(this)">`
          : '<div class="cm-empty" style="border:none;">—</div>'}
        <span class="creata-img-shield" aria-hidden="true"></span>
      </div>
      <div class="cm-hist-kv-grid">
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">SKU</div><div class="cm-hist-kv-val cm-mono">${escapeHtml(p.sku)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Fecha</div><div class="cm-hist-kv-val cm-tabular">${escapeHtml(p.fechaHora || '—')}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Autor</div><div class="cm-hist-kv-val">${escapeHtml(p.quienSubio)}</div></div>
        <div class="cm-hist-kv"><div class="cm-hist-kv-label">Área</div><div class="cm-hist-kv-val">${escapeHtml(p.puestoSucursal || '—')}</div></div>
      </div>
    `;

    modal.classList.remove('cm-hidden');
    if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_photo_modal');

    // Use canvas rendering via CreataGuard when available (silent protection, #15), with guaranteed img fallback on CORS error
    const canvasHost = $('hist_photoCanvasHost');
    if (canvasHost && p.previewUrl && global.CreataGuard && typeof global.CreataGuard.renderCanvasImage === 'function') {
      try {
        const fallbackMarkup = canvasHost.innerHTML;
        global.CreataGuard.renderCanvasImage(canvasHost, p.previewUrl, p.nombreProducto, function (reason) {
          const reasonMsg = typeof reason === 'string' ? reason : (reason && reason.message ? String(reason.message) : '');
          if (reasonMsg === 'image_load_error' && canvasHost) {
            canvasHost.innerHTML = fallbackMarkup;
          }
        });
      } catch (e) {}
    }
    applySilentImageProtection(modal);
    saveHistCheckpointNow();
  }

  function revokeActiveCatalogPdfBlobUrl() {
    if (activeCatalogPdfBlobUrl) {
      try { URL.revokeObjectURL(activeCatalogPdfBlobUrl); } catch (e) {}
      activeCatalogPdfBlobUrl = '';
    }
  }

  async function resolveCatalogPayloadForPdf(entry) {
    if (!entry) return null;
    if (entry.payload && typeof entry.payload === 'object') return entry.payload;
    if (typeof entry.payloadJson === 'string' && entry.payloadJson.trim().charAt(0) === '{') {
      try { return JSON.parse(entry.payloadJson); } catch (e) {}
    }
    const catId = cleanStr(entry.id);
    if (!catId) return null;

    // 1) Try authenticated server endpoint inv_catalog_action (subAction: 'get')
    if (mountOpts && typeof mountOpts.catalogApi === 'function') {
      try {
        const res = await mountOpts.catalogApi('get', { catalogId: catId });
        if (res && res.ok) {
          if (res.payload && typeof res.payload === 'object') {
            entry.payload = res.payload;
            return res.payload;
          }
          if (typeof res.payloadJson === 'string' && res.payloadJson.trim().charAt(0) === '{') {
            const p = JSON.parse(res.payloadJson);
            entry.payload = p;
            return p;
          }
        }
      } catch (eApi) {}
    }

    // 2) Try local catalog history cache (creata_catalogos_hist_v1)
    try {
      const localList = readJsonStorage('creata_catalogos_hist_v1', []);
      if (Array.isArray(localList)) {
        const hit = localList.find(h => h && cleanStr(h.id) === catId && h.payload && typeof h.payload === 'object');
        if (hit && hit.payload) {
          entry.payload = hit.payload;
          return hit.payload;
        }
      }
    } catch (eLoc) {}

    // 3) Fallback to reading CATALOGOS_CREADOS!A:O directly
    try {
      const rows = await fetchSheetRows('CATALOGOS_CREADOS', 'A:O', SHEET_ID);
      if (Array.isArray(rows)) {
        for (let i = rows.length - 1; i >= 2; i--) {
          const r = rows[i] || [];
          if (cleanStr(r[1]) === catId) {
            const rawP = cleanStr(r[14]);
            if (rawP && rawP.charAt(0) === '{') {
              const parsed = JSON.parse(rawP);
              entry.payload = parsed;
              return parsed;
            }
            break;
          }
        }
      }
    } catch (eSh) {}

    return null;
  }

  async function openCatalogPdfFromHistory(entry, modeOpt) {
    if (!entry) return;
    const mode = modeOpt === 'download' ? 'download' : 'view';
    let creatorMod = global.CreataCrearCatalogoModule;
    if ((!creatorMod || typeof creatorMod.openSavedCatalogPdf !== 'function') && typeof global.ensureCreataLazyModule === 'function') {
      try {
        creatorMod = await global.ensureCreataLazyModule('crear_catalogo', 'CreataCrearCatalogoModule', 0);
      } catch (eLazyPdf) {}
    }
    if (!creatorMod || typeof creatorMod.openSavedCatalogPdf !== 'function') {
      showToast('Módulo de PDF de catálogo no disponible.');
      return;
    }

    const modal = $('hist_catalogPdfModal');
    const titleEl = $('hist_catalogPdfTitle');
    const bodyEl = $('hist_catalogPdfBody');
    const openTabBtn = $('hist_btnCatalogPdfOpenTab');
    const dlBtn = $('hist_btnCatalogPdfDownloadModal');

    if (mode === 'view' && modal && bodyEl) {
      revokeActiveCatalogPdfBlobUrl();
      activeCatalogPdfState = { entry, blobUrl: '', fileName: cleanStr(entry.nombre || entry.id || 'Catalogo') + '.pdf', html: '' };
      if (titleEl) titleEl.textContent = '📄 ' + (cleanStr(entry.nombre || entry.id) || 'Catálogo PDF');
      if (openTabBtn) openTabBtn.classList.add('cm-hidden');
      if (dlBtn) dlBtn.disabled = true;
      bodyEl.innerHTML = '<div class="cm-empty" style="padding:26px;">Generando vista previa PDF…</div>';
      modal.classList.remove('cm-hidden');
      if (!_histRestoringCheckpoint) notifyHistBackStatePush('hist_catalog_pdf_modal');
    } else if (mode === 'download') {
      showToast('Preparando descarga PDF…');
    }

    const payloadObj = await resolveCatalogPayloadForPdf(entry);
    if (!payloadObj) {
      const msg = 'Este catálogo no tiene detalle guardado para reconstruir el PDF.';
      if (mode === 'view' && bodyEl) {
        bodyEl.innerHTML = '<div class="cm-empty">' + escapeHtml(msg) + '</div>';
      } else {
        showToast(msg);
      }
      return;
    }

    const res = await creatorMod.openSavedCatalogPdf(payloadObj, entry, { mode });
    if (!res || !res.ok) {
      const errMsg = cleanStr(res && res.error) || 'No se pudo generar el PDF.';
      if (mode === 'view' && bodyEl) {
        bodyEl.innerHTML = '<div class="cm-empty">' + escapeHtml(errMsg) + '</div>';
      } else {
        showToast(errMsg);
      }
      return;
    }

    if (mode === 'download') {
      showToast('PDF descargado: ' + (res.fileName || 'Catálogo.pdf'));
      return;
    }

    if (res.method === 'android_view') {
      if (modal) modal.classList.add('cm-hidden');
      showToast('Abriendo PDF en visor nativo…');
      return;
    }

    if (typeof creatorMod.openCatalogViewer === 'function') {
      if (modal) modal.classList.add('cm-hidden');
      const vRes = creatorMod.openCatalogViewer({
        kind: 'pdf',
        blobUrl: res.blobUrl || '',
        revokeBlobUrlOnClose: Boolean(res.blobUrl),
        html: res.html || '',
        fileName: res.fileName || 'Catalogo_CREATA.pdf',
        title: cleanStr(entry.nombre || entry.id) || 'Catálogo PDF',
        onDownload: () => openCatalogPdfFromHistory(entry, 'download')
      });
      if (vRes && vRes.ok) return;
    }

    if (modal && bodyEl) {
      activeCatalogPdfState = {
        entry,
        blobUrl: res.blobUrl || '',
        fileName: res.fileName || 'Catalogo_CREATA.pdf',
        html: res.html || ''
      };
      if (res.blobUrl) {
        activeCatalogPdfBlobUrl = res.blobUrl;
        if (openTabBtn) openTabBtn.classList.remove('cm-hidden');
        if (dlBtn) dlBtn.disabled = false;
        bodyEl.innerHTML = `<iframe class="cm-hist-pdf-iframe" src="${escapeHtml(res.blobUrl)}" title="${escapeHtml(res.fileName || 'Catálogo PDF')}"></iframe>`;
      } else if (res.html) {
        if (dlBtn) dlBtn.disabled = false;
        bodyEl.innerHTML = `<iframe class="cm-hist-pdf-iframe" srcdoc="${escapeHtml(res.html)}" title="${escapeHtml(res.fileName || 'Catálogo PDF')}"></iframe>`;
      } else {
        bodyEl.innerHTML = '<div class="cm-empty">Vista previa no disponible; usa Descargar PDF.</div>';
      }
    }
  }

  function closeModal(kind) {
    if (kind === 'quote') {
      $('hist_quoteInspectModal')?.classList.add('cm-hidden');
      activeInspectedQuote = null;
    } else if (kind === 'photo') {
      $('hist_photoPreviewModal')?.classList.add('cm-hidden');
      activeInspectedPhoto = null;
    } else if (kind === 'catalog-pdf') {
      $('hist_catalogPdfModal')?.classList.add('cm-hidden');
      revokeActiveCatalogPdfBlobUrl();
      activeCatalogPdfState = null;
    } else if (kind === 'kevin-archive') {
      $('hist_kevinArchiveModal')?.classList.add('cm-hidden');
    } else if (kind === 'user-edit') {
      $('hist_userEditModal')?.classList.add('cm-hidden');
    } else if (kind === 'push247') {
      $('hist_push247Modal')?.classList.add('cm-hidden');
    }
    saveHistCheckpointNow();
  }
