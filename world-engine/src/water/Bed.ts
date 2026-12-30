import * as THREE from 'three';
import { HEIGHT_VERT, standIns } from '../land/topDown.ts';
import { W } from './field.ts';
import { clearTarget, Pass, target, type GpuPowers } from './gpu.ts';

/**
 * The bed of the water as a picture of heights over a rectangle: the ground, and the rocks, logs and walls that stand in
 * it. The waves, the current and the rings all read it, so a boulder set in a stream parts it.
 */
export interface Heights { data: Float32Array; nx: number; nz: number }

/** the heights of a grid whose points lie on the rectangle's edges, read smoothly on any device */
const READ = /* glsl */ `
uniform highp sampler2D uHeights; uniform highp sampler2D uLevels;
float groundAt(vec2 uv) {
  ivec2 n = textureSize(uHeights, 0); vec2 p = clamp(uv, 0., 1.) * vec2(n - 1); ivec2 i = min(ivec2(p), n - 2); vec2 f = p - vec2(i);
  return mix(mix(texelFetch(uHeights, i, 0).r, texelFetch(uHeights, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uHeights, i + ivec2(0, 1), 0).r, texelFetch(uHeights, i + 1, 0).r, f.x), f.y);
}`;
/** (red: what the water lies on or runs up against; green: the bare ground) */
const GROUND = /* glsl */ `${READ} void main() { float g = groundAt(vUv); o0 = vec4(g, g, 0., 1.); }`;

/**
 * What stands on the ground. Whatever hangs more than 2.5 m over the water (a crown of leaves, the deck of a bridge) is
 * left out; where the first face from above is the inside of a solid, that solid rises out of the water, and is a wall.
 */
const SOLID = /* glsl */ `${READ}
varying float vY; uniform vec2 uCells;
void main() {
  // (the camera's picture is mirrored, which turns the faces round)
  bool outside = !gl_FrontFacing;
  float level = texelFetch(uLevels, ivec2(gl_FragCoord.xy), 0).r, top = level + 2.5, y = outside ? vY : top, ground = groundAt(gl_FragCoord.xy / uCells);
  if (level < -1e3 || vY > top || y < ground) discard;
  gl_FragColor = vec4(y, ground, 0., 1.);
}`;

function heightMap(h: Heights) {
  const t = new THREE.DataTexture(h.data, h.nx, h.nz, THREE.RedFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

export class Bed {
  readonly rt: THREE.WebGLRenderTarget;
  readonly nx: number;
  readonly nz: number;
  readonly rect: [number, number, number, number];
  private renderer: THREE.WebGLRenderer;
  private pass: Pass;
  private mat: THREE.ShaderMaterial;
  private cam: THREE.OrthographicCamera;
  private ground: THREE.DataTexture;
  private levels: THREE.DataTexture;

  /** `nx × nz` cells over the rectangle (x0, z0, width, depth); `level` is the height of the water in each cell */
  constructor(renderer: THREE.WebGLRenderer, nx: number, nz: number, rect: [number, number, number, number], heights: Heights, level: Float32Array, gpu: GpuPowers) {
    this.renderer = renderer; this.nx = nx; this.nz = nz; this.rect = rect;
    this.rt = target(nx, nz, { type: gpu.floatLinear ? THREE.FloatType : THREE.HalfFloatType, depth: true });
    this.ground = heightMap(heights);
    this.levels = heightMap({ data: level, nx, nz });
    const uHeights = { value: this.ground };
    this.pass = new Pass(GROUND, { uHeights });
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: HEIGHT_VERT, fragmentShader: SOLID, uniforms: { uHeights, uLevels: { value: this.levels }, uCells: { value: new THREE.Vector2(nx, nz) } } });
    // seen from above with +X to the right and +Z up the picture, which mirrors it
    const [x, z, w, d] = rect, c = this.cam = new THREE.OrthographicCamera(w / 2, -w / 2, d / 2, -d / 2, 1, 6000);
    c.position.set(x + w / 2, 3000, z + d / 2);
    c.up.set(0, 0, 1);
    c.lookAt(x + w / 2, 0, z + d / 2);
    c.updateMatrixWorld();
    W.uBathy.value = this.rt.texture;
    W.uBathyRect.value.set(...rect);
    W.uBathyOn.value = 1;
  }

  /** the land's heights changed */
  setGround(h: Heights) {
    if (h.nx === this.ground.image.width && h.nz === this.ground.image.height) { (this.ground.image as { data: Float32Array }).data = h.data; this.ground.needsUpdate = true; return; }
    this.ground.dispose();
    this.pass.uniforms.uHeights.value = this.ground = heightMap(h);
  }

  /** the water stands at another level in each cell */
  setLevels(level: Float32Array) { (this.levels.image as { data: Float32Array }).data = level; this.levels.needsUpdate = true; }

  /** draws the bed again: the ground, then what stands in the water */
  capture(solids: THREE.Mesh[]) {
    const r = this.renderer;
    clearTarget(r, this.rt);
    this.pass.render(r, this.rt);
    if (!solids.length) return;
    const scene = standIns(solids, this.mat);
    r.setRenderTarget(this.rt);
    r.render(scene, this.cam);
  }

  dispose() {
    W.uBathyOn.value = 0;
    this.rt.dispose(); this.ground.dispose(); this.levels.dispose(); this.pass.dispose(); this.mat.dispose();
  }
}
