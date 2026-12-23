import assert from 'node:assert/strict';
import test from 'node:test';
import { checkSession } from './middlewareSession.ts';

const URL_ = 'https://proyecto.supabase.co';
const USER = { id: 'usuario-1', aud: 'authenticated' };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function session(expiresIn) {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  return {
    access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: USER.id, exp })}.c2ln`,
    refresh_token: 'refresco',
    expires_at: exp,
    expires_in: 3600,
    token_type: 'bearer',
    user: USER,
  };
}
const cookie = (expiresIn) => [
  { name: 'sb-proyecto-auth-token', value: `base64-${b64(session(expiresIn))}` },
];
const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const hang = (_url, init) =>
  new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)));

async function run(cookies, handler, budgetMs = 400) {
  let calls = 0;
  const started = Date.now();
  // AbortSignal.timeout no mantiene vivo el proceso de Node.
  const keepAlive = setTimeout(() => {}, 5000);
  const result = await checkSession({
    url: URL_,
    key: 'anon',
    cookies,
    budgetMs,
    baseFetch: (url, init) => {
      calls += 1;
      return handler(String(url), init);
    },
  });
  clearTimeout(keepAlive);
  return { result, calls, ms: Date.now() - started };
}

test('sin cookie de sesión no consulta a Supabase', async () => {
  const { result, calls } = await run([{ name: 'otra', value: 'x' }], hang);
  assert.equal(result.status, 'unauthenticated');
  assert.equal(calls, 0);
});

test('un token vigente se valida con una sola petición', async () => {
  const { result, calls } = await run(cookie(3600), async () => json(200, USER));
  assert.equal(result.status, 'authenticated');
  assert.equal(result.userId, USER.id);
  assert.equal(calls, 1);
});

test('un token caducado se refresca y devuelve las cookies nuevas', async () => {
  const { result } = await run(cookie(-60), async (url) =>
    json(200, url.includes('/token') ? { ...session(3600), refresh_token: 'nuevo' } : USER)
  );
  assert.equal(result.status, 'authenticated');
  assert.ok(result.cookies.some((c) => c.value.length > 0));
});

test('Supabase colgado: corta en el presupuesto y no concede acceso', async () => {
  for (const expiresIn of [-60, 3600]) {
    const { result, ms } = await run(cookie(expiresIn), hang);
    assert.equal(result.status, 'unavailable');
    assert.ok(ms < 1500, `tardó ${ms} ms`);
    assert.equal(result.cookies, undefined);
  }
});

test('503, 429 y errores de red son «no disponible», sin borrar la sesión', async () => {
  const failures = [
    async () => json(503, { msg: 'caído' }),
    async () => json(429, { msg: 'límite' }),
    async () => { throw new TypeError('fetch failed'); },
  ];
  for (const fail of failures) {
    const { result, ms } = await run(cookie(-60), fail);
    assert.equal(result.status, 'unavailable');
    assert.ok(ms < 1500, `tardó ${ms} ms`);
  }
});

test('refresh token rechazado: sin sesión y con las cookies borradas', async () => {
  const { result } = await run(cookie(-60), async () =>
    json(400, { code: 'refresh_token_not_found', msg: 'no' })
  );
  assert.equal(result.status, 'unauthenticated');
  assert.ok(result.cookies.some((c) => c.name.startsWith('sb-proyecto-auth-token') && c.value === ''));
});

test('una URL de Supabase inválida deniega el acceso en vez de lanzar', async () => {
  const result = await checkSession({ url: 'no-es-url', key: 'anon', cookies: cookie(3600) });
  assert.equal(result.status, 'unavailable');
});
