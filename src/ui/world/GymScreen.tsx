import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { art, dialogue, game, gyms } from '../content.ts';
import { sfx } from '../sfx.ts';
import { Dialogue } from './Dialogue.tsx';
import { MapFace } from './MapFace.tsx';
import { TileMap, type Place } from './TileMap.tsx';

/** Leaders who have already introduced themselves this session. */
const met = new Set<string>();

type Part = { by: 'leader' | 'rival'; lines: string[] };
interface Talk { parts: Part[]; at: number; then?(): void }

export function GymScreen({ gymId, result }: { gymId: string; result?: 'first-win' | 'win' | 'lose' }) {
  const { save, go } = useApp();
  const gym = gyms.find((g) => g.id === gymId)!;
  const script = dialogue.find((d) => d.id === gym.dialogue)!;
  const { rows, spawn, leader, exit } = gym.interior;
  const rival = { x: leader.x - 2, y: leader.y + 1 };
  const won = save.badges.includes(gymId);
  // A fresh seal gets its fanfare as soon as the hall comes back into view.
  useEffect(() => { if (result === 'first-win') sfx('seal'); }, [result]);
  // Still in the hall right after your first win; gone when you next come back.
  const [rivalHere] = useState(!won || result === 'first-win');
  const [start] = useState<Place>(() => (result ? { x: leader.x, y: leader.y + 1, facing: 'up' } : { ...spawn, facing: 'up' }));
  const [talk, setTalk] = useState<Talk | null>(() => {
    const parts: Part[] = result === 'first-win' ? [{ by: 'leader', lines: script.win }, { by: 'rival', lines: script.rival.after }]
      : result === 'win' ? [{ by: 'leader', lines: script.win.slice(0, 1) }]
        : result === 'lose' ? [{ by: 'leader', lines: script.lose }] : [];
    return parts.length ? { parts, at: 0 } : null;
  });

  const greet = () => {
    const parts: Part[] = won ? [{ by: 'leader', lines: script.rematch }]
      : met.has(gymId) ? [{ by: 'leader', lines: script.challenge }]
        : [{ by: 'rival', lines: script.rival.before }, { by: 'leader', lines: [...script.intro, ...script.challenge] }];
    setTalk({ parts, at: 0, then: () => { met.add(gymId); go({ name: 'preduel', gymId }); } });
  };
  const next = () => {
    if (!talk) return;
    if (talk.at + 1 < talk.parts.length) setTalk({ ...talk, at: talk.at + 1 });
    else { setTalk(null); talk.then?.(); }
  };
  const isLeader = (x: number, y: number) => x === leader.x && y === leader.y;
  const isRival = (x: number, y: number) => rivalHere && x === rival.x && y === rival.y;
  const part = talk?.parts[talk.at];
  return (
    <>
      <TileMap
        label={gym.name} rows={rows} start={start} active={!talk}
        solid={(x, y) => isLeader(x, y) || isRival(x, y)}
        onInteract={(x, y) => {
          if (isLeader(x, y)) greet();
          else if (isRival(x, y)) setTalk({ parts: [{ by: 'rival', lines: won ? script.rival.after : script.rival.before }], at: 0 });
        }}
        onMenu={() => {}}
        onStep={(at) => { if (at.x === exit.x && at.y === exit.y) go({ name: 'overworld' }); }}
      >
        {/* Map sprites are the VS portraits cropped to the head, so a face never changes between map and card. */}
        <MapFace face={gym.leader.art} label={gym.leader.name} x={leader.x} y={leader.y} />
        {rivalHere && <MapFace face={game.rival.art} label={game.rival.name} x={rival.x} y={rival.y} />}
      </TileMap>
      {talk && part && (
        <Dialogue key={`${talk.at}${part.lines[0]}`} lines={part.lines} speaker={part.by === 'rival' ? game.rival.name : script.speaker}
          portrait={art(part.by === 'rival' ? game.rival.art : gym.leader.art)} onDone={next} />
      )}
    </>
  );
}
