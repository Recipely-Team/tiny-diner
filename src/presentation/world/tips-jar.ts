import * as THREE from 'three';
import { mesh, toon } from './materials';

/**
 * The farm's tips jar on the service counter (Phase 2; garden board colours and primitives): a
 * glass cylinder whose coin stack rises as tips build up while the player is away.
 */
const GLASS_H = 0.34;
const COINS = 8;

export class TipsJar {
  readonly root = new THREE.Group();
  private readonly coins: THREE.Mesh[] = [];
  private shown = -1;

  constructor() {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, GLASS_H, 18, 1, true), toon(0xdff3f0, { transparent: true, opacity: 0.45 }));
    glass.position.y = GLASS_H / 2;
    const base = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 18), 0xdff3f0, { outline: 0.012, shadow: false });
    base.position.y = 0.01;
    const lid = mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 18), 0xe0703f, { outline: 0.015 });
    lid.position.y = GLASS_H + 0.02;
    const slot = mesh(new THREE.BoxGeometry(0.12, 0.012, 0.025), 0x4a2b1d, { outline: false, shadow: false });
    slot.position.y = GLASS_H + 0.045;
    const tag = mesh(new THREE.BoxGeometry(0.16, 0.08, 0.01), 0xfff8ec, { outline: 0.01, shadow: false });
    tag.position.set(0, GLASS_H * 0.55, 0.125);
    this.root.add(glass, base, lid, slot, tag);
    for (let i = 0; i < COINS; i++) {
      const c = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14), 0xffc93c, { outline: 0.01, shadow: false });
      c.position.set(Math.sin(i * 2.4) * 0.025, 0.035 + i * 0.036, Math.cos(i * 2.4) * 0.025);
      c.visible = false;
      this.coins.push(c);
      this.root.add(c);
    }
    this.root.userData['dynamic'] = true;
  }

  /** Shows the jar `fill` (0–1) full. */
  setFill(fill: number): void {
    const n = Math.round(Math.max(0, Math.min(1, fill)) * COINS);
    if (n === this.shown) return;
    this.shown = n;
    for (const [i, c] of this.coins.entries()) c.visible = i < n;
  }
}
