/**
 * Límite de tiempo TOTAL para las operaciones de Supabase Auth en el servidor.
 *
 * Un timeout por petición no basta: `auth-js` reintenta el refresco del token
 * con espera exponencial durante hasta 30 s (`AUTO_REFRESH_TICK_DURATION_MS`)
 * ante cualquier error de red, timeout o 5xx. Vercel corta el middleware a los
 * 25 s, así que una sola llamada podía agotar el límite (504
 * MIDDLEWARE_INVOCATION_TIMEOUT). Aquí todas las peticiones de una operación
 * comparten presupuesto y, una vez agotado, se cortan también los reintentos.
 */

/** Estado con el que se corta el bucle de reintentos (`auth-js` no reintenta 408). */
const DEADLINE_STATUS = 408;

export type DeadlineFetch = {
  fetch: typeof fetch;
  /** ms restantes; el reloj arranca con la primera petición de auth. */
  remaining: () => number;
};

function deadlineResponse(): Response {
  return new Response(
    JSON.stringify({ code: 'auth_deadline_exceeded', msg: 'Supabase Auth no respondió a tiempo.' }),
    { status: DEADLINE_STATUS, headers: { 'Content-Type': 'application/json' } }
  );
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

/**
 * `fetch` con presupuesto compartido. Solo limita `/auth/v1/`: las consultas a
 * la base de datos y las subidas a Storage pasan sin cambios.
 */
export function createDeadlineFetch(budgetMs: number, baseFetch: typeof fetch = fetch): DeadlineFetch {
  let deadline: number | null = null;
  const remaining = () => (deadline === null ? budgetMs : deadline - Date.now());

  const limitedFetch: typeof fetch = async (input, init) => {
    if (!requestUrl(input).includes('/auth/v1/')) return baseFetch(input, init);

    if (deadline === null) deadline = Date.now() + budgetMs;
    const left = remaining();
    if (left <= 0) return deadlineResponse();

    try {
      return await baseFetch(input, { ...init, signal: AbortSignal.timeout(left) });
    } catch (error) {
      // Agotado el presupuesto: respuesta definitiva para que no se reintente.
      // Un fallo de red temprano se propaga y `auth-js` puede reintentarlo.
      if (remaining() <= 0) return deadlineResponse();
      throw error;
    }
  };

  return { fetch: limitedFetch, remaining };
}

/**
 * ¿El error indica que Supabase no está disponible (red, timeout, 5xx, límite
 * de peticiones, respuesta ilegible) y no que la credencial sea inválida?
 */
export function isAuthUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { name, status } = error as { name?: unknown; status?: unknown };
  if (name === 'AuthRetryableFetchError' || name === 'AuthUnknownError') return true;
  return typeof status === 'number' && (status === DEADLINE_STATUS || status === 429 || status >= 500);
}
