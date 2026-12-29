import { expect, it } from 'vitest';
import { attacker, board, ctxOf, hit, mon } from '../testkit.ts';

const ctx = ctxOf([attacker('reaper', 200, { op: 'prize_take_extra' }), mon('grown', { stage: 'stage1', evolvesFrom: 'dummy' })]);
it('prize_take_extra: one more prize for knocking out an evolved creature, none extra otherwise', () => {
  const run = (evolved: boolean) => {
    const s = board(ctx, { active: { card: 'reaper' } }, { active: { card: 'dummy' }, bench: [{ card: 'dummy' }] });
    if (evolved) s.players[1].active!.stack.push({ uid: 5000, card: 'grown' });
    return hit(ctx, s).players[0].prizes.length;
  };
  expect([run(false), run(true)]).toEqual([5, 4]);
});
