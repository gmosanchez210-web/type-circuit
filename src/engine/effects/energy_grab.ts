import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Takes Energy cards back out of your own discard pile and into your hand. */
export default defineEffect({
  name: 'energy_grab',
  params: z.strictObject({ count }),
  where: RESOLVING,
  apply(fx, { count: n }) {
    const me = fx.me();
    const options = me.discard.filter((i) => fx.card(i).kind === 'energy');
    const want = Math.min(n, options.length);
    if (!want) return fx.log('No Energy in the discard pile.');
    const picks = fx.ask('search', `Take ${want} Energy from your discard pile`, options.map((i) => i.uid), want, want);
    if (!picks) return;
    const got = me.discard.filter((i) => picks.includes(i.uid));
    me.discard = me.discard.filter((i) => !picks.includes(i.uid));
    me.hand.push(...got);
    fx.log(`${fx.who()} took ${got.map((i) => fx.card(i).name).join(', ')}.`);
  },
});
