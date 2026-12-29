import { expect, it } from 'vitest';
import { createGame, deckProblems } from '../game.ts';
import { reviewCard } from '../review.ts';
import { board, ctxOf, play, trainer } from '../testkit.ts';

const ctx = ctxOf([trainer('crown', 'item', { op: 'ace_spec' }, { op: 'draw', count: 2 }), trainer('orb', 'tool', { op: 'ace_spec' }, { op: 'tool', modifiers: [{ stat: 'maxHp', amount: 50 }] })]);
const fill = (...ids: string[]) => [...ids, ...Array<string>(4).fill('dummy'), ...Array<string>(56 - ids.length).fill('red-e')];
it('ace_spec: a second copy, or a second different one, is rejected in the editor and at duel start', () => {
  expect(deckProblems(ctx, fill('crown'))).toEqual([]);
  expect(createGame(ctx, 1, fill('crown'), fill('orb')).winner).toBeNull();
  for (const deck of [fill('crown', 'crown'), fill('crown', 'orb')]) {
    expect(deckProblems(ctx, deck).join()).toContain('Only 1 one-per-deck card');
    expect(() => createGame(ctx, 1, deck, fill())).toThrow('Only 1 one-per-deck card');
  }
  expect(play(ctx, board(ctx, { hand: ['crown'] }), 'crown').players[0].hand).toHaveLength(2);
  expect(reviewCard(trainer('hollow', 'item', { op: 'ace_spec' })).join()).toContain('no effect data');
});
