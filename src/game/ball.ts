import * as THREE from 'three';
import { HEAD_STATES, headTexture, type HeadState, type PlayerId } from '../heads';
import { BALL_R, type Seg, type ZoneRT } from './course';

const HEAD_SIZE = 1.35;

const ROLL_DECEL = 2.2; // constant rolling resistance (units/s²)
const DRAG = 0.55; // speed-proportional drag (1/s)
const RESTITUTION = 0.72;
const STOP_SPEED = 0.12;
const MAX_SPEED = 30;
const MAX_SUBSTEP = 0.06; // max distance per substep, avoids tunnelling
const BOOST_TOP_SPEED = 18;

export interface PhysMods {
  frictionMul: number;
  /** Constant acceleration while rolling (wind). */
  wind: [number, number] | null;
}

/** The ball is the other player's head: a camera-facing sprite with a blob shadow. */
export class Ball {
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  /** Height offset (sink animation, alien abduction). */
  y = 0;
  scale = 1;
  readonly group = new THREE.Group();
  private readonly sprite: THREE.Sprite;
  private readonly shadow: THREE.Mesh;
  private readonly textures: Record<HeadState, THREE.CanvasTexture>;
  private spin = 0;
  state: HeadState = 'ready';

  constructor(owner: PlayerId) {
    this.textures = Object.fromEntries(HEAD_STATES.map((s) => [s, headTexture(owner, s)])) as Record<HeadState, THREE.CanvasTexture>;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.ready, transparent: true }));
    this.sprite.scale.set(HEAD_SIZE, HEAD_SIZE, 1);
    this.group.add(this.sprite);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.group.add(this.shadow);
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }

  get moving() {
    return this.vx !== 0 || this.vz !== 0;
  }

  place(x: number, z: number) {
    this.x = x;
    this.z = z;
    this.vx = this.vz = 0;
  }

  setState(s: HeadState) {
    if (s === this.state) return;
    this.state = s;
    (this.sprite.material as THREE.SpriteMaterial).map = this.textures[s];
  }

  /** Syncs meshes to the physics state; the head spins while rolling and settles upright. */
  sync(dt: number, t: number) {
    const mat = this.sprite.material as THREE.SpriteMaterial;
    if (this.moving) {
      this.spin -= (this.vx * dt) / (BALL_R * 2.2);
    } else {
      const target = Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2;
      this.spin += (target - this.spin) * Math.min(1, dt * 6);
    }
    const idle = this.moving ? 0 : Math.sin(t * 2.2) * 0.04;
    mat.rotation = this.spin + idle;

    const bob = this.moving ? Math.abs(Math.sin(t * 18)) * Math.min(this.speed / 15, 1) * 0.12 : 0;
    this.group.position.set(this.x, 0, this.z);
    const s = HEAD_SIZE * this.scale;
    this.sprite.scale.set(s, s, 1);
    this.sprite.position.y = s / 2 + this.y + bob;
    const shadowScale = this.scale / (1 + Math.max(0, this.y) * 0.25);
    this.shadow.scale.setScalar(shadowScale);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * shadowScale;
  }
}

function collide(b: Ball, s: Seg) {
  const abx = s.bx - s.ax;
  const abz = s.bz - s.az;
  const ab2 = abx * abx + abz * abz;
  let t = ab2 < 1e-9 ? 0 : ((b.x - s.ax) * abx + (b.z - s.az) * abz) / ab2;
  t = Math.max(0, Math.min(1, t));
  const px = s.ax + abx * t;
  const pz = s.az + abz * t;
  let dx = b.x - px;
  let dz = b.z - pz;
  const d = Math.hypot(dx, dz);
  const min = BALL_R + s.r;
  if (d >= min) return;
  if (d < 1e-6) {
    dx = -abz || 1;
    dz = abx;
  }
  const len = Math.hypot(dx, dz);
  const nx = dx / len;
  const nz = dz / len;
  b.x = px + nx * min;
  b.z = pz + nz * min;

  // velocity of the wall at the contact point
  let wx = s.vx ?? 0;
  let wz = s.vz ?? 0;
  if (s.spin) {
    wx += -s.spin.w * (pz - s.spin.cz);
    wz += s.spin.w * (px - s.spin.cx);
  }
  let rvx = b.vx - wx;
  let rvz = b.vz - wz;
  const vn = rvx * nx + rvz * nz;
  if (vn < 0) {
    const e = s.bounce ?? RESTITUTION;
    rvx -= (1 + e) * vn * nx;
    rvz -= (1 + e) * vn * nz;
    b.vx = rvx + wx;
    b.vz = rvz + wz;
    if (s.bounce) {
      // bumpers always give a decent kick
      b.vx += nx * 3;
      b.vz += nz * 3;
    }
    s.onHit?.();
  }
}

/** Advances the ball. Returns true when it came to rest during this step. */
export function stepBall(b: Ball, segs: Seg[], zones: ZoneRT[], dt: number, mods: PhysMods): boolean {
  if (!b.moving) {
    // a resting ball can still be shoved by moving walls or a boost pad
    for (const s of segs) if (s.spin || s.vx !== undefined) collide(b, s);
    if (!b.moving && !zones.some((z) => z.type === 'boost' && z.contains(b.x, b.z))) return false;
  }
  const n = Math.min(60, Math.max(1, Math.ceil((Math.max(b.speed, 2) * dt) / MAX_SUBSTEP)));
  const h = dt / n;
  let boosting = false;
  for (let i = 0; i < n; i++) {
    let decel = ROLL_DECEL * mods.frictionMul;
    let drag = DRAG * mods.frictionMul;
    for (const z of zones) {
      if (z.type === 'sand' && z.contains(b.x, b.z)) {
        decel *= 3.5;
        drag *= 4;
      } else if (z.type === 'boost' && z.contains(b.x, b.z)) {
        boosting = true;
        const along = b.vx * z.dir![0] + b.vz * z.dir![1];
        if (along < BOOST_TOP_SPEED) {
          b.vx += z.dir![0] * z.power! * h;
          b.vz += z.dir![1] * z.power! * h;
        }
      }
    }
    if (mods.wind) {
      b.vx += mods.wind[0] * h;
      b.vz += mods.wind[1] * h;
    }
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0) {
      const ns = Math.max(0, sp - (decel + sp * drag) * h);
      b.vx *= ns / sp;
      b.vz *= ns / sp;
    }
    b.x += b.vx * h;
    b.z += b.vz * h;
    for (const s of segs) collide(b, s);
  }
  const sp = b.speed;
  if (sp > MAX_SPEED) {
    b.vx *= MAX_SPEED / sp;
    b.vz *= MAX_SPEED / sp;
  }
  if (!boosting && sp < STOP_SPEED) {
    b.vx = b.vz = 0;
    return true;
  }
  return false;
}
