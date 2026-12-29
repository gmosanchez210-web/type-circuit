/** Decides whether the engine fully understands a card. Anything it does not understand blocks play. */
import { CREATURE_KIND, type Card, type Effect, type Rules, type TypeChart } from '../content/schema.ts';
import { registry } from './effects/index.ts';
import type { Place } from './effects/def.ts';
import type { Ctx } from './types.ts';

export function reviewEffect(e: Effect, where: Place): string[] {
  const { op, ...params } = e;
  const def = Object.hasOwn(registry, op) ? registry[op] : undefined;
  if (!def) return [op === 'manual' ? `manual: ${String(e.text ?? '')}` : `unknown op "${op}"`];
  if (!def.where.includes(where)) return [`op "${op}" cannot be used in ${where}`];
  const parsed = def.params.safeParse(params);
  if (!parsed.success) return [`op "${op}" has bad params: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`];
  return (def.children?.(parsed.data) ?? []).flatMap((c) => reviewEffect(c, 'nested'));
}

export function reviewCard(card: Card): string[] {
  const out: string[] = [];
  const check = (label: string, text: string, effects: Effect[], where: Place, required = false) => {
    if (!effects.length && (required || text.trim())) out.push(`${label}: text has no effect data`);
    for (const e of effects) out.push(...reviewEffect(e, where).map((m) => `${label}: ${m}`));
  };
  for (const a of card.attacks) check(a.name, a.text, a.effects, 'attack');
  for (const a of card.abilities) check(a.name, a.text, a.effects, 'ability', true);
  if (card.kind === 'trainer') {
    const where = card.trainerType === 'stadium' || card.trainerType === 'tool' ? card.trainerType : 'trainer';
    check(card.name, '', card.effects, where, true);
    if (card.effects.length && card.effects.every((e) => e.op === 'ace_spec')) out.push(`${card.name}: text has no effect data`);
    if (!card.trainerType) out.push(`${card.name}: trainer type missing`);
  } else {
    check(card.name, '', card.effects, 'card');
  }
  if (card.kind === CREATURE_KIND && (!card.stage || !card.hp || !card.types.length)) out.push(`${card.name}: creature data incomplete`);
  if (card.kind === 'energy' && !card.types.length) out.push(`${card.name}: energy type missing`);
  return out;
}

export function createCtx(cards: Card[], types: TypeChart, rules: Rules): Ctx {
  return {
    cards: Object.fromEntries(cards.map((c) => [c.id, c])),
    types, rules,
    review: Object.fromEntries(cards.map((c) => [c.id, reviewCard(c)])),
  };
}
