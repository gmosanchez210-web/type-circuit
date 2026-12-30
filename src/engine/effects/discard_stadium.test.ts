import { expect, it } from 'vitest';
import { board, cards, ctxOf, hit, mon, play, texts, trainer } from '../testkit.ts';

const sweeper = mon('sweeper', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'discard_stadium' }] }] });
const ctx = ctxOf([sweeper, trainer('hall', 'stadium', { op: 'stadium_damage_mod', amount: 10 })]);

it('discard_stadium: throws the Stadium in play into its owner discard pile', () => {
  const s = play(ctx, board(ctx, { active: { card: 'sweeper' }, hand: ['hall'] }, { active: { card: 'dummy' } }), 'hall');
  expect(s.stadium).not.toBe(null);
  const after = hit(ctx, s);
  expect(after.stadium).toBe(null);
  expect(cards(after.players[0].discard)).toContain('hall');
});

it('discard_stadium: quiet when there is no Stadium in play', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'sweeper' } }, { active: { card: 'dummy' } }));
  expect(texts(after)).toContain('There is no Stadium in play.');
});
