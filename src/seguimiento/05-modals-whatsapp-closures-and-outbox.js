  // ============================================================================
  // MODAL DE SEGUIMIENTO (PLANTILLAS #2 INTACTAS + ADJUNTAR FOTO #14)
  // ============================================================================
  function openPreviewModal(folio) {
    const q = (APP_STATE.quotes || []).find(x => x.Folio_ERP === folio);
    if (!q) return;

    ACTIVE_MODAL_QUOTE = q;
    const sucRule = (APP_STATE.sucursales && APP_STATE.sucursales[q.Sucursal]) || {};

    const setT = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    setT('seg_previewCliente', q.Cliente || 'Cliente');
    setT('seg_previewPhoneVal', q.WhatsApp_Cliente || 'Sin número');
    setT('seg_previewAsesor', q.Asesor || '--');
    setT('seg_previewAsesorContact', `${q.Tel_Asesor || 'S/N'} · ${q.Correo_Asesor || ''}`);
    setT('seg_previewSucursal', `${sucRule.label || q.Sucursal} · ${q.Folio_ERP} (${q.Fecha_Cotizacion})`);

    const badgeEl = $('seg_previewUrgencyBadge');
    if (badgeEl) badgeEl.innerHTML = renderBadge(q);

    const contactBox = $('seg_previewLastContacted');
    if (contactBox) {
      if (q.Cerrada || q.Archivada) {
        const cierreParts = [
          `📦 Archivada (${q.Estatus_Cierre || 'Cerrada'}${q.Archivo_Origen === 'ERP' ? ' · ERP' : ''})`,
          q.Motivo_Cierre || '',
          q.Fecha_Cierre || ''
        ].filter(Boolean);
        contactBox.textContent = cierreParts.join(' · ');
      } else {
        contactBox.textContent = q.Fecha_Ultimo_Aviso
          ? `🕒 Último aviso enviado: ${q.Fecha_Ultimo_Aviso}`
          : '🕒 Sin registro de aviso previo';
      }
    }

    SELECTED_ITEMS_SET.clear();
    (q.items || []).forEach(it => SELECTED_ITEMS_SET.add(it.ID_Partida));
    renderModalItemsCheckboxes();

    const tabsWrap = $('seg_modalRecipientTabs');
    if (tabsWrap) {
      const canSupervise = Boolean(APP_STATE.user && (APP_STATE.user.es_gerente || APP_STATE.user.is_master));
      tabsWrap.classList.toggle('cm-hidden', !canSupervise);
    }

    setModalRecipient('CLIENTE');
    $('seg_previewModal')?.classList.remove('cm-hidden');
    if (!_segRestoringCheckpoint) notifySegBackStatePush('seg_preview_modal');
    saveSegUiCheckpointNow();
  }

  function closePreviewModal() {
    $('seg_previewModal')?.classList.add('cm-hidden');
    ACTIVE_MODAL_QUOTE = null;
    saveSegUiCheckpointNow();
  }

  function renderModalItemsCheckboxes() {
    if (!ACTIVE_MODAL_QUOTE) return;
    const container = $('seg_modalItemsList');
    if (!container) return;
    const items = ACTIVE_MODAL_QUOTE.items || [];

    container.innerHTML = items.map(it => {
      const isChecked = SELECTED_ITEMS_SET.has(it.ID_Partida);
      const stTotal = parseInt(it.Stock_Actual_Total || 0, 10);
      const pillCls = stTotal <= 5 ? 'cm-pill-rose' : 'cm-pill-emerald';
      const photo = getItemPhotoMeta(it);
      const hasPhoto = Boolean(photo && photo.fullUrl);

      const thumbHtml = hasPhoto
        ? `<div class="cm-img-stage cm-seg-modal-item-thumb">
             <img width="42" height="42" src="${escapeHtml(photo.thumbUrl || photo.fullUrl)}" alt="${escapeHtml(it.Nombre_Producto)}" referrerpolicy="no-referrer" loading="lazy" decoding="async">
           </div>`
        : '';

      return `
        <div class="cm-seg-modal-item ${isChecked ? 'is-checked' : ''}">
          <label class="cm-seg-modal-item-left" style="cursor:pointer;">
            <input type="checkbox" value="${escapeHtml(it.ID_Partida)}" data-seg-change="item-chk" data-item-id="${escapeHtml(it.ID_Partida)}" ${isChecked ? 'checked' : ''} style="width:18px;height:18px;flex-shrink:0;">
            ${thumbHtml}
            <div style="min-width:0;flex:1;">
              <div style="font-weight:700;color:var(--cm-ink);word-break:break-word;">${escapeHtml(it.Nombre_Producto)}</div>
              <div class="cm-mono" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(it.Clave_Producto)} · ${escapeHtml(it.Cantidad_Cotizada)} pz</div>
            </div>
          </label>
          <div class="cm-seg-modal-item-right">
            <span class="cm-pill ${pillCls}">${stTotal} pz</span>
          </div>
        </div>
      `;
    }).join('');

    const masterChk = $('seg_chkSelectAllItems');
    if (masterChk) {
      masterChk.checked = (SELECTED_ITEMS_SET.size === items.length && items.length > 0);
    }

    applySilentImageProtection(container);
  }

  function toggleItemSelection(idPartida, isChecked) {
    if (isChecked) SELECTED_ITEMS_SET.add(idPartida);
    else SELECTED_ITEMS_SET.delete(idPartida);
    renderModalItemsCheckboxes();
    rebuildModalMessage();
    saveSegUiCheckpointNow();
  }

  function toggleSelectAllItems(selectAll) {
    if (!ACTIVE_MODAL_QUOTE) return;
    const items = ACTIVE_MODAL_QUOTE.items || [];
    if (selectAll) items.forEach(it => SELECTED_ITEMS_SET.add(it.ID_Partida));
    else SELECTED_ITEMS_SET.clear();
    renderModalItemsCheckboxes();
    rebuildModalMessage();
    saveSegUiCheckpointNow();
  }

  function setModalRecipient(recipient) {
    ACTIVE_RECIPIENT = recipient;
    const btnCli = $('seg_btnRecipientCliente');
    const btnAdv = $('seg_btnRecipientAsesor');
    const tplSelector = $('seg_modalToneSelectorWrap');
    const btnWa = $('seg_btnActionWhatsApp');
    const btnEm = $('seg_btnActionEmail');

    if (btnCli) btnCli.classList.toggle('is-active', recipient === 'CLIENTE');
    if (btnAdv) btnAdv.classList.toggle('is-active', recipient === 'ASESOR');

    if (recipient === 'CLIENTE') {
      if (tplSelector) tplSelector.classList.remove('cm-hidden');
      if (btnWa) btnWa.textContent = '📲 Enviar WhatsApp al Cliente';
      if (btnEm) btnEm.textContent = '✉️ Enviar Correo al Cliente';
      rebuildModalMessage();
    } else {
      if (tplSelector) tplSelector.classList.add('cm-hidden');
      if (btnWa) btnWa.textContent = '📲 Enviar WhatsApp al Asesor';
      if (btnEm) btnEm.textContent = '✉️ Enviar Correo al Asesor';
      buildAdvisorAlertMessage();
    }
    saveSegUiCheckpointNow();
  }

  function selectModalTemplate(tplKey) {
    ACTIVE_MODAL_TPL_KEY = tplKey;
    ACTIVE_RECIPIENT = 'CLIENTE';
    const idMap = {
      'EMOCIONAL': 'seg_btnTplEmocional',
      'SOLO_PISO': 'seg_btnTplPiso',
      'SEGUIMIENTO': 'seg_btnTplSeguimiento'
    };
    Object.keys(idMap).forEach(k => {
      const btn = $(idMap[k]);
      if (btn) btn.classList.toggle('is-active', k === tplKey);
    });
    rebuildModalMessage();
    saveSegUiCheckpointNow();
  }

  // KEPT INTACT per User Decision #3 (Seguimiento WhatsApp templates preserved)
  function buildAdvisorAlertMessage() {
    if (!ACTIVE_MODAL_QUOTE) return;
    const q = ACTIVE_MODAL_QUOTE;
    const sucRule = (APP_STATE.sucursales && APP_STATE.sucursales[q.Sucursal]) || {};
    const selectedItems = (q.items || []).filter(it => SELECTED_ITEMS_SET.has(it.ID_Partida));

    let listaPiezas = '';
    selectedItems.forEach(it => {
      const st = parseInt(it.Stock_Actual_Total || 0, 10);
      listaPiezas += `• ${it.Nombre_Producto} — Stock actual: ${st} pzas (Cotizadas: ${it.Cantidad_Cotizada})\n`;
    });
    if (!listaPiezas) listaPiezas = '• Mobiliario seleccionado en cotización.\n';

    const msg = `Hola *${q.Asesor || 'Asesor'}* (${sucRule.label || q.Sucursal}), seguimiento prioritario de cotización en *CREATA muebles*:\n\n` +
      `• Cliente: *${q.Cliente}* (Folio *${q.Folio_ERP}*)\n` +
      `• Teléfono Cliente: *${q.WhatsApp_Cliente || 'Sin número registrado'}*\n` +
      `• Mobiliario con stock urgente:\n${listaPiezas}\n` +
      `Favor de contactar hoy al cliente para coordinar el apartado y asegurar la entrega inmediata. ¡Quedo atento a tus comentarios!`;

    const area = $('seg_previewMessageText');
    if (area) area.value = msg;
  }

  // KEPT INTACT per User Decision #3 (EMOCIONAL, SOLO_PISO, SEGUIMIENTO preserved verbatim)
  function rebuildModalMessage() {
    if (!ACTIVE_MODAL_QUOTE) return;
    if (ACTIVE_RECIPIENT === 'ASESOR') {
      buildAdvisorAlertMessage();
      saveSegUiCheckpointNow();
      return;
    }
    const q = ACTIVE_MODAL_QUOTE;
    const selectedItems = (q.items || []).filter(it => SELECTED_ITEMS_SET.has(it.ID_Partida));
    const area = $('seg_previewMessageText');
    if (selectedItems.length === 0) {
      if (area) area.value = '(Selecciona al menos una pieza de la lista superior para generar el mensaje).';
      saveSegUiCheckpointNow();
      return;
    }

    const bulletLines = selectedItems.map(it => {
      const st = parseInt(it.Stock_Actual_Total || 0, 10);
      const cant = parseInt(it.Cantidad_Cotizada || 1, 10);
      let disponibilidad = '';
      if (st <= 0) {
        disponibilidad = 'actualmente agotado para entrega inmediata (requiere pedido de fábrica).';
      } else if (st < cant) {
        disponibilidad = `contamos con ${st} pza(s) listas de las ${cant} que necesitas.`;
      } else if (st === 1) {
        disponibilidad = '¡última pieza disponible para entrega inmediata!';
      } else if (st <= 3) {
        disponibilidad = `¡solo nos quedan ${st} piezas disponibles!`;
      } else {
        disponibilidad = `contamos con ${st} piezas listas para entrega inmediata.`;
      }
      return `• ${it.Nombre_Producto} (${cant} pza) — ${disponibilidad}`;
    }).join('\n');

    let rendered = '';
    if (ACTIVE_MODAL_TPL_KEY === 'SOLO_PISO') {
      rendered = `¡Hola ${q.Cliente}! Te saluda ${q.Asesor} de CREATA muebles. 😊\n\n` +
        `Dando seguimiento al proyecto de tu hogar, te aviso con mucho cariño que del mobiliario que te encantó ya se agotaron las existencias de almacén y únicamente nos queda la última pieza disponible en piso de exhibición:\n` +
        `${bulletLines}\n\n` +
        `Está en excelente estado y lista para entrega inmediata. ¿Te gustaría que te genere el apartado hoy mismo, aprovechar la promoción y asegurar la entrega inmediata en tu casa?\n\n` +
        `¡Quedo a tus órdenes para lo que necesites!`;
    } else if (ACTIVE_MODAL_TPL_KEY === 'SEGUIMIENTO') {
      rendered = `¡Hola ${q.Cliente}! Te saluda ${q.Asesor} de CREATA muebles. 😊\n\n` +
        `Espero que estés teniendo un excelente día. Dando seguimiento a tu proyecto y al mobiliario que revisamos juntos:\n` +
        `${bulletLines}\n\n` +
        `Sé la gran ilusión que tienes de ver tu espacio listo y quería verificar cómo vas con las decisiones de tu hogar. ¿Te gustaría que te genere el apartado hoy mismo, aprovechar la promoción y asegurar la entrega inmediata en tu casa?\n\n` +
        `¡Quedo a tus órdenes para lo que necesites!`;
    } else {
      rendered = `¡Hola ${q.Cliente}! Te saluda ${q.Asesor} de CREATA muebles. 😊\n\n` +
        `Te escribo este mensaje porque revisando disponibilidad en inventario vi que del mobiliario que te encantó:\n` +
        `${bulletLines}\n\n` +
        `Sé la gran ilusión que tienes de ver tu espacio listo y no quisiera que te los ganen, ya que son modelos de alta demanda. ¿Te gustaría que te genere el apartado hoy mismo, aprovechar la promoción y asegurar la entrega inmediata en tu casa?\n\n` +
        `¡Quedo a tus órdenes para lo que necesites!`;
    }
    if (area) area.value = rendered;
    saveSegUiCheckpointNow();
  }

  async function sendModalWhatsApp() {
    if (!ACTIVE_MODAL_QUOTE) return;
    const q = ACTIVE_MODAL_QUOTE;
    const msg = cleanStr($('seg_previewMessageText')?.value || '');

    let phone = '';
    if (ACTIVE_RECIPIENT === 'CLIENTE') {
      phone = cleanPhone(q.WhatsApp_Cliente);
      if (!phone || phone.length < 10) {
        showToast('Agrega el celular del cliente primero', '⚠️');
        return;
      }
    } else {
      phone = cleanPhone(q.Tel_Asesor);
      if (!phone || phone.length < 10) {
        const promptTel = prompt(`WhatsApp del asesor (${q.Asesor}):`, '');
        if (!promptTel) return;
        phone = cleanPhone(promptTel);
        if (!phone || phone.length < 10) {
          showToast('Ingresa un número válido de al menos 10 dígitos', '⚠️');
          return;
        }
      }
    }

    const nowStr = formatNowStr(false);
    const activeRecipientSnap = ACTIVE_RECIPIENT;
    const activeTplSnap = ACTIVE_MODAL_TPL_KEY;
    q.Fecha_Ultimo_Aviso = nowStr;

    const waUrl = `https://wa.me/52${phone.slice(-10)}?text=${encodeURIComponent(msg)}`;
    const uaStr = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    const isIosPwa = Boolean(
      (typeof navigator !== 'undefined' && navigator.standalone === true) ||
      (/iPhone|iPad|iPod/i.test(uaStr)) ||
      (/Macintosh/i.test(uaStr) && typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0) > 1)
    );
    const openedWin = isIosPwa ? null : global.open(waUrl, '_blank');
    if (openedWin) {
      try { openedWin.opener = null; } catch (eOp) {}
    } else {
      global.location.href = waUrl;
    }

    showToast('WhatsApp abierto', '📲');
    closePreviewModal();

    const contactedMap = readJsonStorage(SEG_CONTACTED_CACHE_KEY, {});
    contactedMap[q.Folio_ERP] = nowStr;
    writeJsonStorage(SEG_CONTACTED_CACHE_KEY, contactedMap);

    persistSeguimientoEvent('SEG_WHATSAPP', q.Folio_ERP, {
      folio: q.Folio_ERP,
      fecha_aviso: nowStr,
      recipient: activeRecipientSnap,
      phone,
      template: activeTplSnap,
      cliente: q.Cliente,
      asesor: q.Asesor,
      sucursal: q.Sucursal,
      usuario: (APP_STATE.user && APP_STATE.user.nombre) || q.Asesor,
      email: (APP_STATE.user && APP_STATE.user.correo) || q.Correo_Asesor
    }, { keepalive: true });

    setTimeout(function () { renderQuotes(); }, 0);
  }

  async function sendModalEmail() {
    if (!ACTIVE_MODAL_QUOTE) return;
    const q = ACTIVE_MODAL_QUOTE;
    const msg = cleanStr($('seg_previewMessageText')?.value || '');

    let destinatario = '';
    let subject = '';
    if (ACTIVE_RECIPIENT === 'CLIENTE') {
      subject = `Seguimiento cotización ${q.Folio_ERP} - CREATA muebles`;
      const promptEmail = prompt('Correo del cliente:', '');
      if (!promptEmail) return;
      destinatario = promptEmail.trim();
    } else {
      subject = `Seguimiento ${q.Folio_ERP} (${q.Cliente}) - CREATA muebles`;
      destinatario = cleanStr(q.Correo_Asesor) || prompt(`Correo del asesor (${q.Asesor}):`, '') || '';
    }
    if (!destinatario) return;

    const nowStr = formatNowStr(false);
    q.Fecha_Ultimo_Aviso = nowStr;

    global.location.href = `mailto:${encodeURIComponent(destinatario)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;

    showToast('Correo registrado', '✉️');
    closePreviewModal();

    const contactedMap = readJsonStorage(SEG_CONTACTED_CACHE_KEY, {});
    contactedMap[q.Folio_ERP] = nowStr;
    writeJsonStorage(SEG_CONTACTED_CACHE_KEY, contactedMap);

    persistSeguimientoEvent('SEG_EMAIL', q.Folio_ERP, {
      folio: q.Folio_ERP,
      fecha_aviso: nowStr,
      destinatario,
      asunto: subject,
      cliente: q.Cliente,
      asesor: q.Asesor,
      sucursal: q.Sucursal,
      usuario: (APP_STATE.user && APP_STATE.user.nombre) || q.Asesor,
      email: (APP_STATE.user && APP_STATE.user.correo) || q.Correo_Asesor
    }, { keepalive: true });

    setTimeout(function () { renderQuotes(); }, 0);
  }

  function copyModalMessage() {
    const txt = $('seg_previewMessageText')?.value || '';
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(0, txt.length);
        if (typeof document.execCommand === 'function') document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (eCopy) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    showToast('Mensaje copiado', '📋');
  }

  async function promptClientPhone(folio) {
    const q = (APP_STATE.quotes || []).find(x => x.Folio_ERP === folio);
    const current = q ? q.WhatsApp_Cliente : '';
    const input = prompt(`WhatsApp del cliente (${q ? q.Cliente : ''}):`, current || '');
    if (input === null) return;

    const clean = cleanPhone(input);
    if (!clean || clean.length < 10) {
      showToast('Ingresa un número válido de al menos 10 dígitos', '⚠️');
      return;
    }
    if (q) {
      q.WhatsApp_Cliente = clean;
      (q.items || []).forEach(it => { it.WhatsApp_Cliente = clean; });
    }
    const phoneMap = readJsonStorage(SEG_PHONES_CACHE_KEY, {});
    phoneMap[folio] = clean;
    writeJsonStorage(SEG_PHONES_CACHE_KEY, phoneMap);

    if (ACTIVE_MODAL_QUOTE && ACTIVE_MODAL_QUOTE.Folio_ERP === folio) {
      ACTIVE_MODAL_QUOTE.WhatsApp_Cliente = clean;
      const pv = $('seg_previewPhoneVal');
      if (pv) pv.textContent = clean || 'Sin número';
      rebuildModalMessage();
    }

    persistSeguimientoEvent('SEG_TELEFONO', folio, {
      folio,
      whatsapp_cliente: clean,
      cliente: q ? q.Cliente : '',
      sucursal: q ? q.Sucursal : 'N/A',
      usuario: (APP_STATE.user && APP_STATE.user.nombre) || 'Usuario',
      email: (APP_STATE.user && APP_STATE.user.correo) || ''
    });

    showToast('Teléfono guardado', '📞');
    renderQuotes();
  }

  // ============================================================================
  // CIERRE DE COTIZACIÓN
  // ============================================================================
  function openModalCerrar(folio) {
    const q = (APP_STATE.quotes || []).find(x => x.Folio_ERP === folio);
    if (!q) return;
    ACTIVE_CLOSE_FOLIO = folio;
    const fEl = $('seg_closeModalFolio');
    const cEl = $('seg_closeModalCliente');
    const cmEl = $('seg_closeModalComentarios');
    if (fEl) fEl.textContent = folio;
    if (cEl) cEl.textContent = q.Cliente || '--';
    if (cmEl) cmEl.value = '';
    selectCloseStatus('GANADA');
    $('seg_modalCerrarCotizacion')?.classList.remove('cm-hidden');
    if (!_segRestoringCheckpoint) notifySegBackStatePush('seg_cerrar_modal');
    saveSegUiCheckpointNow();
  }

  function closeModalCerrar() {
    $('seg_modalCerrarCotizacion')?.classList.add('cm-hidden');
    ACTIVE_CLOSE_FOLIO = null;
    saveSegUiCheckpointNow();
  }

  function selectCloseStatus(status) {
    ACTIVE_CLOSE_STATUS = status;
    const btnG = $('seg_btnCloseStatusGanada');
    const btnP = $('seg_btnCloseStatusPerdida');
    const btnC = $('seg_btnCloseStatusCancelada');
    const selectMotivo = $('seg_closeModalMotivo');

    if (btnG) btnG.className = 'cm-seg-status-btn' + (status === 'GANADA' ? ' is-ganada' : '');
    if (btnP) btnP.className = 'cm-seg-status-btn' + (status === 'PERDIDA' ? ' is-perdida' : '');
    if (btnC) btnC.className = 'cm-seg-status-btn' + (status === 'CANCELADA' ? ' is-cancelada' : '');

    if (selectMotivo) {
      if (status === 'GANADA') {
        selectMotivo.value = 'Venta Concretada Exitosamente';
      } else if (status === 'PERDIDA' && selectMotivo.value === 'Venta Concretada Exitosamente') {
        selectMotivo.value = 'Falta de Inventario / Producto Agotado';
      } else if (status === 'CANCELADA') {
        selectMotivo.value = 'Cambio de Proyecto / No Requiere Mobiliario';
      }
    }
    saveSegUiCheckpointNow();
  }

  async function submitCloseQuote() {
    if (!ACTIVE_CLOSE_FOLIO) return;
    const folio = ACTIVE_CLOSE_FOLIO;
    const motivo = $('seg_closeModalMotivo')?.value || '';
    const comentarios = cleanStr($('seg_closeModalComentarios')?.value || '');
    const q = (APP_STATE.quotes || []).find(x => x.Folio_ERP === folio);
    const nowStr = formatNowStr(false);

    const piezasStr = q && Array.isArray(q.items)
      ? q.items.map(it => `${it.Nombre_Producto} (${it.Cantidad_Cotizada} pza)`).join(' | ')
      : '';

    const closureObj = {
      Fecha_Hora: nowStr,
      Folio_ERP: folio,
      Sucursal: q ? q.Sucursal : '',
      Asesor: q ? q.Asesor : '',
      Correo_Asesor: q ? q.Correo_Asesor : '',
      Cliente: q ? q.Cliente : '',
      WhatsApp_Cliente: q ? q.WhatsApp_Cliente : '',
      Estatus_Cierre: ACTIVE_CLOSE_STATUS,
      Motivo_Cierre: motivo,
      Comentarios: comentarios,
      Total_Productos: q && q.items ? String(q.items.length) : '1',
      Piezas_Cotizadas: piezasStr
    };

    if (q) {
      q.Cerrada = true;
      q.Archivada = true;
      q.Archivo_Origen = 'MANUAL';
      q.Estatus_Cierre = ACTIVE_CLOSE_STATUS;
      q.Motivo_Cierre = motivo;
      q.Comentarios_Cierre = comentarios;
      q.Fecha_Cierre = nowStr;
    }

    APP_STATE.closures[folio] = closureObj;
    const savedClosures = readJsonStorage(SEG_CLOSURES_CACHE_KEY, {});
    savedClosures[folio] = closureObj;
    writeJsonStorage(SEG_CLOSURES_CACHE_KEY, savedClosures);

    persistSeguimientoEvent('SEG_CIERRE', folio, {
      folio,
      fecha_hora: nowStr,
      estatus: ACTIVE_CLOSE_STATUS,
      motivo,
      comentarios,
      sucursal: closureObj.Sucursal,
      asesor: closureObj.Asesor,
      correo_asesor: closureObj.Correo_Asesor,
      cliente: closureObj.Cliente,
      whatsapp_cliente: closureObj.WhatsApp_Cliente,
      total_productos: closureObj.Total_Productos,
      piezas_cotizadas: piezasStr,
      usuario: (APP_STATE.user && APP_STATE.user.nombre) || closureObj.Asesor,
      email: (APP_STATE.user && APP_STATE.user.correo) || closureObj.Correo_Asesor
    });

    closeModalCerrar();
    showToast(`Cotización ${folio} cerrada (${ACTIVE_CLOSE_STATUS}) y archivada automáticamente`, '📦');
    renderQuotes();
  }

  // ============================================================================
  // OUTBOX OFFLINE Y PERSISTENCIA EN BACKEND (CON authToken)
  // ============================================================================
  function enqueueSegOfflineOutbox(item) {
    try {
      const queue = readJsonStorage(SEG_OFFLINE_OUTBOX_KEY, []);
      const arr = Array.isArray(queue) ? queue : [];
      const entry = Object.assign({
        id: (item && item.id) || ('seg_out_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8))
      }, item || {});
      arr.push(entry);
      writeJsonStorage(SEG_OFFLINE_OUTBOX_KEY, arr.slice(-250));
    } catch (e) {}
  }

  function removeSegOutboxById(entryId) {
    try {
      const cur = readJsonStorage(SEG_OFFLINE_OUTBOX_KEY, []);
      const arr = Array.isArray(cur) ? cur : [];
      writeJsonStorage(SEG_OFFLINE_OUTBOX_KEY, arr.filter((it) => it && it.id !== entryId));
    } catch (e) {}
  }

  const SEG_SYNC_BROADCAST_CHANNEL = 'creata_seg_sync_channel_v1';
  let _segSyncChannel = null;

  function broadcastSegLocalSync(eventCode, refFolio) {
    try {
      if (typeof BroadcastChannel === 'function') {
        const ch = _segSyncChannel || new BroadcastChannel(SEG_SYNC_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'SEG_SYNC_EVENT', eventCode: cleanStr(eventCode), folio: cleanStr(refFolio).toUpperCase(), ts: Date.now() });
        if (!_segSyncChannel && typeof ch.close === 'function') ch.close();
      }
    } catch (eBc) {}
  }

  async function flushSegOfflineOutbox() {
    if (_segFlushingOutbox) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const queue = readJsonStorage(SEG_OFFLINE_OUTBOX_KEY, []);
    if (!Array.isArray(queue) || queue.length === 0) return;

    let normalizedIds = false;
    for (let k = 0; k < queue.length; k++) {
      if (queue[k] && !queue[k].id) {
        queue[k].id = 'seg_leg_' + Date.now() + '_' + k + '_' + Math.random().toString(36).slice(2, 6);
        normalizedIds = true;
      }
    }
    if (normalizedIds) writeJsonStorage(SEG_OFFLINE_OUTBOX_KEY, queue);

    _segFlushingOutbox = true;
    try {
      for (let i = 0; i < queue.length; i++) {
        const entry = queue[i];
        if (!entry) continue;
        if (entry.type === 'seg_event') {
          const r1 = await callWebAppPost({
            action: 'seg_action',
            subAction: entry.eventCode,
            folio: entry.refFolio,
            payload: entry.payload
          }, 8000);
          if (r1 && (r1.ok || r1.forbidden === true)) {
            removeSegOutboxById(entry.id);
            continue;
          }
          if (!r1 || r1.unavailable === true || r1.rateLimited === true || r1.retryable === true) {
            break;
          }
          if (/Acci[óo]n no reconocida/i.test(cleanStr(r1.error))) {
            const r2 = await callWebAppPost({
              action: 'inv_log_event',
              classification: 'MOVIMIENTO',
              module: 'SEGUIMIENTO_COTIZACIONES',
              event: entry.eventCode,
              status: 'OK',
              user: (entry.payload && entry.payload.usuario) || (APP_STATE.user && APP_STATE.user.nombre) || 'Usuario',
              branch: (entry.payload && entry.payload.sucursal) || (APP_STATE.user && APP_STATE.user.sucursal) || 'TODAS',
              ref: entry.refFolio || 'SEGUIMIENTO',
              detail: JSON.stringify(entry.payload || {})
            }, 8000);
            if (r2 && (r2.ok || r2.forbidden === true)) {
              removeSegOutboxById(entry.id);
              continue;
            }
          }
          break;
        } else if (entry.id) {
          removeSegOutboxById(entry.id);
        }
      }
    } catch (e) {
    } finally {
      _segFlushingOutbox = false;
    }
  }

  async function persistSeguimientoEvent(eventCode, refFolio, payload, opts) {
    broadcastSegLocalSync(eventCode, refFolio);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      enqueueSegOfflineOutbox({ type: 'seg_event', eventCode, refFolio, payload, queuedAt: Date.now() });
      return;
    }

    const notifySegLiveIfOwner = () => {
      try {
        const evUp = String(eventCode || '').trim().toUpperCase();
        if (!/^SEG_(?:WHATSAPP|TELEFONO|EMAIL|CIERRE)$/.test(evUp)) return;
        if (window.CreataLiveAlerts && typeof window.CreataLiveAlerts.notifySeguimientoEvent === 'function') {
          window.CreataLiveAlerts.notifySeguimientoEvent({
            ts: new Date().toLocaleString('es-MX'),
            event: evUp,
            folio: refFolio,
            user: (payload && payload.usuario) || (APP_STATE.user && APP_STATE.user.nombre) || 'Usuario',
            branch: (payload && payload.sucursal) || (APP_STATE.user && APP_STATE.user.sucursal) || '',
            rawDetail: JSON.stringify(payload || {})
          });
        }
      } catch (eLiveSeg) {}
    };

    const res = await callWebAppPost({
      action: 'seg_action',
      subAction: eventCode,
      folio: refFolio,
      payload
    }, 10000, opts);
    if (res && res.ok) {
      notifySegLiveIfOwner();
      return;
    }
    if (res && res.forbidden === true) return;
    if (!res || res.unavailable === true || res.rateLimited === true || res.retryable === true) {
      enqueueSegOfflineOutbox({ type: 'seg_event', eventCode, refFolio, payload, queuedAt: Date.now() });
      return;
    }
    if (!/Acci[óo]n no reconocida/i.test(cleanStr(res.error))) {
      enqueueSegOfflineOutbox({ type: 'seg_event', eventCode, refFolio, payload, queuedAt: Date.now() });
      return;
    }

    const resFallback = await callWebAppPost({
      action: 'inv_log_event',
      classification: 'MOVIMIENTO',
      module: 'SEGUIMIENTO_COTIZACIONES',
      event: eventCode,
      status: 'OK',
      user: payload.usuario || (APP_STATE.user && APP_STATE.user.nombre) || 'Usuario',
      branch: payload.sucursal || (APP_STATE.user && APP_STATE.user.sucursal) || 'TODAS',
      ref: refFolio || 'SEGUIMIENTO',
      detail: JSON.stringify(payload)
    }, 10000, opts);
    if (!resFallback || !resFallback.ok) {
      enqueueSegOfflineOutbox({ type: 'seg_event', eventCode, refFolio, payload, queuedAt: Date.now() });
    } else {
      notifySegLiveIfOwner();
    }
  }

  async function triggerManualSync() {
    const icon = $('seg_syncIcon');
    const text = $('seg_syncText');
    if (icon) icon.classList.add('cm-spin');
    if (text) text.textContent = 'Buscando...';

    try {
      const res = await fetchDeltaState({ manual: true });
      if (res && res.mode === 'noop') {
        showToast('Sin modificaciones nuevas', '✓');
      } else if (res && res.mode === 'delta') {
        const n = Number(res.totalChanges || 0);
        showToast(n > 0 ? (n + (n === 1 ? ' modificación nueva' : ' modificaciones nuevas')) : 'Cambios aplicados', '✓');
      } else {
        showToast('Actualizado', '✓');
      }
    } catch (e) {
      showToast('Sin conexión', '⚠️');
    } finally {
      if (icon) icon.classList.remove('cm-spin');
      if (text) text.textContent = 'Buscar cambios';
    }
  }

  // ============================================================================
  // AUDITORÍA (EXCLUSIVO KEVIN REYNA)
  // ============================================================================
  async function openKevinAuditModal() {
    if (!isKevinReyna(APP_STATE.user)) return;
    $('seg_modalKevinAudit')?.classList.remove('cm-hidden');
    if (!_segRestoringCheckpoint) notifySegBackStatePush('seg_audit_modal');
    loadKevinAuditData();
    saveSegUiCheckpointNow();
    await fetchLiveState(true);
    if (mounted && !$('seg_modalKevinAudit')?.classList.contains('cm-hidden')) {
      loadKevinAuditData();
    }
  }

  function closeKevinAuditModal() {
    $('seg_modalKevinAudit')?.classList.add('cm-hidden');
    saveSegUiCheckpointNow();
  }

  function loadKevinAuditData() {
    const logs = (APP_STATE.auditLogs || []).slice().reverse();
    AUDIT_STATE.logs = logs;

    let loginsOk = 0, loginsFail = 0, totalWa = 0, totalCierres = 0;
    for (const l of logs) {
      if (l.tipo === 'LOGIN') {
        if (l.status === 'EXITOSO') loginsOk++;
        else loginsFail++;
      } else if (l.tipo === 'WHATSAPP') totalWa++;
      else if (l.tipo === 'CIERRE') totalCierres++;
    }

    const setT = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
    setT('seg_auditMetricLoginsOk', loginsOk);
    setT('seg_auditMetricLoginsFail', loginsFail);
    setT('seg_auditMetricWhatsApps', totalWa);
    setT('seg_auditMetricCierres', totalCierres);
    filterAuditView();
  }

  function setAuditTab(tabKey) {
    AUDIT_STATE.activeTab = tabKey;
    const tabs = {
      'LOGINS': 'seg_tabAuditLogins',
      'MOVIMIENTOS': 'seg_tabAuditMovimientos',
      'HISTORIAL_COTIZACIONES': 'seg_tabAuditCotizaciones'
    };
    Object.keys(tabs).forEach(k => {
      const btn = $(tabs[k]);
      if (btn) btn.classList.toggle('is-active', k === tabKey);
    });
    filterAuditView();
    saveSegUiCheckpointNow();
  }

  function filterAuditView() {
    const container = $('seg_auditTableContainer');
    if (!container) return;
    const searchTerm = cleanStr($('seg_auditSearchInput')?.value || '').toLowerCase();

    if (AUDIT_STATE.activeTab === 'LOGINS') {
      const filtered = (AUDIT_STATE.logs || []).filter(l => (l.tipo === 'LOGIN' || l.tipo === 'LOGOUT') &&
        (!searchTerm || `${l.usuario} ${l.email} ${l.sucursal} ${l.detalle} ${l.status}`.toLowerCase().includes(searchTerm)));
      if (!filtered.length) {
        container.innerHTML = '<div class="cm-empty">Sin registros.</div>';
        return;
      }
      container.innerHTML = filtered.map(l => `
        <div class="cm-seg-item-row" style="padding:8px;">
          <div>
            <div style="font-weight:700;">${escapeHtml(l.usuario || '--')} <span class="cm-mono" style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(l.email || '')}</span></div>
            <div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(l.fecha_hora)} · ${escapeHtml(l.sucursal || '')}</div>
          </div>
          <span class="cm-pill ${l.status === 'EXITOSO' ? 'cm-pill-emerald' : 'cm-pill-rose'}">${escapeHtml(l.tipo === 'LOGOUT' ? 'Salida' : l.status)}</span>
        </div>
      `).join('');
    } else if (AUDIT_STATE.activeTab === 'MOVIMIENTOS') {
      const filtered = (AUDIT_STATE.logs || []).filter(l => l.tipo !== 'LOGIN' && l.tipo !== 'LOGOUT' &&
        (!searchTerm || `${l.tipo} ${l.usuario} ${l.accion} ${l.detalle} ${l.sucursal}`.toLowerCase().includes(searchTerm)));
      if (!filtered.length) {
        container.innerHTML = '<div class="cm-empty">Sin movimientos.</div>';
        return;
      }
      container.innerHTML = filtered.map(m => `
        <div class="cm-seg-item-row" style="padding:8px;">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;">${escapeHtml(m.accion)}</div>
            <div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(m.fecha_hora)} · ${escapeHtml(m.usuario)} · ${escapeHtml(m.detalle)}</div>
          </div>
          <span class="cm-pill cm-pill-slate">${escapeHtml(m.tipo)}</span>
        </div>
      `).join('');
    } else {
      const filtered = (APP_STATE.quotes || []).filter(q =>
        !searchTerm || `${q.Folio_ERP} ${q.Cliente} ${q.Asesor} ${q.Sucursal} ${q.Estatus_Cierre}`.toLowerCase().includes(searchTerm));
      if (!filtered.length) {
        container.innerHTML = '<div class="cm-empty">Sin cotizaciones.</div>';
        return;
      }
      container.innerHTML = filtered.map(q => `
        <div class="cm-seg-item-row" style="padding:8px;">
          <div style="min-width:0;flex:1;">
            <div class="cm-mono" style="font-weight:800;">${escapeHtml(q.Folio_ERP)} · <span style="font-family:var(--cm-font-sans);">${escapeHtml(q.Cliente)}</span></div>
            <div style="font-size:var(--cm-ui-font);color:var(--cm-muted);">${escapeHtml(q.Fecha_Cotizacion)} · ${escapeHtml(q.Asesor)} (${escapeHtml(q.Sucursal)})</div>
          </div>
          <span class="cm-pill ${q.Cerrada ? (q.Estatus_Cierre === 'GANADA' ? 'cm-pill-emerald' : 'cm-pill-slate') : 'cm-pill-amber'}">${escapeHtml(q.Cerrada ? (q.Estatus_Cierre || 'Cerrada') : 'Abierta')}</span>
        </div>
      `).join('');
    }
    saveSegUiCheckpointNow();
  }

  function exportKevinAuditReport() {
    const logs = AUDIT_STATE.logs || [];
    const header = ['FECHA_HORA', 'TIPO', 'USUARIO', 'EMAIL', 'SUCURSAL', 'ACCION', 'DETALLE', 'IP', 'ESTATUS'];
    const csvLines = [header.join(',')];
    const escCsv = (val) => {
      let s = String(val == null ? '' : val);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    for (const l of logs) {
      const row = [
        l.fecha_hora || '', l.tipo || '', l.usuario || '', l.email || '',
        l.sucursal || '', l.accion || '', l.detalle || '', l.ip || 'Web', l.status || 'EXITOSO'
      ].map(escCsv);
      csvLines.push(row.join(','));
    }
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CREATA_Auditoria_Seguimiento_${getCancunTodayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('CSV descargado', '📥');
  }

  function showToast(msg, icon) {
    const toast = $('seg_toast');
    if (!toast) return;
    const iEl = $('seg_toastIcon');
    const mEl = $('seg_toastMsg');
    if (iEl) iEl.textContent = icon || '';
    if (mEl) mEl.textContent = msg;
    toast.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      const t = $('seg_toast');
      if (t) t.classList.add('is-hidden');
    }, 3000);
  }
