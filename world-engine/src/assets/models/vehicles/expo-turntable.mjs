// Display turntable.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import * as THREE from 'three';
import { bench, settings, poser, showNight, PI, TAU, sin, cos } from './kit.mjs';

const BASE = {
  paint: '#f4f6f7', accent: '#ff570a', trim: '#223042', metal: '#b3c6d1', glass: '#8ad9fd', lamp: '#f3fbff',
  deck: '#b57644', earth: '#98613d',
};
export const COLORWAYS = {
  default: { ...BASE }, 'Alpine blue': { ...BASE, paint: '#ecf3fc', accent: '#2183f4', trim: '#1f344e' },
  'Silver circuit': { ...BASE, paint: '#98a9b1', accent: '#ffe52f', trim: '#19232a' },
};
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  radius: {
    type: 'range', label: 'Radius', default: 3, min: 1, max: 4, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Radius of the revolving deck.',
  },
  height: {
    type: 'range', label: 'Deck height', default: 0.24, min: 0.12, max: 0.48, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height from the surrounding gallery floor.',
  },
  inlay: {
    type: 'toggle', label: 'Ring lights', default: true, affects: 'geometry',
    describe: 'Add a luminous rim and fine index marks.',
  },
});
export const rig = { deck: { axis: 'y', range: [0, 360], describe: 'Turn display', motion: 'rotate' } };
export const detach = ['deck', 'base'];
export { showNight as night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, block, cyl, ring, done } = bench(
    { id: 'expo-turntable', COLORWAYS, params, rig, signs: true }, user,
  );
  const r = p.radius, h = p.height;
  pin('base'); cyl(r, 0.26 * h, 0, 0.13 * h, 0, C.trim, 'y', 56, 0.997 * r);
  cyl(0.981 * r, 0.31 * h, 0, 0.378 * h, 0, C.metal, 'y', 56);
  cyl(0.995 * r, 0.139 * h, 0, 0.579 * h, 0, C.accent, 'y', 56); pin('deck', 0, h, 0);
  cyl(r, 0.274 * h, 0, 0.785 * h, 0, C.paint, 'y', 56, 0.982 * r);
  cyl(0.968 * r, 0.099 * h, 0, 0.934 * h, 0, C.trim, 'y', 56);
  cyl(0.95 * r, 0.126 * h, 0, 0.937 * h, 0, C.paint, 'y', 56);
  if (p.inlay) {
    ring(0.834 * r, 0.012, 0, h, 0, C.metal, 'y', 56, 4);
    for (const s of [-1, 1]) {
      const geo = new THREE.TorusGeometry(0.951 * r, 0.023, 5, 12, 1.128);
      add(geo .rotateX(PI / 2) .rotateY((s * PI) / 2 + 0.554) .translate(0, h, 0), C.accent);
    }
    ring(0.917 * r, 0.01, 0, h, 0, C.lamp, 'y', 56, 4);
    for (let i = 0; i < 32; i++) {
      const t = (TAU * i) / 32;
      block(
        i % 4 ? 0.021 : 0.048, 0.018, 0.034 * r, sin(t) * r * 0.889, h, cos(t) * r * 0.889, i % 4 ? C.metal : C.accent,
        0, t,
      );
    }
  }
  return done();
}

export default createAsset;
