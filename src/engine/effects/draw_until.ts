import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Tops the hand up to a fixed size, or as close as the deck allows. */
export default defineEffect({
  name: 'draw_until',
  params: z.strictObject({ hand: count }),
  where: RESOLVING,
  apply(fx, { hand }) {
    const me = fx.me();
    const drawn = me.deck.splice(0, Math.max(0, hand - me.hand.length));
    me.hand.push(...drawn);
    fx.log(drawn.length ? `${fx.who()} drew until they had ${me.hand.length}.` : `${fx.who()} already had ${me.hand.length}.`);
  },
});
