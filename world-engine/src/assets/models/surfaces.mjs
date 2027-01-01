/*
 * Materials whose every point says what its surface is like, so that a whole machine is one mesh however many things it
 * is made of: paint, rubber, chrome, a lamp. Beside its colour a point carries `surf`, four bytes: how rough it is, how
 * metallic, its clear coat, and whether it gives light (0 no, up to a half: a lamp that is lit at night, up to 0.9: one
 * that is lit, over it: a screen or a sign, which shows its own colour by day and by night).
 */
import * as THREE from 'three';

const dark = { value: 0 };
/** 0 by day … 1 at night: the lamps of every model that wears these */
export const setNight = (k) => { dark.value = k; };

function surfaces(s) {
  s.uniforms.uDark = dark;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark; varying vec4 vSurf;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vSurf.x;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vSurf.y;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vSurf.w > 0.9) { totalEmissiveRadiance += 1.35 * pow(diffuseColor.rgb, vec3(1.35)); diffuseColor.rgb *= 0.12; }\nelse if (vSurf.w > 0.1) totalEmissiveRadiance += diffuseColor.rgb * mix(0.3, 2.2, max(step(0.6, vSurf.w), uDark));')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= vSurf.z;\n#endif');
}
const made = (Kind, o) => { const m = new Kind({ vertexColors: true, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = surfaces; m.customProgramCacheKey = () => 'surfaces'; return m; };
/** for what is seen close by, with its clear coat; for all else; and for glass, whose colour has a fourth number: how much of it one sees */
export const COATED = made(THREE.MeshPhysicalMaterial, { name: 'surfaces', clearcoat: 1, clearcoatRoughness: 0.13 });
export const PLAIN = made(THREE.MeshStandardMaterial, { name: 'surfaces' });
export const GLASS = made(THREE.MeshStandardMaterial, { name: 'glass', transparent: true, depthWrite: false, forceSinglePass: true });
/** what glass is shaded towards from afar, where one cannot look through it */
export const SHADE = new THREE.Color('#2b363c');
