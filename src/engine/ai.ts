/**
 * Leader AI: scores every legal action by playing it out one step (1-ply) and judging the board.
 * Its randomness is forked from the duel's seeded RNG, so it never disturbs or predicts real rolls,
 * and hidden cards are reshuffled before looking ahead, so it cannot peek.
 */
import { CREATURE_KIND, type Attack } from '../content/schema.ts';
import { actor, applyAction, cloneState, legalActions } from './game.ts';
import { attackDamage, canPay, cardOf, find, inPlay, isWild, maxHp, other, prizeValue } from './queries.ts';
import { type HasRng, fork, next, shuffle } from './rng.ts';
import type { Action, Creature, Ctx, GameState, PlayerId } from './types.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';
/** Raises a deck's difficulty to the minimum for how many seals the player holds. Never lowers it. */
export function scaledDifficulty(own: Difficulty, seals: number, steps: { seals: number; min: Difficulty }[]): Difficulty {
  const order: Difficulty[] = ['easy', 'normal', 'hard'];
  const floor = steps.filter((x) => seals >= x.seals).at(-1)?.min ?? own;
  return order[Math.max(order.indexOf(own), order.indexOf(floor))];
}
interface Tuning { samples: number; noise: number; blunder: number; threat: number }
const TUNING: Record<Difficulty, Tuning> = {
  /** Heuristic with heavy noise, and sometimes picks at random. */
  easy: { samples: 1, noise: 24, blunder: 0.22, threat: 0 },
  normal: { samples: 1, noise: 14, blunder: 0.06, threat: 0.3 },
  /** Averages several futures and weighs what the rival could do back. */
  hard: { samples: 5, noise: 0, blunder: 0, threat: 0.8 },
};

/** Rough damage an attack promises, for planning. The lookahead uses the real thing. */
function promise(a: Attack, c: Creature): number {
  let n = a.damage;
  for (const e of a.effects) {
    if (e.op === 'damagePerEnergy') n += Number(e.amount) * Math.max(1, c.energy.length);
    else if (e.op === 'benchSnipe') n += Number(e.amount) * 0.6;
    else if (e.op === 'flipUntilTails') n += 30;
    else if (e.op === 'damagePerCounter') n += Number(e.amount) * (c.damage / 10);
    else if (e.op === 'damage_per_bench') n += Number(e.amount) * 3;
    else if (e.op === 'coin_multi') n += 30;
    else n += 8;
  }
  return n;
}

/** How close a creature is to its best attack, in damage. */
function readiness(ctx: Ctx, c: Creature): number {
  const have = c.energy.map((e) => ctx.cards[e.card].types[0]);
  return Math.max(0, ...cardOf(ctx, c).attacks.map((a) => {
    const pool = [...have];
    let paid = 0;
    for (const t of [...a.cost].sort((x, y) => Number(isWild(ctx, x)) - Number(isWild(ctx, y)))) {
      const i = isWild(ctx, t) ? pool.length - 1 : pool.indexOf(t);
      if (i >= 0) { pool.splice(i, 1); paid++; }
    }
    return promise(a, c) * (a.cost.length ? (paid / a.cost.length) ** 1.4 : 1);
  }));
}

function threat(ctx: Ctx, s: GameState, from: PlayerId): number {
  const atk = s.players[from].active;
  const def = s.players[other(from)].active;
  if (!atk || !def) return 0;
  return Math.max(0, ...cardOf(ctx, atk).attacks.filter((a) => canPay(ctx, atk, a.cost)).map((a) =>
    attackDamage(ctx, s, promise(a, atk), { c: atk, p: from }, { c: def, p: other(from) }).damage));
}

export function evaluate(ctx: Ctx, s: GameState, me: PlayerId, t: Tuning = TUNING.normal): number {
  if (s.phase === 'over') return s.winner === me ? 1e6 : s.winner === 'draw' ? -5e5 : -1e6;
  const side = (p: PlayerId) => {
    const pl = s.players[p];
    let v = (ctx.rules.prizes - pl.prizes.length) * 120;
    for (const c of inPlay(s, p)) {
      const hp = maxHp(ctx, s, c, p);
      const isActive = c === pl.active;
      v += 10 + (hp - c.damage) * 0.4 + c.stack.length * 14 + (c.tool ? 8 : 0);
      v += readiness(ctx, c) * (isActive ? 1 : 0.5) + Math.min(c.energy.length, 5) * 3;
      v -= isActive ? c.statuses.length * 14 : 0;
      if (c.damage >= hp * 0.6) v -= prizeValue(ctx, s, c, p) * 6;
    }
    // Low, so that a card on the board always beats the same card in hand.
    v += 7 * Math.log2(1 + pl.hand.length);
    if (pl.deck.length < 12) v -= (12 - pl.deck.length) * 9;
    return v;
  };
  let v = side(me) - side(other(me));
  const active = s.players[me].active;
  if (t.threat && active) {
    const hp = maxHp(ctx, s, active, me) - active.damage;
    const incoming = threat(ctx, s, other(me));
    v -= t.threat * (Math.min(incoming, hp) * 0.4 + (incoming >= hp ? 45 * prizeValue(ctx, s, active, me) : 0));
  }
  return v;
}

/** Answers a prompt by heuristic. */
export function choose(ctx: Ctx, s: GameState): Action {
  const q = s.prompt!;
  const me = s.players[q.player];
  const zone = [...me.hand, ...me.deck, ...me.discard];
  const card = (uid: number) => ctx.cards[zone.find((i) => i.uid === uid)?.card ?? ''];
  const left = (uid: number) => {
    const { c, p } = find(s, uid)!;
    return maxHp(ctx, s, c, p) - c.damage;
  };
  const energyIn = () => inPlay(s, other(q.player)).concat(inPlay(s, q.player)).flatMap((c) => c.energy);
  const scoreOf = (uid: number): number => {
    switch (q.kind) {
      case 'setup-active': {
        const c = card(uid);
        const cheap = Math.max(0, ...c.attacks.map((a) => (a.damage + a.effects.length * 8) / (a.cost.length + 1)));
        return (c.hp ?? 0) * 0.4 + cheap * 2 - c.prizeValue * 15 - c.retreat * 3;
      }
      case 'setup-bench': return card(uid).hp ?? 0;
      case 'promote': return readiness(ctx, find(s, uid)!.c) + left(uid) * 0.3;
      case 'snipe': case 'gust': return -left(uid);
      case 'heal': return find(s, uid)!.c.damage;
      case 'discard-energy': {
        // Spend whichever energy there is most of.
        const id = energyIn().find((e) => e.uid === uid)!.card;
        return energyIn().filter((e) => e.card === id).length;
      }
      case 'attach': return 1;
      case 'search': {
        const c = card(uid);
        if (c.kind !== CREATURE_KIND) return 5;
        const ready = inPlay(s, q.player).some((x) => cardOf(ctx, x).name === c.evolvesFrom);
        return (ready ? 200 : c.stage === 'basic' ? 60 : 0) + (c.hp ?? 0) * 0.2;
      }
    }
  };
  const ranked = [...q.options].sort((a, b) => scoreOf(b) - scoreOf(a) || a - b);
  return { type: 'choose', picks: ranked.slice(0, q.max) };
}

/** Applies an action, then answers any prompts it raises. */
function playOut(ctx: Ctx, s: GameState, a: Action): GameState {
  let out = applyAction(ctx, s, a).state;
  while (out.prompt) out = applyAction(ctx, out, choose(ctx, out)).state;
  return out;
}

/** A copy with everything this player cannot see reshuffled. */
function imagine(s: GameState, me: PlayerId, salt: number): GameState {
  const out = cloneState(s);
  out.log = [];
  out.rng = fork(s.rng, salt).rng;
  const r: HasRng = fork(s.rng, salt + 1000);
  const mine = out.players[me];
  const foe = out.players[other(me)];
  const hide = (zones: { hand?: boolean }, p: typeof mine) => {
    const pool = shuffle(r, [...p.deck, ...p.prizes, ...(zones.hand ? p.hand : [])]);
    p.prizes = pool.splice(0, p.prizes.length);
    if (zones.hand) p.hand = pool.splice(0, p.hand.length);
    p.deck = pool;
  };
  hide({}, mine);
  hide({ hand: true }, foe);
  return out;
}

const ENDS_TURN = new Set<Action['type']>(['attack', 'endTurn']);

/** Picks the next action for whoever must act. Pure: same state and difficulty, same answer. */
export function decide(ctx: Ctx, s: GameState, difficulty: Difficulty = 'normal'): Action {
  if (s.prompt) return choose(ctx, s);
  const me = actor(s);
  const t = TUNING[difficulty];
  const r = fork(s.rng, 7 + s.log.length);
  const actions = legalActions(ctx, s);
  if (next(r) < t.blunder) return actions[Math.floor(next(r) * actions.length)];

  // Identical cards lead to identical futures, so try each once.
  const seen = new Set<string>();
  const key = (a: Action) => JSON.stringify('uid' in a ? { ...a, uid: s.players[me].hand.find((i) => i.uid === a.uid)?.card } : a);
  const unique = actions.filter((a) => { const k = key(a); if (seen.has(k)) return false; seen.add(k); return true; });

  const score = (a: Action) => {
    let total = 0;
    for (let i = 0; i < t.samples; i++) total += evaluate(ctx, playOut(ctx, imagine(s, me, i), a), me, t);
    return total / t.samples + (next(r) - 0.5) * t.noise;
  };
  const best = (list: Action[]) => list.map((a) => ({ a, v: score(a) })).sort((x, y) => y.v - x.v)[0];

  // Build first, attack last: take any improvement that does not end the turn.
  let now = 0;
  for (let i = 0; i < t.samples; i++) now += evaluate(ctx, imagine(s, me, i), me, t) / t.samples;
  const build = best(unique.filter((a) => !ENDS_TURN.has(a.type)));
  if (build && build.v > now + 0.5) return build.a;
  return best(unique.filter((a) => ENDS_TURN.has(a.type))).a;
}
