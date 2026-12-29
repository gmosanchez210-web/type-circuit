import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit } from '../testkit.ts';

const ctx = ctxOf([attacker('guard', 10, { op: 'shield', amount: 20 }), attacker('fifty', 50)]);
it("shield: reduces damage through the opponent's next turn only", () => {
  let s = hit(ctx, hit(ctx, board(ctx, { active: { card: 'guard' } }, { active: { card: 'fifty' } })));
  expect(s.players[0].active!.damage).toBe(30);
  s = hit(ctx, act(ctx, s, { type: 'endTurn' }));
  expect(s.players[0].active!.damage).toBe(80);
});
