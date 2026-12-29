import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Attacks do less damage to this creature through the opponent's next turn. */
export default defineEffect({
  name: 'shield',
  params: z.strictObject({ amount: count }),
  where: RESOLVING,
  apply(fx, { amount }) {
    const c = fx.self();
    if (!c) return;
    fx.timed(c, { stat: 'damageTaken', amount: -amount }, 1);
    fx.log(`${fx.name(c)} takes ${amount} less next turn.`);
  },
});
