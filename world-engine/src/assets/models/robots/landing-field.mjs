/*
 * A field of concrete slabs and steel plates to land on, with a line of lamps, painted hexagons to park in, a lift that brings
 * cargo up from below and, all round, walls that take the blast.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addHazard, addStrut, addWire, box, decal, lettering, mat, put, rng, stencil, robot } from './kit.mjs';

function build(p, C, Ly) {
  const body = Ly.get('body');
  const W = p.width, L = p.length, hw = W / 2, hl = L / 2, gs = p.gridSize, wear = p.wearAndTear, R = rng(1337);
  const PIT = { x: Math.min(32, hw - 12), z: Math.min(24, hl - 14), h: 4 };   // 8 x 8 m cargo-elevator pit

  /* slab with a real pit cut-out (panel decomposition), pit walls and floor */
  const slab = (x0, x1, z0, z1) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) put(body, box(x1 - x0, 1.0, z1 - z0, (x0 + x1) / 2, -0.5, (z0 + z1) / 2), C.concrete); };
  slab(-hw, PIT.x - PIT.h, -hl, hl); slab(PIT.x + PIT.h, hw, -hl, hl);
  slab(PIT.x - PIT.h, PIT.x + PIT.h, -hl, PIT.z - PIT.h); slab(PIT.x - PIT.h, PIT.x + PIT.h, PIT.z + PIT.h, hl);
  for (const s of [-1, 1]) {
    put(body, box(0.3, 5.0, 2 * PIT.h, PIT.x + s * (PIT.h - 0.15), -2.5, PIT.z), C.dark);
    put(body, box(2 * PIT.h, 5.0, 0.3, PIT.x, -2.5, PIT.z + s * (PIT.h - 0.15)), C.dark);
    put(body, box(0.5, 0.1, 2 * PIT.h + 1, PIT.x + s * (PIT.h + 0.25), 0.04, PIT.z), C.steel);
    put(body, box(2 * PIT.h + 1, 0.1, 0.5, PIT.x, 0.04, PIT.z + s * (PIT.h + 0.25)), C.steel);
  }
  put(body, box(2 * PIT.h, 0.2, 2 * PIT.h, PIT.x, -5.1, PIT.z), C.concrete2);
  for (const s of [-1, 1]) for (const t of [-1, 1]) addCylinder(body.solid, 0.1, 0.1, 5.0, 6, PIT.x + s * (PIT.h - 0.5), -2.5, PIT.z + t * (PIT.h - 0.5), 0, 0, 0, C.steel);
  const el = Ly.get('elevator', [PIT.x, -0.25, PIT.z], 'body');
  put(el, box(2 * PIT.h - 0.5, 0.5, 2 * PIT.h - 0.5, PIT.x, -0.25, PIT.z), C.steel);
  for (const [len, wid, x, z, ry] of [[7.4, 0.5, 0, 3.55, 0], [7.4, 0.5, 0, -3.55, 0], [6.4, 0.5, 3.55, 0, Math.PI / 2], [6.4, 0.5, -3.55, 0, Math.PI / 2]]) addHazard(el.solid, len, wid, C.hazard, C.dark, mat(PIT.x + x, 0.03, PIT.z + z, ry, -Math.PI / 2), 0.04);
  put(el, box(1.6, 1.2, 1.6, PIT.x - 1.5, 0.6, PIT.z + 1.0), C.accent); put(el, box(1.2, 0.9, 1.2, PIT.x + 1.4, 0.45, PIT.z - 1.2), C.orange);
  decal(body.solid, 'CARGO LIFT', 0.9, PIT.x, 0.06, PIT.z - PIT.h - 1.4, 0, C.paint, -Math.PI / 2);

  /* expansion joints (split around the pit), bolted steel plates */
  const line = (axis, c) => {
    const spans = axis === 'x' ? (Math.abs(c - PIT.x) < PIT.h + 0.1 ? [[-hl, PIT.z - PIT.h], [PIT.z + PIT.h, hl]] : [[-hl, hl]]) : (Math.abs(c - PIT.z) < PIT.h + 0.1 ? [[-hw, PIT.x - PIT.h], [PIT.x + PIT.h, hw]] : [[-hw, hw]]);
    for (const [a, b] of spans) put(body, axis === 'x' ? box(0.14, 0.03, b - a, c, 0.015, (a + b) / 2) : box(b - a, 0.03, 0.14, (a + b) / 2, 0.015, c), C.dark);
  };
  for (let x = -Math.floor(hw / gs) * gs; x <= hw; x += gs) line('x', x);
  for (let z = -Math.floor(hl / gs) * gs; z <= hl; z += gs) line('z', z);
  const plates = Math.round(6 + 10 * wear);
  for (let i = 0; i < plates; i++) {
    const cx = (Math.floor((R() * 2 - 1) * (hw / gs - 1)) + 0.5) * gs, cz = (Math.floor((R() * 2 - 1) * (hl / gs - 1)) + 0.5) * gs;
    if (Math.abs(cx - PIT.x) < PIT.h + gs / 2 && Math.abs(cz - PIT.z) < PIT.h + gs / 2) continue;
    put(body, box(gs - 0.5, 0.06, gs - 0.5, cx, 0.03, cz), C.steel);
    for (const [bx, bz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) addCylinder(body.solid, 0.14, 0.14, 0.05, 6, cx + bx * (gs / 2 - 0.55), 0.08, cz + bz * (gs / 2 - 0.55), 0, 0, 0, C.dark);
  }

  /* hexagonal blast plating patches */
  for (const [x0, x1, z0, z1] of [[-37, -13, -4, 16], [14, 36, -6, 8]]) {
    if (x0 < -hw + 3 || x1 > hw - 3 || z1 > hl - 3 || z0 < -hl + 3) continue;
    const rc = 1.15, dx = Math.sqrt(3) * rc, dz = 1.5 * rc;
    for (let row = 0, z = z0; z < z1; row++, z += dz) for (let x = x0 + (row % 2 ? dx / 2 : 0); x < x1; x += dx) {
      put(body, new THREE.CylinderGeometry(rc * 0.93, rc * 0.93, 0.07, 6).translate(x, 0.035, z), (row + Math.round(x / dx)) % 5 === 0 ? C.concrete2 : C.steel);
    }
    addHazard(body.solid, x1 - x0, 0.5, C.hazard, C.dark, mat((x0 + x1) / 2, 0.05, z1 + 0.5, 0, -Math.PI / 2), 0.04);
  }

  /* centre-line landing lights (skipping the gantry bay) + edge lights + painted dashes + VTOL pad */
  for (let z = -hl + 8; z <= hl - 8; z += 6) {
    if (z > -31 && z < -9) continue;
    addCylinder(body.solid, 0.34, 0.38, 0.08, 10, 0, 0.04, z, 0, 0, 0, C.dark);
    body.glow.push({ g: new THREE.CylinderGeometry(0.24, 0.24, 0.05, 10).translate(0, 0.09, z), c: C.lamp });
    put(body, box(0.35, 0.02, 2.4, 0, 0.011, z + 3), C.paint);
  }
  for (const s of [-1, 1]) for (let z = -hl + 10; z <= hl - 10; z += 12) {
    if (z > -33 && z < -7) continue;
    addCylinder(body.solid, 0.26, 0.3, 0.07, 8, s * 9, 0.035, z, 0, 0, 0, C.dark);
    body.glow.push({ g: new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8).translate(s * 9, 0.08, z), c: C.glow });
  }
  const padZ = 10;
  body.solid.push({ g: new THREE.RingGeometry(9.2, 10, 48).rotateX(-Math.PI / 2).translate(0, 0.04, padZ), c: C.paint });
  body.solid.push({ g: new THREE.RingGeometry(5.5, 5.8, 40).rotateX(-Math.PI / 2).translate(0, 0.04, padZ), c: C.hazard });
  decal(body.solid, 'H', 7, 0, 0.05, padZ, 0, C.paint, -Math.PI / 2);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; body.glow.push({ g: new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8).translate(Math.sin(a) * 10.7, 0.08, padZ + Math.cos(a) * 10.7), c: C.lamp }); }

  /* hazard-striped loading zones + big painted lettering */
  for (const [cx, cz, w, d] of [[0, -20, 24, 22], [25, -3, 18, 14], [-25, 5, 16, 14]]) {
    if (Math.abs(cx) + w / 2 > hw || Math.abs(cz) + d / 2 > hl) continue;
    for (const s of [-1, 1]) {
      addHazard(body.solid, w, 0.8, C.hazard, C.dark, mat(cx, 0.045, cz + s * d / 2, 0, -Math.PI / 2), 0.04);
      addHazard(body.solid, d, 0.8, C.hazard, C.dark, mat(cx + s * w / 2, 0.045, cz, Math.PI / 2, -Math.PI / 2), 0.04);
    }
  }
  decal(body.solid, p.customText, 6, 0, 0.05, Math.min(hl - 10, 42), 0, C.paint, -Math.PI / 2);
  decal(body.solid, 'CAUTION: MECH TRAFFIC', 1.1, 0, 0.05, Math.min(hl - 4, 48), 0, C.hazard, -Math.PI / 2);

  /* steam vents with plume bones */
  [[-14, -36], [14, -36], [-14, 24], [14, 30], [-42, 30], [-42, -38]].forEach(([vx, vz], i) => {
    if (Math.abs(vx) > hw - 4 || Math.abs(vz) > hl - 4) return;
    for (const s of [-1, 1]) { put(body, box(3.4, 0.14, 0.3, vx, 0.07, vz + s * 1.55), C.dark); put(body, box(0.3, 0.14, 3.4, vx + s * 1.55, 0.07, vz), C.dark); }
    for (let j = 0; j < 5; j++) put(body, box(2.8, 0.08, 0.14, vx, 0.12, vz - 1.1 + j * 0.55), C.steel);
    body.glow.push({ g: box(2.8, 0.02, 2.8, vx, 0.035, vz), c: C.glow });
    const st = Ly.get('steam_' + (i + 1), [vx, 0.2, vz], 'body');
    [[0.8, 0.8, 0.2], [0.65, 2.1, 0.0], [0.55, 3.3, 0.15]].forEach(([r, y, off], k) => st.glass.push({ g: new THREE.IcosahedronGeometry(r, 1).scale(1, 1.3, 1).translate(vx + off * (k % 2 ? 1 : -1), y, vz), c: C.decal }));
  });

  /* wear: cracks, oil / scorch stains, craters with raised rims and rubble */
  const free = (x, z, pad = 0) => !(Math.abs(x - PIT.x) < PIT.h + 2 + pad && Math.abs(z - PIT.z) < PIT.h + 2 + pad) && Math.abs(x) <= hw - 3 && Math.abs(z) <= hl - 3;
  for (let i = 0, n = Math.round(8 + 50 * wear); i < n; i++) {
    const x = (R() * 2 - 1) * (hw - 4), z = (R() * 2 - 1) * (hl - 4), len = 1.5 + R() * 5, a = R() * Math.PI;
    if (free(x, z)) body.solid.push({ g: new THREE.BoxGeometry(0.07 + R() * 0.07, 0.025, len).rotateY(a).translate(x, 0.02, z), c: C.dark });
  }
  for (let i = 0, n = Math.round(4 + 16 * wear); i < n; i++) {
    const x = (R() * 2 - 1) * (hw - 6), z = (R() * 2 - 1) * (hl - 6), r = 0.7 + R() * 2.2;
    if (free(x, z, r)) body.solid.push({ g: new THREE.CylinderGeometry(r, r, 0.02, 10).translate(x, 0.012 + (i % 6) * 0.003, z), c: i % 3 ? C.dark : C.concrete2 });
  }
  for (let i = 0, n = Math.round(wear * 9); i < n; i++) {
    const x = (R() * 2 - 1) * (hw - 8), z = (R() * 2 - 1) * (hl - 8), cr = 1.5 + R() * 2;
    if (!free(x, z, cr + 2) || (Math.abs(x) < 6 && z > -36)) continue;
    const prof = [[0.3 * cr, 0.0], [0.7 * cr, 0.28], [cr, 0.22], [1.25 * cr, 0.0]].map(([r, y]) => new THREE.Vector2(r, y));
    body.solid.push({ g: new THREE.LatheGeometry(prof, 10).translate(x, 0.01, z), c: C.concrete2 });
    body.solid.push({ g: new THREE.CylinderGeometry(0.5 * cr, 0.5 * cr, 0.03, 10).translate(x, 0.025, z), c: C.dark });
    for (let k = 0; k < 5; k++) { const a = R() * TAU, rr = cr * (0.8 + R() * 0.5); body.solid.push({ g: new THREE.IcosahedronGeometry(0.2 + R() * 0.3, 0).translate(x + Math.cos(a) * rr, 0.25, z + Math.sin(a) * rr), c: k % 2 ? C.concrete : C.concrete2 }); }
  }

  /* props: fuel barrels, toolboxes, crates, bollards, cable reels (rejection-sampled into free yards) */
  // The working apron is kept clear so no scene can park a machine on top of scattered props;
  // loose equipment lines the outer margins of the slab instead.
  const blocked = [[-37, 37, -36, 40]];
  const okProp = (x, z) => free(x, z, 2) && Math.abs(x) > 2.5 && !blocked.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  const nProp = Math.round(6 + 34 * p.propDensity);
  for (let i = 0, placed = 0, tries = 0; placed < nProp && tries < nProp * 12; tries++) {
    const x = (R() * 2 - 1) * (hw - 6), z = (R() * 2 - 1) * (hl - 6), kind = Math.floor(R() * 5), a = R() * TAU;
    if (!okProp(x, z)) continue;
    placed++; i++;
    if (kind === 0) {                                               // barrel cluster
      const cnt = 2 + Math.floor(R() * 4), col = [C.orange, C.red, C.steel][Math.floor(R() * 3)];
      for (let b = 0; b < cnt; b++) {
        const bx = x + (b % 2) * 0.75 + R() * 0.1, bz = z + Math.floor(b / 2) * 0.75, lying = R() < 0.18;
        if (lying) { body.solid.push({ g: new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10).rotateZ(Math.PI / 2).rotateY(R() * TAU).translate(bx, 0.3, bz), c: col }); }
        else { addCylinder(body.solid, 0.3, 0.3, 0.9, 10, bx, 0.45, bz, 0, 0, 0, col); for (const dy of [0.2, 0.7]) addCylinder(body.solid, 0.315, 0.315, 0.06, 10, bx, dy, bz, 0, 0, 0, C.dark); addCylinder(body.solid, 0.1, 0.1, 0.04, 6, bx, 0.92, bz, 0, 0, 0, C.hazard); }
      }
    } else if (kind === 1) {                                        // roll-away toolbox
      body.solid.push({ g: new THREE.BoxGeometry(1.4, 1.0, 0.7).rotateY(a).translate(x, 0.6, z), c: C.red });
      for (let d = 0; d < 3; d++) body.solid.push({ g: new THREE.BoxGeometry(1.3, 0.06, 0.04).translate(0, -0.25 + d * 0.3, 0.36).rotateY(a).translate(x, 0.6, z), c: C.dark });
      body.solid.push({ g: new THREE.BoxGeometry(0.9, 0.06, 0.06).translate(0, 0.0, 0.4).rotateY(a).translate(x, 0.88, z), c: C.steel });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.solid.push({ g: new THREE.CylinderGeometry(0.09, 0.09, 0.07, 8).rotateZ(Math.PI / 2).translate(sx * 0.55, 0.09, sz * 0.22).rotateY(a).translate(x, 0, z), c: C.dark });
    } else if (kind === 2) {                                        // supply crates
      body.solid.push({ g: new THREE.BoxGeometry(1.5, 1.1, 1.5).rotateY(a).translate(x, 0.55, z), c: C.accent });
      body.solid.push({ g: new THREE.BoxGeometry(1.0, 0.9, 1.0).rotateY(a + 0.4).translate(x, 1.55, z), c: C.orange });
      addHazard(body.solid, 0.9, 0.3, C.hazard, C.dark, mat(x + Math.sin(a) * 0.77, 0.7, z + Math.cos(a) * 0.77, a));
      for (const sx of [-1, 1]) body.solid.push({ g: new THREE.BoxGeometry(0.09, 1.12, 1.53).translate(sx * 0.49, 0.55, 0).rotateY(a).translate(x, 0, z), c: C.steel });
    } else if (kind === 3) {                                        // bollard line
      for (let b = 0; b < 4; b++) { addCylinder(body.solid, 0.16, 0.2, 0.9, 8, x + b * 1.4, 0.45, z, 0, 0, 0, C.steel); addCylinder(body.solid, 0.17, 0.17, 0.2, 8, x + b * 1.4, 0.8, z, 0, 0, 0, C.hazard); }
    } else {                                                        // cable reel
      addCylinder(body.solid, 0.7, 0.7, 0.12, 12, x, 0.7, z, Math.PI / 2, 0, 0, C.concrete2); addCylinder(body.solid, 0.7, 0.7, 0.12, 12, x, 0.7, z + 0.7, Math.PI / 2, 0, 0, C.concrete2);
      addCylinder(body.solid, 0.4, 0.4, 0.7, 10, x, 0.7, z + 0.35, Math.PI / 2, 0, 0, C.dark); addCylinder(body.solid, 0.1, 0.1, 0.9, 6, x, 0.7, z + 0.35, Math.PI / 2, 0, 0, C.steel);
      for (const dz of [-0.12, 0.82]) {
        for (const sx of [-1, 1]) addWire(body.solid, [x + sx * 0.55, 0.04, z + dz], [x, 0.7, z + dz], C.steel, 0.045, 6);
        addCylinder(body.solid, 0.16, 0.16, 0.16, 10, x, 0.7, z + dz, Math.PI / 2, 0, 0, C.steel);
      }
      for (let j = 0; j < 8; j++) body.solid.push({ g: new THREE.TorusGeometry(0.42, 0.033, 4, 14).translate(x, 0.7, z + 0.07 + j * 0.08), c: C.dark });
    }
  }

  /* blast-shield trench: precast panels, buttresses, hazard bands, caged lamps, flood-light masts (bone, toggle-able) */
  if (p.trenchWalls) {
    const tw = Ly.get('trench_walls', [0, 0, 0], 'body'), WH = 11, TT = 3, hz = hw + 1.5, lz = hl + 1.5;
    const side = (s, axis) => {
      const len = axis === 'z' ? L : W + 2 * TT, n = Math.round(len / 6);
      for (let i = 0; i < n; i++) {
        const c = -len / 2 + (i + 0.5) * (len / n), w = len / n - 0.12;
        const pos = axis === 'z' ? [s * hz, WH / 2 - 0.5, c] : [c, WH / 2 - 0.5, s * lz], dims = axis === 'z' ? [TT, WH + 1, w] : [w, WH + 1, TT];
        put(tw, box(dims[0], dims[1], dims[2], pos[0], pos[1], pos[2]), i % 2 ? C.concrete : C.concrete2);
        const ox = axis === 'z' ? -s * (TT / 2 + 0.2) : 0, oz = axis === 'z' ? 0 : -s * (TT / 2 + 0.2);
        put(tw, box(axis === 'z' ? 0.4 : 0.5, WH - 1, axis === 'z' ? 0.5 : 0.4, pos[0] + ox, 5.0, pos[2] + oz), C.concrete);
        if (i % 2 === 0) {
          const bx = axis === 'z' ? s * (hz + TT / 2 + 1.2) : c, bz = axis === 'z' ? c : s * (lz + TT / 2 + 1.2);
          put(tw, box(axis === 'z' ? 2.4 : 1.4, WH - 3, axis === 'z' ? 1.4 : 2.4, bx, (WH - 3) / 2 - 0.5, bz), C.concrete2);
        }
        if (i % 2 === 1) {
          const lx = pos[0] + ox * 1.15, lzz = pos[2] + oz * 1.15;
          put(tw, box(axis === 'z' ? 0.3 : 0.7, 0.5, axis === 'z' ? 0.7 : 0.3, lx, 7.2, lzz), C.dark);
          tw.glow.push({ g: box(axis === 'z' ? 0.1 : 0.5, 0.3, axis === 'z' ? 0.5 : 0.1, lx - (axis === 'z' ? s * 0.12 : 0), 7.2, lzz - (axis === 'z' ? 0 : s * 0.12)), c: C.lamp });
        }
      }
      const ix = axis === 'z' ? -s * (hz - TT / 2 - 0.05) : 0, iz = axis === 'z' ? 0 : -s * (lz - TT / 2 - 0.05);
      const bw = axis === 'z' ? 0.12 : len, bd = axis === 'z' ? len : 0.12;
      addHazard(tw.solid, axis === 'z' ? len : len, 1.0, C.hazard, C.dark, mat(axis === 'z' ? s * hz - s * (TT / 2 + 0.03) : 0, 1.5, axis === 'z' ? 0 : s * lz - s * (TT / 2 + 0.03), axis === 'z' ? -s * Math.PI / 2 : (s > 0 ? Math.PI : 0)), 0.06);
      put(tw, box(axis === 'z' ? 3.6 : len, 0.5, axis === 'z' ? len : 3.6, axis === 'z' ? s * hz : 0, WH - 0.25 + 0.2, axis === 'z' ? 0 : s * lz), C.concrete2);
      put(tw, box(axis === 'z' ? 1.0 : len, 0.8, axis === 'z' ? len : 1.0, axis === 'z' ? s * (hz + 1.3) : 0, WH + 0.4, axis === 'z' ? 0 : s * (lz + 1.3)), C.concrete);

    };
    for (const s of [-1, 1]) { side(s, 'z'); side(s, 'x'); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const mx = sx * hz, mz = sz * (hl - 8);                       // masts stand on the wall tops, heads face the slab
      addCylinder(tw.solid, 0.4, 0.4, 0.16, 8, mx, WH + 0.28, mz, 0, 0, 0, C.steel);
      addStrut(tw.solid, [mx, WH + 0.34, mz], [mx, WH + 7, mz], 0.22, 0.14, C.steel, 6);
      put(tw, box(0.6, 0.9, 2.4, mx - sx * 0.35, WH + 7.2, mz), C.dark);
      tw.glow.push({ g: box(0.06, 0.7, 2.1, mx - sx * 0.68, WH + 7.2, mz), c: C.lamp });
      tw.glow.push({ g: new THREE.SphereGeometry(0.16, 6, 5).translate(mx, WH + 7.8, mz), c: C.hazard });
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Landing field',
  zones: {
    concrete: '#9c9484', concrete2: '#7d7566', steel: '#6a6e72', dark: '#2b2926', paint: '#e9e4d2', hazard: '#e3a21c', accent: '#6a5638', orange: '#c8641a', red: '#a8281f',
    glow: '#ff9a2e', lamp: '#ffd9a0', decal: '#efe6cf',
  },
  made: { steel: 'worn', grate: 'worn' },
  colorways: {
    'Neon Syndicate': { concrete: '#2a2d38', concrete2: '#1b1e27', steel: '#454c60', dark: '#0a0b10', paint: '#d8f6ff', hazard: '#00e5ff', accent: '#ff1fb4', orange: '#ff1fb4', red: '#7a3cff', glow: '#27d8ff', lamp: '#ff2bd6', decal: '#d8f6ff' },
    'Arctic Peacekeeper': { concrete: '#cfd6dc', concrete2: '#b3bcc4', steel: '#98a3ac', dark: '#454d55', paint: '#ffffff', hazard: '#ffd400', accent: '#2f6fd6', orange: '#e8742a', red: '#c62828', glow: '#9be8ff', lamp: '#ffffff', decal: '#1d4f9c' },
    'Rustbelt Scavenger': { concrete: '#6e675c', concrete2: '#544d44', steel: '#5a544b', dark: '#1c1814', paint: '#bdb49a', hazard: '#c9a227', accent: '#8a3f22', orange: '#9c4a1a', red: '#7a2a1c', glow: '#ffb347', lamp: '#ffb347', decal: '#d8cfae' },
    'Royal Vanguard': { concrete: '#8d7f78', concrete2: '#6c5f5a', steel: '#b38f40', dark: '#1d1315', paint: '#f3e7c2', hazard: '#e8c24a', accent: '#8e0f1e', orange: '#d9ac3c', red: '#8e0f1e', glow: '#ffffff', lamp: '#fff3cf', decal: '#f3e7c2' },
  },
  colours: { concrete: 'Concrete', paint: 'Lines', accent: 'Accents' },
  settings: {
    customText: stencil('FOB-7', 'in letters of paint near its front edge'),
    wearAndTear: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.1, label: 'Wear', affects: 'geometry', describe: 'From new (0) to cracked and full of holes (1).' },
    gridSize: { type: 'range', default: 10, min: 6, max: 14, step: 2, label: 'Slabs', affects: 'geometry', describe: 'How large its slabs are.', unit: 'm' },
    propDensity: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.1, label: 'Things about', affects: 'geometry', describe: 'How many tool boxes, barrels, crates and reels stand about.' },
    width: { type: 'range', default: 100, min: 60, max: 140, step: 10, label: 'Width', affects: 'geometry', describe: 'How wide it is.', unit: 'm' },
    length: { type: 'range', default: 120, min: 80, max: 160, step: 10, label: 'Length', affects: 'geometry', describe: 'How long it is.', unit: 'm' },
    trenchWalls: { type: 'toggle', default: true, label: 'Walls', affects: 'geometry', describe: 'Walls all round that take the blast, with floodlights on them.' },
  },
  rig: {
    elevator: { axis: 'y', range: [-4, 0], slide: true, label: 'Lift', describe: 'The lift for cargo goes down into its pit.' },
    steam: { axis: 'y', range: [-0.7, 0.7], scale: true, driver: 'sweep', gain: 0.17, nodes: ['steam_1', 'steam_2', 'steam_3', 'steam_4', 'steam_5', 'steam_6'], ratio: { steam_2: -1, steam_4: -1, steam_6: -1 }, describe: 'Steam puffs out of its vents.' },
  },
  build,
});
