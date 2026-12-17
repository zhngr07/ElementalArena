import { canCastAbility, getAbilityForSlot } from '../abilities/AbilityRegistry.ts';
import type { AbilityDefinition } from '../abilities/AbilityTypes.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { CooldownManager } from '../combat/CooldownManager.ts';
import { EnergySystem } from '../combat/EnergySystem.ts';
import type { AbilitySlot } from '../core/types.ts';

export interface CastAvailability {
  ok: boolean;
  reason?: 'dead' | 'stunned' | 'casting' | 'cooldown' | 'energy';
  ability: AbilityDefinition;
  cooldownRemaining: number;
}

/**
 * ElementalCooldownManager coordinates ability readiness, cooldown assignment,
 * and energy availability checks across all four elemental disciplines.
 */
export const ElementalCooldownManager = {
  checkReady(fighter: CombatFighter, slot: AbilitySlot): CastAvailability {
    const check = canCastAbility(fighter, slot);
    return {
      ok: check.ok,
      reason: check.reason,
      ability: check.ability,
      cooldownRemaining: fighter.cooldowns.abilities[slot],
    };
  },

  commitCastResources(fighter: CombatFighter, slot: AbilitySlot): AbilityDefinition | null {
    const ability = getAbilityForSlot(fighter.element, slot);
    if (!EnergySystem.consume(fighter, ability.energyCost)) {
      return null;
    }
    CooldownManager.setAbilityCooldown(fighter, slot, ability.cooldown);
    return ability;
  },

  getRemaining(fighter: CombatFighter, slot: AbilitySlot): number {
    return fighter.cooldowns.abilities[slot];
  },

  resetAll(fighter: CombatFighter): void {
    CooldownManager.reset(fighter);
  },
};
