---

# Acta: Biblioteca predeterminada desde Google Drive

- **Fecha:** 2026-12-09
- **Objetivo:** Corregir la fuente predeterminada de la sección Biblioteca para usar la carpeta de Drive compartida por el usuario, no D&D Beyond.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
La primera implementación usaba enlaces a los SRD de D&D Beyond como libros predeterminados. El usuario pidió expresamente tomar la biblioteca del enlace de Google Drive que proporcionó.

## 2. Trabajo realizado
- Se reemplazaron los SRD de D&D Beyond por la carpeta compartida de Drive como única biblioteca predeterminada.
- Se usa `embeddedfolderview` para mostrar la carpeta dentro del lector y se mantiene el enlace de apertura completa en Google Drive.
- Se actualizó la CSP para permitir el iframe de `drive.google.com`.
- Se conservaron las cargas de PDF propias en IndexedDB local.

## 3. Archivos y módulos afectados
- `src/lib/books.ts`: URL predeterminada del folder de Drive y versiones visibles.
- `src/components/books/BookLibrary.tsx`: lector embebido, etiquetas y enlace de Drive.
- `next.config.js`: CSP actualizada para `drive.google.com`.
- `tests/books.test.mjs`: prueba de que Drive es la fuente predeterminada y que no se usa D&D Beyond.

## 4. Decisiones y justificación técnica
- **Decisión:** Mostrar la carpeta compartida directamente desde Drive sin descargar ni copiar libros al repositorio.
  - *Justificación:* La carpeta y sus permisos siguen siendo la fuente de verdad; los libros quedan administrados en Drive.
- **Decisión:** Mantener los PDFs que cada usuario sube en IndexedDB local.
  - *Justificación:* Evita cambiar el almacenamiento de campaña o asumir que los documentos personales deben compartirse.

## 5. Pruebas y verificación
- [x] `npm run test`: 3 pruebas aprobadas, incluida la fuente Drive.
- [x] `npm run typecheck`: completado con código de salida 0.
- [x] `npm run build`: compilación correcta y páginas generadas.
- [x] Prueba en navegador: `embeddedfolderview` mostró el contenido compartido de Drive dentro del lector.

## 6. Problemas o dependencias pendientes
- El acceso efectivo a los documentos depende de que Google Drive mantenga activa la compartición y los permisos de esa carpeta.
- La selección desde el almacenamiento personal de Drive de cada usuario no está integrada; la carpeta compartida funciona como biblioteca predeterminada.

## 7. Próximos pasos e instrucciones para el siguiente agente
1. Mantener la URL de Drive como fuente única predeterminada salvo que el usuario indique otra carpeta.
2. Si se solicita integrar unidades privadas de otros usuarios, configurar Google Picker/OAuth por separado.

## 8. Notas de seguridad y secretos
- No se guardaron credenciales de Google ni se descargaron libros al repositorio.
