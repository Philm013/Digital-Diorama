import * as THREE from 'three';
import { AIR, withoutWeather } from '../core/air.ts';
import { BLEACH_GLSL, SEA, SURGE_GLSL } from '../core/sea.ts';
import { cloneMaterial } from '../core/util.ts';
import { WIND } from '../core/wind.ts';
import { weathered } from '../sky/surface.ts';

/**
 * Pictures that stand in for far-off plants. Each kind is drawn once from every side of the upper half of a sphere
 * (its colour, the way its surfaces face and how far they stand out), and from then on one flat square is enough for
 * each plant: it turns to the eye, blends the three views nearest to it, and is lit like the plant itself.
 * The views lie on a hemi-octahedral map (after R. Brucks, "Octahedral Impostors").
 */

/** the upright cylinder a model turns in: its radius, and its lowest and highest point */
export interface Extent { r: number; y0: number; y1: number }
/** views along each side of the map, and pixels along the side of a view */
export interface AtlasSize { grid: number; view: number }

const MAP = /* glsl */ `
vec3 ipDir(vec2 e) { vec3 v = vec3((e.x + e.y) * 0.5, 0.0, (e.x - e.y) * 0.5); v.y = 1.0 - abs(v.x) - abs(v.z); return normalize(v); }
vec2 ipSpot(vec3 d) { d.y = max(d.y, 0.0); d /= abs(d.x) + abs(d.y) + abs(d.z); return vec2(d.x + d.z, d.x - d.z); }
vec3 ipRight(vec3 n) { return n.y > 0.999 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)); }`;
/** the same map in numbers */
const dirOf = (a: number, b: number) => { const x = (a + b) / 2, z = (a - b) / 2; return new THREE.Vector3(x, 1 - Math.abs(x) - Math.abs(z), z).normalize(); };
const rightOf = (n: THREE.Vector3) => (n.y > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(n.z, 0, -n.x).normalize());
/** a little room round each view, so that its neighbours don't show at its edge */
const ROOM = 1.06;

/** a fine even pattern, for things that are partly there: a pixel is drawn where they are more than its value */
export const DITHER = /* glsl */ `float ipDither(float o) { return fract(52.9829189 * fract(dot(gl_FragCoord.xy + o, vec2(0.06711056, 0.00583715)))); }
#ifdef IP_SMOOTH
/** cover for a multisampled pixel: crisp where a picture is enlarged, and as see-through as it is where it is not */
float ipCover(float a, float texels) { return mix(clamp(a * 1.25 + (ipDither(37.4) - 0.5) * 0.26, 0.0, 1.0), clamp((a - 0.45) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0), smoothstep(0.9, 0.35, texels)); }
#else
/** without it a clean edge, just a little rough, and what is thin is taken for somewhat more than it is, so that it does not break up */
float ipCover(float a, float texels) { float near = smoothstep(0.9, 0.35, texels); return step(mix(0.3 + ipDither(37.4) * 0.25, 0.45, near), a * mix(1.3, 1.0, near)); }
#endif`;
/** light inside a crown of leaves: \`p\` and the way to the sun \`s\`, both in units of its half axes; the longer the light's way through the leaves, the less is left */
export const CROWN = /* glsl */ `float crownLight(vec3 p, vec3 s, float dense) {
  float a = max(dot(s, s), 1e-4), b = dot(p, s) / a, d = b * b - (dot(p, p) - 1.0) / a;
  if (d <= 0.0) return 1.0;
  d = sqrt(d);
  return mix(1.0, 0.4 + 0.6 * exp(-1.15 * (max(d - b, 0.0) - max(-d - b, 0.0))), dense);
}`;
/** plants of a kind differ a little in how light and how warm their green is */
export const TONE = /* glsl */ `vec3 ipTone(float t) { return mix(vec3(0.84, 0.86, 0.9), vec3(1.16, 1.12, 1.0), t); }`;

/** the pictures of a number of kinds, two layers each: colour, then form */
export class ImpostorAtlas {
  readonly target: THREE.WebGLArrayRenderTarget;
  private sheets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private copy = new THREE.ShaderMaterial({
    uniforms: { tValue: { value: null }, uForm: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // where a view shows nothing, the colour nearest to it is carried on, so that edges don't fade to black
    fragmentShader: /* glsl */ `varying vec2 vAt; uniform sampler2D tValue; uniform float uForm;
      void main() {
        vec4 v = vec4(0.0);
        for (int l = 0; l < 7; l++) { vec4 t = textureLod(tValue, vAt, float(l)); if (t.a > 0.03) { v = clamp(t / t.a, 0.0, 1.0); break; } }
        vec2 e = v.xy * 2.0 - 1.0; vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
        if (n.y < 0.0) n.xz = (1.0 - abs(e.yx)) * vec2(e.x < 0.0 ? -1.0 : 1.0, e.y < 0.0 ? -1.0 : 1.0);
        gl_FragColor = uForm > 0.5 ? vec4(normalize(n) * 0.5 + 0.5, v.z) : vec4(sqrt(v.rgb), textureLod(tValue, vAt, 0.0).a);
      }`,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  });
  private screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copy);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(private renderer: THREE.WebGLRenderer, kinds: number, readonly size: AtlasSize) {
    const side = size.grid * size.view;
    this.target = new THREE.WebGLArrayRenderTarget(side, side, Math.max(1, kinds) * 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType });
    this.target.texture.anisotropy = 1;
    this.screen.frustumCulled = false;
  }

  /** draws a model from all sides into its layers */
  bake(kind: number, model: THREE.Object3D, extent: Extent) {
    const { renderer, size: { grid, view } } = this, side = grid * view, half = (extent.y1 - extent.y0) / 2, mid = (extent.y1 + extent.y0) / 2;
    if (!this.sheets) {
      const fine = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
      const sheet = () => new THREE.WebGLRenderTarget(side, side, { samples: 4, type: fine ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      this.sheets = [sheet(), sheet()];
    }
    // one camera for each view, all of them in one drawing
    const eyes: THREE.PerspectiveCamera[] = [];
    for (let j = 0; j < grid; j++) for (let i = 0; i < grid; i++) {
      const n = dirOf((i / (grid - 1)) * 2 - 1, (j / (grid - 1)) * 2 - 1), right = rightOf(n), up = new THREE.Vector3().crossVectors(n, right), flatness = Math.hypot(n.x, n.z);
      const a = extent.r * ROOM, b = (Math.abs(up.y) * half + Math.hypot(up.x, up.z) * extent.r) * ROOM, e = Math.abs(n.y) * half + flatness * extent.r + 0.01;
      const eye = new THREE.OrthographicCamera(-a, a, b, -b, 0, 2 * e) as unknown as THREE.PerspectiveCamera & { viewport: THREE.Vector4 };
      eye.matrixAutoUpdate = false;
      eye.matrix.makeBasis(right, up, n).setPosition(n.x * e, mid + n.y * e, n.z * e);
      eye.updateMatrixWorld(true);
      eye.viewport = new THREE.Vector4(i * view, j * view, view, view);
      eyes.push(eye);
    }
    const camera = new THREE.ArrayCamera(eyes);
    camera.matrixAutoUpdate = false;
    const scene = new THREE.Scene(), was = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear, xr: renderer.xr.enabled, wind: WIND.uWind.value, shadow: renderer.shadowMap.autoUpdate }, parent = model.parent;
    // (this much light from everywhere shows a surface in its own colour)
    scene.add(new THREE.AmbientLight('#ffffff', Math.PI), model);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { meshes.push(m); m.frustumCulled = false; } });
    renderer.xr.enabled = false; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.setClearColor('#000000', 0);
    WIND.uWind.value = 0;
    try {
      withoutWeather(() => {
        const looks = meshes.map((m) => m.material), firsts = looks.map((l) => (Array.isArray(l) ? l[0] : l) as THREE.MeshStandardMaterial), own: THREE.Material[] = [];
        // (leaves cut out of a photograph go in by the share of a pixel they cover)
        meshes.forEach((m, i) => { if (firsts[i].userData.sheet) { const c = cloneMaterial(firsts[i]); c.defines = { ...c.defines, LEAF_SHEET: '' }; c.premultipliedAlpha = true; own.push((m.material = c)); } });
        renderer.setRenderTarget(this.sheets![0]);
        renderer.render(scene, camera);
        // again, for the way each surface faces and how far it stands out
        meshes.forEach((m, i) => { m.material = formMaterial(firsts[i], !m.geometry.attributes.normal, extent.r, half, mid); });
        renderer.setRenderTarget(this.sheets![1]);
        renderer.render(scene, camera);
        meshes.forEach((m, i) => { m.material = looks[i]; });
        for (const c of own) c.dispose();
      });
      const { copy, screen, flat } = this, u = copy.uniforms;
      for (const form of [0, 1]) {
        u.tValue.value = this.sheets[form].texture; u.uForm.value = form;
        this.target.texture.generateMipmaps = form === 1;
        renderer.setRenderTarget(this.target, kind * 2 + form);
        renderer.render(screen, flat);
      }
    } finally {
      renderer.setRenderTarget(was.target);
      renderer.setClearColor(was.clear, was.alpha);
      renderer.autoClear = was.auto; renderer.xr.enabled = was.xr; renderer.shadowMap.autoUpdate = was.shadow;
      WIND.uWind.value = was.wind;
      scene.remove(model);
      parent?.add(model);
    }
  }

  /** the working sheets are not needed once every kind is drawn */
  done() { this.sheets?.forEach((s) => s.dispose()); this.sheets = null; }
  dispose() { this.done(); this.target.dispose(); this.copy.dispose(); this.screen.geometry.dispose(); }
}

const forms = new Map<string, THREE.ShaderMaterial>();
/** draws the way a surface faces (folded onto a square) and how far it stands out, each times the share of the pixel it covers */
function formMaterial({ flatShading, side, map, userData: { sheet } }: THREE.MeshStandardMaterial, bare: boolean, r: number, half: number, mid: number) {
  const flat = !!flatShading || bare, key = `${flat}|${side}|${sheet ? map!.uuid : ''}`;
  let m = forms.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uBox: { value: new THREE.Vector3() }, uMap: { value: sheet ? map : null } }, side, defines: { ...(flat ? { FLAT: 1 } : {}), ...(sheet ? { CUT: 1 } : {}) }, blending: THREE.NoBlending, toneMapped: false, alphaToCoverage: !!sheet,
      vertexShader: /* glsl */ `varying vec3 vN, vP; varying float vOut; uniform vec3 uBox;
        #ifdef CUT
        varying vec2 vMapUv; varying vec3 vViewPosition;
        #endif
        void main() {
          vec4 p = vec4(position, 1.0); vec3 n = normal;
          #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
          #endif
          p = modelMatrix * p;
          vec3 to = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
          vN = mat3(modelMatrix) * n; vP = p.xyz;
          vOut = dot(p.xyz - vec3(0.0, uBox.z, 0.0), to) / (abs(to.y) * uBox.y + length(to.xz) * uBox.x);
          gl_Position = projectionMatrix * viewMatrix * p;
          #ifdef CUT
          vMapUv = uv; vViewPosition = -(viewMatrix * p).xyz;
          #endif
        }`,
      fragmentShader: /* glsl */ `varying vec3 vN, vP; varying float vOut;
        #ifdef CUT
        varying vec2 vMapUv; varying vec3 vViewPosition; uniform sampler2D uMap;
        #endif
        void main() {
          vec4 diffuseColor = vec4(1.0);
          #ifdef CUT
          diffuseColor.a = texture2D(uMap, vMapUv).a;
          ${sheet ?? ''}
          vec3 n = normalize(vN);
          #elif defined(FLAT)
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
          #else
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          #endif
          n /= abs(n.x) + abs(n.y) + abs(n.z);
          vec2 e = n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
          gl_FragColor = vec4(vec3(e, clamp(vOut, -1.0, 1.0)) * 0.5 + 0.5, 1.0) * diffuseColor.a;
        }`,
    });
    forms.set(key, m);
  }
  (m.uniforms.uBox.value as THREE.Vector3).set(r, half, mid);
  return m;
}

/* ------------------------------------------------------------------ the squares */

/** places a square before the eye and finds the three views nearest to it, and where each of them is to be read */
const PLACE_PARS = /* glsl */ `
attribute vec4 aAt; attribute vec4 aSize; attribute vec4 aKeep; attribute vec2 aLie;
uniform float uGrid, uWindNow, uWindTime; uniform vec3 uEye, uSun; uniform vec4 uCrown[LAYERS]; uniform vec2 uSways[LAYERS];
${SURGE_GLSL}
flat varying vec4 vCells; flat varying vec4 vThird; flat varying vec4 vKeep; flat varying vec4 vTurn; flat varying vec4 vCrown; flat varying vec4 vTo;
varying vec4 vA, vB, vC; varying vec3 vMid;
${MAP}
vec3 ipTurned(vec3 v, float c, float s) { return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c); }
vec4 ipRead(vec2 cell, vec3 from, vec3 ray, vec3 size) {
  vec3 n = ipDir(cell / (uGrid - 1.0) * 2.0 - 1.0), r = ipRight(n), u = cross(n, r);
  float flat_ = length(n.xz), a = size.x * ${ROOM}, b = (abs(u.y) * size.z + length(u.xz) * size.x) * ${ROOM}, e = abs(n.y) * size.z + flat_ * size.x, d = dot(ray, n);
  vec3 x = from - ray * (dot(from, n) / d);
  return vec4(dot(x, r) / a, dot(x, u) / b, vec2(dot(ray, r) / a, dot(ray, u) / b) / d * e);
}`;
const PLACE = /* glsl */ `
vec3 ipMid = aAt.xyz + vec3(0.0, aSize.y, 0.0);
// (the eye in the frame of the plants, which a headset shows small and somewhere in the room)
vec3 ipEye = (cameraPosition - modelMatrix[3].xyz) / length(modelMatrix[0].xyz);
// (what lies along a slope is looked at as if it lay level, by an eye that is moved to match)
ipEye.y -= dot(aLie, ipEye.xz - aAt.xz);
#ifdef IP_SHADOW
vec3 ipTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
bool ipFlat = true;
#else
bool ipFlat = isOrthographic;
vec3 ipTo = ipFlat ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(ipEye - ipMid);
#endif
if (ipFlat) { ipTo.y -= dot(aLie, ipTo.xz); ipTo = normalize(ipTo); }
vec3 ipR = abs(ipTo.y) > 0.9995 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(ipTo.z, 0.0, -ipTo.x)), ipU = cross(ipTo, ipR);
float ipW = aSize.x * ${(ROOM * 1.02).toFixed(3)}, ipH = (abs(ipU.y) * aSize.z + length(ipU.xz) * aSize.x) * ${(ROOM * 1.02).toFixed(3)};
vec3 transformed = ipMid + ipR * position.x * ipW + ipU * position.y * ipH;
{
  float c = cos(aAt.w), s = sin(aAt.w);
  vec3 to = ipTurned(ipTo, c, s), p = ipTurned(transformed - ipMid, c, s);
  vec3 from = ipFlat ? p + to * 100.0 : ipTurned(ipEye - ipMid, c, s), ray = ipFlat ? -to : p - from;
  vec2 g = (ipSpot(to) * 0.5 + 0.5) * (uGrid - 1.0), cell = min(floor(g), vec2(uGrid - 2.0)), f = g - cell;
  vec2 second = cell + (f.x > f.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec3 share = vec3(min(1.0 - f.x, 1.0 - f.y), abs(f.x - f.y), min(f.x, f.y));
  #ifdef IP_FEW
  // (views that lie far apart blur every bough in an even mixture: the nearest counts by far the most)
  share *= share * share; share /= share.x + share.y + share.z;
  #endif
  vCells = vec4(cell, second); vThird = vec4(share, aSize.w);
  vA = ipRead(cell, from, ray, aSize.xyz); vB = ipRead(second, from, ray, aSize.xyz); vC = ipRead(cell + 1.0, from, ray, aSize.xyz);
  int kind = int(aSize.w + 0.5); vec4 crown = uCrown[kind];
  vKeep = aKeep; vTurn = vec4(c, s, abs(ipTo.y) * aSize.z + length(ipTo.xz) * aSize.x, uSways[kind].y > 0.5 ? 1.0 + aKeep.z : 0.0); vTo = vec4(ipTo, dot(floor((aLie + 4.0) * 128.0), vec2(1024.0, 1.0))); vMid = transformed - ipMid;
  vCrown = vec4((crown.x * 2.0 - 1.0) * aSize.z, 1.0 / (crown.y * aSize.x), 1.0 / (crown.z * aSize.z), crown.w);
  // the wind bends it, the more the higher it reaches; on the bed of the sea the swell does
  float tall = max(0.3, aSize.y + aSize.z), up = clamp((transformed.y - aAt.y) / tall, 0.0, 1.0), sway = uSways[kind].x;
  if (sway < 0.0) transformed.xz -= weSurge(aAt.xz, up, tall, uWindTime) * sway;
  else {
    float k = up * up * uWindNow * min(1.2, tall * 0.06 + 0.15) * sway, ph = uWindTime * 1.4 + aAt.x * 0.21 + aAt.z * 0.17;
    transformed.x += sin(ph) * 0.8 * k; transformed.z += cos(ph * 0.8 + 1.3) * 0.5 * k;
  }
}
transformed.y += dot(aLie, transformed.xz - aAt.xz);
#ifdef IP_SHADOW
// small plants throw shadows only near the eye, and none where a model throws its own
if (aKeep.w < 0.5 || (aSize.y + aSize.z) * 40.0 < distance(uEye, aAt.xyz)) transformed = vec3(0.0, -1e5, 0.0);
#else
if (aKeep.y <= aKeep.x) transformed = vec3(0.0, -1e5, 0.0);
#endif`;
const READ_PARS = /* glsl */ `
uniform sampler2DArray uAtlas; uniform float uGrid; uniform vec3 uSun;
flat varying vec4 vCells; flat varying vec4 vThird; flat varying vec4 vKeep; flat varying vec4 vTurn; flat varying vec4 vCrown; flat varying vec4 vTo;
varying vec4 vA, vB, vC; varying vec3 vMid;
vec2 ipIn(vec2 cell, vec2 at) { return (cell + clamp(at * 0.5 + 0.5, 0.004, 0.996)) / uGrid; }
void ipTake(vec2 cell, vec4 v, float w, inout vec4 colour, inout vec4 form) {
  if (w < 0.004) return;
  vec2 dx = dFdx(v.xy) * 0.5 / uGrid, dy = dFdy(v.xy) * 0.5 / uGrid;
  float layer = vThird.w * 2.0;
  vec4 f = textureGrad(uAtlas, vec3(ipIn(cell, v.xy), layer + 1.0), dx, dy);
  // how far the surface stands out moves the point that is seen
  vec2 at = v.xy + v.zw * (f.a * 2.0 - 1.0);
  if (max(abs(at.x), abs(at.y)) > 1.0) return;
  vec4 c = textureGrad(uAtlas, vec3(ipIn(cell, at), layer), dx, dy);
  c.a *= w;
  colour += vec4(c.rgb * c.rgb * c.a, c.a);
  form += (textureGrad(uAtlas, vec3(ipIn(cell, at), layer + 1.0), dx, dy) * 2.0 - 1.0) * c.a;
}`;

/** a material for the squares of an atlas; `lit` for the plants, or only their outline for the shadows they throw */
export function impostorMaterial(atlas: ImpostorAtlas, eye: { value: THREE.Vector3 }, crowns: { value: Float32Array }, sways: { value: Float32Array }, how: 'shadow' | 'simple' | 'full', smooth: boolean): THREE.Material {
  const layers = sways.value.length, uniforms = { uCrown: crowns, uSways: sways, uAtlas: { value: atlas.target.texture }, uGrid: { value: atlas.size.grid }, uEye: eye, uSun: AIR.weSunDir, uWindNow: WIND.uWind, uWindTime: WIND.uTime, uSurge: SEA.uSurge, uBleach: SEA.uBleach }, shadow = how === 'shadow', wide = (9 / atlas.size.view / atlas.size.grid).toFixed(5);
  const m: THREE.Material = shadow ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }) : how === 'simple' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.84 });
  m.name = 'impostor';
  // (a square that turns to the sun shows it its face)
  if (!shadow) { m.alphaToCoverage = true; m.shadowSide = THREE.DoubleSide; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const head = `#define LAYERS ${layers}\n${shadow ? '#define IP_SHADOW\n' : '#define WE_FACE ipFace\n#define WE_HOLD ipHold\n'}${smooth ? '#define IP_SMOOTH\n' : ''}${how === 'simple' ? '#define IP_FEW\n' : ''}`;
    sh.vertexShader = head + sh.vertexShader.replace('#include <common>', '#include <common>\n' + PLACE_PARS).replace('#include <begin_vertex>', PLACE)
      // (a flat square through the middle of a crown would lie half in its own shadow: ask for the light in front of it)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSun * (aSize.x + aSize.z) * 0.6;\n#endif');
    sh.fragmentShader = head + sh.fragmentShader.replace('#include <common>', `#include <common>\n${READ_PARS}\n${DITHER}\n${TONE}\n${CROWN}\n${BLEACH_GLSL}`).replace('#include <map_fragment>', /* glsl */ `
      vec4 ipColour = vec4(0.0), ipForm = vec4(0.0);
      #ifndef IP_SHADOW
      { float d = ipDither(0.0); if (d < vKeep.x || d >= vKeep.y) discard; }
      #endif
      ipTake(vCells.xy, vA, vThird.x, ipColour, ipForm); ipTake(vCells.zw, vB, vThird.y, ipColour, ipForm); ipTake(vCells.xy + 1.0, vC, vThird.z, ipColour, ipForm);
      #ifdef IP_SHADOW
      // a thin crown lets some of the light through
      if (ipColour.a < 0.12 + 0.7 * fract(sin(dot(floor((vCells.xy + vA.xy) * ${(atlas.size.view / 3).toFixed(1)}), vec2(12.9898, 78.233))) * 43758.5453)) discard;
      #else
      diffuseColor.a = ipCover(ipColour.a, length(fwidth(vA.xy)) * ${(atlas.size.view * 0.35).toFixed(1)});
      if (diffuseColor.a < 0.1) discard;
      ipForm /= max(ipColour.a, 1e-3);
      vec3 ipAt = (vMid + vTo.xyz * (ipForm.a * vTurn.z) - vec3(0.0, vCrown.x, 0.0)) * vCrown.yzy;
      diffuseColor.rgb = ipColour.rgb / max(ipColour.a, 1e-3) * ipTone(vKeep.z) * crownLight(ipAt, uSun * vCrown.yzy / vCrown.y, vCrown.w);
      if (vTurn.w > 0.5 && uBleach > 0.0) diffuseColor.rgb = weBleached(diffuseColor.rgb, vTurn.w - 1.0);
      vec3 ipN = normalize(vec3(ipForm.x * vTurn.x + ipForm.z * vTurn.y, ipForm.y + 1e-3, -ipForm.x * vTurn.y + ipForm.z * vTurn.x));
      ipN.xz -= (vec2(floor(vTo.w / 1024.0), mod(vTo.w, 1024.0)) / 128.0 - 4.0) * ipN.y;
      ipN = normalize(ipN);
      // (no snow lies in the gaps between its boughs: they are darker than what is round them in the picture, which is read
      // a little sharper here, so that the gaps show from farther away)
      vec3 ipFace = ipN; float ipHold = 1.0;
      if (weSnow > 0.0) {
        bool first = vThird.x >= max(vThird.y, vThird.z), last = !first && vThird.z > vThird.y;
        vec2 cell = first ? vCells.xy : last ? vCells.xy + 1.0 : vCells.zw, at = first ? vA.xy : last ? vC.xy : vB.xy;
        vec3 from = vec3(ipIn(cell, at), vThird.w * 2.0);
        vec4 own = textureGrad(uAtlas, from, dFdx(at) * 0.25 / uGrid, dFdy(at) * 0.25 / uGrid), wide = textureGrad(uAtlas, from, vec2(${wide}, 0.0), vec2(0.0, ${wide}));
        const vec3 grey = vec3(0.3, 0.6, 0.1);
        ipHold = smoothstep(0.7, 1.15, dot(own.rgb * own.rgb, grey) / max(dot(wide.rgb * wide.rgb, grey), 1e-4));
      }
      float ipLeafy = min(1.0, vCrown.w * 2.0) * smoothstep(2.6, 1.2, dot(ipAt, ipAt));
      ipN = normalize(mix(ipN, normalize(ipAt * vCrown.yzy + 1e-4), 0.45 * ipLeafy));
      // one point of a picture holds many leaves, which face every way: where the crown turns from the sun they grow dimmer
      // by degrees, and on its far side some of the light still comes through them
      float ipD = dot(ipN, uSun), ipLit = ipD > 0.0 ? mix(0.4, 1.0, ipD) : 0.4 + 0.12 * ipD;
      vec3 ipAcross = ipN - ipD * uSun;
      ipN = normalize(mix(ipN, uSun * ipLit + ipAcross * (sqrt(1.0 - ipLit * ipLit) / max(length(ipAcross), 1e-3)), ipLeafy));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.9, 0.66), smoothstep(0.3, -0.4, ipD) * ipLeafy);
      ipN = normalize((viewMatrix * vec4(ipN, 0.0)).xyz);
      ${how === 'simple' ? '// (the sheen of the sky, which this kind of material leaves out)\n      totalEmissiveRadiance += weSkyIn(vec3(0.0, 0.5, 0.0)) * 0.008;' : ''}
      #endif`).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = ipN; vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `impostor-${how}-${layers}-${atlas.size.view}-${smooth}`;
  if (!shadow) weathered(m, 'solid');
  return m;
}
