import * as THREE from 'three';
import type { FrameStyle, Season } from '../core/types.ts';
import { BANDS, bandHaze, resolveBackdrop, type Band, type BackdropLife, type ResolvedBackdrop } from './backdrops.ts';
import { paintBackdrop, type PaintJob, type PaintResult } from './backdropPainter.ts';
import { skyAt, type SkyState } from '../sky/Sky.ts';
import { AIR } from '../core/air.ts';
import { UNFILM } from '../core/film.ts';
import { rng } from '../core/util.ts';
import { dress, LOOK } from '../materials/dress.mjs';

const backVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/*
 * The backdrop is painted in three bands (far, middle, near), each a colour texture with a relief texture beside it
 * saying which way each pixel's surface faces. The shader lights the painting from wherever the painted sun (or moon)
 * stands, so the faces turned toward it brighten and the others fall into shadow as it crosses the sky. Each band's
 * colour is already mixed with the preset's haze (uRefHaze) by about uBandHaze; the shader swaps that for the haze of
 * the moment (uLiveHaze: dusk, night, the deep sea) and adds the mist, so far hills go gold at sunset and vanish in
 * fog. Everything that moves is drawn here too: parallax, sway, clouds, mist, animals and weather.
 */
const backFrag = /* glsl */ `${UNFILM}
uniform sampler2D uFar;
uniform sampler2D uMid;
uniform sampler2D uNear;
uniform sampler2D uFarR;
uniform sampler2D uMidR;
uniform sampler2D uNearR;
uniform sampler2D uClouds;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uRefHaze;
uniform vec3 uLiveHaze;
uniform vec3 uMistColor;
uniform vec3 uBandHaze;
uniform vec3 uShiftX;
uniform vec3 uShiftY;
uniform vec3 uAmbient;
uniform vec3 uLightCol;
uniform float uNight;
uniform float uDusk;
uniform float uSunUp;
uniform float uOvercast;
uniform float uTime;
uniform float uHorizonV;
uniform float uAspect;
uniform float uUnderwater, uBeams, uThrough;
// where the water's surface meets the wall: the sea below it, the sky above (over 1: the sea to the top)
uniform float uWaterV;
uniform vec3 uSeaTop;
uniform vec3 uSeaHorizon;
uniform float uMist;
uniform float uValley;
uniform float uRain;
uniform float uSnow;
uniform float uFlash;
uniform float uDeep;
uniform float uWind;
uniform float uCloudShift;
uniform float uLightLow;
uniform vec4 uFlock;
uniform vec4 uLife;
uniform float uBubbles;
uniform vec2 uTexSize;
uniform vec2 uSun;
uniform vec2 uMoon;
uniform vec2 uLightPos;
varying vec2 vUv;
// the horizon of the sky, and the mist over the painted land
float skyV, mistB;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash1(float n) { return fract(sin(n * 91.345) * 47453.12); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the painted textures store their top row first
vec4 tex(sampler2D t, vec2 q) { return texture2D(t, vec2(q.x, 1.0 - q.y)); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// open water is painted with alpha 250/255, lit windows with 245/255
float isSea(float a) { return 1.0 - step(0.006, abs(a - 0.9804)); }
float isGlow(float a) { return 1.0 - step(0.006, abs(a - 0.9608)); }

vec3 shadeBand(vec4 t, float relief, float h, float depth, float side) {
  float nx = relief * 2.0 - 1.0;
  float diff = clamp(0.62 + 0.62 * nx * side, 0.06, 1.3);
  vec3 own = max(t.rgb - h * uRefHaze, 0.0);
  vec3 c = own * (uAmbient + uLightCol * diff) + h * uLiveHaze;
  return mix(c, uMistColor, clamp(mistB * depth, 0.0, 1.0));
}

// water mirrors the sky (most at its far edge), with the sun's or moon's glitter path running down it toward you
vec3 seaShade(vec4 t, float near, vec2 uv, vec2 p, float h) {
  vec3 own = max(t.rgb - h * uRefHaze, 0.0) * (uAmbient + uLightCol * 0.62) + h * uLiveHaze;
  vec3 sky = mix(uHorizon, uTop, 0.12 + 0.3 * near);
  vec3 c = mix(own, sky, mix(0.45, 0.12, near));
  vec3 lc = mix(uSunColor * uSunUp, vec3(0.75, 0.8, 1.0) * 0.6, uNight) * (1.0 - uOvercast * 0.85);
  float dx = abs(uv.x - uLightPos.x) * uAspect, w = 0.025 + 0.22 * near;
  vec2 g = vec2(p.x * 320.0, p.y * 680.0);
  float sp = step(0.8, hash(floor(g) + floor(uTime * 3.0 + hash(floor(g)) * 7.0)));
  c += lc * exp(-dx * dx / (w * w)) * (0.18 + sp * 1.1) * (0.35 + 0.65 * uLightLow);
  float hg = hash(floor(vec2(p.x * 260.0, p.y * 700.0)));
  c += lc * pow(max(0.0, sin(uTime * 2.5 + hg * 60.0)), 10.0) * step(0.9, hg) * 0.5;
  c *= 1.0 + 0.05 * sin(p.x * 50.0 + p.y * 300.0 - uTime * 1.3);
  return mix(c, uMistColor, clamp(uMist * 0.6, 0.0, 1.0));
}

vec3 land(vec4 t, float relief, float h, float depth, float side, vec2 uv, vec2 p) {
  if (isSea(t.a) > 0.5) return seaShade(t, relief, uv, p, h);
  vec3 c = shadeBand(t, relief, h, depth, side);
  // windows light up after dark, most of them
  if (isGlow(t.a) > 0.5) c = mix(c, vec3(1.0, 0.78, 0.42) * 1.25, uNight * 0.9 * step(0.3, hash(floor(p * vec2(150.0, 90.0)))));
  return c;
}

// mist lying in the valleys, drifting slowly: thickest in the morning and in fog
float valleyMist(vec2 p, float centre, float width) {
  float b = exp(-pow((p.y - centre) / width, 2.0));
  if (b < 0.02 || uValley < 0.01) return 0.0;
  float n = vnoise(vec2(p.x * 2.2 - uTime * 0.012, p.y * 26.0)) * 0.6 + vnoise(vec2(p.x * 7.0 + uTime * 0.02, p.y * 55.0)) * 0.4;
  return b * smoothstep(0.2, 0.75, n) * uValley;
}

float birdShape(vec2 d, float lift) {
  if (abs(d.x) > 1.0 || abs(d.y) > 1.0) return 0.0;
  float y = lift * (abs(d.x) - 0.35 * d.x * d.x);
  return smoothstep(0.24, 0.06, abs(d.y - y)) * (1.0 - smoothstep(0.8, 1.0, abs(d.x)));
}

// uFlock: x = kind (1 scattered flappers, 2 a V of geese, 3 soarers circling, 4 gulls, 5 parrots), y = count, z = size, w = speed
vec3 birds(vec3 c, vec2 p, float aspect) {
  if (uFlock.y < 0.5 || uNight > 0.85) return c;
  float a = 0.0, tone = 0.0;
  float kind = uFlock.x;
  float lead = mod(uTime * uFlock.w + 0.3 * aspect, aspect + 0.8) - 0.4;
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    if (fi >= uFlock.y) break;
    float r1 = hash1(fi + 1.0), r2 = hash1(fi + 7.3), r3 = hash1(fi + 13.1);
    vec2 q;
    float lift;
    if (kind > 2.5 && kind < 3.5) {
      float ang = uTime * uFlock.w * (0.6 + r1 * 0.5) * 8.0 + r2 * 6.283;
      vec2 ctr = vec2((0.15 + 0.7 * r3) * aspect, skyV + 0.2 + 0.12 * r1);
      q = ctr + vec2(cos(ang) * 0.07, sin(ang) * 0.02);
      lift = 0.35 + 0.08 * sin(uTime * 1.5 + fi);
    } else if (kind > 1.5 && kind < 2.5) {
      float rank = floor((fi + 1.0) * 0.5), side = mod(fi, 2.0) * 2.0 - 1.0;
      q = vec2(lead - rank * 0.045, skyV + 0.32 + side * rank * 0.018 + 0.006 * sin(uTime * 0.7));
      lift = 0.6 * sin(uTime * 5.0 + fi * 0.8);
    } else {
      float x = mod(r1 * (aspect + 0.6) + uTime * uFlock.w * (0.7 + 0.6 * r2), aspect + 0.6) - 0.3;
      q = vec2(x, skyV + 0.12 * (1.0 - skyV) + r3 * max(0.1, 0.8 - skyV) * 0.6 + 0.012 * sin(uTime * 1.3 + fi * 2.0));
      lift = kind > 3.5 && kind < 4.5 ? 0.45 + 0.25 * sin(uTime * 3.0 + fi) : 0.7 * sin(uTime * (9.0 + r2 * 5.0) + fi * 1.7);
    }
    float b = birdShape((p - q) / uFlock.z, lift);
    if (b > a) { a = b; tone = r2; }
  }
  vec3 bc = mix(vec3(0.1, 0.1, 0.12), uLiveHaze, 0.3);
  if (kind > 3.5 && kind < 4.5) bc = vec3(0.93) * (1.0 - uNight * 0.7);
  if (kind > 4.5) bc = tone < 0.33 ? vec3(0.85, 0.12, 0.08) : tone < 0.66 ? vec3(0.1, 0.55, 0.85) : vec3(0.95, 0.75, 0.1);
  return mix(c, bc, a * (1.0 - uNight) * 0.9);
}

void main() {
  vec2 uv = vUv;
  float v = uv.y;
  vec2 p = vec2(uv.x * uAspect, v);
  float topV = min(uWaterV, 1.0), split = uUnderwater * step(uWaterV, 1.0), under = uUnderwater * step(v, uWaterV);
  skyV = split > 0.5 ? uWaterV : uHorizonV; mistB = uMist * (1.0 - split);
  float hgt = under > 0.5 ? clamp((v - uHorizonV) / max(0.05, topV - uHorizonV), 0.0, 1.0) : clamp((v - skyV) / max(0.05, 1.0 - skyV), 0.0, 1.0);
  vec3 sky = under > 0.5 ? mix(uSeaHorizon, uSeaTop, pow(hgt, 0.55)) : mix(uHorizon, uTop, pow(hgt, 0.55));
  vec2 ds = (uv - uSun) * vec2(uAspect, 1.0);
  float rs = length(ds);
  vec2 dm = (uv - uMoon) * vec2(uAspect, 1.0);
  float rm = length(dm);
  float closed = under < 0.5 ? smoothstep(0.35, 0.85, uOvercast) : 0.0;
  if (under < 0.5) {
    // a pale band of haze along the horizon, the sun's glow, and at dusk the whole horizon alight on its side
    sky = mix(sky, uHorizon * 1.08 + 0.03, exp(-hgt * 14.0) * 0.35);
    sky += uSunColor * (exp(-rs * 2.8) * 0.28 + exp(-rs * 10.0) * 0.45) * uSunUp * (0.6 + 0.8 * uDusk) * (1.0 - uOvercast * 0.75);
    sky += uSunColor * exp(-abs(ds.x) * 0.6) * exp(-hgt * 7.0) * uDusk * 0.45 * (1.0 - uOvercast * 0.6);
    sky += uSunColor * smoothstep(0.045, 0.038, rs) * 1.2 * uSunUp * (1.0 - uOvercast * 0.85);
    float moon = smoothstep(0.03, 0.026, rm) * (1.0 - smoothstep(0.03, 0.02, length(dm - vec2(0.012, 0.006))) * 0.85);
    moon *= 0.85 + 0.15 * vnoise(dm * 160.0);
    sky = mix(sky, vec3(0.93, 0.95, 1.0), moon * uNight * (1.0 - uOvercast * 0.8));
    sky += vec3(0.6, 0.7, 1.0) * exp(-rm * 14.0) * 0.18 * uNight * (1.0 - uOvercast * 0.7);
    if (uNight > 0.02) {
      // the Milky Way, and stars thicker along it: many faint, a few bright, some warm, some blue
      float mwy = skyV + 0.45 + 0.18 * sin(p.x * 0.55 + 1.0);
      float band = exp(-pow((v - mwy) * 4.5, 2.0));
      float mw = band * (0.45 + 0.55 * vnoise(p * vec2(9.0, 14.0))) * (0.6 + 0.4 * vnoise(p * 40.0));
      float clear = (1.0 - uOvercast) * smoothstep(skyV, skyV + 0.2, v);
      sky += vec3(0.55, 0.6, 0.8) * mw * 0.14 * uNight * clear;
      vec2 sp = floor(uv * vec2(uAspect * 220.0, 220.0));
      float hs = hash(sp);
      float st = step(0.985 - band * 0.012, hs) * (0.55 + 0.45 * sin(uTime * 1.7 + hash(sp + 2.0) * 40.0));
      vec3 sc = mix(vec3(1.0, 0.88, 0.75), vec3(0.78, 0.87, 1.0), hash(sp + 5.0));
      sky += sc * st * (0.6 + 1.2 * step(0.997, hs)) * uNight * clear;
      // northern lights: curtains of green fading to violet, rippling slowly along the walls
      if (uLife.y > 0.0) {
        float wave = sin(p.x * 1.7 + uTime * 0.07) * 0.06 + sin(p.x * 4.3 - uTime * 0.11) * 0.025;
        float b = skyV + 0.28 + wave;
        float curtain = smoothstep(b - 0.02, b + 0.03, v) * (1.0 - smoothstep(b + 0.03, b + 0.34, v));
        float rays = 0.65 + 0.35 * sin(p.x * 38.0 + sin(p.x * 3.0 + uTime * 0.3) * 4.0);
        float fade = 0.35 + 0.65 * smoothstep(-0.3, 0.8, sin(p.x * 0.9 + uTime * 0.05));
        vec3 ac = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(b + 0.08, b + 0.3, v));
        sky += ac * curtain * rays * fade * uNight * uLife.y * 0.38 * (1.0 - uOvercast);
      }
    }
    sky = mix(sky, vec3(lum(sky) * 0.85 + 0.05), uOvercast * 0.7);
    // a closed deck of cloud: mottled grey, lighter toward the horizon, and dark beneath a tall storm
    float mott = vnoise(p * vec2(2.2, 6.0) + vec2(uCloudShift * 2.0, 0.0)) * 0.6 + vnoise(p * vec2(6.0, 15.0) + vec2(uCloudShift * 3.0, 4.0)) * 0.4;
    vec3 deck = mix(vec3(lum(uHorizon)), uHorizon, 0.25) * vec3(0.94, 0.98, 1.05) * (0.7 + 0.26 * exp(-hgt * 5.0) + (mott - 0.5) * 0.3 * smoothstep(0.0, 0.2, hgt)) * (1.0 - 0.5 * uDeep * smoothstep(0.0, 0.5, hgt));
    sky = mix(sky, deck, closed);
  } else {
    // sunbeams slanting down from the surface, and its rippling light along the top (as far down as daylight comes)
    float rays = 0.0;
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float xr = p.x * (0.9 + fk * 0.6) + (1.0 - v) * (0.3 + 0.1 * fk) + sin(uTime * 0.12 + fk * 2.1) * 0.15;
      rays += pow(max(0.0, sin(xr * 5.0 + fk * 1.7)), 12.0) * (0.55 - fk * 0.15);
    }
    sky += vec3(0.55, 0.85, 0.95) * rays * smoothstep(uHorizonV - 0.15, topV, v) * 0.35 * uBeams * (1.0 - uNight * 0.8);
    float cs = abs(sin(p.x * 18.0 + sin(v * 30.0 + uTime * 0.9) * 1.5 + uTime * 0.3) * sin(p.x * 11.0 - v * 22.0 + uTime * 0.7));
    sky += vec3(0.5, 0.8, 0.85) * pow(cs, 3.0) * smoothstep(topV - 0.2, topV, v) * 0.22 * uBeams * (1.0 - uNight * 0.8);
  }
  // clouds, lit from wherever the sun is: bright where they face it, sky-blue in their own shade, gold at dusk
  vec4 cl = tex(uClouds, uv + vec2(uCloudShift - uShiftX.x * 1.3, -uShiftY.x));
  if (cl.a > 0.004 && under < 0.5) {
    vec3 l3 = cl.rgb / cl.a;
    float cside = clamp((uLightPos.x - uv.x) * uAspect * 0.6, -1.0, 1.0);
    float lt = cside < 0.0 ? mix(l3.g, l3.r, -cside) : mix(l3.g, l3.b, cside);
    lt = mix(l3.g, lt, uLightLow);
    vec3 litCol = mix(vec3(1.0, 0.99, 0.97), uSunColor * 1.1, uDusk * 0.85);
    vec3 shadeCol = mix(uHorizon, uTop, 0.45) * 0.78 + 0.04;
    vec3 cc = mix(shadeCol, litCol, lt) * mix(1.0, 0.16, uNight);
    cc += vec3(0.5, 0.55, 0.7) * lt * 0.12 * uNight;
    cc += uSunColor * cl.a * (1.0 - cl.a) * 4.0 * exp(-rs * 5.0) * uSunUp * 0.8 * smoothstep(0.3, 0.7, lt);
    cc = mix(cc, uHorizon, smoothstep(skyV + 0.25, skyV, v) * 0.45);
    cc = mix(cc, vec3(lum(cc) * 0.85), uOvercast * 0.55);
    sky = mix(sky, cc, min(1.0, cl.a * (1.0 + uOvercast * 0.6)) * (1.0 - closed * 0.8));
  }
  sky += vec3(0.75, 0.8, 1.0) * uFlash * 0.8 * (1.0 - under);
  // over the sea floor's own sea: its surface far off, up to the horizon, and whatever fog lies on it
  if (split > 0.5 && under < 0.5) {
    float far = (v - uWaterV) / 0.022;
    if (far < 1.0) sky = seaShade(vec4(mix(vec3(0.04, 0.2, 0.28), vec3(0.09, 0.28, 0.38), far), 1.0), 0.5 * (1.0 - far), uv, p, 0.0);
    sky = mix(sky, uMistColor, clamp(uMist * exp(-hgt * 2.5), 0.0, 1.0));
  }

  // treetops sway with the wind (kelp with the swell); heat haze wobbles the horizon
  float above = clamp((v - uHorizonV + 0.02) / 0.14, 0.0, 1.0);
  float swayW = sin(uTime * 1.7 + p.x * 90.0) * 0.6 + sin(uTime * 1.1 + p.x * 37.0) * 0.4;
  float sway = uUnderwater > 0.5
    ? sin(uTime * 0.6 + p.x * 6.0) * 0.003 * clamp((v - uHorizonV + 0.02) / 0.5, 0.0, 1.0)
    : swayW * (0.00008 + 0.0004 * uWind) * above;
  float shimmer = uLife.z * uSunUp * sin(v * 900.0 + uTime * 7.0) * 0.00035 * exp(-abs(v - uHorizonV - 0.08) * 25.0);
  vec2 uvF = uv - vec2(uShiftX.x - shimmer, uShiftY.x);
  vec2 uvM = uv - vec2(uShiftX.y - shimmer * 0.6 - (uUnderwater > 0.5 ? sway : 0.0), uShiftY.y);
  vec2 uvN = uv - vec2(uShiftX.z - sway, uShiftY.z);
  vec4 tf = tex(uFar, uvF), tm = tex(uMid, uvM), tn = tex(uNear, uvN);
  // (no painted reef or kelp stands above the water)
  float shows = 1.0 - split * (1.0 - under);
  tf.a *= shows; tm.a *= shows; tn.a *= shows;
  float side = uUnderwater > 0.5 ? 0.0 : clamp((uLightPos.x - uv.x) * uAspect * 0.7, -1.0, 1.0) * uLightLow;
  vec3 mistCol = mix(uHorizon, vec3(0.95), 0.5) * clamp(lum(uAmbient + uLightCol * 0.62), 0.1, 1.1);

  vec3 col = sky;
  col = mix(col, land(tf, tex(uFarR, uvF).r, uBandHaze.x, 1.0, side, uv, p), tf.a);
  if (under < 0.5) col = birds(col, p, uAspect);
  col = mix(col, mistCol, valleyMist(p, uHorizonV + 0.065, 0.03) * 0.45);
  col = mix(col, land(tm, tex(uMidR, uvM).r, uBandHaze.y, 0.6, side, uv, p), tm.a);
  // fish schools and bubbles swim between the middle and the near band
  if (uLife.w > 0.0 && v > uHorizonV && v < min(0.95, topV - 0.02)) {
    float a = 0.0;
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      float dir = hash1(fs + 3.0) > 0.5 ? 1.0 : -1.0;
      vec2 ctr = vec2(mod(hash1(fs + 9.0) * uAspect + dir * uTime * 0.06 * (0.6 + hash1(fs + 2.0)), uAspect + 0.6) - 0.3,
                      uHorizonV + (0.12 + hash1(fs + 5.0) * 0.32) * (topV - uHorizonV) / (1.0 - uHorizonV) + 0.02 * sin(uTime * 0.3 + fs));
      if (abs(p.x - ctr.x) > 0.12 || abs(v - ctr.y) > 0.06) continue;
      for (int k = 0; k < 7; k++) {
        float fk = float(k);
        vec2 o = vec2(hash1(fs * 13.0 + fk) - 0.5, hash1(fs * 7.0 + fk * 3.0) - 0.5) * vec2(0.16, 0.07);
        o += vec2(0.004 * sin(uTime * 1.5 + fk * 2.0), 0.003 * cos(uTime * 1.1 + fk));
        vec2 d = (p - ctr - o) / 0.006;
        d.x *= dir;
        float body = smoothstep(1.0, 0.75, length(d * vec2(0.5, 1.5)));
        float tail = step(-2.8, d.x) * step(d.x, -1.6) * step(abs(d.y), (-1.5 - d.x) * 0.7 + 0.05 * sin(uTime * 8.0 + fk));
        a = max(a, max(body, tail));
      }
    }
    col = mix(col, mix(uLiveHaze * 0.55, vec3(0.04, 0.1, 0.13), 0.45), a * 0.75 * uLife.w);
  }
  if (uBubbles > 0.0 && under > 0.5) {
    vec2 g = vec2(p.x * 14.0, v * 6.0 - uTime * 0.22);
    vec2 cell = floor(g);
    float h = hash(cell);
    if (h > 0.82) {
      vec2 o = vec2(0.5 + 0.25 * sin(uTime * 2.0 + h * 20.0 + g.y * 3.0), 0.3 + 0.4 * hash(cell + 1.7));
      float d = length((fract(g) - o) * vec2(1.0 / 14.0, 1.0 / 6.0));
      float r = 0.003 + 0.004 * hash(cell + 4.2);
      float ring = smoothstep(r, r * 0.7, d) * (0.5 + 0.5 * smoothstep(r * 0.3, r * 0.8, d));
      col += vec3(0.75, 0.95, 1.0) * ring * 0.45 * uBubbles * smoothstep(uHorizonV - 0.05, uHorizonV + 0.1, v);
    }
  }
  col = mix(col, mistCol, valleyMist(p, uHorizonV + 0.015, 0.018) * 0.35);
  col = mix(col, land(tn, tex(uNearR, uvN).r, uBandHaze.z, 0.25, side, uv, p), tn.a);
  // fireflies blinking low over the land at night
  if (uLife.x > 0.0 && uNight > 0.05) {
    vec2 g = vec2(p.x * 26.0, (v - uHorizonV + 0.06) * 26.0);
    vec2 cell = floor(g);
    float h = hash(cell);
    if (h > 0.6 && g.y > 0.0 && g.y < 4.0) {
      vec2 o = 0.5 + 0.25 * vec2(sin(uTime * 0.7 + h * 30.0), cos(uTime * 0.9 + h * 17.0));
      float d = length(fract(g) - o);
      float blink = pow(max(0.0, sin(uTime * (1.1 + h) + h * 40.0)), 6.0);
      col += vec3(0.85, 1.0, 0.35) * (smoothstep(0.1, 0.0, d) + 0.25 * smoothstep(0.35, 0.0, d)) * blink * uNight * uLife.x;
    }
  }
  // painterly grain on the land
  float landA = max(tf.a, max(tm.a, tn.a));
  col *= 1.0 + (hash(floor(uv * uTexSize)) - 0.5) * 0.05 * landA;
  // distant rain and snow falling across the scene; underwater, specks of marine snow drifting down
  if (uRain > 0.0 && under < 0.5) {
    vec2 g = vec2(p.x * 160.0 + v * (8.0 + uWind * 40.0), v * 9.0 + uTime * 12.0);
    vec2 cell = floor(g);
    float h = hash(cell);
    float lx = abs(fract(g.x) - 0.2 - 0.6 * hash(cell + 3.3));
    float streak = step(1.0 - 0.4 * uRain, h) * smoothstep(0.1, 0.0, lx) * smoothstep(0.0, 0.4, fract(g.y)) * smoothstep(1.0, 0.6, fract(g.y));
    col = mix(col * (1.0 - 0.1 * uRain), vec3(0.8, 0.85, 0.9) * (1.0 - uNight * 0.7), streak * 0.3);
  }
  float flakes = max(uSnow * (1.0 - under), under * 0.35);
  if (flakes > 0.0) {
    for (int k = 0; k < 2; k++) {
      float sc = k == 0 ? 50.0 : 90.0;
      float fall = (k == 0 ? 2.2 : 1.4) * (under > 0.5 ? 0.08 : 1.0);
      vec2 g = vec2(p.x * sc + sin(v * 9.0 + uTime * 0.8 + float(k)) * 0.4 + uTime * uWind * 0.6, v * sc + uTime * fall);
      vec2 cell = floor(g);
      float h = hash(cell + float(k) * 17.0);
      if (h > 1.0 - 0.35 * flakes) {
        float d = length(fract(g) - 0.25 - 0.5 * vec2(hash(cell + 1.3), hash(cell + 2.9)));
        float size = under > 0.5 ? 0.05 : (k == 0 ? 0.12 : 0.09);
        col = mix(col, vec3(1.0) * (1.0 - uNight * 0.6), smoothstep(size, 0.02, d) * (under > 0.5 ? 0.35 : 0.85));
      }
    }
  }
  gl_FragColor = vec4(weUnfilm(col) * mix(1.0, uThrough, under * (1.0 - 0.8 * landA)), 1.0);
  #include <colorspace_fragment>
}`;

/** Build a vertical strip following a U-shaped path (left side → back → right side). */
function uStripGeometry(xl: number, xr: number, zb: number, zf: number, radius: number, yb: number, yt: number, inset = 0) {
  const path: THREE.Vector2[] = [];
  const r = Math.min(radius, (xr - xl) / 2 - 0.01, (zf - zb) - 0.01);
  const L = xl + inset, Rr = xr - inset, B = zb + inset;
  const seg = 14;
  path.push(new THREE.Vector2(L, zf));
  path.push(new THREE.Vector2(L, B + r));
  for (let k = 1; k < seg; k++) { const a = Math.PI + (k / seg) * (Math.PI / 2); path.push(new THREE.Vector2(L + r + Math.cos(a) * r, B + r + Math.sin(a) * r)); }
  path.push(new THREE.Vector2(L + r, B));
  path.push(new THREE.Vector2(Rr - r, B));
  for (let k = 1; k < seg; k++) { const a = -Math.PI / 2 + (k / seg) * (Math.PI / 2); path.push(new THREE.Vector2(Rr - r + Math.cos(a) * r, B + r + Math.sin(a) * r)); }
  path.push(new THREE.Vector2(Rr, B + r));
  path.push(new THREE.Vector2(Rr, zf));
  // subdivide long straight runs so the strip deforms nicely
  const pts: THREE.Vector2[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / 2));
    for (let k = 1; k <= n; k++) pts.push(a.clone().lerp(b, k / n));
  }
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = lens[lens.length - 1];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  pts.forEach((p, i) => {
    pos.push(p.x, yb, p.y, p.x, yt, p.y);
    uv.push(lens[i] / total, 0, lens[i] / total, 1);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, length: total, path: pts };
}

function woodTexture(seed = 3, base = '#9a6a3f', dark = '#6e4626') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
  const R = rng(seed);
  for (let i = 0; i < 90; i++) {
    const y = R() * 512;
    ctx.strokeStyle = `rgba(${dark === '#6e4626' ? '80,48,24' : '30,20,12'},${0.08 + R() * 0.16})`;
    ctx.lineWidth = 1 + R() * 3;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + (R() - 0.5) * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = R() * 512, y = R() * 512;
    ctx.strokeStyle = 'rgba(70,40,20,0.25)';
    for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x, y, 4 * k, 1.6 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function kraftTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c49a64'; ctx.fillRect(0, 0, 256, 64);
  // corrugated flutes seen on the cut edge
  ctx.fillStyle = '#a97f4e';
  for (let x = 0; x < 256; x += 8) { ctx.beginPath(); ctx.arc(x + 4, 32, 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#d8b07a'; ctx.fillRect(0, 0, 256, 12); ctx.fillRect(0, 52, 256, 12);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * What the box, its stand and the table are made of: in the realistic look they wear a material of the library, so much
 * larger than life (`scale`) as the land is smaller, in its own colour.
 */
const made = (material: THREE.MeshStandardMaterial, id: string, scale: number) => dress(material, { id, scale, tint: 0 }, { look: LOOK });

export function plaqueTexture(title: string, subtitle: string) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#e8cf8a'); g.addColorStop(0.5, '#c9a55a'); g.addColorStop(1, '#a8843f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#7d5f2a'; ctx.lineWidth = 10; ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = '#3b2c12';
  ctx.textAlign = 'center';
  ctx.font = '700 84px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(title.slice(0, 26) || 'My Diorama', 512, 120, 960);
  ctx.font = '600 44px Nunito, system-ui, sans-serif';
  ctx.fillText(subtitle.slice(0, 48), 512, 195, 960);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface FrameBounds { minX: number; maxX: number; minZ: number; maxZ: number; bottomY: number; topY: number; groundY: number; backGroundY: number }

/** What the backdrop paints: the resolved preset and choices, and what the diorama around it looks like. */
export interface BackdropSetup { resolved: ResolvedBackdrop; season: Season; snow: number; ground?: string }

/** What the weather and the moment do to the backdrop, besides the sky colours. */
export interface BackdropWeather { mist: number; mistColor: THREE.Color; rain: number; snow: number; flash: number; wind: number;
  /** how tall the clouds tower (0..1): a storm's sky is dark */
  deep: number;
  /** the wall is seen through a body of water, which dims it */
  body?: boolean }

const FLOCKS: Record<NonNullable<BackdropLife['flock']>, [number, number, number, number]> = {
  // kind, count, size (fraction of the wall's height), speed (wall heights per second)
  songbirds: [1, 6, 0.007, 0.08],
  geese: [2, 9, 0.009, 0.035],
  soarers: [3, 3, 0.013, 0.03],
  gulls: [4, 5, 0.011, 0.04],
  parrots: [5, 7, 0.008, 0.1],
};
/** how far each band slides as the camera turns, as a fraction of the strip's length per radian */
const PARALLAX: Record<Band, number> = { far: 0.022, mid: 0.011, near: 0 };
const NOON = skyAt(12).horizon.clone();
const WHITE = new THREE.Color(1, 1, 1), MOON = new THREE.Color(0.55, 0.62, 0.85);
const GREY = new THREE.Color(0.6, 0.62, 0.65);
const UNDER_TOP = new THREE.Color('#0d3a5a'), UNDER_HORIZON = new THREE.Color('#2f8fb0');

/** A data texture for a painted band (colour, or relief), or the clouds; its pixels arrive from the painter. */
function paintTexture(format: THREE.PixelFormat, srgb: boolean, wrapS: THREE.Wrapping) {
  const t = new THREE.DataTexture(new Uint8Array(format === THREE.RedFormat ? 1 : 4), 1, 1, format, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  // mirrored at the ends, so a band slid sideways for depth never shows a smeared edge
  t.wrapS = wrapS;
  t.wrapT = THREE.MirroredRepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Hands a texture new pixels; one that changes size is released first (its storage on the GPU has a fixed size). */
function setPixels(t: THREE.DataTexture, data: Uint8Array | Uint8ClampedArray, width: number, height: number) {
  if (t.image.width !== width || t.image.height !== height) t.dispose();
  t.image = { data: data as Uint8Array, width, height };
  t.needsUpdate = true;
}

export class Frame {
  group = new THREE.Group();
  backdrop?: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  style: FrameStyle = 'shoebox';
  setup: BackdropSetup = { resolved: resolveBackdrop('meadow'), season: 'summer', snow: 0 };
  table?: THREE.Mesh;
  plaque?: THREE.Mesh;
  /** resolves once the backdrop asked for last has been painted */
  ready: Promise<void> = Promise.resolve();
  private colorTex = {} as Record<Band, THREE.DataTexture>;
  private reliefTex = {} as Record<Band, THREE.DataTexture>;
  private cloudTex: THREE.DataTexture;
  private size: [number, number];
  private worker?: Worker | null;
  private job = 0;
  private onPainted?: () => void;
  private horizonV = 0.3;
  /** the foot and the top of the wall (m), and the water's surface where the sea round the box has one */
  private wall: [number, number] = [0, 1];
  private surface: number | null = null;
  private aspect = 4;
  private painted = '';
  private center = new THREE.Vector2();
  bounds!: FrameBounds;
  title = '';
  subtitle = '';
  floorY = 0;

  constructor(hiRes: boolean) {
    this.group.name = 'frame';
    this.size = hiRes ? [4096, 1024] : [2048, 512];
    for (const b of BANDS) {
      this.colorTex[b] = paintTexture(THREE.RGBAFormat, true, THREE.MirroredRepeatWrapping);
      this.reliefTex[b] = paintTexture(THREE.RedFormat, false, THREE.MirroredRepeatWrapping);
    }
    // the clouds tile round the walls as they drift
    this.cloudTex = paintTexture(THREE.RGBAFormat, false, THREE.RepeatWrapping);
    const [w, h] = this.size;
    this.uniforms = {
      weFilm: AIR.weFilm,
      uFar: { value: this.colorTex.far }, uMid: { value: this.colorTex.mid }, uNear: { value: this.colorTex.near },
      uFarR: { value: this.reliefTex.far }, uMidR: { value: this.reliefTex.mid }, uNearR: { value: this.reliefTex.near }, uClouds: { value: this.cloudTex },
      uTop: { value: new THREE.Color('#4f8ed6') }, uHorizon: { value: new THREE.Color('#cfe4f2') }, uSunColor: { value: new THREE.Color('#fff1cf') },
      uRefHaze: { value: new THREE.Color() }, uLiveHaze: { value: new THREE.Color() }, uMistColor: { value: new THREE.Color() },
      uAmbient: { value: new THREE.Color(0.38, 0.38, 0.38) }, uLightCol: { value: new THREE.Color(1, 1, 1) },
      uBandHaze: { value: new THREE.Vector3() }, uShiftX: { value: new THREE.Vector3() }, uShiftY: { value: new THREE.Vector3() },
      uNight: { value: 0 }, uDusk: { value: 0 }, uSunUp: { value: 1 }, uOvercast: { value: 0 }, uTime: { value: 0 },
      uHorizonV: { value: 0.3 }, uAspect: { value: 4 }, uUnderwater: { value: 0 }, uBeams: { value: 1 }, uThrough: { value: 1 }, uWaterV: { value: 2 }, uSeaTop: { value: new THREE.Color() }, uSeaHorizon: { value: new THREE.Color() }, uLightLow: { value: 0.5 },
      uMist: { value: 0 }, uValley: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uFlash: { value: 0 }, uDeep: { value: 0 }, uWind: { value: 0.3 }, uCloudShift: { value: 0 },
      uFlock: { value: new THREE.Vector4() }, uLife: { value: new THREE.Vector4() }, uBubbles: { value: 0 },
      uTexSize: { value: new THREE.Vector2(w, h) },
      uSun: { value: new THREE.Vector2(0.5, 0.8) }, uMoon: { value: new THREE.Vector2(0.3, 0.8) }, uLightPos: { value: new THREE.Vector2(0.5, 0.8) },
    };
  }

  build(style: FrameStyle, setup: BackdropSetup, b: FrameBounds, title: string, subtitle: string) {
    this.clear();
    this.style = style;
    this.bounds = b;
    this.title = title; this.subtitle = subtitle;
    this.setup = setup;
    this.center.set((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    if (style === 'island' || style === 'open') return;
    const margin = style === 'museum' ? 1.2 : 1.0;
    const xl = b.minX - margin, xr = b.maxX + margin, zb = b.minZ - margin, zf = b.maxZ + (style === 'museum' ? 0.4 : 0.6);
    const yb = b.bottomY - (style === 'museum' ? 0 : 0.05);
    const yt = Math.max(b.topY, b.groundY + (xr - xl) * 0.36);
    const radius = style === 'museum' ? (xr - xl) * 0.22 : 0.7;
    const strip = uStripGeometry(xl, xr, zb, zf, radius, yb, yt);
    this.aspect = strip.length / (yt - yb);
    // horizon: a little above the back of the terrain
    this.horizonV = Math.min(0.62, Math.max(0.12, (b.backGroundY + 1.2 - yb) / (yt - yb)));
    this.uniforms.uHorizonV.value = this.horizonV;
    this.uniforms.uAspect.value = this.aspect;
    this.wall = [yb, yt];
    this.setBackdrop(setup);
    // The strip winds left→back→right, so its triangles face into the box: from outside the
    // walls are back-face culled and simply vanish, which keeps every viewing angle unobstructed.
    const mat = new THREE.ShaderMaterial({ vertexShader: backVert, fragmentShader: backFrag, uniforms: this.uniforms, side: THREE.FrontSide });
    this.backdrop = new THREE.Mesh(strip.geometry, mat);
    this.backdrop.name = 'backdrop';
    this.group.add(this.backdrop);

    if (style === 'shoebox') {
      const kraft = kraftTexture();
      // cardboard rim along the top edge
      const rimMat = made(new THREE.MeshStandardMaterial({ color: '#c39a66', roughness: 0.95, side: THREE.DoubleSide }), 'cardboard', 12);
      const rimPts = strip.path;
      const rim = new THREE.BufferGeometry();
      const rp: number[] = [], ri: number[] = [];
      const th = 0.28;
      rimPts.forEach((p, i) => {
        const prev = rimPts[Math.max(0, i - 1)], next = rimPts[Math.min(rimPts.length - 1, i + 1)];
        const tx = next.x - prev.x, tz = next.y - prev.y, l = Math.hypot(tx, tz) || 1;
        const nx = tz / l, nz = -tx / l; // outward normal for this winding
        rp.push(p.x, yt, p.y, p.x + nx * th, yt, p.y + nz * th);
        if (i > 0) { const a = (i - 1) * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      });
      rim.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      rim.setIndex(ri);
      rim.computeVertexNormals();
      this.group.add(new THREE.Mesh(rim, rimMat));
      // cut front edges showing the corrugated flutes
      const edgeMat = made(new THREE.MeshStandardMaterial({ map: kraft, roughness: 1 }), 'cardboard', 12);
      for (const x of [xl - th / 2, xr + th / 2]) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(th, yt - yb, 0.04), edgeMat);
        e.position.set(x, (yt + yb) / 2, zf);
        this.group.add(e);
      }
      // box floor
      const floor = new THREE.Mesh(new THREE.BoxGeometry(xr - xl + th * 2, 0.12, zf - zb + th), made(new THREE.MeshStandardMaterial({ color: '#b98f5c', roughness: 1 }), 'cardboard', 12));
      floor.position.set((xl + xr) / 2, yb - 0.06, (zb + zf) / 2 - th / 2);
      floor.receiveShadow = true;
      this.group.add(floor);
      this.floorY = yb - 0.12;
      // paper name tag taped on the front edge of the floor
      this.plaque = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: plaqueTexture(title, subtitle), roughness: 0.8 }));
      this.plaque.position.set(0, yb - 0.06, zf + 0.02);
      this.plaque.scale.setScalar(0.62);
      this.plaque.position.y = yb - 0.05;
      this.plaque.visible = false;
      this.group.add(this.plaque);
    } else {
      // museum: dark wooden plinth with a brass plaque
      const wood = woodTexture(5, '#5a3a22', '#2a180c');
      wood.repeat.set(3, 1);
      const pw = b.maxX - b.minX + 1.6, pd = b.maxZ - b.minZ + 1.6, ph = 1.6;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), made(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.05 }), 'walnut-veneer', 6));
      plinth.position.set((b.minX + b.maxX) / 2, b.bottomY - ph / 2, (b.minZ + b.maxZ) / 2 + 0.2);
      plinth.receiveShadow = true; plinth.castShadow = true;
      this.group.add(plinth);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.3, 0.16, pd + 0.3), made(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.4 }), 'walnut-veneer', 6));
      lip.position.set(plinth.position.x, b.bottomY - ph - 0.08, plinth.position.z);
      this.group.add(lip);
      this.floorY = b.bottomY - ph - 0.16;
      this.plaque = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshStandardMaterial({ map: plaqueTexture(title, subtitle), roughness: 0.35, metalness: 0.6 }));
      this.plaque.position.set(plinth.position.x, b.bottomY - ph / 2, plinth.position.z + pd / 2 + 0.01);
      this.plaque.scale.setScalar(Math.min(1, pw / 9));
      this.group.add(this.plaque);
      const capMat = made(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 }), 'walnut-veneer', 6);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(xr - xl + 0.4, 0.3, 0.4), capMat);
      cap.position.set((xl + xr) / 2, yt + 0.15, zb - 0.1);
      this.group.add(cap);
    }
    // table
    const tableTex = woodTexture(11);
    tableTex.repeat.set(6, 6);
    this.table = new THREE.Mesh(new THREE.CircleGeometry(Math.max(xr - xl, zf - zb) * 1.6, 64).rotateX(-Math.PI / 2), made(new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.75 }), 'european-oak-boards', 12));
    this.table.position.y = this.floorY - 0.01;
    this.table.receiveShadow = true;
    this.table.name = 'table';
    this.group.add(this.table);
  }

  /** where the surface of the water stands: a scene of the sea floor has its sky above it (null: there is no surface to see) */
  setSurface(y: number | null) { this.surface = y; this.uniforms.uWaterV.value = this.waterV ?? 2; }
  /** the same on the wall (0..1), where the painting is of the sea floor and has a sky */
  private get waterV() { const [a, b] = this.wall, { underwater, gloom } = this.setup.resolved.style; return underwater && !gloom && this.surface !== null && this.surface < b - 0.4 ? Math.max(this.horizonV, (this.surface - a) / (b - a)) : null; }

  setTitle(title: string, subtitle: string) {
    this.title = title; this.subtitle = subtitle;
    if (this.plaque) {
      const m = this.plaque.material as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.map = plaqueTexture(title, subtitle);
      m.needsUpdate = true;
    }
  }

  /** Paints the backdrop for a setup (in a worker); repaints only when something that shows in the painting changed. */
  setBackdrop(setup: BackdropSetup) {
    this.setup = setup;
    const r = setup.resolved, u = this.uniforms;
    const sky = this.waterV;
    u.uUnderwater.value = r.style.underwater ? 1 : 0; u.uBeams.value = r.style.gloom ? 0 : 1; u.uWaterV.value = sky ?? 2;
    (u.uRefHaze.value as THREE.Color).set(r.style.haze);
    (u.uBandHaze.value as THREE.Vector3).set(bandHaze(r.bands.far), bandHaze(r.bands.mid), bandHaze(r.bands.near));
    const flock = sky === null ? r.life.flock : r.life.fish && 'gulls', f = flock ? FLOCKS[flock] : [0, 0, 0, 0];
    (u.uFlock.value as THREE.Vector4).set(f[0], f[1], f[2], f[3]);
    (u.uLife.value as THREE.Vector4).set(r.life.fireflies ? 1 : 0, r.life.aurora ? 1 : 0, r.life.shimmer ? 1 : 0, r.life.fish ? 1 : 0);
    u.uBubbles.value = r.life.bubbles ? 1 : 0;
    if (!this.backdrop && this.style !== 'shoebox' && this.style !== 'museum') return;
    const under = !!r.style.underwater;
    const key = JSON.stringify([r.bands, r.tint, r.height, r.clouds, r.seed, under ? '' : setup.season, under ? 0 : setup.snow, setup.ground, this.horizonV, sky && sky.toFixed(2)]);
    if (key === this.painted) return;
    this.painted = key;
    const horizon = 1 - this.horizonV, [W, H] = this.size;
    const job: PaintJob = {
      id: ++this.job,
      bands: BANDS.map((b) => ({
        // the far band is hazy and soft, so half the resolution does
        W: b === 'far' ? W / 2 : W, H: b === 'far' ? H / 2 : H, layers: r.bands[b],
        opts: { horizon, seed: r.seed, haze: r.style.haze, season: under ? 'summer' : setup.season, snow: under ? 0 : setup.snow, tint: r.tint[b], height: r.height, ground: setup.ground, flags: true },
      })),
      clouds: { W: W / 2, H: H / 2, amount: sky === null ? r.clouds : Math.max(r.clouds, 0.5), kind: r.style.cloudKind, horizon: sky === null ? horizon : 1 - sky, seed: r.seed + 2 },
    };
    this.ready = new Promise((res) => { this.onPainted = res; });
    const w = this.painter();
    if (w) w.postMessage(job);
    else this.receive(paintBackdrop(job));
  }

  /** the painting worker, made on first use; null where workers are unavailable (painting then happens here) */
  private painter() {
    if (this.worker === undefined) {
      try {
        this.worker = new Worker(new URL('./backdropWorker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent<PaintResult>) => this.receive(e.data);
        this.worker.onerror = () => { this.worker?.terminate(); this.worker = null; this.painted = ''; this.setBackdrop(this.setup); };
      } catch { this.worker = null; }
    }
    return this.worker;
  }

  private receive(res: PaintResult) {
    // a newer repaint has been asked for since: wait for that one
    if (res.id !== this.job) return;
    const [W, H] = this.size;
    BANDS.forEach((b, k) => {
      const w = b === 'far' ? W / 2 : W, h = b === 'far' ? H / 2 : H;
      setPixels(this.colorTex[b], res.bands[k].color, w, h);
      setPixels(this.reliefTex[b], res.bands[k].relief, w, h);
    });
    setPixels(this.cloudTex, res.clouds, W / 2, H / 2);
    this.onPainted?.();
  }

  applySky(s: SkyState, overcast: number, w: BackdropWeather) {
    const u = this.uniforms, { gloom: dark = 0, underwater: under } = this.setup.resolved.style;
    u.uThrough.value = w.body && !dark ? 1.9 : 1;
    (u.uTop.value as THREE.Color).copy(s.top);
    (u.uHorizon.value as THREE.Color).copy(s.horizon);
    (u.uSeaTop.value as THREE.Color).copy(UNDER_TOP).multiplyScalar((1 - s.night * 0.75) * (1 - dark));
    (u.uSeaHorizon.value as THREE.Color).copy(UNDER_HORIZON).multiplyScalar((1 - s.night * 0.7) * (1 - dark * 0.8));
    // the haze of the moment: the preset's haze, coloured the way the sky's horizon differs from noon's
    const live = (u.uLiveHaze.value as THREE.Color).copy(u.uRefHaze.value as THREE.Color);
    if (under) live.multiplyScalar(1 - s.night * 0.7);
    else {
      // land seen against a low sun is in shadow, so at golden hour and in twilight its haze is darker than the sky behind it
      const k = (1 - 0.35 * s.dusk) * (1 - 0.5 * s.night);
      live.setRGB(live.r * Math.min(1.15, s.horizon.r / NOON.r) * k, live.g * Math.min(1.15, s.horizon.g / NOON.g) * k, live.b * Math.min(1.15, s.horizon.b / NOON.b) * k, THREE.LinearSRGBColorSpace)
        .lerp(GREY, overcast * 0.5);
      // keep only a hint of the sky's colour, or a sunset would dye every distant hill the same orange
      const l = live.r * 0.299 + live.g * 0.587 + live.b * 0.114;
      live.lerp(new THREE.Color(l, l, l), 0.4);
    }
    (u.uMistColor.value as THREE.Color).copy(w.mistColor);
    (u.uSunColor.value as THREE.Color).copy(s.sunColor);
    // light on the painted land: the sky's own light from above, and the sun (or moon) from where it is painted
    const flat = overcast * 0.6;
    const amb = (u.uAmbient.value as THREE.Color).copy(s.hemiSky).lerp(WHITE, 0.65);
    amb.multiplyScalar((under ? 0.5 * (1 - dark * 0.5) : 0.38) * (1 - s.night * 0.85) + 0.05 + 0.62 * flat * s.sunUp + Math.min(1, w.flash) * 0.4);
    const lc = (u.uLightCol.value as THREE.Color);
    if (under) lc.setRGB(0.72, 0.9, 0.95).multiplyScalar(0.55 * (1 - s.night * 0.8) * (1 - dark));
    else lc.copy(WHITE).lerp(s.sunColor, 0.15 + 0.55 * s.dusk).multiplyScalar(s.sunUp * (1 - flat)).add(MOON.clone().multiplyScalar(0.13 * s.night));
    u.uNight.value = s.night;
    u.uDusk.value = s.dusk;
    u.uSunUp.value = s.sunUp;
    u.uOvercast.value = overcast;
    u.uMist.value = w.mist;
    u.uRain.value = w.rain;
    u.uSnow.value = w.snow;
    u.uFlash.value = Math.min(1, w.flash);
    u.uDeep.value = w.deep;
    u.uWind.value = w.wind;
    const hv = this.waterV ?? this.horizonV;
    const dayT = (s.hour - 6) / 12; // 0 sunrise .. 1 sunset
    const ang = dayT * Math.PI;
    (u.uSun.value as THREE.Vector2).set(0.82 - 0.64 * dayT, hv + (1 - hv) * 0.82 * Math.max(-0.2, Math.sin(ang)));
    const nt = ((s.hour + 6) % 24) / 12 - 1; // moon arc across the night
    (u.uMoon.value as THREE.Vector2).set(0.78 - 0.56 * (nt + 1) / 2, hv + (1 - hv) * (0.45 + 0.35 * Math.sin(((nt + 1) / 2) * Math.PI)));
    const lp = (u.uLightPos.value as THREE.Vector2).copy(s.night > 0.5 ? u.uMoon.value : u.uSun.value);
    // a low light rakes across the slopes; one high overhead lights them all alike
    u.uLightLow.value = 1 - THREE.MathUtils.smoothstep((lp.y - hv) / (1 - hv), 0.3, 0.85);
    // mist gathers in the valleys in the early morning, and in fog and rain
    const morning = THREE.MathUtils.smoothstep(s.hour, 4.5, 6.5) * (1 - THREE.MathUtils.smoothstep(s.hour, 8.5, 11));
    u.uValley.value = under ? 0 : Math.min(1, this.setup.resolved.style.mist * (0.25 + 0.6 * morning) + w.mist * 0.5);
  }

  /** Every frame: the clock, clouds drifting with the wind, and the bands sliding apart as the camera turns. */
  update(dt: number, t: number, eye: THREE.Vector3, target: THREE.Vector3) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uCloudShift.value = (u.uCloudShift.value + dt * (0.0012 + 0.008 * u.uWind.value)) % 1;
    const sx = u.uShiftX.value as THREE.Vector3, sy = u.uShiftY.value as THREE.Vector3;
    if (!this.backdrop || !this.setup.resolved.depth) { sx.set(0, 0, 0); sy.set(0, 0, 0); return; }
    // turning round the diorama slides distant land along with you; looking down from higher lifts it
    const yaw = THREE.MathUtils.clamp(Math.atan2(eye.x - this.center.x, eye.z - this.center.y), -1.4, 1.4);
    const pitch = THREE.MathUtils.clamp(Math.atan2(eye.y - target.y, Math.hypot(eye.x - target.x, eye.z - target.z)) - 0.45, -0.5, 0.8);
    sx.set(yaw * PARALLAX.far, yaw * PARALLAX.mid, yaw * PARALLAX.near);
    sy.set(-pitch * 0.03, -pitch * 0.015, 0);
  }

  clear() {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      c.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          // (the backdrop's paintings are textures in the shared uniforms, not a map: they outlive its material)
          const mat = m.material as THREE.Material & { map?: THREE.Texture };
          mat.map?.dispose();
          mat.dispose();
        }
      });
    }
    this.backdrop = undefined;
    this.table = undefined;
    this.plaque = undefined;
  }

  dispose() {
    this.clear();
    this.worker?.terminate();
    this.worker = null;
    for (const b of BANDS) { this.colorTex[b].dispose(); this.reliefTex[b].dispose(); }
    this.cloudTex.dispose();
  }
}
