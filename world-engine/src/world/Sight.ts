import * as THREE from 'three';
import { drawSimply, fullWithin, type BuiltModel } from '../assets/builder.ts';
import type { Quality } from '../core/types.ts';

/**
 * Of a land too large to see all of it closely: how finely each thing on it is drawn, and how often it is moved, by how
 * large it looks from where the camera is. Buildings and machines are simple shells from afar (`buildShell`) and drawn in
 * full once someone comes near; animals are moved less often the smaller they look, mammals are drawn as a simple shape
 * once they are tiny, and none is drawn while it is out of view.
 */
export class Sight {
  readonly eye = new THREE.Vector3(Infinity, 0, 0);
  /** when the camera last moved, by the clock that `look` is told */
  moved = 0;
  private frustum = new THREE.Frustum();
  private view = new THREE.Matrix4();
  private ball = new THREE.Sphere();

  /** before a picture is drawn: from where, and when */
  look(camera: THREE.Camera, time: number) {
    const e = camera.matrixWorld.elements, { eye } = this;
    if ((e[12] - eye.x) ** 2 + (e[13] - eye.y) ** 2 + (e[14] - eye.z) ** 2 > 0.01 || eye.x === Infinity) { eye.set(e[12], e[13], e[14]); this.moved = time; }
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  /** how far from the camera a thing is, from its walls on (m) */
  from(at: THREE.Vector3, radius: number) { return at.distanceTo(this.eye) - radius; }

  /**
   * Every how many pictures a thing that reaches so far round `at` is worth moving. An animal is shown or not by it, and
   * in its simple shape or not; `kept` is one that is always drawn.
   */
  every(m: BuiltModel, at: THREE.Vector3, radius: number, animal: boolean, kept = false): number {
    const size = radius / Math.max(0.1, this.from(at, radius));
    if (animal) {
      // (a little more than the view, for the shadows that fall into it)
      const seen = size > 0.0016 && this.frustum.intersectsSphere(this.ball.set(at, radius * 1.5 + 3));
      m.object.visible = seen || kept;
      if (!seen) return 10;
      if (m.far) drawSimply(m, size < (m.far.skin.geometry === m.far.simple ? 0.042 : 0.034));
    }
    return size > 0.02 ? 1 : size > 0.008 ? 2 : 4;
  }

  /** whether a building is near enough to be drawn in full; one that is (`full`) stays so a little further */
  near(at: THREE.Vector3, radius: number, quality: Quality, full = false) { return this.from(at, radius) < fullWithin(radius, quality) * (full ? 1.15 : 1); }
}
