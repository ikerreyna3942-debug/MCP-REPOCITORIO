(function () {
    'use strict';

    const CANONICAL_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwWdasvfk3W5FJVZvbEylibYXFxGAr0W4zVb3dq-ws0BqStyiSYQ8oZWLqOPagQBrxv/exec';

    // Lista estricta de acceso piloto solicitada:
    // - Dueño: acceso completo (Cotización, Seguimiento, Subida de Fotos, Historial)
    // - Asesor ejemplo: acceso exclusivo a Cotización y Seguimiento
    const PILOT_USERS = {
        'kevin.reyna@grupoanipa.com': {
            role: 'owner',
            label: 'Dueño · Kevin',
            displayName: 'Kevin Reyna',
            sheetTab: 'CUENTAS ADMINISTRATIVAS',
            allowedModules: ['cotizacion', 'seguimiento', 'fotos', 'historial']
        },
        'preci3942@gmail.com': {
            role: 'advisor',
            label: 'Asesor · Irvin K.',
            displayName: 'Irvin K.',
            sheetTab: '',
            allowedModules: ['cotizacion', 'seguimiento']
        }
    };

    const ALL_MODULES = [
        { id: 'cotizacion',  icon: '📋', label: 'Cotización',  url: './inventario.html?embed=1' },
        { id: 'seguimiento', icon: '📍', label: 'Seguimiento', url: './inventario.html?embed=1&openModule=seguimiento' },
        { id: 'fotos',       icon: '📷', label: 'Fotos',       url: './fotos-productos.html?embed=1' },
        { id: 'historial',   icon: '🕒', label: 'Historial',   url: './inventario.html?embed=1&openModule=historial' }
    ];
    const MODULES_BY_ID = {};
    ALL_MODULES.forEach((m) => { MODULES_BY_ID[m.id] = m; });

    const APP4_SESSION_KEY = 'creata_app4_pilot_session_v1';
    const PANEL_SESSION_KEY = 'creata_private_kevin_panel_v1';
    const FOTOS_SESSION_KEY = 'creata_private_kevin_fotos_v1';
    const FOTOS_SECRET_SESSION_KEY = 'creata_private_kevin_fotos_sec_v1';
    const HIST_SESSION_KEY = 'creata_private_kevin_hist_v1';
    const INV_SESSION_KEY = 'creata_inv_advisor_session_v1';
    const DEVICE_ID_KEY = 'creata_inv_presence_dev_v1';

    let activeSession = null;
    let activeModuleId = 'cotizacion';
    let pendingBranchContext = null;
    let pendingKeyUpgrade = null;
    let deferredInstallPrompt = null;
    const framesByModule = {};

    function cleanStr(v) {
        return v === null || v === undefined ? '' : String(v).trim();
    }

    function normalizeEmail(raw) {
        return cleanStr(raw).toLowerCase().replace(/,/g, '.');
    }

    function getPilotProfile(emailRaw) {
        const em = normalizeEmail(emailRaw);
        return PILOT_USERS[em] || null;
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

    async function callWebAppPost(action, payloadObj, timeoutMs) {
        if (typeof fetch !== 'function') return { ok: false, unavailable: true };
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 12000) : null;
        try {
            const resp = await fetch(CANONICAL_WEBAPP_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(Object.assign({}, payloadObj || {}, { action: action })),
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

    function buildInvSessionObject(chosenUser, allLocs, authToken) {
        const u = chosenUser || {};
        const tok = cleanStr(authToken || u.authToken || '');
        const cleanLocs = (Array.isArray(allLocs) && allLocs.length ? allLocs : [u]).map((loc) =>
            Object.assign({}, loc || {}, { authToken: cleanStr((loc && loc.authToken) || tok) })
        );
        return Object.assign({}, u, {
            correo: normalizeEmail(u.correo),
            nombre: cleanStr(u.nombre),
            authToken: tok,
            allLocations: cleanLocs,
            verifiedAt: Date.now()
        });
    }

    function persistAuthenticatedSession(profile, chosenUser, allLocs, authToken) {
        const email = normalizeEmail((chosenUser && chosenUser.correo) || '');
        const nombre = cleanStr((chosenUser && chosenUser.nombre) || profile.displayName);
        const tok = cleanStr(authToken || (chosenUser && chosenUser.authToken) || '');

        const app4Obj = {
            correo: email,
            nombre: nombre,
            role: profile.role,
            label: profile.label,
            allowedModules: profile.allowedModules.slice(),
            sheetTab: cleanStr((chosenUser && chosenUser.sheetTab) || profile.sheetTab),
            branchLabel: cleanStr((chosenUser && chosenUser.branchLabel) || (chosenUser && chosenUser.erpStore) || ''),
            authToken: tok,
            verifiedAt: Date.now()
        };

        const invSessionObj = buildInvSessionObject(
            Object.assign({}, chosenUser || {}, { correo: email, nombre: nombre }),
            allLocs,
            tok
        );

        try {
            localStorage.setItem(APP4_SESSION_KEY, JSON.stringify(app4Obj));
            localStorage.setItem(INV_SESSION_KEY, JSON.stringify(invSessionObj));

            if (profile.role === 'owner') {
                const adminPayload = JSON.stringify({
                    correo: email,
                    nombre: nombre,
                    sheetTab: 'CUENTAS ADMINISTRATIVAS',
                    isAdmin: true,
                    adminPermissions: (chosenUser && chosenUser.adminPermissions) || undefined,
                    authToken: tok,
                    verifiedAt: Date.now()
                });
                localStorage.setItem(PANEL_SESSION_KEY, adminPayload);
                localStorage.setItem(FOTOS_SESSION_KEY, adminPayload);
                localStorage.setItem(HIST_SESSION_KEY, adminPayload);
                localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            } else {
                // Garantizar que un asesor jamás herede sesiones administrativas previas en el mismo dispositivo
                localStorage.removeItem(PANEL_SESSION_KEY);
                localStorage.removeItem(FOTOS_SESSION_KEY);
                localStorage.removeItem(HIST_SESSION_KEY);
                localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            }
        } catch (e) {}

        activeSession = app4Obj;
        openAppShell();
    }

    function getAllowedModulesForSession() {
        if (!activeSession) return [];
        const profile = getPilotProfile(activeSession.correo);
        if (!profile) return [];
        return profile.allowedModules.filter((id) => Boolean(MODULES_BY_ID[id]));
    }

    function renderNavigation() {
        const allowed = getAllowedModulesForSession();
        const desktopNav = document.getElementById('desktopNavTabs');
        const mobileNav = document.getElementById('mobileNavTabs');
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

        if (mobileNav) {
            mobileNav.innerHTML = '';
            allowed.forEach((modId) => {
                const mod = MODULES_BY_ID[modId];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'mobile-tab' + (modId === activeModuleId ? ' active' : '');
                btn.setAttribute('data-mod-id', modId);
                btn.innerHTML = '<span class="tab-icon">' + mod.icon + '</span><span>' + mod.label + '</span>';
                btn.addEventListener('click', () => switchModule(modId));
                mobileNav.appendChild(btn);
            });
        }
    }

    function updateActiveTabClasses() {
        document.querySelectorAll('[data-mod-id]').forEach((el) => {
            const isAct = el.getAttribute('data-mod-id') === activeModuleId;
            el.classList.toggle('active', isAct);
        });
    }

    function ensureModuleFrame(modId) {
        if (framesByModule[modId]) return framesByModule[modId];
        const mod = MODULES_BY_ID[modId];
        const workspace = document.getElementById('appWorkspace');
        if (!mod || !workspace) return null;

        const iframe = document.createElement('iframe');
        iframe.className = 'module-frame hidden';
        iframe.setAttribute('data-frame-mod', modId);
        iframe.setAttribute('title', mod.label);
        iframe.setAttribute('allow', 'clipboard-read; clipboard-write; camera; microphone; fullscreen');
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.src = mod.url;
        workspace.appendChild(iframe);
        framesByModule[modId] = iframe;
        return iframe;
    }

    function switchModule(modId) {
        const allowed = getAllowedModulesForSession();
        if (allowed.indexOf(modId) === -1) {
            // Bloqueo estricto de módulo no autorizado
            return;
        }
        activeModuleId = modId;
        const targetFrame = ensureModuleFrame(modId);
        Object.keys(framesByModule).forEach((id) => {
            const fr = framesByModule[id];
            if (fr) fr.classList.toggle('hidden', id !== modId);
        });
        if (targetFrame) targetFrame.classList.remove('hidden');
        updateActiveTabClasses();
    }

    function clearMountedFrames() {
        const workspace = document.getElementById('appWorkspace');
        Object.keys(framesByModule).forEach((id) => {
            const fr = framesByModule[id];
            if (fr && fr.parentNode) fr.parentNode.removeChild(fr);
            delete framesByModule[id];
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

    function restoreExistingSession() {
        try {
            const raw = localStorage.getItem(APP4_SESSION_KEY);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.correo || !parsed.authToken) return false;
            const profile = getPilotProfile(parsed.correo);
            if (!profile) {
                localStorage.removeItem(APP4_SESSION_KEY);
                return false;
            }
            activeSession = Object.assign({}, parsed, {
                role: profile.role,
                label: profile.label,
                allowedModules: profile.allowedModules.slice()
            });
            openAppShell();
            return true;
        } catch (e) {
            return false;
        }
    }

    window.selectPilotAccount = function (email) {
        const em = normalizeEmail(email);
        const inp = document.getElementById('appLoginEmail');
        const pwd = document.getElementById('appLoginPassword');
        if (inp) inp.value = em;
        document.querySelectorAll('[data-quick-email]').forEach((btn) => {
            btn.classList.toggle('active', normalizeEmail(btn.getAttribute('data-quick-email')) === em);
        });
        setAlert('');
        if (pwd) pwd.focus();
    };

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

        const profile = getPilotProfile(typedEmail);
        if (!profile) {
            setAlert('Acceso restringido en esta versión piloto. Solo cuentas autorizadas pueden ingresar.');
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
                sheetTab: profile.sheetTab || '',
                deviceId: getDeviceId(),
                deviceLabel: 'CREATA App'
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

            const primaryUser = cloudRes.user || locations[0] || { correo: typedEmail, nombre: profile.displayName };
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

            if (pwdEl) pwdEl.value = '';

            if (profile.role === 'advisor' && locations.length > 1) {
                showBranchPicker(profile, locations, tok);
                return;
            }

            persistAuthenticatedSession(profile, primaryUser, locations, tok);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Entrar'; }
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
        pendingBranchContext = null;
        pendingKeyUpgrade = null;
        clearMountedFrames();
        try {
            localStorage.removeItem(APP4_SESSION_KEY);
            localStorage.removeItem(PANEL_SESSION_KEY);
            localStorage.removeItem(FOTOS_SESSION_KEY);
            localStorage.removeItem(HIST_SESSION_KEY);
            localStorage.removeItem(FOTOS_SECRET_SESSION_KEY);
            localStorage.removeItem(INV_SESSION_KEY);
        } catch (e) {}

        const gate = document.getElementById('appGateBackdrop');
        const shell = document.getElementById('appMainShell');
        const loginForm = document.getElementById('appLoginForm');
        const branchStep = document.getElementById('appBranchStep');
        const newKeyForm = document.getElementById('appNewKeyForm');
        if (shell) shell.classList.add('hidden');
        if (gate) gate.classList.remove('hidden');
        if (branchStep) branchStep.classList.add('hidden');
        if (newKeyForm) newKeyForm.classList.add('hidden');
        if (loginForm) loginForm.classList.remove('hidden');
        setAlert('');
    };

    window.triggerCreataAppInstall = async function () {
        if (!deferredInstallPrompt) return;
        try {
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
        } catch (e) {}
        deferredInstallPrompt = null;
        const btn = document.getElementById('btnAppInstallPwa');
        if (btn) btn.classList.add('hidden');
    };

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        const btn = document.getElementById('btnAppInstallPwa');
        if (btn) btn.classList.remove('hidden');
    });

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./app-creata-sw.js', { scope: './app-creata' }).catch(() => {});
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        restoreExistingSession();
    });
})();
