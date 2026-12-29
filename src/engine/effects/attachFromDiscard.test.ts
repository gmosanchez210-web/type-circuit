import { expect, it } from 'vitest';
import { act, attacker, board, cards, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([
  attacker('stoker', 0, { op: 'attachFromDiscard', count: 2 }), trainer('scoop', 'item', { op: 'attachFromDiscard', count: 1, type: 'red', target: 'active' }),
]);
it('attachFromDiscard: moves energy from the discard pile onto a creature', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'stoker' }, discard: ['red-e', 'blue-e', 'red-e', 'dummy'] }));
  expect(s.prompt).toMatchObject({ kind: 'attach', max: 2 });
  const done = act(ctx, s, { type: 'choose', picks: s.prompt!.options.slice(0, 2) });
  expect(cards(done.players[0].active!.energy)).toEqual(['red-e', 'blue-e']);
  expect(cards(done.players[0].discard)).toEqual(['red-e', 'dummy']);
  const one = play(ctx, board(ctx, { hand: ['scoop'], discard: ['blue-e', 'red-e'] }), 'scoop');
  expect(cards(one.players[0].active!.energy)).toEqual(['red-e']);
  expect(texts(play(ctx, board(ctx, { hand: ['scoop'] }), 'scoop'))).toContain('No Energy to recover');
});
