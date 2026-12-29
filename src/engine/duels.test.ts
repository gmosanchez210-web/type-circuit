/** Scripted full duels played to a winner, plus replay and AI checks. */
import { describe, expect, it } from 'vitest';
import { decide, evaluate, scaledDifficulty, type Difficulty } from './ai.ts';
import { applyAction, createGame, expandDeck, legalActions } from './game.ts';
import { hashState } from './hash.ts';
import { newReplay, runReplay, type Replay } from './replay.ts';
import { attacker, board, ctxOf, mon, trainer } from './testkit.ts';
import type { Action, GameState } from './types.ts';

const ctx = ctxOf([
  mon('grunt', { hp: 60, attacks: [{ name: 'jab', cost: ['red'], damage: 20, text: '', effects: [] }, { name: 'cross', cost: ['red', 'any'], damage: 40, text: 'x', effects: [{ op: 'coinFlip', heads: [{ op: 'damage', amount: 20 }] }] }] }),
  mon('chief', { stage: 'stage1', evolvesFrom: 'grunt', hp: 110, retreat: 2, attacks: [{ name: 'slam', cost: ['red', 'any'], damage: 60, text: 'x', effects: [{ op: 'discardEnergy', count: 1 }] }], abilities: [{ name: 'pack', text: 'x', effects: [{ op: 'oncePerTurnAbility', effects: [{ op: 'draw', count: 1 }] }] }] }),
  mon('sniper', { hp: 70, types: ['blue'], attacks: [{ name: 'shot', cost: ['any'], damage: 0, text: 'x', effects: [{ op: 'benchSnipe', amount: 20 }] }, { name: 'fuel', cost: ['any', 'any'], damage: 10, text: 'x', effects: [{ op: 'damagePerEnergy', amount: 10 }] }, { name: 'luck', cost: ['any'], damage: 0, text: 'x', effects: [{ op: 'flipUntilTails', perHeads: [{ op: 'damage', amount: 20 }] }] }] }),
  attacker('wall', 0),
  trainer('mentor', 'supporter', { op: 'draw', count: 3 }), trainer('salve', 'item', { op: 'heal', amount: 30, target: 'choose' }),
  trainer('seek', 'item', { op: 'searchDeck', count: 2 }), trainer('scoop', 'item', { op: 'attachFromDiscard', count: 1, target: 'active' }),
  trainer('clasp', 'tool', { op: 'tool', modifiers: [{ stat: 'damageDealt', amount: 10 }] }),
]);
const deck = (o: Record<string, number>) => expandDeck(Object.entries(o).map(([card, count]) => ({ card, count })));
const fighters = deck({ grunt: 16, chief: 8, sniper: 6, mentor: 4, salve: 3, seek: 2, scoop: 1, clasp: 2, 'red-e': 14, 'blue-e': 4 });
const walls = deck({ wall: 30, 'blue-e': 30 });
const lone = deck({ dummy: 1, 'red-e': 59 });

type Script = (s: GameState) => Action;
/** Fixed priorities: fill the bench, attach, hit with the first affordable attack, pass. */
const brawl: Script = (s) => {
  if (s.prompt) return { type: 'choose', picks: s.prompt.options.slice(0, s.prompt.max) };
  const legal = legalActions(ctx, s);
  for (const type of ['evolve', 'playBasic', 'attachEnergy', 'attack'] as const) {
    const found = legal.find((a) => a.type === type && (type !== 'attachEnergy' || (a as { target: number }).target === s.players[s.current].active!.uid));
    if (found) return found;
  }
  return { type: 'endTurn' };
};
const pass: Script = (s) => (s.prompt ? { type: 'choose', picks: s.prompt.options.slice(0, s.prompt.min) } : { type: 'endTurn' });

function duel(seed: number, a: string[], b: string[], scripts: [Script, Script]): { state: GameState; replay: Replay } {
  let state = createGame(ctx, seed, a, b);
  const replay = newReplay(seed, a, b);
  for (let n = 0; state.phase !== 'over'; n++) {
    if (n > 3000) throw new Error('duel did not finish');
    const action = scripts[state.prompt?.player ?? state.current](state);
    const r = applyAction(ctx, state, action);
    if (!r.ok) throw new Error(r.message);
    replay.actions.push(action);
    state = r.state;
  }
  replay.hash = hashState(state);
  return { state, replay };
}
const total = (s: GameState) => s.players.map((p) =>
  p.deck.length + p.hand.length + p.discard.length + p.prizes.length
  + [p.active, ...p.bench].reduce((n, c) => n + (c ? c.stack.length + c.energy.length + (c.tool ? 1 : 0) : 0), 0)).reduce((x, y) => x + y) + (s.stadium ? 1 : 0);

describe('scripted full duels', () => {
  it('1: attackers against walls win on prizes', () => {
    const { state } = duel(11, fighters, walls, [brawl, brawl]);
    expect(state).toMatchObject({ winner: 0, winReason: 'prizes' });
    expect(state.players[0].prizes).toHaveLength(0);
    expect(total(state)).toBe(120);
  });
  it('2: a side with a single creature loses when it falls', () => {
    const { state } = duel(5, lone, fighters, [pass, brawl]);
    expect(state).toMatchObject({ winner: 1, winReason: 'no-creatures' });
    expect(state.players[0].active).toBeNull();
  });
  it('3: two sides that only pass end in a deck-out', () => {
    const { state } = duel(2, walls, walls, [pass, pass]);
    expect(state.winReason).toBe('deck-out');
    expect(state.winner).toBe(state.current === 0 ? 1 : 0);
    expect(state.players[state.current].deck).toHaveLength(0);
  });
});

describe('replay', () => {
  const { replay, state } = duel(77, fighters, fighters, [brawl, brawl]);
  it('reproduces the identical final state and hash after a JSON round trip', () => {
    const r = runReplay(ctx, JSON.parse(JSON.stringify(replay)));
    expect(r.matches).toBe(true);
    expect(r.state).toEqual(state);
  });
  it('notices tampering, other seeds, illegal actions and old schemas', () => {
    expect(runReplay(ctx, { ...replay, hash: 'nope' }).matches).toBe(false);
    expect(runReplay(ctx, { ...replay, hash: undefined }).matches).toBeNull();
    expect(createGame(ctx, 78, fighters, fighters)).not.toEqual(createGame(ctx, 77, fighters, fighters));
    expect(() => runReplay(ctx, { ...replay, actions: [{ type: 'attack', index: 0 }] })).toThrow('Action 0 (attack) was rejected');
    expect(() => runReplay(ctx, { ...replay, schemaVersion: 0 })).toThrow('Replay schema 0');
  });
});

describe('leader AI', () => {
  const ai = (d: Difficulty): Script => (s) => decide(ctx, s, d);
  it('finishes duels at every difficulty and repeats itself for the same seed', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const one = duel(31, fighters, fighters, [ai(d), ai(d)]);
      expect(one.state.winner).not.toBeNull();
      expect(total(one.state)).toBe(120);
      expect(duel(31, fighters, fighters, [ai(d), ai(d)]).replay.hash).toBe(one.replay.hash);
    }
  });
  it('hard beats easy most of the time', () => {
    let wins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const hardSide = (seed % 2) as 0 | 1;
      const scripts: [Script, Script] = hardSide === 0 ? [ai('hard'), ai('easy')] : [ai('easy'), ai('hard')];
      if (duel(seed, fighters, fighters, scripts).state.winner === hardSide) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(9);
  }, 60_000);
  it('takes a winning knock out', () => {
    const s = board(ctx, { active: { card: 'chief', energy: ['red-e', 'red-e'] }, prizes: 1 }, { active: { card: 'grunt', damage: 10 }, bench: [{ card: 'grunt' }] });
    let now = s;
    while (now.phase !== 'over') { const r = applyAction(ctx, now, decide(ctx, now, 'hard')); now = r.state; if (now.turn > 5) break; }
    expect(now.winner).toBe(0);
  });
  it('never drops below the difficulty set for how many seals you hold', () => {
    const steps = [{ seals: 0, min: 'easy' as const }, { seals: 3, min: 'normal' as const }, { seals: 6, min: 'hard' as const }];
    expect([0, 3, 8].map((n) => scaledDifficulty('easy', n, steps))).toEqual(['easy', 'normal', 'hard']);
    expect(scaledDifficulty('hard', 0, steps)).toBe('hard');
    expect(scaledDifficulty('normal', 0, [{ seals: 2, min: 'hard' }])).toBe('normal');
  });
  it('judges finished duels', () => {
    const s = board(ctx);
    const over = (winner: GameState['winner']) => evaluate(ctx, { ...s, phase: 'over', winner }, 0);
    expect(over(0)).toBeGreaterThan(over('draw'));
    expect(over('draw')).toBeGreaterThan(over(1));
    expect(evaluate(ctx, { ...s, players: [{ ...s.players[0], active: null }, s.players[1]] }, 0)).toBeLessThan(0);
  });
});
