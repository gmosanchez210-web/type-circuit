import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { shuffle } from '../rng.ts';
import { count } from './shared.ts';

/** Throws cards at random out of the opponent's hand. */
export default defineEffect({
  name: 'foe_discard',
  params: z.strictObject({ count: count.default(1) }),
  where: RESOLVING,
  apply(fx, { count }) {
    const foe = fx.foe();
    if (!foe.hand.length) return fx.log('The opposing hand is empty.');
    const order = shuffle(fx.s, [...foe.hand]);
    const gone = order.slice(0, Math.min(count, order.length));
    foe.hand = foe.hand.filter((i) => !gone.includes(i));
    foe.discard.push(...gone);
    fx.log(`${gone.length === 1 ? 'A card was' : `${gone.length} cards were`} discarded at random from the opposing hand.`);
  },
});
