import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** In an attack, adds to the attack's damage. Elsewhere, or on yourself, places damage directly. */
export default defineEffect({
  name: 'damage',
  params: z.strictObject({ amount: count, target: z.enum(['defender', 'self']).default('defender') }),
  where: RESOLVING,
  apply(fx, { amount, target }) {
    if (target === 'defender' && fx.src.kind === 'attack') fx.addAttackDamage(amount);
    else fx.place(target === 'self' ? fx.self() : fx.foe().active, amount);
  },
});
