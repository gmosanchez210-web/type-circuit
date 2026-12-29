import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'discardEnergy',
  params: z.strictObject({
    count: z.union([count, z.literal('all')]), type: z.string().optional(),
    target: z.enum(['self', 'defender']).default('self'),
  }),
  where: RESOLVING,
  apply(fx, p) {
    const c = p.target === 'self' ? fx.self() : fx.foe().active;
    if (!c) return fx.log('No creature to discard Energy from.');
    const options = c.energy.filter((e) => fx.energyIs(e, p.type));
    const n = p.count === 'all' ? options.length : Math.min(p.count, options.length);
    if (!n) return fx.log(`${fx.name(c)} has no Energy to discard.`);
    // Identical cards need no decision.
    const same = new Set(options.map((e) => e.card)).size === 1;
    const picks = same ? options.slice(0, n).map((e) => e.uid)
      : fx.ask('discard-energy', `Discard ${n} Energy from ${fx.name(c)}`, options.map((e) => e.uid), n, n);
    if (!picks) return;
    const owner = p.target === 'self' ? fx.me() : fx.foe();
    owner.discard.push(...c.energy.filter((e) => picks.includes(e.uid)));
    c.energy = c.energy.filter((e) => !picks.includes(e.uid));
    fx.log(`${fx.name(c)} loses ${n} Energy.`);
  },
});
