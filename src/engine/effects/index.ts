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

export const registry: Record<string, EffectDef> = Object.fromEntries([
  attachFromDiscard, benchSnipe, coinFlip, cureStatuses, damage, damagePerEnergy, discardEnergy, draw,
  flipUntilTails, heal, inflictStatus, noWeakness, oncePerTurnAbility, passiveAbility, prizeValue,
  retreatLock, searchDeck, stadium, tool, triggeredAbility,
  damagePerCounter, failAttack, gust, shield, switchSelf,
].map((d) => [d.name, d as EffectDef]));
