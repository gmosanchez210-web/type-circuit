import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

export default defineEffect({
  name: 'cureStatuses',
  params: z.strictObject({ target: z.enum(['self', 'active']).default('active') }),
  where: RESOLVING,
  apply(fx, p) {
    const c = p.target === 'self' ? fx.self() : fx.me().active;
    if (!c?.statuses.length) return fx.log('There is no condition to cure.');
    c.statuses = [];
    fx.log(`${fx.name(c)} recovers.`);
  },
});
