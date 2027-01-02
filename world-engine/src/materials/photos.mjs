import * as THREE from 'three';
import { held, learn, MATERIALS, NUMBERS, onRetired, rowOf } from './library.mjs';
import { builtFor, builtForAll, enter, FIXED, PARTS, planOf, ROWS, SCATTERED, wayIn, wayOf } from './spread.mjs';

/**
 * The pictures of the materials on the graphics card. Each renderer has two stacks of them, one layer for each material
 * in use: the colour (with the height of the surface beside it), and the way it leans, its roughness and its shade. A
 * material is fetched the first time something made of it is drawn, and shows in its plain colour until it is there:
 * photographs and the generated materials that the engine itself wears come as files, all others are made on the spot
 * (maker.mjs). The pictures are unpacked by drawing them into their layer, so nothing waits for the processor and no
 * copy stays in memory. Where more are shown at a time than there are layers, those that cover little show the nearest
 * to them that is there, in their own colour.
 */

/** picture sizes (colour, relief) in pixels, the most layers kept, how finely a picture seen at a slant is read, in how many steps its depth is followed (0 not at all), and whether loose materials are spread from several places at once */
const TIERS = {
  high: { colour: 1024, maps: 512, layers: 64, slant: 8, steps: 20, loose: true },
  medium: { colour: 512, maps: 512, layers: 80, slant: 4, steps: 10, loose: true },
  low: { colour: 256, maps: 256, layers: 80, slant: 1, steps: 0, loose: false },
};
/** how long (ms of `clock`) what was shown counts as showing, after how long those ask again that there was no room for, and the most that one drawing counts for */
const KEPT = 1500, AGAIN = 3000, DRAWING = 50;
const PLAIN = { size: 1, group: 'goods', rough: 0.86, mean: [0.2, 0.2, 0.2] };
/** how round the edges of a piece are (metres) and how much they wear, by kind of material */
const EDGE = { brick: [0.006, 0.25], stone: [0.014, 0.3], roof: [0.005, 0.2], metal: [0.003, 0.25], wood: [0.005, 0.3], plaster: [0.008, 0.2], concrete: [0.008, 0.25], paving: [0.01, 0.2], tile: [0.003, 0.15], ground: [0.02, 0], plants: [0.03, 0], water: [0.02, 0], rock: [0.03, 0.2], bark: [0.01, 0.1], fabric: [0.004, 0.1], glass: [0.003, 0] };
const EDGE_OF = [['roof-thatch', [0.07, 0]], ['moss', [0.03, 0]], ['wood-log', [0.02, 0.1]], ['wood-old', [0.012, 0.35]], ['wood-cracked', [0.012, 0.35]], ['wood-driftwood', [0.014, 0.35]]];
/** how far a material keeps to the colours it is found in, whatever colour a building asks for: brick and stone do, paint and cloth do not */
const TRUE = { brick: 0.82, stone: 0.7, front: 0.7, roof: 0.66, rock: 0.66, gem: 0.66, bark: 0.8, paving: 0.7, ground: 0.55, plants: 0.55, water: 0.55, tile: 0.4, wood: 0.5, metal: 0.35, concrete: 0.35 };
const edgeOf = (m) => EDGE_OF.find(([id]) => m.id?.startsWith(id))?.[1] ?? EDGE[m.group] ?? [0.004, 0.2];
export const truthOf = (m) => (/paint|moss|limewash|shiplap|clapboard|weatherboard|enamel/.test(m.id) ? 0 : (TRUE[m.group] ?? 0));
/** what the sixth picture of a material holds (make.mjs); photographs have metal there */
const HOLDS = { shade: 0, metal: 1, glow: 2, through: 3 }, holdsOf = (m) => HOLDS[m.holds] ?? (m.metal > 0.02 ? 1 : 0);
const stores = new WeakMap(), listeners = new Set();
let tierNow = 'high';

const blank = (() => { let t; return () => (t ??= Object.assign(new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1), { needsUpdate: true })); })();
const full = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vAt;\n${fragmentShader}`,
});
// the maps are six square pictures in one, three across: normal x and y and height, then roughness, shade and what the material holds beside that
const TILE = 'uniform sampler2D uMaps; float tile(vec2 k) { vec2 s = vec2(textureSize(uMaps, 0)); float h = s.y * 0.5; return texture2D(uMaps, (clamp(vec2(vAt.x, 1.0 - vAt.y) * h, 0.5, h - 0.5) + k * h) / s).r; }';
/** numbers for shaders to look up, four to a place */
const table = (width, height) => { const t = new THREE.DataTexture(new Float32Array(width * height * 4), width, height, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
/** where the pieces of a tile lie, as it is made for the shader: places cannot be averaged, but how far lines stray can */
function partsTexture(data, height, smooth) {
  const t = new THREE.DataTexture(data, data.length / 4 / height, height, THREE.RGBAFormat);
  Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: smooth ? THREE.LinearFilter : THREE.NearestFilter, minFilter: smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, generateMipmaps: smooth, needsUpdate: true });
  return t;
}
/** the colour that goes with each level of a stripe; where bands run on and on it starts again at its end */
function scaleTexture(data, round) {
  const t = new THREE.DataTexture(data, data.length / 4, 1, THREE.RGBAFormat);
  Object.assign(t, { wrapS: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}

export class Photos {
  constructor(renderer, tier = tierNow) {
    this.renderer = renderer;
    /** one column for each number, the first for no material at all */
    this.table = table(NUMBERS, ROWS); this.lists = table(1, 1);
    /** what a dressed material's shader reads */
    this.uniforms = { phColour: { value: blank() }, phMaps: { value: blank() }, phTable: { value: this.table }, phLists: { value: this.lists }, phDeep: { value: new THREE.Vector2() } };
    /** the layer of each that is here, and when each was last drawn, and last drawn over much of what shows it */
    this.layerOf = new Map(); this.seen = new Float64Array(NUMBERS).fill(-Infinity); this.large = new Float64Array(NUMBERS).fill(-Infinity); this.coming = new Set(); this.queue = []; this.ready = []; this.running = 0; this.waiting = [];
    /** how each material here is spread, { plan, has, parts, scale }, and those (numbers) that somebody shows piece by piece */
    this.spreads = new Map(); this.whole = new Set();
    /** those there is no room for: the one that stands in for each (0 for none), and when they ask again */
    this.standIns = new Map(); this.late = new Map();
    this.time = 0; this.at = performance.now(); this.frame = renderer.info.render.frame;
    this.capacity = 0; this.colour = this.maps = null;
    [PLAIN, ...MATERIALS].forEach((m, i) => this._row(i, m));
    this.setTier(tier);
    // what is on the card is lost with its context
    renderer.domElement.addEventListener?.('webglcontextrestored', (this.again = () => { const had = [...this.layerOf.keys()]; this._drop(); this.want(had); }));
    this.left = onRetired((n) => { this._forget(n); this.seen[n] = this.large[n] = -Infinity; this.coming.delete(n); this.late.delete(n); });
  }
  /** what the table says of a material, but for its layer and how it is spread */
  _row(n, m) {
    const mean = m.mean ?? [0.2, 0.2, 0.2], [round, wear] = edgeOf(m), set = (row, ...v) => this.table.image.data.set(v, (row * NUMBERS + n) * 4);
    set(0, this.layerOf.get(n) ?? -1, 1 / m.size, truthOf(m), holdsOf(m));
    set(1, ...mean, m.rough ?? 0.85);
    set(2, m.laid ? 1 : m.grain ? 2 : 0, wear, round, 0);
    // (where there are holes its picture has them in the place of its height)
    set(3, m.open === undefined ? (m.deep ?? 0) / m.size : 0, m.metal ?? 0, n, m.look?.glow ?? 2.2);
  }

  setTier(tier) {
    if (this.tier === tier || !TIERS[tier]) return;
    this.tier = tier;
    this.uniforms.phDeep.value.set(TIERS[tier].steps, TIERS[tier].colour);
    const had = [...this.layerOf.keys()];
    this.whole.clear(); this._drop(); this.want(had);
  }
  _forget(n) {
    const s = this.spreads.get(n); s?.parts?.dispose(); s?.scale?.dispose();
    this.spreads.delete(n); this.layerOf.delete(n); this.table.image.data[n * 4] = -1;
    for (const [k, by] of this.standIns) if (by === n || k === n) { this._clear(k); this.late.delete(k); }
  }
  /** The time (ms) there has been something to see. It stands still while nothing is drawn, and a picture that takes seconds to draw counts for no more than another: what it shows is showing. */
  clock() {
    const { frame } = this.renderer.info.render;
    if (frame !== this.frame) { const t = performance.now(); this.time += Math.min(t - this.at, (frame - this.frame) * DRAWING); this.at = t; this.frame = frame; }
    return this.time;
  }
  /** how much it matters that a material is here: 0 if it does not show, 1 if it does, 2 if over much */
  _rank(n, now) { return now - this.seen[n] > KEPT ? 0 : now - this.large[n] > KEPT ? 1 : 2; }
  /** is there a layer for one more: a free one, or that of something that matters less */
  _room(n, now) {
    const rank = this._rank(n, now); let taken = 0;
    for (const k of new Set([...this.layerOf.keys(), ...this.coming])) if (this._rank(k, now) >= rank) taken++;
    return taken < TIERS[this.tier].layers;
  }
  /** The nearest in kind and colour of what is here stands in for a material there is no room for. */
  _standIn(n, now) {
    const m = rowOf(n), unlike = (o) => (o.group === m.group ? 0 : 1) + (!o.laid === !m.laid ? 0 : 0.5) + (o.holds === m.holds && !o.open === !m.open ? 0 : 2) + o.mean.reduce((sum, v, i) => sum + Math.abs(Math.sqrt(v) - Math.sqrt(m.mean[i])), 0);
    let best = 0, far = 1.6;
    for (const k of this.layerOf.keys()) { const d = unlike(rowOf(k)); if (d < far) { far = d; best = k; } }
    this.late.set(n, now + AGAIN); this.standIns.set(n, best); this._lend(n, best); this.table.needsUpdate = true;
  }
  /** a material looks up what another one is like */
  _lend(n, by) { if (by) for (let row = 0; row < ROWS; row++) { const at = row * NUMBERS * 4; this.table.image.data.copyWithin(at + n * 4, at + by * 4, at + by * 4 + 4); } }
  _clear(n) { if (this.standIns.delete(n)) this._row(n, rowOf(n) ?? PLAIN); }
  _drop() {
    for (const n of [...this.standIns.keys()]) this._clear(n);
    this.late.clear(); this.colour?.dispose(); this.maps?.dispose(); this.colour = this.maps = null; this.capacity = 0;
    for (const n of [...this.layerOf.keys()]) this._forget(n);
    this.table.needsUpdate = true;
    this.uniforms.phColour.value = this.uniforms.phMaps.value = blank();
  }
  dispose() {
    this.renderer.domElement.removeEventListener?.('webglcontextrestored', this.again); this.left();
    this._drop(); this.table.dispose(); this.lists.dispose(); this.queue.length = 0; stores.delete(this.renderer);
  }

  /**
   * These materials (numbers) are being drawn: fetch the ones that are not here. From the place `small` on in the list
   * they cover little. `whole` says that stones, leaves or stripes are to be kept whole where the tile is spread, which
   * takes maps of their own.
   */
  want(numbers, small = Infinity, whole = false) {
    const now = this.clock(), { loose } = TIERS[this.tier];
    let i = 0;
    for (const n of numbers) {
      this.seen[n] = now; if (i++ < small) this.large[n] = now;
      if (!(n > 0 && n < NUMBERS) || this.coming.has(n) || this.late.get(n) > now) continue;
      const m = rowOf(n); if (!m) continue;
      if (whole && m.parts && loose && !this.whole.has(n)) this.whole.add(n); else if (this.layerOf.has(n)) continue;
      if (!this.layerOf.has(n) && !this._room(n, now)) { this._standIn(n, now); continue; }
      this.coming.add(n); this.queue.push(n);
    }
    while (this.running < 6 && this.queue.length) this._fetch(this.queue.shift());
  }
  async _fetch(n) {
    const m = rowOf(n), { tier } = this, N = TIERS[tier].colour;
    // (what a page has made for it may take a while: others need not wait for that)
    let busy = true; this.running++;
    const free = () => { if (busy) { busy = false; this.running--; if (this.queue.length) this.want([]); } };
    try {
      const filed = !m.made || (m.shift && !m.order);
      if (filed && !this.layerOf.has(n)) {
        const { fileOf, pictureIn } = await import('./files.mjs');
        const [colour, maps] = await Promise.all([m.id, `${m.id}.maps`].map(async (f) => { const r = await fetch(fileOf(f)); if (!r.ok) throw new Error(`${r.status} for ${f}`); return pictureIn(await r.blob()); }));
        this._got({ n, colour, maps, tier, last: !(m.parts && this.whole.has(n)) });
      }
      free();
      if (!filed || (m.parts && this.whole.has(n))) {
        const { picturesOf } = await import('./maker.mjs'), got = await picturesOf(m.id, m.order ?? null, N, { turn: !!m.grain, gone: () => !held(n), early: (p) => this._got({ n, ...p, tier }) });
        if (got) this._got({ n, ...got, tier, last: true }); else this.coming.delete(n);
      }
    } catch (e) { console.warn(`The material "${m.id}" could not be loaded: ${e.message}`); this.coming.delete(n); }
    free(); this._settled();
  }
  _got(g) { this.ready.push(g); this.timer ??= setTimeout(() => { this.timer = undefined; this._unpack(); }, 40); }
  _settled() { if (!this.coming.size) for (const f of this.waiting.splice(0)) f(); }
  _way(n) { return this.spreads.get(n)?.way ?? wayOf(rowOf(n) ?? PLAIN); }
  /**
   * What a shader has to have built in (spread.mjs) that shows this material (its number), with its relief so strong: the way
   * its tile is spread, unless it lies `still`, and where the detail has it, the relief.
   */
  built(n, relief = 1, still = false) {
    const { loose, steps } = TIERS[this.tier], m = rowOf(n);
    return `${still ? '' : builtFor(this._way(n), loose)}${relief > 0 && steps > 0 && m.deep > 0 && m.open === undefined ? ' PH_DEEP' : ''}`;
  }
  /** The same for one that shows several (their numbers), or whichever come along (null), none of them piece by piece. */
  builtForAll(numbers, relief = 1) {
    const { loose, steps } = TIERS[this.tier];
    return `${builtForAll(numbers ? [...numbers].map((n) => this._way(n)) : ['free', 'rows', 'units'], loose)}${relief > 0 && steps > 0 ? ' PH_DEEP' : ''}`;
  }
  /** when nothing more is on its way */
  whenReady() { return this.coming.size ? new Promise((f) => this.waiting.push(f)) : Promise.resolve(); }

  _stack(size, depth, colorSpace) {
    return new THREE.WebGLArrayRenderTarget(size, size, depth, {
      format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace, depthBuffer: false, stencilBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
      anisotropy: Math.min(TIERS[this.tier].slant, this.renderer.capabilities.getMaxAnisotropy()),
    });
  }
  /** draws into layers of both stacks: jobs are { layer, colour, maps } materials for the two passes */
  _draw(jobs) {
    const r = this.renderer, was = [r.getRenderTarget(), r.getActiveCubeFace(), r.getActiveMipmapLevel()], xr = r.xr.enabled, clear = r.autoClear, shadows = r.shadowMap.autoUpdate;
    this.scene ??= new THREE.Scene(); this.eye ??= new THREE.Camera();
    if (!this.mesh) { this.mesh = new THREE.Mesh(full); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
    r.xr.enabled = false; r.autoClear = false; r.shadowMap.autoUpdate = false;
    for (const which of ['colour', 'maps']) jobs.forEach((job, i) => {
      const target = this[which];
      target.texture.generateMipmaps = i === jobs.length - 1;   // (once for the whole stack, after its last picture)
      this.mesh.material = job[which];
      r.setRenderTarget(target, job.layer); r.render(this.scene, this.eye);
    });
    r.xr.enabled = xr; r.autoClear = clear; r.shadowMap.autoUpdate = shadows;
    r.setRenderTarget(...was);
    // (sent off at once: a driver can lose what is drawn into a large stack while its smaller copies are still being made)
    r.getContext().flush();
  }
  _grow(count) {
    const T = TIERS[this.tier], capacity = Math.min(T.layers, count <= 8 ? 8 : Math.ceil(count / 16) * 16);
    if (capacity <= this.capacity) return;
    const old = [this.colour, this.maps];
    this.colour = this._stack(T.colour, capacity, THREE.SRGBColorSpace); this.maps = this._stack(T.maps, capacity, THREE.NoColorSpace);
    if (this.layerOf.size) {
      const copy = (t, layer) => pass({ uFrom: { value: t.texture }, uLayer: { value: layer } }, 'uniform sampler2DArray uFrom; uniform float uLayer; void main() { gl_FragColor = textureLod(uFrom, vec3(vAt, uLayer), 0.0); }');
      const jobs = [...this.layerOf.values()].map((layer) => ({ layer, colour: copy(old[0], layer), maps: copy(old[1], layer) }));
      this._draw(jobs); for (const j of jobs) { j.colour.dispose(); j.maps.dispose(); }
    }
    for (const t of old) t?.dispose();
    this.capacity = capacity; this.uniforms.phColour.value = this.colour.texture; this.uniforms.phMaps.value = this.maps.texture;
  }
  /** What a material that has come is like, and how it is spread. */
  _know({ n, info, parts, scale, colour }) {
    learn(n, info);
    const m = { ...rowOf(n), ...info }, shift = info?.shift ?? m.shift ?? (m.laid || m.grain ? FIXED : SCATTERED), had = this.spreads.get(n);
    had?.parts?.dispose(); had?.scale?.dispose(); this._clear(n); this.late.delete(n);
    const way = parts && PARTS[shift.way] ? shift.way : null;
    this._row(n, m);
    this.spreads.set(n, {
      way: wayIn(shift), plan: planOf(shift, m.open === undefined), has: way, parts: way && partsTexture(parts, colour.height, way !== 'pieces'), scale: scale && way ? scaleTexture(scale, !!shift.lines?.run) : null,
    });
  }
  /** Writes how everything here is spread into the table, and what goes with it into the lists, one after another. */
  _spread() {
    const all = [...this.spreads], long = (l) => (l ? l.length / 4 : 0), size = all.reduce((sum, [, { plan: { lists: l } }]) => sum + long(l.edges) + long(l.part) + long(l.sites), 0), W = 512;
    const rows = Math.max(1, 2 ** Math.ceil(Math.log2(Math.max(1, size / W))));
    if (this.lists.image.width !== W || this.lists.image.height < rows) { this.lists.dispose(); this.uniforms.phLists.value = this.lists = table(W, rows); }
    let at = 0;
    for (const [n, { plan, has }] of all) {
      const put = (l) => { const from = at; if (l) { this.lists.image.data.set(l, at * 4); at += long(l); } return from; }, { edges, part, sites } = plan.lists;
      enter(this.table.image.data, NUMBERS, n, plan, [put(edges), put(part), plan.wide, put(sites)], { has, loose: TIERS[this.tier].loose });
    }
    for (const [n, by] of this.standIns) this._lend(n, by);
    this.lists.needsUpdate = this.table.needsUpdate = true;
  }
  _unpack() {
    const got = new Map();
    for (const g of this.ready.splice(0)) {
      if (!this.coming.has(g.n)) continue;
      // (made for a size that is no longer wanted)
      if (g.tier !== this.tier && g.info) { if (g.last) { this.coming.delete(g.n); this.want([g.n]); } continue; }
      got.set(g.n, { ...g, last: g.last || got.get(g.n)?.last });
    }
    if (!got.size) { this._settled(); return; }
    const now = this.clock(), all = [...new Set([...this.layerOf.keys(), ...got.keys()])], over = all.length - TIERS[this.tier].layers;
    // when the stacks are full, what matters least makes room, and of that what was shown longest ago
    if (over > 0) for (const n of all.sort((a, b) => this._rank(a, now) - this._rank(b, now) || this.seen[a] - this.seen[b]).slice(0, over)) { this._forget(n); if (got.delete(n)) this.coming.delete(n); }
    this._grow(all.length - Math.max(0, over));
    const taken = new Set(this.layerOf.values()), textures = [], jobs = [];
    let layer = 0;
    for (const g of got.values()) {
      if (!this.layerOf.has(g.n)) {
        while (taken.has(layer)) layer++;
        taken.add(layer); this.layerOf.set(g.n, layer);
      }
      this._know(g);
      const tex = (image, colorSpace) => { const t = new THREE.Texture(image); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = colorSpace; t.needsUpdate = true; textures.push(t); return { value: t }; };
      const uMaps = tex(g.maps, THREE.NoColorSpace), holds = this.table.image.data[g.n * 4 + 3];
      jobs.push({
        layer: this.layerOf.get(g.n),
        colour: pass({ uColour: tex(g.colour, THREE.SRGBColorSpace), uMaps }, `uniform sampler2D uColour; ${TILE} void main() { gl_FragColor = vec4(texture2D(uColour, vec2(vAt.x, 1.0 - vAt.y)).rgb, tile(vec2(2.0, 0.0))); }`),
        maps: pass({ uMaps }, `${TILE} void main() { gl_FragColor = vec4(tile(vec2(0.0)), tile(vec2(1.0, 0.0)), tile(vec2(0.0, 1.0)), tile(vec2(${holds ? '2.0' : '1.0'}, 1.0))); }`),
      });
    }
    this._draw(jobs);
    for (const j of jobs) { j.colour.dispose(); j.maps.dispose(); }
    for (const t of textures) { t.dispose(); t.image.close?.(); }
    for (const g of got.values()) if (g.last) this.coming.delete(g.n);
    for (const [n, by] of this.standIns) if (!by) this._standIn(n, now);
    this._spread(); this._settled();
    for (const f of listeners) f(this);
  }
}

/** A renderer's photographs. */
export function photosOf(renderer) {
  let s = stores.get(renderer);
  if (!s) stores.set(renderer, (s = new Photos(renderer)));
  return s;
}
/** what the shader of a material was last built with */
const BUILT = new WeakMap();
/**
 * Has the shader of a material built for what it shows at the moment, for building one takes long: `draw(photos, geometry,
 * object, renderer)` is called before each of its draws while its look is on, fetches what it needs, and says what has to
 * be built in (`Photos.built`, `builtForAll`). Returns how to ask for that, in names to #define: PH_SHOWN and those, or `off` while the
 * look is off. They belong into the key of its program. Copies of the material share this; each gets the shader it needs.
 */
export function building(material, look, off, draw) {
  let has = off;
  material.onBeforeRender = function (renderer, scene, camera, geometry, object) {
    has = look.value > 0 ? `PH_SHOWN ${draw(photosOf(renderer), geometry, object, renderer)}` : off;
    if (BUILT.get(this) !== has) { BUILT.set(this, has); this.needsUpdate = true; }
  };
  return () => has;
}
/** How large the pictures are: 'high', 'medium' or 'low', for one renderer or for all made from now on. */
export function setPhotoDetail(tier, renderer) { tierNow = TIERS[tier] ? tier : tier === 'ultra' ? 'high' : 'low'; if (renderer) photosOf(renderer).setTier(tierNow); }
/** Calls back whenever pictures arrive (an app that draws only on change draws again); returns how to stop. */
export function onPhotos(fn) { listeners.add(fn); return () => listeners.delete(fn); }
