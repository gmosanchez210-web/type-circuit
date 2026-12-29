import type { z } from 'zod';
import type { Effect } from '../../content/schema.ts';
import type { Fx } from '../fx.ts';
import type { GameState, Grant, PlayerId } from '../types.ts';

/** Where an op is allowed to appear. `card` = card-level effects on a creature or energy. */
export type Place = 'attack' | 'ability' | 'trainer' | 'stadium' | 'tool' | 'card' | 'nested';

/**
 * One registry entry. Ops that need a decision call `fx.ask()` once, before changing anything:
 * the first pass returns null and pauses the duel, then `apply` runs again with the answer.
 */
export interface EffectDef<P = any> {
  name: string;
  params: z.ZodType<P>;
  where: Place[];
  apply(fx: Fx, params: P): void;
  /** Extra condition for playing a trainer with this effect. Returns why not, or null. */
  canPlay?(s: GameState, player: PlayerId, params: P): string | null;
  /** Continuous effect while the card is in play. */
  grant?(params: P): Grant;
  /** Nested effects, so review can look inside. */
  children?(params: P): Effect[];
}

export const defineEffect = <P>(def: EffectDef<P>): EffectDef<P> => def;
export const RESOLVING: Place[] = ['attack', 'trainer', 'nested'];
