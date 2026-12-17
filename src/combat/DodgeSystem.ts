import { COMBAT_CONFIG } from './CombatConfig.ts';
import { ComboSystem } from './ComboSystem.ts';
import { CooldownManager } from './CooldownManager.ts';
import { EnergySystem } from './EnergySystem.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const DodgeSystem = {
  canDodge(fighter: CombatFighter): boolean {
    if (fighter.hp <= 0) return false;
    if (!CooldownManager.isDodgeReady(fighter)) return false;
    if (fighter.dodgeTimer > 0 || fighter.dodgeRecoveryTimer > 0) return false;
    if (fighter.stunTimer > 0.05 || fighter.knockbackTimer > 0.05) return false;
    return EnergySystem.canAfford(fighter, COMBAT_CONFIG.dodge.energyCost);
  },

  triggerDodge(fighter: CombatFighter, dirX: number, dirZ: number): boolean {
    if (!this.canDodge(fighter)) return false;
    if (!EnergySystem.consume(fighter, COMBAT_CONFIG.dodge.energyCost)) return false;

    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;

    fighter.yaw = Math.atan2(nx, nz);
    fighter.dodgeTimer = COMBAT_CONFIG.dodge.duration;
    fighter.iframeTimer = COMBAT_CONFIG.dodge.iframeDuration;
    fighter.perfectDodgeTimer = COMBAT_CONFIG.dodge.perfectWindow;
    fighter.dodgeRecoveryTimer = 0;
    CooldownManager.setDodgeCooldown(fighter, COMBAT_CONFIG.dodge.cooldown);

    fighter.isInvulnerable = true;
    fighter.isBlocking = false;
    fighter.perfectBlockTimer = 0;
    fighter.activeAttack = null;
    ComboSystem.interrupt(fighter);

    fighter.knockbackVx = nx * COMBAT_CONFIG.dodge.speed;
    fighter.knockbackVz = nz * COMBAT_CONFIG.dodge.speed;
    fighter.actionState = 'dodge';
    return true;
  },

  tick(fighter: CombatFighter, dt: number): void {
    if (fighter.dodgeTimer > 0) {
      fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
      if (fighter.dodgeTimer === 0) {
        fighter.dodgeRecoveryTimer = COMBAT_CONFIG.dodge.recoveryDuration;
      }
    } else if (fighter.dodgeRecoveryTimer > 0) {
      fighter.dodgeRecoveryTimer = Math.max(0, fighter.dodgeRecoveryTimer - dt);
    }

    if (fighter.perfectDodgeTimer > 0) {
      fighter.perfectDodgeTimer = Math.max(0, fighter.perfectDodgeTimer - dt);
    }

    if (fighter.iframeTimer > 0) {
      fighter.iframeTimer = Math.max(0, fighter.iframeTimer - dt);
    }
    fighter.isInvulnerable = fighter.iframeTimer > 0;
  },
};
