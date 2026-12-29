import { expect, it } from 'vitest';
import { applyAction } from '../game.ts';
import { attacker, board, cards, ctxOf, hit, play, trainer, uidIn } from '../testkit.ts';

const ctx = ctxOf([
  attacker('ten', 10), trainer('yard', 'stadium', { op: 'stadium', type: 'red', modifiers: [{ stat: 'damageDealt', amount: 10 }] }),
  trainer('pool', 'stadium', { op: 'stadium', type: 'blue', modifiers: [{ stat: 'damageDealt', amount: 50 }] }),
]);
it('stadium: one in play, affects matching creatures, replaced by a different one', () => {
  let s = play(ctx, board(ctx, { active: { card: 'ten' }, hand: ['yard', 'yard', 'pool'] }), 'yard');
  expect(hit(ctx, s).players[1].active!.damage).toBe(20);
  expect(applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'yard') })).toMatchObject({ ok: false, code: 'illegal' });
  s = play(ctx, s, 'pool');
  expect(s.stadium!.inst.card).toBe('pool');
  expect(cards(s.players[0].discard)).toEqual(['yard']);
  expect(hit(ctx, s).players[1].active!.damage).toBe(10);
});
