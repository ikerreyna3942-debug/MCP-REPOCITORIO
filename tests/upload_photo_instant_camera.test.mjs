import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const INV_HTML_SRC = fs.readFileSync(path.join(REPO_ROOT, 'inventario.html'), 'utf8');
const INV_CSS_SRC = fs.readFileSync(path.join(REPO_ROOT, 'inventario-ui.css'), 'utf8');
const INV_APP_SRC = fs.readFileSync(path.join(REPO_ROOT, 'inventario-app.js'), 'utf8');
const BACK_NAV_SRC = fs.readFileSync(path.join(REPO_ROOT, 'creata-back-nav.js'), 'utf8');

function createClassList(initial = []) {
  const set = new Set(initial.filter(Boolean));
  return {
    add(...names) { for (const n of names) if (n) set.add(String(n)); },
    remove(...names) { for (const n of names) if (n) set.delete(String(n)); },
    toggle(name, force) {
      const k = String(name);
      if (force === undefined) {
        if (set.has(k)) { set.delete(k); return false; }
        set.add(k); return true;
      }
      if (force) { set.add(k); return true; }
      set.delete(k); return false;
    },
    contains(name) { return set.has(String(name)); },
    toString() { return Array.from(set).join(' '); }
  };
}

function createMockElement(tagName = 'DIV', id = '', initialClasses = [], ownerDoc = null) {
  const attrs = new Map();
  if (id) attrs.set('id', id);
  const classList = createClassList(initialClasses);
  const listeners = new Map();
  const children = [];
  let _innerHTML = '';
  let _textContent = '';
  let _value = '';

  const el = {
    tagName: String(tagName || 'DIV').toUpperCase(),
    nodeName: String(tagName || 'DIV').toUpperCase(),
    get id() { return attrs.get('id') || ''; },
    set id(v) { attrs.set('id', String(v || '')); if (ownerDoc && v) ownerDoc._registerId(String(v), el); },
    get className() { return classList.toString(); },
    set className(v) {
      for (const c of classList.toString().split(/\s+/).filter(Boolean)) classList.remove(c);
      for (const c of String(v || '').split(/\s+/).filter(Boolean)) classList.add(c);
    },
    classList,
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    children,
    childNodes: children,
    disabled: false,
    files: [],
    srcObject: null,
    playsInline: false,
    muted: false,
    videoWidth: 1280,
    videoHeight: 960,
    width: 0,
    height: 0,
    _clickCount: 0,
    _playCount: 0,
    _pauseCount: 0,
    get value() { return _value; },
    set value(v) { _value = String(v ?? ''); },
    get textContent() { return _textContent; },
    set textContent(v) { _textContent = String(v ?? ''); },
    get innerHTML() { return _innerHTML; },
    set innerHTML(v) { _innerHTML = String(v ?? ''); children.length = 0; },
    setAttribute(k, v) { attrs.set(String(k), String(v)); },
    getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
    removeAttribute(k) { attrs.delete(String(k)); },
    hasAttribute(k) { return attrs.has(String(k)); },
    appendChild(child) { children.push(child); child.parentNode = el; return child; },
    removeChild(child) {
      const i = children.indexOf(child);
      if (i >= 0) children.splice(i, 1);
      return child;
    },
    remove() { if (el.parentNode && el.parentNode.removeChild) el.parentNode.removeChild(el); },
    addEventListener(t, fn) {
      const k = String(t);
      if (!listeners.has(k)) listeners.set(k, []);
      listeners.get(k).push(fn);
    },
    removeEventListener(t, fn) {
      const arr = listeners.get(String(t));
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    dispatchEvent(ev) {
      const arr = listeners.get(String(ev && ev.type)) || [];
      for (const fn of arr.slice()) fn(ev);
    },
    click() { el._clickCount += 1; },
    focus() {},
    blur() {},
    scrollIntoView() {},
    play() { el._playCount += 1; return Promise.resolve(); },
    pause() { el._pauseCount += 1; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 320, height: 240, right: 320, bottom: 240 }; }
  };

  if (el.tagName === 'CANVAS') {
    el._drawnImages = [];
    el.getContext = function () {
      return {
        drawImage(img, x, y, w, h) {
          el._drawnImages.push({ img, x, y, w, h });
        }
      };
    };
    el.toBlob = function (cb, mime = 'image/jpeg') {
      cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: mime }));
    };
  }

  return el;
}

function createStorage() {
  const m = new Map();
  return {
    getItem(k) { return m.has(String(k)) ? m.get(String(k)) : null; },
    setItem(k, v) { m.set(String(k), String(v)); },
    removeItem(k) { m.delete(String(k)); },
    clear() { m.clear(); },
    key(i) { return Array.from(m.keys())[i] ?? null; },
    get length() { return m.size; }
  };
}

function createMockStream(label = 'cam') {
  const track = {
    label,
    kind: 'video',
    readyState: 'live',
    stopped: 0,
    stop() {
      this.stopped += 1;
      this.readyState = 'ended';
    }
  };
  return {
    _track: track,
    getTracks() { return [track]; }
  };
}

function bootstrapUploadCameraHarness(options = {}) {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();

  const doc = {
    hidden: false,
    readyState: 'complete',
    activeElement: null,
    head: createMockElement('HEAD', '', [], null),
    body: createMockElement('BODY', '', [], null),
    documentElement: createMockElement('HTML', '', [], null),
    _registerId(id, el) { byId.set(id, el); },
    getElementById(id) { return byId.get(String(id)) || null; },
    createElement(tag) { return createMockElement(tag, '', [], doc); },
    createTextNode(txt) { return { nodeType: 3, textContent: String(txt || '') }; },
    createDocumentFragment() { return createMockElement('FRAGMENT', '', [], doc); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener(t, fn) {
      const k = String(t);
      if (!docListeners.has(k)) docListeners.set(k, []);
      docListeners.get(k).push(fn);
    },
    removeEventListener(t, fn) {
      const arr = docListeners.get(String(t));
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    dispatchEvent(ev) {
      const arr = docListeners.get(String(ev && ev.type)) || [];
      for (const fn of arr.slice()) fn(ev);
    }
  };

  // Hydrate all IDs declared in inventario.html so inventario-app.js finds every modal/input element
  const tagRe = /<([a-zA-Z0-9-]+)\b([^>]*)\bid="([^"]+)"([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(INV_HTML_SRC)) !== null) {
    const [, tag, before, id, after] = m;
    const attrsStr = before + ' ' + after;
    const clsMatch = attrsStr.match(/\bclass="([^"]*)"/);
    const classes = clsMatch ? clsMatch[1].split(/\s+/).filter(Boolean) : [];
    const el = createMockElement(tag, id, classes, doc);
    byId.set(id, el);
  }

  const localStorage = createStorage();
  const sessionStorage = createStorage();
  const adminSession = {
    correo: 'kevin.reyna@grupoanipa.com',
    nombre: 'Kevin Reyna',
    rol: 'ADMIN',
    isAdmin: true,
    isManager: true,
    es_gerente: true,
    es_admin: true,
    is_master: true,
    isGuest: false,
    mustChangeKey: false,
    sheetTab: 'PLAYA',
    branchKey: 'PLAYA',
    branchLabel: 'Playa del Carmen',
    erpStore: 'CREATA LIVING PLAYA',
    orderPrefix: 'PL'
  };
  localStorage.setItem('creata_inv_advisor_session_v1', JSON.stringify(adminSession));

  const getUserMediaCalls = [];
  const mediaDevices = options.noMediaDevices
    ? undefined
    : {
        async getUserMedia(constraints) {
          getUserMediaCalls.push(constraints);
          if (typeof options.getUserMediaImpl === 'function') {
            return options.getUserMediaImpl(constraints, getUserMediaCalls.length);
          }
          return createMockStream('stream-' + getUserMediaCalls.length);
        }
      };

  const urlObj = new URL('https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html');
  const win = {
    console,
    Math,
    Date,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    WeakMap,
    Promise,
    Error,
    Uint8Array,
    Blob,
    File: globalThis.File,
    URL: Object.assign(
      function MockURL(u, b) { return new URL(u, b); },
      {
        createObjectURL(blob) { return 'blob:mock/' + Math.random().toString(36).slice(2); },
        revokeObjectURL() {}
      }
    ),
    URLSearchParams,
    document: doc,
    localStorage,
    sessionStorage,
    isSecureContext: options.isSecureContext !== undefined ? options.isSecureContext : true,
    location: {
      href: urlObj.href,
      origin: urlObj.origin,
      pathname: urlObj.pathname,
      search: '',
      hash: '',
      protocol: 'https:',
      host: urlObj.host,
      hostname: urlObj.hostname,
      assign() {},
      replace() {},
      reload() {}
    },
    history: {
      state: null,
      length: 1,
      pushState(s) { this.state = s; this.length += 1; },
      replaceState(s) { this.state = s; },
      back() {}
    },
    navigator: {
      userAgent: options.userAgent || 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36',
      maxTouchPoints: options.isMobileTouch ? 5 : 0,
      onLine: true,
      mediaDevices
    },
    matchMedia(q) {
      const mobile = Boolean(options.isMobileTouch);
      return {
        matches: mobile && (String(q).includes('coarse') || String(q).includes('hover: none')),
        media: q,
        addEventListener() {},
        removeEventListener() {}
      };
    },
    innerWidth: options.isMobileTouch ? 390 : 1280,
    innerHeight: options.isMobileTouch ? 844 : 800,
    devicePixelRatio: 2,
    setTimeout,
    clearTimeout,
    setInterval() { return 1; },
    clearInterval() {},
    requestAnimationFrame(fn) { return setTimeout(() => fn(Date.now()), 0); },
    cancelAnimationFrame(id) { clearTimeout(id); },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '{}' }),
    atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
    btoa: (str) => Buffer.from(str, 'binary').toString('base64'),
    addEventListener(t, fn) {
      const k = String(t);
      if (!winListeners.has(k)) winListeners.set(k, []);
      winListeners.get(k).push(fn);
    },
    removeEventListener(t, fn) {
      const arr = winListeners.get(String(t));
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },
    dispatchEvent(ev) {
      const arr = winListeners.get(String(ev && ev.type)) || [];
      for (const fn of arr.slice()) fn(ev);
    },
    CREATA_INV_DATA: [
      { s: 'SA1001', n: 'SALA ROMA 3P', mo: 'ROMA', c: 'SALAS', e: 5, p: 15990 }
    ]
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;
  win.parent = win;

  const ctx = vm.createContext(win);
  vm.runInContext(BACK_NAV_SRC, ctx, { filename: 'creata-back-nav.js' });
  vm.runInContext(INV_APP_SRC, ctx, { filename: 'inventario-app.js' });

  return { win, doc, getUserMediaCalls };
}

test('Static contract: #uploadPhotoModal includes instant camera UI, native capture fallback, and preserves gallery dropzone', () => {
  assert.match(INV_HTML_SRC, /id="uploadPhotoCameraBtn"[^>]*onclick="openUploadPhotoCamera\(\)"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoCameraInput"[^>]*accept="image\/\*"[^>]*capture="environment"[^>]*onchange="onUploadPhotoFilesSelected\(this\.files\)"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoCameraWrap"[^>]*class="inv-upload-camera-wrap hidden"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoCameraVideo"[^>]*autoplay[^>]*playsinline[^>]*muted/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoSwitchCamBtn"[^>]*onclick="switchUploadPhotoCamera\(\)"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoCaptureBtn"[^>]*onclick="captureUploadPhotoFromCamera\(\)"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoCloseCamBtn"[^>]*onclick="closeUploadPhotoCamera\(\)"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoNativeCamBtn"[^>]*for="uploadPhotoCameraInput"[^>]*onclick="closeUploadPhotoCamera\(\)"/);

  // Existing gallery & multi-file picker must remain intact
  assert.match(INV_HTML_SRC, /id="uploadPhotoDropzone"[^>]*for="uploadPhotoFilesInput"/);
  assert.match(INV_HTML_SRC, /id="uploadPhotoFilesInput"[^>]*accept="image\/\*"[^>]*multiple[^>]*onchange="onUploadPhotoFilesSelected\(this\.files\)"/);

  // CSS rules present
  assert.match(INV_CSS_SRC, /\.inv-upload-actions-grid\s*\{/);
  assert.match(INV_CSS_SRC, /\.inv-upload-camera-btn\s*\{/);
  assert.match(INV_CSS_SRC, /\.inv-upload-camera-wrap\s*\{/);
  assert.match(INV_CSS_SRC, /\.inv-upload-cam-shutter\s*\{/);
});

test('Runtime: openUploadPhotoCamera opens rear stream, captures JPEG into pending queue, flips camera, and stops tracks on close', async () => {
  const streams = [];
  const { win, doc, getUserMediaCalls } = bootstrapUploadCameraHarness({
    getUserMediaImpl(constraints) {
      const s = createMockStream(JSON.stringify(constraints));
      streams.push(s);
      return s;
    }
  });

  win.openUploadPhotoModal('SA1001');
  assert.equal(doc.getElementById('uploadPhotoModal').classList.contains('open'), true);

  // 1. Open instant camera (defaults to rear / environment)
  await win.openUploadPhotoCamera();
  assert.equal(getUserMediaCalls.length, 1);
  assert.equal(getUserMediaCalls[0].video.facingMode.ideal, 'environment');
  assert.equal(doc.getElementById('uploadPhotoCameraWrap').classList.contains('hidden'), false);
  assert.equal(doc.getElementById('uploadPhotoCameraVideo').srcObject, streams[0]);
  assert.equal(doc.getElementById('uploadPhotoCameraVideo')._playCount, 1);

  // 2. Capture photo instantly from live viewfinder
  win.captureUploadPhotoFromCamera();
  assert.equal(doc.getElementById('uploadPhotoCountLabel').textContent, '1 seleccionada');
  assert.equal(doc.getElementById('uploadPhotoPreviewGrid').classList.contains('hidden'), false);
  assert.match(doc.getElementById('uploadPhotoStatus').textContent, /Foto tomada al instante/i);

  // Camera stays open for consecutive shots; taking a 2nd photo increments queue to 2
  win.captureUploadPhotoFromCamera();
  assert.equal(doc.getElementById('uploadPhotoCountLabel').textContent, '2 seleccionadas');

  // 3. Switch camera stops rear stream and opens front ('user') stream
  win.switchUploadPhotoCamera();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(streams[0]._track.stopped, 1);
  assert.equal(getUserMediaCalls.length, 2);
  assert.equal(getUserMediaCalls[1].video.facingMode.ideal, 'user');

  // 4. Closing modal stops active camera stream and hides viewfinder
  win.closeUploadPhotoModal();
  assert.equal(streams[1]._track.stopped, 1);
  assert.equal(doc.getElementById('uploadPhotoCameraWrap').classList.contains('hidden'), true);
  assert.equal(doc.getElementById('uploadPhotoCameraVideo').srcObject, null);

  // 5. Tab hidden (visibilitychange) also stops an active camera stream automatically
  win.openUploadPhotoModal('SA1001');
  await win.openUploadPhotoCamera();
  assert.equal(streams.length, 3);
  doc.hidden = true;
  doc.dispatchEvent({ type: 'visibilitychange' });
  assert.equal(streams[2]._track.stopped, 1);
  assert.equal(doc.getElementById('uploadPhotoCameraWrap').classList.contains('hidden'), true);
});

test('Runtime: falls back to generic webcam constraint when facingMode fails, and to native input when getUserMedia unavailable', async () => {
  // Desktop webcam without facingMode support
  let attempt = 0;
  const fallbackStream = createMockStream('webcam');
  const desktop = bootstrapUploadCameraHarness({
    getUserMediaImpl(constraints) {
      attempt += 1;
      if (constraints.video && typeof constraints.video === 'object') {
        const err = new Error('Overconstrained');
        err.name = 'OverconstrainedError';
        throw err;
      }
      return fallbackStream;
    }
  });

  desktop.win.openUploadPhotoModal('SA1001');
  await desktop.win.openUploadPhotoCamera();
  assert.equal(attempt, 3);
  assert.equal(desktop.doc.getElementById('uploadPhotoCameraVideo').srcObject, fallbackStream);
  desktop.win.closeUploadPhotoCamera();
  assert.equal(fallbackStream._track.stopped, 1);

  // Device without mediaDevices.getUserMedia -> triggers native #uploadPhotoCameraInput.click()
  const nativeOnly = bootstrapUploadCameraHarness({ noMediaDevices: true, isMobileTouch: true });
  nativeOnly.win.openUploadPhotoModal('SA1001');
  await nativeOnly.win.openUploadPhotoCamera();
  assert.equal(nativeOnly.doc.getElementById('uploadPhotoCameraInput')._clickCount, 1);
});

test('Runtime: closing modal mid-getUserMedia immediately stops resolved stream without leaking', async () => {
  let resolveStream;
  const lateStream = createMockStream('late-stream');
  const { win, doc } = bootstrapUploadCameraHarness({
    getUserMediaImpl() {
      return new Promise((resolve) => { resolveStream = resolve; });
    }
  });

  win.openUploadPhotoModal('SA1001');
  const pendingOpen = win.openUploadPhotoCamera();

  // User closes the modal before getUserMedia resolves
  win.closeUploadPhotoModal();
  resolveStream(lateStream);
  await pendingOpen;

  assert.equal(lateStream._track.stopped, 1, 'Resolved stream must be stopped immediately when modal closed mid-init');
  assert.equal(doc.getElementById('uploadPhotoCameraWrap').classList.contains('hidden'), true);
  assert.equal(doc.getElementById('uploadPhotoCameraVideo').srcObject, null);
});
