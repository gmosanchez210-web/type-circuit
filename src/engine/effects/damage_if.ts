import { z } from 'zod';
import { defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Extra damage that only lands when the board is in the named shape. */
export default defineEffect({
  name: 'damage_if',
  params: z.strictObject({
    amount: count,
    when: z.enum(['defenderHurt', 'selfHurt', 'defenderStatused', 'defenderGrand', 'behindPrizes']),
  }),
  where: ['attack', 'nested'],
  apply(fx, { amount, when }) {
    const me = fx.me();
    const foe = fx.foe();
    const def = foe.active!;
    const holds = when === 'defenderHurt' ? def.damage > 0
      : when === 'selfHurt' ? (fx.self()?.damage ?? 0) > 0
        : when === 'defenderStatused' ? def.statuses.length > 0
          : when === 'defenderGrand' ? fx.card(def.stack[def.stack.length - 1]).prizeValue > 1
            : me.prizes.length > foe.prizes.length;
    if (holds) fx.addAttackDamage(amount);
  },
});
