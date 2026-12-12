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
      .ccat-linkopts-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 5px;
      }
      @media (max-width: 420px) {
        .ccat-linkopts-grid { grid-template-columns: 1fr; }
      }
      .ccat-checks-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      @media (max-width: 920px) {
        .ccat-checks-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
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
        min-width: 0;
      }
      .ccat-check-pill span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      @media (max-width: 640px) {
        .ccat-check-pill { padding: 5px 6px; gap: 5px; }
      }
      .ccat-check-pill input {
        accent-color: var(--cc-dark);
        margin: 0;
        flex-shrink: 0;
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
        height: 158px;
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
      /* 4. Productos y fotos del catálogo (PC: 4×6 = 24 · App Web móvil / Android: 3×3 = 9 fichas 40% más chicas) */
      .ccat-photos-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 960px) {
        .ccat-photos-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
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
      .ccat-photo-body {
        padding: 7px 8px;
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
      /* App Web móvil y App Android: fichas 40% más chicas (3 por fila × 3 filas = 9 + botón Ver más) */
      .ccat-photos-grid.ccat-mobile-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 5px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-card {
        border-radius: 7px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-thumb {
        height: 67px;
        padding: 3px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-body {
        padding: 4px 5px;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-body * {
        font-size: 9px !important;
        line-height: 1.25 !important;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-spec {
        display: none;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-check {
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 4px;
        font-size: 9px !important;
      }
      .ccat-photos-grid.ccat-mobile-grid .ccat-photo-zoom-btn {
        top: 3px;
        right: 3px;
        width: 17px;
        height: 17px;
        border-radius: 4px;
        font-size: 9px !important;
      }
      @media (max-width: 768px) {
        .ccat-photos-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 5px;
        }
        .ccat-photos-grid .ccat-photo-card {
          border-radius: 7px;
        }
        .ccat-photos-grid .ccat-photo-thumb {
          height: 67px;
          padding: 3px;
        }
        .ccat-photos-grid .ccat-photo-body {
          padding: 4px 5px;
        }
        .ccat-photos-grid .ccat-photo-body * {
          font-size: 9px !important;
          line-height: 1.25 !important;
        }
        .ccat-photos-grid .ccat-photo-spec {
          display: none;
        }
        .ccat-photos-grid .ccat-photo-check {
          top: 3px;
          left: 3px;
          width: 16px;
          height: 16px;
          border-radius: 4px;
          font-size: 9px !important;
        }
        .ccat-photos-grid .ccat-photo-zoom-btn {
          top: 3px;
          right: 3px;
          width: 17px;
          height: 17px;
          border-radius: 4px;
          font-size: 9px !important;
        }
        .ccat-bottom-bar {
          padding: 7px 10px calc(7px + env(safe-area-inset-bottom, 0px));
          gap: 6px;
        }
        .ccat-bottom-bar #ccatGenerateCatalogBtn {
          width: 100%;
        }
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
      /* Plantillas Paso 2 (adaptadas a escritorio, Android y iOS) */
      .ccat-grid-recuadro {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 920px) {
        .ccat-grid-recuadro { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .ccat-grid-recuadro { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
      }
      .ccat-item-card {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-width: 0;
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
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .ccat-dossier-row {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        padding: 10px;
        margin-bottom: 8px;
        display: grid;
        grid-template-columns: 170px minmax(0, 1fr) 165px;
        gap: 12px;
        align-items: center;
      }
      .ccat-dossier-img {
        height: 132px;
        background: #FAF8F4;
        border: 1px solid #EFECE6;
        border-radius: 8px;
        padding: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      }
      .ccat-dossier-info { min-width: 0; overflow-wrap: anywhere; }
      .ccat-dossier-price {
        background: #252C32;
        color: #FFFFFF;
        border-radius: 9px;
        padding: 10px;
        text-align: center;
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
      .ccat-editorial-img {
        min-height: 220px;
        background: #FFFFFF;
        padding: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-right: 1px solid #EFECE6;
        position: relative;
      }
      .ccat-editorial-info {
        padding: 14px;
        background: #FAF8F4;
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .ccat-editorial-specs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 5px;
      }
      .ccat-comp-table-wrap {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 10px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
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
      .ccat-table-thumb {
        width: 44px;
        height: 44px;
        object-fit: contain;
        border: 1px solid #EFECE6;
        border-radius: 6px;
        background: #FFF;
        display: block;
      }
      @media (max-width: 780px) {
        .ccat-item-stage { height: 112px; padding: 6px; }
        .ccat-dossier-row { grid-template-columns: 78px minmax(0, 1fr) 78px; gap: 7px; padding: 7px; }
        .ccat-dossier-img { height: 78px; padding: 4px; }
        .ccat-dossier-price { padding: 6px 5px; border-radius: 7px; }
        .ccat-editorial-row.is-even { grid-template-columns: 39% 61%; }
        .ccat-editorial-row.is-odd { grid-template-columns: 61% 39%; }
        .ccat-editorial-img { min-height: 120px; padding: 8px; }
        .ccat-editorial-info { padding: 8px 9px; }
        .ccat-editorial-specs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 6px; }
        .ccat-comp-table th { padding: 6px; font-size: 9px; }
        .ccat-comp-table td { padding: 5px 6px; font-size: 9px; }
        .ccat-table-thumb { width: 34px; height: 34px; }
      }
      @media (max-width: 360px) {
        .ccat-dossier-row { grid-template-columns: 66px minmax(0, 1fr) 68px; gap: 5px; padding: 6px; }
        .ccat-dossier-img { height: 66px; }
        .ccat-editorial-row.is-even { grid-template-columns: 36% 64%; }
        .ccat-editorial-row.is-odd { grid-template-columns: 64% 36%; }
        .ccat-editorial-specs { grid-template-columns: 1fr; }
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

  function collectItemSpecPairs(it) {
    const f = state.fields;
    const pairs = [];
    if (!it) return pairs;
    if (f.sku && hasVal(it.sku)) pairs.push(['SKU', it.sku]);
    if (f.categoria && hasVal(it.mainCategory)) pairs.push(['Categoría', it.mainCategory]);
    if (f.subcategoria && hasVal(it.subCategory)) pairs.push(['Subcategoría', it.subCategory]);
    if (f.modelo && hasVal(it.model)) pairs.push(['Modelo', it.model]);
    if (f.rawType && hasVal(it.rawType)) pairs.push(['Tipo', it.rawType]);
    if (f.variantLabel && hasVal(it.variantLabel)) pairs.push(['Variante', it.variantLabel]);
    if (f.medidas && hasVal(it.measures)) pairs.push(['Medidas', it.measures]);
    if (f.tela && hasVal(it.fabric)) pairs.push(['Tela', it.fabric]);
    if (f.colorTela && hasVal(it.fabricColor)) pairs.push(['Color tela', it.fabricColor]);
    if (f.madera && hasVal(it.wood)) pairs.push(['Madera', it.wood]);
    if (f.colorMadera && hasVal(it.woodColor)) pairs.push(['Tono madera', it.woodColor]);
    if (f.materials && hasVal(it.materials)) pairs.push(['Materiales', it.materials]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Stock', qTxt]);
    }
    if (f.desgloseStock) {
      pairs.push(['Desglose', 'Bod: ' + (it.bodegaQty || 0) + ' · Piso: ' + (it.pisoQty || 0) + ' · LPPT: ' + (it.lpptQty || 0)]);
    }
    if (f.stockSucursal && hasVal(it.branchStockText)) {
      pairs.push(['Sucursales', it.branchStockText]);
    }
    return pairs;
  }

  // Vista previa en vivo de cada una de las 4 plantillas con los primeros 3 productos y la configuración actual del asesor
  function renderTemplateVisualReferenceHtml(tplId, previewItems, isExpanded) {
    const f = state.fields;
    const rawList = Array.isArray(previewItems) ? previewItems.filter(Boolean).slice(0, 3) : [];
    const fallbackItem = {
      id: 'sample', sku: 'CREATA-01', name: 'SALA MODULAR CREATA', mainCategory: 'SALAS',
      subCategory: 'SALAS MODULARES', model: 'ARIA', measures: '285 × 210 × 82 CM',
      fabric: 'LINO MARFIL', fabricColor: 'MARFIL', wood: 'PAROTA', woodColor: 'NATURAL',
      priceNum: 24900, qty: 4, bodegaQty: 2, pisoQty: 2, lpptQty: 0,
      image: PLACEHOLDER_SVG, swatchImage: PLACEHOLDER_SVG
    };
    const items = rawList.length ? rawList : [fallbackItem];
    const maxSpecs = isExpanded ? 4 : 2;
    const fsSmall = isExpanded ? '10px' : '8.5px';

    function miniMetaLine(it) {
      const pairs = collectItemSpecPairs(it).slice(0, maxSpecs);
      const note = f.notaPartida ? getPartidaNote(it.id) : '';
      const chips = pairs.map(function (p) { return p[0] + ': ' + p[1]; });
      if (note) chips.unshift(note);
      return chips.join(' · ');
    }

    if (tplId === 'recuadro') {
      return `
        <div style="display:grid;grid-template-columns:repeat(${Math.min(3, Math.max(items.length, 3))},minmax(0,1fr));gap:${isExpanded ? '8px' : '4px'};height:100%;align-items:stretch;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const sw = escapeHtml(it.swatchImage || it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #E6E1D8;border-radius:6px;padding:${isExpanded ? '6px' : '3px'};display:flex;flex-direction:column;justify-content:space-between;background:#FAF8F4;min-width:0;overflow:hidden;">
              <div style="position:relative;height:${isExpanded ? '92px' : '58px'};background:#FFF;border-radius:4px;display:flex;align-items:center;justify-content:center;padding:2px;">
                <img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                ${f.muestra ? `<img src="${sw}" alt="" style="position:absolute;bottom:2px;right:2px;width:${isExpanded ? '16px' : '11px'};height:${isExpanded ? '16px' : '11px'};border-radius:50%;object-fit:cover;border:1px solid #FFF;" onerror="this.style.display='none'">` : ''}
              </div>
              <div style="margin-top:3px;min-width:0;">
                <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${meta ? `<div style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'lista') {
      return `
        <div style="display:flex;flex-direction:column;gap:${isExpanded ? '6px' : '4px'};height:100%;justify-content:center;overflow-y:auto;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const sw = escapeHtml(it.swatchImage || it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #E6E1D8;border-radius:6px;padding:${isExpanded ? '6px' : '3px 5px'};display:grid;grid-template-columns:${isExpanded ? '54px 1fr auto' : '34px 1fr auto'};gap:5px;align-items:center;background:#FAF8F4;">
              <div style="height:${isExpanded ? '46px' : '30px'};background:#FFF;border-radius:4px;display:flex;align-items:center;justify-content:center;padding:2px;"><img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>
              <div style="min-width:0;">
                <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                <div style="display:flex;align-items:center;gap:3px;min-width:0;">
                  ${f.muestra ? `<img src="${sw}" alt="" style="width:10px;height:10px;border-radius:50%;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}
                  <span style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta || it.subCategory)}</span>
                </div>
              </div>
              <div style="background:#252C32;color:#FFF;border-radius:4px;padding:3px 6px;font-size:${fsSmall};font-weight:800;white-space:nowrap;">${f.precio && Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : ('×' + getPartidaQty(it.id))}</div>
            </div>`;
          }).join('')}
        </div>`;
    }
    if (tplId === 'editorial') {
      return `
        <div style="display:flex;flex-direction:column;gap:${isExpanded ? '6px' : '3px'};height:100%;overflow-y:auto;">
          ${items.map(function (it, idx) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            const imgBox = `<div style="background:#FFF;padding:2px;display:flex;align-items:center;justify-content:center;height:${isExpanded ? '66px' : '38px'};"><img src="${img}" alt="" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>`;
            const txtBox = `<div style="padding:3px 6px;display:flex;flex-direction:column;justify-content:center;min-width:0;background:#FAF8F4;">
              <div style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
              ${meta ? `<div style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
            </div>`;
            return `<div style="border:1px solid #E6E1D8;border-radius:5px;display:grid;grid-template-columns:1fr 1.25fr;overflow:hidden;flex-shrink:0;">${idx % 2 === 1 ? (txtBox + imgBox) : (imgBox + txtBox)}</div>`;
          }).join('')}
        </div>`;
    }
    return `
      <div style="border:1px solid #E6E1D8;border-radius:6px;overflow:hidden;height:100%;background:#FFF;display:flex;flex-direction:column;">
        <div style="background:#252C32;color:#FFF;padding:3px 5px;display:grid;grid-template-columns:${isExpanded ? '34px 1.2fr 1fr auto' : '24px 1.2fr 1fr auto'};gap:4px;font-size:${fsSmall};font-weight:800;">
          <span>FOTO</span><span>PRODUCTO</span><span>DATOS</span><span>${f.precio ? 'PRECIO' : 'CANT.'}</span>
        </div>
        <div style="overflow-y:auto;flex:1;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="padding:${isExpanded ? '5px' : '3px 5px'};border-bottom:1px solid #EFECE6;display:grid;grid-template-columns:${isExpanded ? '34px 1.2fr 1fr auto' : '24px 1.2fr 1fr auto'};gap:4px;align-items:center;">
              <img src="${img}" alt="" style="width:${isExpanded ? '30px' : '20px'};height:${isExpanded ? '30px' : '20px'};object-fit:contain;border:1px solid #EFECE6;border-radius:3px;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              <span style="font-size:${fsSmall};font-weight:800;color:#252C32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</span>
              <span style="font-size:${fsSmall};color:#6F6860;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta || '—')}</span>
              <span style="font-size:${fsSmall};font-weight:800;color:#A38251;white-space:nowrap;">${f.precio && Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : getPartidaQty(it.id)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  function renderStep1Html() {
    const matched = getMatchedItems();
    const included = getIncludedItems(matched);
    const cols = getDynamicCategoryColumns();
    const tplPreviewItems = (included.length ? included : (matched.length ? matched : state.allItems)).slice(0, 3);

    const topFabrics = collectRankedTokens(state.allItems, 'fabricTokens', state.fabricQuery, 40);
    const topWoodTones = collectRankedTokens(state.allItems, 'woodToneTokens', state.woodToneQuery, 40);

    // Conteos vivos de categorías
    const countBySub = {};
    for (let i = 0; i < state.allItems.length; i++) {
      const s = state.allItems[i].subCategory;
      countBySub[s] = (countBySub[s] || 0) + 1;
    }

    // Subcategorías disponibles según categoría principal elegida
    const subOptions = [];
    const seenSubOpt = {};
    cols.forEach(function (col) {
      if (state.activeMainCat !== 'ALL' && col.id !== state.activeMainCat) return;
      col.subs.forEach(function (sub) {
        if (seenSubOpt[sub]) return;
        seenSubOpt[sub] = true;
        subOptions.push({ sub: sub, count: countBySub[sub] || 0 });
      });
    });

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
    const maxDisc = getActiveMaxDiscountPct();
    const activeFilterChips = [];
    state.searchTerms.forEach(function (t, idx) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="remove-free-term" data-idx="${idx}">🔎 ${escapeHtml(t)} ✕</button>`);
    });
    if (state.activeMainCat !== 'ALL') {
      const colObj = cols.find(function (c) { return c.id === state.activeMainCat; });
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="select-all-categories">📂 ${escapeHtml(colObj ? colObj.label : state.activeMainCat)} ✕</button>`);
    }
    state.selectedSubs.forEach(function (sub) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-sub-cat" data-cat="${escapeHtml(state.activeMainCat)}" data-sub="${escapeHtml(sub)}">${escapeHtml(sub)} ✕</button>`);
    });
    state.selectedFabrics.forEach(function (f) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-fabric" data-val="${escapeHtml(f)}">Tela: ${escapeHtml(f)} ✕</button>`);
    });
    state.selectedWoodsAndTones.forEach(function (w) {
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-wood" data-val="${escapeHtml(w)}">Acabado: ${escapeHtml(w)} ✕</button>`);
    });
    state.selectedDescTraits.forEach(function (tid) {
      const tr = DESCRIPTION_TRAITS.find(function (x) { return x.id === tid; });
      activeFilterChips.push(`<button type="button" class="ccat-tag-active" data-ccat-action="toggle-desc-trait" data-trait="${escapeHtml(tid)}">${escapeHtml(tr ? tr.label : tid)} ✕</button>`);
    });

    const totalPieces = included.reduce(function (acc, it) { return acc + getPartidaQty(it.id); }, 0);
    const invCount = included.filter(function (it) { return getPartidaSource(it) === 'Inventario'; }).length;

    return `
      <header class="ccat-topbar ccat-no-print">
        <div class="ccat-topbar-left"></div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="ccat-btn" data-ccat-action="go-home">🏠 Inicio</button>
          <button type="button" class="ccat-btn" data-ccat-action="open-hist">Historial${replyBadgeHtml()}</button>
          <button type="button" class="ccat-btn" data-ccat-action="reset-filters">↺ Limpiar</button>
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-module">← Volver</button>
        </div>
      </header>

      <div class="ccat-container">
        ${state.editingCatalogId ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #F59E0B;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#92400E;font-weight:800;">✏️ Editando URL existente: <strong>${escapeHtml(state.editingCatalogId)}</strong> — Al generar se actualizará el mismo enlace.</span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-edit-url">Crear como nuevo</button>
          </div>
        ` : ''}
        ${state.replyingToEntry ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#EDF8F2;border:1px solid #B5E4CC;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#146342;font-weight:800;">💬 Respondiendo a <strong>${escapeHtml(state.replyingToEntry.cliente || state.replyingToEntry.nombre || state.replyingToEntry.id)}</strong> — Se conservan los productos elegidos por el cliente y puedes agregar nuevas partidas abajo.</span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-reply-mode">Cerrar modo respuesta</button>
          </div>
        ` : ''}

        <!-- SECCIÓN 1: FILTROS UNIFICADOS Y SELECCIÓN DE PRODUCTOS -->
        <section class="ccat-card" aria-label="1. Filtros unificados y selección de productos">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">1</span>
              <h3 class="ccat-sec-title">Filtros unificados y selección de productos (${included.length} seleccionados · ${matched.length} resultados${invCount ? (' · ' + invCount + ' de Inventario') : ''})</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="include-all">✓ Seleccionar todos</button>
              <button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all">✕ Quitar todos</button>
            </div>
          </div>

          <!-- Buscador general único (búsqueda aproximada y por proveedor) -->
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <input type="search" id="ccatFreeSearchInput" class="ccat-input" placeholder="" value="${escapeHtml(state.liveSearchDraft)}">
            <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="add-free-term" title="Fijar palabra de búsqueda">+ Fijar</button>
            <button type="button" class="ccat-btn ${state.filtersExpanded || state.selectedDescTraits.length ? 'ccat-btn-gold' : ''}" data-ccat-action="toggle-filters-drawer">⚙️ Características${state.selectedDescTraits.length ? (' (' + state.selectedDescTraits.length + ')') : ''}</button>
          </div>

          <!-- Barra única de selectores combinables -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;margin-bottom:8px;">
            <select id="ccatMainCatSelect" class="ccat-select" aria-label="Categoría principal">
              <option value="ALL" ${state.activeMainCat === 'ALL' ? 'selected' : ''}>Categoría: Todas (${state.allItems.length})</option>
              ${cols.map(function (col) {
                return `<option value="${escapeHtml(col.id)}" ${state.activeMainCat === col.id ? 'selected' : ''}>${escapeHtml(col.label)}</option>`;
              }).join('')}
            </select>

            <select id="ccatSubCatSelect" class="ccat-select" aria-label="Subcategoría">
              <option value="">+ Subcategoría...</option>
              ${subOptions.map(function (so) {
                return `<option value="${escapeHtml(so.sub)}">${escapeHtml(so.sub)}${so.count ? (' (' + so.count + ')') : ''}</option>`;
              }).join('')}
            </select>

            <select id="ccatFabricSelect" class="ccat-select" aria-label="Tela">
              <option value="">+ Tela...</option>
              ${topFabrics.map(function (f) {
                return `<option value="${escapeHtml(f.label)}">${escapeHtml(f.label)} (${f.count})</option>`;
              }).join('')}
            </select>

            <select id="ccatWoodSelect" class="ccat-select" aria-label="Madera y tonos">
              <option value="">+ Madera / Tono...</option>
              ${topWoodTones.map(function (w) {
                return `<option value="${escapeHtml(w.label)}">${escapeHtml(w.label)} (${w.count})</option>`;
              }).join('')}
            </select>

            <select id="ccatMinStockSelect" class="ccat-select" aria-label="Stock mínimo">
              ${[1, 2, 4, 6, 10].map(function (n) {
                return `<option value="${n}" ${state.minStockQty === n ? 'selected' : ''}>Stock mín: ${n}+</option>`;
              }).join('')}
            </select>
          </div>

          ${activeFilterChips.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:8px;padding:6px 8px;border-radius:8px;background:#FAF8F4;border:1px solid #EFECE6;">
              ${activeFilterChips.join('')}
              <button type="button" class="ccat-mini-chip" data-ccat-action="reset-filters">Limpiar todo</button>
            </div>
          ` : ''}

          ${state.filtersExpanded ? `
            <div style="margin-bottom:10px;padding:9px 10px;border-radius:10px;background:#FAF8F4;border:1px solid var(--cc-border);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <strong>Características (forma, orientación, plazas, material, tono)</strong>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'smart' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="smart">Inteligente</button>
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'all' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="all">Todas</button>
                  <button type="button" class="ccat-mini-chip ${state.descMatchMode === 'any' ? 'is-on' : ''}" data-ccat-action="set-desc-mode" data-mode="any">Cualquiera</button>
                  ${state.selectedDescTraits.length || state.descQuery ? `<button type="button" class="ccat-mini-chip" data-ccat-action="clear-desc-traits">Limpiar</button>` : ''}
                </div>
              </div>
              <input type="search" id="ccatDescSearchInput" class="ccat-input" style="max-width:340px;margin-bottom:6px;" placeholder="" value="${escapeHtml(state.descQuery)}">
              <div class="ccat-desc-grid">
                ${visibleTraits.length ? visibleTraits.map(function (tr) {
                  const on = state.selectedDescTraits.indexOf(tr.id) !== -1;
                  const cnt = traitCounts[tr.id] || 0;
                  return `<button type="button" class="ccat-mini-chip ${on ? 'is-on' : ''}" data-ccat-action="toggle-desc-trait" data-trait="${escapeHtml(tr.id)}">${on ? '✓ ' : ''}${escapeHtml(tr.label)} (${cnt})</button>`;
                }).join('') : '<span style="color:var(--cc-muted);">Sin características coincidentes.</span>'}
              </div>
            </div>
          ` : ''}

          <!-- Cuadrícula (PC: 4×6 = 24 · App Web móvil y Android: 3×3 = 9 fichas 40% más chicas + botón Ver más) -->
          ${visibleItems.length ? `
            <div class="ccat-photos-grid${isMobileCatalogGridMode() ? ' ccat-mobile-grid' : ''}">
              ${visibleItems.map(function (it) {
                const isInc = !state.excludedIds[it.id];
                const srcOrigin = getPartidaSource(it);
                const specHint = [hasVal(it.measures) ? it.measures : '', hasVal(it.fabric) ? it.fabric : '', hasVal(it.wood) ? it.wood : ''].filter(Boolean).slice(0, 2).join(' · ');
                return `
                  <article class="ccat-photo-card ${isInc ? 'is-included' : 'is-excluded'}" data-ccat-action="toggle-item" data-id="${escapeHtml(it.id)}">
                    <span class="ccat-photo-check">${isInc ? '✓' : '+'}</span>
                    <button type="button" class="ccat-photo-zoom-btn" data-ccat-action="open-zoom" data-sku="${escapeHtml(it.sku)}" title="Aumentar foto">🔍</button>
                    <div class="ccat-photo-thumb">
                      <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    </div>
                    <div class="ccat-photo-body">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;">
                        <div style="font-weight:800;color:var(--cc-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)} · ${escapeHtml(it.subCategory)}</div>
                        ${isInc && srcOrigin !== 'Catálogo' ? `<span style="padding:1px 4px;border-radius:999px;background:#EDF8F2;color:#146342;font-weight:800;font-size:8.5px;flex-shrink:0;">${escapeHtml(srcOrigin)}</span>` : ''}
                      </div>
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</div>
                      ${specHint ? `<div class="ccat-photo-spec" style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(specHint)}</div>` : ''}
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;margin-top:2px;">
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
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="show-more-live">Ver más (${matched.length - _liveRenderLimit} restantes)</button>
              </div>
            ` : ''}
          ` : `
            <div style="padding:20px;text-align:center;color:var(--cc-muted);font-weight:700;">
              No hay productos que coincidan con los filtros actuales. Ajusta o limpia algún filtro arriba.
            </div>
          `}
        </section>

        <!-- SECCIÓN 2: PARTIDAS (COMO COTIZACIÓN) Y DATOS DEL CLIENTE (OPCIONAL) -->
        <section class="ccat-card" aria-label="2. Partidas del catálogo y cliente opcional">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">2</span>
              <h3 class="ccat-sec-title">Partidas del catálogo (${included.length} partidas)</h3>
            </div>
            ${included.length ? `<button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all">Vaciar partidas</button>` : ''}
          </div>

          ${included.length ? `
            <div style="max-height:260px;overflow-y:auto;border:1px solid #EFECE6;border-radius:10px;padding:6px 8px;background:#FAF8F4;margin-bottom:10px;">
              ${included.slice(0, 80).map(function (it, idx) {
                const pq = getPartidaQty(it.id);
                const pNote = getPartidaNote(it.id);
                const srcOrigin = getPartidaSource(it);
                const badgeBg = srcOrigin === 'Inventario' ? '#EDF8F2' : (srcOrigin === 'Cliente' ? '#FEF3C7' : '#EFECE6');
                const badgeFg = srcOrigin === 'Inventario' ? '#146342' : (srcOrigin === 'Cliente' ? '#92400E' : '#4A453F');
                return `
                  <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #EFECE6;flex-wrap:wrap;">
                    <span style="font-weight:800;color:var(--cc-gold);min-width:22px;">#${idx + 1}</span>
                    <img src="${escapeHtml(it.image)}" alt="" style="width:36px;height:36px;object-fit:contain;border-radius:6px;background:#FFF;border:1px solid #E6E1D8;flex-shrink:0;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                    <div style="min-width:140px;flex:1;">
                      <div style="display:flex;align-items:center;gap:5px;">
                        <span style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</span>
                        <span style="padding:1px 6px;border-radius:999px;background:${badgeBg};color:${badgeFg};font-weight:800;font-size:9.5px;flex-shrink:0;">${escapeHtml(srcOrigin)}</span>
                      </div>
                      <div style="color:var(--cc-muted);">${escapeHtml(it.sku)} · ${escapeHtml(formatCurrencyMXN(effectiveUnitPrice(it)))}</div>
                    </div>
                    <input type="text" class="ccat-input" style="max-width:150px;" data-ccat-partida-note="${escapeHtml(it.id)}" maxlength="80" placeholder="Espacio / nota (opc.)" value="${escapeHtml(pNote)}">
                    <div style="display:inline-flex;align-items:center;gap:4px;background:#FFF;border:1px solid var(--cc-border);border-radius:8px;padding:2px 4px;">
                      <button type="button" class="ccat-btn" style="padding:2px 7px;" data-ccat-action="partida-dec" data-id="${escapeHtml(it.id)}">−</button>
                      <strong style="min-width:22px;text-align:center;">${pq}</strong>
                      <button type="button" class="ccat-btn" style="padding:2px 7px;" data-ccat-action="partida-inc" data-id="${escapeHtml(it.id)}">+</button>
                    </div>
                    <button type="button" class="ccat-btn" data-ccat-action="partida-remove" data-id="${escapeHtml(it.id)}" title="Quitar partida">✕</button>
                  </div>`;
              }).join('')}
            </div>
          ` : `
            <div style="padding:12px;text-align:center;color:var(--cc-muted);background:#FAF8F4;border-radius:8px;margin-bottom:10px;">
              Selecciona productos arriba (o desde el Inventario) para agregarlos como partidas al catálogo.
            </div>
          `}

          <!-- Información del cliente (NO obligatoria) -->
          <div style="padding-top:8px;border-top:1px solid #EFECE6;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información del cliente <span style="color:var(--cc-muted);font-weight:600;">(opcional — no obligatorio)</span></strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'none' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="none">Sin datos</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'search' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="search">Buscar cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'create' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="create">Crear cliente</button>
              </div>
            </div>
            ${renderClientPanelHtml()}
          </div>
        </section>

        <!-- SECCIÓN 3: CONFIGURACIÓN DEL CATÁLOGO -->
        <section class="ccat-card" aria-label="3. Configuración del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">3</span>
              <h3 class="ccat-sec-title">3. Configuración del catálogo</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Link Interactivo o PDF (no interactivo)</span>
          </div>

          <!-- Tipo de catálogo: Link Interactivo vs PDF No Interactivo -->
          <div class="ccat-delivery-grid">
            <div class="ccat-delivery-card ${state.deliveryMode === 'url' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="url">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">🔗 Link Interactivo (URL corta)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'url' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'url' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Enlace corto y limpio para que el cliente vea fotos, elija cantidades, solicite opciones iguales y envíe su respuesta.</p>
              ${state.deliveryMode === 'url' ? `
                <div class="ccat-linkopts-grid">
                  ${LINK_OPTION_META.map(function (lo) {
                    return `
                      <label class="ccat-check-pill" onclick="event.stopPropagation()">
                        <input type="checkbox" data-ccat-linkopt="${lo.key}" ${state.linkOpts[lo.key] ? 'checked' : ''}>
                        <span>${escapeHtml(lo.label)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>

            <div class="ccat-delivery-card ${state.deliveryMode === 'pdf' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="pdf">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">📄 PDF (Solo producto, logo y cantidad)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'pdf' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'pdf' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0 0 8px;color:var(--cc-muted);">Documento limpio <strong>no interactivo</strong>: incluye únicamente logotipo CREATA, información del producto y cantidad.</p>
              ${state.deliveryMode === 'pdf' ? `
                <label class="ccat-check-pill" onclick="event.stopPropagation()">
                  <input type="checkbox" id="ccatIntroPagesCheck" ${state.includeIntroLogoPages ? 'checked' : ''}>
                  <span>Incluir Hojas 1, 2 y 3 con logotipo CREATA e iniciar catálogo en Hoja 4</span>
                </label>
              ` : ''}
            </div>
          </div>

          <!-- Campos de información de producto -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información del producto a mostrar <span style="color:var(--cc-muted);font-weight:600;">(Foto y Nombre siempre incluidos)</span></strong>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Orden de productos (solo asesor)</label>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Descuento % (candado máx. ${maxDisc}%)</label>
              <input type="number" id="ccatDiscountPctInput" class="ccat-input" min="0" max="${maxDisc}" step="1" value="${Math.min(maxDisc, Number(state.discountPct) || 0)}">
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Visualización de stock</label>
              <select id="ccatQtyModeSelect" class="ccat-select">
                <option value="exact" ${state.qtyMode === 'exact' ? 'selected' : ''}>Cantidad real disponible</option>
                <option value="available_only" ${state.qtyMode === 'available_only' ? 'selected' : ''}>Solo leyenda "DISPONIBLE"</option>
                <option value="cap1" ${state.qtyMode === 'cap1' ? 'selected' : ''}>Tope máx. 1 PZA</option>
                <option value="cap3" ${state.qtyMode === 'cap3' ? 'selected' : ''}>Tope máx. 3 PZAS</option>
                <option value="cap5" ${state.qtyMode === 'cap5' ? 'selected' : ''}>Tope máx. 5 PZAS</option>
                <option value="hide" ${state.qtyMode === 'hide' ? 'selected' : ''}>Ocultar stock</option>
              </select>
            </div>
          </div>

          <!-- 4 Plantillas con vista previa en vivo de los primeros 3 productos y la configuración actual -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Plantilla del catálogo (ejemplo vivo con los primeros ${tplPreviewItems.length} productos)</strong>
              <span style="color:var(--cc-muted);">Haz clic en una plantilla para elegirla o en 🔍 para ampliar</span>
            </div>
            <div class="ccat-tpl-grid">
              ${TEMPLATE_OPTIONS.map(function (tpl) {
                const isOn = state.templateId === tpl.id;
                return `
                  <div class="ccat-tpl-card ${isOn ? 'is-on' : ''}" data-ccat-action="set-template" data-tpl="${tpl.id}">
                    <div class="ccat-tpl-ref-stage">
                      <button type="button" class="ccat-tpl-ref-zoom" data-ccat-action="preview-template-ref" data-tpl="${tpl.id}" title="Ver ejemplo visual ampliado">🔍 Ejemplo</button>
                      ${renderTemplateVisualReferenceHtml(tpl.id, tplPreviewItems, false)}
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
      </div>

      <!-- BOTÓN INFERIOR: GENERAR CATÁLOGO -->
      <div class="ccat-bottom-bar ccat-no-print">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>${escapeHtml(resolveActiveCatalogDocName())}</strong>
          <span style="color:var(--cc-muted);">·</span>
          <span>${state.deliveryMode === 'url' ? '🔗 Link Interactivo' : '📄 PDF (No interactivo)'}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span>${included.length} partidas (${totalPieces} pzas)</span>
        </div>
        <button type="button" id="ccatGenerateCatalogBtn" class="ccat-btn ccat-btn-gold" style="padding:8px 18px;font-weight:800;" data-ccat-action="go-step2">
          ${state.editingCatalogId ? ('Guardar URL ' + escapeHtml(state.editingCatalogId) + ' (' + included.length + ') →') : ('Generar Catálogo (' + included.length + ' partidas) →')}
        </button>
      </div>
    `;
  }

  // Renderizado estrictamente NO interactivo para PDF: únicamente información del producto, logo y cantidad
  function renderCatalogItemsByTemplate(items) {
    const f = state.fields;
    if (!items.length) {
      return `<div class="ccat-card" style="text-align:center;padding:24px;color:var(--cc-muted);font-weight:700;">Sin productos seleccionados.</div>`;
    }

    if (state.templateId === 'recuadro') {
      return `
        <div class="ccat-grid-recuadro">
          ${items.map(function (it) {
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const qLabel = 'Cantidad: ' + pQty;
            const cells = collectItemSpecPairs(it);
            return `
              <article class="ccat-item-card">
                <div class="ccat-item-stage">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  <span style="position:absolute;top:7px;left:7px;padding:2px 7px;border-radius:999px;background:#252C32;color:#FFF;font-weight:800;">${escapeHtml(qLabel)}</span>
                  ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:7px;right:7px;width:24px;height:24px;border-radius:50%;object-fit:cover;border:1.5px solid #FFF;box-shadow:0 1px 4px rgba(0,0,0,0.2);" onerror="this.style.display='none'">` : ''}
                </div>
                <div style="padding:9px 10px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
                  <div>
                    <h4 class="ccat-title-sz" style="margin:3px 0 4px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                    ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:3px;">${escapeHtml(pNote)}</div>` : ''}
                    ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                    ${cells.length ? `
                      <div class="ccat-spec-cells">
                        ${cells.map(function (pair) {
                          return `<div class="ccat-spec-cell"><div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(pair[0])}</div><div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pair[1])}</div></div>`;
                        }).join('')}
                      </div>
                    ` : ''}
                  </div>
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
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const pairs = collectItemSpecPairs(it);
            return `
              <article class="ccat-dossier-row">
                <div class="ccat-dossier-img">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:6px;right:6px;width:22px;height:22px;border-radius:50%;object-fit:cover;border:1.5px solid #FFF;" onerror="this.style.display='none'">` : ''}
                </div>
                <div class="ccat-dossier-info">
                  <h4 class="ccat-title-sz" style="margin:2px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                  ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:4px;">${escapeHtml(pNote)}</div>` : ''}
                  <div style="display:flex;flex-wrap:wrap;gap:6px 10px;color:var(--cc-ink-2);font-weight:700;">
                    ${pairs.map(function (pair) {
                      return `<span><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</span>`;
                    }).join('')}
                  </div>
                </div>
                <div class="ccat-dossier-price">
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                  <div style="margin-top:4px;color:#E1DBC5;font-weight:800;">Cantidad: ${pQty}</div>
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
            const pQty = getPartidaQty(it.id);
            const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
            const pairs = collectItemSpecPairs(it);
            const imgBlock = `
              <div class="ccat-editorial-img">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:210px;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                ${f.muestra ? `<img src="${escapeHtml(it.swatchImage)}" alt="" style="position:absolute;bottom:10px;right:10px;width:26px;height:26px;border-radius:50%;object-fit:cover;border:2px solid #FFF;box-shadow:0 1px 4px rgba(0,0,0,0.2);" onerror="this.style.display='none'">` : ''}
              </div>`;
            const infoBlock = `
              <div class="ccat-editorial-info">
                <h4 class="ccat-title-sz" style="margin:4px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${pNote ? `<div style="color:#6F6860;font-weight:700;margin-bottom:4px;">${escapeHtml(pNote)}</div>` : ''}
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-dark);margin-bottom:8px;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                <div class="ccat-editorial-specs">
                  ${pairs.map(function (pair) {
                    return `<div><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                  <div><strong>Cantidad:</strong> ${pQty}</div>
                </div>
              </div>`;
            return `<article class="ccat-editorial-row ${idx % 2 === 1 ? 'is-odd' : 'is-even'}">${idx % 2 === 1 ? (infoBlock + imgBlock) : (imgBlock + infoBlock)}</article>`;
          }).join('')}
        </div>
      `;
    }

    // Plantilla 4: Tabla Comparativa (estrictamente no interactiva)
    const showExtraCol = Boolean(f.sku || f.categoria || f.subcategoria || f.rawType || f.variantLabel || f.materials || f.desgloseStock || f.stockSucursal);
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
              ${showExtraCol ? '<th>Especificaciones</th>' : ''}
              <th>Cantidad</th>
              ${f.precio ? '<th>Precio</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${items.map(function (it) {
              const pQty = getPartidaQty(it.id);
              const pNote = f.notaPartida ? getPartidaNote(it.id) : '';
              const extras = [];
              if (f.sku && hasVal(it.sku)) extras.push('SKU: ' + it.sku);
              if (f.categoria && hasVal(it.mainCategory)) extras.push(it.mainCategory);
              if (f.subcategoria && hasVal(it.subCategory)) extras.push(it.subCategory);
              if (f.rawType && hasVal(it.rawType)) extras.push('Tipo: ' + it.rawType);
              if (f.variantLabel && hasVal(it.variantLabel)) extras.push('Var.: ' + it.variantLabel);
              if (f.materials && hasVal(it.materials)) extras.push('Mat.: ' + it.materials);
              if (f.desgloseStock) extras.push('Bod ' + (it.bodegaQty || 0) + ' / Piso ' + (it.pisoQty || 0) + ' / LPPT ' + (it.lpptQty || 0));
              if (f.stockSucursal && hasVal(it.branchStockText)) extras.push(it.branchStockText);
              return `
                <tr>
                  <td class="ccat-td-img">
                    <img src="${escapeHtml(it.image)}" alt="" class="ccat-table-thumb" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                  </td>
                  <td class="ccat-td-name" style="font-weight:800;color:var(--cc-dark);min-width:160px;">${escapeHtml(it.name)}${pNote ? ('<div style="font-weight:600;color:#6F6860;">' + escapeHtml(pNote) + '</div>') : ''}</td>
                  ${f.modelo ? `<td data-label="Modelo">${escapeHtml(hasVal(it.model) ? it.model : '—')}</td>` : ''}
                  ${f.medidas ? `<td data-label="Medidas">${escapeHtml(hasVal(it.measures) ? it.measures : '—')}</td>` : ''}
                  ${(f.tela || f.colorTela) ? `<td data-label="Tela / Color">${escapeHtml([f.tela ? it.fabric : '', f.colorTela ? it.fabricColor : ''].filter(hasVal).join(' · ') || '—')}</td>` : ''}
                  ${(f.madera || f.colorMadera) ? `<td data-label="Madera">${escapeHtml([f.madera ? it.wood : '', f.colorMadera ? it.woodColor : ''].filter(hasVal).join(' · ') || '—')}</td>` : ''}
                  ${showExtraCol ? `<td data-label="Especificaciones" style="color:#4A453F;">${escapeHtml(extras.join(' · ') || '—')}</td>` : ''}
                  <td data-label="Cantidad" style="font-weight:800;white-space:nowrap;">${pQty}</td>
                  ${f.precio ? `<td data-label="Precio" style="font-weight:800;white-space:nowrap;">${Number(it.priceNum) > 0 ? escapeHtml(formatItemPrice(it)) : '—'}</td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderModalsOverlayHtml(included) {
    if (state.replyModal) return renderReplyModalHtml();
    if (state.histModal) return renderHistModalHtml();
    if (state.duplicateConfirmModal) return renderDuplicateConfirmModalHtml();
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
            </div>
          </div>
        </div>
      `;
    }

    // 2) Vista previa ampliada de plantilla con los primeros 3 productos y la configuración actual
    if (state.templatePreviewId) {
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === state.templatePreviewId; }) || TEMPLATE_OPTIONS[0];
      const preview3 = ((included && included.length) ? included : state.allItems).slice(0, 3);
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:720px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">Ejemplo en vivo (${preview3.length} productos) · ${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-preview" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;">
              <div style="min-height:240px;max-height:54vh;overflow-y:auto;border:1px solid var(--cc-border);border-radius:10px;padding:10px;background:#FFF;">
                ${renderTemplateVisualReferenceHtml(tpl.id, preview3, true)}
              </div>
              <p style="margin:10px 0;color:var(--cc-ink-2);font-weight:600;">${escapeHtml(tpl.desc)} (Muestra la configuración real que seleccionaste arriba).</p>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="ccat-btn" data-ccat-action="close-tpl-preview">Cerrar</button>
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="choose-previewed-tpl" data-tpl="${tpl.id}">✓ Elegir esta plantilla</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }
