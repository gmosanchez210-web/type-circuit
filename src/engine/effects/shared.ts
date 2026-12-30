import { z } from 'zod';
import { EffectSchema } from '../../content/schema.ts';

export const effects = z.array(EffectSchema);
export const count = z.number().int().positive();
export const status = z.enum(['asleep', 'paralyzed', 'poisoned', 'burned', 'confused']);
export const modifier = z.discriminatedUnion('stat', [
  z.strictObject({ stat: z.literal('damageDealt'), amount: z.number().int(), vs: z.literal('grand').optional() }),
  z.strictObject({ stat: z.enum(['damageTaken', 'maxHp', 'retreatCost']), amount: z.number().int() }),
  z.strictObject({ stat: z.enum(['noWeakness', 'retreatLock', 'benchImmune', 'shieldAll', 'blockBasic']) }),
  z.strictObject({ stat: z.literal('attackLock'), attack: z.string().optional() }),
  z.strictObject({ stat: z.literal('prizeValue'), value: z.number().int().min(0).optional(), delta: z.number().int().optional() }),
]);
export const modifiers = z.array(modifier).min(1);
