/**
 * The player's Recipely chef outfit, in Tiny Diner's colours. Values are copied from the Recipely
 * app's palette (src/presentation/base/theme/colors/palette/chef-colors.ts) so the chef looks the
 * same in the app and in the game. Unknown ids fall back to the default chef.
 */
export interface ChefLook {
  readonly aura?: string;
  readonly hat?: string;
  readonly top?: string;
  readonly apron?: string;
}

export const AURA: Readonly<Record<string, number>> = {
  sky: 0x9ed3ff, peach: 0xffc7a6, mint: 0xa9ebcb, lilac: 0xcdb8ff, butter: 0xffe49a, rose: 0xffb8cb, coral: 0xff9e8a, cobalt: 0x6f9bff,
};
export const TOP: Readonly<Record<string, number>> = { jacket: 0xffffff, stripe: 0x2f4ba8, blazer: 0x2f5bd6, polo: 0x1fa97a };
export const APRON: Readonly<Record<string, number>> = { bib: 0xfff3e4, denim: 0x4c72d6, terracotta: 0xd9694a, forest: 0x2f7d5b, plum: 0x7a4a9e, sunny: 0xf2b233 };
export const HAT: Readonly<Record<string, number>> = { toque: 0xffffff, beret: 0x2448b8, bandana: 0xe4572e, cap: 0x1d2b4f, crown: 0xffc94a, party: 0xff7aa2 };

const ID = /^[a-z]{2,16}$/;

/** Reads a look from untrusted data (the Recipely launch message, a co-op peer). */
export const readLook = (v: unknown): ChefLook => {
  if (typeof v !== 'object' || v === null) return {};
  const o = v as Record<string, unknown>;
  const pick = (k: string): string | undefined => (typeof o[k] === 'string' && ID.test(o[k] as string) ? (o[k] as string) : undefined);
  const look: { aura?: string; hat?: string; top?: string; apron?: string } = {};
  for (const k of ['aura', 'hat', 'top', 'apron'] as const) {
    const id = pick(k);
    if (id !== undefined) look[k] = id;
  }
  return look;
};
