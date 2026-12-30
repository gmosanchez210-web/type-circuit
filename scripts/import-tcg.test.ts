import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CardSchema, type Card } from '../src/content/schema.ts';
import { reviewCard } from '../src/engine/review.ts';
// @ts-expect-error plain JS module without type declarations
import { importCard, importCards, mapText, renderReport } from './import-tcg.mjs';

const options = { knownTypes: ['kiln', 'tarn', 'plain'] };
const sample = JSON.parse(readFileSync('examples/import-sample.json', 'utf8'));
type Out = { card: Card; manual: { text: string; source: string }[]; unknownTypes: string[] };
const one = (o: object, opts: object = options): Out => importCard(o, opts);
const mon = (o: object = {}) => ({ id: 'x-1', name: 'Testling', supertype: 'Pokémon', subtypes: ['Basic'], hp: '60', types: ['Kiln'], number: '1', set: { id: 'x' }, ...o });
const attack = (damage: string, text = '', cost = ['Kiln']) => one(mon({ attacks: [{ name: 'Hit', cost, convertedEnergyCost: cost.length, damage, text }] }));
const sources = (r: Out) => r.manual.map((m) => m.source);
const type = (n: string) => (options.knownTypes.includes(n.toLowerCase()) ? n.toLowerCase() : null);

describe('sample file', () => {
  const result = importCards(sample, options);
  it('fits the card schema; mapped cards review clean and the rest are blocked', () => {
    const blocked = new Set(result.unmapped.map((u: { id: string }) => u.id));
    for (const c of result.cards) {
      const card = CardSchema.parse(c);
      expect([card.id, reviewCard(card).length > 0]).toEqual([card.id, blocked.has(card.id)]);
    }
    expect([...blocked]).toEqual(['sample-4', 'sample-5', 'sample-7', 'sample-9', 'sample-10']);
  });
  it('maps every field', () => {
    const [a, b, c] = result.cards as Card[];
    expect(a).toMatchObject({ stage: 'basic', hp: 70, types: ['kiln'], weakness: { type: 'tarn', multiplier: 2 }, resistance: null, retreat: 1, prizeValue: 1, setId: 'sample', artKey: 'art:card:sample-1', artUrl: 'https://example.invalid/1_large.png' });
    expect(a.attacks[1]).toMatchObject({ damage: 0, damageText: '20×', effects: [{ op: 'damagePerEnergy', amount: 20, type: 'kiln', of: 'self' }] });
    expect(b).toMatchObject({ stage: 'stage1', evolvesFrom: 'Potterling', resistance: { type: 'plain', amount: 30 } });
    expect(b.attacks[0]).toMatchObject({ damage: 30, damageText: '30+', effects: [{ op: 'coinFlip', heads: [{ op: 'damage', amount: 30 }] }] });
    expect(c).toMatchObject({ prizeValue: 2, abilities: [{ effects: [{ op: 'oncePerTurnAbility', effects: [{ op: 'draw', count: 1 }] }] }] });
    expect(result.cards[7]).toMatchObject({ kind: 'energy', types: ['kiln'], basicEnergy: true, effects: [] });
  });
  it('reports every unmapped text and missing type', () => {
    const report = renderReport(result);
    for (const u of result.unmapped) expect(report).toContain(`| ${u.id} | ${u.name} | ${u.source} | ${u.text} |`);
    expect(report).toContain('- `gale`');
    expect(report).toContain('Blocked until reviewed: 5');
  });
  it('runs from the command line', () => {
    const dir = mkdtempSync(join(tmpdir(), 'import-'));
    const [out, report] = [join(dir, 'o.json'), join(dir, 'r.md')];
    execFileSync('node', ['scripts/import-tcg.mjs', 'examples/import-sample.json', '--out', out, '--report', report]);
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual(result.cards);
    expect(readFileSync(report, 'utf8')).toBe(renderReport(result));
    rmSync(dir, { recursive: true });
  });
});

describe('never guesses', () => {
  it('turns a partly understood text into one manual effect holding all of it', () => {
    const text = 'Draw 2 cards. Then your rival sings a song.';
    const r = attack('20', text);
    expect(r.card.attacks[0].effects).toEqual([{ op: 'manual', text, source: 'attacks[0].text' }]);
  });
  it('requires text and printed damage to agree', () => {
    const times = 'This attack does 20 damage for each Energy attached to this Pokémon.';
    expect(attack('20×', times).manual).toEqual([]);
    for (const [damage, text] of [['30×', times], ['20', times], ['20+', times], ['20+', ''], ['20×', ''], ['20-', ''], ['20', 'Flip a coin. If heads, this attack does 10 more damage.'], ['20', "This attack does 20 damage to 1 of your opponent's Benched Pokémon."]]) {
      expect([damage, text, attack(damage, text).manual.length > 0]).toEqual([damage, text, true]);
    }
  });
  it('flags unclear card data', () => {
    const cases: [object, string][] = [
      [{ weaknesses: [{ type: 'Tarn', value: '+20' }] }, 'weaknesses'], [{ resistances: [{ type: 'Tarn', value: '÷2' }] }, 'resistances'],
      [{ weaknesses: [{ type: 'Tarn', value: '×2' }, { type: 'Kiln', value: '×2' }] }, 'weaknesses'],
      [{ subtypes: ['Colossal'] }, 'subtypes'], [{ subtypes: ['Basic', 'Relic'] }, 'subtypes'], [{ subtypes: ['Stage 1'] }, 'evolvesFrom'],
      [{ hp: undefined }, 'hp'], [{ types: ['Gale'] }, 'types'], [{ types: [] }, 'types'], [{ rules: ['An odd rule.'] }, 'rules[0]'],
      [{ abilities: [{ name: 'Z', text: 'This Pokémon has no Weakness.', type: 'Old Power' }] }, 'abilities[0].text'],
      [{ attacks: [{ name: 'Hit', cost: ['Kiln'], convertedEnergyCost: 2, damage: '10', text: '' }] }, 'attacks[0].cost'],
    ];
    for (const [o, source] of cases) {
      const r = one(mon(o));
      expect(sources(r)).toContain(source);
      expect(reviewCard(CardSchema.parse(r.card))).not.toEqual([]);
    }
  });
  it('flags special energy and odd trainers, and skips unknown supertypes', () => {
    const base = { id: 'x-2', name: 'Thing', number: '2', set: { id: 'x' } };
    for (const o of [
      { supertype: 'Energy', subtypes: ['Special'] }, { supertype: 'Energy', subtypes: ['Basic'] }, { supertype: 'Trainer', subtypes: ['Gadget'], rules: ['Draw a card.'] },
      { supertype: 'Trainer', subtypes: ['Item'] }, { supertype: 'Trainer', subtypes: ['Stadium'], rules: ['Draw a card.'] },
    ]) expect(reviewCard(CardSchema.parse(one({ ...base, ...o }).card))).not.toEqual([]);
    expect(importCard({ ...base, supertype: 'Vehicle' }, options).skipped).toContain('Vehicle');
    expect(() => importCards([mon(), mon()], options)).toThrow('Duplicate card id');
    expect(() => importCards({}, options)).toThrow('Input must be');
  });
  it('renames types only through the map', () => {
    const src = mon({ types: ['Gale'] });
    expect(one(src).unknownTypes).toEqual(['gale']);
    expect(one(src, { ...options, typeMap: { Gale: 'plain' } })).toMatchObject({ card: { types: ['plain'] }, manual: [] });
  });
});

it('recognises each supported phrase, and output passes engine review', () => {
  const cases: [string, 'attack' | 'static' | 'trainer' | 'tool', string][] = [
    ["Your opponent's Active Pokémon is now Burned and Confused.", 'attack', 'inflictStatus'], ['This Pokémon is now Asleep.', 'attack', 'inflictStatus'],
    ['Heal 20 damage from this Pokémon.', 'attack', 'heal'], ['This Pokémon also does 10 damage to itself.', 'attack', 'damage'],
    ['Discard all Energy from this Pokémon.', 'attack', 'discardEnergy'], ["Discard a Kiln Energy from your opponent's Active Pokémon.", 'attack', 'discardEnergy'],
    ['Flip a coin until you get tails. This attack does 30 damage for each heads.', 'attack', 'flipUntilTails'], ['Flip 3 coins. This attack does 10 damage for each heads.', 'attack', 'coinFlip'],
    ['Flip a coin. If heads, your opponent’s Active Pokémon is now Paralyzed. If tails, this Pokémon is now Confused.', 'attack', 'coinFlip'],
    ["During your opponent's next turn, the Defending Pokémon can't retreat.", 'attack', 'retreatLock'], ["During your opponent's next turn, this Pokémon has no Weakness.", 'attack', 'noWeakness'],
    ["During your next turn, this Pokémon can't use Flue Lance.", 'attack', 'attack_lock'], ["During your opponent's next turn, the Defending Pokémon can't use attacks.", 'attack', 'attack_lock'],
    ["During your opponent's next turn, attacks used by the Defending Pokémon do 20 less damage.", 'attack', 'damage_reduce_next'],
    ["This attack's damage isn't affected by Weakness, Resistance, or any other effects on your opponent's Active Pokémon.", 'attack', 'pierce'],
    ['Draw until you have 6 cards in your hand.', 'attack', 'draw_until'],
    ['If the Defending Pokémon already has damage on it, this attack does 30 more damage.', 'attack', 'damage_if'],
    ["Discard the top 4 cards of your opponent's deck.", 'trainer', 'mill'],
    ['Put this Pokémon and all attached cards into your hand.', 'attack', 'return_self'],
    ['You may switch this Pokémon with 2 of your Benched Pokémon.', 'attack', 'switchSelf'],
    ["This attack also does 30 damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)", 'attack', 'benchSnipe'],
    ['Attach up to 2 Kiln Energy cards from your discard pile to this Pokémon.', 'attack', 'attachFromDiscard'],
    ['Search your deck for up to 2 Basic Pokémon and put them onto your Bench. Then, shuffle your deck.', 'trainer', 'searchDeck'],
    ['Search your deck for a Basic Energy card, reveal it, and put it into your hand. Then, shuffle your deck.', 'trainer', 'searchDeck'],
    ['Attach 2 Basic Energy cards from your discard pile to this Pokémon.', 'attack', 'attachFromDiscard'],
    ['Flip a coin. If tails, this attack does nothing.', 'attack', 'coinFlip'], ['This attack does 10 more damage for each damage counter on this Pokémon.', 'attack', 'damagePerCounter'],
    ['Switch this Pokémon with 1 of your Benched Pokémon.', 'attack', 'switchSelf'], ['Switch your Active Pokémon with 1 of your Benched Pokémon.', 'trainer', 'switchSelf'],
    ["Switch out your opponent's Active Pokémon to the Bench. (Your opponent chooses the new Active Pokémon.)", 'attack', 'gust'],
    ["Switch in 1 of your opponent's Benched Pokémon to the Active Spot.", 'trainer', 'gust'],
    ["During your opponent's next turn, this Pokémon takes 20 less damage from attacks (after applying Weakness and Resistance).", 'attack', 'shield'],
    ['Search your deck for a Pokémon, reveal it, and put it into your hand. Then, shuffle your deck.', 'trainer', 'searchDeck'],
    ['Your Active Pokémon recovers from all Special Conditions.', 'trainer', 'cureStatuses'],
    ['This Pokémon has no Weakness.', 'static', 'noWeakness'], ["Your opponent's Active Pokémon can't retreat.", 'static', 'retreatLock'],
    ['This Pokémon takes 20 less damage from attacks (after applying Weakness and Resistance).', 'static', 'passiveAbility'],
    ['Once during your turn, you may heal 10 damage from 1 of your Pokémon.', 'static', 'oncePerTurnAbility'],
    ['The Pokémon this card is attached to gets +30 HP.', 'tool', 'tool'],
    ["The attacks of the Pokémon this card is attached to do 10 more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).", 'tool', 'tool'],
    ["This attack does 30 damage to each of your opponent's Benched Pokémon.", 'attack', 'bench_all'],
    ['Discard a Stadium in play.', 'trainer', 'discard_stadium'],
    ['Your opponent shuffles their hand into their deck and draws 4 cards.', 'trainer', 'foe_reset'],
    ["This attack's damage isn't affected by any effects on your opponent's Active Pokémon.", 'attack', 'pierce'],
    ["This attack's damage isn't affected by Resistance.", 'attack', 'pierce'],
    ["This attack's damage isn't affected by Weakness or Resistance.", 'attack', 'pierce'],
    ["During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic Pokémon.", 'attack', 'prevent'],
    ["Flip a coin. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon.", 'attack', 'coinFlip'],
    ['You may draw cards until you have 6 cards in your hand.', 'attack', 'draw_until'],
    ["Discard a random card from your opponent's hand.", 'attack', 'foe_discard'],
    ['Move an Energy from this Pokémon to 1 of your Benched Pokémon.', 'attack', 'energy_move'],
    ['Shuffle your hand into your deck. Then, draw 6 cards.', 'trainer', 'hand_reset'],
    ["Discard the top card of your opponent's deck.", 'attack', 'mill'],
    ['When you play this Pokémon from your hand to evolve 1 of your Pokémon, draw 2 cards.', 'static', 'triggeredAbility'],
    ['Once during your turn, when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may use this Ability. Draw 2 cards.', 'static', 'triggeredAbility'],
  ];
  const { card } = one(mon());
  for (const [text, where, op] of cases) {
    const effects = mapText(text, where, type)?.effects;
    expect([text, effects?.[0].op]).toEqual([text, op]);
    const probe: Card = where === 'attack' ? { ...card, attacks: [{ name: 'a', cost: [], damage: 0, text, effects }] }
      : where === 'static' ? { ...card, abilities: [{ name: 'a', text, effects }] }
        : { ...card, kind: 'trainer', trainerType: where === 'tool' ? 'tool' : 'item', effects };
    expect(reviewCard(CardSchema.parse(probe))).toEqual([]);
  }
  expect(mapText('Discard a Gale Energy from this Pokémon.', 'attack', type)).toBeNull();
});
