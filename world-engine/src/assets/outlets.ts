import type * as THREE from 'three';

/** A model marks every place that smoke comes out of, chimney pots and the mouths of vents, with an empty object of this name (`userData.size`: how wide it is next to a chimney pot). */
const OUTLET = 'smoke_outlet';
export function outletsOf(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.name.startsWith(OUTLET)) out.push(o); });
  return out;
}
