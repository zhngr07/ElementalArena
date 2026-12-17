import { COMBAT_CONFIG } from './CombatConfig.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const ComboSystem = {
  reset(fighter: CombatFighter): void {
    fighter.combo.stage = 0;
    fighter.combo.windowTimer = 0;
    fighter.combo.totalHits = 0;
    fighter.combo.maxCombo = 0;
    fighter.combo.lastFinisherElement = null;
    fighter.combo.finisherFlashTimer = 0;
    fighter.combo.routeLabel = null;
    fighter.combo.routeTimer = 0;
  },

  /**
   * Returns which melee combo stage (1, 2, or 3) to execute next.
   * Supports:
   * - L -> L -> L (Elemental Flurry finisher)
   * - L -> H (Armor Breaker route)
   * - L -> L -> H (Overload Elemental Finisher)
   */
  advanceStage(fighter: CombatFighter, forceHeavy: boolean): 1 | 2 | 3 {
    if (forceHeavy) {
      if (fighter.combo.stage === 2 && fighter.combo.windowTimer > 0) {
        fighter.combo.stage = 3;
        fighter.combo.windowTimer = 0;
        fighter.combo.routeLabel = 'OVERLOAD FINISHER';
        fighter.combo.routeTimer = 1.4;
        return 3;
      }
      if (fighter.combo.stage === 1 && fighter.combo.windowTimer > 0) {
        fighter.combo.stage = 3;
        fighter.combo.windowTimer = 0;
        fighter.combo.routeLabel = 'BREAKER COMBO';
        fighter.combo.routeTimer = 1.3;
        return 3;
      }
      fighter.combo.stage = 0;
      fighter.combo.windowTimer = 0;
      fighter.combo.routeLabel = null;
      return 3;
    }

    if (fighter.combo.windowTimer <= 0 || fighter.combo.stage >= COMBAT_CONFIG.combo.maxStages) {
      fighter.combo.stage = 1;
      fighter.combo.windowTimer = COMBAT_CONFIG.combo.windowSeconds;
      return 1;
    }

    if (fighter.combo.stage === 1) {
      fighter.combo.stage = 2;
      fighter.combo.windowTimer = COMBAT_CONFIG.combo.windowSeconds;
      return 2;
    }

    // Stage 2 -> Stage 3 Heavy Finish!
    fighter.combo.stage = 3;
    fighter.combo.windowTimer = 0; // Chain completes after stage 3 (prevents infinite chaining)
    fighter.combo.routeLabel = 'ELEMENTAL FLURRY';
    fighter.combo.routeTimer = 1.4;
    return 3;
  },

  registerHit(attacker: CombatFighter, isFinisher: boolean): void {
    attacker.combo.totalHits += 1;
    if (attacker.combo.totalHits > attacker.combo.maxCombo) {
      attacker.combo.maxCombo = attacker.combo.totalHits;
    }
    attacker.combo.windowTimer = isFinisher ? 0 : COMBAT_CONFIG.combo.windowSeconds;
    if (isFinisher) {
      attacker.combo.lastFinisherElement = attacker.element;
      attacker.combo.finisherFlashTimer = 1.4;
      attacker.combo.stage = 0;
    }
  },

  interrupt(fighter: CombatFighter): void {
    fighter.combo.stage = 0;
    fighter.combo.windowTimer = 0;
  },

  tick(fighter: CombatFighter, dt: number): void {
    if (fighter.combo.windowTimer > 0) {
      fighter.combo.windowTimer = Math.max(0, fighter.combo.windowTimer - dt);
      if (fighter.combo.windowTimer === 0 && !fighter.activeAttack) {
        fighter.combo.stage = 0;
      }
    }
    if (fighter.combo.finisherFlashTimer > 0) {
      fighter.combo.finisherFlashTimer = Math.max(0, fighter.combo.finisherFlashTimer - dt);
      if (fighter.combo.finisherFlashTimer === 0) {
        fighter.combo.lastFinisherElement = null;
      }
    }
    if (fighter.combo.routeTimer > 0) {
      fighter.combo.routeTimer = Math.max(0, fighter.combo.routeTimer - dt);
      if (fighter.combo.routeTimer === 0) {
        fighter.combo.routeLabel = null;
      }
    }
  },
};
