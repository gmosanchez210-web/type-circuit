import { z } from 'zod';
import { defineEffect } from './def.ts';

/** On a card or ability: changes what this creature is worth. In an attack: changes the defender's worth this turn. */
export default defineEffect({
  name: 'prizeValue',
  params: z.strictObject({ value: z.number().int().min(0).optional(), delta: z.number().int().optional() })
    .refine((p) => p.value !== undefined || p.delta !== undefined, 'needs value or delta'),
  where: ['attack', 'nested', 'trainer', 'ability', 'card'],
  grant: (p) => ({ scope: 'self', modifiers: [{ stat: 'prizeValue', ...p }] }),
  apply(fx, p) {
    const c = fx.foe().active;
    if (!c) return;
    fx.timed(c, { stat: 'prizeValue', ...p }, 0);
    fx.log(`${fx.name(c)} is worth a different number of prizes this turn.`);
  },
});
