import { z } from 'zod';
import { other } from '../queries.ts';
import { RESOLVING, defineEffect } from './def.ts';

/** Sends the opposing active creature to the bench. `chooser` says who picks its replacement. */
export default defineEffect({
  name: 'gust',
  params: z.strictObject({ chooser: z.enum(['you', 'opponent']) }),
  where: RESOLVING,
  apply(fx, { chooser }) {
    const bench = fx.foe().bench;
    if (!bench.length) return fx.log('The opposing bench is empty.');
    const foe = other(fx.src.player);
    const uids = bench.map((c) => c.uid);
    const picks = chooser === 'you'
      ? fx.ask('gust', 'Choose who the opponent must bring up', uids, 1, 1)
      : fx.ask('promote', 'Choose who steps up', uids, 1, 1, foe);
    if (picks) fx.switchIn(foe, picks[0]);
  },
});
