/**
 * Swaps the seed set's placeholder cards for real Pokémon TCG art: every seed card is matched to a
 * card from the current Mega Evolution block (same type + stage, same trainer type, thematic energy),
 * the scan is cropped to the 63:88 face and saved as public/art/cards/<id>.png + a manifest key.
 *
 *   npm run art:cards
 *
 * Needs the network for TCGdex (api.tcgdex.net + assets.tcgdex.net); scans are cached in the OS temp
 * folder so a second run is offline. Everything that can be pure lives in card-art.ts and is tested.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assignArt, cardFace, readSeeds, type PoolCard } from './import-tcg-art.ts';

const SETS = ['me01', 'me02', 'me02.5', 'me03', 'me04', 'me05', 'me06', '30th', 'mee', 'mep'];
const CACHE = join(tmpdir(), 'type-circuit-card-art');
const POOL_CACHE = join(CACHE, 'pool.json');
const CONCURRENCY = 12;

async function getJson<T>(url: string): Promise<T> {
  let last = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return (await res.json()) as T;
    } catch (e) {
      last = String(e);
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw new Error(url + ': ' + last);
}

async function every<T, R>(list: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < list.length; i += CONCURRENCY) {
    out.push(...(await Promise.all(list.slice(i, i + CONCURRENCY).map(fn))));
  }
  return out;
}

async function loadPool(): Promise<PoolCard[]> {
  if (existsSync(POOL_CACHE)) return JSON.parse(readFileSync(POOL_CACHE, 'utf8')) as PoolCard[];
  const ids: string[] = [];
  for (const set of SETS) {
    const brief = await getJson<{ cards?: { id: string }[] }>('https://api.tcgdex.net/v2/en/sets/' + encodeURIComponent(set));
    for (const c of brief.cards ?? []) ids.push(c.id);
  }
  console.log('pool: ' + ids.length + ' cards from ' + SETS.length + ' sets - reading details...');
  const pool: PoolCard[] = [];
  for (let i = 0; i < ids.length; i += CONCURRENCY) {
    const batch = await every(ids.slice(i, i + CONCURRENCY), async (id) => {
      try {
        const c = await getJson<Record<string, unknown>>('https://api.tcgdex.net/v2/en/cards/' + encodeURIComponent(id));
        if (typeof c.image !== 'string') return null;
        return {
          id: String(c.id), name: String(c.name), image: c.image, setId: id.split('-')[0],
          category: String(c.category ?? ''), types: (c.types as string[]) ?? [], stage: (c.stage as string) ?? null,
          trainerType: (c.trainerType as string) ?? null, rarity: (c.rarity as string) ?? null,
        } satisfies PoolCard;
      } catch {
        return null;
      }
    });
    for (const c of batch) if (c) pool.push(c);
  }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(POOL_CACHE, JSON.stringify(pool));
  return pool;
}

async function loadScan(image: string, tcgId: string): Promise<Uint8Array> {
  const file = join(CACHE, 'scan-' + tcgId.replace(/[^\w.-]/g, '_') + '.png');
  if (existsSync(file)) return new Uint8Array(readFileSync(file));
  let last = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(image + '/high.png');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const bytes = new Uint8Array(await res.arrayBuffer());
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(file, bytes);
      return bytes;
    } catch (e) {
      last = String(e);
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw new Error(image + ': ' + last);
}

async function main() {
  const seeds = readSeeds();
  const pool = await loadPool();
  const picks = assignArt(seeds, pool);
  const artDir = join('public', 'art', 'cards');
  mkdirSync(artDir, { recursive: true });
  let bytes = 0;
  const map: Record<string, { tcgId: string; name: string; setId: string; art: string }> = {};
  await every(picks, async (pick) => {
    const scan = await loadScan(pick.image, pick.tcgId);
    const png = cardFace(scan, pick.crop);
    const file = join('public', 'art', 'cards', pick.seedId + '.png');
    writeFileSync(file, png);
    bytes += png.length;
    map[pick.seedId] = { tcgId: pick.tcgId, name: pick.tcgName, setId: pick.setId, art: 'art/cards/' + pick.seedId + '.png' };
  });
  writeFileSync('public/art/card-art.json', JSON.stringify(map, null, 2) + '\n');
  const mfFile = join('public', 'art', 'manifest.json');
  const mf = JSON.parse(readFileSync(mfFile, 'utf8')) as Record<string, string>;
  let added = 0;
  for (const pick of picks) {
    const key = 'art:card:' + pick.seedId;
    if (mf[key] !== map[pick.seedId].art) added++;
    mf[key] = map[pick.seedId].art;
  }
  writeFileSync(mfFile, JSON.stringify(mf, null, 2) + '\n');
  console.log('cards: ' + picks.length + ' -> public/art/cards/*.png (' + Math.round(bytes / 1024) + ' kB)');
  console.log('manifest: ' + added + ' keys written, ' + Object.keys(mf).length + ' total');
  console.log('map: public/art/card-art.json');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
