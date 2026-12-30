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

