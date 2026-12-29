import { z } from 'zod';
import { defineEffect } from './def.ts';

/** On a card or ability: always on. In an attack: lasts through the opponent's next turn. */
export default defineEffect({
  name: 'noWeakness',
  params: z.strictObject({}),
  where: ['attack', 'nested', 'trainer', 'ability', 'card'],
  grant: () => ({ scope: 'self', modifiers: [{ stat: 'noWeakness' }] }),
  apply(fx) {
    const c = fx.self();
    if (!c) return;
    fx.timed(c, { stat: 'noWeakness' }, 1);
    fx.log(`${fx.name(c)} covers its weakness.`);
  },
});
