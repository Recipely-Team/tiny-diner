import type * as THREE from 'three';

/**
 * Windows you can look into (owner 2026-12-10: "I want the window view to seem 3D — you can calculate
 * and make a texture for them"): interior mapping, the trick big open-world games use for thousands
 * of windows. Behind each window pane the fragment shader casts the view ray into an imaginary box
 * room and colours whatever it hits — the back wall (the painted view), the side walls, a floor and a
 * lit ceiling — so the room shifts with parallax as you walk past, with no geometry at all.
 *
 * @remarks
 * - Added to the pane's own `MeshBasicMaterial` (`onBeforeCompile`), so the static merge, fog and
 *   the logarithmic depth buffer work as before and the windows still cost one draw a kind.
 * - The pane's frame is rebuilt per pixel from screen-space derivatives (world position and UV), so
 *   it works on merged geometry with no tangents: one room per UV tile, depth `DEPTH` × its width.
 * - A few dozen ALU ops a window pixel, no extra texture reads beyond three; fine on phones.
 */
export type RoomKind = 'diner' | 'home' | 'shop';

const DEPTH = 0.75;
const FLOORS: Record<RoomKind, string> = {
  // Red-and-cream checkerboard tiles.
  diner: 'mod(floor(hit.x * 5.0) + floor(hit.z * 5.0), 2.0) < 1.0 ? vec3(0.78, 0.2, 0.17) : vec3(0.98, 0.92, 0.8)',
  // Warm floorboards running into the room.
  home: 'vec3(0.62, 0.42, 0.25) * (0.85 + 0.15 * step(0.5, fract(hit.x * 4.0)))',
  shop: 'vec3(0.66, 0.5, 0.34) * (0.88 + 0.12 * step(0.5, fract(hit.x * 3.0)))',
};

const fragment = (kind: RoomKind): string => `
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec3 dp1 = dFdx(vIWorld);
  vec3 dp2 = dFdy(vIWorld);
  vec2 du1 = dFdx(vMapUv);
  vec2 du2 = dFdy(vMapUv);
  vec3 ng = cross(dp1, dp2);
  float area = length(ng);
  if (area > 1e-10) {
    vec3 N = ng / area;
    vec3 V = normalize(vIWorld - cameraPosition);
    if (dot(N, V) > 0.0) N = -N;
    vec3 q2 = cross(dp2, N);
    vec3 q1 = cross(N, dp1);
    float det = dot(dp1, q2);
    vec3 gU = (q2 * du1.x + q1 * du2.x) / det;
    vec3 gV = (q2 * du1.y + q1 * du2.y) / det;
    float tile = 1.0 / max(length(gU), 1e-4);
    vec3 d = vec3(dot(V, gU), dot(V, gV), max(dot(V, -N), 0.05) / (${DEPTH.toFixed(2)} * tile));
    d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
    vec3 p0 = vec3(fract(vMapUv), 0.0);
    vec3 far = (step(0.0, d) - p0) / d;
    far.z = 1.0 / d.z;
    float t = min(min(far.x, far.y), far.z);
    vec3 hit = clamp(p0 + d * t, 0.0, 1.0);
    vec3 col;
    if (t == far.z) {
      col = texture2D(map, hit.xy).rgb;
    } else if (t == far.x) {
      col = texture2D(map, vec2(0.04, hit.y)).rgb * (0.78 + 0.1 * hit.y);
    } else if (d.y < 0.0) {
      col = ${FLOORS[kind]};
    } else {
      col = texture2D(map, vec2(hit.x, 0.97)).rgb * 1.08;
      col += vec3(1.0, 0.8, 0.45) * 0.5 * smoothstep(0.32, 0.0, distance(hit.xz, vec2(0.5, 0.45)));
    }
    col *= mix(1.04, 0.7, hit.z) * vec3(1.06, 0.96, 0.8);
    float fres = pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 4.0);
    col = mix(col, vec3(0.82, 0.9, 1.0), 0.04 + 0.3 * fres);
    sampledDiffuseColor = vec4(col, 1.0);
  }
  diffuseColor *= sampledDiffuseColor;
`;

/** Turns a lit window's painted view into a room behind the glass. */
export const interiorMapped = (m: THREE.MeshBasicMaterial, kind: RoomKind): THREE.MeshBasicMaterial => {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvIWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIWorld;')
      .replace('#include <map_fragment>', fragment(kind));
  };
  m.customProgramCacheKey = () => `interior-${kind}`;
  return m;
};
