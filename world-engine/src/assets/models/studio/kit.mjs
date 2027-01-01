/*
 * What the models of this folder are unpacked with: things made in Model Maker Studio and baked there as a module, which
 * tools/bakes.mjs packs small. A pack holds the parts of a model, its finishes (paint, rubber, glass), its joints, the
 * poses its maker gave it, and its shapes at four levels of detail that share their points.
 *
 * A model stands on y = 0 (a boat's waterline is at y = 0), faces +z and is as large as the real thing, in metres.
 * Merged, it is one mesh, or two with its glass; taken apart, its parts are meshes of their own under its joints.
 */
import * as THREE from 'three';
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import { COATED, GLASS, PLAIN, SHADE, setNight } from '../surfaces.mjs';

/* ------------------------------------------------------------------ the shapes, unpacked */
/** how many open edges are kept in mind while triangles are read: the next one mostly hangs on one of them */
export const WINDOW = 48;
/** the streams a shape is written in, in their order */
export const STREAMS = ['head', 'edge', 'vert', 'far', 'start', 'pos', 'nor', 'tint'];
export const LEVELS = ['high', 'medium', 'low', 'far'];
const FINE = 511.5;

/** a direction as two numbers from 0 to 1023: the sphere folded into a square */
export function fold(x, y, z) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / s, v = y / s;
  if (z < 0) { const a = (1 - Math.abs(v)) * (u < 0 ? -1 : 1), b = (1 - Math.abs(u)) * (v < 0 ? -1 : 1); u = a; v = b; }
  return [Math.round((u + 1) * FINE), Math.round((v + 1) * FINE)];
}
function unfold(a, b, out, at) {
  let x = a / FINE - 1, y = b / FINE - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { const u = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), v = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = u; y = v; }
  const l = Math.sqrt(x * x + y * y + z * z) || 1;
  out[at] = x / l; out[at + 1] = y / l; out[at + 2] = z / l;
}
/** the direction of each point as the faces round it have it, the larger ones counting more */
export function lean(pos, tri) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  return n;
}

/**
 * Reads one shape: its points in steps of the pack, their directions, and for each level its triangles and how many of
 * the points it uses. The coarsest level comes first and a finer one adds points to those before it. A triangle hangs
 * on an open edge of the ones before; its third corner is a new point (written as how far it is from where the
 * parallelogram on that edge would put it), one on the rim of what is there, or any other.
 */
function readShape(s, tinted, step) {
  const num = (k) => { const a = s[k]; let v = 0, bit = 0, b; do { b = a.data[a.at++]; v |= (b & 127) << bit; bit += 7; } while (b > 127); return v >>> 0; };
  const signed = (k) => { const v = num(k); return (v >>> 1) ^ -(v & 1); };
  let pos = new Int32Array(3 * 1024), count = 0, old = 0;
  const levels = [], counts = [];
  /** a new point, as it differs from the place foretold */
  const fresh = (x, y, z) => {
    if (count * 3 === pos.length) { const more = new Int32Array(pos.length * 2); more.set(pos); pos = more; }
    pos[count * 3] = x + signed('pos'); pos[count * 3 + 1] = y + signed('pos'); pos[count * 3 + 2] = z + signed('pos');
    return count++;
  };
  // the open edges, newest first: two corners as the next triangle will have them, and the one across
  const A = new Int32Array(WINDOW + 1), B = new Int32Array(WINDOW + 1), O = new Int32Array(WINDOW + 1), rim = new Int32Array(16);
  for (let level = LEVELS.length - 1; level >= 0; level--) {
    const n = num('head'), tri = new Uint32Array(n * 3);
    let open = 0;
    const drop = (k) => { A.copyWithin(k, k + 1, open); B.copyWithin(k, k + 1, open); O.copyWithin(k, k + 1, open); open--; };
    const push = (a, b, o) => {
      for (let k = 0; k < open; k++) if (A[k] === b && B[k] === a) { drop(k); return; }
      A.copyWithin(1, 0, open); B.copyWithin(1, 0, open); O.copyWithin(1, 0, open);
      A[0] = a; B[0] = b; O[0] = o; if (open < WINDOW) open++;
    };
    for (let t = 0; t < n; t++) {
      const e = s.edge.data[s.edge.at++];
      let a, b, c;
      if (e < 255) {
        b = A[e]; a = B[e]; const o = O[e]; drop(e);
        const code = s.vert.data[s.vert.at++];
        if (!code) c = fresh(pos[a * 3] + pos[b * 3] - pos[o * 3], pos[a * 3 + 1] + pos[b * 3 + 1] - pos[o * 3 + 1], pos[a * 3 + 2] + pos[b * 3 + 2] - pos[o * 3 + 2]);
        else if (code < 15) {
          let near = 0;
          for (let k = 0; k < open && near < code; k++) for (const x of [A[k], B[k]]) {
            if (x === a || x === b) continue;
            let known = false; for (let j = 0; j < near; j++) if (rim[j] === x) { known = true; break; }
            if (!known && near < 15) rim[near++] = x;
          }
          c = rim[code - 1];
        } else { old += signed('far'); c = old; }
      } else {
        const corner = (p) => { const v = num('start'); if (!v) return fresh(p < 0 ? 0 : pos[p * 3], p < 0 ? 0 : pos[p * 3 + 1], p < 0 ? 0 : pos[p * 3 + 2]); old += ((v - 1) >>> 1) ^ -((v - 1) & 1); return old; };
        a = corner(count - 1); b = corner(a); c = corner(b);
        push(a, b, c);
      }
      tri[t * 3] = a; tri[t * 3 + 1] = b; tri[t * 3 + 2] = c;
      push(b, c, a); push(c, a, b);
    }
    levels[level] = tri; counts[level] = count;
  }
  const at = Float32Array.from(pos.subarray(0, count * 3), (v) => v * step), nor = lean(at, levels[0]);
  for (let i = 0; i < count * 3; i += 3) { const [u, v] = fold(nor[i], nor[i + 1], nor[i + 2]); unfold(u + signed('nor'), v + signed('nor'), nor, i); }
  return { pos: at, nor, levels, counts, tints: tinted ? s.tint.data.subarray(s.tint.at, (s.tint.at += count)) : null };
}
/** all shapes of a pack, from its text; `tinted` says which of them have points of more than one finish */
export function unpack(text, shapes, tinted, step) {
  const bin = atob(text), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const all = inflateSync(bytes), s = {};
  let at = STREAMS.length * 4;
  STREAMS.forEach((k, i) => { const n = all[i * 4] | (all[i * 4 + 1] << 8) | (all[i * 4 + 2] << 16) | (all[i * 4 + 3] << 24); s[k] = { data: all.subarray(at, at + n), at: 0 }; at += n; });
  return Array.from({ length: shapes }, (_, i) => readShape(s, tinted[i], step));
}

/* ------------------------------------------------------------------ finishes, liveries and lamps */
/** the liveries every vehicle can wear beside its own */
const LIVERIES = {
  'Sunset orange': ['#e0532a', '#f3efe6'], 'Harbour navy': ['#22384d', '#f3efe6'], 'Lagoon teal': ['#168a9b', '#f3efe6'], 'Ranger green': ['#3d6b45', '#d9cba6'], 'Signal yellow': ['#f0b42a', '#2a2e32'],
  'Dune sand': ['#c9ae82', '#4a4f45'], 'Post red': ['#b3261e', '#f3efe6'], 'Glacier white': ['#f3efe6', '#22384d'], 'Slate grey': ['#6f7b84', '#22262b'], 'Midnight black': ['#1b1e22', '#8d949b'],
};
const ZONES = { paint: 'Body', accent: 'Second colour', interior: 'Seats', cloth: 'Cloth', wood: 'Wood' };
const WHITE = /white$/i;
/** which finish each of a model's colours is: the one that covers the most of it, and for its paint one that is not white */
function zonesOf(finishes, given = {}) {
  const order = finishes.filter((f) => !f[6] && f[5] > 0.95).sort((a, b) => b[7] - a[7]), not = (...c) => (f) => !c.includes(f[1]);
  const of = (k, r, ok = () => true) => (k in given ? order.find((f) => f[0] === given[k] || f[1] === given[k]) : order.find((f) => r.test(f[0]) && !WHITE.test(f[0]) && ok(f)) ?? order.find((f) => r.test(f[0]) && ok(f)))?.[1];
  const paint = of('paint', /^Paint/), accent = of('accent', /^Paint/, not(paint));
  const zones = { paint, accent, interior: of('interior', /^Seat/), cloth: of('cloth', /^Cloth/, not(paint, accent)), wood: of('wood', /^(Teak|Wood|Wicker)/) };
  return Object.fromEntries(Object.entries(zones).filter(([, c]) => c));
}

// what closes an open hull at its rim: it cannot be seen, but water behind it is not drawn, so that a boat is dry inside
const DRY = new THREE.MeshBasicMaterial({ name: 'dry', colorWrite: false, side: THREE.DoubleSide });
function dryOf(rim) {
  const at = rim.flatMap(([z, w, y]) => { const x = Math.max(0.005, w - 0.02); return [-x, y - 0.015, z, x, y - 0.015, z]; }), index = rim.slice(1).flatMap((_, i) => { const k = i * 2; return [k, k + 2, k + 1, k + 1, k + 2, k + 3]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  const m = new THREE.Mesh(g, DRY); m.name = 'dry'; m.renderOrder = 1; m.raycast = () => {};
  return m;
}

/* ------------------------------------------------------------------ a model out of its pack */
const vec = (a) => new THREE.Vector3(...a), DEG = Math.PI / 180;
/** the packs opened last, with their shapes ready */
const open = new Map();

export function studio(def) {
  const { name, finishes, parts, joints, moves, poses } = def, own = zonesOf(finishes, def.colours), stances = Object.keys(poses);
  const shapes = () => {
    let s = open.get(def);
    if (!s) { const tinted = []; for (const [, shape, finish] of parts) if (Array.isArray(finish)) tinted[shape] = true; s = unpack(def.data, def.shapes, tinted, def.step); }
    open.delete(def); open.set(def, s);
    if (open.size > 6) open.delete(open.keys().next().value);
    return s;
  };
  const COLORWAYS = { default: own, ...Object.fromEntries(Object.entries(LIVERIES).map(([k, [paint, accent]]) => [k, { ...own, ...('paint' in own ? { paint } : {}), ...('accent' in own ? { accent } : {}) }])) };
  const params = {
    ...(stances.length > 1 ? { stance: { type: 'choice', label: 'Pose', default: stances[0], options: stances, affects: 'pose', describe: 'How it stands, with its doors, wheels and sails, as its maker posed it.' } } : {}),
    ...('paint' in own ? { colorway: { type: 'choice', default: 'default', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'A livery. A colour of your own goes before it.' } } : {}),
    lights: { type: 'choice', default: 'At night', options: ['At night', 'On', 'Off'], label: 'Lights', affects: 'colors', describe: 'When its lamps are lit.' },
    ...Object.fromEntries(Object.entries(own).map(([k, v]) => [k, { type: 'color', default: v, label: ZONES[k], affects: 'colors', describe: `${ZONES[k]}: its colour.` }])),
    detail: { type: 'choice', default: 'high', options: LEVELS, label: 'Mesh detail', affects: 'geometry', describe: 'Fewer triangles as it is seen from farther off.' },
    mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'One mesh, and one for its glass. Off: a mesh for each part, on joints that move.' },
  };
  const rig = Object.fromEntries(Object.entries(moves).map(([k, m]) => [k, { axis: 'y', range: m.range, motion: m.slide || m.driver === 'roll' ? 'slide' : 'rotate', describe: m.label, ...(m.driver ? { driver: m.driver } : {}), ...(m.max ? { max: m.max } : {}), ...(m.gain ? { gain: m.gain } : {}) }]));

  /** where a joint is moved to, on the model as it stands */
  function placed(values) {
    const done = [];
    const at = (i) => {
      if (i < 0) return new THREE.Matrix4();
      if (done[i]) return done[i];
      const [, parent, kind, axis, where] = joints[i], v = values[i] ?? 0, own = new THREE.Matrix4();
      if (v) { if (kind === 's') own.makeTranslation(vec(axis).multiplyScalar(v)); else own.makeTranslation(vec(where)).multiply(new THREE.Matrix4().makeRotationAxis(vec(axis), v * DEG)).multiply(new THREE.Matrix4().makeTranslation(vec(where).negate())); }
      return (done[i] = at(parent).clone().multiply(own));
    };
    return joints.map((_, i) => at(i));
  }
  /** the points of a list of parts in one geometry, each moved by the matrix `at` gives for it */
  function geometryOf(list, level, look, at) {
    const all = shapes(); let points = 0, corners = 0;
    for (const [, shape] of list) { points += all[shape].counts[level]; corners += all[shape].levels[level].length; }
    if (!corners) return null;
    const pos = new Float32Array(points * 3), nor = new Float32Array(points * 3), col = new Float32Array(points * look.wide), surf = new Uint8Array(points * 4), index = new (points > 65535 ? Uint32Array : Uint16Array)(corners);
    let p = 0, c = 0;
    for (const part of list) {
      const [, shape, finish, , twin] = part, s = all[shape], n = s.counts[level], tri = s.levels[level], m = at(part)?.elements, [sx, sz, dx, dy, dz] = twin ?? [1, 1, 0, 0, 0], over = sx * sz < 0;
      for (let i = 0; i < n; i++) {
        const k = i * 3, o = (p + i) * 3, x = s.pos[k] * sx + dx, y = s.pos[k + 1] + dy, z = s.pos[k + 2] * sz + dz, u = s.nor[k] * sx, v = s.nor[k + 1], w = s.nor[k + 2] * sz;
        if (m) {
          pos[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; pos[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; pos[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          nor[o] = m[0] * u + m[4] * v + m[8] * w; nor[o + 1] = m[1] * u + m[5] * v + m[9] * w; nor[o + 2] = m[2] * u + m[6] * v + m[10] * w;
        } else { pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = u; nor[o + 1] = v; nor[o + 2] = w; }
        const f = Array.isArray(finish) ? finish[s.tints[i]] : finish;
        col.set(look.colour[f], (p + i) * look.wide); surf.set(look.surf[f], (p + i) * 4);
      }
      for (let i = 0; i < tri.length; i += 3) { index[c++] = tri[i] + p; index[c++] = tri[i + (over ? 2 : 1)] + p; index[c++] = tri[i + (over ? 1 : 2)] + p; }
      p += n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, look.wide)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  }
  const meshOf = (g, material, title) => { const m = new THREE.Mesh(g, material); m.name = title; m.castShadow = m.receiveShadow = true; return m; };

  function createAsset(user = {}) {
    const p = Object.fromEntries(Object.entries(params).map(([k, f]) => [k, f.type === 'choice' ? (f.options.includes(user[k]) ? user[k] : f.default) : user[k] ?? f.default]));
    const level = LEVELS.indexOf(p.detail), afar = p.detail === 'far', C = { ...own, ...COLORWAYS[p.colorway] };
    for (const k of Object.keys(own)) if (user[k] !== undefined) C[k] = user[k];
    // (all that has a zone's colour belongs to it, but for lamps and glass)
    const tone = (i) => { const [, colour, , , , see, glow] = finishes[i], z = !glow && see > 0.95 && Object.keys(own).find((k) => own[k] === colour); return new THREE.Color(z ? C[z] : colour); }, clear = (f) => finishes[Array.isArray(f) ? f[0] : f][5] < 0.95;
    const surf = finishes.map(([, , rough, metal, coat, , glow]) => [Math.round(rough * 255), Math.round(metal * 255), Math.round(coat * 255), glow && p.lights !== 'Off' ? (p.lights === 'On' ? 200 : 100) : 0]);
    // (from afar glass is drawn as something dark one cannot look through)
    const solid = { wide: 3, colour: finishes.map((f, i) => (f[5] < 0.95 ? tone(i).lerp(SHADE, 0.65) : tone(i)).toArray()), surf }, glass = { wide: 4, colour: finishes.map((f, i) => [...tone(i).toArray(), f[5]]), surf };
    const SOLID = p.detail === 'high' || p.detail === 'medium' ? COATED : PLAIN, values = joints.map((_, i) => poses[p.stance]?.[i] ?? 0), root = new THREE.Group();
    root.name = name;
    root.userData = { zones: C, merged: !!p.mergeForProduction, setNight };
    if (def.rim && !afar) root.add(dryOf(def.rim));
    if (p.mergeForProduction) {
      const M = placed(values), moved = ([, , , joint]) => (joint >= 0 && !M[joint].equals(STILL) ? M[joint] : null);
      const a = geometryOf(parts.filter((x) => afar || !clear(x[2])), level, solid, moved), b = afar ? null : geometryOf(parts.filter((x) => clear(x[2])), level, glass, moved);
      if (a) root.add(meshOf(a, SOLID, name)); if (b) root.add(meshOf(b, GLASS, `${name} glass`));
      return root;
    }
    const nodes = joints.map(([key], i) => { const n = new THREE.Group(); n.name = key; n.userData = { joint: i }; return n; });
    joints.forEach(([, parent], i) => { (nodes[parent] ?? root).add(nodes[i]); move(nodes[i], i, values[i]); });
    for (const part of parts) {
      const [title, , finish, joint] = part, off = joint >= 0 ? new THREE.Matrix4().makeTranslation(vec(joints[joint][4]).negate()) : null, see = clear(finish), g = geometryOf([part], level, see ? glass : solid, () => off);
      if (g) (nodes[joint] ?? root).add(meshOf(g, see ? GLASS : SOLID, title));
    }
    return root;
  }
  /** puts a joint where it is at `v`, degrees or metres from where it rests */
  function move(node, i, v) {
    const [, parent, kind, axis, where] = joints[i];
    node.position.set(...where); if (parent >= 0) node.position.sub(vec(joints[parent][4]));
    if (kind === 's') node.position.addScaledVector(vec(axis), v); else node.quaternion.setFromAxisAngle(vec(axis), v * DEG);
  }
  /** where each move is in the pose that a model is built in: { doors: 68 } */
  const poseOf = ({ stance } = {}) => Object.fromEntries(Object.entries(moves).map(([k, m]) => { const [i, ratio] = m.joints.find(([, r]) => r === 1) ?? m.joints[0]; return [k, (poses[stance ?? stances[0]]?.[i] ?? 0) / ratio]; }).filter(([, v]) => v));
  const known = new WeakMap();
  /** moves the joints of a model that was built in its parts: { doors: 60 } */
  function setPose(asset, pose = {}) {
    if (asset.userData.merged) return;
    let nodes = known.get(asset);
    if (!nodes) { nodes = []; asset.traverse((o) => { if (o.userData.joint !== undefined) nodes[o.userData.joint] = o; }); known.set(asset, nodes); }
    for (const [k, v] of Object.entries(pose)) if (moves[k] && Number.isFinite(v)) for (const [i, ratio] of moves[k].joints) if (nodes[i]) move(nodes[i], i, v * ratio);
  }
  return { params, rig, COLORWAYS, createAsset, setPose, poseOf };
}
const STILL = new THREE.Matrix4();
