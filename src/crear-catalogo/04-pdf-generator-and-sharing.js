  // Generación del documento PDF estrictamente NO interactivo: únicamente logotipo CREATA arriba y los productos
  function buildPrintablePdfHtmlDocument() {
    const included = getIncludedItems();
    const normTpl = normalizeTemplateId(state.templateId);
    const isRecuadro = normTpl === 'recuadro';
    const f = state.fields;
    const logoSrc = getSafeLogoSrc();
    const pdfFileTitle = buildCatalogPdfFileBase();

    function buildRecuadroPrintPagesHtml(list) {
      const chunks = [];
      for (let i = 0; i < list.length; i += 12) {
        chunks.push(list.slice(i, i + 12));
      }
      if (!chunks.length) chunks.push([]);
      return chunks.map(function (pageItems, pIdx) {
        const isLast = pIdx === chunks.length - 1;
        return `<section class="pdf-page${isLast ? ' pdf-page-last' : ''}">
          <header class="pdf-cat-head">
            ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:14mm;max-width:44mm;object-fit:contain;">` : '<strong style="font-size:15pt;letter-spacing:0.18em;color:#252C32;">CREATA</strong>'}
          </header>
          <div class="ccat-grid-recuadro-12">
            ${pageItems.map(function (it) {
              const pairs = collectCompactRecuadroSpecPairs(it).slice(0, 3);
              return `<article class="ccat-item-card-12">
                <div class="ccat-item-stage-12">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div class="ccat-item-body-12">
                  <div class="ccat-item-name-12">${escapeHtml(it.name)}</div>
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-item-price-12">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                  ${pairs.map(function (pair) {
                    return `<div class="ccat-item-spec-12"><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                </div>
              </article>`;
            }).join('')}
          </div>
        </section>`;
      }).join('');
    }

    const bodySectionsHtml = isRecuadro
      ? buildRecuadroPrintPagesHtml(included)
      : `<section class="pdf-catalog-start">
          <header class="pdf-cat-head">
            ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:84px;max-width:70%;object-fit:contain;">` : '<strong style="letter-spacing:0.18em;">CREATA</strong>'}
          </header>
          ${renderCatalogItemsByTemplate(included)}
        </section>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(pdfFileTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700;800&display=swap">
  <style>
    @page { size: letter; margin: ${isRecuadro ? '8mm' : '12mm'}; }
    * { box-sizing: border-box; font-family: 'Raleway', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; color: #1A1816; }
    body { margin: 0; background: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h1, h2, h3, h4, .ccat-title-sz { font-size: 12px; }
    .pdf-page { break-after: page; page-break-after: always; }
    .pdf-page.pdf-page-last { break-after: auto; page-break-after: auto; }
    .pdf-cat-head { display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
    .pdf-page .pdf-cat-head { height: 14mm; margin-bottom: 3mm; }
    .ccat-grid-recuadro-12 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3mm; }
    .ccat-item-card-12 { height: 58mm; border: 0.3mm solid #E6E1D8; border-radius: 2.5mm; overflow: hidden; background: #FAF7F3; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; }
    .ccat-item-stage-12 { height: 34mm; padding: 1.5mm; background: #FFFFFF; border-bottom: 0.25mm solid #EFECE6; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ccat-item-stage-12 img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .ccat-item-body-12 { padding: 1.5mm 2.2mm; display: flex; flex-direction: column; gap: 0.6mm; overflow: hidden; flex: 1; }
    .ccat-item-name-12 { font-size: 7pt; line-height: 1.18; font-weight: 800; color: #1A1816; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-item-price-12 { font-size: 6.5pt; line-height: 1.15; font-weight: 800; color: #A38251; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-item-spec-12 { font-size: 5.8pt; line-height: 1.18; color: #4A453F; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ccat-item-spec-12 strong { font-size: 5.8pt; font-weight: 700; color: #36322D; }
    .ccat-grid-recuadro { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .ccat-item-card { border: 1px solid #E6E1D8; border-radius: 8px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .ccat-item-stage { height: 145px; padding: 8px; display: flex; align-items: center; justify-content: center; position: relative; border-bottom: 1px solid #EFECE6; }
    .ccat-item-stage img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .ccat-spec-cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; margin-top: 5px; }
    .ccat-spec-cell { background: #FAF8F4; border: 1px solid #EFECE6; border-radius: 5px; padding: 3px 5px; }
    .ccat-dossier-row { border: 1px solid #E6E1D8; border-radius: 8px; padding: 8px; margin-bottom: 7px; display: grid; grid-template-columns: 135px 1fr 150px; gap: 10px; align-items: center; break-inside: avoid; page-break-inside: avoid; }
    .ccat-dossier-img { height: 110px; background: #FAF8F4; border: 1px solid #EFECE6; border-radius: 7px; padding: 5px; display: flex; align-items: center; justify-content: center; }
    .ccat-dossier-price { background: #252C32; color: #FFFFFF; border-radius: 8px; padding: 8px; text-align: center; }
    .ccat-dossier-price * { color: #FFFFFF; }
    .ccat-editorial-row { border: 1px solid #E6E1D8; border-radius: 10px; overflow: hidden; margin-bottom: 10px; display: grid; grid-template-columns: 1fr 1fr; break-inside: avoid; page-break-inside: avoid; }
    .ccat-editorial-img { min-height: 180px; background: #FFFFFF; padding: 10px; display: flex; align-items: center; justify-content: center; }
    .ccat-editorial-info { padding: 12px; background: #FAF8F4; display: flex; flex-direction: column; justify-content: center; }
    .ccat-editorial-specs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
    .ccat-vitrina-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .ccat-vitrina-card { border: 1px solid #E6E1D8; border-radius: 10px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; background: #FFFFFF; }
    .ccat-vitrina-stage { height: 195px; padding: 10px; display: flex; align-items: center; justify-content: center; border-bottom: 1px solid #EFECE6; background: #FFFFFF; }
    .ccat-vitrina-stage img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .ccat-vitrina-body { padding: 9px 11px; background: #FAF8F4; }
    .ccat-no-print, button, .ccat-btn, .ccat-link-actions, .ccat-qty-stepper { display: none !important; }
  </style>
</head>
<body>
  ${bodySectionsHtml}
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
    if (/^https?:\/\/lh3\.googleusercontent\.com\/d\//i.test(s)) {
      return s.replace(/=w\d+\b/, '=w560');
    }
    if (/^https?:\/\/lh3\.googleusercontent\.com/i.test(s)) return s;
    const m = s.match(/[-\w]{25,}/);
    if (m && (s.indexOf('drive.google.com') !== -1 || !/^https?:\/\//i.test(s))) {
      return 'https://lh3.googleusercontent.com/d/' + m[0] + '=w560';
    }
    return s;
  }

  const PDF_IMG_CACHE_MAX = 140;
  const _pdfDecodedImgCache = new Map();
  const _pdfLogoDecodedCache = new Map();

  function yieldPdfMainThread() {
    if (typeof globalThis !== 'undefined' && globalThis.scheduler && typeof globalThis.scheduler.yield === 'function') {
      return globalThis.scheduler.yield();
    }
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function loadImageForPdf(src, maxSidePx) {
    return new Promise(function (resolve) {
      if (!src || typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null);
      const raw = normalizePdfImageUrl(src);
      if (!raw || raw.indexOf('data:image/svg+xml') === 0) return resolve(null);
      const cap = maxSidePx || 560;
      const cacheKey = raw.length < 320 ? (raw + '|' + cap) : '';
      if (cacheKey && _pdfDecodedImgCache.has(cacheKey)) {
        return resolve(_pdfDecodedImgCache.get(cacheKey));
      }
      let done = false;
      let tempObjUrl = '';
      const finish = function (val) {
        if (done) return;
        done = true;
        if (tempObjUrl) { try { URL.revokeObjectURL(tempObjUrl); } catch (e) {} }
        if (val && cacheKey) {
          if (_pdfDecodedImgCache.size >= PDF_IMG_CACHE_MAX) {
            const oldestKey = _pdfDecodedImgCache.keys().next().value;
            if (oldestKey) _pdfDecodedImgCache.delete(oldestKey);
          }
          _pdfDecodedImgCache.set(cacheKey, val);
        }
        resolve(val);
      };
      const timer = setTimeout(function () { finish(null); }, 4800);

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
              const dataUrl = cv.toDataURL('image/jpeg', 0.85);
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
      const logoCacheKey = String(src).slice(0, 180) + '|' + String(src).length;
      if (_pdfLogoDecodedCache.has(logoCacheKey)) {
        return resolve(_pdfLogoDecodedCache.get(logoCacheKey));
      }
      let done = false;
      const finish = function (val) {
        if (!done) {
          done = true;
          if (val) _pdfLogoDecodedCache.set(logoCacheKey, val);
          resolve(val);
        }
      };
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

  // Genera un archivo .pdf binario REAL (application/pdf) con ÚNICAMENTE el logotipo CREATA en esquina superior derecha y los productos
  async function buildRealCatalogPdfBlob(includedOpt) {
    const JsPDFCtor = await ensureJsPdfLoaded();
    if (!JsPDFCtor) return null;
    const items = Array.isArray(includedOpt) ? includedOpt : getIncludedItems();
    const f = state.fields;
    const normTpl = normalizeTemplateId(state.templateId);
    const isRecuadro = normTpl === 'recuadro';
    const logoSrc = getSafeLogoSrc();
    const fileName = buildCatalogPdfFileBase() + '.pdf';

    // Precarga paralela (lotes de 10 con caché LRU en memoria) de logotipo + fotos de productos
    const logoPromise = logoSrc ? loadLogoForPdf(logoSrc) : Promise.resolve(null);
    const imgMap = {};
    const imgCapPx = isRecuadro ? 480 : 560;
    const batchSize = 10;
    for (let i = 0; i < items.length; i += batchSize) {
      const slice = items.slice(i, i + batchSize);
      await Promise.all(slice.map(async function (it) {
        if (it.image && !imgMap[it.id]) {
          imgMap[it.id] = await loadImageForPdf(it.image, imgCapPx);
        }
      }));
      if (i + batchSize < items.length) {
        await yieldPdfMainThread();
      }
    }
    const logoImg = await logoPromise;

    const pdf = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'letter', compress: true });
    const pageW = pdf.internal.pageSize.getWidth();   // 215.9 mm
    const pageH = pdf.internal.pageSize.getHeight();  // 279.4 mm
    const margin = isRecuadro ? 8 : 12;
    const contentW = pageW - margin * 2;
    const maxY = pageH - margin;

    function fitPdfSingleLine(text, maxW) {
      const clean = pdfSafeText(text);
      if (!clean) return '';
      const lines = pdf.splitTextToSize(clean, maxW);
      if (lines.length <= 1) return lines[0] || clean;
      let base = String(lines[0] || clean).trim();
      const canMeasure = typeof pdf.getTextWidth === 'function';
      if (canMeasure) {
        while (base.length > 3 && pdf.getTextWidth(base + '...') > maxW) {
          base = base.slice(0, -1).trimEnd();
        }
      } else if (base.length > 4) {
        base = base.slice(0, -3).trimEnd();
      }
      return base + '...';
    }

    // Encabezado minimalista: logotipo CREATA compacto arriba
    function drawTopRightLogoOnly() {
      const y = margin;
      if (isRecuadro) {
        if (logoImg) {
          drawPdfImageContain(pdf, logoImg, (pageW - 44) / 2, y, 44, 14);
        } else {
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(37, 44, 50);
          pdf.setFontSize(15);
          pdf.text('CREATA', pageW / 2, y + 10, { align: 'center' });
        }
        return y + 17; // 8 + 14 + 3 = 25 mm
      }
      if (logoImg) {
        drawPdfImageContain(pdf, logoImg, (pageW - 70) / 2, y, 70, 24);
      } else {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(37, 44, 50);
        pdf.setFontSize(20);
        pdf.text('CREATA', pageW / 2, y + 14, { align: 'center' });
      }
      return y + 28;
    }

    let cursorY = drawTopRightLogoOnly();

    function startNewCatalogPage() {
      pdf.addPage();
      cursorY = drawTopRightLogoOnly();
    }

    if (isRecuadro) {
      // 3 columnas × 4 filas = 12 fichas por hoja Carta (25 + 4*58 + 3*3 = 266 mm <= 271.4 mm)
      const cols = 3;
      const gap = 3;
      const cardW = (contentW - gap * (cols - 1)) / cols; // ~64.63 mm
      const cardH = 58;
      const stageH = 34;

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + cardH > maxY) startNewCatalogPage();
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const cy = cursorY;
          const pairs = collectCompactRecuadroSpecPairs(it).slice(0, 3);

          pdf.setFillColor(250, 247, 243);
          pdf.setDrawColor(230, 225, 216);
          pdf.setLineWidth(0.28);
          pdf.roundedRect(cx, cy, cardW, cardH, 2.5, 2.5, 'FD');

          // Foto con margen interior compacto de 1.5 mm (caja ~61.6 × 31 mm)
          drawPdfImageContain(pdf, imgMap[it.id], cx + 1.5, cy + 1.5, cardW - 3, stageH - 3);
          pdf.setDrawColor(239, 236, 230);
          pdf.line(cx, cy + stageH, cx + cardW, cy + stageH);

          // Cuerpo de datos compacto (máx. 12 fichas por hoja)
          let ty = cy + stageH + 3.4;
          const textW = cardW - 4.4;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7);
          pdf.setTextColor(26, 24, 22);
          const nameLines = pdf.splitTextToSize(pdfSafeText(it.name), textW).slice(0, 2);
          pdf.text(nameLines, cx + 2.2, ty);
          ty += nameLines.length * 2.9 + 0.4;

          if (f.precio && Number(it.priceNum) > 0) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(6.5);
            pdf.setTextColor(163, 130, 81);
            const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), textW).slice(0, 2);
            pdf.text(pLines, cx + 2.2, ty);
            ty += pLines.length * 2.8 + 0.4;
          }

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(5.8);
          pdf.setTextColor(74, 69, 63);
          for (let s = 0; s < pairs.length && ty < cy + cardH - 2.0; s++) {
            const line = fitPdfSingleLine(pairs[s][0] + ': ' + pairs[s][1], textW);
            pdf.text(line, cx + 2.2, ty);
            ty += 2.65;
          }
        }
        cursorY += cardH + gap;
      }
    } else if (normTpl === 'lista') {
      const rowH = 35;
      const gap = 3.5;
      const imgColW = 38;
      const priceColW = f.precio ? 46 : 0;
      const infoColW = contentW - imgColW - priceColW - (priceColW ? 12 : 8);

      for (let i = 0; i < items.length; i++) {
        if (cursorY + rowH > maxY) startNewCatalogPage();
        const it = items[i];
        const ry = cursorY;
        const pairs = collectItemSpecPairs(it);

        pdf.setFillColor(250, 247, 243);
        pdf.setDrawColor(230, 225, 216);
        pdf.setLineWidth(0.3);
        pdf.roundedRect(margin, ry, contentW, rowH, 3, 3, 'FD');

        // Foto izquierda
        pdf.setFillColor(250, 248, 244);
        pdf.roundedRect(margin + 2.5, ry + 2.5, imgColW, rowH - 5, 1.5, 1.5, 'F');
        drawPdfImageContain(pdf, imgMap[it.id], margin + 3.5, ry + 3.5, imgColW - 2, rowH - 7);

        // Info central
        const ix = margin + imgColW + 5;
        let ty = ry + 6.5;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.8);
        pdf.setTextColor(37, 44, 50);
        const nm = pdf.splitTextToSize(pdfSafeText(it.name), infoColW).slice(0, 2);
        pdf.text(nm, ix, ty);
        ty += nm.length * 3.6 + 1;

        const specText = pairs.map(function (p) { return p[0] + ': ' + p[1]; }).join('  |  ');
        if (specText) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.1);
          pdf.setTextColor(74, 69, 63);
          const spLines = pdf.splitTextToSize(pdfSafeText(specText), infoColW).slice(0, 4);
          pdf.text(spLines, ix, ty);
        }

        // Caja oscura derecha (Precio)
        if (priceColW > 0 && Number(it.priceNum) > 0) {
          const px = pageW - margin - priceColW - 2.5;
          pdf.setFillColor(37, 44, 50);
          pdf.roundedRect(px, ry + 4, priceColW, rowH - 8, 2, 2, 'F');
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(255, 255, 255);
          const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), priceColW - 4).slice(0, 3);
          const startPy = ry + (rowH / 2) - ((pLines.length - 1) * 1.7) + 1;
          pdf.text(pLines, px + priceColW / 2, startPy, { align: 'center' });
        }

        cursorY += rowH + gap;
      }
    } else if (normTpl === 'editorial') {
      const rowH = 56;
      const gap = 4.5;
      const imgW = contentW * 0.45;
      const infoW = contentW - imgW;

      for (let i = 0; i < items.length; i++) {
        if (cursorY + rowH > maxY) startNewCatalogPage();
        const it = items[i];
        const ry = cursorY;
        const isOdd = (i % 2 === 1);
        const imgX = isOdd ? (margin + infoW) : margin;
        const infoX = isOdd ? margin : (margin + imgW);
        const pairs = collectItemSpecPairs(it).slice(0, 6);

        pdf.setFillColor(250, 248, 244);
        pdf.rect(infoX, ry, infoW, rowH, 'F');
        pdf.setFillColor(255, 255, 255);
        pdf.rect(imgX, ry, imgW, rowH, 'F');
        pdf.setDrawColor(230, 225, 216);
        pdf.setLineWidth(0.35);
        pdf.roundedRect(margin, ry, contentW, rowH, 2.5, 2.5, 'S');

        drawPdfImageContain(pdf, imgMap[it.id], imgX + 4, ry + 4, imgW - 8, rowH - 8);

        let ty = ry + 9;
        const tx = infoX + 5;
        const tw = infoW - 10;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(37, 44, 50);
        const nm = pdf.splitTextToSize(pdfSafeText(it.name), tw).slice(0, 2);
        pdf.text(nm, tx, ty);
        ty += nm.length * 4 + 1;

        if (f.precio && Number(it.priceNum) > 0) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8.8);
          pdf.setTextColor(163, 130, 81);
          const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), tw).slice(0, 2);
          pdf.text(pLines, tx, ty);
          ty += pLines.length * 3.8 + 1.5;
        }

        const colW2 = (tw - 3) / 2;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.2);
        pdf.setTextColor(74, 69, 63);
        for (let s = 0; s < pairs.length; s += 2) {
          if (ty > ry + rowH - 4) break;
          const leftStr = pdfSafeText(pairs[s][0] + ': ' + pairs[s][1]);
          pdf.text(pdf.splitTextToSize(leftStr, colW2).slice(0, 1), tx, ty);
          if (pairs[s + 1]) {
            const rightStr = pdfSafeText(pairs[s + 1][0] + ': ' + pairs[s + 1][1]);
            pdf.text(pdf.splitTextToSize(rightStr, colW2).slice(0, 1), tx + colW2 + 3, ty);
          }
          ty += 3.8;
        }

        cursorY += rowH + gap;
      }
    } else {
      // Plantilla 4: Galería Vitrina (2 columnas × 2 filas grandes por hoja Carta)
      const cols = 2;
      const gap = 5;
      const cardW = (contentW - gap) / 2;
      const cardH = 114;
      const stageH = 66;

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + cardH > maxY) startNewCatalogPage();
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const cy = cursorY;
          const pairs = collectItemSpecPairs(it).slice(0, 6);

          pdf.setFillColor(250, 247, 243);
          pdf.setDrawColor(230, 225, 216);
          pdf.setLineWidth(0.35);
          pdf.roundedRect(cx, cy, cardW, cardH, 3.5, 3.5, 'FD');

          // Escenario amplio de foto arriba
          drawPdfImageContain(pdf, imgMap[it.id], cx + 4, cy + 4, cardW - 8, stageH - 8);

          // Panel inferior cálido de información
          pdf.setFillColor(250, 248, 244);
          pdf.rect(cx + 0.4, cy + stageH, cardW - 0.8, cardH - stageH - 0.4, 'F');
          pdf.setDrawColor(239, 236, 230);
          pdf.setLineWidth(0.25);
          pdf.line(cx, cy + stageH, cx + cardW, cy + stageH);

          let ty = cy + stageH + 5.5;
          const tx = cx + 4;
          const tw = cardW - 8;

          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9);
          pdf.setTextColor(37, 44, 50);
          const nameLines = pdf.splitTextToSize(pdfSafeText(it.name), tw).slice(0, 2);
          pdf.text(nameLines, tx, ty);
          ty += nameLines.length * 3.8 + 0.8;

          if (f.precio && Number(it.priceNum) > 0) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(8.4);
            pdf.setTextColor(163, 130, 81);
            const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), tw).slice(0, 2);
            pdf.text(pLines, tx, ty);
            ty += pLines.length * 3.6 + 1.2;
          }

          const colW2 = (tw - 3) / 2;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.9);
          pdf.setTextColor(74, 69, 63);
          for (let s = 0; s < pairs.length && ty < cy + cardH - 3; s += 2) {
            const leftStr = pdfSafeText(pairs[s][0] + ': ' + pairs[s][1]);
            pdf.text(pdf.splitTextToSize(leftStr, colW2).slice(0, 1), tx, ty);
            if (pairs[s + 1]) {
              const rightStr = pdfSafeText(pairs[s + 1][0] + ': ' + pairs[s + 1][1]);
              pdf.text(pdf.splitTextToSize(rightStr, colW2).slice(0, 1), tx + colW2 + 3, ty);
            }
            ty += 3.5;
          }
        }
        cursorY += cardH + gap;
      }
    }

    const totalPages = pdf.getNumberOfPages();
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

  function getCatalogAndroidPdfBridge() {
    try {
      if (typeof window === 'undefined') return null;
      if (window.AndroidPdfBridge) return window.AndroidPdfBridge;
      if (window.parent && window.parent !== window && window.parent.AndroidPdfBridge) return window.parent.AndroidPdfBridge;
      if (window.top && window.top !== window && window.top.AndroidPdfBridge) return window.top.AndroidPdfBridge;
    } catch (e) {}
    return null;
  }

  function sendPdfToAndroidBridge(androidBridge, blob, safeName, mode) {
    if (!androidBridge || !blob) return false;
    const canChunk = typeof androidBridge.beginPdfChunk === 'function' &&
      typeof androidBridge.appendPdfChunk === 'function' &&
      typeof androidBridge.finishPdfChunk === 'function';
    if (canChunk && typeof blob.slice === 'function') {
      const tid = 'pdf_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
      const started = androidBridge.beginPdfChunk(tid, safeName, mode);
      if (started) {
        const CHUNK_BYTES = 192 * 1024; // múltiplo de 3 bytes para base64 limpio
        (async function () {
          try {
            let offset = 0;
            while (offset < blob.size) {
              const part = blob.slice(offset, Math.min(blob.size, offset + CHUNK_BYTES));
              const b64 = await blobToBase64(part);
              if (!b64 || !androidBridge.appendPdfChunk(tid, b64)) return;
              offset += CHUNK_BYTES;
            }
            androidBridge.finishPdfChunk(tid);
          } catch (eCh) {}
        })();
        return true;
      }
    }
    if (mode === 'view' && typeof androidBridge.viewPdf === 'function') {
      blobToBase64(blob).then(function (b64) { if (b64) androidBridge.viewPdf(b64, safeName); });
      return true;
    }
    if (typeof androidBridge.savePdf === 'function') {
      blobToBase64(blob).then(function (b64) { if (b64) androidBridge.savePdf(b64, safeName, mode === 'share'); });
      return true;
    }
    return false;
  }

  function isCatalogIosDevice() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? String(navigator.userAgent) : '';
      const platform = (typeof navigator !== 'undefined' && navigator.platform) ? String(navigator.platform) : '';
      const touchPts = (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints)) || 0;
      if (typeof navigator !== 'undefined' && navigator.standalone === true) return true;
      return /iPad|iPhone|iPod/i.test(ua) || (/MacIntel/i.test(platform) && touchPts > 1);
    } catch (e) {
      return false;
    }
  }

  function triggerBlobPdfDownload(blob, fileName) {
    if (!blob) return false;
    const safeName = /\.pdf$/i.test(String(fileName || '')) ? String(fileName) : (String(fileName || 'Catalogo_CREATA') + '.pdf');
    // Puente nativo APK Android si está disponible (incluyendo cuando corre dentro de iframe de app-creata)
    const androidBridge = getCatalogAndroidPdfBridge();
    if (androidBridge && (typeof androidBridge.beginPdfChunk === 'function' || typeof androidBridge.savePdf === 'function')) {
      return sendPdfToAndroidBridge(androidBridge, blob, safeName, 'download');
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
    try {
      const isIos = isCatalogIosDevice();
      if (isIos && typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
        const pdfFile = new File([blob], safeName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [pdfFile] })) {
          navigator.share({ files: [pdfFile], title: safeName }).catch(function (err) {
            if (err && err.name === 'AbortError') return;
            try {
              const fallbackUrl = URL.createObjectURL(blob);
              if (typeof window !== 'undefined' && typeof window.open === 'function') window.open(fallbackUrl, '_blank', 'noopener');
              setTimeout(function () { try { URL.revokeObjectURL(fallbackUrl); } catch (e2) {} }, 60000);
            } catch (eFb) {}
          });
          return true;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      if (isIos) {
        a.target = '_blank';
      } else {
        a.download = safeName;
      }
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { a.remove(); } catch (e) {}
      }, 400);
      setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 60000);
      return true;
    } catch (e) {
      return false;
    }
  }

  const SHARED_CATALOG_VIEWER_ID = 'ccatSharedCatalogViewerModal';
  let _sharedViewerOverlay = null;
  let _sharedViewerIframe = null;
  let _sharedViewerOwnedBlobUrl = '';
  let _sharedViewerMsgBound = false;

  function extractValidCatalogIdForPreview(catalogIdOpt, rawUrlOpt) {
    const direct = String(catalogIdOpt || '').trim();
    if (/^CAT-\d{8}-\d{4}$/.test(direct)) return direct;
    const raw = String(rawUrlOpt || '').trim();
    if (raw) {
      const m = raw.match(/(?:^|[?&#])(?:id|cat)=(CAT-\d{8}-\d{4})(?:&|$)/i);
      if (m && m[1]) return m[1].toUpperCase();
    }
    return '';
  }

  function buildSafeCatalogPreviewUrl(catalogIdOpt, rawUrlOpt) {
    const validId = extractValidCatalogIdForPreview(catalogIdOpt, rawUrlOpt);
    if (!validId) return '';
    return './catalogo-cliente.html?id=' + encodeURIComponent(validId) + '&preview=1';
  }

  function isCatalogViewerOpen() {
    if (_sharedViewerOverlay && _sharedViewerOverlay.parentNode) return true;
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      return Boolean(document.getElementById(SHARED_CATALOG_VIEWER_ID));
    }
    return false;
  }

  function closeCatalogViewer() {
    if (_sharedViewerOwnedBlobUrl) {
      try {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(_sharedViewerOwnedBlobUrl);
        }
      } catch (eRev) {}
      _sharedViewerOwnedBlobUrl = '';
    }
    if (_sharedViewerOverlay) {
      try {
        if (_sharedViewerOverlay.parentNode) _sharedViewerOverlay.parentNode.removeChild(_sharedViewerOverlay);
      } catch (eRm) {}
      _sharedViewerOverlay = null;
    } else if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      const stale = document.getElementById(SHARED_CATALOG_VIEWER_ID);
      if (stale && stale.parentNode) {
        try { stale.parentNode.removeChild(stale); } catch (eRm2) {}
      }
    }
    _sharedViewerIframe = null;
    return true;
  }

  function bindSharedViewerMessageListener() {
    if (_sharedViewerMsgBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    _sharedViewerMsgBound = true;
    window.addEventListener('message', function (ev) {
      if (!ev || !ev.data || ev.data.type !== 'creata:catalog-viewer-close') return;
      if (typeof window.location !== 'undefined' && window.location.origin && ev.origin !== window.location.origin) return;
      if (!_sharedViewerIframe || ev.source !== _sharedViewerIframe.contentWindow) return;
      closeCatalogViewer();
    });
  }

  function openCatalogViewer(opts) {
    const o = opts || {};
    const kind = o.kind === 'pdf' ? 'pdf' : 'link';

    if (kind === 'pdf' && o.blob) {
      const androidBridge = getCatalogAndroidPdfBridge();
      if (androidBridge && typeof androidBridge.viewPdf === 'function') {
        const fn = o.fileName || (buildCatalogPdfFileBase() + '.pdf');
        blobToBase64(o.blob).then(function (b64) {
          if (b64) androidBridge.viewPdf(b64, fn);
        });
        return { ok: true, method: 'android_view' };
      }
    }

    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') {
      return { ok: false, error: 'DOM no disponible' };
    }

    let iframeSrc = '';
    let iframeSrcdoc = '';
    let ownedBlobUrl = '';

    if (kind === 'link') {
      const validId = extractValidCatalogIdForPreview(o.catalogId, o.url);
      iframeSrc = buildSafeCatalogPreviewUrl(validId, o.url);
      if (!iframeSrc) {
        showModuleToast('No se pudo abrir el catálogo (ID inválido).');
        return { ok: false, error: 'ID de catálogo inválido' };
      }
      if (o.payloadObj && validId) {
        try {
          if (typeof sessionStorage !== 'undefined' && typeof sessionStorage.setItem === 'function') {
            sessionStorage.setItem('cc_payload_v1_' + validId, JSON.stringify({ ts: Date.now(), payload: o.payloadObj }));
          }
        } catch (eSeed) {}
      }
    } else {
      const isIos = isCatalogIosDevice();
      const htmlDoc = String(o.html || '').trim();
      let blobUrl = String(o.blobUrl || '').trim();
      if (!blobUrl && o.blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        try {
          blobUrl = URL.createObjectURL(o.blob);
          ownedBlobUrl = blobUrl;
        } catch (eBlob) {}
      } else if (blobUrl && o.revokeBlobUrlOnClose) {
        ownedBlobUrl = blobUrl;
      }
      if (isIos && htmlDoc) {
        iframeSrcdoc = htmlDoc;
        if (ownedBlobUrl) {
          try { URL.revokeObjectURL(ownedBlobUrl); } catch (eRevIos) {}
          ownedBlobUrl = '';
        }
      } else if (blobUrl) {
        iframeSrc = blobUrl;
      } else if (htmlDoc) {
        iframeSrcdoc = htmlDoc;
      } else {
        showModuleToast('Vista previa PDF no disponible; usa Descargar PDF.');
        return { ok: false, error: 'PDF sin contenido visible' };
      }
    }

    closeCatalogViewer();
    bindSharedViewerMessageListener();
    _sharedViewerOwnedBlobUrl = ownedBlobUrl;

    const overlay = document.createElement('div');
    overlay.id = SHARED_CATALOG_VIEWER_ID;
    overlay.className = 'ccat-no-print';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:120;display:flex;flex-direction:column;background:#F8F6F2;width:100%;height:100%;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(8px + env(safe-area-inset-top, 0px)) 12px 8px;background:#252C32;color:#FFFFFF;flex-shrink:0;border-bottom:1px solid rgba(255,255,255,0.12);';

    const leftWrap = document.createElement('div');
    leftWrap.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;flex:1;';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.id = 'ccatSharedViewerBackBtn';
    backBtn.textContent = '← Regresar a la app';
    backBtn.style.cssText = 'padding:6px 12px;border-radius:8px;border:1px solid #A38251;background:#A38251;color:#FFFFFF;font-family:inherit;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;';
    backBtn.onclick = function () { closeCatalogViewer(); };

    const titleEl = document.createElement('div');
    titleEl.textContent = String(o.title || (kind === 'pdf' ? 'Catálogo PDF' : 'Catálogo')).trim();
    titleEl.style.cssText = 'font-size:12px;font-weight:800;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;';

    leftWrap.appendChild(backBtn);
    leftWrap.appendChild(titleEl);
    header.appendChild(leftWrap);

    if (kind === 'pdf' && typeof o.onDownload === 'function') {
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.id = 'ccatSharedViewerDownloadBtn';
      dlBtn.textContent = '⬇️ Descargar PDF';
      dlBtn.style.cssText = 'padding:6px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.12);color:#FFFFFF;font-family:inherit;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;';
      dlBtn.onclick = function () { o.onDownload(); };
      header.appendChild(dlBtn);
    }

    const bodyWrap = document.createElement('div');
    bodyWrap.style.cssText = 'flex:1;min-height:0;position:relative;width:100%;height:100%;overflow:hidden;background:#F8F6F2;';

    const iframe = document.createElement('iframe');
    iframe.id = 'ccatSharedViewerIframe';
    iframe.title = titleEl.textContent;
    // CRÍTICO: position:relative (NUNCA fixed) para que getDeepestEmbeddedBackController en app-creata.js detecte offsetParent !== null
    iframe.style.cssText = 'position:relative;display:block;width:100%;height:100%;border:0;background:#FFFFFF;';
    if (iframeSrcdoc) {
      iframe.srcdoc = iframeSrcdoc;
    } else {
      iframe.src = iframeSrc;
    }

    bodyWrap.appendChild(iframe);
    overlay.appendChild(header);
    overlay.appendChild(bodyWrap);
    document.body.appendChild(overlay);

    _sharedViewerOverlay = overlay;
    _sharedViewerIframe = iframe;

    try {
      if (_ctx && typeof _ctx.onBackStatePush === 'function') {
        _ctx.onBackStatePush('catalog_viewer_modal');
      } else if (typeof window !== 'undefined' && typeof window.notifyInvBackStatePush === 'function') {
        window.notifyInvBackStatePush('catalog_viewer_modal');
      }
    } catch (ePush) {}

    return { ok: true, method: 'in_app_viewer', src: iframeSrc, usesSrcdoc: Boolean(iframeSrcdoc) };
  }

  function viewReadyCatalogPdf() {
    const rm = state.resultModal;
    if (!rm || !rm.pdfBlob) return false;
    const fn = rm.pdfFileName || (buildCatalogPdfFileBase() + '.pdf');
    let htmlFallback = '';
    try { htmlFallback = buildPrintablePdfHtmlDocument(); } catch (eH) {}
    const res = openCatalogViewer({
      kind: 'pdf',
      blob: rm.pdfBlob,
      html: htmlFallback,
      fileName: fn,
      title: rm.docName || fn,
      onDownload: function () { downloadRealCatalogPdf({ shareWhatsApp: false }); }
    });
    return Boolean(res && res.ok);
  }

  function dispatchReadyPdfSync(blob, fileName, opts) {
    const o = opts || {};
    if (o.shareWhatsApp) {
      // 1. Puente nativo Android APK (adjunta el archivo .pdf directo a WhatsApp)
      const androidBridge = getCatalogAndroidPdfBridge();
      if (androidBridge && typeof androidBridge.savePdf === 'function') {
        blobToBase64(blob).then(function (b64) {
          if (b64) androidBridge.savePdf(b64, fileName, true);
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

  // ---- Reconstrucción y visualización/descarga de PDFs guardados (usado desde Historial sin alterar borradores) ----
  function reconstructItemsFromSavedCatalogPayload(payloadObj) {
    const p = (payloadObj && typeof payloadObj === 'object') ? payloadObj : {};
    const out = [];
    const metaById = {};
    const rows = Array.isArray(p.d) ? p.d : [];
    const fallbackLiveItems = (typeof window !== 'undefined' && typeof window.getCatalogBuilderItems === 'function')
      ? normalizeBuilderItems(window.getCatalogBuilderItems())
      : (Array.isArray(state.allItems) && state.allItems.length ? state.allItems : []);
    const liveBySku = new Map();
    for (let i = 0; i < fallbackLiveItems.length; i++) {
      const it = fallbackLiveItems[i];
      if (!it || !it.sku) continue;
      const sk = String(it.sku).trim().toUpperCase();
      if (sk && !liveBySku.has(sk)) liveBySku.set(sk, it);
    }

    if (rows.length) {
      rows.forEach(function (r, idx) {
        if (!Array.isArray(r)) return;
        const sku = String(r[0] || '').trim().toUpperCase();
        const liveMatch = sku ? liveBySku.get(sku) : null;
        const id = (liveMatch && liveMatch.id) || ('SAVED_' + (sku || idx) + '_' + idx);
        const item = {
          id: id,
          sku: sku || String(idx + 1),
          name: String(r[1] || (liveMatch && liveMatch.name) || sku || 'Producto'),
          mainCategory: String(r[2] || (liveMatch && liveMatch.mainCategory) || ''),
          subCategory: String(r[3] || (liveMatch && liveMatch.subCategory) || ''),
          model: String(r[4] || (liveMatch && liveMatch.model) || ''),
          measures: String(r[5] || (liveMatch && liveMatch.measures) || ''),
          fabric: String(r[6] || (liveMatch && liveMatch.fabric) || ''),
          fabricColor: String(r[7] || (liveMatch && liveMatch.fabricColor) || ''),
          wood: String(r[8] || (liveMatch && liveMatch.wood) || ''),
          woodColor: String(r[9] || (liveMatch && liveMatch.woodColor) || ''),
          priceNum: Number(r[10]) || (liveMatch ? Number(liveMatch.priceNum) || 0 : 0),
          qty: Number(r[11]) || (liveMatch ? Number(liveMatch.qty) || 0 : 0),
          bodegaQty: Number(r[12]) || (liveMatch ? Number(liveMatch.bodegaQty) || 0 : 0),
          pisoQty: Number(r[13]) || (liveMatch ? Number(liveMatch.pisoQty) || 0 : 0),
          lpptQty: Number(r[14]) || (liveMatch ? Number(liveMatch.lpptQty) || 0 : 0),
          image: String(r[15] || (liveMatch && liveMatch.image) || PLACEHOLDER_SVG),
          swatchImage: String(r[16] || (liveMatch && liveMatch.swatchImage) || ''),
          rawType: String(r[19] || (liveMatch && liveMatch.rawType) || ''),
          variantLabel: String(r[20] || (liveMatch && liveMatch.variantLabel) || ''),
          branchStockText: String(r[22] || (liveMatch && liveMatch.branchStockText) || '')
        };
        out.push(item);
        metaById[id] = {
          qty: Math.max(1, Number(r[17]) || 1),
          note: String(r[18] || '')
        };
      });
    } else if (Array.isArray(p.s) && p.s.length) {
      p.s.forEach(function (skuRaw, idx) {
        const sku = String(skuRaw || '').trim().toUpperCase();
        if (!sku) return;
        const liveMatch = liveBySku.get(sku);
        if (liveMatch) {
          out.push(liveMatch);
          metaById[liveMatch.id] = { qty: 1, note: '' };
        } else {
          const id = 'SAVED_SKU_' + sku + '_' + idx;
          out.push({
            id: id,
            sku: sku,
            name: sku,
            mainCategory: '',
            subCategory: '',
            model: '',
            measures: '',
            fabric: '',
            fabricColor: '',
            wood: '',
            woodColor: '',
            priceNum: 0,
            qty: 0,
            bodegaQty: 0,
            pisoQty: 0,
            lpptQty: 0,
            image: PLACEHOLDER_SVG,
            swatchImage: '',
            rawType: '',
            variantLabel: '',
            branchStockText: ''
          });
          metaById[id] = { qty: 1, note: '' };
        }
      });
    }

    return { items: out, partidasMeta: metaById };
  }

  async function generateSavedCatalogPdf(payloadObj, metaEntry, opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const mode = o.mode === 'download' ? 'download' : 'view';
    const meta = (metaEntry && typeof metaEntry === 'object') ? metaEntry : {};
    let parsedPayload = payloadObj;
    if (typeof parsedPayload === 'string' && parsedPayload.trim()) {
      try { parsedPayload = JSON.parse(parsedPayload); } catch (eP) { parsedPayload = null; }
    }
    if (!parsedPayload || typeof parsedPayload !== 'object') {
      return { ok: false, error: 'Este catálogo no tiene detalle guardado para generar PDF.' };
    }

    const reconstructed = reconstructItemsFromSavedCatalogPayload(parsedPayload);
    if (!reconstructed.items.length) {
      return { ok: false, error: 'No se encontraron productos en este catálogo.' };
    }

    // Snapshot & restore builder state strictly inside try/finally so active drafts are never touched
    const prevSnapshot = {
      templateId: state.templateId,
      clientTitle: state.clientTitle,
      clientNote: state.clientNote,
      deliveryMode: state.deliveryMode,
      priceFormat: state.priceFormat,
      discountPct: state.discountPct,
      qtyMode: state.qtyMode,
      fields: Object.assign({}, state.fields),
      partidasMeta: state.partidasMeta
    };

    try {
      state.deliveryMode = 'pdf';
      if (parsedPayload.tp) state.templateId = normalizeTemplateId(parsedPayload.tp);
      state.clientTitle = String(parsedPayload.ct || meta.cliente || '').trim();
      state.clientNote = String(parsedPayload.cn || '').trim();
      state.priceFormat = String(parsedPayload.pf || 'normal');
      state.discountPct = Math.max(0, Math.min(100, Number(parsedPayload.dp) || 0));
      state.qtyMode = String(parsedPayload.qm || 'all_qty');
      if (Array.isArray(parsedPayload.f) && parsedPayload.f.length) {
        const onSet = {};
        parsedPayload.f.forEach(function (k) { onSet[k] = true; });
        const nextFields = {};
        FIELD_OPTIONS.forEach(function (fo) { nextFields[fo.key] = Boolean(onSet[fo.key]); });
        state.fields = nextFields;
      }
      state.partidasMeta = reconstructed.partidasMeta;

      const safeBase = String(parsedPayload.dn || meta.nombre || meta.id || buildCatalogPdfFileBase() || 'Catalogo_CREATA')
        .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ')
        .replace(/\s+/g, '-')
        .replace(/\.pdf$/i, '')
        .replace(/^-+|-+$/g, '')
        .slice(0, 70) || 'Catalogo_CREATA';
      const targetFileName = safeBase + '.pdf';

      const built = await buildRealCatalogPdfBlob(reconstructed.items);
      if (built && built.blob) {
        const finalFileName = targetFileName || built.fileName || 'Catalogo_CREATA.pdf';
        if (mode === 'download') {
          triggerBlobPdfDownload(built.blob, finalFileName);
          return {
            ok: true,
            method: 'download',
            fileName: finalFileName,
            pageCount: built.pageCount || 0,
            sizeKb: built.sizeKb || 0
          };
        }
        const androidBridge = getCatalogAndroidPdfBridge();
        if (androidBridge && typeof androidBridge.viewPdf === 'function') {
          const b64 = await blobToBase64(built.blob);
          if (b64) {
            androidBridge.viewPdf(b64, finalFileName);
            return {
              ok: true,
              method: 'android_view',
              fileName: finalFileName,
              pageCount: built.pageCount || 0,
              sizeKb: built.sizeKb || 0
            };
          }
        }
        const blobUrl = (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function')
          ? URL.createObjectURL(built.blob)
          : '';
        return {
          ok: true,
          method: 'blob',
          blob: built.blob,
          blobUrl: blobUrl,
          fileName: finalFileName,
          pageCount: built.pageCount || 0,
          sizeKb: built.sizeKb || 0
        };
      }

      // Fallback imprimible HTML si jsPDF no pudo cargar
      const htmlDoc = buildPrintablePdfHtmlDocument();
      return {
        ok: true,
        method: 'html_fallback',
        html: htmlDoc,
        fileName: targetFileName
      };
    } catch (errGen) {
      return {
        ok: false,
        error: (errGen && errGen.message) ? errGen.message : 'No se pudo generar el PDF del catálogo.'
      };
    } finally {
      state.templateId = prevSnapshot.templateId;
      state.clientTitle = prevSnapshot.clientTitle;
      state.clientNote = prevSnapshot.clientNote;
      state.deliveryMode = prevSnapshot.deliveryMode;
      state.priceFormat = prevSnapshot.priceFormat;
      state.discountPct = prevSnapshot.discountPct;
      state.qtyMode = prevSnapshot.qtyMode;
      state.fields = prevSnapshot.fields;
      state.partidasMeta = prevSnapshot.partidasMeta;
    }
  }

