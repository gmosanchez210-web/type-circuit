import { z } from 'zod';
import { defineEffect } from './def.ts';

/** Usually sits on the tails side of a coin flip. */
export default defineEffect({
  name: 'failAttack',
  params: z.strictObject({}),
  where: ['attack', 'nested'],
  apply(fx) {
    fx.failAttack();
    fx.log('The attack does nothing.');
  },
});
