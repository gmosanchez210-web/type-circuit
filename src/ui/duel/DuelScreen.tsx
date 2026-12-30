import { useEffect, useMemo, useRef, useState } from 'react';
import { CREATURE_KIND, type Card } from '../../content/schema.ts';
import {
  actor, applyAction, cardOf, createGame, decide, expandDeck, fork, hashState, inPlay, int, legalActions, newReplay, retreatCost, scaledDifficulty,
  type Action, type Creature, type Difficulty, type GameState, type Replay,
} from '../../engine/index.ts';
import { useApp, type Screen } from '../app-context.tsx';
import { Coins, useCountUp } from '../Coins.tsx';
import { art, ctx, eco, game, gyms, leaderDecks, shops } from '../content.ts';
import { duelProblems } from '../deck-list.ts';
import { useKeys } from '../input.ts';
import { Button, CardDetail, Cost, INK, Menu, MiniCard, Panel, PAPER, Text } from '../kit.tsx';
import type { Reward } from '../../economy/index.ts';
import { activeDeck, expand } from '../save.ts';
import { sfx } from '../sfx.ts';
import './duel.css';
import { momentOf, slotOf, type Moment } from './layout.ts';
import { focusFirst, moveFocus } from './nav.ts';
import { ActiveInfo, BoardCard, Counts, Log, Picker, Pile } from './parts.tsx';

type Overlay = { kind: 'menu' } | { kind: 'concede' } | { kind: 'pile'; p: 0 | 1 } | null;
interface Outcome { reward: Reward; delivered: string[] }
const REASON: Record<string, [string, string]> = {
  prizes: ['You took your last prize.', 'The rival took their last prize.'],
  'no-creatures': ['The rival has no creatures left.', 'You have no creatures left.'],
  'deck-out': ['The rival had no card to draw.', 'You had no card to draw.'],
  concede: ['The rival conceded.', 'You conceded.'],
};

export function DuelScreen(props: { gymId: string; deckId: string; seed: number }) {
  const app = useApp();
  const [start] = useState(() => {
    const mine = activeDeck(app.save).cards;
    const [problem] = duelProblems(ctx, eco, app.save, mine);
    if (problem) return { error: problem };
    const deckA = expand(mine);
    const deckB = expandDeck(leaderDecks.find((d) => d.id === props.deckId)!.cards);
    try { return { state: createGame(ctx, props.seed, deckA, deckB), replay: newReplay(props.seed, deckA, deckB) }; } catch (e) { return { error: (e as Error).message }; }
  });
  // A deck that breaks the rules never reaches the table.
  useEffect(() => {
    if (!('error' in start)) return;
    app.toast(`Your deck can't duel. ${start.error}`, 'review');
    app.go({ name: 'preduel', gymId: props.gymId });
  }, []);
  if ('error' in start) return <div className="duel" />;
  return <Duel {...props} initial={start.state!} replay={start.replay!} />;
}

function Duel({ gymId, deckId, initial, replay }: { gymId: string; deckId: string; initial: GameState; replay: Replay }) {
  const app = useApp();
  const gym = gyms.find((g) => g.id === gymId)!;
  const leader = leaderDecks.find((d) => d.id === deckId)!;
  /** Place on the hall's ladder. Challenge decks are not on it. */
  const tier = gym.decks.indexOf(deckId) + 1;
  const [difficulty] = useState<Difficulty>(() => scaledDifficulty(leader.difficulty, app.save.badges.length, game.bossScaling));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [s, setS] = useState(initial);
  const now = useRef(s);
  const [sel, setSel] = useState<number | null>(null);
  const [retreating, setRetreating] = useState(false);
  const [detail, setDetail] = useState<Card | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [peek, setPeek] = useState(false);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [showResult, setShowResult] = useState(false);
  const next = useRef<Screen | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const keyboard = useRef(true);
  const returnFocus = useRef<HTMLElement | null>(null);
  const count = useRef(0);

  const me = s.players[0];
  const foe = s.players[1];
  const over = s.phase === 'over';
  const asked = s.prompt?.player === 0;
  const myTurn = !over && s.phase === 'main' && actor(s) === 0 && !s.prompt;
  const legal = useMemo(() => (myTurn ? legalActions(ctx, s) : []), [s, myTurn]);

  // The action log drives the sound: hits thud, knockouts crash, heals chime, the last line rings the bell.
  const heard = useRef(s.log.length);
  useEffect(() => {
    for (const entry of s.log.slice(heard.current)) {
      if (entry.tone === 'ko') sfx('ko');
      else if (entry.tone === 'hit') sfx('hit');
      else if (entry.tone === 'win') sfx(s.winner === 0 ? 'win' : 'lose');
      else if (entry.text.includes('heals')) sfx('heal');
    }
    heard.current = s.log.length;
  }, [s.log, s.winner]);

  // Dialogs bring their own key handling, so the table must let go of the keys while one is open.
  const modal = !!detail || !!overlay || (asked && !peek) || showResult;

  function perform(a: Action): boolean {
    const before = now.current;
    const r = applyAction(ctx, before, a);
    if (!r.ok) {
      app.toast(r.message, r.code === 'needs-review' ? 'review' : 'info');
      if (r.code === 'needs-review') { now.current = r.state; setS(r.state); }
      return false;
    }
    replay.actions.push(a);
    now.current = r.state;
    setS(r.state);
    const m = momentOf(before, r.state, ++count.current, a.type === 'attack' ? before.players[before.current].active!.uid : null);
    if (m.hits.length || m.coins.length || m.lunge) setMoment(m);
    setSel(null);
    setRetreating(false);
    setPeek(false);
    return true;
  }

  // The rival acts on a clock so each move can be read. Hits and coin flips hold longer.
  useEffect(() => {
    if (over || actor(s) !== 1) return;
    const busy = moment?.id === count.current ? (moment.coins.length ? 1500 : 1100) : 0;
    const t = setTimeout(() => perform(decide(ctx, now.current, difficulty)), Math.max(600, busy));
    return () => clearTimeout(t);
  }, [s]);
  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(() => setMoment((m) => (m === moment ? null : m)), moment.coins.length ? 1600 : 1100);
    return () => clearTimeout(t);
  }, [moment]);

  // Book the outcome once, as soon as the duel ends, so closing the tab can't lose it.
  useEffect(() => {
    if (!over || next.current) return;
    replay.hash = hashState(s);
    const won = s.winner === 0;
    const before = app.save;
    // Whatever the rival put on the table can now be ordered.
    const shown = [...foe.discard, ...inPlay(s, 1).flatMap((c) => [...c.stack, ...c.energy, ...(c.tool ? [c.tool] : [])]), ...(s.stadium?.owner === 1 ? [s.stadium.inst] : [])];
    const booked = eco.finishDuel(before, { won, draw: s.winner === 'draw', deckId, difficulty, seen: shown.map((i) => i.card) });
    setOutcome({ reward: booked.reward, delivered: booked.delivered });
    next.current = { name: 'gym', gymId, result: !won ? 'lose' : before.badges.includes(gymId) ? 'win' : 'first-win' };
    app.update((v) => ({
      ...v, ...booked.state, seed: int(fork(v.seed, 1), 0x7fffffff),
      ...(won ? { badges: v.badges.includes(gymId) ? v.badges : [...v.badges, gymId], tiers: { ...v.tiers, [gymId]: Math.max(v.tiers[gymId] ?? 0, tier) } } : {}),
    }), true);
    if (won) app.toast(`You earned ${booked.reward.total} coins.`);
    setOverlay(null);
    const t = setTimeout(() => setShowResult(true), 1300);
    return () => clearTimeout(t);
  }, [over]);

  // Keep keyboard focus alive when the focused button disappears.
  useEffect(() => {
    if (keyboard.current && !modal && !root.current?.contains(document.activeElement)) focusFirst(root.current, '[data-first]');
  });

  // After choosing a card with the keyboard, jump to what it can do; after cancelling, jump back to it.
  const lastSel = useRef<number | null>(null);
  useEffect(() => {
    if (keyboard.current && !modal) {
      const q = (css: string) => root.current?.querySelector<HTMLElement>(css);
      const to = sel !== null || retreating ? q('.spot .target') ?? q('.actions .btn') : lastSel.current !== null ? q(`[data-uid="${lastSel.current}"] button`) : null;
      to?.focus({ preventScroll: true });
    }
    lastSel.current = sel;
  }, [sel, retreating]);

  const packShop = shops.find((x) => x.gym === gymId);
  const pack = eco.data.packs.find((p) => p.id === packShop?.packs[0]);
  const broke = pack ? pack.price - app.save.money : 0;
  const openPack = () => {
    const r = eco.buyPacks(app.save, pack!.id);
    if (!r.ok) return app.toast(r.reason);
    app.update((v) => ({ ...v, ...r.state }), true);
    app.go({ name: 'pack', shopId: packShop!.id, next: next.current!, packs: r.packs.map((p) => ({ ...p, packId: pack!.id })) });
  };

  const view = (card: Card) => {
    returnFocus.current = document.activeElement as HTMLElement;
    returnFocus.current?.blur?.();
    setDetail(card);
  };
  const closeDetail = () => { setDetail(null); if (keyboard.current) returnFocus.current?.focus?.({ preventScroll: true }); };
  const cancel = () => { if (sel !== null || retreating) { setSel(null); setRetreating(false); } else if (peek) setPeek(false); else setOverlay({ kind: 'menu' }); };

  useKeys((k) => {
    keyboard.current = true;
    if (over) return;
    if (k === 'b') cancel();
    else if (k === 'a') { if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); else focusFirst(root.current, '[data-first]'); }
    else moveFocus(root.current, k);
  }, !modal);

  const inHand = me.hand.find((i) => i.uid === sel);
  const handCard = inHand && ctx.cards[inHand.card];
  const onBoard = inPlay(s, 0).find((c) => c.uid === sel);
  /** The action a selected hand card takes when dropped on a creature, if it needs one. */
  const aimed = (card: Card, uid: number, target: number): Action | null =>
    card.kind === 'energy' ? { type: 'attachEnergy', uid, target }
      : card.kind === CREATURE_KIND ? (card.stage === 'basic' ? null : { type: 'evolve', uid, target })
        : card.trainerType === 'tool' ? { type: 'playTrainer', uid, target } : null;
  const isTarget = (c: Creature) => retreating
    ? legal.some((a) => a.type === 'retreat' && a.to === c.uid)
    : !!handCard && legal.some((a) => 'uid' in a && 'target' in a && a.uid === sel && a.target === c.uid);

  const clickMine = (c: Creature) => {
    if (retreating) { if (c.uid !== me.active?.uid) perform({ type: 'retreat', to: c.uid }); return; }
    const a = handCard && aimed(handCard, inHand.uid, c.uid);
    if (a) { perform(a); return; }
    setSel(c.uid === sel ? null : c.uid);
  };

  const field = ([1, 0] as const).flatMap((p) => inPlay(s, p).map((c) => (
    <BoardCard key={c.uid} s={s} c={c} p={p} slot={slotOf(s, c.uid)!.slot}
      onClick={() => (p === 0 ? clickMine(c) : view(cardOf(ctx, c)))}
      selected={c.uid === sel} target={p === 0 && isTarget(c)}
      shake={!!moment?.hits.some((h) => h.uid === c.uid && h.kind === 'hit')} lunge={moment?.lunge === c.uid} />
  )));

  const gap = me.hand.length > 1 ? Math.min(20, (162 - 18) / (me.hand.length - 1)) : 0;
  const discardOf = (p: 0 | 1) => [...s.players[p].discard].reverse().map((i) => ctx.cards[i.card]);

  return (
    <div className="duel" onPointerDown={() => { keyboard.current = false; }}>
      <div ref={root} className="table">
        <div className="field">
          <div className="half far" /><div className="half near" />
          <Slots />
          {foe.active && <ActiveInfo s={s} c={foe.active} p={1} />}
          {me.active && <ActiveInfo s={s} c={me.active} p={0} />}
          <Counts pl={foe} p={1} total={ctx.rules.prizes} onDiscard={() => setOverlay({ kind: 'pile', p: 1 })} />
          <Counts pl={me} p={0} total={ctx.rules.prizes} onDiscard={() => setOverlay({ kind: 'pile', p: 0 })} />
          <div className="rival">
            <div className="col" style={{ gap: 3, alignItems: 'flex-end' }}>
              <Text font="tiny" clip={46}>{gym.leader.name.split(' ')[0]}</Text>
              {!over && s.turn > 0 && <span className={`whose ${actor(s) === 0 ? 'mine' : ''}`}><Text font="tiny" color={actor(s) === 0 ? INK : PAPER}>{actor(s) === 0 ? 'Your move' : 'Thinking'}</Text></span>}
            </div>
            <img src={art(gym.leader.art)} width={20} height={20} alt="" />
          </div>
          <div className="stadium">
            {s.stadium ? <>
              <MiniCard card={ctx.cards[s.stadium.inst.card]} w={16} h={22} onClick={() => view(ctx.cards[s.stadium!.inst.card])} />
              <Text font="tiny" width={48}>{ctx.cards[s.stadium.inst.card].name}</Text>
            </> : <Text font="tiny" color="#5d7568">No stadium</Text>}
          </div>
          {field}
          <div className="hand" aria-label="Your hand">
            {me.hand.map((i, n) => (
              <div key={i.uid} data-uid={i.uid} className="held" style={{ left: 3 + Math.round(n * gap), zIndex: i.uid === sel ? 30 : n }}>
                <MiniCard card={ctx.cards[i.card]} selected={i.uid === sel} label={`Hand: ${ctx.cards[i.card].name}`}
                  dim={myTurn && !legal.some((a) => 'uid' in a && a.uid === i.uid)}
                  onClick={() => { setRetreating(false); setSel(i.uid === sel ? null : i.uid); }}>
                  {ctx.review[i.card].length > 0 && <span className="flag"><Text font="tiny" color={PAPER}>!</Text></span>}
                </MiniCard>
              </div>
            ))}
          </div>
          {moment?.hits.map((h) => (
            <div key={`${moment.id}-${h.uid}`} className={`pop ${h.kind}`} style={{ left: h.box.x + h.box.w / 2, top: h.box.y + h.box.h / 2 }}><Text color={PAPER}>{h.text}</Text></div>
          ))}
          {!!moment?.coins.length && (
            <div key={moment.id} className="coins" role="status" aria-label={moment.coins.map((c) => (c ? 'heads' : 'tails')).join(', ')}>
              {moment.coins.map((heads, i) => <span key={i} className={`coin ${heads ? 'heads' : 'tails'}`} style={{ animationDelay: `${i * 90}ms` }}><Text font="tiny" color={heads ? '#1b2430' : PAPER}>{heads ? 'H' : 'T'}</Text></span>)}
            </div>
          )}
        </div>
        <aside className="side">
          <div className="head"><Text font="tiny" color="#e3b23c">{s.turn ? `Turn ${s.turn}` : 'Setup'}</Text><button type="button" className="menubtn" onClick={() => setOverlay({ kind: 'menu' })}><Text font="tiny" color={PAPER}>Menu</Text></button></div>
          <Log log={s.log} />
          <div className="actions">{controls()}</div>
        </aside>
      </div>
      {asked && !peek && <Picker key={s.log.length + s.prompt!.kind + s.prompt!.options.join()} s={s} onView={view} onPeek={() => setPeek(true)} onDone={(picks) => perform({ type: 'choose', picks })} />}
      {overlay?.kind === 'menu' && (
        <Sheet title="Duel menu"><Menu onBack={() => setOverlay(null)} items={[
          { label: 'Back to duel', run: () => setOverlay(null) }, { label: 'Your discard pile', run: () => setOverlay({ kind: 'pile', p: 0 }) },
          { label: 'Rival discard pile', run: () => setOverlay({ kind: 'pile', p: 1 }) }, { label: 'Concede', run: () => setOverlay({ kind: 'concede' }), disabled: over },
        ]} /></Sheet>
      )}
      {overlay?.kind === 'concede' && (
        <Sheet title="Give up this duel? It counts as a loss."><Menu key="concede" onBack={() => setOverlay(null)} items={[
          { label: 'Keep playing', run: () => setOverlay(null) }, { label: 'Concede', run: () => { setOverlay(null); perform({ type: 'concede', player: 0 }); } },
        ]} /></Sheet>
      )}
      {overlay?.kind === 'pile' && <Pile title={overlay.p === 0 ? 'Your discard pile' : 'Rival discard pile'} cards={discardOf(overlay.p)} onView={view} onClose={() => setOverlay(null)} />}
      {showResult && (
        <Sheet wide title={s.winner === 0 ? 'You won' : s.winner === 1 ? 'You lost' : "It's a draw"}>
          <Text width={164}>{`${s.winner === 'draw' ? 'Both sides fell at once.' : REASON[s.winReason!][s.winner!]} ${s.turn} ${s.turn === 1 ? 'turn' : 'turns'}.`}</Text>
          {s.winner === 0 && outcome && <Winnings {...outcome} />}
          <div style={{ height: 5 }} />
          <Menu items={[
            ...(s.winner === 0 && packShop ? [
              { label: broke > 0 ? `Open a pack (${pack!.price}). Need ${broke} more` : `Open a pack (${pack!.price})`, run: openPack, disabled: broke > 0 },
              { label: 'Go to shop', run: () => app.go({ name: 'shop', shopId: packShop.id, next: next.current! }) },
            ] : []),
            { label: 'Continue', run: () => app.go(next.current!) }, { label: 'Save replay', run: () => download(replay, gymId) },
          ]} />
        </Sheet>
      )}
      {detail && <CardDetail card={detail} onClose={closeDetail} />}
    </div>
  );

  function controls() {
    if (over) return <Text font="tiny" color="#a9bccb">Duel over</Text>;
    if (asked) return <Button font="tiny" tone="main" onClick={() => setPeek(false)}>Choose now</Button>;
    const cancelBtn = <Button font="tiny" onClick={cancel}>Cancel</Button>;
    if (handCard) {
      const uid = inHand.uid;
      const direct: Action | null = handCard.kind === CREATURE_KIND && handCard.stage === 'basic' ? { type: 'playBasic', uid }
        : handCard.kind === 'trainer' && handCard.trainerType !== 'tool' ? { type: 'playTrainer', uid } : null;
      const aims = legal.some((a) => 'uid' in a && a.uid === uid);
      const active = me.active && aimed(handCard, uid, me.active.uid);
      return <>
        <Text font="tiny" color="#e3b23c" width={66}>{handCard.name}</Text>
        {!myTurn ? <Text font="tiny" color="#a9bccb" width={66}>Wait for your turn.</Text>
          : direct ? <Button font="tiny" tone="main" onClick={() => perform(direct)}>{direct.type === 'playBasic' ? 'Put on bench' : 'Play'}</Button>
            : aims ? <Text font="tiny" color="#a9bccb" width={66}>Choose a glowing creature.</Text>
              // Nothing it can go on: let the engine say why.
              : active && <Button font="tiny" onClick={() => perform(active)}>{handCard.kind === 'energy' ? 'Attach' : handCard.kind === 'trainer' ? 'Attach' : 'Evolve'}</Button>}
        <span className="split"><Button font="tiny" onClick={() => view(handCard)}>View</Button>{cancelBtn}</span>
      </>;
    }
    if (retreating) return <><Text font="tiny" color="#a9bccb" width={66}>Who steps up? Choose from your bench.</Text>{cancelBtn}</>;
    if (onBoard && (onBoard !== me.active || !myTurn)) {
      return <>
        <Text font="tiny" color="#e3b23c" width={66}>{cardOf(ctx, onBoard).name}</Text>
        {abilities(onBoard)}
        <span className="split"><Button font="tiny" onClick={() => view(cardOf(ctx, onBoard))}>View</Button>{cancelBtn}</span>
      </>;
    }
    if (!me.active) return null;
    if (!myTurn) return <Text font="tiny" color="#a9bccb" width={66}>{s.phase === 'setup' ? 'Setting up.' : "Rival's turn."}</Text>;
    const card = cardOf(ctx, me.active);
    const cost = retreatCost(ctx, s, me.active, 0);
    return <>
      <div className="scroll moves">
        {card.attacks.map((a, index) => {
          const can = legal.some((x) => x.type === 'attack' && x.index === index);
          return (
            <button type="button" key={a.name} data-first={can && index === 0 ? '' : undefined} className={`btn attack ${can ? 'main' : 'cannot'}`} onClick={() => perform({ type: 'attack', index })}>
              <Text font="tiny" clip={60}>{a.name}</Text>
              <span className="row between"><Cost cost={a.cost} /><Text font="tiny">{a.damageText ?? (a.damage ? String(a.damage) : '-')}</Text></span>
            </button>
          );
        })}
        {inPlay(s, 0).map((c) => <span key={c.uid} style={{ display: 'contents' }}>{abilities(c)}</span>)}
      </div>
      <span className="split">
        <Button font="tiny" label={`Retreat, costs ${cost} Energy`} onClick={() => {
          const to = me.bench[0]?.uid;
          if (legal.some((a) => a.type === 'retreat')) setRetreating(true); else perform({ type: 'retreat', to: to ?? -1 });
        }}>{`Retreat ${cost}`}</Button>
        <Button font="tiny" onClick={() => view(card)}>View</Button>
      </span>
      <Button font="tiny" onClick={() => perform({ type: 'endTurn' })}>End turn</Button>
    </>;
  }

  /** Buttons for abilities you can use right now. */
  function abilities(c: Creature) {
    return cardOf(ctx, c).abilities.flatMap((a, index) => (legal.some((x) => x.type === 'useAbility' && x.target === c.uid && x.index === index)
      ? [<button type="button" key={a.name} className="btn attack ability" onClick={() => perform({ type: 'useAbility', target: c.uid, index })}><Text font="tiny" clip={60}>{a.name}</Text><Text font="tiny" color="#7a5a12">Ability</Text></button>] : []));
  }
}

function Slots() {
  return <>{([0, 1] as const).flatMap((p) => Array.from({ length: ctx.rules.bench }, (_, i) => <i key={`${p}${i}`} className="slot" style={p === 1 ? { left: 3 + i * 18, top: 2 } : { left: 77 + i * 18, top: 106 }} />))}</>;
}

/** What a win paid, counted out, and any orders that came in with it. */
function Winnings({ reward, delivered }: Outcome) {
  const total = useCountUp(reward.total);
  const names = delivered.map((id) => ctx.cards[id].name);
  return (
    <div className="winnings">
      <div className="row" style={{ justifyContent: 'space-between' }}><Text>Winnings</Text><Coins n={total} font="body" plus /></div>
      <Text font="tiny" color="#5b6b62">{reward.bonus ? `Win ${reward.base}, streak bonus ${reward.bonus}` : reward.streak < eco.data.payouts.streakAt ? `Streak ${reward.streak}. Bonus from ${eco.data.payouts.streakAt} in a row` : `Streak ${reward.streak}`}</Text>
      {reward.bonus > 0 && <Text font="tiny" color="#a8691b">{`${reward.streak} wins in a row`}</Text>}
      {names.length > 0 && <Text font="tiny" color="#2f6d5f" width={154}>{`Order in: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`}</Text>}
    </div>
  );
}

const Sheet = ({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) => (
  <div className="overlay" role="dialog" aria-label={title}>
    <Panel style={wide ? { position: 'absolute', left: 30, top: 6, width: 180 } : { position: 'absolute', left: 45, top: 34, width: 150 }}><Text width={wide ? 164 : 134}>{title}</Text><div style={{ height: 6 }} />{children}</Panel>
  </div>
);

function download(replay: Replay, gymId: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(replay)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `duel-${gymId}-${replay.seed}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
