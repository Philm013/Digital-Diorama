/*
 * Wall Envelope: the main wall panel: 21 panel types, 6 opening shapes, 34 claddings and 13 linings. Coursing runs
 * unbroken around every opening and unit size stays true at any wall size.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, addTube, addWire, assemble, BASE, bindPart, boundsOf, box, CLADDINGS, clipTo, COLORWAYS,
  core, cut, EMIT, GLASS, glaze, GLAZING, insetPoly, LININGS, MASONRY, MAT, METAL, NOW, OPENING_SHAPES, openingPoly,
  prism, rectPoly, ring, skin, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'configurable-wall-envelope',
  name: 'Wall Envelope',
  category: 'Walls',
  summary:
    'The main wall panel: 21 panel types, 6 opening shapes, 34 claddings and 13 linings. Coursing runs unbroken around every opening and unit size stays true at any wall size.',
};
export const VARIANTS = {
  'timber-casement': { label: 'Timber casement', params: {} },
  'warehouse-curtain-wall': {
    label: 'Warehouse curtain wall',
    params: {
      surfaceType: 'curtainWall',
      exteriorCladding: 'metalPanel',
      windowMullionStyle: 'industrial',
      width: 6,
      height: 5,
      colorway: 'industrial-loft',
    },
  },
  'townhouse-brick-entry': {
    label: 'Townhouse entry',
    params: {
      surfaceType: 'entryDoor',
      exteriorCladding: 'brickFlemish',
      doorMaterial: 'painted',
      doorStyle: 'sixPanel',
      openingShape: 'roundArch',
      surround: 'voussoirs',
      headHeight: 2.75,
      height: 3.2,
      width: 3,
      colorway: 'heritage-brick',
    },
  },
  'apartment-clerestory': {
    label: 'Clerestory',
    params: {
      surfaceType: 'clerestory',
      exteriorCladding: 'concrete',
      openingCount: 3,
      openingScale: 0.8,
      sillHeight: 2.1,
      headHeight: 3.1,
      colorway: 'monochrome',
    },
  },
  'barn-screen-wall': {
    label: 'Timber screen',
    params: { surfaceType: 'screenWall', exteriorCladding: 'verticalWood', openingScale: 0.8 },
  },
  'garage-door-panel': {
    label: 'Sectional garage door',
    params: {
      surfaceType: 'garageDoor',
      exteriorCladding: 'clapboard',
      openingScale: 0.8,
      headHeight: 2.5,
      height: 3.1,
      colorway: 'coastal',
    },
  },
  'georgian-sash-pair': {
    label: 'Georgian sash pair',
    params: {
      surfaceType: 'sashWindow',
      openingCount: 2,
      windowMullionStyle: 'georgian',
      exteriorCladding: 'brickFlemish',
      surround: 'voussoirs',
      openingShape: 'segmentalArch',
      openingScale: 0.55,
      headHeight: 2.6,
      colorway: 'heritage-brick',
    },
  },
  'chapel-lancets': {
    label: 'Chapel lancets',
    params: {
      surfaceType: 'window',
      openingShape: 'pointedArch',
      openingCount: 3,
      openingScale: 0.5,
      sillHeight: 0.9,
      headHeight: 3.2,
      height: 4,
      windowMullionStyle: 'diamond',
      exteriorCladding: 'ashlar',
      surround: 'voussoirs',
      colorway: 'limestone',
    },
  },
  'porthole-stucco': {
    label: 'Porthole wall',
    params: {
      surfaceType: 'window',
      openingShape: 'circle',
      openingCount: 3,
      openingScale: 0.6,
      sillHeight: 1,
      headHeight: 1.9,
      height: 2.8,
      exteriorCladding: 'stucco',
      surround: 'casing',
      colorway: 'coastal',
    },
  },
  'ribbon-modernist': {
    label: 'Ribbon window',
    params: {
      surfaceType: 'ribbonWindow',
      exteriorCladding: 'stucco',
      width: 6,
      height: 3,
      openingScale: 0.92,
      sillHeight: 1,
      headHeight: 2.3,
      colorway: 'nordic-timber',
    },
  },
  'patio-slider': {
    label: 'Patio slider',
    params: { surfaceType: 'slidingGlass', exteriorCladding: 'slatScreen', width: 5, height: 3, openingScale: 0.8, headHeight: 2.5 },
  },
  'patio-bifold': {
    label: 'Bifold patio doors',
    params: {
      surfaceType: 'bifoldDoor',
      exteriorCladding: 'boardFormed',
      width: 5,
      height: 3,
      openingScale: 0.75,
      headHeight: 2.4,
      colorway: 'monochrome',
    },
  },
  'french-stone': {
    label: 'French doors in rubble',
    params: {
      surfaceType: 'frenchDoor',
      exteriorCladding: 'rubble',
      openingShape: 'segmentalArch',
      surround: 'voussoirs',
      windowMullionStyle: 'georgian',
      openingScale: 0.42,
      headHeight: 2.6,
      colorway: 'cottage',
    },
  },
  'cottage-stable-door': {
    label: 'Stable door',
    params: {
      surfaceType: 'dutchDoor',
      exteriorCladding: 'cyclopean',
      doorMaterial: 'painted',
      doorStyle: 'plank',
      width: 2.75,
      height: 2.8,
      headHeight: 2.1,
      colorway: 'cottage',
    },
  },
  'barn-slider': {
    label: 'Sliding barn door',
    params: {
      surfaceType: 'barnDoor',
      exteriorCladding: 'verticalWood',
      doorStyle: 'braced',
      openingScale: 0.45,
      headHeight: 2.4,
      height: 3.2,
      colorway: 'forest-cabin',
    },
  },
  'pocket-partition': {
    label: 'Pocket door partition',
    params: {
      surfaceType: 'pocketDoor',
      isExterior: false,
      thickness: 0.2,
      width: 3,
      height: 2.7,
      headHeight: 2.1,
      interiorLining: 'wainscot',
      doorStyle: 'halfLight',
    },
  },
  'door-and-window': {
    label: 'Door and window',
    params: {
      surfaceType: 'doorAndWindow',
      exteriorCladding: 'shingle',
      doorMaterial: 'painted',
      doorStyle: 'halfLight',
      height: 2.8,
      headHeight: 2.15,
      windowMullionStyle: 'cross',
      surround: 'casing',
      colorway: 'coastal',
    },
  },
  'glass-block-bath': {
    label: 'Glass block infill',
    params: {
      surfaceType: 'glassBlock',
      exteriorCladding: 'squareTile',
      width: 3,
      height: 2.8,
      openingScale: 0.55,
      sillHeight: 0.8,
      headHeight: 2.3,
      colorway: 'coastal',
    },
  },
  'kitchen-hatch': {
    label: 'Kitchen pass-through',
    params: {
      surfaceType: 'passThrough',
      isExterior: false,
      interiorLining: 'subwayTile',
      width: 3.5,
      height: 2.7,
      sillHeight: 1,
      headHeight: 2.05,
    },
  },
  'plant-room-louver': {
    label: 'Plant room louver',
    params: { surfaceType: 'louver', exteriorCladding: 'ribbedConcrete', width: 4, height: 3, headHeight: 2.6, colorway: 'monochrome' },
  },
  'adobe-niche': {
    label: 'Adobe deep window',
    params: {
      surfaceType: 'window',
      exteriorCladding: 'adobe',
      openingCount: 2,
      openingScale: 0.4,
      sillHeight: 1.1,
      headHeight: 2.1,
      height: 3,
      thickness: 0.45,
      colorway: 'desert-adobe',
    },
  },
  'herringbone-feature': {
    label: 'Herringbone feature',
    params: { surfaceType: 'solid', exteriorCladding: 'herringbone', height: 2.8, colorway: 'industrial-loft' },
  },
  'basketweave-panel': {
    label: 'Basketweave panel',
    params: { surfaceType: 'solid', exteriorCladding: 'basketweave', height: 2.8, colorway: 'heritage-brick' },
  },
  'polychrome-brick': {
    label: 'Polychrome banding',
    params: {
      surfaceType: 'window',
      openingShape: 'roundArch',
      openingCount: 2,
      openingScale: 0.5,
      headHeight: 2.6,
      exteriorCladding: 'brickBanded',
      surround: 'voussoirs',
      colorway: 'heritage-brick',
    },
  },
  'fishscale-gable-band': {
    label: 'Fish-scale shingles',
    params: {
      surfaceType: 'window',
      openingShape: 'octagon',
      openingScale: 0.3,
      sillHeight: 1.1,
      headHeight: 2.3,
      height: 2.8,
      exteriorCladding: 'fishScale',
      surround: 'casing',
      colorway: 'coastal',
    },
  },
  'hex-tile-wall': {
    label: 'Hex tile wall',
    params: { surfaceType: 'solid', exteriorCladding: 'hexTile', height: 2.7, width: 3, colorway: 'mediterranean' },
  },
  'rammed-earth-slot': {
    label: 'Rammed earth slots',
    params: {
      surfaceType: 'window',
      exteriorCladding: 'rammedEarth',
      openingCount: 4,
      openingScale: 0.3,
      sillHeight: 0.3,
      headHeight: 2.7,
      height: 3.2,
      colorway: 'desert-adobe',
    },
  },
  'corrugated-shed': {
    label: 'Corrugated shed wall',
    params: {
      surfaceType: 'doorAndWindow',
      exteriorCladding: 'corrugated',
      doorStyle: 'braced',
      windowMullionStyle: 'cross',
      height: 2.8,
      headHeight: 2.1,
      colorway: 'coastal',
    },
  },
  'diagonal-cedar': {
    label: 'Diagonal boards',
    params: {
      surfaceType: 'window',
      exteriorCladding: 'diagonalBoards',
      openingScale: 0.4,
      height: 2.8,
      headHeight: 2.2,
      colorway: 'forest-cabin',
    },
  },
  'zinc-cassette': {
    label: 'Zinc cassette',
    params: { surfaceType: 'curtainWall', openingScale: 0.5, exteriorCladding: 'cassette', height: 3.6, width: 5, colorway: 'monochrome' },
  },
  'ledgestone-hearth-wall': {
    label: 'Ledgestone wall',
    params: { surfaceType: 'solid', exteriorCladding: 'ledgestone', height: 2.8, colorway: 'limestone' },
  },
  'cased-opening': {
    label: 'Arched cased opening',
    params: {
      surfaceType: 'openFrame',
      openingShape: 'roundArch',
      isExterior: false,
      surround: 'casing',
      width: 3.5,
      height: 2.8,
      openingScale: 0.45,
      headHeight: 2.4,
    },
  },
  'half-wall': {
    label: 'Half wall',
    params: { surfaceType: 'halfWall', isExterior: false, interiorLining: 'beadboard', sillHeight: 1.05 },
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
  surfaceType: {
    type: 'choice',
    default: 'window',
    options: [
      'solid',
      'window',
      'sashWindow',
      'ribbonWindow',
      'clerestory',
      'glassBlock',
      'slidingGlass',
      'curtainWall',
      'frenchDoor',
      'entryDoor',
      'dutchDoor',
      'barnDoor',
      'pocketDoor',
      'bifoldDoor',
      'garageDoor',
      'doorAndWindow',
      'louver',
      'screenWall',
      'passThrough',
      'openFrame',
      'emptyOpening',
      'halfWall',
    ],
    label: 'Panel Type',
    affects: 'geometry',
    describe: 'What fills the opening.',
  },
  openingShape: {
    type: 'choice',
    default: 'rect',
    options: OPENING_SHAPES,
    label: 'Opening Shape',
    affects: 'geometry',
    describe: 'Outline of the void. Frames, sashes, glass and leaves all follow it. Sliding and folding types stay rectangular.',
  },
  exteriorCladding: {
    type: 'choice',
    default: 'verticalWood',
    options: CLADDINGS,
    label: 'Cladding',
    affects: 'geometry',
    describe: 'Laid on one grid, then cut to the openings.',
  },
  interiorLining: {
    type: 'choice',
    default: 'drywall',
    options: LININGS,
    label: 'Lining',
    affects: 'geometry',
    describe: 'Interior face, and both faces when Exterior Face is off.',
  },
  windowMullionStyle: {
    type: 'choice',
    default: 'frameless',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Bar pattern, clipped to the pane.',
  },
  doorMaterial: {
    type: 'choice',
    default: 'wood',
    options: ['wood', 'composite', 'painted', 'glass'],
    label: 'Door Material',
    affects: 'geometry',
    describe: 'Door Material.',
  },
  doorStyle: {
    type: 'choice',
    default: 'flush',
    options: ['flush', 'sixPanel', 'plank', 'braced', 'halfLight'],
    label: 'Door Style',
    affects: 'geometry',
    describe: 'Door Style.',
  },
  surround: {
    type: 'choice',
    default: 'none',
    options: ['none', 'casing', 'voussoirs'],
    label: 'Surround',
    affects: 'geometry',
    describe: 'Trim casing or wedge-shaped arch stones set into the cladding.',
  },
  width: { type: 'range', default: 4, min: 0.5, max: 30, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 3.5, min: 0.6, max: 8, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.26,
    min: 0.08,
    max: 1.2,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  openingCount: {
    type: 'range',
    default: 1,
    min: 1,
    max: 6,
    step: 1,
    label: 'Openings',
    affects: 'geometry',
    describe: 'Repeats window openings across the panel.',
  },
  openingScale: {
    type: 'range',
    default: 0.6,
    min: 0.05,
    max: 0.94,
    step: 0.01,
    label: 'Opening Ratio',
    affects: 'geometry',
    describe: 'Share of the wall width that is open.',
  },
  sillHeight: { type: 'range', default: 0.9, min: 0, max: 6, step: 0.05, label: 'Sill (m)', affects: 'geometry', describe: 'Sill (m).' },
  headHeight: {
    type: 'range',
    default: 2.45,
    min: 1.2,
    max: 7,
    step: 0.05,
    label: 'Opening Head (m)',
    affects: 'geometry',
    describe: 'Top of the opening, bounded by the wall height.',
  },
  unitScale: {
    type: 'range',
    default: 1,
    min: 0.6,
    max: 2.5,
    step: 0.1,
    label: 'Unit Size',
    affects: 'geometry',
    describe: 'Size of bricks, boards and tiles.',
  },
  endCaps: {
    type: 'choice',
    default: 'none',
    options: ['none', 'left', 'right', 'both'],
    label: 'End Caps',
    affects: 'geometry',
    describe: 'Finish exposed wall ends that do not meet a corner module.',
  },
  isExterior: {
    type: 'toggle',
    default: true,
    label: 'Exterior Face',
    affects: 'geometry',
    describe: 'Turn off for partitions lined on both faces.',
  },
  baseboard: { type: 'toggle', default: true, label: 'Baseboard', affects: 'geometry', describe: 'Baseboard.' },
  glowChannel: {
    type: 'toggle',
    default: true,
    label: 'Light Channel',
    affects: 'geometry',
    describe: 'Concealed strip light at the ceiling line.',
  },
  seed: {
    type: 'range',
    default: 1,
    min: 1,
    max: 50,
    step: 1,
    label: 'Seed',
    affects: 'geometry',
    describe: 'Reshuffles random stone and tone.',
  },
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
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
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
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
  composite: {
    type: 'color',
    default: BASE.composite,
    label: 'Composite',
    affects: 'colors',
    describe: 'Composite colour. Leave unset to follow the colorway.',
  },
  painted: {
    type: 'color',
    default: BASE.painted,
    label: 'Painted Door',
    affects: 'colors',
    describe: 'Painted Door colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  casement: { axis: 'y', range: [0, -70], mode: 'rotate', describe: 'Casements swing inward' },
  sash: { axis: 'y', range: [0, 0.6], mode: 'slide', describe: 'Lower sash lifts' },
  sliderPanel: { axis: 'x', range: [0, -1.1], mode: 'slide', describe: 'Glass panel slides' },
  doorL: { axis: 'y', range: [0, 92], mode: 'rotate', describe: 'Left-hung leaf swings inward' },
  doorR: { axis: 'y', range: [0, -92], mode: 'rotate', describe: 'Right-hung leaf swings inward' },
  doorUpper: { axis: 'y', range: [0, 92], mode: 'rotate', describe: 'Upper half of a stable door' },
  barnDoor: { axis: 'x', range: [0, 1.2], mode: 'slide', describe: 'Hanging door rolls along its rail' },
  pocketDoor: { axis: 'x', range: [0, 1], mode: 'slide', describe: 'Door slides into the wall' },
  bifold: { axis: 'y', range: [0, 85], mode: 'rotate', describe: 'Leaves fold in pairs' },
  louvers: { axis: 'y', range: [0, 80], mode: 'rotate', describe: 'Blades turn from closed to open' },
  garageDoor: { axis: 'y', range: [0, 2.4], mode: 'track', describe: 'Sections run up and back along the ceiling track' },
};
export const detach = [...Object.keys(rig), 'core', 'cladding', 'lining', 'frames', 'surround', 'glass', 'hardware', 'glow'];
export const night = { interior: { color: '#ffd9a0', intensity: 0.9, distance: 8, describe: 'Warm interior light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    T = p.thickness,
    cz = T / 2 - 0.04,
    type = p.surfaceType;
  const L = { core: [], cladding: [], lining: [], frames: [], surround: [], glass: [], hardware: [], glow: [] };
  const extTone = [C.clad, C.clad2, C.clad3, C.trim],
    intTone = p.interiorLining === 'exposedBrick' ? extTone : [C.lining, C.lining2, C.lining3, C.trim];
  const doorC = { wood: C.door, composite: C.composite, painted: C.painted, glass: C.frame }[p.doorMaterial];
  const F = L.frames,
    fixed = type === 'halfWall' ? THREE.MathUtils.clamp(p.sillHeight || 1.05, 0.5, H) : H;
  const mount = (parent, name, solids, glass = [], metal = []) =>
    assemble(
      parent,
      [
        [name, solids, MAT],
        [name + '_glass', glass, GLASS],
        [name + '_hardware', metal, METAL],
      ],
      p.mergeForProduction,
    );

  // ---- lay out the openings -------------------------------------------------
  const head = Math.min(p.headHeight, H - 0.12),
    sill = Math.min(p.sillHeight, head - 0.35),
    rectOnly = [
      'slidingGlass',
      'barnDoor',
      'pocketDoor',
      'bifoldDoor',
      'garageDoor',
      'louver',
      'screenWall',
      'dutchDoor',
      'curtainWall',
      'glassBlock',
    ].includes(type);
  const O = [],
    hole = (cx, w, y0, y1, fill) => {
      const poly = openingPoly(rectOnly ? 'rect' : p.openingShape, cx, w, y0, y1),
        [a, b, c, d] = boundsOf(poly);
      O.push({ poly, fill, cx, w: b - a, x0: a, x1: b, y0: c, y1: d, door: c < 0.001 });
    };
  const ow = Math.max(0.4, Math.min(W - 0.2, W * p.openingScale));
  const repeat = (y0, y1, fill) => {
    const n = Math.max(1, Math.min(p.openingCount, Math.floor(W / 0.5))),
      w = ow / n,
      pitch = W / n;
    for (let i = 0; i < n; i++) hole(-W / 2 + pitch * (i + 0.5), Math.min(w, pitch - 0.24), y0, y1, fill);
  };
  const doorHead = Math.min(head, 2.75),
    leafW = Math.min(1.05, W - 0.4);
  if (type === 'window' || type === 'sashWindow' || type === 'glassBlock' || type === 'passThrough' || type === 'emptyOpening') repeat(sill, head, type);
  if (type === 'clerestory') repeat(Math.min(head - 0.3, Math.max(1.6, p.sillHeight)), head, 'window');
  if (type === 'ribbonWindow') hole(0, ow, sill, head, 'curtainWall');
  if (type === 'curtainWall') hole(0, p.openingScale > 0.55 ? W - 0.16 : ow, 0, H - 0.14, type);
  if (type === 'slidingGlass' || type === 'garageDoor' || type === 'louver' || type === 'screenWall' || type === 'openFrame')
    hole(0, ow, 0, type === 'louver' || type === 'screenWall' ? Math.max(head, H - 0.3) : head, type);
  if (type === 'bifoldDoor') hole(0, ow, 0, head, type);
  if (type === 'barnDoor') hole(-Math.min(0.5, W * 0.1), Math.min(ow, 1.8), 0, head, type);
  if (type === 'entryDoor' || type === 'dutchDoor') hole(0, leafW, 0, doorHead, type);
  if (type === 'pocketDoor') hole(-W / 2 + 0.2 + Math.min(0.95, W / 2 - 0.25) / 2, Math.min(0.95, W / 2 - 0.25), 0, doorHead, type);
  if (type === 'frenchDoor') hole(0, Math.min(ow, 2), 0, doorHead, type);
  if (type === 'doorAndWindow') {
    const dw = Math.min(0.95, W * 0.4);
    hole(-W / 2 + 0.3 + dw / 2, dw, 0, doorHead, 'entryDoor');
    const x = -W / 2 + 0.3 + dw + 0.35,
      w = W / 2 - 0.35 - x;
    if (w > 0.35) {
      p.openingShape === 'rect' || w < 1.4
        ? hole(x + w / 2, w, sill, head, 'window')
        : hole(x + w / 2, Math.min(w, 1.4), sill, head, 'window');
    }
  }

  // ---- wall build-up --------------------------------------------------------
  const outline = [rectPoly(-W / 2, W / 2, 0, fixed)],
    voids = O.map(o => o.poly),
    sw = p.surround === 'none' ? 0 : p.surround === 'casing' ? 0.09 : 0.18;
  const cased = O.map(o =>
    sw
      ? insetPoly(o.poly, -sw, o.door).map(([x, y]) => [THREE.MathUtils.clamp(x, -W / 2, W / 2), Math.min(y, H)])
      : insetPoly(o.poly, -0.045, o.door),
  );
  const face = p.isExterior ? p.exteriorCladding : p.interiorLining;
  core(L.core, outline, voids, -cz, cz, MASONRY.has(face) ? C.mortar : C.reveal);
  skin(L.cladding, face, 1, cz, outline, sw || O.length ? cased : [], p.isExterior ? extTone : intTone, p.unitScale, p.seed);
  skin(
    L.lining,
    p.interiorLining,
    -1,
    -cz,
    outline,
    O.map((o, i) => (p.surround === 'casing' ? cased[i] : insetPoly(o.poly, -0.045, o.door))),
    intTone,
    p.unitScale,
    p.seed + 1,
  );
  O.forEach((o, i) => {
    if (sw) {
      const stones = p.surround === 'voussoirs', c = stones ? C.quoin : C.trim;
      const plain = NOW.detail === 'low' || NOW.detail === 'far', rim = o.poly.length === 4 && stones && !plain ? null : cased[i];
      for (const s of stones ? [1] : p.isExterior ? [1, -1] : [1, -1]) {
        if (rim)
          for (let k = o.door ? 1 : 0; k < o.poly.length; k++) {
            const n = (k + 1) % o.poly.length,
              q = [cased[i][k], cased[i][n], o.poly[n], o.poly[k]];
            const len = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
            const m = stones && len > 0.45 && !plain ? Math.round(len / 0.24) : 1;
            for (let e = 0; e < m; e++) {
              const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
                g = stones ? 0.03 : 0;
              const st = [
                at(q[0], q[1], (e + g) / m),
                at(q[0], q[1], (e + 1 - g) / m),
                at(q[3], q[2], (e + 1 - g) / m),
                at(q[3], q[2], (e + g) / m),
              ];
              prism(L.surround, st, s * cz, s * (cz + 0.045), c);
            }
          }
        else {
          const [X0, X1] = [o.x0 - sw, o.x1 + sw];
          const y = o.y1;
          const n = Math.max(3, Math.round((X1 - X0) / 0.12) | 1);
          for (let k = 0; k < n; k++) {
            const t0 = k / n,
              t1 = (k + 1) / n,
              lean = 0.12,
              f = (t, up) => X0 + (X1 - X0) * t + (t - 0.5) * lean * up * 2;
            const st = [
              [f(t0, 0) + 0.004, y],
              [f(t1, 0) - 0.004, y],
              [f(t1, 1) - 0.004, y + sw],
              [f(t0, 1) + 0.004, y + sw],
            ];
            const cl = clipTo(st, rectPoly(-W / 2, W / 2, 0, H));
            if (cl) prism(L.surround, cl, s * cz, s * (cz + 0.045), c);
          }
          for (const [a, b] of [
            [X0, o.x0],
            [o.x1, X1],
          ]) {
            let yy = o.y0,
              k = 0;
            while (yy < y - 0.01) {
              const hh = Math.min(0.22, y - yy);
              prism(L.surround, rectPoly(a, b, yy + 0.004, yy + hh - 0.004), s * cz, s * (cz + (k++ & 1 ? 0.04 : 0.047)), c);
              yy += hh;
            }
          }
          if (!o.door) prism(L.surround, rectPoly(X0, X1, o.y0 - sw, o.y0), s * cz, s * (cz + 0.047), c);
        }
      }
    }
    if (p.baseboard) return;
  });
  if (p.baseboard)
    for (const s of p.isExterior ? [-1] : [1, -1])
      for (const q of cut(
        rectPoly(-W / 2, W / 2, 0, 0.11),
        O.filter(o => o.door).map(o => insetPoly(o.poly, p.surround === 'casing' ? -0.09 : -0.05, true)),
      ))
        prism(L.lining, q, s * cz, s * (T / 2 + 0.012), C.lining3);
  if (type === 'halfWall') span(F, -W / 2, W / 2, fixed, fixed + 0.045, -T / 2 - 0.03, T / 2 + 0.03, C.trim);
  for (const [k, s] of [
    ['left', -1],
    ['right', 1],
  ])
    if (p.endCaps === k || p.endCaps === 'both')
      span(F, s < 0 ? -W / 2 - 0.02 : W / 2, s < 0 ? -W / 2 : W / 2 + 0.02, 0, fixed, -T / 2 - 0.012, T / 2 + 0.012, C.trim);
  if (p.glowChannel && type !== 'halfWall')
    span(L.glow, -W / 2 + 0.1, W / 2 - 0.1, H - 0.07, H - 0.052, -T / 2 - 0.014, -T / 2 + 0.005, C.glow);

  // ---- infill ---------------------------------------------------------------
  const shift = (poly, dx, dy = 0) => poly.map(([x, y]) => [x - dx, y - dy]);
  const g = { bars: p.windowMullionStyle, c: C.frame, glass: C.glass };
  const lever = (list, x, y, dir) => {
    for (const z of [-0.07, 0.07]) {
      addWire(list, [x, y, 0], [x, y, z], C.metal, 0.011);
      addWire(list, [x, y, z], [x + dir * 0.12, y, z], C.metal, 0.009);
    }
  };
  // Door leaf built from any convex polygon, so arched doors get arched leaves.
  function leaf(S, G, poly, style = p.doorStyle, c = doorC) {
    const [x0, x1, y0, y1] = boundsOf(poly),
      w = x1 - x0,
      h = y1 - y0,
      put = (q, t, col = c) => {
        const k = clipTo(q, poly);
        if (k) for (const s of [1, -1]) prism(S, k, s * 0.018, s * t, col);
      };
    if (p.doorMaterial === 'glass') return glaze(S, G, poly, { ...g, fw: 0.06, depth: 0.05 });
    if (style === 'halfLight') {
      const lite = rectPoly(x0 + 0.12, x1 - 0.12, y0 + h * 0.48, y1 - 0.14),
        l2 = clipTo(insetPoly(poly, 0.12), lite) || lite;
      for (const q of cut(poly, [l2])) prism(S, q, -0.022, 0.022, c);
      glaze(S, G, l2, { ...g, fw: 0.025, depth: 0.06, c });
      put(rectPoly(x0 + 0.13, x1 - 0.13, y0 + 0.2, y0 + h * 0.4), 0.032);
      return;
    }
    prism(S, poly, -0.022, 0.022, c);
    if (style === 'sixPanel') {
      const inner = insetPoly(poly, 0.1),
        cols = w > 0.6 ? 2 : 1;
      for (let i = 0; i < cols; i++)
        for (const [a, b] of [
          [0.07, 0.34],
          [0.4, 0.74],
          [0.79, 0.99],
        ]) {
          const a0 = x0 + 0.1 + ((w - 0.2) * i) / cols + 0.03,
            q = clipTo(rectPoly(a0, a0 + (w - 0.2) / cols - 0.06, y0 + h * a, y0 + h * b), inner);
          if (q) for (const s of [1, -1]) prism(S, q, s * 0.02, s * 0.034, c);
        }
    }
    if (style === 'plank' || style === 'braced') {
      const n = Math.max(3, Math.round(w / 0.14));
      for (let i = 0; i < n; i++) put(rectPoly(x0 + (w * i) / n + 0.003, x0 + (w * (i + 1)) / n - 0.003, y0, y1), 0.03);
      for (const y of [y0 + 0.14, y1 - 0.3]) put(rectPoly(x0 + 0.03, x1 - 0.03, y, y + 0.12), 0.05, style === 'braced' ? C.trim : c);
    }
    if (style === 'braced') {
      for (const x of [x0, x1 - 0.1]) put(rectPoly(x, x + 0.1, y0, y1), 0.049, C.trim);
      const a = [x0 + 0.1, y0 + 0.26],
        b = [x1 - 0.1, y1 - 0.3],
        n = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ox = (-(b[1] - a[1]) / n) * 0.05,
        oy = ((b[0] - a[0]) / n) * 0.05;
      const q = clipTo(
        [
          [a[0] - ox, a[1] - oy],
          [b[0] - ox, b[1] - oy],
          [b[0] + ox, b[1] + oy],
          [a[0] + ox, a[1] + oy],
        ],
        rectPoly(x0 + 0.1, x1 - 0.1, y0 + 0.26, y1 - 0.3),
      );
      if (q) put(q, 0.048, C.trim);
    }
  }
  function hang(key, hx, poly, dir, latch, idx = 0, build = (S, G, q) => leaf(S, G, q)) {
    const piv = pivot(key, [hx, 0, 0], rig[key], idx),
      S = [],
      G = [],
      M = [],
      q = shift(insetPoly(poly, 0.004), hx);
    build(S, G, q);
    lever(M, latch - hx, 1.02, -dir);
    mount(piv, key + '_leaf', S, G, M);
    root.add(piv);
  }

  let nth = 0;
  for (const o of O) {
    const { x0, x1, y0, y1, cx, w } = o,
      h = y1 - y0,
      fw = Math.min(0.05, w * 0.1),
      inner = insetPoly(o.poly, fw, o.door),
      [a, b, lo, hi] = boundsOf(inner);
    if (o.fill === 'emptyOpening') { ring(F, insetPoly(o.poly, -0.012, o.door), insetPoly(o.poly, 0.004, o.door), -T / 2 - 0.004, T / 2 + 0.004, C.reveal, o.door); continue; }
    ring(
      F,
      insetPoly(o.poly, -0.012, o.door),
      inner,
      -T / 2 - 0.012,
      T / 2 + 0.012,
      o.fill === 'openFrame' && p.surround === 'casing' ? C.trim : C.frame,
      o.door,
    );
    if (!o.door && !['circle', 'octagon'].includes(p.openingShape))
      span(F, x0 - 0.08, x1 + 0.08, y0 - 0.05, y0 - 0.008, -T / 2 - 0.05, T / 2 + 0.09, C.trim);
    if (o.door && o.fill !== 'openFrame') span(F, a, b, 0, 0.018, -T / 2, T / 2 + 0.02, C.trim);
    if (o.fill === 'window') {
      const n = p.openingShape === 'circle' || p.openingShape === 'octagon' ? 1 : Math.max(1, Math.round((b - a) / 0.95));
      for (let i = 0; i < n; i++) {
        const s0 = a + ((b - a) * i) / n,
          s1 = a + ((b - a) * (i + 1)) / n,
          light = clipTo(inner, rectPoly(s0, s1, lo, hi));
        if (!light) continue;
        if (n > 1 && i % 2 === 0) {
          glaze(F, L.glass, light, g);
          continue;
        }
        const right = i > 0 || n === 1,
          hx = right ? s1 : s0,
          piv = pivot('casement', [hx, 0, 0], { ...rig.casement, range: [0, right ? -70 : 70] }, nth++),
          S = [],
          G = [],
          M = [];
        glaze(S, G, shift(insetPoly(light, 0.003), hx), g);
        const k = right ? s0 - hx + 0.025 : s1 - hx - 0.025,
          m = (lo + hi) / 2;
        addWire(M, [k, m - 0.05, -0.055], [k, m + 0.05, -0.055], C.metal, 0.009);
        addWire(M, [k, m, -0.03], [k, m, -0.055], C.metal, 0.009);
        mount(piv, 'casement_frame', S, G, M);
        root.add(piv);
      }
    } else if (o.fill === 'sashWindow') {
      const n = Math.max(1, Math.round((b - a) / 1.1));
      for (let i = 0; i < n; i++) {
        const s0 = a + ((b - a) * i) / n,
          s1 = a + ((b - a) * (i + 1)) / n,
          mid = (lo + hi) / 2,
          up = clipTo(inner, rectPoly(s0, s1, mid - 0.025, hi));
        if (up) glaze(F, L.glass, up, { ...g, z: 0.03, depth: 0.045, fw: 0.042 });
        const piv = pivot('sash', [0, 0, -0.03], { ...rig.sash, range: [0, (hi - lo) * 0.42] }, nth++),
          S = [],
          G = [],
          M = [];
        const low = clipTo(inner, rectPoly(s0, s1, lo, mid + 0.025));
        if (!low) continue;
        glaze(S, G, insetPoly(low, 0.002), { ...g, depth: 0.045, fw: 0.042 });
        span(M, (s0 + s1) / 2 - 0.05, (s0 + s1) / 2 + 0.05, mid + 0.02, mid + 0.04, -0.045, -0.02, C.metal);
        mount(piv, 'sash_frame', S, G, M);
        root.add(piv);
      }
    } else if (o.fill === 'curtainWall') {
      const cols = Math.max(1, Math.round((b - a) / 1.25)),
        rows = Math.max(1, Math.round(h / 2.4)),
        bars = o.fill === type && p.windowMullionStyle === 'frameless' ? 'frameless' : p.windowMullionStyle;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const q = clipTo(
            inner,
            rectPoly(
              a + ((b - a) * i) / cols,
              a + ((b - a) * (i + 1)) / cols,
              lo + ((hi - lo) * j) / rows,
              lo + ((hi - lo) * (j + 1)) / rows,
            ),
          );
          if (q) glaze(F, L.glass, q, { ...g, bars, fw: 0.03, depth: 0.12 });
        }
    } else if (o.fill === 'glassBlock') {
      const nx = Math.max(1, Math.round((b - a) / 0.2)),
        ny = Math.max(1, Math.round((hi - lo) / 0.2)),
        sx = (b - a) / nx,
        sy = (hi - lo) / ny;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++)
          L.glass.push({ g: box(sx - 0.014, sy - 0.014, 0.09, a + sx * (i + 0.5), lo + sy * (j + 0.5), 0), c: C.glass });
      for (let i = 1; i < nx; i++) span(F, a + sx * i - 0.007, a + sx * i + 0.007, lo, hi, -0.035, 0.035, C.lining);
      for (let j = 1; j < ny; j++) span(F, a, b, lo + sy * j - 0.007, lo + sy * j + 0.007, -0.034, 0.034, C.lining);
    } else if (o.fill === 'slidingGlass') {
      const n = Math.max(2, Math.ceil((b - a) / 1.6)),
        pw = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const moving = i % 2 === 1,
          q = rectPoly(a + pw * i - (i ? 0.025 : 0), a + pw * (i + 1), 0.022, hi);
        if (!moving) {
          glaze(F, L.glass, q, { ...g, z: -0.04, fw: 0.045 });
          continue;
        }
        const piv = pivot('sliderPanel', [0, 0, 0.04], { ...rig.sliderPanel, range: [0, -pw + 0.04] }, nth++),
          S = [],
          G = [],
          M = [];
        glaze(S, G, q, { ...g, fw: 0.045 });
        addWire(M, [a + pw * i + 0.02, 0.85, 0.06], [a + pw * i + 0.02, 1.35, 0.06], C.metal, 0.012);
        mount(piv, 'slider_frame', S, G, M);
        root.add(piv);
      }
      for (const z of [-0.04, 0.04]) span(L.hardware, a, b, 0.018, 0.024, z - 0.008, z + 0.008, C.metal);
    } else if (o.fill === 'entryDoor')
      hang(
        'doorL',
        a,
        inner.map(([x, y]) => [x, Math.max(0.022, y)]),
        1,
        b - 0.08,
        nth++,
      );
    else if (o.fill === 'frenchDoor') {
      const base = inner.map(([x, y]) => [x, Math.max(0.022, y)]);
      [
        ['doorL', a, 1, [a, cx], cx - 0.05],
        ['doorR', b, -1, [cx, b], cx + 0.05],
      ].forEach(([key, hx, dir, [s0, s1], latch]) => {
        const q = clipTo(base, rectPoly(s0, s1, 0, hi));
        hang(key, hx, q, dir, latch, 0, (S, G, k) =>
          p.doorMaterial === 'wood' || p.doorMaterial === 'glass'
            ? glaze(S, G, k, { ...g, fw: 0.07, depth: 0.05, c: doorC })
            : leaf(S, G, k),
        );
      });
    } else if (o.fill === 'dutchDoor') {
      hang('doorL', a, rectPoly(a, b, 0.022, 1.12), 1, b - 0.08);
      const piv = pivot('doorUpper', [a, 0, 0]),
        S = [],
        G = [],
        q = shift(rectPoly(a + 0.004, b - 0.004, 1.124, hi - 0.004), a);
      p.doorStyle === 'halfLight' ? glaze(S, G, q, { ...g, fw: 0.1, depth: 0.05, c: doorC }) : leaf(S, G, q);
      span(S, 0.004, b - a - 0.004, 1.1, 1.135, -0.045, 0.045, C.trim);
      mount(piv, 'upper_leaf', S, G);
      root.add(piv);
    } else if (o.fill === 'barnDoor') {
      const z = T / 2 + 0.055,
        lw = w + 0.14,
        piv = pivot('barnDoor', [cx, 0, z], { ...rig.barnDoor, range: [0, Math.min(w, W / 2 - cx + 0.3)] }),
        S = [],
        G = [],
        M = [];
      leaf(S, G, rectPoly(-lw / 2, lw / 2, 0.03, y1 + 0.06), p.doorStyle === 'flush' ? 'braced' : p.doorStyle);
      for (const s of [-1, 1]) {
        span(M, s * lw * 0.32 - 0.02, s * lw * 0.32 + 0.02, y1 - 0.08, y1 + 0.2, 0.052, 0.062, C.metal);
        addCylinder(M, 0.045, 0.045, 0.02, 16, s * lw * 0.32, y1 + 0.2, 0.045, C.metal, Math.PI / 2);
      }
      addWire(M, [lw / 2 - 0.06, 0.9, 0.08], [lw / 2 - 0.06, 1.25, 0.08], C.metal, 0.012);
      mount(piv, 'barn_leaf', S, G, M);
      root.add(piv);
      span(L.hardware, x0 - 0.12, Math.min(W / 2 + 0.3, x1 + w + 0.12), y1 + 0.13, y1 + 0.17, z + 0.02, z + 0.032, C.metal);
    } else if (o.fill === 'pocketDoor') {
      const piv = pivot('pocketDoor', [0, 0, 0], { ...rig.pocketDoor, range: [0, b - a - 0.06] }),
        S = [],
        G = [],
        M = [];
      leaf(S, G, rectPoly(a, b, 0.02, hi));
      for (const s of [-1, 1]) span(M, a + 0.05, a + 0.08, 0.95, 1.1, s > 0 ? 0.02 : -0.032, s > 0 ? 0.032 : -0.02, C.metal);
      mount(piv, 'pocket_leaf', S, G, M);
      root.add(piv);
    } else if (o.fill === 'bifoldDoor') {
      const pairs = Math.max(1, Math.round((b - a) / 1.7)),
        lw = (b - a) / (pairs * 2);
      for (let i = 0; i < pairs; i++) {
        const left = i < pairs / 2,
          d = left ? 1 : -1,
          hx = left ? a + lw * 2 * i : b - lw * 2 * (pairs - 1 - i);
        const one = pivot('bifold', [hx, 0, 0], { ...rig.bifold, range: [0, 84 * d] }, nth++),
          two = pivot('bifold', [d * lw, 0, 0], { ...rig.bifold, range: [0, -168 * d] }, nth++);
        for (const piv of [one, two]) {
          const S = [],
            G = [],
            M = [];
          glaze(S, G, rectPoly(d > 0 ? 0.004 : -lw + 0.004, d > 0 ? lw - 0.004 : -0.004, 0.024, hi - 0.004), {
            ...g,
            fw: 0.06,
            depth: 0.05,
          });
          if (piv === two) lever(M, d * (lw - 0.06), 1.02, -d);
          mount(piv, 'bifold_leaf', S, G, M);
        }
        one.add(two);
        root.add(one);
      }
    } else if (o.fill === 'garageDoor') {
      const n = Math.max(4, Math.ceil(hi / 0.5)),
        sh = hi / n,
        rad = 0.32;
      for (let j = 0; j < n; j++) {
        const piv = pivot(
            'garageDoor',
            [0, sh * j, -T / 2 + 0.06],
            { ...rig.garageDoor, range: [0, hi + 0.12], top: hi - 0.12, radius: rad },
            j,
          ),
          S = [],
          G = [];
        if (j === n - 2) {
          const k = Math.max(2, Math.round((b - a) / 0.8));
          for (let i = 0; i < k; i++)
            glaze(S, G, rectPoly(a + ((b - a) * i) / k, a + ((b - a) * (i + 1)) / k, 0.004, sh - 0.004), {
              ...g,
              bars: 'frameless',
              fw: 0.05,
              depth: 0.05,
              c: C.composite,
            });
        } else {
          span(S, a, b, 0.004, sh - 0.004, -0.022, 0.022, C.composite);
          const k = Math.max(2, Math.round((b - a) / 0.8));
          for (let i = 0; i < k; i++)
            span(S, a + ((b - a) * i) / k + 0.06, a + ((b - a) * (i + 1)) / k - 0.06, 0.07, sh - 0.07, 0.02, 0.032, C.composite);
        }
        mount(piv, 'garage_section', S, G);
        root.add(piv);
      }
      for (const x of [a + 0.02, b - 0.02]) {
        addTube(
          L.hardware,
          [
            [x, 0, -T / 2 + 0.03],
            [x, hi - 0.3, -T / 2 + 0.03],
            [x, hi - 0.1, -T / 2 + 0.03],
            [x, hi + rad * 0.45, -T / 2 - rad * 0.45],
            [x, hi + rad * 0.62, -T / 2 - rad],
            [x, hi + rad * 0.62, -T / 2 - Math.max(1, hi - 0.2)],
          ],
          0.012,
          C.metal,
          40,
          6,
        );
      }
    } else if (o.fill === 'louver') {
      const n = Math.max(2, Math.round((b - a) / 0.2)),
        pw = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const piv = pivot('louvers', [a + pw * (i + 0.5), 0, 0], rig.louvers, i),
          S = [];
        prism(S, rectPoly(-pw / 2 - 0.006, pw / 2 + 0.006, 0.03, hi - 0.01), -0.012, x => 0.012 + x * 0.06, C.trim);
        mount(piv, 'blade', S);
        root.add(piv);
      }
    } else if (o.fill === 'screenWall') {
      const n = Math.max(3, Math.round((b - a) / 0.16));
      for (let i = 0; i < n; i++)
        F.push({
          g: box(0.045, hi - lo, 0.14)
            .rotateY(0.35)
            .translate(a + ((b - a) * (i + 0.5)) / n, (lo + hi) / 2, 0),
          c: C.trim,
        });
      for (const y of [0.33, 0.67]) span(F, a, b, hi * y - 0.02, hi * y + 0.02, -0.012, 0.012, C.metal);
    } else if (o.fill === 'passThrough') {
      span(F, x0 - 0.12, x1 + 0.12, y0 - 0.01, y0 + 0.045, -T / 2 - 0.3, T / 2 + 0.22, C.door);
      for (const x of [x0 + 0.1, x1 - 0.1]) addBeam(L.hardware, [x, y0 - 0.28, -T / 2], [x, y0 - 0.01, -T / 2 - 0.24], 0.03, 0.03, C.metal);
    }
  }
  assemble(
    root,
    [
      ['core', L.core, MAT],
      ['cladding', L.cladding, MAT],
      ['lining', L.lining, MAT],
      ['frames', F, MAT],
      ['surround', L.surround, MAT],
      ['glass', L.glass, GLASS],
      ['hardware', L.hardware, METAL],
      ['glow', L.glow, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: T };
  return root;
}
