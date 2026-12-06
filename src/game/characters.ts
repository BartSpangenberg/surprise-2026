import * as THREE from 'three';
import * as P from './props';
import { headTexture } from '../heads';

export interface Ufo {
  group: THREE.Group;
  beam: THREE.Mesh;
  /** 0..1 beam opacity. */
  setBeam(v: number): void;
  update(dt: number, t: number): void;
}

export function makeUfo(): Ufo {
  const group = new THREE.Group();
  const hull = P.std(0xa1a9b8, { metalness: 0.85, roughness: 0.25 });
  const disc = P.mesh(new THREE.SphereGeometry(1.8, 32, 16), hull);
  disc.scale.y = 0.25;
  group.add(disc);
  group.add(P.mesh(new THREE.TorusGeometry(1.75, 0.12, 8, 40), P.std(0x6b7280, { metalness: 0.8, roughness: 0.3 })).rotateX(Math.PI / 2));
  const dome = P.mesh(
    new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.2 }),
    0,
    0.25,
  );
  group.add(dome);
  // a little alien inside
  const alien = P.mesh(new THREE.SphereGeometry(0.32, 16, 12), P.std(0x4ade80), 0, 0.55);
  alien.scale.y = 1.2;
  group.add(alien);
  for (const x of [-0.12, 0.12]) group.add(P.mesh(new THREE.SphereGeometry(0.09, 8, 6), P.std(0x000000, { roughness: 0.1 }), x, 0.62, 0.27));

  const lights: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mat = P.glow(i % 2 ? 0xfacc15 : 0x22d3ee, 2);
    lights.push(mat);
    group.add(P.mesh(new THREE.SphereGeometry(0.1, 8, 6), mat, Math.cos(a) * 1.55, -0.12, Math.sin(a) * 1.55));
  }

  const beamGeo = new THREE.ConeGeometry(1.4, 1, 32, 1, true);
  beamGeo.translate(0, -0.5, 0); // apex at the ufo, base below
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x86efac,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  group.add(beam);
  P.castAll(disc);

  return {
    group,
    beam,
    setBeam(v) {
      beamMat.opacity = v * 0.45;
      beam.visible = v > 0.01;
    },
    update(_dt, t) {
      group.rotation.y = t * 1.5;
      lights.forEach((m, i) => (m.emissiveIntensity = Math.sin(t * 10 + i) > 0 ? 3 : 0.3));
      // beam always reaches the ground
      beam.scale.y = Math.max(0.01, group.position.y);
    },
  };
}

export interface Bart {
  group: THREE.Group;
  /** Club swing angle: negative = backswing, positive = follow-through. */
  setSwing(a: number): void;
  setWalk(t: number, moving: boolean): void;
}

/**
 * Bart, a cartoon golfer. Facing direction is the group's local +z;
 * the swing sends the ball towards local +x.
 */
export function makeBart(): Bart {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const jeans = P.std(0x1e3a8a);
  const shirt = P.std(0xf97316);
  const legs: THREE.Group[] = [];
  for (const x of [-0.16, 0.16]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.85, 0);
    hip.add(P.mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.85, 8), jeans, 0, -0.42));
    hip.add(P.mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), P.std(0xffffff), 0, -0.85, 0.06));
    body.add(hip);
    legs.push(hip);
  }
  body.add(P.mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.85, 12), shirt, 0, 1.28));
  // golf cap
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTexture('bart', 'ready'), transparent: true }));
  head.scale.set(0.95, 0.95, 1);
  head.position.y = 2.1;
  body.add(head);

  // club + arms swing together from the shoulders
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.55, 0.18);
  const lean = new THREE.Group();
  lean.rotation.x = -0.6;
  pivot.add(lean);
  const skin = P.std(0xf2c29b);
  for (const x of [-0.12, 0.12]) {
    const arm = P.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.65, 6), shirt, x, -0.3, 0);
    arm.rotation.z = -x * 0.8;
    lean.add(arm);
  }
  lean.add(P.mesh(new THREE.SphereGeometry(0.09, 8, 6), skin, 0, -0.62, 0));
  lean.add(P.mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), P.std(0xd4d4d8, { metalness: 0.8 }), 0, -1.25, 0));
  lean.add(P.mesh(new THREE.BoxGeometry(0.3, 0.12, 0.14), P.std(0x27272a, { metalness: 0.7 }), 0.08, -1.95, 0));
  body.add(pivot);
  P.castAll(group);

  return {
    group,
    setSwing(a) {
      pivot.rotation.z = a;
    },
    setWalk(t, moving) {
      const s = moving ? Math.sin(t * 11) * 0.55 : 0;
      legs[0].rotation.x = s;
      legs[1].rotation.x = -s;
      body.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.08 : 0;
    },
  };
}
