import type * as THREE from 'three';
import type { GridRect, SculptTool, Terrain } from '../land/Terrain.ts';
import { autoPaintBrush, landLay, styleForBiome } from '../land/landforms.ts';
import type { LandHost } from './host.ts';

/**
 * The brushes that are held down on the land: they raise, dig, smooth, level and roughen it, paint its ground and plant
 * it. The app calls `at` every frame while the pointer is down, so holding still keeps building (or digging), like an
 * airbrush. A frame that comes late covers the whole way from the one before, so a quick stroke has no gaps on a slow
 * device either.
 */
export class Strokes {
  /** the height a levelling stroke began at, which it brings the land to */
  private level = 0;
  /** how far the stroke has come */
  private last: THREE.Vector3 | null = null;
  /** what painting by the shape of the land needs to know of it, worked out once a stroke */
  private lay: ReturnType<typeof landLay> | null = null;

  constructor(private e: LandHost) {}
  private get style() { return styleForBiome(this.e.doc.biome); }

  begin(p: THREE.Vector3) {
    const { e } = this, { tool, ground } = e.brush;
    e.pushUndo();
    this.level = p.y;
    this.last = p.clone();
    if (tool === 'plant') e.garden.start(p);
    this.lay = e.terrain && tool === 'paint' && ground < 0 ? landLay(e.terrain, this.style) : null;
  }

  at(p: THREE.Vector3, dt: number) {
    const { e } = this, t = e.terrain, { tool, radius: r } = e.brush;
    if (!t || !tool || tool === 'stamp' || tool === 'area') return;
    // (a pointer that jumps from the crest of a hill to the land behind it does not draw through the valley between)
    const from = this.last ?? p, far = Math.hypot(p.x - from.x, p.z - from.z), n = far < Math.max(4, r * 6) ? Math.max(1, Math.ceil(far / (r * 0.4))) : 1, done: GridRect[] = [];
    for (let i = 1; i <= n; i++) {
      const rect = this.touch(t, n > 1 ? from.clone().lerp(p, i / n) : p, dt / n);
      if (rect) done.push(rect);
    }
    this.last = p.clone();
    if (!done.length) return;
    t.rebuild({ i0: Math.min(...done.map((d) => d.i0)), i1: Math.max(...done.map((d) => d.i1)), j0: Math.min(...done.map((d) => d.j0)), j1: Math.max(...done.map((d) => d.j1)) });
    if (tool === 'paint') return;
    const [x, z, reach] = n > 1 ? [(from.x + p.x) / 2, (from.z + p.z) / 2, r + far / 2] : [p.x, p.z, r];
    e.scenery.landMoved(x, z, reach);
    e.reground({ minX: x - reach - 0.5, maxX: x + reach + 0.5, minZ: z - reach - 0.5, maxZ: z + reach + 0.5 }, false);
  }
  /** one dab of the brush, worth this much time; the part of the land it changed (planting changes none) */
  private touch(t: Terrain, p: THREE.Vector3, dt: number): GridRect | null {
    const { tool, radius: r, strength, ground } = this.e.brush;
    if (tool === 'plant') { this.e.garden.paint(p, dt); return null; }
    if (tool === 'paint') return ground < 0 && this.lay ? autoPaintBrush(t, this.style, p.x, p.z, r, this.lay, t.seed) : t.paintAt(Math.max(0, ground), p.x, p.z, r);
    return t.sculpt(tool as SculptTool, p.x, p.z, r, strength * dt * 16, this.level);
  }

  /** the stroke is done; `p` is where it was let go, if that is known: paint and plants reach as far */
  end(p?: THREE.Vector3 | null) {
    const { e } = this, { tool } = e.brush;
    if (p) this.at(p, 0);
    this.last = this.lay = null;
    if (!e.terrain) return;
    if (tool === 'plant') {
      if (!e.garden.end()) { e.dropUndo(); return; }
      e.scenery.moved();
    } else {
      e.scenery.landSettled();
      e.reground(null, true);
      e.scenery.moved();
      e.scenery.rebuildCover();
    }
    e.changed();
    e.emit({ type: 'land', tool: tool ?? 'brush' });
  }
}
