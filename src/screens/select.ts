import { headUrl, PLAYERS, type PlayerId } from '../heads';
import { HOLE_OPTIONS, NAMES, type GameOptions } from '../state';
import { CHAOS_LABELS, type ChaosLevel } from '../game/chaos';

const CHAOS_HINTS: Record<ChaosLevel, string> = {
  off: 'Gewoon golf. Saai.',
  normal: 'Aliens, Bart, wind en andere ellende.',
  insane: 'Alles gaat mis. Constant.',
};

/** Screen 1: both players click their own character; first click = Speler 1. */
export function showSelect(ui: HTMLElement, onStart: (players: [PlayerId, PlayerId], options: GameOptions) => void) {
  const order: PlayerId[] = [];
  const options: GameOptions = { holeCount: 3, chaos: 'normal' };

  ui.innerHTML = `
    <div class="screen backdrop select-screen">
      <div class="title-block">
        <div class="kicker">⛳ Een spel over golf en geheimen</div>
        <h1 class="logo">Golf-Confessions</h1>
        <p class="tagline">Wie slecht golft, moet biechten.</p>
      </div>
      <div class="cards">
        ${PLAYERS.map(
          (id) => `
          <button class="player-card" data-id="${id}">
            <span class="badge" data-badge></span>
            <img src="${headUrl(id)}" alt="${NAMES[id]}" />
            <span class="name">${NAMES[id]}</span>
            <span class="pick">Klik als jij dit bent</span>
          </button>`,
        ).join('')}
      </div>
      <div class="options">
        <div class="option">
          <div class="option-label">Aantal holes</div>
          <div class="segmented" data-holes>
            ${HOLE_OPTIONS.map((n) => `<button data-value="${n}">${n}</button>`).join('')}
          </div>
        </div>
        <div class="option">
          <div class="option-label">Chaos</div>
          <div class="segmented" data-chaos>
            ${(Object.keys(CHAOS_LABELS) as ChaosLevel[]).map((c) => `<button data-value="${c}">${CHAOS_LABELS[c]}</button>`).join('')}
          </div>
          <div class="option-hint" data-chaos-hint></div>
        </div>
      </div>
      <p class="rules">Om de beurt golven, met het hoofd van je partner als bal.<br/>
      Na elke hole volgt een biecht: hoe slechter je speelt, hoe duisterder de vraag.</p>
      <button class="btn btn-big" data-start disabled>Kies allebei je speler</button>
    </div>`;

  const start = ui.querySelector<HTMLButtonElement>('[data-start]')!;
  const cards = [...ui.querySelectorAll<HTMLButtonElement>('.player-card')];
  const holeBtns = [...ui.querySelectorAll<HTMLButtonElement>('[data-holes] button')];
  const chaosBtns = [...ui.querySelectorAll<HTMLButtonElement>('[data-chaos] button')];
  const chaosHint = ui.querySelector<HTMLElement>('[data-chaos-hint]')!;

  function render() {
    for (const card of cards) {
      const id = card.dataset.id as PlayerId;
      const i = order.indexOf(id);
      card.classList.toggle('selected', i >= 0);
      card.querySelector('[data-badge]')!.textContent = i >= 0 ? `Speler ${i + 1}` : '';
    }
    holeBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.value) === options.holeCount));
    chaosBtns.forEach((b) => b.classList.toggle('active', b.dataset.value === options.chaos));
    chaosHint.textContent = CHAOS_HINTS[options.chaos];
    const ready = order.length === 2;
    start.disabled = !ready;
    start.textContent = ready
      ? `Start: ${NAMES[order[0]]} begint!`
      : order.length === 1
        ? `Nu de andere speler…`
        : 'Kies allebei je speler';
  }

  for (const card of cards) {
    card.addEventListener('click', () => {
      const id = card.dataset.id as PlayerId;
      const i = order.indexOf(id);
      if (i >= 0) order.splice(i, 1);
      else order.push(id);
      render();
    });
  }
  holeBtns.forEach((b) =>
    b.addEventListener('click', () => {
      options.holeCount = Number(b.dataset.value);
      render();
    }),
  );
  chaosBtns.forEach((b) =>
    b.addEventListener('click', () => {
      options.chaos = b.dataset.value as ChaosLevel;
      render();
    }),
  );
  start.addEventListener('click', () => {
    if (order.length === 2) onStart([order[0], order[1]], { ...options });
  });
  render();
}
