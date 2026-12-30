import { z } from 'zod';
import type { Creature } from '../types.ts';
import { RESOLVING, defineEffect } from './def.ts';

/** Throws away Tools: the defender's, every Tool on the other side, or every Tool of yours. */
export default defineEffect({
  name: 'discard_tools',
  params: z.strictObject({ target: z.enum(['foeActive', 'foeAll', 'selfAll']).default('foeActive') }),
  where: RESOLVING,
  apply(fx, { target }) {
    const pool = target === 'foeActive' ? [fx.foe().active]
      : target === 'foeAll' ? [fx.foe().active, ...fx.foe().bench]
        : [fx.me().active, ...fx.me().bench];
    const discard = target === 'selfAll' ? fx.me().discard : fx.foe().discard;
    const holders = pool.filter((c): c is Creature => !!c && c.tool !== null);
    for (const c of holders) {
      const tool = c.tool!;
      discard.push(tool);
      c.tool = null;
      fx.log(`${fx.name(c)} loses ${fx.card(tool).name}.`);
    }
    if (!holders.length) fx.log('No Tools to discard.');
  },
});
