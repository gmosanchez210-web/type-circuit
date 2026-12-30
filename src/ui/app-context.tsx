import { createContext, useContext } from 'react';
import type { HitRarity } from '../economy/index.ts';
import type { Save } from './save.ts';

export type ShopTab = 'packs' | 'singles' | 'sell' | 'order';
export interface OpenedPack { packId: string; hit: HitRarity; forced: boolean; cards: { id: string; isNew: boolean }[] }

export type Screen =
  | { name: 'title' }
  | { name: 'overworld' }
  /** `result` is set when returning from a duel, so the leader can react. */
  | { name: 'gym'; gymId: string; result?: 'first-win' | 'win' | 'lose' }
  | { name: 'preduel'; gymId: string }
  | { name: 'duel'; gymId: string; deckId: string; seed: number }
  /** The rival's own door on the overworld. */
  | { name: 'rival' }
  /** Packs already paid for and added to the collection. */
  | { name: 'pack'; packs: OpenedPack[]; shopId: string; next: Screen }
  /** `focus` is a card to jump to, for example from the deck editor's Buy button. */
  | { name: 'shop'; shopId: string; tab?: ShopTab; focus?: string; next: Screen }
  | { name: 'collection'; next: Screen }
  | { name: 'deck'; next: Screen }
  | { name: 'save'; next: Screen };

export interface AppApi {
  save: Save;
  /** Changes the game in memory. Pass persist to also write it to storage. */
  update(change: (s: Save) => Save, persist?: boolean): void;
  go(screen: Screen): void;
  toast(message: string, tone?: 'review' | 'info'): void;
  newGame(): void;
  /** Loads the stored save. False if there is none that works. */
  resume(): boolean;
}
export const AppContext = createContext<AppApi | null>(null);
export const useApp = () => useContext(AppContext)!;
