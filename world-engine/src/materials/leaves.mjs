import * as THREE from 'three';

/**
 * Photographed leaves for the trees of a realistic world: a spruce bough and four leafy sprays, cut out, on flat cards. A card
 * keeps the light and dark of its picture and takes the colour its corners ask for, which is the species' and the
 * season's; where that is near the picture's own green, it keeps the picture's hues too. Its normals are those of the
 * crown it grows on, not of the flat card, and light comes through it from behind.
 */
const PICTURES = {
  bough: { file: new URL('./leaves/bough.webp', import.meta.url).href, size: 512, mean: [0.1007, 0.1195, 0.0473] },
  twig: { file: new URL('./leaves/twig.webp', import.meta.url).href, size: 1024, mean: [0.085, 0.1472, 0.0329] },
};
/** where the bough lies in its picture: its middle, how far it reaches to each side, and its lowest and highest point (from the bottom, 0..1) */
export const LEAFY = { mid: 0.5, side: 0.47, from: 0.035, to: 0.965 };
/** the topmost shoot of the bough, which passes for a tuft of long needles */
export const SHOOT = { mid: 0.5, side: 0.165, from: 0.68, to: 0.965 };
/** the four sprays, each grown from its foot */
export const SPRAYS = [
  { mid: 0.250, side: 0.174, from: 0.513, to: 0.987 }, { mid: 0.750, side: 0.171, from: 0.512, to: 0.987 },
  { mid: 0.250, side: 0.168, from: 0.013, to: 0.487 }, { mid: 0.750, side: 0.172, from: 0.013, to: 0.487 },
];

const lightOf = ([r, g, b]) => r * 0.2126 + g * 0.7152 + b * 0.0722;
/**
 * The colour (linear) that a card has to ask for to look like leaves of a colour picked for plain ones. Greens are drawn
 * bluer and darker than a photograph shows them, and go most of the way to its own; reds and golds stay.
 */
export function inPhoto(kind, colour) {
  const { mean } = PICTURES[kind], l = Math.max(lightOf(colour), 1e-3), m = lightOf(mean), green = 1 - Math.min(1, Math.max(0, (colour[0] / l - (mean[0] / m) * 1.05) / 0.35)), k = 0.62 * green, light = l ** (1 - k * 0.8) * m ** (k * 0.8);
  return colour.map((v, i) => ((v / l) * (1 - k) + (mean[i] / m) * k) * light);
}

const textures = {};
const pictureOf = (kind) => (textures[kind] ??= Object.assign(new THREE.Texture(), { name: `leaves-${kind}`, colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 }));

/** The picture a material's cards show, { file, size, mean }, or null for any other material. */
export const leavesOf = (material) => PICTURES[/^leaves-(\w+)$/.exec(material.map?.name ?? '')?.[1]] ?? null;

let coming;
/** Fetches the pictures; false if they cannot be had. (Outside a browser there is nothing to wait for.) */
export function leavesReady() {
  if (typeof createImageBitmap !== 'function') return Promise.resolve(true);
  return (coming ??= Promise.all(Object.keys(PICTURES).map(async (kind) => {
    const r = await fetch(PICTURES[kind].file);
    if (!r.ok) throw new Error(`${r.status} for the ${kind}`);
    const t = pictureOf(kind);
    t.image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    t.needsUpdate = true;
  })).then(() => true, (e) => { console.warn(`The photographed leaves could not be loaded: ${e.message}`); coming = undefined; return false; }));
}

/** leaves let a third of the sun through to those in their shade */
export const THIN_SHADE = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*) : 1\.0;/g, 'directLight.color *= ( directLight.visible && receiveShadow ) ? mix( 0.32, 1.0, $1 ) : 1.0;');

/**
 * Has thin leaves, blades and petals let light through: seen from their dark side they glow in a deeper shade of their
 * own colour. `material` is two-sided and has no patch of its own yet.
 */
export function thin(material) {
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', /* glsl */ `#include <normal_fragment_begin>
#if NUM_DIR_LIGHTS > 0
{
  vec3 sun = directionalLights[0].direction, own = diffuseColor.rgb; float d = dot(normal, sun);
  if (d < 0.0) { normal = normalize(normal - 1.7 * d * sun); nonPerturbedNormal = normal; diffuseColor.rgb = own * mix(vec3(0.92), own / max(max(own.r, own.g), max(own.b, 1e-3)), 0.5); }
}
#endif`);
  };
  material.customProgramCacheKey = () => 'thin';
  return material;
}

// near by, a leaf has a sharp edge; from afar, where many share a pixel, the pixel is as see-through as the leaves leave it
const speck = (size) => `float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), fine = smoothstep(2.2, 0.8, max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * ${size}.0);`;
// a card seen from its edge would show as a streak: it thins out
const EDGE = (from, to) => `{ vec3 flat_ = cross(dFdx(vViewPosition), dFdy(vViewPosition)); diffuseColor.a *= smoothstep(${from}, ${to}, abs(dot(normalize(flat_ + 1e-12), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)))); }`;
const cover = (size) => `{ ${speck(size)} diffuseColor.a = mix(clamp(diffuseColor.a * 1.3 + (speck - 0.5) * 0.3, 0.0, 1.0), clamp((diffuseColor.a - 0.38) / max(fwidth(diffuseColor.a), 0.02) + 0.5, 0.0, 1.0), fine); if (diffuseColor.a < 0.06) discard; }`;
const cut = (size) => `{ ${speck(size)} if (diffuseColor.a < mix(speck * 0.75 + 0.04, 0.38, fine)) discard; diffuseColor.a = 1.0; }`;

const vec = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, LIGHT = 'vec3(0.2126, 0.7152, 0.0722)';
/** A material for cards with a picture on them ('bough' or 'twig'): uv is where a corner lies on it (0, 0 its upper left). */
export function leafMaterial(kind) {
  const { mean, size } = PICTURES[kind], light = lightOf(mean), edge = kind === 'twig' ? EDGE(0.08, 0.34) : EDGE(0.01, 0.07);
  const m = new THREE.MeshStandardMaterial({ name: 'photo-leaves', map: pictureOf(kind), alphaTest: 0.38, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.74, metalness: 0 });
  // (for one who draws the cards into a picture of its own, with LEAF_SHEET defined: a pixel's alpha is the share they cover of it, also after its samples are put together)
  m.userData.sheet = `${edge}${cover(size)} diffuseColor.a = sqrt(diffuseColor.a);`;
  m.onBeforeCompile = (s, renderer) => {
    const smooth = !!renderer?.getContextAttributes?.()?.antialias;
    s.fragmentShader = s.fragmentShader
      .replace('#include <alphatest_fragment>', `\n#ifdef LEAF_SHEET\n${m.userData.sheet}\n#else\n${edge}${(smooth ? cover : cut)(size)}\n#endif`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec3 pic = max(sampledDiffuseColor.rgb, vec3(0.002)), want = vColor.rgb / max(dot(vColor.rgb, ${LIGHT}), 0.002);
  float near = 1.0 - smoothstep(0.35, 1.3, distance(want, ${vec(mean.map((x) => x / light))}));
  diffuseColor.rgb *= mix(vec3(dot(pic, ${LIGHT}) / ${light.toFixed(4)}), pic / ${vec(mean)}, near * 0.85) / pic;
}`)
      .replace('#include <normal_fragment_begin>', /* glsl */ `#include <normal_fragment_begin>
normal = normalize(vNormal); nonPerturbedNormal = normal;
#if NUM_DIR_LIGHTS > 0
{ // a leaf lit from behind glows
  vec3 sun = directionalLights[0].direction; float d = dot(normal, sun);
  if (d < 0.0) { normal = normalize(normal - 1.6 * d * sun); diffuseColor.rgb *= vec3(0.78, 0.8, 0.5); }
}
#endif`)
      .replace('#include <lights_fragment_begin>', THIN_SHADE);
  };
  m.customProgramCacheKey = () => `photo-${kind}`;
  return m;
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** the place and the way at a share of a path's length */
function along(path, share) {
  let want = share * path.slice(1).reduce((sum, p, i) => sum + p.distanceTo(path[i]), 0);
  for (let k = 0; ; k++) {
    const L = path[k].distanceTo(path[k + 1]);
    if (want <= L || k === path.length - 2) return { p: path[k].clone().lerp(path[k + 1], L > 0 ? clamp(want / L, 0, 1) : 0), d: path[k + 1].clone().sub(path[k]).normalize() };
    want -= L;
  }
}
/** one of the four sprays, seen from the front or from behind, and how broad it is for its length */
export function spray(random) {
  const on = SPRAYS[Math.floor(random() * SPRAYS.length)];
  return { on: random() < 0.5 ? on : { ...on, side: -on.side }, broad: (2 * on.side) / (on.to - on.from) };
}
/** the cards of one tree that show one picture ('bough' or 'twig'), each of three corners across and one more than `rows` along it */
export class LeafCards {
  constructor(kind, rows) { Object.assign(this, { kind, rows, p: [], n: [], c: [], uv: [], i: [] }); }
  get triangles() { return this.i.length / 3; }
  /**
   * A card along a path, its root at the path's start: `wide` across, its face towards `up`, its edges hanging by `sag`
   * of its width, with the part `on` of the picture on it. `normal(p, side, q)` says how a corner is lit (by the crown it
   * is part of), `color(s)` what colour it asks for at a share of the length.
   */
  add(path, { wide, up, sag = 0, on = LEAFY, normal, color }) {
    const first = this.p.length / 3, side = new THREE.Vector3(), over = new THREE.Vector3(), p = new THREE.Vector3();
    for (let r = 0; r <= this.rows; r++) {
      const s = r / this.rows, at = along(path, s), c = color(s);
      side.crossVectors(at.d, up);
      if (side.lengthSq() < 1e-6) side.set(at.d.y, at.d.z, -at.d.x).cross(at.d);
      side.normalize(); over.crossVectors(side, at.d);
      for (const q of [-1, 0, 1]) {
        p.copy(at.p).addScaledVector(side, (q * wide) / 2).addScaledVector(over, -Math.abs(q) * wide * sag);
        const n = normal(p, side, q);
        this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c[0], c[1], c[2]); this.uv.push(on.mid + q * on.side, 1 - lerp(on.from, on.to, s));
      }
    }
    for (let r = 0; r < this.rows; r++) for (const k of [0, 1]) { const a = first + r * 3 + k; this.i.push(a, a + 1, a + 4, a, a + 4, a + 3); }
  }
  mesh(name) {
    const g = new THREE.BufferGeometry();
    for (const [key, list, size] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.uv, 2]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(this.i);
    // (how many corners make a card: a lighter copy leaves whole cards out)
    g.userData.card = (this.rows + 1) * 3;
    return Object.assign(new THREE.Mesh(g, leafMaterial(this.kind)), { name, castShadow: true, receiveShadow: true });
  }
}
/** darkens leaves towards the inside and the bottom of a crown: `g` holds their corners and colours as lists, `p` and `c` */
export function crownShade(g, from, center, radius, height, amount = 0.45) {
  const P = g.p, C = g.c;
  for (let k = from; k < P.length / 3; k++) {
    const dx = P[k * 3] - center.x, dy = (P[k * 3 + 1] - center.y) * 0.8, dz = P[k * 3 + 2] - center.z;
    const r = Math.sqrt(dx * dx + dy * dy + dz * dz) / Math.max(0.01, radius);
    const up = clamp((P[k * 3 + 1] - (center.y - height * 0.5)) / Math.max(0.01, height), 0, 1);
    const f = lerp(1 - amount, 1.05, step(0.15, 1.05, r)) * lerp(0.82, 1.06, up);
    C[k * 3] *= f; C[k * 3 + 1] *= f; C[k * 3 + 2] *= f;
  }
}
