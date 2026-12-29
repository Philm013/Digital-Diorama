import * as THREE from 'three';
import { Geo, LEAF, TAU, V, blob, leaf, lathe, lerp, noise3, sheet, sideOf, sweep, wobble, type RGB, type RNG } from '../proc/kit.ts';

/**
 * The small life of the sea floor, a hand's breadth across: tufts of seagrass and seaweed, young corals, broken coral,
 * shells and mussels. Their vertices carry only light and dark (1 is the colour itself), so that whoever uses them gives
 * each its colour: the ground cover draws them by the hundred, the reef models grow them on their rocks.
 */
export const grey = (k: number): RGB => [k, k, k];
const disc = (R: RNG, r: number) => { const a = R() * TAU, d = Math.sqrt(R()) * r; return V(Math.cos(a) * d, 0, Math.sin(a) * d); };
const flat = (a: number) => V(Math.cos(a), 0, Math.sin(a));

export type Form = (g: Geo, R: RNG, fine: number) => void;
export const SMALL_SEA: Record<'seagrass' | 'algae' | 'corals' | 'rubble' | 'shells' | 'mussels', Form[]> = {
  seagrass: [(g, R, fine) => {
    for (let i = 0, n = Math.round(lerp(4, 8, fine)); i < n; i++) {
      const a = R() * TAU, out = flat(a), d = V(0, 1, 0).addScaledVector(out, 0.08 + R() * 0.3).normalize();
      leaf(g, disc(R, 0.09), d, V(-out.z, 0, out.x), 0.3 + R() * 0.34, 0.017 + R() * 0.009, { shape: LEAF.strap, segs: fine < 0.6 ? 2 : 4, color: grey(0.52), tip: [1.22, 1.12, 0.86], curl: 0.2 + R() * 0.55, flat: true, bias: V(0, 1, 0), biasAmt: 0.6 });
    }
  }],
  algae: [
    // sea lettuce: ruffled leaves in a loose rosette
    (g, R, fine) => {
      for (let i = 0, n = Math.round(lerp(4, 7, fine)); i < n; i++) {
        const a = (i / n) * TAU + R(), out = flat(a), side = V(-out.z, 0, out.x), len = 0.12 + R() * 0.1, wide = len * (0.75 + R() * 0.4), up = 0.5 + R() * 0.5, ph = R() * TAU;
        sheet(g, 3, 3, (u, v) => { const w = Math.sin(Math.PI * Math.min(1, 0.16 + v * 0.72)) * wide * 0.5, ruffle = Math.sin(u * TAU * 1.3 + ph + v * 2) * 0.03 * v; return V(0, 0.005, 0).addScaledVector(out, len * (v * (1.1 - up * 0.4) + ruffle)).addScaledVector(side, (u - 0.5) * 2 * w).add(V(0, len * (up * v * (1.5 - 0.6 * v)) + ruffle, 0)); }, (u, v) => grey(0.6 + 0.55 * v + 0.1 * Math.abs(u - 0.5)));
      }
    },
    // a feathery tuft
    (g, R, fine) => {
      for (let i = 0, n = Math.round(lerp(4, 8, fine)); i < n; i++) {
        const a = R() * TAU, out = flat(a), d = V(0, 1, 0).addScaledVector(out, 0.2 + R() * 0.55).normalize(), side = V(-out.z, 0, out.x), len = 0.13 + R() * 0.15, at = disc(R, 0.03);
        leaf(g, at, d, side, len, 0.016, { shape: LEAF.lance, segs: 2, color: grey(0.55), tip: grey(1.1), curl: 0.35, flat: true });
        for (let k = 0, m = Math.round(lerp(3, 6, fine)); k < m; k++) { const t = 0.25 + (k / m) * 0.65, s = k % 2 ? 1 : -1; leaf(g, at.clone().addScaledVector(d, len * t), d.clone().addScaledVector(side, s * 1.1).normalize(), out, len * (0.5 - t * 0.28), 0.014, { shape: (t0) => 1 - 0.8 * t0, segs: 1, color: grey(0.8), tip: grey(1.2), flat: true }); }
      }
    },
    // brown straps, forked
    (g, R, fine) => {
      for (let i = 0, n = Math.round(lerp(5, 8, fine)); i < n; i++) {
        const a = (i / n) * TAU + R(), out = flat(a), d = V(0, 1, 0).addScaledVector(out, 0.35 + R() * 0.8).normalize(), side = V(-out.z, 0, out.x), len = 0.12 + R() * 0.12;
        leaf(g, disc(R, 0.025), d, side, len, 0.026, { shape: (t) => Math.min(1, 0.35 + t * 2.4) * (1 - 0.3 * t ** 5), segs: 3, color: grey(0.62), tip: grey(1.05), edge: grey(1.1), curl: 0.8 + R() * 0.5, twist: (R() - 0.5) * 1.6, flat: true });
        if (fine > 0.6) for (const s of [-1, 1]) leaf(g, V(0, 0, 0).addScaledVector(d, len * 0.5), d.clone().addScaledVector(side, s * 0.55).normalize(), side, len * 0.52, 0.019, { shape: (t) => Math.min(1, 0.4 + t * 2) * (1 - 0.3 * t ** 5), segs: 2, color: grey(0.8), tip: grey(1.12), curl: 0.7, flat: true });
      }
    },
  ],
  corals: [
    // a branching nubbin with pale tips
    (g, R, fine) => {
      for (let i = 0, n = Math.round(lerp(6, 11, fine)); i < n; i++) {
        const a = (i / n) * TAU + R() * 0.8, out = flat(a), lean = i < n * 0.35 ? 0.15 : 0.5 + R() * 0.45, d = V(0, 1, 0).addScaledVector(out, lean).normalize(), len = 0.075 + R() * 0.07, at = out.clone().multiplyScalar(0.015 + R() * 0.03), end = at.clone().addScaledVector(d, len).add(V((R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.02));
        const paint = (t: number): RGB => grey(0.5 + 0.75 * t * t + 0.2 * t);
        sweep(g, [at, end], (t) => 0.013 * (1 - t * 0.35), { sides: 4, color: paint });
        if (fine > 0.4) { const k = at.clone().lerp(end, 0.45 + R() * 0.25); sweep(g, [k, k.clone().addScaledVector(wobble(d, 0.8, R), len * 0.5)], (t) => 0.0095 * (1 - t * 0.35), { sides: 4, color: (t) => paint(0.4 + t * 0.6) }); }
      }
    },
    // low mounds grown together, with winding ridges
    (g, R, fine) => {
      const s = R() * 50;
      for (let i = 0, n = 3 + Math.round(R()); i < n; i++) {
        const a = (i / n) * TAU + R(), k = i ? 0.45 + R() * 0.35 : 1, d = i ? 0.075 + R() * 0.035 : 0;
        blob(g, V(Math.cos(a) * d, 0.012 * k, Math.sin(a) * d), 0.085 * k, 0.062 * k, 0.08 * k, (n0) => { const w = Math.abs(((noise3(n0.x * 2.2 * k + s, n0.y * 2.2 * k, n0.z * 2.2 * k + i) * 11) % 1) - 0.5) * 2; return grey(lerp(0.5, 1.08, w) * (0.55 + 0.5 * Math.max(0, n0.y))); }, { w: Math.round(lerp(7, 14, fine)), h: Math.round(lerp(4, 8, fine)), bump: (n0) => (noise3(n0.x * 2 + s, n0.y * 2, n0.z * 2 + i) - 0.5) * 0.45 });
      }
    },
    // plates like saucers, one over the other, on a short foot
    (g, R, fine) => {
      const around = Math.round(lerp(9, 18, fine)), n = fine > 0.3 ? 3 : 2;
      sweep(g, [V(0, -0.01, 0), V(0, 0.07, 0)], () => 0.02, { sides: 4, color: () => grey(0.4) });
      for (let k = 0; k < n; k++) {
        const ph = R() * TAU, lean = R() * TAU, off = k ? 0.05 : 0, r0 = (k ? 0.075 : 0.105) * (0.85 + R() * 0.3), y0 = 0.075 - k * 0.026, s = R() * 40;
        sheet(g, around, fine > 0.5 ? 3 : 2, (u, v) => { const a = u * TAU, r = v * r0 * (0.78 + 0.44 * noise3(Math.cos(a) * 1.5 + s, 0, Math.sin(a) * 1.5)); return V(Math.cos(a) * r + Math.cos(lean) * off, y0 + v * v * 0.022 + Math.sin(a * 4 + ph) * 0.007 * v * v + Math.cos(a - lean) * r * 0.16, Math.sin(a) * r + Math.sin(lean) * off); }, (u, v) => grey((0.5 + 0.6 * v * v) * (0.86 + 0.28 * noise3(Math.cos(u * TAU) * 6 + s, v * 4, Math.sin(u * TAU) * 6))));
      }
    },
    // knobbly fingers
    (g, R, fine) => {
      for (let i = 0, n = Math.round(lerp(4, 8, fine)); i < n; i++) {
        const at = disc(R, 0.055), d = V(0, 1, 0).add(at.clone().multiplyScalar(4)).normalize(), len = 0.05 + R() * 0.09, ph = R() * 9;
        sweep(g, [0, 0.45, 0.85, 1].map((t) => at.clone().addScaledVector(d, len * t)), (t) => 0.017 * (1 + 0.28 * Math.sin(t * 7 + ph) - (t > 0.95 ? 0.4 : 0)), { sides: 5, color: (t) => grey(0.55 + 0.5 * t) });
      }
    },
    // a soft one: a crown of tentacles
    (g, R, fine) => {
      sweep(g, [V(0, -0.01, 0), V(0, 0.045, 0)], (t) => 0.026 + 0.014 * t, { sides: 6, color: () => grey(0.62) });
      for (let i = 0, n = Math.round(lerp(12, 26, fine)); i < n; i++) {
        const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n), out = flat(a), d = V(0, 1, 0).addScaledVector(out, r * 1.1).normalize();
        leaf(g, out.clone().multiplyScalar(r * 0.036).add(V(0, 0.045, 0)), d, V(-out.z, 0, out.x), 0.06 + R() * 0.035, 0.011, { shape: (t) => 0.75 + 0.35 * t, segs: 2, color: grey(0.7), tip: grey(1.35), curl: 0.35, flat: true, bias: out, biasAmt: 0.4 });
      }
    },
  ],
  rubble: [
    (g, R) => {
      const a = R() * TAU, d = flat(a), len = 0.1 + R() * 0.05, p = [V(0, 0.012, 0).addScaledVector(d, -len / 2), V((R() - 0.5) * 0.02, 0.022, (R() - 0.5) * 0.02), V(0, 0.01, 0).addScaledVector(d, len / 2)];
      sweep(g, p, (t) => 0.014 - 0.005 * t, { sides: 4, color: (t) => grey(0.8 + 0.25 * t), capStart: true });
      sweep(g, [p[1], p[1].clone().add(sideOf(d).multiplyScalar(0.045)).add(V(0, 0.018, 0))], () => 0.009, { sides: 4, color: () => grey(1) });
    },
    (g, R) => { const s = R() * 40; blob(g, V(0, 0.014, 0), 0.05, 0.028, 0.04, (n) => grey(0.75 + 0.35 * Math.max(0, n.y)), { w: 6, h: 4, bump: (n) => (noise3(n.x * 2.4 + s, n.y * 2.4, n.z * 2.4) - 0.5) * 0.7 }); },
  ],
  shells: [
    // a scallop, ribbed
    (g) => { sheet(g, 9, 2, (u, v) => { const a = lerp(0.16, Math.PI - 0.16, u), r = v * 0.05 * (1 + 0.05 * Math.cos(u * 9 * TAU)); return V(Math.cos(a) * r, 0.006 + Math.sin(v * Math.PI * 0.8) * 0.014, Math.sin(a) * r - 0.022); }, (u, v) => grey((Math.round(u * 9) % 2 ? 1.12 : 0.82) * (0.8 + 0.25 * v))); },
    // a whelk on its side
    (g, _R, fine) => {
      const m = g.mark(), turns = 5;
      lathe(g, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [Math.max(0.0008, 0.021 * (1 - t) ** 0.85 * (0.86 + 0.16 * Math.sin(t * turns * TAU))), t * 0.075] as [number, number]; }), V(0, 0, 0), fine < 0.6 ? 6 : 8, (t, a) => grey(0.72 + 0.4 * (0.5 + 0.5 * Math.sin(t * turns * TAU + a))));
      g.transformFrom(m, new THREE.Matrix4().makeRotationZ(-1.42).setPosition(-0.03, 0.018, 0));
    },
    // the bare round shell of an urchin
    (g) => { blob(g, V(0, 0.012, 0), 0.034, 0.02, 0.034, (n) => grey(0.72 + 0.32 * (0.5 + 0.5 * Math.cos(Math.atan2(n.z, n.x) * 10))), { w: 10, h: 4 }); },
  ],
  mussels: [(g, R, fine) => {
    for (let i = 0, n = Math.round(lerp(4, 7, fine)); i < n; i++) {
      const m = g.mark(), at = disc(R, 0.06), len = 0.032 + R() * 0.02;
      blob(g, V(0, 0, 0), len * 0.42, len, len * 0.36, (v) => grey(lerp(0.75, 1.5, Math.max(0, v.y)) * (0.8 + 0.3 * Math.abs(v.x))), { w: 5, h: 4, bump: (v) => -0.35 * Math.max(0, -v.y) });
      g.transformFrom(m, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((R() - 0.5) * 1.5, R() * TAU, (R() - 0.5) * 1.5)).setPosition(at.x, len * 0.6, at.z));
    }
  }],
};

/** Grows one of the small forms on a surface, in a colour: where, the way the surface faces, its size and its turn. */
export function growSmall(g: Geo, form: Form, R: RNG, fine: number, at: THREE.Vector3, up: THREE.Vector3, size: number, colour: RGB) {
  const m = g.mark();
  form(g, R, fine);
  for (let k = m.v * 3; k < g.c.length; k++) g.c[k] *= colour[k % 3];
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), R() * TAU));
  g.transformFrom(m, new THREE.Matrix4().compose(at, q, V(size, size, size)));
}
