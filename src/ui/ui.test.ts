import { describe, expect, it } from 'vitest';
import cardsJson from '../../content/cards.json';
import setsJson from '../../content/sets.json';
import type { Card, CardSet } from '../content/schema.ts';
import { rollBooster } from './booster.ts';
import { listCards, type Query } from './deck-list.ts';
import { clip, measure, wrap } from './font.ts';
import { expand, parseSave, SAVE_VERSION, tally } from './save.ts';

const cards = cardsJson as Card[];
const set = (setsJson as unknown as CardSet[])[0];

describe('save data', () => {
  const v1 = { version: 1, deck: ['a', 'a', 'b'], cards: ['a', 'a', 'b', 'c'], badges: ['g'], x: 3, y: 4 };
  it('migrates version 1 to the current version', () => {
    expect(parseSave(JSON.stringify(v1))).toEqual({
      version: SAVE_VERSION, deck: { a: 2, b: 1 }, collection: { a: 2, b: 1, c: 1 }, badges: ['g'],
      pos: { x: 3, y: 4, facing: 'down' }, seed: 1, record: { wins: 0, losses: 0 },
    });
  });
  it('round trips, and rejects junk and saves from the future', () => {
    const now = parseSave(JSON.stringify(v1));
    expect(parseSave(JSON.stringify(now))).toEqual(now);
    expect(tally(expand(now.deck))).toEqual(now.deck);
    for (const bad of ['{', 'null', '{"version":0}', '{"version":99}', '{"version":2}']) expect(() => parseSave(bad)).toThrow();
  });
});

describe('boosters', () => {
  it('deal one card per slot, follow slot rarities, and repeat for a seed', () => {
    const rarity = (id: string) => cards.find((c) => c.id === id)!.rarity;
    const last = new Set<string | null>();
    for (let seed = 0; seed < 200; seed++) {
      const pack = rollBooster(set, cards, seed);
      expect(pack).toHaveLength(set.booster.length);
      pack.forEach((id, i) => expect(Object.keys(set.booster[i])).toContain(rarity(id)));
      expect(rollBooster(set, cards, seed)).toEqual(pack);
      last.add(rarity(pack[2]));
    }
    expect(last).toEqual(new Set(['uncommon', 'rare']));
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
    expect(listCards(cards, { ...q, text: 'bench shuffle' }, owned, {}).length).toBeGreaterThan(0);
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
