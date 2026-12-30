import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Card } from '../content/schema.ts';
import { isAce } from '../engine/index.ts';
import { useApp, type Screen } from './app-context.tsx';
import { Coins } from './Coins.tsx';
import { cards, ctx, eco, game, types } from './content.ts';
import { duelProblems, KINDS, listCards, type Query, type Show, type Sort } from './deck-list.ts';
import { focusFirst, moveFocus } from './duel/nav.ts';
import { useKeys } from './input.ts';
import { BigCard, Button, CardDetail, Menu, Panel, Text, TypeGlyph } from './kit.tsx';
import { bestOffer, buyPlan, planMissing } from './market.ts';
import { expand, type Save } from './save.ts';
import { copyActive, NAME_MAX, renameActive } from './deck-ops.ts';

const SORTS: Sort[] = ['number', 'name', 'hp', 'count'];
const SHOWS: Show[] = ['owned', 'deck', 'missing'];
const SHOW_LABEL: Record<Show, string> = { owned: 'Owned', deck: 'In deck', missing: 'Missing' };
const MAX_DECKS = 3;
type Sheet = 'type' | 'menu' | 'decks' | 'named' | 'build' | 'buy' | 'leave' | null;
type Drafts = Pick<Save, 'decks' | 'activeDeck'>;
const keyOf = (d: Drafts) => JSON.stringify([d.activeDeck, d.decks.map((x) => [x.name, expand(x.cards).sort()])]);

interface RowProps { card: Card; n: number; owned: number; on: boolean; onPick(id: string, again: boolean): void; onChange(id: string, by: number): void }
/** Memoised so moving through a long list only redraws the two rows that changed. */
const Row = memo(function Row({ card: c, n, owned, on, onPick, onChange }: RowProps) {
  return (
    <div className={`cardrow ${on ? 'on' : ''}`}>
      <button type="button" className="name" data-id={c.id} onClick={() => onPick(c.id, true)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onPick(c.id, false); }} aria-label={`${c.name}, ${n} in deck, ${owned} owned`}>
        {c.types[0] ? <TypeGlyph type={c.types[0]} /> : <i className="dot" />}
        <Text clip={78} color={ctx.review[c.id].length ? '#a32b1c' : owned ? undefined : '#7b7461'}>{c.name}</Text>
      </button>
      <button type="button" className="step" tabIndex={-1} disabled={!n} onClick={() => onChange(c.id, -1)} aria-label={`Remove ${c.name}`}><Text>-</Text></button>
      <span className={`count ${n > owned ? 'short' : ''}`}><Text font="tiny" align="center">{`${n}/${owned}`}</Text></span>
      <button type="button" className="step" tabIndex={-1} onClick={() => onChange(c.id, 1)} aria-label={`Add ${c.name}`}><Text>+</Text></button>
    </div>
  );
});

/** A dialog whose buttons are laid out freely and reached with the arrow keys. */
function Grid({ title, onClose, prefer, children }: { title: string; onClose(): void; prefer?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirst(root.current, prefer), []);
  useKeys((k) => {
    if (k === 'b') onClose();
    else if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); }
    else moveFocus(root.current, k);
  });
  return (
    <div className="overlay" ref={root} role="dialog" aria-label={title} onClick={onClose}>
      <Panel style={{ position: 'absolute', left: 24, top: 22, width: 192 }}>
        <div onClick={(e) => e.stopPropagation()}><Text style={{ marginBottom: 6 }}>{title}</Text>{children}</div>
      </Panel>
    </div>
  );
}
const TypeButton = ({ t, on, onClick }: { t: { id: string | null; name: string }; on: boolean; onClick(): void }) => (
  <Button selected={on} onClick={onClick}><span className="row" style={{ gap: 4, width: '100%' }}>{t.id && <TypeGlyph type={t.id} />}<Text>{t.name}</Text></span></Button>
);

function BuildSheet({ onBuild, onClose }: { onBuild(a: string, b: string): void; onClose(): void }) {
  const [two, setTwo] = useState<string[]>([]);
  // Keeps the last two picked, so changing your mind takes one press.
  const pick = (id: string) => setTwo((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id].slice(-2)));
  return (
    <Grid title="Build around two types" onClose={onClose}>
      <div className="typegrid">{types.types.filter((t) => !t.wildcard).map((t) => <TypeButton key={t.id} t={t} on={two.includes(t.id)} onClick={() => pick(t.id)} />)}</div>
      <div className="row gap" style={{ marginTop: 7, justifyContent: 'flex-end' }}><Button onClick={onClose}>Cancel</Button><Button tone="main" disabled={two.length !== 2} onClick={() => onBuild(two[0], two[1])}>Build</Button></div>
    </Grid>
  );
}

export function DeckEditor({ next }: { next: Screen }) {
  const { save, update, go, toast } = useApp();
  const [drafts, setDrafts] = useState<Drafts>(() => ({ decks: save.decks, activeDeck: Math.min(save.activeDeck, save.decks.length - 1) }));
  const [q, setQ] = useState<Query>({ text: '', type: null, kind: null, sort: 'number', show: 'owned' });
  const [picked, setPicked] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [draftName, setDraftName] = useState('');
  const rows = useRef<HTMLDivElement>(null);

  const { name: deckName, cards: deck } = drafts.decks[drafts.activeDeck];
  const setDeck = (cards: Record<string, number>) => setDrafts((d) => ({ ...d, decks: d.decks.map((x, i) => (i === d.activeDeck ? { ...x, cards } : x)) }));
  const owned = useMemo(() => Object.fromEntries(Object.entries(save.collection).map(([id, c]) => [id, c.count])), [save.collection]);
  const list = useMemo(() => listCards(cards, q, owned, deck), [q, deck, owned]);
  const card: Card | undefined = (picked && ctx.cards[picked]) || list[0];
  const ids = expand(deck);
  const problems = duelProblems(ctx, eco, save, deck);
  const off = ids.length - game.rules.deckSize;
  const dirty = keyOf(drafts) !== keyOf(save);
  // Buying needs the list you are working on, whether or not it is saved.
  const plan = useMemo(() => planMissing(eco, save, deck, (id) => ctx.cards[id]), [save, deck]);
  // A new filter starts from the top of its own list.
  const patch = (p: Partial<Query>) => { setQ((old) => ({ ...old, ...p })); setPicked(null); rows.current?.scrollTo(0, 0); };

  const change = (id: string, by: number) => {
    const c = ctx.cards[id];
    const n = (deck[id] ?? 0) + by;
    if (n < 0) return;
    if (by > 0) {
      if (ctx.review[id].length) return toast(`${c.name} needs review and can't be played yet.`, 'review');
      if (isAce(c) && ids.some((x) => isAce(ctx.cards[x]))) return toast('A deck can hold only one of these. Remove the other first.', 'review');
      const same = ids.filter((x) => ctx.cards[x].name === c.name).length;
      if (!c.basicEnergy && same >= game.rules.copies) return toast(`Limit is ${game.rules.copies} copies.`);
      // Planning ahead is fine from the missing list. Elsewhere it is more likely a slip.
      if (n > (owned[id] ?? 0) && q.show !== 'missing') return toast(`You own ${owned[id] ?? 0} of ${c.name}. Show missing cards to plan ahead.`);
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
    update((s) => ({ ...s, ...drafts }), true);
    toast(problems.length ? "Saved. It can't duel yet." : 'Deck saved.');
  };
  const leave = () => (dirty ? setSheet('leave') : go(next));

  const here = card && (owned[card.id] ?? 0) < Math.max(1, deck[card.id] ?? 0) ? { offer: bestOffer(eco, save, card) } : null;
  const visit = () => {
    if (!here?.offer || !card) return;
    if (dirty) update((s) => ({ ...s, ...drafts }), true);
    go({ name: 'shop', shopId: here.offer.shopId, tab: here.offer.from === 'order' ? 'order' : 'singles', focus: card.id, next: { name: 'deck', next } });
  };
  const buyAll = () => {
    const r = buyPlan(eco, save, plan);
    update(() => ({ ...r.save, ...drafts }), true);
    setSheet(null);
    toast([r.bought && `${r.bought} bought`, r.ordered && `${r.ordered} on order, due after your next win`].filter(Boolean).join(', ') + '.' + (r.problem ? ` ${r.problem}` : ''));
  };
  const build = (a: string, b: string) => {
    const r = eco.buildDeckFromOwned(save, a, b);
    if (!r.ok) return toast(r.reason, 'review');
    setDeck(r.deck);
    setSheet(null);
    patch({ show: 'deck' });
    toast('Built from your cards. Save it to keep it.');
  };
  const swap = (i: number) => { setDrafts((d) => ({ ...d, activeDeck: i })); setSheet(null); patch({}); };
  const startRename = () => { setDraftName(deckName); setSheet('named'); };
  const finishRename = () => { setDrafts((d) => renameActive(d, draftName)); setSheet(null); };
  const duplicate = () => { setDrafts((d) => copyActive(d, MAX_DECKS)); setSheet(null); patch({ show: 'owned' }); };

  useKeys((k) => {
    const items = [...(rows.current?.querySelectorAll<HTMLButtonElement>('.name') ?? [])];
    const i = items.findIndex((el) => el.dataset.id === card?.id);
    if (k === 'up' || k === 'down') {
      const el = items[Math.min(items.length - 1, Math.max(0, i + (k === 'down' ? 1 : -1)))];
      if (el) { setPicked(el.dataset.id!); el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
    } else if (k === 'left' || k === 'right') { if (card) change(card.id, k === 'right' ? 1 : -1); }
    else if (k === 'a') { if (card) setDetail(true); } else setSheet('menu');
  }, !detail && !sheet);

  const shelf = plan.offers.filter((o) => o.from !== 'order').length;
  const lacking = plan.total - save.money;
  const nothing = !plan.offers.length && !plan.unseen.length;
  const close = () => setSheet(null);
  return (
    <div className="desk deck">
      <div className="row gap" style={{ position: 'absolute', left: 4, top: 4 }}>
        <label className="search">
          <Text font="tiny" clip={62} color={q.text ? undefined : '#7b7461'}>{q.text || 'Search'}</Text>
          <input value={q.text} onChange={(e) => patch({ text: e.target.value })} aria-label="Search cards" maxLength={30} spellCheck={false} />
        </label>
        <Button font="tiny" onClick={() => setSheet('type')} label={`Type filter: ${types.types.find((t) => t.id === q.type)?.name ?? 'all'}`}>
          {q.type ? <span className="row gap"><TypeGlyph type={q.type} /><Text font="tiny">{types.types.find((t) => t.id === q.type)!.name}</Text></span> : <Text font="tiny">All types</Text>}
        </Button>
        <Button font="tiny" onClick={() => patch({ sort: SORTS[(SORTS.indexOf(q.sort) + 1) % SORTS.length] })} label={`Sort by ${q.sort}`}>{`Sort ${q.sort === 'number' ? 'no.' : q.sort}`}</Button>
        <Button font="tiny" selected={q.show !== 'owned'} onClick={() => patch({ show: SHOWS[(SHOWS.indexOf(q.show) + 1) % SHOWS.length] })} label={`Showing ${SHOW_LABEL[q.show]}. Press to change`}>{SHOW_LABEL[q.show]}</Button>
      </div>
      <div className="row" style={{ position: 'absolute', left: 4, top: 20, gap: 1 }}>
        {KINDS.map((k) => <Button key={k.label} font="tiny" selected={q.kind === k.id} onClick={() => patch({ kind: k.id })}>{k.label}</Button>)}
      </div>
      <div ref={rows} className="rows scroll">
        {list.map((c) => <Row key={c.id} card={c} n={deck[c.id] ?? 0} owned={owned[c.id] ?? 0} on={c.id === card?.id} onPick={pick} onChange={bump} />)}
        {!list.length && <div style={{ padding: 8 }}><Text width={130}>{q.show === 'missing' ? 'Nothing is missing here.' : 'No cards match. Clear the search or filters.'}</Text></div>}
      </div>
      <div style={{ position: 'absolute', left: 165, top: 20 }}>
        {card && <button type="button" onClick={() => setDetail(true)} aria-label={`View ${card.name}`}><BigCard card={card} w={70} h={98} /></button>}
        {here && (here.offer
          ? <div className="row" style={{ marginTop: 5, width: 70, justifyContent: 'space-between' }}><Coins n={here.offer.price} /><Button font="tiny" tone="main" onClick={visit} label={`Buy ${card!.name}`}>{here.offer.from === 'order' ? 'Order' : 'Buy'}</Button></div>
          : <Text font="tiny" width={70} style={{ marginTop: 5 }}>Not seen yet, so no shop can get it.</Text>)}
      </div>
      <div className="deckfoot">
        <Text color={problems.length ? '#a32b1c' : '#3f5f3a'}>{`${ids.length}/${game.rules.deckSize}`}</Text>
        <Text font="tiny" clip={87} color={problems.length ? '#a32b1c' : '#5b6b62'}>{off ? `${Math.abs(off)} ${off > 0 ? 'too many' : 'more to add'}` : problems[0] ?? `${deckName}${dirty ? ', not saved' : ' is ready'}`}</Text>
        <span className="row gap" style={{ marginLeft: 'auto' }}><Button onClick={() => setSheet('menu')}>Menu</Button><Button tone="main" onClick={store} disabled={!dirty}>Save</Button><Button onClick={leave}>Back</Button></span>
      </div>
      {detail && card && <CardDetail card={card} onClose={() => setDetail(false)} />}
      {sheet === 'type' && (
        <Grid title="Show type" onClose={close} prefer='[aria-pressed="true"]'>
          <div className="typegrid">{[{ id: null, name: 'All types' }, ...types.types].map((t) => <TypeButton key={t.id ?? 'all'} t={t} on={q.type === t.id} onClick={() => { patch({ type: t.id }); close(); }} />)}</div>
        </Grid>
      )}
      {sheet === 'build' && <BuildSheet onBuild={build} onClose={close} />}
      {sheet === 'menu' && (
        <Over title={deckName}><Menu onBack={close} items={[
          { label: 'Keep editing', run: close },
          { label: 'Change deck', run: () => setSheet('decks') },
          { label: 'Auto-build', run: () => setSheet('build') },
          { label: 'Buy all missing', run: () => setSheet('buy'), disabled: nothing },
          { label: 'Save', run: () => { close(); store(); }, disabled: !dirty },
          { label: 'Leave', run: () => { close(); leave(); } },
        ]} /></Over>
      )}
      {sheet === 'decks' && (
        <Over title="Which deck?"><Menu onBack={() => setSheet('menu')} items={[
          ...drafts.decks.map((d, i) => ({ label: `${d.name}${i === drafts.activeDeck ? ' (this one)' : ` (${expand(d.cards).length})`}`, run: () => swap(i) })),
          { label: 'Rename this deck', run: startRename },
          { label: 'Copy this deck', run: duplicate, disabled: drafts.decks.length >= MAX_DECKS },
          ...(drafts.decks.length < MAX_DECKS ? [{ label: 'New deck', run: () => { setDrafts((d) => ({ decks: [...d.decks, { name: `Deck ${d.decks.length + 1}`, cards: {} }], activeDeck: d.decks.length })); close(); patch({ show: 'owned' }); } }] : []),
          { label: 'Back', run: () => setSheet('menu') },
        ]} /></Over>
      )}
      {sheet === 'named' && (
        <Over title="Name this deck">
          <input value={draftName} maxLength={NAME_MAX} onChange={(e) => setDraftName(e.target.value)} aria-label="Deck name" autoFocus style={{ width: '100%', boxSizing: 'border-box', marginBottom: 6 }} />
          <Menu onBack={() => setSheet('decks')} items={[
            { label: 'Use this name', run: finishRename },
            { label: 'Back', run: () => setSheet('decks') },
          ]} />
        </Over>
      )}
      {sheet === 'buy' && (
        <Over title="Buy all missing">
          <div className="col" style={{ gap: 5, marginBottom: 6 }}>
            {shelf > 0 && <Text>{`${shelf} in shops now`}</Text>}
            {plan.offers.length > shelf && <Text>{`${plan.offers.length - shelf} on order`}</Text>}
            {plan.unseen.length > 0 && <Text width={134} color="#a32b1c">{`${plan.unseen.length} not seen yet: ${plan.unseen.slice(0, 2).map((id) => ctx.cards[id].name).join(', ')}${plan.unseen.length > 2 ? '...' : ''}`}</Text>}
            <span className="row gap"><Text>Total</Text><Coins n={plan.total} font="body" /></span>
            <span className="row gap"><Text font="tiny" color="#5b6b62">You have</Text><Coins n={save.money} color="#5b6b62" /></span>
          </div>
          <Menu onBack={close} items={[
            { label: lacking > 0 ? `Need ${lacking} more coins` : 'Buy them', run: buyAll, disabled: lacking > 0 || !plan.offers.length },
            { label: 'Not now', run: close },
          ]} />
        </Over>
      )}
      {sheet === 'leave' && (
        <Over title="Your decks have unsaved changes."><Menu onBack={close} items={[
          { label: 'Save and leave', run: () => { update((s) => ({ ...s, ...drafts }), true); go(next); } },
          { label: 'Keep editing', run: close }, { label: 'Leave without saving', run: () => go(next) },
        ]} /></Over>
      )}
    </div>
  );
}

const Over = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="overlay" role="dialog" aria-label={title}><Panel style={{ position: 'absolute', left: 45, top: 24, width: 150 }}><Text width={134} style={{ marginBottom: 6 }}>{title}</Text>{children}</Panel></div>
);
