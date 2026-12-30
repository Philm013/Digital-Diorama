/*
 * What the building plans share. A plan calls add(part, params, x, y, z, ry) for every part of a building: its front faces
 * +Z, the ground is y = 0 and sizes are metres. Here are ways to move that adder, to raise storeys, halls and towers out
 * of wall panels, and the kinds of setting a plan may offer.
 *
 * License: MIT.
 */
export const Q = Math.PI / 2;
const rad = Math.PI / 180;
export const tan = (deg) => Math.tan(deg * rad);

/** the same adder, moved and then turned: what is added is placed in a corner of the plan with its own front */
export const at = (add, dx, dy = 0, dz = 0, turn = 0) => {
  const c = Math.cos(turn), s = Math.sin(turn);
  return (part, params, x = 0, y = 0, z = 0, ry = 0) => add(part, params, dx + x * c + z * s, dy + y, dz + z * c - x * s, ry + turn);
};
export const many = (n, panel = {}) => Array.from({ length: Math.max(0, Math.round(n)) }, () => panel);
/** fn(place, i) for n places spread evenly along a length, measured from its middle */
export const along = (len, n, fn) => { for (let i = 0; i < n; i++) fn(((i - (n - 1) / 2) * len) / n, i); };
/** the four corners of a rectangle, and the four sides of it: fn(x, z, turn, length) */
export const corners = (W, D, fn) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([a, b], i) => fn((a * W) / 2, (b * D) / 2, i));
export const sides = (W, D, fn) => [[0, D / 2, 0, W], [W / 2, 0, Q, D], [0, -D / 2, Math.PI, W], [-W / 2, 0, -Q, D]].forEach(([x, z, ry, len], i) => fn(x, z, ry, len, i));

// --- the settings a plan may offer -------------------------------------------------------------------------------
export const num = (label, def, min, max, step, describe, unit = 'm') => ({ type: 'range', default: def, min, max, step, unit, label, affects: 'geometry', describe });
export const count = (label, def, min, max, describe) => ({ type: 'range', default: def, min, max, step: 1, label, affects: 'geometry', describe });
export const pick = (label, def, options, describe) => ({ type: 'choice', default: def, options, label, affects: 'geometry', describe });
export const flag = (label, def, describe) => ({ type: 'toggle', default: def, label, affects: 'geometry', describe });
export const words = (label, def, describe) => ({ type: 'text', default: def, label, affects: 'geometry', describe });

export const solid = { surfaceType: 'solid' };
/** a wall panel; `unit` puts a window of window-unit in its opening, with shutters, a flower box or a hood of its own */
function panel(add, { unit, ...p }, x, y, z, ry) {
  if (!unit) return add('configurable-wall-envelope', p, x, y, z, ry);
  const { width, openingScale = 0.4, sillHeight = 0.9, headHeight = 2.15, openingCount = 1 } = p, w = Math.min((width * openingScale) / openingCount, width / openingCount - 0.24), to = at(add, x, y, z, ry);
  add('configurable-wall-envelope', { ...p, surfaceType: 'emptyOpening', openingScale, sillHeight, headHeight, openingCount }, x, y, z, ry);
  along(width, openingCount, (u) => to('window-unit', { colorway: p.colorway, width: w, height: headHeight - sillHeight, depth: p.thickness, ...unit }, u, sillHeight));
}
/** Four sides of wall panels and the corners between them. W and D are outside sizes; panels without a width share what is left. A side of null stays open. */
export function storey(add, { W, D, H, y = 0, T = 0.26, base = {}, front = [{}], right = [{}], back = [{}], left = [{}], trim = 'cornerBoard' }) {
  for (const [panels, len, other, ry] of [[front, W, D, 0], [right, D, W, Q], [back, W, D, Math.PI], [left, D, W, -Q]]) {
    if (!panels) continue;
    const run = len - 2 * T, fixed = panels.reduce((s, p) => s + (p.width || 0), 0), share = (run - fixed) / Math.max(1, panels.filter((p) => !p.width).length), off = other / 2 - T / 2;
    let u = -run / 2;
    for (const p of panels) {
      const w = p.width || share, c = u + w / 2;
      u += w;
      panel(add, { glowChannel: false, ...base, ...p, width: w, height: H, thickness: T }, c * Math.cos(ry) + off * Math.sin(ry), y, off * Math.cos(ry) - c * Math.sin(ry), ry);
    }
  }
  const { colorway, exteriorCladding, interiorLining, unitScale, clad } = base, cx = W / 2 - T / 2, cz = D / 2 - T / 2;
  for (const [x, z, ry, a, b] of [[cx, cz, 0, front, right], [cx, -cz, Q, right, back], [-cx, -cz, Math.PI, back, left], [-cx, cz, -Q, left, front]])
    if (a || b) add('wall-corner-junction', { colorway, exteriorCladding, interiorLining, unitScale, ...(clad ? { clad } : {}), leg: 0, height: H, thickness: T, cornerTrim: trim }, x, y, z, ry);
}

/**
 * A block of storeys: what it stands on, its walls, the floors and stairs inside, and its roof. Each side is a list of
 * panels, or a function that gives each storey's. `ridge` 'z' turns a roof's gable to the front. Returns the eaves' height.
 */
export function block(add, { W, D, H = 2.8, n = 1, y = 0.3, T = 0.26, base, trim, front = [{}], right = [solid], back = [{}], left = [solid], plinth = {}, floor = {}, stair = n > 1, roof, ridge = 'x' }) {
  const cw = base.colorway, own = base.clad ? { clad: base.clad } : {}, on = (side, s) => (typeof side === 'function' ? side(s) : side);
  if (plinth && y > 0.1) add('foundation-base', { type: 'plinth', finish: 'rubble', width: W, depth: D, height: y, colorway: cw, ...plinth });
  const steps = Math.round(H / 0.175), run = 0.26 * (steps - 1), long = D - 2 * T > run + 1.1, sx = W / 2 - T - (long ? 0.62 : 1.2), z0 = long ? D / 2 - T - 0.35 : 0.4;
  for (let s = 0; s < n; s++) {
    storey(add, { W, D, H, y: y + s * H, T, base, trim, front: on(front, s), right: on(right, s), back: on(back, s), left: on(left, s) });
    const well = stair && s ? (long ? { voidType: 'stair', voidX: sx, voidZ: z0 - run + 1.45, voidWidth: 1.12, voidDepth: 2.9 } : { voidType: 'stair', voidX: sx, voidZ: z0 - 1.5, voidWidth: 2.2, voidDepth: 2.9 }) : {};
    if (floor) add('floor-deck', { structure: s ? 'joists' : 'none', width: W - 2 * T, depth: D - 2 * T, colorway: cw, ...well, ...floor }, 0, y + s * H + 0.05);
    if (stair && s < n - 1) add('stair-flight', { layout: long ? 'straight' : 'uShape', rise: H, railing: 'spindles', colorway: cw }, sx, y + s * H + 0.05, z0);
  }
  const top = y + n * H;
  if (roof) add('roof-pitched', { width: ridge === 'z' ? D : W, depth: ridge === 'z' ? W : D, gableCladding: base.exteriorCladding, rafters: false, unitScale: base.unitScale, colorway: cw, ...own, ...roof }, 0, top, 0, ridge === 'z' ? Q : 0);
  return top;
}

/**
 * A hall: gabled ends at the front and back, long walls of panels, and one roof over it that runs along z. `front` and
 * `back` hold the settings of the gable walls. Returns the height of its ridge.
 */
export function hall(add, { W, L, H, y = 0, T = 0.3, pitch = 45, profile = 'gable', base, side = [{}], left = side, right = side, front = {}, back = {}, edge = 'bargeboard', roof = {}, floor, truss }) {
  const rise = profile === 'gambrel' ? W * 0.43 : profile === 'barrel' ? W * 0.3 : tan(pitch) * (W / 2), cw = base.colorway, own = base.clad ? { clad: base.clad } : {}, parapet = edge === 'coping';
  if (floor) add('floor-deck', { structure: 'none', width: W - 0.1, depth: L - 0.1, colorway: cw, ...floor }, 0, y + 0.04);
  const end = { ...base, profile, width: W, eaveHeight: H, rise, thickness: T, edge };
  if (front) add('wall-gable-end', { ...end, opening: 'none', groundOpening: 'none', ...front }, 0, y, L / 2 - T / 2);
  if (back) add('wall-gable-end', { ...end, opening: 'none', groundOpening: 'none', ...back }, 0, y, -L / 2 + T / 2, Math.PI);
  for (const [s, panels] of [[1, right], [-1, left]]) {
    if (!panels) continue;
    const run = L - 2 * T, w = run / panels.length;
    panels.forEach((p, i) => panel(add, { glowChannel: false, ...base, ...p, width: w, height: H, thickness: T }, s * (W / 2 - T / 2), y, -s * (-run / 2 + w * (i + 0.5)), s * Q));
  }
  add('roof-pitched', { form: { gable: 'gable', steepGable: 'gable', gambrel: 'gambrel', barrel: 'barrel' }[profile], width: parapet ? L - 2 * T - 0.02 : L, depth: W, pitch, ...(parapet ? { verge: 0 } : {}), gableInfill: false, rafters: false, gutters: false, unitScale: base.unitScale, colorway: cw, ...own, ...roof }, 0, y + H, 0, Q);
  if (truss) add('roof-truss', { type: 'kingPost', span: W - 2 * T, rise: rise - 0.3, count: Math.max(2, Math.round(L / 3)), spacing: (L - 1.2) / Math.max(1, Math.round(L / 3) - 1), purlins: false, colorway: cw, ...truss }, 0, y + H);
  return y + H + rise;
}

/** A square tower in stages, one above another, a string course round the foot of each. A stage's `all` is on every side; `front` … set one. Returns the height of its walls. */
export function tower(add, { S, T = 0.36, y = 0, base, trim = 'quoins', stages, string = true }) {
  for (const { H, all = [solid], front = all, right = all, back = all, left = all } of stages) {
    storey(add, { W: S, D: S, H, y, T, base, trim, front, right, back, left });
    if (string && y > 1) sides(S, S, (x, z, ry) => add('cornice-trim', { profile: 'string', length: S, colorway: base.colorway, ...(base.trim ? { trim: base.trim } : {}) }, x, y - 0.08, z, ry));
    y += H;
  }
  return y;
}

/** A bay that stands out of a wall: windows on its front and both sides, over `n` storeys, under a small hipped roof. The wall behind it needs an open panel. */
export function bay(add, { w = 2.4, out = 0.8, H, n = 1, y = 0, T = 0.26, base, front = {}, flank = {}, plinth, roof = {} }, x, z, ry = 0) {
  const D = 1 + 2 * T, to = at(add, x, y, z, ry), dz = out - D / 2;
  if (plinth) to('foundation-base', { type: 'plinth', steps: false, colorway: base.colorway, ...plinth, width: w, depth: D, height: y }, 0, -y, dz);
  for (let s = 0; s < n; s++) storey(at(to, 0, 0, dz), { W: w, D, H, y: s * H, T, base, front: [front], right: [flank], left: [flank], back: null, trim: 'cornerBoard' });
  if (roof) to('roof-pitched', { form: 'hip', width: w, depth: D, pitch: 32, overhang: 0.16, gutters: false, rafters: false, colorway: base.colorway, ...(base.clad ? { clad: base.clad } : {}), ...roof }, 0, n * H, dz);
}
/** a dormer on the slope of a roof, `inset` metres up the plan from the eaves at (x, y, z) that face `ry` */
export const dormer = (add, params, x, y, z, ry, pitch, inset) => at(add, x, y, z, ry)('roof-dormer', { roofPitch: pitch, ...params }, 0, 0.18 + inset * tan(pitch), -inset + 0.1);
/** a chimney stack that comes out of a roof beside its ridge */
export const stack = (add, params, x, y, z, ry = 0) => add('chimney-hearth', { mode: 'stack', width: 1, height: 1.9, ...params }, x, y, z, ry);
/** ground laid out round a building: `finish` lawn, gravel, setts, flagstone, soil, sand … */
export const yard = (add, finish, width, depth, x = 0, z = 0, params = {}) => add('floor-deck', { finish, structure: 'none', width, depth, colorway: 'cottage', outside: true, ...params }, x, 0.035, z);
