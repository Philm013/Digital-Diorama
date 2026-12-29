import * as THREE from 'three';
import { HASH } from './field.ts';
import { Pass, target } from './gpu.ts';

/** The look of foam, drawn once: R and B are lacy maps that a rising threshold fills in, G its bubbles, A a soft breakup. */
const FOAM = /* glsl */ `${HASH}
float th(vec2 p, float f, float s) { return hash12(mod(p, f) + s * 17.7); }
float tn(vec2 p, float f, float s) {
  p *= f; vec2 i = floor(p), w = fract(p); w = w * w * (3. - 2. * w);
  return mix(mix(th(i, f, s), th(i + vec2(1, 0), f, s), w.x), mix(th(i + vec2(0, 1), f, s), th(i + 1., f, s), w.x), w.y);
}
float tfbm(vec2 p, float f, float s) { float a = .5, r = 0., n = 0.; for (int i = 0; i < 6; i++) { r += a * tn(p, f, s + float(i)); n += a; a *= .52; f *= 2.; } return r / n; }
vec2 cells(vec2 p, float f, float s) {
  p *= f; vec2 i = floor(p), w = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + .1 + .8 * hash22(mod(i + o, f) + s * 9.1) - w; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(vec2(a, b));
}
float lace(vec2 p, float s) {
  p += (vec2(tfbm(p, 5., s + 3.), tfbm(p, 5., s + 8.)) - .5) * .13;
  vec2 a = cells(p, 6., s), b = cells(p, 15., s + 1.), c = cells(p, 37., s + 2.);
  float r1 = 1. - smoothstep(.0, .40, a.y - a.x), r2 = 1. - smoothstep(.0, .46, b.y - b.x), r3 = 1. - smoothstep(0., .55, c.y - c.x);
  float t = max(r1 * .95, r2 * .72) * .62 + r2 * .2 + r3 * .22, n = tfbm(p, 6., s + 4.);
  return clamp(t * (.55 + .8 * n) + (n - .5) * .22, 0., 1.);
}
void main() {
  vec2 c = cells(vUv, 52., 9.), d = cells(vUv, 96., 4.); float b = sqrt(max(0., 1. - c.x * c.x * 2.2)) * .65 + sqrt(max(0., 1. - d.x * d.x * 2.4)) * .35;
  o0 = vec4(lace(vUv, 1.), b, lace(vUv.yx + .37, 6.), tfbm(vUv, 5., 3.));
}`;

export function drawFoam(renderer: THREE.WebGLRenderer, size: number): THREE.WebGLRenderTarget {
  const t = target(size, size, { type: THREE.UnsignedByteType, mips: true, repeat: true, anisotropy: 8 }), p = new Pass(FOAM, {});
  p.render(renderer, t);
  p.dispose();
  return t;
}
