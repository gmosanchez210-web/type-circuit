/**
 * Writes the printed text for a list of effects. Seed cards must print exactly this
 * (validate:content checks), so a card can never say one thing and do another.
 */
import type { Card, Effect, TypeChart } from '../src/content/schema.ts';
import type { Modifier, Status } from '../src/engine/index.ts';

type E = Effect & Record<string, any>;
export type Where = 'attack' | 'ability' | 'trainer' | 'stadium' | 'tool' | 'card';
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const low = (s: string) => (/^(This|Your|During|Switch|Draw|Heal|Attach|Search|Discard|Flip) /.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const status = (s: Status) => cap(s);
const some = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
/** House name for the one-copy-per-deck rule. */
export const ONE_PER_DECK = 'Solo';
const FOE = "your opponent's Active creature";

export function cardText(chart: TypeChart) {
  const name = (id?: string) => { const t = chart.types.find((x) => x.id === id); return t ? `${t.name} ` : ''; };

  /** Modifiers on "who", which reads as a possessive in "The attacks of who". */
  const modifiers = (list: Modifier[], who: string, plural: boolean): string => list.map((m) => {
    const is = plural ? '' : 's';
    switch (m.stat) {
      case 'damageDealt': return `The attacks of ${who} do ${Math.abs(m.amount)} ${m.amount < 0 ? 'less' : 'more'} damage to ${FOE}${m.vs ? ' if it is worth 2 or more Prize cards' : ''} (before applying Weakness and Resistance).`;
      case 'damageTaken': return `${cap(who)} take${is} ${Math.abs(m.amount)} ${m.amount < 0 ? 'less' : 'more'} damage from attacks (after applying Weakness and Resistance).`;
      case 'maxHp': return `${cap(who)} get${is} +${m.amount} HP.`;
      case 'retreatCost': return `${cap(who)} pay${is} ${Math.abs(m.amount)} ${m.amount < 0 ? 'less' : 'more'} Energy to retreat.`;
      case 'benchImmune': return `${cap(who)} take${is} no damage from attacks on the Bench.`;
      case 'noWeakness': return `${cap(who)} ha${plural ? 've' : 's'} no Weakness.`;
      case 'retreatLock': return `${cap(who)} can't retreat.`;
      case 'attackLock': return `${cap(who)} can't ${m.attack ? `use ${m.attack}` : 'use attacks'}.`;
      case 'shieldAll': return `${cap(who)} take${is} no damage from attacks this turn.`;
      case 'blockBasic': return `${cap(who)} take${is} no damage from Basic creatures this turn.`;
      case 'prizeValue': return `${cap(who)} ${plural ? 'are' : 'is'} worth ${m.value ?? `${m.delta} more`} Prize cards.`;
    }
  }).join(' ');

  function one(e: E, where: Where, base: number): string {
    const more = base > 0 ? 'more ' : '';
  const CONDITION: Record<string, string> = { defenderHurt: 'the Defending creature already has damage on it', selfHurt: 'this creature already has damage on it', defenderStatused: 'the Defending creature is affected by a Special Condition', defenderGrand: 'the Defending creature is worth 2 or more Prize cards', behindPrizes: 'you have fewer Prize cards remaining than your opponent' };
    const self = where === 'trainer' ? 'your Active creature' : 'this creature';
    switch (e.op) {
      case 'prize_damage': return `This attack does ${e.amount} ${more}damage for each Prize card ${e.taken === 'self' ? 'you have' : 'your opponent has'} taken.`;
      case 'heal_each': return `Heal ${e.amount} damage from each of your creatures.`;
      case 'discard_tools': return `Discard all Tools from ${e.target === 'selfAll' ? 'each of your creatures' : e.target === 'foeAll' ? "each of your opponent's creatures" : FOE}.`;
      case 'energy_grab': return `Put ${e.count === 1 ? 'an Energy card' : `${e.count} Energy cards`} from your discard pile into your hand.`;
      case 'bench_all': return `This attack does ${e.amount} ${more}damage to each of your opponent's Benched creatures.`;
      case 'discard_stadium': return 'Discard a Stadium in play.';
      case 'foe_reset': return `Your opponent shuffles their hand into their deck and draws ${some(e.draw, 'a card', 'cards')}.`;
      case 'damage': return e.target === 'self' ? `This creature also does ${e.amount} damage to itself.`
        : where === 'attack' ? `This attack does ${e.amount} more damage.` : `Do ${e.amount} damage to ${FOE}.`;
      case 'damagePerEnergy': return `This attack does ${e.amount} ${more}damage for each ${name(e.type)}Energy attached to ${e.of === 'both' ? 'both Active creatures' : e.of === 'defender' ? FOE : 'this creature'}.`;
      case 'damagePerCounter': return `This attack does ${e.amount} ${more}damage for each damage counter on ${e.of === 'defender' ? FOE : 'this creature'}.`;
      case 'tera_bench_immune': return "As long as this creature is on your Bench, prevent all damage done to this creature by attacks (both yours and your opponent's).";
      case 'mega_end_turn': return e.when === 'evolve' ? 'When this creature evolves, your turn ends.' : 'Your turn ends after this creature attacks.';
      case 'ace_spec': return `You can't have more than 1 ${ONE_PER_DECK} card in your deck.`;
      case 'prize_take_extra': return `If ${FOE} is an Evolution creature and is Knocked Out this turn, take ${e.count ?? 1} more Prize card${(e.count ?? 1) === 1 ? '' : 's'}.`;
      case 'hand_reset': return `${e.comebackPrizes ? `You can play this card only if your opponent has ${e.comebackPrizes} Prize card${e.comebackPrizes === 1 ? '' : 's'} remaining. ` : ''}Shuffle your hand into your deck. Then, draw ${some(e.draw ?? 4, 'a card', 'cards')}.`;
      case 'damage_per_bench': return `This attack does ${e.amount} ${more}damage for each ${e.of === 'opponent' ? "of your opponent's Benched creatures" : e.of === 'both' ? "Benched creature (both yours and your opponent's)" : 'of your Benched creatures'}.`;
      case 'coin_multi': return `Flip a coin until you get tails. This attack does ${e.amount ?? 30} ${more}damage for each heads.`;
      case 'tool_damage_bonus': return modifiers([{ stat: 'damageDealt', amount: e.amount, vs: e.vs }], 'the creature this card is attached to', false);
      case 'stadium_damage_mod': return modifiers([{ stat: 'damageDealt', amount: e.amount }], `all ${name(e.type)}creatures`, true).replace(` to ${FOE}`, '');
      case 'recycle_item': return `Put the top ${some(e.count ?? 1, 'Item card', 'Item cards')} of your discard pile on the bottom of your deck.`;
      case 'flipUntilTails': return `Flip a coin until you get tails. ${e.perHeads.map((x: E) => (x.op === 'damage' ? `This attack does ${x.amount} ${more}damage for each heads.` : `For each heads, ${low(one(x, where, base))}`)).join(' ')}`;
      case 'coinFlip': {
        const heads: E[] = e.heads ?? [], tails: E[] = e.tails ?? [];
        if (tails[0]?.op === 'failAttack') return 'Flip a coin. If tails, this attack does nothing.';
        if ((e.count ?? 1) > 1) return heads[0].op === 'damage' ? `Flip ${e.count} coins. This attack does ${heads[0].amount} ${more}damage for each heads.` : `Flip ${e.count} coins. For each heads, ${low(one(heads[0], where, base))}`;
        const side = (list: E[]) => list.map((x) => one(x, where, 1)).map((t, i) => (i ? t : low(t))).join(' ');
        return `Flip a coin.${heads.length ? ` If heads, ${side(heads)}` : ''}${tails.length ? ` If tails, ${side(tails)}` : ''}`;
      }
      // Only inside a "damaged" trigger, where the opposing active is the attacker.
      case 'strikeBack': return `Do ${e.amount} damage to the Attacking creature.`;
      case 'failAttack': return 'This attack does nothing.';
      case 'discardEnergy': return `Discard ${e.count === 'all' ? 'all' : e.count === 1 ? 'an' : e.count} ${name(e.type)}Energy from ${e.target === 'defender' ? FOE : self}.`;
      case 'heal': return `Heal ${e.amount} damage from ${e.target === 'choose' ? '1 of your creatures' : e.target === 'active' ? 'your Active creature' : 'this creature'}.`;
      case 'draw': return `Draw ${some(e.count, 'a card', 'cards')}.`;
      case 'searchDeck': {
        const f = e.filter ?? {}, n = e.count === 1 ? 'a' : `up to ${e.count}`, it = e.count === 1 ? 'it' : 'them';
        const what = f.kind === 'energy' ? `Basic ${name(f.type)}Energy card${e.count > 1 ? 's' : ''}`
          : f.trainerType ? `${cap(f.trainerType)} card${e.count > 1 ? 's' : ''}`
            : `${f.stage === 'basic' ? 'Basic ' : f.stage ? `Stage ${f.stage.slice(-1)} ` : ''}${name(f.type)}creature${e.count > 1 ? 's' : ''}`;
        return e.to === 'bench' ? `Search your deck for ${n} ${what} and put ${it} onto your Bench. Then, shuffle your deck.`
          : `Search your deck for ${n} ${what}, reveal ${it}, and put ${it} into your hand. Then, shuffle your deck.`;
      }
      case 'attachFromDiscard': return `Attach ${e.count === 1 ? 'a' : `up to ${e.count}`}${e.basic ? ' Basic' : ''} ${name(e.type)}Energy card${e.count > 1 ? 's' : ''} from your discard pile to ${e.target === 'active' ? 'your Active creature' : 'this creature'}.`;
      case 'benchSnipe': return `This attack ${base > 0 ? 'also ' : ''}does ${e.amount} damage to ${e.count ?? 1} of your opponent's Benched creatures. (Don't apply Weakness and Resistance for Benched creatures.)`;
      case 'inflictStatus': return e.target === 'self' ? `${cap(self)} is now ${status(e.status)}.` : `${cap(FOE)} is now ${status(e.status)}.`;
      case 'cureStatuses': return `${e.target === 'self' ? 'This creature' : 'Your Active creature'} recovers from all Special Conditions.`;
      case 'prizeValue': return `If ${FOE} is Knocked Out this turn, take ${e.delta} more Prize card${e.delta === 1 ? '' : 's'}.`;
      case 'noWeakness': return where === 'ability' ? 'This creature has no Weakness.' : "During your opponent's next turn, this creature has no Weakness.";
      case 'retreatLock': return where === 'ability' ? `${cap(FOE)} can't retreat.` : "During your opponent's next turn, the Defending creature can't retreat.";
      case 'attack_lock': return e.target === 'defender'
        ? `During your opponent's next turn, the Defending creature can't ${e.attack ? `use ${e.attack}` : 'use attacks'}.`
        : `During your next turn, this creature can't ${e.attack ? `use ${e.attack}` : 'use attacks'}.`;
      case 'pierce': return (e.scope ?? 'all') === 'effects' ? `This attack's damage isn't affected by any effects on ${FOE}.`
        : e.scope === 'resist' ? "This attack's damage isn't affected by Resistance."
          : e.scope === 'wr' ? "This attack's damage isn't affected by Weakness or Resistance."
            : `This attack's damage isn't affected by Weakness, Resistance, or any other effects on ${FOE}.`;
      case 'prevent': return e.from === 'basic'
        ? `During your opponent's next turn, prevent all damage done to ${self} by attacks from Basic creatures.`
        : `During your opponent's next turn, prevent all damage done to ${self} by attacks.`;
      case 'foe_discard': { const n = e.count ?? 1; return `Discard ${n === 1 ? 'a random card' : `${n} random cards`} from your opponent's hand.`; }
      case 'energy_move': { const n = e.count ?? 1; return `Move ${n === 1 ? 'an Energy' : `${n} Energy`} from ${self} to 1 of your Benched creatures.`; }
      case 'draw_until': return `Draw until you have ${e.hand} cards in your hand.`;
      case 'damage_if': return `If ${(CONDITION[e.when as string])}, this attack does ${e.amount} more damage.`;
      case 'damage_reduce_next': return `During your opponent's next turn, attacks used by the Defending creature do ${e.amount} less damage.`;
      case 'mill': return `Discard the top ${e.count} card${e.count === 1 ? '' : 's'} of ${e.who === 'self' ? 'your' : "your opponent's"} deck.`;
      case 'return_self': return 'Put this creature and all attached cards into your hand.';
      case 'shield': return `During your opponent's next turn, ${self} takes ${e.amount} less damage from attacks (after applying Weakness and Resistance).`;
      case 'switchSelf': return `Switch ${where === 'trainer' ? 'your Active creature' : 'this creature'} with 1 of your Benched creatures.`;
      case 'gust': return e.chooser === 'you' ? "Switch in 1 of your opponent's Benched creatures to the Active Spot."
        : "Switch out your opponent's Active creature to the Bench. (Your opponent chooses the new Active creature.)";
      case 'passiveAbility': {
        const scope = e.scope ?? 'self';
        if (scope === 'self') return modifiers(e.modifiers, 'this creature', false);
        if (scope === 'foeActive') return modifiers(e.modifiers, FOE, false);
        return modifiers(e.modifiers, `${scope === 'allies' ? 'your ' : 'all '}${name(e.type)}creatures`, true);
      }
      case 'triggeredAbility': {
        const when = { play: 'When you play this creature from your hand onto your Bench', evolve: 'When you play this creature from your hand to evolve 1 of your creatures', damaged: 'When this creature is damaged by an attack' }[e.on as 'play' | 'evolve' | 'damaged'];
        return `${when}, ${e.effects.map((x: E) => (x.op === 'damage' ? { ...x, op: 'strikeBack' } : x)).map((x: E) => one(x, 'ability', 0)).map((t: string, i: number) => (i ? t : t[0].toLowerCase() + t.slice(1))).join(' ')}`;
      }
      case 'oncePerTurnAbility': return `Once during your turn, you may ${e.effects.map((x: E) => one(x, 'ability', 0)).map((t: string, i: number) => (i ? t : t[0].toLowerCase() + t.slice(1))).join(' ')}`;
      case 'stadium': return modifiers(e.modifiers, `all ${name(e.type)}creatures`, true).replace(` to ${FOE}`, '');
      case 'tool': return (e.modifiers as Modifier[]).map((m) => modifiers([m], 'the creature this card is attached to', false)).join(' ');
      default: return `[${e.op}]`;
    }
  }
  const article = (s: string) => s.replace(/\ba (?=[AEIO][a-z])/g, 'an ');
  return (effects: Effect[], where: Where, base = 0) => article(effects.map((e) => one(e as E, where, base)).join(' '));
}

/** Places where a card's printed text differs from what its effects would print. */
export function textDrift(card: Card, write: ReturnType<typeof cardText>): string[] {
  const out: string[] = [];
  const check = (label: string, printed: string, wanted: string) => { if (printed !== wanted) out.push(`${label} prints "${printed}" but its effects say "${wanted}"`); };
  for (const a of card.attacks) check(a.name, a.text, write(a.effects, 'attack', a.damage));
  for (const a of card.abilities) check(a.name, a.text, write(a.effects, 'ability'));
  if (card.kind !== 'trainer') {
    const flags = card.effects.map((e) => write([e], 'card'));
    if (!flags.every((t) => card.rules.includes(t))) out.push(`${card.name} rules should include: "${flags.join(' ')}"`);
  } else {
    const where = card.trainerType === 'stadium' || card.trainerType === 'tool' ? card.trainerType : 'trainer';
    check(card.name, card.rules.join(' '), write(card.effects, where));
  }
  return out;
}
