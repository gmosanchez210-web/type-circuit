import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon, texts } from '../testkit.ts';

const reader = mon('reader', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'draw_until', hand: 5 }] }] });
const ctx = ctxOf([reader]);

it('draw_until: tops the hand up to the count', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'reader' }, hand: ['dummy', 'dummy'] }, { active: { card: 'dummy' } }));
  expect(after.players[0].hand).toHaveLength(5);
  expect(after.players[0].deck).toHaveLength(7);
});

it('draw_until: a full hand draws nothing', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'reader' }, hand: ['dummy', 'dummy', 'dummy', 'dummy', 'dummy'] }, { active: { card: 'dummy' } }));
  expect(after.players[0].hand).toHaveLength(5);
  expect(texts(after)).toContain('You already had 5.');
});
