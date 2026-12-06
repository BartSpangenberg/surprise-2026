import type { PlayerId } from './heads';
import type { ChaosLevel } from './game/chaos';
import { HOLES } from './game/holes';

export const NAMES: Record<PlayerId, string> = { tom: 'Tom', annemarie: 'Annemarie' };
export const HOLE_OPTIONS = [3, 6, 9] as const;

/** After this many strokes the hole ends; the score is then max + 1. */
export const maxStrokes = (par: number) => par + 5;

export const other = (p: PlayerId): PlayerId => (p === 'tom' ? 'annemarie' : 'tom');

export interface GameOptions {
  holeCount: number;
  chaos: ChaosLevel;
}

/** `hole` is the position in this game's sequence (0-based), not the index into HOLES. */
export type Step =
  | { kind: 'hole'; hole: number; player: PlayerId }
  | { kind: 'confession'; hole: number; player: PlayerId }
  | { kind: 'victory' };

export interface HoleResult {
  strokes: number;
  par: number;
  capped: boolean;
}

export class Game {
  readonly steps: Step[] = [];
  private index = 0;
  readonly results: Record<PlayerId, HoleResult[]> = { tom: [], annemarie: [] };

  constructor(
    readonly players: [PlayerId, PlayerId],
    /** Indices into HOLES, in play order. */
    readonly holes: number[],
    readonly chaos: ChaosLevel,
  ) {
    holes.forEach((_, hole) => {
      for (const player of players) {
        this.steps.push({ kind: 'hole', hole, player });
        this.steps.push({ kind: 'confession', hole, player });
      }
    });
    this.steps.push({ kind: 'victory' });
  }

  holeDef(hole: number) {
    return HOLES[this.holes[hole]];
  }

  get current(): Step {
    return this.steps[this.index];
  }

  advance(): Step {
    this.index = Math.min(this.index + 1, this.steps.length - 1);
    return this.current;
  }

  record(player: PlayerId, hole: number, result: HoleResult) {
    this.results[player][hole] = result;
  }

  total(player: PlayerId): number {
    return this.results[player].reduce((sum, r) => sum + (r?.strokes ?? 0), 0);
  }

  totalPar(): number {
    return this.holes.reduce((sum, id) => sum + HOLES[id].par, 0);
  }
}
