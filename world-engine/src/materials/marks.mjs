/**
 * What every point of a building says of its piece in four bytes, the attribute `surf` (dress.mjs reads it, structures/lib/weld.mjs
 * writes it): the number of its material (its low 8 bits); a seed for the piece (6 bits) and bits 11 and 12 of the
 * number; how shut in the place is (0 open); how dirty (3 bits, 0 clean), how much the rain splashes up on it (3 bits; the
 * splash itself fades with the height over y = 0) and bits 9 and 10 of the number.
 */
export function mark(bytes, at, number, seed, shut = 0, dirt = 0, wet = 0) {
  bytes[at] = number & 255;
  bytes[at + 1] = Math.min(63, Math.floor(seed * 64)) | (((number >> 10) & 3) << 6);
  bytes[at + 2] = shut * 255;
  bytes[at + 3] = Math.min(7, Math.round(dirt * 7)) | (Math.min(7, Math.round(wet * 7)) << 3) | (((number >> 8) & 3) << 6);
}
const byte = (v) => Math.round(v * 255);
/** the number of the material at point `v` of such an attribute */
export const numberAt = (surf, v) => byte(surf.getX(v)) | ((byte(surf.getW(v)) >> 6) << 8) | ((byte(surf.getY(v)) >> 6) << 10);
/** the piece's seed, 0 to 1 */
export const seedAt = (surf, v) => (byte(surf.getY(v)) & 63) / 64;
/** how dirty it is there, 0 to 1 */
export const dirtAt = (surf, v) => (byte(surf.getW(v)) & 7) / 7;
/** the same in a vertex shader, as phN, phOwn and vShade */
export const MARKS = /* glsl */ `
  float phLast = floor(surf.w * 255.0 + 0.5), phHigh = floor(phLast / 64.0), phMid = floor(surf.y * 255.0 + 0.5), phTop = floor(phMid / 64.0);
  int phN = int(floor(surf.x * 255.0 + 0.5) + phHigh * 256.0 + phTop * 1024.0);
  float phLow = phLast - phHigh * 64.0, phWet = floor(phLow / 8.0), phOwn = (phMid - phTop * 64.0) / 64.0;
  vShade = vec3(surf.z, (phLow - phWet * 8.0) / 7.0 * 0.8, phWet / 7.0);`;
