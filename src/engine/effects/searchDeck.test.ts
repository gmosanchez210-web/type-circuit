import { expect, it } from 'vitest';
import { CREATURE_KIND } from '../../content/schema.ts';
import { act, board, cards, ctxOf, mon, play, texts, trainer } from '../testkit.ts';

const ctx = ctxOf([
  mon('odd', { effects: [{ op: 'manual', text: '?' }] }),
  trainer('map', 'item', { op: 'searchDeck', count: 2, filter: { kind: 'energy', type: 'red', basicEnergy: true } }),
  trainer('call', 'item', { op: 'searchDeck', count: 1, to: 'bench', filter: { kind: CREATURE_KIND, stage: 'basic' } }),
  trainer('gear', 'item', { op: 'searchDeck', count: 1, filter: { trainerType: 'tool' } }),
]);
it('searchDeck: filters, moves picks, and shuffles', () => {
  const s = play(ctx, board(ctx, { hand: ['map'], deck: ['red-e', 'blue-e', 'red-e', 'dummy'] }), 'map');
  expect(s.prompt).toMatchObject({ kind: 'search', min: 0, max: 2 });
  expect(s.prompt!.options).toHaveLength(2);
  const done = act(ctx, s, { type: 'choose', picks: s.prompt!.options });
  expect(cards(done.players[0].hand)).toEqual(['red-e', 'red-e']);
  expect(cards(done.players[0].deck).sort()).toEqual(['blue-e', 'dummy']);
});
it('searchDeck: benches only playable basics, and only if there is room', () => {
  const s = play(ctx, board(ctx, { hand: ['call'], deck: ['odd', 'dummy'] }), 'call');
  expect(s.prompt!.options).toHaveLength(1);
  expect(act(ctx, s, { type: 'choose', picks: s.prompt!.options }).players[0].bench).toHaveLength(1);
  const full = play(ctx, board(ctx, { hand: ['call'], bench: Array(5).fill({ card: 'dummy' }) }), 'call');
  expect(texts(full)).toContain('found nothing');
  expect(texts(play(ctx, board(ctx, { hand: ['gear'] }), 'gear'))).toContain('found nothing');
});
