/**
 * Zod source of truth for everything in content/*.json.
 * `npm run schema` writes the JSON Schema versions to content/schema/*.schema.json.
 */
import { z } from 'zod';

export const SCHEMA_VERSION = 1;

/** The one place the creature discriminator from the internal card format is spelled. */
export const CREATURE_KIND = 'pokemon' as const;

const slug = z.string().regex(/^[a-z0-9][a-z0-9_.-]*$/i, 'use letters, digits, dot, dash or underscore');
const artKey = z.string().regex(/^art:(card:[a-z0-9][a-z0-9_.-]*|pack:[a-z0-9][a-z0-9_.-]*|leader:\d+|tile:\d+|splash:title)$/i);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);

/** Params stay loose here; the engine registry validates them per op (src/engine/review.ts). */
export const EffectSchema = z.looseObject({ op: z.string().min(1) });

export const AttackSchema = z.strictObject({
  name: z.string().min(1),
  cost: z.array(slug),
  /** Base damage. Variable damage is added by effects. */
  damage: z.number().int().min(0),
  /** Printed form when it is not a plain number, e.g. "20x" or "30+". */
  damageText: z.string().optional(),
  text: z.string(),
  effects: z.array(EffectSchema),
});

export const AbilitySchema = z.strictObject({
  name: z.string().min(1),
  text: z.string(),
  effects: z.array(EffectSchema),
});

export const CardSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: slug,
  name: z.string().min(1),
  kind: z.enum([CREATURE_KIND, 'trainer', 'energy']),
  stage: z.enum(['basic', 'stage1', 'stage2']).nullable(),
  evolvesFrom: z.string().nullable(),
  hp: z.number().int().positive().nullable(),
  types: z.array(slug),
  attacks: z.array(AttackSchema),
  abilities: z.array(AbilitySchema),
  /** Omitted = use content/types.json chart. null = printed with no weakness. */
  weakness: z.strictObject({ type: slug, multiplier: z.number().positive() }).nullable().optional(),
  resistance: z.strictObject({ type: slug, amount: z.number().int().positive() }).nullable().optional(),
  retreat: z.number().int().min(0),
  prizeValue: z.number().int().min(0),
  rules: z.array(z.string()),
  /** Trainers only. */
  trainerType: z.enum(['item', 'supporter', 'stadium', 'tool']).nullable(),
  /** Trainer and special-energy effects, plus card-level items the importer could not map. */
  effects: z.array(EffectSchema),
  /** Basic energy ignores the per-name copy limit. */
  basicEnergy: z.boolean().optional(),
  rarity: z.string().nullable(),
  setId: slug,
  number: z.string(),
  artKey,
  /** Source image recorded by the importer. The game never loads it; see HANDOFF.md. */
  artUrl: z.string().optional(),
}).superRefine((c, ctx) => {
  const need = (ok: boolean, message: string) => { if (!ok) ctx.addIssue({ code: 'custom', message: `${c.id}: ${message}` }); };
  // A card may be incomplete only if the importer flagged it for review.
  const flagged = c.effects.some((e) => e.op === 'manual');
  if (c.kind === CREATURE_KIND) {
    need(c.hp !== null || flagged, 'creature needs hp');
    need(c.stage !== null || flagged, 'creature needs a stage');
    need(c.types.length > 0 || flagged, 'creature needs a type');
    need(c.stage === 'basic' || c.stage === null || c.evolvesFrom !== null || flagged, 'evolution needs evolvesFrom');
  }
  if (c.kind === 'trainer') need(c.trainerType !== null || flagged, 'trainer needs trainerType');
  if (c.kind === 'energy') need(c.types.length > 0 || flagged, 'energy needs a type');
});

export const SetSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
});

export const TypeChartSchema = z.strictObject({
  types: z.array(z.strictObject({
    id: slug, name: z.string(), color, dark: color, glyph: z.array(z.string().length(5)).length(5),
    /** A wildcard cost can be paid with any energy. */
    wildcard: z.boolean().optional(),
  })).min(1),
  chart: z.array(z.strictObject({
    type: slug,
    weakness: z.strictObject({ type: slug, multiplier: z.number().positive() }).nullable(),
    resistance: z.strictObject({ type: slug, amount: z.number().int().positive() }).nullable(),
  })),
});

export const KeywordSchema = z.strictObject({
  id: slug, name: z.string(), text: z.string(), ops: z.array(z.string()).min(1),
});

export const DeckEntrySchema = z.strictObject({ card: slug, count: z.number().int().positive() });

export const LeaderDeckSchema = z.strictObject({
  id: slug, name: z.string(), /** 1 to 3 on the hall's ladder. 0 = challenge deck. */
  tier: z.number().int().min(0).max(3), difficulty: z.enum(['easy', 'normal', 'hard']), cards: z.array(DeckEntrySchema).min(1),
});

const TileSchema = z.strictObject({ art: artKey, solid: z.boolean() });
const Point = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0) });

export const GymSchema = z.strictObject({
  id: slug,
  slot: z.number().int().min(1).max(8),
  name: z.string(),
  leader: z.strictObject({ name: z.string(), title: z.string(), art: artKey, sprite: artKey }),
  badge: z.strictObject({ name: z.string(), color }),
  requires: z.array(slug),
  /** Leader deck ids, weakest first. Beating one unlocks the next. */
  decks: z.array(slug).length(3),
  /** Extra decks, open once the hall's seal is held. */
  challenges: z.array(slug),
  dialogue: slug,
  setId: slug,
  interior: z.strictObject({ rows: z.array(z.string()).min(1), spawn: Point, leader: Point, exit: Point }),
});

const Lines = z.array(z.string().min(1).max(110)).min(1);
export const DialogueSchema = z.strictObject({
  id: slug, speaker: z.string(),
  intro: Lines, challenge: Lines, win: Lines, lose: Lines, rematch: Lines,
  /** The rival's beat in this hall: before your first duel, and after you win it. */
  rival: z.strictObject({ before: Lines, after: Lines }),
});

export const RulesSchema = z.strictObject({
  deckSize: z.number().int().positive(),
  prizes: z.number().int().positive(),
  bench: z.number().int().positive(),
  hand: z.number().int().positive(),
  copies: z.number().int().positive(),
  /** Whether the player who goes first may attack on turn 1. */
  firstTurnAttack: z.boolean(),
  confusionDamage: z.number().int().min(0),
  poisonDamage: z.number().int().min(0),
  burnDamage: z.number().int().min(0),
});

export const GameSchema = z.strictObject({
  title: z.string(), tagline: z.string(), playerName: z.string(),
  rival: z.strictObject({
    name: z.string(), art: artKey, sprite: artKey,
    /** Her own door on the overworld, and the decks she keeps behind it, weakest first. */
    door: Point,
    decks: z.array(z.strictObject({ deck: slug, seals: z.number().int().min(0) })).min(1),
  }),
  rules: RulesSchema,
  /** Leaders play at least this well once you hold this many seals. Ascending. */
  bossScaling: z.array(z.strictObject({ seals: z.number().int().min(0), min: z.enum(['easy', 'normal', 'hard']) })).min(1),
  starter: z.strictObject({ name: z.string(), deck: z.array(DeckEntrySchema), extras: z.array(DeckEntrySchema) }),
  text: z.strictObject({ sealed: z.string(), locked: z.string(), save: z.string(), welcome: Lines }),
});

export const OverworldSchema = z.strictObject({
  legend: z.record(z.string().length(1), TileSchema),
  rows: z.array(z.string()).min(1),
  spawn: Point,
  save: Point,
  player: z.strictObject({ down: artKey, up: artKey, left: artKey, right: artKey }),
  doors: z.array(z.strictObject({ slot: z.number().int().min(1).max(8), x: z.number().int(), y: z.number().int() })).length(8),
  /** Drawn over a gym door that is still locked. */
  shutDoor: artKey,
  /** Shop windows, used from the tile in front. */
  shops: z.array(z.strictObject({ shop: slug, x: z.number().int(), y: z.number().int() })),
  signs: z.array(z.strictObject({ x: z.number().int(), y: z.number().int(), text: z.string() })),
});

const Odds = z.strictObject({ rare: z.number().min(0), holo: z.number().min(0), ultra: z.number().min(0), secret: z.number().min(0) })
  .refine((o) => Math.abs(o.rare + o.holo + o.ultra + o.secret - 1) < 1e-9, 'hit odds must add up to 1')
  .refine((o) => o.ultra + o.secret > 0, 'pity needs a chance of ultra or secret');
const Coins = z.number().int().min(0);
export const EconomySchema = z.strictObject({
  startMoney: Coins,
  /** Every price in the game comes from these. `cardValue` overrides single cards. */
  rarityValue: z.record(z.string(), z.number().int().positive()),
  cardValue: z.record(slug, z.number().int().positive()),
  /** Share of a card's value a shop pays. */
  sell: z.strictObject({ normal: z.number().min(0).max(1), wanted: z.number().min(0).max(1) }),
  /** "Sell all dupes" keeps at least this many of each card. */
  keepCopies: z.number().int().min(0),
  energyBundle: z.strictObject({ count: z.number().int().positive(), price: Coins }),
  /** Shipments until an order arrives. One shipment lands per duel won. */
  orderDelay: z.number().int().positive(),
  packs: z.array(z.strictObject({
    id: slug, name: z.string(), sets: z.array(slug).min(1), price: Coins,
    slots: z.array(z.strictObject({ n: z.number().int().positive(), pool: z.enum(['common', 'uncommon', 'hit']) })).min(1),
    hitOdds: Odds,
    /** This many packs in a row without an ultra or better cannot happen. */
    pityEvery: z.number().int().positive(),
    color, dark: color,
  })).min(1),
  stock: z.strictObject({
    /** How many of a shop's cards match its specialty types. */
    specialty: z.number().int().min(0),
    /** How often each rarity shows up as a single. */
    weights: z.record(z.string(), z.number().min(0)),
    /** How much likelier a shop is to want a card you own two or more of. */
    wantOwned: z.number().positive(),
  }),
  shops: z.array(z.strictObject({
    id: slug, gym: slug, name: z.string(),
    keeper: z.strictObject({ name: z.string(), art: artKey }),
    specialtyTypes: z.array(slug).length(2),
    /** Used for the first shipment. Later ones are picked from what you own. */
    wants: z.array(slug).length(3),
    stockSize: z.number().int().positive(),
    markup: z.number().min(1), orderMarkup: z.number().min(1),
    packs: z.array(slug).min(1),
    barks: z.array(z.string().min(1).max(110)).length(6),
  })).min(1),
  payouts: z.strictObject({
    firstClear: Coins, rematch: z.strictObject({ easy: Coins, normal: Coins, hard: Coins }),
    streakAt: z.number().int().positive(), streakBonus: z.number().min(0),
  }),
});

export const ArtManifestSchema = z.record(artKey, z.string());

/** One JSON Schema file is emitted per entry. The first seven are the handoff contract. */
export const SCHEMAS = {
  card: CardSchema, set: SetSchema, typeChart: TypeChartSchema, keyword: KeywordSchema,
  gym: GymSchema, leaderDeck: LeaderDeckSchema, dialogue: DialogueSchema,
  economy: EconomySchema, game: GameSchema, overworld: OverworldSchema,
} as const;

export type Effect = z.infer<typeof EffectSchema>;
export type Attack = z.infer<typeof AttackSchema>;
export type Ability = z.infer<typeof AbilitySchema>;
export type Card = z.infer<typeof CardSchema>;
export type CardSet = z.infer<typeof SetSchema>;
export type TypeChart = z.infer<typeof TypeChartSchema>;
export type Keyword = z.infer<typeof KeywordSchema>;
export type DeckEntry = z.infer<typeof DeckEntrySchema>;
export type LeaderDeck = z.infer<typeof LeaderDeckSchema>;
export type Gym = z.infer<typeof GymSchema>;
export type Dialogue = z.infer<typeof DialogueSchema>;
export type EconomyData = z.infer<typeof EconomySchema>;
export type Rules = z.infer<typeof RulesSchema>;
export type Game = z.infer<typeof GameSchema>;
export type Overworld = z.infer<typeof OverworldSchema>;
