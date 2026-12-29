import { z } from 'zod';
import { defineEffect } from './def.ts';

/** On a card or ability: locks the opposing active. In an attack: lasts through the opponent's next turn. */
export default defineEffect({
  name: 'retreatLock',
  params: z.strictObject({}),
  where: ['attack', 'nested', 'trainer', 'ability', 'card'],
  grant: () => ({ scope: 'foeActive', modifiers: [{ stat: 'retreatLock' }] }),
  apply(fx) {
    const c = fx.foe().active;
    if (!c) return;
    fx.timed(c, { stat: 'retreatLock' }, 1);
    fx.log(`${fx.name(c)} can't retreat.`);
  },
});
