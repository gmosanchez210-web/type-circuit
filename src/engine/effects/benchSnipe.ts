import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Bench damage ignores weakness, resistance and damage modifiers. */
export default defineEffect({
  name: 'benchSnipe',
  params: z.strictObject({ amount: count, count: count.default(1) }),
  where: RESOLVING,
  apply(fx, p) {
    const bench = fx.foe().bench;
    const n = Math.min(p.count, bench.length);
    if (!n) return fx.log('The opposing bench is empty.');
    const picks = fx.ask('snipe', `Do ${p.amount} damage to ${n} on the bench`, bench.map((c) => c.uid), n, n);
    if (!picks) return;
    for (const c of bench.filter((x) => picks.includes(x.uid))) fx.place(c, p.amount);
  },
});
