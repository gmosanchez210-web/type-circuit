import { expect, it } from 'vitest';
import { applyAction } from '../game.ts';
import { board, ctxOf, play, trainer, uidIn } from '../testkit.ts';

const ctx = ctxOf([trainer('fresh', 'supporter', { op: 'hand_reset' }), trainer('rally', 'supporter', { op: 'hand_reset', draw: 5, comebackPrizes: 1 })]);
it('hand_reset: shuffles the hand away and draws four', () => {
  const s = play(ctx, board(ctx, { hand: ['fresh', 'red-e', 'red-e'], deck: Array(6).fill('dummy') }), 'fresh');
  expect([s.players[0].hand.length, s.players[0].deck.length]).toEqual([4, 4]);
});
it('hand_reset: a comeback card is legal only when the opponent is nearly done', () => {
  const at = (prizes: number) => { const s = board(ctx, { hand: ['rally'] }, { prizes }); return applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'rally') }); };
  expect(at(2)).toMatchObject({ ok: false, code: 'illegal', message: 'Playable once your opponent has 1 prize left.' });
  expect(at(1).ok).toBe(true);
  expect(at(1).state.players[0].hand).toHaveLength(5);
});
