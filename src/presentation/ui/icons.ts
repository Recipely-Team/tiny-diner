import type { Crop, Ing, Recipe } from '@domain/rules';

/** Small flat SVG icons for order bubbles (crisp at any size, no emoji differences between phones). */
const svg = (body: string): string => `<svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
const INK = '#4a2e22';

export const ICON: Record<Ing, string> = {
  bun: svg(`<path d="M5 24c0-9 7-15 15-15s15 6 15 15z" fill="#dc8f45" stroke="${INK}" stroke-width="2.4"/><rect x="5" y="25" width="30" height="7" rx="3.5" fill="#e8a55a" stroke="${INK}" stroke-width="2.4"/><circle cx="15" cy="16" r="1.4" fill="#fff6e0"/><circle cx="22" cy="14" r="1.4" fill="#fff6e0"/><circle cx="26" cy="19" r="1.4" fill="#fff6e0"/>`),
  patty: svg(`<rect x="5" y="14" width="30" height="12" rx="6" fill="#7a4a2a" stroke="${INK}" stroke-width="2.4"/><path d="M11 19h6M21 21h7" stroke="#5a3420" stroke-width="2" stroke-linecap="round"/>`),
  cheese: svg(`<path d="M6 28 L20 9 L34 28 Z" fill="#ffc93c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="18" cy="22" r="2.2" fill="#e8a91e"/><circle cx="25" cy="24" r="1.6" fill="#e8a91e"/>`),
  lettuce: svg(`<path d="M6 22c3-8 7-3 9-9 3 5 6-2 9 3 3-4 7 2 10 6-2 8-26 8-28 0z" fill="#7cc96a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 15v12" stroke="#b8ea8e" stroke-width="2"/>`),
  tomato: svg(`<circle cx="20" cy="21" r="12" fill="#e85d4a" stroke="${INK}" stroke-width="2.4"/><circle cx="20" cy="21" r="6.5" fill="#ff8a76"/><circle cx="17" cy="19" r="1.3" fill="#ffe0a8"/><circle cx="23" cy="20" r="1.3" fill="#ffe0a8"/><circle cx="20" cy="24" r="1.3" fill="#ffe0a8"/>`),
  dough: svg(`<ellipse cx="20" cy="24" rx="14" ry="9" fill="#f3ddb0" stroke="${INK}" stroke-width="2.4"/><path d="M12 22c3-3 6-3 9-1" stroke="#e0c08a" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="25" cy="21" r="1.4" fill="#e0c08a"/>`),
  sauce: svg(`<path d="M8 17h24l-3 15H11z" fill="#e9e2d6" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="20" cy="17" rx="12" ry="4" fill="#d9412b" stroke="${INK}" stroke-width="2.4"/><path d="M27 6l-5 11" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`),
  mushroom: svg(`<path d="M6 20c0-8 6-13 14-13s14 5 14 13z" fill="#c9956b" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 20h10l-1 12h-8z" fill="#f3e6cf" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="14" cy="14" r="1.8" fill="#f3e6cf"/><circle cx="24" cy="12" r="1.5" fill="#f3e6cf"/>`),
  pepper: svg(`<path d="M20 10c-8 0-12 6-11 13 1 7 5 11 11 11s10-4 11-11c1-7-3-13-11-13z" fill="#e0402e" stroke="${INK}" stroke-width="2.4"/><path d="M20 10c0-3 2-5 5-5" stroke="#4f9a3a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M15 16c-2 4-2 9 0 13" stroke="#ff8a76" stroke-width="2" fill="none" stroke-linecap="round"/>`),
};

export const COIN = svg(`<circle cx="20" cy="20" r="14" fill="#ffc93c" stroke="${INK}" stroke-width="2.6"/><circle cx="20" cy="20" r="8.5" fill="none" stroke="#e8a91e" stroke-width="2.4"/>`);
export const STAR = (on: boolean): string => svg(`<path d="M20 4l4.8 10 11 1.4-8 7.6 2 10.8L20 28.6 10.2 33.8l2-10.8-8-7.6 11-1.4z" fill="${on ? '#ffc93c' : '#e9dccb'}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`);
export const CLOCK = svg(`<circle cx="20" cy="20" r="14" fill="#fff6ea" stroke="${INK}" stroke-width="2.6"/><path d="M20 11v9l6 4" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`);

/** Garden crops (docs/garden-spec.md): lettuce and tomato reuse the ingredient icons; wheat is its own. */
export const CROP_ICON: Readonly<Record<Crop, string>> = {
  lettuce: ICON.lettuce,
  tomato: ICON.tomato,
  wheat: svg(`<path d="M20 36V10" stroke="#c9a03f" stroke-width="2.4" stroke-linecap="round"/><g fill="#ffd86e" stroke="${INK}" stroke-width="2"><ellipse cx="20" cy="9" rx="3.2" ry="5"/><ellipse cx="14.5" cy="15" rx="3" ry="4.6" transform="rotate(-30 14.5 15)"/><ellipse cx="25.5" cy="15" rx="3" ry="4.6" transform="rotate(30 25.5 15)"/><ellipse cx="14.5" cy="23" rx="3" ry="4.6" transform="rotate(-30 14.5 23)"/><ellipse cx="25.5" cy="23" rx="3" ry="4.6" transform="rotate(30 25.5 23)"/></g>`),
  strawberry: svg(`<path d="M20 35c-7-4-11-10-11-16 0-4 3-6 6-6 2 0 4 1 5 2 1-1 3-2 5-2 3 0 6 2 6 6 0 6-4 12-11 16z" fill="#ff4f6d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M13 12l4 2 3-5 3 5 4-2-2 4h-10z" fill="#4f9a3a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><g fill="#ffe8a3"><circle cx="16" cy="21" r="1.2"/><circle cx="23" cy="20" r="1.2"/><circle cx="19" cy="27" r="1.2"/><circle cx="25" cy="26" r="1.2"/></g>`),
  pumpkin: svg(`<path d="M20 11c2-4 5-5 7-4" stroke="#4f9a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="20" cy="23" rx="14" ry="11" fill="#ff9a3c" stroke="${INK}" stroke-width="2.6"/><path d="M20 12v22M13 13c-3 4-3 16 0 20M27 13c3 4 3 16 0 20" stroke="${INK}" stroke-width="1.8" fill="none" opacity=".55"/>`),
};

/** Title-menu tiles: play together, garden, cookbook, upgrades. */
export const MENU_ICON: Readonly<Record<'together' | 'garden' | 'book' | 'shop' | 'train', string>> = {
  train: svg(`<rect x="6" y="16" width="22" height="12" rx="3" fill="#e0534a" stroke="${INK}" stroke-width="2.4"/><rect x="20" y="9" width="10" height="19" rx="2" fill="#e0534a" stroke="${INK}" stroke-width="2.4"/><rect x="9" y="8" width="5" height="8" fill="#3d3a44" stroke="${INK}" stroke-width="2"/><circle cx="11" cy="5" r="2.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/><rect x="22.5" y="12" width="5" height="5" fill="#ffd98a"/><circle cx="11" cy="31" r="4" fill="#3d3a44" stroke="${INK}" stroke-width="2.2"/><circle cx="24" cy="31" r="4" fill="#3d3a44" stroke="${INK}" stroke-width="2.2"/><path d="M2 30l4-6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`),
  together: svg(`<circle cx="14" cy="15" r="6" fill="#ffe2c9" stroke="${INK}" stroke-width="2.4"/><circle cx="27" cy="15" r="6" fill="#ffe2c9" stroke="${INK}" stroke-width="2.4"/><path d="M4 33c0-6 4.5-10 10-10s10 4 10 10zM17 33c0-6 4.5-10 10-10s10 4 10 10z" fill="#6fc25c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`),
  garden: svg(`<path d="M20 34V18" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M20 20c-2-7-8-9-13-8 0 6 5 10 13 8zM20 17c2-7 8-10 13-9 0 6-5 11-13 9z" fill="#7cc96a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><rect x="9" y="30" width="22" height="6" rx="3" fill="#b9814f" stroke="${INK}" stroke-width="2.4"/>`),
  book: svg(`<path d="M6 9h11c2 0 3 1 3 3v22c0-2-1-3-3-3H6zM34 9H23c-2 0-3 1-3 3v22c0-2 1-3 3-3h11z" fill="#fff6ea" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M10 15h6M10 20h6M24 15h6M24 20h6" stroke="#e8743b" stroke-width="2.2" stroke-linecap="round"/>`),
  shop: svg(`<path d="M7 17h26l-2 16H9z" fill="#6f9fd1" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 17v-3a6 6 0 0 1 12 0v3" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M20 21v8M16 25l4-4 4 4" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`),
};

/** The co-op quick-ping button: a speech bubble. */
export const SPEECH = svg(`<path d="M8 9h24a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H19l-7 6v-6H8a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="13" cy="19" r="2" fill="${INK}"/><circle cx="20" cy="19" r="2" fill="${INK}"/><circle cx="27" cy="19" r="2" fill="${INK}"/>`);

/** The oven's flame: an oven recipe is baked whole before it is served. */
export const FLAME = svg(`<path d="M20 4c2 7 10 11 10 20a10 10 0 0 1-20 0c0-5 3-8 5-10 0 4 2 6 4 6-1-6 0-11 1-16z" fill="#ff8a3c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 22c2 2 4 4 4 7a4 4 0 0 1-8 0c0-2 2-4 4-7z" fill="#ffd86e"/>`);

/** A dish's ingredient icons, with the flame last when it goes through the oven. */
export const dishIcons = (r: Recipe): string => `${r.needs.map((n) => `<i class="ing">${ICON[n]}</i>`).join('')}${r.oven === true ? `<i class="ing">${FLAME}</i>` : ''}`;
