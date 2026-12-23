# Acta: 504 del middleware con Supabase sin respuesta

- **Fecha:** 2026-12-22
- **Objetivo:** Eliminar el `504 MIDDLEWARE_INVOCATION_TIMEOUT` en `/` y `/pdf.worker.min.js`.
- **Participantes:** Revisión individual estructurada (agente único)
- **Estado:** Aprobado

## 1. Contexto y problema
- El timeout de 4 s se aplicaba a cada petición, pero `auth-js` reintenta el refresco del token durante hasta 30 s ante errores de red, timeouts y 5xx. Medido con Supabase colgado y sesión caducada: `getSession()` tardaba 30,3 s con 6 peticiones; Vercel corta a los 25 s.
- El matcher no excluía `.js`, así que el worker PDF pasaba por la autenticación. El service worker pide `/` y `/pdf.worker.min.js` al instalarse.

## 2. Decisiones y justificación técnica
- **Presupuesto total de 5 s en el middleware y 8 s en rutas de API** (`authDeadline.ts`), compartido entre reintentos.
- **Supabase caído responde 503, no redirección a `/login`.** Nunca concede acceso y conserva las cookies de sesión.
- **Solo `getUser()`**: ya refresca y valida. Sin cookie de sesión no se consulta a Supabase. Se retira la cookie `dm-companion-refresh`, que solo servía para decidir cuándo llamar a `getSession()`.
- **El matcher excluye estáticos por extensión, salvo bajo `/api/`.** Las rutas de API pasan siempre por el middleware.
- **`middleware.ts` se mantiene**: `proxy.ts` es de Next.js 16 y el proyecto usa 14.2.35.
- **Node 22 o superior**: lo exige `@supabase/supabase-js` 2.117.3.

## 3. Archivos y módulos afectados
- `src/middleware.ts`, `src/lib/supabase/{authDeadline,middlewareSession,server}.ts`, `src/app/api/auth/*`, `public/sw.js`, `package.json`, `package-lock.json`, `README.md`.

## 4. Pruebas y verificación
- [x] `npm test`: 58/58. `npm run typecheck`, `npm run lint` (3 avisos previos) y `npm run build`: salida 0.
- [x] Build de producción contra un Supabase simulado (correcto, colgado, 503 y sesión revocada).
- [ ] Prueba en Vercel con el Supabase real: pendiente.

## 5. Problemas o dependencias pendientes
- El rate limit sigue en memoria, por instancia. Para un límite global hace falta un almacén compartido.
