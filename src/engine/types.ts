import type { Card, Effect, Rules, TypeChart } from '../content/schema.ts';

export type PlayerId = 0 | 1;
export type Status = 'asleep' | 'paralyzed' | 'poisoned' | 'burned' | 'confused';

/** A physical card in a duel. Immutable, so clones share it. */
export interface CardInst { readonly uid: number; readonly card: string }

export type Modifier =
  /** `vs: 'grand'` counts only against creatures worth two or more prizes. */
  | { stat: 'damageDealt'; amount: number; vs?: 'grand' }
  | { stat: 'damageTaken' | 'maxHp' | 'retreatCost'; amount: number }
  | { stat: 'noWeakness' | 'retreatLock' | 'benchImmune' }
  /** No attack damage at all this turn. */
  | { stat: 'shieldAll' }
  /** No attack damage from Basic creatures this turn. */
  | { stat: 'blockBasic' }
  | { stat: 'attackLock'; attack?: string }
  | { stat: 'prizeValue'; value?: number; delta?: number };

/** Continuous effect and who it applies to, relative to the card that grants it. */
export interface Grant { scope: 'self' | 'allies' | 'foeActive' | 'all'; type?: string; modifiers: Modifier[] }

export interface Creature {
  uid: number;
  /** Evolution stack, current form last. */
  stack: CardInst[];
  energy: CardInst[];
  tool: CardInst | null;
  damage: number;
  statuses: Status[];
  /** Turn it entered play; 0 = setup. */
  playedTurn: number;
  evolvedTurn: number;
  /** Ability index -> turn it was last used. */
  abilityUsed: Record<number, number>;
  /** Modifiers that expire after turn `until`. */
  timed: { mod: Modifier; until: number }[];
}

export interface PlayerState {
  deck: CardInst[];
  hand: CardInst[];
  discard: CardInst[];
  prizes: CardInst[];
  active: Creature | null;
  bench: Creature[];
  energyPlayed: boolean;
  supporterPlayed: boolean;
  retreated: boolean;
  mulligans: number;
}

export interface Src {
  player: PlayerId;
  /** Creature the effect comes from, or the target creature for a tool. */
  uid: number | null;
  card: string;
  kind: 'attack' | 'ability' | 'trainer';
  /** The physical card, for effects that put it somewhere (stadium, tool). */
  inst?: CardInst;
}

export type StepName =
  | 'setupActive' | 'setupBench' | 'prizes' | 'startTurn' | 'dealAttack' | 'checkKO'
  | 'promote' | 'switch' | 'endTurn';

/** Pending work. Serializable, so a duel can pause for a choice at any point. */
export type Frame =
  | { t: 'fx'; effect: Effect; src: Src; choice?: number[] }
  | { t: 'step'; name: StepName; player: PlayerId; to?: number; choice?: number[] };

export type PromptKind =
  | 'setup-active' | 'setup-bench' | 'promote' | 'discard-energy' | 'heal' | 'search' | 'attach' | 'snipe' | 'gust';

export interface Prompt {
  player: PlayerId;
  kind: PromptKind;
  message: string;
  options: number[];
  min: number;
  max: number;
  frame: Frame;
}

export interface LogEntry { turn: number; player: PlayerId | null; text: string; tone?: 'turn' | 'hit' | 'ko' | 'review' | 'win' }

export type WinReason = 'prizes' | 'no-creatures' | 'deck-out' | 'concede' | 'both';

export interface GameState {
  schemaVersion: number;
  seed: number;
  rng: number;
  turn: number;
  first: PlayerId;
  current: PlayerId;
  phase: 'setup' | 'main' | 'over';
  players: [PlayerState, PlayerState];
  stadium: { inst: CardInst; owner: PlayerId } | null;
  attack: { uid: number; damage: number; pierce?: boolean | 'effects' | 'resist' | 'wr' } | null;
  queue: Frame[];
  prompt: Prompt | null;
  winner: PlayerId | 'draw' | null;
  winReason: WinReason | null;
  log: LogEntry[];
}

export type Action =
  | { type: 'choose'; picks: number[] }
  | { type: 'playBasic'; uid: number }
  | { type: 'evolve'; uid: number; target: number }
  | { type: 'attachEnergy'; uid: number; target: number }
  | { type: 'playTrainer'; uid: number; target?: number }
  | { type: 'useAbility'; target: number; index: number }
  | { type: 'retreat'; to: number }
  | { type: 'attack'; index: number }
  | { type: 'endTurn' }
  | { type: 'concede'; player: PlayerId };

export type Result =
  | { ok: true; state: GameState }
  /** `needs-review`: blocked because the card has an op the engine does not know. State gains a log line. */
  | { ok: false; code: 'illegal' | 'needs-review'; message: string; state: GameState };

/** Card data the engine runs against. Never stored in the state. */
export interface Ctx {
  cards: Record<string, Card>;
  types: TypeChart;
  rules: Rules;
  /** cardId -> reasons it cannot be played. Empty array = fully implemented. */
  review: Record<string, string[]>;
}
