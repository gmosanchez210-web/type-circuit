import { z } from 'zod';
import { CREATURE_KIND } from '../../content/schema.ts';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

export default defineEffect({
  name: 'searchDeck',
  params: z.strictObject({
    count,
    to: z.enum(['hand', 'bench']).default('hand'),
    filter: z.strictObject({
      kind: z.enum([CREATURE_KIND, 'trainer', 'energy']).optional(),
      stage: z.enum(['basic', 'stage1', 'stage2']).optional(),
      trainerType: z.enum(['item', 'supporter', 'stadium', 'tool']).optional(),
      type: z.string().optional(),
      basicEnergy: z.boolean().optional(),
    }).default({}),
  }).refine((p) => p.to === 'hand' || (p.filter.kind === CREATURE_KIND && p.filter.stage === 'basic'), 'only basics can go to the bench'),
  where: RESOLVING,
  apply(fx, { count: n, to, filter: f }) {
    const me = fx.me();
    const options = me.deck.filter((i) => {
      const c = fx.card(i);
      return (!f.kind || c.kind === f.kind) && (!f.stage || c.stage === f.stage)
        && (!f.trainerType || c.trainerType === f.trainerType) && (!f.type || c.types.includes(f.type))
        && (f.basicEnergy === undefined || !!c.basicEnergy === f.basicEnergy)
        && (to === 'hand' || fx.playable(i));
    });
    const max = Math.min(n, options.length, to === 'bench' ? fx.benchSpace() : n);
    const picks = max > 0 ? fx.ask('search', `Choose up to ${max} from your deck`, options.map((i) => i.uid), 0, max) : [];
    if (!picks) return;
    const found = me.deck.filter((i) => picks.includes(i.uid));
    me.deck = me.deck.filter((i) => !picks.includes(i.uid));
    if (to === 'hand') me.hand.push(...found);
    else found.forEach((i) => fx.bench(i));
    fx.shuffleDeck();
    fx.log(found.length ? `${fx.who()} found ${found.map((i) => fx.card(i).name).join(', ')}.` : `${fx.who()} found nothing.`);
  },
});
