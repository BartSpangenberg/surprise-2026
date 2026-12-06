import { headUrl } from '../heads';
import { NAMES, type Game } from '../state';

/** Screen 4: scoreboard and the winner (lowest total). */
export function showVictory(ui: HTMLElement, game: Game, onRestart: () => void) {
  const [p1, p2] = game.players;
  const t1 = game.total(p1);
  const t2 = game.total(p2);
  const winner = t1 === t2 ? null : t1 < t2 ? p1 : p2;
  const loser = winner === p1 ? p2 : p1;

  const rows = game.holes.map((_, h) => {
    const def = game.holeDef(h);
    const a = game.results[p1][h];
    const b = game.results[p2][h];
    const cell = (s?: number) => (s === undefined ? '–' : String(s));
    const cls = (x?: number, y?: number) => (x !== undefined && y !== undefined && x < y ? 'best' : '');
    return `<tr>
      <td>${h + 1}. ${def.name}</td>
      <td>${def.par}</td>
      <td class="${cls(a?.strokes, b?.strokes)}">${cell(a?.strokes)}</td>
      <td class="${cls(b?.strokes, a?.strokes)}">${cell(b?.strokes)}</td>
    </tr>`;
  }).join('');

  ui.innerHTML = `
    <div class="screen backdrop victory-screen ${game.holes.length > 3 ? 'many' : ''}">
      ${
        winner
          ? `<div class="winner">
              <div class="crown">👑</div>
              <img src="${headUrl(winner, 'close')}" alt="" />
              <h1>${NAMES[winner]} wint!</h1>
              <p>Met ${Math.abs(t1 - t2)} ${Math.abs(t1 - t2) === 1 ? 'slag' : 'slagen'} verschil. ${NAMES[loser]} heeft duidelijk meer op te biechten gehad.</p>
            </div>`
          : `<div class="winner">
              <div class="crown">🤝</div>
              <div class="tie-heads"><img src="${headUrl(p1, 'close')}" alt="" /><img src="${headUrl(p2, 'close')}" alt="" /></div>
              <h1>Gelijkspel!</h1>
              <p>Even goed in golf, even veel geheimen. Jullie zijn echt voor elkaar gemaakt.</p>
            </div>`
      }
      <table class="scores">
        <thead><tr><th>Hole</th><th>Par</th><th>${NAMES[p1]}</th><th>${NAMES[p2]}</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td>Totaal</td><td>${game.totalPar()}</td>
          <td class="${winner === p1 ? 'best' : ''}">${t1}</td>
          <td class="${winner === p2 ? 'best' : ''}">${t2}</td></tr></tfoot>
      </table>
      <button class="btn btn-big" data-restart>Opnieuw spelen</button>
    </div>`;

  ui.querySelector('[data-restart]')!.addEventListener('click', onRestart, { once: true });
  spawnConfetti(ui.querySelector('.victory-screen')!);
}

function spawnConfetti(root: HTMLElement) {
  const colors = ['#facc15', '#f472b6', '#60a5fa', '#34d399', '#fb923c', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 3}s`;
    c.style.animationDuration = `${3 + Math.random() * 3}s`;
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    root.appendChild(c);
  }
}
