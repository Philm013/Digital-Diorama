/*
 * Steel posts in yellow sleeves that stop a car before it hits a wall, and low blocks of concrete that stop its wheels.
 * With the years the blocks chip and show their steel.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBlob, addBox, addCylinder, addExtrusion, addLathe, emit, kit, mix, mtx, pivot, rng, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const KB = kit(), KS = kit(), age = p.concreteAging, rnd = rng(1234);
  const conc = mix(C.concrete, 0x77726a, age * 0.7);
  const n = p.count, off = -((n - 1) * p.spacing) / 2;
  for (let i = 0; i < n; i++) {
    const x = off + i * p.spacing;
    if (p.elements !== 'Wheel stops') {
      addCylinder(KB.s, 0.2, 0.24, 0.06, 16, x, 0.03, 0, 0, 0, 0, mix(C.collar, 0x8a857a, age * 0.4));
      addLathe(KB.s, [[0, 1.07], [0.045, 1.06], [0.075, 1.035], [0.088, 1.0], [0.088, 0.06], [0.095, 0.06], [0.095, 0.0]], 18, C.sleeve, mtx(x));
      for (const y of [0.78, 0.9]) addCylinder(KB.m, 0.0905, 0.0905, 0.05, 18, x, y, 0, 0, 0, 0, C.band);
      if (age > 0.6) addCylinder(KB.s, 0.0905, 0.0905, 0.12, 18, x, 0.12, 0, 0, 0, 0, mix(C.sleeve, 0x554b30, 0.4));
    }
    if (p.elements !== 'Bollards') {
      const sz = p.elements === 'Both' ? 1.2 : 0;
      const sh = new THREE.Shape(); sh.moveTo(-0.115, 0); sh.lineTo(0.115, 0); sh.lineTo(0.115, 0.08); sh.lineTo(0.07, 0.15); sh.lineTo(-0.07, 0.15); sh.lineTo(-0.115, 0.08); sh.closePath();
      addExtrusion(KS.s, sh, 1.83, conc, mtx(x, 0, sz, 0, Math.PI / 2, 0), 0.006);
      if (age > 0.3) { addBox(KS.s, 0.25, 0.07, 0.22, x + 0.86, 0.12, sz, mix(conc, C.aggregate, 0.6), 0, 0, 0.4); }
      // rebar anchor pins (exposed rust heads when aged)
      for (const dx of [-0.6, 0.6]) { addCylinder(KS.m, 0.012, 0.012, age > 0.5 ? 0.04 : 0.006, 6, x + dx, 0.158, sz, 0, 0, 0, C.rebar); addCylinder(KS.s, 0.03, 0.03, 0.004, 8, x + dx, 0.157, sz, 0, 0, 0, mix(conc, C.crack, 0.4)); }
      // hairline cracks
      for (let c = 0; c < 1 + Math.round(age * 4); c++) { const cx = x + (rnd() - 0.5) * 1.5, len = 0.05 + rnd() * 0.1; addBar(KS.s, [cx, 0.157, sz - 0.07], [cx + (rnd() - 0.5) * 0.06, 0.157, sz - 0.07 + len], 0.004, 0.003, C.crack); addBar(KS.s, [cx, 0.157, sz - 0.07], [cx + (rnd() - 0.5) * 0.05, 0.09, sz - 0.1], 0.004, 0.003, C.crack); }
      // exposed aggregate
      for (let a = 0; a < Math.round(age * 22); a++) addBlob(KS.s, 0.008 + rnd() * 0.008, 0, x + (rnd() - 0.5) * 1.75, 0.08 + rnd() * 0.06, sz + (rnd() > 0.5 ? 1 : -1) * (0.1 - rnd() * 0.01), mix(C.aggregate, 0xd8d2c4, rnd() * 0.5));
      // moss clumps
      if (age > 0.55) for (let m = 0; m < Math.round((age - 0.5) * 10); m++) addBlob(KS.s, 0.03 + rnd() * 0.03, 0, x + (rnd() - 0.5) * 1.7, 0.01, sz + (rnd() > 0.5 ? 0.12 : -0.12), C.moss, 1.4, 0.5, 1);
      // painted stripe (fades with age)
      if (age < 0.85) addBox(KS.s, 0.4, 0.004, 0.12, x, 0.158, sz, mix(C.paint, conc, age));
    }
  }
  emit(g, KB);
  emit(g, KS);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Bollards and wheel stops',
  zones: {
    sleeve: '#f2c400', band: '#e8eaec', collar: '#bdb8ad', concrete: '#c9c4b8', aggregate: '#8f8a80', crack: '#4d4a44', rebar: '#7a3e1c', moss: '#5f7a3a', paint: '#f2c400',
  },
  colorways: {
    'Midnight': { sleeve: '#c0261e', concrete: '#6a6b6e', collar: '#5a5c60', paint: '#c0261e' },
    'Route 66': { sleeve: '#f2c400', concrete: '#d9d2c2', paint: '#6cc6c0' },
    'Fleet': { sleeve: '#f2b705', paint: '#ff6a00' },
  },
  colours: { sleeve: 'Bollards' },
  settings: {
    elements: { type: 'choice', default: 'Both', options: ['Bollards', 'Wheel stops', 'Both'], label: 'Which', affects: 'geometry', describe: 'Posts, blocks, or blocks in front of posts.' },
    count: { type: 'range', default: 3, min: 1, max: 12, step: 1, label: 'How many', affects: 'geometry', describe: 'How many stand in the row.' },
    spacing: { type: 'range', default: 3, min: 1, max: 6, step: 0.25, label: 'Apart', affects: 'geometry', describe: 'How far they stand from each other.', unit: 'm' },
    concreteAging: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Old', affects: 'geometry', describe: 'From fresh concrete to blocks with chipped corners, cracks and moss.' },
  },
  build,
});
