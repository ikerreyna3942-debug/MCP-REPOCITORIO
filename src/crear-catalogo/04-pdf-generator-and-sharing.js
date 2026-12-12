  // Generación del documento PDF estrictamente NO interactivo: únicamente información del producto, logo y cantidad
  function buildPrintablePdfHtmlDocument() {
    const included = getIncludedItems();
    const logoSrc = getSafeLogoSrc();
    const docTitle = state.docName || 'Catálogo de productos';
    const pdfFileTitle = buildCatalogPdfFileBase();
    const totalPieces = included.reduce(function (acc, it) { return acc + getPartidaQty(it.id); }, 0);
    const catalogBodyHtml = renderCatalogItemsByTemplate(included);

    const introPagesHtml = state.includeIntroLogoPages
      ? [1, 2, 3].map(function (n) {
          return `
            <div class="pdf-intro-sheet">
              <div class="pdf-intro-center">
                ${logoSrc
                  ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA MUEBLES" class="pdf-intro-logo">`
                  : `<div style="font-size:12px;font-weight:800;letter-spacing:0.22em;">CREATA MUEBLES</div>`
                }
              </div>
              ${state.fields.piePagina ? `<div class="pdf-sheet-foot">${escapeHtml(docTitle)} · Hoja ${n}</div>` : ''}
            </div>
          `;
        }).join('')
      : '';

    const startPage = state.includeIntroLogoPages ? 4 : 1;

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(pdfFileTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700;800&display=swap">
  <style>
    @page { size: letter; margin: 12mm; }
    * { box-sizing: border-box; font-family: 'Raleway', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; color: #1A1816; }
    body { margin: 0; background: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h1, h2, h3, h4, .ccat-title-sz { font-size: 12px; }
    .pdf-intro-sheet {
      min-height: 248mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: relative;
      page-break-after: always;
      break-after: page;
    }
    .pdf-intro-center { display: flex; flex-direction: column; align-items: center; justify-content: center; flex: 1; }
    .pdf-intro-logo { width: 340px; max-width: 80%; height: auto; object-fit: contain; }
    .pdf-sheet-foot { width: 100%; text-align: right; color: #6F6860; font-weight: 700; padding-top: 6px; border-top: 1px solid #EFECE6; }
    .pdf-cat-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding-bottom: 8px; margin-bottom: 12px; border-bottom: 2px solid #252C32;
    }
    .ccat-grid-recuadro { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .ccat-item-card { border: 1px solid #E6E1D8; border-radius: 8px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .ccat-item-stage { height: 145px; padding: 8px; display: flex; align-items: center; justify-content: center; position: relative; border-bottom: 1px solid #EFECE6; }
    .ccat-item-stage img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .ccat-spec-cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; margin-top: 5px; }
    .ccat-spec-cell { background: #FAF8F4; border: 1px solid #EFECE6; border-radius: 5px; padding: 3px 5px; }
    .ccat-dossier-row { border: 1px solid #E6E1D8; border-radius: 8px; padding: 8px; margin-bottom: 7px; display: grid; grid-template-columns: 135px 1fr 140px; gap: 10px; align-items: center; break-inside: avoid; page-break-inside: avoid; }
    .ccat-editorial-row { border: 1px solid #E6E1D8; border-radius: 10px; overflow: hidden; margin-bottom: 10px; display: grid; grid-template-columns: 1fr 1fr; break-inside: avoid; page-break-inside: avoid; }
    .ccat-comp-table { width: 100%; border-collapse: collapse; }
    .ccat-comp-table th { background: #252C32; color: #FFFFFF; text-align: left; padding: 6px; font-weight: 800; }
    .ccat-comp-table td { padding: 6px; border-bottom: 1px solid #EFECE6; }
    .ccat-no-print, button, .ccat-btn, .ccat-link-actions, .ccat-qty-stepper { display: none !important; }
  </style>
</head>
<body>
  ${introPagesHtml}
  <section class="pdf-catalog-start">
    <header class="pdf-cat-head">
      <div>
        <h1 style="margin:0;font-weight:800;text-transform:uppercase;">${escapeHtml(docTitle)}</h1>
        ${state.clientTitle ? `<div style="font-weight:800;color:#A38251;">Cliente: ${escapeHtml(state.clientTitle)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:54px;object-fit:contain;">` : '<strong>CREATA MUEBLES</strong>'}
        <div style="color:#6F6860;font-weight:700;">${state.fields.piePagina ? ('Hoja ' + startPage + ' · ') : ''}${included.length} partidas · Cantidad total: ${totalPieces}</div>
      </div>
    </header>
    ${catalogBodyHtml}
  </section>
  <script>window.onload = function () { setTimeout(function () { window.focus(); window.print(); }, 320); };<\/script>
</body>
</html>`;
  }

  let _jsPdfLoadPromise = null;
  function ensureJsPdfLoaded() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
    if (window.jspdf && typeof window.jspdf.jsPDF === 'function') return Promise.resolve(window.jspdf.jsPDF);
    if (typeof window.jsPDF === 'function') return Promise.resolve(window.jsPDF);
    if (_jsPdfLoadPromise) return _jsPdfLoadPromise;
    const urls = [
      'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
    ];
    _jsPdfLoadPromise = new Promise(function (resolve) {
      let idx = 0;
      function tryNext() {
        if (window.jspdf && typeof window.jspdf.jsPDF === 'function') return resolve(window.jspdf.jsPDF);
        if (idx >= urls.length) return resolve(null);
        const s = document.createElement('script');
        s.src = urls[idx++];
        s.async = true;
        s.onload = function () {
          if (window.jspdf && typeof window.jspdf.jsPDF === 'function') resolve(window.jspdf.jsPDF);
          else if (typeof window.jsPDF === 'function') resolve(window.jsPDF);
          else tryNext();
        };
        s.onerror = function () { tryNext(); };
        (document.head || document.documentElement).appendChild(s);
      }
      tryNext();
    });
    return _jsPdfLoadPromise;
  }

  function pdfSafeText(v) {
    return String(v == null ? '' : v)
      .replace(/[\u2014\u2013]/g, '-')
      .replace(/\u00D7/g, 'x')
      .replace(/[\u2022\u00B7]/g, ' - ')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\uD800-\uDFFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePdfImageUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^data:image\//i.test(s) || /^blob:/i.test(s)) return s;
    if (/^https?:\/\/lh3\.googleusercontent\.com/i.test(s)) return s;
    const m = s.match(/[-\w]{25,}/);
    if (m && (s.indexOf('drive.google.com') !== -1 || !/^https?:\/\//i.test(s))) {
      return 'https://lh3.googleusercontent.com/d/' + m[0] + '=w800';
    }
    return s;
  }

  function loadImageForPdf(src, maxSidePx) {
    return new Promise(function (resolve) {
      if (!src || typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null);
      const raw = normalizePdfImageUrl(src);
      if (!raw || raw.indexOf('data:image/svg+xml') === 0) return resolve(null);
      let done = false;
      let tempObjUrl = '';
      const finish = function (val) {
        if (done) return;
        done = true;
        if (tempObjUrl) { try { URL.revokeObjectURL(tempObjUrl); } catch (e) {} }
        resolve(val);
      };
      const timer = setTimeout(function () { finish(null); }, 7000);

      function drawFromSrc(imgSrc, useCors) {
        try {
          const img = new Image();
          if (useCors) img.crossOrigin = 'anonymous';
          img.onload = function () {
            clearTimeout(timer);
            try {
              const nw = img.naturalWidth || img.width || 0;
              const nh = img.naturalHeight || img.height || 0;
              if (!nw || !nh) return finish(null);
              const cap = maxSidePx || 720;
              const ratio = Math.min(1, cap / Math.max(nw, nh));
              const cw = Math.max(1, Math.round(nw * ratio));
              const ch = Math.max(1, Math.round(nh * ratio));
              const cv = document.createElement('canvas');
              cv.width = cw;
              cv.height = ch;
              const ctx = cv.getContext('2d');
              if (!ctx) return finish(null);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, cw, ch);
              ctx.drawImage(img, 0, 0, cw, ch);
              const dataUrl = cv.toDataURL('image/jpeg', 0.86);
              finish({ dataUrl: dataUrl, w: cw, h: ch, format: 'JPEG' });
            } catch (e) {
              finish(null);
            }
          };
          img.onerror = function () { clearTimeout(timer); finish(null); };
          img.src = imgSrc;
        } catch (e) {
          clearTimeout(timer);
          finish(null);
        }
      }

      // Para URLs remotas, usar fetch CORS evita el conflicto con la caché <img> sin CORS de Chrome/Safari
      if (/^https?:\/\//i.test(raw) && typeof fetch === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        fetch(raw, { mode: 'cors', credentials: 'omit' }).then(function (resp) {
          if (!resp || !resp.ok) throw new Error('HTTP');
          return resp.blob();
        }).then(function (blob) {
          if (!blob || !blob.size) throw new Error('EMPTY');
          tempObjUrl = URL.createObjectURL(blob);
          drawFromSrc(tempObjUrl, false);
        }).catch(function () {
          drawFromSrc(raw, true);
        });
      } else {
        drawFromSrc(raw, !/^data:|^blob:/i.test(raw));
      }
    });
  }

  function loadLogoForPdf(src) {
    return new Promise(function (resolve) {
      if (!src || typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null);
      let done = false;
      const finish = function (val) { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(function () { finish(null); }, 4000);
      try {
        const img = new Image();
        if (!/^data:/i.test(src)) img.crossOrigin = 'anonymous';
        img.onload = function () {
          clearTimeout(timer);
          try {
            const cw = img.naturalWidth || img.width || 0;
            const ch = img.naturalHeight || img.height || 0;
            if (!cw || !ch) return finish(null);
            // Detectar si el logotipo es blanco sobre transparente y tintarlo a carbón #252C32 para fondo blanco del PDF
            const probe = document.createElement('canvas');
            probe.width = cw;
            probe.height = ch;
            const pctx = probe.getContext('2d');
            if (!pctx) return finish(null);
            pctx.drawImage(img, 0, 0, cw, ch);
            const idata = pctx.getImageData(0, 0, cw, ch).data;
            let opaqueCount = 0;
            let lightCount = 0;
            for (let i = 0; i < idata.length; i += 16) {
              const a = idata[i + 3];
              if (a > 40) {
                opaqueCount++;
                if (idata[i] > 210 && idata[i + 1] > 210 && idata[i + 2] > 210) lightCount++;
              }
            }
            const isLightLogo = opaqueCount > 0 && (lightCount / opaqueCount) > 0.7;

            const tintCv = document.createElement('canvas');
            tintCv.width = cw;
            tintCv.height = ch;
            const tctx = tintCv.getContext('2d');
            tctx.drawImage(img, 0, 0, cw, ch);
            if (isLightLogo) {
              tctx.globalCompositeOperation = 'source-in';
              tctx.fillStyle = '#252C32';
              tctx.fillRect(0, 0, cw, ch);
            }

            const outCv = document.createElement('canvas');
            outCv.width = cw;
            outCv.height = ch;
            const octx = outCv.getContext('2d');
            octx.fillStyle = '#FFFFFF';
            octx.fillRect(0, 0, cw, ch);
            octx.drawImage(tintCv, 0, 0, cw, ch);
            finish({ dataUrl: outCv.toDataURL('image/jpeg', 0.92), w: cw, h: ch, format: 'JPEG' });
          } catch (e) {
            finish(null);
          }
        };
        img.onerror = function () { clearTimeout(timer); finish(null); };
        img.src = src;
      } catch (e) {
        clearTimeout(timer);
        finish(null);
      }
    });
  }

  function drawPdfImageContain(pdf, imgObj, x, y, boxW, boxH) {
    if (!imgObj || !imgObj.dataUrl || !imgObj.w || !imgObj.h) return;
    const scale = Math.min(boxW / imgObj.w, boxH / imgObj.h);
    const dw = imgObj.w * scale;
    const dh = imgObj.h * scale;
    const dx = x + (boxW - dw) / 2;
    const dy = y + (boxH - dh) / 2;
    try {
      pdf.addImage(imgObj.dataUrl, imgObj.format || 'JPEG', dx, dy, dw, dh, undefined, 'FAST');
    } catch (e) {}
  }

  // Genera un archivo .pdf binario REAL (application/pdf) estrictamente SIN botones de Solicitar ni controles interactivos
  async function buildRealCatalogPdfBlob(includedOpt) {
    const JsPDFCtor = await ensureJsPdfLoaded();
    if (!JsPDFCtor) return null;
    const items = Array.isArray(includedOpt) ? includedOpt : getIncludedItems();
    const f = state.fields;
    const logoSrc = getSafeLogoSrc();
    const docTitle = pdfSafeText(state.docName || buildCatalogPdfFileBase().replace(/[-_]+/g, ' '));
    const fileName = buildCatalogPdfFileBase() + '.pdf';
    const totalPieces = items.reduce(function (acc, it) { return acc + getPartidaQty(it.id); }, 0);

    // Precarga paralela (lotes de 6) de logotipo + fotos de productos + muestras
    const logoImg = logoSrc ? await loadLogoForPdf(logoSrc) : null;
    const imgMap = {};
    const swatchMap = {};
    const batchSize = 6;
    for (let i = 0; i < items.length; i += batchSize) {
      const slice = items.slice(i, i + batchSize);
      await Promise.all(slice.map(async function (it) {
        if (it.image && !imgMap[it.id]) {
          imgMap[it.id] = await loadImageForPdf(it.image, 680);
        }
        if (f.muestra && it.swatchImage && !swatchMap[it.id]) {
          swatchMap[it.id] = await loadImageForPdf(it.swatchImage, 160);
        }
      }));
    }

    const pdf = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'letter', compress: true });
    const pageW = pdf.internal.pageSize.getWidth();   // 215.9 mm
    const pageH = pdf.internal.pageSize.getHeight();  // 279.4 mm
    const margin = 12;
    const contentW = pageW - margin * 2;
    const footerReserve = f.piePagina ? 10 : 4;
    const maxY = pageH - margin - footerReserve;

    // 3 hojas iniciales con logotipo CREATA (si está habilitado)
    let firstCatalogPage = true;
    if (state.includeIntroLogoPages) {
      for (let p = 0; p < 3; p++) {
        if (p > 0) pdf.addPage();
        if (logoImg) {
          drawPdfImageContain(pdf, logoImg, (pageW - 92) / 2, (pageH - 42) / 2, 92, 42);
        } else {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(18);
          pdf.setTextColor(37, 44, 50);
          pdf.text('CREATA MUEBLES', pageW / 2, pageH / 2, { align: 'center' });
        }
      }
      pdf.addPage();
    }

    function drawCatalogHeader(isFirst) {
      let y = margin;
      if (logoImg) {
        drawPdfImageContain(pdf, logoImg, pageW - margin - 38, y, 38, 13);
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(37, 44, 50);
      pdf.text(docTitle.toUpperCase().slice(0, 62), margin, y + 5.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      if (state.clientTitle) {
        pdf.setTextColor(163, 130, 81);
        pdf.text('Cliente: ' + pdfSafeText(state.clientTitle).slice(0, 56), margin, y + 10);
      } else if (isFirst) {
        pdf.setTextColor(111, 104, 96);
        pdf.text(items.length + ' partidas - Cantidad total: ' + totalPieces, margin, y + 10);
      }
      if (state.clientTitle && isFirst) {
        pdf.setTextColor(111, 104, 96);
        pdf.text(items.length + ' partidas - Cantidad total: ' + totalPieces, margin, y + 13.8);
        y += 16;
      } else {
        y += 14;
      }
      pdf.setDrawColor(37, 44, 50);
      pdf.setLineWidth(0.5);
      pdf.line(margin, y, pageW - margin, y);
      return y + 4.5;
    }

    let cursorY = drawCatalogHeader(firstCatalogPage);
    firstCatalogPage = false;

    function startNewCatalogPage() {
      pdf.addPage();
      cursorY = drawCatalogHeader(false);
    }

    if (state.templateId === 'recuadro') {
      const cols = 3;
      const gap = 4;
      const cardW = (contentW - gap * (cols - 1)) / cols;
      const cardH = 74;
      const stageH = 34;

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + cardH > maxY) startNewCatalogPage();
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const cy = cursorY;
          const pQty = getPartidaQty(it.id);
          const pNote = f.notaPartida ? pdfSafeText(getPartidaNote(it.id)) : '';
          const pairs = collectItemSpecPairs(it).slice(0, 6);

          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(230, 225, 216);
          pdf.setLineWidth(0.3);
          pdf.roundedRect(cx, cy, cardW, cardH, 2.2, 2.2, 'FD');

          // Foto
          drawPdfImageContain(pdf, imgMap[it.id], cx + 2.5, cy + 2.5, cardW - 5, stageH - 5);
          // Separador foto
          pdf.setDrawColor(239, 236, 230);
          pdf.line(cx, cy + stageH, cx + cardW, cy + stageH);

          // Insignia Cantidad
          pdf.setFillColor(37, 44, 50);
          pdf.roundedRect(cx + 2, cy + 2, 16, 4.6, 1.5, 1.5, 'F');
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(6.5);
          pdf.setTextColor(255, 255, 255);
          pdf.text('Cant: ' + pQty, cx + 10, cy + 5.2, { align: 'center' });

          // Muestra visual
          if (f.muestra && swatchMap[it.id]) {
            drawPdfImageContain(pdf, swatchMap[it.id], cx + cardW - 9, cy + stageH - 8.5, 6.5, 6.5);
          }

          // Cuerpo de datos (sin botones)
          let ty = cy + stageH + 4;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(26, 24, 22);
          const nameLines = pdf.splitTextToSize(pdfSafeText(it.name), cardW - 5).slice(0, 2);
          pdf.text(nameLines, cx + 2.5, ty);
          ty += nameLines.length * 3.1 + 0.5;

          if (pNote) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.5);
            pdf.setTextColor(111, 104, 96);
            pdf.text(pdf.splitTextToSize(pNote, cardW - 5).slice(0, 1), cx + 2.5, ty);
            ty += 3.1;
          }

          if (f.precio && Number(it.priceNum) > 0) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(8);
            pdf.setTextColor(163, 130, 81);
            pdf.text(pdfSafeText(formatItemPrice(it)), cx + 2.5, ty);
            ty += 3.6;
          }

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.4);
          pdf.setTextColor(74, 69, 63);
          for (let s = 0; s < pairs.length && ty < cy + cardH - 2.5; s++) {
            const line = pdfSafeText(pairs[s][0] + ': ' + pairs[s][1]);
            const split = pdf.splitTextToSize(line, cardW - 5).slice(0, 1);
            pdf.text(split, cx + 2.5, ty);
            ty += 2.9;
          }
        }
        cursorY += cardH + gap;
      }
    } else if (state.templateId === 'lista') {
      const rowH = 34;
      const gap = 3.5;
      const imgColW = 36;
      const priceColW = 36;
      const infoColW = contentW - imgColW - priceColW - 12;

      for (let i = 0; i < items.length; i++) {
        if (cursorY + rowH > maxY) startNewCatalogPage();
        const it = items[i];
        const ry = cursorY;
        const pQty = getPartidaQty(it.id);
        const pNote = f.notaPartida ? pdfSafeText(getPartidaNote(it.id)) : '';
        const pairs = collectItemSpecPairs(it);

        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(230, 225, 216);
        pdf.setLineWidth(0.3);
        pdf.roundedRect(margin, ry, contentW, rowH, 2.2, 2.2, 'FD');

        // Foto izquierda
        pdf.setFillColor(250, 248, 244);
        pdf.roundedRect(margin + 2.5, ry + 2.5, imgColW, rowH - 5, 1.5, 1.5, 'F');
        drawPdfImageContain(pdf, imgMap[it.id], margin + 3.5, ry + 3.5, imgColW - 2, rowH - 7);
        if (f.muestra && swatchMap[it.id]) {
          drawPdfImageContain(pdf, swatchMap[it.id], margin + imgColW - 5, ry + rowH - 9, 6, 6);
        }

        // Info central
        const ix = margin + imgColW + 5;
        let ty = ry + 6;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(37, 44, 50);
        const nm = pdf.splitTextToSize(pdfSafeText(it.name), infoColW).slice(0, 2);
        pdf.text(nm, ix, ty);
        ty += nm.length * 3.5 + 0.8;

        if (pNote) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.2);
          pdf.setTextColor(111, 104, 96);
          pdf.text(pdf.splitTextToSize(pNote, infoColW).slice(0, 1), ix, ty);
          ty += 3.3;
        }

        const specText = pairs.map(function (p) { return p[0] + ': ' + p[1]; }).join('  |  ');
        if (specText) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(74, 69, 63);
          const spLines = pdf.splitTextToSize(pdfSafeText(specText), infoColW).slice(0, 4);
          pdf.text(spLines, ix, ty);
        }

        // Caja oscura derecha (Precio y Cantidad)
        const px = pageW - margin - priceColW - 2.5;
        pdf.setFillColor(37, 44, 50);
        pdf.roundedRect(px, ry + 4, priceColW, rowH - 8, 2, 2, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(255, 255, 255);
        if (f.precio && Number(it.priceNum) > 0) {
          pdf.text(pdfSafeText(formatItemPrice(it)), px + priceColW / 2, ry + rowH / 2 - 1.5, { align: 'center' });
        }
        pdf.setFontSize(7.5);
        pdf.setTextColor(225, 219, 197);
        pdf.text('Cantidad: ' + pQty, px + priceColW / 2, ry + rowH / 2 + 4.5, { align: 'center' });

        cursorY += rowH + gap;
      }
    } else if (state.templateId === 'editorial') {
      const rowH = 54;
      const gap = 4.5;
      const imgW = contentW * 0.44;
      const infoW = contentW - imgW;

      for (let i = 0; i < items.length; i++) {
        if (cursorY + rowH > maxY) startNewCatalogPage();
        const it = items[i];
        const ry = cursorY;
        const isOdd = (i % 2 === 1);
        const imgX = isOdd ? (margin + infoW) : margin;
        const infoX = isOdd ? margin : (margin + imgW);
        const pQty = getPartidaQty(it.id);
        const pNote = f.notaPartida ? pdfSafeText(getPartidaNote(it.id)) : '';
        const pairs = collectItemSpecPairs(it).slice(0, 8);

        // Panel info cálido
        pdf.setFillColor(250, 248, 244);
        pdf.rect(infoX, ry, infoW, rowH, 'F');
        // Panel imagen blanco
        pdf.setFillColor(255, 255, 255);
        pdf.rect(imgX, ry, imgW, rowH, 'F');
        // Borde exterior de tarjeta
        pdf.setDrawColor(230, 225, 216);
        pdf.setLineWidth(0.35);
        pdf.roundedRect(margin, ry, contentW, rowH, 2.5, 2.5, 'S');

        drawPdfImageContain(pdf, imgMap[it.id], imgX + 4, ry + 4, imgW - 8, rowH - 8);
        if (f.muestra && swatchMap[it.id]) {
          drawPdfImageContain(pdf, swatchMap[it.id], imgX + imgW - 10, ry + rowH - 10, 7, 7);
        }

        let ty = ry + 8;
        const tx = infoX + 5;
        const tw = infoW - 10;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(37, 44, 50);
        const nm = pdf.splitTextToSize(pdfSafeText(it.name), tw).slice(0, 2);
        pdf.text(nm, tx, ty);
        ty += nm.length * 4 + 1;

        if (pNote) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.5);
          pdf.setTextColor(111, 104, 96);
          pdf.text(pdf.splitTextToSize(pNote, tw).slice(0, 1), tx, ty);
          ty += 3.6;
        }

        if (f.precio && Number(it.priceNum) > 0) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9.5);
          pdf.setTextColor(163, 130, 81);
          pdf.text(pdfSafeText(formatItemPrice(it)), tx, ty);
          ty += 4.8;
        }

        // Especificaciones en 2 columnas limpias
        const colW2 = (tw - 3) / 2;
        const allSpecs = pairs.concat([['Cantidad', String(pQty)]]);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.2);
        pdf.setTextColor(74, 69, 63);
        for (let s = 0; s < allSpecs.length; s += 2) {
          if (ty > ry + rowH - 4) break;
          const leftStr = pdfSafeText(allSpecs[s][0] + ': ' + allSpecs[s][1]);
          pdf.text(pdf.splitTextToSize(leftStr, colW2).slice(0, 1), tx, ty);
          if (allSpecs[s + 1]) {
            const rightStr = pdfSafeText(allSpecs[s + 1][0] + ': ' + allSpecs[s + 1][1]);
            pdf.text(pdf.splitTextToSize(rightStr, colW2).slice(0, 1), tx + colW2 + 3, ty);
          }
          ty += 3.7;
        }

        cursorY += rowH + gap;
      }
    } else {
      // Plantilla 4: Tabla Comparativa (sin botones, con todas las columnas seleccionadas)
      const showExtraPdfCol = Boolean(f.sku || f.categoria || f.subcategoria || f.rawType || f.variantLabel || f.materials || f.desgloseStock || f.stockSucursal);
      const colsDef = [
        { key: 'foto', label: 'FOTO', w: 16 },
        { key: 'producto', label: 'PRODUCTO', w: 46 }
      ];
      if (f.modelo) colsDef.push({ key: 'modelo', label: 'MODELO', w: 20 });
      if (f.medidas) colsDef.push({ key: 'medidas', label: 'MEDIDAS', w: 26 });
      if (f.tela || f.colorTela) colsDef.push({ key: 'tela', label: 'TELA / COLOR', w: 28 });
      if (f.madera || f.colorMadera) colsDef.push({ key: 'madera', label: 'MADERA', w: 20 });
      if (showExtraPdfCol) colsDef.push({ key: 'extras', label: 'DETALLES', w: 30 });
      colsDef.push({ key: 'cantidad', label: 'CANT.', w: 12 });
      if (f.precio) colsDef.push({ key: 'precio', label: 'PRECIO', w: 22 });

      const rawSum = colsDef.reduce(function (a, c) { return a + c.w; }, 0);
      const scaleW = contentW / rawSum;
      colsDef.forEach(function (c) { c.w = c.w * scaleW; });

      function drawTableHeader() {
        const hh = 7;
        pdf.setFillColor(37, 44, 50);
        pdf.rect(margin, cursorY, contentW, hh, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.6);
        pdf.setTextColor(255, 255, 255);
        let x = margin;
        colsDef.forEach(function (c) {
          pdf.text(c.label, x + 1.5, cursorY + 4.7);
          x += c.w;
        });
        cursorY += hh;
      }

      drawTableHeader();
      const rowH = 16;
      for (let i = 0; i < items.length; i++) {
        if (cursorY + rowH > maxY) {
          startNewCatalogPage();
          drawTableHeader();
        }
        const it = items[i];
        const pQty = getPartidaQty(it.id);
        const pNote = f.notaPartida ? pdfSafeText(getPartidaNote(it.id)) : '';
        const extraParts = [];
        if (f.sku && hasVal(it.sku)) extraParts.push('SKU: ' + it.sku);
        if (f.categoria && hasVal(it.mainCategory)) extraParts.push(it.mainCategory);
        if (f.subcategoria && hasVal(it.subCategory)) extraParts.push(it.subCategory);
        if (f.rawType && hasVal(it.rawType)) extraParts.push('Tipo: ' + it.rawType);
        if (f.variantLabel && hasVal(it.variantLabel)) extraParts.push('Var: ' + it.variantLabel);
        if (f.materials && hasVal(it.materials)) extraParts.push('Mat: ' + it.materials);
        if (f.desgloseStock) extraParts.push('Bod ' + (it.bodegaQty || 0) + '/Piso ' + (it.pisoQty || 0) + '/LPPT ' + (it.lpptQty || 0));
        if (f.stockSucursal && hasVal(it.branchStockText)) extraParts.push(it.branchStockText);
        if (i % 2 === 1) {
          pdf.setFillColor(250, 248, 244);
          pdf.rect(margin, cursorY, contentW, rowH, 'F');
        }
        pdf.setDrawColor(239, 236, 230);
        pdf.setLineWidth(0.25);
        pdf.line(margin, cursorY + rowH, pageW - margin, cursorY + rowH);

        let x = margin;
        colsDef.forEach(function (c) {
          if (c.key === 'foto') {
            drawPdfImageContain(pdf, imgMap[it.id], x + 1.2, cursorY + 1.2, c.w - 2.4, rowH - 2.4);
          } else {
            let txt = '';
            if (c.key === 'producto') txt = pdfSafeText(it.name) + (pNote ? (' (' + pNote + ')') : '');
            else if (c.key === 'modelo') txt = hasVal(it.model) ? pdfSafeText(it.model) : '-';
            else if (c.key === 'medidas') txt = hasVal(it.measures) ? pdfSafeText(it.measures) : '-';
            else if (c.key === 'tela') txt = pdfSafeText([f.tela ? it.fabric : '', f.colorTela ? it.fabricColor : ''].filter(hasVal).join(' - ') || '-');
            else if (c.key === 'madera') txt = pdfSafeText([f.madera ? it.wood : '', f.colorMadera ? it.woodColor : ''].filter(hasVal).join(' - ') || '-');
            else if (c.key === 'extras') txt = pdfSafeText(extraParts.join(' - ') || '-');
            else if (c.key === 'cantidad') txt = String(pQty);
            else if (c.key === 'precio') txt = Number(it.priceNum) > 0 ? pdfSafeText(formatItemPrice(it)) : '-';

            pdf.setFont('helvetica', (c.key === 'producto' || c.key === 'precio' || c.key === 'cantidad') ? 'bold' : 'normal');
            pdf.setFontSize(6.8);
            pdf.setTextColor(37, 44, 50);
            const lines = pdf.splitTextToSize(txt, c.w - 2.5).slice(0, 3);
            pdf.text(lines, x + 1.5, cursorY + 5);
          }
          x += c.w;
        });
        cursorY += rowH;
      }
    }

    // Pie de página con numeración (Hoja X / N) si está activado
    const totalPages = pdf.getNumberOfPages();
    if (f.piePagina) {
      for (let pg = 1; pg <= totalPages; pg++) {
        pdf.setPage(pg);
        pdf.setDrawColor(239, 236, 230);
        pdf.setLineWidth(0.25);
        pdf.line(margin, pageH - margin - 5.5, pageW - margin, pageH - margin - 5.5);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(111, 104, 96);
        pdf.text(docTitle.slice(0, 50) + '  -  Hoja ' + pg + ' / ' + totalPages, pageW - margin, pageH - margin - 1.5, { align: 'right' });
      }
    }

    const outBlob = pdf.output('blob');
    const sizeKb = Math.max(1, Math.round((outBlob && outBlob.size ? outBlob.size : 0) / 1024));
    return { blob: outBlob, fileName: fileName, pageCount: totalPages, sizeKb: sizeKb };
  }

  function preparePdfForResultModal(catalogId, incItems) {
    buildRealCatalogPdfBlob(incItems).then(function (built) {
      if (!state.resultModal || state.resultModal.id !== catalogId) return;
      if (built && built.blob) {
        state.resultModal.pdfBlob = built.blob;
        state.resultModal.pdfFileName = built.fileName;
        state.resultModal.pdfPages = built.pageCount || 0;
        state.resultModal.pdfSizeKb = built.sizeKb || 0;
        state.resultModal.pdfStatus = 'ready';
      } else {
        state.resultModal.pdfStatus = 'fallback';
      }
      render();
    }).catch(function (err) {
      reportCatalogError('CATALOGO_PREBUILD_PDF_ERR', (err && err.message) || String(err), catalogId);
      if (state.resultModal && state.resultModal.id === catalogId) {
        state.resultModal.pdfStatus = 'fallback';
        render();
      }
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve) {
      if (!blob || typeof FileReader === 'undefined') return resolve('');
      try {
        const fr = new FileReader();
        fr.onloadend = function () {
          const res = String(fr.result || '');
          const idx = res.indexOf(',');
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        fr.onerror = function () { resolve(''); };
        fr.readAsDataURL(blob);
      } catch (e) { resolve(''); }
    });
  }

  function triggerBlobPdfDownload(blob, fileName) {
    if (!blob) return false;
    const safeName = fileName || 'Catalogo_CREATA.pdf';
    // Puente nativo APK Android si está disponible
    if (typeof window !== 'undefined' && window.AndroidPdfBridge && typeof window.AndroidPdfBridge.savePdf === 'function') {
      blobToBase64(blob).then(function (b64) {
        if (b64) window.AndroidPdfBridge.savePdf(b64, safeName, false);
      });
      return true;
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { a.remove(); } catch (e) {}
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 10000);
      return true;
    } catch (e) {
      return false;
    }
  }

  function viewReadyCatalogPdf() {
    const rm = state.resultModal;
    if (!rm || !rm.pdfBlob) return false;
    if (typeof window !== 'undefined' && window.AndroidPdfBridge && typeof window.AndroidPdfBridge.viewPdf === 'function') {
      const fn = rm.pdfFileName || (buildCatalogPdfFileBase() + '.pdf');
      blobToBase64(rm.pdfBlob).then(function (b64) {
        if (b64) window.AndroidPdfBridge.viewPdf(b64, fn);
      });
      return true;
    }
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(rm.pdfBlob);
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(url, '_blank');
      }
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
      return true;
    }
    return false;
  }

  function dispatchReadyPdfSync(blob, fileName, opts) {
    const o = opts || {};
    if (o.shareWhatsApp) {
      // 1. Puente nativo Android APK (adjunta el archivo .pdf directo a WhatsApp)
      if (typeof window !== 'undefined' && window.AndroidPdfBridge && typeof window.AndroidPdfBridge.savePdf === 'function') {
        blobToBase64(blob).then(function (b64) {
          if (b64) window.AndroidPdfBridge.savePdf(b64, fileName, true);
        });
        showModuleToast('📄 Abriendo WhatsApp con el PDF adjunto...');
        return true;
      }
      // 2. Celular Android Chrome / iOS Safari: Web Share API SINCRÓNICO dentro del toque del usuario
      if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
        try {
          const pdfFile = new File([blob], fileName, { type: 'application/pdf' });
          if (navigator.canShare({ files: [pdfFile] })) {
            navigator.share({
              files: [pdfFile],
              title: o.docLabel || fileName.replace(/\.pdf$/i, '')
            }).then(function () {
              showModuleToast('✅ PDF compartido');
            }).catch(function (err) {
              if (err && err.name === 'AbortError') return;
              // Si el usuario no pudo compartir, descargar el archivo .pdf en el teléfono sin redirigir a texto plano
              triggerBlobPdfDownload(blob, fileName);
              showModuleToast('✅ PDF descargado en tu teléfono (' + fileName + ') — adjúntalo en WhatsApp');
            });
            return true;
          }
        } catch (e) {}
      }
      // 3. Escritorio PC: descargar el archivo .pdf primero y después abrir WhatsApp tras 700ms
      triggerBlobPdfDownload(blob, fileName);
      showModuleToast('✅ PDF descargado (' + fileName + ') — adjúntalo en WhatsApp');
      setTimeout(function () {
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open('https://wa.me/' + String(o.phone || '') + '?text=' + encodeURIComponent(o.message || ''), '_blank');
        }
      }, 700);
      return true;
    }

    if (triggerBlobPdfDownload(blob, fileName)) {
      showModuleToast('✅ PDF descargado: ' + fileName);
      return true;
    }
    return false;
  }

  function downloadRealCatalogPdf(opts) {
    const o = opts || {};
    const rm = state.resultModal;
    // Ruta rápida 0ms (síncrona dentro del toque del usuario — evita bloqueo de navigator.share y descargas en celular)
    if (rm && rm.pdfBlob) {
      return dispatchReadyPdfSync(rm.pdfBlob, rm.pdfFileName || (buildCatalogPdfFileBase() + '.pdf'), o);
    }
    showModuleToast('📄 Generando archivo PDF...');
    buildRealCatalogPdfBlob().then(function (built) {
      if (built && built.blob) {
        if (state.resultModal) {
          state.resultModal.pdfBlob = built.blob;
          state.resultModal.pdfFileName = built.fileName;
          state.resultModal.pdfPages = built.pageCount || 0;
          state.resultModal.pdfSizeKb = built.sizeKb || 0;
          state.resultModal.pdfStatus = 'ready';
          render();
        }
        if (o.shareWhatsApp) {
          // Tras espera asíncrona en celular, primero descargar el .pdf sin secuestrar la pantalla con wa.me de solo texto
          triggerBlobPdfDownload(built.blob, built.fileName);
          showModuleToast('✅ PDF listo y descargado (' + built.fileName + '). Toca de nuevo Enviar PDF para compartir directo.');
        } else {
          triggerBlobPdfDownload(built.blob, built.fileName);
          showModuleToast('✅ PDF descargado: ' + built.fileName);
        }
        return;
      }
      openPrintableCatalogPdf();
    }).catch(function (e) {
      reportCatalogError('CATALOGO_REAL_PDF_ERR', (e && e.message) || String(e), state.catalogId);
      openPrintableCatalogPdf();
    });
    return true;
  }

  function openPrintableCatalogPdf() {
    try {
      const htmlDoc = buildPrintablePdfHtmlDocument();
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        const w = window.open('', '_blank');
        if (w && w.document) {
          w.document.open();
          w.document.write(htmlDoc);
          w.document.close();
          return true;
        }
      }
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
        return true;
      }
      reportCatalogError('CATALOGO_PDF_WINDOW_BLOCKED', 'El navegador bloqueó la ventana de impresión del PDF.', state.catalogId);
      showModuleToast('Permite ventanas emergentes para descargar el PDF');
      return false;
    } catch (e) {
      reportCatalogError('CATALOGO_PDF_EXCEPTION', (e && e.message) || String(e), state.catalogId);
      showModuleToast('Error al generar el PDF');
      return false;
    }
  }

  function copyTextSafe(txt, okMsg) {
    if (!txt) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(txt).then(function () {
          showModuleToast(okMsg || 'Copiado al portapapeles');
        }).catch(function () {
          fallbackPromptCopy(txt, okMsg);
        });
        return;
      }
    } catch (e) {}
    fallbackPromptCopy(txt, okMsg);
  }

  // Copia el hipervínculo con SOLO el nombre asignado (HTML) + URL directa en texto plano como respaldo
  function copyCatalogHyperlinkSafe(url, displayLabel, okMsg) {
    if (!url) return;
    const label = String(displayLabel || buildCatalogLinkDisplayName()).trim();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined' && typeof Blob !== 'undefined') {
        const htmlStr = '<a href="' + escapeHtml(url) + '">' + escapeHtml(label) + '</a>';
        const item = new ClipboardItem({
          'text/html': new Blob([htmlStr], { type: 'text/html' }),
          'text/plain': new Blob([url], { type: 'text/plain' })
        });
        navigator.clipboard.write([item]).then(function () {
          showModuleToast(okMsg || ('🔗 Enlace "' + label + '" copiado'));
        }).catch(function () {
          copyTextSafe(url, okMsg || '🔗 Enlace copiado');
        });
        return;
      }
    } catch (e) {}
    copyTextSafe(url, okMsg || '🔗 Enlace copiado');
  }

  function fallbackPromptCopy(txt, okMsg) {
    try {
      if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showModuleToast(okMsg || 'Copiado');
      }
    } catch (e) {}
  }
