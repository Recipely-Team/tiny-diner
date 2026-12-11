import type * as THREE from 'three';
import { roomProps } from '@presentation/world/room-props';
import { roomWall } from '@presentation/world/room-walls';

/**
 * Windows you can look into (owner 2026-12-10: "I want the window view to seem 3D — you can calculate
 * and make a texture for them"): interior mapping, the trick big open-world games use for thousands
 * of windows. Behind each pane the fragment shader casts the view ray into an imaginary room and
 * colours what it hits — a furniture card standing in the room (tables, booths, lamps:
 * `room-props.ts`), the back wall (the painted view), the side walls, a floor and a lit ceiling — so
 * the room shifts with parallax as you walk past, with no geometry at all.
 *
 * @remarks
 * - Rooms are laid out on a grid in WORLD space along each wall (`ROOM` metres), so every window of
 *   one wall looks into the same continuous room (owner 2026-12-11: "it is like 4 different views"
 *   — one room per pane).
 * - Added to the pane's own `MeshBasicMaterial` (`onBeforeCompile`), so the static merge, fog and the
 *   logarithmic depth buffer work as before; the wall's normal comes from screen-space derivatives,
 *   so merged panes need no tangents. Two texture reads a pixel more; fine on phones.
 */
export type RoomKind = 'diner' | 'home' | 'shop';

/** The warm wall colour of each kind's rooms (side walls and ceiling). */
const WALL: Record<RoomKind, string> = { diner: 'vec3(0.98, 0.86, 0.62)', home: 'vec3(0.95, 0.88, 0.74)', shop: 'vec3(0.93, 0.76, 0.52)' };
/** Room width, height and depth in metres, per kind. */
const ROOM: Record<RoomKind, readonly [number, number, number]> = { diner: [3.4, 2.9, 3.0], home: [2.6, 2.5, 2.6], shop: [3.4, 2.9, 3.0] };
const FLOORS: Record<RoomKind, string> = {
  // Red-and-cream checkerboard tiles.
  diner: 'mod(floor(hit.x * 5.0) + floor(hit.z * 5.0), 2.0) < 1.0 ? vec3(0.78, 0.2, 0.17) : vec3(0.98, 0.92, 0.8)',
  // Warm floorboards running into the room.
  home: 'vec3(0.62, 0.42, 0.25) * (0.85 + 0.15 * step(0.5, fract(hit.x * 4.0)))',
  shop: 'vec3(0.66, 0.5, 0.34) * (0.88 + 0.12 * step(0.5, fract(hit.x * 3.0)))',
};

const f = (n: number): string => n.toFixed(2);

const fragment = (kind: RoomKind, alongUv: number | null): string => {
  const [rw, rh, rd] = ROOM[kind];
  // On curved glass (the bay) rooms follow the glass by its real-size UVs, not a straight world axis.
  const along = alongUv === null ? `dot(vIWorld, T) / ${f(rw)}` : `vMapUv.x * ${f(alongUv)} / ${f(rw)}`;
  return `
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec3 ng = cross(dFdx(vIWorld), dFdy(vIWorld));
  if (dot(ng, ng) > 1e-14 && abs(normalize(ng).y) < 0.5) {
    vec3 V = normalize(vIWorld - cameraPosition);
    vec3 N = normalize(vec3(ng.x, 0.0, ng.z));
    if (dot(N, V) > 0.0) N = -N;
    vec3 T = vec3(-N.z, 0.0, N.x);
    ${alongUv === null ? '' : 'float su = dot(T, dFdx(vIWorld)) * dFdx(vMapUv.x) + dot(T, dFdy(vIWorld)) * dFdy(vMapUv.x); if (su < 0.0) T = -T;'}
    vec3 d = vec3(dot(V, T) / ${f(rw)}, V.y / ${f(rh)}, max(dot(V, -N), 0.05) / ${f(rd)});
    d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
    vec3 p0 = vec3(fract(${along}), fract(vIWorld.y / ${f(rh)}), 0.0);
    vec3 far = (step(0.0, d) - p0) / d;
    far.z = 1.0 / d.z;
    float t = min(min(far.x, far.y), far.z);
    vec3 hit = clamp(p0 + d * t, 0.0, 1.0);
    vec3 avg = ${WALL[kind]};
    vec3 col;
    float edge;
    if (t == far.z) {
      col = texture2D(uWall, hit.xy).rgb;
      edge = min(min(hit.x, 1.0 - hit.x), min(hit.y, 1.0 - hit.y));
    } else if (t == far.x) {
      col = avg * (0.72 + 0.12 * hit.y);
      edge = min(min(hit.y, 1.0 - hit.y), 1.0 - hit.z);
    } else if (d.y < 0.0) {
      col = ${FLOORS[kind]};
      edge = min(min(hit.x, 1.0 - hit.x), 1.0 - hit.z);
    } else {
      col = avg * 1.12 + vec3(1.0, 0.8, 0.45) * 0.45 * smoothstep(0.35, 0.0, distance(hit.xz, vec2(0.5, 0.45)));
      edge = min(min(hit.x, 1.0 - hit.x), 1.0 - hit.z);
    }
    // Soft shade into the room's corners and edges.
    col *= 0.68 + 0.32 * smoothstep(0.0, 0.14, edge);
    col *= mix(1.04, 0.72, hit.z);
    float tc = 0.42 / d.z;
    vec2 pc = p0.xy + d.xy * tc;
    if (tc < t && pc.x > 0.0 && pc.x < 1.0 && pc.y > 0.0 && pc.y < 1.0) {
      vec4 prop = texture2D(uProps, pc);
      col = mix(col, prop.rgb * 0.95, step(0.5, prop.a));
    }
    col *= vec3(1.06, 0.96, 0.8);
    float fres = pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 4.0);
    col = mix(col, vec3(0.82, 0.9, 1.0), 0.04 + 0.3 * fres);
    sampledDiffuseColor = vec4(col, 1.0);
  }
  diffuseColor *= sampledDiffuseColor;
`;
};

/** Turns a lit window's painted view into a room behind the glass. */
export const interiorMapped = (m: THREE.MeshBasicMaterial, kind: RoomKind, alongUv: number | null = null): THREE.MeshBasicMaterial => {
  const props = roomProps(kind);
  if (props === null) return m;
  const wall = roomWall(kind) ?? m.map;
  m.onBeforeCompile = (shader) => {
    shader.uniforms['uProps'] = { value: props };
    shader.uniforms['uWall'] = { value: wall };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvIWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIWorld;\nuniform sampler2D uProps;\nuniform sampler2D uWall;')
      .replace('#include <map_fragment>', fragment(kind, alongUv));
  };
  m.customProgramCacheKey = () => `interior-${kind}-${alongUv ?? 'flat'}`;
  return m;
};
