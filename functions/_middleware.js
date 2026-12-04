// The gate: the game page is only sent to a signed-in trial with drives left, or a valid paid token.
// Everything else (sign-up/sign-in pages, privacy, admin page, API, images) passes through.
// Unknown paths get 404.html (dist/ has one, so Pages does not fall back to serving the game).
import { readSession, resolveAccess, isAdmin } from './lib/access.js';
import { now } from './lib/util.js';

const GAME = new Set(['/', '/index', '/index.html']);

function redirect(url, path) {
  return new Response(null, { status: 302, headers: { location: new URL(path, url).toString(), 'cache-control': 'no-store' } });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (!GAME.has(url.pathname)) return next();

  const t = now(request, env);
  const session = await readSession(request, env);
  let access;
  try { access = await resolveAccess(env, session, t); }
  catch (e) {
    // Database trouble: paying learners still get in (their signed cookie is enough); others wait.
    if (session && session.k === 'paid') access = { mode: 'paid' };
    else return new Response('The trainer is busy. Please try again in a minute.', { status: 503, headers: { 'retry-after': '60', 'cache-control': 'no-store' } });
  }

  if (access.mode === 'none') return redirect(url, '/start' + (access.reason ? '?r=' + access.reason : ''));
  if (access.mode === 'trial' && access.left <= 0) return redirect(url, '/start?r=trial');
  // Test mode (?test=1) would skip drive counting, so only paid learners and the owner get it.
  if (url.searchParams.get('test') === '1' && access.mode !== 'paid' && !(await isAdmin(request, env, t))) return redirect(url, '/');

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'private, no-store');
  return out;
}
