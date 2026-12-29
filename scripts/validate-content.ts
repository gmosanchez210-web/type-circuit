/**
 * npm run validate:content : schema checks, cross-references, deck legality and the IP firewall.
 * An optional argument points at another project root, which the tests use.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'zod';
import * as S from '../src/content/schema.ts';
import { isLocalArtPath } from '../src/art/resolve.ts';
import { createEconomy } from '../src/economy/index.ts';
import { createCtx, deckProblems, expandDeck, registry } from '../src/engine/index.ts';
import { cardText, textDrift } from './card-text.ts';
import { render } from './gen-schema.ts';
import { cardFiles } from './load-content.ts';

const walk = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
}) : []);

export function validate(root = '.') {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (m: string) => { errors.push(m); };
  const warn = (m: string) => { warnings.push(m); };

  function load<T>(file: string, schema: z.ZodType<T>): T | null {
    try {
      const r = schema.safeParse(JSON.parse(readFileSync(join(root, file), 'utf8')));
      if (r.success) return r.data;
      for (const i of r.error.issues) err(`${file} ${i.path.join('.')}: ${i.message}`);
    } catch (e) { err(`${file}: ${(e as Error).message}`); }
    return null;
  }

  // ---- Shapes
  const files = cardFiles(root).map((f) => ({ file: `content/${f}`, imported: f !== 'cards.json', cards: load(`content/${f}`, z.array(S.CardSchema)) }));
  const types = load('content/types.json', S.TypeChartSchema);
  const sets = load('content/sets.json', z.array(S.SetSchema));
  const keywords = load('content/keywords.json', z.array(S.KeywordSchema));
  const decks = load('content/leaderDecks.json', z.array(S.LeaderDeckSchema));
  const gyms = load('content/gyms.json', z.array(S.GymSchema));
  const dialogue = load('content/dialogue.json', z.array(S.DialogueSchema));
  const game = load('content/game.json', S.GameSchema);
  const economy = load('content/economy.json', S.EconomySchema);
  const world = load('content/overworld.json', S.OverworldSchema);
  const manifest = load('public/art/manifest.json', S.ArtManifestSchema);
  for (const name of Object.keys(S.SCHEMAS) as (keyof typeof S.SCHEMAS)[]) {
    const p = join(root, `content/schema/${name}.schema.json`);
    if (!existsSync(p) || readFileSync(p, 'utf8') !== render(name)) err(`content/schema/${name}.schema.json is out of date. Run npm run schema.`);
  }
  if (!types || !sets || !keywords || !decks || !gyms || !dialogue || !game || !economy || !world || !manifest || files.some((f) => !f.cards)) return { errors, warnings, summary: '' };
  const cards = files.flatMap((f) => f.cards!);

  // ---- Cross-references
  const unique = (label: string, ids: string[]) => {
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) err(`${label}: duplicate id "${id}"`);
  };
  unique('cards', cards.map((c) => c.id));
  unique('types', types.types.map((t) => t.id));
  unique('sets', sets.map((s) => s.id));
  unique('keywords', keywords.map((k) => k.id));
  unique('leaderDecks', decks.map((d) => d.id));
  unique('gyms', gyms.map((g) => g.id));
  unique('gym slots', gyms.map((g) => String(g.slot)));
  unique('dialogue', dialogue.map((d) => d.id));

  const typeIds = new Set(types.types.map((t) => t.id));
  const type = (where: string, id: string | undefined) => { if (id && !typeIds.has(id)) err(`${where}: unknown type "${id}"`); };
  for (const e of types.chart) { type('types.json chart', e.type); type('types.json chart', e.weakness?.type); type('types.json chart', e.resistance?.type); }
  for (const k of keywords) for (const op of k.ops) if (!Object.hasOwn(registry, op)) err(`keyword ${k.id}: unknown op "${op}"`);

  const ctx = createCtx(cards, types, game.rules);
  const write = cardText(types);
  const names = new Set(cards.map((c) => c.name));
  const covered = new Set(keywords.flatMap((k) => k.ops));
  const structural = new Set(['damage']);
  const uncovered = new Set<string>();
  const effectTypes = (where: string, v: unknown) => {
    if (Array.isArray(v)) v.forEach((x) => effectTypes(where, x));
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.type === 'string') type(where, o.type);
      if (typeof o.op === 'string' && Object.hasOwn(registry, o.op) && !covered.has(o.op) && !structural.has(o.op)) uncovered.add(o.op);
      Object.values(o).forEach((x) => effectTypes(where, x));
    }
  };
  for (const { file, imported, cards: list } of files) {
    const missing = imported ? warn : err;
    let manual = 0;
    for (const c of list!) {
      const at = `${file} ${c.id}`;
      [...c.types, ...c.attacks.flatMap((a) => a.cost), c.weakness?.type, c.resistance?.type].forEach((t) => type(at, t));
      effectTypes(at, [c.effects, c.attacks.map((a) => a.effects), c.abilities.map((a) => a.effects)]);
      if (c.evolvesFrom && !names.has(c.evolvesFrom)) missing(`${at}: evolves from "${c.evolvesFrom}", which is not in content`);
      if (!sets.some((s) => s.id === c.setId)) missing(`${at}: unknown set "${c.setId}"`);
      const problems = ctx.review[c.id];
      const hard = problems.filter((m) => !/manual: |incomplete|missing/.test(m));
      hard.forEach((m) => err(`${at}: ${m}`));
      if (!imported && !problems.length) textDrift(c, write).forEach((m) => err(`${at}: ${m}`));
      if (problems.length && !hard.length) { manual++; if (!imported) warn(`${at}: ${problems.join('; ')}`); }
    }
    if (imported && manual) warn(`${file}: ${manual} of ${list!.length} cards need review and cannot be played yet`);
  }
  if (uncovered.size) warn(`no keyword explains: ${[...uncovered].join(', ')}`);

  // ---- Economy
  const have = (id: string) => cards.some((c) => c.id === id);
  for (const c of cards.filter((x) => x.rarity !== null)) if (!economy.rarityValue[c.rarity!] && !economy.cardValue[c.id]) (files.some((f) => f.imported && f.cards!.includes(c)) ? warn : err)(`${c.id}: rarity "${c.rarity}" has no value in economy.json`);
  Object.keys(economy.cardValue).forEach((id) => { if (!have(id)) err(`economy cardValue: unknown card "${id}"`); });
  unique('packs', economy.packs.map((p) => p.id));
  unique('shops', economy.shops.map((s) => s.id));
  const eco = createEconomy(economy, cards, game.rules, ctx.review);
  for (const p of economy.packs) {
    const at = `pack ${p.id}`;
    p.sets.forEach((id) => { if (!sets.some((s) => s.id === id)) err(`${at}: unknown set "${id}"`); });
    const pool = (r: string) => cards.filter((c) => p.sets.includes(c.setId) && c.rarity === r);
    let resale = 0;
    for (const slot of p.slots) {
      for (const [r, odds] of slot.pool === 'hit' ? Object.entries(p.hitOdds) : [[slot.pool, 1] as const]) {
        const list = pool(r);
        if (odds > 0 && list.length < (slot.pool === 'hit' ? 1 : slot.n)) err(`${at}: not enough ${r} cards for its slots`);
        if (list.length) resale += slot.n * odds * economy.sell.normal * list.reduce((n, c) => n + eco.value(c.id), 0) / list.length;
      }
    }
    if (resale >= p.price) err(`${at}: sells back for ${Math.round(resale)} on average, more than its price of ${p.price}`);
  }
  for (const s of economy.shops) {
    const at = `shop ${s.id}`;
    if (!gyms.some((g) => g.id === s.gym)) err(`${at}: unknown gym "${s.gym}"`);
    s.specialtyTypes.forEach((t) => type(at, t));
    s.wants.forEach((id) => { if (!have(id)) err(`${at}: wants unknown card "${id}"`); });
    s.packs.forEach((id) => { if (!economy.packs.some((p) => p.id === id)) err(`${at}: unknown pack "${id}"`); });
    if (s.markup <= economy.sell.wanted) err(`${at}: markup ${s.markup} would let players resell singles for a profit`);
    if (!world.shops.some((x) => x.shop === s.id)) err(`${at}: has no window on the map`);
  }
  for (const t of types.types) if (!t.wildcard && !economy.shops.some((s) => s.specialtyTypes.includes(t.id))) err(`economy: no shop sells ${t.id} energy`);
  const deck = (label: string, list: S.DeckEntry[]) => deckProblems(ctx, expandDeck(list)).forEach((m) => err(`${label}: ${m}`));
  decks.forEach((d) => deck(`deck ${d.id}`, d.cards));
  deck('starter deck', game.starter.deck);
  for (const e of game.starter.extras) if (!ctx.cards[e.card]) err(`starter extras: unknown card "${e.card}"`);

  // ---- Maps and gyms
  const artKeys = new Set<string>(cards.map((c) => c.artKey));
  const tileAt = (rows: string[], x: number, y: number) => world.legend[rows[y]?.[x] ?? ''];
  const map = (label: string, rows: string[]) => rows.forEach((r, y) => {
    if (r.length !== rows[0].length) err(`${label} row ${y}: width ${r.length}, expected ${rows[0].length}`);
    for (const c of new Set(r)) if (!world.legend[c]) err(`${label} row ${y}: tile "${c}" is not in the legend`);
  });
  const walkable = (label: string, rows: string[], p: { x: number; y: number }) => {
    const t = tileAt(rows, p.x, p.y);
    if (!t) err(`${label} (${p.x},${p.y}) is off the map`);
    else if (t.solid) err(`${label} (${p.x},${p.y}) is on a solid tile`);
  };
  /** Can the player walk from one tile to within reach of another? */
  const reaches = (rows: string[], from: { x: number; y: number }, to: { x: number; y: number }, blocked = (_x: number, _y: number) => false) => {
    const seen = new Set<string>([`${from.x},${from.y}`]);
    const todo = [from];
    for (let p = todo.pop(); p; p = todo.pop()) {
      if (Math.abs(p.x - to.x) + Math.abs(p.y - to.y) <= 1) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = { x: p.x + dx, y: p.y + dy };
        const t = tileAt(rows, q.x, q.y);
        if (!t || t.solid || blocked(q.x, q.y) || seen.has(`${q.x},${q.y}`)) continue;
        seen.add(`${q.x},${q.y}`);
        todo.push(q);
      }
    }
    return false;
  };
  Object.values(world.legend).forEach((t) => artKeys.add(t.art));
  Object.values(world.player).forEach((k) => artKeys.add(k));
  artKeys.add('art:splash:title');
  [world.shutDoor, game.rival.art, game.rival.sprite, ...economy.shops.map((s) => s.keeper.art)].forEach((k) => artKeys.add(k));
  map('overworld', world.rows);
  walkable('overworld spawn', world.rows, world.spawn);
  if (!reaches(world.rows, world.spawn, world.save)) err('overworld: save point cannot be reached');
  unique('door slots', world.doors.map((d) => String(d.slot)));
  for (const d of world.doors) {
    const gym = gyms.find((g) => g.slot === d.slot);
    const t = tileAt(world.rows, d.x, d.y);
    if (!t) err(`door ${d.slot} is off the map`);
    else if (gym && t.solid) err(`door ${d.slot} leads to ${gym.id} but its tile is solid`);
    else if (!gym && !t.solid) err(`door ${d.slot} has no gym but its tile is open`);
    if (!reaches(world.rows, world.spawn, d)) err(`door ${d.slot} cannot be reached`);
  }
  for (const s of world.shops) {
    if (!economy.shops.some((x) => x.id === s.shop)) err(`shop window at (${s.x},${s.y}): unknown shop "${s.shop}"`);
    if (!tileAt(world.rows, s.x, s.y)?.solid) err(`shop window at (${s.x},${s.y}) is not on a solid tile`);
    if (!reaches(world.rows, world.spawn, s)) err(`shop window at (${s.x},${s.y}) cannot be reached`);
  }
  for (const s of world.signs) if (!tileAt(world.rows, s.x, s.y)?.solid) err(`sign at (${s.x},${s.y}) is not on a sign tile`);
  for (const g of gyms) {
    const at = `gym ${g.id}`;
    if (!world.doors.some((d) => d.slot === g.slot)) err(`${at}: no door for slot ${g.slot}`);
    g.decks.forEach((id, i) => {
      const d = decks.find((x) => x.id === id);
      if (!d) err(`${at}: unknown deck "${id}"`);
      else if (d.tier !== i + 1) err(`${at}: deck "${id}" is tier ${d.tier} but listed as number ${i + 1}`);
    });
    g.challenges.forEach((id) => { const d = decks.find((x) => x.id === id); if (!d) err(`${at}: unknown challenge deck "${id}"`); else if (d.tier !== 0) err(`${at}: challenge deck "${id}" should be tier 0`); });
    const rivalSpot = { x: g.interior.leader.x - 2, y: g.interior.leader.y + 1 };
    walkable(`${at} rival`, g.interior.rows, rivalSpot);
    if (!dialogue.some((d) => d.id === g.dialogue)) err(`${at}: unknown dialogue "${g.dialogue}"`);
    if (!sets.some((s) => s.id === g.setId)) err(`${at}: unknown set "${g.setId}"`);
    for (const r of g.requires) if (r === g.id || !gyms.some((x) => x.id === r)) err(`${at}: requires unknown gym "${r}"`);
    map(at, g.interior.rows);
    walkable(`${at} spawn`, g.interior.rows, g.interior.spawn);
    walkable(`${at} exit`, g.interior.rows, g.interior.exit);
    const isLeader = (x: number, y: number) => (x === g.interior.leader.x && y === g.interior.leader.y) || (x === rivalSpot.x && y === rivalSpot.y);
    if (!reaches(g.interior.rows, g.interior.spawn, g.interior.leader, isLeader)) err(`${at}: leader cannot be reached`);
    if (!reaches(g.interior.rows, g.interior.spawn, g.interior.exit, isLeader)) err(`${at}: exit cannot be reached`);
    artKeys.add(g.leader.art); artKeys.add(g.leader.sprite);
  }
  // Every gym must be winnable in some order.
  const open = new Set<string>();
  for (let grew = true; grew;) { grew = false; for (const g of gyms) if (!open.has(g.id) && g.requires.every((r) => open.has(r))) { open.add(g.id); grew = true; } }
  gyms.filter((g) => !open.has(g.id)).forEach((g) => err(`gym ${g.id}: requirements can never be met`));

  // ---- Art
  for (const [key, path] of Object.entries(manifest)) {
    if (!isLocalArtPath(path)) err(`manifest ${key}: "${path}" must be a local .svg, .png or .webp path under public/`);
    else if (!existsSync(join(root, 'public', path))) err(`manifest ${key}: public/${path} does not exist`);
    if (!artKeys.has(key)) warn(`manifest ${key} is not used by any content`);
  }
  const slots = [...artKeys].filter((k) => !manifest[k]);

  // ---- IP firewall
  const sources = [...walk(join(root, 'src')), ...walk(join(root, 'scripts'))].filter((f) => /\.(ts|tsx|mjs|js|css|html)$/.test(f));
  // Only shipped seed names are searched for in prose; imported names can be everyday words.
  const seed = files.filter((f) => !f.imported).flatMap((f) => f.cards!);
  const words = new Set([
    ...seed.map((c) => c.name),
    ...types.types.map((t) => t.name), ...gyms.flatMap((g) => [g.name, g.leader.name, g.badge.name]),
    ...economy.shops.flatMap((s) => [s.name, s.keeper.name]), ...economy.packs.map((p) => p.name), game.rival.name, ...dialogue.map((d) => d.speaker), ...decks.map((d) => d.name), ...sets.map((s) => s.name),
  ]);
  // Attack names are often ordinary words, so they only count as whole string literals.
  const ids = new Set([...seed.flatMap((c) => [...c.attacks, ...c.abilities].map((a) => a.name)), ...cards.map((c) => c.id), ...cards.map((c) => c.name), ...typeIds, ...gyms.map((g) => g.id), ...decks.map((d) => d.id), ...sets.map((s) => s.id), ...economy.shops.map((s) => s.id)]);
  // Built from pieces so this file passes its own check.
  const franchise = new RegExp('pok' + '[eé]' + 'mon', 'i');
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = new RegExp(`(?<![\\w-])(${[...words].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\w-])`);
  for (const f of sources) {
    const rel = relative(root, f).replaceAll('\\', '/');
    const isTest = /\.test\.tsx?$/.test(rel) || rel.endsWith('testkit.ts');
    const allowed = rel === 'src/content/schema.ts' || rel.startsWith('scripts/import-tcg');
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const at = `${rel}:${i + 1}`;
      if (!allowed && franchise.test(line)) err(`firewall ${at}: franchise name outside the allowed files`);
      if (rel.startsWith('src/') && !isTest) {
        for (const [url] of line.matchAll(/https?:\/\/[^\s'"`)]+/g)) if (!url.startsWith('http://www.w3.org/')) err(`firewall ${at}: outside URL ${url}`);
      }
      if (isTest) return;
      const hit = named.exec(line);
      if (hit) err(`firewall ${at}: content name "${hit[1]}" is hardcoded`);
      for (const [, , text] of line.matchAll(/(['"`])((?:(?!\1).)*)\1/g)) if (ids.has(text)) err(`firewall ${at}: content id or name "${text}" is hardcoded`);
      const from = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/.exec(line)?.[1];
      if (from && rel.startsWith('src/economy/')) {
        const target = from.startsWith('.') ? relative(root, join(f, '..', from)).replaceAll('\\', '/') : from;
        if (target !== 'zod' && target !== 'src/content/schema.ts' && !/^src\/(engine|economy)\//.test(target)) err(`firewall ${at}: the economy may not import ${from}`);
      }
      if (from && rel.startsWith('src/engine/')) {
        const target = from.startsWith('.') ? relative(root, join(f, '..', from)).replaceAll('\\', '/') : from;
        if (target !== 'zod' && target !== 'src/content/schema.ts' && !target.startsWith('src/engine/')) err(`firewall ${at}: the engine may not import ${from}`);
      }
    });
  }
  const summary = `${cards.length} cards, ${types.types.length} types, ${keywords.length} keywords, ${decks.length} leader decks, ${gyms.length} gyms, ${sources.length} source files scanned. `
    + `${Object.keys(manifest).length} art keys mapped, ${slots.length} slots on placeholders.`;
  return { errors, warnings, summary };
}

if (process.argv[1]?.endsWith('validate-content.ts')) {
  const { errors, warnings, summary } = validate(process.argv[2]);
  warnings.forEach((m) => console.warn(`warn   ${m}`));
  errors.forEach((m) => console.error(`ERROR  ${m}`));
  if (summary) console.log(summary);
  console.log(errors.length ? `Content check failed: ${errors.length} error${errors.length === 1 ? '' : 's'}.` : 'Content check passed.');
  if (errors.length) process.exit(1);
}
