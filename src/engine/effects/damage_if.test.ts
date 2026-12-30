import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon } from '../testkit.ts';

const poker = (id: string, when: string, amount = 30) =>
  mon(id, { attacks: [{ name: 'hit', cost: [], damage: 20, text: '', effects: [{ op: 'damage_if', amount, when }] }] });
const ctx = ctxOf([
  poker('poker', 'defenderHurt'),
  poker('pokerstatus', 'defenderStatused'),
  poker('pokerhurt', 'selfHurt'),
  poker('pokergrand', 'defenderGrand'),
  poker('pokerbehind', 'behindPrizes'),
  mon('bigun', { hp: 200, prizeValue: 2 }),
]);

it('damage_if: only pays out when the defender is already hurt', () => {
  const clean = hit(ctx, board(ctx, { active: { card: 'poker' } }, { active: { card: 'dummy' } }));
  expect(clean.players[1].active!.damage).toBe(20);
  const hurt = hit(ctx, board(ctx, { active: { card: 'poker' } }, { active: { card: 'dummy', damage: 10 } }));
  expect(hurt.players[1].active!.damage).toBe(60);
});

it('damage_if: reads statuses, self damage, big prizes and the prize race', () => {
  const slept = hit(ctx, board(ctx, { active: { card: 'pokerstatus' } }, { active: { card: 'dummy', statuses: ['asleep'] } }));
  expect(slept.players[1].active!.damage).toBe(50);
  const sore = hit(ctx, board(ctx, { active: { card: 'pokerhurt', damage: 10 } }, { active: { card: 'dummy' } }));
  expect(sore.players[1].active!.damage).toBe(50);
  const grand = hit(ctx, board(ctx, { active: { card: 'pokergrand' } }, { active: { card: 'bigun' } }));
  expect(grand.players[1].active!.damage).toBe(50);
  const behind = hit(ctx, board(ctx, { active: { card: 'pokerbehind' }, prizes: 5 }, { active: { card: 'dummy' }, prizes: 3 }));
  expect(behind.players[1].active!.damage).toBe(50);
});
