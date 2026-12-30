import type { BackdropOptions } from '../core/types.ts';

/**
 * The painted backdrops: what each scene is made of, layer by layer. backdropPainter.ts paints them and
 * Frame.ts lights and animates the painting.
 */
export type LayerKind = 'mountains' | 'hills' | 'volcano' | 'mesas' | 'dunes' | 'cliffs' | 'ice' | 'sea' | 'trees' | 'ground' | 'grass' | 'rocks' | 'houses' | 'kelp' | 'reef' | 'corals';
export type TreeKind = 'conifer' | 'broadleaf' | 'acacia' | 'palm' | 'jungle' | 'cactus' | 'reeds' | 'shrub' | 'birch';
/** What covers a hill: a texture painted on its slopes. */
export type Cover = 'grass' | 'forest' | 'spruce' | 'fields' | 'scrub' | 'moss';
/** The three depths a backdrop is painted in; each is its own texture, so each can drift, sway and haze on its own. */
export type Band = 'far' | 'mid' | 'near';
export const BANDS: Band[] = ['far', 'mid', 'near'];
export const BAND_NAMES: Record<Band, string> = { far: 'Far away', mid: 'Middle', near: 'Close up' };

export interface BackdropLayer {
  kind: LayerKind;
  /** where the layer stands: its foot above the horizon line, as a fraction of the wall's height */
  at: number;
  color: string;
  /** how tall landforms rise, as a fraction of the wall's height */
  amp?: number;
  /** 0..1 how much the layer is mixed with the haze of distance */
  haze?: number;
  tree?: TreeKind;
  /** trees, rocks, houses, reeds, grass blades: how many, 1 = a typical spacing */
  density?: number;
  /** the size of one tree, rock or house, as a fraction of the wall's height */
  size?: number;
  /** rows of trees one behind the other */
  rows?: number;
  /** 0..1 snow on the peaks before the season adds any */
  snow?: number;
  /** a colour for the woods on the lower slopes of a mountain range */
  veg?: string;
  /** how far up the slopes those woods climb, 0..1 */
  vegLine?: number;
  cover?: Cover;
  /** 0..1 wild flowers among the grass blades, in spring and summer */
  flowers?: number;
  seed?: number;
  /** how many ridges fit along the wall, 1 = a typical range */
  freq?: number;
  /** what the ground bears (kind `ground`) */
  growth?: Growth;
}
/** the growth on the painted ground: how much of each (1: thick with it), and its colours */
export interface Growth {
  tufts?: number; bushes?: number; stones?: number;
  /** 0..1 wild flowers among the tufts, in spring and summer */
  flowers?: number;
  /** the ground between: litter, bare earth, another grass */
  patch?: string;
  leaf?: string; blade?: string; stone?: string;
  /** its bushes keep their leaves */
  evergreen?: boolean;
}

/** Moving things the backdrop shader draws over the painting. */
export interface BackdropLife {
  flock?: 'songbirds' | 'geese' | 'soarers' | 'gulls' | 'parrots';
  fireflies?: boolean;
  aurora?: boolean;
  /** heat haze wobbling the horizon in the midday sun */
  shimmer?: boolean;
  fish?: boolean;
  bubbles?: boolean;
}

/** fair-weather heaps, tall heaps, high wisps or low layers along the horizon */
export type CloudKind = 'cumulus' | 'towering' | 'cirrus' | 'stratus';

export interface BackdropStyle {
  id: string;
  name: string;
  emoji: string;
  haze: string;
  bands: Record<Band, BackdropLayer[]>;
  clouds: number;
  cloudKind: CloudKind;
  /** 0..1 how readily mist gathers in the valleys between the ranges (more in the morning and after rain) */
  mist: number;
  life: BackdropLife;
  underwater?: boolean;
  /** 0..1 how little daylight reaches down here */
  gloom?: number;
}

const L = (kind: LayerKind, at: number, color: string, o: Partial<BackdropLayer> = {}): BackdropLayer => ({ kind, at, color, ...o });

export const BACKDROPS: Record<string, BackdropStyle> = {
  meadow: { id: 'meadow', name: 'Rolling hills', emoji: '🌾', haze: '#bcd4e6', clouds: 0.65, cloudKind: 'cumulus', mist: 0.2, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('mountains', 0.12, '#7f92ab', { amp: 0.12, haze: 0.48, snow: 0.3, freq: 0.9 }), L('hills', 0.11, '#7a9672', { amp: 0.05, haze: 0.38, cover: 'forest' })],
    mid: [L('hills', 0.075, '#8aa86a', { amp: 0.05, haze: 0.26, cover: 'fields', seed: 2 }), L('trees', 0.045, '#4f6e3f', { tree: 'broadleaf', density: 0.45, size: 0.05, haze: 0.2 })],
    near: [L('hills', 0.02, '#6f9a4f', { amp: 0.035, haze: 0.1, cover: 'grass', seed: 3 }), L('trees', 0.01, '#4f7436', { tree: 'shrub', density: 0.3, size: 0.04, haze: 0.06 }), L('ground', -0.02, '#679247', { growth: { tufts: 1.1, bushes: 0.3, stones: 0.1, flowers: 1, patch: '#86a352', leaf: '#54783a', blade: '#8bb055' } }), L('grass', -0.012, '#7aa44d', { density: 1, size: 0.03, flowers: 1 })],
  } },
  forest: { id: 'forest', name: 'Deciduous forest', emoji: '🍂', haze: '#b7cfdf', clouds: 0.6, cloudKind: 'cumulus', mist: 0.3, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('mountains', 0.13, '#8396ad', { amp: 0.1, haze: 0.5, freq: 1.1, veg: '#6e8c66', vegLine: 0.7 }), L('hills', 0.12, '#6a8a62', { amp: 0.06, haze: 0.36, cover: 'forest' })],
    mid: [L('trees', 0.085, '#56714a', { tree: 'broadleaf', density: 1.2, size: 0.065, rows: 2, haze: 0.25 })],
    near: [L('trees', 0.025, '#3e5a33', { tree: 'broadleaf', density: 1.1, size: 0.1, rows: 2, haze: 0.1 }), L('trees', 0.008, '#46642f', { tree: 'birch', density: 0.3, size: 0.13, haze: 0.03 }), L('ground', -0.02, '#4c6233', { growth: { tufts: 0.55, bushes: 1, stones: 0.25, flowers: 0.3, patch: '#5f4d31', leaf: '#486a30', blade: '#6d8a42', stone: '#74776a' } }), L('grass', -0.014, '#5d7a3a', { density: 0.6, size: 0.025, flowers: 0.4 })],
  } },
  taiga: { id: 'taiga', name: 'Boreal taiga', emoji: '🌲', haze: '#c4d4e0', clouds: 0.55, cloudKind: 'cumulus', mist: 0.45, life: { flock: 'geese', aurora: true }, bands: {
    far: [L('mountains', 0.12, '#8d9cb0', { amp: 0.2, haze: 0.42, snow: 0.6 })],
    mid: [L('mountains', 0.07, '#6f8296', { amp: 0.1, haze: 0.3, snow: 0.25, seed: 5, veg: '#3d5a4f', vegLine: 0.55 }), L('hills', 0.075, '#43604f', { amp: 0.03, haze: 0.28, cover: 'spruce' }), L('trees', 0.06, '#3d5a4f', { tree: 'conifer', density: 1.4, size: 0.075, rows: 2, haze: 0.24 })],
    near: [L('trees', 0.02, '#24402f', { tree: 'conifer', density: 1.2, size: 0.12, rows: 2, haze: 0.08 }), L('trees', 0.008, '#4a6a3a', { tree: 'birch', density: 0.2, size: 0.11, haze: 0.03 }), L('ground', -0.02, '#3f5a3a', { growth: { tufts: 0.5, bushes: 0.55, stones: 0.5, flowers: 0.2, patch: '#5d5334', leaf: '#33523a', blade: '#6a7d4a', evergreen: true } }), L('grass', -0.014, '#5b7446', { density: 0.5, size: 0.022, flowers: 0.3 })],
  } },
  mountains: { id: 'mountains', name: 'Alpine peaks', emoji: '🏔️', haze: '#c9daea', clouds: 0.45, cloudKind: 'cumulus', mist: 0.3, life: { flock: 'soarers' }, bands: {
    far: [L('mountains', 0.2, '#7f8b9e', { amp: 0.25, haze: 0.3, snow: 0.8, freq: 1.3 })],
    mid: [L('mountains', 0.1, '#6b7889', { amp: 0.18, haze: 0.22, snow: 0.55, seed: 9, veg: '#3f5e46', vegLine: 0.35 }), L('trees', 0.06, '#35553f', { tree: 'conifer', density: 1.2, size: 0.07, rows: 2, haze: 0.18 })],
    near: [L('hills', 0.025, '#5d7f48', { amp: 0.035, haze: 0.08, cover: 'grass' }), L('rocks', 0.004, '#8a8a86', { density: 0.35, size: 0.04, haze: 0.05 }), L('ground', -0.02, '#5a7a45', { growth: { tufts: 1, bushes: 0.4, stones: 0.8, flowers: 0.8, patch: '#7a8a50', leaf: '#3f6240', blade: '#7f9c55', stone: '#8d8c86', evergreen: true } }), L('grass', -0.013, '#6f9050', { density: 0.6, size: 0.024, flowers: 0.8 })],
  } },
  savanna: { id: 'savanna', name: 'Savanna plains', emoji: '🦒', haze: '#e9dcc0', clouds: 0.45, cloudKind: 'cumulus', mist: 0, life: { flock: 'soarers', shimmer: true }, bands: {
    far: [L('mountains', 0.1, '#a99bab', { amp: 0.07, haze: 0.5, freq: 0.6 }), L('volcano', 0.1, '#958a99', { amp: 0.16, haze: 0.36, snow: 0.45 })],
    mid: [L('hills', 0.045, '#c4ae6c', { amp: 0.018, haze: 0.28, cover: 'scrub' }), L('trees', 0.035, '#5a5530', { tree: 'acacia', density: 0.25, size: 0.075, haze: 0.2 })],
    near: [L('trees', 0.012, '#4f4a28', { tree: 'acacia', density: 0.09, size: 0.15, haze: 0.06, seed: 3 }), L('ground', -0.02, '#bba35f', { growth: { tufts: 1.5, bushes: 0.2, stones: 0.1, patch: '#a88a4c', leaf: '#77753f', blade: '#d0b86e', stone: '#9a8468' } }), L('grass', -0.012, '#c9b267', { density: 1.4, size: 0.036 })],
  } },
  rainforest: { id: 'rainforest', name: 'Rainforest canopy', emoji: '🦜', haze: '#bfd6cc', clouds: 0.8, cloudKind: 'towering', mist: 0.5, life: { flock: 'parrots', fireflies: true }, bands: {
    far: [L('mountains', 0.15, '#7e9a94', { amp: 0.2, haze: 0.44, freq: 2, veg: '#5c8068', vegLine: 0.92 })],
    mid: [L('trees', 0.12, '#4c7457', { tree: 'jungle', density: 1.1, size: 0.075, rows: 2, haze: 0.32 }), L('trees', 0.06, '#2f5a36', { tree: 'jungle', density: 1.1, size: 0.11, rows: 2, haze: 0.13 })],
    near: [L('trees', 0.035, '#2b4f2c', { tree: 'palm', density: 0.28, size: 0.17, haze: 0.06 }), L('ground', -0.02, '#2f4f2a', { growth: { tufts: 0.9, bushes: 1.7, stones: 0.15, flowers: 0.15, patch: '#40391f', leaf: '#2f6230', blade: '#4d7f3a', stone: '#5e6654', evergreen: true } }), L('grass', -0.014, '#3f6a33', { density: 0.9, size: 0.042 })],
  } },
  desert: { id: 'desert', name: 'Desert mesas', emoji: '🌵', haze: '#f0dcc0', clouds: 0.25, cloudKind: 'cirrus', mist: 0, life: { flock: 'soarers', shimmer: true }, bands: {
    far: [L('mesas', 0.12, '#c98b62', { amp: 0.2, haze: 0.3 })],
    mid: [L('mountains', 0.06, '#d0a07a', { amp: 0.05, haze: 0.3, freq: 0.7 }), L('dunes', 0.04, '#ddb27c', { amp: 0.035, haze: 0.18 })],
    near: [L('trees', 0.02, '#6f7a4a', { tree: 'cactus', density: 0.2, size: 0.09, haze: 0.1 }), L('rocks', 0.002, '#b9825a', { density: 0.28, size: 0.034, haze: 0.06 }), L('ground', -0.02, '#d6a670', { growth: { tufts: 0.12, bushes: 0.3, stones: 0.7, patch: '#c78a58', leaf: '#878a5a', blade: '#b5a468', stone: '#b9825a', evergreen: true } })],
  } },
  arctic: { id: 'arctic', name: 'Polar ice', emoji: '🧊', haze: '#d9e6ee', clouds: 0.5, cloudKind: 'stratus', mist: 0.3, life: { flock: 'gulls', aurora: true }, bands: {
    far: [L('mountains', 0.04, '#8fa3b8', { amp: 0.13, haze: 0.3, snow: 1 })],
    mid: [L('sea', 0, '#3f7393', { haze: 0.16 }), L('ice', -0.005, '#e4eef5', { amp: 0.1, haze: 0.14 })],
    near: [L('ice', -0.03, '#eef5f9', { amp: 0.03, haze: 0.04, seed: 4 }), L('ground', -0.045, '#e6eef3', { growth: { stones: 0.15, patch: '#cddbe6', stone: '#8c949b' } })],
  } },
  wetland: { id: 'wetland', name: 'Marshland', emoji: '🦩', haze: '#c8d8d6', clouds: 0.75, cloudKind: 'cumulus', mist: 0.5, life: { flock: 'geese', fireflies: true }, bands: {
    far: [L('hills', 0.1, '#87a08f', { amp: 0.04, haze: 0.42, cover: 'forest' })],
    mid: [L('trees', 0.065, '#4f6d50', { tree: 'broadleaf', density: 0.75, size: 0.055, haze: 0.26 }), L('sea', 0.03, '#6f9fa3', { haze: 0.22 })],
    near: [L('trees', 0.03, '#6b7f45', { tree: 'reeds', density: 2.4, size: 0.055, haze: 0.06 }), L('ground', -0.02, '#5d7240', { growth: { tufts: 1.8, bushes: 0.35, flowers: 0.25, patch: '#4b5430', leaf: '#4f6e3c', blade: '#8d9c56' } }), L('grass', -0.012, '#7a8e4c', { density: 1.4, size: 0.04, flowers: 0.3 })],
  } },
  coast: { id: 'coast', name: 'Sea coast', emoji: '🌊', haze: '#cfe2ee', clouds: 0.55, cloudKind: 'stratus', mist: 0.25, life: { flock: 'gulls' }, bands: {
    far: [L('mountains', 0.075, '#8fa2b8', { amp: 0.06, haze: 0.42, freq: 0.5 })],
    mid: [L('sea', 0.06, '#2f6f98', { haze: 0.1 }), L('cliffs', 0.03, '#a39582', { amp: 0.15, haze: 0.12 })],
    near: [L('rocks', 0.002, '#77746e', { density: 0.32, size: 0.034, haze: 0.04 }), L('ground', -0.02, '#d8c08b', { growth: { tufts: 0.2, stones: 0.8, patch: '#c4a673', blade: '#a9a35c', stone: '#77746e' } })],
  } },
  garden: { id: 'garden', name: 'Neighbourhood', emoji: '🏡', haze: '#c6dbea', clouds: 0.6, cloudKind: 'cumulus', mist: 0.15, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('hills', 0.1, '#87a37a', { amp: 0.045, haze: 0.38, cover: 'forest' })],
    mid: [L('hills', 0.065, '#93ad78', { amp: 0.02, haze: 0.26, cover: 'fields', seed: 6 }), L('houses', 0.05, '#b9a690', { density: 0.55, size: 0.06, haze: 0.2 }), L('trees', 0.055, '#5a7b4b', { tree: 'broadleaf', density: 0.7, size: 0.06, haze: 0.22 })],
    near: [L('trees', 0.025, '#4a6b3a', { tree: 'shrub', density: 1.2, size: 0.045, haze: 0.07 }), L('ground', -0.02, '#679247', { growth: { tufts: 0.7, bushes: 0.7, flowers: 0.8, patch: '#7ba04e', leaf: '#4f7638', blade: '#86ad54' } }), L('grass', -0.013, '#76a04a', { density: 0.8, size: 0.024, flowers: 0.6 })],
  } },
  underwater: { id: 'underwater', name: 'Open ocean', emoji: '🐠', haze: '#2f7ea0', clouds: 0, cloudKind: 'cumulus', mist: 0, underwater: true, life: { fish: true, bubbles: true }, bands: {
    far: [L('reef', 0.1, '#2f6f86', { amp: 0.07, haze: 0.52 })],
    mid: [L('kelp', 0.05, '#2d6a5a', { density: 1, size: 0.32, haze: 0.42 }), L('reef', 0.055, '#356f78', { amp: 0.05, haze: 0.34, seed: 7 })],
    near: [L('reef', 0.03, '#46707a', { amp: 0.045, haze: 0.18, seed: 3 }), L('corals', 0.015, '#d77f7a', { density: 1, size: 0.07, haze: 0.14 }), L('ground', -0.02, '#c9b98d', { growth: { stones: 0.5, patch: '#b39f70', stone: '#8a8472' } })],
  } },
  kelp: { id: 'kelp', name: 'Kelp forest', emoji: '🦦', haze: '#2b6c7a', clouds: 0, cloudKind: 'cumulus', mist: 0, underwater: true, life: { fish: true, bubbles: true }, bands: {
    far: [L('kelp', 0.07, '#305f4c', { density: 1.2, size: 0.55, haze: 0.5 })],
    mid: [L('reef', 0.06, '#335a5d', { amp: 0.05, haze: 0.34 }), L('kelp', 0.04, '#3f6a45', { density: 0.8, size: 0.62, haze: 0.3, seed: 2 })],
    near: [L('reef', 0.02, '#4a6460', { amp: 0.03, haze: 0.16, seed: 5 }), L('kelp', 0.0, '#5a7a3e', { density: 0.6, size: 0.75, haze: 0.12, seed: 4 }), L('ground', -0.02, '#8a8a72', { growth: { stones: 0.9, patch: '#6f6f55', stone: '#5f665a' } })],
  } },
  deep: { id: 'deep', name: 'Ocean depths', emoji: '🌋', haze: '#16334c', clouds: 0, cloudKind: 'cumulus', mist: 0, underwater: true, gloom: 0.72, life: { bubbles: true }, bands: {
    far: [L('volcano', 0.08, '#24425a', { amp: 0.16, haze: 0.62, seed: 4 }), L('reef', 0.06, '#20384c', { amp: 0.07, haze: 0.5 })],
    mid: [L('reef', 0.045, '#2b3e4a', { amp: 0.09, haze: 0.34, seed: 9 }), L('rocks', 0.03, '#33424a', { density: 0.5, size: 0.07, haze: 0.3 })],
    near: [L('reef', 0.02, '#3a4246', { amp: 0.04, haze: 0.16, seed: 11 }), L('rocks', 0.002, '#3f4346', { density: 0.45, size: 0.05, haze: 0.08 }), L('ground', -0.02, '#57585a', { growth: { stones: 0.9, patch: '#464a4e', stone: '#3f4346' } })],
  } },
};

/** A backdrop after a student's choices: which preset paints each band, its colours, cloud cover and life. */
export interface ResolvedBackdrop {
  style: BackdropStyle;
  bands: Record<Band, BackdropLayer[]>;
  tint: Partial<Record<Band, string>>;
  height: number;
  clouds: number;
  seed: number;
  life: BackdropLife;
  depth: boolean;
}

export function resolveBackdrop(id: string, o: BackdropOptions = {}): ResolvedBackdrop {
  const style = BACKDROPS[id] ?? BACKDROPS.meadow;
  const life: BackdropLife = { ...style.life };
  const bands = {} as Record<Band, BackdropLayer[]>;
  for (const b of BANDS) {
    const pick = o[b];
    if (pick === 'none') { bands[b] = []; continue; }
    // a band borrowed from a preset of the other world (sea floor on land) would float in the sky
    const src = pick && BACKDROPS[pick] && !!BACKDROPS[pick].underwater === !!style.underwater ? BACKDROPS[pick] : style;
    bands[b] = src.bands[b];
    if (src !== style) for (const k of ['fireflies', 'aurora', 'shimmer', 'fish', 'bubbles'] as const) if (src.life[k]) life[k] = true;
  }
  return {
    style, bands, tint: { ...o.tint }, height: o.height ?? 1, clouds: o.clouds ?? style.clouds, seed: o.seed ?? 7,
    life: o.life === false ? {} : life, depth: o.depth !== false,
  };
}

/** How much the painting of a band is already mixed with the haze colour, on average (the shader re-hazes it live). */
export function bandHaze(layers: BackdropLayer[]) {
  return layers.length ? layers.reduce((s, l) => s + (l.haze ?? 0), 0) / layers.length : 0;
}
