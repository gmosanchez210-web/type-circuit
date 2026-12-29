import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit } from '../testkit.ts';

const ctx = ctxOf([attacker('grudge', 10, { op: 'damagePerCounter', amount: 10 }), attacker('pile', 0, { op: 'damagePerCounter', amount: 20, of: 'defender' })]);
it('damagePerCounter: scales with damage already on a creature', () => {
  expect(hit(ctx, board(ctx, { active: { card: 'grudge', damage: 40 } })).players[1].active!.damage).toBe(50);
  expect(hit(ctx, board(ctx, { active: { card: 'pile' } }, { active: { card: 'dummy', damage: 30 } })).players[1].active!.damage).toBe(90);
});
