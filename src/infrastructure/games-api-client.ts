import type { ApiReply, GamesApiPort } from '@application/ports/games-api-port';

/** The games API over HTTPS (`fetch`, keepalive so a save survives the page closing). */
export class GamesApiClient implements GamesApiPort {
  constructor(private readonly base: string) {}

  async request(method: 'GET' | 'POST' | 'PUT', path: string, body: unknown, session: string | null): Promise<ApiReply> {
    const r = await fetch(this.base + path, {
      method,
      keepalive: true,
      headers: { 'content-type': 'application/json', ...(session !== null ? { authorization: `Bearer ${session}` } : {}) },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
    return { status: r.status, json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  }
}
