import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const MAIN_GS = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const PARCHE_GS = path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs');

const IDS = {
  SHEET_CONTROL: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8',
  PARENT_FOTOS: '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi',
  SUBIR_PREN: '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p',
  RENDER_PROPT: '1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX',
  FOTOS_NUEVAS_CARGADO: '1rPFbjvovC5fSDPHS29yYpbLwM90c-5L9',
  CATEGORIAS_ROOT: '1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN',
  PA_SALAS: '1xo2z2bIE_HCscBiqFI8Ew-KhQacBElsb',
  PA_SILLONES: '1zqGnweu7T5-9f6dQoVXuT9MZTBPefSNm',
  PA_SOFA_CAMA: '1nU1UgT78XiGo-OLrV4tIrxNKxy9CTd8_',
  PA_MESA_CENTRO: '1-KcgtpX7hVbsxFsejewVY7QT95Jzno_A',
  PA_MESA_LATERAL: '1oRW0Mtpc7tKvDZjfrq4VCwhA332fV1lX',
  PA_COMEDORES: '1iaZaA1TXcGVL9WABWi656Xouzviiog6K',
  PA_RECAMARAS: '1LyU1n-4SsuJTuchYQmGYHRpcdu0gh2i6',
  PA_AUXILIARES: '1peDTq6kj9iPZaxxYUId0Jw-MJmQN4aJ8',
  PA_ACCESORIOS: '13mOw-BpuZSYpD55qPangEEXWuWW-1OL9',
  PA_INTERIOR: '1mo5gn59M0m-psn0f6o9B1OtUHeCpz3S9',
  // Proyecto B (fotos odoo)
  PB_ROOT: '1lfq8VBF1q-Kg9m6_qd2GU5zxwEywYw_B',
  PB_FOTOS_MUEBLES: '10UIhDWLKL0ySmzdcMemA5K5831YozuBa',
  PB_COMEDORES: '1VoSgmvzR0NlUAVCb8ggpfF651EwmmCWU',
  PB_AUXILIARES: '1cfjnmXl7yAtHhb9fHuUx8O6lbSN8bvt3',
  PB_MESA_CENTRO: '1s9LoNLrpvYk9h7xba-0kOkf6LPPiEcsW',
  PB_MESA_LATERAL: '1AW93jhocmw3ZvBioQnTHWzJzzNvVUoHF',
  PB_RECAMARAS: '1rUIaaV2oqVRer7057EjX-KLFzDm3hFLF',
  PB_SALAS: '1djnS7Gh0jm7CjSmnd6Eu-JUGnlIPFwHx',
  PB_SILLONES: '1F6El_dknoBfzhfnIlfXJukF2J1FCSraB',
  PB_SOFA_CAMA: '1Rg3I83w00jRAKrZ4JpwtsIK6Ziceu3qC',
  PB_ACCESORIOS_PARENT: '1z-Ne0hBzXIi1dTfJOxtz1kUUPYQQNpTR',
  PB_ACCESORIOS: '1e8mUJSoaHGvFDTZJemzDOhOdYSRl-v0Q',
  PB_REVISAR: '1x-dyti3xwfJoUZN2eHpqQf-hbvGl_GG6',
  PB_FOTOS_TELAS: '12gsKZVs6rFonOO8CIxokuE73bxhq8tS9',
  PB_TELAS: '1JKJPXcnPFPeoUOo_mBIUyl_KXM0Fn3Ul',
  PB_MADERAS: '1Jq2u1A6-xKi1YigUYSIzLauUww_RJ5Lx'
};

const KEVIN_AUTH = {
  advisorEmail: 'kevin.reyna@grupoanipa.com',
  accessKey: 'KEVIN2026'
};

const SAMPLE_JPEG_DATA_URL = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]).toString('base64');

function setupMirrorEnv({ mode = 'main', scriptProperties = {}, createProjectBFolders = true } = {}) {
  const env = createMockGasEnvironment({
    activeSpreadsheetId: IDS.SHEET_CONTROL,
    scriptProperties
  });

  // Project A folders
  env.makeFolder(IDS.PARENT_FOTOS, 'Fotos de del proyeto');
  env.makeFolder(IDS.SUBIR_PREN, 'SUBIR PREN', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.RENDER_PROPT, 'RENDER', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.FOTOS_NUEVAS_CARGADO, 'FOTOS NUEVAS CARGADO');
  env.makeFolder(IDS.CATEGORIAS_ROOT, 'CATEGORIAS MUEBLES Y ACCESORIOS', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.PA_SALAS, 'FOTOS SALAS', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_SILLONES, 'FOTOS SILLONES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_SOFA_CAMA, 'FOTOS SOFÁ CAMA Y FUTTONES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_MESA_CENTRO, 'FOTOS MESA DE CENTRO', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_MESA_LATERAL, 'FOTOS MESA LATERALES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_COMEDORES, 'FOTOS COMEDORES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_RECAMARAS, 'FOTOS RECAMARAS', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_AUXILIARES, 'FOTOS DE AUXILIARES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_ACCESORIOS, 'FOTOS ACCESORIOS Y ESPEJOS', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.PA_INTERIOR, 'FOTOS INTERIOR', { parentId: IDS.CATEGORIAS_ROOT });

  if (createProjectBFolders) {
    env.makeFolder(IDS.PB_ROOT, 'fotos odoo', { parentId: IDS.PARENT_FOTOS });
    env.makeFolder(IDS.PB_FOTOS_MUEBLES, 'FOTOS MUEBLES', { parentId: IDS.PB_ROOT });
    env.makeFolder(IDS.PB_COMEDORES, 'FOTOS COMEDORES', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_AUXILIARES, 'FOTOS DE AUXILIARES', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_MESA_CENTRO, 'FOTOS MESA DE CENTRO', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_MESA_LATERAL, 'FOTOS MESA LATERALES', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_RECAMARAS, 'FOTOS RECAMARAS', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_SALAS, 'FOTOS SALAS', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_SILLONES, 'FOTOS SILLONES', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_SOFA_CAMA, 'FOTOS SOFÁ CAMA Y FUTTONES', { parentId: IDS.PB_FOTOS_MUEBLES });
    env.makeFolder(IDS.PB_ACCESORIOS_PARENT, 'FOTOS ACCESORIOS Y ESPEJOS', { parentId: IDS.PB_ROOT });
    env.makeFolder(IDS.PB_ACCESORIOS, 'ACESSORIOS', { parentId: IDS.PB_ACCESORIOS_PARENT });
    env.makeFolder(IDS.PB_REVISAR, 'REVISAR', { parentId: IDS.PB_ROOT });
    env.makeFolder(IDS.PB_FOTOS_TELAS, 'FOTOS TELAS', { parentId: IDS.PB_ROOT });
    env.makeFolder(IDS.PB_TELAS, 'TELAS', { parentId: IDS.PB_FOTOS_TELAS });
    env.makeFolder(IDS.PB_MADERAS, 'MADERAS', { parentId: IDS.PB_FOTOS_TELAS });
  }

  env.makeSpreadsheet(IDS.SHEET_CONTROL, 'Control de Productos', {
    '1': [
      ['SKU', 'NOMBRE', 'FOTO APP', 'LINK FOTO APP', 'A COLOCAR', 'FOTO'],
      ['', '=ARRAYFORMULA()', '=MAP()', '', '=ARRAYFORMULA()', '=MAP()'],
      ['SKU-SALA-01', 'SALA MILAN MODULAR NIZA SNOW', '', '', '', ''],
      ['SKU-COM-02', 'MESA DE COMEDOR ALBA PAROTA', '', '', '', ''],
      ['SKU-ESP-03', 'ESPEJO CIRCULAR DORADO', '', '', '', ''],
      ['SKU-MC-04', 'MESA DE CENTRO FIORENZA PAROTA', '', '', '', ''],
      ['SKU-TEL-05', 'TELA HIGH LIVING NATURAL', '', '', '', '']
    ],
    INVENTARIO_EN_VIVO: [
      ['SKU', 'TIPO DE PRODUCTO', 'MODELO', 'NOMBRE', 'VARIANTE', 'FOTO', 'CATEGORIA'],
      ['', '', '', '', '', '=ARRAYFORMULA(IMAGE(...))', ''],
      ['SKU-SALA-01', 'SALA', 'MILAN', 'SALA MILAN MODULAR NIZA SNOW', '', '', 'SALAS & SOFAS'],
      ['SKU-COM-02', 'COMEDOR', 'ALBA', 'MESA DE COMEDOR ALBA PAROTA', '', '', 'COMEDORES'],
      ['SKU-ESP-03', 'ESPEJO', 'DORADO', 'ESPEJO CIRCULAR DORADO', '', '', 'ESPEJOS & ARTE'],
      ['SKU-MC-04', 'MESA DE CENTRO', 'FIORENZA', 'MESA DE CENTRO FIORENZA PAROTA', '', '', 'MESAS DE CENTRO & LATERALES'],
      ['SKU-TEL-05', 'TELA', 'HIGH LIVING', 'TELA HIGH LIVING NATURAL', '', '', 'TELAS']
    ],
    plantilla: [
      ['PLANTILLA DE COTIZACION'],
      ['']
    ],
    COLOCIO: [
      [''],
      ['', 'SUC. COLOCIO', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña', '', 'Descuento'],
      ['', 'COLOCIO', 'Kevin Reyna', 'ADMINISTRADOR', 'kevin.reyna@grupoanipa.com', '', 'KEVIN2026', '', '100%'],
      ['', 'COLOCIO', 'Asesor Prueba', 'ASESOR', 'asesor@creatamuebles.com', '', 'ASESOR2026', '', '24%']
    ],
    HISTORIAL: [['H1'], ['H2'], ['H3'], ['H4']]
  });

  env.loadScript(MAIN_GS);
  if (mode === 'parche') {
    env.loadScript(PARCHE_GS);
  }
  return env;
}

for (const mode of ['main', 'parche']) {
  test(`[${mode}] resolveProjectBMirrorTarget_ classifies all 8 FOTOS MUEBLES subfolders, ACESSORIOS, TELAS, MADERAS, REVISAR, and skips VCOV covers`, () => {
    const env = setupMirrorEnv({ mode });
    const resolve = env.context.resolveProjectBMirrorTarget_;

    const cases = [
      [{ categoria: 'COMEDORES', tipo: 'COMEDOR', nombre: 'MESA DE COMEDOR ALBA PAROTA' }, 'COMEDORES', IDS.PB_COMEDORES],
      [{ categoria: 'BUFETERAS & CREDENZAS', tipo: 'CREDENZA', nombre: 'CREDENZA LUMA BELLOTA' }, 'AUXILIARES', IDS.PB_AUXILIARES],
      [{ categoria: 'MESAS DE CENTRO & LATERALES', tipo: 'MESA DE CENTRO', nombre: 'MESA DE CENTRO FIORENZA PAROTA' }, 'MESA_CENTRO', IDS.PB_MESA_CENTRO],
      [{ categoria: 'MESAS DE CENTRO & LATERALES', tipo: 'MESA LATERAL', nombre: 'MESA LATERAL ROMA NOGAL' }, 'MESA_LATERAL', IDS.PB_MESA_LATERAL],
      [{ categoria: 'RECAMARAS', tipo: 'CAMA', nombre: 'CABECERA KING TULUM' }, 'RECAMARAS', IDS.PB_RECAMARAS],
      [{ categoria: 'SALAS & SOFAS', tipo: 'SALA', nombre: 'SALA MILAN MODULAR NIZA SNOW' }, 'SALAS', IDS.PB_SALAS],
      [{ categoria: 'SILLONES', tipo: 'SILLON', nombre: 'SILLON POLTRONA AMARETO' }, 'SILLONES', IDS.PB_SILLONES],
      [{ categoria: 'SALAS & SOFAS', tipo: 'SOFA CAMA', nombre: 'SOFA CAMA FUTON ASHA' }, 'SOFA_CAMA', IDS.PB_SOFA_CAMA],
      [{ categoria: 'ESPEJOS & ARTE', tipo: 'ESPEJO', nombre: 'ESPEJO CIRCULAR DORADO' }, 'ACCESORIOS', IDS.PB_ACCESORIOS],
      [{ categoria: 'LAMPARAS', tipo: 'LAMPARA', nombre: 'LAMPARA DE BURO ONIX' }, 'ACCESORIOS', IDS.PB_ACCESORIOS],
      [{ categoria: '', tipo: 'LAMPARA', nombre: 'LAMPARA DE MESA ALABASTRO' }, 'ACCESORIOS', IDS.PB_ACCESORIOS],
      [{ categoria: 'MESAS DE SALA', tipo: '', nombre: 'MESA ALBA' }, 'MESA_CENTRO', IDS.PB_MESA_CENTRO],
      [{ categoria: 'MESAS DE SALA', tipo: '', nombre: 'MESA LATERAL ALBA' }, 'MESA_LATERAL', IDS.PB_MESA_LATERAL],
      [{ mirrorType: 'fabric', sku: 'VFAB:NIZA-SNOW', nombre: 'NIZA SNOW' }, 'TELAS', IDS.PB_TELAS],
      [{ categoria: 'TELAS', tipo: 'TELA', nombre: 'HIGH LIVING NATURAL' }, 'TELAS', IDS.PB_TELAS],
      [{ mirrorType: 'wood', sku: 'VWOD:PAROTA-NAT', nombre: 'PAROTA NATURAL' }, 'MADERAS', IDS.PB_MADERAS],
      [{ categoria: 'MADERAS', tipo: 'ACABADO', nombre: 'LACA BLANCA SKANOR' }, 'MADERAS', IDS.PB_MADERAS],
      [{ categoria: '', tipo: '', nombre: 'ARTICULO GENERICO SIN CATEGORIA' }, 'INTERIOR', IDS.PB_REVISAR]
    ];

    for (const [opts, expectedKey, expectedId] of cases) {
      const target = resolve(opts);
      assert.equal(target.skipped, false, `Expected non-skipped target for ${JSON.stringify(opts)}`);
      assert.equal(target.key, expectedKey, `Wrong key for ${JSON.stringify(opts)}`);
      assert.equal(target.id, expectedId, `Wrong folderId for ${JSON.stringify(opts)}`);
    }

    // Cover (VCOV:) must be skipped cleanly
    const coverRes = resolve({ mirrorType: 'cover', sku: 'VCOV:SALA-MILAN', nombre: 'Portada Sala Milan' });
    assert.equal(coverRes.skipped, true);
    assert.equal(coverRes.reason, 'cover_only_project_a');
  });

  test(`[${mode}] End-to-end auto-mirror (makeCopy only) works on assign, direct upload, visual override (fabric/wood/cover), and advisor upload — NEVER on inbox upload`, () => {
    const env = setupMirrorEnv({ mode });

    // 0) Uploading to SUBIR PREN inbox MUST NOT mirror before classification
    const inboxRes = env.context.handleFotosSubirUploadInbox_({
      ...KEVIN_AUTH,
      fileName: 'SALA MILAN SIN CLASIFICAR.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(inboxRes.ok, true);
    const inboxFileId = inboxRes.file && inboxRes.file.id;
    assert.ok(inboxFileId, 'Inbox upload must return file.id');
    assert.equal(env.foldersById.get(IDS.PB_SALAS)._state.fileIds.size, 0, 'Inbox upload must NOT mirror to Project B before classification');

    // 1) handleFotosSubirAssign_ -> moves to Project A FOTOS SALAS AND mirrors copy to Project B FOTOS MUEBLES / FOTOS SALAS
    const assignRes = env.context.handleFotosSubirAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-SALA-01',
      driveFileId: inboxFileId,
      skipListReturn: true
    });
    assert.equal(assignRes.ok, true);
    assert.equal(assignRes.categoryFolderId || assignRes.destFolderId, IDS.PA_SALAS);
    assert.equal(assignRes.projectBMirror.ok, true);
    assert.equal(assignRes.projectBMirror.mirrored, true);
    assert.equal(assignRes.projectBMirror.targetFolderId, IDS.PB_SALAS);
    const paAssignDest = env.foldersById.get(assignRes.destFolderId);
    assert.ok(paAssignDest && paAssignDest._state.fileIds.has(inboxFileId), 'Original file stays in Project A category or model subfolder');
    assert.equal(env.foldersById.get(IDS.PB_SALAS)._state.fileIds.size, 1, 'Project B FOTOS SALAS gets 1 copy');
    assert.notEqual(assignRes.projectBMirror.mirroredFileId, inboxFileId, 'Project B file must be an independent makeCopy');

    // 2) handleFotosDirectUploadAssign_ (accesorio/espejo) -> Project A ACCESORIOS + Project B ACESSORIOS
    const directRes = env.context.handleFotosDirectUploadAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-ESP-03',
      fileName: 'ESPEJO CIRCULAR DORADO.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(directRes.ok, true);
    assert.equal(directRes.categoryFolderId || directRes.destFolderId, IDS.PA_ACCESORIOS);
    assert.equal(directRes.projectBMirror.mirrored, true);
    assert.equal(directRes.projectBMirror.targetFolderId, IDS.PB_ACCESORIOS);
    assert.equal(env.foldersById.get(IDS.PB_ACCESORIOS)._state.fileIds.size, 1);

    // 3) handleFotosUploadVisualOverride_ (VFAB: fabric -> TELAS, VWOD: wood -> MADERAS, VCOV: cover -> skipped)
    const fabRes = env.context.handleFotosUploadVisualOverride_({
      ...KEVIN_AUTH,
      overrideKey: 'VFAB:NIZA-SNOW',
      kind: 'fabric',
      label: 'NIZA SNOW',
      fileName: 'NIZA SNOW.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(fabRes.ok, true);
    assert.equal(fabRes.projectBMirror.mirrored, true);
    assert.equal(fabRes.projectBMirror.targetFolderId, IDS.PB_TELAS);
    assert.equal(env.foldersById.get(IDS.PB_TELAS)._state.fileIds.size, 1);

    const woodRes = env.context.handleFotosUploadVisualOverride_({
      ...KEVIN_AUTH,
      overrideKey: 'VWOD:PAROTA-NAT',
      kind: 'wood',
      label: 'PAROTA NATURAL',
      fileName: 'PAROTA NATURAL.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(woodRes.ok, true);
    assert.equal(woodRes.projectBMirror.mirrored, true);
    assert.equal(woodRes.projectBMirror.targetFolderId, IDS.PB_MADERAS);
    assert.equal(env.foldersById.get(IDS.PB_MADERAS)._state.fileIds.size, 1);

    const coverRes = env.context.handleFotosUploadVisualOverride_({
      ...KEVIN_AUTH,
      overrideKey: 'VCOV:SALA-MILAN',
      kind: 'cover',
      label: 'Portada Sala Milan',
      fileName: 'PORTADA SALA MILAN.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(coverRes.ok, true);
    assert.equal(coverRes.projectBMirror.skipped, true);
    assert.equal(coverRes.projectBMirror.reason, 'cover_only_project_a');

    // 4) handleInvUploadProductPhoto_ (advisor upload -> RENDER + Project A COMEDORES + Project B FOTOS COMEDORES)
    const invRes = env.context.handleInvUploadProductPhoto_({
      advisorEmail: 'asesor@creatamuebles.com',
      accessKey: 'ASESOR2026',
      sku: 'SKU-COM-02',
      productName: 'MESA DE COMEDOR ALBA PAROTA',
      categoria: 'COMEDORES',
      tipo: 'COMEDOR',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(invRes.ok, true);
    assert.equal(invRes.categoryFolderId, IDS.PA_COMEDORES);
    assert.equal(invRes.projectBMirror.mirrored, true);
    assert.equal(invRes.projectBMirror.targetFolderId, IDS.PB_COMEDORES);
    assert.equal(env.foldersById.get(IDS.RENDER_PROPT)._state.fileIds.size, 1, 'Advisor upload stays additive in RENDER');
    assert.equal(env.foldersById.get(IDS.PB_COMEDORES)._state.fileIds.size, 1);
  });

  test(`[${mode}] Deduplication by filename, kill-switch (ENABLE_PROJECT_B_MIRROR_V1=false), and fail-safe resilience`, () => {
    // A) Deduplication by filename (case-insensitive)
    const env = setupMirrorEnv({ mode });
    env.makeFile('existing_pb_mc', 'MESA DE CENTRO FIORENZA.jpg', { parentId: IDS.PB_MESA_CENTRO });

    const dupUpload = env.context.handleFotosDirectUploadAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-MC-04',
      fileName: 'MESA DE CENTRO FIORENZA.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(dupUpload.ok, true, 'Primary upload in Project A still succeeds');
    assert.equal(dupUpload.projectBMirror.mirrored, false);
    assert.equal(dupUpload.projectBMirror.duplicate, true);
    assert.equal(dupUpload.projectBMirror.reason, 'duplicate_name_in_target');
    assert.equal(env.foldersById.get(IDS.PB_MESA_CENTRO)._state.fileIds.size, 1, 'No duplicate copy created in Project B');

    // B) Kill-switch ENABLE_PROJECT_B_MIRROR_V1 = 'false'
    const envDisabled = setupMirrorEnv({ mode, scriptProperties: { ENABLE_PROJECT_B_MIRROR_V1: 'false' } });
    const offRes = envDisabled.context.handleFotosDirectUploadAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-MC-04',
      fileName: 'FIORENZA NUEVA.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(offRes.ok, true);
    assert.equal(offRes.projectBMirror.mirrored, false);
    assert.equal(offRes.projectBMirror.skipped, true);
    assert.equal(offRes.projectBMirror.reason, 'disabled_by_property');
    assert.equal(envDisabled.foldersById.get(IDS.PB_MESA_CENTRO)._state.fileIds.size, 0);

    // C) Fail-safe: missing Project B folders MUST NEVER fail primary Project A upload/assign
    const envNoPB = setupMirrorEnv({ mode, createProjectBFolders: false });
    const safeRes = envNoPB.context.handleFotosDirectUploadAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-MC-04',
      fileName: 'FIORENZA RESILIENTE.jpg',
      dataUrl: SAMPLE_JPEG_DATA_URL
    });
    assert.equal(safeRes.ok, true, 'Primary Project A upload must succeed even if Project B folder is inaccessible');
    assert.equal(safeRes.categoryFolderId || safeRes.destFolderId, IDS.PA_MESA_CENTRO);
    assert.equal(safeRes.projectBMirror.ok, false);
    assert.equal(safeRes.projectBMirror.mirrored, false);
    assert.equal(safeRes.projectBMirror.reason, 'mirror_error');
  });

  test(`[${mode}] Anti-destructive protection ([BLOQUEADO-12]): ALL Project B mirror folders remain strictly forbidden for delete/archive/move/source`, () => {
    const env = setupMirrorEnv({ mode });
    const pbIds = [
      IDS.PB_COMEDORES,
      IDS.PB_AUXILIARES,
      IDS.PB_MESA_CENTRO,
      IDS.PB_MESA_LATERAL,
      IDS.PB_RECAMARAS,
      IDS.PB_SALAS,
      IDS.PB_SILLONES,
      IDS.PB_SOFA_CAMA,
      IDS.PB_ACCESORIOS,
      IDS.PB_REVISAR,
      IDS.PB_TELAS,
      IDS.PB_MADERAS,
      IDS.RENDER_PROPT
    ];

    for (const fid of pbIds) {
      assert.equal(env.context.isForbiddenProjectBFolderId_(fid), true, `Folder ${fid} must stay blocked in isForbiddenProjectBFolderId_`);
    }

    const pbFile = env.makeFile('pb_protected_sala', 'SALA PROTEGIDA ODOO.jpg', { parentId: IDS.PB_SALAS });
    const pbTela = env.makeFile('pb_protected_tela', 'TELA PROTEGIDA.jpg', { parentId: IDS.PB_TELAS });

    // Delete blocked
    const delRes = env.context.handleFotosDelete_({ ...KEVIN_AUTH, driveFileId: pbFile.getId(), source: 'INBOX', skipListReturn: true });
    assert.equal(delRes.ok, false);
    assert.equal(delRes.forbiddenFolder, true);
    assert.equal(pbFile.isTrashed(), false);

    // Archive / return_to_inbox blocked
    for (const actionType of ['delete', 'archive', 'return_to_inbox']) {
      const actRes = env.context.handleFotosPhotoAction_({
        ...KEVIN_AUTH,
        driveFileId: pbTela.getId(),
        actionType
      });
      assert.equal(actRes.ok, false, `handleFotosPhotoAction_(${actionType}) must reject Project B file`);
      assert.equal(pbTela.isTrashed(), false);
      assert.ok(env.foldersById.get(IDS.PB_TELAS)._state.fileIds.has(pbTela.getId()));
    }

    // Assign from Project B or targeting Project B directly is rejected
    const assignSrcBlocked = env.context.handleFotosSubirAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-SALA-01',
      driveFileId: pbFile.getId(),
      skipListReturn: true
    });
    assert.equal(assignSrcBlocked.ok, false);
    assert.equal(assignSrcBlocked.forbiddenFolder, true);

    env.makeFile('pren_valid_01', 'VALIDA.jpg', { parentId: IDS.SUBIR_PREN });
    const assignTargetBlocked = env.context.handleFotosSubirAssign_({
      ...KEVIN_AUTH,
      sku: 'SKU-SALA-01',
      driveFileId: 'pren_valid_01',
      targetFolderId: IDS.PB_SALAS,
      forceTargetFolderId: true,
      skipListReturn: true
    });
    assert.equal(assignTargetBlocked.ok, false);
    assert.equal(assignTargetBlocked.forbiddenFolder, true);
  });
}
