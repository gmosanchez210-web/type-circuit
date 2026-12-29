/** Fixture cards and board builders for engine tests. Independent of content/. */
import { CREATURE_KIND, SCHEMA_VERSION, type Card, type Effect, type Rules, type TypeChart } from '../content/schema.ts';
import { newCreature } from './fx.ts';
import { applyAction, createGame } from './game.ts';
import { createCtx } from './review.ts';
import type { Action, CardInst, Creature, Ctx, GameState, Modifier, PlayerId } from './types.ts';

export const types: TypeChart = {
  types: ['red', 'blue'].map((id) => ({ id, name: id, color: '#000000', dark: '#000000', glyph: Array<string>(5).fill('.....') }))
    .concat([{ id: 'any', name: 'any', color: '#000000', dark: '#000000', glyph: Array<string>(5).fill('.....'), wildcard: true } as never]),
  chart: [
    { type: 'red', weakness: { type: 'blue', multiplier: 2 }, resistance: null },
    { type: 'blue', weakness: null, resistance: { type: 'red', amount: 30 } },
  ],
};
export const rules: Rules = {
  deckSize: 60, prizes: 6, bench: 5, hand: 7, copies: 4, firstTurnAttack: true,
  confusionDamage: 30, poisonDamage: 10, burnDamage: 20,
};

const blank = (id: string): Card => ({
  schemaVersion: SCHEMA_VERSION, id, name: id, kind: 'trainer', stage: null, evolvesFrom: null, hp: null, types: [],
  attacks: [], abilities: [], retreat: 0, prizeValue: 1, rules: [], trainerType: null, effects: [],
  rarity: null, setId: 'test', number: '0', artKey: `art:card:${id}`,
});
export const mon = (id: string, o: Partial<Card> = {}): Card => ({
  ...blank(id), kind: CREATURE_KIND, stage: 'basic', hp: 100, types: ['red'], weakness: null, resistance: null, retreat: 1,
  attacks: [{ name: 'hit', cost: ['red'], damage: 20, text: '', effects: [] }], ...o,
});
export const attacker = (id: string, damage: number, ...effects: Effect[]) =>
  mon(id, { attacks: [{ name: 'hit', cost: [], damage, text: effects.length ? 'x' : '', effects }] });
export const withAbility = (id: string, ...effects: Effect[]) => mon(id, { abilities: [{ name: 'gift', text: 'x', effects }] });
export const trainer = (id: string, trainerType: Card['trainerType'], ...effects: Effect[]): Card => ({ ...blank(id), trainerType, effects });
export const energy = (id: string, type: string): Card => ({ ...blank(id), kind: 'energy', types: [type], basicEnergy: true });

export const red = energy('red-e', 'red');
export const blue = energy('blue-e', 'blue');
export const dummy = mon('dummy');
export const base = [red, blue, dummy];

export const ctxOf = (cards: Card[], r: Partial<Rules> = {}): Ctx => createCtx([...base, ...cards], types, { ...rules, ...r });

interface Spot { card: string; energy?: string[]; damage?: number; tool?: string; timed?: Modifier[]; statuses?: Creature['statuses'] }
interface Side { active?: Spot; bench?: Spot[]; hand?: string[]; deck?: string[]; discard?: string[]; prizes?: number }

/** A mid-duel board on turn 5 (player 0 to act), with exactly the cards given. */
export function board(ctx: Ctx, a: Side = {}, b: Side = {}, seed = 1): GameState {
  const s = createGame(ctx, seed, Array<string>(60).fill('dummy'), Array<string>(60).fill('dummy'));
  let uid = 1000;
  const inst = (card: string): CardInst => ({ uid: uid++, card });
  const spot = (x: Spot): Creature => ({
    ...newCreature(inst(x.card), 1), energy: (x.energy ?? []).map(inst), damage: x.damage ?? 0,
    tool: x.tool ? inst(x.tool) : null, statuses: x.statuses ?? [], timed: (x.timed ?? []).map((mod) => ({ mod, until: 99 })),
  });
  const sides = [a, b];
  Object.assign(s, { phase: 'main', turn: 5, current: 0, first: 0, queue: [], prompt: null, log: [] });
  sides.forEach((x, p) => Object.assign(s.players[p], {
    active: spot(x.active ?? { card: 'dummy' }), bench: (x.bench ?? []).map(spot), hand: (x.hand ?? []).map(inst),
    deck: (x.deck ?? Array<string>(10).fill('dummy')).map(inst), discard: (x.discard ?? []).map(inst),
    prizes: Array<string>(x.prizes ?? 6).fill('dummy').map(inst), mulligans: 0,
  }));
  return s;
}

/** Applies an action that must be legal. */
export function act(ctx: Ctx, s: GameState, a: Action): GameState {
  const r = applyAction(ctx, s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.message}`);
  return r.state;
}
export const hit = (ctx: Ctx, s: GameState, index = 0) => act(ctx, s, { type: 'attack', index });
export const uidIn = (s: GameState, p: PlayerId, card: string) => s.players[p].hand.find((i) => i.card === card)!.uid;
export const play = (ctx: Ctx, s: GameState, card: string, target?: number) =>
  act(ctx, s, { type: 'playTrainer', uid: uidIn(s, 0, card), ...(target ? { target } : {}) });

/** First seed whose next flips come out as asked, so coin tests read plainly. */
export function seedFor(make: (seed: number) => GameState, wanted: (s: GameState) => boolean): GameState {
  for (let seed = 1; seed < 500; seed++) {
    const s = make(seed);
    if (wanted(s)) return s;
  }
  throw new Error('no seed found');
}
export const texts = (s: GameState) => s.log.map((l) => l.text).join('\n');
export const cards = (list: CardInst[]) => list.map((i) => i.card);
