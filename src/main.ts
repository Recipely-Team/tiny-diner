import * as THREE from 'three';
// Every Baloo 2 subset (Latin, Latin-ext, Vietnamese, Devanagari); the browser fetches only the ones
// a language uses (unicode-range). Cyrillic, Arabic and CJK fall back to the system font.
import '@fontsource/baloo-2/800.css';
import '@fontsource/baloo-2/700.css';
import { buildKitchen } from './world/kitchen';
import { mergeStatic } from './world/merge-static';
import { DECOR } from './world/decor';
import { Diner } from './game/diner';
import { setLocale, t as tx } from './i18n';
import { DAYS, RECIPES, UPGRADES, modsFor, starsFor, withDifficulty, withPlayers, type DayConfig, type Difficulty } from './game/rules';
import { Hud, starsRow } from './ui/hud';
import { COIN, ICON } from './ui/icons';
import { Sfx } from './systems/sfx';
import { GameKit } from './systems/game-kit';
import { Progress } from './systems/progress';
import { Coop, type CoopPlayer } from './systems/coop';
import { readLook, type ChefLook } from './world/chef-look';
import { Chef } from './world/chef';

/**
 * Tiny Diner — a cozy 3D time-management game starring the Recipely chef.
 *
 * - **Rendering:** Three.js WebGL, orthographic "diorama" camera fitted to the room for any aspect
 *   (portrait phones included), toon materials, one soft shadow light, pixel ratio capped at 2.
 * - **Loop:** title → day intro (story) → 90–120 s day → results with stars → next day.
 */
await document.fonts.load('800 20px "Baloo 2"', 'Aşğıçöüé अ').catch(() => undefined);

const app = document.getElementById('app') as HTMLElement;
// Performance and looks (docs/research/performance.md): pixel ratio up to 2 with antialiasing
// (1.5 without it looked jagged on 2.5–3× phones), lowered step by step only when frames run long;
// the room's shadows are drawn once (characters carry their own shadow discs).
const DPR = window.devicePixelRatio || 1;
const PIXEL_CAP = Math.min(2, DPR);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(PIXEL_CAP);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);
app.append(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xfff4e6, 0xb88a6a, 1.25));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
sun.position.set(6, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -9;
sun.shadow.camera.right = 9;
sun.shadow.camera.top = 9;
sun.shadow.camera.bottom = -9;
sun.shadow.bias = -0.0008;
sun.shadow.radius = 3;
scene.add(sun);

const kitchen = buildKitchen();
for (const s of kitchen.stations) s.slot.userData['dynamic'] = true;
const merge = mergeStatic(kitchen.root);
scene.add(kitchen.root);
/** Bought decor, rebuilt whenever the shop changes it (added after the merge: a handful of meshes). */
const decorGroup = new THREE.Group();
kitchen.root.add(decorGroup);

/** Bakes the room's shadow map once: only static room parts cast; everything that moves has a disc. */
const bakeShadows = (): void => {
  const isStatic = (o: THREE.Object3D): boolean => {
    let inRoom = false;
    for (let p: THREE.Object3D | null = o; p !== null; p = p.parent) {
      if (p.userData['dynamic'] === true) return false;
      if (p === kitchen.root) inRoom = true;
    }
    return inRoom;
  };
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.castShadow && !isStatic(o)) o.castShadow = false;
  });
  renderer.shadowMap.needsUpdate = true;
};

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const LOOK = new THREE.Vector3(0.4, 0.6, -0.1);

const hud = new Hud(document.body);

/** Fits the room into the view for the current aspect, leaving room for the HUD bar. */
const fit = (): void => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  // Portrait phones look from the street side, so the room's long axis runs up the screen.
  const portrait = h > w * 1.15;
  camera.position.copy(LOOK).add(portrait ? new THREE.Vector3(15, 17, 5.5) : new THREE.Vector3(9, 13, 15));
  camera.lookAt(LOOK);
  camera.updateMatrixWorld();
  const inv = camera.matrixWorldInverse;
  const b = kitchen.bounds;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [b.min.x, b.max.x]) {
    for (const y of [b.min.y, b.max.y]) {
      for (const z of [b.min.z, b.max.z]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(inv);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const short = h < 520;
  const topPad = short ? 52 : 70;
  const botPad = short ? 34 : 56;
  const usableH = Math.max(100, h - topPad - botPad);
  const worldW = maxX - minX;
  const worldH = maxY - minY;
  const scale = Math.min(w / worldW, usableH / worldH) * 0.98;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 + ((botPad - topPad) / 2) / scale;
  camera.left = cx - w / 2 / scale;
  camera.right = cx + w / 2 / scale;
  camera.top = cy + h / 2 / scale;
  camera.bottom = cy - h / 2 / scale;
  camera.updateProjectionMatrix();
};
let needsRender = true;
window.addEventListener('resize', () => {
  fit();
  bakeShadows();
  needsRender = true;
});
fit();

/**
 * Adaptive resolution: only a really slow run (under ~25 fps over ~1 s) lowers the pixel ratio a
 * step, never below 1.5 on sharp screens; a steady run near 50+ fps raises it back.
 * @remarks
 * - **Why not 22 ms:** phones in Low Power Mode and some WebViews cap the loop at 30 fps (33 ms),
 *   which used to read as "slow" and left the game blurry at 1× for good.
 * - **Gaps are skipped:** an interval over 100 ms (pause, app switch, loading) is not a frame.
 */
const PIXEL_FLOOR = Math.min(1.5, PIXEL_CAP);
const quality = { ratio: PIXEL_CAP, sum: 0, n: 0, fast: 0, last: performance.now() };
const adaptQuality = (): void => {
  const now = performance.now();
  const gap = now - quality.last;
  quality.last = now;
  if (gap > 100) return;
  quality.sum += gap;
  quality.n += 1;
  if (quality.n < 60) return;
  const avg = quality.sum / quality.n;
  quality.sum = 0;
  quality.n = 0;
  if (avg > 40 && quality.ratio > PIXEL_FLOOR) {
    quality.ratio = Math.max(PIXEL_FLOOR, quality.ratio - 0.25);
    quality.fast = 0;
  } else if (avg < 20 && quality.ratio < PIXEL_CAP && ++quality.fast >= 3) {
    quality.ratio = Math.min(PIXEL_CAP, quality.ratio + 0.25);
    quality.fast = 0;
  } else return;
  renderer.setPixelRatio(quality.ratio);
  fit();
};

const toScreen = (p: THREE.Vector3): { x: number; y: number } => {
  const v = p.clone().project(camera);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
};

// --- Progress: the player's own save (systems/progress.ts — server + device copy) ---
const readBest = (): Record<string, number> => Progress.get().best;
const saveBest = (day: number, stars: number): void =>
  Progress.update((p) => ({ ...p, best: { ...p.best, [String(day)]: Math.max(p.best[String(day)] ?? 0, stars) } }));
const wallet = (): number => Progress.get().wallet;
const readOwned = (): string[] => [...Progress.get().owned];
const walletHtml = (): string => `<span class="wallet"><i>${COIN}</i>${wallet()}</span>`;
/** In a friend's farm the room shows the host's decor; otherwise the player's own. */
let visitingDecor: readonly string[] | null = null;
const readDecor = (): string[] => [...(visitingDecor ?? Progress.get().decor)];
/** Puts the bought decor into the room and redraws the room's shadows once. */
const placeDecor = (): void => {
  decorGroup.clear();
  const owned = readDecor();
  for (const d of DECOR) if (owned.includes(d.id)) decorGroup.add(d.build());
  mergeStatic(decorGroup);
  bakeShadows();
};

const showShop = (back: () => void): void => {
  const owned = readOwned();
  const decor = readDecor();
  const coins = wallet();
  const row = (id: string, name: string, desc: string, cost: number, has: boolean, kind: string): string =>
    `<div class="up ${has ? 'owned' : ''}"><div><b>${name}</b><span>${desc}</span></div>${has ? `<span>${tx('shop.owned')}</span>` : `<button class="btn green" data-${kind}="${id}" ${coins < cost ? 'disabled' : ''}>${tx('shop.cost', { n: cost })}</button>`}</div>`;
  const rows = UPGRADES.map((u) => row(u.id, tx(`up.${u.id}.name`), tx(`up.${u.id}.desc`), u.cost, owned.includes(u.id), 'buy')).join('');
  const decorRows = DECOR.map((d) => row(d.id, tx(`decor.${d.id}.name`), tx(`decor.${d.id}.desc`), d.cost, decor.includes(d.id), 'decor')).join('');
  const card = hud.showCard(`<h2>${tx('shop.title')}</h2><p class="sub">${tx('shop.savings')} ${walletHtml()}</p><div class="shop">${rows}</div><h3 class="shop-h">${tx('shop.decor')}</h3><div class="shop">${decorRows}</div><div class="btns pin"><button class="btn" data-back>${tx('btn.back')}</button></div>`);
  card.querySelectorAll<HTMLButtonElement>('[data-decor]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = DECOR.find((x) => x.id === b.dataset['decor']);
      if (d === undefined || wallet() < d.cost) return;
      Progress.update((p) => ({ ...p, wallet: p.wallet - d.cost, decor: [...p.decor, d.id] }));
      Progress.track('purchase', `decor:${d.id}`);
      placeDecor();
      Sfx.win();
      showShop(back);
    }),
  );
  card.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
    b.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === b.dataset['buy']);
      if (u === undefined || wallet() < u.cost) return;
      Progress.update((p) => ({ ...p, wallet: p.wallet - u.cost, owned: [...p.owned, u.id] }));
      Progress.track('purchase', `up:${u.id}`);
      Sfx.win();
      showShop(back);
    }),
  );
  card.querySelector('[data-back]')?.addEventListener('click', () => {
    Sfx.click();
    back();
  });
};

// --- Game state ---
let diner: Diner | null = null;
let paused = false;
/** The co-op connection is being restored (ours, or the host's): the day waits for it. */
let netStall = false;

/** Easy / normal / hard (saved); the host's mode applies to a co-op day. */
let difficulty: Difficulty = Progress.get().mode;

// --- Co-op (docs/research/multiplayer.md): the host runs the day, guests mirror it ---
let coop: Coop | null = null;
let roster: readonly CoopPlayer[] = [];
/** Which seat drives each cook (cook index → seat). */
let cookSeats: number[] = [0];
let lastStateAt = 0;
let roomCode = '';
const STATE_EVERY_MS = 200;
const isGuest = (): boolean => coop !== null && !coop.isHost;
const myCook = (): number => (coop === null ? 0 : Math.max(0, cookSeats.indexOf(coop.seat)));
const nameOfSeat = (seat: number): string => roster.find((p) => p.seat === seat)?.name ?? `Chef ${seat + 1}`;
/** The Recipely account's name from the launch message; a guest has none. */
let appName: string | null = null;
/** A name the player typed wins; otherwise the Recipely name; "Chef" only for a guest who typed nothing. */
const myName = (): string => {
  const typed = Progress.get().name;
  if (typed.length > 0 && typed !== 'Chef') return typed;
  return appName ?? 'Chef';
};
const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
/** A tap: the host (or solo player) acts; a co-op guest asks the host. */
const act = (target: { station?: string; seat?: number }): void => {
  if (diner === null) return;
  if (isGuest()) {
    Sfx.click();
    coop?.intent(target);
  } else diner.tap(target, 0);
};
/** Co-op player colours by room seat (the ring under each chef and its name tag), the same on every screen. */
const PLAYER_COLORS = [0xff7a45, 0x3d9bff, 0x3fbf62, 0xb26bff] as const;
/** This player's Recipely chef outfit (from the launch message; the default chef outside the app). */
let myLook: ChefLook = {};
/** Dresses every chef: in co-op each wears its player's outfit, solo the local player's. */
const dressCooks = (): void => {
  titleChef.wear(myLook);
  if (diner === null) return;
  for (const [i, c] of diner.cooks.entries()) {
    const seat = cookSeats[i];
    const look = coop === null || seat === undefined ? (i === 0 ? myLook : {}) : seat === coop.seat ? myLook : readLook(roster.find((p) => p.seat === seat)?.look);
    c.chef.wear(look);
    c.chef.setPlayerColor(coop === null || seat === undefined ? null : (PLAYER_COLORS[seat % PLAYER_COLORS.length] as number));
  }
};
/** The farm's owner while visiting a friend's room (null at home). */
let hostName: string | null = null;
const leaveCoop = (): void => {
  const c = coop;
  coop = null;
  roster = [];
  cookSeats = [0];
  c?.leave();
  netStall = false;
  hud.net(null);
  hostName = null;
  if (visitingDecor !== null) {
    visitingDecor = null;
    placeDecor();
  }
};
let selectedDay = 1;

const recipeChip = (id: string): string => {
  const r = RECIPES[id];
  if (r === undefined) return '';
  return `<span class="menu-item">${tx(`recipe.${r.id}`)}<span class="oings">${r.needs.map((n) => `<i class="ing">${ICON[n]}</i>`).join('')}</span></span>`;
};

/** The chef greets on the title screen, standing by the island. */
const titleChef = new Chef();
titleChef.root.position.set(-2.7, 0, 1.1);
titleChef.root.rotation.y = 0.65;
const showTitle = (): void => {
  hud.showPlaying(false);
  scene.add(titleChef.root);
  titleChef.hop();
  const best = readBest();
  const unlocked = Math.min(DAYS.length, Math.max(1, ...Object.keys(best).map((k) => Number(k) + 1)));
  selectedDay = Math.min(selectedDay, unlocked);
  const days = DAYS.map((d) => {
    const s = best[d.day] ?? 0;
    return `<button class="dayb ${d.day === selectedDay ? 'sel' : ''}" data-day="${d.day}" ${d.day > unlocked ? 'disabled' : ''}>${d.day}<small>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</small></button>`;
  }).join('');
  const card = hud.showCard(`<h1>Tiny Diner</h1><p class="sub">${tx('title.sub')}</p><p>${tx('title.pitch')}</p><div class="modes">${(['easy', 'normal', 'hard'] as const).map((m) => `<button class="modeb ${m === difficulty ? 'sel' : ''}" data-mode="${m}">${tx(`mode.${m}`)}</button>`).join('')}</div><div class="days">${days}</div><div class="btns"><button class="btn blue" data-shop>${tx('btn.upgrades')}</button><button class="btn" data-go>${tx('btn.open', { n: selectedDay })}</button></div><div class="btns"><button class="btn green" data-coop>${tx('btn.together')}</button></div><p class="sub" style="margin:10px 0 0">${tx('savings')} ${walletHtml()}</p>`);
  card.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      difficulty = b.dataset['mode'] as Difficulty;
      try {
        Progress.update((p) => ({ ...p, mode: difficulty }));
      } catch {
        // private mode
      }
      Sfx.click();
      showTitle();
    }),
  );
  card.querySelector('[data-coop]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    showTogether();
  });
  card.querySelector('[data-shop]')?.addEventListener('click', () => {
    Sfx.click();
    showShop(showTitle);
  });
  card.querySelectorAll<HTMLButtonElement>('.dayb').forEach((b) =>
    b.addEventListener('click', () => {
      selectedDay = Number(b.dataset['day']);
      Sfx.click();
      showTitle();
    }),
  );
  card.querySelector('[data-go]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    showIntro(DAYS[selectedDay - 1] as DayConfig);
  });
};

/** Play together: open a room (host) or join one with its code. */
const showTogether = (): void => {
  const card = hud.showCard(`<h2>${tx('btn.together')}</h2><p>${tx('coop.intro')}</p><p class="sub">${tx('coop.name')}</p><input class="field" data-name maxlength="16" value="${esc(myName())}"><div class="btns"><button class="btn green" data-host>${tx('btn.openRoom')}</button></div><p class="sub">${tx('coop.orJoin')}</p><input class="field code" data-code maxlength="4" placeholder="ABCD" autocapitalize="characters" autocomplete="off"><div class="btns pin"><button class="btn blue" data-join>${tx('btn.join')}</button><button class="btn" data-back>${tx('btn.back')}</button></div>`);
  const nameOf = (): string => {
    const v = (card.querySelector('[data-name]') as HTMLInputElement | null)?.value.trim() ?? '';
    Progress.update((p) => ({ ...p, name: v }));
    return v.length > 0 ? v : (appName ?? 'Chef');
  };
  card.querySelector('[data-back]')?.addEventListener('click', () => showTitle());
  card.querySelector('[data-host]')?.addEventListener('click', () => {
    Sfx.click();
    const name = nameOf();
    Coop.create()
      .then((code) => connect(code, name))
      .catch(() => showCoopEnded(tx('coop.failOpen')));
  });
  card.querySelector('[data-join]')?.addEventListener('click', () => {
    Sfx.click();
    const code = ((card.querySelector('[data-code]') as HTMLInputElement | null)?.value ?? '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length === 4) connect(code, nameOf());
  });
};

const connect = (code: string, name: string): void => {
  leaveCoop();
  const c = new Coop();
  coop = c;
  roomCode = code;
  const sendHome = (): void => {
    if (c.isHost) c.event({ kind: 'home', owner: myName(), decor: Progress.get().decor });
  };
  c.join(code, name, myLook, {
    welcome: (_seat, again) => {
      if (!again) {
        Progress.track(c.isHost ? 'room_created' : 'room_joined');
        showLobby(code);
        return;
      }
      Progress.track('reconnect_ok', c.isHost ? 'host' : 'guest');
      if (c.isHost) {
        sendHome();
        if (diner !== null) c.state(diner.snap(), cookSeats);
      }
    },
    reconnecting: (on) => {
      netStall = on;
      hud.net(on ? tx('coop.reconnecting') : null);
    },
    hostAway: (on) => {
      netStall = on;
      hud.net(on ? tx('coop.hostAway') : null);
    },
    roster: (players) => {
      roster = players;
      sendHome();
      if (c.isHost && diner !== null) for (const p of players) if (!cookSeats.includes(p.seat)) {
        diner.addCook();
        cookSeats.push(p.seat);
      }
      if (diner === null) showLobby(code);
      dressCooks();
    },
    intent: (from, target) => {
      const i = cookSeats.indexOf(from);
      if (diner !== null && !diner.mirror && i > 0) diner.tap(target, i);
    },
    state: (snap, seats) => {
      const grew = diner !== null && snap.cooks.length > diner.cooks.length;
      cookSeats = [...seats];
      if (diner?.mirror === true) diner.apply(snap);
      if (grew) dressCooks();
    },
    event: (e) => {
      if (e.kind === 'start') {
        const d = DAYS[e.day - 1];
        if (e.mode !== undefined) difficulty = e.mode;
        if (d !== undefined) startDay(d);
      } else if (e.kind === 'coins') {
        const p = toScreen(new THREE.Vector3(e.x, e.y, e.z));
        hud.float(p.x, p.y, e.text, e.cls);
      } else if (e.kind === 'home') {
        hostName = e.owner;
        visitingDecor = e.decor;
        placeDecor();
        if (diner === null) showLobby(code);
      } else if (e.kind === 'menu') {
        diner?.dispose();
        diner = null;
        hud.clearBubbles();
        hud.showPlaying(false);
        showLobby(code);
      }
    },
    ended: (why) => {
      if (coop !== c) return;
      if (why === 'lost' || why === 'unreachable') Progress.track('reconnect_failed', c.isHost ? 'host' : 'guest');
      leaveCoop();
      diner?.dispose();
      diner = null;
      hud.clearBubbles();
      hud.showPlaying(false);
      showCoopEnded(why === 'host-left' ? tx('coop.hostLeft') : why === 'no-room' ? tx('coop.noRoom') : why === 'full' ? tx('coop.full') : tx('coop.lost'));
    },
  });
};

const showLobby = (code: string): void => {
  if (coop === null) return;
  const host = coop.isHost;
  const list = [...roster].sort((a, b) => a.seat - b.seat).map((p) => `<li>${esc(p.name)}${p.seat === 0 ? ` <small>(${tx('coop.host')})</small>` : ''}</li>`).join('');
  const card = hud.showCard(`<h2>${host ? tx('room.yourFarm') : hostName !== null ? tx('room.farmOf', { name: esc(hostName) }) : tx('room.title')} <span class="roomcode">${code}</span></h2><p class="sub">${host ? tx('room.hostSub') : tx('room.guestSub')}</p><ul class="roster">${list}</ul><div class="btns">${host ? `<button class="btn green" data-start>${tx('btn.open', { n: selectedDay })}</button><button class="btn blue" data-share>${tx('btn.share')}</button>` : ''}<button class="btn" data-leave>${tx('btn.leave')}</button></div>`);
  card.querySelector('[data-share]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const text = tx('room.share', { code });
    const copied = (): void => {
      btn.textContent = tx('btn.copied');
    };
    if (typeof navigator.share === 'function') navigator.share({ text }).catch(() => undefined);
    else navigator.clipboard?.writeText(text).then(copied, () => undefined);
  });
  card.querySelector('[data-start]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(DAYS[selectedDay - 1] as DayConfig);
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

/** The day as played now: the chosen difficulty, scaled for the cooks in the room (1 solo). */
const dayFor = (base: DayConfig): DayConfig => withPlayers(withDifficulty(base, difficulty), coop === null ? 1 : Math.max(1, roster.length));

const showIntro = (base: DayConfig): void => {
  const d = dayFor(base);
  const card = hud.showCard(`<h2>${tx('intro.title', { n: d.day, title: tx(`day.${d.day}.title`) })}</h2><p>${tx(`day.${d.day}.story`)}</p><div class="menu-row">${d.menu.map(recipeChip).join('')}</div><p class="sub">${tx('intro.goal', { a: d.goals[0], b: d.goals[1], c: d.goals[2] })}</p><div class="btns"><button class="btn green" data-go>${tx('btn.cook')}</button></div>`);
  card.querySelector('[data-go]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(base);
  });
};

const startDay = (base: DayConfig): void => {
  const d = dayFor(base);
  hud.hideCard();
  scene.remove(titleChef.root);
  diner?.dispose();
  hud.clearBubbles();
  paused = false;
  diner = new Diner(scene, kitchen, d, {
    coins: (_n, at, text, cls) => {
      const p = toScreen(at);
      hud.float(p.x, p.y, text, cls);
      if (coop?.isHost === true) coop.event({ kind: 'coins', x: at.x, y: at.y, z: at.z, text, ...(cls !== undefined ? { cls } : {}) });
    },
    end: () => setTimeout(() => showResults(d), 1400),
  }, modsFor(readOwned()));
  if (coop !== null) {
    if (coop.isHost) {
      cookSeats = [0];
      for (const p of roster) if (p.seat !== 0) {
        diner.addCook();
        cookSeats.push(p.seat);
      }
      coop.event({ kind: 'start', day: d.day, mode: difficulty });
      lastStateAt = 0;
    } else diner.mirror = true;
  }
  dressCooks();
  hud.setDay(d.day);
  hud.setCoins(0, d.goals);
  hud.showPlaying(true);
};

const showResults = (d: DayConfig): void => {
  if (diner === null) return;
  const coins = diner.coins;
  const stars = starsFor(coins, d.goals);
  // Everyone keeps what they earned, in their own save: the team's coins split by the chefs who
  // cooked (the day was scaled up for them), and the stars of the day they played.
  const share = Math.floor(coins / (coop === null ? 1 : Math.max(1, roster.length)));
  saveBest(d.day, stars);
  Progress.update((p) => ({ ...p, wallet: p.wallet + share }));
  Progress.track('day_completed', `${coop === null ? 'solo' : `coop${roster.length}`}:${stars}`);
  if (isGuest()) {
    hud.showPlaying(false);
    hud.clearBubbles();
    if (stars > 0) Sfx.win();
    const gc = hud.showCard(`<h2>${stars > 0 ? tx('res.complete') : tx('res.closing')}</h2>${starsRow(stars)}<p><b style="font-size:28px">${coins}</b> ${tx('res.coinsTogether')} · ${tx('res.served', { n: diner.served })}</p><p class="sub">${tx('res.saved')} ${walletHtml()}</p><p class="sub">${tx('res.waitHost')}</p><div class="btns"><button class="btn" data-leave>${tx('btn.leaveRoom')}</button></div>`);
    gc.querySelector('[data-leave]')?.addEventListener('click', () => {
      leaveCoop();
      diner?.dispose();
      diner = null;
      showTitle();
    });
    return;
  }
  GameKit.submitScore(`diner-day-${d.day}`, coins, { durationMs: d.seconds * 1000, stars, ingredients: diner.served, hits: diner.lost });
  hud.showPlaying(false);
  hud.clearBubbles();
  const next = DAYS[d.day];
  const title = stars === 3 ? tx('res.perfect') : stars > 0 ? tx('res.complete') : tx('res.closing');
  if (stars > 0) Sfx.win();
  const card = hud.showCard(`<h2>${title}</h2>${starsRow(stars)}<p><b style="font-size:28px">${coins}</b> ${tx('res.coins')} · ${tx('res.served', { n: diner.served })}${diner.lost > 0 ? ` · ${tx('res.lost', { n: diner.lost })}` : ''}${diner.bestStreak > 2 ? ` · ${tx('res.streak', { n: diner.bestStreak })}` : ''}</p><p class="sub">${tx('res.saved')} ${walletHtml()}</p><div class="btns"><button class="btn blue" data-again>${tx('btn.again')}</button>${next !== undefined && stars > 0 ? `<button class="btn green" data-next>${tx('btn.next')}</button>` : ''}<button class="btn" data-shop>${tx('btn.upgrades')}</button><button class="btn" data-menu>${tx('btn.menu')}</button></div>`);
  card.querySelector('[data-shop]')?.addEventListener('click', () => {
    Sfx.click();
    showShop(() => showResultsAgain());
  });
  const showResultsAgain = (): void => {
    const c2 = hud.showCard(card.innerHTML);
    c2.querySelector('[data-again]')?.addEventListener('click', () => startDay(DAYS[d.day - 1] as DayConfig));
    c2.querySelector('[data-next]')?.addEventListener('click', () => next !== undefined && showIntro(next));
    c2.querySelector('[data-menu]')?.addEventListener('click', () => {
      diner?.dispose();
      diner = null;
      showTitle();
    });
    c2.querySelector('[data-shop]')?.addEventListener('click', () => showShop(showResultsAgain));
  };
  card.querySelector('[data-again]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(DAYS[d.day - 1] as DayConfig);
  });
  card.querySelector('[data-next]')?.addEventListener('click', () => {
    Sfx.click();
    if (next !== undefined) {
      selectedDay = next.day;
      showIntro(next);
    }
  });
  card.querySelector('[data-menu]')?.addEventListener('click', () => {
    Sfx.click();
    diner?.dispose();
    diner = null;
    if (coop?.isHost === true) {
      coop.event({ kind: 'menu' });
      showLobby(roomCode);
    } else showTitle();
  });
};

const setPaused = (on: boolean): void => {
  if (diner === null || diner.isOver || paused === on) return;
  paused = on;
  if (!on) {
    hud.hideCard();
    return;
  }
  const card = hud.showCard(`<h2>${tx('paused')}</h2><div class="btns"><button class="btn green" data-resume>${tx('btn.resume')}</button><button class="btn" data-menu>${tx('btn.menu')}</button></div>`);
  card.querySelector('[data-resume]')?.addEventListener('click', () => setPaused(false));
  card.querySelector('[data-menu]')?.addEventListener('click', () => {
    paused = false;
    diner?.dispose();
    diner = null;
    hud.clearBubbles();
    showTitle();
  });
};
hud.pauseBtn.addEventListener('click', () => setPaused(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});

// --- Input: tap → station or guest ---
const ray = new THREE.Raycaster();
const hits = kitchen.stations.map((s) => s.hit);
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (diner === null || paused || diner.isOver) return;
  const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const guestRoots = diner.guests.flatMap((g) => (g !== null && g.state === 'waiting' ? [g.root] : []));
  const gh = ray.intersectObjects(guestRoots, true)[0];
  if (gh !== undefined) {
    let o: THREE.Object3D | null = gh.object;
    while (o !== null && !guestRoots.includes(o as THREE.Group)) o = o.parent;
    const seat = diner.guests.findIndex((g) => g?.root === o);
    if (seat >= 0) return act({ seat });
  }
  const sh = ray.intersectObjects(hits, false)[0];
  if (sh !== undefined) return act({ station: sh.object.userData['station'] as string });
  // Tapping the order bubble area near a seat also serves: nearest seat within reach.
  const p = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(-ray.ray.origin.y / ray.ray.direction.y));
  const near = kitchen.seats.map((s, i) => ({ i, d: s.spot.distanceTo(p) })).sort((a, b) => a.d - b.d)[0];
  if (near !== undefined && near.d < 1.2 && diner.guests[near.i]?.state === 'waiting') act({ seat: near.i });
});

// Tapping an order bubble serves that guest, and a cooking ring taps its station: on a phone the
// bubble is the big target over a small guest, and a tap on it used to fall through to the floor.
hud.root.addEventListener('pointerdown', (e) => {
  if (diner === null || paused || diner.isOver) return;
  const b = (e.target as HTMLElement).closest('.bubble.order, .bubble.ringb') as HTMLElement | null;
  const id = b?.dataset['id'];
  if (id === undefined) return;
  e.stopPropagation();
  if (id.startsWith('g')) {
    const seat = Number(id.slice(1));
    if (diner.guests[seat]?.state === 'waiting') act({ seat });
  } else if (id.startsWith('s-')) act({ station: id.slice(2) });
});
if (GameKit.isHosted()) document.documentElement.classList.add('hosted');

// --- Host bridge ---
GameKit.on((m) => {
  if (m.type === 'launch' && m.payload.settings?.sound === false) Sfx.setMuted(true);
  if (m.type === 'launch') {
    const name = m.payload.player?.name?.trim().slice(0, 16) ?? '';
    appName = name.length > 0 ? name : null;
  }
  // The app's language; the title screen is redrawn in it when nothing else is open yet.
  if (m.type === 'launch' && setLocale(m.payload.locale) && diner === null && coop === null) showTitle();
  if (m.type === 'launch' || m.type === 'chefChanged') {
    myLook = readLook(m.payload.chef);
    dressCooks();
  }
  else if (m.type === 'pause') setPaused(true);
});
GameKit.ready();

// --- Loop ---
const clock = new THREE.Clock();
let t = 0;
const frame = (): void => {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (!paused) t += dt;
  if (diner !== null && !paused && !netStall) {
    diner.update(dt, t);
    hud.setClock(diner.timeLeft);
    hud.setCoins(diner.coins, diner.day.goals);
    // Co-op host: the day's state to every guest, a few times a second (never per frame).
    if (coop?.isHost === true && roster.length > 1 && performance.now() - lastStateAt > STATE_EVERY_MS) {
      lastStateAt = performance.now();
      coop.state(diner.snap(), cookSeats);
    }
    // Co-op: each chef wears its player's name.
    for (let i = 0; i < 4; i++) {
      const c = diner.cooks[i];
      if (coop === null || c === undefined || cookSeats[i] === undefined) hud.removeBubble(`nm${i}`);
      else {
        const np = toScreen(c.chef.root.position.clone().setY(2.75));
        hud.bubble(`nm${i}`, np.x, np.y, esc(nameOfSeat(cookSeats[i] as number)), `pname p${(cookSeats[i] as number) % 4}${i === myCook() ? ' me' : ''}`);
      }
    }
    for (const [i, g] of diner.guests.entries()) {
      if (g === null || g.state !== 'waiting') hud.removeBubble(`g${i}`);
      else {
        const p = toScreen(g.root.position.clone().setY(1.55));
        hud.bubble(`g${i}`, p.x, p.y, hud.orderHtml(g.order, g.patienceLeft), g.vip ? 'order vip' : 'order');
      }
    }
    const prog = diner.progress();
    for (const s of kitchen.stations) {
      const pr = prog.find((x) => x.station === s);
      if (pr === undefined) hud.removeBubble(`s-${s.id}`);
      else {
        const p = toScreen(s.top.clone().setY(s.top.y + 0.75));
        hud.bubble(`s-${s.id}`, p.x, p.y, hud.ringHtml(pr.frac, pr.kind), 'ringb');
      }
      if (s.kind === 'plate') {
        const c = diner.state.get(s.id)?.plate;
        const p = toScreen(s.top.clone().add(new THREE.Vector3(0, 0, 0.75)));
        hud.bubble(`p-${s.id}`, p.x, p.y + 34, c === null || c === undefined ? '' : hud.plateHtml(c), 'plate');
      }
    }
    const mine = diner.cooks[myCook()] ?? diner.cooks[0];
    const hand = mine?.hand ?? null;
    const hp = toScreen((mine?.chef ?? diner.chef).root.position.clone().setY(2.3));
    hud.bubble('hand', hp.x, hp.y, hand?.kind === 'plate' ? hud.plateHtml(hand.contents) : '', 'plate');
    // The chef's to-do list: a numbered marker over each queued station or guest.
    const todo = diner.queued(myCook());
    for (let i = 0; i < 4; i++) {
      const job = todo[i];
      const at =
        job === undefined ? undefined
        : job.station !== undefined ? diner.station(job.station)?.top.clone().setY((diner.station(job.station)?.top.y ?? 0) + 1.05)
        : kitchen.seats[job.seat ?? -1]?.spot.clone().setY(2.75);
      if (at === undefined) hud.removeBubble(`q${i}`);
      else {
        const p = toScreen(at);
        hud.bubble(`q${i}`, p.x, p.y, String(i + 1), 'qmark');
      }
    }
    if (diner.day.day === 1 && !diner.isOver && coop === null) {
      const step = diner.nextStep();
      hud.hint(step?.text ?? null);
      if (step === null) hud.point(null);
      else if (step.target.startsWith('seat-')) {
        const seat = kitchen.seats[Number(step.target.slice(5))];
        hud.point(seat === undefined ? null : toScreen(seat.spot.clone().setY(2.4)));
      } else {
        const st = diner.station(step.target);
        hud.point(st === undefined ? null : toScreen(st.top.clone().setY(st.top.y + 1.2)));
      }
    }
  } else if (diner === null) {
    titleChef.update(dt, t);
    if (Math.random() < dt * 0.4) titleChef.hop();
  }
  // A paused day shows a card over a still scene: draw it once, then stop drawing until it resumes.
  if (!paused || needsRender) {
    renderer.render(scene, camera);
    needsRender = false;
    if (!paused) adaptQuality();
  }
  requestAnimationFrame(frame);
};
showTitle();
placeDecor();
frame();
// The server's save replaces the device copy when it arrives (first visit: the copy is uploaded).
Progress.onChange(() => {
  difficulty = Progress.get().mode;
  if (visitingDecor === null) placeDecor();
  if (diner === null && coop === null) showTitle();
});
void Progress.start();

// Test hooks for an automated browser.
Object.assign(window as object, { __diner: () => diner, __renderer: renderer, __scene: scene, __THREE: THREE, __camera: camera, __kitchen: kitchen, __toScreen: toScreen, __merge: merge, __quality: quality, __act: act, __decor: readDecor, __progress: Progress.get });
