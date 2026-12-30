#!/usr/bin/env node
/**
 * Converts cards shaped like pokemontcg.io v2 `data` into the internal card format.
 *
 *   node scripts/import-tcg.mjs in.json [--out content/cards.imported.json]
 *                                       [--report import-report.md] [--types map.json]
 *
 * It never guesses. A text maps only if every word of it is recognised by the rules below; otherwise
 * the whole text becomes one { op: "manual", text, source } effect. The engine blocks such cards and
 * the report lists them. `--types` renames source types, e.g. { "Colorless": "my-type" }.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SCHEMA_VERSION = 1;
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const num = (s) => NUMBERS[s.toLowerCase()] ?? Number(s);
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9_.-]+/g, '-').replace(/^[^a-z0-9]+|-+$/g, '');
const tidy = (s) => String(s ?? '').normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const capital = (s) => s[0].toUpperCase() + s.slice(1);

// Shared vocabulary for the patterns.
const P = 'Pok[eé]mon';
const N = '(\\d+|an?|one|two|three|four)';
const TYPE = '(?:([A-Z][a-z]+) )?';
const FOE = `your opponent's Active ${P}`;
const STATUS = '(Asleep|Burned|Confused|Paralyzed|Poisoned)';
const SHUFFLE = ' Then, shuffle your deck\\.';

/**
 * [where it may appear, pattern, build(match, type)]. build returns { effects, mode?, amount? } or null.
 * mode says how the text relates to the printed damage, and is checked against it:
 *   times = replaces "30x", plus = adds to "30+", instead = the printed damage must be blank.
 */
const ANY = ['attack', 'ability', 'trainer'];
const CREATURE = ['attack', 'ability'];
const RULES = [
  [ANY, `Draw ${N} cards?\\.`, (m) => ({ effects: [{ op: 'draw', count: num(m[1]) }] })],
  [CREATURE, `Heal (\\d+) damage from this ${P}\\.`, (m) => ({ effects: [{ op: 'heal', amount: +m[1], target: 'self' }] })],
  [ANY, `Heal (\\d+) damage from (?:1|one) of your ${P}\\.`, (m) => ({ effects: [{ op: 'heal', amount: +m[1], target: 'choose' }] })],
  [ANY, `Heal (\\d+) damage from your Active ${P}\\.`, (m) => ({ effects: [{ op: 'heal', amount: +m[1], target: 'active' }] })],
  [ANY, `Your Active ${P} recovers from all Special Conditions\\.`, () => ({ effects: [{ op: 'cureStatuses', target: 'active' }] })],
  [CREATURE, `This ${P} recovers from all Special Conditions\\.`, () => ({ effects: [{ op: 'cureStatuses', target: 'self' }] })],
  [ANY, `(?:The Defending ${P}|${capital(FOE)}) is now ${STATUS}(?: and ${STATUS})?\\.`, (m) => ({
    effects: [m[1], m[2]].filter(Boolean).map((s) => ({ op: 'inflictStatus', status: s.toLowerCase(), target: 'defender' })),
  })],
  [CREATURE, `This ${P} is now ${STATUS}\\.`, (m) => ({ effects: [{ op: 'inflictStatus', status: m[1].toLowerCase(), target: 'self' }] })],

  [['attack'], `This attack does (\\d+) (more )?damage for each ${TYPE}Energy attached to (this ${P}|${FOE}|both Active ${P})\\.`, (m, type) => {
    const t = m[3] && type(m[3]);
    if (m[3] && !t) return null;
    const of = m[4].startsWith('this') ? 'self' : m[4].startsWith('both') ? 'both' : 'defender';
    return { effects: [{ op: 'damagePerEnergy', amount: +m[1], ...(t ? { type: t } : {}), of }], mode: m[2] ? 'plus' : 'times', amount: +m[1] };
  }],
  [['attack'], 'Flip a coin until you get tails\\. This attack does (\\d+) (more )?damage for each heads\\.', (m) => ({
    effects: [{ op: 'flipUntilTails', perHeads: [{ op: 'damage', amount: +m[1] }] }], mode: m[2] ? 'plus' : 'times', amount: +m[1],
  })],
  [['attack'], 'Flip (\\d+) coins\\. This attack does (\\d+) (more )?damage for each heads\\.', (m) => ({
    effects: [{ op: 'coinFlip', count: +m[1], heads: [{ op: 'damage', amount: +m[2] }] }], mode: m[3] ? 'plus' : 'times', amount: +m[2],
  })],
  [ANY, 'Flip a coin\\. If heads, ([^.]+\\.)(?: If tails, ([^.]+\\.))?', (m, type, where) => {
    const sides = [m[1], m[2]].map((t) => (t ? mapText(capital(t), where, type) : { effects: [], modes: [] }));
    if (sides.some((s) => !s || s.modes.some((x) => x.mode !== 'plus'))) return null;
    const [heads, tails] = sides.map((s) => s.effects);
    return { effects: [{ op: 'coinFlip', heads, ...(tails.length ? { tails } : {}) }], mode: sides.some((s) => s.modes.length) ? 'plus' : undefined };
  }],
  [['attack'], 'Flip a coin\\. If tails, this attack does nothing\\.', () => ({ effects: [{ op: 'coinFlip', tails: [{ op: 'failAttack' }] }] })],
  [['attack'], `This attack does (\\d+) (more )?damage for each damage counter on (this ${P}|${FOE})\\.`, (m) => ({
    effects: [{ op: 'damagePerCounter', amount: +m[1], of: m[3].startsWith('this') ? 'self' : 'defender' }], mode: m[2] ? 'plus' : 'times', amount: +m[1],
  })],
  [['attack'], `This attack does (\\d+) (more )?damage for each of your (opponent's )?Benched ${P}\\.`, (m) => ({
    effects: [{ op: 'damage_per_bench', amount: +m[1], of: m[3] ? 'opponent' : 'self' }], mode: m[2] ? 'plus' : 'times', amount: +m[1],
  })],
  [['trainer'], `Shuffle your hand into your deck\\. Then, draw ${N} cards\\.`, (m) => ({ effects: [{ op: 'hand_reset', draw: num(m[1]) }] })],
  [['trainer', 'tool', 'stadium'], "You can't have more than 1 ACE SPEC card in your deck\\.", () => ({ effects: [{ op: 'ace_spec' }] })],
  [['attack'], 'This attack does (\\d+) more damage\\.', (m) => ({ effects: [{ op: 'damage', amount: +m[1] }], mode: 'plus' })],
  [['attack'], `This ${P} also does (\\d+) damage to itself\\.`, (m) => ({ effects: [{ op: 'damage', amount: +m[1], target: 'self' }] })],
  [['attack'], `This attack (also )?does (\\d+) damage to (\\d) of your opponent's Benched ${P}\\.(?: \\(Don't apply Weakness and Resistance for Benched ${P}\\.\\))?`, (m) => ({
    effects: [{ op: 'benchSnipe', amount: +m[2], count: +m[3] }], mode: m[1] ? undefined : 'instead',
  })],

  [ANY, `Discard (all|${N.slice(1, -1)}) ${TYPE}Energy from (this ${P}|${FOE})\\.`, (m, type, where) => {
    const t = m[2] && type(m[2]);
    // A trainer card has no "this creature".
    if ((m[2] && !t) || (where === 'trainer' && m[3].startsWith('this'))) return null;
    return { effects: [{ op: 'discardEnergy', count: m[1] === 'all' ? 'all' : num(m[1]), ...(t ? { type: t } : {}), target: m[3].startsWith('this') ? 'self' : 'defender' }] };
  }],
  [CREATURE, `Attach (up to )?${N} (Basic )?${TYPE}Energy cards? from your discard pile to this ${P}\\.`, (m, type) => {
    const t = m[4] && type(m[4]);
    if (m[4] && !t) return null;
    return { effects: [{ op: 'attachFromDiscard', count: num(m[2]), ...(t ? { type: t } : {}), ...(m[3] ? { basic: true } : {}), target: 'self' }] };
  }],
  [['attack'], `Switch this ${P} with (?:1|one) of your Benched ${P}\\.`, () => ({ effects: [{ op: 'switchSelf' }] })],
  [['trainer'], `Switch your Active ${P} with (?:1|one) of your Benched ${P}\\.`, () => ({ effects: [{ op: 'switchSelf' }] })],
  [ANY, `Switch out ${FOE} to the Bench\\. \\(Your opponent chooses the new Active ${P}\\.\\)`, () => ({ effects: [{ op: 'gust', chooser: 'opponent' }] })],
  [ANY, `Switch in (?:1|one) of your opponent's Benched ${P} to the Active Spot\\.`, () => ({ effects: [{ op: 'gust', chooser: 'you' }] })],
  [['attack'], `During your opponent's next turn, this ${P} takes (\\d+) less damage from attacks \\(after applying Weakness and Resistance\\)\\.`, (m) => ({ effects: [{ op: 'shield', amount: +m[1] }] })],

  [ANY, `Search your deck for (?:up to )?${N} Basic ${P} and put (?:it|them) onto your Bench\\.${SHUFFLE}`, (m) => ({
    effects: [{ op: 'searchDeck', count: num(m[1]), filter: { kind: 'pokemon', stage: 'basic' }, to: 'bench' }],
  })],
  [ANY, `Search your deck for (?:up to )?${N} (Basic )?${P}, reveal (?:it|them), and put (?:it|them) into your hand\\.${SHUFFLE}`, (m) => ({
    effects: [{ op: 'searchDeck', count: num(m[1]), filter: { kind: 'pokemon', ...(m[2] ? { stage: 'basic' } : {}) }, to: 'hand' }],
  })],
  [ANY, `Search your deck for (?:up to )?${N} Basic Energy cards?, reveal (?:it|them), and put (?:it|them) into your hand\\.${SHUFFLE}`, (m) => ({
    effects: [{ op: 'searchDeck', count: num(m[1]), filter: { kind: 'energy', basicEnergy: true }, to: 'hand' }],
  })],

  [['attack'], `During your opponent's next turn, (?:the Defending ${P}|that ${P}) can't retreat\\.`, () => ({ effects: [{ op: 'retreatLock' }] })],
  [['attack'], `During your opponent's next turn, this ${P} has no Weakness\\.`, () => ({ effects: [{ op: 'noWeakness' }] })],

  // Whole abilities.
  [['static'], `This ${P} has no Weakness\\.`, () => ({ effects: [{ op: 'noWeakness' }] })],
  [['static'], `${capital(FOE)} can't retreat\\.`, () => ({ effects: [{ op: 'retreatLock' }] })],
  [['static'], `This ${P} takes (\\d+) less damage from attacks \\(after applying Weakness and Resistance\\)\\.`, (m) => ({
    effects: [{ op: 'passiveAbility', scope: 'self', modifiers: [{ stat: 'damageTaken', amount: -m[1] }] }],
  })],
  [['static'], 'Once during your turn(?: \\(before your attack\\))?, you may (.+)', (m, type) => {
    const inner = mapText(capital(m[1]), 'ability', type);
    return inner && { effects: [{ op: 'oncePerTurnAbility', effects: inner.effects }] };
  }],

  // Whole tools.
  [['tool'], `The ${P} this card is attached to gets \\+(\\d+) HP\\.`, (m) => ({ effects: [{ op: 'tool', modifiers: [{ stat: 'maxHp', amount: +m[1] }] }] })],
  [['tool'], `The attacks of the ${P} this card is attached to do (\\d+) more damage to ${FOE} \\(before applying Weakness and Resistance\\)\\.`, (m) => ({
    effects: [{ op: 'tool', modifiers: [{ stat: 'damageDealt', amount: +m[1] }] }],
  })],
  // Real-card wording, pass 3.
  [['attack'], `During your opponent's next turn, (?:the Defending ${P}|that ${P}) can't (?:use attacks|attack)\\.`, () => ({ effects: [{ op: 'attack_lock', target: 'defender' }] })],
  [['attack'], `During your opponent's next turn, (?:the Defending ${P}|that ${P}) can't use ([^.]+)\\.`, (m) => ({ effects: [{ op: 'attack_lock', target: 'defender', attack: m[1] }] })],
  [['attack'], `During your next turn, this ${P} can't (?:use attacks|attack)\\.`, () => ({ effects: [{ op: 'attack_lock' }] })],
  [['attack'], `During your next turn, this ${P} can't use ([^.]+)\\.`, (m) => ({ effects: [{ op: 'attack_lock', attack: m[1] }] })],
  [['attack'], `This attack's damage isn't affected by Weakness, Resistance, or any other effects on ${FOE}\\.`, () => ({ effects: [{ op: 'pierce' }] })],
  [ANY, `Draw until you have (\\d+) cards in your hand\\.`, (m) => ({ effects: [{ op: 'draw_until', hand: +m[1] }] })],
  [['attack'], `If the Defending ${P} already has damage on it, this attack does (\\d+) more damage\\.`, (m) => ({ effects: [{ op: 'damage_if', amount: +m[1], when: 'defenderHurt' }], mode: 'plus', amount: +m[1] })],
  [['attack'], `If this ${P} already has damage on it, this attack does (\\d+) more damage\\.`, (m) => ({ effects: [{ op: 'damage_if', amount: +m[1], when: 'selfHurt' }], mode: 'plus', amount: +m[1] })],
  [['attack'], `If the Defending ${P} is affected by a Special Condition, this attack does (\\d+) more damage\\.`, (m) => ({ effects: [{ op: 'damage_if', amount: +m[1], when: 'defenderStatused' }], mode: 'plus', amount: +m[1] })],
  [['attack'], `If the Defending ${P} is worth 2 or more Prize cards, this attack does (\\d+) more damage\\.`, (m) => ({ effects: [{ op: 'damage_if', amount: +m[1], when: 'defenderGrand' }], mode: 'plus', amount: +m[1] })],
  [['attack'], `If you have fewer Prize cards remaining than your opponent, this attack does (\\d+) more damage\\.`, (m) => ({ effects: [{ op: 'damage_if', amount: +m[1], when: 'behindPrizes' }], mode: 'plus', amount: +m[1] })],
  [['attack'], `During your opponent's next turn, attacks used by the Defending ${P} do (\\d+) less damage(?: \\(before applying Weakness and Resistance\\))?\\.`, (m) => ({ effects: [{ op: 'damage_reduce_next', amount: +m[1] }] })],
  [ANY, `Discard the top (?:card|(\\d+) cards?) of your opponent's deck\\.`, (m) => ({ effects: [{ op: 'mill', count: m[1] ? +m[1] : 1 }] })],
  [ANY, `Put this ${P} and all attached cards into your hand\\.`, () => ({ effects: [{ op: 'return_self' }] })],
  [['attack'], `You may switch this ${P} with (?:\\d+|an?|one) of your Benched ${P}\\.`, () => ({ effects: [{ op: 'switchSelf' }] })],
  [['attack'], `This attack (also )?does (\\d+) damage to (\\d+|one) of your opponent's Benched ${P}\\. \\(Don't apply Weakness and Resistance for Benched ${P}\\.\\)`, (m) => ({ effects: [{ op: 'benchSnipe', amount: +m[2], count: m[3] === 'one' ? 1 : +m[3] }], mode: m[1] ? undefined : 'instead' })],
  // Real-card wording, pass 4.
  [['attack'], `This attack does (\\d+) more damage for each Prize card your opponent has taken\\.`, (m) => ({
    effects: [{ op: 'prize_damage', amount: +m[1] }], mode: 'plus', amount: +m[1],
  })],
  [ANY, `Heal (\\d+) damage from each of your (?:${P}|creatures)\\.`, (m) => ({ effects: [{ op: 'heal_each', amount: +m[1] }] })],
  [['attack', 'trainer', 'ability'], `Discard all (?:${P} )?Tools from (?:${FOE}|your opponent's Active creature)\\.`, () => ({ effects: [{ op: 'discard_tools', target: 'foeActive' }] })],
  [['attack', 'trainer', 'ability'], `Discard all (?:${P} )?Tools from each of your opponent's (?:${P}|creatures)\\.`, () => ({ effects: [{ op: 'discard_tools', target: 'foeAll' }] })],
  [ANY, `Put (?:a|an|(\\d+)) Energy cards? from your discard pile into your hand\\.`, (m) => ({ effects: [{ op: 'energy_grab', count: m[1] ? +m[1] : 1 }] })],
  // Real-card wording, pass 5.
  [['attack'], `This attack (also )?does (\\d+) damage to each of your opponent's Benched ${P}\\.`, (m) => ({
    effects: [{ op: 'bench_all', amount: +m[2] }], mode: m[1] ? undefined : 'instead',
  })],
  [['attack', 'trainer', 'static', 'ability'], `Discard (?:a|the) Stadium in play\\.`, () => ({ effects: [{ op: 'discard_stadium' }] })],
  [['attack', 'trainer', 'static', 'ability'], `Your opponent shuffles their hand into their deck and draws ${N} cards?\\.`, (m) => ({ effects: [{ op: 'foe_reset', draw: num(m[1]) }] })],
  // Real-card wording, pass 6.
  [['attack'], `This attack's damage isn't affected by any effects on ${FOE}\\.`, () => ({ effects: [{ op: 'pierce', scope: 'effects' }] })],
  [['attack'], `This attack's damage isn't affected by Resistance\\.`, () => ({ effects: [{ op: 'pierce', scope: 'resist' }] })],
  [['attack'], `This attack's damage isn't affected by Weakness or Resistance\\.`, () => ({ effects: [{ op: 'pierce', scope: 'wr' }] })],
  [['attack'], `During your opponent's next turn, prevent all damage done to this ${P} by attacks from Basic ${P}\\.`, () => ({ effects: [{ op: 'prevent', from: 'basic' }] })],
  [['attack'], `During your opponent's next turn, prevent all damage(?: from and effects of attacks)? done to this ${P}(?: by attacks)?\\.`, () => ({ effects: [{ op: 'prevent' }] })],
  [ANY, `You may draw cards until you have (\\d+) cards in your hand\\.`, (m) => ({ effects: [{ op: 'draw_until', hand: +m[1] }] })],
  [['attack', 'trainer', 'ability', 'static'], `Discard a random card from your opponent's hand\\.`, () => ({ effects: [{ op: 'foe_discard', count: 1 }] })],
  [['attack'], `Move an Energy from this ${P} to 1 of your Benched ${P}\\.`, () => ({ effects: [{ op: 'energy_move', count: 1 }] })],
  [['attack', 'trainer', 'ability', 'static'], `Shuffle your hand into your deck\\. Then, draw ${N} cards?\\.`, (m) => ({ effects: [{ op: 'hand_reset', draw: num(m[1]) }] })],
  [['static'], `When you play this ${P} from your hand to evolve 1 of your ${P}, (?:during your turn, )?(?:you may )?draw ${N} cards?\\.`, (m) => ({ effects: [{ op: 'triggeredAbility', on: 'evolve', effects: [{ op: 'draw', count: num(m[1]) }] }] })],
  [['static'], `Once during your turn, when you play this ${P} from your hand to evolve 1 of your ${P}, you may use this Ability\\. Draw ${N} cards?\\.`, (m) => ({ effects: [{ op: 'triggeredAbility', on: 'evolve', effects: [{ op: 'draw', count: num(m[1]) }] }] })],
  [['attack'], `Before doing damage, discard all(?: ${P})? Tools from ${FOE}\\.`, () => ({ effects: [{ op: 'discard_tools', target: 'foeActive' }] })],
  [['attack'], `This attack's damage isn't affected by Weakness or Resistance, or by any effects on ${FOE}\\.`, () => ({ effects: [{ op: 'pierce' }] })],
  [ANY, `Search your deck for (?:a|an) (Basic )?(Pokémon|Item|Supporter|Tool|Stadium|Energy) card, reveal it, and put it into your hand\\.${SHUFFLE}`, (m) => ({
    effects: [{
      op: 'searchDeck', count: 1, to: 'hand',
      filter: /^Pok/.test(m[2]) ? { kind: 'pokemon', ...(m[1] ? { stage: 'basic' } : {}) }
        : m[2] === 'Energy' ? { kind: 'energy', basicEnergy: true }
          : { trainerType: { Item: 'item', Supporter: 'supporter', Stadium: 'stadium', Tool: 'tool' }[m[2]] },
    }],
  })],
  [['static'], `Once during your turn, you may use this Ability\\. (.+)`, (m, type) => {
    const inner = mapText(capital(m[1]), 'ability', type);
    return inner && { effects: [{ op: 'oncePerTurnAbility', effects: inner.effects }] };
  }],
].map(([where, pattern, build]) => ({ where, re: new RegExp(`^${pattern}(?: |$)`), build }));

/** Maps a whole text, or returns null. `type` turns a source type name into a known type id or null. */
export function mapText(text, where, type) {
  let rest = tidy(text);
  const effects = [];
  const modes = [];
  while (rest) {
    let hit = null;
    for (const r of RULES) {
      const m = r.where.includes(where) && rest.match(r.re);
      const built = m && r.build(m, type, where);
      if (built) { hit = built; rest = rest.slice(m[0].length); break; }
    }
    if (!hit) return null;
    effects.push(...hit.effects);
    if (hit.mode) modes.push({ mode: hit.mode, amount: hit.amount });
  }
  return effects.length ? { effects, modes } : null;
}

const PRIZE_RULE = new RegExp(`^(?:[^:.]{1,30}: )?When (?:your|this) [^.,]+ is Knocked Out, your opponent takes ${N} Prize cards?\\.$`);
const BENCH_RULE = new RegExp(`^(?:[^:.]{1,20}: )?As long as this ${P} is on your Bench, prevent all damage done to this ${P} by attacks \\(both yours and your opponent's\\)\\.$`);
/** Restates turn rules the engine already enforces. Kept as text, needs no effect. */
const BOILERPLATE = [
  /^You may play (?:any number of Item cards|only (?:1|one) Supporter card) during your turn(?: \(before your attack\))?\.$/,
  new RegExp(`^Attach a ${P} Tool to (?:1|one) of your ${P} that doesn't already have a ${P} Tool attached\\.$`),
  /^You may play only (?:1|one) Stadium card during your turn\. Put it next to the Active Spot, and discard it if another Stadium comes into play\. A Stadium with the same name can't be played\.$/,
  /^You may attach any number of Pok[eé]mon Tools to your Pok[eé]mon during your turn\. You may attach only (?:1|one) Pok[eé]mon Tool to each Pok[eé]mon, and it stays attached\.$/,
];
const STAGES = { Basic: 'basic', 'Stage 1': 'stage1', 'Stage 2': 'stage2' };
const TRAINERS = { Item: 'item', Supporter: 'supporter', Stadium: 'stadium', Tool: 'tool', 'Pokémon Tool': 'tool' };
const KINDS = { Pokémon: 'pokemon', Pokemon: 'pokemon', Trainer: 'trainer', Energy: 'energy' };

/** @returns {{ card, manual: {text, source}[], unknownTypes: string[] } | { skipped: string }} */
export function importCard(src, { knownTypes, typeMap = {} }) {
  const kind = KINDS[tidy(src?.supertype)];
  if (!src?.id || !src?.name || !kind) return { skipped: !kind ? `supertype "${src?.supertype ?? ''}" is not recognised` : 'id or name is missing' };

  const manual = [];
  const unknownTypes = new Set();
  const flag = (text, source) => {
    const e = { op: 'manual', text: tidy(text) || '(blank)', source };
    manual.push(e);
    return e;
  };
  const idOf = (name) => typeMap[name] ?? slug(name);
  const known = (name) => (knownTypes.includes(idOf(name)) ? idOf(name) : null);
  /** Converts type names, flagging any the game has no data for. */
  const typeIds = (names, source, into) => names.map((name) => {
    if (!known(name)) { unknownTypes.add(idOf(name)); into.push(flag(`Unknown type: ${name}`, source)); }
    return idOf(name);
  });

  const id = slug(src.id);
  const cardFx = [];
  const subtypes = (src.subtypes ?? []).map(tidy);
  const rules = (src.rules ?? []).map(String);
  const card = {
    schemaVersion: SCHEMA_VERSION, id, name: tidy(src.name), kind, stage: null, evolvesFrom: src.evolvesFrom ? tidy(src.evolvesFrom) : null,
    hp: null, types: typeIds(src.types ?? [], 'types', cardFx), attacks: [], abilities: [], weakness: null, resistance: null,
    retreat: (src.retreatCost ?? []).length, prizeValue: 1, rules, trainerType: null, effects: cardFx,
    rarity: src.rarity ? tidy(src.rarity).toLowerCase() : null, setId: slug(src.set?.id ?? 'unknown') || 'unknown', number: String(src.number ?? ''),
    artKey: `art:card:${id}`, ...(src.images?.large ? { artUrl: String(src.images.large) } : {}),
  };

  card.attacks = (src.attacks ?? []).map((a, i) => {
    const at = `attacks[${i}]`;
    const printed = tidy(a.damage);
    const [, base = '', suffix = ''] = printed.match(/^(\d+)([+x×]?)$/) ?? [];
    const out = { name: tidy(a.name) || `Attack ${i + 1}`, cost: [], damage: Number(base || 0), ...(printed && printed !== base ? { damageText: printed } : {}), text: tidy(a.text), effects: [] };
    const free = a.cost?.length === 1 && a.cost[0] === 'Free' && !a.convertedEnergyCost;
    out.cost = free ? [] : typeIds(a.cost ?? [], `${at}.cost`, out.effects);
    if (a.convertedEnergyCost !== undefined && a.convertedEnergyCost !== out.cost.length) out.effects.push(flag(`Cost lists ${out.cost.length} Energy but totals ${a.convertedEnergyCost}`, `${at}.cost`));
    if (printed && !base) out.effects.push(flag(`Unreadable damage: ${printed}`, `${at}.damage`));

    const mapped = out.text ? mapText(out.text, 'attack', known) : { effects: [], modes: [] };
    const modes = mapped?.modes ?? [];
    const agrees = suffix === '+' ? modes.length > 0 && modes.every((m) => m.mode === 'plus')
      : suffix ? modes.length === 1 && modes[0].mode === 'times' && modes[0].amount === out.damage
        : modes.length === 0 || (!printed && modes.every((m) => m.mode === 'instead'));
    if (mapped && agrees) {
      if (suffix && suffix !== '+') out.damage = 0;
      out.effects.push(...mapped.effects);
    } else {
      out.effects.push(flag(out.text || `Damage "${printed}" has no text explaining it`, `${at}.text`));
    }
    return out;
  });

  card.abilities = (src.abilities ?? []).map((a, i) => {
    const mapped = tidy(a.type) === 'Ability' ? mapText(a.text, 'static', known) : null;
    // Two sentences could be two separate abilities or one conditional one, so only single effects map.
    const ok = mapped?.effects.length === 1;
    return { name: tidy(a.name) || `Ability ${i + 1}`, text: tidy(a.text), effects: ok ? mapped.effects : [flag(a.text, `abilities[${i}].text`)] };
  });
  if (src.ancientTrait) cardFx.push(flag(src.ancientTrait.text ?? src.ancientTrait.name, 'ancientTrait'));

  const modifier = (list, field, re, build) => {
    if (!list?.length) return null;
    const m = list.length === 1 && tidy(list[0].value).match(re);
    if (!m) { cardFx.push(flag(list.map((w) => `${w.type} ${w.value}`).join(', '), field)); return null; }
    const [type] = typeIds([list[0].type], field, cardFx);
    return { type, ...build(Number(m[1])) };
  };
  card.weakness = modifier(src.weaknesses, 'weaknesses', /^[x×]([1-9]\d*)$/, (multiplier) => ({ multiplier }));
  card.resistance = modifier(src.resistances, 'resistances', /^[-−–]([1-9]\d*)$/, (amount) => ({ amount }));

  if (kind === 'pokemon') {
    let prizeRule = false;
    rules.forEach((r, i) => {
      if (BOILERPLATE.some((b) => b.test(tidy(r)))) return;
      if (BENCH_RULE.test(tidy(r))) { cardFx.push({ op: 'tera_bench_immune' }); return; }
      const m = tidy(r).match(PRIZE_RULE);
      // A Mega Evolution ex prints two prize rules; the later one (3 cards) is the one that applies.
      if (m) { prizeRule = true; card.prizeValue = num(m[1]); return; }
      cardFx.push(flag(r, `rules[${i}]`));
    });
    const stages = subtypes.filter((s) => STAGES[s]);
    const extra = subtypes.filter((s) => !STAGES[s]);
    if (stages.length === 1) card.stage = STAGES[stages[0]];
    // One extra label is fine when the card's own printed prize rule says what it means.
    // Mega Evolution and Tera print their tags on the card face, so ex/MEGA/Tera are fine with a prize rule.
    const extrasOk = extra.length <= 2 && extra.every((s) => ['ex', 'MEGA', 'Tera'].includes(s))
      && (!extra.some((s) => s === 'ex' || s === 'MEGA') || prizeRule);
    if (stages.length !== 1 || !(extra.length <= (prizeRule ? 1 : 0) || extrasOk)) cardFx.push(flag(`Subtypes: ${subtypes.join(', ') || 'none'}`, 'subtypes'));
    if (card.stage && card.stage !== 'basic' && !card.evolvesFrom) cardFx.push(flag('Evolution without evolvesFrom', 'evolvesFrom'));
    if (card.stage === 'basic' && card.evolvesFrom) cardFx.push(flag(`Basic that evolves from ${card.evolvesFrom}`, 'evolvesFrom'));
    if (/^[1-9]\d*$/.test(tidy(src.hp))) card.hp = Number(src.hp); else cardFx.push(flag(`HP: ${src.hp ?? 'missing'}`, 'hp'));
    if (!card.types.length) cardFx.push(flag('No type listed', 'types'));
  }

  if (kind === 'trainer') {
    // The one-per-deck label carries no meaning beyond the printed rule, which must be there.
    const solo = rules.some((r) => /^You can't have more than 1 ACE SPEC card in your deck\.$/.test(tidy(r)));
    const found = new Set(subtypes.filter((s) => !(solo && s === 'ACE SPEC')).map((s) => TRAINERS[s]));
    // Older tools are printed as both Item and Tool.
    if (found.has('tool')) found.delete('item');
    const [type] = found;
    if (found.size === 1 && type) card.trainerType = type; else cardFx.push(flag(`Subtypes: ${subtypes.join(', ') || 'none'}`, 'subtypes'));
    const live = rules.map((text, i) => ({ text, i })).filter(({ text }) => !BOILERPLATE.some((b) => b.test(tidy(text))));
    const where = { tool: 'tool', stadium: 'stadium' }[card.trainerType] ?? 'trainer';
    for (const { text, i } of live) {
      const mapped = card.trainerType && mapText(text, where, known);
      cardFx.push(...(mapped ? mapped.effects : [flag(text, `rules[${i}]`)]));
    }
    if (!live.length) cardFx.push(flag('No effect text', 'rules'));
    if (card.attacks.length || card.abilities.length) cardFx.push(flag('Trainer with attacks or abilities', 'attacks'));
  }

  if (kind === 'energy') {
    if (subtypes.length === 1 && subtypes[0] === 'Basic' && !rules.length) {
      // Basic energy usually omits `types`; its name states it.
      const name = card.name.match(/^(?:Basic )?(\S+) Energy$/)?.[1];
      if (!card.types.length && name) card.types = typeIds([name], 'name', cardFx);
      if (card.types.length === 1) card.basicEnergy = true; else cardFx.push(flag(`Energy type unclear: ${card.name}`, 'types'));
    } else {
      if (rules.length) rules.forEach((r, i) => cardFx.push(flag(r, `rules[${i}]`)));
      else cardFx.push(flag(`Special energy: ${card.name}`, 'subtypes'));
    }
  }
  return { card, manual, unknownTypes: [...unknownTypes] };
}

/** Converts a list. Throws on duplicate ids. */
export function importCards(input, options) {
  const list = Array.isArray(input) ? input : input?.data;
  if (!Array.isArray(list)) throw new Error('Input must be a JSON array of cards, or an object with a "data" array');
  const cards = [], unmapped = [], skipped = [], unknownTypes = new Set(), seen = new Set();
  list.forEach((src, i) => {
    const r = importCard(src, options);
    if (r.skipped) { skipped.push({ id: String(src?.id ?? `#${i}`), name: String(src?.name ?? ''), reason: r.skipped }); return; }
    if (seen.has(r.card.id)) throw new Error(`Duplicate card id: ${r.card.id}`);
    seen.add(r.card.id);
    cards.push(r.card);
    r.unknownTypes.forEach((t) => unknownTypes.add(t));
    unmapped.push(...r.manual.map(({ text, source }) => ({ id: r.card.id, name: r.card.name, text, source })));
  });
  return { cards, unmapped, skipped, unknownTypes: [...unknownTypes].sort() };
}

export function renderReport({ cards, unmapped, skipped, unknownTypes }) {
  const blocked = new Set(unmapped.map((u) => u.id));
  const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)];
  return [
    '# Import report', '',
    `- Cards imported: ${cards.length}`,
    `- Ready to play: ${cards.length - blocked.size}`,
    `- Blocked until reviewed: ${blocked.size}`,
    `- Skipped: ${skipped.length}`,
    `- Set ids used: ${[...new Set(cards.map((c) => c.setId))].sort().join(', ') || 'none'}`, '',
    '## Types missing from content/types.json', '',
    ...(unknownTypes.length ? [...unknownTypes.map((t) => `- \`${t}\``), '', 'Add these to content/types.json, or rename them with `--types map.json`, then import again.'] : ['None.']), '',
    '## Text that was not mapped', '',
    'Each row is a `manual` effect in the output. The engine blocks the card until it is replaced with real ops.', '',
    ...(unmapped.length ? table(['Card', 'Name', 'Where', 'Text'], unmapped.map((u) => [u.id, u.name, u.source, u.text])) : ['None.']), '',
    ...(skipped.length ? ['## Skipped entries', '', ...table(['Id', 'Name', 'Reason'], skipped.map((s) => [s.id, s.name, s.reason])), ''] : []),
  ].join('\n');
}

function main(argv) {
  const opts = { out: 'content/cards.imported.json', report: 'import-report.md', types: null };
  let file = null;
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].startsWith('--') ? argv[i].slice(2) : null;
    if (key === null && !file) file = argv[i];
    else if (key && Object.hasOwn(opts, key) && argv[i + 1]) opts[key] = argv[++i];
    else throw new Error(`Unexpected argument: ${argv[i]}`);
  }
  if (!file) throw new Error('Usage: import-tcg.mjs <in.json> [--out file] [--report file] [--types map.json]');
  const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const knownTypes = read(new URL('../content/types.json', import.meta.url)).types.map((t) => t.id);
  const result = importCards(read(file), { knownTypes, typeMap: opts.types ? read(opts.types) : {} });
  writeFileSync(opts.out, `${JSON.stringify(result.cards, null, 2)}\n`);
  writeFileSync(opts.report, renderReport(result));
  const blocked = new Set(result.unmapped.map((u) => u.id)).size;
  console.log(`Imported ${result.cards.length} cards to ${opts.out}: ${result.cards.length - blocked} ready, ${blocked} need review, ${result.skipped.length} skipped. See ${opts.report}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
