import { z } from 'zod';
import { defineEffect } from './def.ts';

/** A tool that adds attack damage, optionally only against creatures worth two or more prizes. */
export default defineEffect({
  name: 'tool_damage_bonus',
  params: z.strictObject({ amount: z.number().int().positive(), vs: z.literal('grand').optional() }),
  where: ['tool'],
  grant: (p) => ({ scope: 'self', modifiers: [{ stat: 'damageDealt', ...p }] }),
  apply(fx) { fx.attachTool(); },
});
