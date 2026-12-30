import { useState } from 'react';
import { useApp, type Screen } from './app-context.tsx';
import { game, gyms } from './content.ts';
import { Menu, Panel, Text } from './kit.tsx';
import { loadSave, SAVE_KEY } from './save.ts';
import { Money } from './shop/parts.tsx';
import { setSound, sfx, soundOn } from './sfx.ts';

export function SaveScreen({ next }: { next: Screen }) {
  const { save, update, go, toast, resume } = useApp();
  const [stored, setStored] = useState(loadSave);
  const [, redraw] = useState(0);
  const [erase, setErase] = useState(false);
  const total = Object.values(save.collection).reduce((n, c) => n + c.count, 0);
  const sum = (s: typeof save) => `${s.badges.length} of ${gyms.length} seals, ${s.wins} won, ${s.losses} lost`;

  return (
    <div className="desk">
      <Panel style={{ position: 'absolute', left: 8, top: 8, width: 224, height: 70 }}>
        <Text width={208}>{game.text.save}</Text>
        <div className="col" style={{ gap: 4, marginTop: 7 }}>
          <Text>{`Now: ${sum(save)}`}</Text>
          <Text color="#5b6b62">{stored.kind === 'ok' ? `Stored: ${sum(stored.save)}` : stored.kind === 'broken' ? 'Stored: unreadable save' : 'Stored: nothing yet'}</Text>
          <div className="row gap">{gyms.map((g) => <i key={g.id} className="seal" style={{ background: save.badges.includes(g.id) ? g.badge.color : 'transparent' }} title={g.badge.name} />)}<Text font="tiny" color="#5b6b62">{`${total} cards owned`}</Text><span style={{ marginLeft: 'auto' }}><Money amount={save.money} /></span></div>
        </div>
      </Panel>
      <Panel style={{ position: 'absolute', left: 8, top: 84, width: 224, height: 68 }}>
        {erase
          ? <Menu key="erase" onBack={() => setErase(false)} items={[
            { label: 'Keep it', run: () => setErase(false) },
            { label: 'Erase the stored save', run: () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* storage is blocked */ } setStored(loadSave()); setErase(false); toast('Stored save erased.'); } },
          ]} />
          : <Menu key="main" onBack={() => go(next)} items={[
            { label: 'Save', run: () => { update((s) => s, true); sfx('save'); const now = loadSave(); setStored(now); if (now.kind === 'ok') toast('Saved.'); } },
            { label: 'Load stored save', run: () => { resume(); }, disabled: stored.kind !== 'ok' },
            { label: 'Erase stored save', run: () => setErase(true), disabled: stored.kind === 'empty' },
            { label: `Sound: ${soundOn() ? 'on' : 'off'}`, run: () => { setSound(!soundOn()); redraw((n) => n + 1); } },
            { label: 'Back', run: () => go(next) },
          ]} />}
      </Panel>
    </div>
  );
}
