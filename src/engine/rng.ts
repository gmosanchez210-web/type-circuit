/** Mulberry32 with its state held in the game state, so every roll is replayable. */
export interface HasRng { rng: number }

export function next(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const int = (s: HasRng, max: number) => Math.floor(next(s) * max);
export const flip = (s: HasRng) => next(s) < 0.5;

export function shuffle<T>(s: HasRng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = int(s, i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Derives an independent stream without advancing the original. */
export function fork(rng: number, salt: number): HasRng {
  const s = { rng: Math.imul(rng ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b) >>> 0 };
  next(s);
  return s;
}
