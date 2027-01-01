// ============================================================================
// GESTOR EXCLUSIVO DE FOTOGRAFÍAS (TITULAR: kevin.reyna@grupoanipa.com)
// Hoja "1" (Col A = SKU · Col B = NOMBRE [fórmula fila 2] · Col D = LINK FOTO APP)
// Bandeja Drive "SUBIR" -> mueve a CATEGORIAS MUEBLES Y ACCESORIOS y quita de SUBIR
// ============================================================================
const OWNER_FOTOS_EMAIL_ = 'kevin.reyna@grupoanipa.com';
const SUBIR_INBOX_FOLDER_ID_ = '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p'; // SUBIR PREN — exclusivo Proyecto A / App #9
const COTIZACION_ROOT_FOLDER_ID_ = '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg'; // Cotizacipón — raíz catálogo Proyecto A (CATEGORIAS, FONDO BLANCO Y SISTEMA, MUEBLES FALTANTES ODOO, PROVEEDORES)
const PROVEDORES_K_WORK_FOLDER_ID_ = '1GU3Xvy5NofNw0KjWbiz4A4aVy3ozFPKy'; // Provedores k / COPIA_TRABAJO / PROVEDORES — origen catálogo solo-copia (nunca mover ni papelera)
const FOTOS_PROYECTO_ROOT_FOLDER_ID_ = '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi'; // Fotos de del proyeto — SOLO archivos directos nivel 0 (solo-copia; jamás subcarpetas)
const CATEGORIAS_DEST_ROOT_FOLDER_ID_ = '1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN';
const CATEGORIAS_DEST_FOLDERS_ = [
  { key: 'SALAS',        id: '1xo2z2bIE_HCscBiqFI8Ew-KhQacBElsb', name: 'FOTOS SALAS' },
  { key: 'SILLONES',     id: '1zqGnweu7T5-9f6dQoVXuT9MZTBPefSNm', name: 'FOTOS SILLONES' },
  { key: 'SOFA_CAMA',    id: '1nU1UgT78XiGo-OLrV4tIrxNKxy9CTd8_', name: 'FOTOS SOFÁ CAMA Y FUTTONES' },
  { key: 'MESA_CENTRO',  id: '1-KcgtpX7hVbsxFsejewVY7QT95Jzno_A', name: 'FOTOS MESA DE CENTRO' },
  { key: 'MESA_LATERAL', id: '1oRW0Mtpc7tKvDZjfrq4VCwhA332fV1lX', name: 'FOTOS MESA LATERALES' },
  { key: 'COMEDORES',    id: '1iaZaA1TXcGVL9WABWi656Xouzviiog6K', name: 'FOTOS COMEDORES' },
  { key: 'RECAMARAS',    id: '1LyU1n-4SsuJTuchYQmGYHRpcdu0gh2i6', name: 'FOTOS RECAMARAS' },
  { key: 'AUXILIARES',   id: '1peDTq6kj9iPZaxxYUId0Jw-MJmQN4aJ8', name: 'FOTOS DE AUXILIARES' },
  { key: 'ACCESORIOS',   id: '13mOw-BpuZSYpD55qPangEEXWuWW-1OL9', name: 'FOTOS ACCESORIOS Y ESPEJOS' },
  { key: 'INTERIOR',     id: '1mo5gn59M0m-psn0f6o9B1OtUHeCpz3S9', name: 'FOTOS INTERIOR' }
];
// Bloqueo absoluto de operaciones destructivas o de origen (list/moveTo/setTrashed/removeFile/rename) sobre Proyecto B.
// Nota: RENDER_FOTOS_ASESORES_FOLDER_ID_ (03-*.gs) solo permite createFile aditivo en inv_upload_product_photo (por petición
// del dueño), mientras este mapa impide cualquier mutación destructiva o lectura de origen desde el Gestor de Fotos.
const FORBIDDEN_PROJECT_B_FOLDER_IDS_ = {
  '1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX': 'SUBIR PROPT',
  '1rwRk-bZtb8m4Hso9pCJE1A0_QiS-rqUQ': 'SUBIDA DE FOTOS',
  '1lfq8VBF1q-Kg9m6_qd2GU5zxwEywYw_B': 'fotos odoo',
  '10UIhDWLKL0ySmzdcMemA5K5831YozuBa': 'fotos odoo / FOTOS MUEBLES',
  '1z-Ne0hBzXIi1dTfJOxtz1kUUPYQQNpTR': 'fotos odoo / FOTOS ACCESORIOS Y ESPEJOS',
  '12gsKZVs6rFonOO8CIxokuE73bxhq8tS9': 'fotos odoo / FOTOS TELAS',
  '13inkyy1ZfGn7yD0ceSr6RSMquaA3OBO1': 'fotos odoo / OTROS',
  '1JKJPXcnPFPeoUOo_mBIUyl_KXM0Fn3Ul': 'TELAS',
  '1Jq2u1A6-xKi1YigUYSIzLauUww_RJ5Lx': 'MADERAS'
};

// Enmienda acotada de [BLOQUEADO-12] (autorizada por Kevin 2026-12-16):
// Destinos explícitamente autorizados ÚNICAMENTE para copia espejo aditiva (makeCopy) con deduplicación por nombre.
// JAMÁS usar para moveTo, setTrashed, removeFile, rename ni lectura de bandeja/galería en Proyecto A.
const PROJECT_B_MIRROR_PROP_KEY_ = 'ENABLE_PROJECT_B_MIRROR_V1';
const PROJECT_B_MIRROR_TARGETS_ = {
  COMEDORES:    { id: '1VoSgmvzR0NlUAVCb8ggpfF651EwmmCWU', name: 'FOTOS MUEBLES / FOTOS COMEDORES', type: 'mueble' },
  AUXILIARES:   { id: '1cfjnmXl7yAtHhb9fHuUx8O6lbSN8bvt3', name: 'FOTOS MUEBLES / FOTOS DE AUXILIARES', type: 'mueble' },
  MESA_CENTRO:  { id: '1s9LoNLrpvYk9h7xba-0kOkf6LPPiEcsW', name: 'FOTOS MUEBLES / FOTOS MESA DE CENTRO', type: 'mueble' },
  MESA_LATERAL: { id: '1AW93jhocmw3ZvBioQnTHWzJzzNvVUoHF', name: 'FOTOS MUEBLES / FOTOS MESA LATERALES', type: 'mueble' },
  RECAMARAS:    { id: '1rUIaaV2oqVRer7057EjX-KLFzDm3hFLF', name: 'FOTOS MUEBLES / FOTOS RECAMARAS', type: 'mueble' },
  SALAS:        { id: '1djnS7Gh0jm7CjSmnd6Eu-JUGnlIPFwHx', name: 'FOTOS MUEBLES / FOTOS SALAS', type: 'mueble' },
  SILLONES:     { id: '1F6El_dknoBfzhfnIlfXJukF2J1FCSraB', name: 'FOTOS MUEBLES / FOTOS SILLONES', type: 'mueble' },
  SOFA_CAMA:    { id: '1Rg3I83w00jRAKrZ4JpwtsIK6Ziceu3qC', name: 'FOTOS MUEBLES / FOTOS SOFÁ CAMA Y FUTTONES', type: 'mueble' },
  ACCESORIOS:   { id: '1e8mUJSoaHGvFDTZJemzDOhOdYSRl-v0Q', name: 'FOTOS ACCESORIOS Y ESPEJOS / ACESSORIOS', type: 'accesorio' },
  INTERIOR:     { id: '1x-dyti3xwfJoUZN2eHpqQf-hbvGl_GG6', name: 'fotos odoo / REVISAR', type: 'revisar' },
  TELAS:        { id: '1JKJPXcnPFPeoUOo_mBIUyl_KXM0Fn3Ul', name: 'FOTOS TELAS / TELAS', type: 'tela' },
  MADERAS:      { id: '1Jq2u1A6-xKi1YigUYSIzLauUww_RJ5Lx', name: 'FOTOS TELAS / MADERAS', type: 'madera' }
};

const FOTOS_ARCHIVADAS_FOLDER_NAME_ = 'FOTOS ARCHIVADAS';
const FOTOS_ARCHIVADAS_PROP_KEY_ = 'PROJECT_A_ARCHIVED_FOLDER_ID_V1';
const VIDEOS_PRODUCTOS_FOLDER_NAME_ = 'VIDEOS PRODUCTOS';
const VIDEOS_PRODUCTOS_PROP_KEY_ = 'PROJECT_A_VIDEOS_FOLDER_ID_V1';
const PROJECT_A_DRIVE_INV_CACHE_KEY_ = 'PROJECT_A_DRIVE_INV_CACHE_V1';

const COTIZACION_6_FOLDERS_ = {
  APP_COTIZACION: {
    id: '14xl1L1utUvp5P7U8vIThIOKx3ZzGcVAw',
    prop: 'MCP_FOLDER_APP_COTIZACION_ID',
    names: ['1. APP COTIZACION', 'APP COTIZACION']
  },
  ARCHIVADAS: {
    id: '1c2ImFcJqml1PoR2KHkQw6Wb7okpkgr_m',
    prop: 'MCP_FOLDER_ARCHIVADAS_ID',
    parentKey: 'APP_COTIZACION',
    names: ['1.1 ARCHIVADAS', 'ARCHIVADAS', 'FOTOS ARCHIVADAS']
  },
  PORTADAS: {
    id: '1JxNounlG6nKfcMuHvw2WubDq7TZYfacx',
    prop: 'MCP_FOLDER_PORTADAS_ID',
    parentKey: 'APP_COTIZACION',
    names: ['1.2 PORTADAS', 'PORTADAS']
  },
  PRODUCTOS: {
    id: '1s0q76Ew566NoWWhef3dOeEAo3OvgR1vt',
    prop: 'MCP_FOLDER_PRODUCTOS_ID',
    names: ['2. PRODUCTOS GENERALES', 'PRODUCTOS GENERALES']
  },
  TELA_MADERA: {
    id: '1mVwMy7RGdhgCzNlR5GG17X02_so2bk9B',
    prop: 'MCP_FOLDER_TELA_MADERA_ID',
    names: ['3. TELA - MADERA', 'TELA - MADERA']
  },
  TELAS: {
    id: '1vLR4sGmcA7igH6n3PCP0JoeOvniw8nlV',
    prop: 'MCP_FOLDER_TELAS_ID',
    names: ['4. TELAS', 'TELAS']
  },
  MADERAS: {
    id: '1FXpy_ghii3rkRu_dNfPzq4jfGj0i7rBk',
    prop: 'MCP_FOLDER_MADERAS_ID',
    names: ['5. MADERAS', 'MADERAS']
  },
  MATERIALES: {
    id: '1xEkbq99wU1z8VCYyrp3NA2iyfoTY-xpr',
    prop: 'MCP_FOLDER_MATERIALES_ID',
    names: ['6. MATERIALES', 'MATERIALES']
  }
};

function normCotizacionFolderName_(rawName) {
  let s = String(rawName || '');
  if (typeof s.normalize === 'function') {
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  return s
    .toUpperCase()
    .trim()
    .replace(/^\d+(?:\.\d+)*\.?\s*/, '')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ');
}

function isFolderDescendantOf_(folderObj, targetAncestorId) {
  if (!folderObj || !targetAncestorId) return false;
  let cur = folderObj;
  for (let hop = 0; hop < 8; hop++) {
    const fid = String((cur.getId && cur.getId()) || '').trim();
    if (fid === targetAncestorId) return true;
    const pIt = cur.getParents ? cur.getParents() : null;
    if (!pIt || !pIt.hasNext()) break;
    cur = pIt.next();
  }
  return false;
}

function isFolderInsideCotizacionRoot_(folderObj) {
  return isFolderDescendantOf_(folderObj, COTIZACION_ROOT_FOLDER_ID_);
}

function resolveCotizacionFolder_(categoryKey, opts) {
  const silent = Boolean(opts && opts.silent === true);
  const key = String(categoryKey || '').trim().toUpperCase();
  const spec = COTIZACION_6_FOLDERS_[key];
  if (!spec) {
    if (silent) return null;
    throw new Error('Categoría de Cotizacipón desconocida: ' + key);
  }

  const propId = String(getProp_(spec.prop) || '').trim();
  const cacheKey = 'CREATA_COTIZ_6FLD_V1_' + key;
  const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
    ? CacheService.getScriptCache()
    : null;
  if (scache) {
    try {
      const cachedRaw = scache.get(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        const cid = String((cached && cached.id) || '').trim();
        if (cid && !isForbiddenProjectBFolderId_(cid) && (!propId || cid === propId)) {
          const fldCached = DriveApp.getFolderById(cid);
          if (fldCached && (!fldCached.isTrashed || !fldCached.isTrashed())) {
            return {
              id: cid,
              name: String((cached && cached.name) || fldCached.getName() || spec.names[0]),
              folder: fldCached
            };
          }
        }
      }
    } catch (eCotizCache) {}
  }

  const ancestorMemo = (opts && opts.ancestorMemo && typeof opts.ancestorMemo === 'object') ? opts.ancestorMemo : {};
  const candidates = [];
  if (propId) candidates.push(propId);
  if (spec.id && spec.id !== propId) candidates.push(spec.id);

  for (let i = 0; i < candidates.length; i++) {
    const cid = candidates[i];
    if (!cid || isForbiddenProjectBFolderId_(cid)) continue;
    try {
      const fld = DriveApp.getFolderById(cid);
      if (fld && (!fld.isTrashed || !fld.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(fld, 8, ancestorMemo)) {
        if (isFolderInsideCotizacionRoot_(fld)) {
          ensurePublicSharingItem_(fld);
          const resolvedName = String(fld.getName() || spec.names[0]);
          if (scache) {
            try { scache.put(cacheKey, JSON.stringify({ id: cid, name: resolvedName }), 3600); } catch (ePutC1) {}
          }
          return { id: cid, name: resolvedName, folder: fld };
        }
      }
    } catch (eById) {}
  }

  try {
    const parentMeta = spec.parentKey ? resolveCotizacionFolder_(spec.parentKey, { silent: true, ancestorMemo: ancestorMemo }) : null;
    const parentFld = spec.parentKey
      ? (parentMeta ? parentMeta.folder : null)
      : DriveApp.getFolderById(COTIZACION_ROOT_FOLDER_ID_);
    if (parentFld && (!parentFld.isTrashed || !parentFld.isTrashed())) {
      const expectedNorms = spec.names.map(normCotizacionFolderName_);
      const subIt = parentFld.getFolders();
      while (subIt && subIt.hasNext()) {
        const sub = subIt.next();
        if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
        const subId = String(sub.getId() || '').trim();
        if (!subId || isForbiddenProjectBFolderId_(subId)) continue;
        if (expectedNorms.indexOf(normCotizacionFolderName_(sub.getName())) >= 0) {
          ensurePublicSharingItem_(sub);
          const resolvedSubName = String(sub.getName() || spec.names[0]);
          try { PropertiesService.getScriptProperties().setProperty(spec.prop, subId); } catch (eSaveProp) {}
          if (scache) {
            try { scache.put(cacheKey, JSON.stringify({ id: subId, name: resolvedSubName }), 3600); } catch (ePutC2) {}
          }
          return { id: subId, name: resolvedSubName, folder: sub };
        }
      }
    }
  } catch (eFallback) {}

  if (silent) return null;
  throw new Error('No se encontró la carpeta oficial "' + spec.names[0] + '" dentro de Cotizacipón (fail-closed).');
}

function resolveVisualOverrideDestination_(ovKey, kind) {
  const upperKey = String(ovKey || '').trim().toUpperCase();
  const k = String(kind || '').trim().toLowerCase();
  if (upperKey.indexOf('VFAB:') === 0 || k === 'fabric') return resolveCotizacionFolder_('TELAS', { silent: true });
  if (upperKey.indexOf('VWOD:') === 0 || k === 'wood') return resolveCotizacionFolder_('MADERAS', { silent: true });
  if (upperKey.indexOf('VMAT:') === 0 || k === 'material') return resolveCotizacionFolder_('MATERIALES', { silent: true });
  if (upperKey.indexOf('VTMD:') === 0 || k === 'fabric_wood') return resolveCotizacionFolder_('TELA_MADERA', { silent: true });
  return resolveCotizacionFolder_('PORTADAS', { silent: true });
}

function getProjectBMirrorTargets_() {
  return PROJECT_B_MIRROR_TARGETS_;
}

function isAuthorizedProjectBMirrorTargetId_(folderId) {
  const fid = String(folderId || '').trim();
  if (!fid) return false;
  const targets = getProjectBMirrorTargets_();
  const keys = Object.keys(targets);
  for (let i = 0; i < keys.length; i++) {
    if (targets[keys[i]] && targets[keys[i]].id === fid) return true;
  }
  return false;
}

function isForbiddenProjectBFolderId_(folderId) {
  const fid = String(folderId || '').trim();
  if (!fid) return false;
  if (Object.prototype.hasOwnProperty.call(FORBIDDEN_PROJECT_B_FOLDER_IDS_, fid)) return true;
  // Todas las subcarpetas espejo de Proyecto B permanecen 100% bloqueadas contra lectura/movimiento/borrado en Proyecto A.
  return isAuthorizedProjectBMirrorTargetId_(fid);
}

function isProjectBMirrorEnabled_() {
  try {
    if (typeof PropertiesService === 'undefined' || !PropertiesService || typeof PropertiesService.getScriptProperties !== 'function') {
      return true;
    }
    const raw = PropertiesService.getScriptProperties().getProperty(PROJECT_B_MIRROR_PROP_KEY_);
    if (raw === null || raw === undefined || String(raw).trim() === '') return true;
    const norm = String(raw).trim().toLowerCase();
    if (norm === 'false' || norm === '0' || norm === 'off' || norm === 'no' || norm === 'disabled') {
      return false;
    }
    return true;
  } catch (eProp) {
    return true;
  }
}

function resolveProjectBMirrorTarget_(opts) {
  const o = opts || {};
  const targets = getProjectBMirrorTargets_();
  const normFn = (typeof normPlainFotoCat_ === 'function')
    ? normPlainFotoCat_
    : function (s) {
        return String(s || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toUpperCase()
          .replace(/\s+/g, ' ')
          .trim();
      };

  const mirrorType = String(o.mirrorType || o.kind || '').trim().toLowerCase();
  const skuUpper = String(o.sku || o.overrideKey || '').trim().toUpperCase();
  const rawCatKey = String(o.categoryKey || '').trim().toUpperCase();
  const normCat = normFn(o.categoria || o.rama || '');
  const normTipo = normFn(o.tipo || '');
  const normNombre = normFn(o.nombre || o.productName || o.label || '');
  const normFileName = normFn(o.fileName || '');
  const sourceFolderId = String(o.sourceFolderId || '').trim();

  // 1) Portadas UI (VCOV:) se mantienen exclusivamente en Proyecto A (FOTOS NUEVAS CARGADO)
  if (
    mirrorType === 'cover' ||
    mirrorType === 'portada' ||
    mirrorType === 'visual_cover' ||
    /^VCOV:/i.test(skuUpper)
  ) {
    return { skipped: true, reason: 'cover_only_project_a' };
  }

  // 2) Telas -> FOTOS TELAS / TELAS
  if (
    mirrorType === 'fabric' ||
    mirrorType === 'tela' ||
    mirrorType === 'telas' ||
    mirrorType === 'fabric_swatch' ||
    /^VFAB:/i.test(skuUpper) ||
    sourceFolderId === targets.TELAS.id ||
    normCat === 'TELAS' ||
    normCat === 'TELA' ||
    normCat === 'FABRIC' ||
    normTipo === 'TELA' ||
    normTipo === 'TELAS' ||
    normTipo === 'TAPIZ'
  ) {
    return Object.assign({ skipped: false, key: 'TELAS' }, targets.TELAS);
  }

  // 3) Maderas / Acabados -> FOTOS TELAS / MADERAS
  if (
    mirrorType === 'wood' ||
    mirrorType === 'madera' ||
    mirrorType === 'maderas' ||
    mirrorType === 'acabado' ||
    mirrorType === 'acabados' ||
    mirrorType === 'wood_swatch' ||
    /^VWOD:/i.test(skuUpper) ||
    sourceFolderId === targets.MADERAS.id ||
    normCat === 'MADERAS' ||
    normCat === 'MADERA' ||
    normCat === 'ACABADOS' ||
    normCat === 'ACABADO' ||
    normCat === 'WOOD' ||
    normTipo === 'MADERA' ||
    normTipo === 'MADERAS' ||
    normTipo === 'ACABADO' ||
    normTipo === 'ACABADOS' ||
    normTipo === 'BARNIZ' ||
    normTipo === 'LACA'
  ) {
    return Object.assign({ skipped: false, key: 'MADERAS' }, targets.MADERAS);
  }

  // 4) Accesorios explícitos (lámparas de mesa/buró, espejos, cuadros, cojines, iluminación) -> ACESSORIOS
  // Evita que "LAMPARA DE BURO" o "LAMPARA DE MESA" caigan en FOTOS RECAMARAS o FOTOS MESA DE CENTRO
  if (
    normCat === 'LAMPARAS' ||
    normCat === 'ILUMINACION' ||
    normCat === 'ESPEJOS & ARTE' ||
    normCat === 'ACCESORIOS DECORATIVOS' ||
    normCat === 'COJINES DECORATIVOS' ||
    normCat === 'COJINES & TEXTILES' ||
    normTipo === 'LAMPARA' ||
    normTipo === 'ESPEJO' ||
    normTipo === 'COJIN' ||
    normTipo === 'CUADRO' ||
    normTipo === 'TAPETE' ||
    /^LAMPARAS?\b|^ESPEJOS?\b|^COJINES?\b|^CUADROS?\b|^TAPETES?\b|^FLOREROS?\b|^JARRON(?:ES)?\b/.test(normNombre)
  ) {
    return Object.assign({ skipped: false, key: 'ACCESORIOS' }, targets.ACCESORIOS);
  }

  // 5) Muebles y Accesorios -> determinar clave exacta entre las 8 subcarpetas de FOTOS MUEBLES + ACESSORIOS
  const isFurnitureKey = function (k) {
    return !!(k && k !== 'TELAS' && k !== 'MADERAS' && Object.prototype.hasOwnProperty.call(targets, k));
  };

  let resolvedKey = '';
  if (isFurnitureKey(rawCatKey) && rawCatKey !== 'INTERIOR') {
    resolvedKey = rawCatKey;
  } else if (typeof resolveCategoryDestFolderForProduct_ === 'function') {
    const destMeta = resolveCategoryDestFolderForProduct_(o.categoria || o.rama || '', o.tipo || '', o.nombre || o.productName || o.label || o.fileName || '');
    if (destMeta && destMeta.key && isFurnitureKey(destMeta.key)) {
      resolvedKey = destMeta.key;
    }
  }

  // Refinamiento seguro para ramas/nombres adicionales cuando el clasificador base cae en INTERIOR
  if (!resolvedKey || resolvedKey === 'INTERIOR') {
    const combinedText = (normCat + ' ' + normTipo + ' ' + normNombre + ' ' + normFileName).trim();
    const hasFurnitureWord = /\b(SALA|SOFA|SILLON|SILLA|MESA|COMEDOR|CAMA|CABECERA|BURO|COMODA|CAJONERA|TOCADOR|CREDENZA|BUFETERA|LIBRERO|CONSOLA|ESCRITORIO|CAMASTRO|FUTON|FUTTON|BANCO|BANCA|TABURETE|OTTOMAN|PUFF|ESPEJO|LAMPARA|CUADRO|COJIN|TAPETE|FLORERO|JARRON|CHAROLA|ACCESORIO|MUEBLE)\b/.test(combinedText);

    if (!hasFurnitureWord && /^(?:TELA|TELAS|TAPIZ|SWATCH\s+TELA)\b/.test(normNombre || normFileName)) {
      return Object.assign({ skipped: false, key: 'TELAS' }, targets.TELAS);
    }
    if (!hasFurnitureWord && /^(?:MADERA|MADERAS|ACABADO|ACABADOS|LACA|BARNIZ|CHAPA|ENCINO|PAROTA|NOGAL|TZALAM|ROBLE)\b/.test(normNombre || normFileName)) {
      return Object.assign({ skipped: false, key: 'MADERAS' }, targets.MADERAS);
    }

    if (normCat === 'MESAS DE SALA' || /\bMESAS?\s+DE\s+SALA\b/.test(normCat)) {
      resolvedKey = /\bLATERAL(?:ES)?\b|\bAUXILIAR(?:ES)?\b/.test(combinedText) ? 'MESA_LATERAL' : 'MESA_CENTRO';
    } else if (/\b(COJINES|BLANCOS|CUADROS|LAMPARAS|ESPEJOS|ACCESORIOS|UTENSILIOS\s+COMEDOR|DECORATIV[OA]S?)\b/.test(normCat)) {
      resolvedKey = 'ACCESORIOS';
    } else if (/\bSALAS?\b/.test(normCat)) {
      resolvedKey = 'SALAS';
    } else if (/\bSILLONES?\b/.test(normCat)) {
      resolvedKey = 'SILLONES';
    } else if (/\bSOFA\s*CAMAS?|\bFUTO?TON/.test(normCat)) {
      resolvedKey = 'SOFA_CAMA';
    } else if (/\bCOMEDORES?\b/.test(normCat)) {
      resolvedKey = 'COMEDORES';
    } else if (/\bRECAMARAS?\b/.test(normCat)) {
      resolvedKey = 'RECAMARAS';
    } else if (/\bAUXILIARES?\b|\bEXTERIOR\b|\bOFICINA\b/.test(normCat)) {
      resolvedKey = 'AUXILIARES';
    }
  }

  const finalKey = isFurnitureKey(resolvedKey) ? resolvedKey : 'INTERIOR';
  return Object.assign({ skipped: false, key: finalKey }, targets[finalKey]);
}

function hasDuplicateFileNameInFolder_(destFolder, copyName) {
  const cleanName = String(copyName || '').trim();
  if (!destFolder || !cleanName) return { exists: false };
  const targetLower = cleanName.toLowerCase();
  try {
    if (typeof destFolder.getFilesByName === 'function') {
      const candidates = [cleanName];
      const upperName = cleanName.toUpperCase();
      if (upperName !== cleanName) candidates.push(upperName);
      for (let i = 0; i < candidates.length; i++) {
        const it = destFolder.getFilesByName(candidates[i]);
        while (it && it.hasNext()) {
          const f = it.next();
          if (!f) continue;
          if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
          const fn = String((f.getName && f.getName()) || '').trim();
          if (fn && fn.toLowerCase() === targetLower) {
            return {
              exists: true,
              existingFileId: (f.getId && f.getId()) || '',
              existingFileName: fn
            };
          }
        }
      }
      return { exists: false };
    }
    if (typeof destFolder.getFiles === 'function') {
      const itAll = destFolder.getFiles();
      while (itAll && itAll.hasNext()) {
        const f = itAll.next();
        if (!f) continue;
        if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
        const fn = String((f.getName && f.getName()) || '').trim();
        if (fn && fn.toLowerCase() === targetLower) {
          return {
            exists: true,
            existingFileId: (f.getId && f.getId()) || '',
            existingFileName: fn
          };
        }
      }
    }
  } catch (eDup) {}
  return { exists: false };
}

function mirrorFileToProjectBOdoo_(srcFile, opts) {
  try {
    if (!isProjectBMirrorEnabled_()) {
      return { ok: true, mirrored: false, skipped: true, reason: 'disabled_by_property' };
    }
    if (!srcFile || typeof srcFile.makeCopy !== 'function') {
      return { ok: false, mirrored: false, skipped: true, reason: 'invalid_source_file' };
    }
    const target = resolveProjectBMirrorTarget_(opts || {});
    if (!target || target.skipped || !target.id) {
      return { ok: true, mirrored: false, skipped: true, reason: (target && target.reason) || 'no_target' };
    }
    if (!isAuthorizedProjectBMirrorTargetId_(target.id)) {
      return { ok: false, mirrored: false, skipped: true, reason: 'unauthorized_mirror_target' };
    }

    const copyName = String((opts && opts.fileName) || (srcFile.getName && srcFile.getName()) || '').trim();
    if (!copyName) {
      return { ok: false, mirrored: false, skipped: true, reason: 'empty_filename' };
    }

    // Evitar copiar si el archivo ya reside en la carpeta destino
    try {
      if (typeof srcFile.getParents === 'function') {
        const pIt = srcFile.getParents();
        while (pIt && pIt.hasNext()) {
          const pf = pIt.next();
          if (pf && String((pf.getId && pf.getId()) || '').trim() === target.id) {
            return {
              ok: true,
              mirrored: false,
              skipped: true,
              duplicate: true,
              reason: 'already_in_target_folder',
              targetKey: target.key,
              targetType: target.type,
              targetFolderId: target.id,
              targetFolderName: target.name,
              fileName: copyName
            };
          }
        }
      }
    } catch (ePar) {}

    const destFolder = DriveApp.getFolderById(target.id);
    if (!destFolder || (typeof destFolder.isTrashed === 'function' && destFolder.isTrashed())) {
      return {
        ok: false,
        mirrored: false,
        skipped: true,
        reason: 'target_folder_unavailable',
        targetKey: target.key,
        targetFolderId: target.id
      };
    }

    // Deduplicación estricta por nombre en la carpeta destino (sin sobrescribir ni duplicar)
    const dupCheck = hasDuplicateFileNameInFolder_(destFolder, copyName);
    if (dupCheck && dupCheck.exists) {
      return {
        ok: true,
        mirrored: false,
        skipped: true,
        duplicate: true,
        reason: 'duplicate_name_in_target',
        targetKey: target.key,
        targetType: target.type,
        targetFolderId: target.id,
        targetFolderName: target.name,
        existingFileId: dupCheck.existingFileId || '',
        fileName: copyName
      };
    }

    // Operación 100% aditiva y no destructiva: ÚNICAMENTE makeCopy (jamás moveTo/setTrashed/removeFile/rename)
    const mirroredCopy = srcFile.makeCopy(copyName, destFolder);
    if (typeof ensurePublicSharingItem_ === 'function') {
      ensurePublicSharingItem_(mirroredCopy);
    }
    const mirroredId = (mirroredCopy && typeof mirroredCopy.getId === 'function') ? String(mirroredCopy.getId() || '').trim() : '';
    return {
      ok: true,
      mirrored: true,
      skipped: false,
      duplicate: false,
      targetKey: target.key,
      targetType: target.type,
      targetFolderId: target.id,
      targetFolderName: target.name,
      mirroredFileId: mirroredId,
      fileName: copyName
    };
  } catch (errMirror) {
    // Fail-safe: un error de espejo JAMÁS debe interrumpir ni abortar la subida principal en Proyecto A
    return {
      ok: false,
      mirrored: false,
      skipped: false,
      reason: 'mirror_error',
      error: (errMirror && errMirror.message) ? errMirror.message : String(errMirror)
    };
  }
}

function getProjectAArchivedFolderIdFast_() {
  try {
    const cached = CacheService.getScriptCache().get(FOTOS_ARCHIVADAS_PROP_KEY_);
    if (cached && !isForbiddenProjectBFolderId_(cached)) return String(cached).trim();
  } catch (eC) {}
  try {
    const prop = PropertiesService.getScriptProperties().getProperty(FOTOS_ARCHIVADAS_PROP_KEY_);
    if (prop && !isForbiddenProjectBFolderId_(prop)) {
      const cleanProp = String(prop).trim();
      try { CacheService.getScriptCache().put(FOTOS_ARCHIVADAS_PROP_KEY_, cleanProp, 600); } catch (eC2) {}
      return cleanProp;
    }
  } catch (eP) {}
  return '';
}

function getProjectAVideosFolderIdFast_() {
  try {
    const cached = CacheService.getScriptCache().get(VIDEOS_PRODUCTOS_PROP_KEY_);
    if (cached && !isForbiddenProjectBFolderId_(cached)) return String(cached).trim();
  } catch (eC) {}
  try {
    const prop = PropertiesService.getScriptProperties().getProperty(VIDEOS_PRODUCTOS_PROP_KEY_);
    if (prop && !isForbiddenProjectBFolderId_(prop)) {
      const cleanProp = String(prop).trim();
      try { CacheService.getScriptCache().put(VIDEOS_PRODUCTOS_PROP_KEY_, cleanProp, 600); } catch (eC2) {}
      return cleanProp;
    }
  } catch (eP) {}
  return '';
}

function resolveOrCreateProjectAVideosFolder_(createIfMissing) {
  const persistVidId = function (fid) {
    const clean = String(fid || '').trim();
    if (!clean) return;
    try { PropertiesService.getScriptProperties().setProperty(VIDEOS_PRODUCTOS_PROP_KEY_, clean); } catch (eP) {}
    try { CacheService.getScriptCache().put(VIDEOS_PRODUCTOS_PROP_KEY_, clean, 600); } catch (eC) {}
  };

  const knownId = getProjectAVideosFolderIdFast_();
  if (knownId) {
    try {
      const fKnown = DriveApp.getFolderById(knownId);
      if (fKnown && (!fKnown.isTrashed || !fKnown.isTrashed()) && !isForbiddenProjectBFolderId_(knownId)) {
        let hasCatRootParent = false;
        const pIt = fKnown.getParents();
        while (pIt && pIt.hasNext()) {
          const pf = pIt.next();
          if (pf && String(pf.getId() || '').trim() === CATEGORIAS_DEST_ROOT_FOLDER_ID_) {
            hasCatRootParent = true;
            break;
          }
        }
        if (hasCatRootParent) {
          return { id: knownId, name: VIDEOS_PRODUCTOS_FOLDER_NAME_, folder: fKnown };
        }
      }
    } catch (eKnown) {}
  }

  try {
    const rootFld = DriveApp.getFolderById(CATEGORIAS_DEST_ROOT_FOLDER_ID_);
    if (!rootFld || (rootFld.isTrashed && rootFld.isTrashed())) return null;
    const subIt = rootFld.getFolders();
    while (subIt && subIt.hasNext()) {
      const sub = subIt.next();
      if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
      const subId = String(sub.getId() || '').trim();
      if (!subId || isForbiddenProjectBFolderId_(subId)) continue;
      const subNameUpper = String(sub.getName() || '').trim().toUpperCase();
      if (subNameUpper === VIDEOS_PRODUCTOS_FOLDER_NAME_) {
        ensurePublicSharingItem_(sub);
        persistVidId(subId);
        return { id: subId, name: VIDEOS_PRODUCTOS_FOLDER_NAME_, folder: sub };
      }
    }
    if (createIfMissing !== false && typeof rootFld.createFolder === 'function') {
      const created = rootFld.createFolder(VIDEOS_PRODUCTOS_FOLDER_NAME_);
      if (created) {
        ensurePublicSharingItem_(created);
        const createdId = String(created.getId() || '').trim();
        persistVidId(createdId);
        return { id: createdId, name: VIDEOS_PRODUCTOS_FOLDER_NAME_, folder: created };
      }
    }
  } catch (eVidFld) {}
  return null;
}

function resolveOrCreateProjectAArchivedFolder_(createIfMissing) {
  const persistArchId = function (fid) {
    const clean = String(fid || '').trim();
    if (!clean) return;
    try { PropertiesService.getScriptProperties().setProperty(FOTOS_ARCHIVADAS_PROP_KEY_, clean); } catch (eP) {}
    try { CacheService.getScriptCache().put(FOTOS_ARCHIVADAS_PROP_KEY_, clean, 600); } catch (eC) {}
  };

  // Prioridad 1 (Taxonomía oficial 6 carpetas): 1. APP COTIZACIÓN / 1.1 Archivadas
  const cotizArch = resolveCotizacionFolder_('ARCHIVADAS', { silent: true });
  if (cotizArch && cotizArch.folder) {
    persistArchId(cotizArch.id);
    return cotizArch;
  }

  const knownId = getProjectAArchivedFolderIdFast_();
  if (knownId) {
    try {
      const fKnown = DriveApp.getFolderById(knownId);
      if (fKnown && (!fKnown.isTrashed || !fKnown.isTrashed()) && !isForbiddenProjectBFolderId_(knownId)) {
        let hasCatRootParent = false;
        const pIt = fKnown.getParents();
        while (pIt && pIt.hasNext()) {
          const pf = pIt.next();
          if (pf && String(pf.getId() || '').trim() === CATEGORIAS_DEST_ROOT_FOLDER_ID_) {
            hasCatRootParent = true;
            break;
          }
        }
        if (hasCatRootParent) {
          return { id: knownId, name: FOTOS_ARCHIVADAS_FOLDER_NAME_, folder: fKnown };
        }
      }
    } catch (eKnown) {}
  }

  try {
    const rootFld = DriveApp.getFolderById(CATEGORIAS_DEST_ROOT_FOLDER_ID_);
    if (!rootFld || (rootFld.isTrashed && rootFld.isTrashed())) return null;
    const subIt = rootFld.getFolders();
    while (subIt && subIt.hasNext()) {
      const sub = subIt.next();
      if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
      const subId = String(sub.getId() || '').trim();
      if (!subId || isForbiddenProjectBFolderId_(subId)) continue;
      const subNameUpper = String(sub.getName() || '').trim().toUpperCase();
      if (subNameUpper === FOTOS_ARCHIVADAS_FOLDER_NAME_) {
        ensurePublicSharingItem_(sub);
        persistArchId(subId);
        return { id: subId, name: FOTOS_ARCHIVADAS_FOLDER_NAME_, folder: sub };
      }
    }
    if (createIfMissing !== false && typeof rootFld.createFolder === 'function') {
      const created = rootFld.createFolder(FOTOS_ARCHIVADAS_FOLDER_NAME_);
      if (created) {
        ensurePublicSharingItem_(created);
        const createdId = String(created.getId() || '').trim();
        persistArchId(createdId);
        return { id: createdId, name: FOTOS_ARCHIVADAS_FOLDER_NAME_, folder: created };
      }
    }
  } catch (eArch) {}
  return null;
}

function isDestCategoryFolderId_(folderId) {
  const fid = String(folderId || '').trim();
  if (!fid) return false;
  if (fid === CATEGORIAS_DEST_ROOT_FOLDER_ID_) return true;
  const cotizKeys = Object.keys(COTIZACION_6_FOLDERS_);
  for (let k = 0; k < cotizKeys.length; k++) {
    if (COTIZACION_6_FOLDERS_[cotizKeys[k]].id === fid) return true;
  }
  for (let i = 0; i < CATEGORIAS_DEST_FOLDERS_.length; i++) {
    if (CATEGORIAS_DEST_FOLDERS_[i].id === fid) return true;
  }
  const archId = getProjectAArchivedFolderIdFast_();
  if (archId && fid === archId) return true;
  const vidId = getProjectAVideosFolderIdFast_();
  if (vidId && fid === vidId) return true;
  return false;
}

function isFolderOrAncestorForbiddenProjectB_(folderObj, maxDepth, ancestorMemo) {
  if (!folderObj) return false;
  const limit = (typeof maxDepth === 'number' && maxDepth > 0) ? Math.floor(maxDepth) : 8;
  const memo = (ancestorMemo && typeof ancestorMemo === 'object') ? ancestorMemo : null;
  let rootId = '';
  try {
    rootId = String((folderObj.getId && folderObj.getId()) || '').trim();
  } catch (eRootId) {
    return true; // Fail closed
  }
  if (rootId && memo && Object.prototype.hasOwnProperty.call(memo, rootId)) {
    return Boolean(memo[rootId]);
  }
  const visited = {};
  const queue = [{ folder: folderObj, depth: 0 }];
  while (queue.length > 0) {
    const item = queue.shift();
    const cur = item.folder;
    const depth = item.depth;
    if (!cur) continue;
    let fid = '';
    try {
      fid = String((cur.getId && cur.getId()) || '').trim();
    } catch (eId) {
      if (rootId && memo) memo[rootId] = true;
      return true; // Fail closed
    }
    if (isForbiddenProjectBFolderId_(fid)) {
      if (fid && memo) memo[fid] = true;
      if (rootId && memo) memo[rootId] = true;
      return true;
    }
    if (fid && memo && Object.prototype.hasOwnProperty.call(memo, fid)) {
      if (memo[fid]) {
        if (rootId) memo[rootId] = true;
        return true;
      }
      continue;
    }
    if (fid) {
      if (visited[fid]) continue;
      visited[fid] = true;
    }
    if (depth >= limit) continue;
    try {
      const pIt = cur.getParents && cur.getParents();
      while (pIt && pIt.hasNext()) {
        const pf = pIt.next();
        if (pf) queue.push({ folder: pf, depth: depth + 1 });
      }
    } catch (eParWalk) {
      if (rootId && memo) memo[rootId] = true;
      return true; // Fail closed if getParents() throws
    }
  }
  if (rootId && memo) memo[rootId] = false;
  return false;
}

function isFileInForbiddenProjectBFolder_(file, ancestorMemo) {
  if (!file) return false;
  try {
    const selfId = String((file.getId && file.getId()) || '').trim();
    if (isForbiddenProjectBFolderId_(selfId)) return true;
    const pIt = file.getParents();
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      if (isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) return true;
    }
  } catch (ePar) {
    return true; // Fail closed if getParents() throws
  }
  return false;
}

function isFileInProjectAFolderSet_(file, includeCotizacionRoot, precomputedInboxMap, ancestorMemo) {
  if (!file) return false;
  try {
    const selfId = String((file.getId && file.getId()) || '').trim();
    if (isForbiddenProjectBFolderId_(selfId)) return false;
    const inboxMap = precomputedInboxMap || ((resolveSubirInboxFolders_(ancestorMemo) || {}).folderIdsMap) || {};
    const allowMemo = (ancestorMemo && typeof ancestorMemo === 'object') ? ancestorMemo : null;
    const memoPrefix = includeCotizacionRoot ? '__allow__' : '__active__';
    const isMatchedFolderId = function (fid) {
      return !!(
        fid === SUBIR_INBOX_FOLDER_ID_ ||
        inboxMap[fid] ||
        isDestCategoryFolderId_(fid) ||
        fid === FOTOS_NUEVAS_CARGADO_FOLDER_ID_ ||
        (includeCotizacionRoot && fid === COTIZACION_ROOT_FOLDER_ID_)
      );
    };
    const pIt = file.getParents();
    let hasAllowedParent = false;
    const nestedToCheck = [];
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      const pid = String((pf && pf.getId && pf.getId()) || '').trim();
      if (!pid) continue;
      if (isForbiddenProjectBFolderId_(pid)) return false;
      if (isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) return false;
      if (isMatchedFolderId(pid)) {
        hasAllowedParent = true;
      } else {
        nestedToCheck.push({ folder: pf, pid: pid });
      }
    }
    if (hasAllowedParent || nestedToCheck.length === 0) {
      return hasAllowedParent;
    }
    for (let i = 0; i < nestedToCheck.length; i++) {
      const rootItem = nestedToCheck[i];
      const memoKey = memoPrefix + rootItem.pid;
      if (allowMemo && Object.prototype.hasOwnProperty.call(allowMemo, memoKey)) {
        if (allowMemo[memoKey]) return true;
        continue;
      }
      const visited = {};
      const queue = [{ folder: rootItem.folder, depth: 0 }];
      let foundAllowed = false;
      while (queue.length > 0) {
        const cur = queue.shift();
        const cf = cur.folder;
        const cid = String((cf && cf.getId && cf.getId()) || '').trim();
        if (!cid || visited[cid]) continue;
        visited[cid] = true;
        if (isForbiddenProjectBFolderId_(cid)) {
          if (allowMemo) allowMemo[memoKey] = false;
          return false;
        }
        if (isMatchedFolderId(cid)) {
          foundAllowed = true;
          break;
        }
        if (cur.depth < 8) {
          try {
            const gpIt = cf.getParents && cf.getParents();
            while (gpIt && gpIt.hasNext()) {
              const gpf = gpIt.next();
              if (gpf) queue.push({ folder: gpf, depth: cur.depth + 1 });
            }
          } catch (eGpWalk) {}
        }
      }
      if (allowMemo) allowMemo[memoKey] = foundAllowed;
      if (foundAllowed) return true;
    }
    return false;
  } catch (eAllow) {
    return false; // Fail closed if getParents() throws
  }
}

function isFileInProjectAActiveWorkingFolders_(file, precomputedInboxMap, ancestorMemo) {
  return isFileInProjectAFolderSet_(file, false, precomputedInboxMap, ancestorMemo);
}

function isFileInProjectAAllowedFolders_(file, precomputedInboxMap, ancestorMemo) {
  return isFileInProjectAFolderSet_(file, true, precomputedInboxMap, ancestorMemo);
}

function isFileInSupplierCatalogSource_(file, ancestorMemo) {
  if (!file) return false;
  try {
    const selfId = String((file.getId && file.getId()) || '').trim();
    if (isForbiddenProjectBFolderId_(selfId)) return false;
    const pIt = file.getParents();
    let matchedDirect = false;
    const nestedToCheck = [];
    while (pIt && pIt.hasNext()) {
      const pf = pIt.next();
      const pid = String((pf && pf.getId && pf.getId()) || '').trim();
      if (!pid) continue;
      if (isForbiddenProjectBFolderId_(pid)) return false;
      if (isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) return false;
      // Profundidad 0: archivos directos en PROVEDORES_K o sueltos en Fotos de del proyeto (nunca subcarpetas de esta última)
      if (pid === PROVEDORES_K_WORK_FOLDER_ID_ || pid === FOTOS_PROYECTO_ROOT_FOLDER_ID_) {
        matchedDirect = true;
      } else {
        nestedToCheck.push({ folder: pf, pid: pid });
      }
    }
    if (matchedDirect) return true;
    for (let i = 0; i < nestedToCheck.length; i++) {
      const visited = {};
      const queue = [{ folder: nestedToCheck[i].folder, depth: 0 }];
      let foundSupplierRoot = false;
      while (queue.length > 0) {
        const cur = queue.shift();
        const cf = cur.folder;
        const cid = String((cf && cf.getId && cf.getId()) || '').trim();
        if (!cid || visited[cid]) continue;
        visited[cid] = true;
        if (isForbiddenProjectBFolderId_(cid)) return false;
        if (cid === PROVEDORES_K_WORK_FOLDER_ID_) {
          foundSupplierRoot = true;
          break;
        }
        if (cur.depth < 8) {
          try {
            const gpIt = cf.getParents && cf.getParents();
            while (gpIt && gpIt.hasNext()) {
              const gpf = gpIt.next();
              if (gpf) queue.push({ folder: gpf, depth: cur.depth + 1 });
            }
          } catch (eGpSup) {
            return false;
          }
        }
      }
      if (foundSupplierRoot) return true;
    }
    return false;
  } catch (eSup) {
    return false; // Fail closed
  }
}

function validateProjectASourceFile_(srcFile, contextLabel) {
  if (!srcFile) {
    return { ok: false, error: 'Archivo no encontrado.' };
  }
  const errForbiddenB = 'Aislamiento Proyecto A/B: no se permite operar sobre archivos pertenecientes a carpetas exclusivas de Prompts/Odoo (SUBIR PROPT / SUBIDA DE FOTOS / fotos odoo / TELAS / MADERAS).';
  const errOutsideA = 'Aislamiento Proyecto A: el archivo no pertenece a carpetas permitidas de App #9 (SUBIR PREN, Cotizacipón, Provedores k, CATEGORIAS MUEBLES Y ACCESORIOS o FOTOS NUEVAS CARGADO).';

  if (isFileInForbiddenProjectBFolder_(srcFile)) {
    return { ok: false, forbiddenFolder: true, error: errForbiddenB };
  }
  let isReadOnlySource = false;
  if (!isFileInProjectAAllowedFolders_(srcFile)) {
    if (isFileInSupplierCatalogSource_(srcFile)) {
      isReadOnlySource = true;
    } else {
      return { ok: false, forbiddenFolder: true, error: errOutsideA };
    }
  }

  let mimeLower = '';
  try {
    mimeLower = String((srcFile.getMimeType && srcFile.getMimeType()) || '').toLowerCase();
  } catch (eMime) {
    return { ok: false, forbiddenFolder: true, error: 'No se pudo validar el tipo MIME del archivo (' + String(contextLabel || 'Proyecto A') + ').' };
  }

  if (mimeLower === 'application/vnd.google-apps.shortcut') {
    let targetFile = null;
    try {
      const targetId = String((srcFile.getTargetId && srcFile.getTargetId()) || '').trim();
      if (!targetId) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: acceso directo sin destino válido bloqueado.' };
      }
      if (isForbiddenProjectBFolderId_(targetId)) {
        return { ok: false, forbiddenFolder: true, error: errForbiddenB };
      }
      targetFile = DriveApp.getFileById(targetId);
    } catch (eScTarget) {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: acceso directo roto o inaccesible bloqueado.' };
    }
    if (!targetFile || (targetFile.isTrashed && targetFile.isTrashed())) {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: el destino del acceso directo está en papelera o no es válido.' };
    }
    const targetMime = String((targetFile.getMimeType && targetFile.getMimeType()) || '').toLowerCase();
    if (targetMime === 'application/vnd.google-apps.shortcut') {
      return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: accesos directos encadenados no están permitidos.' };
    }
    if (isFileInForbiddenProjectBFolder_(targetFile)) {
      return { ok: false, forbiddenFolder: true, error: errForbiddenB };
    }
    if (!isFileInProjectAAllowedFolders_(targetFile)) {
      if (isFileInSupplierCatalogSource_(targetFile)) {
        isReadOnlySource = true;
      } else {
        return { ok: false, forbiddenFolder: true, error: errOutsideA };
      }
    }
  }

  return { ok: true, readOnlySource: isReadOnlySource };
}

function verifyExclusiveKevinOwner_(ss, body) {
  const authCheck = resolveAuthenticatedAdvisor_(ss || null, [], body || {});
  if (!authCheck || !authCheck.ok || !authCheck.advisor) {
    return {
      ok: false,
      authRequired: true,
      error: (authCheck && authCheck.error) || 'Sesión requerida. Inicia sesión con kevin.reyna@grupoanipa.com.'
    };
  }
  const emailNorm = String(authCheck.advisor.correo || '').trim().toLowerCase().replace(/,/g, '.');
  const perms = authCheck.advisor.adminPermissions || null;
  const isPermittedAdmin = Boolean(authCheck.advisor.isAdmin && perms && perms.fotosApp === true);
  if (emailNorm !== OWNER_FOTOS_EMAIL_ && !isPermittedAdmin) {
    return {
      ok: false,
      forbidden: true,
      error: 'Acceso exclusivo denegado: este módulo está autorizado únicamente para ' + OWNER_FOTOS_EMAIL_ + ' o administradores con VER_FOTOS_APP = SI.'
    };
  }
  if (emailNorm === OWNER_FOTOS_EMAIL_ && perms && perms.fotosApp === false) {
    return {
      ok: false,
      forbidden: true,
      error: 'El permiso VER_FOTOS_APP está desactivado para tu cuenta en CUENTAS ADMINISTRATIVAS.'
    };
  }
  return { ok: true, advisor: authCheck.advisor };
}

function normPlainFotoCat_(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveCategoryDestFolderForProduct_(categoriaRaw, tipoRaw, nombreRaw) {
  const cat = normPlainFotoCat_(categoriaRaw);
  const tp = normPlainFotoCat_(tipoRaw);
  const nom = normPlainFotoCat_(nombreRaw);
  const nomHead = nom.split(/\b(?:INCLUYE|INCL|CON\s+\d|CON\s+MESAS?\b|CON\s+SILLAS?\b|C\/\s*FUNDAS)\b/)[0].trim();
  const tpNom = (tp + ' ' + nom).trim();
  const text = (tpNom + ' ' + cat).trim();
  const byKey = (k) => CATEGORIAS_DEST_FOLDERS_.find((f) => f.key === k) || CATEGORIAS_DEST_FOLDERS_[CATEGORIAS_DEST_FOLDERS_.length - 1];

  if (/\bFUTON|\bFUTTON|SOFA\s*CAMAS?|\bSALA\s+ASHA\b/.test(text)) return byKey('SOFA_CAMA');
  if (/MESA\s+LATERAL|MESA\s+AUXILIAR/.test(tpNom) || (cat.indexOf('MESAS DE CENTRO') !== -1 && /\bLATERAL(?:ES)?\b|\bAUXILIAR(?:ES)?\b/.test(tpNom))) {
    return byKey('MESA_LATERAL');
  }
  if (/MESA\s+DE\s+CENTRO|MESA\s+CENTRO|MESA\s+CENTRAL|MESA\s+NIDO/.test(tpNom) || cat === 'MESAS DE CENTRO & LATERALES') {
    return byKey('MESA_CENTRO');
  }
  const isModularSalaModule =
    /\b(SIN\s+BRAZOS?|BRAZO\s+(?:DER(?:ECHO)?|IZQ(?:UIERDO)?)|MODULO\s+CENTRAL|ESQUINERO|CHAISE|LOVE\s*SEAT|MODULAR)\b/.test(tpNom) ||
    (cat === 'SALAS & SOFAS' && /\bSILLON(?:ES)?\b/.test(tpNom) && /\b(DER(?:ECHO)?|IZQ(?:UIERDO)?|SIN\s+BRAZOS?|CENTRAL|MODULO)\b/.test(tpNom));
  if (isModularSalaModule) {
    return byKey('SALAS');
  }
  if (/\bSILLAS?\b/.test(nomHead) && !/\b(SILLON(?:ES)?|MESAS?|COLGANTES?|COLUMPIOS?)\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
    return byKey('COMEDORES');
  }
  if (/\b(SILLON(?:ES)?|POLTRONA|RECLINABLE|BUTACA)\b/.test(nomHead) && !/\bSILLAS?\b/.test(nomHead) && !/^SALA\b/.test(nomHead)) {
    return byKey('SILLONES');
  }
  if (/\bSILLON|\bPOLTRONA|\bRECLINABLE|\bTABURETE|\bOTTOMAN|\bPUFF\b/.test(tpNom)) {
    return byKey('SILLONES');
  }
  if (cat === 'SALAS & SOFAS' || /\bSALA\b|\bMODULAR\b|LOVE\s*SEAT|\bCHAISE\b|\bESQUINERO\b|\bSOFA\b/.test(tpNom)) {
    return byKey('SALAS');
  }
  if (
    cat === 'OFICINA' ||
    cat === 'EXTERIOR & TERRAZA' ||
    /\bOFICINA|\bOPERATIV[AO]|\bEJECUTIV[AO]|\bSECRETARIAL|\bESCRITORIO|\bCAMASTRO/.test(tpNom)
  ) {
    return byKey('AUXILIARES');
  }
  if (cat === 'COMEDORES' || /\bCOMEDOR|MESA\s+DE\s+COMEDOR|\bSILLA\b|\bBANCO\b|\bBANCA\b/.test(tpNom)) {
    return byKey('COMEDORES');
  }
  if (cat === 'RECAMARAS' || /\bCAMA\b|\bCABECERA|\bCOLCHON|\bBURO\b|\bCOMODA\b|\bCAJONERA|\bTOCADOR|PIE\s+DE\s+CAMA/.test(tpNom)) {
    return byKey('RECAMARAS');
  }
  if (
    cat === 'ACCESORIOS DECORATIVOS' ||
    cat === 'COJINES & TEXTILES' ||
    cat === 'ESPEJOS & ARTE' ||
    cat === 'ILUMINACION' ||
    /\bESPEJO|\bCUADRO|\bLAMPARA|\bCOJIN|\bFUNDA|\bPLANTA|\bFOLLAJE|\bFLORERO|\bJARRON|\bCHAROLA|\bTAPETE|\bVELA\b|\bFIGURA|\bACCESORIO/.test(tpNom)
  ) {
    return byKey('ACCESORIOS');
  }
  if (
    cat === 'BUFETERAS & CREDENZAS' ||
    cat === 'COMPLEMENTOS' ||
    /\bCREDENZA|\bBUFETERA|\bLIBRERO|MUEBLE\s+PARA\s+TV|MESA\s+DE\s+TV|\bBAR\b|\bCONSOLA|\bAUXILIAR/.test(tpNom)
  ) {
    return byKey('AUXILIARES');
  }
  return byKey('INTERIOR');
}

const PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_ = 'CREATA_PA_PUBLIC_FOLDERS_OK_V1';
const PROJECT_A_LOADED_NAMES_CACHE_KEY_ = 'CREATA_PA_LOADED_NAMES_V1';

function ensurePublicSharingWithStatus_(item) {
  if (!item) return { ok: false, changed: false };
  try {
    if (typeof item.getSharingAccess === 'function') {
      const access = item.getSharingAccess();
      if (access === DriveApp.Access.ANYONE_WITH_LINK || access === DriveApp.Access.ANYONE) {
        return { ok: true, changed: false };
      }
    }
    if (typeof item.setSharing === 'function') {
      item.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return { ok: true, changed: true };
    }
  } catch (eShare) {}
  return { ok: false, changed: false };
}

function ensurePublicSharingItem_(item) {
  return ensurePublicSharingWithStatus_(item).ok;
}

function ensurePublicSharingItemCached_(item, ttlSec) {
  if (!item) return false;
  let itemId = '';
  try {
    itemId = String((item.getId && item.getId()) || '').trim();
  } catch (eId) {}
  const scache = (itemId && typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
    ? CacheService.getScriptCache()
    : null;
  const cacheKey = itemId ? ('CREATA_PUB_SH_V1_' + itemId) : '';
  if (scache && cacheKey) {
    try {
      if (scache.get(cacheKey) === '1') return true;
    } catch (eReadSh) {}
  }
  const ok = ensurePublicSharingItem_(item);
  if (ok && scache && cacheKey) {
    try {
      scache.put(cacheKey, '1', (typeof ttlSec === 'number' && ttlSec > 0) ? Math.floor(ttlSec) : 3600);
    } catch (ePutSh) {}
  }
  return ok;
}

function ensureProjectAPublicFolders_(forceNow) {
  try {
    if (!forceNow) {
      const cached = CacheService.getScriptCache().get(PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_);
      if (cached === '1') return { ok: true, cached: true, updated: 0 };
    }
  } catch (eC) {}

  let updated = 0;
  const seen = {};
  const ancestorMemo = {};
  const folderIds = [
    SUBIR_INBOX_FOLDER_ID_,
    FOTOS_NUEVAS_CARGADO_FOLDER_ID_,
    COTIZACION_6_FOLDERS_.PORTADAS.id,
    COTIZACION_6_FOLDERS_.PRODUCTOS.id,
    COTIZACION_6_FOLDERS_.TELA_MADERA.id,
    COTIZACION_6_FOLDERS_.TELAS.id,
    COTIZACION_6_FOLDERS_.MADERAS.id,
    COTIZACION_6_FOLDERS_.MATERIALES.id
  ];

  // Omitir carpetas legacy (CATEGORIAS_DEST_FOLDERS_) cuando la raíz legacy esté en papelera o inaccesible
  let legacyRootAlive = false;
  try {
    if (CATEGORIAS_DEST_ROOT_FOLDER_ID_ && !isForbiddenProjectBFolderId_(CATEGORIAS_DEST_ROOT_FOLDER_ID_)) {
      const legacyRootFld = DriveApp.getFolderById(CATEGORIAS_DEST_ROOT_FOLDER_ID_);
      if (legacyRootFld && (!legacyRootFld.isTrashed || !legacyRootFld.isTrashed())) {
        legacyRootAlive = true;
        seen[CATEGORIAS_DEST_ROOT_FOLDER_ID_] = true;
        if (!isFolderOrAncestorForbiddenProjectB_(legacyRootFld, 8, ancestorMemo)) {
          if (ensurePublicSharingItem_(legacyRootFld)) updated++;
        }
      }
    }
  } catch (eLegRoot) {}
  if (legacyRootAlive) {
    for (let i = 0; i < CATEGORIAS_DEST_FOLDERS_.length; i++) {
      if (CATEGORIAS_DEST_FOLDERS_[i] && CATEGORIAS_DEST_FOLDERS_[i].id) {
        folderIds.push(CATEGORIAS_DEST_FOLDERS_[i].id);
      }
    }
  }

  for (let i = 0; i < folderIds.length; i++) {
    const fid = String(folderIds[i] || '').trim();
    if (!fid || seen[fid] || isForbiddenProjectBFolderId_(fid)) continue;
    seen[fid] = true;
    try {
      const fld = DriveApp.getFolderById(fid);
      if (fld && (!fld.isTrashed || !fld.isTrashed())) {
        if (!isFolderOrAncestorForbiddenProjectB_(fld, 8, ancestorMemo)) {
          if (ensurePublicSharingItem_(fld)) updated++;
          if (fid === SUBIR_INBOX_FOLDER_ID_ || fid === FOTOS_NUEVAS_CARGADO_FOLDER_ID_) {
            const subIt = fld.getFolders();
            while (subIt.hasNext()) {
              const sf = subIt.next();
              const sid = String((sf && sf.getId && sf.getId()) || '').trim();
              if (!sid || seen[sid] || isForbiddenProjectBFolderId_(sid)) continue;
              seen[sid] = true;
              if ((!sf.isTrashed || !sf.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(sf, 8, ancestorMemo)) {
                if (ensurePublicSharingItem_(sf)) updated++;
              }
            }
          }
        }
      }
    } catch (eFld) {}
  }

  try {
    CacheService.getScriptCache().put(PROJECT_A_PUBLIC_FOLDERS_CACHE_KEY_, '1', 21600);
  } catch (ePut) {}
  return { ok: true, cached: false, updated: updated };
}

const FOTOS_MAX_EXTRA_VIEWS_ = 8;
const PROJECT_A_MODEL_SUBFOLDER_CACHE_PREFIX_ = 'PROJ_A_MODEL_SUBFLD_V1:';
const FOTOS_GENERIC_MODEL_FOLDER_RE_ = /^(?:ESTANDAR|STANDARD|PRODUCTO|ACCESORIO|ACCESORIOS|SIN|SIN MODELO|VARIOS|OTRO|OTROS|GENERICO|GENERAL|MUEBLE|MUEBLES|N\s*\/?\s*A|-+)$/i;

function normalizeTextSimple_(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function normalizeDriveModelFolderName_(rawModel) {
  let s = String(rawModel || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\\/:*?"<>|#%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (s.length > 60) s = s.slice(0, 60).trim();
  if (!s || s.length < 2 || FOTOS_GENERIC_MODEL_FOLDER_RE_.test(s)) return '';
  return s;
}

function resolveOrCreateModelSubfolder_(destCategoryFolder, destMeta, rawModel, opts) {
  const cfg = opts || {};
  const fallback = {
    folder: destCategoryFolder,
    id: (destMeta && destMeta.id) || (destCategoryFolder && typeof destCategoryFolder.getId === 'function' ? destCategoryFolder.getId() : ''),
    name: (destMeta && destMeta.name) || (destCategoryFolder && typeof destCategoryFolder.getName === 'function' ? destCategoryFolder.getName() : ''),
    categoryFolderId: (destMeta && destMeta.id) || '',
    categoryFolderName: (destMeta && destMeta.name) || '',
    modelFolderName: ''
  };
  if (!destCategoryFolder || !fallback.id || isForbiddenProjectBFolderId_(fallback.id)) return fallback;
  if (!isDestCategoryFolderId_(fallback.id)) return fallback;

  const modelFolderName = normalizeDriveModelFolderName_(rawModel);
  if (!modelFolderName) return fallback;

  const cacheKey = PROJECT_A_MODEL_SUBFOLDER_CACHE_PREFIX_ + fallback.id + ':' + modelFolderName.slice(0, 80);
  try {
    if (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function') {
      const cachedId = String(CacheService.getScriptCache().get(cacheKey) || '').trim();
      if (cachedId && !isForbiddenProjectBFolderId_(cachedId)) {
        const cachedFld = DriveApp.getFolderById(cachedId);
        if (cachedFld && !(cachedFld.isTrashed && cachedFld.isTrashed())) {
          return {
            folder: cachedFld,
            id: cachedId,
            name: fallback.categoryFolderName + ' / ' + modelFolderName,
            categoryFolderId: fallback.categoryFolderId,
            categoryFolderName: fallback.categoryFolderName,
            modelFolderName: modelFolderName
          };
        }
      }
    }
  } catch (eCacheSub) {}

  const findExistingSub = function () {
    try {
      if (typeof destCategoryFolder.getFoldersByName === 'function') {
        const byNameIt = destCategoryFolder.getFoldersByName(modelFolderName);
        while (byNameIt && byNameIt.hasNext()) {
          const f = byNameIt.next();
          if (f && !(f.isTrashed && f.isTrashed())) return f;
        }
      }
      if (typeof destCategoryFolder.getFolders === 'function') {
        const allIt = destCategoryFolder.getFolders();
        const targetNorm = normalizeTextSimple_(modelFolderName);
        while (allIt && allIt.hasNext()) {
          const f = allIt.next();
          if (!f || (f.isTrashed && f.isTrashed())) continue;
          if (normalizeTextSimple_(f.getName()) === targetNorm) return f;
        }
      }
    } catch (eFindSub) {}
    return null;
  };

  let existing = findExistingSub();
  if (!existing && cfg.createIfMissing !== false) {
    let localLock = null;
    if (!cfg.alreadyLocked) {
      const lockState = acquireScriptLockSafe_(8000);
      if (lockState && lockState.ok) localLock = lockState.lock;
    }
    try {
      existing = findExistingSub();
      if (!existing && typeof destCategoryFolder.createFolder === 'function') {
        existing = destCategoryFolder.createFolder(modelFolderName);
        ensurePublicSharingItem_(existing);
      }
    } catch (eCreateSub) {
      existing = null;
    } finally {
      if (localLock) {
        try { localLock.releaseLock(); } catch (eRelSub) {}
      }
    }
  }

  if (!existing) return fallback;
  const subId = String(existing.getId() || '').trim();
  if (!subId || isForbiddenProjectBFolderId_(subId)) return fallback;
  ensurePublicSharingItem_(existing);
  try {
    if (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function') {
      CacheService.getScriptCache().put(cacheKey, subId, 600);
    }
  } catch (ePutSub) {}
  return {
    folder: existing,
    id: subId,
    name: fallback.categoryFolderName + ' / ' + modelFolderName,
    categoryFolderId: fallback.categoryFolderId,
    categoryFolderName: fallback.categoryFolderName,
    modelFolderName: modelFolderName
  };
}

function parseProductViewsNoteServer_(rawNote) {
  const s = String(rawNote || '').trim();
  if (!s) return [];
  const out = [];
  const seen = {};
  const pushEntry = function (idRaw, nameRaw, tsRaw) {
    const id = String(idRaw || '').trim();
    if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) return;
    if (isForbiddenProjectBFolderId_(id) || seen[id]) return;
    if (out.length >= FOTOS_MAX_EXTRA_VIEWS_) return;
    seen[id] = true;
    const nm = String(nameRaw || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 90);
    const ts = Number(tsRaw) || 0;
    const entry = { id: id };
    if (nm) entry.n = nm;
    if (ts > 0) entry.ts = ts;
    out.push(entry);
  };
  try {
    if (s.charAt(0) === '[') {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i];
          if (typeof item === 'string') {
            pushEntry(extractDriveFileIdFromCell_(item) || item, '', 0);
          } else if (item && typeof item === 'object') {
            const fid = extractDriveFileIdFromCell_(item.id || item.url || '') || String(item.id || '').trim();
            pushEntry(fid, item.n || item.name || '', item.ts || 0);
          }
        }
      }
      return out;
    }
  } catch (eParseGal) {}
  return out;
}

function serializeProductViewsNoteServer_(viewsArr) {
  const clean = [];
  const seen = {};
  const list = Array.isArray(viewsArr) ? viewsArr : [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const id = String(it.id || '').trim();
    if (!/^[A-Za-z0-9_-]{20,}$/.test(id) || seen[id] || isForbiddenProjectBFolderId_(id)) continue;
    seen[id] = true;
    const row = { id: id };
    const nm = String(it.n || it.name || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
    if (nm) row.n = nm;
    const ts = Number(it.ts) || 0;
    if (ts > 0) row.ts = ts;
    clean.push(row);
    if (clean.length >= FOTOS_MAX_EXTRA_VIEWS_) break;
  }
  return clean.length ? JSON.stringify(clean) : '';
}

function lookupInvMetaFast_(ss, skuUpper) {
  const out = { nombre: '', tipo: '', categoria: '', modelo: '', proveedor: '' };
  if (!ss || !skuUpper) return out;
  try {
    const shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY || 'INVENTARIO_EN_VIVO');
    if (!shInv || shInv.getLastRow() < 3) return out;
    const widthCols = typeof shInv.getLastColumn === 'function' ? Math.min(14, Math.max(7, shInv.getLastColumn())) : 14;
    const colARng = shInv.getRange(3, 1, shInv.getLastRow() - 2, 1);
    if (typeof colARng.createTextFinder === 'function') {
      const hit = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findNext();
      if (hit) {
        const r = shInv.getRange(hit.getRow(), 1, 1, widthCols).getValues()[0];
        return {
          tipo: cleanInvCell_(r[1]),
          modelo: cleanInvCell_(r[2]),
          nombre: cleanInvCell_(r[3]),
          categoria: cleanInvCell_(r[6]),
          proveedor: widthCols >= 14 ? cleanInvCell_(r[13]) : ''
        };
      }
      return out;
    }
    const invVals = shInv.getRange(3, 1, shInv.getLastRow() - 2, widthCols).getValues();
    for (let i = 0; i < invVals.length; i++) {
      if (cleanInvCell_(invVals[i][0]).toUpperCase() === skuUpper) {
        return {
          tipo: cleanInvCell_(invVals[i][1]),
          modelo: cleanInvCell_(invVals[i][2]),
          nombre: cleanInvCell_(invVals[i][3]),
          categoria: cleanInvCell_(invVals[i][6]),
          proveedor: widthCols >= 14 ? cleanInvCell_(invVals[i][13]) : ''
        };
      }
    }
  } catch (eInvFast) {}
  return out;
}

function parseUploadImageDataUrl_(dataUrl, rawNameInput, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) {
    return { ok: false, error: 'Formato de imagen inválido.' };
  }
  const mime = m[1];
  const base64Body = m[2];
  const ext = mime.indexOf('webp') !== -1 ? 'webp' : (mime.indexOf('png') !== -1 ? 'png' : 'jpg');
  const cleanRaw = String(rawNameInput || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const baseName = cleanRaw || ((fallbackStem || ('foto-' + Date.now())) + '.' + ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  const bytes = Utilities.base64Decode(base64Body);
  return {
    ok: true,
    mime: mime,
    ext: ext,
    fileName: finalName,
    blob: Utilities.newBlob(bytes, mime, finalName)
  };
}

function classifySubirInboxFileType_(mimeRaw, fileNameRaw) {
  const mime = String(mimeRaw || '').trim().toLowerCase();
  const name = String(fileNameRaw || '').trim();
  const extMatch = name.match(/\.([a-z0-9]{2,5})$/i);
  const nameExt = extMatch && extMatch[1] ? extMatch[1].toLowerCase() : '';

  const imgExtRe = /^(jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?)$/;
  const docMimeByExt = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv',
    txt: 'text/plain',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip'
  };
  const docExtByMime = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'text/csv': 'csv',
    'application/csv': 'csv',
    'text/plain': 'txt',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/zip': 'zip',
    'application/x-zip-compressed': 'zip'
  };
  const imgMimeByExt = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
    bmp: 'image/bmp',
    heic: 'image/heic',
    heif: 'image/heif',
    tif: 'image/tiff',
    tiff: 'image/tiff'
  };

  const isImg = (mime.indexOf('image/') === 0) || (nameExt && imgExtRe.test(nameExt));
  if (isImg) {
    let ext = nameExt && imgExtRe.test(nameExt) ? nameExt : '';
    if (!ext) {
      if (mime.indexOf('webp') !== -1) ext = 'webp';
      else if (mime.indexOf('png') !== -1) ext = 'png';
      else if (mime.indexOf('gif') !== -1) ext = 'gif';
      else if (mime.indexOf('avif') !== -1) ext = 'avif';
      else if (mime.indexOf('heic') !== -1) ext = 'heic';
      else if (mime.indexOf('heif') !== -1) ext = 'heif';
      else if (mime.indexOf('bmp') !== -1) ext = 'bmp';
      else if (mime.indexOf('tiff') !== -1) ext = 'tiff';
      else ext = 'jpg';
    }
    const resolvedImgMime = mime.indexOf('image/') === 0 ? mime : (imgMimeByExt[ext] || 'image/jpeg');
    return { ok: true, kind: 'image', ext: ext, mime: resolvedImgMime };
  }

  if (nameExt && Object.prototype.hasOwnProperty.call(docMimeByExt, nameExt)) {
    const resolvedDocMime = (mime && mime !== 'application/octet-stream' && Object.prototype.hasOwnProperty.call(docExtByMime, mime) && !(nameExt === 'csv' && mime === 'application/vnd.ms-excel'))
      ? mime
      : docMimeByExt[nameExt];
    return { ok: true, kind: 'document', ext: nameExt, mime: resolvedDocMime };
  }
  if (mime && Object.prototype.hasOwnProperty.call(docExtByMime, mime)) {
    const extFromMime = docExtByMime[mime];
    return { ok: true, kind: 'document', ext: extFromMime, mime: docMimeByExt[extFromMime] || mime };
  }
  return { ok: false };
}

function parseUploadFileDataUrl_(dataUrl, fallbackName, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:([a-zA-Z0-9.+\-]+\/[a-zA-Z0-9.+\-]+)?(?:;[^,]+)?;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!m) {
    return { ok: false, error: 'Formato de archivo inválido (se requiere data URL en base64).' };
  }
  const rawMime = String(m[1] || '').trim().toLowerCase();
  const cleanB64 = String(m[2] || '').replace(/\s+/g, '');
  const MAX_BYTES = 15 * 1024 * 1024;
  if (!cleanB64) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  if (cleanB64.length > Math.ceil((MAX_BYTES * 4) / 3) + 16) {
    return { ok: false, error: 'El archivo excede el límite máximo permitido de 15 MB.' };
  }

  const cleanRaw = String(fallbackName || '')
    .replace(/(?:^|[\\/])\.\.(?=[\\/]|$)/g, ' ')
    .replace(/\.\.+/g, '.')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim();

  const classified = classifySubirInboxFileType_(rawMime, cleanRaw);
  if (!classified.ok) {
    return {
      ok: false,
      error: 'Tipo de archivo no permitido. Usa fotos o documentos (.pdf, .doc, .docx, .xls, .xlsx, .csv, .txt, .ppt, .pptx, .zip).'
    };
  }

  const bytes = Utilities.base64Decode(cleanB64);
  if (!bytes || !bytes.length) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  if (bytes.length > MAX_BYTES) {
    return { ok: false, error: 'El archivo excede el límite máximo permitido de 15 MB.' };
  }

  const stemDefault = String(fallbackStem || ((classified.kind === 'image' ? 'foto-' : 'doc-') + Date.now()));
  const baseName = cleanRaw || (stemDefault + '.' + classified.ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + classified.ext);
  return {
    ok: true,
    kind: classified.kind,
    mime: classified.mime,
    ext: classified.ext,
    fileName: finalName,
    sizeBytes: bytes.length,
    blob: Utilities.newBlob(bytes, classified.mime, finalName)
  };
}

function getFotosInboxRev_() {
  const KEY = 'FOTOS_INBOX_REV_V1';
  try {
    const cVal = CacheService.getScriptCache().get(KEY);
    if (cVal) return String(cVal);
  } catch (eC) {}
  try {
    const pVal = PropertiesService.getScriptProperties().getProperty(KEY);
    if (pVal) {
      const sVal = String(pVal);
      try { CacheService.getScriptCache().put(KEY, sVal, 300); } catch (eC2) {}
      return sVal;
    }
  } catch (eP) {}
  try { CacheService.getScriptCache().put(KEY, '1', 300); } catch (eC3) {}
  return '1';
}

function invalidateFotosInboxSnapshotCache_(revToClear) {
  try {
    const cache = CacheService.getScriptCache();
    const r = String(revToClear || '').trim();
    if (r) {
      cache.remove('FOTOS_INBOX_META_V1_' + r);
      cache.remove('FOTOS_INBOX_SNAP_F_V1_' + r);
      cache.remove('FOTOS_INBOX_SNAP_T_V1_' + r);
    }
  } catch (eInv) {}
}

function bumpFotosInboxRev_(opts) {
  const skipRemoteMcpRefresh = Boolean(opts && opts.skipRemoteMcpRefresh === true);
  const skipMcpCacheBump = Boolean(opts && opts.skipMcpCacheBump === true);
  const KEY = 'FOTOS_INBOX_REV_V1';
  const prevRev = getFotosInboxRev_();
  const prevSeq = parseInt(String(prevRev || '1').split('-')[0], 10) || 1;
  const nextRev = String(prevSeq + 1) + '-' + String(Date.now());
  invalidateFotosInboxSnapshotCache_(prevRev);
  try { PropertiesService.getScriptProperties().setProperty(KEY, nextRev); } catch (eP) {}
  try {
    const cache = CacheService.getScriptCache();
    cache.put(KEY, nextRev, 300);
  } catch (eC) {}
  if (!skipMcpCacheBump && typeof bumpMcpFeedCacheGen_ === 'function') {
    try { bumpMcpFeedCacheGen_(); } catch (eGen) {}
  }
  if (!skipRemoteMcpRefresh && typeof notifyMcpCatalogRefresh_ === 'function') {
    try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpBump) {}
  }
  return nextRev;
}

function hydrateFotosRecentUpload_(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const fid = String(raw.fileId || raw.id || '').trim();
  if (!fid) return null;
  const kind = String(raw.kind || 'image').toLowerCase() === 'document' ? 'document' : 'image';
  const targetKey = String(raw.targetKey || 'INBOX').trim().toUpperCase().slice(0, 80);
  return {
    id: fid,
    fileId: fid,
    targetKey: targetKey,
    targetLabel: String(raw.targetLabel || raw.fileName || targetKey).trim().slice(0, 120),
    targetKind: String(raw.targetKind || (kind === 'document' ? 'DOCUMENTO' : 'SKU')).trim().slice(0, 24),
    kind: kind,
    ext: String(raw.ext || '').trim().toLowerCase().slice(0, 8),
    fileName: String(raw.fileName || '').trim().slice(0, 120),
    viewUrl: String(raw.viewUrl || ('https://drive.google.com/file/d/' + fid + '/view?usp=sharing')).trim().slice(0, 180),
    downloadUrl: String(raw.downloadUrl || ('https://drive.google.com/uc?export=download&id=' + fid)).trim().slice(0, 180),
    thumbUrl: kind === 'image' ? String(raw.thumbUrl || ('https://lh3.googleusercontent.com/d/' + fid + '=w800')).trim().slice(0, 180) : '',
    destFolderName: String(raw.destFolderName || '').trim().slice(0, 64),
    actorEmail: String(raw.actorEmail || '').trim().toLowerCase().slice(0, 80),
    ts: Number(raw.ts || 0) || 0
  };
}

function compactFotosRecentUploadForStore_(raw) {
  const rec = hydrateFotosRecentUpload_(raw);
  if (!rec) return null;
  const compact = {
    id: rec.id,
    targetKey: rec.targetKey,
    targetLabel: rec.targetLabel,
    targetKind: rec.targetKind,
    kind: rec.kind,
    ext: rec.ext,
    fileName: rec.fileName,
    destFolderName: rec.destFolderName,
    actorEmail: rec.actorEmail,
    ts: rec.ts
  };
  const defView = 'https://drive.google.com/file/d/' + rec.id + '/view?usp=sharing';
  const defDl = 'https://drive.google.com/uc?export=download&id=' + rec.id;
  const defThumb = 'https://lh3.googleusercontent.com/d/' + rec.id + '=w800';
  if (rec.viewUrl && rec.viewUrl !== defView) compact.viewUrl = rec.viewUrl;
  if (rec.downloadUrl && rec.downloadUrl !== defDl) compact.downloadUrl = rec.downloadUrl;
  if (rec.kind === 'image' && rec.thumbUrl && rec.thumbUrl !== defThumb) compact.thumbUrl = rec.thumbUrl;
  return compact;
}

function readFotosRecentUploads_() {
  const KEY = 'FOTOS_RECENT_UPLOADS_V1';
  try {
    const cRaw = CacheService.getScriptCache().get(KEY);
    if (cRaw) {
      const parsed = JSON.parse(cRaw);
      if (Array.isArray(parsed)) return parsed.map(hydrateFotosRecentUpload_).filter(Boolean);
    }
  } catch (eC) {}
  try {
    const pRaw = PropertiesService.getScriptProperties().getProperty(KEY);
    if (pRaw) {
      const parsed = JSON.parse(pRaw);
      if (Array.isArray(parsed)) {
        try { CacheService.getScriptCache().put(KEY, pRaw, 300); } catch (eC2) {}
        return parsed.map(hydrateFotosRecentUpload_).filter(Boolean);
      }
    }
  } catch (eP) {}
  return [];
}

function writeFotosRecentUploads_(list) {
  const KEY = 'FOTOS_RECENT_UPLOADS_V1';
  const cleanCompact = (Array.isArray(list) ? list : [])
    .slice(0, 24)
    .map(compactFotosRecentUploadForStore_)
    .filter(Boolean);
  let json = JSON.stringify(cleanCompact);
  const byteLenFn = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_ : function (x) { return String(x || '').length; };
  while (cleanCompact.length > 1 && byteLenFn(json) > 8200) {
    cleanCompact.pop();
    json = JSON.stringify(cleanCompact);
  }
  try { PropertiesService.getScriptProperties().setProperty(KEY, json); } catch (eP) {}
  try { CacheService.getScriptCache().put(KEY, json, 300); } catch (eC) {}
  return cleanCompact.map(hydrateFotosRecentUpload_).filter(Boolean);
}

function recordFotosRecentUpload_(entry) {
  try {
    if (!entry || typeof entry !== 'object') return readFotosRecentUploads_();
    const fid = String(entry.fileId || entry.id || '').trim();
    if (!fid) return readFotosRecentUploads_();
    const kind = String(entry.kind || 'image').toLowerCase() === 'document' ? 'document' : 'image';
    const targetKey = String(entry.targetKey || entry.sku || entry.overrideKey || 'INBOX').trim().toUpperCase().slice(0, 80);
    const rec = hydrateFotosRecentUpload_({
      id: fid,
      fileId: fid,
      targetKey: targetKey,
      targetLabel: String(entry.targetLabel || entry.productName || entry.label || entry.fileName || targetKey).trim().slice(0, 120),
      targetKind: String(entry.targetKind || (kind === 'document' ? 'DOCUMENTO' : 'SKU')).trim().slice(0, 24),
      kind: kind,
      ext: String(entry.ext || '').trim().toLowerCase().slice(0, 8),
      fileName: String(entry.fileName || '').trim().slice(0, 120),
      viewUrl: entry.viewUrl || '',
      downloadUrl: entry.downloadUrl || '',
      thumbUrl: entry.thumbUrl || '',
      destFolderName: String(entry.destFolderName || '').trim().slice(0, 64),
      actorEmail: String(entry.actorEmail || '').trim().toLowerCase().slice(0, 80),
      ts: Number(entry.ts || Date.now()) || Date.now()
    });
    if (!rec) return readFotosRecentUploads_();
    const prev = readFotosRecentUploads_();
    const dedupKey = rec.id + ':' + rec.targetKey;
    const merged = [rec].concat(prev.filter(function (it) {
      if (!it || !it.id) return false;
      return (String(it.id) + ':' + String(it.targetKey || '')) !== dedupKey;
    }));
    return writeFotosRecentUploads_(merged);
  } catch (eRec) {
    return readFotosRecentUploads_();
  }
}

function removeFotosRecentUploadByFileId_(fileId) {
  try {
    const fid = String(fileId || '').trim();
    if (!fid) return readFotosRecentUploads_();
    const prev = readFotosRecentUploads_();
    const filtered = prev.filter(function (it) { return it && String(it.id || it.fileId || '') !== fid; });
    if (filtered.length !== prev.length) {
      return writeFotosRecentUploads_(filtered);
    }
    return prev;
  } catch (eRm) {
    return readFotosRecentUploads_();
  }
}

function cleanDuplicatesInSubirInbox_(movedFile, origName, shortcutFileId, resolvedInbox) {
  let removed = 0;
  try {
    const ancestorMemo = {};
    const resolved = resolvedInbox || resolveSubirInboxFolders_(ancestorMemo);
    const inboxFolders = resolved.folders || [];
    const inboxMap = Object.assign({}, resolved.folderIdsMap || {});
    inboxMap[SUBIR_INBOX_FOLDER_ID_] = true;
    const movedId = movedFile && typeof movedFile.getId === 'function' ? String(movedFile.getId() || '').trim() : '';

    // 1) Asegurar que el archivo movido ya no tenga ningún padre dentro de SUBIR PREN
    if (movedFile && typeof movedFile.getParents === 'function') {
      try {
        const pIt = movedFile.getParents();
        while (pIt.hasNext()) {
          const pf = pIt.next();
          const pid = String((pf && pf.getId && pf.getId()) || '').trim();
          if (pid && inboxMap[pid] && !isDestCategoryFolderId_(pid) && !isForbiddenProjectBFolderId_(pid)) {
            try { pf.removeFile(movedFile); removed++; } catch (eRem1) {}
          }
        }
      } catch (ePar) {}
    }

    // 2) Si venía de un acceso directo en SUBIR PREN, enviar a papelera únicamente ese acceso directo exacto
    const cleanScId = String(shortcutFileId || '').trim();
    if (cleanScId && cleanScId !== movedId && !isForbiddenProjectBFolderId_(cleanScId)) {
      try {
        const scFile = DriveApp.getFileById(cleanScId);
        if (scFile && !scFile.isTrashed() && String(scFile.getMimeType() || '').toLowerCase() === 'application/vnd.google-apps.shortcut') {
          if (isFileInProjectAAllowedFolders_(scFile, inboxMap, ancestorMemo) && !isFileInForbiddenProjectBFolder_(scFile, ancestorMemo)) {
            scFile.setTrashed(true);
            removed++;
          }
        }
      } catch (eScTrash) {}
    }

    // 3) Limpiar referencias exactas al mismo movedId, accesos directos hacia movedId, y copias duplicadas
    //    con nombre descriptivo exacto dentro de SUBIR PREN (NUNCA borrar nombres genéricos de cámara como "image.jpg" de iOS)
    const rawOrigName = String(origName || '').trim();
    const cleanNameLower = rawOrigName.toLowerCase();
    const isGenericCameraName = !cleanNameLower || /^(?:image|photo|foto|img|dsc|pxl|screenshot|captura)(?:[\s_-]*\d*)?\.(?:jpe?g|png|heic|heif|webp)$/i.test(cleanNameLower);
    if (movedId && !isGenericCameraName && rawOrigName) {
      for (let i = 0; i < inboxFolders.length; i++) {
        const folder = inboxFolders[i];
        if (!folder) continue;
        const fidFolder = String((folder.getId && folder.getId()) || '').trim();
        if (!fidFolder || isDestCategoryFolderId_(fidFolder) || isForbiddenProjectBFolderId_(fidFolder)) continue;
        try {
          const fIt = (typeof folder.getFilesByName === 'function')
            ? folder.getFilesByName(rawOrigName)
            : folder.getFiles();
          while (fIt && fIt.hasNext()) {
            const cand = fIt.next();
            if (!cand || cand.isTrashed()) continue;
            const cid = String((cand.getId && cand.getId()) || '').trim();
            if (!cid || isForbiddenProjectBFolderId_(cid)) continue;
            if (cid === movedId) {
              try { folder.removeFile(cand); removed++; } catch (eRemSame) {}
              continue;
            }
            const cMime = String((cand.getMimeType && cand.getMimeType()) || '').toLowerCase();
            const isTargetShortcut = cMime === 'application/vnd.google-apps.shortcut' && String((cand.getTargetId && cand.getTargetId()) || '').trim() === movedId;
            const cNameLower = String((cand.getName && cand.getName()) || '').trim().toLowerCase();
            const isDescriptiveDuplicate = !isGenericCameraName && cNameLower && cNameLower === cleanNameLower;
            if (isTargetShortcut || isDescriptiveDuplicate) {
              try {
                let inDest = false;
                const cpIt = cand.getParents();
                while (cpIt.hasNext()) {
                  const cpf = cpIt.next();
                  if (cpf && isDestCategoryFolderId_(cpf.getId())) { inDest = true; break; }
                }
                if (!inDest && !isFileInForbiddenProjectBFolder_(cand, ancestorMemo)) {
                  cand.setTrashed(true);
                  removed++;
                } else if (inDest) {
                  folder.removeFile(cand);
                  removed++;
                }
              } catch (eDup) {}
            }
          }
        } catch (eScanInb) {}
      }
    }
  } catch (eCleanAll) {}
  return removed;
}

function collectLoadedFileNamesMap_(forceRefresh) {
  try {
    if (!forceRefresh) {
      const cached = CacheService.getScriptCache().get(PROJECT_A_LOADED_NAMES_CACHE_KEY_);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch (eC) {}

  const map = {};
  const startMs = Date.now();
  const MAX_MS = 4500;
  const folderIds = CATEGORIAS_DEST_FOLDERS_.map((f) => f.id);
  folderIds.push(FOTOS_NUEVAS_CARGADO_FOLDER_ID_);

  for (let i = 0; i < folderIds.length; i++) {
    if ((Date.now() - startMs) > MAX_MS) break;
    const fid = folderIds[i];
    if (!fid || isForbiddenProjectBFolderId_(fid)) continue;
    try {
      const fld = DriveApp.getFolderById(fid);
      if (!fld || (fld.isTrashed && fld.isTrashed())) continue;
      const it = fld.getFiles();
      let count = 0;
      while (it.hasNext() && count < 450 && (Date.now() - startMs) <= MAX_MS) {
        const f = it.next();
        if (!f || (f.isTrashed && f.isTrashed())) continue;
        const id = String(f.getId() || '').trim();
        const nm = String(f.getName() || '').trim();
        if (id && nm) {
          map[id] = nm;
          count++;
        }
      }
    } catch (eF) {}
  }

  try {
    const serialized = JSON.stringify(map);
    const byteLen = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(serialized) : serialized.length;
    if (byteLen < 95000) {
      CacheService.getScriptCache().put(PROJECT_A_LOADED_NAMES_CACHE_KEY_, serialized, 300);
    }
  } catch (ePut) {}
  return map;
}

function invalidateLoadedFileNamesCache_() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove(PROJECT_A_LOADED_NAMES_CACHE_KEY_);
    cache.remove(PROJECT_A_DRIVE_INV_CACHE_KEY_);
  } catch (e) {}
}

function buildDriveFileItemDto_(f, folderMeta) {
  if (!f) return null;
  try {
    const fid = String(f.getId() || '').trim();
    const name = String(f.getName() || '').trim();
    const mime = String((f.getMimeType && f.getMimeType()) || '').toLowerCase();
    const classified = classifySubirInboxFileType_(mime, name);
    if (!fid || !classified.ok) return null;
    const isImg = classified.kind === 'image';
    const updated = f.getLastUpdated ? f.getLastUpdated() : null;
    return {
      id: fid,
      name: name,
      kind: classified.kind,
      ext: classified.ext,
      mimeType: classified.mime,
      sizeBytes: Number((f.getSize && f.getSize()) || 0) || 0,
      updatedAt: updated ? updated.toISOString() : '',
      folderId: folderMeta && folderMeta.id ? String(folderMeta.id) : '',
      folderName: folderMeta && folderMeta.name ? String(folderMeta.name) : '',
      viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
      thumbUrl: isImg ? ('https://lh3.googleusercontent.com/d/' + fid + '=w800') : ''
    };
  } catch (eDto) {
    return null;
  }
}

function collectProjectADriveInventory_(forceRefresh) {
  try {
    if (!forceRefresh) {
      const cachedRaw = CacheService.getScriptCache().get(PROJECT_A_DRIVE_INV_CACHE_KEY_);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && Array.isArray(parsed.loadedDriveFiles) && Array.isArray(parsed.archivedFiles)) {
          return parsed;
        }
      }
    }
  } catch (eCacheInv) {}

  const startMs = Date.now();
  const MAX_INV_MS = 18000;
  const loadedDriveFiles = [];
  const archivedFiles = [];
  const loadedFileNames = {};
  const seenLoaded = {};
  const seenArch = {};
  let complete = true;

  const folderSpecs = [];
  // Taxonomía oficial 6 carpetas vivas en Cotizacipón (nunca escanea 1.1 Archivadas como Cargadas)
  const cotizScanSpecs = [
    { key: 'PRODUCTOS', tax: 'productos_generales', depth: 2 },
    { key: 'PORTADAS', tax: 'portadas', depth: 0 },
    { key: 'TELA_MADERA', tax: 'tela_madera', depth: 0 },
    { key: 'TELAS', tax: 'telas', depth: 0 },
    { key: 'MADERAS', tax: 'maderas', depth: 0 },
    { key: 'MATERIALES', tax: 'materiales', depth: 0 }
  ];
  for (let ci = 0; ci < cotizScanSpecs.length; ci++) {
    const cDef = cotizScanSpecs[ci];
    const resolved = resolveCotizacionFolder_(cDef.key, { silent: true });
    if (resolved && resolved.id) {
      folderSpecs.push({
        id: resolved.id,
        name: resolved.name,
        taxonomyCategory: cDef.tax,
        scanModelSubfolders: cDef.depth >= 1,
        scanNestedProductSubfolders: cDef.depth >= 2
      });
    }
  }
  // Respaldo legacy (se omite en vivo porque CATEGORIAS/FONDO BLANCO están en papelera; preserva compatibilidad en pruebas)
  for (let li = 0; li < CATEGORIAS_DEST_FOLDERS_.length; li++) {
    const c = CATEGORIAS_DEST_FOLDERS_[li];
    folderSpecs.push({ id: c.id, name: c.name, scanModelSubfolders: true });
  }
  folderSpecs.push({ id: CATEGORIAS_DEST_ROOT_FOLDER_ID_, name: 'CATEGORIAS MUEBLES Y ACCESORIOS', scanModelSubfolders: false });
  folderSpecs.push({ id: FOTOS_NUEVAS_CARGADO_FOLDER_ID_, name: 'FOTOS NUEVAS CARGADO', scanModelSubfolders: false });

  for (let i = 0; i < folderSpecs.length; i++) {
    if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
    const spec = folderSpecs[i];
    if (!spec || !spec.id || isForbiddenProjectBFolderId_(spec.id)) continue;
    try {
      const fld = DriveApp.getFolderById(spec.id);
      if (!fld || (fld.isTrashed && fld.isTrashed())) continue;
      const it = fld.getFiles();
      while (it && it.hasNext()) {
        if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
        const f = it.next();
        if (!f || (f.isTrashed && f.isTrashed())) continue;
        const dto = buildDriveFileItemDto_(f, spec);
        if (!dto || seenLoaded[dto.id]) continue;
        if (spec.taxonomyCategory) dto.taxonomyCategory = spec.taxonomyCategory;
        seenLoaded[dto.id] = true;
        loadedFileNames[dto.id] = dto.name;
        loadedDriveFiles.push(dto);
      }
      if (complete && spec.scanModelSubfolders && typeof fld.getFolders === 'function') {
        const subIt = fld.getFolders();
        while (subIt && subIt.hasNext()) {
          if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
          const subFld = subIt.next();
          if (!subFld || (subFld.isTrashed && subFld.isTrashed())) continue;
          const subId = String((subFld.getId && subFld.getId()) || '').trim();
          if (!subId || isForbiddenProjectBFolderId_(subId)) continue;
          const subName = String((subFld.getName && subFld.getName()) || '').trim();
          const subSpec = {
            id: subId,
            name: subName ? (spec.name + ' / ' + subName) : spec.name
          };
          const subFiles = subFld.getFiles();
          while (subFiles && subFiles.hasNext()) {
            if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
            const sf = subFiles.next();
            if (!sf || (sf.isTrashed && sf.isTrashed())) continue;
            const sdto = buildDriveFileItemDto_(sf, subSpec);
            if (!sdto || seenLoaded[sdto.id]) continue;
            if (subName) sdto.modelFolderName = subName;
            if (spec.taxonomyCategory) sdto.taxonomyCategory = spec.taxonomyCategory;
            seenLoaded[sdto.id] = true;
            loadedFileNames[sdto.id] = sdto.name;
            loadedDriveFiles.push(sdto);
          }
          if (complete && spec.scanNestedProductSubfolders && typeof subFld.getFolders === 'function') {
            const prodIt = subFld.getFolders();
            while (prodIt && prodIt.hasNext()) {
              if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
              const prodFld = prodIt.next();
              if (!prodFld || (prodFld.isTrashed && prodFld.isTrashed())) continue;
              const prodId = String((prodFld.getId && prodFld.getId()) || '').trim();
              if (!prodId || isForbiddenProjectBFolderId_(prodId)) continue;
              const prodName = String((prodFld.getName && prodFld.getName()) || '').trim();
              const prodSpec = {
                id: prodId,
                name: prodName ? (subSpec.name + ' / ' + prodName) : subSpec.name
              };
              const prodFiles = prodFld.getFiles();
              while (prodFiles && prodFiles.hasNext()) {
                if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
                const pf = prodFiles.next();
                if (!pf || (pf.isTrashed && pf.isTrashed())) continue;
                const pdto = buildDriveFileItemDto_(pf, prodSpec);
                if (!pdto || seenLoaded[pdto.id]) continue;
                if (prodName) pdto.modelFolderName = prodName;
                if (spec.taxonomyCategory) pdto.taxonomyCategory = spec.taxonomyCategory;
                seenLoaded[pdto.id] = true;
                loadedFileNames[pdto.id] = pdto.name;
                loadedDriveFiles.push(pdto);
              }
            }
          }
        }
      }
    } catch (eScanCat) {}
  }

  let archivedFolderId = '';
  const archMeta = resolveOrCreateProjectAArchivedFolder_(false);
  if (archMeta && archMeta.folder && complete) {
    archivedFolderId = archMeta.id;
    try {
      const archIt = archMeta.folder.getFiles();
      while (archIt && archIt.hasNext()) {
        if ((Date.now() - startMs) > MAX_INV_MS) { complete = false; break; }
        const af = archIt.next();
        if (!af || (af.isTrashed && af.isTrashed())) continue;
        const dto = buildDriveFileItemDto_(af, { id: archMeta.id, name: archMeta.name });
        if (!dto || seenArch[dto.id]) continue;
        seenArch[dto.id] = true;
        loadedFileNames[dto.id] = dto.name;
        archivedFiles.push(dto);
      }
    } catch (eScanArch) {}
  }

  loadedDriveFiles.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || String(a.name || '').localeCompare(String(b.name || ''), 'es'));
  archivedFiles.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || String(a.name || '').localeCompare(String(b.name || ''), 'es'));

  const result = {
    loadedDriveFiles: loadedDriveFiles,
    archivedFiles: archivedFiles,
    archivedFolderId: archivedFolderId,
    loadedFileNames: loadedFileNames,
    complete: complete
  };

  try {
    const cache = CacheService.getScriptCache();
    const namesJson = JSON.stringify(loadedFileNames);
    const namesLen = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(namesJson) : namesJson.length;
    if (namesLen < 95000) cache.put(PROJECT_A_LOADED_NAMES_CACHE_KEY_, namesJson, 120);
    const invJson = JSON.stringify(result);
    const invLen = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(invJson) : invJson.length;
    if (invLen < 95000) cache.put(PROJECT_A_DRIVE_INV_CACHE_KEY_, invJson, 90);
  } catch (ePutInv) {}

  return result;
}

function pruneTrashedFotosRecentUploads_(recentList) {
  const arr = Array.isArray(recentList) ? recentList : [];
  if (!arr.length) return arr;
  const kept = [];
  let changed = false;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    const fid = item && String(item.id || item.fileId || '').trim();
    if (!fid) continue;
    let alive = true;
    try {
      const f = DriveApp.getFileById(fid);
      if (!f || (f.isTrashed && f.isTrashed())) alive = false;
    } catch (eMiss) {
      alive = false;
    }
    if (alive) {
      kept.push(item);
    } else {
      changed = true;
    }
  }
  return changed ? writeFotosRecentUploads_(kept) : arr;
}

function resolveSubirInboxFolders_(ancestorMemo) {
  const folders = [];
  const folderIdsMap = {};
  let primaryFolder = null;

  function addFolderSafe(folderObj) {
    if (!folderObj) return;
    try {
      if (folderObj.isTrashed && folderObj.isTrashed()) return;
      const fid = String(folderObj.getId() || '').trim();
      if (!fid || folderIdsMap[fid]) return;
      if (isForbiddenProjectBFolderId_(fid) || isFolderOrAncestorForbiddenProjectB_(folderObj, 8, ancestorMemo)) return;
      if (isDestCategoryFolderId_(fid)) return;
      folderIdsMap[fid] = true;
      folders.push(folderObj);
      if (!primaryFolder) primaryFolder = folderObj;
    } catch (eAddF) {}
  }

  try {
    const baseSubir = DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_); // SUBIR PREN (exclusivo Proyecto A)
    addFolderSafe(baseSubir);
    if (baseSubir && !baseSubir.isTrashed() && folderIdsMap[SUBIR_INBOX_FOLDER_ID_]) {
      primaryFolder = baseSubir;
    }
  } catch (eBase) {}

  // Solo subcarpetas directas dentro de SUBIR PREN (protegidas contra IDs prohibidos de Proyecto B y categorías destino)
  const rootCount = folders.length;
  for (let i = 0; i < rootCount; i++) {
    try {
      const subIt = folders[i].getFolders();
      while (subIt.hasNext()) {
        const sub = subIt.next();
        if (!sub.isTrashed()) addFolderSafe(sub);
      }
    } catch (eSub) {}
  }

  return {
    primaryFolder: primaryFolder,
    folders: folders,
    folderIdsMap: folderIdsMap
  };
}

function listSubirInboxFilesInternal_(opts) {
  const includeThumbs = !!(opts && opts.includeThumbs);
  const ancestorMemo = (opts && opts.ancestorMemo) ? opts.ancestorMemo : {};
  ensureProjectAPublicFolders_(false);
  const resolved = (opts && opts.resolvedInbox) ? opts.resolvedInbox : resolveSubirInboxFolders_(ancestorMemo);
  const inboxFolders = resolved.folders || [];
  const inboxMap = resolved.folderIdsMap || {};
  const seenFileIds = {};
  const rawItems = [];

  for (let fIdx = 0; fIdx < inboxFolders.length; fIdx++) {
    const folder = inboxFolders[fIdx];
    const curFolderId = String((folder && folder.getId && folder.getId()) || '').trim();
    let it = null;
    try {
      it = folder.getFiles();
    } catch (eIt) {
      continue;
    }
    while (it && it.hasNext()) {
      let f = it.next();
      let shortcutId = '';
      try {
        if (!f || f.isTrashed()) continue;
        let mime = String(f.getMimeType() || '').toLowerCase();
        if (mime === 'application/vnd.google-apps.shortcut') {
          let targetFile = null;
          try {
            shortcutId = String(f.getId() || '').trim();
            const targetId = String((f.getTargetId && f.getTargetId()) || '').trim();
            if (!targetId || isForbiddenProjectBFolderId_(targetId)) continue;
            targetFile = DriveApp.getFileById(targetId);
          } catch (eSc) {
            continue;
          }
          if (!targetFile || (targetFile.isTrashed && targetFile.isTrashed())) continue;
          f = targetFile;
          mime = String(f.getMimeType() || '').toLowerCase();
          if (mime === 'application/vnd.google-apps.shortcut') continue;
        }
        const fid = String(f.getId() || '').trim();
        if (!fid || seenFileIds[fid] || isForbiddenProjectBFolderId_(fid)) continue;
        const name = String(f.getName() || '').trim();
        const classified = classifySubirInboxFileType_(mime, name);
        if (!classified.ok) continue;
        if (shortcutId) {
          if (!isFileInProjectAAllowedFolders_(f, inboxMap, ancestorMemo)) continue;
        } else {
          // Archivo listado directamente de una carpeta permitida de SUBIR PREN: solo verificar que ningún padre adicional sea de Proyecto B
          let hasForbiddenParent = false;
          try {
            const pIt = f.getParents();
            while (pIt && pIt.hasNext()) {
              const pf = pIt.next();
              const pid = String((pf && pf.getId && pf.getId()) || '').trim();
              if (!pid || pid === curFolderId) continue;
              if (isForbiddenProjectBFolderId_(pid) || isFolderOrAncestorForbiddenProjectB_(pf, 8, ancestorMemo)) {
                hasForbiddenParent = true;
                break;
              }
            }
          } catch (eParCheck) {
            hasForbiddenParent = true; // Fail closed
          }
          if (hasForbiddenParent) continue;
        }
        seenFileIds[fid] = true;
        const updated = f.getLastUpdated();
        rawItems.push({
          fileObj: f,
          id: fid,
          shortcutId: shortcutId,
          name: name,
          kind: classified.kind,
          ext: classified.ext,
          mimeType: classified.mime,
          sizeBytes: Number(f.getSize() || 0) || 0,
          updatedAt: updated ? updated.toISOString() : ''
        });
      } catch (eItem) {}
    }
  }

  rawItems.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || String(a.name || '').localeCompare(String(b.name || ''), 'es'));

  const files = [];
  let imgThumbCount = 0;
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const f = item.fileObj;
    const isImg = (item.kind === 'image');
    let thumbDataUrl = '';
    if (includeThumbs && isImg && imgThumbCount < 16) {
      imgThumbCount++;
      try {
        const tb = f.getThumbnail();
        if (tb) {
          const ct = String(tb.getContentType() || 'image/png');
          thumbDataUrl = 'data:' + ct + ';base64,' + Utilities.base64Encode(tb.getBytes());
        }
      } catch (eTb) {}
    }
    files.push({
      id: item.id,
      shortcutId: item.shortcutId || '',
      name: item.name,
      kind: item.kind,
      ext: item.ext,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      updatedAt: item.updatedAt,
      viewUrl: 'https://drive.google.com/file/d/' + item.id + '/view?usp=sharing',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + item.id,
      thumbUrl: isImg ? ('https://lh3.googleusercontent.com/d/' + item.id + '=w800') : '',
      thumbDataUrl: thumbDataUrl
    });
  }
  return files;
}

function sincronizarSkusHoja1DesdeInventario_(ss, flushNow, optsInternal) {
  const book = ss || getSpreadsheet_();
  const sh1 = book.getSheetByName('1');
  const shInv = book.getSheetByName(CONFIG.TAB_INVENTORY || 'INVENTARIO_EN_VIVO');
  if (!sh1 || !shInv || shInv.getLastRow() < 3) {
    return { ok: false, added: 0, totalHoja1: 0 };
  }

  const invRows = shInv.getRange(3, 1, shInv.getLastRow() - 2, 1).getDisplayValues();
  const skipLock = Boolean(optsInternal && optsInternal.skipLock === true);
  let lock = null;
  if (!skipLock) {
    const lockState = acquireScriptLockSafe_(8000);
    if (!lockState.ok) {
      return { ok: false, retryable: true, added: 0, totalHoja1: 0 };
    }
    lock = lockState.lock;
  }
  try {
    const maxRows1 = Math.max(3, sh1.getLastRow());
    const vals1 = sh1.getRange(1, 1, maxRows1, 1).getDisplayValues();
    const existingSet = {};
    let lastSkuRowInColA = 2; // Jamás tocar Fila 1 (encabezados) ni Fila 2 (ARRAYFORMULA B2, C2, E2, F2)
    let totalExisting = 0;

    for (let i = 2; i < vals1.length; i++) {
      const sk = String((vals1[i] && vals1[i][0]) || '').trim().toUpperCase();
      if (sk && sk !== 'SKU') {
        lastSkuRowInColA = i + 1;
        if (!existingSet[sk]) {
          existingSet[sk] = true;
          totalExisting++;
        }
      }
    }

    const toAppend = [];
    for (let j = 0; j < invRows.length; j++) {
      const raw = String((invRows[j] && invRows[j][0]) || '').trim();
      const sk = raw.toUpperCase();
      if (!sk || sk === 'SKU') continue;
      if (!existingSet[sk]) {
        existingSet[sk] = true;
        toAppend.push([sk]);
      }
    }

    if (toAppend.length > 0) {
      const startRow = Math.max(3, lastSkuRowInColA + 1);
      const endRow = startRow + toAppend.length - 1;
      if (sh1.getMaxRows() < endRow) {
        sh1.insertRowsAfter(sh1.getMaxRows(), endRow - sh1.getMaxRows());
      }
      const writeRng = sh1.getRange(startRow, 1, toAppend.length, 1);
      writeRng.setNumberFormat('@');
      writeRng.setValues(toAppend);
      if (flushNow) SpreadsheetApp.flush();
    }

    return {
      ok: true,
      added: toAppend.length,
      totalHoja1: totalExisting + toAppend.length
    };
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (eRel1) {}
    }
  }
}

function handleFotosSubirList_(body) {
  const auth = verifyExclusiveKevinOwner_(null, body);
  if (!auth.ok) return auth;

  let pendingDeletesProcessed = false;
  let hadPendingDeletes = false;
  if (body && body.pendingDeletes && typeof body.pendingDeletes === 'object') {
    const startPendMs = Date.now();
    const MAX_PEND_MS = 8000;
    try {
      const pd = body.pendingDeletes;
      const pSkus = Array.isArray(pd.skus) ? pd.skus : [];
      const pFiles = Array.isArray(pd.fileIds) ? pd.fileIds : [];
      hadPendingDeletes = (pSkus.length > 0 || pFiles.length > 0);
      let allCompleted = true;
      for (let i = 0; i < pSkus.length; i++) {
        if ((Date.now() - startPendMs) > MAX_PEND_MS) { allCompleted = false; break; }
        if (pSkus[i]) handleFotosDelete_(Object.assign({}, body, { sku: pSkus[i], skipListReturn: true }));
      }
      for (let j = 0; j < pFiles.length; j++) {
        if ((Date.now() - startPendMs) > MAX_PEND_MS) { allCompleted = false; break; }
        const pfid = String(pFiles[j] || '').trim();
        if (!pfid) continue;
        try {
          const checkF = DriveApp.getFileById(pfid);
          if (!checkF || checkF.isTrashed()) continue;
        } catch (eMissF) {
          continue;
        }
        handleFotosDelete_(Object.assign({}, body, { driveFileId: pfid, source: 'INBOX', skipListReturn: true }));
      }
      pendingDeletesProcessed = allCompleted;
    } catch (ePend) {}
  }

  let skuSync = { added: 0, totalHoja1: 0 };
  if (body && body.syncSkus) {
    try {
      skuSync = sincronizarSkusHoja1DesdeInventario_(getSpreadsheet_(), false) || skuSync;
    } catch (eSync1) {}
  }

  const currentRev = getFotosInboxRev_();
  let recentUploads = readFotosRecentUploads_();
  const sinceRev = String((body && body.sinceRev) || '').trim();
  const forceRefresh = !!(body && body.forceRefresh);
  const includeThumbs = !!(body && body.includeThumbs);
  const includeLoadedNames = !!(body && body.includeLoadedNames);
  const includeDriveInventory = !!(body && body.includeDriveInventory);
  const metaCacheKey = 'FOTOS_INBOX_META_V1_' + currentRev;
  const snapCacheKey = 'FOTOS_INBOX_SNAP_' + (includeThumbs ? 'T' : 'F') + '_V1_' + currentRev;

  // Fast path cero DriveApp: si sinceRev coincide con la revisión actual y la caché de 90s está fresca
  if (sinceRev && sinceRev === currentRev && !forceRefresh && !hadPendingDeletes && !(body && body.syncSkus) && !includeLoadedNames && !includeDriveInventory) {
    try {
      const metaRaw = CacheService.getScriptCache().get(metaCacheKey);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        if (meta && typeof meta === 'object') {
          const cachedPrimaryId = String(meta.primaryId || SUBIR_INBOX_FOLDER_ID_);
          return {
            ok: true,
            unchanged: true,
            rev: currentRev,
            pendingCount: Number(meta.pendingCount || 0) || 0,
            recentUploads: recentUploads,
            pendingDeletesProcessed: pendingDeletesProcessed,
            inboxFolderId: cachedPrimaryId,
            inboxFolderUrl: 'https://drive.google.com/drive/folders/' + cachedPrimaryId,
            destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destFolders: CATEGORIAS_DEST_FOLDERS_,
            hoja1SkusAdded: skuSync.added || 0,
            hoja1TotalSkus: skuSync.totalHoja1 || 0
          };
        }
      }
    } catch (eMetaFast) {}
  }

  // Snapshot cache hit (90s keyed by rev) para múltiples dispositivos simultáneos sin repetir DriveApp
  if (!forceRefresh && !hadPendingDeletes && !includeDriveInventory) {
    try {
      const snapRaw = CacheService.getScriptCache().get(snapCacheKey);
      if (snapRaw) {
        const snap = JSON.parse(snapRaw);
        if (snap && Array.isArray(snap.files)) {
          const cachedPrimaryId = String(snap.primaryId || SUBIR_INBOX_FOLDER_ID_);
          const loadedFileNames = includeLoadedNames ? collectLoadedFileNamesMap_(false) : undefined;
          return {
            ok: true,
            unchanged: false,
            fromCache: true,
            rev: currentRev,
            pendingCount: snap.files.length,
            recentUploads: recentUploads,
            pendingDeletesProcessed: pendingDeletesProcessed,
            inboxFolderId: cachedPrimaryId,
            inboxFolderUrl: 'https://drive.google.com/drive/folders/' + cachedPrimaryId,
            destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
            destFolders: CATEGORIAS_DEST_FOLDERS_,
            hoja1SkusAdded: skuSync.added || 0,
            hoja1TotalSkus: skuSync.totalHoja1 || 0,
            files: snap.files,
            loadedFileNames: loadedFileNames
          };
        }
      }
    } catch (eSnapRead) {}
  }

  ensureProjectAPublicFolders_(false);
  const ancestorMemo = {};
  const resolved = resolveSubirInboxFolders_(ancestorMemo);
  const primaryId = (resolved.primaryFolder && resolved.primaryFolder.getId()) || SUBIR_INBOX_FOLDER_ID_;
  const files = listSubirInboxFilesInternal_({
    includeThumbs: includeThumbs,
    resolvedInbox: resolved,
    ancestorMemo: ancestorMemo
  });

  try {
    const cache = CacheService.getScriptCache();
    cache.put(metaCacheKey, JSON.stringify({ primaryId: primaryId, pendingCount: files.length }), 90);
    const snapJson = JSON.stringify({ primaryId: primaryId, files: files });
    const snapBytes = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(snapJson) : snapJson.length;
    if (snapBytes < 95000) {
      cache.put(snapCacheKey, snapJson, 90);
    }
  } catch (eSnapPut) {}

  let driveInv = null;
  if (includeDriveInventory || forceRefresh) {
    driveInv = collectProjectADriveInventory_(forceRefresh);
    recentUploads = pruneTrashedFotosRecentUploads_(recentUploads);
  }
  const loadedFileNames = driveInv
    ? driveInv.loadedFileNames
    : (includeLoadedNames ? collectLoadedFileNamesMap_(false) : undefined);

  return {
    ok: true,
    unchanged: false,
    rev: currentRev,
    pendingCount: files.length,
    recentUploads: recentUploads,
    pendingDeletesProcessed: pendingDeletesProcessed,
    inboxFolderId: primaryId,
    inboxFolderUrl: 'https://drive.google.com/drive/folders/' + primaryId,
    destRootFolderId: CATEGORIAS_DEST_ROOT_FOLDER_ID_,
    destRootFolderUrl: 'https://drive.google.com/drive/folders/' + CATEGORIAS_DEST_ROOT_FOLDER_ID_,
    destFolders: CATEGORIAS_DEST_FOLDERS_,
    archivedFolderId: driveInv ? (driveInv.archivedFolderId || '') : getProjectAArchivedFolderIdFast_(),
    hoja1SkusAdded: skuSync.added || 0,
    hoja1TotalSkus: skuSync.totalHoja1 || 0,
    files: files,
    loadedFileNames: loadedFileNames,
    loadedDriveFiles: driveInv ? driveInv.loadedDriveFiles : undefined,
    archivedFiles: driveInv ? driveInv.archivedFiles : undefined,
    driveSyncComplete: driveInv ? !!driveInv.complete : undefined
  };
}

function handleFotosSyncSkus_(body) {
  const ss = getSpreadsheet_();
  const auth = verifyExclusiveKevinOwner_(ss, body);
  if (!auth.ok) return auth;

  ensureProjectAPublicFolders_(false);

  // Si se proporcionó un SKU puntual recién dado de alta en S Mueblería ERP (aún con 0 stock), consultarlo directo por WCF
  const querySku = String((body && body.querySku) || '').trim().toUpperCase();
  let directErpFound = null;
  if (querySku && querySku.length >= 3) {
    try {
      const wcfProd = buscarProductoPorClaveWcf_(querySku);
      if (wcfProd && wcfProd.IdProducto && String(wcfProd.Clave || '').trim().toUpperCase() === querySku) {
        directErpFound = wcfProd;
        const shPl = ss.getSheetByName('plantilla');
        if (shPl && shPl.getLastColumn() >= 34) {
          const aeVals = shPl.getRange(2, 31, Math.max(1, shPl.getLastRow() - 1), 1).getDisplayValues();
          let existsInPl = false;
          let lastAe = 1;
          for (let i = 0; i < aeVals.length; i++) {
            const cSk = String(aeVals[i][0] || '').trim().toUpperCase();
            if (cSk) {
              lastAe = i + 2;
              if (cSk === querySku) { existsInPl = true; break; }
            }
          }
          if (!existsInPl) {
            const nextAe = lastAe + 1;
            if (shPl.getMaxRows() < nextAe) shPl.insertRowsAfter(shPl.getMaxRows(), nextAe - shPl.getMaxRows());
            shPl.getRange(nextAe, 31, 1, 1).setNumberFormat('@');
            shPl.getRange(nextAe, 31, 1, 4).setValues([[
              querySku,
              String(wcfProd.IdProducto).trim(),
              cleanInvCell_(wcfProd.Nombre) || querySku,
              Number(wcfProd.Precio || 0) || ''
            ]]);
          }
        }
      }
    } catch (eDirectWcf) {}
  }

  let erpSyncRes = { ok: false, newSkusAdded: 0, hoja1SkusAdded: 0 };
  try {
    erpSyncRes = sincronizarInventarioEnVivoDesdeERP({ silentUi: true }) || erpSyncRes;
  } catch (eErp) {}

  const hoja1Res = sincronizarSkusHoja1DesdeInventario_(ss, true);
  const totalAddedHoja1 = ((erpSyncRes && erpSyncRes.hoja1SkusAdded) || 0) + ((hoja1Res && hoja1Res.added) || 0);

  if (totalAddedHoja1 > 0 || (erpSyncRes && erpSyncRes.newSkusAdded > 0)) {
    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: 'SINCRONIZACIÓN DE SKUS EN HOJA "1"',
        estado: '✅ OK',
        usuario: 'Kevin Reyna (' + OWNER_FOTOS_EMAIL_ + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: '+' + totalAddedHoja1 + ' en Hoja "1"',
        detalle: 'SKUs sincronizados desde S Mueblería ERP / INVENTARIO_EN_VIVO hacia Hoja "1" (total: ' + (hoja1Res.totalHoja1 || 0) + ').',
        analisis: 'Fórmulas maestras B2:F2 y F2 intactas.'
      });
    } catch (eHist) {}
  }

  return {
    ok: true,
    erpSynced: !!(erpSyncRes && erpSyncRes.ok),
    invAdded: (erpSyncRes && erpSyncRes.newSkusAdded) || 0,
    hoja1Added: totalAddedHoja1,
    totalHoja1: (hoja1Res && hoja1Res.totalHoja1) || 0,
    directErpSku: directErpFound ? String(directErpFound.Clave || '').toUpperCase() : '',
    timestamp: formatCancunNow_()
  };
}

function handleFotosSubirUploadInbox_(body) {
  try {
    const auth = verifyExclusiveKevinOwner_(null, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const parsed = parseUploadFileDataUrl_(body && body.dataUrl, body && body.fileName, 'archivo-' + Date.now());
    if (!parsed.ok) return parsed;

    // Subir binario a Drive FUERA del ScriptLock para habilitar paralelismo real (CONCURRENCY = 3)
    ensureProjectAPublicFolders_(false);
    const resolved = resolveSubirInboxFolders_();
    const inbox = resolved.primaryFolder || DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_);
    ensurePublicSharingItem_(inbox);
    const created = inbox.createFile(parsed.blob);
    ensurePublicSharingItem_(created);
    const fid = created.getId();
    const createdName = String(created.getName() || parsed.fileName).trim();
    const sizeBytes = Number(created.getSize() || parsed.sizeBytes || 0) || 0;
    const updatedIso = new Date().toISOString();

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      try { created.setTrashed(true); } catch (eRbInb) {}
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let nextRev = '';
    let recentUploads = [];
    try {
      nextRev = bumpFotosInboxRev_({ skipRemoteMcpRefresh: true, skipMcpCacheBump: true });
      recentUploads = recordFotosRecentUpload_({
        id: fid,
        fileId: fid,
        targetKey: 'INBOX',
        targetLabel: createdName,
        targetKind: parsed.kind === 'document' ? 'DOCUMENTO' : 'SUBIR_PREN',
        kind: parsed.kind,
        ext: parsed.ext,
        fileName: createdName,
        viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
        thumbUrl: parsed.kind === 'image' ? ('https://lh3.googleusercontent.com/d/' + fid + '=w800') : '',
        destFolderName: 'SUBIR PREN',
        actorEmail: actorEmail,
        ts: Date.now()
      });
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    try {
      registrarEventoHistorial_(getSpreadsheet_(), {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos (SUBIR)',
        evento: parsed.kind === 'document' ? 'DOCUMENTO SUBIDO A SUBIR PREN' : 'FOTO SUBIDA A SUBIR PREN',
        estado: '✅ OK',
        usuario: actorEmail,
        sucursal: 'FOTOS',
        referencia: createdName || fid,
        detalle: 'Archivo subido a carpeta SUBIR PREN (' + Math.max(1, Math.round(sizeBytes / 1024)) + ' KB).',
        analisis: 'Guardado en Drive Proyecto A (SUBIR PREN).'
      });
    } catch (eHistUp) {}

    const isImg = (parsed.kind === 'image');
    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      file: {
        id: fid,
        name: createdName,
        kind: parsed.kind,
        ext: parsed.ext,
        mimeType: parsed.mime,
        sizeBytes: sizeBytes,
        updatedAt: updatedIso,
        viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=sharing',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
        thumbUrl: isImg ? ('https://lh3.googleusercontent.com/d/' + fid + '=w800') : ''
      },
      files: (body && body.skipListReturn) ? undefined : listSubirInboxFilesInternal_()
    };
  } catch (errUpInbox) {
    return {
      ok: false,
      error: (errUpInbox && errUpInbox.message) ? errUpInbox.message : String(errUpInbox)
    };
  }
}

function handleFotosSubirAssign_(body) {
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    const driveFileId = String((body && body.driveFileId) || '').trim();
    if (!skuUpper) {
      return { ok: false, error: 'Selecciona primero el SKU del producto.' };
    }
    if (!driveFileId) {
      return { ok: false, error: 'Selecciona primero una fotografía.' };
    }

    const sh1 = ss.getSheetByName('1');
    if (!sh1) {
      return { ok: false, error: 'No se encontró la hoja "1" en el documento maestro.' };
    }

    ensureProjectAPublicFolders_(false);

    const reqFolderId = String((body && body.targetFolderId) || '').trim();
    const reqDestMeta = reqFolderId
      ? (CATEGORIAS_DEST_FOLDERS_.find((f) => f.id === reqFolderId) || null)
      : null;
    if (reqFolderId && (isForbiddenProjectBFolderId_(reqFolderId) || !reqDestMeta)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Carpeta destino inválida o fuera de CATEGORIAS MUEBLES Y ACCESORIOS.'
      };
    }

    const providedName = String((body && body.productName) || '').trim();
    const providedTipo = String((body && body.tipo) || '').trim();
    const providedCategoria = String((body && body.categoria) || '').trim();
    const providedModelo = String((body && (body.modelo || body.modelName)) || '').trim();
    const providedProveedor = String((body && body.proveedor) || '').trim();
    const hasCompleteFrontMeta = Boolean(providedProveedor && providedCategoria && providedName);
    const sheetInvMeta = hasCompleteFrontMeta
      ? { nombre: '', tipo: '', categoria: '', modelo: '', proveedor: '' }
      : lookupInvMetaFast_(ss, skuUpper);
    const invMeta = {
      nombre: sheetInvMeta.nombre || providedName,
      tipo: sheetInvMeta.tipo || providedTipo,
      categoria: sheetInvMeta.categoria || providedCategoria,
      modelo: sheetInvMeta.modelo || providedModelo,
      proveedor: sheetInvMeta.proveedor || providedProveedor
    };

    // Pre-lectura puntual fuera del lock (evita 3 lecturas completas 9,500x4 de Hoja "1"):
    // obtiene preSheetName e isUsedByOtherSku (copy vs move)
    let isUsedByOtherSku = false;
    let preSheetName = '';
    try {
      const preLastRow = sh1.getLastRow();
      if (preLastRow >= 3) {
        const preColARng = sh1.getRange(3, 1, preLastRow - 2, 1);
        const preColDRng = sh1.getRange(3, 4, preLastRow - 2, 1);
        if (typeof preColARng.createTextFinder === 'function' && typeof preColDRng.createTextFinder === 'function') {
          const skuHits = preColARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
          for (let h = 0; h < skuHits.length; h++) {
            const rNum = skuHits[h].getRow();
            if (rNum < 3) continue;
            const rVals = sh1.getRange(rNum, 1, 1, 4).getDisplayValues()[0];
            if (!preSheetName && rVals[1]) preSheetName = String(rVals[1]).trim();
            if (preSheetName) break;
          }
          const idHits = preColDRng.createTextFinder(driveFileId).matchEntireCell(false).matchCase(true).findAll();
          for (let d = 0; d < idHits.length; d++) {
            const rNum = idHits[d].getRow();
            if (rNum < 3) continue;
            const rSku = String(sh1.getRange(rNum, 1).getDisplayValue() || '').trim().toUpperCase();
            if (rSku && rSku !== skuUpper) {
              isUsedByOtherSku = true;
              break;
            }
          }
        } else {
          const preVals = sh1.getRange(3, 1, preLastRow - 2, 4).getDisplayValues();
          for (let i = 0; i < preVals.length; i++) {
            const cellSku = String(preVals[i][0] || '').trim().toUpperCase();
            const cellUrl = String(preVals[i][3] || '').trim();
            if (cellSku === skuUpper) {
              if (!preSheetName && preVals[i][1]) preSheetName = String(preVals[i][1]).trim();
            } else if (cellSku && cellUrl && cellUrl.indexOf(driveFileId) !== -1) {
              isUsedByOtherSku = true;
            }
          }
        }
      }
    } catch (ePreScan) {}

    const resolvedDest = resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, reqDestMeta, Boolean(body && body.forceTargetFolderId), {
      forceProductFolder: Boolean(body && (body.isMultiPhoto || Number(body.totalBatchCount) > 1 || body.hasVideo)),
      newFileId: driveFileId,
      productName: providedName
    });
    const destMeta = resolvedDest.meta;
    const destCategoryFolder = resolvedDest.folder;
    ensurePublicSharingItemCached_(destCategoryFolder, 3600);
    const modelDest = resolvedDest.isMcpCustom
      ? { folder: destCategoryFolder, id: destMeta.id, name: destMeta.name, modelFolderName: '' }
      : resolveOrCreateModelSubfolder_(destCategoryFolder, destMeta, invMeta.modelo, { createIfMissing: true });
    const destFolder = modelDest.folder;
    const effectiveDestName = modelDest.name || destMeta.name;
    const effectiveDestId = modelDest.id || destMeta.id;

    const effectiveName = preSheetName || invMeta.nombre || providedName || skuUpper;

    if (isForbiddenProjectBFolderId_(driveFileId)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Aislamiento Proyecto A/B: no se permite mover ni asignar recursos de carpetas de Prompts/Odoo.'
      };
    }
    const srcFile = DriveApp.getFileById(driveFileId);
    const srcCheck = validateProjectASourceFile_(srcFile, 'fotos_subir_assign');
    if (!srcCheck.ok) {
      return srcCheck;
    }

    // Respetar siempre el nombre original de la foto tal como se cargó/colocó
    const origName = String(srcFile.getName() || '').trim();
    const mimeLower = String(srcFile.getMimeType() || '').toLowerCase();
    const fallbackExt = mimeLower.indexOf('png') !== -1 ? '.png' : (mimeLower.indexOf('webp') !== -1 ? '.webp' : '.jpg');
    const preservedFileName = origName || (skuUpper + fallbackExt);

    let file = srcFile;
    const isReadOnlySrc = Boolean(srcCheck.readOnlySource);
    const reuseFromLoaded = isUsedByOtherSku || !!(body && body.fromLoaded) || isReadOnlySrc;

    if (reuseFromLoaded) {
      try {
        file = srcFile.makeCopy(preservedFileName, destFolder);
      } catch (eCopyLoaded) {
        if (isReadOnlySrc) {
          return {
            ok: false,
            error: 'No se pudo copiar la fotografía desde el catálogo solo-copia sin alterar el original.'
          };
        }
        file = srcFile;
      }
    } else {
      file.moveTo(destFolder);
      cleanDuplicatesInSubirInbox_(file, preservedFileName, body && body.shortcutId, null);
    }

    ensurePublicSharingItem_(file);

    try {
      file.setDescription(
        'SKU: ' + skuUpper +
        ' | Producto: ' + effectiveName +
        ' | Categoría Drive: ' + destMeta.name +
        ' | Asignado por: ' + actorEmail +
        ' | Fecha: ' + formatCancunNow_()
      );
    } catch (eDesc) {}

    const finalFileId = file.getId();
    const finalFileName = String(file.getName() || preservedFileName).trim();
    const driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';

    // Lock corto ÚNICAMENTE para escribir en Hoja "1" sin bloquear operaciones Drive concurrentes
    let primaryRowNumber = 0;
    let wasAppended = false;
    let previousUrl = '';
    let formulaResolvedName = effectiveName;
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    try {
      const matchedRows = [];
      let lastSkuRowInColA = 2; // Nunca escribir en fila 1 ni fila 2 (fórmulas maestras)
      const lastRow1 = Math.max(2, sh1.getLastRow());
      const colARng = lastRow1 >= 3 ? sh1.getRange(3, 1, lastRow1 - 2, 1) : null;

      if (colARng && typeof colARng.createTextFinder === 'function') {
        const hits = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
        for (let h = 0; h < hits.length; h++) {
          const rNum = hits[h].getRow();
          if (rNum >= 3) {
            matchedRows.push(rNum);
            if (!previousUrl) previousUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
          }
        }
        if (matchedRows.length === 0) {
          const colAVals = colARng.getValues();
          for (let k = colAVals.length - 1; k >= 0; k--) {
            if (String(colAVals[k][0] || '').trim()) {
              lastSkuRowInColA = k + 3;
              break;
            }
          }
        }
      } else if (lastRow1 >= 3) {
        const vals1 = sh1.getRange(3, 1, lastRow1 - 2, 4).getDisplayValues();
        for (let i = 0; i < vals1.length; i++) {
          const rowNum = i + 3;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku) {
            lastSkuRowInColA = rowNum;
            if (cellSku === skuUpper) {
              matchedRows.push(rowNum);
              if (!previousUrl && cellUrl) previousUrl = cellUrl;
            }
          }
        }
      }

      if (matchedRows.length > 0) {
        primaryRowNumber = matchedRows[0];
        for (let m = 0; m < matchedRows.length; m++) {
          sh1.getRange(matchedRows[m], 4).setValue(driveViewUrl);
        }
      } else {
        wasAppended = true;
        primaryRowNumber = Math.max(3, lastSkuRowInColA + 1);
        if (primaryRowNumber > sh1.getMaxRows()) {
          sh1.insertRowAfter(sh1.getMaxRows());
        }
        const colACell = sh1.getRange(primaryRowNumber, 1);
        if (typeof colACell.setNumberFormat === 'function') colACell.setNumberFormat('@');
        colACell.setValue(skuUpper);
        sh1.getRange(primaryRowNumber, 4).setValue(driveViewUrl);
      }

      SpreadsheetApp.flush();
      invalidateLoadedFileNamesCache_();
      if (wasAppended) {
        try {
          const bVal = String(sh1.getRange(primaryRowNumber, 2).getDisplayValue() || '').trim();
          if (bVal) formulaResolvedName = bVal;
        } catch (eReadB) {}
      }
    } finally {
      try { lock.releaseLock(); } catch (e) {}
    }

    const prevReplacedId = extractDriveFileIdFromCell_(previousUrl);
    const replacedCleanup = prevReplacedId
      ? trashReplacedProjectAPhotoSafe_(ss, prevReplacedId, finalFileId, skuUpper)
      : { trashed: false, reason: 'none' };

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock hacia Proyecto B (FOTOS MUEBLES / ACESSORIOS / TELAS / MADERAS)
    const projectBMirror = mirrorFileToProjectBOdoo_(file, {
      mirrorType: 'auto',
      sku: skuUpper,
      categoryKey: destMeta.key,
      categoria: invMeta.categoria,
      tipo: invMeta.tipo,
      nombre: formulaResolvedName || effectiveName,
      fileName: finalFileName
    });

    const nextRev = bumpFotosInboxRev_();
    const recentUploads = recordFotosRecentUpload_({
      id: finalFileId,
      fileId: finalFileId,
      targetKey: skuUpper,
      targetLabel: formulaResolvedName,
      targetKind: 'SKU',
      kind: 'image',
      ext: String(finalFileName.split('.').pop() || 'jpg').toLowerCase(),
      fileName: finalFileName,
      viewUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
      destFolderName: destMeta.name,
      actorEmail: actorEmail,
      ts: Date.now()
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: reuseFromLoaded
          ? 'FOTO TOMADA DE CARGADAS Y ASIGNADA EN HOJA "1"'
          : (wasAppended ? 'NUEVO SKU + FOTO ASIGNADA DESDE SUBIR PREN' : 'FOTO ACTUALIZADA EN HOJA "1" DESDE SUBIR PREN'),
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper + ' · Fila ' + primaryRowNumber,
        detalle: (reuseFromLoaded ? 'Tomada de fotos cargadas hacia "' : 'Movida de SUBIR PREN a "') + effectiveDestName + '" conservando nombre "' + finalFileName + '"' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') +
          ' · Guardada en Hoja "1"!D' + primaryRowNumber + ': ' + driveViewUrl,
        analisis: previousUrl
          ? ('Reemplazó link anterior: ' + previousUrl + (replacedCleanup.trashed ? ' · Foto anterior enviada a papelera.' : ''))
          : 'Producto previamente sin foto en Columna D.'
      });
    } catch (eHist) {}
    try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO ASIGNADA A CLAVE', sku: skuUpper, nombre: formulaResolvedName, detalle: 'Foto asignada · ' + (finalFileName || '') + (effectiveDestName ? (' · ' + effectiveDestName) : ''), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      sku: skuUpper,
      productName: formulaResolvedName,
      rowNumber: primaryRowNumber,
      wasAppended: wasAppended,
      reusedLoaded: reuseFromLoaded,
      previousUrl: previousUrl,
      newUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w900',
      fileId: finalFileId,
      fileName: finalFileName,
      destFolderKey: destMeta.key,
      categoryFolderId: destMeta.id,
      destFolderId: effectiveDestId,
      destFolderName: effectiveDestName,
      modelFolderName: modelDest.modelFolderName || '',
      destFolderUrl: 'https://drive.google.com/drive/folders/' + effectiveDestId,
      projectBMirror: projectBMirror,
      remainingFiles: (body && body.skipListReturn) ? undefined : listSubirInboxFilesInternal_(),
      timestamp: formatCancunNow_()
    };
  } catch (errAssign) {
    try {
      registrarEventoHistorial_(getSpreadsheet_(), {
        clasificacion: 'FALLO DE CÓDIGO',
        modulo: 'AppsScript · handleFotosSubirAssign_',
        evento: 'ERROR AL ASIGNAR FOTO DESDE SUBIR A HOJA "1"',
        estado: '❌ ERROR',
        usuario: String((body && (body.advisorEmail || body.email)) || OWNER_FOTOS_EMAIL_),
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: String((body && body.sku) || ''),
        detalle: (errAssign && errAssign.message) ? errAssign.message : String(errAssign),
        analisis: analizarCausaFalloCodigo_(errAssign, 'AppsScript · handleFotosSubirAssign_', 'fotos_subir_assign')
      });
    } catch (eLogIgnore) {}
    return {
      ok: false,
      error: (errAssign && errAssign.message) ? errAssign.message : String(errAssign)
    };
  }
}

function handleFotosDirectUploadAssign_(body) {
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    if (!skuUpper) {
      return { ok: false, error: 'Selecciona primero el SKU del producto.' };
    }
    const parsed = parseUploadImageDataUrl_(body && body.dataUrl, body && body.fileName, skuUpper);
    if (!parsed.ok) return parsed;

    const sh1 = ss.getSheetByName('1');
    if (!sh1) {
      return { ok: false, error: 'No se encontró la hoja "1" en el documento maestro.' };
    }

    ensureProjectAPublicFolders_(false);

    // Acomodar automáticamente hacia la carpeta destino configurada para MCP o respaldo por Modelo/Categoría
    const providedDirectName = String((body && body.productName) || '').trim();
    const providedDirectTipo = String((body && body.tipo) || '').trim();
    const providedDirectCategoria = String((body && body.categoria) || '').trim();
    const providedDirectModelo = String((body && (body.modelo || body.modelName)) || '').trim();
    const providedDirectProveedor = String((body && body.proveedor) || '').trim();
    const hasCompleteDirectMeta = Boolean(providedDirectProveedor && providedDirectCategoria && providedDirectName);
    const sheetInvMeta = hasCompleteDirectMeta
      ? { nombre: '', tipo: '', categoria: '', modelo: '', proveedor: '' }
      : lookupInvMetaFast_(ss, skuUpper);
    const invMeta = {
      nombre: sheetInvMeta.nombre || providedDirectName || skuUpper,
      tipo: sheetInvMeta.tipo || providedDirectTipo,
      categoria: sheetInvMeta.categoria || providedDirectCategoria,
      modelo: sheetInvMeta.modelo || providedDirectModelo,
      proveedor: sheetInvMeta.proveedor || providedDirectProveedor
    };
    const resolvedDest = resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, null, false, {
      forceProductFolder: Boolean(body && (body.isMultiPhoto || Number(body.totalBatchCount) > 1 || body.hasVideo)),
      productName: providedDirectName
    });
    const destMeta = resolvedDest.meta;
    const destCategoryFolder = resolvedDest.folder;
    ensurePublicSharingItemCached_(destCategoryFolder, 3600);
    const modelDest = resolvedDest.isMcpCustom
      ? { folder: destCategoryFolder, id: destMeta.id, name: destMeta.name, modelFolderName: '' }
      : resolveOrCreateModelSubfolder_(destCategoryFolder, destMeta, invMeta.modelo, { createIfMissing: true });
    const destFolder = modelDest.folder;
    const effectiveDestName = modelDest.name || destMeta.name;
    const effectiveDestId = modelDest.id || destMeta.id;

    // P1-01: subir binario a Drive FUERA del ScriptLock global para evitar contención;
    // si el candado de Sheets está ocupado o falla el guardado, se revierte a papelera sin dejar duplicados.
    const createdFile = destFolder.createFile(parsed.blob);
    ensurePublicSharingItem_(createdFile);
    try {
      createdFile.setDescription(
        'SKU: ' + skuUpper +
        ' | Producto: ' + invMeta.nombre +
        ' | Categoría Drive: ' + effectiveDestName +
        ' | Subido directo por: ' + actorEmail +
        ' | Fecha: ' + formatCancunNow_()
      );
    } catch (eDesc) {}
    const finalFileId = createdFile.getId();
    const finalFileName = String(createdFile.getName() || parsed.fileName).trim();
    const driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';

    // Adquirir ScriptLock únicamente para actualizar la hoja "1" y la revisión de bandeja
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      try { createdFile.setTrashed(true); } catch (eRbLock) {}
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let previousUrl = '';
    let primaryRowNumber = 0;
    let wasAppended = false;
    let nextRev = '';
    let recentUploads = [];
    try {
      const matchedRows = [];
      const lastRow1 = Math.max(2, sh1.getLastRow());
      const colARng = lastRow1 >= 3 ? sh1.getRange(3, 1, lastRow1 - 2, 1) : null;

      if (colARng && typeof colARng.createTextFinder === 'function') {
        const hits = colARng.createTextFinder(skuUpper).matchEntireCell(true).matchCase(false).findAll();
        for (let h = 0; h < hits.length; h++) {
          const rNum = hits[h].getRow();
          if (rNum >= 3) {
            matchedRows.push(rNum);
            if (!previousUrl) previousUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
          }
        }
      } else if (lastRow1 >= 3) {
        const vals1 = sh1.getRange(3, 1, lastRow1 - 2, 4).getValues();
        for (let i = 0; i < vals1.length; i++) {
          if (String(vals1[i][0] || '').trim().toUpperCase() === skuUpper) {
            matchedRows.push(i + 3);
            if (!previousUrl && vals1[i][3]) previousUrl = String(vals1[i][3]).trim();
          }
        }
      }

      if (matchedRows.length > 0) {
        primaryRowNumber = matchedRows[0];
        for (let m = 0; m < matchedRows.length; m++) {
          sh1.getRange(matchedRows[m], 4).setValue(driveViewUrl);
        }
      } else {
        wasAppended = true;
        let lastNonEmptyA = 2;
        if (lastRow1 >= 3) {
          const colAVals = sh1.getRange(3, 1, lastRow1 - 2, 1).getValues();
          for (let k = colAVals.length - 1; k >= 0; k--) {
            if (String(colAVals[k][0] || '').trim()) {
              lastNonEmptyA = k + 3;
              break;
            }
          }
        }
        primaryRowNumber = Math.max(3, lastNonEmptyA + 1);
        if (primaryRowNumber > sh1.getMaxRows()) sh1.insertRowAfter(sh1.getMaxRows());
        const colACell = sh1.getRange(primaryRowNumber, 1);
        if (typeof colACell.setNumberFormat === 'function') colACell.setNumberFormat('@');
        colACell.setValue(skuUpper);
        sh1.getRange(primaryRowNumber, 4).setValue(driveViewUrl);
      }

      SpreadsheetApp.flush();
      invalidateLoadedFileNamesCache_();
      nextRev = bumpFotosInboxRev_({ skipRemoteMcpRefresh: true });
      recentUploads = recordFotosRecentUpload_({
        id: finalFileId,
        fileId: finalFileId,
        targetKey: skuUpper,
        targetLabel: invMeta.nombre,
        targetKind: 'SKU',
        kind: 'image',
        ext: parsed.ext || 'jpg',
        fileName: finalFileName,
        viewUrl: driveViewUrl,
        thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
        destFolderName: effectiveDestName,
        actorEmail: actorEmail,
        ts: Date.now()
      });
    } catch (errSheetDirect) {
      try { createdFile.setTrashed(true); } catch (eRbSheet) {}
      throw errSheetDirect;
    } finally {
      try { lock.releaseLock(); } catch (e) {}
    }

    const prevReplacedId = extractDriveFileIdFromCell_(previousUrl);
    const replacedCleanup = prevReplacedId
      ? trashReplacedProjectAPhotoSafe_(ss, prevReplacedId, finalFileId, skuUpper)
      : { trashed: false, reason: 'none' };
    if (replacedCleanup.recentUploads) recentUploads = replacedCleanup.recentUploads;

    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpDir) {}
    }

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock hacia Proyecto B (FOTOS MUEBLES / ACESSORIOS / TELAS / MADERAS)
    const projectBMirror = mirrorFileToProjectBOdoo_(createdFile, {
      mirrorType: 'auto',
      sku: skuUpper,
      categoryKey: destMeta.key,
      categoria: invMeta.categoria,
      tipo: invMeta.tipo,
      nombre: invMeta.nombre,
      fileName: finalFileName
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: 'SUBIDA DIRECTA RÁPIDA EN HOJA "1"',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper + ' · Fila ' + primaryRowNumber,
        detalle: 'Subida directa a "' + effectiveDestName + '" conservando nombre "' + finalFileName + '"' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') +
          ' · Hoja "1"!D' + primaryRowNumber + ': ' + driveViewUrl,
        analisis: previousUrl
          ? ('Reemplazó link anterior: ' + previousUrl + (replacedCleanup.trashed ? ' · Foto anterior enviada a papelera.' : ''))
          : 'Producto previamente sin foto.'
      });
    } catch (eHist) {}
    try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO ASIGNADA A CLAVE', sku: skuUpper, nombre: String((invMeta && invMeta.nombre) || skuUpper), detalle: 'Subida directa · ' + (finalFileName || '') + (effectiveDestName ? (' · ' + effectiveDestName) : ''), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      sku: skuUpper,
      productName: invMeta.nombre,
      rowNumber: primaryRowNumber,
      wasAppended: wasAppended,
      previousUrl: previousUrl,
      newUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w900',
      fileId: finalFileId,
      fileName: finalFileName,
      destFolderKey: destMeta.key,
      categoryFolderId: destMeta.id,
      destFolderId: effectiveDestId,
      destFolderName: effectiveDestName,
      modelFolderName: modelDest.modelFolderName || '',
      destFolderUrl: 'https://drive.google.com/drive/folders/' + effectiveDestId,
      projectBMirror: projectBMirror,
      timestamp: formatCancunNow_()
    };
  } catch (errDirect) {
    return {
      ok: false,
      error: (errDirect && errDirect.message) ? errDirect.message : String(errDirect)
    };
  }
}

function handleFotosUploadVisualOverride_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;
    if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
      };
    }
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const ovKey = String(b.overrideKey || b.sku || '').trim().toUpperCase();
    if (!ovKey || !/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(ovKey) || ovKey.length > 80) {
      return { ok: false, error: 'Clave de portada/tela/madera/material/tela-madera inválida.' };
    }
    const kind = String(
      b.kind ||
      (ovKey.indexOf('VFAB:') === 0
        ? 'fabric'
        : (ovKey.indexOf('VWOD:') === 0
          ? 'wood'
          : (ovKey.indexOf('VMAT:') === 0
            ? 'material'
            : (ovKey.indexOf('VTMD:') === 0 ? 'fabric_wood' : 'cover'))))
    ).trim().toLowerCase();
    const label = String(b.label || b.name || ovKey).trim().slice(0, 140);
    const categoryTag = kind === 'fabric'
      ? 'FABRIC_SWATCH'
      : (kind === 'wood'
        ? 'WOOD_SWATCH'
        : (kind === 'material'
          ? 'MATERIAL_SWATCH'
          : (kind === 'fabric_wood' ? 'FABRIC_WOOD_SWATCH' : 'VISUAL_COVER')));

    const sourceInboxFileId = String(b.sourceInboxFileId || '').trim();
    const fromLoaded = !!b.fromLoaded;
    let parsedUpload = null;
    if (sourceInboxFileId) {
      if (isForbiddenProjectBFolderId_(sourceInboxFileId)) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
      }
    } else {
      parsedUpload = parseUploadImageDataUrl_(b.dataUrl, b.fileName, label.replace(/[^a-zA-Z0-9_-]+/g, '_'));
      if (!parsedUpload.ok) return parsedUpload;
    }

    ensureProjectAPublicFolders_(false);
    // Prioridad 1 (Taxonomía 6 carpetas): 1.2 PORTADAS / 3. TELA - MADERA / 4. TELAS / 5. MADERAS / 6. MATERIALES
    let targetFolder = null;
    const visTaxDest = resolveVisualOverrideDestination_(ovKey, kind);
    if (visTaxDest && visTaxDest.folder) {
      targetFolder = visTaxDest.folder;
    }
    if (!targetFolder) {
      const customVisFolderId = String(getProp_('MCP_FOTOS_VISUAL_DEST_FOLDER_ID') || '').trim();
      if (customVisFolderId && customVisFolderId !== COTIZACION_ROOT_FOLDER_ID_ && !isForbiddenProjectBFolderId_(customVisFolderId)) {
        try {
          const candVisFld = DriveApp.getFolderById(customVisFolderId);
          if (candVisFld && (!candVisFld.isTrashed || !candVisFld.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(candVisFld, 8)) {
            targetFolder = candVisFld;
          }
        } catch (eVisFld) {}
      }
    }
    if (!targetFolder) {
      targetFolder = DriveApp.getFolderById(FOTOS_NUEVAS_CARGADO_FOLDER_ID_);
      if (kind === 'cover') {
        const coverModelRaw = String(b.modelName || b.modelo || '').trim();
        const coverCatRaw = String(b.categoria || '').trim();
        if (coverModelRaw || coverCatRaw) {
          try {
            const coverDestMeta = resolveCategoryDestFolderForProduct_(coverCatRaw, '', label);
            const coverCatFolder = DriveApp.getFolderById(coverDestMeta.id);
            ensurePublicSharingItem_(coverCatFolder);
            const coverModelDest = resolveOrCreateModelSubfolder_(coverCatFolder, coverDestMeta, coverModelRaw || label, { createIfMissing: true });
            if (coverModelDest && coverModelDest.folder) targetFolder = coverModelDest.folder;
          } catch (eCoverFld) {}
        }
      }
    }
    ensurePublicSharingItem_(targetFolder);

    let finalFileId = '';
    let finalFileName = '';
    let createdUploadFile = null;

    if (!sourceInboxFileId) {
      // P1-01: subir binario a Drive FUERA del ScriptLock global para evitar contención;
      // si el candado de Sheets está ocupado, se revierte a papelera para que reintentos jamás dupliquen archivos.
      createdUploadFile = targetFolder.createFile(parsedUpload.blob);
      ensurePublicSharingItem_(createdUploadFile);
      try {
        createdUploadFile.setDescription(
          'Visual: ' + ovKey +
          ' | Etiqueta: ' + label +
          ' | Tipo: ' + categoryTag +
          ' | Subido por: ' + actorEmail +
          ' | Fecha: ' + formatCancunNow_()
        );
      } catch (eDesc) {}
      finalFileId = createdUploadFile.getId();
      finalFileName = String(createdUploadFile.getName() || parsedUpload.fileName).trim();
    }

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      if (createdUploadFile) {
        try { createdUploadFile.setTrashed(true); } catch (eRollback) {}
      }
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    let visualFileForMirror = createdUploadFile;
    let driveViewUrl = '';
    let saveRes = null;
    let nextRev = '';
    let recentUploads = [];
    let earlyReturn = null;
    try {
      if (sourceInboxFileId) {
        const srcFile = DriveApp.getFileById(sourceInboxFileId);
        const srcCheck = validateProjectASourceFile_(srcFile, 'fotos_upload_visual_override');
        if (!srcCheck.ok) {
          earlyReturn = srcCheck;
        } else {
          finalFileName = String(srcFile.getName() || '').trim();
          let targetVisualFile = srcFile;
          if (srcCheck.readOnlySource) {
            targetVisualFile = srcFile.makeCopy(finalFileName, targetFolder);
          } else if (!fromLoaded) {
            // Mover desde SUBIR PREN a FOTOS NUEVAS CARGADO conservando su nombre y sacándola de SUBIR PREN para no duplicar
            srcFile.moveTo(targetFolder);
            cleanDuplicatesInSubirInbox_(srcFile, finalFileName, b.shortcutId, null);
          }
          ensurePublicSharingItem_(targetVisualFile);
          visualFileForMirror = targetVisualFile;
          finalFileId = targetVisualFile.getId();
        }
      }

      let prevVisualFileId = '';
      if (!earlyReturn) {
        try {
          const curOvMap = readProductOverridesMap_(ss);
          const curOvRec = curOvMap && curOvMap[ovKey];
          if (curOvRec && curOvRec.status !== 'ELIMINADO' && curOvRec.status !== 'ARCHIVADO' && curOvRec.note) {
            prevVisualFileId = extractDriveFileIdFromCell_(String(curOvRec.note));
          }
        } catch (ePrevVis) {}
        driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';
        saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: ovKey,
          op: 'RESTORE',
          name: label,
          category: categoryTag,
          price: '',
          note: driveViewUrl
        }, { skipLock: true });
        invalidateLoadedFileNamesCache_();

        if (!saveRes || !saveRes.ok) {
          earlyReturn = {
            ok: false,
            fileId: finalFileId,
            driveUrl: driveViewUrl,
            error: (saveRes && saveRes.error) || 'Foto subida, pero falló guardar el vínculo.'
          };
        } else {
          nextRev = bumpFotosInboxRev_({ skipRemoteMcpRefresh: true });
          recentUploads = recordFotosRecentUpload_({
            id: finalFileId,
            fileId: finalFileId,
            targetKey: ovKey,
            targetLabel: label,
            targetKind: kind === 'fabric' ? 'TELA' : (kind === 'wood' ? 'MADERA' : 'PORTADA'),
            kind: 'image',
            ext: (parsedUpload && parsedUpload.ext) || String(finalFileName.split('.').pop() || 'jpg').toLowerCase(),
            fileName: finalFileName,
            viewUrl: driveViewUrl,
            thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
            destFolderName: kind === 'fabric' ? 'Tela' : (kind === 'wood' ? 'Madera' : 'Portada'),
            actorEmail: actorEmail,
            ts: Date.now()
          });
        }
      }
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }

    if (earlyReturn) return earlyReturn;

    const replacedCleanup = prevVisualFileId
      ? trashReplacedProjectAPhotoSafe_(ss, prevVisualFileId, finalFileId, ovKey)
      : { trashed: false, reason: 'none' };
    if (replacedCleanup.recentUploads) recentUploads = replacedCleanup.recentUploads;

    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpVis) {}
    }

    // Espejo aditivo no destructivo (makeCopy) fuera de ScriptLock:
    // fabric (VFAB:) -> TELAS, wood (VWOD:) -> MADERAS, cover (VCOV:) -> omitido limpiamente
    const projectBMirror = mirrorFileToProjectBOdoo_(visualFileForMirror, {
      mirrorType: kind,
      sku: ovKey,
      overrideKey: ovKey,
      nombre: label,
      fileName: finalFileName
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos (Visuales)',
        evento: 'ASSET VISUAL ACTUALIZADO (' + categoryTag + ')',
        estado: '✅ OK',
        usuario: actorEmail,
        sucursal: 'FOTOS',
        referencia: ovKey,
        detalle: label + ' · Archivo: ' + (finalFileName || finalFileId) + ' (' + (sourceInboxFileId ? (fromLoaded ? 'desde Cargadas' : 'movida desde SUBIR PREN') : 'subida directa') + ')' +
          (projectBMirror && projectBMirror.mirrored && projectBMirror.targetFolderName ? (' · Espejo Odoo: "' + projectBMirror.targetFolderName + '"') : '') + '.',
        analisis: 'Guardado en Drive Proyecto A y _INV_PRODUCT_OVERRIDES.'
      });
    } catch (eHistVis) {}

    return {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      overrideKey: ovKey,
      fileId: finalFileId,
      fileName: finalFileName,
      driveUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
      override: saveRes.override,
      projectBMirror: projectBMirror,
      removedFromInbox: !!(sourceInboxFileId && !fromLoaded),
      timestamp: formatCancunNow_()
    };
  } catch (errVisUp) {
    return {
      ok: false,
      error: (errVisUp && errVisUp.message) ? errVisUp.message : String(errVisUp)
    };
  }
}

function parseUploadVideoDataUrl_(dataUrl, rawNameInput, fallbackStem) {
  const s = String(dataUrl || '').trim();
  const m = s.match(/^data:([^;,]*);base64,(.+)$/i);
  if (!m) {
    return { ok: false, error: 'Archivo de video inválido. Selecciona un video o pega un link de Google Drive.' };
  }
  const extMimeMap = {
    mp4: 'video/mp4',
    m4v: 'video/x-m4v',
    mov: 'video/quicktime',
    qt: 'video/quicktime',
    webm: 'video/webm',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    '3gp': 'video/3gpp',
    '3g2': 'video/3gpp2',
    wmv: 'video/x-ms-wmv',
    asf: 'video/x-ms-asf',
    flv: 'video/x-flv',
    f4v: 'video/x-f4v',
    mpeg: 'video/mpeg',
    mpg: 'video/mpeg',
    mpe: 'video/mpeg',
    mp2: 'video/mpeg',
    m2v: 'video/mpeg',
    ogv: 'video/ogg',
    ogg: 'video/ogg',
    ts: 'video/mp2t',
    mts: 'video/mp2t',
    m2ts: 'video/mp2t',
    vob: 'video/x-ms-vob',
    divx: 'video/divx',
    xvid: 'video/x-xvid',
    hevc: 'video/hevc',
    h264: 'video/h264',
    h265: 'video/h265',
    rm: 'video/vnd.rn-realvideo',
    rmvb: 'video/vnd.rn-realvideo',
    mxf: 'video/mp4',
    gifv: 'video/mp4'
  };
  const cleanRaw = String(rawNameInput || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const extMatch = cleanRaw.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  const nameExt = extMatch ? extMatch[1] : '';
  const rawMime = String(m[1] || '').trim().toLowerCase();
  const isVideoMime = /^video\/[a-z0-9.+_-]+$/i.test(rawMime);
  const isGenericMime = !rawMime || rawMime === 'application/octet-stream' || rawMime === 'binary/octet-stream' || rawMime === 'application/mxf';
  let mime = '';
  if (isVideoMime) {
    mime = rawMime;
  } else if (isGenericMime && nameExt && extMimeMap[nameExt]) {
    mime = extMimeMap[nameExt];
  } else {
    return { ok: false, error: 'Formato no reconocido como video. Sube cualquier archivo de video o pega un link de Google Drive.' };
  }
  const base64Body = m[2];
  // Límite seguro para carga directa en Apps Script (~35 MB decodificados)
  if (base64Body.length > 48000000) {
    return { ok: false, error: 'El video supera el límite de subida directa (35 MB). Súbelo a Google Drive y pega el link aquí.' };
  }
  let ext = nameExt && extMimeMap[nameExt] ? nameExt : '';
  if (!ext) {
    if (mime.indexOf('webm') !== -1) ext = 'webm';
    else if (mime.indexOf('quicktime') !== -1) ext = 'mov';
    else if (mime.indexOf('matroska') !== -1) ext = 'mkv';
    else if (mime.indexOf('msvideo') !== -1 || mime.indexOf('/avi') !== -1) ext = 'avi';
    else if (mime.indexOf('3gpp2') !== -1) ext = '3g2';
    else if (mime.indexOf('3gpp') !== -1) ext = '3gp';
    else if (mime.indexOf('wmv') !== -1) ext = 'wmv';
    else if (mime.indexOf('flv') !== -1) ext = 'flv';
    else if (mime.indexOf('mp2t') !== -1) ext = 'ts';
    else if (mime.indexOf('mpeg') !== -1) ext = 'mpeg';
    else if (mime.indexOf('ogg') !== -1) ext = 'ogv';
    else if (mime.indexOf('m4v') !== -1) ext = 'm4v';
    else ext = 'mp4';
  }
  const baseName = cleanRaw || ((fallbackStem || ('video-' + Date.now())) + '.' + ext);
  const finalName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : (baseName + '.' + ext);
  const bytes = Utilities.base64Decode(base64Body);
  return {
    ok: true,
    mime: mime,
    ext: ext,
    fileName: finalName,
    base64: base64Body,
    blob: Utilities.newBlob(bytes, mime, finalName)
  };
}

function uploadVideoToGitHubPagesRepo_(rawSku, parsedVid, actorEmail) {
  try {
    if (getProp_('MCP_ENABLE_LEGACY_GITHUB_VIDEOS') !== '1') {
      return { ok: false, skipped: true, reason: 'mcp_only_base' };
    }
    const ghToken = getProp_('GITHUB_VIDEOS_TOKEN') || getProp_('GITHUB_TOKEN');
    if (!ghToken || typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, skipped: true };
    }
    const owner = getProp_('GITHUB_VIDEOS_OWNER') || (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.GITHUB_OWNER) || 'ikerreyna3942-debug';
    const repo = getProp_('GITHUB_VIDEOS_REPO') || 'creata-videos';
    const branch = getProp_('GITHUB_VIDEOS_BRANCH') || 'main';
    const safeSku = String(rawSku || 'VIDEO').trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '_');
    const safeExt = String((parsedVid && parsedVid.ext) || 'mp4').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'mp4';
    const ghFileName = safeSku + '.' + safeExt;
    const ghPath = 'videos/' + ghFileName;
    const apiUrl = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents/' + ghPath;
    const headers = {
      Authorization: 'Bearer ' + ghToken,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CreataVideosBot'
    };
    let existingSha = '';
    try {
      const getResp = UrlFetchApp.fetch(apiUrl + '?ref=' + encodeURIComponent(branch), {
        method: 'get',
        headers: headers,
        muteHttpExceptions: true
      });
      if (getResp && getResp.getResponseCode() === 200) {
        const meta = JSON.parse(getResp.getContentText() || '{}');
        if (meta && meta.sha) existingSha = String(meta.sha);
      }
    } catch (eSha) {}

    const payloadObj = {
      message: 'Upload video ' + safeSku + ' (' + String(actorEmail || 'app') + ')',
      content: parsedVid.base64,
      branch: branch
    };
    if (existingSha) payloadObj.sha = existingSha;

    const putResp = UrlFetchApp.fetch(apiUrl, {
      method: 'put',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify(payloadObj),
      muteHttpExceptions: true
    });
    const code = putResp ? putResp.getResponseCode() : 0;
    if (code >= 200 && code < 300) {
      return {
        ok: true,
        storage: 'github_pages',
        fileName: ghFileName,
        videoUrl: 'https://' + owner + '.github.io/' + repo + '/' + ghPath + '?v=' + Date.now()
      };
    }
    return { ok: false, status: code };
  } catch (eGhVid) {
    return { ok: false, error: String(eGhVid && eGhVid.message ? eGhVid.message : eGhVid) };
  }
}

function handleFotosSaveProductVideo_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    let auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) {
      const erpMeta = readErpAdvisorsFromPlantilla_(ss);
      const advAuth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
      if (advAuth && advAuth.ok && advAuth.advisor && advAuth.advisor.isAdmin && userHasAdminPerm_(advAuth.advisor, 'gestionProductos')) {
        auth = { ok: true, advisor: advAuth.advisor };
      } else {
        return auth;
      }
    } else if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
      };
    }
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();

    const rawSku = String(b.sku || '').trim().toUpperCase().replace(/^VVID:/i, '');
    if (!rawSku || rawSku.length > 70) {
      return { ok: false, error: 'SKU inválido para video de producto.' };
    }
    const ovKey = 'VVID:' + rawSku;
    const op = String(b.op || 'SAVE').trim().toUpperCase();
    const productName = String(b.productName || b.name || rawSku).trim().slice(0, 140);

    const targetEntries = [];
    const seenTargetSkus = {};
    const pushTargetEntry = function (skRaw, nameRaw) {
      const cleanSk = String(skRaw || '').trim().toUpperCase().replace(/^VVID:/i, '');
      if (!cleanSk || cleanSk.length > 70 || seenTargetSkus[cleanSk]) return;
      if (targetEntries.length >= 60) return;
      seenTargetSkus[cleanSk] = true;
      const cleanNm = String(nameRaw || productName || cleanSk).trim().slice(0, 140) || cleanSk;
      targetEntries.push({
        sku: cleanSk,
        ovKey: 'VVID:' + cleanSk,
        name: cleanNm
      });
    };
    pushTargetEntry(rawSku, productName);
    if (Array.isArray(b.targetItems)) {
      for (let ti = 0; ti < b.targetItems.length; ti++) {
        const itObj = b.targetItems[ti];
        if (!itObj) continue;
        if (typeof itObj === 'string') {
          pushTargetEntry(itObj, '');
        } else if (typeof itObj === 'object') {
          pushTargetEntry(itObj.sku, itObj.productName || itObj.name || '');
        }
      }
    }
    if (Array.isArray(b.skus)) {
      for (let si = 0; si < b.skus.length; si++) {
        pushTargetEntry(b.skus[si], '');
      }
    }

    if (op === 'DELETE') {
      const delLockState = acquireScriptLockSafe_(15000);
      if (!delLockState.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const delLock = delLockState.lock;
      try {
        let primaryDelOverride = null;
        const deletedSkus = [];
        const deletedOverrides = {};
        for (let di = 0; di < targetEntries.length; di++) {
          const entry = targetEntries[di];
          const delRes = handleInvProductOverrideSave_({
            authToken: b.authToken || '',
            advisorEmail: b.advisorEmail || actorEmail,
            accessKey: b.accessKey || '',
            sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
            sku: entry.ovKey,
            op: 'DELETE',
            name: entry.name,
            category: 'PRODUCT_VIDEO',
            price: '',
            note: ''
          }, { skipLock: true });
          if (!delRes || !delRes.ok) {
            if (di === 0) {
              return { ok: false, error: (delRes && delRes.error) || 'No se pudo quitar el video del producto.' };
            }
            continue;
          }
          if (di === 0) primaryDelOverride = delRes.override || null;
          deletedSkus.push(entry.sku);
          if (delRes.override) deletedOverrides[entry.ovKey] = delRes.override;
        }
        const nextRevDel = bumpFotosInboxRev_();
        return {
          ok: true,
          deleted: true,
          rev: nextRevDel,
          sku: rawSku,
          skus: deletedSkus,
          count: deletedSkus.length,
          overrideKey: ovKey,
          videoUrl: '',
          override: primaryDelOverride,
          overrides: deletedOverrides,
          timestamp: formatCancunNow_()
        };
      } finally {
        try { delLock.releaseLock(); } catch (eRelDel) {}
      }
    }

    const rawLink = String(b.videoUrl || b.driveUrl || b.link || '').trim();
    const hasDataUpload = Boolean(b.dataUrl && String(b.dataUrl).trim());
    if (!rawLink && !hasDataUpload) {
      return { ok: false, error: 'Selecciona un archivo de video o pega un link de Google Drive.' };
    }

    let finalFileId = '';
    let finalFileName = '';
    let finalVideoUrl = '';
    let createdUploadFile = null;

    if (hasDataUpload) {
      const parsedVid = parseUploadVideoDataUrl_(b.dataUrl, b.fileName, rawSku.replace(/[^a-zA-Z0-9_-]+/g, '_') + '_video');
      if (!parsedVid.ok) return parsedVid;

      // Subida preferente a GitHub Pages (creata-videos) para streaming MP4 sin bloqueo CORP
      const ghVidRes = uploadVideoToGitHubPagesRepo_(rawSku, parsedVid, actorEmail);
      if (ghVidRes && ghVidRes.ok && ghVidRes.videoUrl) {
        finalFileName = ghVidRes.fileName || parsedVid.fileName;
        finalVideoUrl = ghVidRes.videoUrl;
        // Copia aditiva del video en la carpeta de producto de la nube (fail-safe) cuando MCP_FOTOS_DEST_FOLDER_ID está configurado
        try {
          if (getMcpFotosCloudConfig_().destFolderId) {
            const gInv = lookupInvMetaFast_(ss, rawSku);
            const gMeta = {
              nombre: gInv.nombre || productName,
              tipo: gInv.tipo,
              categoria: gInv.categoria,
              modelo: gInv.modelo,
              proveedor: gInv.proveedor || String(b.proveedor || '').trim()
            };
            const gDest = resolveProjectAUploadDestFolder_(ss, gMeta, rawSku, null, false, { forceProductFolder: true, productName: productName });
            if (gDest && gDest.isMcpCustom && gDest.folder) {
              const gCopy = gDest.folder.createFile(parsedVid.blob);
              ensurePublicSharingItem_(gCopy);
            }
          }
        } catch (eVidCloudMirror) {}
      } else {
        let vidFolderInfo = null;
        // Estructura nube: con MCP_FOTOS_DEST_FOLDER_ID configurado, el video va a <PROVEEDOR>/<SKU - NOMBRE>/ junto con la foto original.
        try {
          if (getMcpFotosCloudConfig_().destFolderId) {
            const vInv = lookupInvMetaFast_(ss, rawSku);
            const vMeta = {
              nombre: vInv.nombre || productName,
              tipo: vInv.tipo,
              categoria: vInv.categoria,
              modelo: vInv.modelo,
              proveedor: vInv.proveedor || String(b.proveedor || '').trim()
            };
            const vDest = resolveProjectAUploadDestFolder_(ss, vMeta, rawSku, null, false, { forceProductFolder: true, productName: productName });
            if (vDest && vDest.isMcpCustom && vDest.folder) vidFolderInfo = { folder: vDest.folder };
          }
        } catch (eVidCloud) { vidFolderInfo = null; }
        if (!vidFolderInfo) vidFolderInfo = resolveOrCreateProjectAVideosFolder_(true);
        if (!vidFolderInfo || !vidFolderInfo.folder) {
          return { ok: false, error: 'No se pudo acceder a la carpeta VIDEOS PRODUCTOS dentro de Proyecto A.' };
        }
        const targetFolder = vidFolderInfo.folder;
        ensurePublicSharingItem_(targetFolder);
        createdUploadFile = targetFolder.createFile(parsedVid.blob);
        ensurePublicSharingItem_(createdUploadFile);
        try {
          createdUploadFile.setDescription(
            'Video producto SKU: ' + rawSku +
            (targetEntries.length > 1 ? (' (+' + (targetEntries.length - 1) + ' módulos)') : '') +
            ' | Producto: ' + productName +
            ' | Subido por: ' + actorEmail +
            ' | Fecha: ' + formatCancunNow_()
          );
        } catch (eDesc) {}
        finalFileId = String(createdUploadFile.getId() || '').trim();
        finalFileName = String(createdUploadFile.getName() || parsedVid.fileName).trim();
        finalVideoUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';
      }
    } else {
      if (/^(?:blob|data|javascript|vbscript|file):/i.test(rawLink)) {
        return { ok: false, error: 'Enlace de video no permitido.' };
      }
      const extractedId = extractDriveFileIdFromCell_(rawLink) || (/^[A-Za-z0-9_-]{20,}$/.test(rawLink) ? rawLink : '');
      if (extractedId) {
        if (isForbiddenProjectBFolderId_(extractedId)) {
          return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: archivo no permitido.' };
        }
        try {
          if (typeof DriveApp !== 'undefined' && DriveApp && typeof DriveApp.getFileById === 'function') {
            const drvFile = DriveApp.getFileById(extractedId);
            if (drvFile) {
              if (isFileInForbiddenProjectBFolder_(drvFile)) {
                return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: el archivo pertenece a una carpeta restringida.' };
              }
              finalFileName = String(drvFile.getName() || '').trim();
              ensurePublicSharingItem_(drvFile);
            }
          }
        } catch (eDrvLink) {}
        finalFileId = extractedId;
        finalVideoUrl = 'https://drive.google.com/file/d/' + extractedId + '/view?usp=sharing';
      } else if (/^https?:\/\/[^\s"'<>]+$/i.test(rawLink)) {
        finalVideoUrl = rawLink;
      } else {
        return { ok: false, error: 'Pega un link válido de Google Drive o una URL https:// del video.' };
      }
    }

    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      if (createdUploadFile) {
        try { createdUploadFile.setTrashed(true); } catch (eRollback) {}
      }
      return {
        ok: false,
        retryable: true,
        error: 'Otro guardado está en curso, reintentando...'
      };
    }
    const lock = lockState.lock;
    try {
      let primaryOverride = null;
      const savedSkus = [];
      const savedOverrides = {};
      for (let ti = 0; ti < targetEntries.length; ti++) {
        const entry = targetEntries[ti];
        const saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: entry.ovKey,
          op: 'RESTORE',
          name: entry.name,
          category: 'PRODUCT_VIDEO',
          price: '',
          note: finalVideoUrl
        }, { skipLock: true });

        if (!saveRes || !saveRes.ok) {
          if (ti === 0) {
            if (createdUploadFile) {
              try { createdUploadFile.setTrashed(true); } catch (eRollback2) {}
            }
            return {
              ok: false,
              fileId: finalFileId,
              videoUrl: finalVideoUrl,
              error: (saveRes && saveRes.error) || 'No se pudo guardar el vínculo del video.'
            };
          }
          continue;
        }
        if (ti === 0) primaryOverride = saveRes.override || null;
        savedSkus.push(entry.sku);
        if (saveRes.override) savedOverrides[entry.ovKey] = saveRes.override;
      }

      const nextRev = bumpFotosInboxRev_();
      return {
        ok: true,
        rev: nextRev,
        sku: rawSku,
        skus: savedSkus,
        count: savedSkus.length,
        overrideKey: ovKey,
        fileId: finalFileId,
        fileName: finalFileName,
        videoUrl: finalVideoUrl,
        override: primaryOverride,
        overrides: savedOverrides,
        timestamp: formatCancunNow_()
      };
    } finally {
      try { lock.releaseLock(); } catch (eRel) {}
    }
  } catch (errVid) {
    return {
      ok: false,
      error: (errVid && errVid.message) ? errVid.message : String(errVid)
    };
  }
}

function handleFotosProductViews_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    let auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) {
      const erpMeta = readErpAdvisorsFromPlantilla_(ss);
      const advAuth = resolveAuthenticatedAdvisor_(ss, erpMeta.advisors, b);
      if (advAuth && advAuth.ok && advAuth.advisor && advAuth.advisor.isAdmin && userHasAdminPerm_(advAuth.advisor, 'gestionProductos')) {
        auth = { ok: true, advisor: advAuth.advisor };
      } else {
        return auth;
      }
    } else if (auth.advisor && auth.advisor.adminPermissions && auth.advisor.adminPermissions.gestionProductos === false) {
      return {
        ok: false,
        forbidden: true,
        error: 'Tu cuenta tiene desactivado VER_GESTION_PRODUCTOS en CUENTAS ADMINISTRATIVAS.'
      };
    }
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const op = String(b.op || 'ADD_UPLOAD').trim().toUpperCase();
    const normalizeGalTargetKey = function (rawKey) {
      const s = String(rawKey || '').trim().toUpperCase().replace(/^VGAL:/i, '');
      if (!s || s.length > 74) return '';
      return 'VGAL:' + s;
    };

    const rawPrimary = String(b.overrideKey || b.sku || '').trim().toUpperCase().replace(/^VGAL:/i, '');
    if (!rawPrimary || rawPrimary.length > 74) {
      return { ok: false, error: 'SKU o modelo inválido para vistas del producto.' };
    }
    const isCoverScope = rawPrimary.indexOf('COV:') === 0;
    const primaryOvKey = 'VGAL:' + rawPrimary;
    const productNameInput = String(b.productName || b.name || rawPrimary).trim().slice(0, 140);

    const targetEntries = [];
    const seenKeys = {};
    const pushTarget = function (rawKey, nameRaw) {
      const ovKey = normalizeGalTargetKey(rawKey);
      if (!ovKey || seenKeys[ovKey] || targetEntries.length >= 60) return;
      seenKeys[ovKey] = true;
      const cleanStem = ovKey.slice(5);
      targetEntries.push({
        sku: cleanStem,
        ovKey: ovKey,
        name: String(nameRaw || productNameInput || cleanStem).trim().slice(0, 140) || cleanStem
      });
    };
    pushTarget(rawPrimary, productNameInput);
    if (Array.isArray(b.targetItems)) {
      for (let ti = 0; ti < b.targetItems.length; ti++) {
        const itObj = b.targetItems[ti];
        if (!itObj) continue;
        if (typeof itObj === 'string') pushTarget(itObj, '');
        else if (typeof itObj === 'object') pushTarget(itObj.overrideKey || itObj.sku, itObj.productName || itObj.name || '');
      }
    }
    if (Array.isArray(b.skus)) {
      for (let si = 0; si < b.skus.length; si++) {
        pushTarget(b.skus[si], '');
      }
    }

    if (op === 'REMOVE') {
      const rmFileId = String(b.fileId || '').trim();
      if (!/^[A-Za-z0-9_-]{20,}$/.test(rmFileId)) {
        return { ok: false, error: 'ID de vista inválido.' };
      }
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        const currentOverrides = readProductOverridesMap_(ss);
        const savedOverrides = {};
        let primaryViews = [];
        for (let i = 0; i < targetEntries.length; i++) {
          const entry = targetEntries[i];
          const curOvr = currentOverrides[entry.ovKey];
          const curList = (curOvr && curOvr.status !== 'ELIMINADO' && curOvr.status !== 'ARCHIVADO')
            ? parseProductViewsNoteServer_(curOvr.note)
            : [];
          const nextList = curList.filter((v) => v && v.id !== rmFileId);
          if (i === 0) primaryViews = nextList;
          const nextNote = serializeProductViewsNoteServer_(nextList);
          const saveRes = handleInvProductOverrideSave_({
            authToken: b.authToken || '',
            advisorEmail: b.advisorEmail || actorEmail,
            accessKey: b.accessKey || '',
            sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
            sku: entry.ovKey,
            op: nextList.length ? 'RESTORE' : 'DELETE',
            name: entry.name,
            category: 'PRODUCT_GALLERY',
            price: '',
            note: nextNote
          }, { skipLock: true });
          if (saveRes && saveRes.ok && saveRes.override) {
            savedOverrides[entry.ovKey] = saveRes.override;
          }
        }
        const nextRev = bumpFotosInboxRev_();
        return {
          ok: true,
          op: 'REMOVE',
          rev: nextRev,
          sku: rawPrimary,
          overrideKey: primaryOvKey,
          removedFileId: rmFileId,
          views: primaryViews,
          overrides: savedOverrides,
          timestamp: formatCancunNow_()
        };
      } finally {
        try { lock.releaseLock(); } catch (eRelRm) {}
      }
    }

    if (op === 'SET_PRIMARY') {
      if (isCoverScope) {
        return { ok: false, error: 'Usa la pestaña SKUs para definir la foto principal de un SKU.' };
      }
      const promoteFileId = String(b.fileId || '').trim();
      if (!/^[A-Za-z0-9_-]{20,}$/.test(promoteFileId) || isForbiddenProjectBFolderId_(promoteFileId)) {
        return { ok: false, error: 'ID de foto inválido para foto principal.' };
      }
      const sh1 = ss.getSheetByName('1');
      if (!sh1) {
        return { ok: false, error: 'No se encontró la hoja "1" en el documento maestro.' };
      }
      const promoteUrl = 'https://drive.google.com/file/d/' + promoteFileId + '/view?usp=sharing';
      try {
        const drvFile = DriveApp.getFileById(promoteFileId);
        if (drvFile && !isFileInForbiddenProjectBFolder_(drvFile)) {
          ensurePublicSharingItem_(drvFile);
        }
      } catch (eShareProm) {}

      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        let previousUrl = '';
        let primaryRowNumber = 0;
        const lastRow1 = Math.max(2, sh1.getLastRow());
        const matchedRows = [];
        if (lastRow1 >= 3) {
          const vals1 = sh1.getRange(3, 1, lastRow1 - 2, 4).getDisplayValues();
          for (let i = 0; i < vals1.length; i++) {
            if (String(vals1[i][0] || '').trim().toUpperCase() === rawPrimary) {
              const rNum = i + 3;
              matchedRows.push(rNum);
              if (!previousUrl && vals1[i][3]) previousUrl = String(vals1[i][3]).trim();
            }
          }
        }
        if (matchedRows.length > 0) {
          primaryRowNumber = matchedRows[0];
          for (let m = 0; m < matchedRows.length; m++) {
            sh1.getRange(matchedRows[m], 4).setValue(promoteUrl);
          }
        } else {
          primaryRowNumber = Math.max(3, lastRow1 + 1);
          if (primaryRowNumber > sh1.getMaxRows()) sh1.insertRowAfter(sh1.getMaxRows());
          const colACell = sh1.getRange(primaryRowNumber, 1);
          if (typeof colACell.setNumberFormat === 'function') colACell.setNumberFormat('@');
          colACell.setValue(rawPrimary);
          sh1.getRange(primaryRowNumber, 4).setValue(promoteUrl);
        }
        SpreadsheetApp.flush();

        const prevFileId = extractDriveFileIdFromCell_(previousUrl);
        const currentOverrides = readProductOverridesMap_(ss);
        const curOvr = currentOverrides[primaryOvKey];
        const curList = (curOvr && curOvr.status !== 'ELIMINADO' && curOvr.status !== 'ARCHIVADO')
          ? parseProductViewsNoteServer_(curOvr.note)
          : [];
        const nextList = curList.filter((v) => v && v.id !== promoteFileId);
        if (prevFileId && prevFileId !== promoteFileId && !nextList.some((v) => v.id === prevFileId)) {
          nextList.unshift({ id: prevFileId, n: 'principal_anterior.jpg', ts: Date.now() });
        }
        const trimmedList = nextList.slice(0, FOTOS_MAX_EXTRA_VIEWS_);
        const nextNote = serializeProductViewsNoteServer_(trimmedList);
        const saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: primaryOvKey,
          op: trimmedList.length ? 'RESTORE' : 'DELETE',
          name: productNameInput,
          category: 'PRODUCT_GALLERY',
          price: '',
          note: nextNote
        }, { skipLock: true });
        const savedOverrides = {};
        if (saveRes && saveRes.ok && saveRes.override) savedOverrides[primaryOvKey] = saveRes.override;
        const nextRev = bumpFotosInboxRev_();
        return {
          ok: true,
          op: 'SET_PRIMARY',
          rev: nextRev,
          sku: rawPrimary,
          rowNumber: primaryRowNumber,
          newUrl: promoteUrl,
          previousUrl: previousUrl,
          fileId: promoteFileId,
          views: trimmedList,
          overrides: savedOverrides,
          timestamp: formatCancunNow_()
        };
      } finally {
        try { lock.releaseLock(); } catch (eRelProm) {}
      }
    }

    if (op !== 'ADD_UPLOAD' && op !== 'ADD_EXISTING') {
      return { ok: false, error: 'Operación de vistas no soportada: ' + op };
    }

    ensureProjectAPublicFolders_(false);
    const sheetInvMeta = !isCoverScope ? lookupInvMetaFast_(ss, rawPrimary) : { nombre: '', tipo: '', categoria: '', modelo: '', proveedor: '' };
    const invMeta = {
      nombre: sheetInvMeta.nombre || productNameInput || rawPrimary,
      tipo: sheetInvMeta.tipo || String(b.tipo || '').trim(),
      categoria: sheetInvMeta.categoria || String(b.categoria || '').trim(),
      modelo: sheetInvMeta.modelo || String(b.modelo || b.modelName || (isCoverScope ? productNameInput : '')).trim(),
      proveedor: sheetInvMeta.proveedor || String(b.proveedor || '').trim()
    };
    const resolvedDest = resolveProjectAUploadDestFolder_(ss, invMeta, rawPrimary, null, false, {
      forceProductFolder: !isCoverScope,
      newFileId: String(b.driveFileId || b.fileId || '').trim(),
      productName: productNameInput
    });
    const destMeta = resolvedDest.meta;
    const destCategoryFolder = resolvedDest.folder;
    ensurePublicSharingItem_(destCategoryFolder);
    const modelDest = resolvedDest.isMcpCustom
      ? { folder: destCategoryFolder, id: destMeta.id, name: destMeta.name, modelFolderName: '' }
      : resolveOrCreateModelSubfolder_(destCategoryFolder, destMeta, invMeta.modelo, { createIfMissing: true });
    const targetFolder = modelDest.folder;
    const effectiveDestName = modelDest.name || destMeta.name;
    const effectiveDestId = modelDest.id || destMeta.id;

    let finalFileId = '';
    let finalFileName = '';
    let createdUploadFile = null;
    let fileForMirror = null;

    if (op === 'ADD_UPLOAD') {
      const parsedImg = parseUploadImageDataUrl_(b.dataUrl, b.fileName, (invMeta.modelo || rawPrimary).replace(/[^a-zA-Z0-9_-]+/g, '_') + '_vista');
      if (!parsedImg.ok) return parsedImg;
      // Subir binario a Drive FUERA de ScriptLock; rollback a papelera si el candado falla
      createdUploadFile = targetFolder.createFile(parsedImg.blob);
      ensurePublicSharingItem_(createdUploadFile);
      try {
        createdUploadFile.setDescription(
          'Vista producto: ' + rawPrimary +
          (invMeta.modelo ? (' | Modelo: ' + invMeta.modelo) : '') +
          ' | Carpeta Drive: ' + effectiveDestName +
          ' | Subido por: ' + actorEmail +
          ' | Fecha: ' + formatCancunNow_()
        );
      } catch (eDescView) {}
      finalFileId = String(createdUploadFile.getId() || '').trim();
      finalFileName = String(createdUploadFile.getName() || parsedImg.fileName).trim();
      fileForMirror = createdUploadFile;
    } else {
      const srcId = String(b.driveFileId || b.fileId || '').trim();
      if (!/^[A-Za-z0-9_-]{20,}$/.test(srcId) || isForbiddenProjectBFolderId_(srcId)) {
        return { ok: false, forbiddenFolder: true, error: 'Archivo origen inválido o fuera de Proyecto A.' };
      }
      const srcFile = DriveApp.getFileById(srcId);
      const srcCheck = validateProjectASourceFile_(srcFile, 'fotos_product_views');
      if (!srcCheck.ok) return srcCheck;
      const origName = String(srcFile.getName() || (rawPrimary + '_vista.jpg')).trim();
      let destFile = srcFile;
      if (srcCheck.readOnlySource) {
        destFile = srcFile.makeCopy(origName, targetFolder);
        createdUploadFile = destFile;
      } else if (!b.fromLoaded) {
        srcFile.moveTo(targetFolder);
        cleanDuplicatesInSubirInbox_(srcFile, origName, b.shortcutId, null);
      }
      ensurePublicSharingItem_(destFile);
      finalFileId = String(destFile.getId() || '').trim();
      finalFileName = String(destFile.getName() || origName).trim();
      fileForMirror = destFile;
    }

    const driveViewUrl = 'https://drive.google.com/file/d/' + finalFileId + '/view?usp=sharing';
    const lockState = acquireScriptLockSafe_(15000);
    if (!lockState.ok) {
      if (createdUploadFile) {
        try { createdUploadFile.setTrashed(true); } catch (eRollbackView) {}
      }
      return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
    }
    const lock = lockState.lock;
    let primaryViews = [];
    const savedOverrides = {};
    const savedSkus = [];
    let nextRev = '';
    let recentUploads = [];
    try {
      const currentOverrides = readProductOverridesMap_(ss);
      const nowMs = Date.now();
      for (let i = 0; i < targetEntries.length; i++) {
        const entry = targetEntries[i];
        const curOvr = currentOverrides[entry.ovKey];
        const curList = (curOvr && curOvr.status !== 'ELIMINADO' && curOvr.status !== 'ARCHIVADO')
          ? parseProductViewsNoteServer_(curOvr.note)
          : [];
        const dedup = curList.filter((v) => v && v.id !== finalFileId);
        if (dedup.length >= FOTOS_MAX_EXTRA_VIEWS_) {
          if (i === 0) {
            if (createdUploadFile) {
              try { createdUploadFile.setTrashed(true); } catch (eRbMax) {}
            }
            return {
              ok: false,
              error: 'Límite máximo alcanzado (' + FOTOS_MAX_EXTRA_VIEWS_ + ' vistas adicionales por producto). Elimina una vista primero.'
            };
          }
          continue;
        }
        dedup.push({ id: finalFileId, n: finalFileName.slice(0, 80), ts: nowMs });
        if (i === 0) primaryViews = dedup;
        const nextNote = serializeProductViewsNoteServer_(dedup);
        const saveRes = handleInvProductOverrideSave_({
          authToken: b.authToken || '',
          advisorEmail: b.advisorEmail || actorEmail,
          accessKey: b.accessKey || '',
          sheetTab: b.sheetTab || TAB_CUENTAS_ADMIN_,
          sku: entry.ovKey,
          op: 'RESTORE',
          name: entry.name,
          category: 'PRODUCT_GALLERY',
          price: '',
          note: nextNote
        }, { skipLock: true });
        if (!saveRes || !saveRes.ok) {
          if (i === 0) {
            if (createdUploadFile) {
              try { createdUploadFile.setTrashed(true); } catch (eRbSave) {}
            }
            return { ok: false, error: (saveRes && saveRes.error) || 'No se pudo guardar la vista del producto.' };
          }
          continue;
        }
        savedSkus.push(entry.sku);
        if (saveRes.override) savedOverrides[entry.ovKey] = saveRes.override;
      }
      invalidateLoadedFileNamesCache_();
      nextRev = bumpFotosInboxRev_({ skipRemoteMcpRefresh: true });
      recentUploads = recordFotosRecentUpload_({
        id: finalFileId,
        fileId: finalFileId,
        targetKey: rawPrimary,
        targetLabel: invMeta.nombre,
        targetKind: isCoverScope ? 'PORTADA' : 'SKU',
        kind: 'image',
        ext: String(finalFileName.split('.').pop() || 'jpg').toLowerCase(),
        fileName: finalFileName,
        viewUrl: driveViewUrl,
        thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
        destFolderName: effectiveDestName,
        actorEmail: actorEmail,
        ts: nowMs
      });
    } finally {
      try { lock.releaseLock(); } catch (eRelAdd) {}
    }

    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { notifyMcpCatalogRefresh_({ force: true }); } catch (eMcpViews) {}
    }

    const projectBMirror = mirrorFileToProjectBOdoo_(fileForMirror, {
      mirrorType: 'auto',
      sku: rawPrimary,
      categoryKey: destMeta.key,
      categoria: invMeta.categoria,
      tipo: invMeta.tipo,
      nombre: invMeta.nombre,
      fileName: finalFileName
    });

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos (Vistas)',
        evento: 'VISTA DE PRODUCTO AGREGADA',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: rawPrimary,
        detalle: 'Vista "' + finalFileName + '" guardada en "' + effectiveDestName + '" (' + savedSkus.length + ' destino(s)) · ' + driveViewUrl,
        analisis: 'Guardado en Drive Proyecto A por carpeta de modelo y _INV_PRODUCT_OVERRIDES (' + primaryOvKey + ').'
      });
    } catch (eHistView) {}

    return {
      ok: true,
      op: op,
      rev: nextRev,
      recentUploads: recentUploads,
      sku: rawPrimary,
      skus: savedSkus,
      count: savedSkus.length,
      overrideKey: primaryOvKey,
      fileId: finalFileId,
      fileName: finalFileName,
      newUrl: driveViewUrl,
      thumbUrl: 'https://lh3.googleusercontent.com/d/' + finalFileId + '=w800',
      destFolderKey: destMeta.key,
      destFolderId: effectiveDestId,
      destFolderName: effectiveDestName,
      modelFolderName: modelDest.modelFolderName || '',
      destFolderUrl: 'https://drive.google.com/drive/folders/' + effectiveDestId,
      views: primaryViews,
      overrides: savedOverrides,
      projectBMirror: projectBMirror,
      timestamp: formatCancunNow_()
    };
  } catch (errViews) {
    return {
      ok: false,
      error: (errViews && errViews.message) ? errViews.message : String(errViews)
    };
  }
}

function reubicarFotosSegunSheets_(opts) {
  const cfg = opts || {};
  const startMs = Date.now();
  const timeBudgetMs = Math.max(15000, Math.min(240000, Number(cfg.timeBudgetMs) || 45000));
  const startIndex = Math.max(0, parseInt(String(cfg.startIndex || 0), 10) || 0);
  const maxFiles = Math.max(1, Math.min(600, parseInt(String(cfg.maxFiles || 120), 10) || 120));

  const summary = {
    ok: true,
    foldersPublicUpdated: 0,
    filesChecked: 0,
    filesMoved: 0,
    filesMadePublic: 0,
    subirDuplicatesRemoved: 0,
    visualOverridesPublic: 0,
    nextStartIndex: 0,
    remaining: 0,
    errors: []
  };

  if (startIndex === 0) {
    const pubRes = ensureProjectAPublicFolders_(true);
    summary.foldersPublicUpdated = (pubRes && pubRes.updated) || 0;
  }

  const ss = getSpreadsheet_();
  const shInv = ss.getSheetByName(CONFIG.TAB_INVENTORY || 'INVENTARIO_EN_VIVO');
  const sh1 = ss.getSheetByName('1');
  const invBySku = {};

  if (shInv && shInv.getLastRow() >= 3) {
    const invVals = shInv.getRange(3, 1, shInv.getLastRow() - 2, 7).getValues();
    for (let i = 0; i < invVals.length; i++) {
      const sk = cleanInvCell_(invVals[i][0]).toUpperCase();
      if (!sk || sk === 'SKU') continue;
      invBySku[sk] = {
        tipo: cleanInvCell_(invVals[i][1]),
        nombre: cleanInvCell_(invVals[i][3]),
        categoria: cleanInvCell_(invVals[i][6]),
        photoUrl: String(invVals[i][5] || '').trim()
      };
    }
  }

  // Agrupar por fileId -> categorías destino según Sheets
  const fileEntriesById = {};
  const orderedIds = [];
  const registerSkuFile = (skuUpper, rawUrl, colBName) => {
    const fid = extractDriveFileIdFromCell_(rawUrl);
    if (!fid || isForbiddenProjectBFolderId_(fid)) return;
    const inv = invBySku[skuUpper] || {};
    const dest = resolveCategoryDestFolderForProduct_(inv.categoria || '', inv.tipo || '', inv.nombre || colBName || skuUpper);
    if (!fileEntriesById[fid]) {
      fileEntriesById[fid] = { id: fid, destIds: {}, primaryDest: dest, isVisual: false };
      orderedIds.push(fid);
    }
    fileEntriesById[fid].destIds[dest.id] = dest;
  };

  // Priorizar primero Portadas (VCOV:) y Telas (VFAB:) guardadas en _INV_PRODUCT_OVERRIDES
  // para que siempre queden reparadas en el primer lote sin quedar detrás de miles de SKUs.
  try {
    const ovMap = readProductOverridesMap_(ss);
    Object.keys(ovMap).forEach((k) => {
      const entry = ovMap[k];
      if (!entry || entry.status === 'ELIMINADO' || entry.status === 'ARCHIVADO') return;
      const fid = extractDriveFileIdFromCell_(entry.note);
      if (!fid || isForbiddenProjectBFolderId_(fid) || fileEntriesById[fid]) return;
      fileEntriesById[fid] = {
        id: fid,
        destIds: {},
        primaryDest: { id: FOTOS_NUEVAS_CARGADO_FOLDER_ID_, name: 'FOTOS NUEVAS CARGADO' },
        isVisual: true
      };
      orderedIds.push(fid);
    });
  } catch (eOv) {}

  if (sh1 && sh1.getLastRow() >= 3 && sh1.getLastColumn() >= 4) {
    const vals1 = sh1.getRange(3, 1, sh1.getLastRow() - 2, 4).getDisplayValues();
    for (let i = 0; i < vals1.length; i++) {
      const sk = String(vals1[i][0] || '').trim().toUpperCase();
      const colB = String(vals1[i][1] || '').trim();
      const colD = String(vals1[i][3] || '').trim();
      if (sk && colD) registerSkuFile(sk, colD, colB);
    }
  }

  Object.keys(invBySku).forEach((sk) => {
    if (invBySku[sk].photoUrl) registerSkuFile(sk, invBySku[sk].photoUrl, invBySku[sk].nombre);
  });

  const resolvedInbox = resolveSubirInboxFolders_();
  const inboxMap = Object.assign({}, resolvedInbox.folderIdsMap || {});
  inboxMap[SUBIR_INBOX_FOLDER_ID_] = true;
  const folderObjCache = {};
  const getFolderCached = (fid) => {
    if (!folderObjCache[fid]) {
      folderObjCache[fid] = DriveApp.getFolderById(fid);
      ensurePublicSharingItem_(folderObjCache[fid]);
    }
    return folderObjCache[fid];
  };

  const endIndex = Math.min(orderedIds.length, startIndex + maxFiles);
  let idx = startIndex;
  for (; idx < endIndex; idx++) {
    if ((Date.now() - startMs) >= timeBudgetMs) break;
    const rec = fileEntriesById[orderedIds[idx]];
    if (!rec) continue;
    summary.filesChecked++;
    try {
      const file = DriveApp.getFileById(rec.id);
      if (!file || (file.isTrashed && file.isTrashed())) continue;
      if (isFileInForbiddenProjectBFolder_(file)) continue;

      const shareRes = ensurePublicSharingWithStatus_(file);
      if (shareRes && shareRes.changed) {
        summary.filesMadePublic++;
        if (rec.isVisual) summary.visualOverridesPublic++;
      }

      if (!isFileInProjectAAllowedFolders_(file, inboxMap)) continue;

      const parentIds = [];
      const pIt = file.getParents();
      while (pIt.hasNext()) {
        const pf = pIt.next();
        if (pf) parentIds.push(String(pf.getId() || '').trim());
      }

      const distinctDestIds = Object.keys(rec.destIds);
      const targetDestId = rec.primaryDest && rec.primaryDest.id;
      const isInSubir = parentIds.some((pid) => !!inboxMap[pid]);
      const isAlreadyInTarget = targetDestId && parentIds.indexOf(targetDestId) !== -1;

      if (rec.isVisual) {
        if (isInSubir && targetDestId) {
          const destFld = getFolderCached(targetDestId);
          file.moveTo(destFld);
          summary.filesMoved++;
          summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
        }
      } else if (targetDestId && distinctDestIds.length === 1 && (!isAlreadyInTarget || isInSubir)) {
        // Reubicar sin renombrar hacia la carpeta exacta de su categoría en Sheets
        const destFld = getFolderCached(targetDestId);
        file.moveTo(destFld);
        summary.filesMoved++;
        if (isInSubir) {
          summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
        }
      } else if (isInSubir && targetDestId) {
        // Si estaba compartida entre varias categorías pero aún seguía en SUBIR PREN, sacarla de SUBIR PREN
        const destFld = getFolderCached(targetDestId);
        if (!isAlreadyInTarget) {
          file.moveTo(destFld);
          summary.filesMoved++;
        }
        summary.subirDuplicatesRemoved += cleanDuplicatesInSubirInbox_(file, file.getName(), '', resolvedInbox);
      }
    } catch (eOne) {
      if (summary.errors.length < 25) {
        summary.errors.push(rec.id + ': ' + String((eOne && eOne.message) || eOne));
      }
    }
  }

  if (summary.filesMoved > 0 || summary.subirDuplicatesRemoved > 0) {
    invalidateLoadedFileNamesCache_();
    bumpFotosInboxRev_();
  }
  summary.nextStartIndex = idx < orderedIds.length ? idx : 0;
  summary.remaining = Math.max(0, orderedIds.length - idx);
  summary.checked = summary.filesChecked;
  summary.moved = summary.filesMoved;
  summary.publicFixed = summary.filesMadePublic + summary.foldersPublicUpdated;
  summary.nextIndex = summary.nextStartIndex;
  return summary;
}

function reubicarFotosSegunSheets() {
  const res = reubicarFotosSegunSheets_({ maxFiles: 500, timeBudgetMs: 240000 });
  Logger.log(JSON.stringify(res));
  return res;
}

function handleFotosReorganizeFromSheets_(body) {
  const ss = getSpreadsheet_();
  const auth = verifyExclusiveKevinOwner_(ss, body);
  if (!auth.ok) return auth;
  return reubicarFotosSegunSheets_({
    startIndex: body && body.startIndex,
    maxFiles: (body && (body.maxFiles || body.maxItems)) || 120,
    timeBudgetMs: 20000
  });
}

function clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmailOpt) {
  const key = String(skuUpper || '').trim().toUpperCase();
  if (!ss || !key || !/^V(?:COV|FAB|WOD|MAT|TMD):/i.test(key)) return false;
  const shOv = ss.getSheetByName(INV_PRODUCT_OVERRIDES_TAB_);
  let clearedVisual = false;
  if (shOv && shOv.getLastRow() >= 2) {
    const valsOv = shOv.getRange(2, 1, shOv.getLastRow() - 1, 8).getValues();
    const emailVal = String(actorEmailOpt || OWNER_FOTOS_EMAIL_ || '').trim();
    for (let vi = 0; vi < valsOv.length; vi++) {
      const rowKey = String(valsOv[vi][0] || '').trim().toUpperCase();
      if (rowKey === key) {
        shOv.getRange(vi + 2, 6).setValue('');
        shOv.getRange(vi + 2, 7).setValue(emailVal);
        shOv.getRange(vi + 2, 8).setValue(formatCancunNow_());
        clearedVisual = true;
        break;
      }
    }
    if (clearedVisual) {
      SpreadsheetApp.flush();
      try { CacheService.getScriptCache().remove(INV_PRODUCT_OVERRIDES_CACHE_KEY_); } catch (eCInv) {}
    }
  }
  return clearedVisual;
}

function trashReplacedProjectAPhotoSafe_(ss, prevFileId, newFileId, excludeKeyUpper) {
  try {
    const oldId = String(prevFileId || '').trim();
    const curId = String(newFileId || '').trim();
    if (!oldId || oldId === curId) return { trashed: false, reason: 'same_or_empty' };
    if (isForbiddenProjectBFolderId_(oldId)) return { trashed: false, reason: 'forbidden_project_b' };

    const sh1 = ss ? ss.getSheetByName('1') : null;
    if (sh1 && sh1.getLastRow() >= 3) {
      const colDRng = sh1.getRange(3, 4, sh1.getLastRow() - 2, 1);
      if (typeof colDRng.createTextFinder === 'function') {
        const hit = colDRng.createTextFinder(oldId).matchEntireCell(false).matchCase(true).findNext();
        if (hit) return { trashed: false, reason: 'used_by_other_sku' };
      } else {
        const valsD = colDRng.getDisplayValues();
        for (let i = 0; i < valsD.length; i++) {
          if (String(valsD[i][0] || '').indexOf(oldId) !== -1) {
            return { trashed: false, reason: 'used_by_other_sku' };
          }
        }
      }
    }

    const exKey = String(excludeKeyUpper || '').trim().toUpperCase();
    try {
      const ovMap = readProductOverridesMap_(ss);
      const ovKeys = Object.keys(ovMap || {});
      for (let i = 0; i < ovKeys.length; i++) {
        const k = String(ovKeys[i] || '').trim().toUpperCase();
        if (exKey && k === exKey) continue;
        const ov = ovMap[ovKeys[i]];
        if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
        if (String(ov.note || '').indexOf(oldId) !== -1) {
          return { trashed: false, reason: 'used_by_override' };
        }
      }
    } catch (eOv) {}

    let oldFile = null;
    try { oldFile = DriveApp.getFileById(oldId); } catch (eGet) { return { trashed: false, reason: 'not_found' }; }
    if (!oldFile || (oldFile.isTrashed && oldFile.isTrashed())) return { trashed: false, reason: 'already_trashed' };

    const check = validateProjectASourceFile_(oldFile, 'fotos_replace_cleanup');
    if (!check.ok || check.readOnlySource) {
      return { trashed: false, reason: check.readOnlySource ? 'read_only_source' : 'forbidden_project_b' };
    }

    const oldName = String(oldFile.getName() || '');
    let trashed = false;
    try {
      oldFile.setTrashed(true);
      trashed = true;
    } catch (eTrash) {
      const pIt = oldFile.getParents();
      while (pIt.hasNext()) {
        try {
          const pf = pIt.next();
          if (!isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
            pf.removeFile(oldFile);
            trashed = true;
          }
        } catch (eRem) {}
      }
    }

    const updatedRecent = trashed ? removeFotosRecentUploadByFileId_(oldId) : null;
    return { trashed: trashed, fileId: oldId, fileName: oldName, recentUploads: updatedRecent };
  } catch (err) {
    return { trashed: false, error: String((err && err.message) || err) };
  }
}

function handleFotosDelete_(body) {
  let deleteResult = null;
  try {
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, body);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const skuUpper = String((body && body.sku) || '').trim().toUpperCase();
    let driveFileId = String((body && body.driveFileId) || '').trim();
    const source = String((body && body.source) || '').trim().toUpperCase();
    const keepDriveFile = !!(body && body.keepDriveFile);
    const forceTrash = !!(body && body.forceTrash);

    if (!skuUpper && !driveFileId) {
      return { ok: false, error: 'Falta indicar SKU o ID de archivo a borrar.' };
    }

    const sh1 = ss.getSheetByName('1');
    const rowsToClear = [];
    const clearedRows = [];
    let previousUrl = '';
    let usedByOtherSku = false;
    let usedByVisualOverride = false;
    const isVisualKeyDelete = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(skuUpper);

    if (isVisualKeyDelete && skuUpper && !driveFileId) {
      try {
        const ovMapSelf = readProductOverridesMap_(ss);
        const curVisRec = ovMapSelf[skuUpper];
        const curVisNote = curVisRec ? String(curVisRec.note || '').trim() : '';
        if (curVisNote) {
          const mVis = curVisNote.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || curVisNote.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
          if (mVis && mVis[1]) driveFileId = mVis[1];
          if (!previousUrl) previousUrl = curVisNote;
        }
      } catch (eVisSelf) {}
    }

    // Lectura preliminar fuera de ScriptLock para resolver driveFileId y protecciones
    if (sh1 && sh1.getLastRow() >= 3) {
      const maxScanRows = Math.max(sh1.getLastRow(), 3);
      const vals1 = sh1.getRange(1, 1, maxScanRows, 4).getDisplayValues();

      if (skuUpper && !isVisualKeyDelete) {
        for (let i = 2; i < vals1.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            if (!previousUrl) previousUrl = cellUrl;
            if (!driveFileId) {
              const mId = cellUrl.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || cellUrl.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
              if (mId && mId[1]) driveFileId = mId[1];
            }
            rowsToClear.push(rowNum);
          }
        }
      }

      if (driveFileId) {
        for (let j = 2; j < vals1.length; j++) {
          const otherSku = String(vals1[j][0] || '').trim().toUpperCase();
          const otherUrl = String(vals1[j][3] || '').trim();
          if (otherUrl && otherUrl.indexOf(driveFileId) !== -1 && (!skuUpper || otherSku !== skuUpper)) {
            usedByOtherSku = true;
            break;
          }
        }
      }
    }

    // Proteger archivos que también están referenciados por Portadas (VCOV:) o Muestras (VFAB:/VWOD:/VMAT:/VTMD:) activas en _INV_PRODUCT_OVERRIDES
    if (driveFileId) {
      try {
        const ovMap = readProductOverridesMap_(ss);
        const ovKeys = Object.keys(ovMap);
        for (let oi = 0; oi < ovKeys.length; oi++) {
          const ovKey = String(ovKeys[oi] || '').trim().toUpperCase();
          if (skuUpper && ovKey === skuUpper) continue;
          const ov = ovMap[ovKeys[oi]];
          if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
          const ovNote = String(ov.note || '');
          if (ovNote && ovNote.indexOf(driveFileId) !== -1) {
            usedByVisualOverride = true;
            break;
          }
        }
      } catch (eOvCheck) {}
    }

    // Guardia de aislamiento Proyecto A/B ANTES de modificar Drive o Hoja "1"
    // Excepción 1C: solo con keepDriveFile === true explícito (QUITAR) se permite limpiar la celda de Hoja "1" sin tocar Drive.
    const shortcutId = String((body && body.shortcutId) || '').trim();
    const deleteTargetId = (source === 'INBOX' && shortcutId) ? shortcutId : driveFileId;
    const isExplicitUnlinkOnly = Boolean(body && body.keepDriveFile === true && source !== 'INBOX' && !forceTrash);
    const willTrashDrive = !!(deleteTargetId && !keepDriveFile && !usedByVisualOverride && (source === 'INBOX' || forceTrash || !usedByOtherSku));
    let effectiveWillTrashDrive = willTrashDrive;
    let targetFile = null;
    let unlinkExternalNote = '';
    let readOnlySourcePreserved = false;
    if (deleteTargetId) {
      if (isForbiddenProjectBFolderId_(deleteTargetId)) {
        return {
          ok: false,
          forbiddenFolder: true,
          error: 'Aislamiento Proyecto A/B: no se permite eliminar recursos pertenecientes a carpetas exclusivas de Prompts/Odoo.'
        };
      }
      try {
        targetFile = DriveApp.getFileById(deleteTargetId);
      } catch (eLookupDel) {
        targetFile = null;
      }
      if (targetFile) {
        const delCheck = validateProjectASourceFile_(targetFile, isExplicitUnlinkOnly ? 'fotos_delete:unlink' : 'fotos_delete');
        if (isExplicitUnlinkOnly) {
          effectiveWillTrashDrive = false;
          if (!delCheck.ok) {
            unlinkExternalNote = ' · celda limpiada; archivo fuera de Proyecto A, intacto en Drive.';
          } else if (delCheck.readOnlySource) {
            readOnlySourcePreserved = true;
            unlinkExternalNote = ' · celda limpiada; archivo de origen solo-copia, intacto en Drive.';
          }
        } else if (!delCheck.ok) {
          if (delCheck.forbiddenFolder && skuUpper && delCheck.error && delCheck.error.indexOf('QUITAR') === -1) {
            delCheck.error = delCheck.error + ' Usa QUITAR si solo deseas limpiar la celda de Hoja "1".';
          }
          return delCheck;
        } else if (delCheck.readOnlySource) {
          // BORRAR sobre origen solo-copia (Provedores k / Fotos de del proyeto): nunca enviar a papelera
          effectiveWillTrashDrive = false;
          readOnlySourcePreserved = true;
          if (!skuUpper && !isVisualKeyDelete) {
            return {
              ok: false,
              readOnlySource: true,
              error: 'Origen de solo-copia protegido: no se permite enviar a papelera archivos de proveedores. Usa QUITAR en la ficha del SKU.'
            };
          }
          unlinkExternalNote = ' · celda limpiada; archivo de origen solo-copia protegido, intacto en Drive.';
        }
      }
    }

    // Adquirir ScriptLock corto ÚNICAMENTE para limpiar Columna D en Hoja "1" o NOTA en _INV_PRODUCT_OVERRIDES
    if (isVisualKeyDelete && skuUpper) {
      const lockStateVis = acquireScriptLockSafe_(15000);
      if (!lockStateVis.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const lockVis = lockStateVis.lock;
      try {
        if (clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmail)) {
          clearedRows.push('OVERRIDE:' + skuUpper);
        }
      } finally {
        try { lockVis.releaseLock(); } catch (eRelV) {}
      }
    } else if (sh1 && skuUpper && rowsToClear.length > 0) {
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return {
          ok: false,
          retryable: true,
          error: 'Otro guardado está en curso, reintentando...'
        };
      }
      const lock = lockState.lock;
      try {
        const curLast = Math.max(sh1.getLastRow(), 3);
        const curVals = sh1.getRange(1, 1, curLast, 4).getDisplayValues();
        for (let i = 2; i < curVals.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(curVals[i][0] || '').trim().toUpperCase();
          const cellUrl = String(curVals[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            sh1.getRange(rowNum, 4).clearContent();
            clearedRows.push(rowNum);
          }
        }
        if (clearedRows.length > 0) SpreadsheetApp.flush();
      } finally {
        try { lock.releaseLock(); } catch (e) {}
      }
    }

    let driveTrashed = false;
    let deletedFileName = '';
    if (effectiveWillTrashDrive && targetFile) {
      try {
        deletedFileName = String(targetFile.getName() || '');
        try {
          targetFile.setTrashed(true);
          driveTrashed = true;
        } catch (eTrash) {
          // Si el archivo pertenece a otro propietario en carpeta compartida, quitarlo solo de carpetas permitidas
          const pIt = targetFile.getParents();
          while (pIt.hasNext()) {
            try {
              const pf = pIt.next();
              if (!isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
                pf.removeFile(targetFile);
                driveTrashed = true;
              }
            } catch (eRemP) {}
          }
        }
      } catch (eGetFile) {}
    }

    try { invalidateLoadedFileNamesCache_(); } catch (eInvCacheDel) {}
    const nextRev = bumpFotosInboxRev_();
    const recentUploads = removeFotosRecentUploadByFileId_(driveFileId);

    try {
      registrarEventoHistorial_(ss, {
        clasificacion: 'MOVIMIENTO',
        modulo: 'AppsScript · Gestor Fotos Hoja "1"',
        evento: skuUpper ? (isExplicitUnlinkOnly ? 'FOTO QUITADA DE HOJA "1" (COLUMNA D)' : 'FOTO BORRADA DE HOJA "1" (COLUMNA D)') : 'FOTO BORRADA DE SUBIR PREN',
        estado: '✅ OK',
        usuario: actorName + ' (' + actorEmail + ')',
        sucursal: 'ADMINISTRACIÓN GENERAL',
        referencia: skuUpper ? (skuUpper + (clearedRows.length ? (' · Fila ' + clearedRows.join(',')) : '')) : (deletedFileName || driveFileId),
        detalle: (skuUpper ? ('Limpiada Columna D en Hoja "1" para SKU ' + skuUpper + (previousUrl ? (' (' + previousUrl + ')') : '')) : ('Eliminado archivo Drive ' + (deletedFileName || driveFileId))) + (driveTrashed ? ' · Archivo enviado a papelera Drive.' : (unlinkExternalNote || (usedByVisualOverride ? ' · Archivo conservado en Drive (usado por Portada/Tela).' : ''))),
        analisis: 'Fórmulas maestras B2:F2 intactas.'
      });
    } catch (eHistDel) {}
    if (skuUpper) try {
      if (typeof recordKeyMovementEvent_ === 'function') {
        recordKeyMovementEvent_({ tipo: 'FOTO QUITADA DE CLAVE', sku: skuUpper, nombre: '', detalle: (isExplicitUnlinkOnly ? 'Foto desvinculada del producto' : 'Foto borrada del producto'), usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
      }
    } catch (eKmFoto) {}

    deleteResult = {
      ok: true,
      rev: nextRev,
      recentUploads: recentUploads,
      clearedSku: skuUpper,
      clearedRows: clearedRows,
      deletedFileId: driveFileId,
      deletedFileName: deletedFileName,
      driveTrashed: driveTrashed,
      readOnlySourcePreserved: readOnlySourcePreserved,
      usedByOtherSku: usedByOtherSku,
      usedByVisualOverride: usedByVisualOverride,
      remainingFiles: (body && body.skipListReturn) ? [] : listSubirInboxFilesInternal_(),
      timestamp: formatCancunNow_()
    };
    return deleteResult;
  } catch (errDel) {
    return {
      ok: false,
      error: (errDel && errDel.message) ? errDel.message : String(errDel)
    };
  }
}

function handleFotosPhotoAction_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;
    const actorEmail = String((auth.advisor && auth.advisor.correo) || OWNER_FOTOS_EMAIL_).trim();
    const actorName = String((auth.advisor && auth.advisor.nombre) || 'Kevin Reyna').trim();

    const op = String(b.op || '').trim().toLowerCase();
    if (op !== 'delete' && op !== 'archive' && op !== 'unlink_sku' && op !== 'return_to_inbox' && op !== 'copy') {
      return { ok: false, error: 'Operación de foto no reconocida: ' + op };
    }

    if (op === 'delete') {
      const delRes = handleFotosDelete_(b);
      if (delRes && typeof delRes === 'object') delRes.op = 'delete';
      return delRes;
    }

    const skuUpper = String(b.sku || '').trim().toUpperCase();
    const isVisualKey = /^V(?:COV|FAB|WOD|MAT|TMD):/i.test(skuUpper);
    let driveFileId = String(b.driveFileId || '').trim();
    const shortcutId = String(b.shortcutId || '').trim();

    const clearVisualOverridePhotoLocked_ = function () {
      if (!isVisualKey || !skuUpper) return { ok: true, clearedVisual: false };
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        const clearedVisual = clearVisualOverridePhotoIfNeeded_(ss, skuUpper, actorEmail);
        return { ok: true, clearedVisual: clearedVisual };
      } finally {
        try { lock.releaseLock(); } catch (eRelVis) {}
      }
    };

    const moveProjectAFileSafe_ = function (fileObj, destFolder, fileNameStr) {
      try {
        fileObj.moveTo(destFolder);
        ensurePublicSharingItem_(fileObj);
        return { file: fileObj, copiedFallback: false };
      } catch (eMoveShared) {
        const copied = fileObj.makeCopy(fileNameStr, destFolder);
        ensurePublicSharingItem_(copied);
        try {
          const pIt = fileObj.getParents();
          while (pIt && pIt.hasNext()) {
            const pf = pIt.next();
            if (pf && !isForbiddenProjectBFolderId_(pf.getId()) && !isFolderOrAncestorForbiddenProjectB_(pf, 8)) {
              try { pf.removeFile(fileObj); } catch (eRemOld) {}
            }
          }
        } catch (eRemPar) {}
        return { file: copied, copiedFallback: true };
      }
    };

    if (op === 'unlink_sku') {
      if (!skuUpper) {
        return { ok: false, error: 'Falta indicar el SKU o portada/tela del cual quitar la fotografía.' };
      }
      if (isVisualKey) {
        if (driveFileId && isForbiddenProjectBFolderId_(driveFileId)) {
          return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
        }
        const clrVis = clearVisualOverridePhotoLocked_();
        if (!clrVis.ok) return clrVis;
        invalidateLoadedFileNamesCache_();
        const nextRevVis = bumpFotosInboxRev_();
        try {
          registrarEventoHistorial_(ss, {
            clasificacion: 'MOVIMIENTO',
            modulo: 'AppsScript · Gestor Fotos Hoja "1"',
            evento: 'FOTO QUITADA DE PORTADA/TELA/MADERA',
            estado: '✅ OK',
            usuario: actorName + ' (' + actorEmail + ')',
            sucursal: 'ADMINISTRACIÓN GENERAL',
            referencia: skuUpper,
            detalle: 'Se quitó la foto asignada en _INV_PRODUCT_OVERRIDES para ' + skuUpper + ' sin borrar el archivo de Drive.',
            analisis: 'Archivo de Drive intacto.'
          });
        } catch (eHistVisUnl) {}
        return {
          ok: true,
          op: 'unlink_sku',
          rev: nextRevVis,
          clearedSku: skuUpper,
          keptInDrive: true,
          driveTrashed: false,
          timestamp: formatCancunNow_()
        };
      }
      if (driveFileId && isForbiddenProjectBFolderId_(driveFileId)) {
        return { ok: false, forbiddenFolder: true, error: 'Aislamiento Proyecto A/B: carpeta no permitida.' };
      }
      const unlRes = handleFotosDelete_(Object.assign({}, b, { keepDriveFile: true }));
      if (unlRes && unlRes.ok) {
        unlRes.op = 'unlink_sku';
        unlRes.keptInDrive = true;
        unlRes.driveTrashed = false;
      }
      return unlRes;
    }

    const sh1 = ss.getSheetByName('1');
    const rowsToClear = [];
    const clearedRows = [];
    let previousUrl = '';
    let assignedProductName = String(b.productName || b.name || '').trim();
    let usedByOtherSku = false;
    let usedByVisualOverride = false;

    if (sh1 && sh1.getLastRow() >= 3) {
      const maxScanRows = Math.max(sh1.getLastRow(), 3);
      const vals1 = sh1.getRange(1, 1, maxScanRows, 4).getDisplayValues();
      if (skuUpper && !isVisualKey) {
        for (let i = 2; i < vals1.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(vals1[i][0] || '').trim().toUpperCase();
          const cellName = String(vals1[i][1] || '').trim();
          const cellUrl = String(vals1[i][3] || '').trim();
          if (cellSku === skuUpper) {
            if (!assignedProductName && cellName) assignedProductName = cellName;
            if (cellUrl) {
              if (!previousUrl) previousUrl = cellUrl;
              if (!driveFileId) {
                const mId = cellUrl.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || cellUrl.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
                if (mId && mId[1]) driveFileId = mId[1];
              }
              rowsToClear.push(rowNum);
            }
          }
        }
      }
      if (driveFileId) {
        for (let j = 2; j < vals1.length; j++) {
          const otherSku = String(vals1[j][0] || '').trim().toUpperCase();
          const otherUrl = String(vals1[j][3] || '').trim();
          if (otherUrl && otherUrl.indexOf(driveFileId) !== -1 && (!skuUpper || otherSku !== skuUpper)) {
            usedByOtherSku = true;
            break;
          }
        }
      }
    }

    if (isVisualKey) {
      try {
        const ovMapLookup = readProductOverridesMap_(ss);
        const curVisRec = ovMapLookup[skuUpper];
        if (!assignedProductName && curVisRec && curVisRec.name) {
          assignedProductName = String(curVisRec.name || '').trim();
        }
        if (!driveFileId) {
          const curVisNote = curVisRec ? String(curVisRec.note || '').trim() : '';
          if (curVisNote) {
            const mVis = curVisNote.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || curVisNote.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
            if (mVis && mVis[1]) driveFileId = mVis[1];
          }
        }
      } catch (eVisFid) {}
    }
    if (!assignedProductName && skuUpper && !isVisualKey && typeof lookupInvMetaFast_ === 'function') {
      try {
        const invMetaFast = lookupInvMetaFast_(ss, skuUpper);
        if (invMetaFast && invMetaFast.nombre) assignedProductName = String(invMetaFast.nombre || '').trim();
      } catch (eInvMetaAct) {}
    }

    if (!driveFileId) {
      return { ok: false, error: 'Falta ID de archivo en Google Drive para la acción ' + op + '.' };
    }
    if (isForbiddenProjectBFolderId_(driveFileId)) {
      return {
        ok: false,
        forbiddenFolder: true,
        error: 'Aislamiento Proyecto A/B: no se permite operar sobre carpetas exclusivas de Prompts/Odoo.'
      };
    }

    if (driveFileId) {
      try {
        const ovMap = readProductOverridesMap_(ss);
        const ovKeys = Object.keys(ovMap);
        for (let oi = 0; oi < ovKeys.length; oi++) {
          const ovKeyCur = String(ovKeys[oi] || '').trim().toUpperCase();
          if (isVisualKey && ovKeyCur === skuUpper) continue;
          const ov = ovMap[ovKeys[oi]];
          if (!ov || ov.status === 'ELIMINADO' || ov.status === 'ARCHIVADO') continue;
          const ovNote = String(ov.note || '');
          if (ovNote && ovNote.indexOf(driveFileId) !== -1) {
            usedByVisualOverride = true;
            break;
          }
        }
      } catch (eOvAct) {}
    }

    let srcFile = null;
    try {
      srcFile = DriveApp.getFileById(driveFileId);
    } catch (eGetSrc) {
      return { ok: false, error: 'El archivo ya no existe o no es accesible en Google Drive.' };
    }
    if (!srcFile || (srcFile.isTrashed && srcFile.isTrashed())) {
      return { ok: false, error: 'El archivo se encuentra en la papelera de Google Drive.' };
    }

    const srcValidation = validateProjectASourceFile_(srcFile, 'fotos_photo_action:' + op);
    if (!srcValidation.ok) return srcValidation;
    const isReadOnlySource = Boolean(srcValidation.readOnlySource);

    if (String((srcFile.getMimeType && srcFile.getMimeType()) || '').toLowerCase() === 'application/vnd.google-apps.shortcut') {
      const targetId = String((srcFile.getTargetId && srcFile.getTargetId()) || '').trim();
      srcFile = DriveApp.getFileById(targetId);
      driveFileId = String(srcFile.getId() || '').trim();
    }

    const origName = String(srcFile.getName() || 'foto.jpg').trim();

    if (op === 'copy') {
      const targetLoc = String(b.targetLocation || 'INBOX').trim().toUpperCase();
      const reqFolderId = String(b.targetFolderId || '').trim();
      let destFldId = SUBIR_INBOX_FOLDER_ID_;
      let destFldName = 'SUBIR PREN';
      if (targetLoc === 'CATEGORY' && reqFolderId && isDestCategoryFolderId_(reqFolderId) && !isForbiddenProjectBFolderId_(reqFolderId)) {
        destFldId = reqFolderId;
        const foundMeta = CATEGORIAS_DEST_FOLDERS_.find((f) => f.id === reqFolderId);
        destFldName = (foundMeta && foundMeta.name) || 'CATEGORIAS MUEBLES Y ACCESORIOS';
      }
      const destFld = DriveApp.getFolderById(destFldId);
      ensurePublicSharingItem_(destFld);
      const copiedFile = srcFile.makeCopy(origName, destFld);
      ensurePublicSharingItem_(copiedFile);
      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const copiedDto = buildDriveFileItemDto_(copiedFile, { id: destFldId, name: destFldName });

      try {
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'COPIA DE FOTO CREADA EN DRIVE',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Copia creada en "' + destFldName + '" conservando nombre "' + origName + '" (ID: ' + copiedFile.getId() + ').',
          analisis: 'Vínculo actual en Hoja "1" intacto.'
        });
      } catch (eHistCopy) {}

      return {
        ok: true,
        op: 'copy',
        rev: nextRev,
        sourceFileId: driveFileId,
        fileId: String(copiedFile.getId() || ''),
        fileName: origName,
        destFolderId: destFldId,
        destFolderName: destFldName,
        file: copiedDto,
        timestamp: formatCancunNow_()
      };
    }

    const clearSkuLinkIfNeeded = function () {
      if (isVisualKey) {
        return clearVisualOverridePhotoLocked_();
      }
      if (!sh1 || !skuUpper || !rowsToClear.length) return { ok: true };
      const lockState = acquireScriptLockSafe_(15000);
      if (!lockState.ok) {
        return { ok: false, retryable: true, error: 'Otro guardado está en curso, reintentando...' };
      }
      const lock = lockState.lock;
      try {
        const curLast = Math.max(sh1.getLastRow(), 3);
        const curVals = sh1.getRange(1, 1, curLast, 4).getDisplayValues();
        for (let i = 2; i < curVals.length; i++) {
          const rowNum = i + 1;
          const cellSku = String(curVals[i][0] || '').trim().toUpperCase();
          const cellUrl = String(curVals[i][3] || '').trim();
          if (cellSku === skuUpper && cellUrl) {
            sh1.getRange(rowNum, 4).clearContent();
            clearedRows.push(rowNum);
          }
        }
        if (clearedRows.length > 0) SpreadsheetApp.flush();
        return { ok: true };
      } finally {
        try { lock.releaseLock(); } catch (eRelAct) {}
      }
    };

    if (op === 'archive') {
      const archMeta = resolveOrCreateProjectAArchivedFolder_(true);
      if (!archMeta || !archMeta.folder) {
        return { ok: false, error: 'No se pudo crear o acceder a la carpeta FOTOS ARCHIVADAS en Google Drive.' };
      }
      const clrState = clearSkuLinkIfNeeded();
      if (!clrState.ok) return clrState;

      let archivedFile = null;
      const isShared = !!(usedByOtherSku || usedByVisualOverride);
      const shouldCopyArchive = !!(isShared || isReadOnlySource);
      if (shouldCopyArchive) {
        archivedFile = srcFile.makeCopy(origName, archMeta.folder);
        ensurePublicSharingItem_(archivedFile);
      } else {
        const mvArch = moveProjectAFileSafe_(srcFile, archMeta.folder, origName);
        cleanDuplicatesInSubirInbox_(srcFile, origName, shortcutId, null);
        archivedFile = mvArch.file;
      }

      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const recentUploads = shouldCopyArchive ? readFotosRecentUploads_() : removeFotosRecentUploadByFileId_(driveFileId);
      const archDto = buildDriveFileItemDto_(archivedFile, { id: archMeta.id, name: archMeta.name });

      try {
        const archAnalisis = isShared
          ? 'Copiada a archivo porque otro SKU/Portada aún usa el archivo.'
          : (isReadOnlySource
            ? 'Copiada a FOTOS ARCHIVADAS conservando intacto el original en catálogo de solo-copia.'
            : 'Movida a FOTOS ARCHIVADAS dentro de CATEGORIAS MUEBLES Y ACCESORIOS.');
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'FOTO ARCHIVADA EN FOTOS ARCHIVADAS',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Archivada en "' + archMeta.name + '" conservando nombre "' + origName + '"' + (skuUpper ? (' y limpiada de ' + skuUpper) : '') + '.',
          analisis: archAnalisis
        });
      } catch (eHistArch) {}

      return {
        ok: true,
        op: 'archive',
        rev: nextRev,
        recentUploads: recentUploads,
        fileId: String(archivedFile.getId() || ''),
        fileName: origName,
        archivedFolderId: archMeta.id,
        archivedFolderName: archMeta.name,
        clearedSku: skuUpper,
        clearedRows: clearedRows,
        keptCopyForOtherSku: isShared,
        copiedFromReadOnlySource: isReadOnlySource,
        file: archDto,
        timestamp: formatCancunNow_()
      };
    }

    if (op === 'return_to_inbox') {
      const inboxFld = DriveApp.getFolderById(SUBIR_INBOX_FOLDER_ID_);
      ensurePublicSharingItem_(inboxFld);
      const clrState = clearSkuLinkIfNeeded();
      if (!clrState.ok) return clrState;

      let returnedFile = null;
      const isShared = !!(usedByOtherSku || usedByVisualOverride);
      const isInActiveWorkingFolder = (typeof isFileInProjectAActiveWorkingFolders_ === 'function')
        ? isFileInProjectAActiveWorkingFolders_(srcFile)
        : true;
      const preserveCotizacionBackup = !isInActiveWorkingFolder || isReadOnlySource;
      const shouldCopyToInbox = !!(isShared || preserveCotizacionBackup);
      if (shouldCopyToInbox) {
        returnedFile = srcFile.makeCopy(origName, inboxFld);
        ensurePublicSharingItem_(returnedFile);
      } else {
        const mvRet = moveProjectAFileSafe_(srcFile, inboxFld, origName);
        returnedFile = mvRet.file;
      }

      if ((skuUpper || assignedProductName) && returnedFile && typeof returnedFile.setDescription === 'function') {
        try {
          const metaParts = ['CREATA · Origen App #9'];
          if (skuUpper) metaParts.push('SKU: ' + skuUpper);
          if (assignedProductName) metaParts.push('Producto: ' + assignedProductName);
          metaParts.push('Archivo: ' + origName);
          returnedFile.setDescription(metaParts.join(' · '));
        } catch (eRetDesc) {}
      }

      invalidateLoadedFileNamesCache_();
      const nextRev = bumpFotosInboxRev_();
      const recentUploads = shouldCopyToInbox ? readFotosRecentUploads_() : removeFotosRecentUploadByFileId_(driveFileId);
      const retDto = buildDriveFileItemDto_(returnedFile, { id: SUBIR_INBOX_FOLDER_ID_, name: 'SUBIR PREN' });

      try {
        const retAnalisis = isShared
          ? 'Otro SKU/Portada seguía usando la foto: se conservó y se colocó ejemplar original en SUBIR PREN.'
          : (isReadOnlySource
            ? 'Foto de origen solo-copia (Provedores k / Fotos de del proyeto): se conservó el original intacto y se creó copia en SUBIR PREN.'
            : (preserveCotizacionBackup
              ? 'Foto de carpeta de respaldo en Cotizacipón: se conservó el original intacto y se creó copia con el mismo nombre en SUBIR PREN.'
              : 'Archivo movido de vuelta a SUBIR PREN sin renombrar.'));
        registrarEventoHistorial_(ss, {
          clasificacion: 'MOVIMIENTO',
          modulo: 'AppsScript · Gestor Fotos Hoja "1"',
          evento: 'FOTO REGRESADA A ARCHIVO ORIGEN (SUBIR PREN)',
          estado: '✅ OK',
          usuario: actorName + ' (' + actorEmail + ')',
          sucursal: 'ADMINISTRACIÓN GENERAL',
          referencia: skuUpper || origName,
          detalle: 'Regresada a SUBIR PREN conservando nombre original "' + origName + '"' +
            (skuUpper ? (' y desvinculada de ' + skuUpper) : '') +
            (assignedProductName ? (' (' + assignedProductName + ')') : '') + '.',
          analisis: retAnalisis
        });
      } catch (eHistRet) {}
      if (skuUpper) try {
        if (typeof recordKeyMovementEvent_ === 'function') {
          recordKeyMovementEvent_({ tipo: 'FOTO REGRESADA A SUBIR PREN', sku: skuUpper, nombre: String(assignedProductName || ''), detalle: 'Foto desvinculada y regresada a SUBIR PREN', usuario: actorName, sucursal: 'ADMINISTRACIÓN GENERAL' });
        }
      } catch (eKmFoto) {}

      return {
        ok: true,
        op: 'return_to_inbox',
        rev: nextRev,
        recentUploads: recentUploads,
        fileId: String(returnedFile.getId() || ''),
        fileName: origName,
        productName: assignedProductName,
        inboxFolderId: SUBIR_INBOX_FOLDER_ID_,
        clearedSku: skuUpper,
        clearedRows: clearedRows,
        keptCopyForOtherSku: isShared,
        copiedFromBackup: preserveCotizacionBackup,
        copiedFromReadOnlySource: isReadOnlySource,
        file: retDto,
        timestamp: formatCancunNow_()
      };
    }

    return { ok: false, error: 'Operación no soportada.' };
  } catch (errAct) {
    return {
      ok: false,
      error: (errAct && errAct.message) ? errAct.message : String(errAct)
    };
  }
}

function getMcpFotosCloudConfig_() {
  const rawBase = String(
    getProp_('FOTOS_MCP_BASE_URL') ||
    getProp_('FOTOS_MCP_URL') ||
    getProp_('MCP_FOTOS_BASE_URL') ||
    'https://fotos-anipa.kevin-reyna.workers.dev'
  ).trim().replace(/\/+$/, '');
  const safeBase = /^https:\/\//i.test(rawBase) ? rawBase : 'https://fotos-anipa.kevin-reyna.workers.dev';
  const apiKey = String(getProp_('FOTOS_MCP_API_KEY') || getProp_('MCP_API_KEY') || '').trim();
  const rawDestProp = String(getProp_('MCP_FOTOS_DEST_FOLDER_ID') || '').trim();
  // Nunca usar Cotizacipón ROOT como destino directo de productos: redirigir a `2. Productos generales`
  const destFolderId = (rawDestProp && rawDestProp !== COTIZACION_ROOT_FOLDER_ID_)
    ? rawDestProp
    : COTIZACION_6_FOLDERS_.PRODUCTOS.id;
  const visualDestFolderId = String(getProp_('MCP_FOTOS_VISUAL_DEST_FOLDER_ID') || '').trim();
  const organizeByProvider = String(getProp_('MCP_FOTOS_BY_PROVIDER') || '').trim() !== '0';
  return {
    baseUrl: safeBase,
    apiKey: apiKey,
    destFolderId: destFolderId,
    visualDestFolderId: visualDestFolderId,
    organizeByProvider: organizeByProvider
  };
}

function extractDriveFolderIdInputForMcp_(rawInput) {
  const s = String(rawInput || '').trim();
  if (!s) return '';
  const mUrl = s.match(/\/folders\/([a-zA-Z0-9_-]{15,})/);
  if (mUrl && mUrl[1]) return mUrl[1];
  const mId = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (mId && mId[1]) return mId[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(s)) return s;
  return '';
}

function readHoja1OriginalPhotoIdForSku_(ss, skuUpper) {
  try {
    const sku = String(skuUpper || '').trim().toUpperCase();
    const sh1 = ss && typeof ss.getSheetByName === 'function' ? ss.getSheetByName('1') : null;
    if (!sh1 || !sku) return '';
    const lastRow = sh1.getLastRow();
    if (lastRow < 3) return '';
    const colARng = sh1.getRange(3, 1, lastRow - 2, 1);
    if (typeof colARng.createTextFinder === 'function') {
      const hits = colARng.createTextFinder(sku).matchEntireCell(true).matchCase(false).findAll();
      for (let h = 0; h < hits.length; h++) {
        const rNum = hits[h].getRow();
        if (rNum < 3) continue;
        const cellUrl = String(sh1.getRange(rNum, 4).getDisplayValue() || '').trim();
        if (!cellUrl) continue;
        const id = extractDriveFileIdFromCell_(cellUrl);
        if (id) return id;
      }
      return '';
    }
    const vals = sh1.getRange(3, 1, lastRow - 2, 4).getDisplayValues();
    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0] || '').trim().toUpperCase() !== sku) continue;
      const cellUrl = String(vals[i][3] || '').trim();
      if (!cellUrl) continue;
      const id = extractDriveFileIdFromCell_(cellUrl);
      if (id) return id;
    }
  } catch (eOrig) {}
  return '';
}

function buildProductSubfolderName_(skuUpper, nombre) {
  const clean = function (v) { return String(v || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  const sku = clean(skuUpper).toUpperCase();
  let nm = clean(nombre);
  if (nm && sku && nm.toUpperCase().indexOf(sku) === 0) {
    nm = nm.slice(sku.length).replace(/^[\s\-–—_]+/, '').trim();
  }
  const full = nm ? (sku + ' - ' + nm) : sku;
  return full.slice(0, 90).trim();
}

function resolveOrCreateProductSubfolder_(parentFolder, skuUpper, nombre, createIfMissing) {
  if (!parentFolder) return null;
  const folderName = buildProductSubfolderName_(skuUpper, nombre);
  if (!folderName) return null;
  const skuNorm = String(skuUpper || '').trim().toUpperCase();
  const nameNorm = folderName.toUpperCase();
  try {
    if (typeof parentFolder.getFolders === 'function') {
      const it = parentFolder.getFolders();
      while (it && it.hasNext()) {
        const f = it.next();
        if (!f || (f.isTrashed && f.isTrashed())) continue;
        const nm = String(f.getName() || '').trim().toUpperCase();
        if (nm === nameNorm || nm === skuNorm || (skuNorm && nm.indexOf(skuNorm + ' - ') === 0)) {
          ensurePublicSharingItemCached_(f, 3600);
          return f;
        }
      }
    }
  } catch (eScan) {}
  try {
    if (createIfMissing !== false && typeof parentFolder.createFolder === 'function') {
      const created = parentFolder.createFolder(folderName);
      ensurePublicSharingItemCached_(created, 3600);
      return created;
    }
  } catch (eCreate) {}
  return null;
}

function copyOriginalPhotoIntoProductFolder_(productFolder, origFileId, newFileId, copyOpts) {
  try {
    const oid = String(origFileId || '').trim();
    if (!productFolder || !oid || oid === String(newFileId || '').trim()) return { ok: false, skipped: true };
    if (isForbiddenProjectBFolderId_(oid)) return { ok: false, skipped: true };
    const origFile = DriveApp.getFileById(oid);
    if (!origFile) return { ok: false, skipped: true };
    if (!(copyOpts && copyOpts.skipFileForbiddenCheck) && typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(origFile)) {
      return { ok: false, skipped: true };
    }
    const origName = String(origFile.getName() || '').trim();
    try {
      const fit = productFolder.getFiles();
      while (fit && fit.hasNext()) {
        const ex = fit.next();
        if (!ex || (ex.isTrashed && ex.isTrashed())) continue;
        if (String(ex.getId() || '') === oid || (origName && String(ex.getName() || '').trim() === origName)) {
          return { ok: true, alreadyPresent: true };
        }
      }
    } catch (eDedup) {}
    const copy = origFile.makeCopy(origName || ('original_' + oid), productFolder);
    ensurePublicSharingItem_(copy);
    return { ok: true, copied: true, fileId: String(copy.getId() || '') };
  } catch (eCopyOrig) {
    return { ok: false, error: String((eCopyOrig && eCopyOrig.message) || eCopyOrig) };
  }
}

function resolveProjectAUploadDestFolder_(ss, invMeta, skuUpper, reqDestMeta, forceTarget, productOpts) {
  const ancestorMemo = {};
  if (forceTarget && reqDestMeta && reqDestMeta.id && !isForbiddenProjectBFolderId_(reqDestMeta.id)) {
    try {
      const forcedFld = DriveApp.getFolderById(reqDestMeta.id);
      if (forcedFld && (!forcedFld.isTrashed || !forcedFld.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(forcedFld, 8, ancestorMemo)) {
        return { meta: reqDestMeta, folder: forcedFld, isMcpCustom: false };
      }
    } catch (eForced) {}
  }

  const cfg = getMcpFotosCloudConfig_();
  const productosMeta = resolveCotizacionFolder_('PRODUCTOS', { silent: true, ancestorMemo: ancestorMemo });
  let baseFld = productosMeta ? productosMeta.folder : null;
  let baseFldId = productosMeta ? productosMeta.id : '';
  let baseVerifiedSafe = Boolean(baseFld);

  if (cfg.destFolderId && cfg.destFolderId !== COTIZACION_ROOT_FOLDER_ID_ && cfg.destFolderId !== baseFldId && !isForbiddenProjectBFolderId_(cfg.destFolderId)) {
    try {
      const candBase = DriveApp.getFolderById(cfg.destFolderId);
      if (candBase && (!candBase.isTrashed || !candBase.isTrashed()) && !isFolderOrAncestorForbiddenProjectB_(candBase, 8, ancestorMemo)) {
        // Si existe `2. Productos generales`, solo aceptar destinos dentro de esa rama (nunca PORTADAS/TELAS/raíz)
        if (!productosMeta || isFolderDescendantOf_(candBase, productosMeta.id)) {
          baseFld = candBase;
          baseFldId = cfg.destFolderId;
          baseVerifiedSafe = true;
        }
      }
    } catch (eCandBase) {}
  }

  if (baseFld) {
    try {
      if ((!baseFld.isTrashed || !baseFld.isTrashed()) && (baseVerifiedSafe || !isFolderOrAncestorForbiddenProjectB_(baseFld, 8, ancestorMemo))) {
        let targetFld = baseFld;
        let targetKey = 'MCP_DEST';
        const rawProv = String((invMeta && invMeta.proveedor) || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
        if (cfg.organizeByProvider && rawProv) {
          let foundSub = null;
          const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
            ? CacheService.getScriptCache()
            : null;
          const provCacheKey = 'CREATA_PROV_SUB_V1_' + baseFldId + '_' + rawProv.replace(/[^A-Z0-9_-]+/g, '_').slice(0, 80);
          if (scache) {
            try {
              const cachedProvId = String(scache.get(provCacheKey) || '').trim();
              if (cachedProvId && !isForbiddenProjectBFolderId_(cachedProvId)) {
                const cachedProvFld = DriveApp.getFolderById(cachedProvId);
                if (cachedProvFld && (!cachedProvFld.isTrashed || !cachedProvFld.isTrashed())) {
                  foundSub = cachedProvFld;
                }
              }
            } catch (eProvCache) {}
          }
          if (!foundSub) {
            try {
              if (typeof baseFld.getFoldersByName === 'function') {
                const byNameIt = baseFld.getFoldersByName(rawProv);
                while (byNameIt && byNameIt.hasNext()) {
                  const sByName = byNameIt.next();
                  if (sByName && (!sByName.isTrashed || !sByName.isTrashed())) {
                    foundSub = sByName;
                    break;
                  }
                }
              }
              if (!foundSub) {
                const subIt = baseFld.getFolders();
                while (subIt && subIt.hasNext()) {
                  const sub = subIt.next();
                  if (!sub || (sub.isTrashed && sub.isTrashed())) continue;
                  if (String(sub.getName() || '').trim().toUpperCase() === rawProv) {
                    foundSub = sub;
                    break;
                  }
                }
              }
            } catch (eSubScan) {}
            if (!foundSub && typeof baseFld.createFolder === 'function') {
              try {
                foundSub = baseFld.createFolder(rawProv);
              } catch (eSubCreate) {}
            }
            if (foundSub) {
              ensurePublicSharingItemCached_(foundSub, 3600);
              if (scache) {
                try {
                  const fSubId = String((foundSub.getId && foundSub.getId()) || '').trim();
                  if (fSubId && !isForbiddenProjectBFolderId_(fSubId)) {
                    scache.put(provCacheKey, fSubId, 3600);
                  }
                } catch (eProvPut) {}
              }
            }
          }
          if (foundSub) {
            targetFld = foundSub;
            targetKey = 'MCP_PROVIDER_DEST';
          }
        }
        // Estructura nube: <PROVEEDOR>/<SKU - NOMBRE>/ solo cuando hay >1 foto, video o vistas extra explícitas (forceProductFolder).
        let productFolderName = '';
        const pOpts = productOpts || null;
        if (pOpts && skuUpper && pOpts.forceProductFolder) {
          try {
            const origId = (pOpts.existingPhotoId !== undefined)
              ? String(pOpts.existingPhotoId || '').trim()
              : readHoja1OriginalPhotoIdForSku_(ss, skuUpper);
            const hasOtherOriginal = !!origId && origId !== String(pOpts.newFileId || '').trim();
            const prodFld = resolveOrCreateProductSubfolder_(targetFld, skuUpper, (invMeta && invMeta.nombre) || pOpts.productName || '');
            if (prodFld) {
              if (hasOtherOriginal) copyOriginalPhotoIntoProductFolder_(prodFld, origId, pOpts.newFileId);
              targetFld = prodFld;
              targetKey = 'MCP_PRODUCT_DEST';
              productFolderName = String(prodFld.getName() || '');
            }
          } catch (eProdFld) {}
        }
        return {
          meta: {
            key: targetKey,
            id: String(targetFld.getId() || baseFldId),
            name: String(targetFld.getName() || 'MCP FOTOS')
          },
          folder: targetFld,
          isMcpCustom: true,
          productFolderName: productFolderName
        };
      }
    } catch (eMcpDest) {}
  }

  const fallbackMeta = resolveCategoryDestFolderForProduct_(
    invMeta && invMeta.categoria,
    invMeta && invMeta.tipo,
    invMeta && invMeta.nombre
  );
  return {
    meta: fallbackMeta,
    folder: DriveApp.getFolderById(fallbackMeta.id),
    isMcpCustom: false
  };
}

function getMcpFeedCacheGen_() {
  try {
    const g = String(PropertiesService.getScriptProperties().getProperty('MCP_CATALOG_FEED_GEN') || '1').trim();
    return g || '1';
  } catch (e) {
    return '1';
  }
}

function bumpMcpFeedCacheGen_() {
  let next = 1;
  try {
    const props = PropertiesService.getScriptProperties();
    const cur = parseInt(props.getProperty('MCP_CATALOG_FEED_GEN') || '1', 10) || 1;
    next = cur + 1;
    props.setProperty('MCP_CATALOG_FEED_GEN', String(next));
  } catch (e) {}
  try {
    const cache = CacheService.getScriptCache();
    const oldGen = String(Math.max(1, next - 1));
    const keysToDrop = [
      'MCP_CATALOG_FEED_V1',
      'MCP_CATALOG_FEED_V2_META',
      'MCP_CATALOG_FEED_V2_g' + oldGen + '_META'
    ];
    for (let i = 0; i < 12; i++) {
      keysToDrop.push('MCP_CATALOG_FEED_V2_C_' + i);
      keysToDrop.push('MCP_CATALOG_FEED_V2_g' + oldGen + '_C_' + i);
    }
    if (typeof cache.removeAll === 'function') {
      cache.removeAll(keysToDrop);
    } else {
      for (let j = 0; j < keysToDrop.length; j++) cache.remove(keysToDrop[j]);
    }
  } catch (eClr) {}
  return String(next);
}

function notifyMcpCatalogRefresh_(opts) {
  const forceNow = Boolean(opts && opts.force === true);
  const nowMs = Date.now();
  if (!forceNow && notifyMcpCatalogRefresh_._lastMs && (nowMs - notifyMcpCatalogRefresh_._lastMs) < 1200) {
    return { ok: true, throttled: true };
  }
  notifyMcpCatalogRefresh_._lastMs = nowMs;
  bumpMcpFeedCacheGen_();
  const cfg = getMcpFotosCloudConfig_();
  if (!cfg.apiKey || typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
    return { ok: false, skipped: true, reason: 'missing_api_key_or_fetch' };
  }
  try {
    const resp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/refresh', {
      method: 'post',
      headers: {
        'X-API-Key': cfg.apiKey,
        Accept: 'application/json'
      },
      muteHttpExceptions: true
    });
    const code = resp ? resp.getResponseCode() : 0;
    return { ok: code >= 200 && code < 300, status: code };
  } catch (eRef) {
    return { ok: false, error: (eRef && eRef.message) ? eRef.message : String(eRef) };
  }
}

function parseSimpleCsvLinesForMcp_(csvText) {
  const bySku = {};
  const lines = String(csvText || '').split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln) continue;
    const cols = [];
    let cur = '';
    let inQ = false;
    for (let c = 0; c < ln.length; c++) {
      const ch = ln[c];
      if (ch === '"') {
        if (inQ && ln[c + 1] === '"') {
          cur += '"';
          c++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === ',' && !inQ) {
        cols.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    const sk = String(cols[0] || '').trim().toUpperCase();
    const fotoUrl = String(cols[1] || '').trim();
    const driveUrl = String(cols[2] || '').trim();
    const estadoCol = String(cols[3] || '').trim().toUpperCase();
    if (estadoCol === 'ARCHIVADO' || estadoCol === 'ELIMINADO') continue;
    const chosen = driveUrl || fotoUrl;
    if (sk && /^https?:\/\//i.test(chosen)) {
      bySku[sk] = chosen;
    }
  }
  return bySku;
}

function handleMcpCatalogBatch_(body) {
  try {
    const b = body || {};
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        bySku: {},
        items: []
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const thumbWidth = Math.max(100, Math.min(2200, parseInt(b.thumbWidth || b.thumb_width || 900, 10) || 900));
    const rawSkus = Array.isArray(b.skus) ? b.skus : [];
    const allWithPhotos = Boolean(b.allWithPhotos) || rawSkus.length === 0;

    const feedGen = getMcpFeedCacheGen_();
    if (allWithPhotos) {
      const cacheMetaKey = 'MCP_CATALOG_FEED_V2_g' + feedGen + '_META';
      const cacheChunkPrefix = 'MCP_CATALOG_FEED_V2_g' + feedGen + '_C_';
      const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
        ? CacheService.getScriptCache()
        : null;
      if (!b.forceRefresh && scache) {
        try {
          const metaRaw = scache.get(cacheMetaKey);
          if (metaRaw) {
            const metaObj = JSON.parse(metaRaw);
            const nChunks = Number(metaObj && metaObj.chunks || 0);
            if (nChunks > 0 && nChunks <= 12) {
              const keys = [];
              for (let ci = 0; ci < nChunks; ci++) keys.push(cacheChunkPrefix + ci);
              const got = (typeof scache.getAll === 'function') ? (scache.getAll(keys) || {}) : {};
              let joined = '';
              let okAll = true;
              for (let ci = 0; ci < nChunks; ci++) {
                const part = got[cacheChunkPrefix + ci] || (typeof scache.get === 'function' ? scache.get(cacheChunkPrefix + ci) : null);
                if (!part) { okAll = false; break; }
                joined += part;
              }
              if (okAll && joined) {
                const cachedCompact = JSON.parse(joined);
                if (cachedCompact && typeof cachedCompact === 'object') {
                  const expanded = {};
                  const ks = Object.keys(cachedCompact);
                  for (let k = 0; k < ks.length; k++) {
                    const sk = ks[k];
                    const v = String(cachedCompact[sk] || '');
                    expanded[sk] = /^https?:\/\//i.test(v)
                      ? v
                      : ('https://drive.google.com/file/d/' + v + '/view?usp=sharing');
                  }
                  return {
                    ok: true,
                    mcpConnected: true,
                    cached: true,
                    baseUrl: cfg.baseUrl,
                    count: ks.length,
                    bySku: expanded
                  };
                }
              }
            }
          }
        } catch (eReadCache) {}
      }

      const feedResp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/sheet-feed.csv?w=' + thumbWidth, {
        method: 'get',
        headers: {
          'X-API-Key': cfg.apiKey,
          Accept: 'text/csv,application/json'
        },
        muteHttpExceptions: true
      });
      const code = feedResp ? feedResp.getResponseCode() : 0;
      if (code < 200 || code >= 300) {
        return {
          ok: false,
          mcpConnected: false,
          status: code,
          error: 'Servidor MCP respondió HTTP ' + code
        };
      }
      const csvText = String(feedResp.getContentText() || '');
      const bySku = parseSimpleCsvLinesForMcp_(csvText);
      const skuKeys = Object.keys(bySku);
      if (scache && skuKeys.length > 0) {
        try {
          const compact = {};
          for (let k = 0; k < skuKeys.length; k++) {
            const sk = skuKeys[k];
            const u = String(bySku[sk] || '');
            const mId = u.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{15,})/);
            compact[sk] = (mId && mId[1]) ? mId[1] : u;
          }
          const serialized = JSON.stringify(compact);
          const CHUNK_SIZE = 75000;
          const nChunks = Math.ceil(serialized.length / CHUNK_SIZE);
          if (nChunks > 0 && nChunks <= 12) {
            const putObj = {};
            for (let ci = 0; ci < nChunks; ci++) {
              putObj[cacheChunkPrefix + ci] = serialized.slice(ci * CHUNK_SIZE, (ci + 1) * CHUNK_SIZE);
            }
            putObj[cacheMetaKey] = JSON.stringify({ chunks: nChunks, count: skuKeys.length, ts: Date.now() });
            if (typeof scache.putAll === 'function') {
              scache.putAll(putObj, 300);
            } else {
              Object.keys(putObj).forEach(function (pk) { scache.put(pk, putObj[pk], 300); });
            }
          }
        } catch (ePutCache) {}
      }
      return {
        ok: true,
        mcpConnected: true,
        cached: false,
        baseUrl: cfg.baseUrl,
        count: skuKeys.length,
        bySku: bySku
      };
    }

    const cleanSkus = [];
    const seen = {};
    for (let i = 0; i < rawSkus.length; i++) {
      const sk = String(rawSkus[i] || '').trim().toUpperCase();
      if (sk && !seen[sk]) {
        seen[sk] = true;
        cleanSkus.push(sk);
        if (cleanSkus.length >= 2000) break;
      }
    }
    const batchResp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/batch', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'X-API-Key': cfg.apiKey,
        Accept: 'application/json'
      },
      payload: JSON.stringify({
        skus: cleanSkus,
        thumb_width: thumbWidth,
        check_status: Boolean(b.checkStatus || b.check_status)
      }),
      muteHttpExceptions: true
    });
    const batchCode = batchResp ? batchResp.getResponseCode() : 0;
    if (batchCode < 200 || batchCode >= 300) {
      return {
        ok: false,
        mcpConnected: false,
        status: batchCode,
        error: 'Servidor MCP respondió HTTP ' + batchCode
      };
    }
    const parsed = JSON.parse(String(batchResp.getContentText() || '{}'));
    const bySkuOut = (parsed && parsed.by_sku && typeof parsed.by_sku === 'object') ? parsed.by_sku : {};
    let itemsOut = Array.isArray(parsed.items) ? parsed.items : [];
    let foundCount = Number(parsed.found_with_photo || 0);
    let sourceOut = parsed.source || 'mcp';

    // Respaldo inteligente para Workers CF en modo híbrido: si /batch solo leyó la hoja desconectada (0 fotos),
    // resolver en paralelo los SKUs solicitados vía /api/v1/catalog/sku/{sku} (que consulta Google Drive Cotizacipón) con caché de 10 min.
    if (foundCount === 0 && cleanSkus.length > 0 && cleanSkus.length <= 40 && typeof UrlFetchApp.fetchAll === 'function') {
      const cache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
        ? CacheService.getScriptCache()
        : null;
      const toFetch = [];
      const cacheKeys = cleanSkus.map(function (sk) { return 'MCP_SKU_g' + feedGen + '_' + sk; });
      const cachedMap = (cache && typeof cache.getAll === 'function') ? (cache.getAll(cacheKeys) || {}) : {};
      for (let i = 0; i < cleanSkus.length; i++) {
        const sk = cleanSkus[i];
        const rawCached = cachedMap['MCP_SKU_g' + feedGen + '_' + sk];
        if (rawCached) {
          try {
            const cObj = JSON.parse(rawCached);
            if (cObj && cObj.estado === 'disponible' && (cObj.drive_view_url || cObj.thumbnail_url)) {
              bySkuOut[sk] = cObj;
              foundCount++;
            }
          } catch (eC) {}
        } else {
          toFetch.push(sk);
        }
      }
      if (toFetch.length > 0) {
        const reqs = toFetch.map(function (sk) {
          return {
            url: cfg.baseUrl + '/api/v1/catalog/sku/' + encodeURIComponent(sk) + '?check_status=false',
            method: 'get',
            headers: { 'X-API-Key': cfg.apiKey, Accept: 'application/json' },
            muteHttpExceptions: true
          };
        });
        try {
          const resps = UrlFetchApp.fetchAll(reqs);
          const toPutCache = {};
          for (let j = 0; j < resps.length; j++) {
            const sk = toFetch[j];
            const rr = resps[j];
            if (!rr || rr.getResponseCode() < 200 || rr.getResponseCode() >= 300) continue;
            try {
              const d = JSON.parse(String(rr.getContentText() || '{}'));
              const prim = (d && d.primary_photo && typeof d.primary_photo === 'object') ? d.primary_photo : null;
              if (prim && (prim.file_id || prim.drive_view_url || prim.thumbnail_url)) {
                const entry = {
                  sku: sk,
                  nombre: String(d.nombre || ''),
                  file_id: String(prim.file_id || ''),
                  thumbnail_url: String(prim.thumbnail_url || ''),
                  drive_view_url: String(prim.drive_view_url || ''),
                  content_path: String(prim.content_path || ''),
                  estado: String(prim.estado || d.estado_foto_principal || 'disponible'),
                  source: String(prim.source || prim.tier || 'drive_cotizacion')
                };
                bySkuOut[sk] = entry;
                foundCount++;
                toPutCache['MCP_SKU_g' + feedGen + '_' + sk] = JSON.stringify(entry);
              } else {
                toPutCache['MCP_SKU_g' + feedGen + '_' + sk] = JSON.stringify({ sku: sk, estado: 'sin_foto' });
              }
            } catch (eItemParse) {}
          }
          if (cache && Object.keys(toPutCache).length > 0 && typeof cache.putAll === 'function') {
            try { cache.putAll(toPutCache, 600); } catch (ePutAll) {}
          }
        } catch (eFetchAll) {}
      }
      if (foundCount > 0) {
        sourceOut = 'hybrid_drive_sku_parallel';
        itemsOut = cleanSkus.map(function (sk) {
          return bySkuOut[sk] || { sku: sk, estado: 'sin_foto' };
        });
      }
    }

    return {
      ok: true,
      mcpConnected: true,
      baseUrl: cfg.baseUrl,
      source: sourceOut,
      foundWithPhoto: foundCount,
      bySku: bySkuOut,
      items: itemsOut
    };
  } catch (errMcpBatch) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errMcpBatch && errMcpBatch.message) ? errMcpBatch.message : String(errMcpBatch)
    };
  }
}

function handleMcpCatalogSku_(body) {
  try {
    const b = body || {};
    const sku = String(b.sku || '').trim().toUpperCase();
    if (!sku) return { ok: false, error: 'SKU requerido.' };
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        sku: sku,
        primary_photo: null
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const checkStatus = b.checkStatus === false ? 'false' : 'true';
    const resp = UrlFetchApp.fetch(
      cfg.baseUrl + '/api/v1/catalog/sku/' + encodeURIComponent(sku) + '?check_status=' + checkStatus + '&include_fallback=false',
      {
        method: 'get',
        headers: {
          'X-API-Key': cfg.apiKey,
          Accept: 'application/json'
        },
        muteHttpExceptions: true
      }
    );
    const code = resp ? resp.getResponseCode() : 0;
    if (code < 200 || code >= 300) {
      return { ok: false, mcpConnected: false, status: code, error: 'Servidor MCP respondió HTTP ' + code };
    }
    const parsed = JSON.parse(String(resp.getContentText() || '{}'));
    return {
      ok: true,
      mcpConnected: true,
      baseUrl: cfg.baseUrl,
      sku: sku,
      data: parsed
    };
  } catch (errMcpSku) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errMcpSku && errMcpSku.message) ? errMcpSku.message : String(errMcpSku)
    };
  }
}

function handleMcpCatalogAssets_(body) {
  try {
    const b = body || {};
    const category = String(b.category || 'all').trim().toLowerCase();
    if (category === 'archivadas' || category === '1.1') {
      return { ok: false, error: 'La categoría archivadas está excluida de los feeds activos.' };
    }
    const cfg = getMcpFotosCloudConfig_();
    if (!cfg.apiKey) {
      return {
        ok: true,
        mcpConnected: false,
        apiKeyRequired: true,
        baseUrl: cfg.baseUrl,
        category: category,
        total: 0,
        items: []
      };
    }
    if (typeof UrlFetchApp === 'undefined' || !UrlFetchApp || typeof UrlFetchApp.fetch !== 'function') {
      return { ok: false, mcpConnected: false, error: 'UrlFetchApp no disponible.' };
    }
    const q = String(b.q || '').trim();
    const supplier = String(b.supplier || '').trim();
    const sku = String(b.sku || '').trim().toUpperCase();
    const page = Math.max(1, parseInt(b.page || 1, 10) || 1);
    const pageSize = Math.max(1, Math.min(200, parseInt(b.pageSize || b.page_size || 200, 10) || 200));
    const w = Math.max(100, Math.min(2200, parseInt(b.w || b.thumbWidth || 900, 10) || 900));

    const feedGen = getMcpFeedCacheGen_();
    const canWriteCache = !q && !supplier && !sku && page >= 1 && page <= 5;
    const canReadCache = !b.forceRefresh && canWriteCache;
    const cacheKey = 'MCP_ASSETS_g' + feedGen + '_' + category + '_p' + page + '_' + w;
    const scache = (typeof CacheService !== 'undefined' && CacheService && typeof CacheService.getScriptCache === 'function')
      ? CacheService.getScriptCache()
      : null;
    if (canReadCache && scache) {
      try {
        const cachedRaw = scache.get(cacheKey);
        if (cachedRaw) {
          const cachedObj = JSON.parse(cachedRaw);
          if (cachedObj && Array.isArray(cachedObj.items)) {
            return Object.assign({ ok: true, mcpConnected: true, cached: true, baseUrl: cfg.baseUrl }, cachedObj);
          }
        }
      } catch (eCacheRead) {}
    }

    const qs = [
      'category=' + encodeURIComponent(category),
      'page=' + page,
      'page_size=' + pageSize,
      'w=' + w
    ];
    if (q) qs.push('q=' + encodeURIComponent(q));
    if (supplier) qs.push('supplier=' + encodeURIComponent(supplier));
    if (sku) qs.push('sku=' + encodeURIComponent(sku));

    const resp = UrlFetchApp.fetch(cfg.baseUrl + '/api/v1/catalog/assets?' + qs.join('&'), {
      method: 'get',
      headers: { 'X-API-Key': cfg.apiKey, Accept: 'application/json' },
      muteHttpExceptions: true
    });
    const code = resp ? resp.getResponseCode() : 0;
    if (code < 200 || code >= 300) {
      return { ok: false, mcpConnected: false, status: code, error: 'Servidor MCP respondió HTTP ' + code };
    }
    const parsed = JSON.parse(String(resp.getContentText() || '{}'));
    const outPayload = {
      rev: parsed.rev || null,
      category: parsed.category || category,
      total: Number(parsed.total || 0),
      page: Number(parsed.page || page),
      page_size: Number(parsed.page_size || pageSize),
      has_more: Boolean(parsed.has_more),
      items: Array.isArray(parsed.items) ? parsed.items : []
    };
    if (canWriteCache && scache) {
      try {
        const ser = JSON.stringify(outPayload);
        const serBytes = (typeof utf8ByteLength_ === 'function') ? utf8ByteLength_(ser) : ser.length;
        if (serBytes < 95000) scache.put(cacheKey, ser, 180);
      } catch (eCachePut) {}
    }
    return Object.assign({ ok: true, mcpConnected: true, cached: false, baseUrl: cfg.baseUrl }, outPayload);
  } catch (errAssets) {
    return {
      ok: false,
      mcpConnected: false,
      error: (errAssets && errAssets.message) ? errAssets.message : String(errAssets)
    };
  }
}

function handleMcpConfigureConnection_(body) {
  try {
    const b = body || {};
    const ss = getSpreadsheet_();
    const auth = verifyExclusiveKevinOwner_(ss, b);
    if (!auth.ok) return auth;

    const props = PropertiesService.getScriptProperties();
    const op = String(b.op || '').trim().toUpperCase();
    let mutated = false;

    if (Object.prototype.hasOwnProperty.call(b, 'baseUrl') && op !== 'STATUS') {
      const cleanBase = String(b.baseUrl || '').trim().replace(/\/+$/, '');
      if (cleanBase) {
        if (!/^https:\/\//i.test(cleanBase)) {
          return { ok: false, error: 'La URL del servidor MCP debe iniciar con https://' };
        }
        props.setProperty('FOTOS_MCP_BASE_URL', cleanBase);
        props.setProperty('FOTOS_MCP_URL', cleanBase);
      } else {
        props.deleteProperty('FOTOS_MCP_BASE_URL');
        props.deleteProperty('FOTOS_MCP_URL');
      }
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'mcpApiKey') && op !== 'STATUS') {
      const cleanKey = String(b.mcpApiKey || '').trim();
      if (cleanKey) {
        props.setProperty('FOTOS_MCP_API_KEY', cleanKey);
      } else if (b.clearApiKey === true) {
        props.deleteProperty('FOTOS_MCP_API_KEY');
      }
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'organizeByProvider') && op !== 'STATUS') {
      props.setProperty('MCP_FOTOS_BY_PROVIDER', b.organizeByProvider ? '1' : '0');
      mutated = true;
    }

    if (Object.prototype.hasOwnProperty.call(b, 'enableProjectBMirror') && op !== 'STATUS') {
      props.setProperty('ENABLE_PROJECT_B_MIRROR_V1', b.enableProjectBMirror ? 'true' : 'false');
      mutated = true;
    }

    let resolvedDestName = '';
    let requestedDestId = '';
    if (Object.prototype.hasOwnProperty.call(b, 'destFolderId') && op !== 'STATUS') {
      const rawDest = String(b.destFolderId || '').trim();
      if (!rawDest) {
        props.deleteProperty('MCP_FOTOS_DEST_FOLDER_ID');
        mutated = true;
      } else {
        const cleanDestId = extractDriveFolderIdInputForMcp_(rawDest);
        if (!cleanDestId) {
          return { ok: false, error: 'ID o URL de carpeta de Google Drive inválido.' };
        }
        if (isForbiddenProjectBFolderId_(cleanDestId)) {
          return {
            ok: false,
            forbiddenFolder: true,
            error: 'Aislamiento Proyecto A/B: carpeta bloqueada por pertenecer a Prompts/Odoo.'
          };
        }
        let destFld = null;
        try {
          destFld = DriveApp.getFolderById(cleanDestId);
        } catch (eGetFld) {
          return { ok: false, error: 'No se pudo acceder a la carpeta destino en Google Drive (' + cleanDestId + ').' };
        }
        if (!destFld || (destFld.isTrashed && destFld.isTrashed()) || isFolderOrAncestorForbiddenProjectB_(destFld, 8)) {
          return {
            ok: false,
            forbiddenFolder: true,
            error: 'Carpeta destino en papelera o fuera del alcance permitido de Proyecto A.'
          };
        }
        ensurePublicSharingItem_(destFld);
        requestedDestId = cleanDestId;
        resolvedDestName = String(destFld.getName() || '').trim();
        props.setProperty('MCP_FOTOS_DEST_FOLDER_ID', cleanDestId);
        mutated = true;
      }
    }

    if (Object.prototype.hasOwnProperty.call(b, 'visualDestFolderId') && op !== 'STATUS') {
      const rawVis = String(b.visualDestFolderId || '').trim();
      if (!rawVis) {
        props.deleteProperty('MCP_FOTOS_VISUAL_DEST_FOLDER_ID');
      } else {
        const cleanVisId = extractDriveFolderIdInputForMcp_(rawVis);
        if (!cleanVisId || isForbiddenProjectBFolderId_(cleanVisId)) {
          return { ok: false, forbiddenFolder: true, error: 'Carpeta visual destino inválida o prohibida.' };
        }
        const visFld = DriveApp.getFolderById(cleanVisId);
        if (!visFld || (visFld.isTrashed && visFld.isTrashed()) || isFolderOrAncestorForbiddenProjectB_(visFld, 8)) {
          return { ok: false, forbiddenFolder: true, error: 'Carpeta visual destino fuera de Proyecto A.' };
        }
        ensurePublicSharingItem_(visFld);
        props.setProperty('MCP_FOTOS_VISUAL_DEST_FOLDER_ID', cleanVisId);
      }
      mutated = true;
    }

    const cfgAfter = getMcpFotosCloudConfig_();
    if (cfgAfter.destFolderId && (!resolvedDestName || (requestedDestId && requestedDestId !== cfgAfter.destFolderId))) {
      try {
        const curFld = DriveApp.getFolderById(cfgAfter.destFolderId);
        if (curFld) resolvedDestName = String(curFld.getName() || '').trim();
      } catch (eCurName) {}
    }

    let refreshRes = null;
    if (mutated) {
      refreshRes = notifyMcpCatalogRefresh_({ force: true });
      bumpFotosInboxRev_();
    }

    return {
      ok: true,
      mutated: mutated,
      baseUrl: cfgAfter.baseUrl,
      apiKeyConfigured: Boolean(cfgAfter.apiKey),
      destFolderId: cfgAfter.destFolderId,
      destFolderName: resolvedDestName,
      destFolderUrl: cfgAfter.destFolderId ? ('https://drive.google.com/drive/folders/' + cfgAfter.destFolderId) : '',
      visualDestFolderId: cfgAfter.visualDestFolderId,
      organizeByProvider: cfgAfter.organizeByProvider,
      mcpRefresh: refreshRes
    };
  } catch (errCfg) {
    return {
      ok: false,
      error: (errCfg && errCfg.message) ? errCfg.message : String(errCfg)
    };
  }
}

// ============================================================================
// VINCULACIÓN MASIVA SEGURA DESDE Cotizacipón / "2. Productos generales" -> Hoja "1"!D
// (Sin mover/renombrar/borrar archivos ni tocar Proyecto B; protege fórmulas y actualiza fotos nuevas o links rotos)
// ============================================================================
function zVincCotizCfg_() {
  return {
    COTIZACION_ROOT_FOLDER_ID: (typeof COTIZACION_ROOT_FOLDER_ID_ !== 'undefined' && COTIZACION_ROOT_FOLDER_ID_)
      ? COTIZACION_ROOT_FOLDER_ID_
      : '1OZIssxbDxu001aO_iLeyvWHaHnWlqDmg',
    SUBFOLDER_NAME: '2. Productos generales',
    SHEET_NAME_1: '1',
    CURSOR_PROP_KEY: 'CREATA_VINC_COTIZ_PERMS_CURSOR_V1',
    DEAD_CHECK_CURSOR_KEY: 'CREATA_VINC_COTIZ_DEAD_CURSOR_V1',
    DEAD_CHECK_CAP_PER_RUN: 60,
    SKIP_FOLDER_PATTERNS: /(archiv|respaldo|backup|papelera|trash|duplicad)/i,
    IMAGE_EXT_RE: /\.(jpg|jpeg|png|webp|avif|gif)$/i
  };
}

function zVincCotizIsForbiddenId_(id) {
  var fid = String(id || '').trim();
  if (!fid) return true;
  if (typeof isForbiddenProjectBFolderId_ === 'function') {
    return !!isForbiddenProjectBFolderId_(fid);
  }
  return false;
}

function zVincCotizCompact_(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function zVincCotizFirstToken_(fileName) {
  var stem = String(fileName || '').trim().replace(/\.[^.]+$/, '').trim();
  if (!stem) return '';
  return stem.split(/\s+/)[0].toUpperCase();
}

function zVincCotizExtractFileId_(raw) {
  if (typeof extractDriveFileIdFromCell_ === 'function') {
    return extractDriveFileIdFromCell_(raw);
  }
  var u = String(raw || '').trim();
  if (!u) return '';
  var m = u.match(/\/d\/([A-Za-z0-9_-]{15,})/) || u.match(/[?&]id=([A-Za-z0-9_-]{15,})/);
  return m ? m[1] : '';
}

function zVincCotizIsImageFile_(file, cfg) {
  var name = String((file && file.getName && file.getName()) || '').trim();
  if (cfg.IMAGE_EXT_RE.test(name)) return true;
  var mime = String((file && file.getMimeType && file.getMimeType()) || '').toLowerCase();
  return mime.indexOf('image/') === 0 && mime !== 'image/svg+xml';
}

function zVincCotizPickBetter_(prev, cand) {
  if (!prev) return cand;
  if (cand.updatedMs !== prev.updatedMs) return cand.updatedMs > prev.updatedMs ? cand : prev;
  return cand.size >= prev.size ? cand : prev;
}

function zVincCotizFindTargetFolder_(cfg) {
  var root = DriveApp.getFolderById(cfg.COTIZACION_ROOT_FOLDER_ID);
  var it = root.getFolders();
  while (it.hasNext()) {
    var f = it.next();
    var nm = String((f && f.getName && f.getName()) || '').trim();
    if (nm.toLowerCase() === cfg.SUBFOLDER_NAME.toLowerCase()) {
      return f;
    }
  }
  throw new Error('No se encontró "' + cfg.SUBFOLDER_NAME + '" dentro de Cotizacipón (' + cfg.COTIZACION_ROOT_FOLDER_ID + ').');
}

function zVincCotizEnsurePublic_(item, summary, isFolder) {
  if (!item) return false;
  try {
    if (typeof ensurePublicSharingWithStatus_ === 'function') {
      var res = ensurePublicSharingWithStatus_(item);
      if (res && res.changed && isFolder) summary.foldersOpenedPublic++;
      return !!(res && res.ok);
    }
    if (typeof item.getSharingAccess === 'function') {
      var acc = item.getSharingAccess();
      if (acc === DriveApp.Access.ANYONE_WITH_LINK || acc === DriveApp.Access.ANYONE) {
        return true;
      }
    }
    if (typeof item.setSharing === 'function') {
      item.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      if (isFolder) summary.foldersOpenedPublic++;
      return true;
    }
  } catch (eSh) {
    if (summary.errors.length < 25) {
      summary.errors.push((isFolder ? 'folder:' : 'file:') + String((item.getName && item.getName()) || item.getId()) + ' -> ' + (eSh && eSh.message ? eSh.message : String(eSh)));
    }
  }
  return false;
}

function vincularFotosDesdeCotizacipon_(opts) {
  var o = opts || {};
  var dryRun = o.dryRun !== false;
  var cfg = zVincCotizCfg_();
  var startedMs = Date.now();
  var summary = {
    ok: true,
    dryRun: dryRun,
    foldersScanned: 0,
    foldersOpenedPublic: 0,
    imagesIndexed: 0,
    duplicateSkuTokens: 0,
    duplicateSample: [],
    sheetRowsChecked: 0,
    alreadyFilledKept: 0,
    formulasProtected: 0,
    filledFromDriveExact: 0,
    filledFromDriveCompact: 0,
    filledFromColEFallback: 0,
    updatedFromNewer: 0,
    replacedDead: 0,
    deadLinksChecked: 0,
    stillEmpty: 0,
    cellsWritten: 0,
    sampleChanges: [],
    errors: [],
    elapsedSec: 0
  };

  var targetFolder = zVincCotizFindTargetFolder_(cfg);
  var exactMap = {};
  var compactMap = {};
  var byId = {};
  var dupTokens = {};
  var seenFolders = {};
  var queue = [targetFolder];

  while (queue.length > 0) {
    var cur = queue.shift();
    var fid = String((cur && cur.getId && cur.getId()) || '').trim();
    if (!fid || seenFolders[fid] || zVincCotizIsForbiddenId_(fid)) continue;
    seenFolders[fid] = true;
    summary.foldersScanned++;

    if (!dryRun) {
      zVincCotizEnsurePublic_(cur, summary, true);
    }

    var fileIt = cur.getFiles();
    while (fileIt.hasNext()) {
      var file = fileIt.next();
      if (file.isTrashed && file.isTrashed()) continue;
      var fileId = String((file.getId && file.getId()) || '').trim();
      if (!fileId || zVincCotizIsForbiddenId_(fileId)) continue;
      if (!zVincCotizIsImageFile_(file, cfg)) continue;

      var name = String((file.getName && file.getName()) || '').trim();
      var tok1 = zVincCotizFirstToken_(name);
      if (!tok1) continue;
      var comp = zVincCotizCompact_(tok1);
      var size = 0;
      var upd = 0;
      try { size = Number(file.getSize() || 0) || 0; } catch (eSz) {}
      try {
        var dt = file.getLastUpdated && file.getLastUpdated();
        upd = dt ? dt.getTime() : 0;
      } catch (eDt) {}

      var entry = { id: fileId, name: name, size: size, updatedMs: upd };
      summary.imagesIndexed++;
      byId[fileId] = entry;
      if (exactMap[tok1]) dupTokens[tok1] = true;
      exactMap[tok1] = zVincCotizPickBetter_(exactMap[tok1], entry);
      if (comp) compactMap[comp] = zVincCotizPickBetter_(compactMap[comp], entry);
    }

    var subIt = cur.getFolders();
    while (subIt.hasNext()) {
      var sub = subIt.next();
      var subId = String((sub && sub.getId && sub.getId()) || '').trim();
      var subName = String((sub && sub.getName && sub.getName()) || '').trim();
      if (!subId || seenFolders[subId] || zVincCotizIsForbiddenId_(subId)) continue;
      if (cfg.SKIP_FOLDER_PATTERNS.test(subName)) continue;
      queue.push(sub);
    }
  }

  summary.duplicateSkuTokens = Object.keys(dupTokens).length;
  summary.duplicateSample = Object.keys(dupTokens).slice(0, 10);

  var ss = (typeof getSpreadsheet_ === 'function')
    ? getSpreadsheet_()
    : SpreadsheetApp.openById((typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SHEET_ID) ? CONFIG.SHEET_ID : '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8');
  var sh1 = ss.getSheetByName(cfg.SHEET_NAME_1);
  if (!sh1) throw new Error('No se encontró la hoja "' + cfg.SHEET_NAME_1 + '".');
  var lastRow = sh1.getLastRow();
  if (lastRow < 2) {
    summary.elapsedSec = Math.round((Date.now() - startedMs) / 100) / 10;
    return summary;
  }

  var numRows = lastRow - 1;
  var valsAE = sh1.getRange(2, 1, numRows, 5).getDisplayValues();
  var colDFormulas = sh1.getRange(2, 4, numRows, 1).getFormulas();
  var writeBlocks = [];
  var newlyLinkedIds = {};
  var curBlock = null;

  var propsDead = PropertiesService.getScriptProperties();
  var deadCursor = Math.max(0, parseInt(propsDead.getProperty(cfg.DEAD_CHECK_CURSOR_KEY) || '0', 10) || 0);
  var deadCandidates = [];
  for (var di = 0; di < numRows; di++) {
    var dSku = String((valsAE[di] && valsAE[di][0]) || '').trim().toUpperCase();
    var dUrl = String((valsAE[di] && valsAE[di][3]) || '').trim();
    var dForm = String((colDFormulas[di] && colDFormulas[di][0]) || '').trim();
    if (!dSku || dSku === 'SKU' || dForm || !dUrl) continue;
    var dFid = zVincCotizExtractFileId_(dUrl);
    if (!dFid || byId[dFid] || zVincCotizIsForbiddenId_(dFid)) continue;
    var dHit = exactMap[dSku] || (zVincCotizCompact_(dSku) ? compactMap[zVincCotizCompact_(dSku)] : null);
    if (dHit && dHit.id !== dFid) {
      deadCandidates.push(di);
    }
  }
  if (deadCursor >= deadCandidates.length) deadCursor = 0;
  var deadCheckSet = {};
  var deadCap = Math.min(cfg.DEAD_CHECK_CAP_PER_RUN || 60, deadCandidates.length);
  for (var dj = 0; dj < deadCap; dj++) {
    deadCheckSet[deadCandidates[(deadCursor + dj) % deadCandidates.length]] = true;
  }
  if (!dryRun && deadCandidates.length > 0) {
    var nextDeadCursor = (deadCursor + deadCap) % deadCandidates.length;
    try { propsDead.setProperty(cfg.DEAD_CHECK_CURSOR_KEY, String(nextDeadCursor)); } catch (eCur) {}
  }

  for (var i = 0; i < numRows; i++) {
    var rowNum = i + 2;
    var sku = String((valsAE[i] && valsAE[i][0]) || '').trim().toUpperCase();
    var curD = String((valsAE[i] && valsAE[i][3]) || '').trim();
    var curDFormula = String((colDFormulas[i] && colDFormulas[i][0]) || '').trim();
    var curE = String((valsAE[i] && valsAE[i][4]) || '').trim();
    if (!sku || sku === 'SKU') {
      curBlock = null;
      continue;
    }
    summary.sheetRowsChecked++;

    if (curDFormula) {
      summary.formulasProtected++;
      curBlock = null;
      continue;
    }

    var compSku = zVincCotizCompact_(sku);
    var hitExact = exactMap[sku];
    var hitComp = (!hitExact && compSku) ? compactMap[compSku] : null;
    var bestDriveHit = hitExact || hitComp || null;

    var newUrl = '';
    var newFileId = '';
    var sourceTag = '';

    if (curD) {
      var curFid = zVincCotizExtractFileId_(curD);
      var replaceReason = '';
      if (bestDriveHit && curFid && bestDriveHit.id !== curFid && !zVincCotizIsForbiddenId_(curFid)) {
        var curIndexed = byId[curFid];
        if (curIndexed && bestDriveHit.updatedMs > curIndexed.updatedMs) {
          replaceReason = 'DRIVE_NEWER';
        } else if (!curIndexed && deadCheckSet[i]) {
          summary.deadLinksChecked++;
          var isDead = false;
          try {
            var oldFile = DriveApp.getFileById(curFid);
            if (oldFile.isTrashed && oldFile.isTrashed()) isDead = true;
          } catch (eOld) {
            isDead = true;
          }
          if (isDead) {
            replaceReason = 'REPLACED_DEAD';
          }
        }
      }
      if (!replaceReason || !bestDriveHit) {
        summary.alreadyFilledKept++;
        curBlock = null;
        continue;
      }
      newFileId = bestDriveHit.id;
      newUrl = 'https://drive.google.com/file/d/' + bestDriveHit.id + '/view?usp=sharing';
      sourceTag = replaceReason;
      if (replaceReason === 'DRIVE_NEWER') summary.updatedFromNewer++;
      else summary.replacedDead++;
    } else if (hitExact) {
      newFileId = hitExact.id;
      newUrl = 'https://drive.google.com/file/d/' + hitExact.id + '/view?usp=sharing';
      sourceTag = 'DRIVE_EXACT';
      summary.filledFromDriveExact++;
    } else if (hitComp) {
      newFileId = hitComp.id;
      newUrl = 'https://drive.google.com/file/d/' + hitComp.id + '/view?usp=sharing';
      sourceTag = 'DRIVE_COMPACT';
      summary.filledFromDriveCompact++;
    } else if (/^https?:\/\//i.test(curE) && zVincCotizExtractFileId_(curE)) {
      newFileId = zVincCotizExtractFileId_(curE);
      newUrl = curE;
      sourceTag = 'COL_E';
      summary.filledFromColEFallback++;
    } else {
      summary.stillEmpty++;
      curBlock = null;
      continue;
    }

    if (newFileId && !zVincCotizIsForbiddenId_(newFileId)) {
      newlyLinkedIds[newFileId] = true;
    }

    if (summary.sampleChanges.length < 12) {
      summary.sampleChanges.push({ row: rowNum, sku: sku, source: sourceTag, url: newUrl });
    }
    if (!curBlock || curBlock.endRow + 1 !== rowNum) {
      curBlock = { startRow: rowNum, endRow: rowNum, values: [[newUrl]] };
      writeBlocks.push(curBlock);
    } else {
      curBlock.endRow = rowNum;
      curBlock.values.push([newUrl]);
    }
    summary.cellsWritten++;
  }

  if (!dryRun && writeBlocks.length > 0) {
    for (var b = 0; b < writeBlocks.length; b++) {
      var blk = writeBlocks[b];
      sh1.getRange(blk.startRow, 4, blk.values.length, 1).setValues(blk.values);
    }
    SpreadsheetApp.flush();
    // Abrir permisos públicos solo en los archivos recién vinculados (tope 120 por corrida para rapidez; Proyecto B bloqueado)
    var newIdsList = Object.keys(newlyLinkedIds);
    var aclOpened = 0;
    var aclCap = Math.min(newIdsList.length, 120);
    for (var ni = 0; ni < aclCap; ni++) {
      var nfid = newIdsList[ni];
      try {
        var nf = DriveApp.getFileById(nfid);
        if (typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(nf)) continue;
        var nacc = nf.getSharingAccess && nf.getSharingAccess();
        if (nacc !== DriveApp.Access.ANYONE_WITH_LINK && nacc !== DriveApp.Access.ANYONE) {
          nf.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          aclOpened++;
        }
      } catch (eAcl) {}
    }
    summary.newPublicAclOpened = aclOpened;
    if (typeof invalidateLoadedFileNamesCache_ === 'function') {
      try { invalidateLoadedFileNamesCache_(); } catch (eInv) {}
    }
    if (typeof bumpFotosInboxRev_ === 'function') {
      try { bumpFotosInboxRev_({ skipRemoteMcpRefresh: true }); } catch (eRev) {}
    }
    if (typeof notifyMcpCatalogRefresh_ === 'function') {
      try { summary.mcpRefresh = notifyMcpCatalogRefresh_({ force: true }); } catch (eMcp) {}
    }
  }

  summary.elapsedSec = Math.round((Date.now() - startedMs) / 100) / 10;
  return summary;
}

function vincularFotosCotizaciponDryRun() {
  var res = vincularFotosDesdeCotizacipon_({ dryRun: true });
  Logger.log(JSON.stringify(res, null, 2));
  return res;
}

function vincularFotosCotizaciponAplicar() {
  var res = vincularFotosDesdeCotizacipon_({ dryRun: false });
  Logger.log(JSON.stringify(res, null, 2));
  return res;
}

function autoSincronizarFotosNuevasCotizacipon() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, skipped: 'locked' };
  }
  try {
    var res = vincularFotosDesdeCotizacipon_({ dryRun: false });
    Logger.log('AUTO_VINC_COTIZ: ' + JSON.stringify(res));
    return res;
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}

function instalarTriggerAutoVincularCotizacipon() {
  var handler = 'autoSincronizarFotosNuevasCotizacipon';
  var existing = ScriptApp.getProjectTriggers();
  var removed = 0;
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(existing[i]);
      removed++;
    }
  }
  ScriptApp.newTrigger(handler)
    .timeBased()
    .everyMinutes(15)
    .create();
  var initial = autoSincronizarFotosNuevasCotizacipon();
  var out = { ok: true, trigger: handler, schedule: 'everyMinutes(15)', removedOld: removed, initialRun: initial };
  Logger.log('AUTO_VINC_TRIGGER_INSTALLED: ' + JSON.stringify(out));
  return out;
}

function abrirPermisosFotosHoja1Lote() {
  var cfg = zVincCotizCfg_();
  var startedMs = Date.now();
  var timeBudgetMs = 240000;
  var maxFiles = 450;
  var props = PropertiesService.getScriptProperties();
  var startIdx = Math.max(0, parseInt(props.getProperty(cfg.CURSOR_PROP_KEY) || '0', 10) || 0);

  var ss = (typeof getSpreadsheet_ === 'function')
    ? getSpreadsheet_()
    : SpreadsheetApp.openById((typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SHEET_ID) ? CONFIG.SHEET_ID : '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8');
  var sh1 = ss.getSheetByName(cfg.SHEET_NAME_1);
  if (!sh1 || sh1.getLastRow() < 2) return { ok: true, checked: 0, remaining: 0 };

  var colD = sh1.getRange(2, 4, sh1.getLastRow() - 1, 1).getDisplayValues();
  var seen = {};
  var ids = [];
  for (var i = 0; i < colD.length; i++) {
    var fid = zVincCotizExtractFileId_(colD[i][0]);
    if (fid && !seen[fid] && !zVincCotizIsForbiddenId_(fid)) {
      seen[fid] = true;
      ids.push(fid);
    }
  }

  if (startIdx >= ids.length) startIdx = 0;
  var endIdx = Math.min(ids.length, startIdx + maxFiles);
  var checked = 0;
  var fixed = 0;
  var alreadyPublic = 0;
  var errors = [];
  var idx = startIdx;

  for (; idx < endIdx; idx++) {
    if ((Date.now() - startedMs) >= timeBudgetMs) break;
    var id = ids[idx];
    checked++;
    try {
      var file = DriveApp.getFileById(id);
      if (typeof isFileInForbiddenProjectBFolder_ === 'function' && isFileInForbiddenProjectBFolder_(file)) continue;
      var acc = file.getSharingAccess && file.getSharingAccess();
      if (acc === DriveApp.Access.ANYONE_WITH_LINK || acc === DriveApp.Access.ANYONE) {
        alreadyPublic++;
      } else {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        fixed++;
      }
    } catch (eFile) {
      if (errors.length < 25) errors.push(id + ': ' + (eFile && eFile.message ? eFile.message : String(eFile)));
    }
  }

  var remaining = Math.max(0, ids.length - idx);
  props.setProperty(cfg.CURSOR_PROP_KEY, remaining > 0 ? String(idx) : '0');

  var out = {
    ok: true,
    totalUniqueIds: ids.length,
    startIdx: startIdx,
    checked: checked,
    alreadyPublic: alreadyPublic,
    fixed: fixed,
    remaining: remaining,
    errors: errors,
    elapsedSec: Math.round((Date.now() - startedMs) / 100) / 10
  };
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

function reiniciarCursorPermisosFotosCotizacipon() {
  PropertiesService.getScriptProperties().setProperty(zVincCotizCfg_().CURSOR_PROP_KEY, '0');
  Logger.log('Cursor reiniciado a 0.');
}
