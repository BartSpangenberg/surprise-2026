import * as THREE from 'three';
import type { Theme } from './themes';

export type StageUpdate = (dt: number, t: number) => void;

function skyTexture(colors: [string, string, string]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Persistent renderer, camera, lights and ground. Screens swap the "stage" content. */
export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly ground: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial>;
  private readonly fog = new THREE.Fog(0xcfe6f5, 45, 110);
  private skyCache = new Map<string, THREE.CanvasTexture>();
  private content: THREE.Object3D | null = null;
  private update: StageUpdate | null = null;
  private readonly clock = new THREE.Clock();
  private elapsed = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight(0xe6f4ff, 0x40662f, 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -24;
    sc.right = sc.top = 24;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    this.ground = new THREE.Mesh(new THREE.CircleGeometry(200, 48), new THREE.MeshStandardMaterial({ color: 0x5c9e43, roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.03;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.focus(0, 0);

    this.camera.position.set(0, 20, 20);
    this.camera.lookAt(0, 0, 0);

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** Sky, fog, lights and ground colour for a level theme. */
  applyTheme(theme: Theme) {
    let sky = this.skyCache.get(theme.id);
    if (!sky) this.skyCache.set(theme.id, (sky = skyTexture(theme.sky)));
    this.scene.background = sky;
    this.fog.color.set(theme.fog[0]);
    this.fog.near = theme.fog[1];
    this.fog.far = theme.fog[2];
    this.hemi.color.set(theme.hemi[0]);
    this.hemi.groundColor.set(theme.hemi[1]);
    this.hemi.intensity = theme.hemi[2];
    this.sun.color.set(theme.sun[0]);
    this.sun.intensity = theme.sun[1];
    this.ground.material.color.set(theme.ground);
  }

  /** Moves the sun (and its shadow frustum) to cover the given point. */
  focus(x: number, z: number) {
    this.sun.position.set(x + 14, 30, z + 12);
    this.sun.target.position.set(x, 0, z);
    this.ground.position.x = x;
    this.ground.position.z = z;
  }

  setStage(content: THREE.Object3D, update: StageUpdate) {
    if (this.content) {
      this.scene.remove(this.content);
      disposeTree(this.content);
    }
    this.content = content;
    this.update = update;
    this.scene.add(content);
  }

  private resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    this.elapsed += dt;
    this.update?.(dt, this.elapsed);
    this.renderer.render(this.scene, this.camera);
  }
}

/** Disposes geometries, materials and per-stage textures (textures marked userData.shared are kept). */
function disposeTree(root: THREE.Object3D) {
  const disposeMat = (m: THREE.Material) => {
    for (const key of ['map', 'emissiveMap'] as const) {
      const tex = (m as THREE.MeshStandardMaterial)[key];
      if (tex && !tex.userData.shared) tex.dispose();
    }
    m.dispose();
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}
