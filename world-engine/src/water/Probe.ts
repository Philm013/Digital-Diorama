import * as THREE from 'three';
import { FIELD_KEYS, pick, WATER_FIELD } from './field.ts';
import { Pass, target } from './gpu.ts';

/** the water at a point: its height, how it slopes and moves there (m/s), and the bed under it */
export interface Afloat { y: number; sx: number; sz: number; vx: number; vz: number; bed: number; ready: boolean }

const N = 64;
const FRAG = /* glsl */ `
${WATER_FIELD}
uniform sampler2D uQ;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 q = texelFetch(uQ, ivec2(c.x, 0), 0);
  if (q.w < .5) { o0 = vec4(0.); return; }
  if (c.y == 0) o0 = vec4(surfaceY(q.xy), textureLod(uSurfB, surfUv(q.xy), 0.).xy * surfWeight(q.xy), bedAt(q.xy));
  else { float e = max(q.z, .05); o0 = vec4((surfaceY(q.xy + vec2(e, 0.)) - surfaceY(q.xy - vec2(e, 0.))) / (2. * e), (surfaceY(q.xy + vec2(0., e)) - surfaceY(q.xy - vec2(0., e))) / (2. * e), 0., 1.); }
}`;

interface Slot { key: unknown; at: number; out: Afloat }

/**
 * Reads the water back from the graphics card, exactly as it is drawn, for whatever floats in it: up to 64 points at a
 * time, a frame or two late, without holding the card up.
 */
export class Probe {
  private renderer: THREE.WebGLRenderer;
  private slots: (Slot | null)[] = Array.from({ length: N }, () => null);
  private byKey = new Map<unknown, number>();
  private rt = target(N, 2, { type: THREE.FloatType, linear: false });
  private data = new Float32Array(N * 4);
  private tex = new THREE.DataTexture(this.data, N, 1, THREE.RGBAFormat, THREE.FloatType);
  private pass = new Pass(FRAG, { ...pick(...FIELD_KEYS), uQ: { value: this.tex } });
  private buf = new Float32Array(N * 2 * 4);
  private busy = false;
  private works = true;
  private frame = 0;

  constructor(renderer: THREE.WebGLRenderer) { this.renderer = renderer; }

  /** the water at (x, z) for the thing `key`, `reach` metres across; ask every frame, for as long as it is wanted */
  ask(key: unknown, x: number, z: number, reach = 0.3): Afloat | null {
    let i = this.byKey.get(key) ?? -1;
    if (i < 0) {
      i = this.slots.findIndex((s) => !s);
      if (i < 0) return null;
      this.slots[i] = { key, at: 0, out: { y: 0, sx: 0, sz: 0, vx: 0, vz: 0, bed: 0, ready: false } };
      this.byKey.set(key, i);
    }
    const s = this.slots[i]!;
    s.at = this.frame;
    this.data.set([x, z, reach, 1], i * 4);
    return s.out.ready ? s.out : null;
  }

  /** nothing read so far holds any more (another world, another level) */
  reset() { this.slots.fill(null); this.byKey.clear(); this.data.fill(0); }

  update() {
    this.frame++;
    this.slots.forEach((s, i) => { if (s && s.at < this.frame - 20) { this.byKey.delete(s.key); this.slots[i] = null; this.data[i * 4 + 3] = 0; } });
    if (!this.works || this.busy || !this.byKey.size) return;
    this.tex.needsUpdate = true;
    this.pass.render(this.renderer, this.rt);
    this.busy = true;
    const asked = this.slots.slice();
    this.renderer.readRenderTargetPixelsAsync(this.rt, 0, 0, N, 2, this.buf).then(() => {
      this.busy = false;
      const b = this.buf;
      asked.forEach((s, i) => {
        const a = i * 4, g = (N + i) * 4;
        if (!s || this.slots[i] !== s || !Number.isFinite(b[a])) return;
        Object.assign(s.out, { y: b[a], vx: b[a + 1], vz: b[a + 2], bed: b[a + 3], sx: b[g], sz: b[g + 1], ready: true });
      });
    }, () => { this.works = this.busy = false; });
  }

  dispose() { this.reset(); this.rt.dispose(); this.tex.dispose(); this.pass.dispose(); }
}
