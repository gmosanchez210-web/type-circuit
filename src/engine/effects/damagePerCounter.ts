import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

/** One counter is 10 damage. */
export default defineEffect({
  name: 'damagePerCounter',
  params: z.strictObject({ amount: count, of: z.enum(['self', 'defender']).default('self') }),
  where: ['attack', 'nested'],
  apply(fx, { amount, of }) {
    const c = of === 'self' ? fx.self() : fx.foe().active;
    fx.addAttackDamage(amount * Math.floor((c?.damage ?? 0) / 10));
  },
});
