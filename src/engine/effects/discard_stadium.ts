import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

/** Sends the Stadium in play to its owner's discard pile. */
export default defineEffect({
  name: 'discard_stadium',
  params: z.strictObject({}),
  where: RESOLVING,
  apply(fx) {
    const st = fx.s.stadium;
    if (!st) return fx.log('There is no Stadium in play.');
    fx.s.stadium = null;
    fx.s.players[st.owner].discard.push(st.inst);
    fx.log(`${fx.card(st.inst).name} is discarded.`);
  },
});
