import { expect, it } from 'vitest';
import { act, attacker, board, cards, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([attacker('hop', 30, { op: 'switchSelf' }), trainer('rope', 'item', { op: 'switchSelf' })]);
it('switchSelf: swaps the active, after damage when it is part of an attack', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'hop', statuses: ['poisoned'] }, bench: [{ card: 'dummy' }, { card: 'hop' }] }));
  expect(s.prompt?.kind).toBe('promote');
  const done = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[0]] });
  expect(done.players[1].active!.damage).toBe(30);
  expect(cards(done.players[0].active!.stack)).toEqual(['dummy']);
  expect(done.players[0].bench.at(-1)).toMatchObject({ statuses: [] });
  const t = play(ctx, board(ctx, { bench: [{ card: 'hop' }], hand: ['rope'] }), 'rope');
  expect(cards(t.players[0].active!.stack)).toEqual(['hop']);
  expect(texts(play(ctx, board(ctx, { hand: ['rope'] }), 'rope'))).toContain('no one on the bench');
});
