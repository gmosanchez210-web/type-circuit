import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit } from '../testkit.ts';

const ctx = ctxOf((['self', 'opponent', 'both'] as const).map((of) => attacker(of, 10, { op: 'damage_per_bench', amount: 20, of })));
it('damage_per_bench: counts the chosen bench', () => {
  const run = (card: string) => hit(ctx, board(ctx, { active: { card }, bench: [{ card: 'dummy' }] }, { bench: [{ card: 'dummy' }, { card: 'dummy' }] })).players[1].active!.damage;
  expect([run('self'), run('opponent'), run('both')]).toEqual([30, 50, 70]);
});
