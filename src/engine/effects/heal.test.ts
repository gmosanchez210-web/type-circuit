import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([
  attacker('drain', 10, { op: 'heal', amount: 20 }), trainer('salve', 'item', { op: 'heal', amount: 30, target: 'choose' }),
  trainer('patch', 'item', { op: 'heal', amount: 30, target: 'active' }),
]);
it('heal: self, active, or a chosen creature, never below zero', () => {
  expect(hit(ctx, board(ctx, { active: { card: 'drain', damage: 50 } })).players[0].active!.damage).toBe(30);
  expect(play(ctx, board(ctx, { active: { card: 'dummy', damage: 10 }, hand: ['patch'] }), 'patch').players[0].active!.damage).toBe(0);
  const s = play(ctx, board(ctx, { active: { card: 'dummy', damage: 50 }, bench: [{ card: 'dummy', damage: 40 }, { card: 'dummy' }], hand: ['salve'] }), 'salve');
  expect(s.prompt!.options).toHaveLength(2);
  const done = act(ctx, s, { type: 'choose', picks: [s.players[0].bench[0].uid] });
  expect([done.players[0].active!.damage, done.players[0].bench[0].damage]).toEqual([50, 10]);
  expect(texts(play(ctx, board(ctx, { hand: ['salve'] }), 'salve'))).toContain('no damage to heal');
});
