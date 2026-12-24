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
