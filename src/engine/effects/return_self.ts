import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

/** Picks this creature up, with everything attached, and leaves its spot to be refilled. */
export default defineEffect({
  name: 'return_self',
  params: z.strictObject({}),
  where: RESOLVING,
  apply(fx) {
    const c = fx.self();
    if (!c) return;
    const me = fx.me();
    me.hand.push(...c.stack, ...c.energy, ...(c.tool ? [c.tool] : []));
    const wasActive = me.active === c;
    me.bench = me.bench.filter((x) => x !== c);
    if (wasActive) {
      me.active = null;
      // Losing the active spot is the same problem as losing a creature, so the usual step refills it.
      fx.s.queue.unshift({ t: 'step', name: 'checkKO', player: fx.src.player });
    }
    fx.log(`${fx.name(c)} returned to the hand.`);
  },
});
