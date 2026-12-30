/** Every op the engine understands. Adding one: new file, new test, one line here. */
import type { EffectDef } from './def.ts';
import attachFromDiscard from './attachFromDiscard.ts';
import benchSnipe from './benchSnipe.ts';
import coinFlip from './coinFlip.ts';
import cureStatuses from './cureStatuses.ts';
import damage from './damage.ts';
import damagePerCounter from './damagePerCounter.ts';
import damagePerEnergy from './damagePerEnergy.ts';
import discardEnergy from './discardEnergy.ts';
import draw from './draw.ts';
import failAttack from './failAttack.ts';
import flipUntilTails from './flipUntilTails.ts';
import gust from './gust.ts';
import heal from './heal.ts';
import inflictStatus from './inflictStatus.ts';
import noWeakness from './noWeakness.ts';
import oncePerTurnAbility from './oncePerTurnAbility.ts';
import passiveAbility from './passiveAbility.ts';
import prizeValue from './prizeValue.ts';
import retreatLock from './retreatLock.ts';
import searchDeck from './searchDeck.ts';
import shield from './shield.ts';
import stadium from './stadium.ts';
import switchSelf from './switchSelf.ts';
import tool from './tool.ts';
import triggeredAbility from './triggeredAbility.ts';
import aceSpec from './ace_spec.ts';
import coinMulti from './coin_multi.ts';
import damagePerBench from './damage_per_bench.ts';
import handReset from './hand_reset.ts';
import megaEndTurn from './mega_end_turn.ts';
import prizeTakeExtra from './prize_take_extra.ts';
import recycleItem from './recycle_item.ts';
import stadiumDamageMod from './stadium_damage_mod.ts';
import teraBenchImmune from './tera_bench_immune.ts';
import toolDamageBonus from './tool_damage_bonus.ts';
import benchAll from './bench_all.ts';
import discardStadium from './discard_stadium.ts';
import foeReset from './foe_reset.ts';
import prizeDamage from './prize_damage.ts';
import healEach from './heal_each.ts';
import discardTools from './discard_tools.ts';
import energyGrab from './energy_grab.ts';
import attackLock from './attack_lock.ts';
import pierce from './pierce.ts';
import drawUntil from './draw_until.ts';
import damageIf from './damage_if.ts';
import damageReduceNext from './damage_reduce_next.ts';
import mill from './mill.ts';
import returnSelf from './return_self.ts';
import prevent from './prevent.ts';
import foeDiscard from './foe_discard.ts';
import energyMove from './energy_move.ts';

export const registry: Record<string, EffectDef> = Object.fromEntries([
  attachFromDiscard, benchSnipe, coinFlip, cureStatuses, damage, damagePerEnergy, discardEnergy, draw,
  flipUntilTails, heal, inflictStatus, noWeakness, oncePerTurnAbility, passiveAbility, prizeValue,
  retreatLock, searchDeck, stadium, tool, triggeredAbility,
  damagePerCounter, failAttack, gust, shield, switchSelf,
  aceSpec, coinMulti, damagePerBench, handReset, megaEndTurn,
  prizeTakeExtra, recycleItem, stadiumDamageMod, teraBenchImmune, toolDamageBonus,
  attackLock, pierce, drawUntil, damageIf, damageReduceNext, mill, returnSelf,
  prizeDamage, healEach, discardTools, energyGrab,
  benchAll, discardStadium, foeReset,
  prevent, foeDiscard, energyMove,
].map((d) => [d.name, d as EffectDef]));
