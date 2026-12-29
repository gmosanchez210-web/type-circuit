import { expect, it } from 'vitest';
import { act, attacker, board, ctxOf, hit, mon, uidIn } from '../testkit.ts';

const evo = (id: string, when?: string) => mon(id, { stage: 'stage1', evolvesFrom: 'dummy', effects: [{ op: 'mega_end_turn', ...(when ? { when } : {}) }], attacks: attacker('x', 10).attacks });
const ctx = ctxOf([evo('huge', 'evolve'), evo('plainly')]);
const evolve = (card: string) => { const s = board(ctx, { hand: [card] }); return act(ctx, s, { type: 'evolve', uid: uidIn(s, 0, card), target: s.players[0].active!.uid }); };
it('mega_end_turn: the turn ends after its attack, and with `evolve` also when it evolves', () => {
  expect(evolve('huge')).toMatchObject({ current: 1, turn: 6 });
  const s = evolve('plainly');
  expect(s.current).toBe(0);
  expect(hit(ctx, s).current).toBe(1);
});
