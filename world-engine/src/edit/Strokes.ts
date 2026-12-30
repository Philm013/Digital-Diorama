import type * as THREE from 'three';
import { autoPaintBrush, landLay, styleForBiome } from '../land/landforms.ts';
import type { LandHost } from './host.ts';

/**
 * The brushes that are held down on the land: they raise, dig, smooth, level and roughen it, paint its ground and plant
 * it. The app calls `at` every frame while the pointer is down, so holding still keeps building (or digging), like an
 * airbrush.
 */
export class Strokes {
  /** the height a levelling stroke began at, which it brings the land to */
  private level = 0;
  /** what painting by the shape of the land needs to know of it, worked out once a stroke */
  private lay: ReturnType<typeof landLay> | null = null;

  constructor(private e: LandHost) {}
  private get style() { return styleForBiome(this.e.doc.biome); }

  begin(p: THREE.Vector3) {
    const { e } = this, { tool, ground } = e.brush;
    e.pushUndo();
    this.level = p.y;
    if (tool === 'plant') e.garden.start(p);
    this.lay = e.terrain && tool === 'paint' && ground < 0 ? landLay(e.terrain, this.style) : null;
  }

  at(p: THREE.Vector3, dt: number) {
    const { e } = this, t = e.terrain, { tool, radius: r, strength, ground } = e.brush;
    if (!t || !tool || tool === 'stamp' || tool === 'area') return;
    if (tool === 'plant') { e.garden.paint(p, dt); return; }
    if (tool === 'paint') { t.rebuild(ground < 0 && this.lay ? autoPaintBrush(t, this.style, p.x, p.z, r, this.lay, t.seed) : t.paintAt(Math.max(0, ground), p.x, p.z, r)); return; }
    t.rebuild(t.sculpt(tool, p.x, p.z, r, strength * dt * 16, this.level));
    e.scenery.landMoved(p.x, p.z, r);
    e.reground({ minX: p.x - r - 0.5, maxX: p.x + r + 0.5, minZ: p.z - r - 0.5, maxZ: p.z + r + 0.5 }, false);
  }

  end() {
    const { e } = this, { tool } = e.brush;
    this.lay = null;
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
