import { SCHEMA_VERSION } from '../content/schema.ts';
import { applyAction, createGame } from './game.ts';
import { hashState } from './hash.ts';
import type { Action, Ctx, GameState } from './types.ts';

export interface Replay {
  schemaVersion: number;
  seed: number;
  deckA: string[];
  deckB: string[];
  actions: Action[];
  /** Hash of the final state when it was recorded. */
  hash?: string;
}

export const newReplay = (seed: number, deckA: string[], deckB: string[]): Replay =>
  ({ schemaVersion: SCHEMA_VERSION, seed, deckA, deckB, actions: [] });

export function runReplay(ctx: Ctx, r: Replay): { state: GameState; hash: string; matches: boolean | null } {
  if (r.schemaVersion !== SCHEMA_VERSION) throw new Error(`Replay schema ${r.schemaVersion}, engine expects ${SCHEMA_VERSION}`);
  let state = createGame(ctx, r.seed, r.deckA, r.deckB);
  r.actions.forEach((a, i) => {
    const res = applyAction(ctx, state, a);
    if (!res.ok) throw new Error(`Action ${i} (${a.type}) was rejected: ${res.message}`);
    state = res.state;
  });
  const hash = hashState(state);
  return { state, hash, matches: r.hash === undefined ? null : r.hash === hash };
}
