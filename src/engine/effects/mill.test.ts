import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon } from '../testkit.ts';

const grinder = mon('grinder', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'mill', count: 3 }] }] });
const hoarder = mon('hoarder', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'mill', count: 2, who: 'self' }] }] });
const ctx = ctxOf([grinder, hoarder]);

it('mill: the opponent buries the top cards of their deck', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'grinder' } }, { active: { card: 'dummy' }, deck: Array(8).fill('dummy') }));
  expect(after.players[1].discard).toHaveLength(3);
  // Three buried, then one drawn for the rival's turn.
  expect(after.players[1].deck).toHaveLength(4);
});

it('mill: who self buries your own top cards instead', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'hoarder' }, deck: Array(8).fill('dummy') }, { active: { card: 'dummy' } }));
  expect(after.players[0].deck).toHaveLength(6);
  expect(after.players[0].discard).toHaveLength(2);
});
