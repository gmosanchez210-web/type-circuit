import { z } from 'zod';
import { who } from '../fx.ts';
import { other } from '../queries.ts';
import { shuffle } from '../rng.ts';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** The opponent shuffles their hand into their deck and draws back up. */
export default defineEffect({
  name: 'foe_reset',
  params: z.strictObject({ draw: count }),
  where: RESOLVING,
  apply(fx, { draw }) {
    const foe = fx.foe();
    foe.deck.push(...foe.hand.splice(0));
    shuffle(fx.s, foe.deck);
    const drawn = foe.deck.splice(0, draw);
    foe.hand.push(...drawn);
    fx.log(`${who(other(fx.src.player))} shuffled their hand into their deck and drew ${drawn.length}.`);
  },
});
