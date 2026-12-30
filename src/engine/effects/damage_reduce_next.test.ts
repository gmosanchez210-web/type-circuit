import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon } from '../testkit.ts';

const dimmer = mon('dimmer', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'damage_reduce_next', amount: 10 }] }] });
const ctx = ctxOf([dimmer]);

it('damage_reduce_next: the defender hits softer on its next turn', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'dimmer' } }, { active: { card: 'dummy', energy: ['red-e'] } }));
  expect(after.current).toBe(1);
  const back = hit(ctx, after, 0);
  expect(back.players[0].active!.damage).toBe(10);
});
