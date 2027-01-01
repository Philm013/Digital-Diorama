/*
 * Buildings: puts a plan's parts together. Everything that stands still becomes one mesh for each material; doors,
 * gates and the like stay on pivots of their own, and about two rooms in three light up at night.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { as, assemble, COLORWAYS, FINE, GLASS, least, LIT, MAT, meshOf, METAL, NOW, PANE, pose, setNight, SMOOTH } from './kit.mjs';
import { SOLID } from './lib/glass.mjs';
import { Shade, weld } from './lib/weld.mjs';
import { PLANS } from './plans/index.mjs';
import { createAsset as hedgeMaze } from './hedge-maze.mjs';
import { createAsset as balcony } from './balcony-unit.mjs';
import { createAsset as bathroom } from './bathroom-suite.mjs';
import { createAsset as braced } from './braced-tower.mjs';
import { createAsset as bridge } from './bridge-span.mjs';
import { createAsset as canopy } from './canopy-awning.mjs';
import { createAsset as ceiling } from './ceiling-panel.mjs';
import { createAsset as chimney } from './chimney-hearth.mjs';
import { createAsset as column } from './column-post.mjs';
import { createAsset as wall } from './configurable-wall-envelope.mjs';
import { createAsset as cornice } from './cornice-trim.mjs';
import { createAsset as door } from './door-unit.mjs';
import { createAsset as elevator } from './elevator-core.mjs';
import { createAsset as fittings } from './fittings.mjs';
import { createAsset as floating } from './floating-base.mjs';
import { createAsset as floor } from './floor-deck.mjs';
import { createAsset as foundation } from './foundation-base.mjs';
import { createAsset as glasshouse } from './glasshouse.mjs';
import { createAsset as kitchen } from './kitchen-run.mjs';
import { createAsset as mill } from './mill-works.mjs';
import { createAsset as porch } from './porch-veranda.mjs';
import { createAsset as track } from './rail-track.mjs';
import { createAsset as railing } from './railing-run.mjs';
import { createAsset as dome } from './roof-dome-spire.mjs';
import { createAsset as dormer } from './roof-dormer.mjs';
import { createAsset as roof } from './roof-pitched.mjs';
import { createAsset as templeRoof } from './roof-temple.mjs';
import { createAsset as truss } from './roof-truss.mjs';
import { createAsset as shelter } from './shelter.mjs';
import { createAsset as stair } from './stair-flight.mjs';
import { createAsset as tank } from './tank-silo.mjs';
import { createAsset as arcade } from './wall-arcade.mjs';
import { createAsset as battlement } from './wall-battlement.mjs';
import { createAsset as boundary } from './wall-boundary.mjs';
import { createAsset as corner } from './wall-corner-junction.mjs';
import { createAsset as curved } from './wall-curved.mjs';
import { createAsset as facade } from './wall-facade-grid.mjs';
import { createAsset as gable } from './wall-gable-end.mjs';
import { createAsset as bay } from './wall-industrial-bay.mjs';
import { createAsset as living } from './wall-living.mjs';
import { createAsset as log } from './wall-log.mjs';
import { createAsset as partition } from './wall-partition.mjs';
import { createAsset as screen } from './wall-perforated-screen.mjs';
import { createAsset as retaining } from './wall-retaining.mjs';
import { createAsset as ruin } from './wall-ruin.mjs';
import { createAsset as shopfront } from './wall-shopfront.mjs';
import { createAsset as timber } from './wall-timber-frame.mjs';
import { createAsset as tower } from './wall-tower.mjs';
import { createAsset as windowUnit } from './window-unit.mjs';
import { createAsset as yard } from './yard-props.mjs';
export { COLORWAYS, pose } from './kit.mjs';
export { PLANS } from './plans/index.mjs';

export const PARTS = {
  'balcony-unit': balcony, 'bathroom-suite': bathroom, 'braced-tower': braced, 'hedge-maze': hedgeMaze, 'bridge-span': bridge, 'canopy-awning': canopy, 'ceiling-panel': ceiling, 'chimney-hearth': chimney, 'column-post': column,
  'configurable-wall-envelope': wall, 'cornice-trim': cornice, 'door-unit': door, 'elevator-core': elevator, fittings, 'floating-base': floating, 'floor-deck': floor, 'foundation-base': foundation, glasshouse,
  'kitchen-run': kitchen, 'mill-works': mill, 'porch-veranda': porch, 'rail-track': track, 'railing-run': railing, 'roof-dome-spire': dome, 'roof-dormer': dormer, 'roof-pitched': roof,
  'roof-temple': templeRoof, 'roof-truss': truss, shelter, 'stair-flight': stair, 'tank-silo': tank, 'wall-arcade': arcade, 'wall-battlement': battlement, 'wall-boundary': boundary, 'wall-corner-junction': corner,
  'wall-curved': curved, 'wall-facade-grid': facade, 'wall-gable-end': gable, 'wall-industrial-bay': bay, 'wall-living': living, 'wall-log': log,
  'wall-partition': partition, 'wall-perforated-screen': screen, 'wall-retaining': retaining, 'wall-ruin': ruin, 'wall-shopfront': shopfront, 'wall-timber-frame': timber, 'wall-tower': tower, 'window-unit': windowUnit, 'yard-props': yard,
};
/** what is only seen from inside */
const ROOMS = new Set(['bathroom-suite', 'ceiling-panel', 'elevator-core', 'floor-deck', 'kitchen-run', 'roof-truss', 'stair-flight', 'wall-partition']);
/** what has a room behind its glass; other glass is a roof, a rail or a screen */
const PANES = /^(configurable|wall-(curved|facade|gable|industrial|log|shopfront|timber|tower)|window|door|roof-dormer|roof-pitched|floating|elevator)/;
/** what still opens once a building is put together, and what moves in the wind or by itself; other moving pieces are fixed as they stand */
const OPENS = /^(door[LRU]|doorUpper|barnDoor|sliderPanel|garageDoor|sectional|portcullis|gate|revolve|slide[LR]|loftDoor|shutter$)/, LIVES = /^(swing|bell|sails|wheel|fan|vane|flag|turn|tip|lens)$/, BIG = /^(sails|wheel|fan)$/; // big ones are seen moving from afar

/** the settings every building has; a plan adds its own (`set`), and leaves out what it has no use for */
const COMMON = {
  colorway: { type: 'choice', default: 'own', options: ['own', ...Object.keys(COLORWAYS)], label: 'Colours', affects: 'colors', describe: 'The building’s own colours, or another palette.' },
  interior: { type: 'toggle', default: true, label: 'Rooms inside', affects: 'geometry', describe: 'Floors, stairs, kitchen and furnishings.' },
  grounds: { type: 'toggle', default: true, label: 'Fences & garden', affects: 'geometry', describe: 'Fences, hedges, paths and railings round about.' },
  detail: { type: 'choice', default: 'high', options: ['high', 'medium', 'low', 'far'], label: 'Detail', affects: 'geometry', describe: 'How finely bricks, slates and boards are made; “far” leaves them smooth.' },
};
const planParam = { type: 'choice', default: 'house', options: Object.keys(PLANS), label: 'Building', affects: 'geometry', describe: 'Which building.' };
/** the settings of one building */
export function getSchema({ plan } = {}) { return { plan: planParam, ...PLANS[plan]?.set, ...COMMON }; }
export const params = getSchema({ plan: 'house' });

/** a setting's value, kept within what it allows */
const allowed = (s, v) => (v === undefined || v === null ? s.default : s.type === 'range' ? Math.min(s.max, Math.max(s.min, Number.isFinite(+v) ? +v : s.default)) : s.type === 'choice' ? (s.options.includes(v) ? v : s.default) : s.type === 'toggle' ? !!v : String(v));

/** the parts a building is made of: { part, params, x, y, z, ry }; with `level` the ground under it does not slope, and nothing reaches down into it */
export function layout(user = {}) {
  const items = [], plan = PLANS[user.plan] ?? PLANS.house, o = Object.fromEntries(Object.entries(getSchema({ plan: PLANS[user.plan] ? user.plan : 'house' })).map(([k, s]) => [k, allowed(s, user[k])]));
  if (o.colorway === 'own') o.colorway = undefined;
  if (o.detail === 'far') o.interior = false;
  plan.plan((part, { outside, inside, ...p }, x = 0, y = 0, z = 0, ry = 0) => { if (o.interior || outside || !(inside || ROOMS.has(part))) items.push({ part, params: simpler(p, o.detail), x, y, z, ry }); }, o);
  mitre(items);
  if (!plan.afloat && !user.level) items.push(...footings(items));
  return items;
}

/** cornices, bands and copings that meet at an outer corner are led up to it and cut to fit each other */
function mitre(items) {
  const runs = items.filter((i) => i.part === 'cornice-trim').map((i) => ({ i, l: (i.params.length ?? 3) / 2, to: [Math.cos(i.ry), -Math.sin(i.ry)], out: [Math.sin(i.ry), Math.cos(i.ry)], ends: {} })), dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  for (let a = 0; a < runs.length; a++) for (let b = a + 1; b < runs.length; b++) {
    const A = runs[a], B = runs[b], p = A.i, q = B.i, cos = dot(A.out, B.out), same = (k, d) => (p.params[k] ?? d) === (q.params[k] ?? d);
    if (Math.abs(p.y - q.y) > 0.02 || cos > 0.95 || cos < -0.17 || !same('profile', 'modillion') || !same('scale', 1)) continue;
    // where the two walls meet, from the middle of each
    const dx = q.x - p.x, dz = q.z - p.z, det = A.to[0] * B.to[1] - A.to[1] * B.to[0], s = (dx * B.to[1] - dz * B.to[0]) / det, t = (dx * A.to[1] - dz * A.to[0]) / det, more = [Math.abs(s) - A.l, Math.abs(t) - B.l];
    if (Math.max(Math.abs(more[0]), Math.abs(more[1])) > 0.6 || -t * dot(B.to, A.out) > 0 || -s * dot(A.to, B.out) > 0) continue;
    const bend = Math.round((Math.acos(cos) * 180) / Math.PI); A.ends[s > 0 ? 'right' : 'left'] = [more[0], bend]; B.ends[t > 0 ? 'right' : 'left'] = [more[1], bend];
  }
  for (const { i, l, to, ends: { left, right } } of runs) {
    if (!left && !right) continue;
    const [x0, x1] = [left?.[0] ?? 0, right?.[0] ?? 0], go = (x1 - x0) / 2; i.x += to[0] * go; i.z += to[1] * go;
    i.params = { ...i.params, length: 2 * l + x0 + x1, corner: left && right ? 'both' : left ? 'left' : 'right', bend: (left ?? right)[1] };
  }
}

/** what goes down into the ground under a wall that starts there: a building stands firm on land that slopes */
const FOOT = {
  'configurable-wall-envelope': (p) => [p.width ?? 4, (p.thickness ?? 0.26) + 0.04], 'wall-gable-end': (p) => [p.width ?? 5, (p.thickness ?? 0.26) + 0.04], 'wall-log': (p) => [p.width ?? 4.5, (p.logSize ?? 0.24) + 0.06], 'wall-timber-frame': (p) => [p.width ?? 5, (p.thickness ?? 0.24) + 0.04],
  'wall-battlement': (p) => [p.width ?? 6, (p.thickness ?? 1.4) + 2 * (p.batter ?? 0.35)], 'wall-shopfront': (p) => [p.width ?? 6, 0.4], 'wall-industrial-bay': (p) => [p.width ?? 6, 0.4], 'wall-facade-grid': (p) => [p.width ?? 7.5, 0.4],
  'foundation-base': (p) => (['piers', 'stilts', 'crawl'].includes(p.type) ? null : [(p.width ?? 6) + 0.06, (p.depth ?? 5) + 0.06]), 'floor-deck': (p) => (p.structure === 'slab' ? [p.width ?? 5, p.depth ?? 4] : null),
  'wall-curved': (p) => (p.plan === 'drum' ? { r: (p.radius ?? 4) + (p.thickness ?? 0.26) / 2 + 0.03 } : null), 'wall-tower': (p) => ({ r: (p.radius ?? 3.2) + 0.05 }), 'tank-silo': (p) => ({ r: (p.radius ?? 2) + 0.05 }),
};
function footings(items) {
  const out = [];
  for (const it of items) { const f = it.y < 0.16 && it.y > -0.4 ? FOOT[it.part]?.(it.params) : null; if (f) out.push({ part: 'footing', params: f.r ? f : { w: f[0], d: f[1] }, x: it.x, y: it.y + 0.02, z: it.z, ry: it.ry }); }
  return out;
}
const DEEP = 1.3;
function footing({ w, d, r }) {
  const g = new THREE.Group(), S = [], c = as(0x8d877a, 'stone-field');
  if (r) S.push({ g: new THREE.CylinderGeometry(r, r, DEEP, 28, 1, true).translate(0, -DEEP / 2, 0), c }); else S.push({ g: new THREE.BoxGeometry(w, DEEP, d).translate(0, -DEEP / 2, 0), c });
  assemble(g, [['footing', S, MAT]], true);
  return g;
}
PARTS.footing = footing;

/** The same part made of fewer pieces: larger bricks and slates, or none at all. */
function simpler(p, detail) {
  if (detail === 'high') return p;
  const q = { ...p, unitScale: Math.min(2.5, (p.unitScale ?? 1) * (detail === 'medium' ? 1.6 : 2.5)) };
  if (detail !== 'medium') { q.rafters = false; q.smoothness = Math.max(p.smoothness ?? 0, detail === 'far' ? 0.6 : 0.4); if (q.covering === 'fishScale' || q.covering === 'pantile') q.covering = 'slate'; }
  if (detail === 'far') { q.gutters = false; q.windowMullionStyle = 'frameless'; }
  return q;
}

/** what stands about is made of short thin things that carry each other: from afar those stay too */
const FURNITURE = new Set(['fittings', 'yard-props', 'shelter', 'canopy-awning']);

/**
 * Puts parts together: what stands still becomes one mesh for each material, shaded as one building; what moves stays on
 * pivots. `rooms`: there is something to see behind the windows; without it their panes show painted rooms.
 */
export function assembleParts(items, name = 'building', { real = false, detail = 'high', age = 0.6, rooms = true } = {}) {
  // from afar a building without rooms is shut: its windows are painted and its doors stay closed
  const root = new THREE.Group(), still = new Map(), pivots = [], pots = [], rig = {}, count = {}, [fine, cut] = FINE[detail] ?? FINE.high, shut = !rooms && (detail === 'low' || detail === 'far');
  root.name = name;
  Object.assign(NOW, { real, detail, age, collect: true });
  try {
    items.forEach((it, i) => {
      const make = PARTS[it.part];
      if (!make) return;
      NOW.small = FURNITURE.has(it.part);
      const part = make({ ...it.params, mergeForProduction: true });
      part.position.set(it.x, it.y, it.z);
      part.rotation.y = it.ry;
      part.updateMatrixWorld(true);
      // which rooms have the light on: the same ones every time
      const lit = ((i * 7919 + Math.round(it.x * 13 + it.y * 29 + it.z * 17) * 104729) >>> 3) % 3 > 0;
      const walk = (o, pivot) => {
        const key = o.userData.rigKey;
        // (from afar only what is big is seen moving: a flag or a crane stands still)
        if (key && ((LIVES.test(key) && (detail !== 'far' || BIG.test(key))) || (!shut && OPENS.test(key)))) pivots.push((pivot = o));
        for (const [, list, mat] of o.userData.layers ?? []) {
          const m = mat === GLASS && PANES.test(it.part) ? (rooms ? (lit ? LIT : GLASS) : PANE) : mat, into = pivot ? (pivot.userData.own ??= new Map()) : still, at = pivot ? pivot.matrixWorld.clone().invert().multiply(o.matrixWorld) : o.matrixWorld;
          for (const q of list) q.g.applyMatrix4(at);
          if (!into.has(m)) into.set(m, []);
          into.get(m).push(...list);
        }
        delete o.userData.layers;
        for (const c of [...o.children]) walk(c, pivot);
      };
      if (it.part === 'chimney-hearth' && !['hearth', 'stove'].includes(it.params.mode)) pots.push(potOf(part));
      walk(part, null);
    });
  } finally { NOW.collect = NOW.small = false; }
  const solids = (by) => [MAT, SMOOTH, METAL].filter((m) => by.has(m)).map((m) => [by.get(m), m === METAL]), others = (by) => [...by].filter(([m]) => m.isMaterial);
  const body = weld(solids(still), least()), leaves = pivots.map((p) => weld(solids(p.userData.own ?? new Map()), least())), shade = body.n ? new Shade([body], { fine: fine || 48, age }) : null, panes = others(still).map(([m, list]) => [m, weld([[list]])]);
  if (shade && (detail === 'low' || detail === 'far')) body.cull(shade.look(shut ? panes.map(([, w]) => w) : []));
  if (fine && shade) body.light(shade, null, cut);
  if (body.n) root.add(meshOf(body, SOLID, 'solid'));
  for (const [m, w] of panes) root.add(meshOf(w, m, m.name));
  pivots.forEach((p, i) => {
    const key = p.userData.rigKey, n = (count[key] = (count[key] ?? 0) + 1), r = p.userData.rig;
    p.clear();
    if (leaves[i].n) p.add(meshOf(fine && shade ? leaves[i].light(shade, p.matrixWorld, cut) : leaves[i], SOLID, 'solid'));
    for (const [m, list] of others(p.userData.own ?? new Map())) p.add(meshOf(weld([[list]]), m, m.name));
    p.matrixWorld.decompose(p.position, p.quaternion, p.scale);
    p.name = n > 1 ? `${key}_${n}` : key;
    delete p.userData.rest; delete p.userData.own;
    root.add(p);
    rig[p.name] = { axis: r.axis, range: r.range, slide: r.mode === 'slide' || r.mode === 'track', driver: r.driver ?? (LIVES.test(key) ? 'swing' : 'door'), gain: r.gain, max: r.max };
  });
  // smoke comes out here (see assets/outlets.ts)
  for (const at of pots) { const o = new THREE.Object3D(); o.name = 'smoke_outlet'; o.position.copy(at); root.add(o); }
  root.userData.rig = rig;
  root.userData.setNight = setNight;
  return root;
}
/** the middle of what stands highest on a chimney */
function potOf(part) {
  const boxes = [], at = new THREE.Vector3(), v = new THREE.Vector3();
  part.traverse((o) => { for (const [, list] of o.userData.layers ?? []) for (const { g } of list) { g.computeBoundingBox(); boxes.push(g.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const top = Math.max(...boxes.map((b) => b.max.y)), high = boxes.filter((b) => b.max.y > top - 0.12);
  for (const b of high) at.add(b.getCenter(v));
  return at.divideScalar(high.length).setY(top);
}

export function createAsset(user = {}) {
  const root = assembleParts(layout(user), user.plan ?? 'house', { real: !!user.real, detail: user.detail, age: user.age, rooms: (user.interior ?? true) && user.detail !== 'far' });
  root.userData.params = { ...user };
  root.userData.pose = (key, t) => pose(root, key, t);
  return root;
}
export default createAsset;
