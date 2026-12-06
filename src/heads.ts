import * as THREE from 'three';

export type PlayerId = 'tom' | 'annemarie';
/** Bart is the uninvited guest who hits your ball back. */
export type HeadId = PlayerId | 'bart';
export type HeadState = 'ready' | 'hit' | 'far' | 'medium' | 'close';

export const PLAYERS: PlayerId[] = ['tom', 'annemarie'];
export const HEAD_STATES: HeadState[] = ['ready', 'hit', 'far', 'medium', 'close'];

const SIZE = 256;
const EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];

const PALETTE: Record<HeadId, { light: string; dark: string; ring: string }> = {
  tom: { light: '#7cc4ff', dark: '#1d4ed8', ring: '#1e3a8a' },
  annemarie: { light: '#ffb3d9', dark: '#db2777', ring: '#831843' },
  bart: { light: '#a7f3a0', dark: '#16a34a', ring: '#14532d' },
};

const LABELS: Record<HeadId, string> = { tom: 'TOM', annemarie: 'ANNEMARIE', bart: 'BART' };

const FACES: Record<HeadState, string> = {
  ready: '😏',
  hit: '😵',
  far: '😱',
  medium: '😬',
  close: '🤩',
};

const canvases = new Map<string, HTMLCanvasElement>();
const textures = new Map<string, THREE.CanvasTexture>();
const dataUrls = new Map<string, string>();

const key = (id: HeadId, state: HeadState) => `${id}/${state}`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return [c, c.getContext('2d')!];
}

/** Draws a real photo cropped into a circle with a coloured ring. */
function framePhoto(img: HTMLImageElement, id: HeadId): HTMLCanvasElement {
  const [c, g] = makeCanvas();
  const r = SIZE / 2 - 8;
  g.save();
  g.beginPath();
  g.arc(SIZE / 2, SIZE / 2, r, 0, Math.PI * 2);
  g.clip();
  const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  g.drawImage(img, SIZE / 2 - w / 2, SIZE / 2 - h / 2, w, h);
  g.restore();
  g.lineWidth = 10;
  g.strokeStyle = PALETTE[id].ring;
  g.beginPath();
  g.arc(SIZE / 2, SIZE / 2, r, 0, Math.PI * 2);
  g.stroke();
  return c;
}

/** Placeholder head: coloured disc, emoji face, name label. */
function placeholder(id: HeadId, state: HeadState): HTMLCanvasElement {
  const [c, g] = makeCanvas();
  const p = PALETTE[id];
  const r = SIZE / 2 - 8;
  const grad = g.createRadialGradient(SIZE * 0.38, SIZE * 0.32, 10, SIZE / 2, SIZE / 2, r);
  grad.addColorStop(0, p.light);
  grad.addColorStop(1, p.dark);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(SIZE / 2, SIZE / 2, r, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = p.ring;
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '128px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.fillText(FACES[state], SIZE / 2, SIZE / 2 - 14);

  g.font = 'bold 30px system-ui, sans-serif';
  g.fillStyle = '#fff';
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 6;
  const label = LABELS[id];
  g.strokeText(label, SIZE / 2, SIZE - 52);
  g.fillText(label, SIZE / 2, SIZE - 52);
  return c;
}

async function build(id: HeadId, state: HeadState): Promise<HTMLCanvasElement> {
  const base = import.meta.env.BASE_URL;
  for (const ext of EXTENSIONS) {
    const img = await loadImage(`${base}heads/${id}/${state}.${ext}`);
    if (img) return framePhoto(img, id);
  }
  return placeholder(id, state);
}

/** Loads (or generates) every head image. Call once at startup. */
export async function preloadHeads(): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const id of [...PLAYERS, 'bart'] as HeadId[]) {
    for (const state of HEAD_STATES) {
      jobs.push(build(id, state).then((c) => void canvases.set(key(id, state), c)));
    }
  }
  await Promise.all(jobs);
}

export function headCanvas(id: HeadId, state: HeadState): HTMLCanvasElement {
  const c = canvases.get(key(id, state));
  if (!c) throw new Error(`Head not loaded: ${key(id, state)}`);
  return c;
}

export function headTexture(id: HeadId, state: HeadState): THREE.CanvasTexture {
  const k = key(id, state);
  let t = textures.get(k);
  if (!t) {
    t = new THREE.CanvasTexture(headCanvas(id, state));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.shared = true;
    textures.set(k, t);
  }
  return t;
}

export function headUrl(id: HeadId, state: HeadState = 'ready'): string {
  const k = key(id, state);
  let u = dataUrls.get(k);
  if (!u) {
    u = headCanvas(id, state).toDataURL('image/png');
    dataUrls.set(k, u);
  }
  return u;
}
