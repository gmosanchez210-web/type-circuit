import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Heals every one of your creatures that has damage on it. */
export default defineEffect({
  name: 'heal_each',
  params: z.strictObject({ amount: count }),
  where: RESOLVING,
  apply(fx, { amount }) {
    const hurt = fx.mine().filter((c) => c.damage > 0);
    if (!hurt.length) return fx.log('There is no damage to heal.');
    for (const c of hurt) {
      const healed = Math.min(amount, c.damage);
      c.damage -= healed;
      fx.log(`${fx.name(c)} heals ${healed}.`);
    }
  },
});
