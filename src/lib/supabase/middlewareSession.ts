/**
 * Verificación de la sesión de Supabase para el middleware, con tiempo acotado.
 *
 * Distingue tres resultados. Solo `authenticated` concede acceso: un fallo de
 * Supabase es `unavailable`, nunca un usuario válido.
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createDeadlineFetch, isAuthUnavailable } from './authDeadline';

/** Muy por debajo de los 25 s que Vercel concede al middleware. */
export const MIDDLEWARE_AUTH_BUDGET_MS = 5000;

export type CookieToSet = { name: string; value: string; options?: CookieOptions };

export type SessionCheck =
  | { status: 'authenticated'; userId: string; cookies: CookieToSet[] }
  | { status: 'unauthenticated'; cookies: CookieToSet[] }
  | { status: 'unavailable'; reason: string };

/** Cookies de sesión de `@supabase/ssr`, troceadas (`.0`, `.1`…) o no. */
const SESSION_COOKIE = /^sb-.+-auth-token(?:\.\d+)?$/;

export const isSessionCookie = (name: string): boolean => SESSION_COOKIE.test(name);

function describe(error: unknown): string {
  // Solo nombre y estado: el mensaje podría arrastrar datos de la petición.
  const { name, status } = (error ?? {}) as { name?: unknown; status?: unknown };
  return `${String(name ?? 'Error')}${status === undefined ? '' : ` (${String(status)})`}`;
}

export async function checkSession({
  url,
  key,
  cookies,
  budgetMs = MIDDLEWARE_AUTH_BUDGET_MS,
  baseFetch,
}: {
  url: string;
  key: string;
  cookies: { name: string; value: string }[];
  budgetMs?: number;
  baseFetch?: typeof fetch;
}): Promise<SessionCheck> {
  // Sin cookie de sesión no hay nada que verificar: ni una petición a Supabase.
  if (!cookies.some((c) => isSessionCookie(c.name))) {
    return { status: 'unauthenticated', cookies: [] };
  }

  const pending = new Map<string, CookieToSet>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const supabase = createServerClient(url, key, {
      global: { fetch: createDeadlineFetch(budgetMs, baseFetch).fetch },
      cookies: {
        getAll: () => cookies,
        // Se acumulan y solo se devuelven si Supabase respondió: `auth-js`
        // borra la sesión al fallar el refresco y una caída temporal no debe
        // desconectar al usuario.
        setAll: (toSet: CookieToSet[]) => toSet.forEach((c) => pending.set(c.name, c)),
      },
    });

    // La carrera cubre las esperas entre reintentos, que no pasan por `fetch`.
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), budgetMs);
    });
    // `getUser()` ya refresca un token caducado y lo valida en el servidor;
    // llamar antes a `getSession()` solo duplicaba el trabajo.
    const result = await Promise.race([supabase.auth.getUser(), timeout]);

    if (result === 'timeout') {
      return { status: 'unavailable', reason: `sin respuesta en ${budgetMs} ms` };
    }
    if (isAuthUnavailable(result.error)) {
      return { status: 'unavailable', reason: describe(result.error) };
    }

    const renewed = Array.from(pending.values());
    const userId = result.error ? null : result.data.user?.id;
    return userId
      ? { status: 'authenticated', userId, cookies: renewed }
      : { status: 'unauthenticated', cookies: renewed };
  } catch (error) {
    return { status: 'unavailable', reason: describe(error) };
  } finally {
    clearTimeout(timer);
  }
}
