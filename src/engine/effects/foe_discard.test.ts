import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('pickpocket', 10, { op: 'foe_discard' })]);

it('foe_discard: one random card leaves the opposing hand for the discard pile', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'pickpocket' } }, { active: { card: 'dummy' }, hand: ['red-e', 'blue-e', 'dummy'] }));
  // One card leaves; the opponent then draws for their turn, so the hand ends at three.
  expect([after.players[1].hand.length, after.players[1].discard.length]).toEqual([3, 1]);
  expect(texts(after)).toContain('A card was discarded at random from the opposing hand.');
});

it('foe_discard: an empty opposing hand is just a log line', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'pickpocket' } }, { active: { card: 'dummy' }, hand: [] }));
  expect(texts(after)).toContain('The opposing hand is empty.');
});
