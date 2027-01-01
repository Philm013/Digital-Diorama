/*
 * A long cabin on timber blocks with a roof that slopes back: picture windows with model trailers on the sill, a counter,
 * a desk and shelves inside, a covered deck in front, and the name of the firm over it.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBox, addCylinder, addLathe, addQuad, addText, addTube, addWire, box, corrugated, emit, kit, mix,
  mtx, pivot, shade, textWidth, wallPanels, wallRibs, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KD = kit(), KF = kit(), KO = kit();
  const W = p.width, D = 4.2, FH = 0.5, HF = 3.0, HB = 2.7, wt = 0.1, porchD = p.porchStyle === 'Covered deck' ? 2.2 : 0.7;   // only the timber deck has posts to carry a deep roof overhang
  const fade = (c) => mix(c, 0xa89c88, p.weathering * 0.3);   // sun-fade toward warm dust, not pastel white
  const wallC = fade(C.wall), ribC = shade(wallC, -0.06), trimC = fade(C.trim);
  const hAt = (z) => HB + (HF - HB) * ((z + D / 2) / D);
  // timber blocking + floor
  for (let x = -W / 2 + 0.4; x <= W / 2 - 0.39; x += (W - 0.8) / Math.round((W - 0.8) / 1.6)) for (const z of [-D / 2 + 0.3, 0, D / 2 - 0.3]) { addBox(K.s, 0.3, 0.2, 0.3, x, 0.1, z, C.block); addBox(K.s, 0.3, 0.2, 0.3, x, 0.3, z, shade(C.block, -0.12), 0, Math.PI / 2, 0); }
  addBox(K.s, W, 0.12, D, 0, FH - 0.06, 0, C.frame);
  addBox(K.s, W - 0.2, 0.02, D - 0.2, 0, FH + 0.01, 0, C.floor);
  addBox(K.s, W, FH - 0.08, 0.02, 0, (FH - 0.08) / 2 + 0.02, D / 2 - 0.05, shade(wallC, -0.25));
  // front wall with real door + picture-window openings (shared coordinates for frames & glass)
  const door = { x0: -0.5, x1: 0.5, y0: 0, y1: 2.25 };
  const nWin = Math.max(1, Math.floor((W / 2 - 1.2) / 2.2));
  const wins = [];
  for (let i = 0; i < nWin; i++) for (const s of [-1, 1]) { const cx = s * (1.0 + 1.1 + i * 2.2); wins.push({ x0: cx - 0.9, x1: cx + 0.9, y0: 0.85, y1: 2.15 }); }
  const fOps = [door, ...wins];
  const mF = mtx(0, FH, D / 2 - wt / 2);
  wallPanels(K.s, W, HF, wt * 0.6, fOps, wallC, new THREE.Matrix4().multiplyMatrices(mF, mtx(0, 0, wt * 0.2)));
  wallPanels(K.s, W, HF, wt * 0.3, fOps, C.interior, new THREE.Matrix4().multiplyMatrices(mF, mtx(0, 0, -wt * 0.35)));
  wallRibs(K.s, W, HF, fOps, 0.2, 0.025, 0.02, wt * 0.5 + 0.01, ribC, mF);
  for (const o of fOps) {
    const fr = (a, b) => addBar(K.s, [a[0], FH + a[1], D / 2 + 0.01], [b[0], FH + b[1], D / 2 + 0.01], 0.07, 0.08, trimC);
    fr([o.x0, o.y0], [o.x0, o.y1]); fr([o.x1, o.y0], [o.x1, o.y1]); fr([o.x0 - 0.035, o.y1], [o.x1 + 0.035, o.y1]);
    if (o !== door) {
      fr([o.x0 - 0.06, o.y0], [o.x1 + 0.06, o.y0]);
      for (const sg of [-1, 1]) addBox(K.gl, (o.x1 - o.x0) / 2 - 0.04, o.y1 - o.y0, 0.01, (o.x0 + o.x1) / 2 + sg * (o.x1 - o.x0) / 4, FH + (o.y0 + o.y1) / 2, D / 2 - wt / 2, C.glass); // two panes, mullion between
      addBox(K.s, 0.04, o.y1 - o.y0, 0.05, (o.x0 + o.x1) / 2, FH + (o.y0 + o.y1) / 2, D / 2 - wt / 2, C.frame);
      // interior sill with mini trailer models
      addBox(K.s, o.x1 - o.x0, 0.03, 0.3, (o.x0 + o.x1) / 2, FH + o.y0 - 0.02, D / 2 - 0.25, C.counter);
      for (const dx of [-0.45, 0.35]) { const mx = (o.x0 + o.x1) / 2 + dx, my = FH + o.y0 + 0.03; addBox(K.s, 0.32, 0.14, 0.14, mx, my + 0.12, D / 2 - 0.25, C.model); addBox(K.s, 0.15, 0.015, 0.02, mx + 0.22, my + 0.06, D / 2 - 0.25, C.frame); for (const dz of [-0.075, 0.075]) addCylinder(K.s, 0.035, 0.035, 0.02, 10, mx, my + 0.035, D / 2 - 0.25 + dz, Math.PI / 2, 0, 0, C.frame); }
    }
  }
  // back wall (window over the desk) + side walls (window on south side; AC opening on north side)
  const bWin = { x0: -0.8, x1: 0.8, y0: 1.0, y1: 1.9 };
  const mB = mtx(0, FH, -D / 2 + wt / 2, 0, Math.PI, 0);
  wallPanels(K.s, W, HB, wt * 0.6, [bWin], wallC, new THREE.Matrix4().multiplyMatrices(mB, mtx(0, 0, wt * 0.2)));
  wallPanels(K.s, W, HB, wt * 0.3, [bWin], C.interior, new THREE.Matrix4().multiplyMatrices(mB, mtx(0, 0, -wt * 0.35)));
  wallRibs(K.s, W, HB, [bWin], 0.2, 0.025, 0.02, wt * 0.5 + 0.01, ribC, mB);
  addBox(K.gl, bWin.x1 - bWin.x0, bWin.y1 - bWin.y0, 0.01, 0, FH + 1.45, -D / 2 + wt / 2, C.glass);
  const acO = { x0: -0.6, x1: 0.1, y0: 1.35, y1: 1.85 }, sWin = { x0: -0.6, x1: 0.6, y0: 1.0, y1: 1.9 };
  for (const s of [-1, 1]) {
    const ops = s > 0 ? (p.acUnit ? [acO] : []) : [sWin];
    const mS = mtx(s * (W / 2 - wt / 2), FH, 0, 0, s * Math.PI / 2, 0);
    // side walls are trapezoids (shed roof): rectangular panels to HB + exact-vertex gable strip on top
    wallPanels(K.s, D, HB, wt * 0.6, ops, wallC, new THREE.Matrix4().multiplyMatrices(mS, mtx(0, 0, wt * 0.2)));
    wallPanels(K.s, D, HB, wt * 0.3, ops, C.interior, new THREE.Matrix4().multiplyMatrices(mS, mtx(0, 0, -wt * 0.35)));
    wallRibs(K.s, D, HB, ops, 0.2, 0.025, 0.02, wt * 0.5 + 0.01, ribC, mS);
    const x = s * (W / 2 - wt / 2);
    addQuad(K.s, [x, FH + HB, -D / 2], [x, FH + HB, D / 2], [x, FH + HF, D / 2], [x, FH + HB + 0.0001, -D / 2], wallC, 0);
    if (s < 0) addBox(K.gl, 0.01, sWin.y1 - sWin.y0, sWin.x1 - sWin.x0, x, FH + 1.45, 0, C.glass);
  }
  // ceiling + interior studs/joists visible + shed roof (corrugated) over office & porch
  addQuad(K.s, [-W / 2, FH + HB - 0.02, -D / 2], [W / 2, FH + HB - 0.02, -D / 2], [W / 2, FH + HF - 0.02, D / 2], [-W / 2, FH + HF - 0.02, D / 2], C.interior);
  const slope = Math.atan2(HF - HB, D), roofLen = (D + porchD + 0.5) / Math.cos(slope);
  for (let x = -W / 2 + 0.6; x < W / 2; x += 1.2) addBar(K.s, [x, FH + HB + 0.06, -D / 2 - 0.25], [x, FH + HF + 0.06 + (porchD * Math.tan(slope)), D / 2 + porchD], 0.06, 0.14, C.post);
  const roofG = corrugated(W + 0.6, roofLen, 0.018, 0.13, 0.008);
  roofG.applyMatrix4(mtx(0, FH + (HB + HF) / 2 + 0.14 + (porchD / 2) * Math.tan(slope), (porchD - 0.25) / 2, -slope, 0, 0)); K.m.push({ g: roofG, c: C.roof });
  addBar(K.s, [-W / 2 - 0.3, FH + HF + 0.12 + porchD * Math.tan(slope) - 0.12, D / 2 + porchD + 0.02], [W / 2 + 0.3, FH + HF + 0.12 + porchD * Math.tan(slope) - 0.12, D / 2 + porchD + 0.02], 0.35, 0.05, trimC);
  // fascia sign
  const sy = FH + HF + porchD * Math.tan(slope) + 0.25, sz = D / 2 + porchD + 0.08;
  const txt = p.customSignText || ' ', tsz = Math.min(0.42, (W * 0.8) / Math.max(1, textWidth(txt, 1)));
  addBox(K.s, Math.min(W * 0.9, textWidth(txt, tsz) + 0.6), tsz + 0.3, 0.06, 0, sy + 0.2, sz, C.signBoard);
  addText(K.s, txt, tsz, 0, sy + 0.2, C.signInk, 0.03, mtx(0, 0, sz + 0.04), tsz * 0.16);
  // interior: counter (1.0 m) + register, wall shelving with hitch stock, downlights, desk
  addBox(K.s, 2.4, 1.0, 0.6, 2.2, FH + 0.5, -0.4, C.counter); addBox(K.s, 2.5, 0.04, 0.7, 2.2, FH + 1.02, -0.4, shade(C.counter, 0.2));
  addBox(K.s, 0.35, 0.18, 0.3, 1.6, FH + 1.13, -0.4, C.frame); addBox(K.gl, 0.3, 0.2, 0.02, 1.6, FH + 1.32, -0.42, C.glass);
  { // sales desk with monitor, drawer pedestal and task chair
    const dx = -1.6, dz = 0.1;
    addBox(K.s, 1.5, 0.04, 0.75, dx, FH + 0.74, dz, C.counter);
    for (const sx of [-1, 1]) addBox(K.s, 0.05, 0.72, 0.65, dx + sx * 0.7, FH + 0.38, dz, shade(C.counter, -0.2));
    addBox(K.s, 0.4, 0.5, 0.6, dx + 0.45, FH + 0.47, dz, shade(C.counter, -0.1));
    addBox(K.s, 0.06, 0.2, 0.06, dx - 0.2, FH + 0.88, dz - 0.1, C.frame);
    addBox(K.s, 0.5, 0.32, 0.03, dx - 0.2, FH + 1.04, dz - 0.1, C.frame);
    addBox(K.gw, 0.44, 0.26, 0.01, dx - 0.2, FH + 1.04, dz - 0.082, C.glass);
    addBox(K.s, 0.5, 0.06, 0.5, dx - 0.2, FH + 0.48, dz + 0.75, C.frame);
    addBox(K.s, 0.48, 0.5, 0.06, dx - 0.2, FH + 0.78, dz + 1.0, C.frame, -0.1, 0, 0);
    addCylinder(K.m, 0.03, 0.03, 0.4, 8, dx - 0.2, FH + 0.25, dz + 0.75, 0, 0, 0, C.grille);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; addBar(K.m, [dx - 0.2, FH + 0.05, dz + 0.75], [dx - 0.2 + Math.cos(a) * 0.28, FH + 0.04, dz + 0.75 + Math.sin(a) * 0.28], 0.04, 0.03, C.grille); }
  }
  for (const sx of [-W / 2 + 1.4, -W / 2 + 2.8]) { addBox(K.s, 1.2, 2.0, 0.04, sx, FH + 1.0, -D / 2 + 0.25, C.shelf); for (let i = 0; i < 4; i++) { addBox(K.s, 1.2, 0.03, 0.4, sx, FH + 0.3 + i * 0.5, -D / 2 + 0.45, C.shelf); for (let j = 0; j < 4; j++) addBox(K.s, 0.16, 0.18, 0.22, sx - 0.42 + j * 0.28, FH + 0.4 + i * 0.5, -D / 2 + 0.45, [C.model, C.signBoard, C.grille, C.brass][(i + j) % 4]); } }
  for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 2.5) { addCylinder(K.s, 0.12, 0.12, 0.04, 12, x, FH + hAt(0) - 0.05, 0, 0, 0, 0, C.frame); addCylinder(K.gw, 0.09, 0.09, 0.01, 12, x, FH + hAt(0) - 0.075, 0, 0, 0, 0, C.downlight); }
  // neon OPEN sign hanging in the right window
  const ow = wins.find(o => o.x0 > 0) || wins[0];
  addBox(KO.s, 0.9, 0.36, 0.03, 0, 0, 0, C.frame);
  addText(KO.gw, 'OPEN', 0.2, 0, 0, C.neon, 0.03, mtx(0, 0, 0.03), 0.035);
  addWire(KO.s, [-0.35, 0.18, 0], [-0.35, 0.5, 0], C.frame, 0.004, 3); addWire(KO.s, [0.35, 0.18, 0], [0.35, 0.5, 0], C.frame, 0.004, 3);
  emit(pivot(g, 'openSign', (ow.x0 + ow.x1) / 2, FH + ow.y1 - 0.45, D / 2 - 0.12), KO);
  // commercial glass door leaf (exact door opening) with brass latch
  const dw = door.x1 - door.x0 - 0.02, dh = door.y1 - door.y0 - 0.02;
  for (const [a, b, w] of [[[0, 0], [0, dh]], [[-dw, 0], [-dw, dh]], [[-dw, dh], [0, dh]], [[-dw, 0.06], [0, 0.06]]]) addBar(KD.s, [a[0], a[1], 0], [b[0], b[1], 0], 0.07, 0.05, C.frame);
  addBox(KD.gl, dw - 0.07, dh - 0.2, 0.01, -dw / 2, dh / 2 + 0.04, 0, C.glass);
  addBox(KD.m, 0.04, 0.3, 0.04, -dw + 0.1, 1.05, 0.05, C.brass); addBox(KD.m, 0.06, 0.08, 0.03, -dw + 0.1, 1.0, 0.035, C.brass);
  addText(KD.s, 'PUSH', 0.06, -dw / 2, 1.3, C.signInk, 0.004, mtx(0, 0, 0.012), 0.01);
  emit(pivot(g, 'door', door.x1 - 0.01, FH, D / 2 - 0.01), KD);
  addBox(K.s, 1.2, 0.03, 0.2, 0, FH + 0.015, D / 2, C.frame);
  // porch: deck / pad / none + steps (0.17 m risers)
  const steps = (z0, topY, w) => { const n = Math.max(1, Math.round(topY / 0.17)); for (let i = 0; i < n; i++) addBox(K.s, w, topY - i * (topY / n), 0.3, 0, (topY - i * (topY / n)) / 2, z0 + 0.15 + i * 0.3, i % 2 ? C.deck : shade(C.deck, -0.06)); };
  if (p.porchStyle === 'Covered deck') {
    const n = Math.floor(porchD / 0.145);
    for (let i = 0; i < n; i++) addBox(K.s, W, 0.035, 0.135, 0, FH - 0.02, D / 2 + 0.07 + i * 0.145, shade(C.deck, ((i * 37) % 7 - 3) * 0.025));
    for (const x of [-W / 2 + 0.1, -1.0, 1.0, W / 2 - 0.1]) { addBox(K.s, 0.14, FH, 0.14, x, FH / 2, D / 2 + porchD - 0.1, C.post); addBox(K.s, 0.14, HF + porchD * Math.tan(slope), 0.14, x, FH + (HF + porchD * Math.tan(slope)) / 2, D / 2 + porchD - 0.1, C.post); }
    for (const [x0, x1] of [[-W / 2 + 0.1, -1.0], [1.0, W / 2 - 0.1]]) { addBox(K.s, x1 - x0, 0.06, 0.08, (x0 + x1) / 2, FH + 0.95, D / 2 + porchD - 0.1, C.post); for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.15) addBox(K.s, 0.04, 0.9, 0.04, x, FH + 0.47, D / 2 + porchD - 0.1, C.post); }
    for (const s of [-1, 1]) addBox(K.s, 0.14, 0.95, 0.14, s * (W / 2 - 0.1), FH + 0.47, D / 2 + 0.1, C.post);
    addBox(K.s, W, 0.2, 0.04, 0, FH - 0.12, D / 2 + porchD, C.post);
    steps(D / 2 + porchD, FH - 0.03, 1.9); 
  } else if (p.porchStyle === 'Concrete step') {
    addBox(K.s, 2.4, 0.12, 1.6, 0, 0.06, D / 2 + 0.8, C.concrete);
    addBox(K.s, 1.6, FH - 0.12 - 0.17, 0.6, 0, 0.12 + (FH - 0.29) / 2, D / 2 + 0.3, C.concrete);
    addBox(K.s, 1.6, 0.17, 0.3, 0, 0.12 + 0.085, D / 2 + 0.75, C.concrete);
    for (const s of [-1, 1]) addTube(K.m, [[s * 0.8, 0.12, D / 2 + 1.0], [s * 0.8, 1.0, D / 2 + 1.0], [s * 0.8, FH + 0.9, D / 2 + 0.1]], 0.02, C.conduit, 8, 6);
  } else steps(D / 2, FH - 0.03, 1.3);
  // the air conditioner in the opening of the side wall, and the streaks below it
  if (p.acUnit) {
    const ay = FH + 1.6, zc = -(acO.x0 + acO.x1) / 2;
    addBox(K.s, 0.75, 0.48, 0.68, W / 2 + 0.2, ay, zc, C.ac);
    for (let i = 0; i < 8; i++) addBox(K.s, 0.02, 0.4, 0.015, W / 2 + 0.58, ay, zc - 0.3 + i * 0.085, C.grille);
    for (let i = 0; i < 5; i++) addBox(K.s, 0.6, 0.012, 0.02, W / 2 + 0.2, ay + 0.245, zc - 0.25 + i * 0.12, C.grille);
    for (const s of [-1, 1]) addWire(K.s, [W / 2 + 0.5, ay - 0.24, zc + s * 0.3], [W / 2, ay - 0.6, zc + s * 0.3], C.conduit, 0.015, 5);
    addBox(K.s, 0.012, 1.1, 0.25, W / 2 + 0.026, FH + 0.6, zc + 0.1, C.stain);
    addBox(K.s, 0.012, 0.6, 0.12, W / 2 + 0.027, FH + 0.85, zc - 0.15, mix(C.stain, wallC, 0.5));
    addCylinder(KF.s, 0.03, 0.03, 0.03, 8, 0, 0, 0, 0, 0, Math.PI / 2, C.grille);
    for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.01, 0.17, 0.07); b.translate(0, 0.09, 0); b.rotateY(0.4); b.rotateX(i * Math.PI / 2); KF.s.push({ g: b, c: C.grille }); }
    emit(pivot(g, 'acFan', W / 2 + 0.56, ay, zc), KF);
  }
  // rear service conduit + meter box
  addBox(K.s, 0.32, 0.45, 0.14, W / 2 - 1.2, FH + 1.4, -D / 2 - 0.08, C.meter);
  addCylinder(K.gl, 0.09, 0.09, 0.05, 14, W / 2 - 1.2, FH + 1.45, -D / 2 - 0.16, Math.PI / 2, 0, 0, C.glass);
  addTube(K.m, [[W / 2 - 1.2, 0.0, -D / 2 - 0.1], [W / 2 - 1.2, FH + 0.5, -D / 2 - 0.1], [W / 2 - 1.2, FH + 1.17, -D / 2 - 0.08]], 0.025, C.conduit, 6, 6);
  addTube(K.m, [[W / 2 - 1.2, FH + 1.63, -D / 2 - 0.08], [W / 2 - 1.2, FH + HB + 0.4, -D / 2 - 0.12], [W / 2 - 1.2, FH + HB + 1.2, -D / 2 - 0.12]], 0.025, C.conduit, 6, 6);
  { // service mast passes through the roof with a flashing collar, ends in a gooseneck weatherhead with drip loops
    const mx = W / 2 - 1.2, mz = -D / 2 - 0.12, my = FH + HB + 1.2;
    addLathe(K.m, [[0.14, 0], [0.12, 0.02], [0.04, 0.14]], 12, C.roof, mtx(mx, FH + HB + 0.13, mz));
    addTube(K.m, [[mx, my - 0.05, mz], [mx, my + 0.12, mz], [mx - 0.04, my + 0.2, mz - 0.1], [mx - 0.07, my + 0.12, mz - 0.18]], 0.025, C.conduit, 10, 6);
    addCylinder(K.m, 0.045, 0.045, 0.06, 8, mx - 0.07, my + 0.09, mz - 0.18, 0, 0, 0, C.conduit);
    for (const dx of [-0.02, 0.02]) addTube(K.s, [[mx - 0.07 + dx, my + 0.06, mz - 0.18], [mx - 0.07 + dx, my - 0.12, mz - 0.3], [mx - 0.07 + dx * 2, my - 0.34, mz - 0.46]], 0.008, C.frame, 12, 4);
  }
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Sales office',
  zones: {
    wall: '#efe6cf', trim: '#7c3a2a', roof: '#b9bec3', glass: '#9cc7d8', frame: '#2a2b2e', interior: '#e9e4d8', floor: '#8c7a62', deck: '#b48b58', post: '#8f6c43',
    concrete: '#bdb8ad', block: '#7d6a4c', ac: '#d9dcd8', grille: '#3a3c40', stain: '#8f8670', conduit: '#787d81', meter: '#c9ced3', counter: '#6d4f33', shelf: '#4f5357',
    neon: '#ff2a2a', downlight: '#fff3d6', signBoard: '#1d3a7a', signInk: '#ffd23f', brass: '#c9a23a', model: '#d23a12',
  },
  colorways: {
    'Midnight': { wall: '#2c2e33', trim: '#b0201c', roof: '#4b4f55', frame: '#141416', deck: '#4b4d52', post: '#2b2c30', signBoard: '#111113', signInk: '#ff5a1f', model: '#b0201c' },
    'Route 66': { wall: '#9c3328', trim: '#f2ead2', roof: '#cfd4d8', frame: '#f2ead2', deck: '#c88a3c', signBoard: '#6cc6c0', signInk: '#f2ead2', model: '#6cc6c0' },
    'Fleet': { wall: '#f4f4f0', trim: '#f2b705', roof: '#b5b9be', frame: '#2c2a28', signBoard: '#2c2a28', signInk: '#f2b705', model: '#ff6a00' },
  },
  colours: { wall: 'Walls', trim: 'Frames', roof: 'Roof', signBoard: 'Sign' },
  settings: {
    width: { type: 'range', default: 10, min: 8, max: 14, step: 1, label: 'Width', affects: 'geometry', describe: 'How wide it is: windows, ribs and rafters are laid out anew.', unit: 'm' },
    porchStyle: { type: 'choice', default: 'Covered deck', options: ['Covered deck', 'Concrete step', 'Wooden steps'], label: 'In front', affects: 'geometry', describe: 'What leads up to its door.' },
    acUnit: { type: 'toggle', default: true, label: 'Air conditioner', affects: 'geometry', describe: 'One sits in an opening of the side wall.' },
    weathering: { type: 'range', default: 0.35, min: 0, max: 1, step: 0.05, label: 'Faded', affects: 'colors', describe: 'How much the sun has bleached its walls.' },
    customSignText: { type: 'text', default: 'TRAILER DEPOT', label: 'Sign', affects: 'geometry', describe: 'What the board over its front says (letters, figures and dashes).' },
  },
  rig: {
    door: { axis: 'y', range: [0, 100], driver: 'door', describe: 'Its door opens.' },
    acFan: { axis: 'x', range: [0, 360], driver: 'spin', gain: 9, label: 'Fan', describe: 'The fan of its air conditioner turns.' },
  },
  lacks: (p) => (p.acUnit ? [] : ['acFan']),
  build,
});
