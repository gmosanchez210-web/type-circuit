import { describe, expect, it } from 'vitest';
import cardsJson from '../../content/cards.json';
import setsJson from '../../content/sets.json';
import type { Card, CardSet } from '../content/schema.ts';
import { rollBooster } from './booster.ts';
import { listCards, type Query } from './deck-list.ts';
import { clip, measure, wrap } from './font.ts';
import { expand, parseSave, SAVE_VERSION, tally } from './save.ts';

const cards = cardsJson as Card[];
const sets = setsJson as unknown as CardSet[];

describe('save data', () => {
  const v1 = { version: 1, deck: ['a', 'a', 'b'], cards: ['a', 'a', 'b', 'c'], badges: ['g'], x: 3, y: 4 };
  it('migrates version 1 to the current version', () => {
    expect(parseSave(JSON.stringify(v1))).toEqual({
      version: SAVE_VERSION, deck: { a: 2, b: 1 }, collection: { a: 2, b: 1, c: 1 }, badges: ['g'], tiers: { g: 1 },
      pos: { x: 3, y: 4, facing: 'down' }, seed: 1, record: { wins: 0, losses: 0 },
    });
  });
  it('migrates version 2, counting each badge as the first deck beaten', () => {
    const v2 = { version: 2, deck: { a: 1 }, collection: { a: 1 }, badges: ['g', 'h'], pos: { x: 1, y: 2, facing: 'up' }, seed: 9, record: { wins: 4, losses: 2 } };
    expect(parseSave(JSON.stringify(v2))).toEqual({ ...v2, version: SAVE_VERSION, tiers: { g: 1, h: 1 } });
  });
  it('round trips, and rejects junk and saves from the future', () => {
    const now = parseSave(JSON.stringify(v1));
    expect(parseSave(JSON.stringify(now))).toEqual(now);
    expect(tally(expand(now.deck))).toEqual(now.deck);
    for (const bad of ['{', 'null', '{"version":0}', '{"version":99}', '{"version":2}', '{"version":3}']) expect(() => parseSave(bad)).toThrow();
  });
});

describe('boosters', () => {
  it('deal one card per slot, follow slot rarities, and repeat for a seed, in every set', () => {
    const byId = new Map(cards.map((c) => [c.id, c]));
    for (const set of sets) {
      const seen = set.booster.map(() => new Set<string | null>());
      for (let seed = 0; seed < 300; seed++) {
        const pack = rollBooster(set, cards, seed);
        expect(pack).toHaveLength(set.booster.length);
        expect(pack.every((id) => byId.get(id)!.setId === set.id)).toBe(true);
        expect(rollBooster(set, cards, seed)).toEqual(pack);
        pack.forEach((id, i) => seen[i].add(byId.get(id)!.rarity));
      }
      expect(seen).toEqual(set.booster.map((slot) => new Set(Object.keys(slot))));
    }
  });
});

describe('deck list', () => {
  const owned = Object.fromEntries(cards.map((c) => [c.id, 1]));
  const q: Query = { text: '', type: null, kind: null, sort: 'number', inDeck: false };
  it('filters, searches rules text, and sorts', () => {
    expect(listCards(cards, q, owned, {})).toHaveLength(cards.length);
    expect(listCards(cards, { ...q, kind: 'energy' }, owned, {}).every((c) => c.kind === 'energy')).toBe(true);
    const type = cards[0].types[0];
    expect(listCards(cards, { ...q, type }, owned, {}).every((c) => c.types.includes(type))).toBe(true);
    const worded = cards.find((c) => c.attacks.some((a) => a.text))!;
    expect(listCards(cards, { ...q, text: worded.attacks.find((a) => a.text)!.text.toUpperCase() }, owned, {})).toContain(worded);
    const hp = listCards(cards, { ...q, sort: 'hp' }, owned, {}).map((c) => c.hp ?? 0);
    expect(hp).toEqual([...hp].sort((a, b) => b - a));
    expect(listCards(cards, { ...q, inDeck: true }, owned, { [cards[3].id]: 2 })).toEqual([cards[3]]);
    expect(listCards(cards, q, {}, {})).toEqual([]);
  });
});

describe('pixel text', () => {
  it('wraps and clips to a width, and covers every character used in content', () => {
    for (const line of wrap('The quick brown fox jumps over it', 60)) expect(measure(line)).toBeLessThanOrEqual(60);
    expect(measure(clip('Quartermaster of everything', 40))).toBeLessThanOrEqual(40);
    const used = new Set(JSON.stringify(import.meta.glob(['../../content/*.json', '!../../content/overworld.json'], { eager: true })).replace(/\\./g, ''));
    const odd = [...used].filter((c) => c !== ' ' && c !== '?' && measure(c) === measure('?') && !/[A-Za-z0-9!-/:->_"#]/.test(c) && !'[]{}'.includes(c));
    expect(odd).toEqual([]);
  });
});
