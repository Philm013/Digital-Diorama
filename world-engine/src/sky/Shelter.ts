import * as THREE from 'three';
import { AIR } from '../core/air.ts';
import { heightTarget, renderHeights } from '../land/topDown.ts';

/**
 * The shape of a world as the rain sees it: the highest surface over every spot, kept as a picture for the shaders. Snow
 * and rain land on roofs and treetops with it, and leave what lies under them dry.
 */
export class Shelter {
  private target: THREE.WebGLRenderTarget | null = null;
  private dirty = true;
  private wait = 0;

  constructor(private size = 1024) {}

  /** something moved, grew or went: look again */
  touch() { this.dirty = true; }

  /** redraws the picture when something changed (at most a few times a second) */
  update(renderer: THREE.WebGLRenderer, dt: number, needed: boolean, roots: () => THREE.Object3D[], b: { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number }) {
    this.wait -= dt;
    if (!needed || !this.dirty || this.wait > 0) return;
    this.dirty = false;
    this.wait = 0.3;
    const meshes: THREE.Mesh[] = [];
    for (const root of roots()) {
      root.updateWorldMatrix(true, true);
      const visit = (o: THREE.Object3D) => {
        if (!o.visible) return;
        const m = o as THREE.Mesh, mat = m.material as THREE.Material;
        if (m.isMesh && !Array.isArray(mat) && !(mat as THREE.ShaderMaterial).isShaderMaterial && !(mat.transparent && mat.opacity < 0.3)) meshes.push(m);
        for (const c of o.children) visit(c);
      };
      visit(root);
    }
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ, k = this.size / Math.max(w, d);
    const nx = Math.max(64, Math.round(w * k)), nz = Math.max(64, Math.round(d * k));
    this.target ??= heightTarget(nx, nz);
    if (this.target.width !== nx || this.target.height !== nz) this.target.setSize(nx, nz);
    const minY = b.bottom - 0.5, range = Math.max(4, b.top - b.bottom + 24);
    renderHeights(renderer, meshes, { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, minY, range }, this.target);
    AIR.weShelter.value = this.target.texture;
    AIR.weShelterBox.value.set(b.minX, b.minZ, 1 / w, 1 / d);
    AIR.weShelterY.value.set(minY, range, 1);
  }

  /** no shelter anywhere (an open world with nothing measured) */
  clear() { AIR.weShelterY.value.z = 0; this.dirty = true; }

  dispose() { this.clear(); this.target?.dispose(); this.target = null; AIR.weShelter.value = null; }
}
