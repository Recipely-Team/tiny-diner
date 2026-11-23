import { isCode, makeCode } from './protocol';
export { DinerRoom } from './room';

interface Env {
  ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGIN: string;
}

const cors = (env: Env, req: Request): Record<string, string> => {
  const origin = req.headers.get('origin') ?? '';
  // ALLOWED_ORIGIN is a comma-separated list: the recipely.net address and the old pages.dev one.
  const ok = env.ALLOWED_ORIGIN.split(',').includes(origin) || origin.startsWith('http://localhost:');
  return ok ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', vary: 'origin' } : {};
};

/**
 * Tiny Diner co-op rooms.
 *
 *   POST /rooms               → { code } (a new room; the creator joins it as host)
 *   GET  /rooms/:code/ws      → WebSocket into that room (`?name=`)
 *
 * Browsers from other origins are refused on both routes.
 */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const origin = req.headers.get('origin');
    if (origin !== null && h['access-control-allow-origin'] === undefined) return new Response('forbidden', { status: 403 });

    if (req.method === 'POST' && url.pathname === '/rooms') {
      const code = makeCode((): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32);
      await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(`https://room/${code}/create`, { method: 'POST' });
      return Response.json({ code }, { headers: { ...h, 'cache-control': 'no-store' } });
    }
    const m = /^\/rooms\/([A-Z]{4})\/ws$/.exec(url.pathname);
    if (m !== null && isCode(m[1] as string)) {
      return env.ROOMS.get(env.ROOMS.idFromName(m[1] as string)).fetch(req);
    }
    return new Response('not found', { status: 404, headers: h });
  },
};
