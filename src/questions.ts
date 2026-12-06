import data from './data/questions.json';
import type { HoleResult } from './state';

export type Tier = 1 | 2 | 3 | 4;

export interface Question {
  category: string;
  question: string;
}

export const TIER_NAMES: Record<Tier, string> = {
  1: 'Onschuldig',
  2: 'Ongemakkelijk',
  3: 'Duister',
  4: 'Hel op aarde',
};

const pool = data.tiers as Record<string, Question[]>;
const used = new Set<string>();

/** The worse the hole went (relative to par), the darker the tier. */
export function tierFor(result: HoleResult): Tier {
  if (result.capped) return 4;
  const diff = result.strokes - result.par;
  if (diff <= 0) return 1;
  if (diff === 1) return 2;
  if (diff <= 3) return 3;
  return 4;
}

/** Random unused question from the tier; borrows from neighbouring tiers if it runs dry. */
export function pickQuestion(tier: Tier): Question {
  const order = [tier, tier + 1, tier - 1, tier + 2, tier - 2, tier + 3, tier - 3].filter(
    (t) => t >= 1 && t <= 4,
  );
  for (const t of order) {
    const options = (pool[String(t)] ?? []).filter((q) => !used.has(q.question));
    if (options.length) {
      const q = options[Math.floor(Math.random() * options.length)];
      used.add(q.question);
      return q;
    }
  }
  used.clear();
  return pickQuestion(tier);
}

export function resetQuestions() {
  used.clear();
}
