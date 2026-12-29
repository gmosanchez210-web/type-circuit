import { useEffect, useMemo, useState } from 'react';
import { wrap } from '../font.ts';
import { useKeys } from '../input.ts';
import { PAPER, Text } from '../kit.tsx';
import './world.css';

const WIDTH = 210, ROWS = 3, CHAR_MS = 26;

/** Typewriter box. A or a tap finishes the page, then turns it. */
export function Dialogue({ lines, speaker, portrait, onDone }: { lines: string[]; speaker?: string; portrait?: string; onDone(): void }) {
  const pages = useMemo(() => lines.flatMap((line) => {
    const rows = wrap(line, WIDTH);
    return Array.from({ length: Math.ceil(rows.length / ROWS) }, (_, i) => rows.slice(i * ROWS, (i + 1) * ROWS).join('\n'));
  }), [lines]);
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(0);
  const text = pages[page];
  const full = shown >= text.length;

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(text.length); return; }
    const began = performance.now();
    const timer = setInterval(() => {
      const n = Math.floor((performance.now() - began) / CHAR_MS);
      setShown((s) => Math.max(s, n));
      if (n >= text.length) clearInterval(timer);
    }, CHAR_MS);
    return () => clearInterval(timer);
  }, [page, text]);

  const advance = () => {
    if (!full) setShown(text.length);
    else if (page + 1 < pages.length) { setShown(0); setPage(page + 1); } else onDone();
  };
  useKeys((k) => { if (k === 'a' || k === 'b') advance(); });
  return (
    <div className="wtalk" onClick={advance} role="dialog" aria-label={speaker ?? 'Message'}>
      {portrait && <div className="face"><img src={portrait} width={48} height={48} alt="" /></div>}
      {speaker && <div className={`who ${portrait ? '' : 'solo'}`}><Text color={PAPER}>{speaker}</Text></div>}
      <div className="panel box"><Text key={page} width={WIDTH} shown={shown}>{text}</Text>{full && <i className="more" />}</div>
    </div>
  );
}
