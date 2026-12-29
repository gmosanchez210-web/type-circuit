/**
 * npm run audit:seed : prints every seed card in the importer's input format, imports it, and compares
 * the result with the effects the card really has. Writes seed-import-report.md.
 *
 *   mapped   the importer read the text and produced the same effects
 *   manual   the importer declined, so a real card worded like this would need review
 *   wrong    the importer produced something different. This must never happen.
 */
import { writeFileSync } from 'node:fs';
import { CREATURE_KIND, type Card, type Effect, type Keyword } from '../src/content/schema.ts';
import { registry } from '../src/engine/index.ts';
// @ts-expect-error plain JavaScript module
import { importCards } from './import-tcg.mjs';
import { loadContent, readJson } from './load-content.ts';

const SOURCE = 'Pokémon';
const toSource = (s: string) => s.replace(/\bcreatures?\b/g, SOURCE);
const title = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Seed card -> the shape the importer reads. */
export function toApi(c: Card, typeName: (id: string) => string) {
  const stage = { basic: 'Basic', stage1: 'Stage 1', stage2: 'Stage 2' };
  return {
    id: c.id, name: c.name,
    supertype: c.kind === CREATURE_KIND ? SOURCE : title(c.kind),
    subtypes: c.kind === CREATURE_KIND ? [stage[c.stage!], ...(c.prizeValue > 1 ? ['Grand'] : [])] : c.kind === 'energy' ? ['Basic'] : [title(c.trainerType!)],
    ...(c.hp ? { hp: String(c.hp) } : {}), ...(c.kind === CREATURE_KIND ? { types: c.types.map(typeName) } : {}),
    ...(c.evolvesFrom ? { evolvesFrom: c.evolvesFrom } : {}),
    attacks: c.attacks.map((a) => ({ name: a.name, cost: a.cost.map(typeName), convertedEnergyCost: a.cost.length, damage: (a.damageText ?? (a.damage ? String(a.damage) : '')).replace('x', '×'), text: toSource(a.text) })),
    abilities: c.abilities.map((a) => ({ name: a.name, text: toSource(a.text), type: 'Ability' })),
    retreatCost: Array<string>(c.retreat).fill('Any'), rules: c.rules.map(toSource),
    rarity: c.rarity ?? undefined, number: c.number, set: { id: c.setId }, images: {},
  };
}

/** Effects with defaults filled in, so only real differences count. */
function settle(effects: Effect[]): string {
  const one = ({ op, ...params }: Effect): unknown => {
    const def = registry[op];
    const p = def ? def.params.parse(params) as Record<string, unknown> : params;
    return { op, ...Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, Array.isArray(v) && v[0]?.op ? v.map(one) : v])) };
  };
  return JSON.stringify(effects.map(one));
}
const opsIn = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(opsIn) : v && typeof v === 'object'
  ? [...('op' in v ? [String((v as { op: string }).op)] : []), ...Object.values(v).flatMap(opsIn)] : []);

export interface Finding { card: string; name: string; where: string; text: string; ops: string[]; result: 'mapped' | 'manual' | 'wrong'; got?: string }

export function audit(root = '.') {
  const { cards, ctx } = loadContent(root);
  const types = ctx.types.types;
  const seed = cards.filter((c) => !c.artUrl);
  const result = importCards(seed.map((c) => toApi(c, (id) => types.find((t) => t.id === id)!.name)), { knownTypes: types.map((t) => t.id) }) as
    { cards: Card[]; unmapped: { id: string; name: string; text: string; source: string }[]; skipped: unknown[]; unknownTypes: string[] };
  const findings: Finding[] = [];
  seed.forEach((c, i) => {
    const got = result.cards[i];
    const add = (where: string, text: string, mine: Effect[], theirs: Effect[]) => {
      if (!mine.length && !theirs.length) return;
      const manual = theirs.some((e) => e.op === 'manual');
      const same = !manual && settle(mine) === settle(theirs);
      findings.push({ card: c.id, name: c.name, where, text, ops: [...new Set(opsIn(mine))], result: manual ? 'manual' : same ? 'mapped' : 'wrong', ...(same || manual ? {} : { got: settle(theirs) }) });
    };
    c.attacks.forEach((a, n) => {
      add(`attack: ${a.name}`, a.text, a.effects, got.attacks[n].effects);
      if (got.attacks[n].damage !== a.damage && !got.attacks[n].effects.some((e) => e.op === 'manual')) findings.push({ card: c.id, name: c.name, where: `attack: ${a.name}`, text: a.text, ops: ['damage'], result: 'wrong', got: `damage ${got.attacks[n].damage}` });
    });
    c.abilities.forEach((a, n) => add(`ability: ${a.name}`, a.text, a.effects, got.abilities[n].effects));
    add(c.trainerType ?? 'card', c.rules.join(' '), c.effects, got.effects);
    for (const key of ['prizeValue', 'hp', 'stage', 'retreat'] as const) {
      if (got[key] !== c[key]) findings.push({ card: c.id, name: c.name, where: key, text: String(c[key]), ops: [], result: 'wrong', got: String(got[key]) });
    }
  });
  return { findings, cards: seed };
}

export function renderAudit({ findings, cards }: ReturnType<typeof audit>, keywords: Keyword[]): string {
  const count = (list: Finding[], r: Finding['result']) => list.filter((f) => f.result === r).length;
  const cell = (s: string) => s.replace(/\|/g, '\\|');
  const blocked = new Set(findings.filter((f) => f.result === 'manual').map((f) => f.card));
  const rows = [...keywords, { id: 'damage', name: '(plain damage)', text: '', ops: ['damage'] }].map((k) => {
    // A text belongs to a keyword if any of its ops does, so one text can count under several.
    const list = findings.filter((f) => f.ops.some((op) => k.ops.includes(op)));
    const manual = count(list, 'manual');
    return { k, list, manual, state: !list.length ? 'unused' : !manual ? 'Maps' : manual === list.length ? '**Manual**' : 'Partly manual' };
  }).sort((a, b) => b.manual / (b.list.length || 1) - a.manual / (a.list.length || 1) || b.manual - a.manual);
  const manual = findings.filter((f) => f.result === 'manual');
  return [
    '# Seed import audit', '',
    'Every seed card, printed in the importer\'s input format, imported, and compared with its real effects. Regenerate with `npm run audit:seed`.', '',
    `- Cards: ${cards.length}. Fully mapped: ${cards.length - blocked.size}. At least one manual text: ${blocked.size}`,
    `- Texts with effects: ${findings.length}. Mapped: ${count(findings, 'mapped')}. Manual: ${manual.length}. Wrong: ${count(findings, 'wrong')}`, '',
    'These cards all play correctly in the game. "Manual" means the importer would not recognise the same wording on a real card.', '',
    '## By keyword', '', '| Keyword | Ops | Texts | Manual | Importer |', '|---|---|---|---|---|',
    ...rows.map(({ k, list, manual: m, state }) => `| ${k.name} | ${k.ops.map((o) => `\`${o}\``).join(', ')} | ${list.length} | ${m} | ${state} |`), '',
    '## Every manual text', '', '| Card | Where | Ops | Text |', '|---|---|---|---|',
    ...manual.map((f) => `| ${f.name} | ${cell(f.where)} | ${f.ops.map((o) => `\`${o}\``).join(', ')} | ${cell(f.text)} |`), '',
  ].join('\n');
}

if (process.argv[1]?.endsWith('import-tcg-audit.ts')) {
  const a = audit();
  const text = renderAudit(a, readJson<Keyword[]>('.', 'content/keywords.json'));
  writeFileSync('seed-import-report.md', text);
  console.log(text.split('## Every manual text')[0]);
  const wrong = a.findings.filter((f) => f.result === 'wrong');
  for (const f of wrong) console.error(`WRONG ${f.card} ${f.where}: "${f.text}" became ${f.got}`);
  if (wrong.length) process.exit(1);
}
