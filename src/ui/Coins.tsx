import { useEffect, useState } from 'react';
import type { FontName } from './font.ts';
import { INK, Text } from './kit.tsx';

/** An amount of money with its coin. */
export function Coins({ n, font = 'tiny', color, plus }: { n: number; font?: FontName; color?: string; plus?: boolean }) {
  return (
    <span className="row" style={{ gap: 2, flex: 'none' }} role="img" aria-label={`${n} coins`}>
      <svg width={6} height={6} viewBox="0 0 6 6" shapeRendering="crispEdges" aria-hidden style={{ flex: 'none' }}>
        <path fill={INK} d="M1 0h4v1h1v4h-1v1h-4v-1h-1v-4h1z" /><path fill="#e3b23c" d="M1 1h4v4h-4z" /><path fill="#f9e3a0" d="M2 1h1v3h-1z" />
      </svg>
      <Text font={font} color={color}>{`${plus ? '+' : ''}${n}`}</Text>
    </span>
  );
}

/** Counts from 0 to n. It eases out, so the final number is on screen longest. */
export function useCountUp(n: number, ms = 700): number {
  const [now, set] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? n : 0));
  useEffect(() => {
    if (now === n) return;
    const from = performance.now();
    const t = setInterval(() => {
      const p = Math.min(1, (performance.now() - from) / ms);
      set(Math.round(n * (1 - (1 - p) ** 3)));
      if (p === 1) clearInterval(t);
    }, 33);
    return () => clearInterval(t);
  }, [n]);
  return now;
}
