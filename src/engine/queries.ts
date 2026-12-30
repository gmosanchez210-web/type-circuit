/** Read-only questions about a state: modifiers, costs, HP, who is where. */
import { CREATURE_KIND, type Card } from '../content/schema.ts';
import { registry } from './effects/index.ts';
import type { Creature, Ctx, GameState, Grant, Modifier, PlayerId } from './types.ts';

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
export const cardOf = (ctx: Ctx, c: Creature): Card => ctx.cards[c.stack[c.stack.length - 1].card];
export const inPlay = (s: GameState, p: PlayerId): Creature[] => {
  const { active, bench } = s.players[p];
  return active ? [active, ...bench] : bench;
};
export const find = (s: GameState, uid: number): { c: Creature; p: PlayerId } | null => {
  for (const p of [0, 1] as const) {
    const c = inPlay(s, p).find((x) => x.uid === uid);
    if (c) return { c, p };
  }
  return null;
};

export const isBasic = (card: Card) => card.kind === CREATURE_KIND && card.stage === 'basic';
/** At most one of these fits in a deck. */
export const isAce = (card: Card) => card.effects.some((e) => e.op === 'ace_spec');
export const playable = (ctx: Ctx, cardId: string) => ctx.review[cardId].length === 0;
export const isWild = (ctx: Ctx, type: string) => ctx.types.types.some((t) => t.id === type && t.wildcard);

function grantsOf(card: Card): Grant[] {
  return [...card.abilities.flatMap((a) => a.effects), ...card.effects].flatMap((e) => {
    const { op, ...params } = e;
    const def = registry[op];
    if (!def?.grant) return [];
    const parsed = def.params.safeParse(params);
    return parsed.success ? [def.grant(parsed.data)] : [];
  });
}

export function modifiersFor(ctx: Ctx, s: GameState, c: Creature, owner: PlayerId): Modifier[] {
  const types = cardOf(ctx, c).types;
  const out: Modifier[] = c.timed.map((t) => t.mod);
  const add = (g: Grant, applies: boolean) => {
    if (applies && (!g.type || types.includes(g.type))) out.push(...g.modifiers);
  };
  for (const p of [0, 1] as const) {
    for (const src of inPlay(s, p)) {
      for (const g of grantsOf(cardOf(ctx, src))) {
        add(g, g.scope === 'all'
          || (g.scope === 'self' && src === c)
          || (g.scope === 'allies' && p === owner)
          || (g.scope === 'foeActive' && p !== owner && s.players[owner].active === c));
      }
    }
  }
  if (c.tool) for (const g of grantsOf(ctx.cards[c.tool.card])) add(g, true);
  if (s.stadium) for (const g of grantsOf(ctx.cards[s.stadium.inst.card])) add(g, true);
  return out;
}

type SumStat = 'damageDealt' | 'damageTaken' | 'maxHp' | 'retreatCost';
const sum = (mods: Modifier[], stat: SumStat) =>
  mods.reduce((n, m) => n + (m.stat === stat ? (m as { amount: number }).amount : 0), 0);
const has = (mods: Modifier[], stat: Modifier['stat']) => mods.some((m) => m.stat === stat);

export const maxHp = (ctx: Ctx, s: GameState, c: Creature, p: PlayerId) =>
  Math.max(10, (cardOf(ctx, c).hp ?? 0) + sum(modifiersFor(ctx, s, c, p), 'maxHp'));

export const retreatCost = (ctx: Ctx, s: GameState, c: Creature, p: PlayerId) =>
  Math.max(0, cardOf(ctx, c).retreat + sum(modifiersFor(ctx, s, c, p), 'retreatCost'));

export const benchImmune = (ctx: Ctx, s: GameState, c: Creature, p: PlayerId) =>
  s.players[p].active !== c && has(modifiersFor(ctx, s, c, p), 'benchImmune');

export const retreatLocked = (ctx: Ctx, s: GameState, c: Creature, p: PlayerId) =>
  has(modifiersFor(ctx, s, c, p), 'retreatLock');

/** True when an attack name is given and matches only the locks on that attack, or any lock otherwise. */
export const attackLocked = (ctx: Ctx, s: GameState, c: Creature, p: PlayerId, attack?: string) =>
  modifiersFor(ctx, s, c, p).some((m) => m.stat === 'attackLock' && (!m.attack || !attack || m.attack === attack));

/** Prizes the opponent takes for knocking this out. Always from card data plus modifiers. */
export function prizeValue(ctx: Ctx, s: GameState, c: Creature, p: PlayerId): number {
  let v = cardOf(ctx, c).prizeValue;
  for (const m of modifiersFor(ctx, s, c, p)) {
    if (m.stat === 'prizeValue') v = (m.value ?? v) + (m.delta ?? 0);
  }
  return Math.max(0, v);
}

/** Printed value if present, otherwise the type chart. */
export function weaknessOf(ctx: Ctx, card: Card) {
  return card.weakness !== undefined ? card.weakness
    : ctx.types.chart.find((e) => card.types.includes(e.type))?.weakness ?? null;
}
export function resistanceOf(ctx: Ctx, card: Card) {
  return card.resistance !== undefined ? card.resistance
    : ctx.types.chart.find((e) => card.types.includes(e.type))?.resistance ?? null;
}

export function attackDamage(
  ctx: Ctx, s: GameState, base: number, atk: { c: Creature; p: PlayerId }, def: { c: Creature; p: PlayerId }, pierce: boolean | 'effects' | 'resist' | 'wr' = false,
): { damage: number; weak: boolean; resisted: boolean } {
  if (base <= 0) return { damage: 0, weak: false, resisted: false };
  const types = cardOf(ctx, atk.c).types;
  const target = cardOf(ctx, def.c);
  const defMods = modifiersFor(ctx, s, def.c, def.p);
  if (has(defMods, 'shieldAll') || (has(defMods, 'blockBasic') && cardOf(ctx, atk.c).stage === 'basic')) {
    return { damage: 0, weak: false, resisted: false };
  }
  const grand = target.prizeValue > 1;
  const atkMods = modifiersFor(ctx, s, atk.c, atk.p).filter((m) => m.stat !== 'damageDealt' || !m.vs || grand);
  let damage = Math.max(0, base + sum(atkMods, 'damageDealt'));
  // Piercing damage steps past what its scope names: true = all of it.
  const all = pierce === true;
  const w = weaknessOf(ctx, target);
  const r = resistanceOf(ctx, target);
  const weak = !all && pierce !== 'wr' && !!w && types.includes(w.type) && !has(defMods, 'noWeakness');
  const resisted = !all && pierce !== 'wr' && pierce !== 'resist' && !!r && types.includes(r.type);
  if (weak) damage *= w.multiplier;
  if (resisted) damage -= r.amount;
  if (!all && pierce !== 'effects') damage += sum(defMods, 'damageTaken');
  return { damage: Math.max(0, damage), weak, resisted };
}

/** Can this pile of energy pay the cost? Wildcard costs accept anything. */
export function canPay(ctx: Ctx, c: Creature, cost: string[]): boolean {
  if (c.energy.length < cost.length) return false;
  const have = c.energy.map((e) => ctx.cards[e.card].types[0]);
  for (const type of cost.filter((t) => !isWild(ctx, t))) {
    const i = have.indexOf(type);
    if (i < 0) return false;
    have.splice(i, 1);
  }
  return true;
}
