import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** The opposing active deals less damage through its next turn. */
export default defineEffect({
  name: 'damage_reduce_next',
  params: z.strictObject({ amount: count }),
  where: RESOLVING,
  apply(fx, { amount }) {
    const def = fx.foe().active;
    if (!def) return;
    fx.timed(def, { stat: 'damageDealt', amount: -amount }, 1);
    fx.log(`${fx.name(def)} does ${amount} less next turn.`);
  },
});
