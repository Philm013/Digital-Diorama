/*
 * The sign that a firm by a highway puts up on two poles: a lit box with its name and, below it, a board with letters
 * that someone sets by hand, from a catwalk that a caged ladder leads up to.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBox, addCylinder, addExtrusion, addGeo, addText, addTube, addWire, box, emit, kit, mtx, pivot, roundRect,
  shade, textWidth, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KL = kit(), KLd = kit(), KC = kit();
  const tall = p.signHeight === '12 m', PH = tall ? 12 : 7, SW = 6.2, SH = 2.4, SD = 0.7, MH = 1.7, MW = 5.6;
  const mY = PH - SH - 0.25 - MH / 2, sY = PH - SH / 2;
  // footings + twin tubular pylons
  for (const s of [-1, 1]) {
    addCylinder(K.s, 0.55, 0.6, 0.5, 16, s * 2.0, 0.25, 0, 0, 0, 0, C.concrete);
    addCylinder(K.s, 0.32, 0.32, 0.06, 8, s * 2.0, 0.53, 0, 0, 0, 0, C.pole);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; addCylinder(K.m, 0.025, 0.025, 0.06, 6, s * 2.0 + Math.cos(a) * 0.26, 0.58, Math.sin(a) * 0.26, 0, 0, 0, C.conduit); }
    addCylinder(K.m, 0.22, 0.24, PH - 0.5, 18, s * 2.0, 0.5 + (PH - 0.5) / 2, 0, 0, 0, 0, C.pole);
  }
  addBox(K.m, 4.2, 0.25, 0.25, 0, mY - MH / 2 - 0.4, 0, C.pole);
  // main backlit lightbox: rounded cabinet + inset faces + logo both sides
  addExtrusion(K.s, roundRect(SW, SH, 0.3), SD, C.cabinet, mtx(0, sY, 0), 0.03, 6);
  for (const f of [1, -1]) {
    const m = mtx(0, sY, f * (SD / 2 + 0.035), 0, f > 0 ? 0 : Math.PI, 0);
    addGeo(K.gw, new THREE.ShapeGeometry(roundRect(SW - 0.35, SH - 0.35, 0.18), 6), C.face, m.clone());
    const txt = p.logoText || ' ', ts = Math.min(0.62, (SW - 1.0) / Math.max(1, textWidth(txt, 1)));
    addText(K.s, txt, ts, 0, 0.25, C.logoInk, 0.03, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.02)), ts * 0.17);
    // accent swoosh + mini trailer pictogram
    addGeo(K.s, box(SW - 0.8, 0.09, 0.02, 0, -0.4, 0.02), C.accent, m.clone());
    addGeo(K.s, box(0.9, 0.32, 0.02, -2.2, -0.75, 0.02), C.cabinet, m.clone());
    addGeo(K.s, box(0.5, 0.05, 0.02, -1.5, -0.86, 0.02), C.cabinet, m.clone());
    addGeo(K.s, new THREE.CircleGeometry(0.09, 12).translate(-2.2, -0.93, 0.035), C.letter, m.clone());
    addText(K.s, 'SALES  RENTALS  SERVICE', 0.14, 0, -0.75, C.cabinet, 0.02, new THREE.Matrix4().multiplyMatrices(m, mtx(0.95, 0, 0.02)), 0.024);
  }
  addBox(K.s, SW + 0.1, 0.12, SD + 0.1, 0, sY + SH / 2 + 0.03, 0, C.accent);
  // manual marquee reader-board with track rails, letters on both faces
  addExtrusion(K.s, roundRect(MW + 0.3, MH + 0.3, 0.1), 0.5, C.cabinet, mtx(0, mY, 0));
  for (const f of [1, -1]) {
    const m = mtx(0, mY, f * 0.27, 0, f > 0 ? 0 : Math.PI, 0);
    addGeo(K.gw, new THREE.PlaneGeometry(MW, MH), C.marquee, m.clone());
    for (const y of [0.62, 0.08, -0.08, -0.62]) addGeo(K.m, box(MW, 0.03, 0.03, 0, y, 0.02), C.track, m.clone());
    addText(KL.s, p.marqueeTextLine1, Math.min(0.42, (MW - 0.4) / Math.max(1, textWidth(p.marqueeTextLine1, 1))), 0, 0.36, C.letter, 0.015, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.03)));
    addText(KL.s, p.marqueeTextLine2, Math.min(0.42, (MW - 0.4) / Math.max(1, textWidth(p.marqueeTextLine2, 1))), 0, -0.36, C.letter, 0.015, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.03)));
  }
  emit(g, KL);
  // catwalk with grating + rail under the lightbox (rear side)
  const cY = PH - SH - 0.12;
  addBox(KC.s, SW, 0.05, 0.6, 0, cY - 0.1, -0.7, C.grate);
  for (let x = -SW / 2 + 0.05; x < SW / 2; x += 0.1) addBox(KC.s, 0.012, 0.04, 0.58, x, cY - 0.07, -0.7, shade(C.grate, -0.2));
  for (let x = -SW / 2; x <= SW / 2 + 0.01; x += SW / 6) { addWire(KC.m, [x, cY - 0.1, -1.0], [x, cY + 0.95, -1.0], C.ladder, 0.02, 6); addWire(KC.m, [x, cY - 0.12, -1.0], [x, cY - 0.12, -0.4], C.ladder, 0.02, 6); }
  addWire(KC.m, [-SW / 2, cY + 0.95, -1.0], [SW / 2, cY + 0.95, -1.0], C.ladder, 0.025, 6);
  addWire(KC.m, [-SW / 2, cY + 0.5, -1.0], [SW / 2, cY + 0.5, -1.0], C.ladder, 0.02, 6);
  emit(g, KC);
  // caged ladder up the right pylon (rungs + hoops re-laid for height)
  const lx = 2.0, lz = -0.45;
  for (const s of [-1, 1]) addWire(KLd.m, [lx + s * 0.22, 2.4, lz], [lx + s * 0.22, cY, lz], C.ladder, 0.02, 6);
  for (let y = 2.6; y < cY; y += 0.3) addWire(KLd.m, [lx - 0.22, y, lz], [lx + 0.22, y, lz], C.ladder, 0.012, 5);
  for (let y = 3.0; y < cY; y += 0.8) { const t = new THREE.TorusGeometry(0.38, 0.015, 4, 14, Math.PI); t.rotateX(Math.PI / 2); t.rotateY(Math.PI); t.translate(lx, y, lz); KLd.m.push({ g: t, c: C.ladder }); }
  for (const a of [0.3, 0.9, 1.5, 2.2, 2.8]) addWire(KLd.m, [lx + Math.cos(a) * 0.38, 3.0, lz - Math.sin(a) * 0.38], [lx + Math.cos(a) * 0.38, cY - 0.1, lz - Math.sin(a) * 0.38], C.ladder, 0.01, 4);
  for (let y = 3; y < cY; y += 2.5) addWire(KLd.m, [lx, y, lz], [lx, y, -0.15], C.ladder, 0.02, 5);
  emit(g, KLd);
  // high-voltage transformer box + conduit
  addBox(K.s, 0.6, 0.8, 0.35, -2.0, 2.2, -0.42, C.transformer);
  for (let i = 0; i < 5; i++) addBox(K.s, 0.5, 0.02, 0.01, -2.0, 1.95 + i * 0.08, -0.6, shade(C.transformer, -0.2));
  addBox(K.s, 0.22, 0.14, 0.01, -2.0, 2.45, -0.6, C.accent);
  addTube(K.m, [[-2.0, 0.5, -0.28], [-2.0, 1.2, -0.3], [-2.0, 1.8, -0.4]], 0.03, C.conduit, 6, 6);
  addTube(K.m, [[-2.0, 2.6, -0.4], [-2.05, PH * 0.5, -0.3], [-2.0, mY - MH / 2 - 0.2, -0.3]], 0.025, C.conduit, 8, 6);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Roadside sign',
  zones: {
    pole: '#84898e', cabinet: '#1d3a7a', face: '#fdf8ec', logoInk: '#c8201a', accent: '#f2b705', marquee: '#fbfbf6', track: '#6c7074', letter: '#111111', concrete: '#bdb8ad',
    grate: '#6b7075', ladder: '#787d81', transformer: '#7d858c', conduit: '#707479',
  },
  colorways: {
    'Midnight': { pole: '#2b2d31', cabinet: '#111113', face: '#1c1d20', logoInk: '#ff5a1f', accent: '#b0201c', marquee: '#e9e9e4' },
    'Route 66': { cabinet: '#6cc6c0', face: '#f2ead2', logoInk: '#9c3328', accent: '#9c3328', pole: '#d8dde2' },
    'Fleet': { cabinet: '#2c2a28', face: '#f2b705', logoInk: '#111111', accent: '#ff6a00' },
  },
  colours: { cabinet: 'Cabinet', accent: 'Stripes', logoInk: 'Name' },
  settings: {
    signHeight: { type: 'choice', default: '12 m', options: ['7 m', '12 m'], label: 'Height', affects: 'geometry', describe: 'How high it stands.' },
    logoText: { type: 'text', default: 'TRAILER DEPOT', label: 'Name', affects: 'geometry', describe: 'What the large box says (letters, figures and dashes).' },
    marqueeTextLine1: { type: 'text', default: 'TANDEM SALE', label: 'First line', affects: 'geometry', describe: 'The first line of the board below.' },
    marqueeTextLine2: { type: 'text', default: 'HITCHES 20% OFF', label: 'Second line', affects: 'geometry', describe: 'The second line of the board below.' },
  },
  build,
});
