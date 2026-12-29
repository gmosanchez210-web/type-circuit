import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { art, dialogue, gyms } from '../content.ts';
import { Dialogue } from './Dialogue.tsx';
import { TileMap, type Place } from './TileMap.tsx';

/** Leaders who have already introduced themselves this session. */
const met = new Set<string>();

export function GymScreen({ gymId, result }: { gymId: string; result?: 'win' | 'lose' }) {
  const { save, go } = useApp();
  const gym = gyms.find((g) => g.id === gymId)!;
  const script = dialogue.find((d) => d.id === gym.dialogue)!;
  const { rows, spawn, leader, exit } = gym.interior;
  const [start] = useState<Place>(() => (result ? { x: leader.x, y: leader.y + 1, facing: 'up' } : { ...spawn, facing: 'up' }));
  const [talk, setTalk] = useState<{ lines: string[]; then(): void } | null>(() => (result ? { lines: script[result], then: () => setTalk(null) } : null));

  const greet = () => {
    const lines = save.badges.includes(gymId) ? script.rematch : met.has(gymId) ? script.challenge : [...script.intro, ...script.challenge];
    setTalk({ lines, then: () => { met.add(gymId); go({ name: 'preduel', gymId }); } });
  };
  const leave = () => go({ name: 'overworld' });
  return (
    <>
      <TileMap
        label={gym.name} rows={rows} start={start} active={!talk}
        solid={(x, y) => x === leader.x && y === leader.y}
        onInteract={(x, y) => { if (x === leader.x && y === leader.y) greet(); }}
        onMenu={() => {}}
        onStep={(at) => { if (at.x === exit.x && at.y === exit.y) leave(); }}
      >
        <img src={art(gym.leader.sprite)} width={16} height={16} alt={gym.leader.name} style={{ left: leader.x * 16, top: leader.y * 16 }} />
      </TileMap>
      {talk && <Dialogue key={talk.lines[0]} lines={talk.lines} speaker={script.speaker} portrait={art(gym.leader.art)} onDone={talk.then} />}
    </>
  );
}
