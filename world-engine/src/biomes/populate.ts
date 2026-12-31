import { boxOf } from '../assets/sizes.ts';
import { roomFor, seat, spotFor, type Standing } from '../land/seat.ts';
import { generateTerrain, scaleRecipe, type TerrainRecipe } from '../land/terrainGen.ts';
import { plantsDoc } from '../region/plants.ts';
import { gardenOn, growGarden, roomOf, type GardenLand } from './gardens.ts';
import { MAX_DEPTH, MAX_WIDTH, cellFor } from '../core/sizes.ts';
import type { BaseDoc, ItemDoc, Quality } from '../core/types.ts';
import { rng, uid, clamp } from '../core/util.ts';
import { getDef } from '../assets/catalog.ts';
import type { BiomeTemplate, Placement } from './types.ts';

/** the size a biome's land is made at when none is chosen (metres) */
export const DEFAULT_SIZE = { width: 40, depth: 28 };

/** the land a biome stands on: its document, and what a placement needs to know about it */
export interface BiomeLand {
  base: BaseDoc;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  groundAt(x: number, z: number): number;
  wetAt(x: number, z: number): boolean;
  /** the land as a garden needs to know it (none on a habitat tile) */
  soil: GardenLand | null;
}

/** habitat tiles take their size from their own parameters */
function sizedTileParams(p: Record<string, unknown>, size?: { width: number; depth: number }): Record<string, unknown> {
  if (!size) return { ...p };
  if ('size' in p) return { ...p, size: clamp(Math.round((size.width + size.depth) / 2 / 2) * 2, 16, 60) };
  if ('width' in p) return { ...p, width: clamp(Math.round(size.width * 0.75), 12, 60), depth: clamp(Math.round(size.depth * 0.75), 10, 40) };
  return { ...p };
}

/**
 * A biome's land at a size. Its rivers, ponds and hills are fitted to the size, on a grid fine enough to sculpt and
 * coarse enough to stay smooth; a biome that is a habitat tile gives the tile's parameters. With `around`, things that
 * stand there already, it is laid so that they stand on its ground (land/seat.ts); `own`: no other part of the land
 * comes to lie in the middle for that, because what goes with it has places of its own.
 */
export function landOf(biome: BiomeTemplate, size?: { width: number; depth: number }, recipe: TerrainRecipe | undefined = biome.terrain, around?: Standing[], own = false): BiomeLand {
  if (recipe) {
    const { width, depth } = roomFor(around ?? [], size ?? DEFAULT_SIZE, { width: MAX_WIDTH, depth: MAX_DEPTH }), sea = !!biome.env.underwater;
    const whole = { ...scaleRecipe(recipe, width, depth), cell: cellFor(width, depth) };
    let t = generateTerrain(whole);
    if (around) {
      const at = own ? null : spotFor(t, around, sea);
      if (at) { t.dispose(); t = generateTerrain({ ...whole, at }); }
      seat(t, around, sea);
    }
    const land: BiomeLand = {
      base: { kind: 'terrain', terrain: t.toDoc() },
      bounds: { minX: -t.width / 2, maxX: t.width / 2, minZ: -t.depth / 2, maxZ: t.depth / 2 },
      groundAt: (x, z) => t.heightAt(x, z),
      wetAt: (x, z) => t.isUnderwater(x, z, 0.05),
      soil: t,
    };
    // (its numbers stay readable: only what the graphics card holds of it goes)
    t.dispose();
    return land;
  }
  const p = sizedTileParams(biome.base!.params, size);
  const w = Number(p.size ?? p.width ?? 24), d = Number(p.size ?? p.depth ?? 24), under = !!biome.env.underwater;
  return {
    base: { kind: 'asset', asset: biome.base!.asset, params: p },
    bounds: { minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 },
    groundAt: () => 0,
    wetAt: () => under,
    soil: null,
  };
}

/**
 * Grows a biome's garden on its land, clear of the things that stand on it; `amount`: how thickly (1 as the garden says).
 * Someone who looks at the box from in front sees every animal and the things `around` its middle, and where there is
 * none yet, into a glade.
 */
export function plantLand(biome: BiomeTemplate, { base, soil }: BiomeLand, items: ItemDoc[] = [], amount = 1, seed = biome.terrain?.seed ?? 5, around: Standing[] = []) {
  if (!soil || base.kind !== 'terrain') return;
  const { width: W, depth: D } = soil, low = items.filter((i) => !(i.lift && i.lift > 0.6)), wide = (i: ItemDoc) => { const b = boxOf(i.asset); return (b ? Math.max(b[3] - b[0], b[5] - b[2]) : 1) * i.scale; };
  const plant = (i: ItemDoc) => getDef(i.asset)?.category === 'plants', back = 0.8 * W + 0.47 * D, seen = items.filter((i) => !plant(i)).map((i): [number, number, number] => [i.pos[0], i.pos[2], i.lift ?? 0]);
  for (const s of [...around].sort((a, b) => b.r - a.r).slice(0, 12)) seen.push([s.x, s.z, 0]);
  if (!seen.length) seen.push([-0.2 * W, 0.02 * D, 0], [0, 0.12 * D, 0], [0.2 * W, 0, 0]);
  const list = growGarden(soil, gardenOn(biome.id, base.terrain!.gen?.recipe.paint).beds, {
    seed, amount,
    taken: [...low.map((i) => ({ x: i.pos[0], z: i.pos[2], ...(plant(i) ? roomOf(i.asset, i.scale) : { r: Math.max(0.3, wide(i) * 0.42) }) })), ...around.map(({ x, z, r }) => ({ x, z, r: r + 0.15 }))],
    view: { eye: [0, 0.48 * back, 0.88 * back], spots: seen.map(([x, z, up]) => [x, soil.heightAt(x, z) + 0.6 + up, z]) },
  });
  if (list.length) base.plants = plantsDoc(list, soil.width, soil.depth);
}

/** the random numbers a biome scatters by: the same biome is laid out the same way every time */
const scatterOf = (biome: BiomeTemplate) => rng((biome.terrain?.seed ?? 5) * 101 + 7);

/**
 * Everything a biome places on its land, each thing with the placement it came from: at its fixed spot, or scattered
 * over the land or an area of it, on dry or wet ground, kept apart from what is there already (`around`: what the app has
 * standing there; a fixed spot on which such a thing stands stays free).
 */
export function populate(biome: BiomeTemplate, land: BiomeLand, quality: Quality, around: Standing[] = []): { item: ItemDoc; placement: Placement }[] {
  const R = scatterOf(biome), { bounds, groundAt, wetAt } = land;
  const placed: Standing[] = around.map(({ x, z, r }) => ({ x, z, r: r + 0.6 })), out: { item: ItemDoc; placement: Placement }[] = [];
  const names = new Map<string, number>();
  const nameFor = (n: string) => { const c = (names.get(n) ?? 0) + 1; names.set(n, c); return c === 1 ? n : `${n} ${c}`; };
  for (const pl of biome.placements) {
    if (pl.skipOnLow && quality === 'low') continue;
    const def = getDef(pl.asset);
    if (!def) { console.warn('Unknown asset in a biome:', pl.asset); continue; }
    const count = pl.count ?? 1;
    const spacing = pl.spacing ?? (def.category === 'plants' ? 1.5 : 1.2);
    for (let i = 0; i < count; i++) {
      let x = 0, z = 0;
      if (pl.at && count === 1) {
        [x, z] = pl.at;
        const b = boxOf(def.id), r = b ? Math.max(b[3] - b[0], b[5] - b[2]) * 0.4 : 0.5;
        if (around.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r)) continue;
      }
      else {
        let ok = false;
        for (let k = 0; k < 80 && !ok; k++) {
          if (pl.area) {
            const a = R() * Math.PI * 2, d = Math.sqrt(R()) * pl.area[2];
            x = pl.area[0] + Math.cos(a) * d; z = pl.area[1] + Math.sin(a) * d;
          } else if (pl.at) {
            x = pl.at[0] + (R() - 0.5) * spacing * 3; z = pl.at[1] + (R() - 0.5) * spacing * 3;
          } else {
            x = bounds.minX + 1.5 + R() * (bounds.maxX - bounds.minX - 3);
            z = bounds.minZ + 1.5 + R() * (bounds.maxZ - bounds.minZ - 3);
          }
          x = clamp(x, bounds.minX + 1, bounds.maxX - 1);
          z = clamp(z, bounds.minZ + 1, bounds.maxZ - 1);
          const wet = wetAt(x, z);
          const where = pl.where ?? 'any';
          if (where === 'dry' && (wet || wetAt(x + 0.8, z) || wetAt(x - 0.8, z) || wetAt(x, z + 0.8) || wetAt(x, z - 0.8))) continue;
          if (where === 'wet' && !wet) continue;
          if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < Math.max(p.r, spacing))) continue;
          ok = true;
        }
      }
      placed.push({ x, z, r: spacing });
      const scale = pl.scale === undefined ? 1 : Array.isArray(pl.scale) ? pl.scale[0] + R() * (pl.scale[1] - pl.scale[0]) : pl.scale;
      const flies = def.loco === 'fly';
      const lift = pl.lift ?? (flies ? 3.5 : def.loco === 'swim' || def.water === 'column' ? 1.2 : 0);
      out.push({
        placement: pl,
        item: {
          id: uid('a'), asset: def.id, name: nameFor(pl.name ?? def.name), params: { ...(pl.params ?? {}) },
          pos: [x, groundAt(x, z) + (flies ? lift : 0), z],
          rotY: pl.rotY ?? (R() - 0.5) * 2.4, scale, lift, grounded: pl.grounded ?? true,
        },
      });
    }
  }
  return out;
}
