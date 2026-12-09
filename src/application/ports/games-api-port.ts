/** One answer from the games API: HTTP status and the parsed JSON body. */
export interface ApiReply {
  readonly status: number;
  readonly json: Record<string, unknown>;
}

/** The Recipely games API (games-api.recipely.net), as the application needs it. */
export interface GamesApiPort {
  request(method: 'GET' | 'POST' | 'PUT', path: string, body: unknown, session: string | null): Promise<ApiReply>;
}
