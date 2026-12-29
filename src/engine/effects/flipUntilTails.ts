import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { effects } from './shared.ts';

export default defineEffect({
  name: 'flipUntilTails',
  params: z.strictObject({ perHeads: effects.min(1) }),
  where: RESOLVING,
  children: (p) => p.perHeads,
  apply(fx, { perHeads }) {
    let heads = 0;
    while (fx.flip()) heads++;
    fx.then(Array.from({ length: heads }, () => perHeads).flat());
  },
});
