/*
 * Curved Wall: arcs, S-bends, serpentine garden walls and full drums. The cladding and openings are laid out flat,
 * then wrapped, so frames and glass follow the curve exactly.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  assemble, BASE, bindPart, boundsOf, CLADDINGS, clipTo, COLORWAYS, core, GLASS, glaze, GLAZING, insetPoly, LININGS,
  MASONRY, MAT, OPENING_SHAPES, openingPoly, prism, rectPoly, ring, skin, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-curved',
  name: 'Curved Wall',
  category: 'Walls',
  summary:
    'Arcs, S-bends, serpentine garden walls and full drums. The cladding and openings are laid out flat, then wrapped, so frames and glass follow the curve exactly.',
};
export const VARIANTS = {
  'render-sweep': { label: 'Rendered sweep', params: {} },
  'brick-bow': {
    label: 'Brick bow with sashes',
    params: {
      radius: 3,
      sweep: 110,
      openings: 3,
      exteriorCladding: 'brick',
      openingShape: 'segmentalArch',
      windowMullionStyle: 'georgian',
      colorway: 'heritage-brick',
    },
  },
  'round-tower-room': {
    label: 'Round tower drum',
    params: {
      plan: 'drum',
      radius: 2.4,
      openings: 5,
      openingShape: 'roundArch',
      openingWidth: 0.7,
      sill: 1,
      head: 2.4,
      door: true,
      exteriorCladding: 'ashlar',
      colorway: 'limestone',
    },
  },
  'castle-drum': {
    label: 'Castle drum',
    params: {
      plan: 'drum',
      radius: 3,
      height: 6,
      openings: 6,
      openingShape: 'rect',
      openingWidth: 0.22,
      sill: 2.8,
      head: 4.2,
      infill: 'open',
      door: true,
      exteriorCladding: 'rubble',
      thickness: 0.5,
      cap: 'battlement',
      colorway: 'cottage',
    },
  },
  'serpentine-garden': {
    label: 'Serpentine garden wall',
    params: {
      plan: 'serpentine',
      length: 10,
      radius: 1.2,
      height: 1.8,
      thickness: 0.2,
      openings: 0,
      exteriorCladding: 'brick',
      interiorLining: 'exposedBrick',
      cap: 'coping',
      colorway: 'heritage-brick',
    },
  },
  'glass-rotunda': {
    label: 'Glazed rotunda',
    params: {
      plan: 'drum',
      radius: 3.5,
      height: 3.4,
      openings: 12,
      openingWidth: 1.5,
      sill: 0.1,
      head: 3.1,
      exteriorCladding: 'concrete',
      colorway: 'monochrome',
    },
  },
  'concave-court': {
    label: 'Concave court wall',
    params: {
      plan: 'concave',
      radius: 4,
      sweep: 90,
      openings: 5,
      openingShape: 'roundArch',
      openingWidth: 0.7,
      sill: 0,
      head: 2.4,
      infill: 'open',
      exteriorCladding: 'stucco',
      cap: 'coping',
      colorway: 'mediterranean',
    },
  },
  'slat-kiosk': {
    label: 'Slatted kiosk',
    params: {
      plan: 'arc',
      sweep: 250,
      radius: 1.8,
      openings: 2,
      openingWidth: 1.4,
      sill: 1,
      head: 2,
      infill: 'open',
      exteriorCladding: 'slatScreen',
      interiorLining: 'plywood',
      colorway: 'nordic-timber',
    },
  },
  'tile-turn': {
    label: 'Tiled stair wall',
    params: {
      sweep: 180,
      radius: 1.6,
      openings: 3,
      openingShape: 'circle',
      openingWidth: 0.5,
      sill: 1.4,
      head: 1.9,
      exteriorCladding: 'hexTile',
      colorway: 'coastal',
    },
  },
};
export const params = {
  mergeForProduction: {
    type: 'toggle',
    default: true,
    label: 'Merge for Production',
    affects: 'geometry',
    describe: 'On: one mesh per material. Off: named layers of individually selectable meshes.',
  },
  colorway: {
    type: 'choice',
    default: 'nordic-timber',
    options: Object.keys(COLORWAYS),
    label: 'Colorway',
    affects: 'colors',
    describe: 'Palette shared across the kit.',
  },
  plan: {
    type: 'choice',
    default: 'arc',
    options: ['arc', 'concave', 'serpentine', 'drum'],
    label: 'Plan',
    affects: 'geometry',
    describe: 'Drum closes the full circle with its origin at the centre.',
  },
  exteriorCladding: {
    type: 'choice',
    default: 'stucco',
    options: CLADDINGS,
    label: 'Cladding',
    affects: 'geometry',
    describe: 'Cladding.',
  },
  interiorLining: { type: 'choice', default: 'plaster', options: LININGS, label: 'Lining', affects: 'geometry', describe: 'Lining.' },
  openingShape: {
    type: 'choice',
    default: 'rect',
    options: OPENING_SHAPES,
    label: 'Opening Shape',
    affects: 'geometry',
    describe: 'Opening Shape.',
  },
  infill: { type: 'choice', default: 'glazed', options: ['glazed', 'open'], label: 'Infill', affects: 'geometry', describe: 'Infill.' },
  windowMullionStyle: {
    type: 'choice',
    default: 'frameless',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  cap: { type: 'choice', default: 'none', options: ['none', 'coping', 'battlement'], label: 'Cap', affects: 'geometry', describe: 'Cap.' },
  radius: {
    type: 'range',
    default: 4,
    min: 1.2,
    max: 12,
    step: 0.1,
    label: 'Radius (m)',
    affects: 'geometry',
    describe: 'Bend radius. On serpentine walls, the depth of each wave.',
  },
  sweep: { type: 'range', default: 75, min: 20, max: 340, step: 5, label: 'Sweep (deg)', affects: 'geometry', describe: 'Arc plans only.' },
  length: {
    type: 'range',
    default: 8,
    min: 3,
    max: 24,
    step: 0.5,
    label: 'Length (m)',
    affects: 'geometry',
    describe: 'Serpentine plans only.',
  },
  height: { type: 'range', default: 3, min: 0.8, max: 10, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.26,
    min: 0.14,
    max: 0.8,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  openings: { type: 'range', default: 2, min: 0, max: 16, step: 1, label: 'Openings', affects: 'geometry', describe: 'Openings.' },
  openingWidth: {
    type: 'range',
    default: 1.1,
    min: 0.15,
    max: 3,
    step: 0.05,
    label: 'Opening Width (m)',
    affects: 'geometry',
    describe: 'Opening Width (m).',
  },
  sill: { type: 'range', default: 0.9, min: 0, max: 6, step: 0.05, label: 'Sill (m)', affects: 'geometry', describe: 'Sill (m).' },
  head: { type: 'range', default: 2.3, min: 0.5, max: 9, step: 0.05, label: 'Head (m)', affects: 'geometry', describe: 'Head (m).' },
  door: { type: 'toggle', default: false, label: 'Doorway', affects: 'geometry', describe: 'Turns the centre opening into a doorway.' },
  smoothness: {
    type: 'range',
    default: 0.22,
    min: 0.1,
    max: 0.6,
    step: 0.02,
    label: 'Facet Length (m)',
    affects: 'geometry',
    describe: 'Shorter facets give a rounder wall and more triangles.',
  },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.1, label: 'Unit Size', affects: 'geometry', describe: 'Unit Size.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['core', 'cladding', 'lining', 'frames', 'cap', 'glass'];
export const night = { interior: { color: '#ffd9a0', intensity: 0.9, distance: 9, describe: 'Warm interior light.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const T = p.thickness,
    H = p.height,
    cz = T / 2 - 0.04,
    drum = p.plan === 'drum',
    wave = p.plan === 'serpentine';
  const R0 = Math.max(p.radius, T * 2) * (p.plan === 'concave' ? -1 : 1),
    sweep = drum ? Math.PI * 2 : THREE.MathUtils.degToRad(p.sweep),
    W = wave ? p.length : Math.abs(R0) * sweep;
  const seg = W / Math.max(4, Math.round(W / p.smoothness)),
    L = { core: [], cladding: [], lining: [], frames: [], cap: [], glass: [] };
  for (const k in L) L[k].step = seg;
  const holes = [],
    n = p.openings,
    head = Math.min(p.head, H - 0.12),
    sill = Math.min(p.sill, head - 0.25),
    pitch = W / Math.max(1, n),
    w = Math.min(p.openingWidth, pitch - 0.15);
  for (let i = 0; i < n; i++)
    if (w > 0.1) {
      const x = -W / 2 + pitch * (i + 0.5),
        isDoor = p.door && i === n >> 1;
      holes.push({
        poly: isDoor
          ? openingPoly(
              p.openingShape === 'circle' || p.openingShape === 'octagon' ? 'rect' : p.openingShape,
              x,
              Math.min(1, pitch - 0.15),
              0,
              Math.min(H - 0.15, 2.2),
            )
          : openingPoly(p.openingShape, x, w, sill, head),
        door: isDoor || sill < 0.001,
        open: isDoor || p.infill === 'open',
      });
    }
  const outline = [rectPoly(-W / 2, W / 2, 0, H)],
    voids = holes.map(h => h.poly),
    cased = holes.map(h => insetPoly(h.poly, -0.045, h.door)),
    ext = [C.clad, C.clad2, C.clad3, C.trim];
  core(L.core, outline, voids, -cz, cz, MASONRY.has(p.exteriorCladding) ? C.mortar : C.reveal);
  skin(L.cladding, p.exteriorCladding, 1, cz, outline, cased, ext, p.unitScale, p.seed);
  skin(
    L.lining,
    p.interiorLining,
    -1,
    -cz,
    outline,
    cased,
    p.interiorLining === 'exposedBrick' ? ext : [C.lining, C.lining2, C.lining3, C.trim],
    p.unitScale,
    p.seed + 1,
  );
  for (const h of holes) {
    const inner = insetPoly(h.poly, Math.min(0.045, w * 0.15), h.door);
    ring(L.frames, insetPoly(h.poly, -0.05, h.door), inner, -T / 2 - 0.012, T / 2 + 0.014, p.infill === 'open' ? C.trim : C.frame, h.door);
    if (!h.open) {
      const [a, b, lo, hi] = boundsOf(inner),
        k = Math.max(1, Math.round((b - a) / 0.8));
      for (let i = 0; i < k; i++) {
        const q = clipTo(inner, rectPoly(a + ((b - a) * i) / k, a + ((b - a) * (i + 1)) / k, lo, hi));
        if (q) glaze(L.frames, L.glass, q, { fw: 0.035, bars: p.windowMullionStyle, c: C.frame, glass: C.glass });
      }
    }
  }
  if (p.cap !== 'none') prism(L.cap, rectPoly(-W / 2, W / 2, H, H + 0.08), -T / 2 - 0.05, T / 2 + 0.05, C.trim);
  if (p.cap === 'battlement') {
    const m = Math.max(4, Math.round(W / 1.1));
    for (let i = 0; i < m; i++) {
      const x = -W / 2 + (W * (i + 0.25)) / m,
        x1 = x + (W / m) * 0.55;
      prism(L.cap, rectPoly(x, x1, H + 0.08, H + 0.85), 0, T / 2, C.clad);
      prism(L.cap, rectPoly(x - 0.03, x1 + 0.03, H + 0.85, H + 0.93), -0.04, T / 2 + 0.04, C.trim);
    }
    prism(L.cap, rectPoly(-W / 2, W / 2, H + 0.08, H + 0.35), 0, T / 2 - 0.02, C.clad2);
  }
  // Wrap: x becomes arc length, z becomes the radial offset.
  const waves = Math.max(1, Math.round(W / 4)),
    amp = Math.min(p.radius, 1.5) * 0.35,
    k = (Math.PI * 2 * waves) / W;
  const bend = g => {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getZ(i);
      if (wave) {
        const dz = amp * k * Math.cos(k * x),
          l = Math.hypot(1, dz);
        a.setXYZ(i, x - (z * dz) / l, a.getY(i), amp * Math.sin(k * x) + z / l);
      } else {
        const t = x / R0;
        a.setX(i, (R0 + z) * Math.sin(t));
        a.setZ(i, (R0 + z) * Math.cos(t) - (drum ? 0 : R0));
      }
    }
    g.deleteAttribute('normal');
  };
  for (const key in L) L[key].forEach(q => bend(q.g));
  assemble(
    root,
    [
      ['core', L.core, MAT],
      ['cladding', L.cladding, MAT],
      ['lining', L.lining, MAT],
      ['frames', L.frames, MAT],
      ['cap', L.cap, MAT],
      ['glass', L.glass, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: T };
  return root;
}
