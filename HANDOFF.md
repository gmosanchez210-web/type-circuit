# HANDOFF

`schemaVersion`: **1** for content and replays (`SCHEMA_VERSION` in `src/content/schema.ts`). Save data is separate, currently **4** (`src/ui/save.ts`).

## Milestones
| | Status |
|---|---|
| M0 Scaffold, rules, schemas | Done |
| M1 First seed set: 40 cards, 2 gyms | Done |
| M2 Engine and 20 effect ops | Done |
| M3 Leader AI (3 difficulties) and replays | Done |
| M4 Importer, content check, generated art | Done |
| M5 Screens | Done |
| M6 Verification and docs | Done |
| M7 Content pass: 160 cards in 4 sets, 8 types plus a wildcard, 25 ops, 20 keywords, 8 gyms, 24 leader decks, rival arc, seed import audit | Done |
| M8 Economy: coins, packs with pity, 8 shops, orders, several decks, collection, 10 modern ops, 12 cards, 10 challenge decks | Done |

## Repo map
| Path | What is there |
|---|---|
| `content/*.json` | Every name, text, type, gym, deck, map and dialogue line |
| `content/schema/` | JSON Schemas generated from `src/content/schema.ts` (zod). Never edit by hand |
| `src/engine/` | Pure rules engine. `game.ts` actions and legality, `steps.ts` turn flow, `queries.ts` stats and damage, `review.ts` blocks unknown cards, `ai.ts`, `replay.ts` |
| `src/engine/effects/` | One file and one test per op, registered in `index.ts` |
| `src/economy/` | Pure money, pack, shop and order rules. `economy.ts` functions, `state.ts` the save fields they own |
| `src/art/` | Art key resolver and the placeholder generator |
| `src/ui/` | React screens. `kit.tsx` has the card frame and shared parts, `font.ts` the two bitmap fonts |
| `scripts/` | Importer, content check, replay tools, generators |
| `public/art/` | `manifest.json`, tiles and splash |
| `examples/` | A recorded duel and a sample import file |

## Art keys
Cards, leaders, tiles and the splash only ever name a key. `src/art/resolve.ts` looks it up in `public/art/manifest.json`:

1. Key present: use that file, a path relative to `public/`, e.g. `"art:card:crocklet": "art/cards/crocklet.svg"`.
2. Key missing, or the value is a remote URL: draw a deterministic SVG placeholder with the key printed on it.

Ratios: card 63:88 (full card; the frame draws on top, so keep the top and bottom 14 of 88 units calm), leader 1:1, tile 1:1 (16x16), splash 16:9.
The manifest is bundled at build time, so nothing is fetched at runtime. Dev hot-reloads it; a deployed site needs a rebuild.
`artUrl` on imported cards only records the source. The game never loads it.

### Placeholder slots still to fill (203)
Leaders: `art:leader:1` to `art:leader:8`. Rival: `art:leader:9`. Shopkeepers: `art:leader:10` to `art:leader:17`

Cards: one `art:card:<id>` for each of the 186 ids in the `content/cards*.json` files. List them with `node -p "require('./content/cards.json').map(c=>c.artKey).join('\n')"`.

Already mapped to generated SVG: `art:splash:title` and `art:tile:1` to `art:tile:37`.

## Ops: implemented vs manual
"Importer" says whether `import-tcg.mjs` can produce the op from card text.

| Op | Keyword | Engine | Seed cards | Importer |
|---|---|---|---|---|
| `attachFromDiscard` | Salvage | Implemented | 8 | onto the creature itself. Not from a trainer |
| `benchSnipe` | Skip Shot | Implemented | 9 | yes |
| `coinFlip` | Gamble | Implemented | 19 | one flip, or N coins for damage. Not N coins for other effects |
| `cureStatuses` | Mend | Implemented | 2 | yes |
| `damage` |  | Implemented | 15 | "N more damage" on a flip, recoil. Not direct damage from abilities |
| `damagePerCounter` | Grudge | Implemented | 9 | yes |
| `damagePerEnergy` | Stoke | Implemented | 4 | yes |
| `discardEnergy` | Vent | Implemented | 11 | yes |
| `draw` | Scout | Implemented | 19 | yes |
| `failAttack` | Whiff | Implemented | 5 | yes |
| `flipUntilTails` | Gamble | Implemented | 3 | yes |
| `gust` | Summons | Implemented | 9 | yes |
| `heal` | Mend | Implemented | 9 | yes |
| `inflictStatus` | Afflict | Implemented | 20 | yes |
| `noWeakness` | Aura | Implemented | 3 | yes |
| `oncePerTurnAbility` | Routine | Implemented | 7 | yes, if the inner text maps |
| `passiveAbility` | Aura | Implemented | 7 | flat damage reduction on itself only |
| `prizeValue` | Bounty | Implemented | 2 | **no** for "1 more Prize card". The "takes N Prize cards" rule does set the card field |
| `retreatLock` | Anchor | Implemented | 9 | yes |
| `searchDeck` | Scout | Implemented | 10 | basics, creatures, basic Energy. Not Stage 1, Item or Tool searches |
| `shield` | Brace | Implemented | 10 | attacks. Not trainers |
| `stadium` | Grounds | Implemented | 7 | **no** |
| `switchSelf` | Sidestep | Implemented | 8 | yes |
| `tool` | Kit | Implemented | 5 | extra HP, extra attack damage. Not retreat or damage reduction |
| `triggeredAbility` | Reflex | Implemented | 6 | **no** |
| `ace_spec` | Solo | Implemented | 2 | yes, from the "more than 1 ... in your deck" rule |
| `coin_multi` | Gamble | Implemented | 1 | maps to `flipUntilTails`, same effect |
| `damage_per_bench` | Crowd | Implemented | 2 | yes, for one side. Not "both" |
| `hand_reset` | Rally | Implemented | 1 | plain form yes. The comeback condition is manual |
| `mega_end_turn` | Unbound | Implemented | 1 | **no** |
| `prize_take_extra` | Bounty | Implemented | 1 | **no** |
| `recycle_item` | Recycle | Implemented | 1 | **no** |
| `stadium_damage_mod` | Grounds | Implemented | 1 | **no** |
| `tera_bench_immune` | Glazed | Implemented | 2 | yes |
| `tool_damage_bonus` | Kit | Implemented | 1 | maps to `tool` without a condition. "Worth 2 or more" is manual |
| `attack_lock` | Seal Lock | Implemented | 1 | yes |
| `pierce` | Flue Shot | Implemented | 1 | yes |
| `draw_until` | Top Up | Implemented | 1 | yes |
| `damage_if` | Payoff | Implemented | 1 | yes |
| `damage_reduce_next` | Dampen | Implemented | 1 | yes |
| `mill` | Bury | Implemented | 1 | yes |
| `return_self` | Slink Back | Implemented | 1 | yes |
| `prize_damage` | Tolls | Implemented | 1 | yes |
| `heal_each` | Mend All | Implemented | 1 | yes |
| `discard_tools` | Strip | Implemented | 1 | yes |
| `energy_grab` | Retrieve | Implemented | 1 | yes |
| `bench_all` | Shower | Implemented | 1 | yes |
| `discard_stadium` | Clear Weather | Implemented | 1 | yes |
| `foe_reset` | Reshuffle | Implemented | 1 | yes |
| `manual` | | **Blocks play** | 0 | Anything not recognised |

A card with `manual`, an unknown op, bad params, or text without effect data cannot be played. The attempt shows a "needs review" toast and adds a log line saying why. `damage` has no keyword because it is plain damage.

Measured with `npm run audit:seed`, which prints every seed card in the importer's input format, imports it and compares the effects. Results are in `seed-import-report.md`: 166 of 203 texts map, 37 fall to manual, none map wrongly. Fully manual keywords: Grounds, Reflex, Bounty, Unbound, Rally, Recycle.

## Importing cards
```
npm run import -- cards.json --types types-map.json
```
- Writes `content/cards.imported.json` and `import-report.md`. The game loads every `content/cards*.json`.
- **Add the types first.** Cards whose types are not in `content/types.json` are blocked. Add them there, or rename with `--types`, e.g. `{ "SourceName": "my-type" }`. The report lists what is missing.
- Add each imported set id to `content/sets.json` if it should appear in boosters. New cards also have to be in a deck or the starter collection to show up in the editor.
- Clearing a manual card: replace the `manual` effect with real ops, or add an op (new file, new test, one line in `effects/index.ts`).
- `damage` is a number plus optional `damageText` for forms like `20x`. The internal format also adds `trainerType`, `effects`, `rarity`, `setId`, `number` and attack/ability names to the brief's field list, since the rules need them.

## Replay format
```json
{ "schemaVersion": 1, "seed": 1, "deckA": ["60 card ids"], "deckB": ["60 card ids"], "actions": [{ "type": "endTurn" }], "hash": "16 hex digits" }
```
`npm run replay file.json` rebuilds the duel and exits 1 if the hash differs. The hash covers everything except log wording. Changing a card, a rule or RNG order changes hashes: re-record `examples/duel-gym1.json` with `npm run replay:record`. AI choices are recorded as plain actions, so tuning the AI does not break old replays.

## Decisions to confirm
- `kind: "pokemon"` is kept because the brief specifies it. It is a format literal in card JSON, spelled once in code. To rename it, change `CREATURE_KIND`, the importer and the card data.
- Whoever goes first may attack on turn 1, since the brief lists no ban. Set `rules.firstTurnAttack` to `false` in `content/game.json` to change it.
- Halls open in order, 1 to 8. Edit `requires` in `content/gyms.json`.
- `mega_end_turn`: attacks already end the turn in this game, so the flag has a `when: "evolve"` mode that also ends the turn on evolving. The seed card uses it.
- One-per-deck cards share one limit: a deck may hold 1 in total, not 1 of each.
- Challenge decks (one per modern op, `challenges` in `gyms.json`) open with the hall's seal and are not part of the 1 to 3 ladder.
- Each leader's deck 1 gives the seal. Deck 2 needs deck 1 beaten, deck 3 needs deck 2. AI difficulty belongs to the deck (`leaderDecks.json`).
- If both sides win at once, the side meeting more win conditions wins; otherwise it is a draw and counts as neither a win nor a loss.

## Economy
Everything below lives in `content/economy.json`. No price, odd or payout is in code. `validate:content` rejects odds that do not add up to 1, packs that sell back for more than they cost, singles that can be flipped for profit, and rarities without a value.

| Rule | Now | Field |
|---|---|---|
| Card value | common 10, uncommon 25, rare 60, holo 120, ultra 300, secret 600 | `rarityValue`, single cards in `cardValue` |
| Shop pays | 40% of value, 70% if the shop wants it | `sell` |
| Shop charges | value x markup (1.1 to 1.25) | `shops[].markup` |
| Order desk | value x 1.5, paid up front, arrives after 1 more win | `shops[].orderMarkup`, `orderDelay` |
| Energy | 10 for 30, always in stock for a shop's two types | `energyBundle` |
| Pack | 100 coins: 3 commons, 1 uncommon, 1 hit | `packs[].price`, `slots` |
| Hit odds | rare 60%, holo 27%, ultra 10%, secret 3% | `packs[].hitOdds` |
| Pity | the 10th pack without an ultra or better is guaranteed one. Counted per pack type | `packs[].pityEvery` |
| Shelf | 8 singles: 5 from the shop's types, 3 of anything. New after every win | `stock` |
| Wanted cards | 3 per shop, 6x likelier if you own two or more | `stock.wantOwned`. The first shipment uses `shops[].wants` |

| Payout | Coins |
|---|---|
| First win against any deck | 250 |
| Rematch easy / normal / hard | 60 / 100 / 150 |
| From win 3 in a row | +25% |
| Starting money | 150 |

- **Deck reserve:** selling never goes below the most copies any saved deck uses (4 at most, 1 for one-per-deck cards). Basic energy cannot be sold. "Sell all dupes" also keeps 2 of each (`keepCopies`).
- **Orders** only list cards you have seen: owned, on a shelf you visited, or played against you.
- **Pull log:** the save keeps the last 100 packs as `{ packId, rng, pity, cards }`. `verifyPull` re-opens one and compares. The Collection screen can download it.
- **Leader difficulty** rises with seals held: `bossScaling` in `content/game.json` sets a minimum and never lowers a deck's own level.

### Retune a pack
One edit in `content/economy.json`. To make ultras twice as common, change that pack's odds and keep the total at 1:
```json
"hitOdds": { "rare": 0.5, "holo": 0.27, "ultra": 0.2, "secret": 0.03 }
```
Run `npm run check`. The shop screen shows the new odds by itself.

### First hour: a 20-minute checklist
1. New game. Walk to the striped window beside hall 1 and visit the shop. You have 150 coins.
2. **Sell a dupe at a wanted shop:** on the Sell tab, the starter collection has 3 spare copies of this shop's first wanted card. Sell one at 70%.
3. **Pack 1:** open one pack. Watch the hit slot and the pity bar.
4. **Duel 1, beat gym 1:** beat the leader's first deck. You get the seal, 250 coins and a new shipment.
5. **Pack 2:** use "Open a pack" on the result screen. Sell a dupe from the reveal.
6. **Buy a single:** pick one from the new shelf that fits your deck, then add it in the deck editor.
7. **Order a card:** on the Orders tab, order something the leader played against you.
8. **Duel 2:** a rematch, or the leader's second deck. Your order arrives if you win.
9. **Pack 3, then duel 3:** a third win in a row pays the streak bonus.

## Content rules
- Card text is written from the effects by `scripts/card-text.ts`, and `validate:content` fails if a seed card's text and effects disagree. After changing effects, copy the expected text from the error message.
- Weakness and resistance come from the chart in `types.json` unless a card states its own.
- A hall's rival stands two tiles left of and one below the leader; keep that tile clear.
- Dialogue: `win[0]` is reused alone for later wins, so it must make sense by itself.

### Balance snapshot
Win rate of a normal-level AI playing the unmodified starter deck, 40 duels each. A guide, not a promise about human players.

| Hall | Deck 1 | Deck 2 | Deck 3 |
|---|---|---|---|
| 1 | 93% | 65% | 43% |
| 2 | 90% | 28% | 3% |
| 3 | 73% | 10% | 0% |
| 4 | 75% | 23% | 13% |
| 5 | 60% | 20% | 0% |
| 6 | 55% | 18% | 3% |
| 7 | 55% | 13% | 8% |
| 8 | 38% | 25% | 18% |

## Next steps
1. TODO(M9): Art for 186 seed cards (done in M14: real Mega Evolution scans via `npm run art:cards`; leaders, rival and shopkeepers are art:leader:1..17). Portraits do not match the map sprites.
2. TODO(M9): Teach the importer the manual phrases, starting with stadiums and "when you play this to evolve" triggers. The second needs an optional ("you may") prompt in the engine first.
3. TODO(M9): Duels against the rival. She has a story but no deck.
4. TODO(M9): Sound, starting with the pack tear, the hit reveal and coins.
5. TODO(M9): Rename and copy saved decks. (Done in M12.)

## M9-M13: ops waves 3-5, rival duels, sound, music, portraits, splash + packs

- Ops (pass 3, M9/M10): attack_lock, pierce, draw_until, damage_if, damage_reduce_next, mill, return_self. Seed cards in content/cards.m9.json (Cinderlock, Sootveil) and content/cards.m10.json (Stokewisp, Emberjack, Chokeflue, Gutter Scrape, Slipfox). Challenge deck marl-c3 "Gutter Draft" on the Firing Floor.
- Ops (pass 4, M12): prize_damage, heal_each, discard_tools, energy_grab. Seed cards in content/cards.m12.json (Tollwick, Warm Cloth, Tatterwing, Second Draught).
- Ops (pass 5, M13): bench_all, discard_stadium, foe_reset. Seed cards in content/cards.m13.json (Ashfall, Grounds Sweep, Cold Audit). Challenge deck isolde-c2 "Slack Water" on Sluice Hall.
- Importer: passes 3-5 add 21 wording rules (named/all attack locks, pierce, top-ups, damage conditions, dampen, mill, recall, bench-all, discard a Stadium, opponent hand shuffle, "switch with 2 of", "one of your Benched"). Registry is 49 ops; seed set is 186 cards; audit reads 166 of 203 texts mapped, 37 manual, 0 wrong.
- Rival duels: juno-1 Practice Partner (easy), juno-2 Live Circuit (normal), juno-3 Final Spark (hard) are challenge decks on The Old Rows, The Powerhouse and The Unlit Hall, open once that hall seal is held. PreDuel shows the rival portrait for deck ids starting with her prefix.
- Deck editor: Rename this deck and Copy this deck (pure helpers in src/ui/deck-ops.ts, tested). Copy stops at the three-deck cap.
- Sound: 12 cues in public/audio/sfx-<cue>.mp3 played through src/ui/sfx.ts; mute switch in the Save screen. Music: public/audio/music-world.mp3 and music-duel.mp3 looped by src/ui/music.ts (title and save are silent).
- Art: art:leader:1..9 (leaders + rival) and art:leader:10..17 (shopkeepers) now point at generated portraits; art:splash:title -> art/splash.png; art:pack:<packId> -> art/packs/<packId>.png (new artKey family, schema regenerated).
- TODO(M14): the rival has no door of her own; more pass-6 wording (optional "you may" prompts, prevent-all-from-basic); music for shop/boss; 186 card-placeholder slots remain.

## M14: real card art for the whole seed set (no generated images)

- New pipeline: `scripts/import-tcg-art.ts` (pure: matching, crop math, PNG decode/resample/encode) + `scripts/import-tcg-art-scan.ts` (`npm run art:cards`). It reads every `content/cards*.json`, pulls the current Mega Evolution block from TCGdex (me01, me02, me02.5, me03, me04, me05, me06, 30th, mee, mep), and gives each of the 186 seed cards its own real card: same type + stage for creatures, same trainer type for trainers, the eight themed Energies for energy.
- Each scan (600x825) is cropped to the 63:88 face — the illustration window for regular cards, the full face for full-art rarities — area-resampled to 189x264 and written to `public/art/cards/<id>.png`. `public/art/card-art.json` records the match (tcgId, name, setId, art path); `public/art/manifest.json` carries `art:card:<id>` for all 186.
- No generated image is used for a card face any more; the random CC0-style fallback in `src/art/placeholder.ts` stays as the safety net for imported cards that have no art yet.
- Tests: `scripts/import-tcg-art.test.ts` (matching rules, determinism, no reuse, crop stays on the scan and keeps 63:88, PNG round trip, and that the committed map + files + manifest agree for all 186).
- To re-run: `npm run art:cards` (scans cache in the OS temp folder, so a second run is offline).


## M15: pass 6 ops, rival's own door, map-face sprites, shop/rival music

- Ops (pass 6): prevent (no attack damage next turn, or only from Basic attackers), foe_discard (random card out of the opposing hand), energy_move (move Energy to a benched ally); pierce grew a scope: all | effects | wr | resist. Registry is 52 ops; seed set is 190 cards (content/cards.m15.json: Cinderquill, Harbormoth, Slypin, Tideferry). Challenge deck isolde-c3 "Cold Ledger" (60 cards, hard) on Sluice Hall.
- Importer pass 6: 15 wording rules added (three pierce scopes, prevent x2 and its coin-flip form, "you may draw until", random discard, move Energy, hand reset outside trainers, evolve-trigger draw x2, "once during your turn, you may use this Ability", "Before doing damage, discard all Tools", generic Item/Supporter/Tool/Stadium/Energy search). Mega Evolution ex cards now import with prizeValue 3 (two printed prize rules; the later wins), ex/MEGA/Tera subtype tags no longer block a card, the tool-attach line is boilerplate on creatures too, and "discard the top card" without a number maps to mill.
- Live Mega Evolution measurement (1,311 cards, 9 sets, run on the build machine): 453 ready to play (was 394), 1,036 unmapped texts (was 1,310). Seed audit: 175 of 207 texts map, 32 manual, 0 wrong.
- Rival's own door: game.json rival.door {x:14,y:18} on the harbour ring. Stepping on it, or pressing A facing it, opens src/ui/world/RivalGate.tsx. Her decks open at 3, 5 and 8 seals; each duel runs through the host hall so rewards and cleared tracking still work.
- Map sprite pass: src/ui/world/MapFace.tsx draws a portrait cropped to the head as a pixel map sprite. Leaders and the rival in halls, the rival on her door, and a 10px keeper face in each shop window now match their portrait.
- Music: public/audio/music-shop.mp3 (40s loop) plays in shops and in rival duels (music.ts trackFor(name, boss)); title and save stay silent.
- First-hour check on real content (starter deck, AI both seats): starter beats marl-1 20/20, isolde-1 18/20, juno-1 19/20, juno-2 10/20, juno-3 10/20; three first clears = 900 coins = nine packs. isolde-c3 (hard) beat marl-2 8/12.
- npm run check: 204 tests pass, lines 100%, functions 100%, content check passed, build passed.
- TODO(M16): optional "you may" choice prompts; more live wordings (per-Pokemon energy attach, damage from last turn, "if this Pokemon would be knocked out" coin saves); rival's art on her own map tile instead of a face crop.
