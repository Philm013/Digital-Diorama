import * as THREE from 'three';

/**
 * The film curve every picture goes through at the end (three's fit of the ACES curve), run backwards. While a world is
 * drawn into a picture that has yet to be developed, whatever knows its colour on the screen (a painted backdrop, the
 * wall behind a box, a lit window) asks for the light that will come out as that colour.
 */
const M_IN = [1.764741, -0.675778, -0.088963, -0.147028, 1.160252, -0.013224, -0.036337, -0.162436, 1.198773];
const M_OUT = [0.643038, 0.311187, 0.045775, 0.059269, 0.931436, 0.009295, 0.005962, 0.063929, 0.930118];

const back = (y: number) => { const v = Math.min(Math.max(y, 0), 0.985), a = 1 - 0.983729 * v, b = 0.0245786 - 0.432951 * v; return (-b + Math.sqrt(b * b + 4 * a * (0.000090537 + 0.238081 * v))) / (2 * a); };
const turn = (m: number[], r: number, x: number, y: number, z: number) => m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2] * z;

/** the light that shows as `c` on the screen at this exposure (written into `out`) */
export function unfilm(c: THREE.Color, exposure: number, out = new THREE.Color()) {
  const [x, y, z] = [0, 1, 2].map((r) => back(turn(M_OUT, r, c.r, c.g, c.b))), k = 0.6 / exposure;
  return out.setRGB(Math.max(0, turn(M_IN, 0, x, y, z) * k), Math.max(0, turn(M_IN, 1, x, y, z) * k), Math.max(0, turn(M_IN, 2, x, y, z) * k));
}

const mat3 = (m: number[]) => `mat3(${[0, 3, 6, 1, 4, 7, 2, 5, 8].map((i) => m[i].toFixed(6)).join(', ')})`;
/** the same in a shader: `weUnfilm(c)` leaves a colour alone unless the picture is developed later (AIR.weFilm: its exposure) */
export const UNFILM = /* glsl */ `
uniform float weFilm;
vec3 weUnfilm(vec3 c) {
  if (weFilm <= 0.0) return c;
  vec3 y = clamp(${mat3(M_OUT)} * c, 0.0, 0.985), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y;
  return max(${mat3(M_IN)} * ((-b + sqrt(b * b + 4.0 * a * (0.000090537 + 0.238081 * y))) / (2.0 * a)), 0.0) * 0.6 / weFilm;
}
`;
