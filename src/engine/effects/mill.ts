import { z } from 'zod';
import { who } from '../fx.ts';
import { other } from '../queries.ts';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Buries the top cards of a deck in its owner's discard pile. */
export default defineEffect({
  name: 'mill',
  params: z.strictObject({ count, who: z.enum(['foe', 'self']).default('foe') }),
  where: RESOLVING,
  apply(fx, { count, who: side }) {
    const target = side === 'self' ? fx.me() : fx.foe();
    const gone = target.deck.splice(0, count);
    target.discard.push(...gone);
    fx.log(`${who(side === 'self' ? fx.src.player : other(fx.src.player))} discarded the top ${gone.length}.`);
  },
});
