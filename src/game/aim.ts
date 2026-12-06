import * as THREE from 'three';

export const MAX_SPEED = 21;
/** Pixels of drag for full power (capped to a share of the window height). */
const PULL_PX = 220;
const MIN_POWER = 0.04;

export interface AimOptions {
  camera: THREE.Camera;
  canvas: HTMLCanvasElement;
  parent: THREE.Object3D;
  ball: () => { x: number; z: number };
  canAim: () => boolean;
  /** Chaos: shoot in the opposite direction of a normal slingshot. */
  inverted: () => boolean;
  onShoot: (vx: number, vz: number) => void;
  onChange: (aiming: boolean, power: number) => void;
}

/**
 * Slingshot aiming. Click anywhere and drag: the ball goes the opposite way of the drag.
 * Power depends on the drag length in pixels (not on where you clicked), and the pointer
 * is captured, so full power is always reachable even when the ball is near the screen edge.
 */
export class Aim {
  private active = false;
  private power = 0;
  private rawDir = new THREE.Vector2(0, -1);
  private dir = new THREE.Vector2(0, -1);
  private start = { x: 0, y: 0 };
  private pointerId = -1;
  private readonly arrow = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly mat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.9 });
  private readonly dots: THREE.Mesh[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private readonly o: AimOptions) {
    this.shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.28), this.mat);
    const coneGeo = new THREE.ConeGeometry(0.38, 0.7, 16);
    coneGeo.rotateZ(-Math.PI / 2);
    this.head = new THREE.Mesh(coneGeo, this.mat);
    this.arrow.add(this.shaft, this.head);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), dotMat);
      this.dots.push(d);
      o.parent.add(d);
    }
    this.hide();
    o.parent.add(this.arrow);

    o.canvas.addEventListener('pointerdown', this.down);
    o.canvas.addEventListener('pointermove', this.move);
    o.canvas.addEventListener('pointerup', this.up);
    o.canvas.addEventListener('pointercancel', this.cancelEvt);
    window.addEventListener('keydown', this.key);
    o.canvas.addEventListener('contextmenu', this.context);
  }

  dispose() {
    this.cancel();
    this.o.canvas.removeEventListener('pointerdown', this.down);
    this.o.canvas.removeEventListener('pointermove', this.move);
    this.o.canvas.removeEventListener('pointerup', this.up);
    this.o.canvas.removeEventListener('pointercancel', this.cancelEvt);
    window.removeEventListener('keydown', this.key);
    this.o.canvas.removeEventListener('contextmenu', this.context);
  }

  get aiming() {
    return this.active;
  }

  /** Aborts the current aim (Escape, right click, or a chaos event). */
  cancel() {
    if (this.pointerId >= 0 && this.o.canvas.hasPointerCapture(this.pointerId)) {
      this.o.canvas.releasePointerCapture(this.pointerId);
    }
    this.pointerId = -1;
    const was = this.active;
    this.active = false;
    this.power = 0;
    this.hide();
    if (was) this.o.onChange(false, 0);
  }

  private down = (e: PointerEvent) => {
    if (e.button !== 0 || !this.o.canAim()) return;
    this.active = true;
    this.start = { x: e.clientX, y: e.clientY };
    this.pointerId = e.pointerId;
    this.o.canvas.setPointerCapture(e.pointerId);
    this.track(e);
  };

  private move = (e: PointerEvent) => {
    if (this.active) this.track(e);
  };

  private up = (e: PointerEvent) => {
    if (!this.active || e.button !== 0) return;
    const power = this.power;
    const dir = this.dir.clone();
    this.cancel();
    if (power >= MIN_POWER && this.o.canAim()) {
      // ease-in curve: fine control for short putts, full power still reachable
      const speed = MAX_SPEED * Math.pow(power, 1.25);
      this.o.onShoot(dir.x * speed, dir.y * speed);
    }
  };

  private cancelEvt = () => this.cancel();

  private key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.cancel();
  };

  private context = (e: Event) => {
    e.preventDefault();
    this.cancel();
  };

  private hide() {
    this.arrow.visible = false;
    this.dots.forEach((d) => (d.visible = false));
  }

  private ground(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.o.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.o.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.plane, hit);
  }

  private track(e: PointerEvent) {
    const px = Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y);
    const full = Math.min(PULL_PX, window.innerHeight * 0.28);
    this.power = Math.min(1, px / full);

    // direction: from the current pointer back towards where the drag started, on the ground
    const a = this.ground(this.start.x, this.start.y);
    const b = this.ground(e.clientX, e.clientY);
    if (a && b) {
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const len = Math.hypot(dx, dz);
      if (len > 1e-4) this.rawDir.set(dx / len, dz / len);
    }
    // the arrow always shows where the ball will really go
    this.dir.copy(this.rawDir).multiplyScalar(this.o.inverted() ? -1 : 1);
    this.render();
    this.o.onChange(true, this.power);
  }

  private render() {
    const b = this.o.ball();
    const p = this.power;
    const visible = p >= MIN_POWER;
    this.arrow.visible = visible;
    const L = 0.8 + p * 4.2;
    this.arrow.position.set(b.x, 0.12, b.z);
    this.arrow.rotation.y = -Math.atan2(this.dir.y, this.dir.x);
    const start = 0.55;
    this.shaft.scale.x = L - start;
    this.shaft.position.x = start + (L - start) / 2;
    this.head.position.x = L + 0.3;
    this.mat.color.setHSL((1 - p) * 0.33, 0.85, 0.5);

    // dotted "rubber band" behind the ball, opposite to the shot
    this.dots.forEach((d, i) => {
      const f = (i + 1) * 0.45 * (0.4 + p);
      d.visible = visible;
      d.position.set(b.x - this.dir.x * f, 0.1, b.z - this.dir.y * f);
    });
  }
}
