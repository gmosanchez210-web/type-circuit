import { z } from 'zod';
import { defineEffect } from './def.ts';

/** A stadium that raises or lowers attack damage for both sides. */
export default defineEffect({
  name: 'stadium_damage_mod',
  params: z.strictObject({ amount: z.number().int().refine((n) => n !== 0, 'must not be zero'), type: z.string().optional() }),
  where: ['stadium'],
  grant: ({ amount, type }) => ({ scope: 'all', type, modifiers: [{ stat: 'damageDealt', amount }] }),
  apply(fx) { fx.enterStadium(); },
});
