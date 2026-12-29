import { describe, expect, it } from 'vitest';
import cardsJson from '../../content/cards.json';
import type { Card } from '../content/schema.ts';
import { ctx, eco } from './content.ts';
import { duelProblems, listCards, type Query } from './deck-list.ts';
import { clip, measure, wrap } from './font.ts';
import { bestOffer, buyPlan, planMissing } from './market.ts';
import { activeDeck, expand, parseSave, SAVE_VERSION, tally, type Save } from './save.ts';

const cards = cardsJson as Card[];

describe('save data', () => {
  const v1 = { version: 1, deck: ['a', 'a', 'b'], cards: ['a', 'a', 'b', 'c'], badges: ['g'], x: 3, y: 4 };
  const v2 = { version: 2, deck: { a: 1 }, collection: { a: 1, z: 3 }, badges: ['g', 'h'], pos: { x: 1, y: 2, facing: 'up' }, seed: 9, record: { wins: 4, losses: 2 } };
  const v3 = { ...v2, version: 3, tiers: { g: 3, h: 1 } };
  const load = (x: unknown) => parseSave(JSON.stringify(x));
  it('brings a version 1 save all the way up, deck and cards intact', () => {
    const s = load(v1);
    expect(s).toMatchObject({ version: SAVE_VERSION, badges: ['g'], tiers: { g: 1 }, pos: { x: 3, y: 4, facing: 'down' }, seed: 1, wins: 0, losses: 0, activeDeck: 0 });
    expect(s.decks).toEqual([{ name: 'Deck 1', cards: { a: 2, b: 1 } }]);
    expect(s.collection).toEqual({ a: { count: 2, seen: true }, b: { count: 1, seen: true }, c: { count: 1, seen: true } });
    expect(expand(activeDeck(s).cards).sort()).toEqual([...v1.deck].sort());
  });
  it('brings version 2 and 3 saves up, keeping record, ladder progress and every count', () => {
    for (const [old, tiers] of [[v2, { g: 1, h: 1 }], [v3, { g: 3, h: 1 }]] as const) {
      const s = load(old);
      expect(s).toMatchObject({ version: SAVE_VERSION, tiers, wins: 4, losses: 2, streak: 0, money: 0, seed: 9, worldSeed: 9, orders: [], pos: v2.pos });
      expect(activeDeck(s).cards).toEqual(old.deck);
      expect(Object.fromEntries(Object.entries(s.collection).map(([id, c]) => [id, c.count]))).toEqual(old.collection);
      expect(s.discovered.sort()).toEqual(['a', 'z']);
      expect(s).not.toHaveProperty('record');
    }
  });
  it('round trips, and rejects junk and saves from the future', () => {
    const now = load(v3);
    expect(load(now)).toEqual(now);
    expect(tally(expand(activeDeck(now).cards))).toEqual(activeDeck(now).cards);
    for (const bad of ['{', 'null', '{"version":0}', '{"version":99}', '{"version":4}']) expect(() => parseSave(bad)).toThrow();
  });
  it('falls back to the first deck when the active one is gone', () => {
    const now = load(v3);
    expect(activeDeck({ ...now, activeDeck: 5 })).toBe(now.decks[0]);
  });
});

describe('shopping for a deck', () => {
  const singles = cards.filter((c) => c.rarity !== null && !ctx.review[c.id].length);
  const energy = cards.find((c) => c.basicEnergy)!;
  const [here, there] = eco.data.shops;
  const deck = Object.fromEntries(Object.entries(tally(cards.slice(0, 3).map((c) => c.id))));
  const base = { ...eco.start({}, { name: 'x', cards: deck }, 7), version: SAVE_VERSION, badges: [], tiers: {}, pos: { x: 0, y: 0, facing: 'down' } } as Save;
  const shelves = (list: [string, string, boolean][]): Save => ({
    ...base, money: 100000, discovered: [], market: Object.fromEntries(eco.data.shops.map((s) => [s.id, { wants: [], stock: list.filter(([shop]) => shop === s.id).map(([, cardId, sold]) => ({ cardId, sold })) }])),
  });
  const [a, b] = singles;
  it('prefers a shelf, then the order desk, and refuses cards never seen', () => {
    const s = shelves([[here.id, a.id, false], [there.id, a.id, false]]);
    const best = bestOffer(eco, s, a)!;
    expect(best).toMatchObject({ from: 'shelf', price: Math.min(eco.buyPrice(a.id, here.id), eco.buyPrice(a.id, there.id)) });
    expect(bestOffer(eco, shelves([[here.id, a.id, true]]), a)).toBeNull();
    expect(bestOffer(eco, { ...s, discovered: [b.id] }, b)).toMatchObject({ from: 'order' });
  });
  it('plans and carries out a whole list, using each shelf copy once', () => {
    const s = { ...shelves([[here.id, a.id, false]]), discovered: [a.id] };
    const need = { [a.id]: 3, [b.id]: 1, [energy.id]: eco.data.energyBundle.count + 1 };
    const plan = planMissing(eco, s, need, (id) => ctx.cards[id]);
    expect(plan.offers.filter((o) => o.id === a.id).map((o) => o.from)).toEqual(['shelf', 'order', 'order']);
    expect(plan.offers.filter((o) => o.from === 'energy')).toHaveLength(2);
    expect(plan.unseen).toEqual([b.id]);
    const r = buyPlan(eco, s, plan);
    expect(r).toMatchObject({ bought: 3, ordered: 2, problem: null });
    expect(s.money - r.save.money).toBe(plan.total);
    expect(eco.owned(r.save, a.id)).toBe(1);
    expect(r.save.orders).toHaveLength(2);
    expect(buyPlan(eco, { ...s, money: 0 }, plan)).toMatchObject({ bought: 0, ordered: 0, problem: expect.stringContaining('more coins') });
  });
  it('keeps a deck with cards you do not own out of duels', () => {
    expect(duelProblems(ctx, eco, base, { [a.id]: 1 })).toContain('You are missing 1 card.');
  });
});

describe('deck list', () => {
  const owned = Object.fromEntries(cards.map((c) => [c.id, 1]));
  const q: Query = { text: '', type: null, kind: null, sort: 'number', show: 'owned' };
  it('filters, searches rules text, and sorts', () => {
    expect(listCards(cards, q, owned, {})).toHaveLength(cards.length);
    expect(listCards(cards, { ...q, kind: 'energy' }, owned, {}).every((c) => c.kind === 'energy')).toBe(true);
    const type = cards[0].types[0];
    expect(listCards(cards, { ...q, type }, owned, {}).every((c) => c.types.includes(type))).toBe(true);
    const worded = cards.find((c) => c.attacks.some((a) => a.text))!;
    expect(listCards(cards, { ...q, text: worded.attacks.find((a) => a.text)!.text.toUpperCase() }, owned, {})).toContain(worded);
    const hp = listCards(cards, { ...q, sort: 'hp' }, owned, {}).map((c) => c.hp ?? 0);
    expect(hp).toEqual([...hp].sort((a, b) => b - a));
    expect(listCards(cards, { ...q, show: 'deck' }, owned, { [cards[3].id]: 2 })).toEqual([cards[3]]);
    expect(listCards(cards, q, {}, {})).toEqual([]);
    // Cards a deck wants but you lack stay visible, and lead the missing list.
    expect(listCards(cards, q, {}, { [cards[5].id]: 1 })).toEqual([cards[5]]);
    const lacking = listCards(cards, { ...q, show: 'missing' }, { [cards[0].id]: 4 }, { [cards[9].id]: 1 });
    expect(lacking[0]).toBe(cards[9]);
    expect(lacking).not.toContain(cards[0]);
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
