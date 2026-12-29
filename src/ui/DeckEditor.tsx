import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Card } from '../content/schema.ts';
import { deckProblems } from '../engine/index.ts';
import { useApp, type Screen } from './app-context.tsx';
import { cards, ctx, game, types } from './content.ts';
import { KINDS, listCards, type Query, type Sort } from './deck-list.ts';
import { focusFirst, moveFocus } from './duel/nav.ts';
import { useKeys } from './input.ts';
import { BigCard, Button, CardDetail, Menu, Panel, Text, TypeGlyph } from './kit.tsx';
import { expand } from './save.ts';

const SORTS: Sort[] = ['number', 'name', 'hp', 'count'];

interface RowProps { card: Card; n: number; owned: number; on: boolean; onPick(id: string, again: boolean): void; onChange(id: string, by: number): void }
/** Memoised so moving through a long list only redraws the two rows that changed. */
const Row = memo(function Row({ card: c, n, owned, on, onPick, onChange }: RowProps) {
  return (
    <div className={`cardrow ${on ? 'on' : ''}`}>
      <button type="button" className="name" data-id={c.id} onClick={() => onPick(c.id, true)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onPick(c.id, false); }} aria-label={`${c.name}, ${n} in deck, ${owned} owned`}>
        {c.types[0] ? <TypeGlyph type={c.types[0]} /> : <i className="dot" />}
        <Text clip={78} color={ctx.review[c.id].length ? '#a32b1c' : undefined}>{c.name}</Text>
      </button>
      <button type="button" className="step" tabIndex={-1} disabled={!n} onClick={() => onChange(c.id, -1)} aria-label={`Remove ${c.name}`}><Text>-</Text></button>
      <span className="count"><Text font="tiny" align="center">{`${n}/${owned}`}</Text></span>
      <button type="button" className="step" tabIndex={-1} onClick={() => onChange(c.id, 1)} aria-label={`Add ${c.name}`}><Text>+</Text></button>
    </div>
  );
});

/** All types on one small sheet, since they no longer fit in the toolbar. */
function TypeSheet({ now, onPick, onClose }: { now: string | null; onPick(id: string | null): void; onClose(): void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirst(root.current, '[aria-pressed="true"]'), []);
  useKeys((k) => {
    if (k === 'b') onClose();
    else if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); }
    else moveFocus(root.current, k);
  });
  return (
    <div className="overlay" ref={root} role="dialog" aria-label="Filter by type" onClick={onClose}>
      <Panel style={{ position: 'absolute', left: 24, top: 22, width: 192 }}>
        <Text style={{ marginBottom: 6 }}>Show type</Text>
        <div className="typegrid">
          {[{ id: null, name: 'All types' }, ...types.types].map((t) => (
            <Button key={t.id ?? 'all'} selected={now === t.id} onClick={() => onPick(t.id)}>
              <span className="row" style={{ gap: 4, width: '100%' }}>{t.id && <TypeGlyph type={t.id} />}<Text>{t.name}</Text></span>
            </Button>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function DeckEditor({ next }: { next: Screen }) {
  const { save, update, go, toast } = useApp();
  const [deck, setDeck] = useState(save.deck);
  const [q, setQ] = useState<Query>({ text: '', type: null, kind: null, sort: 'number', inDeck: false });
  const [picked, setPicked] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [typing, setTyping] = useState(false);
  const rows = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const list = useMemo(() => listCards(cards, q, save.collection, deck), [q, deck, save.collection]);
  const card: Card | undefined = (picked && ctx.cards[picked]) || list[0];
  const ids = expand(deck);
  const problems = deckProblems(ctx, ids);
  const dirty = expand(deck).sort().join() !== expand(save.deck).sort().join();
  // A new filter starts from the top of its own list.
  const patch = (p: Partial<Query>) => { setQ((old) => ({ ...old, ...p })); setPicked(null); rows.current?.scrollTo(0, 0); };

  const change = (id: string, by: number) => {
    const c = ctx.cards[id];
    const n = (deck[id] ?? 0) + by;
    if (n < 0) return;
    if (by > 0) {
      if (ctx.review[id].length) return toast(`${c.name} needs review and can't be played yet.`, 'review');
      if (n > (save.collection[id] ?? 0)) return toast(`You own ${save.collection[id] ?? 0} of ${c.name}.`);
      const same = ids.filter((x) => ctx.cards[x].name === c.name).length;
      if (!c.basicEnergy && same >= game.rules.copies) return toast(`Limit is ${game.rules.copies} copies.`);
    }
    const { [id]: _drop, ...rest } = deck;
    setDeck(n ? { ...rest, [id]: n } : rest);
  };
  // Stable handlers for the rows, always acting on the latest state.
  const live = useRef({ change, picked });
  live.current = { change, picked };
  const pick = useCallback((id: string, again: boolean) => { if (again && live.current.picked === id) setDetail(true); else setPicked(id); }, []);
  const bump = useCallback((id: string, by: number) => { setPicked(id); live.current.change(id, by); }, []);
  const store = () => {
    if (problems.length) return toast(problems[0]);
    update((s) => ({ ...s, deck }), true);
    toast('Deck saved.');
  };
  const leave = () => (dirty ? setLeaving(true) : go(next));

  useKeys((k) => {
    const items = [...(rows.current?.querySelectorAll<HTMLButtonElement>('.name') ?? [])];
    const i = items.findIndex((el) => el.dataset.id === card?.id);
    if (k === 'up' || k === 'down') {
      const el = items[Math.min(items.length - 1, Math.max(0, i + (k === 'down' ? 1 : -1)))];
      if (el) { setPicked(el.dataset.id!); el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
    } else if (k === 'left' || k === 'right') { if (card) change(card.id, k === 'right' ? 1 : -1); }
    else if (k === 'a') { if (card) setDetail(true); } else leave();
  }, !detail && !leaving && !typing);

  return (
    <div className="desk deck">
      <div className="row gap" style={{ position: 'absolute', left: 4, top: 4 }}>
        <label className="search">
          <Text font="tiny" clip={62} color={q.text ? undefined : '#7b7461'}>{q.text || 'Search'}</Text>
          <input ref={search} value={q.text} onChange={(e) => patch({ text: e.target.value })} aria-label="Search cards" maxLength={30} spellCheck={false} />
        </label>
        <Button font="tiny" onClick={() => setTyping(true)} label={`Type filter: ${types.types.find((t) => t.id === q.type)?.name ?? 'all'}`}>
          {q.type ? <span className="row gap"><TypeGlyph type={q.type} /><Text font="tiny">{types.types.find((t) => t.id === q.type)!.name}</Text></span> : <Text font="tiny">All types</Text>}
        </Button>
        <Button font="tiny" onClick={() => patch({ sort: SORTS[(SORTS.indexOf(q.sort) + 1) % SORTS.length] })} label={`Sort by ${q.sort}`}>{`Sort ${q.sort === 'number' ? 'no.' : q.sort}`}</Button>
        <Button font="tiny" selected={q.inDeck} onClick={() => patch({ inDeck: !q.inDeck })}>In deck</Button>
      </div>
      <div className="row" style={{ position: 'absolute', left: 4, top: 20, gap: 1 }}>
        {KINDS.map((k) => <Button key={k.label} font="tiny" selected={q.kind === k.id} onClick={() => patch({ kind: k.id })}>{k.label}</Button>)}
      </div>
      <div ref={rows} className="rows scroll">
        {list.map((c) => <Row key={c.id} card={c} n={deck[c.id] ?? 0} owned={save.collection[c.id] ?? 0} on={c.id === card?.id} onPick={pick} onChange={bump} />)}
        {!list.length && <div style={{ padding: 8 }}><Text width={130}>No cards match. Clear the search or filters.</Text></div>}
      </div>
      <div style={{ position: 'absolute', left: 165, top: 20 }}>
        {card && <button type="button" onClick={() => setDetail(true)} aria-label={`View ${card.name}`}><BigCard card={card} w={70} h={98} /></button>}
      </div>
      <div className="deckfoot">
        <Text color={problems.length ? '#a32b1c' : '#3f5f3a'}>{`${ids.length}/${game.rules.deckSize}`}</Text>
        <Text font="tiny" clip={92} color={problems.length ? '#a32b1c' : '#5b6b62'}>{problems[0] ?? (dirty ? 'Ready to save' : 'Deck is legal')}</Text>
        <span className="row gap" style={{ marginLeft: 'auto' }}><Button tone="main" onClick={store} disabled={!dirty}>Save</Button><Button onClick={leave}>Back</Button></span>
      </div>
      {detail && card && <CardDetail card={card} onClose={() => setDetail(false)} />}
      {typing && <TypeSheet now={q.type} onClose={() => setTyping(false)} onPick={(type) => { patch({ type }); setTyping(false); }} />}
      {leaving && (
        <div className="overlay"><Panel style={{ position: 'absolute', left: 50, top: 44, width: 140 }}>
          <Text width={124} style={{ marginBottom: 6 }}>Your deck has unsaved changes.</Text>
          <Menu onBack={() => setLeaving(false)} items={[{ label: 'Keep editing', run: () => setLeaving(false) }, { label: 'Leave without saving', run: () => go(next) }]} />
        </Panel></div>
      )}
    </div>
  );
}
