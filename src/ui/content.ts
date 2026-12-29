/** Loads content/*.json once. Every content/cards*.json is merged, so imports can sit beside the seed set. */
import dialogueJson from '../../content/dialogue.json';
import economyJson from '../../content/economy.json';
import gameJson from '../../content/game.json';
import gymsJson from '../../content/gyms.json';
import keywordsJson from '../../content/keywords.json';
import decksJson from '../../content/leaderDecks.json';
import overworldJson from '../../content/overworld.json';
import setsJson from '../../content/sets.json';
import typesJson from '../../content/types.json';
import manifest from 'virtual:art-manifest';
import { resolveArt } from '../art/resolve.ts';
import type { Card, CardSet, Dialogue, EconomyData, Game, Gym, Keyword, LeaderDeck, Overworld, TypeChart } from '../content/schema.ts';
import { createEconomy } from '../economy/index.ts';
import { createCtx } from '../engine/index.ts';

const files = import.meta.glob<Card[]>('../../content/cards*.json', { eager: true, import: 'default' });
export const cards = Object.values(files).flat();
export const game = gameJson as Game;
export const types = typesJson as TypeChart;
export const sets = setsJson as unknown as CardSet[];
export const gyms = gymsJson as Gym[];
export const keywords = keywordsJson as Keyword[];
export const leaderDecks = decksJson as LeaderDeck[];
export const dialogue = dialogueJson as Dialogue[];
export const overworld = overworldJson as Overworld;
export const ctx = createCtx(cards, types, game.rules);
export const eco = createEconomy(economyJson as unknown as EconomyData, cards, game.rules, ctx.review);
export const shops = eco.data.shops;

export const typeOf = (id: string) => types.types.find((t) => t.id === id);
/** Frame palette for a card: its type, or a neutral for trainers. */
export const paletteOf = (card: Card) => {
  const t = card.types[0] ? typeOf(card.types[0]) : undefined;
  return t ? { color: t.color, dark: t.dark } : { color: '#a89f8c', dark: '#45403a' };
};
export const art = (key: string, card?: Card): string => resolveArt(manifest, key, card && paletteOf(card)).src;

/** True while a key still shows generated art. */
export const isPlaceholder = (key: string) => resolveArt(manifest, key).placeholder;

/** Keywords whose ops appear anywhere on the card, including nested effects. */
export const keywordsOf = (card: Card): Keyword[] => {
  const text = JSON.stringify([card.attacks, card.abilities, card.effects]);
  return keywords.filter((k) => k.ops.some((op) => text.includes(`"op":"${op}"`)));
};
