import { expect, it } from 'vitest';
import { act, attacker, board, cards, ctxOf, hit, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('ferry', 10, { op: 'energy_move', count: 1 })]);

it('energy_move: one Energy leaves the attacker and lands on the benched ally', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'ferry', energy: ['red-e', 'blue-e'] }, bench: [{ card: 'dummy' }] }));
  expect(cards(after.players[0].active!.energy)).toEqual(['red-e']);
  expect(cards(after.players[0].bench[0].energy)).toEqual(['blue-e']);
  expect(texts(after)).toContain('ferry moves 1 Energy to dummy.');
});

it('energy_move: asks which benched creature when there is a choice', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'ferry', energy: ['red-e'] }, bench: [{ card: 'dummy' }, { card: 'dummy' }] }));
  expect(s.prompt!.kind).toBe('attach');
  const done = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[1]] });
  expect(cards(done.players[0].bench[1].energy)).toEqual(['red-e']);
});

it('energy_move: nothing to move is a log line', () => {
  expect(texts(hit(ctx, board(ctx, { active: { card: 'ferry' }, bench: [{ card: 'dummy' }] })))).toContain('No Energy to move.');
  expect(texts(hit(ctx, board(ctx, { active: { card: 'ferry', energy: ['red-e'] } }, { active: { card: 'dummy' }, bench: [] })))).toContain('No Energy to move.');
});
