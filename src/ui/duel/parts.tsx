import { memo, useEffect, useRef, useState } from 'react';
import type { Card } from '../../content/schema.ts';
import { cardOf, find, maxHp, type Creature, type GameState, type LogEntry, type PlayerId, type PlayerState, type Status } from '../../engine/index.ts';
import { ctx } from '../content.ts';
import { useKeys } from '../input.ts';
import { Button, MiniCard, Panel, PAPER, Text, TypeGlyph } from '../kit.tsx';
import { boxOf, instOf, slotName, slotOf } from './layout.ts';
import { focusFirst, moveFocus } from './nav.ts';

const BADGE: Record<Status, [string, string]> = {
  poisoned: ['PSN', '#6d4a86'], burned: ['BRN', '#c2441f'], asleep: ['SLP', '#3f5f7a'], paralyzed: ['PAR', '#8a6a12'], confused: ['CNF', '#a23c6b'],
};

export function HpBar({ hp, max, w, h = 3 }: { hp: number; max: number; w: number; h?: number }) {
  const left = Math.max(0, hp / max);
  return (
    <div className="hp" style={{ width: w, height: h }}>
      <i style={{ width: `${left * 100}%`, background: left > 0.5 ? '#6f9150' : left > 0.25 ? '#e3b23c' : '#d8562f' }} />
    </div>
  );
}

export function BoardCard({ s, c, p, slot, onClick, selected, target, shake, lunge }: {
  s: GameState; c: Creature; p: PlayerId; slot: number; onClick(): void; selected: boolean; target: boolean; shake: boolean; lunge: boolean;
}) {
  const card = cardOf(ctx, c);
  const max = maxHp(ctx, s, c, p);
  const b = boxOf(p, slot);
  const label = `${p === 0 ? 'Your' : 'Rival'} ${slotName(slot).toLowerCase()}: ${card.name}, ${max - c.damage} of ${max} HP, ${c.energy.length} Energy`;
  return (
    <div className={`spot ${shake ? 'shake' : ''} ${lunge ? (p === 0 ? 'lunge-up' : 'lunge-down') : ''}`} style={{ left: b.x, top: b.y }}>
      <MiniCard card={card} w={b.w} h={b.h} onClick={onClick} selected={selected} target={target} label={label}>
        {slot >= 0 && <>
          <span className="pips">{c.energy.slice(0, 5).map((e) => <i key={e.uid} style={{ background: ctx.types.types.find((t) => t.id === ctx.cards[e.card].types[0])?.color }} />)}</span>
          <span className="benchhp"><HpBar hp={max - c.damage} max={max} w={12} h={3} /></span>
        </>}
      </MiniCard>
    </div>
  );
}

/** Name, HP, energy and conditions of an active creature. */
export function ActiveInfo({ s, c, p }: { s: GameState; c: Creature; p: PlayerId }) {
  const card = cardOf(ctx, c);
  const max = maxHp(ctx, s, c, p);
  const hp = `${Math.max(0, max - c.damage)}/${max}`;
  const shown = c.energy.length > 9 ? 7 : 9;
  return (
    <div className="info" style={p === 1 ? { left: 3, top: 26 } : { left: 75, top: 66 }}>
      <Text clip={84}>{card.name}</Text>
      <div className="row between"><HpBar hp={max - c.damage} max={max} w={52} h={5} /><Text font="tiny">{hp}</Text></div>
      <div className="row" style={{ height: 7, gap: 1 }}>
        {c.energy.slice(0, shown).map((e) => <TypeGlyph key={e.uid} type={ctx.cards[e.card].types[0]} />)}
        {c.energy.length > shown && <Text font="tiny">{`+${c.energy.length - shown}`}</Text>}
        {!c.energy.length && <Text font="tiny" color="#8b8064">No energy</Text>}
      </div>
      <div className="row" style={{ height: 7, gap: 1 }}>
        {c.statuses.map((x) => <span key={x} className="badge" style={{ background: BADGE[x][1] }} title={x}><Text font="tiny" color={PAPER}>{BADGE[x][0]}</Text></span>)}
        {c.tool && <span className="badge" style={{ background: '#43314f' }} title={ctx.cards[c.tool.card].name}><Text font="tiny" color={PAPER}>Tool</Text></span>}
      </div>
    </div>
  );
}

export function Counts({ pl, p, total, onDiscard }: { pl: PlayerState; p: PlayerId; total: number; onDiscard(): void }) {
  const line = (label: string, n: number) => <div className="row between"><Text font="tiny">{label}</Text><Text font="tiny">{String(n)}</Text></div>;
  const side = p === 0 ? 'Your' : 'Rival';
  return (
    <div className="counts" style={p === 1 ? { left: 128, top: 26 } : { left: 3, top: 66 }}>
      <div className="prizes" role="img" aria-label={`${side} prizes left: ${pl.prizes.length}`}>
        {Array.from({ length: total }, (_, i) => <i key={i} className={i < pl.prizes.length ? '' : 'gone'} />)}
      </div>
      {line('Deck', pl.deck.length)}{line('Hand', pl.hand.length)}
      <button type="button" className="discard" onClick={onDiscard} aria-label={`${side} discard pile, ${pl.discard.length} cards`}>{line('Disc', pl.discard.length)}</button>
    </div>
  );
}

const TONE: Record<string, string> = { turn: '#e3b23c', hit: '#f0a58c', ko: '#ff8f6b', review: '#ff9d8a', win: '#e3b23c' };
export const Log = memo(function Log({ log }: { log: LogEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [log]);
  const start = Math.max(0, log.length - 100);
  return (
    <div className="log scroll" ref={ref} role="log" aria-label="Duel log" tabIndex={-1}>
      {log.slice(start).map((l, i) => (
        <div key={start + i} className={`line ${l.tone ?? ''}`}><Text font="tiny" width={62} color={l.tone ? TONE[l.tone] : l.player === 1 ? '#a9bccb' : PAPER}>{l.text}</Text></div>
      ))}
    </div>
  );
});

/** Every choice the engine asks of the player. */
export function Picker({ s, onDone, onView, onPeek }: { s: GameState; onDone(picks: number[]): void; onView(card: Card): void; onPeek(): void }) {
  const q = s.prompt!;
  const [picks, setPicks] = useState<number[]>([]);
  const [at, setAt] = useState<number>(q.options[0]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { focusFirst(root.current); }, []);
  useKeys((k) => {
    if (k === 'b') onPeek();
    else if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); else focusFirst(root.current); }
    else moveFocus(root.current, k);
  });
  const items = q.options.map((uid) => {
    const c = find(s, uid);
    const card = c ? cardOf(ctx, c.c) : ctx.cards[instOf(s, uid)!.card];
    const spot = c && slotOf(s, uid)!;
    const max = c ? maxHp(ctx, s, c.c, c.p) : 0;
    return { uid, card, c: c?.c, note: c ? `${max - c.c.damage}/${max}` : '', where: spot ? `${spot.p === 1 ? 'Rival ' : ''}${slotName(spot.slot)}` : '' };
  });
  if (q.kind === 'search') items.sort((a, b) => a.card.kind.localeCompare(b.card.kind) * -1 || a.card.name.localeCompare(b.card.name));
  const focus = items.find((i) => i.uid === at) ?? items[0];
  const toggle = (uid: number) => setPicks((p) =>
    p.includes(uid) ? p.filter((x) => x !== uid) : q.max === 1 ? [uid] : p.length < q.max ? [...p, uid] : p);
  const ok = picks.length >= q.min && picks.length <= q.max;
  return (
    <div className="overlay picker" role="dialog" aria-label={q.message} ref={root}>
      <Panel style={{ position: 'absolute', inset: 6 }}>
        <Text width={214}>{q.message}</Text>
        <div className="scroll grid">
          {items.map((it) => (
            <div key={it.uid} className="cell" onFocus={() => setAt(it.uid)} onPointerEnter={() => setAt(it.uid)}>
              <MiniCard card={it.card} w={24} h={34} selected={picks.includes(it.uid)} onClick={() => { setAt(it.uid); toggle(it.uid); }} label={`${it.card.name} ${it.where} ${it.note}${picks.includes(it.uid) ? ', chosen' : ''}`} />
              {it.c && <Text font="tiny">{it.note}</Text>}
            </div>
          ))}
        </div>
        <div className="foot">
          <div className="col" style={{ gap: 3, flex: 1 }}>
            <Text clip={96}>{focus.card.name}</Text>
            <Text font="tiny" clip={96}>{focus.where || (focus.card.hp ? `${focus.card.hp} HP` : focus.card.kind)}</Text>
          </div>
          <Button font="tiny" onClick={() => onView(focus.card)}>View</Button>
          <Button font="tiny" onClick={onPeek}>Board</Button>
          <Button font="tiny" tone="main" disabled={!ok} onClick={() => onDone(picks)}>{q.min === 0 && !picks.length ? 'Take none' : `Confirm ${picks.length}/${q.max}`}</Button>
        </div>
      </Panel>
    </div>
  );
}

/** Read-only list of a discard pile. */
export function Pile({ title, cards, onView, onClose }: { title: string; cards: Card[]; onView(card: Card): void; onClose(): void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { focusFirst(root.current); }, []);
  useKeys((k) => { if (k === 'b') onClose(); else if (k === 'a') (document.activeElement as HTMLElement)?.click(); else moveFocus(root.current, k); });
  return (
    <div className="overlay picker" role="dialog" aria-label={title} ref={root}>
      <Panel style={{ position: 'absolute', inset: 6 }}>
        <Text>{title}</Text>
        <div className="scroll grid">{cards.length ? cards.map((c, i) => <div key={i} className="cell"><MiniCard card={c} w={24} h={34} onClick={() => onView(c)} /></div>) : <Text>Nothing here yet.</Text>}</div>
        <div className="foot" style={{ justifyContent: 'flex-end' }}><Button font="tiny" onClick={onClose}>Close</Button></div>
      </Panel>
    </div>
  );
}
