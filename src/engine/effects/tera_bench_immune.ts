import { z } from 'zod';
import { defineEffect } from './def.ts';

/** Attacks do no damage to this creature while it is on the bench. */
export default defineEffect({
  name: 'tera_bench_immune',
  params: z.strictObject({}),
  where: ['card', 'ability'],
  grant: () => ({ scope: 'self', modifiers: [{ stat: 'benchImmune' }] }),
  // A flag: the work is done by the grant, so there is nothing to resolve.
  apply() {},
});
