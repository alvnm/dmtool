/**
 * Middleware global de seguridad:
 *  1. Fuerza HTTPS (HSTS ya lo añade next.config.js en producción).
 *  2. Añade cabeceras de seguridad a toda respuesta (defensa en profundidad).
 *  3. Refresca la sesión Supabase y bloquea el acceso sin sesión. Si Supabase
 *     no responde devuelve 503 en pocos segundos: nunca concede acceso.
 *  4. Limita los intentos de login por IP en /api/auth/login.
 *  5. Rechaza cuerpos multipart salvo en rutas permitidas y limita su tamaño.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { consume, loginPolicy } from '@/lib/security/rateLimit';
import { checkSession } from '@/lib/supabase/middlewareSession';

const isProd = process.env.NODE_ENV === 'production';

// Rutas accesibles sin sesión.
const PUBLIC_PATHS = [
  '/login',
  '/favicon.ico',
  '/manifest.webmanifest',
  '/sw.js',
  '/robots.txt',
  '/sitemap.xml',
  // Vista de combate en vivo para jugadores: sin sesión (llegan por un
  // enlace compartido con token de canal Realtime en la query string).
  '/combat',
];
const PUBLIC_API = ['/api/auth/login', '/api/health', '/api/compendium'];
// Única ruta que admite subida de archivos (con lista blanca en /api/uploads).
const UPLOAD_ROUTES = ['/api/uploads'];

function clientIp(req: NextRequest): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return 'unknown';
}

function isPublic(pathname: string): boolean {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth/') ||
    // Imágenes de vista previa (Open Graph / Twitter) y PWA: sin sesión,
    // las piden Discord, WhatsApp o el instalador de la app.
    pathname.startsWith('/opengraph-image') ||
    pathname.startsWith('/twitter-image') ||
    PUBLIC_API.includes(pathname)
  );
}

function securityHeaders(res: NextResponse) {
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  res.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (isProd) {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  res.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  return res;
}

/** Supabase no responde: se deniega el acceso sin tocar la sesión del usuario. */
function authUnavailable(pathname: string): NextResponse {
  const headers = { 'Retry-After': '10', 'Cache-Control': 'no-store' };
  if (pathname.startsWith('/api')) {
    return NextResponse.json(
      { error: 'El servicio de autenticación no responde. Inténtalo de nuevo en unos segundos.' },
      { status: 503, headers }
    );
  }
  return new NextResponse(
    `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Servicio no disponible | DM Companion</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d12;color:#e2e8f0;font-family:system-ui,sans-serif}main{max-width:26rem;padding:2rem;text-align:center}a{color:#fbbf24}</style>
</head><body><main><h1>No podemos verificar tu sesión</h1>
<p>El servicio de autenticación no responde. Tu sesión y tus datos locales siguen intactos.</p>
<p><a href="">Reintentar</a></p></main></body></html>`,
    { status: 503, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // --- 1. Fuerza HTTPS ---------------------------------------------------
  // Solo con FORCE_HTTPS=1 explícito. Next.js inyecta `x-forwarded-proto:
  // http` en conexiones directas (base-server.js `??=`), por lo que comprobar
  // solo esa cabecera rompía `next start` en local con bucles 308→https.
  // En Vercel/NGINX/ALB el plano de entrada ya redirige HTTP→HTTPS antes de
  // llegar aquí; esta cabecera es solo una capa extra para despliegues que
  // sirvan la app tras un proxy sin su propia redirección.
  const forceHttps = process.env.FORCE_HTTPS === '1';
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (isProd && forceHttps && forwardedProto === 'http') {
    const url = req.nextUrl.clone();
    url.protocol = 'https:';
    return securityHeaders(NextResponse.redirect(url, 308));
  }

  // --- 5. Cuerpos de solicitud -------------------------------------------
  const contentType = req.headers.get('content-type') ?? '';
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const isMultipart = contentType.startsWith('multipart/form-data');
    if (isMultipart && !UPLOAD_ROUTES.some((r) => pathname.startsWith(r))) {
      return securityHeaders(
        NextResponse.json({ error: 'Cargas de archivo no permitidas en esta ruta.' }, { status: 415 })
      );
    }
    const declared = Number(req.headers.get('content-length') ?? '0');
    const maxBody = isMultipart || pathname === '/api/campaign' ? 1_000_000 : 100_000;
    if (Number.isFinite(declared) && declared > maxBody) {
      return securityHeaders(
        NextResponse.json({ error: 'Cuerpo de la solicitud demasiado grande.' }, { status: 413 })
      );
    }
  }

  // --- 4. Rate limit de autenticación (login y registro) ------------------
  const authPost =
    req.method === 'POST' && (pathname === '/api/auth/login' || pathname === '/api/auth/signup');
  if (authPost) {
    const policy = loginPolicy();
    const ip = clientIp(req);
    // Bucket separado por ruta: los registros no consumen los intentos de login.
    const bucket = pathname === '/api/auth/signup' ? 'signup' : 'login';
    const result = consume(`${bucket}:${ip}`, policy);
    if (!result.allowed) {
      return securityHeaders(
        NextResponse.json(
          { error: 'Demasiados intentos. Inténtalo más tarde.' },
          {
            status: 429,
            headers: {
              'Retry-After': String(result.retryAfter),
              'X-RateLimit-Limit': String(policy.limit),
              'X-RateLimit-Remaining': '0',
            },
          }
        )
      );
    }
  }

  // --- 2/3. Sesión y acceso -----------------------------------------------
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const configured = Boolean(
    supabaseUrl &&
      supabaseKey &&
      supabaseUrl !== 'https://placeholder-project.supabase.co' &&
      supabaseKey !== 'placeholder-anon-key'
  );

  if (!configured || isPublic(pathname)) {
    return securityHeaders(NextResponse.next());
  }

  const session = await checkSession({
    url: supabaseUrl!,
    key: supabaseKey!,
    cookies: req.cookies.getAll(),
  });

  if (session.status === 'unavailable') {
    console.error(`[middleware] Supabase Auth no disponible: ${session.reason}`);
    return securityHeaders(authUnavailable(pathname));
  }

  // Propaga las cookies renovadas (o borradas) a la respuesta, endureciendo
  // siempre sus atributos.
  const applyCookies = (res: NextResponse) => {
    session.cookies.forEach(({ name, value, options }) =>
      res.cookies.set(name, value, {
        ...options,
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/',
      })
    );
    return res;
  };

  if (session.status !== 'authenticated') {
    if (pathname.startsWith('/api')) {
      return securityHeaders(
        applyCookies(NextResponse.json({ error: 'No autenticado.' }, { status: 401 }))
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return securityHeaders(applyCookies(NextResponse.redirect(url)));
  }

  // La petición también las recibe: la ruta no debe refrescar otra vez.
  session.cookies.forEach(({ name, value }) => req.cookies.set(name, value));
  const response = applyCookies(NextResponse.next({ request: { headers: req.headers } }));

  // Cabecera con el usuario verificado (para las rutas de API).
  response.headers.set('x-authenticated-user', session.userId);
  return securityHeaders(response);
}

export const config = {
  // Excluye los archivos estáticos de `public/` y los de Next: no necesitan
  // sesión y sus cabeceras de seguridad las pone next.config.js. Las rutas
  // /api pasan siempre por aquí, aunque su URL termine en una extensión.
  matcher: [
    '/((?!_next/static|_next/image|(?!api/).*\\.(?:js|mjs|css|map|wasm|pdf|woff|woff2|ttf|otf|svg|png|jpg|jpeg|gif|webp|avif|ico|webmanifest|txt|xml)$).*)',
  ],
};
