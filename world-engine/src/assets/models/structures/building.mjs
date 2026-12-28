/*
 * Buildings: puts a plan's parts together. Everything that stands still becomes one mesh for each material; doors,
 * gates and the like stay on pivots of their own, and about two rooms in three light up at night.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { COLORWAYS, FINE, GLASS, LIT, MAT, meshOf, METAL, NOW, PANE, pose, setNight, SMOOTH } from './kit.mjs';
import { SOLID } from './lib/glass.mjs';
import { Shade, weld } from './lib/weld.mjs';
import { HOUSE_STYLES, PLANS, SHOPS } from './plans.mjs';
import { createAsset as balcony } from './balcony-unit.mjs';
import { createAsset as bathroom } from './bathroom-suite.mjs';
import { createAsset as canopy } from './canopy-awning.mjs';
import { createAsset as ceiling } from './ceiling-panel.mjs';
import { createAsset as chimney } from './chimney-hearth.mjs';
import { createAsset as column } from './column-post.mjs';
import { createAsset as wall } from './configurable-wall-envelope.mjs';
import { createAsset as cornice } from './cornice-trim.mjs';
import { createAsset as door } from './door-unit.mjs';
import { createAsset as elevator } from './elevator-core.mjs';
import { createAsset as floor } from './floor-deck.mjs';
import { createAsset as foundation } from './foundation-base.mjs';
import { createAsset as kitchen } from './kitchen-run.mjs';
import { createAsset as porch } from './porch-veranda.mjs';
import { createAsset as railing } from './railing-run.mjs';
import { createAsset as dome } from './roof-dome-spire.mjs';
import { createAsset as dormer } from './roof-dormer.mjs';
import { createAsset as roof } from './roof-pitched.mjs';
import { createAsset as truss } from './roof-truss.mjs';
import { createAsset as stair } from './stair-flight.mjs';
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
import { createAsset as retaining } from './wall-retaining.mjs';
import { createAsset as shopfront } from './wall-shopfront.mjs';
import { createAsset as timber } from './wall-timber-frame.mjs';
export { COLORWAYS, pose } from './kit.mjs';
export { PLANS } from './plans.mjs';

const PARTS = {
  'balcony-unit': balcony, 'bathroom-suite': bathroom, 'canopy-awning': canopy, 'ceiling-panel': ceiling, 'chimney-hearth': chimney, 'column-post': column,
  'configurable-wall-envelope': wall, 'cornice-trim': cornice, 'door-unit': door, 'elevator-core': elevator, 'floor-deck': floor, 'foundation-base': foundation,
  'kitchen-run': kitchen, 'porch-veranda': porch, 'railing-run': railing, 'roof-dome-spire': dome, 'roof-dormer': dormer, 'roof-pitched': roof,
  'roof-truss': truss, 'stair-flight': stair, 'wall-arcade': arcade, 'wall-battlement': battlement, 'wall-boundary': boundary, 'wall-corner-junction': corner,
  'wall-curved': curved, 'wall-facade-grid': facade, 'wall-gable-end': gable, 'wall-industrial-bay': bay, 'wall-living': living, 'wall-log': log,
  'wall-partition': partition, 'wall-retaining': retaining, 'wall-shopfront': shopfront, 'wall-timber-frame': timber,
};
/** what is only seen from inside */
const ROOMS = new Set(['bathroom-suite', 'ceiling-panel', 'elevator-core', 'floor-deck', 'kitchen-run', 'roof-truss', 'stair-flight', 'wall-partition']);
/** what keeps moving once a building is put together; other moving pieces are fixed as they stand */
const MOVES = /^(door[LRU]|doorUpper|barnDoor|sliderPanel|garageDoor|sectional|portcullis|gate[LR]|revolve|slide[LR]|loftDoor|shutter$|swing|bell)/;

export const params = {
  plan: { type: 'choice', default: 'house', options: Object.keys(PLANS), label: 'Building', affects: 'geometry', describe: 'Which building.' },
  colorway: { type: 'choice', default: 'own', options: ['own', ...Object.keys(COLORWAYS)], label: 'Colours', affects: 'colors', describe: 'The building’s own colours, or another palette.' },
  style: { type: 'choice', default: 'brick', options: Object.keys(HOUSE_STYLES), label: 'Style', affects: 'geometry', describe: 'What the house is built of.' },
  width: { type: 'range', default: 8, min: 5, max: 14, step: 0.5, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Along the front.' },
  depth: { type: 'range', default: 6, min: 4.5, max: 11, step: 0.5, unit: 'm', label: 'Depth', affects: 'geometry', describe: 'From front to back.' },
  storeys: { type: 'range', default: 2, min: 1, max: 3, step: 1, label: 'Storeys', affects: 'geometry', describe: 'Floors under the roof.' },
  porch: { type: 'toggle', default: false, label: 'Porch', affects: 'geometry', describe: 'A covered porch at the front door.' },
  look: { type: 'choice', default: 'brick', options: ['brick', 'stone', 'stepped'], label: 'Front', affects: 'geometry', describe: 'The kind of townhouse.' },
  shop: { type: 'choice', default: 'market', options: SHOPS.map((s) => s[1]), label: 'Shopfront', affects: 'geometry', describe: 'The kind of shop.' },
  sign: { type: 'text', default: '', label: 'Sign', affects: 'geometry', describe: 'What the shop’s sign says.' },
  detail: { type: 'choice', default: 'high', options: ['high', 'medium', 'low', 'far'], label: 'Detail', affects: 'geometry', describe: 'How finely bricks, slates and boards are made; “far” leaves them smooth.' },
  interior: { type: 'toggle', default: true, label: 'Rooms inside', affects: 'geometry', describe: 'Floors, stairs, kitchen and furnishings.' },
  grounds: { type: 'toggle', default: true, label: 'Fences & garden', affects: 'geometry', describe: 'Fences, hedges and railings round about.' },
};
/** the settings that only some plans read */
export const ONLY = { style: ['house'], width: ['house'], depth: ['house'], storeys: ['house'], porch: ['house'], look: ['townhouse'], shop: ['shop'], sign: ['shop'] };

const withDefaults = (user) => Object.fromEntries(Object.entries(params).map(([k, s]) => [k, user[k] ?? s.default]));

/** the parts a building is made of: { part, params, x, y, z, ry } */
export function layout(user = {}) {
  const o = withDefaults(user), items = [], plan = PLANS[o.plan] ?? PLANS.house;
  if (o.colorway === 'own' || !COLORWAYS[o.colorway]) o.colorway = undefined;
  plan.plan((part, { outside, ...p }, x = 0, y = 0, z = 0, ry = 0) => { if (o.interior || outside || !ROOMS.has(part)) items.push({ part, params: simpler(p, o.detail), x, y, z, ry }); }, o);
  return items;
}

/** The same part made of fewer pieces: larger bricks and slates, or none at all. */
function simpler(p, detail) {
  if (detail === 'high') return p;
  const q = { ...p, unitScale: Math.min(2.5, (p.unitScale ?? 1) * (detail === 'medium' ? 1.6 : 2.5)) };
  if (detail !== 'medium') { q.rafters = false; if (q.covering === 'fishScale' || q.covering === 'pantile') q.covering = 'slate'; }
  if (detail === 'far') {
    for (const k of ['exteriorCladding', 'cladding', 'gableCladding']) if (q[k]) q[k] = 'stucco';
    if (q.finish && q.covering === undefined) q.finish = 'stucco';
    if (q.covering && q.form !== 'flat') q.covering = 'standingSeam';
    q.interiorLining = 'stucco'; q.gutters = false; q.surround = 'none'; q.windowMullionStyle = 'frameless';
  }
  return q;
}

/**
 * Puts parts together: what stands still becomes one mesh for each material, shaded as one building; what moves stays on
 * pivots. `rooms`: there is something to see behind the windows; without it their panes show painted rooms.
 */
export function assembleParts(items, name = 'building', { real = false, detail = 'high', age = 0.6, rooms = true } = {}) {
  const root = new THREE.Group(), still = new Map(), pivots = [], rig = {}, count = {}, [fine, cut] = FINE[detail] ?? FINE.high;
  root.name = name;
  Object.assign(NOW, { real, detail, age, collect: true });
  try {
    items.forEach((it, i) => {
      const make = PARTS[it.part];
      if (!make) return;
      const part = make({ ...it.params, mergeForProduction: true });
      part.position.set(it.x, it.y, it.z);
      part.rotation.y = it.ry;
      part.updateMatrixWorld(true);
      // which rooms have the light on: the same ones every time
      const lit = ((i * 7919 + Math.round(it.x * 13 + it.y * 29 + it.z * 17) * 104729) >>> 3) % 3 > 0;
      const walk = (o, pivot) => {
        if (o.userData.rigKey && MOVES.test(o.userData.rigKey)) pivots.push((pivot = o));
        for (const [, list, mat] of o.userData.layers ?? []) {
          const m = mat === GLASS ? (rooms ? (lit ? LIT : GLASS) : PANE) : mat, into = pivot ? (pivot.userData.own ??= new Map()) : still, at = pivot ? pivot.matrixWorld.clone().invert().multiply(o.matrixWorld) : o.matrixWorld;
          for (const q of list) q.g.applyMatrix4(at);
          if (!into.has(m)) into.set(m, []);
          into.get(m).push(...list);
        }
        delete o.userData.layers;
        for (const c of [...o.children]) walk(c, pivot);
      };
      walk(part, null);
    });
  } finally { NOW.collect = false; }
  const solids = (by) => [MAT, SMOOTH, METAL].filter((m) => by.has(m)).map((m) => [by.get(m), m === METAL]), others = (by) => [...by].filter(([m]) => m.isMaterial);
  const body = weld(solids(still)), leaves = pivots.map((p) => weld(solids(p.userData.own ?? new Map()))), shade = fine && body.n ? new Shade([body], { fine, age }) : null;
  if (shade) body.light(shade, null, cut);
  if (body.n) root.add(meshOf(body, SOLID, 'solid'));
  for (const [m, list] of others(still)) root.add(meshOf(weld([[list]]), m, m.name));
  pivots.forEach((p, i) => {
    const key = p.userData.rigKey, n = (count[key] = (count[key] ?? 0) + 1), r = p.userData.rig;
    p.clear();
    if (leaves[i].n) p.add(meshOf(shade ? leaves[i].light(shade, p.matrixWorld, cut) : leaves[i], SOLID, 'solid'));
    for (const [m, list] of others(p.userData.own ?? new Map())) p.add(meshOf(weld([[list]]), m, m.name));
    p.matrixWorld.decompose(p.position, p.quaternion, p.scale);
    p.name = n > 1 ? `${key}_${n}` : key;
    delete p.userData.rest; delete p.userData.own;
    root.add(p);
    rig[p.name] = { axis: r.axis, range: r.range, slide: r.mode === 'slide' || r.mode === 'track', driver: key === 'swing' ? 'sway' : 'door', speed: 0 };
  });
  root.userData.rig = rig;
  root.userData.setNight = setNight;
  return root;
}

export function createAsset(user = {}) {
  const root = assembleParts(layout(user), user.plan ?? 'house', { real: !!user.real, detail: user.detail, age: user.age, rooms: user.interior ?? true });
  root.userData.params = { ...user };
  root.userData.pose = (key, t) => pose(root, key, t);
  return root;
}
export default createAsset;
