# Arquitectura Modular — CREATA Muebles (`MCP-REPOCITORIO`)

> **Principio rector:** Editar **solo el módulo específico** bajo `src/` y ensamblar de forma determinista hacia los archivos raíz desplegables con `node scripts/build-bundles.mjs`. Cero bundlers externos, cero archivos huérfanos y 100% compatibilidad con GitHub Pages, PWA, `native-app/` (Android/Electron) y Google Apps Script V8.

---

## 1. Modelo de Ensamblado y Flujo de Trabajo Seguro

Este repositorio **no** utiliza Webpack, Vite ni módulos ES (`import`/`export`) en tiempo de ejecución porque:

1. **GitHub Pages + Service Workers + App Nativa** cargan los bundles clásicos en la raíz (`inventario-app.js`, `seguimiento-app.js`, `historial-app.js`, `crear-catalogo-app.js`, `fotos-productos-app.js`).
2. **Google Apps Script (V8)** ejecuta todos los archivos `.gs` en un ámbito global compartido sin `import`/`export`.

Por ello, el código fuente modular vive en **`src/`** dividido en **6 bundles y 49 módulos independientes** (`74,708` líneas totales), validados automáticamente por `scripts/build-bundles.mjs` y por CI (`.github/workflows/test.yml`):

```bash
# 1. Edita únicamente el módulo específico en src/<dominio>/<modulo>.js|.gs
# 2. Reensambla los bundles raíz deterministas:
node scripts/build-bundles.mjs

# 3. Verifica cero deriva SHA-256, cero archivos huérfanos y sintaxis V8 de los 49 módulos + 6 bundles:
node scripts/build-bundles.mjs --check --verify-syntax

# 4. Ejecuta la suite completa de pruebas:
node --test tests/*.test.mjs
```

---

## 2. Mapa de las 7 Capas Arquitectónicas

Cada archivo real del repositorio pertenece a una de las 7 capas lógicas (respetando las rutas raíz que requieren GitHub Pages, PWA y los bloqueos documentados en `ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt`):

| Capa | Responsabilidad | Archivos / Carpetas en el Repositorio |
| :--- | :--- | :--- |
| **Capa 1 — Diseño, Estilos y Assets** | Tokens CSS, estilos de componentes/modales, logotipo, utilidades de imagen/acabados, fotos e íconos PWA | `inventario-ui.css`, `creata-modules.css`, `app-creata-styles.css`, `fotos-productos-styles.css`, `catalog-styles.css` *(Proy. B)*, `admin-styles.css` *(Proy. B)*, `creata-logo.js`, `creata-img.js`, `creata-finishes.js`, `fotos/`, `inventario-icon-192.png`, `inventario-icon-512.png`, `inventario-apple-icon.png` |
| **Capa 2 — Vistas, Shells HTML y Navegación** | Páginas contenedoras, navegación Back multi-nivel, shell unificado `app-creata` y renderizadores de pantalla | `app-creata.html`, `app-creata.js`, `inventario.html`, `fotos-productos.html`, `seguimiento.html`, `historial.html`, `catalogo-cliente.html`, `instalar.html`, `descargar.html`, `seguimiento-manual.html`, `creata-back-nav.js`, `index.html` *(Proy. B)*, `admin.html` *(Proy. B)*; módulos de vista en `src/inventario/{04,05,10,11}*`, `src/seguimiento/04-*`, `src/historial/03-*`, `src/crear-catalogo/03-*`, `src/fotos/{03,06}*` |
| **Capa 3 — Estado Cliente, Eventos y Red** | Estado local/sesión, filtros en memoria, eventos delegados, escáner, cola de escritura y peticiones HTTP | `creata-cloud.js`, `creata-live-alerts.js`, `catalog-app.js` *(Proy. B)*, `admin-{core,crud,editor,modal,salas}.js` *(Proy. B)*; módulos de estado/eventos en `src/inventario/{01,02,03,06,08a,08b,09,12}*`, `src/seguimiento/{01,02,03,05,06}*`, `src/historial/{01,02,04,05,06}*`, `src/crear-catalogo/{01,02,04,05,06}*`, `src/fotos/{01,02,04,07}*` |
| **Capa 4 — Backend / API Servidor (Apps Script)** | Endpoints `doGet`/`doPost`, lógica de negocio servidor, integración ERP S Mueblería, sincronización Drive/Sheets, reportes y auditoría | **`src/apps-script/`** (11 módulos `.gs`) → ensamblados en `AppsScript_Creata_Drive_Sheets.gs` |
| **Capa 5 — Persistencia, Datos y Offline/PWA** | Snapshots locales, caché rápida, IndexedDB/outbox offline, Service Workers y manifiestos PWA | `inventario-data-{1..3}.js`, `catalog-data-{1..2}.js` *(Proy. B)*, `admin-data-{1..2}.js` *(Proy. B)*, `admin-sku-db-{1..2}.js` *(Proy. B)*, `app-creata-sw.js`, `inventario-sw.js`, `fotos-sw.js`, `app-creata-manifest.json`, `inventario-manifest.json`, `fotos-manifest.json`; módulos offline en `src/fotos/05-*`, `src/seguimiento/05-*`, `src/inventario/09-*` |
| **Capa 6 — Seguridad, Autenticación y Roles** | Bloqueo anti-copia/guarda de dominio, tokens firmados, permisos por rol/sucursal, sesiones activas, sanitización e indexación | `creata-guard.js`, `robots.txt`, `AppsScript_Parche_Fotos_V2.gs` *(referencia histórica SEC-06)*; módulos auth en `src/apps-script/{01,03,04,09,11}*`, `src/inventario/07-*`, `src/seguimiento/01-*`, `src/historial/01-*` |
| **Capa 7 — Infraestructura, Build y Calidad** | Ensamblador determinista, validación de sintaxis/deriva, CI/CD, empaquetado Android/Electron y suite de pruebas | `scripts/build-bundles.mjs`, `.github/workflows/`, `tests/`, `native-app/`, `.devcontainer/`, `ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt`, `ARCHITECTURE.md` |

---

## 3. Inventario Completo de los 6 Bundles Modulares (`src/` — 49 Módulos)

Todos los archivos de código de gran tamaño del proyecto están separados por dominio en `src/`:

### 3.1 Backend Apps Script — `src/apps-script/` → `AppsScript_Creata_Drive_Sheets.gs` (11 módulos · 20,836 líneas)

| # | Archivo fuente en `src/apps-script/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-config-auth-bootstrap-and-catalog-sync.gs` | 927 | `CONFIG`, menú `onOpen`, estructura base de Sheets, sincronización catálogo Drive→Sheet |
| 02 | `02-web-entrypoints-and-catalog-crud.gs` | 1,328 | `doGet`, `doPost`, router de acciones, respuestas JSON, sanitización y CRUD catálogo |
| 03 | `03-inventory-setup-users-and-invitados.gs` | 1,574 | Alta/verificación de hojas de inventario, usuarios administrativos, permisos e invitados |
| 04 | `04-auth-tokens-directory-and-quotes-ledger.gs` | 1,821 | Emisión/verificación de tokens, directorio de asesores, login y libro de cotizaciones |
| 05 | `05-erp-wcf-client-submit-quote-and-pdf.gs` ⚠️ | 3,028 | Cliente WCF S Mueblería, sesión ERP, envío de cotización y descarga PDF *(ERP sensible)* |
| 06 | `06-erp-inventory-sync-autocomplete-and-clients.gs` ⚠️ | 2,715 | Sincronización de inventario ERP en vivo, autocompletado de clientes y carga de foto *(ERP sensible)* |
| 07 | `07-fotos-project-a-manager.gs` | 3,137 | Gestión de fotos Proyecto A (`SUBIR`, asignación, portadas, telas/maderas, eliminación y guardas anti-Proyecto B) |
| 08 | `08-audit-historial-and-seguimiento-sync.gs` | 2,575 | Auditoría, `HISTORIAL`, estado de seguimiento (`seg_get_state`) y sincronización ERP de cotizaciones |
| 09 | `09-presence-sessions-and-product-overrides.gs` | 1,147 | Presencia en tiempo real, gestión/revocación de sesiones y overrides de productos |
| 10 | `10-demand-and-purchase-suggestions.gs` | 695 | Registro de demanda sin stock y sugerencias de compra |
| 11 | `11-kevin-archive-and-sales-analysis.gs` | 1,889 | Corte de resguardo y análisis ejecutivo de no cierre de ventas (exclusivo Kevin) |

> ⚠️ Los módulos `05` y `06` contienen las conexiones al ERP **S Mueblería**. No modificar sin autorización explícita previa.

### 3.2 Inventario y Cotizador — `src/inventario/` → `inventario-app.js` (13 módulos · 26,570 líneas)

| # | Archivo fuente en `src/inventario/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-core-config-and-utils.js` | 897 | Configuración base, bodegas, normalización de búsqueda y puntuación de tokens |
| 02 | `02-fabric-vocab-and-normalization.js` | 1,694 | Vocabulario automático de telas/colores y normalización en vivo de artículos |
| 03 | `03-categories-visual-swatches-and-ranking.js` | 1,584 | Categorías principales, muestras visuales (telas/maderas) y orden comercial |
| 04 | `04-optfit-indexing-and-catalog-grid.js` | 2,831 | Detección OptFit de encuadre, indexación de grupos y render de cuadrícula/filtros |
| 05 | `05-scanner-variants-and-detail-modal.js` | 1,818 | Escáner de cámara/Bluetooth, variantes por grupo y modal de detalle |
| 06 | `06-photo-upload-and-related-items.js` | 1,883 | Permisos de fotos, carga multifoto y artículos relacionados con stock |
| 07 | `07-auth-presence-fab-and-modules.js` | 3,491 | Login/sesión asesor, presencia, FAB y apertura de módulos in-app (Seguimiento/Historial/Catálogo) |
| 08a | `08a-quotes-roles-and-drafts.js` | 1,288 | Roles/descuentos de cotizador, cotizaciones recientes y borradores locales |
| 08b | `08b-clients-cart-pdf-and-submit.js` | 3,002 | Buscador de clientes ERP, carrito de cotización, descarga PDF y envío al sistema |
| 09 | `09-bt-wedge-live-sync-checkpoint-alerts-pwa.js` | 2,600 | Escáner Bluetooth wedge, sync en vivo GViz, checkpoints, alertas y ciclo PWA |
| 10 | `10-split-dock-and-back-nav.js` | 657 | Pantalla dividida con Fotos, mensajería entre módulos y navegación Back |
| 11 | `11-settings-visual-picker-demand-and-suggestions.js` | 2,772 | Modal de ajustes, selector visual, registro de demanda sin stock y sugerencias de compra |
| 12 | `12-price-calculator-and-audit-exports.js` | 1,053 | Calculadora de precios/desglose y hooks de auditoría |

### 3.3 Seguimiento de Cotizaciones — `src/seguimiento/` → `seguimiento-app.js` (6 módulos · 5,075 líneas)

| # | Archivo fuente en `src/seguimiento/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-config-state-utils-and-auth.js` | 813 | IDs de Sheets/WebApp, estado `APP_STATE`, utilidades, roles/autenticación y directorio de asesores |
| 02 | `02-inventory-stock-and-urgency.js` | 528 | Parser de inventario con foto, cálculo de stock por sucursal, reglas de urgencia y agrupación por folio |
| 03 | `03-live-sync-erp-and-csv.js` | 1,396 | Carga en vivo (`seg_get_state`), respaldo CSV/GViz, snapshots locales e hidratación desde host |
| 04 | `04-shell-markup-filters-and-render.js` | 705 | Plantilla HTML prefijada `seg_`, encabezado de roles, filtros por asesor/vista y render de tarjetas |
| 05 | `05-modals-whatsapp-closures-and-outbox.js` | 840 | Modal de seguimiento/WhatsApp con fotos, cierres de cotización, outbox offline y reporte de auditoría Kevin |
| 06 | `06-checkpoint-events-and-module-api.js` | 793 | Checkpoint "dónde me quedé", listeners delegados, ciclo `mount`/`unmount` y API `window.CreataSeguimientoModule` |

### 3.4 Historial Unificado — `src/historial/` → `historial-app.js` (6 módulos · 5,497 líneas)

| # | Archivo fuente en `src/historial/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-config-utils-auth-and-sheets.js` | 553 | Configuración de hojas/WebApp, utilidades, permisos/alcance de usuario y lectores/POST a Sheets |
| 02 | `02-parsers-and-live-sync.js` | 1,187 | Parsers multi-hoja (Historial, Cotizaciones, Seguimiento, Bitácora, Fotos, Demanda/Sugerencias) y `syncAllProjectHistory` |
| 03 | `03-shell-markup-filters-and-renderers.js` | 1,550 | Shell HTML `hist_`, panel de presencia, filtros dinámicos, renderizadores de pestañas y prueba Push 24/7 |
| 04 | `04-quote-pdf-and-photo-modals.js` | 289 | Modal de detalle de cotización, descarga PDF formal (incluyendo iOS/PWA) y lightbox protegido de fotos |
| 05 | `05-kevin-archive-and-sales-analysis.js` | 877 | Corte de resguardo y análisis ejecutivo de no cierre de ventas (exclusivo Kevin) + borradores de correo |
| 06 | `06-tabs-csv-checkpoint-events-and-api.js` | 1,041 | Navegación de pestañas, exportación CSV segura, checkpoints, eventos delegados y API `window.CreataHistorialModule` |

### 3.5 Creador de Catálogos — `src/crear-catalogo/` → `crear-catalogo-app.js` (6 módulos · 5,666 líneas)

| # | Archivo fuente en `src/crear-catalogo/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-config-state-utils-and-filters.js` | 962 | Configuración, taxonomía de 5 columnas, `DESCRIPTION_TRAITS`, estado del constructor y motor de filtros |
| 02 | `02-payload-history-clients-and-replies.js` | 889 | Cantidades/notas por partida, construcción de payload cliente, historial de catálogos, clientes y respuestas recibidas |
| 03 | `03-styles-and-ui-renderers.js` | 1,751 | Inyección de estilos encapsulados (`creataCrearCatalogoStylesV2`) y renderizadores de pasos, plantillas y modales |
| 04 | `04-pdf-generator-and-sharing.js` | 971 | Generación de PDF imprimible (hojas iniciales con logo CREATA + productos), carga `jsPDF` y copiado de hipervínculos |
| 05 | `05-events-and-builder-actions.js` | 947 | Ciclo `render`, preservación de foco, listeners delegados, zoom SKU, edición de catálogos existentes y `handleAction` |
| 06 | `06-module-lifecycle-and-api.js` | 146 | Reinicio de filtros para selecciones, `mount`/`unmount`/`refresh`, Back Nav y API `window.CreataCrearCatalogoModule` |

### 3.6 Gestor de Fotos (Proyecto A) — `src/fotos/` → `fotos-productos-app.js` (7 módulos · 11,064 líneas)

| # | Archivo fuente en `src/fotos/` | Líneas | Responsabilidad específica |
| :-: | :--- | --: | :--- |
| 01 | `01-core-state-live-poll-and-api.js` | 1,065 | Bodegas, carpetas destino por categoría, estado base, sondeo en vivo y cola de escritura |
| 02 | `02-cache-auth-and-inbox-catalog.js` | 2,228 | Caché rápida, desbloqueo/sesión del portal de fotos y carga del catálogo + bandeja `SUBIR` |
| 03 | `03-sku-list-stage-and-gallery-ui.js` | 2,096 | Filtros SKU, lista de resultados, escenario del producto seleccionado y galería de bandeja |
| 04 | `04-upload-framing-local-folder-and-assign.js` | 2,014 | Encuadre automático de estudio, subida de archivos locales a `SUBIR` y asignación a SKU |
| 05 | `05-offline-idb-outbox-and-checkpoint.js` | 1,121 | IndexedDB offline, reintento de outbox, checkpoints de UI e hidratación local comprimida |
| 06 | `06-split-dock-back-nav-and-init.js` | 652 | Integración en pantalla dividida con Cotizador, navegación Back e `initFotosApp` |
| 07 | `07-visual-covers-fabrics-woods-and-bootstrap.js` | 2,888 | Portadas visuales, emparejamiento de telas/maderas cargadas y bootstrap inicial |

---

## 4. Guía Rápida: "¿Qué único archivo debo editar?"

| Si necesitas cambiar… | Edita únicamente… |
| :--- | :--- |
| Búsqueda, puntuación o bodegas del Inventario | `src/inventario/01-core-config-and-utils.js` |
| Carrito, selección de cliente o PDF de cotización en app | `src/inventario/08b-clients-cart-pdf-and-submit.js` |
| Reglas de urgencia o stock en Seguimiento | `src/seguimiento/02-inventory-stock-and-urgency.js` |
| Plantillas/modal de WhatsApp o cierres en Seguimiento | `src/seguimiento/05-modals-whatsapp-closures-and-outbox.js` |
| Filtros o tablas visuales en Historial | `src/historial/03-shell-markup-filters-and-renderers.js` |
| Corte y análisis ejecutivo de Kevin en Historial | `src/historial/05-kevin-archive-and-sales-analysis.js` |
| PDF o enlaces compartibles en Crear Catálogo | `src/crear-catalogo/04-pdf-generator-and-sharing.js` |
| Subida/encuadre o asignación de fotos en Gestor de Fotos | `src/fotos/04-upload-framing-local-folder-and-assign.js` |
| Rutas `doGet`/`doPost` del Web App en Apps Script | `src/apps-script/02-web-entrypoints-and-catalog-crud.gs` |
| Reglas de permisos/sesiones/tokens en Apps Script | `src/apps-script/04-auth-tokens-directory-and-quotes-ledger.gs` |
| Gestión de carpetas de Fotos Proyecto A en Apps Script | `src/apps-script/07-fotos-project-a-manager.gs` |
| Historial/Seguimiento en servidor Apps Script | `src/apps-script/08-audit-historial-and-seguimiento-sync.gs` |

Después de editar el archivo específico, ejecuta siempre:

```bash
node scripts/build-bundles.mjs && node scripts/build-bundles.mjs --check --verify-syntax && node --test tests/*.test.mjs
```

---

## 5. Guía Paso a Paso: Separar Google Apps Script en 11 Archivos Independientes

> **Objetivo:** Reemplazar el archivo monolítico `Código.gs` (más el archivo duplicado `z_Parche_Fotos.gs.gs`) en el editor de Google Apps Script por los **11 archivos independientes** de `src/apps-script/`, para que en futuras modificaciones solo tengas que actualizar **1 archivo específico** en la barra izquierda de Apps Script.

### Compatibilidad verificada automáticamente
- Google Apps Script (motor **V8**) ejecuta todos los archivos `.gs` del proyecto dentro del mismo ámbito global.
- Las pruebas automatizadas en `tests/modular_bundles.test.mjs` verifican que los 11 archivos de `src/apps-script/` cargan de forma independiente con **0 colisiones de `const`/`let`/`var`/`function`** tanto en orden normal (`01 → 11`) como en orden inverso (`11 → 01`).
- `z_Parche_Fotos.gs.gs` (`AppsScript_Parche_Fotos_V2.gs`) **no contiene lógica de negocio faltante**: toda su funcionalidad vigente ya está consolidada y actualizada dentro de `07-fotos-project-a-manager.gs`.

### Tabla 1:1 para crear los archivos en el panel izquierdo de Apps Script

| Orden | Nombre sugerido en Apps Script (sin `.gs`) | Archivo origen en GitHub (`src/apps-script/`) | Líneas | Tamaño |
| :-: | :--- | :--- | --: | --: |
| 01 | `01_Config_Auth_Bootstrap` *(renombrar `Código.gs`)* | `01-config-auth-bootstrap-and-catalog-sync.gs` | 927 | ~36 KB |
| 02 | `02_Web_Entrypoints_Crud` | `02-web-entrypoints-and-catalog-crud.gs` | 1,328 | ~61 KB |
| 03 | `03_Inventory_Setup_Users` | `03-inventory-setup-users-and-invitados.gs` | 1,574 | ~60 KB |
| 04 | `04_Auth_Tokens_Directory` | `04-auth-tokens-directory-and-quotes-ledger.gs` | 1,821 | ~71 KB |
| 05 | `05_ERP_WCF_Quotes_PDF` ⚠️ | `05-erp-wcf-client-submit-quote-and-pdf.gs` | 3,028 | ~131 KB |
| 06 | `06_ERP_Inventory_Clients` ⚠️ | `06-erp-inventory-sync-autocomplete-and-clients.gs` | 2,715 | ~111 KB |
| 07 | `07_Fotos_ProjectA_Manager` | `07-fotos-project-a-manager.gs` | 3,137 | ~122 KB |
| 08 | `08_Audit_Historial_Seguimiento` | `08-audit-historial-and-seguimiento-sync.gs` | 2,575 | ~106 KB |
| 09 | `09_Presence_Sessions_Overrides` | `09-presence-sessions-and-product-overrides.gs` | 1,147 | ~41 KB |
| 10 | `10_Demand_Purchase_Suggestions` | `10-demand-and-purchase-suggestions.gs` | 695 | ~29 KB |
| 11 | `11_Kevin_Archive_Sales` | `11-kevin-archive-and-sales-analysis.gs` | 1,889 | ~84 KB |

### Opción recomendada (automática en 1 comando con `clasp`)

En lugar de copiar y pegar los 11 archivos a mano, usa `scripts/push-apps-script.mjs` desde tu PC (requiere Node.js instalado y activar una sola vez el interruptor **API de Google Apps Script** en `https://script.google.com/home/usersettings`):

```bash
# 1. Iniciar sesión con tu cuenta de Google en clasp (solo la primera vez)
node scripts/push-apps-script.mjs --login

# 2. Subir los 11 archivos modulares (conserva appsscript.json intacto y retira Código.gs + z_Parche_Fotos.gs.gs)
node scripts/push-apps-script.mjs --script-id <TU_SCRIPT_ID>

# Opcional (actualizaciones futuras de un solo módulo sin tocar los otros 10):
node scripts/push-apps-script.mjs --script-id <TU_SCRIPT_ID> --only 07

# Opcional (vista previa sin modificar Google Apps Script):
node scripts/push-apps-script.mjs --script-id <TU_SCRIPT_ID> --dry-run
```

> El script valida sintaxis y carga V8 antes de subir, **NO publica automáticamente** (tú revisas en `script.google.com` y haces clic en **Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar**) y borra automáticamente su carpeta temporal al terminar.

### Procedimiento manual (alternativa sin `clasp`)

1. **Respaldo previo (opcional pero recomendado):** Antes de tocar el editor, confirma que la implementación actual funciona (en Apps Script el historial de versiones de implementaciones conserva siempre las versiones anteriores).
2. **Renombrar `Código.gs` → `01_Config_Auth_Bootstrap`:** Reemplaza todo su contenido pegando únicamente `src/apps-script/01-config-auth-bootstrap-and-catalog-sync.gs`.
3. **Crear los otros 10 archivos con `+ → Secuencia de comandos`:** Crea del `02_Web_Entrypoints_Crud` al `11_Kevin_Archive_Sales` y pega en cada uno su archivo exacto de `src/apps-script/`.
4. **Guardar (`Ctrl+S`):** Si el editor guarda sin marcar errores de sintaxis ni duplicados, los 11 módulos quedaron integrados correctamente.
5. **Publicar nueva versión en la MISMA implementación Web App:**
   - Ve a **Implementar → Gestionar implementaciones → lápiz (Editar)** sobre la implementación activa (`AKfycbwWdasvfk...`).
   - En **Versión**, elige **Nueva versión** (descripción sugerida: `Modularizacion 11 archivos`).
   - Clic en **Implementar** (esto conserva exactamente la misma URL de producción).
6. **Verificar funcionamiento real en la app:**
   - Abre la app de Cotización → verifica inicio de sesión, consulta de inventario, apertura de Historial, Seguimiento y Gestor de Fotos.
7. **Borrar copia duplicada (`z_Parche_Fotos.gs.gs`):**
   - Una vez confirmado que todo opera bien, haz clic en los 3 puntos de **`z_Parche_Fotos.gs.gs`** en la barra izquierda de Apps Script → **Eliminar**.
   - Guarda (`Ctrl+S`) y vuelve a actualizar la implementación con una **Nueva versión** para dejar el proyecto limpio sin copias sobrantes.
   - *Nota importante:* **No** elimines `AppsScript_Parche_Fotos_V2.gs` del repositorio de GitHub porque está cubierto por el bloqueo histórico `[BLOQUEADO-8]` y las pruebas automatizadas de seguridad (`SEC-06`).

---

## 6. Reglas de Bloqueo y Protección del Proyecto

Consulta `ESTRUCTURA_Y_BASE_BLOQUEADA_PROYECTO.txt` antes de cualquier modificación futura:

- **Proyecto B (Catálogo Público / Admin):** `index.html`, `catalog-*`, `admin*` y la carpeta de Drive de Proyecto B están bloqueados y aislados de Proyecto A.
- **Conexiones ERP S Mueblería:** `src/apps-script/05-*` y `06-*` no deben alterarse sin aprobación explícita.
- **Regla de limpieza:** No dejar archivos temporales, copias `.bak`, carpetas no declaradas bajo `src/` ni duplicados; `validateSrcTree()` y `tests/modular_bundles.test.mjs` bloquean automáticamente cualquier huérfano.
