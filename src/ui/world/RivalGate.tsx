import { useEffect, useRef } from 'react';
import { useApp } from '../app-context.tsx';
import { art, game, gyms, leaderDecks } from '../content.ts';
import { Menu, PAPER, Text } from '../kit.tsx';
import './world.css';

/** The rival's own door: her three decks, each opening at a seal milestone. No seal is at stake, coins still are. */
export function RivalGate() {
  const { save, go, toast } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const seals = save.badges.length;
  const beaten = save.cleared.filter((id) => id.startsWith('juno-')).length;
  useEffect(() => { root.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, []);
  const make = (deckId: string, need: number) => () => {
    const deck = leaderDecks.find((d) => d.id === deckId);
    const host = gyms.find((g) => g.challenges.includes(deckId));
    if (seals < need) return toast(`${deck?.name ?? deckId} opens at ${need} seals.`);
    if (!deck || !host) return toast('That deck is not ready yet.');
    go({ name: 'duel', gymId: host.id, deckId, seed: save.seed });
  };
  return (
    <div className="versus" ref={root}>
      <div className="head"><Text color={PAPER}>{game.rival.name.toUpperCase() + "'S DEN"}</Text><Text font="tiny" color={PAPER}>{`${seals} of 8 seals`}</Text></div>
      <div style={{ position: 'absolute', left: 6, top: 20, width: 70, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ width: 52, height: 52, padding: 2, background: 'var(--ink)' }}><img src={art(game.rival.art)} width={48} height={48} alt="" /></div>
        <Text>{game.rival.name}</Text>
        <Text font="tiny">{`${beaten} of ${game.rival.decks.length} decks beaten`}</Text>
      </div>
      <div style={{ position: 'absolute', left: 82, right: 6, top: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Text font="tiny" width={150}>Three decks behind this door. A win still pays coins.</Text>
        <Menu items={[
          ...game.rival.decks.map(({ deck, seals: need }) => {
            const d = leaderDecks.find((x) => x.id === deck);
            return { label: seals >= need ? (d?.name ?? deck) : `${d?.name ?? deck} (${need} seals)`, run: make(deck, need) };
          }),
          { label: 'Back', run: () => go({ name: 'overworld' }) },
        ]} onBack={() => go({ name: 'overworld' })} />
      </div>
    </div>
  );
}
