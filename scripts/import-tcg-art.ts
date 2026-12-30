/**
 * Real-card art pipeline for the seed set: match every seed card to a Pokémon TCG card from the
 * current Mega Evolution block, crop that card's illustration to the 63:88 face and re-encode it
 * as a small PNG. Network lives in import-card-art.ts; everything here is pure so it can be tested.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';

export interface SeedCard {
  id: string;
  name: string;
  kind: 'pokemon' | 'trainer' | 'energy';
  types: string[];
  stage?: string | null;
  trainerType?: string | null;
  rarity?: string | null;
}

export interface PoolCard {
  id: string;
  name: string;
  image: string;
  setId: string;
  category: string;
  types: string[];
  stage: string | null;
  trainerType: string | null;
  rarity: string | null;
}

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArtPick {
  seedId: string;
  tcgId: string;
  tcgName: string;
  setId: string;
  image: string;
  crop: Crop;
}

/** 3x the 63x88 card face. */
export const ART_W = 189;
export const ART_H = 264;
/** TCGdex high scan size. */
export const CARD_W = 600;
export const CARD_H = 825;

/** Seed type -> Pokémon TCG type. */
export const TYPE_MAP: Record<string, string> = {
  kiln: 'Fire',
  tarn: 'Water',
  orchard: 'Grass',
  quarry: 'Fighting',
  dynamo: 'Lightning',
  loom: 'Psychic',
  belfry: 'Colorless',
  hollow: 'Darkness',
  plain: 'Colorless',
};

/** Seed stage -> Pokémon TCG stage. */
export const STAGE_MAP: Record<string, string> = { basic: 'Basic', stage1: 'Stage1', stage2: 'Stage2' };

/** Seed trainer type -> Pokémon TCG trainer type. */
export const TRAINER_MAP: Record<string, string> = { item: 'Item', supporter: 'Supporter', stadium: 'Stadium', tool: 'Tool' };

/** Themed basic Energy cards, one per seed type. */
export const ENERGY_BY_TYPE: Record<string, string> = {
  kiln: 'me04-086', // Nitro Fire Energy
  tarn: 'me04-084', // Bubbly Water Energy
  orchard: 'me03-086', // Growing Grass Energy
  quarry: 'me03-087', // Rocky Fighting Energy
  dynamo: 'me05-084', // Voltaic Lightning Energy
  loom: 'me03-088', // Telepathic Psychic Energy
  belfry: 'me04-085', // Magnetic Metal Energy
  hollow: 'me05-083', // Shadowy Darkness Energy
};

/** Rarities whose art covers the whole card face. */
export const FULL_ART = new Set([
  'Illustration rare',
  'Special illustration rare',
  'Ultra Rare',
  'Mega Hyper Rare',
  'Mega Attack Rare',
  'Pikachu Rare',
  'Futuristic Rare',
  'RGB Rare',
]);

/** Seed rarity -> the pool rarities that look like it, best first. */
const RARITY_LOOK: Record<string, string[]> = {
  common: ['Common'],
  uncommon: ['Uncommon'],
  rare: ['Rare', 'Double rare'],
  holo: ['Illustration rare', 'Rare', 'Double rare'],
  ultra: ['Ultra Rare', 'Double rare', 'Mega Attack Rare'],
  secret: ['Special illustration rare', 'Mega Hyper Rare', 'Pikachu Rare', 'Futuristic Rare', 'RGB Rare'],
};

/** Small deterministic string hash (FNV-1a), so the same seed always picks the same card. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Pool cards that fit a seed card, best fit first. Energy is matched by type, not by search. */
export function candidates(seed: SeedCard, pool: PoolCard[]): PoolCard[] {
  const look = RARITY_LOOK[seed.rarity ?? ''] ?? [];
  const rank = (c: PoolCard) => {
    const i = look.indexOf(c.rarity ?? '');
    return i < 0 ? look.length : i;
  };
  const fit = seed.kind === 'energy'
    ? pool.filter((c) => c.id === ENERGY_BY_TYPE[seed.types[0] ?? ''])
    : seed.kind === 'trainer'
      ? pool.filter((c) => c.category === 'Trainer' && c.trainerType === TRAINER_MAP[seed.trainerType ?? ''])
      : pool.filter((c) => c.category === 'Pokemon' && c.stage === STAGE_MAP[seed.stage ?? ''] && c.types.includes(TYPE_MAP[seed.types[0] ?? ''] ?? ''));
  return [...fit].sort((a, b) => rank(a) - rank(b) || hash(seed.id + '|' + a.id) - hash(seed.id + '|' + b.id));
}

/** Where the illustration sits on a 600x825 scan. Full-art cards use the whole face. */
export function artBox(card: Pick<PoolCard, 'rarity' | 'category'>): Crop {
  if (FULL_ART.has(card.rarity ?? '')) return { x: 0, y: 0, w: CARD_W, h: CARD_H };
  if (card.category === 'Energy') return { x: 48, y: 75, w: 508, h: 465 };
  if (card.category === 'Trainer') return { x: 56, y: 110, w: 488, h: 330 };
  return { x: 48, y: 83, w: 508, h: 305 };
}

/** Centre-crops a box to the card face aspect, keeping as much of the illustration as fits. */
export function coverCrop(box: Crop, aspect = ART_W / ART_H): Crop {
  const { x, y, w, h } = box;
  if (w / h > aspect) {
    const cw = Math.min(w, Math.round(h * aspect));
    return { x: x + Math.floor((w - cw) / 2), y, w: cw, h };
  }
  const ch = Math.min(h, Math.round(w / aspect));
  return { x, y: y + Math.floor((h - ch) / 2), w, h: ch };
}

/** Every seed card, in a stable order: the content/cards*.json files sorted by name, then file order. */
export function readSeeds(root = '.'): SeedCard[] {
  const dir = join(root, 'content');
  return readdirSync(dir)
    .filter((f) => /^cards.*\.json$/.test(f))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as SeedCard[]);
}

/** One pool card per seed card: type and stage match, rarity is honoured when the pool allows, no reuse. */
export function assignArt(seeds: SeedCard[], pool: PoolCard[]): ArtPick[] {
  const used = new Set<string>();
  const picks: ArtPick[] = [];
  for (const seed of seeds) {
    const list = candidates(seed, pool);
    const pick = list.find((c) => !used.has(c.id)) ?? list[0];
    if (!pick) throw new Error(`no Pokémon TCG card matches seed ${seed.id}`);
    used.add(pick.id);
    picks.push({ seedId: seed.id, tcgId: pick.id, tcgName: pick.name, setId: pick.setId, image: pick.image, crop: coverCrop(artBox(pick)) });
  }
  return picks;
}

// ---- PNG: decode an Adam7 palette scan, resample, encode a plain RGB file ----------------------

interface RawPng {
  w: number;
  h: number;
  rgb: Uint8Array;
}

const ADAM7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
] as const;

function unfilter(data: Uint8Array, offset: number, width: number, height: number, bpp: number): { rows: Uint8Array[]; next: number } {
  const stride = width * bpp;
  const rows: Uint8Array[] = [];
  let prev = new Uint8Array(stride);
  let p = offset;
  for (let y = 0; y < height; y++) {
    const filter = data[p++];
    const line = data.subarray(p, p + stride);
    p += stride;
    const out = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) throw new Error('bad PNG filter ' + filter);
      out[i] = v & 0xff;
    }
    rows.push(out);
    prev = out;
  }
  return { rows, next: p };
}

/** True-color RGB bytes from a palette / truecolor / truecolor-alpha 8-bit scan (Adam7 or plain). */
export function decodePng(file: Uint8Array): RawPng {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (file[i] !== sig[i]) throw new Error('not a PNG');
  let w = 0;
  let h = 0;
  let depth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let p = 8; p < file.length;) {
    const len = view.getUint32(p);
    const type = String.fromCharCode(file[p + 4], file[p + 5], file[p + 6], file[p + 7]);
    const body = file.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = view.getUint32(p + 8);
      h = view.getUint32(p + 12);
      depth = body[8];
      colorType = body[9];
      interlace = body[12];
    } else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') trns = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8) throw new Error('unsupported PNG bit depth ' + depth);
  const bpp = colorType === 3 ? 1 : colorType === 2 ? 3 : colorType === 6 ? 4 : colorType === 0 ? 1 : colorType === 4 ? 2 : 0;
  if (!bpp) throw new Error('unsupported PNG colour type ' + colorType);
  if (colorType === 3 && !palette) throw new Error('palette PNG without PLTE');
  const total = idat.reduce((n, c) => n + c.length, 0);
  const joined = new Uint8Array(total);
  let at = 0;
  for (const c of idat) {
    joined.set(c, at);
    at += c.length;
  }
  const raw = new Uint8Array(inflateSync(joined));
  const rgb = new Uint8Array(w * h * 3);

  const paint = (line: Uint8Array, x: number, y: number) => {
    if (x >= w || y >= h) return;
    const o = (y * w + x) * 3;
    if (colorType === 3) {
      const i = line[0];
      rgb[o] = palette![i * 3];
      rgb[o + 1] = palette![i * 3 + 1];
      rgb[o + 2] = palette![i * 3 + 2];
    } else if (colorType === 2) {
      rgb[o] = line[0];
      rgb[o + 1] = line[1];
      rgb[o + 2] = line[2];
    } else if (colorType === 6) {
      const a = line[3] / 255;
      rgb[o] = Math.round(line[0] * a + 255 * (1 - a));
      rgb[o + 1] = Math.round(line[1] * a + 255 * (1 - a));
      rgb[o + 2] = Math.round(line[2] * a + 255 * (1 - a));
    } else {
      const g = line[0];
      rgb[o] = g;
      rgb[o + 1] = g;
      rgb[o + 2] = g;
    }
  };
  void trns;

  if (interlace === 0) {
    const { rows } = unfilter(raw, 0, w, h, bpp);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) paint(rows[y].subarray(x * bpp, (x + 1) * bpp), x, y);
    return { w, h, rgb };
  }
  if (interlace !== 1) throw new Error('unsupported PNG interlace ' + interlace);
  let p = 0;
  for (const [x0, y0, dx, dy] of ADAM7) {
    const pw = Math.ceil((w - x0) / dx);
    const ph = Math.ceil((h - y0) / dy);
    if (pw <= 0 || ph <= 0) continue;
    const { rows, next } = unfilter(raw, p, pw, ph, bpp);
    p = next;
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) paint(rows[y].subarray(x * bpp, (x + 1) * bpp), x0 + x * dx, y0 + y * dy);
  }
  return { w, h, rgb };
}

/** Area-averaged resample of a crop to the card face. */
export function resample(img: RawPng, crop: Crop, outW = ART_W, outH = ART_H): RawPng {
  const rgb = new Uint8Array(outW * outH * 3);
  for (let dy = 0; dy < outH; dy++) {
    const sy0 = crop.y + (dy * crop.h) / outH;
    const sy1 = crop.y + ((dy + 1) * crop.h) / outH;
    for (let dx = 0; dx < outW; dx++) {
      const sx0 = crop.x + (dx * crop.w) / outW;
      const sx1 = crop.x + ((dx + 1) * crop.w) / outW;
      let r = 0;
      let g = 0;
      let b = 0;
      let weight = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0) continue;
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          const wgt = wx * wy;
          const o = (sy * img.w + sx) * 3;
          r += img.rgb[o] * wgt;
          g += img.rgb[o + 1] * wgt;
          b += img.rgb[o + 2] * wgt;
          weight += wgt;
        }
      }
      const o = (dy * outW + dx) * 3;
      rgb[o] = Math.round(r / weight);
      rgb[o + 1] = Math.round(g / weight);
      rgb[o + 2] = Math.round(b / weight);
    }
  }
  return { w: outW, h: outH, rgb };
}

const CRC = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

/** 8-bit RGB PNG, filter 0 on every row. */
export function encodePng(img: RawPng): Uint8Array {
  const stride = img.w * 3;
  const raw = new Uint8Array((stride + 1) * img.h);
  for (let y = 0; y < img.h; y++) raw.set(img.rgb.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, img.w);
  iv.setUint32(4, img.h);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw, { level: 9 }))),
    chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Scan -> card face PNG. */
export function cardFace(scan: Uint8Array, crop: Crop): Uint8Array {
  return encodePng(resample(decodePng(scan), crop));
}
