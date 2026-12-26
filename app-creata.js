(function () {
    'use strict';

    const CANONICAL_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwWdasvfk3W5FJVZvbEylibYXFxGAr0W4zVb3dq-ws0BqStyiSYQ8oZWLqOPagQBrxv/exec';

    // El acceso por plataforma (Web, App web, App móvil, Programa PC) y módulos
    // se controla 100% en vivo desde CUENTAS ADMINISTRATIVAS (columnas SI / NO).
    // El rol dueño (con Alta de Fotos) queda reservado exclusivamente a Kevin.
    const OWNER_EMAIL = 'kevin.reyna@grupoanipa.com';

    function buildUserProfile(emailRaw, userObj) {
        const em = normalizeEmail(emailRaw || (userObj && userObj.correo));
        if (!em || em.indexOf('@') === -1) return null;
        const u = userObj || {};
        const perms = (u && u.adminPermissions && typeof u.adminPermissions === 'object') ? u.adminPermissions : null;
        if (em === OWNER_EMAIL) {
            const ownerMods = ['cotizacion', 'seguimiento'];
            if (!(perms && perms.fotosApp === false)) ownerMods.push('fotos');
            ownerMods.push('historial');
            return {
                role: 'owner',
                label: 'Dueño · Kevin',
                displayName: (userObj && cleanStr(userObj.nombre)) || 'Kevin Reyna',
                sheetTab: 'CUENTAS ADMINISTRATIVAS',
                allowedModules: ownerMods
            };
        }
        const allowedModules = [];
        if (!perms || perms.cotizador !== false) allowedModules.push('cotizacion');
        if (!perms || perms.seguimiento !== false) allowedModules.push('seguimiento');
        if (u.isAdmin === true && perms && perms.fotosApp === true) allowedModules.push('fotos');
        if (perms && perms.historial === true) allowedModules.push('historial');
        if (!allowedModules.length) allowedModules.push('cotizacion');
        const displayName = cleanStr(u.nombre) || em.split('@')[0];
        const puesto = cleanStr(u.puesto);
        return {
            role: 'advisor',
            label: puesto ? (puesto + ' · ' + displayName) : ('Asesor · ' + displayName),
            displayName: displayName,
            sheetTab: cleanStr(u.sheetTab || ''),
            allowedModules: allowedModules
        };
    }

    const ALL_MODULES = [
        { id: 'cotizacion',  icon: '📋', label: 'Cotización',  url: './inventario.html?embed=1' },
        { id: 'seguimiento', icon: '📍', label: 'Seguimiento', url: './inventario.html?embed=1&openModule=seguimiento' },
        { id: 'fotos',       icon: '📷', label: 'Fotos',       url: './fotos-productos.html?embed=1' },
        { id: 'historial',   icon: '🕒', label: 'Historial',   url: './inventario.html?embed=1&openModule=historial' }
    ];
    const MODULES_BY_ID = {};
    ALL_MODULES.forEach((m) => { MODULES_BY_ID[m.id] = m; });

    const APP4_SESSION_KEY = 'creata_app4_pilot_session_v1';
    const FOTOS_SESSION_KEY = 'creata_private_kevin_fotos_v1';
    const FOTOS_SECRET_SESSION_KEY = 'creata_private_kevin_fotos_sec_v1';
    const HIST_SESSION_KEY = 'creata_private_kevin_hist_v1';
    const INV_SESSION_KEY = 'creata_inv_advisor_session_v1';
    const DEVICE_ID_KEY = 'creata_inv_presence_dev_v1';
    const REMEMBER_CREDS_KEY = 'creata_app4_saved_creds_v1';

    let activeSession = null;
    let activeModuleId = 'cotizacion';
    let pendingBranchContext = null;
    let pendingKeyUpgrade = null;
    const framesByModule = {};

    function cleanStr(v) {
        return v === null || v === undefined ? '' : String(v).trim();
    }

    function normalizeEmail(raw) {
        return cleanStr(raw).toLowerCase().replace(/,/g, '.');
    }

    function saveRememberedCredentials(emailRaw, passRaw, displayName) {
        const em = normalizeEmail(emailRaw);
        const pw = cleanStr(passRaw);
        if (!em || !pw) return;
        try {
            const encodedPw = btoa(unescape(encodeURIComponent(pw)));
            localStorage.setItem(REMEMBER_CREDS_KEY, JSON.stringify({ e: em, p: encodedPw, savedAt: Date.now() }));
        } catch (e) {}
        try {
            if (typeof navigator !== 'undefined' && navigator.credentials && typeof navigator.credentials.store === 'function' && typeof window.PasswordCredential === 'function') {
                const cred = new window.PasswordCredential({ id: em, password: pw, name: cleanStr(displayName) || em });
                navigator.credentials.store(cred).catch(() => {});
            }
        } catch (eCred) {}
    }

    function fillRememberedCredentials() {
        try {
            const raw = localStorage.getItem(REMEMBER_CREDS_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.e) return;
            const emailEl = document.getElementById('appLoginEmail');
            const pwdEl = document.getElementById('appLoginPassword');
            if (emailEl && !emailEl.value) emailEl.value = cleanStr(parsed.e);
            if (pwdEl && !pwdEl.value && parsed.p) {
                try {
                    pwdEl.value = decodeURIComponent(escape(atob(String(parsed.p))));
                } catch (eDec) {}
            }
        } catch (e) {}
    }

    // ── Bóveda de sesión compartida del Programa PC: iniciar sesión 1 vez sirve para todas las ventanas/.exe ──
    const SHARED_VAULT_KEYS = [APP4_SESSION_KEY, INV_SESSION_KEY, FOTOS_SESSION_KEY, HIST_SESSION_KEY, DEVICE_ID_KEY];
    let lastVaultPushSig = '';
    function getDesktopVaultBridge() {
        try { return (window.creataNative && window.creataNative.isDesktopApp) ? window.creataNative : null; } catch (e) { return null; }
    }
    function hydrateFromDesktopVault(vault) {
        const br = getDesktopVaultBridge();
        if (!br) return false;
        try {
            const v = vault || (typeof br.readSharedAuthSync === 'function' ? br.readSharedAuthSync() : null);
            if (!v || v.explicitLogout || !v.items) return false;
            let changed = false;
            SHARED_VAULT_KEYS.forEach((k) => {
                const val = v.items[k];
                if (typeof val === 'string' && val && !localStorage.getItem(k)) {
                    localStorage.setItem(k, val);
                    changed = true;
                }
            });
            return changed;
        } catch (e) { return false; }
    }
    function pushToDesktopVault() {
        const br = getDesktopVaultBridge();
        if (!br || typeof br.writeSharedAuth !== 'function') return;
        try {
            const items = {};
            SHARED_VAULT_KEYS.forEach((k) => { const val = localStorage.getItem(k); if (val) items[k] = val; });
            if (!items[APP4_SESSION_KEY] && !items[INV_SESSION_KEY]) return;
            const sig = JSON.stringify(items);
            if (sig === lastVaultPushSig) return;
            lastVaultPushSig = sig;
            br.writeSharedAuth(items);
        } catch (e) {}
    }

    function getDeviceId() {
        try {
            let id = localStorage.getItem(DEVICE_ID_KEY);
            if (!id) {
                id = 'app4_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
                localStorage.setItem(DEVICE_ID_KEY, id);
            }
            return id;
        } catch (e) {
            return 'app4_mem_dev';
        }
    }

    function setAlert(msg) {
        const el = document.getElementById('appGateAlert');
        if (!el) return;
        if (!msg) {
            el.textContent = '';
            el.classList.add('hidden');
            return;
        }
        el.textContent = msg;
        el.classList.remove('hidden');
    }

    // Plataforma desde la que corre esta app (la hoja de usuarios controla qué plataformas puede usar cada persona)
    const CREATA_APP_VERSION = 'shell-2026-12-25.2';
    const CREATA_MIN_DESKTOP_VERSION = '1.0.5'; // ← subir cuando cambie el instalador Electron (.exe / .dmg)
    try { window.__CREATA_SHELL_VERSION__ = CREATA_APP_VERSION; } catch (eVer) {}
    const SHELL_UPDATE_STAMP = (function () {
        try {
            const sp = new URLSearchParams(window.location.search || '');
            return cleanStr(sp.get('r') || sp.get('_r') || '');
        } catch (eSp) {
            return '';
        }
    })();
    function withShellBust(url) {
        const u = cleanStr(url);
        if (!u || !SHELL_UPDATE_STAMP || /(?:^|[?&])_r=/.test(u)) return u;
        return u + (u.indexOf('?') !== -1 ? '&' : '?') + '_r=' + encodeURIComponent(SHELL_UPDATE_STAMP);
    }
    function creataDetectPlatform() {
        try {
            const wins = [window];
            try { if (window.parent && window.parent !== window) wins.push(window.parent); } catch (e1) {}
            try { if (window.top && window.top !== window) wins.push(window.top); } catch (e2) {}
            for (let i = 0; i < wins.length; i++) {
                try { if (wins[i].creataNative && wins[i].creataNative.isDesktopApp) return 'programa_pc'; } catch (e3) {}
            }
            for (let j = 0; j < wins.length; j++) {
                try {
                    const cap = wins[j].Capacitor;
                    if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) return 'app_movil';
                } catch (e4) {}
            }
            const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
            const standalone = mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: minimal-ui)') || window.navigator.standalone === true;
            return standalone ? 'app_web' : 'web';
        } catch (e) {
            return 'web';
        }
    }
    function creataClientMeta(action) {
        return action === 'inv_login' ? { platform: creataDetectPlatform(), appVersion: CREATA_APP_VERSION } : {};
    }

    async function callWebAppPost(action, payloadObj, timeoutMs) {
        if (typeof fetch !== 'function') return { ok: false, unavailable: true };
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 12000) : null;
        try {
            const resp = await fetch(CANONICAL_WEBAPP_URL, {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(Object.assign({}, payloadObj || {}, creataClientMeta(action), { action: action })),
                signal: controller ? controller.signal : undefined
            });
            if (!resp || !resp.ok) return { ok: false, unavailable: true };
            return (await resp.json()) || { ok: false, unavailable: true };
        } catch (e) {
            return { ok: false, unavailable: true };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    function buildInvSessionObject(chosenUser, allLocs, authToken, fallbackProfile) {
        const u = chosenUser || {};
        const tok = cleanStr(authToken || u.authToken || '');
        const resolvedTab = cleanStr(u.sheetTab || (fallbackProfile && fallbackProfile.sheetTab) || (fallbackProfile && fallbackProfile.role === 'owner' ? 'CUENTAS ADMINISTRATIVAS' : ''));
        const resolvedBranch = cleanStr(u.branchLabel || u.erpStore || resolvedTab || 'CREATA');
        const cleanLocs = (Array.isArray(allLocs) && allLocs.length ? allLocs : [u]).map((loc) =>
            Object.assign({}, loc || {}, {
                sheetTab: cleanStr((loc && loc.sheetTab) || resolvedTab),
                branchLabel: cleanStr((loc && (loc.branchLabel || loc.erpStore)) || resolvedBranch),
                authToken: cleanStr((loc && loc.authToken) || tok)
            })
        );
        return Object.assign({}, u, {
            correo: normalizeEmail(u.correo),
            nombre: cleanStr(u.nombre || (fallbackProfile && fallbackProfile.displayName)),
            sheetTab: resolvedTab,
            branchLabel: resolvedBranch,
            authToken: tok,
            allLocations: cleanLocs,
            verifiedAt: Date.now()
        });
    }

    function syncRoleStorageKeys(profile, invSessionObj, tok) {
        try {
            localStorage.setItem(INV_SESSION_KEY, JSON.stringify(invSessionObj));
            const allowed = Array.isArray(profile && profile.allowedModules) ? profile.allowedModules : [];
            const canFotos = profile && (profile.role === 'owner' || allowed.indexOf('fotos') !== -1);
            const canHist = profile && (profile.role === 'owner' || allowed.indexOf('historial') !== -1);
            if (canFotos || canHist) {
                const adminPayload = JSON.stringify({
                    correo: invSessionObj.correo,
                    nombre: invSessionObj.nombre,
                    sheetTab: cleanStr(invSessionObj.sheetTab) || 'CUENTAS ADMINISTRATIVAS',
                    isAdmin: true,
                    adminPermissions: invSessionObj.adminPermissions || undefined,
                    authToken: tok,
                    verifiedAt: Date.now()
                });
                if (canFotos) {
                    localStorage.setItem(FOTOS_SESSION_KEY, adminPayload);
                    try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('creata_private_fotos_manual_lock'); } catch (eLock) {}
                } else {
                    localStorage.removeItem(FOTOS_SESSION_KEY);
                }
                if (canHist) localStorage.setItem(HIST_SESSION_KEY, adminPayload);
                else localStorage.removeItem(HIST_SESSION_KEY);
                localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            } else {
                localStorage.removeItem('creata_private_kevin_panel_v1');
                localStorage.removeItem(FOTOS_SESSION_KEY);
                localStorage.removeItem(HIST_SESSION_KEY);
                localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            }
        } catch (e) {}
    }

    function persistAuthenticatedSession(profile, chosenUser, allLocs, authToken) {
        const email = normalizeEmail((chosenUser && chosenUser.correo) || '');
        const nombre = cleanStr((chosenUser && chosenUser.nombre) || profile.displayName);
        const tok = cleanStr(authToken || (chosenUser && chosenUser.authToken) || '');

        const invSessionObj = buildInvSessionObject(
            Object.assign({}, chosenUser || {}, { correo: email, nombre: nombre }),
            allLocs,
            tok,
            profile
        );

        const app4Obj = {
            correo: email,
            nombre: nombre,
            role: profile.role,
            label: profile.label,
            allowedModules: profile.allowedModules.slice(),
            sheetTab: invSessionObj.sheetTab,
            branchLabel: invSessionObj.branchLabel,
            authToken: tok,
            invSession: invSessionObj,
            verifiedAt: Date.now()
        };

        try {
            localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(app4Obj));
        } catch (e) {}
        syncRoleStorageKeys(profile, invSessionObj, tok);

        activeSession = app4Obj;
        openAppShell();
        pushToDesktopVault();
    }

    function getAllowedModulesForSession() {
        if (!activeSession) return [];
        const profile = buildUserProfile(activeSession.correo, activeSession.invSession || activeSession);
        if (!profile) return [];
        return profile.allowedModules.filter((id) => Boolean(MODULES_BY_ID[id]));
    }

    function renderNavigation() {
        const allowed = getAllowedModulesForSession();
        const desktopNav = document.getElementById('desktopNavTabs');
        const badge = document.getElementById('appRoleBadge');

        if (badge && activeSession) {
            const branchSuffix = activeSession.role === 'advisor' && activeSession.branchLabel
                ? ' · ' + activeSession.branchLabel
                : '';
            badge.textContent = (activeSession.label || activeSession.nombre) + branchSuffix;
        }

        if (desktopNav) {
            desktopNav.innerHTML = '';
            allowed.forEach((modId) => {
                const mod = MODULES_BY_ID[modId];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'nav-tab' + (modId === activeModuleId ? ' active' : '');
                btn.setAttribute('data-mod-id', modId);
                btn.innerHTML = '<span>' + mod.icon + '</span><span>' + mod.label + '</span>';
                btn.addEventListener('click', () => switchModule(modId));
                desktopNav.appendChild(btn);
            });
        }
    }

    function updateActiveTabClasses() {
        document.querySelectorAll('[data-mod-id]').forEach((el) => {
            const isAct = el.getAttribute('data-mod-id') === activeModuleId;
            el.classList.toggle('active', isAct);
        });
    }

    function hideEmbeddedInstallButtons(iframe) {
        try {
            const doc = iframe && iframe.contentDocument;
            if (!doc || !doc.head) return;
            if (!doc.getElementById('creataAppHideInstallStyle')) {
                const st = doc.createElement('style');
                st.id = 'creataAppHideInstallStyle';
                st.textContent = '#fabInstallAppBtn, #installAppModal, #btnTriggerNativeAppInstall, #detManagerPhotoWrap { display: none !important; }';
                doc.head.appendChild(st);
            }
        } catch (e) {}
    }

    const frameLastActiveAt = {};

    function frameHasActiveWork(fr, opts) {
        if (!fr) return false;
        const forEviction = Boolean(opts && opts.forEviction);
        try {
            const win = fr.contentWindow;
            if (!win) return false;
            if (typeof win.creataHasActiveWork === 'function') {
                return Boolean(win.creataHasActiveWork({ forEviction: forEviction }));
            }
            const doc = win.document;
            if (!doc) return false;
            const openBusyModal = doc.querySelector('#cartModal.open, #newErpClientModal.open, #productDetailModal.open, #uploadPhotoModal.open');
            if (openBusyModal) return true;
            const openSegModal = doc.querySelector('#seg_previewModal:not(.cm-hidden), #seg_modalCerrarCotizacion:not(.cm-hidden), #seg_modalKevinAudit:not(.cm-hidden)');
            if (openSegModal) return true;
        } catch (e) {}
        return false;
    }

    function frameHasWorkBlockingEviction(fr) {
        return frameHasActiveWork(fr, { forEviction: true });
    }

    let _desktopWindowHidden = false;
    let _shellAutoUpdateCheckFn = null;

    function notifyFramesActiveState(reason) {
        const docVisible = !_desktopWindowHidden && ((typeof document === 'undefined') ? true : (document.visibilityState !== 'hidden'));
        const now = Date.now();
        Object.keys(framesByModule).forEach((id) => {
            const fr = framesByModule[id];
            if (!fr) return;
            const isActive = Boolean(docVisible && id === activeModuleId);
            if (isActive) frameLastActiveAt[id] = now;
            try { fr.setAttribute('data-frame-active', isActive ? '1' : '0'); } catch (eAttr) {}
            try {
                if (fr.contentWindow) {
                    fr.contentWindow.__CREATA_FRAME_ACTIVE = isActive;
                    if (typeof fr.contentWindow.postMessage === 'function') {
                        fr.contentWindow.postMessage(
                            { type: 'CREATA_FRAME_ACTIVE', active: isActive, moduleId: id, reason: reason || 'switch' },
                            window.location.origin
                        );
                    }
                }
            } catch (eMsg) {}
        });
    }

    const IDLE_FRAME_EVICT_MS = 10 * 60 * 1000;
    const EVICTABLE_IDLE_MODULES = ['seguimiento', 'historial'];

    function saveFrameCheckpointBeforeEvict(modId, fr) {
        if (!fr) return;
        try {
            const win = fr.contentWindow;
            if (!win) return;
            if (modId === 'seguimiento' && win.CreataSeguimientoModule && typeof win.CreataSeguimientoModule.saveCheckpoint === 'function') {
                win.CreataSeguimientoModule.saveCheckpoint();
            }
            if (modId === 'historial' && win.CreataHistorialModule && typeof win.CreataHistorialModule.saveCheckpoint === 'function') {
                win.CreataHistorialModule.saveCheckpoint();
            }
            if (typeof win.saveInvWorkspaceCheckpointNow === 'function') {
                win.saveInvWorkspaceCheckpointNow();
            }
        } catch (eCp) {}
    }

    function evictIdleHiddenFrames() {
        const now = Date.now();
        for (let i = 0; i < EVICTABLE_IDLE_MODULES.length; i++) {
            const modId = EVICTABLE_IDLE_MODULES[i];
            if (modId === activeModuleId) continue;
            const fr = framesByModule[modId];
            if (!fr) continue;
            const lastAt = Number(frameLastActiveAt[modId] || 0);
            if (!lastAt || (now - lastAt) < IDLE_FRAME_EVICT_MS) continue;
            if (frameHasWorkBlockingEviction(fr)) continue;
            saveFrameCheckpointBeforeEvict(modId, fr);
            try {
                if (fr.parentNode) fr.parentNode.removeChild(fr);
            } catch (eRm) {}
            delete framesByModule[modId];
            delete frameLastActiveAt[modId];
        }
    }

    if (typeof setInterval === 'function') {
        setInterval(evictIdleHiddenFrames, 60 * 1000);
    }

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', () => notifyFramesActiveState('visibility'));
    }

    function ensureModuleFrame(modId, initialUrl) {
        if (framesByModule[modId]) return framesByModule[modId];
        const mod = MODULES_BY_ID[modId];
        const workspace = document.getElementById('appWorkspace');
        if (!mod || !workspace) return null;

        const customUrl = cleanStr(initialUrl);
        const iframe = document.createElement('iframe');
        iframe.className = 'module-frame hidden';
        iframe.setAttribute('data-frame-mod', modId);
        iframe.setAttribute('data-frame-active', modId === activeModuleId ? '1' : '0');
        iframe.setAttribute('title', mod.label);
        iframe.setAttribute('allow', 'autoplay; clipboard-read; clipboard-write; camera; microphone; fullscreen');
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.addEventListener('load', () => {
            hideEmbeddedInstallButtons(iframe);
            notifyFramesActiveState('load_' + modId);
        });
        if (customUrl && customUrl !== mod.url) {
            iframe.setAttribute('data-cur-url', customUrl);
            iframe.src = withShellBust(customUrl);
        } else {
            iframe.setAttribute('data-cur-url', mod.url);
            iframe.src = withShellBust(mod.url);
        }
        workspace.appendChild(iframe);
        framesByModule[modId] = iframe;
        frameLastActiveAt[modId] = Date.now();
        return iframe;
    }

    function switchModule(modId) {
        const allowed = getAllowedModulesForSession();
        if (allowed.indexOf(modId) === -1) {
            // Bloqueo estricto de módulo no autorizado
            return false;
        }
        activeModuleId = modId;
        const targetFrame = ensureModuleFrame(modId);
        Object.keys(framesByModule).forEach((id) => {
            const fr = framesByModule[id];
            if (fr) fr.classList.toggle('hidden', id !== modId);
        });
        if (targetFrame) targetFrame.classList.remove('hidden');
        updateActiveTabClasses();
        notifyFramesActiveState('switch');
        return true;
    }

    // Cambio de módulo desde un iframe hijo (misma pestaña, sin abrir ventanas nuevas)
    window.creataShellSwitch = function (modId, url) {
        if (!activeSession) return false;
        const mod = MODULES_BY_ID[modId];
        if (!mod) return false;
        const allowed = getAllowedModulesForSession();
        if (allowed.indexOf(modId) === -1) return false;
        const existed = Boolean(framesByModule[modId]);
        const targetRaw = cleanStr(url) || mod.url;
        const fr = ensureModuleFrame(modId, targetRaw);
        if (!fr) return false;
        if (existed) {
            let needsReload = false;
            try {
                const targetParsed = new URL(targetRaw, window.location.href);
                const curLoc = fr.contentWindow && fr.contentWindow.location;
                const curPath = cleanStr(curLoc && curLoc.pathname);
                if (!curPath || curPath === 'blank' || curPath !== targetParsed.pathname) {
                    needsReload = true;
                } else if (url) {
                    const targetSku = targetParsed.searchParams.get('sku') || '';
                    const curSku = new URLSearchParams((curLoc && curLoc.search) || '').get('sku') || '';
                    if (targetSku && targetSku !== curSku) needsReload = true;
                }
            } catch (eLoc) {
                if (fr.getAttribute('data-cur-url') !== targetRaw) needsReload = true;
            }
            if (needsReload) {
                fr.setAttribute('data-cur-url', targetRaw);
                fr.src = withShellBust(targetRaw);
            }
        }
        if (!switchModule(modId)) return false;
        if (_shellBackNav && typeof _shellBackNav.syncDepthOnUserAction === 'function') {
            _shellBackNav.syncDepthOnUserAction('shell_switch_' + modId, true);
        }
        return true;
    };

    function clearMountedFrames() {
        const workspace = document.getElementById('appWorkspace');
        Object.keys(framesByModule).forEach((id) => {
            const fr = framesByModule[id];
            if (fr && fr.parentNode) fr.parentNode.removeChild(fr);
            delete framesByModule[id];
            delete frameLastActiveAt[id];
        });
        if (workspace) workspace.innerHTML = '';
    }

    function openAppShell() {
        const gate = document.getElementById('appGateBackdrop');
        const shell = document.getElementById('appMainShell');
        if (gate) gate.classList.add('hidden');
        if (shell) shell.classList.remove('hidden');

        const allowed = getAllowedModulesForSession();
        activeModuleId = allowed.indexOf(activeModuleId) !== -1 ? activeModuleId : (allowed[0] || 'cotizacion');
        renderNavigation();
        switchModule(activeModuleId);
        if (_shellBackNav && typeof _shellBackNav.armLegacyWebViewGuard === 'function') {
            _shellBackNav.armLegacyWebViewGuard();
        }
    }

    function showBranchPicker(profile, locations, authToken) {
        pendingBranchContext = { profile: profile, locations: locations, authToken: authToken };
        const loginForm = document.getElementById('appLoginForm');
        const branchStep = document.getElementById('appBranchStep');
        const branchMsg = document.getElementById('appBranchMsg');
        const branchList = document.getElementById('appBranchList');

        if (loginForm) loginForm.classList.add('hidden');
        if (branchStep) branchStep.classList.remove('hidden');
        if (branchMsg) {
            const nom = cleanStr((locations[0] && locations[0].nombre) || profile.displayName);
            branchMsg.textContent = 'Hola ' + nom + '. Selecciona la tienda para iniciar:';
        }
        if (branchList) {
            branchList.innerHTML = '';
            locations.forEach((loc) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'branch-btn';
                const label = cleanStr(loc.branchLabel || loc.erpStore || loc.sheetTab || 'Sucursal');
                const puesto = cleanStr(loc.puesto || 'Asesor');
                btn.textContent = '🏪 ' + label + ' (' + puesto + ')';
                btn.addEventListener('click', () => {
                    const ctx = pendingBranchContext;
                    pendingBranchContext = null;
                    if (branchStep) branchStep.classList.add('hidden');
                    if (loginForm) loginForm.classList.remove('hidden');
                    persistAuthenticatedSession(ctx.profile, loc, ctx.locations, loc.authToken || ctx.authToken);
                });
                branchList.appendChild(btn);
            });
        }
    }

    function readRememberedPasswordForEmail(emailRaw) {
        const em = normalizeEmail(emailRaw);
        if (!em) return '';
        try {
            const raw = localStorage.getItem(REMEMBER_CREDS_KEY);
            if (!raw) return '';
            const parsed = JSON.parse(raw);
            if (!parsed || normalizeEmail(parsed.e) !== em || !parsed.p) return '';
            return cleanStr(decodeURIComponent(escape(atob(String(parsed.p)))));
        } catch (e) {
            return '';
        }
    }

    async function refreshRestoredSessionSilently(profile, candidateEmail, currentTab) {
        const savedPw = readRememberedPasswordForEmail(candidateEmail);
        if (!savedPw || !candidateEmail) return;
        try {
            const cloudRes = await callWebAppPost('inv_login', {
                email: candidateEmail,
                accessKey: savedPw,
                sheetTab: cleanStr(currentTab || (profile && profile.sheetTab) || ''),
                deviceId: getDeviceId(),
                deviceLabel: 'CREATA Muebles'
            }, 14000);
            if (!cloudRes || !cloudRes.ok) {
                if (cloudRes && cloudRes.platformBlocked) {
                    if (typeof window.logoutCreataApp === 'function') window.logoutCreataApp();
                    setAlert(cloudRes.error || 'Tu cuenta no tiene permitido el ingreso desde esta plataforma.');
                }
                return;
            }
            const locations = Array.isArray(cloudRes.locations) && cloudRes.locations.length
                ? cloudRes.locations.slice()
                : (Array.isArray(cloudRes.allLocationsForEmail) && cloudRes.allLocationsForEmail.length
                    ? cloudRes.allLocationsForEmail.slice()
                    : (cloudRes.user ? [cloudRes.user] : []));
            const primaryUser = cloudRes.user || locations[0] || null;
            const freshTok = cleanStr(cloudRes.authToken || (primaryUser && primaryUser.authToken) || '');
            if (!freshTok || !primaryUser) return;
            const freshProfile = buildUserProfile(candidateEmail, primaryUser) || profile;
            const invSessionObj = buildInvSessionObject(
                Object.assign({}, primaryUser, { correo: candidateEmail }),
                locations,
                freshTok,
                freshProfile
            );
            if (activeSession && normalizeEmail(activeSession.correo) === candidateEmail) {
                activeSession.role = freshProfile.role;
                activeSession.label = freshProfile.label;
                activeSession.allowedModules = freshProfile.allowedModules.slice();
                activeSession.authToken = freshTok;
                activeSession.invSession = invSessionObj;
                activeSession.verifiedAt = Date.now();
                localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(activeSession));
                renderNavigation();
            }
            syncRoleStorageKeys(freshProfile, invSessionObj, freshTok);
            pushToDesktopVault();
        } catch (e) {}
    }

    function restoreExistingSession() {
        try {
            let parsed = null;
            const rawApp4 = localStorage.getItem(APP4_SESSION_KEY);
            if (rawApp4) {
                try { parsed = JSON.parse(rawApp4); } catch (e1) { parsed = null; }
            }
            let rawInv = null;
            try { rawInv = JSON.parse(localStorage.getItem(INV_SESSION_KEY) || 'null'); } catch (e2) { rawInv = null; }

            let fallbackSibling = null;
            const siblingKeys = [FOTOS_SESSION_KEY, HIST_SESSION_KEY];
            for (let i = 0; i < siblingKeys.length; i++) {
                try {
                    const sRaw = JSON.parse(localStorage.getItem(siblingKeys[i]) || 'null');
                    if (sRaw && sRaw.correo && cleanStr(sRaw.authToken)) {
                        fallbackSibling = sRaw;
                        break;
                    }
                } catch (eSib) {}
            }

            const candidateEmail = normalizeEmail(
                (parsed && parsed.correo) ||
                (rawInv && rawInv.correo) ||
                (fallbackSibling && fallbackSibling.correo) ||
                ''
            );
            const bestToken = cleanStr(
                (rawInv && rawInv.authToken) ||
                (parsed && parsed.authToken) ||
                (fallbackSibling && fallbackSibling.authToken) ||
                ''
            );
            const baseUser = (rawInv && normalizeEmail(rawInv.correo) === candidateEmail)
                ? rawInv
                : ((parsed && parsed.invSession) || parsed || fallbackSibling || null);

            if (!candidateEmail || !bestToken || !baseUser || baseUser.isGuest) {
                if (rawApp4) localStorage.removeItem(APP4_SESSION_KEY);
                return false;
            }

            const profile = buildUserProfile(candidateEmail, baseUser);
            if (!profile) {
                if (rawApp4) localStorage.removeItem(APP4_SESSION_KEY);
                return false;
            }

            const invSessionObj = buildInvSessionObject(baseUser, baseUser.allLocations, bestToken, profile);
            const mergedApp4 = Object.assign({}, parsed || {}, {
                correo: candidateEmail,
                nombre: invSessionObj.nombre,
                role: profile.role,
                label: profile.label,
                allowedModules: profile.allowedModules.slice(),
                sheetTab: invSessionObj.sheetTab,
                branchLabel: invSessionObj.branchLabel,
                authToken: bestToken,
                invSession: invSessionObj,
                verifiedAt: Date.now()
            });

            localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(mergedApp4));
            syncRoleStorageKeys(profile, invSessionObj, bestToken);
            activeSession = mergedApp4;
            openAppShell();
            refreshRestoredSessionSilently(profile, candidateEmail, invSessionObj.sheetTab);
            return true;
        } catch (e) {
            return false;
        }
    }

    window.toggleCreataAppPwd = function () {
        const inp = document.getElementById('appLoginPassword');
        const btn = document.getElementById('btnToggleAppPwd');
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        if (btn) btn.textContent = show ? 'Ocultar' : 'Ver';
    };

    window.cancelCreataBranchStep = function () {
        pendingBranchContext = null;
        const loginForm = document.getElementById('appLoginForm');
        const branchStep = document.getElementById('appBranchStep');
        if (branchStep) branchStep.classList.add('hidden');
        if (loginForm) loginForm.classList.remove('hidden');
    };

    window.submitCreataAppLogin = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        const emailEl = document.getElementById('appLoginEmail');
        const pwdEl = document.getElementById('appLoginPassword');
        const btn = document.getElementById('btnAppLoginSubmit');

        const typedEmail = normalizeEmail(emailEl ? emailEl.value : '');
        const typedKey = cleanStr(pwdEl ? pwdEl.value : '');

        if (!typedEmail || typedEmail.indexOf('@') === -1) {
            setAlert('Ingresa un correo válido.');
            return;
        }

        if (!typedKey) {
            setAlert('Ingresa tu contraseña.');
            return;
        }

        if (btn) { btn.disabled = true; btn.textContent = 'Verificando...'; }
        setAlert('');

        try {
            const cloudRes = await callWebAppPost('inv_login', {
                email: typedEmail,
                accessKey: typedKey,
                sheetTab: typedEmail === OWNER_EMAIL ? 'CUENTAS ADMINISTRATIVAS' : '',
                deviceId: getDeviceId(),
                deviceLabel: 'CREATA Muebles'
            }, 14000);

            if (!cloudRes || !cloudRes.ok) {
                if (cloudRes && !cloudRes.unavailable && cloudRes.error) {
                    setAlert(cloudRes.error);
                } else {
                    setAlert('No se pudo conectar con el servidor de acceso. Revisa tu conexión.');
                }
                return;
            }

            const locations = Array.isArray(cloudRes.locations) && cloudRes.locations.length
                ? cloudRes.locations.slice()
                : (Array.isArray(cloudRes.allLocationsForEmail) && cloudRes.allLocationsForEmail.length
                    ? cloudRes.allLocationsForEmail.slice()
                    : (cloudRes.user ? [cloudRes.user] : []));

            const primaryUser = cloudRes.user || locations[0] || { correo: typedEmail };
            if (primaryUser.isGuest) {
                setAlert('Las cuentas de invitado solo pueden ingresar desde el Cotizador Web.');
                return;
            }
            const profile = buildUserProfile(typedEmail, primaryUser);
            if (!profile) {
                setAlert('No se pudo validar tu cuenta.');
                return;
            }
            const tok = cleanStr(cloudRes.authToken || primaryUser.authToken || '');

            if (primaryUser.mustChangeKey || locations.some((u) => u && u.mustChangeKey)) {
                pendingKeyUpgrade = {
                    profile: profile,
                    user: primaryUser,
                    locations: locations,
                    currentKey: typedKey,
                    authToken: tok
                };
                if (pwdEl) pwdEl.value = '';
                const loginForm = document.getElementById('appLoginForm');
                const newKeyForm = document.getElementById('appNewKeyForm');
                if (loginForm) loginForm.classList.add('hidden');
                if (newKeyForm) newKeyForm.classList.remove('hidden');
                const nk = document.getElementById('appNewKeyInput');
                if (nk) setTimeout(() => nk.focus(), 60);
                return;
            }

            saveRememberedCredentials(typedEmail, typedKey, primaryUser.nombre || profile.displayName);
            if (pwdEl) pwdEl.value = '';

            if (profile.role === 'advisor' && locations.length > 1) {
                showBranchPicker(profile, locations, tok);
                return;
            }

            persistAuthenticatedSession(profile, primaryUser, locations, tok);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Ingresar'; }
        }
    };

    window.submitCreataAppNewKey = async function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (!pendingKeyUpgrade) return;
        const nkEl = document.getElementById('appNewKeyInput');
        const ckEl = document.getElementById('appConfirmKeyInput');
        const alertEl = document.getElementById('appNewKeyAlert');
        const saveBtn = document.getElementById('btnAppSaveNewKey');
        const newKey = cleanStr(nkEl ? nkEl.value : '');
        const confKey = cleanStr(ckEl ? ckEl.value : '');

        if (newKey.length < 4) {
            if (alertEl) alertEl.textContent = 'La nueva contraseña debe tener mínimo 4 caracteres.';
            return;
        }
        if (newKey !== confKey) {
            if (alertEl) alertEl.textContent = 'Las contraseñas no coinciden.';
            return;
        }

        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Guardando...'; }
        try {
            const pend = pendingKeyUpgrade;
            const res = await callWebAppPost('inv_update_key', {
                email: normalizeEmail(pend.user.correo),
                currentKey: pend.currentKey || '',
                newKey: newKey,
                sheetTab: cleanStr(pend.user.sheetTab || pend.profile.sheetTab),
                authToken: pend.authToken || ''
            }, 20000);

            if (!res || !res.ok) {
                if (alertEl) alertEl.textContent = (res && res.error) || 'No se pudo guardar la contraseña.';
                return;
            }

            saveRememberedCredentials(pend.user.correo, newKey, pend.user.nombre || pend.profile.displayName);
            const finalTok = cleanStr(res.authToken || pend.authToken);
            const cleanUser = Object.assign({}, pend.user, { mustChangeKey: false, authToken: finalTok });
            const loginForm = document.getElementById('appLoginForm');
            const newKeyForm = document.getElementById('appNewKeyForm');
            if (newKeyForm) newKeyForm.classList.add('hidden');
            if (loginForm) loginForm.classList.remove('hidden');
            if (nkEl) nkEl.value = '';
            if (ckEl) ckEl.value = '';
            pendingKeyUpgrade = null;

            if (pend.profile.role === 'advisor' && pend.locations.length > 1) {
                showBranchPicker(pend.profile, pend.locations, finalTok);
            } else {
                persistAuthenticatedSession(pend.profile, cleanUser, pend.locations, finalTok);
            }
        } finally {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Guardar nueva contraseña'; }
        }
    };

    window.reloadActiveCreataModule = function () {
        const fr = framesByModule[activeModuleId];
        if (!fr) return;
        const mod = MODULES_BY_ID[activeModuleId];
        if (mod) fr.src = mod.url;
    };

    window.logoutCreataApp = function () {
        activeSession = null;
        lastVaultPushSig = '';
        try { const br = getDesktopVaultBridge(); if (br && typeof br.clearSharedAuth === 'function') br.clearSharedAuth(); } catch (eVault) {}
        pendingBranchContext = null;
        pendingKeyUpgrade = null;
        clearMountedFrames();
        try {
            localStorage.removeItem(APP4_SESSION_KEY);
            localStorage.removeItem('creata_private_kevin_panel_v1');
            localStorage.removeItem(FOTOS_SESSION_KEY);
            localStorage.removeItem(HIST_SESSION_KEY);
            localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            localStorage.removeItem(INV_SESSION_KEY);
            localStorage.removeItem(REMEMBER_CREDS_KEY);
        } catch (e) {}
        try {
            if (typeof navigator !== 'undefined' && navigator.credentials && typeof navigator.credentials.preventSilentAccess === 'function') {
                navigator.credentials.preventSilentAccess().catch(() => {});
            }
        } catch (eCredOut) {}

        const gate = document.getElementById('appGateBackdrop');
        const shell = document.getElementById('appMainShell');
        const loginForm = document.getElementById('appLoginForm');
        const branchStep = document.getElementById('appBranchStep');
        const newKeyForm = document.getElementById('appNewKeyForm');
        const pwdEl = document.getElementById('appLoginPassword');
        const toggleBtn = document.getElementById('btnToggleAppPwd');
        const nkEl = document.getElementById('appNewKeyInput');
        const ckEl = document.getElementById('appConfirmKeyInput');
        if (pwdEl) {
            pwdEl.value = '';
            pwdEl.type = 'password';
        }
        if (toggleBtn) toggleBtn.textContent = 'Ver';
        if (nkEl) nkEl.value = '';
        if (ckEl) ckEl.value = '';
        if (shell) shell.classList.add('hidden');
        if (gate) gate.classList.remove('hidden');
        if (branchStep) branchStep.classList.add('hidden');
        if (newKeyForm) newKeyForm.classList.add('hidden');
        if (loginForm) loginForm.classList.remove('hidden');
        setAlert('');
    };

    // Delegación del botón Atrás (Android / celular / navegador) hacia el módulo embebido activo
    let _shellBackNav = null;

    function getActiveFrameWindow() {
        const fr = framesByModule[activeModuleId];
        if (!fr) return null;
        try { return fr.contentWindow || null; } catch (e) { return null; }
    }

    function getDeepestEmbeddedBackController(rootWin) {
        if (!rootWin) return null;
        try {
            // Si el iframe tiene un sub-iframe activo, priorizarlo
            const doc = rootWin.document;
            if (doc) {
                const subFrames = doc.querySelectorAll('iframe');
                for (let i = 0; i < subFrames.length; i++) {
                    const sf = subFrames[i];
                    if (!sf || sf.offsetParent === null) continue;
                    try {
                        const sw = sf.contentWindow;
                        if (sw && sw.__creataBackNavController && typeof sw.__creataBackNavController.getDebugState === 'function') {
                            const dbg = sw.__creataBackNavController.getDebugState();
                            if (dbg && dbg.totalActiveWeight > 0) {
                                return { ctrl: sw.__creataBackNavController, win: sw };
                            }
                        }
                    } catch (eSub) {}
                }
            }
            if (rootWin.__creataBackNavController) {
                return { ctrl: rootWin.__creataBackNavController, win: rootWin };
            }
        } catch (e) {}
        return null;
    }

    function isEmbeddedFrameOnSubPage(win) {
        try {
            const p = String((win && win.location && win.location.pathname) || '').toLowerCase();
            return p.indexOf('fotos-productos.html') !== -1 || p.indexOf('seguimiento.html') !== -1 || p.indexOf('historial.html') !== -1;
        } catch (e) {
            return false;
        }
    }

    function isGateBranchStepOpen() {
        const gate = document.getElementById('appGateBackdrop');
        const branchStep = document.getElementById('appBranchStep');
        return Boolean(gate && !gate.classList.contains('hidden') && branchStep && !branchStep.classList.contains('hidden'));
    }

    function isGateNewKeyStepOpen() {
        const gate = document.getElementById('appGateBackdrop');
        const newKeyForm = document.getElementById('appNewKeyForm');
        return Boolean(gate && !gate.classList.contains('hidden') && newKeyForm && !newKeyForm.classList.contains('hidden'));
    }

    function initShellBackNav() {
        const factory = (window.CreataBackNav && typeof window.CreataBackNav.createController === 'function')
            ? window.CreataBackNav.createController
            : null;
        if (!factory) return;

        _shellBackNav = factory({
            appId: 'creata_app_shell',
            toastId: 'creataAppBackToast',
            maxDepth: 16,
            exitGuardMs: 2500,
            exitMessage: 'Presiona Atrás otra vez para salir',
            isEnabled: () => Boolean(activeSession) || isGateBranchStepOpen() || isGateNewKeyStepOpen(),
            steps: [
                {
                    id: 'gate_branch_step',
                    isActive: () => !activeSession && isGateBranchStepOpen(),
                    undo: () => {
                        if (typeof window.cancelCreataBranchStep === 'function') {
                            window.cancelCreataBranchStep();
                        }
                    },
                    escapeAllowed: true,
                    toast: 'Volviendo al inicio de sesión'
                },
                {
                    id: 'gate_new_key_step',
                    isActive: () => !activeSession && isGateNewKeyStepOpen(),
                    undo: () => {
                        pendingKeyUpgrade = null;
                        const newKeyForm = document.getElementById('appNewKeyForm');
                        const loginForm = document.getElementById('appLoginForm');
                        if (newKeyForm) newKeyForm.classList.add('hidden');
                        if (loginForm) loginForm.classList.remove('hidden');
                        setAlert('');
                    },
                    escapeAllowed: true,
                    toast: 'Volviendo al inicio de sesión'
                },
                {
                    id: 'embedded_back_step',
                    isActive: () => {
                        if (!activeSession) return false;
                        const win = getActiveFrameWindow();
                        const deep = getDeepestEmbeddedBackController(win);
                        if (!deep || !deep.ctrl || typeof deep.ctrl.getDebugState !== 'function') return false;
                        const dbg = deep.ctrl.getDebugState();
                        return Boolean(dbg && dbg.totalActiveWeight > 0);
                    },
                    depthWeight: () => {
                        if (!activeSession) return 0;
                        const win = getActiveFrameWindow();
                        const deep = getDeepestEmbeddedBackController(win);
                        if (!deep || !deep.ctrl || typeof deep.ctrl.getDebugState !== 'function') return 0;
                        const dbg = deep.ctrl.getDebugState();
                        return Math.max(0, Number((dbg && dbg.totalActiveWeight) || 0));
                    },
                    undo: (ctx) => {
                        const win = getActiveFrameWindow();
                        const deep = getDeepestEmbeddedBackController(win);
                        if (deep && deep.ctrl && typeof deep.ctrl.stepBackOnce === 'function') {
                            const isEsc = Boolean(ctx && ctx.source === 'escape');
                            const res = isEsc && typeof deep.ctrl.handleEscape === 'function'
                                ? deep.ctrl.handleEscape()
                                : deep.ctrl.stepBackOnce({ source: (ctx && ctx.source) || 'popstate', silent: false });
                            if (res && typeof res === 'object') {
                                return { handled: Boolean(res.handled), blocked: Boolean(res.blocked), toast: '' };
                            }
                            return { handled: true, toast: '' };
                        }
                        return false;
                    },
                    escapeAllowed: true
                },
                {
                    id: 'embedded_subpage_return',
                    isActive: () => Boolean(activeSession) && (activeModuleId !== 'cotizacion' || isEmbeddedFrameOnSubPage(getActiveFrameWindow())),
                    undo: () => {
                        if (activeModuleId !== 'cotizacion' && getAllowedModulesForSession().indexOf('cotizacion') !== -1) {
                            switchModule('cotizacion');
                            return;
                        }
                        const fr = framesByModule[activeModuleId];
                        if (fr) {
                            if (window.CreataBackNav && typeof window.CreataBackNav.replaceIframeUrl === 'function') {
                                window.CreataBackNav.replaceIframeUrl(fr, './inventario.html?embed=1');
                            } else {
                                fr.src = './inventario.html?embed=1';
                            }
                        }
                    },
                    escapeAllowed: false,
                    toast: 'Regresando al Cotizador'
                }
            ]
        });
        _shellBackNav.init();

        window.addEventListener('keydown', (ev) => {
            if (!ev || ev.key !== 'Escape') return;
            if (_shellBackNav && typeof _shellBackNav.handleEscape === 'function') {
                const res = _shellBackNav.handleEscape();
                if (res && res.handled) {
                    ev.preventDefault();
                }
            }
        });
    }

    window.__creataSyncEmbeddedBackDepth = function (reason, hasActivation) {
        if (_shellBackNav && typeof _shellBackNav.syncDepthOnUserAction === 'function') {
            _shellBackNav.syncDepthOnUserAction(reason || 'embedded', hasActivation);
        }
    };

    // Sincronizar token renovado desde el módulo embebido / otras pestañas y detectar cierre de sesión explícito
    setInterval(() => {
        if (!activeSession) return;
        pushToDesktopVault();
        try {
            const rawInv = localStorage.getItem(INV_SESSION_KEY);
            const rawApp4 = localStorage.getItem(APP4_SESSION_KEY);
            const rawFotos = localStorage.getItem(FOTOS_SESSION_KEY);
            if (!rawInv && !rawApp4 && !rawFotos) {
                window.logoutCreataApp();
                return;
            }
            if (!rawInv && activeSession.invSession) {
                localStorage.setItem(INV_SESSION_KEY, JSON.stringify(activeSession.invSession));
                return;
            }
            const parsedInv = rawInv ? JSON.parse(rawInv) : null;
            if (parsedInv && parsedInv.authToken && parsedInv.authToken !== activeSession.authToken) {
                activeSession.authToken = cleanStr(parsedInv.authToken);
                activeSession.invSession = parsedInv;
                activeSession.verifiedAt = Date.now();
                localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(activeSession));
            }
        } catch (e) {}
    }, 1500);

    window.addEventListener('storage', (ev) => {
        if (!ev || !ev.key) return;
        const watchedKeys = [APP4_SESSION_KEY, INV_SESSION_KEY, FOTOS_SESSION_KEY, HIST_SESSION_KEY];
        if (watchedKeys.indexOf(ev.key) === -1) return;
        if (!activeSession && ev.newValue) {
            restoreExistingSession();
            return;
        }
        if (activeSession && ev.newValue) {
            try {
                const parsed = JSON.parse(ev.newValue);
                if (parsed && cleanStr(parsed.authToken) && cleanStr(parsed.authToken) !== activeSession.authToken) {
                    activeSession.authToken = cleanStr(parsed.authToken);
                    activeSession.verifiedAt = Date.now();
                    localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(activeSession));
                }
            } catch (eTok) {}
        }
    });

    // Notificaciones nativas del dispositivo (Android, Windows, Mac y PWA iPhone)
    function requestAppNotificationPermission() {
        try {
            if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
                Notification.requestPermission().catch(() => {});
            }
        } catch (e) {}
    }

    function showNativeAppNotification(title, body) {
        try {
            if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
            const opts = {
                body: cleanStr(body),
                icon: './inventario-icon-192.png',
                badge: './inventario-icon-192.png',
                vibrate: [140, 60, 140]
            };
            if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                navigator.serviceWorker.ready.then((reg) => {
                    if (reg && typeof reg.showNotification === 'function') {
                        reg.showNotification(cleanStr(title) || 'CREATA Muebles', opts);
                    } else {
                        new Notification(cleanStr(title) || 'CREATA Muebles', opts);
                    }
                }).catch(() => {
                    try { new Notification(cleanStr(title) || 'CREATA Muebles', opts); } catch (e2) {}
                });
            } else {
                new Notification(cleanStr(title) || 'CREATA Muebles', opts);
            }
        } catch (e) {}
    }

    window.addEventListener('message', (ev) => {
        if (ev && ev.origin && typeof window !== 'undefined' && window.location && window.location.origin && ev.origin !== window.location.origin) return;
        const d = ev && ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.type === 'CREATA_LIVE_ALERT' || d.type === 'CREATA_NATIVE_NOTIFY') {
            showNativeAppNotification(d.title || 'CREATA Muebles', d.body || d.message || '');
        }
    });

    document.addEventListener('click', () => {
        if (activeSession) requestAppNotificationPermission();
    }, { once: true });

    window.__creataOnApkUpdateProgress = function (pct, status, msg) {
        try {
            const activeFr = framesByModule[activeModuleId];
            if (activeFr && activeFr.contentWindow && typeof activeFr.contentWindow.__creataOnApkUpdateProgress === 'function') {
                activeFr.contentWindow.__creataOnApkUpdateProgress(pct, status, msg);
            }
        } catch (eProg) {}
    };

    window.forceRefreshCreataApp = async function () {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return false;
        }
        const stamp = Date.now();
        const base = window.location.href.split('#')[0].split('?')[0];
        const targetUrl = base + '?r=' + stamp;

        const wipeCaches = async () => {
            try {
                if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
                }
            } catch (e) {}
        };

        // 1. Limpiar intentos previos de descarga/actualización y CacheStorage (NUNCA borrar creata_app4_autoreload_guard_v2)
        try {
            ['creata_just_updated_ts', 'creata_app4_code_hash_v1', 'creata_app4_release_tag_v1', 'creata_inv_app_release_v1', 'creata_app4_code_check_ts', 'creata_inv_live_cache_v5', 'creata_mcp_taxonomy_cache_v1', 'creata_mcp_photos_cache_v1'].forEach((k) => {
                try { localStorage.removeItem(k); } catch (eK) {}
            });
        } catch (eKeys) {}
        await wipeCaches();

        // 2. Recolectar dinámicamente assets[] de version.json + scripts/estilos de TODOS los frames cargados y forzar recarga de caché HTTP
        try {
            const urlSet = new Set([
                './app-creata.html',
                './inventario.html?embed=1',
                './inventario.html',
                './fotos-productos.html?embed=1',
                './fotos-productos.html'
            ]);
            try {
                const dir = base.replace(/[^/]*$/, '');
                const rvAssets = await fetch(dir + 'version.json?chk=' + stamp, { cache: 'no-store' });
                if (rvAssets && rvAssets.ok) {
                    const vObjAssets = JSON.parse(await rvAssets.text());
                    if (vObjAssets && Array.isArray(vObjAssets.assets)) {
                        vObjAssets.assets.forEach((a) => {
                            if (typeof a === 'string' && a.trim()) urlSet.add(a.trim());
                        });
                    }
                }
            } catch (eVerAssets) {}
            const collectFromDoc = (d) => {
                if (!d || typeof d.querySelectorAll !== 'function') return;
                d.querySelectorAll('script[src], link[rel="stylesheet"][href], link[rel="creata-lazy-module"][href]').forEach((el) => {
                    const raw = el.getAttribute('src') || el.getAttribute('href') || '';
                    if (!raw) return;
                    try {
                        const u = new URL(raw, window.location.href);
                        if (u.origin === window.location.origin && !/\/inventario-data-\d+\.js$/i.test(u.pathname)) {
                            urlSet.add(u.href);
                        }
                    } catch (eU) {}
                });
            };
            collectFromDoc(document);
            Object.keys(framesByModule).forEach((modKey) => {
                try {
                    const fr = framesByModule[modKey];
                    if (fr && fr.contentDocument) collectFromDoc(fr.contentDocument);
                } catch (eFr) {}
            });
            const reloadAndConsume = async (u) => {
                try {
                    const res = await fetch(u, { cache: 'reload' });
                    if (res) {
                        if (typeof res.arrayBuffer === 'function') await res.arrayBuffer().catch(() => null);
                        else if (typeof res.text === 'function') await res.text().catch(() => null);
                    }
                } catch (eOne) {}
            };
            await Promise.race([
                Promise.all(Array.from(urlSet).map(reloadAndConsume)),
                new Promise((resolve) => setTimeout(resolve, 8500))
            ]);
        } catch (eRef) {}

        // 3. Segunda limpieza de CacheStorage + desregistro total de Service Workers
        await wipeCaches();
        try {
            if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistrations === 'function') {
                const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
                await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
            }
        } catch (eSw) {}
        try {
            if (typeof sessionStorage !== 'undefined') {
                const savedGuard = sessionStorage.getItem('creata_app4_autoreload_guard_v1');
                sessionStorage.clear();
                if (savedGuard) sessionStorage.setItem('creata_app4_autoreload_guard_v1', savedGuard);
            }
        } catch (eSs) {}
        try { localStorage.setItem('creata_just_updated_ts', JSON.stringify({ ts: stamp, from: CREATA_APP_VERSION })); } catch (eFlag) {}

        // 4. Recarga nativa (APK Android / Programa PC Electron) o recarga limpia del shell
        try {
            if (window.AndroidPdfBridge && typeof window.AndroidPdfBridge.clearAllDownloadsCacheAndRestart === 'function') {
                window.AndroidPdfBridge.clearAllDownloadsCacheAndRestart(targetUrl);
                return;
            }
            if (window.AndroidPdfBridge && typeof window.AndroidPdfBridge.clearCacheAndReload === 'function') {
                window.AndroidPdfBridge.clearCacheAndReload(targetUrl);
                return;
            }
        } catch (eApk) {}
        try {
            if (window.creataNative && typeof window.creataNative.clearCacheAndReload === 'function') {
                const elecRes = await window.creataNative.clearCacheAndReload(targetUrl);
                if (elecRes && elecRes.ok === true && !elecRes.debounced) {
                    return;
                }
            }
        } catch (eElec) {}
        try {
            window.location.replace(targetUrl);
        } catch (e) {
            try { window.location.reload(); } catch (e2) {}
        }
    };

    // Aviso de actualización ligera: consulta version.json (~250B) sin recargar a escondidas.
    // Cuando hay versión nueva, avisa inmediatamente al Cotizador (marca en rojo Más +, Configuración y campana de Notificaciones)
    // y envía 1 notificación nativa por versión (deduplicada en localStorage entre reinicios y múltiples ventanas PC).
    (function autoUpdateCreataApp() {
        if (!window.location.protocol.startsWith('http') || typeof fetch !== 'function') return;
        const LAST_CHECK_KEY = 'creata_app4_code_check_ts';
        const NOTIFIED_SIG_KEY = 'creata_app4_update_notified_sig_v1';
        const SHARED_INV_NOTIFIED_KEY = 'creata_inv_update_notified_ver_v1';
        let busy = false;

        function readNotifiedSig() {
            try {
                return String(localStorage.getItem(NOTIFIED_SIG_KEY) || '').trim();
            } catch (e) {
                return '';
            }
        }

        function markNotifiedSig(sig) {
            try {
                if (sig) localStorage.setItem(NOTIFIED_SIG_KEY, String(sig));
            } catch (e) {}
        }

        function readSharedInvNotifiedVer() {
            try {
                return String(localStorage.getItem(SHARED_INV_NOTIFIED_KEY) || '').trim();
            } catch (e) {
                return '';
            }
        }

        function getRunningInvVersionFromFrames() {
            const ids = ['cotizacion', activeModuleId];
            for (let i = 0; i < ids.length; i++) {
                const fr = ids[i] ? framesByModule[ids[i]] : null;
                try {
                    const v = fr && fr.contentWindow && fr.contentWindow.__CREATA_INV_VERSION__;
                    if (v) return String(v).trim();
                } catch (e) {}
            }
            return '';
        }

        function getRunningFotosVersionFromFrames() {
            const fr = framesByModule.fotos || null;
            try {
                const v = fr && fr.contentWindow && fr.contentWindow.__CREATA_FOTOS_VERSION__;
                if (v) return String(v).trim();
            } catch (e) {}
            return '';
        }

        function notifyCotizadorAndDeviceOfUpdate(sig, pubInv, runningInvVer) {
            // 1. Evaluar y marcar deduplicación ANTES de avisar al iframe para emitir máximo 1 notificación nativa por versión
            const alreadySig = Boolean(!sig || readNotifiedSig() === sig);
            const webToken = pubInv ? (String(pubInv) + '|web') : '';
            const alreadyInvNotified = Boolean(
                pubInv &&
                pubInv !== runningInvVer &&
                readSharedInvNotifiedVer() === webToken
            );
            let emittedNative = false;
            if (!alreadySig) {
                markNotifiedSig(sig);
                try {
                    if (webToken) localStorage.setItem(SHARED_INV_NOTIFIED_KEY, webToken);
                } catch (eSh) {}
                if (!alreadyInvNotified) {
                    emittedNative = true;
                    try {
                        if (typeof showNativeAppNotification === 'function') {
                            showNativeAppNotification(
                                'Nueva actualización disponible',
                                'Abre Notificaciones o Configuración → Actualizar' + (pubInv ? (' (' + pubInv + ')') : '') + '.'
                            );
                        }
                    } catch (eNat) {}
                }
            }

            // 2. Pedir al Cotizador que pinte de inmediato Más (+), Configuración en rojo y la tarjeta en Notificaciones
            try {
                const fr = framesByModule.cotizacion || framesByModule[activeModuleId] || null;
                if (fr && fr.contentWindow) {
                    if (typeof fr.contentWindow.checkInventarioUpdate === 'function') {
                        fr.contentWindow.checkInventarioUpdate(false, { fromShellAlert: true });
                    } else if (typeof fr.contentWindow.postMessage === 'function') {
                        fr.contentWindow.postMessage({ type: 'CREATA_CHECK_UPDATE_NOW', publishedVer: pubInv || '' }, window.location.origin);
                    }
                }
            } catch (eFrUpd) {}

            return emittedNative;
        }

        async function check(force) {
            if (busy) return false;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
            const now = Date.now();
            try {
                const last = Number(sessionStorage.getItem(LAST_CHECK_KEY) || 0);
                if (!force && now - last < 45000) return false;
                sessionStorage.setItem(LAST_CHECK_KEY, String(now));
            } catch (e) {}
            busy = true;
            try {
                const base = window.location.href.split('#')[0].split('?')[0];
                const dir = base.replace(/[^/]*$/, '');
                const rv = await fetch(dir + 'version.json?chk=' + now, { cache: 'no-store' });
                if (!rv || !rv.ok) return false;
                const vObj = JSON.parse(await rv.text());
                if (!vObj || typeof vObj.shellVersion !== 'string' || typeof vObj.invVersion !== 'string') return false;
                const pubShell = vObj.shellVersion.trim();
                const pubInv = vObj.invVersion.trim();
                const pubBack = String(vObj.backNavBuild || '').trim();
                const pubFotos = String(vObj.fotosVersion || '').trim();
                if (!pubShell || !pubInv) return false;

                const localBackBuild = (window.CreataBackNav && window.CreataBackNav.build) ? String(window.CreataBackNav.build).trim() : '';
                const runningInvVer = getRunningInvVersionFromFrames();
                const runningFotosVer = getRunningFotosVersionFromFrames();
                const pubMinDesktop = String(vObj.minDesktopVersion || '').trim();
                const pubMinApk = Number(vObj.minApkCode || 0);
                const runningDesktopVer = (function () {
                    try {
                        const nat = window.creataNative;
                        return nat ? String(nat.appVersion || nat.version || '').trim() : '';
                    } catch (e) { return ''; }
                })();
                const runningApkCode = (function () {
                    try {
                        const br = window.AndroidPdfBridge;
                        if (br && typeof br.getAppVersionCode === 'function') {
                            const code = Number(br.getAppVersionCode());
                            return Number.isFinite(code) && code > 0 ? code : 0;
                        }
                    } catch (e) {}
                    return 0;
                })();
                const isVerLower = (a, b) => {
                    const pa = String(a || '').replace(/^v/i, '').split(/[.+-]/).map((p) => (/^\d+$/.test(p) ? Number(p) : p));
                    const pb = String(b || '').replace(/^v/i, '').split(/[.+-]/).map((p) => (/^\d+$/.test(p) ? Number(p) : p));
                    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
                        const va = pa[i] === undefined ? 0 : pa[i];
                        const vb = pb[i] === undefined ? 0 : pb[i];
                        if (va !== vb) return (typeof va === 'number' && typeof vb === 'number') ? va < vb : String(va) < String(vb);
                    }
                    return false;
                };
                if (runningDesktopVer && pubMinDesktop && isVerLower(runningDesktopVer, pubMinDesktop)) {
                    showMandatoryShellUpdateOverlay(pubMinDesktop, {
                        mode: 'installer',
                        title: 'Actualización obligatoria (PC)',
                        message: 'Tu programa instalado (' + runningDesktopVer + ') es anterior a la versión requerida (' + pubMinDesktop + '). Descarga e instala la nueva versión para continuar.',
                        btnLabel: 'Descargar actualización',
                        downloadUrl: dir + 'descargar.html'
                    });
                    return true;
                }
                if (runningApkCode > 0 && pubMinApk > 0 && runningApkCode < pubMinApk) {
                    showMandatoryShellUpdateOverlay(String(pubMinApk), {
                        mode: 'installer',
                        title: 'Actualización obligatoria (Android)',
                        message: 'Tu app instalada (compilación ' + runningApkCode + ') es anterior a la requerida (' + pubMinApk + '). Descarga e instala la nueva versión para continuar.',
                        btnLabel: 'Descargar actualización',
                        downloadUrl: dir + 'descargar.html'
                    });
                    return true;
                }
                const needsUpdate = (
                    pubShell !== CREATA_APP_VERSION ||
                    (pubBack && localBackBuild && pubBack !== localBackBuild) ||
                    (runningInvVer && pubInv !== runningInvVer) ||
                    (runningFotosVer && pubFotos && pubFotos !== runningFotosVer)
                );
                if (needsUpdate) {
                    const targetSig = pubShell + '|' + pubInv + '|' + pubBack + '|' + pubFotos;
                    const emitted = notifyCotizadorAndDeviceOfUpdate(targetSig, pubInv, runningInvVer);
                    if (vObj.forceUpdate === true && (typeof window === 'undefined' || window.__CREATA_TEST_MODE__ !== true)) {
                        showMandatoryShellUpdateOverlay(pubInv || pubShell);
                    }
                    return emitted;
                }
                return false;
            } catch (e) {
                return false;
            } finally {
                busy = false;
            }
        }
        let _mandatoryOverlayState = null;
        function showMandatoryShellUpdateOverlay(targetVer, opts) {
            const cfg = opts || {};
            const isInstaller = cfg.mode === 'installer';
            const titleText = cfg.title || 'Actualización obligatoria';
            const msgText = cfg.message || ('Hay una nueva versión publicada (' + String(targetVer || '') + ') con las fotos y funciones nuevas. Actualiza para continuar.');
            const btnLabel = cfg.btnLabel || (isInstaller ? 'Descargar actualización' : 'Actualizar ahora');
            const downloadUrl = cfg.downloadUrl || 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/descargar.html';
            _mandatoryOverlayState = { active: true, mode: isInstaller ? 'installer' : 'web', title: titleText, downloadUrl: isInstaller ? downloadUrl : '' };
            try {
                if (typeof document === 'undefined' || !document.body) return;
                let ov = document.getElementById('creataMandatoryUpdateOverlay');
                if (!ov) {
                    ov = document.createElement('div');
                    ov.id = 'creataMandatoryUpdateOverlay';
                    ov.setAttribute('role', 'dialog');
                    ov.setAttribute('aria-modal', 'true');
                    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(20,24,28,0.86);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;';
                    document.body.appendChild(ov);
                }
                ov.innerHTML =
                    '<div style="width:100%;max-width:360px;background:#FFFFFF;color:#252C32;border-radius:16px;padding:22px 20px;box-shadow:0 20px 50px rgba(0,0,0,0.35);text-align:center;font-family:inherit;">' +
                        '<div style="font-size:17px;font-weight:800;margin-bottom:8px;">' + titleText + '</div>' +
                        '<div id="creataMandatoryUpdateMsg" style="font-size:13px;color:#555E67;line-height:1.45;margin-bottom:16px;">' + msgText + '</div>' +
                        '<button id="creataMandatoryUpdateBtn" type="button" style="width:100%;padding:12px 16px;border:none;border-radius:10px;background:#A38251;color:#FFFFFF;font-size:14px;font-weight:800;cursor:pointer;">' + btnLabel + '</button>' +
                    '</div>';
                const btn = document.getElementById('creataMandatoryUpdateBtn');
                if (btn) {
                    btn.addEventListener('click', function () {
                        if (isInstaller) {
                            try {
                                const opened = window.open(downloadUrl, '_blank', 'noopener,noreferrer');
                                if (!opened) window.location.href = downloadUrl;
                            } catch (eOpen) {
                                try { window.location.href = downloadUrl; } catch (eLoc) {}
                            }
                            return;
                        }
                        btn.disabled = true;
                        btn.textContent = 'Actualizando…';
                        if (typeof window.forceRefreshCreataApp === 'function') {
                            window.forceRefreshCreataApp({ skipConfirm: true, fromSettings: true });
                        } else {
                            window.location.reload();
                        }
                    });
                }
            } catch (eMandOv) {}
        }
        _shellAutoUpdateCheckFn = check;
        if (typeof window !== 'undefined' && window.__CREATA_TEST_MODE__ === true) {
            window.__CREATA_SHELL_AUTO_UPDATE__ = {
                check: check,
                readNotifiedSig: readNotifiedSig,
                getMandatoryUpdateState: function () { return _mandatoryOverlayState; },
                setFotosFrameForTest: function (fr) { framesByModule.fotos = fr; },
                setCotizacionFrameForTest: function (fr) { framesByModule.cotizacion = fr; },
                setDesktopHiddenForTest: function (hidden) {
                    _desktopWindowHidden = Boolean(hidden);
                    notifyFramesActiveState(hidden ? 'desktop_hide' : 'desktop_show');
                }
            };
        }
        window.addEventListener('load', () => check(true));
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') check(false);
        });
        window.addEventListener('online', () => check(true));
        window.addEventListener('focus', () => check(false));
        setInterval(() => check(false), 2 * 60 * 1000);
    })();

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
        window.addEventListener('load', () => {
            const APP4_RELEASE_TAG = CREATA_APP_VERSION;
            const APP4_RELEASE_KEY = 'creata_app4_release_tag_v1';
            try {
                const prevTag = localStorage.getItem(APP4_RELEASE_KEY) || '';
                if (prevTag !== APP4_RELEASE_TAG) {
                    localStorage.setItem(APP4_RELEASE_KEY, APP4_RELEASE_TAG);
                    if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
                        caches.keys().then((keys) => Promise.all(
                            keys.filter((k) => k.startsWith('creata-app4-shell-')).map((k) => caches.delete(k))
                        )).catch(() => {});
                    }
                }
            } catch (eRel) {}
            // Ronda 11 (C1): nunca auto-recargar silenciosamente al activar un nuevo SW;
            // el nuevo SW aplicará en la siguiente apertura o cuando el usuario toque Actualizar.
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                // Sin recarga automática silenciosa (regla Ronda 9/11)
            });
            navigator.serviceWorker.register('./app-creata-sw.js', {
                scope: './app-creata',
                updateViaCache: 'none'
            }).then((reg) => {
                if (!reg) return;
                reg.addEventListener('updatefound', () => {
                    const nw = reg.installing;
                    if (!nw) return;
                    nw.addEventListener('statechange', () => {
                        if (nw.state === 'installed' && navigator.serviceWorker.controller && typeof reg.update === 'function') {
                            try { reg.update().catch(() => {}); } catch (e) {}
                        }
                    });
                });
                const checkSwUpdate = () => {
                    try {
                        if (typeof reg.update === 'function') reg.update().catch(() => {});
                    } catch (e) {}
                };
                checkSwUpdate();
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') checkSwUpdate();
                });
                window.addEventListener('online', checkSwUpdate);
            }).catch(() => {});
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        if (window.CREATA_LOGO_B64) {
            document.querySelectorAll('[data-creata-logo]').forEach((img) => {
                if (!img.getAttribute('src')) img.src = window.CREATA_LOGO_B64;
            });
        }
        initShellBackNav();
        hydrateFromDesktopVault();
        fillRememberedCredentials();
        restoreExistingSession();
        try {
            const br = getDesktopVaultBridge();
            if (br && typeof br.onSharedAuthChange === 'function') {
                br.onSharedAuthChange((vault) => {
                    if (!vault) return;
                    if (vault.explicitLogout) {
                        if (activeSession) window.logoutCreataApp();
                    } else if (!activeSession && hydrateFromDesktopVault(vault)) {
                        restoreExistingSession();
                    }
                });
            }
            if (br && typeof br.onWindowVisibilityChange === 'function') {
                br.onWindowVisibilityChange((info) => {
                    const visible = Boolean(info && info.visible);
                    _desktopWindowHidden = !visible;
                    notifyFramesActiveState(visible ? 'desktop_show' : 'desktop_hide');
                    if (visible && typeof _shellAutoUpdateCheckFn === 'function') {
                        _shellAutoUpdateCheckFn(false);
                    }
                });
            }
        } catch (eVaultSub) {}
    });
})();
