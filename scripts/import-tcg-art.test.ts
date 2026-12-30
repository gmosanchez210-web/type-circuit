import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ART_H,
  ART_W,
  CARD_H,
  CARD_W,
  ENERGY_BY_TYPE,
  artBox,
  assignArt,
  candidates,
  coverCrop,
  decodePng,
  encodePng,
  hash,
  readSeeds,
  resample,
  type PoolCard,
} from './import-tcg-art.ts';

const card = (o: Partial<PoolCard> = {}): PoolCard => ({
  id: 'x-1',
  name: 'Test',
  image: 'https://example.invalid/x',
  setId: 'x',
  category: 'Pokemon',
  types: ['Fire'],
  stage: 'Basic',
  trainerType: null,
  rarity: 'Common',
  ...o,
});

describe('assignArt', () => {
  const pool = [card({ id: 'a' }), card({ id: 'b' }), card({ id: 'c' })];
  it('gives the same seed the same card every run', () => {
    const seeds = [{ id: 'one', name: 'One', kind: 'pokemon' as const, types: ['kiln'], stage: 'basic', rarity: 'common' }];
    expect(assignArt(seeds, pool)).toEqual(assignArt(seeds, pool));
  });
  it('matches type and stage, never reuses a card, and prefers the rarity that looks like the seed', () => {
    const mini = [
      card({ id: 'fire-basic-common', rarity: 'Common' }),
      card({ id: 'fire-basic-full', rarity: 'Illustration rare' }),
      card({ id: 'fire-stage1', stage: 'Stage1' }),
      card({ id: 'water-basic', types: ['Water'] }),
    ];
    const picks = assignArt(
      [
        { id: 'a', name: 'A', kind: 'pokemon', types: ['kiln'], stage: 'basic', rarity: 'holo' },
        { id: 'b', name: 'B', kind: 'pokemon', types: ['kiln'], stage: 'basic', rarity: 'common' },
        { id: 'c', name: 'C', kind: 'pokemon', types: ['kiln'], stage: 'stage1', rarity: 'rare' },
      ],
      mini,
    );
    expect(picks.map((p) => p.tcgId)).toEqual(['fire-basic-full', 'fire-basic-common', 'fire-stage1']);
  });
  it('maps trainers by trainer type and energy by its type', () => {
    const mini = [
      card({ id: 'sup', category: 'Trainer', stage: null, types: [], trainerType: 'Supporter', rarity: 'Uncommon' }),
      card({ id: ENERGY_BY_TYPE.kiln, category: 'Energy', stage: null, types: [], rarity: 'Rare' }),
    ];
    const picks = assignArt(
      [
        { id: 's', name: 'S', kind: 'trainer', types: [], trainerType: 'supporter', rarity: 'uncommon' },
        { id: 'e', name: 'E', kind: 'energy', types: ['kiln'], rarity: null },
      ],
      mini,
    );
    expect(picks.map((p) => p.tcgId)).toEqual(['sup', ENERGY_BY_TYPE.kiln]);
  });
  it('fails loudly when nothing in the pool fits', () => {
    const seed = { id: 'z', name: 'Z', kind: 'pokemon' as const, types: ['kiln'], stage: 'basic' };
    expect(candidates(seed, [card({ types: ['Water'] })])).toEqual([]);
    expect(() => assignArt([seed], [card({ types: ['Water'] })])).toThrow(/no Pokémon TCG card matches seed z/);
  });
});

describe('crop', () => {
  it('every art box crops to the 63:88 face and stays on the scan', () => {
    const boxes = [
      artBox({ category: 'Pokemon', rarity: 'Common' }),
      artBox({ category: 'Trainer', rarity: null }),
      artBox({ category: 'Energy', rarity: 'Rare' }),
      artBox({ category: 'Pokemon', rarity: 'Special illustration rare' }),
    ];
    for (const box of boxes) {
      const crop = coverCrop(box);
      expect(Math.abs(crop.w / crop.h - ART_W / ART_H)).toBeLessThan(0.01);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.w).toBeLessThanOrEqual(CARD_W);
      expect(crop.y + crop.h).toBeLessThanOrEqual(CARD_H);
      expect(crop.w).toBeLessThanOrEqual(box.w);
      expect(crop.h).toBeLessThanOrEqual(box.h);
    }
  });
  it('full-art rarities take the whole card, the rest take their illustration window', () => {
    expect(artBox({ category: 'Pokemon', rarity: 'Ultra Rare' })).toEqual({ x: 0, y: 0, w: CARD_W, h: CARD_H });
    expect(artBox({ category: 'Pokemon', rarity: 'Common' })).toEqual({ x: 48, y: 83, w: 508, h: 305 });
    expect(artBox({ category: 'Trainer', rarity: null })).toEqual({ x: 56, y: 110, w: 488, h: 330 });
    expect(artBox({ category: 'Energy', rarity: null })).toEqual({ x: 48, y: 75, w: 508, h: 465 });
  });
});

describe('png', () => {
  it('round-trips RGB pixels through encode and decode', () => {
    const rgb = new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 10, 20, 30, 40, 50, 60, 70, 80, 90]);
    const back = decodePng(encodePng({ w: 2, h: 3, rgb }));
    expect([back.w, back.h]).toEqual([2, 3]);
    expect([...back.rgb]).toEqual([...rgb]);
  });
  it('rejects anything that is not a PNG', () => {
    expect(() => decodePng(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow('not a PNG');
  });
  it('area-averages a solid crop to the same colour at the card face size', () => {
    const rgb = new Uint8Array(4 * 4 * 3);
    for (let i = 0; i < rgb.length; i += 3) rgb.set([200, 100, 50], i);
    const out = resample({ w: 4, h: 4, rgb }, { x: 0, y: 0, w: 4, h: 4 }, 2, 2);
    expect([out.w, out.h]).toEqual([2, 2]);
    expect([...out.rgb]).toEqual(Array.from({ length: 4 }, () => [200, 100, 50]).flat());
    expect(hash('seed')).toBe(hash('seed'));
    expect(hash('seed')).not.toBe(hash('other'));
  });
});

describe('the committed art pass', () => {
  const seeds = readSeeds();
  const artMap = JSON.parse(readFileSync('public/art/card-art.json', 'utf8')) as Record<string, { tcgId: string; name: string; setId: string; art: string }>;
  const manifest = JSON.parse(readFileSync('public/art/manifest.json', 'utf8')) as Record<string, string>;

  it('gives every seed card its own real card and a manifest key', () => {
    expect(Object.keys(artMap).sort()).toEqual(seeds.map((s) => s.id).sort());
    const ids = Object.values(artMap).map((a) => a.tcgId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const seed of seeds) {
      const a = artMap[seed.id];
      expect(a.tcgId).toMatch(/^(me\d|30th|mee|mep)/);
      expect(a.art).toBe(`art/cards/${seed.id}.png`);
      expect(manifest[`art:card:${seed.id}`]).toBe(a.art);
    }
  });
  it('ships each face as a 189x264 PNG that the manifest points at', () => {
    for (const a of Object.values(artMap)) {
      const file = `public/${a.art}`;
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(2000);
      const png = readFileSync(file);
      expect(png.readUInt32BE(16)).toBe(ART_W);
      expect(png.readUInt32BE(20)).toBe(ART_H);
    }
  });
});
