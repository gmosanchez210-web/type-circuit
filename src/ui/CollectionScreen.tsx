import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Card } from '../content/schema.ts';
import { useApp, type Screen } from './app-context.tsx';
import { cards, ctx, eco, sets } from './content.ts';
import { focusFirst, moveFocus } from './duel/nav.ts';
import { useKeys } from './input.ts';
import { Button, CardDetail, MiniCard, Text } from './kit.tsx';
import { RarityMark } from './shop/parts.tsx';
import './shop/shop.css';

type Filter = 'all' | 'owned' | 'missing' | 'dupes';
const FILTERS: { id: Filter; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'owned', label: 'Owned' }, { id: 'missing', label: 'Missing' }, { id: 'dupes', label: 'Dupes' }];
const known = new Set(sets.map((s) => s.id));
/** Every card by set. Imported cards from an unlisted set still get a page. */
const PAGES = [...sets, ...[...new Set(cards.map((c) => c.setId))].filter((id) => !known.has(id)).map((id) => ({ id, name: id }))]
  .map((s) => ({ ...s, cards: cards.filter((c) => c.setId === s.id).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })) }));
const percent = (list: Card[], has: (c: Card) => boolean) => (list.length ? Math.floor((list.filter(has).length / list.length) * 100) : 0);

/** A card you have never met: an outline with its number, nothing more. */
const Unknown = () => (
  <svg width={18} height={25} viewBox="0 0 18 25" shapeRendering="crispEdges" aria-hidden>
    <path fill="#1b2430" d="M0 0h18v25h-18z" /><path fill="#3a4654" d="M1 1h16v23h-16z" /><path fill="#1b2430" d="M3 3h12v19h-12z" />
    <path fill="#6b7a8a" d="M7 8h4v1h1v3h-1v1h-1v2h-2v-3h1v-1h1v-2h-2v1h-1zM8 16h2v2h-2z" />
  </svg>
);

const Slot = memo(function Slot({ card, count, dupes, seen, onPick, onFocus }: { card: Card; count: number; dupes: number; seen: boolean; onPick(id: string): void; onFocus(id: string): void }) {
  return (
    <button type="button" className="slotcard" data-id={card.id} onClick={() => onPick(card.id)} onFocus={() => onFocus(card.id)} onPointerEnter={() => onFocus(card.id)}
      aria-label={seen ? `${card.name}, ${count} owned${dupes ? `, ${dupes} spare` : ''}` : `Unknown card ${card.number}`}>
      {seen ? <div className={count ? '' : 'none'}><MiniCard card={card} /></div> : <Unknown />}
      <Text font="tiny" color={dupes ? '#b0700a' : count ? undefined : '#a59b7c'}>{count ? `x${count}` : seen ? '0' : '-'}</Text>
    </button>
  );
});

export function CollectionScreen({ next }: { next: Screen }) {
  const { save, go, toast } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [at, setAt] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const seen = useMemo(() => new Set([...save.discovered, ...Object.keys(save.collection)]), [save.discovered, save.collection]);
  const has = (c: Card) => eco.owned(save, c.id) > 0;
  const fits = (c: Card) => filter === 'all' || (filter === 'owned' ? has(c) : filter === 'missing' ? !has(c) : eco.dupesOf(save, c.id) > 0);
  const pages = PAGES.map((p) => ({ ...p, shown: p.cards.filter(fits) })).filter((p) => p.shown.length);
  const card = at ? ctx.cards[at] : null;

  const seenRef = useRef(seen);
  seenRef.current = seen;
  const pick = useCallback((id: string) => {
    if (!seenRef.current.has(id)) return toast('You have not come across this card yet.');
    back.current = document.activeElement as HTMLElement;
    back.current?.blur?.();
    setDetail(id);
  }, [toast]);
  useEffect(() => { focusFirst(root.current, '[data-id]'); }, []);
  useKeys((k) => {
    if (k === 'b') go(next);
    else if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); }
    else moveFocus(root.current, k);
  }, !detail);

  return (
    <div className="desk">
      <div ref={root}>
        <div className="row" style={{ position: 'absolute', left: 5, right: 5, top: 4, justifyContent: 'space-between' }}>
          <Text>Collection</Text><Text>{`${cards.filter(has).length}/${cards.length}  ${percent(cards, has)}%`}</Text>
        </div>
        <div className="row" style={{ position: 'absolute', left: 4, right: 4, top: 15, gap: 1 }}>
          {FILTERS.map((f) => <Button key={f.id} font="tiny" selected={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</Button>)}
          <span style={{ marginLeft: 'auto' }}><Button font="tiny" disabled={!save.pulls.length} onClick={() => download(save.pulls)} label="Save the pull log as a file">Pull log</Button></span>
        </div>
        <div className="album scroll" key={filter}>
          {pages.map((p) => (
            <section key={p.id}>
              <h3><Text>{p.name}</Text><Text font="tiny" color="#6d6b5d">{`${p.cards.filter(has).length}/${p.cards.length}  ${percent(p.cards, has)}%`}</Text></h3>
              <div className="meter" style={{ marginBottom: 5 }}><i style={{ width: `${percent(p.cards, has)}%` }} /></div>
              <div className="grid">
                {p.shown.map((c) => <Slot key={c.id} card={c} count={eco.owned(save, c.id)} dupes={eco.dupesOf(save, c.id)} seen={seen.has(c.id)} onPick={pick} onFocus={setAt} />)}
              </div>
            </section>
          ))}
          {!pages.length && <Text width={210}>{filter === 'dupes' ? 'No spare copies yet. Open some packs.' : 'Nothing here.'}</Text>}
        </div>
        <div className="row" style={{ position: 'absolute', left: 4, right: 4, bottom: 1, height: 14, gap: 4 }}>
          {card && <>
            <Text font="tiny">{seen.has(card.id) ? `No. ${card.number}  ${card.name}` : `No. ${card.number}  ???`}</Text>
            {seen.has(card.id) && <RarityMark rarity={card.rarity} />}
            {eco.dupesOf(save, card.id) > 0 && <Text font="tiny" color="#8a5406">{`${eco.dupesOf(save, card.id)} spare`}</Text>}
          </>}
          <span style={{ marginLeft: 'auto' }}><Button font="tiny" onClick={() => go(next)}>Back</Button></span>
        </div>
      </div>
      {detail && <CardDetail card={ctx.cards[detail]} onClose={() => { setDetail(null); back.current?.focus?.({ preventScroll: true }); }} />}
    </div>
  );
}

function download(pulls: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(pulls, null, 1)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: 'pull-log.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
