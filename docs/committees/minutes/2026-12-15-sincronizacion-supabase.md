---

# Acta: Sincronización bidireccional con Supabase y sesión unificada

- **Fecha:** 2026-12-15
- **Objetivo:** Unificar la sesión entre servidor y navegador, habilitar la sincronización bidireccional real de la campaña (incluyendo `party_members` y `homebrew_entries`) manteniendo el cifrado en el servidor, y cerrar los triggers pendientes en Supabase.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
- `/api/auth/login` autenticaba mediante `@supabase/ssr` en cookies `httpOnly`, pero `src/lib/supabase/client.ts` usaba `@supabase/supabase-js` con `localStorage`, por lo que `useCampaignData.ts` no veía la sesión de servidor.
- La nube era solo de lectura, mezclaba filas crudas sin mapear `client_id` ni filtrar por `campaign_id`, omitía `party_members` y recibía `dm_notes.content` cifrado sin descifrar.
- Las migraciones `0002_campaign_sync.sql` y `0003_homebrew.sql` dejaron `party_members` y `homebrew_entries` sin trigger `updated_at` (y `homebrew_entries` sin `trg_protect_immutable`).

## 2. Trabajo realizado
- Unificado `src/lib/supabase/client.ts` con `createBrowserClient` de `@supabase/ssr` para despliegues con variables de entorno, conservando `remoteClient` para credenciales introducidas en Ajustes.
- Añadido mapeo inverso (`mapRowsToCampaign`, `rowToMonster`, `rowToSpell`, `rowToNpc`, `rowToItem`, `rowToCombatant`, `rowToNote`, `rowToPartyMember`) en `src/lib/campaignSync.ts`, usando `client_id` como identificador de dominio.
- Creado `src/app/api/campaign/route.ts` (`GET` y `PUT`) con resolución/inicialización de campaña y encuentro activo, filtrado por `campaign_id`/`encounter_id`, cifrado y descifrado AES-256-GCM en el servidor para `dm_notes.content` y `npcs.secret_notes`, `upsert` por `(campaign_id, client_id)` / `(encounter_id, client_id)` y borrado explícito de elementos eliminados.
- Ampliado `src/middleware.ts` para permitir hasta 1 MB en `PUT /api/campaign`.
- Actualizado `src/lib/useCampaignData.ts` para leer/escribir vía `/api/campaign` en modo servidor y vía `getSupabase()` (mapeado y filtrado) en modo credenciales locales, con debounce (1200 ms) y cola offline (`online`).
- Creada la migración `supabase/migrations/0004_rls_hardening.sql` con `updated_at` y triggers `trg_set_updated_at` / `trg_protect_immutable`.

## 3. Archivos y módulos afectados
- `src/lib/supabase/client.ts`: uso de `createBrowserClient` para variables de entorno.
- `src/lib/campaignSync.ts`: mapeo bidireccional dominio ↔ filas Supabase.
- `src/app/api/campaign/route.ts`: Route Handler autenticado `GET`/`PUT` para la campaña activa.
- `src/middleware.ts`: límite de cuerpo de 1 MB para `/api/campaign`.
- `src/lib/useCampaignData.ts`: sincronización bidireccional, cola offline y `party_members`/`homebrew_entries`.
- `src/components/MainApp.tsx`: textos de estado de sincronización actualizados.
- `supabase/migrations/0004_rls_hardening.sql`: triggers faltantes en `party_members`, `homebrew_entries` e `initiative_combatants`.
- `src/lib/campaignSync.test.mjs`: pruebas de mapeo de ida y vuelta.

## 4. Decisiones y justificación técnica
- **Decisión:** en despliegues con `.env`, leer y escribir la campaña completa a través de `/api/campaign` en lugar de PostgREST directo desde el navegador.
  - *Justificación:* las cookies de sesión son `httpOnly` y `FIELD_ENCRYPTION_KEY` vive solo en el servidor; pasar por Route Handler mantiene el cifrado de notas y secretos sin exponer claves ni tokens.
- **Decisión:** mantener la ruta directa con `getSupabase()` mapeada por `campaign_id` cuando se usan credenciales pegadas en Ajustes sin variables de entorno.
  - *Justificación:* ese modo no dispone de cookies de sesión en el servidor ni de `FIELD_ENCRYPTION_KEY`.

## 5. Pruebas y verificación
- [x] `npm test`: 43/43 pruebas aprobadas (incluidas pruebas de `mapCampaignToRows` y `mapRowsToCampaign`).
- [x] `npm run lint`: salida 0 sin errores (3 avisos previos de `@next/next/no-img-element`).
- [x] `npm run typecheck`: salida 0 sin errores tras corregir el orden de argumentos de `homebrewEntryToRow` y el tipo `StatBlock.legendary`.
- [ ] Prueba contra instancia Supabase real y aplicación de `0004_rls_hardening.sql`: pendiente en entorno con base de datos conectada.

## 6. Problemas o dependencias pendientes
- Aplicar `supabase/migrations/0004_rls_hardening.sql` en la instancia de Supabase cuando se despliegue.

## 7. Próximos pasos e instrucciones para el siguiente agente
1. Aplicar `0004_rls_hardening.sql` en Supabase y verificar `GET`/`PUT /api/campaign` con sesión iniciada.
2. Continuar con el Bloque 5 (separar el SRD de `localStorage` hacia memoria/IndexedDB, precaché en `public/sw.js` y fuentes `.woff2`).

## 8. Notas de seguridad y secretos
- No incluir secretos, tokens ni credenciales en este documento.
- `dm_notes.content` y `npcs.secret_notes` se cifran y descifran exclusivamente en el servidor mediante `crypto.ts`.
