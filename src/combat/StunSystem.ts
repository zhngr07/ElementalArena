import { COMBAT_CONFIG } from './CombatConfig.ts';
import { ComboSystem } from './ComboSystem.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const StunSystem = {
  isStunned(fighter: CombatFighter): boolean {
    return fighter.stunTimer > 0;
  },

  canAct(fighter: CombatFighter): boolean {
    return (
      fighter.hp > 0 &&
      fighter.stunTimer <= 0 &&
      fighter.knockbackTimer <= 0 &&
      fighter.dodgeTimer <= 0
    );
  },

  applyStun(fighter: CombatFighter, duration: number, heavyKnockback = false): void {
    if (fighter.hp <= 0 || duration <= 0) return;

    const clamped = Math.min(COMBAT_CONFIG.stun.maxStunDuration, duration);
    fighter.stunTimer = Math.max(fighter.stunTimer, clamped);
    fighter.stunRecoveryTimer = COMBAT_CONFIG.stun.recoveryDuration;

    // Interruption rules: stun cancels active attacks, casts, and blocks
    fighter.isBlocking = false;
    fighter.castTimer = 0;
    if (fighter.castingSlot || fighter.castingTimer > 0) {
      fighter.castingSlot = null;
      fighter.castingAbilityId = null;
      fighter.castingTimer = 0;
      fighter.castingTotal = 0;
      fighter.castInterruptedTimer = 1.5;
    }
    fighter.activeAttack = null;
    ComboSystem.interrupt(fighter);

    if (heavyKnockback) {
      fighter.knockbackTimer = Math.max(fighter.knockbackTimer, Math.min(0.42, clamped));
      fighter.actionState = 'knockback';
    } else {
      fighter.hitReactionTimer = Math.max(fighter.hitReactionTimer, 0.22);
      fighter.actionState = clamped >= 0.26 ? 'stunned' : 'hit';
    }
  },

  tick(fighter: CombatFighter, dt: number): void {
    if (fighter.stunTimer > 0) {
      fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
    } else if (fighter.stunRecoveryTimer > 0) {
      fighter.stunRecoveryTimer = Math.max(0, fighter.stunRecoveryTimer - dt);
    }

    if (fighter.hitReactionTimer > 0) {
      fighter.hitReactionTimer = Math.max(0, fighter.hitReactionTimer - dt);
    }
    if (fighter.knockbackTimer > 0) {
      fighter.knockbackTimer = Math.max(0, fighter.knockbackTimer - dt);
    }
  },
};
