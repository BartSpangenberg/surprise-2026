import * as THREE from 'three';
import { THEMES, type Theme, type ThemeId } from './themes';
import * as P from './props';
import type { Updater } from './props';

export type V2 = [number, number];

export const BALL_R = 0.4;
export const CUP_R = 0.55;
export const PORTAL_R = 0.7;
const RAIL_T = 0.3;
const RAIL_H = 0.42;

/** Rect is [x1, z1, x2, z2]; circle is [x, z, r]. */
export interface ShapeDef {
  rect?: [number, number, number, number];
  circle?: [number, number, number];
}

export type Obstacle =
  | { type: 'wall'; a: V2; b: V2; t?: number }
  /** Rotating blades around a hub. `tower` adds the windmill building on the hub. */
  | { type: 'spinner'; c: V2; len: number; speed: number; blades: number; tower?: boolean }
  /** A block of length `len` (angle `rot`) sliding back and forth between a and b. */
  | { type: 'slider'; a: V2; b: V2; len: number; t?: number; rot?: number; period: number; phase?: number }
  | { type: 'bumper'; c: V2; r: number };

export type Zone =
  | ({ type: 'sand' } & ShapeDef)
  | ({ type: 'hazard' } & ShapeDef)
  | { type: 'boost'; c: V2; dir: V2; w: number; l: number; power?: number }
  | { type: 'portal'; a: V2; b: V2 };

export interface HoleDef {
  name: string;
  theme: ThemeId;
  par: number;
  /** Fairway outline in (x, z); rails run along every edge. */
  outline: V2[];
  tee: V2;
  cup: V2;
  obstacles?: Obstacle[];
  zones?: Zone[];
  /** Friction multiplier for the whole hole (the moon is slippery). */
  friction?: number;
}

/** Collision segment: a capsule of radius r from a to b. */
export interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
  /** Translational velocity of a moving wall. */
  vx?: number;
  vz?: number;
  /** Rotating wall around (cx, cz) with angular speed w. */
  spin?: { cx: number; cz: number; w: number };
  /** Restitution override (bumpers > 1). */
  bounce?: number;
  onHit?: () => void;
}

export interface ZoneRT {
  type: 'sand' | 'hazard' | 'boost' | 'portal';
  contains(x: number, z: number): boolean;
  dir?: V2;
  power?: number;
  exit?: V2;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltHole {
  def: HoleDef;
  theme: Theme;
  group: THREE.Group;
  segs: Seg[];
  zones: ZoneRT[];
  /** Current cup position (it can move!). */
  cup: V2;
  center: V2;
  size: { w: number; d: number };
  bounds: Bounds;
  friction: number;
  feltMat: THREE.MeshStandardMaterial;
  contains(x: number, z: number): boolean;
  update(dt: number, t: number): void;
  moveCup(x: number, z: number): void;
  /** A random free spot on the fairway, away from obstacles, hazards and the cup. */
  randomSpot(minFromCup?: number, awayFrom?: V2, minFromThat?: number): V2;
}

// ---------------------------------------------------------------- textures

const texCache = new Map<string, THREE.CanvasTexture>();
function cached(key: string, make: () => THREE.CanvasTexture) {
  let t = texCache.get(key);
  if (!t) {
    t = make();
    t.userData.shared = true;
    texCache.set(key, t);
  }
  return t;
}

function feltTexture(theme: Theme) {
  return cached(`felt-${theme.id}`, () =>
    P.canvasTex(64, 64, (g) => {
      g.fillStyle = theme.felt[0];
      g.fillRect(0, 0, 64, 64);
      if (theme.feltGrid) {
        g.strokeStyle = 'rgba(34,211,238,0.45)';
        g.lineWidth = 2;
        g.strokeRect(1, 1, 62, 62);
      } else {
        g.fillStyle = theme.felt[1];
        g.fillRect(0, 0, 64, 32);
      }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`;
        g.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
      }
    }, [0.25, 0.25]),
  );
}

const waterTex = () =>
  cached('water', () =>
    P.canvasTex(128, 128, (g) => {
      g.fillStyle = '#1e7fc9';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 3;
      for (let y = 8; y < 128; y += 22) {
        g.beginPath();
        for (let x = 0; x <= 128; x += 4) g.lineTo(x, y + Math.sin((x / 128) * Math.PI * 4) * 4);
        g.stroke();
      }
    }, [1, 1]),
  );

const lavaTex = () =>
  cached('lava', () =>
    P.canvasTex(128, 128, (g) => {
      g.fillStyle = '#7f1d1d';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * 128, y = Math.random() * 128, r = 6 + Math.random() * 18;
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, '#fde047');
        grad.addColorStop(0.4, '#f97316');
        grad.addColorStop(1, 'rgba(220,38,38,0)');
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }, [1, 1]),
  );

const sandTex = () =>
  cached('sand', () =>
    P.canvasTex(64, 64, (g) => {
      g.fillStyle = '#e8cf8a';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 700; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(120,90,40,0.18)' : 'rgba(255,255,255,0.25)';
        g.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
      }
    }, [1, 1]),
  );

const boostTex = () =>
  cached('boost', () =>
    P.canvasTex(64, 64, (g) => {
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = '#facc15';
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(12, 50);
      g.lineTo(32, 22);
      g.lineTo(52, 50);
      g.stroke();
    }, [1, 1]),
  );

// ---------------------------------------------------------------- helpers

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h;
}

function pointInPolygon(x: number, z: number, poly: V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const abx = bx - ax;
  const abz = bz - az;
  const ab2 = abx * abx + abz * abz;
  const t = ab2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / ab2));
  return Math.hypot(x - (ax + abx * t), z - (az + abz * t));
}

function shapeContains(s: ShapeDef, x: number, z: number, margin = 0) {
  if (s.rect) {
    const [x1, z1, x2, z2] = s.rect;
    return x >= Math.min(x1, x2) - margin && x <= Math.max(x1, x2) + margin && z >= Math.min(z1, z2) - margin && z <= Math.max(z1, z2) + margin;
  }
  if (s.circle) {
    const [cx, cz, r] = s.circle;
    return Math.hypot(x - cx, z - cz) <= r + margin;
  }
  return false;
}

/** Flat mesh for a zone shape; UVs are in world units / tile so textures tile evenly. */
function shapeMesh(s: ShapeDef, mat: THREE.Material, y: number, tile = 2): THREE.Mesh {
  let geo: THREE.BufferGeometry;
  let x = 0;
  let z = 0;
  let w = 1;
  let d = 1;
  if (s.rect) {
    const [x1, z1, x2, z2] = s.rect;
    w = Math.abs(x2 - x1);
    d = Math.abs(z2 - z1);
    x = (x1 + x2) / 2;
    z = (z1 + z2) / 2;
    geo = new THREE.PlaneGeometry(w, d);
  } else {
    const [cx, cz, r] = s.circle!;
    x = cx;
    z = cz;
    w = d = r * 2;
    geo = new THREE.CircleGeometry(r, 40);
  }
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

function boxBetween(a: V2, b: V2, t: number, h: number, mat: THREE.Material): THREE.Mesh {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len + t, h, t), mat);
  m.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2);
  m.rotation.y = -Math.atan2(dz, dx);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- build

export function buildHole(def: HoleDef): BuiltHole {
  const theme = THEMES[def.theme];
  const group = new THREE.Group();
  const segs: Seg[] = [];
  const zones: ZoneRT[] = [];
  const anim: Updater[] = [];
  /** Returns true if a point is too close to something to drop a ball there. */
  const keepouts: ((x: number, z: number) => boolean)[] = [];
  const rand = rng(hash(def.name));

  const feltMat = new THREE.MeshStandardMaterial({ map: feltTexture(theme), roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({ roughness: 0.6, ...theme.rail });
  const postMat = P.std(theme.post, { roughness: 0.5, metalness: 0.2 });
  const wallMat = P.std(theme.wall, { roughness: 0.6 });
  const obstacleMat = P.std(theme.obstacle, { roughness: 0.5 });
  const accentMat = P.std(theme.accent, { roughness: 0.4, emissive: theme.accent, emissiveIntensity: 0.25 });

  // fairway
  const shape = new THREE.Shape(def.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const fairway = new THREE.Mesh(new THREE.ShapeGeometry(shape), feltMat);
  fairway.rotation.x = -Math.PI / 2;
  fairway.receiveShadow = true;
  group.add(fairway);
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }), P.std(0x4a3524, { roughness: 1 }));
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -0.255;
  group.add(slab);

  // rails
  def.outline.forEach((a, i) => {
    const b = def.outline[(i + 1) % def.outline.length];
    group.add(boxBetween(a, b, RAIL_T, RAIL_H, railMat));
    segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r: RAIL_T / 2 });
  });
  for (const p of def.outline) {
    const post = P.mesh(new THREE.CylinderGeometry(0.22, 0.22, RAIL_H + 0.12, 10), postMat, p[0], (RAIL_H + 0.12) / 2, p[1]);
    post.castShadow = true;
    group.add(post);
  }

  // obstacles
  for (const o of def.obstacles ?? []) {
    if (o.type === 'wall') {
      const t = o.t ?? 0.4;
      group.add(boxBetween(o.a, o.b, t, RAIL_H, wallMat));
      segs.push({ ax: o.a[0], az: o.a[1], bx: o.b[0], bz: o.b[1], r: t / 2 });
    } else if (o.type === 'bumper') {
      const g = new THREE.Group();
      g.position.set(o.c[0], 0, o.c[1]);
      const topMat = P.std(theme.accent, { emissive: theme.accent, emissiveIntensity: 0.4, roughness: 0.3 });
      g.add(P.mesh(new THREE.CylinderGeometry(o.r, o.r * 1.08, 0.5, 28), obstacleMat, 0, 0.25));
      g.add(P.mesh(new THREE.TorusGeometry(o.r * 0.98, 0.07, 8, 28), topMat, 0, 0.36).rotateX(Math.PI / 2));
      g.add(P.mesh(new THREE.CylinderGeometry(o.r * 0.6, o.r * 0.6, 0.12, 24), topMat, 0, 0.54));
      P.castAll(g);
      group.add(g);
      let pulse = 0;
      segs.push({ ax: o.c[0], az: o.c[1], bx: o.c[0], bz: o.c[1], r: o.r, bounce: 1.15, onHit: () => (pulse = 1) });
      anim.push((dt) => {
        pulse = Math.max(0, pulse - dt * 4);
        g.scale.set(1 + pulse * 0.18, 1 - pulse * 0.1, 1 + pulse * 0.18);
        topMat.emissiveIntensity = 0.4 + pulse * 3;
      });
      keepouts.push((x, z) => Math.hypot(x - o.c[0], z - o.c[1]) < o.r + BALL_R + 0.4);
    } else if (o.type === 'slider') {
      const t = o.t ?? 0.5;
      const rot = o.rot ?? 0;
      const dx = Math.cos(rot);
      const dz = Math.sin(rot);
      const block = new THREE.Group();
      block.add(P.mesh(new THREE.BoxGeometry(o.len, RAIL_H + 0.08, t), obstacleMat, 0, (RAIL_H + 0.08) / 2));
      for (const s of [-1, 1]) block.add(P.mesh(new THREE.BoxGeometry(0.2, RAIL_H + 0.12, t + 0.04), accentMat, (s * (o.len - 0.2)) / 2, (RAIL_H + 0.12) / 2));
      block.rotation.y = -rot;
      P.castAll(block);
      group.add(block);
      const seg: Seg = { ax: 0, az: 0, bx: 0, bz: 0, r: t / 2, vx: 0, vz: 0 };
      segs.push(seg);
      const w = (Math.PI * 2) / o.period;
      const half = o.len / 2 - t / 2;
      const update = (_dt: number, time: number) => {
        const ph = w * time + (o.phase ?? 0);
        const s = 0.5 - 0.5 * Math.cos(ph);
        const ds = 0.5 * Math.sin(ph) * w;
        const cx = o.a[0] + (o.b[0] - o.a[0]) * s;
        const cz = o.a[1] + (o.b[1] - o.a[1]) * s;
        seg.ax = cx - dx * half;
        seg.az = cz - dz * half;
        seg.bx = cx + dx * half;
        seg.bz = cz + dz * half;
        seg.vx = (o.b[0] - o.a[0]) * ds;
        seg.vz = (o.b[1] - o.a[1]) * ds;
        block.position.set(cx, 0, cz);
      };
      update(0, 0);
      anim.push(update);
      keepouts.push((x, z) => distToSeg(x, z, o.a[0], o.a[1], o.b[0], o.b[1]) < o.len / 2 + BALL_R + 0.5);
    } else if (o.type === 'spinner') {
      const hubR = o.tower ? 0.45 : 0.32;
      segs.push({ ax: o.c[0], az: o.c[1], bx: o.c[0], bz: o.c[1], r: hubR });
      const blades: Seg[] = [];
      const rotor = new THREE.Group();
      rotor.position.set(o.c[0], 0, o.c[1]);
      for (let k = 0; k < o.blades; k++) {
        const seg: Seg = { ax: 0, az: 0, bx: 0, bz: 0, r: 0.17, spin: { cx: o.c[0], cz: o.c[1], w: o.speed } };
        blades.push(seg);
        segs.push(seg);
        const holder = new THREE.Group();
        holder.rotation.y = -(k * Math.PI * 2) / o.blades;
        holder.add(P.mesh(new THREE.BoxGeometry(o.len, 0.34, 0.34), obstacleMat, o.len / 2, 0.2));
        holder.add(P.mesh(new THREE.BoxGeometry(0.22, 0.38, 0.38), accentMat, o.len - 0.12, 0.2));
        rotor.add(holder);
      }
      P.castAll(rotor);
      group.add(rotor);
      const hub = P.mesh(new THREE.CylinderGeometry(hubR, hubR, o.tower ? 0.6 : 0.5, 16), accentMat, o.c[0], 0.3, o.c[1]);
      hub.castShadow = true;
      group.add(hub);

      let sails: THREE.Group | null = null;
      if (o.tower) {
        const white = P.std(0xf3efe6, { roughness: 0.7 });
        const red = P.std(0xc0262d, { roughness: 0.6 });
        group.add(P.castAll(P.mesh(new THREE.CylinderGeometry(0.28, 0.45, 3.2, 8), white, o.c[0], 1.6, o.c[1])));
        group.add(P.castAll(P.mesh(new THREE.ConeGeometry(0.5, 0.8, 8), red, o.c[0], 3.55, o.c[1])));
        sails = new THREE.Group();
        sails.position.set(o.c[0], 3.0, o.c[1] + 0.5);
        for (let i = 0; i < 4; i++) {
          const holder = new THREE.Group();
          holder.rotation.z = (i * Math.PI) / 2;
          holder.add(P.mesh(new THREE.BoxGeometry(0.35, 1.9, 0.05), i % 2 ? red : white, 0, 1));
          sails.add(holder);
        }
        group.add(P.castAll(sails));
      }
      const update = (_dt: number, time: number) => {
        const th = time * o.speed;
        rotor.rotation.y = -th;
        blades.forEach((s, k) => {
          const a = th + (k * Math.PI * 2) / o.blades;
          s.ax = o.c[0];
          s.az = o.c[1];
          s.bx = o.c[0] + Math.cos(a) * o.len;
          s.bz = o.c[1] + Math.sin(a) * o.len;
        });
        if (sails) sails.rotation.z = -time * 0.9;
      };
      update(0, 0);
      anim.push(update);
      keepouts.push((x, z) => Math.hypot(x - o.c[0], z - o.c[1]) < o.len + BALL_R + 0.5);
    }
  }

  // zones
  for (const zd of def.zones ?? []) {
    if (zd.type === 'sand') {
      group.add(shapeMesh(zd, new THREE.MeshStandardMaterial({ map: sandTex(), roughness: 1 }), 0.01));
      zones.push({ type: 'sand', contains: (x, z) => shapeContains(zd, x, z) });
    } else if (zd.type === 'hazard') {
      const lava = theme.hazard === 'lava';
      const tex = lava ? lavaTex() : waterTex();
      const mat = new THREE.MeshStandardMaterial(
        lava
          ? { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.6 }
          : { map: tex, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.92 },
      );
      group.add(shapeMesh(zd, mat, 0.012));
      anim.push((dt) => {
        tex.offset.x += dt * (lava ? 0.02 : 0.05);
        tex.offset.y += dt * (lava ? 0.03 : 0.015);
      });
      zones.push({ type: 'hazard', contains: (x, z) => shapeContains(zd, x, z) });
      keepouts.push((x, z) => shapeContains(zd, x, z, BALL_R + 0.6));
    } else if (zd.type === 'boost') {
      const len = Math.hypot(zd.dir[0], zd.dir[1]);
      const dir: V2 = [zd.dir[0] / len, zd.dir[1] / len];
      const tex = boostTex().clone();
      tex.userData.shared = false;
      tex.needsUpdate = true;
      tex.repeat.set(1, zd.l / zd.w);
      const holder = new THREE.Group();
      holder.position.set(zd.c[0], 0.014, zd.c[1]);
      holder.rotation.y = Math.atan2(-dir[0], -dir[1]);
      const pad = P.mesh(new THREE.PlaneGeometry(zd.w, zd.l), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.9 }));
      pad.rotation.x = -Math.PI / 2;
      holder.add(pad);
      group.add(holder);
      anim.push((dt) => (tex.offset.y -= dt * 1.5));
      zones.push({
        type: 'boost',
        dir,
        power: zd.power ?? 40,
        contains: (x, z) => {
          const rx = x - zd.c[0];
          const rz = z - zd.c[1];
          const along = rx * dir[0] + rz * dir[1];
          const across = -rx * dir[1] + rz * dir[0];
          return Math.abs(along) <= zd.l / 2 && Math.abs(across) <= zd.w / 2;
        },
      });
    } else if (zd.type === 'portal') {
      const colors = [0xd946ef, 0x22d3ee];
      [zd.a, zd.b].forEach((p, i) => {
        const g = new THREE.Group();
        g.position.set(p[0], 0, p[1]);
        const col = colors[i];
        const disc = P.mesh(new THREE.CircleGeometry(PORTAL_R, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45 }), 0, 0.016);
        disc.rotation.x = -Math.PI / 2;
        const r1 = P.mesh(new THREE.TorusGeometry(PORTAL_R, 0.07, 8, 40), P.glow(col, 2.5), 0, 0.06).rotateX(Math.PI / 2);
        const r2 = P.mesh(new THREE.TorusGeometry(PORTAL_R * 0.6, 0.05, 8, 30), P.glow(col, 2), 0, 0.3).rotateX(Math.PI / 2);
        g.add(disc, r1, r2);
        group.add(g);
        anim.push((_dt, t) => {
          r2.position.y = 0.3 + Math.sin(t * 3 + i) * 0.2;
          g.rotation.y = t * (i ? -1.5 : 1.5);
          (disc.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 5 + i) * 0.15;
        });
        const exit = i ? zd.a : zd.b;
        zones.push({ type: 'portal', exit, contains: (x, z) => Math.hypot(x - p[0], z - p[1]) < PORTAL_R });
        keepouts.push((x, z) => Math.hypot(x - p[0], z - p[1]) < PORTAL_R + BALL_R + 0.5);
      });
    }
  }

  // tee mat
  const tee = P.mesh(new THREE.BoxGeometry(1.4, 0.03, 1.4), P.std(new THREE.Color(theme.felt[0]).multiplyScalar(0.7), { roughness: 1 }), def.tee[0], 0.015, def.tee[1]);
  tee.receiveShadow = true;
  group.add(tee);

  // cup + flag (movable)
  const cup: V2 = [def.cup[0], def.cup[1]];
  const cupGroup = new THREE.Group();
  cupGroup.position.set(cup[0], 0, cup[1]);
  const hole = P.mesh(new THREE.CircleGeometry(CUP_R, 40), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0.017);
  hole.rotation.x = -Math.PI / 2;
  const rim = P.mesh(new THREE.RingGeometry(CUP_R, CUP_R + 0.07, 40), P.std(0xffffff), 0, 0.018);
  rim.rotation.x = -Math.PI / 2;
  cupGroup.add(hole, rim);
  const flagGroup = new THREE.Group();
  const pole = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), P.std(0xf5f5f5, { metalness: 0.3, roughness: 0.4 }), 0, 1.3);
  pole.castShadow = true;
  flagGroup.add(pole);
  const flagGeo = new THREE.PlaneGeometry(1, 0.6, 8, 1);
  flagGeo.translate(0.5, 0, 0);
  const flag = P.mesh(flagGeo, P.std(theme.flag, { side: THREE.DoubleSide }), 0, 2.25);
  flag.castShadow = true;
  flagGroup.add(flag);
  cupGroup.add(flagGroup);
  group.add(cupGroup);
  const flagBase = (flagGeo.attributes.position.array as Float32Array).slice();

  // bounds
  const xs = def.outline.map((p) => p[0]);
  const zs = def.outline.map((p) => p[1]);
  const bounds: Bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  const center: V2 = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];

  // themed scenery
  theme.decorate({ group, rand, area: bounds, center, anim });

  const contains = (x: number, z: number) => pointInPolygon(x, z, def.outline);
  const staticSegs = segs.filter((s) => !s.spin && s.vx === undefined);

  return {
    def,
    theme,
    group,
    segs,
    zones,
    cup,
    center,
    size: { w: bounds.maxX - bounds.minX, d: bounds.maxZ - bounds.minZ },
    bounds,
    friction: def.friction ?? 1,
    feltMat,
    contains,
    update(dt, t) {
      for (const a of anim) a(dt, t);
      const pos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = flagBase[i * 3];
        pos.setZ(i, Math.sin(bx * 4 - t * 5) * 0.08 * bx);
      }
      pos.needsUpdate = true;
      flagGroup.rotation.y = Math.sin(t * 0.7) * 0.25;
    },
    moveCup(x, z) {
      cup[0] = x;
      cup[1] = z;
      cupGroup.position.set(x, 0, z);
    },
    randomSpot(minFromCup = 3, awayFrom, minFromThat = 0) {
      for (let i = 0; i < 600; i++) {
        const x = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
        const z = bounds.minZ + Math.random() * (bounds.maxZ - bounds.minZ);
        if (!contains(x, z)) continue;
        if (Math.hypot(x - cup[0], z - cup[1]) < minFromCup) continue;
        if (awayFrom && Math.hypot(x - awayFrom[0], z - awayFrom[1]) < minFromThat) continue;
        if (keepouts.some((k) => k(x, z))) continue;
        if (staticSegs.some((s) => distToSeg(x, z, s.ax, s.az, s.bx, s.bz) < BALL_R + s.r + 0.3)) continue;
        return [x, z];
      }
      return [def.tee[0], def.tee[1]];
    },
  };
}
