import { expect, it } from 'vitest';
import { act, board, ctxOf, play, trainer } from '../testkit.ts';

const ctx = ctxOf([
  trainer('gas', 'item', { op: 'inflictStatus', status: 'poisoned' }), trainer('doze', 'item', { op: 'inflictStatus', status: 'asleep' }),
  trainer('spin', 'item', { op: 'inflictStatus', status: 'confused' }), trainer('oops', 'item', { op: 'inflictStatus', status: 'burned', target: 'self' }),
]);
it('inflictStatus: sleep, paralysis and confusion replace each other; poison and burn stack', () => {
  let s = board(ctx, { hand: ['gas', 'doze', 'spin', 'oops'] });
  for (const c of ['gas', 'doze', 'spin', 'oops']) s = play(ctx, s, c);
  expect(s.players[1].active!.statuses).toEqual(['poisoned', 'confused']);
  expect(s.players[0].active!.statuses).toEqual(['burned']);
  expect(act(ctx, s, { type: 'endTurn' }).players[1].active!.damage).toBe(10);
});
