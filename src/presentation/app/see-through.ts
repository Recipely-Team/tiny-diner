import * as THREE from 'three';

/**
 * See-through for the town camera (owner 2026-12-10: "camera angle looks weird when we are near a
 * building" — a lamp post, a bench and the mailbox filled the screen and hid the chef). Third-person
 * games keep the hero visible by dithering away whatever stands between the camera and the hero
 * ("camera dither fade", screen-door transparency), and by fading anything that comes too close to
 * the lens. The town's props are merged into a few big meshes (`merge-static.ts`), so the fade
 * cannot hide one object: it runs per fragment in the shader instead.
 *
 * @remarks
 * - **Capsule:** fragments inside a capsule round the line from the camera to the chef, in front of
 *   the chef, and higher than its feet (the ground and the road are never cut) are cut away, with
 *   a thin dithered rim (a dithered ghost over the whole object crawled and flickered).
 * - **Near the lens:** anything nearer than `NEAR.full` to the camera is cut, fading in by
 *   `NEAR.none` (only what touches the lens; a wider band flickered trees as the camera turned).
 * - **Dither, not blending:** a 4×4 Bayer pattern discards pixels — no sorting, no transparent pass,
 *   shadows unchanged. One uniform switches it off for a day (the kitchen's diorama camera).
 * - **Patched once:** every built-in mesh material in the scene gets the same few uniforms; custom
 *   `onBeforeCompile` hooks (the mountains' snow) still run first.
 */
const uniforms = {
  uSeeCam: { value: new THREE.Vector3() },
  uSeeChef: { value: new THREE.Vector3() },
  uSeeOn: { value: 0 },
};
/** Capsule radius round the line of sight: at the chef and at the camera end. */
const RADIUS = { chef: 1.1, cam: 1.9 } as const;
/** The near-lens fade: fully gone inside `full`, untouched past `none`. */
// Only what is at the lens itself (owner 2026-12-10: trees 2–3 m away dithered in and out as the
// camera turned — "woods are flickering when my camera angle changes").
const NEAR = { full: 0.5, none: 1.2 } as const;
/** How far in front of the chef the cut stops (the chef and what it holds stay whole). */
const KEEP = 0.9;
/** Fragments lower than this over the chef's feet are ground and are never cut. */
const FLOOR = 0.3;
/** The line of sight ends at the chef's chest, this far over its feet. */
const CHEST = 0.9;

const VERT_HEAD = 'varying vec3 vSeeWorld;';
const VERT_BODY = `
#ifdef USE_INSTANCING
  vSeeWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vSeeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`;
const FRAG_HEAD = `
varying vec3 vSeeWorld;
uniform vec3 uSeeCam;
uniform vec3 uSeeChef;
uniform float uSeeOn;
float seeBayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[i] + 0.5) / 16.0;
}`;
const FRAG_BODY = `
if (uSeeOn > 0.5) {
  vec3 seeLine = uSeeChef - uSeeCam;
  float seeLen = max(length(seeLine), 0.001);
  vec3 seeDir = seeLine / seeLen;
  vec3 seeRel = vSeeWorld - uSeeCam;
  float seeAlong = dot(seeRel, seeDir);
  float seeFade = 0.0;
  if (seeAlong > 0.0 && seeAlong < seeLen - ${KEEP.toFixed(2)} && vSeeWorld.y > uSeeChef.y - ${CHEST.toFixed(2)} + ${FLOOR.toFixed(2)}) {
    float seeOff = length(seeRel - seeDir * seeAlong);
    float seeR = mix(${RADIUS.cam.toFixed(2)}, ${RADIUS.chef.toFixed(2)}, seeAlong / seeLen);
    // A clean cut with a thin dithered rim, not a see-through ghost: a ghost is scattered pixels
    // that crawl as the camera moves, which reads as flicker.
    seeFade = 1.0 - smoothstep(seeR * 0.8, seeR, seeOff);
  }
  float seeNear = 1.0 - smoothstep(${NEAR.full.toFixed(2)}, ${NEAR.none.toFixed(2)}, length(seeRel));
  seeFade = max(seeFade, seeNear);
  if (seeFade > seeBayer(gl_FragCoord.xy)) discard;
}`;

const patched = new WeakSet<THREE.Material>();
const patch = (m: THREE.Material): void => {
  if (patched.has(m) || m instanceof THREE.ShaderMaterial) return;
  patched.add(m);
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_BODY}`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}|see`;
  m.needsUpdate = true;
};

/** Adds the see-through fade to every mesh material under `root` (call once the scene is built). */
export const addSeeThrough = (root: THREE.Object3D): void => {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material | THREE.Material[];
    for (const one of Array.isArray(m) ? m : [m]) patch(one);
  });
};

/** Points the fade at this frame's camera and chef; `on` false (a day) shows everything. */
export const updateSeeThrough = (camera: THREE.Vector3, chef: THREE.Vector3, on: boolean): void => {
  uniforms.uSeeCam.value.copy(camera);
  // Aim at the chef's chest, not its feet: the line of sight is what the player looks along.
  uniforms.uSeeChef.value.set(chef.x, chef.y + CHEST, chef.z);
  uniforms.uSeeOn.value = on ? 1 : 0;
};
