import { z } from 'zod';
import { defineEffect } from './def.ts';

/** This attack's damage ignores Weakness, Resistance and every modifier on the defender. */
export default defineEffect({
  name: 'pierce',
  params: z.strictObject({}),
  where: ['attack', 'nested'],
  apply(fx) {
    if (fx.s.attack) fx.s.attack.pierce = true;
  },
});
