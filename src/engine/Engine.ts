import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Actor, type WorldQuery } from './Actor';
import { Terrain, GROUND_TYPES, type GridRect, type SculptTool } from 'world-engine/land/Terrain';
import { LandEditor } from './LandEditor';
import { Gardener } from './Gardener';
import { Placing, type Spot } from './Placing';
import { EndlessWorld } from './EndlessWorld';
import { Nearby } from './Nearby';
import { GROUND_UNIFORMS } from 'world-engine/land/ground';
import type { PlantHit } from 'world-engine/cover/Planting';
import { autoPaintBrush, isSeaFloor, landLay, styleForBiome } from 'world-engine/land/landforms';
import { inferGen, isSeaBed, resampleTerrain, type TerrainGen, type TerrainRecipe } from 'world-engine/land/terrainGen';
import { cellFor } from 'world-engine/core/sizes';
import { Scenery } from 'world-engine/world/Scenery';
import { DEFAULT_ENV, type ActorDoc, type BaseDoc, type DioramaDoc, type EnvDoc, type Mode, type Quality, type TerrainDoc } from './types';
import { boxOf } from 'world-engine/assets/sizes';
import { getDef } from 'world-engine/assets/catalog';
import { inPhotographs, type BuiltModel } from 'world-engine/assets/builder';
import { footprintOf, isCovered } from 'world-engine/assets/footprint';
import { readSaved } from 'world-engine/assets/saved';
import { seasonParams } from 'world-engine/assets/season';
import type { AssetDef } from 'world-engine/assets/types';
import { clamp, nextFrame, uid, disposeObject } from 'world-engine/core/util';
import { BACKDROPS } from 'world-engine/backdrop/backdrops';

export type EngineEvent =
  | { type: 'change' }
  | { type: 'select'; id: string | null }
  /** (`plant`: something planted, which is no object of its own) */
  | { type: 'tap'; id: string | null; point?: THREE.Vector3; plant?: PlantHit }
  | { type: 'loading'; done: number; total: number; label: string }
  | { type: 'loaded' }
  | { type: 'toast'; text: string; kind?: 'info' | 'error' | 'success' }
  | { type: 'key'; key: string; down: boolean }
  | { type: 'actors' }
  /** thunder, and how far away it struck (m) */
  | { type: 'thunder'; distance: number }
  /** the land was edited: a brush stroke (its tool), a landform stamp (`detail`: which), an area, a repaint, planting or the water */
  | { type: 'land'; tool: string; detail?: string };

export type LandTool = SculptTool | 'paint' | 'stamp' | 'area' | 'plant';
/** `ground` is a ground-type index, or −1 for ✨ Auto (chosen from the shape of the land) */
export interface BrushState { tool: LandTool | null; radius: number; strength: number; ground: number }

type PlantsDoc = NonNullable<Extract<BaseDoc, { kind: 'terrain' }>['plants']>;
/** a step that can be undone. The land's long strings are shared between steps that did not change it. */
interface Step { rest: string; terrain: TerrainDoc | null; plants: PlantsDoc | null }

const tmpV = new THREE.Vector3();
const tmpInset = new THREE.Vector2();

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  labels: CSS2DRenderer;
  container: HTMLElement;
  clock = new THREE.Timer();
  time = 0;
  quality: Quality;

  doc!: DioramaDoc;
  /** the land, water, sky, light and weather (the world engine's side of a diorama) */
  scenery: Scenery;
  actors = new Map<string, Actor>();
  get terrain() { return this.scenery.terrain; }
  get water() { return this.scenery.water; }
  /** a habitat that is one model instead of land */
  get base() { return this.scenery.tile; }
  get frame() { return this.scenery.frame; }
  get sky() { return this.scenery.sky; }
  get groundcover() { return this.scenery.cover; }
  get weather() { return this.scenery.weather; }
  get sun() { return this.scenery.sun; }
  get fill() { return this.scenery.fill; }
  get skyState() { return this.scenery.skyState; }
  get seaLevel() { return this.scenery.seaLevel; }
  /** holds the land, the water and the actors */
  get world() { return this.scenery.group; }
  get bounds() { return this.scenery.bounds; }

  mode: Mode = 'explore';
  selectedId: string | null = null;
  playing = false;
  loading = false;
  brush: BrushState = { tool: null, radius: 2.5, strength: 0.06, ground: 0 };
  version = 0;
  private subs = new Set<() => void>();
  private listeners = new Set<(e: EngineEvent) => void>();
  private undoStack: Step[] = [];
  private redoStack: Step[] = [];
  private lastStep: Step | null = null;
  private dirtyTimer = 0;
  private pixelRatio = 1;
  private frameTimes: number[] = [];
  private maxPixelRatio = 2;
  onTick = new Set<(dt: number, t: number) => void>();
  /** set by the code runtime */
  runtime: { tick(dt: number): void; running: boolean } | null = null;
  autosave?: (doc: DioramaDoc) => void;
  private flight: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number; dur: number; done?: () => void } | null = null;
  private followId: string | null = null;
  walk: import('./WalkMode').WalkMode | null = null;
  /** what is drawn closely, and what simply, on a large land */
  private nearby = new Nearby(this);
  /** objects that are to be made anew, and the work on them */
  private due = new Set<Actor>();
  private rebuilding: Promise<void> | null = null;
  /** landform stamps, area generation and the ground outlines */
  land: LandEditor;
  /** what is planted: the planting brush, and single plants picked by hand */
  garden: Gardener;
  /** where objects go that are put down, and what they carry */
  placing: Placing;
  /** Build mode's map-like view straight down */
  topView = false;
  /** the endless world around the diorama (Explore → Roam) */
  endless: EndlessWorld | null = null;
  xr: import('./XRMode').XRMode | null = null;
  disposed = false;
  private resizeObs?: ResizeObserver;
  /** debugging/screenshots: freeze ambient wandering */
  ambientOff = false;

  constructor(container: HTMLElement, quality: Quality) {
    this.container = container;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.maxPixelRatio = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'dd-canvas';
    container.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'dd-labels';
    container.appendChild(this.labels.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 2500);
    this.camera.position.set(0, 18, 42);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 160;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('start', () => { this.atOverview = false; });

    this.scenery = new Scenery({ renderer: this.renderer, scene: this.scene, camera: this.camera, quality, staged: true });
    this.scenery.target = this.controls.target;
    this.scenery.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // (snow and rain fall through a small plant and past small things)
    this.scenery.solids = () => [...this.actors.values()].filter((a) => a.def.category !== 'animals' && a.def.category !== 'sky' && !(a.def.category === 'plants' && a.height < 2.5) && !(a.def.category === 'furniture' && a.radius < 0.4)).map((a) => a.root);
    this.scenery.standing = () => [...this.actors.values()].filter((a) => a.def.category !== 'animals' && a.def.category !== 'sky' && a.def.water !== 'surface').map((a) => a.root);
    this.scenery.covers = () => this.coveredSpots();
    this.scenery.outlets = () => [...this.actors.values()].flatMap((a) => (!a.root.visible || !a.model ? [] : a.model.outlets.map((o) => { const { x, y, z } = o.getWorldPosition(new THREE.Vector3()); return { x, y, z, size: ((o.userData.size as number) ?? 1) * a.root.scale.x, sunk: a.def.water === 'bed' }; })));
    this.scenery.onNight = (lamps) => { for (const a of this.actors.values()) a.model?.setNight?.(lamps); this.endless?.setNight(lamps); };
    this.scenery.onThunder = (distance) => this.emit({ type: 'thunder', distance });
    this.scenery.onWeather = (weather) => { this.doc.env.weather = weather; this.changed(false); };
    this.land = new LandEditor(this);
    this.garden = new Gardener(this);
    this.placing = new Placing(this);

    window.addEventListener('resize', this.resize);
    // panels opening/closing change the viewport without a window resize
    if (typeof ResizeObserver !== 'undefined') { this.resizeObs = new ResizeObserver(() => this.resize()); this.resizeObs.observe(container); }
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  /* ================= events ================= */
  on(fn: (e: EngineEvent) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(e: EngineEvent) { for (const fn of this.listeners) fn(e); }
  subscribe = (fn: () => void) => { this.subs.add(fn); return () => { this.subs.delete(fn); }; };
  getVersion = () => this.version;
  changed(persist = true) {
    this.version++;
    for (const fn of this.subs) fn();
    if (persist && this.doc && !this.playing) {
      this.doc.updated = Date.now();
      clearTimeout(this.dirtyTimer);
      this.dirtyTimer = window.setTimeout(() => this.autosave?.(this.serialize()), 1200);
    }
  }
  toast(text: string, kind: 'info' | 'error' | 'success' = 'info') { this.emit({ type: 'toast', text, kind }); }

  /* ================= sizing & quality ================= */
  resize = () => {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    const prevAspect = this.camera.aspect;
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyViewOffset();
    // the view changed shape (phone panel opened, device rotated): keep the whole diorama in
    // view — but only while the camera is still at the overview the user hasn't moved away from
    if (this.atOverview && this.doc && Math.abs(this.camera.aspect - prevAspect) > 0.02 && !this.walk?.active && !this.xr?.active) {
      if (this.topView) this.frameTop(true); else this.frameCamera(!this.flight);
    }
  };
  /** true from frameCamera() until the user (or a flight elsewhere) moves the camera */
  private atOverview = false;

  /**
   * Screen pixels covered by UI along the bottom and right of the view (a phone's species card,
   * Food Fight's dock). The view's centre slides into the part that is still visible, so whatever
   * the camera looks at — the animal you just tapped, a focused object — isn't hidden under the
   * card. A rail on the right also narrows the room the overview frames the diorama for, so a
   * change in its width re-frames a camera still at the overview.
   */
  setViewInset(bottom = 0, right = 0) {
    const r = Math.max(0, right);
    const railChanged = Math.abs(r - this.insetTarget.x) > 1;
    this.insetTarget.set(r, Math.max(0, bottom));
    if (railChanged && this.atOverview && this.doc && !this.topView && !this.walk?.active && !this.xr?.active) this.frameCamera(!this.flight);
  }
  private insetTarget = new THREE.Vector2();
  private insetNow = new THREE.Vector2();
  private updateInset(dt: number) {
    const want = this.walk?.active || this.xr?.active ? tmpInset.set(0, 0) : this.insetTarget;
    if (want.equals(this.insetNow)) return;
    this.insetNow.lerp(want, Math.min(1, dt * 12));
    if (this.insetNow.distanceTo(want) < 0.5 || this.walk?.active) this.insetNow.copy(want);
    this.applyViewOffset();
  }
  private applyViewOffset() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    const { x, y } = this.insetNow;
    if (x < 0.5 && y < 0.5) { if (this.camera.view?.enabled) this.camera.clearViewOffset(); }
    else this.camera.setViewOffset(w, h, Math.min(w * 0.45, x / 2), Math.min(h * 0.45, y / 2), w, h);
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.maxPixelRatio = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.resize();
    this.scenery.setQuality(q);
    this.rebuildGroundcover();
  }

  /* ================= world queries ================= */
  groundAt = (x: number, z: number): number => {
    if (this.endless?.active) return this.endless.heightAt(x, z);
    return this.scenery.groundAt(x, z);
  };
  waterAt = (x: number, z: number): number | null => {
    if (this.endless?.active) return this.endless.waterAt(x, z);
    return this.scenery.waterAt(x, z);
  };
  get worldQuery(): WorldQuery {
    return { groundAt: this.groundAt, waterAt: this.waterAt, bounds: this.bounds, time: this.time, night: this.skyState.night, walker: this.walk?.active ? this.camera.position : null, afloat: this.afloat, touch: this.scenery.touch, splash: this.splash };
  }
  private afloat = (key: unknown, x: number, z: number, reach: number) => this.scenery.afloat(key, x, z, reach);
  private splash = (x: number, z: number, power: number) => this.scenery.splash(x, z, power);
  get env(): EnvDoc { return this.doc?.env ?? DEFAULT_ENV; }

  /** the habitat this diorama is about: it decides the guide, the species on offer and the kind of water */
  setBiome(id: string) { this.doc.biome = id; this.scenery.habitat = id; }

  /* ================= loading ================= */
  async load(doc: DioramaDoc) {
    this.loading = true;
    this.stopPlay();
    this.clearWorld();
    this.doc = doc;
    this.doc.env = { ...DEFAULT_ENV, ...doc.env };
    const total = doc.actors.length + 3;
    let done = 0;
    const progress = (label: string) => { this.emit({ type: 'loading', done, total, label }); };
    progress('Shaping the land…');
    await nextFrame();
    // (the studio may close while a diorama loads: a disposed engine builds nothing more)
    if (this.disposed) return;
    this.nameFrame();
    this.setBiome(doc.biome);
    this.scenery.onPlanting = (share) => this.emit({ type: 'loading', done: 1 + share * 2, total, label: 'Planting…' });
    try { await this.scenery.load(doc.base, this.doc.env); } catch (e) { console.error(e); this.toast('Could not build the habitat', 'error'); }
    if (this.base) this.base.root.userData.actorId = 'base';
    done += 3;
    if (this.disposed) return;
    // ---- actors ----
    for (const a of doc.actors) {
      const def = getDef(readSaved(a).asset);
      done++;
      progress(def ? `Adding ${def.name}…` : 'Adding…');
      if (!def) continue;
      await this.spawn(a, def);
      await nextFrame();
      if (this.disposed) return;
    }
    done++;
    this.frameCamera(true);
    this.loading = false;
    this.undoStack = [];
    this.redoStack = [];
    this.lastStep = null;
    this.emit({ type: 'loaded' });
    this.emit({ type: 'actors' });
    this.changed(false);
  }

  /** an actor's settings with what its season adds to them (that part is never saved) */
  paramsFor(a: ActorDoc, def: AssetDef) { return { ...seasonParams(def, this.env.season), ...(this.actors.get(a.id)?.driven && def.family === 'vehicle' ? { mergeForProduction: false } : {}), ...a.params }; }

  private async spawn(a: ActorDoc, def: AssetDef) {
    const actor = new Actor(a, def);
    this.actors.set(a.id, actor);
    this.world.add(actor.root);
    try {
      const model = await this.nearby.first(actor, this.paramsFor(a, def));
      if (!this.actors.has(a.id)) return actor; // removed while building
      if (model) this.showModel(actor, model);
      actor.setHome();
    } catch (e) {
      console.error('Failed to build', def.id, e);
      this.toast(`Couldn’t build ${def.name}`, 'error');
    }
    return actor;
  }

  /** draws an actor as this model from now on */
  showModel(a: Actor, model: BuiltModel) {
    a.setModel(model);
    this.decorate(a);
    a.followGround(this.worldQuery);
    this.syncActorLabel(a);
    if (this.selectedId === a.id) a.setSelected(this.mode !== 'explore');
    model.setNight?.(this.skyState.night);
  }

  /** temporary actors created by scripts (clones, spawned species) — never saved */
  async spawnTemp(doc: ActorDoc, def: AssetDef): Promise<Actor | null> {
    const a = await this.spawn(doc, def);
    a.isClone = true;
    this.emit({ type: 'actors' });
    return a;
  }

  /** lets the weather at a model, and the wind or the swell at a plant */
  private decorate(actor: Actor) {
    const d = actor.def, m = actor.model!;
    // (a tree whose model has a crown of its own to move is moved by the drivers)
    const under = d.water === 'bed', strength = d.sway ?? (m.rig.some((r) => r.driver === 'wind-sway') || d.category !== 'plants' || d.family === 'water' ? 0 : under ? 1 : d.family === 'plant' ? 0.6 : 0.35);
    this.scenery.adopt(m.object, d.category === 'animals' ? 'skin' : 'solid', { sway: strength ? { height: m.height / (m.exhibitScale || 1), strength, under } : undefined, bleaches: d.bleaches });
  }

  clearWorld() {
    for (const a of this.actors.values()) { a.dispose(); disposeObject(a.root, false); }
    this.actors.clear();
    this.selectedId = null;
    this.scenery.clear();
  }

  serialize(): DioramaDoc {
    const d = this.doc;
    if (this.terrain && d.base.kind === 'terrain') { d.base.terrain = this.terrain.toDoc(); if (this.scenery.plants.count) d.base.plants = this.scenery.plants.toDoc(); else delete d.base.plants; }
    d.actors = [...this.actors.values()].filter((a) => !a.isClone).map((a) => a.doc);
    return JSON.parse(JSON.stringify(d));
  }

  /** rebuild a habitat-tile base with new parameters (keeps every placed object) */
  async rebuildBase(patch: Record<string, unknown>, persist = true) {
    if (this.doc.base.kind !== 'asset' || !this.base) return;
    const params = { ...this.doc.base.params, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete params[k];
    if (persist) { this.pushUndo(); this.doc.base.params = params; }
    try {
      await this.scenery.setTile(params);
      for (const a of this.actors.values()) a.followGround(this.worldQuery);
    } catch (e) { console.error(e); this.toast('Could not rebuild the habitat tile', 'error'); }
    if (persist) this.changed();
  }

  /* ================= frame / env ================= */
  /** the title on the box: the diorama's, and who made it */
  private nameFrame() {
    this.scenery.title = this.doc.title;
    this.scenery.subtitle = this.doc.author ? `by ${this.doc.author}` : (BACKDROPS[this.env.backdrop]?.name ?? '');
  }
  buildFrame() {
    this.nameFrame();
    this.scenery.walking = !!this.walk?.active;
    this.scenery.buildFrame();
  }

  setEnv(patch: Partial<EnvDoc>, recordUndo = true) {
    if (recordUndo) this.pushUndo();
    const prev = { ...this.env };
    Object.assign(this.doc.env, patch);
    // choosing a weather (by hand, or from a script) ends a forecast that was running
    if (patch.weather !== undefined && !('forecast' in patch)) delete this.doc.env.forecast;
    if (!this.doc.env.forecast) delete this.doc.env.forecast;
    if (!this.doc.env.look) delete this.doc.env.look;
    this.nameFrame();
    this.scenery.changed(prev);
    if (patch.labels !== undefined) for (const a of this.actors.values()) this.syncActorLabel(a);
    if (patch.trueScale !== undefined && patch.trueScale !== prev.trueScale) void this.rebuildAll();
    else if ((patch.season !== undefined && patch.season !== prev.season) || this.env.look !== prev.look) void this.rebuildWhere((a) => (this.env.look !== prev.look && inPhotographs(a.def)) || JSON.stringify(seasonParams(a.def, prev.season)) !== JSON.stringify(seasonParams(a.def, this.env.season)));
    this.changed();
  }

  /** apply the hour, the weather, the fog and the season to lights and materials */
  applyEnv() {
    this.scenery.walking = !!this.walk?.active;
    this.scenery.around = this.endless?.active ? { reach: this.endless.viewDistance } : null;
    this.scenery.apply();
  }

  /** step out into (or back from) the endless world around the diorama */
  setEndless(on: boolean) {
    if (on === !!this.endless?.active) return;
    if (on) {
      if (!this.terrain) return;
      this.setTopView(false);
      this.endless ??= new EndlessWorld(this);
      this.endless.start();
    } else this.endless?.stop();
    this.scenery.around = on ? { reach: this.endless!.viewDistance } : null;
    this.labels.domElement.style.visibility = on ? 'hidden' : '';
    for (const a of this.actors.values()) this.syncActorLabel(a);
    this.buildFrame();
    this.applyEnv();
    this.changed(false);
  }

  /** tells the grass which spots lie under a rock, a tree stump, a water feature or a floor */
  private coveredSpots() {
    const SIDE = 8, by = new Map<number, ((x: number, z: number) => boolean)[]>(), at = (x: number, z: number) => Math.floor(x / SIDE) * 65536 + Math.floor(z / SIDE);
    for (const a of this.actors.values()) {
      const { category, family } = a.def, m = a.model, { x: ax, z: az } = a.root.position;
      let r = a.radius * 0.8, on: (x: number, z: number) => boolean;
      if (!m || category === 'animals') continue;
      if (family === 'structure' || family === 'furniture') {
        // (bridges and jetties stand clear of the ground)
        if (a.doc.grounded === false) continue;
        const f = footprintOf(m), c = Math.cos(a.root.rotation.y), s = Math.sin(a.root.rotation.y), k = 1 / (a.root.scale.x || 1);
        r = a.radius * 1.45;
        on = (x, z) => { const dx = (x - ax) * k, dz = (z - az) * k; return isCovered(f, dx * c - dz * s, dx * s + dz * c); };
      } else if (family === 'water' || family === 'rock' || family === 'builtin') { const rr = r * r; on = (x, z) => (x - ax) ** 2 + (z - az) ** 2 < rr; } else continue;
      for (let i = Math.floor((ax - r) / SIDE); i <= Math.floor((ax + r) / SIDE); i++) for (let j = Math.floor((az - r) / SIDE); j <= Math.floor((az + r) / SIDE); j++) { const key = i * 65536 + j; const list = by.get(key); if (list) list.push(on); else by.set(key, [on]); }
    }
    return (x: number, z: number) => by.get(at(x, z))?.some((on) => on(x, z)) ?? false;
  }
  rebuildGroundcover(now = false) { this.scenery.moved(); this.scenery.rebuildCover(now); }

  /* ================= actors ================= */
  get actorList() { return [...this.actors.values()]; }
  getActor(id: string | null | undefined) { return id ? this.actors.get(id) : undefined; }

  uniqueName(base: string) {
    const names = new Set([...this.actors.values()].map((a) => a.doc.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
  }

  defaultLift(def: AssetDef) {
    if (def.family === 'vehicle' || def.category === 'furniture') return 0;
    if (def.loco === 'fly') return def.family === 'bird' || (def.realLength ?? 1) > 0.15 ? 3.5 : 0.9;
    if (def.loco === 'swim' || def.water === 'column') return 1.2;
    return 0;
  }

  /** find a dry (or wet, for swimmers) free spot near a point */
  findSpot(def: AssetDef, near?: THREE.Vector3): THREE.Vector3 {
    const b = this.bounds;
    const wantWet = def.loco === 'swim' || !!def.water, size = boxOf(def.id), need = size ? Math.min(6, Math.max(size[3] - size[0], size[5] - size[2]) * 0.45) : 0.4;
    let best: THREE.Vector3 | null = null, fits = false;
    for (let k = 0; k < 60; k++) {
      const r = near ? 1 + k * 0.4 : 0;
      const x = near ? near.x + (Math.random() - 0.5) * r * 2 : b.minX + 2 + Math.random() * (b.maxX - b.minX - 4);
      const z = near ? near.z + (Math.random() - 0.5) * r * 2 : b.minZ + 2 + Math.random() * (b.maxZ - b.minZ - 4) * 0.8 + (b.maxZ - b.minZ) * 0.1;
      const cx = clamp(x, b.minX + 1, b.maxX - 1), cz = clamp(z, b.minZ + 1, b.maxZ - 1);
      const wet = this.waterAt(cx, cz) !== null, right = wet === wantWet || (def.water === 'surface' && wet), free = right && this.placing.free(cx, cz, need);
      if (!best || free || (right && !fits)) { best = new THREE.Vector3(cx, this.groundAt(cx, cz), cz); fits = right; }
      if (free) break;
    }
    return best!;
  }

  async addActor(assetId: string, at?: THREE.Vector3, opts: Partial<ActorDoc> = {}, record = true): Promise<Actor | null> {
    const def = getDef(assetId);
    if (!def) return null;
    if (record) this.pushUndo();
    const p = at ?? this.findSpot(def);
    const doc: ActorDoc = {
      id: uid('a'), asset: def.id, name: this.uniqueName(def.name), params: {},
      pos: [p.x, p.y, p.z], rotY: (Math.random() - 0.5) * (def.windswept ? 0.7 : 1.6), scale: 1,
      lift: this.defaultLift(def), grounded: true, label: { show: def.category !== 'furniture' }, ...opts,
    };
    const actor = await this.spawn(doc, def);
    this.rebuildGroundcover();
    this.emit({ type: 'actors' });
    this.changed();
    return actor;
  }

  /** adds something at a spot found for it (see Placing) */
  async place(assetId: string, spot: Spot): Promise<Actor | null> {
    const def = getDef(assetId);
    if (!def) return null;
    const { pos, rotY, ...rest } = this.placing.pose(def, spot), p = new THREE.Vector3(...pos), quarter = Math.PI / 2;
    // (what belongs in a room stands square to it, facing the viewer)
    const turn = rotY ?? (def.category === 'furniture' ? Math.round(Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z) / quarter) * quarter : undefined);
    return this.addActor(assetId, p, turn === undefined ? rest : { ...rest, rotY: turn });
  }

  removeActor(id: string, record = true) {
    const a = this.actors.get(id);
    if (!a) return;
    if (record && !a.isClone) this.pushUndo();
    if (this.selectedId === id) this.select(null);
    for (const b of [...this.placing.ridersOf(a)]) { this.placing.drop(b); this.commitTransform(b); }
    a.dispose();
    disposeObject(a.root, false);
    this.actors.delete(id);
    if (!a.isClone) { this.rebuildGroundcover(); this.emit({ type: 'actors' }); this.changed(); }
  }

  async duplicateActor(id: string) {
    const a = this.actors.get(id);
    if (!a) return null;
    const beside = this.placing.beside(a), { pos, rotY, ...rest } = beside ? this.placing.pose(a.def, beside, a.root.scale.x) : { pos: null, rotY: undefined };
    const p = pos ? new THREE.Vector3(...pos) : a.root.position.clone().add(new THREE.Vector3(a.radius * 2 + 0.4, 0, a.def.category === 'furniture' ? 0 : 0.3));
    p.x = clamp(p.x, this.bounds.minX + 0.5, this.bounds.maxX - 0.5);
    const doc = JSON.parse(JSON.stringify(a.doc)) as ActorDoc;
    const copy = await this.addActor(a.def.id, p, { params: doc.params, scale: doc.scale, lift: doc.lift, rotY: rotY ?? doc.rotY, scripts: doc.scripts, label: doc.label, note: doc.note, ...rest });
    if (copy) this.select(copy.id);
    return copy;
  }

  async updateParams(id: string, params: Record<string, unknown>) {
    const a = this.actors.get(id);
    if (!a) return;
    this.pushUndo();
    a.doc.params = { ...a.doc.params, ...params };
    for (const [k, v] of Object.entries(params)) if (v === undefined) delete a.doc.params[k];
    await this.rebuildActor(a);
    this.changed();
  }

  async rebuildActor(a: Actor) {
    try {
      const model = await this.nearby.first(a, this.paramsFor(a.doc, a.def));
      if (model && this.actors.has(a.id)) this.showModel(a, model);
    } catch (e) {
      console.error(e);
      this.toast(`Couldn’t rebuild ${a.def.name}`, 'error');
    }
  }

  /** makes these anew, one after the other; those asked for meanwhile join the end of the row */
  rebuildWhere(fn: (a: Actor) => boolean): Promise<void> {
    for (const a of this.actors.values()) if (fn(a)) { this.due.delete(a); this.due.add(a); }
    return (this.rebuilding ??= (async () => {
      for (const a of this.due) { this.due.delete(a); if (this.actors.has(a.id)) { await this.rebuildActor(a); await nextFrame(); } }
      this.rebuilding = null;
    })());
  }

  async rebuildAll() { await this.rebuildWhere(() => true); this.changed(false); }

  /** write the live transform back into the document */
  commitTransform(a: Actor) {
    this.placing.carry(a);
    a.doc.pos = [a.root.position.x, a.root.position.y, a.root.position.z];
    a.doc.rotY = a.root.rotation.y;
    a.doc.scale = a.root.scale.x;
    a.setHome();
    for (const b of this.placing.ridersOf(a)) this.commitTransform(b);
  }

  syncActorLabel(a: Actor) {
    // flags and toothpicks stay home while roaming the endless world
    const show = this.env.labels && !this.endless?.active && a.doc.label?.show !== false && a.def.category !== 'sky' && a.def.category !== 'habitats';
    const saved = a.doc.label;
    a.setLabelSelected(this.selectedId === a.id);
    a.doc.label = { ...(saved ?? {}), show };
    a.syncLabel();
    a.doc.label = saved;
  }

  select(id: string | null) {
    if (id) this.garden.pick(null);
    if (this.selectedId === id) return;
    const prev = this.getActor(this.selectedId);
    prev?.setSelected(false);
    prev?.setLabelSelected(false);
    this.selectedId = id;
    const next = this.getActor(id);
    next?.setSelected(this.mode === 'build' || this.mode === 'code');
    next?.setLabelSelected(true);
    this.emit({ type: 'select', id });
    this.changed(false);
  }

  setMode(m: Mode) {
    this.mode = m;
    this.garden.pick(null);
    const sel = this.getActor(this.selectedId);
    sel?.setSelected(m !== 'explore');
    this.setLandTool(null);
    if (m !== 'build') { this.setTopView(false); this.land.clearArea(); }
    this.changed(false);
  }

  /** arm a land tool (null puts it away); the ground outlines follow */
  setLandTool(tool: LandTool | null) {
    this.brush.tool = tool;
    this.land.hidePreview();
    this.garden.pick(null);
    if (tool === 'plant') this.garden.ready();
    // a selected area belongs to the Area tool: putting it away clears the outline
    if (tool !== 'area') this.land.clearArea();
    this.changed(false);
  }

  /* ================= picking ================= */
  private raycaster = new THREE.Raycaster();
  private pickProj = new THREE.Vector3();
  private ndc(clientX: number, clientY: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  }
  /** the ray from the camera through a point of the screen */
  rayAt(clientX: number, clientY: number) { this.raycaster.setFromCamera(this.ndc(clientX, clientY), this.camera); return this.raycaster; }

  /**
   * Hit-tests visible toothpick `.dd-flag` labels and `.dd-bubble` speech bubbles so tapping or clicking
   * a label anywhere in the app selects/triggers its asset cleanly.
   */
  pickLabel(clientX: number, clientY: number, pad = 4): { actor: Actor; point: THREE.Vector3 } | null {
    if (this.topView || this.labels.domElement.style.visibility === 'hidden') return null;
    let best: Actor | null = null;
    let bestScore = Infinity;

    const testEl = (a: Actor, el: HTMLElement | undefined, skipOff: boolean) => {
      if (!el || el.style.display === 'none') return;
      if (skipOff && el.classList.contains('dd-flag-off')) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      if (clientX < r.left - pad || clientX > r.right + pad || clientY < r.top - pad || clientY > r.bottom + pad) return;

      const edgeDx = Math.max(0, r.left - clientX, clientX - r.right);
      const edgeDy = Math.max(0, r.top - clientY, clientY - r.bottom);
      const edgeDist = Math.hypot(edgeDx, edgeDy);
      const camDist = a.root.position.distanceTo(this.camera.position);
      const selBias = this.selectedId === a.id ? -0.5 : 0;
      const score = edgeDist * 100 + camDist + selBias;
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    };

    for (const a of this.actors.values()) {
      if (!a.root.visible || !a.model) continue;
      testEl(a, a.label?.element, true);
      testEl(a, a.bubble?.element, false);
    }

    return best ? { actor: best, point: (best as Actor).root.position.clone() } : null;
  }

  /**
   * Screen-space projected bounding-circle hit-test for small/thin creatures (frogs, insects, fungi,
   * wildflowers, spindly saplings) so small screens get magnetic ~48-56px touch targets.
   */
  private pickByScreenCircle(clientX: number, clientY: number, slop: number, maxCamDist = Infinity): { actor: Actor; point: THREE.Vector3; distPx: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const pxPerUnitAt1m = rect.height / (2 * Math.tan(fovRad / 2));

    let best: { actor: Actor; point: THREE.Vector3; distPx: number; score: number } | null = null;

    for (const a of this.actors.values()) {
      if (!a.root.visible || !a.model) continue;
      const center3D = this.pickProj.copy(a.root.position);
      center3D.y += a.height * 0.45;
      const camDist = center3D.distanceTo(this.camera.position);
      if (camDist <= 0.05 || camDist > maxCamDist) continue;

      center3D.project(this.camera);
      if (center3D.z < -1 || center3D.z > 1) continue;

      const sx = rect.left + (center3D.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-center3D.y * 0.5 + 0.5) * rect.height;
      const distPx = Math.hypot(clientX - sx, clientY - sy);

      const worldR = Math.max(a.radius, a.height * 0.45);
      const projR = (worldR * pxPerUnitAt1m) / camDist;
      // Grant small creatures a magnetic minimum touch radius (`slop`), without inflating giant background trees/rocks.
      const hitR = projR > slop * 1.4
        ? Math.min(projR * 0.85, slop + 14)
        : clamp(Math.max(projR * 1.15, slop), 16, slop + 16);

      if (distPx > hitR) continue;
      const score = distPx / hitR + camDist * 0.006;
      if (!best || score < best.score) {
        best = { actor: a, point: a.root.position.clone(), distPx, score };
      }
    }

    return best ? { actor: best.actor, point: best.point, distPx: best.distPx } : null;
  }

  /**
   * The actor under a screen point. Checks visible `.dd-flag` / `.dd-bubble` labels first, then
   * exact 3D mesh + toothpick raycast, multi-ring fat-finger rays, and screen-space projected
   * bounding circles so tiny assets and labels are effortless to tap on small screens.
   */
  pickActor(clientX: number, clientY: number, slop = 0): { actor: Actor; point: THREE.Vector3 } | null {
    // 1. Direct label / speech-bubble hit-test (works in Explore, Build, Code, Play & Food Fight).
    const labelHit = this.pickLabel(clientX, clientY, slop > 0 ? Math.min(8, slop * 0.3) : 2);
    if (labelHit) return labelHit;

    const visibleActors = [...this.actors.values()].filter((a) => a.root.visible && a.model);
    const roots = visibleActors.map((a) => a.root);
    const cast = (x: number, y: number) => {
      const hits = this.rayAt(x, y).intersectObjects(roots, true);
      for (const h of hits) {
        if (h.object.name === 'selection-ring' || h.object.name === 'halo') continue;
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.actorId) o = o.parent;
        const id = o?.userData.actorId;
        if (id && this.actors.has(id)) return { actor: this.actors.get(id)!, point: h.point };
      }
      return null;
    };

    const hit = cast(clientX, clientY);
    if (hit) {
      // On touch/small screens, if a large background tree/rock caught the ray behind a tiny foreground creature
      // right under the user's thumb, rescue the tiny foreground creature!
      if (slop >= 14 && hit.actor.radius > 1.1) {
        const hitDist = hit.point.distanceTo(this.camera.position);
        const tinyNear = this.pickByScreenCircle(clientX, clientY, 20, hitDist - 0.15);
        if (tinyNear && tinyNear.actor.radius <= 1.1 && tinyNear.distPx <= 18) {
          return { actor: tinyNear.actor, point: tinyNear.point };
        }
      }
      return hit;
    }

    if (slop <= 0) return null;

    for (const r of [slop * 0.4, slop * 0.75, slop]) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const h = cast(clientX + Math.cos(a) * r, clientY + Math.sin(a) * r);
        if (h) return h;
      }
    }

    const circleHit = this.pickByScreenCircle(clientX, clientY, slop);
    return circleHit ? { actor: circleHit.actor, point: circleHit.point } : null;
  }
  /** something planted under a screen point, in front of the land and nearer than `most` */
  pickPlanted(clientX: number, clientY: number, most = Infinity): PlantHit | null {
    const { plants } = this.scenery;
    if (!plants.count || !this.terrain || this.endless?.active) return null;
    const ray = this.rayAt(clientX, clientY), land = ray.intersectObject(this.terrain.surface, true)[0];
    return plants.pick(ray.ray, Math.min(most, land ? land.distance + 0.4 : Infinity));
  }
  /** what is planted, by kind */
  get planted(): { def: AssetDef; n: number }[] { return [...this.scenery.plants.tally()].flatMap(([id, n]) => { const def = getDef(id); return def ? [{ def, n }] : []; }); }
  /** point on the ground (terrain or habitat tile) under the cursor */
  pickGround(clientX: number, clientY: number): { point: THREE.Vector3 } | null {
    const ray = this.rayAt(clientX, clientY);
    const targets: THREE.Object3D[] = [];
    if (this.terrain) targets.push(this.terrain.surface);
    if (this.base) targets.push(this.base.root);
    const hit = ray.intersectObjects(targets, true).find((h) => (h.object as THREE.Mesh).isMesh && !/water|surface|sea/i.test(((h.object as THREE.Mesh).material as THREE.Material)?.name ?? ''));
    if (hit) return { point: hit.point.clone() };
    // fall back to a horizontal plane at ground level
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.seaLevel ?? 0));
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, p)) {
      const b = this.bounds;
      if (p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ) { p.y = this.groundAt(p.x, p.z); return { point: p }; }
    }
    return null;
  }

  /* ================= terrain tools ================= */
  private flattenTo = 0;
  private strokeAuto: ReturnType<typeof landLay> | null = null;
  beginStroke(p: THREE.Vector3) {
    this.pushUndo();
    this.flattenTo = p.y;
    if (this.brush.tool === 'plant') this.garden.start(p);
    // ✨ Auto paint reads the shape of the land; work out what it needs once per stroke
    this.strokeAuto = this.terrain && this.brush.tool === 'paint' && this.brush.ground < 0 ? landLay(this.terrain, styleForBiome(this.doc.biome)) : null;
  }
  /**
   * Apply the brush for `dt` seconds at a point. The viewport calls this every frame while the
   * pointer is held down, so holding still keeps building (or digging) — like an airbrush.
   */
  strokeAt(p: THREE.Vector3, dt: number) {
    const t = this.terrain;
    if (!t || !this.brush.tool) return;
    const r = this.brush.radius;
    const tool = this.brush.tool;
    if (tool === 'stamp' || tool === 'area') return;
    if (tool === 'plant') { this.garden.paint(p, dt); return; }
    let rect: GridRect;
    if (tool === 'paint') {
      rect = this.brush.ground < 0 && this.strokeAuto
        ? autoPaintBrush(t, styleForBiome(this.doc.biome), p.x, p.z, r, this.strokeAuto, t.seed)
        : t.paintAt(Math.max(0, this.brush.ground), p.x, p.z, r);
    } else rect = t.sculpt(tool, p.x, p.z, r, this.brush.strength * dt * 16, this.flattenTo);
    t.rebuild(rect);
    if (this.brush.tool === 'paint') return;
    this.scenery.landMoved(p.x, p.z, r);
    for (const a of this.actors.values()) {
      if (a.doc.grounded === false || Math.abs(a.root.position.x - p.x) > r + 0.5 || Math.abs(a.root.position.z - p.z) > r + 0.5) continue;
      a.followGround(this.worldQuery);
    }
  }
  endStroke() {
    if (!this.terrain) return;
    this.strokeAuto = null;
    if (this.brush.tool === 'plant') {
      if (this.garden.end()) { this.scenery.moved(); this.changed(); this.emit({ type: 'land', tool: 'plant' }); } else this.undoStack.pop();
      return;
    }
    this.scenery.landSettled();
    this.rebuildGroundcover();
    for (const a of this.actors.values()) this.commitTransform(a);
    this.changed();
    this.emit({ type: 'land', tool: this.brush.tool ?? 'brush' });
  }

  /**
   * After a stamp, an area generation or a repaint: refresh the changed part of the land (or all
   * of it), the water, the groundcover and anything standing on the ground there.
   */
  afterTerrainEdit(rect: GridRect | null, waterChanged: boolean) {
    const t = this.terrain;
    if (!t) return;
    if (waterChanged) this.scenery.setWaterLevel(t.waterLevel);
    else { t.rebuild(rect); this.scenery.landSettled(); }
    const x0 = rect ? t.xOf(rect.i0) - 0.5 : -Infinity, x1 = rect ? t.xOf(rect.i1) + 0.5 : Infinity;
    const z0 = rect ? t.zOf(rect.j0) - 0.5 : -Infinity, z1 = rect ? t.zOf(rect.j1) + 0.5 : Infinity;
    for (const a of this.actors.values()) {
      const p = a.root.position;
      if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      a.followGround(this.worldQuery);
      this.commitTransform(a);
    }
    this.rebuildGroundcover();
    this.changed();
    if (waterChanged) this.emit({ type: 'land', tool: 'water' });
  }

  setWaterLevel(v: number | null) {
    if (!this.terrain) return;
    this.pushUndo();
    this.scenery.setWaterLevel(v);
    for (const a of this.actors.values()) { a.followGround(this.worldQuery); this.commitTransform(a); }
    this.rebuildGroundcover();
    this.changed();
    this.emit({ type: 'land', tool: 'water' });
  }
  get groundTypes() { return GROUND_TYPES; }

  /* ================= undo ================= */
  private snapshot(): Step {
    const d = this.doc, last = this.lastStep, { plants } = this.scenery;
    const same = <T extends object>(now: T | null, was: T | null | undefined): T | null => {
      if (now && was) for (const k of Object.keys(now) as (keyof T)[]) if (typeof now[k] === 'string' && now[k] === was[k]) now[k] = was[k];
      return now;
    };
    return (this.lastStep = {
      rest: JSON.stringify({ env: d.env, actors: [...this.actors.values()].filter((a) => !a.isClone).map((a) => a.doc), title: d.title, biome: d.biome }),
      terrain: same(this.terrain ? this.terrain.toDoc() : null, last?.terrain), plants: same(plants.count ? { ...plants.toDoc() } : null, last?.plants),
    });
  }
  pushUndo() {
    if (this.loading || this.playing) return;
    this.undoStack.push(this.snapshot());
    // every step stores the whole land: keep fewer of them for huge dioramas
    const keep = (this.terrain?.heights.length ?? 0) > 60000 ? 20 : 40;
    while (this.undoStack.length > keep) this.undoStack.shift();
    this.redoStack = [];
  }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  async undo() { await this.restoreFrom(this.undoStack, this.redoStack); }
  async redo() { await this.restoreFrom(this.redoStack, this.undoStack); }
  private async restoreFrom(from: Step[], to: Step[]) {
    const snap = from.pop();
    if (!snap) return;
    this.land.forgetLastGeneration();
    to.push(this.snapshot());
    const s = { ...(JSON.parse(snap.rest) as { env: EnvDoc; actors: ActorDoc[]; biome: string }), terrain: snap.terrain };
    this.garden.pick(null);
    if (s.biome !== this.doc.biome) this.setBiome(s.biome);
    // terrain
    if (s.terrain && this.terrain && this.doc.base.kind === 'terrain') {
      const t = Terrain.fromDoc(s.terrain);
      const { nx, nz, width, depth, strata, seed } = this.terrain;
      if (t.nx !== nx || t.nz !== nz || t.width !== width || t.depth !== depth || t.strata !== strata || t.seed !== seed) {
        // a new size or another land altogether is being undone: swap in the whole terrain
        this.swapTerrain(t);
      } else {
        this.terrain.copy(t);
        this.scenery.setWaterLevel(t.waterLevel);
        t.dispose();
      }
    }
    const { plants } = this.scenery, planted = plants.count ? plants.toDoc() : null;
    if (snap.plants?.data !== planted?.data || JSON.stringify(snap.plants?.kinds) !== JSON.stringify(planted?.kinds)) { if (snap.plants) await plants.restore(snap.plants); else plants.clear(); }
    // env
    const envChanged = JSON.stringify(s.env) !== JSON.stringify(this.doc.env);
    // these are spelled out: the snapshot is JSON, which drops them when they were unset
    if (envChanged) this.setEnv({ ...s.env, backdropOpts: s.env.backdropOpts, forecast: s.env.forecast, water: s.env.water, waves: s.env.waves, clarity: s.env.clarity, flow: s.env.flow, bleach: s.env.bleach, look: s.env.look }, false);
    // actors: reconcile
    const want = new Map(s.actors.map((a) => [a.id, a]));
    for (const a of [...this.actors.values()]) if (!want.has(a.id) && !a.isClone) this.removeActor(a.id, false);
    for (const d of s.actors) {
      const cur = this.actors.get(d.id);
      if (!cur) { const def = getDef(d.asset); if (def) await this.spawn(d, def); continue; }
      const paramsChanged = JSON.stringify(cur.doc.params) !== JSON.stringify(d.params);
      cur.doc = d;
      cur.applyDocTransform();
      if (paramsChanged) await this.rebuildActor(cur);
      this.syncActorLabel(cur);
      cur.followGround(this.worldQuery);
    }
    this.rebuildGroundcover();
    this.emit({ type: 'actors' });
    this.changed();
  }

  /* ================= camera ================= */
  frameCamera(instant = false) {
    if (this.topView) { this.frameTop(instant); return; }
    const b = this.bounds;
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const target = new THREE.Vector3((b.minX + b.maxX) / 2, Math.max(0, (this.terrain?.maxHeight() ?? 2) * 0.25), (b.minZ + b.maxZ) / 2 + d * 0.05);
    const fov = this.camera.fov * Math.PI / 180;
    // in portrait we let the sides crop a little so the diorama fills the screen. A rail on the
    // right (setViewInset) narrows the view the diorama has to fit; a panel along the bottom only
    // lifts the view's centre, since the diorama is wider than it is tall
    const railShare = clamp(1 - this.insetTarget.x / (this.container.clientWidth || 1), 0.4, 1);
    const aspect = Math.max(0.72, this.camera.aspect * railShare);
    const t = 2 * Math.tan(fov / 2);
    // the front corners are nearer the camera than the centre; in square-ish and landscape views
    // (a phone's viewer beside its panel) back off far enough to keep them in frame as well
    const nearEdge = clamp((aspect - 0.85) / 0.35, 0, 1) * (d / 2) * Math.cos(0.5) * 0.8;
    const dist = Math.max(w / aspect / t + nearEdge, (d * 1.15) / t) * 0.98 + d * 0.12;
    const pos = target.clone().add(new THREE.Vector3(0, Math.sin(0.5) * dist, Math.cos(0.5) * dist));
    this.controls.maxDistance = dist * 3;
    if (instant) { this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); }
    else this.flyTo(pos, target, 1.2);
    this.atOverview = true;
  }

  flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 1.2, done?: () => void) {
    this.flight = { from: this.camera.position.clone(), to: pos.clone(), tFrom: this.controls.target.clone(), tTo: target.clone(), t: 0, dur, done };
    this.atOverview = false;
  }

  focusActor(id: string, dur = 1.1, done?: () => void) {
    const a = this.actors.get(id);
    if (a) this.focusOn(a.root.position, a.radius, a.height, dur, done);
  }
  /** flies to something that stands at `p`, as wide and as tall as given (m) */
  focusOn(p: THREE.Vector3, radius: number, h: number, dur = 1.1, done?: () => void) {
    const r = Math.max(radius, h * 0.6);
    const target = p.clone().add(new THREE.Vector3(0, h * 0.5, 0));
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.y < 0.25) dir.y = 0.25;
    dir.normalize();
    // (a cup is looked at from closer by than a fox)
    const dist = clamp(r * 4.2 + Math.min(1.5, r * 3 + 0.4), 0.9, 40);
    this.flyTo(target.clone().addScaledVector(dir, dist), target, dur, done);
  }

  /** glide the camera sideways (same distance and angle, no zoom) so a point sits at the centre of the view */
  centerOn(p: THREE.Vector3, dur = 0.6) {
    const delta = p.clone().sub(this.controls.target);
    if (delta.lengthSq() < 1e-4) return;
    this.flyTo(this.camera.position.clone().add(delta), p.clone(), dur);
  }

  follow(id: string | null) { this.followId = id; }

  /* ================= top view ================= */
  private beforeTop: { pos: THREE.Vector3; target: THREE.Vector3; fov: number; minPolar: number; maxPolar: number } | null = null;
  /** Build mode's map view: straight down, drag to pan, pinch or scroll to zoom */
  setTopView(on: boolean) {
    if (on === this.topView) return;
    const c = this.controls;
    if (on) {
      if (this.walk?.active) return;
      this.beforeTop = { pos: this.camera.position.clone(), target: c.target.clone(), fov: this.camera.fov, minPolar: c.minPolarAngle, maxPolar: c.maxPolarAngle };
      this.topView = true;
      this.camera.fov = 30;
      this.camera.updateProjectionMatrix();
      c.enableRotate = false;
      c.minPolarAngle = 0;
      c.maxPolarAngle = 0;
      c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
      this.frameTop(true);
      this.labels.domElement.style.visibility = 'hidden';
      GROUND_UNIFORMS.uGridOn.value = 1;
    } else {
      this.topView = false;
      c.enableRotate = true;
      c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
      const b = this.beforeTop;
      c.minPolarAngle = b?.minPolar ?? 0;
      c.maxPolarAngle = b?.maxPolar ?? Math.PI * 0.495;
      if (b) {
        this.camera.fov = b.fov;
        this.camera.updateProjectionMatrix();
        this.flyTo(b.pos, b.target, 0.7);
      }
      this.beforeTop = null;
      this.labels.domElement.style.visibility = '';
      GROUND_UNIFORMS.uGridOn.value = 0;
    }
    this.changed(false);
  }
  /** look straight down at the whole diorama */
  frameTop(instant = false) {
    const b = this.bounds;
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const t = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max(d * 1.12 / t, (w * 1.08) / t / Math.max(0.4, this.camera.aspect)) + Math.max(0, this.terrain?.maxHeight() ?? 0);
    const target = new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    // a hair off vertical keeps "up" on screen pointing to the back of the box
    const pos = target.clone().add(new THREE.Vector3(0, dist, dist * 1e-4));
    this.controls.maxDistance = Math.max(this.controls.maxDistance, dist * 2.5);
    if (instant) { this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); }
    else this.flyTo(pos, target, 0.9);
    this.atOverview = true;
  }

  /* ================= diorama size ================= */
  /** grid spacing for a terrain of this size: fine for small boxes, coarser for huge ones */
  static cellFor(width: number, depth: number) { return cellFor(width, depth); }
  /** actors that a smaller size would leave outside the box */
  actorsOutside(width: number, depth: number) {
    return this.actorList.filter((a) => !a.isClone && (Math.abs(a.root.position.x) > width / 2 - 0.3 || Math.abs(a.root.position.z) > depth / 2 - 0.3));
  }
  /** the habitat recipe a biome's land is made from (set by the app, which knows the biomes) */
  static recipeFor: (biome: string) => TerrainRecipe | undefined = () => undefined;
  /** what generated this diorama's land: recorded on new dioramas, worked out for older ones */
  terrainGen(): TerrainGen | undefined {
    const t = this.terrain;
    if (!t) return undefined;
    if (t.gen) return t.gen;
    // (a sea habitat's land need not be a sea floor: it may have been made into dry land)
    const own = Engine.recipeFor(this.doc.biome), r = own && !(isSeaBed(own) && !isSeaFloor(t)) ? own : Engine.recipeFor('blank');
    if (!r) return undefined;
    t.gen = inferGen({ ...r, seed: t.seed }, t.width, t.depth);
    return t.gen;
  }
  /** change the size of the diorama, keeping the land centred: growing adds new land of the same habitat, shrinking crops */
  resizeTerrain(width: number, depth: number) {
    const old = this.terrain;
    if (!old) return;
    this.pushUndo();
    for (const a of this.actorsOutside(width, depth)) this.removeActor(a.id, false);
    const nt = resampleTerrain(old, width, depth, Engine.cellFor(width, depth), this.terrainGen());
    this.swapTerrain(nt);
    if (this.topView) this.frameTop(); else this.frameCamera();
    this.emit({ type: 'actors' });
    this.changed();
  }
  /** replace the terrain object (resize, or undoing one) and everything sized to it */
  swapTerrain(nt: Terrain) {
    // a selected area belongs to the old land's grid
    this.land.clearArea();
    this.scenery.setTerrain(nt);
    if (this.doc.base.kind === 'terrain') this.doc.base.terrain = nt.toDoc();
    this.buildFrame();
    this.applyEnv();
    for (const a of this.actors.values()) { a.followGround(this.worldQuery); this.commitTransform(a); }
    this.rebuildGroundcover(true);
  }

  /* ================= play mode hooks ================= */
  startPlay() {
    this.playing = true;
    this.changed(false);
  }
  stopPlay() {
    this.playing = false;
    this.followId = null;
    this.changed(false);
  }

  /* ================= loop ================= */
  private tick = (_t?: number, frame?: XRFrame) => {
    if (this.disposed) return;
    if (this.xr?.active) this.xr.update(frame);
    this.clock.update();
    const dt = Math.min(0.1, this.clock.getDelta());
    this.time += dt;
    const t = this.time;
    if (this.doc) {
      const env = this.env;
      if (env.daySpeed > 0 && !this.loading) env.time = (env.time + dt * env.daySpeed / 60) % 24;
      this.land.tick(t);
      const live = (this.mode === 'explore' || this.playing) && !this.ambientOff;
      const q = this.worldQuery;
      this.runtime?.tick(dt);
      if (this.endless?.active) {
        this.endless.update(dt, this.camera.position);
      }
      if (this.scenery.large) {
        let slot = 0;
        this.nearby.look(t);
        for (const a of this.actors.values()) { const by = this.nearby.step(a, dt, slot++); if (by) a.update(by, t, q, live); }
      } else for (const a of this.actors.values()) a.update(dt, t, q, live);
      this.placing.update();
      for (const fn of this.onTick) fn(dt, t);
    }
    if (this.flight) {
      const f = this.flight;
      f.t += dt / f.dur;
      const k = f.t >= 1 ? 1 : 1 - Math.pow(1 - f.t, 3);
      this.camera.position.lerpVectors(f.from, f.to, k);
      this.controls.target.lerpVectors(f.tFrom, f.tTo, k);
      if (f.t >= 1) { this.flight = null; f.done?.(); }
    } else if (this.followId) {
      const a = this.actors.get(this.followId);
      if (a) {
        tmpV.copy(a.root.position).add(new THREE.Vector3(0, a.height * 0.5, 0));
        const delta = tmpV.clone().sub(this.controls.target);
        this.controls.target.add(delta);
        this.camera.position.add(delta);
      }
    }
    if (this.walk?.active) this.walk.update(dt);
    else if (!this.xr?.active) this.controls.update();
    this.scenery.atWork = this.mode === 'build' && (!!this.brush.tool || this.topView) && !this.playing;
    if (this.doc) this.scenery.update(dt, t);
    this.updateInset(dt);
    this.scenery.render();
    if (!this.xr?.active) { this.labels.render(this.scene, this.camera); this.declutterLabels(); this.adaptResolution(dt); }
  };

  /**
   * Hide toothpick flags that would overlap a nearer one (crowded phone views, zoomed-out
   * overviews). The selected object and student-written labels win; speech bubbles stay clear.
   * Runs every few frames with a little hysteresis so flags don't flicker while the camera moves.
   */
  private declutterTick = 0;
  private declutterLabels() {
    if (++this.declutterTick % 6) return;
    const cam = this.camera.position;
    const items: { a: Actor; r: DOMRect; key: number; off: boolean }[] = [];
    const taken: DOMRect[] = [];
    for (const a of this.actors.values()) {
      const b = a.bubble?.element;
      if (b && b.style.display !== 'none') { const r = b.getBoundingClientRect(); if (r.width) taken.push(r); }
      const el = a.label?.element;
      // (on a large land only what is near is named; what stands out is named from further away)
      if (el && this.scenery.large) {
        const far = a.root.position.distanceTo(cam), reach = (a.def.category === 'animals' ? 26 : 90) * (this.walk?.active ? 0.8 : 2) * (a.label!.visible ? 1.1 : 1);
        a.label!.visible = a.id === this.selectedId || far < reach;
        if (a.toothpick) a.toothpick.visible = a.label!.visible;
        if (!a.label!.visible) continue;
      }
      if (!el || el.style.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const off = el.classList.contains('dd-flag-off');
      const custom = !!a.doc.label?.text?.trim();
      const key = a.id === this.selectedId ? -1 : a.root.position.distanceTo(cam) * (off ? 1 : 0.8) * (custom ? 0.7 : 1);
      items.push({ a, r, key, off });
    }
    items.sort((x, y) => x.key - y.key);
    for (const it of items) {
      const pad = it.off ? 6 : -3; // a hidden flag needs clear space to come back
      const hit = it.key >= 0 && taken.some((t) => it.r.left < t.right + pad && it.r.right > t.left - pad && it.r.top < t.bottom + pad && it.r.bottom > t.top - pad);
      if (!hit) taken.push(it.r);
      it.a.label!.element.classList.toggle('dd-flag-off', hit);
      if (it.a.toothpick) it.a.toothpick.visible = !hit;
    }
  }

  private slow = 0;
  private adaptResolution(dt: number) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 45) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    const max = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    let pr = this.pixelRatio;
    // (where even the coarsest picture comes too slowly, the water is drawn more simply)
    this.slow = avg > 1 / 32 && pr <= 0.75 && !this.loading ? this.slow + 1 : 0;
    if (this.slow > 2) { this.slow = 0; if (this.scenery.easeOff()) pr = Math.min(max, 1); }
    else if (avg > 1 / 32 && pr > 0.75) pr = Math.max(0.75, pr - 0.25);
    else if (avg < 1 / 55 && pr < max) pr = Math.min(max, pr + 0.25);
    if (pr !== this.pixelRatio) { this.pixelRatio = pr; this.renderer.setPixelRatio(pr); this.resize(); }
  }

  screenshot(): string {
    this.scenery.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    this.resizeObs?.disconnect();
    this.endless?.stop();
    this.clearWorld();
    this.land.dispose();
    this.scenery.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labels.domElement.remove();
  }
}
