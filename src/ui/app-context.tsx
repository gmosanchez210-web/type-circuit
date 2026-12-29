import { createContext, useContext } from 'react';
import type { Difficulty } from '../engine/index.ts';
import type { Save } from './save.ts';

export type Screen =
  | { name: 'title' }
  | { name: 'overworld' }
  /** `result` is set when returning from a duel, so the leader can react. */
  | { name: 'gym'; gymId: string; result?: 'win' | 'lose' }
  | { name: 'preduel'; gymId: string }
  | { name: 'duel'; gymId: string; difficulty: Difficulty; seed: number }
  | { name: 'pack'; cards: string[]; next: Screen }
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
