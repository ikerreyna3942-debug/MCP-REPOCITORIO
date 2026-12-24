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
      /* Encabezado compacto de plantillas: tamaño de foto interactivo + Modulares (Próximamente) */
      .ccat-tpl-head-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }
      .ccat-tpl-tools {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .ccat-photo-scale {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 4px 2px 8px;
        border: 1px solid var(--cc-border);
        border-radius: 999px;
        background: #FFFFFF;
        font-size: var(--cc-fs);
        font-weight: 700;
        color: var(--cc-dark);
      }
      .ccat-photo-scale input[type="range"] {
        width: 110px;
        accent-color: #A38251;
        margin: 0;
        cursor: pointer;
        touch-action: pan-y;
      }
      .ccat-photo-scale-val {
        min-width: 40px;
        padding: 2px 6px;
        border-radius: 999px;
        border: 0;
        background: #F3EFE8;
        color: var(--cc-dark);
        font-family: inherit;
        font-size: var(--cc-fs);
        font-weight: 800;
        cursor: pointer;
        font-variant-numeric: tabular-nums;
      }
      .ccat-tpl-tools .ccat-mini-chip { font-size: var(--cc-fs); }
      .ccat-bottom-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ccat-bottom-actions .ccat-btn { font-size: var(--cc-fs); }
      @media (max-width: 640px) {
        .ccat-tpl-tools { width: 100%; }
        .ccat-photo-scale { flex: 1 1 auto; }
        .ccat-photo-scale input[type="range"] { flex: 1 1 auto; width: auto; min-width: 70px; }
        .ccat-bottom-actions { width: 100%; }
        .ccat-bottom-actions .ccat-btn { flex: 1 1 auto; }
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
        aspect-ratio: 8.5 / 11;
        min-height: 215px;
        border-radius: 8px;
        border: 1px solid #D8D1C5;
        background: #FFFFFF;
        padding: 7px 8px;
        overflow: hidden;
        position: relative;
        box-shadow: 0 2px 6px rgba(26,24,22,0.06);
        display: flex;
        flex-direction: column;
      }
      .ccat-tpl-ref-zoom {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 2;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(37,44,50,0.85);
        color: #FFFFFF;
        border: none;
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-drafts-bar {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
      }
      .ccat-draft-tab {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 8px;
        border-radius: 999px;
        border: 1px solid var(--cc-border);
        background: #FAF8F4;
        color: var(--cc-dark);
        font-weight: 800;
        cursor: pointer;
      }
      .ccat-draft-tab.is-active {
        background: var(--cc-dark);
        color: #FFFFFF;
        border-color: var(--cc-dark);
      }
      .ccat-draft-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 15px;
        height: 15px;
        border-radius: 999px;
        border: none;
        background: rgba(128,128,128,0.22);
        color: inherit;
        font-weight: 900;
        cursor: pointer;
        padding: 0;
        line-height: 1;
      }
      .ccat-scope-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }
      .ccat-scope-btn {
        flex: 1 1 150px;
        min-height: 30px;
        padding: 5px 10px;
        border-radius: 8px;
        border: 1.5px solid var(--cc-border);
        background: #FAF8F4;
        color: var(--cc-dark);
        font-family: inherit;
        font-weight: 800;
        cursor: pointer;
        transition: all 0.14s ease;
        text-align: center;
      }
      .ccat-scope-btn-mine {
        background: #ECFDF5;
        border-color: #6EE7B7;
        color: #065F46;
      }
      .ccat-scope-btn-mine:hover {
        background: #D1FAE5;
        border-color: #34D399;
        color: #064E3B;
      }
      .ccat-scope-btn-mine.is-on {
        background: #D1FAE5;
        border-color: #10B981;
        color: #064E3B;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.22);
      }
      .ccat-scope-btn-all {
        background: #FEF2F2;
        border-color: #FCA5A5;
        color: #991B1B;
      }
      .ccat-scope-btn-all:hover {
        background: #FEE2E2;
        border-color: #F87171;
        color: #7F1D1D;
      }
      .ccat-scope-btn-all.is-on {
        background: #FECACA;
        border-color: #DC2626;
        color: #7F1D1D;
        box-shadow: 0 2px 8px rgba(220, 38, 38, 0.22);
      }
      .ccat-photo-sim-btn {
        position: absolute;
        bottom: 6px;
        right: 6px;
        z-index: 3;
        padding: 2px 6px;
        border-radius: 6px;
        border: 1px solid var(--cc-dark);
        background: rgba(37,44,50,0.92);
        color: #FFFFFF;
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
        content-visibility: auto;
        contain-intrinsic-size: auto 220px;
        transition: all 0.12s ease;
      }
      .ccat-photo-card.is-included {
        border-color: var(--cc-dark);
      }
      .ccat-photo-card.is-excluded {
        opacity: 0.72;
        background: #FAF8F4;
      }
      .ccat-photo-thumb {
        position: relative;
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
        z-index: 2;
        width: 20px;
        height: 20px;
        border-radius: 6px;
        background: #FFFFFF;
        border: 1.5px solid #BEB6AA;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 900;
        color: #6F6860;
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
        z-index: 2;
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
      /* Plantillas (adaptadas a escritorio, Android y iOS) */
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
      /* Plantilla 4: Galería Vitrina (3 columnas en escritorio, 2 en móvil) */
      .ccat-vitrina-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .ccat-vitrina-card {
        background: #FFFFFF;
        border: 1px solid var(--cc-border);
        border-radius: 12px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .ccat-vitrina-stage {
        height: 185px;
        background: #FFFFFF;
        padding: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        border-bottom: 1px solid #EFECE6;
      }
      .ccat-vitrina-stage img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .ccat-vitrina-body {
        padding: 9px 10px;
        background: #FAF8F4;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 5px;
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
        .ccat-vitrina-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .ccat-vitrina-stage { height: 145px; padding: 7px; }
        .ccat-vitrina-body { padding: 7px 8px; }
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
    if (f.sku && hasVal(it.sku)) pairs.push(['Código', it.sku]);
    if (f.categoria) pairs.push(['Categoría', formatUniversalCategory(it)]);
    if (f.medidas) pairs.push(['Medidas', formatUniversalMeasures(it)]);
    if (f.acabados) pairs.push(['Acabados', formatUniversalAcabados(it)]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Disponibilidad', qTxt]);
    }
    return pairs;
  }

  function collectCompactRecuadroSpecPairs(it) {
    const f = state.fields;
    const pairs = [];
    if (!it) return pairs;
    if (f.medidas) pairs.push(['Medidas', formatUniversalMeasures(it)]);
    if (f.acabados) pairs.push(['Acabados', formatUniversalAcabados(it)]);
    if (f.sku && hasVal(it.sku)) pairs.push(['Código', it.sku]);
    if (f.cantidad && state.qtyMode !== 'hide') {
      const qTxt = formatQty(it.qty);
      if (qTxt) pairs.push(['Disponibilidad', qTxt]);
    }
    return pairs;
  }

  function buildFullSheetPreviewItems(previewItems, countNeeded) {
    const fallbackSamples = [
      {
        id: 'sample-1', sku: 'CREATA-01', name: 'SALA MODULAR ARIA', mainCategory: 'SALAS',
        subCategory: 'SALAS MODULARES', measures: '285 × 210 × 82 CM',
        fabric: 'LINO', fabricColor: 'MARFIL', wood: 'PAROTA', woodColor: 'NATURAL',
        priceNum: 24900, qty: 4, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-2', sku: 'CREATA-02', name: 'COMEDOR PAROTA 8P', mainCategory: 'COMEDORES',
        subCategory: 'COMEDORES COMPLETOS', measures: '240 × 110 × 76 CM',
        fabric: 'BOUCLÉ', fabricColor: 'ARENA', wood: 'PAROTA', woodColor: 'MIEL',
        priceNum: 32500, qty: 3, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-3', sku: 'CREATA-03', name: 'SILLÓN OCASIONAL NÓRDICO', mainCategory: 'SALAS',
        subCategory: 'SILLONES OCASIONALES', measures: '78 × 82 × 79 CM',
        fabric: 'CHENILLE', fabricColor: 'TAUPE', wood: 'ROBLE', woodColor: 'NATURAL',
        priceNum: 11800, qty: 6, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-4', sku: 'CREATA-04', name: 'CREDENZA NOGAL SLIM', mainCategory: 'COMPLEMENTOS',
        subCategory: 'CREDENZAS', measures: '180 × 45 × 75 CM',
        fabric: '', fabricColor: '', wood: 'NOGAL', woodColor: 'TABACO',
        priceNum: 19400, qty: 2, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-5', sku: 'CREATA-05', name: 'CAMA KING LINO ARENA', mainCategory: 'RECÁMARAS',
        subCategory: 'CAMAS', measures: '210 × 205 × 125 CM',
        fabric: 'LINO', fabricColor: 'ARENA', wood: 'TZALAM', woodColor: 'NATURAL',
        priceNum: 21900, qty: 3, image: PLACEHOLDER_SVG
      },
      {
        id: 'sample-6', sku: 'CREATA-06', name: 'MESA DE CENTRO TRAVERTINO', mainCategory: 'SALAS',
        subCategory: 'MESAS DE CENTRO', measures: '120 × 120 × 38 CM',
        fabric: '', fabricColor: '', wood: 'ROBLE', woodColor: 'ARENA', materials: 'PIEDRA TRAVERTINO',
        priceNum: 16200, qty: 5, image: PLACEHOLDER_SVG
      }
    ];
    const seed = (Array.isArray(previewItems) && previewItems.filter(Boolean).length)
      ? previewItems.filter(Boolean)
      : (state.allItems.length ? state.allItems.slice(0, countNeeded) : fallbackSamples);
    const out = [];
    for (let i = 0; i < countNeeded; i++) {
      out.push(seed[i % seed.length] || fallbackSamples[i % fallbackSamples.length]);
    }
    return out;
  }

  // Últimos productos usados en las miniaturas de plantilla (para refrescar en tiempo real el tamaño de foto sin re-render completo)
  let _ccatLastTplPreviewItems = [];

  // Vista previa de 1 hoja Carta completa (logotipo CREATA compacto arriba + columnas × filas elegidas por plantilla)
  function renderTemplateVisualReferenceHtml(tplId, previewItems, isExpanded) {
    const f = state.fields;
    const normTpl = normalizeTemplateId(tplId);
    const isMultiCol = normTpl === 'recuadro' || normTpl === 'vitrina';
    const isVitrina = normTpl === 'vitrina';
    const lay = getActiveTemplateLayout(normTpl);
    const cols = lay.cols;
    const rows = lay.rows;
    const needed = Math.max(1, cols * rows);
    const items = buildFullSheetPreviewItems(previewItems, needed);
    const ultraDense = isMultiCol ? (cols >= 6 || rows >= 8) : (cols >= 3 || rows >= 8);
    const dense = !ultraDense && (cols >= 4 || rows >= 6);
    const maxSpecs = ultraDense
      ? (isMultiCol ? 0 : 1)
      : (isMultiCol ? (isExpanded ? (dense ? 1 : 2) : 1) : (isExpanded ? (cols > 1 ? 2 : 3) : (cols > 1 ? 1 : 2)));
    // Tamaño de texto CONSTANTE sin importar filas × columnas (las fichas recortan con ellipsis/overflow)
    const fsTitle = isMultiCol
      ? (isExpanded ? CCAT_PREVIEW_FONT_PX.gridTitleXl : CCAT_PREVIEW_FONT_PX.gridTitle)
      : (isExpanded ? CCAT_PREVIEW_FONT_PX.rowTitleXl : CCAT_PREVIEW_FONT_PX.rowTitle);
    const fsSmall = isMultiCol
      ? (isExpanded ? CCAT_PREVIEW_FONT_PX.gridSmallXl : CCAT_PREVIEW_FONT_PX.gridSmall)
      : (isExpanded ? CCAT_PREVIEW_FONT_PX.rowSmallXl : CCAT_PREVIEW_FONT_PX.rowSmall);
    // Tamaño de foto interactivo (50..150 %): < 100 encoge la foto, > 100 agranda el área de foto
    const photoK = getPhotoScaleFactor();
    const photoFitPct = Math.round(getPhotoInnerFitFactor() * 100);
    const photoImgStyle = `max-width:${photoFitPct}%;max-height:${photoFitPct}%;object-fit:contain;`;
    const gridGap = ultraDense ? (isExpanded ? '2px' : '1px') : (isExpanded ? '4px' : '2px');
    const logoSrc = getSafeLogoSrc();

    const sheetHeaderHtml = `<div style="display:flex;justify-content:center;align-items:center;margin-bottom:${isExpanded ? '4px' : '2px'};flex-shrink:0;">
        ${logoSrc
          ? `<img src="${escapeHtml(logoSrc)}" alt="CREATA" style="height:${isExpanded ? '13px' : '7.5px'};max-width:${isExpanded ? '58px' : '34px'};object-fit:contain;">`
          : `<strong style="font-size:${isExpanded ? '7.5px' : '5px'};letter-spacing:0.18em;color:#111111;font-weight:900;">CREATA</strong>`}
      </div>`;

    function miniMetaLine(it) {
      if (maxSpecs <= 0) return '';
      const pairs = (isMultiCol ? collectCompactRecuadroSpecPairs(it) : collectItemSpecPairs(it)).slice(0, maxSpecs);
      return pairs.map(function (p) { return p[0] + ': ' + p[1]; }).join(' · ');
    }

    let bodyHtml = '';
    if (isMultiCol) {
      const showMiniText = true;
      const stagePct = Math.round(getScaledGridStageRatio(ultraDense ? 0.57 : 0.54) * 100);
      const stageFlex = showMiniText ? `flex:0 0 ${stagePct}%;` : 'flex:1;';
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gridGap};flex:1;min-height:0;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = showMiniText ? miniMetaLine(it) : '';
            const cardBorder = isVitrina ? '1px solid #BDBDBD' : '1px solid #D9D9D9';
            const cardRadius = isVitrina ? '1.5px' : (ultraDense ? '2px' : '3.5px');
            const stageBorder = isVitrina ? '1px solid #111111' : '1px solid #E8E8E8';
            return `<div style="border:${cardBorder};border-radius:${cardRadius};padding:${ultraDense ? '0.8px' : (isExpanded ? '2.5px' : '1.4px')};display:flex;flex-direction:column;justify-content:space-between;background:#FFFFFF;min-width:0;min-height:0;overflow:hidden;">
              <div class="ccat-ref-photo" style="${stageFlex}min-height:0;background:#FFFFFF;${showMiniText ? ('border-bottom:' + stageBorder + ';') : ''}display:flex;align-items:center;justify-content:center;padding:${ultraDense ? '0.5px' : '1px'};overflow:hidden;">
                <img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>
              ${showMiniText ? `<div style="margin-top:1px;min-width:0;flex:1 1 auto;min-height:0;overflow:hidden;background:#FFFFFF;">
                <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>` : ''}
            </div>`;
          }).join('')}
        </div>`;
    } else if (normTpl === 'lista') {
      const imgBasePx = cols >= 3 ? (isExpanded ? 24 : 13) : (cols === 2 ? (isExpanded ? 34 : 20) : (isExpanded ? 54 : 30));
      const imgW = Number((imgBasePx * Math.max(1, photoK)).toFixed(1)) + 'px';
      const imgMaxH = Number(((isExpanded ? 42 : 24) * Math.max(1, photoK)).toFixed(1)) + 'px';
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${ultraDense ? (isExpanded ? '2.5px' : '1.4px') : (isExpanded ? '4.5px' : '2.5px')};flex:1;min-height:0;">
          ${items.map(function (it) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            return `<div style="border:1px solid #D9D9D9;border-radius:${ultraDense ? '2.5px' : '4px'};padding:${ultraDense ? '1.2px 2.5px' : (isExpanded ? '3px 5px' : '2px 3px')};display:grid;grid-template-columns:${imgW} 1fr auto;gap:${ultraDense ? '2px' : (isExpanded ? '5px' : '3px')};align-items:center;background:#FFFFFF;min-height:0;min-width:0;overflow:hidden;">
              <div class="ccat-ref-photo" style="height:100%;max-height:${imgMaxH};background:#FFFFFF;border-right:1px solid #E8E8E8;display:flex;align-items:center;justify-content:center;padding:1px 2px 1px 1px;overflow:hidden;"><img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>
              <div style="min-width:0;">
                <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
                ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
              </div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="background:#FFFFFF;color:#111111;border-left:1px solid #D9D9D9;padding:${ultraDense ? '1px 2.5px' : (isExpanded ? '2px 5px' : '1.5px 3px')};font-size:${fsSmall};font-weight:800;white-space:nowrap;max-width:${isExpanded ? (cols >= 3 ? '46px' : (cols === 2 ? '68px' : '120px')) : (cols >= 3 ? '26px' : (cols === 2 ? '40px' : '68px'))};overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
            </div>`;
          }).join('')}
        </div>`;
    } else {
      // 3. Lookbook Editorial (cols × rows alternadas en blanco formal)
      const edImgPct = Math.round(Math.max(25, Math.min(62, 45 * Math.max(1, photoK))));
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${ultraDense ? (isExpanded ? '2.5px' : '1.4px') : (isExpanded ? '4.5px' : '2.5px')};flex:1;min-height:0;">
          ${items.map(function (it, idx) {
            const img = escapeHtml(it.image || PLACEHOLDER_SVG);
            const meta = miniMetaLine(it);
            const isOdd = Math.floor(idx / cols) % 2 === 1;
            const imgBox = `<div class="ccat-ref-photo" style="background:#FFFFFF;padding:${ultraDense ? '1px' : '2px'};display:flex;align-items:center;justify-content:center;min-height:0;overflow:hidden;${isOdd ? 'border-left:1px solid #E8E8E8;' : 'border-right:1px solid #E8E8E8;'}"><img src="${img}" alt="" loading="lazy" style="${photoImgStyle}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'"></div>`;
            const txtBox = `<div style="padding:${ultraDense ? '1.5px 2.5px' : (isExpanded ? '3.5px 6px' : '2px 3.5px')};display:flex;flex-direction:column;justify-content:center;min-width:0;background:#FFFFFF;overflow:hidden;">
              <div style="font-size:${fsTitle};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
              ${f.precio && Number(it.priceNum) > 0 ? `<div style="font-size:${fsSmall};font-weight:800;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
              ${meta ? `<div style="font-size:${fsSmall};color:#4A4A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(meta)}</div>` : ''}
            </div>`;
            return `<div style="border:1px solid #D9D9D9;border-radius:${ultraDense ? '2.5px' : '4px'};display:grid;grid-template-columns:${isOdd ? ((100 - edImgPct) + '% ' + edImgPct + '%') : (edImgPct + '% ' + (100 - edImgPct) + '%')};background:#FFFFFF;overflow:hidden;min-height:0;min-width:0;">${isOdd ? (txtBox + imgBox) : (imgBox + txtBox)}</div>`;
          }).join('')}
        </div>`;
    }

    return `
      <div style="display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:#FFFFFF;">
        ${sheetHeaderHtml}
        ${bodyHtml}
      </div>`;
  }

  function countDraftSelectedItems(d) {
    if (!d || typeof d !== 'object') return 0;
    const seen = {};
    let total = 0;
    Object.keys(d.pickedSkus || {}).forEach(function (k) {
      if (d.pickedSkus[k]) { seen[String(k).toUpperCase()] = true; total++; }
    });
    Object.keys(d.selectedIds || {}).forEach(function (k) {
      if (d.selectedIds[k] && !seen[String(k).toUpperCase()]) { seen[String(k).toUpperCase()] = true; total++; }
    });
    return total;
  }

  function renderStep1Html() {
    const matched = getMatchedItems();
    const included = getIncludedItems(matched);
    const cols = getDynamicCategoryColumns();
    const tplPreviewItems = (included.length ? included : (matched.length ? matched : state.allItems)).slice(0, 24);
    const showPdfAllKeysBtn = isKevinOwnerCatalogSession();
    _ccatLastTplPreviewItems = tplPreviewItems;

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
    const invCount = included.filter(function (it) { return Boolean(state.pickedSkus[String(it.sku).toUpperCase()]); }).length;
    const showSimSideBtn = Boolean(state.deliveryMode === 'url' && state.linkOpts.showSimilar && state.similarCount >= 1);
    const clientSavedCount = Array.isArray(state.clientSelectedItems) ? state.clientSelectedItems.length : 0;
    const draftsList = Array.isArray(state.drafts) ? state.drafts : [];
    const samplePct = getActiveDiscountPctForDisplay() || 10;
    const sampleAfter = formatNumberMXN(Math.round(20428.03 * (1 - samplePct / 100) * 100) / 100);

    return `
      <header class="ccat-topbar ccat-no-print">
        <div class="ccat-topbar-left">
          <div class="ccat-drafts-bar" role="tablist" aria-label="Plantillas activas">
            ${draftsList.map(function (d) {
              const isAct = d.id === state.activeDraftId;
              const dCnt = isAct ? included.length : countDraftSelectedItems(d);
              const titleText = d.clientTitle ? (d.label + ' · ' + d.clientTitle) : d.label;
              return `
                <div class="ccat-draft-tab ${isAct ? 'is-active' : ''}" data-ccat-action="switch-draft" data-draft-id="${escapeHtml(d.id)}" title="${escapeHtml(titleText)}">
                  <span>${escapeHtml(titleText)}${dCnt ? (' (' + dCnt + ')') : ''}</span>
                  <button type="button" class="ccat-draft-close" data-ccat-action="close-draft" data-draft-id="${escapeHtml(d.id)}" aria-label="Cerrar ${escapeHtml(d.label)}">✕</button>
                </div>`;
            }).join('')}
            <button type="button" class="ccat-btn" style="padding:4px 9px;min-height:26px;" data-ccat-action="new-draft" title="Tener otra plantilla activa">+ Plantilla</button>
          </div>
          ${clientSavedCount > 0 ? `
            <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="open-client-items-modal" title="Ver productos ya seleccionados por el cliente sin mezclarlos con los nuevos">
              🛒 Seleccionados del cliente (${clientSavedCount})
            </button>
          ` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="ccat-btn" data-ccat-action="go-home">🏠 Inicio</button>
          <button type="button" class="ccat-btn" data-ccat-action="reset-filters">↺ Limpiar</button>
          <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="close-module">← Volver</button>
        </div>
      </header>

      <div class="ccat-container">
        ${state.editingCatalogId ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #F59E0B;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#92400E;font-weight:800;">✏️ Editando URL existente: <strong>${escapeHtml(state.editingCatalogId)}</strong></span>
            <button type="button" class="ccat-btn" data-ccat-action="cancel-edit-url">Crear como nuevo</button>
          </div>
        ` : ''}
        ${state.replyingToEntry ? `
          <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#EDF8F2;border:1px solid #B5E4CC;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="color:#146342;font-weight:800;">💬 Contestando a <strong>${escapeHtml(state.replyingToEntry.cliente || state.replyingToEntry.nombre || state.replyingToEntry.id)}</strong></span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${clientSavedCount > 0 ? `<button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="open-client-items-modal">🛒 Seleccionados del cliente (${clientSavedCount})</button>` : ''}
              <button type="button" class="ccat-btn" data-ccat-action="cancel-reply-mode">Cerrar respuesta</button>
            </div>
          </div>
        ` : ''}

        <!-- SECCIÓN 1: FILTROS UNIFICADOS Y SELECCIÓN DE PRODUCTOS -->
        <section class="ccat-card" aria-label="1. Filtros unificados y selección de productos">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">1</span>
              <h3 id="ccatSec1Title" class="ccat-sec-title" data-matched="${matched.length}" data-inv="${invCount}">Filtros unificados y selección de productos (${included.length} seleccionados · ${matched.length} resultados${invCount ? (' · ' + invCount + ' de Inventario') : ''})</h3>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="ccat-btn ccat-btn-soft-ok" data-ccat-action="include-all">✓ Seleccionar todos</button>
              <button type="button" class="ccat-btn ccat-btn-soft-danger" data-ccat-action="exclude-all" title="Quita únicamente las partidas seleccionadas en categorías (conserva las de la aplicación)">✕ Quitar todos</button>
            </div>
          </div>

          <!-- Botón único verde/rojo de alcance de bodegas (Verde: Tienda + CEDIS + LPPT ↔ Rojo claro: Todas las bodegas) -->
          ${(function () {
            const isMineOn = state.availabilityFilter === 'mine';
            const mineLabel = getCatalogMineScopeLabel();
            const btnClass = isMineOn ? 'ccat-scope-btn ccat-scope-btn-mine is-on' : 'ccat-scope-btn ccat-scope-btn-all is-on';
            const btnLabel = isMineOn ? mineLabel : 'Todas las bodegas';
            return `
              <div class="ccat-scope-bar" role="group" aria-label="Filtro de bodegas">
                <button type="button" id="ccatScopeToggleBtn" class="${btnClass}" data-ccat-action="toggle-stock-scope" data-scope-mode="${isMineOn ? 'mine' : 'all'}" aria-pressed="${isMineOn ? 'true' : 'false'}">${escapeHtml(btnLabel)}</button>
              </div>
            `;
          })()}

          <!-- Buscador general único -->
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

          <!-- Cuadrícula (0 seleccionados por defecto + botón lateral de Similares en el editor cuando está activo) -->
          ${visibleItems.length ? `
            <div class="ccat-photos-grid${isMobileCatalogGridMode() ? ' ccat-mobile-grid' : ''}">
              ${visibleItems.map(function (it) {
                const isInc = isCatalogCardSelected(it);
                const isFromApp = Boolean(state.pickedSkus[String(it.sku).toUpperCase()]);
                const specHint = [formatUniversalMeasures(it), formatUniversalAcabados(it)].filter(Boolean).slice(0, 2).join(' · ');
                const simListCount = showSimSideBtn ? getEffectiveSimilarItemsForSku(it.sku).length : 0;
                return `
                  <article class="ccat-photo-card ${isInc ? 'is-included' : 'is-excluded'}" data-ccat-action="toggle-item" data-id="${escapeHtml(it.id)}">
                    <span class="ccat-photo-check">${isInc ? '✓' : '+'}</span>
                    <button type="button" class="ccat-photo-zoom-btn" data-ccat-action="open-zoom" data-sku="${escapeHtml(it.sku)}" title="Aumentar foto">🔍</button>
                    <div class="ccat-photo-thumb">
                      <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                      ${showSimSideBtn ? `
                        <button type="button" class="ccat-photo-sim-btn" data-ccat-action="open-item-similars" data-sku="${escapeHtml(it.sku)}" title="Ver y editar productos similares (${simListCount}/${state.similarCount})">
                          🔀 Similares (${simListCount})
                        </button>
                      ` : ''}
                    </div>
                    <div class="ccat-photo-body">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;">
                        <div style="font-weight:800;color:var(--cc-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.sku)} · ${escapeHtml(formatUniversalCategory(it))}</div>
                        ${isFromApp ? `<span style="padding:1px 4px;border-radius:999px;background:#EDF8F2;color:#146342;font-weight:800;font-size:8.5px;flex-shrink:0;">App</span>` : ''}
                      </div>
                      <div style="font-weight:800;color:var(--cc-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</div>
                      ${specHint ? `<div class="ccat-photo-spec" style="color:var(--cc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(specHint)}</div>` : ''}
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:3px;margin-top:2px;">
                        <span style="font-weight:800;">${escapeHtml(formatCurrencyMXN(effectiveUnitPrice(it)))}</span>
                        <span style="color:var(--cc-muted);font-weight:700;">Stock: ${getEditorCardStockQty(it)}</span>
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

        <!-- SECCIÓN 2: CONFIGURACIÓN DEL CATÁLOGO (Se eliminó la antigua sección de Partidas) -->
        <section class="ccat-card" aria-label="2. Configuración del catálogo">
          <div class="ccat-sec-head">
            <div class="ccat-sec-title-wrap">
              <span class="ccat-sec-badge">2</span>
              <h3 class="ccat-sec-title">Configuración del catálogo</h3>
            </div>
            <span style="color:var(--cc-muted);font-weight:700;">Link Interactivo o PDF</span>
          </div>

          <!-- Información del cliente (opcional) -->
          <div style="padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid #EFECE6;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <strong>Cliente <span style="color:var(--cc-muted);font-weight:600;">(opcional)</span></strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'none' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="none">Sin datos</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'search' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="search">Buscar cliente</button>
                <button type="button" class="ccat-sub-btn ${state.clientMode === 'create' ? 'is-on' : ''}" data-ccat-action="cli-mode" data-mode="create">Crear cliente</button>
              </div>
            </div>
            ${renderClientPanelHtml()}
          </div>

          <!-- Tipo de catálogo: Link Interactivo vs PDF No Interactivo -->
          <div class="ccat-delivery-grid">
            <div class="ccat-delivery-card ${state.deliveryMode === 'url' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="url">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <strong style="color:var(--cc-dark);">🔗 Link Interactivo (URL corta)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'url' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'url' ? 'Activo' : 'Elegir'}</span>
              </div>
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
                ${state.linkOpts.showSimilar ? `
                  <div onclick="event.stopPropagation()" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#FFF;border:1.5px solid ${state.similarCount >= 1 ? 'var(--cc-dark)' : '#E0917A'};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <strong style="color:var(--cc-dark);">¿Cuántos productos mostrar?</strong>
                    <div style="display:flex;gap:5px;">
                      ${[1, 2, 3, 4].map(function (n) {
                        const on = Number(state.similarCount) === n;
                        return `<button type="button" class="ccat-btn ${on ? 'ccat-btn-dark' : ''}" style="min-width:34px;padding:4px 10px;" data-ccat-action="set-similar-count" data-count="${n}">${n}</button>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
              ` : ''}
            </div>

            <div class="ccat-delivery-card ${state.deliveryMode === 'pdf' ? 'is-on' : ''}" data-ccat-action="set-delivery" data-mode="pdf">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                <strong style="color:var(--cc-dark);">📄 PDF (Logotipo arriba derecha y productos)</strong>
                <span class="ccat-sec-badge" style="background:${state.deliveryMode === 'pdf' ? '#A38251' : '#CFC7B8'};">${state.deliveryMode === 'pdf' ? 'Activo' : 'Elegir'}</span>
              </div>
              <p style="margin:0;color:var(--cc-muted);">Coloca únicamente el logotipo CREATA en la esquina superior derecha y los productos seleccionados.</p>
            </div>
          </div>

          <!-- Información general presente en todos los productos -->
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Información general del producto <span style="color:var(--cc-muted);font-weight:600;">(Foto y Nombre siempre incluidos)</span></strong>
              <div style="display:flex;gap:5px;">
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-all">Marcar todo</button>
                <button type="button" class="ccat-mini-chip" data-ccat-action="fields-min">Mínimo (Foto + Nombre + Precio)</button>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Orden de productos</label>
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
              <label style="display:block;font-weight:800;margin-bottom:4px;">Descuento % (máx. ${maxDisc}%)</label>
              <input type="number" id="ccatDiscountPctInput" class="ccat-input" min="0" max="${maxDisc}" step="1" value="${Math.min(maxDisc, Number(state.discountPct) || 0)}">
              <div style="color:var(--cc-muted);font-size:10px;margin-top:2px;">PRECIO: 20,428.03 PRECIO ACTUAL: ${sampleAfter}</div>
            </div>
            <div>
              <label style="display:block;font-weight:800;margin-bottom:4px;">Visualización de disponibilidad</label>
              <select id="ccatQtyModeSelect" class="ccat-select">
                <option value="exact" ${state.qtyMode === 'exact' ? 'selected' : ''}>Cantidad real disponible</option>
                <option value="available_only" ${state.qtyMode === 'available_only' ? 'selected' : ''}>Solo leyenda "DISPONIBLE"</option>
                <option value="cap1" ${state.qtyMode === 'cap1' ? 'selected' : ''}>Tope máx. 1 PZA</option>
                <option value="cap3" ${state.qtyMode === 'cap3' ? 'selected' : ''}>Tope máx. 3 PZAS</option>
                <option value="cap5" ${state.qtyMode === 'cap5' ? 'selected' : ''}>Tope máx. 5 PZAS</option>
                <option value="hide" ${state.qtyMode === 'hide' ? 'selected' : ''}>Ocultar disponibilidad</option>
              </select>
            </div>
          </div>

          <!-- 4 Plantillas con vista previa de 1 hoja completa (al elegir pregunta columnas × filas) -->
          <div style="margin-top:12px;">
            <div class="ccat-tpl-head-row">
              <strong>Plantilla del catálogo</strong>
              <div class="ccat-tpl-tools">
                <div class="ccat-photo-scale" title="Tamaño de foto">
                  <span>📷 Foto</span>
                  <input type="range" id="ccatPhotoScaleRange" data-ccat-photo-scale="1" min="${PHOTO_SCALE_MIN}" max="${PHOTO_SCALE_MAX}" step="5" value="${clampPhotoScalePct(state.photoScalePct)}" aria-label="Tamaño de foto">
                  <button type="button" id="ccatPhotoScaleValue" class="ccat-photo-scale-val" data-ccat-action="reset-photo-scale" title="Restablecer 100%">${clampPhotoScalePct(state.photoScalePct)}%</button>
                </div>
                <button type="button" class="ccat-mini-chip" data-ccat-action="modular-grouping-soon">🧩 Modulares / Juegos (Próximamente)</button>
              </div>
            </div>
            <div class="ccat-tpl-grid">
              ${TEMPLATE_OPTIONS.map(function (tpl) {
                const isOn = normalizeTemplateId(state.templateId) === tpl.id;
                const tLay = getActiveTemplateLayout(tpl.id);
                return `
                  <div class="ccat-tpl-card ${isOn ? 'is-on' : ''}" data-ccat-action="set-template" data-tpl="${tpl.id}">
                    <div class="ccat-tpl-ref-stage" data-tpl-ref="${tpl.id}">
                      <button type="button" class="ccat-tpl-ref-zoom" data-ccat-action="preview-template-ref" data-tpl="${tpl.id}" title="Ampliar hoja">🔍</button>
                      ${renderTemplateVisualReferenceHtml(tpl.id, tplPreviewItems, false)}
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                      <strong style="color:var(--cc-dark);">${escapeHtml(tpl.label)}</strong>
                      <span style="font-weight:800;color:${isOn ? '#A38251' : '#6F6860'};">${tLay.cols}×${tLay.rows}${isOn ? ' ✓' : ''}</span>
                    </div>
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
          <span>${state.deliveryMode === 'url' ? '🔗 Link Interactivo' : '📄 PDF'}</span>
          <span style="color:var(--cc-muted);">·</span>
          <span id="ccatBottomSummaryCount">${included.length} seleccionados${totalPieces !== included.length ? (' (' + totalPieces + ' pzas)') : ''}</span>
        </div>
        ${showPdfAllKeysBtn ? '<div class="ccat-bottom-actions">' : ''}
        ${showPdfAllKeysBtn ? `<button type="button" id="ccatGeneratePdfAllKeysBtn" class="ccat-btn" style="padding:8px 14px;font-weight:800;" data-ccat-action="generate-pdf-all-keys">📄 PDF (Todas las claves)</button>` : ''}
        <button type="button" id="ccatGenerateCatalogBtn" class="ccat-btn ccat-btn-gold" style="padding:8px 18px;font-weight:800;" data-ccat-action="go-step2">
          ${state.editingCatalogId ? ('Guardar URL ' + escapeHtml(state.editingCatalogId) + ' (' + included.length + ') →') : ('Generar Catálogo (' + included.length + ') →')}
        </button>
        ${showPdfAllKeysBtn ? '</div>' : ''}
      </div>
    `;
  }

  // Renderizado limpio NO interactivo por plantilla (Recuadro, Lista Ejecutiva, Lookbook Editorial y Galería Vitrina)
  function renderCatalogItemsByTemplate(items) {
    const f = state.fields;
    const normTpl = normalizeTemplateId(state.templateId);
    if (!items.length) {
      return `<div class="ccat-card" style="text-align:center;padding:24px;color:var(--cc-muted);font-weight:700;">Sin productos seleccionados.</div>`;
    }

    if (normTpl === 'recuadro') {
      return `
        <div class="ccat-grid-recuadro">
          ${items.map(function (it) {
            const cells = collectItemSpecPairs(it);
            return `
              <article class="ccat-item-card">
                <div class="ccat-item-stage">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div style="padding:9px 10px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
                  <div>
                    <h4 class="ccat-title-sz" style="margin:3px 0 4px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                    ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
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

    if (normTpl === 'lista') {
      return `
        <div>
          ${items.map(function (it) {
            const pairs = collectItemSpecPairs(it);
            return `
              <article class="ccat-dossier-row">
                <div class="ccat-dossier-img">
                  <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
                </div>
                <div class="ccat-dossier-info">
                  <h4 class="ccat-title-sz" style="margin:2px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                  <div style="display:flex;flex-wrap:wrap;gap:6px 10px;color:var(--cc-ink-2);font-weight:700;">
                    ${pairs.map(function (pair) {
                      return `<span><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</span>`;
                    }).join('')}
                  </div>
                </div>
                <div class="ccat-dossier-price">
                  ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (normTpl === 'editorial') {
      return `
        <div>
          ${items.map(function (it, idx) {
            const pairs = collectItemSpecPairs(it);
            const imgBlock = `
              <div class="ccat-editorial-img">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" style="max-width:100%;max-height:210px;object-fit:contain;" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>`;
            const infoBlock = `
              <div class="ccat-editorial-info">
                <h4 class="ccat-title-sz" style="margin:4px 0 6px;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);margin-bottom:8px;">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                <div class="ccat-editorial-specs">
                  ${pairs.map(function (pair) {
                    return `<div><strong>${escapeHtml(pair[0])}:</strong> ${escapeHtml(pair[1])}</div>`;
                  }).join('')}
                </div>
              </div>`;
            return `<article class="ccat-editorial-row ${idx % 2 === 1 ? 'is-odd' : 'is-even'}">${idx % 2 === 1 ? (infoBlock + imgBlock) : (imgBlock + infoBlock)}</article>`;
          }).join('')}
        </div>
      `;
    }

    // Plantilla 4: Galería Vitrina (2 columnas amplias con foto protagonista)
    return `
      <div class="ccat-vitrina-grid">
        ${items.map(function (it) {
          const pairs = collectItemSpecPairs(it);
          return `
            <article class="ccat-vitrina-card">
              <div class="ccat-vitrina-stage">
                <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
              </div>
              <div class="ccat-vitrina-body">
                <h4 class="ccat-title-sz" style="margin:0;font-weight:800;color:var(--cc-dark);">${escapeHtml(it.name)}</h4>
                ${f.precio && Number(it.priceNum) > 0 ? `<div class="ccat-title-sz" style="font-weight:800;color:var(--cc-gold);">${escapeHtml(formatItemPrice(it))}</div>` : ''}
                ${pairs.length ? `
                  <div class="ccat-spec-cells">
                    ${pairs.map(function (pair) {
                      return `<div class="ccat-spec-cell"><div style="color:var(--cc-muted);font-weight:700;">${escapeHtml(pair[0])}</div><div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pair[1])}</div></div>`;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderModalsOverlayHtml(included) {
    if (state.similarEditorModal) return renderSimilarEditorModalHtml();
    if (state.clientItemsModalOpen) return renderClientSelectedItemsModalHtml();
    if (state.replyModal) return renderReplyModalHtml();
    if (state.histModal) return renderHistModalHtml();
    if (state.duplicateConfirmModal) return renderDuplicateConfirmModalHtml();
    if (state.resultModal) return renderResultModalHtml();

    // 1) Zoom HD libre (pellizco, rueda y arrastre sin botones +, − ni %)
    if (state.zoomModal) {
      const z = state.zoomModal;
      const hdSrc = String(z.img || '').replace(/=w\d+\b/i, '=w2200');
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:860px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <div>
                <strong class="ccat-title-sz">${escapeHtml(z.title)}</strong>
                <div style="color:#E1DBC5;">${escapeHtml(z.sku)} ${z.price ? ('· ' + escapeHtml(z.price)) : ''}</div>
              </div>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-zoom" aria-label="Cerrar">✕</button>
            </div>
            <div id="ccatZoomStage" class="ccat-zoom-stage" style="overflow:hidden;touch-action:none;user-select:none;">
              <img id="ccatZoomImg" src="${escapeHtml(hdSrc)}" alt="${escapeHtml(z.title)}" style="max-width:100%;max-height:70vh;object-fit:contain;transform-origin:center center;will-change:transform;pointer-events:none;">
            </div>
            <div style="padding:8px 12px;border-top:1px solid var(--cc-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span style="color:var(--cc-muted);font-weight:700;">${escapeHtml(z.sub || '')}</span>
            </div>
          </div>
        </div>
      `;
    }

    // 2) Vista previa ampliada de 1 hoja completa de plantilla (sin texto descriptivo debajo)
    if (state.templatePreviewId) {
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(state.templatePreviewId); }) || TEMPLATE_OPTIONS[0];
      const prevLay = getActiveTemplateLayout(tpl.id);
      const previewItems = ((included && included.length) ? included : state.allItems).slice(0, Math.max(1, prevLay.cols * prevLay.rows));
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-overlay-bg">
          <div class="ccat-modal" style="max-width:560px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-preview" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;background:#FAF8F4;overflow-y:auto;">
              <div style="aspect-ratio:8.5/11;max-width:440px;margin:0 auto;border:1px solid #D8D1C5;border-radius:8px;padding:12px 14px;background:#FFFFFF;box-shadow:0 4px 14px rgba(26,24,22,0.08);">
                ${renderTemplateVisualReferenceHtml(tpl.id, previewItems, true)}
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
                <button type="button" class="ccat-btn" data-ccat-action="close-tpl-preview">Cerrar</button>
                <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="choose-previewed-tpl" data-tpl="${tpl.id}">✓ Elegir</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 3) Pregunta compacta de Columnas y Filas al seleccionar una plantilla
    if (state.templateLayoutModal) {
      const m = state.templateLayoutModal;
      const tpl = TEMPLATE_OPTIONS.find(function (t) { return t.id === normalizeTemplateId(m.tplId); }) || TEMPLATE_OPTIONS[0];
      const spec = getTemplateLayoutSpec(tpl.id);
      const cur = sanitizeTemplateLayoutEntry(tpl.id, m);
      let colOpts = '';
      for (let c = spec.minCols; c <= spec.maxCols; c++) {
        colOpts += '<option value="' + c + '"' + (cur.cols === c ? ' selected' : '') + '>' + c + '</option>';
      }
      let rowOpts = '';
      for (let r = spec.minRows; r <= spec.maxRows; r++) {
        rowOpts += '<option value="' + r + '"' + (cur.rows === r ? ' selected' : '') + '>' + r + '</option>';
      }
      return `
        <div class="ccat-overlay ccat-no-print" data-ccat-action="close-tpl-layout-modal">
          <div class="ccat-modal" style="max-width:340px;" onclick="event.stopPropagation()">
            <div class="ccat-modal-head">
              <strong class="ccat-title-sz">${escapeHtml(tpl.label)}</strong>
              <button type="button" class="ccat-modal-close" data-ccat-action="close-tpl-layout-modal" aria-label="Cerrar">✕</button>
            </div>
            <div style="padding:14px;background:#FFFFFF;display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;color:var(--cc-dark);">
                <span>Columnas</span>
                <select id="ccatTplColsSelect" class="ccat-select" aria-label="Columnas por hoja">${colOpts}</select>
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;color:var(--cc-dark);">
                <span>Filas</span>
                <select id="ccatTplRowsSelect" class="ccat-select" aria-label="Filas por hoja">${rowOpts}</select>
              </label>
            </div>
            <div style="padding:10px 14px;border-top:1px solid var(--cc-border);background:#FAF8F4;display:flex;justify-content:flex-end;">
              <button type="button" class="ccat-btn ccat-btn-dark" data-ccat-action="apply-tpl-layout-modal">Aplicar</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }
