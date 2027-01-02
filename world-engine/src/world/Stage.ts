import * as THREE from 'three';
import { AIR } from '../core/air.ts';
import { BEHIND, behind } from '../core/behind.ts';
import { unfilm } from '../core/film.ts';
import type { Quality } from '../core/types.ts';
import { SkyPicture } from '../sky/picture.ts';
import type { SkyDome } from '../sky/Sky.ts';
import { FIELD_KEYS, HASH, MURK, pick, SHADOW, SHADOW_KEYS, VIEW, W, WATER_FIELD } from '../water/field.ts';
import { clearTarget, compute, target } from '../water/gpu.ts';
import type { RealWater } from '../water/RealWater.ts';

/**
 * Draws a world with water in it. The world is drawn into a picture of its light, not onto the screen; when the water's
 * turn comes, what has been drawn so far is copied, and the water looks through that copy, bending and dimming it. The
 * finished picture is developed onto the screen with the same film curve as everything drawn straight there, and where
 * the lens is under water, the water between it and the world is put in, with its beams of light.
 */

/** the lens: the water before it when it is under the surface, the line of the surface across it, and the drops left on it when it comes up */
const LENS = /* glsl */ `
${WATER_FIELD}${HASH}${SHADOW}${VIEW}
uniform sampler2D uColor, uDepth, uNoise; uniform mat4 uView; uniform vec3 uEye, uSunDir, uSun, uAmbient, uAbsorb, uScatter; uniform vec2 uRes;
uniform float uUnder, uNearSurf, uEyeDepth, uTime, uLens, uGlow, uFilter, uGrain;
varying vec2 vAt;
${MURK}
/** beads and runs of water */
vec2 beads(vec2 uv, float t) {
  vec2 off = vec2(0.); float asp = uRes.x / uRes.y;
  for (int k = 0; k < 3; k++) {
    float s = 5. + float(k) * 4.5; vec2 q = uv * vec2(asp, 1.) * s; q.y += t * (.55 - float(k) * .16) * (.4 + .9 * hash11(floor(q.x) + float(k) * 9.)); vec2 c = floor(q), f = fract(q) - .5;
    vec2 h = hash22(c + float(k) * 31.); if (h.x > .42 + float(k) * .1) continue;
    vec2 o = (h.yx - .5) * .55, d = (f - o) * vec2(1.25, 1.); float r = .10 + .19 * hash12(c + 3.); off += d / max(r, .01) * smoothstep(r, r * .55, length(d)) * .055;
  }
  return off + (vec2(texture2D(uNoise, vec2(uv.x * .8, uv.y * .35 + t * .12)).r, texture2D(uNoise, uv * .7 + .4).g) - .5) * .03;
}
void main() {
  vec2 uv = vAt; if (uLens > .003) uv = clamp(uv - beads(uv, uTime) * uLens, .001, .999);
  vec3 col;
  if (uUnder < .5 && uNearSurf < .5) col = texture2D(uColor, uv).rgb;
  else {
    vec3 wd = rayAt(uv, uView); float under = uUnder, line = 9., rim = 0.;
    if (uNearSurf > .5) {
      vec3 pn = uEye + wd * uNear * 1.6; line = (pn.y - surfaceY(pn.xz)) / uNear; under = line < 0. ? 1. : 0.;
      rim = exp(-pow(abs(line) * 34., 1.4)); uv.y = clamp(uv.y + rim * (line > 0. ? -.028 : .028), .001, .999);
    }
    col = texture2D(uColor, uv).rgb;
    if (under > .5) { float len = length(wd); vec3 rd = wd / len; col = submerged(col, uEye, rd, min(lin(texture2D(uDepth, uv).r) * len, leaves(uEye, rd)), uEyeDepth); }
    if (uNearSurf > .5) { col = mix(col, col * .45 + uScatter / (uAbsorb + uScatter) * uAmbient * .5, rim * .75); col += rim * smoothstep(0., .02, line) * uAmbient * .12; }
  }
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (hash12(gl_FragCoord.xy + fract(uTime) * 917.) - .5) * uGrain;
}`;

export interface StageView {
  /** the moment's sun, for the shadows it casts through the water */
  sun: THREE.DirectionalLight;
  /** things that are not worth mirroring, and those that the mirror shows from its own picture of the sky */
  unmirrored: THREE.Object3D[];
}

const tmp = new THREE.Vector3(), size = new THREE.Vector2(), room = new THREE.Color();

/** draws a scene whose picture is developed later: what has a colour of the screen (a painted wall, the sky) gives the light that shows as that colour at this exposure */
export function asLight(scene: THREE.Scene, exposure: number, draw: () => void) {
  const film = AIR.weFilm.value, wall = scene.background;
  AIR.weFilm.value = exposure;
  if (wall instanceof THREE.Color) scene.background = unfilm(wall, exposure, room);
  try { draw(); } finally { scene.background = wall; AIR.weFilm.value = film; }
}

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private quality: Quality;
  private sky: SkyPicture;
  private main: THREE.WebGLRenderTarget | null = null;
  private seen: THREE.WebGLRenderTarget | null = null;
  private mirror: THREE.WebGLRenderTarget | null = null;
  private lens: THREE.ShaderMaterial;
  private screen = new THREE.Scene();
  private flat = new THREE.Camera();
  private mirrorCam = new THREE.PerspectiveCamera();
  private mirrorPos = new THREE.Vector3();
  private mirrorTurn = new THREE.Quaternion();
  private mirrorAge = 99;
  private drops = 0;
  /** which camera was last drawn for, where it was, and whether that was under water */
  private by: THREE.Camera | null = null;
  private at = new THREE.Vector3();
  private wasUnder = false;
  private ranks = new Map<THREE.Object3D, number>();

  constructor(renderer: THREE.WebGLRenderer, quality: Quality, dome: SkyDome) {
    this.renderer = renderer; this.quality = quality;
    this.sky = new SkyPicture(dome);
    this.lens = new THREE.ShaderMaterial({
      name: 'lens', vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: LENS,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: { RAYS: quality === 'high' ? 14 : 8 },
      uniforms: {
        ...pick(...FIELD_KEYS, ...SHADOW_KEYS, 'uCaustic', 'uCausticL', 'uNoise', 'uSunDir', 'uSun', 'uAmbient', 'uAbsorb', 'uScatter', 'uNear', 'uFar', 'uTime', 'uRes', 'uGlow', 'uFilter', 'uProj', 'uBox', 'uBoxOn'),
        uColor: { value: null }, uDepth: { value: null }, uView: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uUnder: { value: 0 }, uNearSurf: { value: 0 }, uEyeDepth: { value: 0 }, uLens: { value: 0 }, uShafts: { value: 30 }, uGrain: { value: 0 },
      },
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE.Mesh(g, this.lens);
    mesh.frustumCulled = false;
    this.screen.add(mesh);
  }

  /** the pictures it works with, as large as the screen */
  private fit(w: number, h: number) {
    if (this.main?.width === w && this.main.height === h) return;
    this.drop();
    const full = (samples: number) => { const t = target(w, h, { depth: true, samples }); t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); return t; };
    // edges are smoothed as finely as the size of the picture allows
    this.main = full(Math.min(w * h > 2.6e6 ? 2 : 4, this.renderer.capabilities.maxSamples));
    this.seen = full(0);
    for (const t of [this.main, this.seen]) {
      // (its parts are copied by hand while it is being drawn, so it has to keep them itself)
      (this.renderer.properties.get(t) as { __useRenderToTexture?: boolean }).__useRenderToTexture = false;
      this.renderer.initRenderTarget(t);
    }
    if (this.quality === 'high') this.mirror = target(Math.max(2, Math.round(w * 0.55)), Math.max(2, Math.round(h * 0.55)), { mips: true, depth: true });
    this.mirrorAge = 99;
  }
  private drop() { for (const t of [this.main, this.seen, this.mirror]) { t?.depthTexture?.dispose(); t?.dispose(); } this.main = this.seen = this.mirror = null; }

  /** copies what has been drawn so far to where the water can look at it */
  private look() {
    const r = this.renderer, gl = r.getContext() as WebGL2RenderingContext, main = this.main!, { width: w, height: h } = main;
    const own = (t: THREE.WebGLRenderTarget) => { const p = r.properties.get(t) as { __webglMultisampledFramebuffer?: WebGLFramebuffer; __webglFramebuffer: WebGLFramebuffer }; return t.samples > 0 && p.__webglMultisampledFramebuffer ? p.__webglMultisampledFramebuffer : p.__webglFramebuffer; };
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, own(main));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, own(this.seen!));
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.FRAMEBUFFER, own(main));
  }

  /** the world above the water, upside down: looked up through the matrix it was drawn with, so it holds for a few frames while the camera rests */
  private reflect(scene: THREE.Scene, c: THREE.PerspectiveCamera, level: number, view: StageView, water: RealWater) {
    const u = water.sheet.surface.uniforms;
    if (++this.mirrorAge < 3 && c.position.distanceToSquared(this.mirrorPos) < 0.0016 && 1 - Math.abs(c.quaternion.dot(this.mirrorTurn)) < 1.5e-5) return;
    this.mirrorAge = 0;
    this.mirrorPos.copy(c.position); this.mirrorTurn.copy(c.quaternion);
    const m = this.mirrorCam, f = c.getWorldDirection(tmp), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    m.position.set(c.position.x, 2 * level - c.position.y, c.position.z);
    m.up.set(up.x, -up.y, up.z);
    m.lookAt(m.position.x + f.x, m.position.y - f.y, m.position.z + f.z);
    m.near = c.near; m.far = c.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(c.projectionMatrix);
    // (a picture that is shifted to one side is shifted to the other in the mirror)
    m.projectionMatrix.elements[8] *= -1;
    (u.uReflMat.value as THREE.Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // the near plane lies along the water, so nothing below it gets into the picture
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(level - 0.035)).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), P = m.projectionMatrix.elements;
    cp.multiplyScalar(2 / cp.dot(new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14])));
    P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const r = this.renderer, hidden = view.unmirrored.filter((o) => o.visible), wall = scene.background;
    for (const o of hidden) o.visible = false;
    scene.background = null;
    compute(r, () => {
      if (!view.sun.shadow.map) r.shadowMap.autoUpdate = true;
      clearTarget(r, this.mirror!);
      r.render(scene, m);
    });
    scene.background = wall;
    for (const o of hidden) o.visible = true;
  }

  /** the order in which things that can be seen through are drawn: what lies in the water, its surface, its sides, everything else */
  private order(water: RealWater, under: boolean) {
    const ranks = this.ranks, { sheet } = water, ball = new THREE.Vector3();
    ranks.clear();
    const rank = (o: THREE.Object3D) => {
      let k = ranks.get(o);
      if (k !== undefined) return k;
      if (o === sheet.sides) k = 2;
      else if (o.parent === sheet.group) k = 1;
      else {
        const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
        if (g && !g.boundingSphere && (o as THREE.Mesh).isMesh) g.computeBoundingSphere();
        ball.copy(g?.boundingSphere?.center ?? ball.set(0, 0, 0)).applyMatrix4(o.matrixWorld);
        k = water.sunk(ball) === under ? 3 : 0;
      }
      ranks.set(o, k);
      return k;
    };
    type Item = { object: THREE.Object3D; groupOrder: number; renderOrder: number; z: number; id: number };
    return (a: Item, b: Item) => rank(a.object) - rank(b.object) || a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || b.z - a.z || a.id - b.id;
  }

  /** how far off everything is in the picture drawn last (as the graphics card keeps it: 0 at the near plane … 1), for those who asked for it */
  get depth(): THREE.Texture | null { return this.main?.depthTexture ?? null; }

  /** draws one frame onto the screen, or its light `into` a picture that somebody else develops; `depth`: they want to read its depth */
  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera, water: RealWater, view: StageView, into: THREE.WebGLRenderTarget | null = null, depth = false) {
    const r = this.renderer, { sheet } = water, su = sheet.surface.uniforms, lu = this.lens.uniforms;
    if (into) size.set(into.width, into.height); else r.getDrawingBufferSize(size);
    this.fit(size.x, size.y);
    if (camera.parent === null) camera.updateMatrixWorld();
    W.uRes.value.copy(size); W.uNear.value = camera.near; W.uFar.value = camera.far; W.uProj.value.copy(camera.projectionMatrix);
    const eye = camera.position, deep = water.depthOf(eye), under = deep > 0, map = view.sun.shadow.map as THREE.WebGLRenderTarget | null;
    W.uShadowOn.value = map?.depthTexture && r.shadowMap.enabled ? 1 : 0;
    if (map?.depthTexture) { W.uShadowMap.value = map.depthTexture; W.uShadowMat.value = view.sun.shadow.matrix; }
    // (an eye that goes through the surface leaves rings on it and comes up with drops on its lens; not one that is suddenly elsewhere, nor another camera)
    const went = camera === this.by && eye.distanceToSquared(this.at) < 16;
    if (went && under !== this.wasUnder) { water.touch(eye.x, eye.z, 0.5, 0.12); if (!under) this.drops = 1; }
    this.drops = went && !under ? this.drops * 0.985 : 0;
    this.by = camera; this.at.copy(eye); this.wasUnder = under;

    const film = AIR.weFilm.value, level = water.mirrorAt(eye), mirrors = !!this.mirror && !under && level !== null;
    AIR.weFilm.value = 0;
    compute(r, () => this.sky.update(r));
    su.uReflOn.value = mirrors ? 1 : 0;
    if (mirrors) { su.uReflect.value = this.mirror!.texture; su.uReflY.value = level; this.reflect(scene, camera, level!, { ...view, unmirrored: [...view.unmirrored, sheet.group] }, water); } else this.mirrorAge = 99;

    const panes = sheet.sides.visible;
    sheet.scene.value = this.seen!.texture; sheet.depth.value = this.seen!.depthTexture!;
    sheet.sides.visible = panes && !under;
    sheet.aim(camera);
    let last = '';
    // (from above, its sides look into the same water as its surface does; from lower down the surface shows through them from below)
    const low = eye.y < W.uLevel.value + water.waveHeight;
    sheet.before = (what) => { if (what !== last && !(what === 'sides' && last && !low)) { last = what; this.look(); } };
    // (mist and spray look at the picture as the water did, or at a copy of their own where they come first)
    behind.look = () => { if (!last) { last = 'air'; this.look(); } };
    BEHIND.uSceneZ.value = this.seen!.depthTexture; BEHIND.uRange.value.set(camera.near, camera.far, size.x, size.y); BEHIND.uSoft.value = 1;
    const near = Math.abs(deep) < 0.75 + water.waveHeight * 0.25;
    this.main!.resolveDepthBuffer = under || near || depth;
    r.setTransparentSort(this.order(water, under) as Parameters<THREE.WebGLRenderer['setTransparentSort']>[0]);
    try {
      r.setRenderTarget(this.main);
      asLight(scene, r.toneMappingExposure, () => r.render(scene, camera));
    } finally {
      r.setRenderTarget(into);
      r.setTransparentSort(null as unknown as Parameters<THREE.WebGLRenderer['setTransparentSort']>[0]);
      sheet.before = behind.look = () => {};
      BEHIND.uSoft.value = 0;
      sheet.sides.visible = panes;
      AIR.weFilm.value = film;
    }
    lu.uColor.value = this.main!.texture; lu.uDepth.value = this.main!.depthTexture;
    (lu.uView.value as THREE.Matrix4).copy(camera.matrixWorldInverse); (lu.uEye.value as THREE.Vector3).copy(eye);
    lu.uUnder.value = under ? 1 : 0; lu.uEyeDepth.value = Math.max(0, deep); lu.uNearSurf.value = near ? 1 : 0; lu.uLens.value = this.drops > 0.02 ? this.drops : 0;
    lu.uGrain.value = into ? 0 : 1 / 255;
    r.render(this.screen, this.flat);
  }

  dispose() { this.drop(); this.sky.dispose(); this.lens.dispose(); }
}
