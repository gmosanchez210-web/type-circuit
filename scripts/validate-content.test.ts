/** Plants one mistake at a time in a copy of the project and checks that validation catches it. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { validate } from './validate-content.ts';

let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'circuit-'));
  for (const d of ['content', 'public']) cpSync(d, join(root, d), { recursive: true });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const json = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));
/** Writes files, validates, then puts everything back. */
function plant(file: string, text: string): string {
  const p = join(root, file);
  let old: string | null = null;
  try { old = readFileSync(p, 'utf8'); } catch { /* new file */ }
  cpSync(join(root, 'content/game.json'), p, { force: true });
  writeFileSync(p, text);
  const out = validate(root).errors.join('\n');
  if (old === null) rmSync(p); else writeFileSync(p, old);
  return out;
}
const edit = (file: string, change: (d: any) => void) => { const d = json(file); change(d); return plant(file, JSON.stringify(d)); };

it('passes the untouched content', () => expect(validate(root).errors).toEqual([]));

it('firewall: catches names, ids, the franchise name, URLs and engine imports', () => {
  const card = json('content/cards.json')[0];
  const type = json('content/types.json').types[0];
  const gym = json('content/gyms.json')[0];
  const src = (line: string, file = 'src/x.ts') => plant(file, line);
  expect(src(`// ${card.name} is special`)).toContain('is hardcoded');
  expect(src(`if (id === '${card.id}') {}`)).toContain('is hardcoded');
  expect(src(`const t = "${type.id}";`)).toContain('is hardcoded');
  expect(src(`const l = '${gym.leader.name}';`)).toContain('is hardcoded');
  expect(src(`const k = 'pok${'emon'}';`)).toContain('franchise name');
  expect(src(`const u = 'https://example.com/a.png';`)).toContain('outside URL');
  expect(src(`import x from 'react';`, 'src/engine/x.ts')).toContain('may not import react');
  expect(src(`import x from '../ui/x.ts';`, 'src/engine/x.ts')).toContain('may not import ../ui/x.ts');
  expect(src(`import { z } from 'zod';\nimport a from './y.ts';\nimport b from '../content/schema.ts';`, 'src/engine/x.ts')).toBe('');
});

it('content: catches broken links, ops, decks, maps, art and stale schemas', () => {
  const cases: [string, (d: any) => void, string][] = [
    ['content/cards.json', (d) => { d[1].id = d[0].id; }, 'duplicate id'],
    ['content/cards.json', (d) => { d[0].types = ['nope']; }, 'unknown type'],
    ['content/cards.json', (d) => { d[1].evolvesFrom = 'Nobody'; }, 'not in content'],
    ['content/cards.json', (d) => { d[1].attacks[0].effects = [{ op: 'nope' }]; }, 'unknown op'],
    ['content/cards.json', (d) => { d[0].surprise = 1; }, 'surprise'],
    ['content/keywords.json', (d) => { d[0].ops = ['nope']; }, 'unknown op'],
    ['content/cards.json', (d) => { d[1].attacks[0].text = 'Something kinder.'; }, 'its effects say'],
    ['content/leaderDecks.json', (d) => { d[0].tier = 2; }, 'is tier 2 but listed as number 1'],
    ['content/leaderDecks.json', (d) => { d[0].cards[0].count++; }, 'needs 60'],
    ['content/gyms.json', (d) => { d[0].decks[1] = 'nope'; }, 'unknown deck'],
    ['content/economy.json', (d) => { d.packs[0].hitOdds.rare = 0.5; }, 'add up to 1'],
    ['content/economy.json', (d) => { d.packs[0].price = 10; }, 'more than its price'],
    ['content/economy.json', (d) => { d.shops[0].wants[0] = 'nope'; }, 'wants unknown card'],
    ['content/economy.json', (d) => { delete d.rarityValue.common; }, 'has no value'],
    ['content/gyms.json', (d) => { d[0].requires = [d[1].id]; }, 'can never be met'],
    ['content/gyms.json', (d) => { d[0].interior.spawn = { x: 0, y: 0 }; }, 'solid tile'],
    ['content/overworld.json', (d) => { d.rows[3] += '.'; }, 'width'],
    ['content/overworld.json', (d) => { d.doors[0].x++; }, 'its tile is solid'],
    ['public/art/manifest.json', (d) => { d['art:tile:1'] = 'https://example.com/x.png'; }, 'must be a local'],
    ['public/art/manifest.json', (d) => { d['art:tile:1'] = 'art/none.png'; }, 'does not exist'],
    ['content/schema/card.schema.json', (d) => { d.title = 'old'; }, 'out of date'],
  ];
  for (const [file, change, message] of cases) expect(edit(file, change)).toContain(message);
});

it('manual ops only warn, and imported files may be incomplete', () => {
  const card = { ...json('content/cards.json')[0], id: 'imported-1', name: 'Imported One', evolvesFrom: 'Elsewhere', effects: [{ op: 'manual', text: 'x', source: 'rules[0]' }] };
  expect(plant('content/cards.import.json', JSON.stringify([card]))).toBe('');
});
