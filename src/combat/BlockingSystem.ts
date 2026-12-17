import { COMBAT_CONFIG } from './CombatConfig.ts';
import { ComboSystem } from './ComboSystem.ts';
import { EnergySystem } from './EnergySystem.ts';
import { StunSystem } from './StunSystem.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const BlockingSystem = {
  canBlock(fighter: CombatFighter): boolean {
    if (fighter.hp <= 0) return false;
    if (fighter.dodgeTimer > 0 || fighter.dodgeRecoveryTimer > 0) return false;
    if (fighter.stunTimer > 0 || fighter.knockbackTimer > 0) return false;
    if (fighter.castTimer > 0 || fighter.abilityRecoveryTimer > 0) return false;
    if (fighter.activeAttack && fighter.activeAttack.phase !== 'recovery') return false;
    return fighter.energy > COMBAT_CONFIG.block.minEnergyToBlock;
  },

  setBlocking(fighter: CombatFighter, wantsBlock: boolean): boolean {
    if (wantsBlock && this.canBlock(fighter)) {
      if (!fighter.isBlocking) {
        fighter.isBlocking = true;
        fighter.activeAttack = null;
        ComboSystem.interrupt(fighter);
        if (fighter.perfectBlockCooldown <= 0) {
          fighter.perfectBlockTimer = COMBAT_CONFIG.block.perfectWindow;
          fighter.perfectBlockCooldown = COMBAT_CONFIG.block.perfectCooldown;
        }
      }
      return true;
    }
    fighter.isBlocking = false;
    fighter.perfectBlockTimer = 0;
    return false;
  },

  tick(fighter: CombatFighter, dt: number): void {
    if (fighter.perfectBlockTimer > 0) {
      fighter.perfectBlockTimer = Math.max(0, fighter.perfectBlockTimer - dt);
    }
    if (fighter.perfectBlockCooldown > 0) {
      fighter.perfectBlockCooldown = Math.max(0, fighter.perfectBlockCooldown - dt);
    }
  },

  resolveBlockedHit(
    defender: CombatFighter,
    rawDamage: number,
    extraGuardDrain = 0,
  ): { mitigatedDamage: number; guardBroken: boolean; perfectBlock: boolean } {
    if (defender.perfectBlockTimer > 0) {
      defender.perfectBlockTimer = 0;
      defender.counterWindowTimer = COMBAT_CONFIG.counter.windowDuration;
      defender.perfectBlocks += 1;
      defender.energy = Math.min(
        defender.maxEnergy,
        defender.energy + COMBAT_CONFIG.block.perfectEnergyReward,
      );
      defender.hitReactionTimer = Math.max(defender.hitReactionTimer, 0.08);
      return { mitigatedDamage: 0, guardBroken: false, perfectBlock: true };
    }

    const mitigatedDamage = Math.max(
      1,
      Math.round(rawDamage * (1 - COMBAT_CONFIG.block.damageMitigation)),
    );
    EnergySystem.drain(defender, COMBAT_CONFIG.block.hitEnergyCost + extraGuardDrain);

    const guardBroken = defender.energy <= COMBAT_CONFIG.block.minEnergyToBlock;
    if (guardBroken) {
      defender.isBlocking = false;
      StunSystem.applyStun(defender, COMBAT_CONFIG.block.guardBreakStun);
    } else {
      defender.hitReactionTimer = Math.max(defender.hitReactionTimer, 0.12);
    }
    return { mitigatedDamage, guardBroken, perfectBlock: false };
  },
};
