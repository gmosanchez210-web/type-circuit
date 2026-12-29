import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Running out of cards here is fine. Only the start-of-turn draw can lose the duel. */
export default defineEffect({
  name: 'draw',
  params: z.strictObject({ count }),
  where: RESOLVING,
  apply(fx, p) {
    const drawn = fx.me().deck.splice(0, p.count);
    fx.me().hand.push(...drawn);
    fx.log(`${fx.who()} drew ${drawn.length}.`);
  },
});
