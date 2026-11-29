import { Noise2D, rng } from './util';
import type { BackdropOptions, Season } from './types';

export type LayerKind = 'mountains' | 'hills' | 'trees' | 'dunes' | 'mesas' | 'ice' | 'sea' | 'ground' | 'rays' | 'kelp' | 'reef' | 'volcano' | 'grass' | 'rocks' | 'houses' | 'cliffs';
export type TreeKind = 'conifer' | 'broadleaf' | 'acacia' | 'palm' | 'jungle' | 'cactus' | 'reeds' | 'shrub' | 'birch';
/** The three depths a backdrop is painted in; each is its own texture, so each can drift, sway and haze on its own. */
export type Band = 'far' | 'mid' | 'near';
export const BANDS: Band[] = ['far', 'mid', 'near'];
export const BAND_NAMES: Record<Band, string> = { far: 'Far away', mid: 'Middle', near: 'Close up' };

export interface BackdropLayer {
  kind: LayerKind;
  /** height above the horizon line as a fraction of canvas height (positive = higher) */
  at: number;
  amp?: number;
  color: string;
  haze?: number;
  tree?: TreeKind;
  density?: number;
  size?: number;
  snow?: number;
  seed?: number;
  freq?: number;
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

export interface BackdropStyle {
  id: string;
  name: string;
  emoji: string;
  haze: string;
  bands: Record<Band, BackdropLayer[]>;
  clouds: number;
  life: BackdropLife;
  underwater?: boolean;
}

const L = (kind: LayerKind, at: number, color: string, o: Partial<BackdropLayer> = {}): BackdropLayer => ({ kind, at, color, ...o });

export const BACKDROPS: Record<string, BackdropStyle> = {
  meadow: { id: 'meadow', name: 'Rolling hills', emoji: '🌾', haze: '#b9d3e6', clouds: 0.7, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('mountains', 0.2, '#7d8fa8', { amp: 0.12, haze: 0.6, snow: 0.25 })],
    mid: [L('hills', 0.1, '#7f9d6a', { amp: 0.05, haze: 0.45 }), L('trees', 0.06, '#4f6e3f', { tree: 'broadleaf', density: 0.5, size: 0.05, haze: 0.3 })],
    near: [L('hills', 0.02, '#6f9a4f', { amp: 0.03, haze: 0.15 }), L('trees', 0.012, '#4f7436', { tree: 'shrub', density: 0.25, size: 0.035, haze: 0.08 }), L('ground', -0.02, '#679247'), L('grass', -0.012, '#7aa44d', { density: 1, size: 0.03 })],
  } },
  forest: { id: 'forest', name: 'Deciduous forest', emoji: '🍂', haze: '#b7cfdf', clouds: 0.6, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('mountains', 0.22, '#8394ab', { amp: 0.1, haze: 0.62 }), L('hills', 0.13, '#6d8a62', { amp: 0.05, haze: 0.45 })],
    mid: [L('trees', 0.1, '#56714a', { tree: 'broadleaf', density: 1, size: 0.06, haze: 0.35 })],
    near: [L('trees', 0.05, '#3e5a33', { tree: 'broadleaf', density: 1.2, size: 0.085, haze: 0.15 }), L('trees', 0.02, '#46642f', { tree: 'birch', density: 0.35, size: 0.12, haze: 0.05 }), L('ground', -0.02, '#4c6233'), L('grass', -0.014, '#5d7a3a', { density: 0.6, size: 0.025 })],
  } },
  taiga: { id: 'taiga', name: 'Boreal taiga', emoji: '🌲', haze: '#c4d4e0', clouds: 0.55, life: { flock: 'geese', aurora: true }, bands: {
    far: [L('mountains', 0.26, '#8d9cb0', { amp: 0.16, haze: 0.55, snow: 0.55 })],
    mid: [L('mountains', 0.14, '#6f8296', { amp: 0.08, haze: 0.4, snow: 0.2, seed: 5 }), L('trees', 0.09, '#3d5a4f', { tree: 'conifer', density: 1.6, size: 0.07, haze: 0.35 })],
    near: [L('trees', 0.04, '#24402f', { tree: 'conifer', density: 1.4, size: 0.1, haze: 0.12 }), L('trees', 0.015, '#4a6a3a', { tree: 'birch', density: 0.2, size: 0.1, haze: 0.05 }), L('ground', -0.02, '#3f5a3a')],
  } },
  mountains: { id: 'mountains', name: 'Alpine peaks', emoji: '🏔️', haze: '#c9daea', clouds: 0.45, life: { flock: 'soarers' }, bands: {
    far: [L('mountains', 0.36, '#97a6bb', { amp: 0.24, haze: 0.5, snow: 0.6, freq: 1.4 })],
    mid: [L('mountains', 0.22, '#7d8ea3', { amp: 0.16, haze: 0.35, snow: 0.45, seed: 9 }), L('trees', 0.08, '#35553f', { tree: 'conifer', density: 1.2, size: 0.07, haze: 0.25 })],
    near: [L('hills', 0.03, '#5d7f48', { amp: 0.03, haze: 0.1 }), L('rocks', 0.0, '#8a8a86', { density: 0.35, size: 0.035, haze: 0.08 }), L('ground', -0.02, '#5a7a45'), L('grass', -0.013, '#6f9050', { density: 0.5, size: 0.022 })],
  } },
  savanna: { id: 'savanna', name: 'Savanna plains', emoji: '🦒', haze: '#e7dcc0', clouds: 0.45, life: { flock: 'soarers', shimmer: true }, bands: {
    far: [L('mountains', 0.14, '#a99bab', { amp: 0.06, haze: 0.62, freq: 0.6 }), L('volcano', 0.16, '#9b8f9e', { amp: 0.12, haze: 0.55 })],
    mid: [L('hills', 0.05, '#c2ae6e', { amp: 0.015, haze: 0.35 }), L('trees', 0.04, '#5a5530', { tree: 'acacia', density: 0.22, size: 0.07, haze: 0.25 })],
    near: [L('trees', 0.015, '#4f4a28', { tree: 'acacia', density: 0.08, size: 0.13, haze: 0.08, seed: 3 }), L('ground', -0.02, '#bba35f'), L('grass', -0.012, '#c9b267', { density: 1.3, size: 0.035 })],
  } },
  rainforest: { id: 'rainforest', name: 'Rainforest canopy', emoji: '🦜', haze: '#bfd6cc', clouds: 0.8, life: { flock: 'parrots', fireflies: true }, bands: {
    far: [L('mountains', 0.3, '#7e9a94', { amp: 0.18, haze: 0.6, freq: 2.2 })],
    mid: [L('trees', 0.16, '#4c7457', { tree: 'jungle', density: 1, size: 0.07, haze: 0.45 }), L('trees', 0.08, '#2f5a36', { tree: 'jungle', density: 1, size: 0.1, haze: 0.2 })],
    near: [L('trees', 0.05, '#2b4f2c', { tree: 'palm', density: 0.25, size: 0.16, haze: 0.08 }), L('ground', -0.02, '#2f4f2a'), L('grass', -0.014, '#3f6a33', { density: 0.9, size: 0.04 })],
  } },
  desert: { id: 'desert', name: 'Desert mesas', emoji: '🌵', haze: '#f0dcc0', clouds: 0.2, life: { flock: 'soarers', shimmer: true }, bands: {
    far: [L('mesas', 0.17, '#c98b62', { amp: 0.12, haze: 0.45 })],
    mid: [L('mountains', 0.1, '#d0a07a', { amp: 0.05, haze: 0.4, freq: 0.7 }), L('dunes', 0.05, '#ddb27c', { amp: 0.03, haze: 0.25 })],
    near: [L('trees', 0.03, '#6f7a4a', { tree: 'cactus', density: 0.18, size: 0.08, haze: 0.15 }), L('rocks', 0.0, '#b9825a', { density: 0.25, size: 0.03, haze: 0.1 }), L('ground', -0.02, '#d6a670')],
  } },
  arctic: { id: 'arctic', name: 'Polar ice', emoji: '🧊', haze: '#d9e6ee', clouds: 0.5, life: { flock: 'gulls', aurora: true }, bands: {
    far: [L('mountains', 0.2, '#b9c8d6', { amp: 0.12, haze: 0.45, snow: 1 })],
    mid: [L('ice', 0.08, '#dce9f1', { amp: 0.06, haze: 0.25 }), L('sea', 0.03, '#5e8aa3', { haze: 0.25 })],
    near: [L('ice', 0.02, '#eef5f9', { amp: 0.025, haze: 0.05, seed: 4 }), L('ground', -0.02, '#e6eef3')],
  } },
  wetland: { id: 'wetland', name: 'Marshland', emoji: '🦩', haze: '#c8d8d6', clouds: 0.75, life: { flock: 'geese', fireflies: true }, bands: {
    far: [L('hills', 0.12, '#87a08f', { amp: 0.04, haze: 0.55 })],
    mid: [L('trees', 0.08, '#4f6d50', { tree: 'broadleaf', density: 0.7, size: 0.05, haze: 0.35 }), L('sea', 0.03, '#7aa4a5', { haze: 0.3 })],
    near: [L('trees', 0.035, '#6b7f45', { tree: 'reeds', density: 2.5, size: 0.05, haze: 0.08 }), L('ground', -0.02, '#5d7240'), L('grass', -0.012, '#7a8e4c', { density: 1.4, size: 0.04 })],
  } },
  coast: { id: 'coast', name: 'Sea coast', emoji: '🌊', haze: '#cfe2ee', clouds: 0.55, life: { flock: 'gulls' }, bands: {
    far: [L('mountains', 0.1, '#8fa2b8', { amp: 0.05, haze: 0.55, freq: 0.5 })],
    mid: [L('sea', 0.04, '#3f7fa6', { haze: 0.15 }), L('cliffs', 0.03, '#7b6e60', { amp: 0.11, haze: 0.2 })],
    near: [L('rocks', 0.0, '#77746e', { density: 0.3, size: 0.03, haze: 0.06 }), L('ground', -0.02, '#d8c08b')],
  } },
  garden: { id: 'garden', name: 'Neighbourhood', emoji: '🏡', haze: '#c6dbea', clouds: 0.6, life: { flock: 'songbirds', fireflies: true }, bands: {
    far: [L('hills', 0.12, '#8ba67e', { amp: 0.04, haze: 0.5 })],
    mid: [L('houses', 0.07, '#b9a690', { density: 0.5, size: 0.06, haze: 0.3 }), L('trees', 0.08, '#5a7b4b', { tree: 'broadleaf', density: 0.8, size: 0.06, haze: 0.35 })],
    near: [L('trees', 0.035, '#4a6b3a', { tree: 'shrub', density: 1.2, size: 0.04, haze: 0.1 }), L('ground', -0.02, '#679247'), L('grass', -0.013, '#76a04a', { density: 0.8, size: 0.022 })],
  } },
  underwater: { id: 'underwater', name: 'Open ocean', emoji: '🐠', haze: '#2f7ea0', clouds: 0, underwater: true, life: { fish: true, bubbles: true }, bands: {
    far: [L('rays', 0, '#e6fbff'), L('reef', 0.1, '#2f6f86', { amp: 0.06, haze: 0.55 })],
    mid: [L('kelp', 0.18, '#2d6a5a', { density: 0.6, size: 0.3, haze: 0.5 })],
    near: [L('reef', 0.03, '#3d6e74', { amp: 0.04, haze: 0.3, seed: 3 }), L('ground', -0.02, '#c9b98d')],
  } },
  kelp: { id: 'kelp', name: 'Kelp forest', emoji: '🦦', haze: '#2b6c7a', clouds: 0, underwater: true, life: { fish: true, bubbles: true }, bands: {
    far: [L('rays', 0, '#e0f6ef'), L('kelp', 0.45, '#305f4c', { density: 1.2, size: 0.55, haze: 0.55 })],
    mid: [L('reef', 0.06, '#335a5d', { amp: 0.05, haze: 0.4 })],
    near: [L('kelp', 0.5, '#3b6a3f', { density: 0.7, size: 0.65, haze: 0.25, seed: 4 }), L('ground', -0.02, '#8a8a72')],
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
  const ls = layers.filter((l) => l.kind !== 'rays');
  return ls.length ? ls.reduce((s, l) => s + (l.haze ?? 0), 0) / ls.length : 0;
}

function rgbOf(c: string): [number, number, number] {
  const p = parseInt(c.slice(1), 16);
  return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
}
const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function mixHex(a: string, b: string, t: number) {
  const pa = rgbOf(a), pb = rgbOf(b);
  return toHex(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t);
}
function shade(hex: string, k: number) {
  const p = rgbOf(hex);
  return toHex(p[0] * k, p[1] * k, p[2] * k);
}

const DECIDUOUS = new Set<TreeKind>(['broadleaf', 'birch', 'shrub']);
const AUTUMN = ['#b5562a', '#d08a2c', '#c9a43a', '#9c3d26', '#a8782c', '#7d6a2e'];
const BLOSSOM = ['#f4c6d6', '#fbe9ef', '#f7d2b8'];
const SNOW = '#eef3f7';

export interface PaintOptions {
  /** the horizon as a fraction of the canvas height from the top */
  horizon: number;
  seed: number;
  /** the haze colour distant layers are mixed toward */
  haze: string;
  season?: Season;
  /** 0..1 snow lying on the land, as on the terrain */
  snow?: number;
  /** a colour the whole band leans toward */
  tint?: string;
  /** scales the height of hills, mountains, cliffs and kelp */
  height?: number;
  /** the colour of the diorama's own ground along the back wall, so the painted ground meets it */
  ground?: string;
  /** mark open water with alpha 250 so the shader can make it glint */
  flagSea?: boolean;
  /** clear the canvas first (false paints on top of what is there) */
  clear?: boolean;
}

/**
 * Paints layers of landscape (alpha = land) into a canvas. The sky is drawn live by the backdrop
 * shader so it can follow the time of day.
 */
export function paintLand(canvas: HTMLCanvasElement, layers: BackdropLayer[], o: PaintOptions) {
  const ctx = canvas.getContext('2d', { willReadFrequently: !!o.flagSea })!;
  const W = canvas.width, H = canvas.height;
  if (o.clear !== false) ctx.clearRect(0, 0, W, H);
  const seed = o.seed, season = o.season ?? 'summer', snow = o.snow ?? 0, hk = o.height ?? 1;
  const N = new Noise2D(seed);
  const hy = o.horizon * H;
  const ridge = (x: number, base: number, amp: number, freq: number, s: number, rough = 1) => {
    const u = x / W;
    return base - amp * H * (0.55 + 0.45 * N.fbm(u * 6 * freq + s * 13.7, s * 3.1, 4) + 0.35 * rough * N.ridged(u * 3 * freq + s, s * 1.7, 3) - 0.3);
  };
  for (const layer of layers) {
    let own = layer.color;
    if (layer.kind === 'ground' && o.ground) own = mixHex(own, o.ground, 0.7);
    if (o.tint) own = mixHex(own, o.tint, 0.5);
    if (season === 'autumn' && (layer.kind === 'hills' || layer.kind === 'grass' || (layer.kind === 'trees' && layer.tree === 'reeds'))) own = mixHex(own, '#b09a4a', 0.35);
    if (snow > 0 && (layer.kind === 'hills' || layer.kind === 'ground' || layer.kind === 'grass')) own = mixHex(own, SNOW, snow * 0.8);
    else if (snow > 0 && (layer.kind === 'dunes' || layer.kind === 'mesas' || layer.kind === 'cliffs' || layer.kind === 'rocks')) own = mixHex(own, SNOW, snow * 0.3);
    const hz = (c: string) => (layer.haze ? mixHex(c, o.haze, layer.haze) : c);
    const chex = hz(own);
    const base = hy - layer.at * H;
    const s = (layer.seed ?? 0) + seed * 0.37 + layer.at * 10;
    const R = rng(Math.floor((layer.seed ?? 1) * 997 + seed * 31 + layer.at * 1000));
    ctx.save();
    switch (layer.kind) {
      case 'ground': {
        const g = ctx.createLinearGradient(0, base, 0, H);
        g.addColorStop(0, shade(chex, 1.08));
        g.addColorStop(0.5, shade(chex, 0.92));
        g.addColorStop(1, shade(chex, 0.7));
        ctx.fillStyle = g;
        ctx.fillRect(0, base, W, H - base);
        // painted dabs so the lower walls read as brushwork rather than a flat colour
        const dabs = Math.round(2600 * W / 4096);
        for (let i = 0; i < dabs; i++) {
          const y = base + Math.pow(R(), 0.8) * (H - base);
          ctx.fillStyle = shade(chex, 0.78 + R() * 0.38);
          ctx.globalAlpha = 0.18 + R() * 0.2;
          ctx.beginPath();
          ctx.ellipse(R() * W, y, 6 + R() * 18, 2 + R() * 4, (R() - 0.5) * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'mountains':
      case 'hills':
      case 'volcano': {
        const amp = (layer.amp ?? 0.08) * hk, freq = layer.freq ?? 1;
        const pts: [number, number][] = [];
        for (let x = 0; x <= W; x += 4) {
          let y: number;
          if (layer.kind === 'hills') y = base - amp * H * (0.5 + 0.5 * Math.sin(x / W * Math.PI * 5 * freq + s) * 0.6 + 0.4 * N.fbm(x / W * 4 + s, s, 3));
          else if (layer.kind === 'volcano') {
            const cx = W * (0.3 + 0.4 * ((s * 7.3) % 1));
            const d = Math.abs(x - cx) / (W * 0.12);
            y = base - amp * H * Math.max(0, 1 - Math.pow(d, 1.25)) * (d < 0.12 ? 0.92 : 1) - 0.01 * H * N.noise(x / W * 30, s);
          } else y = ridge(x, base, amp, freq, s);
          pts.push([x, y]);
        }
        const g = ctx.createLinearGradient(0, base - amp * H * 1.6, 0, base + 0.05 * H);
        g.addColorStop(0, shade(chex, 1.08));
        g.addColorStop(1, shade(chex, 0.9));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (const [x, y] of pts) ctx.lineTo(x, y);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        // sunlit and shaded flanks: a soft light down one side of every ridge
        if (layer.kind === 'mountains') {
          ctx.save(); ctx.clip();
          ctx.fillStyle = '#ffffff';
          const reach = Math.max(8, Math.round(W / 4 / 40));
          for (let i = reach; i < pts.length - reach; i++) {
            let peak = true;
            for (let k = i - reach; k <= i + reach && peak; k++) if (pts[k][1] < pts[i][1]) peak = false;
            if (!peak) continue;
            const [px, py] = pts[i], d = base + 0.02 * H - py;
            const g = ctx.createLinearGradient(px, py, px - d * 0.6, py + d * 0.4);
            g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - d * 1.1, base + 0.02 * H); ctx.lineTo(px - d * 0.15, base + 0.02 * H); ctx.fill();
          }
          ctx.restore();
        }
        const snowK = Math.min(1, (layer.snow ?? 0) + snow * 0.5);
        if (snowK > 0 && layer.kind !== 'hills') {
          ctx.save();
          ctx.clip();
          const snowLine = base - amp * H * (1.25 - snowK * 0.75);
          ctx.fillStyle = mixHex('#ffffff', o.haze, (layer.haze ?? 0) * 0.5);
          ctx.beginPath();
          ctx.moveTo(0, snowLine);
          for (let x = 0; x <= W; x += 6) ctx.lineTo(x, snowLine + (N.noise(x / W * 40, s) * 0.5 + 0.5) * 0.035 * H + Math.max(0, Math.sin(x / 23)) * 0.006 * H);
          ctx.lineTo(W, 0); ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'dunes': {
        const amp = (layer.amp ?? 0.03) * hk;
        for (let pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass ? shade(chex, 1.12) : shade(chex, 0.92);
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 4) {
            const ph = x / W * Math.PI * 9 + s;
            const y = base - amp * H * (0.6 + 0.4 * Math.sin(ph) + 0.2 * N.noise(x / W * 6, s)) + (pass ? 0.012 * H * Math.max(0, Math.cos(ph)) : 0);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W, H);
          ctx.fill();
        }
        break;
      }
      case 'mesas': {
        const amp = (layer.amp ?? 0.1) * hk;
        ctx.fillStyle = chex;
        let x = 0;
        while (x < W) {
          const w = (0.04 + R() * 0.12) * W, gap = (0.03 + R() * 0.12) * W;
          const top = base - amp * H * (0.5 + R() * 0.6);
          const slope = 0.012 * W;
          ctx.fillStyle = chex;
          ctx.beginPath();
          ctx.moveTo(x, base + 0.02 * H);
          ctx.lineTo(x + slope, top + 0.01 * H);
          ctx.lineTo(x + slope * 1.6, top);
          ctx.lineTo(x + w - slope * 1.6, top);
          ctx.lineTo(x + w - slope, top + 0.01 * H);
          ctx.lineTo(x + w, base + 0.02 * H);
          ctx.fill();
          // the shaded face and the strata stripes
          ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#5a2f1a';
          ctx.beginPath(); ctx.moveTo(x + w * 0.62, top); ctx.lineTo(x + w - slope * 1.6, top); ctx.lineTo(x + w, base + 0.02 * H); ctx.lineTo(x + w * 0.66, base + 0.02 * H); ctx.fill();
          ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff';
          for (let k = 1; k < 4; k++) ctx.fillRect(x + slope * 1.2, top + (base - top) * k / 4.2, w - slope * 2.4, 0.004 * H);
          if (snow > 0) { ctx.globalAlpha = snow * 0.9; ctx.fillRect(x + slope * 1.6, top, w - slope * 3.2, 0.008 * H); }
          ctx.restore();
          x += w + gap;
        }
        ctx.fillStyle = chex;
        ctx.fillRect(0, base, W, H - base);
        break;
      }
      case 'cliffs': {
        // headlands: land rising gently from inland to a sheer face where it meets the sea
        const amp = (layer.amp ?? 0.1) * hk;
        for (const [x0, x1, k, face] of [[0.6, 0.88, 1, 1], [0.06, 0.22, 0.65, -1]] as const) {
          const a = x0 * W, b = x1 * W;
          const pts: [number, number][] = [];
          for (let x = a; x <= b; x += 3) {
            const t = (x - a) / (b - a), u = face > 0 ? t : 1 - t;
            const rise = Math.pow(Math.min(1, u / 0.6), 0.7) * Math.min(1, (1 - u) / 0.035);
            const rough = 0.75 + 0.25 * N.fbm(x / W * 25 + s, s, 4) + 0.12 * N.ridged(x / W * 60, s, 2);
            pts.push([x, base + 0.01 * H - amp * k * H * rise * rough]);
          }
          ctx.fillStyle = chex;
          ctx.beginPath(); ctx.moveTo(a, base + 0.03 * H);
          for (const [x, y] of pts) ctx.lineTo(x, y);
          ctx.lineTo(b, base + 0.03 * H); ctx.fill();
          ctx.save(); ctx.clip();
          // the sea-facing face in shadow, and strata across it
          const fx = face > 0 ? b : a;
          ctx.fillStyle = shade(chex, 0.72); ctx.globalAlpha = 0.6;
          ctx.fillRect(face > 0 ? fx - (b - a) * 0.06 : fx, base - amp * H * 1.4, (b - a) * 0.06, amp * H * 1.5);
          ctx.globalAlpha = 0.22; ctx.fillStyle = shade(chex, 0.6);
          for (let k2 = 1; k2 < 5; k2++) ctx.fillRect(a, base - amp * k * H * k2 / 5.5, b - a, 0.004 * H);
          ctx.globalAlpha = 1; ctx.fillStyle = hz(season === 'winter' ? SNOW : season === 'autumn' ? '#8c8a4a' : '#6f8a4a');
          ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y + 0.01 * H); for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] - 2); ctx.fill();
          ctx.restore();
          // surf breaking at the foot of the face
          ctx.globalAlpha = 0.75; ctx.fillStyle = '#ffffff';
          for (let k2 = 0; k2 < 24; k2++) { const x = fx + face * R() * (b - a) * 0.08; ctx.fillRect(x - 4, base + (R() - 0.3) * 0.012 * H, 3 + R() * 10, 1.5); }
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'ice': {
        const amp = (layer.amp ?? 0.05) * hk;
        let x = -20;
        while (x < W) {
          const w = (0.06 + R() * 0.2) * W;
          const top = base - amp * H * (0.4 + R() * 0.8);
          ctx.fillStyle = chex;
          ctx.fillRect(x, top, w, base - top + 0.02 * H);
          ctx.fillStyle = mixHex(chex, '#7fb2d4', 0.45);
          ctx.fillRect(x + w * 0.65, top + 0.004 * H, w * 0.35, base - top);
          x += w + R() * 0.03 * W;
        }
        break;
      }
      case 'sea': {
        const g = ctx.createLinearGradient(0, base, 0, base + 0.06 * H);
        g.addColorStop(0, shade(chex, 1.15));
        g.addColorStop(1, chex);
        ctx.fillStyle = g;
        ctx.fillRect(0, base, W, H - base);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 160; i++) ctx.fillRect(R() * W, base + R() * 0.05 * H, 6 + R() * 30, 1.5);
        ctx.globalAlpha = 1;
        if (o.flagSea) {
          const y0 = Math.max(0, Math.floor(base)), h = Math.ceil(H - y0);
          if (h > 0) {
            const img = ctx.getImageData(0, y0, W, h);
            for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > 240) img.data[i] = 250;
            ctx.putImageData(img, 0, y0);
          }
        }
        break;
      }
      case 'trees': {
        const kind = layer.tree ?? 'broadleaf';
        const n = Math.floor((layer.density ?? 1) * W / (H * (layer.size ?? 0.06)) * 0.9);
        const sz = (layer.size ?? 0.06) * H;
        const bare = season === 'winter' && DECIDUOUS.has(kind);
        let mass = own;
        if (season === 'autumn' && DECIDUOUS.has(kind)) mass = mixHex(own, '#8f6a34', 0.45);
        if (season === 'spring' && DECIDUOUS.has(kind)) mass = mixHex(own, '#8cc760', 0.25);
        if (bare) mass = mixHex(own, '#6f6258', 0.6);
        if (snow > 0 && !bare && kind !== 'reeds') mass = mixHex(mass, SNOW, snow * 0.15);
        ctx.fillStyle = hz(mass);
        // a filled band under the trees so the forest reads as a mass
        if (kind === 'conifer' || kind === 'jungle' || kind === 'broadleaf') ctx.fillRect(0, base - sz * (bare ? 0.12 : 0.25), W, H - base + sz * (bare ? 0.12 : 0.25));
        for (let i = 0; i < n; i++) {
          const x = (i + R() * 0.9) * (W / n);
          const k = 0.7 + R() * 0.6;
          const y = base + R() * sz * 0.2;
          let c = mass;
          if (season === 'autumn' && DECIDUOUS.has(kind)) c = mixHex(own, AUTUMN[Math.floor(R() * AUTUMN.length)], 0.7);
          ctx.fillStyle = shade(hz(c), 0.88 + R() * 0.24);
          if (bare) drawBareTree(ctx, x, y, sz * k, R, snow, hz(SNOW));
          else drawTree(ctx, kind, x, y, sz * k, R);
          if (season === 'spring' && DECIDUOUS.has(kind) && R() < 0.35) dots(ctx, x, y - sz * k * 0.62, sz * k * 0.3, hz(BLOSSOM[Math.floor(R() * BLOSSOM.length)]), R);
          if (snow > 0.3 && kind === 'conifer') { ctx.save(); ctx.fillStyle = hz(SNOW); ctx.globalAlpha = snow; snowCaps(ctx, x, y, sz * k); ctx.restore(); }
        }
        break;
      }
      case 'grass': {
        // tufts along the near edge, so the painted ground ends in a fringe rather than a ruled line
        const sz = (layer.size ?? 0.03) * H, n = Math.floor((layer.density ?? 1) * W / 7);
        ctx.strokeStyle = chex; ctx.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const x = R() * W, y = base + R() * sz * 0.6, h = sz * (0.4 + R() * 0.7);
          ctx.strokeStyle = shade(chex, 0.8 + R() * 0.4);
          ctx.lineWidth = 1 + R() * 1.5;
          for (let k = 0; k < 3; k++) {
            const lean = (R() - 0.5) * h * 0.8;
            ctx.beginPath(); ctx.moveTo(x + k * 2, y); ctx.quadraticCurveTo(x + k * 2 + lean * 0.3, y - h * 0.6, x + k * 2 + lean, y - h); ctx.stroke();
          }
        }
        break;
      }
      case 'rocks': {
        const sz = (layer.size ?? 0.03) * H, n = Math.floor((layer.density ?? 0.3) * W / (sz * 4));
        for (let i = 0; i < n; i++) {
          const x = R() * W, w = sz * (0.6 + R() * 1.2), h = w * (0.45 + R() * 0.3), y = base + R() * sz * 0.5;
          ctx.fillStyle = shade(chex, 0.85 + R() * 0.2);
          ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = shade(chex, 1.18); ctx.globalAlpha = 0.6;
          ctx.beginPath(); ctx.ellipse(x - w * 0.2, y - h * 0.55, w * 0.45, h * 0.3, -0.2, 0, Math.PI * 2); ctx.fill();
          if (snow > 0.3) { ctx.fillStyle = hz(SNOW); ctx.globalAlpha = snow; ctx.beginPath(); ctx.ellipse(x, y - h * 0.8, w * 0.7, h * 0.25, 0, 0, Math.PI * 2); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'houses': {
        const sz = (layer.size ?? 0.06) * H;
        const walls = ['#d9cbb4', '#c9b7a0', '#e0d6c4', '#b8c3c9', '#d7b9a0'], roofs = ['#8a4f3c', '#5f5a5a', '#7a5a46', '#6e3f35'];
        let x = R() * sz * 2;
        while (x < W) {
          const w = sz * (1 + R() * 0.8), h = sz * (0.55 + R() * 0.35), y = base + R() * sz * 0.1;
          ctx.fillStyle = hz(mixHex(walls[Math.floor(R() * walls.length)], own, 0.3));
          ctx.fillRect(x, y - h, w, h);
          ctx.fillStyle = hz(roofs[Math.floor(R() * roofs.length)]);
          ctx.beginPath(); ctx.moveTo(x - w * 0.08, y - h); ctx.lineTo(x + w / 2, y - h - sz * (0.35 + R() * 0.2)); ctx.lineTo(x + w * 1.08, y - h); ctx.fill();
          ctx.fillStyle = hz('#4d5a66');
          for (let k = 0; k < 2; k++) ctx.fillRect(x + w * (0.2 + k * 0.42), y - h * 0.7, w * 0.16, h * 0.22);
          if (season === 'winter' && snow > 0) { ctx.fillStyle = hz(SNOW); ctx.beginPath(); ctx.moveTo(x - w * 0.08, y - h); ctx.lineTo(x + w / 2, y - h - sz * 0.4); ctx.lineTo(x + w * 1.08, y - h); ctx.lineTo(x + w / 2, y - h - sz * 0.3); ctx.fill(); }
          x += w + sz * (0.6 + R() * 3.5) / (layer.density ?? 0.5);
        }
        break;
      }
      case 'kelp': {
        const n = Math.floor((layer.density ?? 1) * 40);
        const sz = (layer.size ?? 0.4) * H * hk;
        const px = W / 4096;
        ctx.strokeStyle = chex;
        ctx.fillStyle = chex;
        ctx.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const x = R() * W;
          const hgt = sz * (0.6 + R() * 0.6);
          ctx.lineWidth = (3 + R() * 4) * px;
          ctx.beginPath();
          ctx.moveTo(x, base + 0.02 * H);
          for (let k = 1; k <= 12; k++) {
            const t = k / 12;
            ctx.lineTo(x + Math.sin(t * 6 + i) * 10 * px * t, base - hgt * t);
          }
          ctx.stroke();
          for (let k = 2; k < 12; k += 2) {
            const t = k / 12, bx = x + Math.sin(t * 6 + i) * 10 * px * t, by = base - hgt * t;
            ctx.beginPath(); ctx.ellipse(bx + 6 * px, by, 9 * px, 3 * px, -0.6, 0, Math.PI * 2); ctx.fill();
          }
        }
        break;
      }
      case 'reef': {
        const amp = (layer.amp ?? 0.05) * hk;
        ctx.fillStyle = chex;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) ctx.lineTo(x, base - amp * H * (0.4 + 0.6 * Math.abs(N.fbm(x / W * 14 + s, s, 4))) - (N.noise(x / 9, s) > 0.6 ? 0.01 * H : 0));
        ctx.lineTo(W, H);
        ctx.fill();
        break;
      }
      case 'rays': {
        for (let i = 0; i < 14; i++) {
          const x = R() * W, w = (30 + R() * 90) * W / 4096, sl = (R() - 0.5) * 0.4;
          const g = ctx.createLinearGradient(0, 0, 0, hy);
          g.addColorStop(0, 'rgba(230,251,255,0.32)');
          g.addColorStop(1, 'rgba(230,251,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w * 2.2 + sl * hy, hy); ctx.lineTo(x + sl * hy, hy);
          ctx.fill();
        }
        break;
      }
    }
    ctx.restore();
  }
}

function dots(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, R: () => number) {
  ctx.save();
  ctx.fillStyle = color;
  for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(x + (R() - 0.5) * r * 2.2, y + (R() - 0.5) * r * 1.6, Math.max(1, r * 0.09), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function snowCaps(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const w = s * 0.32;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const ty = y - s * (0.25 + k * 0.22), bw = w * (1 - k * 0.2) * 0.55;
    ctx.moveTo(x - bw, ty + s * 0.05); ctx.lineTo(x, ty - s * 0.08); ctx.lineTo(x + bw, ty + s * 0.05);
  }
  ctx.fill();
}

/** A deciduous tree in winter: trunk and forking branches. */
function drawBareTree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, R: () => number, snow: number, snowCol: string) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle as string;
  ctx.lineCap = 'round';
  const branch = (x0: number, y0: number, len: number, ang: number, w: number, depth: number) => {
    const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (snow > 0.3 && depth < 2) { ctx.save(); ctx.strokeStyle = snowCol; ctx.globalAlpha = snow * 0.8; ctx.lineWidth = w * 0.5; ctx.beginPath(); ctx.moveTo(x0, y0 - w * 0.4); ctx.lineTo(x1, y1 - w * 0.4); ctx.stroke(); ctx.restore(); }
    if (depth <= 0) return;
    const n = 2 + (R() < 0.4 ? 1 : 0);
    for (let k = 0; k < n; k++) branch(x1, y1, len * (0.55 + R() * 0.2), ang + (k - (n - 1) / 2) * (0.45 + R() * 0.3), w * 0.6, depth - 1);
  };
  branch(x, y, s * 0.35, (R() - 0.5) * 0.1, Math.max(1, s * 0.05), 3);
  ctx.restore();
}

function drawTree(ctx: CanvasRenderingContext2D, kind: TreeKind, x: number, y: number, s: number, R: () => number) {
  ctx.beginPath();
  switch (kind) {
    case 'conifer': {
      const w = s * 0.32;
      for (let k = 0; k < 4; k++) {
        const ty = y - s * (0.25 + k * 0.22), bw = w * (1 - k * 0.2);
        ctx.moveTo(x - bw, ty + s * 0.3); ctx.lineTo(x, ty - s * 0.08); ctx.lineTo(x + bw, ty + s * 0.3);
      }
      ctx.rect(x - s * 0.03, y - s * 0.25, s * 0.06, s * 0.25);
      ctx.fill();
      break;
    }
    case 'broadleaf': case 'shrub': {
      const r = s * (kind === 'shrub' ? 0.32 : 0.28);
      const cy = kind === 'shrub' ? y - r * 0.6 : y - s * 0.62;
      if (kind !== 'shrub') ctx.fillRect(x - s * 0.035, cy, s * 0.07, y - cy);
      for (let k = 0; k < 6; k++) { ctx.moveTo(x, cy); ctx.arc(x + (R() - 0.5) * r * 1.4, cy + (R() - 0.6) * r, r * (0.55 + R() * 0.35), 0, Math.PI * 2); }
      ctx.fill();
      // a lit crown on the sunny side
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff6d0';
      ctx.beginPath(); ctx.arc(x - r * 0.3, cy - r * 0.35, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'birch': {
      ctx.save(); ctx.fillStyle = '#e9e4d6'; ctx.fillRect(x - s * 0.025, y - s * 0.75, s * 0.05, s * 0.75); ctx.restore();
      for (let k = 0; k < 5; k++) { ctx.moveTo(x, y - s * 0.7); ctx.arc(x + (R() - 0.5) * s * 0.3, y - s * (0.7 + R() * 0.25), s * 0.13, 0, Math.PI * 2); }
      ctx.fill();
      break;
    }
    case 'acacia': {
      ctx.fillRect(x - s * 0.025, y - s * 0.6, s * 0.05, s * 0.6);
      ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x - s * 0.25, y - s * 0.62); ctx.lineTo(x + s * 0.25, y - s * 0.62);
      ctx.ellipse(x, y - s * 0.66, s * 0.48, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'palm': {
      ctx.save();
      ctx.lineWidth = s * 0.04;
      ctx.strokeStyle = ctx.fillStyle as string;
      const tx = x + s * 0.15, ty = y - s * 0.95;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.02, y - s * 0.5, tx, ty); ctx.stroke();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * s * 0.25, ty - s * 0.12, tx + Math.cos(a) * s * 0.4, ty + s * 0.1 + Math.abs(Math.sin(a)) * s * 0.05);
        ctx.lineWidth = s * 0.03; ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'jungle': {
      for (let k = 0; k < 5; k++) { ctx.moveTo(x, y); ctx.arc(x + (R() - 0.5) * s * 0.5, y - s * (0.35 + R() * 0.35), s * (0.22 + R() * 0.12), 0, Math.PI * 2); }
      ctx.fill();
      break;
    }
    case 'cactus': {
      const w = s * 0.07;
      ctx.roundRect(x - w, y - s * 0.75, w * 2, s * 0.75, w);
      ctx.roundRect(x - s * 0.22, y - s * 0.55, w * 1.6, s * 0.3, w);
      ctx.roundRect(x - s * 0.22, y - s * 0.32, s * 0.22, w * 1.4, w * 0.5);
      ctx.roundRect(x + s * 0.12, y - s * 0.62, w * 1.6, s * 0.28, w);
      ctx.roundRect(x, y - s * 0.4, s * 0.2, w * 1.4, w * 0.5);
      ctx.fill();
      break;
    }
    case 'reeds': {
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle as string;
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        const bx = x + (R() - 0.5) * s * 0.3;
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx + (R() - 0.5) * s * 0.2, y - s * 0.5, bx + (R() - 0.5) * s * 0.3, y - s * (0.6 + R() * 0.5)); ctx.stroke();
        if (R() > 0.6) { ctx.fillRect(bx - 2, y - s * 0.7, 4, s * 0.12); }
      }
      ctx.restore();
      break;
    }
  }
}

/**
 * Cotton-ball clouds — a nod to the ones glued onto real shoebox dioramas. They tile across the
 * canvas's width, so the shader can drift them round the walls with the wind.
 */
export function paintClouds(canvas: HTMLCanvasElement, amount: number, horizon: number, seed = 3) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (amount <= 0) return;
  const R = rng(seed);
  const n = Math.round(4 + amount * 14);
  for (let i = 0; i < n; i++) {
    const cx = R() * W, cy = (0.08 + R() * (horizon - 0.25)) * H;
    const w = (0.04 + R() * 0.08) * W * (0.6 + amount * 0.6), h = w * (0.22 + R() * 0.12);
    const puffs = 6 + Math.floor(R() * 8);
    for (let k = 0; k < puffs; k++) {
      const px = cx + (R() - 0.5) * w, py = cy + (R() - 0.3) * h * 0.6;
      const r = h * (0.35 + R() * 0.45);
      for (const ox of [-W, 0, W]) {
        if (px + ox + r < 0 || px + ox - r > W) continue;
        const g = ctx.createRadialGradient(px + ox - r * 0.25, py - r * 0.35, r * 0.1, px + ox, py, r);
        g.addColorStop(0, 'rgba(255,255,255,0.98)');
        g.addColorStop(0.6, 'rgba(246,248,252,0.9)');
        g.addColorStop(1, 'rgba(215,224,236,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px + ox, py, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
