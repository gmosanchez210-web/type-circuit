import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Moves the topmost items in your discard pile to the bottom of your deck. The card being played does not count. */
export default defineEffect({
  name: 'recycle_item',
  params: z.strictObject({ count: count.default(1) }),
  where: RESOLVING,
  apply(fx, p) {
    const me = fx.me();
    const found = me.discard.filter((i) => i !== fx.src.inst && fx.card(i).trainerType === 'item').slice(-p.count).reverse();
    if (!found.length) return fx.log('There is no item to recycle.');
    me.discard = me.discard.filter((i) => !found.includes(i));
    me.deck.push(...found);
    fx.log(`${found.map((i) => fx.card(i).name).join(', ')} goes to the bottom of the deck.`);
  },
});
