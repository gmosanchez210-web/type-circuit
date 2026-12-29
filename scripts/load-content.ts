/** Reads content/ from disk for the command-line scripts. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Card, Game, Gym, LeaderDeck, TypeChart } from '../src/content/schema.ts';
import { createCtx } from '../src/engine/index.ts';

export const readJson = <T>(root: string, file: string): T => JSON.parse(readFileSync(join(root, file), 'utf8')) as T;

/** content/cards.json first, then any imported content/cards*.json. */
export const cardFiles = (root: string) =>
  readdirSync(join(root, 'content')).filter((f) => /^cards.*\.json$/.test(f)).sort((a, b) => Number(b === 'cards.json') - Number(a === 'cards.json') || a.localeCompare(b));

export function loadContent(root = '.') {
  const game = readJson<Game>(root, 'content/game.json');
  const cards = cardFiles(root).flatMap((f) => readJson<Card[]>(root, `content/${f}`));
  return {
    game, cards,
    gyms: readJson<Gym[]>(root, 'content/gyms.json'),
    decks: readJson<LeaderDeck[]>(root, 'content/leaderDecks.json'),
    ctx: createCtx(cards, readJson<TypeChart>(root, 'content/types.json'), game.rules),
  };
}
