/** npm run replay:record -- [--seed 7] [--gym 1] [--tier 1] [--out examples/duel-gym1.json] : AI against AI. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { applyAction, createGame, decide, expandDeck, hashState, newReplay } from '../src/engine/index.ts';
import { loadContent } from './load-content.ts';

const { values } = parseArgs({ options: { seed: { type: 'string', default: '7' }, gym: { type: 'string', default: '1' }, tier: { type: 'string', default: '1' }, out: { type: 'string' } } });
const out = values.out ?? `examples/duel-gym${values.gym}.json`;
const { ctx, game, gyms, decks } = loadContent();
const deck = decks.find((d) => d.id === gyms.find((g) => g.slot === Number(values.gym))?.decks[Number(values.tier) - 1]);
if (!deck) throw new Error(`No gym in slot ${values.gym}`);

const replay = newReplay(Number(values.seed), expandDeck(game.starter.deck), expandDeck(deck.cards));
let state = createGame(ctx, replay.seed, replay.deckA, replay.deckB);
while (state.phase !== 'over') {
  const action = decide(ctx, state, deck.difficulty);
  const r = applyAction(ctx, state, action);
  if (!r.ok) throw new Error(r.message);
  replay.actions.push(action);
  state = r.state;
}
replay.hash = hashState(state);
mkdirSync(dirname(out), { recursive: true });
const { actions, ...head } = replay;
writeFileSync(out, `${JSON.stringify(head).slice(0, -1)},"actions":[\n${actions.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`);
console.log(`Wrote ${out}: ${actions.length} actions, ${state.turn} turns, winner ${state.winner}, hash ${replay.hash}`);
