import { clamp, lerp } from '../core/math.ts';
import { b64ToBytes } from '../core/types.ts';
import { CATALOG } from '../assets/catalog.ts';
import { feedsOn } from '../assets/foodweb.ts';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef } from '../assets/types.ts';
import { GROUND_INDEX as G } from '../land/groundTypes.ts';
import { Parts } from './grid.ts';
import { openLand } from './map.ts';
import { livesIn } from './natives.ts';
import { placeById, type Place } from './places.ts';
import { unpackPlants } from './plants.ts';
import { settlement } from './settle.ts';
import { levelOf } from './wildlife.ts';
import type { Region, RegionItem, RegionPlan } from './types.ts';
import { hinders, roomy, worksById } from './works.ts';

export type Aspect = 'realism' | 'accuracy' | 'cohesion' | 'balance' | 'variety';
/** something the review noticed: what is good, or what could be better and what would make it so */
export interface Finding {
  aspect: Aspect;
  good: boolean;
  text: string;
  /** a change of the plan that would help */
  fix?: { label: string; plan: Partial<RegionPlan> };
  /** where on the land it is, if it is one spot */
  at?: [number, number];
}
export interface Review {
  /** 0..100 */
  score: number;
  aspects: Record<Aspect, number>;
  findings: Finding[];
  /** the shares of the land */
  land: { water: number; woods: number; open: number; farmed: number; built: number; rock: number };
  counts: { plants: number; plantKinds: number; animals: number; animalKinds: number; buildings: number; buildingKinds: number; communities: number };
  /** the animals by what they live on: plant eaters, hunters, hunters of hunters */
  pyramid: [number, number, number];
  /** what it asks of the device: 1 easy … 3 needs a fast one */
  weight: 1 | 2 | 3;
}

const byId = new Map(CATALOG.map((d) => [d.id, d]));
/** buildings and things that belong in water or at its edge */
const WET = /pier|quay|boat|jetty|dinghy|mill|stilt|hide|bridge|canoe|raft|buoy|dock|lighthouse|swamp|duck/;
/** everything built that is at home in a country */
const builtIn = (p: Place) => new Set([...[...p.homes, ...p.heart, ...p.farm, ...p.outposts, ...p.yard, ...p.street, ...p.farmyard, ...p.works.flatMap((id) => worksById(id)?.things ?? [])].map((q) => q[0] as string), ...(p.rail ? ['building/railway-station', 'building/signal-box'] : [])]);
const has = (list: Place['wildlife'], id: string, where: string) => list.some((q) => q[0] === id && q[3] === where);
const several = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/**
 * Looks a large environment over the way someone who knows the country would: does the land behave like land, does
 * everything in it belong there, does it hang together, is any one thing too much, is there enough to discover. It reads
 * the finished document, so it can be asked again after every change someone makes by hand.
 */
export function reviewRegion(region: Region): Review {
  const { plan, terrain: t, items, zones } = region, roads = region.roads.filter((r) => r.kind !== 'rail'), place = placeById(plan.place), { g, h, paint, level } = openLand(t), S = Math.min(plan.width, plan.depth);
  const findings: Finding[] = [], points: Record<Aspect, [got: number, of: number]> = { realism: [0, 0], accuracy: [0, 0], cohesion: [0, 0], balance: [0, 0], variety: [0, 0] };
  /** counts one thing toward an aspect (`share` of it is as it should be), and says so when it is worth saying */
  const mark = (aspect: Aspect, weight: number, share: number, good: string | null, bad: Omit<Finding, 'aspect' | 'good'> | null, line = 0.8) => {
    const v = clamp(share, 0, 1);
    points[aspect][0] += v * weight; points[aspect][1] += weight;
    if (v >= line) { if (good) findings.push({ aspect, good: true, text: good }); } else if (bad) findings.push({ aspect, good: false, ...bad });
  };
  const plants = unpackPlants(b64ToBytes(region.plants.data), t.width, t.depth), kinds = region.plants.kinds.map((k) => byId.get(k.asset)), trees = kinds.map((d) => !!d && d.id.startsWith('tree/') && d.id !== 'tree/shrub');
  const animals = items.filter((i) => i.role === 'animal').map((i) => ({ i, d: byId.get(i.asset) })).filter((q): q is { i: RegionItem; d: AssetDef } => !!q.d), built = items.filter((i) => ['home', 'landmark', 'farm', 'work'].includes(i.role));
  const deepAt = (x: number, z: number) => { const k = g.near(x, z); return level(k) - h[k]; };

  // ---- what the land is made of
  const step = Math.max(1, Math.round(2 / g.cell)), CELL = 5, cx = Math.ceil(t.width / CELL), cz = Math.ceil(t.depth / CELL), shade = new Float32Array(cx * cz), cellOf = (x: number, z: number) => clamp(Math.floor((z + t.depth / 2) / CELL), 0, cz - 1) * cx + clamp(Math.floor((x + t.width / 2) / CELL), 0, cx - 1);
  let grown = 0, misplaced = 0;
  for (const p of plants) {
    const d = kinds[p.kind], b = d && boxOf(d.id), deep = deepAt(p.x, p.z);
    if (trees[p.kind] && b) { const r = (Math.max(b[3] - b[0], b[5] - b[2]) / 2) * p.size; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) shade[cellOf(p.x + a * CELL, p.z + c * CELL)] += (a || c ? 0.5 : 1) * Math.min(1, (r * r * 3.1) / (9 * CELL * CELL)) * 1.8; }
    if (!d?.living) continue;
    grown++;
    if (d.water ? deep < -0.6 : trees[p.kind] && deep > 0.9 && !/mangrove|cypress/.test(d.id)) misplaced++;
  }
  const farmed = new Uint8Array(cx * cz);
  for (const f of region.fields) { const c = Math.cos(f.turn), s = Math.sin(f.turn); for (let u = -f.w; u <= f.w; u += CELL * 0.7) for (let v = -f.d; v <= f.d; v += CELL * 0.7) farmed[cellOf(f.x + u * c + v * s, f.z - u * s + v * c)] = 1; }
  const share = { water: 0, woods: 0, open: 0, farmed: 0, built: 0, rock: 0 };
  let n = 0, cliffs = 0, soft = 0, low = Infinity, high = -Infinity;
  for (let j = 0; j < g.nz; j += step) for (let i = 0; i < g.nx; i += step) {
    const k = j * g.nx + i, x = g.x(k), z = g.z(k), p = paint[k];
    n++;
    if (level(k) - h[k] > 0.05) { share.water++; continue; }
    low = Math.min(low, h[k]); high = Math.max(high, h[k]);
    const steep = g.slope(h, x, z, 1.5);
    if (steep > 1.3) { cliffs++; if (![G.rock, G.cliff, G.ice, G.snow, G.scree, G[place.rock], G[place.scree], ...(plan.land === 'canyon' ? [G.redsand] : [])].includes(p)) soft++; }
    if (p === G[place.road]) share.built++;
    else if (farmed[cellOf(x, z)]) share.farmed++;
    else if (shade[cellOf(x, z)] > 0.45) share.woods++;
    else if (steep > 0.8 || p === G.rock || p === G.cliff) share.rock++;
    else share.open++;
  }
  for (const k of Object.keys(share) as (keyof typeof share)[]) share[k] /= n;

  // ---- realism: does the land behave like land?
  mark('realism', 2, 1 - (cliffs ? soft / cliffs : 0) * Math.min(1, cliffs / n / 0.02), cliffs / n > 0.004 ? 'Steep ground is bare rock, as it is in nature' : null, { text: 'Soil lies on slopes too steep to hold it', fix: { label: 'Soften the slopes', plan: { rugged: clamp(plan.rugged - 0.2, 0, 1) } } });
  const wild = plan.land === 'mountains' || plan.land === 'canyon' ? 0.4 : plan.land === 'dunes' || plan.land === 'wetland' || plan.land === 'plains' ? 0.04 : 0.16;
  mark('realism', 1, 1 - Math.max(0, cliffs / n - wild) / 0.2, null, { text: 'Much of the land is too steep to walk on', fix: { label: 'Lower the land', plan: { height: Math.round(plan.height * clamp(0.85 - (cliffs / n - wild) * 1.6, 0.5, 0.8)), rugged: clamp(plan.rugged - 0.1, 0, 1) } } });
  let steepest = 0, where: [number, number] | undefined;
  for (const r of roads) {
    // (ten metres at a time, measured along the way)
    const s = [0];
    for (let i = 1; i < r.path.length; i++) s.push(s[i - 1] + Math.hypot(r.path[i][0] - r.path[i - 1][0], r.path[i][1] - r.path[i - 1][1]));
    for (let i = 0, j = 0; j < r.path.length; j++) { while (s[j] - s[i + 1] >= 10) i++; if (s[j] - s[i] < 8) continue; const v = Math.abs(r.path[j][2] - r.path[i][2]) / (s[j] - s[i]) / (r.kind === 'path' ? 3 : r.kind === 'lane' ? 1.5 : 1); if (v > steepest) { steepest = v; where = [r.path[j][0], r.path[j][1]]; } }
  }
  if (roads.length) mark('realism', 1.5, 1 - Math.max(0, steepest - 0.165) / 0.15, 'Roads climb gently, the way real ones are laid', { text: `A road climbs ${Math.round(steepest * 100)} m in 100 m: too steep for a cart`, at: where, fix: { label: 'Gentler land', plan: { height: Math.round(plan.height * 0.8) } } });
  if (plan.rail) { const line = region.ways.some((w) => w.kind === 'rail'); mark('cohesion', 1, line ? 1 : 0, line ? 'A railway joins it to the country around' : null, { text: 'The railway found no way through this land', fix: { label: 'Gentler land', plan: { height: Math.round(plan.height * 0.7), rugged: clamp(plan.rugged - 0.2, 0, 1) } } }); }
  let wetFeet = 0, uneven = 0, wetOne: RegionItem | undefined, unevenOne: RegionItem | undefined;
  for (const i of built) {
    // (the railway's own buildings stand on its bank; the size that is known of them takes in a piece of track they are built without)
    if (i.asset.startsWith('thing/') || i.params?.track === false) continue;
    const b = boxOf(i.asset) ?? [-2, 0, -2, 2, 3, 2], c = Math.cos(i.rotY), s = Math.sin(i.rotY), y = i.y ?? g.at(h, i.x, i.z);
    let worst = 0, wet = 0;
    for (const u of [b[0] * 0.8, (b[0] + b[3]) / 2, b[3] * 0.8]) for (const v of [b[2] * 0.8, (b[2] + b[5]) / 2, b[5] * 0.8]) { const x = i.x + u * c + v * s, z = i.z - u * s + v * c; worst = Math.max(worst, Math.abs(g.at(h, x, z) - y)); if (deepAt(x, z) > 0.1) wet++; }
    if (WET.test(i.asset)) continue;
    if (wet) { wetFeet++; wetOne ??= i; } else if (worst > 1.1) { uneven++; unevenOne ??= i; }
  }
  const nameOf = (i?: RegionItem) => i?.name ?? byId.get(i?.asset ?? '')?.name ?? 'building';
  if (built.length) {
    mark('realism', 2, 1 - (wetFeet / built.length) * 3, null, { text: wetFeet === 1 ? `The ${nameOf(wetOne).toLowerCase()} ${/[^s]s$/.test(nameOf(wetOne)) ? 'stand' : 'stands'} in water` : `${wetFeet} buildings stand in water`, at: wetOne && [wetOne.x, wetOne.z] }, 0.99);
    mark('realism', 1.5, 1 - (uneven / built.length) * 2, 'Every building stands on dry, level ground', { text: uneven === 1 ? `The ground under the ${nameOf(unevenOne).toLowerCase()} is not level` : `${uneven} buildings stand on uneven ground`, at: unevenOne && [unevenOne.x, unevenOne.z] }, 0.99);
  }
  if (grown) mark('realism', 1.5, 1 - (misplaced / grown) * 12, 'Plants grow where their roots get what they need', { text: `${several(misplaced, 'plant stands', 'plants stand')} where it could not live: too wet or too dry` }, 0.9);

  // ---- accuracy: does everything belong here?
  const nativeBuilt = builtIn(place), alienPlants = [...new Set(kinds.filter((d): d is AssetDef => !!d && !!d.living && !livesIn(place, d)))], aliens = [...new Set(animals.map((a) => a.d).filter((d) => !livesIn(place, d)))], foreign = built.filter((i) => i.asset.startsWith('building/') && !nativeBuilt.has(i.asset));
  const names = (list: AssetDef[]) => { const q = list.slice(0, 3).map((d) => d.name); return q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}` : q[0]; };
  mark('accuracy', 2, 1 - alienPlants.length / 3, grown ? `All plants are native to ${place.where}` : null, { text: `${names(alienPlants)} ${alienPlants.length === 1 ? 'does' : 'do'} not grow wild in ${place.where}` }, 0.99);
  if (animals.length) mark('accuracy', 2, 1 - aliens.length / 3, `All animals live in ${place.where}`, { text: `${names(aliens)} ${aliens.length === 1 ? 'does' : 'do'} not live in ${place.where}` }, 0.99);
  if (built.length) mark('accuracy', 1, 1 - foreign.length / built.length, 'The buildings follow the building tradition of the country', { text: `${several(foreign.length, 'building comes', 'buildings come')} from another part of the world` }, 0.9);
  if (animals.length) {
    const here = [...new Set([...kinds.filter((d): d is AssetDef => !!d && !!d.living), ...animals.map((a) => a.d)])], small = new Set(['plankton', 'algae', 'detritus', 'carrion', 'worm', 'insect', 'nectar', 'seed', 'fruit', 'fungi', ...((place.env.grass ?? 1) > 0.05 ? ['grass'] : [])]);
    const hungry = [...new Set(animals.map((a) => a.d))].filter((d) => !place.stock.some((q) => q[0] === d.id) && (d.info.eats ?? []).length > 0 && !(d.info.eats ?? []).some((f) => small.has(f)) && !here.some((o) => o !== d && feedsOn(d, o)));
    mark('accuracy', 2, 1 - hungry.length / 3, 'Every animal finds something it eats', { text: `${names(hungry)} ${hungry.length === 1 ? 'finds' : 'find'} nothing to eat here`, fix: { label: 'More wildlife', plan: { wildlife: clamp(plan.wildlife + 0.2, 0, 1) } } }, 0.99);
    // (a turtle may lie on the beach and a crocodile bask on the bank, but not far from their water)
    const swims = new Set(place.wildlife.filter((q) => ['water', 'deep', 'sea', 'bank', 'beach'].includes(q[3])).map((q) => q[0]));
    const dry = (x: number, z: number) => { for (let a = 0; a < 25; a++) if (deepAt(x + (a % 3 + 1) * 4 * Math.min(1, a) * Math.cos(a), z + (a % 3 + 1) * 4 * Math.min(1, a) * Math.sin(a)) > 0.05) return false; return true; };
    const astray = animals.filter(({ d, i }) => (d.water && d.loco === 'swim' ? !has(place.wildlife, d.id, 'beach') && !has(place.wildlife, d.id, 'bank') && dry(i.x, i.z) : d.loco === 'walk' && !d.water && d.family !== 'bird' && !swims.has(d.id) && deepAt(i.x, i.z) > 0.8));
    mark('accuracy', 1, 1 - (astray.length / animals.length) * 4, null, { text: `The ${astray[0]?.d.name.toLowerCase()} is in the wrong element`, at: astray[0] && [astray[0].i.x, astray[0].i.z] }, 0.99);
  }

  // ---- cohesion: does it hang together?
  const homes = built.filter((i) => i.role !== 'work' && !i.asset.startsWith('thing/') && !WET.test(i.asset));
  if (homes.length > 1) {
    const cut = homes.filter((i) => {
      // (measured from its walls; a farm's buildings stand round the yard its lane leads into)
      const b = boxOf(i.asset) ?? [-4, 0, -4, 4, 4, 4], co = Math.cos(i.rotY), si = Math.sin(i.rotY);
      return !roads.some((q) => q.path.some(([x, z]) => { const dx = x - i.x, dz = z - i.z, u = dx * co - dz * si, v = dx * si + dz * co; return Math.hypot(Math.max(0, b[0] - u, u - b[3]), Math.max(0, b[2] - v, v - b[5])) < 18; }));
    });
    mark('cohesion', 3, 1 - (cut.length / homes.length) * 1.6, 'Lanes and paths join all the buildings', { text: cut.length === 1 ? `No way leads to the ${nameOf(cut[0]).toLowerCase()}` : `No way leads to ${cut.length} of the buildings`, at: cut[0] && [cut[0].x, cut[0].z] }, 0.95);
  }
  // places of work: each needs room, a way that leads to it, and a country it belongs to
  const sites = region.sites ?? [], without = (id: string): Partial<RegionPlan> => ({ works: (plan.works ?? []).filter((w) => w !== id), marks: plan.marks.filter((m) => !(m.kind === 'site' && m.asset === id)) }), called = (id: string) => (worksById(id)?.name ?? id).toLowerCase();
  for (const id of region.missing ?? []) {
    const w = worksById(id), why = w && hinders(w, plan), coast = place.lands.find((l) => l === 'coast' || l === 'island');
    // (a land on which it is sure to find room; where it found none on such a land, the next larger one)
    const sure = w ? roomy(w, plan) : 0, size = sure && (sure > S ? sure : [192, 256, 384, 512].find((s) => s > S));
    const fix = why?.includes('coast') && coast ? { label: 'Give it a coast', plan: { land: coast } } : why?.includes('lake') ? { label: 'A larger lake', plan: { lakes: clamp(plan.lakes + 0.4, 0, 1) } } : size && (!why || / m /.test(why)) ? { label: `Make it ${size} m wide`, plan: { width: Math.max(plan.width, size), depth: Math.max(plan.depth, size) } } : { label: 'Leave it out', plan: without(id) };
    mark('cohesion', 1.5, 0, null, { text: `There is no room for the ${called(id)}${!why ? ' on this land' : why.startsWith('finds') ? ' in this country' : `: it ${why}`}`, fix });
  }
  if (sites.length) {
    const far = (s: typeof sites[number]) => Math.min(...roads.map((r) => Math.min(...r.path.map(([x, z]) => { const dx = x - s.x, dz = z - s.z, co = Math.cos(s.turn), si = Math.sin(s.turn); return Math.hypot(Math.max(0, Math.abs(dx * co - dz * si) - s.w), Math.max(0, Math.abs(dx * si + dz * co) - s.d)); }))), 999), lost = sites.filter((s) => far(s) > 9), odd = sites.filter((s) => !place.works.includes(s.id)), area = sites.reduce((a, s) => a + 4 * s.w * s.d, 0) / (t.width * t.depth);
    mark('cohesion', 1.5, 1 - lost.length / sites.length, `Ways lead to the ${sites.map((s) => called(s.id)).join(', the ')}`, { text: `No way leads to the ${called(lost[0]?.id ?? '')}`, at: lost[0] && [lost[0].x, lost[0].z] }, 0.99);
    mark('accuracy', 1.5, 1 - odd.length / sites.length / 1.4, null, { text: `A ${called(odd[0]?.id ?? '')} is not something you would come across in this country`, at: odd[0] && [odd[0].x, odd[0].z], fix: odd[0] && { label: 'Leave it out', plan: without(odd[0].id) } }, 0.99);
    mark('balance', 1.5, 1 - Math.max(0, area - 0.16) / 0.2, null, { text: `Places of work take up ${Math.round(area * 100)}% of the land`, fix: { label: `Leave out the ${called(sites.reduce((a, s) => (s.w * s.d > a.w * a.d ? s : a)).id)}`, plan: without(sites.reduce((a, s) => (s.w * s.d > a.w * a.d ? s : a)).id) } });
  }
  const zone = b64ToBytes(zones.grid), seen = new Uint8Array(zone.length), least = 70 / (zones.cell * zones.cell);
  let speck = 0, land = 0, patches = 0;
  for (let k = 0; k < zone.length; k++) {
    if (seen[k] || zone[k] === 255) continue;
    const list = [k], v = zone[k];
    let islet = true;
    seen[k] = 1;
    for (let q = 0; q < list.length; q++) { const m = list[q], x = m % zones.nx; for (const o of [x > 0 ? m - 1 : -1, x < zones.nx - 1 ? m + 1 : -1, m - zones.nx, m + zones.nx]) if (o >= 0 && o < zone.length && zone[o] !== 255) { if (zone[o] !== v) islet = false; else if (!seen[o]) { seen[o] = 1; list.push(o); } } }
    land += list.length;
    if (list.length < least && !islet) speck += list.length; else patches++;
  }
  if (land) mark('cohesion', 2, 1 - (speck / land) * 2.4, 'Plant communities lie in natural patches that follow the land', { text: 'The ground is a patchwork of scraps', fix: { label: 'Calmer land', plan: { rugged: clamp(plan.rugged - 0.15, 0, 1) } } });
  if (homes.length > 2 && plan.people >= 2) { const heart = homes.filter((i) => i.role === 'home').map((i) => homes.reduce((d, o) => (o === i ? d : Math.min(d, Math.hypot(o.x - i.x, o.z - i.z))), Infinity)).sort((a, b) => a - b), mid = heart[heart.length >> 1] ?? 0; mark('cohesion', 1, 1 - Math.max(0, mid - 45) / 90, 'The houses stand together as a settlement', { text: 'The houses are scattered: nothing holds them together', fix: { label: 'A real village', plan: { people: Math.min(4, plan.people + 1) } } }); }
  const planned = settlement(plan).homes, lived = items.filter((i) => i.role === 'home').length;
  if (planned) mark('balance', 2, lived / planned / 0.6, null, {
    text: lived ? `The ground has room for only ${lived} of about ${planned} houses` : 'The ground has no room for the houses',
    fix: plan.marks.some((m) => m.kind === 'village') ? { label: 'Let the village find its own place', plan: { marks: plan.marks.filter((m) => m.kind !== 'village') } } : !['plains', 'dunes', 'wetland'].includes(plan.land) ? { label: 'Soften the slopes', plan: { rugged: clamp(plan.rugged - 0.2, 0, 1), height: plan.height * 0.8 } } : { label: 'A smaller place', plan: { people: plan.people - 1 } },
  });
  const nearWater = built.length && share.water > 0.02 ? built.some((i) => { for (let a = 0; a < 12; a++) if (deepAt(i.x + 45 * Math.cos(a / 2), i.z + 45 * Math.sin(a / 2)) > 0.1) return true; return false; }) : true;
  if (built.length && share.water > 0.02) mark('cohesion', 1, nearWater ? 1 : 0.3, 'People live within reach of water', { text: 'Nobody lives near the water, where settlements begin' });

  // ---- balance: is any one thing too much?
  const parts: [keyof typeof share, string][] = [['woods', 'woods'], ['open', 'open ground'], ['water', 'water'], ['farmed', 'fields'], ['rock', 'rock']], bare = place.biome === 'desert' || place.biome === 'tundra' || plan.land === 'dunes', treeless = !place.communities.some((c) => c.plants.some((p) => p[0].startsWith('tree/') && p[0] !== 'tree/shrub' && p[1] >= 1));
  const most = parts.reduce((a, b) => (share[b[0]] > share[a[0]] ? b : a)), even = -parts.reduce((s, [k]) => s + (share[k] > 0.004 ? share[k] * Math.log(share[k]) : 0), 0) / Math.log(4);
  const less: Partial<Record<keyof typeof share, Finding['fix']>> = { woods: { label: 'Open clearings', plan: { woods: clamp(plan.woods - 0.2, 0, 1) } }, open: treeless ? { label: 'More rocks', plan: { rocks: clamp(plan.rocks + 0.25, 0, 1) } } : { label: 'Plant more woods', plan: { woods: clamp(plan.woods + 0.2, 0, 1) } }, water: { label: 'Fewer lakes', plan: { lakes: clamp(plan.lakes - 0.25, 0, 1) } }, farmed: { label: 'Leave some land wild', plan: { farming: clamp(plan.farming - 0.25, 0, 1) } }, rock: { label: 'Gentler land', plan: { rugged: clamp(plan.rugged - 0.2, 0, 1) } } };
  const limit = most[0] === 'open' ? (bare || treeless ? 0.97 : lerp(0.9, 0.72, clamp(plan.woods / 0.6, 0, 1))) : most[0] === 'water' && ['island', 'coast', 'wetland'].includes(plan.land) ? 0.7 : most[0] === 'woods' && plan.woods > 0.75 ? 0.92 : 0.72;
  mark('balance', 2, 1 - Math.max(0, share[most[0]] - limit) / 0.2, `Woods, open ground${share.water > 0.02 ? ', water' : ''}${share.farmed > 0.02 ? ' and fields' : ''} share the land`, { text: `${most[1][0].toUpperCase()}${most[1].slice(1)} covers ${Math.round(share[most[0]] * 100)}% of the land`, fix: less[most[0]] });
  mark('balance', 1, bare || treeless ? 0.75 + even : even * 1.7, null, null);
  if (!bare && !treeless && share.woods < 0.05 && plan.woods < (place.plan.woods ?? 0.4) - 0.08) mark('balance', 1, 0.3, null, { text: 'There is hardly a tree in sight', fix: less.open });
  // (where someone walks for a minute there should be something to come upon)
  const spots = new Parts(t);
  for (const i of items) spots.add(i.x, i.z, i.role === 'animal' ? 0.5 : i.role === 'yard' ? 0.3 : 1);
  for (let k = 0; k < g.n; k += step * 7) if (level(k) - h[k] > 0.05) spots.add(g.x(k), g.z(k), 0.02); else if (g.slope(h, g.x(k), g.z(k), 2) > 0.8) spots.add(g.x(k), g.z(k), 0.01);
  const empty = [...spots.count.keys()].filter((q) => spots.count[q] < 0.5), spot = empty[0];
  mark('balance', 2, 1 - (empty.length / spots.count.length) * 1.5, 'There is something to find in every part of it', { text: `${empty.length === 1 ? 'One part' : `${empty.length} parts`} of the land ${empty.length === 1 ? 'has' : 'have'} nothing to come upon`, at: spot === undefined ? undefined : spots.point(spot), fix: plan.wildlife < 0.7 ? { label: 'More wildlife', plan: { wildlife: clamp(plan.wildlife + 0.2, 0, 1) } } : { label: 'More people', plan: { people: Math.min(4, plan.people + 1) } } }, 0.72);
  const wildOnes = animals.filter((a) => !place.stock.some((q) => q[0] === a.d.id)), pyramid: [number, number, number] = [0, 0, 0];
  for (const { d } of wildOnes) pyramid[clamp(levelOf(d), 0, 2)]++;
  if (wildOnes.length > 3) { const top = (pyramid[1] * 0.35 + pyramid[2]) / wildOnes.length; mark('balance', 2, 1 - Math.max(0, top - 0.3) * 3, 'Many plant eaters feed few hunters, as in a real food web', { text: 'There are more hunters than the prey can feed', fix: { label: 'More wildlife', plan: { wildlife: clamp(plan.wildlife + 0.15, 0, 1) } } }); }
  else if (plan.wildlife < 0.1) mark('balance', 2, 0.15, null, { text: 'The country is silent: hardly an animal lives here', fix: { label: 'Bring in wildlife', plan: { wildlife: 0.5 } } });

  // ---- variety: is there enough to discover?
  const count = { plants: grown, plantKinds: new Set(kinds.filter((d) => d?.living).map((d) => d!.id)).size, animals: animals.length, animalKinds: new Set(animals.map((a) => a.d.id)).size, buildings: built.filter((i) => i.asset.startsWith('building/')).length, buildingKinds: new Set(built.map((i) => i.asset)).size, communities: new Set(zone).size - (zone.includes(255) ? 1 : 0) };
  // (on a small land fewer of a country's communities find room)
  const rich = (bare ? 0.6 : 1) * clamp(Math.sqrt(t.width * t.depth) / 200, 0.7, 1);
  mark('variety', 2, count.plantKinds / (14 * rich), `${count.plantKinds} kinds of plants in ${several(count.communities, 'community', 'communities')}`, { text: `Only ${several(count.plantKinds, 'kind of plant grows', 'kinds of plants grow')} here`, fix: { label: 'More flowers', plan: { flowers: clamp(plan.flowers + 0.3, 0, 1) } } });
  mark('variety', 2, count.animalKinds / (8 * rich), `${count.animalKinds} species of animals`, { text: `Only ${several(count.animalKinds, 'species of animal lives', 'species of animals live')} here`, fix: { label: 'More wildlife', plan: { wildlife: clamp(plan.wildlife + 0.25, 0, 1) } } });
  // (an island is as high as it is wide: what lies under the sea does not count)
  mark('variety', 1, (high - low) / (plan.land === 'wetland' ? 0.8 : Math.max(4, Math.min(Math.sqrt((1 - share.water) * t.width * t.depth) * 0.06, plan.land === 'plains' || plan.land === 'dunes' ? 5 : 14))), null, { text: 'The land is almost flat', fix: { label: 'Raise the hills', plan: { height: Math.round(plan.height * 1.35 + 2) } } });
  if (plan.people > 1 && lived > planned / 2) mark('variety', 1, count.buildingKinds / Math.min(5, Math.max(2, count.buildings * 0.7)), `${count.buildingKinds} different buildings`, { text: 'The buildings are all alike', fix: { label: 'A larger place', plan: { people: Math.min(4, plan.people + 1) } } });
  mark('variety', 1, patches / 6, null, null);

  const aspects = Object.fromEntries((Object.keys(points) as Aspect[]).map((a) => [a, points[a][1] ? Math.round((points[a][0] / points[a][1]) * 100) : 100])) as Record<Aspect, number>;
  const load = plants.length / 4500 + count.buildings / 26 + animals.length / 70;
    // (a chain is as strong as its weakest link: one thing badly wrong is not made up for by the rest)
  const mean = aspects.realism * 0.25 + aspects.accuracy * 0.25 + aspects.cohesion * 0.18 + aspects.balance * 0.18 + aspects.variety * 0.14, worst = Math.min(...Object.values(aspects));
  return { score: Math.round(mean * 0.7 + worst * 0.3), aspects, findings: findings.sort((a, b) => Number(a.good) - Number(b.good)), land: share, counts: count, pyramid, weight: load < 1.3 ? 1 : load < 3 ? 2 : 3 };
}
