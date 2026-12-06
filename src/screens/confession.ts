import { headUrl, type PlayerId } from '../heads';
import { pickQuestion, tierFor, TIER_NAMES } from '../questions';
import { NAMES, type HoleResult } from '../state';

const TIER_INTROS = {
  1: 'Je kwam er genadig vanaf.',
  2: 'Dat ging niet helemaal lekker…',
  3: 'De duisternis kruipt dichterbij.',
  4: 'Welkom in de hel.',
} as const;

/** Screen 3: one big question, darker the worse the hole went. */
export function showConfession(
  ui: HTMLElement,
  player: PlayerId,
  hole: number,
  result: HoleResult,
  onDone: () => void,
) {
  const tier = tierFor(result);
  const q = pickQuestion(tier);

  ui.innerHTML = `
    <div class="screen confession tier-${tier}">
      <div class="vignette"></div>
      <div class="confession-top">
        <img src="${headUrl(player, tier >= 3 ? 'far' : 'ready')}" alt="" />
        <div>
          <div class="label">Biecht van ${NAMES[player]} · hole ${hole + 1}</div>
          <div class="tier-name">Niveau ${tier}: ${TIER_NAMES[tier]}</div>
          <div class="label">${result.strokes} slagen op par ${result.par} — ${TIER_INTROS[tier]}</div>
        </div>
      </div>
      <div class="question-wrap">
        <div class="category">${q.category}</div>
        <h1 class="question">${q.question}</h1>
      </div>
      <button class="btn btn-confess" data-done disabled>Ik heb de vraag eerlijk beantwoord</button>
    </div>`;

  const btn = ui.querySelector<HTMLButtonElement>('[data-done]')!;
  // short delay so nobody clicks through by accident
  setTimeout(() => (btn.disabled = false), 1800);
  btn.addEventListener('click', onDone, { once: true });
}
