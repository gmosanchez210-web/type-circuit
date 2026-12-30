import { expect, it } from 'vitest';
import { cleanName, copyActive, NAME_MAX, renameActive, type Draft } from './deck-ops.ts';

const draft = (): Draft => ({ activeDeck: 0, decks: [{ name: 'Deck 1', cards: { a: 2 } }, { name: 'Deck 2', cards: {} }] });

it('cleanName trims, squeezes spaces, cuts and falls back', () => {
  expect(cleanName('  Red   Tide  ', 'x')).toBe('Red Tide');
  expect(cleanName('   ', 'Deck 1')).toBe('Deck 1');
  expect(cleanName('a'.repeat(40), 'x')).toHaveLength(NAME_MAX);
});

it('renameActive only touches the deck being edited', () => {
  const d = renameActive(draft(), '  Ember  Line ');
  expect(d.decks[0].name).toBe('Ember Line');
  expect(d.decks[1].name).toBe('Deck 2');
  expect(renameActive(draft(), '   ').decks[0].name).toBe('Deck 1');
});

it('copyActive adds the copy last, switches to it, and keeps the cards its own', () => {
  const d = copyActive(draft(), 3);
  expect(d.decks).toHaveLength(3);
  expect(d.decks[2]).toEqual({ name: 'Deck 1 copy', cards: { a: 2 } });
  expect(d.activeDeck).toBe(2);
  d.decks[2].cards.a = 4;
  expect(d.decks[0].cards.a).toBe(2);
  expect(copyActive(d, 3)).toBe(d);
});
