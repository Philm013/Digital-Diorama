/*
 * A trailer for two horses or a few calves: rubber mats on its floor, a padded wall that parts them at a slant so that
 * they can brace themselves on the road, windows to look out of, and a room for saddles in its nose.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBlob, addBox, addCoupler, addCylinder, addExtrusion, addFender, addJack,
  addLathe, addMarker, addPlate, addQuad, addTailLight, addTape, addTube, addWire, emit, kit, mtx, numberPlate,
  pivot, wallPanels, wallRibs, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KL = kit(), KR = kit(), KT = kit();
  const L = 4.6, W = 2.0, FY = 0.48, H = 2.25, TOP = FY + H, r = 0.36, tw = 0.21, half = W / 2 - 0.02, zF = L / 2, zR = -L / 2, NL = 0.8;
  // shared opening definitions (wall-local x along +z)
  const feeds = [{ x0: -0.9, x1: -0.15, y0: 1.35, y1: 1.9 }, { x0: 0.35, x1: 1.1, y0: 1.35, y1: 1.9 }];
  const tack = { x0: 1.4, x1: 2.05, y0: 0.08, y1: 1.92 };
  // chassis & floor
  for (const s of [-1, 1]) addBox(K.s, 0.1, 0.14, L + 0.5, s * (W / 2 - 0.12), FY - 0.09, 0.25, C.frame);
  for (let z = zR + 0.2; z < zF; z += 0.45) addBox(K.s, W - 0.06, 0.07, 0.05, 0, FY - 0.06, z, C.frame);
  addBox(K.s, W, 0.04, L, 0, FY - 0.02, 0, C.frame);
  for (let i = 0; i < 4; i++) addBox(K.s, W - 0.06, 0.02, L / 4 - 0.02, 0, FY + 0.01, zR + (i + 0.5) * (L / 4), C.mat);
  // side walls with real openings
  for (const s of [-1, 1]) {
    const ops = s > 0 ? feeds : [...feeds, tack];
    const lops = s > 0 ? ops : ops.map(o => ({ x0: -o.x1, x1: -o.x0, y0: o.y0, y1: o.y1 }));
    const m = mtx(s * W / 2, FY, 0, 0, -s * Math.PI / 2, 0);
    wallPanels(K.s, L, H, 0.025, lops, C.skin, m);
    wallPanels(K.s, L, H, 0.015, lops, C.lining, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.035)));
    if (p.sideFinish === 'Ribbed') wallRibs(K.m, L, 0.85, lops, 0.07, 0.035, 0.012, -0.022, C.lower, m);
    else addBox(K.s, 0.008, 0.85, L, s * (W / 2 + 0.017), FY + 0.425, 0, C.lower);
    addBox(K.s, 0.03, 0.06, L, s * (W / 2 + 0.02), FY + 0.88, 0, C.trim);
    addBox(K.s, 0.26, 0.3, 1.75, s * (W / 2 - 0.15), FY + 0.15, -0.35, C.lining);
    addTape(K, C, [s * (W / 2 + 0.036), FY + 0.88, zR + 0.1], [s * (W / 2 + 0.036), FY + 0.88, zF - 0.1]);
    for (const z of [-1.3, 0.12, 1.25]) { if (s < 0 && z > tack.x0 - 0.1) continue; const t = new THREE.TorusGeometry(0.035, 0.008, 5, 10); t.rotateY(Math.PI / 2); t.translate(s * (W / 2 + 0.05), FY + 1.55, z); K.m.push({ g: t, c: C.bars }); addBox(K.m, 0.02, 0.05, 0.03, s * (W / 2 + 0.025), FY + 1.6, z, C.bars); }
    // feed windows: frames + mode-specific infill, all from the SAME opening coordinates
    feeds.forEach((o, i) => {
      const zc = (o.x0 + o.x1) / 2, w = o.x1 - o.x0, h = o.y1 - o.y0, x = s * (W / 2 + 0.015);
      for (const [a, b] of [[[o.x0, o.y0], [o.x1, o.y0]], [[o.x0, o.y1], [o.x1, o.y1]], [[o.x0, o.y0], [o.x0, o.y1]], [[o.x1, o.y0], [o.x1, o.y1]]]) addBar(K.m, [x, FY + a[1], a[0]], [x, FY + b[1], b[0]], 0.035, 0.03, C.bars);
      if (p.ventWindowMode === 'Bars') for (let j = 1; j < 7; j++) addCylinder(K.m, 0.008, 0.008, h, 5, s * (W / 2 - 0.01), FY + (o.y0 + o.y1) / 2, o.x0 + (j / 7) * w, 0, 0, 0, C.bars);
      if (p.ventWindowMode === 'Glass') addBox(K.gl, 0.01, h - 0.02, w - 0.02, x, FY + (o.y0 + o.y1) / 2, zc, C.glassTint);
      else {
        const kw = kit(); addBox(kw.s, 0.025, h, w - 0.02, 0, h / 2, 0, C.skin); for (let j = 0; j < 5; j++) addBox(kw.s, 0.008, 0.02, w - 0.08, s * 0.014, 0.08 + j * 0.1, 0, C.lower);
        // (the flap hangs down against the wall)
        const flap = pivot(g, `flap${s > 0 ? 'R' : 'L'}${i}`, s * (W / 2 + 0.03), FY + o.y0, zc);
        flap.rotation.z = -s * Math.PI * 0.97;
        emit(flap, kw);
      }
    });
    addMarker(K, C, s * (W / 2 + 0.03), TOP - 0.1, zF + 0.05, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.03), TOP - 0.1, zR + 0.05, C.lamp, s * Math.PI / 2);
  }
  // tack door leaf: exact opening size
  const tdw = tack.x1 - tack.x0, tdh = tack.y1 - tack.y0;
  addBox(KT.s, 0.03, tdh - 0.01, tdw - 0.01, 0, tdh / 2, -tdw / 2, C.skin);
  addBox(KT.s, 0.01, 0.85, tdw - 0.04, -0.018, 0.425, -tdw / 2, C.lower);
  addBox(KT.m, 0.04, 0.16, 0.05, -0.03, tdh * 0.5, -tdw + 0.08, C.bars);
  addBox(KT.gl, 0.01, 0.35, tdw - 0.25, -0.018, tdh - 0.35, -tdw / 2, C.glassTint);
  emit(pivot(g, 'tackDoor', -W / 2 - 0.02, FY + tack.y0, tack.x1), KT);
  // tack-room wedge nose (exact-vertex quads) + interior tack fittings
  for (const s of [-1, 1]) {
    addQuad(K.s, [s * W / 2, FY, zF], [0, FY, zF + NL], [0, TOP, zF + NL], [s * W / 2, TOP, zF], C.skin, 0.025);
    addQuad(K.m, [s * (W / 2 + 0.01), FY, zF + 0.01], [0, FY, zF + NL + 0.014], [0, FY + 0.5, zF + NL + 0.014], [s * (W / 2 + 0.01), FY + 0.5, zF + 0.01], C.lower, 0.004);
  }
  addQuad(K.s, [-W / 2, FY - 0.02, zF], [W / 2, FY - 0.02, zF], [0, FY - 0.02, zF + NL], [0, FY - 0.02, zF + NL], C.frame);
  addBox(K.s, W - 0.06, H, 0.03, 0, FY + H / 2, tack.x0 - 0.05, C.lining);
  addBox(K.s, 0.4, 0.05, 0.28, -0.4, FY + 1.1, 1.5, C.divider);   // saddle arm bolted to the tack bulkhead
  addLathe(K.s, [[0, 0.22], [0.18, 0.2], [0.24, 0.1], [0.22, 0], [0.1, -0.05]], 10, C.saddle, new THREE.Matrix4().multiplyMatrices(mtx(-0.4, FY + 1.18, 1.5), new THREE.Matrix4().makeScale(1, 0.6, 1.4)));
  for (let i = 0; i < 3; i++) addTube(K.s, [[0.3 + i * 0.15, FY + 1.7, 1.4], [0.3 + i * 0.15, FY + 1.4, 1.43], [0.32 + i * 0.15, FY + 1.2, 1.42]], 0.01, C.saddle, 8, 4);
  addBox(K.s, 0.75, 0.05, 0.05, 0.55, FY + 1.72, 1.39, C.divider);   // bridle rail on the bulkhead
  // crowned fibreglass roof cap with rounded nose
  const crown = new THREE.Shape(); crown.moveTo(-W / 2 - 0.04, 0); crown.quadraticCurveTo(0, 0.2, W / 2 + 0.04, 0); crown.lineTo(W / 2 + 0.04, -0.08); crown.lineTo(-W / 2 - 0.04, -0.08); crown.closePath();
  addExtrusion(K.s, crown, L + 0.08, C.cap, mtx(0, TOP + 0.04, 0), 0.01, 16);
  const nose = new THREE.SphereGeometry(W / 2 + 0.04, 16, 6, 0, Math.PI, 0, Math.PI / 2); nose.scale(1, 0.16 / (W / 2), NL * 0.62 / (W / 2)); nose.translate(0, TOP - 0.03, zF + 0.04); K.s.push({ g: nose, c: C.cap });
  addQuad(K.s, [-W / 2, TOP - 0.03, zF], [W / 2, TOP - 0.03, zF], [0, TOP - 0.03, zF + NL], [0, TOP - 0.03, zF + NL], C.cap);
  for (const z of [-1.2, 0.3]) { addBox(K.s, W - 0.1, 0.02, 0.3, 0, TOP - 0.05, z, C.trim); addCylinder(K.gw, 0.08, 0.08, 0.02, 12, 0, TOP - 0.065, z, 0, 0, 0, C.dome); }
  for (const z of [-0.7, 0.8]) { addBox(K.s, 0.5, 0.06, 0.4, 0, TOP + 0.16, z, C.cap); addBox(K.s, 0.44, 0.02, 0.02, 0, TOP + 0.16, z + 0.2, C.trim); }
  // slant divider + hay bags
  addBox(K.s, 0.04, 1.3, 1.8, 0.05, FY + 0.95, -0.1, C.divider, 0, 0.52, 0);
  addBox(K.s, 0.06, 0.06, 1.8, 0.05, FY + 1.62, -0.1, C.bars, 0, 0.52, 0);
  for (const [ex, ez] of [[0.4966, 0.6835], [-0.3966, -0.8835]]) addCylinder(K.s, 0.03, 0.03, H, 8, ex, FY + H / 2, ez, 0, 0, 0, C.bars);   // divider hangers, floor to roof
  for (const z of [0.9, -0.55]) { addBlob(K.s, 0.22, 1, W / 2 - 0.3, FY + 1.5, z, C.hay, 1.0, 0.8, 0.9); addWire(K.s, [W / 2 - 0.3, FY + 1.45, z], [W / 2 + 0.015, FY + 1.35, z], C.bars, 0.015, 5); } // hay bag tied to the window sill
  // rear frame + 60/40 split doors with cam latches
  for (const s of [-1, 1]) addBox(K.s, 0.08, H + 0.08, 0.08, s * (W / 2 - 0.04), FY + H / 2, zR, C.trim);
  addBox(K.s, W, 0.14, 0.08, 0, TOP - 0.03, zR, C.trim);
  addBox(K.s, W, 0.12, 0.1, 0, FY - 0.08, zR - 0.01, C.trim);
  addTape(K, C, [-W / 2 + 0.1, FY - 0.08, zR - 0.065], [W / 2 - 0.1, FY - 0.08, zR - 0.065]);
  for (const s of [-1, 1]) addTailLight(K, C, s * (W / 2 - 0.2), FY - 0.08, zR - 0.07);
  addPlate(K, C, W / 2 - 0.5, FY + 0.12, zR - 0.09, p.plateText);
  const DWt = W - 0.16, wl = DWt * 0.6, wr = DWt * 0.4;
  for (const [k, s, w, nm] of [[KL, 1, wl, 'rearDoorLeft'], [KR, -1, wr, 'rearDoorRight']]) {
    addBox(k.s, w - 0.01, H - 0.06, 0.04, -s * w / 2, (H - 0.06) / 2, 0, C.skin);
    addBox(k.s, w - 0.03, 0.82, 0.01, -s * w / 2, 0.42, -0.025, C.lower);
    addBox(k.gl, w - 0.2, 0.4, 0.01, -s * w / 2, H - 0.4, -0.025, C.glassTint);
    for (const y of [0.25, H - 0.3]) addCylinder(k.s, 0.02, 0.02, 0.1, 8, 0, y, -0.02, 0, 0, 0, C.trim);
    if (s > 0) for (const dx of [0.12, 0.45]) { addCylinder(k.m, 0.012, 0.012, H - 0.1, 6, -s * (w - dx), (H - 0.06) / 2, -0.05, 0, 0, 0, C.bars); addBox(k.m, 0.03, 0.2, 0.04, -s * (w - dx), H * 0.48, -0.08, C.bars); }
    emit(pivot(g, nm, s * DWt / 2, FY + 0.03, zR - 0.05), k);
  }
  // torsion tandem axles + flush fenders
  const axles = [-0.4, 0.4].map(o => o - 0.35);
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, FY - 0.16, { torsion: true, nuts: 6, brand: 'EQUISTAR' });
  for (const s of [-1, 1]) addFender(K.m, s * (half + 0.04), r, (axles[0] + axles[1]) / 2, r * 1.9, 0.18, C.lower, { skirt: 0.05 });
  // tongue
  const tz = zF + NL + 1.25, ty = 0.47;
  for (const s of [-1, 1]) addBar(K.s, [s * (W / 2 - 0.12), FY - 0.1, zF + 0.2], [s * 0.04, ty - 0.02, tz - 0.18], 0.1, 0.075, C.frame);
  addCoupler(K, C, tz, ty, { jackX: 0.2, jackZ: zF + NL + 0.6 });
  addJack(K, C, 0.2, zF + NL + 0.6, ty + 0.06, { foot: 'block', label: p.priceTag && 'FOR SALE $11,500' });
  addBox(K.s, 0.12, 0.12, 0.012, 0.13, ty, zF + NL + 0.6, C.frame);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Livestock trailer',
  zones: {
    ...GEAR, skin: '#eef0f0', lower: '#c3c8cd', cap: '#f6f7f7', frame: '#232427', lining: '#b9a27c', mat: '#1d1d1f', divider: '#7d858c', bars: '#9aa0a6', saddle: '#6b3f1f',
    hay: '#d9b44a', glassTint: '#7b9cab', trim: '#2a2b2e', dome: '#fff2d0',
  },
  colorways: {
    'Midnight': { skin: '#232428', lower: '#3c4046', cap: '#151517', trim: '#b0201c', bars: '#5c6168', rim: '#2a2b2e' },
    'Route 66': { skin: '#f2ead2', lower: '#6cc6c0', cap: '#f6f0dd', trim: '#9c3328', rim: '#f2ead2' },
    'Fleet': { skin: '#f4f4f0', lower: '#c4c7ca', trim: '#f2b705', cap: '#f4f4f0' },
  },
  colours: { skin: 'Skin', cap: 'Roof', lower: 'Lower sides' },
  settings: {
    ventWindowMode: { type: 'choice', default: 'Bars', options: ['Bars', 'Open', 'Glass'], label: 'Windows', affects: 'geometry', describe: 'Bars or nothing behind flaps that hang down, or panes.' },
    sideFinish: { type: 'choice', default: 'Ribbed', options: ['Smooth', 'Ribbed'], label: 'Lower sides', affects: 'geometry', describe: 'What its sides are clad with where hooves kick.' },
    plateText: numberPlate('HR 6060'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.36),
    rearDoors: { axis: 'y', range: [0, 170], nodes: ['rearDoorLeft', 'rearDoorRight'], ratio: { rearDoorLeft: -1 }, describe: 'The doors at its back swing open.' },
    tackDoor: { axis: 'y', range: [0, 100], label: 'Side door', describe: 'The door of the saddle room opens.' },
    flaps: { axis: 'z', range: [-175, 0], nodes: ['flapR0', 'flapR1', 'flapL0', 'flapL1'], ratio: { flapR0: -1, flapR1: -1 }, describe: 'The flaps over its windows close (less).' },
  },
  lacks: (p) => (p.ventWindowMode === 'Glass' ? ['flaps'] : []),
  build,
});
