import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useApp, type OpenedPack, type Screen } from './app-context.tsx';
import { Coins } from './Coins.tsx';
import { art, ctx, eco } from './content.ts';
import { packSound, sfx } from './sfx.ts';
import { focusFirst, moveFocus } from './duel/nav.ts';
import { held, useKeys } from './input.ts';
import { BigCard, Button, CardBack, CardDetail, INK, MiniCard, PAPER, Text } from './kit.tsx';
import './pack.css';

const W = 44, H = 61, HOLD_MS = 400;
/** Longer for better cards: the hit has to be read, not just seen. */
const CHARGE_MS = 620, TURN_MS = 900, REST_MS = 500;
const TINT: Record<string, string> = { common: '#a9bccb', uncommon: '#8fd0c4', rare: '#e3b23c', holo: '#8fdcf2', ultra: '#f09ac4', secret: '#fff0b0' };
const tint = (rarity: string | null) => TINT[rarity ?? ''] ?? '#a9bccb';
const STARS: [number, number, number][] = [[14, 20, 0], [74, 34, 260], [30, 88, 520], [82, 104, 130], [52, 14, 390], [10, 62, 650], [62, 68, 780]];

/** Foil and sparkles over a card. Rares have neither. */
function Foil({ hit, w }: { hit: OpenedPack['hit']; w: number }) {
  if (hit === 'rare') return null;
  const stars = STARS.slice(0, w < 60 ? 2 : hit === 'holo' ? 3 : hit === 'ultra' ? 5 : 7);
  return (
    <span className={`foil ${hit}`} aria-hidden>
      <i />{stars.map(([x, y, d], i) => <b key={i} style={{ left: `${x}%`, top: `${y * 100 / 131}%`, animationDelay: `${d}ms` }} />)}
    </span>
  );
}

export function PackScreen({ packs, shopId, next }: { packs: OpenedPack[]; shopId: string; next: Screen }) {
  const { go } = useApp();
  const [at, setAt] = useState(0);
  const [summary, setSummary] = useState(false);
  const many = packs.length > 1;
  const onward = () => { if (at + 1 < packs.length) setAt(at + 1); else if (many) setSummary(true); else go(next); };
  if (summary) return <Summary packs={packs} onDone={() => go(next)} />;
  return <OnePack key={at} pack={packs[at]} shopId={shopId} count={many ? `${at + 1}/${packs.length}` : null} last={at + 1 === packs.length} onNext={onward} onSkipAll={many ? () => setSummary(true) : undefined} />;
}

type Spot = 'no' | 'charge' | 'turn' | 'rest' | 'ready';

function OnePack({ pack, shopId, count, last, onNext, onSkipAll }: { pack: OpenedPack; shopId: string; count: string | null; last: boolean; onNext(): void; onSkipAll?: () => void }) {
  const { save, update, toast } = useApp();
  const def = eco.data.packs.find((p) => p.id === pack.packId)!;
  const cards = pack.cards.map((c) => ctx.cards[c.id]);
  const hitAt = cards.length - 1;
  const [torn, setTorn] = useState(false);
  const [n, setN] = useState(0);
  const [spot, setSpot] = useState<Spot>('no');
  const [sold, setSold] = useState<Record<number, number>>({});
  const [detail, setDetail] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const done = n === cards.length;

  const step = () => {
    if (!torn) setTorn(true);
    else if (spot === 'ready') { setSpot('no'); setN(cards.length); }
    else if (spot !== 'no') return;
    else if (n < hitAt) setN(n + 1);
    else setSpot('charge');
  };
  const skip = () => { setTorn(true); setSpot('no'); setN(cards.length); };

  useEffect(() => {
    const after: Partial<Record<Spot, [Spot, number]>> = { charge: ['turn', CHARGE_MS], turn: ['rest', TURN_MS], rest: ['ready', REST_MS] };
    const cue = packSound(spot);
    if (cue) sfx(cue);
    const plan = after[spot];
    if (!plan) return;
    const t = setTimeout(() => setSpot(plan[0]), plan[1]);
    return () => clearTimeout(t);
  }, [spot]);

  // One gesture does both jobs: a tap moves on, a hold skips to the end.
  const act = useRef({ step, skip });
  act.current = { step, skip };
  const frame = useRef(0);
  const grip = useCallback((down: () => boolean) => {
    const from = performance.now();
    cancelAnimationFrame(frame.current);
    const tick = () => {
      const p = Math.min(1, (performance.now() - from) / HOLD_MS);
      if (fill.current) fill.current.style.transform = `scaleX(${p < 0.2 ? 0 : p})`;
      if (p < 1 && down()) { frame.current = requestAnimationFrame(tick); return; }
      if (fill.current) fill.current.style.transform = 'scaleX(0)';
      if (p < 1) act.current.step(); else act.current.skip();
    };
    frame.current = requestAnimationFrame(tick);
  }, []);
  const pointer = useRef(false);
  useEffect(() => {
    const up = () => { pointer.current = false; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(frame.current); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, []);

  useKeys((k) => {
    if (!done) { if (k === 'a') grip(() => held.has('a')); return; }
    if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); else onNext(); }
    else if (k !== 'b') moveFocus(root.current, k);
  }, !detail);
  useEffect(() => { if (torn) sfx('pack-tear'); }, [torn]);
  useEffect(() => { if (n > 0 && n < cards.length) sfx('card-flip'); }, [n]);
  useEffect(() => { if (done && !detail) focusFirst(root.current, '.onward'); }, [done]);

  const sell = (i: number) => {
    const id = pack.cards[i].id;
    const r = eco.sellDupes(save, shopId, [id]);
    if (!r.coins) return toast('Your deck needs that one.');
    update((s) => ({ ...s, ...eco.sellDupes(s, shopId, [id]).state }), true);
    setSold((v) => ({ ...v, [i]: r.coins }));
    // The button is gone, so give the keyboard somewhere to stand.
    setTimeout(() => { if (!root.current?.contains(document.activeElement)) focusFirst(root.current, '.onward'); });
  };

  const hitColor = tint(pack.hit);
  return (
    <div ref={root} className="pack" style={{ '--glow': hitColor, '--pc': def.color, '--pd': def.dark } as CSSProperties}
      onPointerDown={(e) => { if (done || (e.target as HTMLElement).closest('button')) return; pointer.current = true; grip(() => pointer.current); }}>
      <Text color={PAPER} style={{ position: 'absolute', left: 6, top: 5 }}>{done ? 'Added to your collection' : torn ? 'Turn them over' : def.name}</Text>
      <span className="row gap" style={{ position: 'absolute', right: 6, top: 4 }}>
        {count && <Text font="tiny" color="#e3b23c">{count}</Text>}
        {done && <Coins n={save.money} color={PAPER} />}
      </span>

      <div className={`wrapper ${torn ? 'torn' : ''}`} aria-hidden={torn}>
        <i /><b /><img className="wrap-art" src={art(`art:pack:${def.id}`)} alt="" />
        <div className="wrap-label"><Text color={INK} align="center" width={58}>{def.name}</Text><Text font="tiny" color={def.dark}>{`${cards.length} cards`}</Text></div>
      </div>

      {torn && cards.map((card, i) => {
        const up = i < n;
        const { isNew, id } = pack.cards[i];
        const isHit = i === hitAt;
        const dupe = up && !isNew && !sold[i] && eco.dupesOf(save, id) > 0;
        return (
          <div key={i} className="slotcol" style={{ left: 4 + i * 47, animationDelay: `${i * 70}ms` }}>
            <div className={`flip ${up ? 'up' : ''} ${isHit ? 'hit' : ''} ${isHit && spot !== 'no' ? 'away' : ''}`}>
              <span className="flipper">
                <span className="cardside back"><CardBack w={W} h={H} /></span>
                <span className="cardside front">
                  {up && <MiniCard card={card} w={W} h={H} label={done ? `${card.name}, look closer` : card.name} onClick={done ? () => setDetail(id) : undefined} />}
                  {isHit && up && <Foil hit={pack.hit} w={W} />}
                </span>
              </span>
            </div>
            {up && (
              <div className="under">
                <Text font="tiny" color={PAPER} width={46} align="center">{card.name}</Text>
                <Text font="tiny" color={tint(card.rarity)}>{card.rarity ?? ''}</Text>
              </div>
            )}
            {up && <div className="tag">
              {isNew ? <span className="newtag"><Text font="tiny" color={INK}>New</Text></span>
                : sold[i] ? <span className="soldtag"><Text font="tiny" color="#a9bccb">{`Sold +${sold[i]}`}</Text></span>
                  : dupe ? <button type="button" className="btn sellone" onClick={() => sell(i)} aria-label={`Sell this duplicate ${card.name} for ${eco.sellValue(save, id, shopId)} coins`}><Text font="tiny">{`Dupe +${eco.sellValue(save, id, shopId)}`}</Text></button>
                    : <Text font="tiny" color="#a9bccb">{`Have ${eco.owned(save, id)}`}</Text>}
            </div>}
          </div>
        );
      })}

      {spot !== 'no' && (
        <div className={`spot ${spot} ${pack.hit}`}>
          <div className="call left">
            {spot !== 'charge' && spot !== 'turn' && <>
              <Text color={hitColor} align="right">{pack.hit[0].toUpperCase() + pack.hit.slice(1)}</Text>
              {pack.cards[hitAt].isNew && <span className="newtag"><Text font="tiny" color={INK}>New</Text></span>}
            </>}
          </div>
          <div className="stagecard">
            <span className="flipper">
              <span className="cardside back"><CardBack w={94} h={131} /></span>
              <span className="cardside front"><BigCard card={cards[hitAt]} /><Foil hit={pack.hit} w={94} /></span>
            </span>
            <i className="halo" />
          </div>
          <div className="call right">{pack.forced && <Text color={PAPER} width={56}>Guaranteed hit</Text>}</div>
        </div>
      )}

      <div className="row gap packfoot">
        {onSkipAll && <Button font="tiny" onClick={onSkipAll}>Skip all</Button>}
        {done
          ? <span className="onwardwrap"><OnwardButton onClick={onNext}>{last && !count ? 'Continue' : last ? 'See results' : 'Next pack'}</OnwardButton></span>
          : <span className="holdpill"><i ref={fill as never} /><Text font="tiny" color={PAPER}>{torn ? 'Tap to flip. Hold to skip' : 'Tap to open. Hold to skip'}</Text></span>}
      </div>
      {detail && <CardDetail card={ctx.cards[detail]} onClose={() => setDetail(null)} />}
    </div>
  );
}

const OnwardButton = ({ children, onClick }: { children: string; onClick(): void }) =>
  <button type="button" className="btn main onward" onClick={onClick}><Text>{children}</Text></button>;

/** Every hit and every new card from a stack of packs. */
function Summary({ packs, onDone }: { packs: OpenedPack[]; onDone(): void }) {
  const [detail, setDetail] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const hits = packs.map((p) => ({ id: p.cards[p.cards.length - 1].id, hit: p.hit, isNew: p.cards[p.cards.length - 1].isNew }));
  const fresh = [...new Set(packs.flatMap((p) => p.cards.slice(0, -1).filter((c) => c.isNew).map((c) => c.id)))];
  useEffect(() => focusFirst(root.current, '.onward'), []);
  useKeys((k) => {
    if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); else onDone(); }
    else if (k !== 'b') moveFocus(root.current, k);
  }, !detail);
  return (
    <div ref={root} className="pack results">
      <Text color={PAPER} style={{ position: 'absolute', left: 6, top: 5 }}>{`${packs.length} packs opened`}</Text>
      <div className="scroll grid">
        <Text font="tiny" color="#e3b23c">{`Hits ${hits.length}`}</Text>
        <div className="cells">
          {hits.map((h, i) => (
            <div key={i} className="cell" style={{ '--glow': tint(h.hit) } as CSSProperties}>
              <MiniCard card={ctx.cards[h.id]} w={20} h={28} onClick={() => setDetail(h.id)} label={`${ctx.cards[h.id].name}, ${h.hit}`} /><Foil hit={h.hit} w={20} />
              {h.isNew && <i className="dotnew" />}
            </div>
          ))}
        </div>
        <Text font="tiny" color="#e3b23c">{fresh.length ? `Other new cards ${fresh.length}` : 'No other new cards'}</Text>
        <div className="cells">
          {fresh.map((id) => <div key={id} className="cell plain"><MiniCard card={ctx.cards[id]} w={20} h={28} onClick={() => setDetail(id)} /></div>)}
        </div>
      </div>
      <div className="row gap packfoot"><span className="row gap"><i className="dotnew key" /><Text font="tiny" color="#a9bccb">New hit</Text></span><OnwardButton onClick={onDone}>Continue</OnwardButton></div>
      {detail && <CardDetail card={ctx.cards[detail]} onClose={() => setDetail(null)} />}
    </div>
  );
}
