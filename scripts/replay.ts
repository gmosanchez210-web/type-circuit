/** npm run replay file.json : plays a recorded duel back and checks the final state hash. */
import { readFileSync } from 'node:fs';
import { runReplay, type Replay } from '../src/engine/index.ts';
import { loadContent } from './load-content.ts';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run replay <file.json>');
  process.exit(1);
}
try {
  const replay = JSON.parse(readFileSync(file, 'utf8')) as Replay;
  const { state, hash, matches } = runReplay(loadContent().ctx, replay);
  const winner = state.winner === null ? 'unfinished' : state.winner === 'draw' ? 'draw' : `player ${state.winner === 0 ? 'A' : 'B'}`;
  console.log(`seed     ${replay.seed}`);
  console.log(`actions  ${replay.actions.length}`);
  console.log(`turns    ${state.turn}`);
  console.log(`winner   ${winner}${state.winReason ? ` (${state.winReason})` : ''}`);
  console.log(`hash     ${hash}`);
  if (matches === false) {
    console.error(`MISMATCH recorded hash was ${replay.hash}. Card data or engine rules changed since it was recorded.`);
    process.exit(1);
  }
  console.log(matches === null ? 'No recorded hash to compare.' : 'OK       matches the recorded hash');
} catch (e) {
  console.error(`Replay failed: ${(e as Error).message}`);
  process.exit(1);
}
