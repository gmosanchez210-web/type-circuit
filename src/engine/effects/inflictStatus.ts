import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { status } from './shared.ts';

export default defineEffect({
  name: 'inflictStatus',
  params: z.strictObject({ status, target: z.enum(['defender', 'self']).default('defender') }),
  where: RESOLVING,
  apply(fx, p) {
    const c = p.target === 'self' ? fx.self() : fx.foe().active;
    if (c) fx.setStatus(c, p.status);
  },
});
