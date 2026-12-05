/* ==========================================================================
   CREATA MUEBLES — Módulo In-App: Crear Mini Catálogo (4 Plantillas)
   Conectado en tiempo real al inventario disponible del Cotizador
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_PREFS_KEY = 'creata_crear_catalogo_prefs_v1';
  const PLACEHOLDER_SVG = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
    '<rect width="320" height="240" fill="#fafaf9"/>' +
    '<rect x="24" y="24" width="272" height="192" rx="14" fill="#f5f5f4" stroke="#e7e5e4" stroke-width="2"/>' +
    '<text x="160" y="116" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#78716c">CREATA MUEBLES</text>' +
    '<text x="160" y="138" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#a8a29e">Foto en preparación</text>' +
    '</svg>'
  );

  const CATEGORY_COLUMNS = [
    {
      id: 'COMEDORES',
      label: 'COMEDORES',
      title: 'Especifica qué Comedores y Sillas quieres incluir',
      subs: ['SILLAS', 'MESAS', 'BANCOS & BANCAS', 'BUFETERAS']
    },
    {
      id: 'SALAS',
      label: 'SALAS',
      title: 'Especifica qué Salas y Sillones quieres incluir',
      subs: ['SALAS MODULARES', 'SALAS EN L', 'FUTONES & SOFÁ CAMAS', 'MESAS LATERALES', 'MESAS DE CENTRO', 'SILLONES', 'SOFAS & LOVESEATS']
    },
    {
      id: 'RECÁMARAS',
      label: 'RECÁMARAS',
      title: 'Especifica qué Recámaras y Burós quieres incluir',
      subs: ['CAMAS', 'CABECERAS', 'COLCHONES', 'BASES', 'BURÓS', 'COMODAS Y TOCADORES', 'PIE DE CAMA']
    },
    {
      id: 'COMPLEMENTOS',
      label: 'COMPLEMENTOS',
      title: 'Especifica qué Complementos, Exterior y Espejos quieres incluir',
      subs: ['MUEBLES PARA TV', 'LIBREROS', 'CREDENZAS', 'MUEBLES DE BAR', 'ESCRITORIOS', 'EXTERIOR', 'ESPEJOS', 'LÁMPARAS', 'CUADROS', 'COJINES & TEXTILES', 'ACCESORIOS DECORATIVOS']
    }
  ];

  const TEMPLATE_OPTIONS = [
    { id: 'recuadro', num: '1', label: '1. Recuadro (3 columnas)', short: '1. Recuadro', desc: 'Tarjetas en 3 columnas con celdas técnicas' },
    { id: 'lista', num: '2', label: '2. Lista Ejecutiva (Dossier)', short: '2. Lista Ejecutiva', desc: 'Fila ejecutiva con muestra de tela y cuadro oscuro de precio' },
    { id: 'editorial', num: '3', label: '3. Lookbook Editorial', short: '3. Lookbook Editorial', desc: 'Pliegos editoriales alternados izquierda / derecha' },
    { id: 'tabla', num: '4', label: '4. Tabla Comparativa', short: '4. Tabla Comparativa', desc: 'Tabla ejecutiva comparativa con encabezado oscuro' }
  ];

  const FIELD_OPTIONS = [
    { key: 'precio', label: 'Precio' },
    { key: 'tela', label: 'Tela' },
    { key: 'categoria', label: 'Categoría' },
    { key: 'modelo', label: 'Modelo' },
    { key: 'medidas', label: 'Medidas' },
    { key: 'colorTela', label: 'Color de tela' },
    { key: 'madera', label: 'Madera' },
    { key: 'cantidad', label: 'Cantidad' }
  ];

  const STEP2_CRITERIA = {
    categorias: { label: 'Categorías', field: 'subCategory' },
    colores: { label: 'Colores', field: 'colorBucket' },
    medidas: { label: 'Medidas', field: 'sizeGroup' },
    presupuesto: { label: 'Presupuesto', field: 'priceTier' },
    disponibilidad: { label: 'Disponibilidad', field: 'availability' }
  };

  let _mountedRoot = null;
  let _ctx = null;
  let _liveRenderLimit = 60;

  const state = {
    step: 'questions', // 'questions' | 'generated'
    allItems: [],
    activeMainCat: 'SALAS', // 'SALAS' | 'COMEDORES' | 'RECÁMARAS' | 'COMPLEMENTOS' | 'ALL'
    selectedSubs: ['SALAS MODULARES'],
    availabilityFilter: 'all', // 'all' | 'cedis' | 'piso' | 'lppt'
    searchTerms: [],
    liveSearchDraft: '',
    excludedIds: {},
    clientTitle: '',
    clientNote: '',
    deliveryMode: 'pdf', // 'pdf' | 'url'
    includeBlankPages: true,
    templateId: 'recuadro', // 'recuadro' | 'lista' | 'editorial' | 'tabla'
    sortMode: 'price-asc', // 'price-asc' | 'price-desc' | 'default' | 'name'
    priceFormat: 'desde', // 'desde' | 'exacto' | 'iva'
    qtyMode: 'exact', // 'exact' | 'cap1' | 'cap3' | 'cap5' | 'hide'
    fields: {
      precio: true,
      tela: true,
      categoria: true,
      modelo: true,
      medidas: true,
      colorTela: true,
      madera: true,
      cantidad: true
    },
    step2Crit: 'categorias',
    step2Sub: 'all'
  };

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normPlain(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();
  }

  function formatCurrencyMXN(num) {
    const n = Number(num) || 0;
    return '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatItemPrice(item) {
    const base = Number(item && item.priceNum) || 0;
    if (state.priceFormat === 'exacto') {
      return formatCurrencyMXN(base);
    }
    if (state.priceFormat === 'iva') {
      return formatCurrencyMXN(base) + ' (IVA inc.)';
    }
    return 'Desde ' + formatCurrencyMXN(base);
  }

  function formatQty(rawQty) {
    if (!state.fields.cantidad || state.qtyMode === 'hide') return null;
    const q = Math.max(0, Math.floor(Number(rawQty) || 0));
    if (state.qtyMode === 'cap1') return Math.min(q, 1) + ' PZA';
    if (state.qtyMode === 'cap3') {
      const v3 = Math.min(q, 3);
      return v3 + (v3 === 1 ? ' PZA' : ' PZAS');
    }
    if (state.qtyMode === 'cap5') {
      const v5 = Math.min(q, 5);
      return v5 + (v5 === 1 ? ' PZA' : ' PZAS');
    }
    return q + (q === 1 ? ' PZA' : ' PZAS');
  }

  function inferColorBucket(colorRaw, fabricRaw) {
    const txt = normPlain((colorRaw || '') + ' ' + (fabricRaw || ''));
    if (/(BEIGE|ARENA|SAND|OAT|LINO|CHAMPA)/.test(txt)) return 'Beige / Arena';
    if (/(CREMA|MARFIL|IVORY|SUGAR|BLANCO|WHITE|HUESO|OFF)/.test(txt)) return 'Crema / Blanco';
    if (/(GRIS|GREY|GRAY|PLATA|ASH|OXFORD|GRAFITO)/.test(txt)) return 'Gris';
    if (/(TAUPE|TOPO|VISON|MOKA|CAFE|BROWN|TABACO)/.test(txt)) return 'Taupe / Café';
    if (/(OLIVO|OLIVE|VERDE|GREEN|SAGE|ESMERALDA)/.test(txt)) return 'Verde / Olivo';
    if (/(AZUL|NAVY|BLUE|PETROLEO)/.test(txt)) return 'Azul';
    if (/(NOGAL|PAROTA|ROBLE|ENCINO|MADERA|TZALAM|TECA)/.test(txt)) return 'Madera Natural';
    if (/(NEGRO|BLACK|CARBON|LATON|DORADO|ORO)/.test(txt)) return 'Negro / Metálico';
    return 'Otros Tonos';
  }

  function inferSizeGroup(measuresRaw) {
    const s = String(measuresRaw || '').replace(/,/g, '.');
    const nums = s.match(/\d+(?:\.\d+)?/g);
    if (!nums || !nums.length) return 'Estándar';
    let maxCm = 0;
    for (let i = 0; i < nums.length; i++) {
      let v = parseFloat(nums[i]);
      if (!isFinite(v)) continue;
      if (v > 0 && v <= 6.5 && /\bm\b/i.test(s) && !/\bcm\b/i.test(s)) v = v * 100;
      if (v > maxCm && v < 800) maxCm = v;
    }
    if (!maxCm) return 'Estándar';
    if (maxCm >= 295) return 'Amplio (+3.00 m)';
    if (maxCm >= 180) return 'Mediano (1.80 – 2.95 m)';
    return 'Compacto (< 1.80 m)';
  }

  function inferPriceTier(priceNum) {
    const p = Number(priceNum) || 0;
    if (p <= 15000) return 'Hasta $15,000';
    if (p <= 30000) return '$15,000 – $30,000';
    return '+$30,000';
  }

  function normalizeBuilderItems(rawList) {
    const src = Array.isArray(rawList) ? rawList : [];
    const out = [];
    for (let i = 0; i < src.length; i++) {
      const r = src[i];
      if (!r || !r.sku) continue;
      const mainRaw = normPlain(r.mainCategory || '');
      let mainBucket = 'COMPLEMENTOS';
      if (mainRaw === 'SALAS') mainBucket = 'SALAS';
      else if (mainRaw === 'COMEDORES') mainBucket = 'COMEDORES';
      else if (mainRaw === 'RECAMARAS' || r.mainCategory === 'RECÁMARAS') mainBucket = 'RECÁMARAS';
      else mainBucket = 'COMPLEMENTOS';

      const bodega = Number(r.bodegaQty) || 0;
      const piso = Number(r.pisoQty) || 0;
      const lppt = Number(r.lpptQty) || 0;
      let availability = 'cedis';
      if (bodega > 0) availability = 'cedis';
      else if (piso > 0) availability = 'piso';
      else if (lppt > 0) availability = 'lppt';

      const priceNum = Number(r.priceNum) || 0;
      const subCat = String(r.subCategory || r.categoryLabel || 'MUEBLES').trim().toUpperCase();
      const fabric = String(r.fabric || 'ESTÁNDAR').trim();
      const fabricColor = String(r.fabricColor || 'NATURAL').trim();
      const wood = String(r.wood || 'ESTÁNDAR').trim();
      const measures = String(r.measures || 'Por confirmar').trim();
      const img = String(r.image || '').trim() || PLACEHOLDER_SVG;
      const swImg = String(r.swatchImage || '').trim() || img;

      out.push({
        id: String(r.sku).trim().toUpperCase(),
        sku: String(r.sku).trim().toUpperCase(),
        name: String(r.name || r.sku).trim(),
        mainBucket: mainBucket,
        mainCategory: String(r.mainCategory || mainBucket).trim(),
        subCategory: subCat,
        subNorm: normPlain(subCat),
        categoryLabel: String(r.categoryLabel || subCat).trim().toUpperCase(),
        model: String(r.model || '—').trim().toUpperCase(),
        measures: measures,
        fabric: fabric,
        fabricColor: fabricColor,
        wood: wood,
        priceNum: priceNum,
        qty: Math.max(0, Number(r.qty) || 0),
        bodegaQty: bodega,
        pisoQty: piso,
        lpptQty: lppt,
        availability: availability,
        colorBucket: inferColorBucket(fabricColor, fabric),
        sizeGroup: inferSizeGroup(measures),
        priceTier: inferPriceTier(priceNum),
        stockChips: Array.isArray(r.stockChips) ? r.stockChips : [],
        image: img,
        swatchImage: swImg,
        searchHaystack: normPlain([
          r.sku, r.name, r.groupTitle, r.model, subCat, mainBucket,
          fabric, fabricColor, wood, measures
        ].join(' '))
      });
    }
    return out;
  }

  function loadSavedPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      if (TEMPLATE_OPTIONS.some(t => t.id === p.templateId)) state.templateId = p.templateId;
      if (p.deliveryMode === 'pdf' || p.deliveryMode === 'url') state.deliveryMode = p.deliveryMode;
      if (typeof p.includeBlankPages === 'boolean') state.includeBlankPages = p.includeBlankPages;
      if (['price-asc', 'price-desc', 'default', 'name'].indexOf(p.sortMode) !== -1) state.sortMode = p.sortMode;
      if (['desde', 'exacto', 'iva'].indexOf(p.priceFormat) !== -1) state.priceFormat = p.priceFormat;
      if (['exact', 'cap1', 'cap3', 'cap5', 'hide'].indexOf(p.qtyMode) !== -1) state.qtyMode = p.qtyMode;
      if (p.fields && typeof p.fields === 'object') {
        FIELD_OPTIONS.forEach(f => {
          if (typeof p.fields[f.key] === 'boolean') state.fields[f.key] = p.fields[f.key];
        });
      }
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({
        templateId: state.templateId,
        deliveryMode: state.deliveryMode,
        includeBlankPages: state.includeBlankPages,
        sortMode: state.sortMode,
        priceFormat: state.priceFormat,
        qtyMode: state.qtyMode,
        fields: state.fields
      }));
    } catch (e) {}
  }

  function ensureStylesInjected() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('creataCrearCatalogoStyles')) return;
    const style = document.createElement('style');
    style.id = 'creataCrearCatalogoStyles';
    style.textContent = `
      .ccat-root {
        --cc-primary: #9e7b4f;
        --cc-primary-hover: #b68d5b;
        --cc-secondary: #8f4c33;
        --cc-dark: #0c0a09;
        --cc-dark-soft: #1c1917;
        --cc-bg: #f5f5f4;
        --cc-surface: #ffffff;
        --cc-surface-soft: #fafaf9;
        --cc-border: #e7e5e4;
        --cc-border-strong: #d6d3d1;
        --cc-text: #0f172a;
        --cc-muted: #57534e;
        min-height: 100dvh;
        background: var(--cc-bg);
        color: var(--cc-text);
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        padding-bottom: calc(32px + env(safe-area-inset-bottom, 0px));
      }
      .ccat-root *, .ccat-root *::before, .ccat-root *::after {
        box-sizing: border-box;
      }
      .ccat-root button, .ccat-root select, .ccat-root label {
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      @media (max-width: 1024px) {
        .ccat-root input[type="text"],
        .ccat-root input[type="search"],
        .ccat-root select,
        .ccat-root textarea {
          font-size: max(16px, 1em) !important;
        }
      }
      .ccat-topbar {
        position: sticky;
        top: 0;
        z-index: 35;
        background: var(--cc-dark);
        border-bottom: 2px solid var(--cc-primary);
        color: #ffffff;
        padding: calc(10px + env(safe-area-inset-top, 0px)) 16px 10px;
        box-shadow: 0 4px 14px rgba(12, 10, 9, 0.18);
      }
      .ccat-topbar-inner {
        max-width: 1220px;
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .ccat-back-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border-radius: 999px;
        background: var(--cc-dark-soft);
        border: 1px solid #44403c;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .ccat-back-btn:hover { border-color: var(--cc-primary); }
      .ccat-brand {
        display: flex;
        flex-direction: column;
        line-height: 1.1;
      }
      .ccat-brand-main { font-size: 15px; font-weight: 800; letter-spacing: 0.16em; color: #fff; }
      .ccat-brand-sub { font-size: 10px; font-weight: 600; letter-spacing: 0.14em; color: #d6d3d1; margin-top: 2px; }
      .ccat-step-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 999px;
        background: rgba(158, 123, 79, 0.22);
        border: 1px solid var(--cc-primary);
        color: #fde68a;
        font-size: 11px;
        font-weight: 700;
      }
      .ccat-container {
        max-width: 1220px;
        margin: 0 auto;
        padding: 18px 14px 28px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .ccat-card {
        background: var(--cc-surface);
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        padding: 18px;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .ccat-sec-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ccat-sec-title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .ccat-num-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 24px;
        height: 24px;
        padding: 0 7px;
        border-radius: 999px;
        background: var(--cc-dark-soft);
        color: #fff;
        font-size: 11px;
        font-weight: 800;
      }
      .ccat-num-badge.is-gold { background: var(--cc-primary); color: #000; }
      .ccat-sec-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: var(--cc-text);
      }
      .ccat-search-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ccat-input, .ccat-select {
        width: 100%;
        background: var(--cc-surface-soft);
        border: 1px solid var(--cc-border-strong);
        border-radius: 10px;
        padding: 9px 12px;
        font-size: 13px;
        color: var(--cc-text);
        outline: none;
      }
      .ccat-input:focus, .ccat-select:focus {
        background: #fff;
        border-color: var(--cc-primary);
        box-shadow: 0 0 0 2px rgba(158, 123, 79, 0.18);
      }
      .ccat-btn-dark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 9px 15px;
        border-radius: 10px;
        background: var(--cc-dark-soft);
        color: #fff;
        border: 1px solid var(--cc-dark-soft);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .ccat-btn-dark:hover { background: #292524; }
      .ccat-btn-gold {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 9px 16px;
        border-radius: 999px;
        background: var(--cc-primary);
        color: #000;
        border: 1px solid var(--cc-primary);
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-btn-gold:hover { background: var(--cc-primary-hover); }
      .ccat-btn-ghost {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 8px 13px;
        border-radius: 999px;
        background: var(--cc-surface-soft);
        color: var(--cc-text);
        border: 1px solid var(--cc-border-strong);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .ccat-btn-ghost:hover { border-color: var(--cc-primary); }
      .ccat-btn-ghost.is-active {
        background: var(--cc-primary);
        color: #000;
        border-color: var(--cc-primary);
        font-weight: 800;
      }
      .ccat-cat-cols {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 16px;
        padding-top: 8px;
        border-top: 1px solid var(--cc-border);
      }
      @media (max-width: 920px) { .ccat-cat-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 520px) { .ccat-cat-cols { grid-template-columns: 1fr; } }
      .ccat-cat-head-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 0 6px;
        background: transparent;
        border: 0;
        border-bottom: 2px solid var(--cc-border);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        color: var(--cc-text);
        cursor: pointer;
        text-align: left;
      }
      .ccat-cat-head-btn.is-active {
        border-bottom-color: var(--cc-primary);
        color: var(--cc-secondary);
      }
      .ccat-sub-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-top: 6px;
      }
      .ccat-sub-item-btn {
        text-align: left;
        padding: 5px 8px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: transparent;
        font-size: 11px;
        font-weight: 600;
        color: var(--cc-muted);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .ccat-sub-item-btn:hover { background: #fffbeb; color: var(--cc-text); }
      .ccat-sub-item-btn.is-active {
        background: #fffbeb;
        border-color: rgba(158, 123, 79, 0.5);
        color: var(--cc-text);
        font-weight: 700;
      }
      .ccat-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ccat-q2-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border-radius: 999px;
        border: 1px solid var(--cc-border-strong);
        background: #fff;
        color: var(--cc-text);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .ccat-q2-chip.is-active {
        background: var(--cc-primary);
        border-color: var(--cc-primary);
        color: #000;
        font-weight: 700;
      }
      .ccat-q3-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 18px;
        align-items: start;
      }
      @media (max-width: 900px) { .ccat-q3-grid { grid-template-columns: 1fr; } }
      .ccat-opt-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 12px;
        border-radius: 10px;
        border: 2px solid var(--cc-border);
        background: #fff;
        color: var(--cc-text);
        font-size: 12px;
        font-weight: 600;
        text-align: left;
        cursor: pointer;
      }
      .ccat-opt-btn:hover { border-color: var(--cc-primary); }
      .ccat-opt-btn.is-active {
        border-color: var(--cc-primary);
        background: rgba(254, 243, 199, 0.38);
        font-weight: 700;
      }
      .ccat-fields-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .ccat-cb-label {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 12px;
        font-weight: 600;
        color: var(--cc-text);
        cursor: pointer;
        padding: 4px 2px;
      }
      .ccat-cb-label input {
        width: 16px;
        height: 16px;
        accent-color: var(--cc-primary);
      }
      .ccat-live-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 1024px) { .ccat-live-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      @media (max-width: 600px) { .ccat-live-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .ccat-live-card {
        padding: 8px;
        border-radius: 12px;
        border: 1.5px solid var(--cc-primary);
        background: rgba(254, 243, 199, 0.28);
        text-align: left;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 6px;
        cursor: pointer;
      }
      .ccat-live-card.is-excluded {
        border-color: var(--cc-border);
        background: var(--cc-surface-soft);
        opacity: 0.56;
      }
      .ccat-live-img-wrap {
        position: relative;
        height: 96px;
        width: 100%;
        background: #fff;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border: 1px solid #f5f5f4;
      }
      .ccat-live-img-wrap img {
        max-height: 100%;
        max-width: 100%;
        object-fit: contain;
      }
      .ccat-live-check {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 20px;
        height: 20px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 800;
        background: var(--cc-primary);
        color: #000;
      }
      .ccat-live-card.is-excluded .ccat-live-check {
        background: #e7e5e4;
        color: #57534e;
      }
      .ccat-cta-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        background: var(--cc-secondary);
        color: #fff;
        border-radius: 16px;
        padding: 16px 20px;
        box-shadow: 0 6px 18px rgba(143, 76, 51, 0.22);
      }
      .ccat-cta-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 11px 22px;
        border-radius: 999px;
        background: #fff;
        color: var(--cc-text);
        border: 0;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
      }
      .ccat-cta-btn:hover { background: #fafaf9; }
      .ccat-blank-page {
        background: #fff;
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        padding: 20px;
        min-height: 260px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      /* TEMPLATE 1 (Recuadro 3 columnas — PLANTILLA 2) */
      .ccat-tpl-recuadro-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
        align-items: stretch;
      }
      @media (max-width: 980px) { .ccat-tpl-recuadro-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 620px) { .ccat-tpl-recuadro-grid { grid-template-columns: 1fr; } }
      .ccat-recuadro-card {
        position: relative;
        background: #fff;
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        break-inside: avoid;
      }
      .ccat-spec-cell {
        background: var(--cc-surface-soft);
        border: 1px solid var(--cc-border);
        border-radius: 8px;
        padding: 7px 9px;
      }
      .ccat-spec-cell.is-gold {
        background: var(--cc-primary);
        border-color: var(--cc-primary);
        color: #000;
      }
      /* TEMPLATE 2 (Lista Ejecutiva Dossier — PLANTILLA 3) */
      .ccat-dossier-card {
        position: relative;
        background: #fff;
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        overflow: hidden;
        display: grid;
        grid-template-columns: 4fr 5fr 3fr;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        break-inside: avoid;
      }
      @media (max-width: 900px) { .ccat-dossier-card { grid-template-columns: 1fr; } }
      /* TEMPLATE 3 (Lookbook Editorial — PLANTILLA 1) */
      .ccat-editorial-card {
        position: relative;
        background: #fff;
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        overflow: hidden;
        display: grid;
        grid-template-columns: 1fr 1fr;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        break-inside: avoid;
      }
      @media (max-width: 860px) { .ccat-editorial-card { grid-template-columns: 1fr; } }
      /* TEMPLATE 4 (Tabla Comparativa — PLANTILLA 4) */
      .ccat-table-wrap {
        background: #fff;
        border: 1px solid var(--cc-border);
        border-radius: 16px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
      }
      .ccat-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
        min-width: 780px;
      }
      .ccat-table thead tr {
        background: var(--cc-dark);
        color: #fff;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .ccat-table th, .ccat-table td {
        padding: 12px 10px;
        border-bottom: 1px solid var(--cc-border);
        vertical-align: middle;
        font-size: 12px;
      }
      .ccat-rm-item-btn {
        position: absolute;
        top: 10px;
        right: 10px;
        z-index: 3;
        width: 26px;
        height: 26px;
        border-radius: 999px;
        border: 1px solid var(--cc-border-strong);
        background: rgba(255, 255, 255, 0.92);
        color: #57534e;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .ccat-rm-item-btn:hover { background: #fef2f2; color: #b91c1c; border-color: #fca5a5; }
      @media print {
        .ccat-no-print, .ccat-topbar, .ccat-rm-item-btn { display: none !important; }
        .ccat-root { background: #fff !important; padding: 0 !important; }
        .ccat-container { max-width: 100% !important; padding: 0 !important; }
        .ccat-blank-page { page-break-after: always; min-height: 92vh; }
      }
    `;
    document.head.appendChild(style);
  }

  function itemMatchesSearch(item, term) {
    const q = normPlain(term);
    if (!q) return true;
    const tokens = q.split(/\s+/).filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      if (item.searchHaystack.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function sortCatalogList(list) {
    const copy = list.slice();
    if (state.sortMode === 'price-asc') {
      copy.sort((a, b) => (a.priceNum - b.priceNum) || a.name.localeCompare(b.name));
    } else if (state.sortMode === 'price-desc') {
      copy.sort((a, b) => (b.priceNum - a.priceNum) || a.name.localeCompare(b.name));
    } else if (state.sortMode === 'name') {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    }
    return copy;
  }

  function getMatchingItems(includeExcluded) {
    const activeTerms = state.searchTerms.slice();
    const draft = String(state.liveSearchDraft || '').trim();
    if (draft) activeTerms.push(draft);

    const hasSubSelection = state.activeMainCat === 'ALL' || state.selectedSubs.length > 0;
    const selNormSet = new Set(state.selectedSubs.map(normPlain));

    const matched = state.allItems.filter(item => {
      if (state.availabilityFilter !== 'all' && item.availability !== state.availabilityFilter) {
        return false;
      }

      let matchesCat = false;
      if (state.activeMainCat === 'ALL') {
        matchesCat = selNormSet.size === 0 ? true : selNormSet.has(normPlain(item.mainBucket));
      } else if (item.mainBucket === state.activeMainCat) {
        if (selNormSet.size > 0) {
          matchesCat = selNormSet.has(item.subNorm);
        }
      }

      let matchesSearch = false;
      if (activeTerms.length > 0) {
        matchesSearch = activeTerms.some(t => itemMatchesSearch(item, t));
      }

      if (activeTerms.length > 0 && hasSubSelection && state.selectedSubs.length > 0) {
        // Si escribió búsqueda y tiene categoría activa: si hay términos en tags, permitir unir o refinar
        if (draft && !matchesSearch) return false;
        if (!draft && !matchesCat && !matchesSearch) return false;
      } else {
        if (!matchesCat && !matchesSearch) return false;
      }

      if (!includeExcluded && state.excludedIds[item.id]) return false;
      return true;
    });

    return sortCatalogList(matched);
  }

  function getStep2FilteredItems() {
    const base = getMatchingItems(false);
    if (state.step2Sub === 'all') return base;
    const critCfg = STEP2_CRITERIA[state.step2Crit] || STEP2_CRITERIA.categorias;
    return base.filter(it => String(it[critCfg.field] || '') === state.step2Sub);
  }

  function getStep2SubOptions() {
    const base = getMatchingItems(false);
    const critCfg = STEP2_CRITERIA[state.step2Crit] || STEP2_CRITERIA.categorias;
    const counts = new Map();
    base.forEach(it => {
      const v = String(it[critCfg.field] || '').trim();
      if (!v) return;
      counts.set(v, (counts.get(v) || 0) + 1);
    });
    const opts = [{ id: 'all', label: 'Todos (' + base.length + ')' }];
    Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([val, cnt]) => {
        opts.push({ id: val, label: val + ' (' + cnt + ')' });
      });
    return opts;
  }

  function renderSpecCellRecuadro(label, val, isGold) {
    return `
      <div class="ccat-spec-cell${isGold ? ' is-gold' : ''}">
        <div style="font-size:10px;font-weight:${isGold ? '800' : '600'};text-transform:uppercase;letter-spacing:0.04em;opacity:${isGold ? '0.86' : '0.72'};">${escapeHtml(label)}</div>
        <div style="font-size:${isGold ? '13px' : '11.5px'};font-weight:800;text-transform:uppercase;margin-top:2px;font-variant-numeric:tabular-nums;word-break:break-word;">${escapeHtml(val)}</div>
      </div>
    `;
  }

  function renderTemplateRecuadro(items, forPrint) {
    const cards = items.map(it => {
      const qtyDisplay = formatQty(it.qty);
      const priceText = formatItemPrice(it);
      let cells = '';
      if (state.fields.categoria) cells += renderSpecCellRecuadro('CATEGORÍA:', it.categoryLabel, false);
      if (state.fields.modelo) cells += renderSpecCellRecuadro('MODELO:', it.model, false);
      if (state.fields.medidas) cells += renderSpecCellRecuadro('MEDIDAS:', it.measures, false);
      if (state.fields.tela) cells += renderSpecCellRecuadro('TELA:', it.fabric, false);
      if (state.fields.colorTela) cells += renderSpecCellRecuadro('COLOR DE TELA:', it.fabricColor, false);
      if (state.fields.madera) cells += renderSpecCellRecuadro('MADERA:', it.wood, false);
      if (state.fields.precio) cells += renderSpecCellRecuadro('PRECIO:', priceText, true);
      if (qtyDisplay !== null) cells += renderSpecCellRecuadro('CANTIDAD:', qtyDisplay, false);

      return `
        <article class="ccat-recuadro-card">
          ${!forPrint ? `<button type="button" class="ccat-rm-item-btn" data-ccat-action="exclude-item" data-item-id="${escapeHtml(it.id)}" title="Quitar del catálogo">✕</button>` : ''}
          <div style="padding:14px 38px 10px 14px;border-bottom:1px solid #f5f5f4;">
            <h3 style="margin:0;font-size:14px;font-weight:800;text-transform:uppercase;line-height:1.3;color:#0f172a;">${escapeHtml(it.name)}</h3>
            <div style="font-size:10.5px;color:#78716c;font-weight:600;margin-top:2px;">SKU: ${escapeHtml(it.sku)}</div>
          </div>
          <div style="padding:12px 14px;background:#ffffff;display:flex;align-items:center;justify-content:center;height:205px;border-bottom:1px solid #f5f5f4;">
            <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="max-height:100%;max-width:100%;object-fit:contain;">
          </div>
          <div style="padding:14px;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
              ${cells}
            </div>
          </div>
        </article>
      `;
    }).join('');
    return `<div class="ccat-tpl-recuadro-grid">${cards}</div>`;
  }

  function renderTemplateListaDossier(items, forPrint) {
    const rows = items.map(it => {
      const qtyDisplay = formatQty(it.qty);
      const priceText = formatItemPrice(it);
      const specRows = [];
      if (state.fields.categoria) specRows.push(['Categoría', it.categoryLabel]);
      if (state.fields.modelo) specRows.push(['Modelo', it.model]);
      if (state.fields.medidas) specRows.push(['Medidas', it.measures]);
      if (state.fields.tela) specRows.push(['Tela', it.fabric]);
      if (state.fields.colorTela) specRows.push(['Color de tela', it.fabricColor]);
      if (state.fields.madera) specRows.push(['Madera', it.wood]);

      const specHtml = specRows.map(([lbl, val], idx) => `
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:7px 0;${idx < specRows.length - 1 ? 'border-bottom:1px solid #f5f5f4;' : ''}">
          <span style="font-size:11px;font-weight:600;color:#57534e;text-transform:uppercase;letter-spacing:0.04em;flex-shrink:0;">${escapeHtml(lbl)}</span>
          <span style="font-size:12px;font-weight:700;color:#0f172a;text-transform:uppercase;text-align:right;">${escapeHtml(val)}</span>
        </div>
      `).join('');

      return `
        <article class="ccat-dossier-card">
          ${!forPrint ? `<button type="button" class="ccat-rm-item-btn" data-ccat-action="exclude-item" data-item-id="${escapeHtml(it.id)}" title="Quitar del catálogo">✕</button>` : ''}
          <div style="background:#fafaf9;padding:20px;display:flex;align-items:center;justify-content:center;min-height:225px;border-right:1px solid #e7e5e4;">
            <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="max-height:195px;max-width:100%;object-fit:contain;">
          </div>
          <div style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;border-right:1px solid #f5f5f4;">
            <div>
              <h3 style="margin:0;font-size:17px;font-weight:800;color:#0f172a;text-transform:uppercase;">${escapeHtml(it.name)}</h3>
              <div style="font-size:11px;color:#78716c;font-weight:600;margin-top:3px;">SKU: ${escapeHtml(it.sku)}</div>
            </div>
            <div>${specHtml}</div>
          </div>
          <div style="padding:20px;background:#fafaf9;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
            ${(state.fields.tela || state.fields.colorTela) ? `
              <div style="display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:9px;">
                <img src="${escapeHtml(it.swatchImage)}" alt="${escapeHtml(it.fabric)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="width:46px;height:46px;border-radius:8px;object-fit:cover;border:1px solid #d6d3d1;flex-shrink:0;">
                <div style="min-width:0;">
                  <div style="font-size:10px;font-weight:700;color:#57534e;text-transform:uppercase;">Muestra de acabado</div>
                  ${state.fields.tela ? `<div style="font-size:11.5px;font-weight:800;color:#0f172a;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.fabric)}</div>` : ''}
                  ${state.fields.colorTela ? `<div style="font-size:10.5px;color:#57534e;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.fabricColor)}</div>` : ''}
                </div>
              </div>
            ` : '<div></div>'}
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${state.fields.precio ? `
                <div style="background:#0c0a09;color:#fff;border-radius:12px;padding:13px 14px;">
                  <div style="font-size:10px;font-weight:600;color:#d6d3d1;text-transform:uppercase;letter-spacing:0.1em;">Precio</div>
                  <div style="font-size:19px;font-weight:800;color:#fff;margin-top:3px;font-variant-numeric:tabular-nums;">${escapeHtml(priceText)}</div>
                </div>
              ` : ''}
              ${qtyDisplay !== null ? `
                <div style="background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:9px 14px;display:flex;align-items:center;justify-content:space-between;">
                  <span style="font-size:11px;font-weight:600;color:#57534e;text-transform:uppercase;">Cantidad</span>
                  <span style="font-size:13px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;">${escapeHtml(qtyDisplay)}</span>
                </div>
              ` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');
    return `<div style="display:flex;flex-direction:column;gap:14px;">${rows}</div>`;
  }

  function renderTemplateEditorial(items, forPrint) {
    const spreads = items.map((it, idx) => {
      const isEven = idx % 2 === 1;
      const qtyDisplay = formatQty(it.qty);
      const priceText = formatItemPrice(it);
      const cells = [];
      if (state.fields.categoria) cells.push(['Categoría', it.categoryLabel]);
      if (state.fields.modelo) cells.push(['Modelo', it.model]);
      if (state.fields.medidas) cells.push(['Medidas', it.measures]);
      if (state.fields.tela) cells.push(['Tela', it.fabric]);
      if (state.fields.colorTela) cells.push(['Color de tela', it.fabricColor]);
      if (state.fields.madera) cells.push(['Madera', it.wood]);

      const gridHtml = cells.map(([lbl, val]) => `
        <div>
          <div style="font-size:10.5px;color:#57534e;text-transform:uppercase;font-weight:600;">${escapeHtml(lbl)}</div>
          <div style="font-size:13px;font-weight:700;color:#0f172a;text-transform:uppercase;margin-top:2px;">${escapeHtml(val)}</div>
        </div>
      `).join('');

      const imgPane = `
        <div style="background:#fafaf9;padding:26px;display:flex;align-items:center;justify-content:center;min-height:280px;${isEven ? 'border-left:1px solid #e7e5e4;' : 'border-right:1px solid #e7e5e4;'}">
          <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="max-height:245px;max-width:100%;object-fit:contain;">
        </div>
      `;

      const textPane = `
        <div style="padding:26px;display:flex;flex-direction:column;justify-content:space-between;gap:18px;">
          <div>
            <div style="font-size:10.5px;font-weight:800;color:#9e7b4f;letter-spacing:0.14em;text-transform:uppercase;">PIEZA ${String(idx + 1).padStart(2, '0')} · ${escapeHtml(it.sku)}</div>
            <h3 style="margin:4px 0 0;font-size:21px;font-weight:800;color:#0f172a;text-transform:uppercase;line-height:1.25;">${escapeHtml(it.name)}</h3>
          </div>
          ${cells.length ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px;border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4;padding:14px 0;">${gridHtml}</div>` : ''}
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              ${state.fields.tela ? `
                <img src="${escapeHtml(it.swatchImage)}" alt="${escapeHtml(it.fabric)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="width:42px;height:42px;border-radius:8px;object-fit:cover;border:1px solid #d6d3d1;">
                <div>
                  <div style="font-size:10px;color:#8f4c33;font-weight:700;text-transform:uppercase;">Acabado</div>
                  <div style="font-size:12px;font-weight:800;color:#0f172a;text-transform:uppercase;">${escapeHtml(it.fabric)}</div>
                </div>
              ` : ''}
              ${qtyDisplay !== null ? `
                <div style="${state.fields.tela ? 'padding-left:12px;border-left:1px solid #e7e5e4;' : ''}">
                  <div style="font-size:10px;color:#57534e;text-transform:uppercase;font-weight:600;">Cantidad</div>
                  <div style="font-size:13px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;">${escapeHtml(qtyDisplay)}</div>
                </div>
              ` : ''}
            </div>
            ${state.fields.precio ? `
              <div style="text-align:right;">
                <div style="font-size:10.5px;color:#57534e;text-transform:uppercase;letter-spacing:0.06em;">Precio</div>
                <div style="font-size:23px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;">${escapeHtml(priceText)}</div>
              </div>
            ` : ''}
          </div>
        </div>
      `;

      return `
        <article class="ccat-editorial-card">
          ${!forPrint ? `<button type="button" class="ccat-rm-item-btn" data-ccat-action="exclude-item" data-item-id="${escapeHtml(it.id)}" title="Quitar del catálogo">✕</button>` : ''}
          ${isEven ? (textPane + imgPane) : (imgPane + textPane)}
        </article>
      `;
    }).join('');
    return `<div style="display:flex;flex-direction:column;gap:18px;">${spreads}</div>`;
  }

  function renderTemplateTabla(items, forPrint) {
    const showQtyCol = state.fields.cantidad && state.qtyMode !== 'hide';
    const rows = items.map((it, idx) => {
      const qtyDisplay = formatQty(it.qty);
      const priceText = formatItemPrice(it);
      const bg = idx % 2 === 1 ? '#fafaf9' : '#ffffff';
      return `
        <tr style="background:${bg};">
          <td>
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';" style="width:112px;height:86px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid #e7e5e4;padding:4px;flex-shrink:0;">
              <div>
                <div style="font-weight:800;color:#0f172a;text-transform:uppercase;font-size:12.5px;">${escapeHtml(it.name)}</div>
                <div style="font-size:10.5px;color:#78716c;font-weight:600;margin-top:2px;">SKU: ${escapeHtml(it.sku)}</div>
              </div>
            </div>
          </td>
          ${state.fields.categoria ? `<td style="font-weight:700;text-transform:uppercase;">${escapeHtml(it.categoryLabel)}</td>` : ''}
          ${state.fields.modelo ? `<td style="font-weight:600;text-transform:uppercase;">${escapeHtml(it.model)}</td>` : ''}
          ${state.fields.medidas ? `<td style="font-weight:600;text-transform:uppercase;white-space:nowrap;font-variant-numeric:tabular-nums;">${escapeHtml(it.measures)}</td>` : ''}
          ${state.fields.tela ? `<td style="font-weight:700;text-transform:uppercase;">${escapeHtml(it.fabric)}</td>` : ''}
          ${state.fields.colorTela ? `<td style="font-weight:600;text-transform:uppercase;">${escapeHtml(it.fabricColor)}</td>` : ''}
          ${state.fields.madera ? `<td style="font-weight:600;text-transform:uppercase;">${escapeHtml(it.wood)}</td>` : ''}
          ${showQtyCol ? `<td style="text-align:right;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;">${escapeHtml(qtyDisplay || '—')}</td>` : ''}
          ${state.fields.precio ? `<td style="text-align:right;"><span style="display:inline-block;padding:5px 10px;border-radius:8px;background:#9e7b4f;color:#000;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;">${escapeHtml(priceText)}</span></td>` : ''}
          ${!forPrint ? `<td style="text-align:center;width:36px;"><button type="button" class="ccat-btn-ghost" style="padding:4px 8px;font-size:11px;" data-ccat-action="exclude-item" data-item-id="${escapeHtml(it.id)}" title="Quitar">✕</button></td>` : ''}
        </tr>
      `;
    }).join('');

    return `
      <div class="ccat-table-wrap">
        <table class="ccat-table">
          <thead>
            <tr>
              <th>Producto</th>
              ${state.fields.categoria ? '<th>Categoría</th>' : ''}
              ${state.fields.modelo ? '<th>Modelo</th>' : ''}
              ${state.fields.medidas ? '<th>Medidas</th>' : ''}
              ${state.fields.tela ? '<th>Tela</th>' : ''}
              ${state.fields.colorTela ? '<th>Color de tela</th>' : ''}
              ${state.fields.madera ? '<th>Madera</th>' : ''}
              ${showQtyCol ? '<th style="text-align:right;">Cantidad</th>' : ''}
              ${state.fields.precio ? '<th style="text-align:right;">Precio</th>' : ''}
              ${!forPrint ? '<th style="text-align:center;">Quitar</th>' : ''}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderSelectedTemplateBody(items, forPrint) {
    if (state.templateId === 'lista') return renderTemplateListaDossier(items, forPrint);
    if (state.templateId === 'editorial') return renderTemplateEditorial(items, forPrint);
    if (state.templateId === 'tabla') return renderTemplateTabla(items, forPrint);
    return renderTemplateRecuadro(items, forPrint);
  }

  function renderBlankPagesHtml() {
    if (!state.includeBlankPages) return '';
    const pages = [1, 2, 3].map(n => `
      <div class="ccat-blank-page">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #f5f5f4;padding-bottom:8px;">
          <span style="font-size:11px;font-weight:700;color:#57534e;text-transform:uppercase;letter-spacing:0.1em;">Hoja ${n} · Vacía</span>
          <span style="padding:2px 9px;border-radius:999px;background:#f5f5f4;color:#57534e;font-size:11px;font-weight:700;">${n} / 3</span>
        </div>
        <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:36px 0;">
          <span style="font-size:13px;color:#a8a29e;">Hoja en blanco ${n} (Portada / Introducción reservada)</span>
        </div>
      </div>
    `).join('');
    return `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="ccat-no-print" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:11.5px;font-weight:700;color:#57534e;text-transform:uppercase;letter-spacing:0.06em;">Hojas iniciales del documento (3 hojas vacías)</span>
          <span style="font-size:11.5px;font-weight:700;color:#8f4c33;">Espacio reservado antes de los productos</span>
        </div>
        ${pages}
      </div>
    `;
  }

  function exportPrintablePdf() {
    const items = getStep2FilteredItems();
    const title = String(state.clientTitle || '').trim() || 'Mini Catálogo Personalizado CREATA';
    const note = String(state.clientNote || '').trim();
    const styleEl = document.getElementById('creataCrearCatalogoStyles');
    const cssText = styleEl ? styleEl.textContent : '';
    const bodyContent = `
      <div class="ccat-root" style="background:#ffffff;padding:16px;">
        <div style="border-bottom:2px solid #9e7b4f;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.16em;color:#9e7b4f;text-transform:uppercase;">CREATA MUEBLES · CATÁLOGO PERSONALIZADO</div>
            <h1 style="margin:4px 0 0;font-size:22px;font-weight:800;color:#0f172a;">${escapeHtml(title)}</h1>
            ${note ? `<p style="margin:4px 0 0;font-size:12.5px;color:#8f4c33;font-style:italic;">Nota: ${escapeHtml(note)}</p>` : ''}
          </div>
          <div style="font-size:11px;color:#57534e;font-weight:700;">${items.length} ${items.length === 1 ? 'pieza' : 'piezas'}</div>
        </div>
        ${renderBlankPagesHtml()}
        <div style="margin-top:14px;">
          ${renderSelectedTemplateBody(items, true)}
        </div>
      </div>
    `;

    const fullHtml = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${cssText} body{margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}</style></head><body>${bodyContent}</body></html>`;

    try {
      let frame = document.getElementById('ccatPrintFrame');
      if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
      frame = document.createElement('iframe');
      frame.id = 'ccatPrintFrame';
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
      document.body.appendChild(frame);
      const doc = frame.contentWindow && frame.contentWindow.document;
      if (!doc) {
        window.print();
        return;
      }
      doc.open();
      doc.write(fullHtml);
      doc.close();
      setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (ePrint) {
          window.print();
        }
      }, 450);
    } catch (e) {
      window.print();
    }
  }

  function renderQuestionnaireStep() {
    const matchingAll = getMatchingItems(true);
    const matchingIncluded = getMatchingItems(false);
    const activeCol = CATEGORY_COLUMNS.find(c => c.id === state.activeMainCat) || null;

    const sortLabels = {
      'price-asc': 'Orden: Menor a mayor precio',
      'price-desc': 'Orden: Mayor a menor precio',
      'default': 'Orden: Destacados',
      'name': 'Orden: Alfabético A–Z'
    };

    // Subcat counts for current main category
    const subCounts = new Map();
    const mainCounts = new Map();
    state.allItems.forEach(it => {
      mainCounts.set(it.mainBucket, (mainCounts.get(it.mainBucket) || 0) + 1);
      subCounts.set(it.subNorm, (subCounts.get(it.subNorm) || 0) + 1);
    });

    const catColsHtml = CATEGORY_COLUMNS.map(col => {
      const isColActive = state.activeMainCat === col.id;
      const subBtns = col.subs.map(subName => {
        const isSubSel = isColActive && state.selectedSubs.some(s => normPlain(s) === normPlain(subName));
        const cnt = subCounts.get(normPlain(subName)) || 0;
        return `
          <button type="button" class="ccat-sub-item-btn${isSubSel ? ' is-active' : ''}" data-ccat-action="pick-col-sub" data-main-cat="${escapeHtml(col.id)}" data-sub-cat="${escapeHtml(subName)}">
            <span>${escapeHtml(subName)}</span>
            <span style="font-size:10px;opacity:0.75;font-variant-numeric:tabular-nums;">${cnt}</span>
          </button>
        `;
      }).join('');
      return `
        <div>
          <button type="button" class="ccat-cat-head-btn${isColActive ? ' is-active' : ''}" data-ccat-action="select-main-cat" data-main-cat="${escapeHtml(col.id)}">
            <span>${escapeHtml(col.label)} (${mainCounts.get(col.id) || 0})</span>
            <span>${isColActive ? '●' : '○'}</span>
          </button>
          <div class="ccat-sub-list">${subBtns}</div>
        </div>
      `;
    }).join('');

    const q2Options = state.activeMainCat === 'ALL'
      ? CATEGORY_COLUMNS.map(c => ({ id: c.id, label: c.label + ' (' + (mainCounts.get(c.id) || 0) + ')' }))
      : (activeCol ? activeCol.subs.map(s => ({ id: s, label: s + ' (' + (subCounts.get(normPlain(s)) || 0) + ')' })) : []);

    const q2ChipsHtml = q2Options.map(opt => {
      const isSel = state.selectedSubs.some(s => normPlain(s) === normPlain(opt.id));
      return `
        <button type="button" class="ccat-q2-chip${isSel ? ' is-active' : ''}" data-ccat-action="toggle-q2-sub" data-sub-id="${escapeHtml(opt.id)}">
          <span>${escapeHtml(opt.label)}</span>
        </button>
      `;
    }).join('');

    const availPillsHtml = [
      ['all', 'Toda disponibilidad'],
      ['cedis', 'Entrega inmediata Bodega / CEDIS'],
      ['piso', 'Exhibición en Piso'],
      ['lppt', 'Con LPPT']
    ].map(([id, lbl]) => `
      <button type="button" class="ccat-btn-ghost${state.availabilityFilter === id ? ' is-active' : ''}" style="padding:5px 11px;font-size:11px;" data-ccat-action="set-avail-filter" data-avail="${id}">${escapeHtml(lbl)}</button>
    `).join('');

    const tagsHtml = state.searchTerms.length
      ? `<div class="ccat-chip-row" style="padding-top:4px;">${state.searchTerms.map((t, i) => `
          <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#1c1917;color:#fff;font-size:11.5px;font-weight:600;">
            <span>${escapeHtml(t)}</span>
            <button type="button" data-ccat-action="remove-search-tag" data-tag-idx="${i}" style="background:transparent;border:0;color:#fde68a;cursor:pointer;font-weight:800;padding:0 2px;">✕</button>
          </span>
        `).join('')}</div>`
      : '';

    const tplBtnsHtml = TEMPLATE_OPTIONS.map(t => {
      const isSel = state.templateId === t.id;
      return `
        <button type="button" class="ccat-opt-btn${isSel ? ' is-active' : ''}" data-ccat-action="select-template" data-template-id="${t.id}">
          <div>
            <div>${escapeHtml(t.label)}</div>
            <div style="font-size:10.5px;color:#57534e;font-weight:500;margin-top:1px;">${escapeHtml(t.desc)}</div>
          </div>
          <span style="color:${isSel ? '#9e7b4f' : '#a8a29e'};font-weight:800;">${isSel ? '✓' : '○'}</span>
        </button>
      `;
    }).join('');

    const fieldChecksHtml = FIELD_OPTIONS.map(f => `
      <label class="ccat-cb-label">
        <input type="checkbox" data-ccat-change="toggle-field" data-field-key="${f.key}" ${state.fields[f.key] ? 'checked' : ''}>
        <span>${escapeHtml(f.label)}</span>
      </label>
    `).join('');

    const visibleLive = matchingAll.slice(0, _liveRenderLimit);
    const liveCardsHtml = visibleLive.length === 0
      ? `<div style="grid-column:1 / -1;padding:18px;text-align:center;color:#57534e;font-size:13px;">Selecciona al menos una subcategoría o escribe en el buscador arriba para ver los productos disponibles.</div>`
      : visibleLive.map(it => {
          const isInc = !state.excludedIds[it.id];
          return `
            <button type="button" class="ccat-live-card${isInc ? '' : ' is-excluded'}" data-ccat-action="toggle-live-piece" data-item-id="${escapeHtml(it.id)}">
              <div class="ccat-live-img-wrap">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}';">
                <span class="ccat-live-check">${isInc ? '✓' : '+'}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:2px;">
                <div style="font-size:11.5px;font-weight:800;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.name)}</div>
                <div style="font-size:10.5px;color:#57534e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.measures)} · ${escapeHtml(it.fabricColor)}</div>
                <div style="font-size:11.5px;font-weight:800;color:#8f4c33;margin-top:2px;font-variant-numeric:tabular-nums;">${escapeHtml(formatItemPrice(it))}</div>
              </div>
            </button>
          `;
        }).join('');

    return `
      <!-- SECCIÓN 1 Y 2: BUSCADOR, CATEGORÍAS Y SUBFILTROS -->
      <section class="ccat-card">
        <div class="ccat-sec-head">
          <div class="ccat-sec-title-wrap">
            <span class="ccat-num-badge">1</span>
            <h2 class="ccat-sec-title">Busca por nombre o elige categoría y subcategoría</h2>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="ccat-btn-ghost${state.activeMainCat === 'ALL' ? ' is-active' : ''}" style="padding:5px 12px;font-size:11px;" data-ccat-action="select-main-cat" data-main-cat="ALL">Todo el inventario (${state.allItems.length})</button>
          </div>
        </div>

        <div>
          <div class="ccat-search-row">
            <div style="flex:1;min-width:220px;">
              <input id="ccatSearchInput" type="search" class="ccat-input" value="${escapeHtml(state.liveSearchDraft)}" placeholder="Escribe producto, SKU, modelo, tela o color (ej. Aria, Nogal, Sillas) y presiona Enter...">
            </div>
            <button type="button" class="ccat-btn-dark" data-ccat-action="add-search-term">+ Agregar búsqueda</button>
          </div>
          ${tagsHtml}
        </div>

        <div class="ccat-cat-cols">${catColsHtml}</div>

        <div style="border-top:1px solid #e7e5e4;padding-top:14px;display:flex;flex-direction:column;gap:10px;">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-num-badge">2</span>
              <h2 class="ccat-sec-title">${escapeHtml(activeCol ? activeCol.title : 'Elige qué líneas del inventario completo quieres combinar')}</h2>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <button type="button" class="ccat-btn-ghost" style="padding:4px 10px;font-size:11px;" data-ccat-action="clear-q2">Limpiar</button>
              <button type="button" class="ccat-btn-ghost" style="padding:4px 10px;font-size:11px;border-color:#9e7b4f;color:#8f4c33;" data-ccat-action="select-all-q2">Seleccionar todas</button>
            </div>
          </div>
          <div class="ccat-chip-row">${q2ChipsHtml}</div>
          <div class="ccat-chip-row" style="padding-top:4px;">${availPillsHtml}</div>
        </div>
      </section>

      <!-- SECCIÓN 3: PERSONALIZACIÓN EN 3 COLUMNAS + LAS 4 PLANTILLAS -->
      <section class="ccat-card">
        <div class="ccat-sec-title-wrap">
          <span class="ccat-num-badge">3</span>
          <h2 class="ccat-sec-title">Personaliza el formato, las 4 plantillas, el precio y los detalles</h2>
        </div>

        <div class="ccat-q3-grid">
          <!-- Columna 1: Cliente, Nota y Entrega -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <label for="ccatTitleInput" style="display:block;font-size:12px;font-weight:600;color:#57534e;margin-bottom:4px;">Nombre del cliente o proyecto (opcional)</label>
              <input id="ccatTitleInput" type="text" class="ccat-input" value="${escapeHtml(state.clientTitle)}" placeholder="Ej. Casa Lomas · Propuesta Sala">
            </div>
            <div>
              <label for="ccatNoteInput" style="display:block;font-size:12px;font-weight:600;color:#57534e;margin-bottom:4px;">Nota para el cliente (opcional)</label>
              <input id="ccatNoteInput" type="text" class="ccat-input" value="${escapeHtml(state.clientNote)}" placeholder="Ej. Precios sujetos a existencias">
            </div>
            <div style="border-top:1px solid #f5f5f4;padding-top:8px;">
              <div style="font-size:12px;font-weight:600;color:#0f172a;margin-bottom:6px;">¿Cómo lo quieres entregar?</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" class="ccat-opt-btn${state.deliveryMode === 'pdf' ? ' is-active' : ''}" style="justify-content:center;" data-ccat-action="set-delivery" data-delivery="pdf">📄 PDF</button>
                <button type="button" class="ccat-opt-btn${state.deliveryMode === 'url' ? ' is-active' : ''}" style="justify-content:center;" data-ccat-action="set-delivery" data-delivery="url">🔗 Vista / Link</button>
              </div>
              <label class="ccat-cb-label" style="margin-top:8px;">
                <input type="checkbox" data-ccat-change="toggle-blank-pages" ${state.includeBlankPages ? 'checked' : ''}>
                <span>Incluir 3 hojas iniciales vacías (portada)</span>
              </label>
            </div>
          </div>

          <!-- Columna 2: Selección entre las 4 Plantillas y Orden de Precio -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <div style="font-size:12px;font-weight:600;color:#57534e;margin-bottom:6px;">¿Cuál de las 4 opciones de diseño te gusta?</div>
              <div style="display:flex;flex-direction:column;gap:6px;">${tplBtnsHtml}</div>
            </div>
            <div style="border-top:1px solid #f5f5f4;padding-top:8px;display:flex;flex-direction:column;gap:7px;">
              <label for="ccatSortSelect" style="font-size:12px;font-weight:600;color:#0f172a;">Sobre el precio: ¿cómo acomodar los productos?</label>
              <select id="ccatSortSelect" class="ccat-select" data-ccat-change="sort-mode">
                <option value="price-asc"${state.sortMode === 'price-asc' ? ' selected' : ''}>Precio: De menor a mayor ($ → $$$)</option>
                <option value="price-desc"${state.sortMode === 'price-desc' ? ' selected' : ''}>Precio: De mayor a menor ($$$ → $)</option>
                <option value="default"${state.sortMode === 'default' ? ' selected' : ''}>Orden de colección destacada</option>
                <option value="name"${state.sortMode === 'name' ? ' selected' : ''}>Modelo: Alfabético (A – Z)</option>
              </select>
              <select id="ccatPriceFormatSelect" class="ccat-select" aria-label="Formato de precio" data-ccat-change="price-format">
                <option value="desde"${state.priceFormat === 'desde' ? ' selected' : ''}>Mostrar "Desde $..." (precio base)</option>
                <option value="exacto"${state.priceFormat === 'exacto' ? ' selected' : ''}>Mostrar precio exacto de lista</option>
                <option value="iva"${state.priceFormat === 'iva' ? ' selected' : ''}>Mostrar precio con etiqueta IVA incluido</option>
              </select>
            </div>
          </div>

          <!-- Columna 3: Qué información llevar y Cantidad -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <div style="font-size:12px;font-weight:600;color:#57534e;margin-bottom:6px;">¿Qué información quieres llevar?</div>
              <div class="ccat-fields-grid">${fieldChecksHtml}</div>
            </div>
            <div style="border-top:1px solid #f5f5f4;padding-top:8px;display:flex;flex-direction:column;gap:6px;">
              <label for="ccatQtyModeSelect" style="font-size:12px;font-weight:600;color:#0f172a;">Cantidad a enseñar antes de crearlo</label>
              <select id="ccatQtyModeSelect" class="ccat-select" data-ccat-change="qty-mode">
                <option value="exact"${state.qtyMode === 'exact' ? ' selected' : ''}>Mostrar cantidad real disponible</option>
                <option value="cap1"${state.qtyMode === 'cap1' ? ' selected' : ''}>Mostrar máximo 1 pieza</option>
                <option value="cap3"${state.qtyMode === 'cap3' ? ' selected' : ''}>Mostrar máximo 3 piezas</option>
                <option value="cap5"${state.qtyMode === 'cap5' ? ' selected' : ''}>Mostrar máximo 5 piezas</option>
                <option value="hide"${state.qtyMode === 'hide' ? ' selected' : ''}>No mostrar cantidad</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <!-- SECCIÓN 4: PRODUCTOS COINCIDENTES EN TIEMPO REAL -->
      <section class="ccat-card">
        <div class="ccat-sec-head">
          <div class="ccat-sec-title-wrap">
            <span class="ccat-num-badge is-gold">4</span>
            <h2 class="ccat-sec-title">Productos disponibles que coinciden con tu selección</h2>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <span style="padding:3px 10px;border-radius:999px;background:#f5f5f4;border:1px solid #e7e5e4;font-size:11px;font-weight:600;color:#57534e;">${escapeHtml(sortLabels[state.sortMode] || '')}</span>
            <span style="padding:3px 10px;border-radius:999px;background:#fffbeb;border:1px solid rgba(158,123,79,0.4);font-size:11px;font-weight:800;color:#8f4c33;font-variant-numeric:tabular-nums;">${matchingIncluded.length} de ${matchingAll.length} ${matchingAll.length === 1 ? 'coincidente' : 'coincidentes'}</span>
            ${Object.keys(state.excludedIds).length > 0 ? `<button type="button" class="ccat-btn-ghost" style="padding:3px 10px;font-size:11px;" data-ccat-action="restore-excluded">Restaurar quitadas</button>` : ''}
          </div>
        </div>
        <p style="margin:0;font-size:12.5px;color:#57534e;">Toca cualquier producto para incluirlo o quitarlo antes de generar tu mini catálogo.</p>
        <div id="ccatLivePiecesGrid" class="ccat-live-grid">${liveCardsHtml}</div>
        ${matchingAll.length > _liveRenderLimit ? `
          <div style="text-align:center;padding-top:6px;">
            <button type="button" class="ccat-btn-ghost" data-ccat-action="load-more-live">Mostrar más productos (${matchingAll.length - _liveRenderLimit} restantes)</button>
          </div>
        ` : ''}
      </section>

      <!-- BARRA DE ACCIÓN -->
      <div class="ccat-cta-bar">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;opacity:0.9;">Vista previa de selección · Plantilla ${escapeHtml((TEMPLATE_OPTIONS.find(t => t.id === state.templateId) || TEMPLATE_OPTIONS[0]).short)}</div>
          <div id="ccatPreviewCountText" style="font-size:17px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums;">${matchingIncluded.length} ${matchingIncluded.length === 1 ? 'pieza lista para tu mini catálogo' : 'piezas listas para tu mini catálogo'}</div>
        </div>
        <button id="ccatGenerateBtn" type="button" class="ccat-cta-btn" data-ccat-action="generate-catalog">
          <span>📖</span>
          <span>Generar Mini Catálogo (${matchingIncluded.length})</span>
        </button>
      </div>
    `;
  }

  function renderGeneratedStep() {
    const items = getStep2FilteredItems();
    const excludedCount = Object.keys(state.excludedIds).length;
    const title = String(state.clientTitle || '').trim() || 'Mini Catálogo Personalizado CREATA';
    const note = String(state.clientNote || '').trim();
    const tplMeta = TEMPLATE_OPTIONS.find(t => t.id === state.templateId) || TEMPLATE_OPTIONS[0];

    const tplSwitchPills = TEMPLATE_OPTIONS.map(t => `
      <button type="button" class="ccat-btn-ghost${state.templateId === t.id ? ' is-active' : ''}" data-ccat-action="switch-step2-template" data-template-id="${t.id}">
        ${escapeHtml(t.short)}
      </button>
    `).join('');

    const critBtns = Object.keys(STEP2_CRITERIA).map(k => `
      <button type="button" class="ccat-btn-ghost${state.step2Crit === k ? ' is-active' : ''}" style="padding:5px 12px;font-size:11.5px;" data-ccat-action="set-step2-crit" data-crit="${k}">
        ${escapeHtml(STEP2_CRITERIA[k].label)}
      </button>
    `).join('');

    const subOpts = getStep2SubOptions().map(o => `
      <button type="button" class="ccat-q2-chip${state.step2Sub === o.id ? ' is-active' : ''}" style="padding:5px 12px;font-size:11.5px;" data-ccat-action="set-step2-sub" data-sub="${escapeHtml(o.id)}">
        ${escapeHtml(o.label)}
      </button>
    `).join('');

    return `
      <!-- ENCABEZADO DEL MINI CATÁLOGO GENERADO + SELECTOR EN VIVO DE LAS 4 PLANTILLAS -->
      <section class="ccat-card">
        <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:14px;">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span style="padding:3px 10px;border-radius:999px;background:#9e7b4f;color:#000;font-size:11px;font-weight:800;text-transform:uppercase;">Mini Catálogo Generado</span>
              <span style="padding:3px 10px;border-radius:999px;background:#f5f5f4;border:1px solid #e7e5e4;font-size:11px;font-weight:700;color:#57534e;">${escapeHtml(tplMeta.label)}</span>
            </div>
            <h2 id="ccatGeneratedTitle" style="margin:8px 0 3px;font-size:22px;font-weight:800;color:#0f172a;">${escapeHtml(title)}</h2>
            <p style="margin:0;font-size:12.5px;color:#57534e;font-variant-numeric:tabular-nums;">
              ${state.includeBlankPages ? '3 hojas iniciales vacías + ' : ''}${items.length} ${items.length === 1 ? 'producto coincidente' : 'productos coincidentes'} · Listo para exportar o presentar
            </p>
            ${note ? `<p style="margin:5px 0 0;font-size:12.5px;color:#8f4c33;font-style:italic;">Nota: ${escapeHtml(note)}</p>` : ''}
          </div>

          <div class="ccat-no-print" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <select class="ccat-select" style="width:auto;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:600;" aria-label="Ordenar piezas" data-ccat-change="sort-mode-step2">
              <option value="default"${state.sortMode === 'default' ? ' selected' : ''}>Orden: Destacados</option>
              <option value="price-asc"${state.sortMode === 'price-asc' ? ' selected' : ''}>Precio: Menor a mayor</option>
              <option value="price-desc"${state.sortMode === 'price-desc' ? ' selected' : ''}>Precio: Mayor a menor</option>
              <option value="name"${state.sortMode === 'name' ? ' selected' : ''}>Nombre: A – Z</option>
            </select>
            <button type="button" class="ccat-btn-ghost" data-ccat-action="toggle-blank-pages-btn">
              ${state.includeBlankPages ? '📄 Ocultar 3 hojas vacías' : '📄 Mostrar 3 hojas vacías'}
            </button>
            ${excludedCount > 0 ? `<button type="button" class="ccat-btn-ghost" data-ccat-action="restore-excluded">↺ Restaurar quitadas (${excludedCount})</button>` : ''}
            <button type="button" class="ccat-btn-gold" data-ccat-action="print-pdf">🖨️ Imprimir / Descargar PDF</button>
            <button type="button" class="ccat-btn-dark" style="border-radius:999px;" data-ccat-action="back-to-questions">⚙️ Editar preguntas</button>
          </div>
        </div>

        <!-- CAMBIO INSTANTÁNEO ENTRE LAS 4 PLANTILLAS -->
        <div class="ccat-no-print" style="border-top:1px solid #f5f5f4;padding-top:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            <span style="font-size:11.5px;font-weight:800;color:#57534e;margin-right:4px;">PLANTILLA:</span>
            ${tplSwitchPills}
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            ${critBtns}
          </div>
        </div>

        <div class="ccat-no-print ccat-chip-row">${subOpts}</div>
      </section>

      ${renderBlankPagesHtml()}

      <div class="ccat-no-print" style="display:flex;align-items:center;justify-content:space-between;padding:2px 4px;">
        <span style="font-size:11.5px;font-weight:700;color:#57534e;text-transform:uppercase;letter-spacing:0.06em;">
          ${state.includeBlankPages ? 'Hoja 4 en adelante · ' : ''}Productos en ${escapeHtml(tplMeta.label)} (${items.length})
        </span>
      </div>

      ${items.length === 0 ? `
        <section class="ccat-card" style="text-align:center;padding:36px 20px;">
          <div style="font-size:28px;margin-bottom:6px;">📦</div>
          <h3 style="margin:0;font-size:17px;font-weight:800;color:#0f172a;">No hay piezas con este filtro</h3>
          <p style="margin:6px 0 14px;font-size:13px;color:#57534e;">Cambia el subfiltro arriba o vuelve a las preguntas para ampliar tu selección.</p>
          <div><button type="button" class="ccat-btn-gold" data-ccat-action="back-to-questions">Ajustar selección</button></div>
        </section>
      ` : `<div id="ccatGeneratedCatalogBody">${renderSelectedTemplateBody(items, false)}</div>`}
    `;
  }

  function renderApp() {
    if (!_mountedRoot) return;
    const stepLabel = state.step === 'generated'
      ? ('Paso 2 de 2 · ' + ((TEMPLATE_OPTIONS.find(t => t.id === state.templateId) || TEMPLATE_OPTIONS[0]).short))
      : 'Paso 1 de 2 · Cuestionario';

    _mountedRoot.innerHTML = `
      <div class="ccat-root">
        <header class="ccat-topbar">
          <div class="ccat-topbar-inner">
            <div style="display:flex;align-items:center;gap:12px;">
              <button type="button" class="ccat-back-btn" data-ccat-action="header-back">
                <span>←</span>
                <span>${state.step === 'generated' ? 'Volver al cuestionario' : 'Volver al Cotizador'}</span>
              </button>
              <div class="ccat-brand">
                <span class="ccat-brand-main">CREATA</span>
                <span class="ccat-brand-sub">CREAR MINI CATÁLOGO</span>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="ccat-step-pill">${escapeHtml(stepLabel)}</span>
            </div>
          </div>
        </header>
        <main class="ccat-container">
          ${state.step === 'generated' ? renderGeneratedStep() : renderQuestionnaireStep()}
        </main>
      </div>
    `;

    bindRootEvents();
  }

  function addCurrentSearchTerm() {
    const inp = _mountedRoot && _mountedRoot.querySelector('#ccatSearchInput');
    const val = String((inp ? inp.value : state.liveSearchDraft) || '').trim();
    if (!val) return;
    if (!state.searchTerms.some(t => normPlain(t) === normPlain(val))) {
      state.searchTerms.push(val);
    }
    state.liveSearchDraft = '';
    _liveRenderLimit = 60;
    renderApp();
  }

  function syncTextInputsIntoState() {
    if (!_mountedRoot) return;
    const titleInp = _mountedRoot.querySelector('#ccatTitleInput');
    const noteInp = _mountedRoot.querySelector('#ccatNoteInput');
    const searchInp = _mountedRoot.querySelector('#ccatSearchInput');
    if (titleInp) state.clientTitle = titleInp.value || '';
    if (noteInp) state.clientNote = noteInp.value || '';
    if (searchInp) state.liveSearchDraft = searchInp.value || '';
  }

  function bindRootEvents() {
    if (!_mountedRoot) return;

    const searchInp = _mountedRoot.querySelector('#ccatSearchInput');
    if (searchInp) {
      searchInp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addCurrentSearchTerm();
        }
      });
      searchInp.addEventListener('input', function () {
        state.liveSearchDraft = searchInp.value || '';
      });
    }

    const titleInp = _mountedRoot.querySelector('#ccatTitleInput');
    if (titleInp) {
      titleInp.addEventListener('input', function () { state.clientTitle = titleInp.value || ''; });
    }
    const noteInp = _mountedRoot.querySelector('#ccatNoteInput');
    if (noteInp) {
      noteInp.addEventListener('input', function () { state.clientNote = noteInp.value || ''; });
    }

    _mountedRoot.querySelectorAll('[data-ccat-action]').forEach(btn => {
      btn.addEventListener('click', function () {
        syncTextInputsIntoState();
        const act = btn.getAttribute('data-ccat-action');

        if (act === 'header-back') {
          if (state.step === 'generated') {
            state.step = 'questions';
            renderApp();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (_ctx && typeof _ctx.onClose === 'function') {
            _ctx.onClose();
          }
          return;
        }
        if (act === 'add-search-term') {
          addCurrentSearchTerm();
          return;
        }
        if (act === 'remove-search-tag') {
          const idx = parseInt(btn.getAttribute('data-tag-idx'), 10);
          if (!isNaN(idx)) state.searchTerms.splice(idx, 1);
          renderApp();
          return;
        }
        if (act === 'select-main-cat') {
          const m = btn.getAttribute('data-main-cat') || 'SALAS';
          state.activeMainCat = m;
          if (m === 'ALL') {
            state.selectedSubs = CATEGORY_COLUMNS.map(c => c.id);
          } else {
            const col = CATEGORY_COLUMNS.find(c => c.id === m);
            state.selectedSubs = col ? col.subs.slice(0, 2) : [];
          }
          state.excludedIds = {};
          _liveRenderLimit = 60;
          renderApp();
          return;
        }
        if (act === 'pick-col-sub') {
          const m = btn.getAttribute('data-main-cat') || 'SALAS';
          const sub = btn.getAttribute('data-sub-cat') || '';
          state.activeMainCat = m;
          state.selectedSubs = sub ? [sub] : [];
          state.excludedIds = {};
          _liveRenderLimit = 60;
          renderApp();
          return;
        }
        if (act === 'toggle-q2-sub') {
          const subId = btn.getAttribute('data-sub-id') || '';
          const existingIdx = state.selectedSubs.findIndex(s => normPlain(s) === normPlain(subId));
          if (existingIdx >= 0) state.selectedSubs.splice(existingIdx, 1);
          else if (subId) state.selectedSubs.push(subId);
          _liveRenderLimit = 60;
          renderApp();
          return;
        }
        if (act === 'clear-q2') {
          state.selectedSubs = [];
          renderApp();
          return;
        }
        if (act === 'select-all-q2') {
          if (state.activeMainCat === 'ALL') {
            state.selectedSubs = CATEGORY_COLUMNS.map(c => c.id);
          } else {
            const col = CATEGORY_COLUMNS.find(c => c.id === state.activeMainCat);
            state.selectedSubs = col ? col.subs.slice() : [];
          }
          state.excludedIds = {};
          renderApp();
          return;
        }
        if (act === 'set-avail-filter') {
          state.availabilityFilter = btn.getAttribute('data-avail') || 'all';
          _liveRenderLimit = 60;
          renderApp();
          return;
        }
        if (act === 'select-template' || act === 'switch-step2-template') {
          const tid = btn.getAttribute('data-template-id') || 'recuadro';
          if (TEMPLATE_OPTIONS.some(t => t.id === tid)) {
            state.templateId = tid;
            savePrefs();
            renderApp();
          }
          return;
        }
        if (act === 'set-delivery') {
          state.deliveryMode = btn.getAttribute('data-delivery') || 'pdf';
          savePrefs();
          renderApp();
          return;
        }
        if (act === 'toggle-live-piece' || act === 'exclude-item') {
          const id = btn.getAttribute('data-item-id') || '';
          if (!id) return;
          if (state.excludedIds[id]) delete state.excludedIds[id];
          else state.excludedIds[id] = true;
          renderApp();
          return;
        }
        if (act === 'restore-excluded') {
          state.excludedIds = {};
          renderApp();
          return;
        }
        if (act === 'load-more-live') {
          _liveRenderLimit += 60;
          renderApp();
          return;
        }
        if (act === 'generate-catalog') {
          state.step = 'generated';
          state.step2Sub = 'all';
          savePrefs();
          if (_ctx && typeof _ctx.onBackStatePush === 'function') {
            _ctx.onBackStatePush('crear_catalogo_generated');
          }
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (act === 'back-to-questions') {
          state.step = 'questions';
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (act === 'toggle-blank-pages-btn') {
          state.includeBlankPages = !state.includeBlankPages;
          savePrefs();
          renderApp();
          return;
        }
        if (act === 'set-step2-crit') {
          state.step2Crit = btn.getAttribute('data-crit') || 'categorias';
          state.step2Sub = 'all';
          renderApp();
          return;
        }
        if (act === 'set-step2-sub') {
          state.step2Sub = btn.getAttribute('data-sub') || 'all';
          renderApp();
          return;
        }
        if (act === 'print-pdf') {
          exportPrintablePdf();
        }
      });
    });

    _mountedRoot.querySelectorAll('[data-ccat-change]').forEach(el => {
      el.addEventListener('change', function () {
        syncTextInputsIntoState();
        const kind = el.getAttribute('data-ccat-change');
        if (kind === 'toggle-field') {
          const fk = el.getAttribute('data-field-key');
          if (fk && Object.prototype.hasOwnProperty.call(state.fields, fk)) {
            state.fields[fk] = Boolean(el.checked);
            savePrefs();
            renderApp();
          }
        } else if (kind === 'toggle-blank-pages') {
          state.includeBlankPages = Boolean(el.checked);
          savePrefs();
          renderApp();
        } else if (kind === 'sort-mode' || kind === 'sort-mode-step2') {
          state.sortMode = el.value || 'price-asc';
          savePrefs();
          renderApp();
        } else if (kind === 'price-format') {
          state.priceFormat = el.value || 'desde';
          savePrefs();
          renderApp();
        } else if (kind === 'qty-mode') {
          state.qtyMode = el.value || 'exact';
          savePrefs();
          renderApp();
        }
      });
    });
  }

  function refreshFromContext() {
    if (!_ctx) return;
    const raw = typeof _ctx.getCatalogBuilderItems === 'function' ? _ctx.getCatalogBuilderItems() : [];
    state.allItems = normalizeBuilderItems(raw);
    if (state.allItems.length > 0 && getMatchingItems(true).length === 0 && state.searchTerms.length === 0) {
      // Si la subcategoría inicial no tiene piezas cargadas, seleccionar automáticamente la primera categoría con piezas
      for (let i = 0; i < CATEGORY_COLUMNS.length; i++) {
        const c = CATEGORY_COLUMNS[i];
        const hasAny = state.allItems.some(it => it.mainBucket === c.id);
        if (hasAny) {
          state.activeMainCat = c.id;
          state.selectedSubs = c.subs.slice();
          break;
        }
      }
    }
  }

  window.CreataCrearCatalogoModule = {
    mount: function (container, context) {
      if (!container) return;
      ensureStylesInjected();
      loadSavedPrefs();
      _mountedRoot = container;
      _ctx = context || {};
      _liveRenderLimit = 60;
      refreshFromContext();
      renderApp();
    },
    unmount: function () {
      if (_mountedRoot) {
        _mountedRoot.innerHTML = '';
      }
      _mountedRoot = null;
      _ctx = null;
    },
    isMounted: function () {
      return Boolean(_mountedRoot);
    },
    refresh: function () {
      if (!_mountedRoot) return;
      refreshFromContext();
      renderApp();
    },
    hasActiveOverlay: function () {
      return false;
    },
    getBackDepthWeight: function () {
      if (!_mountedRoot) return 1;
      return state.step === 'generated' ? 2 : 1;
    },
    handleBackAction: function () {
      if (!_mountedRoot) return false;
      if (state.step === 'generated') {
        state.step = 'questions';
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return { handled: true, toast: 'Volviendo al cuestionario' };
      }
      if (_ctx && typeof _ctx.onClose === 'function') {
        _ctx.onClose();
        return { handled: true, toast: 'Volviendo al Cotizador' };
      }
      return false;
    },
    getStateSnapshotForTest: function () {
      return {
        step: state.step,
        templateId: state.templateId,
        itemCount: state.allItems.length,
        matchingCount: getMatchingItems(false).length,
        fields: Object.assign({}, state.fields),
        qtyMode: state.qtyMode
      };
    }
  };
})();
