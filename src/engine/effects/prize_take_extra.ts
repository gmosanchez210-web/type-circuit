import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Knocking out an evolved creature this turn takes extra prizes. */
export default defineEffect({
  name: 'prize_take_extra',
  params: z.strictObject({ count: count.default(1) }),
  where: ['attack', 'nested'],
  apply(fx, p) {
    const c = fx.foe().active;
    if (!c || c.stack.length < 2) return fx.log('No extra prize: the target has not evolved.');
    fx.timed(c, { stat: 'prizeValue', delta: p.count }, 0);
    fx.log(`${fx.name(c)} is worth ${p.count} more this turn.`);
  },
});
