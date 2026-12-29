import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'attachFromDiscard',
  params: z.strictObject({ count, type: z.string().optional(), basic: z.boolean().optional(), target: z.enum(['self', 'active']).default('self') }),
  where: RESOLVING,
  apply(fx, p) {
    const c = p.target === 'self' ? fx.self() : fx.me().active;
    const options = fx.me().discard.filter((i) => fx.card(i).kind === 'energy' && fx.energyIs(i, p.type) && (!p.basic || !!fx.card(i).basicEnergy));
    const n = Math.min(p.count, options.length);
    if (!c || !n) return fx.log('No Energy to recover.');
    const same = new Set(options.map((i) => i.card)).size === 1;
    const picks = same ? options.slice(0, n).map((i) => i.uid)
      : fx.ask('attach', `Attach up to ${n} Energy to ${fx.name(c)}`, options.map((i) => i.uid), 0, n);
    if (!picks) return;
    c.energy.push(...options.filter((i) => picks.includes(i.uid)));
    fx.me().discard = fx.me().discard.filter((i) => !picks.includes(i.uid));
    fx.log(`${fx.name(c)} recovers ${picks.length} Energy.`);
  },
});
