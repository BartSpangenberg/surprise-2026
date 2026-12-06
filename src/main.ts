import './style.css';
import { World } from './game/scene';
import { preloadHeads, type PlayerId } from './heads';
import { Game } from './state';
import { resetQuestions } from './questions';
import { HOLES, pickHoles } from './game/holes';
import type { ChaosLevel } from './game/chaos';
import { showSelect } from './screens/select';
import { playHole, showBackdrop } from './screens/hole';
import { showConfession } from './screens/confession';
import { showVictory } from './screens/victory';

async function main() {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const ui = document.querySelector<HTMLDivElement>('#ui')!;
  const world = new World(canvas);
  await preloadHeads();

  let game: Game;

  function menu() {
    resetQuestions();
    showBackdrop(world, Math.floor(Math.random() * HOLES.length));
    showSelect(ui, (players: [PlayerId, PlayerId], options) => {
      game = new Game(players, pickHoles(options.holeCount), options.chaos);
      run();
    });
  }

  function run() {
    const step = game.current;
    if (step.kind === 'hole') {
      playHole(
        world,
        ui,
        { holeIndex: game.holes[step.hole], holeNo: step.hole + 1, holeCount: game.holes.length, player: step.player, chaos: game.chaos },
        (result) => {
          game.record(step.player, step.hole, result);
          game.advance();
          run();
        },
      );
    } else if (step.kind === 'confession') {
      showBackdrop(world, game.holes[step.hole]);
      showConfession(ui, step.player, step.hole, game.results[step.player][step.hole], () => {
        game.advance();
        run();
      });
    } else {
      showBackdrop(world, game.holes[game.holes.length - 1]);
      showVictory(ui, game, menu);
    }
  }

  // dev shortcuts: #hole=5 plays hole 5 of all 9 (add &chaos=insane), #confess=4 shows a tier-4
  // confession, #victory=9 shows the end screen for 9 holes
  const hash = new URLSearchParams(location.hash.slice(1));
  if (import.meta.env.DEV && hash.size) {
    const chaos = (hash.get('chaos') ?? 'normal') as ChaosLevel;
    const fake = (s: number) => ({ strokes: s, par: 3, capped: false });
    if (hash.has('hole')) {
      game = new Game(['tom', 'annemarie'], [Number(hash.get('hole')) - 1], chaos);
    } else if (hash.has('confess')) {
      game = new Game(['tom', 'annemarie'], [0], chaos);
      game.record('tom', 0, fake([3, 3, 4, 5, 7][Number(hash.get('confess'))] ?? 3));
      game.advance();
    } else {
      const n = Number(hash.get('victory')) || 3;
      game = new Game(['tom', 'annemarie'], pickHoles(n), chaos);
      game.holes.forEach((_, h) => {
        game.record('tom', h, fake(2 + Math.floor(Math.random() * 5)));
        game.record('annemarie', h, fake(2 + Math.floor(Math.random() * 5)));
      });
      while (game.current.kind !== 'victory') game.advance();
    }
    run();
    return;
  }

  menu();
}

main();
