/** POST /api/auth/logout: revoca la sesión en Supabase y limpia las cookies. */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSessionCookie } from '@/lib/supabase/middlewareSession';

export const runtime = 'nodejs';

export async function POST() {
  const supabase = createSupabaseServerClient();
  try {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) console.error(`[auth/logout] No se revocó la sesión remota: ${error.name} (${error.status})`);
  } catch (error) {
    console.error('[auth/logout] Fallo inesperado:', error instanceof Error ? error.name : 'desconocido');
  }

  // Aunque falle la revocación remota, se limpian las cookies locales. Hay que
  // incluir las de Supabase: `signOut()` las conserva si no hay conexión.
  const sessionCookies = cookies().getAll().map((c) => c.name).filter(isSessionCookie);

  const res = NextResponse.json({ ok: true });
  for (const name of [...sessionCookies, 'dm-companion-session', 'dm-companion-refresh', 'dm-companion-auth']) {
    res.cookies.set(name, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
  }
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
