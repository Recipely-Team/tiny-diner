import { Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import { SAYS, type Say } from '@domain/coop';
import { hud, toScreen } from '@presentation/app/stage';
import { S } from '@presentation/app/state';
import { SPEECH } from '@presentation/ui/icons';

/**
 * Quick pings in co-op (ROADMAP §7.2 R5).
 * @remarks
 * - **Fixed phrases only** ("Need help!", "On it!", "Thanks!", "Nice!"): no free chat, so it is
 *   family-safe and reads in every player's own language.
 * - **Shown over the speaker's chef** for everyone, the sender included, so a ping is felt in the kitchen.
 * - **A short cooldown** keeps a row of taps from spamming the room (and its message budget).
 */
const COOLDOWN_MS = 1500;
const BUBBLE_HEIGHT = 3.1;
let lastAt = 0;

const btn = document.createElement('button');
btn.className = 'say-btn';
btn.innerHTML = SPEECH;
const menu = document.createElement('div');
menu.className = 'say-menu';
menu.hidden = true;

/** A ping over the chef of the player in `seat` (or mid-screen if that chef is not on screen). */
export const showSaid = (seat: number, what: Say): void => {
  const cook = S.diner?.cooks[Math.max(0, S.cookSeats.indexOf(seat))];
  const name = S.roster.find((p) => p.seat === seat)?.name ?? '';
  const at = cook === undefined ? { x: window.innerWidth / 2, y: window.innerHeight * 0.35 } : toScreen(cook.chef.root.position.clone().setY(BUBBLE_HEIGHT));
  hud.float(at.x, at.y, `${name}: ${tx(`say.${what}`)}`, 'say');
};

const send = (what: Say): void => {
  const coop = S.coop;
  menu.hidden = true;
  if (coop === null || Date.now() - lastAt < COOLDOWN_MS) return;
  lastAt = Date.now();
  Sfx.click();
  coop.say(what);
  showSaid(coop.seat, what);
};

btn.addEventListener('click', () => {
  Sfx.click();
  menu.innerHTML = SAYS.map((w) => `<button data-say="${w}">${tx(`say.${w}`)}</button>`).join('');
  menu.querySelectorAll<HTMLButtonElement>('[data-say]').forEach((b) => b.addEventListener('click', () => send(b.dataset['say'] as Say)));
  menu.hidden = !menu.hidden;
});
hud.root.append(btn, menu);

/** Shows the ping button while a co-op day is on screen. */
export const showQuickSay = (on: boolean): void => {
  btn.style.display = on && S.coop !== null ? '' : 'none';
  btn.setAttribute('aria-label', tx('say.label'));
  if (!on) menu.hidden = true;
};
showQuickSay(false);
