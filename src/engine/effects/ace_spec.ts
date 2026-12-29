import { z } from 'zod';
import { defineEffect } from './def.ts';

/** A deck-building flag: at most one card with it per deck. Checked by deckProblems and createGame. */
export default defineEffect({
  name: 'ace_spec',
  params: z.strictObject({}),
  where: ['card', 'trainer', 'stadium', 'tool'],
  apply() {},
});
