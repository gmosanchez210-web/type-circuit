import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, seedFor, texts } from '../testkit.ts';

const ctx = ctxOf([attacker('wild', 60, { op: 'coinFlip', tails: [{ op: 'failAttack' }] }, { op: 'draw', count: 1 })]);
const run = (seed: number) => hit(ctx, board(ctx, { active: { card: 'wild' } }, {}, seed));
it('failAttack: cancels the damage and everything after it', () => {
  const tails = seedFor(run, (s) => texts(s).includes('tails'));
  expect([tails.players[1].active!.damage, tails.players[0].hand.length, tails.current]).toEqual([0, 0, 1]);
  const heads = seedFor(run, (s) => texts(s).includes('heads'));
  expect([heads.players[1].active!.damage, heads.players[0].hand.length]).toEqual([60, 1]);
});
