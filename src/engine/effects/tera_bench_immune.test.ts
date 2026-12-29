import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, mon, play, trainer } from '../testkit.ts';

const ctx = ctxOf([attacker('archer', 10, { op: 'benchSnipe', amount: 30 }), mon('facet', { effects: [{ op: 'tera_bench_immune' }] }), trainer('zap', 'item', { op: 'damage', amount: 20 })]);
it('tera_bench_immune: attacks do nothing to it on the bench, but it is hit normally when active', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'archer' } }, { bench: [{ card: 'facet' }, { card: 'dummy' }] }));
  const [facet, other] = s.prompt!.options;
  expect(act(ctx, s, { type: 'choose', picks: [facet] }).players[1].bench[0].damage).toBe(0);
  expect(act(ctx, s, { type: 'choose', picks: [other] }).players[1].bench[1].damage).toBe(30);
  expect(hit(ctx, board(ctx, { active: { card: 'archer' } }, { active: { card: 'facet' } })).players[1].active!.damage).toBe(10);
  expect(play(ctx, board(ctx, { hand: ['zap'] }, { active: { card: 'facet' } }), 'zap').players[1].active!.damage).toBe(20);
});
