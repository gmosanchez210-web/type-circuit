import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Shuffles your hand into your deck and draws a new one. `comebackPrizes` limits it to when the opponent is about to win. */
export default defineEffect({
  name: 'hand_reset',
  params: z.strictObject({ draw: count.default(4), comebackPrizes: count.optional() }),
  where: RESOLVING,
  canPlay: (s, player, p) => (p.comebackPrizes !== undefined && s.players[player === 0 ? 1 : 0].prizes.length > p.comebackPrizes
    ? `Playable once your opponent has ${p.comebackPrizes} prize${p.comebackPrizes === 1 ? '' : 's'} left.` : null),
  apply(fx, p) {
    const me = fx.me();
    me.deck.push(...me.hand);
    me.hand = [];
    fx.shuffleDeck();
    me.hand = me.deck.splice(0, p.draw);
    fx.log(`${fx.who()} drew a fresh hand of ${me.hand.length}.`);
  },
});
