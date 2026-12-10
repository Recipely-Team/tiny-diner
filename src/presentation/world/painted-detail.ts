import * as THREE from 'three';
import { detailTexture } from '@presentation/world/textures';

/**
 * Hand-painted surface detail for every toon part (owner 2026-12-10: "objects are too bad, they are
 * just colourful shapes"). A flat toon colour reads as a plastic primitive; stylised games paint
 * brush strokes, grain and soft dirt into every surface. One grey brush-and-grain map (painted by
 * ChatGPT, `detail.jpg`) is projected onto each part from the three world axes (triplanar, so it
 * needs no UVs and survives the static merge) and multiplies the part's own colour.
 *
 * @remarks
 * - **Soft grounding:** parts darken a little toward the ground (contact shade), the way painted
 *   game art fakes ambient occlusion; a part's top faces catch a touch more light.
 * - Only `MeshToonMaterial`: glows, glass and ink outlines (basic materials) stay clean.
 * - Runs after any custom shader hook already on the material (see-through, snow).
 */
/** Metres per repeat of the brush map (small enough to read on a lamp post, large enough not to buzz). */
const SCALE = 0.9;
/** How strongly the map darkens and lightens the colour (0 = flat toon). */
const STRENGTH = 0.55;

const uniforms = { uDetailMap: { value: null as THREE.Texture | null } };

const patched = new WeakSet<THREE.Material>();
const patch = (m: THREE.Material): void => {
  if (!(m instanceof THREE.MeshToonMaterial) || patched.has(m)) return;
  patched.add(m);
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    sh.uniforms['uDetailMap'] = uniforms.uDetailMap;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetP;\nvarying vec3 vDetN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  vDetP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vDetN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
  vDetP = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vDetN = normalize(mat3(modelMatrix) * objectNormal);
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetP;\nvarying vec3 vDetN;\nuniform sampler2D uDetailMap;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 w = pow(abs(vDetN), vec3(4.0));
  w /= (w.x + w.y + w.z + 1e-4);
  vec3 q = vDetP / ${SCALE.toFixed(2)};
  float d = texture2D(uDetailMap, q.zy).r * w.x + texture2D(uDetailMap, q.xz).r * w.y + texture2D(uDetailMap, q.xy).r * w.z;
  diffuseColor.rgb *= 1.0 + (d - 0.5) * ${STRENGTH.toFixed(2)};
  float ground = smoothstep(0.0, 0.9, vDetP.y);
  diffuseColor.rgb *= mix(0.86, 1.0, ground) * (1.0 + max(vDetN.y, 0.0) * 0.06);
}`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}|detail`;
  m.needsUpdate = true;
};

/** Paints every toon part under `root` (call after building, and again for parts added later). */
export const addPaintedDetail = (root: THREE.Object3D): void => {
  const tex = detailTexture();
  if (tex === null) return;
  uniforms.uDetailMap.value = tex;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material | THREE.Material[];
    for (const one of Array.isArray(m) ? m : [m]) patch(one);
  });
};
