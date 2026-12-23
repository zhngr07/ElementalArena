import { EVOLUTION_CONFIG, type UltimateAbilityId } from '../combat/EvolutionConfig.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { HealthSystem } from '../combat/HealthSystem.ts';
import { StunSystem } from '../combat/StunSystem.ts';
import type { ElementId } from '../core/types.ts';

export type UltimatePhase = 'none' | 'startup' | 'active' | 'recovery';

export interface UltimateStepResult {
  enteredActive: Array<{ fighterId: string; element: ElementId; ultimateId: UltimateAbilityId; x: number; z: number; radius: number }>;
  ended: Array<{ fighterId: string; element: ElementId; ultimateId: UltimateAbilityId }>;
  hits: Array<{ attackerId: string; targetId: string; element: ElementId; damage: number; x: number; y: number; z: number }>;
  cameraTrauma: number;
}

/**
 * UltimateAbilitySystem orchestrates the dedicated Ultimate meter and all four
 * signature Ultimate abilities (Inferno Ascension, Absolute Zero, Titan's Wrath,
 * Divine Tempest) with clear startup telegraphs, active hit windows, recovery
 * frames, and fair counterplay (dodgeable/blockable, never instant-kill).
 */
export const UltimateAbilitySystem = {
  chargeMeter(fighter: CombatFighter, rawAmount: number, targetId?: string, nowSec = 0): void {
    if (fighter.hp <= 0) return;
    if (fighter.ultimatePhase && fighter.ultimatePhase !== 'none') return;

    let amount = rawAmount;
    if (targetId && nowSec > 0) {
      const cfg = EVOLUTION_CONFIG.meterCharge;
      if (fighter.lastChargeTargetId === targetId && nowSec - (fighter.lastChargeTimestamp ?? 0) <= cfg.antiFarmWindowSec) {
        if ((fighter.lastChargeStreak ?? 0) > cfg.antiFarmMaxFullHits) {
          amount *= cfg.antiFarmDiminishScale;
        }
      }
    }

    const max = EVOLUTION_CONFIG.meterCharge.ultimateMax;
    fighter.ultimateMeter = Math.min(max, (fighter.ultimateMeter ?? 0) + amount);
  },

  canActivate(fighter: CombatFighter): boolean {
    if (fighter.hp <= 0) return false;
    if (!StunSystem.canAct(fighter)) return false;
    if (fighter.ultimatePhase && fighter.ultimatePhase !== 'none') return false;
    return (fighter.ultimateMeter ?? 0) >= EVOLUTION_CONFIG.meterCharge.ultimateMax;
  },

  activate(fighter: CombatFighter): { started: boolean; ultimateId?: UltimateAbilityId; name?: string } {
    if (!this.canActivate(fighter)) return { started: false };
    const cfg = EVOLUTION_CONFIG.ultimates[fighter.element];
    fighter.ultimateMeter = 0;
    fighter.ultimateId = cfg.id;
    fighter.ultimatePhase = 'startup';
    fighter.ultimateTimer = cfg.startupSec;
    fighter.ultimateHitApplied = false;
    fighter.ultimateTickAccum = 0;
    fighter.isBlocking = false;
    fighter.activeAttack = null;
    fighter.castingSlot = null;
    fighter.castingAbilityId = null;
    fighter.castingTimer = 0;
    fighter.actionState = 'cast';
    fighter.castTimer = cfg.startupSec + cfg.activeSec * 0.4;
    return { started: true, ultimateId: cfg.id, name: cfg.name };
  },

  stepAll(fighters: CombatFighter[], dt: number): UltimateStepResult {
    const out: UltimateStepResult = {
      enteredActive: [],
      ended: [],
      hits: [],
      cameraTrauma: 0,
    };

    for (const f of fighters) {
      const phase = f.ultimatePhase ?? 'none';
      if (phase === 'none' || !f.ultimateId) continue;

      if (f.hp <= 0) {
        out.ended.push({ fighterId: f.id, element: f.element, ultimateId: f.ultimateId });
        f.ultimatePhase = 'none';
        f.ultimateTimer = 0;
        f.ultimateId = null;
        continue;
      }

      const cfg = EVOLUTION_CONFIG.ultimates[f.element];
      f.ultimateTimer = Math.max(0, (f.ultimateTimer ?? 0) - dt);

      if (phase === 'startup') {
        // Slight defensive stability during telegraph, still counterable
        if (f.ultimateTimer === 0) {
          f.ultimatePhase = 'active';
          f.ultimateTimer = cfg.activeSec;
          f.ultimateHitApplied = false;
          f.ultimateTickAccum = 0;
          out.enteredActive.push({
            fighterId: f.id,
            element: f.element,
            ultimateId: cfg.id,
            x: f.x,
            z: f.z,
            radius: cfg.radius,
          });
          out.cameraTrauma = Math.max(out.cameraTrauma, cfg.cameraTrauma);
        }
      } else if (phase === 'active') {
        // Initial burst impact once
        if (!f.ultimateHitApplied) {
          f.ultimateHitApplied = true;
          for (const target of fighters) {
            if (target.id === f.id || target.team === f.team || target.hp <= 0) continue;
            if (target.isInvulnerable) continue; // Fair dodge counterplay!
            const dist = Math.hypot(target.x - f.x, target.z - f.z);
            if (dist <= cfg.radius) {
              const blockMult = target.isBlocking ? 0.55 : 1.0;
              const awkDef = target.awakenedActive ? 1 - EVOLUTION_CONFIG.awakening[target.element].damageReductionPct : 1.0;
              const raw = cfg.damage * blockMult * awkDef;
              const applied = HealthSystem.applyDamage(target, raw).applied;
              f.damageDealt += applied;
              f.hitsLanded += 1;
              target.damageTaken += applied;

              const dx = target.x - f.x;
              const dz = target.z - f.z;
              const d = Math.hypot(dx, dz) || 1;
              const resist = target.awakenedActive && target.element === 'earth' ? 0.45 : 1.0;

              if (cfg.element === 'air') {
                // Divine Tempest swirls upward & outward
                target.knockbackVx += (dx / d) * cfg.knockback * resist;
                target.knockbackVz += (dz / d) * cfg.knockback * resist;
                target.knockbackVy = Math.max(target.knockbackVy, 6.5);
              } else {
                target.knockbackVx += (dx / d) * cfg.knockback * resist;
                target.knockbackVz += (dz / d) * cfg.knockback * resist;
              }
              target.knockbackTimer = Math.max(target.knockbackTimer, 0.36);

              if (!target.isBlocking) {
                StunSystem.applyStun(target, cfg.stunDuration);
              }
              if (cfg.slowFactor && cfg.slowDuration) {
                target.moveSpeedScale = Math.min(target.moveSpeedScale, cfg.slowFactor);
                target.slowTimer = Math.max(target.slowTimer, cfg.slowDuration);
              }

              out.hits.push({
                attackerId: f.id,
                targetId: target.id,
                element: f.element,
                damage: Math.round(applied),
                x: target.x,
                y: target.y + 1.2,
                z: target.z,
              });
            }
          }
        } else {
          // Sustained vortex/storm pressure ticks every 0.45s
          f.ultimateTickAccum = (f.ultimateTickAccum ?? 0) + dt;
          if (f.ultimateTickAccum >= 0.45) {
            f.ultimateTickAccum = 0;
            for (const target of fighters) {
              if (target.id === f.id || target.team === f.team || target.hp <= 0 || target.isInvulnerable) continue;
              const dist = Math.hypot(target.x - f.x, target.z - f.z);
              if (dist <= cfg.radius) {
                const dmg = HealthSystem.applyDamage(
                  target,
                  cfg.tickDamage * (target.isBlocking ? 0.5 : 1),
                ).applied;
                f.damageDealt += dmg;
                target.damageTaken += dmg;
                if (cfg.element === 'air') {
                  // Pull toward eye of Divine Tempest during active ticks
                  const dx = f.x - target.x;
                  const dz = f.z - target.z;
                  const d = Math.hypot(dx, dz) || 1;
                  target.knockbackVx += (dx / d) * 6.5;
                  target.knockbackVz += (dz / d) * 6.5;
                }
                out.hits.push({
                  attackerId: f.id,
                  targetId: target.id,
                  element: f.element,
                  damage: Math.round(dmg),
                  x: target.x,
                  y: target.y + 1.1,
                  z: target.z,
                });
              }
            }
          }
        }

        if (f.ultimateTimer === 0) {
          f.ultimatePhase = 'recovery';
          f.ultimateTimer = cfg.recoverySec;
        }
      } else if (phase === 'recovery') {
        if (f.ultimateTimer === 0) {
          out.ended.push({ fighterId: f.id, element: f.element, ultimateId: f.ultimateId });
          f.ultimatePhase = 'none';
          f.ultimateId = null;
        }
      }
    }

    return out;
  },
};
