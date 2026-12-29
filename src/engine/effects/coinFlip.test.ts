import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, seedFor, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('coin', 10, { op: 'coinFlip', heads: [{ op: 'damage', amount: 20 }], tails: [{ op: 'draw', count: 1 }] })]);
const run = (seed: number) => hit(ctx, board(ctx, { active: { card: 'coin' } }, {}, seed));
it('coinFlip: runs the matching branch', () => {
  const heads = seedFor(run, (s) => texts(s).includes('heads'));
  const tails = seedFor(run, (s) => texts(s).includes('tails'));
  expect([heads.players[1].active!.damage, heads.players[0].hand.length]).toEqual([30, 0]);
  expect([tails.players[1].active!.damage, tails.players[0].hand.length]).toEqual([10, 1]);
});
