/*
 * Spare wheels of all sizes stand in rows on shelves of pipe, from the small ones of a dolly to those of a truck.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBox, addCylinder, addLathe, addText, addWire, emit, fine, kit, mtx, pivot, rng, depot } from './kit.mjs';

/** a spare wheel that stands across x; of one `between` others just as large only the tread shows */
function wheel(list, metal, C, x, y, z, r, w, rimHex, kind, between = false) {
  const rimR = r * (kind === 'dolly' ? 0.5 : 0.62);
  const prof = [[rimR, -w / 2], [r - 0.03, -w / 2], [r, -w / 2 + 0.04], [r, w / 2 - 0.04], [r - 0.03, w / 2], [rimR, w / 2]];
  addLathe(list, between ? prof.slice(1, 5) : prof, 18, C.tire, mtx(x, y, z, 0, 0, Math.PI / 2));
  if (fine('high')) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = new THREE.BoxGeometry(w * 0.8, 0.014, r * 0.15); b.rotateY(0.5 * (i % 2 ? 1 : -1)); b.translate(0, r + 0.002, 0); b.rotateX(a); b.translate(x, y, z); list.push({ g: b, c: C.tire }); }
  if (between) return;
  addCylinder(kind === 'galv' ? metal : list, rimR, rimR, w * 0.82, 16, x, y, z, 0, 0, Math.PI / 2, rimHex);
  addCylinder(list, rimR * 0.3, rimR * 0.3, w * 0.9, 10, x, y, z, 0, 0, Math.PI / 2, C.hub);
  if (kind === 'spoke') for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; for (const s of [-1, 1]) addBar(list, [x + s * w * 0.42, y + Math.cos(a) * rimR * 0.3, z + Math.sin(a) * rimR * 0.3], [x + s * w * 0.42, y + Math.cos(a) * rimR * 0.9, z + Math.sin(a) * rimR * 0.9], 0.012, 0.05, rimHex); }
  for (const s of [-1, 1]) { const t = new THREE.TorusGeometry((r + rimR) / 2, 0.004, 3, fine('medium') ? 18 : 10); t.rotateY(Math.PI / 2); t.translate(x + s * (w / 2 + 0.001), y, z); list.push({ g: t, c: C.sidewall }); }
}

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KL = kit();
  const tiers = p.tierCount, bays = p.bays, BW = 2.0, W = bays * BW, D = 1.0, TH = 0.98, rnd = rng(19);
  // galvanized pipe uprights, tier rails, cross ties, fittings
  for (let b = 0; b <= bays; b++) for (const z of [-D / 2, D / 2]) {
    const x = -W / 2 + b * BW;
    addCylinder(K.m, 0.03, 0.03, tiers * TH + 0.1, 10, x, (tiers * TH + 0.1) / 2, z, 0, 0, 0, C.pipe);
    addCylinder(K.m, 0.1, 0.1, 0.01, 10, x, 0.005, z, 0, 0, 0, C.fitting);
  }
  for (let t = 0; t <= tiers; t++) {
    const y = 0.12 + t * TH;
    for (const z of [-D / 2, -D / 2 + 0.25, D / 2 - 0.25, D / 2]) addCylinder(K.m, 0.024, 0.024, W, 10, 0, y, z, 0, 0, Math.PI / 2, C.pipe);
    for (let b = 0; b <= bays; b++) { const x = -W / 2 + b * BW; addCylinder(K.m, 0.024, 0.024, D, 8, x, y, 0, Math.PI / 2, 0, 0, C.pipe); for (const z of [-D / 2, D / 2]) addCylinder(K.m, 0.04, 0.04, 0.08, 8, x, y, z, 0, 0, 0, C.fitting); }
  }
  for (let b = 0; b < bays; b++) addWire(K.m, [-W / 2 + b * BW, 0.12, -D / 2], [-W / 2 + (b + 1) * BW, 0.12 + TH, -D / 2], C.pipe, 0.015, 6);
  // stored wheels standing in rows on each tier (sizes from 8" dolly to commercial 14-ply)
  const kinds = [['dolly', 0.21, 0.13, C.blackRim], ['spoke', 0.3, 0.18, C.whiteRim], ['galv', 0.33, 0.19, C.galvRim], ['offroad', 0.4, 0.26, C.blackRim], ['commercial', 0.43, 0.24, C.galvRim]];
  for (let t = 0; t < tiers; t++) {
    const row = [], kd = kinds[(t * 2 + 1) % kinds.length], kd2 = kinds[(t * 2 + 2) % kinds.length];
    let x = -W / 2 + 0.12;
    let i = 0;
    while (x < W / 2 - 0.15 && i < 400) {
      const k = (Math.floor(i / 4) % 2) ? kd2 : kd, [kind, r, w, rim] = k;
      if (2 * r > TH - 0.08) { i += 4 - (i % 4); continue; }
      if (x + w > W / 2 - 0.08) break;
      if (rnd() < p.fillPercentage) row.push([x, r, w, rim, kind]);
      x += w + 0.02; i++;
    }
    row.forEach(([x, r, w, rim, kind], i) => {
      const beside = (o) => o && o[1] === r && Math.abs(o[0] - x) < w + 0.03;
      wheel(K.s, K.m, C, x + w / 2, 0.12 + t * TH + r + 0.024, 0, r, w, rim, kind, beside(row[i - 1]) && beside(row[i + 1]));
    });
  }
  // tier tags + header sign
  for (let t = 0; t < tiers; t++) for (let b = 0; b < bays; b++) { addBox(K.s, 0.25, 0.08, 0.01, -W / 2 + b * BW + 0.3, 0.12 + t * TH - 0.06, D / 2 + 0.03, C.tag); addText(K.s, ['8-10IN', '13-15IN', '16IN 14PLY'][t] || 'MIXED', 0.03, 0, 0, C.sign, 0.004, mtx(-W / 2 + b * BW + 0.3, 0.12 + t * TH - 0.06, D / 2 + 0.036), 0.005); }
  addBox(K.s, Math.min(W - 0.2, 2.4), 0.36, 0.04, 0, tiers * TH + 0.35, D / 2, C.sign);
  addText(K.s, 'SPARE TIRES', 0.18, 0, tiers * TH + 0.35, C.signInk, 0.01, mtx(0, 0, D / 2 + 0.026), 0.03);
  for (const s of [-0.9, 0.9]) addWire(K.m, [Math.max(-W / 2, s * Math.min(1, W / 2 - 0.1)), tiers * TH + 0.12, D / 2], [Math.max(-W / 2, s * Math.min(1, W / 2 - 0.1)), tiers * TH + 0.2, D / 2], C.pipe, 0.015, 5);
  // loose spare leaning against the front
  if (p.looseSpare) {
    const loose = pivot(g, 'loose', W / 2 - 0.6, 0, D / 2 + 0.3), r = 0.36;
    wheel(KL.s, KL.m, C, 0, r, 0, r, 0.2, C.whiteRim, 'spoke');
    loose.rotation.set(-0.12, Math.PI / 2, 0);
    emit(loose, KL);
  }
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Tyre rack',
  zones: {
    pipe: '#8a8f93', fitting: '#707479', tire: '#1c1c1e', whiteRim: '#f2f2ee', galvRim: '#b9c0c5', blackRim: '#2a2b2e', hub: '#141414', sidewall: '#d8d8d8', tag: '#f2c400',
    sign: '#1d3a7a', signInk: '#ffffff',
  },
  colorways: {
    'Midnight': { pipe: '#2b2d31', fitting: '#1d1e21', whiteRim: '#3a3d42', galvRim: '#5c6168', tag: '#c0261e', sign: '#111113', signInk: '#ff5a1f' },
    'Route 66': { pipe: '#6cc6c0', fitting: '#5bb3ad', whiteRim: '#f2ead2', tag: '#9c3328', sign: '#9c3328', signInk: '#f2ead2' },
    'Fleet': { pipe: '#f2b705', fitting: '#2c2a28', tag: '#ff6a00', sign: '#2c2a28', signInk: '#f2b705' },
  },
  colours: { pipe: 'Rack', sign: 'Sign' },
  settings: {
    tierCount: { type: 'range', default: 3, min: 2, max: 3, step: 1, label: 'Shelves', affects: 'geometry', describe: 'How many shelves are above each other.' },
    bays: { type: 'range', default: 2, min: 1, max: 4, step: 1, label: 'Bays', affects: 'geometry', describe: 'How many stretches of 2 m stand side by side.' },
    fillPercentage: { type: 'range', default: 0.8, min: 0, max: 1, step: 0.05, label: 'Filled', affects: 'geometry', describe: 'From empty to full.' },
    looseSpare: { type: 'toggle', default: true, label: 'Loose wheel', affects: 'geometry', describe: 'One more wheel leans against it.' },
  },
  build,
});
