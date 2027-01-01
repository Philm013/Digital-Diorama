/*
 * The geology collection: the shared library of its models.
 * Rocks and crystals are made of facets whose points carry their own colours. Two skins make them what they are: `rock`
 * draws the grains, layers, holes and seams that a rock is made of, `gem` lets light through a crystal. The pieces are
 * put together by the furniture's kit, which also gives them their photographs in a world with the realistic look.
 * Generated geometry and palettes: MIT.
 */
import * as THREE from 'three';
import { mesh, plain, tone } from '../furniture/kit.mjs';

export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** the same numbers every time for one seed */
export function randomFor(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** one colour on its way to another */
export const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

const hsl = (hex) => new THREE.Color(hex).getHSL({});
/** the colours that go with a main one, for another main colour: as far from it in hue, strength and light as they were */
export function recoloured([main, ...others], color) {
  if (!color || color.toLowerCase() === main) return [main, ...others];
  const a = hsl(main), b = hsl(color);
  return [color, ...others.map((hex) => { const o = hsl(hex); return '#' + new THREE.Color().setHSL((((b.h + o.h - a.h) % 1) + 1) % 1, clamp(b.s * (a.s > 0.02 ? o.s / a.s : 1), 0, 1), clamp(b.l + o.l - a.l, 0.02, 0.98)).getHexString(); })];
}
/* ------------------------------------------------------------------ settings */
export const choice = (options, label, describe, affects = 'geometry') => ({ type: 'choice', default: options[0], options, label, affects, describe });
export const range = (value, min, max, step, label, describe, affects = 'geometry') => ({ type: 'range', default: value, min, max, step, label, affects, describe });
export const toggle = (value, label, describe, affects = 'geometry') => ({ type: 'toggle', default: value, label, affects, describe });

/* ------------------------------------------------------------------ facets */
// normals of triangles that share a corner are joined where they turn less than this from each other (cosine)
function normalsOf(at, crease) {
  const n = at.length / 9, flat = new Float32Array(n * 3), size = new Float32Array(n), out = new Float32Array(at.length);
  for (let t = 0; t < n; t++) {
    const i = t * 9, ux = at[i + 3] - at[i], uy = at[i + 4] - at[i + 1], uz = at[i + 5] - at[i + 2], vx = at[i + 6] - at[i], vy = at[i + 7] - at[i + 1], vz = at[i + 8] - at[i + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    flat.set([x / l, y / l, z / l], t * 3); size[t] = l;
  }
  if (!(crease < 1)) { for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) out.set(flat.subarray(t * 3, t * 3 + 3), t * 9 + k * 3); return out; }
  const near = new Map(), key = (i) => `${Math.round(at[i] * 2e4)},${Math.round(at[i + 1] * 2e4)},${Math.round(at[i + 2] * 2e4)}`, keys = new Array(n * 3);
  for (let c = 0; c < n * 3; c++) { const k = (keys[c] = key(c * 3)), list = near.get(k); if (list) list.push((c / 3) | 0); else near.set(k, [(c / 3) | 0]); }
  for (let c = 0; c < n * 3; c++) {
    const t = (c / 3) | 0, fx = flat[t * 3], fy = flat[t * 3 + 1], fz = flat[t * 3 + 2]; let x = 0, y = 0, z = 0;
    for (const o of near.get(keys[c])) { const ox = flat[o * 3], oy = flat[o * 3 + 1], oz = flat[o * 3 + 2]; if (ox * fx + oy * fy + oz * fz > crease) { x += ox * size[o]; y += oy * size[o]; z += oz * size[o]; } }
    const l = Math.hypot(x, y, z) || 1; out.set([x / l, y / l, z / l], c * 3);
  }
  return out;
}

/** Triangles whose corners name the zone of a palette that colours them (or give the colour itself). */
export class Facets {
  constructor(colours = {}) { this.at = []; this.shown = []; this.palette = new Map(Object.entries(colours).map(([k, v]) => [k, new THREE.Color(v)])); }
  colour(zone) { let c = this.palette.get(zone); if (!c) this.palette.set(zone, (c = new THREE.Color(zone))); return c; }
  tri(a, b, c, zone) {
    const each = Array.isArray(zone);
    [a, b, c].forEach((p, i) => { const k = this.colour(each ? zone[i] : zone); if (p.isVector3) this.at.push(p.x, p.y, p.z); else this.at.push(p[0], p[1], p[2]); this.shown.push(k.r, k.g, k.b); });
  }
  quad(a, b, c, d, zone) {
    if (Array.isArray(zone)) { this.tri(a, b, c, [zone[0], zone[1], zone[2]]); this.tri(a, c, d, [zone[0], zone[2], zone[3]]); } else { this.tri(a, b, c, zone); this.tri(a, c, d, zone); }
  }
  polygon(points, zone) { for (let i = 1; i < points.length - 1; i++) this.tri(points[0], points[i], points[i + 1], zone); }
  /** takes on a shape as it stands, in one colour or in the colours its points carry */
  add(geometry, zone, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, a = g.attributes.position, own = g.attributes.color, p = new THREE.Vector3(), c = own ? null : this.colour(zone);
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i); if (matrix) p.applyMatrix4(matrix);
      this.at.push(p.x, p.y, p.z);
      if (own) this.shown.push(own.getX(i), own.getY(i), own.getZ(i)); else this.shown.push(c.r, c.g, c.b);
    }
    return this;
  }
  /** `crease`: the angle in degrees up to which two facets look like one round surface (0: every facet by itself) */
  geometry(crease = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normalsOf(this.at, crease ? Math.cos(crease * Math.PI / 180) : 1), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.shown, 3));
    return g;
  }
}

/* ------------------------------------------------------------------ what they are made of */
/** plain matter in the colours of its points */
export const solid = (more = {}) => tone('#ffffff', null, { painted: true, roughness: 0.86, ...more });

// the nearest of the seeds strewn through a body, one to each cell of a grid: its dots, and how much nearer it is than the next
const SEEDS = `vec3 rkDots(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    vec3 rkSeed(vec3 q, out float d1, out float d2) {
      vec3 corner = floor(q - .5), id = vec3(0.); d1 = 9.; d2 = 9.;
      for (int i = 0; i < 8; i++) {
        vec3 c = corner + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), h = rkDots(c + 40.), r = c + .5 + (h - .5) * .92 - q; float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; id = h; } else d2 = min(d2, d);
      }
      d1 = sqrt(d1); d2 = sqrt(d2);
      return id;
    }`;
const GEM = {
  key: 'gem',
  vertex: ['attribute float gemCell; varying vec3 vGem, vGemAt, vGemEye, vGemUp;', `{
    vec4 at = vec4(position, 1.);
    #ifdef USE_INSTANCING
    at = instanceMatrix * at;
    #endif
    vGem = vec3(shine.zw, gemCell); vGemAt = position; vGemUp = normal; vGemEye = transpose(mat3(modelMatrix)) * (cameraPosition - (modelMatrix * at).xyz);
  }`],
  fragment: [['#include <common>', `varying vec3 vGem;   // how clear, how filmy, planes inside it per metre
    varying vec3 vGemAt, vGemEye, vGemUp;
    ${SEEDS}
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
    #define GEM_LIGHT(way, dim) textureCubeUV(envMap, envMapRotation * (way), dim).rgb * envMapIntensity
    #elif NUM_HEMI_LIGHTS > 0
    #define GEM_LIGHT(way, dim) mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, smoothstep(-.5, .6, (way).y)) * .5
    #else
    #define GEM_LIGHT(way, dim) ambientLightColor * (.35 + .25 * (way).y)
    #endif`], ['#include <aomap_fragment>', `if (vGem.x > 0.) {
    // the light that comes through: the eye's ray, bent by this face, meets a plane inside and is thrown on from there
    vec3 eye = normalize(vGemEye), up = normalize(vGemUp), bent = refract(-eye, up, .65), ways = inverseTransformDirection(refract(-geometryViewDir, normal, .65), viewMatrix); float d1, d2;
    vec3 id = rkSeed((vGemAt + bent * .8 / vGem.z) * vGem.z, d1, d2), plane = normalize(id - .5), inner = reflect(bent, plane), back = reflect(inner, normalize(id.zxy - .5));
    float slant = clamp(dot(up, eye), 0., 1.), rim = d2 - d1, px = fwidth(rim), edge = (1. - smoothstep(.0, .05 + px, rim)) * smoothstep(.5, .1, px);
    vec3 body = max(diffuseColor.rgb, vec3(.0005)), seen = GEM_LIGHT(ways, .2) * .3 + GEM_LIGHT(inner, .1) * (.12 + 1.05 * id.y * id.y) + GEM_LIGHT(back, .1) * .5 * id.z * id.z;
    #if NUM_DIR_LIGHTS > 0
    { vec3 sun = inverseTransformDirection(directionalLights[0].direction, viewMatrix); float lit = max(dot(sun, ways), 0.), flash = max(dot(sun, inner), 0.); seen += directionalLights[0].color * (lit * lit * .08 + pow(flash, 12.) * 1.1 + .015); }
    #endif
    // the longer its way through, the deeper the colour
    body = pow(body, vec3(mix(1.6, .8, slant) + (id.x - .5) * 1.1)) * 1.35;
    float clear = vGem.x; reflectedLight.directDiffuse *= 1. - clear * .86; reflectedLight.indirectDiffuse *= 1. - clear * .86;
    totalEmissiveRadiance += seen * (body + edge * .07) * clear;
  }
  if (vGem.y > 0.) { // a film on it splits the colours
    vec3 film = mix(vec3(1.), 1. + cos(6.2832 * (dot(normal, geometryViewDir) * 1.5 + vec3(0., .33, .67))), vGem.y);
    reflectedLight.directSpecular *= film; reflectedLight.indirectSpecular *= film; reflectedLight.indirectDiffuse *= mix(vec3(1.), film, .4);
  }`]],
  put: (f) => [['shine', 4, [Math.round(f.roughness * 255), Math.round(f.metalness * 255), Math.round((f.clear ?? 0) * 255), Math.round((f.film ?? 0) * 255)], Uint8Array], ['gemCell', 1, [1 / (f.cell ?? 0.04)]]],
};
/** a crystal in the colours of its points. clear: how much light goes through it; cell: how far apart the planes inside it are (m); film: how much its surface shimmers */
export const gem = (more = {}) => tone('#ffffff', null, { painted: true, roughness: 0.2, clear: 0.5, skin: GEM, ...more });

const ROCK = {
  key: 'rock',
  vertex: ['attribute vec4 grainA, grainB, grainC, grainD; flat varying vec4 vGrainA, vGrainB, vGrainC, vGrainD; varying vec3 vSpeck;', 'vGrainA = grainA; vGrainB = grainB; vGrainC = grainC; vGrainD = grainD; vSpeck = position;'],
  fragment: [
    ['#include <common>', `flat varying vec4 vGrainA;   // the second mineral: the root of its colour, its share
    flat varying vec4 vGrainB;   // the third
    flat varying vec4 vGrainC;   // grains per metre, how flat they lie, layers per metre, how far those wander (m)
    flat varying vec4 vGrainD;   // share of holes, width of seams (shares of a grain), how much the faces glint, metal of the third mineral
    varying vec3 vSpeck;
    float rkOre = 0., rkHigh = 0., rkGlint = 0.; vec3 rkTilt = vec3(0.);
    ${SEEDS}`],
    ['#include <color_fragment>', `if (vGrainC.x > 0.) {
      vec3 p = vSpeck;
      p.y += vGrainC.w * (sin(p.x * 23. + p.z * 9.) + .5 * sin(p.x * 51. - p.z * 37. + 1.7));
      // the grain this spot is part of: the nearest of the seeds strewn through the rock
      float d1, d2; vec3 q = p * vec3(vGrainC.x, vGrainC.x * vGrainC.y, vGrainC.x), id = rkSeed(q, d1, d2);
      // (grains finer than a pixel show as their mean)
      float px = max(length(fwidth(q)) * .6, 1e-4), near = 1. - smoothstep(.4, 1.2, px), rim = d2 - d1, a = vGrainA.a, b = vGrainB.a;
      if (vGrainC.z > 0.) { float at = p.y * vGrainC.z * 6.2832, band = smoothstep(-.7, .7, sin(at + 1.2 * sin(p.x * 13. + p.z * 8.)) * .6 + .45 * sin(at * .37 + 2. * sin(p.x * 7. - p.z * 11.)) + .35 * sin(at * 2.3 + 1.)); a = min(1., a * 2. * band); b = min(1. - a, b * 2. * band); }
      float pick = fract(id.x * 13.7 + id.z * 3.1), third = step(1. - b, pick), hole = step(id.x, vGrainD.x) * vGrainD.x;
      vec3 base = diffuseColor.rgb, ca = vGrainA.rgb * vGrainA.rgb, cb = vGrainB.rgb * vGrainB.rgb, mean = mix(mix(base, ca, a), cb, b), one = mix(mix(base, ca, step(pick, a)), cb, third) * (.84 + .32 * id.y);
      one = mix(mix(one, mean, .5), one, smoothstep(0., px * 1.5, rim));
      float seam = vGrainD.y > 0. ? 1. - smoothstep(vGrainD.y * .6 - px, vGrainD.y * .6 + px, rim) : 0.;
      one = mix(one, cb, seam);
      float pit = hole > 0. ? 1. - smoothstep(-.14, .03, d1 - (.24 + .3 * id.y)) : 0.;
      one *= 1. - .62 * pit; mean *= 1. - vGrainD.x * .22;
      diffuseColor.rgb = mix(mean, one, near);
      rkOre = mix(b, max(third, seam), near) * vGrainD.w; rkGlint = vGrainD.z * near * step(.45, id.z);
      rkHigh = (-pit * .3 / vGrainC.x + (1. - seam) * .05 * step(.001, vGrainD.y) / max(vGrainC.x, 400.)) * near;
      rkTilt = (rkDots(id * 91. + 7.) - .5) * vGrainD.z * near;
    }`],
    ['#include <normal_fragment_begin>', `if (vGrainC.x > 0.) {
      normal = normalize(normal + mat3(viewMatrix) * rkTilt);
      vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float area = dot(sx, r1);
      vec3 slope = sign(area) * (dFdx(rkHigh) * r1 + dFdy(rkHigh) * r2);
      if (abs(area) > 1e-14) normal = normalize(abs(area) * normal - clamp(slope, -2. * abs(area), 2. * abs(area)));
    }`],
    ['#include <lights_physical_fragment>', null, 'metalnessFactor = max(metalnessFactor, rkOre); roughnessFactor = mix(roughnessFactor * (1. - .45 * rkGlint), .26, rkOre);'],
  ],
  put: (f) => {
    const g = f.grains ?? {}, [a, sa] = g.second ?? ['#000000', 0], [b, sb] = g.third ?? ['#000000', 0], root = (hex, share) => { const c = new THREE.Color(hex); return [...[c.r, c.g, c.b].map((v) => Math.sqrt(v)), share]; };
    return [['grainA', 4, root(a, sa)], ['grainB', 4, root(b, sb)], ['grainC', 4, [g.size ? 1 / g.size : 0, g.flat ?? 1, g.layers ?? 0, g.fold ?? 0]], ['grainD', 4, [g.holes ?? 0, g.seams ?? 0, g.glint ?? 0, g.ore ?? 0]]];
  },
};
/**
 * Rock in the colours of its points. grains: size (m), second and third ([colour, share] of the other minerals), flat
 * (how much flatter than wide they lie), layers (per metre, in which the other minerals gather), fold (m), holes (share),
 * seams (width between the grains, in the third colour), glint, ore (how metallic the third is).
 */
export const rock = (grains, more = {}) => tone('#ffffff', null, { painted: true, roughness: 0.9, skin: ROCK, grains, ...more });

/* ------------------------------------------------------------------ lettering */
// the strokes of each letter, in a box one high and one wide
const FONT = {
  A: '0 0 .5 1 1 0|.2 .4 .8 .4', B: '0 0 0 1 .65 1 .94 .83 .94 .65 .65 .5 0 .5|.65 .5 1 .34 1 .16 .68 0 0 0', C: '1 .84 .76 1 .28 1 0 .74 0 .25 .28 0 .76 0 1 .17', D: '0 0 0 1 .55 1 .9 .78 1 .5 .9 .22 .55 0 0 0',
  E: '1 1 0 1 0 0 1 0|0 .51 .79 .51', F: '0 0 0 1 1 1|0 .52 .79 .52', G: '1 .83 .75 1 .27 1 0 .73 0 .25 .27 0 .77 0 1 .24 1 .48 .55 .48', H: '0 0 0 1|1 0 1 1|0 .5 1 .5', I: '.5 1 .5 0', J: '0 .2 .22 0 .63 0 .85 .24 .85 1',
  K: '0 0 0 1|1 1 0 .46 1 0', L: '0 1 0 0 1 0', M: '0 0 0 1 .5 .4 1 1 1 0', N: '0 0 0 1 1 0 1 1', O: '.28 0 0 .25 0 .75 .28 1 .72 1 1 .75 1 .25 .72 0 .28 0', P: '0 0 0 1 .7 1 1 .8 1 .61 .7 .44 0 .44',
  Q: '.28 0 0 .25 0 .75 .28 1 .72 1 1 .75 1 .25 .72 0 .28 0|.58 .28 1.08 -.1', R: '0 0 0 1 .7 1 1 .8 1 .61 .7 .45 0 .45|.57 .45 1 0', S: '1 .82 .75 1 .25 1 0 .8 0 .65 .25 .52 .76 .46 1 .3 1 .17 .75 0 .25 0 0 .18', T: '0 1 1 1|.5 1 .5 0',
  U: '0 1 0 .24 .25 0 .75 0 1 .24 1 1', V: '0 1 .5 0 1 1', W: '0 1 .22 0 .5 .62 .78 0 1 1', X: '0 0 1 1|0 1 1 0', Y: '0 1 .5 .52 1 1|.5 .52 .5 0', Z: '0 1 1 1 0 0 1 0',
  0: '.25 0 0 .25 0 .75 .25 1 .75 1 1 .75 1 .25 .75 0 .25 0', 1: '.15 .75 .55 1 .55 0', 2: '0 .78 .24 1 .74 1 1 .77 1 .6 0 0 1 0', 3: '0 .85 .25 1 .74 1 1 .8 .75 .52 .38 .5|.75 .52 1 .28 1 .16 .74 0 .25 0 0 .18', 4: '.8 0 .8 1 0 .3 1 .3',
  5: '1 1 0 1 0 .55 .72 .55 1 .34 1 .19 .74 0 .24 0 0 .18', 6: '.92 .86 .7 1 .29 1 0 .72 0 .24 .25 0 .73 0 1 .24 1 .41 .74 .59 .25 .59 0 .4', 7: '0 1 1 1 .25 0', 8: '.27 .5 0 .7 0 .82 .25 1 .75 1 1 .82 1 .7 .73 .5 .27 .5 0 .3 0 .18 .25 0 .75 0 1 .18 1 .3 .73 .5',
  9: '1 .6 .75 .41 .26 .41 0 .6 0 .79 .26 1 .75 1 1 .76 1 .26 .71 0 .25 0 .05 .14', '-': '.08 .46 .92 .46', '/': '0 0 1 1', '.': '.44 .02 .55 .02', ',': '.53 .08 .4 -.13', ':': '.45 .24 .55 .24|.45 .76 .55 .76', '+': '0 .5 1 .5|.5 0 .5 1', '(': '.75 1 .3 .77 .2 .5 .3 .23 .75 0', ')': '.25 1 .7 .77 .8 .5 .7 .23 .25 0',
  a: '.1 .58 .32 .73 .75 .73 .94 .55 .94 0|.94 .46 .27 .46 .03 .29 .03 .14 .24 0 .66 0 .94 .17', b: '0 1 0 0|0 .49 .3 .73 .73 .73 1 .5 1 .23 .74 0 .3 0 0 .21', c: '1 .58 .75 .73 .27 .73 0 .51 0 .21 .26 0 .76 0 1 .14', d: '1 1 1 0|1 .49 .7 .73 .27 .73 0 .5 0 .23 .26 0 .7 0 1 .21', e: '0 .36 1 .36 1 .53 .75 .73 .27 .73 0 .5 0 .2 .26 0 .75 0 .97 .13', g: '.96 .53 .72 .73 .25 .73 0 .5 0 .24 .24 .04 .7 .04 .96 .28|.96 .73 .96 -.08 .72 -.27 .25 -.27', h: '0 0 0 1|0 .47 .3 .73 .7 .73 1 .48 1 0', i: '.5 0 .5 .7|.5 .94 .5 1',
  l: '.4 1 .4 .13 .7 0', m: '0 0 0 .73|0 .5 .22 .73 .47 .55 .47 0|.47 .55 .74 .73 1 .5 1 0', n: '0 0 0 .73|0 .48 .3 .73 .7 .73 1 .48 1 0', o: '.25 0 0 .2 0 .52 .25 .73 .75 .73 1 .52 1 .2 .75 0 .25 0', r: '0 0 0 .73|0 .45 .35 .73 .85 .73', s: '.95 .58 .73 .73 .25 .73 0 .56 .2 .4 .78 .32 1 .15 .77 0 .26 0 .02 .15', u: '0 .73 0 .22 .25 0 .67 0 1 .24|1 .73 1 0',
};
/** a line of a given width through points [x, y] */
export function stroke(facets, points, width, zone, z = 0) {
  const last = points.length - 1, closed = last > 1 && Math.hypot(points[0][0] - points[last][0], points[0][1] - points[last][1]) < 1e-10, path = closed ? points.slice(0, -1) : points, n = path.length;
  const sides = path.map(([x, y], i) => {
    const a = path[i === 0 ? (closed ? n - 1 : 0) : i - 1], b = path[i === n - 1 ? (closed ? 0 : i) : i + 1];
    let p = [x - a[0], y - a[1]], q = [b[0] - x, b[1] - y]; if (p[0] * p[0] + p[1] * p[1] < 1e-16) p = q; if (q[0] * q[0] + q[1] * q[1] < 1e-16) q = p;
    const lp = Math.hypot(...p), lq = Math.hypot(...q), n1 = [-p[1] / lp, p[0] / lp], n2 = [-q[1] / lq, q[0] / lq]; let m = [n1[0] + n2[0], n1[1] + n2[1]], l = Math.hypot(...m); if (l < 1e-6) { m = n2; l = 1; }
    m = [m[0] / l, m[1] / l]; const k = Math.min(width, width * 0.5 / Math.max(0.35, Math.abs(m[0] * n2[0] + m[1] * n2[1])));
    return [[x + m[0] * k, y + m[1] * k, z], [x - m[0] * k, y - m[1] * k, z]];
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; facets.quad(sides[i][0], sides[i][1], sides[j][1], sides[j][0], zone); }
}
const widthOf = (ch, formula) => { const k = formula && /[0-9]/.test(ch) ? 0.65 : 1, w = ch === ' ' ? 0.36 : 'Iil.:,()1'.includes(ch) ? 0.34 : 'MWm'.includes(ch) ? 0.85 : 0.64; return { w: w * k, next: (w + 0.22) * k, k }; };
/**
 * Writes a text into facets: letters `height` high, smaller where it would be wider than `most`. align: left, center or
 * right of x; formula: figures stand low; weight: the strokes' width in heights.
 */
export function write(facets, text, x, y, z, height, zone, { most = Infinity, align = 'left', formula = false, weight = 0.075 } = {}) {
  const all = [...text], wide = all.reduce((sum, ch) => sum + widthOf(ch, formula).next, 0) - 0.22, h = Math.min(height, most / Math.max(wide, 0.001));
  let at = x - (align === 'right' ? wide : align === 'center' ? wide / 2 : 0) * h;
  for (const ch of all) {
    const { w, next, k } = widthOf(ch, formula);
    if (ch !== ' ') {
      const own = FONT[ch], small = !own && ch !== ch.toUpperCase(), tall = h * k * (small ? 0.73 : 1), foot = k < 1 ? -h * 0.17 : 0;
      for (const line of (own ?? FONT[ch.toUpperCase()] ?? FONT['-']).split('|')) {
        const n = line.split(' ').map(Number), points = [];
        for (let i = 0; i < n.length; i += 2) points.push([at + n[i] * w * h, y + foot + n[i + 1] * tall]);
        stroke(facets, points, h * weight * k, zone, z);
      }
    }
    at += next * h;
  }
}

/** how long a text of this height is */
export const lengthOf = (text, height) => ([...text].reduce((sum, ch) => sum + widthOf(ch, false).next, 0) - 0.22) * height;

/* ------------------------------------------------------------------ stands and plates */
/** the outline of a plate with round corners, as [x, z] */
export function rounded(width, depth, radius, inset = 0, steps = plain() ? (plain() > 1 ? 2 : 4) : 6) {
  const w = width / 2 - inset, d = depth / 2 - inset, r = Math.max(radius - inset, radius * 0.1), out = [];
  [[w - r, d - r], [r - w, d - r], [r - w, r - d], [w - r, r - d]].forEach(([x, z], corner) => { for (let i = 0; i <= steps; i++) { const a = corner * Math.PI / 2 + i * Math.PI / (2 * steps); out.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } });
  return out;
}
/** a plate with round corners and bevelled edges, from y = `bottom` up */
export function plate(facets, width, depth, height, x, bottom, z, radius, bevel, zone) {
  const rings = [[bottom, bevel], [bottom + bevel, 0], [bottom + height - bevel, 0], [bottom + height, bevel]].map(([y, inset]) => rounded(width, depth, radius, inset).map(([a, b]) => [x + a, y, z + b])), n = rings[0].length;
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; facets.quad(rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j], zone); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facets.tri([x, bottom, z], rings[0][i], rings[0][j], zone); facets.tri([x, bottom + height, z], rings[3][j], rings[3][i], zone); }
}
/** a flat ring between two such outlines, lying at y */
export function inlay(facets, width, depth, radius, outer, inner, y, zone, x = 0, z = 0) {
  const a = rounded(width, depth, radius, outer), b = rounded(width, depth, radius, inner), n = a.length, v = (p) => [x + p[0], y, z + p[1]];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facets.quad(v(a[i]), v(b[i]), v(b[j]), v(a[j]), zone); }
}
/** a round post or disc standing on y = `bottom` */
export function post(facets, top, foot, height, x, bottom, z, zone, sides = 16) {
  const n = plain() ? Math.max(6, Math.round(sides / (plain() + 1))) : sides, ring = (r, y) => Array.from({ length: n }, (_, i) => [x + Math.cos(i * TAU / n) * r, y, z - Math.sin(i * TAU / n) * r]), a = ring(foot, bottom), b = ring(top, bottom + height);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facets.quad(a[i], a[j], b[j], b[i], zone); facets.tri([x, bottom + height, z], b[i], b[j], zone); facets.tri([x, bottom, z], a[j], a[i], zone); }
}
/** the facets as a shape in a piece; `turn`: lettering and rings drawn upright lie down */
export function lay(g, finish, facets, crease = 0) { return facets.at.length ? mesh(g, finish, facets.geometry(crease)) : null; }

/* ------------------------------------------------------------------ crystals */
const polygon = (n, phase = 0) => Array.from({ length: n }, (_, i) => [Math.cos(phase + i * TAU / n), Math.sin(phase + i * TAU / n)]);
/** the same outline with its corners cut off */
const clipped = (points, share) => points.flatMap(([x, y], i) => { const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length]; return [[x + (a[0] - x) * share, y + (a[1] - y) * share], [x + (b[0] - x) * share, y + (b[1] - y) * share]]; });
const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]], HEX = polygon(6, Math.PI / 6);
/** an outline carried up through rings { y, r, x, zRatio }, closed by a face or a point at the top */
function loft(f, outline, rings, { zone, topZone = 'tip', bottomZone = 'band', point } = {}) {
  const rows = rings.map((ring) => outline.map((p, i) => [p[0] * ring.r + (ring.x ?? 0), typeof ring.y === 'function' ? ring.y(i, p) : ring.y, p[1] * ring.r * (ring.zRatio ?? 1)])), n = outline.length, last = rows[rows.length - 1];
  const middle = (row) => row.reduce((sum, p) => sum.map((v, i) => v + p[i] / n), [0, 0, 0]), low = middle(rows[0]), high = point ?? middle(last);
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.quad(rows[k][i], rows[k + 1][i], rows[k + 1][j], rows[k][j], zone(k, i)); }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    f.tri(low, rows[0][i], rows[0][j], bottomZone);
    if (point) f.tri(last[i], point, last[j], i % 3 === 1 ? ['crystal', 'tip', 'crystal'] : i % 3 === 2 ? 'shadow' : 'tip'); else f.tri(high, last[j], last[i], topZone);
  }
}
/** the body that is left where every plane [x, y, z, distance] has cut away what lies beyond it */
function convexSolid(planes) {
  const normals = planes.map((p) => V(p[0], p[1], p[2])), corners = [], k = new THREE.Vector3(), q = new THREE.Vector3();
  for (let a = 0; a < planes.length - 2; a++) for (let b = a + 1; b < planes.length - 1; b++) for (let c = b + 1; c < planes.length; c++) {
    k.crossVectors(normals[b], normals[c]); const det = normals[a].dot(k); if (Math.abs(det) < 1e-9) continue;
    const p = k.clone().multiplyScalar(planes[a][3]).add(q.crossVectors(normals[c], normals[a]).multiplyScalar(planes[b][3])).add(q.crossVectors(normals[a], normals[b]).multiplyScalar(planes[c][3])).divideScalar(det);
    if (!planes.some((plane, i) => normals[i].dot(p) > plane[3] + 1e-7) && !corners.some((v) => v.distanceToSquared(p) < 1e-12)) corners.push(p);
  }
  const faces = [];
  planes.forEach((plane, i) => {
    const ids = corners.flatMap((p, at) => (Math.abs(normals[i].dot(p) - plane[3]) < 1e-6 ? [at] : [])); if (ids.length < 3) return;
    const normal = normals[i].clone().normalize(), middle = ids.reduce((sum, id) => sum.add(corners[id]), new THREE.Vector3()).divideScalar(ids.length);
    const u = new THREE.Vector3().crossVectors(Math.abs(normal.y) < 0.9 ? UP : V(1, 0, 0), normal).normalize(), v = new THREE.Vector3().crossVectors(normal, u), turn = (id) => { const p = corners[id].clone().sub(middle); return Math.atan2(p.dot(v), p.dot(u)); };
    faces.push({ ids: ids.sort((a, b) => turn(a) - turn(b)), normal: normal.toArray() });
  });
  return { corners: corners.map((p) => p.toArray()), faces };
}
const SIGNS = [-1, 1], solids = new Map();
const EDGES = (distance) => [0, 1, 2].flatMap((a) => [0, 1, 2].filter((b) => b > a).flatMap((b) => SIGNS.flatMap((s) => SIGNS.map((t) => { const n = [0, 0, 0, distance]; n[a] = s; n[b] = t; return n; }))));
const EIGHT = (distance) => SIGNS.flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z) => [x, y, z, distance])));
const SOLIDS = {
  cubic: () => convexSolid([...[0, 1, 2].flatMap((a) => SIGNS.map((s) => { const n = [0, 0, 0, 1]; n[a] = s; return n; })), ...EDGES(1.955), ...EIGHT(2.91)]),
  dodecahedral: () => convexSolid(EDGES(1)),
  octahedral: () => convexSolid(EIGHT(1)),
  pyritohedral: () => convexSolid(SIGNS.flatMap((a) => SIGNS.flatMap((b) => [[a, b * 1.45, 0, 1.45], [0, a, b * 1.45, 1.45], [b * 1.45, 0, a, 1.45]]))),
  // calcite's cleavage: six equal rhombs that meet at 74.7°
  rhombohedral() {
    const c = Math.cos(74.7 * Math.PI / 180), s = Math.sqrt(1 - c * c), cz = (c - c * c) / s, cy = Math.sqrt(1 - c * c - cz * cz), corners = [];
    for (const z of [0, 1]) for (const y of [0, 1]) for (const x of [0, 1]) corners.push([x + y * c + z * c, z * cy, y * s + z * cz]);
    const middle = V(...corners.reduce((sum, v) => sum.map((a, i) => a + v[i] / 8), [0, 0, 0]));
    return { corners, faces: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].map((ids) => {
      const p = ids.map((id) => V(...corners[id])), normal = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).normalize(), out = p.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(0.25).sub(middle);
      return normal.dot(out) < 0 ? { ids: [...ids].reverse(), normal: normal.negate().toArray() } : { ids, normal: normal.toArray() };
    }) };
  },
};
function appendSolid(f, { corners, faces }, height, radius, kind, even = false) {
  const low = [0, 1, 2].map((i) => Math.min(...corners.map((v) => v[i]))), high = [0, 1, 2].map((i) => Math.max(...corners.map((v) => v[i]))), up = height / (high[1] - low[1]), wide = even ? up : radius * 2 / Math.max(high[0] - low[0], high[2] - low[2]);
  const at = corners.map((v) => [(v[0] - (low[0] + high[0]) / 2) * wide, (v[1] - low[1]) * up, (v[2] - (low[2] + high[2]) / 2) * wide]);
  faces.forEach(({ ids, normal }, i) => f.polygon(ids.map((id) => at[id]), kind === 'cubic' && Math.max(...normal.map(Math.abs)) < 0.99 ? 'tip' : i % 7 === 3 ? 'shadow' : i % 5 === 0 ? 'tip' : 'crystal'));
}
/** the fine lines across every other face of a prism */
function striae(f, outline, height, radius, rng) {
  for (let face = 0; face < outline.length; face += 2) {
    const a = outline[face], b = outline[(face + 1) % outline.length], l = Math.hypot(a[0] + b[0], a[1] + b[1]), off = radius * 0.0018, at = (t, y) => [(a[0] + (b[0] - a[0]) * t) * radius + (a[0] + b[0]) / l * off, y, (a[1] + (b[1] - a[1]) * t) * radius + (a[1] + b[1]) / l * off];
    for (let line = 0; line < 4; line++) { if (rng() < 0.23) continue; const y = height * (0.16 + line * 0.115 + rng() * 0.025), w = height * 0.0015; f.quad(at(0.13, y), at(0.13, y + w), at(0.87, y + w), at(0.87, y), line % 2 ? 'band' : 'tip'); }
  }
}
/** growth zones on cubes of fluorite, striations on pyrite, steps on galena */
function cubeMarks(f, height, radius, mineral) {
  const off = height * 0.0007, at = (face, u, v, lift = 0) => (face === 0 ? [u, height + off + lift, v] : face === 1 ? [u, v + height / 2, radius + off + lift] : [radius + off + lift, v + height / 2, -u]);
  if (mineral === 'fluorite') for (const face of [0, 1]) for (const [share, zone] of [[0.7, 'tip'], [0.4, 'band']]) {
    const a = radius * share, b = a - radius * 0.035;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, p = (k, r) => at(face, SQUARE[k][0] * r, SQUARE[k][1] * r); if (face) f.quad(p(i, a), p(j, a), p(j, b), p(i, b), zone); else f.quad(p(i, a), p(i, b), p(j, b), p(j, a), zone); }
  }
  if (mineral !== 'pyrite' && mineral !== 'galena') return;
  const count = mineral === 'pyrite' ? 8 : 4;
  for (const face of [0, 1, 2]) for (let line = 0; line < count; line++) {
    const mid = radius * (-0.7 + 1.4 * (line + 0.5) / count), w = radius * (mineral === 'pyrite' ? 0.012 : 0.022), l = radius * 0.76, up = radius * 0.003, p = (along, across, lift = 0) => (face === 1 ? at(face, across, along, lift) : at(face, along, across, lift));
    const strip = (a, b, la, lb, zone) => (face === 0 ? f.quad(p(-l, a, la), p(-l, b, lb), p(l, b, lb), p(l, a, la), zone) : f.quad(p(-l, a, la), p(l, a, la), p(l, b, lb), p(-l, b, lb), zone));
    if (face === 1) { f.quad(p(-l, mid - w), p(-l, mid, up), p(l, mid, up), p(l, mid - w), 'shadow'); f.quad(p(-l, mid, up), p(-l, mid + w), p(l, mid + w), p(l, mid, up), 'tip'); } else { strip(mid - w, mid, 0, up, 'shadow'); strip(mid, mid + w, up, 0, 'tip'); }
  }
}
function blade(f, height, radius, thick, plainFaces) {
  const bevel = Math.min(radius * 0.035, height * 0.008), h = height - bevel * 2, depth = radius * thick, shape = new THREE.Shape([[-0.58, 0], [-0.96, 0.08], [-0.8, 0.77], [0.24, 1], [0.95, 0.8], [0.7, 0.11], [0.15, 0]].map(([x, y]) => new THREE.Vector2(x * radius, y * h)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1, curveSegments: 1 }).translate(0, bevel, -depth / 2), p = g.index ? g.toNonIndexed().attributes.position : g.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    f.tri(a, b, c, Math.abs(n.z) > 0.98 ? 'crystal' : n.x < -0.35 ? 'shadow' : 'tip');
  }
  if (!plainFaces) for (let i = 0; i < 3; i++) { const x = radius * (-0.45 + i * 0.35), z = depth / 2 + bevel + height * 0.0005; f.quad([x, height * 0.15, z], [x + radius * 0.012, height * 0.15, z], [x + radius * 0.065, height * 0.71, z], [x + radius * 0.05, height * 0.71, z], 'band'); }
}
const softMax = (a, b, k) => { const t = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return a * (1 - t) + b * t + k * t * (1 - t); };
/** lobes that have grown into one another, like grapes */
function grapes(f, height, radius, rng, small, banded) {
  const around = [44, 30, 18][plain()] - (small ? 8 : 0), out = [14, 9, 6][plain()] - (small ? 3 : 0), lobes = [{ x: 0, z: 0, r: 0.56 }], count = small ? 4 : 7;
  for (let i = 0; i < count; i++) { const a = TAU * i / count + rng() * 0.24, d = 0.36 + rng() * 0.21; lobes.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.29 + rng() * 0.17 }); }
  const spot = (x, z) => {
    const rho = Math.hypot(x, z); let y = 0.12 + 0.08 * (1 - rho * rho), best = -1, ring = rho;
    for (const l of lobes) { const d = Math.hypot(x - l.x, z - l.z), cap = 0.12 + Math.sqrt(Math.max(0, l.r * l.r - d * d)) * 1.22; y = softMax(y, cap, 0.09); if (cap > best) { best = cap; ring = d / l.r; } }
    y *= height * (1 - 0.16 * rho ** 8) / 0.84; const wave = Math.sin(ring * 28);
    return { p: [x * radius, y, z * radius * 0.83], zone: banded ? (wave > 0.52 ? 'tip' : wave < -0.38 ? 'band' : 'crystal') : y > height * 0.67 ? 'tip' : 'crystal' };
  };
  const rows = Array.from({ length: out }, (_, r) => Array.from({ length: around }, (_, i) => spot(Math.cos(i * TAU / around) * (r + 1) / out, Math.sin(i * TAU / around) * (r + 1) / out))), top = spot(0, 0), T = (a, b, c) => f.tri(a.p, b.p, c.p, [a.zone, b.zone, c.zone]), foot = rows[out - 1].map(({ p }) => ({ p: [p[0], 0, p[2]], zone: 'shadow' })), mid = { p: [0, 0, 0], zone: 'shadow' };
  for (let i = 0; i < around; i++) {
    const j = (i + 1) % around; T(top, rows[0][j], rows[0][i]);
    for (let r = 0; r < out - 1; r++) { T(rows[r][i], rows[r][j], rows[r + 1][j]); T(rows[r][i], rows[r + 1][j], rows[r + 1][i]); }
    const o = rows[out - 1]; T(o[i], foot[j], foot[i]); T(o[i], o[j], foot[j]); T(mid, foot[i], foot[j]);
  }
}
/** how wide each kind of crystal is for its height, where a mineral does not say so itself */
export const ASPECT = { quartz: 0.2, cubic: 0.5, hopper: 0.5, octahedral: 0.5, rhombohedral: 0.81, dodecahedral: 0.5, pyritohedral: 0.5, tabular: 1.4, bladed: 0.24, acicular: 0.055, bipyramidal: 0.36, dogtooth: 0.28, corundum: 0.38, botryoidal: 0.86, massive: 0.66 };
/**
 * One crystal standing on its root at the origin, as facets in the zones crystal, tip, shadow, band and core of a palette.
 * `mineral` adds what only that one shows; `small` leaves out its finest marks.
 */
export function crystal(kind, height, radius, palette, rng, mineral = '', small = false) {
  const f = new Facets(palette), bare = small || plain() > 1;
  if (kind === 'botryoidal') { grapes(f, height, radius, rng, small, mineral === 'malachite'); return f; }
  if (SOLIDS[kind]) {
    if (!solids.has(kind)) solids.set(kind, SOLIDS[kind]());
    appendSolid(f, solids.get(kind), height, radius, kind, kind === 'rhombohedral');
    if (kind === 'cubic' && !bare) cubeMarks(f, height, radius, mineral);
  } else if (kind === 'hopper') {
    loft(f, SQUARE, [[0, 0.97], [0.05, 1], [1, 1], [1, 0.84], [0.83, 0.84], [0.83, 0.67], [0.63, 0.67], [0.63, 0.48], [0.4, 0.48], [0.4, 0.25], [0.2, 0.25]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (row < 2 ? (face === 2 ? 'shadow' : 'crystal') : row % 2 ? 'tip' : 'band'), topZone: 'shadow' });
  } else if (kind === 'bladed' || kind === 'azurite') blade(f, height, radius, kind === 'azurite' ? 0.68 : mineral === 'desert-rose' ? 0.15 : 0.23, bare || mineral === 'desert-rose');
  else if (kind === 'tourmaline') {
    const grooved = clipped(polygon(3, Math.PI / 6), 0.12).flatMap((a, i, all) => { const b = all[(i + 1) % all.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.7 && !bare ? 6 : 1; return Array.from({ length: n }, (_, j) => { const k = j % 2 ? 0.975 : 1; return [(a[0] + (b[0] - a[0]) * j / n) * k, (a[1] + (b[1] - a[1]) * j / n) * k]; }); });
    loft(f, grooved, [[0, 0.92], [0.045, 1], [0.91, 0.965], [1, 0.86], [1, 0.72], [1, 0.61]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (row === 4 ? 'band' : row === 3 ? 'crystal' : face % 5 === 2 ? 'shadow' : 'crystal'), topZone: 'core' });
  } else if (kind === 'beryl' || kind === 'apatite') {
    loft(f, HEX, [[0, 0.9], [0.035, 1], [kind === 'apatite' ? 0.83 : 0.955, 0.985], [1, kind === 'apatite' ? 0.72 : 0.88]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (row === 0 ? 'band' : row === 2 ? 'tip' : face % 3 === 1 ? 'shadow' : 'crystal') });
    if (!bare) striae(f, HEX, height * 0.95, radius * 0.985, rng);
  } else if (kind === 'mica' || kind === 'tabular' || kind === 'hematite') {
    const iron = kind === 'hematite', layers = kind === 'mica' ? (bare ? 5 : 11) : iron ? 3 : 4, rings = [];
    for (let k = 0; k <= layers; k++) { const t = k / layers, r = iron ? 0.8 + 0.2 * Math.sin(Math.PI * t) : 0.95 + 0.045 * Math.sin(t * 3.1), x = radius * 0.035 * t; rings.push({ y: height * t, r: radius * r, x }); if (k < layers) rings.push({ y: height * (t + 0.32 / layers), r: radius * (r - (kind === 'mica' ? 0.032 : 0.018)), x }); }
    loft(f, polygon(iron ? 8 : 6, Math.PI / 6).map(([x, z]) => [x + z * 0.1, z * (iron ? 0.87 : 0.76)]), rings, { zone: (row, face) => (row % 2 === 0 ? 'shadow' : face % 3 ? 'crystal' : 'tip'), topZone: iron ? 'crystal' : 'band' });
  } else if (kind === 'bipyramidal') loft(f, [[1, 0], [0, 0.73], [-1, 0], [0, -0.73]], [[0, 0.08], [0.37, 1], [0.54, 1], [0.87, 0.28]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (face % 4 === 3 ? 'shadow' : 'crystal'), point: [radius * 0.015, height, 0] });
  else if (kind === 'dogtooth') loft(f, polygon(6, 0).map(([x, z], i) => [x * (i % 2 ? 0.86 : 1), z * (i % 2 ? 0.86 : 1)]), [[0, 0.72], [0.28, 1], [0.34, 1]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (face % 3 === 2 ? 'shadow' : 'crystal'), point: [0, height, 0] });
  else if (kind === 'corundum') {
    const rows = bare ? 5 : 12, rings = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows, r = 0.66 + 0.34 * Math.sin(Math.PI * t); rings.push({ y: t * height, r: radius * r }); if (!bare && i > 0 && i < rows) rings.push({ y: (t + 0.012) * height, r: radius * (r - 0.013) }); }
    loft(f, HEX, rings, { zone: (row, face) => (row % 4 === 1 ? 'band' : face % 3 === 2 ? 'shadow' : 'crystal') });
  } else if (kind === 'feldspar') {
    loft(f, clipped(SQUARE, 0.09), [{ y: 0, r: radius * 0.94, zRatio: 0.65 }, { y: height * 0.07, r: radius, zRatio: 0.65 }, { y: (i, p) => height * (0.93 + p[0] * 0.07), r: radius * 0.96, zRatio: 0.65, x: radius * 0.2 }], { zone: (row, face) => (face % 3 === 1 ? 'shadow' : row === 0 ? 'band' : 'crystal') });
    const z = radius * 0.651; f.quad([-radius * 0.08, height * 0.08, z], [-radius * 0.057, height * 0.08, z], [radius * 0.165, height * 0.91, z], [radius * 0.14, height * 0.91, z], 'band');
  } else if (kind === 'olivine') loft(f, clipped(SQUARE.map(([x, z]) => [x, z * 0.66]), 0.23), [[0, 0.42], [0.19, 1], [0.74, 1], [1, 0.48]].map(([y, r]) => ({ y: y * height, r: r * radius })), { zone: (row, face) => (row === 2 ? 'tip' : face % 4 === 2 ? 'shadow' : 'crystal'), topZone: 'band' });
  else if (kind === 'massive') {
    const p = new THREE.IcosahedronGeometry(1, 0).attributes.position, at = (i) => V(p.getX(i), p.getY(i), p.getZ(i)), planes = [[0, -1, 0, 0.69]];
    for (let i = 0; i < p.count; i += 3) { const a = at(i), n = at(i + 1).sub(a).cross(at(i + 2).sub(a)).normalize(); planes.push([n.x, n.y, n.z, 0.9 + rng() * 0.19]); }
    appendSolid(f, convexSolid(planes), height, radius, 'massive');
  } else if (kind === 'chip') {
    loft(f, polygon(5, 0.17).map(([x, z]) => { const k = 0.76 + rng() * 0.24; return [x * k, z * k]; }), [{ y: 0, r: radius * 0.67 }, { y: height * 0.15, r: radius }, { y: (i, p) => height * (0.82 + p[0] * 0.18), r: radius * 0.87 }], { zone: (row, face) => (face % 3 === 1 ? 'shadow' : 'crystal'), topZone: 'band' });
  } else {
    // quartz and needles: six sides and a point
    const needle = kind === 'acicular', shade = (face) => (face % 3 === 2 ? 'shadow' : 'crystal');
    loft(f, HEX, [{ y: 0, r: radius * 0.88 }, { y: height * 0.04, r: radius }, { y: (i) => height * (needle ? 0.89 : 0.69 + (i % 2) * 0.055), r: radius * (needle ? 0.8 : 1) }], { zone: (row, face) => (row === 0 ? 'band' : ['band', shade(face), shade(face), 'band']), point: [radius * 0.075, height, radius * 0.025] });
    if (!bare && !needle) striae(f, HEX, height, radius, rng);
  }
  return f;
}
/** a splinter of a crystal: one that cleaves breaks into small ones of its own shape */
export const splinter = (kind, ...rest) => crystal(kind === 'hopper' ? 'cubic' : ['cubic', 'rhombohedral', 'dodecahedral', 'octahedral', 'mica', 'tabular', 'hematite', 'bladed', 'azurite'].includes(kind) ? kind : 'chip', ...rest, true);
/** how low a set of facets reaches once it is turned */
export function lowest(facets, turn) {
  let low = Infinity; const p = new THREE.Vector3();
  for (let i = 0; i < facets.at.length; i += 3) low = Math.min(low, p.fromArray(facets.at, i).applyQuaternion(turn).y);
  return low;
}
/** the turn that stands a crystal along `axis`, spun by `yaw` */
export const along = (axis, yaw) => new THREE.Quaternion().setFromUnitVectors(UP, axis.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
