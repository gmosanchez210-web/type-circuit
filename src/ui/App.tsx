import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { AppContext, type AppApi, type Screen } from './app-context.tsx';
import { game, overworld } from './content.ts';
import { DeckEditor } from './DeckEditor.tsx';
import { DuelScreen } from './duel/DuelScreen.tsx';
import { held, installKeyboard, press, type Key } from './input.ts';
import { Text } from './kit.tsx';
import { PackScreen } from './PackScreen.tsx';
import { SaveScreen } from './SaveScreen.tsx';
import { loadSave, SAVE_VERSION, writeSave, type Save } from './save.ts';
import { GymScreen } from './world/GymScreen.tsx';
import { Overworld } from './world/Overworld.tsx';
import { PreDuel } from './world/PreDuel.tsx';
import { Title } from './world/Title.tsx';

function freshSave(): Save {
  const deck = Object.fromEntries(game.starter.deck.map((e) => [e.card, e.count]));
  const collection = { ...deck };
  for (const e of game.starter.extras) collection[e.card] = (collection[e.card] ?? 0) + e.count;
  return {
    version: SAVE_VERSION, deck, collection, badges: [], pos: { ...overworld.spawn, facing: 'down' },
    seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, record: { wins: 0, losses: 0 },
  };
}

/** Largest scale that keeps every logical pixel a whole number of device pixels. Touch screens fill the width instead. */
function useScale() {
  const calc = () => {
    const pad = matchMedia('(pointer: coarse) and (orientation: portrait)').matches ? 190 : 0;
    const dpr = devicePixelRatio || 1;
    const raw = Math.min(innerWidth / 240, (innerHeight - pad) / 160);
    return Math.max(1, matchMedia('(pointer: coarse)').matches ? raw : Math.floor(raw * dpr) / dpr);
  };
  const [scale, set] = useState(calc);
  useLayoutEffect(() => {
    const on = () => set(calc());
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  return scale;
}

function Pad() {
  const bind = (key: Key) => ({
    onPointerDown: (e: PointerEvent) => { e.preventDefault(); held.add(key); press(key); },
    onPointerUp: () => held.delete(key), onPointerLeave: () => held.delete(key), onPointerCancel: () => held.delete(key),
  });
  return (
    <div className="pad" aria-hidden>
      <div className="dpad">{(['up', 'left', 'right', 'down'] as const).map((k) => <i key={k} className={k} {...bind(k)} />)}</div>
      <div className="ab"><i className="b" {...bind('b')}>B</i><i className="a" {...bind('a')}>A</i></div>
    </div>
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'title' });
  const [save, setSave] = useState<Save>(freshSave);
  const latest = useRef(save);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: string }[]>([]);
  const counter = useRef(0);
  const scale = useScale();
  useEffect(installKeyboard, []);

  const toast = useCallback<AppApi['toast']>((message, tone = 'info') => {
    const id = ++counter.current;
    setToasts((t) => [...t.slice(-1), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);
  const api = useMemo<AppApi>(() => {
    const put = (s: Save) => { latest.current = s; setSave(s); };
    return {
      save, toast, go: setScreen,
      update(change, persist) {
        put(change(latest.current));
        if (persist && !writeSave(latest.current)) toast('This browser blocked saving.');
      },
      newGame() { put(freshSave()); setScreen({ name: 'overworld' }); },
      resume() {
        const r = loadSave();
        if (r.kind !== 'ok') return false;
        put(r.save);
        setScreen({ name: 'overworld' });
        return true;
      },
    };
  }, [save, toast]);

  const view = () => {
    switch (screen.name) {
      case 'title': return <Title />;
      case 'overworld': return <Overworld />;
      case 'gym': return <GymScreen key={screen.gymId} gymId={screen.gymId} result={screen.result} />;
      case 'preduel': return <PreDuel gymId={screen.gymId} />;
      case 'duel': return <DuelScreen key={screen.seed} gymId={screen.gymId} difficulty={screen.difficulty} seed={screen.seed} />;
      case 'pack': return <PackScreen cards={screen.cards} next={screen.next} />;
      case 'deck': return <DeckEditor next={screen.next} />;
      case 'save': return <SaveScreen next={screen.next} />;
    }
  };
  return (
    <AppContext.Provider value={api}>
      <div className="shell">
        <div className="screen" style={{ width: 240 * scale, height: 160 * scale }}>
          <main className="stage" style={{ transform: `scale(${scale})` }}>
            <div className="view" key={screen.name}>{view()}</div>
            <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}><Text width={180}>{t.message}</Text></div>)}</div>
          </main>
        </div>
        {(screen.name === 'overworld' || screen.name === 'gym') && <Pad />}
      </div>
    </AppContext.Provider>
  );
}
