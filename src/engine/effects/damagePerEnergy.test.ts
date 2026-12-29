import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit } from '../testkit.ts';

const ctx = ctxOf([
  attacker('mine', 10, { op: 'damagePerEnergy', amount: 20, type: 'red' }),
  attacker('both', 0, { op: 'damagePerEnergy', amount: 10, of: 'both' }),
  attacker('theirs', 0, { op: 'damagePerEnergy', amount: 10, of: 'defender' }),
]);
it('damagePerEnergy: counts matching energy on the chosen side', () => {
  const run = (card: string) => hit(ctx, board(ctx, { active: { card, energy: ['red-e', 'red-e', 'blue-e'] } }, { active: { card: 'dummy', energy: ['blue-e'] } })).players[1].active!.damage;
  expect(run('mine')).toBe(50);
  expect(run('both')).toBe(40);
  expect(run('theirs')).toBe(10);
});
