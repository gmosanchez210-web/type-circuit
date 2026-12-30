import { expect, it } from 'vitest';
import { applyAction } from '../game.ts';
import { act, board, ctxOf, hit, mon } from '../testkit.ts';

const twin = mon('twin', {
  attacks: [
    { name: 'jab', cost: [], damage: 10, text: '', effects: [] },
    { name: 'snare', cost: [], damage: 20, text: '', effects: [{ op: 'attack_lock', attack: 'jab' }] },
  ],
});
const mute = mon('mute', {
  attacks: [{ name: 'hush', cost: [], damage: 10, text: '', effects: [{ op: 'attack_lock' }] }],
});
const binder = mon('binder', {
  attacks: [{ name: 'grip', cost: [], damage: 10, text: '', effects: [{ op: 'attack_lock', target: 'defender' }] }],
});
const ctx = ctxOf([twin, mute, binder]);

it('attack_lock: one named attack is off on your next turn, then comes back', () => {
  // Using snare on turn 5 seals jab. The attack ends my turn, so one more endTurn brings it round to me.
  const after = hit(ctx, board(ctx, { active: { card: 'twin' } }, { active: { card: 'dummy' } }), 1);
  const mine = act(ctx, after, { type: 'endTurn' });
  expect(mine.current).toBe(0);
  expect(applyAction(ctx, mine, { type: 'attack', index: 0 })).toMatchObject({ ok: false, code: 'illegal' });
  expect(applyAction(ctx, mine, { type: 'attack', index: 1 }).ok).toBe(true);
  const later = act(ctx, act(ctx, mine, { type: 'endTurn' }), { type: 'endTurn' });
  expect(later.turn).toBe(mine.turn + 2);
  expect(applyAction(ctx, later, { type: 'attack', index: 0 }).ok).toBe(true);
});

it('attack_lock: without a name every attack is sealed for a turn', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'mute' } }, { active: { card: 'dummy' } }));
  const mine = act(ctx, after, { type: 'endTurn' });
  expect(applyAction(ctx, mine, { type: 'attack', index: 0 })).toMatchObject({ ok: false, code: 'illegal' });
  const later = act(ctx, act(ctx, mine, { type: 'endTurn' }), { type: 'endTurn' });
  expect(applyAction(ctx, later, { type: 'attack', index: 0 }).ok).toBe(true);
});

it('attack_lock: the defender cannot attack on its turn', () => {
  const foe = { active: { card: 'dummy', energy: ['red-e'] } };
  const after = hit(ctx, board(ctx, { active: { card: 'binder' } }, foe));
  expect(after.current).toBe(1);
  expect(applyAction(ctx, after, { type: 'attack', index: 0 })).toMatchObject({ ok: false, code: 'illegal' });
  let s = act(ctx, after, { type: 'endTurn' });
  s = act(ctx, s, { type: 'endTurn' });
  expect(s.current).toBe(1);
  expect(applyAction(ctx, s, { type: 'attack', index: 0 }).ok).toBe(true);
});
