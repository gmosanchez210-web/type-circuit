import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, seedFor, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('streak', 0, { op: 'flipUntilTails', perHeads: [{ op: 'damage', amount: 10 }] })]);
const run = (seed: number) => hit(ctx, board(ctx, { active: { card: 'streak' } }, {}, seed));
const heads = (s: ReturnType<typeof run>) => texts(s).split('heads').length - 1;
it('flipUntilTails: repeats the effect once per heads', () => {
  for (const n of [0, 1, 3]) {
    const s = seedFor(run, (x) => heads(x) === n);
    expect(s.players[1].active!.damage).toBe(10 * n);
    expect(texts(s)).toContain('tails');
  }
});
