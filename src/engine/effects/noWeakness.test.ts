import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, mon } from '../testkit.ts';

const weak = { type: 'red', multiplier: 2 };
const ctx = ctxOf([
  attacker('ten', 10), mon('soft', { weakness: weak }),
  mon('sealed', { weakness: weak, abilities: [{ name: 'g', text: 'x', effects: [{ op: 'noWeakness' }] }] }),
  mon('guard', { weakness: weak, attacks: [{ name: 'brace', cost: [], damage: 0, text: 'x', effects: [{ op: 'noWeakness' }] }] }),
]);
it('noWeakness: always on from an ability, one turn from an attack', () => {
  const taken = (card: string) => hit(ctx, board(ctx, { active: { card: 'ten' } }, { active: { card } })).players[1].active!.damage;
  expect([taken('soft'), taken('sealed')]).toEqual([20, 10]);
  let s = hit(ctx, board(ctx, { active: { card: 'guard' } }, { active: { card: 'ten' } }));
  s = hit(ctx, s);
  expect(s.players[0].active!.damage).toBe(10);
  s = hit(ctx, act(ctx, s, { type: 'endTurn' }));
  expect(s.players[0].active!.damage).toBe(30);
});
