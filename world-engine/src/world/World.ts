import * as THREE from 'three';
import { buildModel, buildShell, hasShell, type BuiltModel } from '../assets/builder.ts';
import { getDef } from '../assets/catalog.ts';
import { readSaved } from '../assets/saved.ts';
import { seasonParams } from '../assets/season.ts';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef } from '../assets/types.ts';
import type { WorldDoc } from '../biomes/make.ts';
import { Pace } from '../core/pace.ts';
import { DEFAULT_ENV, type BaseDoc, type EnvDoc, type ItemDoc, type Quality } from '../core/types.ts';
import { clamp, uid } from '../core/util.ts';
import { Gardener } from '../edit/Gardener.ts';
import type { BrushState, FreePlant, LandEvent, LandHost, LandTool } from '../edit/host.ts';
import { LandEditor } from '../edit/LandEditor.ts';
import { Strokes } from '../edit/Strokes.ts';
import type { AreaRect } from '../land/areaShape.ts';
import type { Standing } from '../land/seat.ts';
import type { Terrain } from '../land/Terrain.ts';
import { Life } from '../motion/life.ts';
import { Places, takeAlong, type Holder, type Spot, type Stood } from './Places.ts';
import { expose, draftOf, footingOf, furnish, wantsLevel, wearsAnew, type Placed } from './placed.ts';
import { Scenery } from './Scenery.ts';
import { Sight } from './Sight.ts';
import { Transit } from './Transit.ts';

export interface WorldOptions { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; quality?: Quality }

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** gives a new version of a document the long strings of the last one where nothing changed, so that steps of undo share them */
function sharing<T extends object>(now: T, was: T | null | undefined): T {
  if (was) for (const k of Object.keys(now) as (keyof T)[]) if (typeof now[k] === 'string' && now[k] === was[k]) now[k] = was[k];
  return now;
}

/** something placed in a world: it stands, idles, turns with the wind and rides the waves, and carries what is put on it */
export class Thing implements Placed, Holder {
  readonly root = new THREE.Group();
  readonly def: AssetDef;
  doc: ItemDoc;
  model: BuiltModel | null = null;
  /** on a large land (Sight): the simple shell it is from afar, and the same in full once somebody has come near */
  shell: BuiltModel | null = null;
  full: BuiltModel | null = null;
  /** the time that has passed since it was last moved */
  owed = 0;
  /** it goes along a road or a railway (see Transit) */
  riding = false;
  private life: Life | null = null;
  /** where it stood when what is on it was last taken along */
  readonly stood: Stood = { p: new THREE.Vector3(), yaw: 0, s: 1 };
  constructor(doc: ItemDoc, def: AssetDef) { this.doc = doc; this.def = def; this.root.name = doc.name; this.root.userData.itemId = doc.id; this.take(doc); this.settle(); }
  get id() { return this.doc.id; }
  get raised() { return this.doc.grounded === false; }
  get body() { return this.model?.object ?? this.root; }
  get height() { return (this.model?.height ?? 1) * this.root.scale.y; }
  get radius() { return (this.model?.radius ?? 0.5) * this.root.scale.x; }
  get joints() { return this.model?.joints; }
  settle() { const { stood, root } = this; stood.p.copy(root.position); stood.yaw = root.rotation.y; stood.s = root.scale.x; }
  get moved() { const { stood, root } = this; return stood.yaw !== root.rotation.y || stood.s !== root.scale.x || !stood.p.equals(root.position); }
  /** goes where its document says */
  take(doc: ItemDoc) {
    this.doc = doc;
    this.root.position.set(...doc.pos); this.root.rotation.y = doc.rotY; this.root.scale.setScalar(doc.scale); this.root.visible = !doc.hidden;
  }
  wear(model: BuiltModel) {
    if (this.model) this.root.remove(this.model.object);
    this.life?.rest();
    this.model = model;
    this.root.add(model.object);
    this.life = new Life(model, Math.abs(this.root.position.x * 3.1 + this.root.position.z * 1.7));
  }
  /** comes to be at the height its kind has at its place */
  stand(scenery: Scenery) {
    if (this.raised) return;
    const { position: p, rotation, scale } = this.root, m = this.model;
    p.y = footingOf(this.def, { x: p.x, z: p.z, yaw: rotation.y, lift: this.doc.lift, tall: (m?.height ?? 1) * scale.y, long: (m?.length ?? 0) * scale.x }, scenery).y;
    this.doc.pos = [p.x, p.y, p.z];
  }
  update(dt: number, t: number, scenery: Scenery) {
    const { model: m, root } = this;
    if (!m) return;
    this.life!.step(dt, t, { yaw: root.rotation.y, x: root.position.x, z: root.position.z });
    const f = this.def.water === 'surface' && !this.raised ? scenery.afloat(this, root.position.x, root.position.z, clamp(m.radius * root.scale.x * 0.7, 0.15, 5)) : null;
    if (!f || f.y < scenery.groundAt(root.position.x, root.position.z) + draftOf(this.def, this.height)) return;
    const s = Math.sin(root.rotation.y), c = Math.cos(root.rotation.y), k = Math.min(1, dt * 12);
    root.position.y = f.y;
    m.object.rotation.x += (-Math.atan(f.sx * s + f.sz * c) - m.object.rotation.x) * k;
    m.object.rotation.z += (Math.atan(f.sx * c - f.sz * s) - m.object.rotation.z) * k;
  }
}

/**
 * A world an app can open, draw, change and save: the land with its water, sky and weather (Scenery), the tools that
 * shape and plant it (edit/), and the things placed in it.
 *
 *     const world = new World({ renderer, scene, camera });
 *     await world.open(makeWorld(BIOME_BY_ID.forest, { start: 'example' }).world);
 *     renderer.setAnimationLoop((ms) => world.frame(ms / 1000));
 *
 * An app that keeps the things placed in its worlds itself, or that has its own undo, overrides what is said of them
 * here: placed, items, standing, reground, setFree, pushUndo, dropUndo.
 */
export class World implements LandHost {
  readonly scenery: Scenery;
  readonly land: LandEditor;
  readonly garden: Gardener;
  readonly strokes: Strokes;
  readonly brush: BrushState = { tool: null, radius: 2.5, strength: 0.06, ground: -1 };
  readonly things = new Map<string, Thing>();
  /** where things go when they are put down: on the ground, on a table, on a wall, under a ceiling */
  readonly places: Places<Thing>;
  /** whether its trains and cars go along their ways; while an app turns this off each of them is at its own place */
  alive = true;
  /** the world's document; `base` and the places of things are brought up to date by toDoc() */
  doc!: WorldDoc;
  quality: Quality;
  /** set by the app: something changed (`persist`: and is worth saving), the land was edited, and words for the user */
  onChange?: (persist: boolean) => void;
  onLand?: (e: LandEvent) => void;
  onToast?: (text: string) => void;
  private steps: WorldDoc[] = [];
  private undone: WorldDoc[] = [];
  private last: WorldDoc | null = null;
  private clock = 0;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly pace = new Pace();
  /** the most pixels the app has asked for, for each of the page's */
  private finest = 0;
  /** goes up with every world that is opened: what was still being built for the one before is dropped */
  private run = 0;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sight = new Sight();
  private readonly transit: Transit<Thing>;
  private turn = 0;
  private finishing = false;

  constructor({ quality = 'medium', ...o }: WorldOptions) {
    this.quality = quality;
    this.renderer = o.renderer;
    this.camera = o.camera;
    this.scenery = new Scenery({ ...o, quality, staged: true });
    furnish(this.scenery, () => this.placed());
    this.scenery.onNight = (lamps) => { for (const p of this.placed()) p.model?.setNight?.(lamps); };
    this.scenery.onWeather = (weather) => { this.doc.env.weather = weather; this.changed(false); };
    this.transit = new Transit<Thing>(this.scenery);
    this.land = new LandEditor(this);
    this.garden = new Gardener(this);
    this.strokes = new Strokes(this);
    this.places = new Places<Thing>({
      holders: () => this.shown,
      ridersOf: (t) => this.ridersOf(t),
      groundAt: (x, z) => this.scenery.groundAt(x, z),
      groundUnder: (ray) => this.scenery.groundUnder(ray),
      land: () => ({ bounds: this.scenery.bounds, waterAt: (x, z) => this.scenery.waterAt(x, z), trees: this.garden.trees() }),
    });
  }
  get terrain() { return this.scenery.terrain; }
  get env() { return this.doc.env; }

  /* ================= opening and saving ================= */
  async open(doc: WorldDoc) {
    const run = ++this.run;
    this.clear();
    this.doc = { ...doc, env: { ...DEFAULT_ENV, ...doc.env } };
    this.scenery.habitat = doc.biome;
    await this.scenery.load(doc.base, this.env);
    for (const item of doc.items) { if (run !== this.run) return; await this.put(plain(item)); }
    if (run !== this.run) return;
    this.steps = []; this.undone = []; this.last = null;
    this.scenery.rebuildCover(true);
    this.changed(false);
  }
  /** the world as it is now, to save */
  toDoc(): WorldDoc {
    const { terrain, plants } = this.scenery, { base } = this.doc, was = this.last?.base.kind === 'terrain' ? this.last.base : null;
    const now: BaseDoc = !terrain ? base : { kind: 'terrain', terrain: sharing(terrain.toDoc(), was?.terrain), ...(plants.count ? { plants: sharing({ ...plants.toDoc() }, was?.plants) } : {}), ...(base.kind === 'terrain' && base.ways ? { ways: base.ways } : {}) };
    return (this.last = { biome: this.doc.biome, base: now, env: plain(this.env), items: this.items().map(plain) });
  }
  /** brings the world to another state of itself (a step undone, a newer version of its document): only what is different is made anew */
  async show(doc: WorldDoc) {
    const { base } = doc, own = this.doc.base, { scenery } = this;
    if (base.kind !== own.kind || (base.kind === 'asset' && own.kind === 'asset' && base.asset !== own.asset)) { await this.open(doc); return; }
    this.land.forgetLastGeneration();
    this.garden.pick(null);
    this.setBiome(doc.biome);
    if (base.kind === 'terrain') {
      const other = scenery.reshape(base.terrain);
      if (other) this.setLand(other);
      await scenery.replant(base.plants ?? null);
    } else if (own.kind === 'asset' && JSON.stringify(base.params) !== JSON.stringify(own.params)) await scenery.setTile(base.params);
    this.doc.base = base;
    this.setEnv({ ...(Object.fromEntries(Object.keys(this.env).map((k) => [k, undefined])) as Partial<EnvDoc>), ...DEFAULT_ENV, ...doc.env }, false);
    await this.showItems(doc.items);
    this.reground(null, false);
    scenery.moved(); scenery.rebuildCover();
    this.changed();
  }
  protected async showItems(items: ItemDoc[]) {
    const want = new Set(items.map((i) => i.id));
    for (const id of [...this.things.keys()]) if (!want.has(id)) this.drop(id);
    for (const item of items) {
      const doc = plain(item), t = this.things.get(doc.id), same = t && JSON.stringify(t.doc.params) === JSON.stringify(doc.params);
      if (!t) await this.put(doc); else { t.take(doc); if (!same) await this.build(t); t.settle(); }
    }
  }
  clear() {
    for (const id of [...this.things.keys()]) this.drop(id);
    this.land.clearArea();
    this.scenery.clear();
  }
  dispose() {
    this.run++;
    this.clear();
    this.land.dispose();
    this.scenery.dispose();
  }

  /* ================= every frame ================= */
  update(dt: number, t: number) {
    if (!this.doc) return;
    if (this.env.daySpeed > 0) this.env.time = (this.env.time + (dt * this.env.daySpeed) / 60) % 24;
    this.land.tick(t);
    this.transit.step(this.things.values(), this.doc.base, dt, this.alive);
    if (this.scenery.large) this.updateFar(dt, t); else for (const thing of this.things.values()) thing.update(dt, t, this.scenery);
    for (const thing of this.things.values()) if (thing.doc.on) { const on = this.things.get(thing.doc.on); if (on?.moved) this.carry(on); }
    this.scenery.atWork = !!this.brush.tool;
    this.scenery.update(dt, t);
  }
  /** the same on a land too large to see all of it closely: what looks small is moved less often, and drawn more simply */
  private updateFar(dt: number, t: number) {
    const { sight, scenery } = this;
    sight.look(this.camera, t);
    if (++this.turn % 10 === 0) this.tend(t);
    let n = 0;
    for (const thing of this.things.values()) {
      const { model, root, def } = thing;
      if (!model) continue;
      thing.owed += dt;
      if ((this.turn + n++) % sight.every(model, root.position, thing.radius, def.category === 'animals')) continue;
      thing.update(Math.min(thing.owed, 0.25), t, scenery);
      thing.owed = 0;
    }
  }
  /** shows each building as its distance asks; one more that somebody is near is built in full, or the next one while the camera rests */
  private tend(t: number) {
    const { sight } = this;
    let next: Thing | null = null, nearest = Infinity;
    for (const thing of this.things.values()) {
      const { shell, full, root: { position }, radius } = thing;
      if (!shell) continue;
      const near = sight.near(position, radius, this.quality, thing.model === full), d = sight.from(position, radius);
      this.wear(thing, (near && full) || shell);
      if (!full && (near || t - sight.moved > 1.2) && d < nearest) { nearest = d; next = thing; }
    }
    if (next && !this.finishing) { this.finishing = true; void this.buildFull(next).finally(() => { this.finishing = false; }); }
  }
  private wear(thing: Thing, model: BuiltModel) {
    if (thing.model === model) return;
    thing.wear(model);
    model.setNight?.(this.scenery.lamps);
  }
  /** builds in full what was only a shell (a village is seen from many sides at once: its houses take one step less detail than a single one would) */
  private async buildFull(thing: Thing) {
    const { shell, doc } = thing, model = await this.built(thing, this.quality === 'high' ? 'medium' : 'low');
    if (this.things.get(doc.id) !== thing || thing.shell !== shell) return;
    if (model) { thing.full = model; expose(this.scenery, thing.def, model); } else thing.shell = null;
  }
  /** before a picture is taken of a large land: all that the camera is near to is there in full */
  async closeUp() {
    if (!this.scenery.large) return;
    const { sight } = this;
    this.camera.updateMatrixWorld();
    sight.look(this.camera, this.clock);
    for (const thing of [...this.things.values()]) {
      if (!thing.shell || !sight.near(thing.root.position, thing.radius, this.quality)) continue;
      if (!thing.full) await this.buildFull(thing);
      if (thing.full) this.wear(thing, thing.full);
    }
  }
  /** draws it on the screen, or `into` a picture for the app's own effects (see Scenery.render) */
  draw(into: THREE.WebGLRenderTarget | null = null) { this.scenery.render(into); }
  /**
   * One frame at a time (s), for an app with a loop of its own and nothing to do between the two. Where frames come too
   * slowly it draws fewer pixels than the app has set, and then simpler water.
   */
  frame(t: number) {
    const dt = clamp(t - this.clock, 0, 0.1), { renderer } = this, ratio = renderer.getPixelRatio();
    this.clock = t;
    this.update(dt, t);
    this.draw();
    this.finest = Math.max(this.finest, ratio);
    const next = this.pace.step(dt, ratio, this.finest, () => this.scenery.easeOff());
    if (next !== ratio) renderer.setPixelRatio(next);
  }

  /* ================= the things placed in it ================= */
  placed(): Iterable<Placed> { return this.things.values(); }
  private get shown() { return [...this.things.values()].filter((t) => t.model && t.root.visible); }
  /** what stands or hangs on something */
  ridersOf(t: Thing): Thing[] { return [...this.things.values()].filter((o) => o.doc.on === t.id); }
  /** takes along what stands on something that has moved; `keep`: that is their place from now on */
  private carry(t: Thing, keep = false) {
    if (!t.moved) return;
    for (const o of this.ridersOf(t)) {
      takeAlong(o.root, t.stood, t.root);
      if (keep) { o.doc.pos = o.root.position.toArray(); o.doc.rotY = o.root.rotation.y; }
      this.carry(o, keep);
    }
    t.settle();
  }
  /** something comes to stand on `t`: where that is now (a boat in the waves), with all it stands on and all they carry, is their place */
  private hold(t: Thing) {
    const below = this.things.get(t.doc.on ?? ''), keep = (o: Thing) => {
      this.carry(o);
      o.doc.pos = o.root.position.toArray(); o.doc.rotY = o.root.rotation.y;
      this.ridersOf(o).forEach(keep);
    };
    if (below) this.hold(below); else keep(t);
  }
  /** the thing that a ray through the screen meets, unless the land is in front of it */
  thingUnder(ray: THREE.Raycaster): Thing | null {
    const ground = this.scenery.groundUnder(ray), [hit] = ray.intersectObjects(this.shown.map((t) => t.root), true);
    if (!hit || (ground && ground.distanceTo(ray.ray.origin) < hit.distance)) return null;
    for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o.userData.itemId) return this.things.get(o.userData.itemId as string) ?? null;
    return null;
  }
  /** how something of a kind is written down that stands at a spot (see Places) */
  private standsAt(def: AssetDef, spot: Spot<Thing>, k = 1): Pick<ItemDoc, 'pos' | 'lift' | 'grounded'> & Pick<Partial<ItemDoc>, 'on' | 'rotY'> {
    if (spot.on) this.hold(spot.on);
    const { x, y, z, lift, on, rotY } = this.places.pose(def, spot, k);
    return { pos: [x, y, z], lift, grounded: !on, on: on?.id, ...(rotY === undefined ? {} : { rotY }) };
  }
  /**
   * Where something new goes near a point when nobody says where: on `chosen` (a table, a shelf …) if that has room for it,
   * on the nearest wall, or on free ground that suits it.
   */
  spotFor(asset: string, near: { x: number; z: number }, chosen?: Thing | null): Spot<Thing> | null {
    const def = getDef(asset);
    if (!def) return null;
    const spot = this.places.near(def, new THREE.Vector3(near.x, this.scenery.groundAt(near.x, near.z) + 1.5, near.z), chosen), { x, z } = spot?.point ?? this.places.freeNear(def, near) ?? near;
    return spot ?? this.places.onGround(def, x, z);
  }
  /**
   * Places something new: at a point of the ground, at the height that its kind has there (unless `own` says that it is
   * raised), or at a spot that `places` found. A building gets level ground under it.
   */
  async add(asset: string, at: { x: number; z: number } | Spot<Thing>, own: Partial<ItemDoc> = {}): Promise<Thing | null> {
    const def = getDef(asset);
    if (!def) return null;
    this.pushUndo();
    const spot = 'point' in at ? at : this.places.onGround(def, at.x, at.z);
    const item: ItemDoc = { id: uid('i'), asset, name: def.name, params: {}, rotY: 0, scale: 1, ...this.standsAt(def, spot, own.scale), ...own }, box = item.grounded && wantsLevel(def) ? boxOf(asset) : null;
    if (box) this.land.levelUnder(box, { x: item.pos[0], z: item.pos[2], yaw: item.rotY, k: item.scale });
    const thing = await this.put(item);
    this.touched();
    return thing;
  }
  /** changes something: its settings, its place, its size, its name; what stands on it goes along */
  async change(id: string, patch: Partial<Omit<ItemDoc, 'id' | 'asset'>>) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.pushUndo();
    const doc: ItemDoc = { ...thing.doc, ...plain(patch) };
    if ('on' in patch && !patch.on) delete doc.on;
    thing.take(doc);
    if (patch.params) await this.build(thing); else thing.stand(this.scenery);
    this.carry(thing, true);
    this.touched();
  }
  /** puts something at another spot that `places` found */
  async move(id: string, spot: Spot<Thing>) {
    const thing = this.things.get(id);
    if (thing) await this.change(id, this.standsAt(thing.def, spot, thing.doc.scale));
  }
  /** takes something out, with what stands or hangs on it */
  remove(id: string) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.pushUndo();
    const out = (t: Thing) => { for (const o of this.ridersOf(t)) out(o); this.drop(t.id); };
    out(thing);
    this.touched();
  }
  private touched() { this.scenery.moved(); this.scenery.rebuildCover(); this.changed(); }
  private async put(saved: ItemDoc): Promise<Thing | null> {
    const doc = readSaved(saved), def = getDef(doc.asset);
    if (!def) return null;
    const thing = new Thing(doc, def);
    this.things.set(doc.id, thing);
    this.scenery.group.add(thing.root);
    await this.build(thing);
    return thing;
  }
  /** a thing's model; without a `quality` its shell */
  private built({ def, doc }: Thing, quality?: Quality): Promise<BuiltModel | null> {
    const params = { ...seasonParams(def, this.env.season), ...doc.params }, { trueScale } = this.env;
    return (quality ? buildModel(def, params, quality, trueScale) : buildShell(def, params, trueScale)).catch((e) => { console.error('Could not build', def.id, e); return null; });
  }
  private async build(thing: Thing) {
    const { def, doc } = thing, far = this.scenery.large && hasShell(def), model = await this.built(thing, far ? undefined : this.quality);
    if (!model || this.things.get(doc.id) !== thing) return;
    thing.shell = far ? model : null; thing.full = null;
    thing.wear(model);
    expose(this.scenery, def, model);
    model.setNight?.(this.scenery.lamps);
    if (!thing.riding) thing.stand(this.scenery);
  }
  private drop(id: string) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.things.delete(id);
    // (its shapes and colours are shared by all of its kind: they stay)
    this.scenery.group.remove(thing.root);
  }

  /* ================= what the land's tools ask for ================= */
  standing(): Standing[] { return [...this.things.values()].filter((t) => t.doc.lift < 0.6 && t.def.category !== 'sky' && !t.riding).map(({ root: r, model }) => ({ x: r.position.x, z: r.position.z, r: Math.max(0.3, (model?.radius ?? 0.5) * r.scale.x * 0.85) })); }
  items(): ItemDoc[] { return [...this.things.values()].map((t) => t.doc); }
  reground(area: AreaRect | null, _keep: boolean) {
    for (const t of this.things.values()) {
      if (t.riding) continue;
      const { x, z } = t.root.position;
      if (!area || (x > area.minX && x < area.maxX && z > area.minZ && z < area.maxZ)) t.stand(this.scenery);
      this.carry(t, true);
    }
  }
  async setFree(p: FreePlant) {
    const def = getDef(p.asset);
    if (!def) return;
    const thing = await this.put({ id: uid('i'), asset: p.asset, name: def.name, params: p.params, pos: [p.x, p.y, p.z], rotY: p.turn, scale: p.size, lift: 0, grounded: true }), k = thing?.model?.exhibitScale;
    // (shown larger than life, it would outgrow the size it was planted at)
    if (thing && k && k !== 1) thing.take({ ...thing.doc, scale: p.size / k });
  }
  /** takes up a tool for the land (null: puts it away) */
  setTool(tool: LandTool | null) {
    this.brush.tool = tool;
    this.land.hidePreview();
    this.garden.pick(null);
    if (tool === 'plant') this.garden.ready();
    if (tool !== 'area') this.land.clearArea();
    this.changed(false);
  }
  setBiome(id: string) { this.doc.biome = id; this.scenery.habitat = id; }
  /** changes the sky, the weather, the water, the box or the look; choosing a weather ends a forecast that was running */
  setEnv(patch: Partial<EnvDoc>, recordUndo = true) {
    if (recordUndo) this.pushUndo();
    const { env } = this, prev = { ...env };
    Object.assign(env, patch);
    if (patch.weather !== undefined && !('forecast' in patch)) delete env.forecast;
    for (const k of Object.keys(env) as (keyof EnvDoc)[]) if (env[k] === undefined) delete env[k];
    this.scenery.changed(prev);
    for (const t of this.things.values()) if (env.trueScale !== prev.trueScale || wearsAnew(t.def, env, prev)) void this.build(t);
    if (recordUndo) this.changed();
  }
  async layLand(biome: string, base: Extract<BaseDoc, { kind: 'terrain' }>, env: Partial<EnvDoc>) {
    this.pushUndo();
    if (!this.terrain) { const now = this.toDoc(), { steps, undone } = this; await this.open({ ...now, biome, base, env: { ...now.env, ...env } }); this.steps = steps; this.undone = undone; this.changed(); return; }
    this.scenery.plants.clear();
    this.setBiome(biome);
    const other = this.scenery.reshape(base.terrain);
    this.doc.base = base;
    if (other) this.setLand(other);
    this.setEnv(env, false);
    if (base.plants) await this.scenery.replant(base.plants);
    this.reground(null, true);
    this.changed();
  }
  /** swaps in another land */
  private setLand(t: Terrain) {
    this.land.clearArea();
    this.scenery.setTerrain(t);
    this.scenery.buildFrame();
    this.scenery.apply();
    this.reground(null, true);
    this.scenery.moved();
    this.scenery.rebuildCover(true);
  }
  changed(persist = true) { this.onChange?.(persist); }
  emit(e: LandEvent) { this.onLand?.(e); }
  toast(text: string) { this.onToast?.(text); }

  /* ================= undo ================= */
  pushUndo() {
    this.steps.push(this.toDoc());
    if (this.steps.length > 40) this.steps.shift();
    this.undone = [];
  }
  dropUndo() { this.steps.pop(); }
  get canUndo() { return this.steps.length > 0; }
  get canRedo() { return this.undone.length > 0; }
  private going: Promise<void> = Promise.resolve();
  undo() { return this.after(() => this.go(this.steps, this.undone)); }
  redo() { return this.after(() => this.go(this.undone, this.steps)); }
  /** one step after another: asked for while the one before is still being shown, it would write down half a world */
  private after(step: () => Promise<void>) { return (this.going = this.going.catch(() => {}).then(step)); }
  private async go(from: WorldDoc[], to: WorldDoc[]) {
    const doc = from.pop();
    if (!doc) return;
    to.push(this.toDoc());
    const { steps, undone } = this;
    await this.show(doc);
    // (a world that had to be opened anew keeps its history)
    this.steps = steps; this.undone = undone;
  }
}
