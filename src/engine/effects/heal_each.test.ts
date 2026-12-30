import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon, texts } from '../testkit.ts';

const mender = mon('mender', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'heal_each', amount: 20 }] }] });
const ctx = ctxOf([mender]);

it('heal_each: heals every damaged creature you have, capped at its damage', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'mender', damage: 50 }, bench: [{ card: 'dummy', damage: 10 }, { card: 'dummy' }] }, { active: { card: 'dummy' } }));
  expect(after.players[0].active!.damage).toBe(30);
  expect(after.players[0].bench[0].damage).toBe(0);
  expect(after.players[0].bench[1].damage).toBe(0);
});

it('heal_each: says so when nobody is hurt', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'mender' } }, { active: { card: 'dummy' } }));
  expect(texts(after)).toContain('There is no damage to heal.');
});
