# Seed import audit

Every seed card, printed in the importer's input format, imported, and compared with its real effects. Regenerate with `npm run audit:seed`.

- Cards: 160. Fully mapped: 131. At least one manual text: 29
- Texts with effects: 175. Mapped: 146. Manual: 29. Wrong: 0

These cards all play correctly in the game. "Manual" means the importer would not recognise the same wording on a real card.

## By keyword

| Keyword | Ops | Texts | Manual | Importer |
|---|---|---|---|---|
| Grounds | `stadium` | 7 | 7 | **Manual** |
| Reflex | `triggeredAbility` | 6 | 6 | **Manual** |
| Bounty | `prizeValue` | 2 | 2 | **Manual** |
| Kit | `tool` | 4 | 2 | Partly manual |
| Aura | `passiveAbility`, `noWeakness` | 10 | 4 | Partly manual |
| Scout | `draw`, `searchDeck` | 27 | 8 | Partly manual |
| Salvage | `attachFromDiscard` | 7 | 2 | Partly manual |
| (plain damage) | `damage` | 16 | 3 | Partly manual |
| Routine | `oncePerTurnAbility` | 7 | 1 | Partly manual |
| Brace | `shield` | 10 | 1 | Partly manual |
| Afflict | `inflictStatus` | 21 | 1 | Partly manual |
| Gamble | `coinFlip`, `flipUntilTails` | 22 | 1 | Partly manual |
| Stoke | `damagePerEnergy` | 4 | 0 | Maps |
| Grudge | `damagePerCounter` | 9 | 0 | Maps |
| Whiff | `failAttack` | 5 | 0 | Maps |
| Vent | `discardEnergy` | 10 | 0 | Maps |
| Mend | `heal`, `cureStatuses` | 11 | 0 | Maps |
| Skip Shot | `benchSnipe` | 9 | 0 | Maps |
| Anchor | `retreatLock` | 9 | 0 | Maps |
| Sidestep | `switchSelf` | 8 | 0 | Maps |
| Summons | `gust` | 9 | 0 | Maps |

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
