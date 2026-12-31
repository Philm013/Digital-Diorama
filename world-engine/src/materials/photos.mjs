import * as THREE from 'three';
import { MATERIALS } from './library.mjs';

/**
 * The photographs on the graphics card. Each renderer has two stacks of pictures, one layer for each material in use:
 * the colour (with the height of the surface beside it), and the way it leans, its roughness and its shade. A material is
 * fetched the first time something made of it is drawn, and shows in its plain colour until it is there. The pictures
 * are unpacked by drawing them into their layer, so nothing waits for the processor and no copy stays in memory.
 */

/** picture sizes (colour, relief) in pixels, the most layers kept, how finely a picture seen at a slant is read, and in how many steps its depth is followed (0 not at all) */
const TIERS = {
  high: { colour: 1024, maps: 512, layers: 56, slant: 8, steps: 20 },
  medium: { colour: 512, maps: 512, layers: 56, slant: 4, steps: 10 },
  low: { colour: 256, maps: 256, layers: 48, slant: 1, steps: 0 },
};
/** rows of the table: one for each material, and the first for none at all */
const COUNT = MATERIALS.length + 1, ROWS = 4;
const PLAIN = { size: 1, group: 'other', rough: 0.86, mean: [0.2, 0.2, 0.2] };
/** how round the edges of a piece are (metres) and how much they wear, by kind of material */
const EDGE = { brick: [0.006, 0.25], stone: [0.014, 0.3], roof: [0.005, 0.2], metal: [0.003, 0.25], wood: [0.005, 0.3], plaster: [0.008, 0.2], concrete: [0.008, 0.25], paving: [0.01, 0.2], tile: [0.003, 0.15], ground: [0.02, 0], rock: [0.03, 0.2], bark: [0.01, 0.1], fabric: [0.004, 0.1], other: [0.004, 0.2] };
const EDGE_OF = [['roof-thatch', [0.07, 0]], ['moss', [0.03, 0]], ['wood-log', [0.02, 0.1]], ['wood-old', [0.012, 0.35]], ['wood-cracked', [0.012, 0.35]], ['wood-driftwood', [0.014, 0.35]]];
/** how far a material keeps to the colours it is found in, whatever colour a building asks for: brick and stone do, paint and cloth do not */
const TRUE = { brick: 0.82, stone: 0.7, roof: 0.66, rock: 0.66, bark: 0.8, paving: 0.7, ground: 0.55, tile: 0.4, wood: 0.5, metal: 0.35, concrete: 0.35 };
const edgeOf = (m) => EDGE_OF.find(([id]) => m.id?.startsWith(id))?.[1] ?? EDGE[m.group] ?? EDGE.other;
export const truthOf = (m) => (/painted|moss/.test(m.id) ? 0 : (TRUE[m.group] ?? 0));
const stores = new WeakMap(), listeners = new Set();
let tierNow = 'high';

const blank = (() => { let t; return () => (t ??= Object.assign(new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1), { needsUpdate: true })); })();
const full = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vAt;\n${fragmentShader}`,
});
// the maps are six pictures of 512 in one, three across: normal x and y and height, then roughness, shade and metal
const TILE = 'uniform sampler2D uMaps; float tile(vec2 k) { return texture2D(uMaps, (clamp(vec2(vAt.x, 1.0 - vAt.y) * 512.0, 0.5, 511.5) + k * 512.0) / vec2(1536.0, 1024.0)).r; }';

export class Photos {
  constructor(renderer, tier = tierNow) {
    this.renderer = renderer;
    const t = new THREE.DataTexture(new Float32Array(COUNT * ROWS * 4), COUNT, ROWS, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    this.table = t;
    /** what a dressed material's shader reads */
    this.uniforms = { phColour: { value: blank() }, phMaps: { value: blank() }, phTable: { value: t }, phDeep: { value: new THREE.Vector2() } };
    [PLAIN, ...MATERIALS].forEach((m, i) => {
      const mean = m.mean ?? [0.2, 0.2, 0.2], [round, wear] = edgeOf(m);
      this._row(i, 0, -1, 1 / m.size, truthOf(m), m.metal > 0.02 ? 1 : 0);
      this._row(i, 1, mean[0], mean[1], mean[2], m.rough ?? 0.85);
      this._row(i, 2, m.laid ? 1 : m.grain ? 2 : 0, wear, round, 0);
      this._row(i, 3, (m.deep ?? 0) / m.size, m.metal ?? 0, 0, 0);
    });
    this.layerOf = new Map(); this.seen = new Float64Array(COUNT); this.coming = new Set(); this.queue = []; this.ready = []; this.running = 0; this.waiting = [];
    this.capacity = 0; this.colour = this.maps = null;
    this.setTier(tier);
    // what is on the card is lost with its context
    renderer.domElement.addEventListener?.('webglcontextrestored', (this.again = () => { const had = [...this.layerOf.keys()]; this._drop(); this.want(had); }));
  }
  _row(i, row, ...v) { this.table.image.data.set(v, (row * COUNT + i) * 4); }

  setTier(tier) {
    if (this.tier === tier || !TIERS[tier]) return;
    this.tier = tier;
    this.uniforms.phDeep.value.set(TIERS[tier].steps, TIERS[tier].colour);
    const had = [...this.layerOf.keys()];
    this._drop(); this.want(had);
  }
  _drop() {
    this.colour?.dispose(); this.maps?.dispose(); this.colour = this.maps = null; this.capacity = 0;
    for (const n of this.layerOf.keys()) this.table.image.data[n * 4] = -1;
    this.layerOf.clear(); this.table.needsUpdate = true;
    this.uniforms.phColour.value = this.uniforms.phMaps.value = blank();
  }
  dispose() { this.renderer.domElement.removeEventListener?.('webglcontextrestored', this.again); this._drop(); this.table.dispose(); this.queue.length = 0; stores.delete(this.renderer); }

  /** these materials (numbers) are being drawn: fetch the ones that are not here */
  want(numbers) {
    const now = performance.now();
    for (const n of numbers) {
      this.seen[n] = now;
      if (this.layerOf.has(n) || this.coming.has(n) || !(n > 0 && n < COUNT)) continue;
      this.coming.add(n); this.queue.push(n);
    }
    while (this.running < 6 && this.queue.length) this._fetch(this.queue.shift());
  }
  async _fetch(n) {
    this.running++;
    try {
      const { fileOf } = await import('./files.mjs'), id = MATERIALS[n - 1].id;
      const [colour, maps] = await Promise.all([id, `${id}.maps`].map(async (f) => {
        const r = await fetch(fileOf(f)); if (!r.ok) throw new Error(`${r.status} for ${f}`);
        return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      }));
      this.ready.push({ n, colour, maps });
      this.timer ??= setTimeout(() => { this.timer = undefined; this._unpack(); }, 40);
    } catch (e) { console.warn(`The material "${MATERIALS[n - 1]?.id}" could not be loaded: ${e.message}`); this.coming.delete(n); }
    this.running--;
    if (this.queue.length) this.want([]);
    this._settled();
  }
  _settled() { if (!this.coming.size) for (const f of this.waiting.splice(0)) f(); }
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
  _unpack() {
    const got = this.ready.splice(0).filter((g) => this.coming.has(g.n));
    if (!got.length) return;
    const most = TIERS[this.tier].layers, need = this.layerOf.size + got.length;
    // when the stacks are full, what was drawn longest ago makes room
    if (need > most) for (const n of [...this.layerOf.keys()].sort((a, b) => this.seen[a] - this.seen[b]).slice(0, need - most)) { this.layerOf.delete(n); this.table.image.data[n * 4] = -1; }
    this._grow(this.layerOf.size + got.length);
    const taken = new Set(this.layerOf.values()), textures = [], jobs = [];
    let layer = 0;
    for (const g of got) {
      while (taken.has(layer)) layer++;
      if (layer >= this.capacity) { this.coming.delete(g.n); continue; }
      taken.add(layer); this.layerOf.set(g.n, layer);
      const tex = (image, colorSpace) => { const t = new THREE.Texture(image); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = colorSpace; t.needsUpdate = true; textures.push(t); return { value: t }; };
      const uMaps = tex(g.maps, THREE.NoColorSpace), metal = this.table.image.data[g.n * 4 + 3];
      jobs.push({
        layer,
        colour: pass({ uColour: tex(g.colour, THREE.SRGBColorSpace), uMaps }, `uniform sampler2D uColour; ${TILE} void main() { gl_FragColor = vec4(texture2D(uColour, vec2(vAt.x, 1.0 - vAt.y)).rgb, tile(vec2(2.0, 0.0))); }`),
        maps: pass({ uMaps }, `${TILE} void main() { gl_FragColor = vec4(tile(vec2(0.0)), tile(vec2(1.0, 0.0)), tile(vec2(0.0, 1.0)), tile(vec2(${metal ? '2.0' : '1.0'}, 1.0))); }`),
      });
    }
    this._draw(jobs);
    for (const j of jobs) { j.colour.dispose(); j.maps.dispose(); }
    for (const t of textures) { t.dispose(); t.image.close?.(); }
    for (const g of got) { const l = this.layerOf.get(g.n); if (l !== undefined) this.table.image.data[g.n * 4] = l; this.coming.delete(g.n); }
    this.table.needsUpdate = true;
    this._settled();
    for (const f of listeners) f(this);
  }
}

/** A renderer's photographs. */
export function photosOf(renderer) {
  let s = stores.get(renderer);
  if (!s) stores.set(renderer, (s = new Photos(renderer)));
  return s;
}
/** How large the pictures are: 'high', 'medium' or 'low', for one renderer or for all made from now on. */
export function setPhotoDetail(tier, renderer) { tierNow = TIERS[tier] ? tier : tier === 'ultra' ? 'high' : 'low'; if (renderer) photosOf(renderer).setTier(tierNow); }
/** Calls back whenever photographs arrive (an app that draws only on change draws again); returns how to stop. */
export function onPhotos(fn) { listeners.add(fn); return () => listeners.delete(fn); }
