import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(process.cwd());
const GAS_CODE = fs.readFileSync(path.join(ROOT, 'AppsScript_Creata_Drive_Sheets.gs'), 'utf8');
const FOTOS_HTML = fs.readFileSync(path.join(ROOT, 'fotos-productos.html'), 'utf8');
const FOTOS_JS = fs.readFileSync(path.join(ROOT, 'fotos-productos-app.js'), 'utf8');
const INV_HTML = fs.readFileSync(path.join(ROOT, 'inventario.html'), 'utf8');
const INV_JS = fs.readFileSync(path.join(ROOT, 'inventario-app.js'), 'utf8');

function createMockDriveEnv() {
    const foldersById = new Map();
    const filesById = new Map();
    let seq = 1;

    function makeIter(list) {
        let i = 0;
        return {
            hasNext: () => i < list.length,
            next: () => list[i++]
        };
    }

    function makeFolder(id, name, parent = null) {
        const subFolders = [];
        const files = [];
        const parents = parent ? [parent] : [];
        const fld = {
            _id: id,
            _name: name,
            _trashed: false,
            _subFolders: subFolders,
            _files: files,
            _parents: parents,
            getId: () => id,
            getName: () => name,
            isTrashed: () => fld._trashed,
            getParents: () => makeIter(parents),
            getFolders: () => makeIter(subFolders.filter((f) => !f.isTrashed())),
            getFoldersByName: (n) => makeIter(subFolders.filter((f) => !f.isTrashed() && f.getName() === n)),
            getFiles: () => makeIter(files.filter((f) => !f.isTrashed())),
            createFolder: (subName) => {
                const subId = '1subModelFld_' + String(seq++).padStart(12, '0');
                const sub = makeFolder(subId, subName, fld);
                subFolders.push(sub);
                return sub;
            },
            createFile: (blob) => {
                const fileId = '1viewFileId__' + String(seq++).padStart(12, '0');
                const fileName = (blob && blob.name) || 'vista.jpg';
                const f = makeFile(fileId, fileName, fld);
                files.push(f);
                return f;
            },
            setSharing: () => {}
        };
        foldersById.set(id, fld);
        return fld;
    }

    function makeFile(id, name, parentFolder) {
        const parents = parentFolder ? [parentFolder] : [];
        const f = {
            _id: id,
            _name: name,
            _trashed: false,
            _desc: '',
            getId: () => id,
            getName: () => name,
            getMimeType: () => 'image/jpeg',
            getSize: () => 2048,
            getLastUpdated: () => new Date('2026-12-18T12:00:00Z'),
            isTrashed: () => f._trashed,
            setTrashed: (v) => { f._trashed = !!v; },
            setDescription: (d) => { f._desc = String(d || ''); },
            getParents: () => makeIter(parents),
            setSharing: () => {},
            moveTo: (dest) => {
                parents.length = 0;
                parents.push(dest);
                dest._files.push(f);
            },
            makeCopy: (newName, dest) => {
                const cid = '1copyFileId__' + String(seq++).padStart(12, '0');
                const c = makeFile(cid, newName || name, dest);
                dest._files.push(c);
                return c;
            }
        };
        filesById.set(id, f);
        return f;
    }

    const salasId = '1xo2z2bIE_HCscBiqFI8Ew-KhQacBElsb';
    const salasFolder = makeFolder(salasId, 'FOTOS SALAS');
    const rootCatFolder = makeFolder('1KZh-AzOejRbz9TdHYF52yaiuejPtT-sN', 'CATEGORIAS MUEBLES Y ACCESORIOS');
    const nuevasFolder = makeFolder('1m54n25L99m62k681mF_62p7f5g9h1j2k', 'FOTOS NUEVAS CARGADO');
    const projectBFolder = makeFolder('1lfq8VBF1q-Kg9m6_qd2GU5zxwEywYw_B', 'fotos odoo');

    return {
        foldersById,
        filesById,
        salasFolder,
        rootCatFolder,
        nuevasFolder,
        projectBFolder,
        makeFolder,
        makeFile,
        DriveApp: {
            Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
            Permission: { VIEW: 'VIEW' },
            getFolderById: (id) => {
                if (!foldersById.has(id)) throw new Error('Folder not found: ' + id);
                return foldersById.get(id);
            },
            getFileById: (id) => {
                if (!filesById.has(id)) throw new Error('File not found: ' + id);
                return filesById.get(id);
            }
        }
    };
}

function createGasContext(driveEnv, opts = {}) {
    const cacheMap = new Map();
    const propsMap = new Map();
    const sheet1Rows = [
        ['SKU', 'NOMBRE', '', 'LINK'],
        ['', '=FORMULA()', '', ''],
        ['SALA-001', 'SALA AMALFI 3P', '', 'https://drive.google.com/file/d/1primaryPhotoId0000000001/view?usp=sharing']
    ];
    const invRows = [
        ['SKU', 'TIPO', 'MODELO', 'NOMBRE', 'V', 'F', 'CATEGORIA'],
        ['', '', '', '', '', '', ''],
        ['SALA-001', 'SALA', 'AMALFI', 'SALA AMALFI 3P', '', '', 'SALAS']
    ];
    const overrideRows = [
        ['SKU', 'ESTADO', 'NOMBRE_EDITADO', 'CATEGORIA_EDITADA', 'PRECIO_EDITADO', 'NOTA', 'ACTUALIZADO_POR', 'FECHA']
    ];

    function makeSheet(rowsRef) {
        return {
            _rows: rowsRef,
            getLastRow: () => rowsRef.length,
            getMaxRows: () => Math.max(rowsRef.length + 5, 20),
            insertRowAfter: () => {},
            hideSheet: () => {},
            getRange: (r, c, nr = 1, nc = 1) => ({
                getValues: () => {
                    const out = [];
                    for (let i = 0; i < nr; i++) {
                        const row = rowsRef[r - 1 + i] || [];
                        const slice = [];
                        for (let j = 0; j < nc; j++) slice.push(row[c - 1 + j] ?? '');
                        out.push(slice);
                    }
                    return out;
                },
                getDisplayValues: () => {
                    const out = [];
                    for (let i = 0; i < nr; i++) {
                        const row = rowsRef[r - 1 + i] || [];
                        const slice = [];
                        for (let j = 0; j < nc; j++) slice.push(String(row[c - 1 + j] ?? ''));
                        out.push(slice);
                    }
                    return out;
                },
                setValue: (v) => {
                    while (rowsRef.length < r) rowsRef.push([]);
                    rowsRef[r - 1][c - 1] = v;
                },
                setValues: (mat) => {
                    for (let i = 0; i < mat.length; i++) {
                        while (rowsRef.length < r + i) rowsRef.push([]);
                        for (let j = 0; j < mat[i].length; j++) {
                            rowsRef[r - 1 + i][c - 1 + j] = mat[i][j];
                        }
                    }
                },
                setNumberFormat: () => {}
            })
        };
    }

    const sh1 = makeSheet(sheet1Rows);
    const shInv = makeSheet(invRows);
    const shOv = makeSheet(overrideRows);

    const ss = {
        getSheetByName: (name) => {
            if (name === '1') return sh1;
            if (name === 'INVENTARIO_EN_VIVO') return shInv;
            if (name === '_INV_PRODUCT_OVERRIDES') return shOv;
            return null;
        },
        insertSheet: () => shOv
    };

    let lockBusy = !!opts.lockBusy;
    const ctx = {
        console,
        Date,
        Math,
        JSON,
        RegExp,
        Array,
        Object,
        String,
        Number,
        Boolean,
        Error,
        Set,
        Map,
        isFinite,
        parseInt,
        encodeURIComponent,
        DriveApp: driveEnv.DriveApp,
        SpreadsheetApp: { flush: () => {} },
        CacheService: {
            getScriptCache: () => ({
                get: (k) => cacheMap.get(k) || null,
                put: (k, v) => cacheMap.set(k, String(v)),
                remove: (k) => cacheMap.delete(k)
            })
        },
        PropertiesService: {
            getScriptProperties: () => ({
                getProperty: (k) => propsMap.get(k) || null,
                setProperty: (k, v) => propsMap.set(k, String(v))
            })
        },
        LockService: {
            getScriptLock: () => ({
                tryLock: () => !lockBusy,
                releaseLock: () => {}
            })
        },
        Session: {
            getScriptTimeZone: () => 'America/Cancun'
        },
        Utilities: {
            base64Decode: (s) => Buffer.from(s, 'base64'),
            newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
            formatDate: () => '2026-12-18 18:00:00'
        },
        setLockBusy: (v) => { lockBusy = !!v; }
    };

    vm.createContext(ctx);
    vm.runInContext(GAS_CODE, ctx, { filename: 'AppsScript_Creata_Drive_Sheets.gs' });

    ctx.getSpreadsheet_ = () => ss;
    ctx.verifyExclusiveKevinOwner_ = () => ({
        ok: true,
        advisor: {
            correo: 'kevin.reyna@grupoanipa.com',
            nombre: 'Kevin Reyna',
            isAdmin: true,
            adminPermissions: { gestionProductos: true }
        }
    });
    ctx.ensureProjectAPublicFolders_ = () => ({ ok: true });
    ctx.registrarEventoHistorial_ = () => {};
    ctx.mirrorFileToProjectBOdoo_ = () => ({ ok: true, mirrored: false });

    return { ctx, sheet1Rows, overrideRows, cacheMap };
}

test('Ronda 12: normalizeDriveModelFolderName_ limpia nombres válidos y rechaza genéricos', () => {
    const driveEnv = createMockDriveEnv();
    const { ctx } = createGasContext(driveEnv);

    assert.equal(ctx.normalizeDriveModelFolderName_('Amalfi / Mod: 2026'), 'AMALFI MOD 2026');
    assert.equal(ctx.normalizeDriveModelFolderName_('  milan  '), 'MILAN');
    assert.equal(ctx.normalizeDriveModelFolderName_('ESTANDAR'), '');
    assert.equal(ctx.normalizeDriveModelFolderName_('N/A'), '');
    assert.equal(ctx.normalizeDriveModelFolderName_('A'), '');
});

test('Ronda 12: resolveOrCreateModelSubfolder_ crea carpeta única por modelo y nunca duplica ni toca Proyecto B', () => {
    const driveEnv = createMockDriveEnv();
    const { ctx } = createGasContext(driveEnv);
    const destMeta = { key: 'SALAS', id: driveEnv.salasFolder.getId(), name: 'FOTOS SALAS' };

    const first = ctx.resolveOrCreateModelSubfolder_(driveEnv.salasFolder, destMeta, 'Amalfi', { createIfMissing: true });
    assert.equal(first.modelFolderName, 'AMALFI');
    assert.equal(first.name, 'FOTOS SALAS / AMALFI');
    assert.equal(driveEnv.salasFolder._subFolders.length, 1);

    const second = ctx.resolveOrCreateModelSubfolder_(driveEnv.salasFolder, destMeta, 'amalfi', { createIfMissing: true });
    assert.equal(second.id, first.id);
    assert.equal(driveEnv.salasFolder._subFolders.length, 1);

    const genericRes = ctx.resolveOrCreateModelSubfolder_(driveEnv.salasFolder, destMeta, 'ESTANDAR', { createIfMissing: true });
    assert.equal(genericRes.id, driveEnv.salasFolder.getId());
    assert.equal(genericRes.modelFolderName, '');

    const forbiddenRes = ctx.resolveOrCreateModelSubfolder_(
        driveEnv.projectBFolder,
        { id: driveEnv.projectBFolder.getId(), name: 'fotos odoo' },
        'AMALFI',
        { createIfMissing: true }
    );
    assert.equal(forbiddenRes.modelFolderName, '');
    assert.equal(driveEnv.projectBFolder._subFolders.length, 0);
});

test('Ronda 12: handleFotosProductViews_ sube vistas a <CATEGORIA>/<MODELO>, aplica rollback en lock, elimina y promueve a principal sin perder fotos', () => {
    const driveEnv = createMockDriveEnv();
    const { ctx, sheet1Rows } = createGasContext(driveEnv);
    const sampleImg = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg-data').toString('base64');

    // 1) Subir primera vista adicional -> debe crear FOTOS SALAS / AMALFI
    const add1 = ctx.handleFotosProductViews_({
        op: 'ADD_UPLOAD',
        sku: 'SALA-001',
        fileName: 'amalfi_lateral.jpg',
        dataUrl: sampleImg,
        targetItems: [
            { sku: 'SALA-001', productName: 'SALA AMALFI 3P' },
            { sku: 'SALA-002', productName: 'SALA AMALFI 2P' }
        ]
    });
    assert.equal(add1.ok, true);
    assert.equal(add1.modelFolderName, 'AMALFI');
    assert.equal(add1.destFolderName, 'FOTOS SALAS / AMALFI');
    assert.equal(add1.count, 2);
    assert.equal(add1.views.length, 1);
    assert.equal(driveEnv.salasFolder._subFolders.length, 1);
    assert.equal(driveEnv.salasFolder._subFolders[0]._files.length, 1);

    // 2) Subir segunda vista -> reutiliza la misma subcarpeta AMALFI
    const add2 = ctx.handleFotosProductViews_({
        op: 'ADD_UPLOAD',
        sku: 'SALA-001',
        fileName: 'amalfi_detalle.jpg',
        dataUrl: sampleImg
    });
    assert.equal(add2.ok, true);
    assert.equal(add2.views.length, 2);
    assert.equal(driveEnv.salasFolder._subFolders.length, 1);
    assert.equal(driveEnv.salasFolder._subFolders[0]._files.length, 2);

    // 3) Si el ScriptLock está ocupado -> debe revertir a papelera y marcar retryable
    ctx.setLockBusy(true);
    const busyRes = ctx.handleFotosProductViews_({
        op: 'ADD_UPLOAD',
        sku: 'SALA-001',
        fileName: 'amalfi_trasera.jpg',
        dataUrl: sampleImg
    });
    assert.equal(busyRes.ok, false);
    assert.equal(busyRes.retryable, true);
    const trashedFiles = Array.from(driveEnv.filesById.values()).filter((f) => f.isTrashed());
    assert.equal(trashedFiles.length, 1);
    ctx.setLockBusy(false);

    // 4) Promover vista 1 a principal -> Hoja "1" cambia a vista 1 y la principal anterior queda en vistas
    const prom = ctx.handleFotosProductViews_({
        op: 'SET_PRIMARY',
        sku: 'SALA-001',
        fileId: add1.fileId
    });
    assert.equal(prom.ok, true);
    assert.match(sheet1Rows[2][3], new RegExp(add1.fileId));
    assert.ok(prom.views.some((v) => v.id === '1primaryPhotoId0000000001'), 'La foto principal anterior debe conservarse en vistas');
    assert.ok(!prom.views.some((v) => v.id === add1.fileId), 'La foto promovida no debe quedar duplicada en vistas');

    // 5) Quitar una vista
    const rm = ctx.handleFotosProductViews_({
        op: 'REMOVE',
        sku: 'SALA-001',
        fileId: add2.fileId
    });
    assert.equal(rm.ok, true);
    assert.ok(!rm.views.some((v) => v.id === add2.fileId));
});

test('Ronda 12: collectProjectADriveInventory_ escanea subcarpetas de modelo nivel 1', () => {
    const driveEnv = createMockDriveEnv();
    const { ctx } = createGasContext(driveEnv);
    const sub = driveEnv.salasFolder.createFolder('MILAN');
    sub.createFile({ name: 'milan_vista_1.jpg' });

    const inv = ctx.collectProjectADriveInventory_(true);
    const hit = inv.loadedDriveFiles.find((f) => f.name === 'milan_vista_1.jpg');
    assert.ok(hit, 'Debe listar fotos dentro de subcarpetas de modelo');
    assert.equal(hit.folderName, 'FOTOS SALAS / MILAN');
    assert.equal(hit.modelFolderName, 'MILAN');
});

test('Ronda 12: Alta de Fotos y Cotizador exponen controles de vistas y respetan cero elementos extra con 1 foto', () => {
    assert.match(FOTOS_HTML, /id="skuViewsBar"/);
    assert.match(FOTOS_HTML, /id="skuViewsFileInput"[^>]*multiple/);
    assert.match(FOTOS_HTML, /id="visualCoverViewsBar"/);
    assert.match(FOTOS_HTML, /id="visualCoverViewsFileInput"[^>]*multiple/);
    assert.match(FOTOS_JS, /fotos_product_views/);
    assert.match(FOTOS_JS, /uploadSelectedSkuViewsFiles/);
    assert.match(FOTOS_JS, /uploadVisualCoverViewsFiles/);

    assert.match(INV_HTML, /id="detPhotoViewsStrip"[^>]*class="inv-det-views-strip hidden"/);
    assert.match(INV_JS, /function parseProductViewsOverrideNote/);
    assert.match(INV_JS, /function getProductViewsForItem/);
    assert.match(INV_JS, /function refreshDetailProductViewsStrip/);
    assert.match(INV_JS, /if \(!views \|\| views\.length <= 1\)/);
});
