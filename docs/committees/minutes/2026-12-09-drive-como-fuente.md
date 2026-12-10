---

# Acta: Biblioteca predeterminada desde Google Drive

- **Fecha:** 2026-12-09
- **Objetivo:** Corregir la fuente predeterminada de la sección Biblioteca para usar la carpeta de Drive compartida por el usuario, no D&D Beyond.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
La carpeta compartida se mostraba en un `iframe` de Drive, pero los enlaces de carpetas y archivos llevan `target="_blank"`. Al hacer clic, la navegación salía de la página de la aplicación.

Tras navegar carpetas dentro de la app, los PDF seguían sin abrirse: el lector embebía
`drive.google.com/file/d/<id>/preview`, y Drive responde «Este archivo es demasiado grande
para obtener una vista previa» en los libros reales (75–80 MB). Las carpetas y las hojas
pequeñas sí abrían, lo que ocultaba la causa.

## 2. Trabajo realizado
- Se conserva la carpeta de Drive compartida como fuente predeterminada; no se usan URLs de D&D Beyond.
- Se inspeccionaron los 51 IDs de carpeta y se registró su jerarquía para navegar con controles propios de la app.
- Se indexaron 339 archivos de Drive (sin archivos `desktop.ini`) para listarlos dentro de cada carpeta.
- Se añadieron tarjetas y breadcrumbs internos para carpetas.
- **Los PDF de Drive se leen con un visor propio basado en PDF.js**, no con la vista previa de Drive:
  - `/api/books/drive` descarga el PDF público desde Drive en el servidor y lo entrega en
    el mismo origen, reenviando `Range` (206) para que PDF.js pida solo las páginas que necesita.
  - La ruta solo acepta IDs presentes en `driveBookFiles.json` (sin proxy abierto ni SSRF).
  - `DrivePdfReader` dibuja la página actual en un `canvas`, con navegación anterior/siguiente.
  - El resto de archivos (Docs, Sheets, imágenes) sigue usando la vista previa de Drive.
- Se conservaron las cargas PDF propias en IndexedDB local. La CSP permite `drive.google.com` y `docs.google.com` en el lector, y `worker-src 'self' blob:` para PDF.js.

## 3. Archivos y módulos afectados
- `src/lib/books.ts`: árbol de carpetas, búsqueda de ruta, URL de vista previa y del flujo PDF.
- `src/data/driveBookFiles.json`: índice de archivos observados por carpeta.
- `src/app/api/books/drive/route.ts`: proxy de streaming con Range y lista blanca.
- `src/components/books/DrivePdfReader.tsx`: visor PDF.js.
- `src/components/books/BookLibrary.tsx`: tarjetas, botones de archivos y elección de lector.
- `scripts/copy-pdf-worker.mjs` + `predev`/`prebuild`: copian el worker de PDF.js a `public/`.
- `next.config.js`: CSP para los lectores y para el worker.
- `tests/books.test.mjs`: rutas de carpeta, índice, PDF de Drive y validación local.

## 4. Decisiones y justificación técnica
- **Decisión:** Navegar carpetas y abrir archivos mediante controles propios de la aplicación.
  - *Justificación:* Drive pone `target="_blank"` en los enlaces de su `embeddedfolderview`; la app no puede interceptarlos por ser contenido cross-origin.
- **Decisión:** Leer los PDF con PDF.js a través de un proxy del propio origen en vez de la vista previa de Drive.
  - *Justificación:* Drive no previsualiza archivos grandes; el proxy mantiene la fuente y sus permisos y evita depender de cookies de terceros.
- **Decisión:** Mantener Drive como fuente, sin descargar ni copiar los libros al repositorio.
  - *Justificación:* Drive conserva la fuente de verdad y sus permisos; el servidor solo retransmite.
- **Decisión:** Mantener los PDFs que cada usuario sube en IndexedDB local.
  - *Justificación:* Evita enviar documentos personales a un servidor o asumir que se comparten.

## 5. Pruebas y verificación
- [x] `npm run test`: 7 pruebas aprobadas.
- [x] `npm run typecheck`: completado con código de salida 0.
- [x] `npm run build`: compilación correcta; `/api/books/drive` aparece como ruta dinámica.
- [x] Prueba en navegador (Chrome headless, app local): Biblioteca → 5ta Edicion → Escenciales
      → «Manual de monstruos 5E.pdf» (81 MB) abre en «Página 1 de 354» y la página 2 se dibuja al avanzar.
- [x] Prueba en navegador: un documento de Drive («Creditos») sigue abriéndose con su vista previa.
- [ ] Prueba móvil a 320 px: pendiente para esta iteración (el visor usa `overflow-auto` y `max-w-full`).

## 6. Problemas o dependencias pendientes
- El índice de archivos es una instantánea. Al agregar o reorganizar archivos en Drive, habrá que refrescar `driveBookFiles.json`.
- El proxy depende de que los archivos sigan compartidos públicamente («cualquiera con el enlace»); si no, responde 502.
- El service worker cachea `/_next/static`; los usuarios con la versión anterior necesitan recargar
  una vez para recibir el lector nuevo.

## 7. Próximos pasos e instrucciones para el siguiente agente
1. Actualizar el árbol y el índice si cambian los IDs, carpetas o archivos en Drive.
2. Si se solicita integrar unidades privadas de otros usuarios, configurar Google Picker/OAuth por separado.

## 8. Notas de seguridad y secretos
- No se guardaron credenciales de Google ni se descargaron contenidos de libros al repositorio.
