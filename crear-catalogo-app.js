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

  // Personalización máxima de campos a llevar en el catálogo
  const FIELD_OPTIONS = [
    { key: 'precio', label: 'Precio' },
    { key: 'sku', label: 'SKU / Código' },
    { key: 'categoria', label: 'Categoría principal' },
    { key: 'subcategoria', label: 'Subcategoría' },
    { key: 'modelo', label: 'Modelo' },
    { key: 'medidas', label: 'Medidas' },
    { key: 'tela', label: 'Tela' },
    { key: 'colorTela', label: 'Color de tela' },
    { key: 'madera', label: 'Madera / Estructura' },
    { key: 'colorMadera', label: 'Color / Tono madera' },
    { key: 'muestra', label: 'Muestra visual' },
    { key: 'cantidad', label: 'Cantidad disponible' },
    { key: 'desgloseStock', label: 'Desglose Bodega / Piso / LPPT' },
    { key: 'piePagina', label: 'Numeración y pie de página' }
  ];

  const LINK_OPTION_META = [
    { key: 'requestSimilar', label: 'Solicitar productos iguales' },
    { key: 'showStock', label: 'Mostrar estatus de stock' },
    { key: 'allowQty', label: 'Selector de cantidad (− 1 +)' },
    { key: 'allowBuy', label: 'Botón Comprar / Solicitar pedido' },
    { key: 'clientFilters', label: 'Buscador rápido para cliente' }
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

  const STEP2_CRITERIA = {
    categorias: { label: 'Categorías', field: 'subCategory' },
    colores: { label: 'Colores y Tonos', field: 'colorBucket' },
    medidas: { label: 'Medidas', field: 'sizeGroup' },
    presupuesto: { label: 'Presupuesto', field: 'priceTier' },
    disponibilidad: { label: 'Disponibilidad', field: 'availability' }
  };

  let _mountedRoot = null;
  let _ctx = null;
  let _liveRenderLimit = 72;
  let _toastTimer = null;

  const state = {
    step: 'questions', // 'questions' | 'generated'
    allItems: [],
    // Filtros básicos (4 búsquedas)
    searchTerms: [],
    resultModal: null,
    histModal: null,
    catalogId: '',
    liveSearchDraft: '',
    fabricQuery: '',
    selectedFabrics: [],
    woodToneQuery: '',
    selectedWoodsAndTones: [],
    availabilityFilter: 'all',
    minStockQty: 1,
    // 1. Búsqueda por categoría
    activeMainCat: 'ALL', // 'SALAS' | 'COMEDORES' | 'RECÁMARAS' | 'COMPLEMENTOS' | 'EXTERIOR_DECO' | 'ALL'
    selectedSubs: [], // vacío + activeMainCat === 'ALL' => Todo el inventario
    // 2. Descripción
    descQuery: '',
    selectedDescTraits: [],
    descMatchMode: 'smart', // 'smart' (OR mismo grupo, AND distinto grupo) | 'all' | 'any'
    // 3. Configuración del catálogo
    docName: 'Catálogo de productos',
    clientTitle: '',
    clientNote: '',
    advisorWhatsapp: '',
    clientMode: 'none', // 'search' | 'create' | 'none' (Sin datos)
    clientQuery: '',
    clientResults: [],
    clientBusy: false,
    clientMsg: '',
    clientPhone: '',
    clientNew: { nombre: '', telefono: '', correo: '' },
    deliveryMode: 'url', // 'url' (Link Interactivo) | 'pdf' (PDF Genérico con 3 hojas iniciales CREATA + inicio en Hoja 4)
    includeIntroLogoPages: true, // 3 hojas iniciales con logotipo CREATA y catálogo en Hoja 4
    templateId: 'recuadro', // 'recuadro' | 'lista' | 'editorial' | 'tabla'
    sortMode: 'price-asc', // 'price-asc' | 'price-desc' | 'name' | 'category' | 'stock-desc'
    priceFormat: 'desde', // 'desde' | 'exacto' | 'iva' | 'descuento'
    discountPct: 0,
    qtyMode: 'exact', // 'exact' | 'available_only' | 'cap1' | 'cap3' | 'cap5' | 'hide'
    fields: {
      precio: true,
      sku: true,
      categoria: true,
      subcategoria: true,
      modelo: true,
      medidas: true,
      tela: true,
      colorTela: true,
      madera: true,
      colorMadera: false,
      muestra: true,
      cantidad: true,
      desgloseStock: false,
      piePagina: true
    },
    linkOpts: {
      requestSimilar: true,
      showStock: true,
      allowQty: true,
      allowBuy: true,
      clientFilters: true
    },
    // 4. Selección de fotos
    excludedIds: {},
    pickedSkus: {},
    unseenReplies: 0,
    catReplies: [],
    // Paso 2 (Catálogo Generado + Interacciones de Link)
    step2Crit: 'categorias',
    step2Sub: 'all',
    step2ClientSearch: '',
    zoomModal: null, // { sku, scale, img, title, sub, price }
    templatePreviewId: '', // id de plantilla para vista ampliada de referencia
    similarModalSku: '', // SKU base para ver/solicitar productos iguales
    orderCart: {}, // { [sku]: qty }
    similarRequests: {}, // { [sku]: true }
    orderModalOpen: false,
    orderClientName: ''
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

      const searchBlob = normPlain([
        r.sku, r.name, r.groupTitle, mainCat, subCat, r.rawType, r.model, r.variantLabel,
        r.measures, r.fabric, r.fabricColor, r.wood, r.woodColor, r.materials
      ].join(' '));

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
        fabricTokens: fabricTokens,
        woodToneTokens: woodToneTokens,
        traits: traits,
        priceNum: priceNum,
        bodegaQty: bod,
        pisoQty: pis,
        lpptQty: lp,
        cedisQty: Number(r.cedisQty !== undefined ? r.cedisQty : bod) || 0,
        casaQty: Number(r.casaQty) || 0,
        ptcQty: Number(r.ptcQty) || 0,
        colQty: Number(r.colQty) || 0,
        plaQty: Number(r.plaQty) || 0,
        outQty: Number(r.outQty) || 0,
        qty: qty,
        image: img,
        swatchImage: sw,
        colorBucket: inferColorBucket(r.fabricColor, r.fabric, r.wood),
        priceTier: inferPriceTier(priceNum),
        sizeGroup: inferSizeGroup(r.measures),
        availability: inferAvailabilityLabel({ bodegaQty: bod, pisoQty: pis, lpptQty: lp }),
        _searchBlob: searchBlob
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
      // Piezas marcadas con el botón "Catálogo": siempre aparecen en la selección (sección 4)
      if (state.pickedSkus[String(it.sku).toUpperCase()]) return true;
      // 1) Búsqueda libre (sobre lo que sea)
      if (activeFreeTerms.length > 0) {
        const matchesFree = activeFreeTerms.some(function (term) {
          const words = term.split(/\s+/).filter(Boolean);
          return words.every(function (w) { return it._searchBlob.indexOf(w) !== -1; });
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
    return matched.filter(function (it) { return !state.excludedIds[it.id]; });
  }

  // Codificación compacta Base64URL UTF-8 para generar Link real compartible (catalogo-cliente.html#c=...)
  function encodeBase64UrlUtf8(jsonStr) {
    try {
      const utf8Bytes = encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, function (_m, p1) {
        return String.fromCharCode(parseInt(p1, 16));
      });
      return btoa(utf8Bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) {
      return '';
    }
  }

  function buildShareableClientCatalogUrl(includedOpt) {
    const included = includedOpt || getIncludedItems();
    const fieldKeysOn = FIELD_OPTIONS.filter(function (f) { return !!state.fields[f.key]; }).map(function (f) { return f.key; });
    const linkKeysOn = LINK_OPTION_META.filter(function (lo) { return !!state.linkOpts[lo.key]; }).map(function (lo) { return lo.key; });
    const sess = (_ctx && _ctx.session) ? _ctx.session : {};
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
        (state.fields.muestra && it.swatchImage && !/^data:/i.test(String(it.swatchImage))) ? it.swatchImage : ''
      ];
    });
    const payload = {
      v: 2,
      dn: state.docName || 'Catálogo de productos',
      ct: state.clientTitle || '',
      cn: state.clientNote || '',
      wa: state.advisorWhatsapp || String(sess.whatsapp || sess.celular || sess.telefono || '').replace(/\D+/g, ''),
      cid: state.catalogId || '',
      an: String(sess.nombre || '').trim(),
      st: String(sess.erpStore || sess.branchLabel || '').trim(),
      tp: state.templateId,
      sm: state.sortMode,
      pf: state.priceFormat,
      dp: Number(state.discountPct) || 0,
      qm: state.qtyMode,
      bp: state.includeIntroLogoPages ? 1 : 0,
      f: fieldKeysOn,
      lo: linkKeysOn,
      s: included.map(function (it) { return it.sku; }),
      d: compactItems
    };
    const encoded = encodeBase64UrlUtf8(JSON.stringify(payload));
    let baseUrl = PUBLIC_CANONICAL_CLIENT_URL;
    try {
      if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
        baseUrl = new URL('./catalogo-cliente.html', window.location.href).href.split('#')[0].split('?')[0];
      }
    } catch (e) {}
    return baseUrl + '#c=' + encoded;
  }


  // ---- Nombre del PDF del catálogo (Configuración) ----
  const CATALOG_PDF_NAME_KEY = 'creata_inv_pdf_catalog_name_v1';
  const CATALOG_PDF_DEFAULT_PREFIX = 'Catalogo-de-productos-CREATA-muebles';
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

  // ---- Historial de catálogos + ventana pequeña de resultado ----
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
      (inc || []).map(function (it) { return it.sku; }).sort(), state.templateId, state.deliveryMode, state.docName,
      state.clientTitle, state.sortMode, state.priceFormat, state.discountPct, state.qtyMode,
      Object.keys(state.fields).filter(function (k) { return state.fields[k]; }),
      Object.keys(state.linkOpts).filter(function (k) { return state.linkOpts[k]; }),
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
        id: h.id, fecha: h.fecha || loc.fecha || '', tipo: String(h.tipo || loc.tipo || 'URL').toUpperCase(),
        nombre: h.nombre || loc.nombre || '', cliente: h.cliente || loc.cliente || '', asesor: h.asesor || loc.asesor || '',
        productos: h.productos || loc.productos || 0, estatus: h.estatus || loc.estatus || 'SIN RESPUESTA',
        fechaRespuesta: h.fechaRespuesta || '', url: h.url || loc.url || ''
      });
    });
    return Object.keys(byId).map(function (k) { return byId[k]; }).sort(function (a, b) {
      return String(b.id).localeCompare(String(a.id));
    });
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

  function refreshResultHistory() {
    if (!_ctx || typeof _ctx.catalogApi !== 'function') return;
    _ctx.catalogApi('list', { mine: true }).then(function (res) {
      if (!state.resultModal || !res || !res.ok) return;
      state.resultModal.history = mergeCatalogHistory(res.items);
      render();
    }).catch(function () {});
  }
  function openResultModalForNewCatalog() {
    const inc = getIncludedItems();
    const sess = (_ctx && _ctx.session) ? _ctx.session : {};
    const sig = catalogSignature(inc);
    const prev = readLocalCatalogHistory().find(function (h) { return h && h.sig === sig && h.url; });
    if (prev) {
      state.catalogId = prev.id;
      state.resultModal = { tab: '', history: mergeCatalogHistory([]), currentUrl: prev.url };
      return;
    }
    state.catalogId = genCatalogId();
    const tipo = state.deliveryMode === 'url' ? 'URL' : 'PDF';
    const url = buildShareableClientCatalogUrl(inc);
    const entry = {
      id: state.catalogId, fecha: new Date().toLocaleString('es-MX'), tipo: tipo,
      nombre: state.docName, cliente: state.clientTitle || '', asesor: String(sess.nombre || ''),
      productos: inc.length, estatus: 'SIN RESPUESTA', fechaRespuesta: '', url: url,
      sig: sig, plantilla: ((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || {}).short || '')
    };
    const local = readLocalCatalogHistory();
    local.unshift(entry);
    writeLocalCatalogHistory(local);
    state.resultModal = { tab: '', history: mergeCatalogHistory([]), currentUrl: url };
    if (_ctx && typeof _ctx.catalogApi === 'function') {
      _ctx.catalogApi('register', {
        catalogId: state.catalogId, tipo: tipo, docName: state.docName, clientTitle: state.clientTitle,
        whatsapp: state.advisorWhatsapp, count: inc.length, url: url
      }).then(function () { refreshResultHistory(); }).catch(function () {});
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
      else if (!res || !res.ok) { state.clientMsg = (res && res.error) || 'S Mueblería no respondió.'; state.clientResults = []; }
      else {
        state.clientResults = Array.isArray(res.clients) ? res.clients.slice(0, 15) : [];
        state.clientMsg = state.clientResults.length ? '' : 'Sin coincidencias.';
      }
    } catch (e) { state.clientMsg = 'S Mueblería no respondió.'; state.clientResults = []; }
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
      }
    } catch (e) { state.clientMsg = 'No fue posible registrar al cliente.'; }
    state.clientBusy = false;
    render();
  }

  function renderResultModalHtml() {
    const rm = state.resultModal;
    const isUrl = state.deliveryMode === 'url';
    const tab = rm.tab;
    const list = (rm.history || []).filter(function (h) { return tab === 'pdf' ? h.tipo === 'PDF' : h.tipo === 'URL'; });
    const rows = list.slice(0, 25).map(function (h) {
      const replied = /RESPOND/i.test(String(h.estatus || ''));
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;border-bottom:1px solid #EFECE6;">
          <div style="min-width:0;flex:1;">
            <strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(h.nombre || h.id)}</strong>
            <span style="color:var(--cc-muted);display:block;overflow-wrap:anywhere;">${escapeHtml([fmtHistDate(h.fecha), h.productos ? (h.productos + ' productos') : '', h.plantilla, h.cliente ? ('Cliente: ' + h.cliente) : '', h.asesor].filter(Boolean).join(' · '))}</span>
          </div>
          ${tab === 'url' ? `<span class="ccat-mini-chip ${replied ? 'is-on' : ''}" title="${escapeHtml(h.fechaRespuesta || '')}">${replied ? 'Respondió' : 'Sin respuesta'}</span>` : ''}
          <button type="button" class="ccat-btn" data-ccat-action="${tab === 'url' ? 'result-hist-copy' : 'result-hist-download'}" data-id="${escapeHtml(h.id)}">${tab === 'url' ? 'Copiar' : 'Descargar'}</button>
        </div>`;
    }).join('');
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-result">
        <div class="ccat-modal" style="max-width:440px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <strong class="ccat-title-sz">${escapeHtml(state.docName)}</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-result" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;overflow-y:auto;">
            <div style="display:flex;gap:6px;">
              <button type="button" class="ccat-btn ${tab === 'pdf' ? 'ccat-btn-gold' : ''}" style="flex:1;" data-ccat-action="result-tab" data-tab="pdf">Ver PDF</button>
              <button type="button" class="ccat-btn ${tab === 'url' ? 'ccat-btn-gold' : ''}" style="flex:1;" data-ccat-action="result-tab" data-tab="url">Ver URL${replyBadgeHtml()}</button>
            </div>
            ${tab ? `<div style="max-height:200px;overflow-y:auto;">${rows || ''}</div>` : ''}
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${isUrl
                ? `<button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-copy-url">Copiar URL</button>`
                : `<button type="button" class="ccat-btn ccat-btn-dark" style="flex:1;" data-ccat-action="result-download-pdf">Descargar PDF</button>`}
            </div>
            <div style="display:flex;gap:6px;">
              <input type="tel" id="ccatResultPhone" class="ccat-input" maxlength="24" placeholder="" value="${escapeHtml(String(state.clientPhone || '').replace(/\D+/g, ''))}">
              <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="result-send">Enviar al cliente</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderHistModalHtml() {
    const hm = state.histModal;
    const list = (hm.history || []).slice(0, 60);
    const rows = list.map(function (h) {
      const replied = /RESPOND/i.test(String(h.estatus || ''));
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;border-bottom:1px solid #EFECE6;">
          <div style="min-width:0;flex:1;">
            <strong style="display:block;overflow-wrap:anywhere;">${escapeHtml(h.nombre || h.id)}</strong>
            <span style="color:var(--cc-muted);display:block;overflow-wrap:anywhere;">${escapeHtml([fmtHistDate(h.fecha), h.tipo, h.productos ? (h.productos + ' productos') : '', h.plantilla, h.cliente ? ('Cliente: ' + h.cliente) : ''].filter(Boolean).join(' · '))}</span>
            ${replied ? `<span style="display:block;overflow-wrap:anywhere;">${escapeHtml(h.respuesta || 'Respondió')}</span>` : ''}
          </div>
          <span class="ccat-mini-chip ${replied ? 'is-on' : ''}">${replied ? 'Respondió' : 'Sin respuesta'}</span>
          ${h.url ? `<button type="button" class="ccat-btn" data-ccat-action="hist-copy" data-id="${escapeHtml(h.id)}">Copiar</button>` : ''}
        </div>`;
    }).join('');
    return `
      <div class="ccat-overlay ccat-no-print" data-ccat-action="close-hist">
        <div class="ccat-modal" style="max-width:480px;" onclick="event.stopPropagation()">
          <div class="ccat-modal-head">
            <strong class="ccat-title-sz">Historial</strong>
            <button type="button" class="ccat-modal-close" data-ccat-action="close-hist" aria-label="Cerrar">✕</button>
          </div>
          <div style="padding:10px 12px;max-height:70vh;overflow-y:auto;">${rows || '<div style="text-align:center;color:var(--cc-muted);padding:12px;">Sin catálogos.</div>'}</div>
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
      .ccat-checks-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      @media (max-width: 920px) {
        .ccat-checks-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 480px) {
        .ccat-checks-grid { grid-template-columns: 1fr; }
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
      }
      .ccat-check-pill input {
        accent-color: var(--cc-dark);
        margin: 0;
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
        height: 112px;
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
      /* 4. Productos y fotos del catálogo */
      .ccat-photos-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
        gap: 8px;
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
      /* Plantillas Paso 2 */
      .ccat-grid-recuadro {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 920px) {
        .ccat-grid-recuadro { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .ccat-grid-recuadro { grid-template-columns: 1fr; }
      }
      .ccat-item-card {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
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
      }
      .ccat-dossier-row {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        padding: 10px;
        margin-bottom: 8px;
        display: grid;
        grid-template-columns: 170px 1fr 165px;
        gap: 12px;
        align-items: center;
      }
      @media (max-width: 780px) {
        .ccat-dossier-row { grid-template-columns: 1fr; }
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
      @media (max-width: 760px) {
        .ccat-editorial-row { grid-template-columns: 1fr; }
      }
      .ccat-comp-table-wrap {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow-x: auto;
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

  // Ayuda visual en miniatura con 1 foto real de referencia para cada una de las 4 plantillas
  function renderTemplateVisualReferenceHtml(tplId, refImg, refItem) {
    const img = escapeHtml(refImg || PLACEHOLDER_SVG);
    const sw = escapeHtml((refItem && refItem.swatchImage) || refImg || PLACEHOLDER_SVG);
    const title = escapeHtml((refItem && refItem.name) ? refItem.name.slice(0, 18) : 'SALA CREATA');
    const price = escapeHtml(refItem ? formatItemPrice(refItem) : '$24,900.00');

    if (tplId === 'recuadro') {
      return `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;height:100%;align-items:stretch;">
          ${[0, 1, 2].map(function () {
            return `<div style="border:1px solid #E6E1D8;border-radius:5px;padding:3px;display:flex;flex-direction:column;justify-content:space-between;background:#FAF8F4;">
              <div style="height:48px;background:#FFF;border-radius:3px;display:flex;align-items:center;justify-content:center;padding:2px;">
                <img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;">
              </div>
              <div style="height:5px;background:#252C32;border-radius:2px;width:78%;margin-top:2px;"></div>
              <div style="height:5px;background:#A38251;border-radius:2px;width:55%;"></div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'lista') {
      return `
        <div style="display:flex;flex-direction:column;gap:5px;height:100%;justify-content:center;">
          ${[0, 1].map(function () {
            return `<div style="border:1px solid #E6E1D8;border-radius:5px;padding:4px;display:grid;grid-template-columns:44px 1fr 42px;gap:5px;align-items:center;background:#FAF8F4;">
              <div style="height:36px;background:#FFF;border-radius:3px;display:flex;align-items:center;justify-content:center;"><img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;"></div>
              <div>
                <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</div>
                <div style="display:flex;align-items:center;gap:3px;margin-top:2px;">
                  <img src="${sw}" alt="" style="width:10px;height:10px;border-radius:50%;object-fit:cover;">
                  <span style="height:4px;background:#CFC7B8;border-radius:2px;width:46px;display:inline-block;"></span>
                </div>
              </div>
              <div style="background:#252C32;color:#FFF;border-radius:4px;height:28px;display:flex;align-items:center;justify-content:center;font-weight:800;">$</div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'editorial') {
      return `
        <div style="border:1px solid #E6E1D8;border-radius:6px;height:100%;display:grid;grid-template-columns:1.1fr 1fr;overflow:hidden;background:#FAF8F4;">
          <div style="background:#FFF;padding:4px;display:flex;align-items:center;justify-content:center;border-right:1px solid #EFECE6;">
            <img src="${img}" alt="" style="max-width:100%;max-height:84px;object-fit:contain;">
          </div>
          <div style="padding:6px;display:flex;flex-direction:column;justify-content:center;gap:4px;">
            <span style="color:#A38251;font-weight:800;">LOOKBOOK</span>
            <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</strong>
            <span style="color:#252C32;font-weight:800;">${price}</span>
          </div>
        </div>`;
    }
    return `
      <div style="border:1px solid #E6E1D8;border-radius:5px;overflow:hidden;height:100%;background:#FFF;">
        <div style="background:#252C32;color:#FFF;padding:3px 6px;display:grid;grid-template-columns:28px 1fr 44px;gap:4px;font-weight:800;">
          <span>FOTO</span><span>MODELO</span><span>PRECIO</span>
        </div>
        ${[0, 1].map(function () {
          return `<div style="padding:4px 6px;border-bottom:1px solid #EFECE6;display:grid;grid-template-columns:28px 1fr 44px;gap:4px;align-items:center;">
            <img src="${img}" alt="" style="width:24px;height:24px;object-fit:contain;border:1px solid #EFECE6;border-radius:3px;">
            <span style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</span>
            <span style="font-weight:800;color:#A38251;">$$$</span>
          </div>`;
        }).join('')}
      </div>`;
  }

  function renderInteractiveLinkBar(it) {
    if (state.deliveryMode !== 'url') return '';
    const lo = state.linkOpts;
    const curQty = Math.max(0, Number(state.orderCart[it.sku]) || 0);
    const simActive = !!state.similarRequests[it.sku];

    const parts = [];
    if (lo.requestSimilar) {
      parts.push(`<button type="button" class="ccat-btn ${simActive ? 'ccat-btn-gold' : ''}" data-ccat-action="open-similar" data-sku="${escapeHtml(it.sku)}">${simActive ? '✓ Iguales solicitado' : '✨ Productos iguales'}</button>`);
    }
    if (lo.allowQty) {
      parts.push(`
        <div class="ccat-qty-stepper" aria-label="Cantidad">
          <button type="button" data-ccat-action="cart-dec" data-sku="${escapeHtml(it.sku)}">−</button>
          <span>${curQty || 1}</span>
          <button type="button" data-ccat-action="cart-inc" data-sku="${escapeHtml(it.sku)}">+</button>
        </div>
      `);
    }
    if (lo.allowBuy) {
      parts.push(`
        <button type="button" class="ccat-btn ${curQty > 0 ? 'ccat-btn-soft-ok' : 'ccat-btn-dark'}" data-ccat-action="cart-buy" data-sku="${escapeHtml(it.sku)}">
          ${curQty > 0 ? ('✓ En pedido (' + curQty + ')') : '🛒 Comprar / Solicitar'}
        </button>
      `);
    }
    if (!parts.length) return '';
    return `<div class="ccat-link-actions ccat-no-print">${parts.join('')}</div>`;
  }

  function renderStep1Html() {
    const matched = getMatchedItems();
    const included = getIncludedItems(matched);
    const cols = getDynamicCategoryColumns();
    const refSampleItem = included[0] || matched[0] || state.allItems[0] || null;
    const refSampleImg = refSampleItem ? refSampleItem.image : PLACEHOLDER_SVG;

    const topFabrics = collectRankedTokens(state.allItems, 'fabricTokens', state.fabricQuery, 18);
    const topWoodTones = collectRankedTokens(state.allItems, 'woodToneTokens', state.woodToneQuery, 18);

    // Conteos vivos de categorías
    const countBySub = {};
    for (let i = 0; i < state.allItems.length; i++) {
      const s = state.allItems[i].subCategory;
      countBySub[s] = (countBySub[s] || 0) + 1;
    }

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

    return `
      <header class="ccat-topbar ccat-no-print">
        <div class="ccat-topbar-left"></div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="ccat-btn" data-ccat-action="open-hist">Historial${replyBadgeHtml()}</button>
          <button type="button" class="ccat-btn" data-ccat-action="reset-filters">↺ Limpiar filtros</button>
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-module">← Volver</button>
        </div>
      </header>

      <div class="ccat-container">
        <!-- FILTROS BÁSICOS: DIVIDIDO EN 4 BÚSQUEDAS -->
        <section class="ccat-card" aria-label="Filtros básicos">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">Filtros básicos</span>
              <h3 class="ccat-sec-title">4 búsquedas rápidas combinables</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Inventario disponible: ${state.allItems.length} SKUs</span>
          </div>

          <div class="ccat-basic-grid">
            <!-- Búsqueda 1: Sobre lo que sea -->
            <div class="ccat-basic-box">
              <div class="ccat-basic-lbl">1. Búsqueda general (lo que sea)</div>
              <div style="display:flex;gap:5px;">
                <input type="search" id="ccatFreeSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.liveSearchDraft)}">
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="add-free-term">+</button>
              </div>
              ${state.searchTerms.length ? `
                <div style="display:flex;flex-wrap:wrap;gap:4px;">
                  ${state.searchTerms.map(function (t, idx) {
                    return `<button type="button" class="ccat-tag-active" data-ccat-action="remove-free-term" data-idx="${idx}">${escapeHtml(t)} ✕</button>`;
                  }).join('')}
                </div>
              ` : '<div style="color:var(--cc-muted);">Filtra por cualquier palabra o SKU.</div>'}
            </div>

            <!-- Búsqueda 2: Todas las telas -->
            <div class="ccat-basic-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span class="ccat-basic-lbl">2. Todas las telas</span>
                ${state.selectedFabrics.length ? `<button type="button" class="ccat-mini-chip" data-ccat-action="clear-fabrics">Limpiar (${state.selectedFabrics.length})</button>` : ''}
              </div>
              <input type="search" id="ccatFabricSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.fabricQuery)}">
              ${state.selectedFabrics.length ? `
                <div style="display:flex;flex-wrap:wrap;gap:4px;">
                  ${state.selectedFabrics.map(function (f) {
                    return `<button type="button" class="ccat-tag-active" data-ccat-action="toggle-fabric" data-val="${escapeHtml(f)}">${escapeHtml(f)} ✕</button>`;
                  }).join('')}
                </div>
              ` : ''}
              <div class="ccat-chip-pool">
                ${topFabrics.length ? topFabrics.map(function (f) {
                  const on = state.selectedFabrics.indexOf(f.label) !== -1;
                  return `<button type="button" class="ccat-mini-chip ${on ? 'is-on' : ''}" data-ccat-action="toggle-fabric" data-val="${escapeHtml(f.label)}">${escapeHtml(f.label)} (${f.count})</button>`;
                }).join('') : '<span style="color:var(--cc-muted);">Sin coincidencias de tela</span>'}
              </div>
            </div>

            <!-- Búsqueda 3: Acabados de maderas y tonos -->
            <div class="ccat-basic-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span class="ccat-basic-lbl">3. Acabados de maderas y tonos</span>
                ${state.selectedWoodsAndTones.length ? `<button type="button" class="ccat-mini-chip" data-ccat-action="clear-woods">Limpiar (${state.selectedWoodsAndTones.length})</button>` : ''}
              </div>
              <input type="search" id="ccatWoodSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.woodToneQuery)}">
              ${state.selectedWoodsAndTones.length ? `
                <div style="display:flex;flex-wrap:wrap;gap:4px;">
                  ${state.selectedWoodsAndTones.map(function (w) {
                    return `<button type="button" class="ccat-tag-active" data-ccat-action="toggle-wood" data-val="${escapeHtml(w)}">${escapeHtml(w)} ✕</button>`;
                  }).join('')}
                </div>
              ` : ''}
              <div class="ccat-chip-pool">
                ${topWoodTones.length ? topWoodTones.map(function (w) {
                  const on = state.selectedWoodsAndTones.indexOf(w.label) !== -1;
                  return `<button type="button" class="ccat-mini-chip ${on ? 'is-on' : ''}" data-ccat-action="toggle-wood" data-val="${escapeHtml(w.label)}">${escapeHtml(w.label)} (${w.count})</button>`;
                }).join('') : '<span style="color:var(--cc-muted);">Sin coincidencias de acabado/tono</span>'}
              </div>
            </div>

            <!-- Búsqueda 4: Por stock -->
            <div class="ccat-basic-box">
              <div class="ccat-basic-lbl">4. Por stock y ubicación</div>
              <select id="ccatStockLocSelect" class="ccat-select" aria-label="Filtrar por ubicación de stock">
                ${STOCK_LOCATION_OPTIONS.map(function (opt) {
                  return `<option value="${opt.value}" ${state.availabilityFilter === opt.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`;
                }).join('')}
              </select>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:2px;">
                <span style="font-weight:700;color:var(--cc-ink-2);">Cantidad mínima:</span>
                <div style="display:flex;gap:3px;flex-wrap:wrap;">
                  ${[1, 2, 4, 6, 10].map(function (n) {
                    return `<button type="button" class="ccat-mini-chip ${state.minStockQty === n ? 'is-on' : ''}" data-ccat-action="set-min-stock" data-qty="${n}">${n}+</button>`;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- SECCIÓN 1: BÚSQUEDA POR CATEGORÍA -->
        <section class="ccat-card" aria-label="1. Búsqueda por categoría">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">1</span>
              <h3 class="ccat-sec-title">1. Búsqueda por categoría</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ${(state.activeMainCat === 'ALL' && !state.selectedSubs.length) ? 'ccat-btn-dark' : ''}" data-ccat-action="select-all-categories">Todo el inventario</button>
              ${state.selectedSubs.length ? `<button type="button" class="ccat-btn" data-ccat-action="clear-subcategories">Limpiar categorías (${state.selectedSubs.length})</button>` : ''}
            </div>
          </div>

          <div class="ccat-cat-cols">
            ${cols.map(function (col) {
              const colActive = state.activeMainCat === col.id;
              return `
                <div class="ccat-cat-col ${colActive ? 'is-col-active' : ''}">
                  <button type="button" class="ccat-cat-col-head" data-ccat-action="select-main-cat" data-cat="${escapeHtml(col.id)}" title="${escapeHtml(col.title)}">
                    <span>${escapeHtml(col.label)}</span>
                    <span>${colActive ? '●' : '○'}</span>
                  </button>
                  <div class="ccat-sub-list">
                    ${col.subs.map(function (sub) {
                      const isOn = state.selectedSubs.indexOf(sub) !== -1;
                      const cnt = countBySub[sub] || 0;
                      return `
                        <button type="button" class="ccat-sub-btn ${isOn ? 'is-on' : ''}" data-ccat-action="toggle-sub-cat" data-cat="${escapeHtml(col.id)}" data-sub="${escapeHtml(sub)}">
                          <span>${isOn ? '✓ ' : ''}${escapeHtml(sub)}</span>
                          ${cnt > 0 ? `<span style="opacity:0.75;">${cnt}</span>` : ''}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <!-- SECCIÓN 2: DESCRIPCIÓN -->
        <section class="ccat-card" aria-label="2. Descripción">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">2</span>
              <h3 class="ccat-sec-title">2. Descripción</h3>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'smart' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="smart" title="Combina características distintas y agrupa equivalentes">Modo inteligente</button>
              <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'all' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="all">Coincidir todas</button>
              <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'any' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="any">Cualquiera</button>
              ${state.selectedDescTraits.length || state.descQuery ? `<button type="button" class="ccat-btn" data-ccat-action="clear-desc-traits">Limpiar descripción</button>` : ''}
            </div>
          </div>

          <div style="margin-bottom:8px;max-width:420px;">
            <input type="search" id="ccatDescSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.descQuery)}">
          </div>

          <div class="ccat-desc-grid">
            ${visibleTraits.length ? visibleTraits.map(function (tr) {
              const on = state.selectedDescTraits.indexOf(tr.id) !== -1;
              const cnt = traitCounts[tr.id] || 0;
              return `<button type="button" class="ccat-mini-chip ${on ? 'is-on' : ''}" data-ccat-action="toggle-desc-trait" data-trait="${escapeHtml(tr.id)}">${on ? '✓ ' : ''}${escapeHtml(tr.label)} (${cnt})</button>`;
            }).join('') : '<span style="color:var(--cc-muted);">Escribe cualquier detalle arriba o amplía los filtros para ver más etiquetas descriptivas.</span>'}
          </div>
        </section>

        <!-- SECCIÓN 3: CONFIGURACIÓN DEL CATÁLOGO -->
        <section class="ccat-card" aria-label="3. Configuración del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">3</span>
              <h3 class="ccat-sec-title">3. Configuración del catálogo</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Personalización máxima · Link Interactivo y PDF Genérico</span>
          </div>

          <!-- 3A. Nombre del documento y datos comerciales -->
          <div class="ccat-cfg-grid-4">
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">¿Cómo quieres que se llame el documento?</label>
              <input type="text" id="ccatDocNameInput" class="ccat-input" maxlength="90" placeholder="Catálogo de productos" value="${escapeHtml(state.docName)}">
            </div>
            <div style="grid-column:1 / -1;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'search' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="search">Buscar cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'create' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="create">Crear cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'none' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="none">Sin datos</button>
              </div>
              ${renderClientPanelHtml()}
            </div>
          </div>

          <!-- 3B. Tipo de catálogo: Link Interactivo vs PDF Genérico (con 3 hojas iniciales CREATA y arranque en Hoja 4) -->
          <div class="ccat-delivery-grid">
            <div class="ccat-delivery-card ${state.deliveryMode === 'url' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="url">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">🔗 Tipo Link Interactivo (Web / App / URL)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'url' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'url' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Permite al cliente hacer aumento en las fotos, solicitar productos iguales, ver stock, elegir cantidad y comprar / enviar su solicitud.</p>
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
                ${LINK_OPTION_META.map(function (lo) {
                  return `
                    <label class="ccat-check-pill" onclick="event.stopPropagation()">
                      <input type="checkbox" data-ccat-linkopt="${lo.key}" ${state.linkOpts[lo.key] ? 'checked' : ''}>
                      <span>${escapeHtml(lo.label)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="ccat-delivery-card ${state.deliveryMode === 'pdf' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="pdf">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">📄 Tipo PDF Genérico (Imprimible / Descargable)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'pdf' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'pdf' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Incluye las <strong>3 hojas de información inicial</strong> con el logotipo oficial de <strong>CREATA MUEBLES</strong> (Hojas 1, 2 y 3) y comienza el catálogo de productos exactamente en la <strong>Hoja 4</strong>.</p>
              <label class="ccat-check-pill" onclick="event.stopPropagation()">
                <input type="checkbox" id="ccatIntroPagesCheck" ${state.includeIntroLogoPages ? 'checked' : ''}>
                <span>Incluir Hojas 1, 2 y 3 con logotipo CREATA e iniciar catálogo en Hoja 4</span>
              </label>
            </div>
          </div>

          <!-- 3C. Personalización máxima: ¿Qué información llevar? + Orden + Precio + Cantidad -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>¿Qué información deseas llevar en el catálogo?</strong>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Descuento opcional (%)</label>
              <input type="number" id="ccatDiscountPctInput" class="ccat-input" min="0" max="95" step="1" value="${Number(state.discountPct) || 0}" ${state.priceFormat === 'descuento' ? '' : 'title="Selecciona Aplicar descuento (%) en Formato de precio para activarlo"'}>
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Visualización de cantidad</label>
              <select id="ccatQtyModeSelect" class="ccat-select">
                <option value="exact" ${state.qtyMode === 'exact' ? 'selected' : ''}>Cantidad real disponible</option>
                <option value="available_only" ${state.qtyMode === 'available_only' ? 'selected' : ''}>Solo leyenda "DISPONIBLE"</option>
                <option value="cap1" ${state.qtyMode === 'cap1' ? 'selected' : ''}>Tope máx. 1 PZA</option>
                <option value="cap3" ${state.qtyMode === 'cap3' ? 'selected' : ''}>Tope máx. 3 PZAS</option>
                <option value="cap5" ${state.qtyMode === 'cap5' ? 'selected' : ''}>Tope máx. 5 PZAS</option>
                <option value="hide" ${state.qtyMode === 'hide' ? 'selected' : ''}>Ocultar cantidad</option>
              </select>
            </div>
          </div>

          <!-- 3D. ¿Qué tipo de catálogo o plantilla deseas? (Con 1 foto de referencia visual en cada opción) -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>¿Qué tipo de catálogo o plantilla deseas? (Ayuda visual con foto de referencia)</strong>
              <span style="color:var(--cc-muted);">Haz clic en una plantilla para elegirla o en 🔍 para ampliar el ejemplo</span>
            </div>
            <div class="ccat-tpl-grid">
              ${TEMPLATE_OPTIONS.map(function (tpl) {
                const isOn = state.templateId === tpl.id;
                return `
                  <div class="ccat-tpl-card ${isOn ? 'is-on' : ''}" data-ccat-action="set-template" data-tpl="${tpl.id}">
                    <div class="ccat-tpl-ref-stage">
                      <button type="button" class="ccat-tpl-ref-zoom" data-ccat-action="preview-template-ref" data-tpl="${tpl.id}" title="Ver ejemplo visual ampliado">🔍 Ejemplo</button>
                      ${renderTemplateVisualReferenceHtml(tpl.id, refSampleImg, refSampleItem)}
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

        <!-- SECCIÓN 4: SELECCIONAR TODAS O DESELECCIONAR LAS FOTOS -->
        <section class="ccat-card" aria-label="4. Selección de fotos del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">4</span>
              <h3 class="ccat-sec-title">4. Fotos y productos a incluir (${included.length} seleccionados de ${matched.length})</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="include-all">✓ Seleccionar todas las fotos</button>
              <button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all">✕ Deseleccionar todas las fotos</button>
            </div>
          </div>

          ${visibleItems.length ? `
            <div class="ccat-photos-grid">
              ${visibleItems.map(function (it) {
                const isInc = !state.excludedIds[it.id];
                return `
                  <article class="ccat-photo-card ${isInc ? 'is-included' : 'is-excluded'}" data-ccat-action="toggle-item" data-id="${escapeHtml(it.id)}">
                    <span class="ccat-photo-check">${isInc ? '✓' : ''}</span>
                    <button type="button" class="ccat-photo-zoom-btn" data-ccat-action="open-zoom" data-sku="${escapeHtml(it.sku)}" title="Aumentar foto">🔍</button>
                    <div class="ccat-photo-thumb">
                      <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    </div>
                    <div style="padding:7px 8px;">
                      <div style="font-weight:800;color:var(--cc-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)} · ${escapeHtml(it.subCategory)}</div>
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:3px;">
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
                <button type="button" class="ccat-btn" data-ccat-action="show-more-live">Mostrar más fotos (${matched.length - _liveRenderLimit} restantes)</button>
              </div>
            ` : ''}
          ` : `
            <div style="padding:22px;text-align:center;color:var(--cc-muted);font-weight:700;">
              No hay productos que coincidan con los filtros actuales. Ajusta o limpia algún filtro arriba.
            </div>
          `}
        </section>
      </div>

      <!-- BOTÓN INFERIOR: GENERAR CATÁLOGO -->
      <div class="ccat-bottom-bar ccat-no-print">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>Documento:</strong> <span>${escapeHtml(state.docName || 'Catálogo de productos')}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span>${state.deliveryMode === 'url' ? '🔗 Link Interactivo' : '📄 PDF Genérico (3 hojas logo + Hoja 4)'}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span>${escapeHtml((TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templateId; }) || TEMPLATE_OPTIONS[0]).short)}</span>
        </div>
        <button type="button" id="ccatGenerateCatalogBtn" class="ccat-btn ccat-btn-gold" style="padding:8px 18px;font-weight:800;" data-ccat-action="go-step2">
          Generar Catálogo (${included.length} productos) →
        </button>
      </div>
    `;
  }

  function renderIntroThreePagesHtml() {
    if (state.deliveryMode !== 'pdf' || !state.includeIntroLogoPages) return '';
    const logoSrc = getSafeLogoSrc();
    return [1, 2, 3].map(function (pageNum) {
      return `
        <section class="ccat-intro-page" data-intro-page="${pageNum}">
          <span class="ccat-intro-page-tag ccat-no-print">Hoja ${pageNum} de 3 · Información inicial</span>
          ${logoSrc
            ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA MUEBLES" class="ccat-intro-logo">`
            : `<div class="ccat-title-sz" style="font-weight:800;letter-spacing:0.18em;color:#252C32;">CREATA MUEBLES</div>`
          }
        </section>
      `;
    }).join('');
  }

  function renderCatalogItemsByTemplate(items) {
    const f = state.fields;
    if (!items.length) {
      return `<div class="ccat-card" style="text-align:center;padding:24px;color:var(--cc-muted);font-weight:700;">No hay productos en este subfiltro.</div>`;
    }

    if (state.templateId === 'recuadro') {
      return `
        <div class="ccat-grid-recuadro">
          ${items.map(function (it) {
            const qText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? null : formatQty(it.qty);
            const bdText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? '' : formatStockBreakdown(it);
            const cells = [];
            if (f.modelo && hasVal(it.model)) cells.push(['Modelo', it.model]);
            if (f.medidas && hasVal(it.measures)) cells.push(['Medidas', it.measures]);
            if (f.tela && hasVal(it.fabric)) cells.push(['Tela', it.fabric]);
            if (f.colorTela && hasVal(it.fabricColor)) cells.push(['Color tela', it.fabricColor]);
            if (f.madera && hasVal(it.wood)) cells.push(['Madera', it.wood]);
            if (f.colorMadera && it.woodColor) cells.push(['Tono madera', it.woodColor]);
            return `
              <article class="ccat-item-card">
                <div class="ccat-item-stage" >
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  ${qText ? `<span style="position:absolute;top:7px;left:7px;padding:2px 7px;border-radius:999px;background:#252C32;color:#FFF;font-weight:800;">${escapeHtml(qText)}</span>` : ''}
                  ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:7px;right:7px;width:24px;height:24px;border-radius:50%;object-fit:cover;border:1.5px solid #FFF;box-shadow:0 1px 4px rgba(0,0,0,0.2);" onerror="this.style.display='none'">` : ''}
                </div>
                <div style="padding:9px 10px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
                  <div>
                    <h4 class="ccat-title-sz" style="margin:3px 0 4px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                    ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                    ${bdText ? `<div style="color:var(--cc-muted);font-weight:700;margin-top:2px;">${escapeHtml(bdText)}</div>` : ''}
                    ${cells.length ? `
                      <div class="ccat-spec-cells">
                        ${cells.map(function (pair) {
                          return `<div class="ccat-spec-cell"><div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(pair[0])}</div><div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pair[1])}</div></div>`;
                        }).join('')}
                      </div>
                    ` : ''}
                  </div>
                  ${renderInteractiveLinkBar(it)}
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
            const qText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? null : formatQty(it.qty);
            const bdText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? '' : formatStockBreakdown(it);
            return `
              <article class="ccat-dossier-row">
                <div style="height:132px;background:#FAF8F4;border:1px solid #EFECE6;border-radius:8px;padding:6px;display:flex;align-items:center;justify-content:center;cursor:default;" >
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div>
                  <h4 class="ccat-title-sz" style="margin:2px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;color:var(--cc-ink-2);font-weight:700;">
                    ${f.modelo && hasVal(it.model) ? `<span><strong>Modelo:</strong> ${escapeHtml(it.model)}</span>` : ''}
                    ${f.medidas && hasVal(it.measures) ? `<span><strong>Medidas:</strong> ${escapeHtml(it.measures)}</span>` : ''}
                    ${f.tela && hasVal(it.fabric) ? `<span><strong>Tela:</strong> ${escapeHtml(it.fabric)}</span>` : ''}
                    ${f.colorTela && hasVal(it.fabricColor) ? `<span><strong>Color:</strong> ${escapeHtml(it.fabricColor)}</span>` : ''}
                    ${f.madera && hasVal(it.wood) ? `<span><strong>Madera:</strong> ${escapeHtml(it.wood)}</span>` : ''}
                    ${f.colorMadera && it.woodColor ? `<span><strong>Tono:</strong> ${escapeHtml(it.woodColor)}</span>` : ''}
                  </div>
                  ${f.muestra ? `
                    <div style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:3px 8px;border-radius:999px;background:#FAF8F4;border:1px solid #EFECE6;">
                      <img src="${escapeHtml(it.swatchImage)}" alt="" style="width:16px;height:16px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'">
                      <span style="font-weight:700;">Acabado de referencia</span>
                    </div>
                  ` : ''}
                  ${renderInteractiveLinkBar(it)}
                </div>
                <div style="background:#252C32;color:#FFFFFF;border-radius:9px;padding:10px;text-align:center;">
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                  ${qText ? `<div style="margin-top:4px;color:#E1DBC5;font-weight:800;">${escapeHtml(qText)}</div>` : ''}
                  ${bdText ? `<div style="margin-top:3px;color:#CFC7B8;">${escapeHtml(bdText)}</div>` : ''}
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
            const qText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? null : formatQty(it.qty);
            const bdText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? '' : formatStockBreakdown(it);
            const imgBlock = `
              <div style="min-height:220px;background:#FFFFFF;padding:14px;display:flex;align-items:center;justify-content:center;border-right:1px solid #EFECE6;cursor:default;" >
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:210px;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>`;
            const infoBlock = `
              <div style="padding:14px;background:#FAF8F4;display:flex;flex-direction:column;justify-content:center;">
                <h4 class="ccat-title-sz" style="margin:4px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);margin-bottom:8px;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
                  ${f.modelo && hasVal(it.model) ? `<div><strong>Modelo:</strong> ${escapeHtml(it.model)}</div>` : ''}
                  ${f.medidas && hasVal(it.measures) ? `<div><strong>Medidas:</strong> ${escapeHtml(it.measures)}</div>` : ''}
                  ${f.tela && hasVal(it.fabric) ? `<div><strong>Tela:</strong> ${escapeHtml(it.fabric)}</div>` : ''}
                  ${f.colorTela && hasVal(it.fabricColor) ? `<div><strong>Color:</strong> ${escapeHtml(it.fabricColor)}</div>` : ''}
                  ${f.madera && hasVal(it.wood) ? `<div><strong>Madera:</strong> ${escapeHtml(it.wood)}</div>` : ''}
                  ${qText ? `<div><strong>Disponibilidad:</strong> ${escapeHtml(qText)}</div>` : ''}
                </div>
                ${bdText ? `<div style="margin-top:5px;color:var(--cc-muted);font-weight:700;">${escapeHtml(bdText)}</div>` : ''}
                ${renderInteractiveLinkBar(it)}
              </div>`;
            return `<article class="ccat-editorial-row">${idx % 2 === 1 ? (infoBlock + imgBlock) : (imgBlock + infoBlock)}</article>`;
          }).join('')}
        </div>
      `;
    }

    // Plantilla 4: Tabla Comparativa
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
              ${(f.cantidad && !(state.deliveryMode === 'url' && !state.linkOpts.showStock) && state.qtyMode !== 'hide') ? '<th>Stock</th>' : ''}
              ${f.precio ? '<th>Precio</th>' : ''}
              ${state.deliveryMode === 'url' ? '<th class="ccat-no-print">Acciones</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${items.map(function (it) {
              const qText = (state.deliveryMode === 'url' && !state.linkOpts.showStock) ? null : formatQty(it.qty);
              return `
                <tr>
                  <td>
                    <img src="${escapeHtml(it.image)}" alt="" style="width:44px;height:44px;object-fit:contain;border:1px solid #EFECE6;border-radius:6px;background:#FFF;cursor:default;"  onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  </td>
                  <td style="font-weight:800;color:var(--cc-dark);min-width:160px;">${escapeHtml(it.name)}</td>
                  ${f.modelo ? `<td>${escapeHtml(hasVal(it.model) ? it.model : '')}</td>` : ''}
                  ${f.medidas ? `<td>${escapeHtml(hasVal(it.measures) ? it.measures : '')}</td>` : ''}
                  ${(f.tela || f.colorTela) ? `<td>${escapeHtml([f.tela ? it.fabric : '', f.colorTela ? it.fabricColor : ''].filter(hasVal).join(' · '))}</td>` : ''}
                  ${(f.madera || f.colorMadera) ? `<td>${escapeHtml([f.madera ? it.wood : '', f.colorMadera ? it.woodColor : ''].filter(hasVal).join(' · '))}</td>` : ''}
                  ${(f.cantidad && !(state.deliveryMode === 'url' && !state.linkOpts.showStock) && state.qtyMode !== 'hide') ? `<td style="font-weight:800;white-space:nowrap;">${escapeHtml(qText || '')}</td>` : ''}
                  ${f.precio && Number(it.priceNum) > 0 ? `<td style="font-weight:800;white-space:nowrap;">${escapeHtml(formatItemPrice(it))}</td>` : ''}
                  ${state.deliveryMode === 'url' ? `<td class="ccat-no-print">${renderInteractiveLinkBar(it)}</td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderModalsOverlayHtml(included) {
    if (state.histModal) return renderHistModalHtml();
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
              <div style="display:flex;gap:6px;">
                ${state.step === 'generated' && state.deliveryMode === 'url' && state.linkOpts.requestSimilar ? `<button type="button" class="ccat-btn" data-ccat-action="open-similar" data-sku="${escapeHtml(z.sku)}">✨ Solicitar iguales</button>` : ''}
                ${state.step === 'generated' && state.deliveryMode === 'url' && state.linkOpts.allowBuy ? `<button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="cart-buy" data-sku="${escapeHtml(z.sku)}">🛒 Agregar al pedido</button>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 2) Vista previa ampliada de plantilla de referencia
    if (state.templatePreviewId) {
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templatePreviewId; }) || TEMPLATE_OPTIONS[0];
      const sample = (included && included[0]) || state.allItems[0] || null;
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:620px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">Referencia visual · ${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-preview" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;">
              <div style="height:220px;border:1px solid var(--cc-border);border-radius:10px;padding:10px;background:#FFF;">
                ${renderTemplateVisualReferenceHtml(tpl.id, sample ? sample.image : PLACEHOLDER_SVG, sample)}
              </div>
              <p style="margin:10px 0;color:var(--cc-ink-2);font-weight:600;">${escapeHtml(tpl.desc)}</p>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="ccat-btn" data-ccat-action="close-tpl-preview">Cerrar</button>
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="choose-previewed-tpl" data-tpl="${tpl.id}">✓ Elegir esta plantilla</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 3) Modal Solicitar productos iguales / similares
    if (state.similarModalSku) {
      const baseIt = state.allItems.find(function (x) { return x.sku === state.similarModalSku; });
      const pool = (included && included.length ? included : state.allItems).filter(function (x) {
        if (!baseIt || x.sku === baseIt.sku) return false;
        return x.subCategory === baseIt.subCategory || x.colorBucket === baseIt.colorBucket;
      }).slice(0, 6);
      const marked = !!state.similarRequests[state.similarModalSku];
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">✨ Productos iguales o similares a ${escapeHtml(baseIt ? baseIt.name : state.similarModalSku)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-similar" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:12px;overflow-y:auto;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;background:#FAF8F4;border:1px solid var(--cc-border);border-radius:8px;margin-bottom:10px;">
                <span>¿Deseas que tu asesor te envíe más opciones iguales en medida, tono o estilo?</span>
                <button type="button" class="ccat-btn ${marked ? 'ccat-btn-soft-ok' : 'ccat-btn-gold'}" data-ccat-action="toggle-similar-req" data-sku="${escapeHtml(state.similarModalSku)}">
                  ${marked ? '✓ Solicitud de iguales agregada' : '+ Solicitar opciones iguales'}
                </button>
              </div>
              ${pool.length ? `
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;">
                  ${pool.map(function (p) {
                    return `
                      <div style="border:1px solid var(--cc-border);border-radius:8px;padding:7px;background:#FFF;">
                        <div style="height:86px;display:flex;align-items:center;justify-content:center;margin-bottom:4px;">
                          <img src="${escapeHtml(p.image)}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;">
                        </div>
                        <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
                        <div style="font-weight:800;color:var(--cc-gold);">${escapeHtml(formatItemPrice(p))}</div>
                        <button type="button" class="ccat-btn ccat-btn-dark" style="width:100%;margin-top:5px;" data-ccat-action="cart-buy" data-sku="${escapeHtml(p.sku)}">🛒 Agregar</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : '<div style="color:var(--cc-muted);text-align:center;padding:12px;">Se notificará al asesor para enviarte alternativas equivalentes.</div>'}
            </div>
          </div>
        </div>
      `;
    }

    // 4) Resumen de Compra / Solicitud de Pedido del Link
    if (state.orderModalOpen) {
      const cartSkus = Object.keys(state.orderCart).filter(function (k) { return Number(state.orderCart[k]) > 0; });
      const simSkus = Object.keys(state.similarRequests).filter(function (k) { return !!state.similarRequests[k]; });
      let totalEst = 0;
      const linesHtml = cartSkus.map(function (sku) {
        const it = state.allItems.find(function (x) { return x.sku === sku; });
        const q = Number(state.orderCart[sku]) || 1;
        const sub = (it ? effectiveUnitPrice(it) : 0) * q;
        totalEst += sub;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #EFECE6;">
            <div>
              <strong>${escapeHtml(it ? it.name : sku)}</strong>
              <div style="color:var(--cc-muted);">SKU: ${escapeHtml(sku)} · Cant: ${q}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <strong>${escapeHtml(formatCurrencyMXN(sub))}</strong>
              <button type="button" class="ccat-btn" data-ccat-action="cart-remove" data-sku="${escapeHtml(sku)}">✕</button>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:560px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">🛒 Solicitud de compra / pedido · ${escapeHtml(state.docName)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-order-modal" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:12px;overflow-y:auto;">
              <div style="margin-bottom:8px;">
                <label style="display:block;font-weight:800;margin-bottom:3px;">Nombre del cliente (opcional)</label>
                <input type="text" id="ccatOrderClientInput" class="ccat-input" placeholder="" value="${escapeHtml(state.orderClientName || state.clientTitle)}">
              </div>
              ${linesHtml || '<div style="padding:10px;color:var(--cc-muted);">Aún no has agregado piezas con el botón Comprar.</div>'}
              ${simSkus.length ? `
                <div style="margin-top:8px;padding:7px 9px;border-radius:8px;background:#FAF8F4;border:1px solid var(--cc-border);">
                  <strong>✨ Solicitud de productos iguales para:</strong> ${escapeHtml(simSkus.join(', '))}
                </div>
              ` : ''}
              ${state.fields.precio ? `
                <div style="display:flex;justify-content:space-between;margin-top:10px;padding-top:8px;border-top:2px solid var(--cc-dark);font-weight:800;">
                  <span>Total estimado:</span>
                  <span>${escapeHtml(formatCurrencyMXN(totalEst))}</span>
                </div>
              ` : ''}
              <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px;">
                <button type="button" class="ccat-btn" data-ccat-action="copy-order-summary">📋 Copiar pedido</button>
                <button type="button" class="ccat-btn ccat-btn-gold" data-ccat-action="send-order-whatsapp">📲 Enviar por WhatsApp</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  // Generación del documento PDF imprimible con Hojas 1, 2 y 3 con logotipo CREATA + inicio del catálogo en Hoja 4
  function buildPrintablePdfHtmlDocument() {
    const included = getIncludedItems();
    const logoSrc = getSafeLogoSrc();
    const docTitle = state.docName || 'Catálogo de productos';
    const pdfFileTitle = buildCatalogPdfFileBase();
    const prevMode = state.deliveryMode;
    state.deliveryMode = 'pdf';
    const catalogBodyHtml = renderCatalogItemsByTemplate(included);
    state.deliveryMode = prevMode;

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
    .ccat-no-print, .ccat-link-actions { display: none !important; }
  </style>
</head>
<body>
  ${introPagesHtml}
  <section class="pdf-catalog-start">
    <header class="pdf-cat-head">
      <div>
        <h1 style="margin:0;font-weight:800;text-transform:uppercase;">${escapeHtml(docTitle)}</h1>
        ${state.clientTitle ? `<div style="font-weight:800;color:#A38251;">Cliente / Proyecto: ${escapeHtml(state.clientTitle)}</div>` : ''}
        ${state.clientNote ? `<div style="color:#6F6860;">${escapeHtml(state.clientNote)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:54px;object-fit:contain;">` : '<strong>CREATA MUEBLES</strong>'}
        ${state.fields.piePagina ? `<div style="color:#6F6860;font-weight:700;">Hoja ${startPage} · ${included.length} productos</div>` : ''}
      </div>
    </header>
    ${catalogBodyHtml}
  </section>
  <script>window.onload = function () { setTimeout(function () { window.focus(); window.print(); }, 320); };<\/script>
</body>
</html>`;
  }

  function openPrintableCatalogPdf() {
    const htmlDoc = buildPrintablePdfHtmlDocument();
    try {
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        const w = window.open('', '_blank');
        if (w && w.document) {
          w.document.open();
          w.document.write(htmlDoc);
          w.document.close();
          return true;
        }
      }
    } catch (e) {}
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      return true;
    }
    return false;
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

  function buildOrderTextSummary() {
    const lines = ['Hola CREATA, comparto mi selección de *' + (state.docName || 'Catálogo CREATA') + '*:'];
    if (state.orderClientName || state.clientTitle) {
      lines.push('Cliente: ' + (state.orderClientName || state.clientTitle));
    }
    Object.keys(state.orderCart).forEach(function (sku) {
      const q = Number(state.orderCart[sku]) || 0;
      if (q <= 0) return;
      const it = state.allItems.find(function (x) { return x.sku === sku; });
      lines.push('• ' + q + 'x ' + (it ? it.name : sku) + ' (SKU: ' + sku + ')' + (state.fields.precio && it ? (' — ' + formatItemPrice(it)) : ''));
    });
    const sims = Object.keys(state.similarRequests).filter(function (k) { return !!state.similarRequests[k]; });
    if (sims.length) {
      lines.push('✨ Solicito ver productos iguales/similares a SKU: ' + sims.join(', '));
    }
    return lines.join('\n');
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

    // Inputs de texto y selectores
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

      bindInputPreserveFocus('ccatFabricSearchInput', function (val) {
        state.fabricQuery = val || '';
        rerenderPreservingInput('ccatFabricSearchInput');
      });
      bindInputPreserveFocus('ccatWoodSearchInput', function (val) {
        state.woodToneQuery = val || '';
        rerenderPreservingInput('ccatWoodSearchInput');
      });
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
        state.discountPct = Math.max(0, Math.min(95, Number(val) || 0));
        if (state.discountPct > 0 && state.priceFormat !== 'descuento') {
          state.priceFormat = 'descuento';
        }
        savePrefs();
        rerenderPreservingInput('ccatDiscountPctInput');
      });
      bindInputPreserveFocus('ccatStep2SearchInput', function (val) {
        state.step2ClientSearch = val || '';
        rerenderPreservingInput('ccatStep2SearchInput');
      });
      bindInputPreserveFocus('ccatOrderClientInput', function (val) {
        state.orderClientName = val || '';
      });

      const stockSel = _mountedRoot.querySelector('#ccatStockLocSelect');
      if (stockSel && stockSel.addEventListener) {
        stockSel.addEventListener('change', function (ev) {
          state.availabilityFilter = ev.target.value || 'all';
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

  function handleAction(act, el) {
    if (!act) return;

    if (act === 'close-module') {
      if (_ctx && typeof _ctx.onClose === 'function') _ctx.onClose();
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
      _liveRenderLimit = 72;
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
        state.activeMainCat = cat;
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
    if (act === 'set-template' || act === 'set-template-step2') {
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
      showModuleToast('✓ Todas las fotos seleccionadas (' + matched.length + ')');
      render();
      return;
    }
    if (act === 'exclude-all') {
      const matched = getMatchedItems();
      for (let i = 0; i < matched.length; i++) {
        state.excludedIds[matched[i].id] = true;
      }
      showModuleToast('Fotos deseleccionadas');
      render();
      return;
    }
    if (act === 'toggle-item') {
      const id = el.getAttribute('data-id');
      if (!id) return;
      if (state.excludedIds[id]) delete state.excludedIds[id];
      else state.excludedIds[id] = true;
      render();
      return;
    }
    if (act === 'show-more-live') {
      _liveRenderLimit += 72;
      render();
      return;
    }
    if (act === 'go-step2') {
      const inc = getIncludedItems();
      if (!inc.length) {
        showModuleToast('Selecciona al menos 1 foto en la sección 4 para generar el catálogo');
        return;
      }
      openResultModalForNewCatalog();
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
          if (!state.histModal || !res || !res.ok) return;
          state.histModal.history = mergeCatalogHistory(res.items);
          markRepliesSeen(state.histModal.history);
          render();
        }).catch(function () {});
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
      if (h3 && h3.url) copyTextSafe(h3.url, '🔗 URL copiada');
      return;
    }
    if (act === 'close-result') {
      state.resultModal = null;
      render();
      return;
    }
    if (act === 'result-tab') {
      if (!state.resultModal) return;
      state.resultModal.tab = el.getAttribute('data-tab') || '';
      render();
      refreshResultHistory();
      return;
    }
    if (act === 'result-copy-url') {
      copyTextSafe(state.resultModal && state.resultModal.currentUrl ? state.resultModal.currentUrl : buildShareableClientCatalogUrl(), '🔗 URL copiada');
      return;
    }
    if (act === 'result-hist-copy') {
      const hid = el.getAttribute('data-id');
      const hh = ((state.resultModal && state.resultModal.history) || []).find(function (x) { return x.id === hid; });
      if (hh && hh.url) copyTextSafe(hh.url, '🔗 URL copiada');
      return;
    }
    if (act === 'result-hist-download') {
      const hid2 = el.getAttribute('data-id');
      const h2 = ((state.resultModal && state.resultModal.history) || []).find(function (x) { return x.id === hid2; });
      if (h2 && h2.url && typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(h2.url + '&print=1', '_blank');
      }
      return;
    }
    if (act === 'result-download-pdf') {
      openPrintableCatalogPdf();
      return;
    }
    if (act === 'result-send') {
      const phoneEl = _mountedRoot && _mountedRoot.querySelector ? _mountedRoot.querySelector('#ccatResultPhone') : null;
      const ph = String((phoneEl && phoneEl.value) || '').replace(/\D+/g, '');
      const link = (state.resultModal && state.resultModal.currentUrl) || buildShareableClientCatalogUrl();
      const msg = state.docName + ':\n' + link;
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(msg), '_blank');
      }
      return;
    }
    if (act === 'back-step1') {
      state.step = 'questions';
      render();
      return;
    }
    if (act === 'set-step2-sub') {
      state.step2Sub = el.getAttribute('data-sub') || 'all';
      render();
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
    if (act === 'open-similar') {
      state.zoomModal = null;
      state.similarModalSku = el.getAttribute('data-sku') || '';
      render();
      return;
    }
    if (act === 'close-similar') {
      state.similarModalSku = '';
      render();
      return;
    }
    if (act === 'toggle-similar-req') {
      const sku = el.getAttribute('data-sku') || '';
      if (sku) {
        if (state.similarRequests[sku]) delete state.similarRequests[sku];
        else state.similarRequests[sku] = true;
      }
      render();
      return;
    }
    if (act === 'cart-inc') {
      const sku = el.getAttribute('data-sku');
      if (sku) state.orderCart[sku] = (Number(state.orderCart[sku]) || 1) + 1;
      render();
      return;
    }
    if (act === 'cart-dec') {
      const sku = el.getAttribute('data-sku');
      if (sku) {
        const cur = Number(state.orderCart[sku]) || 1;
        if (cur <= 1) delete state.orderCart[sku];
        else state.orderCart[sku] = cur - 1;
      }
      render();
      return;
    }
    if (act === 'cart-buy') {
      const sku = el.getAttribute('data-sku');
      if (sku) {
        state.orderCart[sku] = (Number(state.orderCart[sku]) || 0) + 1;
        showModuleToast('🛒 Agregado al pedido (' + sku + ')');
      }
      render();
      return;
    }
    if (act === 'cart-remove') {
      const sku = el.getAttribute('data-sku');
      if (sku) delete state.orderCart[sku];
      render();
      return;
    }
    if (act === 'open-order-modal') {
      state.orderModalOpen = true;
      render();
      return;
    }
    if (act === 'close-order-modal' || act === 'close-overlay-bg') {
      state.zoomModal = null;
      state.templatePreviewId = '';
      state.similarModalSku = '';
      state.orderModalOpen = false;
      render();
      return;
    }
    if (act === 'copy-share-link') {
      const url = buildShareableClientCatalogUrl();
      copyTextSafe(url, '🔗 Link del catálogo copiado');
      return;
    }
    if (act === 'whatsapp-share-link') {
      const url = buildShareableClientCatalogUrl();
      const msg = 'Te comparto el catálogo interactivo *' + (state.docName || 'CREATA Muebles') + '*:\n' + url;
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
      }
      return;
    }
    if (act === 'open-client-link') {
      const url = buildShareableClientCatalogUrl();
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(url, '_blank');
      }
      return;
    }
    if (act === 'print-catalog-pdf') {
      openPrintableCatalogPdf();
      return;
    }
    if (act === 'copy-order-summary') {
      copyTextSafe(buildOrderTextSummary(), '📋 Resumen de pedido copiado');
      return;
    }
    if (act === 'send-order-whatsapp') {
      const cleanPhone = String(state.advisorWhatsapp || '').replace(/\D+/g, '');
      const waBase = cleanPhone ? ('https://wa.me/' + cleanPhone) : 'https://wa.me/';
      const txt = buildOrderTextSummary();
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(waBase + '?text=' + encodeURIComponent(txt), '_blank');
      }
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
          if (!pset[String(it.sku).toUpperCase()]) state.excludedIds[it.id] = true;
        });
      }
      state.step = 'questions';
      state.histModal = null;
      state.resultModal = null;
      state.zoomModal = null;
      state.templatePreviewId = '';
      state.similarModalSku = '';
      state.orderModalOpen = false;
      _liveRenderLimit = 72;
      render();
      refreshUnseenReplies();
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
      let w = 1; // Módulo abierto
      if (state.step === 'generated') w += 1;
      if (state.histModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.similarModalSku || state.orderModalOpen) w += 1;
      return w;
    },
    handleBackAction: function () {
      if (!_mountedRoot) return { handled: false };
      if (state.histModal || state.resultModal || state.zoomModal || state.templatePreviewId || state.similarModalSku || state.orderModalOpen) {
        state.histModal = null;
        state.resultModal = null;
        state.zoomModal = null;
        state.templatePreviewId = '';
        state.similarModalSku = '';
        state.orderModalOpen = false;
        render();
        return { handled: true };
      }
      if (state.step === 'generated') {
        state.step = 'questions';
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
    getStateSnapshot: function () {
      return {
        step: state.step,
        deliveryMode: state.deliveryMode,
        templateId: state.templateId,
        includeIntroLogoPages: state.includeIntroLogoPages,
        docName: state.docName,
        matchedCount: getMatchedItems().length,
        includedCount: getIncludedItems().length,
        resultModalOpen: Boolean(state.resultModal)
      };
    }
  };

  if (typeof window !== 'undefined') {
    window.CreataCrearCatalogoModule = CreataCrearCatalogoModule;
  }
})();
