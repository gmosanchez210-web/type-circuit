import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, play, trainer } from '../testkit.ts';

const ctx = ctxOf([
  attacker('plus', 10, { op: 'damage', amount: 30 }), attacker('recoil', 10, { op: 'damage', amount: 20, target: 'self' }),
  trainer('zap', 'item', { op: 'damage', amount: 20 }),
]);
it('damage: adds to an attack, hurts the user, or lands directly from a trainer', () => {
  expect(hit(ctx, board(ctx, { active: { card: 'plus' } })).players[1].active!.damage).toBe(40);
  const r = hit(ctx, board(ctx, { active: { card: 'recoil' } }));
  expect([r.players[0].active!.damage, r.players[1].active!.damage]).toEqual([20, 10]);
  const z = play(ctx, board(ctx, { hand: ['zap'] }), 'zap');
  expect(z.players[1].active!.damage).toBe(20);
  expect(act(ctx, z, { type: 'endTurn' }).current).toBe(1);
});
