import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon } from '../testkit.ts';

const hitter = mon('hitter', { attacks: [{ name: 'hit', cost: [], damage: 20, text: '', effects: [{ op: 'prize_damage', amount: 10 }] }] });
const greedy = mon('greedy', { attacks: [{ name: 'hit', cost: [], damage: 20, text: '', effects: [{ op: 'prize_damage', amount: 10, taken: 'self' }] }] });
const ctx = ctxOf([hitter, greedy]);

it('prize_damage: one more per Prize the opponent has taken', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'hitter' } }, { active: { card: 'dummy' }, prizes: 4 }));
  expect(after.players[1].active!.damage).toBe(40);
  const fresh = hit(ctx, board(ctx, { active: { card: 'hitter' } }, { active: { card: 'dummy' } }));
  expect(fresh.players[1].active!.damage).toBe(20);
});

it('prize_damage: counts your own taken Prizes when asked', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'greedy' }, prizes: 5 }, { active: { card: 'dummy' } }));
  expect(after.players[1].active!.damage).toBe(30);
});
