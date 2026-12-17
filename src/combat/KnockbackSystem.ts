import { COMBAT_CONFIG } from './CombatConfig.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const KnockbackSystem = {
  applyKnockback(
    target: CombatFighter,
    dirX: number,
    dirZ: number,
    strength: number,
    blocked: boolean,
  ): { kbX: number; kbY: number; kbZ: number; heavy: boolean } {
    if (target.hp <= 0 || strength <= 0) {
      return { kbX: 0, kbY: 0, kbZ: 0, heavy: false };
    }

    const scale = blocked ? COMBAT_CONFIG.block.knockbackScale : 1.0;
    const len = Math.hypot(dirX, dirZ) || 1;
    const kbX = (dirX / len) * strength * scale;
    const kbZ = (dirZ / len) * strength * scale;
    const heavy = !blocked && strength >= COMBAT_CONFIG.stun.heavyKnockbackThreshold;
    const kbY = heavy && target.grounded ? COMBAT_CONFIG.knockback.heavyVerticalPop : 0;

    target.knockbackVx += kbX;
    target.knockbackVz += kbZ;
    if (kbY > 0) {
      target.knockbackVy = Math.max(target.knockbackVy, kbY);
    }

    return { kbX, kbY, kbZ, heavy };
  },

  tick(fighter: CombatFighter, dt: number): void {
    const decay = Math.exp(-COMBAT_CONFIG.knockback.frictionDecayRate * dt);
    fighter.knockbackVx *= decay;
    fighter.knockbackVz *= decay;

    if (Math.abs(fighter.knockbackVx) < COMBAT_CONFIG.knockback.stopThreshold) {
      fighter.knockbackVx = 0;
    }
    if (Math.abs(fighter.knockbackVz) < COMBAT_CONFIG.knockback.stopThreshold) {
      fighter.knockbackVz = 0;
    }
    fighter.knockbackVy = 0;
  },
};
