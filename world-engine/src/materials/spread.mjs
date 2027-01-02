import * as THREE from 'three';
import { CELLS, COMMON, LINES, PIECES, write } from './untile.mjs';

/**
 * Spreads a tile over a surface so that its repeat does not show. How that is done depends on what the tile holds: of
 * loose things patches from all over it are joined where the surface is low; courses of brick and boards slide along and
 * change places; the tiles of a floor are swapped with others of their shape; stones, leaves and flowers stay whole
 * where patches meet; flagstones take the shape their new neighbours leave them; stripes run on from one patch into the
 * next. The shader that does it is the texture app's (untile.mjs). There it patches one material with numbers of its
 * own; here the numbers of every material stand in one table, so that a building whose points name a dozen materials
 * is still one mesh with one shader.
 */

/** Rows of the table of photos.mjs: first what every material has, then how its tile is spread. */
export const ROWS = 16;
const AT = { Patch: 4, Steps: 5, Rows: 6, Set: 7, Grid: 8, Joint: 9, Mode: 10, Clear: 11, Where: 12, Span: 13, Lead: 14, More: 15 };
/** ways (`untileMode.x`) that a surface can show only with the maps that go with them */
export const PARTS = { pieces: 5, cells: 6, lines: 7 };
const LOOSE = 1, STILL = 4;
/** how a loose photograph is spread: ground, rock, plaster, rust */
export const SCATTERED = { way: 'free', soft: 0.3, lift: 0.35, patch: 0.75 };
export const FIXED = { way: 'still' };

/**
 * What a shader has built in, as names to #define. It takes a graphics driver long to build one, the longer the more
 * is in it, and nothing is drawn meanwhile; so a surface has in its shader only the way its own tile is spread (`fitted`
 * are pieces that fit edge to edge, whose joints are closed anew). What has to stay whole is spread as loose things are
 * until its maps are there.
 */
const BUILT = { free: 'PH_FREE', rows: 'PH_ROWS', units: 'PH_UNITS', still: '', pieces: 'PH_FREE PH_PIECES', fitted: 'PH_FREE PH_PIECES PH_FITTED', cells: 'PH_FREE PH_CELLS', lines: 'PH_FREE PH_LINES' };
/** The names for a tile that is spread this way; `loose` as `enter` has it. */
export const builtFor = (way, loose) => (loose || way === 'rows' || way === 'units' ? BUILT[way] : '');
/** The names for a surface that shows any tile of these ways, without the maps that keep things whole. */
export const builtForAll = (ways, loose) => ['free', 'rows', 'units'].filter((way) => ways.some((w) => w === way || (way === 'free' && BUILT[w].startsWith('PH_FREE')))).map((way) => builtFor(way, loose)).join(' ');
export const defining = (names) => names.filter(Boolean).map((name) => `#define ${name}\n`).join('');
/** The way a tile is spread, by all that is known of it (`shift`) or by the row of its material in the library. */
export const wayIn = (shift) => (shift.fitted ? 'fitted' : shift.way);
export const wayOf = (m) => (m.shift ? wayIn(m.shift) : m.way ?? m.parts ?? (m.laid || m.grain ? 'still' : 'free'));

const numbers = (() => {
  const u = Object.fromEntries(['Patch', 'Steps', 'Rows', 'Set', 'Grid', 'Clear', 'Mode', 'Tone', 'Joint', 'Lead', 'Span'].map((k) => [`untile${k}`, { value: new THREE.Vector4() }]));
  u.untileEdges = { value: Array.from({ length: 12 }, () => new THREE.Vector4()) };
  for (const k of ['Flat', 'Fray', 'Gloss', 'Ease']) u[`untile${k}`] = { value: 0 };
  for (const k of ['Joints', 'Sites']) u[`untile${k}`] = { value: null, of: null };
  return u;
})();
/**
 * What the shader has to know to spread a tile as `shift` says (the texture app's word for it: shift.ts): `rows` for
 * the table, and the `lists` they point at; `plain` are the rows for where things cannot be kept whole. `solid` is
 * false for a tile with holes, whose height nobody knows.
 */
export function planOf(shift, solid = true) {
  const plain = PARTS[shift.way] ? planOf({ ...SCATTERED, lift: 0.6, patch: shift.patch ?? SCATTERED.patch, steps: shift.steps, wave: shift.wave }, solid).rows : null;
  const u = numbers; u.untileSpan.value.set(0, 0, 0, 0); u.untileLead.value.set(0, 0, 1, 0.5); u.untileClear.value.set(0, 0, 0, 0); u.untileFray.value = 1e-4; u.untileGloss.value = 0;
  write(u, shift, true, solid);
  const rows = {}; for (const k of Object.keys(AT)) if (u[`untile${k}`]) rows[k] = u[`untile${k}`].value.toArray();
  rows.Mode[2] = u.untileFlat.value; rows.More = [u.untileFray.value, u.untileGloss.value, 0, 0];
  const part = u.untileJoints.value?.image, sites = u.untileSites.value?.image;
  // (the next material makes tables of its own)
  for (const k of ['Joints', 'Sites']) u[`untile${k}`] = { value: null, of: null };
  return { rows, plain, lists: { edges: shift.way === 'rows' && shift.edges?.length ? Float32Array.from(u.untileEdges.value.flatMap((v) => v.toArray())) : null, part: part?.data ?? null, sites: sites?.data ?? null }, wide: part?.width ?? 0 };
}
/** Writes a plan into column `n` of a table `count` wide: `where` its lists begin, `has` the way whose maps are there, `loose` false to leave out what needs several looks at the picture. */
export function enter(table, count, n, { rows, plain }, where, { has = null, loose = true } = {}) {
  const shown = plain && PARTS[has] !== rows.Mode[0] ? plain : rows;
  for (const [k, row] of Object.entries(AT)) table.set(k === 'Where' ? where : shown[k], (row * count + n) * 4);
  if (shown.Mode[0] === LOOSE && !loose) table[(AT.Mode * count + n) * 4] = STILL;
}

/** replaces a piece of the shader, which has to be there */
function turn(text, from, to) { const out = text.replace(from, to); if (out === text) throw new Error(`The shader that hides repeats has no ${from} any more (spread.mjs).`); return out; }
/** numbers that stand in the table are variables here, read by `phPlan` */
const loosened = (text) => text.replace(/^uniform (vec4|float) (untile\w+);/gm, '$1 $2;');

/**
 * What a fragment shader needs to read spread pictures. It wants the uniforms phTable, phLists, phColour and phMaps, and
 * untileDx and untileDy, how the coordinate changes from one pixel to the next, and the ways that it is to know (`builtFor`).
 * Then `phPlan(number)` looks the material up, and `phTake(uv, colour, maps)` gives what shows at `uv`, in tiles: its
 * colour with the height beside it, and its maps.
 */
export const SPREAD = /* glsl */ `
uniform highp sampler2D phLists;
#if defined(PH_PIECES) || defined(PH_CELLS) || defined(PH_LINES)
uniform highp sampler2D untilePieces;
#endif
vec2 untileDx, untileDy;
vec4 phWhere;            // where in the lists the edges of strips begin, and what is dealt out (and how many to a row), and the points of cells
float phLayer;           // the material's layer
int phNumber;            // and its number
vec4 phList(int i) { int w = textureSize(phLists, 0).x; return texelFetch(phLists, ivec2(i % w, i / w), 0); }
vec3 untilePart(ivec2 i) { return phList(int(phWhere.y) + i.y * int(phWhere.z) + i.x).xyz; }
vec4 phColourAt(vec2 p) { return textureGrad(phColour, vec3(p, phLayer), untileDx, untileDy); }
vec4 phMapsAt(vec2 p) { return textureGrad(phMaps, vec3(p, phLayer), untileDx, untileDy); }
float untileHeight(vec2 p) { return phColourAt(p).a; }
${turn(turn(loosened(COMMON), /^vec4 untileEdges\[.*$|^uniform vec4 untileEdges\[.*$/m, ''), /untileEdges\[ i >> 2 \]/, 'phList( int( phWhere.x ) + ( i >> 2 ) )').replace('vec4 untileTone;', 'vec4 untileTone = vec4( 0.0 );')}
#ifdef PH_PIECES
${turn(PIECES(true), /^\tif \( untileClear\.w > 0\.0 \) untileJoin\(.*$/m, (line) => `#ifdef PH_FITTED\n${line}\n#endif`)}
#endif
#ifdef PH_CELLS
${turn(loosened(turn(CELLS, /^uniform sampler2D untileSites;.*$/m, '')), /texelFetch\( untileSites, place \+ ivec2\( 0, part \* int\( untileClear\.y \) \), 0 \)/, 'phList( int( phWhere.w ) + ( part * int( untileClear.y ) + place.y ) * int( untileClear.x ) + place.x )')}
#endif
#ifdef PH_LINES
${loosened(LINES('( untileGrid.x > 0.5 ? textureLod( untilePieces, uv, 0.0 ) : textureGrad( untilePieces, uv, untileDx, untileDy ) )', 'textureGrad( untileScale, vec2( level, 0.5 ), vec2( slope.x, 0.0 ), vec2( slope.y, 0.0 ) )', 'vec2( dFdx( want ), dFdy( want ) )'))}
#endif
void phPlan(int n) {
  phNumber = n; phLayer = texelFetch(phTable, ivec2(n, 0), 0).x;
  vec4 mode = texelFetch(phTable, ivec2(n, ${AT.Mode}), 0);
  untileMode = vec4(mode.xy, 0.0, mode.w); untileFlat = mode.z;
  if (mode.x < 0.5 || mode.x == ${STILL}.0) return;
  untilePatch = texelFetch(phTable, ivec2(n, ${AT.Patch}), 0);
  untileSteps = texelFetch(phTable, ivec2(n, ${AT.Steps}), 0);
  untileJoint = texelFetch(phTable, ivec2(n, ${AT.Joint}), 0);
  if (mode.x == 1.0) return;
  untileRows = texelFetch(phTable, ivec2(n, ${AT.Rows}), 0);
  untileSet = texelFetch(phTable, ivec2(n, ${AT.Set}), 0);
  untileGrid = texelFetch(phTable, ivec2(n, ${AT.Grid}), 0);
  phWhere = texelFetch(phTable, ivec2(n, ${AT.Where}), 0);
  #if defined(PH_PIECES) || defined(PH_CELLS)
  untileClear = texelFetch(phTable, ivec2(n, ${AT.Clear}), 0);
  #endif
  #ifdef PH_CELLS
  untileSpan = texelFetch(phTable, ivec2(n, ${AT.Span}), 0);
  #endif
  #ifdef PH_LINES
  untileLead = texelFetch(phTable, ivec2(n, ${AT.Lead}), 0);
  vec4 more = texelFetch(phTable, ivec2(n, ${AT.More}), 0);
  untileFray = more.x; untileGloss = more.y;
  #endif
}
/** Round a closed shape go n tiles: counts come out whole there, so that it closes without a seam. */
void phRound(float n) {
  untileMode.z = n; untileTone.w = 1.0;
  untilePatch.x = max(1.0, floor(untilePatch.x * n + 0.5)) / n;
  untileSteps.w = floor(untilePatch.x * n + 0.5);
  if (untileJoint.x > 0.0 && untileMode.y < 0.5) { untileJoint.z = max(1.0, floor(n / untileJoint.x + 0.5)); untileJoint.x = n / untileJoint.z; }
}
/** How the tile is spread: as its table says, or nearly so where that is not built in. */
int phHow() {
  int way = int(untileMode.x + 0.5);
  #ifndef PH_PIECES
  if (way == 5) way = 1;
  #endif
  #ifndef PH_CELLS
  if (way == 6) way = 1;
  #endif
  #ifndef PH_LINES
  if (way == 7) way = 1;
  #endif
  #ifndef PH_FREE
  if (way == 1) way = ${STILL};
  #endif
  #ifndef PH_ROWS
  if (way == 2) way = ${STILL};
  #endif
  #ifndef PH_UNITS
  if (way == 3) way = ${STILL};
  #endif
  return way;
}
/** Finds the places on the tile that what shows at uv is taken from, untileA to untileD, and how much of each: untileW. */
void phPlace(vec2 uv, int way) {
  untileA = untileB = untileC = untileD = uv; untileW = vec4(1.0, 0.0, 0.0, 0.0);
  #ifdef PH_FREE
  if (way == 1) untileFree(uv);
  #endif
  #ifdef PH_ROWS
  if (way == 2) untileSlide(uv);
  #endif
  #ifdef PH_UNITS
  if (way == 3) untileSwap(uv);
  #endif
  #ifdef PH_PIECES
  if (way == 5) untileKeep(uv);
  #endif
  #ifdef PH_CELLS
  if (way == 6) untileCell(uv);
  #endif
  #ifdef PH_LINES
  if (way == 7) untileLine(uv);
  #endif
}
// an average of two patches is flatter than either, so the contrast is put back, but never beyond what they have
vec4 phEven(vec4 c, vec4 low, vec4 high, highp sampler2DArray t) {
  float k = dot(untileW, untileW); if (k > 0.98) return c;
  vec4 m = textureLod(t, vec3(0.5, 0.5, phLayer), 16.0);
  return clamp(m + (c - m) / mix(1.0, sqrt(k), untileFlat), low, max(low, high));
}
#ifdef PH_LINES
// where light and dark bands differ in their gloss, it goes by the colour that shows
void phGloss(vec4 k, inout vec4 m) {
  if (untileGloss == 0.0) return;
  vec4 mean = texelFetch(phTable, ivec2(phNumber, 1), 0);
  m.b = clamp(mean.a + untileGloss / 3.0 * (dot(sqrt(k.rgb), vec3(1.0)) - dot(sqrt(mean.rgb), vec3(1.0))), 0.0, 1.0);
}
#endif
#ifdef PH_FREE
/** what is taken from up to four places, put together */
vec4 phJoin(vec4 a, vec4 b, vec4 c, vec4 d, highp sampler2DArray t) {
  vec4 on = step(0.002, untileW), one = vec4(1.0);
  return phEven(a * untileW.x + b * untileW.y + c * untileW.z + d * untileW.w, min(min(mix(one, a, on.x), mix(one, b, on.y)), min(mix(one, c, on.z), mix(one, d, on.w))),
    max(max(a * on.x, b * on.y), max(c * on.z, d * on.w)), t);
}
#endif
/** Reads the picture at those places. */
void phRead(int way, out vec4 k, out vec4 m) {
  #ifdef PH_FREE
  if (untileW.x <= 0.998) {
    // (a patch so far off that it cannot win, however high it is there, is not looked at)
    float least = way == 1 ? max(untileW.x, max(untileW.y, untileW.z)) - (untilePatch.w + untilePatch.z) / 3.0 : 0.002;
    vec4 a = vec4(0.0), b = a, c = a, d = a;
    if (untileW.x >= least) a = phColourAt(untileA);
    if (untileW.y >= least) b = phColourAt(untileB);
    if (untileW.z >= least) c = phColourAt(untileC);
    if (way != 1 && untileW.w > 0.002) d = phColourAt(untileD);
    if (way == 1) untileWeigh(vec3(a.a, b.a, c.a) * untileMode.w);
    k = phJoin(a, b, c, d, phColour);
    #ifdef PH_LINES
    // lines that have been led on show in their new place
    if (way == 7) k.rgb = max(untileMend + phColourAt(untileA).rgb * untileFit.x + phColourAt(untileB).rgb * untileFit.y + phColourAt(untileC).rgb * untileFit.z, 0.0);
    #endif
    a = b = c = d = vec4(0.0);
    if (untileW.x > 0.002) a = phMapsAt(untileA);
    if (untileW.y > 0.002) b = phMapsAt(untileB);
    if (untileW.z > 0.002) c = phMapsAt(untileC);
    if (untileW.w > 0.002) d = phMapsAt(untileD);
    m = phJoin(a, b, c, d, phMaps);
    #ifdef PH_LINES
    if (way == 7) phGloss(k, m);
    #endif
    return;
  }
  #endif
  k = phColourAt(untileA); m = phMapsAt(untileA);
  #ifdef PH_LINES
  if (way == 7) { k.rgb = max(k.rgb * untileFit.x + untileMend, 0.0); phGloss(k, m); }
  #endif
}
void phTake(vec2 uv, out vec4 k, out vec4 m) { int way = phHow(); phPlace(uv, way); phRead(way, k, m); }
`;
