import { useEffect, useRef, useState } from 'react';
import { useApp, type Screen } from './app-context.tsx';
import { ctx, sets } from './content.ts';
import { useKeys } from './input.ts';
import { BigCard, Button, CardBack, CardDetail, Text } from './kit.tsx';

/** Three face-down cards; each flips on its own. The last slot is the best one, so it holds longer. */
export function PackScreen({ cards, next }: { cards: string[]; next: Screen }) {
  const { go } = useApp();
  const [torn, setTorn] = useState(false);
  const [shown, setShown] = useState<boolean[]>(() => cards.map(() => false));
  const [detail, setDetail] = useState<string | null>(null);
  const list = cards.map((id) => ctx.cards[id]);
  const set = sets.find((s) => s.id === list[0].setId);
  const done = shown.every(Boolean);
  const more = useRef<HTMLDivElement>(null);

  const flip = (i: number) => (shown[i] ? setDetail(cards[i]) : setShown(shown.map((v, k) => v || k === i)));
  const forward = () => { if (!torn) setTorn(true); else if (!done) flip(shown.indexOf(false)); else go(next); };
  useKeys((k) => { if (k === 'a') forward(); });
  useEffect(() => { if (done) more.current?.querySelector('button')?.focus(); }, [done]);

  return (
    <div className="pack" data-done={done}>
      <Text color="#efe6cc" style={{ position: 'absolute', left: 8, top: 7 }}>{torn ? (done ? 'Added to your collection' : 'Turn them over') : 'You earned a booster'}</Text>
      <button type="button" className={`wrapper ${torn ? 'torn' : ''}`} onClick={() => setTorn(true)} disabled={torn} aria-label="Open booster">
        <i /><b />
        <div className="wrap-label"><Text color="#1b2430" align="center" width={56}>{set?.name ?? ''}</Text><Text font="tiny" color="#7a2419">{`${cards.length} cards`}</Text></div>
      </button>
      {torn && list.map((card, i) => (
        <button key={i} type="button" className={`flip ${shown[i] ? 'up' : ''}`} style={{ left: 12 + i * 75, animationDelay: `${i * 90}ms` }}
          onClick={() => flip(i)} aria-label={shown[i] ? card.name : `Face-down card ${i + 1}`}>
          <span className="flipper">
            <span className="side back"><CardBack w={66} h={92} /></span>
            <span className="side front"><BigCard card={card} w={66} h={92} /></span>
          </span>
          {shown[i] && <span className="rarity"><Text font="tiny" color={card.rarity === 'rare' ? '#e3b23c' : '#efe6cc'}>{card.rarity ?? ''}</Text></span>}
        </button>
      ))}
      <div ref={more} style={{ position: 'absolute', right: 8, bottom: 6 }}>
        <Button tone="main" onClick={forward}>{torn ? (done ? 'Continue' : 'Flip next') : 'Open'}</Button>
      </div>
      {detail && <CardDetail card={ctx.cards[detail]} onClose={() => setDetail(null)} />}
    </div>
  );
}
