import * as THREE from 'three';
import type { World } from '../game/scene';
import { buildHole, CUP_R, type HoleDef } from '../game/course';
import { HOLES } from '../game/holes';
import { Ball, stepBall } from '../game/ball';
import { Aim } from '../game/aim';
import { Chaos, type ChaosLevel } from '../game/chaos';
import { headUrl, type HeadState, type PlayerId } from '../heads';
import { maxStrokes, NAMES, other, type HoleResult } from '../state';

const SINK_SPEED = 7.5;
const CAMERA_DIR = new THREE.Vector3(0, 1.2, 1).normalize();

function resultLabel(strokes: number, par: number, capped: boolean, max: number): [string, string] {
  if (capped) return ['Afgebroken!', `Maximaal ${max} slagen — strafscore ${max + 1}`];
  if (strokes === 1) return ['HOLE-IN-ONE!', 'Legendarisch. Dit wordt een zachte biecht.'];
  const diff = strokes - par;
  if (diff <= -2) return ['Eagle!', 'Wat een klasse.'];
  if (diff === -1) return ['Birdie!', 'Netjes gedaan.'];
  if (diff === 0) return ['Par', 'Keurig. Niks aan de hand… nog.'];
  if (diff === 1) return ['Bogey', 'Dat had beter gekund.'];
  if (diff === 2) return ['Dubbel bogey', 'De biecht wordt ongemakkelijk.'];
  return ['Rampzalig', 'Bereid je ziel maar voor.'];
}

/** Camera that frames the hole and gently drifts towards the ball. */
function makeCamera(world: World, center: [number, number], size: { w: number; d: number }) {
  const cam = world.camera;
  const look = new THREE.Vector3(center[0], 0, center[1]);
  const base = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  const dist = () => Math.max(size.d * 0.9, size.w / cam.aspect) * 1.05 + 4;

  const update = (bx: number, bz: number, dt: number, fx?: { pos: THREE.Vector3; roll: number }) => {
    // look slightly beyond the centre so the far rail clears the HUD at the top
    goalLook.set(center[0] + (bx - center[0]) * 0.4, 0, center[1] + (bz - center[1]) * 0.4 - 1.2);
    const k = 1 - Math.exp(-dt * 2.5);
    look.lerp(goalLook, k);
    goalPos.copy(look).addScaledVector(CAMERA_DIR, dist());
    base.lerp(goalPos, k);
    cam.position.copy(base);
    if (fx) cam.position.add(fx.pos);
    cam.lookAt(look);
    if (fx?.roll) cam.rotateZ(fx.roll);
  };
  return {
    update,
    snap(bx: number, bz: number) {
      look.set(center[0] + (bx - center[0]) * 0.4, 0, center[1] + (bz - center[1]) * 0.4 - 1.2);
      base.copy(look).addScaledVector(CAMERA_DIR, dist());
      update(bx, bz, 1);
    },
  };
}

/** Slowly orbits a hole: used behind the menu, confession and victory screens. */
export function showBackdrop(world: World, holeIndex = 0) {
  const built = buildHole(HOLES[holeIndex]);
  world.applyTheme(built.theme);
  world.focus(built.center[0], built.center[1]);
  const r = Math.max(built.size.w, built.size.d) * 1.25 + 6;
  world.setStage(built.group, (dt, t) => {
    built.update(dt, t);
    const a = t * 0.06;
    world.camera.position.set(built.center[0] + Math.sin(a) * r, r * 0.6, built.center[1] + Math.cos(a) * r);
    world.camera.lookAt(built.center[0], 0, built.center[1]);
  });
}

export interface HoleParams {
  holeIndex: number;
  holeNo: number;
  holeCount: number;
  player: PlayerId;
  chaos: ChaosLevel;
}

export function playHole(world: World, ui: HTMLElement, params: HoleParams, onDone: (r: HoleResult) => void) {
  const { player, holeNo, holeCount } = params;
  const def: HoleDef = HOLES[params.holeIndex];
  const built = buildHole(def);
  const theme = built.theme;
  const owner = other(player);
  const ball = new Ball(owner);
  const max = maxStrokes(def.par);
  built.group.add(ball.group);
  ball.place(def.tee[0], def.tee[1]);
  world.applyTheme(theme);
  world.focus(built.center[0], built.center[1]);

  const startDist = Math.hypot(def.tee[0] - def.cup[0], def.tee[1] - def.cup[1]);
  let phase: 'intro' | 'play' | 'sinking' | 'done' = 'intro';
  let strokes = 0;
  let hitTimer = 0;
  let rollTime = 0;
  let sinkT = 0;
  let aiming = false;
  let awaitingRest = false;
  let portalLock = false;
  let rest = { x: ball.x, z: ball.z };

  ui.innerHTML = `
    <div class="screen hole-screen theme-${theme.id}">
      <div class="hud">
        <div class="hud-card">
          <div class="label">Hole ${holeNo} / ${holeCount} · ${theme.emoji} ${theme.label}</div>
          <div class="big">${def.name}</div>
          <div class="label">Par ${def.par}</div>
        </div>
        <div class="hud-card hud-player">
          <img src="${headUrl(player)}" alt="" />
          <div>
            <div class="label">Aan de beurt</div>
            <div class="big">${NAMES[player]}</div>
            <div class="label">slaat met het hoofd van ${NAMES[owner]}</div>
          </div>
        </div>
        <div class="hud-card hud-strokes">
          <div class="label">Slagen</div>
          <div class="huge" data-strokes>0</div>
          <div class="label">max ${max}</div>
        </div>
      </div>
      <div class="badges" data-badges></div>
      <div class="toasts" data-toasts></div>
      <div class="bart-timer" data-timer>
        <img src="${headUrl('bart')}" alt="" />
        <div><div class="label">Schiet op! Bart komt eraan…</div><div class="bart-count" data-timer-count>4</div></div>
      </div>
      <div class="power" data-power><div class="power-fill" data-power-fill></div><span data-power-label></span></div>
      <div class="hint">Klik <b>ergens</b> en sleep naar achteren om te mikken · laat los om te slaan · <kbd>Esc</kbd> annuleert</div>
      <div class="banner show" data-banner>
        <div class="banner-card">
          <img class="banner-head" src="${headUrl(player)}" alt="" />
          <div class="label">Hole ${holeNo} van ${holeCount} · ${theme.emoji} ${theme.label} · Par ${def.par}</div>
          <h1>${def.name}</h1>
          <p><b>${NAMES[player]}</b>, jij bent aan de beurt. Je golfbal is vandaag… het hoofd van <b>${NAMES[owner]}</b>. 😈<br/>
          Hoe slechter je speelt, hoe duisterder je biecht.</p>
          <button class="btn" data-start>Slaan maar!</button>
        </div>
      </div>
    </div>`;

  const $ = <T extends HTMLElement>(sel: string) => ui.querySelector<T>(sel)!;
  const strokesEl = $('[data-strokes]');
  const powerEl = $('[data-power]');
  const powerFill = $('[data-power-fill]');
  const powerLabel = $('[data-power-label]');
  const banner = $('[data-banner]');
  const toasts = $('[data-toasts]');
  const badges = $('[data-badges]');
  const timerEl = $('[data-timer]');
  const timerCount = $('[data-timer-count]');

  function toast(emoji: string, title: string, sub = '', ms = 2800) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-emoji">${emoji}</span><div><div class="toast-title">${title}</div>${sub ? `<div class="toast-sub">${sub}</div>` : ''}</div>`;
    toasts.appendChild(el);
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 400);
  }

  function setStrokes(n: number) {
    strokes = n;
    strokesEl.textContent = String(strokes);
    strokesEl.classList.remove('pop');
    void strokesEl.offsetWidth;
    strokesEl.classList.add('pop');
  }

  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__golf = { ball, built };
  const camera = makeCamera(world, built.center, built.size);
  camera.snap(ball.x, ball.z);

  let aim: Aim;
  const chaos = new Chaos(
    {
      built,
      ball,
      player,
      camera: world.camera,
      toast,
      setBadges(list) {
        badges.innerHTML = list
          .map(
            (b) =>
              `<div class="badge-chip">${b.icon} ${b.text}${b.arrow !== undefined ? ` <span class="wind-arrow" style="transform: rotate(${b.arrow}deg)">➜</span>` : ''}</div>`,
          )
          .join('');
      },
      setTimer(left) {
        timerEl.classList.toggle('show', left !== null);
        if (left !== null) {
          timerCount.textContent = left.toFixed(1);
          timerEl.classList.toggle('urgent', left < 1.5);
        }
      },
      cancelAim: () => aim.cancel(),
      onExternalHit: () => {
        hitTimer = 0.6;
        rollTime = 0;
        awaitingRest = true;
      },
    },
    params.chaos,
  );

  aim = new Aim({
    camera: world.camera,
    canvas: world.canvas,
    parent: built.group,
    ball: () => ball,
    canAim: () => phase === 'play' && !ball.moving && !chaos.busy,
    inverted: () => chaos.inverted,
    onShoot: (vx, vz) => {
      setStrokes(strokes + 1);
      rest = { x: ball.x, z: ball.z };
      ball.vx = vx;
      ball.vz = vz;
      hitTimer = 0.6;
      rollTime = 0;
      awaitingRest = true;
      chaos.onShot();
    },
    onChange: (a, power) => {
      aiming = a;
      powerEl.classList.toggle('show', a);
      powerFill.style.width = `${Math.round(power * 100)}%`;
      powerFill.style.background = `hsl(${(1 - power) * 120}, 85%, 50%)`;
      powerLabel.textContent = `${Math.round(power * 100)}%`;
    },
  });

  $('[data-start]').addEventListener('click', () => {
    banner.classList.remove('show');
    phase = 'play';
    chaos.onRest(0);
    // dev: #hole=4&force=ufo triggers a chaos event right away
    const force = import.meta.env.DEV && new URLSearchParams(location.hash.slice(1)).get('force');
    if (force) chaos.trigger(force);
  });

  function distanceState(): HeadState {
    const d = Math.hypot(ball.x - built.cup[0], ball.z - built.cup[1]) / startDist;
    if (d > 0.6) return 'far';
    if (d > 0.25) return 'medium';
    return 'close';
  }

  function finish(capped: boolean) {
    phase = 'done';
    aim.cancel();
    chaos.stop();
    timerEl.classList.remove('show');
    badges.innerHTML = '';
    const score = capped ? max + 1 : strokes;
    const [title, sub] = resultLabel(score, def.par, capped, max);
    banner.innerHTML = `
      <div class="banner-card result ${capped || score - def.par >= 2 ? 'bad' : score <= def.par ? 'good' : ''}">
        <img class="banner-head" src="${headUrl(owner, capped ? 'far' : 'close')}" alt="" />
        <h1>${title}</h1>
        <p class="score-line">${NAMES[player]}: <b>${score}</b> ${score === 1 ? 'slag' : 'slagen'} op par ${def.par}</p>
        <p>${sub}</p>
        <button class="btn" data-next>Naar de biecht →</button>
      </div>`;
    banner.classList.add('show');
    banner.querySelector('[data-next]')!.addEventListener('click', () => {
      aim.dispose();
      onDone({ strokes: score, par: def.par, capped });
    });
  }

  function penalty(lava: boolean) {
    toast(lava ? '🔥' : '💦', lava ? 'Verbrand!' : 'Plons!', '+1 strafslag. Terug naar waar je stond.');
    setStrokes(strokes + 1);
    ball.place(rest.x, rest.z);
    hitTimer = 0;
  }

  world.setStage(built.group, (dt, t) => {
    built.update(dt, t);

    chaos.update(dt, t, aiming);
    if (phase === 'play') {

      if (!chaos.busy) {
        stepBall(ball, built.segs, built.zones, dt, {
          frictionMul: built.friction * chaos.frictionMul,
          wind: chaos.wind,
        });
        if (ball.moving) {
          rollTime += dt;
          awaitingRest = true;
        }

        if (!built.contains(ball.x, ball.z)) ball.place(rest.x, rest.z); // safety net

        // zones: hazards and portals
        let inPortal = false;
        for (const z of built.zones) {
          if (!z.contains(ball.x, ball.z)) continue;
          if (z.type === 'hazard') {
            penalty(theme.hazard === 'lava');
            break;
          }
          if (z.type === 'portal') {
            inPortal = true;
            if (!portalLock && ball.moving) {
              ball.x = z.exit![0];
              ball.z = z.exit![1];
              portalLock = true;
              toast('🌀', 'Teleport!', '', 1200);
              break;
            }
          }
        }
        if (!inPortal) portalLock = false;

        // the cup
        const cdx = built.cup[0] - ball.x;
        const cdz = built.cup[1] - ball.z;
        const cd = Math.hypot(cdx, cdz);
        if (ball.moving && cd < CUP_R * 1.8 && ball.speed < SINK_SPEED * 0.6) {
          ball.vx += (cdx / cd) * 4 * dt;
          ball.vz += (cdz / cd) * 4 * dt;
        }
        if (cd < CUP_R * 0.85 && ball.speed < SINK_SPEED) {
          phase = 'sinking';
          sinkT = 0;
          ball.vx = ball.vz = 0;
          ball.setState('close');
          aim.cancel();
          chaos.stop();
        } else if (rollTime > 14) {
          ball.vx = ball.vz = 0;
        }

        if (phase === 'play' && !ball.moving && awaitingRest) {
          awaitingRest = false;
          rollTime = 0;
          rest = { x: ball.x, z: ball.z };
          if (strokes >= max) finish(true);
          else chaos.onRest(strokes);
        }
      }

      if (phase === 'play') {
        hitTimer -= dt;
        if (chaos.face) ball.setState(chaos.face);
        else if (hitTimer > 0) ball.setState('hit');
        else if (aiming || (strokes === 0 && !ball.moving)) ball.setState('ready');
        else ball.setState(distanceState());
      }
    } else if (phase === 'sinking') {
      sinkT += dt;
      const k = Math.min(1, sinkT / 0.55);
      ball.x += (built.cup[0] - ball.x) * Math.min(1, dt * 12);
      ball.z += (built.cup[1] - ball.z) * Math.min(1, dt * 12);
      ball.scale = 1 - k * 0.75;
      ball.y = -k * 0.9;
      if (k >= 1) {
        ball.group.visible = false;
        finish(false);
      }
    }

    ball.sync(dt, t);
    camera.update(ball.x, ball.z, dt, chaos.cameraFx());
  });
}
