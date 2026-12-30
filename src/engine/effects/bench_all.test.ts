import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon, texts } from '../testkit.ts';

const shower = mon('shower', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'bench_all', amount: 30 }] }] });
const ctx = ctxOf([shower]);

it('bench_all: hits every creature on the opposing bench', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'shower' } }, { active: { card: 'dummy' }, bench: [{ card: 'dummy' }, { card: 'dummy' }] }));
  expect(after.players[1].bench.map((c) => c.damage)).toEqual([30, 30]);
});

it('bench_all: an empty bench is a log line', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'shower' } }, { active: { card: 'dummy' } }));
  expect(texts(after)).toContain('The opposing bench is empty.');
});
