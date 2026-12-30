import type { Effect } from '../../content/schema.ts';
import { expect, it } from 'vitest';
import { board, ctxOf, hit, mon } from '../testkit.ts';

const shot = (id: string, type: string, effects: Effect[]) =>
  mon(id, { types: [type], hp: 120, attacks: [{ name: 'shot', cost: [], damage: 60, text: '', effects }] });
const ctx = ctxOf([
  shot('piercer', 'red', [{ op: 'pierce' }]),
  shot('plainred', 'red', []),
  shot('piercerblue', 'blue', [{ op: 'pierce' }]),
  shot('plainblue', 'blue', []),
  shot('effectspiercer', 'red', [{ op: 'pierce', scope: 'effects' }]),
  shot('resistpiercer', 'red', [{ op: 'pierce', scope: 'resist' }]),
  shot('wrpiercer', 'blue', [{ op: 'pierce', scope: 'wr' }]),
  mon('bluewall', { types: ['blue'], hp: 200, resistance: { type: 'red', amount: 30 } }),
  mon('redwall', { types: ['red'], hp: 200, weakness: { type: 'blue', multiplier: 2 } }),
]);

it('pierce: skips Resistance and the defender modifiers, keeps the attacker own boost', () => {
  const wall = { active: { card: 'bluewall', timed: [{ stat: 'damageTaken' as const, amount: -20 }] } };
  const normal = hit(ctx, board(ctx, { active: { card: 'plainred' } }, wall));
  expect(normal.players[1].active!.damage).toBe(10);
  const through = hit(ctx, board(ctx, { active: { card: 'piercer', timed: [{ stat: 'damageDealt' as const, amount: 10 }] } }, wall));
  expect(through.players[1].active!.damage).toBe(70);
});

it('pierce: skips Weakness as well', () => {
  const normal = hit(ctx, board(ctx, { active: { card: 'plainblue' } }, { active: { card: 'redwall' } }));
  expect(normal.players[1].active!.damage).toBe(120);
  const through = hit(ctx, board(ctx, { active: { card: 'piercerblue' } }, { active: { card: 'redwall' } }));
  expect(through.players[1].active!.damage).toBe(60);
});

it('pierce: scope effects skips defender modifiers but keeps Weakness and Resistance', () => {
  const wall = { active: { card: 'bluewall', timed: [{ stat: 'damageTaken' as const, amount: -20 }] } };
  expect(hit(ctx, board(ctx, { active: { card: 'plainred' } }, wall)).players[1].active!.damage).toBe(10);
  expect(hit(ctx, board(ctx, { active: { card: 'effectspiercer' } }, wall)).players[1].active!.damage).toBe(30);
});

it('pierce: scope resist only steps past Resistance, scope wr past Weakness and Resistance', () => {
  const wall = { active: { card: 'bluewall', timed: [{ stat: 'damageTaken' as const, amount: -20 }] } };
  expect(hit(ctx, board(ctx, { active: { card: 'resistpiercer' } }, wall)).players[1].active!.damage).toBe(40);
  const weak = { active: { card: 'redwall', timed: [{ stat: 'damageTaken' as const, amount: -20 }] } };
  expect(hit(ctx, board(ctx, { active: { card: 'wrpiercer' } }, weak)).players[1].active!.damage).toBe(40);
  expect(hit(ctx, board(ctx, { active: { card: 'piercerblue' } }, weak)).players[1].active!.damage).toBe(60);
});
