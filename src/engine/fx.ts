/** What effects are allowed to do. Wraps the draft state so ops stay short and uniform. */
import type { Card, Effect } from '../content/schema.ts';
import { benchImmune, cardOf, find, inPlay, isWild, other, playable } from './queries.ts';
import { flip, shuffle } from './rng.ts';
import type {
  CardInst, Creature, Ctx, Frame, GameState, LogEntry, Modifier, PlayerId, PlayerState, PromptKind, Src, Status,
} from './types.ts';

export const say = (s: GameState, player: PlayerId | null, text: string, tone?: LogEntry['tone']) => {
  s.log.push({ turn: s.turn, player, text, ...(tone ? { tone } : {}) });
};
export const who = (p: PlayerId) => (p === 0 ? 'You' : 'Rival');

export const newCreature = (inst: CardInst, turn: number): Creature => ({
  uid: inst.uid, stack: [inst], energy: [], tool: null, damage: 0, statuses: [],
  playedTurn: turn, evolvedTurn: 0, abilityUsed: {}, timed: [],
});

/** Returns the answer if there is one or only one is possible; otherwise pauses the duel. */
export function ask(
  s: GameState, frame: Frame, player: PlayerId, kind: PromptKind, message: string, options: number[], min: number, max: number,
): number[] | null {
  if (frame.choice) return frame.choice;
  if (options.length <= min) return options;
  s.prompt = { player, kind, message, options, min, max, frame };
  return null;
}

const EXCLUSIVE: Status[] = ['asleep', 'paralyzed', 'confused'];

export class Fx {
  constructor(readonly ctx: Ctx, readonly s: GameState, readonly src: Src, readonly frame: Frame) {}

  me(): PlayerState { return this.s.players[this.src.player]; }
  foe(): PlayerState { return this.s.players[other(this.src.player)]; }
  mine(): Creature[] { return inPlay(this.s, this.src.player); }
  /** The source creature, or your active for trainers. */
  self(): Creature | null {
    return this.src.uid === null ? this.me().active : find(this.s, this.src.uid)?.c ?? null;
  }
  who(): string { return who(this.src.player); }
  card(i: CardInst): Card { return this.ctx.cards[i.card]; }
  cardName(): string { return this.ctx.cards[this.src.card].name; }
  name(c: Creature): string { return cardOf(this.ctx, c).name; }
  playable(i: CardInst): boolean { return playable(this.ctx, i.card); }
  energyIs(i: CardInst, type?: string): boolean {
    return !type || isWild(this.ctx, type) || this.card(i).types.includes(type);
  }
  log(text: string) { say(this.s, this.src.player, text); }

  ask(kind: PromptKind, message: string, options: number[], min: number, max: number, player = this.src.player) {
    return ask(this.s, this.frame, player, kind, message, options, min, max);
  }
  /** Runs these next, before anything else that is waiting. */
  then(effects: Effect[]) {
    this.s.queue.unshift(...effects.map((effect): Frame => ({ t: 'fx', effect, src: this.src })));
  }
  flip(): boolean {
    const heads = flip(this.s);
    this.log(`Coin flip: ${heads ? 'heads' : 'tails'}.`);
    return heads;
  }
  /** Moves a benched creature up. During an attack this waits until the damage has landed. */
  switchIn(player: PlayerId, uid: number) {
    const frame: Frame = { t: 'step', name: 'switch', player, to: uid };
    const deal = this.s.queue.findIndex((f) => f.t === 'step' && f.name === 'dealAttack');
    this.s.queue.splice(this.src.kind === 'attack' ? deal + 1 : 0, 0, frame);
  }
  /** The attack does no damage and none of its remaining effects happen. */
  failAttack() {
    this.s.attack = null;
    this.s.queue = this.s.queue.filter((f) => f.t !== 'fx' || f.src.kind !== 'attack');
  }
  addAttackDamage(n: number) { if (this.s.attack) this.s.attack.damage += n; }
  /** Direct damage: no weakness, resistance or modifiers. */
  place(c: Creature | null, amount: number) {
    if (!c) return this.log('There is no target.');
    if (this.src.kind === 'attack' && benchImmune(this.ctx, this.s, c, find(this.s, c.uid)!.p)) return this.log(`${this.name(c)} takes no damage on the bench.`);
    c.damage += amount;
    say(this.s, this.src.player, `${this.name(c)} takes ${amount}.`, 'hit');
  }
  setStatus(c: Creature, status: Status) {
    c.statuses = c.statuses.filter((x) => x !== status && !(EXCLUSIVE.includes(status) && EXCLUSIVE.includes(x)));
    c.statuses.push(status);
    this.log(`${this.name(c)} is ${status}.`);
  }
  timed(c: Creature, mod: Modifier, turns: number) { c.timed.push({ mod, until: this.s.turn + turns }); }
  benchSpace(): number { return Math.max(0, this.ctx.rules.bench - this.me().bench.length); }
  bench(i: CardInst) { this.me().bench.push(newCreature(i, this.s.turn)); }
  shuffleDeck() { shuffle(this.s, this.me().deck); }
  enterStadium() {
    const old = this.s.stadium;
    if (old) this.s.players[old.owner].discard.push(old.inst);
    this.s.stadium = { inst: this.src.inst!, owner: this.src.player };
    this.log(`${this.cardName()} is in play.`);
  }
  attachTool() {
    const c = this.self()!;
    c.tool = this.src.inst!;
    this.log(`${this.name(c)} holds ${this.cardName()}.`);
  }
}
