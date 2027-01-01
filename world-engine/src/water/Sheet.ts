import * as THREE from 'three';
import { AIR_GLSL, useAir } from '../core/air.ts';
import { blank, FIELD_KEYS, HASH, MURK, pick, SHADOW, SHADOW_KEYS, SKY_MAP, VIEW, W, WATER_FIELD } from './field.ts';
import type { Uniforms } from './gpu.ts';

/** how the surface of a kind of water behaves, beyond its waves */
export interface SheetLook {
  /** when waves break into whitecaps, and how much foam they leave */
  foamBias: number; foamGain: number;
  /** foam that laps along the banks of still water */
  shore: number;
  /** light that shines through the crests */
  crest: number;
  /** how far off the things mirrored in it are taken to stand (m) */
  reflect: number;
  /** how much a current ruffles it */
  turbulence: number;
}

const VERT = /* glsl */ `
${WATER_FIELD}
uniform float uCell, uBoxOn; uniform vec4 uBox;
varying vec3 vW; varying vec2 vP, vOut; varying float vZ, vShoal;
#ifdef AROUND
uniform float uM, uTop, uRim;
#endif
void main() {
  #ifdef AROUND
  // rings of cells round the eye, each twice as coarse as the one inside it; near its rim a ring takes on the shape of the next
  float lv = position.y, s = uCell * exp2(lv); vec2 g = position.xz, c = floor(cameraPosition.xz / (2. * s)) * 2. * s;
  float mx = max(abs(g.x), abs(g.y)) / uM, m = smoothstep(.66, .92, mx); vec2 p = c + (g - mod(g, 2.) * m) * s; float ls = log2(s) + m;
  if (lv > uTop - .5 && mx > .999) p = c + g * s * uRim;
  #else
  vec2 p = position.xz; float ls = position.y;
  #endif
  // (at the sides of a box the water moves up and down only, so that it stays inside them)
  vec2 free = vec2(1.);
  vOut = vec2(0.);
  if (uBoxOn > .5) { vOut = step(uBox.zw, p) - step(p, uBox.xy); p = clamp(p, uBox.xy, uBox.zw); free = smoothstep(0., 1.5, min(p - uBox.xy, uBox.zw - p)); }
  float a = shoalAt(p); vec3 lod = max(vec3(ls) - log2(uLen / uFFTN), 0.), d = waveDisp(p, lod) * a; d.xz *= free;
  vec3 w = vec3(p.x + d.x, baseLevel(p) + d.y + rippleAt(p).x * uRippleGain, p.y + d.z);
  vW = w; vP = p; vShoal = a; vec4 mv = viewMatrix * vec4(w, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;

/** looking into the world drawn so far, and the light in the water: shared by the surface and the sides */
const LOOK = /* glsl */ `
${WATER_FIELD}${AIR_GLSL}${HASH}${SKY_MAP}${SHADOW}${VIEW}
uniform sampler2D uScene, uSceneZ, uSky;
uniform vec2 uRes;
uniform vec3 uSunDir, uSun, uAmbient, uAbsorb, uScatter, fogColor;
uniform float uTime, uGlow, uFilter, fogNear, fogFar;
vec3 unproject(vec2 uv, float z) { return cameraPosition + rayAt(uv, viewMatrix) * z; }
vec3 toScreen(vec3 p) { vec4 c = uProj * viewMatrix * vec4(p, 1.); return vec3(c.xy / c.w * .5 + .5, c.w); }
uniform float uSkyLit;
vec3 skyRadiance(vec3 d, float lod) { return textureLod(uSky, skyUv(d), lod).rgb * uSkyLit; }
vec3 inAir(vec3 c, vec3 p) {
  c = weMisted(c, p);
  #ifdef USE_FOG
  c = mix(c, fogColor, smoothstep(fogNear, fogFar, distance(p, cameraPosition)));
  #endif
  return c;
}
`;

const FRAG = /* glsl */ `
${LOOK}
varying vec3 vW; varying vec2 vP, vOut; varying float vZ, vShoal;
uniform sampler2DArray uDeriv; uniform sampler2D uReflect, uFoamTex, uNoise;
uniform mat4 uReflMat;
uniform float uMss, uReflOn, uReflY, uReflDist, uRain, uFoamBias, uFoamGain, uShore, uCrest, uTurbulence, uDry, uRings;
float hg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }

vec4 waves(vec2 p) { return texture(uDeriv, vec3(p / uLen.x, 0.)) * uCascade.x + texture(uDeriv, vec3(p / uLen.y, 1.)) * uCascade.y + texture(uDeriv, vec3(p / uLen.z, 2.)) * uCascade.z; }
float folding(vec2 p) { return texture(uDisp, vec3(p / uLen.x, 0.)).a + texture(uDisp, vec3(p / uLen.y, 1.)).a - 1.; }
/** foam by how much of the water it covers: streaks first, then a closed raft */
vec2 foamLayer(float cov, vec2 p) {
  vec4 a = texture(uFoamTex, p * .125), b = texture(uFoamTex, p * .41 + .31), c = texture(uFoamTex, p * 1.3 + .7);
  float t = a.r * .5 + b.b * .34 + c.r * .22, lo = 1.04 - cov * 1.06;
  return vec2(smoothstep(lo, lo + .22 + .1 * cov, t), c.g * .55 + texture(uFoamTex, p * 3.1).g * .45);
}
#ifdef SEEK
/** what a mirrored ray meets, searched for in the picture itself */
vec4 found(vec3 p, vec3 r, float dist) {
  float st = max(.1, dist * .028), t = st * (.4 + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))), pt = 0.;
  for (int i = 0; i < SEEK; i++) {
    vec3 c = toScreen(p + r * t); vec2 uv = c.xy; if (c.z <= uNear || min(uv.x, uv.y) < .001 || max(uv.x, uv.y) > .999) break;
    float z = lin(textureLod(uSceneZ, uv, 0.).r), dz = c.z - z;
    if (dz > 0. && z < uFar * .8 && dz < st * 2.6 + .3) {
      float lo = pt, hi = t;
      for (int j = 0; j < 5; j++) { float md = .5 * (lo + hi); vec3 e = toScreen(p + r * md); if (e.z > lin(textureLod(uSceneZ, e.xy, 0.).r)) hi = md; else lo = md; uv = e.xy; }
      vec2 q = min(uv, 1. - uv); return vec4(min(textureLod(uScene, uv, 0.).rgb, vec3(4.)), smoothstep(0., .09, min(q.x, q.y)));
    }
    pt = t; t += st; st *= 1.24;
  }
  return vec4(0.);
}
#endif
vec2 rings(vec2 p, float t) {
  vec2 s = vec2(0.);
  for (int k = 0; k < 3; k++) {
    float f = 2.2 + float(k) * 1.4; vec2 q = p * f + float(k) * 13.7, c = floor(q); float o = hash12(c + 5.), cyc = t * 1.25 + o * 7., n = floor(cyc), a = cyc - n;
    vec2 h = hash22(c + n * 3.1), d = q - c - .3 - h * .4; float r = length(d) + 1e-4, R = a * .46;
    s += d / r * sin((r - R) * 46.) * smoothstep(.09, 0., abs(r - R)) * (1. - a) * (1. - a) * step(hash12(c + n), .35 + .65 * uRain);
  }
  return s;
}

void main() {
  #ifdef AROUND
  // (a cell wholly beyond one side of the box is pressed flat against it, and would stand there as a strip of wall)
  if (max(abs(vOut.x), abs(vOut.y)) > .999) discard;
  #endif
  #ifdef BEYOND
  // (the rings round the eye have the water near it)
  if (max(abs(vP.x - cameraPosition.x), abs(vP.y - cameraPosition.z)) < uRings) discard;
  #endif
  vec2 suv = gl_FragCoord.xy / uRes; float rawZ = texture(uSceneZ, suv).r, sceneZ = lin(rawZ);
  vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 V = toEye / dist; bool below = !gl_FrontFacing;
  float sw = surfWeight(vP); vec4 sA = texture(uSurfA, surfUv(vP)), sB = texture(uSurfB, surfUv(vP)); vec2 vel = sB.xy * sw; float speed = length(vel);
  // (a cell may cut through a hillside between its corners: where the land is dry there is no water)
  if (uDry > .5 && sA.y < .002 && all(greaterThan(vP, uSurfRect.xy)) && all(lessThan(vP, uSurfRect.xy + uSurfRect.zw))) discard;

  // ---- how the surface tilts: the wind's waves, carried by the current, and the slopes of the current and the rings
  vec4 wv; vec2 foamP = vP, foamQ = vP; float flowMix = 0.;
  if (sw > .01 && speed > .004) {
    const float T = 1.5; float ph = uTime / T + texture(uNoise, vP * .037).r * 1.7, f0 = fract(ph), f1 = fract(ph + .5); flowMix = abs(f0 * 2. - 1.);
    vec2 q0 = vP - vel * (f0 - .5) * T, q1 = vP - vel * (f1 - .5) * T + 5.3; wv = mix(waves(q0), waves(q1), flowMix); foamP = q0; foamQ = q1;
  } else wv = waves(vP);
  float agit = 1. + uTurbulence * smoothstep(.3, 2.6, speed) * sw;
  vec2 slope = wv.xy / max(vec2(1.) + wv.zw, vec2(.32)) * vShoal * agit + sB.zw * sw;
  vec4 rp = rippleAt(vP);
  if (uRippleRect.w > .5) { float e = uRippleRect.z / 512.; slope += vec2(rippleAt(vP + vec2(e, 0.)).x - rippleAt(vP - vec2(e, 0.)).x, rippleAt(vP + vec2(0., e)).x - rippleAt(vP - vec2(0., e)).x) / (2. * e) * uRippleGain; }
  if (uRain > .01 && dist < 45.) slope += rings(vP, uTime) * .34 * smoothstep(45., 6., dist) * min(1., uRain * 1.6);
  // the waves too small to be seen from here make the surface rough instead
  float fp = length(fwidth(vP)), lost = uMss * vShoal * vShoal * clamp(log2(1. + fp * 9.) / log2(1. + uLen.x * 2.), 0., 1.) * agit + uRain * .006 * smoothstep(4., 40., dist);
  vec3 N = normalize(vec3(-slope.x, 1., -slope.y));

  // ---- foam
  float cap = clamp((uFoamBias - folding(vP)) * uFoamGain, 0., 1.) * vShoal, cov = max(cap, sA.z * sw), live = cov;
  float bed = max(vW.y - unproject(suv, sceneZ).y, 0.), depthV = below ? vW.y - bedAt(vP) : min(bed, vW.y - bedAt(vP) + .001);
  if (uShore > 0.) {
    float nz = texture(uNoise, vP * .09 + uTime * .008).r, d = max(depthV, 0.);
    float lap = smoothstep(.55, 1., sin(d * 9. - uTime * .9 + nz * 9.) * .5 + .5) * smoothstep(.75, .1, d) * .7 + smoothstep(.16, .0, d - nz * .09);
    cov = max(cov, clamp(lap * uShore, 0., .92) * step(rawZ, .99999));
  }
  vec2 fm = foamLayer(cov, foamP); if (flowMix > 0.) fm = mix(fm, foamLayer(cov, foamQ), flowMix);
  float foam = fm.x * smoothstep(.015, .09, cov); foam *= smoothstep(260., 40., dist) * .4 + .6;
  if (foam > .01) N = normalize(mix(N, vec3(N.x * .6 + (fm.y - .5) * .5, 1., N.z * .6 + (fm.y - .5) * .35), foam * .6));

  float sh = sunShadow(vW); vec3 ls = refract(-uSunDir, vec3(0., 1., 0.), .75);
  float aer = cov * cov * .9 + smoothstep(.2, .9, cov) * .5; vec3 scat = uScatter + aer * vec3(.55, .72, .74), ext = uAbsorb + scat;
  vec3 Kd = (uAbsorb + uScatter * .55) * uFilter / max(-ls.y, .35), col;

  if (!below) {
    float nv = dot(N, V); if (nv < .035) { N = normalize(N + V * (.035 - nv)); nv = .035; }
    float sig = sqrt(lost), F = .02 + .98 * pow(1. - nv, 5. * exp(-2.69 * sig)) / (1. + 22.7 * pow(sig, 1.5));

    // ---- mirrored: the sky, spread by the waves that can't be seen, and in front of it the world upside down
    vec3 R = reflect(-V, N); R.y = abs(R.y) * .85 + max(R.y, 0.) * .15 + sig * .55 * (1. - nv); R = normalize(vec3(R.x, max(R.y, .006), R.z));
    vec3 refl = skyRadiance(R, clamp(sig * 14., 0., 5.));
    // (the mirror holds for the water that stands at its level)
    if (uReflOn > .5 && abs(vW.y - uReflY) < .7) {
      vec4 q = uReflMat * vec4(vW + R * uReflDist, 1.); vec2 ru = q.xy / q.w; ru.y = max(ru.y, .002);
      vec2 e = smoothstep(vec2(-.02), vec2(.03), min(ru, 1. - ru)); vec4 pr = textureLod(uReflect, clamp(ru, .002, .998), clamp(sig * 9. + log2(1. + fp * 4.) * .3, 0., 4.));
      refl = mix(refl, pr.rgb / max(pr.a, .02), pr.a * min(e.x, e.y));
    }
    #ifdef SEEK
    else { vec4 f = found(vW + N * .02, R, dist); refl = mix(refl, f.rgb, f.a * .95); }
    #endif

    // ---- seen through: bend the eye's ray, let it land on the bed, and look that point up in the picture
    vec3 T = refract(-V, N, .7504); float ty = max(-T.y, .18), dv = bed, out_ = leaves(vW, T); vec2 ruv = suv; bool seen = false, open_ = uBoxOn > 1.5 && sceneZ > uFar * .9; // (straight on there is only sky)
    if (uBoxOn > 1.5) { dv = max(vW.y - bedAt(vP), 0.); for (int i = 0; i < 2; i++) dv = max(vW.y - bedAt(inBox((vW + T * min(dv / ty, min(40., out_))).xz)), 0.); dv = min(dv, bed); }
    for (int i = 0; i < 2; i++) {
      vec3 at = vW + T * min(dv / ty, min(40., out_)); at.xz = inBox(at.xz); vec3 c = toScreen(at); vec2 cu = clamp(c.xy, .001, .999); float z2 = lin(textureLod(uSceneZ, cu, 0.).r); vec3 w2 = unproject(cu, z2);
      if (z2 < vZ - .02 || w2.y > vW.y + .02 || (uBoxOn > 1.5 && z2 > uFar * .9)) break;
      vec2 ed = min(cu, 1. - cu); ruv = open_ ? cu : mix(suv, cu, smoothstep(0., .04, min(ed.x, ed.y))); dv = max(vW.y - w2.y, 0.); seen = true;
    }
    vec3 floor_ = texture(uScene, ruv).rgb;
    if (!seen && open_) {
      // (it ends behind a berg or a frond, or past the edge of the land: the bed beside that point, or a plain one)
      floor_ = vec3(.24, .25, .21) * (uSun * sh * max(uSunDir.y, 0.) / 3.14159 + uAmbient) * exp(-Kd * dv);
      vec3 at = vW + T * min(dv / ty, min(40., out_)); vec2 to = normalize(V.xz + 1e-5);
      for (int i = 0; i < 10; i++) {
        float off = float((i + 1) / 2) * dist * .05; vec3 q = at; q.xz = inBox(at.xz + vec2(-to.y, to.x) * (i % 2 == 0 ? off : -off)) + to * (.5 + dist * .01); q.y = bedAt(q.xz);
        vec3 c = toScreen(q); if (c.z <= 0. || min(min(c.x, c.y), min(1. - c.x, 1. - c.y)) < .002) continue;
        float z2 = lin(textureLod(uSceneZ, c.xy, 0.).r); if (z2 > vZ - .02 && z2 < uFar * .9 && unproject(c.xy, z2).y < vW.y + .02) { floor_ = textureLod(uScene, c.xy, 0.).rgb; break; }
      }
    }
    float path = min(dv / ty, out_); vec3 trans = exp(-ext * path), g = ext + Kd * ty;
    float ph = .05 + .30 * hg(dot(ls, -T), .7); vec3 src = scat * (uSun * mix(sh, 1., .12) * ph * smoothstep(0., .25, uSunDir.y + .05) + uAmbient * .5);
    vec3 refr = floor_ * trans + src * (1. - exp(-g * path)) / g;

    // ---- light through the crest when the sun stands behind it
    float hgt = max(vW.y - baseLevel(vP), 0.); vec3 tint = exp(-uAbsorb * 3.2) * uScatter / (uScatter + uAbsorb * .12 + .004);
    float back = pow(max(dot(-V, uSunDir), 0.), 3.); refr += tint * uSun * sh * uCrest * (hgt * back * pow(.5 - .5 * dot(uSunDir, N), 2.) * 1.6 + .035 * nv * nv * min(hgt, 2.));

    // ---- the sun's glitter: a Beckmann lobe, as wide as the slopes too small to see make it
    vec3 H = normalize(V + uSunDir); float nh = max(dot(N, H), 1e-3), vh = max(dot(V, H), 1e-3), nl = max(dot(N, uSunDir), 0.), a2 = lost + .00042;
    float t2 = (1. - nh * nh) / (nh * nh), D = exp(-t2 / a2) / (3.14159 * a2 * nh * nh * nh * nh), Gm = min(1., min(2. * nh * nv / vh, 2. * nh * nl / vh)), Fs = .02 + .98 * pow(1. - vh, 5.);
    vec3 spec = uSun * min(Fs * D * Gm / (4. * nv), 34.) * sh * smoothstep(-.01, .03, uSunDir.y) * weSunVis;

    col = mix(refr, refl, F) + spec * (1. - foam);
    vec3 fc = (uSun * sh * (.55 * max(dot(N, uSunDir), 0.) + .3 * uSunDir.y) / 3.14159 * 1.25 + uAmbient * .95) * vec3(.88, .92, .94) * (.62 + .5 * fm.y); col = mix(col, fc, foam * .94);
    if (uGlow > 0.) {
      float spark = .18 + 2.4 * smoothstep(.16, .62, texture(uFoamTex, vP * 1.9 + uTime * .021).g * texture(uFoamTex, vP * .57 - uTime * .013).g);
      col += vec3(.015, .30, .82) * uGlow * (rp.w * rp.w * .7 + live * .5 + foam * smoothstep(0., .3, live) * .4 + cov * .03 + smoothstep(.55, 1.4, speed) * .1 * sw) * spark;
    }
    col = mix(texture(uScene, suv).rgb, col, smoothstep(0., .035, bed));
    col = inAir(col, vW);
  } else {
    // ---- the underside: the world above shrunk into a round window, and a mirror of the bed beyond it
    vec3 D = -N; float ci = dot(D, V); if (ci < .03) { D = normalize(D + V * (.03 - ci)); ci = .03; }
    vec3 T = refract(-V, D, 1.3325); float F = 1.; vec3 up = vec3(0.);
    if (dot(T, T) > .1) {
      float ct = max(-dot(D, T), 1e-3), rs = (1.3325 * ci - ct) / (1.3325 * ci + ct), rp2 = (ci - 1.3325 * ct) / (ci + 1.3325 * ct); F = clamp(.5 * (rs * rs + rp2 * rp2), 0., 1.);
      T.y = max(T.y, .01); T = normalize(T); up = skyRadiance(T, 1.) + uSun * sh * weSunVis * (pow(max(dot(T, uSunDir), 0.), 1400.) * 40. + pow(max(dot(T, uSunDir), 0.), 90.) * .7);
      vec3 c = toScreen(vW + T * uReflDist); if (c.z > 0.) { vec2 e = min(c.xy, 1. - c.xy); float r2 = texture(uSceneZ, clamp(c.xy, .001, .999)).r; if (min(e.x, e.y) > 0. && r2 < .99999 && lin(r2) > vZ) up = mix(up, texture(uScene, c.xy).rgb, smoothstep(0., .08, min(e.x, e.y))); }
    }
    vec3 R = reflect(-V, D); R.y = min(R.y, -.02); R = normalize(R); vec3 g = ext + Kd * -R.y; float ph = .05 + .30 * hg(dot(ls, -R), .7);
    float dBed = max(vW.y - bedAt(vP), .1), pB = min(min(dBed / -R.y, 80.), leaves(vW, R)); vec3 src = uScatter * (uSun * sh * ph + uAmbient * .5), mir = src * (1. - exp(-g * pB)) / g;
    // (the bed that it mirrors: as it shows in the picture, or a plain one in the light there)
    vec3 floor_ = vec3(.24, .25, .21) * (uSun * sh * max(uSunDir.y, 0.) / 3.14159 + uAmbient) * exp(-Kd * dBed);
    vec3 at = vW + R * pB; at.xz = inBox(at.xz); vec3 c = toScreen(at); vec2 e = min(c.xy, 1. - c.xy); if (c.z > 0. && min(e.x, e.y) > 0.) { float z2 = lin(texture(uSceneZ, c.xy).r); if (z2 > vZ * .6) floor_ = mix(floor_, texture(uScene, c.xy).rgb, smoothstep(0., .1, min(e.x, e.y))); }
    mir += floor_ * exp(-ext * pB);
    col = mix(up, mir, F); col = mix(col, (uSun * sh * .06 + uAmbient * .35) * vec3(.8, .95, 1.), foam * .75);
    col += vec3(.015, .30, .82) * uGlow * (rp.w * 1.1 + foam * .6);
  }
  gl_FragColor = vec4(max(col, 0.), 1.);
}`;

/** the box's sides, where they cut the water: a pane of glass, with the water behind it */
const PANE_VERT = /* glsl */ `
${WATER_FIELD}
attribute vec3 aSide;
varying vec3 vW; varying vec2 vN; varying float vZ, vTop;
void main() {
  vec2 p = position.xz; float top = baseLevel(p) + waveDisp(p, vec3(0.)).y * shoalAt(p) + rippleAt(p).x * uRippleGain;
  vTop = max(top, aSide.z); vN = aSide.xy; vW = vec3(p.x, mix(aSide.z, vTop, position.y), p.y);
  vec4 mv = viewMatrix * vec4(vW, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const PANE_FRAG = /* glsl */ `
${LOOK}${MURK}
varying vec3 vW; varying vec2 vN; varying float vZ, vTop;
void main() {
  float deep = vTop - vW.y; if (deep <= 0.) discard;
  vec2 suv = gl_FragCoord.xy / uRes; vec3 rd = normalize(vW - cameraPosition), n = vec3(vN.x, 0., vN.y);
  // the ray bends as it goes in, and runs on to whatever it meets, or out through another side or the surface
  vec3 T = refract(rd, n, .7504), at; float most = min(leaves(vW - n * .01, T), 200.); bool free = uBoxOn > 1.5, turned = false, met = false; if (T.y > 0. && !free) most = min(most, deep / T.y);
  vec2 ruv = suv; float z0 = lin(textureLod(uSceneZ, suv, 0.).r), d = min(max(distance(unproject(suv, z0), vW), 0.), most);
  if (free) {
    // (among sides that mirror it, and under a surface that does, it comes to the bed in the end; b: how high over the bed it is)
    float far = min(most, 60.), s = 0., was = 0., a = max(vW.y - bedAt(inBox(vW.xz)), 0.), b = a;
    for (int i = 1; i < 21; i++) { was = s; a = b; s = far * pow(float(i) / 20., 1.6); at = vW + T * s; at.y = min(at.y, vTop * 2. - at.y); b = at.y - bedAt(inBox(at.xz)); if (b < 0.) { s = mix(was, s, a / (a - b)); met = true; break; } }
    at = vW + T * s; turned = at.y > vTop; if (turned) at.y = vTop * 2. - at.y;
    vec2 q = inBox(at.xz); turned = turned || distance(q, at.xz) > .15; at.xz = q; if (turned || z0 > uFar * .9) d = s;
  }
  for (int i = 0; i < 3; i++) {
    vec3 c = toScreen(turned || (free && i < 1 && z0 > uFar * .9) ? at : vW + T * d); if (c.z <= 0.) break;
    vec2 cu = clamp(c.xy, .001, .999); float z2 = lin(textureLod(uSceneZ, cu, 0.).r); if (z2 < vZ - .02 || (met && z2 > uFar * .9)) break;
    vec2 ed = min(cu, 1. - cu); ruv = mix(suv, cu, smoothstep(0., .04, min(ed.x, ed.y))); if (turned) break;
    d = clamp(dot(unproject(cu, z2) - vW, T), 0., most);
  }
  vec3 col = submerged(texture(uScene, ruv).rgb, vW, T, d, deep);
  // the pane mirrors a little of the room, and shines along the water's edge
  float F = .02 + .98 * pow(1. - max(dot(-rd, n), 0.), 5.); col = mix(col, skyRadiance(reflect(rd, n), 3.5) * .6, F * .55);
  col += (uAmbient * .5 + uSun * .06) * smoothstep(.022, .004, deep) * .6;
  gl_FragColor = vec4(inAir(max(col, 0.), vW), 1.);
}`;

export interface Box { minX: number; minZ: number; maxX: number; maxZ: number }

/** The surface of the water and the sides that cut through it: how they are shaped, and how light passes through them. */
export class Sheet {
  readonly group = new THREE.Group();
  readonly surface: THREE.ShaderMaterial;
  readonly pane: THREE.ShaderMaterial;
  readonly top: THREE.Mesh;
  readonly sides: THREE.Mesh;
  /** the world as it was drawn when the water's turn came: its colours and depths */
  readonly scene = { value: blank.black as THREE.Texture };
  readonly depth = { value: blank.white as THREE.Texture };
  /** called as the first part of the surface, and as the sides, are about to be drawn */
  before: (what: 'surface' | 'sides') => void = () => {};
  private outer: THREE.Mesh[] = [];
  /** the water beyond the rings round the eye, on the land's own points, and how far the rings reach (m) */
  private beyond: THREE.Mesh | null = null;
  private reach = 0;
  private around = false;
  private seek: number;

  /** `rays`: steps along each beam of light in the water; `seek`: steps in the search for what the surface mirrors (0: it only looks into the mirror picture) */
  constructor(foam: THREE.Texture, rays: number, seek: number) {
    this.seek = seek;
    const shared: Uniforms = useAir({
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...pick(...FIELD_KEYS, ...SHADOW_KEYS, 'uSky', 'uSkyLit', 'uRes', 'uSunDir', 'uSun', 'uAmbient', 'uAbsorb', 'uScatter', 'uNear', 'uFar', 'uTime', 'uGlow', 'uFilter', 'uBox', 'uBoxOn', 'uProj'),
      uScene: this.scene, uSceneZ: this.depth,
    });
    this.surface = new THREE.ShaderMaterial({
      name: 'water', vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, blending: THREE.NoBlending, fog: true, defines: seek ? { SEEK: seek } : {},
      uniforms: {
        ...shared, ...pick('uDeriv', 'uMss', 'uRain', 'uNoise'), uCell: { value: 0.2 }, uM: { value: 48 }, uTop: { value: 9 }, uRim: { value: 14 }, uDry: { value: 0 }, uRings: { value: 0 },
        uReflect: { value: blank.black }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uReflY: { value: 0 }, uFoamTex: { value: foam },
        uReflDist: { value: 30 }, uFoamBias: { value: 0.2 }, uFoamGain: { value: 1 }, uShore: { value: 0 }, uCrest: { value: 0.05 }, uTurbulence: { value: 0 },
      },
    });
    this.pane = new THREE.ShaderMaterial({
      name: 'water-side', vertexShader: PANE_VERT, fragmentShader: PANE_FRAG, transparent: true, blending: THREE.NoBlending, fog: true, defines: { RAYS: rays },
      uniforms: { ...shared, ...pick('uCaustic', 'uCausticL'), uShafts: { value: 24 } },
    });
    this.top = new THREE.Mesh(new THREE.BufferGeometry(), this.surface);
    this.sides = new THREE.Mesh(new THREE.BufferGeometry(), this.pane);
    this.adopt(this.top, 'water'); this.adopt(this.sides, 'water-sides');
  }
  private adopt(m: THREE.Mesh, name: string) {
    m.name = name; m.frustumCulled = false; m.raycast = () => {};
    m.onBeforeRender = () => this.before(name === 'water' ? 'surface' : 'sides');
    this.group.add(m);
  }

  look(l: SheetLook) {
    const u = this.surface.uniforms;
    u.uFoamBias.value = l.foamBias; u.uFoamGain.value = l.foamGain; u.uShore.value = l.shore; u.uCrest.value = l.crest; u.uReflDist.value = l.reflect; u.uTurbulence.value = l.turbulence;
  }

  /** the water of a box: a cell (`cell` metres wide) wherever `wet` says that there may be water */
  fill(box: Box, cell: number, wet: (x: number, z: number) => boolean) {
    this.shape(false);
    const w = box.maxX - box.minX, d = box.maxZ - box.minZ, nx = Math.max(2, Math.round(w / cell)), nz = Math.max(2, Math.round(d / cell)), at = new Int32Array((nx + 1) * (nz + 1)).fill(-1), fine = Math.log2(w / nx), pos: number[] = [], idx: number[] = [];
    const vertex = (i: number, j: number) => {
      const k = j * (nx + 1) + i;
      if (at[k] < 0) { at[k] = pos.length / 3; pos.push(box.minX + (i / nx) * w, fine, box.minZ + (j / nz) * d); }
      return at[k];
    };
    const here = new Uint8Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) here[j * (nx + 1) + i] = wet(box.minX + (i / nx) * w, box.minZ + (j / nz) * d) ? 1 : 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i;
      if (!(here[k] || here[k + 1] || here[k + nx + 1] || here[k + nx + 2])) continue;
      const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i, j + 1), e = vertex(i + 1, j + 1);
      idx.push(a, c, b, b, c, e);
    }
    const g = this.top.geometry;
    g.dispose();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.within(box);
    this.top.visible = idx.length > 0;
  }

  /** the panes along the box's edges: `edge` lists its points in turn, each with the height of the ground there */
  wall(runs: { nx: number; nz: number; points: { x: number; z: number; ground: number }[] }[]) {
    const pos: number[] = [], side: number[] = [], idx: number[] = [];
    for (const { nx, nz, points } of runs) {
      const base = pos.length / 3;
      for (const p of points) { pos.push(p.x, 0, p.z, p.x, 1, p.z); side.push(nx, nz, p.ground, nx, nz, p.ground); }
      // (points run so that the outside is on their right)
      for (let i = 0; i < points.length - 1; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = this.sides.geometry;
    g.dispose();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
    g.setIndex(idx);
    this.sides.visible = idx.length > 0;
  }

  /** water that runs on around the eye: rings of cells, each twice as coarse as the one inside it, cut into wedges so that those out of view are left out; `box` ends it, where it has an end; `ends`: the last ring is the end of them (see beyondRings) */
  spread(cell: number, levels: number, box: Box | null, M = 48, ends = false) {
    this.shape(true);
    this.within(box);
    const N = 10, pos: number[] = [], core: number[] = [], wedge: number[][] = Array.from({ length: N }, () => []);
    for (let l = 0; l < levels; l++) {
      const map = new Map<number, number>(), hole = l === 0 ? 0 : M / 2 - 2;
      const vertex = (x: number, z: number) => { const k = (x + M) * (2 * M + 2) + (z + M); let i = map.get(k); if (i === undefined) { i = pos.length / 3; pos.push(x, l, z); map.set(k, i); } return i; };
      for (let z = -M; z < M; z++) for (let x = -M; x < M; x++) {
        if (l > 0 && x >= -hole && x < hole && z >= -hole && z < hole) continue;
        const a = vertex(x, z), b = vertex(x + 1, z), c = vertex(x, z + 1), d = vertex(x + 1, z + 1), turn = Math.atan2(z + 0.5, x + 0.5) / (Math.PI * 2) + 1;
        (l < 2 ? core : wedge[Math.floor(turn * N) % N]).push(a, c, b, b, c, d);
      }
    }
    const position = new THREE.Float32BufferAttribute(pos, 3);
    const g = this.top.geometry;
    g.dispose();
    g.setAttribute('position', position);
    g.setIndex(core);
    this.outer = wedge.map((w, i) => {
      const e = new THREE.BufferGeometry(), m = new THREE.Mesh(e, this.surface), a = ((i + 0.5) / N) * Math.PI * 2;
      e.setAttribute('position', position); e.setIndex(w);
      m.userData.dir = [Math.cos(a), Math.sin(a)];
      this.adopt(m, 'water');
      return m;
    });
    const u = this.surface.uniforms;
    u.uCell.value = cell; u.uM.value = M; u.uTop.value = levels - 1; u.uRim.value = ends ? 1 : 14;
    // (the rings move with the eye in steps of two of their cells, so that much less is sure to be covered)
    this.reach = ends ? (M - 2) * cell * 2 ** (levels - 1) : 0;
    this.top.visible = true;
  }

  /** the water beyond the last ring: the cells of a land whose water stands at many levels (see cells.ts) */
  beyondRings({ points, index }: { points: Float32Array; index: Uint32Array }) {
    if (!this.beyond) {
      const { surface: m } = this;
      this.beyond = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
        name: 'water-beyond', vertexShader: VERT, fragmentShader: FRAG, side: m.side, forceSinglePass: true, transparent: true, blending: m.blending, fog: true, defines: { ...(this.seek ? { SEEK: this.seek } : {}), BEYOND: 1 },
        uniforms: { ...m.uniforms, uRings: { value: 0 } },
      }));
      this.adopt(this.beyond, 'water');
    }
    const g = this.beyond.geometry;
    g.dispose();
    g.setAttribute('position', new THREE.BufferAttribute(points, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    this.beyond.visible = index.length > 0;
  }
  private dropBeyond() {
    const m = this.beyond;
    if (!m) return;
    this.group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose();
    this.beyond = null;
  }
  private within(box: Box | null) {
    W.uBoxOn.value = box ? 1 : 0;
    if (box) W.uBox.value.set(box.minX, box.minZ, box.maxX, box.maxZ);
  }

  /** leaves out the wedges of open water this camera does not look at, and the rings where it is far from the land */
  aim(camera: THREE.PerspectiveCamera) {
    if (!this.outer.length) return;
    if (this.beyond) {
      const { x, z } = camera.position, box = W.uBox.value, near = Math.max(box.x - x, x - box.z, box.y - z, z - box.w) < this.reach;
      ((this.beyond.material as THREE.ShaderMaterial).uniforms.uRings as { value: number }).value = near ? this.reach * 0.92 : 0;
      this.top.visible = near;
      if (!near) { for (const m of this.outer) m.visible = false; return; }
    }
    const f = camera.getWorldDirection(new THREE.Vector3()), l = Math.hypot(f.x, f.z), wide = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, camera.aspect) * 1.2);
    const limit = l < 0.35 ? Math.PI : Math.min(Math.PI, (wide + Math.PI / this.outer.length + 0.3) / l), cos = Math.cos(limit);
    for (const m of this.outer) { const [x, z] = m.userData.dir as [number, number]; m.visible = limit > 3 || (x * f.x + z * f.z) / l > cos; }
  }

  /** everything that is drawn as water */
  get meshes(): THREE.Mesh[] { return [this.top, ...this.outer, ...(this.beyond ? [this.beyond] : []), this.sides]; }

  private shape(around: boolean) {
    for (const m of this.outer) { this.group.remove(m); m.geometry.dispose(); }
    this.outer = []; this.dropBeyond();
    if (around === this.around) return;
    this.around = around;
    this.surface.defines = { ...(this.seek ? { SEEK: this.seek } : {}), ...(around ? { AROUND: 1 } : {}) };
    this.surface.needsUpdate = true;
  }

  dispose() {
    this.dropBeyond();
    for (const m of this.meshes) m.geometry.dispose();
    this.surface.dispose(); this.pane.dispose();
  }
}
