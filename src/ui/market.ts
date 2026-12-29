/** Where to get a card you are missing, and what a whole shopping list costs. */
import type { Card } from '../content/schema.ts';
import type { Economy } from '../economy/index.ts';
import type { Save } from './save.ts';

export interface Offer { id: string; from: 'shelf' | 'energy' | 'order'; shopId: string; price: number }
export interface Plan { offers: Offer[]; total: number; /** Cards nobody will sell you until you have seen them. */ unseen: string[] }

/** The cheapest way to get one card right now, or null if you have never seen it. */
export function bestOffer(eco: Economy, save: Save, card: Card, skip: Set<string> = new Set()): Offer | null {
  const shops = eco.data.shops;
  const cheapest = (list: Offer[]) => list.sort((a, b) => a.price - b.price)[0] ?? null;
  if (card.basicEnergy) {
    return cheapest(shops.filter((s) => eco.energyFor(s.id).some((c) => c.id === card.id)).map((s) => ({ id: card.id, from: 'energy' as const, shopId: s.id, price: eco.data.energyBundle.price })));
  }
  const shelf = shops.filter((s) => !skip.has(`${s.id} ${card.id}`) && save.market[s.id]?.stock.some((x) => x.cardId === card.id && !x.sold));
  if (shelf.length) return cheapest(shelf.map((s) => ({ id: card.id, from: 'shelf' as const, shopId: s.id, price: eco.buyPrice(card.id, s.id) })));
  if (!eco.orderable(save).some((c) => c.id === card.id)) return null;
  return cheapest(shops.map((s) => ({ id: card.id, from: 'order' as const, shopId: s.id, price: eco.orderPrice(card.id, s.id) })));
}

export function planMissing(eco: Economy, save: Save, deck: Record<string, number>, cardOf: (id: string) => Card): Plan {
  const plan: Plan = { offers: [], total: 0, unseen: [] };
  const taken = new Set<string>();
  for (const { id, n } of eco.missing(save, deck)) {
    const card = cardOf(id);
    const times = card.basicEnergy ? Math.ceil(n / eco.data.energyBundle.count) : n;
    for (let i = 0; i < times; i++) {
      const offer = bestOffer(eco, save, card, taken);
      if (!offer) { plan.unseen.push(id); break; }
      if (offer.from === 'shelf') taken.add(`${offer.shopId} ${id}`);
      plan.offers.push(offer);
      plan.total += offer.price;
    }
  }
  return plan;
}

/** Carries out a plan. Stops at the first thing that cannot be paid for. */
export function buyPlan(eco: Economy, save: Save, plan: Plan): { save: Save; bought: number; ordered: number; problem: string | null } {
  let now = save, bought = 0, ordered = 0;
  for (const o of plan.offers) {
    const r = o.from === 'shelf' ? eco.buySingle(now, o.shopId, o.id) : o.from === 'energy' ? eco.buyEnergy(now, o.shopId, o.id) : eco.placeOrder(now, o.shopId, o.id);
    if (!r.ok) return { save: now, bought, ordered, problem: r.reason };
    now = { ...now, ...r.state };
    if (o.from === 'order') ordered++; else bought++;
  }
  return { save: now, bought, ordered, problem: null };
}
