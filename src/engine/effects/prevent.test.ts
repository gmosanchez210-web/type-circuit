import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, mon } from '../testkit.ts';

const ctx = ctxOf([
  attacker('basicward', 10, { op: 'prevent', from: 'basic' }), attacker('fullward', 10, { op: 'prevent' }),
  mon('grown', { stage: 'stage1', evolvesFrom: 'dummy' }),
]);
const foe = (card: string) => ({ active: { card, energy: ['red-e'] } });

it('prevent: the basic version stops Basics only', () => {
  const blocked = hit(ctx, board(ctx, { active: { card: 'basicward' } }, foe('dummy')));
  expect(act(ctx, blocked, { type: 'attack', index: 0 }).players[0].active!.damage).toBe(0);
  const through = hit(ctx, board(ctx, { active: { card: 'basicward' } }, foe('grown')));
  expect(act(ctx, through, { type: 'attack', index: 0 }).players[0].active!.damage).toBe(20);
});

it('prevent: the plain version stops every attacker for the turn', () => {
  for (const card of ['dummy', 'grown']) {
    const blocked = hit(ctx, board(ctx, { active: { card: 'fullward' } }, foe(card)));
    expect(act(ctx, blocked, { type: 'attack', index: 0 }).players[0].active!.damage).toBe(0);
  }
});
