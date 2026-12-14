import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMockGasEnvironment } from './gas_mock_env.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const CREATA_GS = path.join(REPO_ROOT, 'AppsScript_Creata_Drive_Sheets.gs');
const PARCHE_GS = path.join(REPO_ROOT, 'AppsScript_Parche_Fotos_V2.gs');

const IDS = {
  SHEET_CONTROL: '1xewqWPOlR5LMEFQXq1KsqvObg9PPlTkRGqfZ_4Iiv-8',
  PARENT_FOTOS: '1MJ90Y9Jsjd5jezwLnSUekuR15rcWFYxi',
  SUBIR_PREN: '11_rR-qhgM02Sfx9zw7uHU5AwXvTpKD4p',
  SUBIR_PROPT: '1Xc-gaDUJHNSd_XSTob3b39CNYoC9UreX',
  CATEGORIAS_ROOT: '1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN',
  FOTOS_COMEDORES: '1iaZaA1TXcGVL9WABWi656Xouzviiog6K',
  EXTERNAL_GIF: '17qvvHEJ2iTC6DGVMaM20J-rk0Z-f1rCO'
};

const KEVIN_AUTH = {
  advisorEmail: 'kevin.reyna@grupoanipa.com',
  accessKey: 'KEVIN2026'
};

function setupVideoGasEnv(scriptPaths = [CREATA_GS]) {
  const env = createMockGasEnvironment({
    activeSpreadsheetId: IDS.SHEET_CONTROL
  });

  env.makeFolder(IDS.PARENT_FOTOS, 'Fotos de del proyeto');
  env.makeFolder(IDS.SUBIR_PREN, 'SUBIR PREN', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.SUBIR_PROPT, 'SUBIR PROPT', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.CATEGORIAS_ROOT, 'CATEGORIAS MUEBLES Y ACCESORIOS', { parentId: IDS.PARENT_FOTOS });
  env.makeFolder(IDS.FOTOS_COMEDORES, 'FOTOS COMEDORES', { parentId: IDS.CATEGORIAS_ROOT });
  env.makeFolder(IDS.EXTERNAL_GIF, 'GIF');

  env.makeFile('19pjwxVdijGJvWjdmFRrCDuIWhPN43oHB', 'Generated video 1.mp4', {
    parentId: IDS.EXTERNAL_GIF,
    mimeType: 'video/mp4'
  });
  env.makeFile('file_propt_video_999', 'secreto.mp4', {
    parentId: IDS.SUBIR_PROPT,
    mimeType: 'video/mp4'
  });

  env.makeSpreadsheet(IDS.SHEET_CONTROL, 'Control de Productos', {
    '1': [
      ['SKU', 'NOMBRE', 'FOTO APP', 'LINK FOTO APP', 'A COLOCAR', 'FOTO'],
      ['', '=ARRAYFORMULA()', '=MAP()', '', '=ARRAYFORMULA()', '=MAP()'],
      ['BUF-BEJUCO-01', 'BUFETERA BEJUCO NUEZ', '', '', '', '']
    ],
    'INVENTARIO_EN_VIVO': [
      ['CREATA'],
      ['SKU', 'NOMBRE', 'CAT', 'TIPO', 'DESC', 'FOTO'],
      ['BUF-BEJUCO-01', 'BUFETERA BEJUCO NUEZ', 'COMEDORES', 'BUFETERA', '', '']
    ],
    'CUENTAS ADMINISTRATIVAS': [
      [''],
      ['', 'ADMINISTRACIÓN GENERAL', 'Nombre', 'Puesto', 'Correo', 'Contraseña Temporal', 'Contraseña', '', 'Descuento'],
      ['', 'ADMINISTRACIÓN GENERAL', 'Kevin Reyna', 'ADMINISTRADOR', 'kevin.reyna@grupoanipa.com', '', 'KEVIN2026', '', '15%']
    ],
    HISTORIAL: [['CENTRO DE ANALISIS'], ['KPI'], ['KPI'], ['KPI']]
  });

  for (const sp of scriptPaths) {
    env.loadScript(sp);
  }
  return env;
}

function callPost(env, payload) {
  const out = env.context.doPost({
    postData: { contents: JSON.stringify(payload) },
    parameter: {}
  });
  return JSON.parse(out.getContent());
}

for (const [label, scripts] of [
  ['Creata', [CREATA_GS]],
  ['Creata + Parche', [CREATA_GS, PARCHE_GS]]
]) {
  test(`Product video backend (${label}): links Drive video, uploads MP4 into VIDEOS PRODUCTOS, rejects Project B, and deletes cleanly`, () => {
    const env = setupVideoGasEnv(scripts);

    // 1) Link an existing Drive video
    const linkRes = callPost(env, {
      ...KEVIN_AUTH,
      action: 'fotos_save_product_video',
      sku: 'BUF-BEJUCO-01',
      productName: 'BUFETERA BEJUCO NUEZ',
      videoUrl: 'https://drive.google.com/file/d/19pjwxVdijGJvWjdmFRrCDuIWhPN43oHB/view?usp=drivesdk'
    });
    assert.equal(linkRes.ok, true, `Expected link save ok: ${JSON.stringify(linkRes)}`);
    assert.equal(linkRes.overrideKey, 'VVID:BUF-BEJUCO-01');
    assert.equal(linkRes.fileId, '19pjwxVdijGJvWjdmFRrCDuIWhPN43oHB');
    assert.match(linkRes.videoUrl, /drive\.google\.com\/file\/d\/19pjwxVdijGJvWjdmFRrCDuIWhPN43oHB\/view/);

    const authToken = linkRes.renewedAuthToken;
    assert.ok(authToken, 'Expected minted renewedAuthToken');

    const ovMapAfterLink = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'inv_product_overrides_get'
    });
    assert.equal(ovMapAfterLink.ok, true);
    assert.equal(ovMapAfterLink.overrides['VVID:BUF-BEJUCO-01']?.status, 'VISIBLE');
    assert.equal(ovMapAfterLink.overrides['VVID:BUF-BEJUCO-01']?.note, linkRes.videoUrl);

    // 2) Reject forbidden Project B Drive file
    const forbiddenRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'fotos_save_product_video',
      sku: 'BUF-BEJUCO-01',
      videoUrl: 'https://drive.google.com/file/d/file_propt_video_999/view'
    });
    assert.equal(forbiddenRes.ok, false);
    assert.equal(forbiddenRes.forbiddenFolder, true);

    // 3) Upload direct MP4 file into Project A / VIDEOS PRODUCTOS
    const fakeMp4Base64 = Buffer.from('00000018667479706d703432', 'hex').toString('base64');
    const upRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'fotos_save_product_video',
      sku: 'BUF-BEJUCO-01',
      productName: 'BUFETERA BEJUCO NUEZ',
      fileName: 'bufetera_360.mp4',
      dataUrl: 'data:video/mp4;base64,' + fakeMp4Base64
    });
    assert.equal(upRes.ok, true, `Expected MP4 upload ok: ${JSON.stringify(upRes)}`);
    assert.ok(upRes.fileId, 'Expected created Drive fileId');
    assert.equal(upRes.fileName, 'bufetera_360.mp4');

    // Verify file landed inside VIDEOS PRODUCTOS under CATEGORIAS_ROOT (Project A)
    const rootFolder = env.foldersById.get(IDS.CATEGORIAS_ROOT);
    assert.ok(rootFolder, 'CATEGORIAS_ROOT exists');
    const vidFolder = Array.from(env.foldersById.values()).find(
      (f) => f.getName() === 'VIDEOS PRODUCTOS' && f._state.parentIds.has(IDS.CATEGORIAS_ROOT)
    );
    assert.ok(vidFolder, 'VIDEOS PRODUCTOS folder must be created inside CATEGORIAS_ROOT');
    const uploadedFile = env.filesById.get(upRes.fileId);
    assert.ok(uploadedFile && uploadedFile._state.parentIds.has(vidFolder.getId()), 'Uploaded MP4 must live in VIDEOS PRODUCTOS');

    // 4) Upload diverse video formats (.mkv, .avi, .3gp, .wmv with octet-stream, .mov with empty MIME) and reject non-video (.pdf)
    const sampleCases = [
      { fileName: 'clip.mkv', dataUrl: 'data:video/x-matroska;base64,' + fakeMp4Base64, wantMime: 'video/x-matroska' },
      { fileName: 'clip.avi', dataUrl: 'data:video/x-msvideo;base64,' + fakeMp4Base64, wantMime: 'video/x-msvideo' },
      { fileName: 'clip.3gp', dataUrl: 'data:video/3gpp;base64,' + fakeMp4Base64, wantMime: 'video/3gpp' },
      { fileName: 'clip.wmv', dataUrl: 'data:application/octet-stream;base64,' + fakeMp4Base64, wantMime: 'video/x-ms-wmv' },
      { fileName: 'iphone_clip.mov', dataUrl: 'data:;base64,' + fakeMp4Base64, wantMime: 'video/quicktime' }
    ];
    for (const tc of sampleCases) {
      const r = callPost(env, {
        ...KEVIN_AUTH,
        authToken,
        action: 'fotos_save_product_video',
        sku: 'BUF-BEJUCO-01',
        productName: 'BUFETERA BEJUCO NUEZ',
        fileName: tc.fileName,
        dataUrl: tc.dataUrl
      });
      assert.equal(r.ok, true, `Expected ${tc.fileName} upload ok: ${JSON.stringify(r)}`);
      assert.equal(r.fileName, tc.fileName);
      const savedFile = env.filesById.get(r.fileId);
      assert.ok(savedFile, `Expected Drive file for ${tc.fileName}`);
      assert.equal(savedFile.getMimeType(), tc.wantMime);
    }

    const badRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'fotos_save_product_video',
      sku: 'BUF-BEJUCO-01',
      fileName: 'manual.pdf',
      dataUrl: 'data:application/pdf;base64,' + fakeMp4Base64
    });
    assert.equal(badRes.ok, false, 'Non-video PDF must still be rejected');

    // 5) Delete/unlink video cleanly
    const delRes = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'fotos_save_product_video',
      sku: 'BUF-BEJUCO-01',
      op: 'DELETE'
    });
    assert.equal(delRes.ok, true);
    assert.equal(delRes.deleted, true);

    const ovMapAfterDel = callPost(env, {
      ...KEVIN_AUTH,
      authToken,
      action: 'inv_product_overrides_get'
    });
    assert.equal(ovMapAfterDel.overrides['VVID:BUF-BEJUCO-01']?.status, 'ELIMINADO');
  });
}

test('Frontend wiring: 30% smaller detail-only Play button, muted screen-fit player, photo zoom, and silent anti-download/screenshot guards', () => {
  const invHtml = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
  const invCss = fs.readFileSync(path.join(REPO_ROOT, 'inventario-ui.css'), 'utf8');
  const invJs = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
  const fotosHtml = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos.html'), 'utf8');
  const fotosCss = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-styles.css'), 'utf8');
  const fotosJs = fs.readFileSync(path.join(REPO_ROOT, 'fotos-productos-app.js'), 'utf8');
  const guardJs = fs.readFileSync(path.join(REPO_ROOT, 'creata-guard.js'), 'utf8');
  const electronMain = fs.readFileSync(path.join(REPO_ROOT, 'native-app', 'electron', 'main.js'), 'utf8');
  const androidWf = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'build-creata-app.yml'), 'utf8');

  // inventario.html: detail photo corner wrapper + hidden Play button + clean video modal (NO header/buttons/download link) + buttonless zoomable photo lightbox
  assert.match(invHtml, /class="inv-det-photo-corner-br"/);
  assert.match(invHtml, /id="detPlayVideoBtn"[^>]*class="inv-video-play-btn inv-video-play-btn-det hidden"/);
  assert.match(invHtml, /id="productVideoModal"/);
  assert.doesNotMatch(invHtml, /productVideoModalOpenLink/, 'External Abrir link must be removed from productVideoModal to block downloads');
  assert.doesNotMatch(invHtml, /productVideoModalCaption|inv-video-modal-head/, 'Video modal must not render extra header text or buttons');
  assert.match(invHtml, /id="visualPhotoLightboxStage"/);
  assert.doesNotMatch(invHtml, /stepVisualLightboxZoom|visualPhotoLightboxZoomPct|inv-lightbox-zoom-btn/, 'Photo lightbox must not render -, 100%, + buttons');
  assert.match(invCss, /\.inv-det-photo-corner-br[\s\S]*right:\s*6px;[\s\S]*bottom:\s*6px;/);
  assert.match(invCss, /\.inv-video-play-btn-det\s*\{\s*width:\s*21px;\s*height:\s*21px;/, 'Detail play button must be 30% smaller (21x21px)');
  assert.match(invCss, /\.inv-video-modal-video[\s\S]*object-fit:\s*contain;/, 'Video player must adapt cleanly to screen');
  assert.match(invCss, /\.inv-video-modal-video::-webkit-media-controls/, 'Native webkit media controls must be hidden');

  // inventario-app.js: detail-only play button (no card button), pure CORS native <video> (ZERO Drive /preview iframe, ZERO sound, ZERO controls) + focal-point full-photo zoom + =s0 HD upgrade
  const appCreataJs = fs.readFileSync(path.join(REPO_ROOT, 'app-creata.js'), 'utf8');
  assert.match(appCreataJs, /iframe\.setAttribute\('allow',\s*'autoplay;/, 'Shell iframe must allow autoplay so Android WebView muted videos play automatically');
  assert.match(invJs, /function getProductVideoUrlForSku\(/);
  assert.match(invJs, /function buildThumbVideoPlayBtnHtml\(\)\s*\{[\s\S]*?return '';/);
  assert.match(invJs, /function refreshDetailProductVideoButton\(/);
  assert.match(invJs, /window\.openProductVideoModal\s*=/);
  assert.match(invJs, /drive\.usercontent\.google\.com\/download\?id=.*&export=download&confirm=t/);
  assert.match(invJs, /function fetchProductVideoBlobCached\(/);
  assert.match(invJs, /function getProductPosterUrlForVideo\(/);
  assert.match(invJs, /autoplay muted loop playsinline webkit-playsinline(?:="true")? preload="auto"/);
  assert.match(invJs, /vidEl\.onvolumechange\s*=\s*enforceMuted/);
  assert.match(invJs, /lh3\.googleusercontent\.com\/d\/' \+ encodeURIComponent\(fid\) \+ '=s0'/);
  assert.doesNotMatch(invJs, /inv-video-modal-video[^>]*\bcontrols\b/, 'Video player must NOT show play/controls bar');
  assert.doesNotMatch(invJs, /inv-video-modal-iframe/, 'Google Drive /preview iframe must be removed so Drive UI and audio never appear');
  assert.match(invJs, /function zoomVisualLightboxAroundPoint\(/);
  assert.match(invJs, /window\.resetVisualLightboxZoom\s*=/);
  assert.match(invJs, /id:\s*'product_video_modal'/);
  assert.match(invJs, /act === 'play-product-video'/);

  // fotos-productos.html: upload file input accepts all video/* formats + buttonless zoomable lightbox + clean video modal
  assert.match(fotosHtml, /id="skuVideoBar"/);
  assert.match(fotosHtml, /id="skuVideoFileInput"[^>]*accept="video\/\*[^"]*\.mkv[^"]*\.avi[^"]*\.3gp[^"]*\.wmv/);
  assert.match(fotosHtml, /id="skuVideoLinkInput"/);
  assert.match(fotosHtml, /id="btnRemoveSkuVideo"/);
  assert.match(fotosHtml, /id="fotosVideoModal"/);
  assert.doesNotMatch(fotosHtml, /fotosVideoModalOpenLink/, 'External Abrir link must be removed from fotosVideoModal to block downloads');
  assert.doesNotMatch(fotosHtml, /fotosVideoModalTitle|fotos-video-modal-head/, 'Fotos video modal must not render extra header text or buttons');
  assert.match(fotosHtml, /id="photoLightboxStage"/);
  assert.doesNotMatch(fotosHtml, /stepFotosLightboxZoom|fotosLightboxZoomPct|fotos-lightbox-zoom-bar/, 'Fotos photo lightbox must not render -, 100%, + buttons');
  assert.match(fotosCss, /\.sku-photo-video-play-btn[\s\S]*width:\s*18px;[\s\S]*height:\s*18px;/, 'Fotos play button must be 30% smaller (18x18px)');

  // fotos-productos-app.js: video save/upload/delete + pure CORS native <video> (ZERO Drive iframe) + focal-point full-photo zoom + =s0 HD upgrade + ZERO re-entrant queue deadlock
  assert.match(fotosJs, /function getProductVideoUrlInFotos\(/);
  assert.match(fotosJs, /function isAnyVideoFileInFotos\(/);
  assert.match(fotosJs, /function normalizeVideoDataUrlInFotos\(/);
  assert.match(fotosJs, /function fetchFotosVideoBlobCached\(/);
  assert.match(fotosJs, /window\.uploadSelectedSkuVideoFile\s*=/);
  assert.match(fotosJs, /window\.saveSelectedSkuVideoLink\s*=/);
  assert.match(fotosJs, /window\.removeSelectedSkuVideo\s*=/);
  assert.match(fotosJs, /window\.openProductVideoModalInFotos\s*=/);
  assert.match(fotosJs, /function zoomFotosLightboxAroundPoint\(/);
  assert.match(fotosJs, /lh3\.googleusercontent\.com\/d\/' \+ encodeURIComponent\(safeDriveId\) \+ '=s0'/);
  assert.match(fotosJs, /autoplay muted loop playsinline webkit-playsinline="true" preload="auto"/);
  assert.doesNotMatch(fotosJs, /fotos-video-modal-video[^>]*\bcontrols\b/, 'Fotos video player must NOT show play/controls bar');
  assert.doesNotMatch(fotosJs, /fotos-video-modal-iframe/, 'Google Drive /preview iframe must be removed from Fotos video modal');
  assert.match(fotosJs, /data-fotos-act="play-sku-video"/);
  assert.doesNotMatch(
    fotosJs,
    /enqueueFotosWriteTask\(\s*\(\)\s*=>\s*callWebAppPost\(/,
    'Video/photo actions must NEVER double-wrap callWebAppPost inside enqueueFotosWriteTask (causes infinite FIFO deadlock)'
  );

  // Silent anti-download & anti-screenshot protections across Web (creata-guard.js), Electron, and Android APK
  assert.match(guardJs, /tag === 'VIDEO' \|\| tag === 'IFRAME'/);
  assert.match(guardJs, /function isScreenshotShortcut\(/);
  assert.match(guardJs, /creata-capture-blank/);
  assert.match(guardJs, /@media print\{html,body\{display:none!important/);
  assert.match(electronMain, /win\.setContentProtection\(true\)/);
  assert.match(androidWf, /WindowManager\.LayoutParams\.FLAG_SECURE/);
  assert.match(androidWf, /setMediaPlaybackRequiresUserGesture\(false\)/, 'Android WebView APK must allow muted video autoplay');
  assert.match(invJs, /const isDirectStream = !spec\.fileId;/, 'Direct MP4 streaming URLs must play synchronously on tap without waiting for full Blob download');
  const creataGs = fs.readFileSync(CREATA_GS, 'utf8');
  assert.match(creataGs, /function uploadVideoToGitHubPagesRepo_\(/, 'Apps Script must support automatic upload to creata-videos GitHub Pages repo');
});
