import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('archer', 0, { op: 'benchSnipe', amount: 30 })]);
it('benchSnipe: hits a chosen benched creature, ignoring weakness, and can knock out', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'archer' } }, { bench: [{ card: 'dummy' }, { card: 'dummy', damage: 80 }] }));
  const done = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[1]] });
  expect(done.players[1].bench).toHaveLength(1);
  expect(done.players[0].prizes).toHaveLength(5);
  expect(done.players[1].active!.damage).toBe(0);
  expect(texts(hit(ctx, board(ctx, { active: { card: 'archer' } })))).toContain('bench is empty');
});
