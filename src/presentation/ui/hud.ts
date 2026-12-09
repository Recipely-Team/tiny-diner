import { t } from '@presentation/i18n';
import { CLOCK, COIN, ICON, STAR } from '@presentation/ui/icons';
import type { Ing, Recipe } from '@domain/rules';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (html !== '') e.innerHTML = html;
  return e;
};

/**
 * Everything drawn over the 3D view, in the DOM: crisp text at any pixel density, real accessibility
 * labels, and no texture uploads for changing numbers.
 *
 * - **Top bar:** day, clock, coins and the three star goals.
 * - **Bubbles:** follow 3D points every frame (orders over guests, progress rings over the grill/board,
 *   the guide arrow over the next station).
 * - **Cards:** title, day intro (the story beat), results, pause.
 */
export class Hud {
  readonly root = el('div', 'hud');
  private readonly bar = el('div', 'bar');
  private readonly dayEl = el('div', 'pill day');
  private readonly clockEl = el('div', 'pill clock');
  private readonly coinsEl = el('div', 'pill coins');
  private readonly goalEl = el('div', 'goal');
  private readonly goalFill = el('div', 'goal-fill');
  private readonly goalStars: HTMLElement[] = [];
  private readonly layer = el('div', 'layer');
  private readonly hintEl = el('div', 'hint');
  private readonly arrow = el('div', 'arrow', '▼');
  readonly pauseBtn = el('button', 'pause-btn', '<span>II</span>');
  private readonly netEl = el('div', 'net');
  /** The farm's pantry (docs/garden-spec.md): crop icon + count; an empty crop dims. */
  readonly pantryEl = el('div', 'pill pantry');
  private readonly bubbles = new Map<string, HTMLElement>();
  private card: HTMLElement | null = null;

  constructor(parent: HTMLElement) {
    this.clockEl.innerHTML = `<i>${CLOCK}</i><b>0:00</b>`;
    this.coinsEl.innerHTML = `<i>${COIN}</i><b>0</b>`;
    this.goalEl.append(this.goalFill);
    for (let i = 0; i < 3; i++) {
      const s = el('i', 'gstar', STAR(false));
      this.goalStars.push(s);
      this.goalEl.append(s);
    }
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.bar.append(this.dayEl, this.clockEl, this.coinsEl, this.goalEl, this.pauseBtn);
    this.root.append(this.layer, this.bar, this.hintEl, this.arrow, this.pantryEl);
    this.pantryEl.style.display = 'none';
    parent.append(this.root);
    this.showPlaying(false);
  }

  /** Shows the world bubbles outside a day (the garden's Plant / countdown / Harvest). */
  showBubbles(on: boolean): void {
    this.layer.style.visibility = on ? 'visible' : 'hidden';
  }

  showPlaying(on: boolean): void {
    this.bar.style.visibility = on ? 'visible' : 'hidden';
    this.layer.style.visibility = on ? 'visible' : 'hidden';
    if (!on) {
      this.hint(null);
      this.point(null);
    }
  }

  setDay(n: number): void {
    this.dayEl.textContent = t('hud.day', { n });
  }

  setClock(sec: number): void {
    const s = Math.max(0, Math.ceil(sec));
    (this.clockEl.querySelector('b') as HTMLElement).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.clockEl.classList.toggle('late', s <= 10);
  }

  setCoins(coins: number, goals: readonly number[]): void {
    (this.coinsEl.querySelector('b') as HTMLElement).textContent = String(coins);
    const top = goals[2] ?? 1;
    this.goalFill.style.width = `${Math.min(100, (coins / top) * 100)}%`;
    goals.forEach((g, i) => {
      const s = this.goalStars[i];
      if (s === undefined) return;
      s.style.left = `${(g / top) * 100}%`;
      const on = coins >= g;
      if (on && s.dataset['on'] !== '1') {
        s.dataset['on'] = '1';
        s.innerHTML = STAR(true);
        s.classList.remove('pop');
        void s.offsetWidth;
        s.classList.add('pop');
      } else if (!on) {
        s.dataset['on'] = '0';
        s.innerHTML = STAR(false);
      }
    });
  }

  /** Creates or updates a bubble at a screen point; `html` is set only when it changes. */
  bubble(id: string, x: number, y: number, html: string, cls: string): HTMLElement {
    let b = this.bubbles.get(id);
    if (b === undefined) {
      b = el('div', `bubble ${cls}`);
      b.dataset['id'] = id;
      this.layer.append(b);
      this.bubbles.set(id, b);
    }
    // The remote's highlight (app/yard-keys.ts) survives the per-frame class refresh.
    const want = b.classList.contains('kfocus') ? `bubble ${cls} kfocus` : `bubble ${cls}`;
    if (b.className !== want) b.className = want;
    if (b.dataset['html'] !== html) {
      b.dataset['html'] = html;
      b.innerHTML = html;
    }
    b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    return b;
  }

  removeBubble(id: string): void {
    this.bubbles.get(id)?.remove();
    this.bubbles.delete(id);
  }

  clearBubbles(): void {
    for (const b of this.bubbles.values()) b.remove();
    this.bubbles.clear();
  }

  orderHtml(r: Recipe, patience: number, freshCoins = 0): string {
    const icons = r.needs.map((n) => `<i class="ing">${ICON[n]}</i>`).join('');
    const p = Math.round(patience * 20) / 20;
    const color = p > 0.5 ? '#7cc96a' : p > 0.25 ? '#ffc93c' : '#e85d4a';
    const fresh = freshCoins > 0 ? `<div class="fresh">${t('order.fresh')} · +${freshCoins}</div>` : '';
    return `${fresh}<div class="oname">${t(`recipe.${r.id}`)}</div><div class="oings">${icons}</div><div class="pat"><div style="width:${p * 100}%;background:${color}"></div></div>`;
  }

  /** A team order's bubble: both dishes (a served one ticked), one patience bar, the team bonus. */
  teamHtml(dishes: readonly Recipe[], got: number, patience: number, bonus: number): string {
    const rows = dishes.map((r, i) => `<div class="tdish${(got & (1 << i)) !== 0 ? ' done' : ''}"><div class="oings">${r.needs.map((n) => `<i class="ing">${ICON[n]}</i>`).join('')}</div></div>`).join('');
    const p = Math.round(patience * 20) / 20;
    const color = p > 0.5 ? '#7cc96a' : p > 0.25 ? '#ffc93c' : '#e85d4a';
    return `<div class="team">${t('order.team')} · +${bonus}</div>${rows}<div class="pat"><div style="width:${p * 100}%;background:${color}"></div></div>`;
  }

  ringHtml(frac: number, kind: 'cook' | 'done' | 'burn' | 'chop'): string {
    const f = Math.round(Math.min(1, frac) * 24) / 24;
    const color = kind === 'done' ? '#7cc96a' : kind === 'burn' ? '#e85d4a' : kind === 'chop' ? '#8fb8d9' : '#ffc93c';
    const label = kind === 'done' ? '✓' : kind === 'burn' ? '!' : '';
    return `<div class="ring" style="background:conic-gradient(${color} ${f * 360}deg, rgba(74,46,34,.18) 0)"><span>${label}</span></div>`;
  }

  plateHtml(contents: readonly Ing[]): string {
    return contents.length === 0 ? '' : `<div class="oings small">${contents.map((n) => `<i class="ing">${ICON[n]}</i>`).join('')}</div>`;
  }

  /** Floating "+12" text. */
  float(x: number, y: number, text: string, cls = ''): void {
    const f = el('div', `float ${cls}`, text);
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    this.root.append(f);
    setTimeout(() => f.remove(), 1200);
  }

  /** Shows the pantry chip with these counts (null hides it); `bump` pops it after a harvest. */
  pantry(counts: Readonly<Record<string, number>> | null, icons: Readonly<Record<string, string>>, bump = false): void {
    if (counts === null) {
      this.pantryEl.style.display = 'none';
      return;
    }
    const html = Object.entries(icons).map(([c, icon]) => `<span class="pc ${(counts[c] ?? 0) > 0 ? '' : 'none'}"><i>${icon}</i><b>${counts[c] ?? 0}</b></span>`).join('');
    if (this.pantryEl.dataset['html'] !== html) {
      this.pantryEl.dataset['html'] = html;
      this.pantryEl.innerHTML = html;
    }
    this.pantryEl.style.display = 'flex';
    if (bump) {
      this.pantryEl.classList.remove('bump');
      void this.pantryEl.offsetWidth;
      this.pantryEl.classList.add('bump');
    }
  }

  /** A connection notice at the top ("Reconnecting…"); null hides it. */
  net(text: string | null): void {
    if (this.netEl.parentElement === null) this.root.append(this.netEl);
    this.netEl.style.display = text === null ? 'none' : 'block';
    if (text !== null) this.netEl.textContent = text;
  }

  hint(text: string | null): void {
    this.hintEl.style.display = text === null ? 'none' : 'block';
    if (text !== null && this.hintEl.textContent !== text) this.hintEl.textContent = text;
  }

  /** A shower of confetti over the whole screen for a moment (a won day). */
  confetti(): void {
    const colors = ['#ff7a45', '#ffc93c', '#3fbf62', '#3d9bff', '#ff8fab', '#b26bff'];
    for (let i = 0; i < 46; i++) {
      const bit = el('i', 'confetti');
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = colors[i % colors.length] ?? '#ffc93c';
      bit.style.animationDelay = `${Math.random() * 0.7}s`;
      bit.style.animationDuration = `${1.8 + Math.random() * 1.2}s`;
      bit.style.setProperty('--spin', `${Math.round(Math.random() * 720 - 360)}deg`);
      this.root.append(bit);
      setTimeout(() => bit.remove(), 3400);
    }
  }

  point(p: { x: number; y: number } | null): void {
    this.arrow.style.display = p === null ? 'none' : 'block';
    if (p !== null) this.arrow.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  }

  /** Shows a centred card; returns it so callers can wire buttons. */
  showCard(html: string, variant?: string): HTMLElement {
    this.hideCard();
    const wrap = el('div', 'card-wrap');
    const card = el('div', variant === undefined ? 'card' : `card ${variant}`, html);
    wrap.append(card);
    this.root.append(wrap);
    this.card = wrap;
    return card;
  }

  hideCard(): void {
    this.card?.remove();
    this.card = null;
  }
}

export const starsRow = (n: number): string => `<div class="stars">${[0, 1, 2].map((i) => `<i class="bigstar ${i < n ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.2}s">${STAR(i < n)}</i>`).join('')}</div>`;
