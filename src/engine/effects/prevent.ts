import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

/** Stops attack damage done to this creature through the opponent's next turn: all of it, or only from Basic attackers. */
export default defineEffect({
  name: 'prevent',
  params: z.strictObject({ from: z.enum(['all', 'basic']).default('all') }),
  where: RESOLVING,
  apply(fx, { from }) {
    const c = fx.self();
    if (!c) return;
    if (from === 'basic') {
      fx.timed(c, { stat: 'blockBasic' }, 1);
      fx.log(`${fx.name(c)} takes no damage from Basic creatures next turn.`);
    } else {
      fx.timed(c, { stat: 'shieldAll' }, 1);
      fx.log(`${fx.name(c)} takes no damage from attacks next turn.`);
    }
  },
});
