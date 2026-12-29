import type { Card, CardSet } from '../content/schema.ts';
import { type HasRng, next } from '../engine/rng.ts';

/** One card per booster slot. Falls back to any card of the set if a rarity is empty. */
export function rollBooster(set: CardSet, cards: Card[], seed: number): string[] {
  const rng: HasRng = { rng: seed >>> 0 };
  const pool = cards.filter((c) => c.setId === set.id && c.rarity !== null);
  return set.booster.map((slot) => {
    const entries = Object.entries(slot).filter(([r]) => pool.some((c) => c.rarity === r));
    let roll = next(rng) * entries.reduce((n, [, w]) => n + w, 0);
    const rarity = entries.find(([, w]) => (roll -= w) < 0)?.[0];
    const options = rarity ? pool.filter((c) => c.rarity === rarity) : pool;
    return options[Math.floor(next(rng) * options.length)].id;
  });
}
