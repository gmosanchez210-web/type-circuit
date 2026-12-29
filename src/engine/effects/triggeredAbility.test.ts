import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, mon, uidIn, withAbility } from '../testkit.ts';

const on = (event: string, effect: { op: string }) => ({ op: 'triggeredAbility', on: event, effects: [effect] });
const ctx = ctxOf([
  attacker('poke', 10), withAbility('herald', on('play', { op: 'draw', count: 2 } as never)),
  mon('spiky', { abilities: [{ name: 'g', text: 'x', effects: [on('damaged', { op: 'damage', amount: 20 } as never)] }] }),
  mon('grown', { stage: 'stage1', evolvesFrom: 'dummy', abilities: [{ name: 'g', text: 'x', effects: [on('evolve', { op: 'draw', count: 1 } as never)] }] }),
]);
it('triggeredAbility: fires on play, on evolving, and when damaged', () => {
  const a = board(ctx, { hand: ['herald'] });
  expect(act(ctx, a, { type: 'playBasic', uid: uidIn(a, 0, 'herald') }).players[0].hand).toHaveLength(2);
  const b = board(ctx, { hand: ['grown'] });
  expect(act(ctx, b, { type: 'evolve', uid: uidIn(b, 0, 'grown'), target: b.players[0].active!.uid }).players[0].hand).toHaveLength(1);
  expect(hit(ctx, board(ctx, { active: { card: 'poke' } }, { active: { card: 'spiky' } })).players[0].active!.damage).toBe(20);
});
