import { COMBAT_CONFIG } from './CombatConfig.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const HealthSystem = {
  reset(fighter: CombatFighter): void {
    fighter.maxHp = COMBAT_CONFIG.health.maxHp;
    fighter.hp = fighter.maxHp;
  },

  isDefeated(fighter: CombatFighter): boolean {
    return fighter.hp <= 0;
  },

  applyDamage(fighter: CombatFighter, amount: number): { applied: number; causedKO: boolean } {
    if (fighter.hp <= 0 || amount <= 0) {
      return { applied: 0, causedKO: false };
    }
    const clamped = Math.max(0, Math.round(amount));
    const prevHp = fighter.hp;
    fighter.hp = Math.max(0, fighter.hp - clamped);
    const applied = prevHp - fighter.hp;
    fighter.damageTaken += applied;

    const causedKO = fighter.hp <= 0;
    if (causedKO) {
      fighter.actionState = 'ko';
      fighter.isBlocking = false;
      fighter.activeAttack = null;
      fighter.stunTimer = 0;
      fighter.knockbackTimer = 0;
    }
    return { applied, causedKO };
  },

  heal(fighter: CombatFighter, amount: number): number {
    if (fighter.hp <= 0 || amount <= 0) return 0;
    const prev = fighter.hp;
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + amount);
    return fighter.hp - prev;
  },

  tickTrainingRegen(fighter: CombatFighter, dt: number): void {
    if (fighter.hp > 0 && fighter.stunTimer <= 0 && fighter.hitReactionTimer <= 0 && fighter.hp < fighter.maxHp) {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + COMBAT_CONFIG.health.trainingRegenPerSec * dt);
    }
  },
};
