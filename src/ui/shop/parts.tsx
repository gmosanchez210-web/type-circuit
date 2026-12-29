/** Small pieces shared by the shop and the collection. */
import { useEffect, useRef, useState } from 'react';
import type { Card } from '../../content/schema.ts';
import { INK, Text, TypeGlyph } from '../kit.tsx';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Coin({ size = 7 }: { size?: number }) {
  return (
    <svg className="coinmark" width={size} height={size} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden>
      <path fill={INK} d="M2 0h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z" /><path fill="#e3b23c" d="M2 1h3v1h1v3h-1v1h-3v-1h-1v-3h1z" /><path fill="#fbeaa8" d="M2 2h1v2h-1z" /><path fill="#a87a22" d="M4 2h1v3h-2v-1h1z" />
    </svg>
  );
}

/** A coin amount that runs quickly to its new value. */
export function Money({ amount, color }: { amount: number; color?: string }) {
  const [shown, setShown] = useState(amount);
  const from = useRef(amount);
  useEffect(() => {
    const a = from.current;
    if (a === amount) return;
    if (still()) { from.current = amount; setShown(amount); return; }
    const began = performance.now();
    let frame = 0;
    const run = (now: number) => {
      const t = Math.min(1, (now - began) / 380);
      from.current = Math.round(a + (amount - a) * (1 - (1 - t) ** 2));
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [amount]);
  return <span className="row" style={{ gap: 2 }}><Coin /><Text color={color}>{String(shown)}</Text></span>;
}

export const Price = ({ amount, color }: { amount: number; color?: string }) =>
  <span className="row" style={{ gap: 2 }}><Coin size={7} /><Text font="tiny" color={color}>{String(amount)}</Text></span>;

const PIPS: Record<string, { d: string; color: string }> = {
  common: { d: 'M1 1h3v3h-3z', color: '#6d6b5d' },
  uncommon: { d: 'M2 0h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h1v-1h1z', color: '#3f7f4a' },
  rare: { d: 'M2 0h1v2h2v1h-1v2h-1v-1h-1v1h-1v-2h-1v-1h2z', color: '#2f6fae' },
  holo: { d: 'M2 0h1v2h2v1h-1v2h-1v-1h-1v1h-1v-2h-1v-1h2z', color: '#9a58c4' },
  ultra: { d: 'M0 1h1v1h1v-2h1v2h1v-1h1v4h-5z', color: '#c8860c' },
  secret: { d: 'M0 1h1v1h1v-2h1v2h1v-1h1v4h-5z', color: '#c2304a' },
};
export const rarityColor = (r: string | null) => PIPS[r ?? '']?.color ?? '#6d6b5d';
export function RarityMark({ rarity }: { rarity: string | null }) {
  const p = PIPS[rarity ?? ''];
  return p ? <svg width={5} height={5} viewBox="0 0 5 5" shapeRendering="crispEdges" role="img" aria-label={rarity!} style={{ flex: 'none' }}><path d={p.d} fill={p.color} /></svg> : null;
}

/** Type for creatures and energy, a neutral dot for trainers. */
export const Kind = ({ card }: { card: Card }) => (card.types[0] ? <TypeGlyph type={card.types[0]} /> : <i className="dot" />);
