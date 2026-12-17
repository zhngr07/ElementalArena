import { COMBAT_CONFIG } from './CombatConfig.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const EnergySystem = {
  reset(fighter: CombatFighter): void {
    fighter.maxEnergy = COMBAT_CONFIG.energy.maxEnergy;
    fighter.energy = fighter.maxEnergy;
    fighter.energyRegenDelay = 0;
  },

  canAfford(fighter: CombatFighter, cost: number): boolean {
    return fighter.energy >= cost;
  },

  consume(fighter: CombatFighter, cost: number): boolean {
    if (cost <= 0) return true;
    if (fighter.energy < cost) return false;
    fighter.energy = Math.max(0, fighter.energy - cost);
    fighter.energyRegenDelay = COMBAT_CONFIG.energy.regenDelayAfterSpend;
    return true;
  },

  drain(fighter: CombatFighter, amount: number): number {
    const prev = fighter.energy;
    fighter.energy = Math.max(0, fighter.energy - amount);
    return prev - fighter.energy;
  },

  tick(fighter: CombatFighter, dt: number, trainingInfiniteEnergy = false): void {
    if (fighter.hp <= 0) return;

    if (fighter.energyRegenDelay > 0) {
      fighter.energyRegenDelay = Math.max(0, fighter.energyRegenDelay - dt);
    }

    if (fighter.isBlocking) {
      fighter.energy = Math.max(0, fighter.energy - COMBAT_CONFIG.block.energyDrainPerSec * dt);
      return;
    }

    if (fighter.energyRegenDelay <= 0) {
      const rate = trainingInfiniteEnergy
        ? COMBAT_CONFIG.energy.trainingRegenPerSec
        : COMBAT_CONFIG.energy.regenPerSec;
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + rate * dt);
    }
  },
};
