import * as THREE from 'three';

export * from './math.ts';
export const uid = (prefix = 'o') => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** a copy of a material with what is patched into its shader (the weather, the water, photographs, a rig's own), which three's clone leaves behind */
export function cloneMaterial<T extends THREE.Material>(m: T): T {
  const c = m.clone() as T;
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  c.onBeforeRender = m.onBeforeRender;
  if (m.defines) c.defines = { ...m.defines };
  return c;
}

type Patch = Pick<THREE.Material, 'onBeforeCompile' | 'customProgramCacheKey'>;
/** a patch of the world's: what was on the material before it, and whether it is the weather's (sky/surface.ts) */
export type WorldPatch = THREE.Material['onBeforeCompile'] & { before?: Patch; weather?: true };
/** the patch that is on a material now (three's own key is the text of the patch, which has to be this one) */
function patchOn(m: THREE.Material): Patch {
  const { onBeforeCompile, customProgramCacheKey: key } = m;
  return { onBeforeCompile, customProgramCacheKey: key === THREE.Material.prototype.customProgramCacheKey ? () => onBeforeCompile.toString() : key.bind(m) };
}

/** Lets something of the world at a material's shader (its wind, its sea, its weather), after what the material carries already; `key` tells such shaders apart. */
export function letAt(material: THREE.Material, key: string, patch: THREE.Material['onBeforeCompile']): WorldPatch {
  const before = patchOn(material), now: WorldPatch = (shader, renderer) => { before.onBeforeCompile.call(material, shader, renderer); patch(shader, renderer); };
  now.before = before;
  material.onBeforeCompile = now;
  material.customProgramCacheKey = () => `${before.customProgramCacheKey()}|${key}`;
  material.needsUpdate = true;
  return now;
}

/**
 * What a model itself lets at its material's shader, if anything, as it is now: for a copy that gets the wind and the weather
 * in a way of its own. Models share materials, and the world may have been let at one of them, or will be later.
 */
export function ownPatch(material: THREE.Material): Patch | null {
  let own = patchOn(material);
  for (let before; (before = (own.onBeforeCompile as WorldPatch).before); ) own = before;
  return own.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || (own.onBeforeCompile as WorldPatch).weather ? null : own;
}

/** Dispose every geometry and (non-shared) material below an object. */
export function disposeObject(obj: THREE.Object3D, disposeMaterials = true) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (disposeMaterials && m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if ((mat as THREE.Material).userData?.shared) continue;
        for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
        mat.dispose();
      }
    }
  });
}

export function countTriangles(obj: THREE.Object3D) {
  let t = 0;
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry && o.visible) {
      const g = m.geometry;
      t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  return Math.round(t);
}

export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

