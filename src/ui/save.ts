/** Versioned save data. Add a migration whenever the shape changes; never edit an old one. */
import { z } from 'zod';
import { EconStateSchema } from '../economy/state.ts';

export const SAVE_VERSION = 4;
export const SAVE_KEY = 'type-circuit.save';

/** The economy's fields plus progress and position. */
export const SaveSchema = EconStateSchema.extend({
  version: z.literal(SAVE_VERSION),
  badges: z.array(z.string()),
  /** Gym id -> strongest leader deck beaten, 1 to 3. */
  tiers: z.record(z.string(), z.number().int().min(0).max(3)),
  pos: z.object({ x: z.number().int(), y: z.number().int(), facing: z.enum(['up', 'down', 'left', 'right']) }),
});
export type Save = z.infer<typeof SaveSchema>;

export const tally = (ids: string[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const id of ids) out[id] = (out[id] ?? 0) + 1;
  return out;
};
/** The deck you take into duels. */
export const activeDeck = (s: Pick<Save, 'decks' | 'activeDeck'>) => s.decks[s.activeDeck] ?? s.decks[0];
export const expand = (counts: Record<string, number>): string[] => Object.entries(counts).flatMap(([id, n]) => Array<string>(n).fill(id));

type Loose = Record<string, any>;
const MIGRATIONS: Record<number, (old: Loose) => Loose> = {
  // v1 kept flat card lists and bare coordinates, and had no seed or record.
  1: (o) => ({
    version: 2, deck: tally(o.deck ?? []), collection: tally(o.cards ?? []), badges: o.badges ?? [],
    pos: { x: o.x, y: o.y, facing: 'down' }, seed: 1, record: { wins: 0, losses: 0 },
  }),
  // v2 had one deck per leader, so a badge meant that deck was beaten.
  2: (o) => ({ ...o, version: 3, tiers: Object.fromEntries(((o.badges ?? []) as string[]).map((id) => [id, 1])) }),
  // v3 had one deck, plain card counts and no money. Shops fill in on load (see App.tsx).
  3: ({ deck, record, tiers, ...o }) => {
    const collection = o.collection as Record<string, number>;
    return {
      ...o, version: 4, tiers: tiers ?? {}, money: 0, collection: Object.fromEntries(Object.entries(collection).map(([id, count]) => [id, { count, seen: true }])),
      packsOpened: 0, pity: {}, wins: record?.wins ?? 0, losses: record?.losses ?? 0, streak: 0, shipmentIndex: 0, orders: [],
      discovered: Object.keys(collection), decks: [{ name: 'Deck 1', cards: deck }], activeDeck: 0, cleared: [], market: {}, worldSeed: o.seed, pulls: [],
    };
  },
};

export function parseSave(text: string): Save {
  let data = JSON.parse(text) as Loose;
  while (data?.version < SAVE_VERSION) {
    const step = MIGRATIONS[data.version];
    if (!step) throw new Error(`No migration from save version ${data.version}`);
    data = step(data);
  }
  return SaveSchema.parse(data);
}

export type Loaded = { kind: 'ok'; save: Save } | { kind: 'empty' } | { kind: 'broken'; message: string };
export function loadSave(): Loaded {
  let text: string | null;
  try { text = localStorage.getItem(SAVE_KEY); } catch { return { kind: 'empty' }; }
  if (!text) return { kind: 'empty' };
  try { return { kind: 'ok', save: parseSave(text) }; } catch (e) { return { kind: 'broken', message: String(e) }; }
}
/** False when the browser refuses storage. */
export function writeSave(save: Save): boolean {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}
