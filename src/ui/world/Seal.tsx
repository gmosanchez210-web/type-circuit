import { INK } from '../kit.tsx';

/** Octagonal gym seal. Without a colour it is an empty socket. */
export function Seal({ color, size = 11 }: { color?: string; size?: number }) {
  return (
    <svg className="gymseal" width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges" aria-hidden>
      <path fill={INK} d="M3 0h5v1h1v1h1v1h1v5h-1v1h-1v1h-1v1h-5v-1h-1v-1h-1v-1h-1v-5h1v-1h1v-1h1z" />
      <path fill={color ?? '#8d8a78'} d="M3 1h5v1h1v1h1v5h-1v1h-1v1h-5v-1h-1v-1h-1v-5h1v-1h1z" />
      {color ? <path fill="#fff" fillOpacity=".6" d="M3 2h3v1h-2v1h-1v1h-1v-2h1z" /> : <path fill="#6d6b5d" d="M4 3h3v1h1v3h-1v1h-3v-1h-1v-3h1z" />}
    </svg>
  );
}

/** How many of a leader's three decks you have beaten. */
export function Tiers({ beaten, color = INK }: { beaten: number; color?: string }) {
  return (
    <svg width={17} height={5} viewBox="0 0 17 5" shapeRendering="crispEdges" role="img" aria-label={`${beaten} of 3 decks beaten`} style={{ flex: 'none' }}>
      {[0, 1, 2].map((i) => <path key={i} fill={color} fillRule="evenodd" d={`M${i * 6} 0h5v5h-5z${i < beaten ? '' : `M${i * 6 + 1} 1v3h3v-3z`}`} />)}
      {[0, 1, 2].slice(0, beaten).map((i) => <path key={i} fill="#e3b23c" d={`M${i * 6 + 1} 1h3v3h-3z`} />)}
    </svg>
  );
}
