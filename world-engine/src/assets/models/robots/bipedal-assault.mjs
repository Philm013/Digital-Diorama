/*
 * A robot of 12 m that someone steers from a cockpit in its chest. It has a hand on its left arm and a gun on its right.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { ON_TWO, SERVICE, TAU, addCylinder, addExtrusion, addEye, addGear, addGlazing, addHardpoint, addHazard,
  addHose, addLadder, addPiston, addRail, addRam, addStrut, addWire, box, decal, ik2, mat, mix, put, stencil,
  walks, robot } from './kit.mjs';

function build(p, C, Ly) {
  const body = Ly.get('body');
  const A = p.armorThickness;
  const ST = p.stance === 'Crouching' ? { hip: 4.3, fz: 0.5, sx: 2.4, lean: 0.14 } : { hip: 5.6, fz: 0.2, sx: 2, lean: 0 };
  const hipY = ST.hip, TY = hipY + 1.0;
  const ways = [{ s: -1, k: 'l' }, { s: 1, k: 'r' }];

  /* pelvis + waist ring */
  put(body, box(3.8, 1.0, 2.4, 0, hipY + 0.2, 0), C.armor);
  put(body, box(2.4, 0.5, 3.0, 0, hipY - 0.1, 0), C.plate);
  addCylinder(body.solid, 1.4, 1.5, 1.2, 14, 0, hipY + 0.5, 0, 0, 0, 0, C.dark);
  addGear(body.solid, [0, hipY + 0.5, 1.45], 0.5, 0.12, 8, C.hydraulic, 'y');

  /* digitigrade legs: hip -> knee (forward) -> hock (back) -> clawed foot */
  for (const { s, k } of ways) {
    const H = [s * 1.95, hipY, 0], F = [s * ST.sx, 0.75, ST.fz];
    const Hk = [F[0], F[1] + 1.3, F[2] - 0.8], K = ik2(H, Hk, 2.7, 2.9, [0, 0, 1]);
    const leg = Ly.get('leg_' + k, H, 'body'), shin = Ly.get('knee_' + k, K, 'leg_' + k), foot = Ly.get('foot_' + k, Hk, 'knee_' + k);
    // thigh + hip joint
    addStrut(leg.solid, H, K, 0.6 * A, 0.5 * A, C.armor, 7);
    addStrut(leg.solid, mix(H, K, 0.1, [0, 0.15, 0.3]), mix(H, K, 0.85, [0, 0.1, 0.4]), 0.5 * A, 0.4 * A, C.plate, 6);
    addCylinder(leg.solid, 0.85, 0.85, 1.4, 14, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.steel);
    addGear(leg.solid, [H[0] + s * 0.78, H[1], H[2]], 0.82, 0.12, 12, C.hydraulic, 'x');
    addGear(leg.solid, [H[0] + s * 0.78, H[1] + 0.6, H[2] - 0.95], 0.5, 0.12, 8, C.steel, 'x');
    addRam(Ly, leg, shin, `ram_${k}`, mix(H, K, 0.2, [s * 0.35, 0.2, -0.7]), mix(K, Hk, 0.35, [s * 0.35, 0, -0.55]), 0.15, C.steel, C.hydraulic);
    addHose(leg.solid, [mix(H, K, 0, [s * 0.55, 0.4, -0.9]), mix(H, K, 0.5, [s * 0.65, 0, -0.35]), mix(K, Hk, 0, [s * 0.5, 0, -0.35])], C.dark, 0.07);
    // knee: joint + guard + gear
    addCylinder(leg.solid, 0.62, 0.62, 1.3, 12, K[0], K[1], K[2], 0, 0, Math.PI / 2, C.steel);
    addExtrusion(leg.solid, [[-0.3, -0.7], [1.0, -0.5], [1.4, 0], [0.95, 0.85], [-0.3, 0.6]], 0.8 + 0.25 * A, C.plate, K, -Math.PI / 2, 0.04);
    addGear(shin.solid, [K[0] + s * 0.68, K[1], K[2]], 0.5, 0.1, 10, C.hydraulic, 'x');
    // shin, hock, metatarsus
    addStrut(shin.solid, K, Hk, 0.5 * A, 0.36 * A, C.armor, 6);
    addStrut(shin.solid, mix(K, Hk, 0.12, [0, 0, 0.32]), mix(K, Hk, 0.9, [0, 0, 0.2]), 0.38 * A, 0.3 * A, C.plate, 5);
    addCylinder(shin.solid, 0.5, 0.5, 1.1, 12, Hk[0], Hk[1], Hk[2], 0, 0, Math.PI / 2, C.steel);
    addStrut(foot.solid, Hk, F, 0.34, 0.4, C.steel, 6);
    addPiston(foot.solid, mix(Hk, F, 0.1, [s * 0.35, 0.1, -0.45]), mix(Hk, F, 0.95, [s * 0.35, 0.15, -0.5]), 0.1, C.steel, C.hydraulic);
    // foot: wedge sole, 3 toe claws, heel claw, hazard strip
    addExtrusion(foot.solid, [[-1.0, -0.75], [1.9, -0.75], [2.2, -0.5], [1.4, 0.1], [-0.8, 0.15], [-1.2, -0.3]], 1.5 + 0.3 * A, C.armor, F, -Math.PI / 2, 0.04);
    for (const j of [-1, 0, 1]) foot.solid.push({ g: new THREE.ConeGeometry(0.2, 1.0, 5).rotateX(Math.PI / 2 + 0.3).translate(F[0] + j * 0.55, F[1] - 0.6, F[2] + 2.45), c: C.steel });
    foot.solid.push({ g: new THREE.ConeGeometry(0.22, 0.9, 5).rotateX(-Math.PI / 2).translate(F[0], F[1] - 0.55, F[2] - 1.5), c: C.steel });
    addHazard(foot.solid, 1.2, 0.5, C.hazard, C.dark, mat(F[0], F[1] + 0.17, F[2] + 0.7, 0, -Math.PI / 2));
  }

  /* torso: barrel chest with sloped glacis */
  const tw = 3.6 + 0.9 * A;
  const TOR = Ly.get('torso', [0, TY, 0], 'body', [ST.lean, 0, 0]);
  const frontCut = 2.1 - 0.5 * (1.3 / 1.4), rearCut = -2.1 + 0.5 * (1 / 1.6);
  addExtrusion(TOR.solid, [[-1.9, 0], [1.4, 0.1], [2.1, 1.3], [frontCut, 2.6], [rearCut, 2.6], [-2.1, 1.6]], tw, C.armor, [0, TY, 0], -Math.PI / 2, 0.03);
  const upperProfile = [[rearCut, 2.6], [frontCut, 2.6], [1.6, 2.7], [0.6, 3.3], [-1.6, 3.2]];
  const cheekWidth = (tw - 1.86) / 2;
  for (const s of [-1, 1]) addExtrusion(TOR.solid, upperProfile, cheekWidth, C.armor, [s * (0.93 + cheekWidth / 2), TY, 0], -Math.PI / 2, 0.02);
  addExtrusion(TOR.solid, [[rearCut, 2.6], [-0.46, 2.6], [-0.46, 3.24], [-1.6, 3.2]], 1.86, C.armor, [0, TY, 0], -Math.PI / 2);
  addExtrusion(TOR.solid, [[1.45, 0.45], [2.15, 1.2], [2.0, 1.55], [1.5, 1.3]], tw * 0.6, C.plate, [0, TY, 0], -Math.PI / 2, 0.03);
  put(TOR, box(tw * 0.85, 0.14, 0.12, 0, TY + 1.62, 1.82), C.accent);
  for (let j = 0; j < 4; j++) TOR.glow.push({ g: box(tw * 0.45, 0.05, 0.05, 0, TY + 0.55 + j * 0.2, 2.0 - j * 0.035), c: C.lamp });
  addEye(TOR, [-0.8, TY + 1.95, 1.97], 0.2, C, 0); addEye(TOR, [0.8, TY + 1.95, 1.97], 0.2, C, 0); addEye(TOR, [0, TY + 2.4, 1.78], 0.3, C, 0);
  if (A > 1.25) for (const s of [-1, 1]) put(TOR, box(0.3, 1.8, 3.4, s * (tw / 2 + 0.2), TY + 1.4, -0.3), C.plate);

  /* Cockpit tub, seat and controls occupy the void between the two armor cheeks. */
  const HG = [0, TY + 2.68, -0.4], CP = [[0, 0], [0.08, 1.35], [1, 1.7], [2.2, 0.35], [2.2, 0]], hx = 0.85;
  const can = Ly.get('canopy', HG, 'torso');
  addGlazing(can.glass, CP, hx * 2, C.glass, HG);
  CP.forEach((a, n) => {
    const b = CP[(n + 1) % CP.length];
    for (const x of [-hx, hx]) addWire(can.solid, [x, HG[1] + a[1], HG[2] + a[0]], [x, HG[1] + b[1], HG[2] + b[0]], C.steel, 0.05, 5);
    addWire(can.solid, [-hx, HG[1] + a[1], HG[2] + a[0]], [hx, HG[1] + a[1], HG[2] + a[0]], C.steel, 0.045, 5);
  });
  put(TOR, box(1.82, 0.12, 2.2, 0, TY + 2.62, 0.7), C.dark);
  put(TOR, box(0.34, 0.20, 0.42, 0, TY + 2.78, 0.25), C.steel);
  put(TOR, box(0.65, 0.20, 0.63, 0, TY + 2.98, 0.25), C.dark);
  put(TOR, box(0.65, 0.72, 0.12, 0, TY + 3.28, -0.01), C.dark);
  TOR.solid.push({ g: new THREE.CapsuleGeometry(0.18, 0.24, 3, 8).translate(0, TY + 3.34, 0.3), c: C.decal });
  TOR.solid.push({ g: new THREE.SphereGeometry(0.16, 10, 6).translate(0, TY + 3.79, 0.35), c: C.hazard });
  for (const s of [-1, 1]) {
    addWire(TOR.solid, [s * 0.11, TY + 3.08, 0.32], [s * 0.18, TY + 2.81, 0.81], C.dark, 0.065, 6);
    addWire(TOR.solid, [s * 0.21, TY + 3.47, 0.3], [s * 0.29, TY + 3.22, 0.85], C.decal, 0.05, 6);
    addCylinder(can.solid, 0.09, 0.09, 0.30, 8, s * 0.55, HG[1], HG[2], 0, 0, Math.PI / 2, C.steel);
    addWire(TOR.solid, [s * 0.18, TY + 3.57, 0.33], [s * 0.08, TY + 3.12, 0.49], C.dark, 0.025, 4);
  }
  put(TOR, box(0.45, 0.33, 0.20, 0, TY + 2.845, 1.05), C.steel);
  put(TOR, box(0.75, 0.25, 0.22, 0, TY + 3.13, 1.05), C.dark);
  TOR.glow.push({ g: box(0.5, 0.11, 0.02, 0, TY + 3.15, 0.93), c: C.glow });

  /* shoulders + arms */
  const xs = tw / 2 + 0.75;
  for (const { s, k } of ways) {
    const Sh = [s * xs, TY + 2.3, 0.1], E = [s * (xs + 0.15), TY + 0.9, 1.4], W = [s * (xs + 0.1), TY + 0.55, 3.6];
    const arm = Ly.get('arm_' + k, Sh, 'torso');
    addCylinder(TOR.solid, 1.0, 1.0, 1.5, 14, Sh[0], Sh[1], Sh[2], 0, 0, Math.PI / 2, C.plate);
    addGear(TOR.solid, [s * (xs + 0.82), Sh[1], Sh[2]], 0.86, 0.12, 14, C.steel, 'x');
    addHardpoint(TOR.solid, [s * (xs + 0.95), Sh[1], Sh[2]], 0.45, C.dark, C.steel, 'x');
    addStrut(arm.solid, Sh, E, 0.55 * A, 0.45 * A, C.armor, 7);
    arm.solid.push({ g: new THREE.SphereGeometry(0.58, 9, 6).translate(E[0], E[1], E[2]), c: C.steel });
    addGear(arm.solid, [E[0] + s * 0.55, E[1], E[2]], 0.5, 0.1, 10, C.hydraulic, 'x');
    addStrut(arm.solid, E, W, 0.6 * A, 0.42 * A, C.armor, 7);
    addStrut(arm.solid, mix(E, W, 0.12, [0, 0.5, 0]), mix(E, W, 0.9, [0, 0.4, 0]), 0.35 * A, 0.28 * A, C.plate, 5);
    addRam(Ly, TOR, arm, `arm_ram_${k}`, [Sh[0], Sh[1] + 0.75, Sh[2] - 0.25], mix(E, W, 0.3, [0, 0.62, 0]), 0.14, C.steel, C.hydraulic);
    addHose(arm.solid, [mix(Sh, E, 0.05, [-s * 0.3, 0.2, -0.6]), mix(Sh, E, 0.55, [s * 0.65, 0.1, -0.35]), mix(E, W, 0.5, [s * 0.5, -0.2, 0.1]), mix(E, W, 0.95, [s * 0.1, -0.1, 0.2])], C.dark, 0.07);
    addHardpoint(arm.solid, W, 0.5, C.dark, C.steel, 'z');
    if (k === 'l') {
      // manipulator claw: palm, two articulated fingers (bones), static thumb
      put(arm, box(1.0, 0.95, 0.9, W[0], W[1], W[2] + 0.6), C.dark);
      addCylinder(arm.solid, 0.33, 0.33, 1.3, 8, W[0], W[1], W[2] + 0.62, 0, 0, Math.PI / 2, C.steel);
      for (const [nm, sg] of [['claw_a', 1], ['claw_b', -1]]) {
        const f = Ly.get(nm, [W[0] + sg * 0.4, W[1], W[2] + 1.1], 'arm_l');
        const b0 = [W[0] + sg * 0.4, W[1], W[2] + 1.1], b1 = [W[0] + sg * 0.5, W[1] - 0.1, W[2] + 2.3], b2 = [W[0] + sg * 0.12, W[1] - 0.3, W[2] + 3.3];
        f.solid.push({ g: new THREE.SphereGeometry(0.32, 8, 6).translate(b0[0], b0[1], b0[2]), c: C.steel });
        addStrut(f.solid, b0, b1, 0.26, 0.2, C.armor, 5); addStrut(f.solid, b1, b2, 0.2, 0.04, C.steel, 5);
        addPiston(f.solid, mix(b0, b1, 0, [-sg * 0.1, 0.35, 0]), mix(b0, b1, 0.9, [0, 0.25, 0]), 0.06, C.steel, C.hydraulic);
      }
      addStrut(arm.solid, [W[0], W[1] + 0.4, W[2] + 0.7], [W[0] + s * 0.4, W[1] + 0.2, W[2] + 1.9], 0.2, 0.05, C.steel, 5);
    } else {
      // right arm weapon hardpoint
      const PZ = W[2] + 1.7, bw = Ly.get('cannon_barrels', [W[0], W[1], PZ], 'arm_r');
      addCylinder(arm.solid, 0.72, 0.78, 1.7, 14, W[0], W[1], W[2] + 0.85, Math.PI / 2, 0, 0, C.armor);
      put(arm, box(0.9, 0.6, 1.1, W[0], W[1] + 0.85, W[2] + 0.9), C.dark);
      addCylinder(arm.solid, 0.56, 0.56, 0.35, 12, W[0], W[1], PZ - 0.1, Math.PI / 2, 0, 0, C.accent);
      if (p.weaponLoadout === 'Rotary gun') {
        addStrut(bw.solid, [W[0], W[1], PZ], [W[0], W[1], PZ + 3.4], 0.2, 0.2, C.dark, 8);
        for (let j = 0; j < 6; j++) {
          const a = (j / 6) * TAU, bx = W[0] + Math.cos(a) * 0.38, by = W[1] + Math.sin(a) * 0.38;
          addStrut(bw.solid, [bx, by, PZ], [bx, by, PZ + 2.2], 0.1, 0.1, C.steel, 6);
          bw.solid.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8, 1, true).rotateX(Math.PI / 2).translate(bx, by, PZ + 2.8), c: C.heat });
          bw.solid.push({ g: new THREE.TorusGeometry(0.092, 0.014, 4, 8).translate(bx, by, PZ + 3.4), c: C.steel });
          bw.solid.push({ g: new THREE.CircleGeometry(0.088, 8).translate(bx, by, PZ + 3.05), c: C.dark });
        }
        for (const dz of [0.3, 1.6, 3.18]) bw.solid.push({ g: new THREE.TorusGeometry(0.5, 0.065, 5, 16).translate(W[0], W[1], PZ + dz), c: dz > 3 ? C.heat : C.dark });
        addHose(arm.solid, [[W[0] + s * 0.3, TY + 2.6, -0.5], [W[0] + s * 0.7, TY + 2.0, 0.9], [W[0] + s * 0.5, TY + 1.2, W[2] - 0.2], [W[0] + s * 0.2, W[1] + 0.7, W[2] + 0.4]], C.hydraulic, 0.09);
      } else if (p.weaponLoadout === 'Ray gun') {
        addStrut(bw.solid, [W[0], W[1], PZ], [W[0], W[1], PZ + 3.7], 0.32, 0.26, C.dark, 10);
        for (let j = 0; j < 6; j++) {
          addCylinder(bw.solid, 0.56, 0.56, 0.16, 12, W[0], W[1], PZ + 0.45 + j * 0.55, Math.PI / 2, 0, 0, j > 3 ? C.heat : C.accent);
          bw.glow.push({ g: new THREE.TorusGeometry(0.47, 0.04, 4, 14).translate(W[0], W[1], PZ + 0.45 + j * 0.55 + 0.09), c: C.glow });
        }
        bw.glow.push({ g: new THREE.SphereGeometry(0.27, 8, 6).translate(W[0], W[1], PZ + 3.75), c: C.glow });
        addHose(arm.solid, [[W[0] + s * 0.3, TY + 2.6, -0.5], [W[0] + s * 0.7, TY + 2.0, 0.9], [W[0] + s * 0.2, W[1] + 0.7, W[2] + 0.4]], C.hydraulic, 0.1);
      } else {
        for (let j = 0; j < 6; j++) {
          const a = (j / 6) * TAU, bx = W[0] + Math.cos(a) * 0.62, by = W[1] + Math.sin(a) * 0.62;
          addStrut(bw.solid, [bx, by, PZ], [bx, by, PZ + 2.3], 0.3, 0.3, C.dark, 8);
          bw.solid.push({ g: new THREE.ConeGeometry(0.26, 0.6, 8).rotateX(Math.PI / 2).translate(bx, by, PZ + 2.55), c: C.hazard });
        }
        for (const dz of [0.2, 1.2, 2.2]) addCylinder(bw.solid, 1.02, 1.02, 0.12, 12, W[0], W[1], PZ + dz, Math.PI / 2, 0, 0, C.steel);
        addStrut(bw.solid, [W[0], W[1], PZ], [W[0], W[1], PZ + 2.3], 0.22, 0.22, C.steel, 6);
      }
    }
  }

  /* left shoulder missile pod: 6 missiles + hinged bay door */
  {
    const px = -xs, y0 = TY + 3.35;
    put(TOR, box(1.6, 0.1, 2.3, px, y0, -0.05), C.dark);
    put(TOR, box(1.6, 1.35, 0.14, px, y0 + 0.675, -1.2), C.plate); put(TOR, box(1.6, 1.35, 0.14, px, y0 + 0.675, 1.1), C.plate);
    put(TOR, box(0.14, 1.35, 2.3, px - 0.8, y0 + 0.675, -0.05), C.plate); put(TOR, box(0.14, 1.35, 2.3, px + 0.8, y0 + 0.675, -0.05), C.plate);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
      const mx = px + (b - 0.5) * 0.6, mz = -0.65 + a * 0.65;
      addCylinder(TOR.solid, 0.17, 0.17, 0.8, 8, mx, y0 + 0.5, mz, 0, 0, 0, C.steel);
      TOR.solid.push({ g: new THREE.ConeGeometry(0.17, 0.35, 8).translate(mx, y0 + 1.07, mz), c: C.hazard });
    }
    const doors = Ly.get('missile_doors', [px, y0 + 1.36, -1.2], 'torso');
    put(doors, box(1.7, 0.1, 2.5, px, y0 + 1.41, 0.05), C.armor);
    addHazard(doors.solid, 1.1, 0.5, C.hazard, C.dark, mat(px, y0 + 1.48, 0.05, 0, -Math.PI / 2));
    for (const dx of [-0.5, 0.5]) addCylinder(doors.solid, 0.10, 0.10, 0.28, 8, px + dx, y0 + 1.36, -1.2, 0, 0, Math.PI / 2, C.steel);
  }

  /* backpack: reactor housing, exhaust stacks, heat vents, ladder, rail, antenna */
  put(TOR, box(3.4, 2.8, 1.4, 0, TY + 1.6, -2.8), C.plate);
  put(TOR, box(2.6, 2.2, 0.3, 0, TY + 1.6, -3.6), C.dark);
  for (let j = 0; j < 3; j++) TOR.glow.push({ g: box(1.9, 0.07, 0.05, 0, TY + 0.9 + j * 0.45, -3.78), c: C.lamp });
  for (const s of [-1, 1]) {
    addCylinder(TOR.solid, 0.3, 0.34, 1.7, 8, s * 1.35, TY + 3.6, -3.0, 0, 0, 0, C.dark);
    addCylinder(TOR.solid, 0.36, 0.34, 0.5, 8, s * 1.35, TY + 4.55, -3.0, 0, 0, 0, C.heat);
    TOR.glow.push({ g: new THREE.CylinderGeometry(0.22, 0.22, 0.05, 8).translate(s * 1.35, TY + 4.82, -3.0), c: C.lamp });
  }
  addLadder(TOR.solid, 0.9, TY - 0.6, TY + 3.0, -3.88, 0.55, C.steel);
  addRail(TOR.solid, [-0.8, TY + 3.0, -3.45], [0.8, TY + 3.0, -3.45], 0.5, C.hazard);
  addRail(TOR.solid, [-1.2, TY + 3.23, -0.9], [1.2, TY + 3.23, -0.9], 0.5, C.hazard);
  addWire(TOR.solid, [0.3, TY + 3.2, -3.0], [0.7, TY + 6.2, -3.3], C.dark, 0.035, 5);
  TOR.glow.push({ g: new THREE.SphereGeometry(0.12, 6, 5).translate(0.7, TY + 6.25, -3.3), c: C.lamp });
  const stencilX = tw / 2 + (A > 1.25 ? 0.39 : 0.09);
  decal(TOR.solid, p.customText, 0.7, stencilX, TY + 1.0, -0.4, Math.PI / 2, C.decal);
  decal(TOR.solid, p.customText, 0.7, -stencilX, TY + 1.0, -0.4, -Math.PI / 2, C.decal);
  decal(TOR.solid, 'DANGER: INTAKE', 0.28, 0, TY + 0.3, -3.76, Math.PI, C.hazard);
  addHazard(TOR.solid, 2.2, 0.35, C.hazard, C.dark, mat(0, TY + 2.7, -3.52, Math.PI));

  const service = Ly.get('service_panels', [0, TY, 0], 'torso');
  if (p.serviceDetails) {
    for (const x of [-1.1, 1.1]) for (const y of [TY + 0.65, TY + 2.45]) {
      addCylinder(service.solid, 0.075, 0.075, 0.07, 6, x, y, -3.79, Math.PI / 2, 0, 0, C.steel);
    }
    for (let j = 0; j < 6; j++) put(service, box(1.9, 0.055, 0.14, 0, TY + 0.78 + j * 0.26, -3.83), C.plate);
    for (const [x, dy] of [[-1.1, 0.9], [0.3, 1.8], [1.5, 2.8]]) {
      put(service, box(0.52, 0.52, 0.34, x, TY + dy, -3.65), C.plate);
      addCylinder(service.solid, 0.22, 0.22, 0.16, 10, x, TY + dy, -3.85, Math.PI / 2, 0, 0, C.dark);
      service.solid.push({ g: new THREE.TorusGeometry(0.22, 0.035, 5, 12).translate(x, TY + dy, -3.94), c: C.steel });
    }
    for (const s of [-1, 1]) {
      const face = s * (tw / 2 + (A > 1.25 ? 0.38 : 0.07));
      put(service, box(0.065, 0.62, 1.35, face, TY + 2.13, -0.65), C.dark);
      for (let j = 0; j < 5; j++) put(service, box(0.09, 0.06, 1.20, face + s * 0.04, TY + 1.9 + j * 0.11, -0.65), C.plate);
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Giant robot',
  zones: {
    armor: '#b8a072', plate: '#8d7850', accent: '#6a5638', steel: '#8a8780', dark: '#2b2824', hydraulic: '#6a4f2e', heat: '#4a5a7c', hazard: '#e3a21c', decal: '#efe6cf',
    glass: '#7fa3a0', glow: '#ff9a2e', lamp: '#ff8a00',
  },
  colorways: {
    'Neon Syndicate': { armor: '#101118', plate: '#1d2030', accent: '#ff1fb4', steel: '#3a4156', dark: '#08090d', hydraulic: '#12d6ff', heat: '#7a3cff', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { armor: '#eef2f6', plate: '#d3dce4', accent: '#2f6fd6', steel: '#98a4ae', dark: '#39424b', hydraulic: '#7d8a95', heat: '#6f86b8', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { armor: '#8a3f22', plate: '#5f6340', accent: '#a3a39a', steel: '#5a544b', dark: '#1c1814', hydraulic: '#2d2320', heat: '#3b4258', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { armor: '#8e0f1e', plate: '#6b0a16', accent: '#d9ac3c', steel: '#b38f40', dark: '#1d1315', hydraulic: '#c99a3b', heat: '#6a5a9a', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { armor: 'Armour', plate: 'Plates', accent: 'Accents' },
  settings: {
    customText: stencil('A-07', 'on its sides'),
    armorThickness: { type: 'range', default: 1, min: 0.6, max: 1.6, step: 0.1, label: 'Armour', affects: 'geometry', describe: 'From lean (0.6) to bulky (1.6).' },
    weaponLoadout: { type: 'choice', default: 'Rotary gun', label: 'Right arm', affects: 'geometry', options: ['Rotary gun', 'Ray gun', 'Rockets'], describe: 'What its right arm carries.' },
    stance: { type: 'choice', default: 'Upright', label: 'Stands', affects: 'geometry', options: ['Upright', 'Crouching'], describe: 'Upright, or low with bent knees.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: ON_TWO, step: 2.6, lift: 0.7, reach: 2, sink: 0.12, sway: 0.35 }),
    torso: { axis: 'y', range: [-25, 25], describe: 'Its body turns at the hips.' },
    canopy: { axis: 'x', range: [-65, 0], describe: 'The canopy of its cockpit opens.' },
    arm_l: { axis: 'x', range: [-40, 0], label: 'Left arm', describe: 'Its left arm goes up.' },
    arm_r: { axis: 'x', range: [-40, 0], label: 'Right arm', describe: 'Its right arm goes up.' },
    hand: { axis: 'y', range: [0, 38], nodes: ['claw_a', 'claw_b'], ratio: { claw_b: -1 }, describe: 'The fingers of its hand open.' },
    barrels: { axis: 'z', range: [0, 360], nodes: ['cannon_barrels'], describe: 'The barrels of its gun turn.' },
    missile_doors: { axis: 'x', range: [-100, 0], label: 'Shoulder hatch', describe: 'The hatch on its left shoulder opens.' },
  },
  build,
});
