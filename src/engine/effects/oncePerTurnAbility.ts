import { z } from 'zod';
import { defineEffect } from './def.ts';
import { effects } from './shared.ts';

/** The once-per-turn limit is checked by the reducer before this runs. */
export default defineEffect({
  name: 'oncePerTurnAbility',
  params: z.strictObject({ effects: effects.min(1) }),
  where: ['ability'],
  children: (p) => p.effects,
  apply(fx, p) {
    fx.log(`${fx.cardName()} uses its ability.`);
    fx.then(p.effects);
  },
});
