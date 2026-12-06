import * as THREE from 'three';

export type Rand = () => number;
export type Updater = (dt: number, t: number) => void;

export const std = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

export const glow = (color: THREE.ColorRepresentation, intensity = 1.5, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.5, ...o });

export function castAll<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => (c.castShadow = true));
  return o;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- nature

export function tree(rand: Rand, hue = 0.3): THREE.Group {
  const g = new THREE.Group();
  const s = 0.8 + rand() * 0.9;
  g.add(mesh(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 1.2 * s, 6), std(0x6b4423), 0, 0.6 * s));
  const leaf = std(new THREE.Color().setHSL(hue + rand() * 0.06, 0.55, 0.22 + rand() * 0.1), { flatShading: true });
  if (rand() < 0.5) {
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry((1.3 - i * 0.3) * s, 1.5 * s, 7), leaf, 0, (1.5 + i * 0.8) * s));
  } else {
    g.add(mesh(new THREE.IcosahedronGeometry(1.2 * s, 0), leaf, 0, 2 * s));
  }
  g.rotation.y = rand() * Math.PI * 2;
  return castAll(g);
}

export function orangeTree(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const s = 0.8 + rand() * 0.5;
  g.add(mesh(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.4 * s, 6), std(0x7a5230), 0, 0.7 * s));
  g.add(mesh(new THREE.IcosahedronGeometry(1.1 * s, 1), std(0x2f6b2a, { flatShading: true }), 0, 2 * s));
  const orange = std(0xff8c1a, { roughness: 0.5 });
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const h = rand() * 1.4 - 0.5;
    const r = Math.sqrt(1 - (h / 1.1) ** 2) * 1.05 * s;
    g.add(mesh(new THREE.SphereGeometry(0.13 * s, 8, 6), orange, Math.cos(a) * r, 2 * s + h * s, Math.sin(a) * r));
  }
  return castAll(g);
}

export function palm(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const s = 0.9 + rand() * 0.6;
  const bark = std(0x8b6a43, { flatShading: true });
  const lean = (rand() - 0.5) * 0.5;
  let x = 0;
  let y = 0;
  for (let i = 0; i < 7; i++) {
    const seg = mesh(new THREE.CylinderGeometry(0.13 * s, 0.17 * s, 0.6 * s, 6), bark, x, y + 0.3 * s, 0);
    seg.rotation.z = -lean * (i / 7);
    g.add(seg);
    y += 0.56 * s;
    x += lean * 0.12 * s * i * 0.3;
  }
  const leafMat = std(0x2e8b3a, { flatShading: true, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.3;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 2.2 * s, 4), leafMat);
    leaf.scale.z = 0.25;
    leaf.geometry.translate(0, 1.1 * s, 0);
    leaf.position.set(x, y, 0);
    leaf.rotation.set(0, -a, 1.15 + rand() * 0.3, 'YXZ');
    g.add(leaf);
  }
  g.add(mesh(new THREE.SphereGeometry(0.16 * s, 8, 6), std(0x5a3d1e), x + 0.15, y - 0.1, 0.1));
  g.rotation.y = rand() * Math.PI * 2;
  return castAll(g);
}

export function rock(rand: Rand, color = 0x8a8f96): THREE.Mesh {
  const s = 0.3 + rand() * 0.6;
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), std(color, { roughness: 1, flatShading: true }));
  m.scale.y = 0.6;
  m.position.y = s * 0.2;
  m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
  m.castShadow = true;
  return m;
}

export function mountain(rand: Rand, color: number, snow = true): THREE.Group {
  const g = new THREE.Group();
  const h = 10 + rand() * 14;
  const r = h * (0.6 + rand() * 0.3);
  g.add(mesh(new THREE.ConeGeometry(r, h, 6 + Math.floor(rand() * 3)), std(color, { flatShading: true, roughness: 1 }), 0, h / 2));
  if (snow) g.add(mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, 6), std(0xffffff, { flatShading: true }), 0, h * 0.86));
  g.rotation.y = rand() * Math.PI;
  return g;
}

export function cloud(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const mat = std(0xffffff, { roughness: 1, flatShading: true });
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const s = 1.2 + rand() * 1.6;
    g.add(mesh(new THREE.IcosahedronGeometry(s, 0), mat, (i - n / 2) * 1.6, rand() * 0.8, (rand() - 0.5) * 1.5));
  }
  return g;
}

export function bamboo(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const mat = std(0x7fb546, { roughness: 0.6 });
  const n = 4 + Math.floor(rand() * 5);
  for (let i = 0; i < n; i++) {
    const h = 3 + rand() * 3;
    const stalk = mesh(new THREE.CylinderGeometry(0.07, 0.08, h, 6), mat, (rand() - 0.5) * 1.2, h / 2, (rand() - 0.5) * 1.2);
    stalk.rotation.z = (rand() - 0.5) * 0.15;
    g.add(stalk);
    const leaf = mesh(new THREE.ConeGeometry(0.35, 1, 4), std(0x4f9a2f, { flatShading: true }), stalk.position.x, h, stalk.position.z);
    g.add(leaf);
  }
  return castAll(g);
}

// ---------------------------------------------------------------- buildings & landmarks

export function pagoda(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const red = std(0xb91c1c);
  const roof = std(0x14532d, { flatShading: true });
  const gold = std(0xfacc15, { metalness: 0.6, roughness: 0.3 });
  const tiers = 3 + Math.floor(rand() * 3);
  let y = 0;
  let w = 2.4;
  for (let i = 0; i < tiers; i++) {
    g.add(mesh(new THREE.BoxGeometry(w, 1.1, w), red, 0, y + 0.55));
    const r = mesh(new THREE.ConeGeometry(w * 0.95, 0.7, 4), roof, 0, y + 1.4);
    r.rotation.y = Math.PI / 4;
    g.add(r);
    y += 1.6;
    w *= 0.8;
  }
  g.add(mesh(new THREE.ConeGeometry(0.12, 1, 6), gold, 0, y + 0.3));
  g.rotation.y = rand() * Math.PI;
  return castAll(g);
}

export function windmillProp(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const s = 1 + rand() * 0.6;
  g.add(mesh(new THREE.CylinderGeometry(0.7 * s, 1.2 * s, 4.5 * s, 8), std(0x7a4b2a, { flatShading: true }), 0, 2.25 * s));
  g.add(mesh(new THREE.ConeGeometry(0.95 * s, 1.3 * s, 8), std(0x3f3f46, { flatShading: true }), 0, 5.1 * s));
  const sails = new THREE.Group();
  sails.position.set(0, 4.4 * s, 0.9 * s);
  const sailMat = std(0xf5f0e1, { side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI) / 2;
    holder.add(mesh(new THREE.BoxGeometry(0.6 * s, 3.2 * s, 0.05), sailMat, 0.2 * s, 1.75 * s, 0));
    holder.add(mesh(new THREE.BoxGeometry(0.08, 3.4 * s, 0.08), std(0x4b2e1a), 0, 1.7 * s, 0.05));
    sails.add(holder);
  }
  g.add(sails);
  const speed = 0.5 + rand() * 0.6;
  g.userData.update = (_dt: number, t: number) => (sails.rotation.z = -t * speed);
  g.rotation.y = (rand() - 0.5) * 0.8;
  return castAll(g);
}

export function canalHouse(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const colors = [0x7f1d1d, 0x1e3a5f, 0x4a3728, 0x14532d, 0x3f3f46, 0x9a3412];
  const w = 2 + rand() * 0.8;
  const h = 4 + rand() * 3;
  g.add(mesh(new THREE.BoxGeometry(w, h, 2.5), std(colors[Math.floor(rand() * colors.length)]), 0, h / 2));
  g.add(mesh(new THREE.BoxGeometry(w * 0.6, 1, 2.4), std(0xf5f0e1), 0, h + 0.5));
  g.add(mesh(new THREE.BoxGeometry(w * 0.3, 0.6, 2.3), std(0xf5f0e1), 0, h + 1.3));
  const win = std(0xfff3c4, { emissive: 0xffd27a, emissiveIntensity: 0.3 });
  for (let fy = 1.2; fy < h - 0.5; fy += 1.4) {
    for (const fx of [-w / 4, w / 4]) g.add(mesh(new THREE.BoxGeometry(0.45, 0.7, 0.05), win, fx, fy, 1.27));
  }
  return castAll(g);
}

export function pyramid(size: number): THREE.Mesh {
  const m = mesh(new THREE.ConeGeometry(size, size * 0.95, 4), std(0xd9b36c, { flatShading: true, roughness: 1 }), 0, (size * 0.95) / 2);
  m.rotation.y = Math.PI / 4;
  m.castShadow = true;
  return m;
}

export function obelisk(): THREE.Group {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.3, 0.45, 5, 4), std(0xc9a46a, { flatShading: true }), 0, 2.5);
  shaft.rotation.y = Math.PI / 4;
  const tip = mesh(new THREE.ConeGeometry(0.32, 0.6, 4), std(0xfacc15, { metalness: 0.7, roughness: 0.3 }), 0, 5.3);
  tip.rotation.y = Math.PI / 4;
  g.add(shaft, tip);
  return castAll(g);
}

export function dune(rand: Rand, color = 0xe2bd78): THREE.Mesh {
  const s = 3 + rand() * 5;
  const m = mesh(new THREE.SphereGeometry(s, 12, 8), std(color, { flatShading: true, roughness: 1 }), 0, -s * 0.75);
  m.scale.set(1.6, 1, 1);
  m.rotation.y = rand() * Math.PI;
  return m;
}

export function serverRack(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const h = 3 + rand() * 2;
  g.add(mesh(new THREE.BoxGeometry(1.4, h, 1.2), std(0x111827, { metalness: 0.6, roughness: 0.35 }), 0, h / 2));
  const leds: THREE.MeshStandardMaterial[] = [];
  const colors = [0x22d3ee, 0xa855f7, 0x22c55e, 0xf43f5e];
  for (let y = 0.4; y < h - 0.2; y += 0.35) {
    const mat = glow(colors[Math.floor(rand() * colors.length)], 2);
    leds.push(mat);
    g.add(mesh(new THREE.BoxGeometry(1.1, 0.06, 0.02), mat, 0, y, 0.61));
  }
  const offs = leds.map(() => rand() * 10);
  g.userData.update = (_dt: number, t: number) =>
    leds.forEach((m, i) => (m.emissiveIntensity = Math.sin(t * 4 + offs[i]) > 0.2 ? 2.2 : 0.2));
  return castAll(g);
}

export function padlock(color = 0x22d3ee): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.8, { metalness: 0.5 });
  g.add(mesh(new THREE.BoxGeometry(1.2, 1, 0.5), mat));
  const shackle = mesh(new THREE.TorusGeometry(0.4, 0.1, 8, 20, Math.PI), mat, 0, 0.5);
  g.add(shackle);
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.52, 10), std(0x0f172a), 0, 0, 0).rotateX(Math.PI / 2));
  return g;
}

export function skyscraper(rand: Rand, tex: THREE.Texture): THREE.Mesh {
  const w = 3 + rand() * 3;
  const h = 10 + rand() * 22;
  const t = tex.clone();
  t.repeat.set(w / 3, h / 3);
  t.needsUpdate = true;
  const m = mesh(
    new THREE.BoxGeometry(w, h, w),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.4 }),
    0,
    h / 2,
  );
  return m;
}

export function coinStack(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const gold = std(0xfbbf24, { metalness: 0.8, roughness: 0.25 });
  const n = 3 + Math.floor(rand() * 10);
  for (let i = 0; i < n; i++) {
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 20), gold, (rand() - 0.5) * 0.08, 0.07 + i * 0.15, (rand() - 0.5) * 0.08));
  }
  return castAll(g);
}

export function goldBars(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const gold = std(0xf59e0b, { metalness: 0.85, roughness: 0.2 });
  const rows = 2 + Math.floor(rand() * 2);
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < rows - r + 1; i++) {
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.25, 1), gold, (i - (rows - r) / 2) * 0.55, 0.125 + r * 0.26, 0));
    }
  }
  g.rotation.y = rand() * Math.PI;
  return castAll(g);
}

export function bull(): THREE.Group {
  const g = new THREE.Group();
  const black = std(0x1c1917, { roughness: 0.6 });
  const horn = std(0xf5f0e1);
  g.add(mesh(new THREE.BoxGeometry(2.2, 1.1, 1), black, 0, 1.3));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.8, 0.7), black, 1.35, 1.6));
  for (const z of [-0.3, 0.3]) {
    const h = mesh(new THREE.ConeGeometry(0.08, 0.6, 6), horn, 1.45, 2.1, z * 1.6);
    h.rotation.x = z > 0 ? 0.7 : -0.7;
    g.add(h);
  }
  for (const [x, z] of [[-0.8, -0.35], [-0.8, 0.35], [0.8, -0.35], [0.8, 0.35]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.9, 6), black, x, 0.45, z));
  }
  g.add(mesh(new THREE.SphereGeometry(0.1, 6, 6), std(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1 }), 1.76, 1.75, 0.2));
  g.add(mesh(new THREE.SphereGeometry(0.1, 6, 6), std(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1 }), 1.76, 1.75, -0.2));
  return castAll(g);
}

export function flagPole(tex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 8), std(0xe5e7eb, { metalness: 0.5 }), 0, 2));
  const geo = new THREE.PlaneGeometry(1.8, 1.1, 10, 1);
  geo.translate(0.9, 0, 0);
  const flag = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }), 0, 3.4);
  g.add(flag);
  const base = (geo.attributes.position.array as Float32Array).slice();
  const off = Math.random() * 10;
  g.userData.update = (_dt: number, t: number) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(base[i * 3] * 3 - t * 4 + off) * 0.12 * base[i * 3]);
    p.needsUpdate = true;
  };
  return castAll(g);
}

export function rocket(): THREE.Group {
  const g = new THREE.Group();
  const white = std(0xf1f5f9, { metalness: 0.3, roughness: 0.4 });
  const red = std(0xdc2626);
  g.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 5, 20), white, 0, 3.5));
  g.add(mesh(new THREE.ConeGeometry(0.8, 1.8, 20), red, 0, 6.9));
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 20), glow(0x38bdf8, 1), 0, 4.8, 0.78).rotateX(Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const fin = mesh(new THREE.BoxGeometry(0.1, 1.6, 1.1), red, 0, 1.6, 0);
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    fin.position.z = 0.95;
    holder.add(fin);
    g.add(holder);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.6, 16), std(0x52525b), 0, 0.8));
  return castAll(g);
}

export function crater(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  const r = 1 + rand() * 2.5;
  const rim = mesh(new THREE.TorusGeometry(r, r * 0.22, 6, 24), std(0x8b8b93, { flatShading: true, roughness: 1 }));
  rim.rotation.x = -Math.PI / 2;
  rim.scale.z = 0.5;
  g.add(rim);
  const floor = mesh(new THREE.CircleGeometry(r, 24), std(0x4b4b52, { roughness: 1 }), 0, 0.01);
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  return g;
}

export function surfboard(rand: Rand): THREE.Mesh {
  const colors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0x22c55e, 0xf97316];
  const m = mesh(new THREE.CapsuleGeometry(0.35, 2, 4, 12), std(colors[Math.floor(rand() * colors.length)], { roughness: 0.4 }), 0, 1.3);
  m.scale.z = 0.18;
  m.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.3);
  m.castShadow = true;
  return m;
}

export function torch(rand: Rand, flameColor = 0xff7a1a): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), std(0x6b4423), 0, 1.1));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.4, 8), std(0x3f2a16), 0, 2.3));
  const flame = mesh(new THREE.ConeGeometry(0.2, 0.7, 8), glow(flameColor, 3, { transparent: true, opacity: 0.9 }), 0, 2.8);
  g.add(flame);
  const off = rand() * 10;
  g.userData.update = (_dt: number, t: number) => {
    const f = 1 + Math.sin(t * 13 + off) * 0.15 + Math.sin(t * 7.3 + off) * 0.1;
    flame.scale.set(1 / f, f, 1 / f);
  };
  return castAll(g);
}

export function umbrella(rand: Rand): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), std(0xe5e7eb), 0, 1.3));
  const tex = canvasTex(256, 8, (c) => {
    const cols = rand() < 0.5 ? ['#ef4444', '#ffffff'] : ['#0ea5e9', '#fde047'];
    for (let i = 0; i < 8; i++) {
      c.fillStyle = cols[i % 2];
      c.fillRect(i * 32, 0, 32, 8);
    }
  });
  const top = mesh(new THREE.ConeGeometry(1.6, 0.7, 16, 1, true), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }), 0, 2.55);
  g.add(top);
  g.rotation.z = (rand() - 0.5) * 0.3;
  return castAll(g);
}

export function spike(rand: Rand): THREE.Mesh {
  const h = 1.5 + rand() * 4;
  const m = mesh(new THREE.ConeGeometry(0.3 + rand() * 0.6, h, 5), std(0x1c1210, { flatShading: true, roughness: 1 }), 0, h / 2);
  m.rotation.set((rand() - 0.5) * 0.4, rand() * 3, (rand() - 0.5) * 0.4);
  m.castShadow = true;
  return m;
}

export function trident(): THREE.Group {
  const g = new THREE.Group();
  const mat = std(0x991b1b, { metalness: 0.6, roughness: 0.3, emissive: 0x450a0a });
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 7, 8), mat, 0, 3.5));
  g.add(mesh(new THREE.BoxGeometry(1.6, 0.15, 0.15), mat, 0, 7));
  for (const x of [-0.75, 0, 0.75]) g.add(mesh(new THREE.ConeGeometry(0.14, 1.4, 6), mat, x, 7.7));
  g.rotation.z = 0.2;
  return castAll(g);
}

export function skull(): THREE.Group {
  const g = new THREE.Group();
  const bone = std(0xe7e2d3, { roughness: 0.7 });
  g.add(mesh(new THREE.SphereGeometry(0.5, 12, 10), bone, 0, 0.6));
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.3, 0.45), bone, 0, 0.25, 0.08));
  const eye = std(0x000000);
  g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), eye, -0.17, 0.62, 0.42));
  g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), eye, 0.17, 0.62, 0.42));
  return castAll(g);
}

// ---------------------------------------------------------------- particles

export interface Area {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Simple rising/falling point particles that wrap around inside a box. */
export function points(opts: {
  count: number;
  area: Area;
  y: [number, number];
  color: number;
  size: number;
  speed: [number, number];
  dir: 1 | -1;
  additive?: boolean;
  sway?: number;
}): { obj: THREE.Points; update: Updater } {
  const { count, area, y, speed } = opts;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  const off = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = area.minX + Math.random() * (area.maxX - area.minX);
    pos[i * 3 + 1] = y[0] + Math.random() * (y[1] - y[0]);
    pos[i * 3 + 2] = area.minZ + Math.random() * (area.maxZ - area.minZ);
    vel[i] = speed[0] + Math.random() * (speed[1] - speed[0]);
    off[i] = Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const obj = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: opts.color,
      size: opts.size,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  const sway = opts.sway ?? 0;
  return {
    obj,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        let py = pos[i * 3 + 1] + opts.dir * vel[i] * dt;
        if (py > y[1]) py = y[0];
        if (py < y[0]) py = y[1];
        pos[i * 3 + 1] = py;
        if (sway) pos[i * 3] += Math.sin(t * 1.5 + off[i]) * sway * dt;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Instanced meshes drifting up or down with a tumble (dollar bills, lanterns). */
export function drifters(opts: {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  count: number;
  area: Area;
  y: [number, number];
  speed: [number, number];
  dir: 1 | -1;
  tumble: number;
}): { obj: THREE.InstancedMesh; update: Updater } {
  const { count, area, y } = opts;
  const obj = new THREE.InstancedMesh(opts.geo, opts.mat, count);
  const data = Array.from({ length: count }, () => ({
    x: area.minX + Math.random() * (area.maxX - area.minX),
    y: y[0] + Math.random() * (y[1] - y[0]),
    z: area.minZ + Math.random() * (area.maxZ - area.minZ),
    v: opts.speed[0] + Math.random() * (opts.speed[1] - opts.speed[0]),
    o: Math.random() * 10,
  }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);
  return {
    obj,
    update(dt, t) {
      data.forEach((d, i) => {
        d.y += opts.dir * d.v * dt;
        if (d.y > y[1]) d.y = y[0];
        if (d.y < y[0]) d.y = y[1];
        const tb = opts.tumble;
        e.set(Math.sin(t * 2 + d.o) * tb, t * 0.8 * tb + d.o, Math.cos(t * 1.7 + d.o) * tb);
        q.setFromEuler(e);
        p.set(d.x + Math.sin(t + d.o) * 0.6 * tb, d.y, d.z);
        m.compose(p, q, s);
        obj.setMatrixAt(i, m);
      });
      obj.instanceMatrix.needsUpdate = true;
    },
  };
}
