import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'damage_per_bench',
  params: z.strictObject({ amount: count, of: z.enum(['self', 'opponent', 'both']).default('self') }),
  where: ['attack', 'nested'],
  apply(fx, { amount, of }) {
    fx.addAttackDamage(amount * ((of === 'opponent' ? 0 : fx.me().bench.length) + (of === 'self' ? 0 : fx.foe().bench.length)));
  },
});
