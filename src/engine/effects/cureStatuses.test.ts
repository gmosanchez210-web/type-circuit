import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([trainer('tonic', 'item', { op: 'cureStatuses' }), attacker('shake', 10, { op: 'cureStatuses', target: 'self' })]);
it('cureStatuses: clears every condition', () => {
  const s = play(ctx, board(ctx, { active: { card: 'dummy', statuses: ['poisoned', 'burned', 'asleep'] }, hand: ['tonic'] }), 'tonic');
  expect(s.players[0].active!.statuses).toEqual([]);
  expect(hit(ctx, board(ctx, { active: { card: 'shake', statuses: ['poisoned'] } })).players[0].active!.damage).toBe(0);
  expect(texts(play(ctx, board(ctx, { hand: ['tonic'] }), 'tonic'))).toContain('no condition to cure');
});
