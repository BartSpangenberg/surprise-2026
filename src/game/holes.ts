import type { HoleDef } from './course';

/** All holes, roughly in order of difficulty. The last one (hell) is always the finale. */
export const HOLES: HoleDef[] = [
  {
    name: 'La Corrida',
    theme: 'spain',
    par: 3,
    outline: [[-2.5, 10], [2.5, 10], [3.5, 9], [3.5, -9], [2.5, -10], [-2.5, -10], [-3.5, -9], [-3.5, 9]],
    tee: [0, 8.3],
    cup: [0, -8],
    obstacles: [
      { type: 'slider', a: [-2.1, 2], b: [2.1, 2], len: 2.4, t: 0.6, period: 3.4 },
      { type: 'slider', a: [2.3, -3.5], b: [-2.3, -3.5], len: 1.8, t: 0.5, period: 2.6, phase: 1 },
      { type: 'bumper', c: [-1.7, -6.6], r: 0.45 },
      { type: 'bumper', c: [1.7, -6.6], r: 0.45 },
    ],
  },
  {
    name: 'De Chinese Muur',
    theme: 'china',
    par: 3,
    outline: [[-6, 9.5], [6, 9.5], [6, -9.5], [-6, -9.5]],
    tee: [0, 7.8],
    cup: [0, -7.8],
    obstacles: [
      { type: 'wall', a: [-6, 0], b: [-1.3, 0], t: 0.6 },
      { type: 'wall', a: [1.3, 0], b: [6, 0], t: 0.6 },
      // the gate: two doors that slide shut together
      { type: 'slider', a: [-2.2, 0], b: [-0.65, 0], len: 1.3, t: 0.45, period: 4 },
      { type: 'slider', a: [2.2, 0], b: [0.65, 0], len: 1.3, t: 0.45, period: 4 },
      { type: 'spinner', c: [0, -4.3], len: 1.9, speed: 1.1, blades: 4 },
      { type: 'bumper', c: [-3.5, 4], r: 0.5 },
      { type: 'bumper', c: [3.5, 4], r: 0.5 },
    ],
    zones: [{ type: 'hazard', circle: [-3.6, -6.8, 1.3] }],
  },
  {
    name: 'Wall Street',
    theme: 'money',
    par: 3,
    outline: [[-5, 9.5], [5, 9.5], [5, -7.5], [3, -9.5], [-3, -9.5], [-5, -7.5]],
    tee: [0, 8],
    cup: [0, -8],
    obstacles: [
      ...[-2.5, 0, 2.5].map((x) => ({ type: 'bumper' as const, c: [x, 3.8] as [number, number], r: 0.55 })),
      ...[-3.75, -1.25, 1.25, 3.75].map((x) => ({ type: 'bumper' as const, c: [x, 0.5] as [number, number], r: 0.55 })),
      ...[-2.5, 0, 2.5].map((x) => ({ type: 'bumper' as const, c: [x, -2.8] as [number, number], r: 0.55 })),
      { type: 'slider', a: [-2.5, -5.6], b: [2.5, -5.6], len: 2, t: 0.45, period: 3 },
    ],
    zones: [{ type: 'boost', c: [0, 6], dir: [0, -1], w: 1.6, l: 1.6, power: 45 }],
  },
  {
    name: 'De Molen der Waanzin',
    theme: 'holland',
    par: 4,
    outline: [[-6, 10], [6, 10], [6, -10], [-6, -10]],
    tee: [-3.5, 7.8],
    cup: [3.5, -7.5],
    obstacles: [
      { type: 'wall', a: [-6, 3.5], b: [2, 3.5], t: 0.35 },
      { type: 'wall', a: [-2, -3.5], b: [6, -3.5], t: 0.35 },
      { type: 'spinner', c: [0, 0], len: 2.2, speed: 1.25, blades: 2, tower: true },
    ],
    zones: [{ type: 'hazard', rect: [-0.8, -10, 0.8, -6.2] }],
  },
  {
    name: 'De Firewall',
    theme: 'ai',
    par: 4,
    outline: [[-6, 10.5], [6, 10.5], [6, -10.5], [-6, -10.5]],
    tee: [0, 9],
    cup: [0, -9],
    obstacles: [
      { type: 'slider', a: [-3.6, 5], b: [3.6, 5], len: 4.4, t: 0.5, period: 3.2 },
      { type: 'slider', a: [3.6, 0.5], b: [-3.6, 0.5], len: 4.4, t: 0.5, period: 2.7 },
      { type: 'slider', a: [-3.6, -4], b: [3.6, -4], len: 4.4, t: 0.5, period: 3.7, phase: 1.5 },
    ],
    zones: [
      { type: 'portal', a: [-4.5, 7.5], b: [4.5, 2.7] },
      { type: 'hazard', circle: [-3.5, -7.6, 1.2] },
      { type: 'hazard', circle: [3.5, -7.6, 1.2] },
    ],
  },
  {
    name: 'De Vloek van de Farao',
    theme: 'egypt',
    par: 4,
    outline: [[-3, 10], [3, 10], [3, -1.5], [12, -1.5], [12, -8.5], [-3, -8.5]],
    tee: [0, 8],
    cup: [9.8, -5],
    obstacles: [
      { type: 'spinner', c: [0, 3.5], len: 2, speed: 1.2, blades: 4 },
      { type: 'slider', a: [7.5, -3.2], b: [7.5, -6.8], len: 3, t: 0.5, rot: Math.PI / 2, period: 3 },
    ],
    zones: [
      { type: 'sand', circle: [0, -5, 2] },
      { type: 'sand', circle: [5, -5, 1.4] },
      { type: 'hazard', rect: [-3, -8.5, -1.2, -6.2] },
    ],
  },
  {
    name: 'Maanlanding',
    theme: 'space',
    par: 4,
    friction: 0.7,
    outline: [[-4, 10.5], [4, 10.5], [7, 6], [7, -6], [4, -10.5], [-4, -10.5], [-7, -6], [-7, 6]],
    tee: [0, 9],
    cup: [0, -8.5],
    obstacles: [
      { type: 'spinner', c: [0, 2], len: 2.6, speed: 0.9, blades: 3 },
      { type: 'bumper', c: [-4, -1.5], r: 0.7 },
      { type: 'bumper', c: [4, -1.5], r: 0.7 },
      { type: 'wall', a: [-2.6, -5], b: [2.6, -5], t: 0.4 },
    ],
    zones: [
      { type: 'portal', a: [-5.3, 4], b: [4.5, -8] },
      { type: 'hazard', circle: [-3, -8, 1] },
    ],
  },
  {
    name: 'Tropisch Drama',
    theme: 'hawaii',
    par: 4,
    outline: [[-6, 11], [6, 11], [6, -11], [-6, -11]],
    tee: [-3, 9.3],
    cup: [2.5, -9],
    obstacles: [
      { type: 'bumper', c: [0, 6], r: 0.5 },
      { type: 'bumper', c: [-2, -8.5], r: 0.5 },
      { type: 'slider', a: [-4, -2.15], b: [4, -2.15], len: 2, t: 0.45, period: 3.5 },
    ],
    zones: [
      { type: 'hazard', rect: [-6, 0, 2.5, 2.3] },
      { type: 'hazard', rect: [-2.5, -6.3, 6, -4.1] },
      { type: 'boost', c: [4.3, 1.1], dir: [0, -1], w: 2, l: 2.6, power: 35 },
    ],
  },
  {
    name: 'Hel op Aarde',
    theme: 'hell',
    par: 5,
    outline: [[-7, 12], [7, 12], [7, -12], [-7, -12]],
    tee: [-4.5, 10],
    cup: [4.5, -9.8],
    obstacles: [
      { type: 'wall', a: [-7, 5], b: [3, 5], t: 0.4 },
      { type: 'wall', a: [-3, -3], b: [7, -3], t: 0.4 },
      { type: 'spinner', c: [-3.2, 1], len: 1.8, speed: 1.4, blades: 2 },
      { type: 'spinner', c: [3.2, 1], len: 1.8, speed: -1.6, blades: 2 },
      { type: 'slider', a: [-2, -7.5], b: [2, -7.5], len: 3.5, t: 0.5, rot: Math.PI / 2, period: 2.8 },
      { type: 'bumper', c: [3, -8], r: 0.45 },
    ],
    zones: [
      { type: 'hazard', circle: [0, 8.5, 1.2] },
      { type: 'hazard', rect: [-1, -0.6, 1, 2.6] },
      { type: 'hazard', circle: [-4.5, -9, 1.3] },
      { type: 'hazard', circle: [0.5, -10.8, 0.9] },
    ],
  },
];

/** n = 3, 6 or 9. Random selection (kept in difficulty order), always ending in hell. */
export function pickHoles(n: number): number[] {
  const last = HOLES.length - 1;
  if (n >= HOLES.length) return HOLES.map((_, i) => i);
  const pool = Array.from({ length: last }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [...pool.slice(0, n - 1).sort((a, b) => a - b), last];
}
