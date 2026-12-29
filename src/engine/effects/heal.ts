import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'heal',
  params: z.strictObject({ amount: count, target: z.enum(['self', 'active', 'choose']).default('self') }),
  where: RESOLVING,
  apply(fx, { amount, target }) {
    let c = target === 'self' ? fx.self() : fx.me().active;
    if (target === 'choose') {
      const hurt = fx.mine().filter((x) => x.damage > 0);
      const picks = fx.ask('heal', `Heal ${amount} damage from`, hurt.map((x) => x.uid), Math.min(1, hurt.length), 1);
      if (!picks) return;
      c = hurt.find((x) => x.uid === picks[0]) ?? null;
    }
    if (!c?.damage) return fx.log('There is no damage to heal.');
    const healed = Math.min(amount, c.damage);
    c.damage -= healed;
    fx.log(`${fx.name(c)} heals ${healed}.`);
  },
});
