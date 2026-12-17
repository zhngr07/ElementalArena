import type { AbilitySlot } from '../core/types.ts';
import type { CombatFighter } from './CombatTypes.ts';

export const CooldownManager = {
  reset(fighter: CombatFighter): void {
    fighter.cooldowns.attack = 0;
    fighter.cooldowns.dodge = 0;
    fighter.cooldowns.abilities.Q = 0;
    fighter.cooldowns.abilities.E = 0;
    fighter.cooldowns.abilities.R = 0;
    fighter.cooldowns.abilities.F = 0;
  },

  tick(fighter: CombatFighter, dt: number): void {
    const cd = fighter.cooldowns;
    if (cd.attack > 0) cd.attack = Math.max(0, cd.attack - dt);
    if (cd.dodge > 0) cd.dodge = Math.max(0, cd.dodge - dt);
    cd.abilities.Q = Math.max(0, cd.abilities.Q - dt);
    cd.abilities.E = Math.max(0, cd.abilities.E - dt);
    cd.abilities.R = Math.max(0, cd.abilities.R - dt);
    cd.abilities.F = Math.max(0, cd.abilities.F - dt);
  },

  isAttackReady(fighter: CombatFighter): boolean {
    return fighter.cooldowns.attack <= 0;
  },

  setAttackCooldown(fighter: CombatFighter, seconds: number): void {
    fighter.cooldowns.attack = Math.max(0, seconds);
  },

  isDodgeReady(fighter: CombatFighter): boolean {
    return fighter.cooldowns.dodge <= 0;
  },

  setDodgeCooldown(fighter: CombatFighter, seconds: number): void {
    fighter.cooldowns.dodge = Math.max(0, seconds);
  },

  isAbilityReady(fighter: CombatFighter, slot: AbilitySlot): boolean {
    return fighter.cooldowns.abilities[slot] <= 0;
  },

  setAbilityCooldown(fighter: CombatFighter, slot: AbilitySlot, seconds: number): void {
    fighter.cooldowns.abilities[slot] = Math.max(0, seconds);
  },
};
