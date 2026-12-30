/*
 * Furniture: lamps for the floor, the table and the ceiling.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import * as THREE from 'three';
import { alloy, ball, both, ceramic, cylinder, lampglow, lathe, marble, mesh, pieces, tau, timber, tube } from './kit.mjs';

function arcLamp(g, s) {
  const stem = alloy(s.metal ?? 'brass');

  // Heavy marble base
  cylinder(g, marble(false), 0.18, 0.08, -0.28, 0.04, 0, 0.19, 24);

  // Sweeping brass arc
  tube(g, stem, [[-0.28, 0.08, 0], [-0.28, 1.05, 0], [-0.16, 1.62, 0], [0.14, 1.86, 0], [0.42, 1.76, 0], [0.48, 1.56, 0]], 0.014, false, 32,
    10);

  // Linen dome
  mesh(g, lampglow(s.primary, '#ffca7a', 0.22, both), new THREE.SphereGeometry(0.2, 24, 14, 0, tau, 0, Math.PI * 0.52), 0.48, 1.38);
  ball(g, lampglow('#fff7e0', '#ffd27d', 0.9), 0.045, 0.045, 0.045, 0.48, 1.4, 0, 12, 10);
}

function tripodLamp(g, s) {
  const wm = timber(s.wood ?? '#9a704a', 0.52);
  const fittings = alloy(s.metal ?? 'brass');

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * tau;
    const leg = cylinder(g, wm, 0.012, 1.24, Math.cos(a) * 0.13, 0.6, Math.sin(a) * 0.13, 0.018, 10);
    leg.rotation.z = Math.cos(a) * 0.2;
    leg.rotation.x = -Math.sin(a) * 0.2;
  }
  cylinder(g, fittings, 0.036, 0.06, 0, 1.18, 0, 0.036, 14);
  mesh(g, lampglow(s.primary, '#ffcb7d', 0.25, both), new THREE.CylinderGeometry(0.19, 0.25, 0.34, 28, 1, true), 0, 1.39);
  ball(g, lampglow('#fff6de', '#ffd178', 0.95), 0.042, 0.042, 0.042, 0, 1.34, 0, 12, 10);
}

function mushroomLamp(g, s) {
  const baseMat = ceramic(s.primary, 0.3);
  lathe(g, baseMat, [[0.0, 0.0], [0.085, 0.0], [0.105, 0.06], [0.095, 0.14], [0.055, 0.22], [0.04, 0.25], [0.0, 0.25]], 0, 0, 0, 24);
  cylinder(g, alloy('brass'), 0.014, 0.04, 0, 0.26, 0, 0.014, 10);
  mesh(g, lampglow(s.secondary ?? '#fff6e8', '#ffcb7a', 0.3, both), new THREE.SphereGeometry(0.14, 24, 14, 0, tau, 0, Math.PI * 0.56), 0, 0.245);
}

function deskLamp(g, s) {
  const m = alloy(s.metal ?? 'brass');
  cylinder(g, m, 0.085, 0.022, 0, 0.011, -0.02, 0.09, 20);
  tube(g, m, [[0, 0.02, -0.02], [0, 0.24, -0.08], [0, 0.4, -0.02], [0, 0.38, 0.08]], 0.008, false, 18, 8);
  mesh(g, { ...ceramic(s.primary, 0.32), ...both }, new THREE.ConeGeometry(0.09, 0.12, 20, 1, true), 0, 0.34, 0.1).rotation.x = 0.42;
  ball(g, lampglow('#fff7e0', '#ffd075', 1.0), 0.028, 0.028, 0.028, 0, 0.32, 0.11, 10, 10);
}

function globeCluster(g, s) {
  const fittings = alloy(s.metal ?? 'brass');
  const globeMat = lampglow(s.primary, '#ffd38a', 0.38);

  // Ceiling canopy
  cylinder(g, fittings, 0.08, 0.03, 0, 0.735, 0, 0.08, 18);

  // Center stem
  cylinder(g, fittings, 0.01, 0.52, 0, 0.47, 0, 0.01, 10);

  // 3 staggered branching opal globes
  const offsets = [[-0.19, 0.16, 0.06, 0.1], [0.2, 0.22, -0.04, 0.09], [0.0, 0.09, 0.16, 0.11]];
  for (const [x, y, z, r] of offsets) {
    tube(g, fittings, [[0, 0.26, 0], [x * 0.6, (0.26 + y) / 2, z * 0.6], [x, y + r * 0.5, z]], 0.007, false, 10, 8);
    ball(g, globeMat, r, r, r, x, y, z, 20, 16);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  arcLamp: { make: arcLamp, finishes: {
    'Brass & Linen': { primary: '#f5ecdc', metal: 'brass' },
    'Noir & Ivory': { primary: '#f2eadb', metal: 'black' },
  } },
  tripodLamp: { make: tripodLamp, finishes: {
    'Oak & Cream': { primary: '#f4ecde', wood: '#9a704a', metal: 'brass' },
    'Walnut & Oat': { primary: '#e9decb', wood: '#5e4028', metal: 'brass' },
  } },
  mushroomLamp: { make: mushroomLamp, finishes: {
    'Cream Glaze': { primary: '#e8dfd0', secondary: '#fff6e8' },
    Terracotta: { primary: '#c27455', secondary: '#fff4e0' },
    'Sage Glaze': { primary: '#889c87', secondary: '#fff6e8' },
  } },
  deskLamp: { make: deskLamp, finishes: {
    'Sage & Brass': { primary: '#6f8570', metal: 'brass' },
    'Matte Black': { primary: '#2e3033', metal: 'brass' },
    'Cream & Brass': { primary: '#efe7d8', metal: 'brass' },
  } },
  globeCluster: { make: globeCluster, finishes: {
    'Brass & Opal': { primary: '#fff5e2', metal: 'brass' },
    'Noir & Opal': { primary: '#fff5e2', metal: 'black' },
  } },
});
