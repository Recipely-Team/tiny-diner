import { Progress, Rooms, Sfx } from '@root/composition';
import * as THREE from 'three';
import { t as tx } from '@presentation/i18n';
import { DAYS, type DayConfig } from '@domain/rules';
import { dayFor } from '@domain/places';
import { dressCooks } from '@presentation/app/chefs';
import { placeDecor } from '@presentation/app/farm';
import { hud, toScreen } from '@presentation/app/stage';
import { S, esc, myName } from '@presentation/app/state';
import { startDay } from '@presentation/screens/day';
import { showQuickSay, showSaid } from '@presentation/game/quick-say';
import { leaveWorld, showTitle } from '@presentation/screens/title';
import { clearFriends, friendPos, syncFriends } from '@presentation/app/town-friends';

/**
 * Play together (docs/research/multiplayer.md): open a room — the host's own farm — or join one
 * with its code; the lobby; what happens when the room ends.
 */
export const leaveCoop = (): void => {
  const c = S.coop;
  S.coop = null;
  S.roster = [];
  S.cookSeats = [0];
  c?.leave();
  S.netStall = false;
  hud.net(null);
  S.hostName = null;
  clearFriends();
  if (S.visitingDecor !== null) {
    S.visitingDecor = null;
    placeDecor();
  }
};

/** The game's public address: an invite opens it in any browser, inside the Recipely app or not. */
const INVITE_BASE = 'https://tiny-diner.recipely.net/';
const ROOM_CODE = /^[A-Z]{4}$/;

/** A link that opens Tiny Diner straight into room `code` (mailbox invites, 2026-11-27). */
export const inviteUrl = (code: string): string => `${INVITE_BASE}?room=${code}`;

/**
 * Opened from an invite link (`?room=ABCD`): join that room at once under the player's name; the
 * code leaves the address so a reload does not join again. Returns whether it was an invite.
 */
export const joinFromInvite = (search: string): boolean => {
  const code = (new URLSearchParams(search).get('room') ?? '').toUpperCase();
  if (!ROOM_CODE.test(code)) return false;
  history.replaceState(null, '', location.pathname);
  Progress.track('invite_opened');
  leaveWorld();
  connect(code, myName());
  return true;
};

export const showTogether = (): void => {
  const card = hud.showCard(`<h2>${tx('btn.together')}</h2><p>${tx('coop.intro')}</p><p class="sub">${tx('coop.name')}</p><div class="joinrow"><input class="field" data-name maxlength="16" value="${esc(myName())}"><button class="btn green" data-host>${tx('btn.openRoom')}</button></div><p class="sub">${tx('coop.orJoin')}</p><div class="joinrow"><input class="field code" data-code maxlength="4" placeholder="ABCD" autocapitalize="characters" autocomplete="off"><button class="btn blue" data-join>${tx('btn.join')}</button></div><div class="btns pin"><button class="btn" data-back>${tx('btn.back')}</button></div>`);
  const nameOf = (): string => {
    const v = card.querySelector<HTMLInputElement>('[data-name]')?.value.trim() ?? '';
    Progress.update((p) => ({ ...p, name: v }));
    return v.length > 0 ? v : (S.appName ?? 'Chef');
  };
  card.querySelector('[data-back]')?.addEventListener('click', () => showTitle());
  card.querySelector('[data-host]')?.addEventListener('click', () => {
    Sfx.click();
    const name = nameOf();
    Rooms.create()
      .then((code) => connect(code, name))
      .catch(() => showCoopEnded(tx('coop.failOpen')));
  });
  card.querySelector('[data-join]')?.addEventListener('click', () => {
    Sfx.click();
    const code = (card.querySelector<HTMLInputElement>('[data-code]')?.value ?? '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length === 4) connect(code, nameOf());
  });
};

const connect = (code: string, name: string): void => {
  leaveCoop();
  const c = Rooms.session();
  S.coop = c;
  S.roomCode = code;
  const sendHome = (): void => {
    if (c.isHost) c.event({ kind: 'home', owner: myName(), decor: Progress.get().decor });
  };
  c.join(code, name, S.myLook, {
    welcome: (_seat, again) => {
      if (!again) {
        Progress.track(c.isHost ? 'room_created' : 'room_joined');
        // Everyone in the room walks the town together; the room card stays one tap away.
        showTitle();
        hud.hint(tx('room.inTown', { code }));
        return;
      }
      Progress.track('reconnect_ok', c.isHost ? 'host' : 'guest');
      if (c.isHost) {
        sendHome();
        if (S.diner !== null) c.state(S.diner.snap(), S.cookSeats);
      }
    },
    reconnecting: (on) => {
      S.netStall = on;
      hud.net(on ? tx('coop.reconnecting') : null);
    },
    hostAway: (on) => {
      S.netStall = on;
      hud.net(on ? tx('coop.hostAway') : null);
    },
    roster: (players) => {
      S.roster = players;
      sendHome();
      const diner = S.diner;
      if (c.isHost && diner !== null) for (const p of players) if (!S.cookSeats.includes(p.seat)) {
        diner.addCook();
        S.cookSeats.push(p.seat);
      }
      if (diner === null && document.querySelector('.room-card') !== null) showLobby(code);
      syncFriends();
      dressCooks();
    },
    intent: (from, target) => {
      const i = S.cookSeats.indexOf(from);
      if (S.diner !== null && !S.diner.mirror && i > 0) S.diner.tap(target, i);
    },
    state: (snap, seats) => {
      const grew = S.diner !== null && snap.cooks.length > S.diner.cooks.length;
      S.cookSeats = [...seats];
      if (S.diner?.mirror === true) S.diner.apply(snap);
      if (grew) dressCooks();
    },
    say: (from, what) => showSaid(from, what),
    pos: (from, p) => friendPos(from, p),
    event: (e) => {
      if (e.kind === 'start') {
        const d = dayFor(e.day);
        if (e.mode !== undefined) S.difficulty = e.mode;
        if (d !== undefined) {
          leaveWorld();
          startDay(d);
        }
      } else if (e.kind === 'coins') {
        const p = toScreen(new THREE.Vector3(e.x, e.y, e.z));
        hud.float(p.x, p.y, e.text, e.cls);
      } else if (e.kind === 'home') {
        S.hostName = e.owner;
        S.visitingDecor = e.decor;
        placeDecor();
        if (S.diner === null && document.querySelector('.room-card') !== null) showLobby(code);
      } else if (e.kind === 'menu') {
        S.diner?.dispose();
        S.diner = null;
        hud.clearBubbles();
        hud.showPlaying(false);
        showQuickSay(false);
        showTitle();
      }
    },
    ended: (why) => {
      if (S.coop !== c) return;
      if (why === 'lost' || why === 'unreachable') Progress.track('reconnect_failed', c.isHost ? 'host' : 'guest');
      leaveCoop();
      S.diner?.dispose();
      S.diner = null;
      hud.clearBubbles();
      hud.showPlaying(false);
      showQuickSay(false);
      showCoopEnded(why === 'host-left' ? tx('coop.hostLeft') : why === 'no-room' ? tx('coop.noRoom') : why === 'full' ? tx('coop.full') : tx('coop.lost'));
    },
  });
};

export const showLobby = (code: string): void => {
  if (S.coop === null) return;
  const host = S.coop.isHost;
  const list = [...S.roster].sort((a, b) => a.seat - b.seat).map((p) => `<li>${esc(p.name)}${p.seat === 0 ? ` <small>(${tx('coop.host')})</small>` : ''}</li>`).join('');
  const card = hud.showCard(`<h2>${host ? tx('room.yourFarm') : S.hostName !== null ? tx('room.farmOf', { name: esc(S.hostName) }) : tx('room.title')} <span class="roomcode">${code}</span></h2><p class="sub">${host ? tx('room.hostSub') : tx('room.guestSub')}</p><ul class="roster">${list}</ul><div class="btns">${host ? `<button class="btn green" data-start>${tx('btn.open', { n: S.selectedDay })}</button><button class="btn blue" data-share>${tx('btn.share')}</button>` : ''}<button class="btn" data-leave>${tx(host ? 'btn.closeRoom' : 'btn.leave')}</button></div><div class="btns"><button class="btn" data-back>${tx('btn.back')}</button></div>`, 'room-card');
  card.querySelector('[data-back]')?.addEventListener('click', () => showTitle());
  card.querySelector('[data-share]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const text = tx('room.share', { code, url: inviteUrl(code) });
    const copied = (): void => {
      btn.textContent = tx('btn.copied');
    };
    if (typeof navigator.share === 'function') navigator.share({ text }).catch(() => undefined);
    else navigator.clipboard?.writeText(text).then(copied, () => undefined);
  });
  card.querySelector('[data-start]')?.addEventListener('click', () => {
    Sfx.click();
    leaveWorld();
    startDay(dayFor(S.selectedDay) ?? (DAYS[0] as DayConfig));
  });
  card.querySelector('[data-leave]')?.addEventListener('click', () => {
    leaveCoop();
    showTitle();
  });
};

const showCoopEnded = (text: string): void => {
  const card = hud.showCard(`<h2>${tx('btn.together')}</h2><p>${text}</p><div class="btns"><button class="btn" data-ok>${tx('btn.ok')}</button></div>`);
  card.querySelector('[data-ok]')?.addEventListener('click', () => showTitle());
};
