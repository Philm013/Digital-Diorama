/*
 * The weather coast: the shared library of its models (a lighthouse, a wind turbine, buoys and instruments …).
 * Pieces are a geometry and a colour; they become one vertex-coloured mesh for each material. A piece that is `lit`
 * shines in the dark: 1 as it is coloured, 2 the same in flashes, 3 like a window with a lamp behind it.
 *
 * Licence: free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';


export const hexOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v & 0xFFFFFF;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return null;
};

export function prep(geo, hex, lit = 0) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(n).fill(lit), 1));
  return geo;
}

/* ------------------------------------------------------------------ lamps */
const now = { uDark: { value: 0 }, uClock: { value: 0 } };
export const setNight = (k) => { now.uDark.value = k; };
export const update = (t) => { now.uClock.value = t; };
// a flash of a third of a second every 2.4 s, each lamp at its own moment
const FLASH = 'uniform float uDark, uClock; float flash(vec3 at) { return step(mod(uClock + dot(at, vec3(.31, .17, .23)), 2.4), .35) * .96 + .04; }';
const lamps = (s) => {
  Object.assign(s.uniforms, now);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float lit; varying vec3 vLit;\n${FLASH}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit < .5 ? vec3(0.) : (lit > 2.5 ? vec3(1., .47, .16) : color.rgb * (lit > 1.5 ? 3. * flash(modelMatrix[3].xyz) : 3.)) * uDark;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLit;');
};
/** makes the pieces of a list shine (see above), those from the `from`th on */
export const shine = (list, how = 1, from = 0) => { for (const p of list.slice(from)) p.lit = how; return list; };
/** what is drawn by its shader alone: its points all lie at its middle, so that it takes no room and is not picked */
function light(name, corners, vertex, fragment, radius) {
  const n = corners.length / 3, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('at', new THREE.BufferAttribute(new Float32Array(corners), 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    name, uniforms: now, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 at; ${FLASH}\n${vertex}`,
    // (its strength goes into the alpha, so that a picture with a clear ground stays clear where nothing glows)
    fragmentShader: `uniform float uDark;\nvoid glow(vec3 c, float k) { gl_FragColor = vec4(c * max(k, 1.), min(k, 1.)); }\n${fragment.replace(/\}\s*$/, '\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}')}`,
  }));
  mesh.name = name; mesh.renderOrder = 8;
  return mesh;
}
/** the glow in the air round a lamp */
export function halo(hex, size, flashes = false) {
  const c = new THREE.Color(hex).toArray().map((v) => v.toFixed(3)), q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x, y, 0]);
  return light('halo', q, `varying vec2 vAt; varying float vOn;
    void main() { vAt = at.xy; vOn = uDark${flashes ? ' * flash(modelMatrix[3].xyz)' : ''}; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xy += at.xy * ${(size / 2).toFixed(3)}; m.z += ${(size / 8).toFixed(3)}; gl_Position = projectionMatrix * m; }`,
  `varying vec2 vAt; varying float vOn;
    void main() { float r = 1. - min(1., length(vAt)); glow(vec3(${c}), (r * r * .5 + pow(r, 9.) * 1.6) * vOn); }`, size);
}
/** the beams a turning lens throws out over the sea, seen in the haze: two cones, back to back along z */
export function beams(hex, length, near, far) {
  const c = new THREE.Color(hex).toArray().map((v) => v.toFixed(3)), at = [], N = 28;
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at.push((i + u) / N * Math.PI * 2, v, s);
  return light('beam', at, `varying vec3 vN, vP; varying float vAlong;
    void main() {
      vec2 round = vec2(cos(at.x), sin(at.x)); vAlong = at.y; vec4 w = modelMatrix * vec4(round * mix(${near.toFixed(2)}, ${far.toFixed(2)}, at.y), at.z * at.y * ${length.toFixed(1)}, 1.);
      vP = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(round, 0.)); gl_Position = projectionMatrix * viewMatrix * w;
    }`, `varying vec3 vN, vP; varying float vAlong;
    void main() { float across = abs(dot(normalize(vN), normalize(cameraPosition - vP))); glow(vec3(${c}), pow(1. - vAlong, 1.5) * pow(across, 1.6) * uDark * .3); }`, length);
}

const paint = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = lamps; m.customProgramCacheKey = () => 'weather-coast'; return m; };
export const MAT = paint({ roughness: 0.85, metalness: 0 });
export const GLASS_MAT = paint({ roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.6, depthWrite: false });

// merge = true: one mesh, one draw call. merge = false: a group of individually selectable meshes.
export function finish(list, material = MAT, name = 'solid', merge = true) {
  if (list.length === 0) return null;
  if (merge) {
    const pieces = list.map((p) => prep(p.g, p.c, p.lit)), merged = mergeGeometries(pieces);
    if (!merged) return null;
    merged.computeVertexNormals();
    merged.userData.pieces = pieces.map((g, i) => [g.attributes.position.count, list[i].n]);
    const m = new THREE.Mesh(merged, material);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const g = new THREE.Group();
  g.name = name;
  list.forEach((p, i) => {
    const geo = prep(p.g, p.c, p.lit);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    m.name = `${name}_part_${i + 1}`;
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

// A named, pivoted sub-assembly: used for every rig bone and detachable part.
export function bone(name, x, y, z, solidParts, merge, glassParts = []) {
  const b = new THREE.Group();
  b.name = name;
  b.position.set(x, y, z);
  const s = finish(solidParts, MAT, `${name}_solid`, merge);
  if (s) b.add(s);
  const gl = finish(glassParts, GLASS_MAT, `${name}_glass`, merge);
  if (gl) b.add(gl);
  return b;
}

export function box(w, h, d, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

export function addCylinder(parts, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0, hex = '#888888') {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}

export function addWire(parts, p1, p2, hex, r = 0.01, radialSegments = 5) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dist = v1.distanceTo(v2);
  if (dist < 1e-5) return;
  const geo = new THREE.CylinderGeometry(r, r, dist, radialSegments, 1, r < 0.03);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(v1.clone().lerp(v2, 0.5), q, new THREE.Vector3(1, 1, 1)));
  parts.push({ g: geo, c: hex });
}

// Exact-corner panel. Neighbouring panels handed the same corners meet without gaps.
export function addQuad(parts, a, b, c, d, hex, t = 0) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const Cc = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
  const v = [];
  const tri = (p, q, r) => v.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  if (t <= 0) {
    tri(A, B, Cc); tri(A, Cc, D);
  } else {
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize().multiplyScalar(t);
    const A2 = A.clone().add(n), B2 = B.clone().add(n), C2 = Cc.clone().add(n), D2 = D.clone().add(n);
    tri(A, B, Cc); tri(A, Cc, D);
    tri(D2, C2, B2); tri(D2, B2, A2);
    tri(A, A2, B2); tri(A, B2, B);
    tri(B, B2, C2); tri(B, C2, Cc);
    tri(Cc, C2, D2); tri(Cc, D2, D);
    tri(D, D2, A2); tri(D, A2, A);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  parts.push({ g, c: hex });
}

export function addExtrusion(parts, shape, depth, hex, mtx = null, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 10, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel
  });
  if (mtx) geo.applyMatrix4(mtx);
  parts.push({ g: geo, c: hex });
}

// Profile is [[radius, y], ...] from bottom to top.
export function addLathe(parts, profile, segs, x, y, z, hex) {
  const geo = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segs);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}

export function addBlob(parts, r, detail, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  geo.scale(sx, sy, sz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}

// Deterministic random stream so a seed always rebuilds the same asset.
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/*
 * Punctured wall: a run from a to b ([x, z] corners, seen left to right from outside), built as
 * separate panels around every opening. The SAME opening record places the void, frame and glass.
 *   opening = { u: centre along the run, w, y0, y1, kind: 'door' | 'window', mullions }
 */
export function addWall(parts, glassParts, C, o) {
  const { a, b, y0, h, t = 0.2, openings = [], skin = 'wall' } = o;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-uz, 0, ux));
  M.setPosition(a[0], y0, a[1]);
  const put = (list, w, hh, d, x, y, z, hex) => {
    if (w > 0.004 && hh > 0.004) list.push({ g: box(w, hh, d, x, y, z).applyMatrix4(M), c: hex });
  };
  const LIN = 0.04;
  const panel = (u0, u1, v0, v1) => {
    put(parts, u1 - u0, v1 - v0, t - LIN, (u0 + u1) / 2, (v0 + v1) / 2, -(t - LIN) / 2, C[skin]);
    put(parts, u1 - u0, v1 - v0, LIN, (u0 + u1) / 2, (v0 + v1) / 2, -t + LIN / 2, C.interior);
  };
  const ops = [...openings].sort((p, q) => p.u - q.u);
  let cur = 0;
  for (const op of ops) {
    const l = op.u - op.w / 2, r = op.u + op.w / 2;
    panel(cur, l, 0, h);            // flanking jamb panel
    panel(l, r, op.y1, h);          // header
    panel(l, r, 0, op.y0);          // sill panel (nothing when the opening starts at the floor)
    cur = r;
    const f = 0.08, fd = t + 0.07, fz = -t / 2 + 0.015, mid = (op.y0 + op.y1) / 2, oh = op.y1 - op.y0;
    put(parts, f, oh, fd, l + f / 2, mid, fz, C.frame);
    put(parts, f, oh, fd, r - f / 2, mid, fz, C.frame);
    put(parts, op.w, f, fd, op.u, op.y1 - f / 2, fz, C.frame);
    if (op.kind === 'door') {
      put(parts, op.w + 0.1, 0.05, fd + 0.12, op.u, op.y0 + 0.025, fz + 0.05, C.frame);   // threshold
    } else {
      put(parts, op.w + 0.16, 0.07, fd + 0.12, op.u, op.y0 + 0.035, fz + 0.05, C.frame);  // sill
      const n = op.mullions ?? 1;
      for (let i = 1; i <= n; i++) put(parts, 0.045, oh - f * 2, 0.06, l + (op.w * i) / (n + 1), mid, -t / 2, C.frame);
      if (op.transom) put(parts, op.w - f * 2, 0.045, 0.06, op.u, mid + oh * 0.14, -t / 2, C.frame);
      put(glassParts, op.w - f * 2, oh - f - 0.07, 0.02, op.u, mid - 0.005, -t / 2, C.glass);
    }
  }
  panel(cur, L, 0, h);
}

/* Procedural stroke lettering on a 6 x 10 grid: no fonts, no loaders. */
export const GLYPHS = {
  A: '003a60|1454', B: '000a4a59574606|4655514000', C: '684a2a0802204062', D: '000a3a67633000',
  E: '6a0a0060|0545', F: '6a0a00|0545', G: '684a2a08022040626434', H: '000a|606a|0565',
  I: '1a5a|3a30|1050', J: '5a52301002', K: '000a|6a04|2660', L: '0a0060', M: '000a356a60',
  N: '000a606a', O: '204062684a2a080220', P: '000a4a68674505', Q: '204062684a2a080220|4360',
  R: '000a4a68674505|3560', S: '694a2a080725456362402001', T: '0a6a|3a30', U: '0a022040626a',
  V: '0a306a', W: '0a1036506a', X: '006a|0a60', Y: '0a356a|3530', Z: '0a6a0060',
  '0': '204062684a2a080220', '1': '183a30|1050', '2': '082a4a68670060', '3': '0a6a36566562402002',
  '4': '404a0464', '5': '6a0a06466462402001', '6': '694a2a070220406264462604', '7': '0a6a20',
  '8': '2507082a4a6867452503022040626345', '9': '01204063684a2a0806244466',
  '-': '1555', '.': '2030312120', '/': '105a', ':': '2333342423|2636372726', "'": '3a39', ',': '2030312120|2110'
};

export function textWidth(str, size) {
  const s = String(str || '').toUpperCase();
  return s.length ? (s.length * 8 - 2) * (size / 10) : 0;
}

export function addText(parts, str, size, cx, cy, hex, thick, mtx = null, strokeW = 0) {
  const u = size / 10, adv = 8 * u;
  const s = String(str || '').toUpperCase();
  const sw = strokeW || size * 0.145;
  let x = cx - textWidth(s, size) / 2;
  for (const chr of s) {
    const gl = GLYPHS[chr];
    if (gl) {
      for (const sub of gl.split('|')) {
        const pts = [];
        for (let i = 0; i < sub.length; i += 2) {
          pts.push([x + parseInt(sub[i], 16) * u, cy + parseInt(sub[i + 1], 16) * u]);
        }
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
          if (len < 1e-6) continue;
          const bar = new THREE.BoxGeometry(len + sw * 0.6, sw, thick);
          bar.rotateZ(Math.atan2(dy, dx));
          bar.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
          if (mtx) bar.applyMatrix4(mtx);
          parts.push({ g: bar, c: hex });
        }
      }
    }
    x += adv;
  }
}

/** The helpers that read a module's own tables. */
export function bindModule({ BASE, COLORWAYS, params, ZONE_KEYS }) {
  function resolveParams(userParams) {
    const p = {};
    for (const k of Object.keys(params)) p[k] = params[k].default;
    const user = Object.fromEntries(Object.entries(userParams).filter(([, v]) => v !== undefined));
    Object.assign(p, user);
    // Colour params only override the colourway when the caller set them explicitly.
    const overrides = {};
    for (const k of ZONE_KEYS) if (user[k] !== undefined) overrides[k] = user[k];
    return { p, C: zonesFor(p.colorway, overrides) };
  }
  function zonesFor(name, o = {}) {
    const cw = COLORWAYS[name] || COLORWAYS['default'];
    const used = new Set(), out = {};
    for (const k of ZONE_KEYS) {
      let hex = (hexOf(o[k]) ?? hexOf(cw[k]) ?? hexOf(BASE[k])) & 0xFFFFFF;
      while (used.has(hex)) hex = (hex + 1) & 0xFFFFFF;
      used.add(hex); out[k] = hex;
    }
    return out;
  }
  return { resolveParams, zonesFor };
}
