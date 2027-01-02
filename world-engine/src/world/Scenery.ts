import * as THREE from 'three';
import { AIR, MANY_LEVELS, WEATHER_NOW, useAir } from '../core/air.ts';
import { BEHIND } from '../core/behind.ts';
import type { BaseDoc, EnvDoc, Quality, TerrainDoc, Weather } from '../core/types.ts';
import { clamp, disposeObject, smoothstep } from '../core/util.ts';
import { SEA, applyBleach, applySurge } from '../core/sea.ts';
import { WIND, applyWind } from '../core/wind.ts';
import { Frame, type BackdropSetup } from '../backdrop/Frame.ts';
import { BACKDROPS, resolveBackdrop } from '../backdrop/backdrops.ts';
import { mixHex } from '../backdrop/backdropPainter.ts';
import { GrassField } from '../cover/GrassField.ts';
import { Groundcover } from '../cover/Groundcover.ts';
import { Planting, type Covered, type PlantHit } from '../cover/Planting.ts';
import { GROUND_TYPES, groundColours, seasonGround } from '../land/ground.ts';
import { probeHeights, sampleGrid, type HeightGrid } from '../land/HeightProbe.ts';
import { Terrain } from '../land/Terrain.ts';
import { conditionsFrom, conditionsOf, ease, FULL_WIND, type Conditions } from '../sky/conditions.ts';
import { Day, kindOf, type Report } from '../sky/forecast.ts';
import { Shelter } from '../sky/Shelter.ts';
import { SkyDome, skyAt, type SkyState } from '../sky/Sky.ts';
import { weatherModel, type Surface } from '../sky/surface.ts';
import { WeatherFX } from '../sky/Weather.ts';
import type { PlantsDoc } from '../region/types.ts';
import { lookOf, plainly, waterFor } from '../water/looks.ts';
import { landBasin, modelBasin, type Basin } from '../water/basin.ts';
import { RealWater } from '../water/RealWater.ts';
import { W } from '../water/field.ts';
import { Water } from '../water/Water.ts';
import { getDef } from '../assets/catalog.ts';
import { buildModel, type BuiltModel } from '../assets/builder.ts';
import { LOOK } from '../materials/dress.mjs';
import { setPhotoDetail } from '../materials/photos.mjs';
import type { AssetDef } from '../assets/types.ts';
import { Drift, type Outlet } from './Drift.ts';
import { asLight, Stage } from './Stage.ts';

/** the space a world fills */
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number }
/** a habitat that is one model (a pond tile, a beach) instead of land that can be shaped */
export interface TileBase { def: AssetDef; model: BuiltModel; root: THREE.Group }

export interface SceneryOptions {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  quality: Quality;
  /** draw no sky, box or lights of its own: the host lights the scene (the weather's air still reaches everything) */
  bare?: boolean;
  /** the host draws each frame with render(): the water can then be a body that light passes through, where the graphics card allows */
  staged?: boolean;
}

/** water in a habitat tile, by the name of its mesh or material */
const isWater = (m: THREE.Mesh) => /water|sea|surface/i.test(((m.material as THREE.Material)?.name ?? '') + ' ' + m.name);
const isSolid = (m: THREE.Mesh) => !isWater(m) && !(m.material as THREE.Material).transparent && !/sway|glass|foam|glow/i.test((m.material as THREE.Material).name ?? '');
const ROOM = '#d8cfc2', GREY = new THREE.Color('#c8ccd0'), DEEP = new THREE.Color('#2a7f9e'), BELOW = new THREE.Color('#a9bccb');
const tmpA = new THREE.Color(), tmpB = new THREE.Color();

/**
 * Everything of a world but the things placed in it: the land or habitat tile, its water, the sky, the sun and the
 * weather, the grass, and the box around it. An app gives it a renderer, a scene and an environment; it keeps them all
 * in step and answers what the ground and the water are like anywhere.
 */
export class Scenery {
  readonly renderer: THREE.WebGLRenderer;
  /** where it is drawn (enter) */
  scene: THREE.Scene;
  /** the eye the world is dressed for and drawn through; an app with several cameras sets it before update() */
  camera: THREE.PerspectiveCamera;
  quality: Quality;
  /** all that the world adds to the scene: a host hides it, or moves it into a frame of its own, in one go */
  readonly root = new THREE.Group();
  /** the land, the water and whatever the host places */
  group = new THREE.Group();
  env!: EnvDoc;
  terrain?: Terrain;
  water?: Water;
  tile?: TileBase;
  frame: Frame;
  sky = new SkyDome();
  /** the grass of a small world, and that of a large one, which follows the eye */
  cover = new Groundcover();
  field: GrassField;
  /** the woods and meadows of a large world, plant by plant */
  plants: Planting;
  weather: WeatherFX;
  shelter: Shelter;
  /** spray, mist, smoke, and what else is adrift */
  private drift: Drift;
  sun = new THREE.DirectionalLight('#fff4e0', 2.6);
  hemi = new THREE.HemisphereLight('#bcd8f0', '#5a4a36', 0.9);
  fill = new THREE.DirectionalLight('#c9dcff', 0.35);
  skyState: SkyState = skyAt(10.5);
  /** the weather now, on its way to the weather wanted */
  now: Conditions = conditionsOf({ weather: 'clear', wind: 0.35, season: 'summer' });
  /** the forecast's reading for this moment, while a forecast drives the weather */
  report: Report | null = null;
  seaLevel: number | null = null;
  bounds: Bounds = { minX: -20, maxX: 20, minZ: -14, maxZ: 14, bottom: -3, top: 14 };
  title = '';
  subtitle = '';
  /** the habitat this is: it has its own kind of water, and fireflies or none */
  set habitat(id: string) { this.kindOfWater = waterFor(id); this.fireflies = !!getDef('wild/firefly')?.biomes.includes(id); }
  private kindOfWater = waterFor('');
  private fireflies = false;
  /** someone walks inside the world: the sky shows and the haze closes in */
  walking = false;
  /** land is streamed all round the eye, seen this far (m): the box, its walls and its table are gone */
  get around() { return this.streamed; }
  set around(v: { reach: number } | null) { const was = !!this.streamed; this.streamed = v; if (was !== !!v && this.terrain) this.fillWater(); }
  private streamed: { reach: number } | null = null;
  /** the point the camera looks at, for the depth of the haze */
  target = new THREE.Vector3();
  /** people who ask for less motion get gentler lightning */
  set calm(v: boolean) { this.weather.calm = v; }

  /** set by the host: what stands in the world (for its shelter), what of that parts the water it stands in, which spots grass can't grow on, and which nothing planted has room on */
  solids: () => THREE.Object3D[] = () => [];
  standing: () => THREE.Object3D[] = () => this.solids();
  covers: () => (x: number, z: number) => boolean = () => () => false;
  taken: () => Covered = () => this.covers();
  /** … and where smoke comes out of it */
  outlets: () => Outlet[] = () => [];
  onNight?: (lamps: number) => void;
  onThunder?: (distance: number) => void;
  /** a forecast brought another kind of weather */
  onWeather?: (kind: Weather) => void;
  /** how far the planting is (0..1), while a world with many plants opens */
  onPlanting?: (share: number) => void;

  private bare: boolean;
  private staged: boolean;
  private stage: Stage | null = null;
  /** the water as a body, where it can be drawn */
  private real: RealWater | null = null;
  /** something that stands in the water moved: its bed is due to be looked at again */
  private bedDue = 0;
  private groundGrid: HeightGrid | null = null;
  private waterGrid: HeightGrid | null = null;
  /** the colour of the room that a boxed world stands in */
  private wall: THREE.Color | null = null;
  private lightDir = new THREE.Vector3(0, 1, 0);
  private day: Day | null = null;
  private dayKey = '';
  private snap = true;
  private changing = true;
  private coverTimer: ReturnType<typeof setTimeout> | 0 = 0;
  private applied = 0;
  private time = 0;
  private snowyCover = false;
  private eye = new THREE.Vector3();
  private ahead = new THREE.Vector3();
  private pixels = new THREE.Vector2();
  private inside = new THREE.Vector4();
  private lawn = new THREE.Vector3();

  constructor(o: SceneryOptions) {
    this.renderer = o.renderer; this.scene = o.scene; this.camera = o.camera; this.quality = o.quality; this.bare = !!o.bare; this.staged = !!o.staged;
    this.grade = this.staged && o.quality !== 'low' && RealWater.runs(o.renderer) ? o.quality : null;
    useAir({});
    this.group.name = 'world';
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(o.quality === 'high' ? 2048 : o.quality === 'medium' ? 1536 : 1024);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.fill.position.set(-30, 20, 40);
    this.frame = new Frame(o.quality !== 'low');
    this.weather = new WeatherFX(o.quality);
    this.weather.onThunder = (d) => this.onThunder?.(d);
    this.shelter = new Shelter(o.quality === 'low' ? 512 : 1024);
    this.field = new GrassField(o.quality);
    this.plants = new Planting(o.renderer, o.quality);
    this.drift = new Drift(o.quality);
    this.group.add(this.drift.falls.mesh);
    this.root.name = 'scenery';
    this.root.add(this.group, this.cover.group, this.field.group, this.plants.group, this.weather.group, this.drift.group);
    if (!this.bare) this.root.add(this.sun, this.sun.target, this.hemi, this.fill, this.frame.group, this.sky.mesh);
    this.scene.add(this.root);
    o.renderer.domElement.addEventListener?.('webglcontextrestored', this.again);
  }
  /**
   * The graphics card was taken from the page and has come back empty, as happens to one that waits in the background.
   * three.js sends its models and pictures again; what is drawn once and kept there (the maps of the water, the pictures of
   * far plants, what lies in the lee of the rain) is drawn again here, and the materials see to themselves (photos.mjs).
   */
  private readonly again = () => {
    if (!this.env) return;
    this.dropWater(); this.fillWater(); this.apply();
    this.shelter.touch();
    void this.plants.again();
  };

  /* ================= building the world ================= */
  /** builds the land (or habitat tile) and everything around it */
  async load(base: BaseDoc, env: EnvDoc) {
    this.clear();
    this.env = env;
    this.wear();
    seasonGround(env.season);
    if (base.kind === 'terrain') this.setTerrain(Terrain.fromDoc(base.terrain));
    else {
      const def = getDef(base.asset);
      if (!def) throw new Error(`Unknown habitat ${base.asset}`);
      const root = new THREE.Group();
      root.name = 'habitat';
      this.group.add(root);
      this.tile = { def, root, model: null as unknown as BuiltModel };
      await this.setTile(base.params);
      const box = new THREE.Box3().setFromObject(root);
      this.seaLevel = 0;
      this.bounds = { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, bottom: box.min.y, top: box.max.y + 10 };
    }
    this.settle();
    this.buildFrame();
    this.apply();
    // the painting is made in a worker: give it a moment, so the diorama doesn't open on a bare wall
    await Promise.race([this.frame.ready, new Promise((r) => setTimeout(r, 2500))]);
    this.rebuildCover(true);
    if (base.kind === 'terrain' && base.plants && this.terrain) await this.plants.load(base.plants, this.terrain, env.season, (share) => this.onPlanting?.(share));
  }

  /** puts the photographs on, or takes them off (what is built in another way for them is the host's to build again: see inPhotographs) */
  private wear() { LOOK.value = AIR.weMirror.value = this.env.look === 'real' ? 1 : 0; setPhotoDetail(this.quality, this.renderer); }

  /** (re)builds a habitat tile with new settings */
  async setTile(params: Record<string, unknown>) {
    const t = this.tile;
    if (!t) return;
    const model = await buildModel(t.def, params, this.quality, true);
    if (t.model) { t.root.remove(t.model.object); disposeObject(t.model.object); }
    t.model = model;
    t.root.add(model.object);
    t.root.updateMatrixWorld(true);
    this.groundGrid = probeHeights(this.renderer, t.root, isSolid, 256);
    this.waterGrid = probeHeights(this.renderer, t.root, isWater, 128);
    this.tileWater = this.groundGrid && this.waterGrid && modelBasin(this.groundGrid, this.waterGrid);
    this.adopt(model.object);
    this.fillWater();
    model.setNight?.(this.skyState.night);
    this.shelter.touch();
  }

  /** swaps in a land (its bounds, water and level follow) */
  setTerrain(t: Terrain) {
    this.dropTerrain();
    this.terrain = t;
    this.group.add(t.group);
    this.water = new Water(t);
    this.group.add(this.water.mesh);
    this.seaLevel = t.waterLevel;
    this.fillWater();
    this.drift.land(t);
    if (this.plants.count) this.plants.regroup(t); else this.plants.on(t, this.env?.season ?? 'summer');
    this.bounds = { minX: -t.width / 2, maxX: t.width / 2, minZ: -t.depth / 2, maxZ: t.depth / 2, bottom: t.bottomY, top: t.maxHeight() + 12 };
    this.shelter.touch();
  }
  /** gives the land the shape, the ground and the water that a document says; a land of another make comes back, to be set in its place */
  reshape(doc: TerrainDoc): Terrain | null {
    const t = Terrain.fromDoc(doc), own = this.terrain;
    if (!own || t.nx !== own.nx || t.nz !== own.nz || t.width !== own.width || t.depth !== own.depth || t.strata !== own.strata || t.seed !== own.seed) return t;
    own.copy(t);
    this.setWaterLevel(t.waterLevel);
    t.dispose();
    return null;
  }
  /** plants the land as a document says (null: nothing is planted), unless that is how it is */
  async replant(doc: PlantsDoc | null) {
    const { plants } = this, now = plants.count ? plants.toDoc() : null;
    if (doc?.data === now?.data && JSON.stringify(doc?.kinds) === JSON.stringify(now?.kinds)) return;
    if (doc) await plants.restore(doc); else plants.clear();
  }
  /** the land as the water sees it (null: it holds none) */
  private basin(): Basin | null { return this.terrain ? landBasin(this.terrain) : this.tileWater; }
  private tileWater: Basin | null = null;
  /** how finely the water is drawn (null: only its surface) */
  private grade: Quality | null = null;
  /** lays the water into the land, as a body where that can be drawn */
  private fillWater() {
    const b = this.grade ? this.basin() : null;
    if (b && !this.real) {
      this.stage = new Stage(this.renderer, this.grade!, this.sky);
      this.real = new RealWater(this.renderer, this.grade!, this.look);
      this.group.add(this.real.sheet.group);
    }
    if (!this.real) { this.water?.sync(); return; }
    this.real.around = !!this.around;
    if (b) { this.real.set(this.waterDials); this.real.fill(b, this.inWater()); } else this.real.empty();
    this.showWater();
  }
  /** what the water finds in its way: the things that stand in it, and the rocks among the plants */
  private inWater() { return this.large ? this.standing() : [...this.standing(), ...this.plants.stones()]; }
  private stonesSeen = 0;
  private dropWater() {
    if (this.real) { this.group.remove(this.real.sheet.group); this.real.dispose(); this.stage!.dispose(); this.real = this.stage = null; AIR.weBody.value = 0; }
  }
  setQuality(q: Quality) {
    this.quality = q;
    setPhotoDetail(q, this.renderer);
    this.grade = this.staged && q !== 'low' && RealWater.runs(this.renderer) ? q : null;
    this.dropWater();
    if (this.env) { this.fillWater(); this.showWater(); this.apply(); }
  }
  /** pictures come too slowly: draws the water more simply, one step at a time (false: it is as simple as it gets) */
  easeOff() {
    if (!this.deepWater) return false;
    this.grade = this.grade === 'high' ? 'medium' : null;
    this.dropWater();
    this.fillWater(); this.showWater(); this.apply();
    return true;
  }
  private get look() { return lookOf(this.env?.water, this.kindOfWater); }
  private get waterDials() { const e = this.env, { waves = 1 } = e; return { look: this.look, clarity: e.clarity, waves: this.atWork ? Math.min(waves, 0.12) : waves, flow: e.flow, see: this.see }; }
  /** somebody is shaping the bed: the water grows clear and calm, so that they see what they do */
  atWork = false;
  private see = 0;
  /** the water is a body in this world, and drawn as one now */
  get deepWater() { return !!this.real && this.flat < 1 && AIR.weBody.value > 0; }
  /** above 0 while the world is drawn by other means than render() (a headset): its water is then a plain surface */
  private flat = 0;
  set plainWater(on: boolean) { this.flat = on ? 1 : 0; this.showWater(); this.apply(); }
  private showWater() {
    const b = this.real && !this.flat && this.basin();
    if (this.real) { this.real.sheet.group.visible = !!b; if (b) this.real.air(); else AIR.weBody.value = 0; }
    if (this.water && b) this.water.mesh.visible = false; else this.water?.sync();
    if (this.terrain) this.terrain.waterPanes = !b;
    // (a habitat that is one model brings its own water, foam and light on the bed: they are for where this is not drawn)
    this.tile?.model?.object.traverse((o) => { if ((o as THREE.Mesh).isMesh && /^water/.test(((o as THREE.Mesh).material as THREE.Material).name ?? '')) o.visible = !b; });
  }

  private dropTerrain() {
    if (this.terrain) { this.group.remove(this.terrain.group); this.terrain.dispose(); this.terrain = undefined; }
    if (this.water) { this.group.remove(this.water.mesh); this.water.dispose(); this.water = undefined; }
    this.real?.empty();
    this.drift.land(null);
  }

  clear() {
    clearTimeout(this.coverTimer);
    this.dropTerrain();
    if (this.tile) { this.group.remove(this.tile.root); disposeObject(this.tile.root); this.tile = undefined; }
    this.groundGrid = this.waterGrid = this.tileWater = null;
    this.real?.empty();
    this.cover.clear();
    this.field.clear();
    this.plants.clear(); this.plants.on(null, 'summer');
    this.frame.clear();
    this.shelter.clear();
    this.day = null; this.dayKey = ''; this.report = null;
    this.snap = true;
  }

  /** lets the wind and the weather at a model; `sway` is how much of the wind a plant takes, or `under` water of the swell; `bleaches`: a coral, which heat turns white */
  adopt(object: THREE.Object3D, kind: Surface = 'solid', { sway, bleaches }: { sway?: { height: number; strength: number; under?: boolean }; bleaches?: boolean } = {}) {
    if (sway || bleaches) { const own = Math.random(); object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (sway && !(m as THREE.SkinnedMesh).isSkinnedMesh) (sway.under ? applySurge : applyWind)(mat, sway.height, sway.strength);
        if (bleaches) applyBleach(mat, false, own);
      }
    }); }
    weatherModel(object, kind);
    this.moved();
  }
  /** something that stands in the world was set down, moved or taken away */
  moved() { this.shelter.touch(); this.bedDue = this.time + 0.25; }

  /* ================= what the world is like at a point ================= */
  groundAt(x: number, z: number): number {
    if (this.terrain) return this.terrain.heightAt(x, z);
    // (off the edge of a tile there is nothing to stand on)
    return this.groundGrid ? sampleGrid(this.groundGrid, x, z) ?? (this.seaLevel ?? 0) - 3 : 0;
  }
  /** the water's surface over a point (null on dry land) */
  waterAt(x: number, z: number): number | null {
    if (this.terrain) { const wl = this.terrain.levelAt(x, z); return wl !== null && this.terrain.heightAt(x, z) < wl ? wl : null; }
    const ground = this.groundAt(x, z), w = this.waterGrid && sampleGrid(this.waterGrid, x, z);
    if (w !== null && w > ground) return w;
    return this.seaLevel !== null && ground < this.seaLevel ? this.seaLevel : null;
  }

  /** where a ray meets the ground, or, beside a habitat tile's own, the level that the world lies at */
  groundUnder(ray: THREE.Raycaster): THREE.Vector3 | null {
    const land = this.terrain?.surface, of = land ?? this.tile?.root, hit = of && ray.intersectObject(of, true).find((h) => land || ((h.object as THREE.Mesh).isMesh && !isWater(h.object as THREE.Mesh)));
    if (hit) return hit.point.clone();
    const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.seaLevel ?? 0)), new THREE.Vector3()), b = this.bounds;
    return p && p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ ? p.setY(this.groundAt(p.x, p.z)) : null;
  }
  /** something planted that a ray meets in front of the land, nearer than `most` */
  plantUnder(ray: THREE.Raycaster, most = Infinity): PlantHit | null {
    if (!this.plants.count || !this.terrain) return null;
    const land = ray.intersectObject(this.terrain.surface, true)[0];
    return this.plants.pick(ray.ray, Math.min(most, land ? land.distance + 0.4 : Infinity));
  }

  /* ================= the frame around it ================= */
  get underwater() { return !!BACKDROPS[this.env.backdrop]?.underwater; }
  /** the sea round the world has a surface, with the sky above it */
  private get surface() { return this.terrain ? (this.terrain.hasWater ? this.terrain.waterLevel : null) : this.seaLevel; }
  /** nothing but water all round: the scenery is under the sea and shows no surface, or the eye is below one that is only drawn from above */
  private get immersed() { const y = this.surface; return this.underwater && (y === null || (!this.deepWater && this.eye.y < y - 0.1)); }
  /** the sky can be seen from here */
  get openSky() { return this.bare || this.env.frame === 'island' || this.env.frame === 'open' || this.walking || !!this.around; }

  buildFrame() {
    if (this.bare) return;
    const { env, bounds: b, terrain: t } = this;
    let groundY = 0, backY = 1;
    if (t) {
      let s = 0, n = 0, bs = 0;
      for (let i = 0; i < t.nx; i += 4) { s += t.h(i, Math.floor(t.nz / 2)); bs += t.h(i, 0); n++; }
      groundY = s / n; backY = Math.max(bs / n, groundY);
    }
    this.frame.setSurface(this.surface);
    this.frame.build(env.frame, this.backdropSetup(), { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, bottomY: b.bottom, topY: b.top, groundY, backGroundY: backY }, this.title, this.subtitle);
    const far = !!this.around, room = (env.frame === 'shoebox' || env.frame === 'museum') && !far;
    this.sky.mesh.visible = this.openSky;
    this.scene.background = this.wall = room ? new THREE.Color(ROOM) : null;
    // out in the streamed land there is no box: just land and sky
    this.frame.group.visible = !far;
    t?.inOpenLand(far);
    this.shadeWidth(true);
  }
  /** the larger side of the world */
  private get span() { const b = this.bounds; return Math.max(b.maxX - b.minX, b.maxZ - b.minZ); }
  /** too large to dress all of it at once: its grass and its shadows follow the eye */
  get large() { return this.span > 130; }
  /** half the width of the ground that gets shadows when it is seen from nearby */
  private get shadowReach() { return this.quality === 'low' ? 60 : 90; }
  private get shadowsFollow() { return !!this.around || this.span * 0.75 + 4 > this.shadowReach; }
  /** the ground the shadow camera covers: the whole box, the land around the walker, or, in a large world, as much as is
   *  seen from where the eye is, so that shadows are sharp close by and reach far from high up */
  private shadeWidth(now = false) {
    const sc = this.sun.shadow.camera, whole = this.span * 0.75 + 4;
    let half = this.around ? 46 : whole;
    if (!this.around && whole > this.shadowReach) {
      const want = clamp(this.walking ? 70 : this.camera.position.distanceTo(this.target) * 1.15, this.quality === 'low' ? 40 : 50, whole), step = 1.5;
      // (in steps, so that the shadows don't swim as the eye draws nearer)
      half = Math.min(whole, 50 * Math.pow(step, Math.ceil(Math.log(want / 50) / Math.log(step) - 0.05)));
      if (!now && half < sc.right && want > half * 0.8) half = sc.right;
    }
    if (!now && Math.abs(half - sc.right) < 0.5) return;
    const texel = (2 * half) / this.sun.shadow.mapSize.x;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = Math.max(400, this.sunFar(half) * 2.3);
    this.sun.shadow.bias = -0.16 / sc.far;
    // (the soft edge of a shadow reaches two texels: with a margin of less than this a flat yard shades itself in stripes when the sun is low)
    this.sun.shadow.normalBias = Math.max(0.03, texel * 1.5);
    sc.updateProjectionMatrix();
  }
  /** how far off the sun stands, so that all the land it shades lies in front of it */
  private sunFar(half: number) { return this.shadowsFollow && !this.around ? Math.max(160, half * 1.5) : 80; }

  /** what the painted backdrop shows: the preset and its choices, the season, and the land in front of it */
  backdropSetup(): BackdropSetup {
    const { env, terrain: t } = this;
    let ground: string | undefined;
    if (t) {
      // the ground types along the back edge of the land, averaged, so the painted ground carries it on
      const n: Record<number, number> = {};
      for (let j = 0; j < Math.min(3, t.nz); j++) for (let i = 0; i < t.nx; i += 2) { const k = t.paint[j * t.nx + i]; n[k] = (n[k] ?? 0) + 1; }
      let total = 0;
      for (const [k, c] of Object.entries(n)) {
        const g = GROUND_TYPES[Number(k)];
        if (!g) continue;
        const [col] = groundColours(g, env.season);
        ground = ground ? mixHex(ground, col, c / (total + c)) : col;
        total += c;
      }
    }
    return { resolved: resolveBackdrop(env.backdrop, env.backdropOpts), season: env.season, snow: this.wanted().cover, ground };
  }

  /* ================= the environment ================= */
  /** the conditions the environment asks for now: from its forecast, or its own weather setting */
  private wanted(): Conditions {
    const { env } = this;
    if (env.forecast) {
      const key = JSON.stringify(env.forecast);
      if (key !== this.dayKey) { this.day = new Day(env.forecast); this.dayKey = key; }
      this.report = this.day!.at(env.time);
      const c = conditionsFrom(this.report);
      if (env.season === 'winter') c.cover = Math.max(c.cover, 0.85);
      return c;
    }
    this.day = null; this.dayKey = ''; this.report = null;
    return conditionsOf(env);
  }
  /** goes over into another scene, with its background and its mist: a world can be made ready out of sight and brought in when all of it is there */
  enter(scene: THREE.Scene) {
    scene.add(this.root);
    scene.background = this.scene.background; scene.fog = this.scene.fog;
    this.scene = scene;
  }
  /** jump to the weather asked for, without the time it takes to gather, and to how the world looks from where the camera is now (another camera, a cut in a film) */
  settle() { this.snap = true; this.plants.settle(); }
  /** snow lies on the land */
  get snowy() { return this.env.season === 'winter' || this.wanted().cover > 0.3; }

  /** the environment changed: rebuild what the change touches */
  changed(prev: EnvDoc) {
    const e = this.env, was = (k: keyof EnvDoc) => JSON.stringify(prev[k]) !== JSON.stringify(e[k]);
    if (was('frame') || was('backdrop')) this.buildFrame();
    else if (was('backdropOpts') || was('season') || was('weather') || was('forecast')) this.frame.setBackdrop(this.backdropSetup());
    if (was('grass') || was('season') || this.snowy !== this.snowyCover) this.rebuildCover(true);
    if (was('look')) this.wear();
    if (was('season')) seasonGround(e.season);
    if (was('season') || was('look')) void this.plants.dress(e.season);
    if (this.real && (was('water') || was('waves') || was('clarity') || was('flow'))) { if (was('flow') || was('water')) this.fillWater(); else this.real.set(this.waterDials); }
    this.apply();
  }

  /** puts the hour, the sky and the weather onto the lights, the air and the materials */
  apply() {
    const { env, now } = this, bare = this.bare;
    const s = skyAt(env.time, this.skyState, env.forecast?.place);
    const night = s.night, under = this.immersed, gloom = BACKDROPS[env.backdrop]?.gloom ?? 0, flash = this.weather.flash, over = now.overcast;
    W.uSkyLit.value = (1 - gloom) ** 3;
    this.lightDir.copy(night > 0.5 ? s.moonDir : s.sunDir);
    const mist = tmpA.copy(under ? DEEP : s.horizon);
    if (under) mist.multiplyScalar(1 - night * 0.7); else mist.lerp(GREY, over * 0.6).multiplyScalar(1 - 0.35 * over * over);
    if (!bare) {
      this.placeSun();
      this.sun.color.copy(s.lightColor);
      this.sun.intensity = s.lightIntensity * (1 - over * 0.55 - 0.3 * now.deep * over) * (under ? 0.85 : 1) * (1 - (this.deepWater ? 0.12 : 0.45) * gloom) + flash * 6;
      this.hemi.color.copy(s.hemiSky);
      if (under) this.hemi.color.lerp(tmpB.set('#5fb2c8'), 0.6);
      // sunlit ground throws a fifth of its light back up: it is what brightens walls and undersides in the shade
      this.hemi.groundColor.copy(s.hemiGround).lerp(tmpB.set('#c9b08a'), under ? 0 : clamp(s.sunDir.y * 1.6, 0, 1) * (1 - over) * (1 - gloom));
      // snow on the ground lights everything from below
      this.hemi.groundColor.lerp(tmpB.copy(s.hemiSky), now.cover * 0.55);
      this.hemi.intensity = s.hemiIntensity * (1 + over * 0.3) * (1 - 0.35 * now.deep * over) * (under ? 1.55 : 1) * (1 - (this.deepWater ? 0.35 : 0.6) * gloom) + flash * 2;
      this.fill.intensity = 0.35 * (1 - night * 0.8);
      this.exposure = 1.05 + night * 0.25;
    }
    const rain = under || now.rain < 0.05 ? 0 : Math.min(1, 0.5 + 0.03 * now.rain) * smoothstep(0, 1, now.rain), snow = under ? 0 : Math.min(1, now.snow / 2);
    const haze = clamp(env.fog * 0.8 + now.fog * 0.73 + rain * 0.3 + snow * 0.25, 0, 0.95);
    if (!bare) {
      this.frame.applySky(s, over, { wind: clamp(now.wind / FULL_WIND, 0, 1), rain, snow, flash, mist: haze, mistColor: mist, deep: under ? 0 : now.deep, body: this.deepWater });
      this.sky.apply(s, over, this.time, tmpB.copy(s.horizon).lerp(BELOW, 0.4).multiplyScalar(1 - night * 0.7), { fog: now.fog, mist, deep: now.deep, cloud: now.cloud });
      const inside = this.walking || !!this.around;
      this.applyHaze(clamp(env.fog + now.fog * (inside ? 0.8 : 0.2) + (inside ? Math.min(0.42, now.snow * 0.08 + now.rain * 0.013) : 0) + (under ? (this.walking ? 0.45 : 0.12) : 0), 0, 1), mist);
      this.wall?.set(ROOM).multiplyScalar((1 - night * 0.6) * (1 - 0.18 * over));
    }
    this.applyAir(s, rain, mist, under);
    WIND.uWind.value = now.wind / FULL_WIND;
    this.onNight?.(this.lamps);
    this.tile?.model?.setNight?.(this.lamps);
  }

  /** how bright the picture is made, and how far an eye under water is used to the dimmer light there */
  private exposure = 1.05;
  private adapted = 1;
  /** … and what the host makes of that: 1 as the hour and the weather have it */
  brightness = 1;
  /** how brightly lamps burn: at night, and under a storm that turns day to dusk */
  get lamps() { return Math.max(this.skyState.night, smoothstep(0.82, 0.98, this.now.overcast) * 0.6); }

  /** distance haze: a touch when walking, thick in fog or under water */
  private applyHaze(amount: number, colour: THREE.Color) {
    const size = this.span, large = size > 160;
    if (amount <= 0.01 && !this.walking && !this.around && !large) { this.scene.fog = null; return; }
    let near = size * (0.6 - amount * 0.5), far = near + size * 2.6 * (1.15 - amount);
    // (over streamed land the haze hides where it ends)
    if (this.around) { near = this.around.reach * (0.3 - amount * 0.24); far = this.around.reach * (0.97 - amount * 0.5); }
    else if (!this.walking) {
      // seen from outside: the air between the eye and the land's edge is clear, however far off one stands
      const off = this.camera.position.distanceTo(this.target), from = off * (1 - amount * 0.55);
      near = large ? Math.max(from * 0.6 + size * 0.25 * (1 - amount), off - size * (0.27 + 0.66 * amount)) : Math.max(from, off - size * (0.06 + 0.6 * amount));
      far = near + size * (large ? 3.2 : 2.2) * (1.15 - amount);
    }
    if (!(this.scene.fog instanceof THREE.Fog)) this.scene.fog = new THREE.Fog(colour, near, far);
    const f = this.scene.fog as THREE.Fog;
    f.color.copy(colour); f.near = near; f.far = far;
  }

  /** the air every surface reads */
  private applyAir(s: SkyState, rain: number, mist: THREE.Color, under: boolean) {
    const { now, terrain: t, env } = this, a = AIR, low = this.quality === 'low';
    a.weSnow.value = under ? 0 : now.cover;
    a.weWet.value = under ? 0 : now.wet;
    // (no shadows of clouds inside a grey sky, and none to work out on small devices)
    a.weShade.value = under || low ? 0 : smoothstep(0.05, 0.3, now.cloud) * (1 - now.overcast) * s.sunUp;
    // fog lies low over the land, thickest in the small hours
    a.weMist.value = under ? 0 : (now.fog * 0.05 + env.fog * 0.02) * (this.walking || this.around ? 1 : 0.55);
    a.weMistH.value = 1.6 + (this.walking || this.around ? 3.4 : 1.4) * now.fog;
    a.weMistY.value = t ? t.waterLevel ?? t.minHeight() : 0;
    a.weMistCol.value.copy(mist);
    a.weMistSun.value.copy(s.sunColor).multiplyScalar(0.35 * s.sunUp * (1 - now.overcast));
    a.weSunDir.value.copy(this.lightDir);
    a.weSunCol.value.copy(s.night > 0.5 ? tmpB.set('#aebfe8') : s.sunColor).multiplyScalar(s.night > 0.5 ? 0.35 : 1);
    a.weSunVis.value = (s.night > 0.5 ? 0.6 : s.sunUp) * (1 - now.overcast);
    a.weHorizon.value.copy(s.horizon); a.weTop.value.copy(s.top);
    a.weOver.value.copy(s.horizon).lerp(GREY, 0.7).multiplyScalar((1 - s.night * 0.85) * (1 - 0.45 * now.deep * now.overcast));
    a.weOvercast.value = now.overcast; a.weNight.value = s.night; a.weRain.value = rain; a.weFlash.value = this.weather.flash;
    a.weAmb.value.copy(s.hemiSky).lerp(tmpB.set('#ffffff'), 0.5).multiplyScalar((0.16 + 0.78 * (1 - s.night)) * (1 - 0.3 * now.overcast));
    a.weCaustic.value = under || low ? 0 : (1 - now.overcast) * s.sunUp * 0.9;
    // (where no daylight comes down, the light is that of lamps at hand)
    a.weFilter.value = 1 - 0.95 * smoothstep(0, 0.7, BACKDROPS[env.backdrop]?.gloom ?? 0);
    const plain = plainly(this.look, t?.deepest ?? 0, this.span, env.clarity, this.see);
    if (!this.deepWater) { a.weAbsorb.value.set(...plain.absorb); a.weScatter.value.set(plain.colour); }
    t?.tintWater(plain, !under && (this.bare || env.frame === 'island' || env.frame === 'open'));
    if (this.water) this.water.material.uniforms.uLap.value = this.look.lap ?? 1;
    if (this.deepWater) this.real!.air();
    else if (t && t.hasWater && this.water?.mesh.visible) {
      a.weWaterY.value = t.levels ? MANY_LEVELS : t.waterLevel!;
      if (this.around) a.weWaterBox.value.set(-1e6, -1e6, 1e6, 1e6); else a.weWaterBox.value.set(-t.width / 2, -t.depth / 2, t.width / 2, t.depth / 2);
      a.weWaterMap.value = t.waterMap;
      a.weWaterFit.value.set((t.nx - 1) / (t.nx * t.width), (t.nz - 1) / (t.nz * t.depth), 0.5, 0.5);
    } else a.weWaterY.value = -1e4;
  }

  /** aims the sun (or moon) and its shadows at the world, or at the part of a large one that is looked at */
  placeSun() {
    const b = this.bounds, d = this.lightDir;
    let x = (b.minX + b.maxX) / 2, y = 0, z = (b.minZ + b.maxZ) / 2;
    if (this.shadowsFollow) {
      const at = this.around || this.walking ? this.camera.position : this.target, half = this.sun.shadow.camera.right;
      // move in whole texels of the shadow map, so shadow edges don't shimmer as the eye moves
      const texel = (2 * half) / this.sun.shadow.mapSize.x;
      x = Math.round(at.x / texel) * texel; z = Math.round(at.z / texel) * texel;
      y = this.groundAt(at.x, at.z);
    }
    const far = this.sunFar(this.sun.shadow.camera.right);
    this.sun.target.position.set(x, y, z);
    this.sun.position.set(x + d.x * far, y + d.y * far + 5, z + d.z * far);
  }

  /* ================= grass ================= */
  /** scatters the grass, flowers and pebbles again (soon, or now), and has the plants make room for what stands there */
  rebuildCover(now = false) {
    clearTimeout(this.coverTimer);
    if (!this.terrain) { this.cover.clear(); this.field.clear(); return; }
    const run = () => {
      const t = this.terrain;
      if (!t) return;
      this.plants.makeRoom(this.taken());
      const snowy = this.snowyCover = this.snowy;
      if (this.large) { this.cover.clear(); this.field.build(t, this.env.grass * (snowy ? 0.3 : 1), snowy ? 'winter' : this.env.season, this.covers()); return; }
      this.field.clear();
      this.cover.build(t, this.env.grass * (snowy ? 0.3 : 1), this.quality, snowy ? 'winter' : this.env.season, t.seed, this.covers());
    };
    if (now) run(); else this.coverTimer = setTimeout(run, 350);
  }

  /* ================= editing the land ================= */
  /** during a brush stroke: the water and the grass follow the ground under the brush */
  landMoved(x: number, z: number, r: number) {
    if (this.deepWater) this.real!.follow(this.basin()!, this.inWater()); else this.water?.sync();
    if (this.terrain) for (const c of [this.cover, this.field]) c.follow(this.terrain, x - r, x + r, z - r, z + r);
    this.plants.follow(x - r, x + r, z - r, z + r);
  }
  /** after an edit of the land is finished: the currents, the shelter, the depth of the base and the height of the walls */
  landSettled() {
    const t = this.terrain;
    if (!t) return;
    this.water?.sync(true);
    this.fillWater();
    this.drift.land(t);
    this.seaLevel = t.waterLevel;
    this.bounds.bottom = t.bottomY;
    this.shelter.touch();
    const top = t.maxHeight() + 12;
    if (top > this.bounds.top + 0.5) { this.bounds.top = top; this.buildFrame(); }
  }
  /** while the water's level is dragged up or down: the water follows at once, everything else when it is let go (setWaterLevel) */
  dragWater(v: number) {
    if (!this.terrain) return;
    this.terrain.setWaterLevel(v);
    this.fillWater();
    this.drift.land(this.terrain);
    this.plants.follow();
    this.frame.setSurface(v);
    this.apply();
  }
  setWaterLevel(v: number | null) {
    const t = this.terrain;
    if (!t) return;
    t.setWaterLevel(v);
    this.landSettled();
    this.plants.follow();
    this.buildFrame();
    this.apply();
  }

  /* ================= every frame ================= */
  update(dt: number, t: number) {
    if (!this.env) return;
    this.time = t;
    const { now, camera } = this;
    AIR.weTime.value = t % 3600;
    WIND.uTime.value = t;
    // the weather gathers and clears, unless the world was only just opened
    const want = this.wanted();
    if (this.snap) { Object.assign(now, want); this.changing = true; } else this.changing = ease(now, want, dt);
    const gust = 1 + 0.25 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1) + 0.12 * Math.sin(t * 1.9 + 2);
    WEATHER_NOW.time = t % 3600; WEATHER_NOW.dt = dt;
    WEATHER_NOW.wind = now.wind; WEATHER_NOW.gust = now.wind * gust; WEATHER_NOW.heading = now.heading; WEATHER_NOW.night = this.skyState.night;
    // waves on open sea in proportion to the small worlds they roll toward
    WEATHER_NOW.swell = 0.05 + Math.min(1.1, 0.006 * now.wind * now.wind);
    // the same waves swing what grows on the bed: hardly in a lake, to and fro on a reef
    const { waves = 1, water: kind, bleach = 0 } = this.env, open = lookOf(kind, this.kindOfWater).waves !== 'inland';
    SEA.uSurge.value.set(Math.sin(now.heading), Math.cos(now.heading), (open ? 0.3 + 0.8 * Math.min(1, now.wind / 9) : 0.18) * Math.sqrt(waves), open ? 0.95 : 1.4);
    SEA.uBleach.value = this.snap ? bleach : SEA.uBleach.value + clamp(bleach - SEA.uBleach.value, -dt * 0.35, dt * 0.35);
    AIR.weDrift.value.x += Math.sin(now.heading) * now.wind * dt * 1.3;
    AIR.weDrift.value.y += Math.cos(now.heading) * now.wind * dt * 1.3;
    camera.getWorldPosition(this.eye);
    if (this.report) { const kind = kindOf(this.report); if (kind !== this.env.weather) this.onWeather?.(kind); }
    const b = this.bounds, closed = !this.around && !(this.walking && this.env.frame === 'open'), size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ), large = size > 160;
    // (over a sea floor the rain falls onto the sea, not through it)
    const wetFloor = this.underwater ? this.surface ?? 0 : this.terrain ? this.terrain.minHeight() : this.seaLevel ?? 0;
    this.weather.group.visible = !this.immersed;
    this.weather.update(now, this.skyState, {
      dt, eye: this.eye, open: this.openSky, scale: clamp(size / 260, 1, 3), ground: closed && !large ? wetFloor : this.groundAt(this.eye.x, this.eye.z), sea: !!this.water?.sea, snap: this.snap,
      area: closed && !large ? { minX: b.minX + 0.3, maxX: b.maxX - 0.3, minZ: b.minZ + 0.3, maxZ: b.maxZ - 0.3, bottom: wetFloor - 0.5, top: b.top } : null,
    });
    const w = this.around || (this.eye.x > b.minX && this.eye.x < b.maxX && this.eye.z > b.minZ && this.eye.z < b.maxZ) ? this.waterAt(this.eye.x, this.eye.z) : null;
    this.drift.update({
      dt, time: t, eye: this.eye, ahead: camera.getWorldDirection(this.ahead), above: this.eye.y - this.groundAt(this.eye.x, this.eye.z), walking: this.walking, around: !!this.around, under: w !== null && this.eye.y < w,
      now, hour: this.env.time, season: this.env.season, night: this.skyState.night, sunUp: this.skyState.sunUp, temp: this.report?.temp, inland: !open, flow: this.env.flow ?? 1, fireflies: this.fireflies,
      inside: this.around || !closed ? this.inside.set(-1e6, -1e6, 1e6, 1e6) : this.inside.set(b.minX, b.minZ, b.maxX, b.maxZ),
      touch: this.touch, outlets: () => [...this.outlets(), ...this.plants.outlets()],
    });
    this.renderer.getDrawingBufferSize(this.pixels);
    BEHIND.uRange.value.set(camera.near, camera.far, this.pixels.x, this.pixels.y);
    this.applied -= dt;
    if (this.snap || this.weather.flash > 0 || (this.changing && this.applied < 0.2) || this.applied <= 0) { this.applied = 0.25; this.apply(); }
    this.terrain?.surface.view(this.eye, this.quality);
    if (this.see !== +this.atWork) { this.see = clamp(this.see + (this.atWork ? dt : -dt) * 2.5, 0, 1); if (this.deepWater) this.real!.set(this.waterDials); else this.apply(); }
    this.water?.update();
    if (this.deepWater) {
      if (this.stonesSeen !== this.plants.stonesAt) { this.stonesSeen = this.plants.stonesAt; this.bedDue = t + 0.25; }
      if (this.bedDue && t > this.bedDue) { this.bedDue = 0; this.real!.recast(this.inWater()); }
      this.real!.update({ dt, time: t, eye: this.eye, wind: now.wind, heading: now.heading, rain: AIR.weRain.value, night: this.skyState.night, sun: this.sun, hemi: this.hemi, free: this.openSky });
      this.real!.air();
    }
    const used = this.deepWater ? this.real!.dimmed(this.eye) : 1;
    this.adapted = this.snap ? used : this.adapted + (used - this.adapted) * Math.min(1, dt * 3);
    if (!this.bare) this.renderer.toneMappingExposure = this.exposure * this.adapted * this.brightness;
    this.tile?.model?.update?.(t);
    if (this.shadowsFollow && !this.bare) { this.shadeWidth(); this.placeSun(); }
    if (this.large && this.terrain) {
      // the grass lies between the eye and what it looks at (on foot, round the feet), and is left out when seen from far above
      const at = this.walking || this.around ? this.lawn.copy(this.eye) : this.lawn.copy(this.eye).lerp(this.target, clamp(1 - (this.field.reach * 0.45) / Math.max(1, this.eye.distanceTo(this.target)), 0.3, 1)), up = this.eye.y - this.groundAt(at.x, at.z);
      this.field.update(Math.hypot(up, this.eye.distanceTo(at) * 0.5) > this.field.reach * 1.5 ? null : at);
    }
    if (this.plants.count) this.plants.update(camera, t * 1000);
    this.shelter.update(this.renderer, dt, !this.around && (now.wet > 0.01 || now.cover > 0.01 || now.rain > 0.05 || now.snow > 0.05), () => [...(this.terrain ? [this.terrain.surface] : []), ...(this.tile ? [this.tile.root] : []), ...this.solids()], b);
    if (this.around) this.shelter.clear();
    this.snap = false;
    // the sky is centred on the eye, so it surrounds you however far you go
    this.sky.mesh.position.copy(this.eye);
    if (!this.bare) this.frame.update(dt, t, this.eye, this.target);
  }

  /**
   * Draws the world as it is now: on the screen, or `into` a picture (half floats) that the app develops after effects of
   * its own. Such a picture holds light: it still needs the film curve (ACES) at the renderer's exposure. For an app whose
   * effects need to know how far off things are, give the picture a depth texture and ask for the `depth`: it comes back.
   */
  render(into: THREE.WebGLRenderTarget | null = null, depth = false): THREE.Texture | null {
    const { renderer, scene, camera } = this;
    if (this.deepWater && !renderer.xr.isPresenting) {
      this.stage!.draw(scene, camera, this.real!, { sun: this.sun, unmirrored: [this.sky.mesh, this.weather.group, this.cover.group, this.field.group, this.drift.group] }, into, depth);
      return depth ? this.stage!.depth : null;
    }
    if (into) { renderer.setRenderTarget(into); asLight(scene, renderer.toneMappingExposure, () => renderer.render(scene, camera)); } else renderer.render(scene, camera);
    return depth && into ? into.depthTexture : null;
  }
  /** something touches the water: `r` metres wide, pushing its surface down by `amp` (m) */
  touch = (x: number, z: number, r: number, amp: number) => { if (this.deepWater) this.real!.touch(x, z, r, amp); };
  /** something falls into the water, or jumps out of it (`power` 0 … 1) */
  splash(x: number, z: number, power: number) { const y = this.waterAt(x, z); if (y !== null) this.drift.splash(x, y, z, power); }
  /** the water under something that floats, as it is drawn (null: ask waterAt) */
  afloat(key: unknown, x: number, z: number, reach?: number) { return this.deepWater ? this.real!.afloat(key, x, z, reach) : null; }

  terrainDoc(): TerrainDoc | null { return this.terrain?.toDoc() ?? null; }

  dispose() {
    this.renderer.domElement.removeEventListener?.('webglcontextrestored', this.again);
    this.clear();
    this.dropWater();
    this.plants.dispose();
    this.weather.dispose();
    this.drift.dispose();
    this.shelter.dispose();
    this.frame.dispose();
    this.sky.mesh.geometry.dispose();
    (this.sky.mesh.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
    this.scene.remove(this.root);
  }
}
