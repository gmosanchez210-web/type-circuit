import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, mon, play, trainer, withAbility } from '../testkit.ts';

const ctx = ctxOf([
  attacker('ko', 200), attacker('bounty', 200, { op: 'prizeValue', delta: 1 }),
  mon('grand', { prizeValue: 3 }), withAbility('humble', { op: 'prizeValue', value: 0 }), trainer('mark', 'item', { op: 'prizeValue', value: 2 }),
]);
const prizes = (atk: string, def: string) =>
  hit(ctx, board(ctx, { active: { card: atk } }, { active: { card: def }, bench: [{ card: 'dummy' }] })).players[0].prizes.length;
it('prizeValue: overrides what a knock out is worth', () => {
  expect(prizes('ko', 'dummy')).toBe(5);
  expect(prizes('ko', 'grand')).toBe(3);
  expect(prizes('ko', 'humble')).toBe(6);
  expect(prizes('bounty', 'grand')).toBe(2);
  const s = play(ctx, board(ctx, { active: { card: 'ko' }, hand: ['mark'] }, { bench: [{ card: 'dummy' }] }), 'mark');
  expect(hit(ctx, s).players[0].prizes).toHaveLength(4);
});
