import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, seedFor, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('streak', 0, { op: 'coin_multi' })]);
const run = (seed: number) => hit(ctx, board(ctx, { active: { card: 'streak' } }, {}, seed));
it('coin_multi: 30 for every heads before the first tails', () => {
  for (const n of [0, 1, 2, 3]) expect(seedFor(run, (s) => texts(s).split('heads').length - 1 === n).players[1].active?.damage ?? 0).toBe(30 * n);
});
