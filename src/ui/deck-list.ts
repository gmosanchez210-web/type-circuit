import { CREATURE_KIND, type Card } from '../content/schema.ts';
import type { Economy } from '../economy/index.ts';
import { deckProblems, type Ctx } from '../engine/index.ts';
import { expand, type Save } from './save.ts';

export type Sort = 'number' | 'name' | 'hp' | 'count';
export type Show = 'owned' | 'deck' | 'missing';
export interface Query { text: string; type: string | null; kind: Card['kind'] | null; sort: Sort; show: Show }
const STAGE = { basic: 0, stage1: 1, stage2: 2 };

/** Search looks at names, attack and ability names, and rules text. */
export function listCards(cards: Card[], q: Query, owned: Record<string, number>, deck: Record<string, number>): Card[] {
  const words = q.text.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (c: Card) => [c.name, ...c.rules, ...c.attacks.flatMap((a) => [a.name, a.text]), ...c.abilities.flatMap((a) => [a.name, a.text])].join(' ').toLowerCase();
  const by: Record<Sort, (a: Card, b: Card) => number> = {
    number: (a, b) => a.setId.localeCompare(b.setId) || a.number.localeCompare(b.number, undefined, { numeric: true }),
    name: (a, b) => a.name.localeCompare(b.name),
    hp: (a, b) => (b.hp ?? 0) - (a.hp ?? 0) || STAGE[a.stage ?? 'basic'] - STAGE[b.stage ?? 'basic'],
    count: (a, b) => (deck[b.id] ?? 0) - (deck[a.id] ?? 0),
  };
  const short = (c: Card) => (deck[c.id] ?? 0) > (owned[c.id] ?? 0);
  const shown = (c: Card) => (q.show === 'deck' ? deck[c.id] > 0 : q.show === 'missing' ? !owned[c.id] || short(c) : owned[c.id] > 0 || short(c));
  return cards.filter((c) => shown(c)
    && (!q.type || c.types.includes(q.type)) && (!q.kind || c.kind === q.kind) && words.every((w) => text(c).includes(w)))
    .sort((a, b) => (q.show === 'missing' ? Number(short(b)) - Number(short(a)) : 0) || by[q.sort](a, b) || by.number(a, b));
}
/** Everything that stops a deck from being taken into a duel, including cards you do not own yet. */
export function duelProblems(ctx: Ctx, eco: Economy, save: Save, deck: Record<string, number>): string[] {
  const lacking = eco.missing(save, deck).reduce((n, x) => n + x.n, 0);
  return [...deckProblems(ctx, expand(deck)), ...(lacking ? [`You are missing ${lacking} card${lacking === 1 ? '' : 's'}.`] : [])];
}
export const KINDS: { id: Card['kind'] | null; label: string }[] = [
  { id: null, label: 'All' }, { id: CREATURE_KIND, label: 'Creature' }, { id: 'trainer', label: 'Trainer' }, { id: 'energy', label: 'Energy' },
];
