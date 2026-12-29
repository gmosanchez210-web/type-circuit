import { expect, it } from 'vitest';
import { act, attacker, board, cards, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([
  attacker('one', 10, { op: 'discardEnergy', count: 1 }), attacker('all', 10, { op: 'discardEnergy', count: 'all' }),
  attacker('strip', 10, { op: 'discardEnergy', count: 1, target: 'defender', type: 'blue' }),
  trainer('snip', 'item', { op: 'damage', amount: 100 }, { op: 'discardEnergy', count: 1, target: 'defender' }),
]);
it('discardEnergy: asks only when the choice matters', () => {
  const mixed = hit(ctx, board(ctx, { active: { card: 'one', energy: ['red-e', 'blue-e'] } }));
  expect(mixed.prompt?.kind).toBe('discard-energy');
  const done = act(ctx, mixed, { type: 'choose', picks: [mixed.prompt!.options[1]] });
  expect(cards(done.players[0].active!.energy)).toEqual(['red-e']);
  expect(cards(done.players[0].discard)).toEqual(['blue-e']);

  const all = hit(ctx, board(ctx, { active: { card: 'all', energy: ['red-e', 'blue-e'] } }));
  expect(all.players[0].active!.energy).toEqual([]);

  const strip = hit(ctx, board(ctx, { active: { card: 'strip' } }, { active: { card: 'dummy', energy: ['red-e', 'blue-e'] } }));
  expect(cards(strip.players[1].active!.energy)).toEqual(['red-e']);
  expect(cards(strip.players[1].discard)).toEqual(['blue-e']);
  expect(texts(play(ctx, board(ctx, { hand: ['snip'] }), 'snip'))).toContain('no Energy to discard');
});
