import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, play, trainer } from '../testkit.ts';

const ctx = ctxOf([attacker('thirty', 30), attacker('ten', 10), trainer('hush', 'stadium', { op: 'stadium_damage_mod', amount: -20 }), trainer('blue-hall', 'stadium', { op: 'stadium_damage_mod', amount: 10, type: 'blue' })]);
it('stadium_damage_mod: changes damage for both sides, by type if given, never below zero', () => {
  const s = play(ctx, board(ctx, { active: { card: 'thirty' }, hand: ['hush'] }, { active: { card: 'ten' } }), 'hush');
  expect(hit(ctx, s).players[1].active!.damage).toBe(10);
  expect(hit(ctx, act(ctx, s, { type: 'endTurn' })).players[0].active!.damage).toBe(0);
  expect(hit(ctx, play(ctx, board(ctx, { active: { card: 'thirty' }, hand: ['blue-hall'] }), 'blue-hall')).players[1].active!.damage).toBe(30);
});
