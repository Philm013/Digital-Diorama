/*
 * What the buildings are drawn with: one material for everything solid, clear glass for windows with rooms behind them,
 * and panes that paint a room of their own (walls, floor, curtains, a lamp at night) for buildings that are empty
 * inside.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { faced } from '../../../../materials/dress.mjs';

/** walls, roofs, joinery and ironwork: each piece shows its own material */
export const SOLID = faced(new THREE.MeshStandardMaterial({ name: 'solid', vertexColors: true, roughness: 0.86 }));

/** clear from the front, a mirror at a slant */
const sheen = (m) => {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a = mix(diffuseColor.a, 0.92, pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'sheen';
  return m;
};
const clear = (name) => { const m = new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }); m.forceSinglePass = true; return sheen(m); };
export const GLASS = clear('glass');
/** glass that is always seen through: glasshouses, lanterns, shelters */
export const CLEAR = clear('clear-glass');
/** the milky film of a polytunnel */
export const FILM = new THREE.MeshStandardMaterial({ name: 'film', vertexColors: true, roughness: 0.45, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
FILM.forceSinglePass = true;
/** fine wire mesh: its threads close to, a grey veil from afar */
export const NET = new THREE.MeshStandardMaterial({ name: 'net', vertexColors: true, roughness: 0.6, metalness: 0.4, transparent: true, depthWrite: false, side: THREE.DoubleSide });
NET.forceSinglePass = true;
NET.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNetAt, vNetOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNetAt = position; vNetOut = abs(normal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNetAt, vNetOut;').replace('#include <color_fragment>', `#include <color_fragment>
  vec2 thread = (vNetOut.x > vNetOut.y && vNetOut.x > vNetOut.z ? vNetAt.zy : vNetOut.y > vNetOut.z ? vNetAt.xz : vNetAt.xy) / 0.05, wide = fwidth(thread), from = abs(fract(thread - 0.5) - 0.5);
  vec2 on = clamp((0.045 + wide * 0.5 - from) / max(wide, vec2(0.001)), 0.0, 1.0) * min(vec2(1.0), 0.09 / max(wide, vec2(0.09)) + 0.09);
  diffuseColor.a = min(0.85, on.x + on.y);`);
};
NET.customProgramCacheKey = () => 'net';
/** window glass with a room lit behind it, once `setNight` turns the lamps on */
export const LIT = clear('lit-glass');
LIT.emissive.set('#ffc87e'); LIT.emissiveIntensity = 0;
/** lamps */
export const EMIT = new THREE.MeshStandardMaterial({ name: 'glow', vertexColors: true, emissive: 0xffc98a, emissiveIntensity: 0 });
EMIT.userData.emissive = true;

const night = { value: 0 };
const VERTEX = /* glsl */ `#include <common>
attribute vec4 face;
attribute vec4 surf;
varying vec4 vPane;
flat varying float vRoom;`;
const ROOM = /* glsl */ `
float roomDots(float n) { return fract(sin(n * 91.345 + 7.1) * 47453.5453); }
/** the room behind a point of the pane, for an eye looking in along \`way\` (z into the room): its colour, and light of its own */
vec3 roomSeen(vec2 at, vec2 h, vec3 way, float id, float dark, out float glow) {
  float r1 = roomDots(id), r2 = roomDots(id + 0.31), r3 = roomDots(id + 0.67), r4 = roomDots(id + 0.83);
  vec3 wall = r1 < 0.3 ? vec3(0.66, 0.6, 0.48) : r1 < 0.5 ? vec3(0.42, 0.5, 0.44) : r1 < 0.68 ? vec3(0.38, 0.46, 0.56) : r1 < 0.82 ? vec3(0.6, 0.36, 0.26) : vec3(0.72, 0.7, 0.66);
  float W = max(1.7, h.x + 0.5 + r2), deep = 3.2 + r3 * 1.8, floorY = -h.y - (h.y > 0.95 ? 0.02 : 0.86), top = max(h.y + 0.18, floorY + 2.45), off = (r4 - 0.5) * (W - h.x) * 1.2;
  // curtains hang just inside
  float t0 = 0.07 / way.z; vec2 c = at + way.xy * t0; float open = r2 > 0.4 ? mix(0.5, 0.86, r3) : 2.0, fold = sin(c.x * 58.0 + sin(c.y * 3.0) * 0.8);
  if (abs(c.x) > h.x * open && r1 < 0.86) { glow = dark * 0.35; vec3 cloth = r4 < 0.4 ? vec3(0.78, 0.74, 0.66) : r4 < 0.6 ? vec3(0.5, 0.2, 0.17) : r4 < 0.8 ? vec3(0.28, 0.36, 0.44) : vec3(0.62, 0.55, 0.36); return cloth * (0.5 + 0.18 * fold); }
  if (r2 < 0.22 && c.y > h.y * (0.1 + r3)) { glow = dark * 0.5; return vec3(0.76, 0.73, 0.64) * (0.62 + 0.05 * sin(c.y * 130.0)); }
  vec3 p = vec3(at.x + off, at.y, 0.0), inv = 1.0 / way;
  float tx = ((way.x > 0.0 ? W : -W) - p.x) * inv.x, ty = ((way.y > 0.0 ? top : floorY) - p.y) * inv.y, tz = deep * inv.z, t = min(tx, min(ty, tz));
  vec3 q = p + way * t, col; float lamp = 1.0;
  if (t == tz) { // the far wall: a door or a bookcase, a picture, a sofa's back
    col = wall; float x = q.x / W, y = q.y - floorY;
    if (r3 < 0.35 && abs(x - 0.45) * W < 0.42 && y < 2.02) col = vec3(0.42, 0.3, 0.2) * (abs(x - 0.45) * W > 0.36 || y > 1.96 ? 1.25 : 0.9);
    else if (r3 > 0.7 && abs(x + 0.35) * W < 0.62 && y < 1.95) { float s = fract(y * 2.9), b = roomDots(floor(q.x * 22.0) + floor(y * 2.9) * 17.0 + id); col = s < 0.1 ? vec3(0.3, 0.2, 0.13) : s < 0.6 + b * 0.35 ? mix(vec3(0.45, 0.16, 0.13), vec3(0.2, 0.32, 0.42), b) : vec3(0.1, 0.08, 0.06); }
    else if (abs(x) * W < 0.46 && abs(y - 1.6) < 0.31) col = abs(x) * W > 0.41 || abs(y - 1.6) > 0.26 ? vec3(0.25, 0.17, 0.1) : mix(vec3(0.32, 0.42, 0.4), vec3(0.7, 0.6, 0.42), smoothstep(-0.2, 0.2, y - 1.6 + 0.08 * sin(q.x * 9.0)));
    if (abs(x) * W < 0.95 && y < 0.78 && r4 > 0.35) col = vec3(0.3, 0.27, 0.25) * (0.7 + 0.5 * r1) * (y > 0.7 ? 1.3 : 1.0);
  } else if (t == ty) col = way.y > 0.0 ? vec3(0.78, 0.76, 0.72) : (r2 > 0.5 ? vec3(0.4, 0.27, 0.16) * (0.85 + 0.25 * roomDots(floor(q.x * 7.0) + id)) : vec3(0.45, 0.4, 0.36) * (length(q.xz - vec2(0.0, deep * 0.5)) < 1.1 ? vec3(0.75, 0.42, 0.36) : vec3(1.0)));
  else col = wall * 0.86;
  // daylight comes in through this window and dies away; the lamp hangs in the middle
  float d = distance(q, vec3(0.0, top - 0.35, deep * 0.55));
  glow = dark * (1.5 / (0.8 + d * d));
  return col * (0.05 + 0.34 * exp(-q.z * 0.62)) * (1.0 - 0.3 * smoothstep(0.5, 0.0, min(W - abs(q.x), min(q.y - floorY, top - q.y))));
}`;
/** An opaque pane with a room painted behind it. */
export const PANE = new THREE.MeshStandardMaterial({ name: 'pane', roughness: 0.05, metalness: 0 });
PANE.onBeforeCompile = (s) => {
  s.uniforms.uNight = night;
  s.vertexShader = s.vertexShader.replace('#include <common>', VERTEX).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = face; vRoom = surf.y * 255.0;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPane;\nflat varying float vRoom;\nuniform float uNight;\nvec3 roomLight = vec3(0.0);\n${ROOM}`)
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), u = cross(q1, normal), v = cross(normal, q0); vec2 a = dFdx(vPane.xy), b = dFdy(vPane.xy);
  vec3 t = normalize(u * a.x + v * b.x), w = normalize(u * a.y + v * b.y), eye = isOrthographic ? vec3(0.0, 0.0, -1.0) : -normalize(vViewPosition), way = vec3(dot(eye, t), dot(eye, w), max(0.06, -dot(eye, normal)));
  way.xy = sign(way.xy) * max(abs(way.xy), vec2(1e-4));
  float lamp = 0.0, on = step(roomDots(vRoom + 3.7), 0.64) * uNight; vec3 room = roomSeen(vPane.xy, vPane.zw, way, vRoom, on, lamp);
  // a little of the room is lost in the glass, more of it towards the edges of the pane
  diffuseColor.rgb = room; roomLight = room * lamp * vec3(4.6, 3.3, 1.9);
}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += roomLight;');
};
PANE.customProgramCacheKey = () => 'pane';

/** what mirrors the sky, whatever the look of the world */
export const MIRRORS = [GLASS, CLEAR, LIT, PANE];
/** Lamps and lit rooms (0 = day, 1 = night). The materials are shared, so this lights every building at once. */
export function setNight(k) {
  EMIT.emissiveIntensity = 1.5 * k;
  LIT.emissiveIntensity = 0.85 * k;
  night.value = k;
}
