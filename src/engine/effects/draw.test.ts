import { expect, it } from 'vitest';
import { board, ctxOf, play, trainer } from '../testkit.ts';

const ctx = ctxOf([trainer('letter', 'item', { op: 'draw', count: 3 })]);
it('draw: takes from the top and stops at an empty deck without losing', () => {
  expect(play(ctx, board(ctx, { hand: ['letter'] }), 'letter').players[0].hand).toHaveLength(3);
  const s = play(ctx, board(ctx, { hand: ['letter'], deck: ['dummy'] }), 'letter');
  expect([s.players[0].hand.length, s.phase]).toEqual([1, 'main']);
});
