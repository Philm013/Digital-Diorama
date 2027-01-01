/*
 * A shovel on tracks that digs upwards into the foot of a rock face and lets the rock fall out of the bottom of its
 * bucket: three passes fill a haul truck. The operator sits as high as the roof of a house.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBox, addCrawlerTrack, addCylinder, addExhaust, addGrating, addHazard, addHose, addLamp,
  addProfileX, addProfileY, addRail, addRam, addText, addWire, box, clamp, flush, lerp, makeNode, rad, rrect,
  unitNumber, xf, industrial } from './kit.mjs';

// ---- asset-local 2D helpers --------------------------------------------------------------------
/** (u, v) in a frame rotated by `ang` about origin o=[x,y,z] -> [z, y] side-profile coordinates. */
const along = (o, ang) => (u, v) => [o[2] + u * Math.cos(ang) - v * Math.sin(ang), o[1] + u * Math.sin(ang) + v * Math.cos(ang)];

/** Offset an open path sideways (to the left of travel) by d. */
function offsetPath(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    return [p[0] - dy * d, p[1] + dx * d];
  });
}

function scalePoly(poly, s) {
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  return poly.map(p => [cx + (p[0] - cx) * s, cy + (p[1] - cy) * s]);
}
const interp = (U, V, u) => { for (let i = 0; i < U.length - 1; i++) if (u <= U[i + 1]) return lerp(V[i], V[i + 1], clamp((u - U[i]) / (U[i + 1] - U[i]), 0, 1)); return V[V.length - 1]; };

function build(p, C) {
  // main dimensions (metres)
  const R = 1.25, Lc = 7.2, TW = 2.0, TX = 3.55;   // track: 2.5 m tall, 9.7 m long, 2.0 m wide, centred at +-3.55 m
  const DECK = 3.5, SLEW = 3.2;                    // deck top / slew ring top

  // articulated nodes (named THREE.Groups; each is re-based on its own pivot)
  const t = p.boomReach, open = p.bucketOpening;
  const thB = rad(lerp(26, 56, t)), phS = rad(lerp(-66, -22, t)), beta = rad(lerp(34, 6, t)), alpha = rad(open * 58);
  const Fp = [0, 4.8, 2.7], Lb = 7.4, Ls = 5.4;
  const E = [0, Fp[1] + Lb * Math.sin(thB), Fp[2] + Lb * Math.cos(thB)];
  const Pn = [0, E[1] + Ls * Math.sin(phS), E[2] + Ls * Math.cos(phS)];
  const Tb = xf(Pn[0], Pn[1], Pn[2], 0, beta);                                   // bucket-local -> asset
  const bl = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(Tb); return [v.x, v.y, v.z]; };
  const hingeL = [0, -1.7, 0.8];

  const root = makeNode('root');
  const trackL = makeNode('trackL', [TX, R, 0], root);
  const trackR = makeNode('trackR', [-TX, R, 0], root);
  const turret = makeNode('turret', [0, SLEW, 0], root);
  const boom = makeNode('boom', Fp, turret);
  const stick = makeNode('stick', E, boom);
  const bucket = makeNode('bucket', Pn, stick);
  const door = makeNode('bucketDoor', bl(...hingeL), bucket);
  const ladder = makeNode('ladder', [3.05, 5.5, 1.3], turret);
  const beacon = makeNode('beacon', [3.0, 8.0, 2.5], turret);

  // undercarriage
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    addCrawlerTrack(node.solid, { x: sx * TX, w: TW, Lc, R, side: sx, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: p.trackMudBuildup, mudHex: C.earth, seed: sx > 0 ? 11 : 23 });
  }
  const rs = root.solid;
  addBox(rs, 5.0, 1.7, 6.2, 0, 2.0, 0, C.frame);                                 // carbody
  addBox(rs, 4.6, 0.3, 5.8, 0, 1.0, 0, C.dark);                                  // belly skid plate
  for (const sx of [-1, 1]) for (const z of [-1.8, 1.8]) addBox(rs, 1.0, 0.9, 2.2, sx * 2.95, 1.6, z, C.frame);   // cross members into the track frames
  addCylinder(rs, 2.9, 2.9, 0.35, 28, 0, 3.025, 0, 0, 0, 0, C.dark);            // slew ring bearing
  addCylinder(rs, 3.05, 3.05, 0.1, 28, 0, 2.95, 0, 0, 0, 0, C.steel);           // ring gear flange
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; addBox(rs, 0.16, 0.08, 0.16, Math.cos(a) * 2.93, 3.2, Math.sin(a) * 2.93, C.steel); }   // ring bolts
  for (const sx of [-1, 1]) { addBox(rs, 0.9, 0.5, 0.6, sx * 1.6, 1.5, 3.3, C.hazard); addBox(rs, 0.9, 0.5, 0.6, sx * 1.6, 1.5, -3.3, C.hazard); }   // tow lugs

  // turret: deck, house, counterweight
  const ts = turret.solid, tg = turret.glass;
  addProfileY(ts, rrect(7.8, 10.2, 0.9, 3, 0, -1.5), 0.3, SLEW, C.frame);        // deck plate, z -6.6 .. 3.6
  // machinery house: side profile extruded across 6 m, ribbed side panels, louvre banks
  addProfileX(ts, [[-4.5, DECK], [0.9, DECK], [0.9, 5.3], [0.35, 6.9], [-0.4, 7.4], [-4.1, 7.4], [-4.5, 7.0]], 6.0, 0, C.body);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 10; k++) { const z = -4.1 + k * 0.5; if (z > -4.1 && z < -1.9 && false) continue; addBox(ts, 0.1, 3.2, 0.14, sx * 3.05, 5.4, z, C.body); }
    addBox(ts, 0.05, 1.7, 2.0, sx * 3.1, 4.9, -3.0, C.dark);                      // louvre backing
    for (let k = 0; k < 9; k++) addBox(ts, 0.18, 0.06, 1.9, sx * 3.14, 4.15 + k * 0.19, -3.0, C.frame);
    // service walkway: bar grating, kick-plates, yellow rails
    addGrating(ts, 0.8, 7.7, xf(sx * 3.425, DECK, -0.65), C.dark, C.steel, 0.1, C.hazard);
    addRail(ts, [[sx * 3.85, DECK, 3.3], [sx * 3.85, DECK, -4.4]], C.hazard, { kick: 0 });
    addRail(ts, [[sx * 3.85, DECK, 3.3], [sx * 1.7, DECK, 3.3]], C.hazard, { kick: 0 });
  }
  // counterweight block with chevrons
  addProfileX(ts, [[-4.5, DECK], [-6.0, DECK], [-6.5, 4.2], [-6.5, 6.8], [-6.0, 7.3], [-4.5, 7.3]], 6.6, 0, C.frame);
  addHazard(ts, 5.6, 1.0, xf(0, 4.5, -6.52, Math.PI), C.hazard, C.hazardDark, 0.34);
  for (const sx of [-1, 1]) addHazard(ts, 1.5, 1.0, xf(sx * 3.32, 4.5, -5.4, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.34);
  for (const sx of [-1, 1]) addAxleX(ts, 0.12, 0.3, 8, sx * 2.6, 7.45, -5.4, C.steel);       // lifting eyes
  addText(ts, p.unitNumber, 1.1, 0, 0, C.white, 0.05, xf(0, 6.2, -6.55, Math.PI));
  for (const sx of [-1, 1]) addText(ts, p.unitNumber, 0.8, 0, 0, C.white, 0.05, xf(sx * 3.14, 6.3, -1.5, sx * Math.PI / 2));
  // roof: cooling fans, exhaust stacks with rain flappers, roof rail, work lamps
  for (const fx of [-1.5, 1.5]) {
    ts.push({ g: new THREE.CylinderGeometry(0.95, 0.95, 0.45, 18, 1, true).translate(fx, 7.62, -3.1), c: C.frame });
    addCylinder(ts, 0.9, 0.9, 0.05, 18, fx, 7.45, -3.1, 0, 0, 0, C.dark);
    addCylinder(ts, 0.2, 0.2, 0.2, 10, fx, 7.55, -3.1, 0, 0, 0, C.steel);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; addWire(ts, [fx + Math.cos(a) * 0.93, 7.84, -3.1 + Math.sin(a) * 0.93], [fx - Math.cos(a) * 0.93, 7.84, -3.1 - Math.sin(a) * 0.93], C.frame, 0.03, 5); }
  }
  addExhaust(ts, -1.6, 7.4, -1.2, 1.9, 0.22, C.dark, C.rust, C.heat);
  addExhaust(ts, 1.6, 7.4, -1.2, 1.9, 0.22, C.dark, C.rust, C.heat);
  addRail(ts, [[2.9, 7.4, -0.5], [2.9, 7.4, -4.0], [-2.9, 7.4, -4.0], [-2.9, 7.4, -0.5]], C.hazard, { kick: 0.08 });
  for (const sx of [-1, 1]) addLamp(ts, tg, sx * 1.9, 6.75, 0.55, 0.5, 0.3, 0.3, 0, C.frame, C.light, 0.18);

  // ---- boom foot brackets + pin, lift-ram mounts
  for (const sx of [-1, 1]) addProfileX(ts, [[1.3, DECK], [3.5, DECK], [3.1, 4.9], [2.7, 5.35], [2.25, 4.9]], 0.3, sx * 1.25, C.frame);
  addAxleX(ts, 0.28, 3.1, 12, 0, Fp[1], Fp[2], C.steel);
  for (const sx of [-1, 1]) addBox(ts, 0.3, 0.6, 0.6, sx * 1.55, 4.2, 1.2, C.frame);

  // operator cab (left-hand, hollow, with fops grilles)
  const cx = 3.0, cz = 2.5, fy = 5.5, ry = 7.8;
  for (const lx of [2.15, 3.85]) for (const lz of [1.45, 3.55]) addWire(ts, [lx, DECK, lz], [lx, fy, lz], C.frame, 0.13, 8);
  addWire(ts, [2.15, DECK, 1.45], [3.85, fy, 1.45], C.frame, 0.05, 5); addWire(ts, [3.85, DECK, 1.45], [2.15, fy, 1.45], C.frame, 0.05, 5);
  addWire(ts, [2.15, DECK, 3.55], [3.85, fy, 3.55], C.frame, 0.05, 5); addWire(ts, [3.85, DECK, 3.55], [2.15, fy, 3.55], C.frame, 0.05, 5);
  addWire(ts, [2.15, DECK, 1.45], [2.15, fy, 3.55], C.frame, 0.05, 5); addWire(ts, [3.85, DECK, 3.55], [3.85, fy, 1.45], C.frame, 0.05, 5);
  addBox(ts, 2.2, 0.14, 2.6, cx, fy, cz, C.frame);                                // floor
  addProfileY(ts, rrect(2.4, 2.8, 0.3, 3, cx, cz), 0.18, ry, C.body);             // roof with overhang
  addBox(ts, 2.0, 0.73, 0.08, cx, 5.935, 3.66, C.body);                           // front lower wall
  addBox(ts, 0.08, 0.73, 2.4, 3.96, 5.935, cz, C.body); addBox(ts, 0.08, 0.73, 2.4, 2.04, 5.935, cz, C.body);
  addBox(ts, 0.7, 0.73, 0.08, 2.35, 5.935, 1.34, C.body); addBox(ts, 0.6, 0.73, 0.08, 3.7, 5.935, 1.34, C.body);   // rear lower walls leave the doorway
  for (const [px, pz] of [[2.05, 1.32], [3.95, 1.32], [2.05, 3.68], [3.95, 3.68], [2.72, 1.32], [3.38, 1.32]]) addBox(ts, 0.1, ry - fy, 0.1, px, (fy + ry) / 2, pz, C.body);
  addBox(ts, 0.7, 0.14, 0.08, 3.05, 7.68, 1.34, C.body);                          // door header
  tg.push({ g: box(1.8, 1.4, 0.03, cx, 7.0, 3.7), c: C.glass });                  // front screen
  tg.push({ g: box(0.03, 1.4, 2.2, 4.0, 7.0, cz), c: C.glass }); tg.push({ g: box(0.03, 1.4, 2.2, 2.0, 7.0, cz), c: C.glass });
  tg.push({ g: box(0.6, 1.4, 0.03, 2.35, 7.0, 1.32), c: C.glass }); tg.push({ g: box(0.55, 1.4, 0.03, 3.7, 7.0, 1.32), c: C.glass });
  addBox(ts, 0.07, 1.4, 0.07, cx, 7.0, 3.7, C.body);                              // front mullion
  const bars = (x0, z0, x1, z1, y0, y1, n) => {                                   // FOPS/ROPS protective grille
    for (let i = 0; i <= n; i++) { const f = i / n; addWire(ts, [lerp(x0, x1, f), y0, lerp(z0, z1, f)], [lerp(x0, x1, f), y1, lerp(z0, z1, f)], C.frame, 0.03, 5); }
    for (const f of [0, 0.5, 1]) addWire(ts, [x0, lerp(y0, y1, f), z0], [x1, lerp(y0, y1, f), z1], C.frame, 0.04, 5);
  };
  bars(2.05, 3.78, 3.95, 3.78, 6.3, 7.75, 11); bars(4.08, 1.45, 4.08, 3.6, 6.3, 7.75, 12); bars(1.92, 1.45, 1.92, 3.6, 6.3, 7.75, 12);
  // interior: seat, console, joysticks, dash
  addBox(ts, 0.6, 0.18, 0.6, 3.1, 5.95, 2.2, C.dark); addBox(ts, 0.6, 0.75, 0.12, 3.1, 6.38, 1.9, C.dark); addBox(ts, 0.3, 0.12, 0.2, 3.1, 6.78, 1.88, C.dark);
  addCylinder(ts, 0.1, 0.12, 0.25, 8, 3.1, 5.8, 2.2, 0, 0, 0, C.frame);
  addBox(ts, 1.6, 0.5, 0.35, cx, 6.1, 3.45, C.frame);
  for (const sx of [-1, 1]) { addBox(ts, 0.22, 0.4, 0.7, 3.1 + sx * 0.5, 6.1, 2.55, C.frame); addCylinder(ts, 0.02, 0.025, 0.28, 5, 3.1 + sx * 0.5, 6.45, 2.5, 0, 0, 0, C.rubber); }
  addLamp(tg, tg, 0, 0, 0, 0.001, 0.001, 0.001, 0, C.light, C.light);          // (registers the light zone even if all lamps cull)
  addBox(ts, 0.3, 0.05, 0.3, cx, 7.72, cz, C.light);                              // cab dome light
  // cab-roof work-lamp bar, HVAC box, beacon base
  for (let k = 0; k < 4; k++) addLamp(ts, tg, 2.4 + k * 0.4, 8.15, 3.78, 0.3, 0.22, 0.2, 0, C.frame, C.light, 0.12);
  addBox(ts, 1.2, 0.35, 0.7, cx, 8.15, 1.55, C.frame);
  addCylinder(beacon.solid, 0.14, 0.17, 0.1, 10, 3.0, 8.05, 2.5, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.CylinderGeometry(0.16, 0.16, 0.22, 10).translate(3.0, 8.21, 2.5), c: C.beacon });
  // retractable access ladder (hinged at the doorway sill, folds up under the floor)
  {
    const tilt = p.ladderDeployed ? -0.22 : 0, L = 2.05, ls = ladder.solid;
    const top = [3.05, 5.5, 1.3], bot = [3.05, 5.5 - L * Math.cos(tilt), 1.3 + L * Math.sin(-tilt) * -1];
    for (const sx of [-0.32, 0.32]) addWire(ls, [top[0] + sx, top[1], top[2]], [bot[0] + sx, bot[1], bot[2]], C.hazard, 0.04, 6);
    for (let k = 1; k <= 6; k++) { const f = k / 7; addAxleX(ls, 0.025, 0.64, 5, 3.05, lerp(top[1], bot[1], f), lerp(top[2], bot[2], f), C.steel); }
  }

  // boom (dual-cylinder luffing boom)
  const fb = along(Fp, thB);
  const bp = (u, v, x = 0) => { const q = fb(u, v); return [x, q[1], q[0]]; };
  const boomPoly = [[-0.6, -1.1], [2.0, -1.05], [4.6, -0.75], [Lb, -0.55], [Lb + 0.45, 0], [Lb, 0.6], [4.8, 1.15], [2.4, 1.5], [0.2, 1.35], [-0.6, 0.8]];
  addProfileX(boom.solid, boomPoly.map(q => fb(q[0], q[1])), 1.5, 0, C.accent);
  for (const sx of [-1, 1]) addProfileX(boom.solid, scalePoly(boomPoly, 0.93).map(q => fb(q[0], q[1])), 0.12, sx * 0.81, C.frame);   // side doubler plates
  for (const u of [1.5, 3.0, 4.5, 6.0]) for (const sx of [-1, 1]) addBeam(boom.solid, bp(u, -0.95, sx * 0.84), bp(u, interp([0.2, 2.4, 4.8, Lb], [1.35, 1.5, 1.15, 0.6], u) + 0.02, sx * 0.84), 0.08, 0.1, C.frame, [1, 0, 0]);   // diaphragm ribs
  addAxleX(boom.solid, 0.52, 1.7, 14, 0, Fp[1], Fp[2], C.steel);                   // foot hub
  addAxleX(boom.solid, 0.5, 1.6, 14, 0, E[1], E[2], C.steel);                       // elbow hub
  // lift rams (two)
  const liftB = bp(2.6, -1.1);
  for (const sx of [-1, 1]) {
    addBeam(boom.solid, bp(2.6, -0.95, sx * 0.85), [sx * 1.55, liftB[1], liftB[2]], 0.5, 0.35, C.frame);
    addRam(ts, boom.solid, [sx * 1.55, 4.2, 1.2], [sx * 1.55, liftB[1], liftB[2]], C.frame, C.chrome, 0.24, 0.13);
  }
  // hoses along the boom spine, manifold blocks and brass fittings
  const vTop = (u) => interp([0.2, 2.4, 4.8, Lb], [1.35, 1.5, 1.15, 0.6], u);
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.34, pts = [0.6, 1.8, 3.0, 4.2, 5.4, 6.6].map((u, i) => bp(u, vTop(u) + 0.15 + (i % 2) * 0.04, x));
    addHose(boom.solid, pts, 0.06, C.rubber, C.steel, C.hazard, 1.1);
    const a = bp(0.6, vTop(0.6) + 0.15, x);
    addHose(ts, [[x, 6.3, 0.7], [x, 6.7, 1.3], [x, a[1] + 0.35, a[2] - 0.6], a], 0.06, C.rubber, C.steel, C.hazard, 1.1);
  }
  addBeam(boom.solid, bp(0.6, vTop(0.6) + 0.1), bp(0.9, vTop(0.9) + 0.1), 1.3, 0.2, C.steel, [1, 0, 0]);
  addBeam(boom.solid, bp(6.6, vTop(6.6) + 0.1), bp(6.9, vTop(6.9) + 0.1), 1.3, 0.2, C.steel, [1, 0, 0]);
  for (const sx of [-1, 1]) { const q = bp(6.9, 0.85, sx * 0.55); addLamp(boom.solid, boom.glass, q[0], q[1], q[2], 0.4, 0.26, 0.24, 0, C.frame, C.light, -thB + 0.45); }

  // stick
  const fs = along(E, phS);
  const sp = (u, v, x = 0) => { const q = fs(u, v); return [x, q[1], q[0]]; };
  const stickPoly = [[-0.8, -0.65], [1.0, -1.05], [3.2, -0.85], [Ls, -0.65], [Ls + 0.5, -0.2], [Ls + 0.5, 0.5], [Ls, 0.7], [3.2, 1.05], [1.0, 1.3], [-0.5, 0.95]];
  addProfileX(stick.solid, stickPoly.map(q => fs(q[0], q[1])), 1.3, 0, C.accent);
  addProfileX(stick.solid, scalePoly(stickPoly.slice(2, 8), 0.9).map(q => fs(q[0], q[1])), 1.38, 0, C.frame);   // wear sleeve
  addAxleX(stick.solid, 0.5, 1.9, 14, 0, E[1], E[2], C.steel);
  addAxleX(stick.solid, 0.42, 1.9, 14, 0, Pn[1], Pn[2], C.steel);
  for (const sx of [-1, 1]) {
    addProfileX(stick.solid, [[-0.3, 0.9], [0.7, 1.1], [0.4, 1.7], [-0.2, 1.6]].map(q => fs(q[0], q[1])), 0.2, sx * 1.15, C.frame);   // stick-ram ear
    const eA = sp(-0.05, 1.5, sx * 1.15), bB = bp(4.6, 1.55, sx * 1.15);
    addBox(boom.solid, 0.5, 0.35, 0.4, sx * 1.05, bB[1], bB[2], C.frame);
    addRam(boom.solid, stick.solid, bB, eA, C.frame, C.chrome, 0.22, 0.12);
    // bucket-curl rams
    const sB = sp(2.4, 1.45, sx * 0.5), lugW = bl(sx * 0.5, 1.5, -0.3);
    addBox(stick.solid, 0.25, 0.4, 0.5, sx * 0.5, sB[1] - 0.12, sB[2], C.frame);
    addRam(stick.solid, bucket.solid, sB, lugW, C.frame, C.chrome, 0.2, 0.11);
  }

  // clamshell bucket (local frame at the tip pin, +z forward)
  const bk = [], dr = [], halfIn = 2.45, tP = 0.22, xP = halfIn + tP / 2;
  const SP = [[-0.3, 1.3], [0.8, 1.55], [3.0, 1.25], [3.5, 0.9], [3.55, 0.2], [3.2, -1.0], [2.4, -1.55], [1.0, -1.8], [0.1, -1.5], [-0.4, -0.2]];
  for (const sx of [-1, 1]) {
    addProfileX(bk, SP, tP, sx * xP, C.frame);
    addProfileX(bk, scalePoly(SP, 0.9), 0.05, sx * (halfIn - 0.02), C.wear);          // polished wear liner
    addBox(bk, 0.44, 0.5, 0.5, sx * 2.78, 1.0, 0.1, C.frame);                          // door-ram bracket
    addBox(bk, 0.25, 0.4, 0.4, sx * 0.5, 1.5, -0.3, C.frame);                          // curl-ram lug
    addAxleX(bk, 0.2, 0.5, 8, sx * 2.55, hingeL[1], hingeL[2], C.steel);               // hinge pin boss
  }
  const BPo = [[-0.3, 1.3], [-0.45, 0.5], [-0.5, -0.3], [-0.3, -1.0], [0.1, -1.55]];
  addProfileX(bk, [...BPo, ...BPo.map(q => [q[0] + 0.25, q[1]]).reverse()], 4.9, 0, C.frame);          // back wall
  addProfileX(bk, [[-0.9, -0.9], [0.5, -1.1], [0.6, 0.9], [-0.2, 1.7], [-0.8, 0.9]], 1.9, 0, C.frame);   // cast pin housing
  addAxleX(bk, 0.36, 2.2, 12, 0, 0, 0, C.steel);
  for (const x of [-2.15, -1.5, 1.5, 2.15]) addProfileX(bk, [[-0.62, 1.2], [-0.3, 1.6], [0.35, 1.35], [0.2, 0.1], [0.5, -1.4], [-0.2, -1.55], [-0.62, -0.2]], 0.2, x, C.frame);   // back ribs
  addBox(bk, 4.9, 0.32, 0.5, 0, 1.2, 3.05, C.frame);                                 // top lip beam
  addBox(bk, 4.9, 0.3, 0.3, 0, 1.3, 2.2, C.frame);                                   // cross brace
  for (let i = 0; i < 7; i++) addCylinder(bk, 0, 0.19, 0.7, 4, -2.4 + i * 0.8, 1.0, 3.55, Math.PI / 2 + 0.35, 0, 0, C.steel);    // upper lip teeth
  addAxleX(bk, 0.3, 4.9, 14, hingeL[0], hingeL[1], hingeL[2], C.steel);              // hinge shaft

  // jaw (door): curved plate, liner with scoured gouges, interlocking teeth, ram ears
  const JO = [[0.8, -1.8], [1.8, -1.88], [2.7, -1.62], [3.25, -1.0], [3.5, -0.1], [3.55, 0.7]];
  const JI = offsetPath(JO, 0.2), JI2 = offsetPath(JI, 0.05);
  addProfileX(dr, [...JO, ...JI.slice().reverse()], 4.8, 0, C.frame);
  addProfileX(dr, [...JI, ...JI2.slice().reverse()], 4.7, 0, C.wear);
  const yAt = (z) => interp(JI2.map(q => q[0]), JI2.map(q => q[1]), z);
  for (let j = 0; j < 7; j++) {
    const x = -2.1 + j * 0.7;
    for (let s = 0; s < 3; s++) { const z0 = 1.1 + s * 0.75, z1 = z0 + 0.75; addWire(dr, [x, yAt(z0) + 0.02, z0], [x, yAt(z1) + 0.02, z1], C.dark, 0.012, 4); }
  }
  for (let i = 0; i < 6; i++) addCylinder(dr, 0, 0.19, 0.7, 4, -2.0 + i * 0.8, 0.8, 3.85, Math.PI / 2 - 0.3, 0, 0, C.steel);
  for (const sx of [-1, 1]) addBox(dr, 0.6, 0.3, 0.7, sx * 2.68, -1.75, 2.6, C.frame);   // ear joins jaw under the side plates

  // door rams (barrel on the bucket, chrome rod on the jaw)
  const earRel = [1.8, -0.05];
  const earY = hingeL[1] + (earRel[1] * Math.cos(alpha) - earRel[0] * Math.sin(alpha)), earZ = hingeL[2] + (earRel[1] * Math.sin(alpha) + earRel[0] * Math.cos(alpha));
  for (const sx of [-1, 1]) addRam(bucket.solid, door.solid, bl(sx * 2.8, 1.0, 0.1), bl(sx * 2.8, earY, earZ), C.frame, C.chrome, 0.2, 0.11);

  // flush bucket-local geometry into the nodes (bucket carries Tb; the jaw also swings about its hinge)
  for (const q of bk) { q.g.applyMatrix4(Tb); bucket.solid.push(q); }
  const Hm = new THREE.Matrix4().makeTranslation(hingeL[0], hingeL[1], hingeL[2]);
  const Hinv = new THREE.Matrix4().makeTranslation(-hingeL[0], -hingeL[1], -hingeL[2]);
  const Tdoor = new THREE.Matrix4().copy(Tb).multiply(Hm).multiply(new THREE.Matrix4().makeRotationX(alpha)).multiply(Hinv);
  for (const q of dr) { q.g.applyMatrix4(Tdoor); door.solid.push(q); }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Mining face shovel',
  settings: {
    unitNumber: unitNumber('SH-04', 'on both sides of its engine house and on the counterweight'),
    bucketOpening: { type: 'range', default: 0, min: 0, max: 1, step: 0.05, label: 'Bucket open', affects: 'geometry', describe: 'How far the bottom of the bucket stands open.' },
    boomReach: { type: 'range', default: 0.45, min: 0, max: 1, step: 0.05, label: 'Reach', affects: 'geometry', describe: 'From biting into the foot of the face (0) to emptying over a truck (1).' },
    trackMudBuildup: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.05, label: 'Mud', affects: 'geometry', describe: 'How much mud is caked on its tracks.' },
    ladderDeployed: { type: 'toggle', default: true, label: 'Ladder down', affects: 'geometry', describe: 'The ladder to the cab hangs down, or is folded up.' },
  },
  rig: {
    turret: { axis: 'y', range: [-180, 180], describe: 'It swings round on its tracks.' },
    boom: { axis: 'x', range: [-22, 14], describe: 'Its boom goes up (less) and down (more).' },
    stick: { axis: 'x', range: [-40, 30], describe: 'Its stick pushes out and pulls in.' },
    bucket: { axis: 'x', range: [-35, 55], describe: 'Its bucket curls.' },
    bucketDoor: { axis: 'x', range: [0, 58], describe: 'The bottom of the bucket opens.' },
    ladder: { axis: 'x', range: [-80, 0], describe: 'The ladder to the cab folds up.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3, describe: 'The beacon on its roof turns.' },
  },
  build,
});
