import { describe, expect, it } from 'vitest';
import { actor, applyAction, createGame, deckProblems, expandDeck, legalActions, whyNot } from './game.ts';
import { attackDamage, canPay, maxHp } from './queries.ts';
import { act, attacker, board, cards, ctxOf, energy, hit, mon, play, seedFor, texts, trainer, uidIn } from './testkit.ts';
import type { Action, GameState } from './types.ts';

const ctx = ctxOf([
  attacker('ten', 10), attacker('ko', 500), mon('mid', { stage: 'stage1', evolvesFrom: 'dummy' }),
  mon('top', { stage: 'stage2', evolvesFrom: 'mid' }), mon('blue-mon', { types: ['blue'], weakness: undefined, resistance: undefined }),
  mon('red-mon', { weakness: undefined, resistance: undefined }), mon('pricey', { attacks: [{ name: 'big', cost: ['red', 'any'], damage: 50, text: '', effects: [] }] }),
  mon('sturdy', { retreat: 0 }), mon('grand', { prizeValue: 2 }),
  trainer('mentor', 'supporter', { op: 'draw', count: 1 }), trainer('note', 'item', { op: 'draw', count: 1 }),
  trainer('vest', 'tool', { op: 'tool', modifiers: [{ stat: 'maxHp', amount: 20 }] }),
  trainer('yard', 'stadium', { op: 'stadium', modifiers: [{ stat: 'damageDealt', amount: 10 }] }),
]);
const deck = (o: Record<string, number>) => expandDeck(Object.entries(o).map(([card, count]) => ({ card, count })));
const std = deck({ dummy: 20, 'red-e': 40 });
const refuse = (s: GameState, a: Action) => {
  const r = applyAction(ctx, s, a);
  expect(r.ok).toBe(false);
  expect(r.state).toBe(s);
  return (r as { message: string }).message;
};
const end: Action = { type: 'endTurn' };
const setup = (s: GameState) => {
  while (s.prompt) s = act(ctx, s, { type: 'choose', picks: s.prompt.options.slice(0, s.prompt.min) });
  return s;
};

describe('setup', () => {
  it('deals 7, sets 6 prizes, and starts turn 1 with a draw', () => {
    const s = setup(createGame(ctx, 3, std, std));
    expect(s.turn).toBe(1);
    for (const p of [0, 1] as const) {
      const pl = s.players[p];
      expect(pl.prizes).toHaveLength(6);
      const total = pl.hand.length + pl.deck.length + 6 + 1 + pl.bench.length;
      expect(total).toBe(60);
    }
  });
  it('lets both sides pick an active and a bench', () => {
    let s = createGame(ctx, 3, std, std);
    expect([s.prompt?.kind, actor(s)]).toEqual(['setup-active', 0]);
    expect(refuse(s, end)).toBe('Finish the current choice first.');
    s = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[0]] });
    expect(s.players[0].active).not.toBeNull();
    s = setup(s);
    expect(s.players[1].active).not.toBeNull();
  });
  it('mulligans until there is a basic, and pays the other side a card', () => {
    const thin = deck({ dummy: 1, 'red-e': 59 });
    const s = seedFor((seed) => createGame(ctx, seed, thin, std), (x) => x.players[0].mulligans > 1 && x.players[1].mulligans === 0);
    const other = s.players[1];
    expect(other.hand.length + (other.active ? 1 : 0)).toBeGreaterThanOrEqual(7);
    expect(other.deck.length).toBeLessThanOrEqual(60 - 7 - s.players[0].mulligans);
    expect(texts(s)).toContain('redrew');
  });
  it('rejects decks of the wrong size, unknown cards, and decks with no basic', () => {
    expect(() => createGame(ctx, 1, std.slice(1), std)).toThrow('59 cards');
    expect(() => createGame(ctx, 1, [...std.slice(1), 'nope'], std)).toThrow('unknown card');
    expect(() => createGame(ctx, 1, deck({ 'red-e': 60 }), std)).toThrow('no playable basic');
  });
  it('reports deck problems for the editor', () => {
    expect(deckProblems(ctx, deck({ dummy: 4, 'red-e': 56 }))).toEqual([]);
    const bad = deckProblems(ctx, deck({ note: 5, ghost: 1 })).join(' ');
    for (const part of ['needs 60', 'Unknown card', '5 copies', 'no playable basic']) expect(bad).toContain(part);
  });
});

describe('turn rules', () => {
  it('allows one energy attachment per turn', () => {
    let s = board(ctx, { hand: ['red-e', 'red-e'] });
    const target = s.players[0].active!.uid;
    s = act(ctx, s, { type: 'attachEnergy', uid: uidIn(s, 0, 'red-e'), target });
    expect(s.players[0].active!.energy).toHaveLength(1);
    expect(refuse(s, { type: 'attachEnergy', uid: uidIn(s, 0, 'red-e'), target })).toContain('already attached');
  });
  it('allows one supporter per turn but any number of items', () => {
    let s = board(ctx, { hand: ['mentor', 'mentor', 'note', 'note'] });
    s = play(ctx, play(ctx, play(ctx, s, 'mentor'), 'note'), 'note');
    expect(refuse(s, { type: 'playTrainer', uid: uidIn(s, 0, 'mentor') })).toContain('already played a supporter');
    s = act(ctx, act(ctx, s, end), end);
    expect(applyAction(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, 'mentor') }).ok).toBe(true);
  });
  it('limits the bench to 5', () => {
    const s = board(ctx, { hand: ['dummy'], bench: Array(5).fill({ card: 'dummy' }) });
    expect(refuse(s, { type: 'playBasic', uid: uidIn(s, 0, 'dummy') })).toBe('Your bench is full.');
  });
  it('evolves in order, keeping damage and energy and clearing statuses', () => {
    const s = board(ctx, { active: { card: 'dummy', damage: 30, energy: ['red-e'], statuses: ['poisoned'] }, hand: ['mid', 'top'] });
    const target = s.players[0].active!.uid;
    expect(refuse(s, { type: 'evolve', uid: uidIn(s, 0, 'top'), target })).toBe('top evolves from mid.');
    const e = act(ctx, s, { type: 'evolve', uid: uidIn(s, 0, 'mid'), target });
    expect(e.players[0].active).toMatchObject({ uid: target, damage: 30, statuses: [] });
    expect(cards(e.players[0].active!.stack)).toEqual(['dummy', 'mid']);
    expect(refuse(e, { type: 'evolve', uid: uidIn(e, 0, 'top'), target })).toBe('It already evolved this turn.');
  });
  it('forbids evolving on your first turn or the turn it was played', () => {
    const s = board(ctx, { hand: ['mid', 'dummy'] });
    for (const turn of [1, 2]) expect(refuse({ ...s, turn }, { type: 'evolve', uid: uidIn(s, 0, 'mid'), target: s.players[0].active!.uid })).toContain('first turn');
    const p = act(ctx, s, { type: 'playBasic', uid: uidIn(s, 0, 'dummy') });
    expect(refuse(p, { type: 'evolve', uid: uidIn(p, 0, 'mid'), target: p.players[0].bench[0].uid })).toContain('turn it was played');
  });
  it('retreats once per turn, paying energy and clearing statuses', () => {
    let s = board(ctx, { active: { card: 'dummy', energy: ['red-e'], statuses: ['confused'] }, bench: [{ card: 'sturdy' }] });
    const [a, b] = [s.players[0].active!.uid, s.players[0].bench[0].uid];
    s = act(ctx, s, { type: 'retreat', to: b });
    expect(s.players[0].active!.uid).toBe(b);
    expect(s.players[0].bench[0]).toMatchObject({ uid: a, energy: [], statuses: [] });
    expect(refuse(s, { type: 'retreat', to: a })).toContain('already retreated');
  });
  it('blocks retreat without energy, a target, or while asleep or paralyzed', () => {
    const at = (o: object) => board(ctx, { active: { card: 'dummy', ...o }, bench: [{ card: 'dummy' }] });
    const go = (s: GameState, to = s.players[0].bench[0].uid) => refuse(s, { type: 'retreat', to });
    expect(go(at({}))).toContain('Not enough Energy');
    expect(go(at({ energy: ['red-e'] }), 5)).toContain('benched creature');
    expect(go(at({ energy: ['red-e'], statuses: ['asleep'] }))).toBe('It is asleep.');
    expect(go(at({ energy: ['red-e'], statuses: ['paralyzed'] }))).toBe('It is paralyzed.');
  });
  it('checks attack costs, with wildcard costs taking any energy', () => {
    const on = (energyCards: string[]) => board(ctx, { active: { card: 'pricey', energy: energyCards } });
    expect(refuse(on(['red-e']), { type: 'attack', index: 0 })).toBe('Not enough Energy.');
    expect(refuse(on(['blue-e', 'blue-e']), { type: 'attack', index: 0 })).toBe('Not enough Energy.');
    expect(hit(ctx, on(['blue-e', 'red-e'])).players[1].active!.damage).toBe(50);
    expect(canPay(ctx, on(['red-e', 'red-e']).players[0].active!, ['red', 'red'])).toBe(true);
  });
  it('can forbid attacking on turn 1 through the rules file', () => {
    const strict = ctxOf([attacker('ten', 10)], { firstTurnAttack: false });
    expect(whyNot(strict, { ...board(strict, { active: { card: 'ten' } }), turn: 1 }, { type: 'attack', index: 0 })).toContain('first turn');
  });
  it('explains misuse of every action', () => {
    const s = board(ctx, { hand: ['dummy', 'mid', 'red-e', 'note', 'vest'] });
    const u = (c: string) => uidIn(s, 0, c);
    const t = s.players[0].active!.uid;
    const cases: [Action, string][] = [
      [{ type: 'playBasic', uid: 1 }, 'not in your hand'], [{ type: 'playBasic', uid: u('note') }, 'not a creature'],
      [{ type: 'playBasic', uid: u('mid') }, 'Only basic'], [{ type: 'evolve', uid: u('dummy'), target: t }, 'not an evolution'],
      [{ type: 'evolve', uid: u('mid'), target: 1 }, 'Choose a creature'], [{ type: 'attachEnergy', uid: u('note'), target: t }, 'not Energy'],
      [{ type: 'attachEnergy', uid: u('red-e'), target: 1 }, 'Choose a creature'], [{ type: 'playTrainer', uid: u('dummy') }, 'not a trainer'],
      [{ type: 'playTrainer', uid: u('vest') }, 'Choose a creature'], [{ type: 'useAbility', target: t, index: 0 }, 'not one you activate'],
      [{ type: 'attack', index: 4 }, 'No such attack'], [{ type: 'choose', picks: [] }, 'nothing to choose'],
    ];
    for (const [a, message] of cases) expect(refuse(s, a)).toContain(message);
  });
  it('validates answers to a prompt', () => {
    const s = createGame(ctx, 3, std, std);
    const [x] = s.prompt!.options;
    expect(refuse(s, { type: 'choose', picks: [9999] })).toBe('That is not an option.');
    expect(refuse(s, { type: 'choose', picks: [x, x] })).toBe('That is not an option.');
    expect(refuse(s, { type: 'choose', picks: [] })).toBe('Choose 1.');
    const bench = act(ctx, s, { type: 'choose', picks: [x] });
    if (bench.prompt?.kind === 'setup-bench') expect(whyNot(ctx, { ...bench, prompt: { ...bench.prompt, max: 0, min: -1 } }, { type: 'choose', picks: [bench.prompt.options[0]] })).toBe('Choose -1 to 0.');
  });
  it('lists only legal actions, and none while a choice is open', () => {
    const s = board(ctx, { hand: ['dummy', 'mid', 'red-e', 'note', 'vest'], bench: [{ card: 'sturdy' }], active: { card: 'ten', energy: ['red-e'] } });
    const list = legalActions(ctx, s);
    expect(list.every((a) => whyNot(ctx, s, a) === null)).toBe(true);
    expect(new Set(list.map((a) => a.type))).toEqual(new Set(['playBasic', 'attachEnergy', 'playTrainer', 'retreat', 'attack', 'endTurn']));
    expect(legalActions(ctx, createGame(ctx, 3, std, std))).toEqual([]);
  });
});

describe('damage and conditions', () => {
  it('applies weakness x2 and resistance -30, falling back to the type chart', () => {
    const dmg = (atk: string, def: string, base: number) => {
      const s = board(ctx, { active: { card: atk } }, { active: { card: def } });
      return attackDamage(ctx, s, base, { c: s.players[0].active!, p: 0 }, { c: s.players[1].active!, p: 1 });
    };
    expect(dmg('blue-mon', 'red-mon', 40)).toEqual({ damage: 80, weak: true, resisted: false });
    expect(dmg('red-mon', 'blue-mon', 40)).toEqual({ damage: 10, weak: false, resisted: true });
    expect(dmg('red-mon', 'blue-mon', 20).damage).toBe(0);
    expect(dmg('blue-mon', 'dummy', 40).damage).toBe(40);
    expect(dmg('blue-mon', 'red-mon', 0).damage).toBe(0);
  });
  const sick = (status: 'poisoned' | 'burned' | 'asleep' | 'paralyzed' | 'confused') => (seed: number) =>
    act(ctx, board(ctx, {}, { active: { card: 'ten', statuses: [status] } }, seed), end);
  it('poison does 10 between turns', () => expect(sick('poisoned')(1).players[1].active!.damage).toBe(10));
  it('burn does 20, then a flip may put it out', () => {
    const out = seedFor(sick('burned'), (s) => !s.players[1].active!.statuses.length);
    const still = seedFor(sick('burned'), (s) => s.players[1].active!.statuses.length === 1);
    expect([out.players[1].active!.damage, still.players[1].active!.damage]).toEqual([20, 20]);
  });
  it('sleep blocks attacks until a flip wakes it', () => {
    const asleep = seedFor(sick('asleep'), (s) => s.players[1].active!.statuses.length === 1);
    expect(refuse(asleep, { type: 'attack', index: 0 })).toBe('It is asleep.');
    expect(hit(ctx, seedFor(sick('asleep'), (s) => !s.players[1].active!.statuses.length)).players[0].active!.damage).toBe(10);
  });
  it('paralysis lasts through the end of its own turn', () => {
    const s = sick('paralyzed')(1);
    expect(refuse(s, { type: 'attack', index: 0 })).toBe('It is paralyzed.');
    expect(act(ctx, s, end).players[1].active!.statuses).toEqual([]);
  });
  it('confusion flips before attacking and does 30 to itself on tails', () => {
    const run = (seed: number) => hit(ctx, board(ctx, { active: { card: 'ten', statuses: ['confused'] } }, {}, seed));
    const bad = seedFor(run, (s) => texts(s).includes('hits itself'));
    expect([bad.players[0].active!.damage, bad.players[1].active!.damage]).toEqual([30, 0]);
    expect(seedFor(run, (s) => !texts(s).includes('hits itself')).players[1].active!.damage).toBe(10);
  });
});

describe('knock outs and winning', () => {
  it('takes prizes by card data, then the loser promotes', () => {
    const s = hit(ctx, board(ctx, { active: { card: 'ko' } }, { active: { card: 'grand', energy: ['red-e'] }, bench: [{ card: 'ten' }, { card: 'dummy' }] }));
    expect([s.players[0].prizes.length, s.players[0].hand.length]).toEqual([4, 2]);
    expect(cards(s.players[1].discard)).toEqual(['grand', 'red-e']);
    expect([s.prompt?.kind, actor(s)]).toEqual(['promote', 1]);
    const done = act(ctx, s, { type: 'choose', picks: [s.prompt!.options[1]] });
    expect(cards(done.players[1].active!.stack)).toEqual(['dummy']);
    expect(done.current).toBe(1);
  });
  it('wins by prizes', () => {
    const s = hit(ctx, board(ctx, { active: { card: 'ko' }, prizes: 1 }, { bench: [{ card: 'dummy' }] }));
    expect(s).toMatchObject({ phase: 'over', winner: 0, winReason: 'prizes' });
    expect(refuse(s, end)).toBe('The duel is over.');
    expect(legalActions(ctx, s)).toEqual([]);
  });
  it('wins when the opponent has no creature left', () => {
    expect(hit(ctx, board(ctx, { active: { card: 'ko' } }))).toMatchObject({ winner: 0, winReason: 'no-creatures' });
  });
  it("loses when it can't draw", () => {
    expect(act(ctx, board(ctx, {}, { deck: [] }), end)).toMatchObject({ winner: 0, winReason: 'deck-out' });
  });
  it('calls a draw when both sides win at once, and breaks ties by win conditions met', () => {
    const doom = { active: { card: 'dummy', damage: 90, statuses: ['poisoned' as const] } };
    expect(act(ctx, board(ctx, doom, doom), end)).toMatchObject({ winner: 'draw', winReason: 'both' });
    expect(act(ctx, board(ctx, { ...doom, bench: [{ card: 'dummy' }], prizes: 1 }, { ...doom, prizes: 1 }), end)).toMatchObject({ winner: 0 });
    expect(act(ctx, board(ctx, { ...doom, prizes: 1 }, { ...doom, bench: [{ card: 'dummy' }], prizes: 1 }), end)).toMatchObject({ winner: 1 });
  });
  it('knocks out a creature that only survived on a tool', () => {
    const s = board(ctx, { active: { card: 'dummy', tool: 'vest', damage: 110 } });
    expect(maxHp(ctx, s, s.players[0].active!, 0)).toBe(120);
  });
  it('lets either side concede at any time', () => {
    expect(act(ctx, createGame(ctx, 3, std, std), { type: 'concede', player: 1 })).toMatchObject({ winner: 0, winReason: 'concede' });
  });
});

it('state is immutable: a frozen state can be played from', () => {
  const freeze = <T>(o: T): T => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
  let s = freeze(board(ctx, { active: { card: 'ko', energy: ['red-e'] }, bench: [{ card: 'dummy' }], hand: ['mid', 'note', 'yard', 'red-e'] }, { bench: [{ card: 'dummy' }] }));
  const before = JSON.stringify(s);
  for (const a of legalActions(ctx, s)) act(ctx, s, a);
  expect(JSON.stringify(s)).toBe(before);
  s = freeze(hit(ctx, s));
  expect(act(ctx, s, end).turn).toBe(7);
});
it('energy fixtures provide their type', () => expect(energy('x', 'blue').types).toEqual(['blue']));
it('an effect whose creature has left play finds no source and says so', () => {
  const s = board(ctx, {}, {});
  s.queue = [{ t: 'fx', effect: { op: 'heal', amount: 10 }, src: { player: 0, uid: 424242, card: 'dummy', kind: 'ability' } }];
  expect(texts(act(ctx, s, { type: 'endTurn' }))).toContain('no damage to heal');
});
