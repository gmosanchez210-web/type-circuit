import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { registry } from './effects/index.ts';
import { applyAction, createGame, deckProblems } from './game.ts';
import { reviewCard } from './review.ts';
import { attacker, board, ctxOf, mon, trainer, uidIn, withAbility } from './testkit.ts';

const ctx = ctxOf([
  trainer('mystery', 'item', { op: 'summonMoon' }), trainer('typed', 'item', { op: 'manual', text: 'Do a thing.', source: 'rules[0]' }),
  attacker('odd', 10, { op: 'summonMoon' }), mon('odd-evo', { stage: 'stage1', evolvesFrom: 'dummy', effects: [{ op: 'manual', text: 'x' }] }),
  { ...trainer('odd-e', null), kind: 'energy', types: [] },
]);

it('an unknown op blocks play, logs why, and leaves the board alone', () => {
  const s = board(ctx, { hand: ['mystery'] });
  const r = applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'mystery') });
  expect(r).toMatchObject({ ok: false, code: 'needs-review', message: 'mystery needs review' });
  expect(r.state.log.at(-1)).toMatchObject({ tone: 'review', text: expect.stringContaining('unknown op "summonMoon"') });
  expect({ ...r.state, log: [] }).toEqual({ ...s, log: [] });
});
it('blocks every kind of card, and attacks by creatures already in play', () => {
  const s = board(ctx, { active: { card: 'odd' }, hand: ['typed', 'odd', 'odd-evo', 'odd-e'], bench: [{ card: 'dummy' }] });
  const target = s.players[0].bench[0].uid;
  const codes = [
    applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'typed') }), applyAction(ctx, s, { type: 'playBasic', uid: uidIn(s, 0, 'odd') }),
    applyAction(ctx, s, { type: 'evolve', uid: uidIn(s, 0, 'odd-evo'), target }), applyAction(ctx, s, { type: 'attachEnergy', uid: uidIn(s, 0, 'odd-e'), target }),
    applyAction(ctx, s, { type: 'attack', index: 0 }),
  ].map((r) => !r.ok && r.code);
  expect(codes).toEqual(Array(5).fill('needs-review'));
});
it('never opens with a blocked basic, and flags it in deck checks', () => {
  expect(() => createGame(ctx, 1, Array(60).fill('odd'), Array(60).fill('dummy'))).toThrow('no playable basic');
  expect(deckProblems(ctx, ['odd']).join()).toContain('odd needs review');
});
it('finds problems anywhere in a card', () => {
  const nested = attacker('n', 0, { op: 'coinFlip', heads: [{ op: 'flipUntilTails', perHeads: [{ op: 'nope' }] }] });
  const cases: [ReturnType<typeof mon>, string][] = [
    [nested, 'unknown op "nope"'], [attacker('p', 0, { op: 'draw', count: 'lots' }), 'bad params'],
    [attacker('w', 0, { op: 'stadium', modifiers: [] }), 'cannot be used in attack'], [withAbility('e'), 'text has no effect data'],
    [mon('t', { attacks: [{ name: 'a', cost: [], damage: 10, text: 'Something else happens.', effects: [] }] }), 'text has no effect data'],
    [trainer('none', 'item'), 'text has no effect data'], [trainer('kind', null, { op: 'draw', count: 1 }), 'trainer type missing'],
    [mon('hpless', { hp: null }), 'creature data incomplete'], [ctx.cards['odd-e'], 'energy type missing'],
    [attacker('proto', 0, { op: 'constructor' }), 'unknown op'],
  ];
  for (const [card, message] of cases) expect(reviewCard(card).join()).toContain(message);
  expect(reviewCard(attacker('fine', 10))).toEqual([]);
});
it('every registered op has its own test file', () => {
  const files = readdirSync(new URL('./effects', import.meta.url));
  for (const op of Object.keys(registry)) expect(files).toContain(`${op}.test.ts`);
  expect(Object.keys(registry)).toHaveLength(35);
});
it('the queue refuses to skip an op that dodged review', () => {
  const s = board(ctx);
  s.queue = [{ t: 'fx', effect: { op: 'summonMoon' }, src: { player: 0, uid: null, card: 'dummy', kind: 'trainer' } }];
  expect(() => applyAction(ctx, s, { type: 'endTurn' })).toThrow('Unreviewed op');
});
it('flag ops change nothing when resolved: their effect lives in grants, deck checks or turn flow', () => {
  for (const op of ['ace_spec', 'mega_end_turn', 'tera_bench_immune']) expect(registry[op].apply({} as never, {})).toBeUndefined();
});
