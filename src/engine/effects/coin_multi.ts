import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Flip until tails, with damage for every heads. */
export default defineEffect({
  name: 'coin_multi',
  params: z.strictObject({ amount: count.default(30) }),
  where: ['attack', 'nested'],
  apply(fx, { amount }) {
    while (fx.flip()) fx.addAttackDamage(amount);
  },
});
