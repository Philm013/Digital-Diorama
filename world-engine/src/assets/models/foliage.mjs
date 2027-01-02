import * as THREE from 'three';
import { LeafCards, SHOOT, inPhoto, spray } from '../../materials/leaves.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** chances that come the same every time for a seed */
const chances = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/**
 * Photographed leaves in place of crowns of plain shapes, in the realistic look (the cards are those of materials/leaves.mjs):
 * sprays all over a ball, boughs round the stem of a conifer, twigs that hang. `bend` says where a point is once the wind
 * has bent the tree.
 */
export class Foliage {
  constructor(seed, bend = (p) => p) { Object.assign(this, { random: chances(seed), bend, twig: new LeafCards('twig', 1), bough: new LeafCards('bough', 2), tuft: new LeafCards('bough', 1) }); }
  some(a) { return (this.random() - 0.5) * a; }
  any() { return V(this.some(2), this.some(2), this.some(2)); }
  /** a card that grows from a place in a direction, in a colour (hex) that is darker where it grows from, lit as a part of what is round `middle` */
  card(cards, from, way, long, hex, middle, { droop = 0, dark = 0.45, ...o }) {
    const k = 0.9 + this.random() * 0.2, c = inPhoto(cards.kind, new THREE.Color(hex).toArray().map((v) => v * k)), path = [0, 0.5, 1].map((s) => this.bend(from.clone().addScaledVector(way, long * s).add(V(0, -droop * long * s * s, 0))));
    cards.add(path, { sag: 0.15, normal: (p) => p.clone().sub(middle).normalize().add(V(0, 0.45, 0)).normalize(), color: (s) => c.map((v) => v * (dark + (1.05 - dark) * s)), ...o });
  }
  /**
   * Leaves all over a clump, { middle, r: its radii as a vector, hex }, but for those deep inside one of the `others`. `size`:
   * how long a spray is; `round`: the middle of the whole crown; `spiny`: needles, and flowers of the colour `bloom`.
   */
  clump({ middle, r, hex, bloom }, others, size, { round = middle, spiny } = {}) {
    const n = Math.ceil((spiny ? 70 : 46) * (r.x / size) ** 2), turn = this.random() * TAU;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = turn + i * 2.39996, q = Math.sqrt(1 - y * y), out = V(Math.cos(a) * q, y, Math.sin(a) * q), at = out.clone().multiply(r).add(middle), long = size * (0.75 + this.random() * 0.5);
      if (y < -0.7 || others.some((o) => o.middle !== middle && at.clone().sub(o.middle).divide(o.r).length() < 0.8)) continue;
      const way = out.clone().add(V(this.some(1.1), 0.25 + this.some(0.8), this.some(1.1))).normalize(), from = at.addScaledVector(out, -long * 0.68), { on, broad } = spray(this.random);
      if (spiny) this.card(this.tuft, from, way, long, hex, round, { on: SHOOT, wide: long * 0.9, dark: 0.6, up: this.any() }); else this.card(this.twig, from, way, long, hex, round, { on, wide: long * broad * 1.2, droop: 0.12, up: this.any() });
      if (bloom && y > -0.2 && this.random() < 0.6) for (const s of [0.55, 0.8, 1]) this.card(this.tuft, from.clone().addScaledVector(way, long * s * 0.9), this.any().add(out).normalize(), long * 0.24, bloom, round, { on: SHOOT, wide: long * 0.24, dark: 0.9, up: this.any() });
    }
  }
  /** boughs round a stem at one height, `reach` long, with tufts of needles along them */
  storey(stem, reach, hex, round = stem) {
    const n = Math.max(6, Math.round(6 + reach * 2)), turn = this.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + this.some(0.5), long = reach * (0.8 + this.random() * 0.4), from = stem.clone().add(V(Math.cos(a) * 0.06, this.some(0.5) * reach, Math.sin(a) * 0.06)), way = V(Math.cos(a), 0.25 + this.some(0.3), Math.sin(a)).normalize();
      this.card(this.bough, from, way, long, hex, round, { wide: long * 0.95, droop: 0.22, up: V(this.some(1), 1, this.some(1)) });
      for (let k = 0; k < 6; k++) { const s = 0.45 + k * 0.1, side = (k % 2 ? 0.7 : -0.7) * (1.1 - s); this.needles(from.clone().addScaledVector(way, long * s).add(V(0, -0.2 * long * s * s, 0)), V(way.x - way.z * side, 0.75, way.z + way.x * side).normalize(), 0.24 + reach * 0.1, hex, round); }
    }
  }
  /** a tuft of long needles */
  needles(at, way, long, hex, round) { this.card(this.tuft, at, way, long, hex, round, { on: SHOOT, wide: long * 1.1, dark: 0.7, up: this.any() }); }
  /** a twig that hangs from a place, with narrow leaves all along it */
  strand(from, long, hex, round) { this.card(this.bough, from, V(this.some(0.16), -1, this.some(0.16)).normalize(), long, hex, round, { wide: Math.min(0.7, long * 0.3), dark: 0.8, up: V(this.some(2), 0, this.some(2)) }); }
  /** the meshes of what has grown */
  meshes() { return [['sprays', this.twig], ['boughs', this.bough], ['needles', this.tuft]].filter(([, c]) => c.triangles).map(([name, c]) => c.mesh(name)); }
}
