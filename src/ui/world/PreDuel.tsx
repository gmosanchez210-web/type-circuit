import { useEffect, useMemo, useRef, useState } from 'react';
import { scaledDifficulty } from '../../engine/index.ts';
import { useApp } from '../app-context.tsx';
import { Coins } from '../Coins.tsx';
import { art, ctx, eco, game, gyms, leaderDecks, overworld } from '../content.ts';
import { duelProblems } from '../deck-list.ts';
import { useKeys } from '../input.ts';
import { Button, PAPER, Text } from '../kit.tsx';
import { activeDeck, expand } from '../save.ts';
import { Seal, Tiers } from './Seal.tsx';
import './world.css';

const Padlock = () => (
  <svg width={5} height={7} viewBox="0 0 5 7" shapeRendering="crispEdges" aria-hidden><path fill="currentColor" d="M1 0h3v1h1v6h-5v-6h1zM1 1v2h3v-2z" fillRule="evenodd" /></svg>
);

const Star = ({ done }: { done?: boolean }) => (
  <svg width={7} height={7} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden><path fill={done ? '#e3b23c' : 'currentColor'} d="M3 0h1v2h3v1h-1v1h-1v1h1v2h-1v-1h-3v1h-1v-2h1v-1h-1v-1h-1v-1h3z" /></svg>
);
function DeckButton({ label, on, locked, star, done, onPick }: { label: string; on: boolean; locked: boolean; star?: boolean; done?: boolean; onPick(): void }) {
  return (
    <Button selected={on} label={`${label}${star ? ', challenge deck' : ''}${done ? ', beaten' : ''}${locked ? ', locked' : ''}`} style={{ flex: 1, minWidth: 0, ...(locked ? { opacity: 0.55 } : {}) }} onClick={onPick}>
      <span className="row" style={{ gap: 4 }}>{locked ? <Padlock /> : star && <Star done={done} />}<Text clip={star ? 92 : undefined}>{label}</Text></span>
    </Button>
  );
}

export function PreDuel({ gymId }: { gymId: string }) {
  const { save, go, toast } = useApp();
  const gym = gyms.find((g) => g.id === gymId)!;
  const beaten = save.tiers[gymId] ?? 0;
  const sealed = save.badges.includes(gymId);
  const [deckId, setDeckId] = useState(gym.decks[Math.min(3, beaten + 1) - 1]);
  const deck = leaderDecks.find((d) => d.id === deckId)!;
  /** Rival decks carry her prefix, so the versus card shows her face instead of the hall's leader. */
  const foe = deckId.startsWith('juno-') ? { art: game.rival.art, name: game.rival.name, title: 'Rival' } : gym.leader;
  const difficulty = scaledDifficulty(deck.difficulty, save.badges.length, game.bossScaling);
  const pay = eco.rewardFor(true, difficulty, { firstClear: !save.cleared.includes(deckId), streak: save.streak });
  const mine = activeDeck(save);
  const cards = useMemo(() => expand(mine.cards), [mine]);
  const problems = useMemo(() => duelProblems(ctx, eco, save, mine.cards), [save, mine]);
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLDivElement>(null);
  const back = () => go({ name: 'gym', gymId });

  useEffect(() => { start.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, []);
  useKeys((k) => {
    if (k === 'b') return back();
    const all = [...root.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const now = all.find((b) => b === document.activeElement);
    if (!now) return all[0]?.focus();
    if (k === 'a') return now.click();
    // Nearest button in the direction pressed.
    const at = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x, y] = at(now);
    const [vx, vy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k];
    const next = all.filter((b) => b !== now).map((b) => { const [bx, by] = at(b); const along = (bx - x) * vx + (by - y) * vy; const off = Math.abs((bx - x) * vy) + Math.abs((by - y) * vx); return { b, along, cost: along + off * (vx ? 9 : 1) }; })
      .filter((o) => o.along > 1 && (!vx || o.cost < o.along * 2)).sort((p, q) => p.cost - q.cost)[0];
    next?.b.focus();
  });

  return (
    <div className="versus" ref={root}>
      <div className="head"><Text color={PAPER}>{gym.name}</Text><span className="row gap"><Text font="tiny" color={PAPER}>{gym.badge.name}</Text><Tiers beaten={beaten} color={PAPER} /><Seal color={sealed ? gym.badge.color : undefined} /></span></div>
      <div className="corner you">
        <div className="face"><div><img src={art(overworld.player.right)} width={48} height={48} alt="" /></div></div>
        <Text>{game.playerName}</Text>
        <Text font="tiny">{`${save.wins} won  ${save.losses} lost`}</Text>
        <Text font="tiny" color={problems.length ? '#a32b1c' : undefined}>{`${mine.name}: ${cards.length} of ${game.rules.deckSize}`}</Text>
      </div>
      <div className="corner foe">
        <div className="face"><img src={art(foe.art)} width={48} height={48} alt="" /></div>
        <Text>{foe.name}</Text>
        <Text font="tiny">{foe.title}</Text>
        <Text font="tiny">{`Deck: ${deck.name}`}</Text>
      </div>
      <div className="vs"><Text>VS</Text></div>
      <div className="stakes">
        <Text font="tiny">{difficulty}</Text>
        <Coins n={pay.total} plus />
        {pay.bonus > 0 && <Text font="tiny" color="#7a2419">Streak</Text>}
      </div>
      <div className="foot">
        {problems.length ? (
          <Text width={226} color="#a32b1c">{`Fix your deck first. ${problems[0]}${problems.length > 1 ? ` And ${problems.length - 1} more.` : ''}`}</Text>
        ) : (
          <div className="col" style={{ gap: 3 }}>
            <div className="row" style={{ gap: 3 }} role="group" aria-label="Leader's decks">
              {gym.decks.map((id, i) => {
                const n = i + 1;
                return <DeckButton key={id} label={`Deck ${n}`} on={deckId === id} locked={n > beaten + 1} onPick={() => (n > beaten + 1 ? toast(`Beat deck ${n - 1} first.`) : setDeckId(id))} />;
              })}
            </div>
            {gym.challenges.length > 0 && (
              <div className="row" style={{ gap: 3 }} role="group" aria-label="Challenge decks">
                {gym.challenges.map((id) => (
                  <DeckButton key={id} star done={save.cleared.includes(id)} label={leaderDecks.find((d) => d.id === id)!.name} on={deckId === id} locked={!sealed}
                    onPick={() => (sealed ? setDeckId(id) : toast(`Challenge decks open once you hold the ${gym.badge.name}.`))} />
                ))}
              </div>
            )}
          </div>
        )}
        <div className="row" style={{ position: 'absolute', left: 6, right: 6, bottom: 6, gap: 4 }}>
          <Button onClick={back} style={{ width: 46, height: 17 }}>Back</Button>
          <Button onClick={() => go({ name: 'deck', next: { name: 'preduel', gymId } })} style={{ width: 60, height: 17 }}>Edit deck</Button>
          <div ref={start} style={{ flex: 1 }}>
            <Button tone="main" disabled={problems.length > 0} onClick={() => go({ name: 'duel', gymId, deckId, seed: save.seed })} style={{ width: '100%', height: 17 }}>Start duel</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
