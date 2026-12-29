import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, withAbility } from '../testkit.ts';
import { applyAction } from '../game.ts';

const ctx = ctxOf([attacker('snare', 10, { op: 'retreatLock' }), withAbility('warden', { op: 'retreatLock' })]);
it('retreatLock: blocks retreat for one turn, or for as long as the ability is in play', () => {
  const foe = { active: { card: 'dummy', energy: ['red-e'] }, bench: [{ card: 'dummy' }] };
  let s = hit(ctx, board(ctx, { active: { card: 'snare' } }, foe));
  const retreat = { type: 'retreat', to: s.players[1].bench[0].uid } as const;
  expect(applyAction(ctx, s, retreat)).toMatchObject({ ok: false, code: 'illegal' });
  s = act(ctx, act(ctx, s, { type: 'endTurn' }), { type: 'endTurn' });
  expect(applyAction(ctx, s, retreat).ok).toBe(true);
  const w = act(ctx, board(ctx, { active: { card: 'warden' } }, foe), { type: 'endTurn' });
  expect(applyAction(ctx, w, { type: 'retreat', to: w.players[1].bench[0].uid }).ok).toBe(false);
});
