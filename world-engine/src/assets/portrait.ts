import * as THREE from 'three';
import { withoutWeather } from '../core/air.ts';
import { photosOf } from '../materials/photos.mjs';

/** from the front, a little from the right and from above */
const FROM = new THREE.Vector3(0.9, 0.5, 1).normalize(), FOV = 28;
/** a plain bright sky over brown ground, for what mirrors its surroundings */
const DOME = {
  side: THREE.BackSide,
  vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 d;
void main() {
  float y = normalize(d).y;
  gl_FragColor = vec4(mix(vec3(0.24, 0.21, 0.17), mix(vec3(0.95, 0.97, 1.0), vec3(0.3, 0.5, 0.85), smoothstep(0.0, 0.8, y)), smoothstep(-0.05, 0.05, y)), 1.0);
}`,
};

export interface Sitting {
  /** how many pixels wide and high (192) */
  size?: number;
  /** nothing of it that is below y = 0 is shown: roots and foundations */
  buried?: boolean;
  /** its skeleton is posed, so that it is measured point by point */
  skinned?: boolean;
  type?: string;
  quality?: number;
}

/**
 * Takes the small pictures that stand for things in a library: each alone in daylight on a transparent ground, seen from
 * the front and a little above. It draws with an app's own renderer, whose store of photographs it shares, and leaves
 * that as it was; what the app shows on it has to be drawn again after every drawing (`after`).
 */
export class Portrait {
  private renderer: THREE.WebGLRenderer;
  private after: () => void;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.001, 5000);
  private key = new THREE.DirectionalLight('#fff1dc', 2.6);
  private last: Promise<unknown> = Promise.resolve();

  constructor(renderer: THREE.WebGLRenderer, after: () => void = () => {}) {
    this.renderer = renderer;
    this.after = after;
    const rim = new THREE.DirectionalLight('#cfe0ff', 0.8), sky = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial(DOME)), pmrem = new THREE.PMREMGenerator(renderer);
    rim.position.set(-3, 2, -4);
    this.scene.add(new THREE.HemisphereLight('#dfebf8', '#7d6e58', 0.75), this.key, this.key.target, rim);
    sky.add(dome);
    this.scene.environment = pmrem.fromScene(sky).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
    dome.geometry.dispose();
    dome.material.dispose();
  }

  /** The picture of an object as a data address, taken once its photographs are there. The object is on loan until then; pictures asked for at once are taken one after another. */
  take(object: THREE.Object3D, sitting: Sitting = {}): Promise<string> {
    const job = async () => {
      this.scene.add(object);
      try {
        this.stand(object, sitting);
        this.draw(sitting);
        await photosOf(this.renderer).whenReady();
        return this.draw(sitting);
      } finally { this.scene.remove(object); }
    };
    const taken = this.last.then(job, job);
    this.last = taken;
    return taken;
  }

  /** puts the camera where all of the object is in the picture, and the sun behind it */
  private stand(object: THREE.Object3D, { buried = false, skinned = false }: Sitting) {
    object.updateMatrixWorld(true);
    const { camera, key } = this, box = new THREE.Box3().setFromObject(object, skinned), ball = new THREE.Sphere(), v = new THREE.Vector3();
    const R = Math.max(1e-4, box.getBoundingSphere(ball).radius);
    if (buried) box.min.y = Math.max(0, box.min.y);
    box.getBoundingSphere(ball);
    let far = (R / Math.sin(THREE.MathUtils.degToRad(FOV / 2))) * 0.9;
    const look = () => {
      camera.position.copy(ball.center).addScaledVector(FROM, far);
      camera.near = far / 100;
      camera.far = far * 10;
      camera.lookAt(ball.center);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    };
    look();
    // (something tall or long reaches past the frame: a step back, until all of it is in)
    for (let i = 0; i < 3; i++) {
      let most = 0;
      object.traverse((o) => {
        const mesh = o as THREE.Mesh, at = mesh.isMesh && mesh.visible && mesh.geometry.attributes.position;
        if (!at) return;
        for (let k = 0, step = Math.max(1, at.count >> 13); k < at.count; k += step) {
          mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
          if (buried && v.y < 0) continue;
          v.project(camera);
          most = Math.max(most, Math.abs(v.x), Math.abs(v.y));
        }
      });
      if (most < 0.985) break;
      far *= most / 0.97;
      look();
    }
    key.position.copy(ball.center).add(v.set(2, 3.5, 2.5).multiplyScalar(R));
    key.target.position.copy(ball.center);
  }

  private draw({ size = 192, buried = false, type = 'image/webp', quality = 0.84 }: Sitting): string {
    const r = this.renderer, { toneMapping, toneMappingExposure, clippingPlanes } = r, across = r.getSize(new THREE.Vector2()), ratio = r.getPixelRatio(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), target = r.getRenderTarget();
    try {
      r.setRenderTarget(null);
      r.setPixelRatio(1);
      r.setSize(size, size, false);
      r.setClearColor(0, 0);
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.12;
      r.clippingPlanes = buried ? [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.01)] : [];
      withoutWeather(() => r.render(this.scene, this.camera));
      return r.domElement.toDataURL(type, quality);
    } finally {
      Object.assign(r, { toneMapping, toneMappingExposure, clippingPlanes });
      r.setClearColor(clear, alpha);
      r.setPixelRatio(ratio);
      r.setSize(across.x, across.y, false);
      r.setRenderTarget(target);
      this.after();
    }
  }

  dispose() { this.scene.environment?.dispose(); }
}
