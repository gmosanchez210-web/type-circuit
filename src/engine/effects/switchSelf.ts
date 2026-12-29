import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

/** Trades your active creature for one on your bench. */
export default defineEffect({
  name: 'switchSelf',
  params: z.strictObject({}),
  where: RESOLVING,
  apply(fx) {
    const bench = fx.me().bench;
    if (!bench.length) return fx.log('There is no one on the bench to switch with.');
    const picks = fx.ask('promote', 'Choose who steps up', bench.map((c) => c.uid), 1, 1);
    if (picks) fx.switchIn(fx.src.player, picks[0]);
  },
});
