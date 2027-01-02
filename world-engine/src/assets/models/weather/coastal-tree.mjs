/*
 * COASTAL TREE (High Detail)
 * Pine, broadleaf or gorse with smooth displaced crowns and a wind-shaped lean; the broadleaf turns with the seasons.
 * A parametric low-poly model for three.js; in the realistic look its crown is made of photographed leaves.
 *
 * QUICK START
 *   import { createAsset } from './coastal-tree.mjs';
 *   scene.add(createAsset({ species: 'pine', height: 7, seed: 4, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, species, height, spread, lean, seed, season, colours
 * SPECS   1,792 triangles, 2 merged draw calls (incl. rig parts), 5.2 x 6.3 x 5.0 m (real-world scale).
 * PARTS   animate: crown (z)
 *         detach:  crown
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { Foliage } from '../foliage.mjs';
import { addBlob, addWire, bindModule, bone, finish, MAT, rng } from './kit.mjs';

const BASE = { leaf: '#4d7f4b', leafLight: '#6b9a55', leafDark: '#37633f', bark: '#6e5540', bloom: '#e6c13c' };
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = ({ species }) => (species === 'pine' ? { bark: 'scots-pine-bark' } : { bark: 'plane-tree-bark' });
export const COLORWAYS = {
  default: { ...BASE },
  pine: { ...BASE, leaf: '#2f6350', leafLight: '#41775d', leafDark: '#234d42', bark: '#6b4e3b' },
  autumn: { ...BASE, leaf: '#c8772f', leafLight: '#dda03d', leafDark: '#a4502c', bark: '#5f4a3a' },
  silver: { ...BASE, leaf: '#8ba690', leafLight: '#a9bea6', leafDark: '#6d8a78', bark: '#cfccc0' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  species: { type: 'choice', default: 'broadleaf', label: 'Species', affects: 'geometry', options: ['broadleaf', 'pine', 'gorse'], describe: 'Overall growth form.' },
  height: { type: 'range', default: 5.5, min: 1, max: 11, step: 0.25, label: 'Height', affects: 'geometry', describe: 'Total height in metres.' },
  spread: { type: 'range', default: 1, min: 0.6, max: 1.6, step: 0.05, label: 'Spread', affects: 'geometry', describe: 'Crown width multiplier; blobs are re-laid, not scaled.' },
  lean: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.05, label: 'Wind-shaped lean', affects: 'geometry', describe: 'Permanent bend from the prevailing wind, towards +x.' },
  seed: { type: 'range', default: 3, min: 1, max: 60, step: 1, label: 'Seed', affects: 'geometry', describe: 'Random seed for the crown.' },
  season: { type: 'choice', default: 'summer', options: ['spring', 'summer', 'autumn', 'winter'], label: 'Season', affects: 'geometry', describe: 'The broadleaf turns in autumn and stands bare in winter.' },
  leaf: tint('leaf', 'Leaf'), leafLight: tint('leafLight', 'Leaf highlight'), bark: tint('bark', 'Bark')
};
export const rig = { crown: { axis: 'z', range: [0, -9], driver: 'wind-sway', describe: 'Crown sways downwind' } };
export const detach = ['crown'];
export const night = {};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
/** the leaves of a broadleaf in spring and autumn, unless it has a theme or a colour of its own */
const TURNED = { spring: { leaf: '#7fa84e', leafLight: '#9cbf62', leafDark: '#5f8b45' }, autumn: COLORWAYS.autumn };
export function createAsset(userParams = {}) {
  const turned = (userParams.species ?? 'broadleaf') === 'broadleaf' && (userParams.colorway ?? 'default') === 'default' && TURNED[userParams.season];
  const { p, C } = resolveParams(turned ? { ...turned, ...Object.fromEntries(Object.entries(userParams).filter(([, v]) => v !== undefined)) } : userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'coastal-tree';
  const R = rng(Math.round(p.seed) + 11), H = p.height, trunk = [], crown = [];
  const bend = (y) => p.lean * H * 0.42 * Math.pow(Math.max(0, y) / H, 1.7);
  // Bending is a function of position, so shared vertices stay welded.
  const shape = (geo, wob, phase) => {
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const n = wob * (Math.sin(x * 2.7 + phase) + Math.sin(y * 3.1 + phase * 2) + Math.sin(z * 2.9 - phase)) / 3;
      a.setXYZ(i, x * (1 + n) + bend(y), y + n * 0.4, z * (1 + n));
    }
    return geo;
  };
  const tone = () => { const v = R(); return v < 0.3 ? C.leafLight : v < 0.55 ? C.leafDark : C.leaf; };
  const clumps = [], leaves = p.real ? new Foliage(Math.round(p.seed), (q) => q.setX(q.x + bend(q.y))) : null, round = new THREE.Vector3(bend(H * 0.55), H * 0.55, 0);

  if (p.species === 'pine') {
    trunk.push({ g: shape(new THREE.LatheGeometry([[0.26, -0.8], [0.2, 0], [0.13, H * 0.45], [0.03, H * 0.92]].map(([r, y]) => new THREE.Vector2(r * H / 6, y)), 8), 0, 0), c: C.bark });
    const tiers = Math.max(4, Math.round(H * 0.85)), y0 = H * 0.16;
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers, y = y0 + (H - y0) * f, r = H * 0.25 * p.spread * Math.pow(1 - f, 0.8) + 0.12, th = ((H - y0) / tiers) * 1.75;
      if (leaves) { leaves.storey(new THREE.Vector3(0, y + th * 0.1, 0), r * 0.9, tone(), round); if (i === tiers - 1) for (const s of [0.94, 0.97, 1]) for (let k = 0; k < 3; k++) leaves.needles(new THREE.Vector3(0, H * s - 0.3, 0), new THREE.Vector3(R() - 0.5, 1, R() - 0.5).normalize(), 0.5, C.leaf, round); continue; }
      const geo = new THREE.LatheGeometry([[r * 0.3, 0.12], [r * 0.72, 0.02], [r, -0.12], [r * 0.62, th * 0.42], [r * 0.25, th * 0.82], [0, th]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
      const a = geo.attributes.position, tw = R() * 6;
      for (let v = 0; v < a.count; v++) {
        const an = Math.atan2(a.getZ(v), a.getX(v)), rr = Math.hypot(a.getX(v), a.getZ(v)), s = 1 + 0.13 * Math.sin(an * 7 + tw) * (rr / r);
        a.setXYZ(v, a.getX(v) * s, a.getY(v) - 0.1 * r * Math.sin(an * 7 + tw) * (rr / r), a.getZ(v) * s);
      }
      crown.push({ g: shape(geo.translate(0, y, 0), 0.05, i), c: tone() });
    }
  } else if (p.species === 'gorse') {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R(), q = i ? H * 0.5 * p.spread * (0.6 + R() * 0.5) : 0, r = H * (0.36 + R() * 0.16);
      const x = Math.cos(a) * q, z = Math.sin(a) * q, y = H * 0.34 + R() * H * 0.14;
      if (leaves) { clumps.push({ middle: new THREE.Vector3(x, y, z), r: new THREE.Vector3(r, r * 0.85, r), hex: tone(), bloom: C.bloom }); continue; }
      crown.push({ g: shape(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.85, 1).translate(x, y, z), 0.16, R() * 6), c: tone() });
      for (let k = 0; k < 4; k++) { const b = R() * 6.28, u = 0.35 + R() * 0.6; addBlob(crown, H * 0.055, 0, x + Math.cos(b) * r * Math.sqrt(1 - u * u) + bend(y), y + r * 0.85 * u, z + Math.sin(b) * r * Math.sqrt(1 - u * u), C.bloom); }
    }
    trunk.push({ g: new THREE.CylinderGeometry(0.06, 0.1, H * 0.5 + 0.6, 6).translate(0, H * 0.2 - 0.3, 0), c: C.bark });
  } else {
    const th = H * 0.42;
    trunk.push({ g: shape(new THREE.LatheGeometry([[0.5, -0.8], [0.34, 0], [0.22, 0.35], [0.18, th], [0.1, H * 0.7]].map(([r, y]) => new THREE.Vector2(r * H / 6, y)), 9), 0, 0), c: C.bark });
    const n = 9, cr = H * 0.27 * p.spread, bare = p.season === 'winter';
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + R() * 0.7, v = i / (n - 1), q = i === n - 1 ? 0 : cr * (0.95 - v * 0.55), r = H * (0.17 + R() * 0.06) * (0.85 + 0.15 * p.spread);
      const x = Math.cos(a) * q, z = Math.sin(a) * q, y = H * 0.5 + v * H * 0.33;
      if (i < 5) { const m = [bend(th * 0.85), th * 0.8, 0]; addWire(trunk, m, [x * 0.8 + bend(y), y, z * 0.8], C.bark, 0.045 * H / 5, 5); }
      const phase = R() * 6;
      const hex = v > 0.6 ? C.leafLight : v < 0.25 ? C.leafDark : C.leaf;
      if (!bare && leaves) { clumps.push({ middle: new THREE.Vector3(x, y, z), r: new THREE.Vector3(1.12, 0.9, 1.12).multiplyScalar(r), hex }); continue; }
      if (!bare) { crown.push({ g: shape(new THREE.IcosahedronGeometry(r, 2).scale(1.12, 0.9, 1.12).translate(x, y, z), 0.13, phase), c: hex }); continue; }
      // in winter the limb goes on into twigs as long as the leaves reached
      const root = [x * 0.8 + bend(y), y, z * 0.8];
      if (i >= 5) addWire(crown, [bend(th * 1.3), th * 1.3, 0], root, C.bark, 0.03 * H / 5, 4);
      for (let k = 0; k < 7; k++) {
        const b = (k / 7) * Math.PI * 2 + phase, up = 0.15 + 0.75 * ((k * 0.618 + v) % 1), q2 = Math.sqrt(1 - up * up) * r * 1.05, tip = [x + Math.cos(b) * q2, y + up * r * 0.95, z + Math.sin(b) * q2];
        const mid = [root[0] + (tip[0] + bend(tip[1]) - root[0]) * 0.5, root[1] + (tip[1] - root[1]) * 0.62, root[2] + (tip[2] - root[2]) * 0.5];
        addWire(crown, root, mid, C.bark, 0.02 * H / 5, 3); addWire(crown, mid, [tip[0] + bend(tip[1]), tip[1], tip[2]], C.bark, 0.011 * H / 5, 3);
        addWire(crown, mid, [mid[0] * 2 - root[0] + r * 0.25 * Math.cos(b + 1), tip[1] * 0.96, mid[2] * 2 - root[2] + r * 0.25 * Math.sin(b + 1)], C.bark, 0.011 * H / 5, 3);
      }
    }
  }
  g.add(finish(trunk, MAT, 'trunk', merge));
  g.add(bone('crown', 0, 0, 0, crown, merge));
  if (leaves) {
    const spiny = p.species === 'gorse';
    for (const c of clumps) leaves.clump(c, clumps, H * (spiny ? 0.24 : 0.17), { round, spiny });
    for (const m of leaves.meshes()) g.getObjectByName('crown').add(m);
  }
  g.userData.zones = C;
  return g;
}
export default createAsset;
