// Developer harness: renders a biome directly without the UI (used for automated visual checks).
import { Engine } from './engine/Engine';
import { WalkMode } from './engine/WalkMode';
import { newDocById } from './biomes/factory';
import type { Quality } from './engine/types';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { scenarioById } from 'world-engine/sky/forecast';

Engine.recipeFor = (b) => BIOME_BY_ID[b]?.terrain;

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
const biome = params.get('biome') || 'forest';
const doc = newDocById(biome, q, { model: params.get('starter') === null });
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
const frame = params.get('frame');
if (frame) doc.env.frame = frame as any;
const time = params.get('time');
if (time) doc.env.time = Number(time);
if (params.get('labels')) doc.env.labels = true;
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
  if (focus) {
    const a = engine.actorList.find((x) => x.def.id.includes(focus));
    if (a) { engine.ambientOff = true; engine.focusActor(a.id, 0.01); }
  }
}).catch((e) => console.error('LOAD FAILED', e));
