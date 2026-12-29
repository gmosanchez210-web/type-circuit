import { expect, it } from 'vitest';
import { applyAction } from '../game.ts';
import { attacker, board, cards, ctxOf, hit, play, trainer, uidIn } from '../testkit.ts';
import { maxHp } from '../queries.ts';

const ctx = ctxOf([attacker('ko', 120), trainer('vest', 'tool', { op: 'tool', modifiers: [{ stat: 'maxHp', amount: 20 }] })]);
it('tool: one per creature, follows it to the discard pile', () => {
  let s = board(ctx, { hand: ['vest', 'vest'] }, { active: { card: 'ko' } });
  const target = s.players[0].active!.uid;
  s = play(ctx, s, 'vest', target);
  expect(maxHp(ctx, s, s.players[0].active!, 0)).toBe(120);
  expect(applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'vest'), target })).toMatchObject({ ok: false, message: 'It already holds a tool.' });
  const foe = board(ctx, { active: { card: 'ko' } }, { active: { card: 'dummy', tool: 'vest' }, bench: [{ card: 'dummy' }] });
  expect(cards(hit(ctx, foe).players[1].discard)).toEqual(['dummy', 'vest']);
});
