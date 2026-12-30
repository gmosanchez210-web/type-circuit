import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';

/**
 * Seals an attack. With `attack` only that named attack is locked, without it every attack is.
 * A lock on your own creature has to outlast the opponent's turn, so its timer is two turns.
 */
export default defineEffect({
  name: 'attack_lock',
  params: z.strictObject({
    target: z.enum(['self', 'defender']).default('self'),
    attack: z.string().min(1).optional(),
  }),
  where: RESOLVING,
  apply(fx, { target, attack }) {
    const c = target === 'defender' ? fx.foe().active : fx.self();
    if (!c) return;
    const mod = attack ? { stat: 'attackLock' as const, attack } : { stat: 'attackLock' as const };
    fx.timed(c, mod, target === 'defender' ? 1 : 2);
    fx.log(attack ? `${fx.name(c)} can't use ${attack}.` : `${fx.name(c)} can't attack.`);
  },
});
