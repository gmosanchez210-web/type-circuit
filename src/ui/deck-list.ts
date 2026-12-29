import { CREATURE_KIND, type Card } from '../content/schema.ts';

export type Sort = 'number' | 'name' | 'hp' | 'count';
export interface Query { text: string; type: string | null; kind: Card['kind'] | null; sort: Sort; inDeck: boolean }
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
  return cards.filter((c) => (q.inDeck ? deck[c.id] > 0 : owned[c.id] > 0)
    && (!q.type || c.types.includes(q.type)) && (!q.kind || c.kind === q.kind) && words.every((w) => text(c).includes(w)))
    .sort((a, b) => by[q.sort](a, b) || by.number(a, b));
}
export const KINDS: { id: Card['kind'] | null; label: string }[] = [
  { id: null, label: 'All' }, { id: CREATURE_KIND, label: 'Creature' }, { id: 'trainer', label: 'Trainer' }, { id: 'energy', label: 'Energy' },
];
