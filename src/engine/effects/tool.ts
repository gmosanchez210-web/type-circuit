import { z } from 'zod';
import { defineEffect } from './def.ts';
import { modifiers } from './shared.ts';

/** Attaches the card to the chosen creature. */
export default defineEffect({
  name: 'tool',
  params: z.strictObject({ modifiers }),
  where: ['tool'],
  grant: (p) => ({ scope: 'self', ...p }),
  apply(fx) { fx.attachTool(); },
});
