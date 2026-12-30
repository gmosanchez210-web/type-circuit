#!/usr/bin/env node
// Rename every seed card to the name of the real TCG scan it already shows.
// Two cards that point at different printings of the same named card get the set code in brackets.
// Ids, decks, saves, art keys and the manifest never change — only the display name.
// Run:  node scripts/rename-to-tcg.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const map = JSON.parse(readFileSync('public/art/card-art.json', 'utf8'));
const counts = {};
for (const m of Object.values(map)) counts[m.name] = (counts[m.name] || 0) + 1;
const files = readdirSync('content').filter((f) => /^cards.*\.json$/.test(f));
let renamed = 0, missing = 0;
for (const f of files) {
  const path = 'content/' + f;
  const cards = JSON.parse(readFileSync(path, 'utf8'));
  let touched = false;
  for (const c of cards) {
    const m = map[c.id];
    if (!m || !m.name) { missing++; continue; }
    const name = counts[m.name] > 1 ? m.name + ' (' + String(m.setId).toUpperCase() + ')' : m.name;
    if (c.name !== name) { c.name = name; renamed++; touched = true; }
  }
  if (touched) writeFileSync(path, JSON.stringify(cards, null, 2) + '\n');
}
console.log('renamed ' + renamed + ' card names across ' + files.length + ' files' + (missing ? ' (' + missing + ' without a mapping)' : ''));
