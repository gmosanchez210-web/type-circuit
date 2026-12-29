import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count, effects } from './shared.ts';

export default defineEffect({
  name: 'coinFlip',
  params: z.strictObject({ count: count.default(1), heads: effects.default([]), tails: effects.default([]) })
    .refine((p) => p.heads.length + p.tails.length > 0, 'needs a heads or tails effect'),
  where: RESOLVING,
  children: (p) => [...p.heads, ...p.tails],
  apply(fx, p) {
    const results = Array.from({ length: p.count }, () => fx.flip());
    fx.then(results.flatMap((heads) => (heads ? p.heads : p.tails)));
  },
});
