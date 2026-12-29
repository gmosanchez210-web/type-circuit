import { z } from 'zod';
import { defineEffect } from './def.ts';

/**
 * A turn-ending flag. Every attack already ends the turn, so `attack` states the normal rule.
 * `evolve` also ends the turn the moment this creature evolves (see commit() in game.ts).
 */
export default defineEffect({
  name: 'mega_end_turn',
  params: z.strictObject({ when: z.enum(['attack', 'evolve']).default('attack') }),
  where: ['card'],
  apply() {},
});
