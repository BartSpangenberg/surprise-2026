import * as THREE from 'three';
import type { Ball } from './ball';
import type { BuiltHole, V2 } from './course';
import { CUP_R } from './course';
import { makeFaas, makeUfo } from './characters';
import type { HeadState, PlayerId } from '../heads';

export type ChaosLevel = 'off' | 'normal' | 'insane';

export const CHAOS_LABELS: Record<ChaosLevel, string> = {
  off: 'Uit',
  normal: 'Normaal',
  insane: 'Totale waanzin',
};

export interface ChaosHost {
  built: BuiltHole;
  ball: Ball;
  player: PlayerId;
  camera: THREE.PerspectiveCamera;
  toast(emoji: string, title: string, sub?: string, ms?: number): void;
  setBadges(badges: { icon: string; text: string; arrow?: number }[]): void;
  /** Faas countdown: seconds left (null hides it). */
  setTimer(secondsLeft: number | null): void;
  cancelAim(): void;
  /** Faas hit the ball: show the "hit" face. */
  onExternalHit(): void;
}

type Modifier = 'inverted' | 'wind' | 'ice' | 'drunk';
type Anim = (dt: number, t: number) => boolean; // returns false when finished

const PROBS: Record<Exclude<ChaosLevel, 'off'>, { mod: number; faas: number; abduct: number; quake: number; shy: number }> = {
  normal: { mod: 0.3, faas: 1 / 3, abduct: 0.1, quake: 0.1, shy: 0.3 },
  insane: { mod: 0.65, faas: 0.5, abduct: 0.22, quake: 0.2, shy: 0.6 },
};

const FAAS_GRACE = 3; // seconds before the timer appears
const FAAS_COUNTDOWN = 4;

const FAAS_QUOTES = [
  'Je deed er te lang over!',
  'Ik help je even een handje.',
  'Fore! Oh… sorry.',
  'Ik dacht dat het mijn beurt was.',
  'Kon het niet laten.',
  'Dit is voor jullie eigen bestwil.',
];

const WIND_NAMES = ['het noorden', 'het oosten', 'het zuiden', 'het westen'];

/** Initial speed that rolls roughly `d` units on normal felt (matches the ball physics). */
function speedForDistance(d: number) {
  const a = 2.2, k = 0.55;
  const dist = (v: number) => v / k - (a / (k * k)) * Math.log(1 + (k * v) / a);
  let lo = 0, hi = 30;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (dist(mid) < d) lo = mid;
    else hi = mid;
  }
  return lo;
}

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Decides and runs the random annoying events during a hole. */
export class Chaos {
  inverted = false;
  wind: [number, number] | null = null;
  frictionMul = 1;
  drunk = false;
  /** A scripted event (UFO, Faas) holds the ball: no physics, no aiming. */
  busy = false;
  /** Face override while an event is in progress. */
  face: HeadState | null = null;

  private readonly p: (typeof PROBS)['normal'] | null;
  private faasArmed = false;
  private idle = 0;
  private shake = 0;
  private rollT = 0;
  private shyAvailable: boolean;
  private pending: { at: number; fn: () => void }[] = [];
  private anims: Anim[] = [];
  private readonly feltColor: THREE.Color;
  private time = 0;
  private stopped = false;

  constructor(private readonly h: ChaosHost, level: ChaosLevel) {
    this.p = level === 'off' ? null : PROBS[level];
    this.shyAvailable = !!this.p && Math.random() < this.p.shy;
    this.feltColor = h.built.feltMat.color.clone();
  }

  /** The hole is over: no more events (running animations finish). */
  stop() {
    this.stopped = true;
    this.clearModifiers();
    this.pending = [];
    this.faasArmed = false;
    this.h.setTimer(null);
  }

  /** Forces an event right now (dev shortcut). */
  trigger(name: string) {
    if (name === 'faas') {
      this.faasArmed = true;
      this.idle = FAAS_GRACE;
    } else if (name === 'ufo') this.abduct();
    else if (name === 'quake') this.quake();
    else if (name === 'shy') this.shyHole();
    else {
      this.applyModifier(name as Modifier);
      this.updateBadges();
    }
  }

  /** The ball is at rest and the player is about to aim. */
  onRest(strokes: number) {
    if (this.stopped) return;
    this.clearModifiers();
    this.pending = [];
    this.idle = 0;
    this.faasArmed = false;
    this.h.setTimer(null);
    if (!this.p) return;

    this.faasArmed = Math.random() < this.p.faas;
    // keep the very first stroke of a hole a bit calmer
    const modChance = strokes === 0 ? this.p.mod * 0.5 : this.p.mod;
    if (Math.random() < modChance) this.applyModifier(this.pickModifier());
    this.updateBadges();
  }

  /** The player just hit the ball. */
  onShot() {
    this.faasArmed = false;
    this.h.setTimer(null);
    this.rollT = 0;
    this.pending = [];
    if (!this.p) return;
    if (Math.random() < this.p.abduct) this.pending.push({ at: 0.5 + Math.random() * 0.9, fn: () => this.abduct() });
    else if (Math.random() < this.p.quake) this.pending.push({ at: 0.3 + Math.random() * 1, fn: () => this.quake() });
  }

  update(dt: number, t: number, aiming: boolean) {
    this.time = t;
    const { ball, built } = this.h;
    this.shake = Math.max(0, this.shake - dt);
    this.anims = this.anims.filter((a) => a(dt, t));

    if (this.busy || this.stopped) return;

    // mid-roll events
    if (ball.moving) {
      this.rollT += dt;
      for (const p of this.pending.filter((p) => this.rollT >= p.at)) {
        this.pending.splice(this.pending.indexOf(p), 1);
        p.fn();
        if (this.busy) return;
      }
      // the shy hole runs away when the ball gets close
      const cd = Math.hypot(ball.x - built.cup[0], ball.z - built.cup[1]);
      if (this.shyAvailable && cd < 2.6 && cd > CUP_R) this.shyHole();
    }

    // Faas's countdown while the player hesitates
    if (this.faasArmed && !ball.moving) {
      this.idle += dt;
      if (this.idle > FAAS_GRACE) {
        const left = FAAS_GRACE + FAAS_COUNTDOWN - this.idle;
        this.h.setTimer(Math.max(0, left));
        if (left <= 0) {
          this.faasArmed = false;
          this.h.setTimer(null);
          if (aiming) this.h.cancelAim();
          this.faas();
        }
      }
    }
  }

  /** Camera offsets for earthquakes and drunk mode. */
  cameraFx(): { pos: THREE.Vector3; roll: number } {
    const t = this.time;
    const pos = new THREE.Vector3();
    let roll = 0;
    if (this.shake > 0) {
      const a = Math.min(1, this.shake) * 0.45;
      pos.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
      roll += (Math.random() - 0.5) * a * 0.1;
    }
    if (this.drunk) {
      pos.x += Math.sin(t * 1.1) * 2.2;
      pos.y += Math.sin(t * 0.7) * 1.2;
      pos.z += Math.cos(t * 0.9) * 1.5;
      roll += Math.sin(t * 0.8) * 0.22;
    }
    return { pos, roll };
  }

  // ------------------------------------------------------------ modifiers

  private pickModifier(): Modifier {
    // Tom gets his controls inverted a lot
    if (this.h.player === 'tom' && Math.random() < 0.45) return 'inverted';
    const pool: Modifier[] = ['wind', 'ice', 'drunk'];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private applyModifier(m: Modifier) {
    if (m === 'inverted') {
      this.inverted = true;
      this.h.toast('🔄', 'Omgekeerde besturing!', 'Tom, alles is andersom. Kijk goed naar de pijl…');
    } else if (m === 'wind') {
      const a = Math.floor(Math.random() * 4);
      const angle = a * (Math.PI / 2) + (Math.random() - 0.5) * 0.6;
      // a=0 north (-z), 1 east (+x), 2 south (+z), 3 west (-x); wind blows *from* there
      const from: V2 = [Math.sin(angle), -Math.cos(angle)];
      const strength = 1.8;
      this.wind = [-from[0] * strength, -from[1] * strength];
      this.h.toast('💨', 'Windkracht 10!', `Harde wind uit ${WIND_NAMES[a]}.`);
    } else if (m === 'ice') {
      this.frictionMul = 0.45;
      this.h.built.feltMat.color.set(0x8fd3ff);
      this.h.toast('🧊', 'IJzel!', 'De baan is spiegelglad geworden.');
    } else {
      this.drunk = true;
      this.h.toast('🍺', 'Eén biertje te veel…', 'De cameraman heeft het zwaar.');
    }
  }

  private clearModifiers() {
    this.inverted = false;
    this.wind = null;
    this.frictionMul = 1;
    this.drunk = false;
    this.h.built.feltMat.color.copy(this.feltColor);
    this.h.setBadges([]);
  }

  private updateBadges() {
    const b: { icon: string; text: string; arrow?: number }[] = [];
    if (this.inverted) b.push({ icon: '🔄', text: 'Omgekeerde besturing' });
    if (this.wind) b.push({ icon: '💨', text: 'Wind', arrow: this.screenAngle(this.wind) });
    if (this.frictionMul < 1) b.push({ icon: '🧊', text: 'Spiegelglad' });
    if (this.drunk) b.push({ icon: '🍺', text: 'Dronken camera' });
    this.h.setBadges(b);
  }

  /** On-screen angle (degrees, CSS rotate) of a world-space direction at the ball. */
  private screenAngle(dir: [number, number]): number {
    const { ball, camera } = this.h;
    const a = new THREE.Vector3(ball.x, 0, ball.z).project(camera);
    const b = new THREE.Vector3(ball.x + dir[0], 0, ball.z + dir[1]).project(camera);
    return (Math.atan2(-(b.y - a.y), b.x - a.x) * 180) / Math.PI;
  }

  // ------------------------------------------------------------ events

  private quake() {
    this.shake = 1.8;
    const a = Math.random() * Math.PI * 2;
    const s = 5 + Math.random() * 3;
    this.h.ball.vx += Math.cos(a) * s;
    this.h.ball.vz += Math.sin(a) * s;
    this.h.toast('🌋', 'Aardbeving!', 'Alles schudt. Ook de bal.');
  }

  private shyHole() {
    this.shyAvailable = false;
    const { built, ball } = this.h;
    const [x, z] = built.randomSpot(6, [ball.x, ball.z], 5);
    built.moveCup(x, z);
    this.h.toast('🙈', 'De hole is verlegen!', 'Hij is er snel vandoor gegaan.');
  }

  private abduct() {
    const { ball, built } = this.h;
    this.busy = true;
    this.face = 'far';
    ball.vx = ball.vz = 0;
    const start = new THREE.Vector3(ball.x + 10, 24, ball.z - 14);
    const over = new THREE.Vector3(ball.x, 6, ball.z);
    const [tx, tz] = built.randomSpot(4, [ball.x, ball.z], 5);
    const drop = new THREE.Vector3(tx, 6, tz);
    const leave = new THREE.Vector3(tx - 12, 26, tz - 16);
    const from = { x: ball.x, z: ball.z };
    const ufo = makeUfo();
    ufo.group.position.copy(start);
    built.group.add(ufo.group);
    this.h.toast('👽', 'Ontvoerd door aliens!', 'Ze dumpen het hoofd ergens anders.', 3500);
    let T = 0;
    this.anims.push((dt, t) => {
      T += dt;
      ufo.update(dt, t);
      const g = ufo.group.position;
      if (T < 1.3) {
        g.lerpVectors(start, over, ease(T / 1.3));
      } else if (T < 1.6) {
        ufo.setBeam(clamp01((T - 1.3) / 0.3));
      } else if (T < 2.8) {
        ball.y = ease(clamp01((T - 1.6) / 1.2)) * 4.2;
      } else if (T < 4.4) {
        const k = ease(clamp01((T - 2.8) / 1.6));
        g.lerpVectors(over, drop, k);
        ball.x = from.x + (tx - from.x) * k;
        ball.z = from.z + (tz - from.z) * k;
      } else if (T < 5.4) {
        ball.place(tx, tz);
        ball.y = (1 - ease(clamp01((T - 4.4) / 1))) * 4.2;
      } else if (T < 5.7) {
        ball.y = 0;
        ufo.setBeam(1 - clamp01((T - 5.4) / 0.3));
        if (this.busy) {
          this.busy = false;
          this.face = null;
        }
      } else if (T < 7) {
        g.lerpVectors(drop, leave, ease(clamp01((T - 5.7) / 1.3)));
      } else {
        built.group.remove(ufo.group);
        return false;
      }
      return true;
    });
  }

  private faas() {
    const { ball, built } = this.h;
    this.busy = true;
    // Faas aims for the worst free spot he can find: as far from the cup as possible
    const cupDist = (x: number, z: number) => Math.hypot(x - built.cup[0], z - built.cup[1]);
    const here = cupDist(ball.x, ball.z);
    let target: V2 | null = null;
    let worst = here - 0.5; // never help the player
    for (let i = 0; i < 50; i++) {
      const p = built.randomSpot(0, [ball.x, ball.z], 2);
      const d = cupDist(p[0], p[1]);
      if (d > worst) {
        worst = d;
        target = p;
      }
    }
    let tx: number, tz: number, shotSpeed: number;
    if (target) {
      tx = target[0] - ball.x;
      tz = target[1] - ball.z;
      shotSpeed = Math.min(20, Math.max(4, speedForDistance(Math.hypot(tx, tz) * 1.05)));
    } else {
      // nothing worse to reach (e.g. already at the back): a soft tap backwards into the rail
      tx = ball.x - built.cup[0];
      tz = ball.z - built.cup[1];
      shotSpeed = 4;
    }
    const tl = Math.hypot(tx, tz) || 1;
    // u points opposite to the shot (the swing sends the ball along -u)
    const u: V2 = [-tx / tl, -tz / tl];
    // Faas faces f, his swing sends the ball to local +x = (f.z, -f.x) = -u
    const f: V2 = [u[1], -u[0]];
    const stand = new THREE.Vector3(ball.x - f[0] * 1.75, 0, ball.z - f[1] * 1.75);
    const enter = new THREE.Vector3(stand.x - f[0] * 7 + u[0] * 3, 0, stand.z - f[1] * 7 + u[1] * 3);
    const faas = makeFaas();
    faas.group.scale.setScalar(1.4);
    faas.group.position.copy(enter);
    built.group.add(faas.group);
    const faceTo = (p: THREE.Vector3) => faas.group.lookAt(p.x, 0, p.z);
    faceTo(stand);
    const quote = FAAS_QUOTES[Math.floor(Math.random() * FAAS_QUOTES.length)];
    let T = 0;
    let hit = false;
    this.anims.push((dt, t) => {
      T += dt;
      if (T < 1.4) {
        faas.group.position.lerpVectors(enter, stand, clamp01(T / 1.4));
        faas.setWalk(t, true);
      } else if (T < 2.1) {
        if (T - dt < 1.4) {
          faas.group.position.copy(stand);
          faas.group.lookAt(ball.x, 0, ball.z);
          this.h.toast('🏌️', 'FAAS!', `“${quote}”`, 3000);
        }
        faas.setWalk(t, false);
        faas.setSwing(-2.3 * ease(clamp01((T - 1.4) / 0.7)));
      } else if (T < 2.35) {
        const k = clamp01((T - 2.1) / 0.25);
        faas.setSwing(-2.3 + 3.9 * k);
        if (!hit && k > 0.55) {
          hit = true;
          const spread = (Math.random() - 0.5) * 0.15;
          const c = Math.cos(spread);
          const s = Math.sin(spread);
          const dx = -u[0] * c - -u[1] * s;
          const dz = -u[0] * s + -u[1] * c;
          ball.vx = dx * shotSpeed;
          ball.vz = dz * shotSpeed;
          this.busy = false;
          this.h.onExternalHit();
        }
      } else if (T < 3.1) {
        faas.setSwing(1.6);
        faas.group.position.y = Math.abs(Math.sin((T - 2.35) * 8)) * 0.4; // happy hops
      } else if (T < 4.6) {
        if (T - dt < 3.1) {
          faas.group.position.y = 0;
          faceTo(enter);
        }
        faas.setSwing(0);
        faas.setWalk(t, true);
        faas.group.position.lerpVectors(stand, enter, clamp01((T - 3.1) / 1.5));
      } else {
        built.group.remove(faas.group);
        return false;
      }
      return true;
    });
  }
}
