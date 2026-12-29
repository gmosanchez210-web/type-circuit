import { Fragment, useCallback, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { art, game, gyms, overworld } from '../content.ts';
import { Menu, Panel, Text } from '../kit.tsx';
import { useKeys } from '../input.ts';
import { Dialogue } from './Dialogue.tsx';
import { Seal } from './Seal.tsx';
import { TileMap, type Place } from './TileMap.tsx';

/** Games already welcomed, by seed, so leaving and coming back does not repeat it. */
const welcomed = new Set<number>();
/** The map draws every gym door open. One still locked wears the shut door used by the unbuilt halls. */
const shutDoor = overworld.doors.map((d) => overworld.legend[overworld.rows[d.y][d.x]]).find((t) => t.solid)?.art;
type Mode = { is: 'walk' } | { is: 'say'; lines: string[] } | { is: 'menu' } | { is: 'seals' } | { is: 'quit' };

export function Overworld() {
  const { save, update, go } = useApp();
  const [start] = useState<Place>(save.pos);
  const [mode, setMode] = useState<Mode>(() => {
    const fresh = !save.badges.length && !save.record.wins && !save.record.losses
      && save.pos.x === overworld.spawn.x && save.pos.y === overworld.spawn.y && !welcomed.has(save.seed);
    welcomed.add(save.seed);
    return fresh ? { is: 'say', lines: game.text.welcome } : { is: 'walk' };
  });
  const walk = useCallback(() => setMode({ is: 'walk' }), []);
  const say = (text: string) => setMode({ is: 'say', lines: [text] });

  const doorAt = (x: number, y: number) => overworld.doors.find((d) => d.x === x && d.y === y);
  const gymAt = (x: number, y: number) => { const d = doorAt(x, y); return d && gyms.find((g) => g.slot === d.slot); };
  const isOpen = (x: number, y: number) => gymAt(x, y)?.requires.every((id) => save.badges.includes(id)) ?? false;

  const look = (x: number, y: number) => {
    const door = doorAt(x, y);
    if (door) return say(gymAt(x, y) ? game.text.locked : game.text.sealed);
    const sign = overworld.signs.find((s) => s.x === x && s.y === y);
    if (sign) return say(sign.text);
    if (overworld.save.x === x && overworld.save.y === y) go({ name: 'save', next: { name: 'overworld' } });
  };

  return (
    <>
      <TileMap
        label={game.title} rows={overworld.rows} start={start} active={mode.is === 'walk'}
        solid={(x, y) => !!doorAt(x, y) && !isOpen(x, y)}
        onInteract={look}
        onBump={(x, y) => { if (doorAt(x, y)) look(x, y); }}
        onMenu={() => setMode({ is: 'menu' })}
        onStep={(at) => {
          const gym = gymAt(at.x, at.y);
          // Remember the spot outside, so leaving the gym steps out of its door.
          update((s) => ({ ...s, pos: gym ? { x: at.x, y: at.y + 1, facing: 'down' } : at }));
          if (gym) go({ name: 'gym', gymId: gym.id });
        }}
      >
        {overworld.doors.map((d) => {
          const gym = gyms.find((g) => g.slot === d.slot);
          const won = gym && save.badges.includes(gym.id);
          return (
            <Fragment key={d.slot}>
              {gym && shutDoor && !isOpen(d.x, d.y) && <img src={art(shutDoor)} width={16} height={16} alt="" style={{ left: d.x * 16, top: d.y * 16 }} />}
              <div className="at row" style={{ left: d.x * 16 + 3, top: d.y * 16 - 12, gap: 3 }}>
                <span className="doorplate"><Text font="tiny">{String(d.slot)}</Text></span>
                {won && <Seal color={gym.badge.color} />}
              </div>
            </Fragment>
          );
        })}
      </TileMap>
      {mode.is === 'say' && <Dialogue lines={mode.lines} onDone={walk} />}
      {mode.is === 'menu' && (
        <Panel style={{ position: 'absolute', right: 6, top: 6, width: 78, animation: 'settle var(--settle)' }}>
          <Menu onBack={walk} items={[
            { label: 'Deck', run: () => go({ name: 'deck', next: { name: 'overworld' } }) },
            { label: 'Save', run: () => go({ name: 'save', next: { name: 'overworld' } }) },
            { label: 'Seals', run: () => setMode({ is: 'seals' }) },
            { label: 'Title', run: () => setMode({ is: 'quit' }) },
            { label: 'Close', run: walk },
          ]} />
        </Panel>
      )}
      {mode.is === 'seals' && <Seals onClose={walk} />}
      {mode.is === 'quit' && (
        <Panel style={{ position: 'absolute', left: 50, top: 44, width: 140, animation: 'settle var(--settle)' }}>
          <Text width={124}>Go back to the title? Anything since your last save is lost.</Text>
          <Menu style={{ marginTop: 6 }} onBack={walk} items={[{ label: 'Keep playing', run: walk }, { label: 'Go to title', run: () => go({ name: 'title' }) }]} />
        </Panel>
      )}
    </>
  );
}

function Seals({ onClose }: { onClose(): void }) {
  const { save } = useApp();
  useKeys((k) => { if (k === 'a' || k === 'b') onClose(); });
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-label="Seals">
      <Panel style={{ position: 'absolute', left: 20, top: 12, width: 200, height: 136 }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 7 }}>
          <Text>Seals</Text><Text font="tiny">{`${save.record.wins} won  ${save.record.losses} lost`}</Text>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px 6px' }}>
          {overworld.doors.map(({ slot }) => {
            const gym = gyms.find((g) => g.slot === slot);
            const won = gym && save.badges.includes(gym.id);
            return (
              <div key={slot} className="row" style={{ gap: 5 }}>
                <Seal size={22} color={won ? gym.badge.color : undefined} />
                <Text width={62} color={won ? undefined : '#6d6b5d'}>{won ? gym.badge.name : gym ? 'Not earned' : 'Sealed'}</Text>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
