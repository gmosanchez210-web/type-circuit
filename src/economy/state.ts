/** The part of a save the economy reads and writes. */
import { z } from 'zod';

const count = z.number().int().min(0);
const Counts = z.record(z.string(), count);

/** Everything needed to reproduce one pack. */
export const PullSchema = z.object({ packId: z.string(), rng: count, pity: count, cards: z.array(z.string()) });

export const EconStateSchema = z.object({
  money: count,
  /** An entry stays, with count 0, after the last copy is sold. */
  collection: z.record(z.string(), z.object({ count, seen: z.literal(true) })),
  packsOpened: count,
  /** Pack id -> packs since the last ultra or better. */
  pity: Counts,
  wins: count,
  losses: count,
  streak: count,
  shipmentIndex: count,
  orders: z.array(z.object({ cardId: z.string(), dueShipment: count })),
  /** Cards seen anywhere: owned, on a shelf, or played against you. */
  discovered: z.array(z.string()),
  decks: z.array(z.object({ name: z.string(), cards: Counts })).min(1),
  activeDeck: count,
  /** Leader decks beaten at least once. */
  cleared: z.array(z.string()),
  /** Shop id -> what is on the shelf for this shipment. */
  market: z.record(z.string(), z.object({
    stock: z.array(z.object({ cardId: z.string(), sold: z.boolean() })), wants: z.array(z.string()),
  })),
  /** Fixes every shipment for this save. */
  worldSeed: count,
  /** RNG state for the next pack or duel. */
  seed: count,
  /** Last packs opened, newest last. */
  pulls: z.array(PullSchema),
});
export type EconState = z.infer<typeof EconStateSchema>;
export type Pull = z.infer<typeof PullSchema>;
