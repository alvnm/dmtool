# Acta: Sincronización sin pérdida de datos (fusión a tres bandas)

- **Fecha:** 2026-12-22
- **Objetivo:** Corregir las pérdidas de datos de la sincronización con Supabase.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado. Sustituye el protocolo `PUT` y la fusión del acta 2026-12-15.

## 1. Contexto y problema
- La fusión descartaba filas con el mismo nombre y el siguiente guardado las borraba de la nube.
- Cada guardado enviaba las listas completas: un dispositivo con datos antiguos pisaba los nuevos y resucitaba lo borrado.
- Se olvidaban las ediciones hechas durante un guardado y los borrados sin conexión tras recargar.
- Una nota que no se podía descifrar llegaba vacía y podía guardarse así.
- Se ignoraban los errores al borrar y al guardar Homebrew; las lecturas se cortaban en 1000 filas.

## 2. Decisiones y justificación técnica
- **Base por colección** (`sync-base:*` en localStorage): última versión vista de la nube. Permite distinguir nuevo, editado y borrado sin migración SQL ni marcas de borrado.
- **Leer, fusionar y enviar solo diferencias.** `PUT /api/campaign` recibe `{ campaignId, encounterId, upserts, deleted }` y rechaza el formato anterior.
- **Conflictos:** se combinan por campo. En el mismo campo gana el dispositivo que sincroniza último; notas, secretos de PNJ y notas de personaje conservan ambos textos. Editar gana a borrar.
- **Filas ilegibles** (`unreadable`): nunca se vacían, pisan ni borran.
- **La base se guarda siempre con sus datos.** Si no caben, se descarta: sin base solo se añade, no se borra.
- Lectura y escritura compartidas en `campaignCloud.ts` por la API y el modo de credenciales en Ajustes.

## 3. Archivos y módulos afectados
- `src/lib/syncMerge.ts`, `src/lib/campaignCloud.ts` (nuevos), `src/lib/useCampaignData.ts`, `src/app/api/campaign/route.ts`, `src/lib/compendium.ts`.

## 4. Pruebas y verificación
- [x] `npm test`, `npm run typecheck`, `npm run lint` y `npm run build` sin errores.
- [x] Build de producción con dos perfiles de Chromium contra un Supabase simulado: 14 escenarios.
- [ ] Prueba con el Supabase real y con el modo de credenciales en Ajustes: pendiente.

## 5. Problemas o dependencias pendientes
- Entre la lectura y la escritura queda una ventana breve en la que dos dispositivos que cambien la misma fila a la vez pueden pisarse. Cerrarla requiere control de versión en la base de datos.
