import * as THREE from 'three';
import * as P from './props';
import type { Area, Rand, Updater } from './props';

export type ThemeId = 'spain' | 'china' | 'money' | 'holland' | 'ai' | 'egypt' | 'space' | 'hawaii' | 'hell';

export interface DecorCtx {
  group: THREE.Group;
  rand: Rand;
  /** Bounding box of the course. */
  area: Area;
  center: [number, number];
  anim: Updater[];
}

export interface Theme {
  id: ThemeId;
  label: string;
  emoji: string;
  sky: [string, string, string];
  fog: [number, number, number];
  ground: number;
  hemi: [number, number, number];
  sun: [number, number];
  felt: [string, string];
  feltGrid?: boolean;
  rail: THREE.MeshStandardMaterialParameters;
  post: number;
  wall: number;
  obstacle: number;
  accent: number;
  flag: number;
  hazard: 'water' | 'lava';
  decorate(ctx: DecorCtx): void;
}

// ---------------------------------------------------------------- helpers

/** Places `n` objects around the course: outside the bbox (+margin) and within `radius` of its centre. */
function scatter(ctx: DecorCtx, n: number, margin: number, radius: number, make: (r: Rand) => THREE.Object3D) {
  const { area, center, rand } = ctx;
  let placed = 0;
  for (let i = 0; i < n * 20 && placed < n; i++) {
    const x = center[0] + (rand() * 2 - 1) * radius;
    const z = center[1] + (rand() * 2 - 1) * radius;
    if (x > area.minX - margin && x < area.maxX + margin && z > area.minZ - margin && z < area.maxZ + margin) continue;
    const o = make(rand);
    o.position.x += x;
    o.position.z += z;
    ctx.group.add(o);
    if (o.userData.update) ctx.anim.push(o.userData.update);
    placed++;
  }
}

/** Places one object at a fixed offset from the course centre. */
function at(ctx: DecorCtx, o: THREE.Object3D, x: number, z: number, y = 0) {
  o.position.set(ctx.center[0] + x, y, ctx.center[1] + z);
  ctx.group.add(o);
  if (o.userData.update) ctx.anim.push(o.userData.update);
  return o;
}

/** Ring of objects at a given radius (behind the course, skipping the camera side). */
function ring(ctx: DecorCtx, n: number, radius: number, make: (r: Rand, i: number) => THREE.Object3D, skipFront = true) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    if (skipFront && z > radius * 0.55) continue;
    const o = make(ctx.rand, i);
    at(ctx, o, x, z, o.position.y);
    o.lookAt(ctx.center[0], o.position.y, ctx.center[1]);
  }
}

function expand(a: Area, m: number): Area {
  return { minX: a.minX - m, maxX: a.maxX + m, minZ: a.minZ - m, maxZ: a.maxZ + m };
}

function groundPlane(ctx: DecorCtx, mat: THREE.Material, r = 150, y = -0.02) {
  const m = P.mesh(new THREE.CircleGeometry(r, 48), mat, ctx.center[0], y, ctx.center[1]);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  ctx.group.add(m);
  return m;
}

function strip(ctx: DecorCtx, mat: THREE.Material, x: number, z: number, w: number, d: number, y = 0.0) {
  const m = P.mesh(new THREE.PlaneGeometry(w, d), mat, ctx.center[0] + x, y, ctx.center[1] + z);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  ctx.group.add(m);
  return m;
}

const lavaTexture = () =>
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
  }, [1, 1]);

// ---------------------------------------------------------------- themes

export const THEMES: Record<ThemeId, Theme> = {
  spain: {
    id: 'spain',
    label: 'Spanje',
    emoji: '💃',
    sky: ['#1e6fd9', '#7cc0ff', '#ffe2a8'],
    fog: [0xf3d6a4, 50, 120],
    ground: 0xd8a35d,
    hemi: [0xfff1d6, 0xb07a3a, 1.2],
    sun: [0xffe4b0, 2.8],
    felt: ['#3a9d4a', '#43ad55'],
    rail: { color: 0xc81e1e, roughness: 0.5 },
    post: 0xfacc15,
    wall: 0xc81e1e,
    obstacle: 0x1c1917,
    accent: 0xfacc15,
    flag: 0xfacc15,
    hazard: 'water',
    decorate(ctx) {
      // bullring: striped arena wall and stands
      const stripes = P.canvasTex(512, 64, (g) => {
        for (let i = 0; i < 16; i++) {
          g.fillStyle = i % 2 ? '#b91c1c' : '#f5e6c8';
          g.fillRect(i * 32, 0, 32, 64);
        }
      }, [6, 1]);
      const R = Math.max(ctx.area.maxX - ctx.area.minX, ctx.area.maxZ - ctx.area.minZ) * 0.5 + 8;
      const wall = P.mesh(new THREE.CylinderGeometry(R, R, 1.6, 64, 1, true), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide }));
      at(ctx, wall, 0, 0, 0.8);
      const stands = P.mesh(new THREE.CylinderGeometry(R + 9, R + 1, 7, 64, 1, true), P.std(0xe7c9a0, { side: THREE.BackSide, flatShading: true }));
      at(ctx, stands, 0, 0, 4.4);
      // crowd dots on the stands
      const crowd = P.points({ count: 900, area: { minX: -1, maxX: 1, minZ: -1, maxZ: 1 }, y: [0, 0], color: 0xffffff, size: 0.5, speed: [0, 0], dir: 1 });
      const cp = crowd.obj.geometry.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(cp.count * 3);
      const palette = [0xef4444, 0xfacc15, 0xffffff, 0x1d4ed8, 0x111827, 0xf97316].map((c) => new THREE.Color(c));
      for (let i = 0; i < cp.count; i++) {
        const a = Math.random() * Math.PI * 2;
        const f = Math.random();
        cp.setXYZ(i, ctx.center[0] + Math.sin(a) * (R + 1.5 + f * 7.5), 1.5 + f * 6, ctx.center[1] + Math.cos(a) * (R + 1.5 + f * 7.5));
        const c = palette[i % palette.length];
        cols.set([c.r, c.g, c.b], i * 3);
      }
      crowd.obj.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      (crowd.obj.material as THREE.PointsMaterial).vertexColors = true;
      ctx.group.add(crowd.obj);
      // a bull, orange trees and flags inside the ring
      const b = P.bull();
      b.rotation.y = 2.4;
      at(ctx, b, ctx.area.maxX - ctx.center[0] + 3.5, -2);
      const flagTex = P.canvasTex(96, 64, (g) => {
        g.fillStyle = '#c60b1e'; g.fillRect(0, 0, 96, 64);
        g.fillStyle = '#ffc400'; g.fillRect(0, 16, 96, 32);
      });
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        at(ctx, P.flagPole(flagTex), x * (R * 0.7), z * (R * 0.6));
      }
      scatter(ctx, 10, 2.5, R - 1.5, P.orangeTree);
      // big sun
      const sun = P.mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe38a, fog: false }));
      at(ctx, sun, 40, -110, 45);
    },
  },

  china: {
    id: 'china',
    label: 'China',
    emoji: '🏮',
    sky: ['#3b1d4a', '#d9617a', '#ffd29a'],
    fog: [0xe8a98f, 45, 110],
    ground: 0x5f8f45,
    hemi: [0xffd8c2, 0x3d5c2a, 1.1],
    sun: [0xffc59a, 2.2],
    felt: ['#2f8f52', '#37a05d'],
    rail: { color: 0xb91c1c, roughness: 0.45 },
    post: 0xfacc15,
    wall: 0x9ca3af,
    obstacle: 0xb91c1c,
    accent: 0xfacc15,
    flag: 0xfacc15,
    hazard: 'water',
    decorate(ctx) {
      scatter(ctx, 6, 4, 26, P.pagoda);
      scatter(ctx, 14, 2.5, 22, P.bamboo);
      scatter(ctx, 12, 30, 80, (r) => P.mountain(r, 0x4f6f52, r() < 0.5));
      // great wall winding behind the course
      const stone = P.std(0x9ca3af, { flatShading: true });
      const back = ctx.area.minZ - ctx.center[1] - 14;
      for (let i = -10; i <= 10; i++) {
        const seg = P.mesh(new THREE.BoxGeometry(3.2, 2.2, 1.6), stone);
        const x = i * 3;
        at(ctx, seg, x, back + Math.sin(i * 0.5) * 3, 1.1);
        seg.rotation.y = -Math.cos(i * 0.5) * 0.45;
        for (const dx of [-1.1, 0, 1.1]) seg.add(P.mesh(new THREE.BoxGeometry(0.5, 0.5, 1.6), stone, dx, 1.35, 0));
        seg.castShadow = true;
      }
      // rising lanterns
      const lanterns = P.drifters({
        geo: new THREE.CylinderGeometry(0.25, 0.3, 0.55, 10),
        mat: P.glow(0xff5a1f, 2.2),
        count: 45,
        area: expand(ctx.area, 18),
        y: [1, 30],
        speed: [0.6, 1.4],
        dir: 1,
        tumble: 0.15,
      });
      ctx.group.add(lanterns.obj);
      ctx.anim.push(lanterns.update);
    },
  },

  money: {
    id: 'money',
    label: 'Geld als water',
    emoji: '💸',
    sky: ['#1a2e1a', '#7a9c3c', '#ffe08a'],
    fog: [0xc9c48a, 45, 110],
    ground: 0x2f5d3a,
    hemi: [0xfff3c4, 0x2f4d2a, 1.1],
    sun: [0xffe7a3, 2.4],
    felt: ['#1f7a3f', '#238847'],
    rail: { color: 0xf5b300, metalness: 0.85, roughness: 0.25 },
    post: 0xfde68a,
    wall: 0xf5b300,
    obstacle: 0x14532d,
    accent: 0xfde047,
    flag: 0x16a34a,
    hazard: 'water',
    decorate(ctx) {
      const windows = P.canvasTex(64, 64, (g) => {
        g.fillStyle = '#0b0f19';
        g.fillRect(0, 0, 64, 64);
        for (let y = 4; y < 64; y += 12) for (let x = 4; x < 64; x += 12) {
          g.fillStyle = Math.random() < 0.6 ? '#fde68a' : '#1f2937';
          g.fillRect(x, y, 7, 8);
        }
      }, [1, 1]);
      scatter(ctx, 26, 14, 55, (r) => P.skyscraper(r, windows));
      scatter(ctx, 18, 2, 14, P.coinStack);
      scatter(ctx, 8, 2.5, 14, P.goldBars);
      const bill = P.canvasTex(128, 56, (g) => {
        g.fillStyle = '#85bb65'; g.fillRect(0, 0, 128, 56);
        g.strokeStyle = '#2f5d2a'; g.lineWidth = 4; g.strokeRect(4, 4, 120, 48);
        g.fillStyle = '#2f5d2a'; g.font = 'bold 34px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('$100', 64, 30);
      });
      const rain = P.drifters({
        geo: new THREE.PlaneGeometry(0.9, 0.4),
        mat: new THREE.MeshStandardMaterial({ map: bill, side: THREE.DoubleSide }),
        count: 160,
        area: expand(ctx.area, 6),
        y: [0.1, 18],
        speed: [1.2, 2.4],
        dir: -1,
        tumble: 1.3,
      });
      ctx.group.add(rain.obj);
      ctx.anim.push(rain.update);
      // giant vault door behind the course
      const vault = new THREE.Group();
      const steel = P.std(0x9ca3af, { metalness: 0.9, roughness: 0.25 });
      vault.add(P.mesh(new THREE.CylinderGeometry(5, 5, 1, 40), steel).rotateX(Math.PI / 2));
      vault.add(P.mesh(new THREE.TorusGeometry(2, 0.3, 10, 30), P.std(0xfbbf24, { metalness: 0.9, roughness: 0.2 }), 0, 0, 0.6));
      for (let i = 0; i < 3; i++) {
        const spoke = P.mesh(new THREE.BoxGeometry(5, 0.3, 0.3), steel, 0, 0, 0.7);
        spoke.rotation.z = (i * Math.PI) / 3;
        vault.add(spoke);
      }
      at(ctx, vault, 0, ctx.area.minZ - ctx.center[1] - 10, 5.2);
      ctx.anim.push((_dt, t) => (vault.rotation.z = Math.sin(t * 0.3) * 0.4));
    },
  },

  holland: {
    id: 'holland',
    label: 'Holland',
    emoji: '🌷',
    sky: ['#5d8fd1', '#b7d4f0', '#eef4f8'],
    fog: [0xd8e6ef, 45, 115],
    ground: 0x5aa83c,
    hemi: [0xe6f4ff, 0x40662f, 1.15],
    sun: [0xfff0d8, 2.3],
    felt: ['#2f9e4c', '#36ad55'],
    rail: { color: 0xea7a1a, roughness: 0.55 },
    post: 0x1e3a8a,
    wall: 0x8a5530,
    obstacle: 0xc0262d,
    accent: 0xf3efe6,
    flag: 0xea7a1a,
    hazard: 'water',
    decorate(ctx) {
      // tulip fields: rows of colour, left and right of the course
      const colors = [0xef4444, 0xfacc15, 0xec4899, 0xf97316, 0xffffff, 0xa855f7];
      const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), P.std(0x2f7d32), 1600);
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), P.std(0xffffff, { roughness: 0.5 }), 1600);
      const m = new THREE.Matrix4();
      let n = 0;
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? ctx.area.minX - 22 : ctx.area.maxX + 4;
        for (let row = 0; row < 18 && n < 1600; row++) {
          const color = new THREE.Color(colors[Math.floor(row / 3) % colors.length]);
          for (let k = 0; k < 44 && n < 1600; k++) {
            const x = x0 + row * 1 + (Math.random() - 0.5) * 0.3;
            const z = ctx.area.minZ - 8 + k * 0.75 + (Math.random() - 0.5) * 0.3;
            m.makeTranslation(x, 0.25, z);
            stems.setMatrixAt(n, m);
            m.makeTranslation(x, 0.55, z);
            heads.setMatrixAt(n, m);
            heads.setColorAt(n, color);
            n++;
          }
        }
      }
      stems.count = heads.count = n;
      ctx.group.add(stems, heads);
      // canals
      const water = P.std(0x3b82c4, { roughness: 0.15, metalness: 0.3 });
      strip(ctx, water, ctx.area.minX - ctx.center[0] - 3, 0, 2.2, 90, 0.005);
      strip(ctx, water, ctx.area.maxX - ctx.center[0] + 3, 0, 2.2, 90, 0.005);
      // canal houses at the back, windmills, clouds
      for (let i = -6; i <= 6; i++) at(ctx, P.canalHouse(ctx.rand), i * 2.9, ctx.area.minZ - ctx.center[1] - 12);
      scatter(ctx, 5, 22, 45, P.windmillProp);
      scatter(ctx, 6, 4, 30, (r) => P.tree(r));
      for (let i = 0; i < 8; i++) {
        const c = P.cloud(ctx.rand);
        at(ctx, c, (ctx.rand() - 0.5) * 90, -30 - ctx.rand() * 40, 16 + ctx.rand() * 10);
        const sp = 0.4 + ctx.rand() * 0.6;
        const x0 = c.position.x;
        ctx.anim.push((_dt, t) => (c.position.x = x0 + ((t * sp + 45) % 90) - 45));
      }
    },
  },

  ai: {
    id: 'ai',
    label: 'AI-beveiliging',
    emoji: '🤖',
    sky: ['#02030a', '#0b1640', '#2a0f4a'],
    fog: [0x0a0f2a, 30, 95],
    ground: 0x05070f,
    hemi: [0x7c8cff, 0x120a2a, 0.9],
    sun: [0x9fb4ff, 1.4],
    felt: ['#0f1b3d', '#12224a'],
    feltGrid: true,
    rail: { color: 0x0e7490, emissive: 0x22d3ee, emissiveIntensity: 1.2, roughness: 0.3 },
    post: 0xa855f7,
    wall: 0x7e22ce,
    obstacle: 0xf43f5e,
    accent: 0x22d3ee,
    flag: 0x22d3ee,
    hazard: 'lava',
    decorate(ctx) {
      const grid = P.canvasTex(128, 128, (g) => {
        g.fillStyle = '#05070f';
        g.fillRect(0, 0, 128, 128);
        g.strokeStyle = '#22d3ee';
        g.globalAlpha = 0.55;
        g.lineWidth = 2;
        g.strokeRect(0, 0, 128, 128);
      }, [60, 60]);
      groundPlane(ctx, new THREE.MeshStandardMaterial({ map: grid, emissiveMap: grid, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 }), 150, -0.015);
      ring(ctx, 26, 21, P.serverRack);
      ring(ctx, 30, 30, P.serverRack);
      // floating padlocks
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        if (-Math.cos(a) > 0.3) continue; // keep the camera side clear
        const lock = P.padlock(i % 2 ? 0x22d3ee : 0xa855f7);
        at(ctx, lock, Math.sin(a) * 16, -Math.cos(a) * 16 - 4, 5 + (i % 3));
        ctx.anim.push((_dt, t) => {
          lock.rotation.y = t * 0.8 + i;
          lock.position.y = 5 + (i % 3) + Math.sin(t * 1.3 + i) * 0.5;
        });
      }
      // data particles streaming up
      const data = P.points({ count: 700, area: expand(ctx.area, 22), y: [0, 22], color: 0x22d3ee, size: 0.18, speed: [1.5, 4], dir: 1, additive: true });
      ctx.group.add(data.obj);
      ctx.anim.push(data.update);
      const data2 = P.points({ count: 300, area: expand(ctx.area, 22), y: [0, 22], color: 0xe879f9, size: 0.2, speed: [1, 3], dir: 1, additive: true });
      ctx.group.add(data2.obj);
      ctx.anim.push(data2.update);
    },
  },

  egypt: {
    id: 'egypt',
    label: 'Egypte',
    emoji: '🐫',
    sky: ['#2a6fbf', '#9cc9ef', '#ffe3b0'],
    fog: [0xf0d6a6, 45, 120],
    ground: 0xe2bd78,
    hemi: [0xfff1d6, 0xc49a5a, 1.2],
    sun: [0xfff0c8, 3],
    felt: ['#3d9a4f', '#46a95a'],
    rail: { color: 0xc9a46a, roughness: 0.8, flatShading: true },
    post: 0x1e40af,
    wall: 0xb08850,
    obstacle: 0x1e3a8a,
    accent: 0xfacc15,
    flag: 0x1d4ed8,
    hazard: 'water',
    decorate(ctx) {
      const back = ctx.area.minZ - ctx.center[1];
      at(ctx, P.pyramid(14), -16, back - 26);
      at(ctx, P.pyramid(20), 10, back - 42);
      at(ctx, P.pyramid(9), 30, back - 18);
      scatter(ctx, 12, 2.5, 22, P.palm);
      scatter(ctx, 4, 4, 18, () => P.obelisk());
      scatter(ctx, 18, 10, 70, (r) => P.dune(r));
      const sand = P.points({ count: 400, area: expand(ctx.area, 16), y: [0.2, 4], color: 0xf5deb3, size: 0.07, speed: [-0.2, 0.2], dir: 1, sway: 3 });
      ctx.group.add(sand.obj);
      ctx.anim.push(sand.update);
      // a tiny oasis
      const pool = strip(ctx, P.std(0x2b9bd6, { roughness: 0.1, metalness: 0.3 }), ctx.area.maxX - ctx.center[0] + 6, 4, 5, 3.5, 0.005);
      pool.scale.set(1, 1, 1);
    },
  },

  space: {
    id: 'space',
    label: 'De Maan',
    emoji: '🚀',
    sky: ['#000000', '#05031a', '#140a33'],
    fog: [0x05031a, 80, 220],
    ground: 0x8a8a92,
    hemi: [0xc7d2fe, 0x1e1b4b, 0.7],
    sun: [0xffffff, 3],
    felt: ['#4c2f8f', '#5a3aa3'],
    rail: { color: 0xe5e7eb, metalness: 0.7, roughness: 0.3 },
    post: 0xf43f5e,
    wall: 0xd4d4d8,
    obstacle: 0x6d28d9,
    accent: 0xf472b6,
    flag: 0xf8fafc,
    hazard: 'lava',
    decorate(ctx) {
      // stars
      const n = 2500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const v = new THREE.Vector3().randomDirection();
        v.y = Math.abs(v.y) * 0.9 + 0.05;
        v.normalize().multiplyScalar(170);
        pos.set([v.x + ctx.center[0], v.y, v.z + ctx.center[1]], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      ctx.group.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
      // the earth
      const earthTex = P.canvasTex(256, 128, (g) => {
        g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, 256, 128);
        g.fillStyle = '#16a34a';
        for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(Math.random() * 256, 20 + Math.random() * 88, 10 + Math.random() * 30, 6 + Math.random() * 16, Math.random() * 3, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 128, 12 + Math.random() * 20, 3, 0, 0, 7); g.fill(); }
      });
      const earth = P.mesh(new THREE.SphereGeometry(14, 32, 20), new THREE.MeshStandardMaterial({ map: earthTex, fog: false, emissive: 0x1e3a8a, emissiveIntensity: 0.25 }));
      at(ctx, earth, -45, -120, 40);
      ctx.anim.push((dt) => (earth.rotation.y += dt * 0.05));
      scatter(ctx, 16, 3, 40, P.crater);
      scatter(ctx, 14, 3, 35, (r) => P.rock(r, 0x9ca3af));
      at(ctx, P.rocket(), ctx.area.maxX - ctx.center[0] + 6, ctx.area.minZ - ctx.center[1] + 2);
      const flagTex = P.canvasTex(96, 64, (g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 96, 64);
        g.font = '44px "Segoe UI Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏌️', 48, 34);
      });
      at(ctx, P.flagPole(flagTex), ctx.area.minX - ctx.center[0] - 3, -2);
    },
  },

  hawaii: {
    id: 'hawaii',
    label: 'Hawaï',
    emoji: '🌺',
    sky: ['#3d2a8a', '#f472b6', '#fdba74'],
    fog: [0xf6b8a0, 50, 130],
    ground: 0xf1d9a0,
    hemi: [0xffe4d6, 0xd9b27a, 1.15],
    sun: [0xffd2a8, 2.4],
    felt: ['#34a853', '#3cb85d'],
    rail: { color: 0xa16207, roughness: 0.75 },
    post: 0xf472b6,
    wall: 0x92400e,
    obstacle: 0x0ea5e9,
    accent: 0xfacc15,
    flag: 0xf472b6,
    hazard: 'water',
    decorate(ctx) {
      // ocean behind and to the sides
      const sea = P.std(0x0ea5c6, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.92 });
      const R = Math.max(ctx.area.maxX - ctx.area.minX, ctx.area.maxZ - ctx.area.minZ) * 0.5 + 9;
      const ocean = P.mesh(new THREE.RingGeometry(R, 160, 64), sea, ctx.center[0], 0.0, ctx.center[1]);
      ocean.rotation.x = -Math.PI / 2;
      ctx.group.add(ocean);
      const foam = P.mesh(new THREE.RingGeometry(R - 0.4, R + 0.3, 64), P.std(0xffffff, { transparent: true, opacity: 0.8 }), ctx.center[0], 0.01, ctx.center[1]);
      foam.rotation.x = -Math.PI / 2;
      ctx.group.add(foam);
      ctx.anim.push((_dt, t) => foam.scale.setScalar(1 + Math.sin(t * 1.2) * 0.01));
      scatter(ctx, 14, 2.5, R - 1, P.palm);
      scatter(ctx, 6, 2.5, R - 2, P.surfboard);
      scatter(ctx, 4, 3, R - 2, P.umbrella);
      scatter(ctx, 8, 1.5, R - 2, (r) => P.torch(r));
      // volcano in the distance
      const volcano = P.mountain(ctx.rand, 0x5b4636, false);
      volcano.scale.setScalar(2.2);
      at(ctx, volcano, 30, -110);
      const smoke = P.points({ count: 120, area: { minX: ctx.center[0] + 26, maxX: ctx.center[0] + 34, minZ: ctx.center[1] - 114, maxZ: ctx.center[1] - 106 }, y: [40, 70], color: 0x9ca3af, size: 3, speed: [1, 3], dir: 1 });
      ctx.group.add(smoke.obj);
      ctx.anim.push(smoke.update);
    },
  },

  hell: {
    id: 'hell',
    label: 'De Hel',
    emoji: '🔥',
    sky: ['#0a0000', '#3b0505', '#b91c1c'],
    fog: [0x2a0505, 25, 85],
    ground: 0x1f0e0b,
    hemi: [0xff9a6b, 0x1a0505, 0.8],
    sun: [0xff6a3d, 2],
    felt: ['#4a0d10', '#560f13'],
    rail: { color: 0x111111, roughness: 0.35, metalness: 0.4 },
    post: 0xdc2626,
    wall: 0x1c1917,
    obstacle: 0x7f1d1d,
    accent: 0xf97316,
    flag: 0x111111,
    hazard: 'lava',
    decorate(ctx) {
      const lava = lavaTexture();
      lava.repeat.set(4, 4);
      const lavaMat = new THREE.MeshStandardMaterial({ map: lava, emissiveMap: lava, emissive: 0xffffff, emissiveIntensity: 1.1 });
      // lava rivers around the course
      const w = ctx.area.maxX - ctx.area.minX;
      const d = ctx.area.maxZ - ctx.area.minZ;
      strip(ctx, lavaMat, -(w / 2 + 4), 0, 3, d + 30, 0.005);
      strip(ctx, lavaMat, w / 2 + 4, 0, 3, d + 30, 0.005);
      strip(ctx, lavaMat, 0, -(d / 2 + 5), w + 11, 3, 0.006);
      ctx.anim.push((dt) => (lava.offset.y += dt * 0.05));
      scatter(ctx, 40, 6, 40, P.spike);
      scatter(ctx, 10, 3, 18, () => P.skull());
      scatter(ctx, 10, 2, 16, (r) => P.torch(r, 0xff3d00));
      at(ctx, P.trident(), -(w / 2 + 7), -d / 2 + 2);
      const embers = P.points({ count: 600, area: expand(ctx.area, 14), y: [0, 16], color: 0xff7a1a, size: 0.15, speed: [1, 3], dir: 1, additive: true, sway: 0.6 });
      ctx.group.add(embers.obj);
      ctx.anim.push(embers.update);
      const glowLight = new THREE.PointLight(0xff4d00, 40, 30, 1.6);
      glowLight.position.set(ctx.center[0], 3, ctx.center[1]);
      ctx.group.add(glowLight);
      ctx.anim.push((_dt, t) => (glowLight.intensity = 35 + Math.sin(t * 7) * 6 + Math.sin(t * 13) * 4));
    },
  },
};
