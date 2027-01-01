/*
 * The tools of a collector of stones: a fitted sample box with an archive drawer and a lid, trays, a stepped plinth, a
 * cradle, cards and their holder, a hand lens, a geologist's hammer, the cube that shows the scale in photographs, and
 * the tables they stand on.
 * Generated geometry, palettes and lettering: MIT.
 */
import * as THREE from 'three';
import { glass, mesh, pieces, plain, steps, tone } from '../furniture/kit.mjs';
import { choice, crystal, Facets, gem, lengthOf, randomFor, range, rock, solid, TAU, toggle, write as letter } from './kit.mjs';

const { max, min } = Math, DEG = Math.PI / 180;
/* ------------------------------------------------------------------ shapes */
function box(w, h, d, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

function centeredExtrusion(shape, depth, bevel = 0, curveSegments = 6) {
  curveSegments = steps(curveSegments, 2);
  const b = Math.max(0, Math.min(bevel, depth * 0.45));
  const coreDepth = Math.max(0.00001, depth - b * 2);
  return new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth, steps: 1,
    bevelEnabled: b > 0,
    bevelSize: b, bevelThickness: b,
    bevelSegments: plain() ? 1 : 2, curveSegments
  }).translate(0, 0, -coreDepth / 2);
}

function roundedRectShape(width, height, radius) {
  const x = width / 2, y = height / 2;
  const r = Math.max(0.00001, Math.min(radius, x, y));
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  shape.closePath();
  return shape;
}

function roundedXY(width, height, depth, radius = 0.004, bevel = 0.0005) {
  const b = Math.max(0, Math.min(bevel, depth * 0.4, width * 0.1, height * 0.1));
  return centeredExtrusion(
    roundedRectShape(width - 2 * b, height - 2 * b, Math.max(0.00001, radius - b)),
    depth, b, 5
  );
}

function roundedPlate(width, depth, height, radius, x = 0, y = 0, z = 0, bevel = 0.0004) {
  return roundedXY(width, depth, height, radius, bevel)
    .rotateX(-Math.PI / 2).translate(x, y, z);
}

function roundedRing(width, depth, height, wall, radius, x = 0, y = 0, z = 0) {
  const shape = roundedRectShape(width, depth, radius);
  shape.holes.push(roundedRectShape(
    width - wall * 2, depth - wall * 2, Math.max(0.0005, radius - wall)
  ));
  return centeredExtrusion(shape, height, 0, 5)
    .rotateX(Math.PI / 2).translate(x, y, z);
}

function polygonShape(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  return shape;
}

function sidePrism(profileZY, width, bevel = 0.0006) {
  const shape = polygonShape(profileZY.map(([z, y]) => [-z, y]));
  return centeredExtrusion(shape, width, bevel, 4).rotateY(Math.PI / 2);
}

function uShell(width, depth, thickness, radius, height, centerY) {
  const x = width / 2, z = depth / 2;
  const ix = x - thickness, iz = -z + thickness;
  const ir = Math.max(0.001, radius - thickness);
  const shape = new THREE.Shape();
  shape.moveTo(-x, z);
  shape.lineTo(-x, -z + radius);
  shape.quadraticCurveTo(-x, -z, -x + radius, -z);
  shape.lineTo(x - radius, -z);
  shape.quadraticCurveTo(x, -z, x, -z + radius);
  shape.lineTo(x, z);
  shape.lineTo(ix, z);
  shape.lineTo(ix, iz + ir);
  shape.quadraticCurveTo(ix, iz, ix - ir, iz);
  shape.lineTo(-ix + ir, iz);
  shape.quadraticCurveTo(-ix, iz, -ix, iz + ir);
  shape.lineTo(-ix, z);
  shape.closePath();
  return centeredExtrusion(shape, height, 0, 6)
    .rotateX(Math.PI / 2).translate(0, centerY, 0);
}

function geometryFromTriangles(vertices) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

function quadXY(vertices, x, y, w, h, z = 0) {
  vertices.push(
    x, y, z, x + w, y, z, x + w, y + h, z,
    x, y, z, x + w, y + h, z, x, y + h, z
  );
}

function ribbon2D(vertices, points, width, z = 0) {
  if (points.length < 2) return;
  const left = [], right = [];
  for (let i = 0; i < points.length; i++) {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const dx = after[0] - before[0], dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length * width / 2, ny = dx / length * width / 2;
    left.push([points[i][0] + nx, points[i][1] + ny, z]);
    right.push([points[i][0] - nx, points[i][1] - ny, z]);
  }
  for (let i = 0; i < points.length - 1; i++) {
    vertices.push(...left[i], ...right[i], ...right[i + 1],
      ...left[i], ...right[i + 1], ...left[i + 1]);
  }
}

function gridRows(count) {
  const rows = Math.max(1, Math.round(Math.sqrt(count / 1.65)));
  return Array.from({ length: rows }, (_, i) =>
    Math.floor(count / rows) + (i < count % rows ? 1 : 0)
  );
}

/** the bars and gaps of Code 39, wide or narrow */
const CODE39 = {
  0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw',
  8: 'wnnwnnwnn', 9: 'nnwwnnwnn', '*': 'nwnnwnwnn',
};
function barcodeGeometry(id, width, height) {
  const code = `*${String(id).replace(/\D/g, '').padStart(3, '0')}*`;
  let units = 12;
  for (const c of code) units += [...CODE39[c]].reduce((n, v) => n + (v === 'w' ? 2.5 : 1), 1);
  const u = width / units;
  let x = 6 * u;
  const vertices = [];
  for (const c of code) {
    [...CODE39[c]].forEach((v, index) => {
      const w = u * (v === 'w' ? 2.5 : 1);
      if (index % 2 === 0) quadXY(vertices, x, 0, w, height);
      x += w;
    });
    x += u;
  }
  return geometryFromTriangles(vertices);
}

function sampleProfile(stations, y) {
  let index = 0;
  while (index < stations.length - 2 && y > stations[index + 1][0]) index++;
  const a = stations[index], b = stations[index + 1];
  const t0 = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const t = t0 * t0 * (3 - 2 * t0);
  return [
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
    THREE.MathUtils.lerp(a[3] || 0, b[3] || 0, t)
  ];
}

function gripSweep(stations, options = {}) {
  const along = steps(options.steps || 30, 6), radial = steps(options.radial || 14, 7);
  const minY = options.minY ?? stations[0][0];
  const maxY = options.maxY ?? stations[stations.length - 1][0];
  const inflate = options.inflate || 0;
  const positions = [], indices = [];
  for (let i = 0; i <= along; i++) {
    const y = THREE.MathUtils.lerp(minY, maxY, i / along);
    const [rx, rz, cx] = sampleProfile(stations, y);
    for (let j = 0; j < radial; j++) {
      const angle = j / radial * TAU;
      const wear = 1 + (options.wear || 0) * 0.008 * Math.sin(angle * 3 + y * 72);
      positions.push(cx + Math.cos(angle) * (rx + inflate) * wear,
        y, Math.sin(angle) * (rz + inflate) * wear);
    }
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + (j + 1) % radial;
      const c = b + radial, d = a + radial;
      indices.push(a, b, d, b, c, d);
    }
  }
  if (options.caps !== false) {
    const bottom = positions.length / 3;
    positions.push(sampleProfile(stations, minY)[2], minY, 0);
    const top = positions.length / 3;
    positions.push(sampleProfile(stations, maxY)[2], maxY, 0);
    for (let j = 0; j < radial; j++) {
      const next = (j + 1) % radial;
      indices.push(bottom, next, j);
      indices.push(top, along * radial + j, along * radial + next);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

function lensGeometry(radius, edgeThickness = 0.0012, sag = 0.0022) {
  const positions = [], indices = [];
  const rings = 5, segments = 40;
  const edges = [];
  for (const sign of [1, -1]) {
    const center = positions.length / 3;
    positions.push(0, 0, sign * (edgeThickness / 2 + sag));
    const starts = [];
    for (let ring = 1; ring <= rings; ring++) {
      const r = radius * ring / rings;
      starts.push(positions.length / 3);
      for (let j = 0; j < segments; j++) {
        const a = j / segments * TAU;
        positions.push(r * Math.cos(a), r * Math.sin(a),
          sign * (edgeThickness / 2 + sag * (1 - r * r / (radius * radius))));
      }
    }
    const tri = (a, b, c) => sign > 0 ? indices.push(a, b, c) : indices.push(a, c, b);
    for (let j = 0; j < segments; j++) {
      const next = (j + 1) % segments;
      tri(center, starts[0] + j, starts[0] + next);
      for (let i = 0; i < rings - 1; i++) {
        const a = starts[i] + j, b = starts[i + 1] + j;
        const c = starts[i + 1] + next, d = starts[i] + next;
        tri(a, b, c); tri(a, c, d);
      }
    }
    edges.push(starts[rings - 1]);
  }
  for (let j = 0; j < segments; j++) {
    const k = (j + 1) % segments;
    indices.push(edges[0] + j, edges[1] + j, edges[1] + k,
      edges[0] + j, edges[1] + k, edges[0] + k);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

const SAMPLE_INFO = [
  { title: 'QUARTZ', locality: 'ALPINE VEIN', formula: 'SIO2', id: 1 },
  { title: 'PYRITE', locality: 'NAVA JUN', formula: 'FES2', id: 2 },
  { title: 'MALACHITE', locality: 'COPPER BELT', formula: 'CU CARBONATE', id: 3 },
  { title: 'BASALT', locality: 'LAVA FIELD', formula: 'VOLCANIC ROCK', id: 4 },
  { title: 'AMMONITE', locality: 'JURASSIC BEDS', formula: 'FOSSIL / 180 MA', id: 5 },
  { title: 'FLUORITE', locality: 'HYDROTHERMAL', formula: 'CAF2', id: 6 }
];

/** a ribbed spiral shell, standing on its edge */
function ammonite(radius) {
  const rings = steps(108, 36), sides = steps(9, 5), turns = Math.PI * 4.7, grow = Math.log(11.8), f = new Facets({ rib: '#c9ad82', shell: '#e6d6b4', mouth: '#6f6250' }), rows = [], mid = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, a = -0.5 + t * turns, R = radius * 0.066 * Math.exp(grow * t), b = a + Math.atan2(turns, grow), tube = radius * (0.018 + 0.213 * t * t) * (1 + 0.075 * Math.cos(t * TAU * 36)), m = [Math.cos(a) * R, Math.sin(a) * R, 0];
    mid.push(m); rows.push(Array.from({ length: sides }, (_, j) => { const q = j / sides * TAU; return [m[0] - Math.sin(b) * Math.cos(q) * tube, m[1] + Math.cos(b) * Math.cos(q) * tube, Math.sin(q) * tube * 0.76]; }));
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; f.quad(rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], i % 9 < 2 ? 'rib' : 'shell'); }
  for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; f.tri(mid[0], rows[0][k], rows[0][j], 'shell'); f.tri(mid[rings], rows[rings][j], rows[rings][k], 'mouth'); }
  return f.geometry(40);
}

/* ------------------------------------------------------------------ what each part is made of */
const along = (id) => ({ id, along: true }), painted = solid({ roughness: 0.8 });
const MADE = {
  body: (c) => tone(c.primary, null, { roughness: 0.6, photo: along('wood-walnut') }), interior: (c) => tone(c.interior, null, { roughness: 0.66, photo: along('wood-oak') }),
  frame: (c) => tone(c.frame, null, { roughness: 0.62 }), liner: (c) => tone(c.liner, null, { roughness: 0.96, photo: { id: 'cloth-fleece', scale: 0.4 } }),
  trim: (c) => tone(c.trim, null, { roughness: 0.34, metalness: 0.75 }), metal: (c) => tone(c.metal, null, { roughness: 0.32, metalness: 0.8 }), iron: (c) => tone(c.iron, null, { roughness: 0.48, metalness: 0.55 }),
  glass: (c) => glass(c.glass, 0.26), stone: (c) => rock({ size: 0.003, second: ['#8f8a7c', 0.3], third: ['#3f4648', 0.15] }),
};
const WORN = { scuffs: 0.9, paper: 0.82, ink: 0.8, scale: 0.7, accent: 0.72 };

/** builds one of the tools into g */
function build(g, c, p, make) {
  const made = new Map(), finish = (zone) => { if (!made.has(zone)) made.set(zone, (MADE[zone] ?? (() => tone(c[zone], null, { roughness: WORN[zone] ?? 0.8 })))(c)); return made.get(zone); };
  function node(name, parent = g, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const object = new THREE.Group(); object.name = name; object.position.set(...position); object.rotation.set(...rotation); (parent.node ?? parent).add(object);
    return { node: object };
  }
  function add(entry, geometry, zone = 'body', name = '') {
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (zone === 'stone' && !geometry.attributes.color) { const color = new THREE.Color(c.stone), n = geometry.attributes.position.count; geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => color.toArray()).flat()), 3)); }
    mesh(entry.node, typeof zone === 'string' ? finish(zone) : zone, geometry).name = name;
  }
  const cylinder = (entry, rt, rb, h, n, x, y, z, zone, rx = 0, ry = 0, rz = 0, name = '') => add(entry, new THREE.CylinderGeometry(rt, rb, h, steps(n, 6)).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), zone, name);
  const wire = (entry, a, b, zone = 'trim', radius = 0.0015, n = 6, name = '') => curvedWire(entry, [a, b], zone, radius, 1, name, n);
  function curvedWire(entry, points, zone, radius, n = 20, name = '', radial = 6) {
    add(entry, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), n > 1 ? steps(n, 5) : 1, radius, plain() ? max(3, radial - plain()) : radial, false), zone, name);
  }
  const extrusion = (entry, shape, depth, zone, { bevel = 0, curveSegments = 6 } = {}, name = '') => add(entry, centeredExtrusion(shape, depth, bevel, curveSegments), zone, name);
  function screw(entry, position, normal = [0, 1, 0], radius = 0.0022, slot = 0.25) {
    if (plain() > 1) return;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...normal).normalize()), new THREE.Vector3(1, 1, 1));
    add(entry, new THREE.CylinderGeometry(radius * 0.89, radius, 0.00085, 10).applyMatrix4(m), 'trim', 'screw'); add(entry, box(radius * 1.35, 0.0001, radius * 0.21, 0, 0.00047, 0).rotateY(slot).applyMatrix4(m), 'iron', 'slot');
  }
  function write(entry, text, height, x, y, z, most = Infinity, zone = 'ink', rotation = [0, 0, 0]) {
    if (!text || (plain() > 1 && height < 0.0035)) return;
    const f = new Facets({ ink: c[zone] }); letter(f, String(text), 0, 0, 0, height, 'ink', { most });
    if (f.at.length) add(entry, f.geometry().rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(x, y, z), painted, 'lettering');
  }
  function rule(entry, x, y, width, thick, z, zone = 'ink') { const v = []; quadXY(v, x, y, width, thick, z); add(entry, geometryFromTriangles(v), zone, 'rule'); }

  /** one of six samples: quartz, pyrite, malachite, basalt, an ammonite, fluorite */
  function makeSpecimen(parent, index, r, position = [0, 0, 0], name = 'specimen') {
    const at = node(name, parent, position, [0, (index * 0.61) % TAU, 0]), kind = index % SAMPLE_INFO.length, rng = randomFor(5101 + index * 137);
    const stone = (x, y, z, color, grains) => { const q = new THREE.IcosahedronGeometry(1, plain() ? 1 : 2), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i), v = a.getY(i), w = a.getZ(i), k = 0.91 + 0.075 * Math.sin(u * 8.3 + v * 5.4 + w * 7.1 + index) + 0.028 * Math.sin(u * 18 - w * 13 + index * 0.71); a.setXYZ(i, u * x * k, (v * k + 1) * y, w * z * k); } q.computeVertexNormals(); const f = new Facets({ stone: color }); f.add(q, 'stone'); add(at, f.geometry(35), rock(grains), 'rock'); };
    const grown = (shape, h, wide, [main, tip, shadow, band], material, x, y, z, turn = [0, 0, 0], own = 40) => add(at, crystal(shape, h, wide, { crystal: main, tip, shadow, band, core: tip }, rng, kind === 2 ? 'malachite' : '', true).geometry(own).rotateZ(turn[2]).rotateX(turn[0]).rotateY(turn[1]).translate(x, y, z), material, 'crystal');
    const matrix = { size: r * 0.09, second: ['#c9c1ad', 0.3], third: ['#4b4f52', 0.16], glint: 0.3 };
    if (kind === 0) {
      stone(r, r * 0.14, r * 0.78, '#8d8777', matrix);
      for (let i = 0; i < 6; i++) { const a = i * 2.4, out = i ? r * (0.4 + rng() * 0.15) : 0, h = r * (i ? 0.72 + rng() * 0.52 : 1.6); grown('quartz', h, r * (i ? 0.22 : 0.3), ['#dfe8ea', '#ffffff', '#a9bcc4', '#eef3f3'], gem({ roughness: 0.1, clear: 0.75, cell: r * 0.3 }), Math.cos(a) * out, r * 0.12, Math.sin(a) * out, [i ? Math.sin(a) * 0.23 : 0.06, 0, i ? -Math.cos(a) * 0.26 : -0.09], 0); }
    } else if (kind === 1) {
      stone(r, r * 0.12, r * 0.78, '#9a948a', matrix);
      for (let i = 0; i < 5; i++) { const edge = r * (i ? 0.43 + rng() * 0.18 : 0.83), a = i * 2.1, out = i ? r * 0.58 : 0; grown('cubic', edge, edge / 2, ['#bd993f', '#e0c06a', '#86702f', '#caa850'], solid({ roughness: 0.26, metalness: 0.88 }), Math.cos(a) * out, r * 0.1, Math.sin(a) * out, [0, a, (rng() - 0.5) * 0.35], 0); }
    } else if (kind === 2) for (let i = 0; i < 5; i++) { const a = i * 1.57, out = i ? r * 0.5 : 0, h = r * (i ? 0.62 + rng() * 0.2 : 1.05); grown('botryoidal', h, r * (i ? 0.46 : 0.6), ['#1f8a58', '#5cc08c', '#0e5436', '#0b3f2a'], solid({ roughness: 0.28 }), Math.cos(a) * out, 0, Math.sin(a) * out * 0.8); } else if (kind === 3) stone(r, r * 0.62, r * 0.82, '#4b4f50', { size: r * 0.12, second: ['#333738', 0.34], third: ['#8a9a58', 0.06], holes: 0.25, glint: 0.2 });
    else if (kind === 4) { stone(r * 0.96, r * 0.11, r * 0.83, '#b9ab8d', { size: r * 0.07, second: ['#d3c9b0', 0.3] }); add(at, ammonite(r).rotateX(-1.12).rotateZ(0.3).translate(0, r * 0.57, 0), solid({ roughness: 0.5 }), 'ammonite'); } else {
      stone(r * 0.9, r * 0.13, r * 0.78, '#8d8a84', matrix);
      for (let i = 0; i < 4; i++) { const h = r * (i ? 0.72 + rng() * 0.3 : 1.35), a = i * 2.5, out = i ? r * 0.49 : 0; grown('octahedral', h, h / 2, [['#8a63c4', '#b79be0', '#553a8c', '#9f7fd0'], ['#5fae9c', '#a5dccf', '#35705f', '#7cc4b3']][i % 2], gem({ roughness: 0.14, clear: 0.7, cell: r * 0.3 }), Math.cos(a) * out, r * 0.14, Math.sin(a) * out, [0, a, 0.15], 0); }
    }
  }

  function topScuffs(entry, width, depth, y, seed = 1, zone = 'scuffs') {
    const count = Math.floor(p.wear * 30);
    if (!count) return;
    const random = randomFor(seed);
    const vertices = [];
    for (let i = 0; i < count; i++) {
      const front = random() > 0.5 ? 1 : -1;
      const x = (random() - 0.5) * (width - 0.025);
      const z = front * (depth / 2 - 0.003 - random() * 0.004);
      const length = Math.min(width * 0.07, 0.003 + random() * 0.010);
      const w = 0.00012 + random() * 0.00026;
      vertices.push(
        x, y, z, x + length, y, z + w * 0.3, x + length * 0.8, y, z + w,
        x, y, z, x + length * 0.8, y, z + w, x - length * 0.1, y, z + w * 0.4
      );
    }
    add(entry, geometryFromTriangles(vertices), zone, 'edge_fiber_scuffs');
  }

  function faceScuffs(entry, width, height, z, seed = 11, zone = 'scuffs') {
    const count = Math.floor(p.wear * 16);
    if (!count) return;
    const random = randomFor(seed);
    const vertices = [];
    for (let i = 0; i < count; i++) {
      const x = (random() - 0.5) * width * 0.85;
      const y = (random() - 0.5) * height * 0.84;
      const length = Math.min(width * 0.18, 0.002 + random() * 0.005);
      ribbon2D(vertices, [[x, y], [x + length, y + length * 0.25]], 0.00014, z);
    }
    add(entry, geometryFromTriangles(vertices), zone, 'fine_surface_scuffs');
  }

  function makeCard(parent, width, height, info, name = 'card', position = [0, 0, 0], rotation = [0, 0, 0]) {
    const card = node(name, parent, position, rotation);
    const thickness = 0.0007;
    const cut = Math.min(width * 0.055, height * 0.12) *
      (p.style === 'Field' ? 0.45 + p.wear : 0.12 + p.wear * 0.45);
    const notch = Math.min(0.0010, p.wear * width * 0.012);
    const shape = polygonShape([
      [-width / 2, 0], [width / 2 - cut * 0.3, 0],
      [width / 2, cut * 0.3], [width / 2, height * 0.37],
      [width / 2 - notch, height * 0.385], [width / 2, height * 0.40],
      [width / 2, height - cut], [width / 2 - cut, height],
      [-width / 2, height]
    ]);
    extrusion(card, shape, thickness, 'paper', {}, 'archival_card_stock');

    if (p.labelDensity === 0) return card;
    const x = -width / 2 + width * 0.065;
    const usable = width * 0.87;
    const z = thickness / 2 + 0.000025;
    const title = info.title || 'GEOLOGICAL SAMPLE';
    if (p.labelDensity === 1) {
      write(card, title, height * 0.25, x, height * 0.36, z, usable);
      rule(card, x, height * 0.19, usable * 0.30, height * 0.018, z, 'accent');
      return card;
    }

    write(card, info.header || 'STRATA / CATALOG', height * 0.090,
      x, height * 0.81, z, usable, 'accent');
    write(card, title, height * 0.172, x, height * 0.535, z, usable);
    rule(card, x, height * 0.437, usable, Math.max(0.00008, height * 0.009), z);
    write(card, info.locality || 'LOCALITY / FIELD RECORD', height * 0.092,
      x, height * 0.285, z, usable);
    write(card, info.formula || 'SPECIMEN / INVENTORY', height * 0.080,
      x, height * 0.115, z, p.labelDensity === 3 ? usable * 0.66 : usable);

    if (p.labelDensity >= 3) {
      const code = barcodeGeometry(info.id || 1, usable * 0.30, height * 0.16);
      code.translate(x + usable * 0.70, height * 0.08, z + 0.000005);
      add(card, code, 'ink', 'code39_inventory_bars');
      write(card, `NO. ${String(info.id || 1).padStart(3, '0')}`, height * 0.068,
        x + usable * 0.62, height * 0.81, z, usable * 0.38);
    }

    if (height > 0.06) {
      const reverse = node('cardReverse', card, [0, 0, -thickness / 2 - 0.000025], [0, Math.PI, 0]);
      write(reverse, 'COLLECTOR / DATE', height * 0.07, x, height * 0.80, 0, usable);
      for (let i = 0; i < 4; i++) {
        rule(reverse, x, height * (0.65 - i * 0.13), usable, height * 0.0035, 0, 'stone');
      }
      write(reverse, 'STRATA - GEOLOGICAL RECORD', height * 0.050,
        x, height * 0.075, 0, usable, 'accent');
    }
    return card;
  }

  function makePlacard(parent, width, height, info, name = 'placard',
    position = [0, 0, 0], compact = true) {
    const holder = node(name, parent, position);
    const angle = compact ? -1.04 : -0.25;
    const baseDepth = compact ? Math.max(0.020, height * 0.80) : 0.047;
    const baseHeight = compact ? 0.002 : 0.0038;
    const bottomZ = baseDepth * 0.34;

    add(holder, roundedPlate(width + 0.007, baseDepth, baseHeight,
      Math.min(0.006, baseDepth * 0.2), 0, baseHeight / 2, 0),
    p.style === 'Laboratory' ? 'metal' : 'trim', 'weighted_label_foot');
    add(holder, roundedPlate(width * 0.80, baseDepth * 0.64, 0.0007,
      0.003, 0, 0.00045, 0), 'liner', 'non_slip_label_pad');

    const mount = node('cardChannel', holder, [0, baseHeight + 0.001, bottomZ], [angle, 0, 0]);
    const rail = 0.0016;
    const outerW = width / 2 + rail;
    const channelH = height * 0.74;
    const u = polygonShape([
      [-outerW, 0], [outerW, 0], [outerW, channelH],
      [width / 2 - 0.0005, channelH], [width / 2 - 0.0005, 0.0024],
      [-width / 2 + 0.0005, 0.0024], [-width / 2 + 0.0005, channelH],
      [-outerW, channelH]
    ]);
    extrusion(mount, u, 0.0013, p.style === 'Laboratory' ? 'metal' : 'trim',
      { bevel: 0.00018 }, 'open_top_card_channel');
    makeCard(mount, width, height, info, 'card', [0, 0.0013, -0.0006]);

    for (const sign of [-1, 1]) {
      const x = sign * width * 0.36;
      const topY = baseHeight + 0.001 + Math.cos(angle) * height * 0.56;
      const topZ = bottomZ + Math.sin(angle) * height * 0.56 - 0.002;
      curvedWire(holder, [
        [x, baseHeight, -baseDepth * 0.38],
        [x, baseHeight + 0.003, -baseDepth * 0.40],
        [x, topY, topZ]
      ], 'trim', compact ? 0.00085 : 0.00135, 10, 'bent_rear_stay', 5);
    }
    return holder;
  }

  function makeScaleCube(parent, position = [0, 0, 0], yaw = 0) {
    const cube = node('scaleCube', parent, position, [0, yaw, 0]);
    const size = 0.020;
    const bevel = 0.00035 + p.wear * 0.00016;
    add(cube, roundedXY(size, size, size, bevel * 1.3, bevel)
      .translate(0, size / 2, 0), 'frame', 'twenty_millimeter_cube');

    const faces = [
      { name: 'north', letter: 'N', normal: [0, 0, 1], rotation: [0, 0, 0] },
      { name: 'east', letter: 'E', normal: [1, 0, 0], rotation: [0, Math.PI / 2, 0] },
      { name: 'south', letter: 'S', normal: [0, 0, -1], rotation: [0, Math.PI, 0] },
      { name: 'west', letter: 'W', normal: [-1, 0, 0], rotation: [0, -Math.PI / 2, 0] },
      { name: 'top', letter: 'UP', normal: [0, 1, 0], rotation: [-Math.PI / 2, 0, 0] },
      { name: 'bottom', letter: '20', normal: [0, -1, 0], rotation: [Math.PI / 2, 0, 0] }
    ];
    for (const face of faces) {
      const n = face.normal;
      const f = node(`cube_${face.name}`, cube,
        [n[0] * (size / 2 + 0.00001), size / 2 + n[1] * (size / 2 + 0.00001),
          n[2] * (size / 2 + 0.00001)], face.rotation);
      add(f, roundedXY(0.0168, 0.0168, 0.00008, 0.00035, 0),
        'scale', 'calibration_face');
      const glyphH = face.letter.length > 1 ? 0.0060 : 0.0082;
      const glyphW = lengthOf(face.letter, glyphH);
      write(f, face.letter, glyphH, -glyphW / 2, -0.0043, 0.000065, 0.0135);
      const marks = [];
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          if ((i + j) % 2 === 0) quadXY(marks, -0.0076 + i * 0.0038,
            -0.0077 + j * 0.00125, 0.0038, 0.00125, 0.000065);
        }
      }
      add(f, geometryFromTriangles(marks), 'ink', 'alternating_scale_checks');
      if (p.labelDensity > 1) {
        write(f, '20 MM', 0.0017, -0.0036, 0.0054, 0.000065, 0.0095);
      }
    }
    return cube;
  }

  function makeMagnifier(parent, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const loupe = node('magnifyingLens', parent, position, rotation);
    const centerY = 0.143, outerR = 0.039, innerR = 0.034;
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, centerY, outerR - 0.0005, 0, TAU, false);
    const hole = new THREE.Path();
    hole.absarc(0, centerY, innerR + 0.0005, 0, TAU, true);
    rimShape.holes.push(hole);
    extrusion(loupe, rimShape, 0.007, 'metal',
      { bevel: 0.0005, curveSegments: 20 }, 'true_annular_optical_rim');

    for (const side of [-1, 1]) {
      add(loupe, new THREE.TorusGeometry(innerR + 0.00065, 0.00075, 5, 40)
        .translate(0, centerY, side * 0.0033), 'trim', 'lens_retaining_bead');
    }
    add(loupe, lensGeometry(innerR).translate(0, centerY, 0), 'glass', 'biconvex_optical_glass');

    const neck = polygonShape([
      [-0.0065, 0.089], [0.0065, 0.089], [0.0085, 0.108],
      [0.005, 0.115], [-0.005, 0.115], [-0.0085, 0.108]
    ]);
    extrusion(loupe, neck, 0.0065, 'metal', { bevel: 0.0007 }, 'tapered_lens_neck');

    const profile = [
      [0.002, 0.0078, 0.0068, 0],
      [0.009, 0.0115, 0.0090, 0],
      [0.030, 0.0110, 0.0092, -0.001],
      [0.070, 0.0092, 0.0075, -0.001],
      [0.092, 0.0070, 0.0065, 0],
      [0.099, 0.0065, 0.0060, 0]
    ];
    add(loupe, gripSweep(profile, { steps: 25, wear: p.wear }),
      p.style === 'Museum' ? 'body' : 'frame', 'continuous_loupe_grip');

    for (const y of [0.010, 0.084, 0.091]) {
      add(loupe, gripSweep(profile, {
        steps: 2, minY: y, maxY: y + 0.0025, inflate: 0.0003, caps: false
      }), 'trim', 'turned_grip_ferrule');
    }
    if (p.style === 'Field') {
      for (let i = 0; i < 6; i++) {
        const y = 0.026 + i * 0.007;
        add(loupe, gripSweep(profile, {
          steps: 2, minY: y, maxY: y + 0.0013, inflate: 0.00025, caps: false
        }), 'liner', 'field_grip_rib');
      }
    }
    screw(loupe, [0, 0.104, 0.0041], [0, 0, 1], 0.0025, -0.7);

    const glintPoints = [];
    for (let i = 0; i <= 16; i++) {
      const a = 0.35 + i / 16 * 0.88;
      glintPoints.push([Math.cos(a) * 0.0306, centerY + Math.sin(a) * 0.0306, 0.0023]);
    }
    curvedWire(loupe, glintPoints, 'scale', 0.00026, 18, 'subtle_optical_edge_highlight', 4);

    if (p.labelDensity > 1) {
      write(loupe, '5X', 0.0036, -0.0030, 0.094, 0.0042, 0.009);
      const ticks = [];
      for (let i = 0; i <= 8; i++) {
        const x = -0.008 + i * 0.002;
        ribbon2D(ticks, [[x, centerY - 0.0300], [x, centerY - 0.0300 + (i % 4 === 0 ? 0.0025 : 0.0012)]],
          0.00016, 0.0019);
      }
      add(loupe, geometryFromTriangles(ticks), 'ink', 'etched_optical_ticks');
    }
    return loupe;
  }

  function makeHammer(parent, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const hammer = node('hammer', parent, position, rotation);
    const gripProfile = [
      [0.006, 0.0100, 0.0080, 0.006],
      [0.014, 0.0162, 0.0110, 0.006],
      [0.035, 0.0164, 0.0115, 0.004],
      [0.090, 0.0148, 0.0107, 0],
      [0.145, 0.0134, 0.0098, -0.002],
      [0.197, 0.0113, 0.0085, -0.001],
      [0.221, 0.0102, 0.0080, 0]
    ];
    add(hammer, gripSweep(gripProfile, { steps: 38, radial: 14, wear: p.wear }),
      'frame', 'continuous_ergonomic_hammer_grip');

    for (let i = 0; i < 9; i++) {
      const y = 0.030 + i * 0.017;
      add(hammer, gripSweep(gripProfile, {
        steps: 2, minY: y, maxY: y + 0.0017, inflate: 0.00018, caps: false
      }), p.style === 'Museum' ? 'liner' : 'iron', 'molded_grip_groove');
    }
    for (const y of [0.015, 0.207]) {
      add(hammer, gripSweep(gripProfile, {
        steps: 3, minY: y, maxY: y + 0.0055, inflate: 0.0003, caps: false
      }), 'accent', 'grip_identification_band');
    }

    const shank = [
      [0.211, 0.0090, 0.0073, 0], [0.232, 0.0085, 0.0070, 0],
      [0.272, 0.0075, 0.0088, 0], [0.289, 0.0100, 0.0095, 0]
    ];
    add(hammer, gripSweep(shank, { steps: 13, radial: 10 }), 'metal', 'forged_tapered_shank');

    const head = new THREE.Shape();
    head.moveTo(-0.059, 0.278);
    head.lineTo(-0.059, 0.307);
    head.lineTo(-0.019, 0.312);
    head.quadraticCurveTo(0.010, 0.315, 0.032, 0.303);
    head.bezierCurveTo(0.061, 0.292, 0.089, 0.265, 0.104, 0.244);
    head.quadraticCurveTo(0.078, 0.264, 0.050, 0.278);
    head.quadraticCurveTo(0.024, 0.289, 0.011, 0.283);
    head.lineTo(0.010, 0.274);
    head.lineTo(-0.020, 0.274);
    head.lineTo(-0.034, 0.278);
    head.closePath();
    extrusion(hammer, head, 0.031, 'metal',
      { bevel: 0.0015, curveSegments: 7 }, 'continuous_forged_pick_head');

    const cheek = roundedXY(0.023, 0.023, 0.0008, 0.003, 0.00015);
    cheek.translate(-0.005, 0.293, 0.0159);
    add(hammer, cheek, 'iron', 'recessed_head_stamp');
    if (p.labelDensity > 0) {
      write(hammer, 'GEO', 0.0051, -0.0130, 0.2905, 0.0164, 0.019, 'scale');
      write(hammer, 'STRATA', 0.0055, -0.0120, 0.233, 0.0085, 0.027);
    }

    add(hammer, roundedXY(0.022, 0.024, 0.0012, 0.0015, 0.0002)
      .rotateY(-Math.PI / 2).translate(-0.0608, 0.2925, 0),
    'metal', 'polished_striking_face');
    cylinder(hammer, 0.0034, 0.0034, 0.0012, 12, 0, 0.3124, 0, 'iron', 0, 0, 0, 'peened_head_eye');

    const heelRing = new THREE.TorusGeometry(0.0044, 0.0011, 5, 14);
    heelRing.translate(0.006, 0.005, 0.0088);
    add(hammer, heelRing, 'trim', 'lanyard_eye');
    if (p.style === 'Field') {
      curvedWire(hammer, [
        [0.003, 0.006, 0.010], [-0.008, 0.012, 0.011],
        [-0.021, 0.025, 0.005], [-0.011, 0.036, 0],
        [0.012, 0.019, 0.007], [0.009, 0.006, 0.010]
      ], 'interior', 0.0012, 26, 'woven_wrist_loop', 5);
    }
    const scuffs = node('hammerWear', hammer, [-0.026, 0.294, 0.0161]);
    faceScuffs(scuffs, 0.044, 0.020, 0, 481, 'scale');
    return hammer;
  }

  function makeCradle(parent, radius, position = [0, 0, 0], name = 'cradle') {
    const cradle = node(name, parent, position);
    const baseH = 0.0035;
    const stemTop = baseH + radius * 0.24;
    add(cradle, roundedPlate(radius * 2.55, radius * 2.05, baseH,
      radius * 0.65, 0, baseH / 2, 0, 0.00045), 'frame', 'oval_cradle_foot');
    add(cradle, roundedRing(radius * 2.38, radius * 1.87, 0.0009,
      0.0010, radius * 0.60, 0, baseH + 0.0004, 0), 'trim', 'cradle_foot_inlay');
    cylinder(cradle, radius * 0.105, radius * 0.15, radius * 0.24,
      12, 0, baseH + radius * 0.12, 0, 'trim', 0, 0, 0, 'cradle_pedestal');

    for (const sign of [-1, 1]) {
      const jaw = node(sign < 0 ? 'cradleLeft' : 'cradleRight', cradle, [0, stemTop, 0]);
      const points = [
        [0, 0, 0],
        [sign * radius * 0.48, radius * 0.09, 0],
        [sign * radius * 0.86, radius * 0.43, 0],
        [sign * radius * 0.98, radius * 0.84, 0]
      ];
      curvedWire(jaw, points, 'trim', Math.max(0.0011, radius * 0.055), 20, 'continuous_support_arm', 7);
      curvedWire(jaw, [
        [sign * radius * 0.88, radius * 0.48, 0],
        [sign * radius * 0.96, radius * 0.70, 0],
        [sign * radius * 0.98, radius * 0.85, 0]
      ], 'liner', Math.max(0.00165, radius * 0.075), 10, 'soft_support_tip', 7);
    }
    curvedWire(cradle, [
      [0, stemTop, 0],
      [0, stemTop + radius * 0.17, -radius * 0.52],
      [0, stemTop + radius * 0.64, -radius * 0.82]
    ], 'trim', Math.max(0.0011, radius * 0.05), 16, 'rear_saddle_arm', 6);
    curvedWire(cradle, [
      [0, stemTop + radius * 0.45, -radius * 0.76],
      [0, stemTop + radius * 0.66, -radius * 0.82]
    ], 'liner', Math.max(0.0017, radius * 0.08), 6, 'rear_protective_tip', 7);
    cylinder(cradle, radius * 0.15, radius * 0.15, radius * 0.12, 14,
      radius * 0.30, stemTop * 0.72, 0, 'metal', 0, 0, Math.PI / 2, 'adjustment_thumbwheel');
    screw(cradle, [radius * 0.37, stemTop * 0.72, 0], [1, 0, 0],
      radius * 0.075, 0.5);
    return { entry: cradle, specimenY: stemTop - radius * 0.08 };
  }

  function miniPlinth(parent, radius, position) {
    const plinth = node('plinth', parent, position);
    const w = radius * 2.5, d = radius * 1.95;
    const profile = [
      [d / 2, 0], [d / 2, 0.004], [d * 0.19, 0.004],
      [d * 0.19, 0.008], [-d / 2, 0.008], [-d / 2, 0]
    ];
    add(plinth, sidePrism(profile, w, 0.0005), 'frame', 'continuous_two_level_mini_plinth');
    add(plinth, roundedPlate(w * 0.86, d * 0.56, 0.0009, 0.002,
      0, 0.0085, -d * 0.14, 0), 'liner', 'upper_specimen_pad');
    return 0.008;
  }

  function makeTray(parent, width, depth, position = [0, 0, 0]) {
    const tray = node('tray', parent, position);
    const rim = p.style === 'Field' ? 0.009 : 0.007;
    const radius = p.style === 'Laboratory' ? 0.014 : 0.010;
    const height = 0.041;
    add(tray, roundedPlate(width, depth, 0.007, radius, 0, 0.0035, 0, 0.0006),
      'interior', 'removable_tray_floor');
    add(tray, roundedRing(width, depth, height - 0.007, rim, radius,
      0, (height + 0.007) / 2, 0), 'body', 'continuous_open_tray_rim');
    add(tray, roundedRing(width - 0.002, depth - 0.002, 0.0012, 0.0014,
      radius - 0.001, 0, height + 0.0004, 0), 'trim', 'fine_tray_edge_binding');

    const dividers = node('dividers', tray);
    const labels = node('placards', tray);
    const specimens = node('specimens', tray);
    const cradles = node('cradles', tray);
    const plinths = node('plinths', tray);

    const rows = gridRows(p.compartmentCount);
    const innerW = width - rim * 2;
    const innerD = depth - rim * 2;
    const dividerT = p.style === 'Laboratory' ? 0.0030 : 0.0044;
    const rowD = innerD / rows.length;
    const cells = [];
    let index = 0;

    for (let row = 0; row < rows.length; row++) {
      const z0 = -innerD / 2 + row * rowD;
      const count = rows[row], cellW = innerW / count;
      if (row > 0) {
        add(dividers, roundedPlate(innerW, dividerT, 0.028, 0.0008,
          0, 0.022, z0, 0.0005), 'interior', `cross_divider_${row}`);
      }
      for (let column = 0; column < count; column++) {
        const x0 = -innerW / 2 + column * cellW;
        const cx = x0 + cellW / 2, cz = z0 + rowD / 2;
        if (column > 0) {
          add(dividers, roundedPlate(dividerT, rowD - dividerT, 0.028, 0.0008,
            x0, 0.022, cz, 0.0005), 'interior', `row_${row}_divider_${column}`);
        }
        add(tray, roundedPlate(cellW - dividerT - 0.005, rowD - dividerT - 0.005,
          0.0017, 0.005, cx, 0.0080, cz, 0.0002), 'liner', `fitted_felt_cell_${index + 1}`);
        const info = SAMPLE_INFO[index % SAMPLE_INFO.length];
        const labelWidth = Math.min(0.129, cellW * 0.78);
        const labelHeight = Math.min(0.026, rowD * 0.21);
        makePlacard(labels, labelWidth, labelHeight, {
          ...info,
          title: `${String(index + 1).padStart(2, '0')} ${info.title}`,
          id: index + 1
        }, 'placard', [cx, 0.009, z0 + rowD - 0.012], true);

        const r = Math.min(cellW * 0.24, rowD * 0.18, 0.038);
        const specimenZ = cz - rowD * 0.075;
        let specimenY = 0.009;
        if (index % 6 === 2) {
          const support = makeCradle(cradles, r, [cx, 0.009, specimenZ]);
          specimenY += support.specimenY;
        } else if (index % 6 === 1) {
          specimenY += miniPlinth(plinths, r, [cx, 0.009, specimenZ]);
        } else {
          add(tray, roundedPlate(r * 2.2, r * 1.8, 0.0010, r * 0.55,
            cx, 0.0095, specimenZ, 0), 'frame', `specimen_rest_${index + 1}`);
          specimenY += 0.001;
        }
        if (p.showSpecimens) makeSpecimen(specimens, index, r,
          [cx, specimenY, specimenZ], 'specimen');

        cells.push({ cx, cz, width: cellW, depth: rowD, floorY: 0.009 });
        index++;
      }
    }

    // Small metal lift loops are open geometry, not solid handle-shaped blocks.
    for (const sign of [-1, 1]) {
      const x = sign * (width / 2 - rim * 0.48);
      curvedWire(tray, [
        [x, height - 0.004, -0.025], [x, height + 0.015, -0.020],
        [x, height + 0.019, 0.020], [x, height - 0.004, 0.025]
      ], 'trim', 0.00165, 22, 'open_tray_lift_loop', 6);
    }
    const last = cells[cells.length - 1];
    makeScaleCube(tray, [
      last.cx + Math.min(last.width * 0.32, last.width / 2 - 0.017),
      last.floorY + 0.001,
      last.cz + last.depth * 0.035
    ], -0.17);
    topScuffs(tray, width, depth, height + 0.00105, 632);
    return tray;
  }

  function makeSteppedPlinth() {
    const rows = gridRows(p.compartmentCount);
    const maxColumns = Math.max(...rows);
    const width = maxColumns * 0.116 + 0.030;
    const depth = rows.length * 0.106 + 0.020;
    const rowD = depth / rows.length;
    const base = 0.014, rise = 0.026;
    const plinth = node('plinth');
    const profile = [[depth / 2, 0], [depth / 2, base + rise]];
    for (let i = 0; i < rows.length; i++) {
      const z = depth / 2 - (i + 1) * rowD;
      profile.push([z, base + (i + 1) * rise]);
      if (i < rows.length - 1) profile.push([z, base + (i + 2) * rise]);
    }
    profile.push([-depth / 2, 0]);
    add(plinth, sidePrism(profile, width, 0.0012),
      p.style === 'Laboratory' ? 'frame' : 'body', 'single_continuous_stepped_body');
    add(plinth, roundedPlate(width - 0.006, depth - 0.006, 0.0030,
      0.008, 0, 0.0017, 0), 'frame', 'recessed_plinth_sole');

    const samples = node('specimens', plinth);
    const labels = node('placards', plinth);
    let index = 0;
    let cubePosition = [0, 0, 0];
    for (let row = 0; row < rows.length; row++) {
      const count = rows[row], cellW = (width - 0.016) / count;
      const zMin = -depth / 2 + row * rowD;
      const level = base + (rows.length - row) * rise;
      for (let col = 0; col < count; col++) {
        const x = -(width - 0.016) / 2 + (col + 0.5) * cellW;
        const z = zMin + rowD * 0.49;
        add(plinth, roundedRing(cellW * 0.91, rowD * 0.82, 0.0014, 0.0013,
          0.007, x, level + 0.0008, z), 'trim', 'inlaid_step_border');
        add(plinth, roundedPlate(cellW * 0.89, rowD * 0.80, 0.0013,
          0.006, x, level + 0.0010, z, 0), 'liner', 'step_specimen_lining');
        const r = Math.min(cellW * 0.245, rowD * 0.255);
        if (p.showSpecimens) makeSpecimen(samples, index, r,
          [x, level + 0.002, z - 0.004], 'specimen');
        const info = SAMPLE_INFO[index % SAMPLE_INFO.length];
        makeCard(labels, Math.min(0.096, cellW * 0.82), 0.019,
          { ...info, title: `${String(index + 1).padStart(2, '0')} ${info.title}`, id: index + 1 },
          'placard', [x, level - 0.022, zMin + rowD + 0.0014]);
        cubePosition = [x + cellW * 0.32, level + 0.002, z + rowD * 0.12];
        index++;
      }
    }
    makeScaleCube(plinth, cubePosition, 0.21);
    topScuffs(plinth, width, depth, base + rows.length * rise + 0.0013, 914);
  }

  function makeStandaloneCradle() {
    const base = node('cradleBase');
    add(base, roundedPlate(0.132, 0.116, 0.007, 0.031, 0, 0.0035, 0),
      p.style === 'Laboratory' ? 'frame' : 'body', 'integrated_cradle_presentation_base');
    const support = makeCradle(base, 0.041, [0, 0.007, -0.014]);
    const samples = node('specimens', base);
    if (p.showSpecimens) makeSpecimen(samples, 2, 0.041,
      [0, 0.007 + support.specimenY, -0.014], 'specimen');
    makePlacard(base, 0.094, 0.029, SAMPLE_INFO[2], 'placard', [0, 0.007, 0.044], true);
    topScuffs(base, 0.132, 0.116, 0.0071, 1112);
  }

  function strap(parent, x, z, halfWidth, drop) {
    const shape = polygonShape([
      [-halfWidth - 0.004, 0.012],
      [-halfWidth, -drop + 0.006],
      [-halfWidth + 0.004, -drop],
      [halfWidth - 0.004, -drop],
      [halfWidth, -drop + 0.006],
      [halfWidth + 0.004, 0.012],
      [halfWidth + 0.0015, 0.012],
      [halfWidth - 0.0025, -drop + 0.007],
      [halfWidth - 0.005, -drop + 0.0028],
      [-halfWidth + 0.005, -drop + 0.0028],
      [-halfWidth + 0.0025, -drop + 0.007],
      [-halfWidth - 0.0015, 0.012]
    ]);
    add(parent, centeredExtrusion(shape, 0.010, 0.0005).translate(x, 0, z), 'frame', 'fitted_tool_retaining_strap');
    screw(parent, [x - halfWidth - 0.0027, 0.010, z], [0, -1, 0], 0.0018, 0.4);
    screw(parent, [x + halfWidth + 0.0027, 0.010, z], [0, -1, 0], 0.0018, -0.3);
  }

  function makeDrawer(parent) {
    const drawer = node('drawer', parent, [0, 0.026, 0.004 + p.drawerPull]);
    const width = 0.584, depth = 0.328;
    add(drawer, roundedPlate(width, depth, 0.006, 0.008, 0, 0.003, 0),
      'interior', 'hollow_drawer_floor');
    add(drawer, roundedRing(width, depth, 0.031, 0.007, 0.008, 0, 0.0215, 0),
      'interior', 'continuous_drawer_walls');
    add(drawer, roundedPlate(width - 0.018, depth - 0.018, 0.0012,
      0.004, 0, 0.0067, 0), 'liner', 'archive_drawer_lining');

    add(drawer, roundedXY(0.612, 0.048, 0.016, 0.007, 0.001)
      .translate(0, 0.021, depth / 2 + 0.014),
    'body', 'archive_drawer_front');
    add(drawer, roundedXY(0.114, 0.022, 0.0012, 0.004, 0.0002)
      .translate(0, 0.022, 0.1867), 'trim', 'drawer_pull_escutcheon');

    const handleCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(-0.038, 0.023, 0.188),
      new THREE.Vector3(-0.047, 0.025, 0.220),
      new THREE.Vector3(0.047, 0.025, 0.220),
      new THREE.Vector3(0.038, 0.023, 0.188)
    );
    add(drawer, new THREE.TubeGeometry(handleCurve, 24, 0.0030, 7, false),
      'trim', 'arched_archive_pull');
    for (const sign of [-1, 1]) {
      screw(drawer, [sign * 0.047, 0.022, 0.1877], [0, 0, 1], 0.0020, 0.6 * sign);
    }
    if (p.labelDensity > 0) {
      write(drawer, 'ARCHIVE', 0.008, -0.243, 0.017, 0.1863, 0.116, 'paper');
      write(drawer, 'FIELD NOTES', 0.006, 0.138, 0.018, 0.1863, 0.123, 'paper');
    }

    const cards = node('cards', drawer);
    for (let stack = 0; stack < 2; stack++) {
      const x = stack === 0 ? -0.148 : 0.148;
      for (let sheet = 0; sheet < 3; sheet++) {
        makeCard(cards, 0.239, 0.102, {
          title: stack === 0 ? 'SPECIMEN REGISTER' : 'FIELD OBSERVATIONS',
          header: 'STRATA / COLLECTION RECORD',
          locality: stack === 0 ? 'LOCALITY / DATE / COLLECTOR' : 'FORMATION / SECTION / LEVEL',
          formula: stack === 0 ? 'VERIFIED - COLLECTION 006' : 'NOTES / HAND SPECIMEN',
          id: 101 + stack * 10 + sheet
        }, 'archiveCard', [x + sheet * 0.0018, 0.008 + sheet * 0.00085, 0.150 - sheet * 0.002],
        [-Math.PI / 2, 0, (stack ? -1 : 1) * sheet * 0.012]);
      }
    }
    for (const sign of [-1, 1]) {
      add(drawer, box(0.004, 0.006, 0.240, sign * 0.292, 0.013, -0.027),
        'trim', 'drawer_runner_tongue');
    }
    return drawer;
  }

  function makeCase() {
    const width = 0.640, depth = 0.380, height = 0.160;
    const cornerRadius = p.style === 'Laboratory' ? 0.023 : p.style === 'Field' ? 0.012 : 0.017;
    const body = node('body');

    add(body, roundedPlate(width, depth, 0.012, cornerRadius,
      0, 0.014, 0, 0.0008), 'body', 'case_bottom_board');
    add(body, uShell(width, depth, 0.014, cornerRadius, 0.134, 0.087),
      'body', 'continuous_three_sided_case_shell');
    // Deliberate front composition leaves the complete drawer aperture clear.
    add(body, roundedXY(width - 0.018, 0.078, 0.014, 0.005, 0.0006)
      .translate(0, 0.115, depth / 2 - 0.007), 'body', 'front_header_above_drawer_opening');
    add(body, box(width - 0.025, 0.005, 0.014, 0, 0.0225, depth / 2 - 0.007),
      'frame', 'drawer_opening_lower_sill');
    add(body, roundedRing(width, depth, 0.006, 0.015, cornerRadius,
      0, height - 0.003, 0), 'frame', 'open_case_top_binding');
    add(body, roundedRing(width - 0.002, depth - 0.002, 0.0011, 0.0015,
      cornerRadius - 0.001, 0, height + 0.0003, 0), 'trim', 'case_lip_inlay');

    add(body, roundedPlate(0.612, 0.352, 0.007, 0.008, 0, 0.0765, 0),
      'interior', 'structural_shelf_above_archive');
    add(body, uShell(0.612, 0.352, 0.003, 0.007, 0.070, 0.117),
      'interior', 'exposed_inner_case_lining');
    add(body, box(0.606, 0.071, 0.003, 0, 0.117, 0.1745),
      'interior', 'front_inner_lining');
    for (const sign of [-1, 1]) {
      add(body, box(0.006, 0.005, 0.319, sign * 0.296, 0.040, -0.007),
        'iron', 'fixed_drawer_slide');
      add(body, box(0.008, 0.008, 0.307, sign * 0.295, 0.083, -0.004),
        'interior', 'tray_support_cleat');
    }

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        cylinder(body, 0.015, 0.018, 0.008, 12,
          sx * (width / 2 - 0.031), 0.004, sz * (depth / 2 - 0.031),
          'frame', 0, 0, 0, 'rubber_case_foot');
        if (p.style === 'Field') {
          const guard = node('cornerGuard', body,
            [sx * (width / 2 - 0.023), 0.025, sz * (depth / 2 - 0.020)],
            [0, sx < 0 ? Math.PI : 0, 0]);
          const lShape = polygonShape([
            [-0.021, -0.014], [0.021, -0.014], [0.021, 0.015],
            [0.013, 0.015], [0.013, -0.006], [-0.021, -0.006]
          ]);
          extrusion(guard, lShape, 0.002, 'iron', { bevel: 0.0004 }, 'pressed_field_corner_guard');
          screw(guard, [-0.010, -0.010, 0.0014], [0, 0, 1], 0.0018);
        }
      }
    }

    const badge = node('caseBadge', body, [0, 0.116, 0.1904]);
    add(badge, roundedXY(0.128, 0.027, 0.0012, 0.004, 0.0002),
      'trim', 'engraved_case_cartouche');
    add(badge, roundedXY(0.120, 0.020, 0.0006, 0.002, 0.0001)
      .translate(0, 0, 0.001), 'frame', 'cartouche_inset');
    if (p.labelDensity > 0) {
      const h = 0.011;
      write(badge, 'STRATA', h, -lengthOf('STRATA', h) / 2, -0.0055,
        0.0014, 0.105, 'paper');
    }
    for (const sign of [-1, 1]) screw(badge, [sign * 0.057, 0, 0.0014], [0, 0, 1], 0.0015);

    makeDrawer(g);
    makeTray(g, 0.596, 0.334, [0, 0.081, 0]);

    const hingeY = 0.164;
    const lid = node('lid', g, [0, hingeY, -depth / 2], [-p.lidAngle * DEG, 0, 0]);
    add(lid, roundedRing(width, depth, 0.026, 0.013, cornerRadius,
      0, 0.013, depth / 2), 'body', 'continuous_hollow_lid_frame');
    add(lid, roundedPlate(width - 0.015, depth - 0.015, 0.008,
      cornerRadius - 0.006, 0, 0.022, depth / 2, 0.0006),
    'body', 'lid_outer_backing');
    add(lid, roundedPlate(width - 0.035, depth - 0.035, 0.003,
      0.009, 0, 0.016, depth / 2, 0.0003), 'liner', 'visible_lid_inner_felt');
    add(lid, roundedRing(width - 0.033, depth - 0.033, 0.0012, 0.0013, 0.009,
      0, 0.0139, depth / 2), 'trim', 'interior_lid_pinstripe');

    const fittings = node('lidFittings', lid);
    for (const sign of [-1, 1]) {
      const hingeX = sign * 0.209;
      add(body, roundedXY(0.047, 0.032, 0.002, 0.004, 0.0003)
        .translate(hingeX, 0.143, -0.1911), 'trim', 'lower_hinge_leaf');
      for (let i = 0; i < 5; i++) {
        const segmentX = hingeX - 0.023 + i * 0.0092 + 0.0046;
        if (i % 2 === 0) {
          cylinder(body, 0.0042, 0.0042, 0.0088, 10, segmentX, hingeY, -0.190,
            'trim', 0, 0, Math.PI / 2, 'fixed_hinge_knuckle');
        } else {
          cylinder(fittings, 0.0042, 0.0042, 0.0088, 10, segmentX, 0, 0,
            'trim', 0, 0, Math.PI / 2, 'moving_hinge_knuckle');
        }
      }
      wire(body, [hingeX - 0.026, hingeY, -0.190], [hingeX + 0.026, hingeY, -0.190],
        'iron', 0.0018, 8, 'hinge_pin');
      add(fittings, roundedPlate(0.045, 0.028, 0.0018, 0.003,
        hingeX, -0.0005, 0.018), 'trim', 'moving_hinge_leaf');
      for (const dx of [-0.014, 0.014]) {
        screw(body, [hingeX + dx, 0.137, -0.1924], [0, 0, -1], 0.0019);
        screw(fittings, [hingeX + dx, -0.0016, 0.022], [0, -1, 0], 0.0019);
      }

      const latchX = sign * 0.224;
      add(body, roundedXY(0.021, 0.032, 0.0022, 0.004, 0.0004)
        .translate(latchX, 0.139, 0.1912), 'trim', 'lower_case_latch');
      add(body, roundedXY(0.012, 0.018, 0.0024, 0.003, 0.0003)
        .translate(latchX, 0.144, 0.1933), 'iron', 'folding_latch_lever');
      screw(body, [latchX, 0.129, 0.1929], [0, 0, 1], 0.0019);
      curvedWire(body, [
        [latchX - 0.006, 0.150, 0.194],
        [latchX - 0.006, 0.162, 0.194],
        [latchX + 0.006, 0.162, 0.194],
        [latchX + 0.006, 0.150, 0.194]
      ], 'trim', 0.0013, 16, 'open_latch_bail', 5);
      add(fittings, roundedPlate(0.021, 0.019, 0.0020, 0.003,
        latchX, -0.001, depth - 0.014), 'trim', 'lid_latch_catch');
      screw(fittings, [latchX, -0.0024, depth - 0.014], [0, -1, 0], 0.0018);
    }

    for (const sx of [-1, 1]) {
      for (const z of [0.015, depth - 0.015]) {
        screw(fittings, [sx * (width / 2 - 0.015), -0.0005, z],
          [0, -1, 0], 0.0021, sx * 0.6);
      }
    }

    const tools = node('tools', lid, [0, -0.004, 0]);
    makeHammer(tools, [-0.165, 0, 0.039], [Math.PI / 2, 0, 0]);
    makeMagnifier(tools, [0.128, 0, 0.040], [Math.PI / 2, 0, 0]);
    strap(fittings, -0.165, 0.116, 0.020, 0.024);
    strap(fittings, -0.165, 0.226, 0.016, 0.021);
    strap(fittings, 0.127, 0.089, 0.014, 0.018);

    // The lens bezel has two fitted clips, leaving its optical opening unobstructed.
    for (const sign of [-1, 1]) {
      curvedWire(fittings, [
        [0.128 + sign * 0.044, 0.012, 0.180],
        [0.128 + sign * 0.041, -0.010, 0.182],
        [0.128 + sign * 0.035, -0.011, 0.183]
      ], 'trim', 0.0015, 12, 'optical_rim_retaining_clip', 6);
    }

    makeCard(lid, 0.224, 0.077, {
      title: 'STRATA',
      header: 'GEOLOGICAL COLLECTION',
      locality: 'FIELD SERIES / HAND SPECIMENS',
      formula: `${String(p.compartmentCount).padStart(2, '0')} SAMPLES / METRIC REFERENCE`,
      id: p.compartmentCount
    }, 'lidPlaque', [0.132, 0.0137, 0.249], [Math.PI / 2, 0, 0]);

    // Small stitched registration lines on the fitted lid lining.
    if (p.style === 'Field') {
      for (let i = 0; i < 19; i++) {
        const x = -0.277 + i * 0.030;
        wire(fittings, [x, 0.0136, 0.033], [x + 0.010, 0.0136, 0.033],
          'interior', 0.00035, 4, 'lining_stitch');
      }
    } else if (p.style === 'Laboratory') {
      for (let i = 0; i < 10; i++) {
        cylinder(fittings, 0.0015, 0.0015, 0.0004, 8,
          -0.046 + i * 0.010, 0.0134, 0.351, 'metal', 0, 0, 0, 'precision_lining_rivet');
      }
    }

    topScuffs(body, width, depth, height + 0.00095, 318);
  }

  make({ node, add, cylinder, makeCard, makePlacard, makeScaleCube, makeMagnifier, makeHammer, makeTray, makeSteppedPlinth, makeStandaloneCradle, makeCase, makeSpecimen });
}

/* ------------------------------------------------------------------ pieces */
const LOOKS = {
  museum: { primary: '#785b40', interior: '#aa8960', frame: '#263b36', liner: '#425950', trim: '#b99a60', metal: '#a2aeae', iron: '#343e42', paper: '#eee4ce', ink: '#26312f', glass: '#b7dfdc', stone: '#596d71', accent: '#b66448', scale: '#faf5e7', scuffs: '#cfb38b' },
  expedition: { primary: '#92734b', interior: '#c1a16f', frame: '#4b5140', liner: '#656951', trim: '#c29b59', metal: '#aaa99a', iron: '#41423c', paper: '#e9dab8', ink: '#342f27', glass: '#bbd9c8', stone: '#706e5f', accent: '#bc743e', scale: '#fff3d5', scuffs: '#dac18f' },
  slate: { primary: '#65777e', interior: '#a7b3b3', frame: '#253947', liner: '#415b65', trim: '#c4b895', metal: '#c1cbcf', iron: '#303b49', paper: '#e8edf0', ink: '#263744', glass: '#b0dbea', stone: '#647b91', accent: '#d18b62', scale: '#fafcff', scuffs: '#a4b8be' },
};
const STYLE = { style: choice(['Museum', 'Field', 'Laboratory'], 'Made for', 'Museum: fine edges and turned brass. Field: guards, straps and rough grips. Laboratory: wide round corners.') }, WEAR = { wear: range(0.22, 0, 1, 0.05, 'Worn', 'Scuffed edges, a worn grip and torn cards.') };
const WORDS = { labelDensity: range(2, 0, 3, 1, 'Writing', 'How much stands on its cards: nothing, a name, a place too, or everything with a bar code.') }, HOLDS = { showSpecimens: toggle(true, 'Samples', 'With stones in it, or empty.') }, places = (n, most, text) => ({ compartmentCount: range(n, 1, most, 1, 'Places', text) });
const tool = (own, make) => ({ finishes: LOOKS, own: { ...STYLE, ...WEAR, ...own }, make: (g, c, p) => build(g, c, { compartmentCount: 6, labelDensity: 2, showSpecimens: true, lidAngle: 0, drawerPull: 0, ...p }, (k) => make(k, p)) });
/** a big table to study stones at, with a drawer */
function table(g, c, p) {
  build(g, c, { labelDensity: 2, compartmentCount: 6, showSpecimens: true, style: 'Museum', wear: 0.2, ...p }, ({ node, add, cylinder, makeSpecimen, makePlacard }) => {
    const { width: w, depth: d, height: h } = p, top = node('top'), legs = node('legs'), drawer = node('drawer', g, [0, 0, p.drawerPull * 0.32]), x = w / 2 - 0.07, z = d / 2 - 0.07;
    add(top, roundedPlate(w, d, 0.034, 0.018, 0, h - 0.017, 0, 0.003), 'interior', 'table top'); add(top, roundedRing(w - 0.04, d - 0.04, 0.0016, 0.006, 0.012, 0, h + 0.0004, 0), 'trim', 'inlay');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(legs, roundedPlate(0.062, 0.062, h - 0.034, 0.008, sx * x, (h - 0.034) / 2, sz * z, 0.002), 'body', 'leg'); cylinder(legs, 0.024, 0.028, 0.016, 14, sx * x, 0.008, sz * z, 'trim', 0, 0, 0, 'foot'); }
    for (const sx of [-1, 1]) { add(legs, box(0.022, 0.1, 2 * z - 0.05, sx * x, h - 0.084, 0), 'body', 'rail'); add(legs, box(0.022, 0.04, 2 * z - 0.05, sx * x, 0.16, 0), 'body', 'stretcher'); }
    const wide = min(0.62, w * 0.5), side = (2 * x - 0.05 - wide) / 2;
    add(legs, box(2 * x - 0.05, 0.1, 0.022, 0, h - 0.084, -z), 'body', 'rail'); for (const sx of [-1, 1]) add(legs, box(side, 0.1, 0.022, sx * (wide + side) / 2, h - 0.084, z), 'body', 'rail'); add(legs, box(2 * x - 0.05, 0.05, 0.03, 0, 0.16, 0), 'body', 'stretcher');
    for (const sx of [-1, 1]) add(legs, box(0.02, 0.016, d - 0.2, sx * (wide / 2 + 0.008), h - 0.126, 0), 'body', 'runner');
    add(drawer, roundedXY(wide - 0.006, 0.092, 0.02, 0.004, 0.001).translate(0, h - 0.084, z + 0.002), 'interior', 'drawer front'); add(drawer, box(wide - 0.03, 0.006, 0.34, 0, h - 0.117, z - 0.175), 'interior', 'drawer floor');
    for (const sx of [-1, 1]) add(drawer, box(0.01, 0.07, 0.34, sx * (wide / 2 - 0.02), h - 0.085, z - 0.175), 'interior', 'drawer side'); add(drawer, box(wide - 0.03, 0.07, 0.01, 0, h - 0.085, z - 0.345), 'interior', 'drawer back');
    for (const sx of [-1, 1]) cylinder(drawer, 0.011, 0.008, 0.02, 14, sx * wide * 0.28, h - 0.084, z + 0.021, 'trim', Math.PI / 2, 0, 0, 'knob');
    if (p.drawerPull > 0.05) for (let i = 0; i < 5; i++) makeSpecimen(drawer, i + 2, 0.026, [(i - 2) * wide * 0.17, h - 0.114, z - 0.09]);
    if (!p.showSpecimens) return;
    // samples on a mat, each with its card
    add(top, roundedPlate(w * 0.72, d * 0.5, 0.003, 0.012, 0, h + 0.0015, -d * 0.1, 0.0008), 'liner', 'mat');
    for (let i = 0; i < 5; i++) { const sx = (i - 2) * w * 0.14; makeSpecimen(top, i, 0.052, [sx, h + 0.003, -d * 0.14]); makePlacard(top, 0.1, 0.026, { ...SAMPLE_INFO[i] }, 'card', [sx, h + 0.003, d * 0.06], true); }
  });
}
export const { createAsset, getSchema, params, PIECES } = pieces({
  'sample-box': tool({ lidAngle: range(108, 0, 115, 1, 'Lid', 'How far its lid stands open, in degrees.'), drawerPull: range(0.075, 0, 0.14, 0.005, 'Drawer', 'How far its drawer is pulled out, in metres.'), ...places(6, 12, 'How many samples its tray holds.'), ...HOLDS, ...WORDS }, (k) => k.makeCase()),
  'sample-tray': tool({ ...places(6, 12, 'How many samples it holds.'), ...HOLDS, ...WORDS }, (k, p) => { const rows = gridRows(p.compartmentCount); k.makeTray(undefined, Math.max(0.19, Math.max(...rows) * 0.13 + 0.03), rows.length * 0.112 + 0.03); }),
  'sample-steps': tool({ ...places(6, 12, 'How many samples stand on it.'), ...HOLDS, ...WORDS }, (k) => k.makeSteppedPlinth()),
  'sample-cradle': tool({ ...HOLDS, ...WORDS }, (k) => k.makeStandaloneCradle()),
  'sample-card': tool(WORDS, (k) => k.makePlacard(undefined, 0.113, 0.066, { ...SAMPLE_INFO[0], header: 'MINERAL COLLECTION' }, 'placard', [0, 0, 0], false)),
  'hand-lens': tool({}, (k) => k.makeMagnifier(k.node('tools'))),
  'geology-hammer': tool({}, (k) => k.makeHammer(k.node('tools'))),
  'scale-cube': tool(WORDS, (k) => k.makeScaleCube(undefined)),
  'study-table': { finishes: LOOKS, own: { width: range(1.6, 0.9, 3, 0.1, 'Width', 'In metres.'), depth: range(0.85, 0.6, 1.4, 0.05, 'Depth', 'In metres.'), height: range(0.84, 0.6, 1.05, 0.02, 'Height', 'In metres.'), drawerPull: range(0.4, 0, 1, 0.05, 'Drawer', 'How far its drawer is pulled out.'), ...HOLDS, ...WEAR }, make: table },
});
