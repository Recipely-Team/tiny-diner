import type { Ing } from '../game/rules';

/** Small flat SVG icons for order bubbles (crisp at any size, no emoji differences between phones). */
const svg = (body: string): string => `<svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
const INK = '#4a2e22';

export const ICON: Record<Ing, string> = {
  bun: svg(`<path d="M5 24c0-9 7-15 15-15s15 6 15 15z" fill="#dc8f45" stroke="${INK}" stroke-width="2.4"/><rect x="5" y="25" width="30" height="7" rx="3.5" fill="#e8a55a" stroke="${INK}" stroke-width="2.4"/><circle cx="15" cy="16" r="1.4" fill="#fff6e0"/><circle cx="22" cy="14" r="1.4" fill="#fff6e0"/><circle cx="26" cy="19" r="1.4" fill="#fff6e0"/>`),
  patty: svg(`<rect x="5" y="14" width="30" height="12" rx="6" fill="#7a4a2a" stroke="${INK}" stroke-width="2.4"/><path d="M11 19h6M21 21h7" stroke="#5a3420" stroke-width="2" stroke-linecap="round"/>`),
  cheese: svg(`<path d="M6 28 L20 9 L34 28 Z" fill="#ffc93c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="18" cy="22" r="2.2" fill="#e8a91e"/><circle cx="25" cy="24" r="1.6" fill="#e8a91e"/>`),
  lettuce: svg(`<path d="M6 22c3-8 7-3 9-9 3 5 6-2 9 3 3-4 7 2 10 6-2 8-26 8-28 0z" fill="#7cc96a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 15v12" stroke="#b8ea8e" stroke-width="2"/>`),
  tomato: svg(`<circle cx="20" cy="21" r="12" fill="#e85d4a" stroke="${INK}" stroke-width="2.4"/><circle cx="20" cy="21" r="6.5" fill="#ff8a76"/><circle cx="17" cy="19" r="1.3" fill="#ffe0a8"/><circle cx="23" cy="20" r="1.3" fill="#ffe0a8"/><circle cx="20" cy="24" r="1.3" fill="#ffe0a8"/>`),
};

export const COIN = svg(`<circle cx="20" cy="20" r="14" fill="#ffc93c" stroke="${INK}" stroke-width="2.6"/><circle cx="20" cy="20" r="8.5" fill="none" stroke="#e8a91e" stroke-width="2.4"/>`);
export const STAR = (on: boolean): string => svg(`<path d="M20 4l4.8 10 11 1.4-8 7.6 2 10.8L20 28.6 10.2 33.8l2-10.8-8-7.6 11-1.4z" fill="${on ? '#ffc93c' : '#e9dccb'}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`);
export const CLOCK = svg(`<circle cx="20" cy="20" r="14" fill="#fff6ea" stroke="${INK}" stroke-width="2.6"/><path d="M20 11v9l6 4" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`);
