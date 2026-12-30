/** Public entry points: start a duel, apply an action, list legal actions. */
import { SCHEMA_VERSION, CREATURE_KIND, type DeckEntry } from '../content/schema.ts';
import { registry } from './effects/index.ts';
import { newCreature, say, who } from './fx.ts';
import { attackLocked, canPay, cardOf, find, inPlay, isAce, isBasic, other, playable, retreatCost, retreatLocked } from './queries.ts';
import { flip, shuffle } from './rng.ts';
import { finish, run, settle, step, trigger } from './steps.ts';
import type { Action, CardInst, Creature, Ctx, Frame, GameState, PlayerId, PlayerState, Result } from './types.ts';

export const expandDeck = (cards: DeckEntry[]): string[] => cards.flatMap((e) => Array<string>(e.count).fill(e.card));

/** Names of the one-per-deck cards in a list, repeats included. */
const acesIn = (ctx: Ctx, deck: string[]) => deck.filter((id) => ctx.cards[id] && isAce(ctx.cards[id])).map((id) => ctx.cards[id].name);
const tooManyAces = (names: string[]) => `Only 1 one-per-deck card is allowed. This deck has ${names.length}: ${[...new Set(names)].join(', ')}.`;

/** Problems that make a deck unusable. Empty array = legal. */
export function deckProblems(ctx: Ctx, deck: string[]): string[] {
  const { deckSize, copies } = ctx.rules;
  const out: string[] = [];
  if (deck.length !== deckSize) out.push(`Deck has ${deck.length} cards, needs ${deckSize}.`);
  const names = new Map<string, number>();
  for (const id of deck) {
    const card = ctx.cards[id];
    if (!card) { out.push(`Unknown card: ${id}.`); continue; }
    if (!card.basicEnergy) names.set(card.name, (names.get(card.name) ?? 0) + 1);
  }
  for (const [name, n] of names) if (n > copies) out.push(`${n} copies of ${name}, limit is ${copies}.`);
  const aces = acesIn(ctx, deck);
  if (aces.length > 1) out.push(tooManyAces(aces));
  for (const id of new Set(deck)) if (ctx.cards[id] && !playable(ctx, id)) out.push(`${ctx.cards[id].name} needs review.`);
  if (!deck.some((id) => ctx.cards[id] && isBasic(ctx.cards[id]) && playable(ctx, id))) out.push('Deck has no playable basic creature.');
  return out;
}

const emptyPlayer = (): PlayerState => ({
  deck: [], hand: [], discard: [], prizes: [], active: null, bench: [],
  energyPlayed: false, supporterPlayed: false, retreated: false, mulligans: 0,
});

/** Cards needing review are allowed in: the engine blocks them when played. Size and a playable basic are required. */
export function createGame(ctx: Ctx, seed: number, deckA: string[], deckB: string[]): GameState {
  const s: GameState = {
    schemaVersion: SCHEMA_VERSION, seed, rng: seed >>> 0, turn: 0, first: 0, current: 0, phase: 'setup',
    players: [emptyPlayer(), emptyPlayer()], stadium: null, attack: null, queue: [], prompt: null,
    winner: null, winReason: null, log: [],
  };
  let uid = 1;
  for (const [p, deck] of [deckA, deckB].entries()) {
    if (deck.length !== ctx.rules.deckSize) throw new Error(`Deck ${p} has ${deck.length} cards, needs ${ctx.rules.deckSize}`);
    const unknown = deck.find((id) => !ctx.cards[id]);
    if (unknown) throw new Error(`Deck ${p} has unknown card ${unknown}`);
    const aces = acesIn(ctx, deck);
    if (aces.length > 1) throw new Error(`Deck ${p}: ${tooManyAces(aces)}`);
    const opener = (i: CardInst) => isBasic(ctx.cards[i.card]) && playable(ctx, i.card);
    const me = s.players[p];
    me.deck = deck.map((card) => ({ uid: uid++, card }));
    if (!me.deck.some(opener)) throw new Error(`Deck ${p} has no playable basic creature`);
    for (;;) {
      shuffle(s, me.deck);
      me.hand = me.deck.splice(0, ctx.rules.hand);
      if (me.hand.some(opener)) break;
      me.mulligans++;
      say(s, p as PlayerId, `${who(p as PlayerId)} had no basic creature and redrew.`);
      me.deck.push(...me.hand);
    }
  }
  // One extra card per mulligan the other side took beyond your own.
  for (const p of [0, 1] as const) {
    const bonus = Math.max(0, s.players[other(p)].mulligans - s.players[p].mulligans);
    s.players[p].hand.push(...s.players[p].deck.splice(0, bonus));
  }
  s.first = flip(s) ? 0 : 1;
  s.current = s.first;
  say(s, s.first, `${who(s.first)} will go first.`);
  s.queue = [
    step('setupActive', 0), step('setupBench', 0), step('setupActive', 1), step('setupBench', 1),
    step('prizes', 0), step('startTurn', s.first),
  ];
  run(ctx, s);
  return s;
}

const cloneCreature = (c: Creature): Creature => ({
  ...c, stack: [...c.stack], energy: [...c.energy], statuses: [...c.statuses],
  abilityUsed: { ...c.abilityUsed }, timed: [...c.timed],
});
export function cloneState(s: GameState): GameState {
  const player = (p: PlayerState): PlayerState => ({
    ...p, deck: [...p.deck], hand: [...p.hand], discard: [...p.discard], prizes: [...p.prizes],
    active: p.active && cloneCreature(p.active), bench: p.bench.map(cloneCreature),
  });
  return {
    ...s, players: [player(s.players[0]), player(s.players[1])],
    attack: s.attack && { ...s.attack }, queue: [...s.queue], log: [...s.log],
  };
}

/** Whose decision the duel is waiting for. */
export const actor = (s: GameState): PlayerId => s.prompt?.player ?? s.current;

const REVIEW = 'needs review: ';

/** Returns why an action is not allowed, or null. The single source of truth for legality. */
export function whyNot(ctx: Ctx, s: GameState, a: Action): string | null {
  if (s.phase === 'over') return 'The duel is over.';
  if (a.type === 'concede') return null;
  if (a.type === 'choose') {
    const q = s.prompt;
    if (!q) return 'There is nothing to choose.';
    if (new Set(a.picks).size !== a.picks.length || a.picks.some((x) => !q.options.includes(x))) return 'That is not an option.';
    if (a.picks.length < q.min || a.picks.length > q.max) return `Choose ${q.min === q.max ? q.min : `${q.min} to ${q.max}`}.`;
    return null;
  }
  if (s.prompt) return 'Finish the current choice first.';

  const p = s.current;
  const me = s.players[p];
  const active = me.active!;
  const stuck = active.statuses.find((x) => x === 'asleep' || x === 'paralyzed');
  const mine = (uid: number | undefined) => inPlay(s, p).find((c) => c.uid === uid);
  const reviewed = (id: string) => (playable(ctx, id) ? null : `${REVIEW}${ctx.cards[id].name}`);

  switch (a.type) {
    case 'playBasic': case 'evolve': case 'attachEnergy': case 'playTrainer': {
      const inst = me.hand.find((i) => i.uid === a.uid);
      if (!inst) return 'That card is not in your hand.';
      const card = ctx.cards[inst.card];
      const target = mine(a.type === 'playBasic' ? undefined : a.target);
      if (a.type === 'playBasic') {
        if (card.kind !== CREATURE_KIND) return 'That is not a creature.';
        if (reviewed(card.id)) return reviewed(card.id);
        if (card.stage !== 'basic') return 'Only basic creatures can go to the bench.';
        return me.bench.length >= ctx.rules.bench ? 'Your bench is full.' : null;
      }
      if (a.type === 'evolve') {
        if (card.kind !== CREATURE_KIND || card.stage === 'basic') return 'That is not an evolution.';
        if (reviewed(card.id)) return reviewed(card.id);
        if (!target) return 'Choose a creature to evolve.';
        if (cardOf(ctx, target).name !== card.evolvesFrom) return `${card.name} evolves from ${card.evolvesFrom}.`;
        if (s.turn <= 2) return "You can't evolve on your first turn.";
        if (target.playedTurn === s.turn) return "It can't evolve the turn it was played.";
        return target.evolvedTurn === s.turn ? 'It already evolved this turn.' : null;
      }
      if (a.type === 'attachEnergy') {
        if (card.kind !== 'energy') return 'That is not Energy.';
        if (reviewed(card.id)) return reviewed(card.id);
        if (me.energyPlayed) return 'You already attached Energy this turn.';
        return target ? null : 'Choose a creature to attach it to.';
      }
      if (card.kind !== 'trainer') return 'That is not a trainer card.';
      if (reviewed(card.id)) return reviewed(card.id);
      if (card.trainerType === 'supporter' && me.supporterPlayed) return 'You already played a supporter this turn.';
      if (card.trainerType === 'stadium' && s.stadium && ctx.cards[s.stadium.inst.card].name === card.name) return 'That stadium is already in play.';
      if (card.trainerType === 'tool') {
        if (!target) return 'Choose a creature to hold it.';
        if (target.tool) return 'It already holds a tool.';
      }
      for (const { op, ...params } of card.effects) {
        const def = registry[op];
        const why = def.canPlay?.(s, p, def.params.parse(params));
        if (why) return why;
      }
      return null;
    }
    case 'useAbility': {
      const c = mine(a.target);
      const ability = c && cardOf(ctx, c).abilities[a.index];
      if (!c || !ability?.effects.some((e) => e.op === 'oncePerTurnAbility')) return 'That ability is not one you activate.';
      return c.abilityUsed[a.index] === s.turn ? 'Already used this turn.' : null;
    }
    case 'retreat':
      if (me.retreated) return 'You already retreated this turn.';
      if (stuck) return `It is ${stuck}.`;
      if (retreatLocked(ctx, s, active, p)) return "It can't retreat this turn.";
      if (!me.bench.some((c) => c.uid === a.to)) return 'Choose a benched creature.';
      return active.energy.length < retreatCost(ctx, s, active, p) ? 'Not enough Energy to retreat.' : null;
    case 'attack': {
      const card = cardOf(ctx, active);
      const attack = card.attacks[a.index];
      if (!attack) return 'No such attack.';
      if (reviewed(card.id)) return reviewed(card.id);
      if (s.turn === 1 && !ctx.rules.firstTurnAttack) return "You can't attack on the first turn.";
      if (stuck) return `It is ${stuck}.`;
      if (attackLocked(ctx, s, active, p, attack.name)) return `${attack.name} can't be used this turn.`;
      return canPay(ctx, active, attack.cost) ? null : 'Not enough Energy.';
    }
    case 'endTurn':
      return null;
  }
}

function commit(ctx: Ctx, s: GameState, a: Action) {
  const p = s.current;
  const me = s.players[p];
  const take = (uid: number) => {
    const inst = me.hand.find((i) => i.uid === uid)!;
    me.hand = me.hand.filter((i) => i !== inst);
    return inst;
  };
  switch (a.type) {
    case 'concede':
      say(s, a.player, `${who(a.player)} conceded.`);
      return finish(s, other(a.player), 'concede');
    case 'choose': {
      s.queue.unshift({ ...s.prompt!.frame, choice: a.picks });
      s.prompt = null;
      return;
    }
    case 'playBasic': {
      const c = newCreature(take(a.uid), s.turn);
      me.bench.push(c);
      say(s, p, `${who(p)} benched ${cardOf(ctx, c).name}.`);
      s.queue.push(step('checkKO', p));
      return trigger(ctx, s, c, p, 'play');
    }
    case 'evolve': {
      const { c } = find(s, a.target)!;
      const from = cardOf(ctx, c).name;
      c.stack.push(take(a.uid));
      c.evolvedTurn = s.turn;
      c.abilityUsed = {};
      settle(c);
      say(s, p, `${from} evolved into ${cardOf(ctx, c).name}.`);
      s.queue.push(step('checkKO', p));
      if (cardOf(ctx, c).effects.some((e) => e.op === 'mega_end_turn' && e.when === 'evolve')) {
        say(s, p, `${cardOf(ctx, c).name} ends the turn as it evolves.`);
        s.queue.push(step('endTurn', p));
      }
      return trigger(ctx, s, c, p, 'evolve');
    }
    case 'attachEnergy': {
      const { c } = find(s, a.target)!;
      const inst = take(a.uid);
      c.energy.push(inst);
      me.energyPlayed = true;
      return say(s, p, `${who(p)} attached ${ctx.cards[inst.card].name} to ${cardOf(ctx, c).name}.`);
    }
    case 'playTrainer': {
      const inst = take(a.uid);
      const card = ctx.cards[inst.card];
      const stays = card.trainerType === 'stadium' || card.trainerType === 'tool';
      if (!stays) me.discard.push(inst);
      if (card.trainerType === 'supporter') me.supporterPlayed = true;
      say(s, p, `${who(p)} played ${card.name}.`);
      const uid = card.trainerType === 'tool' ? a.target! : null;
      s.queue.push(
        ...card.effects.map((effect): Frame => ({ t: 'fx', effect, src: { player: p, uid, card: card.id, kind: 'trainer', inst } })),
        step('checkKO', p),
      );
      return;
    }
    case 'useAbility': {
      const { c } = find(s, a.target)!;
      const card = cardOf(ctx, c);
      c.abilityUsed[a.index] = s.turn;
      s.queue.push(
        ...card.abilities[a.index].effects.map((effect): Frame => ({ t: 'fx', effect, src: { player: p, uid: c.uid, card: card.id, kind: 'ability' } })),
        step('checkKO', p),
      );
      return;
    }
    case 'retreat': {
      const c = me.active!;
      const count = retreatCost(ctx, s, c, p);
      me.retreated = true;
      say(s, p, `${cardOf(ctx, c).name} retreats.`);
      if (count) s.queue.push({ t: 'fx', effect: { op: 'discardEnergy', count }, src: { player: p, uid: c.uid, card: cardOf(ctx, c).id, kind: 'ability' } });
      s.queue.push(step('switch', p, a.to), step('checkKO', p));
      return;
    }
    case 'attack': {
      const c = me.active!;
      const card = cardOf(ctx, c);
      const attack = card.attacks[a.index];
      say(s, p, `${card.name} used ${attack.name}.`);
      if (c.statuses.includes('confused') && !flip(s)) {
        c.damage += ctx.rules.confusionDamage;
        say(s, p, `${card.name} is confused and hits itself for ${ctx.rules.confusionDamage}.`, 'hit');
      } else {
        s.attack = { uid: c.uid, damage: attack.damage };
        s.queue.push(
          ...attack.effects.map((effect): Frame => ({ t: 'fx', effect, src: { player: p, uid: c.uid, card: card.id, kind: 'attack' } })),
          step('dealAttack', p),
        );
      }
      s.queue.push(step('checkKO', p), step('endTurn', p));
      return;
    }
    case 'endTurn':
      s.queue.push(step('endTurn', p));
  }
}

export function applyAction(ctx: Ctx, state: GameState, action: Action): Result {
  const why = whyNot(ctx, state, action);
  if (why?.startsWith(REVIEW)) {
    const s = cloneState(state);
    const name = why.slice(REVIEW.length);
    const inst = 'uid' in action ? s.players[s.current].hand.find((i) => i.uid === action.uid) : undefined;
    const id = inst?.card ?? cardOf(ctx, s.players[s.current].active!).id;
    say(s, s.current, `Blocked: ${name} needs review (${ctx.review[id].join('; ')}).`, 'review');
    return { ok: false, code: 'needs-review', message: `${name} needs review`, state: s };
  }
  if (why) return { ok: false, code: 'illegal', message: why, state };
  const s = cloneState(state);
  commit(ctx, s, action);
  run(ctx, s);
  return { ok: true, state: s };
}

/** Every legal action for the current player, except answers to a prompt and conceding. */
export function legalActions(ctx: Ctx, s: GameState): Action[] {
  if (s.phase === 'over' || s.prompt) return [];
  const me = s.players[s.current];
  const mine = inPlay(s, s.current);
  const all: Action[] = [
    ...me.hand.flatMap(({ uid, card }): Action[] => {
      const c = ctx.cards[card];
      if (c.kind === CREATURE_KIND) return c.stage === 'basic' ? [{ type: 'playBasic', uid }] : mine.map((t) => ({ type: 'evolve', uid, target: t.uid }));
      if (c.kind === 'energy') return mine.map((t) => ({ type: 'attachEnergy', uid, target: t.uid }));
      return c.trainerType === 'tool' ? mine.map((t) => ({ type: 'playTrainer', uid, target: t.uid })) : [{ type: 'playTrainer', uid }];
    }),
    ...mine.flatMap((c) => cardOf(ctx, c).abilities.map((_, index): Action => ({ type: 'useAbility', target: c.uid, index }))),
    ...me.bench.map((c): Action => ({ type: 'retreat', to: c.uid })),
    ...cardOf(ctx, me.active!).attacks.map((_, index): Action => ({ type: 'attack', index })),
    { type: 'endTurn' },
  ];
  return all.filter((a) => whyNot(ctx, s, a) === null);
}
