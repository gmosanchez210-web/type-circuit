import { expect, it } from 'vitest';
import { board, cards, ctxOf, hit, mon } from '../testkit.ts';

const skitter = mon('skitter', { attacks: [{ name: 'hit', cost: [], damage: 0, text: '', effects: [{ op: 'return_self' }] }] });
const ctx = ctxOf([skitter]);

it('return_self: the creature and its attachments go back to the hand and the bench steps up', () => {
  const before = board(ctx, { active: { card: 'skitter', energy: ['red-e'] }, bench: [{ card: 'dummy' }] }, { active: { card: 'dummy' } });
  const after = hit(ctx, before);
  expect(cards(after.players[0].hand)).toEqual(['skitter', 'red-e']);
  expect(after.players[0].active!.stack[0].card).toBe('dummy');
  expect(after.players[0].bench).toHaveLength(0);
});

it('return_self: with nothing on the bench the duel ends', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'skitter' } }, { active: { card: 'dummy' } }));
  expect(after.phase).toBe('over');
  expect(after.winner).toBe(1);
});
