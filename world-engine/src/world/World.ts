import * as THREE from 'three';
import { buildModel, type BuiltModel } from '../assets/builder.ts';
import { getDef } from '../assets/catalog.ts';
import { readSaved } from '../assets/saved.ts';
import { seasonParams } from '../assets/season.ts';
import type { AssetDef } from '../assets/types.ts';
import type { WorldDoc } from '../biomes/make.ts';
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
import { expose, footingOf, furnish, liftOf, wearsAnew, type Placed } from './placed.ts';
import { Scenery } from './Scenery.ts';

export interface WorldOptions { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; quality?: Quality }

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** gives a new version of a document the long strings of the last one where nothing changed, so that steps of undo share them */
function sharing<T extends object>(now: T, was: T | null | undefined): T {
  if (was) for (const k of Object.keys(now) as (keyof T)[]) if (typeof now[k] === 'string' && now[k] === was[k]) now[k] = was[k];
  return now;
}

/** something placed in a world: it stands, idles, turns with the wind and rides the waves */
export class Thing implements Placed {
  readonly root = new THREE.Group();
  readonly def: AssetDef;
  doc: ItemDoc;
  model: BuiltModel | null = null;
  private life: Life | null = null;
  constructor(doc: ItemDoc, def: AssetDef) { this.doc = doc; this.def = def; this.root.name = doc.name; this.root.userData.itemId = doc.id; this.take(doc); }
  get raised() { return this.doc.grounded === false; }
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
    if (!f) return;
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
  /** goes up with every world that is opened: what was still being built for the one before is dropped */
  private run = 0;

  constructor({ quality = 'medium', ...o }: WorldOptions) {
    this.quality = quality;
    this.scenery = new Scenery({ ...o, quality, staged: true });
    furnish(this.scenery, () => this.placed());
    this.scenery.onNight = (lamps) => { for (const p of this.placed()) p.model?.setNight?.(lamps); };
    this.scenery.onWeather = (weather) => { this.doc.env.weather = weather; this.changed(false); };
    this.land = new LandEditor(this);
    this.garden = new Gardener(this);
    this.strokes = new Strokes(this);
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
    const now: BaseDoc = !terrain ? base : { kind: 'terrain', terrain: sharing(terrain.toDoc(), was?.terrain), ...(plants.count ? { plants: sharing({ ...plants.toDoc() }, was?.plants) } : {}) };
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
      if (!t) await this.put(doc); else { t.take(doc); if (!same) await this.build(t); }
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
    for (const thing of this.things.values()) thing.update(dt, t, this.scenery);
    this.scenery.atWork = !!this.brush.tool;
    this.scenery.update(dt, t);
  }
  /** draws it on the screen, or `into` a picture for the app's own effects (see Scenery.render) */
  draw(into: THREE.WebGLRenderTarget | null = null) { this.scenery.render(into); }
  /** one frame at a time (s), for an app that has nothing to do between the two */
  frame(t: number) { const dt = clamp(t - this.clock, 0, 0.1); this.clock = t; this.update(dt, t); this.draw(); }

  /* ================= the things placed in it ================= */
  placed(): Iterable<Placed> { return this.things.values(); }
  /** places something new: at the height that its kind has there, unless `own` says that it is raised */
  async add(asset: string, at: { x: number; z: number }, own: Partial<ItemDoc> = {}): Promise<Thing | null> {
    const def = getDef(asset);
    if (!def) return null;
    this.pushUndo();
    const thing = await this.put({ id: uid('i'), asset, name: def.name, params: {}, pos: [at.x, this.scenery.groundAt(at.x, at.z), at.z], rotY: 0, scale: 1, lift: liftOf(def), grounded: true, ...own });
    this.touched();
    return thing;
  }
  /** changes something: its settings, its place, its size, its name */
  async change(id: string, patch: Partial<Omit<ItemDoc, 'id' | 'asset'>>) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.pushUndo();
    thing.take({ ...thing.doc, ...plain(patch) });
    if (patch.params) await this.build(thing); else thing.stand(this.scenery);
    this.touched();
  }
  remove(id: string) {
    if (!this.things.has(id)) return;
    this.pushUndo();
    this.drop(id);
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
  private async build(thing: Thing) {
    const { def, doc } = thing, model = await buildModel(def, { ...seasonParams(def, this.env.season), ...doc.params }, this.quality, this.env.trueScale).catch((e) => { console.error('Could not build', def.id, e); return null; });
    if (!model || this.things.get(doc.id) !== thing) return;
    thing.wear(model);
    expose(this.scenery, def, model);
    model.setNight?.(this.scenery.lamps);
    thing.stand(this.scenery);
  }
  private drop(id: string) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.things.delete(id);
    // (its shapes and colours are shared by all of its kind: they stay)
    this.scenery.group.remove(thing.root);
  }

  /* ================= what the land's tools ask for ================= */
  standing(): Standing[] { return [...this.things.values()].filter((t) => t.doc.lift < 0.6 && t.def.category !== 'sky').map(({ root: r, model }) => ({ x: r.position.x, z: r.position.z, r: Math.max(0.3, (model?.radius ?? 0.5) * r.scale.x * 0.85) })); }
  items(): ItemDoc[] { return [...this.things.values()].map((t) => t.doc); }
  reground(area: AreaRect | null, _keep: boolean) {
    for (const t of this.things.values()) { const { x, z } = t.root.position; if (!area || (x > area.minX && x < area.maxX && z > area.minZ && z < area.maxZ)) t.stand(this.scenery); }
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
  async undo() { await this.go(this.steps, this.undone); }
  async redo() { await this.go(this.undone, this.steps); }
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
