import { expect, it } from 'vitest';
import { board, cards, ctxOf, hit, mon, texts } from '../testkit.ts';

const dredger = mon('dredger', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'energy_grab', count: 1 }] }] });
const ctx = ctxOf([dredger]);

it('energy_grab: lifts a discarded Energy back into your hand', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'dredger' }, discard: ['red-e', 'dummy'] }, { active: { card: 'dummy' } }));
  expect(cards(after.players[0].hand)).toEqual(['red-e']);
  expect(cards(after.players[0].discard)).toEqual(['dummy']);
});

it('energy_grab: an empty discard pile is just a log line', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'dredger' } }, { active: { card: 'dummy' } }));
  expect(texts(after)).toContain('No Energy in the discard pile.');
});
