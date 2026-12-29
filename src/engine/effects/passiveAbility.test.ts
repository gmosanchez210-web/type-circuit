import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, texts, uidIn, withAbility } from '../testkit.ts';
import { retreatCost } from '../queries.ts';

const ctx = ctxOf([
  attacker('forty', 40),
  withAbility('thick', { op: 'passiveAbility', modifiers: [{ stat: 'damageTaken', amount: -10 }] }),
  withAbility('banner', { op: 'passiveAbility', scope: 'allies', type: 'red', modifiers: [{ stat: 'damageDealt', amount: 10 }] }),
  withAbility('mud', { op: 'passiveAbility', scope: 'foeActive', modifiers: [{ stat: 'retreatCost', amount: 2 }] }),
]);
it('passiveAbility: applies to its scope for as long as it is in play', () => {
  expect(hit(ctx, board(ctx, { active: { card: 'forty' } }, { active: { card: 'thick' } })).players[1].active!.damage).toBe(30);
  expect(hit(ctx, board(ctx, { active: { card: 'forty' }, bench: [{ card: 'banner' }] })).players[1].active!.damage).toBe(50);
  const s = board(ctx, { active: { card: 'mud' } });
  expect([retreatCost(ctx, s, s.players[1].active!, 1), retreatCost(ctx, s, s.players[0].active!, 0)]).toEqual([3, 1]);
  const b = board(ctx, { hand: ['mud'] });
  expect(texts(act(ctx, b, { type: 'playBasic', uid: uidIn(b, 0, 'mud') }))).toContain('ability is active');
});
