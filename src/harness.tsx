// Developer harness: renders a biome directly without the UI (used for automated visual checks).
import { Engine } from './engine/Engine';
import { WalkMode } from './engine/WalkMode';
import { newDocById } from './biomes/factory';
import { regionDoc } from './biomes/region';
import type { Quality } from './engine/types';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { scenarioById } from 'world-engine/sky/forecast';
import { makeRegion } from 'world-engine/region/make';
import { planFor } from 'world-engine/region/places';
import { packPlants } from 'world-engine/region/plants';
import { photosOf } from 'world-engine/materials/photos.mjs';

Engine.recipeFor = (b) => BIOME_BY_ID[b]?.unsaved ?? BIOME_BY_ID[b]?.terrain;

const root = document.getElementById('root')!;
root.style.position = 'relative';
const params = new URLSearchParams(location.search);
const q = (params.get('q') as Quality) || 'medium';
const engine = new Engine(root, q);
(window as any).__engine = engine;
engine.on((e) => { if (e.type === 'toast') console.log('TOAST', e.text); if (e.type === 'loaded') (window as any).__loaded = true; });
// (?still=1 draws nothing until everything is built: many times faster where frames are drawn in software)
if (params.get('still')) {
  const draw = engine.renderer.render.bind(engine.renderer);
  engine.renderer.render = (scene, camera) => { if (scene !== engine.scene || (window as any).__loaded) draw(scene, camera); };
}
// (await __settled() before a picture: the photographs of what is in view have arrived; nothing is drawn meanwhile)
(window as any).__settled = async (most = 50000) => {
  const r = engine.renderer, photos = photosOf(r), draw = r.render, t0 = performance.now(), frames = async () => { for (let i = 0; i < 2; i++) await new Promise((f) => requestAnimationFrame(f)); };
  await frames();
  while (photos.coming.size && performance.now() - t0 < most) {
    r.render = (scene, camera) => { if (scene !== engine.scene) draw.call(r, scene, camera); };
    await Promise.race([photos.whenReady(), new Promise((f) => setTimeout(f, most))]);
    r.render = draw;
    await frames();
  }
  return Math.round(performance.now() - t0);
};
const biome = params.get('biome') || 'forest';
// ?region=vale&seed=3&size=256 makes a large environment (&bare=1 leaves out what stands in it)
// ?box=96x64 gives the land another size
const region = params.get('region'), size = Number(params.get('size') || 256), box = params.get('box')?.split('x').map(Number);
const doc = region ? regionDoc(makeRegion(planFor(region, { seed: Number(params.get('seed') || 1), width: size, depth: size, ...JSON.parse(params.get('plan') || '{}') })).region) : newDocById(biome, q, { model: params.get('starter') === null, plants: params.get('starter') === 'plants', land: params.get('land') ?? undefined, size: box ? { width: box[0], depth: box[1] } : undefined });
if (params.get('bare')) doc.actors = [];
// ?plants=tree/oak,tree/birch&gap=12 stands one of each in a row on level ground, drawn as a large environment draws them
const plants = params.get('plants')?.split(',');
if (plants) {
  const gap = Number(params.get('gap') || 12), row = newDocById('blank', q, { size: { width: 140, depth: 90 } });
  doc.base = row.base; doc.actors = []; doc.env = { ...row.env, frame: 'open' };
  if (doc.base.kind === 'terrain') doc.base.plants = packPlants(plants.map((asset) => ({ asset })), plants.map((_, i) => ({ x: (i - (plants.length - 1) / 2) * gap, z: 0, kind: i, turn: 0.6 * i, size: 1, tone: 0.5 })), 140, 90);
}
const lineup = params.get('lineup');
if (lineup) {
  const ids = lineup.split(',');
  doc.actors = [];
  doc.env.labels = true;
  const gap = Number(params.get('gap') || 2.6);
  ids.forEach((id, i) => {
    const x = (i - (ids.length - 1) / 2) * gap, z = 4;
    doc.actors.push({ id: 'l' + i, asset: id, name: id.split('/')[1], params: {}, pos: [x, 0, z], rotY: 0, scale: 1, lift: 0, grounded: true, label: { show: true } });
  });
}
// ?real=1 shows it in photographs, ?real=0 in plain colours (left out: as a new diorama is on this quality)
if (params.get('real') === '1') doc.env.look = 'real'; else if (params.get('real')) delete doc.env.look;
const frame = params.get('frame');
if (frame) doc.env.frame = frame as any;
const time = params.get('time');
if (time) doc.env.time = Number(time);
if (params.get('labels')) doc.env.labels = params.get('labels') !== '0';
for (const k of ['season', 'weather', 'backdrop'] as const) { const x = params.get(k); if (x) (doc.env as any)[k] = x; }
const forecast = params.get('forecast');
if (forecast) { const f = scenarioById(forecast); if (f) { doc.env.forecast = { name: f.name, place: f.place, keys: f.keys }; if (time === null) doc.env.time = f.start; } }
const opts = params.get('backdropOpts');
if (opts) doc.env.backdropOpts = JSON.parse(opts);
engine.walk = new WalkMode(engine);
engine.load(doc).then(() => {
  // ?walk=1 stands in the diorama, ?walk=roam in the land around it
  const walk = params.get('walk');
  if (walk) engine.walk!.enter(1.6, { endless: walk === 'roam' });
  const focus = params.get('focus');
  // ?look=x,y,z,tx,ty,tz puts the eye at one point, looking at another; heights are above the ground there
  const look = params.get('look')?.split(',').map(Number);
  if (look) {
    engine.camera.position.set(look[0], engine.groundAt(look[0], look[2]) + look[1], look[2]);
    engine.controls.maxDistance = 2000;
    engine.controls.target.set(look[3], engine.groundAt(look[3], look[5]) + look[4], look[5]);
    engine.controls.update();
  }
  // ?road=0.4 stands on a region's main road, that share of the way along it, looking on (?road=0.4,1: looking back; a third number picks another road)
  const road = params.get('road')?.split(',').map(Number), path = road && doc.region?.roads[road[2] ?? 0]?.path;
  if (path) {
    const at = (k: number) => path[Math.max(0, Math.min(path.length - 1, Math.round(k * (path.length - 1))))], step = 14 / path.length * (road[1] ? -1 : 1), [x, z] = at(road[0]), [tx, tz] = at(road[0] + step);
    engine.camera.position.set(x, engine.groundAt(x, z) + 1.7, z);
    engine.controls.maxDistance = 2000;
    engine.controls.target.set(tx, engine.groundAt(tx, tz) + 1.5, tz);
    engine.controls.update();
  }
  // ?pass=40: the trains and cars of a region have been going about for so many seconds, and stand still for the picture
  if (params.has('pass')) { engine.goOn(0, false); for (let t = Number(params.get('pass')); t > 0; t -= 0.05) engine.goOn(0.05); engine.goOn = () => {}; }
  if (focus) {
    const a = engine.actorList.find((x) => x.def.id.includes(focus));
    if (a) { engine.ambientOff = true; engine.focusActor(a.id, 0.01); }
  }
}).catch((e) => console.error('LOAD FAILED', e));
