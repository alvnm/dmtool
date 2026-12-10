---

# Acta: Biblioteca y lector de PDF

- **Fecha:** 2026-12-09
- **Objetivo:** Añadir una biblioteca accesible desde la navegación para leer reglas básicas y libros PDF aportados por cada usuario.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
La aplicación no tenía una sección dedicada a consultar libros ni permitía importar PDFs propios. El enlace de Drive compartido es navegable, pero no hay credenciales de Google Picker/OAuth configuradas para importar archivos desde Drive directamente.

## 2. Trabajo realizado
- Se añadió una sección Biblioteca en navegación, paleta de comandos y traducciones.
- Se añadieron como referencias predeterminadas los SRD oficiales 5.2.1 y 5.1 en español, publicados con licencia CC BY 4.0.
- Se implementó lectura embebida de los PDFs públicos y carga, listado, lectura y eliminación de PDFs locales persistidos en IndexedDB.
- Se limitó cada archivo a 100 MB y se valida la firma `%PDF-` antes de guardarlo.
- Se añadió el acceso a la carpeta compartida de Drive; para cargar un PDF desde ahí hay que descargarlo y subirlo desde el dispositivo.
- Se autorizó en la CSP únicamente el origen de los PDFs oficiales y los blobs locales para el lector embebido.

## 3. Archivos y módulos afectados
- `src/components/books/BookLibrary.tsx`: interfaz y flujo de lectura/importación.
- `src/lib/books.ts`: catálogo de reglas abiertas y validación de PDF.
- `src/lib/bookStorage.ts`: persistencia local con IndexedDB.
- `src/components/MainApp.tsx`, `src/components/CommandPalette.tsx`: navegación e integración.
- `src/lib/i18n.tsx`: etiquetas para español e inglés.
- `next.config.js`: política CSP para el lector.
- `tests/books.test.mjs`, `package.json`: pruebas de reglas básicas de biblioteca.

## 4. Decisiones y justificación técnica
- **Decisión:** Los libros predeterminados son enlaces a los SRD 5.2.1 y 5.1 en español bajo CC BY 4.0; no se copian libros comerciales del Drive al código ni a la base de datos.
  - *Justificación:* Los SRD son referencias abiertas oficiales y su distribución está permitida por la licencia indicada.
- **Decisión:** Los PDFs añadidos por cada usuario se guardan en IndexedDB del navegador y no se sincronizan.
  - *Justificación:* No hay almacenamiento compartido de libros ni configuración de Google OAuth/Picker en el proyecto; así se evita enviar archivos privados a un servidor.
- **Decisión:** La carpeta de Drive abre en otra pestaña; el usuario descarga el PDF para importarlo.
  - *Justificación:* Un enlace de carpeta no permite importar directamente sin integrar la API/picker de Google.

## 5. Pruebas y verificación
- [x] `npm run test`: 3 pruebas aprobadas.
- [x] `npm run typecheck`: completado con código de salida 0.
- [x] `npm run build`: compilación correcta y páginas generadas.
- [x] Prueba en navegador: SRD oficial mostrado en el lector; PDF de prueba agregado, leído desde Blob y eliminado; persistencia tras recargar comprobada.
- [x] Prueba a 320 px: `document.documentElement.scrollWidth` fue 320 px.
- [ ] `npm run lint`: no llegó a ejecutarse; `next lint` mostró el asistente interactivo para crear configuración ESLint y terminó con código de salida 1.

## 6. Problemas o dependencias pendientes
- La importación directa desde Drive requiere crear/configurar credenciales y OAuth de Google Picker.
- Los libros que sube un usuario permanecen en su propio navegador; compartirlos globalmente requiere una decisión de permisos y almacenamiento.
- El proyecto no tiene configuración ESLint, por lo que el comando de lint solicita configuración interactiva.

## 7. Próximos pasos e instrucciones para el siguiente agente
1. Si se requiere importación directa de Drive, configurar Google Cloud OAuth/Picker y definir el acceso esperado.
2. Si se requiere biblioteca compartida, definir permisos de publicación y almacenamiento compartido antes de migrar los PDFs locales.

## 8. Notas de seguridad y secretos
- No se añadieron credenciales ni se copiaron PDFs subidos al repositorio.
- El lector acepta únicamente archivos con firma PDF y mantiene los archivos propios en el navegador del usuario.
