import { find, inPlay, type CardInst, type Creature, type GameState, type PlayerId } from '../../engine/index.ts';

export interface Box { x: number; y: number; w: number; h: number }
/** slot -1 = active, 0 to 4 = bench. All positions are logical pixels in the 168px field. */
export function boxOf(p: PlayerId, slot: number): Box {
  if (slot < 0) return p === 1 ? { x: 97, y: 26, w: 27, h: 38 } : { x: 44, y: 66, w: 27, h: 38 };
  return p === 1 ? { x: 3 + slot * 18, y: 2, w: 16, h: 22 } : { x: 77 + slot * 18, y: 106, w: 16, h: 22 };
}
export function slotOf(s: GameState, uid: number): { p: PlayerId; slot: number } | null {
  const hit = find(s, uid);
  return hit && { p: hit.p, slot: s.players[hit.p].active?.uid === uid ? -1 : s.players[hit.p].bench.findIndex((c) => c.uid === uid) };
}
export const slotName = (slot: number) => (slot < 0 ? 'Active' : `Bench ${slot + 1}`);

/** A physical card in a zone player 0 is being asked about, or attached in play. */
export function instOf(s: GameState, uid: number): CardInst | undefined {
  const me = s.players[0];
  const attached = ([0, 1] as const).flatMap((p) => inPlay(s, p).flatMap((c) => c.energy));
  return [...me.hand, ...me.deck, ...me.discard, ...attached].find((i) => i.uid === uid);
}

export interface Hit { box: Box; text: string; kind: 'hit' | 'heal' | 'ko'; uid: number }
export interface Moment { id: number; hits: Hit[]; coins: boolean[]; lunge: number | null }

/** What visibly changed between two states: damage, healing, knock outs, coin flips. */
export function momentOf(before: GameState, after: GameState, id: number, attacker: number | null): Moment {
  const hits: Hit[] = [];
  for (const p of [0, 1] as const) {
    for (const c of inPlay(before, p) as Creature[]) {
      const now = find(after, c.uid)?.c;
      const box = boxOf(p, slotOf(before, c.uid)!.slot);
      if (!now) hits.push({ box, text: 'KO', kind: 'ko', uid: c.uid });
      else if (now.damage !== c.damage) hits.push({ box, text: `${now.damage > c.damage ? '-' : '+'}${Math.abs(now.damage - c.damage)}`, kind: now.damage > c.damage ? 'hit' : 'heal', uid: c.uid });
    }
  }
  const coins = after.log.slice(before.log.length).flatMap((l) => /^Coin flip: (heads|tails)/.exec(l.text)?.[1] ?? []).map((r) => r === 'heads');
  return { id, hits, coins: coins.slice(0, 8), lunge: attacker };
}
