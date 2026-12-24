/* ==========================================================================
   CREATA MUEBLES — Módulo In-App: Crear Catálogo Personalizado (V2)
   - Sin logotipo duplicado en barra superior (usa encabezado principal)
   - Filtros básicos divididos en 4 búsquedas (Libre, Telas, Maderas/Tonos, Stock)
   - 1. Búsqueda por categoría (5 columnas completas + subcategorías dinámicas)
   - 2. Descripción (atributos filtrables reales: formas, sets, orientación, materiales, tonos)
   - 3. Configuración del catálogo (Nombre doc, Link interactivo vs PDF con 3 hojas
        iniciales con logotipo CREATA + inicio en Hoja 4, personalización máxima y
        4 plantillas con foto de referencia visual)
   - 4. Seleccionar todas / Deseleccionar todas las fotos
   - Generar Catálogo abajo con tipografía uniforme (Raleway 11px/12px)
     compatible con teléfono, computadora, web, URL, PWA y programa de escritorio.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_PREFS_KEY = 'creata_crear_catalogo_prefs_v2';
  const PUBLIC_CANONICAL_CLIENT_URL = 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/catalogo-cliente.html';

  const PLACEHOLDER_SVG = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
    '<rect width="320" height="240" fill="#faf8f4"/>' +
    '<rect x="20" y="20" width="280" height="200" rx="12" fill="#f3efe8" stroke="#e6e1d8" stroke-width="2"/>' +
    '<text x="160" y="116" text-anchor="middle" font-family="Raleway,sans-serif" font-size="12" font-weight="800" fill="#4a453f">CREATA MUEBLES</text>' +
    '<text x="160" y="136" text-anchor="middle" font-family="Raleway,sans-serif" font-size="11" fill="#6f6860">Imagen de referencia</text>' +
    '</svg>'
  );

  // 1. Búsqueda por categoría — 5 bloques completos con todas las categorías de mueblería e interiorismo
  const CATEGORY_COLUMNS = [
    {
      id: 'SALAS',
      label: 'SALAS',
      title: 'Salas, Sofás, Sillones y Mesas de Sala',
      subs: [
        'SALAS MODULARES',
        'SALAS EN L',
        'SOFAS & LOVESEATS',
        'SILLONES',
        'SILLONES OCASIONALES',
        'RECLINABLES',
        'FUTONES & SOFÁ CAMAS',
        'OTOMANES & PUFFS',
        'TABURETES',
        'MESAS DE CENTRO',
        'MESAS LATERALES',
        'CONSOLAS'
      ]
    },
    {
      id: 'COMEDORES',
      label: 'COMEDORES',
      title: 'Comedores, Mesas, Sillas, Bancos y Bufeteras',
      subs: [
        'COMEDORES COMPLETOS',
        'MESAS',
        'MESAS DE COMEDOR',
        'SILLAS',
        'SILLAS DE COMEDOR',
        'BANCOS & BANCAS',
        'BANCOS DE BARRA',
        'BUFETERAS',
        'VITRINAS & ALACENAS',
        'CARRITOS DE BAR'
      ]
    },
    {
      id: 'RECÁMARAS',
      label: 'RECÁMARAS',
      title: 'Camas, Cabeceras, Colchones, Burós y Cómodas',
      subs: [
        'CAMAS',
        'CABECERAS',
        'BASES',
        'COLCHONES',
        'BURÓS',
        'COMODAS Y TOCADORES',
        'PIE DE CAMA',
        'BAÚLES',
        'ROPEROS & CLOSETS',
        'INFANTIL & JUVENIL'
      ]
    },
    {
      id: 'COMPLEMENTOS',
      label: 'COMPLEMENTOS Y OFICINA',
      title: 'TV, Credenzas, Libreros, Bar y Oficina',
      subs: [
        'MUEBLES PARA TV',
        'CENTROS DE ENTRETENIMIENTO',
        'CREDENZAS',
        'LIBREROS',
        'MUEBLES DE BAR',
        'ESCRITORIOS',
        'SILLAS DE OFICINA',
        'ARCHIVEROS',
        'RECIBIDORES & PERCHEROS',
        'REPISAS & ESTANTERÍAS'
      ]
    },
    {
      id: 'EXTERIOR_DECO',
      label: 'EXTERIOR Y DECORACIÓN',
      title: 'Terraza, Jardín, Espejos, Iluminación, Arte y Textiles',
      subs: [
        'EXTERIOR',
        'SALAS DE EXTERIOR',
        'COMEDORES DE EXTERIOR',
        'CAMASTROS & ASOLEADEROS',
        'SOMBRILLAS & PÉRGOLAS',
        'ESPEJOS',
        'LÁMPARAS',
        'ILUMINACIÓN COLGANTE',
        'CUADROS',
        'ARTE & ESCULTURAS',
        'TAPETES & ALFOMBRAS',
        'COJINES & TEXTILES',
        'JARRONES & FLOREROS',
        'PLANTAS & MACETAS',
        'ACCESORIOS DECORATIVOS'
      ]
    }
  ];

  // Reglas de equivalencia semántica para subcategorías ampliadas
  const SUBCATEGORY_KEYWORDS = {
    'SILLONES OCASIONALES': /\b(SILLON|OCASIONAL|ACCENT|BUTACA|BERGERE)\b/,
    'RECLINABLES': /\b(RECLINABLE|RECLINER)\b/,
    'OTOMANES & PUFFS': /\b(OTOMAN|OTOMANA|PUFF|POUF|TABURETE\s+BAJO)\b/,
    'TABURETES': /\b(TABURETE|STOOL)\b/,
    'CONSOLAS': /\b(CONSOLA|RECIBIDOR)\b/,
    'COMEDORES COMPLETOS': /\b(COMEDOR|ANTECOMEDOR)\b/,
    'MESAS DE COMEDOR': /\b(MESA\s+DE\s+COMEDOR|COMEDOR|CUBIERTA\s+COMEDOR)\b/,
    'SILLAS DE COMEDOR': /\b(SILLA)\b/,
    'BANCOS DE BARRA': /\b(BANCO\s+(DE\s+)?BAR|BANCO\s+ALTO|BANCO\s+COCINA|BARSTOOL)\b/,
    'VITRINAS & ALACENAS': /\b(VITRINA|ALACENA|TRINCHADOR)\b/,
    'CARRITOS DE BAR': /\b(CARRITO|CARRO\s+BAR|SERVIBAR)\b/,
    'BAÚLES': /\b(BAUL)\b/,
    'ROPEROS & CLOSETS': /\b(ROPERO|CLOSET|ARMARIO)\b/,
    'INFANTIL & JUVENIL': /\b(INFANTIL|JUVENIL|CUNA|LITERA)\b/,
    'CENTROS DE ENTRETENIMIENTO': /\b(CENTRO\s+DE\s+ENTRETENIMIENTO|MUEBLE\s+(PARA\s+|DE\s+)?TV|MODULO\s+TV)\b/,
    'SILLAS DE OFICINA': /\b(SILLA\s+(DE\s+)?(OFICINA|ESCRITORIO|EJECUTIVA|OPERATIVA))\b/,
    'ARCHIVEROS': /\b(ARCHIVERO|CAJONERA\s+OFICINA)\b/,
    'RECIBIDORES & PERCHEROS': /\b(RECIBIDOR|PERCHERO)\b/,
    'REPISAS & ESTANTERÍAS': /\b(REPISA|ESTANTE|ESTANTERIA)\b/,
    'SALAS DE EXTERIOR': /\b(SALA\s+(DE\s+)?EXTERIOR|LOUNGE\s+EXTERIOR|TERRAZA|JARDIN)\b/,
    'COMEDORES DE EXTERIOR': /\b((COMEDOR|MESA|SILLA)\s+(DE\s+)?EXTERIOR)\b/,
    'CAMASTROS & ASOLEADEROS': /\b(CAMASTRO|ASOLEADERO|DAYBED)\b/,
    'SOMBRILLAS & PÉRGOLAS': /\b(SOMBRILLA|PERGOLA|PARASOL)\b/,
    'ILUMINACIÓN COLGANTE': /\b(COLGANTE|CANDIL|CANDELABRO|PENDANT)\b/,
    'ARTE & ESCULTURAS': /\b(ESCULTURA|FIGURA|ARTE|OBJETO\s+DECORATIVO)\b/,
    'TAPETES & ALFOMBRAS': /\b(TAPETE|ALFOMBRA|RUG)\b/,
    'JARRONES & FLOREROS': /\b(JARRON|FLORERO|TIBOR|VASE)\b/,
    'PLANTAS & MACETAS': /\b(PLANTA|MACETA|ARBOL\s+ARTIFICIAL|FOLLAJE)\b/
  };

  // 2. Descripción — Catálogo exhaustivo de descriptores extraídos automáticamente de cada producto
  const DESCRIPTION_TRAITS = [
    // Formas y Estructura
    { id: 'cuadrado', group: 'forma', label: 'Cuadrado', re: /\b(CUADRAD[OA]S?|SQUARE)\b/ },
    { id: 'redonda', group: 'forma', label: 'Redonda / Circular', re: /\b(REDOND[OA]S?|CIRCULAR(ES)?|ROUND|DIAMETRO|Ø)\b/ },
    { id: 'rectangular', group: 'forma', label: 'Rectangular', re: /\b(RECTANGULAR(ES)?)\b/ },
    { id: 'ovalada', group: 'forma', label: 'Ovalada', re: /\b(OVALAD[OA]S?|OVAL)\b/ },
    { id: 'organica', group: 'forma', label: 'Orgánica / Curva', re: /\b(ORGANIC[OA]S?|CURV[OA]S?|RIÑON|FREEFORM)\b/ },
    { id: '4_patas', group: 'estructura', label: '4 Patas', re: /\b(4\s*PATAS|CUATRO\s*PATAS)\b/ },
    { id: 'pedestal', group: 'estructura', label: 'Pedestal / Base Central', re: /\b(PEDESTAL|BASE\s+CENTRAL|1\s+PEDESTAL|2\s+PEDESTALES|COLUMNA)\b/ },
    { id: 'giratorio', group: 'estructura', label: 'Giratorio', re: /\b(GIRATORI[OA]S?|SWIVEL)\b/ },
    { id: 'con_brazos', group: 'estructura', label: 'Con Brazos', re: /\b(CON\s+BRAZOS|C\/BRAZOS|CODERA)\b/ },
    { id: 'sin_brazos', group: 'estructura', label: 'Sin Brazos', re: /\b(SIN\s+BRAZOS|S\/BRAZOS|ARMLESS)\b/ },
    { id: 'con_cajones', group: 'estructura', label: 'Con Cajones', re: /\b(CAJON(ES)?|GAVETA(S)?)\b/ },
    { id: 'con_puertas', group: 'estructura', label: 'Con Puertas', re: /\b(PUERTA(S)?)\b/ },
    { id: 'extensible', group: 'estructura', label: 'Extensible / Abatible', re: /\b(EXTENSIBLE|ABATIBLE|PLEGABLE|EXPANDIBLE)\b/ },
    { id: 'apilable', group: 'estructura', label: 'Apilable', re: /\b(APILABLE(S)?)\b/ },

    // Orientación, Sets y Plazas
    { id: 'sala_der', group: 'orientacion', label: 'Sala Der / Derecha', re: /\b(SALA\s+DER|DERECH[OA]|CHAISE\s+DER|\bDER\b|RIGHT|RHF|RAF)\b/ },
    { id: 'sala_izq', group: 'orientacion', label: 'Sala Izq / Izquierda', re: /\b(SALA\s+IZQ|IZQUIERD[OA]|CHAISE\s+IZQ|\bIZQ\b|LEFT|LHF|LAF)\b/ },
    { id: 'esquinero', group: 'orientacion', label: 'Esquinero / Rincón', re: /\b(ESQUINER[OA]|RINCONER[OA]|CORNER)\b/ },
    { id: 'chaise', group: 'orientacion', label: 'Chaise Longue', re: /\b(CHAISE|LOUNGE)\b/ },
    { id: 'modular', group: 'orientacion', label: 'Modular', re: /\b(MODULAR|MODULO)\b/ },
    { id: 'set_2', group: 'sets', label: 'Set de 2', re: /\b(SET\s*(DE\s*)?2|JUEGO\s*(DE\s*)?2|PAR\s+DE|2\s*PZAS)\b/ },
    { id: 'set_3', group: 'sets', label: 'Set de 3', re: /\b(SET\s*(DE\s*)?3|JUEGO\s*(DE\s*)?3|3\s*PZAS)\b/ },
    { id: 'set_4', group: 'sets', label: 'Set de 4', re: /\b(SET\s*(DE\s*)?4|JUEGO\s*(DE\s*)?4|4\s*SILLAS)\b/ },
    { id: 'set_6', group: 'sets', label: 'Set de 6', re: /\b(SET\s*(DE\s*)?6|JUEGO\s*(DE\s*)?6|6\s*SILLAS)\b/ },
    { id: '2_plazas', group: 'capacidad', label: '2 Plazas / Loveseat', re: /\b(2\s*P(LAZAS)?|LOVESEAT|LOVE\s+SEAT|DOS\s+PLAZAS)\b/ },
    { id: '3_plazas', group: 'capacidad', label: '3 Plazas / Sofá', re: /\b(3\s*P(LAZAS)?|TRES\s+PLAZAS)\b/ },
    { id: '6_personas', group: 'capacidad', label: '6 Personas', re: /\b(6\s*PERSONAS|6\s*COMENSALES|180\s*X|200\s*X)\b/ },
    { id: '8_personas', group: 'capacidad', label: '8+ Personas', re: /\b((8|10|12)\s*(PERSONAS|SILLAS|COMENSALES)|(220|240|260|280|300)\s*X)\b/ },
    { id: 'king_size', group: 'cama', label: 'King Size', re: /\b(KING(\s+SIZE)?|\bKS\b)\b/ },
    { id: 'queen_size', group: 'cama', label: 'Queen Size', re: /\b(QUEEN(\s+SIZE)?|\bQS\b)\b/ },
    { id: 'matrimonial', group: 'cama', label: 'Matrimonial', re: /\b(MATRIMONIAL|\bMAT\b|FULL)\b/ },
    { id: 'individual', group: 'cama', label: 'Individual', re: /\b(INDIVIDUAL|\bIND\b|TWIN)\b/ },

    // Materiales y Tapizados
    { id: 'cristal', group: 'material', label: 'Cristal / Vidrio', re: /\b(CRISTAL|VIDRIO|TEMPLADO|GLASS)\b/ },
    { id: 'marmol', group: 'material', label: 'Mármol', re: /\b(MARMOL|CARRARA|CALACATTA)\b/ },
    { id: 'piedra', group: 'material', label: 'Piedra / Travertino / Sinterizada', re: /\b(PIEDRA|TRAVERTINO|SINTERIZAD[OA]|PORCELANATO|CERAMIC[OA]|TERRAZO|CONCRETO|CEMENTO)\b/ },
    { id: 'parota', group: 'madera_tipo', label: 'Parota', re: /\b(PAROTA|GUANACASTE)\b/ },
    { id: 'nogal', group: 'madera_tipo', label: 'Nogal / Walnut', re: /\b(NOGAL|WALNUT)\b/ },
    { id: 'roble', group: 'madera_tipo', label: 'Roble / Encino / Oak', re: /\b(ROBLE|ENCINO|OAK)\b/ },
    { id: 'tzalam', group: 'madera_tipo', label: 'Tzalam / Teka / Fresno', re: /\b(TZALAM|TEKA|TECA|FRESNO|ASH|PINO|CAOBA|ACACIA|MANGO)\b/ },
    { id: 'metal', group: 'material', label: 'Metal / Acero / Hierro', re: /\b(METAL(IC[OA])?|ACERO|HIERRO|FIERRO|ALUMINIO|INOX)\b/ },
    { id: 'cuerda_ratan', group: 'material', label: 'Cuerda / Ratán / Tejido', re: /\b(CUERDA|RATAN|RATTAN|MIMBRE|TEJID[OA]|WICKER|YUTE)\b/ },
    { id: 'piel', group: 'tapiz', label: 'Piel / Cuero / Vinipiel', re: /\b(PIEL|CUERO|LEATHER|VINIPIEL|ECOPIEL|GAMUZA)\b/ },
    { id: 'lino', group: 'tapiz', label: 'Lino', re: /\b(LINO|LINEN|FLAX)\b/ },
    { id: 'boucle', group: 'tapiz', label: 'Bouclé / Borrego', re: /\b(BOUCLE|BORREGO|TEDDY|SHERPA)\b/ },
    { id: 'terciopelo', group: 'tapiz', label: 'Terciopelo / Velvet / Chenille', re: /\b(TERCIOPELO|VELVET|CHENILLE|SUEDE|MICROFIBRA)\b/ },

    // Tonos y Colores
    { id: 'marfil', group: 'tono', label: 'Marfil / Ivory', re: /\b(MARFIL|IVORY)\b/ },
    { id: 'blanco', group: 'tono', label: 'Blanco / Hueso / Off-White', re: /\b(BLANC[OA]|WHITE|HUESO|OFF\s*WHITE|SNOW|SUGAR|PEARL)\b/ },
    { id: 'crema', group: 'tono', label: 'Crema / Avena / Oat', re: /\b(CREMA|CREAM|AVENA|OAT|VAINILLA|CHAMPA)\b/ },
    { id: 'beige', group: 'tono', label: 'Beige / Arena / Sand', re: /\b(BEIGE|ARENA|SAND|DUNA|NATURAL|CRUDO|ECRU)\b/ },
    { id: 'taupe', group: 'tono', label: 'Taupe / Topo / Visón', re: /\b(TAUPE|TOPO|VISON|GREIGE|MOKA|MOCHA)\b/ },
    { id: 'gris', group: 'tono', label: 'Gris / Plata / Ash', re: /\b(GRIS|GREY|GRAY|PLATA|SILVER|ASH|PERLA)\b/ },
    { id: 'grafito', group: 'tono', label: 'Grafito / Carbón / Oxford', re: /\b(GRAFITO|CARBON|CHARCOAL|OXFORD|ANTRACITA)\b/ },
    { id: 'negro', group: 'tono', label: 'Negro', re: /\b(NEGR[OA]|BLACK|ONYX|EBANO)\b/ },
    { id: 'cafe', group: 'tono', label: 'Café / Tabaco / Caramelo', re: /\b(CAFE|BROWN|TABACO|CHOCOLATE|CARAMELO|COGNAC|CAMEL|MIEL)\b/ },
    { id: 'dorado', group: 'tono', label: 'Dorado / Latón / Bronce', re: /\b(DORAD[OA]|GOLD|LATON|BRASS|BRONCE|COBRE|CHAMPAGNE)\b/ },
    { id: 'verde', group: 'tono', label: 'Verde / Olivo / Sage', re: /\b(VERDE|GREEN|OLIV[OA]|SAGE|ESMERALDA|BOSQUE|MENTA)\b/ },
    { id: 'azul', group: 'tono', label: 'Azul / Marino / Navy', re: /\b(AZUL|BLUE|MARINO|NAVY|CELESTE|PETROLEO|INDIGO)\b/ },
    { id: 'terracota', group: 'tono', label: 'Terracota / Mostaza / Rosa', re: /\b(TERRACOTA|MOSTAZA|OCRE|CORAL|ROSA|BLUSH|VINO|BURDEOS| ladrillo)\b/i }
  ];

  // 4 Plantillas oficiales (sin texto descriptivo debajo; Plantilla 4: Galería Vitrina 2 columnas grandes)
  const TEMPLATE_OPTIONS = [
    {
      id: 'recuadro',
      num: '1',
      label: '1. Recuadro',
      short: '1. Recuadro'
    },
    {
      id: 'lista',
      num: '2',
      label: '2. Lista Ejecutiva',
      short: '2. Lista Ejecutiva'
    },
    {
      id: 'editorial',
      num: '3',
      label: '3. Lookbook Editorial',
      short: '3. Lookbook Editorial'
    },
    {
      id: 'vitrina',
      num: '4',
      label: '4. Galería Vitrina',
      short: '4. Galería Vitrina'
    }
  ];

  function normalizeTemplateId(rawId) {
    const id = String(rawId || '').trim().toLowerCase();
    if (id === 'tabla') return 'vitrina';
    if (TEMPLATE_OPTIONS.some(function (t) { return t.id === id; })) return id;
    return 'recuadro';
  }

  const TEMPLATE_LAYOUT_SPEC = {
    recuadro:  { defaultCols: 3, defaultRows: 5, minCols: 1, maxCols: 10, minRows: 1, maxRows: 10 },
    vitrina:   { defaultCols: 3, defaultRows: 5, minCols: 1, maxCols: 10, minRows: 1, maxRows: 10 },
    lista:     { defaultCols: 1, defaultRows: 5, minCols: 1, maxCols: 3,  minRows: 1, maxRows: 10 },
    editorial: { defaultCols: 1, defaultRows: 5, minCols: 1, maxCols: 3,  minRows: 1, maxRows: 10 }
  };

  function getTemplateLayoutSpec(tplId) {
    const id = normalizeTemplateId(tplId);
    return TEMPLATE_LAYOUT_SPEC[id] || TEMPLATE_LAYOUT_SPEC.recuadro;
  }

  function buildDefaultTemplateLayoutsState() {
    return {
      recuadro:  { cols: 3, rows: 5 },
      lista:     { cols: 1, rows: 5 },
      editorial: { cols: 1, rows: 5 },
      vitrina:   { cols: 3, rows: 5 }
    };
  }

  function sanitizeTemplateLayoutEntry(tplId, rawEntry) {
    const spec = getTemplateLayoutSpec(tplId);
    const rawC = rawEntry && (rawEntry.cols !== undefined ? rawEntry.cols : rawEntry.c);
    const rawR = rawEntry && (rawEntry.rows !== undefined ? rawEntry.rows : rawEntry.r);
    const parsedC = parseInt(String(rawC), 10);
    const parsedR = parseInt(String(rawR), 10);
    const cols = isFinite(parsedC) ? Math.min(spec.maxCols, Math.max(spec.minCols, parsedC)) : spec.defaultCols;
    const rows = isFinite(parsedR) ? Math.min(spec.maxRows, Math.max(spec.minRows, parsedR)) : spec.defaultRows;
    return { cols: cols, rows: rows };
  }

  function sanitizeTemplateLayoutsMap(rawMap) {
    const out = buildDefaultTemplateLayoutsState();
    if (!rawMap || typeof rawMap !== 'object') return out;
    Object.keys(out).forEach(function (k) {
      if (rawMap[k] && typeof rawMap[k] === 'object') {
        out[k] = sanitizeTemplateLayoutEntry(k, rawMap[k]);
      }
    });
    return out;
  }

  function getActiveTemplateLayout(tplIdOpt) {
    const id = normalizeTemplateId(tplIdOpt || (state && state.templateId));
    const map = (state && state.templateLayouts && typeof state.templateLayouts === 'object')
      ? state.templateLayouts
      : buildDefaultTemplateLayoutsState();
    return sanitizeTemplateLayoutEntry(id, map[id]);
  }

  function setTemplateLayoutDim(tplId, colsVal, rowsVal) {
    const id = normalizeTemplateId(tplId || state.templateId);
    if (!state.templateLayouts || typeof state.templateLayouts !== 'object') {
      state.templateLayouts = buildDefaultTemplateLayoutsState();
    }
    const cur = getActiveTemplateLayout(id);
    state.templateLayouts[id] = sanitizeTemplateLayoutEntry(id, {
      cols: (colsVal !== undefined && colsVal !== null) ? colsVal : cur.cols,
      rows: (rowsVal !== undefined && rowsVal !== null) ? rowsVal : cur.rows
    });
    return state.templateLayouts[id];
  }

  // Información general presente en todos los productos del inventario (Foto y Nombre siempre incluidos)
  const FIELD_OPTIONS = [
    { key: 'precio', label: 'Precio' },
    { key: 'sku', label: 'Código / SKU' },
    { key: 'categoria', label: 'Categoría' },
    { key: 'medidas', label: 'Medidas' },
    { key: 'acabados', label: 'Acabados y materiales' },
    { key: 'cantidad', label: 'Disponibilidad' }
  ];

  const LINK_OPTION_META = [
    { key: 'requestSimilar', label: 'Botón "Solicitar similares"' },
    { key: 'showSimilar', label: 'Productos iguales / Ver prd. similares' },
    { key: 'showStock', label: 'Mostrar disponibilidad' },
    { key: 'allowQty', label: 'Selector de cantidad (− 0 +)' },
    { key: 'allowBuy', label: 'Botón Agregar' }
  ];

  const STOCK_LOCATION_OPTIONS = [
    { value: 'all', label: 'Todo disponible (Bodega + Piso + LPPT)' },
    { value: 'inmediata', label: 'Entrega inmediata (Bodega + Piso)' },
    { value: 'cedis', label: 'Solo Bodega CEDIS' },
    { value: 'piso', label: 'Solo Piso / Exhibición' },
    { value: 'lppt', label: 'Solo LPPT (Por llegar)' },
    { value: 'casa', label: 'Tienda Casa Creata' },
    { value: 'ptc', label: 'Tienda Puerto Cancún (PTC)' },
    { value: 'colosio', label: 'Tienda Colosio' },
    { value: 'playa', label: 'Tienda Playa del Carmen' },
    { value: 'outlet', label: 'Outlet' }
  ];

  let _mountedRoot = null;
  let _ctx = null;
  let _liveRenderLimit = 24; // Escritorio PC: 4 columnas × 6 filas (24) · App Web móvil / Android: 3 × 3 (9)
  let _toastTimer = null;

  function isMobileCatalogGridMode() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? String(navigator.userAgent) : '';
      const vw = (typeof window !== 'undefined' && typeof window.innerWidth === 'number') ? window.innerWidth : 0;
      if (/Electron/i.test(ua) && (vw === 0 || vw > 768)) return false;
      if (/Android/i.test(ua)) return true;
      if (vw > 0 && vw <= 768) return true;
    } catch (e) {}
    return false;
  }

  function getCatalogGridPageSize() {
    return isMobileCatalogGridMode() ? 9 : 24;
  }

  function buildDefaultFieldsState() {
    return {
      precio: true,
      sku: false,
      categoria: false,
      medidas: true,
      acabados: true,
      cantidad: true
    };
  }

  function buildDefaultLinkOptsState() {
    return {
      requestSimilar: true,
      showSimilar: false, // SIEMPRE desactivado por defecto hasta que el asesor lo active y elija 1..4
      showStock: true,
      allowQty: true,
      allowBuy: true
    };
  }

  const state = {
    step: 'questions',
    allItems: [],
    // Múltiples plantillas / borradores activos simultáneamente (como Cotización)
    drafts: [],
    activeDraftId: '',
    // Filtros unificados
    searchTerms: [],
    liveSearchDraft: '',
    fabricQuery: '',
    selectedFabrics: [],
    woodToneQuery: '',
    selectedWoodsAndTones: [],
    availabilityFilter: 'all',
    scopeSig: '',
    minStockQty: 1,
    activeMainCat: 'ALL',
    selectedSubs: [],
    descQuery: '',
    selectedDescTraits: [],
    descMatchMode: 'smart',
    filtersExpanded: false,
    // Configuración del catálogo
    docName: '',
    clientTitle: '',
    clientNote: '',
    advisorWhatsapp: '',
    clientMode: 'none', // 'search' | 'create' | 'none' (Opcional)
    clientQuery: '',
    clientResults: [],
    clientBusy: false,
    clientMsg: '',
    clientPhone: '',
    clientNew: { nombre: '', telefono: '', correo: '' },
    deliveryMode: 'url', // 'url' (Link Interactivo) | 'pdf' (PDF No Interactivo: solo logo arriba derecha + productos)
    includeIntroLogoPages: false,
    templateId: 'recuadro', // 'recuadro' | 'lista' | 'editorial' | 'vitrina'
    templateLayouts: buildDefaultTemplateLayoutsState(),
    photoScalePct: 100, // Tamaño de foto interactivo (50..150 %) aplicado en vista previa y PDF
    sortMode: 'price-asc',
    priceFormat: 'desde',
    discountPct: 0,
    qtyMode: 'exact',
    fields: buildDefaultFieldsState(),
    linkOpts: buildDefaultLinkOptsState(),
    // Configuración de "Ver prd. similares" (siempre inicia desactivado; al activar pregunta 1, 2, 3 o 4)
    similarPromptOpen: false,
    similarCount: 0, // 0 = sin elegir aún, 1..4 = cantidad configurada
    customSimilarsBySku: {}, // { [baseSku]: ['SKU1', 'SKU2', ...] }
    similarEditorModal: null, // { sku: string, query: string }
    // Selección explícita (0 seleccionados por defecto; separa Categorías vs App Inventario vs Cliente)
    selectedIds: {}, // seleccionados en la cuadrícula de categorías del editor
    excludedIds: {}, // compatibilidad interna
    pickedSkus: {}, // seleccionados desde la app principal de Inventario ("Catálogo")
    clientSelectedItems: [], // [{ sku, qty, name }] ya elegidos por el cliente (en botón separado)
    keepClientItemsInReply: true,
    clientItemsModalOpen: false,
    partidasMeta: {}, // { [itemId]: { qty: number, note: string, source: 'inventario'|'catalogo'|'cliente' } }
    // Seguimiento de PDF / Historial agrupado por cliente, Edición URL, Modales y Respuestas
    catalogId: '',
    editingCatalogId: '',
    replyingToEntry: null,
    lastGeneratedSig: '',
    unseenReplies: 0,
    catReplies: [],
    resultModal: null,
    duplicateConfirmModal: null,
    histModal: null, // { history: [], selectedGroupKey: '' }
    replyModal: null,
    zoomModal: null,
    templatePreviewId: '',
    templateLayoutModal: null
  };

  // Tamaño de texto de la información del producto CONSTANTE (no cambia al modificar filas × columnas)
  // PDF (pt) y vista previa de hoja (px miniatura / px ampliada). Las fichas se adaptan con
  // recorte limpio (ellipsis / line-clamp / overflow) en lugar de encoger el texto.
  const CCAT_INFO_FONT_PT = Object.freeze({
    gridTitle: 6.6, gridPrice: 6.4, gridSpec: 5.5,
    rowTitle: 7.8, rowPrice: 7.4, rowSpec: 6.2
  });
  const CCAT_INFO_LINE_MM = Object.freeze({
    gridTitle: 2.6, gridPrice: 2.5, gridSpec: 2.3,
    rowTitle: 3.2, rowPrice: 3.0, rowSpec: 2.6
  });
  const CCAT_PREVIEW_FONT_PX = Object.freeze({
    gridTitle: '4.8px', gridSmall: '4.2px', gridTitleXl: '7px', gridSmallXl: '6px',
    rowTitle: '5.6px', rowSmall: '4.8px', rowTitleXl: '8px', rowSmallXl: '7px'
  });

  const PHOTO_SCALE_MIN = 50;
  const PHOTO_SCALE_MAX = 150;
  const PHOTO_SCALE_DEFAULT = 100;
  const KEVIN_OWNER_EMAIL = 'kevin.reyna@grupoanipa.com';

  function clampPhotoScalePct(v) {
    const n = Math.round(Number(v));
    if (!isFinite(n) || n <= 0) return PHOTO_SCALE_DEFAULT;
    return Math.max(PHOTO_SCALE_MIN, Math.min(PHOTO_SCALE_MAX, n));
  }

  function getPhotoScaleFactor() {
    return clampPhotoScalePct(state.photoScalePct) / 100;
  }

  // Proporción del área de foto en fichas de cuadrícula (Recuadro / Galería Vitrina):
  // < 100 % encoge la foto dentro de su área; > 100 % agranda el área de foto (tope 80 %)
  function getScaledGridStageRatio(baseRatio) {
    const k = getPhotoScaleFactor();
    if (k <= 1) return baseRatio;
    return Math.min(0.8, Number((baseRatio * k).toFixed(3)));
  }

  // Factor interno de la imagen dentro de su caja (solo reduce cuando la escala es < 100 %)
  function getPhotoInnerFitFactor() {
    return Math.min(1, getPhotoScaleFactor());
  }

  // Botón "Todas las claves": visible ÚNICAMENTE para Kevin con su sesión real (nunca en Vista Asesor)
  function getActiveCatalogSessionSafe() {
    try {
      if (!_ctx) return null;
      if (_ctx.session && typeof _ctx.session === 'object') return _ctx.session;
      if (typeof _ctx.getSession === 'function') {
        const s = _ctx.getSession();
        if (s && typeof s === 'object') return s;
      }
    } catch (e) {}
    return null;
  }

  function isKevinOwnerCatalogSession() {
    try {
      const sess = getActiveCatalogSessionSafe();
      if (!sess || sess.mustChangeKey || sess.isGuest || sess.forceAdvisorPreview) return false;
      if (sess.isAdmin === false && String(sess.puesto || '').toUpperCase().indexOf('ASESOR') !== -1) return false;
      const em = String(sess.correo || sess.email || '').trim().toLowerCase().replace(/,/g, '.');
      if (em !== KEVIN_OWNER_EMAIL) return false;
      try {
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('creata_inv_kevin_role_preview_v1') === 'ASESOR') return false;
      } catch (eSs) {}
      return true;
    } catch (e) {
      return false;
    }
  }

  function showComingSoonAlert() {
    const msg = 'Próximamente';
    if (typeof showModuleToast === 'function') showModuleToast(msg);
    try {
      if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(msg);
      }
    } catch (eAl) {}
    return msg;
  }

  /**
   * (Próximamente) Agrupa productos modulares / juegos de varias claves en una sola ficha.
   * Listo para activarse cuando el usuario lo desbloquee; HOY no se usa en el render ni en el PDF.
   *
   * Reglas preparadas:
   *  - Agrupa salas modulares (SALAS MODULARES / SALAS EN L), juegos de comedor (mesa + sillas) y
   *    recámaras / camas (cama + burós + cabecera) por MODELO normalizado (+ categoría principal).
   *  - Suma los precios de lista de cada componente (priceNum × cantidad de piezas del juego).
   *  - Elige la foto del juego completo: primero la clave cuyo nombre indique conjunto
   *    (JUEGO / SET / COMPLETO / MODULAR / SALA EN L), si no, la de mayor precio con foto.
   *
   * @param {Array<Object>} items Productos normalizados del constructor (normalizeBuilderItems).
   * @returns {Array<{groupKey:string, model:string, mainCategory:string, kind:string, skus:string[],
   *   components:Array<{sku:string,name:string,priceNum:number,qty:number}>, totalPriceNum:number,
   *   image:string, coverSku:string}>} Solo grupos con 2 o más claves.
   */
  function resolveModularGroupPreviewSpec(items) {
    const list = Array.isArray(items) ? items : [];
    const MODULAR_RE = /(MODULAR|SECCIONAL|SALA(S)? EN L|ESQUINER|CHAISE|COMEDOR|SILLA|MESA DE COMEDOR|CAMA|CABECERA|BURO|BURÓ|RECAMARA|RECÁMARA)/;
    const COVER_RE = /(JUEGO|SET|COMPLETO|CONJUNTO|MODULAR|SALA EN L)/;
    const groups = {};
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it) continue;
      const blob = String([it.mainCategory, it.subCategory, it.categoryLabel, it.rawType, it.name].join(' ')).toUpperCase();
      if (!MODULAR_RE.test(blob)) continue;
      const model = String(it.model || '').trim().toUpperCase();
      if (!model || model === '—' || model === '-') continue;
      const kind = /COMEDOR|SILLA|MESA DE COMEDOR/.test(blob) ? 'comedor'
        : (/CAMA|CABECERA|BURO|BURÓ|RECAMARA|RECÁMARA/.test(blob) ? 'recamara' : 'sala-modular');
      const key = kind + '|' + String(it.mainCategory || '').toUpperCase() + '|' + model;
      if (!groups[key]) groups[key] = { groupKey: key, model: model, mainCategory: String(it.mainCategory || ''), kind: kind, members: [] };
      groups[key].members.push(it);
    }
    return Object.keys(groups).map(function (k) {
      const g = groups[k];
      if (g.members.length < 2) return null;
      const components = g.members.map(function (m) {
        const meta = (state.partidasMeta && state.partidasMeta[m.id]) || {};
        return { sku: String(m.sku || m.id || ''), name: String(m.name || ''), priceNum: Number(m.priceNum) || 0, qty: Math.max(1, Number(meta.qty) || 1) };
      });
      const totalPriceNum = components.reduce(function (acc, c) { return acc + c.priceNum * c.qty; }, 0);
      const withPhoto = g.members.filter(function (m) { return m.image && m.image !== PLACEHOLDER_SVG; });
      const cover = withPhoto.find(function (m) { return COVER_RE.test(String(m.name || '').toUpperCase()); })
        || withPhoto.slice().sort(function (a, b) { return (Number(b.priceNum) || 0) - (Number(a.priceNum) || 0); })[0]
        || g.members[0];
      return {
        groupKey: g.groupKey,
        model: g.model,
        mainCategory: g.mainCategory,
        kind: g.kind,
        skus: components.map(function (c) { return c.sku; }),
        components: components,
        totalPriceNum: Number(totalPriceNum.toFixed(2)),
        image: String((cover && cover.image) || PLACEHOLDER_SVG),
        coverSku: String((cover && (cover.sku || cover.id)) || '')
      };
    }).filter(Boolean);
  }

  function hasVal(v) {
    const t = String(v == null ? '' : v).trim().toUpperCase();
    return !!t && ['—', '-', 'ESTÁNDAR', 'ESTANDAR', 'NATURAL', 'POR CONFIRMAR', 'N/A', 'UNDEFINED', 'NULL'].indexOf(t) === -1;
  }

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

  function getSafeLogoSrc() {
    const raw = (typeof window !== 'undefined' && window.CREATA_LOGO_B64) ? String(window.CREATA_LOGO_B64).trim() : '';
    if (!raw) return '';
    if (/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(raw)) return raw;
    if (/^(?:https?:\/\/|\.?\/?fotos\/)/i.test(raw) && !/[<>"']/.test(raw)) return raw;
    return '';
  }

  function formatNumberMXN(num) {
    const n = Number(num) || 0;
    return n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatCurrencyMXN(num) {
    return '$' + formatNumberMXN(num);
  }

  function getActiveDiscountPctForDisplay() {
    const pct = Math.max(0, Math.min(95, Number(state.discountPct) || 0));
    if (pct > 0 && (state.priceFormat === 'descuento' || Number(state.discountPct) > 0)) {
      return pct;
    }
    return 0;
  }

  function effectiveUnitPrice(item) {
    const base = Number(item && item.priceNum) || 0;
    const pct = getActiveDiscountPctForDisplay();
    if (pct > 0) {
      return Math.round(base * (1 - pct / 100) * 100) / 100;
    }
    return base;
  }

  function formatItemPrice(item) {
    const base = Number(item && item.priceNum) || 0;
    const pct = getActiveDiscountPctForDisplay();
    if (pct > 0) {
      const finalP = effectiveUnitPrice(item);
      return 'PRECIO: ' + formatNumberMXN(base) + ' PRECIO ACTUAL: ' + formatNumberMXN(finalP);
    }
    if (state.priceFormat === 'exacto') {
      return formatCurrencyMXN(base);
    }
    if (state.priceFormat === 'iva') {
      return formatCurrencyMXN(base) + ' (IVA inc.)';
    }
    return 'Desde ' + formatCurrencyMXN(base);
  }

  function formatUniversalAcabados(it) {
    if (!it) return 'Acabado de línea';
    const parts = [];
    const seen = {};
    function pushClean(v) {
      if (!hasVal(v)) return;
      const clean = String(v).trim();
      const key = normPlain(clean);
      if (!key || seen[key]) return;
      seen[key] = true;
      parts.push(clean);
    }
    pushClean(it.fabric);
    pushClean(it.fabricColor);
    pushClean(it.wood);
    pushClean(it.woodColor);
    pushClean(it.materials);
    return parts.length ? parts.slice(0, 3).join(' · ') : 'Acabado de línea';
  }

  function formatUniversalCategory(it) {
    if (!it) return 'MUEBLES';
    if (hasVal(it.subCategory)) return String(it.subCategory).trim();
    if (hasVal(it.mainCategory)) return String(it.mainCategory).trim();
    if (hasVal(it.categoryLabel)) return String(it.categoryLabel).trim();
    return 'MUEBLES';
  }

  function formatUniversalMeasures(it) {
    if (it && hasVal(it.measures)) return String(it.measures).trim();
    return 'Medida estándar';
  }

  function formatQty(rawQty) {
    if (!state.fields.cantidad || state.qtyMode === 'hide') return null;
    const q = Math.max(0, Math.floor(Number(rawQty) || 0));
    if (state.qtyMode === 'available_only') return q > 0 ? 'DISPONIBLE' : 'BAJO PEDIDO';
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

  function formatStockBreakdown(item) {
    if (!state.fields.desgloseStock || !item) return '';
    const parts = [];
    if (item.bodegaQty > 0) parts.push('Bod: ' + item.bodegaQty);
    if (item.pisoQty > 0) parts.push('Piso: ' + item.pisoQty);
    if (item.lpptQty > 0) parts.push('LPPT: ' + item.lpptQty);
    return parts.join(' · ');
  }

  function inferColorBucket(colorRaw, fabricRaw, woodRaw) {
    const txt = normPlain([colorRaw, fabricRaw, woodRaw].join(' '));
    if (/(MARFIL|IVORY|CREMA|BLANCO|WHITE|HUESO|SUGAR|OFF)/.test(txt)) return 'Marfil / Blanco / Crema';
    if (/(BEIGE|ARENA|SAND|OAT|AVENA|CHAMPA|LINO)/.test(txt)) return 'Beige / Arena';
    if (/(GRIS|GREY|GRAY|PLATA|ASH|OXFORD|GRAFITO)/.test(txt)) return 'Gris / Grafito';
    if (/(TAUPE|TOPO|VISON|MOKA|CAFE|BROWN|TABACO|NOGAL|PAROTA)/.test(txt)) return 'Madera / Taupe / Café';
    if (/(OLIVO|OLIVE|VERDE|GREEN|SAGE|ESMERALDA)/.test(txt)) return 'Verde / Olivo';
    if (/(AZUL|BLUE|NAVY|MARINO)/.test(txt)) return 'Azul / Marino';
    if (/(NEGRO|BLACK|CARBON|CHARCOAL)/.test(txt)) return 'Negro / Carbón';
    return 'Tonos Naturales';
  }

  function inferPriceTier(priceNum) {
    const p = Number(priceNum) || 0;
    if (p < 12000) return 'Hasta $12,000';
    if (p <= 28000) return '$12,000 - $28,000';
    return 'Más de $28,000';
  }

  function inferSizeGroup(measures) {
    const m = String(measures || '');
    const nums = m.match(/\d+(?:\.\d+)?/g);
    if (!nums || !nums.length) return 'Medida estándar';
    const maxDim = Math.max.apply(null, nums.map(Number));
    if (maxDim >= 230) return 'Formato Grande (230+ cm)';
    if (maxDim >= 140) return 'Formato Mediano (140-229 cm)';
    return 'Formato Compacto (<140 cm)';
  }

  function inferAvailabilityLabel(it) {
    const bod = Number(it.bodegaQty) || 0;
    const pis = Number(it.pisoQty) || 0;
    const lp = Number(it.lpptQty) || 0;
    if (bod > 0) return 'Entrega inmediata (Bodega)';
    if (pis > 0) return 'Disponible en Piso / Exhibición';
    if (lp > 0) return 'Próxima llegada (LPPT)';
    return 'Disponible';
  }

  function cleanFinishToken(val) {
    const v = String(val || '').trim();
    if (!v || /^(?:—|-|EST[ÁA]NDAR|POR\s+CONFIRMAR|N\/A|SIN\s+DATO|NONE)$/i.test(v)) return '';
    return v.toUpperCase();
  }

  function extractItemTraits(raw, searchBlob) {
    const matched = [];
    for (let i = 0; i < DESCRIPTION_TRAITS.length; i++) {
      const tr = DESCRIPTION_TRAITS[i];
      if (tr.re.test(searchBlob)) {
        matched.push(tr.id);
      }
    }
    return matched;
  }

  function normalizeBuilderItems(rawItems) {
    if (!Array.isArray(rawItems)) return [];
    const out = [];
    for (let i = 0; i < rawItems.length; i++) {
      const r = rawItems[i];
      if (!r || !r.sku) continue;
      const mainCat = normPlain(r.mainCategory || 'COMPLEMENTOS');
      const subCat = String(r.subCategory || r.categoryLabel || 'MUEBLES').trim().toUpperCase();
      const priceNum = Number(r.priceNum) || 0;
      const bod = Number(r.bodegaQty) || 0;
      const pis = Number(r.pisoQty) || 0;
      const lp = Number(r.lpptQty) || 0;
      const qty = Math.max(0, Number(r.qty) || (bod + pis + lp));
      const img = String(r.image || '').trim();
      if (!img || img === PLACEHOLDER_SVG || /^data:image\/svg\+xml/i.test(img)) continue;
      const sw = String(r.swatchImage || '').trim() || img;

      const cleanFab = cleanFinishToken(r.rawFabric || r.fabric);
      const cleanFabColor = cleanFinishToken(r.rawFabricColor || r.fabricColor);
      const cleanWood = cleanFinishToken(r.rawWood || r.wood);
      const cleanWoodColor = cleanFinishToken(r.woodColor);
      const cleanMat = cleanFinishToken(r.materials);
      const provClean = String(r.provider || '').trim().toUpperCase();
      const skuUpper = String(r.sku || '').trim().toUpperCase();
      const provAliases = [];
      if (provClean) provAliases.push(provClean);
      if (/^BAR/.test(skuUpper) || /BARSA/.test(provClean)) provAliases.push('BARSA');
      if (/^SK/.test(skuUpper) || /SKANOR/.test(provClean)) provAliases.push('SKANOR');
      if (/^ARM/.test(skuUpper) || /ARMANI|ARMARIO/.test(provClean)) provAliases.push('ARMARIO ARMANI');
      if (/^GAF/.test(skuUpper) || /GAF/.test(provClean)) provAliases.push('GAF');

      const searchBlob = normPlain([
        r.sku, r.name, r.groupTitle, mainCat, subCat, r.rawType, r.model, r.variantLabel,
        r.measures, r.fabric, r.fabricColor, r.wood, r.woodColor, r.materials,
        provAliases.join(' ')
      ].join(' '));
      const searchWords = searchBlob.split(/[^A-Z0-9]+/).filter(function (w) { return w.length >= 2; });

      const fabricTokens = [];
      if (cleanFab) fabricTokens.push(cleanFab);
      if (cleanMat && /(LINO|BOUCLE|TERCIOPELO|VELVET|PIEL|CUERO|VINIPIEL|CHENILLE|TELA|ALGODON|POLIESTER)/.test(normPlain(cleanMat)) && fabricTokens.indexOf(cleanMat) === -1) {
        fabricTokens.push(cleanMat);
      }

      const woodToneTokens = [];
      [cleanWood, cleanWoodColor, cleanFabColor].forEach(function (tok) {
        if (tok && woodToneTokens.indexOf(tok) === -1) woodToneTokens.push(tok);
      });

      const traits = extractItemTraits(r, searchBlob);
      const cedisQ = Number(r.cedisQty !== undefined ? r.cedisQty : bod) || 0;
      const casaQ = Number(r.casaQty) || 0;
      const ptcQ = Number(r.ptcQty) || 0;
      const colQ = Number(r.colQty) || 0;
      const plaQ = Number(r.plaQty) || 0;
      const outQ = Number(r.outQty) || 0;
      const branchParts = [];
      if (cedisQ > 0) branchParts.push('CEDIS: ' + cedisQ);
      if (casaQ > 0) branchParts.push('Casa Creata: ' + casaQ);
      if (ptcQ > 0) branchParts.push('PTC: ' + ptcQ);
      if (colQ > 0) branchParts.push('Colosio: ' + colQ);
      if (plaQ > 0) branchParts.push('Playa: ' + plaQ);
      if (outQ > 0) branchParts.push('Outlet: ' + outQ);
      if (lp > 0) branchParts.push('LPPT: ' + lp);

      out.push({
        id: String(r.sku),
        sku: String(r.sku),
        name: String(r.name || r.sku),
        mainCategory: mainCat,
        subCategory: subCat,
        categoryLabel: String(r.categoryLabel || subCat),
        rawType: String(r.rawType || ''),
        model: String(r.model || '—'),
        variantLabel: String(r.variantLabel || ''),
        measures: String(r.measures || 'Por confirmar'),
        fabric: String(r.fabric || 'ESTÁNDAR'),
        fabricColor: String(r.fabricColor || 'NATURAL'),
        wood: String(r.wood || 'ESTÁNDAR'),
        woodColor: cleanWoodColor || 'NATURAL',
        materials: String(r.materials || ''),
        provider: provClean,
        fabricTokens: fabricTokens,
        woodToneTokens: woodToneTokens,
        traits: traits,
        priceNum: priceNum,
        bodegaQty: bod,
        pisoQty: pis,
        lpptQty: lp,
        cedisQty: cedisQ,
        casaQty: casaQ,
        ptcQty: ptcQ,
        colQty: colQ,
        plaQty: plaQ,
        outQty: outQ,
        scopeQty: Number(r.scopeQty) || 0,
        branchStockText: branchParts.join(' · '),
        qty: qty,
        image: img,
        swatchImage: sw,
        colorBucket: inferColorBucket(r.fabricColor, r.fabric, r.wood),
        priceTier: inferPriceTier(priceNum),
        sizeGroup: inferSizeGroup(r.measures),
        availability: inferAvailabilityLabel({ bodegaQty: bod, pisoQty: pis, lpptQty: lp }),
        _searchBlob: searchBlob,
        _searchWords: searchWords
      });
    }
    return out;
  }

  const CATALOG_DRAFTS_KEY = 'creata_crear_catalogo_drafts_v1';

  function loadSavedPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      if (p.templateId) state.templateId = normalizeTemplateId(p.templateId);
      if (p.templateLayouts && typeof p.templateLayouts === 'object') {
        state.templateLayouts = sanitizeTemplateLayoutsMap(p.templateLayouts);
      }
      if (p.photoScalePct !== undefined) state.photoScalePct = clampPhotoScalePct(p.photoScalePct);
      if (p.deliveryMode === 'pdf' || p.deliveryMode === 'url') state.deliveryMode = p.deliveryMode;
      state.includeIntroLogoPages = false;
      if (typeof p.advisorWhatsapp === 'string') state.advisorWhatsapp = p.advisorWhatsapp;
      if (p.sortMode) state.sortMode = p.sortMode;
      if (p.priceFormat) state.priceFormat = p.priceFormat;
      if (typeof p.discountPct === 'number') state.discountPct = Math.max(0, Math.min(95, p.discountPct));
      if (p.qtyMode) state.qtyMode = p.qtyMode;
      if (p.fields && typeof p.fields === 'object') {
        FIELD_OPTIONS.forEach(function (f) {
          if (typeof p.fields[f.key] === 'boolean') state.fields[f.key] = p.fields[f.key];
        });
      }
      if (p.linkOpts && typeof p.linkOpts === 'object') {
        LINK_OPTION_META.forEach(function (lo) {
          if (lo.key === 'showSimilar') return; // SIEMPRE desactivado por defecto
          if (typeof p.linkOpts[lo.key] === 'boolean') state.linkOpts[lo.key] = p.linkOpts[lo.key];
        });
      }
      state.linkOpts.showSimilar = false;
      state.similarCount = 0;
      state.similarPromptOpen = false;
    } catch (e) {}
  }

  function savePrefs() {
    try {
      const linkOptsToSave = Object.assign({}, state.linkOpts, { showSimilar: false });
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({
        templateId: state.templateId,
        templateLayouts: sanitizeTemplateLayoutsMap(state.templateLayouts),
        photoScalePct: clampPhotoScalePct(state.photoScalePct),
        deliveryMode: state.deliveryMode,
        includeIntroLogoPages: false,
        advisorWhatsapp: state.advisorWhatsapp,
        sortMode: state.sortMode,
        priceFormat: state.priceFormat,
        discountPct: state.discountPct,
        qtyMode: state.qtyMode,
        fields: state.fields,
        linkOpts: linkOptsToSave
      }));
    } catch (e) {}
    syncActiveCatalogDraft();
  }

  function nextCatalogDraftLabel() {
    const used = {};
    (state.drafts || []).forEach(function (d) {
      const m = String((d && d.label) || '').match(/^Plantilla\s+(\d+)$/i);
      if (m) used[Number(m[1])] = true;
    });
    let n = 1;
    while (used[n]) n++;
    return 'Plantilla ' + n;
  }

  function snapshotCurrentStateToDraftObj(existingId, existingLabel) {
    const id = existingId || ('cdraft_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
    return {
      id: id,
      label: existingLabel || nextCatalogDraftLabel(),
      updatedAt: Date.now(),
      clientTitle: state.clientTitle || '',
      clientPhone: state.clientPhone || '',
      clientMode: state.clientMode || 'none',
      deliveryMode: state.deliveryMode || 'url',
      templateId: normalizeTemplateId(state.templateId),
      templateLayouts: sanitizeTemplateLayoutsMap(state.templateLayouts),
      photoScalePct: clampPhotoScalePct(state.photoScalePct),
      sortMode: state.sortMode || 'price-asc',
      priceFormat: state.priceFormat || 'desde',
      discountPct: Number(state.discountPct) || 0,
      qtyMode: state.qtyMode || 'exact',
      fields: Object.assign(buildDefaultFieldsState(), state.fields || {}),
      linkOpts: Object.assign(buildDefaultLinkOptsState(), state.linkOpts || {}),
      similarCount: Number(state.similarCount) || 0,
      similarPromptOpen: Boolean(state.similarPromptOpen),
      customSimilarsBySku: JSON.parse(JSON.stringify(state.customSimilarsBySku || {})),
      selectedIds: Object.assign({}, state.selectedIds || {}),
      pickedSkus: Object.assign({}, state.pickedSkus || {}),
      clientSelectedItems: JSON.parse(JSON.stringify(state.clientSelectedItems || [])),
      keepClientItemsInReply: state.keepClientItemsInReply !== false,
      partidasMeta: JSON.parse(JSON.stringify(state.partidasMeta || {})),
      editingCatalogId: state.editingCatalogId || '',
      replyingToEntry: state.replyingToEntry ? JSON.parse(JSON.stringify(state.replyingToEntry)) : null
    };
  }

  function applyDraftObjToState(d) {
    if (!d || typeof d !== 'object') return;
    state.activeDraftId = d.id;
    state.clientTitle = String(d.clientTitle || '');
    state.clientPhone = String(d.clientPhone || '');
    state.clientMode = d.clientMode || (state.clientTitle ? 'search' : 'none');
    state.deliveryMode = d.deliveryMode === 'pdf' ? 'pdf' : 'url';
    state.templateId = normalizeTemplateId(d.templateId);
    if (d.templateLayouts && typeof d.templateLayouts === 'object') {
      state.templateLayouts = sanitizeTemplateLayoutsMap(d.templateLayouts);
    }
    if (d.photoScalePct !== undefined) state.photoScalePct = clampPhotoScalePct(d.photoScalePct);
    state.sortMode = d.sortMode || 'price-asc';
    state.priceFormat = d.priceFormat || 'desde';
    state.discountPct = Math.max(0, Math.min(95, Number(d.discountPct) || 0));
    state.qtyMode = d.qtyMode || 'exact';
    state.fields = Object.assign(buildDefaultFieldsState(), d.fields || {});
    state.linkOpts = Object.assign(buildDefaultLinkOptsState(), d.linkOpts || {});
    state.similarCount = Math.max(0, Math.min(4, Number(d.similarCount) || 0));
    if (!state.linkOpts.showSimilar) {
      state.similarCount = 0;
      state.similarPromptOpen = false;
    } else {
      state.similarPromptOpen = state.similarCount === 0 ? true : Boolean(d.similarPromptOpen);
    }
    state.customSimilarsBySku = (d.customSimilarsBySku && typeof d.customSimilarsBySku === 'object') ? JSON.parse(JSON.stringify(d.customSimilarsBySku)) : {};
    state.selectedIds = (d.selectedIds && typeof d.selectedIds === 'object') ? Object.assign({}, d.selectedIds) : {};
    state.pickedSkus = (d.pickedSkus && typeof d.pickedSkus === 'object') ? Object.assign({}, d.pickedSkus) : {};
    state.clientSelectedItems = Array.isArray(d.clientSelectedItems) ? JSON.parse(JSON.stringify(d.clientSelectedItems)) : [];
    state.keepClientItemsInReply = d.keepClientItemsInReply !== false;
    state.partidasMeta = (d.partidasMeta && typeof d.partidasMeta === 'object') ? JSON.parse(JSON.stringify(d.partidasMeta)) : {};
    state.editingCatalogId = String(d.editingCatalogId || '');
    state.replyingToEntry = d.replyingToEntry || null;
    state.catalogId = state.editingCatalogId || '';
    state.clientItemsModalOpen = false;
    state.similarEditorModal = null;
  }

  function persistCatalogDraftsToStorage() {
    try {
      const payload = {
        activeDraftId: state.activeDraftId,
        drafts: (state.drafts || []).slice(0, 12)
      };
      localStorage.setItem(CATALOG_DRAFTS_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function syncActiveCatalogDraft() {
    if (!Array.isArray(state.drafts) || !state.drafts.length) return;
    const idx = state.drafts.findIndex(function (d) { return d && d.id === state.activeDraftId; });
    if (idx < 0) return;
    const cur = state.drafts[idx];
    state.drafts[idx] = snapshotCurrentStateToDraftObj(cur.id, cur.label);
    persistCatalogDraftsToStorage();
  }

  function initCatalogDraftsSystem() {
    let loaded = null;
    try {
      const raw = localStorage.getItem(CATALOG_DRAFTS_KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch (e) {}
    const validDrafts = (loaded && Array.isArray(loaded.drafts))
      ? loaded.drafts.filter(function (d) { return d && d.id; })
      : [];
    if (validDrafts.length) {
      state.drafts = validDrafts;
      const target = validDrafts.find(function (d) { return d.id === loaded.activeDraftId; }) || validDrafts[0];
      applyDraftObjToState(target);
      return;
    }
    state.selectedIds = {};
    state.pickedSkus = {};
    state.clientSelectedItems = [];
    state.linkOpts.showSimilar = false;
    state.similarCount = 0;
    state.similarPromptOpen = false;
    const first = snapshotCurrentStateToDraftObj('', 'Plantilla 1');
    state.drafts = [first];
    state.activeDraftId = first.id;
    persistCatalogDraftsToStorage();
  }

  function createNewCatalogDraft(switchNow) {
    syncActiveCatalogDraft();
    const label = nextCatalogDraftLabel();
    const freshFields = Object.assign(buildDefaultFieldsState(), state.fields || {});
    const freshLinkOpts = Object.assign(buildDefaultLinkOptsState(), state.linkOpts || {}, { showSimilar: false });
    const draft = {
      id: 'cdraft_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      label: label,
      updatedAt: Date.now(),
      clientTitle: '',
      clientPhone: '',
      clientMode: 'none',
      deliveryMode: state.deliveryMode || 'url',
      templateId: normalizeTemplateId(state.templateId),
      sortMode: state.sortMode || 'price-asc',
      priceFormat: state.priceFormat || 'desde',
      discountPct: Number(state.discountPct) || 0,
      qtyMode: state.qtyMode || 'exact',
      fields: freshFields,
      linkOpts: freshLinkOpts,
      similarCount: 0,
      similarPromptOpen: false,
      customSimilarsBySku: {},
      selectedIds: {},
      pickedSkus: {},
      clientSelectedItems: [],
      keepClientItemsInReply: true,
      partidasMeta: {},
      editingCatalogId: '',
      replyingToEntry: null
    };
    state.drafts.push(draft);
    if (switchNow !== false) {
      applyDraftObjToState(draft);
    }
    persistCatalogDraftsToStorage();
    return draft;
  }

  function switchCatalogDraft(draftId) {
    if (!draftId || draftId === state.activeDraftId) return;
    syncActiveCatalogDraft();
    const found = (state.drafts || []).find(function (d) { return d && d.id === draftId; });
    if (!found) return;
    applyDraftObjToState(found);
    persistCatalogDraftsToStorage();
  }

  function closeCatalogDraft(draftId) {
    if (!Array.isArray(state.drafts) || !state.drafts.length) return;
    if (state.drafts.length <= 1) {
      // Si solo queda 1 plantilla, limpiarla a estado nuevo en 0 seleccionados
      state.selectedIds = {};
      state.pickedSkus = {};
      state.clientSelectedItems = [];
      state.partidasMeta = {};
      state.customSimilarsBySku = {};
      state.clientTitle = '';
      state.clientPhone = '';
      state.clientMode = 'none';
      state.editingCatalogId = '';
      state.replyingToEntry = null;
      state.linkOpts.showSimilar = false;
      state.similarCount = 0;
      state.similarPromptOpen = false;
      state.drafts[0] = snapshotCurrentStateToDraftObj(state.drafts[0].id, 'Plantilla 1');
      state.activeDraftId = state.drafts[0].id;
      persistCatalogDraftsToStorage();
      return;
    }
    const idx = state.drafts.findIndex(function (d) { return d && d.id === draftId; });
    if (idx < 0) return;
    const wasActive = state.drafts[idx].id === state.activeDraftId;
    state.drafts.splice(idx, 1);
    if (wasActive) {
      const next = state.drafts[Math.max(0, idx - 1)] || state.drafts[0];
      applyDraftObjToState(next);
    }
    persistCatalogDraftsToStorage();
  }

  // Motor de similitud por producto (para "Productos iguales / Ver prd. similares" 1..4 editable en editor)
  function computeAutoSimilarItemsForSku(baseSku, maxCount) {
    const skU = String(baseSku || '').trim().toUpperCase();
    const cap = Math.max(1, Math.min(8, Number(maxCount) || 4));
    const base = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === skU; });
    if (!base) return [];
    const baseTraits = Array.isArray(base.traits) ? base.traits : [];
    const scored = [];
    for (let i = 0; i < state.allItems.length; i++) {
      const cand = state.allItems[i];
      if (!cand || String(cand.sku).toUpperCase() === skU) continue;
      let sc = 0;
      if (cand.subCategory && cand.subCategory === base.subCategory) sc += 6;
      else if (cand.mainCategory && cand.mainCategory === base.mainCategory) sc += 2;
      if (cand.colorBucket && cand.colorBucket === base.colorBucket) sc += 2;
      if (cand.wood && base.wood && hasVal(cand.wood) && cand.wood === base.wood) sc += 2;
      if (cand.sizeGroup && cand.sizeGroup === base.sizeGroup) sc += 1.5;
      if (baseTraits.length && Array.isArray(cand.traits)) {
        for (let t = 0; t < baseTraits.length; t++) {
          if (cand.traits.indexOf(baseTraits[t]) !== -1) sc += 1.2;
        }
      }
      if (base.priceNum > 0 && cand.priceNum > 0) {
        const diffRatio = Math.abs(cand.priceNum - base.priceNum) / base.priceNum;
        if (diffRatio <= 0.25) sc += 2;
        else if (diffRatio <= 0.45) sc += 1;
      }
      if (sc > 0) scored.push({ item: cand, score: sc });
    }
    scored.sort(function (a, b) {
      return (b.score - a.score) || (Math.abs(a.item.priceNum - base.priceNum) - Math.abs(b.item.priceNum - base.priceNum));
    });
    return scored.slice(0, cap).map(function (entry) { return entry.item; });
  }

  function getEffectiveSimilarItemsForSku(baseSku, overrideCount) {
    const skU = String(baseSku || '').trim().toUpperCase();
    const count = Math.max(0, Math.min(4, Number(overrideCount !== undefined ? overrideCount : state.similarCount) || 0));
    if (!skU || count <= 0) return [];
    const customList = Array.isArray(state.customSimilarsBySku[skU]) ? state.customSimilarsBySku[skU] : null;
    const out = [];
    const seen = {};
    seen[skU] = true;
    if (customList) {
      for (let i = 0; i < customList.length && out.length < count; i++) {
        const cSku = String(customList[i] || '').trim().toUpperCase();
        if (!cSku || seen[cSku]) continue;
        const found = state.allItems.find(function (x) { return String(x.sku).toUpperCase() === cSku; });
        if (found) {
          seen[cSku] = true;
          out.push(found);
        }
      }
      // Si el asesor editó manualmente la lista, respetar su lista exacta (incluso vacía mientras edita en el modal)
      const isEditingThisSku = Boolean(state.similarEditorModal && String(state.similarEditorModal.sku || '').toUpperCase() === skU);
      if (out.length > 0 || isEditingThisSku) return out.slice(0, count);
    }
    const autoList = computeAutoSimilarItemsForSku(skU, count);
    for (let j = 0; j < autoList.length && out.length < count; j++) {
      const it = autoList[j];
      const k = String(it.sku).toUpperCase();
      if (!seen[k]) {
        seen[k] = true;
        out.push(it);
      }
    }
    return out;
  }

  function collectRankedTokens(items, propName, queryStr, maxOut) {
    const counts = new Map();
    for (let i = 0; i < items.length; i++) {
      const arr = items[i][propName] || [];
      for (let j = 0; j < arr.length; j++) {
        const tok = arr[j];
        counts.set(tok, (counts.get(tok) || 0) + 1);
      }
    }
    const q = normPlain(queryStr);
    const list = [];
    counts.forEach(function (cnt, label) {
      if (!q || normPlain(label).indexOf(q) !== -1) {
        list.push({ label: label, count: cnt });
      }
    });
    list.sort(function (a, b) {
      return (b.count - a.count) || a.label.localeCompare(b.label, 'es');
    });
    return maxOut ? list.slice(0, maxOut) : list;
  }

  function getDynamicCategoryColumns() {
    const knownSet = new Set();
    const cols = CATEGORY_COLUMNS.map(function (col) {
      col.subs.forEach(function (s) { knownSet.add(normPlain(s)); });
      return {
        id: col.id,
        label: col.label,
        title: col.title,
        subs: col.subs.slice()
      };
    });
    // Agregar cualquier subcategoría real existente en inventario para que 0 productos queden huérfanos
    for (let i = 0; i < state.allItems.length; i++) {
      const it = state.allItems[i];
      const sub = String(it.subCategory || '').trim().toUpperCase();
      const subNorm = normPlain(sub);
      if (!sub || knownSet.has(subNorm)) continue;
      knownSet.add(subNorm);
      let targetCol = cols[3]; // COMPLEMENTOS Y OFICINA por defecto
      if (it.mainCategory.indexOf('SALA') !== -1) targetCol = cols[0];
      else if (it.mainCategory.indexOf('COMEDOR') !== -1) targetCol = cols[1];
      else if (it.mainCategory.indexOf('RECAMARA') !== -1) targetCol = cols[2];
      else if (/(EXTERIOR|ESPEJO|LAMPARA|CUADRO|DECO|COJIN|TAPETE)/.test(subNorm)) targetCol = cols[4];
      targetCol.subs.push(sub);
    }
    return cols;
  }

  function itemMatchesSubcategory(it, subRaw) {
    const subNorm = normPlain(subRaw);
    if (normPlain(it.subCategory) === subNorm || normPlain(it.categoryLabel) === subNorm) {
      return true;
    }
    const kwRe = SUBCATEGORY_KEYWORDS[subRaw];
    if (kwRe && kwRe.test(it._searchBlob)) {
      return true;
    }
    return false;
  }

  function itemMatchesMainColumn(it, colId) {
    if (colId === 'ALL') return true;
    const mainNorm = it.mainCategory;
    if (colId === 'SALAS' && mainNorm.indexOf('SALA') !== -1) return true;
    if (colId === 'COMEDORES' && mainNorm.indexOf('COMEDOR') !== -1) return true;
    if (colId === 'RECÁMARAS' && mainNorm.indexOf('RECAMARA') !== -1) return true;
    const cols = getDynamicCategoryColumns();
    const colObj = cols.find(function (c) { return c.id === colId; });
    if (!colObj) return true;
    for (let i = 0; i < colObj.subs.length; i++) {
      if (itemMatchesSubcategory(it, colObj.subs[i])) return true;
    }
    return false;
  }

  function getAdvisorStoreScopeInfoSafe() {
    try {
      if (_ctx && typeof _ctx.getAdvisorStoreScopeInfo === 'function') {
        const info = _ctx.getAdvisorStoreScopeInfo();
        if (info && typeof info === 'object') return info;
      }
    } catch (eSc) {}
    return null;
  }

  function getDefaultCatalogAvailabilityFilter() {
    return getAdvisorStoreScopeInfoSafe() ? 'mine' : 'all';
  }

  function getInheritedCatalogAvailabilityFilterForPicks() {
    if (!getAdvisorStoreScopeInfoSafe()) return 'all';
    try {
      if (_ctx && typeof _ctx.getCotizadorStoreScope === 'function') {
        const cotScope = String(_ctx.getCotizadorStoreScope() || '').trim().toUpperCase();
        if (cotScope === 'ALL') return 'all';
        if (cotScope === 'MINE') return 'mine';
      }
    } catch (eCot) {}
    return 'mine';
  }

  function getCatalogMineScopeLabel() {
    const scopeInfo = getAdvisorStoreScopeInfoSafe();
    if (scopeInfo && scopeInfo.displayLabel) {
      return scopeInfo.displayLabel + ' + LPPT';
    }
    return 'CEDIS + LPPT';
  }

  function getCatalogMineScopeItemQty(it) {
    if (!it) return 0;
    const lp = Math.max(0, Number(it.lpptQty) || 0);
    if (getAdvisorStoreScopeInfoSafe()) {
      return Math.max(0, Number(it.scopeQty) || 0) + lp;
    }
    const cedisBase = Math.max(0, Number(it.cedisQty) || 0);
    return cedisBase + lp;
  }

  function getEditorCardStockQty(it) {
    if (!it) return 0;
    if (state.availabilityFilter === 'mine') {
      return getCatalogMineScopeItemQty(it);
    }
    return Math.max(0, Number(it.qty) || 0);
  }

  function itemMatchesStockFilter(it) {
    const minQ = Math.max(1, Number(state.minStockQty) || 1);
    let locQty = it.qty;
    switch (state.availabilityFilter) {
      case 'mine': locQty = getCatalogMineScopeItemQty(it); break;
      case 'inmediata': locQty = it.bodegaQty + it.pisoQty; break;
      case 'cedis': locQty = Math.max(0, Number(it.cedisQty) || 0); break;
      case 'piso': locQty = it.pisoQty; break;
      case 'lppt': locQty = it.lpptQty; break;
      case 'casa': locQty = it.casaQty; break;
      case 'ptc': locQty = it.ptcQty; break;
      case 'colosio': locQty = it.colQty; break;
      case 'playa': locQty = it.plaQty; break;
      case 'outlet': locQty = it.outQty; break;
      default: locQty = it.qty; break;
    }
    return locQty >= minQ;
  }

  function itemMatchesDescriptionTraits(it) {
    const sel = state.selectedDescTraits;
    if (!sel.length && !state.descQuery.trim()) return true;

    if (state.descQuery.trim()) {
      const dq = normPlain(state.descQuery);
      const words = dq.split(/\s+/).filter(Boolean);
      for (let w = 0; w < words.length; w++) {
        if (it._searchBlob.indexOf(words[w]) === -1) return false;
      }
    }
    if (!sel.length) return true;

    if (state.descMatchMode === 'any') {
      return sel.some(function (id) { return it.traits.indexOf(id) !== -1; });
    }
    if (state.descMatchMode === 'all') {
      return sel.every(function (id) { return it.traits.indexOf(id) !== -1; });
    }
    // 'smart': OR dentro del mismo grupo (ej. Redonda O Cuadrado), AND entre grupos distintos (ej. Redonda Y Cristal)
    const byGroup = {};
    for (let i = 0; i < sel.length; i++) {
      const tr = DESCRIPTION_TRAITS.find(function (t) { return t.id === sel[i]; });
      const grp = tr ? tr.group : sel[i];
      if (!byGroup[grp]) byGroup[grp] = [];
      byGroup[grp].push(sel[i]);
    }
    const groups = Object.keys(byGroup);
    for (let g = 0; g < groups.length; g++) {
      const idsInGroup = byGroup[groups[g]];
      const hasOne = idsInGroup.some(function (id) { return it.traits.indexOf(id) !== -1; });
      if (!hasOne) return false;
    }
    return true;
  }

  // Búsqueda flexible (imprecisa) + relación entre proveedores (ej. BARSA, SKANOR, ARMARIO, GAF)
  function isWithinOneEdit(a, b) {
    if (a === b) return true;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0, j = 0, diffs = 0;
    while (i < la && j < lb) {
      if (a.charCodeAt(i) === b.charCodeAt(j)) { i++; j++; continue; }
      diffs++;
      if (diffs > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else { i++; j++; }
    }
    if (i < la || j < lb) diffs++;
    return diffs <= 1;
  }

  function itemMatchesFuzzyTerm(it, termNorm) {
    if (!termNorm) return true;
    if (it._searchBlob.indexOf(termNorm) !== -1) return true;
    const qWords = termNorm.split(/[^A-Z0-9]+/).filter(Boolean);
    if (!qWords.length) return true;
    const itemWords = it._searchWords || [];
    let matchedCount = 0;
    for (let q = 0; q < qWords.length; q++) {
      const qw = qWords[q];
      let hit = it._searchBlob.indexOf(qw) !== -1;
      if (!hit && qw.length >= 4) {
        const stem = qw.slice(0, Math.max(4, qw.length - 1));
        for (let k = 0; k < itemWords.length; k++) {
          const iw = itemWords[k];
          if (iw.indexOf(stem) === 0 || (iw.length >= 4 && isWithinOneEdit(qw, iw))) {
            hit = true;
            break;
          }
        }
      }
      if (hit) matchedCount++;
    }
    return matchedCount === qWords.length;
  }

  function getMatchedItems(opts) {
    const o = opts || {};
    const draftTerm = normPlain(state.liveSearchDraft);
    const activeFreeTerms = state.searchTerms.map(normPlain).filter(Boolean);
    if (draftTerm) activeFreeTerms.push(draftTerm);

    const selFabNorms = state.selectedFabrics.map(normPlain);
    const fabDraftNorm = normPlain(state.fabricQuery);

    const selWoodNorms = state.selectedWoodsAndTones.map(normPlain);
    const woodDraftNorm = normPlain(state.woodToneQuery);

    const hasSubFilter = state.selectedSubs.length > 0;

    let list = state.allItems.filter(function (it) {
      // Piezas marcadas desde la aplicación principal ("Catálogo") se conservan siempre visibles y sin perderse
      if (state.pickedSkus[String(it.sku).toUpperCase()]) return true;
      // 1) Búsqueda libre flexible (sin requerir coincidencia exacta y relacionando proveedores)
      if (activeFreeTerms.length > 0) {
        const matchesFree = activeFreeTerms.some(function (term) {
          return itemMatchesFuzzyTerm(it, term);
        });
        if (!matchesFree) return false;
      }

      // 2) Todas las telas
      if (selFabNorms.length > 0) {
        const okFab = selFabNorms.some(function (fn) {
          return it.fabricTokens.some(function (tok) { return normPlain(tok) === fn || normPlain(tok).indexOf(fn) !== -1; }) ||
                 normPlain(it.fabric).indexOf(fn) !== -1;
        });
        if (!okFab) return false;
      } else if (fabDraftNorm) {
        if (normPlain(it.fabric + ' ' + it.materials).indexOf(fabDraftNorm) === -1) return false;
      }

      // 3) Acabados de maderas y tonos
      if (selWoodNorms.length > 0) {
        const okWood = selWoodNorms.some(function (wn) {
          return it.woodToneTokens.some(function (tok) { return normPlain(tok) === wn || normPlain(tok).indexOf(wn) !== -1; }) ||
                 normPlain(it.wood + ' ' + it.woodColor + ' ' + it.fabricColor).indexOf(wn) !== -1;
        });
        if (!okWood) return false;
      } else if (woodDraftNorm) {
        if (normPlain(it.wood + ' ' + it.woodColor + ' ' + it.fabricColor).indexOf(woodDraftNorm) === -1) return false;
      }

      // 4) Por stock
      if (!itemMatchesStockFilter(it)) return false;

      // Sección 1: Búsqueda por categoría
      if (hasSubFilter) {
        const okSub = state.selectedSubs.some(function (s) { return itemMatchesSubcategory(it, s); });
        if (!okSub) return false;
      } else if (state.activeMainCat !== 'ALL') {
        if (!itemMatchesMainColumn(it, state.activeMainCat)) return false;
      }

      // Sección 2: Descripción
      if (!o.ignoreDescTraits && !itemMatchesDescriptionTraits(it)) return false;

      return true;
    });

    list = list.slice();
    if (state.sortMode === 'price-asc') {
      list.sort(function (a, b) { return a.priceNum - b.priceNum; });
    } else if (state.sortMode === 'price-desc') {
      list.sort(function (a, b) { return b.priceNum - a.priceNum; });
    } else if (state.sortMode === 'name') {
      list.sort(function (a, b) { return a.name.localeCompare(b.name, 'es'); });
    } else if (state.sortMode === 'category') {
      list.sort(function (a, b) {
        return a.subCategory.localeCompare(b.subCategory, 'es') || (a.priceNum - b.priceNum);
      });
    } else if (state.sortMode === 'stock-desc') {
      list.sort(function (a, b) { return (b.qty - a.qty) || (a.priceNum - b.priceNum); });
    }
    return list;
  }

  function isCatalogCardSelected(it) {
    if (!it) return false;
    const skuU = String(it.sku || '').toUpperCase();
    return Boolean(state.pickedSkus[skuU] || state.selectedIds[it.id]);
  }

  function getIncludedItems(matchedOpt) {
    const matched = matchedOpt || getMatchedItems();
    const byId = {};
    const out = [];
    // 1) Siempre conservar las partidas seleccionadas desde la aplicación principal ("Catálogo")
    state.allItems.forEach(function (it) {
      const skuU = String(it.sku).toUpperCase();
      if (state.pickedSkus[skuU] && !byId[it.id]) {
        byId[it.id] = true;
        out.push(it);
      }
    });
    // 2) Partidas explícitamente marcadas en la cuadrícula del editor (respetando orden de matched y conservando las de otras categorías ya marcadas)
    matched.forEach(function (it) {
      if (state.selectedIds[it.id] && !byId[it.id]) {
        byId[it.id] = true;
        out.push(it);
      }
    });
    state.allItems.forEach(function (it) {
      if (state.selectedIds[it.id] && !byId[it.id]) {
        byId[it.id] = true;
        out.push(it);
      }
    });
    return out;
  }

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

  function ensureStylesInjected() {
    if (typeof document === 'undefined' || document.getElementById('creataCrearCatalogoStylesV2')) return;
    const style = document.createElement('style');
    style.id = 'creataCrearCatalogoStylesV2';
    style.textContent = `
      .ccat-shell,
      .ccat-shell *,
      .ccat-shell *::before,
      .ccat-shell *::after {
        box-sizing: border-box;
      }
      .ccat-shell {
        --cc-font: var(--inv-font-sans, 'Raleway', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
        --cc-mono: var(--inv-font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
        --cc-fs: 11px;
        --cc-fs-title: 12px;
        --cc-fs-close: 14px;
        --cc-ink: #1A1816;
        --cc-ink-2: #4A453F;
        --cc-muted: #6F6860;
        --cc-bg: #F8F6F2;
        --cc-card: #FFFFFF;
        --cc-subtle: #F3EFE8;
        --cc-border: #E6E1D8;
        --cc-gold: #A38251;
        --cc-dark: #252C32;
        font-family: var(--cc-font);
        font-size: var(--cc-fs);
        color: var(--cc-ink);
        background: var(--cc-bg);
        min-height: calc(100vh - 60px);
        padding-bottom: 78px;
        line-height: 1.4;
      }
      .ccat-shell button,
      .ccat-shell input,
      .ccat-shell select,
      .ccat-shell textarea,
      .ccat-shell label,
      .ccat-shell span,
      .ccat-shell p,
      .ccat-shell td,
      .ccat-shell th,
      .ccat-shell div {
        font-family: var(--cc-font);
        font-size: var(--cc-fs);
      }
      .ccat-shell h1,
      .ccat-shell h2,
      .ccat-shell h3,
      .ccat-shell .ccat-title-sz {
        font-family: var(--cc-font);
        font-size: var(--cc-fs-title);
      }
      .ccat-topbar {
        position: sticky;
        top: 0;
        z-index: 30;
        background: rgba(255,255,255,0.96);
        backdrop-filter: blur(8px);
        border-bottom: 1px solid var(--cc-border);
        padding: 8px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ccat-topbar-left {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ccat-mod-title {
        font-size: var(--cc-fs-title);
        font-weight: 800;
        color: var(--cc-dark);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin: 0;
      }
      .ccat-count-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 999px;
        background: var(--cc-subtle);
        border: 1px solid var(--cc-border);
        font-weight: 800;
        color: var(--cc-dark);
      }
      .ccat-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 6px 11px;
        min-height: 30px;
        border-radius: 8px;
        border: 1px solid var(--cc-border);
        background: #FFFFFF;
        color: var(--cc-dark);
        font-size: var(--cc-fs);
        font-weight: 700;
        cursor: pointer;
        transition: all 0.15s ease;
        touch-action: manipulation;
        white-space: nowrap;
      }
      .ccat-btn:hover { background: var(--cc-subtle); border-color: #CFC7B8; }
      .ccat-btn-dark {
        background: var(--cc-dark);
        color: #FFFFFF;
        border-color: var(--cc-dark);
      }
      .ccat-btn-dark:hover { background: #181D21; border-color: #181D21; }
      .ccat-btn-gold {
        background: var(--cc-gold);
        color: #FFFFFF;
        border-color: var(--cc-gold);
      }
      .ccat-btn-gold:hover { background: #8C6D40; border-color: #8C6D40; }
      .ccat-btn-soft-ok {
        background: #EDF8F2;
        color: #146342;
        border-color: #B5E4CC;
      }
      .ccat-btn-soft-danger {
        background: #FEF1F1;
        color: #9E1F1F;
        border-color: #F5BCBC;
      }
      .ccat-container {
        max-width: 1240px;
        margin: 0 auto;
        padding: 12px 12px 24px;
      }
      .ccat-card {
        background: var(--cc-card);
        border: 1px solid var(--cc-border);
        border-radius: 12px;
        padding: 12px;
        margin-bottom: 12px;
        box-shadow: 0 1px 3px rgba(26,24,22,0.03);
      }
      .ccat-sec-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 10px;
        padding-bottom: 8px;
        border-bottom: 1px solid #EFECE6;
      }
      .ccat-sec-title-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
      }
      .ccat-sec-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--cc-dark);
        color: #FFFFFF;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .ccat-sec-title {
        margin: 0;
        font-size: var(--cc-fs-title);
        font-weight: 800;
        color: var(--cc-dark);
      }
      .ccat-basic-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 1060px) {
        .ccat-basic-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 620px) {
        .ccat-basic-grid { grid-template-columns: 1fr; }
      }
      .ccat-basic-box {
        background: #FAF8F4;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        padding: 9px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ccat-basic-lbl {
        font-weight: 800;
        color: var(--cc-dark);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .ccat-input, .ccat-select {
        width: 100%;
        min-height: 30px;
        padding: 5px 9px;
        border: 1px solid var(--cc-border);
        border-radius: 8px;
        background: #FFFFFF;
        color: var(--cc-ink);
        font-size: var(--cc-fs);
        font-weight: 600;
        outline: none;
      }
      .ccat-input:focus, .ccat-select:focus {
        border-color: var(--cc-gold);
      }
      .ccat-chip-pool {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        max-height: 84px;
        overflow-y: auto;
        padding-right: 2px;
      }
      .ccat-mini-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 7px;
        border-radius: 999px;
        border: 1px solid var(--cc-border);
        background: #FFFFFF;
        color: var(--cc-ink-2);
        font-weight: 700;
        cursor: pointer;
        transition: all 0.12s ease;
      }
      .ccat-mini-chip:hover { border-color: var(--cc-gold); }
      .ccat-mini-chip.is-on {
        background: #E0917A;
        color: #252C32;
        border-color: #E0917A;
      }
      .ccat-tag-active {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--cc-gold);
        color: #FFFFFF;
        font-weight: 800;
        border: none;
        cursor: pointer;
      }
      /* 1. Búsqueda por categoría (5 columnas) */
      .ccat-cat-cols {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 1080px) {
        .ccat-cat-cols { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      @media (max-width: 680px) {
        .ccat-cat-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 440px) {
        .ccat-cat-cols { grid-template-columns: 1fr; }
      }
      .ccat-cat-col {
        background: #FAF8F4;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        padding: 8px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .ccat-cat-col.is-col-active {
        border-color: var(--cc-dark);
        background: #F4F1EA;
      }
      .ccat-cat-col-head {
        width: 100%;
        text-align: left;
        padding: 5px 7px;
        border-radius: 7px;
        border: 1px solid var(--cc-border);
        background: #FFFFFF;
        color: var(--cc-dark);
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .ccat-cat-col.is-col-active .ccat-cat-col-head {
        background: var(--cc-dark);
        color: #FFFFFF;
        border-color: var(--cc-dark);
      }
      .ccat-sub-list {
        display: flex;
        flex-direction: column;
        gap: 3px;
        max-height: 196px;
        overflow-y: auto;
      }
      .ccat-sub-btn {
        width: 100%;
        text-align: left;
        padding: 4px 7px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--cc-ink-2);
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
      }
      .ccat-sub-btn:hover { background: #FFFFFF; border-color: var(--cc-border); }
      .ccat-sub-btn.is-on {
        background: #E0917A;
        color: #252C32;
        font-weight: 800;
      }
      /* 2. Descripción */
      .ccat-desc-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      /* 3. Configuración del catálogo */
      .ccat-cfg-grid-4 {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 960px) {
        .ccat-cfg-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .ccat-cfg-grid-4 { grid-template-columns: 1fr; }
      }
      .ccat-delivery-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 10px;
      }
      @media (max-width: 720px) {
        .ccat-delivery-grid { grid-template-columns: 1fr; }
      }
      .ccat-delivery-card {
        border: 1.5px solid var(--cc-border);
        border-radius: 10px;
        padding: 10px;
        background: #FAF8F4;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .ccat-delivery-card.is-on {
        border-color: #E0917A;
        background: #FFFFFF;
        box-shadow: 0 2px 8px rgba(37,44,50,0.08);
      }
      .ccat-linkopts-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 5px;
      }
      @media (max-width: 420px) {
        .ccat-linkopts-grid { grid-template-columns: 1fr; }
      }
      .ccat-checks-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      @media (max-width: 920px) {
        .ccat-checks-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
      }
      .ccat-check-pill {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        border: 1px solid var(--cc-border);
        border-radius: 8px;
        background: #FFFFFF;
        font-weight: 700;
        color: var(--cc-ink);
        cursor: pointer;
        user-select: none;
        min-width: 0;
      }
      .ccat-check-pill span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      @media (max-width: 640px) {
        .ccat-check-pill { padding: 5px 6px; gap: 5px; }
      }
      .ccat-check-pill input {
        accent-color: var(--cc-dark);
        margin: 0;
        flex-shrink: 0;
      }
      /* Encabezado compacto de plantillas: tamaño de foto interactivo + Modulares (Próximamente) */
      .ccat-tpl-head-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }
      .ccat-tpl-tools {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .ccat-photo-scale {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 4px 2px 8px;
        border: 1px solid var(--cc-border);
        border-radius: 999px;
        background: #FFFFFF;
        font-size: var(--cc-fs);
        font-weight: 700;
        color: var(--cc-dark);
      }
      .ccat-photo-scale input[type="range"] {
        width: 110px;
        accent-color: #A38251;
        margin: 0;
        cursor: pointer;
        touch-action: pan-y;
      }
      .ccat-photo-scale-val {
        min-width: 40px;
        padding: 2px 6px;
        border-radius: 999px;
        border: 0;
        background: #F3EFE8;
        color: var(--cc-dark);
        font-family: inherit;
        font-size: var(--cc-fs);
        font-weight: 800;
        cursor: pointer;
        font-variant-numeric: tabular-nums;
      }
      .ccat-tpl-tools .ccat-mini-chip { font-size: var(--cc-fs); }
      .ccat-bottom-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ccat-bottom-actions .ccat-btn { font-size: var(--cc-fs); }
      @media (max-width: 640px) {
        .ccat-tpl-tools { width: 100%; }
        .ccat-photo-scale { flex: 1 1 auto; }
        .ccat-photo-scale input[type="range"] { flex: 1 1 auto; width: auto; min-width: 70px; }
        .ccat-bottom-actions { width: 100%; }
        .ccat-bottom-actions .ccat-btn { flex: 1 1 auto; }
      }
      /* 4 Plantillas con foto de referencia visual */
      .ccat-tpl-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 1020px) {
        .ccat-tpl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .ccat-tpl-grid { grid-template-columns: 1fr; }
      }
      .ccat-tpl-card {
        border: 1.5px solid var(--cc-border);
        border-radius: 10px;
        background: #FAF8F4;
        padding: 8px;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 6px;
        transition: all 0.15s ease;
      }
      .ccat-tpl-card.is-on {
        border-color: #E0917A;
        background: #FFFFFF;
        box-shadow: 0 3px 10px rgba(37,44,50,0.1);
      }
      .ccat-tpl-ref-stage {
        aspect-ratio: 8.5 / 11;
        min-height: 215px;
        border-radius: 8px;
        border: 1px solid #D8D1C5;
        background: #FFFFFF;
        padding: 7px 8px;
        overflow: hidden;
        position: relative;
        box-shadow: 0 2px 6px rgba(26,24,22,0.06);
        display: flex;
        flex-direction: column;
      }
      .ccat-tpl-ref-zoom {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 2;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(37,44,50,0.85);
        color: #FFFFFF;
        border: none;
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-drafts-bar {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
      }
      .ccat-draft-tab {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 8px;
        border-radius: 999px;
        border: 1px solid var(--cc-border);
        background: #FAF8F4;
        color: var(--cc-dark);
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-draft-tab.is-active {
        background: var(--cc-dark);
        color: #FFFFFF;
        border-color: var(--cc-dark);
      }
      .ccat-draft-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 15px;
        height: 15px;
        border-radius: 999px;
        border: none;
        background: rgba(128,128,128,0.22);
        color: inherit;
        font-weight: 900;
        cursor: pointer;
        padding: 0;
        line-height: 1;
      }
      .ccat-scope-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }
      .ccat-scope-btn {
        flex: 1 1 150px;
        min-height: 30px;
        padding: 5px 10px;
        border-radius: 8px;
        border: 1.5px solid var(--cc-border);
        background: #FAF8F4;
        color: var(--cc-dark);
        font-family: inherit;
        font-weight: 800;
        cursor: pointer;
        transition: all 0.14s ease;
        text-align: center;
      }
      .ccat-scope-btn-mine {
        background: #ECFDF5;
        border-color: #6EE7B7;
        color: #065F46;
      }
      .ccat-scope-btn-mine:hover {
        background: #D1FAE5;
        border-color: #34D399;
        color: #064E3B;
      }
      .ccat-scope-btn-mine.is-on {
        background: #D1FAE5;
        border-color: #10B981;
        color: #064E3B;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.22);
      }
      .ccat-scope-btn-all {
        background: #FEF2F2;
        border-color: #FCA5A5;
        color: #991B1B;
      }
      .ccat-scope-btn-all:hover {
        background: #FEE2E2;
        border-color: #F87171;
        color: #7F1D1D;
      }
      .ccat-scope-btn-all.is-on {
        background: #FECACA;
        border-color: #DC2626;
        color: #7F1D1D;
        box-shadow: 0 2px 8px rgba(220, 38, 38, 0.22);
      }
      .ccat-photo-sim-btn {
        position: absolute;
        bottom: 6px;
        right: 6px;
        z-index: 3;
        padding: 2px 6px;
        border-radius: 6px;
        border: 1px solid var(--cc-dark);
        background: rgba(37,44,50,0.92);
        color: #FFFFFF;
        font-weight: 800;
        cursor: pointer;
      }
      /* 4. Productos y fotos del catálogo (PC: 4×6 = 24 · App Web móvil / Android: 3×3 = 9 fichas 40% más chicas) */
      .ccat-photos-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 960px) {
        .ccat-photos-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      .ccat-photo-card {
        position: relative;
        border: 1.5px solid var(--cc-border);
        border-radius: 10px;
        background: #FFFFFF;
        overflow: hidden;
        cursor: pointer;
        content-visibility: auto;
        contain-intrinsic-size: auto 220px;
        transition: all 0.12s ease;
      }
      .ccat-photo-card.is-included {
        border-color: var(--cc-dark);
      }
      .ccat-photo-card.is-excluded {
        opacity: 0.72;
        background: #FAF8F4;
      }
      .ccat-photo-thumb {
        position: relative;
        height: 112px;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 6px;
        border-bottom: 1px solid #EFECE6;
      }
      .ccat-photo-thumb img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .ccat-photo-body {
        padding: 7px 8px;
      }
      .ccat-photo-check {
        position: absolute;
        top: 6px;
        left: 6px;
        z-index: 2;
        width: 20px;
        height: 20px;
        border-radius: 6px;
        background: #FFFFFF;
        border: 1.5px solid #BEB6AA;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 900;
        color: #6F6860;
      }
      .ccat-photo-card.is-included .ccat-photo-check {
        background: var(--cc-dark);
        border-color: var(--cc-dark);
        color: #FFFFFF;
      }
      .ccat-photo-zoom-btn {
        position: absolute;
        top: 6px;
        right: 6px;
        z-index: 2;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: 1px solid var(--cc-border);
        background: rgba(255,255,255,0.92);
        color: var(--cc-dark);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      /* App Web móvil y App Android: fichas 40% más chicas (3 por fila × 3 filas = 9 + botón Ver más) */
      .ccat-photos-grid.ccat-mobile-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 5px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-card {
        border-radius: 7px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-thumb {
        height: 67px;
        padding: 3px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-body {
        padding: 4px 5px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-body * {
        font-size: 9px !important;
        line-height: 1.25 !important;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-spec {
        display: none;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-check {
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 4px;
        font-size: 9px !important;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-zoom-btn {
        top: 3px;
        right: 3px;
        width: 17px;
        height: 17px;
        border-radius: 4px;
        font-size: 9px !important;
      }
      @media (max-width: 768px) {
        .ccat-photos-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 5px;
        }
        .ccat-photos-grid .ccat-photo-card {
          border-radius: 7px;
        }
        .ccat-photos-grid .ccat-photo-thumb {
          height: 67px;
          padding: 3px;
        }
        .ccat-photos-grid .ccat-photo-body {
          padding: 4px 5px;
        }
        .ccat-photos-grid .ccat-photo-body * {
          font-size: 9px !important;
          line-height: 1.25 !important;
        }
        .ccat-photos-grid .ccat-photo-spec {
          display: none;
        }
        .ccat-photos-grid .ccat-photo-check {
          top: 3px;
          left: 3px;
          width: 16px;
          height: 16px;
          border-radius: 4px;
          font-size: 9px !important;
        }
        .ccat-photos-grid .ccat-photo-zoom-btn {
          top: 3px;
          right: 3px;
          width: 17px;
          height: 17px;
          border-radius: 4px;
          font-size: 9px !important;
        }
        .ccat-bottom-bar {
          padding: 7px 10px calc(7px + env(safe-area-inset-bottom, 0px));
          gap: 6px;
        }
        .ccat-bottom-bar #ccatGenerateCatalogBtn {
          width: 100%;
        }
      }
      /* Barra inferior fija Generar Catálogo */
      .ccat-bottom-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 32;
        background: rgba(255,255,255,0.97);
        backdrop-filter: blur(8px);
        border-top: 1px solid var(--cc-border);
        padding: 8px 14px calc(8px + env(safe-area-inset-bottom, 0px));
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      /* Plantillas (adaptadas a escritorio, Android y iOS) */
      .ccat-grid-recuadro {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 920px) {
        .ccat-grid-recuadro { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .ccat-grid-recuadro { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
      }
      .ccat-item-card {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .ccat-item-stage {
        height: 185px;
        background: #FFFFFF;
        padding: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        border-bottom: 1px solid #EFECE6;
      }
      .ccat-item-stage img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .ccat-spec-cells {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 4px;
        margin-top: 6px;
      }
      .ccat-spec-cell {
        background: #FAF8F4;
        border: 1px solid #EFECE6;
        border-radius: 6px;
        padding: 4px 6px;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .ccat-dossier-row {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        padding: 10px;
        margin-bottom: 8px;
        display: grid;
        grid-template-columns: 170px minmax(0, 1fr) 165px;
        gap: 12px;
        align-items: center;
      }
      .ccat-dossier-img {
        height: 132px;
        background: #FAF8F4;
        border: 1px solid #EFECE6;
        border-radius: 8px;
        padding: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      }
      .ccat-dossier-info { min-width: 0; overflow-wrap: anywhere; }
      .ccat-dossier-price {
        background: #252C32;
        color: #FFFFFF;
        border-radius: 9px;
        padding: 10px;
        text-align: center;
      }
      .ccat-editorial-row {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 12px;
        overflow: hidden;
        margin-bottom: 12px;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .ccat-editorial-img {
        min-height: 220px;
        background: #FFFFFF;
        padding: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-right: 1px solid #EFECE6;
        position: relative;
      }
      .ccat-editorial-info {
        padding: 14px;
        background: #FAF8F4;
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .ccat-editorial-specs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 5px;
      }
      /* Plantilla 4: Galería Vitrina (3 columnas en escritorio, 2 en móvil) */
      .ccat-vitrina-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .ccat-vitrina-card {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 12px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .ccat-vitrina-stage {
        height: 185px;
        background: #FFFFFF;
        padding: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        border-bottom: 1px solid #EFECE6;
      }
      .ccat-vitrina-stage img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .ccat-vitrina-body {
        padding: 9px 10px;
        background: #FAF8F4;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      @media (max-width: 780px) {
        .ccat-item-stage { height: 112px; padding: 6px; }
        .ccat-dossier-row { grid-template-columns: 78px minmax(0, 1fr) 78px; gap: 7px; padding: 7px; }
        .ccat-dossier-img { height: 78px; padding: 4px; }
        .ccat-dossier-price { padding: 6px 5px; border-radius: 7px; }
        .ccat-editorial-row.is-even { grid-template-columns: 39% 61%; }
        .ccat-editorial-row.is-odd { grid-template-columns: 61% 39%; }
        .ccat-editorial-img { min-height: 120px; padding: 8px; }
        .ccat-editorial-info { padding: 8px 9px; }
        .ccat-editorial-specs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 6px; }
        .ccat-vitrina-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .ccat-vitrina-stage { height: 145px; padding: 7px; }
        .ccat-vitrina-body { padding: 7px 8px; }
      }
      @media (max-width: 360px) {
        .ccat-dossier-row { grid-template-columns: 66px minmax(0, 1fr) 68px; gap: 5px; padding: 6px; }
        .ccat-dossier-img { height: 66px; }
        .ccat-editorial-row.is-even { grid-template-columns: 36% 64%; }
        .ccat-editorial-row.is-odd { grid-template-columns: 64% 36%; }
        .ccat-editorial-specs { grid-template-columns: 1fr; }
      }
      /* Controles interactivos de Link (Zoom, Iguales, Cantidad, Comprar) */
      .ccat-link-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
        margin-top: 8px;
        padding-top: 7px;
        border-top: 1px dashed var(--cc-border);
      }
      .ccat-qty-stepper {
        display: inline-flex;
        align-items: center;
        border: 1px solid var(--cc-border);
        border-radius: 7px;
        overflow: hidden;
        background: #FFFFFF;
      }
      .ccat-qty-stepper button {
        width: 24px;
        height: 24px;
        border: none;
        background: var(--cc-subtle);
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-qty-stepper span {
        min-width: 24px;
        text-align: center;
        font-weight: 800;
      }
      /* Modales internos (Zoom HD / Similares / Pedido / Referencia plantilla) */
      .ccat-overlay {
        position: fixed;
        inset: 0;
        z-index: 98;
        background: rgba(17, 22, 29, 0.72);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      .ccat-modal {
        background: #FFFFFF;
        border-radius: 14px;
        border: 1px solid var(--cc-border);
        width: 100%;
        max-width: 720px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .ccat-modal-head {
        padding: 9px 12px;
        background: var(--cc-dark);
        color: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ccat-modal-close {
        width: 26px;
        height: 26px;
        border-radius: 999px;
        border: none;
        background: rgba(255,255,255,0.14);
        color: #FFFFFF;
        font-size: var(--cc-fs-close);
        cursor: pointer;
      }
      .ccat-zoom-stage {
        flex: 1;
        overflow: auto;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 300px;
        padding: 12px;
      }
      .ccat-toast {
        position: fixed;
        left: 50%;
        bottom: 66px;
        transform: translateX(-50%) translateY(14px);
        background: var(--cc-dark);
        color: #FFFFFF;
        padding: 7px 14px;
        border-radius: 999px;
        font-weight: 800;
        opacity: 0;
        pointer-events: none;
        transition: all 0.18s ease;
        z-index: 110;
      }
      .ccat-toast.is-visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      @media print {
        body * { visibility: hidden; }
        .ccat-print-area, .ccat-print-area * { visibility: visible; }
        .ccat-print-area { position: absolute; left: 0; top: 0; width: 100%; }
        .ccat-no-print { display: none !important; }
        .ccat-intro-page {
          min-height: 92vh;
          page-break-after: always;
          break-after: page;
          border: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function collectItemSpecPairs(it) {
    const f = state.fields;
    const pairs = [];
    if (!it) return pairs;
    if (f.sku && hasVal(it.sku)) pairs.push(['Código', it.sku]);
    if (f.categoria) pairs.push(['Categoría', formatUniversalCategory(it)]);
    if (f.medidas) pairs.push(['Medidas', formatUniversalMeasures(it)]);
    if (f.acabados) pairs.push(['Acabados', formatUniversalAcabados(it)]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Disponibilidad', qTxt]);
    }
    return pairs;
  }

  function collectCompactRecuadroSpecPairs(it) {
    const f = state.fields;
    const pairs = [];
    if (!it) return pairs;
    if (f.medidas) pairs.push(['Medidas', formatUniversalMeasures(it)]);
    if (f.acabados) pairs.push(['Acabados', formatUniversalAcabados(it)]);
    if (f.sku && hasVal(it.sku)) pairs.push(['Código', it.sku]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Disponibilidad', qTxt]);
    }
    return pairs;
  }

  function buildFullSheetPreviewItems(previewItems, countNeeded) {
    const fallbackSamples = [
      {
        id: 'sample-1', sku: 'CREATA-01', name: 'SALA MODULAR ARIA', mainCategory: 'SALAS',
        subCategory: 'SALAS MODULARES', measures: '285 × 210 × 82 CM',
        fabric: 'LINO', fabricColor: 'MARFIL', wood: 'PAROTA', woodColor: 'NATURAL',
        priceNum: 24900, qty: 4, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-2', sku: 'CREATA-02', name: 'COMEDOR PAROTA 8P', mainCategory: 'COMEDORES',
        subCategory: 'COMEDORES COMPLETOS', measures: '240 × 110 × 76 CM',
        fabric: 'BOUCLÉ', fabricColor: 'ARENA', wood: 'PAROTA', woodColor: 'MIEL',
        priceNum: 32500, qty: 3, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-3', sku: 'CREATA-03', name: 'SILLÓN OCASIONAL NÓRDICO', mainCategory: 'SALAS',
        subCategory: 'SILLONES OCASIONALES', measures: '78 × 82 × 79 CM',
        fabric: 'CHENILLE', fabricColor: 'TAUPE', wood: 'ROBLE', woodColor: 'NATURAL',
        priceNum: 11800, qty: 6, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-4', sku: 'CREATA-04', name: 'CREDENZA NOGAL SLIM', mainCategory: 'COMPLEMENTOS',
        subCategory: 'CREDENZAS', measures: '180 × 45 × 75 CM',
        fabric: '', fabricColor: '', wood: 'NOGAL', woodColor: 'TABACO',
        priceNum: 19400, qty: 2, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-5', sku: 'CREATA-05', name: 'CAMA KING LINO ARENA', mainCategory: 'RECÁMARAS',
        subCategory: 'CAMAS', measures: '210 × 205 × 125 CM',
        fabric: 'LINO', fabricColor: 'ARENA', wood: 'TZALAM', woodColor: 'NATURAL',
        priceNum: 21900, qty: 3, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-6', sku: 'CREATA-06', name: 'MESA DE CENTRO TRAVERTINO', mainCategory: 'SALAS',
        subCategory: 'MESAS DE CENTRO', measures: '120 × 120 × 38 CM',
        fabric: '', fabricColor: '', wood: 'ROBLE', woodColor: 'ARENA', materials: 'PIEDRA TRAVERTINO',
        priceNum: 16200, qty: 5, image: PLACEHOLDER_SVG
      }
    ];
    const seed = (Array.isArray(previewItems) && previewItems.filter(Boolean).length)
      ? previewItems.filter(Boolean)
      : (state.allItems.length ? state.allItems.slice(0, countNeeded) : fallbackSamples);
    const out = [];
    for (let i = 0; i < countNeeded; i++) {
      out.push(seed[i % seed.length] || fallbackSamples[i % fallbackSamples.length]);
    }
    return out;
  }

  // Últimos productos usados en las miniaturas de plantilla (para refrescar en tiempo real el tamaño de foto sin re-render completo)
  let _ccatLastTplPreviewItems = [];

  // Vista previa de 1 hoja Carta completa (logotipo CREATA compacto arriba + columnas × filas elegidas por plantilla)
  function renderTemplateVisualReferenceHtml(tplId, previewItems, isExpanded) {
    const f = state.fields;
    const normTpl = normalizeTemplateId(tplId);
    const isMultiCol = normTpl === 'recuadro' || normTpl === 'vitrina';
    const isVitrina = normTpl === 'vitrina';
    const lay = getActiveTemplateLayout(normTpl);
    const cols = lay.cols;
    const rows = lay.rows;
    const needed = Math.max(1, cols * rows);
    const items = buildFullSheetPreviewItems(previewItems, needed);
    const ultraDense = isMultiCol ? (cols >= 6 || rows >= 8) : (cols >= 3 || rows >= 8);
    const dense = !ultraDense && (cols >= 4 || rows >= 6);
    const maxSpecs = ultraDense
      ? (isMultiCol ? 0 : 1)
      : (isMultiCol ? (isExpanded ? (dense ? 1 : 2) : 1) : (isExpanded ? (cols > 1 ? 2 : 3) : (cols > 1 ? 1 : 2)));
    // Tamaño de texto CONSTANTE sin importar filas × columnas (las fichas recortan con ellipsis/overflow)
    const fsTitle = isMultiCol
      ? (isExpanded ? CCAT_PREVIEW_FONT_PX.gridTitleXl : CCAT_PREVIEW_FONT_PX.gridTitle)
      : (isExpanded ? CCAT_PREVIEW_FONT_PX.rowTitleXl : CCAT_PREVIEW_FONT_PX.rowTitle);
    const fsSmall = isMultiCol
      ? (isExpanded ? CCAT_PREVIEW_FONT_PX.gridSmallXl : CCAT_PREVIEW_FONT_PX.gridSmall)
      : (isExpanded ? CCAT_PREVIEW_FONT_PX.rowSmallXl : CCAT_PREVIEW_FONT_PX.rowSmall);
    // Tamaño de foto interactivo (50..150 %): < 100 encoge la foto, > 100 agranda el área de foto
    const photoK = getPhotoScaleFactor();
    const photoFitPct = Math.round(getPhotoInnerFitFactor() * 100);
    const photoImgStyle = `max-width:${photoFitPct}%;max-height:${photoFitPct}%;object-fit:contain;`;
    const gridGap = ultraDense ? (isExpanded ? '2px' : '1px') : (isExpanded ? '4px' : '2px');
    const logoSrc = getSafeLogoSrc();

    const sheetHeaderHtml = `<div style="display:flex;justify-content:center;align-items:center;margin-bottom:${isExpanded ? '4px' : '2px'};flex-shrink:0;">
        ${logoSrc
          ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:${isExpanded ? '13px' : '7.5px'};max-width:${isExpanded ? '58px' : '34px'};object-fit:contain;">`
          : `<strong style="font-size:${isExpanded ? '7.5px' : '5px'};letter-spacing:0.18em;color:#111111;font-weight:900;">CREATA</strong>`}
      </div>`;

    function miniMetaLine(it) {
      if (maxSpecs <= 0) return '';
      const pairs = (isMultiCol ? collectCompactRecuadroSpecPairs(it) : collectItemSpecPairs(it)).slice(0, maxSpecs);
      return pairs.map(function (p) { return p[0] + ': ' + p[1]; }).join(' · ');
    }

    let bodyHtml = '';
    if (isMultiCol) {
      const showMiniText = true;
      const stagePct = Math.round(getScaledGridStageRatio(ultraDense ? 0.57 : 0.54) * 100);
      const stageFlex = showMiniText ? `flex:0 0 ${stagePct}%;` : 'flex:1;';
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gridGap};flex:1;min-height:0;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = showMiniText ? miniMetaLine(it) : '';
            const cardBorder = isVitrina ? '1px solid #BDBDBD' : '1px solid #D9D9D9';
            const cardRadius = isVitrina ? '1.5px' : (ultraDense ? '2px' : '3.5px');
            const stageBorder = isVitrina ? '1px solid #111111' : '1px solid #E8E8E8';
            return `<div style="border:${cardBorder};border-radius:${cardRadius};padding:${ultraDense ? '0.8px' : (isExpanded ? '2.5px' : '1.4px')};display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;min-width:0;min-height:0;overflow:hidden;">
              <div class="ccat-ref-photo" style="${stageFlex}min-height:0;background:#FFFFFF;${showMiniText ? ('border-bottom:' + stageBorder + ';') : ''}display:flex;align-items:center;justify-content:center;padding:${ultraDense ? '0.5px' : '1px'};overflow:hidden;">
                <img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>
              ${showMiniText ? `<div style="margin-top:1px;min-width:0;flex:1 1 auto;min-height:0;overflow:hidden;background:#FFFFFF;">
                <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>` : ''}
            </div>`;
          }).join('')}
        </div>`;
    } else if (normTpl === 'lista') {
      const imgBasePx = cols >= 3 ? (isExpanded ? 24 : 13) : (cols === 2 ? (isExpanded ? 34 : 20) : (isExpanded ? 54 : 30));
      const imgW = Number((imgBasePx * Math.max(1, photoK)).toFixed(1)) + 'px';
      const imgMaxH = Number(((isExpanded ? 42 : 24) * Math.max(1, photoK)).toFixed(1)) + 'px';
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${ultraDense ? (isExpanded ? '2.5px' : '1.4px') : (isExpanded ? '4.5px' : '2.5px')};flex:1;min-height:0;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #D9D9D9;border-radius:${ultraDense ? '2.5px' : '4px'};padding:${ultraDense ? '1.2px 2.5px' : (isExpanded ? '3px 5px' : '2px 3px')};display:grid;grid-template-columns:${imgW} 1fr auto;gap:${ultraDense ? '2px' : (isExpanded ? '5px' : '3px')};align-items:center;background:#FFFFFF;min-height:0;min-width:0;overflow:hidden;">
              <div class="ccat-ref-photo" style="height:100%;max-height:${imgMaxH};background:#FFFFFF;border-right:1px solid #E8E8E8;display:flex;align-items:center;justify-content:center;padding:1px 2px 1px 1px;overflow:hidden;"><img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>
              <div style="min-width:0;">
                <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="background:#FFFFFF;color:#111111;border-left:1px solid #D9D9D9;padding:${ultraDense ? '1px 2.5px' : (isExpanded ? '2px 5px' : '1.5px 3px')};font-size:${fsSmall};font-weight:800;white-space:nowrap;max-width:${isExpanded ? (cols >= 3 ? '46px' : (cols === 2 ? '68px' : '120px')) : (cols >= 3 ? '26px' : (cols === 2 ? '40px' : '68px'))};overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
            </div>`;
          }).join('')}
        </div>`;
    } else {
      // 3. Lookbook Editorial (cols × rows alternadas en blanco formal)
      const edImgPct = Math.round(Math.max(25, Math.min(62, 45 * Math.max(1, photoK))));
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${ultraDense ? (isExpanded ? '2.5px' : '1.4px') : (isExpanded ? '4.5px' : '2.5px')};flex:1;min-height:0;">
          ${items.map(function (it, idx) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            const isOdd = Math.floor(idx / cols) % 2 === 1;
            const imgBox = `<div class="ccat-ref-photo" style="background:#FFFFFF;padding:${ultraDense ? '1px' : '2px'};display:flex;align-items:center;justify-content:center;min-height:0;overflow:hidden;${isOdd ? 'border-left:1px solid #E8E8E8;' : 'border-right:1px solid #E8E8E8;'}"><img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>`;
            const txtBox = `<div style="padding:${ultraDense ? '1.5px 2.5px' : (isExpanded ? '3.5px 6px' : '2px 3.5px')};display:flex;flex-direction:column;justify-content:center;min-width:0;background:#FFFFFF;overflow:hidden;">
              <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
              ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
            </div>`;
            return `<div style="border:1px solid #D9D9D9;border-radius:${ultraDense ? '2.5px' : '4px'};display:grid;grid-template-columns:${isOdd ? ((100 - edImgPct) + '% ' + edImgPct + '%') : (edImgPct + '% ' + (100 - edImgPct) + '%')};background:#FFFFFF;overflow:hidden;min-height:0;min-width:0;">${isOdd ? (txtBox + imgBox) : (imgBox + txtBox)}</div>`;
          }).join('')}
        </div>`;
    }

    return `
      <div style="display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:#FFFFFF;">
        ${sheetHeaderHtml}
        ${bodyHtml}
      </div>`;
  }

  function countDraftSelectedItems(d) {
    if (!d || typeof d !== 'object') return 0;
    const seen = {};
    let total = 0;
    Object.keys(d.pickedSkus || {}).forEach(function (k) {
      if (d.pickedSkus[k]) { seen[String(k).toUpperCase()] = true; total++; }
    });
    Object.keys(d.selectedIds || {}).forEach(function (k) {
      if (d.selectedIds[k] && !seen[String(k).toUpperCase()]) { seen[String(k).toUpperCase()] = true; total++; }
    });
    return total;
  }

  function renderStep1Html() {
    const matched = getMatchedItems();
    const included = getIncludedItems(matched);
    const cols = getDynamicCategoryColumns();
    const tplPreviewItems = (included.length ? included : (matched.length ? matched : state.allItems)).slice(0, 24);
    const showPdfAllKeysBtn = isKevinOwnerCatalogSession();
    _ccatLastTplPreviewItems = tplPreviewItems;

    const topFabrics = collectRankedTokens(state.allItems, 'fabricTokens', state.fabricQuery, 40);
    const topWoodTones = collectRankedTokens(state.allItems, 'woodToneTokens', state.woodToneQuery, 40);

    // Conteos vivos de categorías
    const countBySub = {};
    for (let i = 0; i < state.allItems.length; i++) {
      const s = state.allItems[i].subCategory;
      countBySub[s] = (countBySub[s] || 0) + 1;
    }

    // Subcategorías disponibles según categoría principal elegida
    const subOptions = [];
    const seenSubOpt = {};
    cols.forEach(function (col) {
      if (state.activeMainCat !== 'ALL' && col.id !== state.activeMainCat) return;
      col.subs.forEach(function (sub) {
        if (seenSubOpt[sub]) return;
        seenSubOpt[sub] = true;
        subOptions.push({ sub: sub, count: countBySub[sub] || 0 });
      });
    });

    // Conteos vivos de descriptores sobre el subconjunto filtrado por básicos + categoría
    const baseForTraits = getMatchedItems({ ignoreDescTraits: true });
    const traitCounts = {};
    for (let i = 0; i < baseForTraits.length; i++) {
      const trs = baseForTraits[i].traits;
      for (let t = 0; t < trs.length; t++) {
        traitCounts[trs[t]] = (traitCounts[trs[t]] || 0) + 1;
      }
    }
    const dqNorm = normPlain(state.descQuery);
    const visibleTraits = DESCRIPTION_TRAITS.filter(function (tr) {
      const cnt = traitCounts[tr.id] || 0;
      const isSelected = state.selectedDescTraits.indexOf(tr.id) !== -1;
      if (!cnt && !isSelected) return false;
      if (dqNorm && normPlain(tr.label).indexOf(dqNorm) === -1 && !isSelected) return false;
      return true;
    });

    const visibleItems = matched.slice(0, _liveRenderLimit);
    const maxDisc = getActiveMaxDiscountPct();
    const activeFilterChips = [];
    state.searchTerms.forEach(function (t, idx) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="remove-free-term" data-idx="${idx}">🔎 ${escapeHtml(t)} ✕</button>`);
    });
    if (state.activeMainCat !== 'ALL') {
      const colObj = cols.find(function (c) { return c.id === state.activeMainCat; });
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="select-all-categories">📂 ${escapeHtml(colObj ? colObj.label : state.activeMainCat)} ✕</button>`);
    }
    state.selectedSubs.forEach(function (sub) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-sub-cat" data-cat="${escapeHtml(state.activeMainCat)}" data-sub="${escapeHtml(sub)}">${escapeHtml(sub)} ✕</button>`);
    });
    state.selectedFabrics.forEach(function (f) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-fabric" data-val="${escapeHtml(f)}">Tela: ${escapeHtml(f)} ✕</button>`);
    });
    state.selectedWoodsAndTones.forEach(function (w) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-wood" data-val="${escapeHtml(w)}">Acabado: ${escapeHtml(w)} ✕</button>`);
    });
    state.selectedDescTraits.forEach(function (tid) {
      const tr = DESCRIPTION_TRAITS.find(function (x) { return x.id === tid; });
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-desc-trait" data-trait="${escapeHtml(tid)}">${escapeHtml(tr ? tr.label : tid)} ✕</button>`);
    });

    const totalPieces = included.reduce(function (acc, it) { return acc + getPartidaQty(it.id); }, 0);
    const invCount = included.filter(function (it) { return Boolean(state.pickedSkus[String(it.sku).toUpperCase()]); }).length;
    const showSimSideBtn = Boolean(state.deliveryMode === 'url' && state.linkOpts.showSimilar && state.similarCount >= 1);
    const clientSavedCount = Array.isArray(state.clientSelectedItems) ? state.clientSelectedItems.length : 0;
    const draftsList = Array.isArray(state.drafts) ? state.drafts : [];
    const samplePct = getActiveDiscountPctForDisplay() || 10;
    const sampleAfter = formatNumberMXN(Math.round(20428.03 * (1 - samplePct / 100) * 100) / 100);

    return `
      <header class="ccat-topbar ccat-no-print">
        <div class="ccat-topbar-left">
          <div class="ccat-drafts-bar" role="tablist" aria-label="Plantillas activas">
            ${draftsList.map(function (d) {
              const isAct = d.id === state.activeDraftId;
              const dCnt = isAct ? included.length : countDraftSelectedItems(d);
              const titleText = d.clientTitle ? (d.label + ' · ' + d.clientTitle) : d.label;
              return `
                <div class="ccat-draft-tab ${isAct ? 'is-active' : ''}" data-ccat-action="switch-draft" data-draft-id="${escapeHtml(d.id)}" title="${escapeHtml(titleText)}">
                  <span>${escapeHtml(titleText)}${dCnt ? (' (' + dCnt + ')') : ''}</span>
                  <button type="button" class="ccat-draft-close" data-ccat-action="close-draft" data-draft-id="${escapeHtml(d.id)}" aria-label="Cerrar ${escapeHtml(d.label)}">✕</button>
                </div>`;
            }).join('')}
            <button type="button" class="ccat-btn" style="padding:4px 9px;min-height:26px;" data-ccat-action="new-draft" title="Tener otra plantilla activa">+ Plantilla</button>
          </div>
          ${clientSavedCount > 0 ? `
            <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="open-client-items-modal" title="Ver productos ya seleccionados por el cliente sin mezclarlos con los nuevos">
              🛒 Seleccionados del cliente (${clientSavedCount})
            </button>
          ` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="ccat-btn" data-ccat-action="go-home">🏠 Inicio</button>
          <button type="button" class="ccat-btn" data-ccat-action="reset-filters">↺ Limpiar</button>
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-module">← Volver</button>
        </div>
      </header>

      <div class="ccat-container">
        ${state.editingCatalogId ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #F59E0B;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#92400E;font-weight:800;">✏️ Editando URL existente: <strong>${escapeHtml(state.editingCatalogId)}</strong></span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-edit-url">Crear como nuevo</button>
          </div>
        ` : ''}
        ${state.replyingToEntry ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#EDF8F2;border:1px solid #B5E4CC;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#146342;font-weight:800;">💬 Contestando a <strong>${escapeHtml(state.replyingToEntry.cliente || state.replyingToEntry.nombre || state.replyingToEntry.id)}</strong></span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${clientSavedCount > 0 ? `<button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="open-client-items-modal">🛒 Seleccionados del cliente (${clientSavedCount})</button>` : ''}
              <button type="button" class="ccat-btn" data-ccat-action="cancel-reply-mode">Cerrar respuesta</button>
            </div>
          </div>
        ` : ''}

        <!-- SECCIÓN 1: FILTROS UNIFICADOS Y SELECCIÓN DE PRODUCTOS -->
        <section class="ccat-card" aria-label="1. Filtros unificados y selección de productos">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">1</span>
              <h3 id="ccatSec1Title" class="ccat-sec-title" data-matched="${matched.length}" data-inv="${invCount}">Filtros unificados y selección de productos (${included.length} seleccionados · ${matched.length} resultados${invCount ? (' · ' + invCount + ' de Inventario') : ''})</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="include-all">✓ Seleccionar todos</button>
              <button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all" title="Quita únicamente las partidas seleccionadas en categorías (conserva las de la aplicación)">✕ Quitar todos</button>
            </div>
          </div>

          <!-- Botón único verde/rojo de alcance de bodegas (Verde: Tienda + CEDIS + LPPT ↔ Rojo claro: Todas las bodegas) -->
          ${(function () {
            const isMineOn = state.availabilityFilter === 'mine';
            const mineLabel = getCatalogMineScopeLabel();
            const btnClass = isMineOn ? 'ccat-scope-btn ccat-scope-btn-mine is-on' : 'ccat-scope-btn ccat-scope-btn-all is-on';
            const btnLabel = isMineOn ? mineLabel : 'Todas las bodegas';
            return `
              <div class="ccat-scope-bar" role="group" aria-label="Filtro de bodegas">
                <button type="button" id="ccatScopeToggleBtn" class="${btnClass}" data-ccat-action="toggle-stock-scope" data-scope-mode="${isMineOn ? 'mine' : 'all'}" aria-pressed="${isMineOn ? 'true' : 'false'}">${escapeHtml(btnLabel)}</button>
              </div>
            `;
          })()}

          <!-- Buscador general único -->
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <input type="search" id="ccatFreeSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.liveSearchDraft)}">
            <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="add-free-term" title="Fijar palabra de búsqueda">+ Fijar</button>
            <button type="button" class="ccat-btn ${state.filtersExpanded || state.selectedDescTraits.length ? 'ccat-btn-gold' : ''}" data-ccat-action="toggle-filters-drawer">⚙️ Características${state.selectedDescTraits.length ? (' (' + state.selectedDescTraits.length + ')') : ''}</button>
          </div>

          <!-- Barra única de selectores combinables -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;margin-bottom:8px;">
            <select id="ccatMainCatSelect" class="ccat-select" aria-label="Categoría principal">
              <option value="ALL" ${state.activeMainCat === 'ALL' ? 'selected' : ''}>Categoría: Todas (${state.allItems.length})</option>
              ${cols.map(function (col) {
                return `<option value="${escapeHtml(col.id)}" ${state.activeMainCat === col.id ? 'selected' : ''}>${escapeHtml(col.label)}</option>`;
              }).join('')}
            </select>

            <select id="ccatSubCatSelect" class="ccat-select" aria-label="Subcategoría">
              <option value="">+ Subcategoría...</option>
              ${subOptions.map(function (so) {
                return `<option value="${escapeHtml(so.sub)}">${escapeHtml(so.sub)}${so.count ? (' (' + so.count + ')') : ''}</option>`;
              }).join('')}
            </select>

            <select id="ccatFabricSelect" class="ccat-select" aria-label="Tela">
              <option value="">+ Tela...</option>
              ${topFabrics.map(function (f) {
                return `<option value="${escapeHtml(f.label)}">${escapeHtml(f.label)} (${f.count})</option>`;
              }).join('')}
            </select>

            <select id="ccatWoodSelect" class="ccat-select" aria-label="Madera y tonos">
              <option value="">+ Madera / Tono...</option>
              ${topWoodTones.map(function (w) {
                return `<option value="${escapeHtml(w.label)}">${escapeHtml(w.label)} (${w.count})</option>`;
              }).join('')}
            </select>

            <select id="ccatMinStockSelect" class="ccat-select" aria-label="Stock mínimo">
              ${[1, 2, 4, 6, 10].map(function (n) {
                return `<option value="${n}" ${state.minStockQty === n ? 'selected' : ''}>Stock mín: ${n}+</option>`;
              }).join('')}
            </select>
          </div>

          ${activeFilterChips.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:8px;padding:6px 8px;border-radius:8px;background:#FAF8F4;border:1px solid #EFECE6;">
              ${activeFilterChips.join('')}
              <button type="button" class="ccat-mini-chip" data-ccat-action="reset-filters">Limpiar todo</button>
            </div>
          ` : ''}

          ${state.filtersExpanded ? `
            <div style="margin-bottom:10px;padding:9px 10px;border-radius:10px;background:#FAF8F4;border:1px solid var(--cc-border);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <strong>Características (forma, orientación, plazas, material, tono)</strong>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'smart' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="smart">Inteligente</button>
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'all' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="all">Todas</button>
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'any' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="any">Cualquiera</button>
                  ${state.selectedDescTraits.length || state.descQuery ? `<button type="button" class="ccat-mini-chip" data-ccat-action="clear-desc-traits">Limpiar</button>` : ''}
                </div>
              </div>
              <input type="search" id="ccatDescSearchInput" class="ccat-input" style="max-width:340px;margin-bottom:6px;" placeholder="" value="${escapeHtml(state.descQuery)}">
              <div class="ccat-desc-grid">
                ${visibleTraits.length ? visibleTraits.map(function (tr) {
                  const on = state.selectedDescTraits.indexOf(tr.id) !== -1;
                  const cnt = traitCounts[tr.id] || 0;
                  return `<button type="button" class="ccat-mini-chip ${on ? 'is-on' : ''}" data-ccat-action="toggle-desc-trait" data-trait="${escapeHtml(tr.id)}">${on ? '✓ ' : ''}${escapeHtml(tr.label)} (${cnt})</button>`;
                }).join('') : '<span style="color:var(--cc-muted);">Sin características coincidentes.</span>'}
              </div>
            </div>
          ` : ''}

          <!-- Cuadrícula (0 seleccionados por defecto + botón lateral de Similares en el editor cuando está activo) -->
          ${visibleItems.length ? `
            <div class="ccat-photos-grid${isMobileCatalogGridMode() ? ' ccat-mobile-grid' : ''}">
              ${visibleItems.map(function (it) {
                const isInc = isCatalogCardSelected(it);
                const isFromApp = Boolean(state.pickedSkus[String(it.sku).toUpperCase()]);
                const specHint = [formatUniversalMeasures(it), formatUniversalAcabados(it)].filter(Boolean).slice(0, 2).join(' · ');
                const simListCount = showSimSideBtn ? getEffectiveSimilarItemsForSku(it.sku).length : 0;
                return `
                  <article class="ccat-photo-card ${isInc ? 'is-included' : 'is-excluded'}" data-ccat-action="toggle-item" data-id="${escapeHtml(it.id)}">
                    <span class="ccat-photo-check">${isInc ? '✓' : '+'}</span>
                    <button type="button" class="ccat-photo-zoom-btn" data-ccat-action="open-zoom" data-sku="${escapeHtml(it.sku)}" title="Aumentar foto">🔍</button>
                    <div class="ccat-photo-thumb">
                      <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                      ${showSimSideBtn ? `
                        <button type="button" class="ccat-photo-sim-btn" data-ccat-action="open-item-similars" data-sku="${escapeHtml(it.sku)}" title="Ver y editar productos similares (${simListCount}/${state.similarCount})">
                          🔀 Similares (${simListCount})
                        </button>
                      ` : ''}
                    </div>
                    <div class="ccat-photo-body">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;">
                        <div style="font-weight:800;color:var(--cc-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)} · ${escapeHtml(formatUniversalCategory(it))}</div>
                        ${isFromApp ? `<span style="padding:1px 4px;border-radius:999px;background:#EDF8F2;color:#146342;font-weight:800;font-size:8.5px;flex-shrink:0;">App</span>` : ''}
                      </div>
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</div>
                      ${specHint ? `<div class="ccat-photo-spec" style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(specHint)}</div>` : ''}
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;margin-top:2px;">
                        <span style="font-weight:800;">${escapeHtml(formatCurrencyMXN(effectiveUnitPrice(it)))}</span>
                        <span style="color:var(--cc-muted);font-weight:700;">Stock: ${getEditorCardStockQty(it)}</span>
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
            ${matched.length > _liveRenderLimit ? `
              <div style="text-align:center;margin-top:10px;">
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="show-more-live">Ver más (${matched.length - _liveRenderLimit} restantes)</button>
              </div>
            ` : ''}
          ` : `
            <div style="padding:20px;text-align:center;color:var(--cc-muted);font-weight:700;">
              No hay productos que coincidan con los filtros actuales. Ajusta o limpia algún filtro arriba.
            </div>
          `}
        </section>

        <!-- SECCIÓN 2: CONFIGURACIÓN DEL CATÁLOGO (Se eliminó la antigua sección de Partidas) -->
        <section class="ccat-card" aria-label="2. Configuración del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">2</span>
              <h3 class="ccat-sec-title">Configuración del catálogo</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Link Interactivo o PDF</span>
          </div>

          <!-- Información del cliente (opcional) -->
          <div style="padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid #EFECE6;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <strong>Cliente <span style="color:var(--cc-muted);font-weight:600;">(opcional)</span></strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'none' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="none">Sin datos</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'search' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="search">Buscar cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'create' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="create">Crear cliente</button>
              </div>
            </div>
            ${renderClientPanelHtml()}
          </div>

          <!-- Tipo de catálogo: Link Interactivo vs PDF No Interactivo -->
          <div class="ccat-delivery-grid">
            <div class="ccat-delivery-card ${state.deliveryMode === 'url' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="url">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <strong style="color:var(--cc-dark);">🔗 Link Interactivo (URL corta)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'url' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'url' ? 'Activo' : 'Elegir'}</span>
              </div>
              ${state.deliveryMode === 'url' ? `
                <div class="ccat-linkopts-grid">
                  ${LINK_OPTION_META.map(function (lo) {
                    return `
                      <label class="ccat-check-pill" onclick="event.stopPropagation()">
                        <input type="checkbox" data-ccat-linkopt="${lo.key}" ${state.linkOpts[lo.key] ? 'checked' : ''}>
                        <span>${escapeHtml(lo.label)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
                ${state.linkOpts.showSimilar ? `
                  <div onclick="event.stopPropagation()" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#FFF;border:1.5px solid ${state.similarCount >= 1 ? 'var(--cc-dark)' : '#E0917A'};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <strong style="color:var(--cc-dark);">¿Cuántos productos mostrar?</strong>
                    <div style="display:flex;gap:5px;">
                      ${[1, 2, 3, 4].map(function (n) {
                        const on = Number(state.similarCount) === n;
                        return `<button type="button" class="ccat-btn ${on ? 'ccat-btn-dark' : ''}" style="min-width:34px;padding:4px 10px;" data-ccat-action="set-similar-count" data-count="${n}">${n}</button>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
              ` : ''}
            </div>

            <div class="ccat-delivery-card ${state.deliveryMode === 'pdf' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="pdf">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">📄 PDF (Logotipo arriba derecha y productos)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'pdf' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'pdf' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0;color:var(--cc-muted);">Coloca únicamente el logotipo CREATA en la esquina superior derecha y los productos seleccionados.</p>
            </div>
          </div>

          <!-- Información general presente en todos los productos -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información general del producto <span style="color:var(--cc-muted);font-weight:600;">(Foto y Nombre siempre incluidos)</span></strong>
              <div style="display:flex;gap:5px;">
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-all">Marcar todo</button>
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-min">Mínimo (Foto + Nombre + Precio)</button>
              </div>
            </div>
            <div class="ccat-checks-grid">
              ${FIELD_OPTIONS.map(function (f) {
                return `
                  <label class="ccat-check-pill">
                    <input type="checkbox" data-ccat-field="${f.key}" ${state.fields[f.key] ? 'checked' : ''}>
                    <span>${escapeHtml(f.label)}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>

          <div class="ccat-cfg-grid-4" style="margin-top:10px;">
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Orden de productos</label>
              <select id="ccatSortSelect" class="ccat-select">
                <option value="price-asc" ${state.sortMode === 'price-asc' ? 'selected' : ''}>Precio: menor a mayor</option>
                <option value="price-desc" ${state.sortMode === 'price-desc' ? 'selected' : ''}>Precio: mayor a menor</option>
                <option value="name" ${state.sortMode === 'name' ? 'selected' : ''}>Nombre A - Z</option>
                <option value="category" ${state.sortMode === 'category' ? 'selected' : ''}>Agrupado por categoría</option>
                <option value="stock-desc" ${state.sortMode === 'stock-desc' ? 'selected' : ''}>Mayor stock primero</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Formato de precio</label>
              <select id="ccatPriceFormatSelect" class="ccat-select">
                <option value="desde" ${state.priceFormat === 'desde' ? 'selected' : ''}>Desde $00,000.00</option>
                <option value="exacto" ${state.priceFormat === 'exacto' ? 'selected' : ''}>Precio exacto $00,000.00</option>
                <option value="iva" ${state.priceFormat === 'iva' ? 'selected' : ''}>$00,000.00 (IVA inc.)</option>
                <option value="descuento" ${state.priceFormat === 'descuento' ? 'selected' : ''}>Aplicar descuento (%)</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Descuento % (máx. ${maxDisc}%)</label>
              <input type="number" id="ccatDiscountPctInput" class="ccat-input" min="0" max="${maxDisc}" step="1" value="${Math.min(maxDisc, Number(state.discountPct) || 0)}">
              <div style="color:var(--cc-muted);font-size:10px;margin-top:2px;">PRECIO: 20,428.03 PRECIO ACTUAL: ${sampleAfter}</div>
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Visualización de disponibilidad</label>
              <select id="ccatQtyModeSelect" class="ccat-select">
                <option value="exact" ${state.qtyMode === 'exact' ? 'selected' : ''}>Cantidad real disponible</option>
                <option value="available_only" ${state.qtyMode === 'available_only' ? 'selected' : ''}>Solo leyenda "DISPONIBLE"</option>
                <option value="cap1" ${state.qtyMode === 'cap1' ? 'selected' : ''}>Tope máx. 1 PZA</option>
                <option value="cap3" ${state.qtyMode === 'cap3' ? 'selected' : ''}>Tope máx. 3 PZAS</option>
                <option value="cap5" ${state.qtyMode === 'cap5' ? 'selected' : ''}>Tope máx. 5 PZAS</option>
                <option value="hide" ${state.qtyMode === 'hide' ? 'selected' : ''}>Ocultar disponibilidad</option>
              </select>
            </div>
          </div>

          <!-- 4 Plantillas con vista previa de 1 hoja completa (al elegir pregunta columnas × filas) -->
          <div style="margin-top:12px;">
            <div class="ccat-tpl-head-row">
              <strong>Plantilla del catálogo</strong>
              <div class="ccat-tpl-tools">
                <div class="ccat-photo-scale" title="Tamaño de foto">
                  <span>📷 Foto</span>
                  <input type="range" id="ccatPhotoScaleRange" data-ccat-photo-scale="1" min="${PHOTO_SCALE_MIN}" max="${PHOTO_SCALE_MAX}" step="5" value="${clampPhotoScalePct(state.photoScalePct)}" aria-label="Tamaño de foto">
                  <button type="button" id="ccatPhotoScaleValue" class="ccat-photo-scale-val" data-ccat-action="reset-photo-scale" title="Restablecer 100%">${clampPhotoScalePct(state.photoScalePct)}%</button>
                </div>
                <button type="button" class="ccat-mini-chip" data-ccat-action="modular-grouping-soon">🧩 Modulares / Juegos (Próximamente)</button>
              </div>
            </div>
            <div class="ccat-tpl-grid">
              ${TEMPLATE_OPTIONS.map(function (tpl) {
                const isOn = normalizeTemplateId(state.templateId) === tpl.id;
                const tLay = getActiveTemplateLayout(tpl.id);
                return `
                  <div class="ccat-tpl-card ${isOn ? 'is-on' : ''}" data-ccat-action="set-template" data-tpl="${tpl.id}">
                    <div class="ccat-tpl-ref-stage" data-tpl-ref="${tpl.id}">
                      <button type="button" class="ccat-tpl-ref-zoom" data-ccat-action="preview-template-ref" data-tpl="${tpl.id}" title="Ampliar hoja">🔍</button>
                      ${renderTemplateVisualReferenceHtml(tpl.id, tplPreviewItems, false)}
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                      <strong style="color:var(--cc-dark);">${escapeHtml(tpl.label)}</strong>
                      <span style="font-weight:800;color:${isOn ? '#A38251' : '#6F6860'};">${tLay.cols}×${tLay.rows}${isOn ? ' ✓' : ''}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </section>
      </div>

      <!-- BOTÓN INFERIOR: GENERAR CATÁLOGO -->
      <div class="ccat-bottom-bar ccat-no-print">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>${escapeHtml(resolveActiveCatalogDocName())}</strong>
          <span style="color:var(--cc-muted);">·</span>
          <span>${state.deliveryMode === 'url' ? '🔗 Link Interactivo' : '📄 PDF'}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span id="ccatBottomSummaryCount">${included.length} seleccionados${totalPieces !== included.length ? (' (' + totalPieces + ' pzas)') : ''}</span>
        </div>
        ${showPdfAllKeysBtn ? '<div class="ccat-bottom-actions">' : ''}
        ${showPdfAllKeysBtn ? `<button type="button" id="ccatGeneratePdfAllKeysBtn" class="ccat-btn" style="padding:8px 14px;font-weight:800;" data-ccat-action="generate-pdf-all-keys">📄 PDF (Todas las claves)</button>` : ''}
        <button type="button" id="ccatGenerateCatalogBtn" class="ccat-btn ccat-btn-gold" style="padding:8px 18px;font-weight:800;" data-ccat-action="go-step2">
          ${state.editingCatalogId ? ('Guardar URL ' + escapeHtml(state.editingCatalogId) + ' (' + included.length + ') →') : ('Generar Catálogo (' + included.length + ') →')}
        </button>
        ${showPdfAllKeysBtn ? '</div>' : ''}
      </div>
    `;
  }

  // Renderizado limpio NO interactivo por plantilla (Recuadro, Lista Ejecutiva, Lookbook Editorial y Galería Vitrina)
  function renderCatalogItemsByTemplate(items) {
    const f = state.fields;
    const normTpl = normalizeTemplateId(state.templateId);
    if (!items.length) {
      return `<div class="ccat-card" style="text-align:center;padding:24px;color:var(--cc-muted);font-weight:700;">Sin productos seleccionados.</div>`;
    }

    if (normTpl === 'recuadro') {
      return `
        <div class="ccat-grid-recuadro">
          ${items.map(function (it) {
            const cells = collectItemSpecPairs(it);
            return `
              <article class="ccat-item-card">
                <div class="ccat-item-stage">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div style="padding:9px 10px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
                  <div>
                    <h4 class="ccat-title-sz" style="margin:3px 0 4px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                    ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                    ${cells.length ? `
                      <div class="ccat-spec-cells">
                        ${cells.map(function (pair) {
                          return `<div class="ccat-spec-cell"><div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(pair[0])}</div><div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pair[1])}</div></div>`;
                        }).join('')}
                      </div>
                    ` : ''}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (normTpl === 'lista') {
      return `
        <div>
          ${items.map(function (it) {
            const pairs = collectItemSpecPairs(it);
            return `
              <article class="ccat-dossier-row">
                <div class="ccat-dossier-img">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div class="ccat-dossier-info">
                  <h4 class="ccat-title-sz" style="margin:2px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                  <div style="display:flex;flex-wrap:wrap;gap:6px 10px;color:var(--cc-ink-2);font-weight:700;">
                    ${pairs.map(function (pair) {
                      return `<span><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</span>`;
                    }).join('')}
                  </div>
                </div>
                <div class="ccat-dossier-price">
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (normTpl === 'editorial') {
      return `
        <div>
          ${items.map(function (it, idx) {
            const pairs = collectItemSpecPairs(it);
            const imgBlock = `
              <div class="ccat-editorial-img">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:210px;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>`;
            const infoBlock = `
              <div class="ccat-editorial-info">
                <h4 class="ccat-title-sz" style="margin:4px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);margin-bottom:8px;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                <div class="ccat-editorial-specs">
                  ${pairs.map(function (pair) {
                    return `<div><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                </div>
              </div>`;
            return `<article class="ccat-editorial-row ${idx % 2 === 1 ? 'is-odd' : 'is-even'}">${idx % 2 === 1 ? (infoBlock + imgBlock) : (imgBlock + infoBlock)}</article>`;
          }).join('')}
        </div>
      `;
    }

    // Plantilla 4: Galería Vitrina (2 columnas amplias con foto protagonista)
    return `
      <div class="ccat-vitrina-grid">
        ${items.map(function (it) {
          const pairs = collectItemSpecPairs(it);
          return `
            <article class="ccat-vitrina-card">
              <div class="ccat-vitrina-stage">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>
              <div class="ccat-vitrina-body">
                <h4 class="ccat-title-sz" style="margin:0;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${pairs.length ? `
                  <div class="ccat-spec-cells">
                    ${pairs.map(function (pair) {
                      return `<div class="ccat-spec-cell"><div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(pair[0])}</div><div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pair[1])}</div></div>`;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderModalsOverlayHtml(included) {
    if (state.similarEditorModal) return renderSimilarEditorModalHtml();
    if (state.clientItemsModalOpen) return renderClientSelectedItemsModalHtml();
    if (state.replyModal) return renderReplyModalHtml();
    if (state.histModal) return renderHistModalHtml();
    if (state.duplicateConfirmModal) return renderDuplicateConfirmModalHtml();
    if (state.resultModal) return renderResultModalHtml();

    // 1) Zoom HD libre (pellizco, rueda y arrastre sin botones +, − ni %)
    if (state.zoomModal) {
      const z = state.zoomModal;
      const hdSrc = String(z.img || '').replace(/=w\d+\b/i, '=w2200');
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:860px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <div>
                <strong class="ccat-title-sz">${escapeHtml(z.title)}</strong>
                <div style="color:#E1DBC5;">${escapeHtml(z.sku)} ${z.price ? ('· ' + escapeHtml(z.price)) : ''}</div>
              </div>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-zoom" aria-label="Cerrar">✕</button>
            </div>
            <div id="ccatZoomStage" class="ccat-zoom-stage" style="overflow:hidden;touch-action:none;user-select:none;">
              <img id="ccatZoomImg" src="${escapeHtml(hdSrc)}" alt="${escapeHtml(z.title)}" style="max-width:100%;max-height:70vh;object-fit:contain;transform-origin:center center;will-change:transform;pointer-events:none;">
            </div>
            <div style="padding:8px 12px;border-top:1px solid var(--cc-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span style="color:var(--cc-muted);font-weight:700;">${escapeHtml(z.sub || '')}</span>
            </div>
          </div>
        </div>
      `;
    }

    // 2) Vista previa ampliada de 1 hoja completa de plantilla (sin texto descriptivo debajo)
    if (state.templatePreviewId) {
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(state.templatePreviewId); }) || TEMPLATE_OPTIONS[0];
      const prevLay = getActiveTemplateLayout(tpl.id);
      const previewItems = ((included && included.length) ? included : state.allItems).slice(0, Math.max(1, prevLay.cols * prevLay.rows));
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:560px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-preview" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;background:#FAF8F4;overflow-y:auto;">
              <div style="aspect-ratio:8.5/11;max-width:440px;margin:0 auto;border:1px solid #D8D1C5;border-radius:8px;padding:12px 14px;background:#FFFFFF;box-shadow:0 4px 14px rgba(26,24,22,0.08);">
                ${renderTemplateVisualReferenceHtml(tpl.id, previewItems, true)}
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
                <button type="button" class="ccat-btn" data-ccat-action="close-tpl-preview">Cerrar</button>
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="choose-previewed-tpl" data-tpl="${tpl.id}">✓ Elegir</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 3) Pregunta compacta de Columnas y Filas al seleccionar una plantilla
    if (state.templateLayoutModal) {
      const m = state.templateLayoutModal;
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(m.tplId); }) || TEMPLATE_OPTIONS[0];
      const spec = getTemplateLayoutSpec(tpl.id);
      const cur = sanitizeTemplateLayoutEntry(tpl.id, m);
      let colOpts = '';
      for (let c = spec.minCols; c <= spec.maxCols; c++) {
        colOpts += '<option value="' + c + '"' + (cur.cols === c ? ' selected' : '') + '>' + c + '</option>';
      }
      let rowOpts = '';
      for (let r = spec.minRows; r <= spec.maxRows; r++) {
        rowOpts += '<option value="' + r + '"' + (cur.rows === r ? ' selected' : '') + '>' + r + '</option>';
      }
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-tpl-layout-modal">
          <div class="ccat-modal" style="max-width:340px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-layout-modal" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;background:#FFFFFF;display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;color:var(--cc-dark);">
                <span>Columnas</span>
                <select id="ccatTplColsSelect" class="ccat-select" aria-label="Columnas por hoja">${colOpts}</select>
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;color:var(--cc-dark);">
                <span>Filas</span>
                <select id="ccatTplRowsSelect" class="ccat-select" aria-label="Filas por hoja">${rowOpts}</select>
              </label>
            </div>
            <div style="padding:10px 14px;border-top:1px solid var(--cc-border);background:#FAF8F4;display:flex;justify-content:flex-end;">
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="apply-tpl-layout-modal">Aplicar</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  // Generación del documento PDF estrictamente NO interactivo: logotipo CREATA compacto arriba y columnas × filas elegidas por plantilla en hoja Carta
  function buildPrintablePdfHtmlDocument() {
    const included = getIncludedItems();
    const normTpl = normalizeTemplateId(state.templateId);
    const lay = getActiveTemplateLayout(normTpl);
    const cols = lay.cols;
    const rows = lay.rows;
    const perPage = Math.max(1, cols * rows);
    const isMultiCol = normTpl === 'recuadro' || normTpl === 'vitrina';
    const ultraDense = isMultiCol ? (cols >= 6 || rows >= 8) : (cols >= 3 || rows >= 8);
    const rowGapMm = (rows >= 7 || cols >= 6) ? 1.6 : 3;
    const rowHMm = Number(((242 - rowGapMm * (rows - 1)) / rows).toFixed(2));
    // Tamaño de foto interactivo (50..150 %): > 100 agranda el área de foto, < 100 encoge la foto dentro de su área
    const photoK = getPhotoScaleFactor();
    const photoFitPct = Math.round(getPhotoInnerFitFactor() * 100);
    const stageHMm = Number((rowHMm * getScaledGridStageRatio(ultraDense ? 0.57 : 0.54)).toFixed(2));
    const denseGrid = !ultraDense && (cols >= 4 || rows >= 6);
    const spaciousGrid = cols <= 2 && rows <= 4;
    // Texto de información del producto con tamaño CONSTANTE (no se encoge al cambiar filas × columnas)
    const gridTitlePt = CCAT_INFO_FONT_PT.gridTitle;
    const gridPricePt = CCAT_INFO_FONT_PT.gridPrice;
    const gridSpecPt = CCAT_INFO_FONT_PT.gridSpec;
    const gridMaxPairs = ultraDense ? 0 : (denseGrid ? (cols >= 5 || rows >= 7 ? 1 : 2) : (spaciousGrid ? 4 : 3));
    const rowTitlePt = CCAT_INFO_FONT_PT.rowTitle;
    const rowPricePt = CCAT_INFO_FONT_PT.rowPrice;
    const rowSpecPt = CCAT_INFO_FONT_PT.rowSpec;
    const listaImgBaseMm = cols >= 3 ? 17 : (cols === 2 ? 26 : (rows >= 8 ? 34 : 48));
    const listaImgW = Number((listaImgBaseMm * Math.max(1, photoK)).toFixed(1)) + 'mm';
    const edImgPct = Math.round(Math.max(25, Math.min(62, 45 * Math.max(1, photoK))));
    const pdfImgSrc = function (it) { return normalizePdfImageUrl(it.image, 1400) || it.image; };
    const listaPriceW = cols >= 3 ? '17mm' : (cols === 2 ? '24mm' : (rows >= 8 ? '32mm' : '42mm'));
    const f = state.fields;
    const logoSrc = getSafeLogoSrc();
    const pdfFileTitle = buildCatalogPdfFileBase();

    function buildFormalPrintPagesHtml(list) {
      const chunks = [];
      for (let i = 0; i < list.length; i += perPage) {
        chunks.push(list.slice(i, i + perPage));
      }
      if (!chunks.length) chunks.push([]);
      return chunks.map(function (pageItems, pIdx) {
        const isLast = pIdx === chunks.length - 1;
        let pageBodyHtml = '';
        if (normTpl === 'recuadro' || normTpl === 'vitrina') {
          const isVitrina = normTpl === 'vitrina';
          pageBodyHtml = `<div class="ccat-pdf-grid-15${isVitrina ? ' is-vitrina' : ''}">
            ${pageItems.map(function (it) {
              const pairs = gridMaxPairs > 0 ? collectCompactRecuadroSpecPairs(it).slice(0, gridMaxPairs) : [];
              return `<article class="ccat-pdf-card-15${isVitrina ? ' is-vitrina' : ''}">
                <div class="ccat-pdf-stage-15">
                  <img src="${escapeHtml(pdfImgSrc(it))}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div class="ccat-pdf-body-15">
                  <div class="ccat-pdf-name-15">${escapeHtml(it.name)}</div>
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-pdf-price-15">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                  ${pairs.map(function (pair) {
                    return `<div class="ccat-pdf-spec-15"><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                </div>
              </article>`;
            }).join('')}
          </div>`;
        } else if (normTpl === 'lista') {
          pageBodyHtml = `<div class="ccat-pdf-stack-5">
            ${pageItems.map(function (it) {
              const pairs = collectItemSpecPairs(it).slice(0, ultraDense ? 2 : 6);
              const specLine = pairs.map(function (pair) {
                return `<span><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</span>`;
              }).join(' · ');
              return `<article class="ccat-pdf-lista-5">
                <div class="ccat-pdf-lista-img">
                  <img src="${escapeHtml(pdfImgSrc(it))}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div class="ccat-pdf-lista-info">
                  <div class="ccat-pdf-row-name">${escapeHtml(it.name)}</div>
                  ${specLine ? `<div class="ccat-pdf-row-specs">${specLine}</div>` : ''}
                </div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-pdf-lista-price">${escapeHtml(formatItemPrice(it))}</div>` : ''}
              </article>`;
            }).join('')}
          </div>`;
        } else {
          // Lookbook Editorial: cols × rows alternadas en estilo formal blanco
          pageBodyHtml = `<div class="ccat-pdf-stack-5">
            ${pageItems.map(function (it, idx) {
              const pairs = collectItemSpecPairs(it).slice(0, ultraDense ? 2 : (cols > 1 ? 4 : 6));
              const isOdd = Math.floor(idx / cols) % 2 === 1;
              const imgHtml = `<div class="ccat-pdf-ed-img">
                <img src="${escapeHtml(pdfImgSrc(it))}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>`;
              const infoHtml = `<div class="ccat-pdf-ed-info">
                <div class="ccat-pdf-row-name">${escapeHtml(it.name)}</div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-pdf-ed-price">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${pairs.length ? `<div class="ccat-pdf-ed-specs">${pairs.map(function (pair) {
                  return `<div class="ccat-pdf-ed-spec"><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                }).join('')}</div>` : ''}
              </div>`;
              return `<article class="ccat-pdf-ed-5${isOdd ? ' is-odd' : ''}">${isOdd ? (infoHtml + imgHtml) : (imgHtml + infoHtml)}</article>`;
            }).join('')}
          </div>`;
        }

        return `<section class="pdf-page${isLast ? ' pdf-page-last' : ''}">
          <header class="pdf-cat-head">
            ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:14mm;max-width:44mm;object-fit:contain;">` : '<strong style="font-size:15pt;letter-spacing:0.18em;color:#111111;">CREATA</strong>'}
          </header>
          ${pageBodyHtml}
        </section>`;
      }).join('');
    }

    const bodySectionsHtml = buildFormalPrintPagesHtml(included);

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(pdfFileTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700;800&display=swap">
  <style>
    @page { size: letter; margin: 8mm; }
    * { box-sizing: border-box; font-family: 'Raleway', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; color: #111111; }
    body { margin: 0; background: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pdf-page { break-after: page; page-break-after: always; }
    .pdf-page.pdf-page-last { break-after: auto; page-break-after: auto; }
    .pdf-cat-head { display: flex; align-items: center; justify-content: center; height: 14mm; margin-bottom: 3mm; }
    /* ${cols} columnas × ${rows} filas = ${perPage} fichas por hoja Carta (${rowHMm} mm por fila) */
    .ccat-pdf-grid-15 { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: ${rowGapMm}mm; }
    .ccat-pdf-card-15 { height: ${rowHMm}mm; border: 0.28mm solid #D9D9D9; border-radius: ${ultraDense ? '1.2mm' : '2mm'}; overflow: hidden; background: #FFFFFF; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; }
    .ccat-pdf-card-15.is-vitrina { border: 0.35mm solid #BDBDBD; border-radius: 1mm; }
    .ccat-pdf-stage-15 { height: ${stageHMm}mm; padding: ${ultraDense ? '0.6mm' : '1.4mm'}; background: #FFFFFF; border-bottom: 0.22mm solid #E8E8E8; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ccat-pdf-card-15.is-vitrina .ccat-pdf-stage-15 { border-bottom: 0.35mm solid #111111; }
    .ccat-pdf-stage-15 img { max-width: ${photoFitPct}%; max-height: ${photoFitPct}%; object-fit: contain; }
    .ccat-pdf-body-15 { padding: ${ultraDense ? '0.6mm 1mm' : '1.2mm 2mm'}; background: #FFFFFF; display: flex; flex-direction: column; gap: ${ultraDense ? '0.25mm' : '0.45mm'}; overflow: hidden; flex: 1; }
    .ccat-pdf-name-15 { font-size: ${gridTitlePt}pt; line-height: 1.12; font-weight: 800; color: #111111; display: -webkit-box; -webkit-line-clamp: ${ultraDense ? 1 : 2}; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-pdf-price-15 { font-size: ${gridPricePt}pt; line-height: 1.12; font-weight: 800; color: #111111; display: -webkit-box; -webkit-line-clamp: ${ultraDense ? 1 : 2}; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-pdf-spec-15 { font-size: ${gridSpecPt}pt; line-height: 1.16; color: #4A4A4A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ccat-pdf-spec-15 strong { font-size: ${gridSpecPt}pt; font-weight: 700; color: #222222; }
    /* ${cols} columna(s) × ${rows} filas en Lista Ejecutiva y Lookbook Editorial */
    .ccat-pdf-stack-5 { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: ${rowGapMm}mm; }
    .ccat-pdf-lista-5 { height: ${rowHMm}mm; border: 0.28mm solid #D9D9D9; border-radius: ${ultraDense ? '1.4mm' : '2mm'}; padding: ${ultraDense ? '1mm 1.5mm' : '2mm 2.5mm'}; background: #FFFFFF; display: grid; grid-template-columns: ${listaImgW} minmax(0, 1fr) auto; gap: ${ultraDense ? '1.6mm' : (cols > 1 ? '2.5mm' : '4mm')}; align-items: center; break-inside: avoid; page-break-inside: avoid; overflow: hidden; }
    .ccat-pdf-lista-img { height: calc(${rowHMm}mm - ${ultraDense ? '3mm' : '6mm'}); background: #FFFFFF; padding: 0.8mm; display: flex; align-items: center; justify-content: center; border-right: 0.22mm solid #E8E8E8; padding-right: ${ultraDense ? '1.4mm' : '2.5mm'}; }
    .ccat-pdf-lista-img img { max-width: ${photoFitPct}%; max-height: ${photoFitPct}%; object-fit: contain; }
    .ccat-pdf-lista-info { min-width: 0; overflow: hidden; display: flex; flex-direction: column; gap: ${ultraDense ? '0.6mm' : '1.2mm'}; }
    .ccat-pdf-row-name { font-size: ${rowTitlePt}pt; line-height: 1.16; font-weight: 800; color: #111111; display: -webkit-box; -webkit-line-clamp: ${ultraDense ? 1 : 2}; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-pdf-row-specs { font-size: ${rowSpecPt}pt; line-height: 1.2; color: #4A4A4A; display: -webkit-box; -webkit-line-clamp: ${ultraDense ? 1 : (rows >= 6 ? 3 : 4)}; -webkit-box-orient: vertical; overflow: hidden; }
    .ccat-pdf-row-specs strong { font-size: ${rowSpecPt}pt; font-weight: 700; color: #222222; }
    .ccat-pdf-lista-price { min-width: ${listaPriceW}; max-width: ${cols >= 3 ? '20mm' : (cols === 2 ? '28mm' : '44mm')}; border-left: 0.25mm solid #D9D9D9; padding: ${ultraDense ? '1mm 0 1mm 1.4mm' : '2mm 0 2mm 2.5mm'}; background: #FFFFFF; color: #111111; font-size: ${rowPricePt}pt; font-weight: 800; text-align: center; line-height: 1.18; }
    .ccat-pdf-ed-5 { height: ${rowHMm}mm; border: 0.28mm solid #D9D9D9; border-radius: ${ultraDense ? '1.4mm' : '2mm'}; overflow: hidden; background: #FFFFFF; display: grid; grid-template-columns: ${edImgPct}% ${100 - edImgPct}%; break-inside: avoid; page-break-inside: avoid; }
    .ccat-pdf-ed-5.is-odd { grid-template-columns: ${100 - edImgPct}% ${edImgPct}%; }
    .ccat-pdf-ed-img { height: ${rowHMm}mm; background: #FFFFFF; padding: ${ultraDense ? '1mm' : '2mm'}; display: flex; align-items: center; justify-content: center; border-right: 0.22mm solid #E8E8E8; }
    .ccat-pdf-ed-5.is-odd .ccat-pdf-ed-img { border-right: none; border-left: 0.22mm solid #E8E8E8; }
    .ccat-pdf-ed-img img { max-width: ${photoFitPct}%; max-height: ${photoFitPct}%; object-fit: contain; }
    .ccat-pdf-ed-info { padding: ${ultraDense ? '1.2mm 2mm' : '2.5mm 3.5mm'}; background: #FFFFFF; display: flex; flex-direction: column; justify-content: center; gap: ${ultraDense ? '0.5mm' : '1mm'}; overflow: hidden; }
    .ccat-pdf-ed-price { font-size: ${rowPricePt}pt; font-weight: 800; color: #111111; line-height: 1.16; }
    .ccat-pdf-ed-specs { display: grid; grid-template-columns: repeat(${cols > 1 || ultraDense ? 1 : 2}, minmax(0, 1fr)); gap: 0.5mm 2mm; }
    .ccat-pdf-ed-spec { font-size: ${rowSpecPt}pt; line-height: 1.18; color: #4A4A4A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ccat-pdf-ed-spec strong { font-size: ${rowSpecPt}pt; font-weight: 700; color: #222222; }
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

  // Fotos del PDF en alta resolución: lh3 =w1400 / =w1600 (antes =w560 se veía pixeleado)
  function normalizePdfImageUrl(raw, capPx) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^data:image\//i.test(s) || /^blob:/i.test(s)) return s;
    const wPx = Number(capPx) > 720 ? 1600 : 1400;
    if (/^https?:\/\/lh3\.googleusercontent\.com\/d\//i.test(s)) {
      if (/=w\d+\b/.test(s)) return s.replace(/=w\d+\b/, '=w' + wPx);
      if (/=s\d+\b/.test(s)) return s.replace(/=s\d+\b/, '=w' + wPx);
      if (/=[a-z]/i.test(s.split('/d/')[1] || '')) return s;
      return s + '=w' + wPx;
    }
    if (/^https?:\/\/lh3\.googleusercontent\.com/i.test(s)) return s;
    const m = s.match(/[-\w]{25,}/);
    if (m && (s.indexOf('drive.google.com') !== -1 || !/^https?:\/\//i.test(s))) {
      return 'https://lh3.googleusercontent.com/d/' + m[0] + '=w' + wPx;
    }
    return s;
  }

  // Resolución de decodificación adaptativa (~300 dpi del área de foto real × tamaño de foto), tope 1400 px
  function computePdfImageCapPx(normTpl, cols, rows) {
    const isMulti = normTpl === 'recuadro' || normTpl === 'vitrina';
    const gapMm = (rows >= 7 || cols >= 6) ? 1.6 : 3;
    const rowHMm = (242 - gapMm * (rows - 1)) / Math.max(1, rows);
    const cardWMm = (199.9 - gapMm * (cols - 1)) / Math.max(1, cols);
    const k = getPhotoScaleFactor();
    let sideMm;
    if (isMulti) {
      sideMm = Math.max(cardWMm, rowHMm * getScaledGridStageRatio(0.57));
    } else if (normTpl === 'lista') {
      const baseW = cols >= 3 ? Math.min(18, cardWMm * 0.27) : (cols === 2 ? Math.min(28, cardWMm * 0.30) : (rows >= 8 ? 34 : 48));
      sideMm = Math.max(rowHMm, baseW * Math.max(1, k));
    } else {
      sideMm = Math.max(rowHMm, cardWMm * Math.min(0.62, 0.45 * Math.max(1, k)));
    }
    return Math.max(480, Math.min(1400, Math.round(sideMm * 11.8)));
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
      const cap = maxSidePx || 560;
      const raw = normalizePdfImageUrl(src, cap);
      if (!raw || raw.indexOf('data:image/svg+xml') === 0) return resolve(null);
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
              ctx.imageSmoothingEnabled = true;
              if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, 0, 0, cw, ch);
              const dataUrl = cv.toDataURL('image/jpeg', cap >= 900 ? 0.9 : 0.86);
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

  // Genera un archivo .pdf binario REAL (application/pdf) con logotipo CREATA compacto arriba y 5 filas formales sin color en las fichas
  async function buildRealCatalogPdfBlob(includedOpt) {
    const JsPDFCtor = await ensureJsPdfLoaded();
    if (!JsPDFCtor) return null;
    const items = Array.isArray(includedOpt) ? includedOpt : getIncludedItems();
    const f = state.fields;
    const normTpl = normalizeTemplateId(state.templateId);
    const isMultiCol = normTpl === 'recuadro' || normTpl === 'vitrina';
    const logoSrc = getSafeLogoSrc();
    const fileName = buildCatalogPdfFileBase() + '.pdf';

    // Precarga paralela (lotes de 10 con caché LRU en memoria) de logotipo + fotos de productos
    const logoPromise = logoSrc ? loadLogoForPdf(logoSrc) : Promise.resolve(null);
    const imgMap = {};
    const preLay = getActiveTemplateLayout(normTpl);
    const imgCapPx = computePdfImageCapPx(normTpl, preLay.cols, preLay.rows);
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
    const margin = 8;
    const contentW = pageW - margin * 2;              // 199.9 mm
    const maxY = pageH - margin;                      // 271.4 mm
    const activeLay = getActiveTemplateLayout(normTpl);
    const cols = activeLay.cols;
    const rowsPerPage = activeLay.rows;
    const ultraDense = isMultiCol ? (cols >= 6 || rowsPerPage >= 8) : (cols >= 3 || rowsPerPage >= 8);
    const rowGap = (rowsPerPage >= 7 || cols >= 6) ? 1.6 : 3;
    const rowH = Number(((242 - rowGap * (rowsPerPage - 1)) / rowsPerPage).toFixed(2));
    const denseGrid = !ultraDense && (cols >= 4 || rowsPerPage >= 6);
    const spaciousGrid = cols <= 2 && rowsPerPage <= 4;
    // Tamaño de foto interactivo (50..150 %) y texto de información CONSTANTE en todas las densidades
    const photoK = getPhotoScaleFactor();
    const photoFit = getPhotoInnerFitFactor();
    function drawScaledPhoto(imgObj, x, y, boxW, boxH) {
      const w = boxW * photoFit;
      const h = boxH * photoFit;
      drawPdfImageContain(pdf, imgObj, x + (boxW - w) / 2, y + (boxH - h) / 2, w, h);
    }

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

    // Encabezado minimalista formal unificado para las 4 plantillas: logotipo CREATA compacto arriba
    function drawTopRightLogoOnly() {
      const y = margin;
      if (logoImg) {
        drawPdfImageContain(pdf, logoImg, (pageW - 44) / 2, y, 44, 14);
      } else {
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(17, 17, 17);
        pdf.setFontSize(15);
        pdf.text('CREATA', pageW / 2, y + 10, { align: 'center' });
      }
      return y + 17; // 8 + 14 + 3 = 25 mm
    }

    let cursorY = drawTopRightLogoOnly();

    function startNewCatalogPage() {
      pdf.addPage();
      cursorY = drawTopRightLogoOnly();
    }

    if (normTpl === 'recuadro' || normTpl === 'vitrina') {
      // cols (1..10) × rowsPerPage (1..10) fichas por hoja Carta (estilo formal blanco sin color)
      const isVitrina = normTpl === 'vitrina';
      const gap = rowGap;
      const cardW = (contentW - gap * (cols - 1)) / cols;
      const cardH = rowH;
      const stageH = Number((cardH * getScaledGridStageRatio(ultraDense ? 0.57 : 0.54)).toFixed(2));
      const imgPad = ultraDense ? 0.7 : 1.4;
      const textPadX = ultraDense ? 1.0 : 2.0;
      const titleFs = CCAT_INFO_FONT_PT.gridTitle;
      const priceFs = CCAT_INFO_FONT_PT.gridPrice;
      const specFs = CCAT_INFO_FONT_PT.gridSpec;
      const lineStepTitle = CCAT_INFO_LINE_MM.gridTitle;
      const lineStepPrice = CCAT_INFO_LINE_MM.gridPrice;
      const lineStepSpec = CCAT_INFO_LINE_MM.gridSpec;
      const maxPairs = ultraDense ? 0 : (denseGrid ? (cols >= 5 || rowsPerPage >= 7 ? 1 : 2) : (spaciousGrid ? 4 : 3));

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + cardH > maxY + 0.5) startNewCatalogPage();
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const cy = cursorY;
          const pairs = maxPairs > 0 ? collectCompactRecuadroSpecPairs(it).slice(0, maxPairs) : [];

          pdf.setFillColor(255, 255, 255);
          if (isVitrina) {
            pdf.setDrawColor(189, 189, 189);
            pdf.setLineWidth(0.35);
            pdf.roundedRect(cx, cy, cardW, cardH, ultraDense ? 0.6 : 1.0, ultraDense ? 0.6 : 1.0, 'FD');
          } else {
            pdf.setDrawColor(217, 217, 217);
            pdf.setLineWidth(0.28);
            pdf.roundedRect(cx, cy, cardW, cardH, ultraDense ? 1.0 : 2.0, ultraDense ? 1.0 : 2.0, 'FD');
          }

          // Foto con margen interior proporcional sobre fondo blanco puro
          drawScaledPhoto(imgMap[it.id], cx + imgPad, cy + imgPad, Math.max(2, cardW - imgPad * 2), Math.max(2, stageH - imgPad * 2));
          if (isVitrina) {
            pdf.setDrawColor(17, 17, 17);
            pdf.setLineWidth(0.35);
          } else {
            pdf.setDrawColor(232, 232, 232);
            pdf.setLineWidth(0.22);
          }
          pdf.line(cx, cy + stageH, cx + cardW, cy + stageH);

          // Cuerpo de datos formal en blanco y negro/gris
          let ty = cy + stageH + lineStepTitle + 0.4;
          const textW = Math.max(4, cardW - textPadX * 2);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(titleFs);
          pdf.setTextColor(17, 17, 17);
          if (ultraDense) {
            if (ty <= cy + cardH - 1.0) {
              pdf.text(fitPdfSingleLine(it.name, textW), cx + textPadX, ty);
              ty += lineStepTitle + 0.25;
            }
          } else {
            const nameMax = (ty + lineStepTitle <= cy + cardH - 1.8) ? 2 : 1;
            const nameLines = nameMax === 1 ? [fitPdfSingleLine(it.name, textW)] : pdf.splitTextToSize(pdfSafeText(it.name), textW).slice(0, 2);
            pdf.text(nameLines, cx + textPadX, ty);
            ty += nameLines.length * lineStepTitle + 0.4;
          }

          if (f.precio && Number(it.priceNum) > 0 && ty <= cy + cardH - (ultraDense ? 1.0 : 1.8)) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(priceFs);
            pdf.setTextColor(17, 17, 17);
            if (ultraDense) {
              pdf.text(fitPdfSingleLine(formatItemPrice(it), textW), cx + textPadX, ty);
              ty += lineStepPrice + 0.2;
            } else {
              const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), textW).slice(0, 2);
              pdf.text(pLines, cx + textPadX, ty);
              ty += pLines.length * lineStepPrice + 0.4;
            }
          }

          if (pairs.length > 0) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(specFs);
            pdf.setTextColor(74, 74, 74);
            for (let s = 0; s < pairs.length && ty <= cy + cardH - 1.6; s++) {
              const line = fitPdfSingleLine(pairs[s][0] + ': ' + pairs[s][1], textW);
              pdf.text(line, cx + textPadX, ty);
              ty += lineStepSpec;
            }
          }
        }
        cursorY += cardH + gap;
      }
    } else if (normTpl === 'lista') {
      // cols (1..3) × rowsPerPage (1..10) fichas horizontales en hoja Carta (estilo formal blanco sin cajas de color)
      const gap = rowGap;
      const cardW = (contentW - gap * (cols - 1)) / cols;
      const imgColBaseW = cols >= 3 ? Math.min(18, cardW * 0.27) : (cols === 2 ? Math.min(28, cardW * 0.30) : (rowsPerPage >= 8 ? 34 : 48));
      const imgColW = Math.min(cardW * 0.42, imgColBaseW * Math.max(1, photoK));
      const priceColW = f.precio ? (cols >= 3 ? Math.min(18, cardW * 0.27) : (cols === 2 ? Math.min(26, cardW * 0.27) : (rowsPerPage >= 8 ? 34 : 44))) : 0;
      const padH = ultraDense ? 4 : (cols > 1 ? 8 : 12);
      const infoColW = Math.max(12, cardW - imgColW - priceColW - (priceColW ? padH : (ultraDense ? 4 : 8)));
      const titleFs = CCAT_INFO_FONT_PT.rowTitle;
      const specFs = CCAT_INFO_FONT_PT.rowSpec;
      const priceFs = CCAT_INFO_FONT_PT.rowPrice;
      const imgMargin = ultraDense ? 1.2 : 2.0;

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + rowH > maxY + 0.5) startNewCatalogPage();
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const ry = cursorY;
          const pairs = collectItemSpecPairs(it);

          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(217, 217, 217);
          pdf.setLineWidth(0.28);
          pdf.roundedRect(cx, ry, cardW, rowH, ultraDense ? 1.2 : 2.0, ultraDense ? 1.2 : 2.0, 'FD');

          // Foto izquierda sobre blanco puro + separador sutil gris
          drawScaledPhoto(imgMap[it.id], cx + imgMargin, ry + imgMargin, Math.max(3, imgColW - imgMargin * 1.8), Math.max(3, rowH - imgMargin * 2));
          pdf.setDrawColor(232, 232, 232);
          pdf.setLineWidth(0.22);
          pdf.line(cx + imgColW + 0.6, ry + imgMargin, cx + imgColW + 0.6, ry + rowH - imgMargin);

          // Info central formal
          const ix = cx + imgColW + (ultraDense ? 1.8 : (cols > 1 ? 3.0 : 4.5));
          let ty = ry + Math.max(CCAT_INFO_LINE_MM.rowTitle + 0.6, Math.min(ultraDense ? 5.2 : 7.5, rowH * (ultraDense ? 0.30 : 0.22)));
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(titleFs);
          pdf.setTextColor(17, 17, 17);
          if (ultraDense) {
            pdf.text(fitPdfSingleLine(it.name, infoColW), ix, ty);
            ty += CCAT_INFO_LINE_MM.rowTitle + 0.6;
          } else {
            const nm = pdf.splitTextToSize(pdfSafeText(it.name), infoColW).slice(0, 2);
            pdf.text(nm, ix, ty);
            ty += nm.length * CCAT_INFO_LINE_MM.rowTitle + 1.0;
          }

          const specText = pairs.slice(0, ultraDense ? 2 : pairs.length).map(function (p) { return p[0] + ': ' + p[1]; }).join('  |  ');
          if (specText && ty <= ry + rowH - (ultraDense ? 1.4 : 2.2)) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(specFs);
            pdf.setTextColor(74, 74, 74);
            const maxSpecLines = Math.max(1, Math.min(ultraDense ? 2 : (rowsPerPage <= 3 ? 7 : 4), Math.floor((ry + rowH - 2.0 - ty) / CCAT_INFO_LINE_MM.rowSpec) + 1));
            const spLines = pdf.splitTextToSize(pdfSafeText(specText), infoColW).slice(0, maxSpecLines);
            pdf.text(spLines, ix, ty);
          }

          // Columna derecha formal (Precio sobre blanco, separado por línea gris neutra, sin relleno de color)
          if (priceColW > 0 && Number(it.priceNum) > 0) {
            const px = cx + cardW - priceColW;
            pdf.setDrawColor(217, 217, 217);
            pdf.setLineWidth(0.25);
            pdf.line(px, ry + imgMargin, px, ry + rowH - imgMargin);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(priceFs);
            pdf.setTextColor(17, 17, 17);
            const pLines = ultraDense
              ? [fitPdfSingleLine(formatItemPrice(it), Math.max(6, priceColW - 2.2))]
              : pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), priceColW - 4).slice(0, 3);
            const startPy = ry + (rowH / 2) - ((pLines.length - 1) * (CCAT_INFO_LINE_MM.rowPrice / 2)) + 1.0;
            pdf.text(pLines, px + priceColW / 2, startPy, { align: 'center' });
          }
        }
        cursorY += rowH + rowGap;
      }
    } else {
      // Plantilla 3: Lookbook Editorial (cols (1..3) × rowsPerPage (1..10) filas alternadas, fondo blanco puro)
      const gap = rowGap;
      const cardW = (contentW - gap * (cols - 1)) / cols;
      const imgW = cardW * Math.max(0.25, Math.min(0.62, 0.45 * Math.max(1, photoK)));
      const infoW = cardW - imgW;
      const titleFs = CCAT_INFO_FONT_PT.rowTitle;
      const priceFs = CCAT_INFO_FONT_PT.rowPrice;
      const specFs = CCAT_INFO_FONT_PT.rowSpec;
      const edPad = ultraDense ? 1.4 : 2.5;

      for (let i = 0; i < items.length; i += cols) {
        if (cursorY + rowH > maxY + 0.5) startNewCatalogPage();
        const rowIndex = Math.floor(i / cols);
        const isOdd = (rowIndex % 2 === 1);
        for (let c = 0; c < cols && (i + c) < items.length; c++) {
          const it = items[i + c];
          const cx = margin + c * (cardW + gap);
          const ry = cursorY;
          const imgX = isOdd ? (cx + infoW) : cx;
          const infoX = isOdd ? cx : (cx + imgW);
          const sepX = isOdd ? (cx + infoW) : (cx + imgW);
          const pairs = collectItemSpecPairs(it).slice(0, ultraDense ? 2 : (cols > 1 ? 4 : 6));

          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(217, 217, 217);
          pdf.setLineWidth(0.28);
          pdf.roundedRect(cx, ry, cardW, rowH, ultraDense ? 1.2 : 2.0, ultraDense ? 1.2 : 2.0, 'FD');

          pdf.setDrawColor(232, 232, 232);
          pdf.setLineWidth(0.22);
          pdf.line(sepX, ry, sepX, ry + rowH);

          drawScaledPhoto(imgMap[it.id], imgX + edPad, ry + edPad, Math.max(3, imgW - edPad * 2), Math.max(3, rowH - edPad * 2));

          let ty = ry + Math.max(CCAT_INFO_LINE_MM.rowTitle + 0.6, Math.min(ultraDense ? 5.0 : 7.5, rowH * (ultraDense ? 0.28 : 0.22)));
          const tx = infoX + (ultraDense ? 1.8 : (cols > 1 ? 3.0 : 4.5));
          const tw = Math.max(8, infoW - (ultraDense ? 3.6 : (cols > 1 ? 6.0 : 9.0)));
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(titleFs);
          pdf.setTextColor(17, 17, 17);
          if (ultraDense) {
            pdf.text(fitPdfSingleLine(it.name, tw), tx, ty);
            ty += CCAT_INFO_LINE_MM.rowTitle + 0.5;
          } else {
            const nm = pdf.splitTextToSize(pdfSafeText(it.name), tw).slice(0, 2);
            pdf.text(nm, tx, ty);
            ty += nm.length * CCAT_INFO_LINE_MM.rowTitle + 0.8;
          }

          if (f.precio && Number(it.priceNum) > 0 && ty <= ry + rowH - (ultraDense ? 1.4 : 2.4)) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(priceFs);
            pdf.setTextColor(17, 17, 17);
            if (ultraDense) {
              pdf.text(fitPdfSingleLine(formatItemPrice(it), tw), tx, ty);
              ty += CCAT_INFO_LINE_MM.rowPrice + 0.5;
            } else {
              const pLines = pdf.splitTextToSize(pdfSafeText(formatItemPrice(it)), tw).slice(0, 2);
              pdf.text(pLines, tx, ty);
              ty += pLines.length * CCAT_INFO_LINE_MM.rowPrice + 1.0;
            }
          }

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(specFs);
          pdf.setTextColor(74, 74, 74);
          if (cols > 1 || ultraDense) {
            for (let s = 0; s < pairs.length && ty <= ry + rowH - (ultraDense ? 1.2 : 2.2); s++) {
              pdf.text(fitPdfSingleLine(pairs[s][0] + ': ' + pairs[s][1], tw), tx, ty);
              ty += CCAT_INFO_LINE_MM.rowSpec;
            }
          } else {
            const colW2 = (tw - 3) / 2;
            for (let s = 0; s < pairs.length; s += 2) {
              if (ty > ry + rowH - 2.6) break;
              const leftStr = fitPdfSingleLine(pairs[s][0] + ': ' + pairs[s][1], colW2);
              pdf.text(leftStr, tx, ty);
              if (pairs[s + 1]) {
                const rightStr = fitPdfSingleLine(pairs[s + 1][0] + ': ' + pairs[s + 1][1], colW2);
                pdf.text(rightStr, tx + colW2 + 3, ty);
              }
              ty += 3.2;
            }
          }
        }
        cursorY += rowH + rowGap;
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
      templateLayouts: sanitizeTemplateLayoutsMap(state.templateLayouts),
      photoScalePct: state.photoScalePct,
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
      const savedTplId = normalizeTemplateId(state.templateId);
      const savedSpec = getTemplateLayoutSpec(savedTplId);
      if (parsedPayload.ly && typeof parsedPayload.ly === 'object') {
        setTemplateLayoutDim(savedTplId, parsedPayload.ly.c, parsedPayload.ly.r);
      } else {
        setTemplateLayoutDim(savedTplId, savedSpec.defaultCols, savedSpec.defaultRows);
      }
      state.photoScalePct = clampPhotoScalePct(parsedPayload.ps !== undefined ? parsedPayload.ps : PHOTO_SCALE_DEFAULT);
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
      state.templateLayouts = prevSnapshot.templateLayouts;
      state.photoScalePct = prevSnapshot.photoScalePct;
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


  let _ccatScopeSyncing = false;
  function render() {
    if (!_mountedRoot) return;
    if (!_ccatScopeSyncing && _ctx && typeof _ctx.getAdvisorStoreScopeInfo === 'function') {
      const liveScope = _ctx.getAdvisorStoreScopeInfo();
      const liveSig = liveScope ? String(liveScope.sig || '') : '';
      if (liveSig !== String(state.scopeSig || '')) {
        _ccatScopeSyncing = true;
        try {
          state.scopeSig = liveSig;
          if (typeof _ctx.getCatalogBuilderItems === 'function') {
            state.allItems = normalizeBuilderItems(_ctx.getCatalogBuilderItems());
          }
        } finally {
          _ccatScopeSyncing = false;
        }
      }
    }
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

  let _ccatSearchRerenderTimer = null;
  function scheduleDebouncedCatalogInputRerender(focusId, isImmediate, delayMs) {
    if (_ccatSearchRerenderTimer) {
      clearTimeout(_ccatSearchRerenderTimer);
      _ccatSearchRerenderTimer = null;
    }
    if (isImmediate) {
      rerenderPreservingInput(focusId);
      return;
    }
    _ccatSearchRerenderTimer = setTimeout(function () {
      _ccatSearchRerenderTimer = null;
      rerenderPreservingInput(focusId);
    }, Number(delayMs) > 0 ? Number(delayMs) : 85);
  }

  let _ccatSavePrefsTimer = null;
  function scheduleSavePrefsDebounced() {
    if (_ccatSavePrefsTimer) clearTimeout(_ccatSavePrefsTimer);
    _ccatSavePrefsTimer = setTimeout(function () {
      _ccatSavePrefsTimer = null;
      savePrefs();
    }, 150);
  }

  let _ccatZoomCtrl = null;
  function bindCatalogFreeZoomIfOpen() {
    if (!state.zoomModal || !_mountedRoot || typeof _mountedRoot.querySelector !== 'function') return;
    if (!_ccatZoomCtrl && typeof window !== 'undefined' && window.CreataImg && typeof window.CreataImg.createFreeZoomController === 'function') {
      _ccatZoomCtrl = window.CreataImg.createFreeZoomController({
        getStage: function () { return _mountedRoot ? _mountedRoot.querySelector('#ccatZoomStage') : null; },
        getImg: function () { return _mountedRoot ? _mountedRoot.querySelector('#ccatZoomImg') : null; },
        minScale: 1,
        maxScale: 4
      });
    }
    if (_ccatZoomCtrl) {
      _ccatZoomCtrl.bindOnce();
      _ccatZoomCtrl.reset();
    }
  }

  // Tamaño de foto en tiempo real (evento input): refresca SOLO las miniaturas de hoja sin re-render completo
  let _ccatPhotoScaleRaf = 0;
  function refreshTemplatePhotoScaleLive() {
    if (!_mountedRoot || typeof _mountedRoot.querySelector !== 'function') return;
    const pct = clampPhotoScalePct(state.photoScalePct);
    const valEl = _mountedRoot.querySelector('#ccatPhotoScaleValue');
    if (valEl) valEl.textContent = pct + '%';
    const rangeEl = _mountedRoot.querySelector('#ccatPhotoScaleRange');
    if (rangeEl && String(rangeEl.value) !== String(pct)) rangeEl.value = String(pct);
    if (typeof _mountedRoot.querySelectorAll !== 'function') return;
    const stages = _mountedRoot.querySelectorAll('[data-tpl-ref]');
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      const sheetEl = stage && stage.lastElementChild;
      if (!sheetEl || sheetEl.classList && sheetEl.classList.contains('ccat-tpl-ref-zoom')) continue;
      const tplId = stage.getAttribute('data-tpl-ref');
      try {
        sheetEl.outerHTML = renderTemplateVisualReferenceHtml(tplId, _ccatLastTplPreviewItems, false);
      } catch (eOut) {}
    }
  }

  function setPhotoScaleLive(val, persistNow) {
    state.photoScalePct = clampPhotoScalePct(val);
    const schedule = (typeof requestAnimationFrame === 'function')
      ? requestAnimationFrame
      : function (fn) { return setTimeout(fn, 16); };
    if (!_ccatPhotoScaleRaf) {
      _ccatPhotoScaleRaf = schedule(function () {
        _ccatPhotoScaleRaf = 0;
        refreshTemplatePhotoScaleLive();
      });
    }
    if (persistNow) savePrefs();
    else scheduleSavePrefsDebounced();
  }

  function bindEvents() {
    if (!_mountedRoot) return;
    bindCatalogFreeZoomIfOpen();

    // Inputs de texto y selectores unificados
    if (_mountedRoot.querySelector) {
      const freeInp = _mountedRoot.querySelector('#ccatFreeSearchInput');
      if (freeInp && freeInp.addEventListener) {
        freeInp.addEventListener('input', function (ev) {
          state.liveSearchDraft = ev.target.value || '';
          scheduleDebouncedCatalogInputRerender('ccatFreeSearchInput', !state.liveSearchDraft.trim());
        });
        freeInp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            if (_ccatSearchRerenderTimer) {
              clearTimeout(_ccatSearchRerenderTimer);
              _ccatSearchRerenderTimer = null;
            }
            const val = String(state.liveSearchDraft || '').trim();
            if (val && state.searchTerms.indexOf(val) === -1) state.searchTerms.push(val);
            state.liveSearchDraft = '';
            rerenderPreservingInput('ccatFreeSearchInput');
          }
        });
      }

      bindInputPreserveFocus('ccatDescSearchInput', function (val) {
        state.descQuery = val || '';
        scheduleDebouncedCatalogInputRerender('ccatDescSearchInput', !state.descQuery.trim());
      });
      bindInputPreserveFocus('ccatDocNameInput', function (val) {
        state.docName = val;
        scheduleSavePrefsDebounced();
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
        scheduleSavePrefsDebounced();
        scheduleDebouncedCatalogInputRerender('ccatDiscountPctInput', false, 150);
      });
      bindInputPreserveFocus('ccatReplyDraftText', function (val) {
        if (state.replyModal) state.replyModal.draftMessage = val || '';
      });

      bindInputPreserveFocus('ccatSimEditorSearchInput', function (val) {
        if (state.similarEditorModal) {
          state.similarEditorModal.query = val || '';
          scheduleDebouncedCatalogInputRerender('ccatSimEditorSearchInput', !state.similarEditorModal.query.trim());
        }
      });

      const photoRange = _mountedRoot.querySelector('#ccatPhotoScaleRange');
      if (photoRange && photoRange.addEventListener) {
        photoRange.addEventListener('input', function (ev) { setPhotoScaleLive(ev.target.value, false); });
        photoRange.addEventListener('change', function (ev) { setPhotoScaleLive(ev.target.value, true); });
      }

      const keepCliChk = _mountedRoot.querySelector('#ccatKeepClientItemsChk');
      if (keepCliChk && keepCliChk.addEventListener) {
        keepCliChk.addEventListener('change', function (ev) {
          state.keepClientItemsInReply = !!ev.target.checked;
          syncActiveCatalogDraft();
          render();
        });
      }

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
          if (state.priceFormat !== 'descuento') {
            state.discountPct = 0;
          } else if (!state.discountPct) {
            state.discountPct = Math.min(10, getActiveMaxDiscountPct());
          }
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
      const tplColsSel = _mountedRoot.querySelector('#ccatTplColsSelect');
      if (tplColsSel && tplColsSel.addEventListener) {
        tplColsSel.addEventListener('change', function (ev) {
          if (state.templateLayoutModal) {
            const next = sanitizeTemplateLayoutEntry(state.templateLayoutModal.tplId, {
              cols: ev.target.value,
              rows: state.templateLayoutModal.rows
            });
            state.templateLayoutModal.cols = next.cols;
            return;
          }
          setTemplateLayoutDim(state.templateId, ev.target.value, undefined);
          syncActiveCatalogDraft();
          savePrefs();
          render();
        });
      }
      const tplRowsSel = _mountedRoot.querySelector('#ccatTplRowsSelect');
      if (tplRowsSel && tplRowsSel.addEventListener) {
        tplRowsSel.addEventListener('change', function (ev) {
          if (state.templateLayoutModal) {
            const next = sanitizeTemplateLayoutEntry(state.templateLayoutModal.tplId, {
              cols: state.templateLayoutModal.cols,
              rows: ev.target.value
            });
            state.templateLayoutModal.rows = next.rows;
            return;
          }
          setTemplateLayoutDim(state.templateId, undefined, ev.target.value);
          syncActiveCatalogDraft();
          savePrefs();
          render();
        });
      }
    }

    if (_mountedRoot.querySelectorAll) {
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
          if (!k) return;
          const isChecked = !!ev.target.checked;
          state.linkOpts[k] = isChecked;
          if (k === 'showSimilar') {
            if (isChecked) {
              state.similarCount = 0;
              state.similarPromptOpen = true;
            } else {
              state.similarCount = 0;
              state.similarPromptOpen = false;
            }
          }
          savePrefs();
          render();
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
    const it = getCatalogItemBySkuFast(sku);
    if (!it) return;
    state.zoomModal = {
      sku: it.sku,
      scale: 1,
      img: it.image,
      title: it.name,
      sub: [formatUniversalCategory(it), formatUniversalMeasures(it), formatUniversalAcabados(it)].filter(Boolean).join(' · '),
      price: state.fields.precio ? formatItemPrice(it) : ''
    };
    if (_ctx && typeof _ctx.onBackStatePush === 'function') _ctx.onBackStatePush('ccat_zoom');
    render();
  }

  function resetAllCatalogFormForNew() {
    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.clientSelectedItems = [];
    state.keepClientItemsInReply = true;
    state.clientItemsModalOpen = false;
    state.partidasMeta = {};
    state.customSimilarsBySku = {};
    state.linkOpts.showSimilar = false;
    state.similarCount = 0;
    state.similarPromptOpen = false;
    state.similarEditorModal = null;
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
    syncActiveCatalogDraft();
  }

  function applyPayloadToBuilder(payload, fallbackEntry) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    const entry = fallbackEntry || {};
    const cid = String(p.cid || entry.id || '').trim();
    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.customSimilarsBySku = {};
    state.editingCatalogId = cid;
    state.replyingToEntry = null;
    state.deliveryMode = 'url';
    state.clientTitle = String(p.ct || entry.cliente || '').trim();
    state.clientNote = String(p.cn || '').trim();
    state.clientMode = state.clientTitle ? 'search' : 'none';
    state.docName = resolveActiveCatalogDocName();
    if (p.tp) state.templateId = normalizeTemplateId(p.tp);
    if (p.ly && typeof p.ly === 'object') {
      setTemplateLayoutDim(state.templateId, p.ly.c, p.ly.r);
    }
    if (p.ps !== undefined) state.photoScalePct = clampPhotoScalePct(p.ps);
    if (p.sm) state.sortMode = p.sm;
    if (p.pf) state.priceFormat = p.pf;
    if (p.dp !== undefined) state.discountPct = Math.min(getActiveMaxDiscountPct(), Math.max(0, Number(p.dp) || 0));
    if (p.qm) state.qtyMode = p.qm;
    state.includeIntroLogoPages = false;
    if (Array.isArray(p.f)) {
      FIELD_OPTIONS.forEach(function (fo) { state.fields[fo.key] = p.f.indexOf(fo.key) !== -1; });
    }
    if (Array.isArray(p.lo)) {
      LINK_OPTION_META.forEach(function (lo) { state.linkOpts[lo.key] = p.lo.indexOf(lo.key) !== -1; });
      if (p.lo.indexOf('requestEqual') !== -1) state.linkOpts.requestSimilar = true;
    }
    state.similarCount = Math.max(0, Math.min(4, Number(p.sc) || 0));
    if (state.linkOpts.showSimilar && state.similarCount === 0) state.similarCount = 3;
    if (!state.linkOpts.showSimilar) state.similarCount = 0;
    if (p.smMap && typeof p.smMap === 'object') {
      Object.keys(p.smMap).forEach(function (baseSk) {
        const arr = p.smMap[baseSk];
        if (Array.isArray(arr) && arr.length) {
          state.customSimilarsBySku[String(baseSk).toUpperCase()] = arr.map(function (r) {
            return Array.isArray(r) ? String(r[0] || '').toUpperCase() : String((r && r.sku) || '').toUpperCase();
          }).filter(Boolean);
        }
      });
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
          state.selectedIds[it.id] = true;
          state.partidasMeta[it.id] = { qty: skuQtyNote[sk].qty, note: skuQtyNote[sk].note, source: 'catalogo' };
        }
      });
    }
    state.histModal = null;
    state.replyModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    syncActiveCatalogDraft();
    showModuleToast('✏️ Editando URL ' + (cid || '') + ' (' + getIncludedItems().length + ' seleccionados)');
    render();
  }

  function loadReplyIntoBuilder(entry, extraSkus) {
    if (!entry) return;
    const parsed = parseCatalogClientReply(entry.respuesta || '');
    const clientItems = (parsed.likedItems || []).map(function (li) {
      return {
        sku: String(li.sku || '').trim().toUpperCase(),
        qty: Math.max(1, Number(li.qty) || 1),
        name: String(li.name || '').trim()
      };
    }).filter(function (x) { return Boolean(x.sku); });

    const newAdvisorSkus = {};
    (extraSkus || []).forEach(function (skRaw) {
      const sk = String(skRaw || '').trim().toUpperCase();
      if (sk) newAdvisorSkus[sk] = true;
    });

    resetAllFiltersForPicks();
    state.selectedIds = {};
    state.pickedSkus = {};
    state.partidasMeta = {};
    // Guardar los productos ya elegidos por el cliente en un botón separado para no mezclarlos con los nuevos del asesor
    state.clientSelectedItems = clientItems;
    state.keepClientItemsInReply = true;
    state.clientItemsModalOpen = false;
    state.editingCatalogId = '';
    state.replyingToEntry = entry;
    state.deliveryMode = 'url';
    const cliName = parsed.clientName || entry.cliente || '';
    state.clientTitle = cliName;
    state.clientMode = cliName ? 'search' : 'none';
    state.docName = resolveActiveCatalogDocName();

    state.allItems.forEach(function (it) {
      const sk = String(it.sku || '').toUpperCase();
      if (newAdvisorSkus[sk]) {
        state.selectedIds[it.id] = true;
        state.partidasMeta[it.id] = { qty: 1, note: '', source: 'catalogo' };
      }
    });

    state.replyModal = null;
    state.histModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    syncActiveCatalogDraft();
    showModuleToast(
      clientItems.length
        ? ('💬 ' + clientItems.length + ' producto(s) del cliente guardados en botón aparte · Selecciona los nuevos a enviar')
        : '💬 Selecciona los productos similares para contestar al cliente'
    );
    render();
  }

  function resolveTrackingGroupKeyFromHint(list, hintRaw) {
    const hint = String(hintRaw || '').trim();
    if (!hint) return '';
    const groups = groupCatalogHistoryByClient(list || []);
    const direct = groups.find(function (g) { return g.key === hint; });
    if (direct) return direct.key;
    const byId = groups.find(function (g) {
      return g.entries.some(function (e) { return e.entry && e.entry.id === hint; });
    });
    if (byId) return byId.key;
    const normHint = normPlain(hint);
    const byClient = groups.find(function (g) { return normPlain(g.clientLabel) === normHint; });
    return byClient ? byClient.key : '';
  }

  function openCatalogHistoryModal(groupHintOpt) {
    const initialList = mergeCatalogHistory(state.catReplies || []);
    const initialGroupKey = resolveTrackingGroupKeyFromHint(initialList, groupHintOpt);
    state.histModal = {
      history: initialList,
      selectedGroupKey: initialGroupKey
    };
    markRepliesSeen(initialList);
    render();
    if (_ctx && typeof _ctx.catalogApi === 'function') {
      _ctx.catalogApi('list', { mine: true }).then(function (res) {
        if (!state.histModal) return;
        if (!res || !res.ok) {
          reportCatalogError('CATALOGO_HIST_LIST_ERROR', (res && res.error) || 'No se pudo cargar seguimiento de PDF');
          return;
        }
        const merged = mergeCatalogHistory(res.items);
        state.catReplies = merged;
        state.histModal.history = merged;
        if (groupHintOpt && !state.histModal.selectedGroupKey) {
          state.histModal.selectedGroupKey = resolveTrackingGroupKeyFromHint(merged, groupHintOpt);
        }
        markRepliesSeen(merged);
        render();
      }).catch(function (err) {
        reportCatalogError('CATALOGO_HIST_LIST_EXCEPTION', (err && err.message) || String(err));
      });
    }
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
      syncActiveCatalogDraft();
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
    if (act === 'new-draft') {
      createNewCatalogDraft(true);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'switch-draft') {
      const did = el.getAttribute('data-draft-id') || '';
      switchCatalogDraft(did);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'close-draft') {
      const did = el.getAttribute('data-draft-id') || '';
      closeCatalogDraft(did);
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      return;
    }
    if (act === 'open-client-items-modal') {
      state.clientItemsModalOpen = true;
      render();
      return;
    }
    if (act === 'close-client-items-modal') {
      state.clientItemsModalOpen = false;
      render();
      return;
    }
    if (act === 'remove-client-saved-item') {
      const idx = Number(el.getAttribute('data-idx'));
      if (Array.isArray(state.clientSelectedItems) && idx >= 0 && idx < state.clientSelectedItems.length) {
        state.clientSelectedItems.splice(idx, 1);
        syncActiveCatalogDraft();
      }
      render();
      return;
    }
    if (act === 'set-similar-count') {
      const cnt = Math.max(1, Math.min(4, Number(el.getAttribute('data-count')) || 1));
      state.similarCount = cnt;
      state.linkOpts.showSimilar = true;
      state.similarPromptOpen = false;
      Object.keys(state.customSimilarsBySku || {}).forEach(function (k) {
        if (Array.isArray(state.customSimilarsBySku[k]) && state.customSimilarsBySku[k].length > cnt) {
          state.customSimilarsBySku[k] = state.customSimilarsBySku[k].slice(0, cnt);
        }
      });
      savePrefs();
      showModuleToast('✓ Se mostrarán ' + cnt + ' producto(s) similar(es) · Puedes editarlos en cada producto');
      render();
      return;
    }
    if (act === 'open-item-similars') {
      const sk = String(el.getAttribute('data-sku') || '').trim().toUpperCase();
      if (sk) {
        state.similarEditorModal = { sku: sk, query: '' };
        render();
      }
      return;
    }
    if (act === 'close-sim-editor') {
      state.similarEditorModal = null;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'reset-item-similars') {
      const sk = String(el.getAttribute('data-sku') || '').trim().toUpperCase();
      if (sk && state.customSimilarsBySku) {
        delete state.customSimilarsBySku[sk];
        syncActiveCatalogDraft();
      }
      render();
      return;
    }
    if (act === 'toggle-item-similar-pick') {
      const baseSk = String(el.getAttribute('data-base') || '').trim().toUpperCase();
      const simSk = String(el.getAttribute('data-sim') || '').trim().toUpperCase();
      if (!baseSk || !simSk || baseSk === simSk) return;
      const maxCnt = Math.max(1, Math.min(4, Number(state.similarCount) || 1));
      const existing = Array.isArray(state.customSimilarsBySku[baseSk])
        ? state.customSimilarsBySku[baseSk].slice()
        : getEffectiveSimilarItemsForSku(baseSk, maxCnt).map(function (x) { return String(x.sku).toUpperCase(); });
      const pos = existing.indexOf(simSk);
      if (pos >= 0) {
        existing.splice(pos, 1);
      } else if (maxCnt === 1) {
        existing.splice(0, existing.length, simSk);
      } else if (existing.length < maxCnt) {
        existing.push(simSk);
      } else {
        showModuleToast('Máximo ' + maxCnt + ' similares (quita uno con ✕ para cambiarlo)');
        return;
      }
      state.customSimilarsBySku[baseSk] = existing;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'cancel-edit-url') {
      state.editingCatalogId = '';
      syncActiveCatalogDraft();
      showModuleToast('Modo edición cerrado · se generará un catálogo nuevo');
      render();
      return;
    }
    if (act === 'cancel-reply-mode') {
      state.replyingToEntry = null;
      state.clientSelectedItems = [];
      state.clientItemsModalOpen = false;
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'toggle-filters-drawer') {
      state.filtersExpanded = !state.filtersExpanded;
      render();
      return;
    }
    if (act === 'toggle-stock-scope') {
      state.availabilityFilter = (state.availabilityFilter === 'mine') ? 'all' : 'mine';
      _liveRenderLimit = getCatalogGridPageSize();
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
      state.availabilityFilter = getDefaultCatalogAvailabilityFilter();
      state.minStockQty = 1;
      state.activeMainCat = 'ALL';
      state.selectedSubs = [];
      state.descQuery = '';
      state.selectedDescTraits = [];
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
        state.fields[f.key] = (f.key === 'precio');
      });
      savePrefs();
      render();
      return;
    }
    if (act === 'set-template') {
      const tpl = normalizeTemplateId(el.getAttribute('data-tpl'));
      state.templateId = tpl;
      const curLay = getActiveTemplateLayout(tpl);
      state.templateLayoutModal = { tplId: tpl, cols: curLay.cols, rows: curLay.rows };
      syncActiveCatalogDraft();
      savePrefs();
      render();
      return;
    }
    if (act === 'reset-photo-scale') {
      setPhotoScaleLive(PHOTO_SCALE_DEFAULT, true);
      return;
    }
    if (act === 'modular-grouping-soon') {
      showComingSoonAlert();
      return;
    }
    if (act === 'generate-pdf-all-keys') {
      // Botón exclusivo de Kevin (sesión real): PDF considerando todas las claves del sistema (Próximamente)
      if (!isKevinOwnerCatalogSession()) return;
      showComingSoonAlert();
      return;
    }
    if (act === 'preview-template-ref') {
      state.templatePreviewId = normalizeTemplateId(el.getAttribute('data-tpl'));
      render();
      return;
    }
    if (act === 'close-tpl-preview') {
      state.templatePreviewId = '';
      render();
      return;
    }
    if (act === 'choose-previewed-tpl') {
      const tpl = normalizeTemplateId(el.getAttribute('data-tpl') || state.templateId);
      state.templateId = tpl;
      state.templatePreviewId = '';
      const curLay = getActiveTemplateLayout(tpl);
      state.templateLayoutModal = { tplId: tpl, cols: curLay.cols, rows: curLay.rows };
      syncActiveCatalogDraft();
      savePrefs();
      render();
      return;
    }
    if (act === 'apply-tpl-layout-modal') {
      const m = state.templateLayoutModal;
      if (m) {
        const colsEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatTplColsSelect') : null;
        const rowsEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatTplRowsSelect') : null;
        const chosenCols = (colsEl && colsEl.value !== '') ? colsEl.value : m.cols;
        const chosenRows = (rowsEl && rowsEl.value !== '') ? rowsEl.value : m.rows;
        const targetTpl = normalizeTemplateId(m.tplId);
        state.templateId = targetTpl;
        setTemplateLayoutDim(targetTpl, chosenCols, chosenRows);
        state.templateLayoutModal = null;
        syncActiveCatalogDraft();
        savePrefs();
      }
      render();
      return;
    }
    if (act === 'close-tpl-layout-modal') {
      state.templateLayoutModal = null;
      render();
      return;
    }
    if (act === 'include-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        state.selectedIds[matched[i].id] = true;
      }
      syncActiveCatalogDraft();
      showModuleToast('✓ ' + matched.length + ' productos seleccionados');
      render();
      return;
    }
    if (act === 'exclude-all') {
      // Quita ÚNICAMENTE las partidas seleccionadas en el panel de categorías; NO borra las seleccionadas en la aplicación (pickedSkus)
      state.selectedIds = {};
      syncActiveCatalogDraft();
      const keptAppCount = Object.keys(state.pickedSkus || {}).filter(function (k) { return !!state.pickedSkus[k]; }).length;
      showModuleToast(keptAppCount > 0 ? ('Partidas de categorías quitadas · Se conservan ' + keptAppCount + ' de la aplicación') : 'Partidas de categorías quitadas');
      render();
      return;
    }
    if (act === 'toggle-item') {
      const id = el.getAttribute('data-id');
      if (!id) return;
      const found = getCatalogItemByIdFast(id);
      const skuU = found ? String(found.sku || '').toUpperCase() : String(id).toUpperCase();
      let nowSelected = false;
      if (state.selectedIds[id] || state.pickedSkus[skuU]) {
        delete state.selectedIds[id];
        delete state.pickedSkus[skuU];
        nowSelected = false;
      } else {
        state.selectedIds[id] = true;
        nowSelected = true;
      }
      syncActiveCatalogDraft();
      // Ronda 11 (M1): actualizar solo la tarjeta y contadores en el DOM sin reemplazar todo _mountedRoot.innerHTML
      if (el && el.classList && _mountedRoot && typeof _mountedRoot.querySelector === 'function') {
        const secTitle = _mountedRoot.querySelector('#ccatSec1Title');
        const bottomCnt = _mountedRoot.querySelector('#ccatBottomSummaryCount');
        const genBtn = _mountedRoot.querySelector('#ccatGenerateCatalogBtn');
        if (secTitle || bottomCnt || genBtn) {
          el.classList.toggle('is-included', nowSelected);
          el.classList.toggle('is-excluded', !nowSelected);
          const chk = el.querySelector ? el.querySelector('.ccat-photo-check') : null;
          if (chk) chk.textContent = nowSelected ? '✓' : '+';
          const incNow = getIncludedItems();
          const totalPieces = incNow.reduce(function (acc, x) { return acc + (Number(x.quoteQty) || 1); }, 0);
          if (secTitle) {
            const mCnt = Number(secTitle.getAttribute('data-matched')) || 0;
            const iCnt = Object.keys(state.pickedSkus).length;
            secTitle.setAttribute('data-inv', String(iCnt));
            secTitle.textContent = 'Filtros unificados y selección de productos (' + incNow.length + ' seleccionados · ' + mCnt + ' resultados' + (iCnt ? (' · ' + iCnt + ' de Inventario') : '') + ')';
          }
          if (bottomCnt) {
            bottomCnt.textContent = incNow.length + ' seleccionados' + (totalPieces !== incNow.length ? (' (' + totalPieces + ' pzas)') : '');
          }
          if (genBtn) {
            genBtn.textContent = state.editingCatalogId
              ? ('Guardar URL ' + state.editingCatalogId + ' (' + incNow.length + ') →')
              : ('Generar Catálogo (' + incNow.length + ') →');
          }
          const activeTabSpan = _mountedRoot.querySelector('.ccat-draft-tab.is-active > span');
          if (activeTabSpan) {
            const actDraft = (state.drafts || []).find(function (d) { return d && d.id === state.activeDraftId; });
            const baseTitle = actDraft ? (actDraft.clientTitle ? (actDraft.label + ' · ' + actDraft.clientTitle) : actDraft.label) : 'Plantilla';
            activeTabSpan.textContent = baseTitle + (incNow.length ? (' (' + incNow.length + ')') : '');
          }
          return;
        }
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
      if (state.deliveryMode === 'url' && state.linkOpts.showSimilar && !(state.similarCount >= 1)) {
        showModuleToast('Elige cuántos productos similares mostrar (1, 2, 3 o 4)');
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
          docName: prev.nombre || resolveActiveCatalogDocName(),
          clientTitle: prev.cliente || state.clientTitle,
          count: prev.productos || getIncludedItems().length,
          templateLabel: prev.plantilla || ((TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(state.templateId); }) || {}).short || ''),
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
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'cli-search') { searchCatalogClients(); return; }
    if (act === 'cli-create') { createCatalogClient(); return; }
    if (act === 'cli-pick') {
      const c = (state.clientResults || [])[Number(el.getAttribute('data-idx'))];
      if (c) { applyChosenClient(c); syncActiveCatalogDraft(); render(); }
      return;
    }
    if (act === 'cli-clear') {
      state.clientTitle = ''; state.clientPhone = ''; state.clientNote = '';
      syncActiveCatalogDraft();
      render();
      return;
    }
    if (act === 'open-hist') {
      openCatalogHistoryModal('');
      return;
    }
    if (act === 'hist-open-group' && state.histModal) {
      state.histModal.selectedGroupKey = el.getAttribute('data-group-key') || '';
      render();
      return;
    }
    if (act === 'hist-back-groups' && state.histModal) {
      state.histModal.selectedGroupKey = '';
      render();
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
    if (act === 'result-open-url') {
      const rm = state.resultModal;
      if (!rm) return;
      openCatalogViewer({
        kind: 'link',
        catalogId: rm.id || state.catalogId || '',
        url: rm.currentUrl || '',
        title: rm.docName || buildCatalogLinkDisplayName(),
        payloadObj: rm.payloadObj || null
      });
      return;
    }
    if (act === 'hist-open-url') {
      const cid = el.getAttribute('data-id') || '';
      const rows = (state.histModal && Array.isArray(state.histModal.rows)) ? state.histModal.rows : readLocalCatalogHistory();
      const found = rows.find(function (x) { return x && x.id === cid; })
        || readLocalCatalogHistory().find(function (x) { return x && x.id === cid; });
      openCatalogViewer({
        kind: 'link',
        catalogId: (found && found.id) || cid,
        url: (found && found.url) || '',
        title: (found && (found.nombre || found.id)) || cid,
        payloadObj: (found && found.payload) || null
      });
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
      const docLbl = (state.resultModal && state.resultModal.docName) || buildCatalogPdfFileBase();
      const msg = '*' + docLbl + '* (' + getIncludedItems().length + ' productos).';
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
    if (act === 'retry-register-catalog') {
      openResultModalForNewCatalog(true);
      render();
      return;
    }
    if (act === 'open-zoom') {
      openZoomForSku(el.getAttribute('data-sku'));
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
      state.templateLayoutModal = null;
      render();
      return;
    }
  }

  function resetAllFiltersForPicks() {
    state.searchTerms = [];
    state.liveSearchDraft = '';
    state.fabricQuery = '';
    state.selectedFabrics = [];
    state.woodToneQuery = '';
    state.selectedWoodsAndTones = [];
    state.availabilityFilter = getInheritedCatalogAvailabilityFilterForPicks();
    state.minStockQty = 1;
    state.activeMainCat = 'ALL';
    state.selectedSubs = [];
    state.descQuery = '';
    state.selectedDescTraits = [];
    state.excludedIds = {};
  }

  let _mcpAssetsListener = null;

  const CreataCrearCatalogoModule = {
    mount: function (rootEl, ctx) {
      if (!rootEl) return;
      _mountedRoot = rootEl;
      _ctx = ctx || {};
      loadSavedPrefs();
      const initialScope = getAdvisorStoreScopeInfoSafe();
      state.scopeSig = initialScope ? String(initialScope.sig || '') : '';
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      initCatalogDraftsSystem();
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        if (_mcpAssetsListener && typeof window.removeEventListener === 'function') {
          window.removeEventListener('creata-mcp-assets-updated', _mcpAssetsListener);
        }
        _mcpAssetsListener = function () {
          if (!_mountedRoot || !_ctx || typeof _ctx.getCatalogBuilderItems !== 'function') return;
          try {
            const refreshed = _ctx.getCatalogBuilderItems();
            if (Array.isArray(refreshed) && refreshed.length > 0) {
              state.allItems = normalizeBuilderItems(refreshed);
              render();
            }
          } catch (eMcpCatRef) {}
        };
        window.addEventListener('creata-mcp-assets-updated', _mcpAssetsListener);
      }

      const picked = (typeof _ctx.consumeCatalogPicks === 'function') ? _ctx.consumeCatalogPicks() : [];
      if (picked && picked.length) {
        resetAllFiltersForPicks();
        picked.forEach(function (k) {
          const sk = String(k || '').trim().toUpperCase();
          if (sk) state.pickedSkus[sk] = true;
        });
        state.allItems.forEach(function (it) {
          const sk = String(it.sku).toUpperCase();
          if (state.pickedSkus[sk]) {
            const prev = state.partidasMeta[it.id] || { qty: 1, note: '' };
            state.partidasMeta[it.id] = { qty: prev.qty || 1, note: prev.note || '', source: 'inventario' };
          }
        });
        syncActiveCatalogDraft();
      } else {
        state.availabilityFilter = getDefaultCatalogAvailabilityFilter();
      }
      state.step = 'questions';
      state.histModal = null;
      state.replyModal = null;
      state.duplicateConfirmModal = null;
      state.resultModal = null;
      state.zoomModal = null;
      state.similarEditorModal = null;
      state.clientItemsModalOpen = false;
      state.templatePreviewId = '';
      state.templateLayoutModal = null;
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      refreshUnseenReplies();
      ensureJsPdfLoaded();
    },
    openTrackingModal: function (groupHintOpt) {
      if (!_mountedRoot) return;
      openCatalogHistoryModal(groupHintOpt || '');
    },
    loadExternalCatalogDraft: function (opts) {
      if (!opts || !_mountedRoot) return;
      if (opts.mode === 'tracking') {
        openCatalogHistoryModal(opts.groupKey || opts.catalogId || opts.clientName || '');
        return;
      }
      if (opts.mode === 'open_reply_modal' && opts.entry) {
        const entry = opts.entry;
        const parsed = parseCatalogClientReply(entry.respuesta || '');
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
      if (opts.mode === 'edit' && opts.catalogId) {
        editExistingCatalogById(opts.catalogId, opts.entry || { id: opts.catalogId, nombre: opts.docName || '', cliente: opts.clientName || '' });
        return;
      }
      if (opts.mode === 'reply') {
        loadReplyIntoBuilder(opts.entry || {
          id: opts.catalogId || '',
          nombre: opts.docName || '',
          cliente: opts.clientName || '',
          respuesta: opts.replyText || ''
        }, opts.extraSkus || []);
      }
    },
    unmount: function () {
      closeCatalogViewer();
      syncActiveCatalogDraft();
      if (_toastTimer) {
        clearTimeout(_toastTimer);
        _toastTimer = null;
      }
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
      if (!_mountedRoot || !_ctx) return;
      const liveScope = getAdvisorStoreScopeInfoSafe();
      state.scopeSig = liveScope ? String(liveScope.sig || '') : '';
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      render();
    },
    getBackDepthWeight: function () {
      if (!_mountedRoot) return isCatalogViewerOpen() ? 1 : 0;
      let w = 1;
      if (isCatalogViewerOpen()) w += 1;
      if (state.similarEditorModal || state.clientItemsModalOpen || state.replyModal || state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.templateLayoutModal) w += 1;
      if (state.histModal && state.histModal.selectedGroupKey) w += 1;
      return w;
    },
    handleBackAction: function () {
      if (isCatalogViewerOpen()) {
        closeCatalogViewer();
        return { handled: true };
      }
      if (!_mountedRoot) return { handled: false };
      if (state.similarEditorModal) {
        state.similarEditorModal = null;
        render();
        return { handled: true };
      }
      if (state.clientItemsModalOpen) {
        state.clientItemsModalOpen = false;
        render();
        return { handled: true };
      }
      if (state.replyModal) {
        state.replyModal = null;
        render();
        return { handled: true };
      }
      if (state.histModal && state.histModal.selectedGroupKey) {
        state.histModal.selectedGroupKey = '';
        render();
        return { handled: true };
      }
      if (state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.templateLayoutModal) {
        state.histModal = null;
        state.duplicateConfirmModal = null;
        state.resultModal = null;
        state.zoomModal = null;
        state.templatePreviewId = '';
        state.templateLayoutModal = null;
        render();
        return { handled: true };
      }
      syncActiveCatalogDraft();
      if (_ctx && typeof _ctx.onClose === 'function') {
        _ctx.onClose();
        return { handled: true, toast: 'Volviendo al inventario' };
      }
      return { handled: false };
    },
    buildShareUrl: function () {
      return buildShareableClientCatalogUrl();
    },
    buildSafeCatalogPreviewUrl: function (catalogIdOpt, rawUrlOpt) {
      return buildSafeCatalogPreviewUrl(catalogIdOpt, rawUrlOpt);
    },
    openCatalogViewer: function (opts) {
      return openCatalogViewer(opts);
    },
    closeCatalogViewer: function () {
      return closeCatalogViewer();
    },
    isCatalogViewerOpen: function () {
      return isCatalogViewerOpen();
    },
    buildPrintablePdfHtml: function () {
      return buildPrintablePdfHtmlDocument();
    },
    openSavedCatalogPdf: function (payloadObj, metaEntry, opts) {
      return generateSavedCatalogPdf(payloadObj, metaEntry, opts);
    },
    parseClientReply: function (txt) {
      return parseCatalogClientReply(txt);
    },
    setPhotoScalePct: function (pct) {
      state.photoScalePct = clampPhotoScalePct(pct);
      savePrefs();
      if (_mountedRoot) render();
      return state.photoScalePct;
    },
    resolveModularGroupPreviewSpec: function (itemsOpt) {
      return resolveModularGroupPreviewSpec(Array.isArray(itemsOpt) ? itemsOpt : state.allItems);
    },
    getStateSnapshot: function () {
      return {
        step: state.step,
        availabilityFilter: state.availabilityFilter,
        scopeSig: state.scopeSig,
        catalogViewerOpen: isCatalogViewerOpen(),
        deliveryMode: state.deliveryMode,
        templateId: normalizeTemplateId(state.templateId),
        templateLayout: getActiveTemplateLayout(),
        templateLayouts: sanitizeTemplateLayoutsMap(state.templateLayouts),
        templateLayoutModalOpen: Boolean(state.templateLayoutModal),
        photoScalePct: clampPhotoScalePct(state.photoScalePct),
        includeIntroLogoPages: false,
        docName: resolveActiveCatalogDocName(),
        draftsCount: Array.isArray(state.drafts) ? state.drafts.length : 0,
        activeDraftId: state.activeDraftId,
        showSimilar: Boolean(state.linkOpts && state.linkOpts.showSimilar),
        similarCount: Number(state.similarCount) || 0,
        clientSelectedCount: Array.isArray(state.clientSelectedItems) ? state.clientSelectedItems.length : 0,
        editingCatalogId: state.editingCatalogId,
        replyingMode: Boolean(state.replyingToEntry),
        matchedCount: getMatchedItems().length,
        includedCount: getIncludedItems().length,
        resultModalOpen: Boolean(state.resultModal),
        duplicateConfirmOpen: Boolean(state.duplicateConfirmModal),
        replyModalOpen: Boolean(state.replyModal),
        histModalOpen: Boolean(state.histModal)
      };
    }
  };

  if (typeof window !== 'undefined') {
    window.CreataCrearCatalogoModule = CreataCrearCatalogoModule;
  }
})();
