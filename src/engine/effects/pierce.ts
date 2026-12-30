import { z } from 'zod';
import { defineEffect } from './def.ts';

/** What a piercing attack steps past: everything, defender effects only, Resistance only, or Weakness and Resistance. */
export type Scope = 'all' | 'effects' | 'wr' | 'resist';

export default defineEffect({
  name: 'pierce',
  params: z.strictObject({ scope: z.enum(['all', 'effects', 'wr', 'resist']).default('all') }),
  where: ['attack', 'nested'],
  apply(fx, { scope }) {
    if (fx.s.attack) fx.s.attack.pierce = scope === 'all' ? true : scope;
  },
});
