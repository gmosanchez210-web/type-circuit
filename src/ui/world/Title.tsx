import { useMemo, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { art, game } from '../content.ts';
import { layout } from '../font.ts';
import { INK, Menu, PAPER, Panel, Text } from '../kit.tsx';
import { loadSave } from '../save.ts';
import './world.css';

/** The game name in the body font, tripled, with a one-step outline and drop. */
function Logo({ text, scale = 3 }: { text: string; scale?: number }) {
  const { d, width, height } = useMemo(() => layout([text], 'body'), [text]);
  const around = [-1, 0, 1].flatMap((x) => [-1, 0, 1, 2].map((y) => [x, y]));
  return (
    <svg width={(width + 2) * scale} height={(height + 3) * scale} viewBox={`-1 -1 ${width + 2} ${height + 3}`} shapeRendering="crispEdges" aria-hidden>
      {around.map(([x, y]) => <path key={`${x}${y}`} d={d} fill={INK} transform={`translate(${x} ${y})`} />)}
      <path d={d} fill="#e3b23c" transform="translate(0 .3334)" /><path d={d} fill={PAPER} />
    </svg>
  );
}

export function Title() {
  const { newGame, resume, toast } = useApp();
  const [stored] = useState(loadSave);
  const [asking, setAsking] = useState(false);
  const question = stored.kind === 'broken'
    ? "Your saved game can't be read. If you start over and save, it will be replaced."
    : 'You have a saved game. Starting over replaces it the next time you save.';
  return (
    <div className="wtitle">
      <img src={art('art:splash:title')} alt="" />
      <div className="name"><h1 className="sr">{game.title}</h1><Logo text={game.title} /></div>
      <div className="tag"><Text font="tiny" color={PAPER}>{game.tagline}</Text></div>
      {asking ? (
        <Panel key="ask" style={{ position: 'absolute', left: 40, bottom: 17, width: 160 }}>
          <Text width={144}>{question}</Text>
          <Menu style={{ marginTop: 5 }} onBack={() => setAsking(false)} items={[{ label: 'Go back', run: () => setAsking(false) }, { label: 'Start over', run: newGame }]} />
        </Panel>
      ) : (
        <Panel key="menu" style={{ position: 'absolute', left: 80, bottom: 17, width: 80, padding: 6 }}>
          <Menu items={[
            ...(stored.kind === 'ok' ? [{ label: 'Continue', run: () => { if (!resume()) toast("That save can't be loaded."); } }] : []),
            { label: 'New game', run: () => (stored.kind === 'empty' ? newGame() : setAsking(true)) },
            ...(stored.kind === 'ok' ? [] : [{ label: 'Continue', run: () => {}, disabled: true }]),
          ]} />
        </Panel>
      )}
      {stored.kind === 'broken' && !asking && <span style={{ position: 'absolute', left: 50, right: 50, bottom: 58, padding: 3, background: '#a32b1c', display: 'grid', placeItems: 'center' }}><Text font="tiny" color={PAPER}>Saved game can't be read</Text></span>}
    </div>
  );
}
