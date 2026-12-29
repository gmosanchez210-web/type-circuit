import { useEffect, useMemo, useRef, useState } from 'react';
import { deckProblems, type Difficulty } from '../../engine/index.ts';
import { useApp } from '../app-context.tsx';
import { art, ctx, game, gyms, leaderDecks, overworld } from '../content.ts';
import { useKeys } from '../input.ts';
import { Button, PAPER, Text } from '../kit.tsx';
import { expand } from '../save.ts';
import { Seal } from './Seal.tsx';
import './world.css';

const LEVELS: { id: Difficulty; label: string }[] = [{ id: 'easy', label: 'Easy' }, { id: 'normal', label: 'Normal' }, { id: 'hard', label: 'Hard' }];

export function PreDuel({ gymId }: { gymId: string }) {
  const { save, go } = useApp();
  const gym = gyms.find((g) => g.id === gymId)!;
  const deck = leaderDecks.find((d) => d.id === gym.deck)!;
  const [level, setLevel] = useState<Difficulty>(deck.difficulty);
  const cards = useMemo(() => expand(save.deck), [save.deck]);
  const problems = useMemo(() => deckProblems(ctx, cards), [cards]);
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
      <div className="head"><Text color={PAPER}>{gym.name}</Text><span className="row gap"><Text font="tiny" color={PAPER}>{gym.badge.name}</Text><Seal color={save.badges.includes(gymId) ? gym.badge.color : undefined} /></span></div>
      <div className="corner you">
        <div className="face"><div><img src={art(overworld.player.right)} width={48} height={48} alt="" /></div></div>
        <Text>{game.playerName}</Text>
        <Text font="tiny">{`${save.record.wins} won  ${save.record.losses} lost`}</Text>
        <Text font="tiny" color={problems.length ? '#a32b1c' : undefined}>{`Deck: ${cards.length} of ${game.rules.deckSize} cards`}</Text>
      </div>
      <div className="corner foe">
        <div className="face"><img src={art(gym.leader.art)} width={48} height={48} alt="" /></div>
        <Text>{gym.leader.name}</Text>
        <Text font="tiny">{gym.leader.title}</Text>
        <Text font="tiny">{`Deck: ${deck.name}`}</Text>
      </div>
      <div className="vs"><Text>VS</Text></div>
      <div className="foot">
        {problems.length ? (
          <Text width={226} color="#a32b1c">{`Fix your deck first. ${problems[0]}${problems.length > 1 ? ` And ${problems.length - 1} more.` : ''}`}</Text>
        ) : (
          <div className="row gap" role="group" aria-label="Difficulty">
            <Text style={{ marginRight: 4 }}>Leader plays</Text>
            {LEVELS.map((l) => <Button key={l.id} selected={level === l.id} onClick={() => setLevel(l.id)} style={{ width: 44 }}>{l.label}</Button>)}
          </div>
        )}
        <div className="row" style={{ position: 'absolute', left: 6, right: 6, bottom: 6, gap: 4 }}>
          <Button onClick={back} style={{ width: 46, height: 17 }}>Back</Button>
          <Button onClick={() => go({ name: 'deck', next: { name: 'preduel', gymId } })} style={{ width: 60, height: 17 }}>Edit deck</Button>
          <div ref={start} style={{ flex: 1 }}>
            <Button tone="main" disabled={problems.length > 0} onClick={() => go({ name: 'duel', gymId, difficulty: level, seed: save.seed })} style={{ width: '100%', height: 17 }}>Start duel</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
