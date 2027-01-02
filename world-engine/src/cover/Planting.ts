import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildModel } from '../assets/builder.ts';
import { getDef } from '../assets/catalog.ts';
import { outletsOf } from '../assets/outlets.ts';
import { seasonParams } from '../assets/season.ts';
import type { AssetDef } from '../assets/types.ts';
import { depthOf, roomOf } from '../biomes/gardens.ts';
import { b64ToBytes, type Quality, type Season } from '../core/types.ts';
import { clamp, cloneMaterial, nextFrame, smoothstep } from '../core/util.ts';
import { AIR } from '../core/air.ts';
import { BLEACH_GLSL, SEA, SURGE_GLSL } from '../core/sea.ts';
import { WIND } from '../core/wind.ts';
import { LOOK, joinWorn } from '../materials/dress.mjs';
import { THIN_SHADE } from '../materials/leaves.mjs';
import { packPlants, unpackPlants, type Plant } from '../region/plants.ts';
import type { PlantsDoc } from '../region/types.ts';
import { beforeWeather, isWeathered, weathered } from '../sky/surface.ts';
import { CROWN, DITHER, ImpostorAtlas, TONE, impostorMaterial, type AtlasSize, type Extent } from './Impostors.ts';
import { crownOf, fewer, isPlain, lighten, shadeIn, takeApart, whole, type Crown } from './lighten.ts';

/** what the plants stand on */
/** whether something that stands on the land takes up a point of it; `high`: a building or another structure that a tree would reach into */
export type Covered = (x: number, z: number, high?: boolean) => boolean;
export interface PlantGround { width: number; depth: number; /** the height water stands at over a point (null: none) */ levelAt(x: number, z: number): number | null; heightAt(x: number, z: number): number }
/** a plant to be put in: which model, where, how it is turned, how large it grows and how light its colour is */
export interface NewPlant { asset: string; params?: Record<string, unknown>; x: number; z: number; turn: number; size: number; tone: number }
/** a plant found under the pointer */
export interface PlantHit { index: number; plant: Plant; asset: string; params?: Record<string, unknown>; distance: number; y: number; /** how far it reaches round its foot, and how high (m) */ r: number; tall: number }

/** how plants are drawn on each kind of device: up to how many triangles a plant close by may have and how far off (in
 *  its own heights) it is drawn that way, how far the light models go, the triangles all of them together may take, the
 *  size of the sheets their leaves are drawn on, and the pictures for the rest */
interface Tier { tier: Quality; most: number; near: number; light: number; budget: number; sheet: number; trees: AtlasSize; herbs: AtlasSize; how: 'simple' | 'full' }
const TIERS: Record<Quality, Tier> = {
  low: { tier: 'low', most: 9e3, near: 1.3, light: 7, budget: 320e3, sheet: 256, trees: { grid: 6, view: 64 }, herbs: { grid: 4, view: 48 }, how: 'simple' },
  medium: { tier: 'medium', most: 18e3, near: 2.2, light: 12, budget: 1.1e6, sheet: 512, trees: { grid: 7, view: 96 }, herbs: { grid: 5, view: 64 }, how: 'full' },
  high: { tier: 'medium', most: 30e3, near: 3.4, light: 18, budget: 2.8e6, sheet: 1024, trees: { grid: 8, view: 112 }, herbs: { grid: 5, view: 72 }, how: 'full' },
};
/** trees whose crowns close: how much leaf they have for their size, and how green their twigs are (see takeApart) */
const LEAFY: Record<string, [full: number, green: number]> = {
  'tree/oak': [3.4, 0.2], 'tree/maple': [3.4, 0.2], 'tree/aspen': [3, 0.2], 'tree/willow': [3.2, 0.8], 'tree/broadleaf': [3.4, 0.2], 'tree/birch': [2.8, 0.1], 'tree/cherry': [3, 0.1],
  'tree/apple': [3, 0.1], 'tree/shrub': [3.4, 0.3], 'tree/jungle': [3.2, 0.2], 'tree/mangrove': [3, 0.2], 'tree/arctic-willow': [2.4, 0.2],
};
/** how much further than its reach a level is kept once it is drawn, so that small steps do not make it change to and fro … */
const LINGER = 0.09;
/** … and how long, in ms, one level takes to give way to another */
const CHANGE = 380;
/** plants drawn this small (height over distance) are left out */
const TINY = 1 / 280;

/** (`crown`: light finds its way into it by reckoning; `cards`: the sheet its leaves are drawn on) */
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; crown?: Crown; cards?: THREE.WebGLRenderTarget }
interface Level { parts: Part[]; tris: number; /** how far off it is drawn, in heights */ to: number; /** it throws a shadow of its own */ casts: boolean; meshes: THREE.InstancedMesh[]; room: number; n: number; matrix: THREE.InstancedBufferAttribute | null; keep: THREE.InstancedBufferAttribute | null }
interface Kind {
  asset: string; params?: Record<string, unknown>; def: AssetDef;
  extent: Extent;
  /** its larger measure, by which distances count */
  tall: number;
  /** the plant for close by, and its light model */
  levels: Level[];
  /** where smoke comes out of it (see outlets.ts) */
  mouths: { at: THREE.Vector3; size: number }[];
  sheet: Squares; layer: number; /** in the wind, or, below 0, in the swell */ sway: number;
  /** low and wide, as a cushion of moss, a patch of clover or a sea star is: it follows the slope it grows on, its stems upright */
  lies: boolean;
}

/** what the bodies of rocks are made of (see stones): it is never seen */
const STONE = new THREE.MeshBasicMaterial();

/** a material that brings a shader of its own */
/** what a model lets at its material's shader, if anything (its kit may share the material with models that the weather was let at) */
const patchOf = (m: THREE.Material) => { const own = beforeWeather(m); return own.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || (own === m && isWeathered(m)) ? null : own; };
const trisOf = (parts: Part[]) => parts.reduce((a, { geometry: g }) => a + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
/** how many photographed sprays a part consists of */
const cardsIn = ({ geometry: g }: Part) => g.attributes.position.count / (g.userData.card as number);

/** the squares of all plants whose pictures lie in one atlas */
class Squares {
  mesh: THREE.Mesh;
  at!: THREE.InstancedBufferAttribute; size!: THREE.InstancedBufferAttribute; keep!: THREE.InstancedBufferAttribute; lie!: THREE.InstancedBufferAttribute;
  used = 0;
  private geo = new THREE.InstancedBufferGeometry();
  /** of each kind: the crown its leaves make (within its own extent), and how much it sways and whether it bleaches */
  readonly crowns: { value: Float32Array<ArrayBuffer> }; readonly sways: { value: Float32Array<ArrayBuffer> };
  constructor(readonly atlas: ImpostorAtlas, readonly layers: number, eye: { value: THREE.Vector3 }, how: 'simple' | 'full', smooth: boolean) {
    const g = this.geo;
    this.crowns = { value: new Float32Array(layers * 4).fill(1) }; this.sways = { value: new Float32Array(layers * 2) };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new THREE.Mesh(g, impostorMaterial(atlas, eye, this.crowns, this.sways, how, smooth));
    this.mesh.customDepthMaterial = impostorMaterial(atlas, eye, this.crowns, this.sways, 'shadow', false);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.name = 'far-plants';
    this.mesh.raycast = () => {};
    this.resize(0);
  }
  resize(n: number) {
    const make = (a: Float32Array | Uint8Array, norm = false, of = 4) => { const b = new THREE.InstancedBufferAttribute(a, of, norm); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.at = make(new Float32Array(n * 4)); this.size = make(new Float32Array(n * 4)); this.keep = make(new Uint8Array(n * 4), true); this.lie = make(new Float32Array(n * 2), false, 2);
    this.geo.setAttribute('aAt', this.at); this.geo.setAttribute('aSize', this.size); this.geo.setAttribute('aKeep', this.keep); this.geo.setAttribute('aLie', this.lie);
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose(); this.atlas.dispose(); }
}

const SWAY_PARS = /* glsl */ `attribute vec4 aKeep; flat varying vec4 vKeep; uniform float uWindTime, uWind; uniform vec2 uPlantSway;
${SURGE_GLSL}
#ifdef HAS_LEAVES
varying vec2 vCard;
#endif
#ifdef IN_CROWN
uniform vec4 uCrown; uniform vec3 uSunAt; flat varying vec2 vSpin; varying vec3 vCrownAt; varying float vCrownLight;
${CROWN}
#endif`;
/** the normals of what lies along a slope: three.js reckons them for models that are only turned and sized */
const ALONG = /* glsl */ `#include <defaultnormal_vertex>
#ifdef USE_INSTANCING
{ mat3 im = mat3(instanceMatrix); transformedNormal = normalMatrix * (mat3(cross(im[1], im[2]), cross(im[2], im[0]), cross(im[0], im[1])) * objectNormal); }
#ifdef FLIP_SIDED
transformedNormal = -transformedNormal;
#endif
#endif`;
const SWAY = /* glsl */ `#include <begin_vertex>
vKeep = aKeep;
#ifdef HAS_LEAVES
vCard = uv;
#endif
#ifdef IN_CROWN
{
  vec2 spin = normalize(instanceMatrix[0].xz);
  vec3 axes = 1.0 / uCrown.yzy, sun = vec3(uSunAt.x * spin.x + uSunAt.z * spin.y, uSunAt.y, -uSunAt.x * spin.y + uSunAt.z * spin.x);
  vSpin = spin; vCrownAt = (transformed - vec3(0.0, uCrown.x, 0.0)) * axes;
  vCrownLight = crownLight(vCrownAt, sun * axes * uCrown.y, uCrown.w);
}
#endif
{
  vec3 at = instanceMatrix[3].xyz; float hh = max(transformed.y, 0.0) * uPlantSway.x, k = hh * hh * uWind * uPlantSway.y, ph = uWindTime * 1.4 + at.x * 0.21 + at.z * 0.17, s2 = length(instanceMatrix[1].xyz);
  vec2 by = uPlantSway.y < 0.0 ? weSurge(at.xz, min(hh, 1.0), s2 / uPlantSway.x, uWindTime) * -uPlantSway.y / s2 : vec2(sin(ph) * 0.8 + sin(ph * 2.3 + transformed.y) * 0.2, cos(ph * 0.8 + 1.3) * 0.5) * k;
  transformed.x += (by.x * instanceMatrix[0].x + by.y * instanceMatrix[0].z) / s2; transformed.z += (by.x * instanceMatrix[2].x + by.y * instanceMatrix[2].z) / s2;
}`;
const CARD_PARS = /* glsl */ `flat varying vec4 vKeep; uniform vec2 uPlantSway; uniform float uMelt;
${BLEACH_GLSL}
${DITHER}
${TONE}
#ifdef HAS_LEAVES
varying vec2 vCard; uniform vec3 uSunAt;
#endif
#ifdef IN_CROWN
uniform vec4 uCrown; flat varying vec2 vSpin; varying vec3 vCrownAt; varying float vCrownLight;
#endif
#ifdef ON_CARDS
uniform sampler2D uCards;
#endif`;
const CARD = /* glsl */ `if (vKeep.x > 0.0 || vKeep.y < 1.0) { float d = ipDither(0.0); if (d < vKeep.x || d >= vKeep.y) discard; }
{ // what is right in front of the eye melts away
  float close = clamp(0.35 / uPlantSway.x, 0.15, 1.3) * uMelt;
  if (vViewPosition.z < close && ipDither(0.37) > smoothstep(close * 0.3, close, vViewPosition.z)) discard;
}
diffuseColor.rgb *= ipTone(vKeep.z);
#ifdef IN_CROWN
diffuseColor.rgb *= vCrownLight;
vec3 cardForm = vec3(0.0);
#endif
#ifdef ON_CARDS
{
  vec2 at = vCard * vec2(0.5, 1.0), dx = dFdx(at), dy = dFdy(at);
  if (vCard.x >= 0.0) {
    vec4 c = textureGrad(uCards, at, dx, dy);
    diffuseColor.a = ipCover(c.a, length(vec2(length(dx) * 2.0, length(dy))) * TEXELS);
    if (diffuseColor.a < 0.1) discard;
    vec3 q = c.rgb / max(c.a, 1e-3); diffuseColor.rgb *= q * q;
    vec4 f = textureGrad(uCards, at + vec2(0.5, 0.0), dx, dy);
    cardForm = f.rgb / max(f.a, 1e-3) * 2.0 - 1.0;
  }
}
#endif`;
const CARD_NORMAL = /* glsl */ `#ifdef HAS_LEAVES
{
  bool leafy = vCard.x < -1.5 || vCard.x >= 0.0;
  #ifdef IN_CROWN
  vec3 round_ = normalize(vCrownAt / uCrown.yzy + 1e-4), form = dot(cardForm, cardForm) > 0.01 ? normalize(cardForm) : vec3(0.0);
  form = vec3(form.x * vSpin.x - form.z * vSpin.y, form.y, form.x * vSpin.y + form.z * vSpin.x); round_ = vec3(round_.x * vSpin.x - round_.z * vSpin.y, round_.y, round_.x * vSpin.y + round_.z * vSpin.x);
  if (vCard.x >= 0.0) {
    form = (viewMatrix * vec4(form, 0.0)).xyz;
    // (seen from behind, a card's leaves face the other way)
    if (!gl_FrontFacing) form = reflect(form, normalize(vNormal));
    normal = normalize(mix(form, (viewMatrix * vec4(round_, 0.0)).xyz, 0.4));
  }
  #endif
  // a leaf lit from behind glows: some of the light comes through it
  if (leafy) { vec3 sun = (viewMatrix * vec4(uSunAt, 0.0)).xyz; float d = dot(normal, sun); if (d < 0.0) { normal = normalize(normal - 1.6 * d * sun); diffuseColor.rgb *= vec3(0.78, 0.8, 0.5); } }
}
#endif`;

/**
 * Plants (and rocks, fences, hay) by the thousand. The ones close to the eye are the library's own models; further off
 * lighter copies of them stand in, and beyond that a picture of each kind, taken from every side. Each level gives way
 * to the next pixel by pixel, and how far each one reaches follows from how many triangles the device can draw.
 */
export class Planting {
  readonly group = new THREE.Group();
  readonly plants: Plant[] = [];
  kinds: PlantsDoc['kinds'] = [];
  /** triangles drawn as models now, for the curious */
  drawn = 0;
  private made: (Kind | null)[] = [];
  private sheets: { trees: Squares; herbs: Squares } | null = null;
  private slots: Int32Array<ArrayBuffer> = new Int32Array(0);
  /** how each plant is drawn now (-1: out of sight), and the ones that are changing: from which level, and since when */
  private shown: Int8Array<ArrayBuffer> = new Int8Array(0);
  private changing = new Map<number, { from: number; since: number }>();
  private heights: Float32Array<ArrayBuffer> = new Float32Array(0);
  /** how much the land rises along x and z under each one that lies along it (0: it stands) */
  private slopes: Float32Array<ArrayBuffer> = new Float32Array(0);
  /** the ones that are out of their element for now, a coral on dry land, a flower on the bed of a lake, or under something that was put there. They are kept, but not drawn. */
  private gone: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private ground: PlantGround | null = null;
  private taken: Covered | null = null;
  private season: Season = 'summer';
  /** whether they are drawn in photographs */
  private look = 0;
  private run = 0;
  private reach = 1;
  private spare = { trees: 3, herbs: 4 };
  private stale = true;
  private eye = { value: new THREE.Vector3(0, 1e5, 0) };
  private seen = new THREE.Matrix4();
  private lens = 1;
  private frustum = new THREE.Frustum();
  /** the rocks among them (see stones), and a number that changes when they do */
  private bodies: THREE.InstancedMesh[] | null = null;
  stonesAt = 0;
  private materials = new Map<string, THREE.Material>();
  private tier: Tier;
  /** pixels are drawn from several samples, so that something can cover part of one */
  private smooth: boolean;

  constructor(private renderer: THREE.WebGLRenderer, readonly quality: Quality) { this.tier = TIERS[quality]; this.smooth = !!renderer.getContextAttributes()?.antialias; this.group.name = 'planting'; }

  get count() { return this.plants.length; }
  /** how much of the space before the eye is kept clear of leaves: 1 for somebody who moves about among them, less for the still eye of a film camera */
  readonly melt = { value: 1 };

  /** the land they stand on from now on (null: none), and the season they are dressed for */
  on(ground: PlantGround | null, season: Season) { this.ground = ground; this.season = season; }

  /** plants a document's plants; tells how far it is, for a loading bar */
  async load(doc: PlantsDoc, ground: PlantGround, season: Season, say?: (share: number) => void) {
    this.clear();
    this.on(ground, season);
    this.kinds = doc.kinds.map((k) => ({ ...k }));
    this.plants.push(...unpackPlants(b64ToBytes(doc.data), ground.width, ground.depth));
    await this.make(say);
  }

  /** puts back the plants of an earlier document of the same land; kinds that are drawn already stay as they are */
  async restore(doc: PlantsDoc) {
    if (!this.ground) return;
    const key = (k: { asset: string; params?: Record<string, unknown> }) => JSON.stringify([k.asset, k.params ?? null]), had = new Map(this.kinds.map((k, i) => [key(k), i]));
    if (!this.sheets || doc.kinds.some((k) => !had.has(key(k)))) { await this.load(doc, this.ground, this.season); return; }
    this.plants.length = 0;
    for (const p of unpackPlants(b64ToBytes(doc.data), this.ground.width, this.ground.depth)) this.plants.push({ ...p, kind: had.get(key(doc.kinds[p.kind]))! });
    this.layOut();
  }

  /** the land is another one now, of another size: the plants stay where they stand, and those beyond its edge go */
  regroup(ground: PlantGround) {
    this.ground = ground;
    const left = this.plants.filter((p) => Math.abs(p.x) < ground.width / 2 - 0.3 && Math.abs(p.z) < ground.depth / 2 - 0.3);
    this.plants.length = 0; this.plants.push(...left);
    this.layOut();
  }

  /** the plants as a document keeps them (with only the kinds there are plants of); `shown`: without those that wait for something to go from their place */
  toDoc(shown = false): PlantsDoc {
    const list = shown ? this.plants.filter((_, i) => !this.gone[i]) : this.plants, n = this.kinds.map(() => 0), to = new Map<number, number>();
    for (const p of list) n[p.kind]++;
    this.kinds.forEach((_, i) => { if (n[i]) to.set(i, to.size); });
    return packPlants(this.kinds.filter((_, i) => n[i]), to.size === n.length ? list : list.map((p) => ({ ...p, kind: to.get(p.kind)! })), this.ground?.width ?? 1, this.ground?.depth ?? 1);
  }

  /** how many of each kind of thing grow here (one asset may come in several colours) */
  tally(): Map<string, number> {
    const out = new Map<string, number>();
    this.plants.forEach((p, i) => { if (this.gone[i]) return; const { asset } = this.kinds[p.kind]; out.set(asset, (out.get(asset) ?? 0) + 1); });
    return out;
  }

  /** builds every kind again, if this is another season or the world has taken on another look */
  async dress(season: Season) {
    const same = season === this.season && LOOK.value === this.look;
    this.season = season;
    if (!same) await this.again();
  }
  /** builds every kind again: their pictures for afar, and the leaves of their lighter models, are nowhere but on the graphics card */
  async again() {
    if (!this.plants.length) return;
    const kinds = this.kinds, plants = this.plants.slice(), ground = this.ground;
    this.drop();
    this.kinds = kinds; this.plants.push(...plants); this.ground = ground;
    await this.make();
  }

  private async make(say?: (share: number) => void) {
    const run = ++this.run, { renderer, tier, eye } = this;
    this.look = LOOK.value;
    // (with layers to spare, for kinds planted by hand later)
    const defs = this.kinds.map((k) => getDef(k.asset)), tree = defs.map((d) => !!d && this.isTree(d)), some = { trees: tree.filter(Boolean).length + this.spare.trees, herbs: tree.length - tree.filter(Boolean).length + this.spare.herbs };
    this.sheets = { trees: new Squares(new ImpostorAtlas(renderer, some.trees, tier.trees), some.trees, eye, tier.how, this.smooth), herbs: new Squares(new ImpostorAtlas(renderer, some.herbs, tier.herbs), some.herbs, eye, tier.how, this.smooth) };
    this.made = this.kinds.map(() => null);
    this.group.add(this.sheets.herbs.mesh, this.sheets.trees.mesh);
    // the kinds that fill most of the view come first
    const room = this.kinds.map(() => 0);
    for (const p of this.plants) room[p.kind] += p.size * (tree[p.kind] ? 8 : 1);
    const order = this.kinds.map((_, i) => i).sort((a, b) => room[b] - room[a]);
    this.layOut();
    for (const [n, i] of order.entries()) {
      await this.makeKind(i, run);
      if (run !== this.run) return;
      this.layOut();
      say?.((n + 1) / order.length);
      await nextFrame();
      if (run !== this.run) return;
    }
    this.sheets.trees.atlas.done(); this.sheets.herbs.atlas.done();
  }
  private isTree(d: AssetDef) { return d.id.startsWith('tree/') && d.group !== 'Shrubs' || d.category === 'human'; }

  private async makeKind(i: number, run: number) {
    const { asset, params } = this.kinds[i], def = getDef(asset), { tier } = this;
    if (!def || !this.sheets) return;
    try {
      const model = async (q: Quality) => (await buildModel(def, { ...seasonParams(def, this.season), ...(def.family === 'structure' ? { interior: false } : {}), ...params }, q, true, false)).object, build = async (q: Quality) => partsOf(await model(q));
      const whole0 = await model(tier.tier);
      if (run !== this.run) return;
      const parts = partsOf(whole0), mouths = outletsOf(whole0).map((o) => ({ at: o.getWorldPosition(new THREE.Vector3()), size: (o.userData.size as number) ?? 1 })), sheet = this.isTree(def) ? this.sheets.trees : this.sheets.herbs, tree = sheet === this.sheets.trees;
      if (run !== this.run || sheet.used >= sheet.layers || !parts.length) return;
      const layer = sheet.used++, sway = def.water === 'bed' ? -(def.sway ?? (def.category === 'plants' ? 1 : 0)) : def.sway ?? (def.category === 'plants' ? (def.family === 'plant' ? 0.6 : 0.35) : 0), casts = this.quality !== 'low';
      let near: Part[] = parts, light: Part[] = parts, crown: Crown | null = null;
      const plain = parts.filter((p) => isPlain(p.material)), sprays = parts.filter((p) => p.geometry.userData.card), worn = parts.filter((p) => !plain.includes(p) && !sprays.includes(p));
      if (plain.length === parts.length || (def.family !== 'structure' && def.family !== 'rock' && worn.every((p) => p.material.userData.photo || p.geometry.userData.photos))) {
        const drawn = plain.length === parts.length, bare = this.season === 'winter' && def.family === 'deciduous' && drawn, body = takeApart([...worn, ...plain], ...((drawn && LEAFY[asset]) || [0, 0]), bare), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: THREE.DoubleSide, name: 'plant' });
        const round = sprays.length ? crownOf(sprays.map((p) => p.geometry)) : body.crown, close = casts ? undefined : round;
        if (sprays.length || body.leaves.length) crown = round;
        // (what wears photographs keeps them close to the eye)
        near = drawn ? [{ geometry: whole(body, tier.most), material, crown: close }] : [...[...worn, ...sprays].map((p) => ({ ...p, crown: close })), ...(plain.length ? [{ geometry: whole(takeApart(plain), tier.most), material, crown: close }] : [])];
        light = near;
        if (trisOf(near) > (tree ? 1600 : 900)) {
          const l = lighten(this.renderer, body, { wood: tree ? 620 : 320, leaf: tree ? 440 : 280, side: tree ? tier.sheet : tier.sheet / 2 }), most = tree ? 320 : 160, all = sprays.reduce((a, p) => a + cardsIn(p), 0);
          light = [{ geometry: l.geometry, material, crown: round, cards: l.cards ?? undefined }, ...sprays.map((p) => ({ geometry: fewer(p.geometry, Math.ceil((most * cardsIn(p)) / all)), material: p.material, crown: round }))];
        }
        for (const p of plain) p.geometry.dispose();
      } else if (tier.tier !== 'low' && def.family === 'structure') light = await build('low');
      if (run !== this.run || !this.sheets) return;
      const extent = extentOf(near), height = extent.y1 - extent.y0, tall = Math.max(extent.y1, extent.r * 2) || 0.1, stand = new THREE.Group();
      // (the simple squares stand in no shadow, not even in that of their own leaves: theirs is painted on)
      const shade = tier.how === 'simple' && crown ? shadeIn(near.map((p) => p.geometry), extent, sprays.length ? 0.95 : 0.8) : null, drawn = near.map((p) => (shade ? shade(p.geometry) : p.geometry));
      near.forEach((p, q) => stand.add(new THREE.Mesh(drawn[q], p.material)));
      sheet.atlas.bake(layer, stand, extent);
      if (shade) for (const g of drawn) g.dispose();
      if (crown) sheet.crowns.value.set([(crown.y - extent.y0) / height, crown.r / extent.r, crown.h / (height / 2), crown.dense], layer * 4); else sheet.crowns.value.set([0.5, 1, 1, 0], layer * 4);
      sheet.sways.value.set([sway, def.bleaches ? 1 : 0], layer * 2);
      // simple models are drawn further off than intricate ones
      const level = (p: Part[], to: number, fair: number, casts: boolean): Level => { const t = trisOf(p); return { parts: p, tris: t, to: to * clamp(Math.sqrt(fair / Math.max(1, t)), 0.6, 1.8), casts, meshes: [], room: 0, n: 0, matrix: null, keep: null }; };
      this.made[i] = { asset, params, def, extent, tall, mouths, levels: [...(light === near ? [] : [level(near, tier.near, 16e3, casts)]), level(light, tier.light, 1100, casts && light === near)], sheet, layer, sway,
        lies: extent.y1 < 0.9 * extent.r && !this.isTree(def) && def.group !== 'Rocks' && def.water !== 'surface' && def.water !== 'column' };
    } catch (e) { console.error('Could not plant', asset, e); }
  }

  /** gives every plant its place among the squares and its height on the ground */
  private layOut() {
    const { plants, sheets, ground } = this;
    if (!sheets || !ground) return;
    const n = { trees: 0, herbs: 0 };
    for (const k of this.made) if (k) for (const l of k.levels) for (const m of l.meshes) { m.count = 0; m.visible = false; }
    this.gone = new Uint8Array(plants.length);
    this.slots = new Int32Array(plants.length); this.heights = new Float32Array(plants.length); this.slopes = new Float32Array(plants.length * 2); this.shown = new Int8Array(plants.length).fill(-1); this.changing.clear();
    plants.forEach((p, i) => { const k = this.made[p.kind]; this.heights[i] = this.footOf(p); this.gone[i] = this.lost(p, this.heights[i]) ? 1 : 0; this.slots[i] = !k || this.gone[i] ? -1 : k.sheet === sheets.trees ? n.trees++ : n.herbs++; });
    sheets.trees.resize(n.trees); sheets.herbs.resize(n.herbs);
    plants.forEach((p, i) => {
      const k = this.made[p.kind], s = this.slots[i];
      if (!k || s < 0) return;
      const { extent: e, sheet } = k;
      sheet.at.setXYZW(s, p.x, this.heights[i], p.z, p.turn);
      this.lay(i);
      sheet.size.setXYZW(s, e.r * p.size, ((e.y0 + e.y1) / 2) * p.size, ((e.y1 - e.y0) / 2) * p.size, k.layer);
      const keep = sheet.keep.array as Uint8Array;
      keep[s * 4] = 0; keep[s * 4 + 1] = 255; keep[s * 4 + 2] = Math.round(p.tone * 255); keep[s * 4 + 3] = 255;
    });
    this.stonesMoved();
    this.stale = true;
  }

  /** the height a plant stands at: the ground's, or the water's if its leaves lie on that */
  private footOf(p: Plant) {
    const g = this.ground!, y = g.heightAt(p.x, p.z);
    return getDef(this.kinds[p.kind].asset)?.water === 'surface' ? Math.max(y, g.levelAt(p.x, p.z) ?? y) : y;
  }
  /** lays a low, wide plant along the land under it */
  private lay(i: number) {
    const p = this.plants[i], k = this.made[p.kind]!, g = this.ground!;
    if (!k.lies) return;
    const d = clamp(k.extent.r * p.size * 0.6, 0.12, 1.2), x = (g.heightAt(p.x + d, p.z) - g.heightAt(p.x - d, p.z)) / (2 * d), z = (g.heightAt(p.x, p.z + d) - g.heightAt(p.x, p.z - d)) / (2 * d), least = Math.min(1, 2.5 / Math.max(1e-3, Math.hypot(x, z)));
    this.slopes[i * 2] = x * least; this.slopes[i * 2 + 1] = z * least;
    k.sheet.lie.setXY(this.slots[i], x * least, z * least);
    k.sheet.lie.needsUpdate = true;
  }
  /** a plant that could not live where the land has it stand now: its foot too far out of the water, too much of it under the water, or something else in its place */
  private lost(p: Plant, y: number) {
    if (this.blocked(this.kinds[p.kind].asset, p.x, p.z, p.size)) return true;
    const def = getDef(this.kinds[p.kind].asset), wl = this.ground!.levelAt(p.x, p.z);
    if (def?.water === 'surface') return wl === null || y > wl + 0.02;
    if (!def || (def.category !== 'plants' && def.category !== 'fungi' && !(def.category === 'animals' && def.water))) return false;
    if (def.water === 'bed') return wl === null || y > wl + 0.8;
    return wl !== null && !def.water && wl - y > Math.max(0.35, 0.25 * p.size * (this.made[p.kind]?.tall ?? 1), (depthOf(def.id)?.[1] ?? 0) + 0.05);
  }

  /** what stands on the land takes up these spots: what is planted there makes room for it, until it is gone again */
  makeRoom(taken: Covered | null) {
    this.taken = taken;
    if (this.ground && this.sheets && this.plants.some((p, i) => +this.lost(p, this.heights[i]) !== this.gone[i])) this.layOut();
  }
  /**
   * Whether what stands on the land leaves no room for one of a kind at a point: for a plant with its stem, for a tree
   * with its trunk and a little around it, and near a building with half its crown, which would grow through the roof.
   */
  blocked(asset: string, x: number, z: number, size = 1): boolean {
    const { taken } = this;
    if (!taken) return false;
    if (taken(x, z)) return true;
    const { r, foot, tall } = roomOf(asset, size), beside = foot + clamp(r * 0.5, 0.8, 2.5);
    const near = (d: number, high = false) => { for (let a = 0; a < 6.2; a += Math.PI / 4) if (taken(x + d * Math.cos(a), z + d * Math.sin(a), high)) return true; return false; };
    return tall > 1.2 && (near(foot) || (tall > 3 && [0.4, 0.7, 1].some((k) => near(k * beside, true))));
  }

  /** the land under part of it changed, or (with nothing given) the water rose or fell */
  follow(x0 = -Infinity, x1 = Infinity, z0 = -Infinity, z1 = Infinity) {
    const { plants, ground, gone } = this;
    if (!ground || !this.sheets) return;
    let other = false;
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i];
      if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      const y = (this.heights[i] = this.footOf(p));
      if (+this.lost(p, y) !== gone[i]) { other = true; break; }
      if (this.slots[i] < 0) continue;
      const { sheet } = this.made[p.kind]!;
      sheet.at.setY(this.slots[i], y);
      sheet.at.needsUpdate = true;
      this.lay(i);
    }
    if (other) this.layOut(); else this.stonesMoved();
    this.stale = true;
  }

  /** the number of a kind among `kinds`, which it joins if it is new (-1: there is no room for more) */
  private kindOf(asset: string, params?: Record<string, unknown>): number {
    const key = JSON.stringify([asset, params ?? null]), at = this.kinds.findIndex((o) => JSON.stringify([o.asset, o.params ?? null]) === key);
    if (at >= 0 || this.kinds.length > 254) return at;
    this.kinds.push(params ? { asset, params } : { asset });
    this.made.push(null);
    return this.kinds.length - 1;
  }

  /** builds kinds that are about to be planted, so that they show the moment they are; or (not `now`) only sees to it that there is room for their pictures */
  async prepare(kinds: { asset: string; params?: Record<string, unknown> }[], now = true) {
    if (!this.ground) return;
    const had = this.kinds.length;
    if (now) { for (const k of kinds) this.kindOf(k.asset, k.params); if (this.kinds.length > had) await this.build(had); return; }
    const known = new Set(this.kinds.map((k) => JSON.stringify([k.asset, k.params ?? null]))), fresh = kinds.filter((k) => !known.has(JSON.stringify([k.asset, k.params ?? null]))), trees = fresh.filter((k) => { const d = getDef(k.asset); return !!d && this.isTree(d); }).length;
    this.spare = { trees: Math.max(3, trees), herbs: Math.max(4, fresh.length - trees) };
    const s = this.sheets;
    if (s && (s.trees.used + trees > s.trees.layers || s.herbs.used + fresh.length - trees > s.herbs.layers)) { this.drop(true); await this.make(); }
  }

  /** plants more, or takes some away (by their place in `plants`), and draws the rest where it was */
  async change(add: NewPlant[], remove?: Set<number>) {
    if (!this.ground) return;
    if (remove?.size) { const left = this.plants.filter((_, i) => !remove.has(i)); this.plants.length = 0; this.plants.push(...left); }
    const had = this.kinds.length;
    for (const { asset, params, x, z, turn, size, tone } of add) { const kind = this.kindOf(asset, params); if (kind >= 0) this.plants.push({ x, z, kind, turn, size, tone }); }
    this.layOut();
    if (this.kinds.length > had || !this.sheets) await this.build(had);
  }
  /** builds the kinds from number `from` on */
  private async build(from: number) {
    if (!this.sheets) { await this.make(); return; }
    const fresh = this.kinds.map((_, i) => i).slice(from), { trees, herbs } = this.sheets, tree = fresh.filter((i) => { const d = getDef(this.kinds[i].asset); return !!d && this.isTree(d); }).length, run = this.run;
    // (too few layers left for them: all kinds are drawn again, on larger sheets)
    const waiting = this.made.slice(0, from).filter((k) => !k).length;
    if (trees.used + tree + waiting > trees.layers || herbs.used + fresh.length - tree + waiting > herbs.layers) { this.drop(true); await this.make(); return; }
    for (const k of fresh) { await this.makeKind(k, run); if (run !== this.run) return; this.layOut(); }
    trees.atlas.done(); herbs.atlas.done();
  }

  /** the rocks among them as plain bodies, for whatever has to know what stands in the water */
  stones(): THREE.InstancedMesh[] {
    if (this.bodies) return this.bodies;
    const by = new Map<Kind, number[]>(), at = new THREE.Matrix4(), foot = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    this.plants.forEach((p, i) => { const k = this.made[p.kind]; if (!k || this.gone[i] || k.def.group !== 'Rocks') return; const list = by.get(k); if (list) list.push(i); else by.set(k, [i]); });
    return (this.bodies = [...by].flatMap(([k, list]) => k.levels[k.levels.length - 1].parts.map(({ geometry }) => {
      const m = new THREE.InstancedMesh(geometry, STONE, list.length);
      list.forEach((i, n) => { const p = this.plants[i]; m.setMatrixAt(n, at.compose(foot.set(p.x, this.heights[i], p.z), turn.setFromAxisAngle(up, p.turn), size.setScalar(p.size))); });
      return m;
    })));
  }
  /** the places that smoke comes out of among them */
  outlets() {
    const out: { x: number; y: number; z: number; size: number; sunk: boolean }[] = [];
    if (this.made.some((k) => k?.mouths.length)) this.plants.forEach((p, i) => {
      const k = this.made[p.kind];
      if (!k || this.gone[i]) return;
      const c = Math.cos(p.turn) * p.size, s = Math.sin(p.turn) * p.size;
      for (const { at, size } of k.mouths) out.push({ x: p.x + at.x * c + at.z * s, y: this.heights[i] + at.y * p.size, z: p.z - at.x * s + at.z * c, size: size * p.size, sunk: k.def.water === 'bed' });
    });
    return out;
  }
  private stonesMoved() { this.bodies?.forEach((m) => m.dispose()); this.bodies = null; this.stonesAt++; }

  /** the plant a ray meets first, and how far along it */
  pick(ray: THREE.Ray, most = Infinity): PlantHit | null {
    const { origin: o, direction: d } = ray;
    let best = most, at = -1;
    this.plants.forEach((p, i) => {
      const k = this.made[p.kind];
      if (!k || this.gone[i]) return;
      // each stands for an upright egg a little smaller than itself
      const r = Math.max(0.12, k.extent.r * p.size * 0.72), b = Math.max(0.12, ((k.extent.y1 - Math.max(0, k.extent.y0)) / 2) * p.size), ox = (o.x - p.x) / r, oy = (o.y - this.heights[i] - b) / b, oz = (o.z - p.z) / r, dx = d.x / r, dy = d.y / b, dz = d.z / r;
      const A = dx * dx + dy * dy + dz * dz, B = ox * dx + oy * dy + oz * dz, q = B * B - A * (ox * ox + oy * oy + oz * oz - 1);
      if (q < 0) return;
      const t = (-B - Math.sqrt(q)) / A;
      if (t > 0.05 && t < best) { best = t; at = i; }
    });
    return at < 0 ? null : { ...this.at(at)!, distance: best };
  }
  /** one plant and where it stands, by its place in `plants` */
  at(index: number): PlantHit | null {
    const plant = this.plants[index], made = plant && this.made[plant.kind];
    if (!made) return null;
    const k = this.kinds[plant.kind], e = made.extent;
    return { index, plant, asset: k.asset, params: k.params, distance: 0, y: this.heights[index], r: e.r * plant.size, tall: e.y1 * plant.size };
  }

  /** the eye jumps: everything is drawn as it is seen from there at once, without a change from what was seen before */
  settle() { this.shown.fill(-1); this.changing.clear(); this.stale = true; }
  /** chooses, for the eye of a camera, how each plant is drawn */
  update(camera: THREE.Camera, now = performance.now()) {
    const { plants, sheets, tier, shown, changing } = this;
    if (!sheets || !plants.length) return;
    const e = camera.matrixWorld.elements, was = this.seen.elements;
    // (a long lens brings everything nearer; a view without perspective sees all of it from as far as it is high)
    const lens = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? Math.max(1, 0.384 / Math.tan((camera as THREE.PerspectiveCamera).getEffectiveFOV() * (Math.PI / 360))) : 1;
    const { top, bottom, zoom } = camera as THREE.OrthographicCamera, off = (camera as THREE.OrthographicCamera).isOrthographicCamera ? (1.3 * (top - bottom)) / zoom : 0;
    let moved = this.stale || changing.size > 0 || Math.abs(lens / this.lens - 1) > 0.02;
    if (!moved) for (let k = 0; k < 16; k++) { const d = Math.abs(e[k] - was[k]); if (d > (k > 11 ? 0.12 : 0.012)) { moved = true; break; } }
    if (!moved) return;
    this.stale = false;
    this.lens = lens;
    this.seen.copy(camera.matrixWorld);
    // (seen in the frame of the plants, which a headset shows small and somewhere in the room)
    this.group.updateWorldMatrix(true, false);
    const eye = this.group.worldToLocal(this.eye.value.setFromMatrixPosition(camera.matrixWorld));
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld));
    const planes = this.frustum.planes.slice(0, 5).map((p) => [p.normal.x, p.normal.y, p.normal.z, p.constant]), reach = this.reach * lens, last = tier.light * 1.8 * reach * (1 + LINGER);
    for (const k of this.made) if (k) for (const l of k.levels) l.n = 0;
    const lo = { trees: Infinity, herbs: Infinity }, hi = { trees: -1, herbs: -1 };
    let tris = 0;
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i], k = this.made[p.kind], s = this.slots[i];
      if (!k || s < 0) continue;
      const y = this.heights[i], v = k.tall * p.size, dx = p.x - eye.x, dy = y + v * 0.4 - eye.y, dz = p.z - eye.z, d = off || Math.sqrt(dx * dx + dy * dy + dz * dz), q = d / v, picture = k.levels.length, had = shown[i];
      let from = 0, to = 255, own = false, now_ = picture;
      if (q < last || had >= 0) {
        const r = v * 0.62, my = y + v * 0.5;
        let inside = true;
        for (const [a, b, c, w] of planes) if (a * p.x + b * my + c * p.z + w < -r) { inside = false; break; }
        if (inside) {
          for (now_ = 0; now_ < picture; now_++) if (q < k.levels[now_].to * reach * (had >= 0 && had <= now_ ? 1 + LINGER : 1 - LINGER)) break;
          // (one that has just come into view is drawn right at once)
          if (had >= 0 && had !== now_) changing.set(i, { from: had, since: now });
          shown[i] = now_;
          const c = changing.get(i), share = c ? (now - c.since) / CHANGE : 1;
          if (c && share >= 1) changing.delete(i);
          const cut = share < 1 ? Math.round(255 * Math.max(0, share)) : 255, one = (l: number, a: number, b: number) => {
            if (a >= b) return;
            if (l >= picture) { from = a; to = b; return; }
            const level = k.levels[l];
            this.put(k, level, i, a, b); tris += level.tris;
            if (level.casts && b - a > 127) own = true;
          };
          if (now_ < picture || cut < 255) from = to = 0;
          one(now_, 0, cut);
          if (c && cut < 255) one(c.from, cut, 255);
        } else { shown[i] = -1; changing.delete(i); }
      }
      if (now_ === picture && to === 255 && !from) to = Math.round(255 * smoothstep(TINY, TINY * 1.3, 1 / q));
      const keep = k.sheet.keep.array as Uint8Array, a = s * 4;
      if (keep[a] !== from || keep[a + 1] !== to || (keep[a + 3] === 0) !== own) { keep[a] = from; keep[a + 1] = to; keep[a + 3] = own ? 0 : 255; const w = k.sheet === sheets.trees ? 'trees' : 'herbs'; if (s < lo[w]) lo[w] = s; if (s > hi[w]) hi[w] = s; }
    }
    for (const w of ['trees', 'herbs'] as const) if (hi[w] >= 0) { const a = sheets[w].keep; a.clearUpdateRanges(); a.addUpdateRange(lo[w] * 4, (hi[w] - lo[w] + 1) * 4); a.needsUpdate = true; }
    for (const k of this.made) if (k) for (const l of k.levels) {
      for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; }
      if (l.n) for (const a of [l.matrix!, l.keep!]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * a.itemSize); a.needsUpdate = true; }
    }
    this.drawn = tris;
    // keep to what the device can draw: reach less far in a dense wood, further again in the open
    if (tris > tier.budget) { this.reach *= Math.max(0.7, Math.pow(tier.budget / tris, 0.4)); this.stale = true; }
    else if (this.reach < 1 && tris < tier.budget * 0.7) { this.reach = Math.min(1, this.reach * 1.05); this.stale = true; }
  }

  private put(k: Kind, l: Level, i: number, lo: number, hi: number) {
    if (l.n >= l.room) this.widen(k, l);
    const p = this.plants[i], a = l.matrix!.array as Float32Array, b = l.keep!.array as Uint8Array, o = l.n * 16, s = p.size, c = Math.cos(p.turn) * s, n = Math.sin(p.turn) * s, gx = this.slopes[i * 2], gz = this.slopes[i * 2 + 1];
    a[o] = c; a[o + 1] = gx * c - gz * n; a[o + 2] = -n; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = n; a[o + 9] = gx * n + gz * c; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = p.x; a[o + 13] = this.heights[i]; a[o + 14] = p.z; a[o + 15] = 1;
    const q = l.n * 4;
    b[q] = lo; b[q + 1] = hi; b[q + 2] = Math.round(p.tone * 255); b[q + 3] = 0;
    l.n++;
  }
  private widen(k: Kind, l: Level) {
    const room = Math.max(24, l.room * 2), matrix = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16), keep = new THREE.InstancedBufferAttribute(new Uint8Array(room * 4), 4, true);
    if (l.matrix) { (matrix.array as Float32Array).set(l.matrix.array as Float32Array); (keep.array as Uint8Array).set(l.keep!.array as Uint8Array); }
    for (const a of [matrix, keep]) a.setUsage(THREE.DynamicDrawUsage);
    for (const m of l.meshes) { this.group.remove(m); m.dispose(); }
    l.meshes = l.parts.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setIndex(p.geometry.index);
      for (const [a, v] of Object.entries(p.geometry.attributes)) g.setAttribute(a, v);
      g.userData = p.geometry.userData;
      g.setAttribute('aKeep', keep);
      const m = new THREE.InstancedMesh(g, this.material(p, k), room);
      m.castShadow = l.casts;
      m.instanceMatrix = matrix;
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.raycast = () => {};
      this.group.add(m);
      return m;
    });
    l.room = room; l.matrix = matrix; l.keep = keep;
  }

  /** a material of the model, made to sway, to fade between levels and to vary from plant to plant */
  private material({ material: of, crown: c, cards }: Part, k: Kind): THREE.Material {
    const key = `${of.uuid}|${!!c}|${!!cards}|${k.extent.y1.toFixed(2)}|${k.sway}|${!!k.def.bleaches}|${k.lies}`, had = this.materials.get(key);
    if (had) return had;
    const m = cloneMaterial(of), own = patchOf(of), ownKey = own ? own.customProgramCacheKey.call(of) : '', sway = { value: new THREE.Vector2(1 / Math.max(0.3, k.extent.y1), k.sway < 0 ? k.sway : k.sway * Math.min(1.2, k.extent.y1 * 0.06 + 0.15)) };
    const leaves = of.name === 'plant', crown = c && { value: new THREE.Vector4(c.y, c.r, c.h, c.dense) }, texels = cards ? cards.height : 1;
    m.userData = {};
    if (cards) m.alphaToCoverage = this.smooth;
    m.onBeforeCompile = (sh, r) => {
      own?.onBeforeCompile.call(of, sh, r);
      sh.uniforms.uWindTime = WIND.uTime; sh.uniforms.uWind = WIND.uWind; sh.uniforms.uSurge = SEA.uSurge; sh.uniforms.uBleach = SEA.uBleach; sh.uniforms.uPlantSway = sway; sh.uniforms.uMelt = this.melt;
      if (crown) sh.uniforms.uCrown = crown;
      if (leaves || crown) sh.uniforms.uSunAt = AIR.weSunDir;
      if (cards) sh.uniforms.uCards = { value: cards.texture };
      const head = `${this.smooth ? '#define IP_SMOOTH\n' : ''}${leaves ? '#define HAS_LEAVES\n' : ''}${crown ? '#define IN_CROWN\n' : ''}${cards ? '#define ON_CARDS\n' : ''}`;
      sh.vertexShader = head + sh.vertexShader.replace('#include <common>', `#include <common>\n${SWAY_PARS}`).replace('#include <begin_vertex>', SWAY).replace('#include <defaultnormal_vertex>', k.lies ? ALONG : '#include <defaultnormal_vertex>')
        // (the light model lies where its plant's picture throws its shadow: it asks for the light in front of the crown)
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP) && defined(IN_CROWN)\nworldPosition.xyz += uSunAt * length(instanceMatrix[1].xyz) * max(uCrown.y, uCrown.z) * 1.25;\n#endif');
      sh.fragmentShader = head + sh.fragmentShader.replace('#include <common>', `#include <common>\n#define TEXELS ${texels.toFixed(1)}\n${CARD_PARS}`).replace('#include <map_fragment>', `#include <map_fragment>\n${CARD}`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${CARD_NORMAL}`);
      if (k.def.bleaches) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (uBleach > 0.0) diffuseColor.rgb = weBleached(diffuseColor.rgb, vKeep.z);');
      if (leaves) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THIN_SHADE);
    };
    m.customProgramCacheKey = () => `planted|${ownKey}|${leaves}|${!!crown}|${cards ? texels : 0}|${this.smooth}|${!!k.def.bleaches}|${k.lies}`;
    weathered(m, 'solid');
    this.materials.set(key, m);
    return m;
  }

  private drop(keep = false) {
    this.run++;
    for (const k of this.made) if (k) for (const l of k.levels) { for (const m of l.meshes) { this.group.remove(m); m.geometry.dispose(); m.dispose(); } for (const p of l.parts) { p.geometry.dispose(); p.material.dispose(); p.cards?.dispose(); } }
    this.made = [];
    for (const m of this.materials.values()) m.dispose();
    this.materials.clear();
    if (this.sheets) for (const s of [this.sheets.trees, this.sheets.herbs]) { this.group.remove(s.mesh); s.dispose(); }
    this.sheets = null;
    if (!keep) this.plants.length = 0;
    this.stonesMoved();
    this.stale = true;
  }
  /** takes everything out (the land stays) */
  clear() { this.drop(); this.kinds = []; this.reach = 1; this.drawn = 0; }
  dispose() { this.clear(); this.ground = null; this.group.removeFromParent(); }
}

/** the meshes of a model as one geometry for each material, standing where the model stands */
function partsOf(root: THREE.Object3D): Part[] {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map<string, { material: THREE.Material; list: THREE.BufferGeometry[] }>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material, g = m.geometry.clone(), put = (g: THREE.BufferGeometry, at: THREE.Matrix4) => {
      g.applyMatrix4(at);
      // (a mirrored part would show its back)
      if (at.determinant() < 0) { const n = g.index ?? new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1); for (let t = 0; t < n.count; t += 3) { const a = n.getX(t); n.setX(t, n.getX(t + 1)); n.setX(t + 1, a); } g.setIndex(n); }
      for (const a of Object.keys(g.morphAttributes)) delete (g.morphAttributes as Record<string, unknown>)[a];
      const key = `${mat.uuid}|${Object.keys(g.attributes).sort().map((a) => a + g.attributes[a].itemSize).join()}|${!!g.index}`, had = by.get(key);
      if (had) had.list.push(g); else by.set(key, { material: mat, list: [g] });
    }, at = inv.clone().multiply(m.matrixWorld), inst = m as THREE.InstancedMesh;
    if (inst.isInstancedMesh) { const each = new THREE.Matrix4(); for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, each); put(m.geometry.clone(), at.clone().multiply(each)); } g.dispose(); } else put(g, at);
  });
  return [...by.values()].map(({ material, list }) => { const one = list.length > 1 ? mergeGeometries(list, false) : list[0]; one.userData = { ...list[0].userData }; joinWorn(one, list); return { geometry: one, material }; });
}

function extentOf(parts: Part[]): Extent {
  let r = 0, y0 = Infinity, y1 = -Infinity;
  for (const { geometry: { attributes: { position: p } } } of parts) for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); r = Math.max(r, x * x + z * z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { r: Math.sqrt(r) || 0.1, y0: Number.isFinite(y0) ? clamp(y0, -2, 50) : 0, y1: Number.isFinite(y1) ? y1 : 1 };
}
