import { z } from 'zod';
import { defineEffect } from './def.ts';
import { modifiers } from './shared.ts';

/** Puts the card in play, replacing the current stadium. Affects both players. */
export default defineEffect({
  name: 'stadium',
  params: z.strictObject({ type: z.string().optional(), modifiers }),
  where: ['stadium'],
  grant: (p) => ({ scope: 'all', ...p }),
  apply(fx) { fx.enterStadium(); },
});
