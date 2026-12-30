import * as THREE from 'three';
import type { Engine } from './Engine';
import type { Actor } from './Actor';
import { CATALOG, getDef } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';
import { GARDENS, GARDEN_BY_ID, bedOf, gardenOf, gardenOn, growGarden, roomOf, type Bed, type Garden, type Sowing } from 'world-engine/biomes/gardens';
import type { PlantHit } from 'world-engine/cover/Planting';
import { GROUND_TYPES } from 'world-engine/land/groundTypes';
import { isSeaFloor } from 'world-engine/land/landforms';
import { clamp, smoothstep } from 'world-engine/core/util';

export interface PlantBrush {
  /** what it plants: `here` for what lives in this habitat, the id of a garden or another habitat, or the asset id of one kind of plant */
  what: string;
  /** how thickly things grow, and how large: 1 as in nature */
  thick: number; size: number;
  /** it takes plants out instead: all of them, or the chosen kind only */
  erase: boolean;
}

/** what keeps to one spot and can be planted by the hundred: plants, fungi, rocks, and the animals of the sea bed that never leave their place */
export const plantable = (d: AssetDef) => d.loco === 'sessile' && !d.base && d.family !== 'structure' && d.group !== 'Groves' && (d.water !== 'surface' || d.category === 'plants') && ['plants', 'fungi', 'land', 'animals'].includes(d.category);
/** the kinds to choose from for a biome, on land or on the bed of the sea (rocks for both) */
export function plantKinds(biome: string, sea: boolean): AssetDef[] {
  const wet = (d: AssetDef) => d.water === 'bed', list = CATALOG.filter((d) => plantable(d) && (d.category === 'land' ? sea || !wet(d) : wet(d) === sea));
  const here = list.filter((d) => d.biomes.includes(biome));
  return here.length > 5 ? here : list;
}

/**
 * What is planted: the brush that plants a whole habitat's mix or a single kind where it can live, the planting of a
 * selected area, and single plants picked out by hand. Planted things are drawn all together, so there can be
 * thousands; one that is lifted out becomes an object like any other, to move, label and code.
 */
export class Gardener {
  brush: PlantBrush = { what: 'here', thick: 1, size: 1, erase: false };
  /** the planted thing picked in Build mode */
  picked: PlantHit | null = null;
  private seed = 1;
  private stroke: { last: THREE.Vector3 | null; wait: number; at: THREE.Vector3; n: number } | null = null;

  constructor(private e: Engine) {}
  private get plants() { return this.e.scenery.plants; }

  /** the garden of this habitat and land (a blank diorama has none of its own, so it takes one that suits its land) */
  private get here(): Garden { const { biome } = this.e.doc, t = this.e.terrain; return gardenOn(biome !== 'blank' ? biome : t && isSeaFloor(t) ? 'reef' : 'grassland', t?.gen?.recipe.paint); }
  /** the mix the brush plants (null: it plants one kind) */
  get garden(): Garden | null { const { what } = this.brush; return what.includes('/') ? null : what === 'here' ? this.here : GARDEN_BY_ID[what] ?? gardenOf(what); }
  /** the mixes there are to choose from: what lives here, and the gardens of the sea or, on dry land, of rivers, lakes and beaches */
  gardens(sea: boolean): Garden[] {
    const { here } = this, own = { ...here, id: 'here', name: 'What lives here' }, inSea = !!GARDEN_BY_ID[here.id] && !here.land;
    return [...(!sea || inSea ? [own] : []), ...GARDENS.filter((g) => !g.land === sea && g.id !== here.id)];
  }
  private beds(): Bed[] {
    const k = this.brush.size, beds = this.garden?.beds ?? [bedOf(this.brush.what)], by = (v?: [number, number]): [number, number] | undefined => v && [v[0] * k, v[1] * k];
    return k === 1 ? beds : beds.map((b) => ({ ...b, s: by(b.s ?? [0.85, 1.2]), reach: by(b.reach) }));
  }
  choose(patch: Partial<PlantBrush>) {
    Object.assign(this.brush, patch);
    this.ready();
    this.e.changed(false);
  }
  /** the brush is taken up: its plants are made ready, so that they show the moment they are planted */
  ready() {
    const kinds = this.beds().flatMap((b) => (b.colours ?? [null]).map((colour) => ({ asset: b.asset, params: colour ? { ...b.params, colour } : b.params })));
    if (!this.brush.erase) void this.plants.prepare(kinds, kinds.length <= 40);
  }

  /* ---------------- the brush ---------------- */
  start(p: THREE.Vector3) {
    this.stroke = { last: null, wait: 0, at: p.clone(), n: 0 };
    this.seed = Math.floor(Math.random() * 1e6);
  }
  /** called every frame while the brush is held down at a point: moving on plants more, and so does staying, until there is no room left */
  paint(p: THREE.Vector3, dt: number) {
    const s = this.stroke, r = this.e.brush.radius;
    if (!s) return;
    s.wait -= dt;
    if (s.last && p.distanceTo(s.last) < r * 0.45 && s.wait > 0) return;
    const first = !s.last;
    s.last = p.clone(); s.wait = 0.45;
    s.n += this.brush.erase ? this.weed(p, r) : this.sow(p, r, first);
  }
  end() {
    const s = this.stroke;
    this.stroke = null;
    if (s && !s.n && !this.brush.erase) this.e.toast(this.why(s.at));
    return s?.n ?? 0;
  }
  private sow(p: THREE.Vector3, r: number, first: boolean): number {
    const t = this.e.terrain;
    if (!t) return 0;
    const rect = { minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r }, taken = this.standing(rect), beds = this.beds(), seed = ++this.seed;
    // a tap plants one of a single kind, right there; from then on, and with a mix, what the brush covers fills up
    const add = first && !this.garden
      ? growGarden(t, [{ ...beds[0], n: 4e6, clump: 0 }], { seed, room: 0.35, rect: { minX: p.x - 0.02, maxX: p.x + 0.02, minZ: p.z - 0.02, maxZ: p.z + 0.02 }, taken, most: 1 })
      : growGarden(t, beds, { seed, amount: this.brush.thick * 1.1, rect, taken, within: (x, z) => 1 - smoothstep(0.6, 1, Math.hypot(x - p.x, z - p.z) / r) });
    if (add.length) void this.plants.change(add);
    return add.length;
  }
  private weed(p: THREE.Vector3, r: number): number {
    const one = this.garden ? null : this.brush.what, out = new Set<number>(), { plants, kinds } = this.plants;
    plants.forEach((q, i) => { if (Math.hypot(q.x - p.x, q.z - p.z) < r && (!one || kinds[q.kind].asset === one)) out.add(i); });
    if (out.size) void this.plants.change([], out);
    return out.size;
  }
  /** what stands in (and near) a part of the land already, and how much room it takes */
  private standing(r: Sowing['rect'], m = 3): NonNullable<Sowing['taken']> {
    const { plants, kinds } = this.plants, inside = (x: number, z: number) => !r || (x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m), out: NonNullable<Sowing['taken']> = [];
    for (const q of plants) if (inside(q.x, q.z)) out.push({ x: q.x, z: q.z, ...roomOf(kinds[q.kind].asset, q.size) });
    for (const a of this.e.actorList) if (inside(a.root.position.x, a.root.position.z) && a.lift < 0.6 && a.def.category !== 'sky') out.push({ x: a.root.position.x, z: a.root.position.z, r: Math.max(0.3, a.radius * 0.85) });
    return out;
  }
  /** why nothing grew where the brush was, for the student */
  private why(p: THREE.Vector3): string {
    const t = this.e.terrain!, wl = t.levelAt(p.x, p.z), over = wl === null ? -99 : wl - t.heightAt(p.x, p.z), beds = this.beds(), one = this.garden ? null : getDef(this.brush.what)?.name;
    const deep = beds.filter((b) => !b.deep || (over >= b.deep[0] && over <= b.deep[1])), least = Math.min(...beds.map((b) => b.deep?.[0] ?? -99)), most = Math.max(...beds.map((b) => b.deep?.[1] ?? 99));
    if (!deep.length) {
      if (over < least) return over <= 0 ? `${one ?? 'These'}: this grows under water, and this spot is dry.` : `${one ?? 'These'}: too shallow here. It takes at least ${least.toFixed(1)} m of water.`;
      return most <= 0.6 ? `${one ?? 'These'}: this grows on dry land, not under water.` : `${one ?? 'These'}: too deep here. It lives in water up to ${Math.round(most)} m deep.`;
    }
    const ground = t.groundAt(p.x, p.z), on = deep.filter((b) => !Object.keys(b.on).length || b.on[ground.id]);
    if (!on.length) {
      const likes = new Map<string, number>();
      for (const b of deep) for (const [g, k] of Object.entries(b.on)) likes.set(g, (likes.get(g) ?? 0) + k * b.n);
      const names = [...likes].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => GROUND_TYPES.find((x) => x.id === g)?.name.toLowerCase()).filter(Boolean);
      return `Nothing here grows on ${ground.name.toLowerCase()}. Paint some ${names.join(' or ')} first (🎨 Paint).`;
    }
    return 'There is no room left here, or the ground is too steep.';
  }

  /* ---------------- areas ---------------- */
  /** plants part of the land with a garden, in place of what is planted there */
  async fill(garden: Garden, sowing: Sowing) {
    const t = this.e.terrain;
    if (!t) return;
    const { plants } = this.plants, out = new Set<number>(), { rect, within } = sowing;
    plants.forEach((q, i) => { if ((!rect || (q.x > rect.minX && q.x < rect.maxX && q.z > rect.minZ && q.z < rect.maxZ)) && (!within || within(q.x, q.z) > 0.5)) out.add(i); });
    const taken = this.standing(rect).filter((o) => !plants.some((q, i) => out.has(i) && q.x === o.x && q.z === o.z));
    await this.plants.change(growGarden(t, garden.beds, { ...sowing, taken }), out);
  }

  /* ---------------- single plants ---------------- */
  /** marks a planted thing (null: none) */
  pick(hit: PlantHit | null) {
    if (!hit && !this.picked) return;
    this.picked = hit;
    this.ring();
    this.e.changed(false);
  }
  /** the ring on the ground round the picked plant */
  ring() { const h = this.picked; this.e.land.setCursor(h && { x: h.plant.x, z: h.plant.z, rx: clamp(h.r * 0.9, 0.18, 6), color: '#ffd84a' }); }
  /** where a planted thing stands */
  spot(h: PlantHit) { return new THREE.Vector3(h.plant.x, h.y, h.plant.z); }
  /** how many of a kind are planted */
  count(asset: string) { return this.plants.tally().get(asset) ?? 0; }
  /** lifts a plant out: from now on it is an object of its own */
  async lift(hit: PlantHit): Promise<Actor | null> {
    const e = this.e, { plant: p, asset, params } = hit;
    e.pushUndo();
    this.pick(null);
    const a = await e.addActor(asset, new THREE.Vector3(p.x, hit.y, p.z), { params: { ...params }, rotY: p.turn, lift: 0 }, false);
    if (a) {
      // (as an object it may be shown larger than life: it keeps the size it was planted at)
      a.root.scale.setScalar(p.size / (a.model?.exhibitScale || 1));
      a.syncLabel();
      e.commitTransform(a);
      e.select(a.id);
    }
    await this.plants.change([], new Set([hit.index]));
    e.changed();
    return a;
  }
  /** takes a plant out, or (`all`) every one of its kind */
  async remove(hit: PlantHit, all = false) {
    const { plants, kinds } = this.plants, out = new Set<number>();
    plants.forEach((q, i) => { if (all ? kinds[q.kind].asset === hit.asset : i === hit.index) out.add(i); });
    this.e.pushUndo();
    this.pick(null);
    await this.plants.change([], out);
    this.e.changed();
  }
  /** the planted thing of a kind that is nearest to the middle of the view */
  nearest(asset: string): PlantHit | null {
    const { plants, kinds } = this.plants, c = this.e.controls.target;
    let best = -1, d = Infinity;
    plants.forEach((q, i) => { const k = kinds[q.kind].asset === asset ? Math.hypot(q.x - c.x, q.z - c.z) : Infinity; if (k < d) { d = k; best = i; } });
    return best < 0 ? null : this.plants.at(best);
  }
}
