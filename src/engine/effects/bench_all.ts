import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Spreads one hit across every creature on the opposing bench. */
export default defineEffect({
  name: 'bench_all',
  params: z.strictObject({ amount: count }),
  where: RESOLVING,
  apply(fx, { amount }) {
    const bench = fx.foe().bench;
    if (!bench.length) return fx.log('The opposing bench is empty.');
    for (const c of bench) fx.place(c, amount);
  },
});
