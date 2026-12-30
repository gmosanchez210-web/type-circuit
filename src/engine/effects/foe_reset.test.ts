import { expect, it } from 'vitest';
import { board, ctxOf, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([trainer('audit', 'supporter', { op: 'foe_reset', draw: 4 })]);

it('foe_reset: the opponent shuffles their hand away and draws four', () => {
  const s = play(ctx, board(ctx, { hand: ['audit'] }, { active: { card: 'dummy' }, hand: ['red-e', 'red-e'], deck: Array(6).fill('dummy') }), 'audit');
  expect([s.players[1].hand.length, s.players[1].deck.length]).toEqual([4, 4]);
  expect(texts(s)).toContain('Rival shuffled their hand into their deck and drew 4.');
});
