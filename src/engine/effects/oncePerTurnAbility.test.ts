import { expect, it } from 'vitest';
import { applyAction } from '../game.ts';
import { act, board, ctxOf, withAbility } from '../testkit.ts';

const ctx = ctxOf([withAbility('scout', { op: 'oncePerTurnAbility', effects: [{ op: 'draw', count: 1 }] })]);
it('oncePerTurnAbility: works once, then again on your next turn', () => {
  let s = board(ctx, { active: { card: 'scout' } });
  const use = { type: 'useAbility', target: s.players[0].active!.uid, index: 0 } as const;
  s = act(ctx, s, use);
  expect(s.players[0].hand).toHaveLength(1);
  expect(applyAction(ctx, s, use)).toMatchObject({ ok: false, message: 'Already used this turn.' });
  s = act(ctx, act(ctx, s, { type: 'endTurn' }), { type: 'endTurn' });
  expect(applyAction(ctx, s, use).ok).toBe(true);
});
