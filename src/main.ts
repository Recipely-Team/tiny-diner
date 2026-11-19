import * as THREE from 'three';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/baloo-2/latin-700.css';
import { buildKitchen } from './world/kitchen';
import { mergeStatic } from './world/merge-static';
import { Diner } from './game/diner';
import { DAYS, RECIPES, UPGRADES, modsFor, starsFor, type DayConfig } from './game/rules';
import { Hud, starsRow } from './ui/hud';
import { COIN, ICON } from './ui/icons';
import { Sfx } from './systems/sfx';
import { GameKit } from './systems/game-kit';
import { Chef } from './world/chef';

/**
 * Tiny Diner — a cozy 3D time-management game starring the Recipely chef.
 *
 * - **Rendering:** Three.js WebGL, orthographic "diorama" camera fitted to the room for any aspect
 *   (portrait phones included), toon materials, one soft shadow light, pixel ratio capped at 2.
 * - **Loop:** title → day intro (story) → 90–120 s day → results with stars → next day.
 */
await document.fonts.load('800 20px "Baloo 2"').catch(() => undefined);

const app = document.getElementById('app') as HTMLElement;
// Performance (docs/research/performance.md): pixel ratio capped at 1.5 and lowered when frames
// run long; antialiasing only where pixels are big enough to need it; the room's shadows are
// drawn once (characters carry their own shadow discs).
const DPR = window.devicePixelRatio || 1;
const PIXEL_CAP = Math.min(1.5, DPR);
const renderer = new THREE.WebGLRenderer({ antialias: DPR < 2.5, powerPreference: 'high-performance' });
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
sun.shadow.mapSize.set(1024, 1024);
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
 * Adaptive resolution: frames that stay long (> 22 ms on average over ~1 s) lower the pixel ratio
 * a step (to 1 at worst); a steady fast run (< 15 ms for ~4 s) raises it back toward the cap.
 */
const quality = { ratio: PIXEL_CAP, sum: 0, n: 0, fast: 0, last: performance.now() };
const adaptQuality = (): void => {
  const now = performance.now();
  quality.sum += now - quality.last;
  quality.last = now;
  quality.n += 1;
  if (quality.n < 60) return;
  const avg = quality.sum / quality.n;
  quality.sum = 0;
  quality.n = 0;
  if (avg > 22 && quality.ratio > 1) {
    quality.ratio = Math.max(1, quality.ratio - 0.25);
    quality.fast = 0;
  } else if (avg < 15 && quality.ratio < PIXEL_CAP && ++quality.fast >= 4) {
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

// --- Progress (best stars per day) ---
const KEY = 'tiny-diner-best';
const readBest = (): Record<number, number> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<number, number>;
  } catch {
    return {};
  }
};
const saveBest = (day: number, stars: number): void => {
  try {
    const b = readBest();
    b[day] = Math.max(b[day] ?? 0, stars);
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    /* not remembered */
  }
};

// --- Wallet and upgrades (saved coins carry over between days) ---
const WALLET = 'tiny-diner-wallet';
const OWNED = 'tiny-diner-owned';
const readNum = (k: string): number => {
  try {
    return Number(localStorage.getItem(k) ?? 0) || 0;
  } catch {
    return 0;
  }
};
const readOwned = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(OWNED) ?? '[]') as string[];
  } catch {
    return [];
  }
};
const save = (k: string, v: unknown): void => {
  try {
    localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  } catch {
    /* not remembered */
  }
};
const walletHtml = (): string => `<span class="wallet"><i>${COIN}</i>${readNum(WALLET)}</span>`;

const showShop = (back: () => void): void => {
  const owned = readOwned();
  const wallet = readNum(WALLET);
  const rows = UPGRADES.map((u) => {
    const has = owned.includes(u.id);
    return `<div class="up ${has ? 'owned' : ''}"><div><b>${u.name}</b><span>${u.desc}</span></div>${has ? '<span>✓ Owned</span>' : `<button class="btn green" data-buy="${u.id}" ${wallet < u.cost ? 'disabled' : ''}>${u.cost} coins</button>`}</div>`;
  }).join('');
  const card = hud.showCard(`<h2>Diner upgrades</h2><p class="sub">Your savings: ${walletHtml()}</p><div class="shop">${rows}</div><div class="btns"><button class="btn" data-back>Back</button></div>`);
  card.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
    b.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === b.dataset['buy']);
      if (u === undefined || readNum(WALLET) < u.cost) return;
      save(WALLET, String(readNum(WALLET) - u.cost));
      save(OWNED, [...readOwned(), u.id]);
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
let selectedDay = 1;

const recipeChip = (id: string): string => {
  const r = RECIPES[id];
  if (r === undefined) return '';
  return `<span class="menu-item">${r.name}<span class="oings">${r.needs.map((n) => `<i class="ing">${ICON[n]}</i>`).join('')}</span></span>`;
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
  const card = hud.showCard(`<h1>Tiny Diner</h1><p class="sub">A Recipely chef story</p><p>Grill, chop and stack. Serve every guest before they lose patience!</p><div class="days">${days}</div><div class="btns"><button class="btn blue" data-shop>Upgrades</button><button class="btn" data-go>Open Day ${selectedDay}</button></div><p class="sub" style="margin:10px 0 0">Savings ${walletHtml()}</p>`);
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

const showIntro = (d: DayConfig): void => {
  const card = hud.showCard(`<h2>Day ${d.day}: ${d.title}</h2><p>${d.story}</p><div class="menu-row">${d.menu.map(recipeChip).join('')}</div><p class="sub">Goal: ${d.goals[0]} · ${d.goals[1]} · ${d.goals[2]} coins for ★ ★★ ★★★</p><div class="btns"><button class="btn green" data-go>Let's cook!</button></div>`);
  card.querySelector('[data-go]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(d);
  });
};

const startDay = (d: DayConfig): void => {
  hud.hideCard();
  scene.remove(titleChef.root);
  diner?.dispose();
  hud.clearBubbles();
  paused = false;
  diner = new Diner(scene, kitchen, d, {
    coins: (_n, at, text, cls) => {
      const p = toScreen(at);
      hud.float(p.x, p.y, text, cls);
    },
    end: () => setTimeout(() => showResults(d), 1400),
  }, modsFor(readOwned()));
  hud.setDay(d.day);
  hud.setCoins(0, d.goals);
  hud.showPlaying(true);
};

const showResults = (d: DayConfig): void => {
  if (diner === null) return;
  const coins = diner.coins;
  const stars = starsFor(coins, d.goals);
  saveBest(d.day, stars);
  save(WALLET, String(readNum(WALLET) + coins));
  GameKit.submitScore(`diner-day-${d.day}`, coins, { durationMs: d.seconds * 1000, stars, ingredients: diner.served, hits: diner.lost });
  hud.showPlaying(false);
  hud.clearBubbles();
  const next = DAYS[d.day];
  const title = stars === 3 ? 'Perfect day!' : stars > 0 ? 'Day complete!' : 'Closing time';
  if (stars > 0) Sfx.win();
  const card = hud.showCard(`<h2>${title}</h2>${starsRow(stars)}<p><b style="font-size:28px">${coins}</b> coins · ${diner.served} served${diner.lost > 0 ? ` · ${diner.lost} left hungry` : ''}${diner.bestStreak > 2 ? ` · best streak ×${diner.bestStreak}` : ''}</p><p class="sub">Saved to your diner: ${walletHtml()}</p><div class="btns"><button class="btn blue" data-again>Again</button>${next !== undefined && stars > 0 ? '<button class="btn green" data-next>Next day</button>' : ''}<button class="btn" data-shop>Upgrades</button><button class="btn" data-menu>Menu</button></div>`);
  card.querySelector('[data-shop]')?.addEventListener('click', () => {
    Sfx.click();
    showShop(() => showResultsAgain());
  });
  const showResultsAgain = (): void => {
    const c2 = hud.showCard(card.innerHTML);
    c2.querySelector('[data-again]')?.addEventListener('click', () => startDay(d));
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
    startDay(d);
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
    showTitle();
  });
};

const setPaused = (on: boolean): void => {
  if (diner === null || diner.isOver || paused === on) return;
  paused = on;
  if (!on) {
    hud.hideCard();
    return;
  }
  const card = hud.showCard(`<h2>Paused</h2><div class="btns"><button class="btn green" data-resume>Resume</button><button class="btn" data-menu>Menu</button></div>`);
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
    if (seat >= 0) return diner.tap({ seat });
  }
  const sh = ray.intersectObjects(hits, false)[0];
  if (sh !== undefined) return diner.tap({ station: sh.object.userData['station'] as string });
  // Tapping the order bubble area near a seat also serves: nearest seat within reach.
  const p = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(-ray.ray.origin.y / ray.ray.direction.y));
  const near = kitchen.seats.map((s, i) => ({ i, d: s.spot.distanceTo(p) })).sort((a, b) => a.d - b.d)[0];
  if (near !== undefined && near.d < 1.2 && diner.guests[near.i]?.state === 'waiting') diner.tap({ seat: near.i });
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
    if (diner.guests[seat]?.state === 'waiting') diner.tap({ seat });
  } else if (id.startsWith('s-')) diner.tap({ station: id.slice(2) });
});
if (GameKit.isHosted()) document.documentElement.classList.add('hosted');

// --- Host bridge ---
GameKit.on((m) => {
  if (m.type === 'launch' && m.payload.settings?.sound === false) Sfx.setMuted(true);
  else if (m.type === 'pause') setPaused(true);
});
GameKit.ready();

// --- Loop ---
const clock = new THREE.Clock();
let t = 0;
const frame = (): void => {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (!paused) t += dt;
  if (diner !== null && !paused) {
    diner.update(dt, t);
    hud.setClock(diner.timeLeft);
    hud.setCoins(diner.coins, diner.day.goals);
    for (const [i, g] of diner.guests.entries()) {
      if (g === null || g.state !== 'waiting') hud.removeBubble(`g${i}`);
      else {
        const p = toScreen(g.root.position.clone().setY(1.55));
        hud.bubble(`g${i}`, p.x, p.y, hud.orderHtml(g.order, g.patienceLeft), 'order');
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
    const hand = diner.hand;
    const hp = toScreen(diner.chef.root.position.clone().setY(2.3));
    hud.bubble('hand', hp.x, hp.y, hand?.kind === 'plate' ? hud.plateHtml(hand.contents) : '', 'plate');
    if (diner.day.day === 1 && !diner.isOver) {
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
bakeShadows();
frame();

// Test hooks for an automated browser.
Object.assign(window as object, { __diner: () => diner, __renderer: renderer, __scene: scene, __THREE: THREE, __camera: camera, __kitchen: kitchen, __toScreen: toScreen, __merge: merge, __quality: quality });
