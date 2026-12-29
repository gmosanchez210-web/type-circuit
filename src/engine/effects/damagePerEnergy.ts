import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'damagePerEnergy',
  params: z.strictObject({
    amount: count, type: z.string().optional(), of: z.enum(['self', 'defender', 'both']).default('self'),
  }),
  where: ['attack', 'nested'],
  apply(fx, { amount, type, of }) {
    const pools = [of !== 'defender' ? fx.self() : null, of !== 'self' ? fx.foe().active : null];
    const n = pools.flatMap((c) => c?.energy ?? []).filter((e) => fx.energyIs(e, type)).length;
    fx.addAttackDamage(amount * n);
  },
});
