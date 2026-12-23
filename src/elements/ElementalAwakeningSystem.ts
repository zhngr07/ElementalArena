import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { StunSystem } from '../combat/StunSystem.ts';

/**
 * ElementalAwakeningSystem manages element-specific temporary combat transformations
 * separate from regular abilities and Ultimates. Enforces combat-participation charging
 * with anti-farm diminishing returns so Awakening cannot be passively stalled or spammed.
 */
export const ElementalAwakeningSystem = {
  chargeMeter(fighter: CombatFighter, rawAmount: number, targetId?: string, nowSec = 0): void {
    if (fighter.hp <= 0 || fighter.awakenedActive) return;
    let amount = rawAmount;

    if (targetId && nowSec > 0) {
      const cfg = EVOLUTION_CONFIG.meterCharge;
      if (fighter.lastChargeTargetId === targetId && nowSec - (fighter.lastChargeTimestamp ?? 0) <= cfg.antiFarmWindowSec) {
        fighter.lastChargeStreak = (fighter.lastChargeStreak ?? 0) + 1;
        if (fighter.lastChargeStreak > cfg.antiFarmMaxFullHits) {
          amount *= cfg.antiFarmDiminishScale;
        }
      } else {
        fighter.lastChargeTargetId = targetId;
        fighter.lastChargeStreak = 1;
      }
      fighter.lastChargeTimestamp = nowSec;
    }

    const max = EVOLUTION_CONFIG.meterCharge.awakeningMax;
    fighter.awakeningMeter = Math.min(max, (fighter.awakeningMeter ?? 0) + amount);
  },

  canActivate(fighter: CombatFighter): boolean {
    if (fighter.hp <= 0) return false;
    if (!StunSystem.canAct(fighter)) return false;
    if (fighter.awakenedActive) return false;
    return (fighter.awakeningMeter ?? 0) >= EVOLUTION_CONFIG.meterCharge.awakeningMax;
  },

  activate(fighter: CombatFighter): { started: boolean; name?: string } {
    if (!this.canActivate(fighter)) return { started: false };
    const cfg = EVOLUTION_CONFIG.awakening[fighter.element];
    fighter.awakeningMeter = 0;
    fighter.awakenedActive = true;
    fighter.awakenedTimer = cfg.duration;
    fighter.awakenedDuration = cfg.duration;

    // Element-specific immediate perk on Awakening start
    if (fighter.element === 'water') {
      fighter.shieldAmount = Math.max(fighter.shieldAmount, 90);
      fighter.shieldTimer = Math.max(fighter.shieldTimer, 4.0);
    } else if (fighter.element === 'earth') {
      fighter.shieldAmount = Math.max(fighter.shieldAmount, 110);
      fighter.shieldTimer = Math.max(fighter.shieldTimer, 5.0);
    } else if (fighter.element === 'fire' || fighter.element === 'air') {
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 25);
    }

    return { started: true, name: cfg.name };
  },

  step(fighter: CombatFighter, dt: number): { ended: boolean } {
    if (!fighter.awakenedActive) return { ended: false };
    const cfg = EVOLUTION_CONFIG.awakening[fighter.element];

    // Bonus energy regen while Awakened
    fighter.energy = Math.min(
      fighter.maxEnergy,
      fighter.energy + 15 * cfg.energyRegenBonusPct * dt,
    );

    fighter.awakenedTimer = Math.max(0, (fighter.awakenedTimer ?? 0) - dt);
    if (fighter.awakenedTimer === 0) {
      fighter.awakenedActive = false;
      fighter.awakenedDuration = 0;
      return { ended: true };
    }
    return { ended: false };
  },

  getMoveSpeedMultiplier(fighter: CombatFighter): number {
    if (!fighter.awakenedActive) return 1;
    return 1 + EVOLUTION_CONFIG.awakening[fighter.element].moveSpeedBonusPct;
  },

  getDamageMultiplier(fighter: CombatFighter): number {
    if (!fighter.awakenedActive) return 1;
    return 1 + EVOLUTION_CONFIG.awakening[fighter.element].damageBonusPct;
  },

  getIncomingDamageMultiplier(fighter: CombatFighter): number {
    if (!fighter.awakenedActive) return 1;
    return 1 - EVOLUTION_CONFIG.awakening[fighter.element].damageReductionPct;
  },

  getKnockbackResistance(fighter: CombatFighter): number {
    if (!fighter.awakenedActive) return 1;
    return 1 - EVOLUTION_CONFIG.awakening[fighter.element].knockbackResist;
  },
};
