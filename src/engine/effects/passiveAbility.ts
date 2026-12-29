import { z } from 'zod';
import { defineEffect } from './def.ts';
import { modifiers } from './shared.ts';

/** Continuous while in play. `apply` only announces it when the creature enters play. */
export default defineEffect({
  name: 'passiveAbility',
  params: z.strictObject({ scope: z.enum(['self', 'allies', 'foeActive', 'all']).default('self'), type: z.string().optional(), modifiers }),
  where: ['ability'],
  grant: (p) => p,
  apply(fx) { fx.log(`${fx.cardName()}'s ability is active.`); },
});
