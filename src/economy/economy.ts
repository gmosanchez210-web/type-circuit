/**
 * Money, packs, shops and orders. Pure: every function takes a state and returns a new one.
 * All numbers come from content/economy.json.
 */
import { CREATURE_KIND, type Card, type EconomyData, type Rules } from '../content/schema.ts';
import { isAce } from '../engine/queries.ts';
import { type HasRng, fork, next } from '../engine/rng.ts';
import type { EconState, Pull } from './state.ts';

export type Fail = { ok: false; reason: string };
export type Done<T = object> = { ok: true; state: EconState } & T;
export type HitRarity = 'rare' | 'holo' | 'ultra' | 'secret';
const HITS: HitRarity[] = ['rare', 'holo', 'ultra', 'secret'];
const TOP: HitRarity[] = ['ultra', 'secret'];
const PULL_LOG = 100;

export interface SaleLine { cardId: string; sold: number; blocked: number; each: number; total: number; wanted: boolean }
export interface Reward { base: number; bonus: number; total: number; streak: number }

const no = (reason: string): Fail => ({ ok: false, reason });
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const pick = <T>(rng: HasRng, list: T[]): T => list[Math.floor(next(rng) * list.length)];

function weighted<T>(rng: HasRng, list: T[], weight: (x: T) => number): T {
  let roll = next(rng) * sum(list.map(weight));
  return list.find((x) => (roll -= weight(x)) < 0) ?? list[list.length - 1];
}
/** Up to n different items, likelier ones first drawn more often. */
function sample<T>(rng: HasRng, list: T[], n: number, weight: (x: T) => number): T[] {
  const pool = list.filter((x) => weight(x) > 0);
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const x = weighted(rng, pool, weight);
    out.push(x);
    pool.splice(pool.indexOf(x), 1);
  }
  return out;
}

export function createEconomy(data: EconomyData, cards: Card[], rules: Rules, review: Record<string, string[]>) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const card = (id: string) => { const c = byId.get(id); if (!c) throw new Error(`Unknown card ${id}`); return c; };
  const pack = (id: string) => { const p = data.packs.find((x) => x.id === id); if (!p) throw new Error(`Unknown pack ${id}`); return p; };
  const shop = (id: string) => { const s = data.shops.find((x) => x.id === id); if (!s) throw new Error(`Unknown shop ${id}`); return s; };
  const tradable = (c: Card) => c.rarity !== null;
  const owned = (s: EconState, id: string) => s.collection[id]?.count ?? 0;

  // ---- Prices
  /** The one place a card gets a price. */
  const value = (id: string): number => {
    const c = card(id);
    const v = data.cardValue[id] ?? (c.rarity === null ? undefined : data.rarityValue[c.rarity]);
    if (v === undefined) throw new Error(`${id} has no value`);
    return v;
  };
  const wants = (s: EconState, shopId: string) => s.market[shopId]?.wants ?? shop(shopId).wants;
  const isWanted = (s: EconState, shopId: string, id: string) => wants(s, shopId).includes(id);
  /** What a shop pays for one copy. */
  const sellValue = (s: EconState, id: string, shopId: string) =>
    Math.max(1, Math.round(value(id) * (isWanted(s, shopId, id) ? data.sell.wanted : data.sell.normal)));
  const buyPrice = (id: string, shopId: string) => Math.ceil(value(id) * shop(shopId).markup);
  const orderPrice = (id: string, shopId: string) => Math.ceil(value(id) * shop(shopId).orderMarkup);

  // ---- Collection
  const discover = (s: EconState, ids: string[]): EconState => {
    const fresh = [...new Set(ids)].filter((id) => !s.discovered.includes(id));
    return fresh.length ? { ...s, discovered: [...s.discovered, ...fresh] } : s;
  };
  const gain = (s: EconState, ids: string[]): EconState => {
    const collection = { ...s.collection };
    for (const id of ids) collection[id] = { count: (collection[id]?.count ?? 0) + 1, seen: true };
    return discover({ ...s, collection }, ids);
  };
  const copyLimit = (c: Card) => (c.basicEnergy ? Infinity : isAce(c) ? 1 : rules.copies);
  /** Copies your saved decks need. Selling never goes below this. */
  const deckReserve = (s: EconState, id: string) =>
    Math.min(copyLimit(card(id)), Math.max(0, ...s.decks.map((d) => d.cards[id] ?? 0)));
  /** Copies "sell all dupes" would sell. Basic energy is never a dupe. */
  const dupesOf = (s: EconState, id: string) =>
    (tradable(card(id)) ? Math.max(0, owned(s, id) - Math.max(deckReserve(s, id), Math.min(data.keepCopies, copyLimit(card(id))))) : 0);
  const allDupes = (s: EconState): string[] =>
    Object.keys(s.collection).filter((id) => byId.has(id)).flatMap((id) => Array<string>(dupesOf(s, id)).fill(id));

  // ---- Packs
  const poolOf = (p: EconomyData['packs'][number], rarity: string) => cards.filter((c) => p.sets.includes(c.setId) && c.rarity === rarity);
  const pityDue = (packId: string, pity: number) => pity + 1 >= pack(packId).pityEvery;
  /** Chance of each hit rarity for the next pack, with pity applied. */
  const liveOdds = (packId: string, pity: number): Record<HitRarity, number> => {
    const o = pack(packId).hitOdds;
    if (!pityDue(packId, pity)) return { ...o };
    const top = o.ultra + o.secret;
    return { rare: 0, holo: 0, ultra: o.ultra / top, secret: o.secret / top };
  };
  /** Same pack, RNG state and pity always give the same five cards. */
  const openPack = (packId: string, rngState: number, pity = 0) => {
    const p = pack(packId);
    const rng: HasRng = { rng: rngState >>> 0 };
    // Pity is settled first, so a guaranteed pack never depends on luck.
    const forced = pityDue(packId, pity);
    const odds = liveOdds(packId, pity);
    const hit = weighted(rng, HITS, (r) => odds[r]);
    const ids = p.slots.flatMap(({ n, pool }) => (pool === 'hit' ? [pick(rng, poolOf(p, hit)).id] : sample(rng, poolOf(p, pool), n, () => 1).map((c) => c.id)));
    const pull: Pull = { packId, rng: rngState >>> 0, pity, cards: ids };
    return { cards: ids, hit, forced, pity: TOP.includes(hit) ? 0 : pity + 1, rng: rng.rng, pull };
  };
  /** Re-opens a logged pack and checks it gives the same cards. */
  const verifyPull = (p: Pull) => openPack(p.packId, p.rng, p.pity).cards.join() === p.cards.join();
  const buyPacks = (s: EconState, packId: string, n = 1): Fail | Done<{ packs: { cards: { id: string; isNew: boolean }[]; hit: HitRarity; forced: boolean }[] }> => {
    const cost = pack(packId).price * n;
    if (s.money < cost) return no(`You need ${cost - s.money} more coins.`);
    let state: EconState = { ...s, money: s.money - cost };
    const packs = [];
    for (let i = 0; i < n; i++) {
      const o = openPack(packId, state.seed, state.pity[packId] ?? 0);
      const mark: { id: string; isNew: boolean }[] = [];
      for (const id of o.cards) { mark.push({ id, isNew: !state.collection[id] }); state = gain(state, [id]); }
      state = {
        ...state, seed: o.rng, packsOpened: state.packsOpened + 1, pity: { ...state.pity, [packId]: o.pity },
        pulls: [...state.pulls, o.pull].slice(-PULL_LOG),
      };
      packs.push({ cards: mark, hit: o.hit, forced: o.forced });
    }
    return { ok: true, state, packs };
  };

  // ---- Shops
  /** Eight singles and three wanted cards. Same state and seed, same shelf. */
  const restock = (s: EconState, shopId: string, shipmentSeed: number): EconState['market'][string] => {
    const def = shop(shopId);
    const rng: HasRng = { rng: shipmentSeed >>> 0 };
    const mine = (c: Card) => c.types.some((t) => def.specialtyTypes.includes(t));
    const weight = (c: Card) => data.stock.weights[c.rarity!] ?? 0;
    const pool = cards.filter((c) => tradable(c) && !review[c.id].length);
    const special = sample(rng, pool.filter(mine), Math.min(data.stock.specialty, def.stockSize), weight);
    const rest = sample(rng, pool.filter((c) => !special.includes(c)), def.stockSize - special.length, weight);
    const wanted = s.shipmentIndex === 0 ? def.wants
      : sample(rng, pool.filter(mine), def.wants.length, (c) => (owned(s, c.id) >= 2 ? data.stock.wantOwned : 1)).map((c) => c.id);
    return { stock: [...special, ...rest].map((c) => ({ cardId: c.id, sold: false })), wants: wanted };
  };
  const shipmentSeed = (s: EconState, shopIndex: number) => fork(s.worldSeed, s.shipmentIndex * data.shops.length + shopIndex).rng;
  const restockAll = (s: EconState): EconState => ({ ...s, market: Object.fromEntries(data.shops.map((d, i) => [d.id, restock(s, d.id, shipmentSeed(s, i))])) });
  /** Marks a shop's shelf and wanted list as seen, so its cards can be ordered later. */
  const visit = (s: EconState, shopId: string) => discover(s, [...s.market[shopId].stock.map((x) => x.cardId), ...wants(s, shopId)]);

  const deliverOrders = (s: EconState): { state: EconState; delivered: string[] } => {
    const due = s.orders.filter((o) => o.dueShipment <= s.shipmentIndex).map((o) => o.cardId);
    return { state: gain({ ...s, orders: s.orders.filter((o) => o.dueShipment > s.shipmentIndex) }, due), delivered: due };
  };
  /** A new shipment: orders arrive and every shelf changes. */
  const tick = (s: EconState) => {
    const { state, delivered } = deliverOrders({ ...s, shipmentIndex: s.shipmentIndex + 1 });
    return { state: restockAll(state), delivered };
  };

  const buySingle = (s: EconState, shopId: string, id: string): Fail | Done<{ price: number }> => {
    const at = s.market[shopId].stock.findIndex((x) => x.cardId === id);
    if (at < 0) return no('That card is not on the shelf.');
    if (s.market[shopId].stock[at].sold) return no('That one is sold.');
    const price = buyPrice(id, shopId);
    if (s.money < price) return no(`You need ${price - s.money} more coins.`);
    const stock = s.market[shopId].stock.map((x, i) => (i === at ? { ...x, sold: true } : x));
    return { ok: true, price, state: gain({ ...s, money: s.money - price, market: { ...s.market, [shopId]: { ...s.market[shopId], stock } } }, [id]) };
  };
  /** Basic energy matching the shop's specialty is always available. */
  const energyFor = (shopId: string) => cards.filter((c) => c.basicEnergy && shop(shopId).specialtyTypes.includes(c.types[0]));
  const buyEnergy = (s: EconState, shopId: string, id: string): Fail | Done => {
    if (!energyFor(shopId).some((c) => c.id === id)) return no('This shop does not carry that energy.');
    const { count, price } = data.energyBundle;
    if (s.money < price) return no(`You need ${price - s.money} more coins.`);
    return { ok: true, state: gain({ ...s, money: s.money - price }, Array<string>(count).fill(id)) };
  };

  /** Sells the listed copies (repeat an id to sell more). Copies your decks need are blocked, the rest go through. */
  const sellDupes = (s: EconState, shopId: string, ids: string[]): Done<{ lines: SaleLine[]; coins: number; blocked: number }> => {
    const asked = new Map<string, number>();
    for (const id of ids) asked.set(id, (asked.get(id) ?? 0) + 1);
    const collection = { ...s.collection };
    const lines = [...asked].map(([id, n]): SaleLine => {
      const free = tradable(card(id)) ? Math.max(0, owned(s, id) - deckReserve(s, id)) : 0;
      const sold = Math.min(n, free);
      const each = tradable(card(id)) ? sellValue(s, id, shopId) : 0;
      if (sold) collection[id] = { count: owned(s, id) - sold, seen: true };
      return { cardId: id, sold, blocked: n - sold, each, total: sold * each, wanted: isWanted(s, shopId, id) };
    });
    const coins = sum(lines.map((l) => l.total));
    return { ok: true, state: { ...s, collection, money: s.money + coins }, lines, coins, blocked: sum(lines.map((l) => l.blocked)) };
  };

  // ---- Order desk
  /** Everything you have seen that can be ordered. */
  const orderable = (s: EconState) => cards.filter((c) => tradable(c) && !review[c.id].length && s.discovered.includes(c.id));
  const placeOrder = (s: EconState, shopId: string, id: string): Fail | Done<{ price: number; dueShipment: number }> => {
    if (!byId.has(id) || !orderable(s).some((c) => c.id === id)) return no('You can only order cards you have seen.');
    const price = orderPrice(id, shopId);
    if (s.money < price) return no(`You need ${price - s.money} more coins.`);
    const dueShipment = s.shipmentIndex + data.orderDelay;
    return { ok: true, price, dueShipment, state: { ...s, money: s.money - price, orders: [...s.orders, { cardId: id, dueShipment }] } };
  };

  // ---- Duels
  const rewardFor = (won: boolean, difficulty: 'easy' | 'normal' | 'hard', g: { firstClear: boolean; streak: number }): Reward => {
    if (!won) return { base: 0, bonus: 0, total: 0, streak: 0 };
    const p = data.payouts;
    const streak = g.streak + 1;
    const base = g.firstClear ? p.firstClear : p.rematch[difficulty];
    const bonus = streak >= p.streakAt ? Math.round(base * p.streakBonus) : 0;
    return { base, bonus, total: base + bonus, streak };
  };
  /** Books a finished duel: coins, streak, the cards you saw, and a shipment if you won. */
  const finishDuel = (s: EconState, d: { won: boolean; draw?: boolean; deckId: string; difficulty: 'easy' | 'normal' | 'hard'; seen: string[] }) => {
    const reward = rewardFor(d.won, d.difficulty, { firstClear: !s.cleared.includes(d.deckId), streak: s.streak });
    let state = discover({
      ...s, money: s.money + reward.total, streak: d.draw ? s.streak : reward.streak,
      wins: s.wins + (d.won ? 1 : 0), losses: s.losses + (d.won || d.draw ? 0 : 1),
      cleared: d.won && !s.cleared.includes(d.deckId) ? [...s.cleared, d.deckId] : s.cleared,
    }, d.seen.filter((id) => byId.has(id)));
    let delivered: string[] = [];
    if (d.won) ({ state, delivered } = tick(state));
    return { state, reward, delivered };
  };

  // ---- Decks
  /** Cards a deck lists that you do not own enough of. */
  const missing = (s: EconState, deck: Record<string, number>) =>
    Object.entries(deck).map(([id, n]) => ({ id, n: n - owned(s, id) })).filter((x) => x.n > 0);

  /** A legal deck from cards you own, built around two types. */
  const buildDeckFromOwned = (s: EconState, typeA: string, typeB: string): Fail | { ok: true; deck: Record<string, number> } => {
    const deck: Record<string, number> = {};
    const mine = cards.filter((c) => owned(s, c.id) > 0 && !review[c.id].length);
    const size = () => sum(Object.values(deck));
    const named = (name: string) => sum(mine.filter((c) => c.name === name).map((c) => deck[c.id] ?? 0));
    const add = (c: Card, n: number) => {
      const room = Math.min(n, owned(s, c.id) - (deck[c.id] ?? 0), copyLimit(c) - named(c.name), rules.deckSize - size());
      const ace = isAce(c) && Object.keys(deck).some((id) => isAce(card(id)));
      if (room > 0 && !ace) deck[c.id] = (deck[c.id] ?? 0) + room;
    };
    const wantsType = (c: Card) => c.types.some((t) => t === typeA || t === typeB);
    const creatures = mine.filter((c) => c.kind === CREATURE_KIND);
    const costFits = (c: Card) => c.attacks.some((a) => a.cost.every((t) => t === typeA || t === typeB || !cards.some((e) => e.basicEnergy && e.types[0] === t)));
    const power = (c: Card) => (c.hp ?? 0) + Math.max(0, ...c.attacks.map((a) => a.damage)) + c.abilities.length * 20;
    const target = Math.round(rules.deckSize * 0.4);
    // Whole evolution lines first, strongest final form first.
    const line = (c: Card): Card[] => { const from = c.evolvesFrom && creatures.find((x) => x.name === c.evolvesFrom); return from ? [...line(from), c] : [c]; };
    const lines = creatures.filter((c) => wantsType(c) && costFits(c)).map(line).filter((l) => l[0].stage === 'basic')
      .sort((a, b) => power(b[b.length - 1]) + b.length * 15 - power(a[a.length - 1]) - a.length * 15);
    for (const l of lines) if (size() < target) l.forEach((c, i) => add(c, rules.copies - i));
    for (const c of creatures.filter((x) => x.stage === 'basic' && costFits(x)).sort((a, b) => power(b) - power(a))) if (size() < target) add(c, 2);
    // Trainers: supporters, then items, then the rest. Stadiums and tools stay few.
    const order = { supporter: 0, item: 1, tool: 2, stadium: 3 };
    const usable = (c: Card) => { const t = JSON.stringify(c.effects).match(/"type":"([^"]+)"/)?.[1]; return !t || t === typeA || t === typeB; };
    const spells = Math.round(rules.deckSize * 0.3);
    const creaturesIn = size();
    for (const c of mine.filter((x) => x.kind === 'trainer' && usable(x)).sort((a, b) => order[a.trainerType!] - order[b.trainerType!])) {
      if (size() < creaturesIn + spells) add(c, Math.min(creaturesIn + spells - size(), c.trainerType === 'supporter' ? 4 : c.trainerType === 'item' ? 3 : 2));
    }
    // Energy in proportion to the creatures chosen, then anything legal to reach the full size.
    const energy = mine.filter((c) => c.basicEnergy);
    const share = (t: string) => sum(Object.entries(deck).filter(([id]) => card(id).types.includes(t) && card(id).kind === CREATURE_KIND).map(([, n]) => n));
    const left = rules.deckSize - size();
    const total = Math.max(1, share(typeA) + share(typeB));
    for (const t of [typeA, typeB]) { const e = energy.find((c) => c.types[0] === t); if (e) add(e, Math.round((left * share(t)) / total)); }
    for (const c of [...energy.filter(wantsType), ...creatures.filter((x) => x.stage === 'basic'), ...mine.filter((x) => x.kind === 'trainer'), ...energy]) add(c, rules.deckSize);
    if (!Object.keys(deck).some((id) => card(id).stage === 'basic')) return no('You own no basic creature to build around.');
    if (size() < rules.deckSize) return no(`You own only ${size()} cards that can go together. A deck needs ${rules.deckSize}.`);
    return { ok: true, deck };
  };

  /** Economy fields for a brand new save. */
  const start = (collection: Record<string, number>, deck: { name: string; cards: Record<string, number> }, seed: number): EconState => restockAll({
    money: data.startMoney, collection: Object.fromEntries(Object.entries(collection).map(([id, count]) => [id, { count, seen: true as const }])),
    packsOpened: 0, pity: {}, wins: 0, losses: 0, streak: 0, shipmentIndex: 0, orders: [], discovered: Object.keys(collection),
    decks: [deck], activeDeck: 0, cleared: [], market: {}, worldSeed: seed, seed, pulls: [],
  });

  return {
    data, value, sellValue, buyPrice, orderPrice, isWanted, wants, owned, deckReserve, dupesOf, allDupes, discover, gain, liveOdds, pityDue, openPack,
    verifyPull, buyPacks, restock, restockAll, visit, tick, deliverOrders, buySingle, energyFor, buyEnergy, sellDupes, orderable, placeOrder,
    rewardFor, finishDuel, missing, buildDeckFromOwned, start,
  };
}
export type Economy = ReturnType<typeof createEconomy>;
