/*
 * A combine harvester on four legs: it steps over ditches and wet furrows where wheels would sink. It cuts with a
 * header it can lift, keeps the grain in a tank with windows and unloads it through an auger that swings out.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, SERVICE, TAU, V3, addCylinder, addExtrusion, addGlazing, addHazard, addHose, addRail, addRam,
  addStrut, addWire, box, ik2, lettering, mat, mix, put, sides, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.04);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const HW = p.headerWidth, hh = HW / 2, span = p.legSpan;
  const deck = 3.45, tankTop = 6.3;

  /* chassis frame + four walking legs (hip -> knee -> ankle -> flat pad) */
  put(body, box(3.5, 0.5, 9.4, 0, deck - 0.25, -0.6), C.dark);
  for (let z = -4.6; z <= 3.6; z += 1.4) put(body, box(3.7, 0.16, 0.22, 0, deck - 0.5, z), C.metal);
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const H = [sx * 1.6, deck - 0.3, sz * 2.7], F = [sx * (2.5 * span), 0.34, sz * (3.3 * span)];
    const l = V3(H).distanceTo(V3(F)) * 0.6 + 0.3, Kn = ik2(H, F, l, l, [sx, 0.7, sz * 0.5]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.45, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addCylinder(leg.solid, 0.5, 0.5, 0.8, 12, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.dark);
    addStrut(leg.solid, H, Kn, 0.4, 0.34, C.paint, 8);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.1, [sx * 0.42, 0.18, 0]), mix(Kn, F, 0.3, [sx * 0.38, 0, 0]), 0.1, C.metal, C.hydraulic);
    addHose(leg.solid, [mix(H, Kn, 0.05, [sx * 0.3, 0.25, -sz * 0.3]), mix(H, Kn, 0.7, [sx * 0.46, 0, -sz * 0.24]), mix(Kn, F, 0.04, [sx * 0.3, 0, -sz * 0.2])], C.dark, 0.05, 10);
    knee.solid.push({ g: new THREE.SphereGeometry(0.36, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, F, 0.3, 0.24, C.paint2, 7);
    addExtrusion(knee.solid, [[-0.26, -0.4], [0.3, -0.34], [0.4, 0.2], [0.02, 0.5], [-0.3, 0.3]], 0.6, C.paint, Kn, -Math.PI / 2, 0.02);
    put(foot, box(1.25, 0.3, 1.8, F[0], 0.17, F[2]), C.dark);                      // flat agricultural pad
    for (const gx of [-0.42, 0, 0.42]) put(foot, box(0.3, 0.12, 1.7, F[0] + gx, 0.05, F[2]), C.rubber);
    addCylinder(foot.solid, 0.17, 0.17, 0.5, 8, F[0], 0.42, F[2], 0, 0, Math.PI / 2, C.metal);
  }

  /* grain tank: sloped sides, sight windows with a visible heap, roof hatch and filler caps */
  addExtrusion(body.solid, [[-4.3, deck], [1.7, deck], [1.7, tankTop - 0.5], [1.1, tankTop], [-3.9, tankTop], [-4.3, tankTop - 0.5]], 3.3, C.paint, [0, 0, 0], -Math.PI / 2, 0.04);
  put(body, box(3.36, 0.1, 5.9, 0, deck + 0.05, -1.3), C.dark);
  for (const s of [-1, 1]) {
    const x = s * 1.66;
    put(body, box(0.1, 1.0, 2.6, x, deck + 1.55, -1.3), C.dark);
    body.glass.push({ g: box(0.035, 0.86, 2.4, x + s * 0.035, deck + 1.55, -1.3), c: C.glass });
    decal(body.solid, p.customText, 0.42, x + s * 0.06, deck + 2.62, -1.3, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 1.6, 0.3, C.hazard, C.dark, mat(x + s * 0.06, deck + 0.42, -3.5, s * Math.PI / 2));
  }
  const fill = p.tankFill;
  if (fill > 0.02) {
    const gy = deck + 0.12 + 2.4 * fill;
    put(body, box(3.2, 0.1, 5.7, 0, gy, -1.3), C.grain);
    body.solid.push({ g: new THREE.ConeGeometry(1.5, 0.45 + 0.5 * fill, 10).translate(0, gy + 0.2 + 0.25 * fill, -1.3), c: C.grain });
  }
  put(body, box(1.5, 0.12, 1.5, -0.6, tankTop + 0.03, -1.6), C.metal);
  for (const z of [-2.6, -0.4]) addCylinder(body.solid, 0.22, 0.22, 0.14, 10, 0.9, tankTop + 0.06, z, 0, 0, 0, C.metal);
  addRail(body.solid, [-1.8, tankTop + 0.06, 0.9], [1.3, tankTop + 0.06, 0.9], 0.95, C.hazard);
  addRail(body.solid, [-1.8, tankTop + 0.06, -3.6], [-1.8, tankTop + 0.06, 0.9], 0.95, C.hazard);

  /* cab: open interior, thin glazing, seat, column and operator; door is a bone on the left pillar */
  const cab = { x0: -1.72, x1: 0.42, y0: deck + 0.1, y1: deck + 2.5, z0: 1.9, z1: 4.25 }, cxm = (cab.x0 + cab.x1) / 2;
  put(body, box(cab.x1 - cab.x0 + 0.12, 0.14, cab.z1 - cab.z0 + 0.1, cxm, cab.y0, (cab.z0 + cab.z1) / 2), C.dark);
  put(body, box(cab.x1 - cab.x0 + 0.2, 0.18, cab.z1 - cab.z0 + 0.2, cxm, cab.y1 + 0.09, (cab.z0 + cab.z1) / 2), C.paint2);
  for (const [x, z] of [[cab.x0, cab.z0], [cab.x1, cab.z0], [cab.x0, cab.z1], [cab.x1, cab.z1]]) addStrut(body.solid, [x, cab.y0, z], [x, cab.y1, z], 0.075, 0.075, C.metal, 6);
  // Windscreen, its seal and the wiper all derive from this single sloped line.
  const windscreen = [[cab.z1, cab.y1 - 0.08], [cab.z1 + 0.02, cab.y0 + 0.35]];
  addGlazing(body.glass, windscreen, cab.x1 - cab.x0 - 0.1, C.glass, [cxm, 0, 0]);
  put(body, box(cab.x1 - cab.x0, 0.1, 0.16, cxm, cab.y0 + 0.3, cab.z1 + 0.04), C.dark);
  addWire(body.solid, [cxm + 0.6, cab.y0 + 0.45, cab.z1 + 0.06], [cxm - 0.35, cab.y1 - 0.25, cab.z1 - 0.03], C.dark, 0.022, 5);
  for (const s of [0, 1]) {
    const x = s ? cab.x1 : cab.x0;
    const pane = new THREE.BufferGeometry();
    const a = [x, cab.y1 - 0.1, cab.z1 - 0.06], b = [x, cab.y1 - 0.1, cab.z0 + 0.06], c = [x, cab.y0 + 0.38, cab.z0 + 0.06], d = [x, cab.y0 + 0.38, cab.z1 - 0.06];
    pane.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    if (s) body.glass.push({ g: pane, c: C.glass }); else Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.1], 'body').glass.push({ g: pane, c: C.glass });
  }
  const door = Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.1], 'body');
  for (const [a, b] of [[[cab.x0, cab.y1 - 0.1, cab.z0 + 0.06], [cab.x0, cab.y1 - 0.1, cab.z1 - 0.06]], [[cab.x0, cab.y0 + 0.38, cab.z0 + 0.06], [cab.x0, cab.y0 + 0.38, cab.z1 - 0.06]]]) addWire(door.solid, a, b, C.metal, 0.045, 5);
  put(door, box(0.07, 0.42, 2.1, cab.x0, cab.y0 + 0.18, (cab.z0 + cab.z1) / 2), C.paint);
  addWire(door.solid, [cab.x0 - 0.09, cab.y0 + 1.1, cab.z0 + 0.5], [cab.x0 - 0.09, cab.y0 + 1.1, cab.z0 + 0.95], C.metal, 0.03, 5);
  put(body, box(0.62, 0.1, 0.66, cxm - 0.1, cab.y0 + 0.52, 2.55), C.dark);           // seat pan + back
  put(body, box(0.62, 0.72, 0.11, cxm - 0.1, cab.y0 + 0.92, 2.25), C.dark);
  addStrut(body.solid, [cxm - 0.1, cab.y0 + 0.08, 2.5], [cxm - 0.1, cab.y0 + 0.48, 2.55], 0.1, 0.09, C.metal, 6);
  put(body, box(0.74, 0.16, 0.5, cxm - 0.05, cab.y0 + 0.95, 3.6), C.dark);           // console + column
  body.glow.push({ g: box(0.5, 0.02, 0.3, cxm - 0.05, cab.y0 + 1.04, 3.6), c: C.glow });
  addStrut(body.solid, [cxm - 0.05, cab.y0 + 1.02, 3.42], [cxm - 0.05, cab.y0 + 1.42, 3.24], 0.045, 0.04, C.metal, 6);
  body.solid.push({ g: new THREE.TorusGeometry(0.21, 0.028, 5, 12).rotateX(1.05).translate(cxm - 0.05, cab.y0 + 1.45, 3.21), c: C.dark });
  body.solid.push({ g: new THREE.CapsuleGeometry(0.17, 0.4, 3, 8).translate(cxm - 0.1, cab.y0 + 1.1, 2.56), c: C.decal });
  body.solid.push({ g: new THREE.SphereGeometry(0.15, 10, 6).translate(cxm - 0.1, cab.y0 + 1.48, 2.6), c: C.hazard });
  for (const s of [-1, 1]) addWire(body.solid, [cxm - 0.1 + s * 0.17, cab.y0 + 1.2, 2.66], [cxm - 0.05 + s * 0.2, cab.y0 + 1.16, 3.18], C.decal, 0.045, 5);
  // steps up to the cab floor, attached to the chassis
  for (let i = 0; i < 4; i++) put(body, box(0.74, 0.07, 0.3, cab.x0 - 0.42, 0.75 + i * 0.72, 2.0 + i * 0.12), C.metal);
  for (const dz of [1.85, 2.5]) addWire(body.solid, [cab.x0 - 0.78, 0.75, dz], [cab.x0 - 0.12, cab.y0 + 0.1, dz], C.hazard, 0.04, 5);
  addRail(body.solid, [cab.x0 - 0.05, cab.y0 + 0.1, 1.95], [cab.x0 - 0.05, cab.y0 + 0.1, 1.2], 1.0, C.hazard);
  for (const s of [-1, 1]) {                                                       // mirrors
    const mx = s < 0 ? cab.x0 - 0.1 : cab.x1 + 0.1;
    addWire(body.solid, [mx, cab.y1 - 0.2, cab.z1 - 0.2], [mx + s * 0.55, cab.y1 + 0.05, cab.z1 - 0.1], C.metal, 0.03, 5);
    put(body, box(0.07, 0.42, 0.24, mx + s * 0.58, cab.y1 - 0.05, cab.z1 - 0.1), C.dark);
  }
  const beacon = Ly.get('beacon', [cab.x1 - 0.3, cab.y1 + 0.18, cab.z0 + 0.3], 'body');
  addCylinder(beacon.solid, 0.11, 0.13, 0.08, 10, cab.x1 - 0.3, cab.y1 + 0.18, cab.z0 + 0.3, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.SphereGeometry(0.12, 10, 6, 0, TAU, 0, Math.PI / 2).translate(cab.x1 - 0.3, cab.y1 + 0.21, cab.z0 + 0.3), c: C.hazard });
  beacon.glow.push({ g: box(0.14, 0.07, 0.03, cab.x1 - 0.3, cab.y1 + 0.3, cab.z0 + 0.38), c: C.lamp });
  for (const s of [-1, 1]) {                                                       // roof work lamps aimed forward
    put(body, box(0.42, 0.2, 0.26, s * 2.4, cab.y1 + 0.05, 4.05), C.dark);
    body.glow.push({ g: box(0.3, 0.12, 0.02, s * 2.4, cab.y1 + 0.05, 4.19), c: C.lamp });
    addWire(body.solid, [s * 1.7, cab.y1 + 0.1, 4.0], [s * 2.26, cab.y1 + 0.05, 4.03], C.metal, 0.035, 5);
  }

  /* engine deck, exhaust and chaff spreaders at the rear */
  put(body, box(3.2, 1.5, 1.2, 0, deck + 0.85, -5.0), C.paint2);
  put(body, box(2.9, 1.2, 0.12, 0, deck + 0.85, -5.62), C.dark);
  for (let i = 0; i < 7; i++) put(body, box(2.7, 0.07, 0.07, 0, deck + 0.35 + i * 0.16, -5.69), C.metal);
  addCylinder(body.solid, 0.17, 0.2, 2.4, 10, 1.25, deck + 2.6, -4.6, 0, 0, 0, C.dark);
  addCylinder(body.solid, 0.23, 0.2, 0.22, 10, 1.25, deck + 3.9, -4.6, 0, 0, 0, C.metal);
  for (const [nm, s] of [['spreader_l', -1], ['spreader_r', 1]]) {
    const sp = Ly.get(nm, [s * 0.85, deck - 0.75, -5.3], 'body');
    addCylinder(sp.solid, 0.55, 0.5, 0.1, 12, s * 0.85, deck - 0.75, -5.3, 0, 0, 0, C.metal);
    for (let b = 0; b < 5; b++) { const a = (b / 5) * TAU; put(sp, box(0.1, 0.18, 0.42, s * 0.85 + Math.cos(a) * 0.3, deck - 0.68, -5.3 + Math.sin(a) * 0.3), C.dark); }
  }
  if (p.serviceDetails) {
    addCylinder(body.solid, 0.4, 0.4, 1.1, 12, -1.15, deck + 1.85, -4.75, 0, 0, Math.PI / 2, C.metal);
    put(body, box(0.8, 0.5, 0.6, 1.3, deck + 0.4, -3.9), C.dark);
    for (const [x, z] of [[-1.5, -4.3], [1.5, -4.3], [-1.5, 1.2], [1.5, 1.2]]) addCylinder(body.solid, 0.07, 0.07, 0.09, 6, x, tankTop - 0.46, z, 0, 0, 0, C.metal);
    const panels = Ly.get('service_panels', [0, deck, 0], 'body');
    for (const s of [-1, 1]) {
      put(panels, box(0.06, 0.95, 1.5, s * 1.69, deck + 0.75, -3.6), C.paint2);
      for (const dy of [-0.36, 0.36]) for (const dz of [-0.6, 0.6]) addCylinder(panels.solid, 0.05, 0.05, 0.07, 6, s * 1.73, deck + 0.75 + dy, -3.6 + dz, 0, 0, Math.PI / 2, C.metal);
      put(panels, box(0.05, 0.3, 0.9, s * 1.7, deck + 1.95, -4.98), C.dark);
    }
  }

  /* unloading auger: stowed over the tank, swings out to the right on the `auger` bone */
  const ap = [1.35, tankTop + 0.25, -0.9], aug = Ly.get('auger', ap, 'body');
  addCylinder(aug.solid, 0.34, 0.34, 0.5, 12, ap[0], ap[1], ap[2], 0, 0, 0, C.metal);
  addStrut(aug.solid, [ap[0], ap[1] + 0.2, ap[2]], [ap[0], ap[1] + 0.52, ap[2] - 4.9], 0.3, 0.27, C.paint, 10);
  for (let i = 0; i < 4; i++) addCylinder(aug.solid, 0.33, 0.33, 0.07, 10, ap[0], ap[1] + 0.26 + i * 0.08, ap[2] - 1.1 - i * 1.2, Math.PI / 2 - 0.06, 0, 0, C.metal);
  addHazard(aug.solid, 0.9, 0.22, C.hazard, C.dark, mat(ap[0], ap[1] + 0.78, ap[2] - 4.6, 0, -Math.PI / 2), 0.04);
  const spout = Ly.get('auger_spout', [ap[0], ap[1] + 0.52, ap[2] - 5.0], 'auger');
  spout.solid.push({ g: new THREE.CylinderGeometry(0.33, 0.4, 0.7, 10).rotateX(0.5).translate(ap[0], ap[1] + 0.3, ap[2] - 5.25), c: C.dark });
  decal(aug.solid, 'GRAIN', 0.22, ap[0] + 0.33, ap[1] + 0.36, ap[2] - 2.6, Math.PI / 2, C.decal);

  /* header on a lifting bone: feeder throat, cutter bar / row units / drum, dividers and support rams */
  const hp = [0, deck - 0.55, 4.5], head = Ly.get('header', hp, 'body');
  addExtrusion(body.solid, [[3.5, deck + 0.9], [4.35, deck + 0.3], [4.35, deck - 0.95], [3.5, deck - 0.6]], 2.4, C.paint2, [0, 0, 0], -Math.PI / 2, 0.03);
  for (const s of [-1, 1]) addRam(Ly, body, head, `header_ram${s}`, [s * 1.25, deck + 0.55, 3.1], [s * 0.95, deck - 0.2, 4.45], 0.11, C.metal, C.hydraulic);
  put(head, box(HW, 0.95, 0.75, 0, deck - 0.5, 5.2), C.paint);
  put(head, box(HW + 0.1, 0.22, 0.3, 0, deck - 0.02, 5.15), C.paint2);
  put(head, box(2.3, 1.0, 0.5, 0, deck - 0.5, 4.75), C.paint2);
  for (const s of [-1, 1]) {
    head.solid.push({ g: new THREE.ConeGeometry(0.26, 1.5, 7).rotateX(Math.PI / 2).translate(s * hh, deck - 0.3, 6.15), c: C.decal });
    addStrut(head.solid, [s * (hh - 0.1), deck - 0.1, 5.2], [s * (hh - 0.05), deck + 0.45, 5.6], 0.06, 0.05, C.metal, 5);
    addHazard(head.solid, 0.7, 0.22, C.hazard, C.dark, mat(s * (hh - 0.45), deck + 0.12, 5.02, 0, 0), 0.04);
  }
  if (p.headerType === 'Grain') {
    put(head, box(HW, 0.1, 0.9, 0, deck - 0.95, 5.85), C.metal);
    for (let x = -hh + 0.14; x <= hh - 0.1; x += 0.28) head.solid.push({ g: new THREE.ConeGeometry(0.11, 0.42, 4).rotateX(-Math.PI / 2).translate(x, deck - 0.95, 6.42), c: C.metal });
    addCylinder(head.solid, 0.18, 0.18, HW - 0.3, 10, 0, deck - 0.18, 5.6, 0, 0, Math.PI / 2, C.metal);
    const reel = Ly.get('reel', [0, deck + 0.12, 6.0], 'header');
    addCylinder(reel.solid, 0.14, 0.14, HW - 0.5, 8, 0, deck + 0.12, 6.0, 0, 0, Math.PI / 2, C.metal);
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * TAU, by = deck + 0.12 + Math.sin(a) * 0.62, bz = 6.0 + Math.cos(a) * 0.62;
      put(reel, box(HW - 0.6, 0.1, 0.14, 0, by, bz), C.metal);
      for (let x = -hh + 0.5; x <= hh - 0.5; x += 0.42) addWire(reel.solid, [x, by, bz], [x, by - 0.26 * Math.cos(a), bz + 0.26 * Math.sin(a)], C.decal, 0.018, 4);
      for (const s of [-1, 1]) addWire(reel.solid, [s * (hh - 0.28), deck + 0.12, 6.0], [s * (hh - 0.28), by, bz], C.metal, 0.03, 4);
    }
    for (const s of [-1, 1]) addStrut(head.solid, [s * (hh - 0.3), deck + 0.4, 5.1], [s * (hh - 0.28), deck + 0.14, 5.95], 0.07, 0.06, C.paint2, 6);
  } else if (p.headerType === 'Maize') {
    const rows = Math.max(3, Math.round(HW / 0.9));
    for (let i = 0; i < rows; i++) {
      const x = -hh + 0.45 + i * ((HW - 0.9) / (rows - 1));
      head.solid.push({ g: new THREE.ConeGeometry(0.3, 1.9, 6, 1, true).rotateX(-Math.PI / 2).translate(x, deck - 0.55, 6.25), c: C.decal });
      put(head, box(0.16, 0.12, 1.5, x, deck - 0.92, 6.0), C.metal);
      if (i < rows - 1) addWire(head.solid, [x + 0.22, deck - 0.3, 6.6], [x + 0.22, deck - 0.2, 5.4], C.dark, 0.03, 4);
    }
    addCylinder(head.solid, 0.2, 0.2, HW - 0.3, 10, 0, deck - 0.2, 5.5, 0, 0, Math.PI / 2, C.metal);
  } else {
    addCylinder(head.solid, 0.62, 0.62, HW - 0.4, 14, 0, deck - 0.75, 5.95, 0, 0, Math.PI / 2, C.dark);
    for (let b = 0; b < 10; b++) {
      const a = (b / 10) * TAU;
      for (let x = -hh + 0.5; x <= hh - 0.5; x += 0.55) head.solid.push({ g: new THREE.ConeGeometry(0.07, 0.3, 4).rotateX(Math.PI / 2 + a).translate(x, deck - 0.75 + Math.sin(a) * 0.72, 5.95 + Math.cos(a) * 0.72), c: C.metal });
    }
    addExtrusion(head.solid, [[5.1, deck - 0.1], [5.6, deck + 0.9], [4.6, deck + 1.0], [4.4, deck - 0.1]], 1.3, C.paint2, [0, 0, 0], -Math.PI / 2, 0.03);
  }
  decal(head.solid, `${HW.toFixed(1)}M`, 0.3, hh - 1.2, deck - 0.35, 5.59, 0, C.decal);
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Walking harvester',
  zones: {
    paint: '#3f7d34', paint2: '#2d5a26', metal: '#8a8780', dark: '#2b2824', rubber: '#211f1d', hydraulic: '#c8972c', grain: '#d9b45c', hazard: '#e3a21c', decal: '#f2efe4',
    glass: '#7fa3a0', glow: '#ffd79a', lamp: '#fff0cf',
  },
  colorways: {
    'Neon Syndicate': { paint: '#14161f', paint2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', grain: '#ffd84a', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { paint: '#e8eef2', paint2: '#c3ced7', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#2f6fd6', grain: '#f0dca8', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { paint: '#9c4a1a', paint2: '#6e3a18', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#c9a227', grain: '#c9a96a', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { paint: '#1f5133', paint2: '#143822', metal: '#b38f40', dark: '#1a1512', rubber: '#141210', hydraulic: '#d9ac3c', grain: '#e4c879', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { paint: 'Paint', paint2: 'Second paint' },
  settings: {
    customText: stencil('HARVEST-4', 'on its tank'),
    headerType: { type: 'choice', default: 'Grain', label: 'Harvests', affects: 'geometry', options: ['Grain', 'Maize', 'Fodder'], describe: 'A reel and a long knife for grain, snouts that part the rows for maize, or a drum that chops fodder.' },
    headerWidth: { type: 'range', default: 9, min: 5, max: 12, step: 0.5, label: 'Header', affects: 'geometry', describe: 'How wide a strip it cuts.', unit: 'm' },
    tankFill: { type: 'range', default: 0.55, min: 0, max: 1, step: 0.05, label: 'Grain in its tank', affects: 'geometry', describe: 'How full its tank is, as its windows show.' },
    legSpan: { type: 'range', default: 1, min: 0.8, max: 1.3, step: 0.05, label: 'Stance', affects: 'geometry', describe: 'How wide apart it sets its feet: wider stands firmer on a slope.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 2.1, lift: 0.4, reach: 4.1, sink: 0.07 }),
    header: { axis: 'x', range: [-18, 0], describe: 'Its header lifts out of the crop.' },
    reel: { axis: 'x', range: [0, 360], driver: 'roll', gain: 70, describe: 'The reel turns as it goes, and lays the stalks over the knife.' },
    auger: { axis: 'y', range: [-100, 0], describe: 'The auger that unloads its tank swings out.' },
    spout: { axis: 'x', range: [0, 35], nodes: ['auger_spout'], describe: 'The spout of the auger tips down.' },
    spreaders: { axis: 'y', range: [0, 360], driver: 'roll', gain: 260, nodes: ['spreader_l', 'spreader_r'], ratio: { spreader_r: -1 }, describe: 'Two discs at its back spread the chaff.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.3, describe: 'The beacon on its roof turns.' },
    cab_door: { axis: 'y', range: [0, 95], describe: 'The door of its cab opens.' },
  },
  lacks: (p) => (p.headerType === 'Grain' ? [] : ['reel']),
  build,
});
