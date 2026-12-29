import { z } from 'zod';
import { defineEffect } from './def.ts';
import { effects } from './shared.ts';

/** `play` = benched from hand, `evolve` = evolved into, `damaged` = hurt by an opposing attack. */
export default defineEffect({
  name: 'triggeredAbility',
  params: z.strictObject({ on: z.enum(['play', 'evolve', 'damaged']), effects: effects.min(1) }),
  where: ['ability'],
  children: (p) => p.effects,
  apply(fx, p) {
    fx.log(`${fx.cardName()}'s ability triggers.`);
    fx.then(p.effects);
  },
});
