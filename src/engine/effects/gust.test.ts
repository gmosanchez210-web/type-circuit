import { expect, it } from 'vitest';
import { act, attacker, board, cards, ctxOf, hit, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([attacker('blow', 30, { op: 'gust', chooser: 'opponent' }), trainer('hook', 'item', { op: 'gust', chooser: 'you' }), attacker('ten', 10)]);
const foe = { bench: [{ card: 'ten' }, { card: 'dummy' }] };
it('gust: the attacker hits first, then the opponent picks; a trainer lets you pick', () => {
  const s = hit(ctx, board(ctx, { active: { card: 'blow' } }, foe));
  expect(s.prompt).toMatchObject({ kind: 'promote', player: 1 });
  const done = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[0]] });
  expect(cards(done.players[1].active!.stack)).toEqual(['ten']);
  expect(done.players[1].bench.map((c) => c.damage)).toEqual([0, 30]);
  const t = play(ctx, board(ctx, { hand: ['hook'] }, foe), 'hook');
  expect(t.prompt).toMatchObject({ kind: 'gust', player: 0 });
  expect(cards(act(ctx, t, { type: 'choose', picks: [t.prompt!.options[0]] }).players[1].active!.stack)).toEqual(['ten']);
  expect(texts(play(ctx, board(ctx, { hand: ['hook'] }), 'hook'))).toContain('bench is empty');
});
