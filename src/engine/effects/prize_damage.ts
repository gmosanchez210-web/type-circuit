import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

/** This attack does more damage for each Prize card the chosen side has already taken. */
export default defineEffect({
  name: 'prize_damage',
  params: z.strictObject({ amount: count, taken: z.enum(['foe', 'self']).default('foe') }),
  where: ['attack', 'nested'],
  apply(fx, { amount, taken }) {
    const side = taken === 'foe' ? fx.foe() : fx.me();
    fx.addAttackDamage(amount * (fx.ctx.rules.prizes - side.prizes.length));
  },
});
