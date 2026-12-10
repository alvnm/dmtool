---

# Acta: Biblioteca predeterminada desde Google Drive

- **Fecha:** 2026-12-09
- **Objetivo:** Corregir la fuente predeterminada de la sección Biblioteca para usar la carpeta de Drive compartida por el usuario, no D&D Beyond.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
La carpeta compartida se mostraba en un `iframe` de Drive, pero los enlaces internos de carpeta llevan `target="_blank"`. Por eso, al hacer clic en ellos, la navegación salía de la página de la aplicación.

## 2. Trabajo realizado
- Se conserva la carpeta de Drive compartida como fuente predeterminada; no se usan URLs de D&D Beyond.
- Se inspeccionaron los 51 IDs de carpeta visibles y se registró su jerarquía para navegar desde controles propios de la app.
- Se añadieron tarjetas y breadcrumbs internos que cambian la carpeta embebida sin salir de la página.
- El visor original de Drive queda opcional para ver el contenido completo; sus propios enlaces siguen siendo de Drive.
- Se conservan las cargas de PDF propias en IndexedDB local y la CSP permite el iframe de `drive.google.com`.

## 3. Archivos y módulos afectados
- `src/lib/books.ts`: árbol de carpetas verificado, búsqueda de ruta y construcción de URL embebida.
- `src/components/books/BookLibrary.tsx`: tarjetas y breadcrumbs internos.
- `next.config.js`: CSP para el iframe de Drive.
- `tests/books.test.mjs`: fuente Drive y resolución de carpeta anidada.

## 4. Decisiones y justificación técnica
- **Decisión:** Navegar entre carpetas usando botones y breadcrumbs de la aplicación.
  - *Justificación:* Drive pone `target="_blank"` en los enlaces del `embeddedfolderview`; la app no puede interceptarlos por ser contenido cross-origin.
- **Decisión:** Mantener Drive como fuente sin descargar ni copiar libros al repositorio.
  - *Justificación:* Drive conserva la fuente de verdad y sus permisos.
- **Decisión:** Mantener los PDFs que cada usuario sube en IndexedDB local.
  - *Justificación:* Evita enviar documentos personales a un servidor o asumir que se comparten.

## 5. Pruebas y verificación
- [x] `npm run test`: 4 pruebas aprobadas.
- [x] `npm run typecheck`: completado con código de salida 0.
- [x] `npm run build`: compilación correcta y páginas generadas.
- [x] Prueba en navegador: selección 5ta Edición → Escenciales mantuvo la URL de la app y cargó el folder correcto en el iframe.
- [x] Prueba móvil: en 320 px no hubo desbordamiento horizontal.

## 6. Problemas o dependencias pendientes
- El árbol de navegación refleja las carpetas accesibles cuando se implementó; si se renombran o reorganizan carpetas en Drive, habrá que actualizar `DRIVE_BOOK_ROOT`.
- El acceso efectivo sigue sujeto a los permisos activos de Google Drive.
- Los enlaces de archivo dentro del visor original de Google son controlados por Drive; para recorrer carpetas dentro de la app, se usan las tarjetas y breadcrumbs propios.

## 7. Próximos pasos e instrucciones para el siguiente agente
1. Actualizar el árbol si cambian los IDs o la jerarquía de carpetas en Drive.
2. Si se solicita integrar unidades privadas de otros usuarios, configurar Google Picker/OAuth por separado.

## 8. Notas de seguridad y secretos
- No se guardaron credenciales de Google ni se descargaron libros al repositorio.
