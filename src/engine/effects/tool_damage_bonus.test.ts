import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, mon, play, trainer } from '../testkit.ts';

const ctx = ctxOf([attacker('ten', 10), mon('grand', { prizeValue: 2 }), trainer('edge', 'tool', { op: 'tool_damage_bonus', amount: 20 }), trainer('sight', 'tool', { op: 'tool_damage_bonus', amount: 30, vs: 'grand' })]);
it('tool_damage_bonus: adds damage, optionally only against high-prize targets', () => {
  const run = (tool: string, foe: string) => hit(ctx, board(ctx, { active: { card: 'ten', tool } }, { active: { card: foe } })).players[1].active!.damage;
  expect([run('edge', 'dummy'), run('sight', 'dummy'), run('sight', 'grand')]).toEqual([30, 10, 40]);
  const s = board(ctx, { hand: ['edge'] });
  expect(play(ctx, s, 'edge', s.players[0].active!.uid).players[0].active!.tool!.card).toBe('edge');
});
