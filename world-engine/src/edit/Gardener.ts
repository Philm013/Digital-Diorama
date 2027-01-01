import * as THREE from 'three';
import type { LandHost } from './host.ts';
import { CATALOG, getDef } from '../assets/catalog.ts';
import type { AssetDef } from '../assets/types.ts';
import { GARDENS, GARDEN_BY_ID, bedOf, gardenOf, gardenOn, growGarden, roomOf, type Bed, type Garden, type Planted, type Sowing } from '../biomes/gardens.ts';
import type { PlantHit } from '../cover/Planting.ts';
import { GROUND_TYPES } from '../land/groundTypes.ts';
import { isSeaFloor } from '../land/landforms.ts';
import { clamp, smoothstep } from '../core/util.ts';

export interface PlantBrush {
  /** what it plants: `here` for what lives in this habitat, the id of a garden or another habitat, or the asset id of one kind of plant */
  what: string;
  /** how thickly things grow, and how large: 1 as in nature */
  thick: number; size: number;
  /** it takes plants out instead: all of them, or the chosen kind only */
  erase: boolean;
}

/** what keeps to one spot and can be planted by the hundred: plants, fungi, rocks, and the animals of the sea bed that never leave their place (but for those one would need a microscope to see) */
export const plantable = (d: AssetDef) => d.loco === 'sessile' && !d.base && d.family !== 'structure' && !['Groves', 'Microscopic'].includes(d.group) && (d.water !== 'surface' || d.category === 'plants') && ['plants', 'fungi', 'land', 'animals'].includes(d.category);
/** whether it is found on this side: on land, or on the bed of the sea (rocks are found on both) */
const plantOn = (d: AssetDef, sea: boolean) => plantable(d) && (d.category === 'land' ? sea || d.water !== 'bed' : (d.water === 'bed') === sea);
/** the kinds to choose from for a habitat (or for whatever `home` lets in), on land or on the bed of the sea: its own, or all of them where it has few that live there */
export function plantKinds(home: string | ((d: AssetDef) => boolean), sea: boolean): AssetDef[] {
  const list = CATALOG.filter((d) => plantOn(d, sea)), here = list.filter(typeof home === 'string' ? (d) => d.biomes.includes(home) : home);
  return here.filter((d) => d.category !== 'land').length > 5 ? here : list;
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

  constructor(private e: LandHost) {}
  private get plants() { return this.e.scenery.plants; }

  /** the garden of this habitat and land (a blank world has none of its own, so it takes one that suits its land) */
  private get here(): Garden { const { doc: { biome }, terrain: t, gardens } = this.e; return gardens?.here ?? gardenOn(biome !== 'blank' ? biome : t && isSeaFloor(t) ? 'reef' : 'grassland', t?.gen?.recipe.paint); }
  /** the mix that something stands for (null: it is one kind of plant) */
  private mix(what: string): Garden | null { return what.includes('/') ? null : what === 'here' ? this.here : this.e.gardens?.kinds.find((g) => g.id === what) ?? GARDEN_BY_ID[what] ?? gardenOf(what); }
  /** the mix the brush plants (null: it plants one kind) */
  get garden(): Garden | null { return this.mix(this.brush.what); }
  /** the mixes there are to choose from: what lives here, and the gardens of the sea or, on dry land, of rivers, lakes and beaches (in a land with gardens of its own: those) */
  gardens(sea: boolean): Garden[] {
    const { here } = this, { gardens } = this.e, own = { ...here, id: 'here', name: 'What lives here' }, inSea = !!gardens || (!!GARDEN_BY_ID[here.id] && !here.land);
    return [...(!sea || inSea ? [own] : []), ...(gardens?.kinds ?? GARDENS).filter((g) => !g.land === sea && g.id !== here.id)];
  }
  /** turns to what grows on land, or on the bed of the sea: a choice that has no place there gives way to the first mix that has */
  turnTo(sea: boolean) {
    const { what } = this.brush, one = getDef(what), mixes = this.gardens(sea);
    if (one ? !plantOn(one, sea) : !mixes.some((m) => m.id === what) && (sea || !this.mix(what)?.land)) this.choose({ what: mixes[0].id });
  }
  private beds(what = this.brush.what, k = this.brush.size): Bed[] {
    const beds = this.mix(what)?.beds ?? [bedOf(what)], by = (v?: [number, number]): [number, number] | undefined => v && [v[0] * k, v[1] * k];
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
    const { what, thick, size } = this.brush, seed = ++this.seed;
    // a tap plants one of a single kind, right there; from then on, and with a mix, what the brush covers fills up
    return first && !this.garden
      ? this.setAt(what, [[p.x, p.z]], { size, seed }).n
      : this.sowIn(what, { thick, size, seed, rect: { minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r }, within: (x, z) => 1 - smoothstep(0.6, 1, Math.hypot(x - p.x, z - p.z) / r) }).n;
  }
  private weed(p: THREE.Vector3, r: number): number { return this.clearIn((x, z) => Math.hypot(x - p.x, z - p.z) < r, this.garden ? undefined : this.brush.what).n; }
  /** what stands in (and near) a part of the land already, and how much room it takes */
  private standing(r: Sowing['rect'], m = 3): NonNullable<Sowing['taken']> {
    const { plants, kinds } = this.plants, inside = (x: number, z: number) => !r || (x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m), out: NonNullable<Sowing['taken']> = [];
    for (const q of plants) if (inside(q.x, q.z)) out.push({ x: q.x, z: q.z, ...roomOf(kinds[q.kind].asset, q.size) });
    for (const s of this.e.standing()) if (inside(s.x, s.z)) out.push(s);
    return out;
  }
  /** the trees and shrubs that one walks round: where each stands, and how far its stem or its low branches are in the way */
  trees(): { x: number; z: number; r: number; foot: number; tall: number }[] {
    const { plants, kinds } = this.plants;
    return plants.map((q) => ({ x: q.x, z: q.z, ...roomOf(kinds[q.kind].asset, q.size) })).filter((p) => p.tall > 1.5);
  }
  /** why nothing grew where the brush was, in words for the user */
  why(p: { x: number; z: number }, what = this.brush.what): string {
    const t = this.e.terrain!, wl = t.levelAt(p.x, p.z), over = wl === null ? -99 : wl - t.heightAt(p.x, p.z), beds = this.beds(what), def = getDef(what), one = def?.name;
    const deep = beds.filter((b) => !b.deep || (over >= b.deep[0] && over <= b.deep[1])), least = Math.min(...beds.map((b) => b.deep?.[0] ?? -99)), most = Math.max(...beds.map((b) => b.deep?.[1] ?? 99));
    if (!deep.length) {
      if (over < least) return over <= 0 ? `${one ?? 'These'}: this ${def?.water === 'surface' ? 'floats on water' : 'grows under water'}, and this spot is dry.` : `${one ?? 'These'}: too shallow here. It takes at least ${least.toFixed(1)} m of water.`;
      return most <= 0.15 ? `${one ?? 'These'}: this grows on dry land, not under water.` : `${one ?? 'These'}: too deep here. It lives in water up to ${most < 1.5 ? most.toFixed(1) : Math.round(most)} m deep.`;
    }
    const ground = t.groundAt(p.x, p.z), on = deep.filter((b) => !Object.keys(b.on).length || b.on[ground.id]);
    if (!on.length) {
      const likes = new Map<string, number>();
      for (const b of deep) for (const [g, k] of Object.entries(b.on)) likes.set(g, (likes.get(g) ?? 0) + k * b.n);
      const names = [...likes].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => GROUND_TYPES.find((x) => x.id === g)?.name.toLowerCase()).filter(Boolean);
      return `Nothing here grows on ${ground.name.toLowerCase()}. Paint some ${names.join(' or ')} first (🎨 Paint).`;
    }
    const crown = getDef(what) && roomOf(what, this.brush.size);
    if (crown && crown.tall > 2 && (Math.abs(p.x) > t.width / 2 - crown.r || p.z < crown.r - t.depth / 2)) return `${one}: too near the edge of the land for its crown.`;
    if (crown && this.plants.blocked(what, p.x, p.z, this.brush.size)) return `${one}: something stands there, or a building so near that it would grow into it.`;
    return 'There is no room left here, or the ground is too steep.';
  }

  /* ---------------- parts of the land ---------------- */
  /** plants some and takes some out: how many that is, and when it shows (the land holds them at once) */
  private replace(add: Planted[], out?: Set<number>) { return { n: add.length + (out?.size ?? 0), wait: add.length || out?.size ? this.plants.change(add, out) : Promise.resolve() }; }
  /** plants a mix, or one kind, in part of the land, among what grows there already */
  sowIn(what: string, { thick = 1, size = 1, ...where }: { thick?: number; size?: number } & Pick<Sowing, 'seed' | 'rect' | 'within'>) {
    return this.replace(growGarden(this.e.terrain!, this.beds(what, size), { ...where, amount: thick * 1.1, taken: this.standing(where.rect) }));
  }
  /** plants one of a kind at each point; `left` are those where it cannot grow or something stands already */
  setAt(kind: string, points: readonly (readonly [x: number, z: number])[], { size = 1, seed }: { size?: number; seed: number }) {
    const [bed] = this.beds(kind, size), add: Planted[] = [];
    const left = points.filter(([x, z], i) => {
      if (this.plants.blocked(kind, x, z, size)) return true;
      const rect = { minX: x - 0.02, maxX: x + 0.02, minZ: z - 0.02, maxZ: z + 0.02 }, taken = [...this.standing(rect), ...add.map((p) => ({ x: p.x, z: p.z, ...roomOf(p.asset, p.size) }))];
      const [one] = growGarden(this.e.terrain!, [{ ...bed, n: 4e6, clump: 0 }], { seed: seed + i, room: 0.35, rect, taken, most: 1 });
      if (one) add.push(one);
      return !one;
    });
    return { ...this.replace(add), left };
  }
  /** takes out what is planted where `inside` says, or one kind of it */
  clearIn(inside: (x: number, z: number) => boolean, kind?: string) {
    const out = new Set<number>(), { plants, kinds } = this.plants;
    plants.forEach((q, i) => { if ((!kind || kinds[q.kind].asset === kind) && inside(q.x, q.z)) out.add(i); });
    return this.replace([], out);
  }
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
  async lift(hit: PlantHit) {
    const { e } = this, { plant: p, asset, params } = hit;
    e.pushUndo();
    this.pick(null);
    await e.setFree({ asset, params: { ...params }, x: p.x, y: hit.y, z: p.z, turn: p.turn, size: p.size });
    await this.plants.change([], new Set([hit.index]));
    e.changed();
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
    const { plants, kinds } = this.plants, c = this.e.scenery.target;
    let best = -1, d = Infinity;
    plants.forEach((q, i) => { const k = kinds[q.kind].asset === asset ? Math.hypot(q.x - c.x, q.z - c.z) : Infinity; if (k < d) { d = k; best = i; } });
    return best < 0 ? null : this.plants.at(best);
  }
}
