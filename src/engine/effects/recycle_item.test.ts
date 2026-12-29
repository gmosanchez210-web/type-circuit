import { expect, it } from 'vitest';
import { board, cards, ctxOf, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([trainer('sweep', 'item', { op: 'recycle_item' }), trainer('note', 'item', { op: 'draw', count: 1 }), trainer('salve', 'item', { op: 'draw', count: 1 })]);
it('recycle_item: the topmost item goes to the bottom of the deck, never the card itself', () => {
  const s = play(ctx, board(ctx, { hand: ['sweep'], discard: ['note', 'salve', 'red-e'], deck: ['dummy', 'dummy'] }), 'sweep');
  expect(cards(s.players[0].deck)).toEqual(['dummy', 'dummy', 'salve']);
  expect(cards(s.players[0].discard)).toEqual(['note', 'red-e', 'sweep']);
  expect(texts(play(ctx, board(ctx, { hand: ['sweep'] }), 'sweep'))).toContain('no item to recycle');
});
