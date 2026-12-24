    // ------------------------------------------------------------------------
    // BUSCADOR Y ALTA DE CLIENTES REGISTRADOS
    // ------------------------------------------------------------------------
    let lastErpClientSearchResults = [];
    let erpClientSearchInFlight = false;
    let erpClientCreateInFlight = false;

    function syncDynamicClientModeOption() {
        quoteDraftMeta.clientMode = FIXED_QUOTE_CLIENT_MODE;
        quoteDraftMeta.categoryLabel = FIXED_QUOTE_CATEGORY_LABEL;
        const sel = document.getElementById('quoteClientModeSelect');
        if (sel) sel.value = FIXED_QUOTE_CLIENT_MODE;
        const catSel = document.getElementById('quoteCategorySelect');
        if (catSel) catSel.value = FIXED_QUOTE_CATEGORY_LABEL;
    }

    function renderSelectedErpClientBadge() {
        const badge = document.getElementById('quoteSelectedErpClientBadge');
        if (!badge) return;
        const cid = Number(quoteDraftMeta.erpClientId) || 0;
        const lid = Number(quoteDraftMeta.erpLeadId) || 0;
        const isLocalRef = cid <= 0 && lid <= 0 && cleanStr(quoteDraftMeta.erpClientSource).toUpperCase() === 'COTIZACION' && cleanStr(quoteDraftMeta.clientName);
        if (cid <= 0 && lid <= 0 && !isLocalRef) {
            badge.innerHTML = '';
            badge.classList.add('hidden');
            return;
        }
        const nm = cleanStr(quoteDraftMeta.clientName) || 'Cliente seleccionado';
        const tag = cid > 0
            ? ('Cliente #' + cid + (quoteDraftMeta.erpNoCliente ? (' · No. ' + quoteDraftMeta.erpNoCliente) : ''))
            : (lid > 0
                ? ('Prospecto #' + lid)
                : ('Cotización previa' + (quoteDraftMeta.erpNoCliente ? (' · ' + quoteDraftMeta.erpNoCliente) : '')));
        const extraInfo = [cleanStr(quoteDraftMeta.clientPhone), cleanStr(quoteDraftMeta.clientEmail), cleanStr(quoteDraftMeta.erpClientAddress)]
            .filter(Boolean)
            .join(' · ');
        badge.innerHTML =
            '<div class="min-w-0">' +
                '<div class="font-extrabold uppercase leading-snug break-words">✓ ' + escapeHtml(tag) + ': ' + escapeHtml(nm) + '</div>' +
                (extraInfo ? ('<div class="text-[11px] font-semibold opacity-85 break-words mt-0.5">' + escapeHtml(extraInfo) + '</div>') : '') +
            '</div>' +
            '<button type="button" onclick="clearSelectedErpClient()" class="inv-erp-client-unlink-btn px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase border shrink-0" style="border-color:#065F46; background:#FFFFFF; color:#065F46;">Desvincular</button>';
        badge.classList.remove('hidden');
    }

    window.onQuoteClientModeSelectChange = function () {
        quoteDraftMeta.clientMode = FIXED_QUOTE_CLIENT_MODE;
        quoteDraftMeta.categoryLabel = FIXED_QUOTE_CATEGORY_LABEL;
        saveQuoteDraftMeta();
    };

    window.clearSelectedErpClient = function () {
        if (isActiveQuoteCompleted()) return;
        quoteDraftMeta.erpClientId = 0;
        quoteDraftMeta.erpLeadId = 0;
        quoteDraftMeta.erpNoCliente = '';
        quoteDraftMeta.erpClientAddress = '';
        quoteDraftMeta.erpClientSource = '';
        quoteDraftMeta.clientMode = FIXED_QUOTE_CLIENT_MODE;
        quoteDraftMeta.categoryLabel = FIXED_QUOTE_CATEGORY_LABEL;
        const sel = document.getElementById('quoteClientModeSelect');
        if (sel) sel.value = FIXED_QUOTE_CLIENT_MODE;
        renderSelectedErpClientBadge();
        saveQuoteDraftMeta();
    };

    function selectErpClientObject(cli) {
        if (!cli || typeof cli !== 'object') return;
        const cid = parseInt(cli.idCliente, 10) || 0;
        const lid = cid > 0 ? 0 : (parseInt(cli.idLead, 10) || 0);
        const fullName = cleanStr(cli.nombre || cli.nombreCompleto);
        const phone = cleanStr(cli.celular || cli.telefono);
        const email = cleanStr(cli.correo);
        const addr = cleanStr(cli.direccion);

        quoteDraftMeta.erpClientId = cid;
        quoteDraftMeta.erpLeadId = lid;
        quoteDraftMeta.erpNoCliente = cleanStr(cli.noCliente || cli.lastFolio);
        quoteDraftMeta.erpClientAddress = addr;
        quoteDraftMeta.erpClientSource = cleanStr(cli.type || (cid > 0 ? 'CLIENTE' : (lid > 0 ? 'LEAD' : 'COTIZACION')));
        if (fullName) quoteDraftMeta.clientName = fullName;
        if (phone) quoteDraftMeta.clientPhone = phone;
        if (email) quoteDraftMeta.clientEmail = email;

        const nameInp = document.getElementById('quoteClientNameInput');
        const phoneInp = document.getElementById('quoteClientPhoneInput');
        const emailInp = document.getElementById('quoteClientEmailInput');
        if (nameInp && fullName) nameInp.value = fullName;
        if (phoneInp && phone) phoneInp.value = phone;
        if (emailInp && email) emailInp.value = email;

        syncDynamicClientModeOption();
        renderSelectedErpClientBadge();
        const resEl = document.getElementById('quoteErpClientResults');
        if (resEl) {
            resEl.innerHTML = '';
            resEl.classList.add('hidden');
        }
        const searchInp = document.getElementById('quoteErpClientSearchInput');
        if (searchInp && typeof searchInp.blur === 'function') {
            try { searchInp.blur(); } catch (eB) {}
        }
        saveQuoteDraftMeta();
    }

    window.selectErpClientFromSearch = function (idx) {
        if (isActiveQuoteCompleted()) return;
        const cli = lastErpClientSearchResults[idx];
        if (cli) selectErpClientObject(cli);
    };

    function searchLocalRecentClientsInMemory(rawQuery) {
        const qNorm = String(rawQuery || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
        const tokens = qNorm.split(/\s+/).filter(t => t.length >= 2);
        const qDigits = String(rawQuery || '').replace(/\D+/g, '');
        if (!qNorm && qDigits.length < 3) return [];
        const list = Array.isArray(myRecentQuotesList) ? myRecentQuotesList : [];
        const out = [];
        const seen = new Set();
        for (let i = 0; i < list.length; i++) {
            const q = list[i] || {};
            const nm = cleanStr(q.cliente || q.clientName || q.clienteProyecto || '');
            const tel = cleanStr(q.telefono || q.clientPhone || '');
            const em = cleanStr(q.correo || q.clientEmail || '');
            const fol = cleanStr(q.folio || q.folioErp || q.ordenSucursal || '');
            if (!nm && !tel) continue;
            const hayPlain = (nm + ' ' + em + ' ' + fol).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
            const hayDig = (tel + ' ' + fol).replace(/\D+/g, '');
            const matched = (qDigits.length >= 4 && hayDig.includes(qDigits)) ||
                (qNorm && hayPlain.includes(qNorm)) ||
                (tokens.length > 0 && tokens.every(tok => hayPlain.includes(tok)));
            if (!matched) continue;
            const key = hayPlain.slice(0, 60) + '|' + tel.replace(/\D+/g, '').slice(-10);
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
                type: 'COTIZACION',
                idCliente: 0,
                idLead: 0,
                noCliente: fol,
                lastFolio: fol,
                nombre: nm || tel,
                telefono: tel,
                celular: tel,
                correo: em,
                direccion: ''
            });
            if (out.length >= 10) break;
        }
        return out;
    }

    function renderErpClientSearchResultsList(resEl, clients, warningMsg) {
        if (!resEl) return;
        const warnHtml = warningMsg
            ? ('<div class="rounded-lg border px-3 py-1.5 text-[11px] font-bold sem-yellow">' + escapeHtml(warningMsg) + '</div>')
            : '';
        resEl.innerHTML = warnHtml + clients.map((c, idx) => {
            const isCli = Number(c.idCliente) > 0;
            const isLead = !isCli && Number(c.idLead) > 0;
            const badgeTxt = isCli
                ? ('CLIENTE #' + c.idCliente + (c.noCliente ? (' · No. ' + c.noCliente) : ''))
                : (isLead
                    ? ('PROSPECTO #' + c.idLead)
                    : ('COTIZACIÓN PREVIA' + (c.lastFolio || c.noCliente ? (' · ' + (c.lastFolio || c.noCliente)) : '')));
            const badgeBg = isCli ? '#1A1816' : (isLead ? '#9E7B4F' : '#475569');
            const subParts = [cleanStr(c.telefono || c.celular), cleanStr(c.correo), cleanStr(c.direccion)].filter(Boolean);
            return '<div class="inv-erp-client-card rounded-lg border px-3 py-2 bg-white flex items-center justify-between gap-2 hover:shadow-sm transition" style="border-color:#E6E1D8;">' +
                '<div class="min-w-0 flex-1">' +
                    '<div class="flex flex-wrap items-center gap-1.5">' +
                        '<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase" style="background:' + badgeBg + '; color:#FFFFFF;">' + escapeHtml(badgeTxt) + '</span>' +
                        '<span class="text-[11px] font-extrabold uppercase break-words leading-snug" style="color:#1A1816;">' + escapeHtml(c.nombre || '') + '</span>' +
                    '</div>' +
                    (subParts.length ? ('<div class="text-[11px] font-semibold opacity-80 break-words mt-0.5" style="color:#1A1816;">' + escapeHtml(subParts.join(' · ')) + '</div>') : '') +
                '</div>' +
                '<button type="button" onclick="selectErpClientFromSearch(' + idx + ')" class="inv-erp-client-pick-btn px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase shrink-0" style="background:#9E7B4F; color:#FFFFFF;">Elegir</button>' +
            '</div>';
        }).join('');
    }

    const ERP_CLIENT_SEARCH_CACHE_TTL_MS = 90 * 1000;
    const _erpClientSearchCache = new Map();

    window.searchErpClientsLive = async function () {
        if (isGuestSession() || erpClientSearchInFlight) return;
        const inp = document.getElementById('quoteErpClientSearchInput');
        const btn = document.getElementById('btnSearchErpClients');
        const resEl = document.getElementById('quoteErpClientResults');
        if (!resEl) return;

        if (isActiveQuoteCompleted()) {
            resEl.innerHTML = '<div class="rounded-lg border px-3 py-2 text-[11px] font-bold sem-yellow">Esta cotización ya fue generada. Pulsa <strong>+ Nueva</strong> para crear otra y buscar cliente.</div>';
            resEl.classList.remove('hidden');
            return;
        }
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            openAuthModalForStartup();
            return;
        }

        const q = cleanStr(inp ? inp.value : '');
        if (q.length < 2) {
            resEl.innerHTML = '<div class="rounded-lg border px-3 py-2 text-[11px] font-bold sem-yellow">Escribe al menos 2 caracteres para buscar.</div>';
            resEl.classList.remove('hidden');
            if (inp) inp.focus();
            return;
        }

        if (inp && typeof inp.blur === 'function') {
            try { inp.blur(); } catch (eB) {}
        }

        const cacheKey = String((activeAdvisorSession.correo || '') + '|' + q).trim().toLowerCase();
        const cachedHit = _erpClientSearchCache.get(cacheKey);
        if (cachedHit && (Date.now() - cachedHit.ts) < ERP_CLIENT_SEARCH_CACHE_TTL_MS && Array.isArray(cachedHit.clients) && cachedHit.clients.length > 0) {
            lastErpClientSearchResults = cachedHit.clients;
            resEl.classList.remove('hidden');
            renderErpClientSearchResultsList(resEl, lastErpClientSearchResults, cachedHit.warning || '');
            return;
        }

        erpClientSearchInFlight = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Buscando...';
        }
        const instantLocalHits = searchLocalRecentClientsInMemory(q);
        if (instantLocalHits.length > 0) {
            lastErpClientSearchResults = instantLocalHits;
            resEl.classList.remove('hidden');
            renderErpClientSearchResultsList(resEl, instantLocalHits, 'Mostrando clientes recientes mientras consulta S Mueblería...');
        } else {
            resEl.innerHTML = '<div class="rounded-lg border px-3 py-2 text-[11px] font-semibold bg-white" style="border-color:#E6E1D8; color:#1A1816;">Buscando cliente en S Mueblería...</div>';
            resEl.classList.remove('hidden');
        }

        try {
            const res = await callInvWebAppPost('inv_search_erp_clients', {
                authToken: activeAdvisorSession.authToken || '',
                sheetTab: activeAdvisorSession.sheetTab || '',
                advisorEmail: activeAdvisorSession.correo || '',
                query: q
            }, 25000, true);

            const isSilentAuthReject = Boolean(res && !res.ok && !res.unavailable && !res.needsRedeploy && !cleanStr(res.error));
            if ((res && res.authRequired) || isSilentAuthReject) {
                const msg = (res && res.error) || 'Tu sesión requiere confirmación para buscar clientes.';
                resEl.innerHTML =
                    '<div class="rounded-lg border px-3 py-2 text-[11px] font-bold sem-yellow flex flex-wrap items-center justify-between gap-2">' +
                        '<span>' + escapeHtml(msg) + '</span>' +
                        '<button type="button" onclick="promptSessionReauth(\'Confirma tu contraseña para buscar clientes.\', function(){ searchErpClientsLive(); })" class="px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase" style="background:#1A1816; color:#FFFFFF;">Confirmar sesión</button>' +
                    '</div>';
                promptSessionReauth(msg, () => { searchErpClientsLive(); });
                return;
            }

            if (!res || res.needsRedeploy || res.unavailable || !res.ok) {
                const localHits = instantLocalHits.length ? instantLocalHits : searchLocalRecentClientsInMemory(q);
                if (localHits.length) {
                    lastErpClientSearchResults = localHits;
                    renderErpClientSearchResultsList(resEl, localHits, 'S Mueblería no respondió a tiempo; mostrando coincidencias de tus cotizaciones recientes.');
                    return;
                }
                const errText = (res && res.error)
                    ? res.error
                    : 'No se pudo conectar con S Mueblería en este momento. Intenta de nuevo o registra el cliente.';
                resEl.innerHTML =
                    '<div class="rounded-lg border px-3 py-2.5 text-[11px] font-bold sem-red flex flex-wrap items-center justify-between gap-2">' +
                        '<span class="min-w-0 flex-1">' + escapeHtml(errText) + '</span>' +
                        '<div class="flex items-center gap-1.5 shrink-0">' +
                            '<button type="button" onclick="searchErpClientsLive()" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase" style="background:#1A1816; color:#FFFFFF;">Reintentar</button>' +
                            '<button type="button" onclick="toggleNewErpClientForm(true)" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase" style="background:#9E7B4F; color:#FFFFFF;">+ Nuevo cliente</button>' +
                        '</div>' +
                    '</div>';
                return;
            }

            lastErpClientSearchResults = Array.isArray(res.clients) ? res.clients : [];
            if (!lastErpClientSearchResults.length) {
                const localHits = instantLocalHits.length ? instantLocalHits : searchLocalRecentClientsInMemory(q);
                if (localHits.length) {
                    lastErpClientSearchResults = localHits;
                    renderErpClientSearchResultsList(resEl, localHits, 'Sin coincidencias exactas en S Mueblería; mostrando coincidencias de tus cotizaciones recientes.');
                    return;
                }
                resEl.innerHTML =
                    '<div class="rounded-lg border px-3 py-2.5 text-[11px] font-semibold bg-white flex flex-wrap items-center justify-between gap-2" style="border-color:#E6E1D8; color:#1A1816;">' +
                        '<span>Sin coincidencias para <strong>' + escapeHtml(q) + '</strong>.</span>' +
                        '<button type="button" onclick="toggleNewErpClientForm(true)" class="px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase" style="background:#9E7B4F; color:#FFFFFF;">+ Nuevo cliente</button>' +
                    '</div>';
                return;
            }

            _erpClientSearchCache.set(cacheKey, {
                ts: Date.now(),
                clients: lastErpClientSearchResults,
                warning: cleanStr(res.warning || '')
            });
            renderErpClientSearchResultsList(resEl, lastErpClientSearchResults, cleanStr(res.warning || ''));
        } finally {
            erpClientSearchInFlight = false;
            if (btn) {
                btn.disabled = isActiveQuoteCompleted();
                btn.textContent = 'Buscar cliente';
            }
        }
    };

    window.toggleNewErpClientForm = function (forceState) {
        const panel = document.getElementById('quoteNewErpClientPanel');
        const msg = document.getElementById('newErpClientMsg');
        if (!panel) return;
        const nextOpen = (typeof forceState === 'boolean') ? forceState : panel.classList.contains('hidden');
        if (nextOpen && isActiveQuoteCompleted()) return;
        panel.classList.toggle('hidden', !nextOpen);
        if (msg) {
            msg.textContent = '';
            msg.classList.add('hidden');
        }
        if (nextOpen) {
            notifyInvBackStatePush('cart_new_client_form');
            const searchInp = document.getElementById('quoteErpClientSearchInput');
            const nomInp = document.getElementById('newCliNombre');
            if (nomInp && !cleanStr(nomInp.value) && searchInp && cleanStr(searchInp.value) && !/\d{4,}/.test(searchInp.value)) {
                nomInp.value = cleanStr(searchInp.value);
            }
            if (nomInp) setTimeout(() => nomInp.focus(), 40);
        }
    };

    function showNewErpClientMsg(text, tone) {
        const el = document.getElementById('newErpClientMsg');
        if (!el) return;
        if (!text) {
            el.textContent = '';
            el.classList.add('hidden');
            return;
        }
        el.textContent = text;
        el.className = 'rounded-lg border px-3 py-2 text-[11px] font-bold ' +
            (tone === 'ok' ? 'sem-green' : (tone === 'warn' ? 'sem-yellow' : 'sem-red'));
    }

    window.submitNewErpClientLive = async function () {
        if (isGuestSession() || erpClientCreateInFlight || isActiveQuoteCompleted()) return;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            openAuthModalForStartup();
            return;
        }

        const valOf = id => cleanStr((document.getElementById(id) || {}).value);
        const nombre = valOf('newCliNombre');
        const paterno = valOf('newCliPaterno');
        const materno = valOf('newCliMaterno');
        const telefono = valOf('newCliTelefono');
        const correo = valOf('newCliCorreo');
        const empresa = valOf('newCliEmpresa');
        const rfc = valOf('newCliRfc').toUpperCase();
        const calle = valOf('newCliCalle');
        const colonia = valOf('newCliColonia');
        const cp = valOf('newCliCp');
        const ciudad = valOf('newCliCiudad');
        const estado = valOf('newCliEstado') || 'QUINTANA ROO';

        if (!nombre) {
            showNewErpClientMsg('Ingresa el nombre del cliente.', 'err');
            const nEl = document.getElementById('newCliNombre');
            if (nEl) nEl.focus();
            return;
        }
        if (!telefono) {
            showNewErpClientMsg('Ingresa el teléfono o celular del cliente.', 'err');
            const tEl = document.getElementById('newCliTelefono');
            if (tEl) tEl.focus();
            return;
        }

        const btn = document.getElementById('btnSaveNewErpClient');
        erpClientCreateInFlight = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Guardando...';
        }
        showNewErpClientMsg('Registrando cliente...', 'warn');

        try {
            const sess = enrichAdvisorLocation(activeAdvisorSession);
            const effAdvId = sess.isAdmin
                ? (cleanStr(quoteDraftMeta.erpAdvisorId) || cleanStr(sess.erpAdvisorId))
                : cleanStr(sess.erpAdvisorId);

            const recoveredTok = (typeof recoverStoredInvAuthToken === 'function')
                ? recoverStoredInvAuthToken(sess)
                : (sess.authToken || '');
            const createClientPayload = {
                authToken: recoveredTok || sess.authToken || '',
                sheetTab: sess.sheetTab || '',
                advisorEmail: sess.correo || '',
                erpStore: cleanStr(quoteDraftMeta.erpStore) || cleanStr(sess.erpStore),
                erpAdvisorId: effAdvId,
                nombre: nombre,
                paterno: paterno,
                materno: materno,
                telefono: telefono,
                celular: telefono,
                correo: correo,
                empresa: empresa,
                rfc: rfc,
                calle: calle,
                colonia: colonia,
                cp: cp,
                ciudad: ciudad,
                estado: estado
            };
            let res = await callInvWebAppPost('inv_create_erp_client', createClientPayload, 45000, true);
            if (res && !res.ok && res.retryable === true) {
                showNewErpClientMsg('Servidor ocupado · Reintentando guardar cliente...', 'warn');
                await new Promise(r => setTimeout(r, 2500));
                res = await callInvWebAppPost('inv_create_erp_client', createClientPayload, 45000, true);
            }

            const isSilentAuthReject = Boolean(res && !res.ok && !res.unavailable && !res.needsRedeploy && !res.forbidden && !cleanStr(res.error));
            if ((res && res.authRequired) || isSilentAuthReject) {
                const msgAuth = (res && res.error) || 'Confirma tu contraseña para registrar clientes.';
                showNewErpClientMsg(msgAuth, 'warn');
                promptSessionReauth(msgAuth, null);
                return;
            }

            if (!res || res.needsRedeploy || res.unavailable) {
                const rawCliErr = cleanStr(res && res.error);
                const cliTimeoutMsg = (res && res.needsRedeploy)
                    ? 'Actualiza la implementación de Apps Script para habilitar el registro de clientes.'
                    : (/abort|timeout|timed?\s*out/i.test(rawCliErr)
                        ? 'S Mueblería no respondió a tiempo al registrar el cliente. Intenta de nuevo en unos momentos.'
                        : 'No se pudo conectar con S Mueblería para registrar el cliente en este momento.');
                showNewErpClientMsg(cliTimeoutMsg, 'warn');
                return;
            }

            if (!res.ok || !res.client) {
                showNewErpClientMsg(res.error || 'No fue posible registrar al cliente.', 'err');
                return;
            }

            _erpClientSearchCache.clear();
            selectErpClientObject(res.client);
            ['newCliNombre', 'newCliPaterno', 'newCliMaterno', 'newCliTelefono', 'newCliCorreo', 'newCliEmpresa', 'newCliRfc', 'newCliCalle', 'newCliColonia', 'newCliCp', 'newCliCiudad'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            toggleNewErpClientForm(false);
        } finally {
            erpClientCreateInFlight = false;
            if (btn) {
                btn.disabled = isActiveQuoteCompleted();
                btn.textContent = 'Guardar cliente';
            }
        }
    };

    function tryPatchCartItemRowInPlace(skuKey) {
        if (isActiveQuoteCompleted()) return false;
        const wrap = document.getElementById('cartItemsContainer');
        if (!wrap || typeof wrap.querySelector !== 'function' || !cart[skuKey]) return false;
        const safeKeySel = cssEscapeSelectorVal(skuKey);
        const cardEl = wrap.querySelector('.inv-cart-item-card[data-cart-sku="' + safeKeySel + '"]');
        if (!cardEl) return false;
        const bd = computeQuoteBreakdown();
        const ln = bd.lines.find(function (x) { return x && x.key === skuKey; });
        if (!ln) return false;
        const qtyValEl = cardEl.querySelector('.inv-cart-qty-val');
        const subPriceEl = cardEl.querySelector('.inv-cart-price-sub');
        const discInpEl = cardEl.querySelector('.inv-cart-disc-input');
        if (qtyValEl) qtyValEl.textContent = String(ln.qty);
        if (subPriceEl) {
            subPriceEl.textContent = 'Importe: ' + (ln.lineSubtotal > 0 ? formatPrice(ln.lineSubtotal) : '$0.00');
        }
        if (discInpEl && (typeof document === 'undefined' || document.activeElement !== discInpEl)) {
            discInpEl.value = String(ln.discountPct || 0);
        }
        renderQuoteTotalsOnly();
        return true;
    }

    window.setCartItemDiscount = function (skuRaw, rawPct) {
        if (isGuestSession() || isActiveQuoteCompleted()) return;
        const key = String(skuRaw || '').trim().toUpperCase();
        if (!cart[key]) return;
        let pct = Number(rawPct);
        if (isNaN(pct) || !isFinite(pct)) pct = 0;
        const maxPct = getMaxDiscountPct();
        if (pct > maxPct) {
            alert('Tu cuenta (' + getAdvisorRoleInfo().puesto + ') permite un descuento máximo de ' + maxPct + '% por partida.');
        }
        pct = Math.max(0, Math.min(maxPct, pct));
        cart[key].discountPct = pct;
        saveCart();
        if (!tryPatchCartItemRowInPlace(key)) {
            renderCartItems();
        } else {
            const wrap = document.getElementById('cartItemsContainer');
            if (wrap && typeof wrap.querySelector === 'function') {
                const discInpEl = wrap.querySelector('.inv-cart-item-card[data-cart-sku="' + cssEscapeSelectorVal(key) + '"] .inv-cart-disc-input');
                if (discInpEl && Number(rawPct) > maxPct) discInpEl.value = String(pct);
            }
        }
    };

    function syncSkuCartControls(key) {
        const safeKeySel = cssEscapeSelectorVal(key);
        if (isGuestSession()) {
            const ctrlWraps = document.querySelectorAll('[data-sku-ctrl="' + safeKeySel + '"]');
            ctrlWraps.forEach(wrapEl => {
                if (wrapEl.parentNode) wrapEl.parentNode.removeChild(wrapEl);
            });
            const addBtn = document.getElementById('detAddCartBtn');
            const subBtn = document.getElementById('detSubCartBtn');
            const remAllBtn = document.getElementById('detRemoveAllCartBtn');
            if (addBtn) addBtn.classList.add('hidden');
            if (subBtn) subBtn.classList.add('hidden');
            if (remAllBtn) remAllBtn.classList.add('hidden');
            return;
        }
        const q = (!isActiveQuoteCompleted() && cart[key]) ? (Number(cart[key].qty) || 0) : 0;

        // Actualizar controles inline (- qty + / +) en fichas de portada, listado y variantes
        const ctrlWraps = document.querySelectorAll('[data-sku-ctrl="' + safeKeySel + '"]');
        ctrlWraps.forEach(wrapEl => {
            const parent = wrapEl.parentNode;
            if (!parent) return;
            const prevOnclick = wrapEl.onclick;
            const temp = document.createElement('div');
            temp.innerHTML = buildCardCartControlHtml(key);
            const nextWrap = temp.firstElementChild;
            if (nextWrap) {
                nextWrap.onclick = prevOnclick;
                parent.replaceChild(nextWrap, wrapEl);
            }
        });

        // Compatibilidad si existe algún botón simple con data-sku-btn
        const btns = document.querySelectorAll('[data-sku-btn="' + safeKeySel + '"]');
        btns.forEach(b => {
            b.textContent = q > 0 ? ('+' + q) : '+';
            b.classList.toggle('in-cart', q > 0);
        });

        if (currentDetailItem && String(currentDetailItem.s).toUpperCase() === key) {
            const addBtn = document.getElementById('detAddCartBtn');
            const subBtn = document.getElementById('detSubCartBtn');
            const remAllBtn = document.getElementById('detRemoveAllCartBtn');
            if (addBtn) {
                addBtn.textContent = q > 0 ? ('Agregar (' + q + ')') : 'Agregar';
            }
            if (subBtn) {
                subBtn.classList.toggle('hidden', q <= 0);
            }
            if (remAllBtn) {
                remAllBtn.classList.add('hidden');
            }
        }
    }

    window.addToCart = function (skuRaw, delta) {
        if (isGuestSession()) return;
        const key = String(skuRaw || '').trim().toUpperCase();
        if (!key) return;
        const stepDelta = (typeof delta === 'number' && !isNaN(delta)) ? delta : 1;
        // Si había una cotización recién terminada y se agrega un producto nuevo, abrir en automático una cotización nueva limpia
        if (isActiveQuoteCompleted()) {
            if (stepDelta <= 0) return;
            purgeCompletedAndActivateBlankDraft();
        }
        const existedBefore = Boolean(cart[key] && Number(cart[key].qty) > 0);
        const it = bySkuMap.get(key);
        if (!cart[key]) {
            if (stepDelta <= 0 || !it || !isQuotableItem(it)) return;
            if (getBodegaPisoStock(it) < 1 && typeof hasValidErpPrice === 'function' && !hasValidErpPrice(it)) return;
            cart[key] = {
                sku: it.s,
                name: cleanStr(it.n) || it.s,
                price: formatPrice(it.pr),
                qty: 0,
                discountPct: 0
            };
        } else if (it && it.pr) {
            cart[key].price = formatPrice(it.pr);
            cart[key].name = cleanStr(it.n) || cleanStr(cart[key].name) || it.s;
        }
        cart[key].qty = Math.max(0, (Number(cart[key].qty) || 0) + stepDelta);
        if (cart[key].qty <= 0) {
            delete cart[key];
        }
        saveCart();
        syncSkuCartControls(key);

        const cartModalEl = document.getElementById('cartModal');
        if (cartModalEl && cartModalEl.classList.contains('open')) {
            if (!(existedBefore && cart[key] && tryPatchCartItemRowInPlace(key))) {
                renderCartItems();
            }
        }
    };

    window.removeFromCart = function (skuRaw) {
        if (isActiveQuoteCompleted()) return;
        const key = String(skuRaw || '').trim().toUpperCase();
        if (!key || !cart[key]) return;
        delete cart[key];
        saveCart();
        syncSkuCartControls(key);

        const cartModalEl = document.getElementById('cartModal');
        if (cartModalEl && cartModalEl.classList.contains('open')) {
            renderCartItems();
        }
    };

    window.addCurrentDetailToCart = function () {
        if (!currentDetailItem) return;
        addToCart(currentDetailItem.s, 1);
    };

    window.subtractCurrentDetailFromCart = function () {
        if (!currentDetailItem) return;
        addToCart(currentDetailItem.s, -1);
    };

    window.removeCurrentDetailFromCart = function () {
        if (!currentDetailItem) return;
        removeFromCart(currentDetailItem.s);
    };

    // ------------------------------------------------------------------------
    // BOTÓN 2 DE PDF EN COTIZADOR ("Todas las claves" -> "Próximamente")
    // Visible ÚNICAMENTE para kevin.reyna@grupoanipa.com en su sesión real (oculto en Vista Asesor y para todo otro usuario)
    // ------------------------------------------------------------------------
    let _kevinQuotePdfAllKeysBtnEl = null;
    let _kevinAcceptedPdfAllKeysBtnEl = null;

    function isKevinOnlyQuotePdfAllKeysAllowed() {
        if (typeof isRealKevinOwner !== 'function' || !isRealKevinOwner()) return false;
        if (typeof isKevinAdvisorPreviewActive === 'function' && isKevinAdvisorPreviewActive()) return false;
        if (activeAdvisorSession && (activeAdvisorSession.forceAdvisorPreview || activeAdvisorSession.isGuest || activeAdvisorSession.mustChangeKey)) return false;
        return true;
    }

    window.isKevinOnlyQuotePdfAllKeysAllowed = isKevinOnlyQuotePdfAllKeysAllowed;

    window.triggerQuotePdfAllKeysSoon = function () {
        if (!isKevinOnlyQuotePdfAllKeysAllowed()) return false;
        const msg = 'Próximamente';
        if (typeof showToast === 'function') showToast(msg);
        try {
            if (typeof window !== 'undefined' && typeof window.alert === 'function') {
                window.alert(msg);
            } else if (typeof alert === 'function') {
                alert(msg);
            }
        } catch (eAl) {}
        return msg;
    };

    function hideOrRemoveKevinPdfBtn(btnEl) {
        if (!btnEl) return;
        try {
            if (btnEl.classList && typeof btnEl.classList.add === 'function') btnEl.classList.add('hidden');
            if (btnEl.style) btnEl.style.display = 'none';
            if (btnEl.parentNode && typeof btnEl.parentNode.removeChild === 'function') {
                btnEl.parentNode.removeChild(btnEl);
            }
        } catch (eRm) {}
    }

    function configureKevinQuotePdfBtn(btn, idStr, fullWidth) {
        btn.id = idStr;
        btn.type = 'button';
        btn.className = fullWidth
            ? 'w-full py-2 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider border shadow-sm transition flex items-center justify-center gap-1.5'
            : 'px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border transition inline-flex items-center justify-center gap-1.5';
        if (btn.setAttribute) {
            btn.setAttribute('type', 'button');
            btn.setAttribute('onclick', 'triggerQuotePdfAllKeysSoon()');
            btn.setAttribute('data-quote-pdf-all-keys', '1');
            btn.setAttribute('style', 'border-color:#A38251; background:#FFFFFF; color:#252C32; font-size:11px;');
        }
        if (btn.style) {
            btn.style.borderColor = '#A38251';
            btn.style.background = '#FFFFFF';
            btn.style.color = '#252C32';
            btn.style.fontSize = '11px';
            btn.style.display = fullWidth ? 'flex' : 'inline-flex';
        }
        if (btn.classList && typeof btn.classList.remove === 'function') btn.classList.remove('hidden');
        btn.textContent = '📄 PDF (Todas las claves)';
        if (!btn._kevinAllKeysBound && typeof btn.addEventListener === 'function') {
            btn._kevinAllKeysBound = true;
            btn.addEventListener('click', function (ev) {
                if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
                if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
                window.triggerQuotePdfAllKeysSoon();
            });
        }
        return btn;
    }

    function syncKevinOnlyQuotePdfAllKeysButton() {
        if (typeof document === 'undefined') return null;
        const allowed = isKevinOnlyQuotePdfAllKeysAllowed();
        const existingBarBtn = (document.getElementById && document.getElementById('btnQuotePdfAllKeysSoon')) || _kevinQuotePdfAllKeysBtnEl;
        const existingAccBtn = (document.getElementById && document.getElementById('btnDownloadErpPdfAllKeysModal')) || _kevinAcceptedPdfAllKeysBtnEl;

        if (!allowed) {
            hideOrRemoveKevinPdfBtn(existingBarBtn);
            hideOrRemoveKevinPdfBtn(existingAccBtn);
            return null;
        }

        // 1) Botón principal #btnQuotePdfAllKeysSoon en la barra/modal de PDF del Cotizador
        const anchorBtn = (document.getElementById && (
            document.getElementById('btnOpenGeneratedQuotePdfs') ||
            document.getElementById('btnRefreshGeneratedQuotePdfs') ||
            document.getElementById('btnDownloadErpPdfModal')
        )) || null;
        let barBtn = existingBarBtn;
        if (!barBtn && document.createElement) {
            barBtn = document.createElement('button');
            _kevinQuotePdfAllKeysBtnEl = barBtn;
        }
        if (barBtn) {
            configureKevinQuotePdfBtn(barBtn, 'btnQuotePdfAllKeysSoon', false);
            if (!barBtn.parentNode && anchorBtn && anchorBtn.parentNode) {
                if (typeof anchorBtn.parentNode.insertBefore === 'function') {
                    anchorBtn.parentNode.insertBefore(barBtn, anchorBtn);
                } else if (typeof anchorBtn.parentNode.appendChild === 'function') {
                    anchorBtn.parentNode.appendChild(barBtn);
                }
            }
        }

        // 2) Botón hermano en #quoteAcceptedModal junto a #btnDownloadErpPdfModal (si existe otro ancla distinto)
        const accAnchor = document.getElementById ? document.getElementById('btnDownloadErpPdfModal') : null;
        if (accAnchor && accAnchor !== anchorBtn && accAnchor.parentNode) {
            let accBtn = existingAccBtn;
            if (!accBtn && document.createElement) {
                accBtn = document.createElement('button');
                _kevinAcceptedPdfAllKeysBtnEl = accBtn;
            }
            if (accBtn) {
                configureKevinQuotePdfBtn(accBtn, 'btnDownloadErpPdfAllKeysModal', true);
                if (!accBtn.parentNode) {
                    if (typeof accAnchor.parentNode.insertBefore === 'function' && accAnchor.nextSibling) {
                        accAnchor.parentNode.insertBefore(accBtn, accAnchor.nextSibling);
                    } else if (typeof accAnchor.parentNode.appendChild === 'function') {
                        accAnchor.parentNode.appendChild(accBtn);
                    }
                }
            }
        }
        return barBtn || null;
    }

    window.syncKevinOnlyQuotePdfAllKeysButton = syncKevinOnlyQuotePdfAllKeysButton;
    window.getQuotePdfAllKeysSoonButton = function () {
        const el = (typeof document !== 'undefined' && document.getElementById && document.getElementById('btnQuotePdfAllKeysSoon')) || _kevinQuotePdfAllKeysBtnEl;
        if (!el || !isKevinOnlyQuotePdfAllKeysAllowed()) return null;
        return el;
    };

    if (typeof window.openQuoteGeneratedPdfsModal === 'function' && !window.openQuoteGeneratedPdfsModal._kevinPdfWrapped) {
        const _origOpenQuoteGeneratedPdfsModal = window.openQuoteGeneratedPdfsModal;
        const _wrappedOpenQuoteGeneratedPdfsModal = function () {
            syncKevinOnlyQuotePdfAllKeysButton();
            return _origOpenQuoteGeneratedPdfsModal.apply(this, arguments);
        };
        _wrappedOpenQuoteGeneratedPdfsModal._kevinPdfWrapped = true;
        window.openQuoteGeneratedPdfsModal = _wrappedOpenQuoteGeneratedPdfsModal;
    }

    window.openCartModal = async function () {
        if (isGuestSession()) return;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            openAuthModalForStartup();
            return;
        }
        pruneExpiredQuoteDrafts(false);
        if (!erpAdvisorsCatalog.length) {
            loadErpCatalogLiveFromSheet().then(() => populateQuoteAdvisorControls()).catch(() => {});
        }
        populateQuoteAdvisorControls();
        renderQuoteDraftsBar();
        renderCartItems();
        syncKevinOnlyQuotePdfAllKeysButton();
        applyQuoteCompletedLockUI();
        renderMyRecentQuotes(myRecentQuotesList);
        document.getElementById('cartModal').classList.add('open');
        notifyInvBackStatePush('cart_modal');
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') {
            scheduleSaveInvWorkspaceCheckpoint();
        }
        refreshMyLiveQuotesInfo();
    };

    window.closeCartModal = function () {
        if (typeof window.closeQuoteConfirmCreateModal === 'function') {
            window.closeQuoteConfirmCreateModal();
        }
        if (typeof window.closeQuoteGeneratedPdfsModal === 'function') {
            window.closeQuoteGeneratedPdfsModal();
        }
        const modalEl = document.getElementById('cartModal');
        if (modalEl) modalEl.classList.remove('open');
        // Cuando se termina una cotización y se cierra la pestaña/ventana, descartar la terminada y dejar lista únicamente una nueva cotización
        if (quoteDrafts.some(d => d && d.completed)) {
            purgeCompletedAndActivateBlankDraft();
        }
        if (typeof scheduleSaveInvWorkspaceCheckpoint === 'function') {
            scheduleSaveInvWorkspaceCheckpoint();
        }
    };

    window.clearCart = function () {
        if (isActiveQuoteCompleted()) return;
        const prevKeys = Object.keys(cart);
        cart = {};
        lastSubmittedQuoteMeta = null;
        saveCart();
        prevKeys.forEach(k => syncSkuCartControls(k));
        const statusBox = document.getElementById('quoteSystemStatusBox');
        if (statusBox) {
            statusBox.innerHTML = '';
            statusBox.classList.add('hidden');
        }
        renderCartItems();
        const inp = document.getElementById('invSearchInput');
        applyFilter(inp ? inp.value : '');
    };

    function computeQuoteBreakdown() {
        const entries = Object.values(cart);
        const lines = [];
        let sumLines = 0;
        let sumList = 0;
        const maxPct = getMaxDiscountPct();

        for (let i = 0; i < entries.length; i++) {
            const row = entries[i];
            const key = String(row.sku || '').toUpperCase();
            const liveIt = bySkuMap.get(key);
            const rawCartName = (row.name && String(row.name).trim().toUpperCase() !== key) ? row.name : '';
            const itemName = stripDimensionsFromProductText((liveIt && cleanStr(liveIt.n)) || rawCartName) || 'PRODUCTO COTIZADO';
            const itemPriceStr = (liveIt && formatPrice(liveIt.pr)) || formatPrice(row.price);
            const unitList = parsePriceNum(itemPriceStr);
            const qty = Math.max(1, Number(row.qty) || 1);
            const discPct = Math.max(0, Math.min(maxPct, Number(row.discountPct) || 0));
            const unitFinal = unitList * (1 - (discPct / 100));
            const lineSubtotal = unitFinal * qty;
            sumLines += lineSubtotal;
            sumList += unitList * qty;

            lines.push({
                key: key,
                sku: row.sku,
                name: itemName,
                qty: qty,
                discountPct: discPct,
                unitList: unitList,
                unitFinal: unitFinal,
                lineSubtotal: lineSubtotal,
                photoUrl: liveIt ? photoUrlForItem(liveIt) : '',
                measures: liveIt ? cleanStr(liveIt.m) : '',
                variant: liveIt ? cleanStr(liveIt.vr) : ''
            });
        }

        // El descuento total (partidas + descuento extra en $) no puede superar el % permitido en la columna Descuento
        const minAllowedTotal = sumList * (1 - (maxPct / 100));
        const maxExtraAllowed = Math.max(0, Math.floor((sumLines - minAllowedTotal) * 100) / 100);
        const requestedExtra = Math.max(0, Number(quoteDraftMeta.extraDiscount) || 0);
        const extraDiscount = Math.min(requestedExtra, maxExtraAllowed);
        const totalWithIva = Math.max(0, sumLines - extraDiscount);
        const subtotalNoIva = totalWithIva / 1.16;
        const ivaAmount = totalWithIva - subtotalNoIva;

        return {
            lines: lines,
            sumLines: sumLines,
            sumList: sumList,
            maxPct: maxPct,
            maxExtraAllowed: maxExtraAllowed,
            requestedExtra: requestedExtra,
            extraDiscount: extraDiscount,
            subtotalNoIva: subtotalNoIva,
            ivaAmount: ivaAmount,
            totalWithIva: totalWithIva
        };
    }

    function renderQuoteTotalsOnly() {
        const totalBar = document.getElementById('cartTotalBar');
        const subEl = document.getElementById('quoteSubtotalNoIva');
        const ivaEl = document.getElementById('quoteIvaAmount');
        const totalAmtEl = document.getElementById('cartTotalAmount');
        const limitEl = document.getElementById('quoteDiscountLimitInfo');
        const bd = computeQuoteBreakdown();

        if (!bd.lines.length) {
            if (totalBar) totalBar.classList.add('hidden');
            return;
        }
        if (totalBar) totalBar.classList.remove('hidden');
        if (limitEl) {
            const role = getAdvisorRoleInfo();
            const effPct = bd.sumList > 0 ? ((bd.sumList - bd.totalWithIva) / bd.sumList) * 100 : 0;
            const promoSuffix = (!role.isManager && isAdvisorDiscount30Active() && role.maxPct === ADVISOR_PROMO_MAX_DISCOUNT_PCT)
                ? ' (vigente hasta 30/11/2026)'
                : '';
            let html = 'Puesto: <strong>' + escapeHtml(role.puesto) + '</strong> · Descuento autorizado: <strong>' + role.maxPct + '%' + promoSuffix + '</strong>' +
                ' · Descuento aplicado: <strong>' + effPct.toFixed(1) + '%</strong>';
            if (bd.requestedExtra > bd.extraDiscount + 0.004) {
                html += '<div style="color:#991B1B;margin-top:3px;">El descuento extra se ajustó a ' + escapeHtml(formatPrice(bd.extraDiscount) || '$0.00') +
                    ' para no superar el ' + role.maxPct + '% autorizado.</div>';
            }
            limitEl.innerHTML = html;
        }
        if (subEl) subEl.textContent = formatPrice(bd.subtotalNoIva) || '$0.00';
        if (ivaEl) ivaEl.textContent = formatPrice(bd.ivaAmount) || '$0.00';
        if (totalAmtEl) totalAmtEl.textContent = formatPrice(bd.totalWithIva) || '$0.00';
    }

    function renderCartItems() {
        syncKevinOnlyQuotePdfAllKeysButton();
        const wrap = document.getElementById('cartItemsContainer');
        const countLbl = document.getElementById('quoteItemsCountLabel');
        if (!wrap) return;

        const locked = isActiveQuoteCompleted();

        const bd = computeQuoteBreakdown();
        if (countLbl) {
            countLbl.textContent = bd.lines.length + (bd.lines.length === 1 ? ' partida' : ' partidas');
            countLbl.style.color = '#252C32';
        }

        if (!bd.lines.length) {
            wrap.innerHTML = '<div class="text-center py-6 rounded-xl border text-[11px] font-semibold opacity-60" style="border-color:#E8E4DE;">No hay productos agregados a la plantilla de cotización.</div>';
            renderQuoteTotalsOnly();
            return;
        }

        const disAttr = locked ? ' disabled' : '';
        wrap.innerHTML = bd.lines.map((ln, idx) => {
            const unitStr = ln.unitList > 0 ? formatPrice(ln.unitList) : 'Sin precio';
            const lineSubStr = ln.lineSubtotal > 0 ? formatPrice(ln.lineSubtotal) : '$0.00';
            const skuLabel = cleanStr(ln.sku || ln.key);
            return '<div class="inv-cart-item-card" data-cart-sku="' + escapeHtml(ln.key) + '">' +
                '<div class="inv-cart-item-main" data-inv-act="cart-open-detail" data-sku="' + escapeHtml(ln.key) + '">' +
                    (function () { const liveIt = bySkuMap.get(ln.key); return liveIt ? buildThumbHtml(liveIt, { compact: true }) : ''; })() +
                    '<div class="inv-cart-item-info">' +
                        '<div class="inv-cart-item-title">' +
                            '<span class="inv-cart-item-num">' + (idx + 1) + '.</span>' +
                            escapeHtml(ln.name) +
                        '</div>' +
                        (skuLabel ? ('<span class="inv-cart-item-sku">SKU: ' + escapeHtml(skuLabel) + '</span>') : '') +
                        '<div class="inv-cart-item-prices">' +
                            '<span class="inv-cart-price-list">P. Lista: ' + escapeHtml(unitStr) + '</span>' +
                            '<span class="inv-cart-price-sub">Importe: ' + escapeHtml(lineSubStr) + '</span>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="inv-cart-item-controls">' +
                    '<div class="inv-cart-item-disc" title="Descuento">' +
                        '<span class="inv-cart-disc-label">Desc% <span class="inv-cart-disc-max">(máx ' + bd.maxPct + ')</span></span>' +
                        '<input type="number" inputmode="decimal" min="0" max="' + bd.maxPct + '" step="0.5" value="' + (ln.discountPct || 0) + '"' + disAttr + ' ' +
                               'data-inv-change="cart-discount" data-sku="' + escapeHtml(ln.key) + '" ' +
                               'aria-label="Descuento porcentaje" ' +
                               'class="inv-cart-disc-input">' +
                    '</div>' +
                    (locked
                        ? ('<span class="inv-cart-locked-qty">Cant: ' + ln.qty + '</span>')
                        : ('<div class="inv-cart-item-qty-group">' +
                            '<button type="button" title="Restar 1" aria-label="Restar 1" data-inv-act="cart-qty" data-delta="-1" data-sku="' + escapeHtml(ln.key) + '" class="inv-cart-qty-btn">−</button>' +
                            '<span class="inv-cart-qty-val">' + ln.qty + '</span>' +
                            '<button type="button" title="Sumar 1" aria-label="Sumar 1" data-inv-act="cart-qty" data-delta="1" data-sku="' + escapeHtml(ln.key) + '" class="inv-cart-qty-btn is-plus">+</button>' +
                            '<button type="button" title="Quitar" aria-label="Quitar producto" data-inv-act="cart-remove" data-sku="' + escapeHtml(ln.key) + '" class="inv-cart-remove-btn">✕</button>' +
                        '</div>')) +
                '</div>' +
            '</div>';
        }).join('');

        if (window.CreataGuard && typeof window.CreataGuard.protectImages === 'function') {
            window.CreataGuard.protectImages(wrap);
        }
        renderQuoteTotalsOnly();
    }

    function buildQuoteItemStockBreakdownClient(liveIt) {
        if (!liveIt || !Array.isArray(liveIt.st) || !liveIt.st.length) return null;
        const out = {
            modelo: cleanStr(liveIt.mo),
            cedis_bodega: 0,
            cedis_piso: 0,
            casa_bodega: 0,
            casa_piso: 0,
            ptc_bodega: 0,
            ptc_piso: 0,
            colosio_bodega: 0,
            colosio_piso: 0,
            playa_bodega: 0,
            playa_piso: 0
        };
        let matchedAny = false;
        for (let w = 0; w < WAREHOUSES.length && w < liveIt.st.length; w++) {
            const lbl = String(WAREHOUSES[w] || '').trim().toUpperCase();
            if (!lbl || isLpptWarehouse(lbl)) continue;
            const val = Math.max(0, Number(liveIt.st[w]) || 0);
            const isPiso = /PISO/.test(lbl);
            if (/CEDIS/.test(lbl)) {
                if (isPiso) out.cedis_piso += val;
                else out.cedis_bodega += val;
                matchedAny = true;
            } else if (/CASA\s*CREATA|BONAMPAK/.test(lbl)) {
                if (isPiso) out.casa_piso += val;
                else out.casa_bodega += val;
                matchedAny = true;
            } else if (/PUERTO\s*CANCUN|\bPTC\b/.test(lbl)) {
                if (isPiso) out.ptc_piso += val;
                else out.ptc_bodega += val;
                matchedAny = true;
            } else if (/COLOSIO|COLOCIO|OUTLET/.test(lbl)) {
                if (isPiso) out.colosio_piso += val;
                else out.colosio_bodega += val;
                matchedAny = true;
            } else if (/PLAYA/.test(lbl)) {
                if (isPiso) out.playa_piso += val;
                else out.playa_bodega += val;
                matchedAny = true;
            }
        }
        return matchedAny ? out : null;
    }

    function collectQuoteSubmissionPayload(sendToErp) {
        if (!isActiveQuoteCompleted()) {
            saveQuoteDraftMeta();
        }
        const bd = computeQuoteBreakdown();
        const sess = activeAdvisorSession ? enrichAdvisorLocation(activeAdvisorSession) : null;
        const isAdmin = isEffectiveAdminSession();
        const previewStore = isKevinAdvisorPreviewActive() ? getKevinAdvisorPreviewStore() : '';
        const erpStore = isAdmin
            ? (cleanStr(quoteDraftMeta.erpStore) || (sess && sess.erpStore) || 'CEDIS')
            : (previewStore || (sess && sess.erpStore) || 'CREATA PUERTO CANCUN');
        const isProy = /PROYECTO/i.test(erpStore) || (!isAdmin && !previewStore && !!(sess && sess.isProyecto));
        const prefix = getStoreFolioPrefix(erpStore, previewStore ? '' : (sess && sess.orderPrefix));
        const erpAdvisorLabel = isAdmin
            ? (cleanStr(quoteDraftMeta.erpAdvisorLabel) || (sess && sess.erpAdvisorLabel) || ((sess ? (sess.nombre || sess.correo).toUpperCase() : '') + ' | ' + erpStore))
            : ((sess && sess.erpAdvisorLabel) || (sess ? ((sess.nombre || sess.correo).toUpperCase() + ' | ' + erpStore) : ''));
        const erpAdvisorId = isAdmin
            ? (cleanStr(quoteDraftMeta.erpAdvisorId) || extractErpIdFromLabel(erpAdvisorLabel) || (sess && sess.erpAdvisorId) || '')
            : ((sess && sess.erpAdvisorId) || extractErpIdFromLabel(erpAdvisorLabel) || '');

        const editingQuoteId = cleanStr(quoteDraftMeta.editingQuoteId);
        const editingFolio = cleanStr(quoteDraftMeta.editingFolio);
        const activeFolio = editingFolio
            || (lastSubmittedQuoteMeta && lastSubmittedQuoteMeta.folio)
            || (lastSubmittedQuoteMeta && lastSubmittedQuoteMeta.orderCode)
            || getEstimatedStoreFolio(erpStore, prefix);

        return {
            sendToErp: !!sendToErp,
            editingQuoteId: editingQuoteId,
            editingFolio: editingFolio,
            authToken: sess ? (sess.authToken || '') : '',
            sheetTab: sess ? (sess.sheetTab || '') : '',
            advisorEmail: sess ? sess.correo : '',
            advisorName: sess ? sess.nombre : '',
            branchLabel: isAdmin ? erpStore : (sess ? sess.branchLabel : ''),
            orderPrefix: prefix,
            orderCode: activeFolio,
            quoteType: isProy ? 'PROYECTO' : (isAdmin ? 'ADMINISTRATIVO' : (sess ? sess.quoteType : 'SUCURSAL')),
            isProyecto: isProy,
            isAdmin: isAdmin,
            erpStore: erpStore,
            erpAdvisorLabel: erpAdvisorLabel,
            erpAdvisorId: erpAdvisorId,
            categoryLabel: FIXED_QUOTE_CATEGORY_LABEL,
            clientMode: FIXED_QUOTE_CLIENT_MODE,
            clientName: cleanStr(quoteDraftMeta.clientName) || (isProy ? 'PROYECTO CREATA' : 'PROSPECTO EN TIENDA'),
            clientPhone: cleanStr(quoteDraftMeta.clientPhone),
            clientEmail: cleanStr(quoteDraftMeta.clientEmail),
            erpClientId: Number(quoteDraftMeta.erpClientId) || 0,
            erpLeadId: Number(quoteDraftMeta.erpLeadId) || 0,
            deliveryDate: isoDateToDMY(quoteDraftMeta.deliveryDateIso || getDefaultDeliveryIsoDate()),
            notes: cleanStr(quoteDraftMeta.notes),
            extraDiscount: bd.extraDiscount,
            items: bd.lines.map(ln => {
                const liveIt = bySkuMap.get(String(ln.key || ln.sku || '').trim().toUpperCase());
                const stockBreakdown = buildQuoteItemStockBreakdownClient(liveIt);
                const itemOut = {
                    sku: ln.sku,
                    name: ln.name,
                    qty: ln.qty,
                    discountPct: ln.discountPct,
                    unitList: ln.unitList,
                    lineSubtotal: ln.lineSubtotal
                };
                const modStr = cleanStr(liveIt && liveIt.mo);
                if (modStr) itemOut.model = modStr;
                if (stockBreakdown) itemOut.stockBreakdown = stockBreakdown;
                return itemOut;
            }),
            breakdown: bd
        };
    }

    const INV_PDF_DOC_NAME_PREF_KEY = 'creata_inv_pdf_doc_name_v1';
    const DEFAULT_PDF_DOC_PREFIX = 'CREATA-muebles-cotización';

    function readPdfDocNamePrefs() {
        const def = {
            prefix: DEFAULT_PDF_DOC_PREFIX,
            includeFolio: true,
            includeClient: true
        };
        try {
            const raw = localStorage.getItem(INV_PDF_DOC_NAME_PREF_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return def;
            const cleanPfx = sanitizePdfDocPrefix(parsed.prefix);
            return {
                prefix: cleanPfx || DEFAULT_PDF_DOC_PREFIX,
                includeFolio: parsed.includeFolio !== false,
                includeClient: parsed.includeClient !== false
            };
        } catch (e) {
            return def;
        }
    }

    function sanitizePdfDocPrefix(raw) {
        return String(raw || '')
            .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ')
            .replace(/\s+/g, '-')
            .replace(/\.pdf$/i, '')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60);
    }

    function buildFormalQuotePdfFileName(folio, clientName, overridePrefs) {
        const prefs = overridePrefs || readPdfDocNamePrefs();
        const basePrefix = sanitizePdfDocPrefix(prefs.prefix) || DEFAULT_PDF_DOC_PREFIX;
        const cleanFolio = cleanStr(folio).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'CREATA';
        const cleanClient = cleanStr(clientName)
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
            .slice(0, 32);
        const parts = [basePrefix];
        if (prefs.includeFolio !== false && cleanFolio) parts.push(cleanFolio);
        if (prefs.includeClient !== false && cleanClient) parts.push(cleanClient);
        return parts.join('_') + '.pdf';
    }

    function buildFormattedQuoteText(payload) {
        const bd = payload.breakdown;
        const officialFolio = (lastSubmittedQuoteMeta && lastSubmittedQuoteMeta.folio) || payload.orderCode || '';
        const lines = [
            'CREATA-muebles-cotización',
            'Folio: ' + officialFolio,
            'Sucursal: ' + payload.erpStore,
            'Asesor: ' + (payload.erpAdvisorLabel || payload.advisorName || ''),
            'Cliente: ' + payload.clientName,
            payload.clientPhone ? ('Teléfono: ' + payload.clientPhone) : '',
            payload.clientEmail ? ('Correo: ' + payload.clientEmail) : '',
            'Entrega: ' + payload.deliveryDate,
            payload.notes ? ('Notas: ' + payload.notes) : '',
            '----------------------------------------',
            'PARTIDAS:'
        ].filter(Boolean);

        bd.lines.forEach((ln, i) => {
            const discTxt = ln.discountPct > 0 ? (' (-' + ln.discountPct + '%)') : '';
            lines.push(
                (i + 1) + '. ' + ln.name +
                ' | Cant: ' + ln.qty +
                ' | P. Lista: ' + (formatPrice(ln.unitList) || '$0.00') +
                discTxt +
                ' | Importe: ' + (formatPrice(ln.lineSubtotal) || '$0.00')
            );
        });

        lines.push('----------------------------------------');
        if (bd.extraDiscount > 0) {
            lines.push('Descuento: -' + formatPrice(bd.extraDiscount));
        }
        lines.push('Subtotal: ' + (formatPrice(bd.subtotalNoIva) || '$0.00'));
        lines.push('IVA (16%): ' + (formatPrice(bd.ivaAmount) || '$0.00'));
        lines.push('TOTAL: ' + (formatPrice(bd.totalWithIva) || '$0.00'));
        return lines.join('\n');
    }

    window.copyCartSummary = function () {
        const bd = computeQuoteBreakdown();
        if (!bd.lines.length) return;
        const payload = collectQuoteSubmissionPayload(false);
        const text = buildFormattedQuoteText(payload);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            Promise.resolve(navigator.clipboard.writeText(text)).catch(() => {});
        }
        const btn = document.getElementById('copyCartBtn');
        if (btn) {
            const prev = btn.textContent;
            btn.textContent = '✓ Copiado';
            setTimeout(() => { btn.textContent = prev; }, 1100);
        }
    };

    let lastAcceptedQuoteSnapshot = null;

    function openPrintableQuoteWindow(payload, submittedMeta) {
        if (!payload || !payload.breakdown || !Array.isArray(payload.breakdown.lines) || !payload.breakdown.lines.length) return;
        const bd = payload.breakdown;
        const todayStr = formatDateDMY(new Date());
        const rawLogoSrc = String(window.CREATA_LOGO_B64 || '').trim();
        const safeLogoSrc = (rawLogoSrc &&
            !/[\u0000-\u001f\u007f"'<>\\]/.test(rawLogoSrc) &&
            (
                /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(rawLogoSrc) ||
                (!/^\/\//.test(rawLogoSrc) && !/(?:^|\/)\.\.(?:\/|\?|$)/.test(rawLogoSrc) && /^[a-z0-9_./-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(rawLogoSrc))
            ))
            ? rawLogoSrc
            : '';
        const folioTxt = (submittedMeta && submittedMeta.folio) || payload.orderCode || '';
        const docHeading = 'CREATA-muebles-cotización';

        const rowsHtml = bd.lines.map((ln, idx) => {
            const rawQty = Number(ln && ln.qty);
            const safeQty = Number.isFinite(rawQty) ? Math.max(0, Math.round(rawQty)) : 0;
            const rawDisc = Number(ln && ln.discountPct);
            const safeDisc = Number.isFinite(rawDisc) ? Math.max(0, Math.min(100, rawDisc)) : 0;
            const safeDiscLabel = safeDisc > 0 ? (Number(safeDisc.toFixed(2)) + '%') : '0%';
            const rawPhotoUrl = String((ln && ln.photoUrl) || '').trim();
            const safePhotoUrl = (rawPhotoUrl &&
                !/[\u0000-\u001f\u007f"'<>\\]/.test(rawPhotoUrl) &&
                (
                    /^https?:\/\/\S+$/i.test(rawPhotoUrl) ||
                    /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(rawPhotoUrl) ||
                    (!/^[a-z][a-z0-9+.-]*:/i.test(rawPhotoUrl) && !/^\/\//.test(rawPhotoUrl) && !/(?:^|\/)\.\.(?:\/|\?|$)/.test(rawPhotoUrl) && /^(?:\.?\/)?[^:?#]+(?:\?[^#]*)?$/.test(rawPhotoUrl))
                ))
                ? rawPhotoUrl
                : '';
            return '<tr>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:center;">' + (idx + 1) + '</td>' +
                '<td style="padding:6px;border-bottom:1px solid #E6E1D8;text-align:center;">' +
                    (safePhotoUrl ? ('<img src="' + escapeHtml(safePhotoUrl) + '" width="64" height="64" loading="lazy" decoding="async" style="width:64px;height:64px;object-fit:contain;border:1px solid #E6E1D8;border-radius:6px;background:#FFF;">') : '') +
                '</td>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;font-weight:600;">' + escapeHtml(ln.name) +
                    (ln.measures ? ('<div style="font-size:10px;color:#6F6860;margin-top:2px;font-weight:400;">Medidas: ' + escapeHtml(ln.measures) + '</div>') : '') +
                '</td>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:center;font-weight:700;">' + safeQty + '</td>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:right;">' + escapeHtml(formatPrice(ln.unitList) || '$0.00') + '</td>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:center;">' + escapeHtml(safeDiscLabel) + '</td>' +
                '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:right;font-weight:700;">' + escapeHtml(formatPrice(ln.lineSubtotal) || '$0.00') + '</td>' +
            '</tr>';
        }).join('');

        const printableHtml =
            '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>' + escapeHtml(docHeading) + (folioTxt ? (' — ' + escapeHtml(folioTxt)) : '') + ' — ' + escapeHtml(payload.clientName) + '</title>' +
            '<link href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700;800&display=swap" rel="stylesheet">' +
            '<style>body{font-family:"Raleway",sans-serif;color:#1A1816;margin:28px;font-size:12px;} ' +
            'table{width:100%;border-collapse:collapse;margin-top:16px;} th{background:#1A1816;color:#FFF;padding:9px 8px;text-transform:uppercase;font-size:11px;letter-spacing:0.04em;} ' +
            '.box{border:1px solid #E6E1D8;border-radius:10px;padding:12px 14px;margin-top:12px;background:#F8F6F2;} ' +
            '@media print{.no-print{display:none!important;}}</style></head><body>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;background:#1A1816;color:#FFF;padding:16px 20px;border-radius:12px;">' +
                '<div>' + (safeLogoSrc ? ('<img src="' + escapeHtml(safeLogoSrc) + '" width="138" height="48" decoding="async" fetchpriority="high" style="height:48px;object-fit:contain;filter:brightness(0) invert(1);">') : '<strong>CREATA MUEBLES</strong>') + '</div>' +
                '<div style="text-align:right;">' +
                    '<div style="font-size:15px;font-weight:800;letter-spacing:0.04em;">' + escapeHtml(docHeading) + '</div>' +
                    '<div style="color:#DFCCB2;font-size:11px;margin-top:3px;">Folio: <strong>' + escapeHtml(folioTxt) + '</strong></div>' +
                    '<div style="color:#DFCCB2;font-size:11px;margin-top:2px;">Fecha: ' + escapeHtml(todayStr) + ' · ' + escapeHtml(payload.erpStore) + '</div>' +
                '</div>' +
            '</div>' +
            '<div class="box" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
                '<div><strong>Cliente:</strong> ' + escapeHtml(payload.clientName) + '</div>' +
                '<div><strong>Sucursal:</strong> ' + escapeHtml(payload.erpStore) + '</div>' +
                '<div><strong>Teléfono:</strong> ' + escapeHtml(payload.clientPhone || 'Por definir') + '</div>' +
                '<div><strong>Entrega:</strong> ' + escapeHtml(payload.deliveryDate) + '</div>' +
                (payload.clientEmail ? ('<div><strong>Correo:</strong> ' + escapeHtml(payload.clientEmail) + '</div>') : '') +
                '<div><strong>Asesor:</strong> ' + escapeHtml(payload.erpAdvisorLabel || payload.advisorName) + '</div>' +
                (payload.notes ? ('<div style="grid-column:span 2;"><strong>Notas:</strong> ' + escapeHtml(payload.notes) + '</div>') : '') +
            '</div>' +
            '<table><thead><tr><th>#</th><th>Imagen</th><th style="text-align:left;">Descripción</th><th>Cant.</th><th style="text-align:right;">Precio Lista</th><th>% Desc.</th><th style="text-align:right;">Importe</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody></table>' +
            '<div style="margin-left:auto;max-width:300px;margin-top:16px;border:1px solid #E6E1D8;border-radius:10px;padding:12px 14px;background:#F8F6F2;">' +
                (bd.extraDiscount > 0 ? ('<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Descuento:</span><strong>-' + escapeHtml(formatPrice(bd.extraDiscount)) + '</strong></div>') : '') +
                '<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Subtotal:</span><strong>' + escapeHtml(formatPrice(bd.subtotalNoIva) || '$0.00') + '</strong></div>' +
                '<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span>IVA (16%):</span><strong>' + escapeHtml(formatPrice(bd.ivaAmount) || '$0.00') + '</strong></div>' +
                '<div style="display:flex;justify-content:space-between;border-top:1px solid #E6E1D8;padding-top:8px;font-size:14px;font-weight:800;color:#9E7B4F;"><span>TOTAL:</span><span>' + escapeHtml(formatPrice(bd.totalWithIva) || '$0.00') + '</span></div>' +
            '</div>' +
            '<div class="no-print" style="margin-top:20px;text-align:right;">' +
                '<button onclick="window.print()" style="background:#9E7B4F;color:#FFF;border:none;padding:10px 20px;border-radius:999px;font-weight:800;cursor:pointer;text-transform:uppercase;">Imprimir / Guardar PDF</button>' +
            '</div>' +
            '</body></html>';

        const win = window.open('', '_blank');
        if (win && win.document) {
            win.document.write(printableHtml);
            win.document.close();
            return;
        }
        // Fallback sin pop-up para Safari iOS/iPadOS cuando bloquea window.open: imprimir mediante iframe oculto
        try {
            const printFrame = document.createElement('iframe');
            printFrame.setAttribute('aria-hidden', 'true');
            printFrame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
            document.body.appendChild(printFrame);
            const fDoc = printFrame.contentDocument || (printFrame.contentWindow && printFrame.contentWindow.document);
            if (fDoc) {
                fDoc.open();
                fDoc.write(printableHtml);
                fDoc.close();
                setTimeout(() => {
                    try {
                        if (printFrame.contentWindow) {
                            printFrame.contentWindow.focus();
                            printFrame.contentWindow.print();
                        }
                    } catch (ePr) {}
                    setTimeout(() => {
                        if (printFrame.parentNode) printFrame.parentNode.removeChild(printFrame);
                    }, 3000);
                }, 350);
            }
        } catch (eFrame) {}
    }

    window.printQuoteTemplate = function () {
        const bd = computeQuoteBreakdown();
        if (!bd.lines.length) return;
        const payload = collectQuoteSubmissionPayload(false);
        openPrintableQuoteWindow(payload, lastSubmittedQuoteMeta);
    };

    window.closeQuoteConfirmCreateModal = function () {};
    window.confirmCreateQuoteInErp = function () {
        window.submitQuoteToSystem(true, true);
    };

    function setAcceptedModalPdfStatus(tone, htmlText) {
        const stEl = document.getElementById('quoteAcceptedPdfStatus');
        if (!stEl) return;
        if (!htmlText) {
            stEl.innerHTML = '';
            stEl.classList.add('hidden');
            return;
        }
        if (tone === 'ok') {
            stEl.style.background = '#ECFDF5';
            stEl.style.borderColor = '#6EE7B7';
            stEl.style.color = '#065F46';
        } else if (tone === 'warn') {
            stEl.style.background = '#FFFBEB';
            stEl.style.borderColor = '#FDE68A';
            stEl.style.color = '#92400E';
        } else {
            stEl.style.background = '#FEF2F2';
            stEl.style.borderColor = '#FECACA';
            stEl.style.color = '#991B1B';
        }
        stEl.innerHTML = htmlText;
        stEl.classList.remove('hidden');
    }

    const ACCEPTED_QUOTE_MODAL_STORAGE_KEY = 'creata_inv_accepted_quote_modal_v1';
    let erpPdfDownloadPromise = null;
    let erpPdfDownloadKey = '';
    let erpPdfWantBrowserDownload = false;

    function base64ToPdfBlob(base64Str) {
        const cleanB64 = String(base64Str || '').replace(/\s+/g, '');
        const binaryStr = window.atob(cleanB64);
        const len = binaryStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
        }
        return new Blob([bytes], { type: 'application/pdf' });
    }

    function isAppleTouchDeviceForPdf() {
        try {
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? String(navigator.userAgent) : '';
            const platform = (typeof navigator !== 'undefined' && navigator.platform) ? String(navigator.platform) : '';
            const touchPts = (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints)) || 0;
            return /iPad|iPhone|iPod/i.test(ua) || (/MacIntel/i.test(platform) && touchPts > 1);
        } catch (e) {
            return false;
        }
    }

    function getAndroidPdfBridgeForInv() {
        try {
            if (typeof window === 'undefined') return null;
            if (window.AndroidPdfBridge) return window.AndroidPdfBridge;
            if (window.parent && window.parent !== window && window.parent.AndroidPdfBridge) return window.parent.AndroidPdfBridge;
            if (window.top && window.top !== window && window.top.AndroidPdfBridge) return window.top.AndroidPdfBridge;
        } catch (e) {}
        return null;
    }

    let lastGeneratedPdfBlobState = null;

    window.openLastGeneratedPdfFallback = function () {
        if (!lastGeneratedPdfBlobState || !lastGeneratedPdfBlobState.blob) return false;
        const { blob, url, name, base64 } = lastGeneratedPdfBlobState;
        const androidBridge = getAndroidPdfBridgeForInv();
        if (androidBridge && typeof androidBridge.viewPdf === 'function' && base64) {
            try {
                androidBridge.viewPdf(base64, name);
                return true;
            } catch (eBrView) {}
        }
        if (typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
            try {
                const pdfFile = new File([blob], name, { type: 'application/pdf' });
                if (navigator.canShare({ files: [pdfFile] })) {
                    navigator.share({ files: [pdfFile], title: name }).catch(function () {
                        try { window.open(url, '_blank', 'noopener'); } catch (e2) {}
                    });
                    return true;
                }
            } catch (eShare) {}
        }
        try {
            const opened = window.open(url, '_blank', 'noopener');
            if (!opened) window.location.href = url;
            return true;
        } catch (eOpen) {
            return false;
        }
    };

    function showIosPdfManualActionPrompt(finalName) {
        const actionHtml =
            '<div>📄 PDF listo: <strong>' + escapeHtml(finalName) + '</strong> ' +
            '<button type="button" onclick="openLastGeneratedPdfFallback()" style="margin-left:6px;padding:4px 10px;border-radius:999px;border:none;background:#1A1816;color:#FFF;font-weight:800;cursor:pointer;">Abrir / Guardar PDF</button></div>';
        const modalEl = document.getElementById('quoteAcceptedModal');
        if (modalEl && modalEl.classList.contains('open')) {
            setAcceptedModalPdfStatus('ok', actionHtml);
        } else {
            renderQuoteStatusBanner('ok', actionHtml);
        }
    }

    function triggerBase64PdfBrowserDownload(base64Str, fileName) {
        const cleanB64 = String(base64Str || '').replace(/\s+/g, '');
        const blob = base64ToPdfBlob(cleanB64);
        const safeName = cleanStr(fileName) || 'CREATA-muebles-cotización.pdf';
        const finalName = /\.pdf$/i.test(safeName) ? safeName : (safeName + '.pdf');

        if (lastGeneratedPdfBlobState && lastGeneratedPdfBlobState.url) {
            try { URL.revokeObjectURL(lastGeneratedPdfBlobState.url); } catch (eRev) {}
        }
        const blobUrl = URL.createObjectURL(blob);
        lastGeneratedPdfBlobState = { blob: blob, url: blobUrl, name: finalName, base64: cleanB64 };

        const androidBridge = getAndroidPdfBridgeForInv();
        if (androidBridge && typeof androidBridge.savePdf === 'function' && cleanB64) {
            try {
                androidBridge.savePdf(cleanB64, finalName, false);
                return blob;
            } catch (eBrSave) {}
        }

        // En iPhone/iPad (Safari y PWA standalone), <a download> sobre blob tras await suele ignorarse o bloquearse:
        // priorizar Hoja de Compartir nativa de iOS y ofrecer botón síncrono si el gesto expiró.
        const isIosStandalone = typeof navigator !== 'undefined' && navigator.standalone === true;
        const isAppleTouch = isIosStandalone || isAppleTouchDeviceForPdf();
        if (isAppleTouch && typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
            try {
                const pdfFile = new File([blob], finalName, { type: 'application/pdf' });
                if (navigator.canShare({ files: [pdfFile] })) {
                    navigator.share({ files: [pdfFile], title: finalName }).catch(function (err) {
                        if (err && err.name === 'AbortError') return;
                        showIosPdfManualActionPrompt(finalName);
                    });
                    return blob;
                }
            } catch (eIosShare) {}
        }

        const link = document.createElement('a');
        link.href = blobUrl;
        if (isAppleTouch) {
            link.target = '_blank';
        } else {
            link.download = finalName;
        }
        link.rel = 'noopener';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
            if (link.parentNode) link.parentNode.removeChild(link);
        }, 250);
        if (isAppleTouch) {
            showIosPdfManualActionPrompt(finalName);
        }
        setTimeout(() => {
            if (lastGeneratedPdfBlobState && lastGeneratedPdfBlobState.url === blobUrl) return;
            try { URL.revokeObjectURL(blobUrl); } catch (e) {}
        }, 60000);
        return blob;
    }

    function persistAcceptedQuoteModalCheckpoint() {
        try {
            if (!lastAcceptedQuoteSnapshot || !lastAcceptedQuoteSnapshot.payload) {
                localStorage.removeItem(ACCEPTED_QUOTE_MODAL_STORAGE_KEY);
                return;
            }
            const copy = {
                ts: Date.now(),
                payload: lastAcceptedQuoteSnapshot.payload,
                submittedMeta: lastAcceptedQuoteSnapshot.submittedMeta || null,
                isQueued: !!lastAcceptedQuoteSnapshot.isQueued,
                clientPhone: cleanStr(lastAcceptedQuoteSnapshot.clientPhone || (lastAcceptedQuoteSnapshot.payload && lastAcceptedQuoteSnapshot.payload.clientPhone)),
                pdfFileName: cleanStr(lastAcceptedQuoteSnapshot.pdfFileName),
                pdfDriveUrl: cleanStr(lastAcceptedQuoteSnapshot.pdfDriveUrl),
                pdfDownloadUrl: cleanStr(lastAcceptedQuoteSnapshot.pdfDownloadUrl)
            };
            localStorage.setItem(ACCEPTED_QUOTE_MODAL_STORAGE_KEY, JSON.stringify(copy));
        } catch (e) {}
    }

    function clearAcceptedQuoteModalCheckpoint() {
        try {
            localStorage.removeItem(ACCEPTED_QUOTE_MODAL_STORAGE_KEY);
        } catch (e) {}
    }

    window.downloadOriginalErpQuotePdf = async function (opts) {
        const o = opts || {};
        if (isGuestSession()) return false;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            if (!o.autoTriggered) openAuthModalForStartup();
            return false;
        }

        const qid = cleanStr(o.quoteId);
        const rawFolio = cleanStr(o.folio);
        const folio = (!/^(EN PROCESO|PENDIENTE)$/i.test(rawFolio) && !/^ID-\d+$/i.test(rawFolio)) ? rawFolio : '';
        const qidClean = qid || ((/^ID-(\d+)$/i.test(rawFolio)) ? rawFolio.replace(/^ID-/i, '') : '');
        const uid = cleanStr(o.erpUserId || activeAdvisorSession.erpAdvisorId);
        const cli = cleanStr(o.clientName);
        const store = cleanStr(o.erpStore || activeAdvisorSession.erpStore);
        const reqKey = (qidClean ? ('ID:' + qidClean) : '') || (folio ? ('F:' + folio.toUpperCase()) : '');

        if (!qidClean && !folio) {
            if (!o.autoTriggered) {
                setAcceptedModalPdfStatus('warn', '⏳ Cotización en proceso.');
            }
            return false;
        }

        if (erpPdfDownloadInFlight && erpPdfDownloadPromise) {
            if (reqKey && reqKey === erpPdfDownloadKey) {
                if (!o.skipBrowserDownload) {
                    erpPdfWantBrowserDownload = true;
                    const mEl = document.getElementById('quoteAcceptedModal');
                    if (mEl && mEl.classList.contains('open')) {
                        setAcceptedModalPdfStatus('warn', '⏳ Preparando descarga de PDF...');
                    }
                }
                return erpPdfDownloadPromise;
            }
            if (o.skipBrowserDownload) return false;
            try { await erpPdfDownloadPromise; } catch (ePrevPdf) {}
        }

        const modalEl = document.getElementById('quoteAcceptedModal');
        const modalOpen = !!(modalEl && modalEl.classList.contains('open'));
        const modalPdfBtn = document.getElementById('btnDownloadErpPdfModal');
        const activeBtn = o.triggerBtn || (modalOpen ? modalPdfBtn : null);
        const prevBtnHtml = activeBtn ? activeBtn.innerHTML : '';

        erpPdfDownloadInFlight = true;
        erpPdfDownloadKey = reqKey;
        erpPdfWantBrowserDownload = !o.skipBrowserDownload;
        if (activeBtn && !o.skipBrowserDownload) {
            activeBtn.disabled = true;
            activeBtn.innerHTML = '⏳ Descargando PDF...';
        }
        if (modalPdfBtn && modalPdfBtn !== activeBtn && !o.skipBrowserDownload) {
            modalPdfBtn.disabled = true;
        }
        if (modalOpen && !o.skipBrowserDownload) {
            setAcceptedModalPdfStatus('warn', '⏳ Preparando PDF...');
        }

        let downloadedOk = false;
        const runPromise = (async function () {
            try {
                const res = await callInvWebAppPost('inv_download_erp_quote_pdf', {
                    authToken: activeAdvisorSession.authToken || '',
                    sheetTab: activeAdvisorSession.sheetTab || '',
                    advisorEmail: activeAdvisorSession.correo || '',
                    quoteId: qidClean,
                    folio: folio,
                    erpUserId: uid,
                    clientName: cli,
                    erpStore: store,
                    createShareLink: !!o.createShareLink
                }, 45000);

                const shouldDownloadNow = !o.skipBrowserDownload || erpPdfWantBrowserDownload;

                if (res && res.authRequired) {
                    if (!o.autoTriggered || shouldDownloadNow) {
                        pendingPdfDownloadRetryOpts = {
                            quoteId: qidClean,
                            folio: folio,
                            erpUserId: uid,
                            clientName: cli,
                            erpStore: store,
                            autoTriggered: false,
                            triggerBtn: o.triggerBtn || null
                        };
                        promptSessionReauth(
                            res.error || 'Confirma tu contraseña para descargar el PDF.',
                            null
                        );
                    }
                    return false;
                }

                if (res && res.ok && res.pdfBase64) {
                    const finalFile = buildFormalQuotePdfFileName(folio || ('ID-' + qidClean), cli);
                    const pdfBlob = shouldDownloadNow
                        ? triggerBase64PdfBrowserDownload(res.pdfBase64, finalFile)
                        : base64ToPdfBlob(res.pdfBase64);
                    let pdfFileObj = null;
                    try {
                        if (typeof File === 'function') {
                            pdfFileObj = new File([pdfBlob], finalFile, { type: 'application/pdf' });
                        }
                    } catch (eFile) {}
                    if (lastAcceptedQuoteSnapshot) {
                        lastAcceptedQuoteSnapshot.pdfBase64 = res.pdfBase64;
                        lastAcceptedQuoteSnapshot.pdfFileName = finalFile;
                        lastAcceptedQuoteSnapshot.pdfBlob = pdfBlob;
                        lastAcceptedQuoteSnapshot.pdfFile = pdfFileObj;
                        if (cleanStr(res.pdfDriveUrl)) {
                            lastAcceptedQuoteSnapshot.pdfDriveUrl = cleanStr(res.pdfDriveUrl);
                        }
                        if (cleanStr(res.pdfDownloadUrl)) {
                            lastAcceptedQuoteSnapshot.pdfDownloadUrl = cleanStr(res.pdfDownloadUrl);
                        }
                        if (cleanStr(res.clientPhone)) {
                            lastAcceptedQuoteSnapshot.clientPhone = cleanStr(res.clientPhone);
                            if (lastAcceptedQuoteSnapshot.payload && !cleanStr(lastAcceptedQuoteSnapshot.payload.clientPhone)) {
                                lastAcceptedQuoteSnapshot.payload.clientPhone = cleanStr(res.clientPhone);
                            }
                        }
                        persistAcceptedQuoteModalCheckpoint();
                    }
                    downloadedOk = true;
                    if (shouldDownloadNow) {
                        if (modalOpen) {
                            setAcceptedModalPdfStatus('ok', '✓ PDF descargado: <strong>' + escapeHtml(finalFile) + '</strong>');
                        } else if (!o.triggerBtn) {
                            renderQuoteStatusBanner('ok', '<div>✓ PDF descargado: <strong>' + escapeHtml(finalFile) + '</strong></div>');
                        }
                        if (activeBtn) {
                            activeBtn.innerHTML = '✓ PDF descargado';
                            setTimeout(() => {
                                if (activeBtn) activeBtn.innerHTML = prevBtnHtml;
                            }, 2200);
                        }
                    } else if (modalOpen) {
                        setAcceptedModalPdfStatus('ok', '✓ PDF listo: <strong>' + escapeHtml(finalFile) + '</strong>');
                    }
                    return true;
                }

                if (res && (res.needsRedeploy || res.unavailable)) {
                    if (shouldDownloadNow) {
                        const msgHtml = '<div>PDF temporalmente no disponible.</div>';
                        if (modalOpen) setAcceptedModalPdfStatus('warn', msgHtml);
                        else renderQuoteStatusBanner('warn', msgHtml);
                    }
                    return false;
                }

                if (shouldDownloadNow) {
                    const errMsg = cleanStr((res && res.error) || 'No se pudo obtener el PDF.');
                    if (modalOpen) setAcceptedModalPdfStatus('err', '⚠️ ' + escapeHtml(errMsg));
                    else renderQuoteStatusBanner('err', '<div>⚠️ ' + escapeHtml(errMsg) + '</div>');
                }
                return false;
            } catch (dlErr) {
                if (!o.skipBrowserDownload || erpPdfWantBrowserDownload) {
                    const msg = cleanStr((dlErr && dlErr.message) || dlErr || 'Error de conexión al descargar el PDF.');
                    if (modalOpen) setAcceptedModalPdfStatus('err', '⚠️ ' + escapeHtml(msg));
                    else renderQuoteStatusBanner('err', '<div>⚠️ ' + escapeHtml(msg) + '</div>');
                }
                return false;
            } finally {
                erpPdfDownloadInFlight = false;
                erpPdfDownloadPromise = null;
                erpPdfDownloadKey = '';
                erpPdfWantBrowserDownload = false;
                if (activeBtn && !o.skipBrowserDownload) {
                    activeBtn.disabled = false;
                    if (!downloadedOk) activeBtn.innerHTML = prevBtnHtml;
                }
                if (modalPdfBtn && modalPdfBtn !== activeBtn && !o.skipBrowserDownload) {
                    modalPdfBtn.disabled = false;
                }
            }
        })();
        erpPdfDownloadPromise = runPromise;
        return runPromise;
    };

    window.downloadAcceptedQuoteOriginalPdf = function (btnEl) {
        const snap = lastAcceptedQuoteSnapshot;
        const meta = (snap && snap.submittedMeta) || lastSubmittedQuoteMeta || {};
        const pay = (snap && snap.payload) || {};
        if (snap && snap.pdfBase64) {
            const formalName = buildFormalQuotePdfFileName(meta.folio || meta.orderCode || pay.orderCode || '', pay.clientName || '');
            snap.pdfFileName = formalName;
            triggerBase64PdfBrowserDownload(snap.pdfBase64, formalName);
            setAcceptedModalPdfStatus('ok', '✓ PDF descargado: <strong>' + escapeHtml(formalName) + '</strong>');
            return Promise.resolve(true);
        }
        return window.downloadOriginalErpQuotePdf({
            quoteId: meta.quoteId || '',
            folio: meta.folio || meta.orderCode || '',
            erpUserId: meta.erpUserId || pay.erpAdvisorId || '',
            clientName: pay.clientName || '',
            erpStore: pay.erpStore || '',
            createShareLink: true,
            autoTriggered: false,
            skipBrowserDownload: false,
            triggerBtn: btnEl || document.getElementById('btnDownloadErpPdfModal')
        });
    };

    function encodeQuoteDocToken(obj) {
        try {
            const jsonStr = JSON.stringify(obj);
            const utf8Bytes = encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, function (_, p1) {
                return String.fromCharCode(parseInt(p1, 16));
            });
            return window.btoa(utf8Bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        } catch (e) {
            return '';
        }
    }

    function decodeQuoteDocToken(token) {
        try {
            const clean = String(token || '').trim().replace(/-/g, '+').replace(/_/g, '/');
            if (!clean) return null;
            const pad = clean.length % 4;
            const padded = pad ? (clean + '===='.slice(pad)) : clean;
            const bin = window.atob(padded);
            const pctStr = Array.prototype.map.call(bin, function (ch) {
                return '%' + ('00' + ch.charCodeAt(0).toString(16)).slice(-2);
            }).join('');
            return JSON.parse(decodeURIComponent(pctStr));
        } catch (e) {
            return null;
        }
    }

    function buildShareableQuoteDocumentUrl(payload, submittedMeta, pdfDriveUrl) {
        const bd = (payload && payload.breakdown) || computeQuoteBreakdown();
        const folioTxt = cleanStr((submittedMeta && (submittedMeta.folio || submittedMeta.orderCode)) || (payload && payload.orderCode));
        const qidTxt = cleanStr(submittedMeta && submittedMeta.quoteId);
        const lines = Array.isArray(bd && bd.lines) ? bd.lines : [];
        const docObj = {
            v: 1,
            f: folioTxt,
            q: qidTxt,
            d: formatDateDMY(new Date()),
            p: !!(payload && payload.isProyecto),
            s: cleanStr(payload && payload.erpStore),
            a: cleanStr(payload && (payload.erpAdvisorLabel || payload.advisorName)),
            ae: cleanStr(payload && payload.advisorEmail),
            c: cleanStr(payload && payload.clientName),
            ph: cleanStr(payload && payload.clientPhone),
            em: cleanStr(payload && payload.clientEmail),
            dl: cleanStr(payload && payload.deliveryDate),
            nt: cleanStr(payload && payload.notes),
            ex: Math.round((Number(bd && bd.extraDiscount) || 0) * 100) / 100,
            sub: Math.round((Number(bd && bd.subtotalNoIva) || 0) * 100) / 100,
            iva: Math.round((Number(bd && bd.ivaAmount) || 0) * 100) / 100,
            tot: Math.round((Number(bd && bd.totalWithIva) || 0) * 100) / 100,
            u: cleanStr(pdfDriveUrl),
            i: lines.map(ln => [
                cleanStr(ln.sku),
                cleanStr(ln.name),
                Math.max(1, Number(ln.qty) || 1),
                Math.round((Number(ln.unitList) || 0) * 100) / 100,
                Number(ln.discountPct) || 0,
                Math.round((Number(ln.lineSubtotal) || 0) * 100) / 100,
                cleanStr(ln.measures)
            ])
        };
        const token = encodeQuoteDocToken(docObj);
        let baseUrl = 'https://ikerreyna3942-debug.github.io/MCP-REPOCITORIO/inventario.html';
        try {
            if (window.location && /^https?:$/i.test(window.location.protocol)) {
                baseUrl = window.location.origin + window.location.pathname;
            }
        } catch (e) {}
        return token ? (baseUrl + '?cotizacion=' + token) : baseUrl;
    }

    function checkAndRenderSharedQuoteDocumentMode() {
        try {
            if (typeof URLSearchParams === 'undefined' || !window.location) return false;
            const params = new URLSearchParams(window.location.search || '');
            const token = params.get('cotizacion');
            if (!token) return false;
            const doc = decodeQuoteDocToken(token);
            if (!doc || typeof doc !== 'object') return false;

            const docHeading = 'CREATA-muebles-cotización';
            const folioTxt = cleanStr(doc.f) || 'En proceso';
            const logoSrc = window.CREATA_LOGO_B64 || '';
            const items = Array.isArray(doc.i) ? doc.i : [];

            const rowsHtml = items.map((arr, idx) => {
                const sku = cleanStr(arr && arr[0]);
                const name = cleanStr(arr && arr[1]) || sku || 'PRODUCTO COTIZADO';
                const qty = Math.max(1, Number(arr && arr[2]) || 1);
                const unitList = Number(arr && arr[3]) || 0;
                const discPct = Number(arr && arr[4]) || 0;
                const lineSubtotal = Number(arr && arr[5]) || 0;
                const measures = cleanStr(arr && arr[6]);
                const liveIt = sku ? bySkuMap.get(sku.toUpperCase()) : null;
                const photoUrl = liveIt ? photoUrlForItem(liveIt) : '';
                return '<tr>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;text-align:center;">' + (idx + 1) + '</td>' +
                    '<td style="padding:8px;border-bottom:1px solid #E6E1D8;text-align:center;">' +
                        (photoUrl ? ('<img src="' + escapeHtml(photoUrl) + '" width="60" height="60" loading="lazy" decoding="async" style="width:60px;height:60px;object-fit:contain;border:1px solid #E6E1D8;border-radius:8px;background:#FFF;">') : '<span style="font-size:10px;color:#6F6860;">' + escapeHtml(sku) + '</span>') +
                    '</td>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;font-weight:700;">' +
                        escapeHtml(name) +
                        (sku ? ('<div style="font-size:10px;color:#9E7B4F;margin-top:2px;">SKU: ' + escapeHtml(sku) + '</div>') : '') +
                        (measures ? ('<div style="font-size:10px;color:#6F6860;margin-top:2px;font-weight:500;">Medidas: ' + escapeHtml(measures) + '</div>') : '') +
                    '</td>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;text-align:center;font-weight:800;">' + qty + '</td>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;text-align:right;">' + escapeHtml(formatPrice(unitList) || '$0.00') + '</td>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;text-align:center;">' + (discPct > 0 ? (discPct + '%') : '0%') + '</td>' +
                    '<td style="padding:10px 8px;border-bottom:1px solid #E6E1D8;text-align:right;font-weight:800;">' + escapeHtml(formatPrice(lineSubtotal) || '$0.00') + '</td>' +
                '</tr>';
            }).join('');

            const safeDocPdfUrl = sanitizeVisualOverrideUrl(cleanStr(doc.u));
            document.title = docHeading + ' — ' + folioTxt + ' — ' + cleanStr(doc.c || 'CREATA Muebles');
            document.body.innerHTML =
                '<div style="max-width:920px;margin:24px auto;padding:0 16px;font-family:\'Raleway\',sans-serif;color:#1A1816;font-size:12px;">' +
                    '<div class="no-print" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px;background:#FFFFFF;border:1px solid #E6E1D8;padding:12px 16px;border-radius:14px;">' +
                        '<div style="font-weight:800;font-size:13px;color:#1A1816;">' + escapeHtml(docHeading) + '</div>' +
                        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                            (safeDocPdfUrl ? ('<a href="' + escapeHtml(safeDocPdfUrl) + '" target="_blank" rel="noopener noreferrer" style="background:#1A1816;color:#FFF;text-decoration:none;padding:9px 16px;border-radius:999px;font-weight:800;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;">⬇ Descargar PDF</a>') : '') +
                            '<button type="button" onclick="window.print()" style="background:#9E7B4F;color:#FFF;border:none;padding:9px 18px;border-radius:999px;font-weight:800;font-size:11px;cursor:pointer;text-transform:uppercase;letter-spacing:0.04em;">Imprimir / PDF</button>' +
                        '</div>' +
                    '</div>' +
                    '<div style="background:#FFFFFF;border:1px solid #E6E1D8;border-radius:16px;padding:22px;">' +
                        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;background:#1A1816;color:#FFF;padding:16px 20px;border-radius:12px;">' +
                            '<div>' + (logoSrc ? ('<img src="' + logoSrc + '" width="133" height="46" decoding="async" fetchpriority="high" style="height:46px;object-fit:contain;filter:brightness(0) invert(1);">') : '<strong>CREATA MUEBLES</strong>') + '</div>' +
                            '<div style="text-align:right;">' +
                                '<div style="font-size:15px;font-weight:800;letter-spacing:0.04em;">' + escapeHtml(docHeading) + '</div>' +
                                '<div style="color:#DFCCB2;font-size:12px;margin-top:3px;">Folio: <strong>' + escapeHtml(folioTxt) + '</strong></div>' +
                                '<div style="color:#DFCCB2;font-size:11px;margin-top:2px;">Fecha: ' + escapeHtml(cleanStr(doc.d)) + (doc.s ? (' · ' + escapeHtml(doc.s)) : '') + '</div>' +
                            '</div>' +
                        '</div>' +
                        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;border:1px solid #E1DBC5;border-radius:12px;padding:14px 16px;margin-top:14px;background:#FAF9F6;">' +
                            '<div><strong>' + (doc.p ? 'Proyecto / Cliente:' : 'Cliente:') + '</strong> ' + escapeHtml(cleanStr(doc.c) || 'Por definir') + '</div>' +
                            '<div><strong>Sucursal:</strong> ' + escapeHtml(cleanStr(doc.s) || 'CREATA Muebles') + '</div>' +
                            (doc.ph ? ('<div><strong>Teléfono:</strong> ' + escapeHtml(doc.ph) + '</div>') : '') +
                            (doc.dl ? ('<div><strong>Entrega Tentativa:</strong> ' + escapeHtml(doc.dl) + '</div>') : '') +
                            (doc.em ? ('<div><strong>Correo Cliente:</strong> ' + escapeHtml(doc.em) + '</div>') : '') +
                            (doc.a ? ('<div><strong>Asesor:</strong> ' + escapeHtml(doc.a) + '</div>') : '') +
                            (doc.nt ? ('<div style="grid-column:1 / -1;"><strong>Notas:</strong> ' + escapeHtml(doc.nt) + '</div>') : '') +
                        '</div>' +
                        '<div style="overflow-x:auto;margin-top:16px;">' +
                            '<table style="width:100%;border-collapse:collapse;">' +
                                '<thead><tr style="background:#252C32;color:#FFF;text-transform:uppercase;font-size:11px;letter-spacing:0.04em;">' +
                                    '<th style="padding:10px 8px;">#</th>' +
                                    '<th style="padding:10px 8px;">Imagen</th>' +
                                    '<th style="padding:10px 8px;text-align:left;">Descripción</th>' +
                                    '<th style="padding:10px 8px;">Cant.</th>' +
                                    '<th style="padding:10px 8px;text-align:right;">Precio Lista</th>' +
                                    '<th style="padding:10px 8px;">% Desc.</th>' +
                                    '<th style="padding:10px 8px;text-align:right;">Importe</th>' +
                                '</tr></thead>' +
                                '<tbody>' + rowsHtml + '</tbody>' +
                            '</table>' +
                        '</div>' +
                        '<div style="margin-left:auto;max-width:320px;margin-top:18px;border:1px solid #E1DBC5;border-radius:12px;padding:14px 16px;background:#FAF9F6;">' +
                            (Number(doc.ex) > 0 ? ('<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Descuento Extra:</span><strong style="color:#065F46;">-' + escapeHtml(formatPrice(doc.ex)) + '</strong></div>') : '') +
                            '<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Subtotal (sin IVA):</span><strong>' + escapeHtml(formatPrice(doc.sub) || '$0.00') + '</strong></div>' +
                            '<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span>IVA (16%):</span><strong>' + escapeHtml(formatPrice(doc.iva) || '$0.00') + '</strong></div>' +
                            '<div style="display:flex;justify-content:space-between;border-top:1px solid #E1DBC5;padding-top:8px;font-size:15px;font-weight:800;color:#A38251;"><span>TOTAL COTIZACIÓN:</span><span>' + escapeHtml(formatPrice(doc.tot) || '$0.00') + '</span></div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<style>@media print{.no-print{display:none!important;} body{background:#FFF!important;}}</style>';
            return true;
        } catch (e) {
            return false;
        }
    }

    function extractClientPhone10Digits(rawPhone) {
        const digits = String(rawPhone || '').replace(/\D+/g, '');
        if (!digits) return '';
        if (digits.length === 10) return digits;
        if (digits.length === 12 && digits.startsWith('52')) return digits.slice(2);
        if (digits.length === 13 && digits.startsWith('521')) return digits.slice(3);
        if (digits.length > 10) return digits.slice(-10);
        return '';
    }

    function hydrateSnapshotPdfObjects(snap, folioTxt, cliName) {
        if (!snap || typeof snap !== 'object') return null;
        const formalName = cleanStr(snap.pdfFileName) || buildFormalQuotePdfFileName(folioTxt, cliName);
        snap.pdfFileName = formalName;
        if (!snap.pdfBlob && snap.pdfBase64) {
            try {
                snap.pdfBlob = base64ToPdfBlob(snap.pdfBase64);
            } catch (eBlob) {}
        }
        if (!snap.pdfFile && snap.pdfBlob && typeof File === 'function') {
            try {
                snap.pdfFile = new File([snap.pdfBlob], formalName, { type: 'application/pdf' });
            } catch (eFile) {}
        }
        return snap.pdfFile || null;
    }

    function persistAcceptedQuoteClientPhone(phone10, payload, folioTxt) {
        if (!phone10) return;
        if (payload && typeof payload === 'object') {
            payload.clientPhone = phone10;
        }
        if (lastAcceptedQuoteSnapshot) {
            lastAcceptedQuoteSnapshot.clientPhone = phone10;
        }
        quoteDraftMeta.clientPhone = phone10;
        const phoneInp = document.getElementById('quoteClientPhoneInput');
        if (phoneInp && phoneInp.value !== phone10) phoneInp.value = phone10;
        try {
            const jsonMeta = JSON.stringify(quoteDraftMeta);
            localStorage.setItem(QUOTE_META_STORAGE, jsonMeta);
            localStorage.setItem(QUOTE_META_STORAGE_ALT, jsonMeta);
        } catch (e) {}
        if (typeof syncActiveQuoteDraftStorage === 'function') syncActiveQuoteDraftStorage();
        try {
            const segPhones = JSON.parse(localStorage.getItem('creata_seg_phones_v1') || '{}');
            if (folioTxt) segPhones[folioTxt] = phone10;
            localStorage.setItem('creata_seg_phones_v1', JSON.stringify(segPhones));
        } catch (ePh) {}
        try {
            const bridgeKey = 'creata_live_app_quotes_bridge_v1';
            const prevList = JSON.parse(localStorage.getItem(bridgeKey) || '[]');
            if (Array.isArray(prevList)) {
                prevList.forEach(item => {
                    if (item && cleanStr(item.folio).toUpperCase() === String(folioTxt || '').toUpperCase()) {
                        item.clientPhone = phone10;
                    }
                });
                localStorage.setItem(bridgeKey, JSON.stringify(prevList));
            }
        } catch (eBr) {}
        persistAcceptedQuoteModalCheckpoint();
    }

    function normalizeClientLookupName(rawName) {
        return String(rawName || '')
            .replace(/^PROYECTO\s*-\s*/i, '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toUpperCase();
    }

    function resolveRegisteredClientPhoneSync(payload, metaObj, snap) {
        const directCandidates = [
            payload && payload.clientPhone,
            snap && snap.clientPhone,
            quoteDraftMeta && quoteDraftMeta.clientPhone,
            (typeof document !== 'undefined' && document.getElementById('quoteClientPhoneInput'))
                ? document.getElementById('quoteClientPhoneInput').value
                : ''
        ];
        for (let i = 0; i < directCandidates.length; i++) {
            const p10 = extractClientPhone10Digits(directCandidates[i]);
            if (p10) return p10;
        }

        const folioUp = cleanStr((metaObj && (metaObj.folio || metaObj.orderCode)) || (payload && payload.orderCode)).toUpperCase();
        const qidClean = cleanStr(metaObj && metaObj.quoteId);
        const targetCliId = Number(payload && payload.erpClientId) || Number(quoteDraftMeta && quoteDraftMeta.erpClientId) || 0;
        const targetLeadId = Number(payload && payload.erpLeadId) || Number(quoteDraftMeta && quoteDraftMeta.erpLeadId) || 0;
        const targetNameNorm = normalizeClientLookupName(payload && payload.clientName);

        if (folioUp) {
            try {
                const segPhones = JSON.parse(localStorage.getItem('creata_seg_phones_v1') || '{}');
                const segPh = extractClientPhone10Digits(segPhones[folioUp] || segPhones[cleanStr((metaObj && metaObj.folio) || '')]);
                if (segPh) return segPh;
            } catch (eSegP) {}
        }

        if (Array.isArray(lastErpClientSearchResults) && lastErpClientSearchResults.length > 0) {
            for (let c = 0; c < lastErpClientSearchResults.length; c++) {
                const cli = lastErpClientSearchResults[c] || {};
                const ph = extractClientPhone10Digits(cli.celular || cli.telefono);
                if (!ph) continue;
                if (targetCliId > 0 && Number(cli.idCliente) === targetCliId) return ph;
                if (targetLeadId > 0 && Number(cli.idLead) === targetLeadId) return ph;
                const cliNorm = normalizeClientLookupName(cli.nombre || cli.nombreCompleto);
                if (targetNameNorm && cliNorm && cliNorm === targetNameNorm) return ph;
            }
        }

        if (Array.isArray(myRecentQuotesList) && myRecentQuotesList.length > 0) {
            for (let q = 0; q < myRecentQuotesList.length; q++) {
                const row = myRecentQuotesList[q] || {};
                const ph = extractClientPhone10Digits(row.clientPhone || row.telefono);
                if (!ph) continue;
                if (qidClean && cleanStr(row.quoteId) === qidClean) return ph;
                const rFol = cleanStr(row.folio || row.orderCode).toUpperCase();
                if (folioUp && rFol === folioUp) return ph;
                const rName = normalizeClientLookupName(row.clientName || row.cliente);
                if (targetNameNorm && rName && rName === targetNameNorm) return ph;
            }
        }

        try {
            const bridgeList = JSON.parse(localStorage.getItem('creata_live_app_quotes_bridge_v1') || '[]');
            if (Array.isArray(bridgeList)) {
                for (let b = 0; b < bridgeList.length; b++) {
                    const br = bridgeList[b] || {};
                    const ph = extractClientPhone10Digits(br.clientPhone || br.telefono);
                    if (!ph) continue;
                    if (folioUp && cleanStr(br.folio).toUpperCase() === folioUp) return ph;
                    const brName = normalizeClientLookupName(br.clientName);
                    if (targetNameNorm && brName && brName === targetNameNorm) return ph;
                }
            }
        } catch (eBrP) {}

        return '';
    }

    const _resolvedClientPhonesCache = new Map();

    async function resolveRegisteredClientPhoneAsync(payload, metaObj, snap) {
        const syncFound = resolveRegisteredClientPhoneSync(payload, metaObj, snap);
        if (syncFound) return syncFound;
        if (!activeAdvisorSession || !activeAdvisorSession.authToken) return '';

        const rawName = cleanStr(payload && payload.clientName).replace(/^PROYECTO\s*-\s*/i, '').trim();
        if (rawName.length < 2 || /^(?:CLIENTE|PROSPECTO EN TIENDA|PROYECTO CREATA|POR DEFINIR)$/i.test(rawName)) {
            return '';
        }

        const targetCliId = Number(payload && payload.erpClientId) || 0;
        const targetLeadId = Number(payload && payload.erpLeadId) || 0;
        const targetNorm = normalizeClientLookupName(rawName);
        const phCacheKey = (targetCliId > 0 ? ('C:' + targetCliId) : (targetLeadId > 0 ? ('L:' + targetLeadId) : ('N:' + targetNorm)));
        if (phCacheKey && _resolvedClientPhonesCache.has(phCacheKey)) {
            return _resolvedClientPhonesCache.get(phCacheKey) || '';
        }

        try {
            const res = await callInvWebAppPost('inv_search_erp_clients', {
                authToken: activeAdvisorSession.authToken || '',
                sheetTab: activeAdvisorSession.sheetTab || '',
                advisorEmail: activeAdvisorSession.correo || '',
                query: rawName
            }, 12000, true);
            if (res && res.ok && Array.isArray(res.clients) && res.clients.length > 0) {
                for (let i = 0; i < res.clients.length; i++) {
                    const c = res.clients[i] || {};
                    const ph = extractClientPhone10Digits(c.celular || c.telefono);
                    if (!ph) continue;
                    if (targetCliId > 0 && Number(c.idCliente) === targetCliId) {
                        _resolvedClientPhonesCache.set(phCacheKey, ph);
                        return ph;
                    }
                    if (targetLeadId > 0 && Number(c.idLead) === targetLeadId) {
                        _resolvedClientPhonesCache.set(phCacheKey, ph);
                        return ph;
                    }
                    const cNorm = normalizeClientLookupName(c.nombre || c.nombreCompleto);
                    if (cNorm && (cNorm === targetNorm || cNorm.indexOf(targetNorm) >= 0 || targetNorm.indexOf(cNorm) >= 0)) {
                        _resolvedClientPhonesCache.set(phCacheKey, ph);
                        return ph;
                    }
                }
                for (let j = 0; j < res.clients.length; j++) {
                    const phFallback = extractClientPhone10Digits(res.clients[j] && (res.clients[j].celular || res.clients[j].telefono));
                    if (phFallback) {
                        _resolvedClientPhonesCache.set(phCacheKey, phFallback);
                        return phFallback;
                    }
                }
            }
        } catch (eSearchPh) {}

        return '';
    }

    function openWhatsAppUrlSafe(waUrl) {
        if (!waUrl || typeof window === 'undefined') return false;
        let inIframe = false;
        try {
            inIframe = window.self !== window.top;
        } catch (eFrame) {
            inIframe = true;
        }
        const isIosNav = isIosMobileDevice();
        if (!isIosNav || inIframe) {
            try {
                const opened = window.open(waUrl, '_blank', 'noopener');
                if (opened) return true;
            } catch (eOpen) {}
        }
        if (typeof document !== 'undefined' && document.body && typeof document.createElement === 'function' && inIframe) {
            try {
                const a = document.createElement('a');
                a.href = waUrl;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.style.display = 'none';
                document.body.appendChild(a);
                if (typeof a.click === 'function') a.click();
                if (a.parentNode) a.parentNode.removeChild(a);
                return true;
            } catch (eAnchor) {}
            try {
                if (window.top && window.top.location) {
                    window.top.location.href = waUrl;
                    return true;
                }
            } catch (eTop) {}
        }
        try {
            window.location.href = waUrl;
            return true;
        } catch (eLoc) {
            return false;
        }
    }

    window.shareAcceptedQuotePdfFileDirect = async function () {
        const snap = lastAcceptedQuoteSnapshot;
        if (!snap) return false;
        const payload = snap.payload || collectQuoteSubmissionPayload(false);
        const metaObj = snap.submittedMeta || lastSubmittedQuoteMeta || {};
        const folioTxt = cleanStr((metaObj && (metaObj.folio || metaObj.orderCode)) || (payload && payload.orderCode)) || 'En proceso';
        const cliName = cleanStr(payload && payload.clientName) || 'Cliente';
        const androidBridge = getAndroidPdfBridgeForInv();
        if (androidBridge && typeof androidBridge.savePdf === 'function' && snap.pdfBase64) {
            const cleanB64 = String(snap.pdfBase64 || '').replace(/\s+/g, '');
            if (cleanB64) {
                try {
                    const formalName = cleanStr(snap.pdfFileName) || buildFormalQuotePdfFileName(folioTxt, cliName);
                    androidBridge.savePdf(cleanB64, formalName, true);
                    return true;
                } catch (eAndSh) {}
            }
        }
        const pdfFileObj = hydrateSnapshotPdfObjects(snap, folioTxt, cliName);
        if (pdfFileObj && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
            try {
                if (navigator.canShare({ files: [pdfFileObj] })) {
                    await navigator.share({ files: [pdfFileObj] });
                    return true;
                }
            } catch (eShare) {
                if (eShare && eShare.name === 'AbortError') return false;
            }
        }
        return window.downloadAcceptedQuoteOriginalPdf(document.getElementById('btnDownloadErpPdfModal'));
    };

    window.sendAcceptedQuoteToClientWhatsApp = async function (btnEl) {
        let snap = lastAcceptedQuoteSnapshot;
        if (!snap || !snap.payload) {
            const fallbackPayload = collectQuoteSubmissionPayload(false);
            snap = {
                payload: fallbackPayload,
                submittedMeta: lastSubmittedQuoteMeta ? Object.assign({}, lastSubmittedQuoteMeta) : null,
                isQueued: false
            };
            lastAcceptedQuoteSnapshot = snap;
        }

        const payload = snap.payload || collectQuoteSubmissionPayload(false);
        const metaObj = snap.submittedMeta || lastSubmittedQuoteMeta || {};
        const folioTxt = cleanStr((metaObj && (metaObj.folio || metaObj.orderCode)) || (payload && payload.orderCode)) || 'En proceso';
        const qidTxt = cleanStr(metaObj && metaObj.quoteId);
        const uidTxt = cleanStr((metaObj && metaObj.erpUserId) || (payload && payload.erpAdvisorId));
        const cliName = cleanStr(payload.clientName) || 'Cliente';
        const advName = cleanStr((payload.erpAdvisorLabel || payload.advisorName || '')).split('|')[0].trim() || 'Asesor CREATA';
        const storeName = cleanStr(payload.erpStore) || 'CREATA Muebles';

        const activeBtn = btnEl || document.getElementById('btnSendAcceptedQuoteWhatsApp');
        const prevBtnHtml = activeBtn ? activeBtn.innerHTML : '';

        let pdfFileObj = hydrateSnapshotPdfObjects(snap, folioTxt, cliName);
        const hasErpRef = !snap.isQueued && !!(qidTxt || (folioTxt && !/^(En proceso|PENDIENTE)$/i.test(folioTxt)));
        const needsAsyncPdfFetch = hasErpRef && (!cleanStr(snap.pdfDriveUrl || snap.pdfDownloadUrl) || (!pdfFileObj && !snap.pdfBase64));
        let phone10 = resolveRegisteredClientPhoneSync(payload, metaObj, snap);
        const needsAsyncPhoneLookup = !phone10;

        // Pre-abrir pestaña síncronamente durante el clic si habrá espera de red para evitar bloqueo de popups en navegadores
        let pendingWaWin = null;
        if ((needsAsyncPdfFetch || needsAsyncPhoneLookup) && !isIosMobileDevice() && typeof window !== 'undefined' && typeof window.open === 'function') {
            try {
                pendingWaWin = window.open('about:blank', '_blank');
                if (pendingWaWin) {
                    try { pendingWaWin.opener = null; } catch (eOp) {}
                    try {
                        if (pendingWaWin.document) {
                            pendingWaWin.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Abriendo WhatsApp...</title></head><body style="font-family:sans-serif;padding:24px;color:#252C32;font-size:13px;">Adjuntando documento PDF...</body></html>');
                            pendingWaWin.document.close();
                        }
                    } catch (eDoc) {}
                }
            } catch (ePreWin) {
                pendingWaWin = null;
            }
        }

        if (activeBtn && (needsAsyncPdfFetch || needsAsyncPhoneLookup)) {
            activeBtn.disabled = true;
            activeBtn.innerHTML = '⏳ Enviando PDF...';
        }

        try {
            const parallelTasks = [];
            if (needsAsyncPdfFetch) {
                setAcceptedModalPdfStatus('warn', '⏳ Adjuntando PDF oficial de la cotización...');
                const pdfJob = Promise.resolve(window.downloadOriginalErpQuotePdf({
                    quoteId: qidTxt,
                    folio: folioTxt,
                    erpUserId: uidTxt,
                    clientName: cliName,
                    erpStore: storeName,
                    createShareLink: true,
                    autoTriggered: true,
                    skipBrowserDownload: true
                })).catch(function () { return false; });
                const pdfBounded = Promise.race([
                    pdfJob,
                    new Promise(function (resolve) { setTimeout(function () { resolve(false); }, 6000); })
                ]);
                parallelTasks.push(pdfBounded);
            }
            if (!phone10) {
                parallelTasks.push(
                    resolveRegisteredClientPhoneAsync(payload, metaObj, snap).then(function (resolvedPh) {
                        if (resolvedPh && !phone10) phone10 = resolvedPh;
                    })
                );
            }
            if (parallelTasks.length > 0) {
                await Promise.all(parallelTasks);
            }
            if (needsAsyncPdfFetch) {
                snap = lastAcceptedQuoteSnapshot || snap;
                pdfFileObj = hydrateSnapshotPdfObjects(snap, folioTxt, cliName);
            }
            if (!phone10) {
                phone10 = resolveRegisteredClientPhoneSync(payload, metaObj, snap);
            }
        } finally {
            if (activeBtn && (needsAsyncPdfFetch || needsAsyncPhoneLookup)) {
                activeBtn.disabled = false;
                activeBtn.innerHTML = prevBtnHtml;
            }
        }

        if (!phone10) {
            if (pendingWaWin && typeof pendingWaWin.close === 'function') {
                try { pendingWaWin.close(); } catch (eCloseWin) {}
            }
            setAcceptedModalPdfStatus(
                'warn',
                '⚠️ El cliente <strong>' + escapeHtml(cliName) + '</strong> no tiene un número de WhatsApp registrado (10 dígitos) en su ficha.'
            );
            return false;
        }

        persistAcceptedQuoteClientPhone(phone10, payload, folioTxt);

        const pdfShareUrl = cleanStr(snap.pdfDriveUrl || snap.pdfDownloadUrl) ||
            buildShareableQuoteDocumentUrl(payload, metaObj, cleanStr(snap.pdfDriveUrl || snap.pdfDownloadUrl));
        const waUrl = pdfShareUrl
            ? ('https://wa.me/52' + phone10 + '?text=' + encodeURIComponent(pdfShareUrl))
            : ('https://wa.me/52' + phone10);

        const isTouchMobile = (typeof window !== 'undefined') && (window.innerWidth < 1024) && ('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0));
        if (!isTouchMobile && snap.pdfBase64 && !snap.autoDownloadedForWa) {
            try {
                triggerBase64PdfBrowserDownload(snap.pdfBase64, snap.pdfFileName || buildFormalQuotePdfFileName(folioTxt, cliName));
                snap.autoDownloadedForWa = true;
            } catch (eAutoDl) {}
        }

        if (pendingWaWin && !pendingWaWin.closed) {
            try {
                pendingWaWin.location.replace(waUrl);
            } catch (eRep) {
                try { pendingWaWin.location.href = waUrl; } catch (eHref) { openWhatsAppUrlSafe(waUrl); }
            }
        } else {
            openWhatsAppUrlSafe(waUrl);
        }

        const attachBtnHtml = (pdfFileObj || snap.pdfBase64)
            ? ' · <button type="button" onclick="shareAcceptedQuotePdfFileDirect()" class="underline font-extrabold">📎 Archivo PDF</button>'
            : '';
        const waDirectLinkHtml = ' · <a href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer" class="underline font-extrabold">💬 Abrir WhatsApp</a>';

        setAcceptedModalPdfStatus(
            'ok',
            '✓ WhatsApp abierto al número registrado (' + escapeHtml(phone10) + ') con PDF adjunto para <strong>' + escapeHtml(cliName) + '</strong>' + attachBtnHtml + waDirectLinkHtml
        );

        const nowD = new Date();
        const pad2 = (n) => String(n).padStart(2, '0');
        const avisoStamp = nowD.getFullYear() + '-' + pad2(nowD.getMonth() + 1) + '-' + pad2(nowD.getDate()) + ' ' + pad2(nowD.getHours()) + ':' + pad2(nowD.getMinutes());
        try {
            const contactedMap = JSON.parse(localStorage.getItem('creata_seg_contacted_v1') || '{}');
            if (folioTxt) contactedMap[folioTxt] = avisoStamp;
            localStorage.setItem('creata_seg_contacted_v1', JSON.stringify(contactedMap));
        } catch (eContact) {}

        callInvWebAppPost('seg_action', {
            authToken: (activeAdvisorSession && activeAdvisorSession.authToken) || '',
            subAction: 'SEG_WHATSAPP',
            folio: folioTxt,
            usuario: advName,
            sucursal: storeName,
            payload: {
                folio: folioTxt,
                cliente: cliName,
                telefono: phone10,
                asesor: advName,
                sucursal: storeName,
                fecha_aviso: avisoStamp,
                origen: 'COTIZADOR_MODAL_ENVIAR'
            }
        }, 10000).catch(() => {});
        return true;
    };

    function openQuoteAcceptedModal(payload, metaObj, opts) {
        const o = opts || {};
        const folioTxt = cleanStr((metaObj && (metaObj.folio || metaObj.orderCode)) || (payload && payload.orderCode));
        const qidTxt = cleanStr(metaObj && metaObj.quoteId);
        const bd = (payload && payload.breakdown) || computeQuoteBreakdown();
        const totalQty = (bd && Array.isArray(bd.lines))
            ? bd.lines.reduce((s, ln) => s + (Number(ln && ln.qty) || 0), 0)
            : 0;
        const formalFileName = buildFormalQuotePdfFileName(folioTxt || ('ID-' + qidTxt), payload && payload.clientName);
        const prevSnap = lastAcceptedQuoteSnapshot;
        const prevFolio = prevSnap ? cleanStr((prevSnap.submittedMeta && (prevSnap.submittedMeta.folio || prevSnap.submittedMeta.orderCode)) || (prevSnap.payload && prevSnap.payload.orderCode)) : '';
        const samePrevQuote = !!(!o.forceRefreshPdf && prevSnap && folioTxt && prevFolio && prevFolio === folioTxt);
        const knownPhone = resolveRegisteredClientPhoneSync(payload, metaObj, samePrevQuote ? prevSnap : null);
        if (knownPhone && payload && !cleanStr(payload.clientPhone)) {
            payload.clientPhone = knownPhone;
        }
        lastAcceptedQuoteSnapshot = {
            payload: payload,
            submittedMeta: metaObj ? Object.assign({}, metaObj) : null,
            isQueued: !!o.isQueued,
            clientPhone: knownPhone || cleanStr(payload && payload.clientPhone),
            pdfBase64: (o.pdfBase64 || (samePrevQuote && prevSnap.pdfBase64)) || '',
            pdfFileName: formalFileName,
            pdfBlob: samePrevQuote ? (prevSnap.pdfBlob || null) : null,
            pdfFile: samePrevQuote ? (prevSnap.pdfFile || null) : null,
            pdfDriveUrl: (o.pdfDriveUrl || (samePrevQuote && prevSnap.pdfDriveUrl)) || '',
            pdfDownloadUrl: (o.pdfDownloadUrl || (samePrevQuote && prevSnap.pdfDownloadUrl)) || ''
        };
        hydrateSnapshotPdfObjects(lastAcceptedQuoteSnapshot, folioTxt || ('ID-' + qidTxt), payload && payload.clientName);
        persistAcceptedQuoteModalCheckpoint();

        const modalEl = document.getElementById('quoteAcceptedModal');
        const titleEl = document.getElementById('quoteAcceptedTitle');
        const sumEl = document.getElementById('quoteAcceptedSummary');
        const pdfBtn = document.getElementById('btnDownloadErpPdfModal');
        if (!modalEl || !sumEl) return;

        const hasErpRef = !o.isQueued && !!(qidTxt || folioTxt);
        if (lastAcceptedQuoteSnapshot.pdfBase64) {
            setAcceptedModalPdfStatus('ok', '✓ PDF listo para adjuntar: <strong>' + escapeHtml(formalFileName) + '</strong>');
        } else if (hasErpRef) {
            setAcceptedModalPdfStatus('warn', '⏳ Preparando PDF oficial para adjuntar...');
        } else {
            setAcceptedModalPdfStatus('', '');
        }
        if (pdfBtn) {
            pdfBtn.classList.toggle('hidden', !hasErpRef);
            pdfBtn.disabled = false;
            pdfBtn.innerHTML = '⬇ Descargar PDF';
        }
        syncKevinOnlyQuotePdfAllKeysButton();

        if (titleEl) {
            titleEl.textContent = o.isQueued ? 'CREATA-muebles-cotización · En cola' : 'CREATA-muebles-cotización';
        }
        sumEl.style.background = o.isQueued ? '#FEF7EA' : '#EDF8F2';
        sumEl.style.borderColor = o.isQueued ? '#F5D59B' : '#B5E4CC';
        sumEl.style.color = o.isQueued ? '#8E5409' : '#146342';

        const displayPhone = cleanStr(lastAcceptedQuoteSnapshot.clientPhone || (payload && payload.clientPhone));
        sumEl.innerHTML =
            '<div class="font-extrabold uppercase">' +
                (o.isQueued ? '⏳ Cotización en cola' : (o.isUpdated ? '✓ Cotización actualizada' : '✓ Cotización creada')) +
            '</div>' +
            (folioTxt ? ('<div>Folio: <strong class="text-[11px] font-extrabold">' + escapeHtml(folioTxt) + '</strong></div>') : '') +
            '<div>Cliente: <strong>' + escapeHtml((payload && payload.clientName) || 'Por definir') + '</strong>' +
                (displayPhone ? (' · Tel: <strong>' + escapeHtml(displayPhone) + '</strong>') : '') +
            '</div>' +
            '<div>Asesor: <strong>' + escapeHtml((payload && (payload.erpAdvisorLabel || payload.advisorName)) || '') + '</strong></div>' +
            '<div>Sucursal: <strong>' + escapeHtml((payload && payload.erpStore) || '') + '</strong> · Piezas: <strong>' + totalQty + '</strong> · Total: <strong>' + escapeHtml(formatPrice(bd && bd.totalWithIva) || '$0.00') + '</strong></div>';

        modalEl.classList.add('open');
        if (!invWorkspaceRestoring) {
            notifyInvBackStatePush('quote_accepted_modal');
        }
        if (!invWorkspaceRestoring && window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyQuoteCreated === 'function') {
            const alertPayload = {
                folio: folioTxt || ('ID-' + qidTxt),
                clientName: (payload && payload.clientName) || 'Cliente',
                erpStore: (payload && payload.erpStore) || '',
                advisorName: (payload && (payload.erpAdvisorLabel || payload.advisorName)) || '',
                total: formatPrice(bd && bd.totalWithIva) || '$0.00',
                isQueued: !!o.isQueued
            };
            setTimeout(function () {
                if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifyQuoteCreated === 'function') {
                    window.CreataLiveAlerts.notifyQuoteCreated(alertPayload);
                }
            }, 450);
        }
    }

    window.acceptGeneratedQuoteAndReset = function () {
        const modalEl = document.getElementById('quoteAcceptedModal');
        if (modalEl) modalEl.classList.remove('open');
        clearAcceptedQuoteModalCheckpoint();
        purgeCompletedAndActivateBlankDraft();
        const cartScroll = document.querySelector('#cartModal .overflow-y-auto');
        if (cartScroll) cartScroll.scrollTop = 0;
        window.closeCartModal();
        scheduleSaveInvWorkspaceCheckpoint();
    };

    window.printAcceptedQuoteSnapshot = function () {
        if (lastAcceptedQuoteSnapshot && lastAcceptedQuoteSnapshot.payload) {
            openPrintableQuoteWindow(lastAcceptedQuoteSnapshot.payload, lastAcceptedQuoteSnapshot.submittedMeta);
        } else {
            window.printQuoteTemplate();
        }
    };

    function parseDeliveryDateToIsoClient(rawStr) {
        const s = cleanStr(rawStr);
        if (!s) return getDefaultDeliveryIsoDate();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (m) {
            return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
        }
        return getDefaultDeliveryIsoDate();
    }

    function buildFallbackQuoteEditDataClient(opts) {
        const o = opts || {};
        const folClean = cleanStr(o.folio).toUpperCase();
        const maxPct = getMaxDiscountPct();
        const items = [];
        const seen = {};

        try {
            const bridgeList = JSON.parse(localStorage.getItem('creata_live_app_quotes_bridge_v1') || '[]');
            if (folClean && Array.isArray(bridgeList)) {
                const hit = bridgeList.find(x => x && cleanStr(x.folio).toUpperCase() === folClean);
                if (hit && Array.isArray(hit.items) && hit.items.length > 0) {
                    hit.items.forEach(pt => {
                        const sku = cleanStr(pt && pt.sku).toUpperCase();
                        if (!sku || seen[sku]) return;
                        seen[sku] = true;
                        const liveIt = bySkuMap.get(sku);
                        const listNum = liveIt ? parsePriceNum(formatPrice(liveIt.pr)) : 0;
                        const quotedNum = Number(pt.price || 0) || 0;
                        const unitList = listNum > 0 ? listNum : quotedNum;
                        let discPct = 0;
                        if (unitList > 0 && quotedNum > 0 && quotedNum < unitList - 0.01) {
                            discPct = Math.round(((unitList - quotedNum) / unitList) * 10000) / 100;
                        }
                        discPct = Math.max(0, Math.min(maxPct, discPct));
                        items.push({
                            sku: sku,
                            name: cleanStr((liveIt && liveIt.n) || pt.name || sku),
                            qty: Math.max(1, Math.round(Number(pt.qty) || 1)),
                            unitList: unitList,
                            discountPct: discPct
                        });
                    });
                }
            }
        } catch (eBrEdit) {}

        if (!items.length && cleanStr(o.skusSummary)) {
            const parts = String(o.skusSummary).split(',');
            for (let i = 0; i < parts.length; i++) {
                const rawSeg = cleanStr(parts[i]);
                if (!rawSeg) continue;
                const m = rawSeg.match(/^(.+?)\s+x(\d+)$/i);
                const sku = cleanStr(m ? m[1] : rawSeg).toUpperCase();
                const qty = m ? Math.max(1, parseInt(m[2], 10) || 1) : 1;
                if (!sku || seen[sku]) continue;
                seen[sku] = true;
                const liveIt = bySkuMap.get(sku);
                const unitList = liveIt ? parsePriceNum(formatPrice(liveIt.pr)) : 0;
                items.push({
                    sku: sku,
                    name: cleanStr((liveIt && liveIt.n) || sku),
                    qty: qty,
                    unitList: unitList,
                    discountPct: 0
                });
            }
        }

        if (!items.length) return null;
        return {
            quoteId: cleanStr(o.quoteId),
            folio: cleanStr(o.folio),
            erpStore: cleanStr(o.erpStore),
            erpUserId: cleanStr(o.erpUserId),
            clientName: cleanStr(o.clientName).replace(/^PROYECTO\s*-\s*/i, '').trim(),
            clientPhone: extractClientPhone10Digits(o.clientPhone),
            erpClientId: 0,
            erpLeadId: 0,
            deliveryDate: cleanStr(o.deliveryDate),
            extraDiscount: Math.max(0, parseFloat(String(o.extraDiscount || '0').replace(/[^0-9.-]/g, '')) || 0),
            notes: cleanStr(o.notes).replace(/^\[[^\]]+\]\s*/, '').trim(),
            items: items
        };
    }

    const QUOTE_EDIT_CACHE_TTL_MS = 3 * 60 * 1000;
    const _quoteForEditCache = new Map();
    const _quoteForEditInFlight = new Map();

    function buildQuoteEditCacheKeys(qidRaw, folioRaw) {
        const keys = [];
        const qid = cleanStr(qidRaw);
        const fol = cleanStr(folioRaw).toUpperCase();
        if (qid) keys.push('ID:' + qid);
        if (fol && !/^(EN PROCESO|PENDIENTE)$/i.test(fol) && !/^ID-\d+$/i.test(fol)) {
            keys.push('F:' + fol);
        }
        return keys;
    }

    function storeQuoteForEditInCache(quoteObj, fallbackQid, fallbackFolio) {
        if (!quoteObj || !Array.isArray(quoteObj.items) || !quoteObj.items.length) return;
        const keys = buildQuoteEditCacheKeys(quoteObj.quoteId || fallbackQid, quoteObj.folio || fallbackFolio);
        const entry = { ts: Date.now(), quote: quoteObj };
        for (let i = 0; i < keys.length; i++) {
            _quoteForEditCache.set(keys[i], entry);
        }
    }

    function readQuoteForEditFromCache(qidRaw, folioRaw) {
        const keys = buildQuoteEditCacheKeys(qidRaw, folioRaw);
        const now = Date.now();
        for (let i = 0; i < keys.length; i++) {
            const hit = _quoteForEditCache.get(keys[i]);
            if (hit && (now - hit.ts) < QUOTE_EDIT_CACHE_TTL_MS && hit.quote) {
                return hit.quote;
            }
        }
        return null;
    }

    function cacheSubmittedQuoteForInstantEdit(metaObj, payload, bd) {
        if (!metaObj || !payload || !bd || !Array.isArray(bd.lines) || !bd.lines.length) return;
        const qidClean = cleanStr(metaObj.quoteId || payload.editingQuoteId);
        const folClean = cleanStr(metaObj.folio || metaObj.orderCode || payload.editingFolio);
        if (!qidClean && !folClean) return;
        const cachedQuote = {
            quoteId: qidClean,
            folio: folClean,
            erpStore: cleanStr(payload.erpStore),
            erpUserId: cleanStr(metaObj.erpUserId || payload.erpAdvisorId),
            clientName: cleanStr(payload.clientName).replace(/^PROYECTO\s*-\s*/i, '').trim(),
            clientPhone: extractClientPhone10Digits(payload.clientPhone) || cleanStr(payload.clientPhone),
            erpClientId: Number(payload.erpClientId) || 0,
            erpLeadId: Number(payload.erpLeadId) || 0,
            deliveryDate: cleanStr(payload.deliveryDate),
            extraDiscount: Math.max(0, Number(bd.extraDiscount) || 0),
            notes: cleanStr(payload.notes).replace(/^\[[^\]]+\]\s*/, '').trim(),
            items: bd.lines.map(function (ln) {
                return {
                    sku: cleanStr(ln.sku || ln.key).toUpperCase(),
                    name: cleanStr(ln.name),
                    qty: Math.max(1, Math.round(Number(ln.qty) || 1)),
                    unitList: Number(ln.unitList) || 0,
                    discountPct: Math.max(0, Number(ln.discountPct) || 0)
                };
            })
        };
        storeQuoteForEditInCache(cachedQuote, payload.editingQuoteId, payload.editingFolio);
    }

    function fetchQuoteForEditNetworkDedup(o, qidClean, folioClean, timeoutMs) {
        const dedupKey = (qidClean ? ('ID:' + qidClean) : '') || ('F:' + folioClean.toUpperCase());
        if (dedupKey && _quoteForEditInFlight.has(dedupKey)) {
            return _quoteForEditInFlight.get(dedupKey);
        }
        const p = callInvWebAppPost('inv_my_quotes', {
            subAction: 'get_quote_for_edit',
            authToken: (activeAdvisorSession && activeAdvisorSession.authToken) || '',
            sheetTab: (activeAdvisorSession && activeAdvisorSession.sheetTab) || '',
            advisorEmail: (activeAdvisorSession && activeAdvisorSession.correo) || '',
            quoteId: qidClean,
            folio: folioClean,
            erpUserId: cleanStr(o.erpUserId || (activeAdvisorSession && activeAdvisorSession.erpAdvisorId)),
            clientName: cleanStr(o.clientName),
            erpStore: cleanStr(o.erpStore || (activeAdvisorSession && activeAdvisorSession.erpStore)),
            skusSummary: cleanStr(o.skusSummary),
            clientPhone: cleanStr(o.clientPhone)
        }, timeoutMs || 16000).then(function (res) {
            if (res && res.ok && res.quote && Array.isArray(res.quote.items) && res.quote.items.length > 0) {
                storeQuoteForEditInCache(res.quote, qidClean, folioClean);
            }
            return res;
        }).finally(function () {
            if (dedupKey) _quoteForEditInFlight.delete(dedupKey);
        });
        if (dedupKey) _quoteForEditInFlight.set(dedupKey, p);
        return p;
    }

    window.prewarmRecentQuotesForEdit = function (maxCount) {
        if (isGuestSession() || !activeAdvisorSession || activeAdvisorSession.mustChangeKey) return;
        if (typeof hasEffectivePerm === 'function' && !hasEffectivePerm('cotizador')) return;
        const allowed = typeof filterAllowedGeneratedQuotesClient === 'function'
            ? filterAllowedGeneratedQuotesClient(myRecentQuotesList)
            : (Array.isArray(myRecentQuotesList) ? myRecentQuotesList : []);
        const cap = Math.max(1, Math.min(3, Number(maxCount) || 2));
        let queued = 0;
        for (let i = 0; i < allowed.length && queued < cap; i++) {
            const row = allowed[i] || {};
            const qid = cleanStr(row.quoteId);
            const rawFol = cleanStr(row.folio || row.orderCode);
            const fol = (!/^(EN PROCESO|PENDIENTE)$/i.test(rawFol) && !/^ID-\d+$/i.test(rawFol)) ? rawFol : '';
            if (!qid && !fol) continue;
            if (readQuoteForEditFromCache(qid, fol)) continue;
            queued++;
            fetchQuoteForEditNetworkDedup({
                quoteId: qid,
                folio: fol,
                erpUserId: cleanStr(row.erpUserId),
                clientName: cleanStr(row.clientName),
                erpStore: cleanStr(row.erpStore),
                skusSummary: cleanStr(row.skusSummary),
                clientPhone: cleanStr(row.clientPhone)
            }, qid, fol, 14000).catch(function () {});
        }
    };

    window.cancelEditingQuoteDraft = function () {
        const curDraft = getActiveQuoteDraft();
        if (curDraft && curDraft.id) {
            window.discardQuoteDraft(curDraft.id);
        } else {
            purgeCompletedAndActivateBlankDraft();
        }
    };

    window.editGeneratedQuoteFromPdfList = async function (opts, triggerBtn) {
        const o = opts || {};
        if (isGuestSession()) return false;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            openAuthModalForStartup();
            return false;
        }
        if (typeof hasEffectivePerm === 'function' && !hasEffectivePerm('cotizador')) {
            alert('Tu cuenta tiene desactivado el permiso de Cotizador.');
            return false;
        }

        const qidClean = cleanStr(o.quoteId);
        const folioClean = (!/^(EN PROCESO|PENDIENTE)$/i.test(cleanStr(o.folio)) && !/^ID-\d+$/i.test(cleanStr(o.folio)))
            ? cleanStr(o.folio)
            : '';
        if (!qidClean && !folioClean) return false;

        let quoteData = readQuoteForEditFromCache(qidClean, folioClean);
        if (!quoteData) {
            const prevHtml = triggerBtn ? triggerBtn.innerHTML : '';
            if (triggerBtn) {
                triggerBtn.disabled = true;
                triggerBtn.innerHTML = '⏳ Cargando...';
            }

            try {
                const res = await fetchQuoteForEditNetworkDedup(o, qidClean, folioClean, 16000);

                if (res && res.authRequired) {
                    promptSessionReauth(
                        res.error || 'Confirma tu contraseña para editar esta cotización.',
                        null
                    );
                    return false;
                }
                if (res && res.forbidden) {
                    alert(res.error || 'No tienes permiso para editar esta cotización.');
                    return false;
                }
                if (res && res.ok && res.quote && Array.isArray(res.quote.items) && res.quote.items.length > 0) {
                    quoteData = res.quote;
                } else {
                    quoteData = buildFallbackQuoteEditDataClient(o);
                    if (!quoteData && res && res.error) {
                        alert(res.error);
                        return false;
                    }
                }
            } catch (eLoadEdit) {
                quoteData = buildFallbackQuoteEditDataClient(o);
            } finally {
                if (triggerBtn) {
                    triggerBtn.disabled = false;
                    triggerBtn.innerHTML = prevHtml;
                }
            }
        }

        if (!quoteData || !Array.isArray(quoteData.items) || !quoteData.items.length) {
            alert('No se pudieron recuperar las partidas de esta cotización para editar.');
            return false;
        }

        const maxPct = getMaxDiscountPct();
        const newCart = {};
        let clampedAnyDisc = false;
        for (let i = 0; i < quoteData.items.length; i++) {
            const it = quoteData.items[i] || {};
            const key = cleanStr(it.sku).toUpperCase();
            if (!key) continue;
            const liveIt = bySkuMap.get(key);
            const rawUnit = (liveIt && parsePriceNum(formatPrice(liveIt.pr)) > 0)
                ? parsePriceNum(formatPrice(liveIt.pr))
                : (Number(it.unitList) || 0);
            const reqDisc = Math.max(0, Number(it.discountPct) || 0);
            if (reqDisc > maxPct + 0.001) clampedAnyDisc = true;
            const safeDisc = Math.max(0, Math.min(maxPct, reqDisc));
            newCart[key] = {
                sku: (liveIt && liveIt.s) || key,
                name: cleanStr((liveIt && liveIt.n) || it.name || key),
                price: formatPrice(rawUnit) || '$0.00',
                qty: Math.max(1, Math.round(Number(it.qty) || 1)),
                discountPct: safeDisc
            };
        }

        if (!Object.keys(newCart).length) {
            alert('Esta cotización no contiene productos válidos para editar.');
            return false;
        }

        const targetFolio = cleanStr(quoteData.folio || folioClean);
        const targetQid = cleanStr(quoteData.quoteId || qidClean);
        const editMeta = createBlankQuoteMeta();
        editMeta.editingQuoteId = targetQid;
        editMeta.editingFolio = targetFolio;
        editMeta.erpStore = isEffectiveAdminSession()
            ? (cleanStr(quoteData.erpStore || o.erpStore) || cleanStr(activeAdvisorSession.erpStore))
            : (isKevinAdvisorPreviewActive() ? getKevinAdvisorPreviewStore() : cleanStr(activeAdvisorSession.erpStore));
        editMeta.erpAdvisorId = isEffectiveAdminSession()
            ? (cleanStr(quoteData.erpUserId || o.erpUserId) || cleanStr(activeAdvisorSession.erpAdvisorId))
            : cleanStr(activeAdvisorSession.erpAdvisorId);
        editMeta.erpAdvisorLabel = cleanStr(activeAdvisorSession.erpAdvisorLabel);
        editMeta.clientName = cleanStr(quoteData.clientName || o.clientName).replace(/^PROYECTO\s*-\s*/i, '').trim();
        editMeta.clientPhone = extractClientPhone10Digits(quoteData.clientPhone || o.clientPhone) || cleanStr(quoteData.clientPhone || o.clientPhone);
        editMeta.erpClientId = Number(quoteData.erpClientId) || 0;
        editMeta.erpLeadId = Number(quoteData.erpLeadId) || 0;
        editMeta.erpClientSource = editMeta.erpClientId > 0 ? 'CLIENTE' : (editMeta.erpLeadId > 0 ? 'LEAD' : '');
        editMeta.deliveryDateIso = parseDeliveryDateToIsoClient(quoteData.deliveryDate || o.deliveryDate);
        editMeta.notes = cleanStr(quoteData.notes || o.notes).replace(/^\[[^\]]+\]\s*/, '').trim();
        editMeta.extraDiscount = Math.max(0, Number(quoteData.extraDiscount) || 0);

        pruneExpiredQuoteDrafts(false);
        quoteDrafts = quoteDrafts.filter(d => d && !d.completed);
        let targetDraft = quoteDrafts.find(d => d && d.meta && (
            (targetQid && cleanStr(d.meta.editingQuoteId) === targetQid) ||
            (targetFolio && cleanStr(d.meta.editingFolio).toUpperCase() === targetFolio.toUpperCase())
        ));

        if (targetDraft) {
            targetDraft.cart = cloneCartMap(newCart);
            targetDraft.meta = Object.assign(createBlankQuoteMeta(), editMeta);
            targetDraft.completed = false;
            targetDraft.submittedMeta = null;
            targetDraft.updatedAt = Date.now();
        } else {
            const curAct = getActiveQuoteDraft();
            if (curAct && isDraftUntouchedBlank(curAct)) {
                curAct.cart = cloneCartMap(newCart);
                curAct.meta = Object.assign(createBlankQuoteMeta(), editMeta);
                curAct.completed = false;
                curAct.submittedMeta = null;
                curAct.updatedAt = Date.now();
                targetDraft = curAct;
            } else {
                if (!isActiveQuoteCompleted()) {
                    syncActiveQuoteDraftStorage();
                }
                targetDraft = buildFreshDraftObject(newCart, editMeta);
                quoteDrafts.push(targetDraft);
            }
        }

        loadActiveDraftIntoMemory(targetDraft);
        saveCart();
        syncAllCartControlsUI();

        if (typeof window.closeQuoteGeneratedPdfsModal === 'function') {
            window.closeQuoteGeneratedPdfsModal();
        }
        const cartModalEl = document.getElementById('cartModal');
        if (cartModalEl && !cartModalEl.classList.contains('open')) {
            cartModalEl.classList.add('open');
            notifyInvBackStatePush('cart_modal');
        }

        populateQuoteAdvisorControls(true);
        renderQuoteDraftsBar();
        renderCartItems();
        applyQuoteCompletedLockUI();

        const discNoteHtml = clampedAnyDisc
            ? ('<div style="margin-top:2px;">Los descuentos de las partidas se ajustaron al tope autorizado de tu cuenta (<strong>' + maxPct + '%</strong>).</div>')
            : '';
        renderQuoteStatusBanner(
            'ok',
            '<div class="font-extrabold uppercase">✏️ Editando cotización ' + escapeHtml(targetFolio || ('ID ' + targetQid)) + '</div>' +
            '<div>Puedes cambiar cantidades, ajustar descuentos (máx. <strong>' + maxPct + '%</strong>), quitar partidas o cerrar esta ventana para agregar más productos del catálogo/escáner y pulsar <strong>Crear Cotización</strong> para guardar los cambios. ' +
                '<button type="button" onclick="cancelEditingQuoteDraft()" class="underline font-extrabold">Cancelar edición</button>' +
            '</div>' +
            discNoteHtml
        );
        return true;
    };

    function renderQuoteStatusBanner(tone, htmlContent) {
        const box = document.getElementById('quoteSystemStatusBox');
        if (!box) return;
        if (!htmlContent) {
            box.innerHTML = '';
            box.classList.add('hidden');
            return;
        }
        box.className = 'rounded-xl border p-3.5 text-[11px] space-y-1.5 ' +
            (tone === 'ok' ? 'sem-green' : (tone === 'warn' ? 'sem-yellow' : 'sem-red'));
        box.innerHTML = htmlContent;
        box.classList.remove('hidden');
        if (box.scrollIntoView) {
            setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 40);
        }
    }

    async function readLivePlantillaHeaderStatus() {
        const rows = await fetchSheetCsvRows('plantilla', 'range=A5:M11');
        if (!rows || rows.length < 5) return null;
        return {
            ok: true,
            erpStore: cleanStr(rows[0] && rows[0][2]),
            erpAdvisor: cleanStr(rows[1] && rows[1][2]),
            erpUserId: cleanStr(rows[1] && rows[1][6]),
            actionState: cleanStr(rows[0] && rows[0][10]),
            erpStatus: cleanStr(rows[1] && rows[1][10]),
            quoteId: cleanStr(rows[2] && rows[2][10]),
            folio: cleanStr(rows[2] && rows[2][12]),
            lastSync: cleanStr(rows[4] && rows[4][10])
        };
    }

    window.submitQuoteToSystem = async function (sendToErp, confirmed) {
        if (isGuestSession() || quoteSubmitInFlight) return;
        if (!activeAdvisorSession || activeAdvisorSession.mustChangeKey) {
            openAuthModalForStartup();
            return;
        }
        if (isActiveQuoteCompleted()) {
            renderQuoteStatusBanner(
                'warn',
                '<div>Esta cotización ya fue terminada y cerrada. Presiona <strong>+ Agregar nueva cotización</strong> o cierra esta ventana para capturar una nueva.</div>'
            );
            return;
        }

        const bd = computeQuoteBreakdown();
        if (!bd.lines.length) {
            renderQuoteStatusBanner('err', '<div>Agrega al menos un producto antes de generar o enviar la cotización.</div>');
            return;
        }

        const payload = collectQuoteSubmissionPayload(sendToErp);
        const nameInp = document.getElementById('quoteClientNameInput');
        if (nameInp && !cleanStr(nameInp.value)) {
            nameInp.focus();
            renderQuoteStatusBanner(
                'warn',
                '<div>Ingresa el <strong>' +
                    (payload.isProyecto ? 'Nombre del Proyecto / Cliente' : 'Nombre del Cliente / Prospecto') +
                '</strong> para registrar la cotización.</div>'
            );
            return;
        }

        // Creación directa en 1 paso sin modal intermedio de confirmación
        const btnRev = document.getElementById('btnLoadPlantillaReview');
        const btnSend = document.getElementById('btnSendQuoteErp');
        quoteSubmitInFlight = true;
        if (btnRev) btnRev.disabled = true;
        if (btnSend) {
            btnSend.disabled = true;
            btnSend.textContent = 'Creando...';
        }

        renderQuoteStatusBanner(
            'warn',
            '<div class="font-extrabold uppercase">' +
                (sendToErp ? 'Creando cotización...' : 'Guardando revisión...') +
            '</div>' +
            '<div>Sucursal: <strong>' + escapeHtml(payload.erpStore) + '</strong> · Folio: <strong>' + escapeHtml(payload.orderCode) + '</strong></div>'
        );

        try {
            let res = await callInvWebAppPost('inv_submit_quote', payload, 65000);
            const retryDelaysMs = (typeof window !== 'undefined' && Array.isArray(window.__CREATA_QUOTE_RETRY_DELAYS_MS))
                ? window.__CREATA_QUOTE_RETRY_DELAYS_MS
                : [2500, 5000];
            for (let rIdx = 0; rIdx < retryDelaysMs.length && res && !res.ok && res.retryable === true; rIdx++) {
                renderQuoteStatusBanner(
                    'warn',
                    '<div class="font-extrabold uppercase">⏳ Servidor ocupado · Reintentando automáticamente (' + (rIdx + 1) + '/' + retryDelaysMs.length + ')...</div>' +
                    '<div>' + escapeHtml(cleanStr(res.error) || 'Otra operación estaba en curso; reintentando sin duplicar folio.') + '</div>'
                );
                await new Promise(r => setTimeout(r, Math.max(0, Number(retryDelaysMs[rIdx]) || 0)));
                res = await callInvWebAppPost('inv_submit_quote', payload, 65000);
            }

            const isSilentAuthReject = Boolean(res && !res.ok && !res.unavailable && !res.needsRedeploy && !res.forbidden && !cleanStr(res.error));
            if ((res && res.authRequired) || isSilentAuthReject) {
                const authMsg = (res && res.error) || 'Tu sesión requiere confirmación para emitir tu cotización.';
                renderQuoteStatusBanner(
                    'warn',
                    '<div class="font-extrabold uppercase">Verificación requerida</div>' +
                    '<div>' + escapeHtml(authMsg) + '</div>'
                );
                promptSessionReauth(authMsg, !!sendToErp);
                return;
            }

            if (res && res.ok) {
                if (res.nextFolioByStore) {
                    applyServerFolioMap(res.nextFolioByStore);
                }
                const folioFromRes = cleanStr(res.folio);
                if (folioFromRes) {
                    registerObservedFolio(folioFromRes, payload.erpStore);
                }
                const assignedFolio = folioFromRes ||
                    ((res.orderCode && !/^[A-Z]+-\d+$/i.test(String(res.orderCode))) ? cleanStr(res.orderCode) : '') ||
                    payload.orderCode;

                if (res.nextOrderCode && !/^[A-Z]+-\d+$/i.test(String(res.nextOrderCode))) {
                    currentNextOrderCode = cleanStr(res.nextOrderCode);
                    liveNextFolioByStore[String(payload.erpStore).toUpperCase()] = currentNextOrderCode;
                } else {
                    currentNextOrderCode = getEstimatedStoreFolio(payload.erpStore, payload.orderPrefix);
                }
                if (Array.isArray(res.recentQuotes)) {
                    myRecentQuotesList = res.recentQuotes;
                    renderMyRecentQuotes(myRecentQuotesList);
                }
                populateQuoteAdvisorControls();

                if (!sendToErp) {
                    lastSubmittedQuoteMeta = {
                        orderCode: assignedFolio,
                        folio: '',
                        quoteId: '',
                        createdAt: cleanStr(res.lastSync),
                        quoteType: res.quoteType || payload.quoteType
                    };
                    syncActiveQuoteDraftStorage();
                    renderQuoteStatusBanner(
                        'ok',
                        '<div class="font-extrabold uppercase">✓ Revisión guardada</div>' +
                        '<div>Sucursal: <strong>' + escapeHtml(res.erpStore || payload.erpStore) + '</strong></div>'
                    );
                    return;
                }

                const isEditingExisting = !!(cleanStr(payload.editingQuoteId) || cleanStr(payload.editingFolio));

                const prependNewlyGeneratedQuotePdfToView = function (metaObj) {
                    if (!metaObj) return;
                    cacheSubmittedQuoteForInstantEdit(metaObj, payload, bd);
                    const qidClean = cleanStr(metaObj.quoteId);
                    const folClean = cleanStr(metaObj.folio || metaObj.orderCode);
                    if (!qidClean && (!folClean || /^[A-Z]+-\d+$/i.test(folClean))) return;
                    newlyGeneratedQuoteHighlightKey = (qidClean ? ('ID:' + qidClean) : '') || (folClean ? ('F:' + folClean) : '');
                    const skusTxt = Array.isArray(bd.lines)
                        ? bd.lines.map(ln => cleanStr(ln.sku) + ' x' + (Number(ln.qty) || 1)).join(', ')
                        : '';
                    let matchedExistingIdx = -1;
                    if (Array.isArray(myRecentQuotesList)) {
                        matchedExistingIdx = myRecentQuotesList.findIndex(existing => {
                            if (!existing) return false;
                            if (qidClean && cleanStr(existing.quoteId) === qidClean) return true;
                            if (folClean && (cleanStr(existing.folio) === folClean || cleanStr(existing.orderCode) === folClean)) return true;
                            return false;
                        });
                    }
                    if (matchedExistingIdx >= 0) {
                        const prevEntry = myRecentQuotesList[matchedExistingIdx] || {};
                        myRecentQuotesList[matchedExistingIdx] = Object.assign({}, prevEntry, {
                            orderCode: folClean || prevEntry.orderCode || qidClean,
                            folio: folClean || prevEntry.folio,
                            quoteId: qidClean || prevEntry.quoteId,
                            createdAt: cleanStr(metaObj.createdAt) || prevEntry.createdAt || new Date().toLocaleString('es-MX'),
                            clientName: cleanStr(payload.clientName) || prevEntry.clientName,
                            clientPhone: cleanStr(payload.clientPhone) || prevEntry.clientPhone || '',
                            deliveryDate: cleanStr(payload.deliveryDate) || prevEntry.deliveryDate || '',
                            extraDiscount: String(bd.extraDiscount || 0),
                            notes: cleanStr(payload.notes),
                            itemsCount: String(Array.isArray(bd.lines) ? bd.lines.length : 0),
                            skusSummary: skusTxt,
                            total: formatPrice(bd && bd.totalWithIva) || prevEntry.total || '',
                            status: isEditingExisting ? 'COTIZACIÓN ACTUALIZADA' : (prevEntry.status || 'COTIZACIÓN REGISTRADA')
                        });
                    } else {
                        const newEntry = {
                            orderCode: folClean || qidClean,
                            folio: folClean,
                            quoteId: qidClean,
                            createdAt: cleanStr(metaObj.createdAt) || new Date().toLocaleString('es-MX'),
                            quoteType: cleanStr(metaObj.quoteType || payload.quoteType),
                            branchTab: cleanStr(activeAdvisorSession && activeAdvisorSession.sheetTab),
                            erpStore: cleanStr(payload.erpStore),
                            advisorEmail: String((activeAdvisorSession && activeAdvisorSession.correo) || payload.advisorEmail || '').trim().toLowerCase(),
                            advisorName: cleanStr((activeAdvisorSession && activeAdvisorSession.nombre) || payload.advisorName),
                            erpAdvisor: cleanStr(payload.erpAdvisorLabel),
                            erpUserId: cleanStr(metaObj.erpUserId || payload.erpAdvisorId),
                            clientName: cleanStr(payload.clientName),
                            clientPhone: cleanStr(payload.clientPhone),
                            deliveryDate: cleanStr(payload.deliveryDate),
                            extraDiscount: String(bd.extraDiscount || 0),
                            notes: cleanStr(payload.notes),
                            itemsCount: String(Array.isArray(bd.lines) ? bd.lines.length : 0),
                            skusSummary: skusTxt,
                            total: formatPrice(bd && bd.totalWithIva) || '',
                            status: isEditingExisting ? 'COTIZACIÓN ACTUALIZADA' : 'COTIZACIÓN REGISTRADA'
                        };
                        myRecentQuotesList = [newEntry].concat(Array.isArray(myRecentQuotesList) ? myRecentQuotesList : []);
                    }
                    renderMyRecentQuotes(myRecentQuotesList);

                    // Puente local inmediato hacia Seguimiento + evitar duplicados si el servidor ya registró
                    try {
                        const segFolio = folClean || qidClean;
                        if (segFolio) {
                            const segBridgeQuote = {
                                folio: segFolio,
                                quoteId: qidClean,
                                fecha: new Date().toISOString().slice(0, 10),
                                sheetTab: cleanStr((activeAdvisorSession && activeAdvisorSession.sheetTab) || payload.sheetTab),
                                erpStore: cleanStr(payload.erpStore),
                                advisorEmail: String((activeAdvisorSession && activeAdvisorSession.correo) || payload.advisorEmail || '').trim().toLowerCase(),
                                advisorName: cleanStr((activeAdvisorSession && activeAdvisorSession.nombre) || payload.advisorName),
                                clientName: cleanStr(payload.clientName),
                                clientPhone: cleanStr(payload.clientPhone),
                                items: Array.isArray(bd.lines) ? bd.lines.map(ln => {
                                    const lnSku = cleanStr(ln.sku).toUpperCase();
                                    const catIt = bySkuMap.get(lnSku);
                                    return {
                                        sku: lnSku,
                                        name: cleanStr(ln.name),
                                        model: cleanStr(ln.model || (catIt && catIt.mo) || ''),
                                        qty: Math.max(1, Number(ln.qty) || 1),
                                        price: Number(ln.unitFinal !== undefined ? ln.unitFinal : (ln.unitDiscounted || ln.unitList || 0)) || 0
                                    };
                                }) : []
                            };
                            try {
                                const bridgeKey = 'creata_live_app_quotes_bridge_v1';
                                const prevList = JSON.parse(localStorage.getItem(bridgeKey) || '[]');
                                const cleanList = Array.isArray(prevList)
                                    ? prevList.filter(x => x && cleanStr(x.folio).toUpperCase() !== segFolio.toUpperCase())
                                    : [];
                                cleanList.unshift(segBridgeQuote);
                                localStorage.setItem(bridgeKey, JSON.stringify(cleanList.slice(0, 120)));
                            } catch (eLs) {}
                            if (!res.serverLoggedHistorial) {
                                callInvWebAppPost('inv_log_event', {
                                    authToken: (activeAdvisorSession && activeAdvisorSession.authToken) || '',
                                    classification: 'MOVIMIENTO',
                                    module: 'SEGUIMIENTO_COTIZACIONES',
                                    event: 'SEG_NUEVA_COTIZACION_APP',
                                    status: '✅ OK',
                                    user: segBridgeQuote.advisorName || segBridgeQuote.advisorEmail || 'Asesor',
                                    branch: segBridgeQuote.erpStore || segBridgeQuote.sheetTab || 'SUCURSAL',
                                    ref: segFolio,
                                    detail: JSON.stringify(segBridgeQuote),
                                    analysis: isEditingExisting ? 'Cotización actualizada en inventario.' : 'Cotización creada en inventario.'
                                }, 12000).catch(() => {});
                            }
                            if (!res.serverLoggedSeguimiento) {
                                callInvWebAppPost('seg_action', {
                                    authToken: (activeAdvisorSession && activeAdvisorSession.authToken) || '',
                                    subAction: 'SEG_NUEVA_COTIZACION_APP',
                                    folio: segFolio,
                                    payload: segBridgeQuote
                                }, 12000).catch(() => {});
                            }
                            if (window.CreataSeguimientoModule && typeof window.CreataSeguimientoModule.refresh === 'function') {
                                window.CreataSeguimientoModule.refresh();
                            }
                            if (window.CreataHistorialModule && typeof window.CreataHistorialModule.refresh === 'function') {
                                window.CreataHistorialModule.refresh();
                            }
                        }
                    } catch (eSeg) {}
                };

                if (res.sentLiveToErp) {
                    const folioTxt = folioFromRes || assignedFolio || ('ID-' + cleanStr(res.quoteId));
                    const qidTxt = cleanStr(res.quoteId);
                    const uidTxt = cleanStr(res.erpUserId || payload.erpAdvisorId);
                    lastSubmittedQuoteMeta = {
                        orderCode: folioTxt,
                        folio: folioTxt,
                        quoteId: qidTxt,
                        erpUserId: uidTxt,
                        createdAt: cleanStr(res.lastSync),
                        quoteType: res.quoteType || payload.quoteType
                    };
                    quoteDraftMeta.editingQuoteId = '';
                    quoteDraftMeta.editingFolio = '';
                    const curDoneDraft = getActiveQuoteDraft();
                    if (curDoneDraft && curDoneDraft.meta) {
                        curDoneDraft.meta.editingQuoteId = '';
                        curDoneDraft.meta.editingFolio = '';
                    }
                    prependNewlyGeneratedQuotePdfToView(lastSubmittedQuoteMeta);
                    markActiveQuoteCompleted(lastSubmittedQuoteMeta);
                    populateQuoteAdvisorControls();
                    renderQuoteStatusBanner(
                        'ok',
                        '<div class="font-extrabold uppercase">✓ CREATA-muebles-cotización ' + (isEditingExisting ? 'actualizada' : 'creada') + '</div>' +
                        '<div>Folio (' + escapeHtml(payload.erpStore) + '): <strong>' + escapeHtml(folioTxt) + '</strong></div>' +
                        '<div class="pt-1 flex flex-wrap items-center gap-3">' +
                            '<button type="button" onclick="downloadAcceptedQuoteOriginalPdf(this)" class="underline font-extrabold" style="color:#146342;">⬇ Descargar PDF</button>' +
                            '<button type="button" onclick="sendAcceptedQuoteToClientWhatsApp(this)" class="underline font-extrabold" style="color:#146342;">📲 Enviar</button>' +
                            '<button type="button" onclick="printQuoteTemplate()" class="underline font-extrabold">Vista</button>' +
                            '<button type="button" onclick="startFreshQuoteAfterCompleted()" class="underline font-extrabold" style="color:#1A1816;">+ Nueva</button>' +
                        '</div>'
                    );
                    openQuoteAcceptedModal(payload, lastSubmittedQuoteMeta, {
                        isQueued: false,
                        isUpdated: isEditingExisting,
                        forceRefreshPdf: isEditingExisting
                    });
                    // Pre-cargar PDF en segundo plano con enlace compartible listo para adjuntar en 1-tap Enviar / Descargar
                    window.downloadOriginalErpQuotePdf({
                        quoteId: qidTxt,
                        folio: folioTxt,
                        erpUserId: uidTxt,
                        clientName: payload.clientName,
                        erpStore: payload.erpStore,
                        createShareLink: true,
                        autoTriggered: true,
                        skipBrowserDownload: true,
                        triggerBtn: document.getElementById('btnDownloadErpPdfModal')
                    });
                    return;
                }

                let latest = res;
                for (let attempt = 0; attempt < 6; attempt++) {
                    if (latest && (cleanStr(latest.folio) || cleanStr(latest.quoteId) || /COTIZACI[ÓO]N CREADA|ENVIADA EN VIVO|ERROR/i.test(String(latest.erpStatus || '')))) {
                        break;
                    }
                    await new Promise(r => setTimeout(r, 3000));
                    const polled = await readLivePlantillaHeaderStatus();
                    if (polled) latest = polled;
                }

                const folioFallback = cleanStr(latest && latest.folio);
                const qidFallback = cleanStr(latest && latest.quoteId);
                if (folioFallback || qidFallback) {
                    if (folioFallback) registerObservedFolio(folioFallback, payload.erpStore);
                    const uidFallback = cleanStr((latest && latest.erpUserId) || payload.erpAdvisorId);
                    lastSubmittedQuoteMeta = {
                        orderCode: folioFallback || assignedFolio,
                        folio: folioFallback,
                        quoteId: qidFallback,
                        erpUserId: uidFallback,
                        createdAt: cleanStr(latest && latest.lastSync),
                        quoteType: payload.quoteType
                    };
                    prependNewlyGeneratedQuotePdfToView(lastSubmittedQuoteMeta);
                    markActiveQuoteCompleted(lastSubmittedQuoteMeta);
                    populateQuoteAdvisorControls();
                    renderQuoteStatusBanner(
                        'ok',
                        '<div class="font-extrabold uppercase">✓ CREATA-muebles-cotización registrada</div>' +
                        '<div>Folio: <strong>' + escapeHtml(folioFallback || assignedFolio) + '</strong></div>' +
                        '<div class="pt-1 flex flex-wrap items-center gap-3">' +
                            '<button type="button" onclick="downloadAcceptedQuoteOriginalPdf(this)" class="underline font-extrabold" style="color:#146342;">⬇ Descargar PDF</button>' +
                            '<button type="button" onclick="sendAcceptedQuoteToClientWhatsApp(this)" class="underline font-extrabold" style="color:#146342;">📲 Enviar</button>' +
                            '<button type="button" onclick="printQuoteTemplate()" class="underline font-extrabold">Vista</button>' +
                            '<button type="button" onclick="startFreshQuoteAfterCompleted()" class="underline font-extrabold" style="color:#1A1816;">+ Nueva</button>' +
                        '</div>'
                    );
                    openQuoteAcceptedModal(payload, lastSubmittedQuoteMeta, { isQueued: false });
                    window.downloadOriginalErpQuotePdf({
                        quoteId: qidFallback,
                        folio: folioFallback || assignedFolio,
                        erpUserId: uidFallback,
                        clientName: payload.clientName,
                        erpStore: payload.erpStore,
                        createShareLink: true,
                        autoTriggered: true,
                        skipBrowserDownload: true,
                        triggerBtn: document.getElementById('btnDownloadErpPdfModal')
                    });
                } else if (res.queuedForDaemon) {
                    lastSubmittedQuoteMeta = {
                        orderCode: assignedFolio,
                        folio: '',
                        quoteId: '',
                        createdAt: cleanStr(res.lastSync),
                        quoteType: payload.quoteType
                    };
                    markActiveQuoteCompleted(lastSubmittedQuoteMeta);
                    renderQuoteStatusBanner(
                        'warn',
                        '<div class="font-extrabold uppercase">⏳ Cotización en cola</div>' +
                        '<div class="pt-1 flex flex-wrap items-center gap-3">' +
                            '<button type="button" onclick="sendAcceptedQuoteToClientWhatsApp(this)" class="underline font-extrabold" style="color:#146342;">📲 Enviar</button>' +
                            '<button type="button" onclick="printQuoteTemplate()" class="underline font-extrabold">Vista</button>' +
                            '<button type="button" onclick="startFreshQuoteAfterCompleted()" class="underline font-extrabold" style="color:#1A1816;">+ Nueva</button>' +
                        '</div>'
                    );
                    openQuoteAcceptedModal(payload, lastSubmittedQuoteMeta, { isQueued: true });
                } else {
                    renderQuoteStatusBanner(
                        'warn',
                        '<div class="font-extrabold uppercase">Cotización registrada en revisión</div>'
                    );
                }
                return;
            }

            if (res && !res.ok && !res.unavailable && !res.needsRedeploy && (res.error || res.forbidden)) {
                renderQuoteStatusBanner(
                    'err',
                    '<div class="font-extrabold uppercase">' + (res.forbidden ? 'Permiso denegado' : 'No se pudo registrar la cotización') + '</div>' +
                    '<div>' + escapeHtml(res.error || 'Tu cuenta no tiene permisos activos para emitir esta cotización.') + '</div>'
                );
                return;
            }

            if (sendToErp && (!res || res.unavailable)) {
                try {
                    const liveHeaderCheck = await readLivePlantillaHeaderStatus();
                    const recFolio = cleanStr(liveHeaderCheck && liveHeaderCheck.folio);
                    const recQid = cleanStr(liveHeaderCheck && liveHeaderCheck.quoteId);
                    const recStatus = cleanStr(liveHeaderCheck && liveHeaderCheck.erpStatus);
                    const recStore = cleanStr(liveHeaderCheck && liveHeaderCheck.erpStore).toUpperCase();
                    const expectedStore = cleanStr(payload.erpStore).toUpperCase();
                    const alreadyKnown = Array.isArray(myRecentQuotesList) && myRecentQuotesList.some(existing => {
                        if (!existing) return false;
                        if (recQid && cleanStr(existing.quoteId) === recQid) return true;
                        if (recFolio && (cleanStr(existing.folio) === recFolio || cleanStr(existing.orderCode) === recFolio)) return true;
                        return false;
                    });
                    if ((recFolio || recQid) && !alreadyKnown && !/ERROR/i.test(recStatus) && (!expectedStore || !recStore || recStore === expectedStore)) {
                        if (recFolio) registerObservedFolio(recFolio, payload.erpStore);
                        const recUid = cleanStr((liveHeaderCheck && liveHeaderCheck.erpUserId) || payload.erpAdvisorId);
                        lastSubmittedQuoteMeta = {
                            orderCode: recFolio || payload.orderCode,
                            folio: recFolio,
                            quoteId: recQid,
                            erpUserId: recUid,
                            createdAt: cleanStr(liveHeaderCheck && liveHeaderCheck.lastSync),
                            quoteType: payload.quoteType
                        };
                        markActiveQuoteCompleted(lastSubmittedQuoteMeta);
                        populateQuoteAdvisorControls();
                        renderQuoteStatusBanner(
                            'ok',
                            '<div class="font-extrabold uppercase">✓ Cotización confirmada en S Mueblería</div>' +
                            '<div>Folio: <strong>' + escapeHtml(recFolio || payload.orderCode) + '</strong></div>' +
                            '<div class="pt-1 flex flex-wrap items-center gap-3">' +
                                '<button type="button" onclick="downloadAcceptedQuoteOriginalPdf(this)" class="underline font-extrabold" style="color:#146342;">⬇ Descargar PDF</button>' +
                                '<button type="button" onclick="sendAcceptedQuoteToClientWhatsApp(this)" class="underline font-extrabold" style="color:#146342;">📲 Enviar</button>' +
                                '<button type="button" onclick="startFreshQuoteAfterCompleted()" class="underline font-extrabold" style="color:#1A1816;">+ Nueva</button>' +
                            '</div>'
                        );
                        openQuoteAcceptedModal(payload, lastSubmittedQuoteMeta, { isQueued: false });
                        refreshMyLiveQuotesInfo(true);
                        return;
                    }
                } catch (eLiveChk) {}
            }

            if (res && res.needsRedeploy) {
                window.copyCartSummary();
                renderQuoteStatusBanner(
                    'warn',
                    '<div class="font-extrabold uppercase">Plantilla generada y copiada al portapapeles</div>' +
                    '<div>Actualiza la versión publicada de <code>AppsScript_Creata_Drive_Sheets.gs</code> en <em>Extensiones → Apps Script → Implementar → Administrar implementaciones → Editar → Nueva versión</em> para registrar directamente la cotización.</div>' +
                    '<div class="pt-1"><button type="button" onclick="printQuoteTemplate()" class="underline font-extrabold">Abrir Vista / PDF de esta Cotización →</button></div>'
                );
                return;
            }

            const rawNetErr = cleanStr(res && res.error);
            const isAbortTimeout = /abort|timeout|timed?\s*out/i.test(rawNetErr);
            const netErrDesc = isAbortTimeout
                ? 'La conexión superó los 65 segundos sin respuesta de S Mueblería (posible saturación o caída temporal en sistema.smuebleria.com). Verifica en "Ver pdf" si alcanzó a registrarse antes de reintentar.'
                : ('No se recibió respuesta del servidor en este momento' + (rawNetErr ? (' (' + escapeHtml(rawNetErr) + ')') : '') + '. Verifica tu conexión o el estado de S Mueblería e intenta nuevamente.');
            renderQuoteStatusBanner(
                'err',
                '<div class="font-extrabold uppercase">⚠️ Sin respuesta de S Mueblería / Tiempo de espera agotado</div>' +
                '<div>' + netErrDesc + '</div>' +
                '<div class="pt-1 flex flex-wrap items-center gap-3">' +
                    '<button type="button" onclick="submitQuoteToSystem(true)" class="underline font-extrabold">🔄 Reintentar</button>' +
                    '<button type="button" onclick="openQuoteGeneratedPdfsModal()" class="underline font-extrabold">📄 Ver pdf</button>' +
                    '<button type="button" onclick="printQuoteTemplate()" class="underline font-extrabold">Vista previa</button>' +
                '</div>'
            );
        } catch (quoteErr) {
            const msgErr = (quoteErr && quoteErr.message) ? quoteErr.message : String(quoteErr);
            reportSystemHistoryEvent({
                classification: 'FALLO DE CÓDIGO',
                module: 'inventario-app.js · submitQuoteOrder',
                event: 'EXCEPCIÓN EN ENVÍO DE COTIZACIÓN',
                status: '❌ ERROR',
                ref: payload.orderCode || '',
                detail: msgErr,
                analysis: cleanStr(quoteErr && quoteErr.stack) || 'Excepción en cliente durante el flujo de envío de cotización.'
            });
            renderQuoteStatusBanner(
                'err',
                '<div class="font-extrabold uppercase">Ocurrió un error al procesar la cotización</div>' +
                '<div>' + escapeHtml(msgErr) + '</div>'
            );
        } finally {
            quoteSubmitInFlight = false;
            const lockedNow = isActiveQuoteCompleted();
            if (btnRev) btnRev.disabled = lockedNow;
            if (btnSend) {
                btnSend.disabled = lockedNow;
                btnSend.textContent = 'Crear Cotización';
            }
        }
    };

