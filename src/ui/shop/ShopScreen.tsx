import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Card } from '../../content/schema.ts';
import type { HitRarity } from '../../economy/index.ts';
import { useApp, type Screen, type ShopTab } from '../app-context.tsx';
import { sfx } from '../sfx.ts';
import { art, cards, ctx, eco, sets, shops } from '../content.ts';
import { focusFirst, moveFocus } from '../duel/nav.ts';
import { clip } from '../font.ts';
import { useKeys } from '../input.ts';
import { Button, CardDetail, MiniCard, PAPER, Text } from '../kit.tsx';
import type { Save } from '../save.ts';
import { Coin, Kind, Money, Price, RarityMark, rarityColor } from './parts.tsx';
import './shop.css';

const TABS: { id: ShopTab; label: string }[] = [{ id: 'packs', label: 'Packs' }, { id: 'singles', label: 'Singles' }, { id: 'sell', label: 'Sell' }, { id: 'order', label: 'Orders' }];
const MANY = 10;
const MUTED = '#6d6b5d', RED = '#a32b1c';
const setOrder = new Map(sets.map((s, i) => [s.id, i]));
const bySet = (a: Card, b: Card) => (setOrder.get(a.setId) ?? 0) - (setOrder.get(b.setId) ?? 0) || a.number.localeCompare(b.number, undefined, { numeric: true });
const shipments = (n: number) => (n <= 1 ? 'After your next win' : `After ${n} more wins`);

type Trade<T> = { ok: false; reason: string } | ({ ok: true; state: object } & T);

export function ShopScreen({ shopId, tab: first = 'packs', focus, next }: { shopId: string; tab?: ShopTab; focus?: string; next: Screen }) {
  const { save, update, go, toast } = useApp();
  const shop = shops.find((s) => s.id === shopId)!;
  const [tab, setTab] = useState<ShopTab>(first);
  const [detail, setDetail] = useState<string | null>(null);
  const [selling, setSelling] = useState(false);
  const [line, setLine] = useState(() => (save.shipmentIndex + save.packsOpened) % shop.barks.length);
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef(true);
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => { update((s) => ({ ...s, ...eco.visit(s, shopId) }), true); }, [shopId]);
  useEffect(() => { focusFirst(root.current, '[role="tab"][aria-selected="true"]'); }, []);
  // Entering the shop can be what reveals the card, so look again once the shelf counts as seen.
  const sought = useRef(focus);
  useEffect(() => {
    const row = sought.current && root.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(sought.current)}"]`);
    if (!row) return;
    sought.current = undefined;
    row.scrollIntoView({ block: 'center' });
    row.focus({ preventScroll: true });
  }, [save.discovered]);
  // A row can vanish under the focus when its last copy is sold.
  useEffect(() => { if (typed.current && !detail && !selling && !root.current?.contains(document.activeElement)) focusFirst(root.current, '.shopbody [data-id]'); });

  /** Runs a purchase or sale on the newest save. Tells you why if it is refused. */
  const trade = useCallback(<T,>(run: (s: Save) => Trade<T>): ({ ok: true } & T) | null => {
    let out = null as Trade<T> | null;
    update((s) => { out = run(s); return out.ok ? { ...s, ...out.state } : s; }, true);
    const done = out as Trade<T> | null;
    if (!done?.ok) { if (done) toast(done.reason); return null; }
    sfx('coins');
    setLine((n) => (n + 1) % shop.barks.length);
    return done;
  }, [update, toast, shop]);

  const view = useCallback((id: string) => { back.current = document.activeElement as HTMLElement; back.current?.blur?.(); setDetail(id); }, []);
  const close = () => { setDetail(null); setSelling(false); if (typed.current) back.current?.focus?.({ preventScroll: true }); };
  const leave = () => go(next);
  useKeys((k) => {
    typed.current = true;
    if (k === 'b') leave();
    else if (k === 'a') (root.current?.contains(document.activeElement) ? document.activeElement as HTMLElement : null)?.click();
    else {
      // Across a list, right means its action button and left means back to the row.
      const now = document.activeElement;
      const jump = k === 'right' && now?.matches('.shopline') ? '.side-panel .btn:not(:disabled)' : k === 'left' && now?.closest('.side-panel') ? '.shopline.on' : null;
      const to = jump && root.current?.querySelector<HTMLElement>(jump);
      if (to) to.focus({ preventScroll: true }); else moveFocus(root.current, k);
    }
  }, !detail && !selling);

  const buy = (id: string) => {
    const r = trade((s) => eco.buySingle(s, shopId, id));
    if (r) toast(`${ctx.cards[id].name} is yours.`);
  };
  const open = (packId: string, n: number) => {
    const r = trade((s) => eco.buyPacks(s, packId, n));
    if (r) go({ name: 'pack', packs: r.packs.map((p) => ({ packId, ...p })), shopId, next: { name: 'shop', shopId, tab: 'packs', next } });
  };
  const shelf = save.market[shopId]?.stock ?? [];
  const onShelf = detail ? shelf.find((x) => x.cardId === detail) : undefined;

  return (
    <div className="shop" onPointerDown={() => { typed.current = false; }}>
      <div ref={root}>
        <div className="shophead">
          <img src={art(shop.keeper.art)} width={34} height={34} alt={shop.keeper.name} />
          <div className="shopname">
            <Text color={PAPER} clip={126}>{shop.name}</Text>
            <span className="row" style={{ gap: 6 }}>
              {save.streak > 0 && <Text font="tiny" color="#e3b23c">{`Streak ${save.streak}`}</Text>}
              <Money amount={save.money} color={PAPER} />
            </span>
          </div>
          <Bark key={line} text={shop.barks[line]} />
        </div>
        <div className="shoptabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              <Text color={tab === t.id ? undefined : PAPER}>{t.label}</Text>
            </button>
          ))}
          <button type="button" className="exit" onClick={leave}><Text font="tiny" color={PAPER}>Leave</Text></button>
        </div>
        <div className="shopbody" key={tab}>
          {tab === 'packs' && <Packs save={save} ids={shop.packs} onOpen={open} />}
          {tab === 'singles' && <Singles save={save} shopId={shopId} onView={view} onEnergy={(id) => { if (trade((s) => eco.buyEnergy(s, shopId, id))) toast(`${eco.data.energyBundle.count} ${ctx.cards[id].name} added.`); }} />}
          {tab === 'sell' && <Sell save={save} shopId={shopId} onView={view} onAll={() => { back.current = document.activeElement as HTMLElement; setSelling(true); }}
            onSell={(id) => { trade((s) => eco.sellDupes(s, shopId, [id])); }} />}
          {tab === 'order' && <Orders save={save} shopId={shopId} focus={first === 'order' ? focus : undefined} onView={view}
            onOrder={(id) => { const r = trade((s) => eco.placeOrder(s, shopId, id)); if (r) toast(`Ordered. It arrives ${shipments(r.dueShipment - save.shipmentIndex).toLowerCase()}.`); }} />}
        </div>
      </div>
      {detail && (
        <CardDetail card={ctx.cards[detail]} onClose={close}>
          {tab === 'singles' && onShelf && !onShelf.sold && (
            <BuyButton price={eco.buyPrice(detail, shopId)} money={save.money} onBuy={() => { buy(detail); close(); }} />
          )}
        </CardDetail>
      )}
      {selling && <SellAll save={save} shopId={shopId} onClose={close} onSell={() => {
        const r = trade((s) => eco.sellDupes(s, shopId, eco.allDupes(s)));
        if (r) toast(`Sold ${r.lines.reduce((n, l) => n + l.sold, 0)} cards for ${r.coins} coins.`);
        close();
      }} />}
    </div>
  );
}

/** Focuses itself so A buys. The close-up's own handler only closes, so the key is taken here first. */
function BuyButton({ price, money, onBuy }: { price: number; money: number; onBuy(): void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { ref.current?.querySelector('button')?.focus({ preventScroll: true }); }, []);
  return (
    <span ref={ref} onClick={(e) => e.stopPropagation()}>
      <Button font="tiny" tone={money >= price ? 'main' : undefined} onClick={onBuy} label={`Buy for ${price} coins`}><span className="row gap"><Text font="tiny">Buy</Text><Price amount={price} color={money < price ? RED : undefined} /></span></Button>
    </span>
  );
}

function Bark({ text }: { text: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(text.length); return; }
    const began = performance.now();
    const t = setInterval(() => {
      const n = Math.floor((performance.now() - began) / 22);
      setShown(n);
      if (n >= text.length) clearInterval(t);
    }, 22);
    return () => clearInterval(t);
  }, [text]);
  return <div className="bark" onClick={() => setShown(text.length)}><Text font="tiny" width={186} shown={Math.min(shown, text.length)}>{text}</Text></div>;
}

const HITS: HitRarity[] = ['rare', 'holo', 'ultra', 'secret'];
/** Drawn from the pack's own two colours. */
function Wrapper({ color, dark, name }: { color: string; dark: string; name: string }) {
  return (
    <span className="packart" style={{ '--c': color, '--d': dark } as CSSProperties}>
      <i /><b /><em /><span><Text font="tiny" align="center" width={34}>{name}</Text></span>
    </span>
  );
}
function Packs({ save, ids, onOpen }: { save: Save; ids: string[]; onOpen(id: string, n: number): void }) {
  const [at, setAt] = useState(ids[0]);
  const pack = eco.data.packs.find((p) => p.id === at)!;
  const pity = save.pity[at] ?? 0;
  const due = eco.pityDue(at, pity);
  const odds = eco.liveOdds(at, pity);
  const left = pack.pityEvery - pity - 1;
  const pct = (n: number) => { const v = n * 100; return `${v >= 10 || Number.isInteger(v) ? Math.round(v) : v.toFixed(1)}%`; };
  return (
    <div className="packs">
      <div className="packrow scroll">
        {ids.map((id) => {
          const p = eco.data.packs.find((x) => x.id === id)!;
          return (
            <button key={id} type="button" className={`packpick ${id === at ? 'on' : ''}`} data-id={id} aria-pressed={id === at} aria-label={`${p.name}, ${p.price} coins`}
              onClick={() => (id === at ? onOpen(id, 1) : setAt(id))} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setAt(id); }}>
              <Wrapper color={p.color} dark={p.dark} name={p.name} />
              <Price amount={p.price} color={save.money < p.price ? RED : undefined} />
            </button>
          );
        })}
      </div>
      <div className="packinfo">
        <Text clip={118}>{pack.name}</Text>
        <Text font="tiny" color={MUTED}>{`${pack.slots.reduce((n, s) => n + s.n, 0)} cards. Last one is:`}</Text>
        <div className="odds">
          {HITS.map((r) => (
            <div key={r} className="row" style={{ gap: 3, opacity: odds[r] ? 1 : 0.35 }}>
              <RarityMark rarity={r} /><span style={{ width: 25 }}><Text font="tiny">{r}</Text></span>
              <span className="oddbar"><i style={{ width: `${odds[r] * 100}%`, background: rarityColor(r) }} /></span>
              <span style={{ width: 21, display: 'flex', justifyContent: 'flex-end' }}><Text font="tiny">{pct(odds[r])}</Text></span>
            </div>
          ))}
        </div>
        <div className={`pity ${due ? 'due' : ''}`}>
          <Text font="tiny" color={due ? PAPER : MUTED}>{due ? 'Ultra or better guaranteed!' : `Ultra guaranteed within ${left + 1}`}</Text>
          <span className="pitybar" role="progressbar" aria-valuenow={pity} aria-valuemax={pack.pityEvery - 1} aria-label="Progress to a guaranteed ultra">
            {Array.from({ length: pack.pityEvery }, (_, i) => <i key={i} className={i < pity ? 'full' : i === pack.pityEvery - 1 ? 'goal' : ''} />)}
          </span>
        </div>
        <span className="row gap" style={{ marginTop: 'auto' }}>
          <Button tone="main" disabled={save.money < pack.price} onClick={() => onOpen(at, 1)} style={{ flex: 1 }} label={`Open one for ${pack.price} coins`}>
            <span className="row gap"><Text>Open</Text><Coin /><Text>{String(pack.price)}</Text></span>
          </Button>
          {save.money >= pack.price * MANY && (
            <Button onClick={() => onOpen(at, MANY)} label={`Open ${MANY} for ${pack.price * MANY} coins`}><span className="row gap"><Text>{`x${MANY}`}</Text><Coin /><Text>{String(pack.price * MANY)}</Text></span></Button>
          )}
        </span>
      </div>
    </div>
  );
}

function Singles({ save, shopId, onView, onEnergy }: { save: Save; shopId: string; onView(id: string): void; onEnergy(id: string): void }) {
  const shop = shops.find((s) => s.id === shopId)!;
  const bundle = eco.data.energyBundle;
  return (
    <div className="singles">
      <div className="shelf">
        {(save.market[shopId]?.stock ?? []).map(({ cardId: id, sold }) => {
          const card = ctx.cards[id];
          const price = eco.buyPrice(id, shopId);
          const special = card.types.some((t) => shop.specialtyTypes.includes(t));
          return (
            <button key={id} type="button" data-id={id} className={`single ${sold ? 'sold' : ''} ${special ? 'special' : ''}`} onClick={() => onView(id)}
              aria-label={`${card.name}, ${card.rarity}, ${sold ? 'sold' : `${price} coins`}, ${eco.owned(save, id)} owned${special ? ', house specialty' : ''}`}>
              <MiniCard card={card} w={22} h={31} dim={sold} />
              <span className="col" style={{ gap: 3, alignItems: 'flex-start' }}>
                <span className="row" style={{ gap: 2 }}><Kind card={card} /><RarityMark rarity={card.rarity} /></span>
                {sold ? <Text font="tiny" color={RED}>Sold</Text> : <Price amount={price} color={save.money < price ? RED : undefined} />}
                <Text font="tiny" color={MUTED}>{`Own ${eco.owned(save, id)}`}</Text>
              </span>
            </button>
          );
        })}
      </div>
      <div className="bundles">
        {eco.energyFor(shopId).map((c) => (
          <Button key={c.id} onClick={() => onEnergy(c.id)} style={{ flex: 1 }} label={`${bundle.count} ${c.name} for ${bundle.price} coins`}>
            <span className="row gap"><Kind card={c} /><Text font="tiny" clip={62}>{`${bundle.count} ${c.name}`}</Text><Price amount={bundle.price} color={save.money < bundle.price ? RED : undefined} /></span>
          </Button>
        ))}
      </div>
    </div>
  );
}

interface LineProps { card: Card; note: string; price: number; on: boolean; hot?: boolean; poor?: boolean; onPick(id: string, again: boolean): void }
const Line = memo(function Line({ card, note, price, on, hot, poor, onPick }: LineProps) {
  return (
    <button type="button" data-id={card.id} className={`shopline ${on ? 'on' : ''} ${hot ? 'hot' : ''}`} onClick={() => onPick(card.id, true)}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onPick(card.id, false); }} aria-label={`${card.name}, ${note}, ${price} coins${hot ? ', wanted here' : ''}`}>
      <Kind card={card} /><RarityMark rarity={card.rarity} />
      <Text clip={74}>{card.name}</Text>
      <span className="row" style={{ marginLeft: 'auto', gap: 4 }}><Text font="tiny" color={MUTED}>{note}</Text><span className="pricecol"><Price amount={price} color={poor ? RED : undefined} /></span></span>
    </button>
  );
});
/** Picking a row selects it; pressing the selected row again does `act`. */
function usePick(first: string | undefined, act: (id: string) => void) {
  const [at, setAt] = useState(first);
  const now = useRef({ at, act });
  now.current = { at, act };
  const onPick = useCallback((id: string, again: boolean) => { if (again && now.current.at === id) now.current.act(id); else setAt(id); }, []);
  return [at, onPick] as const;
}
const Side = ({ card, onView, children }: { card: Card; onView(id: string): void; children: React.ReactNode }) => (
  <div className="side-panel">
    <span className="row" style={{ gap: 4, alignItems: 'flex-start' }}>
      <MiniCard card={card} w={22} h={31} onClick={() => onView(card.id)} label={`View ${card.name}`} />
      <span className="col" style={{ gap: 4 }}><Text font="tiny" width={45}>{card.name.split(' ').map((w) => clip(w, 45, 'tiny')).join(' ')}</Text><span className="row" style={{ gap: 2 }}><Kind card={card} /><RarityMark rarity={card.rarity} /></span></span>
    </span>
    {children}
  </div>
);

function Sell({ save, shopId, onView, onSell, onAll }: { save: Save; shopId: string; onView(id: string): void; onSell(id: string): void; onAll(): void }) {
  const wants = eco.wants(save, shopId);
  const spare = (id: string) => eco.owned(save, id) - eco.deckReserve(save, id);
  const list = useMemo(() => cards.filter((c) => c.rarity !== null && spare(c.id) > 0)
    .sort((a, b) => Number(wants.includes(b.id)) - Number(wants.includes(a.id)) || eco.value(b.id) - eco.value(a.id) || bySet(a, b)), [save.collection, save.decks, wants]);
  const [at, onPick] = usePick(list[0]?.id, onSell);
  const card = list.find((c) => c.id === at) ?? list[0];
  const dupes = eco.allDupes(save).length;
  const kept = card ? eco.deckReserve(save, card.id) : 0;
  return (
    <div className="ledger">
      <div className="wanted">
        <Text font="tiny" color="#7a5a12">Wanted</Text>
        {wants.map((id) => {
          const own = eco.owned(save, id), free = Math.max(0, spare(id));
          return (
            <button key={id} type="button" className={free ? 'has' : ''} onClick={() => (free ? onPick(id, false) : onView(id))}
              aria-label={`${ctx.cards[id].name} wanted. ${own ? free ? `${free} to spare` : 'All your copies are in decks' : 'You own none'}`}>
              <Kind card={ctx.cards[id]} /><Text font="tiny" clip={50}>{ctx.cards[id].name}</Text>
            </button>
          );
        })}
      </div>
      <div className="lines scroll">
        {list.map((c) => <Line key={c.id} card={c} on={c === card} note={`x${spare(c.id)}`} price={eco.sellValue(save, c.id, shopId)} hot={wants.includes(c.id)} onPick={onPick} />)}
        {!list.length && <div style={{ padding: 8 }}><Text width={130}>Nothing to spare. Every copy you own is in a deck.</Text></div>}
      </div>
      {card ? (
        <Side card={card} onView={onView}>
          <Text font="tiny" width={70} color={kept ? RED : MUTED}>{kept ? `Own ${eco.owned(save, card.id)}. ${kept} stay${kept === 1 ? 's' : ''} for your decks.` : `Own ${eco.owned(save, card.id)}. None in a deck.`}</Text>
          <span className="col" style={{ gap: 3, marginTop: 'auto' }}>
            <Button tone="main" onClick={() => onSell(card.id)} label={`Sell one ${card.name}`}><span className="row gap"><Text>Sell 1</Text><Coin /><Text>{String(eco.sellValue(save, card.id, shopId))}</Text></span></Button>
            <Button font="tiny" disabled={!dupes} onClick={onAll}>{dupes ? `Sell all dupes` : 'No dupes'}</Button>
          </span>
        </Side>
      ) : <div className="side-panel" />}
    </div>
  );
}

function SellAll({ save, shopId, onSell, onClose }: { save: Save; shopId: string; onSell(): void; onClose(): void }) {
  const quote = useMemo(() => eco.sellDupes(save, shopId, eco.allDupes(save)), []);
  const count = quote.lines.reduce((n, l) => n + l.sold, 0);
  const wanted = quote.lines.filter((l) => l.wanted && l.sold);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('.btn')?.focus({ preventScroll: true }); }, []);
  useKeys((k) => {
    if (k === 'b') onClose();
    else if (k === 'a') (document.activeElement as HTMLElement | null)?.click?.();
    else moveFocus(ref.current, k);
  });
  return (
    <div className="overlay" role="dialog" aria-label="Sell all dupes" onClick={onClose}>
      <div ref={ref} className="panel" style={{ position: 'absolute', left: 38, top: 18, width: 164, height: 124 }} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}><Text>{`Sell ${count} card${count === 1 ? '' : 's'}?`}</Text><span className="row" style={{ gap: 2 }}><Coin /><Text>{`+${quote.coins}`}</Text></span></div>
        <div className="quote scroll">
          {quote.lines.filter((l) => l.sold).sort((a, b) => b.total - a.total).map((l) => (
            <div key={l.cardId} className={`row ${l.wanted ? 'hot' : ''}`}><Text font="tiny" clip={82}>{ctx.cards[l.cardId].name}</Text><span className="row" style={{ marginLeft: 'auto', gap: 5 }}><Text font="tiny" color={MUTED}>{`x${l.sold}`}</Text><span className="pricecol"><Price amount={l.total} /></span></span></div>
          ))}
        </div>
        <Text font="tiny" width={150} color={MUTED}>{`Keeps ${eco.data.keepCopies} of each and every card your decks use.${wanted.length ? ' Gold rows are wanted here.' : ''}`}</Text>
        <span className="row gap" style={{ position: 'absolute', right: 7, bottom: 7 }}><Button onClick={onClose}>Keep them</Button><Button tone="main" onClick={onSell}>Sell</Button></span>
      </div>
    </div>
  );
}

function Orders({ save, shopId, focus, onView, onOrder }: { save: Save; shopId: string; focus?: string; onView(id: string): void; onOrder(id: string): void }) {
  const [text, setText] = useState('');
  const all = useMemo(() => eco.orderable(save).sort(bySet), [save.discovered]);
  const list = useMemo(() => { const w = text.toLowerCase().split(/\s+/).filter(Boolean); return all.filter((c) => w.every((x) => `${c.name} ${c.rarity}`.toLowerCase().includes(x))); }, [all, text]);
  const [at, onPick] = usePick(focus ?? list[0]?.id, onView);
  const card = list.find((c) => c.id === at) ?? list[0];
  const price = card ? eco.orderPrice(card.id, shopId) : 0;
  return (
    <div className="ledger">
      <div className="wanted">
        <label className="search" style={{ width: 82, height: 11, padding: 3 }}>
          <Text font="tiny" clip={74} color={text ? undefined : '#7b7461'}>{text || 'Search'}</Text>
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Search cards you have seen" maxLength={24} spellCheck={false} />
        </label>
        <Text font="tiny" color="#7a5a12">{`${list.length} seen`}</Text>
      </div>
      <div className="lines scroll">
        {list.map((c) => { const p = eco.orderPrice(c.id, shopId); return <Line key={c.id} card={c} on={c === card} note={`Own ${eco.owned(save, c.id)}`} price={p} poor={save.money < p} onPick={onPick} />; })}
        {!list.length && <div style={{ padding: 8 }}><Text width={130}>No card you have seen matches that.</Text></div>}
      </div>
      {card ? (
        <Side card={card} onView={onView}>
          <Button tone="main" disabled={save.money < price} onClick={() => onOrder(card.id)} label={`Order ${card.name} for ${price} coins`}><span className="row gap"><Text>Order</Text><Coin /><Text>{String(price)}</Text></span></Button>
          <div className="pending scroll">
            {save.orders.length ? <Text font="tiny" color="#7a5a12">On the way</Text> : <Text font="tiny" width={68} color={MUTED}>{`It is yours ${shipments(eco.data.orderDelay).toLowerCase()}.`}</Text>}
            {save.orders.map((o, i) => (
              <div key={i} className="row" style={{ justifyContent: 'space-between' }}><Text font="tiny" clip={42}>{ctx.cards[o.cardId]?.name ?? '?'}</Text><Text font="tiny" color={MUTED}>{o.dueShipment - save.shipmentIndex <= 1 ? '1 win' : `${o.dueShipment - save.shipmentIndex} wins`}</Text></div>
            ))}
          </div>
        </Side>
      ) : <div className="side-panel" />}
    </div>
  );
}
