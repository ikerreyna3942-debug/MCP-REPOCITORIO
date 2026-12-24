  // ---- Partidas (como Cotización): cantidad, nota y origen (Inventario / Catálogo / Cliente) ----
  function getPartidaQty(itemId) {
    const m = state.partidasMeta[itemId];
    return (m && Number(m.qty) > 0) ? Math.floor(Number(m.qty)) : 1;
  }
  function setPartidaQty(itemId, qty) {
    if (!itemId) return;
    const prev = state.partidasMeta[itemId] || { qty: 1, note: '', source: '' };
    state.partidasMeta[itemId] = { qty: Math.max(1, Math.min(999, Math.floor(Number(qty) || 1))), note: prev.note || '', source: prev.source || '' };
  }
  function getPartidaNote(itemId) {
    const m = state.partidasMeta[itemId];
    return (m && m.note) ? String(m.note) : '';
  }
  function setPartidaNote(itemId, note) {
    if (!itemId) return;
    const prev = state.partidasMeta[itemId] || { qty: 1, note: '', source: '' };
    state.partidasMeta[itemId] = { qty: prev.qty || 1, note: String(note || '').slice(0, 80), source: prev.source || '' };
  }
  function getPartidaSource(it) {
    if (!it) return 'Catálogo';
    const m = state.partidasMeta[it.id];
    if (m && m.source === 'cliente') return 'Cliente';
    if ((m && m.source === 'inventario') || state.pickedSkus[String(it.sku).toUpperCase()]) return 'Inventario';
    return 'Catálogo';
  }

  function getActiveMaxDiscountPct() {
    if (_ctx && typeof _ctx.getMaxDiscountPct === 'function') {
      const m = Number(_ctx.getMaxDiscountPct());
      if (!isNaN(m) && m >= 0) return m;
    }
    return 24;
  }

  function reportCatalogError(eventName, detail, ref) {
    const msg = String(detail || 'Error en módulo Catálogo');
    if (_ctx && typeof _ctx.logCatalogError === 'function') {
      try { _ctx.logCatalogError(eventName || 'CATALOGO_ERROR', msg, ref || state.catalogId || 'CREAR_CATALOGO'); } catch (e) {}
    } else if (typeof window !== 'undefined' && window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyFailure === 'function') {
      try {
        window.CreataLiveAlerts.notifyFailure({
          classification: 'FALLO DE CÓDIGO',
          module: 'CREAR_CATALOGO',
          event: eventName || 'CATALOGO_ERROR',
          status: '❌ ERROR',
          ref: ref || state.catalogId || 'CREAR_CATALOGO',
          detail: msg
        });
      } catch (e2) {}
    }
  }

  function buildCompactCatalogItemRow(it) {
    return [
      it.sku,
      it.name,
      it.mainCategory,
      it.subCategory,
      it.model,
      formatUniversalMeasures(it),
      it.fabric,
      it.fabricColor,
      it.wood,
      it.woodColor || '',
      Math.round((Number(it.priceNum) || 0) * 100) / 100,
      it.qty,
      it.bodegaQty,
      it.pisoQty,
      it.lpptQty,
      it.image === PLACEHOLDER_SVG ? '' : it.image,
      (it.swatchImage && !/^data:/i.test(String(it.swatchImage))) ? it.swatchImage : '',
      getPartidaQty(it.id),
      getPartidaNote(it.id),
      it.rawType || '',
      it.variantLabel || '',
      formatUniversalAcabados(it),
      it.branchStockText || ''
    ];
  }

  let _allItemsIdxRef = null;
  let _allItemsIdxLen = -1;
  let _allItemsBySkuMap = new Map();
  let _allItemsByIdMap = new Map();

  function ensureCatalogAllItemsIndex() {
    const arr = Array.isArray(state.allItems) ? state.allItems : [];
    if (_allItemsIdxRef === arr && _allItemsIdxLen === arr.length) return;
    _allItemsIdxRef = arr;
    _allItemsIdxLen = arr.length;
    const bySku = new Map();
    const byId = new Map();
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if (!it) continue;
      const sk = String(it.sku || '').trim().toUpperCase();
      if (sk && !bySku.has(sk)) bySku.set(sk, it);
      if (it.id && !byId.has(it.id)) byId.set(it.id, it);
    }
    _allItemsBySkuMap = bySku;
    _allItemsByIdMap = byId;
  }

  function getCatalogItemBySkuFast(skuRaw) {
    const sk = String(skuRaw || '').trim().toUpperCase();
    if (!sk) return null;
    ensureCatalogAllItemsIndex();
    return _allItemsBySkuMap.get(sk) || null;
  }

  function getCatalogItemByIdFast(idRaw) {
    if (!idRaw) return null;
    ensureCatalogAllItemsIndex();
    return _allItemsByIdMap.get(idRaw) || null;
  }

  function buildClientCatalogPayload(includedOpt, catalogIdOpt) {
    const included = includedOpt || getIncludedItems();
    const fieldKeysOn = FIELD_OPTIONS.filter(function (f) { return !!state.fields[f.key]; }).map(function (f) { return f.key; });
    const linkKeysOn = state.deliveryMode === 'pdf'
      ? []
      : LINK_OPTION_META.filter(function (lo) {
          if (lo.key === 'showSimilar') return Boolean(state.linkOpts.showSimilar && state.similarCount >= 1);
          return Boolean(state.linkOpts[lo.key]);
        }).map(function (lo) { return lo.key; });
    const sess = (_ctx && _ctx.session) ? _ctx.session : {};
    const maxDisc = getActiveMaxDiscountPct();
    const safeDisc = Math.max(0, Math.min(maxDisc, Number(state.discountPct) || 0));
    const sliceItems = included.slice(0, 60);
    const compactItems = sliceItems.map(buildCompactCatalogItemRow);

    // Mapa de 1..4 productos similares curados por el asesor para cada SKU incluido (cuando está activo)
    const simCountActive = (state.deliveryMode === 'url' && state.linkOpts.showSimilar && state.similarCount >= 1)
      ? Math.min(4, Math.max(1, Number(state.similarCount) || 1))
      : 0;
    const simBySku = {};
    if (simCountActive > 0) {
      sliceItems.forEach(function (it) {
        const sims = getEffectiveSimilarItemsForSku(it.sku, simCountActive);
        if (sims.length) {
          simBySku[String(it.sku).toUpperCase()] = sims.map(function (sIt) {
            return [
              sIt.sku,
              sIt.name,
              formatUniversalCategory(sIt),
              formatUniversalMeasures(sIt),
              formatUniversalAcabados(sIt),
              Math.round((Number(sIt.priceNum) || 0) * 100) / 100,
              Math.max(0, Number(sIt.qty) || 0),
              sIt.image === PLACEHOLDER_SVG ? '' : sIt.image
            ];
          });
        }
      });
    }

    // Productos ya seleccionados previamente por el cliente (guardados en botón aparte para no mezclarlos)
    const clientSavedRows = [];
    if (state.replyingToEntry && state.keepClientItemsInReply && Array.isArray(state.clientSelectedItems)) {
      state.clientSelectedItems.forEach(function (ci) {
        const sk = String((ci && ci.sku) || '').trim().toUpperCase();
        if (!sk) return;
        const found = getCatalogItemBySkuFast(sk);
        clientSavedRows.push([
          sk,
          (found && found.name) || (ci && ci.name) || sk,
          Math.max(1, Number(ci && ci.qty) || 1),
          found ? (Math.round((Number(found.priceNum) || 0) * 100) / 100) : 0,
          found ? (found.image === PLACEHOLDER_SVG ? '' : found.image) : '',
          found ? Math.max(0, Number(found.qty) || 0) : 99
        ]);
      });
    }

    const parentCid = (state.replyingToEntry && (state.replyingToEntry.parentId || state.replyingToEntry.id)) || '';

    const activeTplId = normalizeTemplateId(state.templateId);
    const activeLayout = getActiveTemplateLayout(activeTplId);

    const payloadOut = {
      v: 4,
      dn: resolveActiveCatalogDocName(),
      ct: state.clientTitle || '',
      cn: state.clientNote || '',
      wa: state.advisorWhatsapp || String(sess.whatsapp || sess.celular || sess.telefono || '').replace(/\D+/g, ''),
      cid: catalogIdOpt || state.catalogId || '',
      pcid: parentCid,
      an: String(sess.nombre || '').trim(),
      st: String(sess.erpStore || sess.branchLabel || '').trim(),
      tp: activeTplId,
      ly: { c: activeLayout.cols, r: activeLayout.rows },
      sm: state.sortMode,
      pf: safeDisc > 0 ? 'descuento' : state.priceFormat,
      dp: safeDisc,
      qm: state.qtyMode,
      bp: 0,
      sc: simCountActive,
      smMap: simBySku,
      cs: clientSavedRows,
      f: fieldKeysOn,
      lo: linkKeysOn,
      s: sliceItems.map(function (it) { return it.sku; }),
      d: compactItems
    };
    // Tamaño de foto (50..150 %) solo se guarda cuando difiere de 100 % (payloads por defecto intactos)
    const psPct = clampPhotoScalePct(state.photoScalePct);
    if (psPct !== 100) payloadOut.ps = psPct;
    return payloadOut;
  }

  // ---- Nombre del PDF y del Link del catálogo (estrictamente desde menú + → Configuración) ----
  const CATALOG_PDF_NAME_KEY = 'creata_inv_pdf_catalog_name_v1';
  const CATALOG_PDF_DEFAULT_PREFIX = 'Catalogo-de-productos-CREATA-muebles';
  const CATALOG_LINK_NAME_KEY = 'creata_inv_link_catalog_name_v1';
  const CATALOG_LINK_DEFAULT_NAME = 'CREATA Muebles';

  function buildCatalogPdfFileBase() {
    let prefix = CATALOG_PDF_DEFAULT_PREFIX;
    let incClient = true;
    try {
      const raw = localStorage.getItem(CATALOG_PDF_NAME_KEY);
      if (raw) {
        const pr = JSON.parse(raw) || {};
        const clean = String(pr.prefix || '').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, '-').replace(/\.pdf$/i, '').replace(/^-+|-+$/g, '').slice(0, 60);
        if (clean) prefix = clean;
        incClient = pr.includeClient !== false;
      }
    } catch (e) {}
    const cli = String(state.clientTitle || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
    return (incClient && cli) ? (prefix + '_' + cli) : prefix;
  }

  function buildCatalogLinkDisplayName() {
    let prefix = CATALOG_LINK_DEFAULT_NAME;
    let incClient = true;
    try {
      const raw = localStorage.getItem(CATALOG_LINK_NAME_KEY);
      if (raw) {
        const pr = JSON.parse(raw) || {};
        const clean = String(pr.prefix || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (clean) prefix = clean;
        incClient = pr.includeClient !== false;
      }
    } catch (e) {}
    const cli = String(state.clientTitle || '').trim();
    return (incClient && cli) ? (prefix + ' · ' + cli) : prefix;
  }

  function resolveActiveCatalogDocName() {
    if (state.deliveryMode === 'url') {
      return buildCatalogLinkDisplayName();
    }
    return buildCatalogPdfFileBase();
  }

  // URL corta y limpia con el nombre exacto configurado en Configuración (?n=<Nombre-Asignado>&id=CAT-YYYYMMDD-NNNN)
  function buildShareableClientCatalogUrl(includedOpt, catalogIdOpt) {
    const cid = catalogIdOpt || state.editingCatalogId || state.catalogId || genCatalogId();
    if (!state.catalogId) state.catalogId = cid;
    let baseUrl = PUBLIC_CANONICAL_CLIENT_URL;
    try {
      if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
        baseUrl = new URL('./catalogo-cliente.html', window.location.href).href.split('#')[0].split('?')[0];
      }
    } catch (e) {}
    const slug = buildCatalogLinkDisplayName()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
    return baseUrl + '?n=' + encodeURIComponent(slug || 'CREATA-Muebles') + '&id=' + encodeURIComponent(cid);
  }

  const CATALOG_SHORT_URL_CACHE_KEY = 'creata_cat_short_urls_v1';
  const _shortUrlMemCache = {};
  const _shortUrlInFlight = {};

  function getCachedShortUrl(cacheKey) {
    if (!cacheKey) return '';
    if (_shortUrlMemCache[cacheKey]) return _shortUrlMemCache[cacheKey];
    try {
      const all = JSON.parse(localStorage.getItem(CATALOG_SHORT_URL_CACHE_KEY) || '{}') || {};
      if (all[cacheKey] && /^https?:\/\//i.test(all[cacheKey])) {
        _shortUrlMemCache[cacheKey] = all[cacheKey];
        return all[cacheKey];
      }
    } catch (e) {}
    return '';
  }

  function saveCachedShortUrl(cacheKey, shortUrl) {
    if (!cacheKey || !shortUrl || !/^https?:\/\//i.test(shortUrl)) return;
    _shortUrlMemCache[cacheKey] = shortUrl;
    try {
      const all = JSON.parse(localStorage.getItem(CATALOG_SHORT_URL_CACHE_KEY) || '{}') || {};
      all[cacheKey] = shortUrl;
      const keys = Object.keys(all);
      if (keys.length > 80) {
        keys.slice(0, keys.length - 80).forEach(function (k) { delete all[k]; });
      }
      localStorage.setItem(CATALOG_SHORT_URL_CACHE_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  // Enmascara la URL larga de GitHub Pages en un enlace limpio y corto (is.gd) para WhatsApp con deduplicación en vuelo y timeout ágil
  async function shortenCatalogUrlForWhatsApp(fullUrl, catalogId, displayName) {
    const cleanFull = String(fullUrl || '').trim();
    if (!cleanFull) return '';
    if (/^https?:\/\/(is\.gd|tinyurl\.com|v\.gd)\//i.test(cleanFull)) return cleanFull;
    const cacheKey = String(catalogId || cleanFull);
    const cached = getCachedShortUrl(cacheKey);
    if (cached) return cached;
    if (typeof fetch !== 'function') return cleanFull;
    if (_shortUrlInFlight[cacheKey]) return _shortUrlInFlight[cacheKey];

    const baseName = String(displayName || buildCatalogLinkDisplayName() || 'CREATA_Muebles')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 18) || 'CREATA';
    const tail = String(catalogId || '').replace(/[^A-Za-z0-9]/g, '').slice(-4) || String(Math.floor(1000 + Math.random() * 9000));
    const customAlias = (baseName + '_' + tail).slice(0, 26);

    async function callIsGd(withAlias, timeoutMs) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = ctrl ? setTimeout(function () { timedOut = true; try { ctrl.abort(); } catch (e) {} }, timeoutMs || 1400) : null;
      try {
        let ep = 'https://is.gd/create.php?format=json&url=' + encodeURIComponent(cleanFull);
        if (withAlias) ep += '&shorturl=' + encodeURIComponent(customAlias);
        const res = await fetch(ep, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res || !res.ok) return { url: '', timedOut: timedOut };
        const data = await res.json();
        const su = (data && data.shorturl && /^https?:\/\//i.test(data.shorturl)) ? String(data.shorturl).trim() : '';
        return { url: su, timedOut: false };
      } catch (e) {
        return { url: '', timedOut: timedOut };
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    const job = (async function () {
      try {
        const first = await callIsGd(true, 1400);
        let shortened = first.url;
        if (!shortened && !first.timedOut) {
          const second = await callIsGd(false, 950);
          shortened = second.url;
        }
        if (shortened) {
          saveCachedShortUrl(cacheKey, shortened);
          return shortened;
        }
        return cleanFull;
      } finally {
        delete _shortUrlInFlight[cacheKey];
      }
    })();

    _shortUrlInFlight[cacheKey] = job;
    return job;
  }

  // ---- Historial de catálogos + ventana de resultado + análisis de respuestas ----
  const CATALOG_HIST_KEY = 'creata_catalogos_hist_v1';
  (function purgeLegacyCatalogHistoryOnce() {
    try {
      const flag = 'creata_catalogos_hist_purged_v2';
      if (!localStorage.getItem(flag)) {
        localStorage.removeItem(CATALOG_HIST_KEY);
        localStorage.setItem(flag, '1');
      }
    } catch (e) {}
  })();
  function catalogSignature(inc) {
    const raw = JSON.stringify([
      (inc || []).map(function (it) { return it.sku + ':' + getPartidaQty(it.id) + ':' + getPartidaNote(it.id); }).sort(),
      state.templateId, getActiveTemplateLayout().cols + 'x' + getActiveTemplateLayout().rows, state.deliveryMode, resolveActiveCatalogDocName(),
      state.clientTitle, state.sortMode, state.priceFormat, state.discountPct, state.qtyMode,
      Object.keys(state.fields).filter(function (k) { return state.fields[k]; }),
      state.deliveryMode === 'url' ? Object.keys(state.linkOpts).filter(function (k) { return state.linkOpts[k]; }) : [],
      state.includeIntroLogoPages
    ]);
    let h = 5381;
    for (let i = 0; i < raw.length; i++) h = ((h * 33) ^ raw.charCodeAt(i)) >>> 0;
    return String(h);
  }
  function fmtHistDate(v) {
    const t = String(v || '');
    if (!t) return '';
    if (/GMT|T\d\d:\d\d/.test(t)) {
      const d = new Date(t);
      if (!isNaN(d.getTime())) return d.toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    }
    return t.replace(/^(\d{1,2}\/\d{1,2})\/\d{4}/, '$1').replace(/:\d\d$/, '');
  }
  function readLocalCatalogHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(CATALOG_HIST_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeLocalCatalogHistory(list) {
    const cut = list.slice(0, 40);
    while (cut.length) {
      try { localStorage.setItem(CATALOG_HIST_KEY, JSON.stringify(cut)); return; } catch (e) { cut.pop(); }
    }
  }
  function genCatalogId() {
    const d = new Date();
    const ymd = String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return 'CAT-' + ymd + '-' + String(Math.floor(1000 + Math.random() * 9000));
  }
  function mergeCatalogHistory(serverItems) {
    const byId = {};
    readLocalCatalogHistory().forEach(function (h) { if (h && h.id) byId[h.id] = h; });
    (serverItems || []).forEach(function (h) {
      if (!h || !h.id) return;
      const loc = byId[h.id] || {};
      byId[h.id] = Object.assign({}, loc, {
        id: h.id,
        fecha: h.fecha || loc.fecha || '',
        tipo: String(h.tipo || loc.tipo || 'URL').toUpperCase(),
        nombre: h.nombre || loc.nombre || '',
        cliente: h.cliente || loc.cliente || '',
        asesor: h.asesor || loc.asesor || '',
        productos: h.productos || loc.productos || 0,
        estatus: h.estatus || loc.estatus || 'SIN RESPUESTA',
        fechaRespuesta: h.fechaRespuesta || loc.fechaRespuesta || '',
        respuesta: h.respuesta || loc.respuesta || '',
        url: h.url || loc.url || '',
        discountPct: (h.discountPct !== undefined ? h.discountPct : loc.discountPct) || 0
      });
    });
    return Object.keys(byId).map(function (k) { return byId[k]; }).sort(function (a, b) {
      return String(b.id).localeCompare(String(a.id));
    });
  }

  // ---- Parseo de respuesta del cliente + búsqueda enfocada en similares solicitados ----
  function parseCatalogClientReply(replyText) {
    const raw = String(replyText || '').trim();
    const likedItems = [];
    const seenSkus = {};
    const lineRe = /[•*-]\s*(\d+)\s*x\s*([^\n(]+?)\s*\(\s*SKU:\s*([A-Za-z0-9._-]+)\s*\)/gi;
    let m;
    while ((m = lineRe.exec(raw)) !== null) {
      const sku = String(m[3] || '').trim().toUpperCase();
      if (!sku) continue;
      if (seenSkus[sku]) {
        seenSkus[sku].qty += Math.max(1, parseInt(m[1], 10) || 1);
      } else {
        const entry = { sku: sku, qty: Math.max(1, parseInt(m[1], 10) || 1), name: String(m[2] || '').trim() };
        seenSkus[sku] = entry;
        likedItems.push(entry);
      }
    }
    const similarSkus = [];
    const simMatch = raw.match(/(?:iguales\/similares|similares)\s+a\s+SKU:\s*([^\n]+)/i);
    if (simMatch && simMatch[1]) {
      simMatch[1].split(/[,\s]+/).forEach(function (s) {
        const k = String(s || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
        if (k && similarSkus.indexOf(k) === -1) similarSkus.push(k);
      });
    }
    const msgMatch = raw.match(/(?:Mensaje|Duda|Comentario):\s*([^\n]+)/i);
    const clientComment = msgMatch ? String(msgMatch[1] || '').trim() : '';
    const cliMatch = raw.match(/Cliente:\s*([^\n•*]+?)(?=\s*(?:[•*]\s*\d+\s*x|Mensaje:|Duda:|Comentario:|✨|💬|iguales\/similares|Solicito|$))/i);
    const clientName = cliMatch ? String(cliMatch[1] || '').trim().replace(/[.:,\s]+$/, '') : '';
    return {
      rawText: raw,
      clientName: clientName,
      clientComment: clientComment,
      likedItems: likedItems,
      similarSkus: similarSkus
    };
  }

  function findComparableItemsForReply(parsed) {
    const p = parsed || { likedItems: [], similarSkus: [] };
    const excludeSkus = {};
    (p.likedItems || []).forEach(function (li) { excludeSkus[String(li.sku || '').toUpperCase()] = true; });
    (p.similarSkus || []).forEach(function (sk) { excludeSkus[String(sk || '').toUpperCase()] = true; });

    // Priorizar estrictamente los productos similares que solicitó el cliente; si no pidió similares, usar los seleccionados
    const targetSkus = (p.similarSkus && p.similarSkus.length)
      ? p.similarSkus
      : (p.likedItems || []).map(function (li) { return li.sku; });

    const baseItems = [];
    targetSkus.forEach(function (skRaw) {
      const sk = String(skRaw || '').toUpperCase();
      const found = getCatalogItemBySkuFast(sk);
      if (found && baseItems.indexOf(found) === -1) baseItems.push(found);
    });
    if (!baseItems.length) {
      return state.allItems.slice(0, 8).map(function (it) { return { item: it, score: 1, baseSku: '', reason: it.subCategory || '' }; });
    }
    const scored = [];
    state.allItems.forEach(function (cand) {
      const cSku = String(cand.sku || '').toUpperCase();
      if (excludeSkus[cSku]) return;
      let bestScore = 0;
      let reason = '';
      let bestBaseSku = '';
      for (let i = 0; i < baseItems.length; i++) {
        const b = baseItems[i];
        let sc = 0;
        const reasons = [];
        if (cand.subCategory && cand.subCategory === b.subCategory) { sc += 6; reasons.push(cand.subCategory); }
        else if (cand.mainCategory && cand.mainCategory === b.mainCategory) { sc += 2; reasons.push(cand.mainCategory); }
        if (cand.colorBucket && cand.colorBucket === b.colorBucket) { sc += 2; reasons.push(cand.colorBucket); }
        if (cand.wood && b.wood && cand.wood === b.wood && hasVal(cand.wood)) { sc += 2; reasons.push(cand.wood); }
        if (b.priceNum > 0 && cand.priceNum > 0) {
          const ratio = Math.abs(cand.priceNum - b.priceNum) / b.priceNum;
          if (ratio <= 0.25) { sc += 2; }
          else if (ratio <= 0.45) { sc += 1; }
        }
        if (sc > bestScore) {
          bestScore = sc;
          bestBaseSku = b.sku;
          reason = reasons.slice(0, 2).join(' · ') || 'Similar';
        }
      }
      if (bestScore >= 2) {
        scored.push({ item: cand, score: bestScore, baseSku: bestBaseSku, reason: reason });
      }
    });
    scored.sort(function (a, b) { return (b.score - a.score) || (a.item.priceNum - b.item.priceNum); });
    return scored.slice(0, 12);
  }

  function buildReplyDraftMessage(entry, parsed, selectedCompareSkus) {
    const cli = (parsed && parsed.clientName) || (entry && entry.cliente) || '';
    const lines = ['Hola' + (cli ? (' ' + cli) : '') + ', te comparto las opciones solicitadas:'];
    const selList = Object.keys(selectedCompareSkus || {}).filter(function (k) { return !!selectedCompareSkus[k]; });
    if (selList.length) {
      selList.forEach(function (sk) {
        const it = getCatalogItemBySkuFast(sk);
        if (!it) return;
        const specs = [formatUniversalMeasures(it), formatUniversalAcabados(it)].filter(Boolean).join(' · ');
        lines.push('• ' + it.name + ' (' + it.sku + ')' + (specs ? (' — ' + specs) : '') + (it.priceNum > 0 ? (' · ' + formatItemPrice(it)) : ''));
      });
    }
    return lines.join('\n');
  }

  // Agrupación en 1 solo espacio por cliente para no ensuciar la vista cuando un cliente responde o tiene varios envíos
  function resolveCatalogClientGroupInfo(entry) {
    const h = entry || {};
    const replied = /RESPOND/i.test(String(h.estatus || ''));
    const parsed = replied ? parseCatalogClientReply(h.respuesta) : null;
    const rawClient = String(h.cliente || (parsed && parsed.clientName) || '').trim();
    const cleanKey = normPlain(rawClient);
    if (cleanKey) {
      return {
        key: 'CLI:' + cleanKey,
        clientLabel: rawClient,
        isNamedClient: true,
        parsed: parsed,
        replied: replied
      };
    }
    const threadId = String((h.payload && h.payload.pcid) || h.parentId || h.id || '').trim();
    return {
      key: 'DOC:' + (threadId || h.id || 'CAT'),
      clientLabel: String(h.nombre || h.id || 'Catálogo sin cliente').trim(),
      isNamedClient: false,
      parsed: parsed,
      replied: replied
    };
  }

  function groupCatalogHistoryByClient(list) {
    const groupsMap = {};
    const groupsOrder = [];
    const seenMap = readSeenReplies();
    (list || []).forEach(function (h) {
      if (!h || !h.id) return;
      const info = resolveCatalogClientGroupInfo(h);
      let grp = groupsMap[info.key];
      if (!grp) {
        grp = {
          key: info.key,
          clientLabel: info.clientLabel,
          isNamedClient: info.isNamedClient,
          entries: [],
          repliedCount: 0,
          unseenCount: 0,
          latestEntry: h,
          latestRepliedEntry: null
        };
        groupsMap[info.key] = grp;
        groupsOrder.push(grp);
      }
      if (!grp.isNamedClient && info.isNamedClient) {
        grp.clientLabel = info.clientLabel;
        grp.isNamedClient = true;
      }
      grp.entries.push({ entry: h, parsed: info.parsed, replied: info.replied });
      if (info.replied) {
        grp.repliedCount++;
        if (!grp.latestRepliedEntry) grp.latestRepliedEntry = h;
        if (seenMap[h.id] !== (h.fechaRespuesta || '1')) grp.unseenCount++;
      }
    });
    return groupsOrder;
  }

  // ---- Aviso "1": respuestas de clientes aún no vistas ----
  const CAT_REPLIES_SEEN_KEY = 'creata_cat_replies_seen_v1';
  function readSeenReplies() {
    try { return JSON.parse(localStorage.getItem(CAT_REPLIES_SEEN_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function countUnseenReplies(list) {
    const seen = readSeenReplies();
    return (list || []).filter(function (h) {
      return h && /RESPOND/i.test(String(h.estatus || '')) && seen[h.id] !== (h.fechaRespuesta || '1');
    }).length;
  }
  function markRepliesSeen(list) {
    const seen = readSeenReplies();
    (list || []).forEach(function (h) {
      if (h && /RESPOND/i.test(String(h.estatus || ''))) seen[h.id] = h.fechaRespuesta || '1';
    });
    try { localStorage.setItem(CAT_REPLIES_SEEN_KEY, JSON.stringify(seen)); } catch (e) {}
    state.unseenReplies = 0;
    if (typeof window !== 'undefined' && typeof window.__creataRefreshCatalogBadge === 'function') {
      try { window.__creataRefreshCatalogBadge(0); } catch (eB) {}
    }
  }
  function replyBadgeHtml() {
    return state.unseenReplies > 0 ? ` <span class="ccat-mini-chip is-on">${state.unseenReplies}</span>` : '';
  }
  function refreshUnseenReplies() {
    if (!_ctx || typeof _ctx.catalogApi !== 'function') return;
    _ctx.catalogApi('list', { mine: true }).then(function (res) {
      if (!res || !res.ok) return;
      state.catReplies = mergeCatalogHistory(res.items);
      state.unseenReplies = countUnseenReplies(state.catReplies);
      if (typeof window !== 'undefined' && typeof window.__creataRefreshCatalogBadge === 'function') {
        try { window.__creataRefreshCatalogBadge(state.unseenReplies); } catch (eB) {}
      }
      if (_mountedRoot) render();
    }).catch(function () {});
  }

  function openResultModalForNewCatalog(forceRegenerate) {
    try {
      const inc = getIncludedItems();
      const sess = (_ctx && _ctx.session) ? _ctx.session : {};
      const sig = catalogSignature(inc);
      const isEditing = Boolean(state.editingCatalogId);
      const prev = !isEditing ? readLocalCatalogHistory().find(function (h) { return h && h.sig === sig; }) : null;
      if (prev && !forceRegenerate) {
        state.duplicateConfirmModal = { prev: prev, inc: inc };
        return;
      }
      state.duplicateConfirmModal = null;
      const newId = isEditing ? state.editingCatalogId : genCatalogId();
      state.catalogId = newId;
      state.lastGeneratedSig = sig;
      const tipo = state.deliveryMode === 'url' ? 'URL' : 'PDF';
      const resolvedDocName = resolveActiveCatalogDocName();
      state.docName = resolvedDocName;
      const shortUrl = tipo === 'URL' ? buildShareableClientCatalogUrl(inc, newId) : '';
      const payloadObj = buildClientCatalogPayload(inc, newId);
      const payloadJson = JSON.stringify(payloadObj);
      const commitLocalAndPostRegister = function (finalId, finalUrl, finalPayloadObj) {
        state.catalogId = finalId;
        const entry = {
          id: finalId,
          fecha: new Date().toLocaleString('es-MX'),
          tipo: tipo,
          nombre: resolvedDocName,
          cliente: state.clientTitle || '',
          asesor: String(sess.nombre || ''),
          productos: inc.length,
          estatus: 'SIN RESPUESTA',
          fechaRespuesta: '',
          respuesta: '',
          url: finalUrl,
          sig: sig,
          discountPct: finalPayloadObj.dp || 0,
          plantilla: ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || ''),
          payload: finalPayloadObj
        };
        const local = readLocalCatalogHistory();
        const existIdx = local.findIndex(function (h) { return h && h.id === finalId; });
        if (existIdx >= 0) {
          local[existIdx] = Object.assign({}, local[existIdx], entry, {
            estatus: local[existIdx].estatus || 'SIN RESPUESTA',
            fechaRespuesta: local[existIdx].fechaRespuesta || '',
            respuesta: local[existIdx].respuesta || ''
          });
        } else {
          local.unshift(entry);
        }
        writeLocalCatalogHistory(local);
        const cachedWaUrl = tipo === 'URL' ? getCachedShortUrl(finalId) : '';
        if (state.resultModal) {
          state.resultModal.id = finalId;
          state.resultModal.currentUrl = finalUrl;
          state.resultModal.waUrl = cachedWaUrl || '';
          state.resultModal.payloadObj = finalPayloadObj;
          state.resultModal.registerStatus = 'ready';
          state.resultModal.registerError = '';
        }
        if (tipo === 'URL' && finalUrl && !cachedWaUrl) {
          shortenCatalogUrlForWhatsApp(finalUrl, finalId, entry.nombre).then(function (masked) {
            if (masked && masked !== finalUrl) {
              if (state.resultModal && state.resultModal.id === finalId) {
                state.resultModal.waUrl = masked;
              }
              const curLocal = readLocalCatalogHistory();
              const idxL = curLocal.findIndex(function (h) { return h && h.id === finalId; });
              if (idxL >= 0) {
                curLocal[idxL].waUrl = masked;
                writeLocalCatalogHistory(curLocal);
              }
            }
          }).catch(function () {});
        }
        if (_ctx && typeof _ctx.notifyCatalogCreated === 'function') {
          _ctx.notifyCatalogCreated({
            catalogId: finalId,
            tipo: tipo,
            docName: entry.nombre,
            clientName: entry.cliente,
            count: inc.length,
            updated: isEditing
          });
        }
      };

      const hasCloudApi = Boolean(_ctx && typeof _ctx.catalogApi === 'function');
      const mustAwaitCloudForUrl = (tipo === 'URL' && hasCloudApi);
      state.resultModal = {
        id: newId,
        tipo: tipo,
        docName: resolvedDocName,
        clientTitle: state.clientTitle || '',
        count: inc.length,
        templateLabel: ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || ''),
        currentUrl: mustAwaitCloudForUrl ? '' : shortUrl,
        waUrl: mustAwaitCloudForUrl ? '' : (tipo === 'URL' ? (getCachedShortUrl(newId) || '') : ''),
        registerStatus: mustAwaitCloudForUrl ? 'saving' : 'ready',
        registerError: '',
        pdfStatus: tipo === 'PDF' ? 'building' : '',
        pdfBlob: null,
        pdfFileName: tipo === 'PDF' ? (buildCatalogPdfFileBase() + '.pdf') : '',
        pdfPages: 0,
        pdfSizeKb: 0,
        reused: false,
        updated: isEditing,
        payloadObj: payloadObj
      };

      if (tipo === 'PDF') {
        commitLocalAndPostRegister(newId, '', payloadObj);
        preparePdfForResultModal(newId, inc);
      } else if (!mustAwaitCloudForUrl) {
        commitLocalAndPostRegister(newId, shortUrl, payloadObj);
      }

      if (hasCloudApi) {
        const registerReqId = newId;
        _ctx.catalogApi('register', {
          catalogId: newId,
          tipo: tipo,
          docName: resolvedDocName,
          clientTitle: state.clientTitle || '',
          whatsapp: state.advisorWhatsapp,
          count: inc.length,
          url: shortUrl,
          payloadJson: payloadJson,
          updateExisting: isEditing
        }).then(function (res) {
          if (!res || !res.ok) {
            const errMsg = (res && res.error) || 'No se pudo registrar el catálogo en la nube';
            reportCatalogError('CATALOGO_REGISTER_ERROR', errMsg, registerReqId);
            if (mustAwaitCloudForUrl && state.resultModal && state.resultModal.id === registerReqId) {
              state.resultModal.registerStatus = 'error';
              state.resultModal.registerError = errMsg;
              if (_mountedRoot) render();
            }
            return;
          }
          const serverId = (res.catalogId && /^CAT-\d{8}-\d{4}$/.test(String(res.catalogId).trim()))
            ? String(res.catalogId).trim()
            : registerReqId;
          if (mustAwaitCloudForUrl) {
            const finalPayload = serverId !== registerReqId ? buildClientCatalogPayload(inc, serverId) : payloadObj;
            const finalUrl = buildShareableClientCatalogUrl(inc, serverId);
            commitLocalAndPostRegister(serverId, finalUrl, finalPayload);
            if (_mountedRoot) render();
          } else if (serverId !== registerReqId && state.resultModal && state.resultModal.id === registerReqId) {
            state.resultModal.id = serverId;
            state.catalogId = serverId;
          }
        }).catch(function (err) {
          const errMsg = (err && err.message) || String(err);
          reportCatalogError('CATALOGO_REGISTER_EXCEPTION', errMsg, registerReqId);
          if (mustAwaitCloudForUrl && state.resultModal && state.resultModal.id === registerReqId) {
            state.resultModal.registerStatus = 'error';
            state.resultModal.registerError = errMsg;
            if (_mountedRoot) render();
          }
        });
      }
    } catch (err) {
      reportCatalogError('CATALOGO_GENERATE_ERROR', (err && err.message) || String(err), state.catalogId);
      showModuleToast('Error al generar catálogo: ' + ((err && err.message) || 'Intenta de nuevo'));
    }
  }

  function renderClientPanelHtml() {
    const chosen = state.clientTitle
      ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;padding:6px 9px;border:1px solid var(--cc-border);border-radius:8px;background:#FFFFFF;">
           <span style="min-width:0;overflow-wrap:anywhere;"><strong>${escapeHtml(state.clientTitle)}</strong>${state.clientPhone ? ' · ' + escapeHtml(state.clientPhone) : ''}</span>
           <button type="button" class="ccat-btn" data-ccat-action="cli-clear" aria-label="Quitar cliente">✕</button>
         </div>` : '';
    if (state.clientMode === 'search') {
      const rows = (state.clientResults || []).map(function (c, i) {
        const sub = [c.telefono || c.celular, c.correo].filter(Boolean).join(' · ');
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 0;border-bottom:1px solid #EFECE6;">
            <span style="min-width:0;overflow-wrap:anywhere;"><strong>${escapeHtml(c.nombre || '')}</strong>${sub ? '<br><span style="color:var(--cc-muted);">' + escapeHtml(sub) + '</span>' : ''}</span>
            <button type="button" class="ccat-btn" data-ccat-action="cli-pick" data-idx="${i}">Elegir</button>
          </div>`;
      }).join('');
      return `
        <div style="display:flex;gap:6px;margin-top:6px;">
          <input type="search" id="ccatClientSearchInput" class="ccat-input" maxlength="80" placeholder="Nombre, teléfono, correo o No." value="${escapeHtml(state.clientQuery)}">
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="cli-search" ${state.clientBusy ? 'disabled' : ''}>${state.clientBusy ? 'Buscando...' : 'Buscar'}</button>
        </div>
        ${state.clientMsg ? `<div style="margin-top:4px;color:var(--cc-muted);">${escapeHtml(state.clientMsg)}</div>` : ''}
        ${rows ? `<div style="margin-top:4px;max-height:180px;overflow-y:auto;">${rows}</div>` : ''}
        ${chosen}`;
    }
    if (state.clientMode === 'create') {
      const n = state.clientNew || {};
      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin-top:6px;">
          <input type="text" id="ccatNewCliNombre" class="ccat-input" maxlength="90" placeholder="Nombre" value="${escapeHtml(n.nombre || '')}">
          <input type="tel" id="ccatNewCliTelefono" class="ccat-input" maxlength="24" placeholder="Teléfono" value="${escapeHtml(n.telefono || '')}">
          <input type="email" id="ccatNewCliCorreo" class="ccat-input" maxlength="90" placeholder="Correo" value="${escapeHtml(n.correo || '')}">
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="cli-create" ${state.clientBusy ? 'disabled' : ''}>${state.clientBusy ? 'Guardando...' : 'Guardar cliente'}</button>
        </div>
        ${state.clientMsg ? `<div style="margin-top:4px;color:var(--cc-muted);">${escapeHtml(state.clientMsg)}</div>` : ''}
        ${chosen}`;
    }
    return '';
  }

  function applyChosenClient(c) {
    state.clientTitle = String((c && (c.nombre || c.nombreCompleto)) || '').trim();
    state.clientPhone = String((c && (c.celular || c.telefono)) || '').trim();
    state.clientNote = '';
    state.clientResults = [];
    state.clientMsg = '';
  }

  const _ccatClientSearchCache = new Map();

  async function searchCatalogClients() {
    const q = String(state.clientQuery || '').trim();
    if (q.length < 2) { state.clientMsg = 'Escribe al menos 2 letras.'; render(); return; }
    if (!_ctx || typeof _ctx.clientApi !== 'function') { state.clientMsg = 'Búsqueda no disponible.'; render(); return; }
    const cacheKey = q.toLowerCase();
    const cached = _ccatClientSearchCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < 90000 && Array.isArray(cached.clients) && cached.clients.length > 0) {
      state.clientResults = cached.clients;
      state.clientMsg = '';
      rerenderPreservingInput('ccatClientSearchInput');
      return;
    }
    state.clientBusy = true; state.clientMsg = ''; render();
    try {
      const res = await _ctx.clientApi('inv_search_erp_clients', { query: q });
      if (res && res.authRequired) { state.clientMsg = 'Confirma tu sesión para buscar clientes.'; state.clientResults = []; }
      else if (!res || !res.ok) {
        state.clientMsg = (res && res.error) || 'S Mueblería no respondió.';
        state.clientResults = [];
        reportCatalogError('CATALOGO_CLIENT_SEARCH_ERROR', state.clientMsg);
      } else {
        state.clientResults = Array.isArray(res.clients) ? res.clients.slice(0, 15) : [];
        state.clientMsg = state.clientResults.length ? '' : 'Sin coincidencias.';
        if (state.clientResults.length) {
          _ccatClientSearchCache.set(cacheKey, { ts: Date.now(), clients: state.clientResults });
        }
      }
    } catch (e) {
      state.clientMsg = 'S Mueblería no respondió.';
      state.clientResults = [];
      reportCatalogError('CATALOGO_CLIENT_SEARCH_EXCEPTION', (e && e.message) || String(e));
    }
    state.clientBusy = false;
    rerenderPreservingInput('ccatClientSearchInput');
  }

  async function createCatalogClient() {
    const n = state.clientNew || {};
    const nombre = String(n.nombre || '').trim();
    const telefono = String(n.telefono || '').trim();
    if (!nombre) { state.clientMsg = 'Ingresa el nombre.'; render(); return; }
    if (!telefono) { state.clientMsg = 'Ingresa el teléfono.'; render(); return; }
    if (!_ctx || typeof _ctx.clientApi !== 'function') { state.clientMsg = 'Registro no disponible.'; render(); return; }
    state.clientBusy = true; state.clientMsg = 'Registrando cliente...'; render();
    try {
      const cliPayload = {
        nombre: nombre, paterno: '', materno: '', telefono: telefono, celular: telefono,
        correo: String(n.correo || '').trim(), empresa: '', rfc: '', calle: '', colonia: '', cp: '', ciudad: '', estado: ''
      };
      let res = await _ctx.clientApi('inv_create_erp_client', cliPayload);
      if (res && !res.ok && res.retryable === true) {
        state.clientMsg = 'Servidor ocupado · Reintentando guardar cliente...';
        render();
        await new Promise(function (r) { setTimeout(r, 2500); });
        res = await _ctx.clientApi('inv_create_erp_client', cliPayload);
      }
      if (res && res.ok && res.client) {
        _ccatClientSearchCache.clear();
        applyChosenClient(res.client);
        state.clientNew = { nombre: '', telefono: '', correo: '' };
      } else if (res && res.authRequired) {
        state.clientMsg = (res && res.error) || 'Confirma tu sesión para registrar clientes.';
      } else if (res && res.needsRedeploy) {
        state.clientMsg = 'Actualiza la implementación de Apps Script para habilitar el registro de clientes.';
      } else {
        state.clientMsg = (res && res.error) || 'No fue posible registrar al cliente.';
        reportCatalogError('CATALOGO_CLIENT_CREATE_ERROR', state.clientMsg);
      }
    } catch (e) {
      state.clientMsg = 'No fue posible registrar al cliente.';
      reportCatalogError('CATALOGO_CLIENT_CREATE_EXCEPTION', (e && e.message) || String(e));
    }
    state.clientBusy = false;
    render();
  }

  function renderDuplicateConfirmModalHtml() {
    const dc = state.duplicateConfirmModal;
    if (!dc || !dc.prev) return '';
    const prev = dc.prev;
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-dup-confirm">
        <div class="ccat-modal" style="max-width:440px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head" style="background:#9A3412;">
            <strong class="ccat-title-sz">⚠️ Aviso de seguridad · Archivo ya generado</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-dup-confirm" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
            <div style="font-weight:700;color:var(--cc-dark);line-height:1.45;">
              Ya generaste este mismo catálogo (${escapeHtml(prev.tipo || 'PDF')} · <strong>${escapeHtml(prev.id)}</strong>) anteriormente${prev.fecha ? (' el ' + escapeHtml(fmtHistDate(prev.fecha))) : ''}.
            </div>
            <div style="color:var(--cc-muted);line-height:1.4;">
              Para evitar duplicados, puedes abrir el archivo que ya generaste o confirmar si deseas generarlo de nuevo.
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-top:4px;">
              <button type="button" class="ccat-btn" data-ccat-action="close-dup-confirm">Cancelar</button>
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="confirm-dup-open">Abrir el existente</button>
              <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="confirm-dup-regen">Sí, generar de nuevo</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderResultModalHtml() {
    const rm = state.resultModal;
    const isUrl = (rm.tipo || (state.deliveryMode === 'url' ? 'URL' : 'PDF')) === 'URL';
    const regState = rm.registerStatus || 'ready';
    const shortUrl = rm.currentUrl || (isUrl && regState === 'ready' ? buildShareableClientCatalogUrl(null, rm.id) : '');
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-result">
        <div class="ccat-modal" style="max-width:460px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <div>
              <strong class="ccat-title-sz">${escapeHtml(rm.docName || state.docName)}</strong>
              <div style="color:#E1DBC5;">${regState === 'saving' ? 'Registrando...' : escapeHtml(rm.id || state.catalogId)} · ${isUrl ? '🔗 Link Interactivo' : '📄 PDF (No interactivo)'} · ${Number(rm.count) || 0} partidas</div>
            </div>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-result" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;">
            ${rm.updated && regState === 'ready' ? `<div style="padding:6px 9px;border-radius:8px;background:#EDF8F2;border:1px solid #B5E4CC;color:#146342;font-weight:700;">✓ URL actualizada manteniendo el mismo enlace (${escapeHtml(rm.id)}).</div>` : ''}
            ${rm.reused ? `<div style="padding:6px 9px;border-radius:8px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-weight:700;">ℹ️ Mostrando catálogo ya generado (${escapeHtml(rm.id)}).</div>` : ''}
            ${isUrl ? (regState === 'saving' ? `
              <div style="padding:14px 12px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);text-align:center;font-weight:700;color:var(--cc-muted);">
                ⏳ Registrando enlace en la nube...
              </div>
            ` : (regState === 'error' ? `
              <div style="padding:10px 12px;border-radius:8px;background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B;font-weight:700;">
                ⚠️ ${escapeHtml(rm.registerError || 'No se pudo registrar el catálogo. Revisa tu conexión e intenta de nuevo.')}
              </div>
              <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="retry-register-catalog">↻ Reintentar registro</button>
            ` : `
              <div style="padding:10px 12px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);text-align:center;">
                <button type="button" data-ccat-action="result-open-url" style="background:none;border:0;padding:0;cursor:pointer;font-family:inherit;font-weight:800;color:#1D4ED8;text-decoration:underline;font-size:12px;word-break:break-word;">🔗 ${escapeHtml(rm.docName || buildCatalogLinkDisplayName())}</button>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-copy-url">📋 Copiar enlace</button>
                <button type="button" class="ccat-btn ccat-btn-gold" style="flex:1;" data-ccat-action="result-send">📲 Enviar por WhatsApp</button>
              </div>
            `)) : `
              <div style="padding:8px 10px;border-radius:8px;background:${rm.pdfStatus === 'ready' ? '#EDF8F2' : '#FAF8F4'};border:1px solid ${rm.pdfStatus === 'ready' ? '#B5E4CC' : 'var(--cc-border)'};color:${rm.pdfStatus === 'ready' ? '#146342' : 'var(--cc-ink-2)'};font-weight:700;">
                ${rm.pdfStatus === 'building'
                  ? ('⏳ Generando documento PDF real' + (rm.templateLabel ? (' (' + escapeHtml(rm.templateLabel) + ')') : '') + '...')
                  : (rm.pdfStatus === 'ready'
                    ? ('✅ PDF listo: ' + escapeHtml(rm.pdfFileName || 'Catalogo.pdf') + (rm.pdfPages ? (' · ' + rm.pdfPages + ' hojas') : '') + (rm.pdfSizeKb ? (' · ' + rm.pdfSizeKb + ' KB') : '') + (rm.templateLabel ? (' · ' + escapeHtml(rm.templateLabel)) : ''))
                    : 'Documento PDF listo con logotipo CREATA, información de producto y cantidad (sin botones interactivos).')}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-download-pdf"${rm.pdfStatus === 'building' ? ' disabled' : ''}>⬇️ Descargar PDF</button>
                ${isKevinOwnerCatalogSession() ? '<button type="button" class="ccat-btn" data-ccat-action="generate-pdf-all-keys">📄 PDF (Todas las claves)</button>' : ''}
                <button type="button" class="ccat-btn ccat-btn-gold" style="flex:1;" data-ccat-action="result-send-pdf"${rm.pdfStatus === 'building' ? ' disabled' : ''}>📲 Enviar PDF por WhatsApp</button>
                ${rm.pdfStatus === 'ready' ? `<button type="button" class="ccat-btn" data-ccat-action="result-view-pdf" title="Abrir vista previa del PDF generado">👁️ Ver PDF</button>` : ''}
              </div>
            `}
            <div>
              <label style="display:block;font-weight:700;color:var(--cc-muted);margin-bottom:3px;">WhatsApp del cliente (opcional para enviar directo)</label>
              <input type="tel" id="ccatResultPhone" class="ccat-input" maxlength="24" placeholder="Ej. 9841234567" value="${escapeHtml(String(state.clientPhone || '').replace(/\D+/g, ''))}">
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px solid #EFECE6;">
              <button type="button" class="ccat-btn" data-ccat-action="go-home" title="Vacía la información actual y regresa al inicio">🏠 Regresar al inicio</button>
              <button type="button" class="ccat-btn" data-ccat-action="close-result">Seguir editando</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderInteractiveReplyCardsHtml(parsed) {
    const p = parsed || { likedItems: [], similarSkus: [], clientComment: '' };
    const liked = Array.isArray(p.likedItems) ? p.likedItems : [];
    const sims = Array.isArray(p.similarSkus) ? p.similarSkus : [];
    const comment = String(p.clientComment || '').trim();

    const likedCards = liked.map(function (li) {
      const sk = String(li.sku || '').toUpperCase();
      const found = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === sk; });
      const img = (found && found.image) || PLACEHOLDER_SVG;
      return `
        <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 7px;border-radius:8px;background:#FFFFFF;border:1px solid #B5E4CC;">
          <img src="${escapeHtml(img)}" alt="" style="width:32px;height:32px;object-fit:contain;border-radius:5px;background:#FAF8F4;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
          <div style="min-width:0;">
            <div style="font-weight:800;color:var(--cc-dark);max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml((found && found.name) || li.name || sk)}</div>
            <div style="display:flex;align-items:center;gap:4px;">
              <span style="color:var(--cc-muted);font-weight:700;">${escapeHtml(sk)}</span>
              <span style="padding:1px 5px;border-radius:999px;background:#146342;color:#FFF;font-weight:800;">×${Number(li.qty) || 1}</span>
            </div>
          </div>
        </div>`;
    }).join('');

    const simCards = sims.map(function (skRaw) {
      const sk = String(skRaw || '').toUpperCase();
      const found = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === sk; });
      const img = (found && found.image) || PLACEHOLDER_SVG;
      return `
        <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 7px;border-radius:8px;background:#FFFFFF;border:1px solid #E0917A;">
          <img src="${escapeHtml(img)}" alt="" style="width:32px;height:32px;object-fit:contain;border-radius:5px;background:#FAF8F4;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
          <div style="min-width:0;">
            <div style="font-weight:800;color:var(--cc-dark);max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml((found && found.name) || sk)}</div>
            <div style="display:flex;align-items:center;gap:4px;">
              <span style="color:var(--cc-muted);font-weight:700;">${escapeHtml(sk)}</span>
              <span style="padding:1px 5px;border-radius:999px;background:#E0917A;color:#252C32;font-weight:800;">💬 Similares</span>
            </div>
          </div>
        </div>`;
    }).join('');

    return `
      <div style="display:flex;flex-direction:column;gap:6px;padding:7px 9px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);">
        ${comment ? `
          <div style="padding:6px 8px;border-radius:7px;background:#FFFFFF;border-left:3px solid var(--cc-gold);font-weight:700;color:var(--cc-dark);">
            💬 “${escapeHtml(comment)}”
          </div>
        ` : ''}
        ${(likedCards || simCards) ? `
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${likedCards}${simCards}
          </div>
        ` : (!comment ? `<div style="color:var(--cc-ink-2);font-weight:700;">${escapeHtml(p.rawText || 'Respuesta recibida')}</div>` : '')}
      </div>`;
  }

  function renderReplyModalHtml() {
    const rep = state.replyModal;
    if (!rep || !rep.entry) return '';
    const entry = rep.entry;
    const parsed = rep.parsed || { likedItems: [], similarSkus: [], clientComment: '', rawText: '' };
    const comps = rep.comparables || [];
    const selectedCount = Object.keys(rep.selectedCompareSkus || {}).filter(function (k) { return !!rep.selectedCompareSkus[k]; }).length;
    const requestedSkus = (parsed.similarSkus && parsed.similarSkus.length)
      ? parsed.similarSkus
      : (parsed.likedItems || []).map(function (x) { return x.sku; });

    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-reply">
        <div class="ccat-modal" style="max-width:660px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <div>
              <strong class="ccat-title-sz">💬 Contestar · ${escapeHtml(entry.cliente || parsed.clientName || entry.nombre || entry.id)}</strong>
            </div>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-reply" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;max-height:78vh;overflow-y:auto;">
            ${renderInteractiveReplyCardsHtml(parsed)}
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
                <strong>Productos similares para enviar${requestedSkus.length ? (' (' + escapeHtml(requestedSkus.join(', ')) + ')') : ''}</strong>
                <span class="ccat-count-pill">${selectedCount} elegidos</span>
              </div>
              ${comps.length ? `
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px;max-height:260px;overflow-y:auto;padding-right:2px;">
                  ${comps.map(function (c) {
                    const it = c.item || c;
                    const on = !!(rep.selectedCompareSkus && rep.selectedCompareSkus[it.sku]);
                    return `
                      <div class="ccat-photo-card ${on ? 'is-included' : ''}" style="cursor:pointer;padding:6px;" data-ccat-action="reply-toggle-cmp" data-sku="${escapeHtml(it.sku)}">
                        <div style="display:flex;gap:6px;align-items:center;">
                          <img src="${escapeHtml(it.image)}" alt="" style="width:46px;height:46px;object-fit:contain;border-radius:6px;background:#FAF8F4;border:1px solid #EFECE6;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                          <div style="min-width:0;flex:1;">
                            <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${on ? '✓ ' : ''}${escapeHtml(it.name)}</div>
                            <div style="color:var(--cc-gold);font-weight:800;">${escapeHtml(formatCurrencyMXN(it.priceNum))}</div>
                            <div style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)}${c.baseSku ? (' · ≈ ' + escapeHtml(c.baseSku)) : ''}</div>
                          </div>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              ` : '<div style="color:var(--cc-muted);">Sin similares automáticos; puedes abrir el editor para elegir cualquier producto.</div>'}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;padding-top:6px;border-top:1px solid #EFECE6;">
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="reply-make-catalog">Abrir en editor (${selectedCount} nuevos)</button>
              <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="reply-whatsapp">📲 WhatsApp</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderHistModalHtml() {
    const hm = state.histModal || { history: [], selectedGroupKey: '' };
    const list = (hm.history || []).slice(0, 80);
    const groups = groupCatalogHistoryByClient(list);
    const maxDisc = getActiveMaxDiscountPct();
    const activeGroup = hm.selectedGroupKey
      ? groups.find(function (g) { return g.key === hm.selectedGroupKey; })
      : null;

    if (activeGroup) {
      const threadRows = activeGroup.entries.map(function (item) {
        const h = item.entry;
        const replied = item.replied;
        const parsed = item.parsed;
        const hasLiked = Boolean(parsed && parsed.likedItems && parsed.likedItems.length);
        const isUrl = h.tipo !== 'PDF';
        return `
          <div style="padding:9px 10px;border:1px solid #EFECE6;border-radius:10px;background:#FFFFFF;margin-bottom:8px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;">
                ${h.url && isUrl
                  ? `<button type="button" data-ccat-action="hist-open-url" data-id="${escapeHtml(h.id)}" style="background:none;border:0;padding:0;cursor:pointer;font-family:inherit;text-align:left;font-weight:800;color:#1D4ED8;text-decoration:underline;">🔗 ${escapeHtml(h.nombre || h.id)}</button>`
                  : `<strong>${escapeHtml(h.nombre || h.id)}</strong>`}
                <span style="color:var(--cc-muted);">${escapeHtml(fmtHistDate(h.fechaRespuesta || h.fecha))} · ${Number(h.productos) || 0} prod.</span>
              </div>
              <div style="display:flex;align-items:center;gap:4px;">
                ${h.url && isUrl ? `<button type="button" class="ccat-mini-chip" data-ccat-action="hist-copy" data-id="${escapeHtml(h.id)}" title="Copiar enlace">📋</button>` : ''}
                ${isUrl ? `<button type="button" class="ccat-mini-chip" data-ccat-action="hist-edit-url" data-id="${escapeHtml(h.id)}" title="Editar enlace">✏️</button>` : ''}
                <span class="ccat-mini-chip ${replied ? 'is-on' : ''}">${replied ? 'Respondió' : 'Enviado'}</span>
              </div>
            </div>
            ${replied ? renderInteractiveReplyCardsHtml(parsed) : ''}
            ${replied ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${hasLiked ? `<button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="hist-create-quote" data-id="${escapeHtml(h.id)}" title="Candado máx. ${maxDisc}%">Crear cotización</button>` : ''}
                <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="hist-open-reply" data-id="${escapeHtml(h.id)}">Contestar</button>
              </div>
            ` : ''}
          </div>`;
      }).join('');

      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-hist">
          <div class="ccat-modal" style="max-width:620px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <button type="button" class="ccat-btn" style="padding:3px 8px;min-height:24px;" data-ccat-action="hist-back-groups">← Clientes</button>
                <strong class="ccat-title-sz" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(activeGroup.clientLabel)} (${activeGroup.entries.length})</strong>
              </div>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-hist" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:10px 12px;max-height:76vh;overflow-y:auto;background:#FAF8F4;">
              ${threadRows}
            </div>
          </div>
        </div>`;
    }

    // Vista agrupada: 1 solo espacio por cliente (al seleccionar se abre el historial de ese cliente)
    const groupCards = groups.map(function (grp) {
      const latest = grp.latestRepliedEntry || grp.latestEntry || {};
      const latestParsed = grp.latestRepliedEntry ? parseCatalogClientReply(grp.latestRepliedEntry.respuesta) : null;
      const likedCnt = latestParsed && latestParsed.likedItems ? latestParsed.likedItems.length : 0;
      const simCnt = latestParsed && latestParsed.similarSkus ? latestParsed.similarSkus.length : 0;
      const hasDoubt = Boolean(latestParsed && latestParsed.clientComment);
      return `
        <div style="padding:9px 11px;border:1px solid ${grp.repliedCount > 0 ? '#E0917A' : '#E6E1D8'};border-radius:10px;background:#FFFFFF;margin-bottom:7px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;" data-ccat-action="hist-open-group" data-group-key="${escapeHtml(grp.key)}">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="color:var(--cc-dark);">${escapeHtml(grp.clientLabel)}</strong>
              ${grp.entries.length > 1 ? `<span class="ccat-count-pill">${grp.entries.length} envíos</span>` : ''}
              ${likedCnt ? `<span class="ccat-mini-chip" style="background:#EDF8F2;color:#146342;border-color:#B5E4CC;">🛒 ${likedCnt}</span>` : ''}
              ${simCnt ? `<span class="ccat-mini-chip" style="background:#FEF3C7;color:#92400E;border-color:#F59E0B;">💬 ${simCnt} similares</span>` : ''}
              ${hasDoubt ? `<span class="ccat-mini-chip">❓ Duda</span>` : ''}
            </div>
            <div style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHtml(fmtHistDate(latest.fechaRespuesta || latest.fecha))} · ${escapeHtml(latest.nombre || latest.id || '')}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <span class="ccat-mini-chip ${grp.repliedCount > 0 ? 'is-on' : ''}">${grp.repliedCount > 0 ? ('Respondió' + (grp.repliedCount > 1 ? (' (' + grp.repliedCount + ')') : '')) : 'Enviado'}</span>
            <span style="font-weight:800;color:var(--cc-dark);">→</span>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-hist">
        <div class="ccat-modal" style="max-width:580px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <strong class="ccat-title-sz">Seguimiento de pdf</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-hist" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:10px 12px;max-height:76vh;overflow-y:auto;background:#FAF8F4;">
            ${groupCards || '<div style="text-align:center;color:var(--cc-muted);padding:16px;">Sin catálogos ni respuestas registradas.</div>'}
          </div>
        </div>
      </div>`;
  }

  function renderClientSelectedItemsModalHtml() {
    if (!state.clientItemsModalOpen) return '';
    const items = Array.isArray(state.clientSelectedItems) ? state.clientSelectedItems : [];
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-client-items-modal">
        <div class="ccat-modal" style="max-width:520px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <strong class="ccat-title-sz">🛒 Productos ya seleccionados por el cliente (${items.length})</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-client-items-modal" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;max-height:72vh;overflow-y:auto;">
            <label class="ccat-check-pill" style="background:#FAF8F4;">
              <input type="checkbox" id="ccatKeepClientItemsChk" ${state.keepClientItemsInReply !== false ? 'checked' : ''}>
              <span>Conservar estos productos del cliente en un botón separado dentro del nuevo enlace</span>
            </label>
            ${items.length ? items.map(function (ci, idx) {
              const sk = String(ci.sku || '').toUpperCase();
              const found = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === sk; });
              const img = (found && found.image) || PLACEHOLDER_SVG;
              return `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid var(--cc-border);border-radius:8px;background:#FFF;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <img src="${escapeHtml(img)}" alt="" style="width:40px;height:40px;object-fit:contain;border-radius:6px;background:#FAF8F4;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    <div style="min-width:0;">
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml((found && found.name) || ci.name || sk)}</div>
                      <div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(sk)} · Cantidad: <strong>${Number(ci.qty) || 1}</strong></div>
                    </div>
                  </div>
                  <button type="button" class="ccat-btn" data-ccat-action="remove-client-saved-item" data-idx="${idx}" title="Quitar de seleccionados del cliente">✕</button>
                </div>`;
            }).join('') : '<div style="color:var(--cc-muted);text-align:center;padding:12px;">Sin productos previos del cliente.</div>'}
          </div>
        </div>
      </div>`;
  }

  function renderSimilarEditorModalHtml() {
    const sem = state.similarEditorModal;
    if (!sem || !sem.sku) return '';
    const baseSku = String(sem.sku || '').toUpperCase();
    const baseItem = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === baseSku; });
    if (!baseItem) return '';
    const maxCnt = Math.max(1, Math.min(4, Number(state.similarCount) || 1));
    const currentSims = getEffectiveSimilarItemsForSku(baseSku, maxCnt);
    const currentSet = {};
    currentSims.forEach(function (s) { currentSet[String(s.sku).toUpperCase()] = true; });

    const qNorm = normPlain(sem.query || '');
    const pool = qNorm
      ? state.allItems.filter(function (it) {
          return String(it.sku).toUpperCase() !== baseSku && itemMatchesFuzzyTerm(it, qNorm);
        }).slice(0, 16)
      : computeAutoSimilarItemsForSku(baseSku, 8);

    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-sim-editor">
        <div class="ccat-modal" style="max-width:640px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <div>
              <strong class="ccat-title-sz">🔀 Productos similares (${currentSims.length} / ${maxCnt}) · ${escapeHtml(baseItem.name)}</strong>
            </div>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-sim-editor" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;max-height:78vh;overflow-y:auto;">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <strong>Asignados para mostrar al cliente (máx. ${maxCnt})</strong>
                <button type="button" class="ccat-mini-chip" data-ccat-action="reset-item-similars" data-sku="${escapeHtml(baseSku)}">↺ Restaurar automáticos</button>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:6px;">
                ${currentSims.length ? currentSims.map(function (sIt) {
                  return `
                    <div style="border:1.5px solid var(--cc-dark);border-radius:8px;padding:6px;background:#FFF;display:flex;align-items:center;justify-content:space-between;gap:6px;">
                      <img src="${escapeHtml(sIt.image)}" alt="" style="width:36px;height:36px;object-fit:contain;border-radius:5px;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                      <div style="min-width:0;flex:1;">
                        <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sIt.name)}</div>
                        <div style="color:var(--cc-gold);font-weight:800;">${escapeHtml(sIt.sku)}</div>
                      </div>
                      <button type="button" class="ccat-mini-chip" data-ccat-action="toggle-item-similar-pick" data-base="${escapeHtml(baseSku)}" data-sim="${escapeHtml(sIt.sku)}" title="Quitar">✕</button>
                    </div>`;
                }).join('') : '<div style="color:var(--cc-muted);">Selecciona abajo hasta ' + maxCnt + ' productos similares.</div>'}
              </div>
            </div>

            <div style="border-top:1px solid #EFECE6;padding-top:8px;">
              <input type="search" id="ccatSimEditorSearchInput" class="ccat-input" placeholder="Buscar otro producto o SKU para cambiar..." value="${escapeHtml(sem.query || '')}" style="margin-bottom:8px;">
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px;max-height:220px;overflow-y:auto;">
                ${pool.map(function (cand) {
                  const isOn = !!currentSet[String(cand.sku).toUpperCase()];
                  return `
                    <div class="ccat-photo-card ${isOn ? 'is-included' : ''}" style="padding:6px;cursor:pointer;" data-ccat-action="toggle-item-similar-pick" data-base="${escapeHtml(baseSku)}" data-sim="${escapeHtml(cand.sku)}">
                      <div style="display:flex;align-items:center;gap:6px;">
                        <img src="${escapeHtml(cand.image)}" alt="" style="width:38px;height:38px;object-fit:contain;border-radius:5px;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                        <div style="min-width:0;flex:1;">
                          <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isOn ? '✓ ' : '+ '}${escapeHtml(cand.name)}</div>
                          <div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(cand.sku)} · ${escapeHtml(formatCurrencyMXN(cand.priceNum))}</div>
                        </div>
                      </div>
                    </div>`;
                }).join('')}
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;">
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-sim-editor">Listo</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function showModuleToast(msg) {
    if (!_mountedRoot) return;
    let t = _mountedRoot.querySelector ? _mountedRoot.querySelector('.ccat-toast') : null;
    if (!t && typeof document !== 'undefined' && document.createElement && typeof _mountedRoot.appendChild === 'function') {
      t = document.createElement('div');
      t.className = 'ccat-toast';
      _mountedRoot.appendChild(t);
    }
    if (!t) return;
    t.textContent = msg;
    if (t.classList && typeof t.classList.add === 'function') t.classList.add('is-visible');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () {
      if (t && t.classList && typeof t.classList.remove === 'function') t.classList.remove('is-visible');
    }, 2600);
  }
