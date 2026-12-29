/** Runs against the real content, plus small variations of it. */
import { describe, expect, it } from 'vitest';
import cardsJson from '../../content/cards.json';
import economyJson from '../../content/economy.json';
import gameJson from '../../content/game.json';
import typesJson from '../../content/types.json';
import type { Card, EconomyData, Game, TypeChart } from '../content/schema.ts';
import { createCtx, deckProblems, isAce } from '../engine/index.ts';
import { createEconomy, type HitRarity } from './economy.ts';
import { EconStateSchema, type EconState } from './state.ts';

const cards = cardsJson as Card[];
const data = economyJson as unknown as EconomyData;
const game = gameJson as Game;
const types = typesJson as TypeChart;
const ctx = createCtx(cards, types, game.rules);
const make = (change: Partial<EconomyData> = {}, list = cards) => createEconomy({ ...data, ...change }, list, game.rules, ctx.review);
const eco = make();
const PACK = data.packs[0];
const SHOP = data.shops[0];
const card = (id: string) => cards.find((c) => c.id === id)!;
const of = (rarity: string, n = 0) => cards.filter((c) => c.rarity === rarity)[n];
const total = (d: Record<string, number>) => Object.values(d).reduce((a, b) => a + b, 0);

const starterDeck = Object.fromEntries(game.starter.deck.map((e) => [e.card, e.count]));
const starterAll = { ...starterDeck };
for (const e of game.starter.extras) starterAll[e.card] = (starterAll[e.card] ?? 0) + e.count;
const fresh = (change: Partial<EconState> = {}): EconState => ({ ...eco.start(starterAll, { name: 'A', cards: starterDeck }, 7), ...change });
const holding = (counts: Record<string, number>, change: Partial<EconState> = {}) =>
  fresh({ collection: Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, seen: true as const }])), decks: [{ name: 'A', cards: {} }], ...change });

describe('packs', () => {
  it('open the same five cards for the same seed', () => {
    for (let seed = 0; seed < 200; seed++) expect(eco.openPack(PACK.id, seed, 3)).toEqual(eco.openPack(PACK.id, seed, 3));
    const different = new Set(Array.from({ length: 50 }, (_, seed) => eco.openPack(PACK.id, seed).cards.join()));
    expect(different.size).toBeGreaterThan(40);
  });
  it('hold 3 commons, 1 uncommon and 1 hit, all from the pack sets', () => {
    for (const p of data.packs) for (let seed = 0; seed < 100; seed++) {
      const o = eco.openPack(p.id, seed);
      expect(o.cards.map((id) => card(id).rarity)).toEqual(['common', 'common', 'common', 'uncommon', o.hit]);
      expect(o.cards.every((id) => p.sets.includes(card(id).setId))).toBe(true);
      expect(new Set(o.cards).size).toBe(5);
    }
  });
  it('match the listed hit odds within 1% over 10,000 seeds', () => {
    for (const p of data.packs) {
      const seen: Record<string, number> = {};
      for (let seed = 0; seed < 10_000; seed++) { const { hit } = eco.openPack(p.id, seed * 7919); seen[hit] = (seen[hit] ?? 0) + 1; }
      for (const [r, odds] of Object.entries(p.hitOdds)) expect(Math.abs((seen[r] ?? 0) / 10_000 - odds)).toBeLessThan(0.01);
    }
  });
  it('fire pity on exactly the 10th miss, never before', () => {
    expect(PACK.pityEvery).toBe(10);
    for (let pity = 0; pity < 9; pity++) expect(eco.openPack(PACK.id, 5, pity).forced).toBe(false);
    for (let seed = 0; seed < 300; seed++) {
      const o = eco.openPack(PACK.id, seed, 9);
      expect([o.forced, ['ultra', 'secret'].includes(o.hit), o.pity]).toEqual([true, true, 0]);
    }
  });
  it('count misses up and reset on ultra or better', () => {
    for (let seed = 0; seed < 300; seed++) { const o = eco.openPack(PACK.id, seed, 4); expect(o.pity).toBe(['ultra', 'secret'].includes(o.hit) ? 0 : 5); }
  });
  it('never go more than 9 packs without an ultra when bought in a row', () => {
    const r = eco.buyPacks(fresh({ money: 1e6 }), PACK.id, 300);
    if (!r.ok) throw new Error(r.reason);
    let dry = 0;
    for (const p of r.packs) { dry = ['ultra', 'secret'].includes(p.hit) ? 0 : dry + 1; expect(dry).toBeLessThan(10); }
  });
  it('show live odds that add up to 1, with pity applied', () => {
    const sum = (o: Record<HitRarity, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    expect(eco.liveOdds(PACK.id, 0)).toEqual(PACK.hitOdds);
    const due = eco.liveOdds(PACK.id, 9);
    expect([due.rare, due.holo]).toEqual([0, 0]);
    expect(sum(due)).toBeCloseTo(1);
  });
  it('charge, fill the collection, mark new cards, and log a replayable pull', () => {
    const s = fresh({ money: 250 });
    const r = eco.buyPacks(s, PACK.id, 2);
    if (!r.ok) throw new Error(r.reason);
    expect([r.state.money, r.state.packsOpened, r.state.pulls.length]).toEqual([50, 2, 2]);
    expect(r.state.pulls.every(eco.verifyPull)).toBe(true);
    expect(eco.verifyPull({ ...r.state.pulls[0], rng: r.state.pulls[0].rng + 1 })).toBe(false);
    const marks = r.packs.flatMap((p) => p.cards);
    const owned = new Set(Object.keys(s.collection));
    for (const m of marks) { expect(m.isNew).toBe(!owned.has(m.id)); owned.add(m.id); }
    expect(EconStateSchema.parse(r.state)).toEqual(r.state);
    expect(eco.buyPacks(r.state, PACK.id)).toEqual({ ok: false, reason: 'You need 50 more coins.' });
  });
});

describe('prices', () => {
  it('derive from rarity, with single-card overrides', () => {
    const plain = cards.find((c) => c.rarity === 'common' && !data.cardValue[c.id])!;
    expect(eco.value(plain.id)).toBe(data.rarityValue.common);
    const [id, v] = Object.entries(data.cardValue)[0];
    expect(eco.value(id)).toBe(v);
    expect(make({ cardValue: { [plain.id]: 77 } }).value(plain.id)).toBe(77);
    expect(() => make({ rarityValue: {} }).value(plain.id)).toThrow('has no value');
    expect(() => eco.value('nope')).toThrow('Unknown card');
  });
  it('pay 40% normally and 70% for wanted cards', () => {
    const s = fresh();
    const wanted = SHOP.wants[0];
    const other = of('holo').id;
    expect(eco.sellValue(s, wanted, SHOP.id)).toBe(Math.round(eco.value(wanted) * 0.7));
    expect(eco.sellValue(s, other, SHOP.id)).toBe(Math.round(eco.value(other) * 0.4));
    expect(eco.sellValue({ ...s, market: {} }, wanted, SHOP.id)).toBe(Math.round(eco.value(wanted) * 0.7));
  });
});

describe('selling', () => {
  const id = of('uncommon').id;
  it('never goes below what saved decks use, and reports what it blocked', () => {
    const s = holding({ [id]: 5 }, { money: 0, decks: [{ name: 'A', cards: { [id]: 2 } }, { name: 'B', cards: { [id]: 3 } }] });
    const r = eco.sellDupes(s, SHOP.id, Array(5).fill(id));
    expect(r.lines).toEqual([{ cardId: id, sold: 2, blocked: 3, each: eco.sellValue(s, id, SHOP.id), total: 2 * eco.sellValue(s, id, SHOP.id), wanted: eco.isWanted(s, SHOP.id, id) }]);
    expect([r.state.collection[id].count, r.state.money, r.blocked]).toEqual([3, r.coins, 3]);
  });
  it('caps the reserve at 4, and at 1 for one-per-deck cards', () => {
    const ace = cards.find(isAce)!.id;
    const s = holding({ [id]: 9, [ace]: 3 }, { decks: [{ name: 'A', cards: { [id]: 9, [ace]: 3 } }] });
    expect([eco.deckReserve(s, id), eco.deckReserve(s, ace)]).toEqual([4, 1]);
    expect(eco.sellDupes(s, SHOP.id, [...Array(9).fill(id), ...Array(3).fill(ace)]).lines.map((l) => l.sold)).toEqual([5, 2]);
  });
  it('"all dupes" keeps a pair and leaves energy alone', () => {
    const energy = cards.find((c) => c.basicEnergy)!.id;
    const s = holding({ [id]: 5, [energy]: 40 });
    expect(eco.allDupes(s)).toEqual(Array(3).fill(id));
    expect(eco.sellDupes(s, SHOP.id, [energy])).toMatchObject({ coins: 0, blocked: 1 });
    expect(eco.dupesOf(s, of('rare').id)).toBe(0);
  });
  it('keeps a sold-out card marked as seen', () => {
    expect(eco.sellDupes(holding({ [id]: 1 }), SHOP.id, [id]).state.collection[id]).toEqual({ count: 0, seen: true });
  });
});

describe('shelves', () => {
  it('restock the same for the same seed, and differ for another', () => {
    const s = fresh({ shipmentIndex: 3 });
    expect(eco.restock(s, SHOP.id, 99)).toEqual(eco.restock(s, SHOP.id, 99));
    expect(eco.restock(s, SHOP.id, 99)).not.toEqual(eco.restock(s, SHOP.id, 100));
  });
  it('hold 8 different cards, 5 of them from the specialty types', () => {
    for (const d of data.shops) for (let seed = 0; seed < 50; seed++) {
      const ids = eco.restock(fresh({ shipmentIndex: 1 }), d.id, seed).stock.map((x) => x.cardId);
      expect(new Set(ids).size).toBe(8);
      expect(ids.slice(0, 5).every((x) => card(x).types.some((t) => d.specialtyTypes.includes(t)))).toBe(true);
      expect(ids.some((x) => card(x).rarity === null)).toBe(false);
    }
  });
  it('want 3 specialty cards, leaning toward ones you own two of', () => {
    const pool = cards.filter((c) => c.rarity && c.types.some((t) => SHOP.specialtyTypes.includes(t)));
    const mine = pool.slice(0, 5).map((c) => c.id);
    const s = holding(Object.fromEntries(mine.map((x) => [x, 3])), { shipmentIndex: 1 });
    let hits = 0;
    for (let seed = 0; seed < 400; seed++) {
      const { wants } = eco.restock(s, SHOP.id, seed);
      expect(new Set(wants).size).toBe(3);
      expect(wants.every((x) => pool.some((c) => c.id === x))).toBe(true);
      hits += wants.filter((x) => mine.includes(x)).length;
    }
    expect(hits / 1200).toBeGreaterThan((2 * mine.length) / pool.length);
    expect(eco.restock(fresh(), SHOP.id, 1).wants).toEqual(SHOP.wants);
  });
  it('sell one copy of each single at the marked-up price', () => {
    const s = fresh({ money: 5000 });
    const id = s.market[SHOP.id].stock[0].cardId;
    const r = eco.buySingle(s, SHOP.id, id);
    if (!r.ok) throw new Error(r.reason);
    expect(r.price).toBe(Math.ceil(eco.value(id) * SHOP.markup));
    expect([r.state.money, eco.owned(r.state, id)]).toEqual([5000 - r.price, eco.owned(s, id) + 1]);
    expect(eco.buySingle(r.state, SHOP.id, id)).toMatchObject({ ok: false, reason: 'That one is sold.' });
    expect(eco.buySingle({ ...s, money: 0 }, SHOP.id, id)).toMatchObject({ ok: false });
    expect(eco.buySingle(s, SHOP.id, 'nope')).toMatchObject({ ok: false, reason: 'That card is not on the shelf.' });
  });
  it('always carry energy for their types', () => {
    const [e] = eco.energyFor(SHOP.id);
    const s = fresh({ money: data.energyBundle.price });
    const r = eco.buyEnergy(s, SHOP.id, e.id);
    if (!r.ok) throw new Error(r.reason);
    expect([r.state.money, eco.owned(r.state, e.id) - eco.owned(s, e.id)]).toEqual([0, data.energyBundle.count]);
    expect(eco.buyEnergy(r.state, SHOP.id, e.id).ok).toBe(false);
    expect(eco.buyEnergy(s, SHOP.id, of('common').id)).toMatchObject({ ok: false, reason: 'This shop does not carry that energy.' });
  });
});

describe('order desk', () => {
  const unseen = of('secret').id;
  it('rejects a card you have never seen', () => {
    const s = fresh({ money: 5000 });
    expect(eco.orderable(s).some((c) => c.id === unseen)).toBe(false);
    expect(eco.placeOrder(s, SHOP.id, unseen)).toEqual({ ok: false, reason: 'You can only order cards you have seen.' });
    expect(eco.placeOrder(s, SHOP.id, 'nope').ok).toBe(false);
  });
  it('charges 1.5x, then delivers on the next shipment', () => {
    const s = eco.discover(fresh({ money: 5000 }), [unseen, unseen]);
    expect(eco.discover(s, [unseen])).toBe(s);
    const r = eco.placeOrder(s, SHOP.id, unseen);
    if (!r.ok) throw new Error(r.reason);
    expect(r.price).toBe(Math.ceil(eco.value(unseen) * 1.5));
    expect(r.state.orders).toEqual([{ cardId: unseen, dueShipment: data.orderDelay }]);
    expect(eco.deliverOrders(r.state).delivered).toEqual([]);
    const t = eco.tick(r.state);
    expect([t.delivered, eco.owned(t.state, unseen), t.state.orders, t.state.shipmentIndex]).toEqual([[unseen], 1, [], 1]);
    expect(eco.placeOrder({ ...s, money: 1 }, SHOP.id, unseen).ok).toBe(false);
  });
  it('lists cards from a shelf once you have visited it', () => {
    const s = eco.visit(fresh(), SHOP.id);
    for (const x of s.market[SHOP.id].stock) expect(s.discovered).toContain(x.cardId);
  });
});

describe('duel rewards', () => {
  const p = data.payouts;
  it('pay first clears, then rematches by difficulty, with a bonus from the third win in a row', () => {
    expect(eco.rewardFor(true, 'easy', { firstClear: true, streak: 0 })).toEqual({ base: p.firstClear, bonus: 0, total: p.firstClear, streak: 1 });
    for (const d of ['easy', 'normal', 'hard'] as const) expect(eco.rewardFor(true, d, { firstClear: false, streak: 1 }).total).toBe(p.rematch[d]);
    expect(eco.rewardFor(true, 'hard', { firstClear: false, streak: 2 })).toEqual({ base: p.rematch.hard, bonus: Math.round(p.rematch.hard * 0.25), total: Math.round(p.rematch.hard * 1.25), streak: 3 });
    expect(eco.rewardFor(false, 'hard', { firstClear: true, streak: 9 })).toEqual({ base: 0, bonus: 0, total: 0, streak: 0 });
  });
  it('book the duel: coins, cards seen, and a shipment only for wins', () => {
    const s = fresh({ money: 0 });
    const id = of('ultra').id;
    const win = eco.finishDuel(s, { won: true, deckId: 'd', difficulty: 'easy', seen: [id, 'nope'] });
    expect(win.state).toMatchObject({ money: p.firstClear, wins: 1, streak: 1, shipmentIndex: 1, cleared: ['d'] });
    expect(win.state.discovered).toContain(id);
    const again = eco.finishDuel(win.state, { won: true, deckId: 'd', difficulty: 'easy', seen: [] });
    expect([again.reward.base, again.state.cleared]).toEqual([p.rematch.easy, ['d']]);
    expect(eco.finishDuel(again.state, { won: false, deckId: 'd', difficulty: 'easy', seen: [] }).state).toMatchObject({ losses: 1, streak: 0, shipmentIndex: 2 });
    expect(eco.finishDuel(again.state, { won: false, draw: true, deckId: 'd', difficulty: 'easy', seen: [] }).state).toMatchObject({ losses: 0, streak: 2 });
  });
});

describe('deck help', () => {
  const legal = (deck: Record<string, number>, s: EconState) => {
    expect(total(deck)).toBe(60);
    expect(deckProblems(ctx, Object.entries(deck).flatMap(([id, n]) => Array<string>(n).fill(id)))).toEqual([]);
    for (const [id, n] of Object.entries(deck)) expect(n).toBeLessThanOrEqual(eco.owned(s, id));
  };
  it('builds a legal 60 from a starter collection', () => {
    const s = fresh();
    const r = eco.buildDeckFromOwned(s, 'tarn', 'kiln');
    if (!r.ok) throw new Error(r.reason);
    legal(r.deck, s);
  });
  it('builds a legal 60 for every pair of types from a full collection, with evolution lines intact', () => {
    const s = holding(Object.fromEntries(cards.map((c) => [c.id, c.basicEnergy ? 30 : 4])));
    const ids = types.types.filter((t) => !t.wildcard).map((t) => t.id);
    for (const a of ids) for (const b of ids) if (a !== b) {
      const r = eco.buildDeckFromOwned(s, a, b);
      if (!r.ok) throw new Error(r.reason);
      legal(r.deck, s);
      const names = Object.keys(r.deck).map((id) => card(id).name);
      for (const id of Object.keys(r.deck)) if (card(id).evolvesFrom) expect(names).toContain(card(id).evolvesFrom);
    }
  });
  it('explains when it cannot', () => {
    expect(eco.buildDeckFromOwned(holding({ [of('common').id]: 4 }), 'kiln', 'tarn')).toMatchObject({ ok: false, reason: expect.stringContaining('only 4 cards') });
    expect(eco.buildDeckFromOwned(holding({ 'kiln-energy': 60 }), 'kiln', 'tarn')).toMatchObject({ ok: false, reason: expect.stringContaining('no basic creature') });
  });
  it('lists what a deck is missing', () => {
    const a = of('common').id, b = of('rare').id;
    expect(eco.missing(holding({ [a]: 3 }), { [a]: 2, [b]: 2 })).toEqual([{ id: b, n: 2 }]);
  });
});

it('unknown packs and shops fail loudly', () => {
  expect(() => eco.openPack('nope', 1)).toThrow('Unknown pack');
  expect(() => eco.buyPrice(of('common').id, 'nope')).toThrow('Unknown shop');
});
it('the core loop pays: after a first clear you can afford at least two packs', () => {
  expect(data.startMoney + data.payouts.firstClear).toBeGreaterThanOrEqual(2 * Math.max(...data.packs.map((p) => p.price)));
});
