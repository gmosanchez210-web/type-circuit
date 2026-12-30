# Seed import audit

Every seed card, printed in the importer's input format, imported, and compared with its real effects. Regenerate with `npm run audit:seed`.

- Cards: 186. Fully mapped: 149. At least one manual text: 37
- Texts with effects: 203. Mapped: 166. Manual: 37. Wrong: 0

These cards all play correctly in the game. "Manual" means the importer would not recognise the same wording on a real card.

## By keyword

| Keyword | Ops | Texts | Manual | Importer |
|---|---|---|---|---|
| Grounds | `stadium`, `stadium_damage_mod` | 8 | 8 | **Manual** |
| Reflex | `triggeredAbility` | 6 | 6 | **Manual** |
| Bounty | `prizeValue`, `prize_take_extra` | 3 | 3 | **Manual** |
| Unbound | `mega_end_turn` | 1 | 1 | **Manual** |
| Rally | `hand_reset` | 1 | 1 | **Manual** |
| Recycle | `recycle_item` | 1 | 1 | **Manual** |
| Kit | `tool`, `tool_damage_bonus` | 6 | 3 | Partly manual |
| Crowd | `damage_per_bench` | 2 | 1 | Partly manual |
| Solo | `ace_spec` | 2 | 1 | Partly manual |
| Aura | `passiveAbility`, `noWeakness` | 10 | 4 | Partly manual |
| Salvage | `attachFromDiscard` | 8 | 3 | Partly manual |
| Scout | `draw`, `searchDeck` | 29 | 10 | Partly manual |
| (plain damage) | `damage` | 16 | 3 | Partly manual |
| Routine | `oncePerTurnAbility` | 7 | 1 | Partly manual |
| Brace | `shield` | 10 | 1 | Partly manual |
| Afflict | `inflictStatus` | 21 | 1 | Partly manual |
| Gamble | `coinFlip`, `flipUntilTails`, `coin_multi` | 23 | 1 | Partly manual |
| Stoke | `damagePerEnergy` | 4 | 0 | Maps |
| Grudge | `damagePerCounter` | 9 | 0 | Maps |
| Whiff | `failAttack` | 5 | 0 | Maps |
| Vent | `discardEnergy` | 11 | 0 | Maps |
| Mend | `heal`, `cureStatuses` | 11 | 0 | Maps |
| Skip Shot | `benchSnipe` | 9 | 0 | Maps |
| Anchor | `retreatLock` | 9 | 0 | Maps |
| Sidestep | `switchSelf` | 8 | 0 | Maps |
| Summons | `gust` | 9 | 0 | Maps |
| Glazed | `tera_bench_immune` | 2 | 0 | Maps |
| Seal Lock | `attack_lock` | 1 | 0 | Maps |
| Flue Shot | `pierce` | 1 | 0 | Maps |
| Top Up | `draw_until` | 1 | 0 | Maps |
| Payoff | `damage_if` | 1 | 0 | Maps |
| Dampen | `damage_reduce_next` | 1 | 0 | Maps |
| Bury | `mill` | 1 | 0 | Maps |
| Slink Back | `return_self` | 1 | 0 | Maps |
| Tolls | `prize_damage` | 1 | 0 | Maps |
| Mend All | `heal_each` | 1 | 0 | Maps |
| Strip | `discard_tools` | 1 | 0 | Maps |
| Retrieve | `energy_grab` | 1 | 0 | Maps |
| Shower | `bench_all` | 1 | 0 | Maps |
| Clear Weather | `discard_stadium` | 1 | 0 | Maps |
| Reshuffle | `foe_reset` | 1 | 0 | Maps |

## Every manual text

| Card | Where | Ops | Text |
|---|---|---|---|
| Fogstag | ability: Clearing | `triggeredAbility`, `draw` | When you play this creature from your hand to evolve 1 of your creatures, draw 2 cards. |
| Bogbastion | ability: Sucking Mud | `passiveAbility` | Your opponent's Active creature pays 1 more Energy to retreat. |
| Gearling | attack: Claim Check | `prizeValue` | If your opponent's Active creature is Knocked Out this turn, take 1 more Prize card. |
| Ash Scoop | item | `attachFromDiscard` | Attach a Basic Energy card from your discard pile to your Active creature. |
| Loose Change | item | `coinFlip`, `draw` | Flip 2 coins. For each heads, draw a card. |
| Slag Yard | stadium | `stadium` | The attacks of all Kiln creatures do 10 more damage (before applying Weakness and Resistance). |
| Still Basin | stadium | `stadium` | All creatures pay 1 less Energy to retreat. |
| Saggerhorn | ability: Heat Soak | `triggeredAbility`, `damage` | When this creature is damaged by an attack, do 10 damage to the Attacking creature. |
| Nettlemane | ability: Stinging Coat | `triggeredAbility`, `inflictStatus` | When this creature is damaged by an attack, your opponent's Active creature is now Poisoned. |
| Masonjay | ability: Foreman | `passiveAbility` | The attacks of your Quarry creatures do 10 more damage to your opponent's Active creature (before applying Weakness and Resistance). |
| Parcelot | attack: Drop Off | `searchDeck` | Search your deck for an Item card, reveal it, and put it into your hand. Then, shuffle your deck. |
| Foreman Greta | supporter | `attachFromDiscard`, `draw` | Attach a Basic Energy card from your discard pile to your Active creature. Draw 2 cards. |
| Windbreak | stadium | `stadium` | All Orchard creatures get +20 HP. |
| Cut Face | stadium | `stadium` | All Quarry creatures take 10 less damage from attacks (after applying Weakness and Resistance). |
| Tailorhound | ability: Measure Twice | `triggeredAbility`, `draw` | When you play this creature from your hand to evolve 1 of your creatures, draw 2 cards. |
| Toolbox Ticket | item | `searchDeck` | Search your deck for a Tool card, reveal it, and put it into your hand. Then, shuffle your deck. |
| Sandbag Wall | item | `shield` | During your opponent's next turn, your Active creature takes 30 less damage from attacks (after applying Weakness and Resistance). |
| Scout Petra | supporter | `searchDeck` | Search your deck for up to 2 Stage 1 creatures, reveal them, and put them into your hand. Then, shuffle your deck. |
| Live Rail | stadium | `stadium` | The attacks of all Dynamo creatures do 10 more damage (before applying Weakness and Resistance). |
| Quick Laces | tool | `tool` | The creature this card is attached to pays 2 less Energy to retreat. |
| Carillion | ability: Overtone | `passiveAbility` | The attacks of your Belfry creatures do 10 more damage to your opponent's Active creature (before applying Weakness and Resistance). |
| Campanarch | ability: Call to Order | `triggeredAbility`, `draw` | When you play this creature from your hand to evolve 1 of your creatures, draw 3 cards. |
| Bellwether | ability: Steady Lead | `passiveAbility` | Your Belfry creatures get +10 HP. |
| Nocturnarch | ability: Creeping Dark | `oncePerTurnAbility`, `damage` | Once during your turn, you may do 10 damage to your opponent's Active creature. |
| Barrowight | ability: Ill Will | `triggeredAbility`, `damage` | When this creature is damaged by an attack, do 20 damage to the Attacking creature. |
| Snufferfly | attack: Put Out | `prizeValue` | If your opponent's Active creature is Knocked Out this turn, take 1 more Prize card. |
| Evensong Tower | stadium | `stadium` | All Belfry creatures get +20 HP. |
| Lights Out | stadium | `stadium` | The attacks of all Hollow creatures do 10 more damage (before applying Weakness and Resistance). |
| Lead Boots | tool | `tool` | The creature this card is attached to takes 10 less damage from attacks (after applying Weakness and Resistance). The creature this card is attached to pays 1 more Energy to retreat. |
| Kilnarch Unbound | card | `mega_end_turn` | Grand rule: When this creature is Knocked Out, your opponent takes 2 Prize cards. When this creature evolves, your turn ends. |
| Rag Picker | item | `recycle_item`, `draw` | Put the top Item card of your discard pile on the bottom of your deck. Draw a card. |
| Thornwright | attack: Cut Back | `prize_take_extra` | If your opponent's Active creature is an Evolution creature and is Knocked Out this turn, take 1 more Prize card. |
| Surveyors Mark | tool | `tool_damage_bonus` | The attacks of the creature this card is attached to do 30 more damage to your opponent's Active creature if it is worth 2 or more Prize cards (before applying Weakness and Resistance). |
| Master Fuse | item | `ace_spec`, `attachFromDiscard` | You can't have more than 1 Solo card in your deck. Attach up to 3 Basic Energy cards from your discard pile to your Active creature. |
| Last Call | supporter | `hand_reset`, `draw` | You can play this card only if your opponent has 1 Prize card remaining. Shuffle your hand into your deck. Then, draw 4 cards. Draw 2 cards. |
| Hush Order | stadium | `stadium_damage_mod` | The attacks of all creatures do 10 less damage (before applying Weakness and Resistance). |
| The Thirteenth Stroke | attack: One Too Many | `damage_per_bench` | This attack does 20 more damage for each Benched creature (both yours and your opponent's). |
