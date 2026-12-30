/** Pure rename and copy rules for the deck editor, so they can be tested without a screen. */
export interface NamedDeck { name: string; cards: Record<string, number> }
export interface Draft { decks: NamedDeck[]; activeDeck: number }
export const NAME_MAX = 18;

/** Trimmed, single-spaced and cut to the field width. Falls back when nothing is left. */
export function cleanName(input: string, fallback: string): string {
  const name = input.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return name || fallback;
}

export function renameActive(d: Draft, input: string): Draft {
  const name = cleanName(input, d.decks[d.activeDeck].name);
  return { ...d, decks: d.decks.map((x, i) => (i === d.activeDeck ? { ...x, name } : x)) };
}

/** Adds a copy of the active deck last and switches to it. A full rack is left alone. */
export function copyActive(d: Draft, max: number): Draft {
  if (d.decks.length >= max) return d;
  const src = d.decks[d.activeDeck];
  const name = cleanName(`${src.name} copy`, src.name);
  return { ...d, decks: [...d.decks, { name, cards: { ...src.cards } }], activeDeck: d.decks.length };
}
