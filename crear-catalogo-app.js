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

  // 4 Plantillas oficiales con descripción visual de referencia
  const TEMPLATE_OPTIONS = [
    {
      id: 'recuadro',
      num: '1',
      label: '1. Recuadro (3 columnas)',
      short: '1. Recuadro',
      desc: 'Cuadrícula comercial de 3 tarjetas por fila con foto grande, precio y celdas técnicas.'
    },
    {
      id: 'lista',
      num: '2',
      label: '2. Lista Ejecutiva (Dossier)',
      short: '2. Lista Ejecutiva',
      desc: 'Ficha horizontal ejecutiva con foto izquierda, tabla de acabados, muestra y bloque de precio.'
    },
    {
      id: 'editorial',
      num: '3',
      label: '3. Lookbook Editorial',
      short: '3. Lookbook Editorial',
      desc: 'Presentación de revista interiorista con pliegos alternados de gran formato.'
    },
    {
      id: 'tabla',
      num: '4',
      label: '4. Tabla Comparativa',
      short: '4. Tabla Comparativa',
      desc: 'Matriz ejecutiva compacta con miniatura, código, medidas, acabados, stock y precio.'
    }
  ];

  // Personalización completa de campos del sistema a mostrar en el catálogo
  const FIELD_OPTIONS = [
    { key: 'precio', label: 'Precio' },
    { key: 'sku', label: 'SKU / Código' },
    { key: 'categoria', label: 'Categoría principal' },
    { key: 'subcategoria', label: 'Subcategoría' },
    { key: 'modelo', label: 'Modelo' },
    { key: 'rawType', label: 'Tipo de mueble' },
    { key: 'variantLabel', label: 'Variante' },
    { key: 'medidas', label: 'Medidas' },
    { key: 'tela', label: 'Tela' },
    { key: 'colorTela', label: 'Color de tela' },
    { key: 'madera', label: 'Madera / Estructura' },
    { key: 'colorMadera', label: 'Color / Tono madera' },
    { key: 'materials', label: 'Materiales generales' },
    { key: 'muestra', label: 'Muestra visual' },
    { key: 'cantidad', label: 'Cantidad disponible' },
    { key: 'desgloseStock', label: 'Desglose Bodega / Piso / LPPT' },
    { key: 'stockSucursal', label: 'Desglose por sucursal/bodega' },
    { key: 'notaPartida', label: 'Nota / Espacio de la partida' },
    { key: 'piePagina', label: 'Numeración y pie de página' }
  ];

  const LINK_OPTION_META = [
    { key: 'requestSimilar', label: 'Solicitar productos iguales' },
    { key: 'showStock', label: 'Mostrar estatus de stock' },
    { key: 'allowQty', label: 'Selector de cantidad (− 1 +)' },
    { key: 'allowBuy', label: 'Botón Solicitud / solicitar productos' }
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

  const state = {
    step: 'questions',
    allItems: [],
    // Filtros unificados
    searchTerms: [],
    liveSearchDraft: '',
    fabricQuery: '',
    selectedFabrics: [],
    woodToneQuery: '',
    selectedWoodsAndTones: [],
    availabilityFilter: 'all',
    minStockQty: 1,
    activeMainCat: 'ALL',
    selectedSubs: [],
    descQuery: '',
    selectedDescTraits: [],
    descMatchMode: 'smart',
    filtersExpanded: false,
    // Configuración del catálogo
    docName: 'Catálogo de productos',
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
    deliveryMode: 'url', // 'url' (Link Interactivo) | 'pdf' (PDF No Interactivo: solo info producto, logo y cantidad)
    includeIntroLogoPages: true,
    templateId: 'recuadro', // 'recuadro' | 'lista' | 'editorial' | 'tabla'
    sortMode: 'price-asc',
    priceFormat: 'desde',
    discountPct: 0,
    qtyMode: 'exact',
    fields: {
      precio: true,
      sku: false,
      categoria: false,
      subcategoria: true,
      modelo: true,
      rawType: false,
      variantLabel: false,
      medidas: true,
      tela: true,
      colorTela: true,
      madera: true,
      colorMadera: false,
      materials: false,
      muestra: true,
      cantidad: true,
      desgloseStock: false,
      stockSucursal: false,
      notaPartida: true,
      piePagina: true
    },
    linkOpts: {
      requestSimilar: true,
      showStock: true,
      allowQty: true,
      allowBuy: true,
      clientFilters: true
    },
    // Selección de productos y Partidas (sin perder origen Inventario vs Catálogo)
    excludedIds: {},
    pickedSkus: {},
    partidasMeta: {}, // { [itemId]: { qty: number, note: string, source: 'inventario'|'catalogo'|'cliente' } }
    // Historial, Edición URL, Modales y Respuestas
    catalogId: '',
    editingCatalogId: '',
    replyingToEntry: null,
    lastGeneratedSig: '',
    unseenReplies: 0,
    catReplies: [],
    resultModal: null,
    duplicateConfirmModal: null,
    histModal: null,
    replyModal: null,
    zoomModal: null,
    templatePreviewId: ''
  };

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

  function formatCurrencyMXN(num) {
    const n = Number(num) || 0;
    return '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function effectiveUnitPrice(item) {
    const base = Number(item && item.priceNum) || 0;
    if (state.priceFormat === 'descuento') {
      const pct = Math.max(0, Math.min(95, Number(state.discountPct) || 0));
      return base * (1 - pct / 100);
    }
    return base;
  }

  function formatItemPrice(item) {
    const base = Number(item && item.priceNum) || 0;
    if (state.priceFormat === 'exacto') {
      return formatCurrencyMXN(base);
    }
    if (state.priceFormat === 'iva') {
      return formatCurrencyMXN(base) + ' (IVA inc.)';
    }
    if (state.priceFormat === 'descuento') {
      const pct = Math.max(0, Math.min(95, Number(state.discountPct) || 0));
      const finalP = effectiveUnitPrice(item);
      return pct > 0
        ? (formatCurrencyMXN(finalP) + ' (-' + pct + '%)')
        : formatCurrencyMXN(base);
    }
    return 'Desde ' + formatCurrencyMXN(base);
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

  function loadSavedPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      if (TEMPLATE_OPTIONS.some(function (t) { return t.id === p.templateId; })) state.templateId = p.templateId;
      if (p.deliveryMode === 'pdf' || p.deliveryMode === 'url') state.deliveryMode = p.deliveryMode;
      if (typeof p.includeIntroLogoPages === 'boolean') state.includeIntroLogoPages = p.includeIntroLogoPages;
      if (typeof p.docName === 'string' && p.docName.trim() && p.docName.trim() !== 'Catálogo CREATA Muebles' && p.docName.trim() !== 'Catálogo de productos CREATA Muebles') state.docName = p.docName.trim();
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
          if (typeof p.linkOpts[lo.key] === 'boolean') state.linkOpts[lo.key] = p.linkOpts[lo.key];
        });
      }
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({
        templateId: state.templateId,
        deliveryMode: state.deliveryMode,
        includeIntroLogoPages: state.includeIntroLogoPages,
        docName: state.docName,
        advisorWhatsapp: state.advisorWhatsapp,
        sortMode: state.sortMode,
        priceFormat: state.priceFormat,
        discountPct: state.discountPct,
        qtyMode: state.qtyMode,
        fields: state.fields,
        linkOpts: state.linkOpts
      }));
    } catch (e) {}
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

  function itemMatchesStockFilter(it) {
    const minQ = Math.max(1, Number(state.minStockQty) || 1);
    let locQty = it.qty;
    switch (state.availabilityFilter) {
      case 'inmediata': locQty = it.bodegaQty + it.pisoQty; break;
      case 'cedis': locQty = it.cedisQty > 0 ? it.cedisQty : it.bodegaQty; break;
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
      // Piezas marcadas desde el Inventario ("Catálogo") se conservan siempre visibles y sin perderse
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

  function getIncludedItems(matchedOpt) {
    const matched = matchedOpt || getMatchedItems();
    const byId = {};
    const out = [];
    // Mantener siempre las partidas provenientes del Inventario ("Catálogo") sin perderlas al cambiar filtros
    state.allItems.forEach(function (it) {
      const skuU = String(it.sku).toUpperCase();
      if (state.pickedSkus[skuU] && !state.excludedIds[it.id] && !byId[it.id]) {
        byId[it.id] = true;
        out.push(it);
      }
    });
    matched.forEach(function (it) {
      if (!state.excludedIds[it.id] && !byId[it.id]) {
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

  function buildClientCatalogPayload(includedOpt, catalogIdOpt) {
    const included = includedOpt || getIncludedItems();
    const fieldKeysOn = FIELD_OPTIONS.filter(function (f) { return !!state.fields[f.key]; }).map(function (f) { return f.key; });
    const linkKeysOn = state.deliveryMode === 'pdf'
      ? []
      : LINK_OPTION_META.filter(function (lo) { return !!state.linkOpts[lo.key]; }).map(function (lo) { return lo.key; });
    const sess = (_ctx && _ctx.session) ? _ctx.session : {};
    const maxDisc = getActiveMaxDiscountPct();
    const safeDisc = Math.max(0, Math.min(maxDisc, Number(state.discountPct) || 0));
    const compactItems = included.slice(0, 60).map(function (it) {
      return [
        it.sku,
        it.name,
        it.mainCategory,
        it.subCategory,
        it.model,
        it.measures,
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
        (state.fields.muestra && it.swatchImage && !/^data:/i.test(String(it.swatchImage))) ? it.swatchImage : '',
        getPartidaQty(it.id),
        getPartidaNote(it.id),
        it.rawType || '',
        it.variantLabel || '',
        it.materials || '',
        it.branchStockText || ''
      ];
    });
    return {
      v: 3,
      dn: resolveActiveCatalogDocName(),
      ct: state.clientTitle || '',
      cn: state.clientNote || '',
      wa: state.advisorWhatsapp || String(sess.whatsapp || sess.celular || sess.telefono || '').replace(/\D+/g, ''),
      cid: catalogIdOpt || state.catalogId || '',
      an: String(sess.nombre || '').trim(),
      st: String(sess.erpStore || sess.branchLabel || '').trim(),
      tp: state.templateId,
      sm: state.sortMode,
      pf: state.priceFormat,
      dp: safeDisc,
      qm: state.qtyMode,
      bp: state.includeIntroLogoPages ? 1 : 0,
      f: fieldKeysOn,
      lo: linkKeysOn,
      s: included.map(function (it) { return it.sku; }),
      d: compactItems
    };
  }

  // ---- Nombre del PDF y del Link del catálogo (desde menú + → Configuración) ----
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
    return buildCatalogPdfFileBase().replace(/[-_]+/g, ' ');
  }

  // URL corta y limpia con el nombre asignado en Configuración (?n=<Nombre-Asignado>&id=CAT-YYYYMMDD-NNNN)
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

  // Enmascara la URL larga de GitHub Pages en un enlace limpio y corto (is.gd) para WhatsApp
  async function shortenCatalogUrlForWhatsApp(fullUrl, catalogId, displayName) {
    const cleanFull = String(fullUrl || '').trim();
    if (!cleanFull) return '';
    if (/^https?:\/\/(is\.gd|tinyurl\.com|v\.gd)\//i.test(cleanFull)) return cleanFull;
    const cacheKey = String(catalogId || cleanFull);
    const cached = getCachedShortUrl(cacheKey);
    if (cached) return cached;
    if (typeof fetch !== 'function') return cleanFull;

    const baseName = String(displayName || buildCatalogLinkDisplayName() || 'CREATA_Muebles')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 18) || 'CREATA';
    const tail = String(catalogId || '').replace(/[^A-Za-z0-9]/g, '').slice(-4) || String(Math.floor(1000 + Math.random() * 9000));
    const customAlias = (baseName + '_' + tail).slice(0, 26);

    async function callIsGd(withAlias) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 3200) : null;
      try {
        let ep = 'https://is.gd/create.php?format=json&url=' + encodeURIComponent(cleanFull);
        if (withAlias) ep += '&shorturl=' + encodeURIComponent(customAlias);
        const res = await fetch(ep, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res || !res.ok) return '';
        const data = await res.json();
        return (data && data.shorturl && /^https?:\/\//i.test(data.shorturl)) ? String(data.shorturl).trim() : '';
      } catch (e) {
        return '';
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    let shortened = await callIsGd(true);
    if (!shortened) shortened = await callIsGd(false);
    if (shortened) {
      saveCachedShortUrl(cacheKey, shortened);
      return shortened;
    }
    return cleanFull;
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
      state.templateId, state.deliveryMode, resolveActiveCatalogDocName(),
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

  // ---- Parseo de respuesta del cliente + búsqueda inteligente de comparables ----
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
    const simMatch = raw.match(/iguales\/similares a SKU:\s*([^\n]+)/i);
    if (simMatch && simMatch[1]) {
      simMatch[1].split(/[,\s]+/).forEach(function (s) {
        const k = String(s || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
        if (k && similarSkus.indexOf(k) === -1) similarSkus.push(k);
      });
    }
    const msgMatch = raw.match(/Mensaje:\s*([^\n]+)/i);
    const clientComment = msgMatch ? String(msgMatch[1] || '').trim() : '';
    const cliMatch = raw.match(/Cliente:\s*([^\n•*]+?)(?=\s*(?:[•*]\s*\d+\s*x|Mensaje:|iguales\/similares|$))/i);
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
    const interestSkus = {};
    const baseItems = [];
    (p.likedItems || []).forEach(function (li) {
      interestSkus[li.sku] = true;
      const found = state.allItems.find(function (x) { return x.sku === li.sku; });
      if (found) baseItems.push(found);
    });
    (p.similarSkus || []).forEach(function (sk) {
      interestSkus[sk] = true;
      const found = state.allItems.find(function (x) { return x.sku === sk; });
      if (found && baseItems.indexOf(found) === -1) baseItems.push(found);
    });
    if (!baseItems.length) {
      return state.allItems.slice(0, 8);
    }
    const scored = [];
    state.allItems.forEach(function (cand) {
      if (interestSkus[cand.sku]) return;
      let bestScore = 0;
      let reason = '';
      for (let i = 0; i < baseItems.length; i++) {
        const b = baseItems[i];
        let sc = 0;
        const reasons = [];
        if (cand.subCategory && cand.subCategory === b.subCategory) { sc += 5; reasons.push(cand.subCategory); }
        else if (cand.mainCategory && cand.mainCategory === b.mainCategory) { sc += 2; reasons.push(cand.mainCategory); }
        if (cand.colorBucket && cand.colorBucket === b.colorBucket) { sc += 2; reasons.push('Tono ' + cand.colorBucket); }
        if (cand.wood && b.wood && cand.wood === b.wood && hasVal(cand.wood)) { sc += 2; reasons.push('Madera ' + cand.wood); }
        if (b.priceNum > 0 && cand.priceNum > 0) {
          const ratio = Math.abs(cand.priceNum - b.priceNum) / b.priceNum;
          if (ratio <= 0.25) { sc += 2; reasons.push('Precio similar'); }
          else if (ratio <= 0.45) { sc += 1; }
        }
        if (sc > bestScore) {
          bestScore = sc;
          reason = reasons.slice(0, 2).join(' · ') || 'Alternativa recomendada';
        }
      }
      if (bestScore >= 2) {
        scored.push({ item: cand, score: bestScore, reason: reason });
      }
    });
    scored.sort(function (a, b) { return (b.score - a.score) || (a.item.priceNum - b.item.priceNum); });
    return scored.slice(0, 12);
  }

  function buildReplyDraftMessage(entry, parsed, selectedCompareSkus) {
    const cli = (parsed && parsed.clientName) || (entry && entry.cliente) || '';
    const lines = ['Hola' + (cli ? (' ' + cli) : '') + ', gracias por revisar el catálogo *' + ((entry && entry.nombre) || 'CREATA') + '*.'];
    if (parsed && parsed.likedItems && parsed.likedItems.length) {
      lines.push('');
      lines.push('Recibí tu interés en:');
      parsed.likedItems.forEach(function (li) {
        lines.push('• ' + li.qty + 'x ' + (li.name || li.sku) + ' (' + li.sku + ')');
      });
    }
    const selList = Object.keys(selectedCompareSkus || {}).filter(function (k) { return !!selectedCompareSkus[k]; });
    if (selList.length) {
      lines.push('');
      lines.push('Te comparto estas opciones comparables disponibles en inventario:');
      selList.forEach(function (sk) {
        const it = state.allItems.find(function (x) { return x.sku === sk; });
        if (!it) return;
        const specs = [hasVal(it.measures) ? it.measures : '', hasVal(it.fabric) ? it.fabric : '', hasVal(it.fabricColor) ? it.fabricColor : ''].filter(Boolean).join(' · ');
        lines.push('• ' + it.name + ' (' + it.sku + ')' + (specs ? (' — ' + specs) : '') + (it.priceNum > 0 ? (' · ' + formatCurrencyMXN(it.priceNum)) : ''));
      });
    }
    lines.push('');
    lines.push('¿Te gustaría que prepare tu cotización formal o te envíe fotos detalladas de alguna opción?');
    return lines.join('\n');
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
  }
  function replyBadgeHtml() {
    return state.unseenReplies > 0 ? ` <span class="ccat-mini-chip is-on">${state.unseenReplies}</span>` : '';
  }
  function refreshUnseenReplies() {
    if (!_ctx || typeof _ctx.catalogApi !== 'function') return;
    _ctx.catalogApi('list', { mine: true }).then(function (res) {
      if (!_mountedRoot || !res || !res.ok) return;
      state.catReplies = mergeCatalogHistory(res.items);
      state.unseenReplies = countUnseenReplies(state.catReplies);
      render();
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
      const entry = {
        id: newId,
        fecha: new Date().toLocaleString('es-MX'),
        tipo: tipo,
        nombre: resolvedDocName,
        cliente: state.clientTitle || '',
        asesor: String(sess.nombre || ''),
        productos: inc.length,
        estatus: 'SIN RESPUESTA',
        fechaRespuesta: '',
        respuesta: '',
        url: shortUrl,
        sig: sig,
        discountPct: payloadObj.dp || 0,
        plantilla: ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || ''),
        payload: payloadObj
      };
      const local = readLocalCatalogHistory();
      const existIdx = local.findIndex(function (h) { return h && h.id === newId; });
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
      const cachedWaUrl = tipo === 'URL' ? getCachedShortUrl(newId) : '';
      state.resultModal = {
        id: newId,
        tipo: tipo,
        docName: entry.nombre,
        clientTitle: entry.cliente,
        count: inc.length,
        templateLabel: entry.plantilla || '',
        currentUrl: shortUrl,
        waUrl: cachedWaUrl || '',
        pdfStatus: tipo === 'PDF' ? 'building' : '',
        pdfBlob: null,
        pdfFileName: tipo === 'PDF' ? (buildCatalogPdfFileBase() + '.pdf') : '',
        pdfPages: 0,
        pdfSizeKb: 0,
        reused: false,
        updated: isEditing
      };
      if (tipo === 'PDF') {
        preparePdfForResultModal(newId, inc);
      }
      if (tipo === 'URL' && shortUrl && !cachedWaUrl) {
        shortenCatalogUrlForWhatsApp(shortUrl, newId, entry.nombre).then(function (masked) {
          if (masked && masked !== shortUrl) {
            if (state.resultModal && state.resultModal.id === newId) {
              state.resultModal.waUrl = masked;
            }
            const curLocal = readLocalCatalogHistory();
            const idxL = curLocal.findIndex(function (h) { return h && h.id === newId; });
            if (idxL >= 0) {
              curLocal[idxL].waUrl = masked;
              writeLocalCatalogHistory(curLocal);
            }
          }
        }).catch(function () {});
      }
      if (_ctx && typeof _ctx.notifyCatalogCreated === 'function') {
        _ctx.notifyCatalogCreated({
          catalogId: newId,
          tipo: tipo,
          docName: entry.nombre,
          clientName: entry.cliente,
          count: inc.length,
          updated: isEditing
        });
      }
      if (_ctx && typeof _ctx.catalogApi === 'function') {
        _ctx.catalogApi('register', {
          catalogId: newId,
          tipo: tipo,
          docName: entry.nombre,
          clientTitle: entry.cliente,
          whatsapp: state.advisorWhatsapp,
          count: inc.length,
          url: shortUrl,
          payloadJson: payloadJson,
          updateExisting: isEditing
        }).then(function (res) {
          if (!res || !res.ok) {
            reportCatalogError('CATALOGO_REGISTER_ERROR', (res && res.error) || 'No se pudo registrar el catálogo en la nube', newId);
          }
        }).catch(function (err) {
          reportCatalogError('CATALOGO_REGISTER_EXCEPTION', (err && err.message) || String(err), newId);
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

  async function searchCatalogClients() {
    const q = String(state.clientQuery || '').trim();
    if (q.length < 2) { state.clientMsg = 'Escribe al menos 2 letras.'; render(); return; }
    if (!_ctx || typeof _ctx.clientApi !== 'function') { state.clientMsg = 'Búsqueda no disponible.'; render(); return; }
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
    state.clientBusy = true; state.clientMsg = ''; render();
    try {
      const res = await _ctx.clientApi('inv_create_erp_client', {
        nombre: nombre, paterno: '', materno: '', telefono: telefono, celular: telefono,
        correo: String(n.correo || '').trim(), empresa: '', rfc: '', calle: '', colonia: '', cp: '', ciudad: '', estado: ''
      });
      if (res && res.ok && res.client) {
        applyChosenClient(res.client);
        state.clientNew = { nombre: '', telefono: '', correo: '' };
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
    const shortUrl = rm.currentUrl || (isUrl ? buildShareableClientCatalogUrl(null, rm.id) : '');
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-result">
        <div class="ccat-modal" style="max-width:460px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <div>
              <strong class="ccat-title-sz">${escapeHtml(rm.docName || state.docName)}</strong>
              <div style="color:#E1DBC5;">${escapeHtml(rm.id || state.catalogId)} · ${isUrl ? '🔗 Link Interactivo' : '📄 PDF (No interactivo)'} · ${Number(rm.count) || 0} partidas</div>
            </div>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-result" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;">
            ${rm.updated ? `<div style="padding:6px 9px;border-radius:8px;background:#EDF8F2;border:1px solid #B5E4CC;color:#146342;font-weight:700;">✓ URL actualizada manteniendo el mismo enlace (${escapeHtml(rm.id)}).</div>` : ''}
            ${rm.reused ? `<div style="padding:6px 9px;border-radius:8px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-weight:700;">ℹ️ Mostrando catálogo ya generado (${escapeHtml(rm.id)}).</div>` : ''}
            ${isUrl ? `
              <div style="padding:10px 12px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);text-align:center;">
                <a href="${escapeHtml(shortUrl)}" target="_blank" rel="noopener" style="font-weight:800;color:#1D4ED8;text-decoration:underline;font-size:12px;word-break:break-word;">🔗 ${escapeHtml(rm.docName || buildCatalogLinkDisplayName())}</a>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-copy-url">📋 Copiar enlace</button>
                <button type="button" class="ccat-btn ccat-btn-gold" style="flex:1;" data-ccat-action="result-send">📲 Enviar por WhatsApp</button>
              </div>
            ` : `
              <div style="padding:8px 10px;border-radius:8px;background:${rm.pdfStatus === 'ready' ? '#EDF8F2' : '#FAF8F4'};border:1px solid ${rm.pdfStatus === 'ready' ? '#B5E4CC' : 'var(--cc-border)'};color:${rm.pdfStatus === 'ready' ? '#146342' : 'var(--cc-ink-2)'};font-weight:700;">
                ${rm.pdfStatus === 'building'
                  ? ('⏳ Generando documento PDF real' + (rm.templateLabel ? (' (' + escapeHtml(rm.templateLabel) + ')') : '') + '...')
                  : (rm.pdfStatus === 'ready'
                    ? ('✅ PDF listo: ' + escapeHtml(rm.pdfFileName || 'Catalogo.pdf') + (rm.pdfPages ? (' · ' + rm.pdfPages + ' hojas') : '') + (rm.pdfSizeKb ? (' · ' + rm.pdfSizeKb + ' KB') : '') + (rm.templateLabel ? (' · ' + escapeHtml(rm.templateLabel)) : ''))
                    : 'Documento PDF listo con logotipo CREATA, información de producto y cantidad (sin botones interactivos).')}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-download-pdf"${rm.pdfStatus === 'building' ? ' disabled' : ''}>⬇️ Descargar PDF</button>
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

  function renderReplyModalHtml() {
    const rep = state.replyModal;
    if (!rep || !rep.entry) return '';
    const entry = rep.entry;
    const parsed = rep.parsed || { likedItems: [], similarSkus: [], rawText: '' };
    const comps = rep.comparables || [];
    const selectedCount = Object.keys(rep.selectedCompareSkus || {}).filter(function (k) { return !!rep.selectedCompareSkus[k]; }).length;
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-reply">
        <div class="ccat-modal" style="max-width:640px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <div>
              <strong class="ccat-title-sz">💬 Responder y enviar opciones · ${escapeHtml(entry.nombre || entry.id)}</strong>
              <div style="color:#E1DBC5;">${escapeHtml(entry.cliente || parsed.clientName || 'Cliente')}</div>
            </div>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-reply" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;max-height:76vh;overflow-y:auto;">
            <div style="padding:8px 10px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);">
              <strong style="display:block;margin-bottom:3px;color:var(--cc-dark);">Lo que respondió el cliente:</strong>
              <div style="white-space:pre-wrap;color:var(--cc-ink-2);line-height:1.4;">${escapeHtml(parsed.rawText || entry.respuesta || 'Sin detalle')}</div>
            </div>
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <strong>Opciones comparables sugeridas (${comps.length})</strong>
                <span style="color:var(--cc-muted);font-weight:700;">${selectedCount} seleccionadas</span>
              </div>
              ${comps.length ? `
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:6px;max-height:220px;overflow-y:auto;padding-right:2px;">
                  ${comps.map(function (c) {
                    const it = c.item || c;
                    const on = !!(rep.selectedCompareSkus && rep.selectedCompareSkus[it.sku]);
                    return `
                      <div class="ccat-photo-card ${on ? 'is-included' : ''}" style="cursor:pointer;padding:6px;" data-ccat-action="reply-toggle-cmp" data-sku="${escapeHtml(it.sku)}">
                        <div style="display:flex;gap:6px;align-items:center;">
                          <img src="${escapeHtml(it.image)}" alt="" style="width:44px;height:44px;object-fit:contain;border-radius:6px;background:#FAF8F4;border:1px solid #EFECE6;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                          <div style="min-width:0;flex:1;">
                            <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${on ? '✓ ' : ''}${escapeHtml(it.name)}</div>
                            <div style="color:var(--cc-gold);font-weight:800;">${escapeHtml(formatCurrencyMXN(it.priceNum))}</div>
                            <div style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.reason || it.subCategory)}</div>
                          </div>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              ` : '<div style="color:var(--cc-muted);">No se encontraron alternativas adicionales en inventario.</div>'}
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Mensaje de respuesta sugerido:</label>
              <textarea id="ccatReplyDraftText" class="ccat-input" rows="5" style="resize:vertical;">${escapeHtml(rep.draftMessage || '')}</textarea>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="ccat-btn" data-ccat-action="reply-copy">📋 Copiar respuesta</button>
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="reply-make-catalog">📘 Cargar partidas + agregar nuevas (${(parsed.likedItems || []).length + selectedCount})</button>
              <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="reply-whatsapp">📲 Enviar por WhatsApp</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderHistModalHtml() {
    const hm = state.histModal;
    const list = (hm.history || []).slice(0, 60);
    const maxDisc = getActiveMaxDiscountPct();
    const rows = list.map(function (h) {
      const replied = /RESPOND/i.test(String(h.estatus || ''));
      const parsed = replied ? parseCatalogClientReply(h.respuesta) : null;
      const hasLiked = Boolean(parsed && parsed.likedItems && parsed.likedItems.length);
      const isUrl = h.tipo !== 'PDF';
      return `
        <div style="padding:8px 0;border-bottom:1px solid #EFECE6;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
            <div style="min-width:0;flex:1;">
              ${h.url && isUrl
                ? `<a href="${escapeHtml(h.url)}" target="_blank" rel="noopener" style="display:block;font-weight:800;color:#1D4ED8;text-decoration:underline;overflow-wrap:anywhere;">🔗 ${escapeHtml(h.nombre || h.id)}</a>`
                : `<strong style="display:block;overflow-wrap:anywhere;">${escapeHtml(h.nombre || h.id)}</strong>`}
              <span style="color:var(--cc-muted);display:block;overflow-wrap:anywhere;">${escapeHtml([fmtHistDate(h.fecha), h.tipo, h.productos ? (h.productos + ' partidas') : '', h.plantilla, h.cliente ? ('Cliente: ' + h.cliente) : ''].filter(Boolean).join(' · '))}</span>
            </div>
            <span class="ccat-mini-chip ${replied ? 'is-on' : ''}">${replied ? 'Respondió' : 'Sin respuesta'}</span>
          </div>
          ${replied ? `
            <div style="padding:7px 9px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);">
              <div style="font-weight:800;color:var(--cc-dark);margin-bottom:2px;">Respuesta del cliente${h.fechaRespuesta ? (' · ' + escapeHtml(fmtHistDate(h.fechaRespuesta))) : ''}:</div>
              <div style="white-space:pre-wrap;overflow-wrap:anywhere;color:var(--cc-ink-2);line-height:1.4;">${escapeHtml(h.respuesta || 'El cliente respondió el catálogo.')}</div>
            </div>
          ` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${replied ? `<button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="hist-reply-send" data-id="${escapeHtml(h.id)}" title="Mantiene los productos del cliente y te deja agregar nuevas partidas">💬 Responder y enviar</button>` : ''}
            ${replied && hasLiked ? `<button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="hist-create-quote" data-id="${escapeHtml(h.id)}" title="Respeta candado de descuento máx. ${maxDisc}%">🧾 Hacer cotización (máx. ${maxDisc}%)</button>` : ''}
            ${replied ? `<button type="button" class="ccat-btn" data-ccat-action="hist-open-reply" data-id="${escapeHtml(h.id)}">🔍 Comparables / WhatsApp</button>` : ''}
            ${h.url && isUrl ? `<button type="button" class="ccat-btn" data-ccat-action="hist-copy" data-id="${escapeHtml(h.id)}">📋 Copiar URL</button>` : ''}
            ${isUrl ? `<button type="button" class="ccat-btn" data-ccat-action="hist-edit-url" data-id="${escapeHtml(h.id)}">✏️ Editar URL</button>` : ''}
          </div>
        </div>`;
    }).join('');
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-hist">
        <div class="ccat-modal" style="max-width:580px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <strong class="ccat-title-sz">Historial de catálogos y respuestas</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-hist" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:10px 12px;max-height:74vh;overflow-y:auto;">${rows || '<div style="text-align:center;color:var(--cc-muted);padding:12px;">Sin catálogos.</div>'}</div>
        </div>
      </div>`;
  }

  function showModuleToast(msg) {
    if (!_mountedRoot) return;
    let t = _mountedRoot.querySelector ? _mountedRoot.querySelector('.ccat-toast') : null;
    if (!t && typeof document !== 'undefined' && document.createElement) {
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
        height: 158px;
        border-radius: 8px;
        border: 1px solid var(--cc-border);
        background: #FFFFFF;
        padding: 6px;
        overflow: hidden;
        position: relative;
      }
      .ccat-tpl-ref-zoom {
        position: absolute;
        top: 4px;
        right: 4px;
        z-index: 2;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(37,44,50,0.85);
        color: #FFFFFF;
        border: none;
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
        transition: all 0.12s ease;
      }
      .ccat-photo-card.is-included {
        border-color: var(--cc-dark);
      }
      .ccat-photo-card.is-excluded {
        opacity: 0.48;
        background: #F3EFE8;
      }
      .ccat-photo-thumb {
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
        width: 20px;
        height: 20px;
        border-radius: 6px;
        background: #FFFFFF;
        border: 1.5px solid #BEB6AA;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 900;
        color: transparent;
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
      /* Paso 2: Hojas 1-3 con logotipo CREATA + Hoja 4 Catálogo */
      .ccat-intro-page {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 12px;
        min-height: 240px;
        margin-bottom: 12px;
        padding: 24px 18px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        position: relative;
        text-align: center;
      }
      .ccat-intro-page-tag {
        position: absolute;
        top: 10px;
        right: 12px;
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--cc-subtle);
        color: var(--cc-muted);
        font-weight: 800;
        text-transform: uppercase;
      }
      .ccat-intro-logo {
        max-width: 220px;
        height: 58px;
        object-fit: contain;
      }
      /* Plantillas Paso 2 (adaptadas a escritorio, Android y iOS) */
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
      .ccat-comp-table-wrap {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      .ccat-comp-table {
        width: 100%;
        border-collapse: collapse;
      }
      .ccat-comp-table th {
        background: var(--cc-dark);
        color: #FFFFFF;
        text-align: left;
        padding: 7px 8px;
        font-weight: 800;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .ccat-comp-table td {
        padding: 7px 8px;
        border-bottom: 1px solid #EFECE6;
        vertical-align: middle;
      }
      .ccat-table-thumb {
        width: 44px;
        height: 44px;
        object-fit: contain;
        border: 1px solid #EFECE6;
        border-radius: 6px;
        background: #FFF;
        display: block;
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
        .ccat-comp-table th { padding: 6px; font-size: 9px; }
        .ccat-comp-table td { padding: 5px 6px; font-size: 9px; }
        .ccat-table-thumb { width: 34px; height: 34px; }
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
    if (f.sku && hasVal(it.sku)) pairs.push(['SKU', it.sku]);
    if (f.categoria && hasVal(it.mainCategory)) pairs.push(['Categoría', it.mainCategory]);
    if (f.subcategoria && hasVal(it.subCategory)) pairs.push(['Subcategoría', it.subCategory]);
    if (f.modelo && hasVal(it.model)) pairs.push(['Modelo', it.model]);
    if (f.rawType && hasVal(it.rawType)) pairs.push(['Tipo', it.rawType]);
    if (f.variantLabel && hasVal(it.variantLabel)) pairs.push(['Variante', it.variantLabel]);
    if (f.medidas && hasVal(it.measures)) pairs.push(['Medidas', it.measures]);
    if (f.tela && hasVal(it.fabric)) pairs.push(['Tela', it.fabric]);
    if (f.colorTela && hasVal(it.fabricColor)) pairs.push(['Color tela', it.fabricColor]);
    if (f.madera && hasVal(it.wood)) pairs.push(['Madera', it.wood]);
    if (f.colorMadera && hasVal(it.woodColor)) pairs.push(['Tono madera', it.woodColor]);
    if (f.materials && hasVal(it.materials)) pairs.push(['Materiales', it.materials]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Stock', qTxt]);
    }
    if (f.desgloseStock) {
      pairs.push(['Desglose', 'Bod: ' + (it.bodegaQty || 0) + ' · Piso: ' + (it.pisoQty || 0) + ' · LPPT: ' + (it.lpptQty || 0)]);
    }
    if (f.stockSucursal && hasVal(it.branchStockText)) {
      pairs.push(['Sucursales', it.branchStockText]);
    }
    return pairs;
  }

  // Vista previa en vivo de cada una de las 4 plantillas con los primeros 3 productos y la configuración actual del asesor
  function renderTemplateVisualReferenceHtml(tplId, previewItems, isExpanded) {
    const f = state.fields;
    const rawList = Array.isArray(previewItems) ? previewItems.filter(Boolean).slice(0, 3) : [];
    const fallbackItem = {
      id: 'sample', sku: 'CREATA-01', name: 'SALA MODULAR CREATA', mainCategory: 'SALAS',
      subCategory: 'SALAS MODULARES', model: 'ARIA', measures: '285 × 210 × 82 CM',
      fabric: 'LINO MARFIL', fabricColor: 'MARFIL', wood: 'PAROTA', woodColor: 'NATURAL',
      priceNum: 24900, qty: 4, bodegaQty: 2, pisoQty: 2, lpptQty: 0,
      image: PLACEHOLDER_SVG, swatchImage: PLACEHOLDER_SVG
    };
    const items = rawList.length ? rawList : [fallbackItem];
    const maxSpecs = isExpanded ? 4 : 2;
    const fsSmall = isExpanded ? '10px' : '8.5px';

    function miniMetaLine(it) {
      const pairs = collectItemSpecPairs(it).slice(0, maxSpecs);
      const note = f.notaPartida ? getPartidaNote(it.id) : '';
      const chips = pairs.map(function (p) { return p[0] + ': ' + p[1]; });
      if (note) chips.unshift(note);
      return chips.join(' · ');
    }

    if (tplId === 'recuadro') {
      return `
        <div style="display:grid;grid-template-columns:repeat(${Math.min(3, Math.max(items.length, 3))},minmax(0,1fr));gap:${isExpanded ? '8px' : '4px'};height:100%;align-items:stretch;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const sw = escapeHtml(it.swatchImage || it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #E6E1D8;border-radius:6px;padding:${isExpanded ? '6px' : '3px'};display:flex;flex-direction:column;justify-content:space-between;background:#FAF8F4;min-width:0;overflow:hidden;">
              <div style="position:relative;height:${isExpanded ? '92px' : '58px'};background:#FFF;border-radius:4px;display:flex;align-items:center;justify-content:center;padding:2px;">
                <img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                ${f.muestra ? `<img src="${sw}" alt="" style="position:absolute;bottom:2px;right:2px;width:${isExpanded ? '16px' : '11px'};height:${isExpanded ? '16px' : '11px'};border-radius:50%;object-fit:cover;border:1px solid #FFF;" onerror="this.style.display='none'">` : ''}
              </div>
              <div style="margin-top:3px;min-width:0;">
                <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${meta ? `<div style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'lista') {
      return `
        <div style="display:flex;flex-direction:column;gap:${isExpanded ? '6px' : '4px'};height:100%;justify-content:center;overflow-y:auto;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const sw = escapeHtml(it.swatchImage || it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #E6E1D8;border-radius:6px;padding:${isExpanded ? '6px' : '3px 5px'};display:grid;grid-template-columns:${isExpanded ? '54px 1fr auto' : '34px 1fr auto'};gap:5px;align-items:center;background:#FAF8F4;">
              <div style="height:${isExpanded ? '46px' : '30px'};background:#FFF;border-radius:4px;display:flex;align-items:center;justify-content:center;padding:2px;"><img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>
              <div style="min-width:0;">
                <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                <div style="display:flex;align-items:center;gap:3px;min-width:0;">
                  ${f.muestra ? `<img src="${sw}" alt="" style="width:10px;height:10px;border-radius:50%;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}
                  <span style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta || it.subCategory)}</span>
                </div>
              </div>
              <div style="background:#252C32;color:#FFF;border-radius:4px;padding:3px 6px;font-size:${fsSmall};font-weight:800;white-space:nowrap;">${f.precio && Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : ('×' + getPartidaQty(it.id))}</div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'editorial') {
      return `
        <div style="display:flex;flex-direction:column;gap:${isExpanded ? '6px' : '3px'};height:100%;overflow-y:auto;">
          ${items.map(function (it, idx) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            const imgBox = `<div style="background:#FFF;padding:2px;display:flex;align-items:center;justify-content:center;height:${isExpanded ? '66px' : '38px'};"><img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>`;
            const txtBox = `<div style="padding:3px 6px;display:flex;flex-direction:column;justify-content:center;min-width:0;background:#FAF8F4;">
              <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
              ${meta ? `<div style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
            </div>`;
            return `<div style="border:1px solid #E6E1D8;border-radius:5px;display:grid;grid-template-columns:1fr 1.25fr;overflow:hidden;flex-shrink:0;">${idx % 2 === 1 ? (txtBox + imgBox) : (imgBox + txtBox)}</div>`;
          }).join('')}
        </div>`;
    }
    return `
      <div style="border:1px solid #E6E1D8;border-radius:6px;overflow:hidden;height:100%;background:#FFF;display:flex;flex-direction:column;">
        <div style="background:#252C32;color:#FFF;padding:3px 5px;display:grid;grid-template-columns:${isExpanded ? '34px 1.2fr 1fr auto' : '24px 1.2fr 1fr auto'};gap:4px;font-size:${fsSmall};font-weight:800;">
          <span>FOTO</span><span>PRODUCTO</span><span>DATOS</span><span>${f.precio ? 'PRECIO' : 'CANT.'}</span>
        </div>
        <div style="overflow-y:auto;flex:1;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="padding:${isExpanded ? '5px' : '3px 5px'};border-bottom:1px solid #EFECE6;display:grid;grid-template-columns:${isExpanded ? '34px 1.2fr 1fr auto' : '24px 1.2fr 1fr auto'};gap:4px;align-items:center;">
              <img src="${img}" alt="" style="width:${isExpanded ? '30px' : '20px'};height:${isExpanded ? '30px' : '20px'};object-fit:contain;border:1px solid #EFECE6;border-radius:3px;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              <span style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</span>
              <span style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta || '—')}</span>
              <span style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;">${f.precio && Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : getPartidaQty(it.id)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  function renderStep1Html() {
    const matched = getMatchedItems();
    const included = getIncludedItems(matched);
    const cols = getDynamicCategoryColumns();
    const tplPreviewItems = (included.length ? included : (matched.length ? matched : state.allItems)).slice(0, 3);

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
    const invCount = included.filter(function (it) { return getPartidaSource(it) === 'Inventario'; }).length;

    return `
      <header class="ccat-topbar ccat-no-print">
        <div class="ccat-topbar-left"></div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="ccat-btn" data-ccat-action="go-home">🏠 Inicio</button>
          <button type="button" class="ccat-btn" data-ccat-action="open-hist">Historial${replyBadgeHtml()}</button>
          <button type="button" class="ccat-btn" data-ccat-action="reset-filters">↺ Limpiar</button>
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-module">← Volver</button>
        </div>
      </header>

      <div class="ccat-container">
        ${state.editingCatalogId ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #F59E0B;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#92400E;font-weight:800;">✏️ Editando URL existente: <strong>${escapeHtml(state.editingCatalogId)}</strong> — Al generar se actualizará el mismo enlace.</span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-edit-url">Crear como nuevo</button>
          </div>
        ` : ''}
        ${state.replyingToEntry ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#EDF8F2;border:1px solid #B5E4CC;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#146342;font-weight:800;">💬 Respondiendo a <strong>${escapeHtml(state.replyingToEntry.cliente || state.replyingToEntry.nombre || state.replyingToEntry.id)}</strong> — Se conservan los productos elegidos por el cliente y puedes agregar nuevas partidas abajo.</span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-reply-mode">Cerrar modo respuesta</button>
          </div>
        ` : ''}

        <!-- SECCIÓN 1: FILTROS UNIFICADOS Y SELECCIÓN DE PRODUCTOS -->
        <section class="ccat-card" aria-label="1. Filtros unificados y selección de productos">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">1</span>
              <h3 class="ccat-sec-title">Filtros unificados y selección de productos (${included.length} seleccionados · ${matched.length} resultados${invCount ? (' · ' + invCount + ' de Inventario') : ''})</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="include-all">✓ Seleccionar todos</button>
              <button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all">✕ Quitar todos</button>
            </div>
          </div>

          <!-- Buscador general único (búsqueda aproximada y por proveedor) -->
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

          <!-- Cuadrícula (PC: 4×6 = 24 · App Web móvil y Android: 3×3 = 9 fichas 40% más chicas + botón Ver más) -->
          ${visibleItems.length ? `
            <div class="ccat-photos-grid${isMobileCatalogGridMode() ? ' ccat-mobile-grid' : ''}">
              ${visibleItems.map(function (it) {
                const isInc = !state.excludedIds[it.id];
                const srcOrigin = getPartidaSource(it);
                const specHint = [hasVal(it.measures) ? it.measures : '', hasVal(it.fabric) ? it.fabric : '', hasVal(it.wood) ? it.wood : ''].filter(Boolean).slice(0, 2).join(' · ');
                return `
                  <article class="ccat-photo-card ${isInc ? 'is-included' : 'is-excluded'}" data-ccat-action="toggle-item" data-id="${escapeHtml(it.id)}">
                    <span class="ccat-photo-check">${isInc ? '✓' : '+'}</span>
                    <button type="button" class="ccat-photo-zoom-btn" data-ccat-action="open-zoom" data-sku="${escapeHtml(it.sku)}" title="Aumentar foto">🔍</button>
                    <div class="ccat-photo-thumb">
                      <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    </div>
                    <div class="ccat-photo-body">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;">
                        <div style="font-weight:800;color:var(--cc-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)} · ${escapeHtml(it.subCategory)}</div>
                        ${isInc && srcOrigin !== 'Catálogo' ? `<span style="padding:1px 4px;border-radius:999px;background:#EDF8F2;color:#146342;font-weight:800;font-size:8.5px;flex-shrink:0;">${escapeHtml(srcOrigin)}</span>` : ''}
                      </div>
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</div>
                      ${specHint ? `<div class="ccat-photo-spec" style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(specHint)}</div>` : ''}
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;margin-top:2px;">
                        <span style="font-weight:800;">${escapeHtml(formatCurrencyMXN(effectiveUnitPrice(it)))}</span>
                        <span style="color:var(--cc-muted);font-weight:700;">Stock: ${it.qty}</span>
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

        <!-- SECCIÓN 2: PARTIDAS (COMO COTIZACIÓN) Y DATOS DEL CLIENTE (OPCIONAL) -->
        <section class="ccat-card" aria-label="2. Partidas del catálogo y cliente opcional">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">2</span>
              <h3 class="ccat-sec-title">Partidas del catálogo (${included.length} partidas)</h3>
            </div>
            ${included.length ? `<button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all">Vaciar partidas</button>` : ''}
          </div>

          ${included.length ? `
            <div style="max-height:260px;overflow-y:auto;border:1px solid #EFECE6;border-radius:10px;padding:6px 8px;background:#FAF8F4;margin-bottom:10px;">
              ${included.slice(0, 80).map(function (it, idx) {
                const pq = getPartidaQty(it.id);
                const pNote = getPartidaNote(it.id);
                const srcOrigin = getPartidaSource(it);
                const badgeBg = srcOrigin === 'Inventario' ? '#EDF8F2' : (srcOrigin === 'Cliente' ? '#FEF3C7' : '#EFECE6');
                const badgeFg = srcOrigin === 'Inventario' ? '#146342' : (srcOrigin === 'Cliente' ? '#92400E' : '#4A453F');
                return `
                  <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #EFECE6;flex-wrap:wrap;">
                    <span style="font-weight:800;color:var(--cc-gold);min-width:22px;">#${idx + 1}</span>
                    <img src="${escapeHtml(it.image)}" alt="" style="width:36px;height:36px;object-fit:contain;border-radius:6px;background:#FFF;border:1px solid #E6E1D8;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    <div style="min-width:140px;flex:1;">
                      <div style="display:flex;align-items:center;gap:5px;">
                        <span style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</span>
                        <span style="padding:1px 6px;border-radius:999px;background:${badgeBg};color:${badgeFg};font-weight:800;font-size:9.5px;flex-shrink:0;">${escapeHtml(srcOrigin)}</span>
                      </div>
                      <div style="color:var(--cc-muted);">${escapeHtml(it.sku)} · ${escapeHtml(formatCurrencyMXN(effectiveUnitPrice(it)))}</div>
                    </div>
                    <input type="text" class="ccat-input" style="max-width:150px;" data-ccat-partida-note="${escapeHtml(it.id)}" maxlength="80" placeholder="Espacio / nota (opc.)" value="${escapeHtml(pNote)}">
                    <div style="display:inline-flex;align-items:center;gap:4px;background:#FFF;border:1px solid var(--cc-border);border-radius:8px;padding:2px 4px;">
                      <button type="button" class="ccat-btn" style="padding:2px 7px;" data-ccat-action="partida-dec" data-id="${escapeHtml(it.id)}">−</button>
                      <strong style="min-width:22px;text-align:center;">${pq}</strong>
                      <button type="button" class="ccat-btn" style="padding:2px 7px;" data-ccat-action="partida-inc" data-id="${escapeHtml(it.id)}">+</button>
                    </div>
                    <button type="button" class="ccat-btn" data-ccat-action="partida-remove" data-id="${escapeHtml(it.id)}" title="Quitar partida">✕</button>
                  </div>`;
              }).join('')}
            </div>
          ` : `
            <div style="padding:12px;text-align:center;color:var(--cc-muted);background:#FAF8F4;border-radius:8px;margin-bottom:10px;">
              Selecciona productos arriba (o desde el Inventario) para agregarlos como partidas al catálogo.
            </div>
          `}

          <!-- Información del cliente (NO obligatoria) -->
          <div style="padding-top:8px;border-top:1px solid #EFECE6;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información del cliente <span style="color:var(--cc-muted);font-weight:600;">(opcional — no obligatorio)</span></strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'none' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="none">Sin datos</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'search' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="search">Buscar cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'create' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="create">Crear cliente</button>
              </div>
            </div>
            ${renderClientPanelHtml()}
          </div>
        </section>

        <!-- SECCIÓN 3: CONFIGURACIÓN DEL CATÁLOGO -->
        <section class="ccat-card" aria-label="3. Configuración del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">3</span>
              <h3 class="ccat-sec-title">3. Configuración del catálogo</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Link Interactivo o PDF (no interactivo)</span>
          </div>

          <!-- Tipo de catálogo: Link Interactivo vs PDF No Interactivo -->
          <div class="ccat-delivery-grid">
            <div class="ccat-delivery-card ${state.deliveryMode === 'url' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="url">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">🔗 Link Interactivo (URL corta)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'url' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'url' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Enlace corto y limpio para que el cliente vea fotos, elija cantidades, solicite opciones iguales y envíe su respuesta.</p>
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
              ` : ''}
            </div>

            <div class="ccat-delivery-card ${state.deliveryMode === 'pdf' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="pdf">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">📄 PDF (Solo producto, logo y cantidad)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'pdf' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'pdf' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Documento limpio <strong>no interactivo</strong>: incluye únicamente logotipo CREATA, información del producto y cantidad.</p>
              ${state.deliveryMode === 'pdf' ? `
                <label class="ccat-check-pill" onclick="event.stopPropagation()">
                  <input type="checkbox" id="ccatIntroPagesCheck" ${state.includeIntroLogoPages ? 'checked' : ''}>
                  <span>Incluir Hojas 1, 2 y 3 con logotipo CREATA e iniciar catálogo en Hoja 4</span>
                </label>
              ` : ''}
            </div>
          </div>

          <!-- Campos de información de producto -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información del producto a mostrar <span style="color:var(--cc-muted);font-weight:600;">(Foto y Nombre siempre incluidos)</span></strong>
              <div style="display:flex;gap:5px;">
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-all">Marcar todo</button>
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-min">Mínimo (Foto + Modelo + Precio)</button>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Orden de productos (solo asesor)</label>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Descuento % (candado máx. ${maxDisc}%)</label>
              <input type="number" id="ccatDiscountPctInput" class="ccat-input" min="0" max="${maxDisc}" step="1" value="${Math.min(maxDisc, Number(state.discountPct) || 0)}">
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Visualización de stock</label>
              <select id="ccatQtyModeSelect" class="ccat-select">
                <option value="exact" ${state.qtyMode === 'exact' ? 'selected' : ''}>Cantidad real disponible</option>
                <option value="available_only" ${state.qtyMode === 'available_only' ? 'selected' : ''}>Solo leyenda "DISPONIBLE"</option>
                <option value="cap1" ${state.qtyMode === 'cap1' ? 'selected' : ''}>Tope máx. 1 PZA</option>
                <option value="cap3" ${state.qtyMode === 'cap3' ? 'selected' : ''}>Tope máx. 3 PZAS</option>
                <option value="cap5" ${state.qtyMode === 'cap5' ? 'selected' : ''}>Tope máx. 5 PZAS</option>
                <option value="hide" ${state.qtyMode === 'hide' ? 'selected' : ''}>Ocultar stock</option>
              </select>
            </div>
          </div>

          <!-- 4 Plantillas con vista previa en vivo de los primeros 3 productos y la configuración actual -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Plantilla del catálogo (ejemplo vivo con los primeros ${tplPreviewItems.length} productos)</strong>
              <span style="color:var(--cc-muted);">Haz clic en una plantilla para elegirla o en 🔍 para ampliar</span>
            </div>
            <div class="ccat-tpl-grid">
              ${TEMPLATE_OPTIONS.map(function (tpl) {
                const isOn = state.templateId === tpl.id;
                return `
                  <div class="ccat-tpl-card ${isOn ? 'is-on' : ''}" data-ccat-action="set-template" data-tpl="${tpl.id}">
                    <div class="ccat-tpl-ref-stage">
                      <button type="button" class="ccat-tpl-ref-zoom" data-ccat-action="preview-template-ref" data-tpl="${tpl.id}" title="Ver ejemplo visual ampliado">🔍 Ejemplo</button>
                      ${renderTemplateVisualReferenceHtml(tpl.id, tplPreviewItems, false)}
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                      <strong style="color:var(--cc-dark);">${escapeHtml(tpl.label)}</strong>
                      <span style="font-weight:800;color:${isOn ? '#A38251' : '#6F6860'};">${isOn ? '✓ Elegida' : 'Elegir'}</span>
                    </div>
                    <div style="color:var(--cc-muted);">${escapeHtml(tpl.desc)}</div>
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
          <span>${state.deliveryMode === 'url' ? '🔗 Link Interactivo' : '📄 PDF (No interactivo)'}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span>${included.length} partidas (${totalPieces} pzas)</span>
        </div>
        <button type="button" id="ccatGenerateCatalogBtn" class="ccat-btn ccat-btn-gold" style="padding:8px 18px;font-weight:800;" data-ccat-action="go-step2">
          ${state.editingCatalogId ? ('Guardar URL ' + escapeHtml(state.editingCatalogId) + ' (' + included.length + ') →') : ('Generar Catálogo (' + included.length + ' partidas) →')}
        </button>
      </div>
    `;
  }

  // Renderizado estrictamente NO interactivo para PDF: únicamente información del producto, logo y cantidad
  function renderCatalogItemsByTemplate(items) {
    const f = state.fields;
    if (!items.length) {
      return `<div class="ccat-card" style="text-align:center;padding:24px;color:var(--cc-muted);font-weight:700;">Sin productos seleccionados.</div>`;
    }

    if (state.templateId === 'recuadro') {
      return `
        <div class="ccat-grid-recuadro">
          ${items.map(function (it) {
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const qLabel = 'Cantidad: ' + pQty;
            const cells = collectItemSpecPairs(it);
            return `
              <article class="ccat-item-card">
                <div class="ccat-item-stage">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  <span style="position:absolute;top:7px;left:7px;padding:2px 7px;border-radius:999px;background:#252C32;color:#FFF;font-weight:800;">${escapeHtml(qLabel)}</span>
                  ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:7px;right:7px;width:24px;height:24px;border-radius:50%;object-fit:cover;border:1.5px solid #FFF;box-shadow:0 1px 4px rgba(0,0,0,0.2);" onerror="this.style.display='none'">` : ''}
                </div>
                <div style="padding:9px 10px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
                  <div>
                    <h4 class="ccat-title-sz" style="margin:3px 0 4px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                    ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:3px;">${escapeHtml(pNote)}</div>` : ''}
                    ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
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

    if (state.templateId === 'lista') {
      return `
        <div>
          ${items.map(function (it) {
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const pairs = collectItemSpecPairs(it);
            return `
              <article class="ccat-dossier-row">
                <div class="ccat-dossier-img">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:6px;right:6px;width:22px;height:22px;border-radius:50%;object-fit:cover;border:1.5px solid #FFF;" onerror="this.style.display='none'">` : ''}
                </div>
                <div class="ccat-dossier-info">
                  <h4 class="ccat-title-sz" style="margin:2px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                  ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:4px;">${escapeHtml(pNote)}</div>` : ''}
                  <div style="display:flex;flex-wrap:wrap;gap:6px 10px;color:var(--cc-ink-2);font-weight:700;">
                    ${pairs.map(function (pair) {
                      return `<span><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</span>`;
                    }).join('')}
                  </div>
                </div>
                <div class="ccat-dossier-price">
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                  <div style="margin-top:4px;color:#E1DBC5;font-weight:800;">Cantidad: ${pQty}</div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (state.templateId === 'editorial') {
      return `
        <div>
          ${items.map(function (it, idx) {
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const pairs = collectItemSpecPairs(it);
            const imgBlock = `
              <div class="ccat-editorial-img">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:210px;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:10px;right:10px;width:26px;height:26px;border-radius:50%;object-fit:cover;border:2px solid #FFF;box-shadow:0 1px 4px rgba(0,0,0,0.2);" onerror="this.style.display='none'">` : ''}
              </div>`;
            const infoBlock = `
              <div class="ccat-editorial-info">
                <h4 class="ccat-title-sz" style="margin:4px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:4px;">${escapeHtml(pNote)}</div>` : ''}
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);margin-bottom:8px;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                <div class="ccat-editorial-specs">
                  ${pairs.map(function (pair) {
                    return `<div><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                  <div><strong>Cantidad:</strong> ${pQty}</div>
                </div>
              </div>`;
            return `<article class="ccat-editorial-row ${idx % 2 === 1 ? 'is-odd' : 'is-even'}">${idx % 2 === 1 ? (infoBlock + imgBlock) : (imgBlock + infoBlock)}</article>`;
          }).join('')}
        </div>
      `;
    }

    // Plantilla 4: Tabla Comparativa (estrictamente no interactiva)
    const showExtraCol = Boolean(f.sku || f.categoria || f.subcategoria || f.rawType || f.variantLabel || f.materials || f.desgloseStock || f.stockSucursal);
    return `
      <div class="ccat-comp-table-wrap">
        <table class="ccat-comp-table">
          <thead>
            <tr>
              <th>Foto</th>
              <th>Producto</th>
              ${f.modelo ? '<th>Modelo</th>' : ''}
              ${f.medidas ? '<th>Medidas</th>' : ''}
              ${(f.tela || f.colorTela) ? '<th>Tela / Color</th>' : ''}
              ${(f.madera || f.colorMadera) ? '<th>Madera</th>' : ''}
              ${showExtraCol ? '<th>Especificaciones</th>' : ''}
              <th>Cantidad</th>
              ${f.precio ? '<th>Precio</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${items.map(function (it) {
              const pQty = getPartidaQty(it.id);
              const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
              const extras = [];
              if (f.sku && hasVal(it.sku)) extras.push('SKU: ' + it.sku);
              if (f.categoria && hasVal(it.mainCategory)) extras.push(it.mainCategory);
              if (f.subcategoria && hasVal(it.subCategory)) extras.push(it.subCategory);
              if (f.rawType && hasVal(it.rawType)) extras.push('Tipo: ' + it.rawType);
              if (f.variantLabel && hasVal(it.variantLabel)) extras.push('Var.: ' + it.variantLabel);
              if (f.materials && hasVal(it.materials)) extras.push('Mat.: ' + it.materials);
              if (f.desgloseStock) extras.push('Bod ' + (it.bodegaQty || 0) + ' / Piso ' + (it.pisoQty || 0) + ' / LPPT ' + (it.lpptQty || 0));
              if (f.stockSucursal && hasVal(it.branchStockText)) extras.push(it.branchStockText);
              return `
                <tr>
                  <td class="ccat-td-img">
                    <img src="${escapeHtml(it.image)}" alt="" class="ccat-table-thumb" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  </td>
                  <td class="ccat-td-name" style="font-weight:800;color:var(--cc-dark);min-width:160px;">${escapeHtml(it.name)}${pNote ? ('<div style="font-weight:600;color:#6F6860;">' + escapeHtml(pNote) + '</div>') : ''}</td>
                  ${f.modelo ? `<td data-label="Modelo">${escapeHtml(hasVal(it.model) ? it.model : '—')}</td>` : ''}
                  ${f.medidas ? `<td data-label="Medidas">${escapeHtml(hasVal(it.measures) ? it.measures : '—')}</td>` : ''}
                  ${(f.tela || f.colorTela) ? `<td data-label="Tela / Color">${escapeHtml([f.tela ? it.fabric : '', f.colorTela ? it.fabricColor : ''].filter(hasVal).join(' · ') || '—')}</td>` : ''}
                  ${(f.madera || f.colorMadera) ? `<td data-label="Madera">${escapeHtml([f.madera ? it.wood : '', f.colorMadera ? it.woodColor : ''].filter(hasVal).join(' · ') || '—')}</td>` : ''}
                  ${showExtraCol ? `<td data-label="Especificaciones" style="color:#4A453F;">${escapeHtml(extras.join(' · ') || '—')}</td>` : ''}
                  <td data-label="Cantidad" style="font-weight:800;white-space:nowrap;">${pQty}</td>
                  ${f.precio ? `<td data-label="Precio" style="font-weight:800;white-space:nowrap;">${Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : '—'}</td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderModalsOverlayHtml(included) {
    if (state.replyModal) return renderReplyModalHtml();
    if (state.histModal) return renderHistModalHtml();
    if (state.duplicateConfirmModal) return renderDuplicateConfirmModalHtml();
    if (state.resultModal) return renderResultModalHtml();
    // 1) Zoom HD de foto
    if (state.zoomModal) {
      const z = state.zoomModal;
      const scalePct = Math.round((Number(z.scale) || 1) * 100);
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:860px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <div>
                <strong class="ccat-title-sz">${escapeHtml(z.title)}</strong>
                <div style="color:#E1DBC5;">${escapeHtml(z.sku)} ${z.price ? ('· ' + escapeHtml(z.price)) : ''}</div>
              </div>
              <div style="display:flex;align-items:center;gap:5px;">
                <button type="button" class="ccat-btn" data-ccat-action="zoom-out">−</button>
                <span style="font-weight:800;min-width:44px;text-align:center;">${scalePct}%</span>
                <button type="button" class="ccat-btn" data-ccat-action="zoom-in">+</button>
                <button type="button" class="ccat-btn" data-ccat-action="zoom-reset">100%</button>
                <button type="button" class="ccat-modal-close" data-ccat-action="close-zoom" aria-label="Cerrar">✕</button>
              </div>
            </div>
            <div class="ccat-zoom-stage">
              <img src="${escapeHtml(z.img)}" alt="${escapeHtml(z.title)}" style="max-width:${scalePct}%;max-height:${z.scale > 1 ? 'none' : '68vh'};object-fit:contain;transition:max-width 0.14s ease;">
            </div>
            <div style="padding:8px 12px;border-top:1px solid var(--cc-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span style="color:var(--cc-muted);font-weight:700;">${escapeHtml(z.sub || '')}</span>
            </div>
          </div>
        </div>
      `;
    }

    // 2) Vista previa ampliada de plantilla con los primeros 3 productos y la configuración actual
    if (state.templatePreviewId) {
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templatePreviewId; }) || TEMPLATE_OPTIONS[0];
      const preview3 = ((included && included.length) ? included : state.allItems).slice(0, 3);
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:720px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">Ejemplo en vivo (${preview3.length} productos) · ${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-preview" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;">
              <div style="min-height:240px;max-height:54vh;overflow-y:auto;border:1px solid var(--cc-border);border-radius:10px;padding:10px;background:#FFF;">
                ${renderTemplateVisualReferenceHtml(tpl.id, preview3, true)}
              </div>
              <p style="margin:10px 0;color:var(--cc-ink-2);font-weight:600;">${escapeHtml(tpl.desc)} (Muestra la configuración real que seleccionaste arriba).</p>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="ccat-btn" data-ccat-action="close-tpl-preview">Cerrar</button>
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="choose-previewed-tpl" data-tpl="${tpl.id}">✓ Elegir esta plantilla</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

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

  function render() {
    if (!_mountedRoot) return;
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

  function bindEvents() {
    if (!_mountedRoot) return;

    // Inputs de texto y selectores unificados
    if (_mountedRoot.querySelector) {
      const freeInp = _mountedRoot.querySelector('#ccatFreeSearchInput');
      if (freeInp && freeInp.addEventListener) {
        freeInp.addEventListener('input', function (ev) {
          state.liveSearchDraft = ev.target.value || '';
          rerenderPreservingInput('ccatFreeSearchInput');
        });
        freeInp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            const val = String(state.liveSearchDraft || '').trim();
            if (val && state.searchTerms.indexOf(val) === -1) state.searchTerms.push(val);
            state.liveSearchDraft = '';
            rerenderPreservingInput('ccatFreeSearchInput');
          }
        });
      }

      bindInputPreserveFocus('ccatDescSearchInput', function (val) {
        state.descQuery = val || '';
        rerenderPreservingInput('ccatDescSearchInput');
      });
      bindInputPreserveFocus('ccatDocNameInput', function (val) {
        state.docName = val;
        savePrefs();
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
        savePrefs();
        rerenderPreservingInput('ccatDiscountPctInput');
      });
      bindInputPreserveFocus('ccatReplyDraftText', function (val) {
        if (state.replyModal) state.replyModal.draftMessage = val || '';
      });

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
      const introChk = _mountedRoot.querySelector('#ccatIntroPagesCheck');
      if (introChk && introChk.addEventListener) {
        introChk.addEventListener('change', function (ev) {
          state.includeIntroLogoPages = !!ev.target.checked;
          savePrefs();
          render();
        });
      }
    }

    if (_mountedRoot.querySelectorAll) {
      const noteInputs = _mountedRoot.querySelectorAll('[data-ccat-partida-note]');
      for (let i = 0; i < noteInputs.length; i++) {
        noteInputs[i].addEventListener('input', function (ev) {
          const pid = ev.target.getAttribute('data-ccat-partida-note');
          if (pid) setPartidaNote(pid, ev.target.value || '');
        });
      }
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
          if (k) {
            state.linkOpts[k] = !!ev.target.checked;
            savePrefs();
            render();
          }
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
    const it = state.allItems.find(function (x) { return x.sku === sku; });
    if (!it) return;
    state.zoomModal = {
      sku: it.sku,
      scale: 1,
      img: it.image,
      title: it.name,
      sub: [it.model !== '—' ? ('Modelo: ' + it.model) : '', it.measures, it.fabric].filter(Boolean).join(' · '),
      price: state.fields.precio ? formatItemPrice(it) : ''
    };
    if (_ctx && typeof _ctx.onBackStatePush === 'function') _ctx.onBackStatePush('ccat_zoom');
    render();
  }

  function resetAllCatalogFormForNew() {
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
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
  }

  function applyPayloadToBuilder(payload, fallbackEntry) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    const entry = fallbackEntry || {};
    const cid = String(p.cid || entry.id || '').trim();
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.editingCatalogId = cid;
    state.replyingToEntry = null;
    state.deliveryMode = 'url';
    state.docName = String(p.dn || entry.nombre || '').trim();
    state.clientTitle = String(p.ct || entry.cliente || '').trim();
    state.clientNote = String(p.cn || '').trim();
    state.clientMode = state.clientTitle ? 'search' : 'none';
    if (p.tp && TEMPLATE_OPTIONS.some(function (t) { return t.id === p.tp; })) state.templateId = p.tp;
    if (p.sm) state.sortMode = p.sm;
    if (p.pf) state.priceFormat = p.pf;
    if (p.dp !== undefined) state.discountPct = Math.min(getActiveMaxDiscountPct(), Math.max(0, Number(p.dp) || 0));
    if (p.qm) state.qtyMode = p.qm;
    if (p.bp !== undefined) state.includeIntroLogoPages = Boolean(p.bp);
    if (Array.isArray(p.f)) {
      FIELD_OPTIONS.forEach(function (fo) { state.fields[fo.key] = p.f.indexOf(fo.key) !== -1; });
    }
    if (Array.isArray(p.lo)) {
      LINK_OPTION_META.forEach(function (lo) { state.linkOpts[lo.key] = p.lo.indexOf(lo.key) !== -1; });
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
          state.pickedSkus[sk] = true;
          state.partidasMeta[it.id] = { qty: skuQtyNote[sk].qty, note: skuQtyNote[sk].note, source: 'catalogo' };
        } else {
          state.excludedIds[it.id] = true;
        }
      });
    }
    state.histModal = null;
    state.replyModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    showModuleToast('✏️ Editando URL ' + (cid || '') + ' (' + getIncludedItems().length + ' partidas)');
    render();
  }

  function loadReplyIntoBuilder(entry, extraSkus) {
    if (!entry) return;
    const parsed = parseCatalogClientReply(entry.respuesta || '');
    const keepMap = {};
    (parsed.likedItems || []).forEach(function (li) {
      const sk = String(li.sku || '').trim().toUpperCase();
      if (sk) keepMap[sk] = { qty: Math.max(1, Number(li.qty) || 1), source: 'cliente' };
    });
    (extraSkus || []).forEach(function (skRaw) {
      const sk = String(skRaw || '').trim().toUpperCase();
      if (sk && !keepMap[sk]) keepMap[sk] = { qty: 1, source: 'catalogo' };
    });
    resetAllFiltersForPicks();
    state.pickedSkus = {};
    state.partidasMeta = {};
    state.editingCatalogId = '';
    state.replyingToEntry = entry;
    state.deliveryMode = 'url';
    const cliName = parsed.clientName || entry.cliente || '';
    state.clientTitle = cliName;
    state.clientMode = cliName ? 'search' : 'none';
    state.docName = 'Propuesta ' + (cliName || entry.nombre || 'Cliente');
    const hasKeep = Object.keys(keepMap).length > 0;
    state.allItems.forEach(function (it) {
      const sk = String(it.sku || '').toUpperCase();
      if (keepMap[sk]) {
        state.pickedSkus[sk] = true;
        state.partidasMeta[it.id] = { qty: keepMap[sk].qty, note: '', source: keepMap[sk].source };
      } else if (hasKeep) {
        state.excludedIds[it.id] = true;
      }
    });
    state.replyModal = null;
    state.histModal = null;
    state.resultModal = null;
    _liveRenderLimit = getCatalogGridPageSize();
    showModuleToast('💬 Productos del cliente cargados — agrega nuevas partidas y genera el enlace');
    render();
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
    if (act === 'cancel-edit-url') {
      state.editingCatalogId = '';
      showModuleToast('Modo edición cerrado · se generará un catálogo nuevo');
      render();
      return;
    }
    if (act === 'cancel-reply-mode') {
      state.replyingToEntry = null;
      render();
      return;
    }
    if (act === 'toggle-filters-drawer') {
      state.filtersExpanded = !state.filtersExpanded;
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
      state.availabilityFilter = 'all';
      state.minStockQty = 1;
      state.activeMainCat = 'ALL';
      state.selectedSubs = [];
      state.descQuery = '';
      state.selectedDescTraits = [];
      state.excludedIds = {};
      state.pickedSkus = {};
      state.partidasMeta = {};
      state.editingCatalogId = '';
      state.replyingToEntry = null;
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
        state.fields[f.key] = (f.key === 'precio' || f.key === 'modelo');
      });
      savePrefs();
      render();
      return;
    }
    if (act === 'set-template') {
      const tpl = el.getAttribute('data-tpl');
      if (TEMPLATE_OPTIONS.some(function (t) { return t.id === tpl; })) {
        state.templateId = tpl;
        savePrefs();
        render();
      }
      return;
    }
    if (act === 'preview-template-ref') {
      state.templatePreviewId = el.getAttribute('data-tpl') || 'recuadro';
      render();
      return;
    }
    if (act === 'close-tpl-preview') {
      state.templatePreviewId = '';
      render();
      return;
    }
    if (act === 'choose-previewed-tpl') {
      const tpl = el.getAttribute('data-tpl');
      if (tpl) state.templateId = tpl;
      state.templatePreviewId = '';
      savePrefs();
      render();
      return;
    }
    if (act === 'include-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        delete state.excludedIds[matched[i].id];
      }
      showModuleToast('✓ Todas las partidas seleccionadas (' + matched.length + ')');
      render();
      return;
    }
    if (act === 'exclude-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        state.excludedIds[matched[i].id] = true;
      }
      state.allItems.forEach(function (it) {
        if (state.pickedSkus[String(it.sku).toUpperCase()]) state.excludedIds[it.id] = true;
      });
      state.pickedSkus = {};
      showModuleToast('Partidas vaciadas');
      render();
      return;
    }
    if (act === 'toggle-item') {
      const id = el.getAttribute('data-id');
      if (!id) return;
      if (state.excludedIds[id]) {
        delete state.excludedIds[id];
      } else {
        state.excludedIds[id] = true;
      }
      render();
      return;
    }
    if (act === 'partida-inc') {
      const id = el.getAttribute('data-id');
      if (id) {
        delete state.excludedIds[id];
        setPartidaQty(id, getPartidaQty(id) + 1);
      }
      render();
      return;
    }
    if (act === 'partida-dec') {
      const id = el.getAttribute('data-id');
      if (id) {
        const cur = getPartidaQty(id);
        if (cur <= 1) state.excludedIds[id] = true;
        else setPartidaQty(id, cur - 1);
      }
      render();
      return;
    }
    if (act === 'partida-remove') {
      const id = el.getAttribute('data-id');
      if (id) {
        state.excludedIds[id] = true;
        const found = state.allItems.find(function (x) { return x.id === id; });
        if (found) delete state.pickedSkus[String(found.sku).toUpperCase()];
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
          docName: prev.nombre || state.docName,
          clientTitle: prev.cliente || state.clientTitle,
          count: prev.productos || getIncludedItems().length,
          templateLabel: prev.plantilla || ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || ''),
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
      render();
      return;
    }
    if (act === 'cli-search') { searchCatalogClients(); return; }
    if (act === 'cli-create') { createCatalogClient(); return; }
    if (act === 'cli-pick') {
      const c = (state.clientResults || [])[Number(el.getAttribute('data-idx'))];
      if (c) { applyChosenClient(c); render(); }
      return;
    }
    if (act === 'cli-clear') {
      state.clientTitle = ''; state.clientPhone = ''; state.clientNote = '';
      render();
      return;
    }
    if (act === 'open-hist') {
      state.histModal = { history: mergeCatalogHistory([]) };
      markRepliesSeen(state.catReplies);
      render();
      if (_ctx && typeof _ctx.catalogApi === 'function') {
        _ctx.catalogApi('list', { mine: true }).then(function (res) {
          if (!state.histModal) return;
          if (!res || !res.ok) {
            reportCatalogError('CATALOGO_HIST_LIST_ERROR', (res && res.error) || 'No se pudo cargar historial de catálogos');
            return;
          }
          state.histModal.history = mergeCatalogHistory(res.items);
          markRepliesSeen(state.histModal.history);
          render();
        }).catch(function (err) {
          reportCatalogError('CATALOGO_HIST_LIST_EXCEPTION', (err && err.message) || String(err));
        });
      }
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
      const docLbl = (state.resultModal && state.resultModal.docName) || buildCatalogPdfFileBase().replace(/[-_]+/g, ' ');
      const msg = '*' + docLbl + '* (' + getIncludedItems().length + ' partidas).';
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
    if (act === 'open-zoom') {
      openZoomForSku(el.getAttribute('data-sku'));
      return;
    }
    if (act === 'zoom-in' && state.zoomModal) {
      state.zoomModal.scale = Math.min(2.6, Number((state.zoomModal.scale + 0.4).toFixed(2)));
      render();
      return;
    }
    if (act === 'zoom-out' && state.zoomModal) {
      state.zoomModal.scale = Math.max(1, Number((state.zoomModal.scale - 0.4).toFixed(2)));
      render();
      return;
    }
    if (act === 'zoom-reset' && state.zoomModal) {
      state.zoomModal.scale = 1;
      render();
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
    state.availabilityFilter = 'all';
    state.minStockQty = 1;
    state.activeMainCat = 'ALL';
    state.selectedSubs = [];
    state.descQuery = '';
    state.selectedDescTraits = [];
    state.excludedIds = {};
  }

  const CreataCrearCatalogoModule = {
    mount: function (rootEl, ctx) {
      if (!rootEl) return;
      _mountedRoot = rootEl;
      _ctx = ctx || {};
      loadSavedPrefs();
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      const picked = (typeof _ctx.consumeCatalogPicks === 'function') ? _ctx.consumeCatalogPicks() : [];
      if (picked && picked.length) {
        const pset = {};
        picked.forEach(function (k) { pset[String(k).toUpperCase()] = true; });
        resetAllFiltersForPicks();
        state.pickedSkus = pset;
        state.allItems.forEach(function (it) {
          const sk = String(it.sku).toUpperCase();
          if (pset[sk]) {
            const prev = state.partidasMeta[it.id] || { qty: 1, note: '' };
            state.partidasMeta[it.id] = { qty: prev.qty || 1, note: prev.note || '', source: 'inventario' };
          } else {
            state.excludedIds[it.id] = true;
          }
        });
      }
      state.step = 'questions';
      state.histModal = null;
      state.replyModal = null;
      state.duplicateConfirmModal = null;
      state.resultModal = null;
      state.zoomModal = null;
      state.templatePreviewId = '';
      _liveRenderLimit = getCatalogGridPageSize();
      render();
      refreshUnseenReplies();
      ensureJsPdfLoaded();
    },
    loadExternalCatalogDraft: function (opts) {
      if (!opts || !_mountedRoot) return;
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
      const rawList = (typeof _ctx.getCatalogBuilderItems === 'function') ? _ctx.getCatalogBuilderItems() : [];
      state.allItems = normalizeBuilderItems(rawList);
      render();
    },
    getBackDepthWeight: function () {
      if (!_mountedRoot) return 0;
      let w = 1;
      if (state.replyModal || state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId) w += 1;
      return w;
    },
    handleBackAction: function () {
      if (!_mountedRoot) return { handled: false };
      if (state.replyModal) {
        state.replyModal = null;
        render();
        return { handled: true };
      }
      if (state.histModal || state.duplicateConfirmModal || state.resultModal || state.zoomModal || state.templatePreviewId) {
        state.histModal = null;
        state.duplicateConfirmModal = null;
        state.resultModal = null;
        state.zoomModal = null;
        state.templatePreviewId = '';
        render();
        return { handled: true };
      }
      if (_ctx && typeof _ctx.onClose === 'function') {
        _ctx.onClose();
        return { handled: true, toast: 'Volviendo al inventario' };
      }
      return { handled: false };
    },
    buildShareUrl: function () {
      return buildShareableClientCatalogUrl();
    },
    buildPrintablePdfHtml: function () {
      return buildPrintablePdfHtmlDocument();
    },
    parseClientReply: function (txt) {
      return parseCatalogClientReply(txt);
    },
    getStateSnapshot: function () {
      return {
        step: state.step,
        deliveryMode: state.deliveryMode,
        templateId: state.templateId,
        includeIntroLogoPages: state.includeIntroLogoPages,
        docName: state.docName,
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
